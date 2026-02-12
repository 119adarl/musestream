/**
 * =============================================================================
 * AUTOMATED REFRESH WORKER
 * =============================================================================
 *
 * Background worker that keeps museum data fresh through daily sync.
 *
 * Architecture:
 *   - Designed to be triggered by a cron endpoint (Vercel Cron, Railway, etc.)
 *   - Processes museums sequentially to avoid API rate limits
 *   - Creates IngestionJob records for audit trail
 *   - Deduplicates after each sync
 *   - Scores quality and flags degradation
 *
 * Trigger: POST /api/cron/refresh-museums (with CRON_SECRET header)
 *
 * Schedule: Daily at 3:00 AM UTC (configurable)
 */

import { prisma } from "@/lib/db";
import { runIngestionPipeline, getIngestionProvider } from "./pipeline";
import { deduplicateObjects } from "./deduplication";
import { scoreIngestionResult, type QualityReport } from "./quality-scoring";

// =============================================================================
// TYPES
// =============================================================================

export interface RefreshResult {
  museumId: string;
  museumName: string;
  success: boolean;
  objectsBefore: number;
  objectsAfter: number;
  duplicatesRemoved: number;
  qualityScore?: number;
  qualityGrade?: string;
  error?: string;
  durationMs: number;
  jobId?: string;
}

export interface RefreshBatchResult {
  startedAt: string;
  completedAt: string;
  totalMuseums: number;
  successCount: number;
  failureCount: number;
  skippedCount: number;
  results: RefreshResult[];
  durationMs: number;
}

// =============================================================================
// CONFIGURATION
// =============================================================================

/** Hours since last sync before a museum is considered stale */
const STALE_THRESHOLD_HOURS = parseInt(process.env.REFRESH_STALE_HOURS || "24", 10);

/** Maximum number of museums to refresh in one batch (prevents timeout) */
const MAX_BATCH_SIZE = parseInt(process.env.REFRESH_BATCH_SIZE || "10", 10);

/** Delay between museum syncs in ms (respect API rate limits) */
const INTER_SYNC_DELAY_MS = parseInt(process.env.REFRESH_DELAY_MS || "5000", 10);

// =============================================================================
// REFRESH LOGIC
// =============================================================================

/**
 * Find museums that need refreshing.
 * A museum is stale if it was last synced more than STALE_THRESHOLD_HOURS ago.
 */
export async function findStaleMuseums(): Promise<
  Array<{ id: string; externalId: string; name: string; lastSyncedAt: Date | null }>
> {
  const threshold = new Date(Date.now() - STALE_THRESHOLD_HOURS * 60 * 60 * 1000);

  const staleMuseums = await prisma.museum.findMany({
    where: {
      syncStatus: { in: ["synced", "failed"] },
      OR: [
        { lastSyncedAt: null },
        { lastSyncedAt: { lt: threshold } },
      ],
    },
    select: {
      id: true,
      externalId: true,
      name: true,
      lastSyncedAt: true,
    },
    orderBy: { lastSyncedAt: "asc" },
    take: MAX_BATCH_SIZE,
  });

  return staleMuseums;
}

/**
 * Refresh a single museum's data.
 */
async function refreshMuseum(
  museum: { id: string; externalId: string; name: string }
): Promise<RefreshResult> {
  const startTime = Date.now();

  // Check if a provider exists for this museum
  const provider = getIngestionProvider(museum.externalId);
  if (!provider) {
    return {
      museumId: museum.externalId,
      museumName: museum.name,
      success: false,
      objectsBefore: 0,
      objectsAfter: 0,
      duplicatesRemoved: 0,
      error: `No ingestion provider for ${museum.externalId}`,
      durationMs: Date.now() - startTime,
    };
  }

  // Create an ingestion job
  const job = await prisma.ingestionJob.create({
    data: {
      museumId: museum.id,
      source: "daily-refresh",
      providerKey: provider.id,
      status: "running",
      startedAt: new Date(),
      progressMessage: `Refreshing ${museum.name}...`,
    },
  });

  try {
    // Mark museum as syncing
    await prisma.museum.update({
      where: { id: museum.id },
      data: { syncStatus: "syncing" },
    });

    // Count existing objects
    const objectsBefore = await prisma.museumObject.count({
      where: { museumId: museum.id },
    });

    // Run ingestion pipeline
    const result = await runIngestionPipeline(museum.externalId, {
      forceRefresh: true,
    });

    if (!result.success || !result.ingestion) {
      throw new Error(result.error || "Ingestion failed");
    }

    // Deduplicate
    const dedupResult = deduplicateObjects(result.ingestion.objects);

    // Score quality
    const qualityReport = scoreIngestionResult(result.ingestion);

    const objectsAfter = dedupResult.objects.length;

    // Update job
    await prisma.ingestionJob.update({
      where: { id: job.id },
      data: {
        status: "completed",
        completedAt: new Date(),
        objectsFound: result.ingestion.objects.length,
        objectsIngested: objectsAfter,
        objectsDeduplicated: dedupResult.stats.duplicatesRemoved,
        galleriesFound: result.ingestion.galleries.length,
        qualityScore: qualityReport.overallScore,
        qualityBreakdown: Object.fromEntries(
          qualityReport.dimensions.map((d) => [d.name.toLowerCase(), d.score])
        ),
        warningCount: result.ingestion.warnings.length,
        warnings: result.ingestion.warnings,
        durationMs: Date.now() - startTime,
        progressMessage: `Refreshed: ${objectsAfter} objects, quality ${qualityReport.grade}`,
      },
    });

    return {
      museumId: museum.externalId,
      museumName: museum.name,
      success: true,
      objectsBefore,
      objectsAfter,
      duplicatesRemoved: dedupResult.stats.duplicatesRemoved,
      qualityScore: qualityReport.overallScore,
      qualityGrade: qualityReport.grade,
      durationMs: Date.now() - startTime,
      jobId: job.id,
    };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);

    // Update job with failure
    await prisma.ingestionJob.update({
      where: { id: job.id },
      data: {
        status: "failed",
        completedAt: new Date(),
        errorMessage,
        durationMs: Date.now() - startTime,
      },
    });

    // Mark museum as failed
    await prisma.museum.update({
      where: { id: museum.id },
      data: { syncStatus: "failed", syncError: errorMessage },
    });

    return {
      museumId: museum.externalId,
      museumName: museum.name,
      success: false,
      objectsBefore: 0,
      objectsAfter: 0,
      duplicatesRemoved: 0,
      error: errorMessage,
      durationMs: Date.now() - startTime,
      jobId: job.id,
    };
  }
}

/**
 * Run the full refresh batch.
 * Processes stale museums sequentially with delays between each.
 */
export async function runRefreshBatch(): Promise<RefreshBatchResult> {
  const startTime = Date.now();
  const startedAt = new Date().toISOString();
  const results: RefreshResult[] = [];

  console.log("[Refresh] Starting daily refresh batch...");

  const staleMuseums = await findStaleMuseums();
  console.log(`[Refresh] Found ${staleMuseums.length} stale museums`);

  let successCount = 0;
  let failureCount = 0;
  let skippedCount = 0;

  for (const museum of staleMuseums) {
    // Skip museums without providers
    const provider = getIngestionProvider(museum.externalId);
    if (!provider) {
      console.log(`[Refresh] Skipping ${museum.name} (no provider)`);
      skippedCount++;
      continue;
    }

    console.log(`[Refresh] Refreshing: ${museum.name} (${museum.externalId})`);

    const result = await refreshMuseum(museum);
    results.push(result);

    if (result.success) {
      successCount++;
      console.log(
        `[Refresh] ✓ ${museum.name}: ${result.objectsAfter} objects, ` +
        `quality ${result.qualityGrade} (${result.durationMs}ms)`
      );
    } else {
      failureCount++;
      console.error(`[Refresh] ✗ ${museum.name}: ${result.error}`);
    }

    // Delay between syncs
    if (staleMuseums.indexOf(museum) < staleMuseums.length - 1) {
      await new Promise((r) => setTimeout(r, INTER_SYNC_DELAY_MS));
    }
  }

  const completedAt = new Date().toISOString();
  const durationMs = Date.now() - startTime;

  console.log(
    `[Refresh] Batch complete: ${successCount} success, ${failureCount} failed, ` +
    `${skippedCount} skipped (${(durationMs / 1000).toFixed(1)}s)`
  );

  return {
    startedAt,
    completedAt,
    totalMuseums: staleMuseums.length,
    successCount,
    failureCount,
    skippedCount,
    results,
    durationMs,
  };
}

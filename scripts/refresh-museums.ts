/**
 * CLI script to manually trigger museum data refresh.
 *
 * Usage:
 *   npx tsx scripts/refresh-museums.ts              # Refresh all stale museums
 *   npx tsx scripts/refresh-museums.ts --museum met  # Refresh specific museum
 *   npx tsx scripts/refresh-museums.ts --list-stale  # List stale museums only
 */

import { findStaleMuseums, runRefreshBatch } from "../src/lib/content-ingestion/refresh-worker";
import { runIngestionPipeline, getIngestionProvider } from "../src/lib/content-ingestion/pipeline";
import { deduplicateObjects } from "../src/lib/content-ingestion/deduplication";
import { scoreContentQuality } from "../src/lib/content-ingestion/quality-scoring";

async function main() {
  const args = process.argv.slice(2);

  if (args.includes("--list-stale")) {
    console.log("\n=== Stale Museums ===\n");
    const stale = await findStaleMuseums();
    if (stale.length === 0) {
      console.log("No stale museums found. All data is fresh.");
    } else {
      for (const m of stale) {
        const age = m.lastSyncedAt
          ? `${((Date.now() - m.lastSyncedAt.getTime()) / 3600000).toFixed(1)}h ago`
          : "never synced";
        console.log(`  ${m.externalId.padEnd(20)} ${m.name.padEnd(40)} ${age}`);
      }
    }
    return;
  }

  const museumIdx = args.indexOf("--museum");
  if (museumIdx >= 0 && args[museumIdx + 1]) {
    const museumId = args[museumIdx + 1];
    console.log(`\n=== Refreshing: ${museumId} ===\n`);

    const provider = getIngestionProvider(museumId);
    if (!provider) {
      console.error(`No ingestion provider found for: ${museumId}`);
      process.exit(1);
    }

    const result = await runIngestionPipeline(museumId, { forceRefresh: true });

    if (!result.success) {
      console.error(`Ingestion failed: ${result.error}`);
      process.exit(1);
    }

    console.log(`Objects: ${result.ingestion?.objects.length || 0}`);
    console.log(`Galleries: ${result.ingestion?.galleries.length || 0}`);

    if (result.ingestion?.objects.length) {
      const dedup = deduplicateObjects(result.ingestion.objects);
      console.log(`After dedup: ${dedup.objects.length} (removed ${dedup.stats.duplicatesRemoved})`);

      const quality = scoreContentQuality(dedup.objects, result.ingestion.galleries);
      console.log(`Quality: ${quality.grade} (${(quality.overallScore * 100).toFixed(0)}%)`);
    }

    return;
  }

  // Default: run full refresh batch
  console.log("\n=== Running Full Refresh Batch ===\n");
  const result = await runRefreshBatch();

  console.log(`\nBatch Summary:`);
  console.log(`  Total: ${result.totalMuseums}`);
  console.log(`  Success: ${result.successCount}`);
  console.log(`  Failed: ${result.failureCount}`);
  console.log(`  Skipped: ${result.skippedCount}`);
  console.log(`  Duration: ${(result.durationMs / 1000).toFixed(1)}s`);
}

main().catch(console.error);

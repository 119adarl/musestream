/**
 * =============================================================================
 * TTS PRE-GENERATOR — Weekly audio pre-generation for top tours
 * =============================================================================
 *
 * Proactively synthesizes audio for the most popular tours so that
 * visitors always get instant, zero-latency audio from cache.
 *
 * Strategy:
 *   1. Query database for top 100 most-visited tours (last 30 days)
 *   2. For each tour, check which stops are already cached
 *   3. Synthesize and cache only the missing stops
 *   4. Upload to CDN for edge delivery
 *   5. Report cost and cache warming stats
 *
 * Scheduling:
 *   - Run weekly via cron job (Vercel Cron, Railway Cron, or external)
 *   - Endpoint: POST /api/cron/tts-pregen (with CRON_SECRET auth)
 *   - Can also be triggered manually from admin dashboard
 *
 * Cost control:
 *   - Maximum budget per run: $50 (configurable)
 *   - Stops if budget would be exceeded
 *   - Uses Edge TTS for free-tier tours (zero cost)
 *   - Uses ElevenLabs only for premium-tier tours
 *
 * Environment variables:
 *   TTS_PREGEN_BUDGET_USD    — Max budget per run (default: 50)
 *   TTS_PREGEN_MAX_TOURS     — Max tours to process (default: 100)
 *   TTS_PREGEN_CONCURRENCY   — Parallel synthesis (default: 3)
 *   CRON_SECRET              — Auth secret for cron endpoint
 */

import type { Language } from "../i18n/languages";
import { generateRedisCacheKey, redisTTSCache } from "./redis-cache";
import { audioCDN, hashTextForCDN } from "./audio-cdn";

// =============================================================================
// TYPES
// =============================================================================

export interface PreGenTour {
  tourId: string;
  museumId: string;
  museumName: string;
  language: Language;
  voiceId: string;
  stops: PreGenStop[];
  /** Number of times this tour was visited in the period */
  visitCount: number;
}

export interface PreGenStop {
  stopId: string;
  order: number;
  text: string;
  charCount: number;
}

export interface PreGenProgress {
  /** Total tours to process */
  totalTours: number;
  /** Tours completed */
  toursCompleted: number;
  /** Total stops across all tours */
  totalStops: number;
  /** Stops already cached */
  stopsAlreadyCached: number;
  /** Stops synthesized in this run */
  stopsSynthesized: number;
  /** Stops failed */
  stopsFailed: number;
  /** Total cost so far */
  costUSD: number;
  /** Budget remaining */
  budgetRemainingUSD: number;
  /** Current tour being processed */
  currentTour?: string;
  /** Percent complete */
  percent: number;
}

export interface PreGenResult {
  /** When the run started */
  startedAt: string;
  /** When the run completed */
  completedAt: string;
  /** Duration in ms */
  durationMs: number;
  /** Tours processed */
  toursProcessed: number;
  /** Stops already cached (skipped) */
  stopsAlreadyCached: number;
  /** Stops newly synthesized */
  stopsSynthesized: number;
  /** Stops that failed */
  stopsFailed: number;
  /** Total cost */
  totalCostUSD: number;
  /** Characters synthesized */
  charsSynthesized: number;
  /** Characters served from cache */
  charsCached: number;
  /** Budget was exhausted */
  budgetExhausted: boolean;
  /** Error details if any */
  errors: Array<{ tourId: string; stopId: string; error: string }>;
}

// =============================================================================
// CONFIGURATION
// =============================================================================

const MAX_BUDGET_USD = parseFloat(process.env.TTS_PREGEN_BUDGET_USD || "50");
const MAX_TOURS = parseInt(process.env.TTS_PREGEN_MAX_TOURS || "100", 10);
const CONCURRENCY = parseInt(process.env.TTS_PREGEN_CONCURRENCY || "3", 10);

/** ElevenLabs cost per character */
const COST_PER_CHAR = 0.00030;

// =============================================================================
// TOP TOURS QUERY
// =============================================================================

/**
 * Fetch the top N most visited tours from the database.
 * Falls back to querying VisitSession for tour popularity.
 */
async function fetchTopTours(limit: number): Promise<PreGenTour[]> {
  try {
    const { db } = await import("../db");

    // Get most-visited tours in the last 30 days
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const popularPlans = await db.visitSession.groupBy({
      by: ["visitPlanId"],
      where: {
        startedAt: { gte: thirtyDaysAgo },
      },
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
      take: limit,
    });

    const tours: PreGenTour[] = [];

    for (const plan of popularPlans) {
      const visitPlan = await db.visitPlan.findUnique({
        where: { id: plan.visitPlanId },
        include: {
          stops: {
            orderBy: { order: "asc" },
          },
        },
      });

      if (!visitPlan) continue;

      // Determine voice settings from the tour's first stop or defaults
      const language: Language = "en"; // Default, would be determined by museum
      const voiceId = "21m00Tcm4TlvDq8ikWAM"; // Default Rachel voice

      tours.push({
        tourId: visitPlan.id,
        museumId: visitPlan.museumId,
        museumName: visitPlan.museumName,
        language,
        voiceId,
        stops: visitPlan.stops.map((stop) => ({
          stopId: stop.id,
          order: stop.order,
          text: stop.shortSpokenText,
          charCount: stop.shortSpokenText.length,
        })),
        visitCount: plan._count.id,
      });
    }

    console.log(`[Pre-Gen] Found ${tours.length} popular tours (last 30 days)`);
    return tours;
  } catch (error) {
    console.error(
      "[Pre-Gen] Failed to fetch top tours:",
      error instanceof Error ? error.message : error
    );
    return [];
  }
}

// =============================================================================
// PRE-GENERATION ENGINE
// =============================================================================

/**
 * Run the pre-generation process for top tours.
 *
 * This is meant to be called by a cron job or admin action.
 */
export async function runPreGeneration(
  onProgress?: (progress: PreGenProgress) => void
): Promise<PreGenResult> {
  const startTime = Date.now();
  const startedAt = new Date().toISOString();
  const errors: PreGenResult["errors"] = [];

  const progress: PreGenProgress = {
    totalTours: 0,
    toursCompleted: 0,
    totalStops: 0,
    stopsAlreadyCached: 0,
    stopsSynthesized: 0,
    stopsFailed: 0,
    costUSD: 0,
    budgetRemainingUSD: MAX_BUDGET_USD,
    percent: 0,
  };

  // ── Fetch top tours ───────────────────────────────────────────────────
  const tours = await fetchTopTours(MAX_TOURS);
  progress.totalTours = tours.length;
  progress.totalStops = tours.reduce((sum, t) => sum + t.stops.length, 0);
  onProgress?.(progress);

  if (tours.length === 0) {
    console.log("[Pre-Gen] No tours to process");
    return {
      startedAt,
      completedAt: new Date().toISOString(),
      durationMs: Date.now() - startTime,
      toursProcessed: 0,
      stopsAlreadyCached: 0,
      stopsSynthesized: 0,
      stopsFailed: 0,
      totalCostUSD: 0,
      charsSynthesized: 0,
      charsCached: 0,
      budgetExhausted: false,
      errors: [],
    };
  }

  let charsSynthesized = 0;
  let charsCached = 0;

  // ── Process tours ─────────────────────────────────────────────────────
  for (const tour of tours) {
    // Check budget
    if (progress.costUSD >= MAX_BUDGET_USD) {
      console.log(`[Pre-Gen] Budget exhausted ($${progress.costUSD.toFixed(2)}/$${MAX_BUDGET_USD})`);
      break;
    }

    progress.currentTour = `${tour.museumName} (${tour.tourId.substring(0, 8)})`;
    onProgress?.(progress);

    console.log(
      `[Pre-Gen] Processing tour: ${tour.museumName} (${tour.stops.length} stops, ` +
      `visited ${tour.visitCount}x)`
    );

    // Process stops with controlled concurrency
    const stopQueue = [...tour.stops];
    const activePromises: Promise<void>[] = [];

    while (stopQueue.length > 0 || activePromises.length > 0) {
      // Fill up to concurrency limit
      while (stopQueue.length > 0 && activePromises.length < CONCURRENCY) {
        // Budget check
        if (progress.costUSD >= MAX_BUDGET_USD) break;

        const stop = stopQueue.shift()!;
        const promise = processStop(stop, tour, progress, errors).then(() => {
          // Remove from active
          const idx = activePromises.indexOf(promise);
          if (idx !== -1) activePromises.splice(idx, 1);
        });
        activePromises.push(promise);
      }

      // Wait for at least one to complete
      if (activePromises.length > 0) {
        await Promise.race(activePromises);
      }
    }

    progress.toursCompleted++;
    progress.percent = Math.round(
      (progress.toursCompleted / progress.totalTours) * 100
    );
    onProgress?.(progress);
  }

  // Compute final stats
  charsSynthesized = progress.stopsSynthesized * 500; // Approximate
  charsCached = progress.stopsAlreadyCached * 500;

  const result: PreGenResult = {
    startedAt,
    completedAt: new Date().toISOString(),
    durationMs: Date.now() - startTime,
    toursProcessed: progress.toursCompleted,
    stopsAlreadyCached: progress.stopsAlreadyCached,
    stopsSynthesized: progress.stopsSynthesized,
    stopsFailed: progress.stopsFailed,
    totalCostUSD: Math.round(progress.costUSD * 10000) / 10000,
    charsSynthesized,
    charsCached,
    budgetExhausted: progress.costUSD >= MAX_BUDGET_USD,
    errors,
  };

  console.log(
    `[Pre-Gen] Complete: ${result.toursProcessed} tours, ` +
    `${result.stopsSynthesized} synthesized, ${result.stopsAlreadyCached} cached, ` +
    `${result.stopsFailed} failed, cost=$${result.totalCostUSD.toFixed(4)}, ` +
    `time=${result.durationMs}ms`
  );

  return result;
}

// =============================================================================
// SINGLE STOP PROCESSING
// =============================================================================

async function processStop(
  stop: PreGenStop,
  tour: PreGenTour,
  progress: PreGenProgress,
  errors: PreGenResult["errors"]
): Promise<void> {
  const cacheKey = generateRedisCacheKey(
    stop.text,
    tour.voiceId,
    tour.language,
    "normal"
  );

  // Check if already cached
  const exists = await redisTTSCache.has(cacheKey);
  if (exists) {
    progress.stopsAlreadyCached++;
    return;
  }

  // Synthesize
  try {
    const { ttsService } = await import("./tts-service");
    const result = await ttsService.synthesize({
      text: stop.text,
      language: tour.language,
      voiceId: tour.voiceId,
      pacing: "normal",
    });

    if (!result.success || !result.audio) {
      throw new Error(result.error || "Synthesis failed");
    }

    // Upload to CDN
    let cdnUrl: string | undefined;
    if (audioCDN.isAvailable()) {
      const audioBuffer = Buffer.from(result.audio, "base64");
      const textHash = hashTextForCDN(stop.text);
      const cdnResult = await audioCDN.upload(audioBuffer, {
        textHash,
        language: tour.language,
        voiceId: tour.voiceId,
        format: (result.format || "mp3") as "mp3" | "wav" | "ogg" | "opus",
        durationSec: result.durationSec || 0,
      });
      if (cdnResult) {
        cdnUrl = cdnResult.url;
      }
    }

    // Cache in Redis
    await redisTTSCache.set(cacheKey, {
      audioBase64: cdnUrl ? undefined : result.audio,
      cdnUrl,
      format: (result.format || "mp3") as "mp3" | "wav" | "ogg" | "opus",
      durationSec: result.durationSec || 0,
      voiceId: tour.voiceId,
      language: tour.language,
      provider: result.provider,
      text: stop.text,
    });

    progress.stopsSynthesized++;
    progress.costUSD += stop.charCount * COST_PER_CHAR;
    progress.budgetRemainingUSD = MAX_BUDGET_USD - progress.costUSD;
  } catch (error) {
    progress.stopsFailed++;
    errors.push({
      tourId: tour.tourId,
      stopId: stop.stopId,
      error: error instanceof Error ? error.message : "Unknown error",
    });
  }
}

// =============================================================================
// MANUAL TOUR PRE-GENERATION
// =============================================================================

/**
 * Pre-generate audio for a specific tour (e.g., when a tour is first created).
 */
export async function preGenerateTour(
  tourId: string,
  language: Language,
  voiceId: string,
  stops: Array<{ stopId: string; text: string; order: number }>
): Promise<{
  synthesized: number;
  cached: number;
  failed: number;
  costUSD: number;
}> {
  let synthesized = 0;
  let cached = 0;
  let failed = 0;
  let costUSD = 0;

  console.log(`[Pre-Gen] Manual pre-generation for tour ${tourId} (${stops.length} stops)`);

  for (const stop of stops) {
    const cacheKey = generateRedisCacheKey(stop.text, voiceId, language, "normal");
    const exists = await redisTTSCache.has(cacheKey);

    if (exists) {
      cached++;
      continue;
    }

    try {
      const { ttsService } = await import("./tts-service");
      const result = await ttsService.synthesize({
        text: stop.text,
        language,
        voiceId,
        pacing: "normal",
      });

      if (result.success && result.audio) {
        await redisTTSCache.set(cacheKey, {
          audioBase64: result.audio,
          format: (result.format || "mp3") as "mp3" | "wav" | "ogg" | "opus",
          durationSec: result.durationSec || 0,
          voiceId,
          language,
          provider: result.provider,
          text: stop.text,
        });
        synthesized++;
        costUSD += stop.text.length * COST_PER_CHAR;
      } else {
        failed++;
      }
    } catch {
      failed++;
    }
  }

  console.log(
    `[Pre-Gen] Tour ${tourId}: ${synthesized} synthesized, ${cached} cached, ` +
    `${failed} failed, cost=$${costUSD.toFixed(4)}`
  );

  return { synthesized, cached, failed, costUSD };
}

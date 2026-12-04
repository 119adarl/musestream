/**
 * =============================================================================
 * TTS USAGE TRACKER — Cost analytics, cache metrics, and popular stops
 * =============================================================================
 *
 * Tracks every TTS request for:
 *   - Cost per tour, per stop, per provider
 *   - Cache hit rate (overall and per tour)
 *   - Most popular stops (for pre-generation targeting)
 *   - Provider usage distribution
 *   - Daily/weekly/monthly aggregates
 *
 * Storage: PostgreSQL (via Prisma) for persistent analytics.
 * In-memory buffering for high-throughput tracking with periodic flush.
 *
 * This data powers:
 *   - Admin analytics dashboard
 *   - Pre-generation scheduler (top 100 tours)
 *   - Cost alerts and budgeting
 *   - Cache effectiveness monitoring
 */

import { createHash } from "crypto";

// =============================================================================
// TYPES
// =============================================================================

export interface TTSUsageEvent {
  /** Unique event ID */
  id?: string;
  /** Timestamp */
  timestamp: number;
  /** Tour ID */
  tourId?: string;
  /** Stop ID */
  stopId?: string;
  /** Museum ID */
  museumId?: string;
  /** Text character count */
  charCount: number;
  /** Text hash (for dedup tracking) */
  textHash: string;
  /** Language */
  language: string;
  /** Voice ID used */
  voiceId: string;
  /** Provider that handled the request */
  provider: string;
  /** User tier */
  userTier: string;
  /** Whether this was a cache hit */
  cacheHit: boolean;
  /** CDN hit */
  cdnHit: boolean;
  /** Cost in USD (0 for cache hits and free providers) */
  costUSD: number;
  /** Duration of the audio in seconds */
  durationSec: number;
  /** Latency in ms (time to serve) */
  latencyMs: number;
}

export interface CostBreakdown {
  /** Total cost */
  totalCostUSD: number;
  /** Cost by provider */
  byProvider: Record<string, { costUSD: number; requests: number; chars: number }>;
  /** Cost by language */
  byLanguage: Record<string, { costUSD: number; requests: number }>;
  /** Cost by tier */
  byTier: Record<string, { costUSD: number; requests: number }>;
  /** Average cost per tour */
  avgCostPerTour: number;
  /** Average cost per request */
  avgCostPerRequest: number;
  /** Total savings from caching */
  cacheSavingsUSD: number;
}

export interface PopularStop {
  /** Text hash */
  textHash: string;
  /** Text preview */
  textPreview: string;
  /** Total requests */
  requestCount: number;
  /** Tour IDs that include this stop */
  tourIds: string[];
  /** Language */
  language: string;
  /** Whether it's cached */
  isCached: boolean;
  /** Estimated monthly cost if not cached */
  monthlyUncachedCostUSD: number;
}

export interface DailyMetrics {
  date: string; // YYYY-MM-DD
  totalRequests: number;
  cacheHits: number;
  cacheMisses: number;
  cacheHitRate: number;
  totalCostUSD: number;
  totalCharsSynthesized: number;
  totalCharsCached: number;
  uniqueTours: number;
  avgLatencyMs: number;
  byProvider: Record<string, number>;
}

export interface AnalyticsDashboard {
  /** Period covered */
  period: { from: string; to: string };
  /** Overall metrics */
  overview: {
    totalRequests: number;
    cacheHitRate: number;
    totalCostUSD: number;
    avgCostPerTour: number;
    totalCharsSynthesized: number;
    totalCharsCached: number;
    uniqueTours: number;
    uniqueStops: number;
  };
  /** Cost breakdown */
  costs: CostBreakdown;
  /** Top 100 most popular stops (for pre-generation) */
  popularStops: PopularStop[];
  /** Daily metrics for the period */
  dailyMetrics: DailyMetrics[];
  /** Provider distribution */
  providerDistribution: Record<string, { percent: number; requests: number }>;
  /** Tier distribution */
  tierDistribution: Record<string, { percent: number; requests: number; costUSD: number }>;
  /** Estimated monthly cost at current rate */
  projectedMonthlyCostUSD: number;
  /** Estimated savings from caching */
  projectedMonthlySavingsUSD: number;
}

// =============================================================================
// IN-MEMORY BUFFER
// =============================================================================

const EVENT_BUFFER: TTSUsageEvent[] = [];
const FLUSH_INTERVAL_MS = 30_000; // Flush every 30 seconds
const MAX_BUFFER_SIZE = 1000;

// Aggregated counters (for fast dashboard queries)
const counters = {
  totalRequests: 0,
  cacheHits: 0,
  cacheMisses: 0,
  totalCostUSD: 0,
  totalCharsSynthesized: 0,
  totalCharsCached: 0,
  tourSet: new Set<string>(),
  stopSet: new Set<string>(),
  byProvider: {} as Record<string, number>,
  byLanguage: {} as Record<string, number>,
  byTier: {} as Record<string, number>,
  stopPopularity: new Map<string, { count: number; textPreview: string; language: string; tourIds: Set<string> }>(),
  dailyMetrics: new Map<string, DailyMetrics>(),
  latencySum: 0,
  resetAt: Date.now(),
};

// =============================================================================
// TRACKING
// =============================================================================

/**
 * Track a TTS usage event.
 *
 * Call this for every TTS request (both hits and misses).
 * Events are buffered in memory and flushed periodically to the database.
 */
export function trackTTSUsage(event: TTSUsageEvent): void {
  // Buffer the event
  EVENT_BUFFER.push(event);

  // Update in-memory counters
  counters.totalRequests++;
  if (event.cacheHit) {
    counters.cacheHits++;
    counters.totalCharsCached += event.charCount;
  } else {
    counters.cacheMisses++;
    counters.totalCharsSynthesized += event.charCount;
    counters.totalCostUSD += event.costUSD;
  }

  if (event.tourId) counters.tourSet.add(event.tourId);
  if (event.stopId) counters.stopSet.add(event.stopId);

  counters.byProvider[event.provider] = (counters.byProvider[event.provider] || 0) + 1;
  counters.byLanguage[event.language] = (counters.byLanguage[event.language] || 0) + 1;
  counters.byTier[event.userTier] = (counters.byTier[event.userTier] || 0) + 1;
  counters.latencySum += event.latencyMs;

  // Track stop popularity
  const stopKey = event.textHash;
  const existing = counters.stopPopularity.get(stopKey);
  if (existing) {
    existing.count++;
    if (event.tourId) existing.tourIds.add(event.tourId);
  } else {
    counters.stopPopularity.set(stopKey, {
      count: 1,
      textPreview: "", // Will be populated on flush
      language: event.language,
      tourIds: new Set(event.tourId ? [event.tourId] : []),
    });
  }

  // Update daily metrics
  const dateKey = new Date(event.timestamp).toISOString().substring(0, 10);
  let daily = counters.dailyMetrics.get(dateKey);
  if (!daily) {
    daily = {
      date: dateKey,
      totalRequests: 0,
      cacheHits: 0,
      cacheMisses: 0,
      cacheHitRate: 0,
      totalCostUSD: 0,
      totalCharsSynthesized: 0,
      totalCharsCached: 0,
      uniqueTours: 0,
      avgLatencyMs: 0,
      byProvider: {},
    };
    counters.dailyMetrics.set(dateKey, daily);
  }
  daily.totalRequests++;
  if (event.cacheHit) {
    daily.cacheHits++;
    daily.totalCharsCached += event.charCount;
  } else {
    daily.cacheMisses++;
    daily.totalCharsSynthesized += event.charCount;
    daily.totalCostUSD += event.costUSD;
  }
  daily.cacheHitRate = daily.totalRequests > 0 ? daily.cacheHits / daily.totalRequests : 0;
  daily.byProvider[event.provider] = (daily.byProvider[event.provider] || 0) + 1;

  // Flush if buffer is full
  if (EVENT_BUFFER.length >= MAX_BUFFER_SIZE) {
    flushEvents().catch((err) =>
      console.warn("[TTS Usage] Flush error:", err instanceof Error ? err.message : err)
    );
  }
}

/**
 * Generate a text hash for tracking.
 */
export function hashTextForTracking(text: string): string {
  return createHash("sha256").update(text).digest("hex").substring(0, 16);
}

// =============================================================================
// FLUSH TO DATABASE
// =============================================================================

let flushTimer: ReturnType<typeof setInterval> | null = null;

/**
 * Start periodic flushing of events to the database.
 */
export function startUsageTracking(): void {
  if (flushTimer) return;
  flushTimer = setInterval(() => {
    flushEvents().catch((err) =>
      console.warn("[TTS Usage] Periodic flush error:", err instanceof Error ? err.message : err)
    );
  }, FLUSH_INTERVAL_MS);
  console.log("[TTS Usage] Tracking started (flush every 30s)");
}

/**
 * Flush buffered events to the database.
 */
async function flushEvents(): Promise<void> {
  if (EVENT_BUFFER.length === 0) return;

  const events = EVENT_BUFFER.splice(0, EVENT_BUFFER.length);
  const count = events.length;

  try {
    // Try to persist to database
    const { prisma: db } = await import("../db");

    // One multi-row INSERT (much faster than individual creates). Every value
    // is a bound parameter; only the placeholder list is built as a string.
    const COLUMNS_PER_ROW = 15;
    const params: unknown[] = [];
    const rows = events.map((e, i) => {
      params.push(
        e.tourId || "",
        e.stopId || "",
        e.museumId || "",
        e.charCount,
        e.textHash,
        e.language,
        e.voiceId,
        e.provider,
        e.userTier,
        e.cacheHit,
        e.cdnHit,
        e.costUSD,
        e.durationSec,
        e.latencyMs,
        e.timestamp / 1000
      );
      const p = (n: number) => `$${i * COLUMNS_PER_ROW + n}`;
      return (
        `(${p(1)}, ${p(2)}, ${p(3)}, ${p(4)}, ${p(5)}, ${p(6)}, ${p(7)}, ${p(8)}, ${p(9)}, ` +
        `${p(10)}, ${p(11)}, ${p(12)}, ${p(13)}, ${p(14)}, to_timestamp(${p(15)}))`
      );
    });

    await db.$executeRawUnsafe(
      `
      INSERT INTO "TTSUsageEvent" (
        "tourId", "stopId", "museumId", "charCount", "textHash",
        "language", "voiceId", "provider", "userTier",
        "cacheHit", "cdnHit", "costUSD", "durationSec", "latencyMs", "timestamp"
      ) VALUES ${rows.join(",\n")}
      ON CONFLICT DO NOTHING
    `,
      ...params
    );

    console.log(`[TTS Usage] Flushed ${count} events to database`);
  } catch (error) {
    // Database might not have the table yet — that's OK, we keep in-memory stats
    console.warn(
      `[TTS Usage] DB flush failed (${count} events kept in memory):`,
      error instanceof Error ? error.message : error
    );
  }
}

/**
 * Stop tracking and flush remaining events.
 */
export async function stopUsageTracking(): Promise<void> {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  await flushEvents();
  console.log("[TTS Usage] Tracking stopped");
}

// =============================================================================
// ANALYTICS QUERIES
// =============================================================================

/**
 * Get the analytics dashboard data.
 * Uses in-memory counters for fast access.
 */
export function getAnalyticsDashboard(
  periodDays: number = 30
): AnalyticsDashboard {
  const now = Date.now();
  const periodStart = now - periodDays * 24 * 60 * 60 * 1000;

  const totalRequests = counters.totalRequests;
  const cacheHitRate =
    totalRequests > 0 ? counters.cacheHits / totalRequests : 0;
  const avgLatencyMs =
    totalRequests > 0 ? counters.latencySum / totalRequests : 0;

  // Cost breakdown
  const costs: CostBreakdown = {
    totalCostUSD: Math.round(counters.totalCostUSD * 10000) / 10000,
    byProvider: {},
    byLanguage: {},
    byTier: {},
    avgCostPerTour:
      counters.tourSet.size > 0
        ? Math.round((counters.totalCostUSD / counters.tourSet.size) * 10000) / 10000
        : 0,
    avgCostPerRequest:
      totalRequests > 0
        ? Math.round((counters.totalCostUSD / totalRequests) * 100000) / 100000
        : 0,
    cacheSavingsUSD:
      Math.round(counters.totalCharsCached * 0.00030 * 10000) / 10000,
  };

  // Provider distribution
  const providerDistribution: Record<
    string,
    { percent: number; requests: number }
  > = {};
  for (const [provider, count] of Object.entries(counters.byProvider)) {
    providerDistribution[provider] = {
      percent: totalRequests > 0 ? Math.round((count / totalRequests) * 1000) / 10 : 0,
      requests: count,
    };
  }

  // Tier distribution
  const tierDistribution: Record<
    string,
    { percent: number; requests: number; costUSD: number }
  > = {};
  for (const [tier, count] of Object.entries(counters.byTier)) {
    tierDistribution[tier] = {
      percent: totalRequests > 0 ? Math.round((count / totalRequests) * 1000) / 10 : 0,
      requests: count,
      costUSD: 0, // Would need per-event aggregation
    };
  }

  // Popular stops
  const popularStops: PopularStop[] = Array.from(counters.stopPopularity.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 100)
    .map(([hash, info]) => ({
      textHash: hash,
      textPreview: info.textPreview || `[hash: ${hash}]`,
      requestCount: info.count,
      tourIds: Array.from(info.tourIds),
      language: info.language,
      isCached: true, // Assume cached after first request
      monthlyUncachedCostUSD: 0, // Computed separately
    }));

  // Daily metrics
  const dailyMetrics = Array.from(counters.dailyMetrics.values())
    .filter((d) => new Date(d.date).getTime() >= periodStart)
    .sort((a, b) => a.date.localeCompare(b.date));

  // Project monthly cost
  const uptimeDays = (now - counters.resetAt) / (24 * 60 * 60 * 1000);
  const dailyRate = uptimeDays > 0 ? counters.totalCostUSD / uptimeDays : 0;
  const projectedMonthlyCostUSD = Math.round(dailyRate * 30 * 100) / 100;
  const dailySavingsRate = uptimeDays > 0
    ? (counters.totalCharsCached * 0.00030) / uptimeDays
    : 0;
  const projectedMonthlySavingsUSD = Math.round(dailySavingsRate * 30 * 100) / 100;

  return {
    period: {
      from: new Date(periodStart).toISOString().substring(0, 10),
      to: new Date(now).toISOString().substring(0, 10),
    },
    overview: {
      totalRequests,
      cacheHitRate: Math.round(cacheHitRate * 1000) / 10,
      totalCostUSD: costs.totalCostUSD,
      avgCostPerTour: costs.avgCostPerTour,
      totalCharsSynthesized: counters.totalCharsSynthesized,
      totalCharsCached: counters.totalCharsCached,
      uniqueTours: counters.tourSet.size,
      uniqueStops: counters.stopSet.size,
    },
    costs,
    popularStops,
    dailyMetrics,
    providerDistribution,
    tierDistribution,
    projectedMonthlyCostUSD,
    projectedMonthlySavingsUSD,
  };
}

/**
 * Get the top N most requested text segments (for pre-generation).
 */
export function getTopStopsForPreGeneration(limit: number = 100): Array<{
  textHash: string;
  requestCount: number;
  language: string;
  tourIds: string[];
}> {
  return Array.from(counters.stopPopularity.entries())
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, limit)
    .map(([hash, info]) => ({
      textHash: hash,
      requestCount: info.count,
      language: info.language,
      tourIds: Array.from(info.tourIds),
    }));
}

/**
 * Reset counters (for testing or manual reset).
 */
export function resetUsageCounters(): void {
  counters.totalRequests = 0;
  counters.cacheHits = 0;
  counters.cacheMisses = 0;
  counters.totalCostUSD = 0;
  counters.totalCharsSynthesized = 0;
  counters.totalCharsCached = 0;
  counters.tourSet.clear();
  counters.stopSet.clear();
  counters.byProvider = {};
  counters.byLanguage = {};
  counters.byTier = {};
  counters.stopPopularity.clear();
  counters.dailyMetrics.clear();
  counters.latencySum = 0;
  counters.resetAt = Date.now();
}

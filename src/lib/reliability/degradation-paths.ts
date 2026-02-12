/**
 * =============================================================================
 * GRACEFUL DEGRADATION — Fallback strategies for dependency failures
 * =============================================================================
 *
 * Defines degradation paths for every external dependency:
 *
 *   ┌────────────────────┬──────────────────────────────────────────────────────┐
 *   │ Dependency         │ Degradation Chain                                    │
 *   ├────────────────────┼──────────────────────────────────────────────────────┤
 *   │ ElevenLabs TTS     │ ElevenLabs → Edge TTS → cached audio → text-only   │
 *   │ Edge TTS           │ Edge TTS → browser TTS → cached audio → text-only  │
 *   │ Redis cache        │ Redis → in-memory LRU → proceed without cache      │
 *   │ PostgreSQL DB      │ Read replica → stale cache → minimal static data   │
 *   │ OpenAI / LLM       │ LLM → cached tour → pre-generated templates       │
 *   │ Stripe API         │ Stripe → webhook replay queue → manual fallback    │
 *   │ CDN (audio)        │ CDN → origin → stale-while-revalidate              │
 *   │ Object storage     │ S3/R2 → CDN cache → embedded fallback data         │
 *   └────────────────────┴──────────────────────────────────────────────────────┘
 *
 * Every degradation path:
 *   1. Is triggered automatically via circuit breaker state
 *   2. Emits metrics about which fallback was used
 *   3. Preserves a usable (if reduced) experience
 *   4. Has a clear "return to normal" path
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type DependencyName =
  | "elevenlabs"
  | "edge-tts"
  | "redis"
  | "postgresql"
  | "llm-api"
  | "stripe"
  | "cdn"
  | "object-storage";

export type DegradationLevel =
  | "healthy"         // All systems operational
  | "degraded_minor"  // Using fallback, minimal user impact
  | "degraded_major"  // Reduced functionality, users notice
  | "emergency"       // Core feature unavailable, emergency UX
  | "offline";        // Service cannot function

export interface FallbackStep {
  /** Step order (1 = first fallback) */
  order: number;
  /** Fallback name */
  name: string;
  /** What this fallback provides */
  capability: string;
  /** User experience impact */
  userImpact: "none" | "minor" | "noticeable" | "significant";
  /** Degradation level this step represents */
  level: DegradationLevel;
  /** How the fallback is activated */
  trigger: string;
  /** How to detect the fallback is active */
  detectionMetric: string;
}

export interface DegradationPath {
  /** Dependency name */
  dependency: DependencyName;
  /** Human description */
  description: string;
  /** Ordered fallback chain */
  fallbackChain: FallbackStep[];
  /** Circuit breaker name to watch */
  circuitBreaker: string;
  /** How to return to normal */
  recoveryStrategy: string;
  /** SLO that this path protects */
  protectedSLO: string;
}

export interface DependencyHealthStatus {
  dependency: DependencyName;
  status: DegradationLevel;
  activeFallback: string | null;
  lastHealthy: number;
  consecutiveFailures: number;
  message: string;
}

export interface SystemHealthSnapshot {
  timestamp: number;
  overallLevel: DegradationLevel;
  dependencies: DependencyHealthStatus[];
  activeIncidents: string[];
  sloImpact: string[];
}

// =============================================================================
// DEGRADATION PATHS
// =============================================================================

export const DEGRADATION_PATHS: DegradationPath[] = [
  // ═══════════════════════════════════════════════════════════════════════════
  // TTS PROVIDER OUTAGES
  // ═══════════════════════════════════════════════════════════════════════════

  {
    dependency: "elevenlabs",
    description: "ElevenLabs premium TTS provider",
    circuitBreaker: "elevenlabs",
    protectedSLO: "slo-tts-success",
    recoveryStrategy: "Circuit breaker half-open probes → successful synthesis → close breaker → resume premium routing",
    fallbackChain: [
      {
        order: 1,
        name: "Edge TTS fallback",
        capability: "Neural-quality TTS via Microsoft Edge TTS (free)",
        userImpact: "minor",
        level: "degraded_minor",
        trigger: "ElevenLabs circuit breaker opens",
        detectionMetric: 'musestream_tts_fallback_total{from="elevenlabs",to="edge-tts"}',
      },
      {
        order: 2,
        name: "Cached audio",
        capability: "Serve previously synthesized audio from Redis/CDN cache",
        userImpact: "none",
        level: "degraded_minor",
        trigger: "Edge TTS also failing",
        detectionMetric: 'musestream_tts_cache_hits_total{cache_layer="redis"}',
      },
      {
        order: 3,
        name: "Text-only mode",
        capability: "Show tour narration as text, no audio playback",
        userImpact: "significant",
        level: "degraded_major",
        trigger: "All TTS providers and cache unavailable",
        detectionMetric: 'musestream_tts_fallback_total{to="text-only"}',
      },
    ],
  },

  {
    dependency: "edge-tts",
    description: "Microsoft Edge TTS (standard/free tier)",
    circuitBreaker: "edge-tts",
    protectedSLO: "slo-tts-success",
    recoveryStrategy: "Circuit breaker half-open probes → successful synthesis → close breaker",
    fallbackChain: [
      {
        order: 1,
        name: "Browser TTS",
        capability: "Client-side Web Speech API synthesis",
        userImpact: "noticeable",
        level: "degraded_major",
        trigger: "Edge TTS circuit breaker opens",
        detectionMetric: 'musestream_tts_fallback_total{from="edge-tts",to="browser"}',
      },
      {
        order: 2,
        name: "Cached audio",
        capability: "Serve previously synthesized audio from cache",
        userImpact: "none",
        level: "degraded_minor",
        trigger: "Browser TTS unavailable (server-side context)",
        detectionMetric: 'musestream_tts_cache_hits_total{cache_layer="cdn"}',
      },
      {
        order: 3,
        name: "Text-only mode",
        capability: "Display narration text without audio",
        userImpact: "significant",
        level: "degraded_major",
        trigger: "All audio sources exhausted",
        detectionMetric: 'musestream_tts_fallback_total{to="text-only"}',
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // DATABASE LATENCY / OUTAGE
  // ═══════════════════════════════════════════════════════════════════════════

  {
    dependency: "postgresql",
    description: "Primary PostgreSQL database",
    circuitBreaker: "database",
    protectedSLO: "slo-api-availability",
    recoveryStrategy: "Monitor connection pool recovery → close breaker → drain read replica traffic → resume primary",
    fallbackChain: [
      {
        order: 1,
        name: "Read replica",
        capability: "Route read queries to replica (eventually consistent)",
        userImpact: "minor",
        level: "degraded_minor",
        trigger: "Primary DB latency > 500ms sustained for 30s",
        detectionMetric: "musestream_db_replica_reads_total",
      },
      {
        order: 2,
        name: "Stale cache serving",
        capability: "Serve cached API responses (tours, museum data) with staleness indicator",
        userImpact: "noticeable",
        level: "degraded_major",
        trigger: "DB circuit breaker opens",
        detectionMetric: "musestream_stale_cache_serves_total",
      },
      {
        order: 3,
        name: "Static fallback data",
        capability: "Pre-baked museum data from build-time snapshot (read-only)",
        userImpact: "significant",
        level: "emergency",
        trigger: "Both primary and replica unavailable",
        detectionMetric: "musestream_static_fallback_serves_total",
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // CACHE OUTAGES
  // ═══════════════════════════════════════════════════════════════════════════

  {
    dependency: "redis",
    description: "Redis cache layer (TTS cache, sessions, rate limits)",
    circuitBreaker: "redis",
    protectedSLO: "slo-session-restore",
    recoveryStrategy: "Redis reconnection attempts → cache warmup on recovery → close breaker",
    fallbackChain: [
      {
        order: 1,
        name: "In-memory LRU cache",
        capability: "Node.js process-local LRU cache (limited size, not shared across instances)",
        userImpact: "minor",
        level: "degraded_minor",
        trigger: "Redis circuit breaker opens",
        detectionMetric: "musestream_inmemory_cache_hits_total",
      },
      {
        order: 2,
        name: "Proceed without cache",
        capability: "All requests hit origin (DB / TTS provider directly). Higher latency, higher cost.",
        userImpact: "noticeable",
        level: "degraded_major",
        trigger: "In-memory cache capacity exceeded",
        detectionMetric: "musestream_cache_bypass_total",
      },
    ],
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // THIRD-PARTY API FAILURES
  // ═══════════════════════════════════════════════════════════════════════════

  {
    dependency: "llm-api",
    description: "OpenAI / LLM provider for tour generation",
    circuitBreaker: "llm-api",
    protectedSLO: "slo-tour-gen-success",
    recoveryStrategy: "Circuit breaker half-open → test with low-priority request → close → resume generation",
    fallbackChain: [
      {
        order: 1,
        name: "Cached tour serving",
        capability: "Serve previously generated tours from cache. New generation queued for retry.",
        userImpact: "minor",
        level: "degraded_minor",
        trigger: "LLM circuit breaker opens",
        detectionMetric: "musestream_cached_tour_serves_total",
      },
      {
        order: 2,
        name: "Pre-generated template tours",
        capability: "Generic museum tours built at deploy time. Less personalized but functional.",
        userImpact: "noticeable",
        level: "degraded_major",
        trigger: "Cache miss for requested museum + no LLM available",
        detectionMetric: "musestream_template_tour_serves_total",
      },
      {
        order: 3,
        name: "Tour generation queued",
        capability: "Inform user tour is being prepared, deliver via push notification when LLM recovers",
        userImpact: "significant",
        level: "emergency",
        trigger: "No cached or template tours available",
        detectionMetric: "musestream_queued_generations_total",
      },
    ],
  },

  {
    dependency: "stripe",
    description: "Stripe billing and payment processing",
    circuitBreaker: "stripe",
    protectedSLO: "slo-billing-webhook",
    recoveryStrategy: "Queue failed billing ops → retry on recovery → reconcile ledger",
    fallbackChain: [
      {
        order: 1,
        name: "Webhook replay queue",
        capability: "Store webhook events in dead-letter queue for reprocessing",
        userImpact: "minor",
        level: "degraded_minor",
        trigger: "Stripe API returning 5xx",
        detectionMetric: "musestream_stripe_dlq_size",
      },
      {
        order: 2,
        name: "Graceful billing pause",
        capability: "Continue serving users, defer billing checks, queue plan changes",
        userImpact: "noticeable",
        level: "degraded_major",
        trigger: "Stripe circuit breaker opens",
        detectionMetric: "musestream_billing_deferred_total",
      },
    ],
  },

  {
    dependency: "cdn",
    description: "CDN for audio assets and static content",
    circuitBreaker: "cdn",
    protectedSLO: "slo-tts-success",
    recoveryStrategy: "CDN recovery detected via health check → clear stale flags → resume normal routing",
    fallbackChain: [
      {
        order: 1,
        name: "Origin fallback",
        capability: "Serve audio directly from origin (higher latency, higher origin load)",
        userImpact: "minor",
        level: "degraded_minor",
        trigger: "CDN returning errors",
        detectionMetric: "musestream_cdn_origin_fallback_total",
      },
      {
        order: 2,
        name: "Stale-while-revalidate",
        capability: "Serve stale cached content while attempting to revalidate",
        userImpact: "none",
        level: "degraded_minor",
        trigger: "Origin also slow",
        detectionMetric: "musestream_stale_revalidate_total",
      },
    ],
  },

  {
    dependency: "object-storage",
    description: "S3/R2 for museum images and data",
    circuitBreaker: "object-storage",
    protectedSLO: "slo-api-availability",
    recoveryStrategy: "Object storage recovery → cache warmup → clear fallback flags",
    fallbackChain: [
      {
        order: 1,
        name: "CDN cached version",
        capability: "Serve from CDN cache (may be stale)",
        userImpact: "none",
        level: "degraded_minor",
        trigger: "Object storage returning errors",
        detectionMetric: "musestream_storage_cdn_fallback_total",
      },
      {
        order: 2,
        name: "Embedded fallback data",
        capability: "Essential museum metadata baked into the build",
        userImpact: "noticeable",
        level: "degraded_major",
        trigger: "CDN cache also empty",
        detectionMetric: "musestream_embedded_fallback_total",
      },
    ],
  },
];

// =============================================================================
// IN-MEMORY LRU CACHE (Redis fallback)
// =============================================================================

export class LRUCache<V> {
  private cache = new Map<string, { value: V; expiresAt: number }>();

  constructor(
    private readonly maxSize: number = 1000,
    private readonly defaultTTLMs: number = 300_000, // 5 min
  ) {}

  get(key: string): V | undefined {
    const entry = this.cache.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return undefined;
    }
    // Move to end (most recently used)
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.value;
  }

  set(key: string, value: V, ttlMs?: number): void {
    if (this.cache.has(key)) this.cache.delete(key);
    if (this.cache.size >= this.maxSize) {
      // Evict least recently used (first entry)
      const first = this.cache.keys().next();
      if (!first.done) this.cache.delete(first.value);
    }
    this.cache.set(key, { value, expiresAt: Date.now() + (ttlMs ?? this.defaultTTLMs) });
  }

  get size(): number { return this.cache.size; }
  clear(): void { this.cache.clear(); }
}

// =============================================================================
// DEPENDENCY HEALTH TRACKER
// =============================================================================

export class DependencyHealthTracker {
  private statuses = new Map<DependencyName, DependencyHealthStatus>();

  constructor() {
    for (const path of DEGRADATION_PATHS) {
      this.statuses.set(path.dependency, {
        dependency: path.dependency,
        status: "healthy",
        activeFallback: null,
        lastHealthy: Date.now(),
        consecutiveFailures: 0,
        message: "Operating normally",
      });
    }
  }

  /** Record a successful health check */
  recordSuccess(dep: DependencyName): void {
    const status = this.statuses.get(dep);
    if (!status) return;
    status.status = "healthy";
    status.activeFallback = null;
    status.lastHealthy = Date.now();
    status.consecutiveFailures = 0;
    status.message = "Operating normally";
  }

  /** Record a failure and determine degradation level */
  recordFailure(dep: DependencyName, error?: string): DegradationLevel {
    const status = this.statuses.get(dep);
    if (!status) return "healthy";

    status.consecutiveFailures++;

    const path = DEGRADATION_PATHS.find((p) => p.dependency === dep);
    if (!path) return "healthy";

    // Find appropriate fallback level based on consecutive failures
    const fallbackIndex = Math.min(status.consecutiveFailures - 1, path.fallbackChain.length - 1);
    const activeFallback = path.fallbackChain[fallbackIndex];

    if (activeFallback) {
      status.status = activeFallback.level;
      status.activeFallback = activeFallback.name;
      status.message = error || `Using fallback: ${activeFallback.name}`;
    }

    return status.status;
  }

  /** Get current snapshot of all dependency health */
  snapshot(): SystemHealthSnapshot {
    const deps = [...this.statuses.values()];
    const levels: DegradationLevel[] = deps.map((d) => d.status);

    let overallLevel: DegradationLevel = "healthy";
    if (levels.includes("offline")) overallLevel = "offline";
    else if (levels.includes("emergency")) overallLevel = "emergency";
    else if (levels.includes("degraded_major")) overallLevel = "degraded_major";
    else if (levels.includes("degraded_minor")) overallLevel = "degraded_minor";

    const activeIncidents = deps
      .filter((d) => d.status !== "healthy")
      .map((d) => `${d.dependency}: ${d.message}`);

    const sloImpact = deps
      .filter((d) => d.status !== "healthy")
      .map((d) => {
        const path = DEGRADATION_PATHS.find((p) => p.dependency === d.dependency);
        return path?.protectedSLO || "";
      })
      .filter(Boolean);

    return {
      timestamp: Date.now(),
      overallLevel,
      dependencies: deps,
      activeIncidents,
      sloImpact: [...new Set(sloImpact)],
    };
  }

  /** Get degradation path for a dependency */
  getDegradationPath(dep: DependencyName): DegradationPath | undefined {
    return DEGRADATION_PATHS.find((p) => p.dependency === dep);
  }
}

// =============================================================================
// FALLBACK EXECUTOR
// =============================================================================

/**
 * Execute a function with automatic fallback chain.
 * Tries each fallback in order until one succeeds.
 */
export async function executeWithFallbacks<T>(
  primary: () => Promise<T>,
  fallbacks: Array<{ name: string; fn: () => Promise<T> }>,
  onFallback?: (name: string, error: unknown) => void,
): Promise<{ result: T; usedFallback: string | null }> {
  try {
    const result = await primary();
    return { result, usedFallback: null };
  } catch (primaryError) {
    for (const fallback of fallbacks) {
      try {
        onFallback?.(fallback.name, primaryError);
        const result = await fallback.fn();
        return { result, usedFallback: fallback.name };
      } catch {
        continue; // Try next fallback
      }
    }
    // All fallbacks failed — rethrow primary error
    throw primaryError;
  }
}

// =============================================================================
// EXPORTS / SINGLETON
// =============================================================================

const globalForHealth = globalThis as unknown as { depHealthTracker?: DependencyHealthTracker };
export const healthTracker: DependencyHealthTracker =
  globalForHealth.depHealthTracker ?? new DependencyHealthTracker();
if (process.env.NODE_ENV !== "production") {
  globalForHealth.depHealthTracker = healthTracker;
}

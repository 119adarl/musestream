/**
 * =============================================================================
 * CACHE STRATEGY — Tiered local cache for museum tour data
 * =============================================================================
 *
 * Provides a unified cache layer with:
 *
 *   TIERED STALENESS    Fresh → Stale → Expired (age-based)
 *   LRU EVICTION        When storage budget is exceeded, evict oldest/coldest
 *   WARM / COLD         Active tour = warm (never evict). Inactive = cold.
 *   STORAGE BUDGET      Per-device limit, respects user's storage quota
 *   WRITE-THROUGH       On cache miss + API hit, write to cache before returning
 *
 * CACHE TIERS:
 *
 *   HOT (< 1h)     → Return immediately, no revalidation
 *   WARM (1h–6h)   → Return immediately, revalidate in background
 *   STALE (6h–7d)  → Return with warning, revalidate eagerly
 *   EXPIRED (> 7d) → Evict on next cleanup pass, don't serve
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

/** Cache entry freshness tier */
export type CacheFreshness = "hot" | "warm" | "stale" | "expired";

/** A single cache entry */
export interface CacheEntry<T = unknown> {
  /** Unique cache key */
  key: string;
  /** The cached data */
  data: T;
  /** When this entry was first cached */
  createdAt: Date;
  /** When this entry was last accessed (for LRU) */
  lastAccessedAt: Date;
  /** When this entry was last written/updated */
  lastWrittenAt: Date;
  /** Content hash for staleness detection */
  contentHash: string;
  /** Size estimate in bytes */
  sizeBytes: number;
  /** Associated tour ID (for warm/cold tagging) */
  tourId: string | null;
  /** Whether this entry is pinned (never evict) */
  pinned: boolean;
  /** Custom TTL override (null = use default tier thresholds) */
  ttlMs: number | null;
}

/** Cache lookup result */
export interface CacheLookup<T> {
  /** The data (null if miss) */
  data: T | null;
  /** Whether the cache had an entry */
  hit: boolean;
  /** Freshness tier of the entry */
  freshness: CacheFreshness | null;
  /** Whether background revalidation is recommended */
  shouldRevalidate: boolean;
  /** Whether the data should be shown with a warning */
  showWarning: boolean;
  /** Age of the entry in ms */
  ageMs: number | null;
}

/** Cache statistics */
export interface CacheStrategyStats {
  /** Number of entries */
  entryCount: number;
  /** Total size in bytes */
  totalSizeBytes: number;
  /** Entries by freshness tier */
  byFreshness: Record<CacheFreshness, number>;
  /** Entries by warm/cold status */
  warmEntries: number;
  coldEntries: number;
  /** Hit rate (lifetime) */
  hitRate: number;
  /** Budget utilization (0-1) */
  budgetUtilization: number;
  /** Number of evictions since creation */
  evictionCount: number;
}

/** Cache strategy configuration */
export interface CacheStrategyConfig {
  /** Maximum storage budget in bytes (default: 500MB) */
  maxSizeBytes: number;
  /** HOT threshold in ms (default: 1 hour) */
  hotThresholdMs: number;
  /** WARM threshold in ms (default: 6 hours) */
  warmThresholdMs: number;
  /** STALE threshold in ms (default: 7 days) */
  staleThresholdMs: number;
  /** LRU eviction batch size */
  evictionBatchSize: number;
  /** Percentage of budget to free on eviction (0-1) */
  evictionTargetRatio: number;
  /** Active tour IDs (warm — never evict) */
  warmTourIds: Set<string>;
}

// =============================================================================
// CONSTANTS
// =============================================================================

export const DEFAULT_CACHE_CONFIG: CacheStrategyConfig = {
  maxSizeBytes: 500 * 1024 * 1024, // 500MB
  hotThresholdMs: 1 * 60 * 60 * 1000,  // 1 hour
  warmThresholdMs: 6 * 60 * 60 * 1000, // 6 hours
  staleThresholdMs: 7 * 24 * 60 * 60 * 1000, // 7 days
  evictionBatchSize: 10,
  evictionTargetRatio: 0.2, // Free 20% of budget
  warmTourIds: new Set(),
};

// =============================================================================
// FRESHNESS CALCULATION
// =============================================================================

/**
 * Determine the freshness tier of a cache entry.
 */
export function determineFreshness(
  entry: { lastWrittenAt: Date; ttlMs: number | null },
  config: CacheStrategyConfig = DEFAULT_CACHE_CONFIG,
): CacheFreshness {
  const age = Date.now() - entry.lastWrittenAt.getTime();

  // Custom TTL override
  if (entry.ttlMs !== null) {
    if (age < entry.ttlMs * 0.5) return "hot";
    if (age < entry.ttlMs) return "warm";
    if (age < entry.ttlMs * 2) return "stale";
    return "expired";
  }

  // Default tier thresholds
  if (age < config.hotThresholdMs) return "hot";
  if (age < config.warmThresholdMs) return "warm";
  if (age < config.staleThresholdMs) return "stale";
  return "expired";
}

/**
 * Determine whether an entry should trigger background revalidation.
 */
export function shouldRevalidate(freshness: CacheFreshness): boolean {
  return freshness === "warm" || freshness === "stale";
}

/**
 * Determine whether stale data should be shown with a warning.
 */
export function shouldShowWarning(freshness: CacheFreshness): boolean {
  return freshness === "stale";
}

// =============================================================================
// CACHE STORE
// =============================================================================

/**
 * In-memory cache store with tiered staleness and LRU eviction.
 *
 * In production, this would be backed by IndexedDB (via the existing tour-db).
 * This implementation provides the strategy logic that can be layered over
 * any persistence backend.
 *
 * Usage:
 *   const cache = new CacheStore();
 *   cache.set("tour:123", tourData, { tourId: "123", sizeBytes: 50000 });
 *   const result = cache.get<TourData>("tour:123");
 *   if (result.hit && !result.shouldRevalidate) { useDirectly(result.data); }
 */
export class CacheStore {
  private entries = new Map<string, CacheEntry>();
  private config: CacheStrategyConfig;
  private hits = 0;
  private misses = 0;
  private evictions = 0;

  constructor(config: Partial<CacheStrategyConfig> = {}) {
    this.config = {
      ...DEFAULT_CACHE_CONFIG,
      ...config,
      warmTourIds: config.warmTourIds ?? new Set(DEFAULT_CACHE_CONFIG.warmTourIds),
    };
  }

  /**
   * Get an entry from the cache.
   */
  get<T = unknown>(key: string): CacheLookup<T> {
    const entry = this.entries.get(key);

    if (!entry) {
      this.misses++;
      return {
        data: null,
        hit: false,
        freshness: null,
        shouldRevalidate: false,
        showWarning: false,
        ageMs: null,
      };
    }

    const freshness = determineFreshness(entry, this.config);

    // Don't serve expired entries
    if (freshness === "expired") {
      this.misses++;
      return {
        data: null,
        hit: false,
        freshness: "expired",
        shouldRevalidate: true,
        showWarning: false,
        ageMs: Date.now() - entry.lastWrittenAt.getTime(),
      };
    }

    // Update access time (LRU)
    entry.lastAccessedAt = new Date();
    this.hits++;

    return {
      data: entry.data as T,
      hit: true,
      freshness,
      shouldRevalidate: shouldRevalidate(freshness),
      showWarning: shouldShowWarning(freshness),
      ageMs: Date.now() - entry.lastWrittenAt.getTime(),
    };
  }

  /**
   * Set (write-through) a cache entry.
   */
  set<T = unknown>(
    key: string,
    data: T,
    opts: {
      tourId?: string;
      sizeBytes?: number;
      pinned?: boolean;
      ttlMs?: number;
      contentHash?: string;
    } = {},
  ): void {
    const existing = this.entries.get(key);
    const now = new Date();

    const sizeBytes = opts.sizeBytes ?? this.estimateSize(data);

    const entry: CacheEntry<T> = {
      key,
      data,
      createdAt: existing?.createdAt ?? now,
      lastAccessedAt: now,
      lastWrittenAt: now,
      contentHash: opts.contentHash ?? "",
      sizeBytes,
      tourId: opts.tourId ?? existing?.tourId ?? null,
      pinned: opts.pinned ?? existing?.pinned ?? false,
      ttlMs: opts.ttlMs ?? existing?.ttlMs ?? null,
    };

    this.entries.set(key, entry as CacheEntry);

    // Check if we need to evict
    if (this.getTotalSize() > this.config.maxSizeBytes) {
      this.evict();
    }
  }

  /**
   * Delete a specific entry.
   */
  delete(key: string): boolean {
    return this.entries.delete(key);
  }

  /**
   * Check if a key exists (without updating access time).
   */
  has(key: string): boolean {
    const entry = this.entries.get(key);
    if (!entry) return false;
    const freshness = determineFreshness(entry, this.config);
    return freshness !== "expired";
  }

  /**
   * Pin a tour's entries (warm — never evict).
   */
  pinTour(tourId: string): void {
    this.config.warmTourIds.add(tourId);
    for (const entry of this.entries.values()) {
      if (entry.tourId === tourId) {
        entry.pinned = true;
      }
    }
  }

  /**
   * Unpin a tour's entries (cold — eligible for eviction).
   */
  unpinTour(tourId: string): void {
    this.config.warmTourIds.delete(tourId);
    for (const entry of this.entries.values()) {
      if (entry.tourId === tourId) {
        entry.pinned = false;
      }
    }
  }

  /**
   * Run LRU eviction to bring storage under budget.
   */
  evict(): number {
    const target = this.config.maxSizeBytes * (1 - this.config.evictionTargetRatio);
    let currentSize = this.getTotalSize();
    let evicted = 0;

    if (currentSize <= target) return 0;

    // Get eviction candidates: not pinned, not warm tour
    const candidates = Array.from(this.entries.values())
      .filter(
        (e) =>
          !e.pinned &&
          !(e.tourId && this.config.warmTourIds.has(e.tourId)),
      )
      // Evict expired first, then stale, then by LRU
      .sort((a, b) => {
        const fa = determineFreshness(a, this.config);
        const fb = determineFreshness(b, this.config);
        const priority: Record<CacheFreshness, number> = {
          expired: 0,
          stale: 1,
          warm: 2,
          hot: 3,
        };
        if (priority[fa] !== priority[fb]) return priority[fa] - priority[fb];
        return a.lastAccessedAt.getTime() - b.lastAccessedAt.getTime();
      });

    for (const candidate of candidates) {
      if (currentSize <= target) break;

      this.entries.delete(candidate.key);
      currentSize -= candidate.sizeBytes;
      evicted++;
      this.evictions++;
    }

    return evicted;
  }

  /**
   * Cleanup: remove all expired entries.
   */
  cleanup(): number {
    let removed = 0;
    for (const [key, entry] of this.entries) {
      const freshness = determineFreshness(entry, this.config);
      if (freshness === "expired") {
        this.entries.delete(key);
        removed++;
        this.evictions++;
      }
    }
    return removed;
  }

  /**
   * Get cache statistics.
   */
  getStats(): CacheStrategyStats {
    const byFreshness: Record<CacheFreshness, number> = {
      hot: 0,
      warm: 0,
      stale: 0,
      expired: 0,
    };

    let warmEntries = 0;
    let coldEntries = 0;

    for (const entry of this.entries.values()) {
      const freshness = determineFreshness(entry, this.config);
      byFreshness[freshness]++;

      if (entry.pinned || (entry.tourId && this.config.warmTourIds.has(entry.tourId))) {
        warmEntries++;
      } else {
        coldEntries++;
      }
    }

    const totalSize = this.getTotalSize();
    const totalLookups = this.hits + this.misses;

    return {
      entryCount: this.entries.size,
      totalSizeBytes: totalSize,
      byFreshness,
      warmEntries,
      coldEntries,
      hitRate: totalLookups > 0 ? this.hits / totalLookups : 0,
      budgetUtilization: totalSize / this.config.maxSizeBytes,
      evictionCount: this.evictions,
    };
  }

  /**
   * Clear all entries.
   */
  clear(): void {
    this.entries.clear();
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }

  /**
   * Get all entries for a specific tour.
   */
  getEntriesForTour(tourId: string): CacheEntry[] {
    return Array.from(this.entries.values()).filter((e) => e.tourId === tourId);
  }

  // ── Internal ──────────────────────────────────────────────────────────

  private getTotalSize(): number {
    let total = 0;
    for (const entry of this.entries.values()) {
      total += entry.sizeBytes;
    }
    return total;
  }

  private estimateSize(data: unknown): number {
    if (data === null || data === undefined) return 0;
    if (typeof data === "string") return data.length * 2;
    if (typeof data === "number") return 8;
    if (typeof data === "boolean") return 4;
    try {
      return JSON.stringify(data).length * 2;
    } catch {
      return 1024; // Unknown — estimate 1KB
    }
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let cacheStore: CacheStore | null = null;

export function getCacheStore(config?: Partial<CacheStrategyConfig>): CacheStore {
  if (!cacheStore) {
    cacheStore = new CacheStore(config);
  }
  return cacheStore;
}

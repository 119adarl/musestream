/**
 * =============================================================================
 * TTL Hot Cache
 * =============================================================================
 *
 * Generic in-memory cache with per-entry time-to-live (TTL).
 * Used as L1 cache in front of the Postgres database so that
 * repeated reads within the same process don't hit the DB.
 *
 * The cache is process-local:
 *   - In serverless (Vercel), it persists only within a warm instance.
 *   - Cold starts always fall through to Postgres (which is the point).
 *
 * Default TTL: 10 minutes.
 */

export interface TTLCacheOptions {
  /** Time-to-live in milliseconds. Default: 10 minutes. */
  ttlMs?: number;
  /** Maximum number of entries. Oldest evicted when exceeded. Default: 100. */
  maxEntries?: number;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number; // Date.now() + ttlMs
}

const DEFAULT_TTL_MS = 10 * 60 * 1000; // 10 minutes
const DEFAULT_MAX_ENTRIES = 100;

export class TTLCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;

  constructor(options: TTLCacheOptions = {}) {
    this.ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    this.maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
  }

  /** Get a value if present and not expired. Returns undefined on miss. */
  get(key: string): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }

    return entry.value;
  }

  /** Set a value with TTL. */
  set(key: string, value: T): void {
    // Evict oldest if at capacity (Map iterates in insertion order)
    if (this.store.size >= this.maxEntries && !this.store.has(key)) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(key, {
      value,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  /** Check if a key is present and not expired. */
  has(key: string): boolean {
    return this.get(key) !== undefined;
  }

  /** Remove a specific key. */
  delete(key: string): void {
    this.store.delete(key);
  }

  /** Clear all entries. */
  clear(): void {
    this.store.clear();
  }

  /** Number of entries (including potentially expired ones). */
  get size(): number {
    return this.store.size;
  }
}

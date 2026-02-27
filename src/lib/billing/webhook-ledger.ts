/**
 * =============================================================================
 * WEBHOOK EVENT LEDGER — Idempotency, audit trail, dead-letter queue
 * =============================================================================
 *
 * Every Stripe webhook event flows through the ledger:
 *
 *   1. RECEIVE  → Record event ID, type, timestamp, raw payload
 *   2. GUARD    → Idempotency check: skip if already completed
 *   3. PROCESS  → Delegate to handler; mark processing
 *   4. COMPLETE → Mark completed with result
 *   — or —
 *   4. FAIL     → Mark failed with error; increment attempt count
 *   5. DLQ      → After MAX_ATTEMPTS failures, move to dead-letter queue
 *
 * Why this matters:
 *   - Stripe retries webhooks on non-2xx responses (up to ~30 times over days)
 *   - Without idempotency, retries cause duplicate subscription updates
 *   - Without a DLQ, permanently failing events are lost forever
 *   - Without an audit trail, there's no way to debug billing discrepancies
 *
 * Storage:
 *   - Redis (production): Hash per event, Sorted Set for DLQ, List for recent
 *   - In-memory (dev/test): Map-based equivalent
 *
 * Environment variables:
 *   REDIS_URL — Redis connection (falls back to in-memory)
 *
 * =============================================================================
 */

import { env } from "@/lib/env";

// =============================================================================
// TYPES
// =============================================================================

export type EventStatus =
  | "received"
  | "processing"
  | "completed"
  | "failed"
  | "dead_letter";

export interface LedgerEntry {
  /** Stripe event ID (evt_xxx) — primary key */
  eventId: string;
  /** Stripe event type (e.g., "invoice.paid") */
  eventType: string;
  /** Current processing status */
  status: EventStatus;
  /** Number of processing attempts */
  attempts: number;
  /** Stripe event creation timestamp */
  stripeCreatedAt: string;
  /** When we first received this event */
  receivedAt: string;
  /** When processing started (last attempt) */
  processingAt?: string;
  /** When processing completed successfully */
  completedAt?: string;
  /** When the event was moved to DLQ */
  deadLetteredAt?: string;
  /** Last error message (if failed) */
  lastError?: string;
  /** Processing result summary (if completed) */
  result?: string;
  /** Raw Stripe event payload (JSON string) */
  rawPayload: string;
  /** Idempotency key derived from event content */
  idempotencyKey: string;
}

export interface LedgerStats {
  total: number;
  received: number;
  processing: number;
  completed: number;
  failed: number;
  deadLetter: number;
  /** Events in the last hour */
  recentCount: number;
  /** Average processing time (ms) for completed events */
  avgProcessingTimeMs: number;
}

export interface DLQEntry extends LedgerEntry {
  status: "dead_letter";
}

// =============================================================================
// CONFIGURATION
// =============================================================================

/** Max processing attempts before moving to DLQ */
export const MAX_ATTEMPTS = 3;

/** Ledger entry TTL: 30 days */
const LEDGER_TTL_SEC = 30 * 24 * 60 * 60;

/** DLQ entry TTL: 90 days */
const DLQ_TTL_SEC = 90 * 24 * 60 * 60;

// =============================================================================
// STORE INTERFACE
// =============================================================================

export interface WebhookLedgerStore {
  /** Record a new event (or return existing if already recorded) */
  record(entry: LedgerEntry): Promise<{ isNew: boolean; existing?: LedgerEntry }>;

  /** Get a ledger entry by event ID */
  get(eventId: string): Promise<LedgerEntry | null>;

  /** Update an entry's status and fields */
  update(eventId: string, fields: Partial<LedgerEntry>): Promise<void>;

  /** Move an entry to the dead-letter queue */
  moveToDLQ(eventId: string): Promise<void>;

  /** Get all DLQ entries */
  getDLQ(): Promise<DLQEntry[]>;

  /** Remove an entry from DLQ (after successful replay) */
  removeDLQEntry(eventId: string): Promise<void>;

  /** Get recent entries (last N, ordered by receivedAt desc) */
  getRecent(limit: number): Promise<LedgerEntry[]>;

  /** Get entries by status */
  getByStatus(status: EventStatus, limit: number): Promise<LedgerEntry[]>;

  /** Get aggregate stats */
  getStats(): Promise<LedgerStats>;

  /** Clear all entries (testing only) */
  clear(): Promise<void>;
}

// =============================================================================
// MEMORY STORE
// =============================================================================

const memoryLedger = new Map<string, LedgerEntry>();
const memoryDLQ = new Map<string, DLQEntry>();

function createMemoryStore(): WebhookLedgerStore {
  return {
    async record(entry) {
      const existing = memoryLedger.get(entry.eventId);
      if (existing) {
        return { isNew: false, existing };
      }
      memoryLedger.set(entry.eventId, { ...entry });
      return { isNew: true };
    },

    async get(eventId) {
      return memoryLedger.get(eventId) ?? null;
    },

    async update(eventId, fields) {
      const entry = memoryLedger.get(eventId);
      if (!entry) return;
      Object.assign(entry, fields);
    },

    async moveToDLQ(eventId) {
      const entry = memoryLedger.get(eventId);
      if (!entry) return;
      entry.status = "dead_letter";
      entry.deadLetteredAt = new Date().toISOString();
      memoryDLQ.set(eventId, entry as DLQEntry);
    },

    async getDLQ() {
      return Array.from(memoryDLQ.values()).sort(
        (a, b) => new Date(b.deadLetteredAt!).getTime() - new Date(a.deadLetteredAt!).getTime(),
      );
    },

    async removeDLQEntry(eventId) {
      memoryDLQ.delete(eventId);
      const entry = memoryLedger.get(eventId);
      if (entry) {
        entry.status = "completed";
        entry.completedAt = new Date().toISOString();
      }
    },

    async getRecent(limit) {
      return Array.from(memoryLedger.values())
        .sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime())
        .slice(0, limit);
    },

    async getByStatus(status, limit) {
      return Array.from(memoryLedger.values())
        .filter((e) => e.status === status)
        .sort((a, b) => new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime())
        .slice(0, limit);
    },

    async getStats() {
      const entries = Array.from(memoryLedger.values());
      const now = Date.now();
      const oneHourAgo = now - 60 * 60 * 1000;

      const completed = entries.filter((e) => e.status === "completed");
      const processingTimes = completed
        .filter((e) => e.processingAt && e.completedAt)
        .map((e) => new Date(e.completedAt!).getTime() - new Date(e.processingAt!).getTime());

      return {
        total: entries.length,
        received: entries.filter((e) => e.status === "received").length,
        processing: entries.filter((e) => e.status === "processing").length,
        completed: completed.length,
        failed: entries.filter((e) => e.status === "failed").length,
        deadLetter: memoryDLQ.size,
        recentCount: entries.filter(
          (e) => new Date(e.receivedAt).getTime() > oneHourAgo,
        ).length,
        avgProcessingTimeMs:
          processingTimes.length > 0
            ? Math.round(
                processingTimes.reduce((a, b) => a + b, 0) / processingTimes.length,
              )
            : 0,
      };
    },

    async clear() {
      memoryLedger.clear();
      memoryDLQ.clear();
    },
  };
}

// =============================================================================
// REDIS STORE
// =============================================================================

function createRedisStore(): WebhookLedgerStore {
  const PREFIX = "stripe:webhook:";
  const DLQ_KEY = "stripe:webhook:dlq";
  const RECENT_KEY = "stripe:webhook:recent";

  async function getRedis() {
    const { default: Redis } = await import("ioredis");
    const url = env.REDIS_URL || "redis://localhost:6379";
    return new Redis(url, { maxRetriesPerRequest: 2, lazyConnect: true });
  }

  return {
    async record(entry) {
      const redis = await getRedis();
      try {
        const key = `${PREFIX}${entry.eventId}`;
        const existingRaw = await redis.get(key);
        if (existingRaw) {
          return { isNew: false, existing: JSON.parse(existingRaw) };
        }
        await redis.set(key, JSON.stringify(entry), "EX", LEDGER_TTL_SEC);
        await redis.lpush(RECENT_KEY, entry.eventId);
        await redis.ltrim(RECENT_KEY, 0, 999); // Keep last 1000
        return { isNew: true };
      } finally {
        redis.disconnect();
      }
    },

    async get(eventId) {
      const redis = await getRedis();
      try {
        const raw = await redis.get(`${PREFIX}${eventId}`);
        return raw ? JSON.parse(raw) : null;
      } finally {
        redis.disconnect();
      }
    },

    async update(eventId, fields) {
      const redis = await getRedis();
      try {
        const key = `${PREFIX}${eventId}`;
        const raw = await redis.get(key);
        if (!raw) return;
        const entry = { ...JSON.parse(raw), ...fields };
        await redis.set(key, JSON.stringify(entry), "EX", LEDGER_TTL_SEC);
      } finally {
        redis.disconnect();
      }
    },

    async moveToDLQ(eventId) {
      const redis = await getRedis();
      try {
        const key = `${PREFIX}${eventId}`;
        const raw = await redis.get(key);
        if (!raw) return;
        const entry = {
          ...JSON.parse(raw),
          status: "dead_letter",
          deadLetteredAt: new Date().toISOString(),
        };
        await redis.set(key, JSON.stringify(entry), "EX", DLQ_TTL_SEC);
        await redis.zadd(DLQ_KEY, Date.now(), eventId);
      } finally {
        redis.disconnect();
      }
    },

    async getDLQ() {
      const redis = await getRedis();
      try {
        const ids = await redis.zrevrange(DLQ_KEY, 0, -1);
        if (ids.length === 0) return [];
        const pipeline = redis.pipeline();
        for (const id of ids) pipeline.get(`${PREFIX}${id}`);
        const results = await pipeline.exec();
        return (results || [])
          .map((r) => (r[1] ? JSON.parse(r[1] as string) : null))
          .filter(Boolean) as DLQEntry[];
      } finally {
        redis.disconnect();
      }
    },

    async removeDLQEntry(eventId) {
      const redis = await getRedis();
      try {
        await redis.zrem(DLQ_KEY, eventId);
        const key = `${PREFIX}${eventId}`;
        const raw = await redis.get(key);
        if (raw) {
          const entry = {
            ...JSON.parse(raw),
            status: "completed",
            completedAt: new Date().toISOString(),
          };
          await redis.set(key, JSON.stringify(entry), "EX", LEDGER_TTL_SEC);
        }
      } finally {
        redis.disconnect();
      }
    },

    async getRecent(limit) {
      const redis = await getRedis();
      try {
        const ids = await redis.lrange(RECENT_KEY, 0, limit - 1);
        if (ids.length === 0) return [];
        const pipeline = redis.pipeline();
        for (const id of ids) pipeline.get(`${PREFIX}${id}`);
        const results = await pipeline.exec();
        return (results || [])
          .map((r) => (r[1] ? JSON.parse(r[1] as string) : null))
          .filter(Boolean) as LedgerEntry[];
      } finally {
        redis.disconnect();
      }
    },

    async getByStatus(status, limit) {
      // Not efficient in Redis without secondary index — scan recent
      const recent = await this.getRecent(1000);
      return recent.filter((e) => e.status === status).slice(0, limit);
    },

    async getStats() {
      const recent = await this.getRecent(1000);
      const dlq = await this.getDLQ();
      const now = Date.now();
      const oneHourAgo = now - 60 * 60 * 1000;

      const completed = recent.filter((e) => e.status === "completed");
      const processingTimes = completed
        .filter((e) => e.processingAt && e.completedAt)
        .map(
          (e) =>
            new Date(e.completedAt!).getTime() -
            new Date(e.processingAt!).getTime(),
        );

      return {
        total: recent.length,
        received: recent.filter((e) => e.status === "received").length,
        processing: recent.filter((e) => e.status === "processing").length,
        completed: completed.length,
        failed: recent.filter((e) => e.status === "failed").length,
        deadLetter: dlq.length,
        recentCount: recent.filter(
          (e) => new Date(e.receivedAt).getTime() > oneHourAgo,
        ).length,
        avgProcessingTimeMs:
          processingTimes.length > 0
            ? Math.round(
                processingTimes.reduce((a, b) => a + b, 0) /
                  processingTimes.length,
              )
            : 0,
      };
    },

    async clear() {
      // No-op in production Redis (use with caution)
      const redis = await getRedis();
      try {
        const ids = await redis.lrange(RECENT_KEY, 0, -1);
        if (ids.length) {
          const pipeline = redis.pipeline();
          for (const id of ids) pipeline.del(`${PREFIX}${id}`);
          pipeline.del(RECENT_KEY);
          pipeline.del(DLQ_KEY);
          await pipeline.exec();
        }
      } finally {
        redis.disconnect();
      }
    },
  };
}

// =============================================================================
// STORE SELECTION
// =============================================================================

let _store: WebhookLedgerStore | null = null;

export function getLedgerStore(): WebhookLedgerStore {
  if (_store) return _store;

  if (env.REDIS_URL && process.env.NODE_ENV === "production") {
    _store = createRedisStore();
  } else {
    _store = createMemoryStore();
  }

  return _store;
}

/** Override store (for testing) */
export function setLedgerStore(store: WebhookLedgerStore): void {
  _store = store;
}

/** Reset to auto-detection (for testing) */
export function resetLedgerStore(): void {
  _store = null;
  memoryLedger.clear();
  memoryDLQ.clear();
}

// =============================================================================
// IDEMPOTENCY HELPERS
// =============================================================================

/**
 * Derive an idempotency key from event ID.
 *
 * Stripe event IDs are already globally unique, so we use them directly.
 * In theory you could add a hash of the payload for extra safety, but
 * Stripe guarantees event ID uniqueness.
 */
export function deriveIdempotencyKey(eventId: string): string {
  return eventId;
}

/**
 * Check if an event has already been successfully processed.
 * Returns true if the event should be skipped (already completed).
 */
export async function isAlreadyProcessed(eventId: string): Promise<boolean> {
  const store = getLedgerStore();
  const entry = await store.get(eventId);
  return entry?.status === "completed";
}

/**
 * Check if an event is in the dead-letter queue.
 */
export async function isDeadLettered(eventId: string): Promise<boolean> {
  const store = getLedgerStore();
  const entry = await store.get(eventId);
  return entry?.status === "dead_letter";
}

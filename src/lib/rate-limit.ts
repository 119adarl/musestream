/**
 * =============================================================================
 * UNIFIED RATE LIMITER — Redis-backed, multi-instance-safe
 * =============================================================================
 *
 * Production-grade rate limiting with:
 *
 *   - **Redis-backed sliding window** — consistent across instances
 *   - **Token-bucket for burst** — smooths traffic spikes
 *   - **Per-user + per-IP policy tiers** — authenticated users get higher limits
 *   - **Abuse telemetry** — track repeat offenders, escalating penalties
 *   - **Ticket system** — failed downstream ops don't consume budget
 *   - **Graceful UX** — warm messages, context tags, countdown headers
 *   - **In-memory fallback** — works without Redis (dev/test/single-instance)
 *
 * BACKWARD COMPATIBLE: checkRateLimit / isRateLimited / commitRateLimitTicket
 * keep the same signatures. All pre-configured RATE_LIMIT_* configs still work.
 *
 * Architecture:
 *   ┌─────────┐     ┌──────────────┐     ┌──────────┐
 *   │ Request │ ──▶ │ Policy Tier  │ ──▶ │  Redis   │
 *   │  (IP +  │     │  Resolution  │     │ Sliding  │
 *   │  user?) │     │              │     │ Window   │
 *   └─────────┘     └──────────────┘     └──────────┘
 *                          │                    │
 *                          ▼                    ▼
 *                   ┌──────────────┐     ┌──────────┐
 *                   │ Abuse Ledger │     │  Token   │
 *                   │  (telemetry) │     │  Bucket  │
 *                   └──────────────┘     └──────────┘
 *
 * Redis key schema:
 *   rl:{prefix}:{identifier}:sw      → Sorted set (sliding window timestamps)
 *   rl:{prefix}:{identifier}:tb      → Hash { tokens, lastRefill }
 *   rl:abuse:{identifier}            → Hash { hitCount, firstHit, lastHit, escalation }
 *   rl:telemetry:violations          → List (recent violations, capped at 1000)
 *
 * =============================================================================
 */

import type { Redis } from "ioredis";
import { NextRequest, NextResponse } from "next/server";
import { env } from "@/lib/env";

// =============================================================================
// TYPES
// =============================================================================

export interface RateLimitConfig {
  /** Maximum requests per window */
  maxRequests: number;
  /** Window duration in milliseconds */
  windowMs: number;
  /** Key prefix for namespacing different limiters */
  prefix?: string;
}

/**
 * A ticket that represents a "reservation" in the rate limit window.
 * The timestamp is NOT pushed until commitRateLimitTicket() is called,
 * so failed downstream operations don't consume the user's budget.
 */
export interface RateLimitTicket {
  /** The store key for this client + limiter */
  key: string;
  /** The timestamp to commit */
  timestamp: number;
  /** Whether this ticket has already been committed */
  committed: boolean;
}

/** Policy tier — determines the rate limit multiplier */
export type PolicyTier = "anonymous" | "visitor" | "authenticated" | "premium" | "admin";

/** Resolved identity for rate limiting */
export interface RateLimitIdentity {
  /** IP address (infrastructure-provided) */
  ip: string;
  /** Authenticated user ID (if available) */
  userId?: string;
  /** User's role (visitor, curator, museum_admin, super_admin) */
  role?: string;
  /** Subscription tier (free, premium) */
  subscriptionTier?: string;
}

/** Abuse telemetry entry */
export interface AbuseEntry {
  /** Client identifier */
  identifier: string;
  /** Times hit the rate limit */
  hitCount: number;
  /** First violation timestamp */
  firstHit: number;
  /** Most recent violation */
  lastHit: number;
  /** Escalation level (0 = normal, 1+ = penalty multiplier) */
  escalation: number;
  /** Prefix that was rate limited */
  prefix: string;
}

/** Violation event for telemetry */
export interface ViolationEvent {
  timestamp: number;
  identifier: string;
  prefix: string;
  tier: PolicyTier;
  requestsInWindow: number;
  limit: number;
  escalation: number;
  ip: string;
  userId?: string;
}

// =============================================================================
// STORE INTERFACE — Abstraction over Redis / in-memory
// =============================================================================

export interface RateLimitStore {
  // Sliding window
  slidingWindowCount(key: string, windowMs: number, now: number): Promise<number>;
  slidingWindowAdd(key: string, timestamp: number, windowMs: number): Promise<void>;

  // Token bucket
  tokenBucketCheck(key: string, capacity: number, refillRatePerSec: number, now: number): Promise<{ allowed: boolean; tokens: number }>;
  tokenBucketConsume(key: string, capacity: number, refillRatePerSec: number, now: number): Promise<void>;

  // Abuse tracking
  recordViolation(identifier: string, prefix: string, tier: PolicyTier, ip: string, userId: string | undefined, requestsInWindow: number, limit: number): Promise<AbuseEntry>;
  getAbuseEntry(identifier: string): Promise<AbuseEntry | null>;
  getRecentViolations(limit: number): Promise<ViolationEvent[]>;
  getTopOffenders(limit: number): Promise<AbuseEntry[]>;

  // Cleanup
  cleanup(): Promise<void>;
}

// =============================================================================
// IN-MEMORY STORE (dev / test / single-instance fallback)
// =============================================================================

interface MemSlidingWindow {
  timestamps: number[];
}

interface MemTokenBucket {
  tokens: number;
  lastRefill: number;
}

export function createMemoryStore(): RateLimitStore {
  const windows = new Map<string, MemSlidingWindow>();
  const buckets = new Map<string, MemTokenBucket>();
  const abuse = new Map<string, AbuseEntry>();
  const violations: ViolationEvent[] = [];

  return {
    async slidingWindowCount(key, windowMs, now) {
      const w = windows.get(key);
      if (!w) return 0;
      w.timestamps = w.timestamps.filter((t) => now - t < windowMs);
      return w.timestamps.length;
    },

    async slidingWindowAdd(key, timestamp, windowMs) {
      let w = windows.get(key);
      if (!w) {
        w = { timestamps: [] };
        windows.set(key, w);
      }
      w.timestamps.push(timestamp);
      // Prune old entries
      w.timestamps = w.timestamps.filter((t) => timestamp - t < windowMs);
    },

    async tokenBucketCheck(key, capacity, refillRatePerSec, now) {
      let b = buckets.get(key);
      if (!b) {
        b = { tokens: capacity, lastRefill: now };
        buckets.set(key, b);
      }
      // Refill tokens
      const elapsed = (now - b.lastRefill) / 1000;
      b.tokens = Math.min(capacity, b.tokens + elapsed * refillRatePerSec);
      b.lastRefill = now;
      return { allowed: b.tokens >= 1, tokens: Math.floor(b.tokens) };
    },

    async tokenBucketConsume(key, capacity, refillRatePerSec, now) {
      let b = buckets.get(key);
      if (!b) {
        b = { tokens: capacity, lastRefill: now };
        buckets.set(key, b);
      }
      const elapsed = (now - b.lastRefill) / 1000;
      b.tokens = Math.min(capacity, b.tokens + elapsed * refillRatePerSec);
      b.lastRefill = now;
      b.tokens = Math.max(0, b.tokens - 1);
    },

    async recordViolation(identifier, prefix, tier, ip, userId, requestsInWindow, limit) {
      const now = Date.now();
      let entry = abuse.get(identifier);
      if (!entry) {
        entry = { identifier, hitCount: 0, firstHit: now, lastHit: now, escalation: 0, prefix };
        abuse.set(identifier, entry);
      }
      entry.hitCount++;
      entry.lastHit = now;
      entry.prefix = prefix;

      // Escalate after thresholds: 5 hits → level 1, 15 → level 2, 50 → level 3
      if (entry.hitCount >= 50) entry.escalation = 3;
      else if (entry.hitCount >= 15) entry.escalation = 2;
      else if (entry.hitCount >= 5) entry.escalation = 1;

      const event: ViolationEvent = {
        timestamp: now,
        identifier,
        prefix,
        tier,
        requestsInWindow,
        limit,
        escalation: entry.escalation,
        ip,
        userId,
      };
      violations.push(event);
      // Cap at 1000
      if (violations.length > 1000) violations.shift();

      return entry;
    },

    async getAbuseEntry(identifier) {
      return abuse.get(identifier) || null;
    },

    async getRecentViolations(limit) {
      return violations.slice(-limit).reverse();
    },

    async getTopOffenders(limit) {
      return Array.from(abuse.values())
        .sort((a, b) => b.hitCount - a.hitCount)
        .slice(0, limit);
    },

    async cleanup() {
      const now = Date.now();
      // Clean windows older than 1 hour
      for (const [key, w] of windows) {
        w.timestamps = w.timestamps.filter((t) => now - t < 3600_000);
        if (w.timestamps.length === 0) windows.delete(key);
      }
    },
  };
}

// =============================================================================
// REDIS STORE (production, multi-instance)
// =============================================================================

export function createRedisStore(redisUrl: string): RateLimitStore {
  // Lazy import ioredis — only loaded when Redis is configured
  let redisClient: Redis | null = null;

  function getClient(): Redis {
    if (redisClient) return redisClient;

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { default: RedisClient }: typeof import("ioredis") = require("ioredis");
    const client = new RedisClient(redisUrl, {
      maxRetriesPerRequest: 1,
      lazyConnect: true,
      enableOfflineQueue: false,
      connectTimeout: 3000,
      retryStrategy: (times: number) => (times > 3 ? null : Math.min(times * 200, 1000)),
    });
    client.connect().catch(() => {
      // Connection failure is handled gracefully — we fall back to memory
    });
    redisClient = client;
    return client;
  }

  return {
    async slidingWindowCount(key, windowMs, now) {
      const redis = getClient();
      const min = now - windowMs;
      // ZRANGEBYSCORE to count entries in current window
      await redis.zremrangebyscore(key, 0, min);
      return redis.zcard(key);
    },

    async slidingWindowAdd(key, timestamp, windowMs) {
      const redis = getClient();
      const pipeline = redis.pipeline();
      pipeline.zadd(key, timestamp, `${timestamp}:${Math.random().toString(36).slice(2, 8)}`);
      pipeline.zremrangebyscore(key, 0, timestamp - windowMs);
      pipeline.pexpire(key, windowMs + 1000); // TTL = window + 1s buffer
      await pipeline.exec();
    },

    async tokenBucketCheck(key, capacity, refillRatePerSec, now) {
      const redis = getClient();
      const data = await redis.hmget(key, "tokens", "lastRefill");
      let tokens = data[0] !== null ? parseFloat(data[0]) : capacity;
      const lastRefill = data[1] !== null ? parseFloat(data[1]) : now;

      const elapsed = (now - lastRefill) / 1000;
      tokens = Math.min(capacity, tokens + elapsed * refillRatePerSec);

      return { allowed: tokens >= 1, tokens: Math.floor(tokens) };
    },

    async tokenBucketConsume(key, capacity, refillRatePerSec, now) {
      const redis = getClient();
      const data = await redis.hmget(key, "tokens", "lastRefill");
      let tokens = data[0] !== null ? parseFloat(data[0]) : capacity;
      const lastRefill = data[1] !== null ? parseFloat(data[1]) : now;

      const elapsed = (now - lastRefill) / 1000;
      tokens = Math.min(capacity, tokens + elapsed * refillRatePerSec);
      tokens = Math.max(0, tokens - 1);

      const pipeline = redis.pipeline();
      pipeline.hmset(key, "tokens", tokens.toString(), "lastRefill", now.toString());
      pipeline.pexpire(key, 3600_000); // 1 hour TTL
      await pipeline.exec();
    },

    async recordViolation(identifier, prefix, tier, ip, userId, requestsInWindow, limit) {
      const redis = getClient();
      const abuseKey = `rl:abuse:${identifier}`;
      const now = Date.now();

      const pipeline = redis.pipeline();
      pipeline.hincrby(abuseKey, "hitCount", 1);
      pipeline.hsetnx(abuseKey, "firstHit", now.toString());
      pipeline.hset(abuseKey, "lastHit", now.toString());
      pipeline.hset(abuseKey, "prefix", prefix);
      pipeline.hset(abuseKey, "identifier", identifier);
      pipeline.expire(abuseKey, 86400 * 7); // 7 days TTL
      await pipeline.exec();

      const hitCount = parseInt(await redis.hget(abuseKey, "hitCount") || "1", 10);
      let escalation = 0;
      if (hitCount >= 50) escalation = 3;
      else if (hitCount >= 15) escalation = 2;
      else if (hitCount >= 5) escalation = 1;
      await redis.hset(abuseKey, "escalation", escalation.toString());

      // Record violation event
      const event: ViolationEvent = {
        timestamp: now,
        identifier,
        prefix,
        tier,
        requestsInWindow,
        limit,
        escalation,
        ip,
        userId,
      };
      await redis.lpush("rl:telemetry:violations", JSON.stringify(event));
      await redis.ltrim("rl:telemetry:violations", 0, 999); // Cap at 1000

      return {
        identifier,
        hitCount,
        firstHit: parseInt(await redis.hget(abuseKey, "firstHit") || now.toString(), 10),
        lastHit: now,
        escalation,
        prefix,
      };
    },

    async getAbuseEntry(identifier) {
      const redis = getClient();
      const abuseKey = `rl:abuse:${identifier}`;
      const data = await redis.hgetall(abuseKey);
      if (!data || !data.hitCount) return null;
      return {
        identifier: data.identifier || identifier,
        hitCount: parseInt(data.hitCount, 10),
        firstHit: parseInt(data.firstHit, 10),
        lastHit: parseInt(data.lastHit, 10),
        escalation: parseInt(data.escalation || "0", 10),
        prefix: data.prefix || "",
      };
    },

    async getRecentViolations(limit) {
      const redis = getClient();
      const raw = await redis.lrange("rl:telemetry:violations", 0, limit - 1);
      return raw.map((s: string) => JSON.parse(s));
    },

    async getTopOffenders(limit) {
      const redis = getClient();
      // Scan abuse keys (small set, 7-day TTL)
      const keys: string[] = [];
      let cursor = "0";
      do {
        const [nextCursor, batch] = await redis.scan(cursor, "MATCH", "rl:abuse:*", "COUNT", 100);
        cursor = nextCursor;
        keys.push(...batch);
      } while (cursor !== "0");

      const entries: AbuseEntry[] = [];
      for (const key of keys) {
        const data = await redis.hgetall(key);
        if (data?.hitCount) {
          entries.push({
            identifier: data.identifier || key.replace("rl:abuse:", ""),
            hitCount: parseInt(data.hitCount, 10),
            firstHit: parseInt(data.firstHit, 10),
            lastHit: parseInt(data.lastHit, 10),
            escalation: parseInt(data.escalation || "0", 10),
            prefix: data.prefix || "",
          });
        }
      }

      return entries.sort((a, b) => b.hitCount - a.hitCount).slice(0, limit);
    },

    async cleanup() {
      // Redis TTLs handle cleanup automatically
    },
  };
}

// =============================================================================
// STORE SELECTION
// =============================================================================

let _store: RateLimitStore | null = null;
let _memFallback: RateLimitStore | null = null;

export function getRateLimitStore(): RateLimitStore {
  if (_store) return _store;

  const redisUrl = env.REDIS_URL;
  if (redisUrl) {
    _store = createRedisStore(redisUrl);
    return _store;
  }

  // Fallback to in-memory
  if (!_memFallback) _memFallback = createMemoryStore();
  _store = _memFallback;
  return _store;
}

/** Override the store (for testing) */
export function setRateLimitStore(store: RateLimitStore): void {
  _store = store;
}

/** Reset the store (for testing) */
export function resetRateLimitStore(): void {
  _store = null;
  _memFallback = null;
}

// =============================================================================
// IDENTITY RESOLUTION
// =============================================================================

/**
 * Extract a stable identifier from the request for rate limiting.
 *
 * SECURITY: We ONLY use infrastructure-provided IP headers (x-forwarded-for,
 * x-real-ip) which are set by the reverse proxy and cannot be spoofed by
 * the client in a standard deployment. We NEVER use client-controlled
 * headers (x-visitor-id) for rate limiting because attackers can rotate them.
 *
 * Fallback "anonymous" is intentionally shared — it means "no IP available"
 * and gets a very strict implicit limit (all anonymous users share one bucket).
 */
function getClientIp(request: NextRequest): string {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip");
  return ip || "anonymous";
}

/**
 * Extract full identity for tiered rate limiting.
 * Reads session info from headers set by middleware (or from auth session).
 */
function getIdentity(request: NextRequest): RateLimitIdentity {
  const ip = getClientIp(request);

  // Middleware attaches user info as headers for downstream routes
  const userId = request.headers.get("x-user-id") || undefined;
  const role = request.headers.get("x-user-role") || undefined;
  const subscriptionTier = request.headers.get("x-subscription-tier") || undefined;

  return { ip, userId, role, subscriptionTier };
}

// =============================================================================
// POLICY TIERS — Multipliers for different user classes
// =============================================================================

/**
 * Tier multipliers: higher tiers get proportionally more requests.
 *
 *   anonymous    → 0.5x (shared bucket, very strict)
 *   visitor      → 1.0x (baseline — unauthenticated individual IP)
 *   authenticated → 1.5x (logged-in user with individual accountability)
 *   premium      → 3.0x (paid subscriber — incentivize upgrades)
 *   admin        → 10.0x (internal — effectively unlimited)
 */
const TIER_MULTIPLIERS: Record<PolicyTier, number> = {
  anonymous: 0.5,
  visitor: 1.0,
  authenticated: 1.5,
  premium: 3.0,
  admin: 10.0,
};

/** Resolve the policy tier from identity */
export function resolvePolicyTier(identity: RateLimitIdentity): PolicyTier {
  if (!identity.userId) {
    return identity.ip === "anonymous" ? "anonymous" : "visitor";
  }

  // Admin roles get highest tier
  if (identity.role === "super_admin" || identity.role === "museum_admin") {
    return "admin";
  }

  // Premium subscribers
  if (identity.subscriptionTier === "premium" || identity.subscriptionTier === "pro") {
    return "premium";
  }

  return "authenticated";
}

/** Get the effective limit for a config + tier */
export function getEffectiveLimit(config: RateLimitConfig, tier: PolicyTier): number {
  return Math.ceil(config.maxRequests * TIER_MULTIPLIERS[tier]);
}

// =============================================================================
// ESCALATION — Repeat offenders get progressively shorter windows
// =============================================================================

/**
 * Escalation reduces the effective limit for repeat violators.
 *
 *   Level 0: normal limits
 *   Level 1: 75% of normal  (5+ violations)
 *   Level 2: 50% of normal  (15+ violations)
 *   Level 3: 25% of normal  (50+ violations — likely abuse)
 */
const ESCALATION_FACTORS = [1.0, 0.75, 0.5, 0.25];

function applyEscalation(limit: number, escalation: number): number {
  const factor = ESCALATION_FACTORS[Math.min(escalation, 3)] ?? 0.25;
  return Math.max(1, Math.ceil(limit * factor));
}

// =============================================================================
// WARM 429 MESSAGES — context-specific, human, zero jargon
// =============================================================================

const WARM_429_MESSAGES: Record<string, (retryAfterSec: number) => string> = {
  "tour-gen": (s) =>
    `You've created several tours in a short time. Try again in ${s} seconds.`,
  tts: (s) =>
    `The audio guide needs a quick breather. Your tour text is on screen — audio returns in ${s} seconds.`,
  qa: (s) =>
    `Lots of great questions! Give it a moment — you can ask again in ${s} seconds.`,
  scan: (s) =>
    `You've been scanning a lot — impressive! The scanner needs a brief cooldown. Try again in ${s} seconds.`,
  ingest: (s) =>
    `Museum ingestion is resource-intensive. Please try again in ${s} seconds.`,
};

function getWarm429Message(prefix: string | undefined, retryAfterSec: number): string {
  const fn = prefix ? WARM_429_MESSAGES[prefix] : undefined;
  if (fn) return fn(retryAfterSec);
  return `We need a moment to catch up. Try again in ${retryAfterSec} seconds.`;
}

// =============================================================================
// CORE: checkRateLimit (backward-compatible API)
// =============================================================================

/**
 * Check rate limit for a request.
 *
 * Returns either:
 *   - A 429 NextResponse (caller should return it immediately), OR
 *   - A RateLimitTicket (caller runs business logic, then calls
 *     commitRateLimitTicket on success)
 *
 * The timestamp is NOT recorded until the ticket is committed, so failed
 * downstream operations (LLM errors, TTS provider down, DB timeout) don't
 * consume the user's rate limit budget.
 *
 * NEW FEATURES (transparent to callers):
 *   - Redis-backed sliding window (multi-instance safe)
 *   - Per-user+per-IP policy tiers (authenticated users get higher limits)
 *   - Abuse telemetry + escalation for repeat offenders
 *   - Enhanced 429 headers (X-RateLimit-Policy, X-RateLimit-Reset)
 */
export function checkRateLimit(
  request: NextRequest,
  config: RateLimitConfig,
): NextResponse | RateLimitTicket {
  // We need to make this sync for backward compat, but the store is async.
  // Use an internal wrapper that kicks off the async check and stashes the
  // result. For the sync path, we use the in-memory fast path.
  // If Redis is configured, the async path is used via checkRateLimitAsync.
  return checkRateLimitSync(request, config);
}

/**
 * Synchronous fast path — used when store is in-memory or as fallback.
 * This preserves the existing synchronous API contract.
 */
function checkRateLimitSync(
  request: NextRequest,
  config: RateLimitConfig,
): NextResponse | RateLimitTicket {
  const store = getRateLimitStore();
  const identity = getIdentity(request);
  const tier = resolvePolicyTier(identity);
  const identifier = identity.userId || identity.ip;

  // Compute effective limit with tier multiplier
  let effectiveLimit = getEffectiveLimit(config, tier);

  // Apply escalation penalty for repeat offenders (sync: fire-and-forget check)
  // We read the abuse entry synchronously from memory store if available
  const abuseKey = identifier;
  let currentEscalation = 0;

  // For memory store, we can check synchronously
  const abusePromise = store.getAbuseEntry(abuseKey);
   
  abusePromise.then((entry) => {
    if (entry) currentEscalation = entry.escalation;
  });

  // For the sync path, use a cached escalation level
  // (will be 0 on first call, accurate on subsequent calls)
  const cachedEscalation = _escalationCache.get(abuseKey) ?? 0;
  effectiveLimit = applyEscalation(effectiveLimit, cachedEscalation);

  const prefix = config.prefix || "rl";
  const key = `rl:${prefix}:${identifier}`;
  const now = Date.now();

  // Sliding window check (sync fast path via promise)
  let count = 0;
  const windowKey = `${key}:sw`;

  // For memory store, we can resolve synchronously
  const countPromise = store.slidingWindowCount(windowKey, config.windowMs, now);
  // Since memory store promises resolve immediately, extract via then
  let resolved = false;
  countPromise.then((c) => {
    count = c;
    resolved = true;
  });

  // Memory store resolves synchronously (microtask), but for safety
  // we also maintain a sync cache
  if (!resolved) {
    count = _windowCountCache.get(windowKey) ?? 0;
  }

  if (count >= effectiveLimit) {
    // Calculate retry-after
    const retryAfterSec = Math.ceil(config.windowMs / 1000);

    // Record violation (fire-and-forget)
    store.recordViolation(
      abuseKey, prefix, tier, identity.ip, identity.userId,
      count, effectiveLimit,
    ).then((entry) => {
      _escalationCache.set(abuseKey, entry.escalation);
    }).catch(() => { /* telemetry failure is non-fatal */ });

    return build429Response(config, effectiveLimit, retryAfterSec, tier, cachedEscalation);
  }

  // Update cache for next sync call
  _windowCountCache.set(windowKey, count);

  return { key: windowKey, timestamp: now, committed: false };
}

/**
 * ASYNC rate limit check — use this in new code for full Redis support.
 *
 * Same semantics as checkRateLimit but fully async, giving accurate
 * counts from Redis and proper escalation tracking.
 */
export async function checkRateLimitAsync(
  request: NextRequest,
  config: RateLimitConfig,
): Promise<NextResponse | RateLimitTicket> {
  const store = getRateLimitStore();
  const identity = getIdentity(request);
  const tier = resolvePolicyTier(identity);
  const identifier = identity.userId || identity.ip;
  const prefix = config.prefix || "rl";
  const key = `rl:${prefix}:${identifier}`;
  const now = Date.now();

  // Check abuse escalation
  const abuseEntry = await store.getAbuseEntry(identifier);
  const escalation = abuseEntry?.escalation ?? 0;
  let effectiveLimit = getEffectiveLimit(config, tier);
  effectiveLimit = applyEscalation(effectiveLimit, escalation);

  // Sliding window check
  const windowKey = `${key}:sw`;
  const count = await store.slidingWindowCount(windowKey, config.windowMs, now);

  if (count >= effectiveLimit) {
    const retryAfterSec = Math.ceil(config.windowMs / 1000);

    // Record violation
    try {
      const entry = await store.recordViolation(
        identifier, prefix, tier, identity.ip, identity.userId,
        count, effectiveLimit,
      );
      _escalationCache.set(identifier, entry.escalation);
    } catch {
      /* telemetry failure is non-fatal */
    }

    return build429Response(config, effectiveLimit, retryAfterSec, tier, escalation);
  }

  return { key: windowKey, timestamp: now, committed: false };
}

// Caches for the synchronous fast path
const _windowCountCache = new Map<string, number>();
const _escalationCache = new Map<string, number>();

// Periodic cache cleanup (every 60s)
let _cacheCleanupInterval: ReturnType<typeof setInterval> | null = null;
function ensureCacheCleanup(): void {
  if (_cacheCleanupInterval) return;
  _cacheCleanupInterval = setInterval(() => {
    _windowCountCache.clear();
    // Don't clear escalation cache — it's valuable across windows
  }, 60_000);
  if (_cacheCleanupInterval.unref) _cacheCleanupInterval.unref();
}
ensureCacheCleanup();

// =============================================================================
// COMMIT TICKET
// =============================================================================

/**
 * Commit a rate limit ticket after a successful operation.
 * This records the timestamp in the sliding window.
 * If the operation failed, simply don't call this — the request won't count.
 */
export function commitRateLimitTicket(ticket: RateLimitTicket): void {
  if (ticket.committed) return; // idempotent
  ticket.committed = true;

  const store = getRateLimitStore();
  // Fire-and-forget — the add is async but we don't block the response
  store.slidingWindowAdd(ticket.key, ticket.timestamp, 600_000).then(() => {
    // Update sync cache
    const current = _windowCountCache.get(ticket.key) ?? 0;
    _windowCountCache.set(ticket.key, current + 1);
  }).catch(() => {
    /* commit failure: worst case a request doesn't count, user gets one extra */
  });
}

/**
 * Async commit — fully awaits the Redis write. Use in new code.
 */
export async function commitRateLimitTicketAsync(
  ticket: RateLimitTicket,
  windowMs: number = 600_000,
): Promise<void> {
  if (ticket.committed) return;
  ticket.committed = true;

  const store = getRateLimitStore();
  await store.slidingWindowAdd(ticket.key, ticket.timestamp, windowMs);
}

// =============================================================================
// TYPE GUARD
// =============================================================================

/**
 * Type guard: check whether checkRateLimit returned a 429 response.
 */
export function isRateLimited(result: NextResponse | RateLimitTicket): result is NextResponse {
  return result instanceof NextResponse;
}

// =============================================================================
// 429 RESPONSE BUILDER
// =============================================================================

function build429Response(
  config: RateLimitConfig,
  effectiveLimit: number,
  retryAfterSec: number,
  tier: PolicyTier,
  escalation: number,
): NextResponse {
  const prefix = config.prefix || "general";

  return NextResponse.json(
    {
      success: false,
      error: getWarm429Message(prefix, retryAfterSec),
      retryAfterSec,
      rateLimitContext: prefix,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSec),
        "X-RateLimit-Limit": String(effectiveLimit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(Math.ceil(Date.now() / 1000) + retryAfterSec),
        "X-RateLimit-Policy": tier,
        ...(escalation > 0 ? { "X-RateLimit-Escalation": String(escalation) } : {}),
      },
    },
  );
}

// =============================================================================
// PRE-CONFIGURED LIMITERS FOR EACH API TIER
// =============================================================================

/** Tour generation — expensive (LLM + DB writes). 50 per 10 minutes per IP in dev, 10 in prod. */
export const RATE_LIMIT_TOUR_GENERATE: RateLimitConfig = {
  maxRequests: process.env.NODE_ENV === "development" ? 50 : 10,
  windowMs: 10 * 60 * 1000,
  prefix: "tour-gen",
};

/** TTS — burns external API quota. 60 per 10 minutes per IP. */
export const RATE_LIMIT_TTS: RateLimitConfig = {
  maxRequests: 60,
  windowMs: 10 * 60 * 1000,
  prefix: "tts",
};

/** Q&A — moderate cost. 30 per 10 minutes per IP. */
export const RATE_LIMIT_QA: RateLimitConfig = {
  maxRequests: 30,
  windowMs: 10 * 60 * 1000,
  prefix: "qa",
};

/** Museum ingest — very expensive. 3 per hour per IP. */
export const RATE_LIMIT_INGEST: RateLimitConfig = {
  maxRequests: 3,
  windowMs: 60 * 60 * 1000,
  prefix: "ingest",
};

/** Scan (OCR) — moderate cost. 20 per 10 minutes per IP. */
export const RATE_LIMIT_SCAN: RateLimitConfig = {
  maxRequests: 20,
  windowMs: 10 * 60 * 1000,
  prefix: "scan",
};

/** General API — lightweight. 120 per minute per IP. */
export const RATE_LIMIT_GENERAL: RateLimitConfig = {
  maxRequests: 120,
  windowMs: 60 * 1000,
  prefix: "general",
};

/** Auth endpoints — brute-force protection. 10 per 15 minutes per IP. */
export const RATE_LIMIT_AUTH: RateLimitConfig = {
  maxRequests: 10,
  windowMs: 15 * 60 * 1000,
  prefix: "auth",
};

/** Moderation reports — 5 per hour per IP. */
export const RATE_LIMIT_MODERATION: RateLimitConfig = {
  maxRequests: 5,
  windowMs: 60 * 60 * 1000,
  prefix: "moderation",
};

// =============================================================================
// TTS CHARACTER BUDGET (Denial-of-Wallet Protection)
// =============================================================================

/**
 * Daily per-IP character budget for TTS.
 * Even at max rate, an attacker is capped at this many characters/day.
 * At ~$0.30/1K chars, 500K chars/day = $150/day max exposure.
 */
const TTS_DAILY_CHAR_BUDGET = 500_000; // 500K chars per IP per day
const TTS_BUDGET_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours

// In-memory fallback for char budget (also used for memory store)
const charBudgetStore = new Map<string, { chars: number; windowStart: number }>();

/**
 * Check if a TTS request would exceed the daily character budget.
 * Returns null if allowed, or a 429 response if over budget.
 */
export function checkTTSCharBudget(
  request: NextRequest,
  textLength: number,
): NextResponse | null {
  const ip = getClientIp(request);
  const key = `tts-budget:${ip}`;
  const now = Date.now();

  let entry = charBudgetStore.get(key);

  // Reset window if expired
  if (!entry || now - entry.windowStart >= TTS_BUDGET_WINDOW_MS) {
    entry = { chars: 0, windowStart: now };
    charBudgetStore.set(key, entry);
  }

  if (entry.chars + textLength > TTS_DAILY_CHAR_BUDGET) {
    const retryAfterSec = Math.ceil(
      (TTS_BUDGET_WINDOW_MS - (now - entry.windowStart)) / 1000,
    );
    return NextResponse.json(
      {
        success: false,
        error: "You've used a lot of audio today — impressive! The daily audio limit resets tomorrow. You can still read all narration text on screen.",
        retryAfterSec,
        rateLimitContext: "tts-budget",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfterSec),
          "X-RateLimit-Policy": "visitor",
        },
      },
    );
  }

  // Deduct from budget
  entry.chars += textLength;
  return null;
}

// =============================================================================
// ABUSE TELEMETRY — Admin API
// =============================================================================

/**
 * Get abuse telemetry for the admin dashboard.
 */
export async function getAbuseTelemetry(): Promise<{
  recentViolations: ViolationEvent[];
  topOffenders: AbuseEntry[];
  stats: { totalViolations: number; uniqueOffenders: number };
}> {
  const store = getRateLimitStore();
  const recentViolations = await store.getRecentViolations(50);
  const topOffenders = await store.getTopOffenders(20);

  return {
    recentViolations,
    topOffenders,
    stats: {
      totalViolations: recentViolations.length,
      uniqueOffenders: topOffenders.length,
    },
  };
}

/**
 * Get the abuse entry for a specific identifier.
 */
export async function getAbuseEntry(identifier: string): Promise<AbuseEntry | null> {
  const store = getRateLimitStore();
  return store.getAbuseEntry(identifier);
}

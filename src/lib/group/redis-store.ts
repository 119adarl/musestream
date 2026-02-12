/**
 * =============================================================================
 * GROUP TOUR — REDIS-BACKED STORE
 * =============================================================================
 *
 * Persistent, multi-instance-safe storage for group tour state.
 *
 * Two implementations behind a single interface:
 *   1. RedisGroupStore  — Production: uses ioredis for persistence, pub/sub,
 *                         TTL, and event streams
 *   2. MemoryGroupStore — Development/test fallback when REDIS_URL is unset
 *
 * The active store is selected at init time based on REDIS_URL.
 *
 * Redis key schema:
 *   room:{id}           → Hash   (room JSON)
 *   room:{id}:members   → Hash   (participantId → participant JSON)
 *   room:{id}:messages  → List   (capped at 500, newest at right)
 *   room:{id}:favs      → List   (favorites JSON)
 *   room:{id}:events    → Stream (event log for reconnect replay, trimmed to 1000)
 *   joincode:{code}     → String (roomId, TTL = room TTL)
 *   chat:rate:{id}      → String ("1", PX = cooldown ms)
 *
 * Pub/Sub channel: group:{roomId}
 *
 * Environment:
 *   REDIS_URL           — Connection string (redis://host:port)
 *   GROUP_KEY_PREFIX     — Key prefix (default: "group:")
 * =============================================================================
 */

import type {
  GroupRoom,
  Participant,
  GroupMessage,
  GroupFavorite,
  ServerEvent,
} from "./types";
import { GROUP_DEFAULTS } from "./types";

// =============================================================================
// STORE INTERFACE
// =============================================================================

export interface GroupStore {
  // ── Room CRUD ────────────────────────────────────────────────
  setRoom(room: GroupRoom): Promise<void>;
  getRoom(roomId: string): Promise<GroupRoom | null>;
  getRoomByCode(joinCode: string): Promise<GroupRoom | null>;
  deleteRoom(roomId: string): Promise<void>;

  // ── Participants ─────────────────────────────────────────────
  setParticipant(roomId: string, participant: Participant): Promise<void>;
  getParticipant(roomId: string, participantId: string): Promise<Participant | null>;
  getParticipants(roomId: string): Promise<Participant[]>;
  deleteParticipant(roomId: string, participantId: string): Promise<void>;

  // ── Messages ─────────────────────────────────────────────────
  addMessage(roomId: string, message: GroupMessage): Promise<void>;
  getMessages(roomId: string, limit: number): Promise<GroupMessage[]>;

  // ── Favorites ────────────────────────────────────────────────
  addFavorite(roomId: string, favorite: GroupFavorite): Promise<void>;
  getFavorites(roomId: string): Promise<GroupFavorite[]>;

  // ── Join code index ──────────────────────────────────────────
  setJoinCode(code: string, roomId: string, ttlSeconds: number): Promise<void>;
  getJoinCode(code: string): Promise<string | null>;
  deleteJoinCode(code: string): Promise<void>;

  // ── Event stream (for reconnect replay) ──────────────────────
  appendEvent(roomId: string, event: ServerEvent): Promise<void>;
  getEventsSince(roomId: string, lastEventId: string): Promise<Array<{ id: string; event: ServerEvent }>>;

  // ── Pub/Sub (cross-instance broadcasting) ────────────────────
  publish(roomId: string, event: ServerEvent): Promise<void>;
  subscribe(roomId: string, handler: (event: ServerEvent) => void): Promise<void>;
  unsubscribe(roomId: string): Promise<void>;

  // ── Rate limiting ────────────────────────────────────────────
  checkRateLimit(key: string, cooldownMs: number): Promise<boolean>;

  // ── Lifecycle ────────────────────────────────────────────────
  /** Expire all rooms past their TTL. Returns count expired. */
  expireStaleRooms(): Promise<number>;
  /** Whether this store is backed by Redis (vs in-memory fallback) */
  isRedis(): boolean;
}

// =============================================================================
// IN-MEMORY STORE (development / test fallback)
// =============================================================================

export class MemoryGroupStore implements GroupStore {
  private rooms = new Map<string, GroupRoom>();
  private participants = new Map<string, Map<string, Participant>>();
  private messages = new Map<string, GroupMessage[]>();
  private favorites = new Map<string, GroupFavorite[]>();
  private joinCodes = new Map<string, string>();
  private events = new Map<string, Array<{ id: string; event: ServerEvent }>>();
  private pubsubHandlers = new Map<string, Set<(event: ServerEvent) => void>>();
  private rateLimits = new Map<string, number>();
  private eventSeq = 0;

  isRedis(): boolean { return false; }

  // ── Room ───────────────────────────────────────────────────
  async setRoom(room: GroupRoom): Promise<void> {
    this.rooms.set(room.id, room);
  }

  async getRoom(roomId: string): Promise<GroupRoom | null> {
    return this.rooms.get(roomId) ?? null;
  }

  async getRoomByCode(joinCode: string): Promise<GroupRoom | null> {
    const roomId = this.joinCodes.get(joinCode.toUpperCase().trim());
    if (!roomId) return null;
    return this.rooms.get(roomId) ?? null;
  }

  async deleteRoom(roomId: string): Promise<void> {
    const room = this.rooms.get(roomId);
    if (room) {
      this.joinCodes.delete(room.joinCode);
    }
    this.rooms.delete(roomId);
    this.participants.delete(roomId);
    this.messages.delete(roomId);
    this.favorites.delete(roomId);
    this.events.delete(roomId);
  }

  // ── Participants ───────────────────────────────────────────
  async setParticipant(roomId: string, participant: Participant): Promise<void> {
    if (!this.participants.has(roomId)) {
      this.participants.set(roomId, new Map());
    }
    this.participants.get(roomId)!.set(participant.id, participant);
  }

  async getParticipant(roomId: string, participantId: string): Promise<Participant | null> {
    return this.participants.get(roomId)?.get(participantId) ?? null;
  }

  async getParticipants(roomId: string): Promise<Participant[]> {
    const map = this.participants.get(roomId);
    return map ? Array.from(map.values()) : [];
  }

  async deleteParticipant(roomId: string, participantId: string): Promise<void> {
    this.participants.get(roomId)?.delete(participantId);
  }

  // ── Messages ───────────────────────────────────────────────
  async addMessage(roomId: string, message: GroupMessage): Promise<void> {
    if (!this.messages.has(roomId)) {
      this.messages.set(roomId, []);
    }
    const msgs = this.messages.get(roomId)!;
    msgs.push(message);
    if (msgs.length > 500) msgs.shift();
  }

  async getMessages(roomId: string, limit: number): Promise<GroupMessage[]> {
    const msgs = this.messages.get(roomId) || [];
    return msgs.slice(-limit);
  }

  // ── Favorites ──────────────────────────────────────────────
  async addFavorite(roomId: string, favorite: GroupFavorite): Promise<void> {
    if (!this.favorites.has(roomId)) {
      this.favorites.set(roomId, []);
    }
    this.favorites.get(roomId)!.push(favorite);
  }

  async getFavorites(roomId: string): Promise<GroupFavorite[]> {
    return this.favorites.get(roomId) || [];
  }

  // ── Join code ──────────────────────────────────────────────
  async setJoinCode(code: string, roomId: string, _ttlSeconds: number): Promise<void> {
    this.joinCodes.set(code.toUpperCase(), roomId);
  }

  async getJoinCode(code: string): Promise<string | null> {
    return this.joinCodes.get(code.toUpperCase()) ?? null;
  }

  async deleteJoinCode(code: string): Promise<void> {
    this.joinCodes.delete(code.toUpperCase());
  }

  // ── Event stream ───────────────────────────────────────────
  async appendEvent(roomId: string, event: ServerEvent): Promise<void> {
    if (!this.events.has(roomId)) {
      this.events.set(roomId, []);
    }
    const stream = this.events.get(roomId)!;
    stream.push({ id: `${++this.eventSeq}`, event });
    // Trim to 1000
    if (stream.length > 1000) stream.splice(0, stream.length - 1000);
  }

  async getEventsSince(roomId: string, lastEventId: string): Promise<Array<{ id: string; event: ServerEvent }>> {
    const stream = this.events.get(roomId) || [];
    if (!lastEventId || lastEventId === "0") return stream;
    const idx = stream.findIndex((e) => e.id === lastEventId);
    if (idx === -1) return stream; // Unknown ID → return all
    return stream.slice(idx + 1);
  }

  // ── Pub/Sub ────────────────────────────────────────────────
  async publish(roomId: string, event: ServerEvent): Promise<void> {
    const handlers = this.pubsubHandlers.get(roomId);
    if (handlers) {
      for (const handler of handlers) {
        try { handler(event); } catch { /* ignore */ }
      }
    }
  }

  async subscribe(roomId: string, handler: (event: ServerEvent) => void): Promise<void> {
    if (!this.pubsubHandlers.has(roomId)) {
      this.pubsubHandlers.set(roomId, new Set());
    }
    this.pubsubHandlers.get(roomId)!.add(handler);
  }

  async unsubscribe(roomId: string): Promise<void> {
    this.pubsubHandlers.delete(roomId);
  }

  // ── Rate limiting ──────────────────────────────────────────
  async checkRateLimit(key: string, cooldownMs: number): Promise<boolean> {
    const now = Date.now();
    const last = this.rateLimits.get(key) ?? 0;
    if (now - last < cooldownMs) return false;
    this.rateLimits.set(key, now);
    return true;
  }

  // ── Expiry ─────────────────────────────────────────────────
  async expireStaleRooms(): Promise<number> {
    const now = Date.now();
    let expired = 0;
    for (const [id, room] of this.rooms) {
      if (new Date(room.expiresAt).getTime() < now && room.status !== "expired") {
        room.status = "expired";
        expired++;
      }
    }
    return expired;
  }
}

// =============================================================================
// REDIS STORE (production)
// =============================================================================

const KEY_PREFIX = process.env.GROUP_KEY_PREFIX || "group:";

function k(suffix: string): string { return `${KEY_PREFIX}${suffix}`; }

export class RedisGroupStore implements GroupStore {
  private redis: import("ioredis").default | null = null;
  private subRedis: import("ioredis").default | null = null;
  private subHandlers = new Map<string, (event: ServerEvent) => void>();
  private initialized = false;
  private initPromise: Promise<void> | null = null;

  isRedis(): boolean { return true; }

  /** Lazy-init Redis connections */
  private async init(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) { await this.initPromise; return; }

    this.initPromise = (async () => {
      const url = process.env.REDIS_URL;
      if (!url) throw new Error("REDIS_URL not set");

      const Redis = (await import("ioredis")).default;

      this.redis = new Redis(url, {
        maxRetriesPerRequest: 3,
        retryStrategy(times: number) {
          if (times > 5) return null;
          return Math.min(times * 200, 2000);
        },
        lazyConnect: true,
      });

      this.subRedis = new Redis(url, {
        maxRetriesPerRequest: 3,
        retryStrategy(times: number) {
          if (times > 5) return null;
          return Math.min(times * 200, 2000);
        },
        lazyConnect: true,
      });

      await Promise.all([
        this.redis.connect(),
        this.subRedis.connect(),
      ]);

      // Wire up pub/sub message handler
      this.subRedis.on("message", (channel: string, message: string) => {
        // Channel format: group:room:{roomId}
        const roomId = channel.replace(`${KEY_PREFIX}room:`, "").replace(":pubsub", "");
        const handler = this.subHandlers.get(roomId);
        if (handler) {
          try {
            handler(JSON.parse(message));
          } catch { /* malformed message */ }
        }
      });

      this.initialized = true;
    })();

    await this.initPromise;
  }

  private async r(): Promise<import("ioredis").default> {
    await this.init();
    return this.redis!;
  }

  private ttlSec(): number {
    return GROUP_DEFAULTS.roomTtlHours * 60 * 60;
  }

  // ── Room ───────────────────────────────────────────────────
  async setRoom(room: GroupRoom): Promise<void> {
    const redis = await this.r();
    const rk = k(`room:${room.id}`);
    await redis.set(rk, JSON.stringify(room), "EX", this.ttlSec());
  }

  async getRoom(roomId: string): Promise<GroupRoom | null> {
    const redis = await this.r();
    const raw = await redis.get(k(`room:${roomId}`));
    return raw ? JSON.parse(raw) : null;
  }

  async getRoomByCode(joinCode: string): Promise<GroupRoom | null> {
    const roomId = await this.getJoinCode(joinCode);
    if (!roomId) return null;
    return this.getRoom(roomId);
  }

  async deleteRoom(roomId: string): Promise<void> {
    const redis = await this.r();
    const room = await this.getRoom(roomId);
    const pipeline = redis.pipeline();
    pipeline.del(k(`room:${roomId}`));
    pipeline.del(k(`room:${roomId}:members`));
    pipeline.del(k(`room:${roomId}:messages`));
    pipeline.del(k(`room:${roomId}:favs`));
    pipeline.del(k(`room:${roomId}:events`));
    if (room) {
      pipeline.del(k(`joincode:${room.joinCode}`));
    }
    await pipeline.exec();
  }

  // ── Participants ───────────────────────────────────────────
  async setParticipant(roomId: string, participant: Participant): Promise<void> {
    const redis = await this.r();
    await redis.hset(
      k(`room:${roomId}:members`),
      participant.id,
      JSON.stringify(participant),
    );
    await redis.expire(k(`room:${roomId}:members`), this.ttlSec());
  }

  async getParticipant(roomId: string, participantId: string): Promise<Participant | null> {
    const redis = await this.r();
    const raw = await redis.hget(k(`room:${roomId}:members`), participantId);
    return raw ? JSON.parse(raw) : null;
  }

  async getParticipants(roomId: string): Promise<Participant[]> {
    const redis = await this.r();
    const all = await redis.hvals(k(`room:${roomId}:members`));
    return all.map((raw) => JSON.parse(raw));
  }

  async deleteParticipant(roomId: string, participantId: string): Promise<void> {
    const redis = await this.r();
    await redis.hdel(k(`room:${roomId}:members`), participantId);
  }

  // ── Messages ───────────────────────────────────────────────
  async addMessage(roomId: string, message: GroupMessage): Promise<void> {
    const redis = await this.r();
    const lk = k(`room:${roomId}:messages`);
    await redis.rpush(lk, JSON.stringify(message));
    await redis.ltrim(lk, -500, -1); // Keep last 500
    await redis.expire(lk, this.ttlSec());
  }

  async getMessages(roomId: string, limit: number): Promise<GroupMessage[]> {
    const redis = await this.r();
    const raw = await redis.lrange(k(`room:${roomId}:messages`), -limit, -1);
    return raw.map((r) => JSON.parse(r));
  }

  // ── Favorites ──────────────────────────────────────────────
  async addFavorite(roomId: string, favorite: GroupFavorite): Promise<void> {
    const redis = await this.r();
    const fk = k(`room:${roomId}:favs`);
    await redis.rpush(fk, JSON.stringify(favorite));
    await redis.expire(fk, this.ttlSec());
  }

  async getFavorites(roomId: string): Promise<GroupFavorite[]> {
    const redis = await this.r();
    const raw = await redis.lrange(k(`room:${roomId}:favs`), 0, -1);
    return raw.map((r) => JSON.parse(r));
  }

  // ── Join code ──────────────────────────────────────────────
  async setJoinCode(code: string, roomId: string, ttlSeconds: number): Promise<void> {
    const redis = await this.r();
    await redis.set(k(`joincode:${code.toUpperCase()}`), roomId, "EX", ttlSeconds);
  }

  async getJoinCode(code: string): Promise<string | null> {
    const redis = await this.r();
    return redis.get(k(`joincode:${code.toUpperCase()}`));
  }

  async deleteJoinCode(code: string): Promise<void> {
    const redis = await this.r();
    await redis.del(k(`joincode:${code.toUpperCase()}`));
  }

  // ── Event stream ───────────────────────────────────────────
  async appendEvent(roomId: string, event: ServerEvent): Promise<void> {
    const redis = await this.r();
    const sk = k(`room:${roomId}:events`);
    await redis.xadd(sk, "MAXLEN", "~", "1000", "*", "data", JSON.stringify(event));
    await redis.expire(sk, this.ttlSec());
  }

  async getEventsSince(roomId: string, lastEventId: string): Promise<Array<{ id: string; event: ServerEvent }>> {
    const redis = await this.r();
    const sk = k(`room:${roomId}:events`);
    const startId = lastEventId && lastEventId !== "0" ? lastEventId : "0-0";
    const entries = await redis.xrange(sk, `(${startId}`, "+");
    return entries.map(([id, fields]) => ({
      id,
      event: JSON.parse(fields[1]) as ServerEvent, // fields = ["data", "...json..."]
    }));
  }

  // ── Pub/Sub ────────────────────────────────────────────────
  async publish(roomId: string, event: ServerEvent): Promise<void> {
    const redis = await this.r();
    await redis.publish(k(`room:${roomId}:pubsub`), JSON.stringify(event));
  }

  async subscribe(roomId: string, handler: (event: ServerEvent) => void): Promise<void> {
    await this.init();
    this.subHandlers.set(roomId, handler);
    await this.subRedis!.subscribe(k(`room:${roomId}:pubsub`));
  }

  async unsubscribe(roomId: string): Promise<void> {
    await this.init();
    this.subHandlers.delete(roomId);
    await this.subRedis!.unsubscribe(k(`room:${roomId}:pubsub`));
  }

  // ── Rate limiting ──────────────────────────────────────────
  async checkRateLimit(key: string, cooldownMs: number): Promise<boolean> {
    const redis = await this.r();
    const rk = k(`rate:${key}`);
    // SET NX PX — only sets if key doesn't exist, with ms expiry
    const result = await redis.set(rk, "1", "PX", cooldownMs, "NX");
    return result === "OK"; // true = allowed (key was set), false = rate limited
  }

  // ── Expiry ─────────────────────────────────────────────────
  async expireStaleRooms(): Promise<number> {
    // Redis TTL handles room expiry automatically.
    // This method scans for rooms marked non-expired that have passed expiresAt
    // (e.g., for rooms where status needs to be updated before TTL removes them).
    // In production, this is a background job.
    return 0;
  }
}

// =============================================================================
// STORE SINGLETON
// =============================================================================

let _store: GroupStore | null = null;

/**
 * Get the active group store (Redis in production, in-memory in dev/test).
 * The store is lazily initialized on first call.
 */
export function getGroupStore(): GroupStore {
  if (_store) return _store;

  if (process.env.REDIS_URL) {
    console.log("[GroupStore] Using Redis-backed store");
    _store = new RedisGroupStore();
  } else {
    console.log("[GroupStore] No REDIS_URL — using in-memory fallback");
    _store = new MemoryGroupStore();
  }

  return _store;
}

/**
 * Override the store (for testing).
 */
export function setGroupStore(store: GroupStore): void {
  _store = store;
}

/**
 * Reset the store (for testing).
 */
export function resetGroupStore(): void {
  _store = null;
}

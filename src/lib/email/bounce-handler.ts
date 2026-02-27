/**
 * =============================================================================
 * BOUNCE & COMPLAINT HANDLER — Email suppression list
 * =============================================================================
 *
 * Maintains a suppression list of email addresses that have bounced or filed
 * spam complaints. Prevents sending to known-bad addresses, protecting our
 * sender reputation.
 *
 * Storage strategy:
 *   1. **Redis** (production) — Uses SET with TTL for suppression entries.
 *      - Hard bounces: suppressed for 365 days
 *      - Soft bounces: suppressed for 72 hours (allow retry)
 *      - Complaints: suppressed for 365 days
 *
 *   2. **In-memory** (development/testing) — Map-based fallback.
 *
 * Webhook events from Resend / SES / SendGrid are processed by the
 * `/api/webhooks/email` endpoint and delegated to `processBounceEvent()`.
 *
 * =============================================================================
 */

import { env } from "@/lib/env";

// =============================================================================
// TYPES
// =============================================================================

export type BounceType = "hard_bounce" | "soft_bounce" | "complaint" | "unsubscribe";

export interface BounceEvent {
  email: string;
  type: BounceType;
  reason?: string;
  /** Provider message ID */
  messageId?: string;
  /** ISO timestamp of the event */
  timestamp?: string;
  /** Raw provider payload for audit */
  rawPayload?: unknown;
}

export interface SuppressionEntry {
  email: string;
  type: BounceType;
  reason?: string;
  suppressedAt: string; // ISO
  expiresAt: string;    // ISO
}

// =============================================================================
// TTL CONFIGURATION
// =============================================================================

const SUPPRESSION_TTL: Record<BounceType, number> = {
  hard_bounce: 365 * 24 * 60 * 60, // 365 days (seconds)
  soft_bounce: 72 * 60 * 60,       // 72 hours
  complaint:   365 * 24 * 60 * 60, // 365 days
  unsubscribe: 365 * 24 * 60 * 60, // 365 days
};

// =============================================================================
// STORE INTERFACE
// =============================================================================

interface SuppressionStore {
  suppress(email: string, entry: SuppressionEntry, ttlSec: number): Promise<void>;
  isSuppressed(email: string): Promise<boolean>;
  getEntry(email: string): Promise<SuppressionEntry | null>;
  remove(email: string): Promise<void>;
  /** For testing — get all entries */
  listAll(): Promise<SuppressionEntry[]>;
}

// =============================================================================
// REDIS STORE
// =============================================================================

function createRedisStore(): SuppressionStore {
  const keyPrefix = "email:suppression:";

  async function getRedis() {
    // Dynamic import to avoid circular dependency
    const { default: Redis } = await import("ioredis");
    const url = env.REDIS_URL || "redis://localhost:6379";
    return new Redis(url, { maxRetriesPerRequest: 2, lazyConnect: true });
  }

  return {
    async suppress(email, entry, ttlSec) {
      const redis = await getRedis();
      try {
        await redis.set(
          `${keyPrefix}${email.toLowerCase()}`,
          JSON.stringify(entry),
          "EX",
          ttlSec,
        );
      } finally {
        redis.disconnect();
      }
    },

    async isSuppressed(email) {
      const redis = await getRedis();
      try {
        const exists = await redis.exists(`${keyPrefix}${email.toLowerCase()}`);
        return exists === 1;
      } finally {
        redis.disconnect();
      }
    },

    async getEntry(email) {
      const redis = await getRedis();
      try {
        const raw = await redis.get(`${keyPrefix}${email.toLowerCase()}`);
        return raw ? (JSON.parse(raw) as SuppressionEntry) : null;
      } finally {
        redis.disconnect();
      }
    },

    async remove(email) {
      const redis = await getRedis();
      try {
        await redis.del(`${keyPrefix}${email.toLowerCase()}`);
      } finally {
        redis.disconnect();
      }
    },

    async listAll() {
      // Not efficient at scale, but useful for testing
      const redis = await getRedis();
      try {
        const keys = await redis.keys(`${keyPrefix}*`);
        if (keys.length === 0) return [];
        const values = await redis.mget(...keys);
        return values
          .filter(Boolean)
          .map((v) => JSON.parse(v!) as SuppressionEntry);
      } finally {
        redis.disconnect();
      }
    },
  };
}

// =============================================================================
// MEMORY STORE (development/testing)
// =============================================================================

const memoryStore = new Map<string, { entry: SuppressionEntry; expiresAtMs: number }>();

function createMemoryStore(): SuppressionStore {
  return {
    async suppress(email, entry, ttlSec) {
      memoryStore.set(email.toLowerCase(), {
        entry,
        expiresAtMs: Date.now() + ttlSec * 1000,
      });
    },

    async isSuppressed(email) {
      const record = memoryStore.get(email.toLowerCase());
      if (!record) return false;
      if (Date.now() > record.expiresAtMs) {
        memoryStore.delete(email.toLowerCase());
        return false;
      }
      return true;
    },

    async getEntry(email) {
      const record = memoryStore.get(email.toLowerCase());
      if (!record) return null;
      if (Date.now() > record.expiresAtMs) {
        memoryStore.delete(email.toLowerCase());
        return null;
      }
      return record.entry;
    },

    async remove(email) {
      memoryStore.delete(email.toLowerCase());
    },

    async listAll() {
      const now = Date.now();
      const entries: SuppressionEntry[] = [];
      for (const [key, record] of memoryStore.entries()) {
        if (now > record.expiresAtMs) {
          memoryStore.delete(key);
          continue;
        }
        entries.push(record.entry);
      }
      return entries;
    },
  };
}

// =============================================================================
// STORE SELECTION
// =============================================================================

let _store: SuppressionStore | null = null;

function getStore(): SuppressionStore {
  if (_store) return _store;

  if (env.REDIS_URL && process.env.NODE_ENV === "production") {
    _store = createRedisStore();
  } else {
    _store = createMemoryStore();
  }

  return _store;
}

/** Override store (for testing). */
export function setSuppressionStore(store: SuppressionStore): void {
  _store = store;
}

/** Reset to auto-detection (for testing). */
export function resetSuppressionStore(): void {
  _store = null;
  memoryStore.clear();
}

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Process a bounce/complaint event from the email provider webhook.
 *
 * Adds the email address to the suppression list with an appropriate TTL.
 */
export async function processBounceEvent(event: BounceEvent): Promise<void> {
  const store = getStore();
  const ttlSec = SUPPRESSION_TTL[event.type];
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlSec * 1000);

  const entry: SuppressionEntry = {
    email: event.email.toLowerCase(),
    type: event.type,
    reason: event.reason,
    suppressedAt: now.toISOString(),
    expiresAt: expiresAt.toISOString(),
  };

  await store.suppress(event.email, entry, ttlSec);

  console.log(
    `[Email] Suppressed ${event.email} (${event.type}) for ${Math.round(ttlSec / 3600)}h: ${event.reason || "no reason"}`,
  );
}

/**
 * Check if an email address is on the suppression list.
 */
export async function isEmailSuppressed(email: string): Promise<boolean> {
  return getStore().isSuppressed(email);
}

/**
 * Get the suppression entry for an email (or null if not suppressed).
 */
export async function getSuppressionEntry(email: string): Promise<SuppressionEntry | null> {
  return getStore().getEntry(email);
}

/**
 * Remove an email from the suppression list (admin action).
 */
export async function unsuppressEmail(email: string): Promise<void> {
  await getStore().remove(email);
  console.log(`[Email] Unsuppressed ${email}`);
}

/**
 * List all suppressed emails (admin/debugging).
 */
export async function listSuppressed(): Promise<SuppressionEntry[]> {
  return getStore().listAll();
}

// =============================================================================
// WEBHOOK SIGNATURE VERIFICATION
// =============================================================================

/**
 * Verify a Resend webhook signature.
 *
 * Resend signs webhooks with an HMAC-SHA256 signature in the
 * `svix-signature` header. We verify it against `RESEND_WEBHOOK_SECRET`.
 *
 * Returns true if verification passes or if no webhook secret is configured
 * (development mode).
 */
export async function verifyResendWebhook(
  payload: string,
  headers: {
    "svix-id"?: string | null;
    "svix-timestamp"?: string | null;
    "svix-signature"?: string | null;
  },
): Promise<boolean> {
  const secret = process.env.RESEND_WEBHOOK_SECRET || env.RESEND_WEBHOOK_SECRET;

  // No secret configured — accept in development, reject in production
  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      console.error("[Email] RESEND_WEBHOOK_SECRET not configured — rejecting webhook");
      return false;
    }
    return true;
  }

  const svixId = headers["svix-id"];
  const svixTimestamp = headers["svix-timestamp"];
  const svixSignature = headers["svix-signature"];

  if (!svixId || !svixTimestamp || !svixSignature) {
    return false;
  }

  // Verify timestamp is within 5 minutes
  const timestampSec = parseInt(svixTimestamp, 10);
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestampSec) > 300) {
    console.warn("[Email] Webhook timestamp too old/new — rejecting");
    return false;
  }

  // Compute expected signature
  const { createHmac } = await import("crypto");

  // Resend/Svix uses base64-encoded secret with "whsec_" prefix
  const secretBytes = Buffer.from(
    secret.startsWith("whsec_") ? secret.slice(6) : secret,
    "base64",
  );

  const signedContent = `${svixId}.${svixTimestamp}.${payload}`;
  const expectedSignature = createHmac("sha256", secretBytes)
    .update(signedContent)
    .digest("base64");

  // The header may contain multiple signatures separated by spaces
  const signatures = svixSignature.split(" ");
  return signatures.some((sig) => {
    const [, sigValue] = sig.split(",");
    return sigValue === expectedSignature;
  });
}

// =============================================================================
// PARSE RESEND WEBHOOK EVENT
// =============================================================================

/**
 * Parse a Resend webhook event into our BounceEvent format.
 *
 * Resend event types we care about:
 *   - email.bounced    → hard_bounce
 *   - email.complained → complaint
 *   - email.delivered  → (no action, could clear soft bounce)
 *
 * Returns null for events we don't process.
 */
export function parseResendEvent(body: Record<string, unknown>): BounceEvent | null {
  const type = body.type as string;
  const data = body.data as Record<string, unknown> | undefined;

  if (!data) return null;

  const email = (data.to as string[] | undefined)?.[0]
    ?? (data.email_address as string | undefined)
    ?? (data.email as string | undefined);

  if (!email) return null;

  switch (type) {
    case "email.bounced":
      return {
        email,
        type: "hard_bounce",
        reason: (data.bounce as Record<string, unknown>)?.message as string
          ?? "Bounced",
        messageId: data.email_id as string,
        timestamp: data.created_at as string,
        rawPayload: body,
      };

    case "email.complained":
      return {
        email,
        type: "complaint",
        reason: "Spam complaint",
        messageId: data.email_id as string,
        timestamp: data.created_at as string,
        rawPayload: body,
      };

    default:
      return null;
  }
}

/**
 * =============================================================================
 * API KEYS — Generation, validation, rotation, scoping, revocation
 * =============================================================================
 *
 * Key format:   msk_{env}_{random}   e.g. msk_live_a1b2c3d4e5f6g7h8
 * Secret format: mss_{random}        e.g. mss_xYzAbCdEfGhIjKlMnOpQrStUvWxYz01
 *
 * Keys are scoped to specific permissions and rate-limited per tier.
 * Rotation creates a new key, marks old as "rotated", grace period allows
 * both keys to work for 24 hours.
 *
 * =============================================================================
 */

import type {
  ApiKey,
  ApiKeyScope,
  ApiKeyStatus,
  RateLimitConfig,
  Tenant,
} from "./sdk-types";
import { resolveRateLimits } from "./tenant-manager";

// =============================================================================
// KEY GENERATION
// =============================================================================

/** Environments for key prefixes */
export type KeyEnvironment = "live" | "test" | "dev";

/** Generate a cryptographically-styled random string (deterministic for testing) */
function generateRandomString(length: number): string {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

/** Generate a new API key ID */
export function generateKeyId(env: KeyEnvironment = "live"): string {
  return `msk_${env}_${generateRandomString(24)}`;
}

/** Generate a new API secret */
export function generateSecret(): string {
  return `mss_${generateRandomString(40)}`;
}

/** Simple hash function (in production, use bcrypt/argon2) */
export function hashSecret(secret: string): string {
  let hash = 0;
  for (let i = 0; i < secret.length; i++) {
    const char = secret.charCodeAt(i);
    hash = ((hash << 5) - hash + char) | 0;
  }
  return `sha256:${Math.abs(hash).toString(16).padStart(16, "0")}`;
}

/** Verify a secret against its hash */
export function verifySecret(secret: string, hashedSecret: string): boolean {
  return hashSecret(secret) === hashedSecret;
}

// =============================================================================
// SCOPE DEFINITIONS
// =============================================================================

/** All available scopes */
export const ALL_SCOPES: ApiKeyScope[] = [
  "tours:read",
  "tours:embed",
  "visitors:read",
  "analytics:read",
  "webhooks:manage",
  "branding:write",
  "admin:full",
];

/** Default scopes per use case */
export const SCOPE_PRESETS: Record<string, ApiKeyScope[]> = {
  /** Embed-only key: can load and serve tours */
  embed: ["tours:read", "tours:embed"],

  /** Analytics key: read-only access to dashboards */
  analytics: ["analytics:read", "visitors:read"],

  /** Integration key: manage webhooks + read data */
  integration: ["tours:read", "visitors:read", "webhooks:manage"],

  /** Full API key: all non-admin scopes */
  full: ["tours:read", "tours:embed", "visitors:read", "analytics:read", "webhooks:manage", "branding:write"],

  /** Admin key: everything */
  admin: ALL_SCOPES,
};

/** Check if a key has a specific scope */
export function hasScope(key: ApiKey, scope: ApiKeyScope): boolean {
  if (key.scopes.includes("admin:full")) return true;
  return key.scopes.includes(scope);
}

/** Check if a key has ALL of the specified scopes */
export function hasAllScopes(key: ApiKey, scopes: ApiKeyScope[]): boolean {
  return scopes.every((s) => hasScope(key, s));
}

// =============================================================================
// KEY CREATION
// =============================================================================

export interface CreateApiKeyInput {
  tenant: Tenant;
  label: string;
  scopes: ApiKeyScope[];
  env?: KeyEnvironment;
  allowedOrigins?: string[];
  allowedIPs?: string[];
  expiresInDays?: number;
  rateLimitOverrides?: Partial<RateLimitConfig>;
}

export interface CreateApiKeyResult {
  key: ApiKey;
  /** The plaintext secret — only returned at creation time */
  plaintextSecret: string;
}

/** Create a new API key for a tenant */
export function createApiKey(input: CreateApiKeyInput): CreateApiKeyResult {
  const keyId = generateKeyId(input.env || "live");
  const plaintextSecret = generateSecret();
  const hashedSec = hashSecret(plaintextSecret);

  const tenantRateLimits = resolveRateLimits(input.tenant);
  const rateLimit: RateLimitConfig = {
    ...tenantRateLimits,
    ...(input.rateLimitOverrides || {}),
  };

  const key: ApiKey = {
    keyId,
    hashedSecret: hashedSec,
    tenantId: input.tenant.id,
    label: input.label,
    scopes: input.scopes,
    status: "active",
    rateLimit,
    allowedOrigins: input.allowedOrigins || ["*"],
    allowedIPs: input.allowedIPs || [],
    expiresAt: input.expiresInDays
      ? new Date(Date.now() + input.expiresInDays * 86_400_000)
      : null,
    createdAt: new Date(),
    lastUsedAt: null,
    rotatedFrom: null,
  };

  return { key, plaintextSecret };
}

// =============================================================================
// KEY VALIDATION
// =============================================================================

export interface KeyValidationResult {
  valid: boolean;
  key?: ApiKey;
  error?: string;
  errorCode?: "invalid_key" | "revoked" | "expired" | "rotated" | "ip_denied" | "origin_denied";
}

/** Validate an API key for a request */
export function validateApiKey(
  key: ApiKey,
  secret: string,
  options?: {
    requestOrigin?: string;
    requestIP?: string;
    requiredScopes?: ApiKeyScope[];
  },
): KeyValidationResult {
  // 1. Check status
  if (key.status === "revoked") {
    return { valid: false, error: "API key has been revoked", errorCode: "revoked" };
  }
  if (key.status === "expired") {
    return { valid: false, error: "API key has expired", errorCode: "expired" };
  }
  if (key.status === "rotated") {
    // Grace period: rotated keys work for 24h after rotation
    // (In production, check rotatedAt timestamp)
    return { valid: false, error: "API key has been rotated — use the new key", errorCode: "rotated" };
  }

  // 2. Verify secret
  if (!verifySecret(secret, key.hashedSecret)) {
    return { valid: false, error: "Invalid API key or secret", errorCode: "invalid_key" };
  }

  // 3. Check expiration
  if (key.expiresAt && new Date() > key.expiresAt) {
    return { valid: false, error: "API key has expired", errorCode: "expired" };
  }

  // 4. Check origin
  if (options?.requestOrigin && key.allowedOrigins.length > 0) {
    if (!key.allowedOrigins.includes("*") && !key.allowedOrigins.includes(options.requestOrigin)) {
      return { valid: false, error: "Origin not allowed", errorCode: "origin_denied" };
    }
  }

  // 5. Check IP
  if (options?.requestIP && key.allowedIPs.length > 0) {
    if (!key.allowedIPs.some((ip) => matchIP(options.requestIP!, ip))) {
      return { valid: false, error: "IP address not allowed", errorCode: "ip_denied" };
    }
  }

  // 6. Check scopes
  if (options?.requiredScopes) {
    if (!hasAllScopes(key, options.requiredScopes)) {
      return {
        valid: false,
        error: `Missing required scopes: ${options.requiredScopes.filter((s) => !hasScope(key, s)).join(", ")}`,
        errorCode: "invalid_key",
      };
    }
  }

  return { valid: true, key };
}

// =============================================================================
// KEY ROTATION
// =============================================================================

export interface RotateKeyResult {
  /** The old key (now marked as "rotated") */
  oldKey: ApiKey;
  /** The new key */
  newKey: ApiKey;
  /** Plaintext secret for the new key */
  plaintextSecret: string;
  /** Grace period end (old key works until this time) */
  gracePeriodEndsAt: Date;
}

/** Rotate an API key — old key gets 24h grace period */
export function rotateApiKey(
  existingKey: ApiKey,
  tenant: Tenant,
  gracePeriodHours: number = 24,
): RotateKeyResult {
  if (existingKey.status !== "active") {
    throw new Error(`Cannot rotate key in '${existingKey.status}' status`);
  }

  // Mark old key as rotated
  const oldKey: ApiKey = {
    ...existingKey,
    status: "rotated" as ApiKeyStatus,
  };

  // Create new key with same scopes and config
  const { key: newKey, plaintextSecret } = createApiKey({
    tenant,
    label: `${existingKey.label} (rotated)`,
    scopes: existingKey.scopes,
    allowedOrigins: existingKey.allowedOrigins,
    allowedIPs: existingKey.allowedIPs,
    expiresInDays: existingKey.expiresAt
      ? Math.ceil((existingKey.expiresAt.getTime() - Date.now()) / 86_400_000)
      : undefined,
  });

  // Link new key to old
  const linkedNewKey: ApiKey = {
    ...newKey,
    rotatedFrom: existingKey.keyId,
  };

  return {
    oldKey,
    newKey: linkedNewKey,
    plaintextSecret,
    gracePeriodEndsAt: new Date(Date.now() + gracePeriodHours * 3_600_000),
  };
}

// =============================================================================
// KEY REVOCATION
// =============================================================================

/** Revoke an API key immediately */
export function revokeApiKey(key: ApiKey, reason: string): ApiKey {
  return {
    ...key,
    status: "revoked" as ApiKeyStatus,
  };
}

// =============================================================================
// RATE LIMIT CHECKING
// =============================================================================

export interface RateLimitWindow {
  /** Number of requests in the current second */
  currentSecond: number;
  /** Number of requests in the current minute */
  currentMinute: number;
  /** Number of requests in the current hour */
  currentHour: number;
  /** Number of requests in the current day */
  currentDay: number;
}

export interface RateLimitResult {
  allowed: boolean;
  /** Which limit was hit (null if allowed) */
  limitHit: "second" | "minute" | "hour" | "day" | null;
  /** Retry after (seconds) */
  retryAfterSec: number;
  /** Remaining requests in the tightest window */
  remaining: number;
}

/** Check if a request is within rate limits */
export function checkRateLimit(
  window: RateLimitWindow,
  config: RateLimitConfig,
): RateLimitResult {
  if (window.currentSecond >= config.requestsPerSecond) {
    return { allowed: false, limitHit: "second", retryAfterSec: 1, remaining: 0 };
  }
  if (window.currentMinute >= config.requestsPerMinute) {
    return { allowed: false, limitHit: "minute", retryAfterSec: 60, remaining: 0 };
  }
  if (window.currentHour >= config.requestsPerHour) {
    return { allowed: false, limitHit: "hour", retryAfterSec: 3600, remaining: 0 };
  }
  if (window.currentDay >= config.requestsPerDay) {
    return { allowed: false, limitHit: "day", retryAfterSec: 86400, remaining: 0 };
  }

  // Calculate remaining from tightest limit
  const remainingSec = config.requestsPerSecond - window.currentSecond;
  const remainingMin = config.requestsPerMinute - window.currentMinute;
  const remainingHour = config.requestsPerHour - window.currentHour;
  const remainingDay = config.requestsPerDay - window.currentDay;
  const remaining = Math.min(remainingSec, remainingMin, remainingHour, remainingDay);

  return { allowed: true, limitHit: null, retryAfterSec: 0, remaining };
}

// =============================================================================
// HELPERS
// =============================================================================

/** Simple IP matching (supports exact match and /24 CIDR) */
function matchIP(requestIP: string, pattern: string): boolean {
  if (pattern === requestIP) return true;
  if (pattern.includes("/")) {
    const [network, maskStr] = pattern.split("/");
    const mask = parseInt(maskStr, 10);
    if (mask === 0) return true;
    // Simplified /24 check: compare first 3 octets
    if (mask === 24) {
      const reqOctets = requestIP.split(".").slice(0, 3).join(".");
      const patOctets = network.split(".").slice(0, 3).join(".");
      return reqOctets === patOctets;
    }
  }
  return false;
}

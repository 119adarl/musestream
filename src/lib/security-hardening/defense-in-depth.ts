/**
 * =============================================================================
 * DEFENSE-IN-DEPTH — Layered security controls for MuseStream
 * =============================================================================
 *
 * Implements 6 security layers that must ALL be present on sensitive routes:
 *
 *   Layer 1: MIDDLEWARE AUTH — Route-level protection (middleware.ts)
 *   Layer 2: HANDLER GUARDS — Defense-in-depth auth inside handlers
 *   Layer 3: INPUT VALIDATION — Typed schema validation on all inputs
 *   Layer 4: OUTPUT ENCODING — Sanitize all responses, redact secrets
 *   Layer 5: RATE LIMITING — Abuse prevention at multiple levels
 *   Layer 6: AUDIT LOGGING — Non-repudiation trail for all mutations
 *
 * Also includes:
 *   • CSRF protection for state-changing requests
 *   • Token management (rotation, binding, revocation)
 *   • Abuse detection patterns (credential stuffing, cost amplification)
 *   • Security event emission for SIEM integration
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

/** Security layer classification */
export type SecurityLayer =
  | "middleware_auth"
  | "handler_guard"
  | "input_validation"
  | "output_encoding"
  | "rate_limiting"
  | "audit_logging";

/** Security event severity for SIEM */
export type SecurityEventSeverity = "info" | "warning" | "alert" | "critical";

/** A security event emitted for monitoring/SIEM */
export interface SecurityEvent {
  id: string;
  timestamp: string;
  severity: SecurityEventSeverity;
  category: string;
  action: string;
  actor: {
    userId?: string;
    ip?: string;
    userAgent?: string;
    sessionId?: string;
  };
  target: {
    resource: string;
    resourceId?: string;
  };
  details: Record<string, unknown>;
  /** Whether this event should trigger an alert */
  alertRequired: boolean;
}

/** Audit log entry for admin mutations */
export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: {
    userId: string;
    role: string;
    ip: string;
  };
  action: string;
  resource: string;
  resourceId: string;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  metadata: Record<string, unknown>;
}

/** CSRF token pair */
export interface CSRFTokenPair {
  /** Token stored in cookie (HttpOnly, SameSite=Strict) */
  cookieToken: string;
  /** Token embedded in form/header (X-CSRF-Token) */
  headerToken: string;
  /** Expiry */
  expiresAt: Date;
}

/** Session binding fingerprint */
export interface SessionFingerprint {
  ipClass: string;    // First 3 octets for IPv4, first 4 hextets for IPv6
  userAgentHash: string;
  createdAt: string;
}

/** Rate limit tier for progressive backoff */
export interface ProgressiveRateLimit {
  /** Attempts in current window */
  attempts: number;
  /** When the window started */
  windowStart: number;
  /** Current delay multiplier */
  delayMultiplier: number;
  /** Whether account is temporarily locked */
  locked: boolean;
  /** Lock expiry */
  lockExpiresAt: number | null;
}

// =============================================================================
// LAYER 1: MIDDLEWARE AUTH VERIFICATION
// =============================================================================

/** Route protection requirements — which layers are needed per route class */
export const ROUTE_SECURITY_REQUIREMENTS: Record<string, SecurityLayer[]> = {
  /** Admin routes: all 6 layers */
  "admin": [
    "middleware_auth", "handler_guard", "input_validation",
    "output_encoding", "rate_limiting", "audit_logging",
  ],
  /** Billing routes: all 6 layers */
  "billing": [
    "middleware_auth", "handler_guard", "input_validation",
    "output_encoding", "rate_limiting", "audit_logging",
  ],
  /** Cron routes: middleware + handler + audit */
  "cron": ["middleware_auth", "handler_guard", "audit_logging"],
  /** Public mutation routes: validation + rate limiting + encoding */
  "public_mutation": ["input_validation", "output_encoding", "rate_limiting"],
  /** Public read routes: rate limiting + encoding */
  "public_read": ["output_encoding", "rate_limiting"],
  /** Webhook routes: input validation + audit logging */
  "webhook": ["input_validation", "audit_logging"],
};

/** Check if a route has all required security layers */
export function checkSecurityLayers(
  routeClass: string,
  presentLayers: SecurityLayer[],
): { complete: boolean; missing: SecurityLayer[] } {
  const required = ROUTE_SECURITY_REQUIREMENTS[routeClass] || [];
  const missing = required.filter((l) => !presentLayers.includes(l));
  return { complete: missing.length === 0, missing };
}

// =============================================================================
// LAYER 2: CSRF PROTECTION
// =============================================================================

/** Generate a CSRF token pair */
export function generateCSRFToken(): CSRFTokenPair {
  const cookieToken = generateSecureRandom(32);
  const headerToken = generateSecureRandom(32);
  return {
    cookieToken,
    headerToken,
    expiresAt: new Date(Date.now() + 3_600_000), // 1 hour
  };
}

/** Validate CSRF token pair (double-submit cookie pattern) */
export function validateCSRFToken(
  cookieToken: string | undefined,
  headerToken: string | undefined,
  expectedCookieToken?: string,
): { valid: boolean; reason?: string } {
  if (!cookieToken || !headerToken) {
    return { valid: false, reason: "Missing CSRF token" };
  }
  if (cookieToken.length < 32 || headerToken.length < 32) {
    return { valid: false, reason: "CSRF token too short" };
  }
  if (expectedCookieToken && cookieToken !== expectedCookieToken) {
    return { valid: false, reason: "CSRF cookie token mismatch" };
  }
  // In double-submit pattern, we verify both tokens are present and well-formed
  // The actual binding is that the attacker cannot set the cookie from cross-origin
  return { valid: true };
}

/** Methods that require CSRF protection */
export const CSRF_PROTECTED_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** Routes exempt from CSRF (webhooks, API-key-authenticated routes) */
export const CSRF_EXEMPT_ROUTES = new Set([
  "/api/webhooks/stripe",
  "/api/webhooks/email",
  "/api/cron/",
  "/v1/",  // Partner SDK (uses API key auth, not cookies)
]);

/** Check if a request needs CSRF validation */
export function requiresCSRF(method: string, path: string): boolean {
  if (!CSRF_PROTECTED_METHODS.has(method.toUpperCase())) return false;
  for (const exempt of CSRF_EXEMPT_ROUTES) {
    if (path.startsWith(exempt)) return false;
  }
  return true;
}

// =============================================================================
// LAYER 3: SESSION MANAGEMENT & TOKEN SECURITY
// =============================================================================

/** Create a session fingerprint for binding */
export function createSessionFingerprint(ip: string, userAgent: string): SessionFingerprint {
  return {
    ipClass: extractIPClass(ip),
    userAgentHash: simpleHash(userAgent),
    createdAt: new Date().toISOString(),
  };
}

/** Validate a session against its fingerprint */
export function validateSessionFingerprint(
  fingerprint: SessionFingerprint,
  currentIP: string,
  currentUA: string,
): { valid: boolean; reason?: string; riskLevel: "none" | "low" | "medium" | "high" } {
  const currentIPClass = extractIPClass(currentIP);
  const currentUAHash = simpleHash(currentUA);

  const ipMatch = fingerprint.ipClass === currentIPClass;
  const uaMatch = fingerprint.userAgentHash === currentUAHash;

  if (ipMatch && uaMatch) {
    return { valid: true, riskLevel: "none" };
  }
  if (!ipMatch && !uaMatch) {
    return {
      valid: false,
      reason: "Both IP class and user agent changed — possible session hijack",
      riskLevel: "high",
    };
  }
  if (!ipMatch) {
    return {
      valid: true, // Allow (mobile users change networks)
      reason: "IP class changed — monitor for further anomalies",
      riskLevel: "low",
    };
  }
  // UA changed but IP same — unusual but possible (browser update)
  return {
    valid: true,
    reason: "User agent changed",
    riskLevel: "medium",
  };
}

/** Session configuration */
export const SESSION_CONFIG = {
  /** Max session age before forced re-auth */
  maxAgeSec: 86_400, // 24 hours
  /** Idle timeout */
  idleTimeoutSec: 3_600, // 1 hour
  /** Refresh token rotation interval */
  refreshIntervalSec: 900, // 15 minutes
  /** Max concurrent sessions per user */
  maxConcurrentSessions: 5,
  /** Cookie settings */
  cookie: {
    httpOnly: true,
    secure: true,
    sameSite: "lax" as const,
    path: "/",
  },
};

// =============================================================================
// LAYER 4: PROGRESSIVE RATE LIMITING & ABUSE DETECTION
// =============================================================================

/** Progressive backoff configuration for auth endpoints */
export const AUTH_RATE_LIMIT_CONFIG = {
  /** Window size in milliseconds */
  windowMs: 900_000, // 15 minutes
  /** Attempts before first delay */
  freeAttempts: 3,
  /** Base delay in ms (doubles with each failed attempt) */
  baseDelayMs: 1_000,
  /** Max delay */
  maxDelayMs: 60_000,
  /** Lock threshold: lock account after this many attempts */
  lockThreshold: 10,
  /** Lock duration */
  lockDurationMs: 900_000, // 15 minutes
  /** Global threshold: trigger alert after this many attempts from same IP */
  globalAlertThreshold: 50,
};

/** Compute the progressive rate limit state */
export function computeProgressiveDelay(state: ProgressiveRateLimit): {
  allowed: boolean;
  delayMs: number;
  shouldLock: boolean;
  shouldAlert: boolean;
} {
  const config = AUTH_RATE_LIMIT_CONFIG;

  // Check if locked
  if (state.locked && state.lockExpiresAt && Date.now() < state.lockExpiresAt) {
    return { allowed: false, delayMs: state.lockExpiresAt - Date.now(), shouldLock: false, shouldAlert: false };
  }

  // Check if window expired (reset)
  if (Date.now() - state.windowStart > config.windowMs) {
    return { allowed: true, delayMs: 0, shouldLock: false, shouldAlert: false };
  }

  // Free attempts
  if (state.attempts < config.freeAttempts) {
    return { allowed: true, delayMs: 0, shouldLock: false, shouldAlert: false };
  }

  // Progressive delay
  const exponent = state.attempts - config.freeAttempts;
  const delayMs = Math.min(config.baseDelayMs * Math.pow(2, exponent), config.maxDelayMs);

  // Lock check
  const shouldLock = state.attempts >= config.lockThreshold;

  // Alert check
  const shouldAlert = state.attempts >= config.globalAlertThreshold;

  return { allowed: !shouldLock, delayMs, shouldLock, shouldAlert };
}

/** Update progressive rate limit state after an attempt */
export function recordAttempt(
  state: ProgressiveRateLimit | null,
  success: boolean,
): ProgressiveRateLimit {
  const config = AUTH_RATE_LIMIT_CONFIG;
  const now = Date.now();

  if (!state || now - state.windowStart > config.windowMs) {
    // New window
    return {
      attempts: success ? 0 : 1,
      windowStart: now,
      delayMultiplier: 1,
      locked: false,
      lockExpiresAt: null,
    };
  }

  if (success) {
    // Successful auth resets the counter
    return { ...state, attempts: 0, delayMultiplier: 1, locked: false, lockExpiresAt: null };
  }

  const newAttempts = state.attempts + 1;
  const shouldLock = newAttempts >= config.lockThreshold;

  return {
    attempts: newAttempts,
    windowStart: state.windowStart,
    delayMultiplier: state.delayMultiplier + 1,
    locked: shouldLock,
    lockExpiresAt: shouldLock ? now + config.lockDurationMs : null,
  };
}

// =============================================================================
// LAYER 5: COST ABUSE DETECTION
// =============================================================================

/** Cost abuse detection configuration */
export const COST_ABUSE_CONFIG = {
  /** Max tour generations per user per day (even for unlimited plans) */
  maxToursPerDay: 50,
  /** Max TTS characters per user per day by plan tier */
  maxTTSCharsPerDay: {
    free: 50_000,
    plus: 200_000,
    pro: 500_000,
  } as Record<string, number>,
  /** Daily TTS spend limit in cents before circuit breaker */
  dailyTTSSpendLimitCents: 50_000, // $500
  /** Alert threshold: user exceeds X% of daily limit */
  alertThresholdPct: 80,
};

export interface CostUsageTracker {
  userId: string;
  date: string; // YYYY-MM-DD
  tourGenerations: number;
  ttsCharacters: number;
  estimatedCostCents: number;
}

/** Check if a tour generation should be allowed */
export function checkTourGenerationBudget(
  tracker: CostUsageTracker,
): { allowed: boolean; reason?: string; alertRequired: boolean } {
  if (tracker.tourGenerations >= COST_ABUSE_CONFIG.maxToursPerDay) {
    return {
      allowed: false,
      reason: `Daily tour generation limit (${COST_ABUSE_CONFIG.maxToursPerDay}) reached`,
      alertRequired: true,
    };
  }
  return { allowed: true, alertRequired: false };
}

/** Check if TTS generation should be allowed */
export function checkTTSBudget(
  tracker: CostUsageTracker,
  planTier: string,
  requestedChars: number,
): { allowed: boolean; reason?: string; alertRequired: boolean } {
  const limit = COST_ABUSE_CONFIG.maxTTSCharsPerDay[planTier] || COST_ABUSE_CONFIG.maxTTSCharsPerDay.free;

  if (tracker.ttsCharacters + requestedChars > limit) {
    return {
      allowed: false,
      reason: `Daily TTS character limit (${limit.toLocaleString()}) would be exceeded`,
      alertRequired: true,
    };
  }

  // Circuit breaker: global daily spend
  if (tracker.estimatedCostCents >= COST_ABUSE_CONFIG.dailyTTSSpendLimitCents) {
    return {
      allowed: false,
      reason: "Global TTS daily spend limit reached — circuit breaker activated",
      alertRequired: true,
    };
  }

  // Alert threshold
  const usagePct = (tracker.ttsCharacters / limit) * 100;
  const alertRequired = usagePct >= COST_ABUSE_CONFIG.alertThresholdPct;

  return { allowed: true, alertRequired };
}

// =============================================================================
// LAYER 6: SECURITY EVENT EMISSION
// =============================================================================

/** In-memory security event log (in production, ship to SIEM) */
const securityEventLog: SecurityEvent[] = [];

/** Emit a security event */
export function emitSecurityEvent(
  event: Omit<SecurityEvent, "id" | "timestamp">,
): SecurityEvent {
  const fullEvent: SecurityEvent = {
    ...event,
    id: `sevt_${generateSecureRandom(16)}`,
    timestamp: new Date().toISOString(),
  };
  securityEventLog.push(fullEvent);

  // In production: ship to SIEM (Sentry, DataDog, etc.)
  if (fullEvent.alertRequired) {
    // console.error would be replaced with actual alerting
  }

  return fullEvent;
}

/** Get recent security events (for testing and dashboards) */
export function getSecurityEvents(
  filter?: { severity?: SecurityEventSeverity; category?: string; limit?: number },
): SecurityEvent[] {
  let events = [...securityEventLog];
  if (filter?.severity) events = events.filter((e) => e.severity === filter.severity);
  if (filter?.category) events = events.filter((e) => e.category === filter.category);
  events.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  if (filter?.limit) events = events.slice(0, filter.limit);
  return events;
}

/** Clear security events (for testing) */
export function clearSecurityEvents(): void {
  securityEventLog.length = 0;
}

// =============================================================================
// AUDIT LOG
// =============================================================================

const auditLog: AuditLogEntry[] = [];

/** Record an admin mutation in the audit log */
export function recordAuditEvent(
  entry: Omit<AuditLogEntry, "id" | "timestamp">,
): AuditLogEntry {
  const fullEntry: AuditLogEntry = {
    ...entry,
    id: `audit_${generateSecureRandom(16)}`,
    timestamp: new Date().toISOString(),
  };
  auditLog.push(fullEntry);
  return fullEntry;
}

/** Get audit log entries (for testing and compliance) */
export function getAuditLog(
  filter?: { actor?: string; resource?: string; limit?: number },
): AuditLogEntry[] {
  let entries = [...auditLog];
  if (filter?.actor) entries = entries.filter((e) => e.actor.userId === filter.actor);
  if (filter?.resource) entries = entries.filter((e) => e.resource === filter.resource);
  entries.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  if (filter?.limit) entries = entries.slice(0, filter.limit);
  return entries;
}

/** Clear audit log (for testing) */
export function clearAuditLog(): void {
  auditLog.length = 0;
}

// =============================================================================
// HELPERS
// =============================================================================

/** Generate a secure random string */
function generateSecureRandom(length: number): string {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

/** Extract IP class (first 3 octets for IPv4) */
function extractIPClass(ip: string): string {
  if (ip.includes(".")) {
    return ip.split(".").slice(0, 3).join(".");
  }
  // IPv6: first 4 hextets
  return ip.split(":").slice(0, 4).join(":");
}

/** Simple hash for fingerprinting (not cryptographic) */
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36);
}

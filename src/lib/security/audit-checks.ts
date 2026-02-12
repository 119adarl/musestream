/**
 * =============================================================================
 * SECURITY AUDIT CHECKS — Automated rule engine for API route security
 * =============================================================================
 *
 * Each check is a pure function that takes a RouteAnalysis and returns
 * zero or more findings. Findings have a severity and a description.
 *
 * Check categories:
 *   AUTH    — Authentication/authorization requirements
 *   RBAC   — Role boundary enforcement
 *   RATE   — Rate limiting presence
 *   SAFE   — Dangerous pattern detection
 *   HTTP   — Proper status code semantics
 *   DEPTH  — Defense-in-depth (handler guards beyond middleware)
 *
 * Severity levels:
 *   CRITICAL — Security vulnerability, must fix before deploy
 *   HIGH     — Significant risk, should fix before deploy
 *   MEDIUM   — Best practice violation, fix soon
 *   LOW      — Minor improvement, fix when convenient
 *   INFO     — Informational, not a defect
 *
 * =============================================================================
 */

import type { RouteAnalysis } from "./route-inventory";

// =============================================================================
// TYPES
// =============================================================================

export type FindingSeverity = "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";

export type FindingCategory = "AUTH" | "RBAC" | "RATE" | "SAFE" | "HTTP" | "DEPTH";

export interface AuditFinding {
  /** Unique rule ID (e.g., "AUTH-001") */
  ruleId: string;
  /** Severity level */
  severity: FindingSeverity;
  /** Category */
  category: FindingCategory;
  /** Human-readable title */
  title: string;
  /** Detailed description */
  description: string;
  /** Affected route URL pattern */
  route: string;
  /** File path */
  filePath: string;
  /** Remediation guidance */
  remediation: string;
}

export type AuditCheck = (route: RouteAnalysis) => AuditFinding[];

// =============================================================================
// ALLOW LISTS
// =============================================================================

/**
 * Routes that are intentionally public and don't need auth guards.
 * These are exempt from AUTH checks.
 */
const AUTH_EXEMPT_ROUTES = new Set([
  "/api/auth/[...nextauth]",  // NextAuth handler (manages its own auth)
  "/api/auth/register",        // Registration endpoint
  "/api/auth/reset-password",  // Password reset (intentionally unauthenticated)
  "/api/auth/verify-email",    // Email verification link
  "/api/auth/refresh",         // Token refresh
  "/api/webhooks/stripe",      // Verified by Stripe signature
  "/api/webhooks/email",       // Verified by Resend signature
  "/api/ping",                 // Health check
  "/api/metrics",              // Verified by METRICS_SECRET
  "/api/session",              // Anonymous session creation
  "/api/moderation/report",    // Visitor reports (rate-limited instead)
  "/api/scan",                 // QR scan (public feature)
  "/api/museum/nearby",        // Nearby search (public)
  "/api/museum/resolve",       // Museum resolution (public)
  "/api/museum/qr-anchor",     // QR anchor lookup (public)
  "/api/observability/realtime", // SSE monitoring
]);

/**
 * Routes that handle their own auth via signature/secret verification
 * (not session-based). They don't need standard route guards.
 */
const SIGNATURE_VERIFIED_ROUTES = new Set([
  "/api/webhooks/stripe",
  "/api/webhooks/email",
  "/api/cron/refresh-museums",
  "/api/cron/tts-pregen",
  "/api/cron/gdpr-cleanup",
  "/api/metrics",
]);

/**
 * Routes that MUST have rate limiting.
 * Public endpoints with mutation or expensive operations.
 */
const RATE_LIMIT_REQUIRED_ROUTES = new Set([
  "/api/auth/register",
  "/api/auth/reset-password",
  "/api/scan",
  "/api/tour/generate",
  "/api/voice/tts",
  "/api/moderation/report",
  "/api/museum/ingest",
]);

// =============================================================================
// CHECKS
// =============================================================================

/**
 * AUTH-001: Admin routes must have handler-level auth guards (defense in depth).
 */
const checkAdminRouteGuards: AuditCheck = (route) => {
  const findings: AuditFinding[] = [];

  if (!route.urlPattern.startsWith("/api/admin")) return findings;
  if (SIGNATURE_VERIFIED_ROUTES.has(route.urlPattern)) return findings;

  if (!route.guards.hasRequireAdmin && !route.guards.hasRequireCurator) {
    findings.push({
      ruleId: "AUTH-001",
      severity: "CRITICAL",
      category: "AUTH",
      title: "Admin route missing handler-level auth guard",
      description: `${route.urlPattern} is an admin route but has no requireAdmin() or requireCurator() guard inside the handler. If middleware is bypassed, this route is unprotected.`,
      route: route.urlPattern,
      filePath: route.filePath,
      remediation:
        "Add `const guard = await requireAdmin(); if (isGuardError(guard)) return guard;` at the top of each handler.",
    });
  }

  return findings;
};

/**
 * AUTH-002: Cron routes must have handler-level cron guards.
 */
const checkCronRouteGuards: AuditCheck = (route) => {
  const findings: AuditFinding[] = [];

  if (!route.urlPattern.startsWith("/api/cron")) return findings;

  if (!route.guards.hasRequireCron) {
    findings.push({
      ruleId: "AUTH-002",
      severity: "CRITICAL",
      category: "AUTH",
      title: "Cron route missing handler-level cron guard",
      description: `${route.urlPattern} is a cron route but has no requireCron() guard. External callers could trigger cron jobs.`,
      route: route.urlPattern,
      filePath: route.filePath,
      remediation:
        "Add `const guard = await requireCron(request); if (isGuardError(guard)) return guard;` at handler top.",
    });
  }

  return findings;
};

/**
 * AUTH-003: Moderation routes must have curator-level guards.
 */
const checkModerationRouteGuards: AuditCheck = (route) => {
  const findings: AuditFinding[] = [];

  if (!route.urlPattern.startsWith("/api/moderation")) return findings;
  // /api/moderation/report is intentionally public (visitor reports)
  if (route.urlPattern === "/api/moderation/report") return findings;

  if (!route.guards.hasRequireCurator && !route.guards.hasRequireAdmin) {
    findings.push({
      ruleId: "AUTH-003",
      severity: "HIGH",
      category: "AUTH",
      title: "Moderation route missing curator guard",
      description: `${route.urlPattern} is a moderation route but has no requireCurator() guard.`,
      route: route.urlPattern,
      filePath: route.filePath,
      remediation: "Add requireCurator() guard for defense in depth.",
    });
  }

  return findings;
};

/**
 * AUTH-004: Billing routes must have auth checks.
 */
const checkBillingRouteAuth: AuditCheck = (route) => {
  const findings: AuditFinding[] = [];

  if (!route.urlPattern.startsWith("/api/billing")) return findings;

  if (!route.guards.hasAnyAuth) {
    findings.push({
      ruleId: "AUTH-004",
      severity: "CRITICAL",
      category: "AUTH",
      title: "Billing route missing authentication",
      description: `${route.urlPattern} handles billing operations without any authentication check.`,
      route: route.urlPattern,
      filePath: route.filePath,
      remediation: "Add auth() session check or requireAdmin() guard.",
    });
  }

  return findings;
};

/**
 * RBAC-001: Admin routes should return proper 401/403.
 */
const checkAdminStatusCodes: AuditCheck = (route) => {
  const findings: AuditFinding[] = [];

  if (route.middlewareProtection !== "admin" && route.middlewareProtection !== "curator")
    return findings;

  if (!route.httpSemantics.returns401 && !route.httpSemantics.returns403) {
    // If it has guards, the guard functions return 401/403
    if (route.guards.hasRequireAdmin || route.guards.hasRequireCurator) return findings;

    findings.push({
      ruleId: "RBAC-001",
      severity: "MEDIUM",
      category: "RBAC",
      title: "Protected route missing 401/403 responses",
      description: `${route.urlPattern} is a protected route but the handler does not return 401 or 403 status codes.`,
      route: route.urlPattern,
      filePath: route.filePath,
      remediation: "Ensure handler returns 401 for unauthenticated and 403 for unauthorized requests.",
    });
  }

  return findings;
};

/**
 * RBAC-002: Routes with auth checks should distinguish 401 vs 403.
 */
const checkAuthSemantics: AuditCheck = (route) => {
  const findings: AuditFinding[] = [];

  if (!route.guards.hasAnyAuth) return findings;
  if (route.guards.hasRequireAdmin || route.guards.hasRequireCurator || route.guards.hasRequireCron)
    return findings; // Guard functions handle this correctly

  // Route does its own auth — check it returns both 401 and 403 where appropriate
  if (route.httpSemantics.returns403 && !route.httpSemantics.returns401) {
    findings.push({
      ruleId: "RBAC-002",
      severity: "MEDIUM",
      category: "RBAC",
      title: "Route returns 403 but not 401",
      description: `${route.urlPattern} returns 403 Forbidden but never 401 Unauthorized. Missing auth should be 401, not 403.`,
      route: route.urlPattern,
      filePath: route.filePath,
      remediation: "Return 401 when no session exists, 403 when session exists but role is insufficient.",
    });
  }

  return findings;
};

/**
 * RATE-001: Public mutation endpoints must have rate limiting.
 */
const checkRateLimitRequired: AuditCheck = (route) => {
  const findings: AuditFinding[] = [];

  if (!RATE_LIMIT_REQUIRED_ROUTES.has(route.urlPattern)) return findings;

  if (!route.rateLimit.hasRateLimit) {
    findings.push({
      ruleId: "RATE-001",
      severity: "HIGH",
      category: "RATE",
      title: "Public endpoint missing rate limiting",
      description: `${route.urlPattern} is a public endpoint that performs mutations or expensive operations but has no rate limiting.`,
      route: route.urlPattern,
      filePath: route.filePath,
      remediation: "Add checkRateLimit() / isRateLimited() call at handler top.",
    });
  }

  return findings;
};

/**
 * RATE-002: Auth endpoints (login, register, reset) need rate limiting.
 */
const checkAuthEndpointRateLimit: AuditCheck = (route) => {
  const findings: AuditFinding[] = [];

  if (!route.urlPattern.startsWith("/api/auth")) return findings;
  if (route.urlPattern === "/api/auth/[...nextauth]") return findings; // NextAuth has built-in
  if (route.urlPattern === "/api/auth/verify-email") return findings; // GET only, token-gated
  if (!route.methods.includes("POST")) return findings; // Only POST endpoints

  // Check for any form of rate limiting (including inline patterns)
  const hasAnyRateLimit =
    route.rateLimit.hasRateLimit ||
    /loginAttempts|checkLoginRateLimit|rateLimitCheck/i.test(route.source);

  if (!hasAnyRateLimit) {
    findings.push({
      ruleId: "RATE-002",
      severity: "HIGH",
      category: "RATE",
      title: "Auth POST endpoint missing rate limiting",
      description: `${route.urlPattern} accepts POST requests without rate limiting. Susceptible to credential stuffing / brute force.`,
      route: route.urlPattern,
      filePath: route.filePath,
      remediation: "Add rate limiting to prevent brute-force attacks.",
    });
  }

  return findings;
};

/**
 * SAFE-001: No dev-mode bypasses in production code.
 */
const checkDevBypasses: AuditCheck = (route) => {
  const findings: AuditFinding[] = [];

  if (route.dangerousPatterns.hasDevBypass) {
    findings.push({
      ruleId: "SAFE-001",
      severity: "HIGH",
      category: "SAFE",
      title: "Development-mode bypass detected",
      description: `${route.urlPattern} contains a NODE_ENV === "development" check that may bypass security. This could be exploited if NODE_ENV is misconfigured.`,
      route: route.urlPattern,
      filePath: route.filePath,
      remediation: "Remove dev-mode bypasses. Use proper test doubles instead.",
    });
  }

  return findings;
};

/**
 * SAFE-002: No console.log of secrets/tokens.
 */
const checkSecretLogging: AuditCheck = (route) => {
  const findings: AuditFinding[] = [];

  if (route.dangerousPatterns.hasDevConsoleLog) {
    findings.push({
      ruleId: "SAFE-002",
      severity: "HIGH",
      category: "SAFE",
      title: "Potential secret/token logging",
      description: `${route.urlPattern} appears to log sensitive data (token, secret, password, key) via console.log.`,
      route: route.urlPattern,
      filePath: route.filePath,
      remediation: "Remove or redact sensitive data from log statements.",
    });
  }

  return findings;
};

/**
 * SAFE-003: No eval() or new Function().
 */
const checkEvalUsage: AuditCheck = (route) => {
  const findings: AuditFinding[] = [];

  if (route.dangerousPatterns.hasEvalOrFunction) {
    findings.push({
      ruleId: "SAFE-003",
      severity: "CRITICAL",
      category: "SAFE",
      title: "eval() or new Function() usage detected",
      description: `${route.urlPattern} uses eval() or new Function(), which can lead to code injection.`,
      route: route.urlPattern,
      filePath: route.filePath,
      remediation: "Remove eval/Function usage. Use safer alternatives.",
    });
  }

  return findings;
};

/**
 * SAFE-004: No hardcoded secrets.
 */
const checkHardcodedSecrets: AuditCheck = (route) => {
  const findings: AuditFinding[] = [];

  if (route.dangerousPatterns.hasHardcodedSecret) {
    findings.push({
      ruleId: "SAFE-004",
      severity: "CRITICAL",
      category: "SAFE",
      title: "Hardcoded API key/secret detected",
      description: `${route.urlPattern} contains what appears to be a hardcoded API key or secret.`,
      route: route.urlPattern,
      filePath: route.filePath,
      remediation: "Move secrets to environment variables.",
    });
  }

  return findings;
};

/**
 * DEPTH-001: Sensitive routes should have both middleware AND handler-level auth.
 */
const checkDefenseInDepth: AuditCheck = (route) => {
  const findings: AuditFinding[] = [];

  const needsDepth =
    route.urlPattern.startsWith("/api/admin") ||
    route.urlPattern.startsWith("/api/cron") ||
    route.urlPattern.startsWith("/api/billing") ||
    route.urlPattern.startsWith("/api/moderation/review") ||
    route.urlPattern.startsWith("/api/moderation/version");

  if (!needsDepth) return findings;
  if (AUTH_EXEMPT_ROUTES.has(route.urlPattern)) return findings;

  const hasMiddleware =
    route.middlewareProtection === "admin" ||
    route.middlewareProtection === "curator" ||
    route.middlewareProtection === "super_admin";

  const hasHandlerGuard =
    route.guards.hasRequireAdmin ||
    route.guards.hasRequireCurator ||
    route.guards.hasRequireCron ||
    route.guards.hasRequirePermission;

  if (hasMiddleware && !hasHandlerGuard) {
    findings.push({
      ruleId: "DEPTH-001",
      severity: "MEDIUM",
      category: "DEPTH",
      title: "Sensitive route relies only on middleware for auth",
      description: `${route.urlPattern} is protected by middleware but has no handler-level guard. If middleware is bypassed or misconfigured, this route is exposed.`,
      route: route.urlPattern,
      filePath: route.filePath,
      remediation: "Add a handler-level guard (requireAdmin/requireCurator/requireCron) for defense in depth.",
    });
  }

  if (!hasMiddleware && !hasHandlerGuard && route.guards.hasAnyAuth) {
    // Has some auth but not standardized guards
    findings.push({
      ruleId: "DEPTH-002",
      severity: "LOW",
      category: "DEPTH",
      title: "Sensitive route uses custom auth instead of standardized guards",
      description: `${route.urlPattern} uses custom auth logic instead of standardized route guards. This makes auditing harder.`,
      route: route.urlPattern,
      filePath: route.filePath,
      remediation: "Consider migrating to standardized guards (requireAdmin/requireCurator).",
    });
  }

  return findings;
};

/**
 * HTTP-001: Webhook endpoints should verify signatures.
 */
const checkWebhookSignature: AuditCheck = (route) => {
  const findings: AuditFinding[] = [];

  if (!route.urlPattern.startsWith("/api/webhooks")) return findings;

  const hasSignatureCheck =
    /verifyWebhookSignature|verifyResendWebhook|svix-signature|stripe-signature/.test(
      route.source,
    );

  if (!hasSignatureCheck) {
    findings.push({
      ruleId: "HTTP-001",
      severity: "CRITICAL",
      category: "HTTP",
      title: "Webhook endpoint missing signature verification",
      description: `${route.urlPattern} is a webhook endpoint without signature verification. Any external caller can trigger it.`,
      route: route.urlPattern,
      filePath: route.filePath,
      remediation: "Add webhook signature verification (e.g., verifyWebhookSignature for Stripe).",
    });
  }

  return findings;
};

// =============================================================================
// CHECK REGISTRY
// =============================================================================

/**
 * All registered audit checks.
 */
export const ALL_CHECKS: AuditCheck[] = [
  checkAdminRouteGuards,
  checkCronRouteGuards,
  checkModerationRouteGuards,
  checkBillingRouteAuth,
  checkAdminStatusCodes,
  checkAuthSemantics,
  checkRateLimitRequired,
  checkAuthEndpointRateLimit,
  checkDevBypasses,
  checkSecretLogging,
  checkEvalUsage,
  checkHardcodedSecrets,
  checkDefenseInDepth,
  checkWebhookSignature,
];

/**
 * Run all checks against a single route.
 */
export function auditRoute(route: RouteAnalysis): AuditFinding[] {
  return ALL_CHECKS.flatMap((check) => check(route));
}

/**
 * Run all checks against an entire inventory.
 */
export function auditAll(inventory: RouteAnalysis[]): AuditFinding[] {
  return inventory.flatMap(auditRoute);
}

/**
 * Check if any findings are CI-blocking (CRITICAL or HIGH).
 */
export function hasBlockingFindings(findings: AuditFinding[]): boolean {
  return findings.some(
    (f) => f.severity === "CRITICAL" || f.severity === "HIGH",
  );
}

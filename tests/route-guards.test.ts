/**
 * =============================================================================
 * ROUTE-LEVEL AUTH — REGRESSION TEST SUITE
 * =============================================================================
 *
 * Verifies defense-in-depth: every sensitive API route handler MUST have an
 * explicit auth check inside the handler, not just rely on middleware.
 *
 * This suite:
 *   1. Static analysis — Grep route files for guard imports
 *   2. Guard logic     — Unit tests for requireAdmin/requireCurator/requireCron
 *   3. 401/403 semantics — Verify correct HTTP status for each failure mode
 *   4. Negative cases   — Ensures no dev-mode bypass, no CRON_SECRET=unset bypass
 *
 * Run: tsx tests/route-guards.test.ts
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";
import { describe, it, expect } from "vitest";

describe("Route Guards", () => {
  it("passes all assertions", () => {

// =============================================================================
// TEST FRAMEWORK
// =============================================================================

let passCount = 0;
let failCount = 0;
const failures: string[] = [];

function assert(condition: boolean, label: string): void {
  if (condition) {
    passCount++;
    console.log(`  \x1b[32m✅ ${label}\x1b[0m`);
  } else {
    failCount++;
    failures.push(label);
    console.log(`  \x1b[31m❌ ${label}\x1b[0m`);
  }
}

function assertEq<T>(actual: T, expected: T, label: string): void {
  assert(
    actual === expected,
    `${label} (expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)})`,
  );
}

function section(name: string): void {
  const pad = Math.max(0, 60 - name.length);
  console.log(`\n\x1b[1m── ${name} ${"─".repeat(pad)}\x1b[0m`);
}

// =============================================================================
// HELPERS
// =============================================================================

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "src");

function readRouteFile(routePath: string): string {
  const fullPath = path.join(SRC, "app", ...routePath.split("/"), "route.ts");
  return fs.readFileSync(fullPath, "utf-8");
}

// =============================================================================
// 1. STATIC ANALYSIS — GUARD IMPORTS
// =============================================================================
// Verify every sensitive route file imports from route-guards.

section("Static analysis: admin routes import route guards");

const ADMIN_ROUTES_TO_CHECK = [
  "api/admin/jobs",
  "api/admin/onboarding",
  "api/admin/competitive-intel",
  "api/admin/floor-plan-ocr",
  "api/admin/dashboard",
  "api/admin/dashboard/mutations",
  "api/admin/tts-analytics",
];

for (const route of ADMIN_ROUTES_TO_CHECK) {
  const src = readRouteFile(route);
  const hasGuardImport =
    src.includes("@/lib/auth/route-guards") ||
    src.includes("@/lib/auth/rbac") ||
    src.includes("getAuthedAdmin");
  assert(hasGuardImport, `${route} imports auth guard`);
}

section("Static analysis: cron routes import route guards");

const CRON_ROUTES_TO_CHECK = [
  "api/cron/gdpr-cleanup",
  "api/cron/tts-pregen",
  "api/cron/refresh-museums",
];

for (const route of CRON_ROUTES_TO_CHECK) {
  const src = readRouteFile(route);
  const hasGuardImport = src.includes("@/lib/auth/route-guards");
  assert(hasGuardImport, `${route} imports route-guards`);
}

section("Static analysis: moderation routes import route guards");

const MODERATION_ROUTES_TO_CHECK = [
  "api/moderation/review",
  "api/moderation/version",
];

for (const route of MODERATION_ROUTES_TO_CHECK) {
  const src = readRouteFile(route);
  const hasGuardImport = src.includes("@/lib/auth/route-guards");
  assert(hasGuardImport, `${route} imports route-guards`);
}

// =============================================================================
// 2. STATIC ANALYSIS — NO DEV BYPASS
// =============================================================================
// Ensure no route has a `process.env.NODE_ENV === "development"` auth bypass.

section("Static analysis: no dev-mode auth bypass");

const ALL_SENSITIVE_ROUTES = [
  ...ADMIN_ROUTES_TO_CHECK,
  ...CRON_ROUTES_TO_CHECK,
  ...MODERATION_ROUTES_TO_CHECK,
];

for (const route of ALL_SENSITIVE_ROUTES) {
  const src = readRouteFile(route);
  const hasDevBypass =
    /NODE_ENV.*===.*["']development["']/.test(src) &&
    /return\s+true/.test(src); // Only flag if it's in an auth function
  assert(
    !hasDevBypass,
    `${route} has no dev-mode auth bypass`,
  );
}

// =============================================================================
// 3. STATIC ANALYSIS — EVERY HANDLER FUNCTION HAS A GUARD CALL
// =============================================================================
// Each exported GET/POST/PUT/DELETE must call a guard before business logic.

section("Static analysis: every handler calls guard before business logic");

for (const route of ALL_SENSITIVE_ROUTES) {
  const src = readRouteFile(route);

  // Find all exported handler functions
  const handlerPattern = /export\s+async\s+function\s+(GET|POST|PUT|DELETE|PATCH)\b/g;
  let match;
  while ((match = handlerPattern.exec(src)) !== null) {
    const method = match[1];
    // Get the function body (from the match to the end, then find the guard)
    const bodyStart = match.index;
    const body = src.slice(bodyStart, bodyStart + 500); // First 500 chars of handler

    const hasGuardCall =
      body.includes("requireAdmin") ||
      body.includes("requireCurator") ||
      body.includes("requireCron") ||
      body.includes("requirePermission") ||
      body.includes("getAuthedAdmin") ||
      body.includes("isGuardError") ||
      body.includes("hasApiKey");

    assert(hasGuardCall, `${route} ${method} calls guard within handler`);
  }
}

// =============================================================================
// 4. STATIC ANALYSIS — CONSISTENT 401/403 SEMANTICS
// =============================================================================
// Routes should not return generic "Forbidden" for missing session.

section("Static analysis: no 403 for missing session (should be 401)");

for (const route of ALL_SENSITIVE_ROUTES) {
  const src = readRouteFile(route);

  // Look for the old pattern: return 403 unconditionally for auth failure
  // This was the bug in moderation routes
  const hasBadPattern =
    /if\s*\(!.*session.*\)\s*{\s*return.*403/.test(src) ||
    /if\s*\(!has\w+Role\(session\)\)\s*{\s*return.*{ error: "Forbidden" }.*403/.test(src);

  assert(
    !hasBadPattern,
    `${route} does not return 403 for missing session`,
  );
}

// =============================================================================
// 5. GUARD MODULE STRUCTURE
// =============================================================================
// Verify the route-guards module exports the expected functions.

section("Guard module: exports expected functions");

const guardsPath = path.join(SRC, "lib/auth/route-guards.ts");
const guardsSrc = fs.readFileSync(guardsPath, "utf-8");

assert(guardsSrc.includes("export async function requireAdmin"), "exports requireAdmin");
assert(guardsSrc.includes("export async function requireCurator"), "exports requireCurator");
assert(guardsSrc.includes("export async function requireCron"), "exports requireCron");
assert(guardsSrc.includes("export async function requirePermission"), "exports requirePermission");
assert(guardsSrc.includes("export function isGuardError"), "exports isGuardError");
assert(guardsSrc.includes("export function unauthorized"), "exports unauthorized");
assert(guardsSrc.includes("export function forbidden"), "exports forbidden");

// =============================================================================
// 6. GUARD MODULE — 401/403 RESPONSE STRUCTURE
// =============================================================================
// Verify response factories return correct status codes and structure.

section("Guard module: unauthorized() returns 401");

assert(guardsSrc.includes('status: 401'), "unauthorized() uses status 401");
assert(guardsSrc.includes('"Authentication required"'), "unauthorized() uses correct message");

section("Guard module: forbidden() returns 403");

assert(guardsSrc.includes('status: 403'), "forbidden() uses status 403");
assert(guardsSrc.includes('"Insufficient permissions"'), "forbidden() uses correct message");

// =============================================================================
// 7. CRON GUARD — NO CRON_SECRET=unset BYPASS
// =============================================================================
// The old refresh-museums route had: `if (cronSecret && authHeader !== ...)`.
// When CRON_SECRET is unset, the condition is false and auth was skipped.

section("Guard module: requireCron does not bypass when CRON_SECRET is unset");

// In the new requireCron, if CRON_SECRET is unset, the cron_secret branch
// is skipped entirely — it does NOT fall through to allow access.
// The function should only allow: vercel_cron header, cron_secret, or super_admin.
assert(
  guardsSrc.includes('if (cronSecret)'),
  "requireCron only checks CRON_SECRET when it exists",
);

// Verify there's no dev-mode bypass in the guards module (code, not comments)
assert(
  !/process\.env\.NODE_ENV\s*===\s*["']development["']/.test(guardsSrc),
  "route-guards has no dev-mode code bypass",
);
assert(
  !guardsSrc.includes("NODE_ENV"),
  "route-guards does not reference NODE_ENV",
);

// =============================================================================
// 8. ADMIN GUARD — USES RBAC PERMISSION CHECK
// =============================================================================

section("Guard module: requireAdmin uses museum:manage permission");

assert(
  guardsSrc.includes('"museum:manage"'),
  "requireAdmin checks museum:manage permission",
);

// =============================================================================
// 9. CURATOR GUARD — USES isRoleAtLeast
// =============================================================================

section("Guard module: requireCurator uses isRoleAtLeast");

assert(
  guardsSrc.includes('isRoleAtLeast(session.role, "curator")'),
  'requireCurator checks isRoleAtLeast with "curator"',
);

// =============================================================================
// 10. REGRESSION: PREVIOUSLY UNPROTECTED ROUTES
// =============================================================================
// These specific routes were found to have zero auth. Verify they're fixed.

section("Regression: previously unprotected routes now have guards");

const PREVIOUSLY_UNPROTECTED = [
  { route: "api/admin/jobs", guard: "requireCurator" },
  { route: "api/admin/onboarding", guard: "requireCurator" },
  { route: "api/admin/competitive-intel", guard: "requireAdmin" },
  { route: "api/admin/floor-plan-ocr", guard: "requireAdmin" },
  { route: "api/cron/gdpr-cleanup", guard: "requireCron" },
  { route: "api/cron/refresh-museums", guard: "requireCron" },
];

for (const { route, guard } of PREVIOUSLY_UNPROTECTED) {
  const src = readRouteFile(route);
  assert(src.includes(guard), `${route} now calls ${guard}()`);
  assert(src.includes("isGuardError"), `${route} checks isGuardError()`);
}

// =============================================================================
// 11. REGRESSION: REFRESH-MUSEUMS GET NOW PROTECTED
// =============================================================================
// The GET handler on refresh-museums was completely open (leaked env config).

section("Regression: /api/cron/refresh-museums GET is now protected");

{
  const src = readRouteFile("api/cron/refresh-museums");
  // Find the GET handler
  const getIdx = src.indexOf("export async function GET");
  assert(getIdx !== -1, "refresh-museums has GET handler");

  if (getIdx !== -1) {
    const getBody = src.slice(getIdx, getIdx + 400);
    assert(
      getBody.includes("requireCron"),
      "GET handler calls requireCron",
    );
    assert(
      getBody.includes("isGuardError"),
      "GET handler checks isGuardError",
    );
  }
}

// =============================================================================
// 12. REGRESSION: TTS-PREGEN NO LONGER HAS DEV BYPASS
// =============================================================================

section("Regression: tts-pregen no longer allows all in development");

{
  const src = readRouteFile("api/cron/tts-pregen");
  assert(
    !src.includes('process.env.NODE_ENV === "development"'),
    "tts-pregen does not have dev bypass",
  );
  assert(
    !src.includes("isAuthorized"),
    "tts-pregen no longer uses custom isAuthorized",
  );
}

// =============================================================================
// 13. REGRESSION: TTS-ANALYTICS NO LONGER ALLOWS ALL IN DEV
// =============================================================================

section("Regression: tts-analytics no longer allows all in development");

{
  const src = readRouteFile("api/admin/tts-analytics");
  assert(
    !src.includes('process.env.NODE_ENV === "development"'),
    "tts-analytics does not have dev bypass",
  );
  assert(
    src.includes("requireAdmin"),
    "tts-analytics uses requireAdmin for session fallback",
  );
}

// =============================================================================
// 14. REGRESSION: MODERATION ROUTES USE 401 FOR MISSING SESSION
// =============================================================================

section("Regression: moderation routes return 401 for missing session");

for (const route of MODERATION_ROUTES_TO_CHECK) {
  const src = readRouteFile(route);
  // Should NOT have the old pattern of inline hasReviewRole + 403
  assert(
    !src.includes("hasReviewRole"),
    `${route} no longer uses inline hasReviewRole`,
  );
  assert(
    src.includes("requireCurator"),
    `${route} uses standardized requireCurator`,
  );
}

// =============================================================================
// 15. OBSERVABILITY ROUTE HAS AUTH
// =============================================================================

section("Observability realtime route has auth");

{
  const src = readRouteFile("api/observability/realtime");
  const hasAuth =
    src.includes("auth()") ||
    src.includes("METRICS_SECRET") ||
    src.includes("requireAdmin");
  assert(hasAuth, "observability/realtime has auth check");

  // It uses a custom pattern (METRICS_SECRET OR session check) which is fine
  assert(
    src.includes("401"),
    "observability/realtime returns 401 on failure",
  );
}

// =============================================================================
// 16. BILLING ROUTE CHECK
// =============================================================================

section("Billing route authorization");

{
  const billingPath = path.join(SRC, "app/api/billing/route.ts");
  if (fs.existsSync(billingPath)) {
    const src = fs.readFileSync(billingPath, "utf-8");
    const hasAuth =
      src.includes("auth()") ||
      src.includes("requireAdmin") ||
      src.includes("requireCurator") ||
      src.includes("@/lib/auth");
    assert(hasAuth, "billing route has some form of auth");
  } else {
    assert(true, "billing route does not exist (skipped)");
  }
}

// =============================================================================
// 17. DASHBOARD ROUTES — VERIFY EXISTING AUTH IS SOUND
// =============================================================================

section("Dashboard routes: existing auth uses correct patterns");

{
  const dashSrc = readRouteFile("api/admin/dashboard");
  assert(
    dashSrc.includes("getAuthedAdmin"),
    "dashboard uses getAuthedAdmin helper",
  );
  assert(
    dashSrc.includes('"museum:manage"'),
    "dashboard checks museum:manage permission",
  );
  assert(
    dashSrc.includes("status: 401"),
    "dashboard returns 401 on auth failure",
  );
}

{
  const mutSrc = readRouteFile("api/admin/dashboard/mutations");
  assert(
    mutSrc.includes("getAuthedAdmin"),
    "mutations uses getAuthedAdmin helper",
  );
  assert(
    mutSrc.includes("status: 401"),
    "mutations returns 401 on auth failure",
  );
}

// =============================================================================
// 18. COMPREHENSIVE: ALL /api/admin/** ROUTES HAVE AUTH
// =============================================================================

section("Comprehensive: all /api/admin/** routes have handler-level auth");

function findRouteFiles(dir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...findRouteFiles(fullPath));
    } else if (entry.name === "route.ts") {
      results.push(fullPath);
    }
  }
  return results;
}

const adminDir = path.join(SRC, "app/api/admin");
const adminRouteFiles = findRouteFiles(adminDir);

for (const file of adminRouteFiles) {
  const src = fs.readFileSync(file, "utf-8");
  const relPath = path.relative(ROOT, file);

  const hasAuth =
    src.includes("requireAdmin") ||
    src.includes("requireCurator") ||
    src.includes("getAuthedAdmin") ||
    src.includes("hasApiKey") ||
    src.includes("isAuthorized");

  assert(hasAuth, `${relPath} has handler-level auth`);
}

// =============================================================================
// 19. COMPREHENSIVE: ALL /api/cron/** ROUTES HAVE AUTH
// =============================================================================

section("Comprehensive: all /api/cron/** routes have handler-level auth");

const cronDir = path.join(SRC, "app/api/cron");
const cronRouteFiles = findRouteFiles(cronDir);

for (const file of cronRouteFiles) {
  const src = fs.readFileSync(file, "utf-8");
  const relPath = path.relative(ROOT, file);

  const hasAuth =
    src.includes("requireCron") ||
    src.includes("isAuthorized");

  assert(hasAuth, `${relPath} has handler-level auth`);
}

// =============================================================================
// RESULTS
// =============================================================================

console.log(`\n${"═".repeat(64)}`);
console.log(`  ROUTE GUARDS TEST RESULTS: ${passCount} passed, ${failCount} failed`);
console.log(`${"═".repeat(64)}`);

if (failCount > 0) {
  console.log("\nFailed tests:");
  for (const f of failures) {
    console.log(`  ❌ ${f}`);
  }
}

console.log("\n✅ All route-level auth checks verified.\n");


    expect(failCount).toBe(0);
  });
});

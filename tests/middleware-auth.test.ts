/**
 * =============================================================================
 * MIDDLEWARE AUTH BYPASS — REGRESSION TEST SUITE
 * =============================================================================
 *
 * Tests the route-matching logic and RBAC classification in src/middleware.ts.
 * Covers the critical auth-bypass bug (CVE-like: "/" prefix matching all routes),
 * the curator/admin shadowing bug, and negative cases for every protection tier.
 *
 * Run: tsx tests/middleware-auth.test.ts
 * =============================================================================
 */

import {
  matchesRoute,
  matchesAnyRoute,
  isPublicRoute,
  classifyRoute,
  hasMinimumRole,
  PROTECTED_ROUTES,
  CURATOR_ROUTES,
  ADMIN_ROUTES,
  SUPER_ADMIN_ROUTES,
  PUBLIC_PREFIX_ROUTES,
  PUBLIC_EXACT_ROUTES,
  ROLE_RANK,
} from "../src/lib/middleware-rules";

// =============================================================================
// TEST FRAMEWORK (matches project convention — see tests/invariants.test.ts)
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
    console.error(`  \x1b[31m❌ FAIL: ${label}\x1b[0m`);
  }
}

function assertEq<T>(actual: T, expected: T, label: string): void {
  if (actual === expected) {
    passCount++;
    console.log(`  \x1b[32m✅ ${label}\x1b[0m`);
  } else {
    failCount++;
    const msg = `${label} — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`;
    failures.push(msg);
    console.error(`  \x1b[31m❌ FAIL: ${msg}\x1b[0m`);
  }
}

function section(name: string): void {
  const pad = Math.max(0, 60 - name.length);
  console.log(`\n\x1b[1m── ${name} ${"─".repeat(pad)}\x1b[0m`);
}

// =============================================================================
// 1. matchesRoute() — Low-level route matching
// =============================================================================

section("matchesRoute() — exact & prefix matching");

// Exact matches
assert(matchesRoute("/admin", "/admin"), "exact match /admin");
assert(matchesRoute("/", "/"), "exact match /");
assert(matchesRoute("/api/cron", "/api/cron"), "exact match /api/cron");

// Prefix matches (with trailing slash)
assert(matchesRoute("/admin/dashboard", "/admin"), "prefix /admin/dashboard matches /admin");
assert(matchesRoute("/api/cron/cleanup", "/api/cron"), "prefix /api/cron/cleanup matches /api/cron");
assert(matchesRoute("/auth/login", "/auth"), "prefix /auth/login matches /auth");

// Negative: partial word match must NOT match
assert(!matchesRoute("/administrator", "/admin"), "/administrator must NOT match /admin");
assert(!matchesRoute("/settings-backup", "/settings"), "/settings-backup must NOT match /settings");
assert(!matchesRoute("/api/cronJob", "/api/cron"), "/api/cronJob must NOT match /api/cron");
assert(!matchesRoute("/visiting", "/visit"), "/visiting must NOT match /visit");
assert(!matchesRoute("/blogs", "/blog"), "/blogs must NOT match /blog");

// Critical regression: "/" must NOT match other routes
assert(!matchesRoute("/admin", "/"), "/ must NOT prefix-match /admin");
assert(!matchesRoute("/api/cron", "/"), "/ must NOT prefix-match /api/cron");
assert(!matchesRoute("/settings", "/"), "/ must NOT prefix-match /settings");
assert(!matchesRoute("/any/path/at/all", "/"), "/ must NOT prefix-match /any/path/at/all");

// =============================================================================
// 2. matchesAnyRoute() — Multi-route matching
// =============================================================================

section("matchesAnyRoute() — multi-route matching");

assert(matchesAnyRoute("/admin", ["/admin", "/api/admin"]), "matches first in list");
assert(matchesAnyRoute("/api/admin/users", ["/admin", "/api/admin"]), "matches second in list with subpath");
assert(!matchesAnyRoute("/unknown", ["/admin", "/api/admin"]), "no match for unrelated path");
assert(!matchesAnyRoute("/administrator", ["/admin"]), "no partial word match in array");

// =============================================================================
// 3. isPublicRoute() — Public route identification
// =============================================================================

section("isPublicRoute() — public route detection");

// Exact root match
assert(isPublicRoute("/"), "/ is public (exact match)");

// Public prefix routes
assert(isPublicRoute("/auth"), "/auth is public");
assert(isPublicRoute("/auth/login"), "/auth/login is public");
assert(isPublicRoute("/auth/register"), "/auth/register is public");
assert(isPublicRoute("/api/auth"), "/api/auth is public");
assert(isPublicRoute("/api/auth/callback/google"), "/api/auth/callback/google is public");
assert(isPublicRoute("/visit"), "/visit is public");
assert(isPublicRoute("/visit/museum-123/tour-456"), "/visit/museum-123/tour-456 is public");
assert(isPublicRoute("/api/tour"), "/api/tour is public");
assert(isPublicRoute("/api/tour/generate"), "/api/tour/generate is public");
assert(isPublicRoute("/api/session"), "/api/session is public");
assert(isPublicRoute("/api/voice"), "/api/voice is public");
assert(isPublicRoute("/api/webhooks"), "/api/webhooks is public");
assert(isPublicRoute("/api/webhooks/stripe"), "/api/webhooks/stripe is public");
assert(isPublicRoute("/api/metrics"), "/api/metrics is public");
assert(isPublicRoute("/api/moderation/report"), "/api/moderation/report is public");
assert(isPublicRoute("/museums"), "/museums is public");
assert(isPublicRoute("/museums/louvre"), "/museums/louvre is public");
assert(isPublicRoute("/blog"), "/blog is public");
assert(isPublicRoute("/blog/why-audio-tours"), "/blog/why-audio-tours is public");
assert(isPublicRoute("/quick"), "/quick is public");
assert(isPublicRoute("/_next"), "/_next is public");
assert(isPublicRoute("/_next/data/buildId/page.json"), "/_next/data is public");
assert(isPublicRoute("/sitemap.xml"), "/sitemap.xml is public");
assert(isPublicRoute("/robots.txt"), "/robots.txt is public");
assert(isPublicRoute("/manifest.json"), "/manifest.json is public");
assert(isPublicRoute("/sw.js"), "/sw.js is public");
assert(isPublicRoute("/favicon"), "/favicon is public");
assert(isPublicRoute("/favicon/icon.ico"), "/favicon/icon.ico is public");

// CRITICAL NEGATIVES: these must NOT be public
assert(!isPublicRoute("/admin"), "/admin is NOT public");
assert(!isPublicRoute("/admin/dashboard"), "/admin/dashboard is NOT public");
assert(!isPublicRoute("/api/admin"), "/api/admin is NOT public");
assert(!isPublicRoute("/api/admin/users"), "/api/admin/users is NOT public");
assert(!isPublicRoute("/api/cron"), "/api/cron is NOT public");
assert(!isPublicRoute("/api/cron/cleanup"), "/api/cron/cleanup is NOT public");
assert(!isPublicRoute("/settings"), "/settings is NOT public");
assert(!isPublicRoute("/profile"), "/profile is NOT public");
assert(!isPublicRoute("/api/admin/jobs"), "/api/admin/jobs is NOT public");
assert(!isPublicRoute("/api/admin/onboarding"), "/api/admin/onboarding is NOT public");

// =============================================================================
// 4. classifyRoute() — Route classification
// =============================================================================

section("classifyRoute() — route classification");

// ── Public routes ─────────────────────────────────────────────────────
assertEq(classifyRoute("/"), "public", "/ → public");
assertEq(classifyRoute("/auth/login"), "public", "/auth/login → public");
assertEq(classifyRoute("/visit/abc"), "public", "/visit/abc → public");
assertEq(classifyRoute("/api/tour/generate"), "public", "/api/tour/generate → public");
assertEq(classifyRoute("/api/webhooks/stripe"), "public", "/api/webhooks/stripe → public");
assertEq(classifyRoute("/blog/post-1"), "public", "/blog/post-1 → public");
assertEq(classifyRoute("/museums/met"), "public", "/museums/met → public");

// ── Super admin / cron routes ─────────────────────────────────────────
assertEq(classifyRoute("/api/cron"), "super_admin", "/api/cron → super_admin");
assertEq(classifyRoute("/api/cron/cleanup"), "super_admin", "/api/cron/cleanup → super_admin");
assertEq(classifyRoute("/api/cron/sync-museums"), "super_admin", "/api/cron/sync-museums → super_admin");

// ── Curator routes (must NOT be classified as admin) ──────────────────
assertEq(classifyRoute("/api/admin/jobs"), "curator", "/api/admin/jobs → curator (not admin!)");
assertEq(classifyRoute("/api/admin/jobs/123"), "curator", "/api/admin/jobs/123 → curator");
assertEq(classifyRoute("/api/admin/onboarding"), "curator", "/api/admin/onboarding → curator");
assertEq(classifyRoute("/api/admin/onboarding/step-2"), "curator", "/api/admin/onboarding/step-2 → curator");

// ── Admin routes ──────────────────────────────────────────────────────
assertEq(classifyRoute("/admin"), "admin", "/admin → admin");
assertEq(classifyRoute("/admin/dashboard"), "admin", "/admin/dashboard → admin");
assertEq(classifyRoute("/admin/users"), "admin", "/admin/users → admin");
assertEq(classifyRoute("/api/admin"), "admin", "/api/admin → admin");
assertEq(classifyRoute("/api/admin/settings"), "admin", "/api/admin/settings → admin");
assertEq(classifyRoute("/api/admin/museums"), "admin", "/api/admin/museums → admin");

// ── Protected routes ──────────────────────────────────────────────────
assertEq(classifyRoute("/settings"), "protected", "/settings → protected");
assertEq(classifyRoute("/settings/notifications"), "protected", "/settings/notifications → protected");
assertEq(classifyRoute("/profile"), "protected", "/profile → protected");
assertEq(classifyRoute("/profile/edit"), "protected", "/profile/edit → protected");

// ── Default (unclassified) routes ─────────────────────────────────────
assertEq(classifyRoute("/some-random-page"), "default", "/some-random-page → default");
assertEq(classifyRoute("/api/unknown"), "default", "/api/unknown → default");
assertEq(classifyRoute("/pricing"), "default", "/pricing → default");

// =============================================================================
// 5. hasMinimumRole() — RBAC hierarchy
// =============================================================================

section("hasMinimumRole() — role hierarchy");

// Visitor (rank 0)
assert(hasMinimumRole("visitor", "visitor"), "visitor >= visitor");
assert(!hasMinimumRole("visitor", "curator"), "visitor < curator");
assert(!hasMinimumRole("visitor", "museum_admin"), "visitor < museum_admin");
assert(!hasMinimumRole("visitor", "super_admin"), "visitor < super_admin");

// Curator (rank 1)
assert(hasMinimumRole("curator", "visitor"), "curator >= visitor");
assert(hasMinimumRole("curator", "curator"), "curator >= curator");
assert(!hasMinimumRole("curator", "museum_admin"), "curator < museum_admin");
assert(!hasMinimumRole("curator", "super_admin"), "curator < super_admin");

// Museum admin (rank 2)
assert(hasMinimumRole("museum_admin", "visitor"), "museum_admin >= visitor");
assert(hasMinimumRole("museum_admin", "curator"), "museum_admin >= curator");
assert(hasMinimumRole("museum_admin", "museum_admin"), "museum_admin >= museum_admin");
assert(!hasMinimumRole("museum_admin", "super_admin"), "museum_admin < super_admin");

// Super admin (rank 3)
assert(hasMinimumRole("super_admin", "visitor"), "super_admin >= visitor");
assert(hasMinimumRole("super_admin", "curator"), "super_admin >= curator");
assert(hasMinimumRole("super_admin", "museum_admin"), "super_admin >= museum_admin");
assert(hasMinimumRole("super_admin", "super_admin"), "super_admin >= super_admin");

// Edge cases
assert(hasMinimumRole(undefined, "visitor"), "undefined role defaults to visitor");
assert(!hasMinimumRole(undefined, "curator"), "undefined role < curator");
assert(!hasMinimumRole("unknown_role", "visitor"), "unknown role has rank -1 (below visitor)");

// =============================================================================
// 6. REGRESSION: The "/" auth bypass
// =============================================================================

section("REGRESSION — '/' must NOT bypass auth on protected routes");

const MUST_NOT_BE_PUBLIC = [
  // Admin routes
  "/admin",
  "/admin/dashboard",
  "/admin/users",
  "/admin/museums/create",
  "/api/admin",
  "/api/admin/analytics",
  "/api/admin/users/delete",

  // Curator routes
  "/api/admin/jobs",
  "/api/admin/jobs/run-now",
  "/api/admin/onboarding",
  "/api/admin/onboarding/wizard",

  // Super admin / cron routes
  "/api/cron",
  "/api/cron/cleanup",
  "/api/cron/sync-stripe",

  // Protected routes
  "/settings",
  "/settings/security",
  "/settings/billing",
  "/profile",
  "/profile/edit",
];

for (const path of MUST_NOT_BE_PUBLIC) {
  assert(!isPublicRoute(path), `[REGRESSION] ${path} must NOT be public`);
  assertEq(
    classifyRoute(path) !== "public",
    true,
    `[REGRESSION] classifyRoute("${path}") must not return "public"`,
  );
}

// =============================================================================
// 7. REGRESSION: Curator routes must not be classified as admin
// =============================================================================

section("REGRESSION — curator routes must get 'curator' classification, not 'admin'");

const CURATOR_PATHS = [
  "/api/admin/jobs",
  "/api/admin/jobs/123",
  "/api/admin/jobs/run",
  "/api/admin/onboarding",
  "/api/admin/onboarding/step-1",
];

for (const path of CURATOR_PATHS) {
  assertEq(
    classifyRoute(path),
    "curator",
    `[REGRESSION] classifyRoute("${path}") must be "curator"`,
  );
}

// =============================================================================
// 8. REGRESSION: Prefix safety — no partial word matches
// =============================================================================

section("REGRESSION — prefix safety (no partial-word matches)");

const SAFE_PREFIX_CASES: Array<{ path: string; mustNotMatchRoute: string; reason: string }> = [
  { path: "/administrator", mustNotMatchRoute: "/admin", reason: "partial word" },
  { path: "/admins", mustNotMatchRoute: "/admin", reason: "plural" },
  { path: "/settings-advanced", mustNotMatchRoute: "/settings", reason: "hyphenated suffix" },
  { path: "/profiler", mustNotMatchRoute: "/profile", reason: "longer word" },
  { path: "/api/cronJob", mustNotMatchRoute: "/api/cron", reason: "camelCase suffix" },
  { path: "/visiting", mustNotMatchRoute: "/visit", reason: "gerund form" },
  { path: "/authentication", mustNotMatchRoute: "/auth", reason: "longer word" },
  { path: "/blogs", mustNotMatchRoute: "/blog", reason: "plural" },
  { path: "/quick-start", mustNotMatchRoute: "/quick", reason: "hyphenated" },
];

for (const { path, mustNotMatchRoute, reason } of SAFE_PREFIX_CASES) {
  assert(
    !matchesRoute(path, mustNotMatchRoute),
    `[PREFIX SAFETY] "${path}" must NOT match "${mustNotMatchRoute}" (${reason})`,
  );
}

// =============================================================================
// 9. Route array completeness — no overlaps or gaps
// =============================================================================

section("Route array integrity checks");

// Curator routes must all be sub-paths of admin routes
for (const curatorRoute of CURATOR_ROUTES) {
  const isSubpath = ADMIN_ROUTES.some((adminRoute) =>
    curatorRoute === adminRoute || curatorRoute.startsWith(adminRoute + "/"),
  );
  assert(
    isSubpath,
    `Curator route "${curatorRoute}" is a sub-path of an admin route (ordering safety)`,
  );
}

// No route should appear in multiple lists
const allRoutes = [
  ...PROTECTED_ROUTES,
  ...CURATOR_ROUTES,
  ...ADMIN_ROUTES,
  ...SUPER_ADMIN_ROUTES,
  ...PUBLIC_PREFIX_ROUTES,
  ...PUBLIC_EXACT_ROUTES,
];
const dupes = allRoutes.filter((r, i) => allRoutes.indexOf(r) !== i);
assert(dupes.length === 0, `No duplicate routes across arrays (found: ${dupes.join(", ") || "none"})`);

// ROLE_RANK should have strictly increasing values
const roles = Object.entries(ROLE_RANK).sort(([, a], [, b]) => a - b);
for (let i = 1; i < roles.length; i++) {
  assert(
    roles[i][1] > roles[i - 1][1],
    `Role "${roles[i][0]}" (${roles[i][1]}) has higher rank than "${roles[i - 1][0]}" (${roles[i - 1][1]})`,
  );
}

// =============================================================================
// 10. Full route matrix — every route type with every role
// =============================================================================

section("Full classification matrix");

interface RouteTest {
  pathname: string;
  expected: string;
  description: string;
}

const FULL_MATRIX: RouteTest[] = [
  // Public
  { pathname: "/", expected: "public", description: "root" },
  { pathname: "/auth", expected: "public", description: "auth base" },
  { pathname: "/auth/login", expected: "public", description: "login page" },
  { pathname: "/auth/register", expected: "public", description: "register page" },
  { pathname: "/api/auth/session", expected: "public", description: "auth API" },
  { pathname: "/visit/m1/t1", expected: "public", description: "tour page" },
  { pathname: "/quick", expected: "public", description: "quick start" },
  { pathname: "/api/session", expected: "public", description: "session API" },
  { pathname: "/api/tour/abc", expected: "public", description: "tour API" },
  { pathname: "/api/museum/xyz", expected: "public", description: "museum API" },
  { pathname: "/api/webhooks/stripe", expected: "public", description: "webhook" },
  { pathname: "/museums/louvre", expected: "public", description: "museum page" },
  { pathname: "/blog/post", expected: "public", description: "blog post" },

  // Super admin
  { pathname: "/api/cron", expected: "super_admin", description: "cron base" },
  { pathname: "/api/cron/daily-cleanup", expected: "super_admin", description: "cron job" },

  // Curator (sub-path of admin)
  { pathname: "/api/admin/jobs", expected: "curator", description: "curator jobs" },
  { pathname: "/api/admin/jobs/enqueue", expected: "curator", description: "curator jobs action" },
  { pathname: "/api/admin/onboarding", expected: "curator", description: "curator onboarding" },

  // Admin
  { pathname: "/admin", expected: "admin", description: "admin panel" },
  { pathname: "/admin/dashboard", expected: "admin", description: "admin dashboard" },
  { pathname: "/api/admin", expected: "admin", description: "admin API" },
  { pathname: "/api/admin/settings", expected: "admin", description: "admin settings API" },

  // Protected
  { pathname: "/settings", expected: "protected", description: "user settings" },
  { pathname: "/settings/billing", expected: "protected", description: "billing settings" },
  { pathname: "/profile", expected: "protected", description: "user profile" },
  { pathname: "/profile/edit", expected: "protected", description: "edit profile" },

  // Default (no special protection)
  { pathname: "/about", expected: "default", description: "about page" },
  { pathname: "/pricing", expected: "default", description: "pricing page" },
  { pathname: "/api/some-other-thing", expected: "default", description: "unknown API" },
];

for (const { pathname, expected, description } of FULL_MATRIX) {
  assertEq(classifyRoute(pathname), expected, `[MATRIX] ${pathname} (${description}) → ${expected}`);
}

// =============================================================================
// RESULTS
// =============================================================================

console.log(`\n${"=".repeat(70)}`);
console.log(`  MIDDLEWARE AUTH TEST RESULTS: ${passCount} passed, ${failCount} failed`);
console.log(`${"=".repeat(70)}`);

if (failCount > 0) {
  console.error(`\n\x1b[31mFAILURES:\x1b[0m`);
  for (const f of failures) {
    console.error(`  - ${f}`);
  }
  process.exit(1);
}

console.log(`\n\x1b[32mAll middleware auth tests passed.\x1b[0m`);
process.exit(0);

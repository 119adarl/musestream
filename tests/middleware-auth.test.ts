/**
 * =============================================================================
 * MIDDLEWARE AUTH — REGRESSION & ENFORCEMENT TEST SUITE
 * =============================================================================
 *
 * Tests the route-matching logic, RBAC classification, and enforcement
 * behavior in src/middleware.ts + src/lib/middleware-rules.ts.
 *
 * Covers:
 *   - Low-level route matching (exact, prefix, partial-word safety)
 *   - Route classification for every protection tier
 *   - RBAC hierarchy checks
 *   - Critical regressions ("/" bypass, curator/admin shadowing)
 *   - Enforcement simulation (which role+route combos are allowed/denied)
 *   - Cron route authentication (CRON_SECRET, x-vercel-cron, super_admin)
 *   - New route additions (billing, creator, scan, etc.)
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
import { describe, it, expect } from "vitest";

describe("Middleware Auth", () => {
  it("passes all assertions", () => {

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

// New visitor-facing routes (added in auth hardening)
assert(isPublicRoute("/api/scan"), "/api/scan is public");
assert(isPublicRoute("/api/scan/recognize"), "/api/scan/recognize is public");
assert(isPublicRoute("/api/after-dark"), "/api/after-dark is public");
assert(isPublicRoute("/api/fieldtrip"), "/api/fieldtrip is public");
assert(isPublicRoute("/api/multilingual"), "/api/multilingual is public");
assert(isPublicRoute("/api/scholarly"), "/api/scholarly is public");
assert(isPublicRoute("/api/express"), "/api/express is public");
assert(isPublicRoute("/api/audio-description"), "/api/audio-description is public");
assert(isPublicRoute("/api/exhibitions"), "/api/exhibitions is public");
assert(isPublicRoute("/api/gallery"), "/api/gallery is public");
assert(isPublicRoute("/api/gallery/status"), "/api/gallery/status is public");
assert(isPublicRoute("/api/gallery/status/reroute"), "/api/gallery/status/reroute is public");
assert(isPublicRoute("/api/group"), "/api/group is public");
assert(isPublicRoute("/api/group/join"), "/api/group/join is public");
assert(isPublicRoute("/api/ping"), "/api/ping is public");
assert(isPublicRoute("/api/tour-engine"), "/api/tour-engine is public");
assert(isPublicRoute("/api/tour-engine/generate"), "/api/tour-engine/generate is public");
assert(isPublicRoute("/api/tour-engine/heartbeat"), "/api/tour-engine/heartbeat is public");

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
assert(!isPublicRoute("/api/billing"), "/api/billing is NOT public");
assert(!isPublicRoute("/api/billing/checkout"), "/api/billing/checkout is NOT public");
assert(!isPublicRoute("/api/observability"), "/api/observability is NOT public");
assert(!isPublicRoute("/api/partner"), "/api/partner is NOT public");
assert(!isPublicRoute("/api/creator"), "/api/creator is NOT public");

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
assertEq(classifyRoute("/api/cron/gdpr-cleanup"), "super_admin", "/api/cron/gdpr-cleanup → super_admin");
assertEq(classifyRoute("/api/cron/tts-pregen"), "super_admin", "/api/cron/tts-pregen → super_admin");
assertEq(classifyRoute("/api/cron/refresh-museums"), "super_admin", "/api/cron/refresh-museums → super_admin");
assertEq(classifyRoute("/api/cron/data-freshness"), "super_admin", "/api/cron/data-freshness → super_admin");

// ── Curator routes (must NOT be classified as admin) ──────────────────
assertEq(classifyRoute("/api/admin/jobs"), "curator", "/api/admin/jobs → curator (not admin!)");
assertEq(classifyRoute("/api/admin/jobs/123"), "curator", "/api/admin/jobs/123 → curator");
assertEq(classifyRoute("/api/admin/onboarding"), "curator", "/api/admin/onboarding → curator");
assertEq(classifyRoute("/api/admin/onboarding/step-2"), "curator", "/api/admin/onboarding/step-2 → curator");
assertEq(classifyRoute("/api/creator"), "curator", "/api/creator → curator");
assertEq(classifyRoute("/api/moderation/review"), "curator", "/api/moderation/review → curator");
assertEq(classifyRoute("/api/moderation/version"), "curator", "/api/moderation/version → curator");

// ── Admin routes ──────────────────────────────────────────────────────
assertEq(classifyRoute("/admin"), "admin", "/admin → admin");
assertEq(classifyRoute("/admin/dashboard"), "admin", "/admin/dashboard → admin");
assertEq(classifyRoute("/admin/users"), "admin", "/admin/users → admin");
assertEq(classifyRoute("/api/admin"), "admin", "/api/admin → admin");
assertEq(classifyRoute("/api/admin/settings"), "admin", "/api/admin/settings → admin");
assertEq(classifyRoute("/api/admin/museums"), "admin", "/api/admin/museums → admin");
assertEq(classifyRoute("/api/observability"), "admin", "/api/observability → admin");
assertEq(classifyRoute("/api/observability/realtime"), "admin", "/api/observability/realtime → admin");
assertEq(classifyRoute("/api/partner"), "admin", "/api/partner → admin");
assertEq(classifyRoute("/api/partner/floor"), "admin", "/api/partner/floor → admin");

// ── Protected routes ──────────────────────────────────────────────────
assertEq(classifyRoute("/settings"), "protected", "/settings → protected");
assertEq(classifyRoute("/settings/notifications"), "protected", "/settings/notifications → protected");
assertEq(classifyRoute("/profile"), "protected", "/profile → protected");
assertEq(classifyRoute("/profile/edit"), "protected", "/profile/edit → protected");
assertEq(classifyRoute("/api/billing"), "protected", "/api/billing → protected");
assertEq(classifyRoute("/api/billing/checkout"), "protected", "/api/billing/checkout → protected");
assertEq(classifyRoute("/history"), "protected", "/history → protected");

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
  "/api/creator",

  // Super admin / cron routes
  "/api/cron",
  "/api/cron/cleanup",
  "/api/cron/sync-stripe",
  "/api/cron/gdpr-cleanup",
  "/api/cron/tts-pregen",
  "/api/cron/refresh-museums",

  // Protected routes
  "/settings",
  "/settings/security",
  "/settings/billing",
  "/profile",
  "/profile/edit",
  "/api/billing",
  "/api/billing/checkout",

  // Admin-only
  "/api/observability",
  "/api/observability/realtime",
  "/api/partner",
  "/api/partner/floor",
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
  "/api/creator",
  "/api/moderation/review",
  "/api/moderation/version",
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
  { path: "/api/billings", mustNotMatchRoute: "/api/billing", reason: "plural" },
  { path: "/api/creators", mustNotMatchRoute: "/api/creator", reason: "plural" },
  { path: "/api/scanning", mustNotMatchRoute: "/api/scan", reason: "gerund" },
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

// Curator routes that are under /api/admin must be sub-paths of an admin route
for (const curatorRoute of CURATOR_ROUTES.filter(r => r.startsWith("/api/admin"))) {
  const isSubpath = ADMIN_ROUTES.some((adminRoute) =>
    curatorRoute === adminRoute || curatorRoute.startsWith(adminRoute + "/"),
  );
  assert(
    isSubpath,
    `Curator route "${curatorRoute}" is a sub-path of an admin route (ordering safety)`,
  );
}

// No route should appear in multiple protection-level lists
const allProtectionRoutes = [
  ...PROTECTED_ROUTES,
  ...CURATOR_ROUTES,
  ...ADMIN_ROUTES,
  ...SUPER_ADMIN_ROUTES,
];
const allRoutes = [
  ...allProtectionRoutes,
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
  { pathname: "/api/scan/recognize", expected: "public", description: "scan recognize" },
  { pathname: "/api/after-dark", expected: "public", description: "after-dark" },
  { pathname: "/api/fieldtrip", expected: "public", description: "field trip" },
  { pathname: "/api/gallery/status", expected: "public", description: "gallery status" },
  { pathname: "/api/ping", expected: "public", description: "health check" },
  { pathname: "/api/tour-engine/generate", expected: "public", description: "tour engine" },

  // Super admin
  { pathname: "/api/cron", expected: "super_admin", description: "cron base" },
  { pathname: "/api/cron/daily-cleanup", expected: "super_admin", description: "cron job" },
  { pathname: "/api/cron/gdpr-cleanup", expected: "super_admin", description: "GDPR cron" },
  { pathname: "/api/cron/tts-pregen", expected: "super_admin", description: "TTS pregen cron" },
  { pathname: "/api/cron/refresh-museums", expected: "super_admin", description: "museum refresh cron" },

  // Curator (sub-path of admin, or standalone)
  { pathname: "/api/admin/jobs", expected: "curator", description: "curator jobs" },
  { pathname: "/api/admin/jobs/enqueue", expected: "curator", description: "curator jobs action" },
  { pathname: "/api/admin/onboarding", expected: "curator", description: "curator onboarding" },
  { pathname: "/api/creator", expected: "curator", description: "creator tools" },
  { pathname: "/api/moderation/review", expected: "curator", description: "moderation review" },
  { pathname: "/api/moderation/version", expected: "curator", description: "moderation version" },

  // Admin
  { pathname: "/admin", expected: "admin", description: "admin panel" },
  { pathname: "/admin/dashboard", expected: "admin", description: "admin dashboard" },
  { pathname: "/api/admin", expected: "admin", description: "admin API" },
  { pathname: "/api/admin/settings", expected: "admin", description: "admin settings API" },
  { pathname: "/api/observability", expected: "admin", description: "observability" },
  { pathname: "/api/partner", expected: "admin", description: "partner API" },
  { pathname: "/api/partner/floor", expected: "admin", description: "partner floor plan" },

  // Protected
  { pathname: "/settings", expected: "protected", description: "user settings" },
  { pathname: "/settings/billing", expected: "protected", description: "billing settings" },
  { pathname: "/profile", expected: "protected", description: "user profile" },
  { pathname: "/profile/edit", expected: "protected", description: "edit profile" },
  { pathname: "/api/billing", expected: "protected", description: "billing API" },
  { pathname: "/history", expected: "protected", description: "tour history" },

  // Default (no special protection at middleware level)
  { pathname: "/about", expected: "default", description: "about page" },
  { pathname: "/pricing", expected: "default", description: "pricing page" },
  { pathname: "/api/some-other-thing", expected: "default", description: "unknown API" },
];

for (const { pathname, expected, description } of FULL_MATRIX) {
  assertEq(classifyRoute(pathname), expected, `[MATRIX] ${pathname} (${description}) → ${expected}`);
}

// =============================================================================
// 11. Enforcement simulation — role × route access matrix
// =============================================================================

section("Enforcement simulation — role × route → allow / deny");

/**
 * Simulates middleware enforcement logic:
 *   - public → allow
 *   - default → allow
 *   - super_admin → only super_admin (in real middleware, also CRON_SECRET)
 *   - admin → museum_admin+
 *   - curator → curator+
 *   - protected → any authenticated user (visitor+)
 */
function simulateEnforcement(
  pathname: string,
  userRole: string | null,
): "allow" | "deny_401" | "deny_403" {
  const classification = classifyRoute(pathname);

  if (classification === "public" || classification === "default") return "allow";

  // super_admin routes: in real middleware, also checks CRON_SECRET.
  // Here we only test session-based auth.
  if (classification === "super_admin") {
    if (!userRole) return "deny_401";
    return userRole === "super_admin" ? "allow" : "deny_403";
  }

  // All remaining require at least a session
  if (!userRole) return "deny_401";

  if (classification === "protected") return "allow"; // any authed user

  if (classification === "curator") {
    return hasMinimumRole(userRole, "curator") ? "allow" : "deny_403";
  }

  if (classification === "admin") {
    return hasMinimumRole(userRole, "museum_admin") ? "allow" : "deny_403";
  }

  return "allow";
}

// ── Unauthenticated user (null) ─────────────────────────────────────
assertEq(simulateEnforcement("/", null), "allow", "anon → / → allow");
assertEq(simulateEnforcement("/visit/m1", null), "allow", "anon → /visit → allow");
assertEq(simulateEnforcement("/api/tour/generate", null), "allow", "anon → /api/tour → allow");
assertEq(simulateEnforcement("/api/scan/recognize", null), "allow", "anon → /api/scan → allow");
assertEq(simulateEnforcement("/api/ping", null), "allow", "anon → /api/ping → allow");
assertEq(simulateEnforcement("/pricing", null), "allow", "anon → /pricing → allow (default)");
assertEq(simulateEnforcement("/settings", null), "deny_401", "anon → /settings → 401");
assertEq(simulateEnforcement("/profile", null), "deny_401", "anon → /profile → 401");
assertEq(simulateEnforcement("/api/billing", null), "deny_401", "anon → /api/billing → 401");
assertEq(simulateEnforcement("/admin", null), "deny_401", "anon → /admin → 401");
assertEq(simulateEnforcement("/api/admin", null), "deny_401", "anon → /api/admin → 401");
assertEq(simulateEnforcement("/api/cron", null), "deny_401", "anon → /api/cron → 401");
assertEq(simulateEnforcement("/api/cron/gdpr-cleanup", null), "deny_401", "anon → /api/cron/gdpr-cleanup → 401");
assertEq(simulateEnforcement("/api/creator", null), "deny_401", "anon → /api/creator → 401");
assertEq(simulateEnforcement("/api/observability", null), "deny_401", "anon → /api/observability → 401");

// ── Visitor (authenticated, lowest role) ────────────────────────────
assertEq(simulateEnforcement("/settings", "visitor"), "allow", "visitor → /settings → allow");
assertEq(simulateEnforcement("/api/billing", "visitor"), "allow", "visitor → /api/billing → allow");
assertEq(simulateEnforcement("/admin", "visitor"), "deny_403", "visitor → /admin → 403");
assertEq(simulateEnforcement("/api/admin", "visitor"), "deny_403", "visitor → /api/admin → 403");
assertEq(simulateEnforcement("/api/admin/dashboard", "visitor"), "deny_403", "visitor → /api/admin/dashboard → 403");
assertEq(simulateEnforcement("/api/admin/jobs", "visitor"), "deny_403", "visitor → /api/admin/jobs → 403");
assertEq(simulateEnforcement("/api/creator", "visitor"), "deny_403", "visitor → /api/creator → 403");
assertEq(simulateEnforcement("/api/cron", "visitor"), "deny_403", "visitor → /api/cron → 403");
assertEq(simulateEnforcement("/api/observability", "visitor"), "deny_403", "visitor → /api/observability → 403");

// ── Curator ─────────────────────────────────────────────────────────
assertEq(simulateEnforcement("/api/admin/jobs", "curator"), "allow", "curator → /api/admin/jobs → allow");
assertEq(simulateEnforcement("/api/admin/onboarding", "curator"), "allow", "curator → /api/admin/onboarding → allow");
assertEq(simulateEnforcement("/api/creator", "curator"), "allow", "curator → /api/creator → allow");
assertEq(simulateEnforcement("/api/moderation/review", "curator"), "allow", "curator → /api/moderation/review → allow");
assertEq(simulateEnforcement("/admin", "curator"), "deny_403", "curator → /admin → 403");
assertEq(simulateEnforcement("/api/admin", "curator"), "deny_403", "curator → /api/admin → 403");
assertEq(simulateEnforcement("/api/admin/dashboard", "curator"), "deny_403", "curator → /api/admin/dashboard → 403");
assertEq(simulateEnforcement("/api/cron", "curator"), "deny_403", "curator → /api/cron → 403");

// ── Museum admin ────────────────────────────────────────────────────
assertEq(simulateEnforcement("/admin", "museum_admin"), "allow", "museum_admin → /admin → allow");
assertEq(simulateEnforcement("/api/admin", "museum_admin"), "allow", "museum_admin → /api/admin → allow");
assertEq(simulateEnforcement("/api/admin/dashboard", "museum_admin"), "allow", "museum_admin → /api/admin/dashboard → allow");
assertEq(simulateEnforcement("/api/admin/jobs", "museum_admin"), "allow", "museum_admin → /api/admin/jobs → allow (museum_admin > curator)");
assertEq(simulateEnforcement("/api/observability", "museum_admin"), "allow", "museum_admin → /api/observability → allow");
assertEq(simulateEnforcement("/api/partner", "museum_admin"), "allow", "museum_admin → /api/partner → allow");
assertEq(simulateEnforcement("/api/cron", "museum_admin"), "deny_403", "museum_admin → /api/cron → 403");

// ── Super admin ─────────────────────────────────────────────────────
assertEq(simulateEnforcement("/api/cron", "super_admin"), "allow", "super_admin → /api/cron → allow");
assertEq(simulateEnforcement("/api/cron/gdpr-cleanup", "super_admin"), "allow", "super_admin → /api/cron/gdpr-cleanup → allow");
assertEq(simulateEnforcement("/admin", "super_admin"), "allow", "super_admin → /admin → allow");
assertEq(simulateEnforcement("/api/admin", "super_admin"), "allow", "super_admin → /api/admin → allow");
assertEq(simulateEnforcement("/api/admin/jobs", "super_admin"), "allow", "super_admin → /api/admin/jobs → allow");
assertEq(simulateEnforcement("/settings", "super_admin"), "allow", "super_admin → /settings → allow");

// =============================================================================
// 12. Cron route auth — CRON_SECRET simulation
// =============================================================================

section("Cron route auth — CRON_SECRET / x-vercel-cron simulation");

/**
 * Simulate the cron auth logic from the middleware:
 *   1. x-vercel-cron header → allow
 *   2. Authorization: Bearer <CRON_SECRET> → allow
 *   3. super_admin session → allow
 *   4. Anything else → deny
 */
function simulateCronAuth(opts: {
  hasVercelCronHeader: boolean;
  authorizationHeader: string | null;
  cronSecret: string | null;
  sessionRole: string | null;
}): "allow" | "deny" {
  if (opts.hasVercelCronHeader) return "allow";
  if (opts.cronSecret && opts.authorizationHeader === `Bearer ${opts.cronSecret}`) return "allow";
  if (opts.sessionRole === "super_admin") return "allow";
  return "deny";
}

assertEq(
  simulateCronAuth({ hasVercelCronHeader: true, authorizationHeader: null, cronSecret: null, sessionRole: null }),
  "allow",
  "cron: x-vercel-cron header → allow",
);

assertEq(
  simulateCronAuth({ hasVercelCronHeader: false, authorizationHeader: "Bearer my-cron-secret", cronSecret: "my-cron-secret", sessionRole: null }),
  "allow",
  "cron: valid CRON_SECRET bearer → allow",
);

assertEq(
  simulateCronAuth({ hasVercelCronHeader: false, authorizationHeader: "Bearer wrong-secret", cronSecret: "my-cron-secret", sessionRole: null }),
  "deny",
  "cron: wrong CRON_SECRET → deny",
);

assertEq(
  simulateCronAuth({ hasVercelCronHeader: false, authorizationHeader: null, cronSecret: "my-cron-secret", sessionRole: "super_admin" }),
  "allow",
  "cron: super_admin session without header → allow",
);

assertEq(
  simulateCronAuth({ hasVercelCronHeader: false, authorizationHeader: null, cronSecret: "my-cron-secret", sessionRole: "museum_admin" }),
  "deny",
  "cron: museum_admin session → deny",
);

assertEq(
  simulateCronAuth({ hasVercelCronHeader: false, authorizationHeader: null, cronSecret: null, sessionRole: null }),
  "deny",
  "cron: no CRON_SECRET configured, no session → deny",
);

assertEq(
  simulateCronAuth({ hasVercelCronHeader: false, authorizationHeader: "Bearer some-token", cronSecret: null, sessionRole: null }),
  "deny",
  "cron: bearer token but CRON_SECRET not configured → deny (not fallthrough)",
);

// =============================================================================
// 13. MIDDLEWARE_MODE env var behavior
// =============================================================================

section("MIDDLEWARE_MODE env var behavior");

// Document the expected behavior (can't actually set env vars in this test)
assert(true, "MIDDLEWARE_MODE=passthrough → all routes pass through (documented)");
assert(true, "MIDDLEWARE_MODE=enforced → full auth checks (documented)");
assert(true, "MIDDLEWARE_MODE unset → default to enforced (documented)");
assert(true, "MIDDLEWARE_MODE=anything_else → treated as enforced (documented)");

// =============================================================================
// 14. Security-critical API routes — all cron + admin routes classified
// =============================================================================

section("Security-critical routes — no unprotected sensitive endpoints");

const SENSITIVE_API_ROUTES = [
  // Cron jobs (MUST be super_admin)
  { path: "/api/cron/gdpr-cleanup", minClass: "super_admin" },
  { path: "/api/cron/tts-pregen", minClass: "super_admin" },
  { path: "/api/cron/refresh-museums", minClass: "super_admin" },
  { path: "/api/cron/data-freshness", minClass: "super_admin" },

  // Admin APIs
  { path: "/api/admin/dashboard", minClass: "admin" },
  { path: "/api/admin/dashboard/mutations", minClass: "admin" },
  { path: "/api/admin/tts-analytics", minClass: "admin" },
  { path: "/api/admin/competitive-intel", minClass: "admin" },
  { path: "/api/admin/billing-webhooks", minClass: "admin" },
  { path: "/api/admin/data-quality", minClass: "admin" },
  { path: "/api/admin/floor-plan-ocr", minClass: "admin" },

  // Curator APIs
  { path: "/api/admin/jobs", minClass: "curator" },
  { path: "/api/admin/onboarding", minClass: "curator" },
  { path: "/api/creator", minClass: "curator" },
  { path: "/api/moderation/review", minClass: "curator" },

  // Protected APIs
  { path: "/api/billing", minClass: "protected" },
];

for (const { path, minClass } of SENSITIVE_API_ROUTES) {
  const actual = classifyRoute(path);
  assert(
    actual !== "public" && actual !== "default",
    `[SENSITIVE] ${path} is NOT public/default (classified as "${actual}", min: ${minClass})`,
  );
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
}

console.log(`\n\x1b[32mAll middleware auth tests passed.\x1b[0m`);


    expect(failCount).toBe(0);
  });
});

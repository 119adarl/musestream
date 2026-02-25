/**
 * =============================================================================
 * SECURITY HEADERS — REGRESSION TEST SUITE
 * =============================================================================
 *
 * Tests the security header configuration in src/lib/security-headers.ts.
 *
 * Coverage:
 *   Section 1:  CSP directives (strict, no unsafe-eval, required sources)
 *   Section 2:  Permissions-Policy per route (camera blocked/allowed)
 *   Section 3:  Common security headers (X-Frame-Options, etc.)
 *   Section 4:  Cache headers per route
 *   Section 5:  Camera UX regression (scan/mic/geolocation not broken)
 *   Section 6:  Negative tests (dangerous patterns absent)
 *   Section 7:  Parser helpers
 *
 * Run: tsx tests/security-headers.test.ts
 * =============================================================================
 */

import {
  buildCSPValue,
  buildHeaderRules,
  parseCSP,
  parsePermissionsPolicy,
  resolveHeaders,
  findMatchingRules,
  PERMISSIONS_POLICY_DEFAULT,
  PERMISSIONS_POLICY_CAMERA,
  COMMON_SECURITY_HEADERS,
  CAMERA_ROUTES,
} from "../src/lib/security-headers";
import { describe, it, expect } from "vitest";

describe("Security Headers", () => {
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
// SETUP
// =============================================================================

const rules = buildHeaderRules();
const cspValue = buildCSPValue();
const csp = parseCSP(cspValue);
const defaultPerms = parsePermissionsPolicy(PERMISSIONS_POLICY_DEFAULT);
const cameraPerms = parsePermissionsPolicy(PERMISSIONS_POLICY_CAMERA);

// =============================================================================
// 1. CSP DIRECTIVES
// =============================================================================

section("CSP — required directives present");
{
  const requiredDirectives = [
    "default-src",
    "script-src",
    "style-src",
    "img-src",
    "font-src",
    "connect-src",
    "media-src",
    "worker-src",
    "frame-src",
    "form-action",
    "frame-ancestors",
    "base-uri",
    "object-src",
  ];

  for (const dir of requiredDirectives) {
    assert(dir in csp, `CSP has ${dir} directive`);
  }
}

section("CSP — strict security defaults");
{
  // default-src must be 'self'
  assert(csp["default-src"]?.includes("'self'") === true, "default-src includes 'self'");

  // No unsafe-eval anywhere
  assert(!cspValue.includes("unsafe-eval"), "CSP has NO 'unsafe-eval'");

  // script-src has strict-dynamic
  assert(csp["script-src"]?.includes("'strict-dynamic'") === true, "script-src has 'strict-dynamic'");

  // script-src has self
  assert(csp["script-src"]?.includes("'self'") === true, "script-src has 'self'");

  // object-src is 'none' (blocks Flash, Java applets)
  assertEq(csp["object-src"], "'none'", "object-src is 'none'");

  // frame-src is 'none'
  assertEq(csp["frame-src"], "'none'", "frame-src is 'none'");

  // frame-ancestors is 'none' (prevents embedding)
  assertEq(csp["frame-ancestors"], "'none'", "frame-ancestors is 'none'");

  // base-uri is 'self' (prevents base-tag hijacking)
  assertEq(csp["base-uri"], "'self'", "base-uri is 'self'");

  // form-action is 'self'
  assertEq(csp["form-action"], "'self'", "form-action is 'self'");

  // upgrade-insecure-requests is present
  assert("upgrade-insecure-requests" in csp, "upgrade-insecure-requests is set");
}

section("CSP — allowed external sources");
{
  // img-src allows required CDNs
  assert(csp["img-src"]?.includes("images.unsplash.com") === true, "img-src allows Unsplash");
  assert(csp["img-src"]?.includes("upload.wikimedia.org") === true, "img-src allows Wikimedia uploads");
  assert(csp["img-src"]?.includes("data:") === true, "img-src allows data: URIs");
  assert(csp["img-src"]?.includes("blob:") === true, "img-src allows blob: URIs");

  // font-src allows Google Fonts
  assert(csp["font-src"]?.includes("fonts.gstatic.com") === true, "font-src allows Google Fonts");

  // style-src allows Google Fonts CSS
  assert(csp["style-src"]?.includes("fonts.googleapis.com") === true, "style-src allows Google Fonts API");

  // connect-src allows Sentry
  assert(csp["connect-src"]?.includes("sentry.io") === true, "connect-src allows Sentry");

  // connect-src allows PostHog
  assert(csp["connect-src"]?.includes("posthog.com") === true, "connect-src allows PostHog");

  // connect-src allows Stripe
  assert(csp["connect-src"]?.includes("stripe.com") === true, "connect-src allows Stripe");

  // media-src allows blob: (TTS audio)
  assert(csp["media-src"]?.includes("blob:") === true, "media-src allows blob: for TTS");

  // worker-src allows blob: (service worker)
  assert(csp["worker-src"]?.includes("blob:") === true, "worker-src allows blob:");
}

// =============================================================================
// 2. PERMISSIONS-POLICY — ROUTE-SPECIFIC
// =============================================================================

section("Permissions-Policy — default (no camera)");
{
  assertEq(defaultPerms["camera"], "()", "default: camera is blocked");
  assertEq(defaultPerms["microphone"], "(self)", "default: microphone allowed on self");
  assertEq(defaultPerms["geolocation"], "(self)", "default: geolocation allowed on self");
  assertEq(defaultPerms["interest-cohort"], "()", "default: FLoC blocked");
  assertEq(defaultPerms["browsing-topics"], "()", "default: Topics API blocked");
  assertEq(defaultPerms["accelerometer"], "(self)", "default: accelerometer for AR");
  assertEq(defaultPerms["gyroscope"], "(self)", "default: gyroscope for AR");
  assertEq(defaultPerms["magnetometer"], "(self)", "default: magnetometer for compass");
}

section("Permissions-Policy — camera routes");
{
  assertEq(cameraPerms["camera"], "(self)", "camera routes: camera allowed on self");
  assertEq(cameraPerms["microphone"], "(self)", "camera routes: microphone allowed on self");
  assertEq(cameraPerms["geolocation"], "(self)", "camera routes: geolocation allowed on self");
}

section("Permissions-Policy — resolved per route");
{
  // Routes that should NOT have camera
  const noCameraRoutes = [
    "/",
    "/auth/login",
    "/admin/dashboard",
    "/blog/my-post",
    "/museums/louvre",
    "/settings",
    "/profile",
    "/api/tour/generate",
  ];

  for (const path of noCameraRoutes) {
    const headers = resolveHeaders(path, rules);
    const perms = parsePermissionsPolicy(headers["Permissions-Policy"] || "");
    assertEq(perms["camera"], "()", `${path}: camera is blocked`);
  }

  // Routes that SHOULD have camera
  const cameraRoutes = [
    "/visit/museum-123",
    "/visit/m1/tour/t1",
    "/quick/abc",
    "/start/new",
    "/start/museum-456",
  ];

  for (const path of cameraRoutes) {
    const headers = resolveHeaders(path, rules);
    const perms = parsePermissionsPolicy(headers["Permissions-Policy"] || "");
    assertEq(perms["camera"], "(self)", `${path}: camera is allowed`);
  }
}

// =============================================================================
// 3. COMMON SECURITY HEADERS
// =============================================================================

section("Common security headers on all routes");
{
  const testPaths = ["/", "/visit/abc", "/admin/dashboard", "/blog/post"];

  for (const path of testPaths) {
    const headers = resolveHeaders(path, rules);

    assert(headers["X-Frame-Options"] === "DENY", `${path}: X-Frame-Options is DENY`);
    assert(headers["X-Content-Type-Options"] === "nosniff", `${path}: X-Content-Type-Options is nosniff`);
    assert(
      headers["Referrer-Policy"] === "strict-origin-when-cross-origin",
      `${path}: Referrer-Policy is strict-origin-when-cross-origin`,
    );
    assert(headers["X-DNS-Prefetch-Control"] === "on", `${path}: X-DNS-Prefetch-Control is on`);
    assert(
      headers["Content-Security-Policy"]?.includes("default-src") === true,
      `${path}: CSP header is present`,
    );
  }
}

// =============================================================================
// 4. CACHE HEADERS
// =============================================================================

section("Cache headers per route");
{
  // API routes: no-store
  const apiHeaders = resolveHeaders("/api/tour/generate", rules);
  assertEq(apiHeaders["Cache-Control"], "no-store, max-age=0", "API routes: no-store");

  // Static assets: immutable
  const staticHeaders = resolveHeaders("/_next/static/chunks/app.js", rules);
  assertEq(
    staticHeaders["Cache-Control"],
    "public, max-age=31536000, immutable",
    "Static assets: immutable",
  );

  // Font files: immutable
  const fontHeaders = resolveHeaders("/fonts/dm-sans.woff2", rules);
  assertEq(fontHeaders["Cache-Control"], "public, max-age=31536000, immutable", "Fonts: immutable");

  // Museum pages: SWR
  const museumHeaders = resolveHeaders("/museums/louvre", rules);
  assert(
    museumHeaders["Cache-Control"]?.includes("s-maxage=3600") === true,
    "Museum pages: s-maxage=3600",
  );

  // Blog pages: SWR
  const blogHeaders = resolveHeaders("/blog/my-post", rules);
  assert(
    blogHeaders["Cache-Control"]?.includes("s-maxage=14400") === true,
    "Blog pages: s-maxage=14400",
  );
}

// =============================================================================
// 5. CAMERA / MIC / GEOLOCATION UX REGRESSION
// =============================================================================

section("UX regression — scan/mic/geo not broken");
{
  // /visit/* routes need camera for ScanSheet (label + QR scan)
  const visitHeaders = resolveHeaders("/visit/museum-123/tour-456", rules);
  const visitPerms = parsePermissionsPolicy(visitHeaders["Permissions-Policy"] || "");
  assertEq(visitPerms["camera"], "(self)", "[REGRESSION] /visit: camera=(self) for ScanSheet");
  assertEq(visitPerms["microphone"], "(self)", "[REGRESSION] /visit: microphone=(self) for voice Q&A");
  assertEq(visitPerms["geolocation"], "(self)", "[REGRESSION] /visit: geolocation=(self) for location");

  // /quick/* routes need camera for quick scan
  const quickHeaders = resolveHeaders("/quick/museum-abc", rules);
  const quickPerms = parsePermissionsPolicy(quickHeaders["Permissions-Policy"] || "");
  assertEq(quickPerms["camera"], "(self)", "[REGRESSION] /quick: camera=(self)");

  // /start/* routes need camera for AR navigation
  const startHeaders = resolveHeaders("/start/new-tour", rules);
  const startPerms = parsePermissionsPolicy(startHeaders["Permissions-Policy"] || "");
  assertEq(startPerms["camera"], "(self)", "[REGRESSION] /start: camera=(self) for AR");
  assertEq(startPerms["accelerometer"], "(self)", "[REGRESSION] /start: accelerometer for AR compass");
  assertEq(startPerms["gyroscope"], "(self)", "[REGRESSION] /start: gyroscope for AR");

  // CSP media-src allows blob: for TTS audio
  assert(csp["media-src"]?.includes("blob:") === true, "[REGRESSION] media-src allows blob: for TTS playback");

  // CSP worker-src allows blob: for service worker
  assert(csp["worker-src"]?.includes("blob:") === true, "[REGRESSION] worker-src allows blob: for SW");

  // CSP connect-src allows 'self' for API calls (/api/scan, /api/tour, etc.)
  assert(csp["connect-src"]?.includes("'self'") === true, "[REGRESSION] connect-src allows 'self' for API");
}

// =============================================================================
// 6. NEGATIVE TESTS — DANGEROUS PATTERNS ABSENT
// =============================================================================

section("Negative — dangerous patterns absent");
{
  // No unsafe-eval in CSP
  assert(!cspValue.includes("unsafe-eval"), "CSP: no unsafe-eval");

  // No wildcard * in script-src (would defeat CSP)
  assert(!csp["script-src"]?.includes(" * "), "CSP: no wildcard in script-src");

  // No data: in script-src (XSS vector)
  assert(!csp["script-src"]?.includes("data:"), "CSP: no data: in script-src");

  // No wildcard * in connect-src
  assert(!csp["connect-src"]?.split(" ").includes("*"), "CSP: no wildcard in connect-src");

  // Camera not allowed on admin routes
  const adminHeaders = resolveHeaders("/admin/dashboard", rules);
  const adminPerms = parsePermissionsPolicy(adminHeaders["Permissions-Policy"] || "");
  assertEq(adminPerms["camera"], "()", "admin: camera is blocked");

  // Camera not allowed on blog
  const blogHeaders = resolveHeaders("/blog/post-1", rules);
  const blogPerms = parsePermissionsPolicy(blogHeaders["Permissions-Policy"] || "");
  assertEq(blogPerms["camera"], "()", "blog: camera is blocked");

  // Camera not allowed on auth routes
  const authHeaders = resolveHeaders("/auth/login", rules);
  const authPerms = parsePermissionsPolicy(authHeaders["Permissions-Policy"] || "");
  assertEq(authPerms["camera"], "()", "auth: camera is blocked");

  // Camera not allowed on root
  const rootHeaders = resolveHeaders("/", rules);
  const rootPerms = parsePermissionsPolicy(rootHeaders["Permissions-Policy"] || "");
  assertEq(rootPerms["camera"], "()", "/: camera is blocked");

  // FLoC / Topics blocked everywhere
  assert(defaultPerms["interest-cohort"] === "()", "FLoC blocked (default)");
  assert(defaultPerms["browsing-topics"] === "()", "Topics API blocked (default)");
  assert(cameraPerms["interest-cohort"] === "()", "FLoC blocked (camera routes)");
  assert(cameraPerms["browsing-topics"] === "()", "Topics API blocked (camera routes)");
}

// =============================================================================
// 7. PARSER HELPERS
// =============================================================================

section("Parser — parseCSP");
{
  const parsed = parseCSP("default-src 'self'; script-src 'self' 'strict-dynamic'; upgrade-insecure-requests");
  assertEq(parsed["default-src"], "'self'", "parseCSP: default-src");
  assertEq(parsed["script-src"], "'self' 'strict-dynamic'", "parseCSP: script-src");
  assert("upgrade-insecure-requests" in parsed, "parseCSP: valueless directive");
}

section("Parser — parsePermissionsPolicy");
{
  const parsed = parsePermissionsPolicy("camera=(self), microphone=(), geolocation=(self)");
  assertEq(parsed["camera"], "(self)", "parsePerms: camera");
  assertEq(parsed["microphone"], "()", "parsePerms: microphone");
  assertEq(parsed["geolocation"], "(self)", "parsePerms: geolocation");
}

section("Parser — findMatchingRules");
{
  const matching = findMatchingRules("/visit/museum-123", rules);
  assert(matching.length >= 2, "findMatchingRules: /visit/museum-123 matches global + camera rule");

  const apiMatching = findMatchingRules("/api/scan", rules);
  assert(apiMatching.some((r) => r.source === "/api/(.*)"), "findMatchingRules: /api/scan matches API rule");

  const rootMatching = findMatchingRules("/", rules);
  assert(rootMatching.some((r) => r.source === "/(.*)"), "findMatchingRules: / matches global rule");
}

// =============================================================================
// 8. HEADER RULE INTEGRITY
// =============================================================================

section("Header rule integrity");
{
  // Global rule must be first (so specific rules override it)
  assertEq(rules[0].source, "/(.*)", "global rule is first");

  // Camera routes must exist
  assert(CAMERA_ROUTES.length >= 3, "at least 3 camera route patterns");
  assert(CAMERA_ROUTES.includes("/visit/:path*"), "/visit/:path* in camera routes");
  assert(CAMERA_ROUTES.includes("/quick/:path*"), "/quick/:path* in camera routes");
  assert(CAMERA_ROUTES.includes("/start/:path*"), "/start/:path* in camera routes");

  // All rules have at least one header
  for (const rule of rules) {
    assert(rule.headers.length > 0, `rule "${rule.source}" has at least one header`);
  }

  // CSP header is in common headers
  assert(
    COMMON_SECURITY_HEADERS.some((h) => h.key === "Content-Security-Policy"),
    "CSP is in common security headers",
  );

  // Permissions-Policy is NOT in common headers (it's route-specific)
  assert(
    !COMMON_SECURITY_HEADERS.some((h) => h.key === "Permissions-Policy"),
    "Permissions-Policy is NOT in common headers (route-specific)",
  );
}

// =============================================================================
// RESULTS
// =============================================================================

console.log(`\n${"=".repeat(70)}`);
console.log(`  SECURITY HEADERS TEST RESULTS: ${passCount} passed, ${failCount} failed`);
console.log(`${"=".repeat(70)}`);

if (failCount > 0) {
  console.error(`\n\x1b[31mFAILURES:\x1b[0m`);
  for (const f of failures) {
    console.error(`  - ${f}`);
  }
}

console.log(`\n\x1b[32mAll security header tests passed.\x1b[0m`);


    expect(failCount).toBe(0);
  });
});

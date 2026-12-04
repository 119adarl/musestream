/**
 * =============================================================================
 * ENDPOINT SECURITY AUDIT — Automated test harness
 * =============================================================================
 *
 * This is a comprehensive security audit that:
 *
 *   1. Discovers ALL API routes in the codebase
 *   2. Classifies their middleware protection level
 *   3. Analyzes handler-level auth guards, rate limits, and patterns
 *   4. Runs 14 security checks across 6 categories
 *   5. Generates a snapshot report (JSON + human-readable)
 *   6. CI-blocks on CRITICAL or HIGH findings
 *
 * Run: npx vitest run tests/security-audit.test.ts
 *
 * For CI gate: npm run security-audit-gate
 *   → Exits non-zero if any CRITICAL/HIGH findings exist
 *
 * =============================================================================
 */

import { join } from "path";
import { writeFileSync, existsSync, readFileSync } from "fs";
import { describe, it, expect } from "vitest";

describe("Security Audit", () => {
  it("passes all assertions", async () => {

// =============================================================================
// MINI TEST FRAMEWORK
// =============================================================================

let passed = 0;
let failed = 0;
let totalAssertions = 0;

function assert(condition: boolean, message: string): void {
  totalAssertions++;
  if (condition) {
    passed++;
  } else {
    failed++;
    console.error(`  ❌ ${message}`);
  }
}

function section(name: string): void {
  const pad = Math.max(0, 60 - name.length);
  console.log(`\n${"─".repeat(4)} ${name} ${"─".repeat(pad)}`);
}

// =============================================================================
// MAIN
// =============================================================================

  console.log("╔══════════════════════════════════════════════════════════╗");
  console.log("║     ENDPOINT SECURITY AUDIT — Automated Test Harness   ║");
  console.log("╚══════════════════════════════════════════════════════════╝");

  const PROJECT_ROOT = join(__dirname, "..");

  // Import modules
  const { buildRouteInventory, summarizeInventory } = await import(
    "../src/lib/security/route-inventory"
  );
  const { auditAll, hasBlockingFindings, ALL_CHECKS } = await import(
    "../src/lib/security/audit-checks"
  );
  const {
    generateSnapshot,
    formatReport,
    diffSnapshots,
    formatDiffReport,
  } = await import("../src/lib/security/audit-report");

  // =========================================================================
  // PHASE 1: ROUTE DISCOVERY
  // =========================================================================

  section("Phase 1: Route Discovery");

  const inventory = buildRouteInventory(PROJECT_ROOT);

  assert(inventory.length > 0, `Discovered ${inventory.length} API routes`);
  assert(inventory.length >= 30, `At least 30 routes found (got: ${inventory.length})`);

  // Every route should have at least one HTTP method
  const routesWithMethods = inventory.filter((r) => r.methods.length > 0);
  // Some route files (like handlers.ts) might not export methods; that's OK if
  // they're helper files. But route.ts files should always have methods.
  const routeFiles = inventory.filter((r) => r.filePath.endsWith("route.ts"));
  const routeFilesWithMethods = routeFiles.filter((r) => r.methods.length > 0);
  assert(
    routeFilesWithMethods.length === routeFiles.length,
    `All ${routeFiles.length} route.ts files export HTTP methods (${routeFilesWithMethods.length} do)`,
  );

  // Log route summary
  const protectionGroups: Record<string, number> = {};
  for (const r of inventory) {
    protectionGroups[r.middlewareProtection] =
      (protectionGroups[r.middlewareProtection] || 0) + 1;
  }
  for (const [prot, count] of Object.entries(protectionGroups).sort()) {
    console.log(`    ${prot}: ${count} routes`);
  }

  // =========================================================================
  // PHASE 2: MIDDLEWARE CLASSIFICATION
  // =========================================================================

  section("Phase 2: Middleware Classification");

  // Admin routes should be classified as admin or curator
  const adminRoutes = inventory.filter((r) =>
    r.urlPattern.startsWith("/api/admin"),
  );
  for (const r of adminRoutes) {
    const isAdminOrCurator =
      r.middlewareProtection === "admin" || r.middlewareProtection === "curator";
    assert(
      isAdminOrCurator,
      `${r.urlPattern} classified as admin/curator (got: ${r.middlewareProtection})`,
    );
  }

  // Cron routes should be classified as super_admin
  const cronRoutes = inventory.filter((r) =>
    r.urlPattern.startsWith("/api/cron"),
  );
  for (const r of cronRoutes) {
    assert(
      r.middlewareProtection === "super_admin",
      `${r.urlPattern} classified as super_admin (got: ${r.middlewareProtection})`,
    );
  }

  // Webhook routes should be classified as public
  const webhookRoutes = inventory.filter((r) =>
    r.urlPattern.startsWith("/api/webhooks"),
  );
  for (const r of webhookRoutes) {
    assert(
      r.middlewareProtection === "public",
      `${r.urlPattern} classified as public (got: ${r.middlewareProtection})`,
    );
  }

  // Auth routes should be public
  const authRoutes = inventory.filter((r) =>
    r.urlPattern.startsWith("/api/auth"),
  );
  for (const r of authRoutes) {
    assert(
      r.middlewareProtection === "public",
      `${r.urlPattern} classified as public (got: ${r.middlewareProtection})`,
    );
  }

  // =========================================================================
  // PHASE 3: AUTH GUARD ANALYSIS
  // =========================================================================

  section("Phase 3: Auth Guard Analysis");

  // All admin routes should have handler-level guards
  for (const r of adminRoutes) {
    const hasGuard =
      r.guards.hasRequireAdmin || r.guards.hasRequireCurator;
    assert(
      hasGuard,
      `${r.urlPattern} has handler-level admin/curator guard`,
    );
  }

  // All cron routes should have handler-level cron guards
  for (const r of cronRoutes) {
    assert(
      r.guards.hasRequireCron,
      `${r.urlPattern} has handler-level cron guard`,
    );
  }

  // Moderation review/version routes should have curator guards
  const moderationProtected = inventory.filter(
    (r) =>
      r.urlPattern === "/api/moderation/review" ||
      r.urlPattern === "/api/moderation/version",
  );
  for (const r of moderationProtected) {
    assert(
      r.guards.hasRequireCurator || r.guards.hasRequireAdmin,
      `${r.urlPattern} has curator/admin guard`,
    );
  }

  // Billing route should have auth check
  const billingRoutes = inventory.filter((r) =>
    r.urlPattern.startsWith("/api/billing"),
  );
  for (const r of billingRoutes) {
    assert(
      r.guards.hasAnyAuth,
      `${r.urlPattern} has auth check`,
    );
  }

  // =========================================================================
  // PHASE 4: RATE LIMITING
  // =========================================================================

  section("Phase 4: Rate Limiting");

  // Scan endpoint should have rate limiting
  const scanRoute = inventory.find((r) => r.urlPattern === "/api/scan");
  if (scanRoute) {
    assert(
      scanRoute.rateLimit.hasRateLimit,
      "/api/scan has rate limiting",
    );
  }

  // Count rate-limited routes
  const rateLimited = inventory.filter((r) => r.rateLimit.hasRateLimit);
  console.log(
    `    Rate-limited routes: ${rateLimited.length}/${inventory.length}`,
  );
  for (const r of rateLimited) {
    console.log(
      `      ${r.urlPattern} (${r.rateLimit.rateLimitName || "custom"})`,
    );
  }

  // =========================================================================
  // PHASE 5: DANGEROUS PATTERN DETECTION
  // =========================================================================

  section("Phase 5: Dangerous Pattern Detection");

  // No eval() or new Function() in any route
  const evalRoutes = inventory.filter(
    (r) => r.dangerousPatterns.hasEvalOrFunction,
  );
  assert(
    evalRoutes.length === 0,
    `No routes use eval/Function (found: ${evalRoutes.length})`,
  );
  for (const r of evalRoutes) {
    console.error(`    ⚠ eval/Function in: ${r.urlPattern}`);
  }

  // No hardcoded secrets
  const secretRoutes = inventory.filter(
    (r) => r.dangerousPatterns.hasHardcodedSecret,
  );
  assert(
    secretRoutes.length === 0,
    `No routes have hardcoded secrets (found: ${secretRoutes.length})`,
  );
  for (const r of secretRoutes) {
    console.error(`    ⚠ Hardcoded secret in: ${r.urlPattern}`);
  }

  // No dangerouslySetInnerHTML in API routes
  const innerHtmlRoutes = inventory.filter(
    (r) => r.dangerousPatterns.hasDangerouslySetInnerHTML,
  );
  assert(
    innerHtmlRoutes.length === 0,
    `No API routes use dangerouslySetInnerHTML (found: ${innerHtmlRoutes.length})`,
  );

  // =========================================================================
  // PHASE 6: WEBHOOK SIGNATURE VERIFICATION
  // =========================================================================

  section("Phase 6: Webhook Security");

  for (const r of webhookRoutes) {
    const hasSignature =
      /verifyWebhookSignature|verifyResendWebhook|svix-signature|stripe-signature/.test(
        r.source,
      );
    assert(
      hasSignature,
      `${r.urlPattern} verifies webhook signatures`,
    );
  }

  // =========================================================================
  // PHASE 7: HTTP SEMANTICS
  // =========================================================================

  section("Phase 7: HTTP Semantics");

  // Protected routes should return 401 or 403
  const protectedApiRoutes = inventory.filter(
    (r) =>
      (r.middlewareProtection === "admin" ||
        r.middlewareProtection === "curator" ||
        r.middlewareProtection === "super_admin") &&
      r.urlPattern.startsWith("/api/"),
  );

  for (const r of protectedApiRoutes) {
    const has401or403 =
      r.httpSemantics.returns401 ||
      r.httpSemantics.returns403 ||
      r.guards.hasRequireAdmin ||
      r.guards.hasRequireCurator ||
      r.guards.hasRequireCron;
    assert(
      has401or403,
      `${r.urlPattern} returns 401/403 or uses standard guards`,
    );
  }

  // =========================================================================
  // PHASE 8: DEFENSE IN DEPTH
  // =========================================================================

  section("Phase 8: Defense in Depth");

  // Sensitive routes should have BOTH middleware AND handler auth
  const sensitiveRoutes = inventory.filter(
    (r) =>
      r.urlPattern.startsWith("/api/admin") ||
      r.urlPattern.startsWith("/api/cron"),
  );

  let depthCount = 0;
  for (const r of sensitiveRoutes) {
    const hasMiddleware =
      r.middlewareProtection === "admin" ||
      r.middlewareProtection === "curator" ||
      r.middlewareProtection === "super_admin";
    const hasHandler =
      r.guards.hasRequireAdmin ||
      r.guards.hasRequireCurator ||
      r.guards.hasRequireCron;

    if (hasMiddleware && hasHandler) depthCount++;
  }

  const depthPercent = Math.round(
    (depthCount / sensitiveRoutes.length) * 100,
  );
  console.log(
    `    Defense in depth: ${depthCount}/${sensitiveRoutes.length} (${depthPercent}%)`,
  );
  assert(
    depthPercent >= 80,
    `At least 80% of sensitive routes have defense in depth (got: ${depthPercent}%)`,
  );

  // =========================================================================
  // PHASE 9: FULL AUDIT CHECK ENGINE
  // =========================================================================

  section("Phase 9: Full Audit Check Engine");

  const findings = auditAll(inventory);

  console.log(`    Total findings: ${findings.length}`);
  console.log(`    Check rules: ${ALL_CHECKS.length}`);

  const bySeverity: Record<string, number> = {};
  for (const f of findings) {
    bySeverity[f.severity] = (bySeverity[f.severity] || 0) + 1;
  }
  for (const [sev, count] of Object.entries(bySeverity)) {
    console.log(`    ${sev}: ${count}`);
  }

  // Verify no CRITICAL findings
  const criticals = findings.filter((f) => f.severity === "CRITICAL");
  assert(
    criticals.length === 0,
    `No CRITICAL findings (found: ${criticals.length})`,
  );
  for (const f of criticals) {
    console.error(`    🔴 [${f.ruleId}] ${f.title} — ${f.route}`);
  }

  // Log all findings for visibility
  if (findings.length > 0) {
    console.log("    All findings:");
    for (const f of findings) {
      console.log(`      [${f.severity}] ${f.ruleId}: ${f.route}`);
    }
  }

  // Verify check engine produces findings for known patterns
  assert(
    ALL_CHECKS.length >= 10,
    `At least 10 audit checks registered (got: ${ALL_CHECKS.length})`,
  );

  // =========================================================================
  // PHASE 10: SNAPSHOT REPORT
  // =========================================================================

  section("Phase 10: Snapshot Report");

  const snapshot = generateSnapshot(inventory, findings);

  assert(snapshot.schemaVersion === 1, "Snapshot schema version is 1");
  assert(snapshot.summary.totalRoutes === inventory.length, "Snapshot route count matches");
  assert(snapshot.summary.totalFindings === findings.length, "Snapshot finding count matches");
  assert(
    snapshot.fingerprints.length === findings.length,
    "Fingerprint count matches findings",
  );

  // Write snapshot to file
  const snapshotPath = join(PROJECT_ROOT, "tests", "security-audit-snapshot.json");
  const snapshotJson = JSON.stringify(snapshot, null, 2);
  writeFileSync(snapshotPath, snapshotJson);
  console.log(`    Snapshot written to: tests/security-audit-snapshot.json`);

  // Format human-readable report
  const report = formatReport(snapshot);
  assert(report.includes("ENDPOINT SECURITY AUDIT"), "Report has header");
  assert(report.includes("Route Inventory"), "Report has route inventory");
  console.log("");
  console.log(report);

  // =========================================================================
  // PHASE 11: SNAPSHOT DIFF (self-test)
  // =========================================================================

  section("Phase 11: Snapshot Diff");

  // Create a fake baseline with one extra finding
  const fakeBaseline = {
    ...snapshot,
    fingerprints: [...snapshot.fingerprints, "FAKE-001:/api/fake:HIGH"],
    findings: [
      ...snapshot.findings,
      {
        ruleId: "FAKE-001",
        severity: "HIGH" as const,
        category: "AUTH" as const,
        title: "Fake finding",
        description: "This is a test finding that was resolved",
        route: "/api/fake",
        filePath: "fake/route.ts",
        remediation: "Already fixed",
      },
    ],
  };

  const diff = diffSnapshots(snapshot, fakeBaseline);

  assert(
    diff.resolvedFindings.length >= 1,
    `Diff detects resolved findings (got: ${diff.resolvedFindings.length})`,
  );
  assert(
    diff.resolvedFindings.includes("FAKE-001:/api/fake:HIGH"),
    "Diff identifies the specific resolved finding",
  );

  const diffReport = formatDiffReport(diff);
  assert(
    diffReport.includes("RESOLVED"),
    "Diff report shows resolved findings",
  );

  // =========================================================================
  // PHASE 12: ROUTE COVERAGE COMPLETENESS
  // =========================================================================

  section("Phase 12: Route Coverage Completeness");

  // Every route.ts in src/app/api should be in the inventory
  const { readdirSync, statSync } = await import("fs");
  const { join: pathJoin } = await import("path");

  function countRouteFiles(dir: string): number {
    let count = 0;
    try {
      for (const entry of readdirSync(dir)) {
        const full = pathJoin(dir, entry);
        try {
          const stat = statSync(full);
          if (stat.isDirectory()) {
            count += countRouteFiles(full);
          } else if (entry === "route.ts") {
            count++;
          }
        } catch {
          // skip
        }
      }
    } catch {
      // skip
    }
    return count;
  }

  const apiDir = pathJoin(PROJECT_ROOT, "src", "app", "api");
  const actualRouteCount = countRouteFiles(apiDir);

  assert(
    inventory.length === actualRouteCount,
    `Inventory covers all ${actualRouteCount} route.ts files (got: ${inventory.length})`,
  );

  // =========================================================================
  // PHASE 13: AUDIT CHECK SELF-TESTS
  // =========================================================================

  section("Phase 13: Audit Check Self-Tests");

  // Test that checks produce correct findings for synthetic routes
  const { auditRoute } = await import("../src/lib/security/audit-checks");
  const { RouteAnalysis } = await import("../src/lib/security/route-inventory").catch(() => ({} as any));

  // Synthetic: admin route with no guard
  const fakeAdminNoGuard = {
    filePath: "src/app/api/admin/test/route.ts",
    urlPattern: "/api/admin/test",
    methods: ["GET" as const],
    middlewareProtection: "admin" as const,
    source: 'export async function GET() { return Response.json({ ok: true }); }',
    guards: {
      hasRequireAdmin: false,
      hasRequireCurator: false,
      hasRequireCron: false,
      hasRequirePermission: false,
      hasAuthCall: false,
      hasSessionCheck: false,
      hasAnyAuth: false,
    },
    rateLimit: { hasRateLimit: false },
    dangerousPatterns: {
      hasDevBypass: false,
      hasDevConsoleLog: false,
      hasDangerouslySetInnerHTML: false,
      hasEvalOrFunction: false,
      hasHardcodedSecret: false,
    },
    httpSemantics: { returns401: false, returns403: false, returns429: false },
    tags: ["admin"],
  };

  const adminFindings = auditRoute(fakeAdminNoGuard as any);
  assert(
    adminFindings.some((f) => f.ruleId === "AUTH-001"),
    "AUTH-001 fires for admin route without guard",
  );
  assert(
    adminFindings.some((f) => f.ruleId === "DEPTH-001"),
    "DEPTH-001 fires for admin route without handler guard",
  );

  // Synthetic: cron route with no guard
  const fakeCronNoGuard = {
    ...fakeAdminNoGuard,
    filePath: "src/app/api/cron/test/route.ts",
    urlPattern: "/api/cron/test",
    middlewareProtection: "super_admin" as const,
    tags: ["cron"],
  };

  const cronFindings = auditRoute(fakeCronNoGuard as any);
  assert(
    cronFindings.some((f) => f.ruleId === "AUTH-002"),
    "AUTH-002 fires for cron route without guard",
  );

  // Synthetic: route with eval
  const fakeEvalRoute = {
    ...fakeAdminNoGuard,
    urlPattern: "/api/test/eval",
    middlewareProtection: "public" as const,
    source: 'const result = eval(userInput);',
    dangerousPatterns: {
      ...fakeAdminNoGuard.dangerousPatterns,
      hasEvalOrFunction: true,
    },
    tags: [],
  };

  const evalFindings = auditRoute(fakeEvalRoute as any);
  assert(
    evalFindings.some((f) => f.ruleId === "SAFE-003"),
    "SAFE-003 fires for eval usage",
  );

  // Synthetic: webhook without signature
  const fakeWebhookNoSig = {
    ...fakeAdminNoGuard,
    filePath: "src/app/api/webhooks/test/route.ts",
    urlPattern: "/api/webhooks/test",
    middlewareProtection: "public" as const,
    source: 'export async function POST(req) { const body = await req.json(); }',
    tags: ["webhook"],
  };

  const webhookFindings = auditRoute(fakeWebhookNoSig as any);
  assert(
    webhookFindings.some((f) => f.ruleId === "HTTP-001"),
    "HTTP-001 fires for webhook without signature verification",
  );

  // Synthetic: admin route WITH guard (should NOT fire AUTH-001)
  const fakeAdminWithGuard = {
    ...fakeAdminNoGuard,
    source: 'const guard = await requireAdmin(); if (isGuardError(guard)) return guard;',
    guards: {
      ...fakeAdminNoGuard.guards,
      hasRequireAdmin: true,
      hasAnyAuth: true,
    },
  };

  const guardedFindings = auditRoute(fakeAdminWithGuard as any);
  assert(
    !guardedFindings.some((f) => f.ruleId === "AUTH-001"),
    "AUTH-001 does NOT fire for admin route with guard",
  );

  // =========================================================================
  // PHASE 14: CI BLOCKING LOGIC
  // =========================================================================

  section("Phase 14: CI Blocking Logic");

  assert(
    typeof hasBlockingFindings === "function",
    "hasBlockingFindings is exported",
  );

  const blockingTest1 = hasBlockingFindings([
    { ruleId: "X", severity: "CRITICAL", category: "AUTH", title: "", description: "", route: "", filePath: "", remediation: "" },
  ]);
  assert(blockingTest1 === true, "CRITICAL findings are blocking");

  const blockingTest2 = hasBlockingFindings([
    { ruleId: "X", severity: "HIGH", category: "AUTH", title: "", description: "", route: "", filePath: "", remediation: "" },
  ]);
  assert(blockingTest2 === true, "HIGH findings are blocking");

  const blockingTest3 = hasBlockingFindings([
    { ruleId: "X", severity: "MEDIUM", category: "AUTH", title: "", description: "", route: "", filePath: "", remediation: "" },
  ]);
  assert(blockingTest3 === false, "MEDIUM findings are not blocking");

  const blockingTest4 = hasBlockingFindings([]);
  assert(blockingTest4 === false, "Empty findings are not blocking");

  // Current codebase: check for CRITICAL findings (CI gate blocks on these)
  // Note: HIGH findings for rate limiting are tracked in the baseline snapshot.
  // The CI gate script (security-audit-gate) uses snapshot diff to detect regressions.
  const currentCritical = findings.filter((f) => f.severity === "CRITICAL").length;
  assert(
    currentCritical === 0,
    `No CRITICAL findings in current codebase (found: ${currentCritical})`,
  );

  // =========================================================================
  // SUMMARY
  // =========================================================================

  console.log(`\n${"═".repeat(60)}`);
  console.log(
    `  RESULTS: ${passed} passed, ${failed} failed (${totalAssertions} assertions)`,
  );
  console.log(`${"═".repeat(60)}`);

  if (failed > 0) {
    console.error(`\n❌ ${failed} test(s) FAILED\n`);
  } else {
    console.log(`\n✅ All ${passed} tests passed\n`);
  }



    expect(failed).toBe(0);
  });
});

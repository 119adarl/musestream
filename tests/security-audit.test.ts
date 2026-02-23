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
 * Run: npm run test:security-audit
 *
 * For CI gate: npm run security-audit-gate
 *   → Exits non-zero if any CRITICAL/HIGH findings exist
 *
 * =============================================================================
 */

import { describe, test, expect } from "vitest";
import { join } from "path";
import { writeFileSync, existsSync, readFileSync } from "fs";

// =============================================================================
// MAIN
// =============================================================================

const PROJECT_ROOT = join(__dirname, "..");

describe("Endpoint Security Audit", () => {
  let inventory: any[];
  let findings: any[];
  let auditAllFn: any;
  let hasBlockingFindingsFn: any;
  let ALL_CHECKS: any[];
  let generateSnapshotFn: any;
  let formatReportFn: any;
  let diffSnapshotsFn: any;
  let formatDiffReportFn: any;
  let auditRouteFn: any;

  test("setup: import modules and build inventory", async () => {
    const routeInv = await import("../src/lib/security/route-inventory");
    const auditChecks = await import("../src/lib/security/audit-checks");
    const auditReport = await import("../src/lib/security/audit-report");

    inventory = routeInv.buildRouteInventory(PROJECT_ROOT);
    auditAllFn = auditChecks.auditAll;
    hasBlockingFindingsFn = auditChecks.hasBlockingFindings;
    ALL_CHECKS = auditChecks.ALL_CHECKS;
    auditRouteFn = auditChecks.auditRoute;
    generateSnapshotFn = auditReport.generateSnapshot;
    formatReportFn = auditReport.formatReport;
    diffSnapshotsFn = auditReport.diffSnapshots;
    formatDiffReportFn = auditReport.formatDiffReport;

    findings = auditAllFn(inventory);

    expect(inventory.length).toBeGreaterThan(0);
    expect(inventory.length).toBeGreaterThanOrEqual(30);
  });

  test("Phase 1: all route.ts files export HTTP methods", async () => {
    const routeFiles = inventory.filter((r: any) => r.filePath.endsWith("route.ts"));
    const routeFilesWithMethods = routeFiles.filter((r: any) => r.methods.length > 0);
    expect(routeFilesWithMethods.length).toBe(routeFiles.length);
  });

  test("Phase 2: admin routes classified as admin/curator", () => {
    const adminRoutes = inventory.filter((r: any) => r.urlPattern.startsWith("/api/admin"));
    for (const r of adminRoutes) {
      expect(
        r.middlewareProtection === "admin" || r.middlewareProtection === "curator",
      ).toBe(true);
    }
  });

  test("Phase 2: cron routes classified as super_admin", () => {
    const cronRoutes = inventory.filter((r: any) => r.urlPattern.startsWith("/api/cron"));
    for (const r of cronRoutes) {
      expect(r.middlewareProtection).toBe("super_admin");
    }
  });

  test("Phase 2: webhook routes classified as public", () => {
    const webhookRoutes = inventory.filter((r: any) => r.urlPattern.startsWith("/api/webhooks"));
    for (const r of webhookRoutes) {
      expect(r.middlewareProtection).toBe("public");
    }
  });

  test("Phase 2: auth routes classified as public", () => {
    const authRoutes = inventory.filter((r: any) => r.urlPattern.startsWith("/api/auth"));
    for (const r of authRoutes) {
      expect(r.middlewareProtection).toBe("public");
    }
  });

  test("Phase 3: admin routes have handler-level guards", () => {
    const adminRoutes = inventory.filter((r: any) => r.urlPattern.startsWith("/api/admin"));
    for (const r of adminRoutes) {
      expect(r.guards.hasRequireAdmin || r.guards.hasRequireCurator).toBe(true);
    }
  });

  test("Phase 3: cron routes have handler-level cron guards", () => {
    const cronRoutes = inventory.filter((r: any) => r.urlPattern.startsWith("/api/cron"));
    for (const r of cronRoutes) {
      expect(r.guards.hasRequireCron).toBe(true);
    }
  });

  test("Phase 3: billing routes have auth check", () => {
    const billingRoutes = inventory.filter((r: any) => r.urlPattern.startsWith("/api/billing"));
    for (const r of billingRoutes) {
      expect(r.guards.hasAnyAuth).toBe(true);
    }
  });

  test("Phase 5: no routes use eval/Function", () => {
    const evalRoutes = inventory.filter((r: any) => r.dangerousPatterns.hasEvalOrFunction);
    expect(evalRoutes.length).toBe(0);
  });

  test("Phase 5: no routes have hardcoded secrets", () => {
    const secretRoutes = inventory.filter((r: any) => r.dangerousPatterns.hasHardcodedSecret);
    expect(secretRoutes.length).toBe(0);
  });

  test("Phase 5: no API routes use dangerouslySetInnerHTML", () => {
    const innerHtmlRoutes = inventory.filter((r: any) => r.dangerousPatterns.hasDangerouslySetInnerHTML);
    expect(innerHtmlRoutes.length).toBe(0);
  });

  test("Phase 6: webhook routes verify signatures", () => {
    const webhookRoutes = inventory.filter((r: any) => r.urlPattern.startsWith("/api/webhooks"));
    for (const r of webhookRoutes) {
      const hasSignature =
        /verifyWebhookSignature|verifyResendWebhook|svix-signature|stripe-signature/.test(r.source);
      expect(hasSignature).toBe(true);
    }
  });

  test("Phase 7: protected routes return 401/403 or use guards", () => {
    const protectedApiRoutes = inventory.filter(
      (r: any) =>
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
      expect(has401or403).toBe(true);
    }
  });

  test("Phase 8: >= 80% defense in depth for sensitive routes", () => {
    const sensitiveRoutes = inventory.filter(
      (r: any) =>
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

    const depthPercent = Math.round((depthCount / sensitiveRoutes.length) * 100);
    expect(depthPercent).toBeGreaterThanOrEqual(80);
  });

  test("Phase 9: no CRITICAL findings", () => {
    const criticals = findings.filter((f: any) => f.severity === "CRITICAL");
    expect(criticals.length).toBe(0);
  });

  test("Phase 9: at least 10 audit checks registered", () => {
    expect(ALL_CHECKS.length).toBeGreaterThanOrEqual(10);
  });

  test("Phase 10: snapshot report", () => {
    const snapshot = generateSnapshotFn(inventory, findings);
    expect(snapshot.schemaVersion).toBe(1);
    expect(snapshot.summary.totalRoutes).toBe(inventory.length);
    expect(snapshot.summary.totalFindings).toBe(findings.length);
    expect(snapshot.fingerprints.length).toBe(findings.length);

    const snapshotPath = join(PROJECT_ROOT, "tests", "security-audit-snapshot.json");
    writeFileSync(snapshotPath, JSON.stringify(snapshot, null, 2));

    const report = formatReportFn(snapshot);
    expect(report).toContain("ENDPOINT SECURITY AUDIT");
    expect(report).toContain("Route Inventory");
  });

  test("Phase 11: snapshot diff detects resolved findings", () => {
    const snapshot = generateSnapshotFn(inventory, findings);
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

    const diff = diffSnapshotsFn(snapshot, fakeBaseline);
    expect(diff.resolvedFindings.length).toBeGreaterThanOrEqual(1);
    expect(diff.resolvedFindings).toContain("FAKE-001:/api/fake:HIGH");

    const diffReport = formatDiffReportFn(diff);
    expect(diffReport).toContain("RESOLVED");
  });

  test("Phase 12: inventory covers all route.ts files", async () => {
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
          } catch { /* skip */ }
        }
      } catch { /* skip */ }
      return count;
    }

    const apiDir = pathJoin(PROJECT_ROOT, "src", "app", "api");
    const actualRouteCount = countRouteFiles(apiDir);
    expect(inventory.length).toBe(actualRouteCount);
  });

  test("Phase 13: AUTH-001 fires for admin route without guard", () => {
    const fakeAdminNoGuard = {
      filePath: "src/app/api/admin/test/route.ts",
      urlPattern: "/api/admin/test",
      methods: ["GET" as const],
      middlewareProtection: "admin" as const,
      source: 'export async function GET() { return Response.json({ ok: true }); }',
      guards: {
        hasRequireAdmin: false, hasRequireCurator: false, hasRequireCron: false,
        hasRequirePermission: false, hasAuthCall: false, hasSessionCheck: false, hasAnyAuth: false,
      },
      rateLimit: { hasRateLimit: false },
      dangerousPatterns: {
        hasDevBypass: false, hasDevConsoleLog: false, hasDangerouslySetInnerHTML: false,
        hasEvalOrFunction: false, hasHardcodedSecret: false,
      },
      httpSemantics: { returns401: false, returns403: false, returns429: false },
      tags: ["admin"],
    };
    const adminFindings = auditRouteFn(fakeAdminNoGuard as any);
    expect(adminFindings.some((f: any) => f.ruleId === "AUTH-001")).toBe(true);
    expect(adminFindings.some((f: any) => f.ruleId === "DEPTH-001")).toBe(true);
  });

  test("Phase 13: AUTH-002 fires for cron route without guard", () => {
    const fakeCronNoGuard = {
      filePath: "src/app/api/cron/test/route.ts",
      urlPattern: "/api/cron/test",
      methods: ["GET" as const],
      middlewareProtection: "super_admin" as const,
      source: 'export async function GET() { return Response.json({ ok: true }); }',
      guards: {
        hasRequireAdmin: false, hasRequireCurator: false, hasRequireCron: false,
        hasRequirePermission: false, hasAuthCall: false, hasSessionCheck: false, hasAnyAuth: false,
      },
      rateLimit: { hasRateLimit: false },
      dangerousPatterns: {
        hasDevBypass: false, hasDevConsoleLog: false, hasDangerouslySetInnerHTML: false,
        hasEvalOrFunction: false, hasHardcodedSecret: false,
      },
      httpSemantics: { returns401: false, returns403: false, returns429: false },
      tags: ["cron"],
    };
    const cronFindings = auditRouteFn(fakeCronNoGuard as any);
    expect(cronFindings.some((f: any) => f.ruleId === "AUTH-002")).toBe(true);
  });

  test("Phase 13: SAFE-003 fires for eval usage", () => {
    const fakeEvalRoute = {
      filePath: "src/app/api/test/eval/route.ts",
      urlPattern: "/api/test/eval",
      methods: ["GET" as const],
      middlewareProtection: "public" as const,
      source: 'const result = eval(userInput);',
      guards: {
        hasRequireAdmin: false, hasRequireCurator: false, hasRequireCron: false,
        hasRequirePermission: false, hasAuthCall: false, hasSessionCheck: false, hasAnyAuth: false,
      },
      rateLimit: { hasRateLimit: false },
      dangerousPatterns: {
        hasDevBypass: false, hasDevConsoleLog: false, hasDangerouslySetInnerHTML: false,
        hasEvalOrFunction: true, hasHardcodedSecret: false,
      },
      httpSemantics: { returns401: false, returns403: false, returns429: false },
      tags: [],
    };
    const evalFindings = auditRouteFn(fakeEvalRoute as any);
    expect(evalFindings.some((f: any) => f.ruleId === "SAFE-003")).toBe(true);
  });

  test("Phase 13: HTTP-001 fires for webhook without signature", () => {
    const fakeWebhookNoSig = {
      filePath: "src/app/api/webhooks/test/route.ts",
      urlPattern: "/api/webhooks/test",
      methods: ["GET" as const],
      middlewareProtection: "public" as const,
      source: 'export async function POST(req) { const body = await req.json(); }',
      guards: {
        hasRequireAdmin: false, hasRequireCurator: false, hasRequireCron: false,
        hasRequirePermission: false, hasAuthCall: false, hasSessionCheck: false, hasAnyAuth: false,
      },
      rateLimit: { hasRateLimit: false },
      dangerousPatterns: {
        hasDevBypass: false, hasDevConsoleLog: false, hasDangerouslySetInnerHTML: false,
        hasEvalOrFunction: false, hasHardcodedSecret: false,
      },
      httpSemantics: { returns401: false, returns403: false, returns429: false },
      tags: ["webhook"],
    };
    const webhookFindings = auditRouteFn(fakeWebhookNoSig as any);
    expect(webhookFindings.some((f: any) => f.ruleId === "HTTP-001")).toBe(true);
  });

  test("Phase 13: AUTH-001 does NOT fire for admin route with guard", () => {
    const fakeAdminWithGuard = {
      filePath: "src/app/api/admin/test/route.ts",
      urlPattern: "/api/admin/test",
      methods: ["GET" as const],
      middlewareProtection: "admin" as const,
      source: 'const guard = await requireAdmin(); if (isGuardError(guard)) return guard;',
      guards: {
        hasRequireAdmin: true, hasRequireCurator: false, hasRequireCron: false,
        hasRequirePermission: false, hasAuthCall: false, hasSessionCheck: false, hasAnyAuth: true,
      },
      rateLimit: { hasRateLimit: false },
      dangerousPatterns: {
        hasDevBypass: false, hasDevConsoleLog: false, hasDangerouslySetInnerHTML: false,
        hasEvalOrFunction: false, hasHardcodedSecret: false,
      },
      httpSemantics: { returns401: false, returns403: false, returns429: false },
      tags: ["admin"],
    };
    const guardedFindings = auditRouteFn(fakeAdminWithGuard as any);
    expect(guardedFindings.some((f: any) => f.ruleId === "AUTH-001")).toBe(false);
  });

  test("Phase 14: CI blocking logic", () => {
    expect(typeof hasBlockingFindingsFn).toBe("function");

    expect(hasBlockingFindingsFn([
      { ruleId: "X", severity: "CRITICAL", category: "AUTH", title: "", description: "", route: "", filePath: "", remediation: "" },
    ])).toBe(true);

    expect(hasBlockingFindingsFn([
      { ruleId: "X", severity: "HIGH", category: "AUTH", title: "", description: "", route: "", filePath: "", remediation: "" },
    ])).toBe(true);

    expect(hasBlockingFindingsFn([
      { ruleId: "X", severity: "MEDIUM", category: "AUTH", title: "", description: "", route: "", filePath: "", remediation: "" },
    ])).toBe(false);

    expect(hasBlockingFindingsFn([])).toBe(false);
  });

  test("Phase 14: no CRITICAL findings in current codebase", () => {
    const currentCritical = findings.filter((f: any) => f.severity === "CRITICAL").length;
    expect(currentCritical).toBe(0);
  });
});

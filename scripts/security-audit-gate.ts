#!/usr/bin/env tsx
/**
 * =============================================================================
 * CI SECURITY AUDIT GATE
 * =============================================================================
 *
 * This script is designed to run in CI pipelines. It:
 *
 *   1. Runs the full security audit
 *   2. Generates a snapshot
 *   3. Compares against the committed baseline (if one exists)
 *   4. Exits non-zero if:
 *      a) Any CRITICAL findings exist (always blocks)
 *      b) New CRITICAL or HIGH findings appear vs baseline
 *
 * Exit codes:
 *   0 — All clear, merge is safe
 *   1 — Blocking findings detected
 *   2 — Audit error
 *
 * Usage:
 *   npx tsx scripts/security-audit-gate.ts [--update-baseline]
 *
 * =============================================================================
 */

import { join } from "path";
import { existsSync, readFileSync, writeFileSync } from "fs";

async function main() {
  const PROJECT_ROOT = join(__dirname, "..");
  const BASELINE_PATH = join(PROJECT_ROOT, "tests", "security-audit-baseline.json");
  const SNAPSHOT_PATH = join(PROJECT_ROOT, "tests", "security-audit-snapshot.json");
  const updateBaseline = process.argv.includes("--update-baseline");

  const { buildRouteInventory } = await import(
    "../src/lib/security/route-inventory"
  );
  const { auditAll } = await import("../src/lib/security/audit-checks");
  const {
    generateSnapshot,
    formatReport,
    diffSnapshots,
    formatDiffReport,
  } = await import("../src/lib/security/audit-report");
  const { AuditSnapshot } = await import("../src/lib/security/audit-report").catch(() => ({} as any));

  // --- Run audit ---
  console.log("🔍 Running endpoint security audit...\n");

  const inventory = buildRouteInventory(PROJECT_ROOT);
  const findings = auditAll(inventory);

  // Try to get git SHA
  let gitSha: string | undefined;
  try {
    const { execSync } = await import("child_process");
    gitSha = execSync("git rev-parse HEAD", { cwd: PROJECT_ROOT })
      .toString()
      .trim();
  } catch {
    // Not a git repo or git not available
  }

  const snapshot = generateSnapshot(inventory, findings, gitSha);

  // Write snapshot
  writeFileSync(SNAPSHOT_PATH, JSON.stringify(snapshot, null, 2));

  // Print report
  console.log(formatReport(snapshot));

  // --- CRITICAL gate (always blocks) ---
  const criticalCount = snapshot.summary.bySeverity.CRITICAL;
  if (criticalCount > 0) {
    console.error(
      `\n❌ GATE FAILED: ${criticalCount} CRITICAL finding(s) detected.`,
    );
    console.error("   Fix all CRITICAL issues before merging.\n");
    process.exit(1);
  }

  // --- Baseline comparison ---
  if (existsSync(BASELINE_PATH)) {
    console.log("\n📋 Comparing against baseline...\n");

    const baseline = JSON.parse(readFileSync(BASELINE_PATH, "utf-8"));
    const diff = diffSnapshots(snapshot, baseline);

    console.log(formatDiffReport(diff));

    if (diff.hasNewBlocking) {
      console.error(
        `\n❌ GATE FAILED: ${diff.newFindings.length} new blocking finding(s) vs baseline.`,
      );
      console.error(
        "   Fix the new issues or update the baseline with: npm run security-audit-gate -- --update-baseline\n",
      );
      process.exit(1);
    }

    if (diff.resolvedFindings.length > 0) {
      console.log(
        `\n🎉 ${diff.resolvedFindings.length} finding(s) resolved since baseline.`,
      );
      console.log(
        "   Consider updating the baseline: npm run security-audit-gate -- --update-baseline\n",
      );
    }
  } else {
    console.log("\n📋 No baseline found. Creating initial baseline...\n");
    writeFileSync(BASELINE_PATH, JSON.stringify(snapshot, null, 2));
    console.log(`   Baseline written to: tests/security-audit-baseline.json`);
    console.log("   Commit this file to track security regressions.\n");
  }

  // --- Update baseline if requested ---
  if (updateBaseline) {
    writeFileSync(BASELINE_PATH, JSON.stringify(snapshot, null, 2));
    console.log("\n✅ Baseline updated.\n");
  }

  // --- Verdict ---
  console.log("✅ GATE PASSED: No new blocking findings.\n");
  process.exit(0);
}

main().catch((err) => {
  console.error("Fatal audit error:", err);
  process.exit(2);
});

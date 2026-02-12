/**
 * =============================================================================
 * S18 — SELF-AUDITING DRIFT MONITOR: 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles, each simulating a multi-night window with injected
 * regressions. Verifies detection of template drift, commodity regression,
 * narrative arc weakening, and language parity regression. Validates
 * auto-score reports, threshold alerts, and regression snapshot storage.
 *
 * Hard Fail: Undetected regression in narrative arc or differentiation score.
 *
 * Usage:
 *   npx tsx scripts/s18-drift-monitor-optimizer.ts
 *
 * =============================================================================
 */

import {
  simulateDriftCycle,
  runDriftMonitorTests,
  driftMonitorConfigForCycle,
} from "../src/lib/planner/self-auditing-drift-monitor";
import type {
  DriftMonitorAnalysis,
  DriftMonitorTest,
} from "../src/lib/planner/self-auditing-drift-monitor";
import * as fs from "fs";
import * as path from "path";

// ─── Types ──────────────────────────────────────────────────────────────────

interface CycleResult {
  cycle: number;
  analysis: DriftMonitorAnalysis;
  tests: DriftMonitorTest[];
}

// ─── Run ────────────────────────────────────────────────────────────────────

const TOTAL_CYCLES = 30;
const results: CycleResult[] = [];

console.log("═══════════════════════════════════════════════════════════════");
console.log(" S18 — SELF-AUDITING DRIFT MONITOR: 30-CYCLE OPTIMIZER");
console.log("═══════════════════════════════════════════════════════════════\n");

for (let cycle = 1; cycle <= TOTAL_CYCLES; cycle++) {
  const config = driftMonitorConfigForCycle(cycle);

  console.log(`──── Cycle ${cycle}/${TOTAL_CYCLES} [${config.nightCount} nights, seed=${config.seed}] ────`);

  const analysis = simulateDriftCycle(config.nightCount, config.seed);
  const tests = runDriftMonitorTests(analysis);

  const passed = tests.filter(t => t.passed).length;
  const failed = tests.filter(t => !t.passed).length;
  const hfTest = tests.find(t => t.id === "hf-01");

  console.log(`  Nightly reports: ${analysis.reports.length}`);
  console.log(`  Alerts total: ${analysis.alerts.length} (critical: ${analysis.alerts.filter(a => a.severity === "critical").length}, warning: ${analysis.alerts.filter(a => a.severity === "warning").length})`);
  console.log(`  Regression snapshots: ${analysis.snapshots.length}`);
  console.log(`  Actual regressions: ${analysis.actualRegressions.length}`);
  console.log(`  Detected: ${analysis.detectedRegressions.length}`);
  console.log(`  Missed: ${analysis.missedRegressions.length}`);
  console.log(`  Composite health range: ${Math.min(...analysis.reports.map(r => r.compositeHealth)).toFixed(3)} - ${Math.max(...analysis.reports.map(r => r.compositeHealth)).toFixed(3)}`);
  console.log(`  Tests: ${passed}/${passed + failed} passed`);
  console.log(`  Hard Fail: ${hfTest?.passed ? "PASS ✓" : "FAIL ✗"} — ${hfTest?.details}`);

  if (failed > 0) {
    for (const t of tests.filter(t => !t.passed)) {
      console.log(`    FAIL: [${t.id}] ${t.name} — ${t.details}`);
    }
  }

  results.push({ cycle, analysis, tests });
  console.log();
}

// ─── Aggregation ─────────────────────────────────────────────────────────────

console.log("═══════════════════════════════════════════════════════════════");
console.log(" AGGREGATE RESULTS");
console.log("═══════════════════════════════════════════════════════════════\n");

const totalTests = results.reduce((s, r) => s + r.tests.length, 0);
const totalPassed = results.reduce((s, r) => s + r.tests.filter(t => t.passed).length, 0);
const totalFailed = totalTests - totalPassed;
const totalHFPassed = results.filter(r => r.tests.find(t => t.id === "hf-01")?.passed).length;

const totalReports = results.reduce((s, r) => s + r.analysis.reports.length, 0);
const totalAlerts = results.reduce((s, r) => s + r.analysis.alerts.length, 0);
const totalSnapshots = results.reduce((s, r) => s + r.analysis.snapshots.length, 0);
const totalActual = results.reduce((s, r) => s + r.analysis.actualRegressions.length, 0);
const totalDetected = results.reduce((s, r) => s + r.analysis.detectedRegressions.length, 0);
const totalMissed = results.reduce((s, r) => s + r.analysis.missedRegressions.length, 0);

console.log(`Total cycles: ${TOTAL_CYCLES}`);
console.log(`Total tests: ${totalTests}, passed: ${totalPassed}, failed: ${totalFailed}`);
console.log(`Hard Fail: ${totalHFPassed}/${TOTAL_CYCLES} cycles passed`);
console.log();

console.log("── Detection Summary ──\n");
console.log(`  Total nightly reports: ${totalReports}`);
console.log(`  Total alerts: ${totalAlerts} (critical: ${results.reduce((s, r) => s + r.analysis.alerts.filter(a => a.severity === "critical").length, 0)}, warning: ${results.reduce((s, r) => s + r.analysis.alerts.filter(a => a.severity === "warning").length, 0)})`);
console.log(`  Total regression snapshots: ${totalSnapshots}`);
console.log(`  Total actual regressions: ${totalActual}`);
console.log(`  Total detected: ${totalDetected}`);
console.log(`  Total missed: ${totalMissed}`);
console.log(`  Detection rate: ${totalActual > 0 ? ((totalDetected / totalActual) * 100).toFixed(1) : "N/A"}%`);
console.log();

// ── Per-Category Breakdown ──

const categories = ["template-drift", "commodity-regression", "narrative-arc", "language-parity", "auto-score", "threshold-alerts", "regression-snapshots", "before-after", "hard-fail"] as const;
console.log("── Per-Category Breakdown ──\n");
for (const cat of categories) {
  const catTests = results.flatMap(r => r.tests.filter(t => t.category === cat));
  const catPassed = catTests.filter(t => t.passed).length;
  console.log(`  ${cat}: ${catPassed}/${catTests.length} passed`);
}
console.log();

// ── Per-Dimension Regression Detection ──

console.log("── Per-Dimension Regression Detection ──\n");
for (const dim of ["template-drift", "commodity-regression", "narrative-arc", "language-parity"] as const) {
  const actual = results.reduce((s, r) => s + r.analysis.actualRegressions.filter(a => a.dimension === dim).length, 0);
  const detected = results.reduce((s, r) => s + r.analysis.detectedRegressions.filter(d => d.dimension === dim).length, 0);
  const missed = results.reduce((s, r) => s + r.analysis.missedRegressions.filter(m => m.dimension === dim).length, 0);
  console.log(`  ${dim}: ${detected}/${actual} detected, ${missed} missed`);
}
console.log();

// ── Sample Alerts from cycle 1 ──

const firstAnalysis = results[0].analysis;
console.log("── Sample Alerts (cycle 1) ──\n");
for (const alert of firstAnalysis.alerts.slice(0, 10)) {
  console.log(`  [${alert.severity.toUpperCase()}] ${alert.dimension} @ night ${alert.cycleId}: ${alert.message}`);
}
console.log();

// ── Sample Snapshots from cycle 1 ──

console.log("── Sample Snapshots (cycle 1) ──\n");
for (const snap of firstAnalysis.snapshots.slice(0, 5)) {
  console.log(`  ${snap.dimension} @ night ${snap.cycleId}: delta=${snap.delta.toFixed(3)} (${snap.detected ? "DETECTED" : "MISSED"})`);
}
console.log();

// ─── Report ──────────────────────────────────────────────────────────────────

const reportsDir = path.join(process.cwd(), "reports");
if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });

const reportPath = path.join(reportsDir, "s18_self_auditing_drift_monitor_report.md");
const lines: string[] = [];

lines.push("# S18 — Self-Auditing Drift Monitor Report\n");
lines.push(`**Date**: ${new Date().toISOString()}\n`);
lines.push(`**Cycles**: ${TOTAL_CYCLES}\n`);
lines.push(`**Nights per cycle**: ${driftMonitorConfigForCycle(1).nightCount}\n`);
lines.push(`**Total tests**: ${totalTests}, **Passed**: ${totalPassed}, **Failed**: ${totalFailed}\n`);
lines.push(`**Hard Fail**: ${totalHFPassed}/${TOTAL_CYCLES} cycles passed\n`);
lines.push("");

lines.push("## Detection Summary\n");
lines.push("| Metric | Value |");
lines.push("|--------|-------|");
lines.push(`| Nightly reports | ${totalReports} |`);
lines.push(`| Alerts (critical/warning) | ${totalAlerts} (${results.reduce((s, r) => s + r.analysis.alerts.filter(a => a.severity === "critical").length, 0)}/${results.reduce((s, r) => s + r.analysis.alerts.filter(a => a.severity === "warning").length, 0)}) |`);
lines.push(`| Regression snapshots | ${totalSnapshots} |`);
lines.push(`| Actual regressions | ${totalActual} |`);
lines.push(`| Detected | ${totalDetected} |`);
lines.push(`| Missed | ${totalMissed} |`);
lines.push(`| Detection rate | ${totalActual > 0 ? ((totalDetected / totalActual) * 100).toFixed(1) : "N/A"}% |`);
lines.push("");

lines.push("## Per-Dimension Detection\n");
lines.push("| Dimension | Actual | Detected | Missed |");
lines.push("|-----------|--------|----------|--------|");
for (const dim of ["template-drift", "commodity-regression", "narrative-arc", "language-parity"] as const) {
  const actual = results.reduce((s, r) => s + r.analysis.actualRegressions.filter(a => a.dimension === dim).length, 0);
  const detected = results.reduce((s, r) => s + r.analysis.detectedRegressions.filter(d => d.dimension === dim).length, 0);
  const missed = results.reduce((s, r) => s + r.analysis.missedRegressions.filter(m => m.dimension === dim).length, 0);
  lines.push(`| ${dim} | ${actual} | ${detected} | ${missed} |`);
}
lines.push("");

lines.push("## Per-Category Results\n");
lines.push("| Category | Passed | Total |");
lines.push("|----------|--------|-------|");
for (const cat of categories) {
  const catTests = results.flatMap(r => r.tests.filter(t => t.category === cat));
  const catPassed = catTests.filter(t => t.passed).length;
  lines.push(`| ${cat} | ${catPassed} | ${catTests.length} |`);
}
lines.push("");

lines.push("## Threshold Configuration\n");
lines.push("| Threshold | Warning | Critical |");
lines.push("|-----------|---------|----------|");
lines.push("| Template drift | 0.20 | 0.40 |");
lines.push("| Commodity index | 2.0 | 3.0 |");
lines.push("| Strength index | 0.40 | 0.25 |");
lines.push("| Differentiation gap | 0.10 | -0.05 |");
lines.push("| Climax ratio | 1.3 | 1.1 |");
lines.push("| Arc variance | 0.02 | 0.01 |");
lines.push("| Tone parity | 0.80 | 0.65 |");
lines.push("| Magic moment parity | 0.75 | 0.60 |");
lines.push("");

fs.writeFileSync(reportPath, lines.join("\n"), "utf-8");
console.log(`Report written to: ${reportPath}`);

// ─── Exit ─────────────────────────────────────────────────────────────────

if (totalFailed > 0) {
  console.error(`\n✗ ${totalFailed} tests failed across ${TOTAL_CYCLES} cycles.`);
  process.exit(1);
}

console.log(`\n✓ All ${totalTests} tests passed across ${TOTAL_CYCLES} cycles. Hard Fail: ${totalHFPassed}/${TOTAL_CYCLES}.`);
process.exit(0);

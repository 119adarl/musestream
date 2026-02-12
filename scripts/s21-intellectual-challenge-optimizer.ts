#!/usr/bin/env ts-node
/**
 * =============================================================================
 * S21 — INTELLECTUAL CHALLENGE GRADIENT — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles across 3 languages (EN/ES/HE) enforcing a smooth complexity
 * gradient: orientation (accessible) → rising (moderate) → climax (highest) →
 * reflection (synthesis). Validates the concept stacking rule (max +1 per stop)
 * and enforces the Hard Fail: no sudden complexity spikes without scaffolding.
 *
 * =============================================================================
 */

import {
  simulateGradientCycle,
  runGradientTests,
  gradientConfigForCycle,
} from "../src/lib/planner/intellectual-challenge-gradient";
import type {
  GradientTest,
  TourGradientAnalysis,
} from "../src/lib/planner/intellectual-challenge-gradient";
import * as fs from "fs";
import * as path from "path";

// ── helpers ──────────────────────────────────────────────────────────────────

function pad(s: string, n: number): string { return s.padEnd(n); }
function rpad(s: string, n: number): string { return s.padStart(n); }

// ── main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log("=".repeat(80));
  console.log("  S21 — INTELLECTUAL CHALLENGE GRADIENT — 30-CYCLE OPTIMIZER");
  console.log("=".repeat(80));
  console.log();

  const TOTAL_CYCLES = 30;

  // Accumulators
  let totalTests = 0;
  let totalPassed = 0;
  let totalFailed = 0;
  let totalHardFailViolations = 0;
  let totalSpikeViolationsOpt = 0;
  let totalSpikeViolationsNaive = 0;
  let totalAdjustments = 0;
  let totalStops = 0;

  const allScoresOpt: number[] = [];
  const allScoresNaive: number[] = [];

  const cycleResults: Array<{
    cycle: number;
    language: string;
    tests: GradientTest[];
    analysis: TourGradientAnalysis;
    naiveAnalysis: TourGradientAnalysis;
  }> = [];

  // ── Run 30 cycles ──────────────────────────────────────────────

  for (let cycle = 1; cycle <= TOTAL_CYCLES; cycle++) {
    const config = gradientConfigForCycle(cycle);
    const { language } = config;

    const { optimizedAnalysis, naiveAnalysis } = simulateGradientCycle(language);
    const tests = runGradientTests(optimizedAnalysis, naiveAnalysis);

    // Accumulate
    const passed = tests.filter(t => t.passed).length;
    const failed = tests.filter(t => !t.passed).length;
    totalTests += tests.length;
    totalPassed += passed;
    totalFailed += failed;
    totalStops += optimizedAnalysis.stops.length;
    totalAdjustments += optimizedAnalysis.adjustments.length;
    totalSpikeViolationsOpt += optimizedAnalysis.spikes.filter(s => s.isViolation).length;
    totalSpikeViolationsNaive += naiveAnalysis.spikes.filter(s => s.isViolation).length;

    for (const s of optimizedAnalysis.stops) allScoresOpt.push(s.score);
    for (const s of naiveAnalysis.stops) allScoresNaive.push(s.score);

    if (!optimizedAnalysis.hardFailPassed) totalHardFailViolations++;

    cycleResults.push({ cycle, language, tests, analysis: optimizedAnalysis, naiveAnalysis });

    // Print cycle summary
    const status = failed === 0 ? "PASS" : "FAIL";
    const hfStatus = optimizedAnalysis.hardFailPassed ? "PASS" : "HARD FAIL";
    const gradient = optimizedAnalysis.stops.map(s => s.score).join("→");
    const naiveGradient = naiveAnalysis.stops.map(s => s.score).join("→");
    console.log(
      `  Cycle ${rpad(String(cycle), 2)} | ${pad(language.toUpperCase(), 3)} | ` +
      `${status} (${passed}/${tests.length}) | ` +
      `Gradient: ${gradient} | ` +
      `Naive: ${naiveGradient} | ` +
      `Spikes: ${optimizedAnalysis.spikes.filter(s => s.isViolation).length} vs ${naiveAnalysis.spikes.filter(s => s.isViolation).length} naive | ` +
      `${hfStatus}`
    );

    // Print failing tests
    for (const t of tests.filter(t => !t.passed)) {
      console.log(`    ✗ ${t.id}: ${t.name} — ${t.details}`);
    }
  }

  // ── Summary ────────────────────────────────────────────────────

  console.log();
  console.log("=".repeat(80));
  console.log("  AGGREGATE RESULTS");
  console.log("=".repeat(80));
  console.log();

  console.log(`  Total cycles:               ${TOTAL_CYCLES}`);
  console.log(`  Total tests:                ${totalTests}`);
  console.log(`  Tests passed:               ${totalPassed}`);
  console.log(`  Tests failed:               ${totalFailed}`);
  console.log(`  Hard Fail violations:       ${totalHardFailViolations}`);
  console.log();

  console.log("  ── Optimized vs Naive ──────────────────────────────────────");
  console.log(`  Spike violations (opt):     ${totalSpikeViolationsOpt}`);
  console.log(`  Spike violations (naive):   ${totalSpikeViolationsNaive}`);
  console.log(`  Gradient adjustments:       ${totalAdjustments}`);
  console.log(`  Total stops:                ${totalStops}`);
  console.log(`  Avg score (opt):            ${(allScoresOpt.reduce((a, b) => a + b, 0) / allScoresOpt.length).toFixed(2)}`);
  console.log(`  Avg score (naive):          ${(allScoresNaive.reduce((a, b) => a + b, 0) / allScoresNaive.length).toFixed(2)}`);
  console.log();

  // ── Test category breakdown ────────────────────────────────────

  const categories = ["phase-alignment", "concept-stacking", "scaffolding", "gradient-shape", "before-after", "hard-fail"];
  console.log("  ── Test Categories ────────────────────────────────────────");
  for (const cat of categories) {
    const catTests = cycleResults.flatMap(c => c.tests.filter(t => t.category === cat));
    const catPassed = catTests.filter(t => t.passed).length;
    console.log(`  ${pad(cat, 22)}: ${catPassed}/${catTests.length} (${catTests.length > 0 ? Math.round(catPassed / catTests.length * 100) : 0}%)`);
  }
  console.log();

  // ── Generate Report ────────────────────────────────────────────

  const reportsDir = path.join(__dirname, "..", "reports");
  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });

  const reportLines: string[] = [
    "# S21 — Intellectual Challenge Gradient — Optimizer Report",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    "## Summary",
    "",
    `| Metric | Value |`,
    `|--------|-------|`,
    `| Total cycles | ${TOTAL_CYCLES} |`,
    `| Total tests | ${totalTests} |`,
    `| Tests passed | ${totalPassed} |`,
    `| Tests failed | ${totalFailed} |`,
    `| Hard Fail violations | ${totalHardFailViolations} |`,
    `| Spike violations (optimized) | ${totalSpikeViolationsOpt} |`,
    `| Spike violations (naive) | ${totalSpikeViolationsNaive} |`,
    `| Gradient adjustments | ${totalAdjustments} |`,
    "",
    "## Test Categories",
    "",
    `| Category | Passed | Total | Rate |`,
    `|----------|--------|-------|------|`,
    ...categories.map(cat => {
      const catTests = cycleResults.flatMap(c => c.tests.filter(t => t.category === cat));
      const catPassed = catTests.filter(t => t.passed).length;
      return `| ${cat} | ${catPassed} | ${catTests.length} | ${catTests.length > 0 ? Math.round(catPassed / catTests.length * 100) : 0}% |`;
    }),
    "",
    "## Per-Cycle Details",
    "",
  ];

  for (const cr of cycleResults) {
    reportLines.push(`### Cycle ${cr.cycle} — ${cr.language.toUpperCase()}`);
    reportLines.push("");
    reportLines.push(`- Gradient: ${cr.analysis.stops.map(s => `${s.score}(${s.phase[0]})`).join(" → ")}`);
    reportLines.push(`- Naive:    ${cr.naiveAnalysis.stops.map(s => `${s.score}(${s.phase[0]})`).join(" → ")}`);
    reportLines.push(`- Spike violations: ${cr.analysis.spikes.filter(s => s.isViolation).length} (naive: ${cr.naiveAnalysis.spikes.filter(s => s.isViolation).length})`);
    reportLines.push(`- Hard Fail: ${cr.analysis.hardFailPassed ? "PASS" : "FAIL"}`);
    reportLines.push("");
    reportLines.push("| Test | Status | Details |");
    reportLines.push("|------|--------|---------|");
    for (const t of cr.tests) {
      reportLines.push(`| ${t.id}: ${t.name} | ${t.passed ? "PASS" : "FAIL"} | ${t.details} |`);
    }
    reportLines.push("");
  }

  const reportPath = path.join(reportsDir, "s21_intellectual_challenge_gradient_report.md");
  fs.writeFileSync(reportPath, reportLines.join("\n"), "utf8");
  console.log(`  Report written to: ${reportPath}`);
  console.log();

  // ── Final verdict ──────────────────────────────────────────────

  if (totalFailed === 0 && totalHardFailViolations === 0) {
    console.log("  ✓ ALL TESTS PASSED — HARD FAIL: PASS");
  } else {
    console.log(`  ✗ FAILURES DETECTED: ${totalFailed} test(s) failed, ${totalHardFailViolations} Hard Fail violation(s)`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});

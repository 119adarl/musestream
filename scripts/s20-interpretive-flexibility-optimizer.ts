#!/usr/bin/env ts-node
/**
 * =============================================================================
 * S20 — INTERPRETIVE FLEXIBILITY ENGINE — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles across 3 languages (EN/ES/HE) generating 2-3 interpretive
 * frames per exhibit, validating grounding, perspective labeling, and
 * enforcing the Hard Fail: no interpretive perspective presented as fact.
 *
 * =============================================================================
 */

import {
  simulateInterpretiveCycle,
  runInterpretiveFlexibilityTests,
  interpretiveFlexibilityConfigForCycle,
} from "../src/lib/planner/interpretive-flexibility-engine";
import type {
  InterpretiveFlexibilityTest,
  InterpretiveFlexibilityAnalysis,
  InterpretiveLens,
} from "../src/lib/planner/interpretive-flexibility-engine";
import * as fs from "fs";
import * as path from "path";

// ── helpers ──────────────────────────────────────────────────────────────────

function pad(s: string, n: number): string { return s.padEnd(n); }
function rpad(s: string, n: number): string { return s.padStart(n); }

// ── main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log("=".repeat(80));
  console.log("  S20 — INTERPRETIVE FLEXIBILITY ENGINE — 30-CYCLE OPTIMIZER");
  console.log("=".repeat(80));
  console.log();

  const TOTAL_CYCLES = 30;

  // Accumulators
  let totalTests = 0;
  let totalPassed = 0;
  let totalFailed = 0;
  let totalHardFailViolations = 0;
  let totalFramesOptimized = 0;
  let totalFramesNaive = 0;
  let totalViolationsOptimized = 0;
  let totalViolationsNaive = 0;
  let totalGroundingFieldsOptimized = 0;
  let totalGroundingFieldsNaive = 0;

  const aggregateFramesByLens: Record<InterpretiveLens, number> = {
    formalist: 0, "social-historical": 0, "material-technical": 0, symbolic: 0,
  };
  const aggregateNaiveFramesByLens: Record<InterpretiveLens, number> = {
    formalist: 0, "social-historical": 0, "material-technical": 0, symbolic: 0,
  };

  const cycleResults: Array<{
    cycle: number;
    language: string;
    tests: InterpretiveFlexibilityTest[];
    analysis: InterpretiveFlexibilityAnalysis;
    naiveAnalysis: InterpretiveFlexibilityAnalysis;
  }> = [];

  // ── Run 30 cycles ──────────────────────────────────────────────

  for (let cycle = 1; cycle <= TOTAL_CYCLES; cycle++) {
    const config = interpretiveFlexibilityConfigForCycle(cycle);
    const { language } = config;

    const { interpretations, naiveInterpretations, analysis, naiveAnalysis } =
      simulateInterpretiveCycle(language);

    const tests = runInterpretiveFlexibilityTests(analysis, naiveAnalysis, interpretations);

    // Accumulate
    const passed = tests.filter(t => t.passed).length;
    const failed = tests.filter(t => !t.passed).length;
    totalTests += tests.length;
    totalPassed += passed;
    totalFailed += failed;
    totalFramesOptimized += analysis.totalFrames;
    totalFramesNaive += naiveAnalysis.totalFrames;
    totalViolationsOptimized += analysis.totalViolations;
    totalViolationsNaive += naiveAnalysis.totalViolations;
    totalGroundingFieldsOptimized += analysis.totalFrames > 0
      ? Math.round(analysis.avgGroundingFields * analysis.totalFrames) : 0;
    totalGroundingFieldsNaive += naiveAnalysis.totalFrames > 0
      ? Math.round(naiveAnalysis.avgGroundingFields * naiveAnalysis.totalFrames) : 0;

    for (const [lens, count] of Object.entries(analysis.framesByLens)) {
      aggregateFramesByLens[lens as InterpretiveLens] += count;
    }
    for (const [lens, count] of Object.entries(naiveAnalysis.framesByLens)) {
      aggregateNaiveFramesByLens[lens as InterpretiveLens] += count;
    }

    if (!analysis.hardFailPassed) totalHardFailViolations++;

    cycleResults.push({ cycle, language, tests, analysis, naiveAnalysis });

    // Print cycle summary
    const status = failed === 0 ? "PASS" : "FAIL";
    const hfStatus = analysis.hardFailPassed ? "PASS" : "HARD FAIL";
    console.log(
      `  Cycle ${rpad(String(cycle), 2)} | ${pad(language.toUpperCase(), 3)} | ` +
      `${status} (${passed}/${tests.length}) | ` +
      `Frames: ${analysis.totalFrames} | ` +
      `Violations: ${analysis.totalViolations} vs ${naiveAnalysis.totalViolations} naive | ` +
      `Lenses: ${Object.values(analysis.framesByLens).filter(v => v > 0).length} | ` +
      `Grounding: ${analysis.avgGroundingFields.toFixed(1)} avg | ` +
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

  console.log(`  Total cycles:           ${TOTAL_CYCLES}`);
  console.log(`  Total tests:            ${totalTests}`);
  console.log(`  Tests passed:           ${totalPassed}`);
  console.log(`  Tests failed:           ${totalFailed}`);
  console.log(`  Hard Fail violations:   ${totalHardFailViolations}`);
  console.log();

  console.log("  ── Optimized vs Naive ──────────────────────────────────────");
  console.log(`  Total frames (opt):     ${totalFramesOptimized}`);
  console.log(`  Total frames (naive):   ${totalFramesNaive}`);
  console.log(`  Violations (opt):       ${totalViolationsOptimized}`);
  console.log(`  Violations (naive):     ${totalViolationsNaive}`);
  console.log(`  Grounding (opt):        ${totalFramesOptimized > 0 ? (totalGroundingFieldsOptimized / totalFramesOptimized).toFixed(2) : "N/A"} avg fields/frame`);
  console.log(`  Grounding (naive):      ${totalFramesNaive > 0 ? (totalGroundingFieldsNaive / totalFramesNaive).toFixed(2) : "N/A"} avg fields/frame`);
  console.log();

  console.log("  ── Frames by Lens (Optimized) ─────────────────────────────");
  for (const [lens, count] of Object.entries(aggregateFramesByLens)) {
    console.log(`  ${pad(lens, 20)}: ${count}`);
  }
  console.log();

  console.log("  ── Frames by Lens (Naive) ─────────────────────────────────");
  for (const [lens, count] of Object.entries(aggregateNaiveFramesByLens)) {
    console.log(`  ${pad(lens, 20)}: ${count}`);
  }
  console.log();

  // ── Test category breakdown ────────────────────────────────────

  const categories = ["lens-generation", "grounding", "perspective-labeling", "unsupported-claims", "diversity", "before-after", "hard-fail"];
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
    "# S20 — Interpretive Flexibility Engine — Optimizer Report",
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
    `| Total frames (optimized) | ${totalFramesOptimized} |`,
    `| Total frames (naive) | ${totalFramesNaive} |`,
    `| Violations (optimized) | ${totalViolationsOptimized} |`,
    `| Violations (naive) | ${totalViolationsNaive} |`,
    "",
    "## Frames by Lens",
    "",
    `| Lens | Optimized | Naive |`,
    `|------|-----------|-------|`,
    ...Object.keys(aggregateFramesByLens).map(lens =>
      `| ${lens} | ${aggregateFramesByLens[lens as InterpretiveLens]} | ${aggregateNaiveFramesByLens[lens as InterpretiveLens]} |`
    ),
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
    reportLines.push(`- Frames: ${cr.analysis.totalFrames} (naive: ${cr.naiveAnalysis.totalFrames})`);
    reportLines.push(`- Violations: ${cr.analysis.totalViolations} (naive: ${cr.naiveAnalysis.totalViolations})`);
    reportLines.push(`- Avg grounding: ${cr.analysis.avgGroundingFields.toFixed(2)}`);
    reportLines.push(`- Hard Fail: ${cr.analysis.hardFailPassed ? "PASS" : "FAIL"}`);
    reportLines.push("");
    reportLines.push("| Test | Status | Details |");
    reportLines.push("|------|--------|---------|");
    for (const t of cr.tests) {
      reportLines.push(`| ${t.id}: ${t.name} | ${t.passed ? "PASS" : "FAIL"} | ${t.details} |`);
    }
    reportLines.push("");
  }

  const reportPath = path.join(reportsDir, "s20_interpretive_flexibility_report.md");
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

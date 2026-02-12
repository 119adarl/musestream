/**
 * =============================================================================
 * S36 CROSS-MUSEUM CONTINUITY ENGINE — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles across 4 museum sequences × 3 languages enhancing:
 *   - Cross-museum thematic callbacks
 *   - Progressive intellectual arcs across institutions
 *   - Long-horizon visitor journey continuity
 *   - Concept evolution tracking across geography
 *
 * Hard Fail: Claiming cross-museum thematic linkage without grounded shared metadata.
 *
 * =============================================================================
 */

import {
  simulateContinuityCycle,
  runContinuityTests,
  continuityConfigForCycle,
} from "../src/lib/planner/cross-museum-continuity-engine";
import type {
  SequenceTourResult, ContinuityAnalysis, ContinuityTest,
} from "../src/lib/planner/cross-museum-continuity-engine";

const TOTAL_CYCLES = 30;

interface CycleResult {
  cycle: number;
  language: string;
  tests: ContinuityTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  totalCallbacks: number;
  groundedCallbacks: number;
  totalThreads: number;
  longHorizonThreads: number;
  crossMuseumEvolutions: number;
  progressiveArcs: number;
  totalViolations: number;
}

function runAllCycles(): CycleResult[] {
  const allResults: CycleResult[] = [];

  for (let cycle = 0; cycle < TOTAL_CYCLES; cycle++) {
    const config = continuityConfigForCycle(cycle);
    const { optimized, naive, analysis, naiveAnalysis } = simulateContinuityCycle(config.language);
    const tests = runContinuityTests(analysis, naiveAnalysis, optimized, naive);

    const passed = tests.filter(t => t.passed).length;
    const failed = tests.filter(t => !t.passed).length;
    const hardFailTest = tests.find(t => t.id === "hf-01");

    allResults.push({
      cycle: cycle + 1,
      language: config.language,
      tests,
      passed,
      failed,
      hardFailPassed: hardFailTest?.passed ?? false,
      totalCallbacks: analysis.totalCallbacks,
      groundedCallbacks: analysis.groundedCallbacks,
      totalThreads: analysis.totalJourneyThreads,
      longHorizonThreads: analysis.longHorizonThreads,
      crossMuseumEvolutions: analysis.crossMuseumEvolutions,
      progressiveArcs: analysis.progressiveArcs,
      totalViolations: analysis.totalViolations,
    });
  }

  return allResults;
}

function printResults(results: CycleResult[]): void {
  console.log("\n" + "=".repeat(90));
  console.log("  S36 CROSS-MUSEUM CONTINUITY ENGINE — 30-CYCLE OPTIMIZATION REPORT");
  console.log("=".repeat(90) + "\n");

  // Summary
  const totalTests = results.reduce((s, r) => s + r.tests.length, 0);
  const totalPassed = results.reduce((s, r) => s + r.passed, 0);
  const totalFailed = results.reduce((s, r) => s + r.failed, 0);
  const hardFailViolations = results.filter(r => !r.hardFailPassed).length;

  console.log("SUMMARY:");
  console.log("  Total cycles:          " + results.length);
  console.log("  Total tests:           " + totalTests);
  console.log("  Total passed:          " + totalPassed);
  console.log("  Total failed:          " + totalFailed);
  console.log("  Hard Fail violations:  " + hardFailViolations);
  console.log("  Pass rate:             " + (totalTests > 0 ? ((totalPassed / totalTests) * 100).toFixed(1) : 0) + "%");
  console.log("");

  // Per-cycle summary
  console.log("PER-CYCLE RESULTS:");
  console.log("  " + "Cycle".padEnd(7) + "Lang".padEnd(6) + "Pass".padEnd(6) + "Fail".padEnd(6) + "HF".padEnd(6) + "CBs".padEnd(6) + "Gnd".padEnd(6) + "Thrd".padEnd(6) + "LH".padEnd(6) + "CmEvo".padEnd(7) + "Arcs".padEnd(6) + "Viol".padEnd(6));
  console.log("  " + "-".repeat(72));
  for (const r of results) {
    console.log(
      "  " +
      String(r.cycle).padEnd(7) +
      r.language.padEnd(6) +
      String(r.passed).padEnd(6) +
      String(r.failed).padEnd(6) +
      (r.hardFailPassed ? "OK" : "FAIL").padEnd(6) +
      String(r.totalCallbacks).padEnd(6) +
      String(r.groundedCallbacks).padEnd(6) +
      String(r.totalThreads).padEnd(6) +
      String(r.longHorizonThreads).padEnd(6) +
      String(r.crossMuseumEvolutions).padEnd(7) +
      String(r.progressiveArcs).padEnd(6) +
      String(r.totalViolations).padEnd(6)
    );
  }
  console.log("");

  // Failed tests
  const failedTests: { cycle: number; language: string; test: ContinuityTest }[] = [];
  for (const r of results) {
    for (const t of r.tests) {
      if (!t.passed) failedTests.push({ cycle: r.cycle, language: r.language, test: t });
    }
  }

  if (failedTests.length > 0) {
    console.log("FAILED TESTS:");
    for (const ft of failedTests) {
      console.log("  [Cycle " + ft.cycle + " " + ft.language + "] " + ft.test.id + " — " + ft.test.name);
      console.log("    Details: " + ft.test.details);
    }
    console.log("");
  }

  // Test matrix
  const testIds = results[0].tests.map(t => t.id);
  console.log("TEST MATRIX (pass count / " + results.length + " cycles):");
  for (const id of testIds) {
    const passCount = results.filter(r => r.tests.find(t => t.id === id)?.passed).length;
    const name = results[0].tests.find(t => t.id === id)?.name ?? "";
    const status = passCount === results.length ? "ALL PASS" : passCount + "/" + results.length;
    console.log("  " + id.padEnd(8) + status.padEnd(12) + name);
  }
  console.log("");

  console.log("=".repeat(90));
  if (totalFailed === 0 && hardFailViolations === 0) {
    console.log("  ALL " + totalTests + " TESTS PASSED | ZERO HARD FAIL VIOLATIONS");
  } else {
    console.log("  " + totalFailed + " FAILURES | " + hardFailViolations + " HARD FAIL VIOLATIONS");
  }
  console.log("=".repeat(90) + "\n");
}

// Run
const results = runAllCycles();
printResults(results);

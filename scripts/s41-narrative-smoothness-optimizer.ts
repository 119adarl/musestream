/**
 * =============================================================================
 * S41 NARRATIVE SMOOTHNESS & IMMERSIVE FLOW — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles across EN / ES / HE.
 * Each cycle generates a naive tour (with deliberate issues) and an optimized
 * tour, then measures improvements and checks hard fail conditions.
 *
 * Hard Fail:
 *   1. Mechanical phrasing patterns repeat >3 times in a tour
 *   2. Tone shifts without narrative justification
 *
 * =============================================================================
 */

import {
  simulateSmoothnessCycle,
  runSmoothnessTests,
  smoothnessConfigForCycle,
} from "../src/lib/planner/narrative-smoothness-engine";
import type {
  SmoothnessAnalysis, SmoothnessTest,
} from "../src/lib/planner/narrative-smoothness-engine";

const TOTAL_CYCLES = 30;

interface CycleResult {
  cycle: number;
  language: string;
  tests: SmoothnessTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  // Before metrics
  beforeStiffness: number;
  beforeSignposts: number;
  beforeMechanical: number;
  beforeUnjustifiedShifts: number;
  // After metrics
  afterStiffness: number;
  afterSignposts: number;
  afterMechanical: number;
  afterUnjustifiedShifts: number;
  // Enhancement metrics
  callbacksInserted: number;
  transitionsImproved: number;
}

function runAllCycles(): CycleResult[] {
  const allResults: CycleResult[] = [];

  for (let cycle = 0; cycle < TOTAL_CYCLES; cycle++) {
    const config = smoothnessConfigForCycle(cycle);
    const { analysis } = simulateSmoothnessCycle(cycle);
    const tests = runSmoothnessTests(analysis);

    const passed = tests.filter(t => t.passed).length;
    const failed = tests.filter(t => !t.passed).length;
    const hf01 = tests.find(t => t.id === "hf-01");
    const hf02 = tests.find(t => t.id === "hf-02");
    const hardFailPassed = (hf01?.passed ?? false) && (hf02?.passed ?? false);

    allResults.push({
      cycle: cycle + 1,
      language: config.language,
      tests,
      passed,
      failed,
      hardFailPassed,
      beforeStiffness: analysis.beforeEval.avgStiffness,
      beforeSignposts: analysis.beforeEval.signpostCount,
      beforeMechanical: analysis.beforeEval.mechanicalRepetitions.filter(r => r.isHardFail).length,
      beforeUnjustifiedShifts: analysis.beforeEval.unjustifiedTonalShifts.length,
      afterStiffness: analysis.afterEval.avgStiffness,
      afterSignposts: analysis.afterEval.signpostCount,
      afterMechanical: analysis.afterEval.mechanicalRepetitions.filter(r => r.isHardFail).length,
      afterUnjustifiedShifts: analysis.afterEval.unjustifiedTonalShifts.length,
      callbacksInserted: analysis.enhancement.callbacksInserted,
      transitionsImproved: analysis.enhancement.transitionsImproved,
    });
  }

  return allResults;
}

function printResults(results: CycleResult[]): void {
  console.log("\n" + "=".repeat(120));
  console.log("  S41 NARRATIVE SMOOTHNESS & IMMERSIVE FLOW POLISHER — 30-CYCLE OPTIMIZATION REPORT");
  console.log("=".repeat(120) + "\n");

  const totalTests = results.reduce((s, r) => s + r.tests.length, 0);
  const totalPassed = results.reduce((s, r) => s + r.passed, 0);
  const totalFailed = results.reduce((s, r) => s + r.failed, 0);
  const hardFailViolations = results.filter(r => !r.hardFailPassed).length;

  console.log("SUMMARY:");
  console.log("  Total cycles:            " + results.length);
  console.log("  Total tests:             " + totalTests);
  console.log("  Total passed:            " + totalPassed);
  console.log("  Total failed:            " + totalFailed);
  console.log("  Hard Fail violations:    " + hardFailViolations);
  console.log("  Pass rate:               " + (totalTests > 0 ? ((totalPassed / totalTests) * 100).toFixed(1) : 0) + "%");
  console.log("");

  console.log("BEFORE vs AFTER COMPARISON (averages across all cycles):");
  const avgBeforeStiff = results.reduce((s, r) => s + r.beforeStiffness, 0) / results.length;
  const avgAfterStiff = results.reduce((s, r) => s + r.afterStiffness, 0) / results.length;
  const avgBeforeSP = results.reduce((s, r) => s + r.beforeSignposts, 0) / results.length;
  const avgAfterSP = results.reduce((s, r) => s + r.afterSignposts, 0) / results.length;
  const avgBeforeMech = results.reduce((s, r) => s + r.beforeMechanical, 0) / results.length;
  const avgAfterMech = results.reduce((s, r) => s + r.afterMechanical, 0) / results.length;
  const avgBeforeUTS = results.reduce((s, r) => s + r.beforeUnjustifiedShifts, 0) / results.length;
  const avgAfterUTS = results.reduce((s, r) => s + r.afterUnjustifiedShifts, 0) / results.length;

  console.log("  " + "Metric".padEnd(30) + "BEFORE".padEnd(12) + "AFTER".padEnd(12) + "IMPROVEMENT");
  console.log("  " + "-".repeat(66));
  console.log("  " + "Avg stiffness".padEnd(30) + avgBeforeStiff.toFixed(3).padEnd(12) + avgAfterStiff.toFixed(3).padEnd(12) + ((avgBeforeStiff > 0 ? ((avgBeforeStiff - avgAfterStiff) / avgBeforeStiff * 100) : 0).toFixed(1) + "%"));
  console.log("  " + "Avg signposts".padEnd(30) + avgBeforeSP.toFixed(1).padEnd(12) + avgAfterSP.toFixed(1).padEnd(12) + ((avgBeforeSP > 0 ? ((avgBeforeSP - avgAfterSP) / avgBeforeSP * 100) : 100).toFixed(1) + "%"));
  console.log("  " + "Mechanical hard-fail patterns".padEnd(30) + avgBeforeMech.toFixed(1).padEnd(12) + avgAfterMech.toFixed(1).padEnd(12) + ((avgBeforeMech > 0 ? ((avgBeforeMech - avgAfterMech) / avgBeforeMech * 100) : 100).toFixed(1) + "%"));
  console.log("  " + "Unjustified tonal shifts".padEnd(30) + avgBeforeUTS.toFixed(1).padEnd(12) + avgAfterUTS.toFixed(1).padEnd(12) + ((avgBeforeUTS > 0 ? ((avgBeforeUTS - avgAfterUTS) / avgBeforeUTS * 100) : 100).toFixed(1) + "%"));
  console.log("");

  console.log("PER-CYCLE RESULTS:");
  console.log("  " +
    "Cyc".padEnd(5) + "Lang".padEnd(6) + "P".padEnd(4) + "F".padEnd(4) + "HF".padEnd(6) +
    "Stiff".padEnd(8) + "SP".padEnd(5) + "Mech".padEnd(6) + "UTS".padEnd(5) +
    "CB".padEnd(5) + "TrI".padEnd(5)
  );
  console.log("  " + "-".repeat(53));

  for (const r of results) {
    console.log(
      "  " +
      String(r.cycle).padEnd(5) +
      r.language.padEnd(6) +
      String(r.passed).padEnd(4) +
      String(r.failed).padEnd(4) +
      (r.hardFailPassed ? "OK" : "FAIL").padEnd(6) +
      r.afterStiffness.toFixed(3).padEnd(8) +
      String(r.afterSignposts).padEnd(5) +
      String(r.afterMechanical).padEnd(6) +
      String(r.afterUnjustifiedShifts).padEnd(5) +
      String(r.callbacksInserted).padEnd(5) +
      String(r.transitionsImproved).padEnd(5)
    );
  }
  console.log("");

  // Failed tests
  const failedTests: { cycle: number; language: string; test: SmoothnessTest }[] = [];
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

  console.log("=".repeat(120));
  if (totalFailed === 0 && hardFailViolations === 0) {
    console.log("  ALL " + totalTests + " TESTS PASSED | ZERO HARD FAIL VIOLATIONS");
  } else {
    console.log("  " + totalFailed + " FAILURES | " + hardFailViolations + " HARD FAIL VIOLATIONS");
  }
  console.log("=".repeat(120) + "\n");
}

const results = runAllCycles();
printResults(results);

/**
 * =============================================================================
 * S35 VISITOR COGNITIVE MODELING ENGINE — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles across 5 visitor types × 3 languages enhancing:
 *   - Dynamic visitor profile vector
 *   - Adaptive pacing, abstraction, question difficulty, reflection depth
 *   - Integration with S21/S19/S23
 *
 * Hard Fail: Abrupt behavioral shifts mid-tour without gradual adaptation.
 *
 * =============================================================================
 */

import {
  simulateCognitiveCycle,
  analyzeCognitiveTours,
  runCognitiveTests,
  cognitiveConfigForCycle,
} from "../src/lib/planner/visitor-cognitive-modeling-engine";
import type {
  CognitiveTourResult, CognitiveAnalysis, CognitiveTest,
} from "../src/lib/planner/visitor-cognitive-modeling-engine";

const TOTAL_CYCLES = 30;

interface CycleResult {
  cycle: number;
  language: string;
  tests: CognitiveTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  totalStops: number;
  totalViolations: number;
  avgPacing: number;
  avgAbstraction: number;
  avgQuestionDifficulty: number;
  avgReflectionDepth: number;
}

function runAllCycles(): CycleResult[] {
  const allResults: CycleResult[] = [];

  for (let cycle = 0; cycle < TOTAL_CYCLES; cycle++) {
    const config = cognitiveConfigForCycle(cycle);
    const { optimized, naive, analysis, naiveAnalysis } = simulateCognitiveCycle(config.language);
    const tests = runCognitiveTests(analysis, naiveAnalysis, optimized, naive);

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
      totalStops: analysis.totalStops,
      totalViolations: analysis.totalViolations,
      avgPacing: analysis.avgPacing,
      avgAbstraction: analysis.avgAbstraction,
      avgQuestionDifficulty: analysis.avgQuestionDifficulty,
      avgReflectionDepth: analysis.avgReflectionDepth,
    });
  }

  return allResults;
}

function printResults(results: CycleResult[]): void {
  console.log("\n" + "=".repeat(80));
  console.log("  S35 VISITOR COGNITIVE MODELING ENGINE — 30-CYCLE OPTIMIZATION REPORT");
  console.log("=".repeat(80) + "\n");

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
  console.log("  " + "Cycle".padEnd(7) + "Lang".padEnd(6) + "Pass".padEnd(6) + "Fail".padEnd(6) + "HF".padEnd(6) + "Stops".padEnd(7) + "Viol".padEnd(6) + "Pace".padEnd(8) + "Abstr".padEnd(8) + "Quest".padEnd(8) + "Refl".padEnd(8));
  console.log("  " + "-".repeat(76));
  for (const r of results) {
    console.log(
      "  " +
      String(r.cycle).padEnd(7) +
      r.language.padEnd(6) +
      String(r.passed).padEnd(6) +
      String(r.failed).padEnd(6) +
      (r.hardFailPassed ? "OK" : "FAIL").padEnd(6) +
      String(r.totalStops).padEnd(7) +
      String(r.totalViolations).padEnd(6) +
      r.avgPacing.toFixed(3).padEnd(8) +
      r.avgAbstraction.toFixed(3).padEnd(8) +
      r.avgQuestionDifficulty.toFixed(3).padEnd(8) +
      r.avgReflectionDepth.toFixed(3).padEnd(8)
    );
  }
  console.log("");

  // Test details for failed tests
  const failedTests: { cycle: number; language: string; test: CognitiveTest }[] = [];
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

  // Test matrix: show which tests pass across all cycles
  const testIds = results[0].tests.map(t => t.id);
  console.log("TEST MATRIX (pass count / " + results.length + " cycles):");
  for (const id of testIds) {
    const passCount = results.filter(r => r.tests.find(t => t.id === id)?.passed).length;
    const name = results[0].tests.find(t => t.id === id)?.name ?? "";
    const status = passCount === results.length ? "ALL PASS" : passCount + "/" + results.length;
    console.log("  " + id.padEnd(8) + status.padEnd(12) + name);
  }
  console.log("");

  console.log("=".repeat(80));
  if (totalFailed === 0 && hardFailViolations === 0) {
    console.log("  ALL " + totalTests + " TESTS PASSED | ZERO HARD FAIL VIOLATIONS");
  } else {
    console.log("  " + totalFailed + " FAILURES | " + hardFailViolations + " HARD FAIL VIOLATIONS");
  }
  console.log("=".repeat(80) + "\n");
}

// Run
const results = runAllCycles();
printResults(results);

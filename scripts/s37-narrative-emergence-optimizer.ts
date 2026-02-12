/**
 * =============================================================================
 * S37 NARRATIVE EMERGENCE ENGINE — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles measuring:
 *   - Template entropy
 *   - Structural novelty score
 *   - Semantic compression vs richness ratio
 *   - Reflection uniqueness per tour
 *
 * Enhances:
 *   - Constrained micro-variation within grounded data
 *   - Dynamic metaphor pools tied to exhibit metadata
 *   - Adaptive rhetorical pacing
 *
 * Hard Fail: Creative flourish introducing non-grounded facts.
 *
 * =============================================================================
 */

import {
  simulateEmergenceCycle,
  runEmergenceTests,
  emergenceConfigForCycle,
} from "../src/lib/planner/narrative-emergence-engine";
import type {
  EmergenceTourResult, EmergenceAnalysis, EmergenceTest,
} from "../src/lib/planner/narrative-emergence-engine";

const TOTAL_CYCLES = 30;

interface CycleResult {
  cycle: number;
  language: string;
  tests: EmergenceTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  avgEntropy: number;
  avgNovelty: number;
  avgBalance: number;
  avgReflection: number;
  totalMetaphors: number;
  groundedMetaphors: number;
  totalViolations: number;
}

function runAllCycles(): CycleResult[] {
  const allResults: CycleResult[] = [];

  for (let cycle = 0; cycle < TOTAL_CYCLES; cycle++) {
    const config = emergenceConfigForCycle(cycle);
    const { optimized, naive, analysis, naiveAnalysis } = simulateEmergenceCycle(config.language);
    const tests = runEmergenceTests(analysis, naiveAnalysis, optimized, naive);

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
      avgEntropy: analysis.avgTemplateEntropy,
      avgNovelty: analysis.avgStructuralNovelty,
      avgBalance: analysis.avgCompressionBalance,
      avgReflection: analysis.avgReflectionUniqueness,
      totalMetaphors: analysis.totalMetaphors,
      groundedMetaphors: analysis.groundedMetaphors,
      totalViolations: analysis.totalViolations,
    });
  }

  return allResults;
}

function printResults(results: CycleResult[]): void {
  console.log("\n" + "=".repeat(95));
  console.log("  S37 NARRATIVE EMERGENCE ENGINE — 30-CYCLE OPTIMIZATION REPORT");
  console.log("=".repeat(95) + "\n");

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
  console.log("  " + "Cyc".padEnd(5) + "Lang".padEnd(6) + "Pass".padEnd(6) + "Fail".padEnd(6) + "HF".padEnd(6) + "Entropy".padEnd(9) + "Novelty".padEnd(9) + "Balance".padEnd(9) + "Reflect".padEnd(9) + "Meta".padEnd(6) + "Gnd".padEnd(6) + "Viol".padEnd(6));
  console.log("  " + "-".repeat(81));
  for (const r of results) {
    console.log(
      "  " +
      String(r.cycle).padEnd(5) +
      r.language.padEnd(6) +
      String(r.passed).padEnd(6) +
      String(r.failed).padEnd(6) +
      (r.hardFailPassed ? "OK" : "FAIL").padEnd(6) +
      r.avgEntropy.toFixed(3).padEnd(9) +
      r.avgNovelty.toFixed(3).padEnd(9) +
      r.avgBalance.toFixed(3).padEnd(9) +
      r.avgReflection.toFixed(3).padEnd(9) +
      String(r.totalMetaphors).padEnd(6) +
      String(r.groundedMetaphors).padEnd(6) +
      String(r.totalViolations).padEnd(6)
    );
  }
  console.log("");

  // Failed tests
  const failedTests: { cycle: number; language: string; test: EmergenceTest }[] = [];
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

  console.log("=".repeat(95));
  if (totalFailed === 0 && hardFailViolations === 0) {
    console.log("  ALL " + totalTests + " TESTS PASSED | ZERO HARD FAIL VIOLATIONS");
  } else {
    console.log("  " + totalFailed + " FAILURES | " + hardFailViolations + " HARD FAIL VIOLATIONS");
  }
  console.log("=".repeat(95) + "\n");
}

// Run
const results = runAllCycles();
printResults(results);

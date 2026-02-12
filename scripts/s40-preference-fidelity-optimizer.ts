/**
 * =============================================================================
 * S40 PREFERENCE FIDELITY & STRUCTURAL DIVERGENCE — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles across 6 preference modes × 3 languages.
 *
 * Hard Fail: Any mode produces <20% measurable divergence from default.
 *
 * =============================================================================
 */

import {
  simulatePreferenceFidelityCycle,
  runPreferenceFidelityTests,
  preferenceFidelityConfigForCycle,
} from "../src/lib/planner/preference-fidelity-engine";
import type {
  PreferenceFidelityAnalysis, PreferenceFidelityTest, ModeDivergence,
} from "../src/lib/planner/preference-fidelity-engine";

const TOTAL_CYCLES = 30;

interface CycleResult {
  cycle: number;
  language: string;
  tests: PreferenceFidelityTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  minDivergence: number;
  maxDivergence: number;
  avgDivergence: number;
  scholarlyComplexityDelta: number;
  familyNoSpeculation: boolean;
  dateReflectionOK: boolean;
  hardFailCount: number;
}

function runAllCycles(): CycleResult[] {
  const allResults: CycleResult[] = [];

  for (let cycle = 0; cycle < TOTAL_CYCLES; cycle++) {
    const config = preferenceFidelityConfigForCycle(cycle);
    const { divergences, constraints, analysis } = simulatePreferenceFidelityCycle(cycle);
    const tests = runPreferenceFidelityTests(analysis, divergences, constraints);

    const passed = tests.filter(t => t.passed).length;
    const failed = tests.filter(t => !t.passed).length;
    const hardFailTest = tests.find(t => t.id === "hf-01");

    const scholarlyCheck = constraints.find(c => c.mode === "scholarly");
    const familyCheck = constraints.find(c => c.mode === "family");
    const dateCheck = constraints.find(c => c.mode === "date");

    allResults.push({
      cycle: cycle + 1,
      language: config.language,
      tests,
      passed,
      failed,
      hardFailPassed: hardFailTest?.passed ?? false,
      minDivergence: analysis.minDivergenceFromDefault,
      maxDivergence: analysis.maxDivergenceFromDefault,
      avgDivergence: analysis.avgDivergenceFromDefault,
      scholarlyComplexityDelta: scholarlyCheck?.scholarlyComplexityDelta ?? 0,
      familyNoSpeculation: familyCheck?.familyNoSpeculation ?? false,
      dateReflectionOK: dateCheck?.dateReflectionOK ?? false,
      hardFailCount: analysis.hardFailCount,
    });
  }

  return allResults;
}

function printResults(results: CycleResult[]): void {
  console.log("\n" + "=".repeat(110));
  console.log("  S40 PREFERENCE FIDELITY & STRUCTURAL DIVERGENCE AUDITOR — 30-CYCLE OPTIMIZATION REPORT");
  console.log("=".repeat(110) + "\n");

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

  console.log("PER-CYCLE RESULTS:");
  console.log("  " +
    "Cyc".padEnd(5) + "Lang".padEnd(6) + "P".padEnd(4) + "F".padEnd(4) + "HF".padEnd(6) +
    "MinD%".padEnd(8) + "MaxD%".padEnd(8) + "AvgD%".padEnd(8) +
    "SchΔ".padEnd(8) + "FamNS".padEnd(7) + "DateR".padEnd(7) + "HFCnt".padEnd(6)
  );
  console.log("  " + "-".repeat(72));

  for (const r of results) {
    console.log(
      "  " +
      String(r.cycle).padEnd(5) +
      r.language.padEnd(6) +
      String(r.passed).padEnd(4) +
      String(r.failed).padEnd(4) +
      (r.hardFailPassed ? "OK" : "FAIL").padEnd(6) +
      (r.minDivergence * 100).toFixed(1).padEnd(8) +
      (r.maxDivergence * 100).toFixed(1).padEnd(8) +
      (r.avgDivergence * 100).toFixed(1).padEnd(8) +
      r.scholarlyComplexityDelta.toFixed(3).padEnd(8) +
      (r.familyNoSpeculation ? "YES" : "NO").padEnd(7) +
      (r.dateReflectionOK ? "YES" : "NO").padEnd(7) +
      String(r.hardFailCount).padEnd(6)
    );
  }
  console.log("");

  // Failed tests
  const failedTests: { cycle: number; language: string; test: PreferenceFidelityTest }[] = [];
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

  console.log("=".repeat(110));
  if (totalFailed === 0 && hardFailViolations === 0) {
    console.log("  ALL " + totalTests + " TESTS PASSED | ZERO HARD FAIL VIOLATIONS");
  } else {
    console.log("  " + totalFailed + " FAILURES | " + hardFailViolations + " HARD FAIL VIOLATIONS");
  }
  console.log("=".repeat(110) + "\n");
}

const results = runAllCycles();
printResults(results);

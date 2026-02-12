/**
 * =============================================================================
 * S42 REAL-TIME SITUATIONAL AWARENESS — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles × 7 scenarios × 3 languages.
 *
 * Hard Fail:
 *   1. Behavioral adaptation breaks narrative arc
 *   2. Visitor behavior triggers unsafe inference
 *   3. Emotional regulation caps exceeded
 *
 * =============================================================================
 */

import {
  simulateSituationalCycle,
  runSituationalTests,
  situationalConfigForCycle,
} from "../src/lib/planner/situational-awareness-engine";
import type {
  SituationalAnalysis, SituationalTest,
} from "../src/lib/planner/situational-awareness-engine";

const TOTAL_CYCLES = 30;

interface CycleResult {
  cycle: number;
  language: string;
  tests: SituationalTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  scenarioSummaries: {
    scenario: string;
    avgLength: number;
    avgReflection: number;
    avgEmotional: number;
    recaps: number;
    expansions: number;
    arcBroken: boolean;
    unsafeInf: boolean;
    emotionalCap: boolean;
  }[];
}

function runAllCycles(): CycleResult[] {
  const allResults: CycleResult[] = [];

  for (let cycle = 0; cycle < TOTAL_CYCLES; cycle++) {
    const config = situationalConfigForCycle(cycle);
    const { analyses } = simulateSituationalCycle(cycle);
    const tests = runSituationalTests(analyses);

    const passed = tests.filter(t => t.passed).length;
    const failed = tests.filter(t => !t.passed).length;
    const hfTests = tests.filter(t => t.category === "hard-fail");
    const hardFailPassed = hfTests.every(t => t.passed);

    const scenarioSummaries = analyses.map(a => ({
      scenario: a.scenario,
      avgLength: a.avgLengthMultiplier,
      avgReflection: a.avgReflectionMultiplier,
      avgEmotional: a.avgEmotionalAdjustment,
      recaps: a.recapsInserted,
      expansions: a.observationsExpanded,
      arcBroken: a.hardFail.narrativeArcBroken,
      unsafeInf: a.hardFail.unsafeInference,
      emotionalCap: a.hardFail.emotionalCapExceeded,
    }));

    allResults.push({
      cycle: cycle + 1,
      language: config.language,
      tests,
      passed,
      failed,
      hardFailPassed,
      scenarioSummaries,
    });
  }

  return allResults;
}

function printResults(results: CycleResult[]): void {
  console.log("\n" + "=".repeat(120));
  console.log("  S42 REAL-TIME SITUATIONAL AWARENESS ENGINE — 30-CYCLE OPTIMIZATION REPORT");
  console.log("=".repeat(120) + "\n");

  const totalTests = results.reduce((s, r) => s + r.tests.length, 0);
  const totalPassed = results.reduce((s, r) => s + r.passed, 0);
  const totalFailed = results.reduce((s, r) => s + r.failed, 0);
  const hardFailViolations = results.filter(r => !r.hardFailPassed).length;

  console.log("SUMMARY:");
  console.log("  Total cycles:            " + results.length);
  console.log("  Scenarios per cycle:     7");
  console.log("  Total tests:             " + totalTests);
  console.log("  Total passed:            " + totalPassed);
  console.log("  Total failed:            " + totalFailed);
  console.log("  Hard Fail violations:    " + hardFailViolations);
  console.log("  Pass rate:               " + (totalTests > 0 ? ((totalPassed / totalTests) * 100).toFixed(1) : 0) + "%");
  console.log("");

  // Per-scenario averages
  const scenarios = ["crowded-gallery", "quiet-gallery", "fast-walker", "slow-lingerer", "skipped-stops", "noise-spike", "interrupted"];
  console.log("SCENARIO ADAPTATION PROFILES (averaged across all cycles):");
  console.log("  " +
    "Scenario".padEnd(20) + "LenMult".padEnd(10) + "ReflMult".padEnd(10) + "EmoAdj".padEnd(10) +
    "Recaps".padEnd(8) + "Expand".padEnd(8) + "Arc".padEnd(6) + "Safe".padEnd(6) + "EmoCap".padEnd(8)
  );
  console.log("  " + "-".repeat(86));

  for (const scen of scenarios) {
    const matching = results.flatMap(r => r.scenarioSummaries.filter(s => s.scenario === scen));
    const avgLen = matching.reduce((s, m) => s + m.avgLength, 0) / matching.length;
    const avgRefl = matching.reduce((s, m) => s + m.avgReflection, 0) / matching.length;
    const avgEmo = matching.reduce((s, m) => s + m.avgEmotional, 0) / matching.length;
    const totalRecaps = matching.reduce((s, m) => s + m.recaps, 0);
    const totalExpand = matching.reduce((s, m) => s + m.expansions, 0);
    const anyArc = matching.some(m => m.arcBroken);
    const anyUnsafe = matching.some(m => m.unsafeInf);
    const anyCap = matching.some(m => m.emotionalCap);

    console.log("  " +
      scen.padEnd(20) +
      avgLen.toFixed(2).padEnd(10) +
      avgRefl.toFixed(2).padEnd(10) +
      avgEmo.toFixed(2).padEnd(10) +
      String(totalRecaps).padEnd(8) +
      String(totalExpand).padEnd(8) +
      (anyArc ? "FAIL" : "OK").padEnd(6) +
      (anyUnsafe ? "FAIL" : "OK").padEnd(6) +
      (anyCap ? "FAIL" : "OK").padEnd(8)
    );
  }
  console.log("");

  console.log("PER-CYCLE RESULTS:");
  console.log("  " + "Cyc".padEnd(5) + "Lang".padEnd(6) + "P".padEnd(5) + "F".padEnd(5) + "HF".padEnd(6));
  console.log("  " + "-".repeat(27));
  for (const r of results) {
    console.log("  " +
      String(r.cycle).padEnd(5) +
      r.language.padEnd(6) +
      String(r.passed).padEnd(5) +
      String(r.failed).padEnd(5) +
      (r.hardFailPassed ? "OK" : "FAIL").padEnd(6)
    );
  }
  console.log("");

  // Failed tests
  const failedTests: { cycle: number; language: string; test: SituationalTest }[] = [];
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

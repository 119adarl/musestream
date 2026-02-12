/**
 * =============================================================================
 * S38 AUDIO-TIME SYNCHRONIZATION ENGINE — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles across:
 *   - 6-stop and 13-stop tours
 *   - EN / ES / HE
 *   - Solo / Family / Scholarly modes
 *
 * Hard Fail: Stop >10% deviation, breath-unfriendly, reflection overlap.
 *
 * =============================================================================
 */

import {
  simulateAudioSyncCycle,
  runAudioSyncTests,
  audioSyncConfigForCycle,
} from "../src/lib/planner/audio-time-sync-engine";
import type {
  AudioSyncTourResult, AudioSyncAnalysis, AudioSyncTest,
} from "../src/lib/planner/audio-time-sync-engine";

const TOTAL_CYCLES = 30;

interface CycleResult {
  cycle: number;
  language: string;
  tests: AudioSyncTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  totalStops: number;
  avgDeviation: number;
  maxDeviation: number;
  toleranceRate: number;
  oversizedBreath: number;
  midSentencePauses: number;
  tripleStacked: number;
  reflectionOverflows: number;
  optimizations: number;
}

function runAllCycles(): CycleResult[] {
  const allResults: CycleResult[] = [];

  for (let cycle = 0; cycle < TOTAL_CYCLES; cycle++) {
    const config = audioSyncConfigForCycle(cycle);
    const { optimized, naive, analysis, naiveAnalysis } = simulateAudioSyncCycle(config.language, cycle);
    const tests = runAudioSyncTests(analysis, naiveAnalysis, optimized, naive);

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
      avgDeviation: analysis.avgDeviationPct,
      maxDeviation: analysis.maxDeviationPct,
      toleranceRate: analysis.toleranceRate,
      oversizedBreath: analysis.totalOversizedBreathUnits,
      midSentencePauses: analysis.totalMidSentencePauses,
      tripleStacked: analysis.totalTripleStacked,
      reflectionOverflows: analysis.totalReflectionOverflows,
      optimizations: optimized.reduce((s, r) => s + r.optimizations.length, 0),
    });
  }

  return allResults;
}

function printResults(results: CycleResult[]): void {
  console.log("\n" + "=".repeat(100));
  console.log("  S38 AUDIO-TIME SYNCHRONIZATION & BREATH CADENCE ENGINE — 30-CYCLE OPTIMIZATION REPORT");
  console.log("=".repeat(100) + "\n");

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
  console.log("  " + "Cyc".padEnd(5) + "Lang".padEnd(6) + "P".padEnd(4) + "F".padEnd(4) + "HF".padEnd(6) + "Stops".padEnd(7) + "Avg%".padEnd(8) + "Max%".padEnd(8) + "Tol%".padEnd(8) + "Brth".padEnd(6) + "MidP".padEnd(6) + "3Cl".padEnd(5) + "ROv".padEnd(5) + "Opt".padEnd(5));
  console.log("  " + "-".repeat(83));
  for (const r of results) {
    console.log(
      "  " +
      String(r.cycle).padEnd(5) +
      r.language.padEnd(6) +
      String(r.passed).padEnd(4) +
      String(r.failed).padEnd(4) +
      (r.hardFailPassed ? "OK" : "FAIL").padEnd(6) +
      String(r.totalStops).padEnd(7) +
      (r.avgDeviation * 100).toFixed(1).padEnd(8) +
      (r.maxDeviation * 100).toFixed(1).padEnd(8) +
      (r.toleranceRate * 100).toFixed(0).padEnd(8) +
      String(r.oversizedBreath).padEnd(6) +
      String(r.midSentencePauses).padEnd(6) +
      String(r.tripleStacked).padEnd(5) +
      String(r.reflectionOverflows).padEnd(5) +
      String(r.optimizations).padEnd(5)
    );
  }
  console.log("");

  // Failed tests
  const failedTests: { cycle: number; language: string; test: AudioSyncTest }[] = [];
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

  console.log("=".repeat(100));
  if (totalFailed === 0 && hardFailViolations === 0) {
    console.log("  ALL " + totalTests + " TESTS PASSED | ZERO HARD FAIL VIOLATIONS");
  } else {
    console.log("  " + totalFailed + " FAILURES | " + hardFailViolations + " HARD FAIL VIOLATIONS");
  }
  console.log("=".repeat(100) + "\n");
}

const results = runAllCycles();
printResults(results);

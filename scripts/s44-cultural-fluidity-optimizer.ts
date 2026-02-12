/**
 * =============================================================================
 * S44 GLOBAL CULTURAL FLUIDITY & SCALABILITY — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles × 5 museum cultures × 3 languages (rotating).
 *
 * Hard Fail:
 *   1. Western framing default applied universally
 *   2. Cultural tone mismatch
 *   3. Broken RTL narrative structure
 *
 * =============================================================================
 */

import {
  simulateCulturalFluidityCycle,
  runCulturalFluidityTests,
  culturalFluidityConfigForCycle,
} from "../src/lib/planner/cultural-fluidity-engine";
import type {
  CulturalFluidityAnalysis, CulturalFluidityTest,
} from "../src/lib/planner/cultural-fluidity-engine";

const TOTAL_CYCLES = 30;

interface CycleResult {
  cycle: number;
  language: string;
  tests: CulturalFluidityTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  cultureSummaries: {
    culture: string;
    rhythmMatch: number;
    formality: number;
    silenceMarkers: number;
    humilityMarkers: number;
    indigenousTerms: number;
    rtlScore: number;
    westernFraming: boolean;
    toneMismatch: boolean;
    brokenRTL: boolean;
    divergence: number;
  }[];
}

function runAllCycles(): CycleResult[] {
  const allResults: CycleResult[] = [];

  for (let cycle = 0; cycle < TOTAL_CYCLES; cycle++) {
    const config = culturalFluidityConfigForCycle(cycle);
    const { analyses } = simulateCulturalFluidityCycle(cycle);
    const tests = runCulturalFluidityTests(analyses);

    const passed = tests.filter(t => t.passed).length;
    const failed = tests.filter(t => !t.passed).length;
    const hfTests = tests.filter(t => t.category === "hard-fail");
    const hardFailPassed = hfTests.every(t => t.passed);

    const cultureSummaries = analyses.map(a => ({
      culture: a.culture,
      rhythmMatch: a.rhythm.rhythmMatchRate,
      formality: a.formality.avgFormalityScore,
      silenceMarkers: a.silence.totalSilenceMarkers,
      humilityMarkers: a.humility.totalHumilityMarkers,
      indigenousTerms: a.indigenous.totalTerms,
      rtlScore: a.rtl.avgIntegrityScore,
      westernFraming: a.hardFail.westernFramingDefault,
      toneMismatch: a.hardFail.culturalToneMismatch,
      brokenRTL: a.hardFail.brokenRTL,
      divergence: a.divergence.totalDivergence,
    }));

    allResults.push({
      cycle: cycle + 1,
      language: config.language,
      tests,
      passed,
      failed,
      hardFailPassed,
      cultureSummaries,
    });
  }

  return allResults;
}

function printResults(results: CycleResult[]): void {
  console.log("\n" + "=".repeat(130));
  console.log("  S44 GLOBAL CULTURAL FLUIDITY & SCALABILITY ENGINE — 30-CYCLE OPTIMIZATION REPORT");
  console.log("=".repeat(130) + "\n");

  const totalTests = results.reduce((s, r) => s + r.tests.length, 0);
  const totalPassed = results.reduce((s, r) => s + r.passed, 0);
  const totalFailed = results.reduce((s, r) => s + r.failed, 0);
  const hardFailViolations = results.filter(r => !r.hardFailPassed).length;

  console.log("SUMMARY:");
  console.log("  Total cycles:            " + results.length);
  console.log("  Cultures per cycle:      5");
  console.log("  Total tests:             " + totalTests);
  console.log("  Total passed:            " + totalPassed);
  console.log("  Total failed:            " + totalFailed);
  console.log("  Hard Fail violations:    " + hardFailViolations);
  console.log("  Pass rate:               " + (totalTests > 0 ? ((totalPassed / totalTests) * 100).toFixed(1) : 0) + "%");
  console.log("");

  const cultures = ["japanese", "arabic", "latin-american", "african-heritage", "small-regional"];
  console.log("CULTURE PROFILES (averaged across all cycles):");
  console.log("  " +
    "Culture".padEnd(20) + "Rhythm%".padEnd(9) + "Formal".padEnd(8) + "Silence".padEnd(9) +
    "Humil".padEnd(7) + "Indig".padEnd(7) + "RTL".padEnd(6) + "Diverg%".padEnd(9) +
    "WF".padEnd(5) + "Tone".padEnd(6) + "RTLi".padEnd(6)
  );
  console.log("  " + "-".repeat(92));

  for (const cult of cultures) {
    const matching = results.flatMap(r => r.cultureSummaries.filter(s => s.culture === cult));
    const avgRhythm = matching.reduce((s, m) => s + m.rhythmMatch, 0) / matching.length;
    const avgFormal = matching.reduce((s, m) => s + m.formality, 0) / matching.length;
    const avgSilence = matching.reduce((s, m) => s + m.silenceMarkers, 0) / matching.length;
    const avgHumil = matching.reduce((s, m) => s + m.humilityMarkers, 0) / matching.length;
    const avgIndig = matching.reduce((s, m) => s + m.indigenousTerms, 0) / matching.length;
    const avgRTL = matching.reduce((s, m) => s + m.rtlScore, 0) / matching.length;
    const avgDiv = matching.reduce((s, m) => s + m.divergence, 0) / matching.length;
    const anyWF = matching.some(m => m.westernFraming);
    const anyTone = matching.some(m => m.toneMismatch);
    const anyRTLi = matching.some(m => m.brokenRTL);

    console.log("  " +
      cult.padEnd(20) +
      (avgRhythm * 100).toFixed(0).padEnd(9) +
      avgFormal.toFixed(2).padEnd(8) +
      avgSilence.toFixed(1).padEnd(9) +
      avgHumil.toFixed(1).padEnd(7) +
      avgIndig.toFixed(1).padEnd(7) +
      avgRTL.toFixed(2).padEnd(6) +
      (avgDiv * 100).toFixed(0).padEnd(9) +
      (anyWF ? "FAIL" : "OK").padEnd(5) +
      (anyTone ? "FAIL" : "OK").padEnd(6) +
      (anyRTLi ? "FAIL" : "OK").padEnd(6)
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

  const failedTests: { cycle: number; language: string; test: CulturalFluidityTest }[] = [];
  for (const r of results) {
    for (const t of r.tests) {
      if (!t.passed) failedTests.push({ cycle: r.cycle, language: r.language, test: t });
    }
  }

  if (failedTests.length > 0) {
    console.log("FAILED TESTS:");
    for (const ft of failedTests.slice(0, 50)) {
      console.log("  [Cycle " + ft.cycle + " " + ft.language + "] " + ft.test.id + " — " + ft.test.name);
      console.log("    Details: " + ft.test.details);
    }
    if (failedTests.length > 50) {
      console.log("  ... and " + (failedTests.length - 50) + " more failures");
    }
    console.log("");
  }

  const testIds = results[0].tests.map(t => t.id);
  console.log("TEST MATRIX (pass count / " + results.length + " cycles):");
  for (const id of testIds) {
    const passCount = results.filter(r => r.tests.find(t => t.id === id)?.passed).length;
    const name = results[0].tests.find(t => t.id === id)?.name ?? "";
    const status = passCount === results.length ? "ALL PASS" : passCount + "/" + results.length;
    console.log("  " + id.padEnd(8) + status.padEnd(12) + name);
  }
  console.log("");

  console.log("=".repeat(130));
  if (totalFailed === 0 && hardFailViolations === 0) {
    console.log("  ALL " + totalTests + " TESTS PASSED | ZERO HARD FAIL VIOLATIONS");
  } else {
    console.log("  " + totalFailed + " FAILURES | " + hardFailViolations + " HARD FAIL VIOLATIONS");
  }
  console.log("=".repeat(130) + "\n");
}

const results = runAllCycles();
printResults(results);

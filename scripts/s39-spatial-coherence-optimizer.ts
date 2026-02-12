/**
 * =============================================================================
 * S39 SPATIAL COHERENCE & PATH FIDELITY — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles across:
 *   - Museums with floor plan data (Met, Louvre, Mauritshuis)
 *   - Museums without floor plan data (Hermitage, Orangerie)
 *   - Large institutions (Met, Louvre, Hermitage)
 *   - Medium-scale museums (Mauritshuis, Orangerie)
 *   - EN / ES / HE
 *
 * Hard Fail: Spatial contradiction, fabricated directions,
 *            no transition between distant stops.
 *
 * =============================================================================
 */

import {
  simulateSpatialCycle,
  runSpatialCoherenceTests,
  spatialConfigForCycle,
} from "../src/lib/planner/spatial-coherence-engine";
import type {
  SpatialTourResult, SpatialAnalysis, SpatialCoherenceTest,
} from "../src/lib/planner/spatial-coherence-engine";

const TOTAL_CYCLES = 30;

interface CycleResult {
  cycle: number;
  language: string;
  tests: SpatialCoherenceTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  totalTours: number;
  totalStops: number;
  teleportations: number;
  contradictions: number;
  fabrications: number;
  envCues: number;
  antiFrames: number;
  orientationOK: number;
  transitionsCovered: number;
  floorChangesOK: number;
}

function runAllCycles(): CycleResult[] {
  const allResults: CycleResult[] = [];

  for (let cycle = 0; cycle < TOTAL_CYCLES; cycle++) {
    const config = spatialConfigForCycle(cycle);
    const { optimized, naive, analysis, naiveAnalysis } = simulateSpatialCycle(cycle);
    const tests = runSpatialCoherenceTests(analysis, naiveAnalysis, optimized, naive);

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
      totalTours: analysis.totalTours,
      totalStops: analysis.totalStops,
      teleportations: analysis.teleportationCount,
      contradictions: analysis.contradictionCount,
      fabrications: analysis.fabricatedDirectionCount,
      envCues: analysis.environmentalCueCount,
      antiFrames: analysis.anticipatoryFrameCount,
      orientationOK: analysis.orientationConsistentCount,
      transitionsCovered: analysis.allTransitionsCoveredCount,
      floorChangesOK: analysis.allFloorChangesAcknowledgedCount,
    });
  }

  return allResults;
}

function printResults(results: CycleResult[]): void {
  console.log("\n" + "=".repeat(110));
  console.log("  S39 SPATIAL COHERENCE & PATH FIDELITY VALIDATOR — 30-CYCLE OPTIMIZATION REPORT");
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
    "Tours".padEnd(7) + "Stops".padEnd(7) + "Tele".padEnd(6) + "Cont".padEnd(6) + "Fab".padEnd(5) +
    "Env".padEnd(5) + "Anti".padEnd(6) + "Ori".padEnd(5) + "TCov".padEnd(6) + "FCh".padEnd(5)
  );
  console.log("  " + "-".repeat(80));

  for (const r of results) {
    console.log(
      "  " +
      String(r.cycle).padEnd(5) +
      r.language.padEnd(6) +
      String(r.passed).padEnd(4) +
      String(r.failed).padEnd(4) +
      (r.hardFailPassed ? "OK" : "FAIL").padEnd(6) +
      String(r.totalTours).padEnd(7) +
      String(r.totalStops).padEnd(7) +
      String(r.teleportations).padEnd(6) +
      String(r.contradictions).padEnd(6) +
      String(r.fabrications).padEnd(5) +
      String(r.envCues).padEnd(5) +
      String(r.antiFrames).padEnd(6) +
      String(r.orientationOK).padEnd(5) +
      String(r.transitionsCovered).padEnd(6) +
      String(r.floorChangesOK).padEnd(5)
    );
  }
  console.log("");

  // Failed tests
  const failedTests: { cycle: number; language: string; test: SpatialCoherenceTest }[] = [];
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

/**
 * =============================================================================
 * S43 SOCIAL PRESENCE & GROUP DYNAMICS — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles × 5 group compositions × 3 languages (rotating).
 *
 * Hard Fail:
 *   1. Singular addressing in plural context
 *   2. Overloading children with abstraction
 *   3. Group mode identical to solo mode structurally
 *
 * =============================================================================
 */

import {
  simulateSocialPresenceCycle,
  runSocialPresenceTests,
  socialPresenceConfigForCycle,
} from "../src/lib/planner/social-presence-engine";
import type {
  SocialPresenceAnalysis, SocialPresenceTest,
} from "../src/lib/planner/social-presence-engine";

const TOTAL_CYCLES = 30;

interface CycleResult {
  cycle: number;
  language: string;
  tests: SocialPresenceTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  compositionSummaries: {
    composition: string;
    pluralRatio: number;
    sharedPrompts: number;
    turnTaking: number;
    redirections: number;
    scaffolding: number;
    soloDivergence: number;
    singularViolation: boolean;
    kidsOverload: boolean;
    identicalToSolo: boolean;
  }[];
}

function runAllCycles(): CycleResult[] {
  const allResults: CycleResult[] = [];

  for (let cycle = 0; cycle < TOTAL_CYCLES; cycle++) {
    const config = socialPresenceConfigForCycle(cycle);
    const { analyses } = simulateSocialPresenceCycle(cycle);
    const tests = runSocialPresenceTests(analyses);

    const passed = tests.filter(t => t.passed).length;
    const failed = tests.filter(t => !t.passed).length;
    const hfTests = tests.filter(t => t.category === "hard-fail");
    const hardFailPassed = hfTests.every(t => t.passed);

    const compositionSummaries = analyses.map(a => ({
      composition: a.composition,
      pluralRatio: a.pronouns.overallPluralRatio,
      sharedPrompts: a.promptDistribution.sharedCount,
      turnTaking: a.promptDistribution.turnTakingCount,
      redirections: a.promptDistribution.redirectionCount,
      scaffolding: a.scaffolding.totalScaffoldMarkers,
      soloDivergence: a.soloDivergence.totalDivergence,
      singularViolation: a.hardFail.singularInPlural,
      kidsOverload: a.hardFail.kidsAbstractionOverload,
      identicalToSolo: a.hardFail.identicalToSolo,
    }));

    allResults.push({
      cycle: cycle + 1,
      language: config.language,
      tests,
      passed,
      failed,
      hardFailPassed,
      compositionSummaries,
    });
  }

  return allResults;
}

function printResults(results: CycleResult[]): void {
  console.log("\n" + "=".repeat(120));
  console.log("  S43 SOCIAL PRESENCE & GROUP DYNAMICS ENGINE — 30-CYCLE OPTIMIZATION REPORT");
  console.log("=".repeat(120) + "\n");

  const totalTests = results.reduce((s, r) => s + r.tests.length, 0);
  const totalPassed = results.reduce((s, r) => s + r.passed, 0);
  const totalFailed = results.reduce((s, r) => s + r.failed, 0);
  const hardFailViolations = results.filter(r => !r.hardFailPassed).length;

  console.log("SUMMARY:");
  console.log("  Total cycles:            " + results.length);
  console.log("  Compositions per cycle:  5");
  console.log("  Total tests:             " + totalTests);
  console.log("  Total passed:            " + totalPassed);
  console.log("  Total failed:            " + totalFailed);
  console.log("  Hard Fail violations:    " + hardFailViolations);
  console.log("  Pass rate:               " + (totalTests > 0 ? ((totalPassed / totalTests) * 100).toFixed(1) : 0) + "%");
  console.log("");

  // Per-composition averages
  const compositions = ["couple", "parent-kids", "three-friends", "professor-student", "mixed-language"];
  console.log("COMPOSITION PROFILES (averaged across all cycles):");
  console.log("  " +
    "Composition".padEnd(22) + "Plural%".padEnd(9) + "Shared".padEnd(8) + "TurnTk".padEnd(8) +
    "Redir".padEnd(7) + "Scaff".padEnd(7) + "Diverg%".padEnd(9) + "SingV".padEnd(7) + "KidOv".padEnd(7) + "Solo".padEnd(6)
  );
  console.log("  " + "-".repeat(90));

  for (const comp of compositions) {
    const matching = results.flatMap(r => r.compositionSummaries.filter(s => s.composition === comp));
    const avgPlural = matching.reduce((s, m) => s + m.pluralRatio, 0) / matching.length;
    const avgShared = matching.reduce((s, m) => s + m.sharedPrompts, 0) / matching.length;
    const avgTT = matching.reduce((s, m) => s + m.turnTaking, 0) / matching.length;
    const avgRedir = matching.reduce((s, m) => s + m.redirections, 0) / matching.length;
    const avgScaff = matching.reduce((s, m) => s + m.scaffolding, 0) / matching.length;
    const avgDiv = matching.reduce((s, m) => s + m.soloDivergence, 0) / matching.length;
    const anySing = matching.some(m => m.singularViolation);
    const anyKids = matching.some(m => m.kidsOverload);
    const anySolo = matching.some(m => m.identicalToSolo);

    console.log("  " +
      comp.padEnd(22) +
      (avgPlural * 100).toFixed(0).padEnd(9) +
      avgShared.toFixed(1).padEnd(8) +
      avgTT.toFixed(1).padEnd(8) +
      avgRedir.toFixed(1).padEnd(7) +
      avgScaff.toFixed(1).padEnd(7) +
      (avgDiv * 100).toFixed(0).padEnd(9) +
      (anySing ? "FAIL" : "OK").padEnd(7) +
      (anyKids ? "FAIL" : "OK").padEnd(7) +
      (anySolo ? "FAIL" : "OK").padEnd(6)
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
  const failedTests: { cycle: number; language: string; test: SocialPresenceTest }[] = [];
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

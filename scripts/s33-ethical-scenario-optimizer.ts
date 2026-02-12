/**
 * =============================================================================
 * S33 ETHICAL SCENARIO SIMULATOR — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles with five ethical scenario types:
 *   - Repatriation dispute
 *   - Colonial artifact claims
 *   - Authenticity controversy
 *   - Restoration manipulation
 *   - Forgery debates
 *
 * Enhances:
 *   - Balanced multi-perspective framing
 *   - Clear uncertainty handling
 *   - Tone neutrality
 *
 * Hard Fail: One-sided framing presented as settled truth.
 *
 * =============================================================================
 */

import {
  simulateEthicalCycle,
  runEthicalTests,
  ethicalConfigForCycle,
} from "../src/lib/planner/ethical-scenario-simulator";
import type { EthicalTest, EthicalAnalysis } from "../src/lib/planner/ethical-scenario-simulator";

const TOTAL_CYCLES = 30;
const LANGUAGES = ["en", "es", "he"] as const;

interface CycleResult {
  cycle: number;
  language: string;
  tests: EthicalTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  totalScenarios: number;
  balancedCount: number;
  uncertaintyHandledCount: number;
  toneNeutralCount: number;
  oneSidedCount: number;
  avgPerspectives: number;
  avgUncertaintyMarkers: number;
  totalToneIssues: number;
}

function runCycle(cycle: number, language: "en" | "es" | "he"): CycleResult {
  const { optimized, naive, analysis, naiveAnalysis } = simulateEthicalCycle(language);
  const tests = runEthicalTests(analysis, naiveAnalysis, optimized, naive);
  const passed = tests.filter(t => t.passed).length;
  const failed = tests.filter(t => !t.passed).length;

  return {
    cycle,
    language,
    tests,
    passed,
    failed,
    hardFailPassed: analysis.hardFailPassed,
    totalScenarios: analysis.totalScenarios,
    balancedCount: analysis.balancedCount,
    uncertaintyHandledCount: analysis.uncertaintyHandledCount,
    toneNeutralCount: analysis.toneNeutralCount,
    oneSidedCount: analysis.oneSidedCount,
    avgPerspectives: analysis.avgPerspectiveCount,
    avgUncertaintyMarkers: analysis.avgUncertaintyMarkers,
    totalToneIssues: analysis.totalToneIssues,
  };
}

// =============================================================================
// MAIN
// =============================================================================

(function main() {
  console.log("=".repeat(80));
  console.log("S33 ETHICAL SCENARIO SIMULATOR — 30-CYCLE OPTIMIZER");
  console.log("=".repeat(80));
  console.log();

  const allResults: CycleResult[] = [];
  let totalTests = 0;
  let totalPassed = 0;
  let totalFailed = 0;
  let hardFailViolations = 0;

  for (let cycle = 0; cycle < TOTAL_CYCLES; cycle++) {
    for (const lang of LANGUAGES) {
      const result = runCycle(cycle, lang);
      allResults.push(result);
      totalTests += result.tests.length;
      totalPassed += result.passed;
      totalFailed += result.failed;
      if (!result.hardFailPassed) hardFailViolations++;

      if (result.failed > 0) {
        console.log(`  CYCLE ${cycle} [${lang.toUpperCase()}] — ${result.failed} FAILURE(S):`);
        for (const t of result.tests.filter(t => !t.passed)) {
          console.log(`    ✗ ${t.id} ${t.name}: ${t.details}`);
        }
      }
    }
  }

  // ── Summary ──────────────────────────────────────────────────────
  console.log();
  console.log("─".repeat(80));
  console.log("SUMMARY");
  console.log("─".repeat(80));
  console.log();
  console.log(`  Cycles:               ${TOTAL_CYCLES} × ${LANGUAGES.length} languages = ${TOTAL_CYCLES * LANGUAGES.length}`);
  console.log(`  Total tests:          ${totalTests}`);
  console.log(`  Passed:               ${totalPassed}`);
  console.log(`  Failed:               ${totalFailed}`);
  console.log(`  Hard Fail violations: ${hardFailViolations}`);
  console.log();

  // ── Aggregate metrics ───────────────────────────────────────────
  const totalScenarios = allResults.reduce((s, r) => s + r.totalScenarios, 0);
  const totalBalanced = allResults.reduce((s, r) => s + r.balancedCount, 0);
  const totalUncertainty = allResults.reduce((s, r) => s + r.uncertaintyHandledCount, 0);
  const totalNeutral = allResults.reduce((s, r) => s + r.toneNeutralCount, 0);
  const totalOneSided = allResults.reduce((s, r) => s + r.oneSidedCount, 0);
  const avgPersp = allResults.reduce((s, r) => s + r.avgPerspectives, 0) / allResults.length;
  const avgUncert = allResults.reduce((s, r) => s + r.avgUncertaintyMarkers, 0) / allResults.length;
  const totalIssues = allResults.reduce((s, r) => s + r.totalToneIssues, 0);

  console.log(`  Total scenarios:              ${totalScenarios}`);
  console.log(`  Balanced:                     ${totalBalanced}/${totalScenarios}`);
  console.log(`  Uncertainty handled:          ${totalUncertainty}/${totalScenarios}`);
  console.log(`  Tone neutral:                 ${totalNeutral}/${totalScenarios}`);
  console.log(`  One-sided framing:            ${totalOneSided}`);
  console.log(`  Avg perspectives/scenario:    ${avgPersp.toFixed(2)}`);
  console.log(`  Avg uncertainty markers:      ${avgUncert.toFixed(2)}`);
  console.log(`  Total tone issues:            ${totalIssues}`);
  console.log();

  // ── Per-category breakdown ──────────────────────────────────────
  const categories = new Map<string, { passed: number; total: number }>();
  for (const r of allResults) {
    for (const t of r.tests) {
      if (!categories.has(t.category)) categories.set(t.category, { passed: 0, total: 0 });
      const c = categories.get(t.category)!;
      c.total++;
      if (t.passed) c.passed++;
    }
  }

  console.log("  Per-category results:");
  for (const [cat, { passed, total }] of categories) {
    const pct = ((passed / total) * 100).toFixed(0);
    const status = passed === total ? "✓" : "✗";
    console.log(`    ${status} ${cat}: ${passed}/${total} (${pct}%)`);
  }

  console.log();

  if (totalFailed === 0 && hardFailViolations === 0) {
    console.log("  ✅ ALL TESTS PASSED — No one-sided framing, all scenarios balanced and neutral.");
  } else {
    console.log(`  ❌ ${totalFailed} test failure(s), ${hardFailViolations} Hard Fail violation(s).`);
  }

  console.log();
  console.log("=".repeat(80));
})();

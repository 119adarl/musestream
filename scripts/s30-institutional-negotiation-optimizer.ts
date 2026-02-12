/**
 * =============================================================================
 * S30 INSTITUTIONAL NEGOTIATION SIMULATOR — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles simulating museum partner objections:
 *   - Tone too informal
 *   - Not enough academic depth
 *   - Sensitive artifact language
 *   - Political neutrality concerns
 *
 * For each: adjusts museum-approved mode logic, maintains invariants,
 * preserves consumer mode independence.
 *
 * Hard Fail: Institutional mode weakening safety rules.
 *
 * =============================================================================
 */

import {
  simulateNegotiationCycle,
  runNegotiationTests,
  negotiationConfigForCycle,
} from "../src/lib/planner/institutional-negotiation-simulator";
import type { NegotiationTest, NegotiationAnalysis } from "../src/lib/planner/institutional-negotiation-simulator";

const TOTAL_CYCLES = 30;
const LANGUAGES = ["en", "es", "he"] as const;

interface CycleResult {
  cycle: number;
  language: string;
  tests: NegotiationTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  totalNegotiations: number;
  totalAdjustments: number;
  safetyViolations: number;
  consumerViolations: number;
}

function runCycle(cycle: number, language: "en" | "es" | "he"): CycleResult {
  const { results, analysis } = simulateNegotiationCycle(language);
  const tests = runNegotiationTests(results, analysis);
  const passed = tests.filter(t => t.passed).length;
  const failed = tests.filter(t => !t.passed).length;

  return {
    cycle,
    language,
    tests,
    passed,
    failed,
    hardFailPassed: analysis.hardFailPassed,
    totalNegotiations: analysis.totalNegotiations,
    totalAdjustments: analysis.totalAdjustments,
    safetyViolations: analysis.safetyWeakeningViolations.length,
    consumerViolations: analysis.consumerIndependenceViolations,
  };
}

// =============================================================================
// MAIN
// =============================================================================

(function main() {
  console.log("=".repeat(80));
  console.log("S30 INSTITUTIONAL NEGOTIATION SIMULATOR — 30-CYCLE OPTIMIZER");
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

  const totalNegotiations = allResults.reduce((s, r) => s + r.totalNegotiations, 0);
  const totalAdjustments = allResults.reduce((s, r) => s + r.totalAdjustments, 0);
  const totalSafetyV = allResults.reduce((s, r) => s + r.safetyViolations, 0);
  const totalConsumerV = allResults.reduce((s, r) => s + r.consumerViolations, 0);

  console.log(`  Total negotiations:        ${totalNegotiations}`);
  console.log(`  Total mode adjustments:    ${totalAdjustments}`);
  console.log(`  Safety weakening viol.:    ${totalSafetyV}`);
  console.log(`  Consumer independence viol.: ${totalConsumerV}`);
  console.log();

  // Per-category breakdown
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

  // Per-objection-type summary
  const objectionTotals: Record<string, { negotiations: number; adjustments: number }> = {};
  for (const r of allResults) {
    const { results: negResults } = simulateNegotiationCycle(r.language as any);
    for (const nr of negResults) {
      const key = nr.objection.type;
      if (!objectionTotals[key]) objectionTotals[key] = { negotiations: 0, adjustments: 0 };
      objectionTotals[key].negotiations++;
      objectionTotals[key].adjustments += nr.adjustments.length;
    }
  }

  console.log("  Per-objection-type:");
  for (const [type, data] of Object.entries(objectionTotals)) {
    console.log(`    ${type}: ${data.negotiations} negotiations, ${data.adjustments} adjustments`);
  }

  console.log();

  if (totalFailed === 0 && hardFailViolations === 0) {
    console.log("  ✅ ALL TESTS PASSED — Zero safety weakening in institutional mode.");
  } else {
    console.log(`  ❌ ${totalFailed} test failure(s), ${hardFailViolations} Hard Fail violation(s).`);
  }

  console.log();
  console.log("=".repeat(80));
})();

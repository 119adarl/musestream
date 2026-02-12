/**
 * =============================================================================
 * S28 COGNITIVE ENGAGEMENT LOOP — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles of a 10-stop tour with cognitive engagement elements.
 * Each cycle generates micro-prompts, recall callbacks, and predictive
 * questions — then validates that none disrupt the narrative arc.
 *
 * Compares against naive engagement that violates phase constraints.
 *
 * Hard Fail: Interactivity that disrupts narrative arc.
 *
 * =============================================================================
 */

import {
  simulateEngagementCycle,
  runEngagementTests,
  engagementConfigForCycle,
} from "../src/lib/planner/cognitive-engagement-loop";
import type { EngagementTest } from "../src/lib/planner/cognitive-engagement-loop";

const TOTAL_CYCLES = 30;
const LANGUAGES = ["en", "es", "he"] as const;

interface CycleResult {
  cycle: number;
  language: string;
  tests: EngagementTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  totalElements: number;
  microPrompts: number;
  recallCallbacks: number;
  predictiveQuestions: number;
  avgEngagementScore: number;
  optimizedDisruptions: number;
  naiveDisruptions: number;
}

function runCycle(cycle: number, language: "en" | "es" | "he"): CycleResult {
  const { elements, memory, naiveElements, analysis } = simulateEngagementCycle(language);
  const tests = runEngagementTests(elements, memory, naiveElements, analysis);
  const passed = tests.filter(t => t.passed).length;
  const failed = tests.filter(t => !t.passed).length;

  return {
    cycle,
    language,
    tests,
    passed,
    failed,
    hardFailPassed: analysis.hardFailPassed,
    totalElements: analysis.totalElements,
    microPrompts: analysis.elementsByType["micro-prompt"],
    recallCallbacks: analysis.elementsByType["recall-callback"],
    predictiveQuestions: analysis.elementsByType["predictive-question"],
    avgEngagementScore: analysis.avgEngagementScore,
    optimizedDisruptions: analysis.optimizedDisruptions,
    naiveDisruptions: analysis.naiveDisruptions,
  };
}

// =============================================================================
// MAIN
// =============================================================================

(function main() {
  console.log("=".repeat(80));
  console.log("S28 COGNITIVE ENGAGEMENT LOOP — 30-CYCLE OPTIMIZER");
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

  const totalElements = allResults.reduce((s, r) => s + r.totalElements, 0);
  const totalMicro = allResults.reduce((s, r) => s + r.microPrompts, 0);
  const totalCallbacks = allResults.reduce((s, r) => s + r.recallCallbacks, 0);
  const totalPredictions = allResults.reduce((s, r) => s + r.predictiveQuestions, 0);
  const avgEngagement = allResults.reduce((s, r) => s + r.avgEngagementScore, 0) / allResults.length;
  const totalOptDisruptions = allResults.reduce((s, r) => s + r.optimizedDisruptions, 0);
  const totalNaiveDisruptions = allResults.reduce((s, r) => s + r.naiveDisruptions, 0);

  console.log(`  Total engagement elements: ${totalElements}`);
  console.log(`    Micro-prompts:           ${totalMicro}`);
  console.log(`    Recall callbacks:        ${totalCallbacks}`);
  console.log(`    Predictive questions:    ${totalPredictions}`);
  console.log(`  Avg engagement score:      ${avgEngagement.toFixed(3)}`);
  console.log(`  Optimized arc disruptions: ${totalOptDisruptions}`);
  console.log(`  Naive arc disruptions:     ${totalNaiveDisruptions}`);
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

  if (totalFailed === 0 && hardFailViolations === 0) {
    console.log("  ✅ ALL TESTS PASSED — Zero arc disruptions from engagement elements.");
  } else {
    console.log(`  ❌ ${totalFailed} test failure(s), ${hardFailViolations} Hard Fail violation(s).`);
  }

  console.log();
  console.log("=".repeat(80));
})();

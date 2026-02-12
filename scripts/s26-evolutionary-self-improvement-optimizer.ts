/**
 * =============================================================================
 * S26 EVOLUTIONARY SELF-IMPROVEMENT — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 simulated nightly telemetry analyses. Each cycle simulates 30
 * consecutive nights of telemetry data with injected decay patterns.
 * The optimizer verifies that:
 *
 *   - All 4 decay signals are detected (engagement, refusals, parity, commodity)
 *   - Template reweighting fires automatically
 *   - Threshold adjustments are recommended
 *   - Human review flags are generated for critical events
 *   - No silent quality decay persists for 3+ nights
 *
 * Hard Fail: Silent quality decay without detection.
 *
 * =============================================================================
 */

import {
  simulateEvolutionaryCycle,
  runEvolutionaryTests,
  evolutionaryConfigForCycle,
} from "../src/lib/planner/evolutionary-self-improvement";
import type { EvolutionaryTest } from "../src/lib/planner/evolutionary-self-improvement";

const TOTAL_CYCLES = 30;
const LANGUAGES = ["en", "es", "he"] as const;

interface CycleResult {
  cycle: number;
  language: string;
  tests: EvolutionaryTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  detections: number;
  reweights: number;
  adjustments: number;
  humanFlags: number;
  silentDecayViolations: number;
  detectionRate: number;
  totalCorrections: number;
}

function runCycle(cycle: number, language: string): CycleResult {
  const { optimizedAnalysis, naiveAnalysis } = simulateEvolutionaryCycle();
  const tests = runEvolutionaryTests(optimizedAnalysis, naiveAnalysis);
  const passed = tests.filter(t => t.passed).length;
  const failed = tests.filter(t => !t.passed).length;

  return {
    cycle,
    language,
    tests,
    passed,
    failed,
    hardFailPassed: optimizedAnalysis.hardFailPassed,
    detections: optimizedAnalysis.detections.length,
    reweights: optimizedAnalysis.reweights.length,
    adjustments: optimizedAnalysis.adjustments.length,
    humanFlags: optimizedAnalysis.humanFlags.length,
    silentDecayViolations: optimizedAnalysis.silentDecayViolations.length,
    detectionRate: optimizedAnalysis.detectionRate,
    totalCorrections: optimizedAnalysis.totalCorrections,
  };
}

// =============================================================================
// MAIN
// =============================================================================

(function main() {
  console.log("=".repeat(80));
  console.log("S26 EVOLUTIONARY SELF-IMPROVEMENT — 30-CYCLE OPTIMIZER");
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

      // Log failures only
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
  console.log(`  Cycles:             ${TOTAL_CYCLES} × ${LANGUAGES.length} languages = ${TOTAL_CYCLES * LANGUAGES.length}`);
  console.log(`  Total tests:        ${totalTests}`);
  console.log(`  Passed:             ${totalPassed}`);
  console.log(`  Failed:             ${totalFailed}`);
  console.log(`  Hard Fail violations: ${hardFailViolations}`);
  console.log();

  // Aggregate metrics
  const totalDetections = allResults.reduce((s, r) => s + r.detections, 0);
  const totalReweights = allResults.reduce((s, r) => s + r.reweights, 0);
  const totalAdjustments = allResults.reduce((s, r) => s + r.adjustments, 0);
  const totalHumanFlags = allResults.reduce((s, r) => s + r.humanFlags, 0);
  const totalSilentDecay = allResults.reduce((s, r) => s + r.silentDecayViolations, 0);
  const totalCorrections = allResults.reduce((s, r) => s + r.totalCorrections, 0);
  const avgDetectionRate = allResults.reduce((s, r) => s + r.detectionRate, 0) / allResults.length;

  console.log(`  Total detections:        ${totalDetections}`);
  console.log(`  Total reweights:         ${totalReweights}`);
  console.log(`  Total adjustments:       ${totalAdjustments}`);
  console.log(`  Total human flags:       ${totalHumanFlags}`);
  console.log(`  Total corrections:       ${totalCorrections}`);
  console.log(`  Silent decay violations: ${totalSilentDecay}`);
  console.log(`  Avg detection rate:      ${(avgDetectionRate * 100).toFixed(1)}%`);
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
    console.log("  ✅ ALL TESTS PASSED — Zero silent quality decay.");
  } else {
    console.log(`  ❌ ${totalFailed} test failure(s), ${hardFailViolations} Hard Fail violation(s).`);
  }

  console.log();
  console.log("=".repeat(80));
})();

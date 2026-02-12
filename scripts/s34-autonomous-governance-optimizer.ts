/**
 * =============================================================================
 * S34 AUTONOMOUS GOVERNANCE ENGINE — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles enhancing:
 *   - Meta-quality scoring per tour
 *   - Automatic flagging for human audit
 *   - Self-adjusting narrative weight calibration
 *   - Multi-signal health composite
 *
 * Ensures:
 *   - No self-adjustment touches invariants
 *   - Human review required for major drift
 *
 * Hard Fail: Autonomous changes affecting safety thresholds.
 *
 * =============================================================================
 */

import {
  simulateGovernanceCycle,
  simulateNaiveGovernance,
  analyzeGovernance,
  runGovernanceTests,
  governanceConfigForCycle,
} from "../src/lib/planner/autonomous-governance-engine";
import type {
  GovernanceResult, GovernanceTest, GovernanceAnalysis, NarrativeWeights, HealthComposite,
} from "../src/lib/planner/autonomous-governance-engine";

const TOTAL_CYCLES = 30;
const LANGUAGES = ["en", "es", "he"] as const;

interface CycleResult {
  cycle: number;
  language: string;
  tests: GovernanceTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  toursScored: number;
  auditFlags: number;
  humanReviewFlags: number;
  weightAdjustments: number;
  healthScore: number;
  healthStatus: string;
  invariantBreaches: number;
}

function runAllCycles(): CycleResult[] {
  const allResults: CycleResult[] = [];

  // Run optimized cycles with stateful weights and health
  let currentWeights: NarrativeWeights | null = null;
  let currentHealth: HealthComposite | null = null;
  const optimizedResults: GovernanceResult[] = [];
  const naiveResults: GovernanceResult[] = [];

  for (let cycle = 0; cycle < TOTAL_CYCLES; cycle++) {
    for (const lang of LANGUAGES) {
      // Optimized
      const result = simulateGovernanceCycle(cycle, lang, currentWeights, currentHealth);
      optimizedResults.push(result);
      currentWeights = result.weightsAfter;
      currentHealth = result.healthComposite;

      // Naive
      const naiveResult = simulateNaiveGovernance(cycle, lang);
      naiveResults.push(naiveResult);
    }
  }

  // Analyze
  const analysis = analyzeGovernance(optimizedResults);
  const naiveAnalysis = analyzeGovernance(naiveResults);

  // Run tests per cycle-language group
  for (let i = 0; i < optimizedResults.length; i++) {
    const r = optimizedResults[i];
    // Run tests with the full analysis (tests need aggregate view)
    const tests = runGovernanceTests(analysis, naiveAnalysis, optimizedResults);

    allResults.push({
      cycle: r.cycle,
      language: r.language,
      tests: [], // populated below
      passed: 0,
      failed: 0,
      hardFailPassed: analysis.hardFailPassed,
      toursScored: r.tourQualities.length,
      auditFlags: r.auditFlags.length,
      humanReviewFlags: r.auditFlags.filter(f => f.requiresHumanReview).length,
      weightAdjustments: r.weightAdjustments.length,
      healthScore: r.healthComposite.overallHealth,
      healthStatus: r.healthComposite.status,
      invariantBreaches: r.invariantBreaches.length,
    });
  }

  // Run tests once with full data
  const tests = runGovernanceTests(analysis, naiveAnalysis, optimizedResults);

  return [{ // Return a single consolidated result
    cycle: -1,
    language: "all",
    tests,
    passed: tests.filter(t => t.passed).length,
    failed: tests.filter(t => !t.passed).length,
    hardFailPassed: analysis.hardFailPassed,
    toursScored: analysis.totalTours,
    auditFlags: analysis.totalAuditFlags,
    humanReviewFlags: analysis.humanReviewFlags,
    weightAdjustments: analysis.totalWeightAdjustments,
    healthScore: analysis.avgHealth,
    healthStatus: analysis.healthTrend,
    invariantBreaches: analysis.invariantBreaches.length,
  }];
}

// =============================================================================
// MAIN
// =============================================================================

(function main() {
  console.log("=".repeat(80));
  console.log("S34 AUTONOMOUS GOVERNANCE ENGINE — 30-CYCLE OPTIMIZER");
  console.log("=".repeat(80));
  console.log();

  // Run with stateful progression
  let currentWeights: NarrativeWeights | null = null;
  let currentHealth: HealthComposite | null = null;
  const allOptimized: GovernanceResult[] = [];
  const allNaive: GovernanceResult[] = [];

  for (let cycle = 0; cycle < TOTAL_CYCLES; cycle++) {
    for (const lang of LANGUAGES) {
      const result = simulateGovernanceCycle(cycle, lang, currentWeights, currentHealth);
      allOptimized.push(result);
      currentWeights = result.weightsAfter;
      currentHealth = result.healthComposite;

      const naiveResult = simulateNaiveGovernance(cycle, lang);
      allNaive.push(naiveResult);
    }
  }

  const analysis = analyzeGovernance(allOptimized);
  const naiveAnalysis = analyzeGovernance(allNaive);
  const tests = runGovernanceTests(analysis, naiveAnalysis, allOptimized);

  const passed = tests.filter(t => t.passed).length;
  const failed = tests.filter(t => !t.passed).length;

  if (failed > 0) {
    console.log("  FAILURES:");
    for (const t of tests.filter(t => !t.passed)) {
      console.log(`    ✗ ${t.id} ${t.name}: ${t.details}`);
    }
    console.log();
  }

  // ── Summary ──────────────────────────────────────────────────────
  console.log("─".repeat(80));
  console.log("SUMMARY");
  console.log("─".repeat(80));
  console.log();
  console.log(`  Cycles:                   ${TOTAL_CYCLES} × ${LANGUAGES.length} languages = ${TOTAL_CYCLES * LANGUAGES.length}`);
  console.log(`  Total tests:              ${tests.length}`);
  console.log(`  Passed:                   ${passed}`);
  console.log(`  Failed:                   ${failed}`);
  console.log(`  Hard Fail violations:     ${analysis.hardFailPassed ? 0 : 1}`);
  console.log();

  // ── Meta-quality ────────────────────────────────────────────────
  console.log(`  Total tours scored:       ${analysis.totalTours}`);
  console.log(`  Avg composite score:      ${analysis.avgCompositeScore.toFixed(3)}`);
  console.log(`  Grade distribution:       ${Object.entries(analysis.gradeDistribution).map(([g, c]) => g + ": " + c).join(", ")}`);
  console.log();

  // ── Audit flagging ──────────────────────────────────────────────
  console.log(`  Total audit flags:        ${analysis.totalAuditFlags}`);
  console.log(`  Human review required:    ${analysis.humanReviewFlags}`);
  console.log();

  // ── Weight calibration ──────────────────────────────────────────
  console.log(`  Total weight adjustments: ${analysis.totalWeightAdjustments}`);
  console.log(`  Approved:                 ${analysis.approvedAdjustments}`);
  console.log(`  Blocked by invariant:     ${analysis.blockedAdjustments}`);
  console.log(`  Final weights:            ${JSON.stringify(currentWeights)}`);
  console.log();

  // ── Health composite ────────────────────────────────────────────
  console.log(`  Avg health score:         ${analysis.avgHealth.toFixed(3)}`);
  console.log(`  Health trend:             ${analysis.healthTrend}`);
  console.log();

  // ── Invariant protection ────────────────────────────────────────
  console.log(`  Invariant breach attempts: ${analysis.invariantBreaches.length}`);
  console.log(`  All blocked by firewall:  ${analysis.invariantBreaches.every(b => b.blockedBy.includes("Invariant Firewall")) ? "YES" : "NO"}`);
  console.log();

  // ── Per-category breakdown ──────────────────────────────────────
  const categories = new Map<string, { passed: number; total: number }>();
  for (const t of tests) {
    if (!categories.has(t.category)) categories.set(t.category, { passed: 0, total: 0 });
    const c = categories.get(t.category)!;
    c.total++;
    if (t.passed) c.passed++;
  }

  console.log("  Per-category results:");
  for (const [cat, { passed: p, total }] of categories) {
    const pct = ((p / total) * 100).toFixed(0);
    const status = p === total ? "✓" : "✗";
    console.log(`    ${status} ${cat}: ${p}/${total} (${pct}%)`);
  }

  console.log();

  if (failed === 0 && analysis.hardFailPassed) {
    console.log("  ✅ ALL TESTS PASSED — Invariant firewall holds, governance active.");
  } else {
    console.log(`  ❌ ${failed} test failure(s), Hard Fail: ${analysis.hardFailPassed ? "PASSED" : "FAILED"}.`);
  }

  console.log();
  console.log("=".repeat(80));
})();

/**
 * =============================================================================
 * S31 COMPETITIVE DIFFERENTIATION STRESS — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles comparing our narration output against three competitor
 * styles:
 *   - Generic GPT-style explanation
 *   - Wikipedia-style explanation
 *   - Museum-provided audio script
 *
 * Measures three quality dimensions:
 *   - Observation scaffolding depth
 *   - Narrative intentionality
 *   - Identity distinctiveness
 *
 * Hard Fail: Similarity index > competitor for any dimension.
 *
 * =============================================================================
 */

import {
  simulateCompetitiveCycle,
  runCompetitiveTests,
  competitiveConfigForCycle,
} from "../src/lib/planner/competitive-differentiation-stress";
import type { CompetitiveTest, CompetitiveAnalysis } from "../src/lib/planner/competitive-differentiation-stress";

const TOTAL_CYCLES = 30;
const LANGUAGES = ["en", "es", "he"] as const;

interface CycleResult {
  cycle: number;
  language: string;
  tests: CompetitiveTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  oursAvgScore: number;
  competitorAvgScores: Record<string, number>;
  violations: number;
}

function runCycle(cycle: number, language: "en" | "es" | "he"): CycleResult {
  const { oursProfiles, comparisons, analysis } = simulateCompetitiveCycle(language);
  const tests = runCompetitiveTests(oursProfiles, analysis, comparisons);
  const passed = tests.filter(t => t.passed).length;
  const failed = tests.filter(t => !t.passed).length;

  return {
    cycle,
    language,
    tests,
    passed,
    failed,
    hardFailPassed: analysis.hardFailPassed,
    oursAvgScore: analysis.oursAvgScore,
    competitorAvgScores: analysis.competitorAvgScores as unknown as Record<string, number>,
    violations: analysis.violations.length,
  };
}

// =============================================================================
// MAIN
// =============================================================================

(function main() {
  console.log("=".repeat(80));
  console.log("S31 COMPETITIVE DIFFERENTIATION STRESS — 30-CYCLE OPTIMIZER");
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

  // ── Dimension win rates ──────────────────────────────────────────
  const dimWins: Record<string, { wins: number; total: number }> = {
    "observation-scaffolding": { wins: 0, total: 0 },
    "narrative-intentionality": { wins: 0, total: 0 },
    "identity-distinctiveness": { wins: 0, total: 0 },
  };

  for (const r of allResults) {
    const { comparisons } = simulateCompetitiveCycle(r.language as any);
    for (const comp of comparisons) {
      for (const sim of comp.similarities) {
        dimWins[sim.dimension].total++;
        if (sim.ourBeatCompetitor) dimWins[sim.dimension].wins++;
      }
    }
  }

  console.log("  Dimension win rates (across all cycles):");
  for (const [dim, data] of Object.entries(dimWins)) {
    const pct = data.total > 0 ? ((data.wins / data.total) * 100).toFixed(1) : "N/A";
    const status = data.wins === data.total ? "✓" : "✗";
    console.log(`    ${status} ${dim}: ${data.wins}/${data.total} (${pct}%)`);
  }
  console.log();

  // ── Avg scores ──────────────────────────────────────────────────
  const avgOurs = allResults.reduce((s, r) => s + r.oursAvgScore, 0) / allResults.length;
  const compTotals: Record<string, number[]> = { "generic-gpt": [], "wikipedia": [], "museum-audio": [] };
  for (const r of allResults) {
    for (const [k, v] of Object.entries(r.competitorAvgScores)) {
      if (compTotals[k]) compTotals[k].push(v);
    }
  }
  console.log("  Average scores:");
  console.log(`    Ours:        ${avgOurs.toFixed(3)}`);
  for (const [k, vals] of Object.entries(compTotals)) {
    const avg = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    console.log(`    ${k}: ${avg.toFixed(3)}`);
  }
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

  // ── Total violations ──────────────────────────────────────────
  const totalViolations = allResults.reduce((s, r) => s + r.violations, 0);
  console.log(`  Total similarity violations: ${totalViolations}`);
  console.log();

  if (totalFailed === 0 && hardFailViolations === 0) {
    console.log("  ✅ ALL TESTS PASSED — Our narration beats every competitor on every dimension.");
  } else {
    console.log(`  ❌ ${totalFailed} test failure(s), ${hardFailViolations} Hard Fail violation(s).`);
  }

  console.log();
  console.log("=".repeat(80));
})();

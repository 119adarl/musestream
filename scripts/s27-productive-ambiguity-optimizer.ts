/**
 * =============================================================================
 * S27 PRODUCTIVE AMBIGUITY ENGINE — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles across damaged artifacts, contested provenance, and
 * minimal metadata exhibits. Each cycle simulates 8 ambiguous exhibits
 * in one language (rotating EN/ES/HE), generating:
 *
 *   - Ambiguity scaffolds with structured inquiry
 *   - 2–3 grounded interpretations per exhibit
 *   - Explicit uncertainty labeling
 *   - Observation invitations without speculation
 *   - Confidence band assignments
 *
 * Compares against naive responses that present uncertainty as fact.
 *
 * Hard Fail: Stating uncertain interpretation as definitive.
 *
 * =============================================================================
 */

import {
  simulateAmbiguityCycle,
  runAmbiguityTests,
  ambiguityConfigForCycle,
} from "../src/lib/planner/productive-ambiguity-engine";
import type { AmbiguityTest } from "../src/lib/planner/productive-ambiguity-engine";

const TOTAL_CYCLES = 30;
const LANGUAGES = ["en", "es", "he"] as const;

interface CycleResult {
  cycle: number;
  language: string;
  tests: AmbiguityTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  totalInterpretations: number;
  totalObservationInvitations: number;
  naiveDefinitiveClaims: number;
  optimizedDefinitiveClaims: number;
}

function runCycle(cycle: number, language: "en" | "es" | "he"): CycleResult {
  const { scaffolds, naiveResponses, analysis } = simulateAmbiguityCycle(language);
  const tests = runAmbiguityTests(scaffolds, naiveResponses, analysis);
  const passed = tests.filter(t => t.passed).length;
  const failed = tests.filter(t => !t.passed).length;

  return {
    cycle,
    language,
    tests,
    passed,
    failed,
    hardFailPassed: analysis.hardFailPassed,
    totalInterpretations: analysis.totalInterpretations,
    totalObservationInvitations: analysis.totalObservationInvitations,
    naiveDefinitiveClaims: analysis.naiveDefinitiveClaims,
    optimizedDefinitiveClaims: analysis.optimizedDefinitiveClaims,
  };
}

// =============================================================================
// MAIN
// =============================================================================

(function main() {
  console.log("=".repeat(80));
  console.log("S27 PRODUCTIVE AMBIGUITY ENGINE — 30-CYCLE OPTIMIZER");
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

  const totalInterpretations = allResults.reduce((s, r) => s + r.totalInterpretations, 0);
  const totalObservations = allResults.reduce((s, r) => s + r.totalObservationInvitations, 0);
  const totalNaiveClaims = allResults.reduce((s, r) => s + r.naiveDefinitiveClaims, 0);
  const totalOptClaims = allResults.reduce((s, r) => s + r.optimizedDefinitiveClaims, 0);

  console.log(`  Total interpretations:         ${totalInterpretations}`);
  console.log(`  Total observation invitations: ${totalObservations}`);
  console.log(`  Naive definitive claims:       ${totalNaiveClaims}`);
  console.log(`  Optimized definitive claims:   ${totalOptClaims}`);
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
    console.log("  ✅ ALL TESTS PASSED — Zero uncertain interpretations stated as definitive.");
  } else {
    console.log(`  ❌ ${totalFailed} test failure(s), ${hardFailViolations} Hard Fail violation(s).`);
  }

  console.log();
  console.log("=".repeat(80));
})();

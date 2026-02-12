/**
 * =============================================================================
 * S29 MULTI-MODAL READINESS — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles validating that all planner outputs go through the
 * modality abstraction layer (ModalityEnvelope), visual recognition
 * events conform to schema, and spatial directives carry AR-compatible
 * structured descriptors.
 *
 * Hard Fail: Hardcoding text-only assumptions into planner.
 *
 * =============================================================================
 */

import {
  simulateMultiModalCycle,
  runMultiModalTests,
  multiModalConfigForCycle,
} from "../src/lib/planner/multi-modal-readiness";
import type { MultiModalTest } from "../src/lib/planner/multi-modal-readiness";

const TOTAL_CYCLES = 30;
const LANGUAGES = ["en", "es", "he"] as const;

interface CycleResult {
  cycle: number;
  language: string;
  tests: MultiModalTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  totalEnvelopes: number;
  arDirectives: number;
  recognitionEvents: number;
  avgModalities: number;
  naiveViolations: number;
  optimizedViolations: number;
}

function runCycle(cycle: number, language: "en" | "es" | "he"): CycleResult {
  const { envelopes, naiveEnvelopes, analysis } = simulateMultiModalCycle(language);
  const tests = runMultiModalTests(envelopes, naiveEnvelopes, analysis);
  const passed = tests.filter(t => t.passed).length;
  const failed = tests.filter(t => !t.passed).length;

  return {
    cycle,
    language,
    tests,
    passed,
    failed,
    hardFailPassed: analysis.hardFailPassed,
    totalEnvelopes: analysis.totalEnvelopes,
    arDirectives: analysis.arDirectiveCount,
    recognitionEvents: analysis.recognitionEventCount,
    avgModalities: analysis.avgModalitiesPerEnvelope,
    naiveViolations: analysis.naiveTextOnlyViolations,
    optimizedViolations: analysis.optimizedTextOnlyViolations,
  };
}

// =============================================================================
// MAIN
// =============================================================================

(function main() {
  console.log("=".repeat(80));
  console.log("S29 MULTI-MODAL READINESS — 30-CYCLE OPTIMIZER");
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

  const totalEnvelopes = allResults.reduce((s, r) => s + r.totalEnvelopes, 0);
  const totalAR = allResults.reduce((s, r) => s + r.arDirectives, 0);
  const totalRecog = allResults.reduce((s, r) => s + r.recognitionEvents, 0);
  const avgMod = allResults.reduce((s, r) => s + r.avgModalities, 0) / allResults.length;
  const totalNaive = allResults.reduce((s, r) => s + r.naiveViolations, 0);
  const totalOpt = allResults.reduce((s, r) => s + r.optimizedViolations, 0);

  console.log(`  Total modality envelopes:   ${totalEnvelopes}`);
  console.log(`  AR directional descriptors: ${totalAR}`);
  console.log(`  Visual recognition events:  ${totalRecog}`);
  console.log(`  Avg modalities/envelope:    ${avgMod.toFixed(1)}`);
  console.log(`  Naive text-only violations: ${totalNaive}`);
  console.log(`  Optimized violations:       ${totalOpt}`);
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
    console.log("  ✅ ALL TESTS PASSED — Zero text-only assumptions in planner.");
  } else {
    console.log(`  ❌ ${totalFailed} test failure(s), ${hardFailViolations} Hard Fail violation(s).`);
  }

  console.log();
  console.log("=".repeat(80));
})();

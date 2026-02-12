/**
 * =============================================================================
 * S32 LEARNING TRANSFER ENGINE — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles enhancing:
 *   - Concept carryover between museums
 *   - Cross-cultural analogy without flattening
 *   - Skill-building continuity
 *
 * Ensures:
 *   - Each tour builds museum literacy
 *   - Knowledge graph supports transfer
 *
 * Hard Fail: Analogy without grounded shared metadata.
 *
 * =============================================================================
 */

import {
  simulateTransferCycle,
  runTransferTests,
  transferConfigForCycle,
} from "../src/lib/planner/learning-transfer-engine";
import type { TransferTest, TransferAnalysis } from "../src/lib/planner/learning-transfer-engine";

const TOTAL_CYCLES = 30;
const LANGUAGES = ["en", "es", "he"] as const;

interface CycleResult {
  cycle: number;
  language: string;
  tests: TransferTest[];
  passed: number;
  failed: number;
  hardFailPassed: boolean;
  totalCarryovers: number;
  totalAnalogies: number;
  groundedAnalogies: number;
  totalSkillPractices: number;
  conceptsTransferred: number;
  skillsReinforced: number;
  museumsVisited: number;
}

function runCycle(cycle: number, language: "en" | "es" | "he"): CycleResult {
  const { results, profile, analysis, naiveAnalysis } = simulateTransferCycle(language, cycle);
  const tests = runTransferTests(analysis, naiveAnalysis, profile, results);
  const passed = tests.filter(t => t.passed).length;
  const failed = tests.filter(t => !t.passed).length;

  return {
    cycle,
    language,
    tests,
    passed,
    failed,
    hardFailPassed: analysis.hardFailPassed,
    totalCarryovers: analysis.totalCarryovers,
    totalAnalogies: analysis.totalAnalogies,
    groundedAnalogies: analysis.groundedAnalogies,
    totalSkillPractices: analysis.totalSkillPractices,
    conceptsTransferred: analysis.conceptsTransferred,
    skillsReinforced: analysis.skillsReinforced,
    museumsVisited: analysis.museumsVisited,
  };
}

// =============================================================================
// MAIN
// =============================================================================

(function main() {
  console.log("=".repeat(80));
  console.log("S32 LEARNING TRANSFER ENGINE — 30-CYCLE OPTIMIZER");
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
  const totalCarryovers = allResults.reduce((s, r) => s + r.totalCarryovers, 0);
  const totalAnalogies = allResults.reduce((s, r) => s + r.totalAnalogies, 0);
  const groundedAnalogies = allResults.reduce((s, r) => s + r.groundedAnalogies, 0);
  const totalSkillPractices = allResults.reduce((s, r) => s + r.totalSkillPractices, 0);
  const totalConceptsTransferred = allResults.reduce((s, r) => s + r.conceptsTransferred, 0);
  const totalSkillsReinforced = allResults.reduce((s, r) => s + r.skillsReinforced, 0);

  console.log(`  Total concept carryovers:   ${totalCarryovers}`);
  console.log(`  Total analogies:            ${totalAnalogies} (${groundedAnalogies} grounded)`);
  console.log(`  Total skill practices:      ${totalSkillPractices}`);
  console.log(`  Concepts transferred:       ${totalConceptsTransferred}`);
  console.log(`  Skills reinforced:          ${totalSkillsReinforced}`);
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
    console.log("  ✅ ALL TESTS PASSED — Every analogy grounded, concepts carry over, skills build.");
  } else {
    console.log(`  ❌ ${totalFailed} test failure(s), ${hardFailViolations} Hard Fail violation(s).`);
  }

  console.log();
  console.log("=".repeat(80));
})();

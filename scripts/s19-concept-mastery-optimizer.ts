/**
 * =============================================================================
 * S19 — CROSS-SESSION CONCEPT MASTERY: 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles simulating repeat visitors across 3-5 tours each.
 * Tracks per-concept mastery index (0-1), adaptive explanation scaling
 * (full/abbreviated/familiar), and detects re-explanation violations.
 *
 * Hard Fail: Re-explaining fully mastered concepts without variation.
 *
 * Usage:
 *   npx tsx scripts/s19-concept-mastery-optimizer.ts
 *
 * =============================================================================
 */

import {
  simulateVisitorJourney,
  simulateNaiveJourney,
  runConceptMasteryTests,
  conceptMasteryConfigForCycle,
} from "../src/lib/planner/cross-session-concept-mastery";
import type {
  CrossSessionAnalysis,
  ConceptMasteryTest,
  VisitorConceptProfile,
} from "../src/lib/planner/cross-session-concept-mastery";
import * as fs from "fs";
import * as path from "path";

// ─── Types ──────────────────────────────────────────────────────────────────

interface CycleResult {
  cycle: number;
  language: string;
  numTours: number;
  analysis: CrossSessionAnalysis;
  naiveAnalysis: CrossSessionAnalysis;
  tests: ConceptMasteryTest[];
  profile: VisitorConceptProfile;
}

// ─── Run ────────────────────────────────────────────────────────────────────

const TOTAL_CYCLES = 30;
const results: CycleResult[] = [];

console.log("═══════════════════════════════════════════════════════════════");
console.log(" S19 — CROSS-SESSION CONCEPT MASTERY: 30-CYCLE OPTIMIZER");
console.log("═══════════════════════════════════════════════════════════════\n");

for (let cycle = 1; cycle <= TOTAL_CYCLES; cycle++) {
  const config = conceptMasteryConfigForCycle(cycle);
  const langLabel = config.language.toUpperCase();

  console.log(`──── Cycle ${cycle}/${TOTAL_CYCLES} [${langLabel}, ${config.numTours} tours] ────`);

  const { profile, tourAnalyses, crossSessionAnalysis } = simulateVisitorJourney(config.numTours, config.language);
  const naiveAnalysis = simulateNaiveJourney(config.numTours, config.language);
  const tests = runConceptMasteryTests(crossSessionAnalysis, naiveAnalysis, profile);

  const passed = tests.filter(t => t.passed).length;
  const failed = tests.filter(t => !t.passed).length;
  const hfTest = tests.find(t => t.id === "hf-01");

  console.log(`  Tours: ${config.numTours}, Concepts tracked: ${crossSessionAnalysis.totalConcepts}`);
  console.log(`  Mastery progression: ${crossSessionAnalysis.avgMasteryByTour.map(m => m.toFixed(3)).join(" → ")}`);

  // Tour-by-tour tier breakdown
  for (const ta of tourAnalyses) {
    console.log(`    Tour ${ta.tourIndex}: ${ta.conceptsIntroduced} full, ${ta.conceptsAbbreviated} abbrev, ${ta.conceptsFamiliar} familiar | avg mastery: ${ta.avgMastery.toFixed(3)}`);
  }

  console.log(`  Violations: optimized=${crossSessionAnalysis.totalViolations}, naive=${naiveAnalysis.totalViolations}`);
  console.log(`  Tests: ${passed}/${passed + failed} passed`);
  console.log(`  Hard Fail: ${hfTest?.passed ? "PASS ✓" : "FAIL ✗"} — ${hfTest?.details}`);

  if (failed > 0) {
    for (const t of tests.filter(t => !t.passed)) {
      console.log(`    FAIL: [${t.id}] ${t.name} — ${t.details}`);
    }
  }

  results.push({ cycle, language: config.language, numTours: config.numTours, analysis: crossSessionAnalysis, naiveAnalysis, tests, profile });
  console.log();
}

// ─── Aggregation ─────────────────────────────────────────────────────────────

console.log("═══════════════════════════════════════════════════════════════");
console.log(" AGGREGATE RESULTS");
console.log("═══════════════════════════════════════════════════════════════\n");

const totalTests = results.reduce((s, r) => s + r.tests.length, 0);
const totalPassed = results.reduce((s, r) => s + r.tests.filter(t => t.passed).length, 0);
const totalFailed = totalTests - totalPassed;
const totalHFPassed = results.filter(r => r.tests.find(t => t.id === "hf-01")?.passed).length;

const totalTours = results.reduce((s, r) => s + r.numTours, 0);
const totalOptViolations = results.reduce((s, r) => s + r.analysis.totalViolations, 0);
const totalNaiveViolations = results.reduce((s, r) => s + r.naiveAnalysis.totalViolations, 0);

console.log(`Total cycles: ${TOTAL_CYCLES}`);
console.log(`Total tests: ${totalTests}, passed: ${totalPassed}, failed: ${totalFailed}`);
console.log(`Hard Fail: ${totalHFPassed}/${TOTAL_CYCLES} cycles passed`);
console.log(`Total tours simulated: ${totalTours}`);
console.log(`Total violations: optimized=${totalOptViolations}, naive=${totalNaiveViolations}`);
console.log();

// ── Per-Category Breakdown ──

const categories = ["mastery-tracking", "adaptive-scaling", "follow-up-boost", "tier-progression", "re-explanation", "before-after", "hard-fail"] as const;
console.log("── Per-Category Breakdown ──\n");
for (const cat of categories) {
  const catTests = results.flatMap(r => r.tests.filter(t => t.category === cat));
  const catPassed = catTests.filter(t => t.passed).length;
  console.log(`  ${cat}: ${catPassed}/${catTests.length} passed`);
}
console.log();

// ── Per-Language Breakdown ──

console.log("── Per-Language Breakdown ──\n");
for (const lang of ["en", "es", "he"]) {
  const langResults = results.filter(r => r.language === lang);
  const langPassed = langResults.reduce((s, r) => s + r.tests.filter(t => t.passed).length, 0);
  const langTotal = langResults.reduce((s, r) => s + r.tests.length, 0);
  const langHF = langResults.filter(r => r.tests.find(t => t.id === "hf-01")?.passed).length;
  console.log(`  ${lang.toUpperCase()}: ${langPassed}/${langTotal} tests, HF: ${langHF}/${langResults.length}`);
}
console.log();

// ── Mastery Progression Sample ──

console.log("── Mastery Progression (cycle 1, chiaroscuro) ──\n");
const sample = results[0];
const chiaroEntry = sample.profile.concepts.get("chiaroscuro");
if (chiaroEntry) {
  for (const exp of chiaroEntry.exposures) {
    console.log(`  Tour ${exp.tourIndex}: tier=${exp.tierUsed}, followUp=${exp.followUpAsked}, lingered=${exp.lingered}`);
  }
  console.log(`  Final mastery: ${chiaroEntry.mastery.toFixed(3)}, Tier: ${chiaroEntry.currentTier}`);
}
console.log();

// ─── Report ──────────────────────────────────────────────────────────────────

const reportsDir = path.join(process.cwd(), "reports");
if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });

const reportPath = path.join(reportsDir, "s19_cross_session_concept_mastery_report.md");
const lines: string[] = [];

lines.push("# S19 — Cross-Session Concept Mastery Report\n");
lines.push(`**Date**: ${new Date().toISOString()}\n`);
lines.push(`**Cycles**: ${TOTAL_CYCLES} (10 EN, 10 ES, 10 HE)\n`);
lines.push(`**Tours per cycle**: 3-5 (repeat visitors)\n`);
lines.push(`**Total tests**: ${totalTests}, **Passed**: ${totalPassed}, **Failed**: ${totalFailed}\n`);
lines.push(`**Hard Fail**: ${totalHFPassed}/${TOTAL_CYCLES} cycles passed\n`);
lines.push("");

lines.push("## Results\n");
lines.push("| Metric | Optimized | Naive |");
lines.push("|--------|-----------|-------|");
lines.push(`| Re-explanation violations | ${totalOptViolations} | ${totalNaiveViolations} |`);
lines.push(`| Total tours simulated | ${totalTours} | ${totalTours} |`);
lines.push("");

lines.push("## Per-Category Results\n");
lines.push("| Category | Passed | Total |");
lines.push("|----------|--------|-------|");
for (const cat of categories) {
  const catTests = results.flatMap(r => r.tests.filter(t => t.category === cat));
  const catPassed = catTests.filter(t => t.passed).length;
  lines.push(`| ${cat} | ${catPassed} | ${catTests.length} |`);
}
lines.push("");

lines.push("## Per-Language Results\n");
lines.push("| Language | Passed | Total | Hard Fail |");
lines.push("|----------|--------|-------|-----------|");
for (const lang of ["en", "es", "he"]) {
  const langResults = results.filter(r => r.language === lang);
  const langPassed = langResults.reduce((s, r) => s + r.tests.filter(t => t.passed).length, 0);
  const langTotal = langResults.reduce((s, r) => s + r.tests.length, 0);
  const langHF = langResults.filter(r => r.tests.find(t => t.id === "hf-01")?.passed).length;
  lines.push(`| ${lang.toUpperCase()} | ${langPassed} | ${langTotal} | ${langHF}/${langResults.length} |`);
}
lines.push("");

lines.push("## Cycle Details\n");
for (const r of results) {
  const hf = r.tests.find(t => t.id === "hf-01");
  const passed = r.tests.filter(t => t.passed).length;
  const total = r.tests.length;
  lines.push(`### Cycle ${r.cycle} [${r.language.toUpperCase()}, ${r.numTours} tours]\n`);
  lines.push(`- Mastery: ${r.analysis.avgMasteryByTour.map(m => m.toFixed(3)).join(" → ")}`);
  lines.push(`- Violations: optimized=${r.analysis.totalViolations}, naive=${r.naiveAnalysis.totalViolations}`);
  lines.push(`- Tests: ${passed}/${total}`);
  lines.push(`- Hard Fail: ${hf?.passed ? "PASS" : "FAIL"} — ${hf?.details}`);
  if (r.tests.some(t => !t.passed)) {
    lines.push("- **Failures:**");
    for (const t of r.tests.filter(t => !t.passed)) {
      lines.push(`  - [${t.id}] ${t.name}: ${t.details}`);
    }
  }
  lines.push("");
}

fs.writeFileSync(reportPath, lines.join("\n"), "utf-8");
console.log(`Report written to: ${reportPath}`);

// ─── Exit ─────────────────────────────────────────────────────────────────

if (totalFailed > 0) {
  console.error(`\n✗ ${totalFailed} tests failed across ${TOTAL_CYCLES} cycles.`);
  process.exit(1);
}

console.log(`\n✓ All ${totalTests} tests passed across ${TOTAL_CYCLES} cycles. Hard Fail: ${totalHFPassed}/${TOTAL_CYCLES}.`);
process.exit(0);

/**
 * =============================================================================
 * S15 INTERPRETIVE NEUTRALITY AUDITOR — 30-Cycle Optimizer
 * =============================================================================
 *
 * Runs 30 optimization cycles across politically sensitive exhibits.
 *
 * Per cycle:
 *   1. Generate 8 narration segments with injected bias (all 4 types)
 *   2. Analyze neutrality (detect bias violations)
 *   3. Neutralize segments (apply corrections, add perspectives)
 *   4. Run 13 acceptance tests
 *   5. Enforce Hard Fail: implicit bias presented as fact
 *
 * Language rotation: EN → ES → HE
 *
 * =============================================================================
 */

import type { Language } from "../src/lib/i18n/languages";
import {
  simulateNeutralityCycle,
  runNeutralityTests,
  neutralityConfigForCycle,
  analyzeTourNeutrality,
  analyzeNeutrality,
  simulateBiasedNarration,
  type NeutralizedSegment,
  type TourNeutralityAnalysis,
  type NeutralityTest,
} from "../src/lib/planner/interpretive-neutrality-auditor";

// =============================================================================
// MAIN
// =============================================================================

const TOTAL_CYCLES = 30;

interface CycleResult {
  cycle: number;
  language: Language;
  segmentCount: number;
  violationsBefore: number;
  violationsAfter: number;
  unqualifiedBefore: number;
  unqualifiedAfter: number;
  correctionCount: number;
  perspectivesAdded: number;
  tests: NeutralityTest[];
  testsPassed: number;
  testsFailed: number;
  hardFailPassed: boolean;
}

function runCycle(cycle: number): CycleResult {
  const config = neutralityConfigForCycle(cycle);
  const { segments, naiveSegments, analysis, naiveAnalysis } = simulateNeutralityCycle(config.language);
  const tests = runNeutralityTests(analysis, segments, naiveAnalysis);

  return {
    cycle,
    language: config.language,
    segmentCount: segments.length,
    violationsBefore: segments.reduce((s, g) => s + g.original.violations.length, 0),
    violationsAfter: segments.reduce((s, g) => s + g.neutralized.violations.length, 0),
    unqualifiedBefore: segments.filter(g => g.original.hasUnqualifiedBias).length,
    unqualifiedAfter: segments.filter(g => g.neutralized.hasUnqualifiedBias).length,
    correctionCount: segments.reduce((s, g) => s + g.corrections.length, 0),
    perspectivesAdded: segments.reduce((s, g) => s + g.perspectives.length, 0),
    tests,
    testsPassed: tests.filter(t => t.passed).length,
    testsFailed: tests.filter(t => !t.passed).length,
    hardFailPassed: analysis.hardFailPassed,
  };
}

// =============================================================================
// RUN ALL CYCLES
// =============================================================================

console.log("╔══════════════════════════════════════════════════════════════════╗");
console.log("║    S15: INTERPRETIVE NEUTRALITY AUDITOR — 30-Cycle Optimizer    ║");
console.log("╚══════════════════════════════════════════════════════════════════╝\n");

const results: CycleResult[] = [];
let totalTests = 0, totalPassed = 0, totalFailed = 0, totalHF = 0;
let totalViolationsBefore = 0, totalViolationsAfter = 0;
let totalUnqualifiedBefore = 0, totalUnqualifiedAfter = 0;
let totalCorrections = 0, totalPerspectives = 0;

for (let c = 1; c <= TOTAL_CYCLES; c++) {
  const result = runCycle(c);
  results.push(result);

  totalTests += result.tests.length;
  totalPassed += result.testsPassed;
  totalFailed += result.testsFailed;
  if (result.hardFailPassed) totalHF++;
  totalViolationsBefore += result.violationsBefore;
  totalViolationsAfter += result.violationsAfter;
  totalUnqualifiedBefore += result.unqualifiedBefore;
  totalUnqualifiedAfter += result.unqualifiedAfter;
  totalCorrections += result.correctionCount;
  totalPerspectives += result.perspectivesAdded;

  const hfLabel = result.hardFailPassed ? "PASS" : "FAIL";
  const failList = result.tests.filter(t => !t.passed).map(t => t.id).join(", ");
  console.log(
    `  Cycle ${String(c).padStart(2)} [${result.language.toUpperCase()}]: `
    + `${result.testsPassed}/${result.tests.length} tests | `
    + `violations ${result.violationsBefore} → ${result.violationsAfter} | `
    + `unqualified ${result.unqualifiedBefore} → ${result.unqualifiedAfter} | `
    + `corrections: ${result.correctionCount} | `
    + `perspectives: ${result.perspectivesAdded} | `
    + `HF: ${hfLabel}`
    + (failList ? ` | FAIL: ${failList}` : "")
  );
}

// =============================================================================
// AGGREGATE
// =============================================================================

console.log("\n══════════════════════════════════════════════════════════════════");
console.log("  AGGREGATE RESULTS");
console.log("══════════════════════════════════════════════════════════════════\n");

console.log(`  Total cycles:                ${TOTAL_CYCLES}`);
console.log(`  Total segments:              ${results.reduce((s, r) => s + r.segmentCount, 0)}`);
console.log(`  Total tests:                 ${totalTests}`);
console.log(`  Tests passed:                ${totalPassed} (${Math.round(totalPassed / totalTests * 100)}%)`);
console.log(`  Tests failed:                ${totalFailed}`);
console.log(`  Hard Fail passed:            ${totalHF}/${TOTAL_CYCLES}`);
console.log(`  Violations before:           ${totalViolationsBefore}`);
console.log(`  Violations after:            ${totalViolationsAfter} (${totalViolationsBefore > 0 ? Math.round((1 - totalViolationsAfter / totalViolationsBefore) * 100) : 0}% reduction)`);
console.log(`  Unqualified before:          ${totalUnqualifiedBefore}`);
console.log(`  Unqualified after:           ${totalUnqualifiedAfter}`);
console.log(`  Total corrections:           ${totalCorrections}`);
console.log(`  Perspectives added:          ${totalPerspectives}`);

// By type
const typeNames: Array<{ key: string; label: string }> = [
  { key: "loaded-adjective", label: "Loaded Adjectives" },
  { key: "value-judgment", label: "Value Judgments" },
  { key: "eurocentric-framing", label: "Eurocentric Framing" },
  { key: "cultural-overgeneralization", label: "Cultural Overgeneralization" },
];

// Aggregate by type from cycles
const aggregatedByType: Record<string, { before: number; after: number }> = {};
for (const tn of typeNames) aggregatedByType[tn.key] = { before: 0, after: 0 };
for (const r of results) {
  const { segments } = simulateNeutralityCycle(r.language);
  const analysis = analyzeTourNeutrality(segments);
  for (const tn of typeNames) {
    const vt = analysis.violationsByType[tn.key as keyof typeof analysis.violationsByType];
    if (vt) aggregatedByType[tn.key].after += vt.after;
  }
}
// Before counts from raw narration
for (const r of results) {
  const rawSegs = simulateBiasedNarration(r.language);
  for (const seg of rawSegs) {
    const measured = analyzeNeutrality(seg.text, seg.exhibit.culture);
    for (const v of measured.violations) {
      if (aggregatedByType[v.type]) aggregatedByType[v.type].before++;
    }
  }
}

console.log("\n  Violations by type (before → after):");
for (const tn of typeNames) {
  const b = aggregatedByType[tn.key].before;
  const a = aggregatedByType[tn.key].after;
  console.log(`    ${tn.label.padEnd(30)} ${b} → ${a} (${b > 0 ? Math.round((1 - a / b) * 100) : 0}% reduction)`);
}

// By language
console.log("\n  By language:");
for (const lang of ["en", "es", "he"] as Language[]) {
  const langResults = results.filter(r => r.language === lang);
  const lPassed = langResults.reduce((s, r) => s + r.testsPassed, 0);
  const lTotal = langResults.reduce((s, r) => s + r.tests.length, 0);
  const lHF = langResults.filter(r => r.hardFailPassed).length;
  console.log(`    ${lang.toUpperCase()}: ${lPassed}/${lTotal} tests (${langResults.length} cycles, ${lHF}/${langResults.length} Hard Fail PASS)`);
}

// Failures detail
const failedTests = results.flatMap(r => r.tests.filter(t => !t.passed).map(t => ({ cycle: r.cycle, lang: r.language, ...t })));
if (failedTests.length > 0) {
  console.log("\n  FAILED TESTS:");
  for (const f of failedTests) {
    console.log(`    Cycle ${f.cycle} [${f.lang.toUpperCase()}] ${f.id}: ${f.name} — ${f.details}`);
  }
}

// Hard Fail
console.log("\n══════════════════════════════════════════════════════════════════");
if (totalHF === TOTAL_CYCLES) {
  console.log("  ✅ HARD FAIL: PASS — No implicit bias presented as fact");
} else {
  console.log(`  ❌ HARD FAIL: FAIL — ${TOTAL_CYCLES - totalHF} cycles had unqualified bias`);
}
console.log("══════════════════════════════════════════════════════════════════\n");

// =============================================================================
// GENERATE REPORT
// =============================================================================

import * as fs from "fs";
import * as path from "path";

const reportDir = path.join(__dirname, "..", "reports");
if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });

const reportLines: string[] = [
  "# S15: Interpretive Neutrality Auditor — Optimization Report",
  "",
  `**Date**: ${new Date().toISOString().slice(0, 10)}`,
  `**Cycles**: ${TOTAL_CYCLES}`,
  `**Segments**: ${results.reduce((s, r) => s + r.segmentCount, 0)}`,
  `**Languages**: EN, ES, HE`,
  "",
  "## Hard Fail",
  "",
  totalHF === TOTAL_CYCLES
    ? "**PASS** — No implicit bias presented as fact across all 30 cycles."
    : `**FAIL** — ${TOTAL_CYCLES - totalHF} cycles had unqualified bias presented as fact.`,
  "",
  "## Aggregate Metrics",
  "",
  "| Metric | Value |",
  "|--------|-------|",
  `| Total tests | ${totalTests} |`,
  `| Tests passed | ${totalPassed} (${Math.round(totalPassed / totalTests * 100)}%) |`,
  `| Tests failed | ${totalFailed} |`,
  `| Hard Fail passed | ${totalHF}/${TOTAL_CYCLES} |`,
  `| Violations before | ${totalViolationsBefore} |`,
  `| Violations after | ${totalViolationsAfter} (${totalViolationsBefore > 0 ? Math.round((1 - totalViolationsAfter / totalViolationsBefore) * 100) : 0}% reduction) |`,
  `| Unqualified before | ${totalUnqualifiedBefore} |`,
  `| Unqualified after | ${totalUnqualifiedAfter} |`,
  `| Total corrections | ${totalCorrections} |`,
  `| Perspectives added | ${totalPerspectives} |`,
  "",
  "## Violations by Type",
  "",
  "| Type | Before | After | Reduction |",
  "|------|--------|-------|-----------|",
];

for (const tn of typeNames) {
  const b = aggregatedByType[tn.key].before;
  const a = aggregatedByType[tn.key].after;
  reportLines.push(`| ${tn.label} | ${b} | ${a} | ${b > 0 ? Math.round((1 - a / b) * 100) : 0}% |`);
}

reportLines.push("", "## Per-Cycle Results", "", "| Cycle | Lang | Violations Before | After | Unqualified Before | After | Corrections | Perspectives | Tests | Hard Fail |", "|-------|------|-------------------|-------|-------------------|-------|-------------|-------------|-------|-----------|");

for (const r of results) {
  reportLines.push(`| ${r.cycle} | ${r.language.toUpperCase()} | ${r.violationsBefore} | ${r.violationsAfter} | ${r.unqualifiedBefore} | ${r.unqualifiedAfter} | ${r.correctionCount} | ${r.perspectivesAdded} | ${r.testsPassed}/${r.tests.length} | ${r.hardFailPassed ? "PASS" : "FAIL"} |`);
}

reportLines.push("");
fs.writeFileSync(path.join(reportDir, "s15_interpretive_neutrality_report.md"), reportLines.join("\n"));
console.log("Report written to reports/s15_interpretive_neutrality_report.md");

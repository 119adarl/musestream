/**
 * =============================================================================
 * S12 TEMPORAL FRAMING GUARD — 30-Cycle Optimizer
 * =============================================================================
 *
 * Runs 30 optimization cycles to detect and correct temporal framing violations.
 *
 * Per cycle:
 *   1. Generate 8 narration segments with injected violations (all 4 types)
 *   2. Classify era for each exhibit
 *   3. Analyze temporal framing (detect violations)
 *   4. Guard segments (apply corrections)
 *   5. Run 12 acceptance tests
 *   6. Enforce Hard Fail: no uncontextualized anachronistic framing
 *
 * Language rotation: EN → ES → HE
 *
 * =============================================================================
 */

import type { Language } from "../src/lib/i18n/languages";
import {
  analyzeTemporalFraming,
  guardSegment,
  analyzeTourTemporalFraming,
  simulateTemporalGuardCycle,
  runTemporalGuardTests,
  classifyEra,
  temporalGuardConfigForCycle,
  simulateTemporalNarration,
  type TemporalGuardedSegment,
  type TourTemporalAnalysis,
  type TemporalGuardTest,
} from "../src/lib/planner/temporal-framing-guard";

// =============================================================================
// MAIN
// =============================================================================

const TOTAL_CYCLES = 30;
const TESTS_PER_CYCLE = 12;

interface CycleResult {
  cycle: number;
  language: Language;
  segmentCount: number;
  violationsBefore: number;
  violationsAfter: number;
  uncontextualizedBefore: number;
  uncontextualizedAfter: number;
  correctionCount: number;
  tests: TemporalGuardTest[];
  testsPassed: number;
  testsFailed: number;
  hardFailPassed: boolean;
}

function runCycle(cycle: number): CycleResult {
  const config = temporalGuardConfigForCycle(cycle);
  const { guarded, naiveGuarded, analysis, naiveAnalysis } = simulateTemporalGuardCycle(config.language);
  const tests = runTemporalGuardTests(analysis, guarded, naiveAnalysis);

  return {
    cycle,
    language: config.language,
    segmentCount: guarded.length,
    violationsBefore: guarded.reduce((s, g) => s + g.original.violations.length, 0),
    violationsAfter: guarded.reduce((s, g) => s + g.guarded.violations.length, 0),
    uncontextualizedBefore: guarded.filter(g => g.original.hasUncontextualizedViolation).length,
    uncontextualizedAfter: guarded.filter(g => g.guarded.hasUncontextualizedViolation).length,
    correctionCount: guarded.reduce((s, g) => s + g.corrections.length, 0),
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
console.log("║         S12: TEMPORAL FRAMING GUARD — 30-Cycle Optimizer        ║");
console.log("╚══════════════════════════════════════════════════════════════════╝\n");

const results: CycleResult[] = [];
let totalTests = 0;
let totalPassed = 0;
let totalFailed = 0;
let totalHardFailPassed = 0;
let totalViolationsBefore = 0;
let totalViolationsAfter = 0;
let totalUncontextualizedBefore = 0;
let totalUncontextualizedAfter = 0;
let totalCorrections = 0;

for (let c = 1; c <= TOTAL_CYCLES; c++) {
  const result = runCycle(c);
  results.push(result);

  totalTests += result.tests.length;
  totalPassed += result.testsPassed;
  totalFailed += result.testsFailed;
  if (result.hardFailPassed) totalHardFailPassed++;
  totalViolationsBefore += result.violationsBefore;
  totalViolationsAfter += result.violationsAfter;
  totalUncontextualizedBefore += result.uncontextualizedBefore;
  totalUncontextualizedAfter += result.uncontextualizedAfter;
  totalCorrections += result.correctionCount;

  const hfLabel = result.hardFailPassed ? "PASS" : "FAIL";
  const failList = result.tests.filter(t => !t.passed).map(t => t.id).join(", ");
  console.log(
    `  Cycle ${String(c).padStart(2)} [${result.language.toUpperCase()}]: `
    + `${result.testsPassed}/${result.tests.length} tests | `
    + `violations ${result.violationsBefore} → ${result.violationsAfter} | `
    + `uncontextualized ${result.uncontextualizedBefore} → ${result.uncontextualizedAfter} | `
    + `corrections: ${result.correctionCount} | `
    + `Hard Fail: ${hfLabel}`
    + (failList ? ` | FAILURES: ${failList}` : "")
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
console.log(`  Hard Fail passed:            ${totalHardFailPassed}/${TOTAL_CYCLES}`);
console.log(`  Violations before:           ${totalViolationsBefore}`);
console.log(`  Violations after:            ${totalViolationsAfter} (${Math.round((1 - totalViolationsAfter / totalViolationsBefore) * 100)}% reduction)`);
console.log(`  Uncontextualized before:     ${totalUncontextualizedBefore}`);
console.log(`  Uncontextualized after:      ${totalUncontextualizedAfter}`);
console.log(`  Total corrections:           ${totalCorrections}`);

// By type breakdown
const typeNames: Array<{ key: string; label: string }> = [
  { key: "presentism", label: "Presentism" },
  { key: "anachronistic-language", label: "Anachronistic Language" },
  { key: "modern-moral-framing", label: "Modern Moral Framing" },
  { key: "time-compression", label: "Time Compression" },
];
console.log("\n  Violations by type (before → after):");
const aggregatedByType: Record<string, { before: number; after: number }> = {};
for (const tn of typeNames) aggregatedByType[tn.key] = { before: 0, after: 0 };
for (const r of results) {
  const { guarded } = simulateTemporalGuardCycle(r.language);
  const analysis = analyzeTourTemporalFraming(guarded);
  for (const tn of typeNames) {
    const vt = analysis.violationsByType[tn.key as keyof typeof analysis.violationsByType];
    if (vt) {
      // Use original count from the cycle
      aggregatedByType[tn.key].after += vt.after;
    }
  }
}
// Re-count before from results
for (const r of results) {
  const segments = simulateTemporalNarration(r.language);
  for (const seg of segments) {
    const era = classifyEra(seg.exhibit.date, seg.exhibit.period);
    const measured = analyzeTemporalFraming(seg.text, era);
    for (const v of measured.violations) {
      if (aggregatedByType[v.type]) aggregatedByType[v.type].before++;
    }
  }
}
for (const tn of typeNames) {
  const b = aggregatedByType[tn.key].before;
  const a = aggregatedByType[tn.key].after;
  console.log(`    ${tn.label.padEnd(25)} ${b} → ${a} (${b > 0 ? Math.round((1 - a / b) * 100) : 0}% reduction)`);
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
if (totalHardFailPassed === TOTAL_CYCLES) {
  console.log("  ✅ HARD FAIL: PASS — No uncontextualized anachronistic framing");
} else {
  console.log(`  ❌ HARD FAIL: FAIL — ${TOTAL_CYCLES - totalHardFailPassed} cycles had uncontextualized violations`);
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
  "# S12: Temporal Framing Guard — Optimization Report",
  "",
  `**Date**: ${new Date().toISOString().slice(0, 10)}`,
  `**Cycles**: ${TOTAL_CYCLES}`,
  `**Segments**: ${results.reduce((s, r) => s + r.segmentCount, 0)}`,
  `**Languages**: EN, ES, HE`,
  "",
  "## Hard Fail",
  "",
  totalHardFailPassed === TOTAL_CYCLES
    ? "**PASS** — No uncontextualized anachronistic framing across all 30 cycles."
    : `**FAIL** — ${TOTAL_CYCLES - totalHardFailPassed} cycles had uncontextualized anachronistic framing.`,
  "",
  "## Aggregate Metrics",
  "",
  "| Metric | Value |",
  "|--------|-------|",
  `| Total tests | ${totalTests} |`,
  `| Tests passed | ${totalPassed} (${Math.round(totalPassed / totalTests * 100)}%) |`,
  `| Tests failed | ${totalFailed} |`,
  `| Hard Fail passed | ${totalHardFailPassed}/${TOTAL_CYCLES} |`,
  `| Violations before | ${totalViolationsBefore} |`,
  `| Violations after | ${totalViolationsAfter} (${Math.round((1 - totalViolationsAfter / totalViolationsBefore) * 100)}% reduction) |`,
  `| Uncontextualized before | ${totalUncontextualizedBefore} |`,
  `| Uncontextualized after | ${totalUncontextualizedAfter} |`,
  `| Total corrections | ${totalCorrections} |`,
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

reportLines.push("", "## Per-Cycle Results", "", "| Cycle | Lang | Violations Before | After | Uncontextualized Before | After | Corrections | Tests | Hard Fail |", "|-------|------|-------------------|-------|------------------------|-------|-------------|-------|-----------|");

for (const r of results) {
  reportLines.push(`| ${r.cycle} | ${r.language.toUpperCase()} | ${r.violationsBefore} | ${r.violationsAfter} | ${r.uncontextualizedBefore} | ${r.uncontextualizedAfter} | ${r.correctionCount} | ${r.testsPassed}/${r.tests.length} | ${r.hardFailPassed ? "PASS" : "FAIL"} |`);
}

reportLines.push("");
fs.writeFileSync(path.join(reportDir, "s12_temporal_framing_guard_report.md"), reportLines.join("\n"));
console.log("Report written to reports/s12_temporal_framing_guard_report.md");

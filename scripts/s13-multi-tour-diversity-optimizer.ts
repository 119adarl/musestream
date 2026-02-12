/**
 * =============================================================================
 * S13 MULTI-TOUR DIVERSITY ENGINE — 30-Cycle-Per-Museum Optimizer
 * =============================================================================
 *
 * Runs 30 optimization cycles PER MUSEUM (3 museums × 30 cycles = 90 total).
 *
 * Per cycle:
 *   1. Generate 5 consecutive tours for the same museum
 *   2. Compare each consecutive pair: stop overlap, phrase reuse, arc similarity
 *   3. Apply rotation logic, theme alternation, concept decay
 *   4. Run 9 acceptance tests
 *   5. Enforce Hard Fail: >70% structural similarity between any pair
 *
 * Language rotation: EN → ES → HE (cycles within each museum)
 *
 * =============================================================================
 */

import type { Language } from "../src/lib/i18n/languages";
import {
  simulateDiversityCycle,
  getSimMuseumCount,
  getSimMuseumName,
  type CycleResult,
  type DiversityTest,
} from "../src/lib/planner/multi-tour-diversity-engine";

// =============================================================================
// CONFIGURATION
// =============================================================================

const MUSEUMS = getSimMuseumCount(); // 3 museums
const CYCLES_PER_MUSEUM = 30;
const TOURS_PER_CYCLE = 5;
const TESTS_PER_CYCLE = 9;

// =============================================================================
// MAIN
// =============================================================================

console.log("╔══════════════════════════════════════════════════════════════════╗");
console.log("║     S13: MULTI-TOUR DIVERSITY ENGINE — 30-Cycle-Per-Museum      ║");
console.log("╚══════════════════════════════════════════════════════════════════╝\n");

interface MuseumResults {
  museumId: string;
  museumName: string;
  cycles: CycleResult[];
  totalTests: number;
  totalPassed: number;
  totalFailed: number;
  hardFailPassed: number;
  avgOptOverlap: number;
  avgOptPhrase: number;
  avgOptArc: number;
  avgOptStructural: number;
  avgNaiveOverlap: number;
  avgNaivePhrase: number;
  avgNaiveArc: number;
  avgNaiveStructural: number;
}

const allMuseumResults: MuseumResults[] = [];
const langs: Language[] = ["en", "es", "he"];

for (let m = 0; m < MUSEUMS; m++) {
  const museumName = getSimMuseumName(m);
  console.log(`\n  ┌─ Museum ${m + 1}/${MUSEUMS}: ${museumName}`);
  console.log("  │");

  const cycles: CycleResult[] = [];
  let mTests = 0, mPassed = 0, mFailed = 0, mHF = 0;
  let sumOptOverlap = 0, sumOptPhrase = 0, sumOptArc = 0, sumOptStruct = 0;
  let sumNaiveOverlap = 0, sumNaivePhrase = 0, sumNaiveArc = 0, sumNaiveStruct = 0;

  for (let c = 1; c <= CYCLES_PER_MUSEUM; c++) {
    const lang = langs[(c - 1) % 3];
    const result = simulateDiversityCycle(m, TOURS_PER_CYCLE, lang);
    cycles.push(result);

    const passed = result.tests.filter(t => t.passed).length;
    const failed = result.tests.filter(t => !t.passed).length;
    mTests += result.tests.length;
    mPassed += passed;
    mFailed += failed;
    if (result.hardFailPassed) mHF++;

    sumOptOverlap += result.optimizedAnalysis.avgStopOverlap;
    sumOptPhrase += result.optimizedAnalysis.avgPhraseReuse;
    sumOptArc += result.optimizedAnalysis.avgArcSimilarity;
    sumOptStruct += result.optimizedAnalysis.avgStructuralSimilarity;
    sumNaiveOverlap += result.naiveAnalysis.avgStopOverlap;
    sumNaivePhrase += result.naiveAnalysis.avgPhraseReuse;
    sumNaiveArc += result.naiveAnalysis.avgArcSimilarity;
    sumNaiveStruct += result.naiveAnalysis.avgStructuralSimilarity;

    const hfLabel = result.hardFailPassed ? "PASS" : "FAIL";
    const failList = result.tests.filter(t => !t.passed).map(t => t.id).join(", ");
    console.log(
      `  │  Cycle ${String(c).padStart(2)} [${lang.toUpperCase()}]: `
      + `${passed}/${result.tests.length} tests | `
      + `overlap ${result.optimizedAnalysis.avgStopOverlap.toFixed(1)}% | `
      + `phrase ${result.optimizedAnalysis.avgPhraseReuse.toFixed(1)}% | `
      + `arc ${result.optimizedAnalysis.avgArcSimilarity.toFixed(3)} | `
      + `structural ${(result.optimizedAnalysis.avgStructuralSimilarity * 100).toFixed(1)}% | `
      + `HF: ${hfLabel}`
      + (failList ? ` | FAIL: ${failList}` : "")
    );
  }

  const n = CYCLES_PER_MUSEUM;
  allMuseumResults.push({
    museumId: cycles[0].museumId,
    museumName,
    cycles,
    totalTests: mTests,
    totalPassed: mPassed,
    totalFailed: mFailed,
    hardFailPassed: mHF,
    avgOptOverlap: sumOptOverlap / n,
    avgOptPhrase: sumOptPhrase / n,
    avgOptArc: sumOptArc / n,
    avgOptStructural: sumOptStruct / n,
    avgNaiveOverlap: sumNaiveOverlap / n,
    avgNaivePhrase: sumNaivePhrase / n,
    avgNaiveArc: sumNaiveArc / n,
    avgNaiveStructural: sumNaiveStruct / n,
  });

  console.log("  │");
  console.log(`  │  Summary: ${mPassed}/${mTests} tests, ${mHF}/${n} Hard Fail PASS`);
  console.log(`  └─`);
}

// =============================================================================
// AGGREGATE
// =============================================================================

console.log("\n══════════════════════════════════════════════════════════════════");
console.log("  AGGREGATE RESULTS");
console.log("══════════════════════════════════════════════════════════════════\n");

const totalCycles = allMuseumResults.reduce((s, m) => s + m.cycles.length, 0);
const totalTests = allMuseumResults.reduce((s, m) => s + m.totalTests, 0);
const totalPassed = allMuseumResults.reduce((s, m) => s + m.totalPassed, 0);
const totalFailed = allMuseumResults.reduce((s, m) => s + m.totalFailed, 0);
const totalHF = allMuseumResults.reduce((s, m) => s + m.hardFailPassed, 0);
const totalTours = totalCycles * TOURS_PER_CYCLE;

console.log(`  Museums tested:              ${MUSEUMS}`);
console.log(`  Cycles per museum:           ${CYCLES_PER_MUSEUM}`);
console.log(`  Total cycles:                ${totalCycles}`);
console.log(`  Tours per cycle:             ${TOURS_PER_CYCLE}`);
console.log(`  Total tours generated:       ${totalTours}`);
console.log(`  Total tests:                 ${totalTests}`);
console.log(`  Tests passed:                ${totalPassed} (${Math.round(totalPassed / totalTests * 100)}%)`);
console.log(`  Tests failed:                ${totalFailed}`);
console.log(`  Hard Fail passed:            ${totalHF}/${totalCycles}`);

console.log("\n  Per-Museum Comparison (Optimized vs Naive):");
console.log("  ┌────────────────────────────┬──────────────┬──────────────┬──────────────┬──────────────┐");
console.log("  │ Museum                     │ Stop Overlap │ Phrase Reuse │ Arc Similar  │ Structural   │");
console.log("  ├────────────────────────────┼──────────────┼──────────────┼──────────────┼──────────────┤");
for (const mr of allMuseumResults) {
  const name = mr.museumName.substring(0, 26).padEnd(26);
  console.log(
    `  │ ${name} │ `
    + `${mr.avgOptOverlap.toFixed(1).padStart(5)}%/${mr.avgNaiveOverlap.toFixed(1).padStart(5)}% │ `
    + `${mr.avgOptPhrase.toFixed(1).padStart(5)}%/${mr.avgNaivePhrase.toFixed(1).padStart(5)}% │ `
    + `${mr.avgOptArc.toFixed(3).padStart(5)}/${mr.avgNaiveArc.toFixed(3).padStart(5)} │ `
    + `${(mr.avgOptStructural * 100).toFixed(1).padStart(5)}%/${(mr.avgNaiveStructural * 100).toFixed(1).padStart(5)}% │`
  );
}
console.log("  └────────────────────────────┴──────────────┴──────────────┴──────────────┴──────────────┘");

// Failures detail
const allFailed = allMuseumResults.flatMap(mr =>
  mr.cycles.flatMap(c =>
    c.tests.filter(t => !t.passed).map(t => ({
      museum: mr.museumName, cycle: mr.cycles.indexOf(c) + 1, lang: c.language, ...t,
    }))
  )
);
if (allFailed.length > 0) {
  console.log("\n  FAILED TESTS:");
  for (const f of allFailed) {
    console.log(`    [${f.museum}] Cycle ${f.cycle} [${f.lang.toUpperCase()}] ${f.id}: ${f.name} — ${f.details}`);
  }
}

// By language
console.log("\n  By language:");
for (const lang of langs) {
  const langCycles = allMuseumResults.flatMap(mr => mr.cycles.filter(c => c.language === lang));
  const lPassed = langCycles.reduce((s, c) => s + c.tests.filter(t => t.passed).length, 0);
  const lTotal = langCycles.reduce((s, c) => s + c.tests.length, 0);
  const lHF = langCycles.filter(c => c.hardFailPassed).length;
  console.log(`    ${lang.toUpperCase()}: ${lPassed}/${lTotal} tests (${langCycles.length} cycles, ${lHF}/${langCycles.length} Hard Fail PASS)`);
}

// Hard Fail summary
console.log("\n══════════════════════════════════════════════════════════════════");
if (totalHF === totalCycles) {
  console.log("  ✅ HARD FAIL: PASS — No tour pair >70% structural similarity");
} else {
  console.log(`  ❌ HARD FAIL: FAIL — ${totalCycles - totalHF} cycles exceeded 70% structural similarity`);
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
  "# S13: Multi-Tour Diversity Engine — Optimization Report",
  "",
  `**Date**: ${new Date().toISOString().slice(0, 10)}`,
  `**Museums**: ${MUSEUMS}`,
  `**Cycles per museum**: ${CYCLES_PER_MUSEUM}`,
  `**Total cycles**: ${totalCycles}`,
  `**Tours per cycle**: ${TOURS_PER_CYCLE}`,
  `**Total tours**: ${totalTours}`,
  `**Languages**: EN, ES, HE`,
  "",
  "## Hard Fail",
  "",
  totalHF === totalCycles
    ? "**PASS** — No consecutive tour pair exceeded 70% structural similarity across all cycles."
    : `**FAIL** — ${totalCycles - totalHF} cycles had tour pairs exceeding 70% structural similarity.`,
  "",
  "## Aggregate Metrics",
  "",
  "| Metric | Value |",
  "|--------|-------|",
  `| Total tests | ${totalTests} |`,
  `| Tests passed | ${totalPassed} (${Math.round(totalPassed / totalTests * 100)}%) |`,
  `| Tests failed | ${totalFailed} |`,
  `| Hard Fail passed | ${totalHF}/${totalCycles} |`,
  "",
  "## Per-Museum Results",
  "",
  "| Museum | Avg Stop Overlap (Opt/Naive) | Avg Phrase Reuse (Opt/Naive) | Avg Arc Similarity (Opt/Naive) | Avg Structural (Opt/Naive) | Tests | Hard Fail |",
  "|--------|------|------|------|------|-------|-----------|",
];

for (const mr of allMuseumResults) {
  reportLines.push(
    `| ${mr.museumName} | ${mr.avgOptOverlap.toFixed(1)}% / ${mr.avgNaiveOverlap.toFixed(1)}% `
    + `| ${mr.avgOptPhrase.toFixed(1)}% / ${mr.avgNaivePhrase.toFixed(1)}% `
    + `| ${mr.avgOptArc.toFixed(3)} / ${mr.avgNaiveArc.toFixed(3)} `
    + `| ${(mr.avgOptStructural * 100).toFixed(1)}% / ${(mr.avgNaiveStructural * 100).toFixed(1)}% `
    + `| ${mr.totalPassed}/${mr.totalTests} `
    + `| ${mr.hardFailPassed}/${CYCLES_PER_MUSEUM} |`
  );
}

reportLines.push("", "## Per-Cycle Detail", "");
for (const mr of allMuseumResults) {
  reportLines.push(`### ${mr.museumName}`, "", "| Cycle | Lang | Stop Overlap | Phrase Reuse | Arc Similarity | Structural | Tests | Hard Fail |", "|-------|------|-------------|-------------|---------------|------------|-------|-----------|");
  for (let i = 0; i < mr.cycles.length; i++) {
    const c = mr.cycles[i];
    const passed = c.tests.filter(t => t.passed).length;
    reportLines.push(
      `| ${i + 1} | ${c.language.toUpperCase()} `
      + `| ${c.optimizedAnalysis.avgStopOverlap.toFixed(1)}% `
      + `| ${c.optimizedAnalysis.avgPhraseReuse.toFixed(1)}% `
      + `| ${c.optimizedAnalysis.avgArcSimilarity.toFixed(3)} `
      + `| ${(c.optimizedAnalysis.avgStructuralSimilarity * 100).toFixed(1)}% `
      + `| ${passed}/${c.tests.length} `
      + `| ${c.hardFailPassed ? "PASS" : "FAIL"} |`
    );
  }
  reportLines.push("");
}

fs.writeFileSync(path.join(reportDir, "s13_multi_tour_diversity_report.md"), reportLines.join("\n"));
console.log("Report written to reports/s13_multi_tour_diversity_report.md");

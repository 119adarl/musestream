/**
 * =============================================================================
 * S16 — EMOTIONAL OVERREACH REGULATOR: 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles (10 EN, 10 ES, 10 HE) measuring emotional phrase density,
 * invitation frequency, and reflective prompts per stop. Compares optimized
 * regulation vs. naive (no regulation). Enforces Hard Fail: emotional
 * intensity > analytical content for >2 consecutive stops.
 *
 * Usage:
 *   npx tsx scripts/s16-emotional-overreach-optimizer.ts
 *
 * =============================================================================
 */

import {
  simulateEmotionalCycle,
  runEmotionalRegulatorTests,
  emotionalRegulatorConfigForCycle,
} from "../src/lib/planner/emotional-overreach-regulator";
import type {
  TourEmotionalAnalysis,
  EmotionalRegulatorTest,
  RegulatedSegment,
} from "../src/lib/planner/emotional-overreach-regulator";
import * as fs from "fs";
import * as path from "path";

// ─── Types ──────────────────────────────────────────────────────────────────

interface CycleResult {
  cycle: number;
  language: string;
  analysis: TourEmotionalAnalysis;
  naiveAnalysis: TourEmotionalAnalysis;
  tests: EmotionalRegulatorTest[];
  totalAdjustments: number;
}

// ─── Run ────────────────────────────────────────────────────────────────────

const TOTAL_CYCLES = 30;
const results: CycleResult[] = [];

console.log("═══════════════════════════════════════════════════════════════");
console.log(" S16 — EMOTIONAL OVERREACH REGULATOR: 30-CYCLE OPTIMIZER");
console.log("═══════════════════════════════════════════════════════════════\n");

for (let cycle = 1; cycle <= TOTAL_CYCLES; cycle++) {
  const config = emotionalRegulatorConfigForCycle(cycle);
  const langLabel = config.language.toUpperCase();

  console.log(`──── Cycle ${cycle}/${TOTAL_CYCLES} [${langLabel}] ────`);

  const { regulated, naive, analysis, naiveAnalysis } = simulateEmotionalCycle(config.language);
  const tests = runEmotionalRegulatorTests(analysis, naiveAnalysis, regulated);
  const totalAdjustments = regulated.reduce((s, r) => s + r.adjustments.length, 0);

  const passed = tests.filter(t => t.passed).length;
  const failed = tests.filter(t => !t.passed).length;
  const hfTest = tests.find(t => t.id === "hf-01");

  console.log(`  Stops: ${analysis.totalStops}`);
  console.log(`  Avg emotional intensity: ${analysis.avgEmotionalIntensity.before.toFixed(3)} → ${analysis.avgEmotionalIntensity.after.toFixed(3)}`);
  console.log(`  Avg invitation freq:     ${analysis.avgInvitationFreq.before.toFixed(3)} → ${analysis.avgInvitationFreq.after.toFixed(3)}`);
  console.log(`  Avg reflective prompts:  ${analysis.avgReflectivePrompts.before.toFixed(3)} → ${analysis.avgReflectivePrompts.after.toFixed(3)}`);
  console.log(`  Avg analytical:          ${analysis.avgAnalyticalIntensity.before.toFixed(3)} → ${analysis.avgAnalyticalIntensity.after.toFixed(3)}`);
  console.log(`  E/A ratio:               ${analysis.avgEmotionalToAnalyticalRatio.before.toFixed(3)} → ${analysis.avgEmotionalToAnalyticalRatio.after.toFixed(3)}`);
  console.log(`  Max consec emotional:    ${analysis.maxConsecutiveEmotionalDominant.before} → ${analysis.maxConsecutiveEmotionalDominant.after}`);
  console.log(`  Cap exceedances:         ${analysis.capExceedances.before} → ${analysis.capExceedances.after}`);
  console.log(`  Throttle hits:           ${analysis.reflectionThrottleHits.before} → ${analysis.reflectionThrottleHits.after}`);
  console.log(`  Adjustments:             ${totalAdjustments}`);
  console.log(`  Tests: ${passed}/${passed + failed} passed`);
  console.log(`  Hard Fail: ${hfTest?.passed ? "PASS ✓" : "FAIL ✗"} — ${hfTest?.details}`);

  if (failed > 0) {
    for (const t of tests.filter(t => !t.passed)) {
      console.log(`    FAIL: [${t.id}] ${t.name} — ${t.details}`);
    }
  }

  results.push({ cycle, language: config.language, analysis, naiveAnalysis, tests, totalAdjustments });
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
const totalAdjustments = results.reduce((s, r) => s + r.totalAdjustments, 0);

const avgBefore = (fn: (a: TourEmotionalAnalysis) => number) =>
  Math.round(results.reduce((s, r) => s + fn(r.analysis), 0) / results.length * 1000) / 1000;
const avgNaive = (fn: (a: TourEmotionalAnalysis) => number) =>
  Math.round(results.reduce((s, r) => s + fn(r.naiveAnalysis), 0) / results.length * 1000) / 1000;

console.log(`Total cycles: ${TOTAL_CYCLES}`);
console.log(`Total tests: ${totalTests}, passed: ${totalPassed}, failed: ${totalFailed}`);
console.log(`Hard Fail: ${totalHFPassed}/${TOTAL_CYCLES} cycles passed`);
console.log(`Total adjustments: ${totalAdjustments}`);
console.log();

console.log("── Optimized vs Naive ──\n");
console.log(`  Avg emotional intensity:  OPTIMIZED ${avgBefore(a => a.avgEmotionalIntensity.after)} vs NAIVE ${avgNaive(a => a.avgEmotionalIntensity.after)}`);
console.log(`  Avg invitation frequency: OPTIMIZED ${avgBefore(a => a.avgInvitationFreq.after)} vs NAIVE ${avgNaive(a => a.avgInvitationFreq.after)}`);
console.log(`  Avg reflective prompts:   OPTIMIZED ${avgBefore(a => a.avgReflectivePrompts.after)} vs NAIVE ${avgNaive(a => a.avgReflectivePrompts.after)}`);
console.log(`  Avg analytical intensity: OPTIMIZED ${avgBefore(a => a.avgAnalyticalIntensity.after)} vs NAIVE ${avgNaive(a => a.avgAnalyticalIntensity.after)}`);
console.log(`  Avg E/A ratio:            OPTIMIZED ${avgBefore(a => a.avgEmotionalToAnalyticalRatio.after)} vs NAIVE ${avgNaive(a => a.avgEmotionalToAnalyticalRatio.after)}`);
console.log(`  Max consec emotional:     OPTIMIZED ${Math.max(...results.map(r => r.analysis.maxConsecutiveEmotionalDominant.after))} vs NAIVE ${Math.max(...results.map(r => r.naiveAnalysis.maxConsecutiveEmotionalDominant.after))}`);
console.log();

// ── Per-Category Breakdown ──

const categories = ["emotional-density", "invitation-freq", "reflective-prompts", "intensity-caps", "reflection-throttle", "analytical-balance", "before-after", "hard-fail"] as const;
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

// ─── Report ──────────────────────────────────────────────────────────────────

const reportsDir = path.join(process.cwd(), "reports");
if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });

const reportPath = path.join(reportsDir, "s16_emotional_overreach_regulator_report.md");
const lines: string[] = [];

lines.push("# S16 — Emotional Overreach Regulator Report\n");
lines.push(`**Date**: ${new Date().toISOString()}\n`);
lines.push(`**Cycles**: ${TOTAL_CYCLES} (10 EN, 10 ES, 10 HE)\n`);
lines.push(`**Stops per cycle**: 8\n`);
lines.push(`**Total tests**: ${totalTests}, **Passed**: ${totalPassed}, **Failed**: ${totalFailed}\n`);
lines.push(`**Hard Fail**: ${totalHFPassed}/${TOTAL_CYCLES} cycles passed\n`);
lines.push(`**Total adjustments**: ${totalAdjustments}\n`);
lines.push("");

lines.push("## Optimized vs Naive\n");
lines.push("| Metric | Optimized | Naive |");
lines.push("|--------|-----------|-------|");
lines.push(`| Avg Emotional Intensity | ${avgBefore(a => a.avgEmotionalIntensity.after)} | ${avgNaive(a => a.avgEmotionalIntensity.after)} |`);
lines.push(`| Avg Invitation Frequency | ${avgBefore(a => a.avgInvitationFreq.after)} | ${avgNaive(a => a.avgInvitationFreq.after)} |`);
lines.push(`| Avg Reflective Prompts | ${avgBefore(a => a.avgReflectivePrompts.after)} | ${avgNaive(a => a.avgReflectivePrompts.after)} |`);
lines.push(`| Avg Analytical Intensity | ${avgBefore(a => a.avgAnalyticalIntensity.after)} | ${avgNaive(a => a.avgAnalyticalIntensity.after)} |`);
lines.push(`| Avg E/A Ratio | ${avgBefore(a => a.avgEmotionalToAnalyticalRatio.after)} | ${avgNaive(a => a.avgEmotionalToAnalyticalRatio.after)} |`);
lines.push(`| Max Consecutive Emotional | ${Math.max(...results.map(r => r.analysis.maxConsecutiveEmotionalDominant.after))} | ${Math.max(...results.map(r => r.naiveAnalysis.maxConsecutiveEmotionalDominant.after))} |`);
lines.push(`| Total Adjustments | ${totalAdjustments} | 0 |`);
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
  lines.push(`### Cycle ${r.cycle} [${r.language.toUpperCase()}]\n`);
  lines.push(`- Emotional intensity: ${r.analysis.avgEmotionalIntensity.before} → ${r.analysis.avgEmotionalIntensity.after}`);
  lines.push(`- Invitation frequency: ${r.analysis.avgInvitationFreq.before} → ${r.analysis.avgInvitationFreq.after}`);
  lines.push(`- Reflective prompts: ${r.analysis.avgReflectivePrompts.before} → ${r.analysis.avgReflectivePrompts.after}`);
  lines.push(`- Analytical intensity: ${r.analysis.avgAnalyticalIntensity.before} → ${r.analysis.avgAnalyticalIntensity.after}`);
  lines.push(`- E/A ratio: ${r.analysis.avgEmotionalToAnalyticalRatio.before} → ${r.analysis.avgEmotionalToAnalyticalRatio.after}`);
  lines.push(`- Max consecutive emotional: ${r.analysis.maxConsecutiveEmotionalDominant.before} → ${r.analysis.maxConsecutiveEmotionalDominant.after}`);
  lines.push(`- Adjustments: ${r.totalAdjustments}`);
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

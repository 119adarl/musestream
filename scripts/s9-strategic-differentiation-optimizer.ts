#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * S9 STRATEGIC DIFFERENTIATION OPTIMIZER — 30-Cycle Runner
 * =============================================================================
 *
 * Runs 30 optimization cycles comparing tour narration against three competitor
 * styles (audio guide, Wikipedia, basic AI) and enforcing differentiation.
 *
 * Each cycle:
 *   1. Generates 8 narration segments with mixed commodity patterns injected
 *   2. Measures commodity index and strength index for each segment
 *   3. Enhances segments: removes commodity patterns, adds unique strengths
 *   4. Runs the naive system (no enhancement) as baseline
 *   5. Runs 8 acceptance tests per cycle
 *   6. Enforces Hard Fail: no segment with commodity index ≥3 after enhancement
 *
 * Output: reports/s9_strategic_differentiation_report.md
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";
import {
  measureDifferentiation,
  enhanceSegment,
  analyzeDifferentiation,
  runDifferentiationTests,
  simulateDifferentiationCycle,
  diffConfigForCycle,
  type DifferentiatedSegment,
  type TourDifferentiationAnalysis,
  type DifferentiationTest,
  type CompetitorStyle,
} from "../src/lib/planner/strategic-differentiation";

// =============================================================================
// CONFIGURATION
// =============================================================================

const TOTAL_CYCLES = 30;
const TESTS_PER_CYCLE = 8;

// =============================================================================
// MAIN OPTIMIZER
// =============================================================================

interface CycleResult {
  cycle: number;
  language: string;
  segmentCount: number;
  analysis: TourDifferentiationAnalysis;
  naiveAnalysis: TourDifferentiationAnalysis;
  tests: DifferentiationTest[];
  hardFailPassed: boolean;
  enhancementCount: number;
  commodityRemoved: number;
  strengthsAdded: number;
}

async function runOptimizer(): Promise<void> {
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  S9 STRATEGIC DIFFERENTIATION OPTIMIZER — 30 Cycles        ║");
  console.log("╠══════════════════════════════════════════════════════════════╣");
  console.log("║  Competitors: Audio Guide | Wikipedia | Basic AI           ║");
  console.log("║  Strengths: Observation | Arc | Reflection | Voice         ║");
  console.log("║  Hard Fail: No segment with commodity index ≥3             ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log();

  const results: CycleResult[] = [];
  let totalTests = 0;
  let totalPassed = 0;
  let totalFailed = 0;
  let hardFailCount = 0;

  // Aggregated metrics
  let totalCommodityBefore = 0;
  let totalCommodityAfter = 0;
  let totalStrengthBefore = 0;
  let totalStrengthAfter = 0;
  let totalCommoditySegmentsBefore = 0;
  let totalCommoditySegmentsAfter = 0;
  let totalEnhancements = 0;
  let totalCommodityRemoved = 0;
  let totalStrengthsAdded = 0;
  const competitorResemblanceTotal: Record<CompetitorStyle, number> = {
    "audio-guide": 0,
    "wikipedia": 0,
    "basic-ai": 0,
  };

  // Naive aggregates
  let naiveCommodityTotal = 0;
  let naiveStrengthTotal = 0;
  let naiveCommoditySegments = 0;

  for (let cycle = 1; cycle <= TOTAL_CYCLES; cycle++) {
    const config = diffConfigForCycle(cycle);
    const langLabel = config.language.toUpperCase();

    console.log(`── Cycle ${cycle}/${TOTAL_CYCLES} [${langLabel}] ──────────────────────────────`);

    // Run simulation
    const {
      differentiated,
      naiveDifferentiated,
      analysis,
      naiveAnalysis,
    } = simulateDifferentiationCycle(config.language);

    // Count enhancements
    let commodityRemoved = 0;
    let strengthsAdded = 0;
    let enhancementCount = 0;
    for (const d of differentiated) {
      enhancementCount += d.enhancements.length;
      commodityRemoved += d.enhancements.filter(e => e.type === "remove-commodity").length;
      strengthsAdded += d.enhancements.filter(e => e.type !== "remove-commodity").length;
    }

    // Run acceptance tests
    const tests = runDifferentiationTests(analysis, differentiated, naiveAnalysis);

    const passed = tests.filter(t => t.passed).length;
    const failed = tests.filter(t => !t.passed).length;
    totalTests += tests.length;
    totalPassed += passed;
    totalFailed += failed;

    // Hard Fail check
    const hardFail = analysis.hardFailPassed;
    if (hardFail) hardFailCount++;

    // Log cycle results
    console.log(`  Segments: ${differentiated.length} | Enhancements: ${enhancementCount}`);
    console.log(`  Commodity: ${analysis.avgCommodityBefore} → ${analysis.avgCommodityAfter} | Strength: ${analysis.avgStrengthBefore} → ${analysis.avgStrengthAfter}`);
    console.log(`  Commodity segments: ${analysis.commoditySegmentsBefore} → ${analysis.commoditySegmentsAfter}`);
    console.log(`  Hard Fail: ${hardFail ? "PASS" : "FAIL"}`);
    console.log(`  Tests: ${passed}/${tests.length} passed${failed > 0 ? ` (${failed} FAILED)` : ""}`);

    for (const t of tests) {
      if (!t.passed) {
        console.log(`    ✗ ${t.id}: ${t.name} — ${t.details}`);
      }
    }

    // Accumulate
    totalCommodityBefore += analysis.avgCommodityBefore;
    totalCommodityAfter += analysis.avgCommodityAfter;
    totalStrengthBefore += analysis.avgStrengthBefore;
    totalStrengthAfter += analysis.avgStrengthAfter;
    totalCommoditySegmentsBefore += analysis.commoditySegmentsBefore;
    totalCommoditySegmentsAfter += analysis.commoditySegmentsAfter;
    totalEnhancements += enhancementCount;
    totalCommodityRemoved += commodityRemoved;
    totalStrengthsAdded += strengthsAdded;

    for (const key of Object.keys(competitorResemblanceTotal) as CompetitorStyle[]) {
      competitorResemblanceTotal[key] += analysis.competitorResemblance[key];
    }

    naiveCommodityTotal += naiveAnalysis.avgCommodityAfter;
    naiveStrengthTotal += naiveAnalysis.avgStrengthAfter;
    naiveCommoditySegments += naiveAnalysis.commoditySegmentsAfter;

    results.push({
      cycle,
      language: langLabel,
      segmentCount: differentiated.length,
      analysis,
      naiveAnalysis,
      tests,
      hardFailPassed: hardFail,
      enhancementCount,
      commodityRemoved,
      strengthsAdded,
    });

    console.log();
  }

  // ==========================================================================
  // SUMMARY
  // ==========================================================================
  console.log("╔══════════════════════════════════════════════════════════════╗");
  console.log("║  OPTIMIZATION COMPLETE                                     ║");
  console.log("╚══════════════════════════════════════════════════════════════╝");
  console.log();

  const avgCommodityBefore = (totalCommodityBefore / TOTAL_CYCLES).toFixed(2);
  const avgCommodityAfter = (totalCommodityAfter / TOTAL_CYCLES).toFixed(2);
  const avgStrengthBefore = (totalStrengthBefore / TOTAL_CYCLES).toFixed(2);
  const avgStrengthAfter = (totalStrengthAfter / TOTAL_CYCLES).toFixed(2);
  const naiveAvgCommodity = (naiveCommodityTotal / TOTAL_CYCLES).toFixed(2);
  const naiveAvgStrength = (naiveStrengthTotal / TOTAL_CYCLES).toFixed(2);

  console.log(`  Total cycles:    ${TOTAL_CYCLES}`);
  console.log(`  Total tests:     ${totalTests}`);
  console.log(`  Tests passed:    ${totalPassed} (${((totalPassed / totalTests) * 100).toFixed(1)}%)`);
  console.log(`  Tests failed:    ${totalFailed}`);
  console.log(`  Hard Fail:       ${hardFailCount}/${TOTAL_CYCLES} cycles passed`);
  console.log();
  console.log(`  Commodity index:     ${avgCommodityBefore} → ${avgCommodityAfter} (naive: ${naiveAvgCommodity})`);
  console.log(`  Strength index:      ${avgStrengthBefore} → ${avgStrengthAfter} (naive: ${naiveAvgStrength})`);
  console.log(`  Commodity segments:  ${totalCommoditySegmentsBefore} → ${totalCommoditySegmentsAfter} (naive: ${naiveCommoditySegments})`);
  console.log(`  Total enhancements:  ${totalEnhancements}`);
  console.log(`    - Commodity removed: ${totalCommodityRemoved}`);
  console.log(`    - Strengths added:   ${totalStrengthsAdded}`);
  console.log();
  console.log(`  Competitor resemblance (before):`);
  console.log(`    Audio Guide: ${competitorResemblanceTotal["audio-guide"]}`);
  console.log(`    Wikipedia:   ${competitorResemblanceTotal["wikipedia"]}`);
  console.log(`    Basic AI:    ${competitorResemblanceTotal["basic-ai"]}`);

  // ==========================================================================
  // GENERATE REPORT
  // ==========================================================================
  const reportsDir = path.resolve(__dirname, "../reports");
  if (!fs.existsSync(reportsDir)) {
    fs.mkdirSync(reportsDir, { recursive: true });
  }

  const reportPath = path.join(reportsDir, "s9_strategic_differentiation_report.md");

  // Per-test pass rates
  const testIds = results[0].tests.map(t => t.id);
  const testPassRates: Record<string, { name: string; passed: number; total: number; category: string }> = {};
  for (const id of testIds) {
    const first = results[0].tests.find(t => t.id === id)!;
    testPassRates[id] = { name: first.name, passed: 0, total: TOTAL_CYCLES, category: first.category };
  }
  for (const r of results) {
    for (const t of r.tests) {
      if (t.passed) testPassRates[t.id].passed++;
    }
  }

  // Per-language breakdown
  const langBreakdown: Record<string, { commodity: number; strength: number; count: number }> = {};
  for (const r of results) {
    if (!langBreakdown[r.language]) {
      langBreakdown[r.language] = { commodity: 0, strength: 0, count: 0 };
    }
    langBreakdown[r.language].commodity += r.analysis.avgCommodityAfter;
    langBreakdown[r.language].strength += r.analysis.avgStrengthAfter;
    langBreakdown[r.language].count++;
  }

  const report = `# Agent S9: Strategic Differentiation — Optimization Report

Generated: ${new Date().toISOString()}
Cycles: ${TOTAL_CYCLES}

## Hard Fail Result

**${hardFailCount === TOTAL_CYCLES ? "PASS" : "FAIL"}** — ${hardFailCount}/${TOTAL_CYCLES} cycles passed.
No segment with commodity index ≥3 after enhancement.

## Summary Metrics

| Metric | Before | After | Naive | Change |
|--------|--------|-------|-------|--------|
| Avg Commodity Index | ${avgCommodityBefore} | ${avgCommodityAfter} | ${naiveAvgCommodity} | ${(parseFloat(avgCommodityAfter) - parseFloat(avgCommodityBefore) < 0 ? "" : "+")}${(parseFloat(avgCommodityAfter) - parseFloat(avgCommodityBefore)).toFixed(2)} |
| Avg Strength Index | ${avgStrengthBefore} | ${avgStrengthAfter} | ${naiveAvgStrength} | ${(parseFloat(avgStrengthAfter) - parseFloat(avgStrengthBefore) >= 0 ? "+" : "")}${(parseFloat(avgStrengthAfter) - parseFloat(avgStrengthBefore)).toFixed(2)} |
| Commodity Segments | ${totalCommoditySegmentsBefore} | ${totalCommoditySegmentsAfter} | ${naiveCommoditySegments} | ${totalCommoditySegmentsAfter - totalCommoditySegmentsBefore} |

## Enhancement Breakdown

| Type | Count |
|------|-------|
| Commodity patterns removed | ${totalCommodityRemoved} |
| Strengths added | ${totalStrengthsAdded} |
| **Total enhancements** | **${totalEnhancements}** |

## Competitor Resemblance (Before Enhancement)

| Competitor | Segments Resembling |
|-----------|-------------------|
| Audio Guide | ${competitorResemblanceTotal["audio-guide"]} |
| Wikipedia | ${competitorResemblanceTotal["wikipedia"]} |
| Basic AI | ${competitorResemblanceTotal["basic-ai"]} |

## Per-Language Breakdown

| Language | Avg Commodity (After) | Avg Strength (After) |
|----------|-----------------------|----------------------|
${Object.entries(langBreakdown).map(([lang, d]) => `| ${lang} | ${(d.commodity / d.count).toFixed(2)} | ${(d.strength / d.count).toFixed(2)} |`).join("\n")}

## Acceptance Test Results

| ID | Test | Category | Pass Rate |
|----|------|----------|-----------|
${Object.entries(testPassRates).map(([id, t]) => `| ${id} | ${t.name} | ${t.category} | ${t.passed}/${t.total} (${((t.passed / t.total) * 100).toFixed(0)}%) |`).join("\n")}

## Per-Cycle Detail

| Cycle | Lang | Segments | Commodity Before | Commodity After | Strength Before | Strength After | Enhancements | Tests | Hard Fail |
|-------|------|----------|-----------------|----------------|----------------|---------------|-------------|-------|-----------|
${results.map(r => `| ${r.cycle} | ${r.language} | ${r.segmentCount} | ${r.analysis.avgCommodityBefore} | ${r.analysis.avgCommodityAfter} | ${r.analysis.avgStrengthBefore} | ${r.analysis.avgStrengthAfter} | ${r.enhancementCount} | ${r.tests.filter(t => t.passed).length}/${r.tests.length} | ${r.hardFailPassed ? "PASS" : "FAIL"} |`).join("\n")}

## Differentiation Rules

1. **No Label-Reading Openers** — Never start with "This painting was created by X in Y." Transform to observation-first or guide-voice openers.
2. **No Encyclopedic Dumps** — Remove birth-death dates in parentheses, dimension measurements, and classificatory framing ("is an example of").
3. **No Generic Praise** — Ban "truly beautiful", "incredibly remarkable", "amazing talent." Replace with specific observations.
4. **No AI Filler** — Remove "it's worth noting that", "interesting to note", and stacked adjective praise.
5. **No Mechanical Transitions** — Replace "proceed to the next" with arc-conscious, reflective transitions.
6. **No Administrative Info** — Remove "on loan from", "currently housed in", "on display" language.
7. **Observation Scaffolding Required** — Every segment must include "Look at...", "Notice how...", or equivalent in target language.
8. **Reflection Required** — At least 1 reflection prompt per 3 segments ("What will you remember?", "Sit with this.").
9. **First-Person Voice Required** — Guide must speak in first person ("I notice", "Let me show you") — not impersonal narration.
10. **Visitor Questions Required** — Direct engagement ("What catches your eye?", "Can you see?") — not passive information delivery.
11. **Transition Consciousness** — References to previous stops must be present ("After what we just saw...", "Remember the last piece?").
12. **Arc Building Present** — Segments must build on each other, with language that acknowledges the cumulative journey.

## Competitor Differentiation Matrix

| Dimension | Audio Guide | Wikipedia | Basic AI | Our Guide |
|-----------|------------|-----------|----------|-----------|
| Opening | Label-reading | Bio dates | Generic praise | Observation-first |
| Tone | Impersonal | Encyclopedic | Hyperbolic | First-person, conversational |
| Transitions | Mechanical | None | None | Arc-conscious, reflective |
| Engagement | "Please note" | None | None | Direct questions, scaffolding |
| Reflection | None | None | None | Prompted, phase-appropriate |
| Arc | Flat | Flat | Flat | 4-phase with emotional build |
| Specificity | Label-level | Encyclopedia-level | Zero (generic) | Observation-grounded |
`;

  fs.writeFileSync(reportPath, report, "utf-8");
  console.log();
  console.log(`Report written to: ${reportPath}`);

  // Final status
  if (totalFailed > 0) {
    console.error(`\n⚠ ${totalFailed} test failure(s) detected.`);
    process.exit(1);
  } else {
    console.log(`\n✓ All ${totalTests} tests passed across ${TOTAL_CYCLES} cycles.`);
  }
}

runOptimizer().catch((err) => {
  console.error("Optimizer failed:", err);
  process.exit(1);
});

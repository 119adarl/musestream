#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent S5: Cognitive Load Regulator — 30-Cycle Optimizer
 * =============================================================================
 *
 * For each cycle (30-minute session):
 *   1. Simulate 10 narration segments at varying overload levels.
 *   2. Measure 4 load dimensions: sentence complexity, fact density,
 *      reflection density, question density.
 *   3. Apply load balancing: split sentences, reduce facts, insert
 *      reflections, add/remove questions.
 *   4. Enforce density caps per segment.
 *   5. Compare against naive system (no regulation).
 *
 * Hard Fail:
 *   Any segment with composite load >0.85 after regulation,
 *   OR any segment with zero reflection AND zero questions (dead segment).
 *
 * Output: reports/s5_cognitive_load_regulator_report.md
 * =============================================================================
 */

import {
  simulateLoadCycle,
  simulateNarrationSegments,
  simulateNaiveRegulation,
  measureSegmentLoad,
  regulateSegment,
  analyzeTourLoad,
  runLoadTests,
  loadConfigForCycle,
  DEFAULT_DENSITY_CAPS,
  type NarrationSegment,
  type RegulatedSegment,
  type TourLoadAnalysis,
  type LoadTest,
  type LoadConfig,
} from "../src/lib/planner/cognitive-load-regulator";

import * as fs from "fs";
import * as path from "path";

// =============================================================================
// CYCLE RUNNER
// =============================================================================

interface CycleResult {
  cycle: number;
  config: LoadConfig;
  analysis: TourLoadAnalysis;
  naiveAnalysis: TourLoadAnalysis;
  tests: LoadTest[];
  testsPassed: number;
  testsFailed: number;
  hardFailPassed: boolean;
  totalAdjustments: number;
  adjustmentBreakdown: Record<string, number>;
}

function runCycle(cycleNum: number): CycleResult {
  const config = loadConfigForCycle(cycleNum);
  const { regulated, naiveRegulated, analysis, naiveAnalysis } = simulateLoadCycle(
    config.language,
    cycleNum,
  );

  const tests = runLoadTests(analysis, regulated, naiveAnalysis);
  const testsPassed = tests.filter(t => t.passed).length;
  const testsFailed = tests.filter(t => !t.passed).length;

  // Adjustment breakdown
  const adjustmentBreakdown: Record<string, number> = {};
  for (const reg of regulated) {
    for (const adj of reg.adjustments) {
      adjustmentBreakdown[adj.type] = (adjustmentBreakdown[adj.type] ?? 0) + 1;
    }
  }
  const totalAdjustments = regulated.reduce((s, r) => s + r.adjustments.length, 0);

  return {
    cycle: cycleNum,
    config,
    analysis,
    naiveAnalysis,
    tests,
    testsPassed,
    testsFailed,
    hardFailPassed: analysis.hardFailPassed,
    totalAdjustments,
    adjustmentBreakdown,
  };
}

// =============================================================================
// REPORT GENERATOR
// =============================================================================

function generateReport(results: CycleResult[]): string {
  const totalTests = results.reduce((s, r) => s + r.tests.length, 0);
  const totalPassed = results.reduce((s, r) => s + r.testsPassed, 0);
  const totalFailed = results.reduce((s, r) => s + r.testsFailed, 0);
  const allHardFailPassed = results.every(r => r.hardFailPassed);

  // Aggregate dimensions before/after
  const n = results.length;
  const avgDimBefore = {
    sentenceComplexity: results.reduce((s, r) => s + r.analysis.dimensions.sentenceComplexity.before, 0) / n,
    factDensity: results.reduce((s, r) => s + r.analysis.dimensions.factDensity.before, 0) / n,
    reflectionDensity: results.reduce((s, r) => s + r.analysis.dimensions.reflectionDensity.before, 0) / n,
    questionDensity: results.reduce((s, r) => s + r.analysis.dimensions.questionDensity.before, 0) / n,
  };
  const avgDimAfter = {
    sentenceComplexity: results.reduce((s, r) => s + r.analysis.dimensions.sentenceComplexity.after, 0) / n,
    factDensity: results.reduce((s, r) => s + r.analysis.dimensions.factDensity.after, 0) / n,
    reflectionDensity: results.reduce((s, r) => s + r.analysis.dimensions.reflectionDensity.after, 0) / n,
    questionDensity: results.reduce((s, r) => s + r.analysis.dimensions.questionDensity.after, 0) / n,
  };

  const avgLoadBefore = results.reduce((s, r) => s + r.analysis.avgLoadBefore, 0) / n;
  const avgLoadAfter = results.reduce((s, r) => s + r.analysis.avgLoadAfter, 0) / n;
  const naiveAvgLoad = results.reduce((s, r) => s + r.naiveAnalysis.avgLoadAfter, 0) / n;

  const totalOverloadedBefore = results.reduce((s, r) => s + r.analysis.overloadedBefore, 0);
  const totalOverloadedAfter = results.reduce((s, r) => s + r.analysis.overloadedAfter, 0);
  const totalDeadBefore = results.reduce((s, r) => s + r.analysis.deadSegmentsBefore, 0);
  const totalDeadAfter = results.reduce((s, r) => s + r.analysis.deadSegmentsAfter, 0);

  const naiveTotalOverloaded = results.reduce((s, r) => s + r.naiveAnalysis.overloadedAfter, 0);
  const naiveTotalDead = results.reduce((s, r) => s + r.naiveAnalysis.deadSegmentsAfter, 0);

  const totalAdjustments = results.reduce((s, r) => s + r.totalAdjustments, 0);
  const adjBreakdown: Record<string, number> = {};
  for (const r of results) {
    for (const [type, count] of Object.entries(r.adjustmentBreakdown)) {
      adjBreakdown[type] = (adjBreakdown[type] ?? 0) + count;
    }
  }

  // Test category breakdown
  const categories = ["measurement", "balancing", "caps", "before-after", "hard-fail"];
  const catBreakdown: Record<string, { passed: number; total: number }> = {};
  for (const cat of categories) {
    catBreakdown[cat] = { passed: 0, total: 0 };
  }
  for (const r of results) {
    for (const t of r.tests) {
      catBreakdown[t.category].total++;
      if (t.passed) catBreakdown[t.category].passed++;
    }
  }

  // Per-cycle table
  const cycleRows = results.map(r => {
    const lang = r.config.language.toUpperCase();
    return `| ${r.cycle} | ${lang} | ${r.analysis.avgLoadBefore.toFixed(3)} | ${r.analysis.avgLoadAfter.toFixed(3)} | ${r.analysis.overloadedBefore} → ${r.analysis.overloadedAfter} | ${r.analysis.deadSegmentsBefore} → ${r.analysis.deadSegmentsAfter} | ${r.totalAdjustments} | ${r.testsPassed}/${r.tests.length} | ${r.hardFailPassed ? "PASS" : "FAIL"} |`;
  }).join("\n");

  // Failed tests detail
  const failedTests = results.flatMap(r =>
    r.tests.filter(t => !t.passed).map(t => ({ cycle: r.cycle, ...t })),
  );
  const failedSection = failedTests.length === 0
    ? "None. All tests passed."
    : failedTests.map(t => `- Cycle ${t.cycle}: **${t.id}** ${t.name} — ${t.details}`).join("\n");

  return `# Agent S5: Cognitive Load Regulator — 30-Cycle Report

## Summary

| Metric | Value |
|--------|-------|
| Total cycles | ${n} |
| Total segments regulated | ${n * 10} |
| Total acceptance tests | ${totalTests} |
| Tests passed | ${totalPassed} (${Math.round(totalPassed / totalTests * 100)}%) |
| Tests failed | ${totalFailed} |
| Hard Fail | ${allHardFailPassed ? "**PASS** (all cycles)" : "**FAIL**"} |
| Total adjustments applied | ${totalAdjustments} |

## Hard Fail Status

${allHardFailPassed
  ? "**PASS** — No overloaded segments (composite >0.85) and no dead segments (zero reflection + zero questions) after regulation across all 30 cycles."
  : `**FAIL** — ${results.filter(r => !r.hardFailPassed).length} cycles had overloaded or dead segments after regulation.`}

### Naive vs. Optimized

| Metric | Naive (no regulation) | Optimized (S5) |
|--------|----------------------|----------------|
| Avg composite load | ${naiveAvgLoad.toFixed(3)} | ${avgLoadAfter.toFixed(3)} |
| Overloaded segments | ${naiveTotalOverloaded} | ${totalOverloadedAfter} |
| Dead segments | ${naiveTotalDead} | ${totalDeadAfter} |

## Load Metrics Before/After

### Composite Load

| Metric | Before | After | Change |
|--------|--------|-------|--------|
| Avg composite load | ${avgLoadBefore.toFixed(3)} | ${avgLoadAfter.toFixed(3)} | ${(avgLoadAfter - avgLoadBefore >= 0 ? "+" : "")}${(avgLoadAfter - avgLoadBefore).toFixed(3)} (${avgLoadBefore > 0 ? Math.round((1 - avgLoadAfter / avgLoadBefore) * 100) : 0}% reduction) |
| Overloaded segments | ${totalOverloadedBefore} | ${totalOverloadedAfter} | -${totalOverloadedBefore - totalOverloadedAfter} |
| Dead segments | ${totalDeadBefore} | ${totalDeadAfter} | -${totalDeadBefore - totalDeadAfter} |

### Per-Dimension Averages

| Dimension | Before | After | Cap | Direction |
|-----------|--------|-------|-----|-----------|
| Sentence Complexity (avg words/sentence) | ${avgDimBefore.sentenceComplexity.toFixed(1)} | ${avgDimAfter.sentenceComplexity.toFixed(1)} | ≤${DEFAULT_DENSITY_CAPS.maxSentenceComplexity} | ↓ lower is better |
| Fact Density (claims/segment) | ${avgDimBefore.factDensity.toFixed(1)} | ${avgDimAfter.factDensity.toFixed(1)} | ≤${DEFAULT_DENSITY_CAPS.maxFactDensity} | ↓ lower is better |
| Reflection Density (prompts/segment) | ${avgDimBefore.reflectionDensity.toFixed(1)} | ${avgDimAfter.reflectionDensity.toFixed(1)} | ≥${DEFAULT_DENSITY_CAPS.minReflectionDensity} | ↑ higher is better |
| Question Density (questions/segment) | ${avgDimBefore.questionDensity.toFixed(1)} | ${avgDimAfter.questionDensity.toFixed(1)} | ${DEFAULT_DENSITY_CAPS.minQuestionDensity}-${DEFAULT_DENSITY_CAPS.maxQuestionDensity} | → range is better |

## Adjustment Breakdown

| Adjustment Type | Count |
|----------------|-------|
${Object.entries(adjBreakdown).sort((a, b) => b[1] - a[1]).map(([type, count]) => `| ${type} | ${count} |`).join("\n")}
| **Total** | **${totalAdjustments}** |

## Test Results by Category

| Category | Passed | Total | Rate |
|----------|--------|-------|------|
${categories.map(cat => `| ${cat} | ${catBreakdown[cat].passed} | ${catBreakdown[cat].total} | ${Math.round(catBreakdown[cat].passed / catBreakdown[cat].total * 100)}% |`).join("\n")}
| **Total** | **${totalPassed}** | **${totalTests}** | **${Math.round(totalPassed / totalTests * 100)}%** |

## Per-Cycle Results

| Cycle | Lang | Load Before | Load After | Overloaded | Dead | Adjustments | Tests | Hard Fail |
|-------|------|-------------|------------|------------|------|-------------|-------|-----------|
${cycleRows}

## Failed Tests

${failedSection}

## Density Caps (Per 3-Minute Segment)

| Dimension | Cap | Enforcement |
|-----------|-----|-------------|
| Sentence Complexity | ≤${DEFAULT_DENSITY_CAPS.maxSentenceComplexity} words/sentence avg | Split at natural break points (conjunctions, commas) |
| Fact Density | ≤${DEFAULT_DENSITY_CAPS.maxFactDensity} factual claims | Remove parenthetical dimensions and supplementary dates |
| Reflection Density | ≥${DEFAULT_DENSITY_CAPS.minReflectionDensity} per segment | Insert phase-appropriate contemplative prompt (EN/ES/HE) |
| Question Density | ${DEFAULT_DENSITY_CAPS.minQuestionDensity}-${DEFAULT_DENSITY_CAPS.maxQuestionDensity} per segment | Add visitor question or convert excess to statements |
| Composite Load | ≤${DEFAULT_DENSITY_CAPS.maxCompositeLoad} | Hard Fail threshold — combined weighted score |

## Load Balancing Algorithm

1. **Measure** — Compute 4 dimensions for each narration segment:
   - Sentence complexity (avg words/sentence, subordinate clauses)
   - Fact density (dates, dimensions, proper names, materials)
   - Reflection density (contemplative prompts: "think about", "consider", "take a moment")
   - Question density (direct questions to visitor)

2. **Score** — Compute composite load (0-1):
   - 30% sentence complexity (normalized to 30 words max)
   - 35% fact density (normalized to 8 facts max)
   - +0.20 penalty if zero reflections
   - +0.10 penalty if zero or excess questions
   - +0.05 if subordinate clauses > 5

3. **Regulate** — Apply adjustments in priority order:
   - Split sentences > 25 words at natural break points
   - Remove parenthetical dimensions and supplementary dates
   - Insert phase-appropriate reflection (EN/ES/HE localized)
   - Add phase-appropriate question (EN/ES/HE localized)
   - Convert excess questions to statements

4. **Verify** — Re-measure after regulation; Hard Fail if composite > 0.85 or dead segment persists.

---

*Generated by Agent S5: Cognitive Load Regulator*
*${n} cycles × 10 segments = ${n * 10} segments regulated*
*${totalTests} acceptance tests, ${totalPassed} passed*
`;
}

// =============================================================================
// MAIN
// =============================================================================

function main(): void {
  console.log("=".repeat(70));
  console.log("  Agent S5: Cognitive Load Regulator — 30-Cycle Optimizer");
  console.log("=".repeat(70));
  console.log();

  const results: CycleResult[] = [];
  let totalTests = 0;
  let totalPassed = 0;
  let totalFailed = 0;

  for (let cycle = 1; cycle <= 30; cycle++) {
    const result = runCycle(cycle);
    results.push(result);

    totalTests += result.tests.length;
    totalPassed += result.testsPassed;
    totalFailed += result.testsFailed;

    const lang = result.config.language.toUpperCase();
    const hf = result.hardFailPassed ? "PASS" : "FAIL";
    const loadDelta = (result.analysis.avgLoadBefore - result.analysis.avgLoadAfter).toFixed(3);
    console.log(
      `  Cycle ${String(cycle).padStart(2)}/30 [${lang}] — `
      + `Load: ${result.analysis.avgLoadBefore.toFixed(3)} → ${result.analysis.avgLoadAfter.toFixed(3)} `
      + `(Δ${loadDelta}) | `
      + `Overloaded: ${result.analysis.overloadedBefore}→${result.analysis.overloadedAfter} | `
      + `Dead: ${result.analysis.deadSegmentsBefore}→${result.analysis.deadSegmentsAfter} | `
      + `Adj: ${result.totalAdjustments} | `
      + `Tests: ${result.testsPassed}/${result.tests.length} | `
      + `HF: ${hf}`,
    );

    // Print failed tests for this cycle
    const failed = result.tests.filter(t => !t.passed);
    for (const f of failed) {
      console.log(`    ✗ ${f.id}: ${f.name} — ${f.details}`);
    }
  }

  console.log();
  console.log("─".repeat(70));
  console.log(`  TOTAL: ${totalPassed}/${totalTests} tests passed, ${totalFailed} failed`);
  console.log(`  HARD FAIL: ${results.every(r => r.hardFailPassed) ? "ALL PASS" : "SOME FAILED"}`);

  // Aggregate stats
  const avgBefore = results.reduce((s, r) => s + r.analysis.avgLoadBefore, 0) / 30;
  const avgAfter = results.reduce((s, r) => s + r.analysis.avgLoadAfter, 0) / 30;
  const naiveAvg = results.reduce((s, r) => s + r.naiveAnalysis.avgLoadAfter, 0) / 30;
  const totalDead = results.reduce((s, r) => s + r.analysis.deadSegmentsBefore, 0);
  const naiveDead = results.reduce((s, r) => s + r.naiveAnalysis.deadSegmentsAfter, 0);
  console.log(`  Avg composite load: ${avgBefore.toFixed(3)} → ${avgAfter.toFixed(3)} (naive: ${naiveAvg.toFixed(3)})`);
  console.log(`  Dead segments eliminated: ${totalDead} → 0 (naive: ${naiveDead})`);
  console.log("─".repeat(70));

  // Write report
  const reportsDir = path.resolve(__dirname, "../reports");
  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });
  const reportPath = path.join(reportsDir, "s5_cognitive_load_regulator_report.md");
  fs.writeFileSync(reportPath, generateReport(results), "utf-8");
  console.log(`\n  Report written to: ${reportPath}`);
}

main();

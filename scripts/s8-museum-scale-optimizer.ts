#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent S8: Museum Scale Adaptation — 30-Cycle Optimizer
 * =============================================================================
 *
 * For each cycle:
 *   1. Generate tours across 10 museums at 5 scale types.
 *   2. Adapt stop count, orientation depth, transition pacing per scale.
 *   3. Validate stop counts are appropriate for scale.
 *   4. Compare against naive system (ignores scale entirely).
 *
 * Hard Fail:
 *   - Intimate museum with >6 stops (rushed, no depth)
 *   - Encyclopedic museum with <4 stops (feels empty)
 *
 * Output: reports/s8_museum_scale_adaptation_report.md
 * =============================================================================
 */

import {
  simulateScaleCycle,
  runScaleTests,
  scaleConfigForCycle,
  type ScaleAdaptedTour,
  type NaiveScaleTour,
  type ScaleTourAnalysis,
  type ScaleTest,
  type ScaleConfig,
  type MuseumScale,
} from "../src/lib/planner/museum-scale-adaptation";

import * as fs from "fs";
import * as path from "path";

// =============================================================================
// CYCLE RUNNER
// =============================================================================

interface CycleResult {
  cycle: number;
  config: ScaleConfig;
  analysis: ScaleTourAnalysis;
  tours: ScaleAdaptedTour[];
  naiveTours: NaiveScaleTour[];
  tests: ScaleTest[];
  testsPassed: number;
  testsFailed: number;
  hardFailPassed: boolean;
}

function runCycle(cycleNum: number): CycleResult {
  const config = scaleConfigForCycle(cycleNum);
  const { tours, naiveTours, analysis } = simulateScaleCycle(config.language, cycleNum);

  const tests = runScaleTests(analysis, tours, naiveTours);
  const testsPassed = tests.filter(t => t.passed).length;
  const testsFailed = tests.filter(t => !t.passed).length;

  return {
    cycle: cycleNum,
    config,
    analysis,
    tours,
    naiveTours,
    tests,
    testsPassed,
    testsFailed,
    hardFailPassed: analysis.hardFailPassed,
  };
}

// =============================================================================
// REPORT GENERATOR
// =============================================================================

function generateReport(results: CycleResult[]): string {
  const n = results.length;
  const totalTests = results.reduce((s, r) => s + r.tests.length, 0);
  const totalPassed = results.reduce((s, r) => s + r.testsPassed, 0);
  const totalFailed = results.reduce((s, r) => s + r.testsFailed, 0);
  const allHardFailPassed = results.every(r => r.hardFailPassed);

  const totalTours = results.reduce((s, r) => s + r.analysis.totalTours, 0);
  const totalViolations = results.reduce((s, r) => s + r.analysis.stopCountViolations, 0);
  const naiveViolations = results.reduce((s, r) => s + r.naiveTours.filter(t => t.hasStopCountViolation).length, 0);

  // Aggregate scale data
  const scales: MuseumScale[] = ["intimate", "focused", "medium", "large", "encyclopedic"];
  const avgStops: Record<string, number> = {};
  const avgOrient: Record<string, number> = {};
  const avgTrans: Record<string, number> = {};

  for (const s of scales) {
    const scaleResults = results.flatMap(r => r.tours.filter(t => t.scale === s));
    if (scaleResults.length > 0) {
      avgStops[s] = Math.round(scaleResults.reduce((sum, t) => sum + t.stopCount, 0) / scaleResults.length * 10) / 10;
      avgOrient[s] = Math.round(scaleResults.reduce((sum, t) => sum + t.orientation.estimatedMinutes, 0) / scaleResults.length * 10) / 10;
      avgTrans[s] = Math.round(scaleResults.reduce((sum, t) => sum + t.walkingMinutes, 0) / scaleResults.length * 10) / 10;
    }
  }

  // Test category breakdown
  const categories = ["stop-count", "orientation", "transitions", "before-after", "hard-fail"];
  const catBreakdown: Record<string, { passed: number; total: number }> = {};
  for (const cat of categories) catBreakdown[cat] = { passed: 0, total: 0 };
  for (const r of results) for (const t of r.tests) {
    catBreakdown[t.category].total++;
    if (t.passed) catBreakdown[t.category].passed++;
  }

  // Per-cycle table
  const cycleRows = results.map(r => {
    const lang = r.config.language.toUpperCase();
    const mode = r.tours[0]?.tourMode ?? "?";
    const stopRange = `${Math.min(...r.tours.map(t => t.stopCount))}-${Math.max(...r.tours.map(t => t.stopCount))}`;
    return `| ${r.cycle} | ${lang} | ${mode} | ${stopRange} | ${r.analysis.stopCountViolations} | ${r.naiveTours.filter(t => t.hasStopCountViolation).length} | ${r.testsPassed}/${r.tests.length} | ${r.hardFailPassed ? "PASS" : "FAIL"} |`;
  }).join("\n");

  // Failed tests
  const failedTests = results.flatMap(r =>
    r.tests.filter(t => !t.passed).map(t => ({ cycle: r.cycle, ...t })),
  );
  const failedSection = failedTests.length === 0
    ? "None. All tests passed."
    : failedTests.map(t => `- Cycle ${t.cycle}: **${t.id}** ${t.name} — ${t.details}`).join("\n");

  return `# Agent S8: Museum Scale Adaptation — 30-Cycle Report

## Summary

| Metric | Value |
|--------|-------|
| Total cycles | ${n} |
| Total tours generated | ${totalTours} |
| Total acceptance tests | ${totalTests} |
| Tests passed | ${totalPassed} (${Math.round(totalPassed / totalTests * 100)}%) |
| Tests failed | ${totalFailed} |
| Hard Fail | ${allHardFailPassed ? "**PASS** (all cycles)" : "**FAIL**"} |

## Hard Fail Status

${allHardFailPassed
  ? "**PASS** — No intimate museum with >6 stops and no encyclopedic museum with <4 stops across all 30 cycles."
  : `**FAIL** — ${results.filter(r => !r.hardFailPassed).length} cycles had inappropriate stop counts.`}

### Naive vs. Optimized

| Metric | Naive (ignores scale) | Optimized (S8) |
|--------|----------------------|----------------|
| Stop count violations | ${naiveViolations} | ${totalViolations} |
| Orientation depth | Fixed "standard" | Scale-adapted (4 levels) |
| Transition pacing | Uniform | Scale-adapted (4 levels) |
| Wayfinding | Never | Large/Encyclopedic only |

## Scale-Aware Generation Logic

### Stop Count by Scale

| Scale | Rooms | Objects | Avg Stops | Stop Range | Orientation | Transitions |
|-------|-------|---------|-----------|------------|-------------|-------------|
| Intimate | 1-3 | <50 | ${avgStops.intimate ?? "—"} | 2-6 | Minimal (0.5 min) | Brisk |
| Focused | 4-8 | 50-200 | ${avgStops.focused ?? "—"} | 3-9 | Standard (1.0 min) | Comfortable |
| Medium | 9-20 | 200-1K | ${avgStops.medium ?? "—"} | 4-10 | Standard+ (1.5 min) | Comfortable |
| Large | 20-50 | 1K-5K | ${avgStops.large ?? "—"} | 4-12 | Extended (2.5 min) | Measured |
| Encyclopedic | 50+ | 5K+ | ${avgStops.encyclopedic ?? "—"} | 4-14 | Comprehensive (3.5 min) | Spacious |

### Orientation Depth by Scale

| Scale | Depth | Position | Wayfinding | Selection Rationale | Expectation Setting |
|-------|-------|----------|------------|--------------------|--------------------|
| Intimate | Minimal | Yes | No | No | No |
| Focused | Standard | Yes | No | No | Yes |
| Medium | Standard+ | Yes | Yes | No | Yes |
| Large | Extended | Yes | Yes | Yes | Yes |
| Encyclopedic | Comprehensive | Yes | Yes | Yes | Yes |

### Transition Pacing by Scale

| Scale | Pacing | Avg Walking | Walking Time | Spatial Narrative |
|-------|--------|-------------|-------------|-------------------|
| Intimate | Brisk | ${avgTrans.intimate ?? "—"} min | Not shown | None |
| Focused | Comfortable | ${avgTrans.focused ?? "—"} min | Not shown | Light |
| Medium | Comfortable | ${avgTrans.medium ?? "—"} min | Shown | Moderate |
| Large | Measured | ${avgTrans.large ?? "—"} min | Shown | Moderate |
| Encyclopedic | Spacious | ${avgTrans.encyclopedic ?? "—"} min | Shown | Rich |

## Test Results by Category

| Category | Passed | Total | Rate |
|----------|--------|-------|------|
${categories.map(cat => `| ${cat} | ${catBreakdown[cat].passed} | ${catBreakdown[cat].total} | ${Math.round(catBreakdown[cat].passed / catBreakdown[cat].total * 100)}% |`).join("\n")}
| **Total** | **${totalPassed}** | **${totalTests}** | **${Math.round(totalPassed / totalTests * 100)}%** |

## Per-Cycle Results

| Cycle | Lang | Mode | Stop Range | Violations | Naive Viol. | Tests | Hard Fail |
|-------|------|------|------------|-----------|-------------|-------|-----------|
${cycleRows}

## Failed Tests

${failedSection}

## Scale Adaptation Rules

### Rule 1: Stop Count Scales with Museum Size
Intimate museums get fewer stops (more time per piece). Encyclopedic museums get more stops but in focused corridors. The visitor's attention budget doesn't change — only how it's allocated.

### Rule 2: Orientation Depth Matches Complexity
- Intimate: "We're in a small space — that's a gift." (30 seconds)
- Encyclopedic: Position + wayfinding + selection rationale + expectation setting (3.5 min)

### Rule 3: Transition Pacing Reflects Physical Distance
- Intimate: Brisk — "Right here, a few steps."
- Encyclopedic: Spacious — "We have a longer walk now. I'll use this time to set up what's coming."

### Rule 4: Wayfinding Only When Needed
Small museums don't need navigation help. Large/encyclopedic museums require explicit wayfinding in every transition.

### Rule 5: Selection Rationale for Choice-Heavy Museums
When a museum has thousands of objects, explain WHY these stops were chosen. Visitors in large museums need to understand the tour isn't random.

### Rule 6: Expectation Setting Prevents Disappointment
For any museum where we'll skip significant works, set expectations upfront: "We won't see everything — and that's the point."

### Rule 7: Hard Limits Prevent Bad Experiences
- Intimate (≤6): More than 6 stops in 3 rooms means rushing past everything.
- Encyclopedic (≥4): Fewer than 4 stops in the Louvre makes the visit feel pointless.

---

*Generated by Agent S8: Museum Scale Adaptation*
*${n} cycles × 10 museums = ${totalTours} tours generated across 5 scale types*
*${totalTests} acceptance tests, ${totalPassed} passed*
`;
}

// =============================================================================
// MAIN
// =============================================================================

function main(): void {
  console.log("=".repeat(70));
  console.log("  Agent S8: Museum Scale Adaptation — 30-Cycle Optimizer");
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
    const mode = result.tours[0]?.tourMode ?? "?";
    const hf = result.hardFailPassed ? "PASS" : "FAIL";
    const stopRange = `${Math.min(...result.tours.map(t => t.stopCount))}-${Math.max(...result.tours.map(t => t.stopCount))}`;
    const naiveV = result.naiveTours.filter(t => t.hasStopCountViolation).length;

    console.log(
      `  Cycle ${String(cycle).padStart(2)}/30 [${lang}] [${mode.padEnd(8)}] — `
      + `Stops: ${stopRange.padEnd(5)} | `
      + `Violations: ${result.analysis.stopCountViolations}/${naiveV} | `
      + `Tests: ${result.testsPassed}/${result.tests.length} | `
      + `HF: ${hf}`,
    );

    const failed = result.tests.filter(t => !t.passed);
    for (const f of failed) {
      console.log(`    ✗ ${f.id}: ${f.name} — ${f.details}`);
    }
  }

  console.log();
  console.log("─".repeat(70));
  console.log(`  TOTAL: ${totalPassed}/${totalTests} tests passed, ${totalFailed} failed`);
  console.log(`  HARD FAIL: ${results.every(r => r.hardFailPassed) ? "ALL PASS" : "SOME FAILED"}`);

  const totalViol = results.reduce((s, r) => s + r.analysis.stopCountViolations, 0);
  const naiveViol = results.reduce((s, r) => s + r.naiveTours.filter(t => t.hasStopCountViolation).length, 0);
  console.log(`  Stop count violations: ${totalViol} (naive: ${naiveViol})`);
  console.log("─".repeat(70));

  // Write report
  const reportsDir = path.resolve(__dirname, "../reports");
  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });
  const reportPath = path.join(reportsDir, "s8_museum_scale_adaptation_report.md");
  fs.writeFileSync(reportPath, generateReport(results), "utf-8");
  console.log(`\n  Report written to: ${reportPath}`);
}

main();

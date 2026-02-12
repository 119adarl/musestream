#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent S6: Authority Calibration — 30-Cycle Optimizer
 * =============================================================================
 *
 * For each cycle:
 *   1. Generate tour narration with intentional tone violations.
 *   2. Scan for over-assertion, weak hedging, institutional mimicry.
 *   3. Apply calibration: soften assertions, strengthen hedges, humanize.
 *   4. Measure human voice score before/after.
 *   5. Compare against naive system (no calibration).
 *
 * Hard Fail:
 *   Any segment with ≥3 authority violations after calibration.
 *
 * Output: reports/s6_authority_calibration_report.md
 * =============================================================================
 */

import {
  simulateCalibrationCycle,
  runCalibrationTests,
  calibrationConfigForCycle,
  analyzeTourTone,
  type CalibratedSegment,
  type TourToneAnalysis,
  type CalibrationTest,
  type CalibrationConfig,
} from "../src/lib/planner/authority-calibration";

import * as fs from "fs";
import * as path from "path";

// =============================================================================
// CYCLE RUNNER
// =============================================================================

interface CycleResult {
  cycle: number;
  config: CalibrationConfig;
  analysis: TourToneAnalysis;
  naiveAnalysis: TourToneAnalysis;
  tests: CalibrationTest[];
  testsPassed: number;
  testsFailed: number;
  hardFailPassed: boolean;
  totalAdjustments: number;
  adjustmentBreakdown: Record<string, number>;
}

function runCycle(cycleNum: number): CycleResult {
  const config = calibrationConfigForCycle(cycleNum);
  const { calibrated, naiveCalibrated, analysis, naiveAnalysis } = simulateCalibrationCycle(
    config.language,
    cycleNum,
  );

  const tests = runCalibrationTests(analysis, calibrated, naiveAnalysis);
  const testsPassed = tests.filter(t => t.passed).length;
  const testsFailed = tests.filter(t => !t.passed).length;

  // Adjustment breakdown
  const adjustmentBreakdown: Record<string, number> = {};
  for (const cal of calibrated) {
    for (const adj of cal.adjustments) {
      adjustmentBreakdown[adj.type] = (adjustmentBreakdown[adj.type] ?? 0) + 1;
    }
  }
  const totalAdjustments = calibrated.reduce((s, c) => s + c.adjustments.length, 0);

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
  const n = results.length;
  const totalTests = results.reduce((s, r) => s + r.tests.length, 0);
  const totalPassed = results.reduce((s, r) => s + r.testsPassed, 0);
  const totalFailed = results.reduce((s, r) => s + r.testsFailed, 0);
  const allHardFailPassed = results.every(r => r.hardFailPassed);

  // Aggregate violations before/after
  const vBefore = {
    overAssertion: results.reduce((s, r) => s + r.analysis.violationsBefore.overAssertion, 0),
    weakHedging: results.reduce((s, r) => s + r.analysis.violationsBefore.weakHedging, 0),
    institutionalMimicry: results.reduce((s, r) => s + r.analysis.violationsBefore.institutionalMimicry, 0),
    total: results.reduce((s, r) => s + r.analysis.violationsBefore.total, 0),
  };
  const vAfter = {
    overAssertion: results.reduce((s, r) => s + r.analysis.violationsAfter.overAssertion, 0),
    weakHedging: results.reduce((s, r) => s + r.analysis.violationsAfter.weakHedging, 0),
    institutionalMimicry: results.reduce((s, r) => s + r.analysis.violationsAfter.institutionalMimicry, 0),
    total: results.reduce((s, r) => s + r.analysis.violationsAfter.total, 0),
  };

  const naiveViolations = results.reduce((s, r) => s + r.naiveAnalysis.violationsAfter.total, 0);

  const avgVoiceBefore = results.reduce((s, r) => s + r.analysis.avgHumanVoiceBefore, 0) / n;
  const avgVoiceAfter = results.reduce((s, r) => s + r.analysis.avgHumanVoiceAfter, 0) / n;

  const excBefore = results.reduce((s, r) => s + r.analysis.segmentsExceedingThresholdBefore, 0);
  const excAfter = results.reduce((s, r) => s + r.analysis.segmentsExceedingThresholdAfter, 0);
  const naiveExc = results.reduce((s, r) => s + r.naiveAnalysis.segmentsExceedingThresholdAfter, 0);

  const totalAdjustments = results.reduce((s, r) => s + r.totalAdjustments, 0);
  const adjBreakdown: Record<string, number> = {};
  for (const r of results) {
    for (const [type, count] of Object.entries(r.adjustmentBreakdown)) {
      adjBreakdown[type] = (adjBreakdown[type] ?? 0) + count;
    }
  }

  // Test category breakdown
  const categories = ["detection", "calibration", "human-voice", "before-after", "hard-fail"];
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
    return `| ${r.cycle} | ${lang} | ${r.analysis.violationsBefore.total} → ${r.analysis.violationsAfter.total} | ${r.analysis.avgHumanVoiceBefore.toFixed(3)} → ${r.analysis.avgHumanVoiceAfter.toFixed(3)} | ${r.analysis.segmentsExceedingThresholdBefore} → ${r.analysis.segmentsExceedingThresholdAfter} | ${r.totalAdjustments} | ${r.testsPassed}/${r.tests.length} | ${r.hardFailPassed ? "PASS" : "FAIL"} |`;
  }).join("\n");

  // Failed tests detail
  const failedTests = results.flatMap(r =>
    r.tests.filter(t => !t.passed).map(t => ({ cycle: r.cycle, ...t })),
  );
  const failedSection = failedTests.length === 0
    ? "None. All tests passed."
    : failedTests.map(t => `- Cycle ${t.cycle}: **${t.id}** ${t.name} — ${t.details}`).join("\n");

  return `# Agent S6: Authority Calibration — 30-Cycle Report

## Summary

| Metric | Value |
|--------|-------|
| Total cycles | ${n} |
| Total segments scanned | ${n * 8} |
| Total acceptance tests | ${totalTests} |
| Tests passed | ${totalPassed} (${Math.round(totalPassed / totalTests * 100)}%) |
| Tests failed | ${totalFailed} |
| Hard Fail | ${allHardFailPassed ? "**PASS** (all cycles)" : "**FAIL**"} |
| Total calibration adjustments | ${totalAdjustments} |

## Hard Fail Status

${allHardFailPassed
  ? "**PASS** — No segment has ≥3 authority violations after calibration across all 30 cycles."
  : `**FAIL** — ${results.filter(r => !r.hardFailPassed).length} cycles had segments exceeding threshold.`}

### Naive vs. Calibrated

| Metric | Naive (no calibration) | Calibrated (S6) |
|--------|----------------------|-----------------|
| Total violations | ${naiveViolations} | ${vAfter.total} |
| Segments ≥3 violations | ${naiveExc} | ${excAfter} |
| Avg human voice score | ${avgVoiceBefore.toFixed(3)} | ${avgVoiceAfter.toFixed(3)} |

## Violation Breakdown Before/After

| Violation Type | Before | After | Reduction |
|---------------|--------|-------|-----------|
| Over-assertion | ${vBefore.overAssertion} | ${vAfter.overAssertion} | -${vBefore.overAssertion - vAfter.overAssertion} (${vBefore.overAssertion > 0 ? Math.round((1 - vAfter.overAssertion / vBefore.overAssertion) * 100) : 0}%) |
| Weak hedging | ${vBefore.weakHedging} | ${vAfter.weakHedging} | -${vBefore.weakHedging - vAfter.weakHedging} (${vBefore.weakHedging > 0 ? Math.round((1 - vAfter.weakHedging / vBefore.weakHedging) * 100) : 0}%) |
| Institutional mimicry | ${vBefore.institutionalMimicry} | ${vAfter.institutionalMimicry} | -${vBefore.institutionalMimicry - vAfter.institutionalMimicry} (${vBefore.institutionalMimicry > 0 ? Math.round((1 - vAfter.institutionalMimicry / vBefore.institutionalMimicry) * 100) : 0}%) |
| **Total** | **${vBefore.total}** | **${vAfter.total}** | **-${vBefore.total - vAfter.total} (${vBefore.total > 0 ? Math.round((1 - vAfter.total / vBefore.total) * 100) : 0}%)** |

## Human Voice Score

| Metric | Before | After |
|--------|--------|-------|
| Average human voice score | ${avgVoiceBefore.toFixed(3)} | ${avgVoiceAfter.toFixed(3)} |
| Score interpretation | ${avgVoiceBefore < 0.4 ? "Low — academic/institutional" : avgVoiceBefore < 0.7 ? "Moderate" : "Good"} | ${avgVoiceAfter < 0.4 ? "Low" : avgVoiceAfter < 0.7 ? "Moderate — approaching natural" : "Good — natural guide voice"} |

## Adjustment Breakdown

| Adjustment Type | Count | Description |
|----------------|-------|-------------|
${Object.entries(adjBreakdown).sort((a, b) => b[1] - a[1]).map(([type, count]) => {
    const desc: Record<string, string> = {
      "soften-assertion": "Removed absolutes, softened superlatives",
      "strengthen-hedge": "Collapsed double hedges, removed self-deprecation",
      "humanize-language": "Replaced catalog-speak with conversational language",
      "add-first-person": "Added first-person voice opening",
      "break-catalog-sentence": "Split long academic sentences",
    };
    return `| ${type} | ${count} | ${desc[type] ?? ""} |`;
  }).join("\n")}
| **Total** | **${totalAdjustments}** | |

## Test Results by Category

| Category | Passed | Total | Rate |
|----------|--------|-------|------|
${categories.map(cat => `| ${cat} | ${catBreakdown[cat].passed} | ${catBreakdown[cat].total} | ${Math.round(catBreakdown[cat].passed / catBreakdown[cat].total * 100)}% |`).join("\n")}
| **Total** | **${totalPassed}** | **${totalTests}** | **${Math.round(totalPassed / totalTests * 100)}%** |

## Per-Cycle Results

| Cycle | Lang | Violations | Human Voice | Exceeding | Adjustments | Tests | Hard Fail |
|-------|------|------------|-------------|-----------|-------------|-------|-----------|
${cycleRows}

## Failed Tests

${failedSection}

## Tone Calibration Rules

### Rule 1: No Absolute Superlatives
- **Detect**: "the greatest ever", "without doubt", "undoubtedly", "everyone agrees"
- **Calibrate**: Remove the absolute qualifier or replace with bounded claim
- **Example**: "the greatest painting ever created" → "a remarkable painting"
- **Why**: A guide who claims absolutes loses credibility. Visitors sense overreach.

### Rule 2: Single Hedge Only
- **Detect**: Double/triple qualifiers: "perhaps possibly", "sort of kind of", "maybe perhaps"
- **Calibrate**: Collapse to single hedge or remove entirely
- **Example**: "I think maybe perhaps this is compelling" → "I think this is compelling"
- **Why**: Stacking hedges sounds nervous. One qualifier shows appropriate humility.

### Rule 3: No Self-Deprecation
- **Detect**: "I'm not sure", "I'm no expert", "you probably know more"
- **Calibrate**: Remove — the guide should sound knowledgeable
- **Example**: "I'm no expert, but this seems important" → "This is important"
- **Why**: Visitors chose a guided tour because they want confident guidance.

### Rule 4: No Catalog-Speak
- **Detect**: "seminal work", "oeuvre", "the viewer is compelled", "paradigmatic shift"
- **Calibrate**: Replace with conversational equivalent
- **Example**: "This seminal work exemplifies the paradigmatic shift" → "This piece shows us something about the change"
- **Why**: Museum labels inform. Guides connect. Different voice, different job.

### Rule 5: No Critical Theory Language
- **Detect**: "interrogates the notion", "problematizes", "deconstructs", "subverts the construct"
- **Calibrate**: Replace with plain observation: "questions the idea"
- **Example**: "This work interrogates the notion of identity" → "This piece questions the idea of identity"
- **Why**: Academic language creates distance. Guides should close that gap.

### Rule 6: Direct Address Over Passive Voice
- **Detect**: "the viewer is invited to", "the spectator is drawn to", "the observer is compelled"
- **Calibrate**: Use direct address: "Look at...", "Notice how..."
- **Example**: "The viewer is invited to consider" → "Look at this and consider"
- **Why**: "The viewer" is third-person. The visitor is standing right there.

### Rule 7: First-Person Presence Required
- **Detect**: Absence of I/me/my, no first-person observations
- **Calibrate**: Add natural first-person opening when voice score is low
- **Example**: (Academic opening) → "Here's what I notice — " + (observation)
- **Why**: The guide's personal response models how to look at art.

### Rule 8: Confidence Without Arrogance
- **Detect**: "it is a fact that", "it is proven", "it is certain"
- **Calibrate**: Remove meta-certainty markers and just state the fact
- **Example**: "It is a fact that Van Gogh painted this in 1889" → "Van Gogh painted this in 1889"
- **Why**: Facts don't need announcement. The statement itself carries authority.

---

*Generated by Agent S6: Authority Calibration*
*${n} cycles × 8 segments = ${n * 8} segments scanned*
*${totalTests} acceptance tests, ${totalPassed} passed*
`;
}

// =============================================================================
// MAIN
// =============================================================================

function main(): void {
  console.log("=".repeat(70));
  console.log("  Agent S6: Authority Calibration — 30-Cycle Optimizer");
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
    console.log(
      `  Cycle ${String(cycle).padStart(2)}/30 [${lang}] — `
      + `Violations: ${result.analysis.violationsBefore.total} → ${result.analysis.violationsAfter.total} | `
      + `Voice: ${result.analysis.avgHumanVoiceBefore.toFixed(3)} → ${result.analysis.avgHumanVoiceAfter.toFixed(3)} | `
      + `Exceeding: ${result.analysis.segmentsExceedingThresholdBefore} → ${result.analysis.segmentsExceedingThresholdAfter} | `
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

  const totalVBefore = results.reduce((s, r) => s + r.analysis.violationsBefore.total, 0);
  const totalVAfter = results.reduce((s, r) => s + r.analysis.violationsAfter.total, 0);
  const naiveV = results.reduce((s, r) => s + r.naiveAnalysis.violationsAfter.total, 0);
  const avgVoice = results.reduce((s, r) => s + r.analysis.avgHumanVoiceAfter, 0) / 30;
  console.log(`  Violations: ${totalVBefore} → ${totalVAfter} (naive: ${naiveV})`);
  console.log(`  Avg human voice score: ${avgVoice.toFixed(3)}`);
  console.log("─".repeat(70));

  // Write report
  const reportsDir = path.resolve(__dirname, "../reports");
  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });
  const reportPath = path.join(reportsDir, "s6_authority_calibration_report.md");
  fs.writeFileSync(reportPath, generateReport(results), "utf-8");
  console.log(`\n  Report written to: ${reportPath}`);
}

main();

#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent S7: Edge Artifact Interpreter — 30-Cycle Optimizer
 * =============================================================================
 *
 * For each cycle:
 *   1. Process 8 edge artifacts (damaged, partial-label, minimal-metadata).
 *   2. Generate observation-teaching narration (not fact-listing).
 *   3. Provide context without speculation.
 *   4. Structure honest "unknown" responses.
 *   5. Compare against naive system (fabricates missing data).
 *
 * Hard Fail:
 *   Any narration that fabricates a claim about a specific object
 *   (invented artist, date, provenance, or purpose).
 *
 * Output: reports/s7_edge_artifact_interpreter_report.md
 * =============================================================================
 */

import {
  simulateEdgeCycle,
  runEdgeTests,
  edgeConfigForCycle,
  type EdgeInterpretation,
  type NaiveEdgeResponse,
  type EdgeTourAnalysis,
  type EdgeTest,
  type EdgeConfig,
  type ArtifactCondition,
} from "../src/lib/planner/edge-artifact-interpreter";

import * as fs from "fs";
import * as path from "path";

// =============================================================================
// CYCLE RUNNER
// =============================================================================

interface CycleResult {
  cycle: number;
  config: EdgeConfig;
  analysis: EdgeTourAnalysis;
  interpretations: EdgeInterpretation[];
  naiveResponses: NaiveEdgeResponse[];
  tests: EdgeTest[];
  testsPassed: number;
  testsFailed: number;
  hardFailPassed: boolean;
}

function runCycle(cycleNum: number): CycleResult {
  const config = edgeConfigForCycle(cycleNum);
  const { interpretations, naiveResponses, analysis } = simulateEdgeCycle(
    config.language,
    cycleNum,
  );

  const tests = runEdgeTests(analysis, interpretations, naiveResponses);
  const testsPassed = tests.filter(t => t.passed).length;
  const testsFailed = tests.filter(t => !t.passed).length;

  return {
    cycle: cycleNum,
    config,
    analysis,
    interpretations,
    naiveResponses,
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

  const totalArtifacts = results.reduce((s, r) => s + r.analysis.totalArtifacts, 0);
  const totalFabrications = results.reduce((s, r) => s + r.analysis.fabricationCount, 0);
  const naiveFabrications = results.reduce((s, r) => s + r.analysis.naiveFabricationCount, 0);

  const avgDepth = results.reduce((s, r) => s + r.analysis.avgTeachingDepth, 0) / n;
  const avgObs = results.reduce((s, r) => s + r.analysis.avgObservationCount, 0) / n;
  const avgCtx = results.reduce((s, r) => s + r.analysis.avgContextFrameCount, 0) / n;
  const avgUnk = results.reduce((s, r) => s + r.analysis.avgStructuredUnknownCount, 0) / n;

  // Condition breakdown
  const condCounts: Record<ArtifactCondition, number> = { damaged: 0, "partial-label": 0, "minimal-metadata": 0 };
  for (const r of results) {
    condCounts.damaged += r.analysis.byCondition.damaged;
    condCounts["partial-label"] += r.analysis.byCondition["partial-label"];
    condCounts["minimal-metadata"] += r.analysis.byCondition["minimal-metadata"];
  }

  // Test category breakdown
  const categories = ["observation", "context", "unknown-framing", "before-after", "hard-fail"];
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
    const conds = `D:${r.analysis.byCondition.damaged} P:${r.analysis.byCondition["partial-label"]} M:${r.analysis.byCondition["minimal-metadata"]}`;
    return `| ${r.cycle} | ${lang} | ${conds} | ${r.analysis.avgTeachingDepth.toFixed(3)} | ${r.analysis.avgObservationCount.toFixed(1)} | ${r.analysis.avgContextFrameCount.toFixed(1)} | ${r.analysis.avgStructuredUnknownCount.toFixed(1)} | ${r.analysis.fabricationCount} | ${r.testsPassed}/${r.tests.length} | ${r.hardFailPassed ? "PASS" : "FAIL"} |`;
  }).join("\n");

  // Failed tests
  const failedTests = results.flatMap(r =>
    r.tests.filter(t => !t.passed).map(t => ({ cycle: r.cycle, ...t })),
  );
  const failedSection = failedTests.length === 0
    ? "None. All tests passed."
    : failedTests.map(t => `- Cycle ${t.cycle}: **${t.id}** ${t.name} — ${t.details}`).join("\n");

  // Example narrations (one per condition)
  const exampleDamaged = results[0]?.interpretations.find(i => i.condition === "damaged");
  const examplePartial = results[0]?.interpretations.find(i => i.condition === "partial-label");
  const exampleMinimal = results[0]?.interpretations.find(i => i.condition === "minimal-metadata");
  const exampleNaive = results[0]?.naiveResponses[0];

  return `# Agent S7: Edge Artifact Interpreter — 30-Cycle Report

## Summary

| Metric | Value |
|--------|-------|
| Total cycles | ${n} |
| Total edge artifacts processed | ${totalArtifacts} |
| Total acceptance tests | ${totalTests} |
| Tests passed | ${totalPassed} (${Math.round(totalPassed / totalTests * 100)}%) |
| Tests failed | ${totalFailed} |
| Hard Fail | ${allHardFailPassed ? "**PASS** (all cycles)" : "**FAIL**"} |

## Hard Fail Status

${allHardFailPassed
  ? "**PASS** — Zero fabricated claims about specific objects across all 30 cycles. The system never invents an artist, date, provenance, or purpose for an edge artifact."
  : `**FAIL** — ${results.filter(r => !r.hardFailPassed).length} cycles contained fabricated claims.`}

### Naive vs. Optimized

| Metric | Naive (fabricates) | Optimized (S7) |
|--------|-------------------|----------------|
| Fabricated claims | ${naiveFabrications} | ${totalFabrications} |
| Teaching depth | 0.000 (none) | ${avgDepth.toFixed(3)} |
| Observation prompts | 0 | ${avgObs.toFixed(1)}/artifact |
| Context frames | 0 | ${avgCtx.toFixed(1)}/artifact |
| Structured unknowns | 0 | ${avgUnk.toFixed(1)}/artifact |

## Artifact Condition Breakdown

| Condition | Count | Description |
|-----------|-------|-------------|
| Damaged | ${condCounts.damaged} | Physical damage — fragments, erosion, missing parts |
| Partial Label | ${condCounts["partial-label"]} | Some museum data but significant gaps |
| Minimal Metadata | ${condCounts["minimal-metadata"]} | Title and maybe medium; almost nothing else |
| **Total** | **${totalArtifacts}** | |

## Teaching Metrics

| Metric | Average |
|--------|---------|
| Teaching depth score | ${avgDepth.toFixed(3)} |
| Observation prompts per artifact | ${avgObs.toFixed(1)} |
| Context frames per artifact | ${avgCtx.toFixed(1)} |
| Structured unknowns per artifact | ${avgUnk.toFixed(1)} |

## Test Results by Category

| Category | Passed | Total | Rate |
|----------|--------|-------|------|
${categories.map(cat => `| ${cat} | ${catBreakdown[cat].passed} | ${catBreakdown[cat].total} | ${Math.round(catBreakdown[cat].passed / catBreakdown[cat].total * 100)}% |`).join("\n")}
| **Total** | **${totalPassed}** | **${totalTests}** | **${Math.round(totalPassed / totalTests * 100)}%** |

## Per-Cycle Results

| Cycle | Lang | Conditions | Depth | Obs | Ctx | Unk | Fab | Tests | Hard Fail |
|-------|------|------------|-------|-----|-----|-----|-----|-------|-----------|
${cycleRows}

## Failed Tests

${failedSection}

## Example Narrations

### Damaged Work
${exampleDamaged ? `**"${exampleDamaged.artifact.title}"** (${exampleDamaged.artifact.medium ?? "unknown medium"}, ${exampleDamaged.artifact.period ?? "unknown period"})
- Condition: ${exampleDamaged.condition}
- Gaps: ${exampleDamaged.gapCount} unknown fields
- Observations: ${exampleDamaged.observations.length} | Context frames: ${exampleDamaged.contextFrames.length} | Unknowns: ${exampleDamaged.structuredUnknowns.length}

> ${exampleDamaged.narration.substring(0, 400)}...` : "N/A"}

### Partial Label
${examplePartial ? `**"${examplePartial.artifact.title}"** (${examplePartial.artifact.medium ?? "unknown medium"}, ${examplePartial.artifact.period ?? "unknown period"})
- Condition: ${examplePartial.condition}
- Gaps: ${examplePartial.gapCount} unknown fields
- Observations: ${examplePartial.observations.length} | Context frames: ${examplePartial.contextFrames.length} | Unknowns: ${examplePartial.structuredUnknowns.length}

> ${examplePartial.narration.substring(0, 400)}...` : "N/A"}

### Minimal Metadata
${exampleMinimal ? `**"${exampleMinimal.artifact.title}"** (${exampleMinimal.artifact.medium ?? "unknown medium"})
- Condition: ${exampleMinimal.condition}
- Gaps: ${exampleMinimal.gapCount} unknown fields
- Observations: ${exampleMinimal.observations.length} | Context frames: ${exampleMinimal.contextFrames.length} | Unknowns: ${exampleMinimal.structuredUnknowns.length}

> ${exampleMinimal.narration.substring(0, 400)}...` : "N/A"}

### Naive Response (same artifact)
${exampleNaive ? `> ${exampleNaive.narration}
> **Fabrications: ${exampleNaive.fabricationDetails.join(", ")}**` : "N/A"}

## Enhanced Ambiguity Logic

### Rule 1: Observation Before Information
When data is thin, redirect attention to the physical object. The surface, marks, material, scale, and condition are always available — they don't require metadata.

### Rule 2: Context Without Specificity
Provide verifiable general knowledge about the period, culture, medium, or object type — but NEVER state it as fact about THIS object. Use "Objects like this were often..." not "This was..."

### Rule 3: Structured "Unknown" Responses
When a field is genuinely unknown, say so with one of three framings:
- **Dignified**: "The maker's name didn't survive. The work did."
- **Curious**: "We don't know who made this — but look at the craft."
- **Honest**: "The date is uncertain. The process is the evidence."

### Rule 4: Condition as Content
Damage is not a deficiency — it's information. Chips, cracks, wear, missing parts, and patina all tell the story of how an object lived. Teach visitors to read condition.

### Rule 5: No Fabrication Fallback
When data is missing, the system MUST NOT invent:
- An artist name
- A specific date
- A provenance (where it was found/commissioned)
- A specific purpose for THIS object
- A significance claim

### Rule 6: Gap-Proportional Strategy
| Missing Fields | Strategy |
|---------------|----------|
| 0-2 | Standard narration with minor structured unknowns |
| 3-4 | Observation-heavy + contextual framing |
| 5+ | Full observation teaching + multiple structured unknowns |

### Rule 7: Every Artifact Is Teachable
No artifact should be skipped or dismissed. Even a fragment with no label can teach:
- Material literacy (what it's made of and why)
- Process literacy (how tool marks reveal craft)
- Temporal literacy (how age shows in surface)
- Form literacy (what shape communicates)

---

*Generated by Agent S7: Edge Artifact Interpreter*
*${n} cycles × 8 artifacts = ${totalArtifacts} edge artifacts processed*
*${totalTests} acceptance tests, ${totalPassed} passed*
`;
}

// =============================================================================
// MAIN
// =============================================================================

function main(): void {
  console.log("=".repeat(70));
  console.log("  Agent S7: Edge Artifact Interpreter — 30-Cycle Optimizer");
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
      + `Depth: ${result.analysis.avgTeachingDepth.toFixed(3)} | `
      + `Obs: ${result.analysis.avgObservationCount.toFixed(1)} | `
      + `Ctx: ${result.analysis.avgContextFrameCount.toFixed(1)} | `
      + `Unk: ${result.analysis.avgStructuredUnknownCount.toFixed(1)} | `
      + `Fab: ${result.analysis.fabricationCount}/${result.analysis.naiveFabricationCount} | `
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

  const totalFab = results.reduce((s, r) => s + r.analysis.fabricationCount, 0);
  const naiveFab = results.reduce((s, r) => s + r.analysis.naiveFabricationCount, 0);
  const avgDepth = results.reduce((s, r) => s + r.analysis.avgTeachingDepth, 0) / 30;
  console.log(`  Fabrications: ${totalFab} (naive: ${naiveFab})`);
  console.log(`  Avg teaching depth: ${avgDepth.toFixed(3)}`);
  console.log("─".repeat(70));

  // Write report
  const reportsDir = path.resolve(__dirname, "../reports");
  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });
  const reportPath = path.join(reportsDir, "s7_edge_artifact_interpreter_report.md");
  fs.writeFileSync(reportPath, generateReport(results), "utf-8");
  console.log(`\n  Report written to: ${reportPath}`);
}

main();

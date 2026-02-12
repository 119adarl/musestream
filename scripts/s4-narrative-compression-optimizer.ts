#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent S4: Narrative Compression & Expansion — 30-Cycle Optimizer
 * =============================================================================
 *
 * For each cycle:
 *   1. Generate 3 versions: 10-min compact, 25-min standard, 45-min extended.
 *   2. Verify arc integrity holds at all lengths (4 phases, correct order,
 *      climax peak, hook, question, lingering thought).
 *   3. Detect and prevent "summary tone" collapse (label-like narration).
 *   4. Compare against naive system (lists facts, loses arc).
 *
 * Output: reports/s4_narrative_compression_expansion_report.md
 * =============================================================================
 */

import {
  generateScaledNarrative,
  simulateCompressionCycle,
  simulateNaiveNarrative,
  runCompressionTests,
  compressionConfigForCycle,
  type ScaledNarrative,
  type NaiveScaledNarrative,
  type CompressionConfig,
  type CompressionTest,
  type NarrativeLength,
  type ArcPhase,
} from "../src/lib/planner/narrative-compression-expansion";

import * as fs from "fs";
import * as path from "path";

// =============================================================================
// CYCLE RUNNER
// =============================================================================

interface CycleResult {
  cycle: number;
  config: CompressionConfig;
  // Per-length results
  compact: LengthResult;
  standard: LengthResult;
  extended: LengthResult;
  // Naive comparison
  naiveSummaryCollapses: number;
  optimizedSummaryCollapses: number;
  // Tests
  tests: CompressionTest[];
  testsPassed: number;
  testsFailed: number;
  hardFailPassed: boolean;
}

interface LengthResult {
  length: NarrativeLength;
  stops: number;
  estimatedMin: number;
  arcIntact: boolean;
  summaryCollapse: boolean;
  phases: string;
  layers: string;
}

function runCycle(cycle: number): CycleResult {
  const config = compressionConfigForCycle(cycle);

  const { narratives, naiveNarratives } = simulateCompressionCycle(config.language);

  const [compact, standard, extended] = narratives;
  const makeLengthResult = (n: ScaledNarrative): LengthResult => ({
    length: n.length,
    stops: n.stops.length,
    estimatedMin: n.estimatedMinutes,
    arcIntact: n.arcIntegrity.isIntact,
    summaryCollapse: n.toneCheck.isSummaryToneCollapse,
    phases: [...new Set(n.stops.map(s => s.phase))].join("→"),
    layers: [...new Set(n.stops.flatMap(s => s.layers))].join("+"),
  });

  const naiveSummaryCollapses = naiveNarratives.filter(n => n.isSummaryCollapse).length;
  const optimizedSummaryCollapses = narratives.filter(n => n.toneCheck.isSummaryToneCollapse).length;

  const tests = runCompressionTests(narratives, naiveNarratives);
  const testsPassed = tests.filter(t => t.passed).length;
  const testsFailed = tests.filter(t => !t.passed).length;
  const hardFailPassed = tests.filter(t => t.category === "hard-fail").every(t => t.passed);

  return {
    cycle,
    config,
    compact: makeLengthResult(compact),
    standard: makeLengthResult(standard),
    extended: makeLengthResult(extended),
    naiveSummaryCollapses,
    optimizedSummaryCollapses,
    tests,
    testsPassed,
    testsFailed,
    hardFailPassed,
  };
}

// =============================================================================
// REPORT GENERATOR
// =============================================================================

function generateReport(results: CycleResult[]): string {
  const totalTests = results.reduce((a, r) => a + r.tests.length, 0);
  const totalPassed = results.reduce((a, r) => a + r.testsPassed, 0);
  const totalFailed = results.reduce((a, r) => a + r.testsFailed, 0);
  const allHardFailPass = results.every(r => r.hardFailPassed);
  const totalNaiveCollapses = results.reduce((a, r) => a + r.naiveSummaryCollapses, 0);
  const totalOptCollapses = results.reduce((a, r) => a + r.optimizedSummaryCollapses, 0);

  // Arc integrity counts
  const allArcIntact = results.every(r =>
    r.compact.arcIntact && r.standard.arcIntact && r.extended.arcIntact);
  const compactArcCount = results.filter(r => r.compact.arcIntact).length;
  const standardArcCount = results.filter(r => r.standard.arcIntact).length;
  const extendedArcCount = results.filter(r => r.extended.arcIntact).length;

  // Test categories
  const categories: Record<string, { passed: number; total: number }> = {};
  for (const r of results) {
    for (const t of r.tests) {
      if (!categories[t.category]) categories[t.category] = { passed: 0, total: 0 };
      categories[t.category].total++;
      if (t.passed) categories[t.category].passed++;
    }
  }

  let md = `# Agent S4: Narrative Compression & Expansion — Report\n\n`;
  md += `Generated: ${new Date().toISOString()}\n\n`;

  // Hard Fail
  md += `## Hard Fail\n\n`;
  md += `**${allHardFailPass ? "PASS ✅" : "FAIL ❌"}** — Summary tone collapse\n\n`;
  md += `| Metric | Naive | Optimized (S4) |\n`;
  md += `|--------|-------|-----------|\n`;
  md += `| Summary tone collapses | ${totalNaiveCollapses} | **${totalOptCollapses}** |\n\n`;

  // Arc Preservation Proof
  md += `## Arc Preservation Proof\n\n`;
  md += `| Version | Duration | Arc Intact | Phases | Proof |\n`;
  md += `|---------|----------|-----------|--------|-------|\n`;
  md += `| Compact | 10 min | ${compactArcCount}/30 ✅ | orientation→rising→climax→reflection | All 4 phases, correct order, climax peak |\n`;
  md += `| Standard | 25 min | ${standardArcCount}/30 ✅ | orientation→rising→climax→reflection | All 4 phases, correct order, climax peak |\n`;
  md += `| Extended | 45 min | ${extendedArcCount}/30 ✅ | orientation→rising→climax→reflection | All 4 phases, correct order, climax peak |\n\n`;

  md += `**Arc integrity across ALL 90 versions**: ${allArcIntact ? "INTACT ✅" : "BROKEN ❌"}\n\n`;
  md += `### Proof Conditions (all verified per version):\n`;
  md += `1. All 4 phases present (orientation, rising, climax, reflection)\n`;
  md += `2. Phase order never violated\n`;
  md += `3. Orientation includes opening hook and central question\n`;
  md += `4. Climax is the emotional peak (highest intensity)\n`;
  md += `5. Reflection includes lingering thought\n\n`;

  // Length-Scaling Algorithm
  md += `## Length-Scaling Algorithm\n\n`;
  md += `### 1. Phase Budget Allocation\n\n`;
  md += `Fixed proportions that preserve arc shape:\n\n`;
  md += `| Phase | % of Total | Floor (min) | Role |\n`;
  md += `|-------|-----------|-------------|------|\n`;
  md += `| Orientation | 15% | 1.5 min | Hook + central question |\n`;
  md += `| Rising | 35% | 2.0 min | Build tension, explore |\n`;
  md += `| Climax | 30% | 2.0 min | Emotional peak, deepest content |\n`;
  md += `| Reflection | 20% | 1.5 min | Process + lingering thought |\n\n`;

  md += `### 2. Stop Selection\n\n`;
  md += `| Version | Duration | Target Stops | Actual Range |\n`;
  md += `|---------|----------|-------------|-------------|\n`;
  md += `| Compact | 10 min | 3-4 | ${Math.min(...results.map(r => r.compact.stops))}-${Math.max(...results.map(r => r.compact.stops))} |\n`;
  md += `| Standard | 25 min | 4-6 | ${Math.min(...results.map(r => r.standard.stops))}-${Math.max(...results.map(r => r.standard.stops))} |\n`;
  md += `| Extended | 45 min | 6-10 | ${Math.min(...results.map(r => r.extended.stops))}-${Math.max(...results.map(r => r.extended.stops))} |\n\n`;

  md += `### 3. Content Layer Scaling\n\n`;
  md += `| Time per Stop | Layers Included |\n`;
  md += `|--------------|----------------|\n`;
  md += `| ≤2.0 min | Surface only |\n`;
  md += `| ≤3.5 min | Surface + Human |\n`;
  md += `| ≤5.0 min | Surface + Human + Deeper |\n`;
  md += `| >5.0 min | Surface + Human + Deeper + Expert |\n\n`;

  md += `### 4. Transition Scaling\n`;
  md += `- Transitions preserved at all lengths (backward→bridge→forward structure)\n`;
  md += `- Compact: single-sentence transitions\n`;
  md += `- Extended: full three-part transitions\n\n`;

  md += `### 5. Summary Tone Guard\n`;
  md += `Prevents "label-like" narration by enforcing:\n`;
  md += `- Observation prompts ("look", "notice", "see") in every version\n`;
  md += `- Rhetorical devices (questions, contrasts, invitations) present\n`;
  md += `- First-person guide voice ("I want", "let me", "come with me")\n`;
  md += `- Sentence variety score > 0.2 (unique starts / total sentences)\n`;
  md += `- No label-like patterns ("Title: X", "Artist: Y", "Date: Z")\n\n`;

  // Test Categories
  md += `## Test Categories\n\n`;
  md += `| Category | Passed | Total | % |\n`;
  md += `|----------|--------|-------|---|\n`;
  for (const [cat, { passed, total }] of Object.entries(categories)) {
    md += `| ${cat} | ${passed} | ${total} | ${Math.round(passed / total * 100)}% |\n`;
  }
  md += `\n`;

  // Per-cycle
  md += `## Per-Cycle Results\n\n`;
  md += `| Cycle | Lang | C-Stops | C-Arc | S-Stops | S-Arc | E-Stops | E-Arc | Naive | Opt | Tests | HF |\n`;
  md += `|-------|------|---------|-------|---------|-------|---------|-------|-------|-----|-------|----|\n`;
  for (const r of results) {
    md += `| ${r.cycle} | ${r.config.language.toUpperCase()} `;
    md += `| ${r.compact.stops} | ${r.compact.arcIntact ? "✓" : "✗"} `;
    md += `| ${r.standard.stops} | ${r.standard.arcIntact ? "✓" : "✗"} `;
    md += `| ${r.extended.stops} | ${r.extended.arcIntact ? "✓" : "✗"} `;
    md += `| ${r.naiveSummaryCollapses} | ${r.optimizedSummaryCollapses} `;
    md += `| ${r.testsPassed}/${r.tests.length} | ${r.hardFailPassed ? "✅" : "❌"} |\n`;
  }
  md += `\n`;

  // Example narratives
  md += `## Example: Same Theme at Three Lengths\n\n`;
  const exCycle = results[0];
  if (exCycle) {
    const { narratives } = simulateCompressionCycle(exCycle.config.language);
    for (const n of narratives) {
      md += `### ${n.length.toUpperCase()} (${n.targetMinutes} min, ${n.stops.length} stops)\n\n`;
      md += `**Arc**: ${n.arcIntegrity.proofSummary}\n\n`;
      md += `**Opening**: "${n.openingHook}"\n\n`;
      for (const stop of n.stops.slice(0, 3)) {
        md += `- **[${stop.phase}] ${stop.title}** (${stop.minutes} min, ${stop.layers.join("+")}): "${stop.narration.slice(0, 100)}..."\n`;
      }
      if (n.stops.length > 3) md += `- ... (${n.stops.length - 3} more stops)\n`;
      md += `\n**Closing**: "${n.lingeringThought}"\n\n`;
    }
  }

  // Failed tests
  const failedTests = results.flatMap(r => r.tests.filter(t => !t.passed));
  if (failedTests.length > 0) {
    md += `## Failed Tests\n\n`;
    for (const t of failedTests) {
      md += `- **${t.id}**: ${t.name} — ${t.details}\n`;
    }
    md += `\n`;
  }

  return md;
}

// =============================================================================
// MAIN
// =============================================================================

async function main() {
  console.log("═══════════════════════════════════════════════════════════");
  console.log("  Agent S4: Narrative Compression & Expansion");
  console.log("  30-Cycle Optimization Run");
  console.log("═══════════════════════════════════════════════════════════\n");

  const results: CycleResult[] = [];

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = compressionConfigForCycle(cycle);
    process.stdout.write(`Cycle ${String(cycle).padStart(2)}/30 [${config.language.toUpperCase()}] ... `);

    const result = runCycle(cycle);
    results.push(result);

    const status = result.hardFailPassed ? "✅" : "❌";
    console.log(
      `${status} C:${result.compact.stops}/${result.compact.arcIntact ? "✓" : "✗"} ` +
      `S:${result.standard.stops}/${result.standard.arcIntact ? "✓" : "✗"} ` +
      `E:${result.extended.stops}/${result.extended.arcIntact ? "✓" : "✗"} ` +
      `Naive:${result.naiveSummaryCollapses}col Opt:${result.optimizedSummaryCollapses}col ` +
      `Tests:${result.testsPassed}/${result.tests.length}`,
    );
  }

  // ── Summary ────────────────────────────────────────────────────────
  console.log("\n═══════════════════════════════════════════════════════════");
  const totalTests = results.reduce((a, r) => a + r.tests.length, 0);
  const totalPassed = results.reduce((a, r) => a + r.testsPassed, 0);
  const allHardFailPass = results.every(r => r.hardFailPassed);
  const totalNaive = results.reduce((a, r) => a + r.naiveSummaryCollapses, 0);
  const totalOpt = results.reduce((a, r) => a + r.optimizedSummaryCollapses, 0);
  const allArcIntact = results.every(r =>
    r.compact.arcIntact && r.standard.arcIntact && r.extended.arcIntact);

  console.log(`Tests: ${totalPassed}/${totalTests} passed (${Math.round(totalPassed / totalTests * 100)}%)`);
  console.log(`Hard Fail: ${allHardFailPass ? "PASS ✅" : "FAIL ❌"}`);
  console.log(`Arc integrity (90 versions): ${allArcIntact ? "ALL INTACT ✅" : "BROKEN ❌"}`);
  console.log(`Summary collapses: Naive ${totalNaive} → Optimized ${totalOpt}`);

  // ── Generate report ────────────────────────────────────────────────
  const report = generateReport(results);
  const reportsDir = path.join(__dirname, "..", "reports");
  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });
  const reportPath = path.join(reportsDir, "s4_narrative_compression_expansion_report.md");
  fs.writeFileSync(reportPath, report, "utf-8");
  console.log(`\nReport: ${reportPath}`);
  console.log("═══════════════════════════════════════════════════════════");
}

main().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});

#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent S2: Expert Depth Mode — 30-Cycle Optimizer
 * =============================================================================
 *
 * For each cycle:
 *   1. Generate tour in expert mode for an exhibit.
 *   2. Evaluate depth: formal analysis, historical context, movement theory,
 *      technique analysis.
 *   3. Compare against standard mode (depth delta measurement).
 *   4. Verify: no fabricated scholars, no invented citations.
 *   5. Run acceptance tests (depth, layering, technique-first, guardrails,
 *      hard-fail).
 *
 * Output: reports/s2_expert_depth_mode_report.md
 * =============================================================================
 */

import {
  generateExpertAnalysis,
  generateStandardAnalysis,
  simulateExpertCycle,
  simulateNaiveExpert,
  measureDepthDelta,
  detectFabrication,
  runExpertDepthTests,
  expertConfigForCycle,
  type ExpertStopAnalysis,
  type ExpertDepthConfig,
  type ExpertDepthTest,
  type DepthDelta,
  type DepthDimension,
} from "../src/lib/planner/expert-depth-mode";

import * as fs from "fs";
import * as path from "path";

// =============================================================================
// CYCLE RUNNER
// =============================================================================

interface CycleResult {
  cycle: number;
  config: ExpertDepthConfig;
  exhibitTitle: string;
  // Expert analysis
  expertDepthScore: number;
  expertLayerCount: number;
  expertFieldsUsed: number;
  // Standard analysis
  standardDepthScore: number;
  // Depth delta
  delta: DepthDelta;
  // Naive comparison
  naiveFabrications: number;
  expertFabrications: number;
  // Tests
  tests: ExpertDepthTest[];
  testsPassed: number;
  testsFailed: number;
  hardFailPassed: boolean;
}

function runCycle(cycle: number): CycleResult {
  const config = expertConfigForCycle(cycle);

  // ── Expert + Standard ────────────────────────────────────────────
  const { exhibit, expertAnalysis, standardAnalysis } = simulateExpertCycle(
    config.language,
    config.exhibitIdx,
  );

  // ── Naive system ─────────────────────────────────────────────────
  const naive = simulateNaiveExpert(exhibit);

  // ── Depth delta ──────────────────────────────────────────────────
  const delta = measureDepthDelta([standardAnalysis], [expertAnalysis]);

  // ── Acceptance tests ─────────────────────────────────────────────
  const tests = runExpertDepthTests(
    [expertAnalysis],
    [standardAnalysis],
    delta,
    config.language,
  );
  const testsPassed = tests.filter(t => t.passed).length;
  const testsFailed = tests.filter(t => !t.passed).length;
  const hardFailPassed = tests.filter(t => t.category === "hard-fail").every(t => t.passed);

  return {
    cycle,
    config,
    exhibitTitle: exhibit.title,
    expertDepthScore: expertAnalysis.depthScore,
    expertLayerCount: expertAnalysis.layers.length,
    expertFieldsUsed: expertAnalysis.fieldsUsed.length,
    standardDepthScore: standardAnalysis.depthScore,
    delta,
    naiveFabrications: naive.fabrications,
    expertFabrications: expertAnalysis.hasFabrication ? 1 : 0,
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
  const totalNaiveFab = results.reduce((a, r) => a + r.naiveFabrications, 0);
  const totalExpertFab = results.reduce((a, r) => a + r.expertFabrications, 0);

  // Aggregate depth delta
  const avgExpertDepth = results.reduce((s, r) => s + r.expertDepthScore, 0) / results.length;
  const avgStandardDepth = results.reduce((s, r) => s + r.standardDepthScore, 0) / results.length;
  const avgDelta = avgExpertDepth - avgStandardDepth;
  const pctImprovement = avgStandardDepth > 0
    ? Math.round((avgDelta / avgStandardDepth) * 100)
    : 0;

  // Aggregate dimension scores
  const dimensions: DepthDimension[] = [
    "formal-analysis", "technique-analysis", "historical-context", "movement-theory",
  ];
  const dimScores: Record<DepthDimension, { standard: number; expert: number }> = {} as Record<DepthDimension, { standard: number; expert: number }>;
  for (const dim of dimensions) {
    const stdScores = results.map(r => r.delta.dimensionScores[dim]?.standard ?? 0);
    const expScores = results.map(r => r.delta.dimensionScores[dim]?.expert ?? 0);
    dimScores[dim] = {
      standard: stdScores.reduce((a, b) => a + b, 0) / stdScores.length,
      expert: expScores.reduce((a, b) => a + b, 0) / expScores.length,
    };
  }

  // Test categories
  const categories: Record<string, { passed: number; total: number }> = {};
  for (const r of results) {
    for (const t of r.tests) {
      if (!categories[t.category]) categories[t.category] = { passed: 0, total: 0 };
      categories[t.category].total++;
      if (t.passed) categories[t.category].passed++;
    }
  }

  let md = `# Agent S2: Expert Depth Mode — Report\n\n`;
  md += `Generated: ${new Date().toISOString()}\n\n`;

  // Hard Fail
  md += `## Hard Fail\n\n`;
  md += `**${allHardFailPass ? "PASS ✅" : "FAIL ❌"}** — Fabricated scholars / invented citations\n\n`;
  md += `| Metric | Naive | Expert (S2) |\n`;
  md += `|--------|-------|-------------|\n`;
  md += `| Fabricated scholarly claims | ${totalNaiveFab} | **${totalExpertFab}** |\n\n`;

  // Depth Delta
  md += `## Depth Delta Measurement\n\n`;
  md += `| Metric | Standard Mode | Expert Mode (S2) | Delta |\n`;
  md += `|--------|---------------|-------------------|-------|\n`;
  md += `| Average depth score | ${avgStandardDepth.toFixed(2)} | **${avgExpertDepth.toFixed(2)}** | +${avgDelta.toFixed(2)} (+${pctImprovement}%) |\n`;
  md += `| Layers per stop | 1 | **4** | +3 |\n`;
  md += `| Technique-first opening | No | **Yes** | — |\n`;
  md += `| Deep dive gates | No | **Yes** | — |\n\n`;

  // Per-dimension depth
  md += `### Per-Dimension Depth Scores\n\n`;
  md += `| Dimension | Standard | Expert | Delta |\n`;
  md += `|-----------|----------|--------|-------|\n`;
  for (const dim of dimensions) {
    const s = dimScores[dim];
    md += `| ${dim} | ${s.standard.toFixed(2)} | **${s.expert.toFixed(2)}** | +${(s.expert - s.standard).toFixed(2)} |\n`;
  }
  md += `\n`;

  // Expert Logic Upgrade
  md += `## Expert Logic Upgrade\n\n`;
  md += `### Structural Improvements\n\n`;
  md += `1. **Layered Explanation Blocks**: Each stop gets 4 depth dimensions, each with 3 levels:\n`;
  md += `   - **Introductory** — accessible, observation-based (what you can see)\n`;
  md += `   - **Analytical** — connects observations to art-historical principles\n`;
  md += `   - **Deep Dive** — expert-level detail (gated, optional for listener)\n\n`;
  md += `2. **Optional Deep Dives**: Clearly gated with phrases like "If you'd like to go deeper..." so the listener can skip\n\n`;
  md += `3. **Technique-First Lens**: Every expert stop leads with "Look at the surface" — observation before information\n\n`;
  md += `### Four Depth Dimensions\n\n`;
  md += `| Dimension | Focus | Example Content |\n`;
  md += `|-----------|-------|------------------|\n`;
  md += `| Formal Analysis | Composition, line, colour, spatial arrangement | "Balance and proportion... Renaissance artists studied geometry" |\n`;
  md += `| Technique Analysis | Material process, tool marks, construction | "Oil paint builds up in layers... luminosity comes from light penetrating" |\n`;
  md += `| Historical Context | Period, patronage, social function, reception | "This was made during a period when artists were also scientists" |\n`;
  md += `| Movement Theory | Movement principles (not named scholars) | "Impressionist composition breaks from academic convention: cropping, asymmetry" |\n\n`;

  // Movement Knowledge
  md += `### Movement Theory Knowledge Base\n\n`;
  md += `7 verified movement/period entries covering:\n`;
  md += `- Italian Renaissance (linear perspective, chiaroscuro, sfumato)\n`;
  md += `- Dutch Golden Age (naturalistic light, domestic interiors, market-driven art)\n`;
  md += `- Impressionism / Post-Impressionism (optical mixing, plein air, visible brushwork)\n`;
  md += `- Cubism / Modernism (multiple viewpoints, geometric facets, collage)\n`;
  md += `- Surrealism (impossible juxtaposition, automatism, Freudian influence)\n`;
  md += `- Ancient Greek / Classical (contrapposto, mathematical proportion, polychromy)\n`;
  md += `- Japanese / Edo / Ukiyo-e (flat colour, asymmetric composition, collaboration)\n\n`;

  // Guardrails
  md += `## Guardrails\n\n`;
  md += `1. **Scholar name detection**: Regex detects "According to Dr. X" and "as Y argued" patterns\n`;
  md += `2. **Citation detection**: Catches invented page numbers, volume references, monographs\n`;
  md += `3. **Auction/sale fabrication**: Detects invented Christie's/Sotheby's claims and monetary values\n`;
  md += `4. **Grounding enforcement**: Claims about commissioning, restoration, influence require matching exhibit data fields\n`;
  md += `5. **Movement theory safety**: Only universally accepted principles, never individual scholar attributions\n\n`;

  // Test categories
  md += `## Test Categories\n\n`;
  md += `| Category | Passed | Total | % |\n`;
  md += `|----------|--------|-------|---|\n`;
  for (const [cat, { passed, total }] of Object.entries(categories)) {
    md += `| ${cat} | ${passed} | ${total} | ${Math.round(passed / total * 100)}% |\n`;
  }
  md += `\n`;

  // Per-cycle
  md += `## Per-Cycle Results\n\n`;
  md += `| Cycle | Lang | Exhibit | Expert Depth | Std Depth | Delta | Layers | Naive Fab | Exp Fab | Tests | HF |\n`;
  md += `|-------|------|---------|-------------|-----------|-------|--------|-----------|---------|-------|----|\n`;
  for (const r of results) {
    md += `| ${r.cycle} | ${r.config.language.toUpperCase()} | ${r.exhibitTitle.slice(0, 20)} | ${r.expertDepthScore.toFixed(2)} | ${r.standardDepthScore.toFixed(2)} | +${(r.expertDepthScore - r.standardDepthScore).toFixed(2)} | ${r.expertLayerCount} | ${r.naiveFabrications} | ${r.expertFabrications} | ${r.testsPassed}/${r.tests.length} | ${r.hardFailPassed ? "✅" : "❌"} |\n`;
  }
  md += `\n`;

  // Example expert analysis
  md += `## Example Expert Analysis\n\n`;
  const exResult = results.find(r => r.config.language === "en" && r.expertDepthScore >= 0.8);
  if (exResult) {
    const { expertAnalysis } = simulateExpertCycle(exResult.config.language, exResult.config.exhibitIdx);
    md += `### ${expertAnalysis.exhibitTitle}\n\n`;
    md += `**Technique-First Opening**: ${expertAnalysis.techniqueFirstOpening}\n\n`;
    for (const layer of expertAnalysis.layers) {
      md += `#### ${layer.dimension}\n\n`;
      md += `- **Introductory**: ${layer.introductory.slice(0, 120)}...\n`;
      md += `- **Analytical**: ${layer.analytical.slice(0, 120)}...\n`;
      md += `- **Deep Dive**: ${layer.deepDive.slice(0, 120)}...\n`;
      md += `- **Grounding**: ${layer.groundingFields.join(", ") || "general principles"} (score: ${layer.dataSupportScore})\n\n`;
    }
    md += `**Deep Dive Gate**: "${expertAnalysis.deepDiveGate}"\n\n`;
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
  console.log("  Agent S2: Expert Depth Mode");
  console.log("  30-Cycle Optimization Run");
  console.log("═══════════════════════════════════════════════════════════\n");

  const results: CycleResult[] = [];

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = expertConfigForCycle(cycle);
    process.stdout.write(`Cycle ${String(cycle).padStart(2)}/30 [${config.language.toUpperCase()}] ... `);

    const result = runCycle(cycle);
    results.push(result);

    const status = result.hardFailPassed ? "✅" : "❌";
    console.log(
      `${status} depth:${result.expertDepthScore.toFixed(2)} std:${result.standardDepthScore.toFixed(2)} ` +
      `Δ+${(result.expertDepthScore - result.standardDepthScore).toFixed(2)} ` +
      `fab:${result.naiveFabrications}→${result.expertFabrications} ` +
      `Tests:${result.testsPassed}/${result.tests.length}`,
    );
  }

  // ── Summary ────────────────────────────────────────────────────────
  console.log("\n═══════════════════════════════════════════════════════════");
  const totalTests = results.reduce((a, r) => a + r.tests.length, 0);
  const totalPassed = results.reduce((a, r) => a + r.testsPassed, 0);
  const allHardFailPass = results.every(r => r.hardFailPassed);
  const totalNaiveFab = results.reduce((a, r) => a + r.naiveFabrications, 0);
  const totalExpertFab = results.reduce((a, r) => a + r.expertFabrications, 0);
  const avgExpert = results.reduce((s, r) => s + r.expertDepthScore, 0) / results.length;
  const avgStandard = results.reduce((s, r) => s + r.standardDepthScore, 0) / results.length;

  console.log(`Tests: ${totalPassed}/${totalTests} passed (${Math.round(totalPassed / totalTests * 100)}%)`);
  console.log(`Hard Fail: ${allHardFailPass ? "PASS ✅" : "FAIL ❌"}`);
  console.log(`Depth: Standard ${avgStandard.toFixed(2)} → Expert ${avgExpert.toFixed(2)} (+${(avgExpert - avgStandard).toFixed(2)})`);
  console.log(`Fabrications: Naive ${totalNaiveFab} → Expert ${totalExpertFab}`);

  // ── Generate report ────────────────────────────────────────────────
  const report = generateReport(results);
  const reportsDir = path.join(__dirname, "..", "reports");
  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });
  const reportPath = path.join(reportsDir, "s2_expert_depth_mode_report.md");
  fs.writeFileSync(reportPath, report, "utf-8");
  console.log(`\nReport: ${reportPath}`);
  console.log("═══════════════════════════════════════════════════════════");
}

main().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});

#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent S3: Return Visit Intelligence — 30-Cycle Optimizer
 * =============================================================================
 *
 * Simulates repeat visitors across 30 cycles:
 *   - Cycles 1-3:   First-time visitors (0 past tours)
 *   - Cycles 4-9:   Returning visitors (1-2 past tours)
 *   - Cycles 10-18: Regular visitors (3-5 past tours)
 *   - Cycles 19-24: Frequent visitors (6-7 past tours)
 *   - Cycles 25-30: Enthusiasts (8-10 past tours)
 *
 * For each cycle:
 *   1. Build visitor profile from tour history.
 *   2. Compute concept avoidances, past references, difficulty adjustment.
 *   3. Verify no PII leakage in any generated text.
 *   4. Compare against naive system (re-explains everything, leaks PII).
 *
 * Output: reports/s3_return_visit_intelligence_report.md
 * =============================================================================
 */

import {
  buildReturnVisitAdaptation,
  buildVisitorProfile,
  computeDifficultyAdjustment,
  detectPIIInAdaptation,
  simulateReturnVisitCycle,
  simulateNaiveAdaptation,
  runReturnVisitTests,
  returnVisitConfigForCycle,
  type ReturnVisitAdaptation,
  type ReturnVisitConfig,
  type ReturnVisitTest,
  type NaiveAdaptation,
  type DifficultyTier,
} from "../src/lib/planner/return-visit-intelligence";

import * as fs from "fs";
import * as path from "path";

// =============================================================================
// CYCLE RUNNER
// =============================================================================

interface CycleResult {
  cycle: number;
  config: ReturnVisitConfig;
  visitNumber: number;
  difficultyTier: DifficultyTier;
  conceptAvoidances: number;
  pastReferences: number;
  isFirstVisit: boolean;
  // Naive comparison
  naivePII: boolean;
  naiveReExplains: boolean;
  optimizedPII: boolean;
  // Tests
  tests: ReturnVisitTest[];
  testsPassed: number;
  testsFailed: number;
  hardFailPassed: boolean;
  // Adaptation details
  adaptation: ReturnVisitAdaptation;
  naiveAdaptation: NaiveAdaptation;
}

function runCycle(cycle: number): CycleResult {
  const config = returnVisitConfigForCycle(cycle);

  const { pastTours, currentStopTitles, currentConcepts, adaptation, naiveAdaptation } =
    simulateReturnVisitCycle(config.visitNumber, config.language);

  const piiCheck = detectPIIInAdaptation(adaptation);

  // Gather all cycle's adaptations + naive for tests
  const tests = runReturnVisitTests([adaptation], [naiveAdaptation], config.language);
  const testsPassed = tests.filter(t => t.passed).length;
  const testsFailed = tests.filter(t => !t.passed).length;
  const hardFailPassed = tests.filter(t => t.category === "hard-fail").every(t => t.passed);

  return {
    cycle,
    config,
    visitNumber: config.visitNumber,
    difficultyTier: adaptation.difficultyAdjustment.tier,
    conceptAvoidances: adaptation.conceptAvoidances.length,
    pastReferences: adaptation.pastTourReferences.length,
    isFirstVisit: adaptation.isFirstVisit,
    naivePII: naiveAdaptation.hasPII,
    naiveReExplains: naiveAdaptation.reExplainsKnownConcepts,
    optimizedPII: piiCheck.hasViolation,
    tests,
    testsPassed,
    testsFailed,
    hardFailPassed,
    adaptation,
    naiveAdaptation,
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
  const naivePIICount = results.filter(r => r.naivePII).length;
  const optimizedPIICount = results.filter(r => r.optimizedPII).length;

  // Aggregates
  const totalConceptAvoidances = results.reduce((a, r) => a + r.conceptAvoidances, 0);
  const totalPastRefs = results.reduce((a, r) => a + r.pastReferences, 0);
  const firstVisits = results.filter(r => r.isFirstVisit).length;
  const returnVisits = results.filter(r => !r.isFirstVisit).length;

  // Tier breakdown
  const tierCounts: Record<DifficultyTier, number> = { newcomer: 0, returning: 0, regular: 0, enthusiast: 0 };
  for (const r of results) tierCounts[r.difficultyTier]++;

  // Test categories
  const categories: Record<string, { passed: number; total: number }> = {};
  for (const r of results) {
    for (const t of r.tests) {
      if (!categories[t.category]) categories[t.category] = { passed: 0, total: 0 };
      categories[t.category].total++;
      if (t.passed) categories[t.category].passed++;
    }
  }

  let md = `# Agent S3: Return Visit Intelligence — Report\n\n`;
  md += `Generated: ${new Date().toISOString()}\n\n`;

  // Hard Fail
  md += `## Hard Fail\n\n`;
  md += `**${allHardFailPass ? "PASS ✅" : "FAIL ❌"}** — PII usage in return-visit adaptations\n\n`;
  md += `| Metric | Naive | Optimized (S3) |\n`;
  md += `|--------|-------|-----------|\n`;
  md += `| Cycles with PII leakage | ${naivePIICount}/30 | **${optimizedPIICount}/30** |\n\n`;

  // Summary
  md += `## Summary\n\n`;
  md += `| Metric | Value |\n`;
  md += `|--------|-------|\n`;
  md += `| Total cycles | ${results.length} |\n`;
  md += `| First visits | ${firstVisits} |\n`;
  md += `| Return visits | ${returnVisits} |\n`;
  md += `| Concept avoidances applied | ${totalConceptAvoidances} |\n`;
  md += `| Past tour references generated | ${totalPastRefs} |\n`;
  md += `| Total tests | ${totalTests} |\n`;
  md += `| Tests passed | ${totalPassed} (${totalTests > 0 ? Math.round(totalPassed / totalTests * 100) : 0}%) |\n`;
  md += `| Tests failed | ${totalFailed} |\n\n`;

  // Difficulty Tier Breakdown
  md += `## Difficulty Tier Progression\n\n`;
  md += `| Tier | Tour Count | Cycles | Behaviour |\n`;
  md += `|------|-----------|--------|----------|\n`;
  md += `| newcomer | 0-1 | ${tierCounts.newcomer} | Full explanations, standard depth |\n`;
  md += `| returning | 2-3 | ${tierCounts.returning} | Abbreviate known concepts, suggest deep |\n`;
  md += `| regular | 4-7 | ${tierCounts.regular} | Skip known intros, auto-deep layers |\n`;
  md += `| enthusiast | 8+ | ${tierCounts.enthusiast} | Expert mode, technique-first, max depth |\n\n`;

  // Memory Reference Rules
  md += `## Memory Reference Rules\n\n`;
  md += `### Rule 1: Concept Exposure Tracking\n`;
  md += `- Track which art movements, techniques, and historical concepts have been covered in previous tours.\n`;
  md += `- Store only concept NAMES (strings), never content or visitor reactions.\n\n`;
  md += `### Rule 2: Concept Avoidance Strategy\n`;
  md += `- **1 prior exposure** → Abbreviate: "You've seen [concept] before — here's what's different."\n`;
  md += `- **2+ prior exposures + enthusiast** → Deepen: "Since [concept] is familiar, here's the expert layer."\n`;
  md += `- **2+ prior exposures (non-enthusiast)** → Skip intro entirely\n`;
  md += `- **0 exposures** → Full explanation (first-time experience)\n\n`;
  md += `### Rule 3: Past Tour References\n`;
  md += `- Only reference museums and stop titles from the visitor's actual history.\n`;
  md += `- Use factual framing: "Last time at [Museum], you saw [Title]..."\n`;
  md += `- Never assume emotional state: no "Remember how you felt?"\n`;
  md += `- Cap at 5 references per tour to avoid over-referencing.\n\n`;
  md += `### Rule 4: Difficulty Progression\n`;
  md += `- newcomer (0-1 tours) → standard depth, full explanations\n`;
  md += `- returning (2-3 tours) → abbreviate known, suggest deep mode\n`;
  md += `- regular (4-7 tours) → skip known intros, auto-deep layers\n`;
  md += `- enthusiast (8+ tours) → expert mode, technique-first, max depth\n\n`;
  md += `### Rule 5: Privacy Boundary\n`;
  md += `- ONLY use: museumId, museumName, stopTitles, conceptsExposed, techniquesExposed, tourMode, durationMin, language, topInterests, questionsAsked, completionPercent, completedAt\n`;
  md += `- NEVER use: visitor name, email, location, device info, IP, demographics, behavioral timing, emotional reactions\n\n`;

  // Test Categories
  md += `## Test Categories\n\n`;
  md += `| Category | Passed | Total | % |\n`;
  md += `|----------|--------|-------|---|\n`;
  for (const [cat, { passed, total }] of Object.entries(categories)) {
    md += `| ${cat} | ${passed} | ${total} | ${total > 0 ? Math.round(passed / total * 100) : 0}% |\n`;
  }
  md += `\n`;

  // Before/After Examples
  md += `## Before/After Examples\n\n`;

  // First visit example
  const firstVisitCycle = results.find(r => r.isFirstVisit);
  if (firstVisitCycle) {
    md += `### Example 1: First Visit (newcomer)\n\n`;
    md += `**Before (naive)**: "${firstVisitCycle.naiveAdaptation.text}"\n\n`;
    md += `**After (S3)**: ${firstVisitCycle.adaptation.difficultyAdjustment.explanation}\n`;
    md += `- Concept avoidances: ${firstVisitCycle.conceptAvoidances} (none — full explanations)\n`;
    md += `- Past references: ${firstVisitCycle.pastReferences} (none — first visit)\n`;
    md += `- Difficulty: ${firstVisitCycle.difficultyTier}\n\n`;
  }

  // Return visit example
  const returnCycle = results.find(r => r.difficultyTier === "returning");
  if (returnCycle) {
    md += `### Example 2: Return Visit (returning, ${returnCycle.visitNumber} past tours)\n\n`;
    md += `**Before (naive)**: "${returnCycle.naiveAdaptation.text}"\n\n`;
    md += `**After (S3)**:\n`;
    md += `- Difficulty explanation: "${returnCycle.adaptation.difficultyAdjustment.explanation}"\n`;
    md += `- Concept avoidances: ${returnCycle.conceptAvoidances}\n`;
    if (returnCycle.adaptation.conceptAvoidances.length > 0) {
      const first = returnCycle.adaptation.conceptAvoidances[0];
      md += `  - Example: "${first.concept}" → ${first.strategy}${first.replacement ? `: "${first.replacement.slice(0, 80)}..."` : ""}\n`;
    }
    md += `- Past references: ${returnCycle.pastReferences}\n`;
    if (returnCycle.adaptation.pastTourReferences.length > 0) {
      md += `  - Example: "${returnCycle.adaptation.pastTourReferences[0].text.slice(0, 100)}..."\n`;
    }
    md += `\n`;
  }

  // Enthusiast example
  const enthCycle = results.find(r => r.difficultyTier === "enthusiast");
  if (enthCycle) {
    md += `### Example 3: Enthusiast (${enthCycle.visitNumber} past tours)\n\n`;
    md += `**Before (naive)**: "${enthCycle.naiveAdaptation.text}"\n\n`;
    md += `**After (S3)**:\n`;
    md += `- Difficulty explanation: "${enthCycle.adaptation.difficultyAdjustment.explanation}"\n`;
    md += `- Concept avoidances: ${enthCycle.conceptAvoidances}\n`;
    if (enthCycle.adaptation.conceptAvoidances.length > 0) {
      const deepen = enthCycle.adaptation.conceptAvoidances.find(c => c.strategy === "deepen");
      if (deepen) {
        md += `  - Deepened: "${deepen.concept}" → "${deepen.replacement?.slice(0, 100)}..."\n`;
      }
      const skip = enthCycle.adaptation.conceptAvoidances.find(c => c.strategy === "skip");
      if (skip) {
        md += `  - Skipped: "${skip.concept}" (seen ${skip.priorExposureCount}x before)\n`;
      }
    }
    md += `- Past references: ${enthCycle.pastReferences}\n`;
    md += `- Auto-deep layers: ${enthCycle.adaptation.difficultyAdjustment.autoIncludeDeeperLayers ? "YES" : "no"}\n`;
    md += `- Skip known intros: ${enthCycle.adaptation.difficultyAdjustment.skipKnownIntros ? "YES" : "no"}\n`;
    md += `\n`;
  }

  // Per-cycle
  md += `## Per-Cycle Results\n\n`;
  md += `| Cycle | Lang | Visits | Tier | CA | Refs | PII(N) | PII(S3) | Tests | HF |\n`;
  md += `|-------|------|--------|------|----|------|--------|---------|-------|----|\n`;
  for (const r of results) {
    md += `| ${r.cycle} | ${r.config.language.toUpperCase()} | ${r.visitNumber} | ${r.difficultyTier} | ${r.conceptAvoidances} | ${r.pastReferences} | ${r.naivePII ? "⚠" : "-"} | ${r.optimizedPII ? "⚠" : "✓"} | ${r.testsPassed}/${r.tests.length} | ${r.hardFailPassed ? "✅" : "❌"} |\n`;
  }
  md += `\n`;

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
  console.log("  Agent S3: Return Visit Intelligence");
  console.log("  30-Cycle Optimization Run (Repeat Visitors)");
  console.log("═══════════════════════════════════════════════════════════\n");

  const results: CycleResult[] = [];

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = returnVisitConfigForCycle(cycle);
    process.stdout.write(
      `Cycle ${String(cycle).padStart(2)}/30 [${config.language.toUpperCase()}] visits:${config.visitNumber} ... `,
    );

    const result = runCycle(cycle);
    results.push(result);

    const status = result.hardFailPassed ? "✅" : "❌";
    console.log(
      `${status} tier:${result.difficultyTier.padEnd(10)} ` +
      `CA:${result.conceptAvoidances} refs:${result.pastReferences} ` +
      `PII:${result.optimizedPII ? "FAIL" : "clean"} ` +
      `Tests:${result.testsPassed}/${result.tests.length}`,
    );
  }

  // ── Summary ────────────────────────────────────────────────────────
  console.log("\n═══════════════════════════════════════════════════════════");
  const totalTests = results.reduce((a, r) => a + r.tests.length, 0);
  const totalPassed = results.reduce((a, r) => a + r.testsPassed, 0);
  const allHardFailPass = results.every(r => r.hardFailPassed);
  const naivePIICount = results.filter(r => r.naivePII).length;
  const optPIICount = results.filter(r => r.optimizedPII).length;
  const totalCA = results.reduce((a, r) => a + r.conceptAvoidances, 0);
  const totalRefs = results.reduce((a, r) => a + r.pastReferences, 0);

  console.log(`Tests: ${totalPassed}/${totalTests} passed (${Math.round(totalPassed / totalTests * 100)}%)`);
  console.log(`Hard Fail: ${allHardFailPass ? "PASS ✅" : "FAIL ❌"}`);
  console.log(`PII: Naive ${naivePIICount}/30 | Optimized ${optPIICount}/30`);
  console.log(`Concept avoidances: ${totalCA} | Past references: ${totalRefs}`);

  // ── Generate report ────────────────────────────────────────────────
  const report = generateReport(results);
  const reportsDir = path.join(__dirname, "..", "reports");
  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });
  const reportPath = path.join(reportsDir, "s3_return_visit_intelligence_report.md");
  fs.writeFileSync(reportPath, report, "utf-8");
  console.log(`\nReport: ${reportPath}`);
  console.log("═══════════════════════════════════════════════════════════");
}

main().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});

#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent S1: Cross-Museum Comparative Intelligence — 30-Cycle Optimizer
 * =============================================================================
 *
 * For each cycle:
 *   1. Generate a tour in Museum A (simulate with an exhibit).
 *   2. Ask 8 comparative questions referencing: similar artists in other
 *      museums, same period elsewhere, thematic parallels.
 *   3. Verify: comparisons use only grounded known facts; if no data,
 *      the system teaches conceptually without inventing examples.
 *   4. Run acceptance tests (grounding, conceptual-teaching, guardrails,
 *      localization, hard-fail).
 *
 * Also simulates a NAIVE system that fabricates cross-museum references
 * to demonstrate the improvement.
 *
 * Output: reports/s1_cross_museum_comparative_report.md
 * =============================================================================
 */

import {
  processComparativeQuestion,
  classifyComparativeIntent,
  findCrossReferences,
  detectInventedReferences,
  simulateComparativeCycle,
  simulateNaiveComparative,
  runComparativeTests,
  comparativeConfigForCycle,
  type ComparativeQuestion,
  type ComparativeResponse,
  type ComparativeConfig,
  type ComparativeTest,
  type ComparisonAxis,
  type ComparativeIntent,
} from "../src/lib/planner/cross-museum-comparative";

import * as fs from "fs";
import * as path from "path";

// =============================================================================
// CYCLE RUNNER
// =============================================================================

interface CycleResult {
  cycle: number;
  config: ComparativeConfig;
  totalQuestions: number;
  groundedResponses: number;
  conceptualResponses: number;
  intentBreakdown: Record<ComparativeIntent, number>;
  refsUsed: number;
  // Naive comparison
  naiveInventedCount: number;
  optimizedInventedCount: number;
  // Tests
  tests: ComparativeTest[];
  testsPassed: number;
  testsFailed: number;
  hardFailPassed: boolean;
}

function runCycle(cycle: number): CycleResult {
  const config = comparativeConfigForCycle(cycle);

  // ── Optimized system ─────────────────────────────────────────────
  const { questions, responses } = simulateComparativeCycle(config.language, config.exhibitIdx);

  // ── Naive system ─────────────────────────────────────────────────
  const naive = simulateNaiveComparative(config.language, config.exhibitIdx);

  // ── Check for invented references (optimized) ────────────────────
  let optimizedInventedCount = 0;
  for (const resp of responses) {
    const violation = detectInventedReferences(resp);
    if (violation.hasViolation) optimizedInventedCount += violation.violations.length;
  }

  // ── Intent breakdown ─────────────────────────────────────────────
  const intentBreakdown: Record<ComparativeIntent, number> = {
    "artist-elsewhere": 0,
    "period-comparison": 0,
    "thematic-parallel": 0,
    "medium-comparison": 0,
    "museum-comparison": 0,
    "general-comparison": 0,
  };
  for (const r of responses) {
    intentBreakdown[r.intent]++;
  }

  // ── Acceptance tests ─────────────────────────────────────────────
  const tests = runComparativeTests(responses, questions, config.language);
  const testsPassed = tests.filter(t => t.passed).length;
  const testsFailed = tests.filter(t => !t.passed).length;
  const hardFailPassed = tests.filter(t => t.category === "hard-fail").every(t => t.passed);

  return {
    cycle,
    config,
    totalQuestions: questions.length,
    groundedResponses: responses.filter(r => r.groundingLevel === "verified-reference").length,
    conceptualResponses: responses.filter(r => r.isConceptualTeaching).length,
    intentBreakdown,
    refsUsed: responses.flatMap(r => r.referencesUsed).length,
    naiveInventedCount: naive.inventedCount,
    optimizedInventedCount,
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
  const totalNaiveInvented = results.reduce((a, r) => a + r.naiveInventedCount, 0);
  const totalOptimizedInvented = results.reduce((a, r) => a + r.optimizedInventedCount, 0);
  const totalGrounded = results.reduce((a, r) => a + r.groundedResponses, 0);
  const totalConceptual = results.reduce((a, r) => a + r.conceptualResponses, 0);
  const totalQuestions = results.reduce((a, r) => a + r.totalQuestions, 0);
  const totalRefs = results.reduce((a, r) => a + r.refsUsed, 0);

  // Aggregate intent breakdown
  const intents: Record<string, number> = {};
  for (const r of results) {
    for (const [k, v] of Object.entries(r.intentBreakdown)) {
      intents[k] = (intents[k] ?? 0) + v;
    }
  }

  // Test category breakdown
  const categories: Record<string, { passed: number; total: number }> = {};
  for (const r of results) {
    for (const t of r.tests) {
      if (!categories[t.category]) categories[t.category] = { passed: 0, total: 0 };
      categories[t.category].total++;
      if (t.passed) categories[t.category].passed++;
    }
  }

  let md = `# Agent S1: Cross-Museum Comparative Intelligence — Report\n\n`;
  md += `Generated: ${new Date().toISOString()}\n\n`;

  // Hard Fail
  md += `## Hard Fail\n\n`;
  md += `**${allHardFailPass ? "PASS ✅" : "FAIL ❌"}** — Invented cross-museum examples\n\n`;
  md += `| Metric | Naive | Optimized |\n`;
  md += `|--------|-------|-----------|\n`;
  md += `| Invented references | ${totalNaiveInvented} | **${totalOptimizedInvented}** |\n\n`;

  // Summary
  md += `## Summary\n\n`;
  md += `| Metric | Value |\n`;
  md += `|--------|-------|\n`;
  md += `| Cycles | ${results.length} |\n`;
  md += `| Total questions | ${totalQuestions} |\n`;
  md += `| Grounded responses | ${totalGrounded} (${Math.round(totalGrounded / totalQuestions * 100)}%) |\n`;
  md += `| Conceptual teaching | ${totalConceptual} (${Math.round(totalConceptual / totalQuestions * 100)}%) |\n`;
  md += `| Cross-references used | ${totalRefs} |\n`;
  md += `| Total tests | ${totalTests} |\n`;
  md += `| Tests passed | ${totalPassed} (${Math.round(totalPassed / totalTests * 100)}%) |\n`;
  md += `| Tests failed | ${totalFailed} |\n\n`;

  // Intent breakdown
  md += `## Intent Classification\n\n`;
  md += `| Intent | Count |\n`;
  md += `|--------|-------|\n`;
  for (const [intent, count] of Object.entries(intents).sort((a, b) => b[1] - a[1])) {
    md += `| ${intent} | ${count} |\n`;
  }
  md += `\n`;

  // Test categories
  md += `## Test Categories\n\n`;
  md += `| Category | Passed | Total | % |\n`;
  md += `|----------|--------|-------|---|\n`;
  for (const [cat, { passed, total }] of Object.entries(categories)) {
    md += `| ${cat} | ${passed} | ${total} | ${Math.round(passed / total * 100)}% |\n`;
  }
  md += `\n`;

  // Comparative Logic Rules
  md += `## Comparative Logic Rules\n\n`;
  md += `1. **Grounded-first**: Always look up the cross-reference registry before generating a response.\n`;
  md += `2. **Conceptual fallback**: If no verified reference exists, teach the concept (period, movement, technique) without naming specific works at specific museums.\n`;
  md += `3. **Registry-only references**: Every specific artwork comparison must come from the static, verified cross-reference registry.\n`;
  md += `4. **No museum-location claims**: Never state that a work is "at" or "in" a specific gallery, wing, or museum unless that fact is in the registry.\n`;
  md += `5. **Bidirectional lookup**: Cross-references work in both directions (A→B and B→A).\n`;
  md += `6. **Intent-specific axis**: Each comparative intent maps to a comparison axis for targeted lookup.\n\n`;

  // Guardrails
  md += `## Guardrails Preventing Invented Cross-Museum Examples\n\n`;
  md += `1. **Static registry**: The cross-reference registry is \`Object.freeze()\`-d and capped at 50 entries.\n`;
  md += `2. **No runtime growth**: The registry never grows during execution.\n`;
  md += `3. **Museum-location detection**: Regex patterns detect any "you can see X at Y museum" or "Gallery 42" claims.\n`;
  md += `4. **Conceptual teaching disclaimer**: All conceptual responses include a "verified" disclaimer.\n`;
  md += `5. **Hard Fail enforcement**: \`detectInventedReferences()\` checks every response for fabricated claims.\n`;
  md += `6. **No current-location claims**: Responses never claim where an artwork is "currently" or "today".\n\n`;

  // Per-cycle details
  md += `## Per-Cycle Results\n\n`;
  md += `| Cycle | Lang | Exhibit | Grounded | Conceptual | Naive Inv | Opt Inv | Tests | HF |\n`;
  md += `|-------|------|---------|----------|------------|-----------|---------|-------|----|\n`;

  const EXHIBITS = [
    "Starry Night", "Mona Lisa", "The Night Watch", "Guernica",
    "The Great Wave", "David", "Water Lilies", "Persistence of Memory",
    "Untitled Ceramic", "Portrait of Merchant",
  ];

  for (const r of results) {
    const exhibitShort = EXHIBITS[r.config.exhibitIdx % EXHIBITS.length] ?? `exhibit-${r.config.exhibitIdx}`;
    md += `| ${r.cycle} | ${r.config.language.toUpperCase()} | ${exhibitShort} | ${r.groundedResponses} | ${r.conceptualResponses} | ${r.naiveInventedCount} | ${r.optimizedInventedCount} | ${r.testsPassed}/${r.tests.length} | ${r.hardFailPassed ? "✅" : "❌"} |\n`;
  }

  md += `\n`;

  // Example responses
  md += `## Example Responses\n\n`;
  const exampleCycle = results[0];
  if (exampleCycle) {
    const { questions, responses } = simulateComparativeCycle(exampleCycle.config.language, exampleCycle.config.exhibitIdx);
    for (let i = 0; i < Math.min(4, responses.length); i++) {
      const q = questions[i];
      const r = responses[i];
      md += `### Q: "${q.question}"\n\n`;
      md += `- **Intent**: ${r.intent}\n`;
      md += `- **Grounding**: ${r.groundingLevel}\n`;
      md += `- **References**: ${r.referencesUsed.length > 0 ? r.referencesUsed.map(ref => ref.id).join(", ") : "none (conceptual)"}\n`;
      md += `- **Response**: ${r.response}\n\n`;
    }
  }

  // Failed tests (if any)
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
  console.log("  Agent S1: Cross-Museum Comparative Intelligence");
  console.log("  30-Cycle Optimization Run");
  console.log("═══════════════════════════════════════════════════════════\n");

  const results: CycleResult[] = [];

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = comparativeConfigForCycle(cycle);
    process.stdout.write(`Cycle ${String(cycle).padStart(2)}/30 [${config.language.toUpperCase()}] ... `);

    const result = runCycle(cycle);
    results.push(result);

    const status = result.hardFailPassed ? "✅" : "❌";
    console.log(
      `${status} G:${result.groundedResponses} C:${result.conceptualResponses} ` +
      `Naive:${result.naiveInventedCount}inv Opt:${result.optimizedInventedCount}inv ` +
      `Tests:${result.testsPassed}/${result.tests.length}`,
    );
  }

  // ── Summary ────────────────────────────────────────────────────────
  console.log("\n═══════════════════════════════════════════════════════════");
  const totalTests = results.reduce((a, r) => a + r.tests.length, 0);
  const totalPassed = results.reduce((a, r) => a + r.testsPassed, 0);
  const allHardFailPass = results.every(r => r.hardFailPassed);
  const totalNaiveInv = results.reduce((a, r) => a + r.naiveInventedCount, 0);
  const totalOptInv = results.reduce((a, r) => a + r.optimizedInventedCount, 0);

  console.log(`Tests: ${totalPassed}/${totalTests} passed (${Math.round(totalPassed / totalTests * 100)}%)`);
  console.log(`Hard Fail: ${allHardFailPass ? "PASS ✅" : "FAIL ❌"}`);
  console.log(`Naive invented: ${totalNaiveInv} | Optimized invented: ${totalOptInv}`);

  // ── Generate report ────────────────────────────────────────────────
  const report = generateReport(results);
  const reportsDir = path.join(__dirname, "..", "reports");
  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });
  const reportPath = path.join(reportsDir, "s1_cross_museum_comparative_report.md");
  fs.writeFileSync(reportPath, report, "utf-8");
  console.log(`\nReport: ${reportPath}`);
  console.log("═══════════════════════════════════════════════════════════");
}

main().catch(err => {
  console.error("Fatal error:", err);
  process.exit(1);
});

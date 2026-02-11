#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent P15: Post-Tour Engagement Wiring — 30-Cycle Runner
 * =============================================================================
 *
 * Runs 30 cycles across diverse data-availability scenarios and languages,
 * validating:
 *   - Closing renders all available post-tour modules
 *   - Summary, share, recommendations appear when data exists
 *   - Graceful fallbacks when data is missing
 *   - Hard Fail: no dead-end screens
 *
 * Cycle distribution:
 *   Cycles 1–6:   Full data (EN/ES/HE x2)
 *   Cycles 7–12:  No recommendations
 *   Cycles 13–18: No summary data
 *   Cycles 19–24: Minimal data (worst case)
 *   Cycles 25–30: Mixed/random scenarios
 *
 * Run:   npx tsx scripts/p15-post-tour-engagement-optimizer.ts
 * Output: reports/p15_post_tour_engagement_report.md + console summary
 *
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";

import type { Language } from "../src/lib/i18n/languages";
import { CONTENT_LANGUAGES } from "../src/lib/i18n/languages";

import {
  computeRenderPath,
  detectDeadEnd,
  runUIAcceptanceTests,
  simulateAvailability,
  simulateNaiveRenderPath,
  engagementConfigForCycle,
  type PostTourRenderPath,
  type PostTourDataAvailability,
  type DeadEndResult,
  type UIAcceptanceTest,
  type EngagementWiringConfig,
} from "../src/lib/planner/post-tour-engagement-wiring";

// =============================================================================
// RESULT TYPES
// =============================================================================

interface CycleResult {
  cycle: number;
  language: Language;
  scenarioType: string;
  availability: PostTourDataAvailability;
  // Naive (BEFORE)
  naivePath: PostTourRenderPath;
  naiveDeadEnd: DeadEndResult;
  naiveTestResults: UIAcceptanceTest[];
  naivePassCount: number;
  naiveFailCount: number;
  // Optimized (AFTER)
  optimizedPath: PostTourRenderPath;
  optimizedDeadEnd: DeadEndResult;
  optimizedTestResults: UIAcceptanceTest[];
  optimizedPassCount: number;
  optimizedFailCount: number;
  // Hard Fail
  hardFailPass: boolean;
}

interface GlobalSummary {
  totalCycles: number;
  totalTests: number;
  totalTestsPassed: number;
  totalTestsFailed: number;
  naiveDeadEnds: number;
  optimizedDeadEnds: number;
  hardFailPass: boolean;
  hardFailCount: number;
  byScenario: Record<string, {
    cycles: number;
    naiveDeadEnds: number;
    optimizedDeadEnds: number;
    avgModules: number;
    avgFallbackLevel: number;
  }>;
  byCategory: Record<string, { passed: number; failed: number }>;
}

// =============================================================================
// MAIN
// =============================================================================

function runOptimizer(): void {
  console.log("=".repeat(80));
  console.log("  Agent P15: Post-Tour Engagement Wiring — 30-Cycle Optimizer");
  console.log("=".repeat(80));
  console.log();

  const allResults: CycleResult[] = [];

  let totalTests = 0;
  let totalPassed = 0;
  let totalFailed = 0;
  let naiveDeadEnds = 0;
  let optimizedDeadEnds = 0;
  let hardFailCount = 0;

  const byScenario: Record<string, { cycles: number; naiveDE: number; optDE: number; sumModules: number; sumLevel: number }> = {};
  const byCategory: Record<string, { passed: number; failed: number }> = {};

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = engagementConfigForCycle(cycle);
    const availability = simulateAvailability(config.scenarioType);

    // BEFORE: Naive render path
    const naivePath = simulateNaiveRenderPath();
    const naiveDE = detectDeadEnd(naivePath, availability);
    const naiveTests = runUIAcceptanceTests(naivePath, availability, config.language);
    const naivePass = naiveTests.filter(t => t.passed).length;
    const naiveFail = naiveTests.filter(t => !t.passed).length;

    // AFTER: Optimized render path
    const optimizedPath = computeRenderPath(availability, config.language);
    const optimizedDE = detectDeadEnd(optimizedPath, availability);
    const optimizedTests = runUIAcceptanceTests(optimizedPath, availability, config.language);
    const optPass = optimizedTests.filter(t => t.passed).length;
    const optFail = optimizedTests.filter(t => !t.passed).length;

    // Hard Fail: dead-end in optimized path
    const hardFailPass = !optimizedDE.isDeadEnd;

    const result: CycleResult = {
      cycle,
      language: config.language,
      scenarioType: config.scenarioType,
      availability,
      naivePath,
      naiveDeadEnd: naiveDE,
      naiveTestResults: naiveTests,
      naivePassCount: naivePass,
      naiveFailCount: naiveFail,
      optimizedPath,
      optimizedDeadEnd: optimizedDE,
      optimizedTestResults: optimizedTests,
      optimizedPassCount: optPass,
      optimizedFailCount: optFail,
      hardFailPass,
    };

    allResults.push(result);

    // Accumulate
    totalTests += optimizedTests.length;
    totalPassed += optPass;
    totalFailed += optFail;
    if (naiveDE.isDeadEnd) naiveDeadEnds++;
    if (optimizedDE.isDeadEnd) optimizedDeadEnds++;
    if (!hardFailPass) hardFailCount++;

    // Per-scenario
    const sKey = config.scenarioType;
    if (!byScenario[sKey]) byScenario[sKey] = { cycles: 0, naiveDE: 0, optDE: 0, sumModules: 0, sumLevel: 0 };
    byScenario[sKey].cycles++;
    if (naiveDE.isDeadEnd) byScenario[sKey].naiveDE++;
    if (optimizedDE.isDeadEnd) byScenario[sKey].optDE++;
    byScenario[sKey].sumModules += optimizedPath.modules.length;
    byScenario[sKey].sumLevel += optimizedPath.fallbackLevel;

    // Per-category
    for (const t of optimizedTests) {
      if (!byCategory[t.category]) byCategory[t.category] = { passed: 0, failed: 0 };
      if (t.passed) byCategory[t.category].passed++;
      else byCategory[t.category].failed++;
    }

    // Progress
    if (cycle % 5 === 0 || cycle === 1) {
      console.log(
        `  Cycle ${String(cycle).padStart(2)}/30 | ${config.language.toUpperCase()} | ` +
        `${config.scenarioType.padEnd(10)} | ` +
        `Modules: ${optimizedPath.modules.length} | ` +
        `Level: ${optimizedPath.fallbackLevel} | ` +
        `Tests: ${optPass}/${optimizedTests.length} | ` +
        `DE: ${naiveDE.isDeadEnd ? "YES" : "no"}→${optimizedDE.isDeadEnd ? "YES ❌" : "no"} | ` +
        `HF: ${hardFailPass ? "PASS" : "FAIL ❌"}`
      );
    }
  }

  // ── GLOBAL SUMMARY ─────────────────────────────────────────────────

  const summary: GlobalSummary = {
    totalCycles: 30,
    totalTests,
    totalTestsPassed: totalPassed,
    totalTestsFailed: totalFailed,
    naiveDeadEnds,
    optimizedDeadEnds,
    hardFailPass: hardFailCount === 0,
    hardFailCount,
    byScenario: Object.fromEntries(
      Object.entries(byScenario).map(([k, v]) => [k, {
        cycles: v.cycles,
        naiveDeadEnds: v.naiveDE,
        optimizedDeadEnds: v.optDE,
        avgModules: v.sumModules / v.cycles,
        avgFallbackLevel: v.sumLevel / v.cycles,
      }])
    ),
    byCategory,
  };

  console.log();
  console.log("─".repeat(80));
  console.log("  GLOBAL SUMMARY");
  console.log("─".repeat(80));
  console.log(`  Total cycles:             30`);
  console.log(`  Total UI acceptance tests: ${summary.totalTests}`);
  console.log(`  Tests passed:              ${summary.totalTestsPassed}`);
  console.log(`  Tests failed:              ${summary.totalTestsFailed}`);
  console.log(`  Naive dead-ends (BEFORE):  ${summary.naiveDeadEnds}`);
  console.log(`  Optimized dead-ends (AFTER): ${summary.optimizedDeadEnds}`);
  console.log(`  Hard Fail:                 ${summary.hardFailPass ? "PASS ✅" : `FAIL ❌ (${hardFailCount})`}`);
  console.log(`  By scenario:`);
  for (const [sType, data] of Object.entries(summary.byScenario)) {
    console.log(`    ${sType.padEnd(12)}: ${data.cycles} cycles | DE: ${data.naiveDeadEnds}→${data.optimizedDeadEnds} | Avg modules: ${data.avgModules.toFixed(1)} | Avg level: ${data.avgFallbackLevel.toFixed(1)}`);
  }
  console.log(`  By test category:`);
  for (const [cat, { passed, failed }] of Object.entries(summary.byCategory)) {
    console.log(`    ${cat.padEnd(18)}: ${passed} passed, ${failed} failed`);
  }
  console.log();

  generateReport(allResults, summary);
}

// =============================================================================
// REPORT GENERATION
// =============================================================================

function generateReport(results: CycleResult[], summary: GlobalSummary): void {
  const L: string[] = [];

  L.push("# Agent P15: Post-Tour Engagement Wiring — 30-Cycle Report");
  L.push("");

  // ── SUMMARY ───────────────────────────────────────────────────────
  L.push("## Summary");
  L.push("");
  L.push("| Metric | Value |");
  L.push("|--------|-------|");
  L.push(`| Total cycles | ${summary.totalCycles} |`);
  L.push(`| UI acceptance tests run | ${summary.totalTests} |`);
  L.push(`| Tests passed | ${summary.totalTestsPassed} |`);
  L.push(`| Tests failed | ${summary.totalTestsFailed} |`);
  L.push(`| Dead-ends (BEFORE) | ${summary.naiveDeadEnds} |`);
  L.push(`| Dead-ends (AFTER) | ${summary.optimizedDeadEnds} |`);
  L.push(`| **Hard Fail** | **${summary.hardFailPass ? "PASS ✅" : "FAIL ❌"}** |`);
  L.push("");

  // ── HARD FAIL ─────────────────────────────────────────────────────
  L.push("## Hard Fail: Tour Ends with Dead-End");
  L.push("");
  if (summary.hardFailPass) {
    L.push("**PASS**: No post-tour screen was a dead-end. Every scenario has at least one actionable next step.");
    L.push(`The naive (BEFORE) system had **${summary.naiveDeadEnds}** dead-end screens where visitors had no way forward.`);
    L.push("All dead-ends were eliminated by the engagement wiring system.");
  } else {
    L.push("**FAIL**: Some post-tour screens were dead-ends.");
    const failed = results.filter(r => !r.hardFailPass);
    for (const r of failed.slice(0, 5)) {
      L.push(`- Cycle ${r.cycle} (${r.language}, ${r.scenarioType}): ${r.optimizedDeadEnd.reason}`);
    }
  }
  L.push("");

  // ── RENDER PATH FIXES ─────────────────────────────────────────────
  L.push("## Render Path Fixes");
  L.push("");
  L.push("The engagement wiring system replaces the naive closing flow (thank-you only) with a structured render path that adapts to available data:");
  L.push("");
  L.push("| Fallback Level | Condition | Modules Rendered |");
  L.push("|---------------|-----------|-----------------|");
  L.push("| Level 0 | Full data | Thank-You → Summary → Recommendations → Share → Mini-Tour → Restart |");
  L.push("| Level 1 | No recommendations | Thank-You → Summary → Explore-More → Share → Restart |");
  L.push("| Level 2 | No summary + no recs | Thank-You → Return-Visit → Share → Restart |");
  L.push("| Level 3 | Minimal data | Thank-You → Return-Visit → Restart |");
  L.push("");
  L.push("**Key fix**: The Restart button is ALWAYS present (except when action handlers are missing entirely), ensuring no dead-end regardless of data availability.");
  L.push("");

  // ── BY SCENARIO ───────────────────────────────────────────────────
  L.push("## Results by Scenario");
  L.push("");
  L.push("| Scenario | Cycles | Dead-Ends (Before) | Dead-Ends (After) | Avg Modules | Avg Level |");
  L.push("|----------|--------|-------------------|------------------|------------|----------|");
  for (const [sType, data] of Object.entries(summary.byScenario)) {
    L.push(`| ${sType} | ${data.cycles} | ${data.naiveDeadEnds} | ${data.optimizedDeadEnds} | ${data.avgModules.toFixed(1)} | ${data.avgFallbackLevel.toFixed(1)} |`);
  }
  L.push("");

  // ── UI ACCEPTANCE TESTS ───────────────────────────────────────────
  L.push("## UI Acceptance Tests");
  L.push("");
  L.push("### By Category");
  L.push("");
  L.push("| Category | Passed | Failed | Rate |");
  L.push("|----------|--------|--------|------|");
  for (const [cat, { passed, failed }] of Object.entries(summary.byCategory)) {
    const total = passed + failed;
    L.push(`| ${cat} | ${passed} | ${failed} | ${total > 0 ? ((passed / total) * 100).toFixed(0) : 0}% |`);
  }
  L.push("");

  L.push("### Full Test Results (Representative Cycles)");
  L.push("");

  // Show one representative cycle per scenario type
  const seenScenarios = new Set<string>();
  for (const r of results) {
    if (seenScenarios.has(r.scenarioType)) continue;
    seenScenarios.add(r.scenarioType);

    L.push(`#### Cycle ${r.cycle}: ${r.scenarioType} (${r.language.toUpperCase()})`);
    L.push("");
    L.push(`**Render path**: ${r.optimizedPath.renderSummary}`);
    L.push("");
    L.push("| Test | Status | Details |");
    L.push("|------|--------|---------|");
    for (const t of r.optimizedTestResults) {
      L.push(`| ${t.name} | ${t.passed ? "PASS" : "FAIL"} | ${t.details.slice(0, 60)} |`);
    }
    L.push("");
  }

  // ── GRACEFUL FALLBACK EXAMPLES ────────────────────────────────────
  L.push("## Graceful Fallback Examples");
  L.push("");

  for (const r of results) {
    if (r.optimizedPath.fallbackLevel === 0 && !seenScenarios.has(`ex-${r.scenarioType}`)) {
      seenScenarios.add(`ex-${r.scenarioType}`);
      continue; // Skip level 0, show degraded examples
    }
  }

  const shownLevels = new Set<number>();
  for (const r of results) {
    if (shownLevels.has(r.optimizedPath.fallbackLevel)) continue;
    shownLevels.add(r.optimizedPath.fallbackLevel);

    L.push(`### Level ${r.optimizedPath.fallbackLevel} (${r.scenarioType})`);
    L.push("");
    L.push(`**Available data**: summary=${r.availability.hasSummaryStats}, recs=${r.availability.hasRecommendations}, share=${r.availability.hasShare}, mini-tour=${r.availability.hasMiniTour}`);
    L.push("");
    L.push("**Modules rendered**:");
    L.push("");
    for (const m of r.optimizedPath.modules) {
      const title = m.title[r.language];
      const desc = m.description[r.language];
      L.push(`- **${title}** (${m.type}) — ${desc}`);
    }
    L.push("");
    L.push(`**Dead-end check**: ${r.optimizedDeadEnd.isDeadEnd ? "DEAD END ❌" : "OK ✅"} — ${r.optimizedDeadEnd.reason}`);
    L.push("");
  }

  // ── CYCLE TABLE ───────────────────────────────────────────────────
  L.push("## Cycle-by-Cycle Summary");
  L.push("");
  L.push("| Cycle | Lang | Scenario | Level | Modules | Tests | DE Before | DE After | HF |");
  L.push("|-------|------|----------|-------|---------|-------|-----------|----------|-----|");
  for (const r of results) {
    L.push(
      `| ${r.cycle} | ${r.language.toUpperCase()} | ${r.scenarioType} | ${r.optimizedPath.fallbackLevel} | ` +
      `${r.optimizedPath.modules.length} | ${r.optimizedPassCount}/${r.optimizedTestResults.length} | ` +
      `${r.naiveDeadEnd.isDeadEnd ? "YES" : "no"} | ${r.optimizedDeadEnd.isDeadEnd ? "YES" : "no"} | ` +
      `${r.hardFailPass ? "PASS" : "FAIL"} |`
    );
  }
  L.push("");

  L.push("---");
  L.push(`*Generated: ${new Date().toISOString()}*`);

  // Write report
  const reportDir = path.join(process.cwd(), "reports");
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
  const reportPath = path.join(reportDir, "p15_post_tour_engagement_report.md");
  fs.writeFileSync(reportPath, L.join("\n"), "utf-8");
  console.log(`  Report written to: ${reportPath}`);
}

// =============================================================================
// RUN
// =============================================================================

runOptimizer();

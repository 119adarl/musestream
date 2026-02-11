#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent P17: Error States & Recovery UX — 30-Cycle Runner
 * =============================================================================
 *
 * Runs 30 cycles with simulated server failures across all error locations
 * (start page, visit page, generic) and validates that:
 *
 *   - Every error renders visible, localized, actionable content
 *   - Retry and explanation are always present
 *   - No jargon or user-blaming language
 *   - Hard Fail: no empty UI on error
 *
 * Cycle distribution:
 *   Cycles 1–12:  Start page errors (museum-list, search, preflight, build)
 *   Cycles 13–20: Visit page errors (load, generation, audio, qa)
 *   Cycles 21–26: Generic errors (network, 404, rate-limit, unknown)
 *   Cycles 27–30: Edge cases (Hebrew localization, double-failure, etc.)
 *
 * Run:   npx tsx scripts/p17-error-states-optimizer.ts
 * Output: reports/p17_error_states_report.md
 *
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";

import type { Language } from "../src/lib/i18n/languages";

import {
  buildErrorComponent,
  detectEmptyUIViolation,
  runErrorAcceptanceTests,
  simulateNaiveError,
  errorConfigForCycle,
  type ErrorComponentSpec,
  type EmptyUIViolation,
  type ErrorAcceptanceTest,
  type ErrorRecoveryConfig,
  type ErrorLocation,
  type FailureType,
} from "../src/lib/planner/error-states-recovery";

// =============================================================================
// RESULT TYPES
// =============================================================================

interface CycleResult {
  cycle: number;
  language: Language;
  location: ErrorLocation;
  failureType: FailureType;
  // Naive (BEFORE)
  naiveSpec: ErrorComponentSpec;
  naiveViolation: EmptyUIViolation;
  naiveTests: ErrorAcceptanceTest[];
  naivePassCount: number;
  naiveFailCount: number;
  naiveHardFail: boolean;
  // Optimized (AFTER)
  optimizedSpec: ErrorComponentSpec;
  optimizedViolation: EmptyUIViolation;
  optimizedTests: ErrorAcceptanceTest[];
  optimizedPassCount: number;
  optimizedFailCount: number;
  hardFailPass: boolean;
}

interface GlobalSummary {
  totalCycles: number;
  totalTests: number;
  totalTestsPassed: number;
  totalTestsFailed: number;
  naiveEmptyUICount: number;
  optimizedEmptyUICount: number;
  hardFailPass: boolean;
  byLocation: Record<string, { cycles: number; naiveHF: number; optHF: number; testPass: number; testFail: number }>;
  byCategory: Record<string, { passed: number; failed: number }>;
}

// =============================================================================
// MAIN
// =============================================================================

function runOptimizer(): void {
  console.log("=".repeat(80));
  console.log("  Agent P17: Error States & Recovery UX — 30-Cycle Optimizer");
  console.log("=".repeat(80));
  console.log();

  const allResults: CycleResult[] = [];

  let totalTests = 0;
  let totalPassed = 0;
  let totalFailed = 0;
  let naiveEmptyUICount = 0;
  let optimizedEmptyUICount = 0;

  const byLocation: Record<string, { cycles: number; naiveHF: number; optHF: number; testPass: number; testFail: number }> = {};
  const byCategory: Record<string, { passed: number; failed: number }> = {};

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = errorConfigForCycle(cycle);
    const { language, location, failureType } = config;

    // ── BEFORE: Naive error handling ───────────────────────────────
    const naiveSpec = simulateNaiveError(location, failureType, language);
    const naiveViolation = detectEmptyUIViolation([naiveSpec]);
    const naiveTests = runErrorAcceptanceTests(naiveSpec, language);
    const naivePass = naiveTests.filter(t => t.passed).length;
    const naiveFail = naiveTests.filter(t => !t.passed).length;
    const naiveHF = naiveViolation.hasViolation;
    if (naiveHF) naiveEmptyUICount++;

    // ── AFTER: Optimized error handling ────────────────────────────
    const optimizedSpec = buildErrorComponent(location, failureType, language);
    const optimizedViolation = detectEmptyUIViolation([optimizedSpec]);
    const optimizedTests = runErrorAcceptanceTests(optimizedSpec, language);
    const optPass = optimizedTests.filter(t => t.passed).length;
    const optFail = optimizedTests.filter(t => !t.passed).length;
    const hardFailPass = !optimizedViolation.hasViolation;
    if (!hardFailPass) optimizedEmptyUICount++;

    const result: CycleResult = {
      cycle, language, location, failureType,
      naiveSpec, naiveViolation, naiveTests, naivePassCount: naivePass, naiveFailCount: naiveFail, naiveHardFail: naiveHF,
      optimizedSpec, optimizedViolation, optimizedTests,
      optimizedPassCount: optPass, optimizedFailCount: optFail, hardFailPass,
    };
    allResults.push(result);

    totalTests += optimizedTests.length;
    totalPassed += optPass;
    totalFailed += optFail;

    // Per-location
    const lKey = location.replace("start-", "S:").replace("visit-", "V:").replace("generic-", "G:");
    if (!byLocation[location]) byLocation[location] = { cycles: 0, naiveHF: 0, optHF: 0, testPass: 0, testFail: 0 };
    byLocation[location].cycles++;
    if (naiveHF) byLocation[location].naiveHF++;
    if (!hardFailPass) byLocation[location].optHF++;
    byLocation[location].testPass += optPass;
    byLocation[location].testFail += optFail;

    // Per-category
    for (const t of optimizedTests) {
      if (!byCategory[t.category]) byCategory[t.category] = { passed: 0, failed: 0 };
      if (t.passed) byCategory[t.category].passed++;
      else byCategory[t.category].failed++;
    }

    // Progress
    if (cycle % 5 === 0 || cycle === 1) {
      console.log(
        `  Cycle ${String(cycle).padStart(2)}/30 | ${language.toUpperCase()} | ` +
        `${location.padEnd(22)} | ${failureType.padEnd(20)} | ` +
        `Tests: ${optPass}/${optimizedTests.length} | ` +
        `Naive HF: ${naiveHF ? "FAIL" : "ok"} | ` +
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
    naiveEmptyUICount,
    optimizedEmptyUICount,
    hardFailPass: optimizedEmptyUICount === 0,
    byLocation,
    byCategory,
  };

  console.log();
  console.log("─".repeat(80));
  console.log("  GLOBAL SUMMARY");
  console.log("─".repeat(80));
  console.log(`  Total cycles:                30`);
  console.log(`  Total acceptance tests:       ${summary.totalTests}`);
  console.log(`  Tests passed:                 ${summary.totalTestsPassed}`);
  console.log(`  Tests failed:                 ${summary.totalTestsFailed}`);
  console.log(`  Naive empty-UI (BEFORE):      ${summary.naiveEmptyUICount}`);
  console.log(`  Optimized empty-UI (AFTER):   ${summary.optimizedEmptyUICount}`);
  console.log(`  Hard Fail:                    ${summary.hardFailPass ? "PASS ✅" : `FAIL ❌ (${summary.optimizedEmptyUICount})`}`);
  console.log(`  By location:`);
  for (const [loc, data] of Object.entries(summary.byLocation)) {
    console.log(`    ${loc.padEnd(24)}: ${data.cycles} cycles | Naive HF: ${data.naiveHF} | Opt HF: ${data.optHF} | Tests: ${data.testPass}/${data.testPass + data.testFail}`);
  }
  console.log(`  By test category:`);
  for (const [cat, { passed, failed }] of Object.entries(summary.byCategory)) {
    console.log(`    ${cat.padEnd(16)}: ${passed} passed, ${failed} failed`);
  }
  console.log();

  generateReport(allResults, summary);
}

// =============================================================================
// REPORT
// =============================================================================

function generateReport(results: CycleResult[], summary: GlobalSummary): void {
  const L: string[] = [];

  L.push("# Agent P17: Error States & Recovery UX — 30-Cycle Report");
  L.push("");

  // ── SUMMARY ───────────────────────────────────────────────────────
  L.push("## Summary");
  L.push("");
  L.push("| Metric | Value |");
  L.push("|--------|-------|");
  L.push(`| Total cycles | ${summary.totalCycles} |`);
  L.push(`| Acceptance tests run | ${summary.totalTests} |`);
  L.push(`| Tests passed | ${summary.totalTestsPassed} |`);
  L.push(`| Tests failed | ${summary.totalTestsFailed} |`);
  L.push(`| Empty-UI errors (BEFORE) | ${summary.naiveEmptyUICount} |`);
  L.push(`| Empty-UI errors (AFTER) | ${summary.optimizedEmptyUICount} |`);
  L.push(`| **Hard Fail** | **${summary.hardFailPass ? "PASS ✅" : "FAIL ❌"}** |`);
  L.push("");

  // ── HARD FAIL ─────────────────────────────────────────────────────
  L.push("## Hard Fail: Empty UI on Error");
  L.push("");
  if (summary.hardFailPass) {
    L.push("**PASS**: Every error state renders visible, actionable content. No blank screens.");
    L.push(`The naive (BEFORE) system had **${summary.naiveEmptyUICount}** empty-UI violations where users saw blank error screens.`);
    L.push("The optimized system guarantees: heading + body + retry + back for every error location × failure type × language.");
  } else {
    L.push("**FAIL**: Some error states render empty UI.");
    const failed = results.filter(r => !r.hardFailPass);
    for (const r of failed.slice(0, 5)) {
      L.push(`- Cycle ${r.cycle} (${r.language}, ${r.location}): ${r.optimizedViolation.violations[0]?.reason}`);
    }
  }
  L.push("");

  // ── ERROR COMPONENTS ──────────────────────────────────────────────
  L.push("## Error Components");
  L.push("");
  L.push("### Start Page Errors");
  L.push("");
  L.push("| Location | Heading (EN) | Retry | Back |");
  L.push("|----------|-------------|-------|------|");
  for (const loc of ["start-museum-list", "start-museum-search", "start-preflight", "start-tour-build"] as const) {
    const spec = buildErrorComponent(loc, "server-500", "en");
    L.push(`| ${loc} | ${spec.heading} | ${spec.retryLabel} | ${spec.backLabel} |`);
  }
  L.push("");

  L.push("### Visit Page Errors");
  L.push("");
  L.push("| Location | Heading (EN) | Retry | Back |");
  L.push("|----------|-------------|-------|------|");
  for (const loc of ["visit-load", "visit-generation", "visit-audio", "visit-qa"] as const) {
    const spec = buildErrorComponent(loc, "server-500", "en");
    L.push(`| ${loc} | ${spec.heading} | ${spec.retryLabel} | ${spec.backLabel} |`);
  }
  L.push("");

  L.push("### Generic Errors");
  L.push("");
  L.push("| Location | Heading (EN) | Retry | Back |");
  L.push("|----------|-------------|-------|------|");
  for (const loc of ["generic-network", "generic-not-found", "generic-rate-limit", "generic-unknown"] as const) {
    const spec = buildErrorComponent(loc, "server-500", "en");
    L.push(`| ${loc} | ${spec.heading} | ${spec.retryLabel} | ${spec.backLabel} |`);
  }
  L.push("");

  // ── LOCALIZED COPY SAMPLES ────────────────────────────────────────
  L.push("## Localized Copy Samples");
  L.push("");
  for (const lang of ["en", "es", "he"] as Language[]) {
    L.push(`### ${lang.toUpperCase()}`);
    L.push("");
    const spec = buildErrorComponent("start-tour-build", "server-500", lang);
    L.push(`**Heading**: ${spec.heading}`);
    L.push(`**Body**: ${spec.body}`);
    L.push(`**Steps**:`);
    for (const step of spec.steps) {
      L.push(`  ${step}`);
    }
    L.push(`**Retry**: ${spec.retryLabel} | **Back**: ${spec.backLabel}`);
    L.push("");
  }

  // ── BEFORE/AFTER EXAMPLES ─────────────────────────────────────────
  L.push("## Before/After Examples");
  L.push("");
  const exampleCycles = results.filter(r => r.naiveHardFail).slice(0, 4);
  if (exampleCycles.length === 0) {
    // Show a few anyway
    exampleCycles.push(...results.slice(0, 3));
  }
  for (const r of exampleCycles) {
    L.push(`### Cycle ${r.cycle}: ${r.location} (${r.language.toUpperCase()}, ${r.failureType})`);
    L.push("");
    L.push("**BEFORE (Naive)**:");
    L.push(`- Heading: ${r.naiveSpec.heading ? `"${r.naiveSpec.heading.slice(0, 60)}"` : "(empty)"}`);
    L.push(`- Body: ${r.naiveSpec.body ? `"${r.naiveSpec.body.slice(0, 60)}…"` : "(empty)"}`);
    L.push(`- Retry: ${r.naiveSpec.hasRetry ? r.naiveSpec.retryLabel : "NONE"}`);
    L.push(`- Empty UI: ${r.naiveHardFail ? "**YES** ❌" : "no"}`);
    L.push("");
    L.push("**AFTER (Optimized)**:");
    L.push(`- Heading: "${r.optimizedSpec.heading.slice(0, 60)}"`);
    L.push(`- Body: "${r.optimizedSpec.body.slice(0, 60)}…"`);
    L.push(`- Retry: ${r.optimizedSpec.retryLabel}`);
    L.push(`- Steps: ${r.optimizedSpec.steps.length}`);
    L.push(`- Empty UI: ${!r.hardFailPass ? "YES ❌" : "no ✅"}`);
    L.push("");
  }

  // ── RESULTS BY LOCATION ───────────────────────────────────────────
  L.push("## Results by Location");
  L.push("");
  L.push("| Location | Cycles | Naive Empty-UI | Opt Empty-UI | Tests |");
  L.push("|----------|--------|---------------|-------------|-------|");
  for (const [loc, data] of Object.entries(summary.byLocation)) {
    L.push(`| ${loc} | ${data.cycles} | ${data.naiveHF} | ${data.optHF} | ${data.testPass}/${data.testPass + data.testFail} |`);
  }
  L.push("");

  // ── TESTS BY CATEGORY ─────────────────────────────────────────────
  L.push("## Tests by Category");
  L.push("");
  L.push("| Category | Passed | Failed | Rate |");
  L.push("|----------|--------|--------|------|");
  for (const [cat, { passed, failed }] of Object.entries(summary.byCategory)) {
    const total = passed + failed;
    L.push(`| ${cat} | ${passed} | ${failed} | ${total > 0 ? ((passed / total) * 100).toFixed(0) : 0}% |`);
  }
  L.push("");

  // ── CYCLE TABLE ───────────────────────────────────────────────────
  L.push("## Cycle-by-Cycle Summary");
  L.push("");
  L.push("| Cycle | Lang | Location | Failure | Tests | Naive HF | HF |");
  L.push("|-------|------|----------|---------|-------|----------|-----|");
  for (const r of results) {
    L.push(
      `| ${r.cycle} | ${r.language.toUpperCase()} | ${r.location} | ${r.failureType} | ` +
      `${r.optimizedPassCount}/${r.optimizedTests.length} | ` +
      `${r.naiveHardFail ? "FAIL" : "ok"} | ${r.hardFailPass ? "PASS" : "FAIL"} |`
    );
  }
  L.push("");

  L.push("---");
  L.push(`*Generated: ${new Date().toISOString()}*`);

  // Write report
  const reportDir = path.join(process.cwd(), "reports");
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
  const reportPath = path.join(reportDir, "p17_error_states_report.md");
  fs.writeFileSync(reportPath, L.join("\n"), "utf-8");
  console.log(`  Report written to: ${reportPath}`);
}

// =============================================================================
// RUN
// =============================================================================

runOptimizer();

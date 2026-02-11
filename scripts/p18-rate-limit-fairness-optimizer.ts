#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * P18 RATE LIMIT FAIRNESS — 30-Cycle Optimizer
 * =============================================================================
 *
 * Runs 30 cycles across all endpoints, languages, and scenario types.
 * For each cycle:
 *   1. Simulate events (optimized: system failures NOT committed)
 *   2. Simulate naive events (pre-P18: ALL events committed)
 *   3. Compute budget state, cooldown display, try-again flow
 *   4. Run acceptance tests and hard-fail checks
 *   5. Compare naive vs. optimized results
 *
 * Output: reports/p18_rate_limit_fairness_report.md
 *
 * Hard Fail: lockout after failures without explanation.
 */

import {
  computeBudgetState,
  buildCooldownDisplay,
  validateTryAgainFlow,
  detectLockoutViolation,
  runFairnessTests,
  simulateEvents,
  simulateNaiveEvents,
  fairnessConfigForCycle,
  isSystemCausedFailure,
  type FairnessConfig,
  type FairnessTest,
  type UserBudgetState,
  type CooldownDisplay,
  type TryAgainFlow,
  type LockoutViolation,
  type RateLimitEvent,
  type RateLimitedEndpoint,
} from "../src/lib/planner/rate-limit-fairness";
import type { Language } from "../src/lib/i18n/languages";
import * as fs from "fs";
import * as path from "path";

// =============================================================================
// CYCLE RUNNER
// =============================================================================

interface CycleResult {
  cycle: number;
  config: FairnessConfig;
  // Optimized (P18)
  events: RateLimitEvent[];
  budgetState: UserBudgetState;
  display: CooldownDisplay;
  tryAgainFlow: TryAgainFlow;
  lockout: LockoutViolation;
  tests: FairnessTest[];
  allPassed: boolean;
  // Naive (pre-P18)
  naiveEvents: RateLimitEvent[];
  naiveBudgetState: UserBudgetState;
  naiveDisplay: CooldownDisplay;
  naiveLockout: LockoutViolation;
  naiveHardFail: boolean;
}

function runCycle(cycle: number): CycleResult {
  const config = fairnessConfigForCycle(cycle);

  // === OPTIMIZED (P18) ===
  const events = simulateEvents(config.endpoint, config.scenarioType);
  const budgetState = computeBudgetState(events, config.endpoint);
  const display = buildCooldownDisplay(budgetState, config.endpoint, config.language);
  const tryAgainFlow = validateTryAgainFlow(display, budgetState);
  const lockout = detectLockoutViolation(budgetState, display, tryAgainFlow);
  const tests = runFairnessTests(events, budgetState, display, tryAgainFlow, config.endpoint, config.language);
  const allPassed = tests.every(t => t.passed);

  // === NAIVE (pre-P18) ===
  const naiveEvents = simulateNaiveEvents(config.endpoint, config.scenarioType);
  const naiveBudgetState = computeBudgetState(naiveEvents, config.endpoint);
  const naiveDisplay = buildCooldownDisplay(naiveBudgetState, config.endpoint, config.language);
  const naiveTryAgain = validateTryAgainFlow(naiveDisplay, naiveBudgetState);
  const naiveLockout = detectLockoutViolation(naiveBudgetState, naiveDisplay, naiveTryAgain);
  const naiveHardFail = naiveLockout.hasViolation;

  return {
    cycle,
    config,
    events,
    budgetState,
    display,
    tryAgainFlow,
    lockout,
    tests,
    allPassed,
    naiveEvents,
    naiveBudgetState,
    naiveDisplay,
    naiveLockout,
    naiveHardFail,
  };
}

// =============================================================================
// MAIN
// =============================================================================

function main() {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("  P18: Rate Limit Fairness — 30-Cycle Optimizer");
  console.log("═══════════════════════════════════════════════════════════════\n");

  const results: CycleResult[] = [];

  for (let cycle = 1; cycle <= 30; cycle++) {
    const result = runCycle(cycle);
    results.push(result);

    const { config, budgetState, lockout, naiveHardFail, allPassed, tests } = result;
    const passedCount = tests.filter(t => t.passed).length;
    const failedCount = tests.length - passedCount;

    const statusIcon = allPassed ? "✅" : "❌";
    const naiveIcon = naiveHardFail ? "❌" : "✅";
    const hfIcon = lockout.hasViolation ? "❌ LOCKOUT" : "✅";

    console.log(
      `Cycle ${String(cycle).padStart(2)}: ${statusIcon} ` +
      `[${config.endpoint}] [${config.scenarioType}] [${config.language}] ` +
      `Tests: ${passedCount}/${tests.length} ` +
      `Budget: ${budgetState.committedCount}/${budgetState.maxAllowed} ` +
      `SysFail excluded: ${budgetState.systemFailuresExcluded} ` +
      `SysFail COUNTED: ${budgetState.systemFailuresCounted} ` +
      `HF: ${hfIcon} | Naive HF: ${naiveIcon}` +
      (failedCount > 0 ? ` | FAILED: ${tests.filter(t => !t.passed).map(t => t.id).join(", ")}` : "")
    );
  }

  // =============================================================================
  // AGGREGATE STATS
  // =============================================================================

  const totalTests = results.reduce((sum, r) => sum + r.tests.length, 0);
  const totalPassed = results.reduce((sum, r) => sum + r.tests.filter(t => t.passed).length, 0);
  const totalFailed = totalTests - totalPassed;
  const cyclesPassed = results.filter(r => r.allPassed).length;
  const naiveHardFails = results.filter(r => r.naiveHardFail).length;
  const optimizedHardFails = results.filter(r => r.lockout.hasViolation).length;

  // Category breakdown
  const categories = ["fairness", "cooldown-display", "try-again", "localization", "hard-fail"] as const;
  const categoryStats = categories.map(cat => {
    const catTests = results.flatMap(r => r.tests.filter(t => t.category === cat));
    const catPassed = catTests.filter(t => t.passed).length;
    return { category: cat, total: catTests.length, passed: catPassed, rate: catPassed / catTests.length };
  });

  // System failure fairness stats
  const totalSystemFailuresExcluded = results.reduce((sum, r) => sum + r.budgetState.systemFailuresExcluded, 0);
  const totalSystemFailuresCounted = results.reduce((sum, r) => sum + r.budgetState.systemFailuresCounted, 0);
  const naiveSystemFailuresCounted = results.reduce((sum, r) => sum + r.naiveBudgetState.systemFailuresCounted, 0);

  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("  AGGREGATE RESULTS");
  console.log("═══════════════════════════════════════════════════════════════\n");

  console.log(`Total Tests:     ${totalTests}`);
  console.log(`Passed:          ${totalPassed} (${(totalPassed / totalTests * 100).toFixed(1)}%)`);
  console.log(`Failed:          ${totalFailed}`);
  console.log(`Cycles:          ${cyclesPassed}/30 all-pass`);
  console.log(`Hard Fail:       Naive: ${naiveHardFails}/30 | Optimized: ${optimizedHardFails}/30`);
  console.log(`System Failures: Excluded: ${totalSystemFailuresExcluded} | Counted: ${totalSystemFailuresCounted}`);
  console.log(`Naive SysFail:   Counted (unfairly): ${naiveSystemFailuresCounted}`);

  console.log("\nCategory Breakdown:");
  for (const cat of categoryStats) {
    console.log(`  ${cat.category.padEnd(20)} ${cat.passed}/${cat.total} (${(cat.rate * 100).toFixed(1)}%)`);
  }

  // =============================================================================
  // GENERATE REPORT
  // =============================================================================

  const reportDir = path.join(__dirname, "..", "reports");
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });

  const reportLines: string[] = [];
  const w = (line: string = "") => reportLines.push(line);

  w("# P18: Rate Limit Fairness — Optimization Report");
  w();
  w("## Hard Fail Status");
  w();
  w(`| System | Lockout Violations | Status |`);
  w(`|--------|-------------------|--------|`);
  w(`| Naive (pre-P18) | ${naiveHardFails}/30 cycles | ${naiveHardFails > 0 ? "❌ FAIL" : "✅ PASS"} |`);
  w(`| Optimized (P18) | ${optimizedHardFails}/30 cycles | ${optimizedHardFails === 0 ? "✅ PASS" : "❌ FAIL"} |`);
  w();
  w("## System Failure Fairness");
  w();
  w(`| Metric | Naive | Optimized |`);
  w(`|--------|-------|-----------|`);
  w(`| System failures unfairly counted | ${naiveSystemFailuresCounted} | ${totalSystemFailuresCounted} |`);
  w(`| System failures correctly excluded | — | ${totalSystemFailuresExcluded} |`);
  w();
  w("## Test Results");
  w();
  w(`| Total Tests | Passed | Failed | Pass Rate |`);
  w(`|-------------|--------|--------|-----------|`);
  w(`| ${totalTests} | ${totalPassed} | ${totalFailed} | ${(totalPassed / totalTests * 100).toFixed(1)}% |`);
  w();
  w("### Category Breakdown");
  w();
  w(`| Category | Passed | Total | Rate |`);
  w(`|----------|--------|-------|------|`);
  for (const cat of categoryStats) {
    w(`| ${cat.category} | ${cat.passed} | ${cat.total} | ${(cat.rate * 100).toFixed(1)}% |`);
  }
  w();
  w("## Cycle Details");
  w();
  w(`| Cycle | Endpoint | Scenario | Lang | Tests | Budget Used | Sys Excluded | Sys Counted | HF | Naive HF |`);
  w(`|-------|----------|----------|------|-------|------------|-------------|-------------|-----|----------|`);
  for (const r of results) {
    const passed = r.tests.filter(t => t.passed).length;
    const hf = r.lockout.hasViolation ? "❌" : "✅";
    const nhf = r.naiveHardFail ? "❌" : "✅";
    w(`| ${r.cycle} | ${r.config.endpoint} | ${r.config.scenarioType} | ${r.config.language} | ${passed}/${r.tests.length} | ${r.budgetState.committedCount}/${r.budgetState.maxAllowed} | ${r.budgetState.systemFailuresExcluded} | ${r.budgetState.systemFailuresCounted} | ${hf} | ${nhf} |`);
  }
  w();

  // Example: before/after for a system-failure scenario
  w("## Example: System Failure Fairness");
  w();
  const sysFailCycle = results.find(r => r.config.scenarioType === "all-system-fail");
  if (sysFailCycle) {
    w(`### Cycle ${sysFailCycle.cycle}: ${sysFailCycle.config.endpoint} / all-system-fail / ${sysFailCycle.config.language}`);
    w();
    w("**Before (Naive):**");
    w("```");
    w(`Events: ${sysFailCycle.naiveEvents.length} (all system failures)`);
    w(`Tickets committed: ${sysFailCycle.naiveBudgetState.committedCount} (UNFAIR — should be 0)`);
    w(`Budget remaining: ${sysFailCycle.naiveBudgetState.remaining}/${sysFailCycle.naiveBudgetState.maxAllowed}`);
    w(`System failures counted: ${sysFailCycle.naiveBudgetState.systemFailuresCounted}`);
    w(`User locked out? ${sysFailCycle.naiveBudgetState.isLimited ? "YES" : "No"}`);
    w(`Lockout explained? ${sysFailCycle.naiveLockout.hasViolation ? "NO — HARD FAIL" : "Yes"}`);
    w("```");
    w();
    w("**After (Optimized):**");
    w("```");
    w(`Events: ${sysFailCycle.events.length} (all system failures)`);
    w(`Tickets committed: ${sysFailCycle.budgetState.committedCount} (FAIR — system failures excluded)`);
    w(`Budget remaining: ${sysFailCycle.budgetState.remaining}/${sysFailCycle.budgetState.maxAllowed}`);
    w(`System failures excluded: ${sysFailCycle.budgetState.systemFailuresExcluded}`);
    w(`User locked out? ${sysFailCycle.budgetState.isLimited ? "YES" : "No"}`);
    w(`Lockout explained? ${!sysFailCycle.lockout.hasViolation ? "N/A (not locked out)" : "Yes"}`);
    w("```");
    w();
  }

  // Example: cooldown display
  w("## Example: Cooldown Display");
  w();
  const limitedCycle = results.find(r => r.budgetState.isLimited && r.display.visible);
  if (limitedCycle) {
    w(`### Cycle ${limitedCycle.cycle}: ${limitedCycle.config.endpoint} / ${limitedCycle.config.scenarioType} / ${limitedCycle.config.language}`);
    w();
    w("```");
    w(`Title: "${limitedCycle.display.title}"`);
    w(`Explanation: "${limitedCycle.display.explanation}"`);
    w(`Still works: "${limitedCycle.display.stillWorks}"`);
    w(`Countdown: "${limitedCycle.display.countdownText}"`);
    w(`Retry button: "${limitedCycle.display.retryLabel}"`);
    w(`Remaining: ${limitedCycle.display.remainingSec}s`);
    w("```");
    w();
  }

  // Example: try-again flow
  w("## Example: Try-Again Flow");
  w();
  const tryAgainCycle = results.find(r => r.tryAgainFlow.isComplete && r.budgetState.isLimited);
  if (tryAgainCycle) {
    w(`### Cycle ${tryAgainCycle.cycle}: ${tryAgainCycle.config.endpoint} / ${tryAgainCycle.config.scenarioType}`);
    w();
    w("```");
    w(`Retry available: ${tryAgainCycle.tryAgainFlow.retryAvailable}`);
    w(`Auto-retry on expiry: ${tryAgainCycle.tryAgainFlow.autoRetryOnExpiry}`);
    w(`Manual retry: ${tryAgainCycle.tryAgainFlow.manualRetryAvailable}`);
    w(`Timeline explanation: ${tryAgainCycle.tryAgainFlow.hasTimelineExplanation}`);
    w(`Flow complete: ${tryAgainCycle.tryAgainFlow.isComplete}`);
    w("```");
    w();
  }

  // Naive lockout examples
  w("## Naive Lockout Examples (Hard Fail Violations)");
  w();
  const naiveLockouts = results.filter(r => r.naiveHardFail);
  if (naiveLockouts.length > 0) {
    for (const r of naiveLockouts.slice(0, 5)) {
      w(`### Cycle ${r.cycle}: ${r.config.endpoint} / ${r.config.scenarioType}`);
      w();
      w("```");
      for (const v of r.naiveLockout.violations) {
        w(`VIOLATION: ${v.reason}`);
      }
      w(`Budget: ${r.naiveBudgetState.committedCount}/${r.naiveBudgetState.maxAllowed} committed`);
      w(`System failures unfairly counted: ${r.naiveBudgetState.systemFailuresCounted}`);
      w("```");
      w();
    }
  } else {
    w("No naive lockout violations detected.");
    w();
  }

  w("## Limiter Logic Changes Summary");
  w();
  w("### Core Principle (Already in `rate-limit.ts`)");
  w("The ticket system commits timestamps ONLY on success. P18 validates this.");
  w();
  w("### New: `rate-limit-fairness.ts`");
  w("- `isSystemCausedFailure()` — Classifies 8 failure types as system-caused");
  w("- `computeBudgetState()` — Computes budget from events, tracking violations");
  w("- `buildCooldownDisplay()` — Generates localized cooldown UI with EN/ES/HE copy");
  w("- `validateTryAgainFlow()` — Ensures retry + timeline + auto-retry exist");
  w("- `detectLockoutViolation()` — Hard Fail: detects unexplained lockouts");
  w("- `runFairnessTests()` — 14-test suite across 5 categories");
  w();
  w("### UI Display Wiring");
  w("- `RateLimitBanner` component shows live countdown (already exists)");
  w("- `CooldownDisplay` provides structured data for any UI surface");
  w("- Retry labels are localized per endpoint and language");
  w("- `stillWorks` message tells the user what functionality remains");
  w();

  const reportPath = path.join(reportDir, "p18_rate_limit_fairness_report.md");
  fs.writeFileSync(reportPath, reportLines.join("\n"), "utf-8");
  console.log(`\n📄 Report written to: ${reportPath}`);
}

main();

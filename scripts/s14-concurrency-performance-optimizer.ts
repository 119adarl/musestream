/**
 * =============================================================================
 * S14 CONCURRENCY & PERFORMANCE STRESS — 30-Cycle Optimizer
 * =============================================================================
 *
 * Runs 30 optimization cycles, each simulating 30 concurrent sessions.
 *
 * Per cycle:
 *   1. Launch 30 concurrent sessions (optimized: with cache, debounce, mutex)
 *   2. Launch 30 concurrent sessions (naive: no safeguards)
 *   3. Measure latency, quality gate throughput, telemetry overhead, fairness
 *   4. Detect invariant violations (event loss, state corruption, gate skip, etc.)
 *   5. Run 14 acceptance tests
 *   6. Enforce Hard Fail: any invariant violation under concurrency
 *
 * Language rotation: EN → ES → HE
 *
 * =============================================================================
 */

import type { Language } from "../src/lib/i18n/languages";
import {
  simulateStressCycle,
  simulateNaiveCycle,
  analyzeStressResults,
  runStressTests,
  stressConfigForCycle,
  type ConcurrencyStressResult,
  type TourStressAnalysis,
  type StressTest,
} from "../src/lib/planner/concurrency-performance-stress";

// =============================================================================
// CONFIGURATION
// =============================================================================

const TOTAL_CYCLES = 30;
const CONCURRENT_SESSIONS = 30;
const TESTS_PER_CYCLE = 14;

// =============================================================================
// MAIN
// =============================================================================

async function main() {
  console.log("╔══════════════════════════════════════════════════════════════════╗");
  console.log("║    S14: CONCURRENCY & PERFORMANCE STRESS — 30-Cycle Optimizer   ║");
  console.log("╚══════════════════════════════════════════════════════════════════╝\n");

  const optimizedResults: ConcurrencyStressResult[] = [];
  const naiveResults: ConcurrencyStressResult[] = [];
  const allTests: StressTest[][] = [];

  let totalTests = 0, totalPassed = 0, totalFailed = 0, totalHF = 0;

  for (let c = 1; c <= TOTAL_CYCLES; c++) {
    const config = stressConfigForCycle(c);

    // Run optimized and naive in parallel
    const [optResult, naiveResult] = await Promise.all([
      simulateStressCycle(c, CONCURRENT_SESSIONS, config.language),
      simulateNaiveCycle(c, CONCURRENT_SESSIONS, config.language),
    ]);

    optimizedResults.push(optResult);
    naiveResults.push(naiveResult);

    // Analyze incrementally for tests
    const optAnalysis = analyzeStressResults([optResult]);
    const naiveAnalysis = analyzeStressResults([naiveResult]);
    const tests = runStressTests(optAnalysis, naiveAnalysis, [optResult], [naiveResult]);
    allTests.push(tests);

    const passed = tests.filter(t => t.passed).length;
    const failed = tests.filter(t => !t.passed).length;
    totalTests += tests.length;
    totalPassed += passed;
    totalFailed += failed;
    if (optResult.hardFailPassed) totalHF++;

    const hfLabel = optResult.hardFailPassed ? "PASS" : "FAIL";
    const failList = tests.filter(t => !t.passed).map(t => t.id).join(", ");
    const starvCount = optResult.violations.filter(v => v.type === "starvation").length;
    console.log(
      `  Cycle ${String(c).padStart(2)} [${config.language.toUpperCase()}]: `
      + `${passed}/${tests.length} tests | `
      + `p50: ${optResult.latencyP50.toFixed(1)}ms p95: ${optResult.latencyP95.toFixed(1)}ms | `
      + `QG: ${(optResult.qualityGateThroughput * 100).toFixed(0)}% | `
      + `telem: ${optResult.telemetryOverheadPct.toFixed(1)}% | `
      + `fair: ${optResult.rateLimitFairnessScore.toFixed(3)} | `
      + `cache: ${(optResult.cacheHitRate * 100).toFixed(0)}% | `
      + `debounce: ${(optResult.debounceRate * 100).toFixed(0)}% | `
      + `violations: ${optResult.violations.length}`
      + (starvCount > 0 ? ` (${starvCount} starvation)` : "")
      + ` | HF: ${hfLabel}`
      + (failList ? ` | FAIL: ${failList}` : "")
    );
  }

  // =============================================================================
  // AGGREGATE
  // =============================================================================

  const optAggregate = analyzeStressResults(optimizedResults);
  const naiveAggregate = analyzeStressResults(naiveResults);

  console.log("\n══════════════════════════════════════════════════════════════════");
  console.log("  AGGREGATE RESULTS");
  console.log("══════════════════════════════════════════════════════════════════\n");

  console.log(`  Total cycles:                ${TOTAL_CYCLES}`);
  console.log(`  Concurrent sessions/cycle:   ${CONCURRENT_SESSIONS}`);
  console.log(`  Total sessions:              ${optAggregate.totalSessions}`);
  console.log(`  Total tests:                 ${totalTests}`);
  console.log(`  Tests passed:                ${totalPassed} (${Math.round(totalPassed / totalTests * 100)}%)`);
  console.log(`  Tests failed:                ${totalFailed}`);
  console.log(`  Hard Fail passed:            ${totalHF}/${TOTAL_CYCLES}`);

  console.log("\n  Optimized vs Naive:");
  console.log(`    Latency P50:               ${optAggregate.avgLatencyP50.toFixed(1)}ms vs ${naiveAggregate.avgLatencyP50.toFixed(1)}ms`);
  console.log(`    Latency P95:               ${optAggregate.avgLatencyP95.toFixed(1)}ms vs ${naiveAggregate.avgLatencyP95.toFixed(1)}ms`);
  console.log(`    Latency P99:               ${optAggregate.avgLatencyP99.toFixed(1)}ms vs ${naiveAggregate.avgLatencyP99.toFixed(1)}ms`);
  console.log(`    Quality Gate Throughput:    ${(optAggregate.avgQualityGateThroughput * 100).toFixed(1)}% vs ${(naiveAggregate.avgQualityGateThroughput * 100).toFixed(1)}%`);
  console.log(`    Telemetry Overhead:         ${optAggregate.avgTelemetryOverhead.toFixed(1)}% vs ${naiveAggregate.avgTelemetryOverhead.toFixed(1)}%`);
  console.log(`    Rate Limit Fairness:        ${optAggregate.avgRateLimitFairness.toFixed(3)} vs ${naiveAggregate.avgRateLimitFairness.toFixed(3)}`);
  console.log(`    Cache Hit Rate:             ${(optAggregate.avgCacheHitRate * 100).toFixed(1)}%`);
  console.log(`    Debounce Rate:              ${(optAggregate.avgDebounceRate * 100).toFixed(1)}%`);

  console.log("\n  Violations (Optimized):");
  for (const [type, count] of Object.entries(optAggregate.violationsByType)) {
    if (count > 0) console.log(`    ${type}: ${count}`);
  }
  if (optAggregate.totalViolations === 0) console.log("    (none)");

  console.log("\n  Violations (Naive):");
  for (const [type, count] of Object.entries(naiveAggregate.violationsByType)) {
    if (count > 0) console.log(`    ${type}: ${count}`);
  }
  if (naiveAggregate.totalViolations === 0) console.log("    (none)");

  // By language
  console.log("\n  By language:");
  const langs: Language[] = ["en", "es", "he"];
  for (const lang of langs) {
    const langResults = optimizedResults.filter(r => r.language === lang);
    const langTests = allTests.filter((_, i) => optimizedResults[i].language === lang);
    const lPassed = langTests.flat().filter(t => t.passed).length;
    const lTotal = langTests.flat().length;
    const lHF = langResults.filter(r => r.hardFailPassed).length;
    console.log(`    ${lang.toUpperCase()}: ${lPassed}/${lTotal} tests (${langResults.length} cycles, ${lHF}/${langResults.length} Hard Fail PASS)`);
  }

  // Failures detail
  const allFailed = allTests.flatMap((tests, i) =>
    tests.filter(t => !t.passed).map(t => ({
      cycle: i + 1, lang: optimizedResults[i].language, ...t,
    }))
  );
  if (allFailed.length > 0) {
    console.log("\n  FAILED TESTS:");
    for (const f of allFailed) {
      console.log(`    Cycle ${f.cycle} [${f.lang.toUpperCase()}] ${f.id}: ${f.name} — ${f.details}`);
    }
  }

  // Hard Fail
  console.log("\n══════════════════════════════════════════════════════════════════");
  if (totalHF === TOTAL_CYCLES) {
    console.log("  ✅ HARD FAIL: PASS — Zero invariant violations under concurrency");
  } else {
    console.log(`  ❌ HARD FAIL: FAIL — ${TOTAL_CYCLES - totalHF} cycles had invariant violations`);
  }
  console.log("══════════════════════════════════════════════════════════════════\n");

  // =============================================================================
  // GENERATE REPORT
  // =============================================================================

  const fs = await import("fs");
  const path = await import("path");

  const reportDir = path.join(__dirname, "..", "reports");
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });

  const reportLines: string[] = [
    "# S14: Concurrency & Performance Stress — Optimization Report",
    "",
    `**Date**: ${new Date().toISOString().slice(0, 10)}`,
    `**Cycles**: ${TOTAL_CYCLES}`,
    `**Concurrent sessions**: ${CONCURRENT_SESSIONS}`,
    `**Total sessions**: ${optAggregate.totalSessions}`,
    `**Languages**: EN, ES, HE`,
    "",
    "## Hard Fail",
    "",
    totalHF === TOTAL_CYCLES
      ? "**PASS** — Zero invariant violations under concurrency across all 30 cycles."
      : `**FAIL** — ${TOTAL_CYCLES - totalHF} cycles had invariant violations.`,
    "",
    "## Aggregate Metrics",
    "",
    "| Metric | Optimized | Naive |",
    "|--------|-----------|-------|",
    `| Latency P50 | ${optAggregate.avgLatencyP50.toFixed(1)}ms | ${naiveAggregate.avgLatencyP50.toFixed(1)}ms |`,
    `| Latency P95 | ${optAggregate.avgLatencyP95.toFixed(1)}ms | ${naiveAggregate.avgLatencyP95.toFixed(1)}ms |`,
    `| Latency P99 | ${optAggregate.avgLatencyP99.toFixed(1)}ms | ${naiveAggregate.avgLatencyP99.toFixed(1)}ms |`,
    `| Quality Gate Throughput | ${(optAggregate.avgQualityGateThroughput * 100).toFixed(1)}% | ${(naiveAggregate.avgQualityGateThroughput * 100).toFixed(1)}% |`,
    `| Telemetry Overhead | ${optAggregate.avgTelemetryOverhead.toFixed(1)}% | ${naiveAggregate.avgTelemetryOverhead.toFixed(1)}% |`,
    `| Rate Limit Fairness | ${optAggregate.avgRateLimitFairness.toFixed(3)} | ${naiveAggregate.avgRateLimitFairness.toFixed(3)} |`,
    `| Cache Hit Rate | ${(optAggregate.avgCacheHitRate * 100).toFixed(1)}% | 0% |`,
    `| Debounce Rate | ${(optAggregate.avgDebounceRate * 100).toFixed(1)}% | 0% |`,
    `| Total Violations | ${optAggregate.totalViolations} | ${naiveAggregate.totalViolations} |`,
    `| Tests Passed | ${totalPassed}/${totalTests} | — |`,
    `| Hard Fail | ${totalHF}/${TOTAL_CYCLES} | — |`,
    "",
    "## Violations by Type",
    "",
    "| Type | Optimized | Naive |",
    "|------|-----------|-------|",
  ];

  const allTypes: string[] = Object.keys(optAggregate.violationsByType);
  for (const type of allTypes) {
    const optCount = optAggregate.violationsByType[type as keyof typeof optAggregate.violationsByType];
    const naiveCount = naiveAggregate.violationsByType[type as keyof typeof naiveAggregate.violationsByType];
    reportLines.push(`| ${type} | ${optCount} | ${naiveCount} |`);
  }

  reportLines.push("", "## Per-Cycle Results", "", "| Cycle | Lang | P50 | P95 | QG% | Telem% | Fair | Cache% | Debounce% | Violations | Hard Fail |", "|-------|------|-----|-----|-----|--------|------|--------|-----------|------------|-----------|");

  for (let i = 0; i < optimizedResults.length; i++) {
    const r = optimizedResults[i];
    const t = allTests[i];
    const passed = t.filter(t => t.passed).length;
    reportLines.push(
      `| ${i + 1} | ${r.language.toUpperCase()} `
      + `| ${r.latencyP50.toFixed(1)} | ${r.latencyP95.toFixed(1)} `
      + `| ${(r.qualityGateThroughput * 100).toFixed(0)} `
      + `| ${r.telemetryOverheadPct.toFixed(1)} `
      + `| ${r.rateLimitFairnessScore.toFixed(3)} `
      + `| ${(r.cacheHitRate * 100).toFixed(0)} `
      + `| ${(r.debounceRate * 100).toFixed(0)} `
      + `| ${r.violations.length} `
      + `| ${r.hardFailPassed ? "PASS" : "FAIL"} |`
    );
  }

  reportLines.push("");
  fs.writeFileSync(path.join(reportDir, "s14_concurrency_performance_report.md"), reportLines.join("\n"));
  console.log("Report written to reports/s14_concurrency_performance_report.md");
}

main().catch(console.error);

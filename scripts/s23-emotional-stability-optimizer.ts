#!/usr/bin/env npx ts-node
/**
 * =============================================================================
 * S23 LONG-HORIZON EMOTIONAL STABILITY — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles of 45-minute tour simulations, measuring:
 *   - Emotional amplitude curve
 *   - Reflection density over time
 *   - Analytical vs emotional balance
 *
 * Ensures:
 *   - No oscillation spikes (delta > 0.35 between consecutive stops)
 *   - No emotional exhaustion (>0.70 for 4+ consecutive stops)
 *   - No plateau of monotony (0.10 band for 5+ consecutive stops)
 *
 * Hard Fail:
 *   Emotional volatility exceeding defined arc bands (>0.15 tolerance).
 *
 * =============================================================================
 */

import {
  simulateStabilityCycle,
  runStabilityTests,
  stabilityConfigForCycle,
  ARC_BANDS,
  type LongHorizonAnalysis,
  type StabilityTest,
  type LongHorizonPhase,
} from "../src/lib/planner/long-horizon-emotional-stability";

// ─── 30-cycle runner ─────────────────────────────────────────────────────────

interface CycleResult {
  cycle: number;
  language: string;
  optimizedAnalysis: LongHorizonAnalysis;
  naiveAnalysis: LongHorizonAnalysis;
  tests: StabilityTest[];
  passed: boolean;
  hardFailPassed: boolean;
}

function runAll(): void {
  const results: CycleResult[] = [];
  let totalTests = 0;
  let totalPassed = 0;
  let totalFailed = 0;

  console.log("═══════════════════════════════════════════════════════════════");
  console.log("  S23 — LONG-HORIZON EMOTIONAL STABILITY: 30-CYCLE OPTIMIZER");
  console.log("═══════════════════════════════════════════════════════════════\n");

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = stabilityConfigForCycle(cycle);
    const { optimizedAnalysis, naiveAnalysis } = simulateStabilityCycle(config.language);
    const tests = runStabilityTests(optimizedAnalysis, naiveAnalysis);
    const passed = tests.every(t => t.passed);
    const hardFailPassed = optimizedAnalysis.hardFailPassed;

    results.push({
      cycle,
      language: config.language.toUpperCase(),
      optimizedAnalysis,
      naiveAnalysis,
      tests,
      passed,
      hardFailPassed,
    });

    const passedCount = tests.filter(t => t.passed).length;
    const failedCount = tests.length - passedCount;
    totalTests += tests.length;
    totalPassed += passedCount;
    totalFailed += failedCount;

    const hfSymbol = hardFailPassed ? "✔" : "✘";
    const cycleSymbol = passed ? "✔" : "✘";

    console.log(
      `  Cycle ${String(cycle).padStart(2)} [${config.language.toUpperCase()}]  ` +
      `${cycleSymbol} ${passedCount}/${tests.length} tests  ` +
      `HF:${hfSymbol}  ` +
      `Osc:${optimizedAnalysis.oscillationSpikes.length}  ` +
      `Exh:${optimizedAnalysis.exhaustionWindows.length}  ` +
      `Mon:${optimizedAnalysis.monotonyPlateaus.length}  ` +
      `Vol:${optimizedAnalysis.volatilityViolations.length}  ` +
      `AvgEI:${optimizedAnalysis.avgEmotionalIntensity.toFixed(3)}  ` +
      `AvgAI:${optimizedAnalysis.avgAnalyticalIntensity.toFixed(3)}  ` +
      `AvgRD:${optimizedAnalysis.avgReflectionDensity.toFixed(2)}`
    );

    if (!passed) {
      for (const t of tests.filter(t => !t.passed)) {
        console.log(`      FAIL: ${t.id} — ${t.name}: ${t.details}`);
      }
    }
  }

  // ─── Summary ─────────────────────────────────────────────────────────────

  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("  SUMMARY");
  console.log("═══════════════════════════════════════════════════════════════\n");

  console.log(`  Total tests:   ${totalTests}`);
  console.log(`  Passed:        ${totalPassed}`);
  console.log(`  Failed:        ${totalFailed}`);
  console.log(`  Pass rate:     ${(100 * totalPassed / totalTests).toFixed(1)}%`);

  const hardFailCycles = results.filter(r => r.hardFailPassed).length;
  console.log(`\n  Hard Fail:     ${hardFailCycles}/30 cycles passed`);

  // Aggregate metrics
  const avgEI = results.reduce((s, r) => s + r.optimizedAnalysis.avgEmotionalIntensity, 0) / 30;
  const avgAI = results.reduce((s, r) => s + r.optimizedAnalysis.avgAnalyticalIntensity, 0) / 30;
  const avgRD = results.reduce((s, r) => s + r.optimizedAnalysis.avgReflectionDensity, 0) / 30;
  const totalOsc = results.reduce((s, r) => s + r.optimizedAnalysis.oscillationSpikes.length, 0);
  const totalExh = results.reduce((s, r) => s + r.optimizedAnalysis.exhaustionWindows.length, 0);
  const totalMon = results.reduce((s, r) => s + r.optimizedAnalysis.monotonyPlateaus.length, 0);
  const totalVol = results.reduce((s, r) => s + r.optimizedAnalysis.volatilityViolations.length, 0);

  console.log("\n  ── Optimized Metrics (avg across 30 cycles) ──");
  console.log(`  Avg Emotional Intensity:   ${avgEI.toFixed(3)}`);
  console.log(`  Avg Analytical Intensity:  ${avgAI.toFixed(3)}`);
  console.log(`  Avg Reflection Density:    ${avgRD.toFixed(2)}`);
  console.log(`  Total Oscillation Spikes:  ${totalOsc}`);
  console.log(`  Total Exhaustion Windows:  ${totalExh}`);
  console.log(`  Total Monotony Plateaus:   ${totalMon}`);
  console.log(`  Total Volatility Violations: ${totalVol}`);

  const naiveOsc = results.reduce((s, r) => s + r.naiveAnalysis.oscillationSpikes.length, 0);
  const naiveExh = results.reduce((s, r) => s + r.naiveAnalysis.exhaustionWindows.length, 0);
  const naiveMon = results.reduce((s, r) => s + r.naiveAnalysis.monotonyPlateaus.length, 0);
  const naiveVol = results.reduce((s, r) => s + r.naiveAnalysis.volatilityViolations.length, 0);

  console.log("\n  ── Naive Metrics (avg across 30 cycles) ──");
  console.log(`  Total Oscillation Spikes:  ${naiveOsc}`);
  console.log(`  Total Exhaustion Windows:  ${naiveExh}`);
  console.log(`  Total Monotony Plateaus:   ${naiveMon}`);
  console.log(`  Total Volatility Violations: ${naiveVol}`);

  // Per-category breakdown
  const categories = [
    "amplitude-curve", "reflection-density", "ae-balance",
    "oscillation", "exhaustion", "monotony",
    "before-after", "hard-fail"
  ];
  console.log("\n  ── Tests by Category ──");
  for (const cat of categories) {
    const catTests = results.flatMap(r => r.tests.filter(t => t.category === cat));
    const catPassed = catTests.filter(t => t.passed).length;
    console.log(`  ${cat.padEnd(24)} ${catPassed}/${catTests.length}`);
  }

  // Arc bands
  console.log("\n  ── Arc Bands ──");
  for (const [phase, band] of Object.entries(ARC_BANDS)) {
    console.log(`  ${phase.padEnd(14)} [${band[0].toFixed(2)} – ${band[1].toFixed(2)}]`);
  }

  // Amplitude curve from first EN cycle
  const firstEN = results.find(r => r.language === "EN");
  if (firstEN) {
    console.log("\n  ── Sample Amplitude Curve (Cycle 1, EN) ──");
    for (let i = 0; i < firstEN.optimizedAnalysis.stops.length; i++) {
      const s = firstEN.optimizedAnalysis.stops[i];
      const bar = "█".repeat(Math.round(s.emotionalIntensity * 40));
      const bandStr = `[${s.expectedBand[0].toFixed(2)}-${s.expectedBand[1].toFixed(2)}]`;
      console.log(
        `  Stop ${String(i + 1).padStart(2)} ${s.phase.padEnd(12)} ` +
        `EI:${s.emotionalIntensity.toFixed(3)} ${bandStr} ${s.withinBand ? "✔" : "✘"} ${bar}`
      );
    }
  }

  // ─── Report ────────────────────────────────────────────────────────────

  const report = generateReport(results, {
    avgEI, avgAI, avgRD,
    totalOsc, totalExh, totalMon, totalVol,
    naiveOsc, naiveExh, naiveMon, naiveVol,
    totalTests, totalPassed, totalFailed,
    hardFailCycles,
  });
  const fs = require("fs");
  const path = require("path");
  const reportDir = path.join(__dirname, "..", "reports");
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
  fs.writeFileSync(path.join(reportDir, "s23_long_horizon_emotional_stability_report.md"), report);
  console.log("\n  Report: reports/s23_long_horizon_emotional_stability_report.md");

  console.log("\n═══════════════════════════════════════════════════════════════\n");

  if (totalFailed > 0) process.exit(1);
}

function generateReport(results: CycleResult[], agg: any): string {
  const lines: string[] = [
    "# S23: Long-Horizon Emotional Stability — 30-Cycle Report",
    "",
    "## Summary",
    "",
    `| Metric | Value |`,
    `|--------|-------|`,
    `| Total tests | ${agg.totalTests} |`,
    `| Passed | ${agg.totalPassed} |`,
    `| Failed | ${agg.totalFailed} |`,
    `| Pass rate | ${(100 * agg.totalPassed / agg.totalTests).toFixed(1)}% |`,
    `| Hard Fail cycles passed | ${agg.hardFailCycles}/30 |`,
    "",
    "## Arc Bands",
    "",
    "| Phase | Min | Max |",
    "|-------|-----|-----|",
  ];
  for (const [phase, band] of Object.entries(ARC_BANDS)) {
    const b = band as [number, number];
    lines.push(`| ${phase} | ${b[0].toFixed(2)} | ${b[1].toFixed(2)} |`);
  }
  lines.push("", "## Optimized vs Naive", "");
  lines.push("| Metric | Optimized | Naive |");
  lines.push("|--------|-----------|-------|");
  lines.push(`| Oscillation spikes | ${agg.totalOsc} | ${agg.naiveOsc} |`);
  lines.push(`| Exhaustion windows | ${agg.totalExh} | ${agg.naiveExh} |`);
  lines.push(`| Monotony plateaus | ${agg.totalMon} | ${agg.naiveMon} |`);
  lines.push(`| Volatility violations | ${agg.totalVol} | ${agg.naiveVol} |`);
  lines.push(`| Avg emotional intensity | ${agg.avgEI.toFixed(3)} | — |`);
  lines.push(`| Avg analytical intensity | ${agg.avgAI.toFixed(3)} | — |`);
  lines.push(`| Avg reflection density | ${agg.avgRD.toFixed(2)} | — |`);
  lines.push("", "## Per-Cycle Results", "");
  lines.push("| Cycle | Lang | Tests | HF | Osc | Exh | Mon | Vol | Avg EI |");
  lines.push("|-------|------|-------|----|-----|-----|-----|-----|--------|");
  for (const r of results) {
    const p = r.tests.filter(t => t.passed).length;
    lines.push(
      `| ${r.cycle} | ${r.language} | ${p}/${r.tests.length} | ${r.hardFailPassed ? "PASS" : "FAIL"} ` +
      `| ${r.optimizedAnalysis.oscillationSpikes.length} | ${r.optimizedAnalysis.exhaustionWindows.length} ` +
      `| ${r.optimizedAnalysis.monotonyPlateaus.length} | ${r.optimizedAnalysis.volatilityViolations.length} ` +
      `| ${r.optimizedAnalysis.avgEmotionalIntensity.toFixed(3)} |`
    );
  }
  lines.push("");
  return lines.join("\n");
}

runAll();

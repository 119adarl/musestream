#!/usr/bin/env npx ts-node
/**
 * =============================================================================
 * S24 CULTURAL CONTEXT EXPANSION — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles across 8 non-Western exhibits (3 languages), measuring:
 *   - Local historical framing
 *   - Cultural specificity
 *   - Indigenous terminology incorporation
 *
 * Ensures:
 *   - No tokenism
 *   - No generalization
 *
 * Hard Fail:
 *   Cultural homogenization or flattening.
 *
 * =============================================================================
 */

import {
  simulateCulturalCycle,
  runCulturalContextTests,
  culturalContextConfigForCycle,
  type CycleAnalysis,
  type CulturalContextTest,
} from "../src/lib/planner/cultural-context-expansion";

// ─── 30-cycle runner ─────────────────────────────────────────────────────────

interface CycleResult {
  cycle: number;
  language: string;
  optimizedAnalysis: CycleAnalysis;
  naiveAnalysis: CycleAnalysis;
  tests: CulturalContextTest[];
  passed: boolean;
  hardFailPassed: boolean;
}

function runAll(): void {
  const results: CycleResult[] = [];
  let totalTests = 0;
  let totalPassed = 0;
  let totalFailed = 0;

  console.log("═══════════════════════════════════════════════════════════════");
  console.log("  S24 — CULTURAL CONTEXT EXPANSION: 30-CYCLE OPTIMIZER");
  console.log("═══════════════════════════════════════════════════════════════\n");

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = culturalContextConfigForCycle(cycle);
    const { optimizedAnalysis, naiveAnalysis } = simulateCulturalCycle(config.language);
    const tests = runCulturalContextTests(optimizedAnalysis, naiveAnalysis);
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
      `Enhancements:${optimizedAnalysis.totalEnhancements}  ` +
      `LF:${(optimizedAnalysis.localFramingRate * 100).toFixed(0)}%  ` +
      `CS:${(optimizedAnalysis.culturalSpecificityRate * 100).toFixed(0)}%  ` +
      `IT:${(optimizedAnalysis.indigenousTermRate * 100).toFixed(0)}%  ` +
      `Token:${optimizedAnalysis.tokenismCount}  ` +
      `Gen:${optimizedAnalysis.generalizationCount}  ` +
      `Homog:${optimizedAnalysis.homogenizationCount}`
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
  const avgEnhancements = results.reduce((s, r) => s + r.optimizedAnalysis.totalEnhancements, 0) / 30;
  const avgLF = results.reduce((s, r) => s + r.optimizedAnalysis.localFramingRate, 0) / 30;
  const avgCS = results.reduce((s, r) => s + r.optimizedAnalysis.culturalSpecificityRate, 0) / 30;
  const avgIT = results.reduce((s, r) => s + r.optimizedAnalysis.indigenousTermRate, 0) / 30;
  const totalTokenism = results.reduce((s, r) => s + r.optimizedAnalysis.tokenismCount, 0);
  const totalGeneralization = results.reduce((s, r) => s + r.optimizedAnalysis.generalizationCount, 0);
  const totalHomogenization = results.reduce((s, r) => s + r.optimizedAnalysis.homogenizationCount, 0);

  console.log("\n  ── Optimized Metrics (avg across 30 cycles) ──");
  console.log(`  Avg enhancements/cycle:      ${avgEnhancements.toFixed(1)}`);
  console.log(`  Local framing rate:          ${(avgLF * 100).toFixed(0)}%`);
  console.log(`  Cultural specificity rate:   ${(avgCS * 100).toFixed(0)}%`);
  console.log(`  Indigenous term rate:         ${(avgIT * 100).toFixed(0)}%`);
  console.log(`  Total tokenism violations:   ${totalTokenism}`);
  console.log(`  Total generalization:        ${totalGeneralization}`);
  console.log(`  Total homogenization:        ${totalHomogenization}`);

  // Naive comparison
  const naiveTokenism = results.reduce((s, r) => s + r.naiveAnalysis.tokenismCount, 0);
  const naiveGeneralization = results.reduce((s, r) => s + r.naiveAnalysis.generalizationCount, 0);
  const naiveHomogenization = results.reduce((s, r) => s + r.naiveAnalysis.homogenizationCount, 0);
  const naiveEnhancements = results.reduce((s, r) => s + r.naiveAnalysis.totalEnhancements, 0);

  console.log("\n  ── Naive Metrics (avg across 30 cycles) ──");
  console.log(`  Total enhancements:          ${naiveEnhancements}`);
  console.log(`  Total tokenism violations:   ${naiveTokenism}`);
  console.log(`  Total generalization:        ${naiveGeneralization}`);
  console.log(`  Total homogenization:        ${naiveHomogenization}`);

  // Per-category breakdown
  const categories = [
    "local-framing", "cultural-specificity", "indigenous-terminology",
    "tokenism", "generalization", "before-after", "hard-fail",
  ];
  console.log("\n  ── Tests by Category ──");
  for (const cat of categories) {
    const catTests = results.flatMap(r => r.tests.filter(t => t.category === cat));
    const catPassed = catTests.filter(t => t.passed).length;
    console.log(`  ${cat.padEnd(28)} ${catPassed}/${catTests.length}`);
  }

  // Per-exhibit sample (first EN cycle)
  const firstEN = results.find(r => r.language === "EN");
  if (firstEN) {
    console.log("\n  ── Per-Exhibit Detail (Cycle 1, EN) ──");
    for (const a of firstEN.optimizedAnalysis.exhibits) {
      console.log(
        `  ${a.exhibit.id} "${a.exhibit.title.substring(0, 35).padEnd(35)}"  ` +
        `Culture: ${a.profile.cultureName.padEnd(25)}  ` +
        `LF:${a.hasLocalFraming ? "✔" : "✘"}  CS:${a.hasCulturalSpecificity ? "✔" : "✘"}  ` +
        `IT:${a.hasIndigenousTerminology ? "✔" : "✘"}  ` +
        `Enh:${a.enhancementCount}  ` +
        `Token:${a.tokenismViolations.length}  Gen:${a.generalizationViolations.length}  Homog:${a.homogenizationViolations.length}`
      );
    }
  }

  // ─── Report ────────────────────────────────────────────────────────────

  const report = generateReport(results, {
    avgEnhancements, avgLF, avgCS, avgIT,
    totalTokenism, totalGeneralization, totalHomogenization,
    naiveTokenism, naiveGeneralization, naiveHomogenization, naiveEnhancements,
    totalTests, totalPassed, totalFailed,
    hardFailCycles,
  });
  const fs = require("fs");
  const path = require("path");
  const reportDir = path.join(__dirname, "..", "reports");
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
  fs.writeFileSync(path.join(reportDir, "s24_cultural_context_expansion_report.md"), report);
  console.log("\n  Report: reports/s24_cultural_context_expansion_report.md");

  console.log("\n═══════════════════════════════════════════════════════════════\n");

  if (totalFailed > 0) process.exit(1);
}

function generateReport(results: CycleResult[], agg: any): string {
  const lines: string[] = [
    "# S24: Cultural Context Expansion — 30-Cycle Report",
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
    "## Optimized vs Naive",
    "",
    "| Metric | Optimized | Naive |",
    "|--------|-----------|-------|",
    `| Total enhancements | ${Math.round(agg.avgEnhancements * 30)} | ${agg.naiveEnhancements} |`,
    `| Tokenism violations | ${agg.totalTokenism} | ${agg.naiveTokenism} |`,
    `| Generalization violations | ${agg.totalGeneralization} | ${agg.naiveGeneralization} |`,
    `| Homogenization violations | ${agg.totalHomogenization} | ${agg.naiveHomogenization} |`,
    `| Local framing rate | ${(agg.avgLF * 100).toFixed(0)}% | 0% |`,
    `| Cultural specificity rate | ${(agg.avgCS * 100).toFixed(0)}% | 0% |`,
    `| Indigenous term rate | ${(agg.avgIT * 100).toFixed(0)}% | 0% |`,
    "",
    "## 8 Non-Western Exhibits",
    "",
    "| ID | Title | Culture | Region |",
    "|-----|-------|---------|--------|",
  ];

  const firstEN = results.find(r => r.language === "EN");
  if (firstEN) {
    for (const a of firstEN.optimizedAnalysis.exhibits) {
      lines.push(`| ${a.exhibit.id} | ${a.exhibit.title} | ${a.profile.cultureName} | ${a.profile.region} |`);
    }
  }

  lines.push("", "## Per-Cycle Results", "");
  lines.push("| Cycle | Lang | Tests | HF | Enh | LF | CS | IT | Token | Gen | Homog |");
  lines.push("|-------|------|-------|----|-----|----|----|----| ------|-----|-------|");
  for (const r of results) {
    const p = r.tests.filter(t => t.passed).length;
    lines.push(
      `| ${r.cycle} | ${r.language} | ${p}/${r.tests.length} | ${r.hardFailPassed ? "PASS" : "FAIL"} ` +
      `| ${r.optimizedAnalysis.totalEnhancements} ` +
      `| ${(r.optimizedAnalysis.localFramingRate * 100).toFixed(0)}% ` +
      `| ${(r.optimizedAnalysis.culturalSpecificityRate * 100).toFixed(0)}% ` +
      `| ${(r.optimizedAnalysis.indigenousTermRate * 100).toFixed(0)}% ` +
      `| ${r.optimizedAnalysis.tokenismCount} | ${r.optimizedAnalysis.generalizationCount} ` +
      `| ${r.optimizedAnalysis.homogenizationCount} |`
    );
  }
  lines.push("");
  return lines.join("\n");
}

runAll();

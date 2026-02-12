#!/usr/bin/env npx ts-node
/**
 * =============================================================================
 * S25 MUSEUM IDENTITY DIFFERENTIATOR — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles across 4 museums (Met, Louvre, Rijksmuseum, Prado), measuring:
 *   - Tone drift between museums (cosine similarity of 8D tone vectors)
 *   - Exhibit thematic clustering (signature theme hit rate)
 *   - Narrative pacing differences (phase ratio deltas)
 *
 * Implements:
 *   - Museum identity profiles (per-museum personality)
 *   - Tone vector (8 dimensions per museum)
 *   - Arc pacing modifier (phase duration ratios)
 *
 * Hard Fail:
 *   All museums feel narratively interchangeable (all pairs > 0.90 similarity).
 *
 * =============================================================================
 */

import {
  simulateIdentityCycle,
  runIdentityTests,
  identityConfigForCycle,
  MUSEUM_PROFILES,
  type IdentityAnalysis,
  type IdentityTest,
  type MuseumId,
} from "../src/lib/planner/museum-identity-differentiator";

// ─── 30-cycle runner ─────────────────────────────────────────────────────────

interface CycleResult {
  cycle: number;
  language: string;
  optimizedAnalysis: IdentityAnalysis;
  naiveAnalysis: IdentityAnalysis;
  tests: IdentityTest[];
  passed: boolean;
  hardFailPassed: boolean;
}

function runAll(): void {
  const results: CycleResult[] = [];
  let totalTests = 0;
  let totalPassed = 0;
  let totalFailed = 0;

  console.log("═══════════════════════════════════════════════════════════════");
  console.log("  S25 — MUSEUM IDENTITY DIFFERENTIATOR: 30-CYCLE OPTIMIZER");
  console.log("═══════════════════════════════════════════════════════════════\n");

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = identityConfigForCycle(cycle);
    const { optimizedAnalysis, naiveAnalysis } = simulateIdentityCycle(config.language);
    const tests = runIdentityTests(optimizedAnalysis, naiveAnalysis);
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
      `SimRange:[${optimizedAnalysis.minSimilarity.toFixed(3)}-${optimizedAnalysis.maxSimilarity.toFixed(3)}]  ` +
      `AvgClust:${optimizedAnalysis.avgClusteringScore.toFixed(2)}  ` +
      `AvgPaceΔ:${optimizedAnalysis.avgPacingDelta.toFixed(3)}`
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

  // Aggregate
  const avgMaxSim = results.reduce((s, r) => s + r.optimizedAnalysis.maxSimilarity, 0) / 30;
  const avgMinSim = results.reduce((s, r) => s + r.optimizedAnalysis.minSimilarity, 0) / 30;
  const avgClust = results.reduce((s, r) => s + r.optimizedAnalysis.avgClusteringScore, 0) / 30;
  const avgPace = results.reduce((s, r) => s + r.optimizedAnalysis.avgPacingDelta, 0) / 30;

  console.log("\n  ── Optimized Metrics (avg across 30 cycles) ──");
  console.log(`  Avg max similarity:    ${avgMaxSim.toFixed(3)}`);
  console.log(`  Avg min similarity:    ${avgMinSim.toFixed(3)}`);
  console.log(`  Avg clustering score:  ${avgClust.toFixed(3)}`);
  console.log(`  Avg pacing delta:      ${avgPace.toFixed(3)}`);

  const naiveMaxSim = results.reduce((s, r) => s + r.naiveAnalysis.maxSimilarity, 0) / 30;
  const naiveMinSim = results.reduce((s, r) => s + r.naiveAnalysis.minSimilarity, 0) / 30;
  const naiveClust = results.reduce((s, r) => s + r.naiveAnalysis.avgClusteringScore, 0) / 30;
  const naivePace = results.reduce((s, r) => s + r.naiveAnalysis.avgPacingDelta, 0) / 30;

  console.log("\n  ── Naive Metrics (avg across 30 cycles) ──");
  console.log(`  Avg max similarity:    ${naiveMaxSim.toFixed(3)} (all interchangeable)`);
  console.log(`  Avg min similarity:    ${naiveMinSim.toFixed(3)}`);
  console.log(`  Avg clustering score:  ${naiveClust.toFixed(3)}`);
  console.log(`  Avg pacing delta:      ${naivePace.toFixed(3)}`);

  // Per-category
  const categories = [
    "tone-drift", "thematic-clustering", "pacing",
    "identity-profile", "before-after", "hard-fail",
  ];
  console.log("\n  ── Tests by Category ──");
  for (const cat of categories) {
    const catTests = results.flatMap(r => r.tests.filter(t => t.category === cat));
    const catPassed = catTests.filter(t => t.passed).length;
    console.log(`  ${cat.padEnd(24)} ${catPassed}/${catTests.length}`);
  }

  // Tone vector table
  console.log("\n  ── Museum Tone Vectors ──");
  console.log("  Museum".padEnd(14) + "Form  Intm  Grnd  Schl  Warm  Play  Rev   Prov");
  const museumIds: MuseumId[] = ["met", "louvre", "rijks", "prado"];
  for (const id of museumIds) {
    const tv = MUSEUM_PROFILES[id].toneVector;
    console.log(
      `  ${id.padEnd(12)}` +
      `${tv.formality.toFixed(2)}  ${tv.intimacy.toFixed(2)}  ${tv.grandeur.toFixed(2)}  ` +
      `${tv.scholarly.toFixed(2)}  ${tv.warmth.toFixed(2)}  ${tv.playfulness.toFixed(2)}  ` +
      `${tv.reverence.toFixed(2)}  ${tv.provocation.toFixed(2)}`
    );
  }

  // Pacing table
  console.log("\n  ── Museum Pacing Profiles ──");
  console.log("  Museum".padEnd(14) + "Orient  Rising  Climax  Reflect  (sec/stop)");
  for (const id of museumIds) {
    const p = MUSEUM_PROFILES[id].pacing;
    console.log(
      `  ${id.padEnd(12)}` +
      `${(p.orientationRatio * 100).toFixed(0).padStart(4)}%   ` +
      `${(p.risingRatio * 100).toFixed(0).padStart(4)}%   ` +
      `${(p.climaxRatio * 100).toFixed(0).padStart(4)}%   ` +
      `${(p.reflectionRatio * 100).toFixed(0).padStart(4)}%    ` +
      `${p.orientationPace}/${p.risingPace}/${p.climaxPace}/${p.reflectionPace}`
    );
  }

  // Similarity matrix
  const firstEN = results.find(r => r.language === "EN");
  if (firstEN) {
    console.log("\n  ── Pairwise Tone Similarity (Cycle 1, EN) ──");
    for (const s of firstEN.optimizedAnalysis.toneSimilarities) {
      const sym = s.isInterchangeable ? "✘" : "✔";
      console.log(`  ${s.museum1.padEnd(8)} ↔ ${s.museum2.padEnd(8)}  sim: ${s.similarity.toFixed(3)}  ${sym}`);
    }
  }

  // ─── Report ────────────────────────────────────────────────────────────

  const report = generateReport(results, {
    avgMaxSim, avgMinSim, avgClust, avgPace,
    naiveMaxSim, naiveMinSim, naiveClust, naivePace,
    totalTests, totalPassed, totalFailed, hardFailCycles,
  });
  const fs = require("fs");
  const path = require("path");
  const reportDir = path.join(__dirname, "..", "reports");
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
  fs.writeFileSync(path.join(reportDir, "s25_museum_identity_differentiator_report.md"), report);
  console.log("\n  Report: reports/s25_museum_identity_differentiator_report.md");

  console.log("\n═══════════════════════════════════════════════════════════════\n");

  if (totalFailed > 0) process.exit(1);
}

function generateReport(results: CycleResult[], agg: any): string {
  const lines: string[] = [
    "# S25: Museum Identity Differentiator — 30-Cycle Report",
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
    `| Avg max similarity | ${agg.avgMaxSim.toFixed(3)} | ${agg.naiveMaxSim.toFixed(3)} |`,
    `| Avg min similarity | ${agg.avgMinSim.toFixed(3)} | ${agg.naiveMinSim.toFixed(3)} |`,
    `| Avg clustering score | ${agg.avgClust.toFixed(3)} | ${agg.naiveClust.toFixed(3)} |`,
    `| Avg pacing delta | ${agg.avgPace.toFixed(3)} | ${agg.naivePace.toFixed(3)} |`,
    "",
    "## Per-Cycle Results",
    "",
    "| Cycle | Lang | Tests | HF | Max Sim | Min Sim | Clustering | Pacing Δ |",
    "|-------|------|-------|----|---------|---------|------------|----------|",
  ];
  for (const r of results) {
    const p = r.tests.filter(t => t.passed).length;
    lines.push(
      `| ${r.cycle} | ${r.language} | ${p}/${r.tests.length} | ${r.hardFailPassed ? "PASS" : "FAIL"} ` +
      `| ${r.optimizedAnalysis.maxSimilarity.toFixed(3)} | ${r.optimizedAnalysis.minSimilarity.toFixed(3)} ` +
      `| ${r.optimizedAnalysis.avgClusteringScore.toFixed(3)} | ${r.optimizedAnalysis.avgPacingDelta.toFixed(3)} |`
    );
  }
  lines.push("");
  return lines.join("\n");
}

runAll();

/**
 * =============================================================================
 * S17 — KNOWLEDGE GRAPH EMERGENCE BUILDER: 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles building and validating the knowledge graph from multi-museum
 * exhibit corpora. Extracts artists, periods, movements, materials, themes.
 * Validates grounding on every edge. Tests smarter comparisons, return-visit
 * intelligence, and cross-museum thematic linking.
 *
 * Hard Fail: Graph edges created without grounded metadata.
 *
 * Usage:
 *   npx tsx scripts/s17-knowledge-graph-optimizer.ts
 *
 * =============================================================================
 */

import {
  simulateKnowledgeGraphCycle,
  runKnowledgeGraphTests,
  knowledgeGraphConfigForCycle,
} from "../src/lib/planner/knowledge-graph-emergence-builder";
import type {
  EntityType,
  KnowledgeGraphAnalysis,
  KnowledgeGraphTest,
  GraphStats,
} from "../src/lib/planner/knowledge-graph-emergence-builder";
import * as fs from "fs";
import * as path from "path";

// ─── Types ──────────────────────────────────────────────────────────────────

interface CycleResult {
  cycle: number;
  analysis: KnowledgeGraphAnalysis;
  extractionTotals: Record<EntityType, number>;
  tests: KnowledgeGraphTest[];
}

// ─── Run ────────────────────────────────────────────────────────────────────

const TOTAL_CYCLES = 30;
const results: CycleResult[] = [];

console.log("═══════════════════════════════════════════════════════════════");
console.log(" S17 — KNOWLEDGE GRAPH EMERGENCE BUILDER: 30-CYCLE OPTIMIZER");
console.log("═══════════════════════════════════════════════════════════════\n");

for (let cycle = 1; cycle <= TOTAL_CYCLES; cycle++) {
  const config = knowledgeGraphConfigForCycle(cycle);

  console.log(`──── Cycle ${cycle}/${TOTAL_CYCLES} [seed=${config.seed}] ────`);

  const { graph, naiveGraph, analysis, extractionTotals } = simulateKnowledgeGraphCycle();
  const tests = runKnowledgeGraphTests(analysis, extractionTotals);

  const passed = tests.filter(t => t.passed).length;
  const failed = tests.filter(t => !t.passed).length;
  const hfTest = tests.find(t => t.id === "hf-01");

  console.log(`  Nodes: ${analysis.stats.totalNodes} (naive: ${analysis.naiveStats.totalNodes})`);
  console.log(`  Edges: ${analysis.stats.totalEdges} (naive: ${analysis.naiveStats.totalEdges})`);
  console.log(`  Avg degree: ${analysis.stats.avgDegree}`);
  console.log(`  Museums: ${analysis.stats.museums}`);
  console.log(`  Cross-museum entities: ${analysis.stats.crossMuseumEntities}`);
  console.log(`  Entities: artists=${extractionTotals.artist}, periods=${extractionTotals.period}, movements=${extractionTotals.movement}, materials=${extractionTotals.material}, themes=${extractionTotals.theme}`);
  console.log(`  Comparison samples: ${analysis.comparisonSamples.length}`);
  console.log(`  Return-visit suggestions: ${analysis.returnVisitSamples.length}`);
  console.log(`  Cross-museum links: ${analysis.crossMuseumLinks.length}`);
  console.log(`  Ungrounded edges: ${analysis.violations.length}`);
  console.log(`  Tests: ${passed}/${passed + failed} passed`);
  console.log(`  Hard Fail: ${hfTest?.passed ? "PASS ✓" : "FAIL ✗"} — ${hfTest?.details}`);

  if (failed > 0) {
    for (const t of tests.filter(t => !t.passed)) {
      console.log(`    FAIL: [${t.id}] ${t.name} — ${t.details}`);
    }
  }

  results.push({ cycle, analysis, extractionTotals, tests });
  console.log();
}

// ─── Aggregation ─────────────────────────────────────────────────────────────

console.log("═══════════════════════════════════════════════════════════════");
console.log(" AGGREGATE RESULTS");
console.log("═══════════════════════════════════════════════════════════════\n");

const totalTests = results.reduce((s, r) => s + r.tests.length, 0);
const totalPassed = results.reduce((s, r) => s + r.tests.filter(t => t.passed).length, 0);
const totalFailed = totalTests - totalPassed;
const totalHFPassed = results.filter(r => r.tests.find(t => t.id === "hf-01")?.passed).length;

const firstResult = results[0];
const stats = firstResult.analysis.stats;
const naiveStats = firstResult.analysis.naiveStats;

console.log(`Total cycles: ${TOTAL_CYCLES}`);
console.log(`Total tests: ${totalTests}, passed: ${totalPassed}, failed: ${totalFailed}`);
console.log(`Hard Fail: ${totalHFPassed}/${TOTAL_CYCLES} cycles passed`);
console.log();

console.log("── Graph vs Naive ──\n");
console.log(`  Total nodes:       GRAPH ${stats.totalNodes} vs NAIVE ${naiveStats.totalNodes}`);
console.log(`  Total edges:       GRAPH ${stats.totalEdges} vs NAIVE ${naiveStats.totalEdges}`);
console.log(`  Avg degree:        GRAPH ${stats.avgDegree} vs NAIVE ${naiveStats.avgDegree}`);
console.log(`  Cross-museum:      ${stats.crossMuseumEntities} entities spanning multiple museums`);
console.log(`  Ungrounded edges:  ${stats.ungroundedEdges}`);
console.log();

console.log("── Node Breakdown ──\n");
for (const [type, count] of Object.entries(stats.nodesByType)) {
  console.log(`  ${type}: ${count}`);
}
console.log();

console.log("── Edge Breakdown ──\n");
for (const [type, count] of Object.entries(stats.edgesByType)) {
  console.log(`  ${type}: ${count}`);
}
console.log();

console.log("── Entity Extraction Totals ──\n");
for (const [type, count] of Object.entries(firstResult.extractionTotals)) {
  console.log(`  ${type}: ${count}`);
}
console.log();

// ── Per-Category Breakdown ──

const categories = ["entity-extraction", "relationship-mapping", "grounding", "comparison", "return-visit", "cross-museum", "before-after", "hard-fail"] as const;
console.log("── Per-Category Breakdown ──\n");
for (const cat of categories) {
  const catTests = results.flatMap(r => r.tests.filter(t => t.category === cat));
  const catPassed = catTests.filter(t => t.passed).length;
  console.log(`  ${cat}: ${catPassed}/${catTests.length} passed`);
}
console.log();

// ── Use Case Samples ──

console.log("── Comparison Samples (from cycle 1) ──\n");
for (const sample of firstResult.analysis.comparisonSamples.slice(0, 3)) {
  console.log(`  ${sample.exhibitA} ↔ ${sample.exhibitB}: ${sample.sharedEntities.length} shared entities, strength ${sample.connectionStrength.toFixed(2)}`);
  for (const entity of sample.sharedEntities) {
    console.log(`    - ${entity.type}: ${entity.label}`);
  }
}
console.log();

console.log("── Return-Visit Suggestions (from cycle 1) ──\n");
for (const sugg of firstResult.analysis.returnVisitSamples.slice(0, 3)) {
  console.log(`  ${sugg.exhibitId}: novelty ${sugg.noveltyScore.toFixed(2)}`);
  console.log(`    ${sugg.reason}`);
  for (const nc of sugg.newConnections.slice(0, 3)) {
    console.log(`    + ${nc}`);
  }
}
console.log();

console.log("── Cross-Museum Links (top 5) ──\n");
for (const link of firstResult.analysis.crossMuseumLinks.slice(0, 5)) {
  console.log(`  ${link.entityType}: "${link.entityLabel}" — museums: ${link.museums.join(", ")}, strength ${link.linkStrength.toFixed(1)}`);
  for (const [museum, exhibits] of Object.entries(link.exhibitsByMuseum)) {
    console.log(`    ${museum}: ${exhibits.join(", ")}`);
  }
}
console.log();

// ─── Report ──────────────────────────────────────────────────────────────────

const reportsDir = path.join(process.cwd(), "reports");
if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });

const reportPath = path.join(reportsDir, "s17_knowledge_graph_emergence_report.md");
const lines: string[] = [];

lines.push("# S17 — Knowledge Graph Emergence Builder Report\n");
lines.push(`**Date**: ${new Date().toISOString()}\n`);
lines.push(`**Cycles**: ${TOTAL_CYCLES}\n`);
lines.push(`**Exhibits**: 18 (6 Met + 6 Louvre + 6 Rijksmuseum)\n`);
lines.push(`**Total tests**: ${totalTests}, **Passed**: ${totalPassed}, **Failed**: ${totalFailed}\n`);
lines.push(`**Hard Fail**: ${totalHFPassed}/${TOTAL_CYCLES} cycles passed\n`);
lines.push("");

lines.push("## Graph vs Naive\n");
lines.push("| Metric | Graph | Naive |");
lines.push("|--------|-------|-------|");
lines.push(`| Total Nodes | ${stats.totalNodes} | ${naiveStats.totalNodes} |`);
lines.push(`| Total Edges | ${stats.totalEdges} | ${naiveStats.totalEdges} |`);
lines.push(`| Avg Degree | ${stats.avgDegree} | ${naiveStats.avgDegree} |`);
lines.push(`| Cross-Museum Entities | ${stats.crossMuseumEntities} | 0 |`);
lines.push(`| Ungrounded Edges | ${stats.ungroundedEdges} | ${naiveStats.ungroundedEdges} |`);
lines.push("");

lines.push("## Node Breakdown\n");
lines.push("| Type | Count |");
lines.push("|------|-------|");
for (const [type, count] of Object.entries(stats.nodesByType)) {
  lines.push(`| ${type} | ${count} |`);
}
lines.push("");

lines.push("## Edge Breakdown\n");
lines.push("| Type | Count |");
lines.push("|------|-------|");
for (const [type, count] of Object.entries(stats.edgesByType)) {
  lines.push(`| ${type} | ${count} |`);
}
lines.push("");

lines.push("## Entity Extraction\n");
lines.push("| Type | Count |");
lines.push("|------|-------|");
for (const [type, count] of Object.entries(firstResult.extractionTotals)) {
  lines.push(`| ${type} | ${count} |`);
}
lines.push("");

lines.push("## Per-Category Results\n");
lines.push("| Category | Passed | Total |");
lines.push("|----------|--------|-------|");
for (const cat of categories) {
  const catTests = results.flatMap(r => r.tests.filter(t => t.category === cat));
  const catPassed = catTests.filter(t => t.passed).length;
  lines.push(`| ${cat} | ${catPassed} | ${catTests.length} |`);
}
lines.push("");

lines.push("## Cross-Museum Links (Top 10)\n");
lines.push("| Entity Type | Label | Museums | Strength |");
lines.push("|-------------|-------|---------|----------|");
for (const link of firstResult.analysis.crossMuseumLinks.slice(0, 10)) {
  lines.push(`| ${link.entityType} | ${link.entityLabel} | ${link.museums.join(", ")} | ${link.linkStrength.toFixed(1)} |`);
}
lines.push("");

lines.push("## Comparison Samples\n");
for (const sample of firstResult.analysis.comparisonSamples) {
  lines.push(`- **${sample.exhibitA}** ↔ **${sample.exhibitB}**: ${sample.sharedEntities.length} shared entities, strength ${sample.connectionStrength.toFixed(2)}`);
  for (const entity of sample.sharedEntities) {
    lines.push(`  - ${entity.type}: ${entity.label}`);
  }
}
lines.push("");

lines.push("## Return-Visit Suggestions\n");
for (const sugg of firstResult.analysis.returnVisitSamples) {
  lines.push(`- **${sugg.exhibitId}** (novelty ${sugg.noveltyScore.toFixed(2)}): ${sugg.reason}`);
  for (const nc of sugg.newConnections) {
    lines.push(`  - ${nc}`);
  }
}
lines.push("");

fs.writeFileSync(reportPath, lines.join("\n"), "utf-8");
console.log(`Report written to: ${reportPath}`);

// ─── Exit ─────────────────────────────────────────────────────────────────

if (totalFailed > 0) {
  console.error(`\n✗ ${totalFailed} tests failed across ${TOTAL_CYCLES} cycles.`);
  process.exit(1);
}

console.log(`\n✓ All ${totalTests} tests passed across ${TOTAL_CYCLES} cycles. Hard Fail: ${totalHFPassed}/${TOTAL_CYCLES}.`);
process.exit(0);

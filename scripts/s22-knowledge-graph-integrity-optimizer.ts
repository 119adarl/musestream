#!/usr/bin/env ts-node
/**
 * =============================================================================
 * S22 — KNOWLEDGE GRAPH INTEGRITY & EXPANSION — 30-CYCLE OPTIMIZER
 * =============================================================================
 *
 * Runs 30 cycles validating graph integrity (orphan nodes, cyclical
 * contradictions, duplicate aliases), adding synonym resolution and movement
 * hierarchy, and stress-testing cross-museum traversal queries.
 *
 * Hard Fail: Graph relationships inferred without grounded metadata.
 *
 * =============================================================================
 */

import {
  simulateIntegrityCycle,
  runIntegrityTests,
} from "../src/lib/planner/knowledge-graph-integrity-expansion";
import type {
  IntegrityTest,
  IntegrityAnalysis,
} from "../src/lib/planner/knowledge-graph-integrity-expansion";
import * as fs from "fs";
import * as path from "path";

// ── helpers ──────────────────────────────────────────────────────────────────

function pad(s: string, n: number): string { return s.padEnd(n); }
function rpad(s: string, n: number): string { return s.padStart(n); }

// ── main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log("=".repeat(80));
  console.log("  S22 — KNOWLEDGE GRAPH INTEGRITY & EXPANSION — 30-CYCLE OPTIMIZER");
  console.log("=".repeat(80));
  console.log();

  const TOTAL_CYCLES = 30;

  // Accumulators
  let totalTests = 0;
  let totalPassed = 0;
  let totalFailed = 0;
  let totalHardFailViolations = 0;
  let totalOrphansDetected = 0;
  let totalContradictions = 0;
  let totalDuplicates = 0;
  let totalMerges = 0;
  let totalHierarchyEdges = 0;
  let totalTraversalPassed = 0;
  let totalTraversalTotal = 0;
  let totalGroundingViolations = 0;

  const cycleResults: Array<{
    cycle: number;
    tests: IntegrityTest[];
    analysis: IntegrityAnalysis;
  }> = [];

  // ── Run 30 cycles ──────────────────────────────────────────────

  for (let cycle = 1; cycle <= TOTAL_CYCLES; cycle++) {
    const { analysis, naiveOrphans, naiveDuplicates, naiveGroundingViolations } =
      simulateIntegrityCycle();

    const tests = runIntegrityTests(analysis, naiveOrphans, naiveDuplicates, naiveGroundingViolations);

    // Accumulate
    const passed = tests.filter(t => t.passed).length;
    const failed = tests.filter(t => !t.passed).length;
    totalTests += tests.length;
    totalPassed += passed;
    totalFailed += failed;
    totalOrphansDetected += analysis.orphanNodes.length;
    totalContradictions += analysis.cyclicalContradictions.length;
    totalDuplicates += analysis.duplicateAliases.length;
    totalMerges += analysis.synonymMerges.length;
    totalHierarchyEdges += analysis.hierarchyEdgesAdded;
    totalGroundingViolations += analysis.groundingViolations.length;

    const qPassed = analysis.traversalQueries.filter(q => q.passed).length;
    totalTraversalPassed += qPassed;
    totalTraversalTotal += analysis.traversalQueries.length;

    if (!analysis.hardFailPassed) totalHardFailViolations++;

    cycleResults.push({ cycle, tests, analysis });

    // Print cycle summary
    const status = failed === 0 ? "PASS" : "FAIL";
    const hfStatus = analysis.hardFailPassed ? "PASS" : "HARD FAIL";
    console.log(
      `  Cycle ${rpad(String(cycle), 2)} | ` +
      `${status} (${passed}/${tests.length}) | ` +
      `Nodes: ${analysis.stats.totalNodes} | ` +
      `Edges: ${analysis.stats.totalEdges} | ` +
      `Orphans: ${analysis.orphanNodes.length} | ` +
      `Contradictions: ${analysis.cyclicalContradictions.length} | ` +
      `Aliases: ${analysis.duplicateAliases.length} merged | ` +
      `Hierarchy: +${analysis.hierarchyEdgesAdded} | ` +
      `Traversal: ${qPassed}/${analysis.traversalQueries.length} | ` +
      `${hfStatus}`
    );

    // Print failing tests
    for (const t of tests.filter(t => !t.passed)) {
      console.log(`    ✗ ${t.id}: ${t.name} — ${t.details}`);
    }
  }

  // ── Summary ────────────────────────────────────────────────────

  console.log();
  console.log("=".repeat(80));
  console.log("  AGGREGATE RESULTS");
  console.log("=".repeat(80));
  console.log();

  console.log(`  Total cycles:               ${TOTAL_CYCLES}`);
  console.log(`  Total tests:                ${totalTests}`);
  console.log(`  Tests passed:               ${totalPassed}`);
  console.log(`  Tests failed:               ${totalFailed}`);
  console.log(`  Hard Fail violations:       ${totalHardFailViolations}`);
  console.log();

  console.log("  ── Integrity Checks ───────────────────────────────────────");
  console.log(`  Orphans detected:           ${totalOrphansDetected}`);
  console.log(`  Cyclical contradictions:    ${totalContradictions}`);
  console.log(`  Duplicate aliases:          ${totalDuplicates}`);
  console.log(`  Synonym merges:             ${totalMerges}`);
  console.log(`  Hierarchy edges added:      ${totalHierarchyEdges}`);
  console.log(`  Grounding violations:       ${totalGroundingViolations}`);
  console.log(`  Traversal queries:          ${totalTraversalPassed}/${totalTraversalTotal} passed`);
  console.log();

  // ── Test category breakdown ────────────────────────────────────

  const categories = [
    "orphan-nodes", "cyclical-contradictions", "duplicate-aliases",
    "synonym-resolution", "movement-hierarchy", "cross-museum-traversal",
    "before-after", "hard-fail",
  ];
  console.log("  ── Test Categories ────────────────────────────────────────");
  for (const cat of categories) {
    const catTests = cycleResults.flatMap(c => c.tests.filter(t => t.category === cat));
    const catPassed = catTests.filter(t => t.passed).length;
    console.log(`  ${pad(cat, 26)}: ${catPassed}/${catTests.length} (${catTests.length > 0 ? Math.round(catPassed / catTests.length * 100) : 0}%)`);
  }
  console.log();

  // ── Sample traversal details (first cycle) ─────────────────────

  if (cycleResults.length > 0) {
    const first = cycleResults[0];
    console.log("  ── Sample Traversal Queries (Cycle 1) ─────────────────────");
    for (const q of first.analysis.traversalQueries) {
      console.log(`  ${q.passed ? "✓" : "✗"} ${q.name}`);
      console.log(`    Results: ${q.resultCount}, Museums: [${q.museums.join(", ")}], Hops: ${q.hops}`);
    }
    console.log();
  }

  // ── Generate Report ────────────────────────────────────────────

  const reportsDir = path.join(__dirname, "..", "reports");
  if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });

  const reportLines: string[] = [
    "# S22 — Knowledge Graph Integrity & Expansion — Optimizer Report",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    "## Summary",
    "",
    `| Metric | Value |`,
    `|--------|-------|`,
    `| Total cycles | ${TOTAL_CYCLES} |`,
    `| Total tests | ${totalTests} |`,
    `| Tests passed | ${totalPassed} |`,
    `| Tests failed | ${totalFailed} |`,
    `| Hard Fail violations | ${totalHardFailViolations} |`,
    `| Orphans detected | ${totalOrphansDetected} |`,
    `| Cyclical contradictions | ${totalContradictions} |`,
    `| Duplicate aliases | ${totalDuplicates} |`,
    `| Synonym merges | ${totalMerges} |`,
    `| Hierarchy edges added | ${totalHierarchyEdges} |`,
    `| Grounding violations | ${totalGroundingViolations} |`,
    `| Traversal queries | ${totalTraversalPassed}/${totalTraversalTotal} |`,
    "",
    "## Test Categories",
    "",
    `| Category | Passed | Total | Rate |`,
    `|----------|--------|-------|------|`,
    ...categories.map(cat => {
      const catTests = cycleResults.flatMap(c => c.tests.filter(t => t.category === cat));
      const catPassed = catTests.filter(t => t.passed).length;
      return `| ${cat} | ${catPassed} | ${catTests.length} | ${catTests.length > 0 ? Math.round(catPassed / catTests.length * 100) : 0}% |`;
    }),
    "",
    "## Per-Cycle Details",
    "",
  ];

  for (const cr of cycleResults) {
    reportLines.push(`### Cycle ${cr.cycle}`);
    reportLines.push("");
    reportLines.push(`- Nodes: ${cr.analysis.stats.totalNodes}, Edges: ${cr.analysis.stats.totalEdges}`);
    reportLines.push(`- Orphans: ${cr.analysis.orphanNodes.length}, Contradictions: ${cr.analysis.cyclicalContradictions.length}`);
    reportLines.push(`- Aliases: ${cr.analysis.duplicateAliases.length}, Merges: ${cr.analysis.synonymMerges.length}`);
    reportLines.push(`- Hierarchy: +${cr.analysis.hierarchyEdgesAdded}`);
    reportLines.push(`- Hard Fail: ${cr.analysis.hardFailPassed ? "PASS" : "FAIL"}`);
    reportLines.push("");
    reportLines.push("| Test | Status | Details |");
    reportLines.push("|------|--------|---------|");
    for (const t of cr.tests) {
      reportLines.push(`| ${t.id}: ${t.name} | ${t.passed ? "PASS" : "FAIL"} | ${t.details} |`);
    }
    reportLines.push("");
  }

  const reportPath = path.join(reportsDir, "s22_knowledge_graph_integrity_report.md");
  fs.writeFileSync(reportPath, reportLines.join("\n"), "utf8");
  console.log(`  Report written to: ${reportPath}`);
  console.log();

  // ── Final verdict ──────────────────────────────────────────────

  if (totalFailed === 0 && totalHardFailViolations === 0) {
    console.log("  ✓ ALL TESTS PASSED — HARD FAIL: PASS");
  } else {
    console.log(`  ✗ FAILURES DETECTED: ${totalFailed} test(s) failed, ${totalHardFailViolations} Hard Fail violation(s)`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});

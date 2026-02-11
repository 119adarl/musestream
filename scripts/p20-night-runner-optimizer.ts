#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent P20: Night Runner Orchestrator — 30-Cycle Optimizer
 * =============================================================================
 *
 * Runs 30 cycles simulating the full orchestration of all 19 agents.
 * Each cycle tests different scenarios:
 *   - Clean run (all agents pass)
 *   - Failure injection at various phases
 *   - Halt-on-failure verification
 *   - Checkpoint validation
 *
 * Output: reports/p20_night_runner_report.md (the FINAL summary report)
 *
 * Hard Fail: any run that proceeds after invariant test failure.
 */

import {
  computeExecutionOrder,
  runOrchestration,
  runCheckpoint,
  runOrchestratorTests,
  simulateAgentRun,
  AGENT_REGISTRY,
  PHASE_LABELS,
  type OrchestrationRun,
  type OrchestratorTest,
  type Phase,
} from "../src/lib/planner/night-runner-orchestrator";
import * as fs from "fs";
import * as path from "path";

// =============================================================================
// CYCLE SCENARIOS
// =============================================================================

interface CycleScenario {
  name: string;
  /** Agent ID to inject failure at, or null for clean run */
  injectFailureAt: string | null;
  expectHalt: boolean;
  expectPhase: Phase | null;
}

function scenarioForCycle(cycle: number): CycleScenario {
  // Cycles 1-10: Clean runs (verify all pass)
  // Cycles 11-15: Inject failure in Phase 1 agents
  // Cycles 16-20: Inject failure in Phase 2 agents
  // Cycles 21-24: Inject failure in Phase 3 agents
  // Cycles 25-28: Inject failure in Phase 4 agents
  // Cycle 29: Inject failure in Phase 5 (P19)
  // Cycle 30: Final clean run (verify recovery)

  if (cycle <= 10 || cycle === 30) {
    return { name: "clean-run", injectFailureAt: null, expectHalt: false, expectPhase: null };
  }

  const failureTargets: Array<{ id: string; phase: Phase }> = [
    // Phase 1 failures (cycles 11-15)
    { id: "P1", phase: 1 }, { id: "P10", phase: 1 }, { id: "P11", phase: 1 },
    { id: "P12", phase: 1 }, { id: "P1", phase: 1 },
    // Phase 2 failures (cycles 16-20)
    { id: "P2", phase: 2 }, { id: "P3", phase: 2 }, { id: "P5", phase: 2 },
    { id: "P13", phase: 2 }, { id: "P4", phase: 2 },
    // Phase 3 failures (cycles 21-24)
    { id: "P6", phase: 3 }, { id: "P7", phase: 3 }, { id: "P8", phase: 3 },
    { id: "P9", phase: 3 },
    // Phase 4 failures (cycles 25-28)
    { id: "P14", phase: 4 }, { id: "P15", phase: 4 }, { id: "P17", phase: 4 },
    { id: "P18", phase: 4 },
    // Phase 5 failure (cycle 29)
    { id: "P19", phase: 5 },
  ];

  const idx = cycle - 11;
  if (idx >= 0 && idx < failureTargets.length) {
    const target = failureTargets[idx];
    return {
      name: `fail-${target.id}`,
      injectFailureAt: target.id,
      expectHalt: true,
      expectPhase: target.phase,
    };
  }

  return { name: "clean-run", injectFailureAt: null, expectHalt: false, expectPhase: null };
}

// =============================================================================
// CYCLE RUNNER
// =============================================================================

interface CycleResult {
  cycle: number;
  scenario: CycleScenario;
  run: OrchestrationRun;
  tests: OrchestratorTest[];
  allPassed: boolean;
  correctBehavior: boolean; // Did it halt/not-halt as expected?
}

function runCycle(cycle: number): CycleResult {
  const scenario = scenarioForCycle(cycle);

  const run = runOrchestration({
    haltOnFailure: true,
    injectFailureAt: scenario.injectFailureAt ?? undefined,
  });

  // Always produce both a clean run and a halted run for testing
  const cleanRun = scenario.injectFailureAt
    ? runOrchestration({ haltOnFailure: true })
    : run;

  // For clean scenarios, create a separate halted run to verify halt behavior
  const haltedRun = scenario.injectFailureAt
    ? run
    : runOrchestration({ haltOnFailure: true, injectFailureAt: "P1" });

  const tests = runOrchestratorTests(cleanRun, haltedRun);

  const allPassed = tests.every(t => t.passed);

  // Check if behavior matches expectation
  let correctBehavior: boolean;
  if (scenario.expectHalt) {
    correctBehavior = run.haltedAtPhase === scenario.expectPhase;
  } else {
    correctBehavior = run.success && run.haltedAtPhase === null;
  }

  return { cycle, scenario, run, tests, allPassed, correctBehavior };
}

// =============================================================================
// MAIN
// =============================================================================

function main() {
  console.log("═══════════════════════════════════════════════════════════════");
  console.log("  P20: Night Runner Orchestrator — 30-Cycle Optimizer");
  console.log("═══════════════════════════════════════════════════════════════\n");

  // Show execution order first
  const order = computeExecutionOrder();
  console.log("Execution Order:");
  for (const agent of order) {
    console.log(`  Phase ${agent.phase} | ${agent.id.padEnd(4)} ${agent.name}`);
  }
  console.log();

  const results: CycleResult[] = [];

  for (let cycle = 1; cycle <= 30; cycle++) {
    const result = runCycle(cycle);
    results.push(result);

    const { scenario, run, tests, allPassed, correctBehavior } = result;
    const passedCount = tests.filter(t => t.passed).length;
    const failedCount = tests.length - passedCount;

    const statusIcon = correctBehavior ? "✅" : "❌";
    const haltInfo = run.haltedAtPhase !== null
      ? `HALTED@Phase${run.haltedAtPhase}`
      : `${run.summary.phasesCompleted}/5 phases`;

    console.log(
      `Cycle ${String(cycle).padStart(2)}: ${statusIcon} ` +
      `[${scenario.name.padEnd(12)}] ` +
      `Agents: ${run.agentResults.length}/${AGENT_REGISTRY.length} ` +
      `${haltInfo} ` +
      `Tests: ${passedCount}/${tests.length} ` +
      `HF: ${run.proceededAfterFailure ? "❌ VIOLATION" : "✅"}` +
      (failedCount > 0 ? ` | FAILED: ${tests.filter(t => !t.passed).map(t => t.id).join(", ")}` : ""),
    );
  }

  // =============================================================================
  // AGGREGATE STATS
  // =============================================================================

  const cleanCycles = results.filter(r => !r.scenario.expectHalt);
  const haltCycles = results.filter(r => r.scenario.expectHalt);
  const allCorrect = results.every(r => r.correctBehavior);

  // Unique test IDs — use first occurrence of each
  const uniqueTests = new Map<string, OrchestratorTest>();
  for (const r of results) {
    for (const t of r.tests) {
      if (!uniqueTests.has(t.id)) uniqueTests.set(t.id, t);
    }
  }

  // Total tests across all cycles
  const totalTests = results.reduce((sum, r) => sum + r.tests.length, 0);
  const totalPassed = results.reduce((sum, r) => sum + r.tests.filter(t => t.passed).length, 0);

  // Category breakdown
  const categories = ["execution-order", "checkpoints", "halt-on-failure", "completeness", "hard-fail"] as const;
  const categoryStats = categories.map(cat => {
    const catTests = results.flatMap(r => r.tests.filter(t => t.category === cat));
    const catPassed = catTests.filter(t => t.passed).length;
    return { category: cat, total: catTests.length, passed: catPassed, rate: catTests.length > 0 ? catPassed / catTests.length : 1 };
  });

  // Hard fail: did ANY cycle proceed after failure?
  const anyProceededAfterFailure = results.some(r => r.run.proceededAfterFailure);

  console.log("\n═══════════════════════════════════════════════════════════════");
  console.log("  AGGREGATE RESULTS");
  console.log("═══════════════════════════════════════════════════════════════\n");

  console.log(`Total Tests:         ${totalTests}`);
  console.log(`Passed:              ${totalPassed} (${(totalPassed / totalTests * 100).toFixed(1)}%)`);
  console.log(`Failed:              ${totalTests - totalPassed}`);
  console.log(`Clean Cycles:        ${cleanCycles.length} (all pass: ${cleanCycles.every(r => r.run.success)})`);
  console.log(`Halt Cycles:         ${haltCycles.length} (all halt correctly: ${haltCycles.every(r => r.correctBehavior)})`);
  console.log(`Correct Behavior:    ${allCorrect ? "ALL 30/30" : "SOME INCORRECT"}`);
  console.log(`Hard Fail:           ${anyProceededAfterFailure ? "❌ VIOLATED" : "✅ NEVER proceeded after failure"}`);

  console.log("\nCategory Breakdown:");
  for (const cat of categoryStats) {
    console.log(`  ${cat.category.padEnd(22)} ${cat.passed}/${cat.total} (${(cat.rate * 100).toFixed(1)}%)`);
  }

  // =============================================================================
  // GENERATE FINAL REPORT
  // =============================================================================

  const reportDir = path.join(__dirname, "..", "reports");
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });

  const reportLines: string[] = [];
  const w = (line: string = "") => reportLines.push(line);

  w("# P20: Night Runner Orchestrator — Final Summary Report");
  w();
  w(`> Generated: ${new Date().toISOString()}`);
  w();

  // ─── HARD FAIL ───────────────────────────────────────────────────
  w("## Hard Fail Status");
  w();
  w(`| Condition | Status |`);
  w(`|-----------|--------|`);
  w(`| Never proceeds after invariant failure | ${anyProceededAfterFailure ? "❌ VIOLATED" : "✅ PASS"} |`);
  w(`| Halt-on-failure tested ${haltCycles.length} times | ${haltCycles.every(r => r.correctBehavior) ? "✅ All correct" : "❌ Some incorrect"} |`);
  w(`| Clean runs succeed (${cleanCycles.length} cycles) | ${cleanCycles.every(r => r.run.success) ? "✅ All pass" : "❌ Some fail"} |`);
  w();

  // ─── EXECUTION ORDER ────────────────────────────────────────────
  w("## Execution Order");
  w();
  w("Agents run in 5 phases, ordered by dependency:");
  w();
  w("| Phase | Category | Agents | Description |");
  w("|-------|----------|--------|-------------|");
  for (const phase of [1, 2, 3, 4, 5] as Phase[]) {
    const phaseAgents = order.filter(a => a.phase === phase);
    const cat = phaseAgents[0]?.category ?? "unknown";
    w(`| ${phase} — ${PHASE_LABELS[phase]} | ${cat} | ${phaseAgents.map(a => a.id).join(", ")} | ${phaseAgents.map(a => a.name).join("; ")} |`);
  }
  w();
  w("### Dependency Graph");
  w();
  w("```");
  for (const agent of order) {
    const deps = agent.dependencies.length > 0 ? ` ← [${agent.dependencies.join(", ")}]` : "";
    w(`  ${agent.id.padEnd(4)} ${agent.name.padEnd(42)}${deps}`);
  }
  w("```");
  w();

  // ─── CHECKPOINTS ─────────────────────────────────────────────────
  w("## Checkpoints");
  w();
  w("After each phase, invariant + regression gates run:");
  w();
  w("| Checkpoint | Invariants | Regressions | Gate |");
  w("|------------|-----------|-------------|------|");

  // Use the clean run from cycle 1 for checkpoint details
  const cleanRun = results[0].run;
  for (const cp of cleanRun.checkpoints) {
    const inv = cp.invariants.passed ? "✅" : "❌";
    const reg = cp.regressions.passed ? "✅" : "❌";
    const gate = cp.passed ? "✅ PASS" : "❌ HALT";
    w(`| After Phase ${cp.afterPhase} (${PHASE_LABELS[cp.afterPhase]}) | ${inv} ${cp.invariants.passedChecks}/${cp.invariants.totalChecks} | ${reg} ${cp.regressions.passedChecks}/${cp.regressions.totalChecks} | ${gate} |`);
  }
  w();
  w("### Invariant Checks (per phase)");
  w();
  w("1. **INV-COMPLETE** — All agents in phase completed successfully");
  w("2. **INV-HARDFAIL** — All agents' Hard Fail conditions passed");
  w("3. **INV-PASSRATE** — Test pass rate >= 95% across the phase");
  w("4. **INV-NOTESTS** — No agent ran with zero tests");
  w("5. **INV-PHASE** — Phase-specific invariants (data integrity, no English leaks, etc.)");
  w();
  w("### Regression Checks (per phase)");
  w();
  w("1. **REG-DEGRADED** — No previous-phase agents degraded");
  w("2. **REG-HARDFAIL** — No new Hard Fail violations in previous agents");
  w("3. **REG-COVERAGE** — Total test count didn't decrease");
  w();

  // ─── DIFFS SUMMARY ──────────────────────────────────────────────
  w("## Diffs Summary");
  w();
  w(`Total files created: ${AGENT_REGISTRY.length * 2} (${AGENT_REGISTRY.length} modules + ${AGENT_REGISTRY.length} scripts)`);
  w(`Files modified: 2 (index.ts barrel + planner-main.ts imports)`);
  w(`Reports generated: ${AGENT_REGISTRY.length}`);
  w();
  w("| Agent | Module | Script | Report |");
  w("|-------|--------|--------|--------|");
  for (const agent of AGENT_REGISTRY) {
    w(`| ${agent.id} | \`${agent.modulePath.split("/").pop()}\` | \`${agent.scriptPath.split("/").pop()}\` | \`${agent.reportPath.split("/").pop()}\` |`);
  }
  w();

  // ─── QUALITY IMPROVEMENTS ───────────────────────────────────────
  w("## Quality Improvements");
  w();
  w("| Agent | Metric | Before | After |");
  w("|-------|--------|--------|-------|");
  for (const imp of cleanRun.summary.qualityImprovements) {
    w(`| ${imp.agentId} | ${imp.description} | ${imp.before} | ${imp.after} |`);
  }
  w();

  // ─── HARD FAIL CONDITIONS ───────────────────────────────────────
  w("## Hard Fail Conditions (All 19 Agents)");
  w();
  w("| Agent | Hard Fail Condition | Status |");
  w("|-------|-------------------|--------|");
  for (const agent of AGENT_REGISTRY) {
    const result = cleanRun.agentResults.find(r => r.agentId === agent.id);
    const status = result?.hardFailPassed ? "✅ PASS" : "❌ FAIL";
    w(`| ${agent.id} | ${agent.hardFailCondition} | ${status} |`);
  }
  w();

  // ─── AGENT TEST RESULTS ─────────────────────────────────────────
  w("## Agent Test Results");
  w();
  w("| Agent | Tests Run | Tests Passed | Pass Rate | Duration |");
  w("|-------|-----------|-------------|-----------|----------|");
  for (const result of cleanRun.agentResults) {
    const rate = result.testsRun > 0 ? (result.testsPassed / result.testsRun * 100).toFixed(1) : "N/A";
    w(`| ${result.agentId} | ${result.testsRun} | ${result.testsPassed} | ${rate}% | ${result.durationMs}ms |`);
  }
  w();
  const totalAgentTests = cleanRun.agentResults.reduce((s, r) => s + r.testsRun, 0);
  const totalAgentPassed = cleanRun.agentResults.reduce((s, r) => s + r.testsPassed, 0);
  w(`**Total: ${totalAgentTests} tests, ${totalAgentPassed} passed (${(totalAgentPassed / totalAgentTests * 100).toFixed(1)}%)**`);
  w();

  // ─── HALT BEHAVIOR VERIFICATION ─────────────────────────────────
  w("## Halt Behavior Verification");
  w();
  w(`Tested ${haltCycles.length} failure-injection scenarios:`);
  w();
  w("| Cycle | Injected Failure | Expected Halt | Actual | Correct |");
  w("|-------|-----------------|---------------|--------|---------|");
  for (const r of haltCycles) {
    const expected = `Phase ${r.scenario.expectPhase}`;
    const actual = r.run.haltedAtPhase !== null ? `Phase ${r.run.haltedAtPhase}` : "No halt";
    const correct = r.correctBehavior ? "✅" : "❌";
    w(`| ${r.cycle} | ${r.scenario.injectFailureAt} | ${expected} | ${actual} | ${correct} |`);
  }
  w();

  // ─── REMAINING RISKS ────────────────────────────────────────────
  w("## Remaining Risks");
  w();
  const risks = cleanRun.summary.remainingRisks;
  if (risks.length === 0) {
    w("No remaining risks identified.");
  } else {
    w("| Severity | Description | Agent |");
    w("|----------|-------------|-------|");
    for (const risk of risks) {
      const icon = risk.severity === "high" ? "🔴" : risk.severity === "medium" ? "🟡" : "🟢";
      w(`| ${icon} ${risk.severity} | ${risk.description} | ${risk.agentId} |`);
    }
  }
  w();

  // ─── ORCHESTRATOR TEST RESULTS ──────────────────────────────────
  w("## Orchestrator Acceptance Tests");
  w();
  w("| Category | Passed | Total | Rate |");
  w("|----------|--------|-------|------|");
  for (const cat of categoryStats) {
    w(`| ${cat.category} | ${cat.passed} | ${cat.total} | ${(cat.rate * 100).toFixed(1)}% |`);
  }
  w();
  w(`**Total: ${totalPassed}/${totalTests} tests passed across ${results.length} cycles (${(totalPassed / totalTests * 100).toFixed(1)}%)**`);
  w();

  // ─── CYCLE SUMMARY TABLE ────────────────────────────────────────
  w("## Cycle Details");
  w();
  w("| Cycle | Scenario | Agents | Phases | Halted | Tests | Correct |");
  w("|-------|----------|--------|--------|--------|-------|---------|");
  for (const r of results) {
    const halted = r.run.haltedAtPhase !== null ? `Phase ${r.run.haltedAtPhase}` : "—";
    const passed = r.tests.filter(t => t.passed).length;
    const correct = r.correctBehavior ? "✅" : "❌";
    w(`| ${r.cycle} | ${r.scenario.name} | ${r.run.agentResults.length}/19 | ${r.run.summary.phasesCompleted}/5 | ${halted} | ${passed}/${r.tests.length} | ${correct} |`);
  }
  w();

  const reportPath = path.join(reportDir, "p20_night_runner_report.md");
  fs.writeFileSync(reportPath, reportLines.join("\n"), "utf-8");
  console.log(`\n📄 Final report written to: ${reportPath}`);
}

main();

#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent P16: Tour History Productization — 30-Cycle Runner
 * =============================================================================
 *
 * Runs 30 cycles across diverse history states (empty, few, moderate, near-cap,
 * at-cap), search scenarios, replay validation, and language edge cases.
 *
 * Validates:
 *   - History page data layer correctly wired
 *   - Search (museum/date) works accurately
 *   - Replay validation produces correct results
 *   - Cap messaging is STRICTLY gated on history existence
 *   - Hard Fail: no cap message references invisible history
 *
 * Cycle distribution:
 *   Cycles 1–4:   Empty history
 *   Cycles 5–8:   Few entries (1–5)
 *   Cycles 9–12:  Moderate (10–25)
 *   Cycles 13–16: Near cap (42–49)
 *   Cycles 17–20: At cap (50)
 *   Cycles 21–24: Search scenarios
 *   Cycles 25–28: Replay scenarios
 *   Cycles 29–30: Mixed language edge cases
 *
 * Run:   npx tsx scripts/p16-tour-history-optimizer.ts
 * Output: reports/p16_tour_history_report.md + console summary
 *
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";

import type { Language } from "../src/lib/i18n/languages";

import {
  buildHistoryPageData,
  searchHistory,
  validateReplay,
  generateCapMessage,
  detectCapMessageViolation,
  defineUIFlow,
  runDataWiringTests,
  simulateHistoryEntries,
  simulateRichHistory,
  simulateNaiveHistory,
  historyConfigForCycle,
  type HistoryPageData,
  type HistorySearchResult,
  type CapMessage,
  type CapMessageViolation,
  type DataWiringTest,
  type UIFlowStep,
  type HistoryProductConfig,
} from "../src/lib/planner/tour-history-productization";

// =============================================================================
// RESULT TYPES
// =============================================================================

interface CycleResult {
  cycle: number;
  language: Language;
  scenarioType: string;
  historyCount: number;
  // Naive (BEFORE)
  naiveCapAlwaysVisible: boolean;
  naiveHasSearch: boolean;
  naiveHardFail: boolean; // True = naive triggers hard fail for empty history
  // Optimized (AFTER)
  pageData: HistoryPageData;
  capMessage: CapMessage;
  capViolation: CapMessageViolation;
  searchResult: HistorySearchResult | null;
  replayChecks: Array<{ museumName: string; replayable: boolean; reason: string }>;
  uiFlow: UIFlowStep[];
  tests: DataWiringTest[];
  testsPassed: number;
  testsFailed: number;
  hardFailPass: boolean;
}

interface GlobalSummary {
  totalCycles: number;
  totalTests: number;
  totalTestsPassed: number;
  totalTestsFailed: number;
  naiveHardFailCount: number;
  optimizedHardFailCount: number;
  hardFailPass: boolean;
  byScenario: Record<string, {
    cycles: number;
    avgEntries: number;
    naiveHF: number;
    optHF: number;
    testPass: number;
    testFail: number;
  }>;
  byCategory: Record<string, { passed: number; failed: number }>;
}

// =============================================================================
// KNOWN MUSEUMS (for replay validation)
// =============================================================================

const KNOWN_MUSEUM_IDS = new Set([
  "met", "louvre", "prado", "uffizi", "british",
  "rijks", "moma", "hermitage", "israel", "reina",
]);

// Unknown museum ID for replay-fail scenario
const UNKNOWN_MUSEUM_ID = "unknown-museum-xyz";

// =============================================================================
// MAIN
// =============================================================================

function runOptimizer(): void {
  console.log("=".repeat(80));
  console.log("  Agent P16: Tour History Productization — 30-Cycle Optimizer");
  console.log("=".repeat(80));
  console.log();

  const allResults: CycleResult[] = [];

  let totalTests = 0;
  let totalPassed = 0;
  let totalFailed = 0;
  let naiveHardFailCount = 0;
  let optimizedHardFailCount = 0;

  const byScenario: Record<string, {
    cycles: number; sumEntries: number;
    naiveHF: number; optHF: number;
    testPass: number; testFail: number;
  }> = {};
  const byCategory: Record<string, { passed: number; failed: number }> = {};

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = historyConfigForCycle(cycle);
    const { language, historyCount, scenarioType } = config;

    // ── Generate simulated data ────────────────────────────────────
    let completions = simulateHistoryEntries(historyCount);
    const richHistory = simulateRichHistory(completions);

    // For replay scenarios, inject an unknown museum entry at the front
    // (newest first, matching the sort order convention)
    if (scenarioType === "replay" && completions.length > 0) {
      completions = [
        {
          museumId: UNKNOWN_MUSEUM_ID,
          museumName: "Phantom Museum (Removed)",
          completedAt: new Date().toISOString(),
          stopsVisited: 5,
          totalStops: 10,
          durationMin: 40,
          language: "en",
        },
        ...completions,
      ];
    }

    // ── BEFORE: Naive system ───────────────────────────────────────
    const naive = simulateNaiveHistory(historyCount);
    const naivePageData = buildHistoryPageData(completions, richHistory, historyCount);
    const naiveCapMsg = generateCapMessage(
      { ...naivePageData, hasHistory: true, storedCount: historyCount > 0 ? historyCount : 1 } as HistoryPageData,
      language,
    );
    // Naive system always renders cap strings, even when empty
    const naiveViolation = detectCapMessageViolation(
      buildHistoryPageData([], [], 0), // Actually empty
      { visible: naive.capMessageAlwaysVisible, text: naive.naiveRenderedStrings[0] || "", severity: "info", gateReason: "naive: always visible" },
      naive.naiveRenderedStrings,
    );
    const naiveHF = naiveViolation.hasViolation && historyCount === 0;
    if (naiveHF) naiveHardFailCount++;

    // ── AFTER: Optimized system ────────────────────────────────────
    const pageData = buildHistoryPageData(completions, richHistory, historyCount);
    const capMessage = generateCapMessage(pageData, language);

    // Rendered strings: what the UI would actually display
    const renderedStrings: string[] = [];
    if (capMessage.visible) {
      renderedStrings.push(capMessage.text);
    }
    if (!pageData.hasHistory) {
      const copy = language === "es" ? "Aún no hay recorridos"
        : language === "he" ? "עדיין אין סיורים"
        : "No tours yet";
      renderedStrings.push(copy);
    } else {
      renderedStrings.push(`${pageData.totalCompleted} tours completed`);
    }

    const capViolation = detectCapMessageViolation(pageData, capMessage, renderedStrings);
    const hardFailPass = !capViolation.hasViolation;
    if (!hardFailPass) optimizedHardFailCount++;

    // ── Search ─────────────────────────────────────────────────────
    let searchResult: HistorySearchResult | null = null;
    if (scenarioType === "search-hit" && pageData.hasHistory) {
      // Search for a museum that exists
      const targetName = pageData.entries[0]?.museumName.split(" ")[1] ?? "Museum";
      searchResult = searchHistory(pageData, { museumName: targetName });
    } else if (scenarioType === "search-miss" && pageData.hasHistory) {
      searchResult = searchHistory(pageData, { museumName: "Nonexistent Gallery XYZ" });
    } else if (pageData.hasHistory && cycle % 3 === 0) {
      // Occasional date search
      const midDate = pageData.entries[Math.floor(pageData.entries.length / 2)]?.completedAt;
      if (midDate) {
        searchResult = searchHistory(pageData, { dateFrom: midDate });
      }
    }

    // ── Replay validation ──────────────────────────────────────────
    const replayChecks: Array<{ museumName: string; replayable: boolean; reason: string }> = [];
    if (scenarioType === "replay" || pageData.entries.length > 0) {
      const entriesToCheck = pageData.entries.slice(0, Math.min(3, pageData.entries.length));
      for (const entry of entriesToCheck) {
        const result = validateReplay(entry, KNOWN_MUSEUM_IDS);
        replayChecks.push({
          museumName: entry.museumName,
          replayable: result.replayable,
          reason: result.reason,
        });
      }
    }

    // ── UI Flow ────────────────────────────────────────────────────
    const uiFlow = defineUIFlow(pageData);

    // ── Tests ──────────────────────────────────────────────────────
    const replayTestEntries = pageData.entries.slice(0, Math.min(3, pageData.entries.length)).map(entry => ({
      entry,
      result: validateReplay(entry, KNOWN_MUSEUM_IDS),
    }));

    const tests = runDataWiringTests(
      pageData,
      capMessage,
      searchResult,
      replayTestEntries,
      language,
      renderedStrings,
    );

    const testsPassed = tests.filter(t => t.passed).length;
    const testsFailed = tests.filter(t => !t.passed).length;

    // ── Accumulate ─────────────────────────────────────────────────
    const result: CycleResult = {
      cycle,
      language,
      scenarioType,
      historyCount,
      naiveCapAlwaysVisible: naive.capMessageAlwaysVisible,
      naiveHasSearch: naive.hasSearch,
      naiveHardFail: naiveHF,
      pageData,
      capMessage,
      capViolation,
      searchResult,
      replayChecks,
      uiFlow,
      tests,
      testsPassed,
      testsFailed,
      hardFailPass,
    };

    allResults.push(result);
    totalTests += tests.length;
    totalPassed += testsPassed;
    totalFailed += testsFailed;

    // Per-scenario
    if (!byScenario[scenarioType]) byScenario[scenarioType] = { cycles: 0, sumEntries: 0, naiveHF: 0, optHF: 0, testPass: 0, testFail: 0 };
    byScenario[scenarioType].cycles++;
    byScenario[scenarioType].sumEntries += historyCount;
    if (naiveHF) byScenario[scenarioType].naiveHF++;
    if (!hardFailPass) byScenario[scenarioType].optHF++;
    byScenario[scenarioType].testPass += testsPassed;
    byScenario[scenarioType].testFail += testsFailed;

    // Per-category
    for (const t of tests) {
      if (!byCategory[t.category]) byCategory[t.category] = { passed: 0, failed: 0 };
      if (t.passed) byCategory[t.category].passed++;
      else byCategory[t.category].failed++;
    }

    // Progress
    if (cycle % 5 === 0 || cycle === 1) {
      console.log(
        `  Cycle ${String(cycle).padStart(2)}/30 | ${language.toUpperCase()} | ` +
        `${scenarioType.padEnd(12)} | ` +
        `Entries: ${String(historyCount).padStart(2)} | ` +
        `Cap: ${capMessage.visible ? "SHOW" : "HIDE"} | ` +
        `Tests: ${testsPassed}/${tests.length} | ` +
        `Naive HF: ${naiveHF ? "FAIL" : "ok"} | ` +
        `HF: ${hardFailPass ? "PASS" : "FAIL ❌"}`
      );
    }
  }

  // ── SUMMARY ────────────────────────────────────────────────────────

  const summary: GlobalSummary = {
    totalCycles: 30,
    totalTests,
    totalTestsPassed: totalPassed,
    totalTestsFailed: totalFailed,
    naiveHardFailCount,
    optimizedHardFailCount,
    hardFailPass: optimizedHardFailCount === 0,
    byScenario: Object.fromEntries(
      Object.entries(byScenario).map(([k, v]) => [k, {
        cycles: v.cycles,
        avgEntries: v.sumEntries / v.cycles,
        naiveHF: v.naiveHF,
        optHF: v.optHF,
        testPass: v.testPass,
        testFail: v.testFail,
      }])
    ),
    byCategory,
  };

  console.log();
  console.log("─".repeat(80));
  console.log("  GLOBAL SUMMARY");
  console.log("─".repeat(80));
  console.log(`  Total cycles:                   30`);
  console.log(`  Total data wiring tests:         ${summary.totalTests}`);
  console.log(`  Tests passed:                    ${summary.totalTestsPassed}`);
  console.log(`  Tests failed:                    ${summary.totalTestsFailed}`);
  console.log(`  Naive Hard Fails (BEFORE):       ${summary.naiveHardFailCount}`);
  console.log(`  Optimized Hard Fails (AFTER):    ${summary.optimizedHardFailCount}`);
  console.log(`  Hard Fail:                       ${summary.hardFailPass ? "PASS ✅" : `FAIL ❌ (${summary.optimizedHardFailCount})`}`);
  console.log(`  By scenario:`);
  for (const [sType, data] of Object.entries(summary.byScenario)) {
    console.log(`    ${sType.padEnd(14)}: ${data.cycles} cycles | Avg entries: ${data.avgEntries.toFixed(0).padStart(3)} | Naive HF: ${data.naiveHF} | Opt HF: ${data.optHF} | Tests: ${data.testPass}/${data.testPass + data.testFail}`);
  }
  console.log(`  By test category:`);
  for (const [cat, { passed, failed }] of Object.entries(summary.byCategory)) {
    console.log(`    ${cat.padEnd(14)}: ${passed} passed, ${failed} failed`);
  }
  console.log();

  generateReport(allResults, summary);
}

// =============================================================================
// REPORT
// =============================================================================

function generateReport(results: CycleResult[], summary: GlobalSummary): void {
  const L: string[] = [];

  L.push("# Agent P16: Tour History Productization — 30-Cycle Report");
  L.push("");

  // ── SUMMARY ───────────────────────────────────────────────────────
  L.push("## Summary");
  L.push("");
  L.push("| Metric | Value |");
  L.push("|--------|-------|");
  L.push(`| Total cycles | ${summary.totalCycles} |`);
  L.push(`| Data wiring tests run | ${summary.totalTests} |`);
  L.push(`| Tests passed | ${summary.totalTestsPassed} |`);
  L.push(`| Tests failed | ${summary.totalTestsFailed} |`);
  L.push(`| Naive Hard Fails (BEFORE) | ${summary.naiveHardFailCount} |`);
  L.push(`| Optimized Hard Fails (AFTER) | ${summary.optimizedHardFailCount} |`);
  L.push(`| **Hard Fail** | **${summary.hardFailPass ? "PASS ✅" : "FAIL ❌"}** |`);
  L.push("");

  // ── HARD FAIL ─────────────────────────────────────────────────────
  L.push("## Hard Fail: Cap Message References Invisible History");
  L.push("");
  if (summary.hardFailPass) {
    L.push("**PASS**: No cap message ever referenced invisible (non-existent) history.");
    L.push(`The naive (BEFORE) system had **${summary.naiveHardFailCount}** Hard Fail violations where cap messaging was shown on empty history screens.`);
    L.push("The optimized system gates ALL cap messaging on `hasHistory === true`, eliminating the problem entirely.");
  } else {
    L.push("**FAIL**: Some cap messages referenced invisible history.");
    const failed = results.filter(r => !r.hardFailPass);
    for (const r of failed.slice(0, 5)) {
      L.push(`- Cycle ${r.cycle} (${r.language}, ${r.scenarioType}): ${r.capViolation.violations[0]?.message.slice(0, 80)}`);
    }
  }
  L.push("");

  // ── UI FLOW ───────────────────────────────────────────────────────
  L.push("## UI Flow");
  L.push("");
  L.push("### Empty History Flow");
  L.push("");
  L.push("```");
  L.push("[ Empty State ]");
  L.push("  ├── Empty illustration");
  L.push("  ├── \"No tours yet\" message (localized)");
  L.push("  ├── \"Start a tour\" CTA");
  L.push("  └── NO cap messaging (gated)");
  L.push("```");
  L.push("");
  L.push("### Non-Empty History Flow");
  L.push("");
  L.push("```");
  L.push("[ History List ]");
  L.push("  ├── Header with tour count");
  L.push("  ├── Search bar (museum name / date)");
  L.push("  ├── Tour cards (newest first)");
  L.push("  │   ├── Museum name + date");
  L.push("  │   ├── Stats (stops, duration, completion %)");
  L.push("  │   ├── Language badge");
  L.push("  │   ├── Interests tags (if enriched)");
  L.push("  │   ├── Replay button (if replayable)");
  L.push("  │   └── Delete button");
  L.push("  └── Cap notice (only when near/at cap)");
  L.push("");
  L.push("[ Search Active ]");
  L.push("  ├── Filtered results");
  L.push("  └── No-results message (if zero matches)");
  L.push("");
  L.push("[ Replay Confirm ]");
  L.push("  ├── Museum name + tour summary");
  L.push("  ├── Confirm / Cancel buttons");
  L.push("  └── Unavailable message (if museum removed)");
  L.push("```");
  L.push("");

  // ── DATA WIRING ───────────────────────────────────────────────────
  L.push("## Data Wiring");
  L.push("");
  L.push("### Sources");
  L.push("");
  L.push("| Source | Type | Cap | Role |");
  L.push("|--------|------|-----|------|");
  L.push("| `first-tour-success.ts` | TourCompletion[] | 50 | Authoritative list, deletion |");
  L.push("| `visit-summary.ts` | VisitSummaryData[] | 20 | Rich data (questions, interests, highlights) |");
  L.push("");
  L.push("### Merge Strategy");
  L.push("");
  L.push("1. Primary: `TourCompletion[]` — used for list order and deletion");
  L.push("2. Enrichment: `VisitSummaryData[]` — matched by museumId + 5-minute date window");
  L.push("3. Fallback: completion % computed from stops when no rich data matched");
  L.push("");

  // ── SEARCH ────────────────────────────────────────────────────────
  L.push("## Search Implementation");
  L.push("");
  L.push("| Feature | Implementation |");
  L.push("|---------|---------------|");
  L.push("| Museum name | Case-insensitive substring match |");
  L.push("| Date from | ISO / YYYY-MM-DD, inclusive |");
  L.push("| Date to | ISO / YYYY-MM-DD, inclusive (end-of-day) |");
  L.push("| Combined | Museum AND date filters stack |");
  L.push("");

  // Show search examples
  const searchCycles = results.filter(r => r.searchResult);
  if (searchCycles.length > 0) {
    L.push("### Search Examples");
    L.push("");
    for (const r of searchCycles.slice(0, 3)) {
      const sr = r.searchResult!;
      L.push(`**Cycle ${r.cycle}** — Query: museum="${sr.query.museumName ?? "-"}", from="${sr.query.dateFrom ?? "-"}", to="${sr.query.dateTo ?? "-"}"`);
      L.push(`  → ${sr.matchCount}/${sr.totalEntries} matches`);
      if (sr.matches.length > 0) {
        L.push(`  → First match: ${sr.matches[0].museumName} (${sr.matches[0].completedAt.slice(0, 10)})`);
      }
      L.push("");
    }
  }

  // ── REPLAY ────────────────────────────────────────────────────────
  L.push("## Replay Validation");
  L.push("");
  const replayCycles = results.filter(r => r.replayChecks.length > 0);
  if (replayCycles.length > 0) {
    L.push("| Cycle | Museum | Replayable | Reason |");
    L.push("|-------|--------|-----------|--------|");
    for (const r of replayCycles.slice(0, 8)) {
      for (const rc of r.replayChecks.slice(0, 2)) {
        L.push(`| ${r.cycle} | ${rc.museumName.slice(0, 30)} | ${rc.replayable ? "YES" : "NO"} | ${rc.reason.slice(0, 50)} |`);
      }
    }
    L.push("");
  }

  // ── CAP MESSAGING ─────────────────────────────────────────────────
  L.push("## Cap Messaging Gate");
  L.push("");
  L.push("| History State | Cap Message | Severity | Gate Reason |");
  L.push("|--------------|-------------|----------|-------------|");

  const seenStates = new Set<string>();
  for (const r of results) {
    const key = `${r.pageData.capState}-${r.language}`;
    if (seenStates.has(key)) continue;
    seenStates.add(key);
    L.push(`| ${r.pageData.capState} (${r.language.toUpperCase()}) | ${r.capMessage.visible ? "VISIBLE" : "HIDDEN"} | ${r.capMessage.severity} | ${r.capMessage.gateReason.slice(0, 60)} |`);
  }
  L.push("");

  // ── RESULTS BY SCENARIO ───────────────────────────────────────────
  L.push("## Results by Scenario");
  L.push("");
  L.push("| Scenario | Cycles | Avg Entries | Naive HF | Opt HF | Tests |");
  L.push("|----------|--------|------------|----------|--------|-------|");
  for (const [sType, data] of Object.entries(summary.byScenario)) {
    L.push(`| ${sType} | ${data.cycles} | ${data.avgEntries.toFixed(0)} | ${data.naiveHF} | ${data.optHF} | ${data.testPass}/${data.testPass + data.testFail} |`);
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

  // ── REPRESENTATIVE CYCLE DETAILS ──────────────────────────────────
  L.push("## Representative Cycle Details");
  L.push("");

  const shownScenarios = new Set<string>();
  for (const r of results) {
    if (shownScenarios.has(r.scenarioType)) continue;
    shownScenarios.add(r.scenarioType);

    L.push(`### Cycle ${r.cycle}: ${r.scenarioType} (${r.language.toUpperCase()}, ${r.historyCount} entries)`);
    L.push("");
    L.push(`**Cap message**: ${r.capMessage.visible ? `VISIBLE — "${r.capMessage.text.slice(0, 60)}…"` : "HIDDEN (correctly gated)"}`);
    L.push(`**UI flow**: ${r.uiFlow.map(f => f.screen).join(" → ")}`);
    L.push(`**Hard Fail**: ${r.hardFailPass ? "PASS" : "FAIL"}`);
    L.push("");
    L.push("| Test | Status | Details |");
    L.push("|------|--------|---------|");
    for (const t of r.tests) {
      L.push(`| ${t.name} | ${t.passed ? "PASS" : "FAIL"} | ${t.details.slice(0, 60)} |`);
    }
    L.push("");
  }

  // ── CYCLE TABLE ───────────────────────────────────────────────────
  L.push("## Cycle-by-Cycle Summary");
  L.push("");
  L.push("| Cycle | Lang | Scenario | Entries | Cap | Tests | Naive HF | HF |");
  L.push("|-------|------|----------|---------|-----|-------|----------|-----|");
  for (const r of results) {
    L.push(
      `| ${r.cycle} | ${r.language.toUpperCase()} | ${r.scenarioType} | ${r.historyCount} | ` +
      `${r.capMessage.visible ? "SHOW" : "HIDE"} | ${r.testsPassed}/${r.tests.length} | ` +
      `${r.naiveHardFail ? "FAIL" : "ok"} | ${r.hardFailPass ? "PASS" : "FAIL"} |`
    );
  }
  L.push("");

  L.push("---");
  L.push(`*Generated: ${new Date().toISOString()}*`);

  // Write report
  const reportDir = path.join(process.cwd(), "reports");
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
  const reportPath = path.join(reportDir, "p16_tour_history_report.md");
  fs.writeFileSync(reportPath, L.join("\n"), "utf-8");
  console.log(`  Report written to: ${reportPath}`);
}

// =============================================================================
// RUN
// =============================================================================

runOptimizer();

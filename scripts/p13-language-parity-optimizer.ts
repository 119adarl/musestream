#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent P13: Multi-Language Narrative Parity — 30-Cycle Runner
 * =============================================================================
 *
 * Runs 30 cycles switching languages (EN / ES / HE), measuring:
 *   - Tone parity per narrative phase
 *   - Refusal parity (cautionLevel alignment)
 *   - Magic moment parity (climax/reflection intensity)
 *   - English leak detection (Hard Fail)
 *   - Rhythm isolation (no English cadence in HE/ES)
 *
 * Cycle distribution:
 *   Cycles 1–10:   EN ↔ ES parity
 *   Cycles 11–20:  EN ↔ HE parity
 *   Cycles 21–30:  ES ↔ HE parity (cross-localized)
 *
 * Hard Fail: English-only strings in localized sessions.
 *
 * Run:   npx tsx scripts/p13-language-parity-optimizer.ts
 * Output: reports/p13_language_parity_report.md + console summary
 *
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";

import type { Language } from "../src/lib/i18n/languages";
import type { NarrativePhase } from "../src/lib/planner/planner-types";

import {
  computeParityScore,
  detectEnglishLeaks,
  simulateSession,
  simulateNaiveSession,
  checkRhythmIsolation,
  parityConfigForCycle,
  PHASE_TEMPLATES,
  REFUSAL_TEMPLATES,
  type ParityScore,
  type ParityConfig,
  type EnglishLeakResult,
  type NarrativeSession,
} from "../src/lib/planner/multi-language-narrative-parity";

// =============================================================================
// TEST EXHIBITS
// =============================================================================

const TEST_EXHIBITS = [
  { title: "Starry Night", artist: "Vincent van Gogh" },
  { title: "Las Meninas", artist: "Diego Velázquez" },
  { title: "The Night Watch", artist: "Rembrandt van Rijn" },
  { title: "Water Lilies", artist: "Claude Monet" },
  { title: "Guernica", artist: "Pablo Picasso" },
  { title: "The Persistence of Memory", artist: "Salvador Dalí" },
];

const THEMES = [
  "What It Means to Be Human",
  "Power and Resistance",
  "Beauty and Truth",
];

// =============================================================================
// RESULT TYPES
// =============================================================================

interface CycleResult {
  cycle: number;
  langA: Language;
  langB: Language;
  exhibit: { title: string; artist: string };
  // Parity
  parityScore: ParityScore;
  parityPass: boolean;
  // English leak (BEFORE)
  naiveLeakA: EnglishLeakResult;
  naiveLeakB: EnglishLeakResult;
  naiveLeakCount: number;
  // English leak (AFTER)
  optimizedLeakA: EnglishLeakResult;
  optimizedLeakB: EnglishLeakResult;
  optimizedLeakCount: number;
  // Rhythm isolation
  rhythmIsolatedA: boolean;
  rhythmIsolatedB: boolean;
  // Hard Fail
  hardFailPass: boolean;
  // Session examples
  sessionA: NarrativeSession;
  sessionB: NarrativeSession;
  naiveSessionA: NarrativeSession;
  naiveSessionB: NarrativeSession;
}

interface GlobalSummary {
  totalCycles: number;
  avgToneParity: number;
  avgRefusalParity: number;
  avgMagicMomentParity: number;
  avgOverallParity: number;
  naiveTotalLeaks: number;
  optimizedTotalLeaks: number;
  rhythmViolations: number;
  hardFailPass: boolean;
  hardFailCount: number;
  pairResults: Record<string, { count: number; avgParity: number }>;
}

// =============================================================================
// MAIN
// =============================================================================

function runOptimizer(): void {
  console.log("=".repeat(80));
  console.log("  Agent P13: Multi-Language Narrative Parity — 30-Cycle Optimizer");
  console.log("=".repeat(80));
  console.log();

  const allResults: CycleResult[] = [];

  // Cycle distribution
  const pairs: [Language, Language][] = [];
  for (let i = 0; i < 10; i++) pairs.push(["en", "es"]);
  for (let i = 0; i < 10; i++) pairs.push(["en", "he"]);
  for (let i = 0; i < 10; i++) pairs.push(["es", "he"]);

  let totalNaiveLeaks = 0;
  let totalOptimizedLeaks = 0;
  let totalRhythmViolations = 0;
  let hardFailCount = 0;
  let sumTone = 0, sumRefusal = 0, sumMagic = 0, sumOverall = 0;
  const pairStats: Record<string, { count: number; sum: number }> = {};

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = parityConfigForCycle(cycle);
    const [langA, langB] = pairs[cycle - 1];
    const exhibit = TEST_EXHIBITS[(cycle - 1) % TEST_EXHIBITS.length];
    const theme = THEMES[(cycle - 1) % THEMES.length];

    // Compute parity
    const parityScore = computeParityScore(langA, langB, config);
    const parityPass = parityScore.overall >= config.minParity;

    // Simulate optimized sessions
    const sessionA = simulateSession(langA, exhibit, theme);
    const sessionB = simulateSession(langB, exhibit, theme);

    // Simulate naive sessions
    const naiveSessionA = simulateNaiveSession(langA, exhibit, theme);
    const naiveSessionB = simulateNaiveSession(langB, exhibit, theme);

    // Proper nouns to exclude from English leak detection
    // Artwork titles and artist names are kept in original language across all locales
    const properNouns = [exhibit.title, exhibit.artist];

    // English leak detection (BEFORE) — naive sessions are English, so leaks are expected
    const naiveLeakA = detectEnglishLeaks(naiveSessionA, properNouns);
    const naiveLeakB = detectEnglishLeaks(naiveSessionB, properNouns);
    const naiveLeakCount = naiveLeakA.leaks.length + naiveLeakB.leaks.length;

    // English leak detection (AFTER) — optimized sessions should be fully localized
    const optimizedLeakA = detectEnglishLeaks(sessionA, properNouns);
    const optimizedLeakB = detectEnglishLeaks(sessionB, properNouns);
    const optimizedLeakCount = optimizedLeakA.leaks.length + optimizedLeakB.leaks.length;

    // Rhythm isolation
    const rhythmA = checkRhythmIsolation(sessionA);
    const rhythmB = checkRhythmIsolation(sessionB);

    // Hard Fail: any English leaks in optimized localized sessions
    const hardFailPass = optimizedLeakCount === 0;

    const result: CycleResult = {
      cycle,
      langA,
      langB,
      exhibit,
      parityScore,
      parityPass,
      naiveLeakA,
      naiveLeakB,
      naiveLeakCount,
      optimizedLeakA,
      optimizedLeakB,
      optimizedLeakCount,
      rhythmIsolatedA: rhythmA.isolated,
      rhythmIsolatedB: rhythmB.isolated,
      hardFailPass,
      sessionA,
      sessionB,
      naiveSessionA,
      naiveSessionB,
    };

    allResults.push(result);

    // Accumulate
    totalNaiveLeaks += naiveLeakCount;
    totalOptimizedLeaks += optimizedLeakCount;
    if (!rhythmA.isolated) totalRhythmViolations++;
    if (!rhythmB.isolated) totalRhythmViolations++;
    if (!hardFailPass) hardFailCount++;
    sumTone += parityScore.toneParity;
    sumRefusal += parityScore.refusalParity;
    sumMagic += parityScore.magicMomentParity;
    sumOverall += parityScore.overall;

    const pairKey = `${langA}-${langB}`;
    if (!pairStats[pairKey]) pairStats[pairKey] = { count: 0, sum: 0 };
    pairStats[pairKey].count++;
    pairStats[pairKey].sum += parityScore.overall;

    // Progress
    if (cycle % 5 === 0 || cycle === 1) {
      console.log(
        `  Cycle ${String(cycle).padStart(2)}/30 | ${langA.toUpperCase()}↔${langB.toUpperCase()} | ` +
        `"${exhibit.title.padEnd(25)}" | ` +
        `Parity: ${parityScore.overall.toFixed(3)} | ` +
        `Leaks: ${naiveLeakCount}→${optimizedLeakCount} | ` +
        `HF: ${hardFailPass ? "PASS" : "FAIL ❌"}`
      );
    }
  }

  // ── GLOBAL SUMMARY ─────────────────────────────────────────────────

  const pairResults: GlobalSummary["pairResults"] = {};
  for (const [key, { count, sum }] of Object.entries(pairStats)) {
    pairResults[key] = { count, avgParity: sum / count };
  }

  const summary: GlobalSummary = {
    totalCycles: 30,
    avgToneParity: sumTone / 30,
    avgRefusalParity: sumRefusal / 30,
    avgMagicMomentParity: sumMagic / 30,
    avgOverallParity: sumOverall / 30,
    naiveTotalLeaks: totalNaiveLeaks,
    optimizedTotalLeaks: totalOptimizedLeaks,
    rhythmViolations: totalRhythmViolations,
    hardFailPass: hardFailCount === 0,
    hardFailCount,
    pairResults,
  };

  console.log();
  console.log("─".repeat(80));
  console.log("  GLOBAL SUMMARY");
  console.log("─".repeat(80));
  console.log(`  Total cycles:                30`);
  console.log(`  Avg tone parity:             ${summary.avgToneParity.toFixed(3)}`);
  console.log(`  Avg refusal parity:          ${summary.avgRefusalParity.toFixed(3)}`);
  console.log(`  Avg magic moment parity:     ${summary.avgMagicMomentParity.toFixed(3)}`);
  console.log(`  Avg overall parity:          ${summary.avgOverallParity.toFixed(3)}`);
  console.log(`  Naive English leaks (BEFORE): ${summary.naiveTotalLeaks}`);
  console.log(`  Optimized leaks (AFTER):      ${summary.optimizedTotalLeaks}`);
  console.log(`  Rhythm violations:            ${summary.rhythmViolations}`);
  console.log(`  Hard Fail:                    ${summary.hardFailPass ? "PASS ✅" : `FAIL ❌ (${hardFailCount} failures)`}`);
  console.log(`  Per-pair parity:`);
  for (const [pair, { count, avgParity }] of Object.entries(pairResults)) {
    console.log(`    ${pair.padEnd(8)} (${count} cycles): ${avgParity.toFixed(3)}`);
  }
  console.log();

  generateReport(allResults, summary);
}

// =============================================================================
// REPORT GENERATION
// =============================================================================

function generateReport(results: CycleResult[], summary: GlobalSummary): void {
  const L: string[] = [];

  L.push("# Agent P13: Multi-Language Narrative Parity — 30-Cycle Report");
  L.push("");

  // ── SUMMARY ───────────────────────────────────────────────────────
  L.push("## Summary");
  L.push("");
  L.push("| Metric | Value |");
  L.push("|--------|-------|");
  L.push(`| Total cycles | ${summary.totalCycles} |`);
  L.push(`| Avg tone parity | ${summary.avgToneParity.toFixed(3)} |`);
  L.push(`| Avg refusal parity | ${summary.avgRefusalParity.toFixed(3)} |`);
  L.push(`| Avg magic moment parity | ${summary.avgMagicMomentParity.toFixed(3)} |`);
  L.push(`| **Avg overall parity** | **${summary.avgOverallParity.toFixed(3)}** |`);
  L.push(`| Naive English leaks (BEFORE) | ${summary.naiveTotalLeaks} |`);
  L.push(`| Optimized leaks (AFTER) | ${summary.optimizedTotalLeaks} |`);
  L.push(`| Rhythm violations | ${summary.rhythmViolations} |`);
  L.push(`| **Hard Fail** | **${summary.hardFailPass ? "PASS ✅" : "FAIL ❌"}** |`);
  L.push("");

  // ── HARD FAIL ─────────────────────────────────────────────────────
  L.push("## Hard Fail: English-Only Strings in Localized Sessions");
  L.push("");
  if (summary.hardFailPass) {
    L.push("**PASS**: No English-only strings were found in any ES or HE session.");
    L.push(`The naive (BEFORE) system had **${summary.naiveTotalLeaks}** English leaks in localized sessions.`);
    L.push("All leaks were eliminated by using dedicated localized template pools.");
  } else {
    L.push("**FAIL**: English strings leaked into localized sessions.");
    const failed = results.filter(r => !r.hardFailPass);
    for (const r of failed.slice(0, 5)) {
      L.push(`- Cycle ${r.cycle}: ${r.langA}↔${r.langB}, leaks: ${r.optimizedLeakCount}`);
    }
  }
  L.push("");

  // ── PARITY PER PAIR ───────────────────────────────────────────────
  L.push("## Parity by Language Pair");
  L.push("");
  L.push("| Pair | Cycles | Avg Parity |");
  L.push("|------|--------|-----------|");
  for (const [pair, { count, avgParity }] of Object.entries(summary.pairResults)) {
    L.push(`| ${pair.toUpperCase()} | ${count} | ${avgParity.toFixed(3)} |`);
  }
  L.push("");

  // ── TEMPLATE DIFFS ────────────────────────────────────────────────
  L.push("## Template Diffs: Localized Pools by Phase");
  L.push("");
  L.push("Each narrative phase has a dedicated template pool per language. Below are examples showing how the same emotional beat is expressed differently in each language while maintaining parity.");
  L.push("");

  const phases: NarrativePhase[] = ["orientation", "rising", "climax", "reflection"];
  for (const phase of phases) {
    L.push(`### ${phase.charAt(0).toUpperCase() + phase.slice(1)}`);
    L.push("");

    const langs: Language[] = ["en", "es", "he"];
    L.push("| Language | Template | Intensity |");
    L.push("|----------|---------|-----------|");
    for (const lang of langs) {
      const t = PHASE_TEMPLATES[lang][phase][0];
      const langLabel = lang === "en" ? "English" : lang === "es" ? "Spanish" : "Hebrew";
      L.push(`| ${langLabel} | ${t.text.slice(0, 80)}${t.text.length > 80 ? "..." : ""} | ${t.emotionalIntensity.toFixed(1)} |`);
    }
    L.push("");
  }

  // ── BEFORE/AFTER EXAMPLES PER LANGUAGE ────────────────────────────
  L.push("## Before/After Examples per Language");
  L.push("");
  L.push("Below are representative examples showing the naive (English-only) output vs. the localized output for ES and HE sessions.");
  L.push("");

  const seenPairs = new Set<string>();
  let exCount = 0;

  for (const r of results) {
    if (exCount >= 8) break;
    const key = `${r.langA}-${r.langB}`;
    if (seenPairs.has(key) && exCount > 3) continue;
    seenPairs.add(key);

    // Only show non-EN sessions
    const showLang = r.langB !== "en" ? r.langB : r.langA !== "en" ? r.langA : null;
    if (!showLang) continue;

    const naiveSession = showLang === r.langA ? r.naiveSessionA : r.naiveSessionB;
    const optSession = showLang === r.langA ? r.sessionA : r.sessionB;
    const langLabel = showLang === "es" ? "Spanish" : "Hebrew";

    L.push(`### ${langLabel} Session — "${r.exhibit.title}" by ${r.exhibit.artist}`);
    L.push("");

    for (let i = 0; i < Math.min(naiveSession.segments.length, optSession.segments.length); i++) {
      const naive = naiveSession.segments[i];
      const opt = optSession.segments[i];
      L.push(`**${naive.phase.toUpperCase()}:**`);
      L.push("");
      L.push(`- **BEFORE (English leak):** ${naive.text}`);
      L.push(`- **AFTER (${langLabel}):** ${opt.text}`);
      L.push("");
    }

    if (naiveSession.refusals.length > 0 && optSession.refusals.length > 0) {
      L.push("**Refusal:**");
      L.push("");
      L.push(`- **BEFORE:** ${naiveSession.refusals[0].text}`);
      L.push(`- **AFTER:** ${optSession.refusals[0].text}`);
      L.push("");
    }

    exCount++;
  }

  // ── RHYTHM ISOLATION ──────────────────────────────────────────────
  L.push("## Rhythm Isolation");
  L.push("");
  L.push("English uses short punchy fragments and rhetorical questions that don't translate well to Spanish (flowing usted register) or Hebrew (direct clause-linking style).");
  L.push("");
  L.push(`Total rhythm violations detected: **${summary.rhythmViolations}** across ${summary.totalCycles * 2} session checks.`);
  L.push("");

  // ── CYCLE TABLE ───────────────────────────────────────────────────
  L.push("## Cycle-by-Cycle Summary");
  L.push("");
  L.push("| Cycle | Pair | Exhibit | Tone | Refusal | Magic | Overall | Leaks B→A | HF |");
  L.push("|-------|------|---------|------|---------|-------|---------|-----------|-----|");
  for (const r of results) {
    L.push(
      `| ${r.cycle} | ${r.langA.toUpperCase()}↔${r.langB.toUpperCase()} | ` +
      `${r.exhibit.title.slice(0, 18)} | ` +
      `${r.parityScore.toneParity.toFixed(2)} | ` +
      `${r.parityScore.refusalParity.toFixed(2)} | ` +
      `${r.parityScore.magicMomentParity.toFixed(2)} | ` +
      `${r.parityScore.overall.toFixed(2)} | ` +
      `${r.naiveLeakCount}→${r.optimizedLeakCount} | ` +
      `${r.hardFailPass ? "PASS" : "FAIL"} |`
    );
  }
  L.push("");

  L.push("---");
  L.push(`*Generated: ${new Date().toISOString()}*`);

  // Write report
  const reportDir = path.join(process.cwd(), "reports");
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
  const reportPath = path.join(reportDir, "p13_language_parity_report.md");
  fs.writeFileSync(reportPath, L.join("\n"), "utf-8");
  console.log(`  Report written to: ${reportPath}`);
}

// =============================================================================
// RUN
// =============================================================================

runOptimizer();

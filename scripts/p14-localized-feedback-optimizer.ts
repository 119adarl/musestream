#!/usr/bin/env npx tsx
/**
 * =============================================================================
 * Agent P14: Localized Feedback & Post-Tour Copy — 30-Cycle Runner
 * =============================================================================
 *
 * Runs 30 cycles across EN / ES / HE sessions, validating:
 *   - Feedback strip is fully localized
 *   - Post-tour modules are fully localized
 *   - Tone consistency between UI copy and voice register
 *   - Hard Fail: no mixed-language UI in any session
 *
 * Cycle distribution:
 *   Cycles 1–10:  English sessions (baseline)
 *   Cycles 11–20: Spanish sessions (usted register)
 *   Cycles 21–30: Hebrew sessions (RTL, direct tone)
 *
 * Run:   npx tsx scripts/p14-localized-feedback-optimizer.ts
 * Output: reports/p14_localized_feedback_report.md + console summary
 *
 * =============================================================================
 */

import * as fs from "fs";
import * as path from "path";

import type { Language } from "../src/lib/i18n/languages";
import { CONTENT_LANGUAGES, langRecord } from "../src/lib/i18n/languages";

import {
  buildSessionCopyBundle,
  buildNaiveSessionCopy,
  detectMixedLanguage,
  measureToneConsistency,
  computeI18nKeyDiff,
  resolveTemplate,
  localizationConfigForCycle,
  FEEDBACK_STRIP_COPY,
  POST_TOUR_COPY,
  type SessionCopyBundle,
  type MixedLanguageResult,
  type I18nKeyDiff,
  type LocalizationConfig,
} from "../src/lib/planner/localized-feedback-post-tour";

// =============================================================================
// TEST SCENARIOS
// =============================================================================

interface TestScenario {
  museumName: string;
  stopsVisited: number;
  highlights: string;
  /** Simulate different interaction patterns */
  interactionType: "full-engagement" | "quick-skip" | "deep-dive";
}

const SCENARIOS: TestScenario[] = [
  { museumName: "The Metropolitan Museum of Art", stopsVisited: 8, highlights: "Starry Night, Temple of Dendur", interactionType: "full-engagement" },
  { museumName: "Musée du Louvre", stopsVisited: 6, highlights: "Mona Lisa, Venus de Milo", interactionType: "deep-dive" },
  { museumName: "Rijksmuseum", stopsVisited: 5, highlights: "Night Watch, Milkmaid", interactionType: "quick-skip" },
  { museumName: "Museo del Prado", stopsVisited: 7, highlights: "Las Meninas, Garden of Earthly Delights", interactionType: "full-engagement" },
  { museumName: "Museum of Modern Art", stopsVisited: 4, highlights: "Starry Night, Campbell's Soup", interactionType: "deep-dive" },
  { museumName: "British Museum", stopsVisited: 9, highlights: "Rosetta Stone, Parthenon Marbles", interactionType: "full-engagement" },
  { museumName: "National Gallery of Art", stopsVisited: 6, highlights: "Ginevra de' Benci, East Building", interactionType: "quick-skip" },
  { museumName: "Galleria degli Uffizi", stopsVisited: 5, highlights: "Birth of Venus, Primavera", interactionType: "deep-dive" },
  { museumName: "Israel Museum", stopsVisited: 7, highlights: "Dead Sea Scrolls, Shrine of the Book", interactionType: "full-engagement" },
  { museumName: "Museo Nacional de Antropología", stopsVisited: 8, highlights: "Piedra del Sol, Moctezuma's Headdress", interactionType: "deep-dive" },
];

// =============================================================================
// RESULT TYPES
// =============================================================================

interface CycleResult {
  cycle: number;
  language: Language;
  scenario: TestScenario;
  // Naive (BEFORE)
  naiveBundle: SessionCopyBundle;
  naiveMixedLang: MixedLanguageResult;
  naiveMixedCount: number;
  // Optimized (AFTER)
  optimizedBundle: SessionCopyBundle;
  optimizedMixedLang: MixedLanguageResult;
  optimizedMixedCount: number;
  // Tone consistency
  toneScore: number;
  toneNotes: string[];
  // Hard Fail
  hardFailPass: boolean;
  // Copy snapshots
  copySnapshots: { key: string; value: string }[];
}

interface GlobalSummary {
  totalCycles: number;
  naiveTotalMixed: number;
  optimizedTotalMixed: number;
  avgToneScore: number;
  hardFailPass: boolean;
  hardFailCount: number;
  i18nKeysAdded: number;
  i18nKeysChanged: number;
  perLanguage: Record<Language, {
    cycles: number;
    naiveMixed: number;
    optimizedMixed: number;
    avgTone: number;
  }>;
}

// =============================================================================
// MAIN
// =============================================================================

function runOptimizer(): void {
  console.log("=".repeat(80));
  console.log("  Agent P14: Localized Feedback & Post-Tour Copy — 30-Cycle Optimizer");
  console.log("=".repeat(80));
  console.log();

  const allResults: CycleResult[] = [];

  let totalNaiveMixed = 0;
  let totalOptimizedMixed = 0;
  let sumTone = 0;
  let hardFailCount = 0;
  const perLang: Record<Language, { cycles: number; naiveMixed: number; optimizedMixed: number; sumTone: number }> = {
    en: { cycles: 0, naiveMixed: 0, optimizedMixed: 0, sumTone: 0 },
    es: { cycles: 0, naiveMixed: 0, optimizedMixed: 0, sumTone: 0 },
    he: { cycles: 0, naiveMixed: 0, optimizedMixed: 0, sumTone: 0 },
  };

  for (let cycle = 1; cycle <= 30; cycle++) {
    const config = localizationConfigForCycle(cycle);
    const lang = config.sessionLanguage;
    const scenario = SCENARIOS[(cycle - 1) % SCENARIOS.length];

    // BEFORE: Naive bundle (English for all)
    const naiveBundle = buildNaiveSessionCopy(lang);
    const naiveMixed = detectMixedLanguage(naiveBundle);

    // AFTER: Optimized bundle (correct language)
    const optimizedBundle = buildSessionCopyBundle(lang);
    const optimizedMixed = detectMixedLanguage(optimizedBundle);

    // Tone consistency
    const { score: toneScore, notes: toneNotes } = measureToneConsistency(optimizedBundle);

    // Hard Fail
    const hardFailPass = !optimizedMixed.hasMixedLanguage;

    // Copy snapshots — resolved templates for this scenario
    const pt = optimizedBundle.postTour;
    const fb = optimizedBundle.feedback;
    const snapshots = [
      { key: "feedback.ratePrompt", value: fb.ratePrompt },
      { key: "feedback.thankYou.loved", value: fb.thankYou.loved },
      { key: "feedback.adjustments.slowingDown", value: fb.adjustments.slowingDown },
      { key: "postTour.recommendationsSubtitle", value: resolveTemplate(pt.recommendationsSubtitle, { museum: scenario.museumName }) },
      { key: "postTour.basedOnStops", value: resolveTemplate(pt.basedOnStops, { count: scenario.stopsVisited }) },
      { key: "postTour.shareMessage", value: resolveTemplate(pt.shareMessage, { museum: scenario.museumName, highlights: scenario.highlights }) },
      { key: "postTour.tourComplete", value: pt.tourComplete },
      { key: "postTour.startMiniTour", value: pt.startMiniTour },
    ];

    const result: CycleResult = {
      cycle,
      language: lang,
      scenario,
      naiveBundle,
      naiveMixedLang: naiveMixed,
      naiveMixedCount: naiveMixed.violations.length,
      optimizedBundle,
      optimizedMixedLang: optimizedMixed,
      optimizedMixedCount: optimizedMixed.violations.length,
      toneScore,
      toneNotes,
      hardFailPass,
      copySnapshots: snapshots,
    };

    allResults.push(result);

    // Accumulate
    totalNaiveMixed += naiveMixed.violations.length;
    totalOptimizedMixed += optimizedMixed.violations.length;
    sumTone += toneScore;
    if (!hardFailPass) hardFailCount++;
    perLang[lang].cycles++;
    perLang[lang].naiveMixed += naiveMixed.violations.length;
    perLang[lang].optimizedMixed += optimizedMixed.violations.length;
    perLang[lang].sumTone += toneScore;

    // Progress
    if (cycle % 5 === 0 || cycle === 1) {
      console.log(
        `  Cycle ${String(cycle).padStart(2)}/30 | ${lang.toUpperCase()} | ` +
        `${scenario.museumName.slice(0, 30).padEnd(30)} | ` +
        `Mixed: ${naiveMixed.violations.length}→${optimizedMixed.violations.length} | ` +
        `Tone: ${toneScore.toFixed(2)} | ` +
        `HF: ${hardFailPass ? "PASS" : "FAIL ❌"}`
      );
    }
  }

  // Compute i18n key diffs
  let keysAdded = 0;
  let keysChanged = 0;
  for (const lang of CONTENT_LANGUAGES) {
    const diffs = computeI18nKeyDiff(lang);
    keysAdded += diffs.filter(d => d.status === "added").length;
    keysChanged += diffs.filter(d => d.status === "changed").length;
  }

  const summary: GlobalSummary = {
    totalCycles: 30,
    naiveTotalMixed: totalNaiveMixed,
    optimizedTotalMixed: totalOptimizedMixed,
    avgToneScore: sumTone / 30,
    hardFailPass: hardFailCount === 0,
    hardFailCount,
    i18nKeysAdded: keysAdded,
    i18nKeysChanged: keysChanged,
    perLanguage: langRecord({
      en: { cycles: perLang.en.cycles, naiveMixed: perLang.en.naiveMixed, optimizedMixed: perLang.en.optimizedMixed, avgTone: perLang.en.cycles > 0 ? perLang.en.sumTone / perLang.en.cycles : 0 },
      es: { cycles: perLang.es.cycles, naiveMixed: perLang.es.naiveMixed, optimizedMixed: perLang.es.optimizedMixed, avgTone: perLang.es.cycles > 0 ? perLang.es.sumTone / perLang.es.cycles : 0 },
      he: { cycles: perLang.he.cycles, naiveMixed: perLang.he.naiveMixed, optimizedMixed: perLang.he.optimizedMixed, avgTone: perLang.he.cycles > 0 ? perLang.he.sumTone / perLang.he.cycles : 0 },
    }),
  };

  console.log();
  console.log("─".repeat(80));
  console.log("  GLOBAL SUMMARY");
  console.log("─".repeat(80));
  console.log(`  Total cycles:                   30`);
  console.log(`  Mixed-language violations BEFORE: ${summary.naiveTotalMixed}`);
  console.log(`  Mixed-language violations AFTER:  ${summary.optimizedTotalMixed}`);
  console.log(`  Avg tone consistency:            ${summary.avgToneScore.toFixed(3)}`);
  console.log(`  Hard Fail:                       ${summary.hardFailPass ? "PASS ✅" : `FAIL ❌ (${hardFailCount})`}`);
  console.log(`  i18n keys added:                 ${summary.i18nKeysAdded}`);
  console.log(`  i18n keys changed:               ${summary.i18nKeysChanged}`);
  console.log(`  Per language:`);
  for (const lang of CONTENT_LANGUAGES) {
    const p = summary.perLanguage[lang];
    console.log(`    ${lang.toUpperCase()}: ${p.cycles} cycles | Mixed: ${p.naiveMixed}→${p.optimizedMixed} | Tone: ${p.avgTone.toFixed(3)}`);
  }
  console.log();

  generateReport(allResults, summary);
}

// =============================================================================
// REPORT GENERATION
// =============================================================================

function generateReport(results: CycleResult[], summary: GlobalSummary): void {
  const L: string[] = [];

  L.push("# Agent P14: Localized Feedback & Post-Tour Copy — 30-Cycle Report");
  L.push("");

  // ── SUMMARY ───────────────────────────────────────────────────────
  L.push("## Summary");
  L.push("");
  L.push("| Metric | Value |");
  L.push("|--------|-------|");
  L.push(`| Total cycles | ${summary.totalCycles} |`);
  L.push(`| Mixed-language violations (BEFORE) | ${summary.naiveTotalMixed} |`);
  L.push(`| Mixed-language violations (AFTER) | ${summary.optimizedTotalMixed} |`);
  L.push(`| Avg tone consistency | ${summary.avgToneScore.toFixed(3)} |`);
  L.push(`| **Hard Fail** | **${summary.hardFailPass ? "PASS ✅" : "FAIL ❌"}** |`);
  L.push(`| i18n keys added | ${summary.i18nKeysAdded} |`);
  L.push(`| i18n keys changed (inline→structured) | ${summary.i18nKeysChanged} |`);
  L.push("");

  // ── HARD FAIL ─────────────────────────────────────────────────────
  L.push("## Hard Fail: Mixed-Language UI in a Session");
  L.push("");
  if (summary.hardFailPass) {
    L.push("**PASS**: No mixed-language violations were found in any session.");
    L.push(`The naive (BEFORE) system had **${summary.naiveTotalMixed}** mixed-language violations (English copy in ES/HE sessions).`);
    L.push("All violations were eliminated by using structured per-language copy bundles.");
  } else {
    L.push("**FAIL**: Mixed-language copy was detected in optimized sessions.");
    const failed = results.filter(r => !r.hardFailPass);
    for (const r of failed.slice(0, 5)) {
      L.push(`- Cycle ${r.cycle} (${r.language}): ${r.optimizedMixedCount} violations`);
      for (const v of r.optimizedMixedLang.violations.slice(0, 3)) {
        L.push(`  - ${v.key}: expected ${v.expectedLanguage}, got ${v.detectedLanguage} — "${v.text}"`);
      }
    }
  }
  L.push("");

  // ── PER-LANGUAGE RESULTS ──────────────────────────────────────────
  L.push("## Results by Language");
  L.push("");
  L.push("| Language | Cycles | Mixed (Before) | Mixed (After) | Avg Tone |");
  L.push("|----------|--------|---------------|--------------|----------|");
  for (const lang of CONTENT_LANGUAGES) {
    const p = summary.perLanguage[lang];
    const label = lang === "en" ? "English" : lang === "es" ? "Spanish" : "Hebrew";
    L.push(`| ${label} (${lang}) | ${p.cycles} | ${p.naiveMixed} | ${p.optimizedMixed} | ${p.avgTone.toFixed(3)} |`);
  }
  L.push("");

  // ── I18N KEY DIFFS ────────────────────────────────────────────────
  L.push("## i18n Key Diffs");
  L.push("");
  L.push("The following keys were added or changed from inline ternaries to structured i18n lookups:");
  L.push("");

  for (const lang of CONTENT_LANGUAGES) {
    const label = lang === "en" ? "English" : lang === "es" ? "Spanish" : "Hebrew";
    const diffs = computeI18nKeyDiff(lang);
    L.push(`### ${label} (${lang})`);
    L.push("");
    L.push("| Key | Status | Value |");
    L.push("|-----|--------|-------|");
    for (const d of diffs.slice(0, 20)) {
      const val = d.newValue.length > 60 ? d.newValue.slice(0, 57) + "..." : d.newValue;
      L.push(`| \`${d.key}\` | ${d.status} | ${val} |`);
    }
    if (diffs.length > 20) {
      L.push(`| ... | ... | *(${diffs.length - 20} more)* |`);
    }
    L.push("");
  }

  // ── COPY SNAPSHOTS ────────────────────────────────────────────────
  L.push("## Copy Usage Snapshots");
  L.push("");
  L.push("Below are representative snapshots showing how localized copy looks in real scenarios.");
  L.push("");

  const seenLangs = new Set<string>();
  let snapCount = 0;

  for (const r of results) {
    if (snapCount >= 6) break;
    if (seenLangs.has(r.language) && snapCount > 2) continue;
    seenLangs.add(r.language);

    const label = r.language === "en" ? "English" : r.language === "es" ? "Spanish" : "Hebrew";
    L.push(`### ${label} Session — ${r.scenario.museumName}`);
    L.push("");
    L.push("| Key | Copy |");
    L.push("|-----|------|");
    for (const s of r.copySnapshots) {
      const val = s.value.length > 80 ? s.value.slice(0, 77) + "..." : s.value;
      L.push(`| \`${s.key}\` | ${val} |`);
    }
    L.push("");
    snapCount++;
  }

  // ── CYCLE TABLE ───────────────────────────────────────────────────
  L.push("## Cycle-by-Cycle Summary");
  L.push("");
  L.push("| Cycle | Lang | Museum | Mixed B→A | Tone | Hard Fail |");
  L.push("|-------|------|--------|-----------|------|-----------|");
  for (const r of results) {
    L.push(
      `| ${r.cycle} | ${r.language.toUpperCase()} | ${r.scenario.museumName.slice(0, 25)} | ` +
      `${r.naiveMixedCount}→${r.optimizedMixedCount} | ` +
      `${r.toneScore.toFixed(2)} | ${r.hardFailPass ? "PASS" : "FAIL ❌"} |`
    );
  }
  L.push("");

  L.push("---");
  L.push(`*Generated: ${new Date().toISOString()}*`);

  // Write report
  const reportDir = path.join(process.cwd(), "reports");
  if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
  const reportPath = path.join(reportDir, "p14_localized_feedback_report.md");
  fs.writeFileSync(reportPath, L.join("\n"), "utf-8");
  console.log(`  Report written to: ${reportPath}`);
}

// =============================================================================
// RUN
// =============================================================================

runOptimizer();

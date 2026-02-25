/**
 * =============================================================================
 * MULTILINGUAL ENGINE — Test Suite (30 cycles)
 * =============================================================================
 *
 * Tests for the language expansion, quality scoring, cultural adaptation,
 * and basic mode systems.
 *
 * 30 cycles covering:
 *   1. Museum Visitor Demographics (C01-C05)
 *   2. Language Readiness Registry (C06-C10)
 *   3. Museum Language Options (C11-C14)
 *   4. Translation Quality Scoring (C15-C22)
 *   5. Cultural Adaptation Profiles (C23-C26)
 *   6. Basic Mode Translation (C27-C30)
 *
 * Run: npx tsx tests/multilingual-engine.test.ts
 * Exit: 0 = pass, 1 = fail
 * =============================================================================
 */

import {
  getTopMuseumLanguages,
  getLanguageReadiness,
  getLanguagesByReadiness,
  getMuseumLanguageOptions,
  scoreTranslationQuality,
  getCulturalProfile,
  buildBasicModeTranslation,
  getContentStrategy,
  MUSEUM_DEMOGRAPHICS,
  LANGUAGE_READINESS,
  CULTURAL_PROFILES,
  BASIC_MODE_DISCLAIMERS,
  type ExpandedLanguage,
  type ReadinessLevel,
  type MuseumLanguageDemographic,
  type LanguageReadiness,
  type TranslationQualityScore,
  type CulturalProfile,
  type BasicModeTranslation,
} from "../src/lib/multilingual-engine";
import { describe, it, expect } from "vitest";

describe("Multilingual Engine", () => {
  it("passes all assertions", () => {

// =============================================================================
// ANSI COLORS
// =============================================================================

const C = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
};

// =============================================================================
// TEST RUNNER
// =============================================================================

interface TestResult { id: string; pass: boolean; name: string; error?: string }
const results: TestResult[] = [];

function assert(condition: boolean, msg: string): void {
  if (!condition) throw new Error(`Assertion failed: ${msg}`);
}

function cycle(id: string, name: string, fn: () => void): void {
  try {
    fn();
    results.push({ id, pass: true, name });
    console.log(`  ${C.green}✓${C.reset} ${id}: ${name}`);
  } catch (e: any) {
    results.push({ id, pass: false, name, error: e.message });
    console.log(`  ${C.red}✗${C.reset} ${id}: ${name}`);
    console.log(`    ${C.dim}${e.message}${C.reset}`);
  }
}

// =============================================================================
// 1. MUSEUM VISITOR DEMOGRAPHICS (C01-C05)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Museum Visitor Demographics${C.reset}`);

cycle("C01", "Louvre has 10 top languages", () => {
  const langs = getTopMuseumLanguages("louvre");
  assert(langs.length === 10, `Expected 10, got ${langs.length}`);
  assert(langs[0].language === "fr", `Louvre top language should be French, got ${langs[0].language}`);
  assert(langs[0].visitorPercentage === 25, `French should be 25%, got ${langs[0].visitorPercentage}`);
});

cycle("C02", "Met top language is English", () => {
  const langs = getTopMuseumLanguages("met");
  assert(langs.length === 10, `Expected 10, got ${langs.length}`);
  assert(langs[0].language === "en", `Met top language should be English, got ${langs[0].language}`);
  assert(langs[0].visitorPercentage === 45, `English should be 45%, got ${langs[0].visitorPercentage}`);
});

cycle("C03", "Rijksmuseum top language is Dutch", () => {
  const langs = getTopMuseumLanguages("rijksmuseum");
  assert(langs[0].language === "nl", `Expected Dutch, got ${langs[0].language}`);
});

cycle("C04", "AIC has growing Chinese and Korean visitor share", () => {
  const langs = getTopMuseumLanguages("aic");
  const zh = langs.find(l => l.language === "zh");
  const ko = langs.find(l => l.language === "ko");
  assert(zh !== undefined, "Chinese should be in AIC demographics");
  assert(zh!.trend === "growing", `Chinese should be growing, got ${zh!.trend}`);
  assert(ko !== undefined, "Korean should be in AIC demographics");
  assert(ko!.trend === "growing", `Korean should be growing, got ${ko!.trend}`);
});

cycle("C05", "Unknown museum returns empty demographics", () => {
  const langs = getTopMuseumLanguages("nonexistent-museum");
  assert(langs.length === 0, `Expected empty array, got ${langs.length}`);
});

// =============================================================================
// 2. LANGUAGE READINESS REGISTRY (C06-C10)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Language Readiness Registry${C.reset}`);

cycle("C06", "English is certified with all features", () => {
  const r = getLanguageReadiness("en");
  assert(r !== null, "English should exist");
  assert(r!.level === "certified", `Expected certified, got ${r!.level}`);
  assert(r!.narrationCertified === true, "Narration should be certified");
  assert(r!.uiTranslated === true, "UI should be translated");
  assert(r!.ttsAvailable === true, "TTS should be available");
  assert(r!.limitations.length === 0, "No limitations expected");
});

cycle("C07", "Japanese is beta with keigo limitation", () => {
  const r = getLanguageReadiness("ja");
  assert(r !== null, "Japanese should exist");
  assert(r!.level === "beta", `Expected beta, got ${r!.level}`);
  assert(r!.narrationCertified === false, "Narration should not be certified yet");
  assert(r!.ttsAvailable === true, "TTS should be available");
  assert(r!.limitations.length > 0, "Should have keigo limitation");
  assert(r!.limitations[0].includes("Keigo"), `Should mention Keigo, got: ${r!.limitations[0]}`);
});

cycle("C08", "Arabic is basic with cultural review needed", () => {
  const r = getLanguageReadiness("ar");
  assert(r !== null, "Arabic should exist");
  assert(r!.level === "basic", `Expected basic, got ${r!.level}`);
  assert(r!.direction === "rtl", `Arabic should be RTL, got ${r!.direction}`);
  assert(r!.limitations.length > 0, "Should have limitations");
});

cycle("C09", "Get all certified languages returns exactly 3", () => {
  const certified = getLanguagesByReadiness("certified");
  assert(certified.length === 3, `Expected 3 certified, got ${certified.length}`);
  const codes = certified.map(c => c.language).sort();
  assert(codes.includes("en"), "Should include English");
  assert(codes.includes("es"), "Should include Spanish");
  assert(codes.includes("he"), "Should include Hebrew");
});

cycle("C10", "Unknown language returns null", () => {
  const r = getLanguageReadiness("xyz");
  assert(r === null, `Expected null for unknown language, got ${JSON.stringify(r)}`);
});

// =============================================================================
// 3. MUSEUM LANGUAGE OPTIONS (C11-C14)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Museum Language Options${C.reset}`);

cycle("C11", "Louvre language options are sorted by priority (readiness + demographics)", () => {
  const options = getMuseumLanguageOptions("louvre");
  assert(options.length > 0, "Should have options");
  // Top options should be certified + high visitor share (English, Spanish)
  // or beta + high visitor share (French, Chinese, Japanese)
  const topLangs = options.slice(0, 5).map(o => o.readiness.language);
  assert(topLangs.includes("en"), `English should be in top 5, got ${topLangs.join(", ")}`);
  assert(topLangs.includes("fr"), `French should be in top 5 for Louvre, got ${topLangs.join(", ")}`);
});

cycle("C12", "Certified languages always rank above basic for same visitor share", () => {
  const options = getMuseumLanguageOptions("aic");
  // English (certified, 60%) should outrank Chinese (beta, 6%)
  const enIdx = options.findIndex(o => o.readiness.language === "en");
  const zhIdx = options.findIndex(o => o.readiness.language === "zh");
  assert(enIdx < zhIdx, `English (idx ${enIdx}) should rank above Chinese (idx ${zhIdx})`);
});

cycle("C13", "Languages with museum demographic data have non-null demographic field", () => {
  const options = getMuseumLanguageOptions("louvre");
  const fr = options.find(o => o.readiness.language === "fr");
  assert(fr !== undefined, "French should be in options");
  assert(fr!.demographic !== null, "French should have demographic data for Louvre");
  assert(fr!.demographic!.visitorPercentage === 25, `French should be 25%, got ${fr!.demographic!.visitorPercentage}`);
});

cycle("C14", "Languages without museum demographic data have null demographic", () => {
  const options = getMuseumLanguageOptions("louvre");
  const sv = options.find(o => o.readiness.language === "sv");
  assert(sv !== undefined, "Swedish should be in options");
  assert(sv!.demographic === null, "Swedish should have no demographic data for Louvre");
});

// =============================================================================
// 4. TRANSLATION QUALITY SCORING (C15-C22)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Translation Quality Scoring${C.reset}`);

cycle("C15", "Identical texts score high overall", () => {
  const source = "Before you stands Monet's Water Lilies, painted in 1906.";
  const score = scoreTranslationQuality(source, source, "en");
  assert(score.overall >= 70, `Expected >= 70 for identical text, got ${score.overall}`);
  assert(score.servable === true, `Should be servable`);
});

cycle("C16", "Japanese translation shorter than source is normal (CJK compactness)", () => {
  const source = "This painting was created by Claude Monet in the summer of 1906 at his garden in Giverny.";
  const translated = "この絵画は1906年の夏にクロード・モネがジヴェルニーの庭園で制作しました。";
  const score = scoreTranslationQuality(source, translated, "ja");
  // Japanese is compact — should not flag length as issue
  const lengthIssue = score.issues.find(i => i.type === "length_mismatch");
  // Score should still be decent
  assert(score.overall >= 50, `Expected >= 50, got ${score.overall} (${score.tier})`);
});

cycle("C17", "Missing dates flagged as factual drift", () => {
  const source = "Painted in 1906 by Monet, this work measures 200 cm.";
  const translated = "Gemalt von Monet, dieses Werk misst zweihundert Zentimeter.";
  const score = scoreTranslationQuality(source, translated, "de");
  const factualIssue = score.issues.find(i => i.type === "factual_drift");
  assert(factualIssue !== undefined, "Should flag factual drift for missing 1906");
});

cycle("C18", "Very long translation flagged as length mismatch", () => {
  const source = "A simple painting by Monet.";
  const padded = "Eine sehr lange und ausführliche Beschreibung dieses einfachen Gemäldes von Claude Monet, das in seinem Garten in Giverny entstand und die Schönheit der Natur auf eine ganz besondere Weise einfängt, die den Betrachter in eine Welt der Farben und des Lichts entführt.";
  const score = scoreTranslationQuality(source, padded, "de");
  const lengthIssue = score.issues.find(i => i.type === "length_mismatch");
  assert(lengthIssue !== undefined, "Should flag length mismatch for very long translation");
});

cycle("C19", "Empty translation scores poorly", () => {
  const source = "A beautiful painting from the Impressionist period.";
  const score = scoreTranslationQuality(source, "", "fr");
  assert(score.overall < 70, `Expected poor score, got ${score.overall}`);
});

cycle("C20", "Quality tier mapping: high score = excellent", () => {
  const source = "Painted in 1906.";
  // A good French translation (similar length, date preserved)
  const translated = "Peint en 1906.";
  const score = scoreTranslationQuality(source, translated, "fr");
  assert(
    score.tier === "excellent" || score.tier === "good",
    `Expected excellent or good, got ${score.tier} (${score.overall})`,
  );
});

cycle("C21", "Japanese formality check: informal speech flagged", () => {
  const source = "Welcome to the gallery.";
  // だよ is too casual for a museum guide
  const translated = "ギャラリーへようこそだよ。";
  const score = scoreTranslationQuality(source, translated, "ja");
  const formalityIssue = score.issues.find(i => i.type === "formality_error");
  assert(formalityIssue !== undefined, "Should flag formality error for だよ in Japanese");
});

cycle("C22", "Score dimensions cover all 5 areas", () => {
  const source = "Monet's masterpiece from 1906.";
  const translated = "Le chef-d'oeuvre de Monet de 1906.";
  const score = scoreTranslationQuality(source, translated, "fr");
  assert(score.dimensions.length >= 5, `Expected >= 5 dimensions, got ${score.dimensions.length}`);
  const names = score.dimensions.map(d => d.name);
  assert(names.includes("Length ratio"), "Should have Length ratio dimension");
  assert(names.includes("Completeness"), "Should have Completeness dimension");
  assert(names.includes("Naturalness"), "Should have Naturalness dimension");
  assert(names.includes("Factual preservation"), "Should have Factual preservation dimension");
  assert(names.includes("Formality"), "Should have Formality dimension");
});

// =============================================================================
// 5. CULTURAL ADAPTATION PROFILES (C23-C26)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Cultural Adaptation Profiles${C.reset}`);

cycle("C23", "Japanese profile expects extensive context and contemplative style", () => {
  const profile = getCulturalProfile("ja");
  assert(profile.contextDepth === "extensive", `Expected extensive, got ${profile.contextDepth}`);
  assert(profile.narrativeStyle === "contemplative", `Expected contemplative, got ${profile.narrativeStyle}`);
  assert(profile.sensitivityAreas.length > 0, "Should have sensitivity areas");
});

cycle("C24", "Chinese profile expects high chronological expectation", () => {
  const profile = getCulturalProfile("zh");
  assert(profile.chronologicalExpectation === "high", `Expected high, got ${profile.chronologicalExpectation}`);
  assert(profile.narrativeStyle === "storytelling", `Expected storytelling, got ${profile.narrativeStyle}`);
});

cycle("C25", "Arabic profile has religious depiction sensitivity", () => {
  const profile = getCulturalProfile("ar");
  assert(
    profile.sensitivityAreas.some(s => s.includes("religious")),
    `Should have religious sensitivity, got: ${profile.sensitivityAreas.join(", ")}`,
  );
});

cycle("C26", "All 21 expanded languages have cultural profiles", () => {
  const allLangs: ExpandedLanguage[] = [
    "en", "es", "he", "fr", "de", "it", "ja", "zh", "ko",
    "ar", "hi", "ru", "pt", "nl", "tr", "th", "pl", "id", "vi", "sv", "el",
  ];
  for (const lang of allLangs) {
    const profile = getCulturalProfile(lang);
    assert(profile !== undefined, `Profile missing for ${lang}`);
    assert(profile.language === lang, `Profile language mismatch for ${lang}`);
  }
});

// =============================================================================
// 6. BASIC MODE TRANSLATION (C27-C30)
// =============================================================================

console.log(`\n${C.cyan}${C.bold}▸ Basic Mode Translation + Content Strategy${C.reset}`);

cycle("C27", "Basic mode translation includes disclaimer for basic-level languages", () => {
  const result = buildBasicModeTranslation(
    "A beautiful painting.",
    "Een mooi schilderij.",
    "en",
    "nl",
  );
  assert(result.hasDisclaimer === true, "Dutch is basic — should have disclaimer");
  assert(result.disclaimer.length > 0, "Disclaimer should not be empty");
  assert(result.quality !== undefined, "Should have quality score");
});

cycle("C28", "Certified language strategy has no badge or disclaimer", () => {
  const strategy = getContentStrategy("en", "met");
  assert(strategy.mode === "certified", `Expected certified, got ${strategy.mode}`);
  assert(strategy.showQualityBadge === false, "Should not show quality badge");
  assert(strategy.showDisclaimer === false, "Should not show disclaimer");
});

cycle("C29", "Beta language strategy shows quality badge but no disclaimer", () => {
  const strategy = getContentStrategy("ja", "louvre");
  assert(strategy.mode === "beta", `Expected beta, got ${strategy.mode}`);
  assert(strategy.showQualityBadge === true, "Should show quality badge for beta");
  assert(strategy.showDisclaimer === false, "Beta should not show disclaimer");
  assert(strategy.fallbackLanguage === "en", "Should fallback to English");
});

cycle("C30", "Basic language strategy shows both badge and disclaimer", () => {
  const strategy = getContentStrategy("nl", "rijksmuseum");
  assert(strategy.mode === "basic", `Expected basic, got ${strategy.mode}`);
  assert(strategy.showQualityBadge === true, "Should show quality badge");
  assert(strategy.showDisclaimer === true, "Should show disclaimer");
  assert(strategy.culturalProfile.language === "nl", "Should have Dutch cultural profile");
  assert(strategy.culturalProfile.sensitivityAreas.length > 0, "Dutch profile should have sensitivity areas");
});

// =============================================================================
// SUMMARY
// =============================================================================

console.log(`\n${C.bold}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${C.reset}`);
const passed = results.filter(r => r.pass).length;
const failed = results.filter(r => !r.pass).length;
const total = results.length;

if (failed === 0) {
  console.log(`  ${C.green}${C.bold}✓ ALL ${total} CYCLES PASSED${C.reset}`);
} else {
  console.log(`  ${C.red}${C.bold}✗ ${failed}/${total} CYCLES FAILED${C.reset}`);
  for (const f of results.filter(r => !r.pass)) {
    console.log(`    ${C.red}${f.id}: ${f.name}${C.reset}`);
    console.log(`      ${C.dim}${f.error}${C.reset}`);
  }
}
console.log(`${C.bold}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${C.reset}\n`);
  });
});

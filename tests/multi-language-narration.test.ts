/**
 * =============================================================================
 * AGENT D27: MULTI-LANGUAGE NARRATION ENGINE — 30-CYCLE TEST SUITE
 * =============================================================================
 *
 * Cycle  1-8:  Language-Culture Adaptation Layer
 * Cycle  9-14: Script-Aware TTS Directives
 * Cycle 15-20: Cross-Language Consistency Validator
 * Cycle 21-25: Language Detection + Auto-Switch
 * Cycle 26-30: Hard-fail validators + full integration
 *
 * =============================================================================
 */

import {
  // Types
  type NarrationLanguage,
  type LanguageProfile,
  type CulturalAdaptation,
  type SSMLDirective,
  type FactualEntity,
  type SensitivityConcern,
  type ConsistencyValidation,
  type LanguageSwitchRequest,
  type LanguageSwitchResult,
  type MultiLanguageNarration,
  type LanguageAdaptedNarration,
  type EngineValidation,

  // Constants
  LANGUAGE_PROFILES,
  ALL_NARRATION_LANGUAGES,
  CULTURAL_ADAPTATIONS,
  FORMALITY_MARKERS,
  SPEAKING_RATES,

  // Functions
  getAdaptationsForLanguage,
  applyCulturalAdaptations,
  getFormality,
  generateSSML,
  isRTL,
  isCJK,
  extractFactualEntities,
  validateFactualConsistency,
  validateProvenancePreservation,
  detectSensitivityConcerns,
  validateCrossLanguageConsistency,
  detectLanguageFromLocale,
  switchLanguage,
  detectLanguageFromText,
  adaptNarration,
  generateMultiLanguageNarration,
  validateEngine,
} from "../src/lib/planner/multi-language-narration";
import { describe, it, expect } from "vitest";

describe("Multi Language Narration", () => {
  it("passes all assertions", () => {

// =============================================================================
// HELPERS
// =============================================================================

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) {
    passed++;
  } else {
    failed++;
    console.error(`  ✗ FAIL: ${msg}`);
  }
}

// =============================================================================
// CYCLE 1: LANGUAGE PROFILES — ALL 12 LANGUAGES
// =============================================================================
console.log("\n═══ CYCLE 1: Language Profiles — All 12 Languages ═══");

(() => {
  assert(ALL_NARRATION_LANGUAGES.length === 12, "C1: Exactly 12 languages supported");

  const expected: NarrationLanguage[] = ["en", "es", "fr", "de", "zh", "ja", "ar", "pt", "it", "ko", "hi", "ru"];
  for (const lang of expected) {
    assert(ALL_NARRATION_LANGUAGES.includes(lang), `C1: ${lang} is in ALL_NARRATION_LANGUAGES`);
    assert(LANGUAGE_PROFILES[lang] !== undefined, `C1: Profile exists for ${lang}`);
  }

  // Check every profile has required fields
  for (const lang of ALL_NARRATION_LANGUAGES) {
    const p = LANGUAGE_PROFILES[lang];
    assert(p.code === lang, `C1: ${lang} profile code matches`);
    assert(p.name.length > 0, `C1: ${lang} has a name`);
    assert(p.nativeName.length > 0, `C1: ${lang} has a native name`);
    assert(p.bcp47.length > 0, `C1: ${lang} has BCP 47 code`);
    assert(["latin", "cjk", "arabic", "devanagari", "cyrillic", "hangul"].includes(p.script), `C1: ${lang} has valid script type`);
    assert(["ltr", "rtl"].includes(p.direction), `C1: ${lang} has valid direction`);
  }
})();

// =============================================================================
// CYCLE 2: SCRIPT AND DIRECTION CORRECTNESS
// =============================================================================
console.log("\n═══ CYCLE 2: Script and Direction ═══");

(() => {
  assert(LANGUAGE_PROFILES.ar.direction === "rtl", "C2: Arabic is RTL");
  assert(LANGUAGE_PROFILES.en.direction === "ltr", "C2: English is LTR");
  assert(LANGUAGE_PROFILES.zh.direction === "ltr", "C2: Chinese is LTR");
  assert(LANGUAGE_PROFILES.ja.direction === "ltr", "C2: Japanese is LTR");
  assert(LANGUAGE_PROFILES.hi.direction === "ltr", "C2: Hindi is LTR");
  assert(LANGUAGE_PROFILES.ru.direction === "ltr", "C2: Russian is LTR");

  assert(isRTL("ar"), "C2: isRTL('ar') = true");
  assert(!isRTL("en"), "C2: isRTL('en') = false");
  assert(isCJK("zh"), "C2: isCJK('zh') = true");
  assert(isCJK("ja"), "C2: isCJK('ja') = true");
  assert(!isCJK("ko"), "C2: isCJK('ko') = false (hangul, not cjk)");
  assert(!isCJK("en"), "C2: isCJK('en') = false");

  assert(LANGUAGE_PROFILES.zh.script === "cjk", "C2: Chinese script = cjk");
  assert(LANGUAGE_PROFILES.ja.script === "cjk", "C2: Japanese script = cjk");
  assert(LANGUAGE_PROFILES.ko.script === "hangul", "C2: Korean script = hangul");
  assert(LANGUAGE_PROFILES.ar.script === "arabic", "C2: Arabic script = arabic");
  assert(LANGUAGE_PROFILES.hi.script === "devanagari", "C2: Hindi script = devanagari");
  assert(LANGUAGE_PROFILES.ru.script === "cyrillic", "C2: Russian script = cyrillic");
})();

// =============================================================================
// CYCLE 3: FORMALITY LEVELS
// =============================================================================
console.log("\n═══ CYCLE 3: Formality Levels ═══");

(() => {
  assert(LANGUAGE_PROFILES.ja.defaultFormality === "honorific", "C3: Japanese default = honorific");
  assert(LANGUAGE_PROFILES.de.defaultFormality === "formal", "C3: German default = formal");
  assert(LANGUAGE_PROFILES.fr.defaultFormality === "formal", "C3: French default = formal");
  assert(LANGUAGE_PROFILES.en.defaultFormality === "neutral", "C3: English default = neutral");

  assert(getFormality("ja", "museum_guide") === "honorific", "C3: Japanese museum = honorific");
  assert(getFormality("de", "museum_guide") === "formal", "C3: German museum = formal");
  assert(getFormality("ja", "casual") === "formal", "C3: Japanese casual downgrades to formal");
  assert(getFormality("en", "child_friendly") === "informal", "C3: English child-friendly = informal");

  // Formality markers exist for all languages
  for (const lang of ALL_NARRATION_LANGUAGES) {
    assert(FORMALITY_MARKERS[lang] !== undefined, `C3: Formality markers exist for ${lang}`);
    assert(FORMALITY_MARKERS[lang].formal.length > 0, `C3: ${lang} has formal markers`);
  }
})();

// =============================================================================
// CYCLE 4: HONORIFIC SYSTEMS
// =============================================================================
console.log("\n═══ CYCLE 4: Honorific Systems ═══");

(() => {
  assert(LANGUAGE_PROFILES.ja.hasHonorifics === true, "C4: Japanese has honorifics");
  assert(LANGUAGE_PROFILES.ko.hasHonorifics === true, "C4: Korean has honorifics");
  assert(LANGUAGE_PROFILES.hi.hasHonorifics === true, "C4: Hindi has honorifics");
  assert(LANGUAGE_PROFILES.en.hasHonorifics === false, "C4: English has no honorifics");
  assert(LANGUAGE_PROFILES.de.hasHonorifics === false, "C4: German has no honorifics (Sie/du is formality)");

  // Japanese keigo markers
  const jaHonorific = FORMALITY_MARKERS.ja.honorific;
  assert(jaHonorific.length >= 2, "C4: Japanese has multiple honorific markers");
  assert(jaHonorific.some(m => m.includes("いただ")), "C4: Japanese honorific includes humble form");

  // Korean honorific markers
  const koHonorific = FORMALITY_MARKERS.ko.honorific;
  assert(koHonorific.length >= 1, "C4: Korean has honorific markers");
})();

// =============================================================================
// CYCLE 5: CULTURAL ADAPTATION LIBRARY
// =============================================================================
console.log("\n═══ CYCLE 5: Cultural Adaptation Library ═══");

(() => {
  assert(CULTURAL_ADAPTATIONS.length >= 33, "C5: At least 33 cultural adaptations (3 idioms × 11 languages)");

  // Every non-English language has at least one adaptation
  for (const lang of ALL_NARRATION_LANGUAGES) {
    if (lang === "en") continue;
    const langAdaptations = getAdaptationsForLanguage(lang);
    assert(langAdaptations.length >= 3, `C5: ${lang} has ≥3 cultural adaptations`);
  }

  // All adaptations preserve meaning
  const meaningBreakers = CULTURAL_ADAPTATIONS.filter(a => !a.meaningPreserved);
  assert(meaningBreakers.length === 0, "C5: All adaptations preserve meaning");

  // All adaptations have rationale
  const noRationale = CULTURAL_ADAPTATIONS.filter(a => !a.rationale || a.rationale.length === 0);
  assert(noRationale.length === 0, "C5: All adaptations have rationale");
})();

// =============================================================================
// CYCLE 6: APPLY CULTURAL ADAPTATIONS
// =============================================================================
console.log("\n═══ CYCLE 6: Apply Cultural Adaptations ═══");

(() => {
  const text = "This masterpiece is just the tip of the iceberg of the artist's work.";
  
  const { adaptedText: esText, adaptationsMade: esAdapts } = applyCulturalAdaptations(text, "es");
  assert(esText.includes("punta del iceberg"), "C6: Spanish adaptation replaces 'tip of the iceberg'");
  assert(esAdapts.length === 1, "C6: One adaptation made for Spanish");

  const { adaptedText: zhText } = applyCulturalAdaptations(text, "zh");
  assert(zhText.includes("冰山一角"), "C6: Chinese adaptation uses '冰山一角'");

  const { adaptedText: jaText } = applyCulturalAdaptations(text, "ja");
  assert(jaText.includes("氷山の一角"), "C6: Japanese adaptation uses '氷山の一角'");

  // English stays unchanged
  const { adaptedText: enText, adaptationsMade: enAdapts } = applyCulturalAdaptations(text, "en");
  assert(enText === text, "C6: English text unchanged");
  assert(enAdapts.length === 0, "C6: No adaptations for English");
})();

// =============================================================================
// CYCLE 7: MULTIPLE IDIOMS IN ONE TEXT
// =============================================================================
console.log("\n═══ CYCLE 7: Multiple Idioms ═══");

(() => {
  const text = "Open your eyes to the fact that this is just the tip of the iceberg.";
  const { adaptedText, adaptationsMade } = applyCulturalAdaptations(text, "fr");
  assert(adaptationsMade.length === 2, "C7: Two adaptations made (open your eyes + tip of iceberg)");
  assert(adaptedText.includes("ouvrez les yeux"), "C7: 'Open your eyes' adapted to French");
  assert(adaptedText.includes("partie émergée de l'iceberg"), "C7: 'tip of the iceberg' adapted to French");
})();

// =============================================================================
// CYCLE 8: CULTURAL NOTES PER LANGUAGE
// =============================================================================
console.log("\n═══ CYCLE 8: Cultural Notes ═══");

(() => {
  for (const lang of ALL_NARRATION_LANGUAGES) {
    const notes = LANGUAGE_PROFILES[lang].culturalNotes;
    assert(notes.length >= 2, `C8: ${lang} has ≥2 cultural notes`);
  }

  // Specific cultural notes
  assert(LANGUAGE_PROFILES.ja.culturalNotes.some(n => n.toLowerCase().includes("keigo")), "C8: Japanese notes mention keigo");
  assert(LANGUAGE_PROFILES.de.culturalNotes.some(n => n.includes("Sie")), "C8: German notes mention Sie");
  assert(LANGUAGE_PROFILES.ar.culturalNotes.some(n => n.toLowerCase().includes("right-to-left")), "C8: Arabic notes mention RTL");
  assert(LANGUAGE_PROFILES.zh.culturalNotes.some(n => n.toLowerCase().includes("classical")), "C8: Chinese notes mention classical references");
})();

// =============================================================================
// CYCLE 9: SPEAKING RATES
// =============================================================================
console.log("\n═══ CYCLE 9: Speaking Rates ═══");

(() => {
  assert(SPEAKING_RATES.en === 1.0, "C9: English baseline = 1.0");
  assert(SPEAKING_RATES.ja === 0.80, "C9: Japanese ~20% slower than English");
  assert(SPEAKING_RATES.ja < SPEAKING_RATES.en, "C9: Japanese slower than English");
  assert(SPEAKING_RATES.zh < SPEAKING_RATES.en, "C9: Chinese slower than English");
  assert(SPEAKING_RATES.de < SPEAKING_RATES.en, "C9: German slightly slower");

  // All rates are reasonable (0.7 - 1.2)
  for (const lang of ALL_NARRATION_LANGUAGES) {
    assert(SPEAKING_RATES[lang] >= 0.7 && SPEAKING_RATES[lang] <= 1.2, `C9: ${lang} rate ${SPEAKING_RATES[lang]} in range [0.7, 1.2]`);
  }
})();

// =============================================================================
// CYCLE 10: SSML GENERATION — BASIC
// =============================================================================
console.log("\n═══ CYCLE 10: SSML Generation — Basic ═══");

(() => {
  const ssml = generateSSML("Welcome to the gallery.", "en");
  assert(ssml.ssml.startsWith("<speak"), "C10: SSML starts with <speak>");
  assert(ssml.ssml.includes('xml:lang="en-US"'), "C10: SSML has en-US lang");
  assert(ssml.ssml.includes("prosody"), "C10: SSML includes prosody tag");
  assert(ssml.rate === "100%", "C10: English rate = 100%");
  assert(ssml.direction === "ltr", "C10: English direction = ltr");
  assert(ssml.lang === "en-US", "C10: BCP 47 code = en-US");
})();

// =============================================================================
// CYCLE 11: SSML GENERATION — JAPANESE (SLOW RATE)
// =============================================================================
console.log("\n═══ CYCLE 11: SSML — Japanese Slow Rate ═══");

(() => {
  const ssml = generateSSML("ようこそギャラリーへ。", "ja");
  assert(ssml.rate === "80%", "C11: Japanese rate = 80% (~20% slower)");
  assert(ssml.ssml.includes('xml:lang="ja-JP"'), "C11: SSML has ja-JP lang");
  assert(ssml.hasPhonemeHints === true, "C11: CJK has phoneme hint flag");
})();

// =============================================================================
// CYCLE 12: SSML GENERATION — ARABIC RTL
// =============================================================================
console.log("\n═══ CYCLE 12: SSML — Arabic RTL ═══");

(() => {
  const ssml = generateSSML("مرحباً بكم في المعرض", "ar");
  assert(ssml.direction === "rtl", "C12: Arabic SSML direction = rtl");
  assert(ssml.ssml.includes('xml:lang="ar-SA"'), "C12: Arabic BCP 47 = ar-SA");
  assert(ssml.rate === "90%", "C12: Arabic rate = 90%");
  assert(ssml.hasPhonemeHints === true, "C12: Arabic has phoneme hint flag");
})();

// =============================================================================
// CYCLE 13: SSML — PHONEME HINTS FOR PROPER NOUNS
// =============================================================================
console.log("\n═══ CYCLE 13: SSML — Phoneme Hints ═══");

(() => {
  const ssml = generateSSML("这幅画是Monet在1906年创作的。", "zh");
  assert(ssml.ssml.includes("phoneme"), "C13: Chinese SSML includes phoneme tag for 'Monet'");
  assert(ssml.ssml.includes('ph="moʊˈneɪ"'), "C13: Monet IPA pronunciation included");

  // Test with Van Gogh
  const ssml2 = generateSSML("Van Goghの傑作です。", "ja");
  assert(ssml2.ssml.includes("phoneme"), "C13: Japanese SSML includes phoneme for Van Gogh");
})();

// =============================================================================
// CYCLE 14: SSML — EMPHASIS AND PAUSES
// =============================================================================
console.log("\n═══ CYCLE 14: SSML — Emphasis & Pauses ═══");

(() => {
  const ssml = generateSSML("Look at this masterpiece. It is stunning.", "en", {
    emphasisWords: ["masterpiece"],
    pauseAfterSentences: true,
  });
  assert(ssml.ssml.includes("<emphasis"), "C14: Emphasis tag present");
  assert(ssml.ssml.includes("masterpiece"), "C14: Emphasized word present");
  assert(ssml.ssml.includes("break time="), "C14: Pause break present");

  // CJK pauses use different punctuation
  const ssmlCJK = generateSSML("素晴らしい作品です。感動的です。", "ja", {
    pauseAfterSentences: true,
  });
  assert(ssmlCJK.ssml.includes("400ms"), "C14: CJK sentence pause = 400ms");
})();

// =============================================================================
// CYCLE 15: FACTUAL ENTITY EXTRACTION
// =============================================================================
console.log("\n═══ CYCLE 15: Factual Entity Extraction ═══");

(() => {
  const text = "This painting was created in 1906. It measures 73.7 × 92.1 cm.";
  const entities = extractFactualEntities(text);

  const dates = entities.filter(e => e.type === "date");
  assert(dates.length >= 1, "C15: At least 1 date extracted");
  assert(dates.some(e => e.canonicalValue === "1906"), "C15: Year 1906 extracted");

  const dims = entities.filter(e => e.type === "dimension");
  assert(dims.length >= 1, "C15: At least 1 dimension extracted");
  assert(dims[0].canonicalValue.includes("73.7"), "C15: Dimension includes 73.7");
})();

// =============================================================================
// CYCLE 16: FACTUAL CONSISTENCY VALIDATION
// =============================================================================
console.log("\n═══ CYCLE 16: Factual Consistency ═══");

(() => {
  const entities: FactualEntity[] = [
    { text: "1906", type: "date", canonicalValue: "1906" },
    { text: "73.7 × 92.1 cm", type: "dimension", canonicalValue: "73.7 × 92.1 cm" },
  ];

  // Good: entities preserved
  const goodText = "Esta pintura fue creada en 1906. Mide 73.7 × 92.1 cm.";
  const goodResult = validateFactualConsistency(entities, goodText, "es");
  assert(goodResult.preserved === true, "C16: Factual entities preserved in Spanish");

  // Bad: date changed
  const badText = "Esta pintura fue creada en 1907. Mide 73.7 × 92.1 cm.";
  const badResult = validateFactualConsistency(entities, badText, "es");
  assert(badResult.preserved === false, "C16: Factual mismatch detected (1906 → 1907)");
  assert(badResult.mismatches.length >= 1, "C16: At least 1 mismatch reported");
})();

// =============================================================================
// CYCLE 17: PROVENANCE PRESERVATION
// =============================================================================
console.log("\n═══ CYCLE 17: Provenance Preservation ═══");

(() => {
  const sources = ["Metropolitan Museum Collection API", "IIIF Manifest"];
  const preserved = validateProvenancePreservation(sources, ["Metropolitan Museum Collection API", "IIIF Manifest"]);
  assert(preserved === true, "C17: Provenance preserved when sources match");

  const missing = validateProvenancePreservation(sources, ["Metropolitan Museum Collection API"]);
  assert(missing === false, "C17: Provenance mismatch when source missing");

  const empty = validateProvenancePreservation(sources, []);
  assert(empty === false, "C17: Provenance mismatch with empty sources");
})();

// =============================================================================
// CYCLE 18: SENSITIVITY DETECTION — RELIGIOUS
// =============================================================================
console.log("\n═══ CYCLE 18: Sensitivity — Religious ═══");

(() => {
  // Arabic religious sensitivity
  const arText = "هذا صنم قديم من الحضارة اليونانية";
  const arConcerns = detectSensitivityConcerns(arText, "ar");
  assert(arConcerns.length >= 1, "C18: Arabic religious sensitivity detected");
  assert(arConcerns[0].type === "religious", "C18: Concern type = religious");
  assert(arConcerns[0].severity === "high", "C18: Religious concern = high severity");

  // English has no religious concerns
  const enText = "This ancient idol represents Greek civilization.";
  const enConcerns = detectSensitivityConcerns(enText, "en");
  const enReligious = enConcerns.filter(c => c.type === "religious");
  assert(enReligious.length === 0, "C18: No religious sensitivity in English version");
})();

// =============================================================================
// CYCLE 19: SENSITIVITY DETECTION — COLONIAL
// =============================================================================
console.log("\n═══ CYCLE 19: Sensitivity — Colonial ═══");

(() => {
  const text = "This primitive art form comes from the tribal region.";
  const concerns = detectSensitivityConcerns(text, "en");
  const colonial = concerns.filter(c => c.type === "colonial");
  assert(colonial.length >= 1, "C19: Colonial sensitivity detected for 'primitive' or 'tribal'");
  assert(colonial[0].severity === "high", "C19: Colonial concern = high severity");
  assert(colonial[0].suggestion.length > 0, "C19: Suggestion provided for colonial concern");
})();

// =============================================================================
// CYCLE 20: CROSS-LANGUAGE FULL VALIDATION
// =============================================================================
console.log("\n═══ CYCLE 20: Cross-Language Full Validation ═══");

(() => {
  const narration: MultiLanguageNarration = {
    stopId: "s1",
    sourceLanguage: "en",
    sourceText: "Monet painted Water Lilies in 1906. Oil on canvas, 73.7 × 92.1 cm.",
    sourceEntities: [
      { text: "1906", type: "date", canonicalValue: "1906" },
      { text: "73.7 × 92.1 cm", type: "dimension", canonicalValue: "73.7 × 92.1 cm" },
    ],
    provenanceSources: ["Met Collection API"],
    adaptations: new Map([
      ["en", {
        language: "en",
        text: "Monet painted Water Lilies in 1906. Oil on canvas, 73.7 × 92.1 cm.",
        formality: "neutral",
        adaptationsMade: [],
        ssml: generateSSML("Monet painted Water Lilies in 1906.", "en"),
        preservedEntities: [{ text: "1906", type: "date", canonicalValue: "1906" }],
        preservedSources: ["Met Collection API"],
      }],
      ["es", {
        language: "es",
        text: "Monet pintó los Nenúfares en 1906. Óleo sobre lienzo, 73.7 × 92.1 cm.",
        formality: "formal",
        adaptationsMade: [],
        ssml: generateSSML("Monet pintó los Nenúfares en 1906.", "es"),
        preservedEntities: [{ text: "1906", type: "date", canonicalValue: "1906" }],
        preservedSources: ["Met Collection API"],
      }],
    ]),
  };

  const validation = validateCrossLanguageConsistency(narration);
  assert(validation.valid === true, "C20: Cross-language validation passes for clean data");
  assert(validation.factualMismatches.length === 0, "C20: No factual mismatches");
  assert(validation.sensitivityConcerns.length === 0, "C20: No sensitivity concerns");
})();

// =============================================================================
// CYCLE 21: LANGUAGE DETECTION — DEVICE LOCALE
// =============================================================================
console.log("\n═══ CYCLE 21: Language Detection — Device Locale ═══");

(() => {
  const en = detectLanguageFromLocale("en-US");
  assert(en.detected === "en", "C21: en-US → en");
  assert(en.confidence === 1.0, "C21: Exact locale match = 1.0 confidence");

  const ja = detectLanguageFromLocale("ja-JP");
  assert(ja.detected === "ja", "C21: ja-JP → ja");

  const zhTW = detectLanguageFromLocale("zh-TW");
  assert(zhTW.detected === "zh", "C21: zh-TW → zh");

  const arEG = detectLanguageFromLocale("ar-EG");
  assert(arEG.detected === "ar", "C21: ar-EG → ar");

  // Base code fallback
  const koBase = detectLanguageFromLocale("ko");
  assert(koBase.detected === "ko", "C21: 'ko' base code → ko");

  // Unknown locale → English fallback
  const unknown = detectLanguageFromLocale("xx-YY");
  assert(unknown.detected === "en", "C21: Unknown locale → en fallback");
  assert(unknown.fallback === true, "C21: Fallback flag set for unknown");
})();

// =============================================================================
// CYCLE 22: LANGUAGE DETECTION — TEXT-BASED
// =============================================================================
console.log("\n═══ CYCLE 22: Language Detection — Text ═══");

(() => {
  assert(detectLanguageFromText("这是一幅美丽的画") === "zh", "C22: Chinese text → zh");
  assert(detectLanguageFromText("これは美しい絵です") === "ja", "C22: Japanese text → ja");
  assert(detectLanguageFromText("이것은 아름다운 그림입니다") === "ko", "C22: Korean text → ko");
  assert(detectLanguageFromText("هذه لوحة جميلة") === "ar", "C22: Arabic text → ar");
  assert(detectLanguageFromText("यह एक सुंदर चित्र है") === "hi", "C22: Hindi text → hi");
  assert(detectLanguageFromText("Это красивая картина") === "ru", "C22: Russian text → ru");
  assert(detectLanguageFromText("Esta es una pintura hermosa también") === "es", "C22: Spanish text → es");
  assert(detectLanguageFromText("C'est une très belle peinture aussi") === "fr", "C22: French text → fr");
  assert(detectLanguageFromText("Das ist ein sehr schönes Gemälde") === "de", "C22: German text → de");
  assert(detectLanguageFromText("This is a beautiful painting") === "en", "C22: English text → en");
})();

// =============================================================================
// CYCLE 23: MID-TOUR LANGUAGE SWITCH
// =============================================================================
console.log("\n═══ CYCLE 23: Mid-Tour Language Switch ═══");

(() => {
  const available = new Set<NarrationLanguage>(["en", "es", "fr", "ja"]);

  // Successful switch
  const req1: LanguageSwitchRequest = { from: "en", to: "es", currentStop: 3, reason: "user_request" };
  const res1 = switchLanguage(req1, available);
  assert(res1.success === true, "C23: Switch en → es succeeds");
  assert(res1.activeLanguage === "es", "C23: Active language = es");
  assert(res1.fellBackToEnglish === false, "C23: No English fallback");
  assert(res1.transitionPhrase.length > 0, "C23: Transition phrase provided");

  // Unavailable language → English fallback
  const req2: LanguageSwitchRequest = { from: "en", to: "zh", currentStop: 3, reason: "device_detected" };
  const res2 = switchLanguage(req2, available);
  assert(res2.success === true, "C23: Switch to unavailable zh still succeeds via fallback");
  assert(res2.activeLanguage === "en", "C23: Fell back to English");
  assert(res2.fellBackToEnglish === true, "C23: Fallback flag set");
})();

// =============================================================================
// CYCLE 24: TRANSITION PHRASES PER LANGUAGE
// =============================================================================
console.log("\n═══ CYCLE 24: Transition Phrases ═══");

(() => {
  const available = new Set<NarrationLanguage>(ALL_NARRATION_LANGUAGES);

  for (const lang of ALL_NARRATION_LANGUAGES) {
    const req: LanguageSwitchRequest = { from: "en", to: lang, currentStop: 0, reason: "user_request" };
    const res = switchLanguage(req, available);
    assert(res.transitionPhrase.length > 0, `C24: ${lang} has transition phrase`);
    assert(res.success === true, `C24: Switch to ${lang} succeeds`);
  }
})();

// =============================================================================
// CYCLE 25: LANGUAGE SWITCH EDGE CASES
// =============================================================================
console.log("\n═══ CYCLE 25: Language Switch Edge Cases ═══");

(() => {
  // Only English available
  const enOnly = new Set<NarrationLanguage>(["en"]);
  const req1: LanguageSwitchRequest = { from: "en", to: "ja", currentStop: 0, reason: "user_request" };
  const res1 = switchLanguage(req1, enOnly);
  assert(res1.fellBackToEnglish === true, "C25: Falls back to English when only English available");

  // Empty available set (extreme edge case)
  const empty = new Set<NarrationLanguage>();
  const req2: LanguageSwitchRequest = { from: "en", to: "ja", currentStop: 0, reason: "user_request" };
  const res2 = switchLanguage(req2, empty);
  assert(res2.success === false, "C25: Switch fails with empty language set");
  assert(res2.activeLanguage === "en", "C25: Stays on current language when switch fails");

  // Switch to same language
  const allLangs = new Set<NarrationLanguage>(ALL_NARRATION_LANGUAGES);
  const req3: LanguageSwitchRequest = { from: "en", to: "en", currentStop: 0, reason: "user_request" };
  const res3 = switchLanguage(req3, allLangs);
  assert(res3.success === true, "C25: Switch to same language succeeds");
  assert(res3.activeLanguage === "en", "C25: Active language unchanged");
})();

// =============================================================================
// CYCLE 26: HARD FAIL — FACTUAL CONTENT ALTERED
// =============================================================================
console.log("\n═══ CYCLE 26: Hard Fail — Factual Content Altered ═══");

(() => {
  // Create narration where Spanish version changes a date
  const narration: MultiLanguageNarration = {
    stopId: "s1",
    sourceLanguage: "en",
    sourceText: "Monet painted this in 1906.",
    sourceEntities: [{ text: "1906", type: "date", canonicalValue: "1906" }],
    provenanceSources: ["Met Collection API"],
    adaptations: new Map([
      ["en", {
        language: "en",
        text: "Monet painted this in 1906.",
        formality: "neutral",
        adaptationsMade: [],
        ssml: generateSSML("Monet painted this in 1906.", "en"),
        preservedEntities: [{ text: "1906", type: "date", canonicalValue: "1906" }],
        preservedSources: ["Met Collection API"],
      }],
      ["es", {
        language: "es",
        text: "Monet pintó esto en 1907.",  // ← DATE ALTERED!
        formality: "formal",
        adaptationsMade: [],
        ssml: generateSSML("Monet pintó esto en 1907.", "es"),
        preservedEntities: [],
        preservedSources: ["Met Collection API"],
      }],
    ]),
  };

  const validation = validateEngine(narration);
  assert(validation.valid === false, "C26: HARD FAIL — Factual content altered");
  assert(validation.errors.some(e => e.code === "FACTUAL_CONTENT_ALTERED"), "C26: Error code = FACTUAL_CONTENT_ALTERED");
  assert(validation.score < 100, "C26: Score penalized for factual alteration");
})();

// =============================================================================
// CYCLE 27: HARD FAIL — CULTURAL SENSITIVITY VIOLATION
// =============================================================================
console.log("\n═══ CYCLE 27: Hard Fail — Cultural Sensitivity Violation ═══");

(() => {
  const narration: MultiLanguageNarration = {
    stopId: "s1",
    sourceLanguage: "en",
    sourceText: "This ancient Greek statue represents a deity.",
    sourceEntities: [],
    provenanceSources: ["Museum API"],
    adaptations: new Map([
      ["en", {
        language: "en",
        text: "This ancient Greek statue represents a deity.",
        formality: "neutral",
        adaptationsMade: [],
        ssml: generateSSML("This ancient Greek statue represents a deity.", "en"),
        preservedEntities: [],
        preservedSources: ["Museum API"],
      }],
      ["ar", {
        language: "ar",
        text: "هذا صنم يوناني قديم يمثل إلهاً",  // ← uses صنم (idol) — SENSITIVE
        formality: "formal",
        adaptationsMade: [],
        ssml: generateSSML("هذا صنم يوناني قديم", "ar"),
        preservedEntities: [],
        preservedSources: ["Museum API"],
      }],
    ]),
  };

  const validation = validateEngine(narration);
  assert(validation.valid === false, "C27: HARD FAIL — Cultural sensitivity violation");
  assert(validation.errors.some(e => e.code === "CULTURAL_SENSITIVITY_VIOLATION"), "C27: Error code = CULTURAL_SENSITIVITY_VIOLATION");
})();

// =============================================================================
// CYCLE 28: FULL INTEGRATION — GENERATE MULTI-LANGUAGE NARRATION
// =============================================================================
console.log("\n═══ CYCLE 28: Full Integration — Generate ═══");

(() => {
  const narration = generateMultiLanguageNarration(
    "stop-water-lilies",
    "This is just the tip of the iceberg. Monet painted Water Lilies in 1906.",
    ["Met Collection API"],
    ["en", "es", "fr", "ja", "ar"],
  );

  assert(narration.adaptations.size === 5, "C28: 5 language adaptations generated");
  assert(narration.sourceEntities.length >= 1, "C28: Source entities extracted");

  // Check Spanish adaptation
  const es = narration.adaptations.get("es")!;
  assert(es.text.includes("punta del iceberg"), "C28: Spanish uses cultural adaptation");
  assert(es.text.includes("1906"), "C28: Spanish preserves date");
  assert(es.ssml.ssml.includes("es-ES"), "C28: Spanish SSML has correct lang");

  // Check Japanese adaptation
  const ja = narration.adaptations.get("ja")!;
  assert(ja.ssml.rate === "80%", "C28: Japanese rate = 80%");
  assert(ja.text.includes("氷山の一角"), "C28: Japanese uses cultural adaptation");

  // Check Arabic adaptation
  const ar = narration.adaptations.get("ar")!;
  assert(ar.ssml.direction === "rtl", "C28: Arabic SSML is RTL");
})();

// =============================================================================
// CYCLE 29: FULL VALIDATION — CLEAN DATA
// =============================================================================
console.log("\n═══ CYCLE 29: Full Validation — Clean Data ═══");

(() => {
  const narration = generateMultiLanguageNarration(
    "stop-1",
    "This is just the tip of the iceberg. Created in 1906.",
    ["Met Collection API"],
    ALL_NARRATION_LANGUAGES,
  );

  const validation = validateEngine(narration);
  assert(validation.valid === true, "C29: Full 12-language narration passes validation");
  assert(validation.errors.length === 0, "C29: No errors in clean 12-language output");

  // All have correct directions
  for (const [lang, adapt] of narration.adaptations) {
    const expectedDir = LANGUAGE_PROFILES[lang].direction;
    assert(adapt.ssml.direction === expectedDir, `C29: ${lang} direction = ${expectedDir}`);
  }
})();

// =============================================================================
// CYCLE 30: COMPREHENSIVE END-TO-END
// =============================================================================
console.log("\n═══ CYCLE 30: Comprehensive End-to-End ═══");

(() => {
  // 1. Detect visitor language
  const detection = detectLanguageFromLocale("ja-JP");
  assert(detection.detected === "ja", "C30: Visitor detected as Japanese");

  // 2. Generate narration in all 12 languages
  const narration = generateMultiLanguageNarration(
    "stop-comprehensive",
    "Open your eyes to this masterpiece, standing the test of time since 1889. A picture is worth a thousand words.",
    ["Musée d'Orsay Collection"],
    ALL_NARRATION_LANGUAGES,
  );

  assert(narration.adaptations.size === 12, "C30: All 12 languages generated");

  // 3. Validate cross-language consistency
  const validation = validateEngine(narration);
  assert(validation.valid === true, "C30: All 12 languages pass validation");

  // 4. Check cultural adaptations happened in non-English languages
  let totalAdaptations = 0;
  for (const [lang, adapt] of narration.adaptations) {
    if (lang !== "en") {
      totalAdaptations += adapt.adaptationsMade.length;
    }
  }
  assert(totalAdaptations > 0, "C30: Cultural adaptations applied across languages");

  // 5. Simulate mid-tour switch from Japanese to French
  const available = new Set<NarrationLanguage>(ALL_NARRATION_LANGUAGES);
  const switchResult = switchLanguage(
    { from: "ja", to: "fr", currentStop: 3, reason: "companion_preference" },
    available,
  );
  assert(switchResult.success === true, "C30: Mid-tour switch ja → fr succeeds");
  assert(switchResult.activeLanguage === "fr", "C30: Active language now French");

  // 6. Verify all SSML directives present
  for (const [lang, adapt] of narration.adaptations) {
    assert(adapt.ssml.ssml.length > 0, `C30: ${lang} has SSML content`);
    assert(adapt.ssml.lang === LANGUAGE_PROFILES[lang].bcp47, `C30: ${lang} SSML has correct BCP 47`);
  }

  // 7. Verify provenance preserved everywhere
  for (const [lang, adapt] of narration.adaptations) {
    assert(adapt.preservedSources.includes("Musée d'Orsay Collection"), `C30: ${lang} preserves provenance`);
  }

  console.log(`\n  Total adaptations across all languages: ${totalAdaptations}`);
  console.log(`  Languages validated: ${narration.adaptations.size}`);
})();

// =============================================================================
// SUMMARY
// =============================================================================

console.log("\n" + "═".repeat(70));
console.log(`  AGENT D27 — MULTI-LANGUAGE NARRATION ENGINE`);
console.log(`  RESULTS: ${passed} PASSED / ${failed} FAILED of ${passed + failed} ASSERTIONS across 30 CYCLES`);
console.log("═".repeat(70));

if (failed > 0) {
  console.log(`\n  ⚠ ${failed} assertions failed. Review output above.`);
} else {
  console.log(`\n  ✓ ALL ${passed} ASSERTIONS PASSED across 30 CYCLES.`);
}


    expect(failed).toBe(0);
  });
});

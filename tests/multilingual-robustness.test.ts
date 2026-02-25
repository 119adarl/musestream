/**
 * =============================================================================
 * MULTILINGUAL ROBUSTNESS TESTS
 * =============================================================================
 *
 * Verifies that the quality gate validates INTENT, not English lexical patterns,
 * when scoring non-English tours. A valid Spanish or Hebrew tour must never be
 * false-positive rejected because it doesn't contain English words.
 *
 * Test groups:
 *   A) containsHumanStory — locale-aware person/action/consequence detection
 *   B) hasGenericContent — locale-aware generic vs. specific checks
 *   C) Emotional range — locale-aware tone detection
 *   D) Conflict markers — locale-aware conflict phrase detection
 *   E) Silence detection — locale-aware silence prompt patterns
 *   F) Full-tour integration — es/he tours pass the quality gate
 *   G) English tours remain unchanged (backward compat)
 *   H) Observation-first language detection — locale-aware
 * =============================================================================
 */

import { describe, it, expect } from "vitest";
import {
  validateTourQuality,
  containsHumanStory,
  hasGenericContent,
} from "@/lib/tour-quality-gate";
import { countConflictMarkers, getConflictMarkerPhrases } from "@/lib/planner/conflict-engine";
import {
  getHumanStoryPatterns,
  getGenericContentPatterns,
  getEmotionalTonePatterns,
  getObservationPatterns,
  SUPPORTED_QG_LOCALES,
} from "@/lib/quality-gate-i18n";

// =============================================================================
// FIXTURES
// =============================================================================

const SPANISH_HUMAN_STORY =
  "Ella luchó durante años contra la pobreza. A pesar de todo, pintó cada día " +
  "con una determinación que transformó su arte. Finalmente, el mundo descubrió su genio.";

const HEBREW_HUMAN_STORY =
  "הוא נאבק במשך שנים רבות. למרות הכל, הוא המשיך ליצור. " +
  "לבסוף, העולם גילה את יצירותיו המופלאות.";

const ENGLISH_HUMAN_STORY =
  "She struggled for years against poverty. Despite everything, she painted every day. " +
  "Finally, the world discovered her genius.";

const SPANISH_SPECIFIC_NARRATION =
  "Observe la pincelada gruesa de óleo sobre lienzo. El mármol blanco contrasta con el " +
  "bronce oscuro del pedestal. Los ojos de la figura miran hacia la izquierda, " +
  "y las manos están entrelazadas con una tensión que sugiere conflicto interior.";

const HEBREW_SPECIFIC_NARRATION =
  "שימו לב למשיכת המכחול העבה על הבד. השיש הלבן מנוגד לברונזה הכהה. " +
  "העיניים של הדמות מביטות שמאלה, והידיים שלובות במתח פנימי.";

const SPANISH_GENERIC_NARRATION =
  "Esta es una hermosa obra muy interesante. " +
  "Este período artístico es importante. La expresión artística es notable.";

const HEBREW_GENERIC_NARRATION =
  "זו יצירה יפה ומעניינת מאוד. " +
  "התקופה הזו חשובה. הביטוי האמנותי מרשים.";

function buildMultilingualTour(lang: string, overrides?: {
  scripts?: string[];
  conflicts?: boolean;
  silence?: boolean;
  emotions?: boolean;
  humanStory?: boolean;
}) {
  const defaultScript = lang === "es"
    ? "El artista luchó durante años. A pesar de la pobreza, pintó cada día con determinación. Esta pincelada gruesa de óleo sobre lienzo revela la tensión entre desesperación y asombro. Los académicos todavía no se ponen de acuerdo sobre el significado. Hay un misterio profundo en esta obra oscura y sagrada."
    : lang === "he"
    ? "האמן נאבק במשך שנים. למרות העוני, הוא צייר כל יום בנחישות. משיכת המכחול העבה הזו על הבד חושפת את המתח בין ייאוש לפלא. חוקרים עדיין חלוקים לגבי המשמעות. יש תעלומה עמוקה ביצירה החשוכה והקדושה הזו."
    : "The artist struggled for years. Despite poverty, she painted every day. This thick brushstroke reveals the tension between despair and wonder. Scholars still disagree about the meaning. There is a deep mystery in this dark and sacred work.";

  const scripts = overrides?.scripts || Array(6).fill(defaultScript);

  const addSilence = overrides?.silence ?? true;
  const silenceText = lang === "es"
    ? " Dejemos de hablar un momento y solo miremos. [SILENCE: 8 seconds]"
    : lang === "he"
    ? " בואו נפסיק לדבר לרגע ופשוט נסתכל. [SILENCE: 8 seconds]"
    : " Let's stop talking for a moment and just look. [SILENCE: 8 seconds]";

  const addConflict = overrides?.conflicts ?? true;
  const conflictText = lang === "es"
    ? " No todos lo ven de esta manera. El debate continúa hasta hoy."
    : lang === "he"
    ? " לא כולם רואים את זה כך. הוויכוח נמשך עד היום."
    : " Not everyone sees it this way. The debate continues to this day.";

  const processedScripts = scripts.map((s, i) => {
    let text = s;
    if (addSilence && i === 3) text += silenceText;
    if (addConflict && i === 2) text += conflictText;
    return text;
  });

  return {
    stops: processedScripts.map((script, i) => ({
      id: `stop-${i}`,
      order: i + 1,
      objectTitle: `Object ${i + 1}`,
      objectArtist: "Test Artist",
      objectDate: "1900",
      objectMedium: lang === "es" ? "Óleo sobre lienzo" : lang === "he" ? "שמן על בד" : "Oil on canvas",
      objectVisualDescription: lang === "es"
        ? "Pincelada gruesa, colores vibrantes, composición diagonal"
        : lang === "he"
        ? "משיכות מכחול עבות, צבעים תוססים, קומפוזיציה אלכסונית"
        : "Thick brushstrokes, vibrant colors, diagonal composition",
      storyHook: lang === "es"
        ? "Una artista hizo una elección que cambió todo."
        : lang === "he"
        ? "אמנית אחת עשתה בחירה שלא ידעו שתשנה הכל."
        : "An artist made a choice that changed everything.",
      context: script,
      guideScriptPlainText: script,
      guideScriptSSML: `<speak>${script}</speak>`,
      navigationInstruction: "Continue ahead.",
      arrivalSpoken: `Here we are at Object ${i + 1}.`,
      provenance: {
        provenance: "museum-verified" as const,
        confidence: "high" as const,
        sources: [{ type: "museum-api" as const, name: "Test API" }],
      },
    })),
    conflicts: [{ type: "cultural", description: "Aesthetic tension" }],
    endingReflection: lang === "es"
      ? "Lo que realmente hemos visto hoy es la necesidad humana de crear. Gracias por caminar conmigo."
      : lang === "he"
      ? "מה שבאמת ראינו היום הוא הצורך האנושי ליצור. תודה שהלכתם איתי."
      : "What we've really seen today is the human need to create. Thank you for walking with me.",
    openingHook: lang === "es"
      ? "Cada objeto aquí tiene una historia que nadie te contó. Hoy cambiamos eso."
      : lang === "he"
      ? "לכל חפץ כאן יש סיפור שאף אחד לא סיפר לך. היום אנחנו משנים את זה."
      : "Every object here has a story that nobody told you. Today we change that.",
    language: lang,
  };
}

// =============================================================================
// A) containsHumanStory — locale-aware detection
// =============================================================================

describe("containsHumanStory — locale-aware", () => {
  it("detects human story in Spanish text", () => {
    expect(containsHumanStory(SPANISH_HUMAN_STORY, "es")).toBe(true);
  });

  it("detects human story in Hebrew text", () => {
    expect(containsHumanStory(HEBREW_HUMAN_STORY, "he")).toBe(true);
  });

  it("still detects human story in English text", () => {
    expect(containsHumanStory(ENGLISH_HUMAN_STORY, "en")).toBe(true);
  });

  it("rejects Spanish text without human story elements", () => {
    const generic = "Esta es una obra importante de arte moderno. La técnica es notable.";
    expect(containsHumanStory(generic, "es")).toBe(false);
  });

  it("rejects Hebrew text without human story elements", () => {
    const generic = "זו יצירה חשובה של אמנות מודרנית. הטכניקה מרשימה.";
    expect(containsHumanStory(generic, "he")).toBe(false);
  });

  it("FALSE POSITIVE FIX: Spanish story rejected by English patterns passes with es", () => {
    // This would fail with English-only patterns because it has no English pronouns/verbs
    const esStory = "Ella amaba pintar. Sufrió durante años. Porque nadie comprendió su genio, se mudó.";
    expect(containsHumanStory(esStory, "en")).toBe(false); // English patterns miss it
    expect(containsHumanStory(esStory, "es")).toBe(true);  // Spanish patterns catch it
  });

  it("FALSE POSITIVE FIX: Hebrew story rejected by English patterns passes with he", () => {
    const heStory = "הוא אהב ליצור. נאבק במשך שנים. בגלל שאף אחד לא הבין, הוא עזב.";
    expect(containsHumanStory(heStory, "en")).toBe(false);
    expect(containsHumanStory(heStory, "he")).toBe(true);
  });
});

// =============================================================================
// B) hasGenericContent — locale-aware generic vs. specific
// =============================================================================

describe("hasGenericContent — locale-aware", () => {
  it("Spanish specific narration is NOT generic", () => {
    expect(hasGenericContent(SPANISH_SPECIFIC_NARRATION, "es")).toBe(false);
  });

  it("Hebrew specific narration is NOT generic", () => {
    expect(hasGenericContent(HEBREW_SPECIFIC_NARRATION, "he")).toBe(false);
  });

  it("Spanish generic narration IS detected as generic", () => {
    expect(hasGenericContent(SPANISH_GENERIC_NARRATION, "es")).toBe(true);
  });

  it("Hebrew generic narration IS detected as generic", () => {
    expect(hasGenericContent(HEBREW_GENERIC_NARRATION, "he")).toBe(true);
  });

  it("FALSE POSITIVE FIX: Spanish specific text wrongly flagged by English patterns", () => {
    // Contains mármol, pincelada, ojos, izquierda — all specific in Spanish
    // English patterns wouldn't recognize these as specificity indicators
    expect(hasGenericContent(SPANISH_SPECIFIC_NARRATION, "en")).toBe(true); // English misses specificity
    expect(hasGenericContent(SPANISH_SPECIFIC_NARRATION, "es")).toBe(false); // Spanish correctly identifies
  });
});

// =============================================================================
// C) Emotional range — locale-aware tone detection
// =============================================================================

describe("Emotional range — locale-aware", () => {
  it("Spanish emotional patterns cover all 8 tones", () => {
    const patterns = getEmotionalTonePatterns("es");
    expect(patterns.wonder.test("asombroso")).toBe(true);
    expect(patterns.curiosity.test("misterio")).toBe(true);
    expect(patterns.melancholy.test("tristeza")).toBe(true);
    expect(patterns.playfulness.test("gracioso")).toBe(true);
    expect(patterns.discomfort.test("inquietante")).toBe(true);
    expect(patterns.admiration.test("maestría")).toBe(true);
    expect(patterns.reverence.test("sagrado")).toBe(true);
    expect(patterns.critique.test("controversia")).toBe(true);
  });

  it("Hebrew emotional patterns cover all 8 tones", () => {
    const patterns = getEmotionalTonePatterns("he");
    expect(patterns.wonder.test("מדהים")).toBe(true);
    expect(patterns.curiosity.test("סקרנות")).toBe(true);
    expect(patterns.melancholy.test("עצב")).toBe(true);
    expect(patterns.playfulness.test("מצחיק")).toBe(true);
    expect(patterns.discomfort.test("מטריד")).toBe(true);
    expect(patterns.admiration.test("גאוני")).toBe(true);
    expect(patterns.reverence.test("קדוש")).toBe(true);
    expect(patterns.critique.test("מחלוקת")).toBe(true);
  });

  it("English emotional patterns still work", () => {
    const patterns = getEmotionalTonePatterns("en");
    expect(patterns.wonder.test("amazing")).toBe(true);
    expect(patterns.curiosity.test("mystery")).toBe(true);
  });
});

// =============================================================================
// D) Conflict markers — locale-aware detection
// =============================================================================

describe("Conflict markers — locale-aware", () => {
  it("detects Spanish conflict phrases", () => {
    const esConflict = "Los académicos no se ponen de acuerdo. El debate continúa hasta hoy.";
    expect(countConflictMarkers(esConflict, "es")).toBeGreaterThanOrEqual(1);
  });

  it("detects Hebrew conflict phrases", () => {
    const heConflict = "חוקרים עדיין חלוקים לגבי המשמעות. הוויכוח נמשך.";
    expect(countConflictMarkers(heConflict, "he")).toBeGreaterThanOrEqual(1);
  });

  it("FALSE POSITIVE FIX: Spanish conflict text missed by English-only detection", () => {
    const esConflict = "No todos lo ven de esta manera. La controversia sigue.";
    expect(countConflictMarkers(esConflict, "en")).toBe(0); // English misses it
    expect(countConflictMarkers(esConflict, "es")).toBeGreaterThanOrEqual(1); // Spanish catches it
  });

  it("FALSE POSITIVE FIX: Hebrew conflict text missed by English-only detection", () => {
    const heConflict = "לא כולם רואים את זה כך. יש מחלוקת עמוקה.";
    expect(countConflictMarkers(heConflict, "en")).toBe(0);
    expect(countConflictMarkers(heConflict, "he")).toBeGreaterThanOrEqual(1);
  });

  it("English conflict markers still work with lang=en", () => {
    expect(countConflictMarkers("Scholars still disagree about this.", "en")).toBeGreaterThanOrEqual(1);
  });

  it("getConflictMarkerPhrases includes both English and target-lang phrases", () => {
    const esPhrases = getConflictMarkerPhrases("es");
    expect(esPhrases.length).toBeGreaterThan(getConflictMarkerPhrases("en").length);
    expect(esPhrases).toContain("scholars still disagree"); // still includes English
    expect(esPhrases).toContain("el debate continúa"); // plus Spanish
  });
});

// =============================================================================
// E) Silence detection — locale-aware patterns
// =============================================================================

describe("Silence detection — locale-aware", () => {
  it("Spanish tour with Spanish silence prompt passes", () => {
    const tour = buildMultilingualTour("es", { silence: true });
    const result = validateTourQuality(tour);
    const silenceReasons = result.rejectionReasons.filter(r => r.code === "NO_SILENCE_MOMENT");
    expect(silenceReasons.length).toBe(0);
  });

  it("Hebrew tour with Hebrew silence prompt passes", () => {
    const tour = buildMultilingualTour("he", { silence: true });
    const result = validateTourQuality(tour);
    const silenceReasons = result.rejectionReasons.filter(r => r.code === "NO_SILENCE_MOMENT");
    expect(silenceReasons.length).toBe(0);
  });

  it("FALSE POSITIVE FIX: Spanish silence prompt NOT rejected for lacking English phrases", () => {
    const tour = buildMultilingualTour("es", { silence: true });
    // Remove any English text to ensure only Spanish is present
    for (const stop of tour.stops) {
      stop.guideScriptPlainText = stop.guideScriptPlainText.replace(/Let's stop talking/g, "");
    }
    const result = validateTourQuality(tour);
    const silenceReasons = result.rejectionReasons.filter(r => r.code === "NO_SILENCE_MOMENT");
    expect(silenceReasons.length).toBe(0);
  });
});

// =============================================================================
// F) Full-tour integration — es/he tours pass quality gate
// =============================================================================

describe("Full multilingual tour validation", () => {
  it("well-formed Spanish tour passes quality gate", () => {
    const tour = buildMultilingualTour("es");
    const result = validateTourQuality(tour);

    const criticalCodes = ["NO_HUMAN_STORIES", "NO_CONFLICTS", "FLAT_EMOTIONAL_RANGE", "NO_SILENCE_MOMENT", "GENERIC_CONTENT"];
    const falsePositives = result.rejectionReasons.filter(r => criticalCodes.includes(r.code));

    if (falsePositives.length > 0) {
      console.error("False-positive rejections for Spanish tour:", falsePositives.map(r => `${r.code}: ${r.message}`));
    }
    expect(falsePositives.length).toBe(0);
  });

  it("well-formed Hebrew tour passes quality gate", () => {
    const tour = buildMultilingualTour("he");
    const result = validateTourQuality(tour);

    const criticalCodes = ["NO_HUMAN_STORIES", "NO_CONFLICTS", "FLAT_EMOTIONAL_RANGE", "NO_SILENCE_MOMENT", "GENERIC_CONTENT"];
    const falsePositives = result.rejectionReasons.filter(r => criticalCodes.includes(r.code));

    if (falsePositives.length > 0) {
      console.error("False-positive rejections for Hebrew tour:", falsePositives.map(r => `${r.code}: ${r.message}`));
    }
    expect(falsePositives.length).toBe(0);
  });

  it("English tour still works (backward compat)", () => {
    const tour = buildMultilingualTour("en");
    const result = validateTourQuality(tour);

    const criticalCodes = ["NO_HUMAN_STORIES", "NO_CONFLICTS", "FLAT_EMOTIONAL_RANGE", "NO_SILENCE_MOMENT"];
    const falsePositives = result.rejectionReasons.filter(r => criticalCodes.includes(r.code));
    expect(falsePositives.length).toBe(0);
  });
});

// =============================================================================
// G) Pattern registry completeness
// =============================================================================

describe("Pattern registry completeness", () => {
  it("all supported locales have human story patterns", () => {
    for (const locale of SUPPORTED_QG_LOCALES) {
      const p = getHumanStoryPatterns(locale);
      expect(p.personIndicators.length).toBeGreaterThan(0);
      expect(p.actionIndicators.length).toBeGreaterThan(0);
      expect(p.consequenceIndicators.length).toBeGreaterThan(0);
    }
  });

  it("all supported locales have generic content patterns", () => {
    for (const locale of SUPPORTED_QG_LOCALES) {
      const p = getGenericContentPatterns(locale);
      expect(p.genericPhrases.length).toBeGreaterThan(0);
      expect(p.specificityIndicators.length).toBeGreaterThan(0);
    }
  });

  it("all supported locales have emotional tone patterns", () => {
    for (const locale of SUPPORTED_QG_LOCALES) {
      const p = getEmotionalTonePatterns(locale);
      const tones = ["wonder", "curiosity", "melancholy", "playfulness", "discomfort", "admiration", "reverence", "critique"] as const;
      for (const tone of tones) {
        expect(p[tone]).toBeDefined();
        expect(p[tone]).toBeInstanceOf(RegExp);
      }
    }
  });

  it("all supported locales have observation patterns", () => {
    for (const locale of SUPPORTED_QG_LOCALES) {
      const p = getObservationPatterns(locale);
      expect(p.phrases.length).toBeGreaterThan(0);
    }
  });

  it("all supported locales have conflict marker phrases", () => {
    for (const locale of SUPPORTED_QG_LOCALES) {
      const phrases = getConflictMarkerPhrases(locale);
      expect(phrases.length).toBeGreaterThan(0);
    }
  });
});

// =============================================================================
// H) Observation-first language — locale-aware
// =============================================================================

describe("Observation-first language — locale-aware", () => {
  it("Spanish observation phrases are recognized", () => {
    const p = getObservationPatterns("es");
    expect(p.phrases).toContain("lo que podemos ver");
    expect(p.phrases).toContain("mirando de cerca");
  });

  it("Hebrew observation phrases are recognized", () => {
    const p = getObservationPatterns("he");
    expect(p.phrases).toContain("מה שאנחנו רואים");
    expect(p.phrases).toContain("כשמסתכלים מקרוב");
  });
});

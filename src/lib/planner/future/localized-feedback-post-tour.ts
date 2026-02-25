/**
 * =============================================================================
 * LOCALIZED FEEDBACK & POST-TOUR COPY
 * =============================================================================
 *
 * Agent P14: Ensures the feedback strip, post-tour modules, and all session
 * UI copy are fully localized with consistent tone across UI + voice.
 *
 * SCOPE:
 *   1. FEEDBACK STRIP — Rating prompts, emoji labels, thank-you messages,
 *      adjustment confirmations ("Got it, slowing down").
 *   2. POST-TOUR MODULES — Recommendations header, interest profile labels,
 *      mini-tour CTA, "Explore More" button, sharing copy.
 *   3. TONE CONSISTENCY — UI copy and voice narration should share the same
 *      register: warm-professional for EN, usted-formal for ES, direct-warm
 *      for HE. No jarring register shifts between what the visitor hears
 *      and what they read.
 *
 * HARD FAIL: Mixed-language UI in a single session — e.g., a Hebrew session
 * showing an English "Start This Tour" button or an English feedback prompt.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";
import type { UILanguage } from "../../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/** Feedback strip translations */
export interface FeedbackStripCopy {
  /** Prompt shown above the rating strip */
  ratePrompt: string;
  /** Emoji/button labels for each rating level */
  ratingLabels: {
    loved: string;
    liked: string;
    neutral: string;
    tooLong: string;
    skip: string;
  };
  /** Thank-you messages after rating */
  thankYou: {
    loved: string;
    liked: string;
    neutral: string;
    tooLong: string;
    skip: string;
  };
  /** Adjustment confirmations shown when pacing changes */
  adjustments: {
    slowingDown: string;
    speedingUp: string;
    goingDeeper: string;
    keepingLight: string;
    notedPreference: string;
  };
  /** Fallback if feedback system is unavailable */
  unavailable: string;
}

/** Post-tour module translations */
export interface PostTourCopy {
  /** Section header */
  recommendationsTitle: string;
  /** Subtitle with museum name placeholder */
  recommendationsSubtitle: string;
  /** Interest profile card */
  interestProfile: string;
  /** "Based on N stops" */
  basedOnStops: string;
  /** Recommended badge */
  recommended: string;
  /** Mini-tour CTA */
  startMiniTour: string;
  /** Works count label */
  worksCount: string;
  /** Duration label */
  durationMinutes: string;
  /** "More works you might like" */
  moreWorks: string;
  /** View action */
  view: string;
  /** Explore more CTA */
  exploreMore: string;
  /** Share prompt */
  shareExperience: string;
  /** Share message template */
  shareMessage: string;
  /** Tour complete congratulation */
  tourComplete: string;
  /** Summary stats label */
  summaryStats: string;
  /** Time spent label */
  timeSpent: string;
  /** Stops visited label */
  stopsVisited: string;
  /** Favorites label */
  favorites: string;
}

/** A complete session copy bundle */
export interface SessionCopyBundle {
  language: Language;
  feedback: FeedbackStripCopy;
  postTour: PostTourCopy;
}

/** Mixed-language detection result */
export interface MixedLanguageResult {
  /** Was a mixed-language violation found? */
  hasMixedLanguage: boolean;
  /** Details of each violation */
  violations: {
    key: string;
    expectedLanguage: Language;
    detectedLanguage: Language | "unknown";
    text: string;
  }[];
}

/** Configuration for the localization system */
export interface LocalizationConfig {
  cycle: number;
  /** Session language */
  sessionLanguage: Language;
  /** Whether to enforce strict mixed-language detection */
  strictMixedLanguageDetection: boolean;
  /** Whether to validate tone consistency */
  validateToneConsistency: boolean;
}

export const DEFAULT_LOCALIZATION_CONFIG: LocalizationConfig = {
  cycle: 1,
  sessionLanguage: "en",
  strictMixedLanguageDetection: true,
  validateToneConsistency: true,
};

// =============================================================================
// LOCALIZED COPY — FEEDBACK STRIP
// =============================================================================

export const FEEDBACK_STRIP_COPY: FullLanguageRecord<FeedbackStripCopy> = langRecord({
  en: {
    ratePrompt: "How was this stop?",
    ratingLabels: {
      loved: "Loved it",
      liked: "Liked it",
      neutral: "It was OK",
      tooLong: "Too long",
      skip: "Skip",
    },
    thankYou: {
      loved: "Glad you loved it! More like this coming up.",
      liked: "Thanks! Noted.",
      neutral: "Got it. We'll keep it moving.",
      tooLong: "Understood — we'll keep the next one shorter.",
      skip: "No worries. Moving on.",
    },
    adjustments: {
      slowingDown: "Got it, slowing down a bit.",
      speedingUp: "Picking up the pace.",
      goingDeeper: "Let's go deeper on the next one.",
      keepingLight: "Keeping it lighter from here.",
      notedPreference: "Noted — we'll adjust.",
    },
    unavailable: "Feedback is not available right now.",
  },
  es: {
    ratePrompt: "¿Qué le pareció esta parada?",
    ratingLabels: {
      loved: "Me encantó",
      liked: "Me gustó",
      neutral: "Estuvo bien",
      tooLong: "Muy largo",
      skip: "Omitir",
    },
    thankYou: {
      loved: "¡Nos alegra que le haya encantado! Más como esto viene en camino.",
      liked: "¡Gracias! Lo tenemos en cuenta.",
      neutral: "Entendido. Seguimos adelante.",
      tooLong: "Comprendido — la próxima parada será más breve.",
      skip: "Sin problema. Continuamos.",
    },
    adjustments: {
      slowingDown: "Entendido, vamos a ir un poco más despacio.",
      speedingUp: "Aceleramos el ritmo.",
      goingDeeper: "Vamos a profundizar más en la próxima.",
      keepingLight: "De aquí en adelante, mantenemos un tono más ligero.",
      notedPreference: "Lo tenemos en cuenta — ajustaremos.",
    },
    unavailable: "Los comentarios no están disponibles en este momento.",
  },
  he: {
    ratePrompt: "מה חשבת על התחנה הזו?",
    ratingLabels: {
      loved: "אהבתי מאוד",
      liked: "נהניתי",
      neutral: "בסדר",
      tooLong: "ארוך מדי",
      skip: "דלג",
    },
    thankYou: {
      loved: "שמחים שאהבת! עוד כאלה בדרך.",
      liked: "תודה! שמנו לב.",
      neutral: "הבנו. ממשיכים הלאה.",
      tooLong: "הבנו — התחנה הבאה תהיה קצרה יותר.",
      skip: "בסדר גמור. ממשיכים.",
    },
    adjustments: {
      slowingDown: "הבנו, מאטים קצת.",
      speedingUp: "מגבירים את הקצב.",
      goingDeeper: "נצלול עמוק יותר בתחנה הבאה.",
      keepingLight: "מכאן והלאה נשמור על טון קליל יותר.",
      notedPreference: "שמנו לב — נתאים.",
    },
    unavailable: "המשוב לא זמין כרגע.",
  },
});

// =============================================================================
// LOCALIZED COPY — POST-TOUR MODULES
// =============================================================================

export const POST_TOUR_COPY: FullLanguageRecord<PostTourCopy> = langRecord({
  en: {
    recommendationsTitle: "Your Recommendations",
    recommendationsSubtitle: "Based on what you explored at {museum}",
    interestProfile: "Your Interest Profile",
    basedOnStops: "Based on {count} stops you visited",
    recommended: "Recommended",
    startMiniTour: "Start This Tour",
    worksCount: "{count} works",
    durationMinutes: "~{count} min",
    moreWorks: "More Works You Might Like",
    view: "View",
    exploreMore: "Explore More at the Museum",
    shareExperience: "Share Your Experience",
    shareMessage: "I just finished an amazing audio tour at {museum}! Highlights: {highlights}",
    tourComplete: "Tour Complete!",
    summaryStats: "Your Tour Summary",
    timeSpent: "Time spent",
    stopsVisited: "Stops visited",
    favorites: "Your favorites",
  },
  es: {
    recommendationsTitle: "Sus Recomendaciones",
    recommendationsSubtitle: "Basado en lo que exploró en {museum}",
    interestProfile: "Su Perfil de Intereses",
    basedOnStops: "Basado en {count} paradas que visitó",
    recommended: "Recomendado",
    startMiniTour: "Iniciar este recorrido",
    worksCount: "{count} obras",
    durationMinutes: "~{count} min",
    moreWorks: "Más obras que podrían interesarle",
    view: "Ver",
    exploreMore: "Explorar más en el museo",
    shareExperience: "Comparta su experiencia",
    shareMessage: "¡Acabo de terminar un increíble recorrido de audio en {museum}! Destacados: {highlights}",
    tourComplete: "¡Recorrido completado!",
    summaryStats: "Resumen de su recorrido",
    timeSpent: "Tiempo dedicado",
    stopsVisited: "Paradas visitadas",
    favorites: "Sus favoritos",
  },
  he: {
    recommendationsTitle: "ההמלצות שלך",
    recommendationsSubtitle: "בהתבסס על מה שחקרת ב{museum}",
    interestProfile: "פרופיל העניין שלך",
    basedOnStops: "מבוסס על {count} תחנות שביקרת",
    recommended: "מומלץ",
    startMiniTour: "התחל סיור נוסף",
    worksCount: "{count} יצירות",
    durationMinutes: "~{count} דקות",
    moreWorks: "עוד יצירות שיכולות לעניין אותך",
    view: "צפה",
    exploreMore: "חקור עוד במוזיאון",
    shareExperience: "שתף את החוויה שלך",
    shareMessage: "סיימתי עכשיו סיור אודיו מדהים ב{museum}! דגשים: {highlights}",
    tourComplete: "הסיור הושלם!",
    summaryStats: "סיכום הסיור שלך",
    timeSpent: "זמן שהוקדש",
    stopsVisited: "תחנות שבוקרו",
    favorites: "המועדפים שלך",
  },
});

// =============================================================================
// SESSION COPY BUNDLE FACTORY
// =============================================================================

/**
 * Build a complete session copy bundle for a given language.
 * This is the SINGLE source of truth — UI components should use this
 * instead of inline ternaries.
 */
export function buildSessionCopyBundle(language: Language): SessionCopyBundle {
  return {
    language,
    feedback: FEEDBACK_STRIP_COPY[language],
    postTour: POST_TOUR_COPY[language],
  };
}

/**
 * Resolve a post-tour copy template with placeholders.
 */
export function resolveTemplate(
  template: string,
  vars: Record<string, string | number>,
): string {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replace(new RegExp(`\\{${key}\\}`, "g"), String(value));
  }
  return result;
}

// =============================================================================
// MIXED-LANGUAGE DETECTION (HARD FAIL)
// =============================================================================

/**
 * Language detection heuristics.
 *
 * We use character-class and keyword checks to determine what language
 * a UI string is in. This is NOT a general-purpose language detector —
 * it targets the specific failure mode of English strings appearing
 * in ES/HE sessions (or any cross-language contamination).
 */

/** Hebrew character range */
const HE_CHAR = /[\u0590-\u05FF]/;
/** Spanish diacritics that don't appear in English */
const ES_MARKERS = /[áéíóúüñ¿¡]/i;

/** Common English-only function words (not found in ES/HE copy) */
const EN_FUNCTION_WORDS = /\b(?:the|this|that|your|you|our|it's|we'll|don't|what|how|more|based on|explore|view|start|skip)\b/i;

/** Common Spanish-only function words */
const ES_FUNCTION_WORDS = /\b(?:su[s]?|tu[s]?|el|la|los|las|del|al|que|más|como|este|esta|basado|explorar|ver|iniciar|omitir)\b/i;

/**
 * Detect the language of a UI string.
 */
function detectStringLanguage(text: string): Language | "unknown" {
  if (HE_CHAR.test(text)) return "he";
  if (ES_MARKERS.test(text) || ES_FUNCTION_WORDS.test(text)) return "es";
  if (EN_FUNCTION_WORDS.test(text)) return "en";
  return "unknown";
}

/**
 * Check a session copy bundle for mixed-language violations.
 *
 * Every string in the bundle must match the session language.
 * If any string is detected as a DIFFERENT language, it's a violation.
 *
 * The Hard Fail triggers if hasMixedLanguage is true.
 */
export function detectMixedLanguage(
  bundle: SessionCopyBundle,
): MixedLanguageResult {
  const expected = bundle.language;
  const violations: MixedLanguageResult["violations"] = [];

  const check = (key: string, text: string) => {
    const detected = detectStringLanguage(text);
    // "unknown" is acceptable — short strings or numbers may not be classifiable
    if (detected !== "unknown" && detected !== expected) {
      violations.push({
        key,
        expectedLanguage: expected,
        detectedLanguage: detected,
        text: text.slice(0, 80),
      });
    }
  };

  // Check feedback strip
  const fb = bundle.feedback;
  check("feedback.ratePrompt", fb.ratePrompt);
  for (const [k, v] of Object.entries(fb.ratingLabels)) {
    check(`feedback.ratingLabels.${k}`, v);
  }
  for (const [k, v] of Object.entries(fb.thankYou)) {
    check(`feedback.thankYou.${k}`, v);
  }
  for (const [k, v] of Object.entries(fb.adjustments)) {
    check(`feedback.adjustments.${k}`, v);
  }
  check("feedback.unavailable", fb.unavailable);

  // Check post-tour
  const pt = bundle.postTour;
  check("postTour.recommendationsTitle", pt.recommendationsTitle);
  check("postTour.recommendationsSubtitle", pt.recommendationsSubtitle);
  check("postTour.interestProfile", pt.interestProfile);
  check("postTour.basedOnStops", pt.basedOnStops);
  check("postTour.recommended", pt.recommended);
  check("postTour.startMiniTour", pt.startMiniTour);
  check("postTour.moreWorks", pt.moreWorks);
  check("postTour.view", pt.view);
  check("postTour.exploreMore", pt.exploreMore);
  check("postTour.shareExperience", pt.shareExperience);
  check("postTour.shareMessage", pt.shareMessage);
  check("postTour.tourComplete", pt.tourComplete);
  check("postTour.summaryStats", pt.summaryStats);
  check("postTour.timeSpent", pt.timeSpent);
  check("postTour.stopsVisited", pt.stopsVisited);
  check("postTour.favorites", pt.favorites);

  return {
    hasMixedLanguage: violations.length > 0,
    violations,
  };
}

// =============================================================================
// NAIVE COPY BUILDER (BEFORE) — English fallback for all sessions
// =============================================================================

/**
 * Simulates the pre-P14 behavior: uses English copy for ALL sessions
 * regardless of the session language. This is the exact bug we're fixing.
 */
export function buildNaiveSessionCopy(language: Language): SessionCopyBundle {
  // The naive system always returns English copy
  return {
    language, // Session claims this language...
    feedback: FEEDBACK_STRIP_COPY["en"],  // ...but copy is English
    postTour: POST_TOUR_COPY["en"],
  };
}

// =============================================================================
// TONE CONSISTENCY SCORING
// =============================================================================

/** Tone attributes per language */
const TONE_ATTRIBUTES: FullLanguageRecord<{
  register: string;
  formality: number; // 0 = casual → 1 = formal
  warmth: number;    // 0 = clinical → 1 = warm
  directness: number; // 0 = indirect → 1 = direct
}> = langRecord({
  en: { register: "warm-professional", formality: 0.5, warmth: 0.8, directness: 0.7 },
  es: { register: "usted-formal", formality: 0.7, warmth: 0.7, directness: 0.5 },
  he: { register: "direct-warm", formality: 0.4, warmth: 0.8, directness: 0.9 },
});

/**
 * Measure tone consistency between UI copy and voice narration.
 *
 * Returns a 0–1 score where 1.0 = perfectly consistent.
 * Currently checks that the feedback/post-tour copy matches
 * the expected register for the session language.
 */
export function measureToneConsistency(
  bundle: SessionCopyBundle,
): { score: number; notes: string[] } {
  const expected = TONE_ATTRIBUTES[bundle.language];
  const notes: string[] = [];

  // Check formality markers
  const allTexts = [
    bundle.feedback.ratePrompt,
    ...Object.values(bundle.feedback.thankYou),
    ...Object.values(bundle.feedback.adjustments),
    bundle.postTour.recommendationsTitle,
    bundle.postTour.exploreMore,
    bundle.postTour.tourComplete,
  ].join(" ");

  // Formality check: Spanish should use usted forms, not tú
  if (bundle.language === "es") {
    const tuForms = /\b(?:tu[s]?\s|tienes|quieres|puedes)\b/i;
    if (tuForms.test(allTexts)) {
      notes.push("ES tone: found tú-form in usted-register session");
    }
  }

  // Warmth check: all languages should avoid cold/clinical phrasing
  const coldPatterns = /\b(?:error|failed|invalid|denied|unauthorized)\b/i;
  if (coldPatterns.test(allTexts)) {
    notes.push("Cold/clinical phrasing detected in visitor-facing copy");
  }

  // Directness check: Hebrew should avoid overly indirect phrasing
  if (bundle.language === "he") {
    const indirectPatterns = /\b(?:perhaps|maybe|possibly|we might)\b/i;
    if (indirectPatterns.test(allTexts)) {
      notes.push("HE tone: English indirect phrasing leaked");
    }
  }

  // Score: 1.0 minus penalty per issue
  const score = Math.max(0, 1.0 - notes.length * 0.15);
  return { score, notes };
}

// =============================================================================
// I18N KEY DIFF — Shows what's new vs. the old system
// =============================================================================

/** An i18n key diff entry */
export interface I18nKeyDiff {
  key: string;
  status: "added" | "changed" | "existing";
  oldValue?: string;
  newValue: string;
  language: Language;
}

/**
 * Compute the diff between the old (inline ternary) copy and the new
 * (structured i18n key) copy for a given language.
 */
export function computeI18nKeyDiff(language: Language): I18nKeyDiff[] {
  const diffs: I18nKeyDiff[] = [];
  const fb = FEEDBACK_STRIP_COPY[language];
  const pt = POST_TOUR_COPY[language];

  // All feedback keys are NEW (didn't exist before)
  diffs.push({ key: "feedback.ratePrompt", status: "added", newValue: fb.ratePrompt, language });
  for (const [k, v] of Object.entries(fb.ratingLabels)) {
    diffs.push({ key: `feedback.ratingLabels.${k}`, status: "added", newValue: v, language });
  }
  for (const [k, v] of Object.entries(fb.thankYou)) {
    diffs.push({ key: `feedback.thankYou.${k}`, status: "added", newValue: v, language });
  }
  for (const [k, v] of Object.entries(fb.adjustments)) {
    diffs.push({ key: `feedback.adjustments.${k}`, status: "added", newValue: v, language });
  }
  diffs.push({ key: "feedback.unavailable", status: "added", newValue: fb.unavailable, language });

  // Post-tour keys: some existed as inline ternaries (changed), others are new
  const inlineKeys = ["recommendationsTitle", "recommendationsSubtitle", "interestProfile",
    "basedOnStops", "recommended", "startMiniTour", "moreWorks", "view", "exploreMore"];
  const newKeys = ["shareExperience", "shareMessage", "tourComplete", "summaryStats",
    "timeSpent", "stopsVisited", "favorites", "worksCount", "durationMinutes"];

  for (const k of inlineKeys) {
    const value = (pt as Record<string, string>)[k];
    diffs.push({ key: `postTour.${k}`, status: "changed", oldValue: "(inline ternary)", newValue: value, language });
  }
  for (const k of newKeys) {
    const value = (pt as Record<string, string>)[k];
    diffs.push({ key: `postTour.${k}`, status: "added", newValue: value, language });
  }

  return diffs;
}

// =============================================================================
// CYCLE CONFIGURATION
// =============================================================================

/**
 * Generate localization config for a specific cycle.
 *
 * Cycles 1–10:  EN sessions (baseline tone consistency)
 * Cycles 11–20: ES sessions (usted register validation)
 * Cycles 21–30: HE sessions (RTL + Hebrew-specific checks)
 */
export function localizationConfigForCycle(cycle: number): LocalizationConfig {
  let lang: Language;
  if (cycle <= 10) lang = "en";
  else if (cycle <= 20) lang = "es";
  else lang = "he";

  return {
    cycle,
    sessionLanguage: lang,
    strictMixedLanguageDetection: true,
    validateToneConsistency: true,
  };
}

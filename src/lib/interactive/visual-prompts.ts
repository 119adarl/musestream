/**
 * Visual Prompts — Look-and-Respond Moments
 *
 * At select stops, the guide asks the visitor to LOOK first before
 * narrating. This transforms passive listening into active seeing.
 *
 * Flow:
 *   1. Guide says: "Before I say anything — what do you see?"
 *   2. App shows a countdown timer (10 seconds)
 *   3. After the pause, guide reveals what most people notice vs.
 *      the important detail they might have missed
 *   4. Quick poll: "Did you spot it before I pointed it out?"
 *   5. Poll data feeds future narration calibration
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export interface VisualPrompt {
  id: string;
  /** What the guide says BEFORE the looking pause */
  lookPrompt: string;
  /** Duration of the looking pause in seconds */
  lookDurationSec: number;
  /** What most people notice first */
  commonObservation: string;
  /** The important detail most people miss */
  hiddenInsight: string;
  /** The reveal script after the pause */
  revealScript: string;
  /** Whether to show a countdown timer */
  showCountdown: boolean;
  /** Poll question after the reveal */
  pollQuestion: string;
  /** Poll options */
  pollOptions: [string, string];
}

export interface VisualPromptResult {
  promptId: string;
  stopIndex: number;
  /** Did the visitor self-report spotting it? */
  spottedIt: boolean | null;
  /** Timestamp for analytics */
  timestamp: number;
}

export interface VisualPromptState {
  promptsShown: number;
  maxPrompts: number;
  results: VisualPromptResult[];
  promptStopIndices: number[];
}

// =============================================================================
// LOOK PROMPTS — What the guide says before the silence
// =============================================================================

const LOOK_PROMPTS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Before I say anything — what do you see? Take ten seconds.",
    "I'm going to do something unusual. I'm not going to tell you what to look at. Just look. Ten seconds.",
    "Hold on. Before I give you the story — I want you to form your own first impression. Really look at it.",
    "Don't read the label. Don't look at me. Just look at the piece. What's the first thing your eye lands on?",
    "I want you to look at this for ten seconds without me talking. Whatever catches your attention first — hold onto that.",
  ],
  es: [
    "Antes de que diga nada — ¿qué ven? Tómense diez segundos.",
    "Voy a hacer algo inusual. No les voy a decir qué mirar. Solo miren. Diez segundos.",
    "Esperen. Antes de contarles la historia — quiero que formen su propia primera impresión.",
    "No lean la etiqueta. No me miren a mí. Solo miren la pieza. ¿Qué es lo primero que les llama la atención?",
    "Quiero que miren esto diez segundos sin que yo hable. Lo que les llame la atención primero — reténganlo.",
  ],
  he: [
    "לפני שאני אגיד משהו — מה אתם רואים? קחו עשר שניות.",
    "אני הולך לעשות משהו יוצא דופן. לא אגיד לכם על מה להסתכל. פשוט תסתכלו. עשר שניות.",
    "רגע. לפני שאני נותן לכם את הסיפור — אני רוצה שתגבשו רושם ראשון משלכם.",
    "אל תקראו את השלט. אל תסתכלו עליי. פשוט תסתכלו על היצירה. מה הדבר הראשון שהעין שלכם נוחתת עליו?",
    "אני רוצה שתסתכלו על זה עשר שניות בלי שאדבר. מה שתופס לכם את תשומת הלב — תחזיקו בזה.",
  ],
});

// =============================================================================
// REVEAL TEMPLATES — After the looking pause
// =============================================================================

const REVEAL_TEMPLATES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Most people notice {common} first. But did you catch {hidden}? That's actually the most important part.",
    "If your eye went to {common} — you're not alone. But here's what's worth seeing: {hidden}.",
    "Interesting. Most visitors focus on {common}. But look again at {hidden}. That changes everything.",
    "Your eye probably went straight to {common}. Totally natural. But {hidden} — that's what makes this piece extraordinary.",
    "{common} is what the artist wants you to see first. But {hidden} is the secret they buried in plain sight.",
  ],
  es: [
    "La mayoría nota {common} primero. Pero ¿vieron {hidden}? Eso es lo más importante.",
    "Si su ojo fue a {common} — no están solos. Pero esto vale la pena: {hidden}.",
    "Interesante. La mayoría se enfoca en {common}. Pero miren de nuevo a {hidden}.",
    "Probablemente miraron directo a {common}. Totalmente natural. Pero {hidden} — eso es lo extraordinario.",
    "{common} es lo que el artista quiere que vean primero. Pero {hidden} es el secreto escondido a plena vista.",
  ],
  he: [
    "רוב האנשים שמים לב ל{common} ראשון. אבל שמתם לב ל{hidden}? זה בעצם החלק הכי חשוב.",
    "אם העין שלכם הלכה ל{common} — אתם לא לבד. אבל הנה מה ששווה לראות: {hidden}.",
    "מעניין. רוב המבקרים מתמקדים ב{common}. אבל תסתכלו שוב על {hidden}.",
    "העין שלכם כנראה הלכה ישר ל{common}. טבעי לחלוטין. אבל {hidden} — זה מה שהופך את היצירה ליוצאת דופן.",
    "{common} זה מה שהאמן רוצה שתראו ראשון. אבל {hidden} זה הסוד שהוא קבר לעיני כל.",
  ],
});

// =============================================================================
// POLL TEMPLATES
// =============================================================================

const POLL_QUESTIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Did you spot it before I pointed it out?",
    "Be honest — did you see that on your own?",
    "Did your eye catch that, or did I surprise you?",
  ],
  es: [
    "¿Lo vieron antes de que lo señalara?",
    "Sean honestos — ¿lo vieron solos?",
    "¿Su ojo lo captó, o los sorprendí?",
  ],
  he: [
    "שמתם לב לזה לפני שהצבעתי?",
    "תהיו כנים — ראיתם את זה לבד?",
    "העין שלכם תפסה את זה, או הפתעתי אתכם?",
  ],
});

const POLL_YES_NO: FullLanguageRecord<[string, string]> = langRecord({
  en: ["Yes", "No"],
  es: ["Sí", "No"],
  he: ["כן", "לא"],
});

// =============================================================================
// STATE MANAGEMENT
// =============================================================================

export function createVisualPromptState(maxPrompts: number = 5): VisualPromptState {
  return {
    promptsShown: 0,
    maxPrompts,
    results: [],
    promptStopIndices: [],
  };
}

// =============================================================================
// PROMPT SELECTION
// =============================================================================

/**
 * Decide whether a stop should have a visual prompt.
 * Targets 4-5 stops per tour, avoiding first/last stops and
 * spacing them at least 2 stops apart.
 */
export function shouldShowVisualPrompt(
  state: VisualPromptState,
  stopIndex: number,
  totalStops: number,
): boolean {
  if (state.promptsShown >= state.maxPrompts) return false;
  if (stopIndex === 0 || stopIndex >= totalStops - 1) return false;

  if (state.promptStopIndices.length > 0) {
    const last = state.promptStopIndices[state.promptStopIndices.length - 1];
    if (stopIndex - last < 2) return false;
  }

  const idealInterval = Math.max(2, Math.floor(totalStops / (state.maxPrompts + 1)));
  const nextIdealPosition = state.promptStopIndices.length === 0
    ? idealInterval
    : state.promptStopIndices[state.promptStopIndices.length - 1] + idealInterval;

  return Math.abs(stopIndex - nextIdealPosition) <= 1;
}

/**
 * Generate a visual prompt for a specific stop.
 */
export function generateVisualPrompt(
  stopIndex: number,
  commonDetail: string,
  hiddenDetail: string,
  language: Language,
): VisualPrompt {
  const lookPrompts = LOOK_PROMPTS[language] || LOOK_PROMPTS.en;
  const revealTemplates = REVEAL_TEMPLATES[language] || REVEAL_TEMPLATES.en;
  const pollQuestions = POLL_QUESTIONS[language] || POLL_QUESTIONS.en;
  const pollOpts = POLL_YES_NO[language] || POLL_YES_NO.en;

  const lookPrompt = lookPrompts[stopIndex % lookPrompts.length];
  const revealTemplate = revealTemplates[stopIndex % revealTemplates.length];

  const revealScript = revealTemplate
    .replace(/\{common\}/g, commonDetail)
    .replace(/\{hidden\}/g, hiddenDetail);

  return {
    id: `visual-prompt-${stopIndex}`,
    lookPrompt,
    lookDurationSec: 10,
    commonObservation: commonDetail,
    hiddenInsight: hiddenDetail,
    revealScript,
    showCountdown: true,
    pollQuestion: pollQuestions[stopIndex % pollQuestions.length],
    pollOptions: pollOpts,
  };
}

/**
 * Record a visual prompt poll result.
 */
export function recordVisualPromptResult(
  state: VisualPromptState,
  promptId: string,
  stopIndex: number,
  spottedIt: boolean,
): VisualPromptState {
  return {
    ...state,
    promptsShown: state.promptsShown + 1,
    promptStopIndices: [...state.promptStopIndices, stopIndex],
    results: [
      ...state.results,
      { promptId, stopIndex, spottedIt, timestamp: Date.now() },
    ],
  };
}

/**
 * Compute calibration signal from visual prompt results.
 * High spotting rate = visitor is observant, can reduce hand-holding.
 * Low spotting rate = visitor benefits from more guided observation.
 */
export function computeObservationCalibration(
  state: VisualPromptState,
): { observerLevel: "keen" | "average" | "guided"; spottingRate: number } {
  const answered = state.results.filter(r => r.spottedIt !== null);
  if (answered.length === 0) return { observerLevel: "average", spottingRate: 0 };

  const spotted = answered.filter(r => r.spottedIt === true).length;
  const rate = spotted / answered.length;

  if (rate >= 0.7) return { observerLevel: "keen", spottingRate: rate };
  if (rate >= 0.3) return { observerLevel: "average", spottingRate: rate };
  return { observerLevel: "guided", spottingRate: rate };
}

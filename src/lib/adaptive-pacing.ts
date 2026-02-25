/**
 * =============================================================================
 * ADAPTIVE PACING — DEPRECATED DELEGATION WRAPPER
 * =============================================================================
 *
 * @deprecated — ALL logic delegates to the canonical PacingAdaptationEngine
 * in src/lib/pacing-engine.ts. This module is retained ONLY for backward
 * compatibility so that any code importing its types or functions still
 * compiles and routes through the single source of truth.
 *
 * DO NOT add new logic here. Use pacing-engine.ts directly.
 *
 * See ARCH-02 in reports/tour_qa_report.md for context.
 *
 * Migration guide:
 *   OLD: import { recordStopVisit, BehaviorState } from "@/lib/adaptive-pacing"
 *   NEW: import { PacingAdaptationEngine } from "@/lib/pacing-engine"
 *        engine.onStopChange(stopIndex)  // replaces recordStopVisit
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";
import {
  PacingAdaptationEngine,
  createPacingEngine,
  type EngagementProfile,
  type ContentVariant,
  type PacingState,
} from "./pacing-engine";

// =============================================================================
// TYPES (preserved for backward compatibility)
// =============================================================================

/**
 * @deprecated Use EngagementSignalType from pacing-engine.ts
 */
export type BehaviorSignal =
  | "skip"           // User skipped to next stop quickly
  | "linger"         // User spent extra time at a stop
  | "question"       // User asked a question
  | "rapid-skip"     // Multiple consecutive skips
  | "deep-dive"      // Multiple questions or long linger
  | "normal";        // Standard pacing

/**
 * @deprecated Use PacingState from pacing-engine.ts
 */
export type PacingMode =
  | "condensed"      // Keep it brief
  | "normal"         // Standard pacing
  | "expanded"       // Offer more depth
  | "conversational"; // Lots of questions, slow down

/**
 * @deprecated Use PacingAdaptationEngine from pacing-engine.ts
 */
export interface BehaviorState {
  stopsVisited: number;
  quickSkips: number;
  lingers: number;
  questionsAsked: number;
  consecutiveSkips: number;
  lastSignal: BehaviorSignal;
  pacingMode: PacingMode;
  modeAcknowledged: boolean;
  /** @internal Hidden reference to the canonical engine */
  _engine?: PacingAdaptationEngine;
}

// =============================================================================
// PROFILE → PACING MODE MAPPING
// =============================================================================

/** Map canonical EngagementProfile to legacy PacingMode */
function profileToPacingMode(profile: EngagementProfile): PacingMode {
  switch (profile) {
    case "hurried": return "condensed";
    case "contemplative": return "expanded";
    case "curious": return "conversational";
    case "normal":
    default: return "normal";
  }
}

/** Map canonical ContentVariant to legacy PacingMode */
function contentVariantToPacingMode(variant: ContentVariant): PacingMode {
  switch (variant) {
    case "condensed": return "condensed";
    case "enriched": return "expanded";
    case "normal":
    default: return "normal";
  }
}

// =============================================================================
// STATE FACTORY
// =============================================================================

/**
 * @deprecated Use createPacingEngine() from pacing-engine.ts
 */
export function createInitialBehaviorState(): BehaviorState {
  const engine = createPacingEngine({ minSignalsForAdaptation: 3 });
  return {
    stopsVisited: 0,
    quickSkips: 0,
    lingers: 0,
    questionsAsked: 0,
    consecutiveSkips: 0,
    lastSignal: "normal",
    pacingMode: "normal",
    modeAcknowledged: true,
    _engine: engine,
  };
}

// =============================================================================
// SIGNAL RECORDING (delegates to canonical engine)
// =============================================================================

/**
 * @deprecated Use engine.onStopChange() or engine.record() from pacing-engine.ts
 */
export function recordStopVisit(
  state: BehaviorState,
  actualTimeSeconds: number,
  allocatedTimeSeconds: number,
  askedQuestion: boolean
): BehaviorState {
  const engine = state._engine ?? createPacingEngine();
  const newState = { ...state, _engine: engine };

  newState.stopsVisited++;

  const timeRatio = actualTimeSeconds / allocatedTimeSeconds;

  // Convert to canonical signals
  if (askedQuestion) {
    engine.record("question-asked");
    newState.questionsAsked++;
    newState.lastSignal = "question";
    newState.consecutiveSkips = 0;
  } else if (timeRatio < 0.3) {
    engine.record("skip-forward");
    newState.quickSkips++;
    newState.consecutiveSkips++;
    newState.lastSignal = newState.consecutiveSkips >= 2 ? "rapid-skip" : "skip";
  } else if (timeRatio > 1.2) {
    engine.record("stop-dwell");
    engine.record("audio-pause");
    newState.lingers++;
    newState.consecutiveSkips = 0;
    newState.lastSignal = newState.lingers >= 2 ? "deep-dive" : "linger";
  } else {
    engine.record("stop-arrival");
    newState.lastSignal = "normal";
    if (newState.consecutiveSkips > 0) {
      newState.consecutiveSkips = Math.max(0, newState.consecutiveSkips - 1);
    }
  }

  // Evaluate and sync
  const ps = engine.evaluate();
  const oldMode = state.pacingMode;
  newState.pacingMode = profileToPacingMode(ps.engagementProfile);
  newState.modeAcknowledged = newState.pacingMode === oldMode ? state.modeAcknowledged : false;

  return newState;
}

/**
 * @deprecated Use engine.onQuestion() from pacing-engine.ts
 */
export function recordQuestion(state: BehaviorState): BehaviorState {
  const engine = state._engine ?? createPacingEngine();
  const newState = { ...state, _engine: engine };
  newState.questionsAsked++;
  newState.lastSignal = "question";
  newState.consecutiveSkips = 0;

  engine.record("question-asked");
  const ps = engine.evaluate();
  const oldMode = state.pacingMode;
  newState.pacingMode = profileToPacingMode(ps.engagementProfile);
  newState.modeAcknowledged = newState.pacingMode === oldMode ? state.modeAcknowledged : false;

  return newState;
}

// =============================================================================
// ACKNOWLEDGMENT PHRASES (delegates to canonical engine's guide phrases)
// =============================================================================

/**
 * @deprecated Use engine.evaluate().guidePhrase from pacing-engine.ts
 */
export function getAdaptationAcknowledgment(
  state: BehaviorState,
  _language: Language
): string | null {
  if (state.pacingMode === "normal" || state.modeAcknowledged) {
    return null;
  }
  // Delegate to the canonical engine's last guide phrase
  const ps = state._engine?.evaluate();
  return ps?.guidePhrase ?? null;
}

/**
 * @deprecated
 */
export function markModeAcknowledged(state: BehaviorState): BehaviorState {
  return { ...state, modeAcknowledged: true };
}

// =============================================================================
// CONTENT ADAPTATION (delegates to canonical engine)
// =============================================================================

/**
 * @deprecated Use engine.adaptContent() from pacing-engine.ts
 */
export function adjustContentForPacing(
  content: string,
  pacingMode: PacingMode,
  language: Language
): string {
  // Create a temporary engine with the right profile
  const engine = createPacingEngine({ language, minSignalsForAdaptation: 1 });
  // Push signals to match the desired pacing mode
  switch (pacingMode) {
    case "condensed":
      engine.record("skip-forward");
      engine.record("skip-forward");
      engine.record("skip-forward");
      break;
    case "expanded":
    case "conversational":
      engine.record("question-asked");
      engine.record("deeper-requested");
      engine.record("question-asked");
      break;
    default:
      break;
  }
  return engine.adaptContent(content, language);
}

/**
 * @deprecated Use engine.getContentMultiplier() from pacing-engine.ts
 */
export function getContentLengthMultiplier(pacingMode: PacingMode): number {
  switch (pacingMode) {
    case "condensed": return 0.5;
    case "expanded": return 1.3;
    case "conversational": return 1.4;
    default: return 1.0;
  }
}

// =============================================================================
// PHRASE HELPERS (thin wrappers — no independent logic)
// =============================================================================

const DEEPER_OFFERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "There's more to this if you're interested.",
    "I could tell you the backstory if you'd like.",
    "Want to know the secret behind this one?",
  ],
  es: [
    "Hay más sobre esto si te interesa.",
    "Podría contarte la historia si quieres.",
    "¿Quieres saber el secreto detrás de esto?",
  ],
  he: [
    "יש עוד על זה אם אתם מעוניינים.",
    "אני יכול לספר לכם את הסיפור אם תרצו.",
    "רוצים לדעת את הסוד מאחורי זה?",
  ],
});

/** @deprecated */
export function getDeeperOffer(language: Language): string {
  const offers = DEEPER_OFFERS[language] ?? DEEPER_OFFERS.en;
  return offers[Math.floor(Math.random() * offers.length)];
}

const SPEED_ACKNOWLEDGES: FullLanguageRecord<string[]> = langRecord({
  en: ["Moving on.", "Next up.", "Let's keep going.", "Right this way.", "Onward."],
  es: ["Seguimos.", "Lo siguiente.", "Continuemos.", "Por aquí.", "Adelante."],
  he: ["ממשיכים.", "הבא.", "בואו נמשיך.", "לכאן.", "קדימה."],
});

/** @deprecated */
export function getQuickTransition(language: Language): string {
  const phrases = SPEED_ACKNOWLEDGES[language] ?? SPEED_ACKNOWLEDGES.en;
  return phrases[Math.floor(Math.random() * phrases.length)];
}

const CHECK_INS: FullLanguageRecord<string[]> = langRecord({
  en: ["How are you doing?", "Still with me?", "Doing okay?", "Need a break?", "All good?"],
  es: ["¿Cómo vas?", "¿Sigues conmigo?", "¿Todo bien?", "¿Necesitas un descanso?", "¿Bien?"],
  he: ["מה נשמע?", "עדיין איתי?", "בסדר?", "צריכים הפסקה?", "הכל טוב?"],
});

/** @deprecated */
export function getCheckIn(language: Language): string {
  const phrases = CHECK_INS[language] ?? CHECK_INS.en;
  return phrases[Math.floor(Math.random() * phrases.length)];
}

/** @deprecated */
export function shouldCheckIn(stopsVisited: number): boolean {
  return stopsVisited === 5 || stopsVisited === 10;
}

/** @deprecated */
export function getBehaviorSummary(state: BehaviorState): string {
  const skipRate = state.stopsVisited > 0
    ? Math.round((state.quickSkips / state.stopsVisited) * 100)
    : 0;
  const lingerRate = state.stopsVisited > 0
    ? Math.round((state.lingers / state.stopsVisited) * 100)
    : 0;
  const questionRate = state.stopsVisited > 0
    ? Math.round((state.questionsAsked / state.stopsVisited) * 100)
    : 0;

  return `Mode: ${state.pacingMode}, Skips: ${skipRate}%, Lingers: ${lingerRate}%, Questions: ${questionRate}%`;
}

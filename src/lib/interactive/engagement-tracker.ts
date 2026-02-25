/**
 * =============================================================================
 * ENGAGEMENT TRACKER
 * =============================================================================
 *
 * Tracks per-stop engagement signals and computes a real-time engagement
 * score (0-100). When engagement dips, triggers recovery strategies.
 *
 * Signals:
 *   - Lingered: stayed > 120% of estimated time
 *   - Skipped: pressed next before narration finished
 *   - Replayed: listened to narration again
 *   - Asked question: used Q&A
 *   - Interacted: responded to any interactive moment
 *   - Rated: used thumbs up/down
 *
 * Thresholds:
 *   - Above 70: engaged → maintain current approach
 *   - 50-70: dipping → increase interaction frequency
 *   - Below 50: losing interest → inject recovery beats
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export interface EngagementSignal {
  stopIndex: number;
  lingered: boolean;
  skipped: boolean;
  replayed: boolean;
  askedQuestion: boolean;
  interacted: boolean;
  rated: boolean;
  /** How long they spent at this stop (seconds) */
  actualDurationSec: number;
  /** Estimated duration for this stop (seconds) */
  estimatedDurationSec: number;
  timestamp: number;
}

export type EngagementLevel = "high" | "medium" | "low";

export interface EngagementState {
  signals: EngagementSignal[];
  currentScore: number;
  level: EngagementLevel;
  consecutiveSkips: number;
  consecutiveNoInteraction: number;
  recoveryTriggered: boolean;
}

export type RecoveryStrategy =
  | "surprise_beat"
  | "pace_offer"
  | "lighter_commentary"
  | "choice_moment"
  | "none";

export interface RecoveryAction {
  strategy: RecoveryStrategy;
  spokenText: string;
  requiresResponse: boolean;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const HIGH_THRESHOLD = 70;
const MEDIUM_THRESHOLD = 50;

const SIGNAL_WEIGHTS = {
  lingered: 15,
  replayed: 20,
  askedQuestion: 25,
  interacted: 20,
  rated: 10,
  skipped: -25,
  passive: -5,
};

// =============================================================================
// STATE MANAGEMENT
// =============================================================================

export function createEngagementState(): EngagementState {
  return {
    signals: [],
    currentScore: 75,
    level: "high",
    consecutiveSkips: 0,
    consecutiveNoInteraction: 0,
    recoveryTriggered: false,
  };
}

// =============================================================================
// SCORE COMPUTATION
// =============================================================================

/**
 * Record a new engagement signal and recompute the score.
 * More recent stops are weighted more heavily.
 */
export function recordSignal(
  state: EngagementState,
  signal: EngagementSignal,
): EngagementState {
  const signals = [...state.signals, signal];

  const consecutiveSkips = signal.skipped
    ? state.consecutiveSkips + 1
    : 0;

  const hadEngagement = signal.lingered || signal.replayed ||
    signal.askedQuestion || signal.interacted || signal.rated;

  const consecutiveNoInteraction = hadEngagement
    ? 0
    : state.consecutiveNoInteraction + 1;

  const currentScore = computeScore(signals);
  const level = scoreToLevel(currentScore);

  return {
    signals,
    currentScore,
    level,
    consecutiveSkips,
    consecutiveNoInteraction,
    recoveryTriggered: level === "low",
  };
}

/**
 * Compute engagement score from all signals, weighting recent stops more.
 */
export function computeScore(signals: EngagementSignal[]): number {
  if (signals.length === 0) return 75;

  const windowSize = Math.min(signals.length, 5);
  const recentSignals = signals.slice(-windowSize);

  let totalWeight = 0;
  let weightedSum = 0;

  for (let i = 0; i < recentSignals.length; i++) {
    const recency = (i + 1) / recentSignals.length;
    const weight = 0.5 + recency * 0.5;
    const signalScore = computeSignalScore(recentSignals[i]);

    weightedSum += signalScore * weight;
    totalWeight += weight;
  }

  const rawScore = totalWeight > 0 ? weightedSum / totalWeight : 75;
  return Math.max(0, Math.min(100, Math.round(rawScore)));
}

function computeSignalScore(signal: EngagementSignal): number {
  let score = 50;

  if (signal.lingered) score += SIGNAL_WEIGHTS.lingered;
  if (signal.replayed) score += SIGNAL_WEIGHTS.replayed;
  if (signal.askedQuestion) score += SIGNAL_WEIGHTS.askedQuestion;
  if (signal.interacted) score += SIGNAL_WEIGHTS.interacted;
  if (signal.rated) score += SIGNAL_WEIGHTS.rated;
  if (signal.skipped) score += SIGNAL_WEIGHTS.skipped;

  const hadAny = signal.lingered || signal.replayed ||
    signal.askedQuestion || signal.interacted || signal.rated || signal.skipped;
  if (!hadAny) score += SIGNAL_WEIGHTS.passive;

  return Math.max(0, Math.min(100, score));
}

function scoreToLevel(score: number): EngagementLevel {
  if (score >= HIGH_THRESHOLD) return "high";
  if (score >= MEDIUM_THRESHOLD) return "medium";
  return "low";
}

// =============================================================================
// RECOVERY STRATEGIES
// =============================================================================

/**
 * Determine the best recovery strategy given the current state.
 */
export function getRecoveryStrategy(state: EngagementState): RecoveryStrategy {
  if (state.level === "high") return "none";

  if (state.consecutiveSkips >= 3) return "pace_offer";
  if (state.consecutiveNoInteraction >= 4) return "lighter_commentary";
  if (state.level === "low") return "surprise_beat";
  if (state.level === "medium") return "choice_moment";

  return "none";
}

/**
 * Generate the spoken recovery action.
 */
export function generateRecoveryAction(
  strategy: RecoveryStrategy,
  language: Language = "en",
): RecoveryAction {
  const actions = RECOVERY_SCRIPTS[language] ?? RECOVERY_SCRIPTS.en;
  const action = actions[strategy];

  return {
    strategy,
    spokenText: action.text,
    requiresResponse: action.requiresResponse,
  };
}

// =============================================================================
// RECOVERY SCRIPTS
// =============================================================================

interface RecoveryScript {
  text: string;
  requiresResponse: boolean;
}

const RECOVERY_SCRIPTS: FullLanguageRecord<Record<RecoveryStrategy, RecoveryScript>> = langRecord({
  en: {
    surprise_beat: {
      text: "Hey, I have something special to show you that most people miss. Interested?",
      requiresResponse: true,
    },
    pace_offer: {
      text: "We can pick up the pace if you'd like. Say the word and I'll hit the highlights.",
      requiresResponse: true,
    },
    lighter_commentary: {
      text: "You seem like someone who prefers to just look. I'll keep the commentary lighter from here. Just stop me if you want more.",
      requiresResponse: false,
    },
    choice_moment: {
      text: "Want to go deeper here, or shall we move on to something different?",
      requiresResponse: true,
    },
    none: { text: "", requiresResponse: false },
  },
  es: {
    surprise_beat: {
      text: "Oigan, tengo algo especial que mostrarles que la mayoría se pierde. ¿Interesados?",
      requiresResponse: true,
    },
    pace_offer: {
      text: "Podemos acelerar el ritmo si quieren. Digan y voy a los puntos principales.",
      requiresResponse: true,
    },
    lighter_commentary: {
      text: "Parecen de los que prefieren simplemente mirar. Voy a comentar menos de aquí en adelante. Deténganme si quieren más.",
      requiresResponse: false,
    },
    choice_moment: {
      text: "¿Quieren profundizar aquí, o pasamos a algo diferente?",
      requiresResponse: true,
    },
    none: { text: "", requiresResponse: false },
  },
  he: {
    surprise_beat: {
      text: "היי, יש לי משהו מיוחד להראות לכם שרוב האנשים מפספסים. מעוניינים?",
      requiresResponse: true,
    },
    pace_offer: {
      text: "אפשר להאיץ את הקצב אם רוצים. תגידו מילה ואני אקפוץ לנקודות העיקריות.",
      requiresResponse: true,
    },
    lighter_commentary: {
      text: "נראה שאתם מהסוג שמעדיף פשוט להסתכל. אני אפחית בפרשנות מכאן. פשוט עצרו אותי אם רוצים עוד.",
      requiresResponse: false,
    },
    choice_moment: {
      text: "רוצים להעמיק פה, או נעבור למשהו אחר?",
      requiresResponse: true,
    },
    none: { text: "", requiresResponse: false },
  },
});

// =============================================================================
// ANALYTICS HELPERS
// =============================================================================

/**
 * Compute summary analytics for the entire tour.
 */
export function computeTourEngagementSummary(state: EngagementState): {
  averageScore: number;
  peakScore: number;
  lowestScore: number;
  dropoffPoint: number | null;
  interactionRate: number;
  skipRate: number;
  questionRate: number;
  totalSignals: number;
} {
  if (state.signals.length === 0) {
    return {
      averageScore: 0, peakScore: 0, lowestScore: 0, dropoffPoint: null,
      interactionRate: 0, skipRate: 0, questionRate: 0, totalSignals: 0,
    };
  }

  const scores = state.signals.map((_, i) =>
    computeScore(state.signals.slice(0, i + 1)),
  );

  let dropoffPoint: number | null = null;
  for (let i = 1; i < scores.length; i++) {
    if (scores[i] < MEDIUM_THRESHOLD && scores[i - 1] >= MEDIUM_THRESHOLD) {
      dropoffPoint = i;
      break;
    }
  }

  const interacted = state.signals.filter((s) => s.interacted).length;
  const skipped = state.signals.filter((s) => s.skipped).length;
  const asked = state.signals.filter((s) => s.askedQuestion).length;

  return {
    averageScore: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
    peakScore: Math.max(...scores),
    lowestScore: Math.min(...scores),
    dropoffPoint,
    interactionRate: interacted / state.signals.length,
    skipRate: skipped / state.signals.length,
    questionRate: asked / state.signals.length,
    totalSignals: state.signals.length,
  };
}

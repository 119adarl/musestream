/**
 * =============================================================================
 * PACING ADAPTATION ENGINE — Real-time tour pacing adjustments
 * =============================================================================
 *
 * Fuses ALL engagement signals into a unified adaptation model that tells
 * the guide how to behave RIGHT NOW:
 *
 * ENGAGEMENT SIGNALS (inputs):
 *   1. Audio pauses      — visitor pressed pause → lingering, contemplating
 *   2. Audio resumes     — visitor pressed play  → ready to continue
 *   3. Movement speed    — fast stop transitions → rushing
 *   4. Dwell time        — long time at a stop   → deeply engaged
 *   5. Questions         — asked a question       → pivot into detail
 *   6. Replays           — replayed narration     → wants more
 *   7. Skips             — skipped narration      → bored or hurrying
 *   8. Post-stop feedback— "loved" / "meh" / "skip" ratings
 *   9. Deeper-layer requests — visitor asked for more depth
 *  10. Idle time         — no interaction for a while → disengaged?
 *
 * ADAPTATION OUTPUTS:
 *   - ttsRateMultiplier  — 0.80 (much slower) … 1.20 (faster)
 *   - contentVariant     — "full" | "condensed" | "enriched"
 *   - depthLevel         — "surface" | "normal" | "deep"
 *   - engagementProfile  — "contemplative" | "normal" | "hurried" | "curious"
 *   - guidePhrase        — optional spoken acknowledgment
 *   - pauseMultiplier    — scales <break> durations in SSML
 *
 * DESIGN RULES:
 *   1. Never punish silence — pausing is engagement, not disengagement
 *   2. Gradual transitions — no single signal flips everything
 *   3. Recency bias — last 3-5 signals matter more than the first one
 *   4. Explicit > inferred — questions & feedback trump timing heuristics
 *   5. The guide acknowledges changes ("I'll slow down", "Let's pick up")
 */

import type { Language } from "./i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/** Every interaction the visitor can have */
export type EngagementSignalType =
  | "audio-pause"         // Pressed pause on narration
  | "audio-resume"        // Pressed play
  | "stop-arrival"        // Arrived at a new stop
  | "stop-dwell"          // Still at the same stop (periodic tick)
  | "question-asked"      // Asked the guide a question
  | "replay"              // Replayed narration at current stop
  | "skip-forward"        // Skipped to next stop before narration finished
  | "feedback-loved"      // Rated the stop "loved"
  | "feedback-meh"        // Rated the stop "meh"
  | "feedback-skip"       // Rated the stop "skip"
  | "deeper-requested"    // Asked for deeper layer
  | "idle-tick"           // No interaction for a while
  | "checkin-more-context"// Check-in: wants more context
  | "checkin-less-detail" // Check-in: wants less detail
  | "checkin-on-track";   // Check-in: happy with current pace

export interface EngagementSignal {
  type: EngagementSignalType;
  timestamp: number;
  /** Optional metadata (e.g., dwell time in ms, stop index) */
  meta?: Record<string, unknown>;
}

/** The visitor's engagement profile — how they're experiencing the tour */
export type EngagementProfile =
  | "contemplative"   // Pausing, lingering, savoring
  | "normal"          // Standard pace
  | "hurried"         // Skipping, rushing
  | "curious";        // Asking questions, requesting depth

/** How much content to deliver */
export type ContentVariant =
  | "condensed"    // ~50% of normal — highlights only
  | "normal"       // Standard delivery
  | "enriched";    // ~130% — deeper stories, extra detail

/** The complete pacing state output consumed by UI and TTS */
export interface PacingState {
  /** TTS speaking rate multiplier: 0.80 = much slower, 1.20 = faster */
  ttsRateMultiplier: number;
  /** Which content variant to deliver */
  contentVariant: ContentVariant;
  /** Depth level for content selection */
  depthLevel: "surface" | "normal" | "deep";
  /** The visitor's current engagement profile */
  engagementProfile: EngagementProfile;
  /** Scales SSML <break> durations: 1.3 = longer pauses, 0.8 = shorter */
  pauseMultiplier: number;
  /** Optional spoken guide phrase acknowledging the adaptation */
  guidePhrase: string | null;
  /** Confidence 0-1 in the current assessment (low early, high after signals) */
  confidence: number;
  /** Raw scores for debugging */
  _debug: {
    signalCount: number;
    recentWindowSize: number;
    contemplativeScore: number;
    hurriedScore: number;
    curiousScore: number;
  };
}

// =============================================================================
// SIGNAL SCORING
// =============================================================================

/** How each signal type affects the three behavioral dimensions */
const SIGNAL_WEIGHTS: Record<EngagementSignalType, {
  contemplative: number;  // +positive = more contemplative
  hurried: number;        // +positive = more hurried
  curious: number;        // +positive = more curious
}> = {
  "audio-pause":          { contemplative:  1.5, hurried: -0.5, curious:  0.0 },
  "audio-resume":         { contemplative: -0.3, hurried:  0.2, curious:  0.0 },
  "stop-arrival":         { contemplative:  0.0, hurried:  0.0, curious:  0.0 }, // neutral
  "stop-dwell":           { contemplative:  0.8, hurried: -0.3, curious:  0.2 },
  "question-asked":       { contemplative:  0.3, hurried: -1.0, curious:  2.0 },
  "replay":               { contemplative:  1.0, hurried: -1.0, curious:  1.0 },
  "skip-forward":         { contemplative: -1.5, hurried:  2.0, curious: -0.5 },
  "feedback-loved":       { contemplative:  0.8, hurried: -0.5, curious:  0.5 },
  "feedback-meh":         { contemplative:  0.0, hurried:  0.3, curious: -0.3 },
  "feedback-skip":        { contemplative: -1.0, hurried:  1.5, curious: -0.5 },
  "deeper-requested":     { contemplative:  0.5, hurried: -1.5, curious:  2.5 },
  "idle-tick":            { contemplative:  0.5, hurried: -0.2, curious: -0.5 },
  "checkin-more-context":  { contemplative:  0.5, hurried: -1.0, curious:  2.0 },
  "checkin-less-detail":   { contemplative: -0.5, hurried:  1.0, curious: -1.0 },
  "checkin-on-track":      { contemplative:  0.0, hurried:  0.0, curious:  0.0 },
};

/** Recency decay: newer signals matter more */
function recencyWeight(age: number, windowSize: number): number {
  // Linear decay from 1.0 (newest) to 0.3 (oldest in window)
  return 0.3 + 0.7 * (1 - age / windowSize);
}

// =============================================================================
// PROFILE → OUTPUT MAPPING
// =============================================================================

const PROFILE_OUTPUTS: Record<EngagementProfile, Omit<PacingState, "guidePhrase" | "confidence" | "_debug">> = {
  contemplative: {
    ttsRateMultiplier: 0.85,
    contentVariant: "enriched",
    depthLevel: "deep",
    engagementProfile: "contemplative",
    pauseMultiplier: 1.3,
  },
  normal: {
    ttsRateMultiplier: 1.0,
    contentVariant: "normal",
    depthLevel: "normal",
    engagementProfile: "normal",
    pauseMultiplier: 1.0,
  },
  hurried: {
    ttsRateMultiplier: 1.12,
    contentVariant: "condensed",
    depthLevel: "surface",
    engagementProfile: "hurried",
    pauseMultiplier: 0.8,
  },
  curious: {
    ttsRateMultiplier: 0.92,
    contentVariant: "enriched",
    depthLevel: "deep",
    engagementProfile: "curious",
    pauseMultiplier: 1.1,
  },
};

// =============================================================================
// GUIDE ACKNOWLEDGMENT PHRASES
// =============================================================================

const ACK_PHRASES: Record<Language, Record<EngagementProfile, string[]>> = {
  en: {
    contemplative: [
      "Let's take our time here.",
      "No rush. This one's worth savoring.",
      "I can tell you're really looking. Good.",
      "Let's slow down and breathe this in.",
    ],
    normal: [],  // No phrase needed for normal
    hurried: [
      "I'll keep this one shorter.",
      "Quick highlights for you.",
      "I can see you're ready to move. Let's go.",
      "Just the essentials here.",
    ],
    curious: [
      "I love that you're asking. Let me go deeper.",
      "Great question. Let me explain more.",
      "Since you're curious, here's the full story.",
      "You've got a good eye. Let me show you why.",
    ],
  },
  es: {
    contemplative: [
      "Tomemos nuestro tiempo aquí.",
      "Sin prisa. Vale la pena saborear este.",
      "Puedo ver que estás mirando de verdad. Bien.",
    ],
    normal: [],
    hurried: [
      "Mantendré este breve.",
      "Los puntos clave para ti.",
      "Solo lo esencial aquí.",
    ],
    curious: [
      "Me encanta que preguntes. Déjame profundizar.",
      "Gran pregunta. Te cuento más.",
      "Ya que tienes curiosidad, aquí va la historia.",
    ],
  },
  he: {
    contemplative: [
      "בואו ניקח את הזמן כאן.",
      "אין לחץ. זה שווה התבוננות.",
      "אני רואה שאתה באמת מסתכל. יפה.",
    ],
    normal: [],
    hurried: [
      "אשמור את זה קצר.",
      "רק העיקר כאן.",
      "אני רואה שאתה רוצה להמשיך. קדימה.",
    ],
    curious: [
      "אני אוהב ששואלים. בוא נעמיק.",
      "שאלה טובה. ספר לך עוד.",
      "מכיוון שאתה סקרן, הנה הסיפור המלא.",
    ],
  },
};

function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// =============================================================================
// PACING ADAPTATION ENGINE
// =============================================================================

export interface PacingEngineConfig {
  /** How many recent signals to consider */
  windowSize: number;
  /** Minimum signals before adapting (avoid over-reacting) */
  minSignalsForAdaptation: number;
  /** Language for guide phrases */
  language: Language;
  /** Score threshold for a profile to "win" (prevents jitter) */
  profileThreshold: number;
  /** Hysteresis: how much the current profile is favored to prevent rapid switching */
  hysteresis: number;
}

const DEFAULT_CONFIG: PacingEngineConfig = {
  windowSize: 8,
  minSignalsForAdaptation: 3,
  language: "en",
  profileThreshold: 2.0,
  hysteresis: 1.0,
};

export class PacingAdaptationEngine {
  private signals: EngagementSignal[] = [];
  private config: PacingEngineConfig;
  private currentProfile: EngagementProfile = "normal";
  private lastAckProfile: EngagementProfile = "normal";
  private lastAckTime: number = 0;

  constructor(config: Partial<PacingEngineConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  // ─── Signal Ingestion ────────────────────────────────────────────────

  /**
   * Record an engagement signal.
   * Call this whenever the visitor does something (pause, skip, question, etc.)
   */
  ingest(signal: EngagementSignal): PacingState {
    this.signals.push(signal);
    return this.evaluate();
  }

  /**
   * Convenience: ingest a signal by type with auto-timestamp.
   */
  record(type: EngagementSignalType, meta?: Record<string, unknown>): PacingState {
    return this.ingest({ type, timestamp: Date.now(), meta });
  }

  // ─── Evaluation ──────────────────────────────────────────────────────

  /**
   * Evaluate the current signal window and return pacing state.
   */
  evaluate(): PacingState {
    const window = this.signals.slice(-this.config.windowSize);
    const n = window.length;

    // Not enough data → return neutral
    if (n < this.config.minSignalsForAdaptation) {
      return {
        ...PROFILE_OUTPUTS.normal,
        guidePhrase: null,
        confidence: n / this.config.minSignalsForAdaptation,
        _debug: {
          signalCount: this.signals.length,
          recentWindowSize: n,
          contemplativeScore: 0,
          hurriedScore: 0,
          curiousScore: 0,
        },
      };
    }

    // Score the three dimensions using recency-weighted signals
    let contemplativeScore = 0;
    let hurriedScore = 0;
    let curiousScore = 0;

    for (let i = 0; i < n; i++) {
      const w = recencyWeight(n - 1 - i, n);
      const weights = SIGNAL_WEIGHTS[window[i].type];
      contemplativeScore += weights.contemplative * w;
      hurriedScore += weights.hurried * w;
      curiousScore += weights.curious * w;
    }

    // Determine winning profile
    const threshold = this.config.profileThreshold;
    const hysteresis = this.config.hysteresis;

    type ProfileCandidate = { profile: EngagementProfile; score: number };
    const candidates: ProfileCandidate[] = [
      { profile: "contemplative", score: contemplativeScore },
      { profile: "hurried", score: hurriedScore },
      { profile: "curious", score: curiousScore },
    ];

    // Apply hysteresis: boost the current profile's score to prevent jitter
    for (const c of candidates) {
      if (c.profile === this.currentProfile) {
        c.score += hysteresis;
      }
    }

    // Sort by score descending
    candidates.sort((a, b) => b.score - a.score);

    let newProfile: EngagementProfile;
    if (candidates[0].score >= threshold) {
      newProfile = candidates[0].profile;
    } else {
      newProfile = "normal";
    }

    // Update current profile
    const profileChanged = newProfile !== this.currentProfile;
    this.currentProfile = newProfile;

    // Generate guide phrase only on profile change and not too frequently
    let guidePhrase: string | null = null;
    const now = Date.now();
    const minAckInterval = 30_000; // At least 30s between acknowledgments

    if (
      profileChanged &&
      newProfile !== "normal" &&
      newProfile !== this.lastAckProfile &&
      now - this.lastAckTime > minAckInterval
    ) {
      const phrases = ACK_PHRASES[this.config.language]?.[newProfile]
        || ACK_PHRASES.en[newProfile];
      if (phrases.length > 0) {
        guidePhrase = randomChoice(phrases);
        this.lastAckProfile = newProfile;
        this.lastAckTime = now;
      }
    }

    // Confidence grows with signal count (max 1.0 at 2x minSignals)
    const confidence = Math.min(1.0, n / (this.config.minSignalsForAdaptation * 2));

    return {
      ...PROFILE_OUTPUTS[newProfile],
      guidePhrase,
      confidence,
      _debug: {
        signalCount: this.signals.length,
        recentWindowSize: n,
        contemplativeScore,
        hurriedScore,
        curiousScore,
      },
    };
  }

  // ─── Content Adaptation Helpers ──────────────────────────────────────

  /**
   * Get a content length multiplier based on current pacing.
   *   condensed → 0.5,  normal → 1.0,  enriched → 1.3
   */
  getContentMultiplier(): number {
    switch (this.currentProfile) {
      case "hurried": return 0.5;
      case "contemplative": return 1.3;
      case "curious": return 1.4;
      default: return 1.0;
    }
  }

  /**
   * Adapt a narration text block based on current pacing.
   *
   * - "condensed" → first third of sentences
   * - "enriched" → full text + deeper offer
   * - "normal" → unchanged
   */
  adaptContent(text: string, language: Language = "en"): string {
    const variant = PROFILE_OUTPUTS[this.currentProfile].contentVariant;

    if (variant === "condensed") {
      const sentences = text.split(/(?<=[.!?])\s+/);
      const keep = Math.max(2, Math.ceil(sentences.length / 3));
      return sentences.slice(0, keep).join(" ");
    }

    if (variant === "enriched" && this.currentProfile === "curious") {
      // For curious visitors, append a teaser that invites questions
      const teasers: Record<Language, string[]> = {
        en: [
          "There's more to this if you want to ask.",
          "I've got a story behind this one too.",
          "Curious about anything here?",
        ],
        es: [
          "Hay más si quieres preguntar.",
          "Tengo otra historia sobre esto.",
          "¿Curioso por algo aquí?",
        ],
        he: [
          "יש עוד אם תרצה לשאול.",
          "יש לי עוד סיפור על זה.",
          "סקרן לגבי משהו כאן?",
        ],
      };
      return `${text} ${randomChoice(teasers[language] || teasers.en)}`;
    }

    return text;
  }

  /**
   * Should the deeper layer be auto-included (without waiting for opt-in)?
   */
  shouldAutoIncludeDeeper(): boolean {
    return this.currentProfile === "curious" || this.currentProfile === "contemplative";
  }

  // ─── State ───────────────────────────────────────────────────────────

  /** Get current profile */
  getProfile(): EngagementProfile { return this.currentProfile; }

  /** Get full signal history */
  getSignals(): readonly EngagementSignal[] { return this.signals; }

  /** Reset for a new tour */
  reset(): void {
    this.signals = [];
    this.currentProfile = "normal";
    this.lastAckProfile = "normal";
    this.lastAckTime = 0;
  }
}

// =============================================================================
// FACTORY
// =============================================================================

export function createPacingEngine(
  config: Partial<PacingEngineConfig> = {},
): PacingAdaptationEngine {
  return new PacingAdaptationEngine(config);
}

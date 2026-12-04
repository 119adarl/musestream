/**
 * =============================================================================
 * PACING ADAPTATION ENGINE — THE CANONICAL PACING SYSTEM
 * =============================================================================
 *
 * This is the SINGLE SOURCE OF TRUTH for all tour pacing and adaptation.
 * All other pacing modules (adaptive-pacing.ts, tour-heartbeat.ts,
 * feedback-engine.ts) delegate to this engine or are deprecated.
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
 *  11. Heartbeat check-in responses (more-context / less-detail / on-track)
 *  12. Progress milestones — periodic tour progress acknowledgments
 *
 * ADAPTATION OUTPUTS:
 *   - ttsRateMultiplier  — 0.80 (much slower) … 1.20 (faster)
 *   - contentVariant     — "full" | "condensed" | "enriched"
 *   - depthLevel         — "surface" | "normal" | "deep"
 *   - engagementProfile  — "contemplative" | "normal" | "hurried" | "curious"
 *   - guidePhrase        — optional spoken acknowledgment
 *   - pauseMultiplier    — scales <break> durations in SSML
 *   - voicePacing        — bridge to VoicePacing enum for TTS API
 *   - feedbackMomentum   — rolling sentiment from post-stop ratings (-1…+1)
 *   - lovedTags / skippedTags — content preference tracking
 *
 * DESIGN RULES:
 *   1. Never punish silence — pausing is engagement, not disengagement
 *   2. Gradual transitions — no single signal flips everything
 *   3. Recency bias — last 3-5 signals matter more than the first one
 *   4. Explicit > inferred — questions & feedback trump timing heuristics
 *   5. The guide acknowledges changes ("I'll slow down", "Let's pick up")
 *
 * ARCHITECTURE NOTE (ARCH-02 resolution):
 *   Prior to this consolidation, four systems competed for pacing control:
 *     - pacing-engine.ts (this file) — signal-based adaptation
 *     - adaptive-pacing.ts           — ratio-based behavior tracking
 *     - tour-heartbeat.ts            — periodic check-ins
 *     - feedback-engine.ts           — post-stop rating tuning
 *   Now: this engine is the sole authority. The others are deprecated
 *   (adaptive-pacing.ts) or act as thin signal sources (heartbeat, feedback)
 *   that feed into this engine's signal pipeline.
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";
import type { VoicePacing } from "./voice-config";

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

/** Feedback rating type (re-exported for convenience) */
export type FeedbackRating = "loved" | "meh" | "skip";

/** A post-stop feedback record */
export interface FeedbackRecord {
  stopIndex: number;
  stopId: string;
  rating: FeedbackRating;
  tags?: string[];
  timestamp: number;
}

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
  /** Bridge to VoicePacing for TTS API calls */
  voicePacing: VoicePacing;
  /** Rolling sentiment from post-stop ratings: -1 (all skips) … +1 (all loved) */
  feedbackMomentum: number;
  /** Tags the visitor tends to love (from post-stop feedback) */
  lovedTags: string[];
  /** Tags the visitor tends to skip (from post-stop feedback) */
  skippedTags: string[];
  /** Raw scores for debugging */
  _debug: {
    signalCount: number;
    recentWindowSize: number;
    contemplativeScore: number;
    hurriedScore: number;
    curiousScore: number;
    feedbackCount: number;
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

const PROFILE_OUTPUTS: Record<
  EngagementProfile,
  Pick<PacingState, "ttsRateMultiplier" | "contentVariant" | "depthLevel" | "engagementProfile" | "pauseMultiplier">
> = {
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

const ACK_PHRASES: FullLanguageRecord<Record<EngagementProfile, string[]>> = langRecord({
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
});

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

  // ─── Feedback tracking (absorbed from feedback-engine.ts) ───────────
  private feedbackHistory: FeedbackRecord[] = [];
  private feedbackWindowSize: number = 6;
  private feedbackMinForAdjustment: number = 2;

  // ─── Heartbeat tracking (absorbed from tour-heartbeat.ts) ──────────
  private totalStops: number = 0;
  private currentStopIndex: number = 0;
  private stopStartTime: number = 0;
  private stopDurations: number[] = [];
  private expectedStopDurationMs: number = 300_000; // 5 min default
  private questionsAsked: number = 0;
  private skippedStops: number = 0;
  private lastHeartbeatStop: number = -1;
  private lastHeartbeatType: string | null = null;
  private pendingHeartbeatPhrase: string | null = null;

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

    const feedbackState = this.computeFeedbackState();

    // Not enough data → return neutral
    if (n < this.config.minSignalsForAdaptation) {
      return {
        ...PROFILE_OUTPUTS.normal,
        guidePhrase: this.consumePendingHeartbeatPhrase(),
        confidence: n / this.config.minSignalsForAdaptation,
        voicePacing: "normal",
        feedbackMomentum: feedbackState.momentum,
        lovedTags: feedbackState.lovedTags,
        skippedTags: feedbackState.skippedTags,
        _debug: {
          signalCount: this.signals.length,
          recentWindowSize: n,
          contemplativeScore: 0,
          hurriedScore: 0,
          curiousScore: 0,
          feedbackCount: this.feedbackHistory.length,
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

    // Generate guide phrase: profile-change ack OR pending heartbeat phrase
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

    // If no profile-change phrase, check for heartbeat milestone phrase
    if (!guidePhrase) {
      guidePhrase = this.consumePendingHeartbeatPhrase();
    }

    // Confidence grows with signal count (max 1.0 at 2x minSignals)
    const confidence = Math.min(1.0, n / (this.config.minSignalsForAdaptation * 2));

    return {
      ...PROFILE_OUTPUTS[newProfile],
      guidePhrase,
      confidence,
      voicePacing: profileToVoicePacing(newProfile),
      feedbackMomentum: feedbackState.momentum,
      lovedTags: feedbackState.lovedTags,
      skippedTags: feedbackState.skippedTags,
      _debug: {
        signalCount: this.signals.length,
        recentWindowSize: n,
        contemplativeScore,
        hurriedScore,
        curiousScore,
        feedbackCount: this.feedbackHistory.length,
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
      const teasers: FullLanguageRecord<string[]> = langRecord({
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
      });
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

  // ─── Heartbeat Integration (absorbed from tour-heartbeat.ts) ────────

  /**
   * Initialize heartbeat tracking for a tour.
   * Call once when a tour starts or the stop count changes.
   */
  initHeartbeat(totalStops: number, expectedStopDurationMs: number = 300_000): void {
    this.totalStops = totalStops;
    this.expectedStopDurationMs = expectedStopDurationMs;
    this.currentStopIndex = 0;
    this.stopStartTime = Date.now();
    this.stopDurations = [];
    this.questionsAsked = 0;
    this.skippedStops = 0;
    this.lastHeartbeatStop = -1;
    this.lastHeartbeatType = null;
    this.pendingHeartbeatPhrase = null;
  }

  /**
   * Call when moving to a new stop.
   * Records stop duration, emits a stop-arrival signal, checks for
   * heartbeat milestone phrases, and tracks skips.
   */
  onStopChange(newStopIndex: number, wasSkipped: boolean = false): PacingState {
    // Guard: ignore if stop hasn't actually changed
    if (newStopIndex === this.currentStopIndex && this.stopDurations.length > 0) {
      return this.evaluate();
    }

    // Record duration of previous stop
    if (this.currentStopIndex > 0 || this.stopStartTime > 0) {
      const duration = Date.now() - this.stopStartTime;
      this.stopDurations.push(duration);
    }

    this.currentStopIndex = newStopIndex;
    this.stopStartTime = Date.now();

    if (wasSkipped) {
      this.skippedStops++;
    }

    // Check for heartbeat milestone phrase
    this.checkHeartbeatMilestone();

    // Emit the stop-arrival signal
    return this.record("stop-arrival", { stopIndex: newStopIndex });
  }

  /**
   * Record a question asked during the tour.
   * Emits a question-asked signal into the engine pipeline.
   */
  onQuestion(): PacingState {
    this.questionsAsked++;
    return this.record("question-asked");
  }

  /**
   * Record a replay of the current stop.
   */
  onReplay(): PacingState {
    return this.record("replay");
  }

  /**
   * Record a skip (user advancing before narration finished).
   */
  onSkip(): PacingState {
    this.skippedStops++;
    // Also emit skip-acknowledge phrases for every 2nd skip
    if (this.skippedStops >= 2 && this.skippedStops % 2 === 0) {
      const skipPhrases: FullLanguageRecord<string[]> = langRecord({
        en: [
          "No worries, I'll pick up the pace.",
          "That one not for you? Totally fine. Let's keep going.",
          "Noted. I'll keep the next ones tighter.",
        ],
        es: [
          "Sin problema, voy a acelerar un poco.",
          "Esa no te interesó? Está bien. Sigamos.",
          "Entendido. Mantendré los próximos más breves.",
        ],
        he: [
          "בסדר גמור, אני מזרז קצת.",
          "לא עניין אותך? לגמרי בסדר. נמשיך.",
          "הבנתי. אשמור את הבאים קצרים יותר.",
        ],
      });
      const phrases = skipPhrases[this.config.language] ?? skipPhrases.en;
      this.pendingHeartbeatPhrase = phrases[this.skippedStops % phrases.length];
    }
    return this.record("skip-forward");
  }

  /**
   * Check for heartbeat progress milestones.
   * Sets pendingHeartbeatPhrase if a milestone is reached.
   */
  private checkHeartbeatMilestone(): void {
    if (this.totalStops <= 0) return;

    const progress = this.currentStopIndex / this.totalStops;
    const stopsSinceLastHeartbeat = this.currentStopIndex - this.lastHeartbeatStop;

    // Don't heartbeat too frequently (minimum 2 stops apart)
    if (stopsSinceLastHeartbeat < 2) return;

    const remaining = this.totalStops - this.currentStopIndex;

    // Halfway (45-55%)
    if (progress >= 0.45 && progress < 0.55 && this.lastHeartbeatStop < this.totalStops * 0.45) {
      this.pendingHeartbeatPhrase = remaining <= 3
        ? `We're about halfway. ${remaining} more stops to go.`
        : `Halfway through. ${remaining} stops left \u2014 we're in good shape.`;
      this.lastHeartbeatStop = this.currentStopIndex;
      this.lastHeartbeatType = "progress";
      return;
    }

    // Almost done (85%+)
    if (progress >= 0.85 && this.lastHeartbeatStop < this.totalStops * 0.85) {
      this.pendingHeartbeatPhrase = remaining === 1
        ? "One more stop. Then we'll wrap up."
        : `Just ${remaining} more. We're almost there.`;
      this.lastHeartbeatStop = this.currentStopIndex;
      this.lastHeartbeatType = "progress";
      return;
    }

    // Pace/depth adjustment milestones (every 3+ stops)
    if (stopsSinceLastHeartbeat >= 3) {
      const avgDuration = this.stopDurations.length > 0
        ? this.stopDurations.reduce((a, b) => a + b, 0) / this.stopDurations.length
        : this.expectedStopDurationMs;

      const isLingering = avgDuration > this.expectedStopDurationMs * 1.3;
      const isRushing = avgDuration < this.expectedStopDurationMs * 0.6;
      const isAsking = this.questionsAsked > this.currentStopIndex * 0.3;
      const isSkipping = this.skippedStops > this.currentStopIndex * 0.2;

      const pacePhrases = {
        slower: [
          "Let's take our time with this next one.",
          "No rush here. This one rewards a slower look.",
        ],
        faster: [
          "We're making good time.",
          "Let's keep this one brief.",
        ],
      };
      const depthPhrases = {
        deeper: [
          "You seem curious. Let me share a bit more.",
          "Since you're interested, there's more to this story.",
        ],
        lighter: [
          "I'll keep this one simple.",
          "Just the essentials here.",
        ],
      };

      if (isLingering && this.lastHeartbeatType !== "pace_slower") {
        this.pendingHeartbeatPhrase = randomChoice(pacePhrases.slower);
        this.lastHeartbeatStop = this.currentStopIndex;
        this.lastHeartbeatType = "pace_slower";
      } else if (isRushing && this.lastHeartbeatType !== "pace_faster") {
        this.pendingHeartbeatPhrase = randomChoice(pacePhrases.faster);
        this.lastHeartbeatStop = this.currentStopIndex;
        this.lastHeartbeatType = "pace_faster";
      } else if (isAsking && this.lastHeartbeatType !== "depth_deeper") {
        this.pendingHeartbeatPhrase = randomChoice(depthPhrases.deeper);
        this.lastHeartbeatStop = this.currentStopIndex;
        this.lastHeartbeatType = "depth_deeper";
      } else if (isSkipping && this.lastHeartbeatType !== "depth_lighter") {
        this.pendingHeartbeatPhrase = randomChoice(depthPhrases.lighter);
        this.lastHeartbeatStop = this.currentStopIndex;
        this.lastHeartbeatType = "depth_lighter";
      }
    }
  }

  /** Consume and return the pending heartbeat phrase (returns null if none) */
  private consumePendingHeartbeatPhrase(): string | null {
    const phrase = this.pendingHeartbeatPhrase;
    this.pendingHeartbeatPhrase = null;
    return phrase;
  }

  // ─── Feedback Integration (absorbed from feedback-engine.ts) ───────

  /**
   * Submit a post-stop rating. Converts the rating into an engagement
   * signal and tracks tag preferences.
   */
  submitFeedback(feedback: FeedbackRecord): PacingState {
    // Prevent duplicate ratings for the same stop
    const existing = this.feedbackHistory.findIndex(r => r.stopIndex === feedback.stopIndex);
    if (existing >= 0) {
      this.feedbackHistory[existing] = feedback;
    } else {
      this.feedbackHistory.push(feedback);
    }

    // Convert rating to engagement signal
    const signalType: EngagementSignalType =
      feedback.rating === "loved" ? "feedback-loved"
        : feedback.rating === "skip" ? "feedback-skip"
          : "feedback-meh";

    return this.record(signalType, {
      stopIndex: feedback.stopIndex,
      rating: feedback.rating,
    });
  }

  /**
   * Get a localized spoken acknowledgment for the most recent feedback rating.
   * Returns null if no phrase should be spoken (probability-based).
   */
  getFeedbackPhrase(rating: FeedbackRating): string | null {
    const phrases = FEEDBACK_PHRASES[this.config.language] ?? FEEDBACK_PHRASES.en;

    if (rating === "loved" && Math.random() < 0.6) {
      return randomChoice(phrases.loved);
    } else if (rating === "meh" && Math.random() < 0.25) {
      return randomChoice(phrases.meh);
    } else if (rating === "skip") {
      return randomChoice(phrases.skip);
    }
    return null;
  }

  /** Get the number of feedback ratings collected */
  getFeedbackCount(): number {
    return this.feedbackHistory.length;
  }

  /** Get the full feedback history (for analytics / session save) */
  getFeedbackHistory(): readonly FeedbackRecord[] {
    return this.feedbackHistory;
  }

  /** Compute feedback-derived state (momentum, tag preferences) */
  private computeFeedbackState(): {
    momentum: number;
    lovedTags: string[];
    skippedTags: string[];
  } {
    const window = this.feedbackHistory.slice(-this.feedbackWindowSize);
    const n = window.length;

    if (n < this.feedbackMinForAdjustment) {
      return { momentum: 0, lovedTags: [], skippedTags: [] };
    }

    // Momentum = weighted average of recent scores (newer = heavier)
    const RATING_SCORE: Record<FeedbackRating, number> = {
      loved: 1.0,
      meh: 0.0,
      skip: -1.0,
    };

    let weightedSum = 0;
    let weightTotal = 0;
    for (let i = 0; i < n; i++) {
      const weight = 1 + i;
      weightedSum += RATING_SCORE[window[i].rating] * weight;
      weightTotal += weight;
    }
    const momentum = Math.max(-1, Math.min(1, weightedSum / weightTotal));

    // Tag analysis — across ALL feedback
    const tagScores = new Map<string, number>();
    for (const r of this.feedbackHistory) {
      for (const tag of r.tags ?? []) {
        const prev = tagScores.get(tag) ?? 0;
        tagScores.set(tag, prev + RATING_SCORE[r.rating]);
      }
    }
    const lovedTags = [...tagScores.entries()]
      .filter(([, score]) => score >= 2)
      .sort((a, b) => b[1] - a[1])
      .map(([tag]) => tag);
    const skippedTags = [...tagScores.entries()]
      .filter(([, score]) => score <= -2)
      .sort((a, b) => a[1] - b[1])
      .map(([tag]) => tag);

    return { momentum, lovedTags, skippedTags };
  }

  // ─── State ───────────────────────────────────────────────────────────

  /** Get current profile */
  getProfile(): EngagementProfile { return this.currentProfile; }

  /** Get full signal history */
  getSignals(): readonly EngagementSignal[] { return this.signals; }

  /** Get current heartbeat state for debugging */
  getHeartbeatState(): {
    currentStopIndex: number;
    totalStops: number;
    questionsAsked: number;
    skippedStops: number;
    stopDurationsCount: number;
    lastHeartbeatStop: number;
  } {
    return {
      currentStopIndex: this.currentStopIndex,
      totalStops: this.totalStops,
      questionsAsked: this.questionsAsked,
      skippedStops: this.skippedStops,
      stopDurationsCount: this.stopDurations.length,
      lastHeartbeatStop: this.lastHeartbeatStop,
    };
  }

  /** Reset for a new tour */
  reset(): void {
    this.signals = [];
    this.currentProfile = "normal";
    this.lastAckProfile = "normal";
    this.lastAckTime = 0;
    // Feedback state
    this.feedbackHistory = [];
    // Heartbeat state
    this.currentStopIndex = 0;
    this.stopStartTime = 0;
    this.stopDurations = [];
    this.questionsAsked = 0;
    this.skippedStops = 0;
    this.lastHeartbeatStop = -1;
    this.lastHeartbeatType = null;
    this.pendingHeartbeatPhrase = null;
  }
}

// =============================================================================
// VOICE PACING BRIDGE
// =============================================================================

/** Map engagement profile to the VoicePacing enum used by the TTS API */
function profileToVoicePacing(profile: EngagementProfile): VoicePacing {
  switch (profile) {
    case "contemplative": return "calm";
    case "hurried": return "fast";
    case "curious": return "calm"; // Curious visitors get slightly slower, richer delivery
    case "normal":
    default: return "normal";
  }
}

// =============================================================================
// FEEDBACK RESPONSE PHRASES (spoken acknowledgments) — localised
// =============================================================================

const FEEDBACK_PHRASES: Record<string, {
  loved: string[];
  meh: string[];
  skip: string[];
}> = {
  en: {
    loved: [
      "Glad that one resonated with you.",
      "I had a feeling you'd enjoy that.",
      "One of my favourites too.",
      "Wonderful \u2014 I'll keep that vibe going.",
    ],
    meh: [
      "Noted. Let's see what's next.",
    ],
    skip: [
      "No problem \u2014 let's move on.",
      "Got it. I'll pick up the pace.",
      "Fair enough \u2014 the next one's different.",
    ],
  },
  es: {
    loved: [
      "Qu\u00e9 bueno que te gust\u00f3.",
      "Ten\u00eda la sensaci\u00f3n de que te iba a encantar.",
      "A m\u00ed tambi\u00e9n me encanta.",
      "Genial \u2014 seguimos con esa energ\u00eda.",
    ],
    meh: [
      "Entendido. Veamos qu\u00e9 sigue.",
    ],
    skip: [
      "Sin problema \u2014 sigamos adelante.",
      "Entendido. Voy a acelerar un poco.",
      "Est\u00e1 bien \u2014 la siguiente es diferente.",
    ],
  },
  he: {
    loved: [
      "\u05E9\u05DE\u05D7 \u05E9\u05D6\u05D4 \u05D3\u05D9\u05D1\u05E8 \u05D0\u05DC\u05D9\u05DA.",
      "\u05D4\u05D9\u05D4 \u05DC\u05D9 \u05EA\u05D7\u05D5\u05E9\u05D4 \u05E9\u05EA\u05D0\u05D4\u05D1 \u05D0\u05EA \u05D6\u05D4.",
      "\u05D2\u05DD \u05D0\u05D7\u05D3 \u05DE\u05D4\u05D0\u05D4\u05D5\u05D1\u05D9\u05DD \u05E2\u05DC\u05D9\u05D9.",
      "\u05DE\u05E2\u05D5\u05DC\u05D4 \u2014 \u05E0\u05DE\u05E9\u05D9\u05DA \u05D1\u05D0\u05D5\u05EA\u05D4 \u05E8\u05D5\u05D7.",
    ],
    meh: [
      "\u05D4\u05D1\u05E0\u05EA\u05D9. \u05D1\u05D5\u05D0 \u05E0\u05E8\u05D0\u05D4 \u05DE\u05D4 \u05D4\u05DC\u05D0\u05D4.",
    ],
    skip: [
      "\u05D1\u05E1\u05D3\u05E8 \u05D2\u05DE\u05D5\u05E8 \u2014 \u05E0\u05DE\u05E9\u05D9\u05DA \u05D4\u05DC\u05D0\u05D4.",
      "\u05D4\u05D1\u05E0\u05EA\u05D9. \u05D0\u05E0\u05D9 \u05DE\u05D6\u05E8\u05D6 \u05E7\u05E6\u05EA.",
      "\u05E1\u05D1\u05D1\u05D4 \u2014 \u05D4\u05D1\u05D0\u05D4 \u05E9\u05D5\u05E0\u05D4 \u05DC\u05D2\u05DE\u05E8\u05D9.",
    ],
  },
  fr: {
    loved: [
      "Ravi que \u00e7a vous ait plu.",
      "Je me doutais que \u00e7a vous plairait.",
      "Un de mes pr\u00e9f\u00e9r\u00e9s aussi.",
      "Merveilleux \u2014 on continue sur cette lanc\u00e9e.",
    ],
    meh: [
      "Not\u00e9. Voyons la suite.",
    ],
    skip: [
      "Pas de souci \u2014 on avance.",
      "Compris. J'acc\u00e9l\u00e8re un peu.",
      "Pas de probl\u00e8me \u2014 la suivante est diff\u00e9rente.",
    ],
  },
};

// =============================================================================
// FACTORY
// =============================================================================

export function createPacingEngine(
  config: Partial<PacingEngineConfig> = {},
): PacingAdaptationEngine {
  return new PacingAdaptationEngine(config);
}

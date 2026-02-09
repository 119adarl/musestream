/**
 * =============================================================================
 * FEEDBACK ENGINE - Real-time tour tuning from post-stop ratings
 * =============================================================================
 *
 * After each stop the visitor can rate: "loved" / "meh" / "skip".
 * The engine accumulates those signals and computes adaptive adjustments
 * that the heartbeat, scriptwriter, and UI can consume:
 *
 *   - paceMultiplier   — slow down for engaged visitors, speed up for bored
 *   - depthLevel       — deeper content for "loved", lighter for "skip"
 *   - momentum         — rolling sentiment trend (-1 … +1)
 *   - engagementScore  — 0 … 1 overall engagement
 *   - contentHints     — tags the visitor responded well/badly to
 *
 * Design rules:
 *   1. Never punish silence — if a stop isn't rated, treat it as neutral.
 *   2. Use a sliding window (last N ratings) so early "skip" ratings
 *      don't ruin an otherwise great tour.
 *   3. Only adjust gradually — no single rating flips everything.
 */

// =============================================================================
// TYPES
// =============================================================================

export type FeedbackRating = "loved" | "meh" | "skip";

export interface StopFeedback {
  stopIndex: number;
  stopId: string;
  rating: FeedbackRating;
  /** Tags from the stop (e.g. period, medium, theme) for content-hint tracking */
  tags?: string[];
  timestamp: number;
}

export interface FeedbackAdjustments {
  /** 0.7 = much slower  |  1.0 = normal  |  1.3 = faster */
  paceMultiplier: number;
  /** Recommended depth for upcoming stops */
  depthLevel: "surface" | "normal" | "deep";
  /** Rolling sentiment: -1 (all skips) … +1 (all loved) */
  momentum: number;
  /** Overall engagement 0 … 1 */
  engagementScore: number;
  /** Tags the visitor tends to love */
  lovedTags: string[];
  /** Tags the visitor tends to skip */
  skippedTags: string[];
  /** Short spoken acknowledgment the guide can say (or null for silence) */
  guidePhraseOnRating: string | null;
}

export interface FeedbackEngineConfig {
  /** How many recent ratings to consider for the sliding window */
  windowSize: number;
  /** Minimum ratings before adjustments kick in (avoid over-reacting to 1 vote) */
  minRatingsForAdjustment: number;
}

const DEFAULT_CONFIG: FeedbackEngineConfig = {
  windowSize: 6,
  minRatingsForAdjustment: 2,
};

// =============================================================================
// NUMERIC WEIGHTS
// =============================================================================

const RATING_SCORE: Record<FeedbackRating, number> = {
  loved: 1.0,
  meh: 0.0,
  skip: -1.0,
};

const PACE_MAP: Record<FeedbackRating, number> = {
  loved: 0.90, // slow down — they want more
  meh: 1.00,
  skip: 1.15, // speed up — they're bored
};

// =============================================================================
// GUIDE RESPONSE PHRASES (spoken acknowledgments)
// =============================================================================

const LOVED_PHRASES = [
  "Glad that one resonated with you.",
  "I had a feeling you'd enjoy that.",
  "One of my favourites too.",
  "Wonderful — I'll keep that vibe going.",
];

const MEH_PHRASES: string[] = [
  // Silence is golden — an occasional soft nod
  "Noted. Let's see what's next.",
];

const SKIP_PHRASES = [
  "No problem — let's move on.",
  "Got it. I'll pick up the pace.",
  "Fair enough — the next one's different.",
];

function randomChoice<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// =============================================================================
// ENGINE
// =============================================================================

export interface FeedbackEngine {
  /** Record a rating for the stop that just finished */
  submit(feedback: StopFeedback): FeedbackAdjustments;
  /** Get current adjustments without submitting a new rating */
  getAdjustments(): FeedbackAdjustments;
  /** How many ratings have been collected */
  ratingCount(): number;
  /** Full history (for analytics / session save) */
  history(): readonly StopFeedback[];
  /** Reset (new tour) */
  reset(): void;
}

export function createFeedbackEngine(
  config: Partial<FeedbackEngineConfig> = {},
): FeedbackEngine {
  const cfg: FeedbackEngineConfig = { ...DEFAULT_CONFIG, ...config };
  let ratings: StopFeedback[] = [];

  // ── Internal: compute adjustments from current window ──────────────
  function compute(): FeedbackAdjustments {
    const window = ratings.slice(-cfg.windowSize);
    const n = window.length;

    // Not enough data — return neutral
    if (n < cfg.minRatingsForAdjustment) {
      return {
        paceMultiplier: 1.0,
        depthLevel: "normal",
        momentum: 0,
        engagementScore: 0.5,
        lovedTags: [],
        skippedTags: [],
        guidePhraseOnRating: null,
      };
    }

    // Momentum = weighted average of recent scores (newer = heavier)
    let weightedSum = 0;
    let weightTotal = 0;
    for (let i = 0; i < n; i++) {
      const weight = 1 + i; // linearly increasing
      weightedSum += RATING_SCORE[window[i].rating] * weight;
      weightTotal += weight;
    }
    const momentum = Math.max(-1, Math.min(1, weightedSum / weightTotal));

    // Engagement score = ratio of non-skip ratings
    const loveCount = window.filter(r => r.rating === "loved").length;
    const skipCount = window.filter(r => r.rating === "skip").length;
    const engagementScore = Math.max(0, Math.min(1, (n - skipCount) / n));

    // Pace = weighted average of PACE_MAP
    let paceSum = 0;
    for (const r of window) {
      paceSum += PACE_MAP[r.rating];
    }
    const paceMultiplier = Math.round((paceSum / n) * 100) / 100;

    // Depth level from momentum
    let depthLevel: "surface" | "normal" | "deep";
    if (momentum > 0.3) depthLevel = "deep";
    else if (momentum < -0.3) depthLevel = "surface";
    else depthLevel = "normal";

    // Tag analysis — across ALL ratings (not just window)
    const tagScores = new Map<string, number>();
    for (const r of ratings) {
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

    // Guide phrase = based on the most recent rating
    const lastRating = window[n - 1]?.rating;
    let guidePhraseOnRating: string | null = null;
    if (lastRating === "loved" && Math.random() < 0.6) {
      guidePhraseOnRating = randomChoice(LOVED_PHRASES);
    } else if (lastRating === "meh" && Math.random() < 0.25) {
      guidePhraseOnRating = randomChoice(MEH_PHRASES);
    } else if (lastRating === "skip") {
      guidePhraseOnRating = randomChoice(SKIP_PHRASES);
    }

    return {
      paceMultiplier,
      depthLevel,
      momentum,
      engagementScore,
      lovedTags,
      skippedTags,
      guidePhraseOnRating,
    };
  }

  return {
    submit(feedback: StopFeedback): FeedbackAdjustments {
      // Prevent duplicate ratings for the same stop
      const existing = ratings.findIndex(r => r.stopIndex === feedback.stopIndex);
      if (existing >= 0) {
        ratings[existing] = feedback;
      } else {
        ratings.push(feedback);
      }
      return compute();
    },

    getAdjustments(): FeedbackAdjustments {
      return compute();
    },

    ratingCount(): number {
      return ratings.length;
    },

    history(): readonly StopFeedback[] {
      return ratings;
    },

    reset(): void {
      ratings = [];
    },
  };
}

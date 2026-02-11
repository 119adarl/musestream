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
// GUIDE RESPONSE PHRASES (spoken acknowledgments) — localised
// =============================================================================
// These are spoken aloud via neural TTS after a visitor rates a stop.
// They must match the session language — English in a Hebrew session = hard fail.
//
// Tone: warm, concise, conversational. Like a real guide acknowledging a reaction.
// Fallback: English if the session language is not mapped.

interface GuidePhrases {
  loved: string[];
  meh: string[];
  skip: string[];
}

const GUIDE_PHRASES: Record<string, GuidePhrases> = {
  en: {
    loved: [
      "Glad that one resonated with you.",
      "I had a feeling you'd enjoy that.",
      "One of my favourites too.",
      "Wonderful — I'll keep that vibe going.",
    ],
    meh: [
      // Silence is golden — an occasional soft nod
      "Noted. Let's see what's next.",
    ],
    skip: [
      "No problem — let's move on.",
      "Got it. I'll pick up the pace.",
      "Fair enough — the next one's different.",
    ],
  },
  es: {
    loved: [
      "Qué bueno que te gustó.",
      "Tenía la sensación de que te iba a encantar.",
      "A mí también me encanta.",
      "Genial — seguimos con esa energía.",
    ],
    meh: [
      "Entendido. Veamos qué sigue.",
    ],
    skip: [
      "Sin problema — sigamos adelante.",
      "Entendido. Voy a acelerar un poco.",
      "Está bien — la siguiente es diferente.",
    ],
  },
  he: {
    loved: [
      "שמח שזה דיבר אליך.",
      "היה לי תחושה שתאהב את זה.",
      "גם אחד מהאהובים עליי.",
      "מעולה — נמשיך באותה רוח.",
    ],
    meh: [
      "הבנתי. בוא נראה מה הלאה.",
    ],
    skip: [
      "בסדר גמור — נמשיך הלאה.",
      "הבנתי. אני מזרז קצת.",
      "סבבה — הבאה שונה לגמרי.",
    ],
  },
  fr: {
    loved: [
      "Ravi que ça vous ait plu.",
      "Je me doutais que ça vous plairait.",
      "Un de mes préférés aussi.",
      "Merveilleux — on continue sur cette lancée.",
    ],
    meh: [
      "Noté. Voyons la suite.",
    ],
    skip: [
      "Pas de souci — on avance.",
      "Compris. J'accélère un peu.",
      "Pas de problème — la suivante est différente.",
    ],
  },
};

/** Get phrase set for a language, falling back to English. */
function getPhrasesForLang(lang: string): GuidePhrases {
  return GUIDE_PHRASES[lang] ?? GUIDE_PHRASES.en;
}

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
  /** Update the language for spoken guide phrases (e.g. mid-tour switch) */
  setLanguage(lang: string): void;
  /** Reset (new tour) */
  reset(): void;
}

export function createFeedbackEngine(
  config: Partial<FeedbackEngineConfig> = {},
  /** Language code for spoken guide phrases. Defaults to "en". */
  initialLanguage: string = "en",
): FeedbackEngine {
  const cfg: FeedbackEngineConfig = { ...DEFAULT_CONFIG, ...config };
  let ratings: StopFeedback[] = [];
  let language: string = initialLanguage;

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

    // Guide phrase = based on the most recent rating (localised)
    const phrases = getPhrasesForLang(language);
    const lastRating = window[n - 1]?.rating;
    let guidePhraseOnRating: string | null = null;
    if (lastRating === "loved" && Math.random() < 0.6) {
      guidePhraseOnRating = randomChoice(phrases.loved);
    } else if (lastRating === "meh" && Math.random() < 0.25) {
      guidePhraseOnRating = randomChoice(phrases.meh);
    } else if (lastRating === "skip") {
      guidePhraseOnRating = randomChoice(phrases.skip);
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

    setLanguage(lang: string): void {
      language = lang;
    },

    reset(): void {
      ratings = [];
    },
  };
}

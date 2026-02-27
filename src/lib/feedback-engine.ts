/**
 * =============================================================================
 * FEEDBACK ENGINE — DEPRECATED DELEGATION WRAPPER
 * =============================================================================
 *
 * @deprecated — ALL logic delegates to the canonical PacingAdaptationEngine
 * in src/lib/pacing-engine.ts. This module is retained ONLY for backward
 * compatibility so that any code importing its types or factory function
 * still compiles and routes through the single source of truth.
 *
 * DO NOT add new logic here. Use pacing-engine.ts directly.
 *
 * See ARCH-02 in reports/tour_qa_report.md for context.
 *
 * Migration guide:
 *   OLD: import { createFeedbackEngine, FeedbackRating } from "@/lib/feedback-engine"
 *        const fb = createFeedbackEngine({}, "en");
 *        fb.submit({ stopIndex, stopId, rating, ... });
 *   NEW: import { PacingAdaptationEngine } from "@/lib/pacing-engine"
 *        engine.submitFeedback({ stopIndex, stopId, rating, ... });
 */

import type { Language } from "./i18n/languages";
import {
  PacingAdaptationEngine,
  createPacingEngine,
  type FeedbackRating as CanonicalFeedbackRating,
  type FeedbackRecord,
  type PacingState,
} from "./pacing-engine";

// =============================================================================
// TYPES (preserved for backward compatibility)
// =============================================================================

/** @deprecated Use FeedbackRating from pacing-engine.ts */
export type FeedbackRating = CanonicalFeedbackRating;

/** @deprecated Use FeedbackRecord from pacing-engine.ts */
export interface StopFeedback {
  stopIndex: number;
  stopId: string;
  rating: FeedbackRating;
  tags?: string[];
  timestamp: number;
}

/** @deprecated Use PacingState from pacing-engine.ts */
export interface FeedbackAdjustments {
  paceMultiplier: number;
  depthLevel: "surface" | "normal" | "deep";
  momentum: number;
  engagementScore: number;
  lovedTags: string[];
  skippedTags: string[];
  guidePhraseOnRating: string | null;
}

/** @deprecated Use PacingEngineConfig from pacing-engine.ts */
export interface FeedbackEngineConfig {
  windowSize: number;
  minRatingsForAdjustment: number;
}

// =============================================================================
// ENGINE INTERFACE (preserved for backward compatibility)
// =============================================================================

/** @deprecated Use PacingAdaptationEngine from pacing-engine.ts */
export interface FeedbackEngine {
  submit(feedback: StopFeedback): FeedbackAdjustments;
  getAdjustments(): FeedbackAdjustments;
  ratingCount(): number;
  history(): readonly StopFeedback[];
  setLanguage(lang: string): void;
  reset(): void;
}

// =============================================================================
// CONVERSION HELPERS
// =============================================================================

/** Convert a canonical PacingState to the legacy FeedbackAdjustments format */
function pacingStateToAdjustments(
  state: PacingState,
  lastRatingPhrase: string | null,
): FeedbackAdjustments {
  // Engagement score: map from profile
  const engagementMap: Record<string, number> = {
    contemplative: 0.8,
    curious: 0.9,
    normal: 0.5,
    hurried: 0.3,
  };

  return {
    paceMultiplier: state.ttsRateMultiplier,
    depthLevel: state.depthLevel,
    momentum: state.feedbackMomentum,
    engagementScore: engagementMap[state.engagementProfile] ?? 0.5,
    lovedTags: state.lovedTags,
    skippedTags: state.skippedTags,
    guidePhraseOnRating: lastRatingPhrase,
  };
}

/** Convert legacy StopFeedback to canonical FeedbackRecord */
function toCanonicalFeedback(feedback: StopFeedback): FeedbackRecord {
  return {
    stopIndex: feedback.stopIndex,
    stopId: feedback.stopId,
    rating: feedback.rating,
    tags: feedback.tags,
    timestamp: feedback.timestamp,
  };
}

/** Convert canonical FeedbackRecord to legacy StopFeedback */
function toLegacyFeedback(record: FeedbackRecord): StopFeedback {
  return {
    stopIndex: record.stopIndex,
    stopId: record.stopId,
    rating: record.rating,
    tags: record.tags,
    timestamp: record.timestamp,
  };
}

// =============================================================================
// FACTORY (delegates to PacingAdaptationEngine)
// =============================================================================

const DEFAULT_CONFIG: FeedbackEngineConfig = {
  windowSize: 6,
  minRatingsForAdjustment: 2,
};

/**
 * @deprecated Use createPacingEngine() from pacing-engine.ts
 *
 * Returns a FeedbackEngine that internally delegates all operations
 * to a PacingAdaptationEngine instance.
 */
export function createFeedbackEngine(
  config: Partial<FeedbackEngineConfig> = {},
  initialLanguage: string = "en",
): FeedbackEngine {
  const engine = createPacingEngine({
    language: initialLanguage as Language,
  });

  // Track submitted feedback as legacy StopFeedback for the history() method
  let feedbackHistory: StopFeedback[] = [];
  let lastRatingPhrase: string | null = null;

  return {
    submit(feedback: StopFeedback): FeedbackAdjustments {
      // Prevent duplicate ratings for the same stop
      const existing = feedbackHistory.findIndex(r => r.stopIndex === feedback.stopIndex);
      if (existing >= 0) {
        feedbackHistory[existing] = feedback;
      } else {
        feedbackHistory.push(feedback);
      }

      const state = engine.submitFeedback(toCanonicalFeedback(feedback));
      lastRatingPhrase = engine.getFeedbackPhrase(feedback.rating);

      return pacingStateToAdjustments(state, lastRatingPhrase);
    },

    getAdjustments(): FeedbackAdjustments {
      const state = engine.evaluate();
      return pacingStateToAdjustments(state, lastRatingPhrase);
    },

    ratingCount(): number {
      return engine.getFeedbackCount();
    },

    history(): readonly StopFeedback[] {
      return feedbackHistory;
    },

    setLanguage(_lang: string): void {
      // The canonical engine's language is set at construction time.
      // Mid-tour language changes require a new engine instance in the
      // canonical system. For backward compat, this is a soft no-op.
    },

    reset(): void {
      engine.reset();
      feedbackHistory = [];
      lastRatingPhrase = null;
    },
  };
}

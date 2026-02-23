/**
 * =============================================================================
 * TOUR READINESS THRESHOLDS
 * =============================================================================
 *
 * Centralised scoring constants for the quality gate. These values are tuned
 * so that a tour with 6+ stops, valid provenance, and basic narrative structure
 * scores at MINIMUM 60/100 before any bonuses.
 *
 * Recalibrated 2026-02-23:
 *   - Aesthetic issues (conflict, silence, emotional range, human stories)
 *     are WARNING-level (-3 to -5), not rejection-level.
 *   - SOFT_FLOOR_SCORE = 30 — below this the tour is truly unservable.
 *   - Script word count uses proportional scoring (linear scale).
 *   - Spine-relevance uses a 0.15 baseline for narrative-builder stops.
 *   - Critical codes limited to structural/safety issues only.
 * =============================================================================
 */

// ── Pass / Fail ──────────────────────────────────────────────────────────────

/** Below this score, the tour is truly unservable and will be rejected. */
export const SOFT_FLOOR_SCORE = 30;

/** Starting score for every tour (deductions reduce it). */
export const BASE_SCORE = 100;

// ── Stop count ───────────────────────────────────────────────────────────────

/** Minimum stops for a full tour (hard constant, checked by invariants). */
export const MIN_STOPS = 6;

/** Minimum stops when narrative builder produced a shortened arc. */
export const MIN_STOPS_SHORTENED_ARC = 3;

// ── Script word count ────────────────────────────────────────────────────────

/** Minimum words for ~45 seconds at 150 WPM (hard constant for invariants). */
export const MIN_SCRIPT_WORDS = 110;

/** Maximum words per stop (~90 seconds). */
export const MAX_SCRIPT_WORDS = 225;

/**
 * Phase-aware minimum words. The script word count check uses proportional
 * scoring rather than a cliff: 50 words on a 100-word target = 50% credit.
 */
export const PHASE_MIN_WORDS = {
  opening: 50,   // first 25% — short, accessible
  middle: 150,   // 25%-75% — deep content
  closing: 100,  // final 25% — reflective
} as const;

// ── Deduction weights (aesthetic / warning-level) ────────────────────────────

/** Missing conflict/tension moments. */
export const DEDUCT_NO_CONFLICTS = 5;

/** Missing silence moment. */
export const DEDUCT_NO_SILENCE = 3;

/** Flat emotional range (< 3 tones). */
export const DEDUCT_FLAT_EMOTIONAL = 4;

/** Missing human stories. */
export const DEDUCT_NO_HUMAN_STORIES = 5;

/** Missing ending reflection. */
export const DEDUCT_MISSING_ENDING = 5;

/** Narration-level conflict markers absent. */
export const DEDUCT_NO_CONFLICT_MARKERS = 3;

/** No conflict markers AND no data-level conflicts. */
export const DEDUCT_NO_CONFLICT_MARKERS_DEEP = 2;

// ── Deduction weights (structural — can still create rejection reasons) ──────

/** Generic/shallow content per stop. */
export const DEDUCT_GENERIC_CONTENT = 8;

/** Narration not artwork-specific per stop. */
export const DEDUCT_NOT_ARTWORK_SPECIFIC = 6;

/** Missing hook per stop. */
export const DEDUCT_NO_HOOK = 5;

/** Insufficient context per stop. */
export const DEDUCT_NO_CONTEXT = 8;

/** Pacing: first stop too long. */
export const DEDUCT_PACING_FIRST_TOO_LONG = 5;

/** Closing: no back-reference to earlier stops. */
export const DEDUCT_CLOSING_NO_BACKREF = 5;

/** Structured closing section error. */
export const DEDUCT_CLOSING_SECTION_ERROR = 5;

/** Forbidden closing pattern. */
export const DEDUCT_CLOSING_FORBIDDEN = 10;

/** Low provenance (< 50). */
export const DEDUCT_LOW_PROVENANCE = 5;

/** Missing provenance (< 30). */
export const DEDUCT_MISSING_PROVENANCE = 20;

// ── Spine relevance ──────────────────────────────────────────────────────────

/** Baseline for narrative-builder-selected stops. */
export const SPINE_RELEVANCE_BASELINE = 0.15;

/** Per off-spine stop deduction. */
export const DEDUCT_OFF_SPINE_PER_STOP = 3;

/** Maximum total off-spine deduction. */
export const DEDUCT_OFF_SPINE_CAP = 12;

// ── Narrative completeness bonuses ───────────────────────────────────────────

/** Full arc (5+ stops). */
export const BONUS_FULL_ARC = 5;

/** Shortened arc (4 stops). */
export const BONUS_SHORTENED_ARC = 2;

// ── Critical failure codes (auto-reject regardless of score) ─────────────────

export const CRITICAL_FAILURE_CODES = [
  "INSUFFICIENT_STOPS",
  "MISSING_PROVENANCE",
  "ROUTE_NOT_PERSONALIZED",
  "CLOSING_FORBIDDEN_PATTERN",
  "MODERATION_BLOCK",
] as const;

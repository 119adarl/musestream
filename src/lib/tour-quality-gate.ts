/**
 * =============================================================================
 * TOUR QUALITY GATE
 * =============================================================================
 * 
 * Validates tour quality BEFORE returning to users.
 * Rejects shallow/incomplete tours and triggers regeneration.
 * 
 * This is the last line of defense against shallow content.
 * =============================================================================
 */

import type { Language } from "./i18n/languages";
import type { RichTourStop, StopProvenance } from "@/types/tour-stop";
import type { TourConflict, StopEmotionalTone } from "@/types/tour";
import { isFamousArtwork, getEntranceSection, areSectionsAdjacent } from "@/lib/museum-data";
import { scriptReferencesArtworkMetadata, checkStopGrounding } from "@/lib/tour-scriptwriter";
import { countConflictMarkers } from "@/lib/planner/conflict-engine";
import {
  validateStructuredClosing,
  FORBIDDEN_CLOSING_PATTERNS,
} from "@/lib/tour-closing-dispatcher";
import { containsJargon } from "@/lib/first-timer";
import {
  getHumanStoryPatterns,
  getGenericContentPatterns,
  getEmotionalTonePatterns,
  getObservationPatterns,
} from "@/lib/quality-gate-i18n";

// =============================================================================
// CONSTANTS — re-exported from tour-readiness-thresholds.ts (single source of truth)
// =============================================================================

import {
  MIN_STOPS as _MIN_STOPS,
  MIN_SCRIPT_WORDS as _MIN_SCRIPT_WORDS,
  MAX_SCRIPT_WORDS as _MAX_SCRIPT_WORDS,
  MIN_HUMAN_STORIES as _MIN_HUMAN_STORIES,
  MIN_CONFLICTS as _MIN_CONFLICTS,
  WORDS_PER_MINUTE as _WORDS_PER_MINUTE,
  QUALITY_GATE_MIN_SCORE,
  SOFT_FLOOR_SCORE as _SOFT_FLOOR_SCORE,
} from "./tour-readiness-thresholds";

export const MIN_STOPS = _MIN_STOPS;
export const MIN_SCRIPT_WORDS = _MIN_SCRIPT_WORDS;
export const MAX_SCRIPT_WORDS = _MAX_SCRIPT_WORDS;
export const MIN_HUMAN_STORIES = _MIN_HUMAN_STORIES;
export const MIN_CONFLICTS = _MIN_CONFLICTS;
const WORDS_PER_MINUTE = _WORDS_PER_MINUTE;

// =============================================================================
// TYPES
// =============================================================================

/**
 * Quality gate rejection reason
 */
export interface QualityRejectionReason {
  code: 
    | "INSUFFICIENT_STOPS"
    | "SCRIPT_TOO_SHORT"
    | "SCRIPT_TOO_LONG"
    | "NO_CONFLICTS"
    | "NO_HUMAN_STORIES"
    | "MISSING_ENDING"
    | "GENERIC_CONTENT"
    | "MISSING_PROVENANCE"
    | "FLAT_EMOTIONAL_RANGE"
    | "NO_HOOK"
    | "NO_CONTEXT"
    | "FAMOUS_FIRST"
    | "STARTS_MID_MUSEUM"
    | "SPATIAL_JUMP"
    | "OFF_SPINE"
    | "ISOLATED_STOP"
    | "ROUTE_NOT_PERSONALIZED"
    | "LOW_PROVENANCE_NEEDS_OBSERVATION"
    | "NARRATION_NOT_ARTWORK_SPECIFIC"
    | "PACING_FIRST_STOP_TOO_LONG"
    | "CLOSING_NO_BACK_REFERENCE"
    | "NO_SILENCE_MOMENT"
    | "CLOSING_MISSING_REFLECTION"
    | "CLOSING_MISSING_PRESENT_DAY"
    | "CLOSING_MISSING_THANK_YOU"
    | "CLOSING_FORBIDDEN_PATTERN"
    | "MODERATION_BLOCK"
    | "MODERATION_REVIEW"
    | "FIRST_TIMER_JARGON_PRESENT"
    | "FIRST_TIMER_SENTENCES_TOO_LONG"
    | "DATE_MODE_TOO_VERBOSE"
    | "DATE_MODE_ACADEMIC_TONE"
    | "DATE_MODE_NO_COUPLE_ADDRESS"
    | "GROUP_MODE_NO_PLURAL_ADDRESS"
    | "VI_MODE_SIGHT_LANGUAGE"
    | "VI_MODE_NO_SENSORY_DESCRIPTION"
    | "ANALYTICAL_MODE_EMOTIONAL_FLUFF"
    | "ANALYTICAL_MODE_UNGROUNDED_CLAIMS"
    | "DECOLONIAL_MODE_COLONIAL_TERMS"
    | "DECOLONIAL_MODE_PAN_ETHNIC_GENERALIZATION"
    | "SPEED_MODE_STOP_TOO_LONG"
    | "SPEED_MODE_TOO_MANY_STOPS"
    | "RELAXED_MODE_COMPLEX_LANGUAGE"
    | "RELAXED_MODE_MISSING_RECAP"
    | "INTELLECTUAL_MODE_SHALLOW_INSIGHT"
    | "INTELLECTUAL_MODE_NO_CITATIONS"
    | "INTELLECTUAL_MODE_NO_CROSS_REFS"
    | "INTELLECTUAL_MODE_NO_CONCEPT_STACKING";
  message: string;
  details?: {
    stopIndex?: number;
    stopTitle?: string;
    expected?: number | string;
    actual?: number | string;
  };
}

/**
 * Result of quality gate validation
 */
export interface QualityGateResult {
  passed: boolean;
  score: number; // 0-100
  rejectionReasons: QualityRejectionReason[];
  warnings: string[];
  stats: TourQualityStats;
  /**
   * When `passed` is false but no HARD_REJECT code is present,
   * the tour can still be served in degraded mode.
   * `canDegrade` is true when all failures are quality/aesthetic issues
   * rather than safety/grounding impossibilities.
   */
  canDegrade: boolean;
  /**
   * The subset of rejection reasons that are hard-reject (safety/grounding).
   * Empty when canDegrade is true.
   */
  hardRejectReasons: QualityRejectionReason[];
  /**
   * The subset of rejection reasons that are soft (quality/aesthetic).
   * These become degradation labels when the tour is served anyway.
   */
  softRejectReasons: QualityRejectionReason[];
  /**
   * Debug log of which mode-specific checks ran and their pass/fail results.
   * Empty when no mode flags are set on the tour.
   */
  modeCheckLog: { mode: string; check: string; passed: boolean; detail: string }[];
}

/**
 * Statistics about tour quality
 */
export interface TourQualityStats {
  stopCount: number;
  totalDurationSec: number;
  avgScriptWords: number;
  minScriptWords: number;
  maxScriptWords: number;
  conflictCount: number;
  humanStoryCount: number;
  emotionalTones: string[];
  hasEndingReflection: boolean;
  hasOpeningHook: boolean;
  provenanceScore: number; // 0-100
}

// =============================================================================
// HARD vs SOFT REJECTION CLASSIFICATION
// =============================================================================

/**
 * Codes that make it impossible to serve a tour at all.
 * These represent safety, grounding, or structural impossibilities —
 * the tour literally cannot exist in any useful form.
 *
 * Everything NOT in this set is a SOFT PENALTY: it deducts score and
 * adds a warning, but never blocks the tour from being served.
 * Soft penalties are communicated via degradation labels instead of 422.
 *
 * Target: >95% first-pass success rate while preserving safety minimums.
 */
export const HARD_REJECT_CODES = new Set<QualityRejectionReason["code"]>([
  "MODERATION_BLOCK",
  "MISSING_PROVENANCE",
  "INSUFFICIENT_STOPS",
]);

/**
 * Re-exported from tour-readiness-thresholds.ts.
 * Score floor below which a tour is rejected even without hard-reject codes.
 * Tours scoring between SOFT_FLOOR_SCORE and QUALITY_GATE_MIN_SCORE are
 * served in degraded mode with explicit labels.
 */
export const SOFT_FLOOR_SCORE = _SOFT_FLOOR_SCORE;

/**
 * Metadata attached to a tour that was served in degraded mode.
 * The client must display these labels to the visitor.
 */
export interface DegradedTourMeta {
  /** Whether this tour was served in degraded mode */
  isDegraded: true;
  /** Quality score the tour achieved (0-100) */
  qualityScore: number;
  /** Human-readable label for the degradation banner */
  bannerMessage: string;
  /** Specific quality issues that were waived */
  waivedIssues: {
    code: QualityRejectionReason["code"];
    label: string;
  }[];
  /** Confidence tier: "high" | "standard" | "reduced" */
  confidence: "high" | "standard" | "reduced";
}

/**
 * Build degradation metadata from quality gate results.
 * Called when the tour failed quality gate but has no hard-reject codes.
 */
export function buildDegradedTourMeta(
  quality: QualityGateResult,
): DegradedTourMeta {
  const waivedIssues = quality.softRejectReasons.map(r => ({
    code: r.code,
    label: r.message,
  }));

  const confidence: DegradedTourMeta["confidence"] =
    quality.score >= 50 ? "standard" : "reduced";

  const issueCount = waivedIssues.length;
  const bannerMessage =
    confidence === "reduced"
      ? `This tour has ${issueCount} quality limitation${issueCount !== 1 ? "s" : ""}. Narration may be less polished than usual.`
      : `This tour has minor quality notes. Your experience may differ slightly from our standard.`;

  return {
    isDegraded: true,
    qualityScore: quality.score,
    bannerMessage,
    waivedIssues,
    confidence,
  };
}

/**
 * A stop as the quality gate sees it: the RichTourStop schema plus the
 * optional spoken segments the scriptwriter attaches alongside the main
 * guide script. Checks that read them treat a missing segment as empty.
 */
export type StopForValidation = RichTourStop & {
  /** Spoken arrival line (may carry the back-reference to the previous stop) */
  arrivalSpoken?: string;
  /** Spoken transition to the next stop */
  transitionSpoken?: string;
  /** Optional "go deeper" layer, plain text */
  deeperLayerPlainText?: string;
};

/**
 * A tour ready for quality validation
 */
export interface TourForValidation {
  stops: StopForValidation[];
  conflicts: TourConflict[];
  narrativeTheme?: string;
  endingReflection?: string;
  openingHook?: string;
  /**
   * AGENTS.md §9 structured closing (reflection, presentDayConnection, thankYou).
   * When present, the quality gate validates all three sections.
   * Populated by generateUnifiedClosing() in tour-closing-dispatcher.ts.
   */
  structuredClosing?: {
    reflection: string;
    presentDayConnection: string;
    thankYou: string;
  };
  /** All stop titles in tour order — used by closing validation to check references */
  allStopTitles?: string[];
  /** Museum identifier — used for famous-artwork detection */
  museumId?: string;
  /** Section IDs for each stop (parallel array) — used for spatial-continuity check */
  stopSectionIds?: (string | undefined)[];
  /** Spine-relevance scores for each stop (parallel array, 0-1).
   *  If provided, the quality gate checks that every stop serves the narrative spine. */
  spineRelevanceScores?: number[];
  /** Personalization fit metrics (if visitor had declared interests).
   *  When provided with score < 0.25, the tour is rejected as ROUTE_NOT_PERSONALIZED. */
  personalizationFit?: {
    score: number;         // 0-1: how many stops match the visitor's interests
    matchedStops: number;
    totalStops: number;
    declaredInterests: string[];
  };
  /** Whether the visitor is a first-timer (enables clarity checks) */
  isFirstTimer?: boolean;
  /** Whether the tour is in date mode (enables couple-specific quality checks) */
  isDateMode?: boolean;
  /** Whether the tour is in group mode (enables group-specific quality checks) */
  isGroupMode?: boolean;
  /** Whether the tour is in visually impaired mode (enables VI-specific quality checks) */
  isVIMode?: boolean;
  /** Whether the tour is in analytical mode (enables evidence-rigor quality checks) */
  isAnalyticalMode?: boolean;
  /** Whether the tour is in decolonial mode (enables colonial-framing quality checks) */
  isDecolonialMode?: boolean;
  /** Whether the tour is in speed mode (enables word-count and stop-count caps) */
  isSpeedMode?: boolean;
  /** Whether the tour is in relaxed mode (enables complexity + recap checks) */
  isRelaxedMode?: boolean;
  /** Whether the tour is in intellectual mode (enables depth, citation, and concept checks) */
  isIntellectualMode?: boolean;
  /** Whether the tour is in field trip mode (enables learning-objective + recap checks) */
  isFieldTripMode?: boolean;
  /** Tour language — used for bilingual parity checks */
  language?: string;
}

/**
 * Error thrown when tour generation fails quality gate after retries
 */
export class TourGenerationFailedError extends Error {
  constructor(
    public reasons: QualityRejectionReason[],
    public attempts: number
  ) {
    const reasonSummary = reasons.map(r => r.message).join("; ");
    super(`Tour generation failed after ${attempts} attempts: ${reasonSummary}`);
    this.name = "TourGenerationFailedError";
  }
}

// =============================================================================
// VALIDATION FUNCTIONS
// =============================================================================

// CJK Unified Ideographs + extensions, Hiragana, Katakana, Hangul
const CJK_RANGE = /[\u3000-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF]/;
const CJK_CHAR_RE = /[\u3000-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF]/g;
const HEBREW_RANGE = /[\u0590-\u05FF]/;
const CJK_LANGUAGES = new Set(["zh", "ja", "ko", "zh-TW", "zh-CN", "zh-Hans", "zh-Hant"]);

function isCJKLanguage(lang: string): boolean {
  return CJK_LANGUAGES.has(lang) || CJK_RANGE.test(lang);
}

function isHebrewLanguage(lang: string): boolean {
  return lang === "he" || lang === "iw";
}

/**
 * Count words in a string.
 * For CJK scripts, counts characters (each ideograph ≈ 1 word).
 * Accepts an optional language hint; if omitted, auto-detects CJK from content.
 */
function countWords(text: string, lang?: string): number {
  if (!text) return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;

  const useCJK = (lang && isCJKLanguage(lang)) || CJK_RANGE.test(trimmed);
  if (useCJK) {
    return countCJKUnits(trimmed);
  }
  return trimmed.split(/\s+/).filter(w => w.length > 0).length;
}

/**
 * For CJK text: count ideographic characters as individual units,
 * plus whitespace-delimited latin/numeric tokens.
 */
function countCJKUnits(text: string): number {
  const cjkChars = (text.match(CJK_CHAR_RE) || []).length;
  const withoutCJK = text.replace(CJK_CHAR_RE, " ");
  const latinWords = withoutCJK.trim().split(/\s+/).filter(w => w.length > 0).length;
  return cjkChars + latinWords;
}

/**
 * Adjusted minimum word thresholds for CJK languages.
 * CJK text is ~40-60% the word count of English for equivalent content
 * because each character carries more meaning.
 */
function adjustThresholdForLanguage(threshold: number, lang: string): number {
  if (isCJKLanguage(lang)) return Math.ceil(threshold * 0.5);
  if (isHebrewLanguage(lang)) return Math.ceil(threshold * 0.8);
  return threshold;
}

/**
 * Estimate speech duration in seconds from word count
 */
function estimateDurationSec(wordCount: number): number {
  return Math.round((wordCount / WORDS_PER_MINUTE) * 60);
}

/**
 * Check if text contains a human story.
 * A human story typically mentions people, emotions, struggles, or personal details.
 *
 * LOCALE-AWARE: Uses language-specific pronoun/verb/connector patterns so
 * valid Spanish or Hebrew narration isn't false-positive rejected for lacking
 * English words like "struggled" or "despite".
 */
function containsHumanStory(text: string, lang: string = "en"): boolean {
  if (!text) return false;
  
  const patterns = getHumanStoryPatterns(lang);

  const hasPerson = patterns.personIndicators.some(p => p.test(text));
  const hasAction = patterns.actionIndicators.some(p => p.test(text));
  const hasConsequence = patterns.consequenceIndicators.some(p => p.test(text));
  
  // Require at least 2 of 3 categories for a genuine story
  const categoryCount = [hasPerson, hasAction, hasConsequence].filter(Boolean).length;
  return categoryCount >= 2;
}

/**
 * Check if text has generic/shallow content.
 *
 * LOCALE-AWARE: Uses language-specific generic phrase and specificity
 * indicator patterns. A Spanish narration mentioning "mármol" or "pincelada"
 * is just as specific as English "marble" or "brushstroke".
 */
function hasGenericContent(text: string, lang: string = "en"): boolean {
  if (!text) return true;
  
  const patterns = getGenericContentPatterns(lang);
  
  const matchCount = patterns.genericPhrases.filter(p => p.test(text)).length;
  const hasSpecificity = patterns.specificityIndicators.some(p => p.test(text));

  // For Hebrew RTL / CJK: use language-aware word counting for the
  // "long text with no specificity" fallback.  The generic-phrase
  // patterns from quality-gate-i18n already handle these locales.
  const units = countWords(text, lang);
  const longThreshold = adjustThresholdForLanguage(30, lang);

  return matchCount >= 2 || (!hasSpecificity && units > longThreshold);
}

/**
 * Calculate provenance score (0-100)
 * Higher score = more verified sources
 */
function calculateProvenanceScore(stops: RichTourStop[]): number {
  if (stops.length === 0) return 0;
  
  let totalScore = 0;
  
  for (const stop of stops) {
    const prov = stop.provenance;
    if (!prov) {
      totalScore += 0;
      continue;
    }
    
    // Base score from provenance type
    let stopScore = 0;
    // Provenance scoring reflects real reliability:
    // - museum-verified: from official museum API/database
    // - scholarly: peer-reviewed, publication-sourced
    // - curated-verified: staff-verified, partner-provided
    // - web-sourced: scraped from museum website (unreliable page structure)
    // - general-context: Wikipedia/Wikidata (useful but not authoritative)
    switch (prov.provenance) {
      case "museum-verified": stopScore = 100; break;
      case "scholarly": stopScore = 90; break;
      case "curated-verified": stopScore = 80; break;
      case "web-sourced": stopScore = 55; break;  // lower: scraped data is fragile
      case "general-context": stopScore = 40; break;  // lower: not peer-reviewed
      default: stopScore = 20;
    }
    
    // Bonus for having sources
    if (prov.sources && prov.sources.length > 0) {
      stopScore = Math.min(100, stopScore + prov.sources.length * 5);
    }
    
    // Confidence modifier
    if (prov.confidence === "high") stopScore *= 1.0;
    else if (prov.confidence === "medium") stopScore *= 0.8;
    else if (prov.confidence === "low") stopScore *= 0.6;
    
    totalScore += stopScore;
  }
  
  return Math.round(totalScore / stops.length);
}

/**
 * Main quality gate validation
 */
export function validateTourQuality(tour: TourForValidation): QualityGateResult {
  const reasons: QualityRejectionReason[] = [];
  const warnings: string[] = [];
  let score = 100;
  
  const { stops, conflicts, narrativeTheme, endingReflection, openingHook } = tour;
  const lang = tour.language || "en";

  // Track which mode-specific checks ran and their results for debugging
  const modeCheckLog: { mode: string; check: string; passed: boolean; detail: string }[] = [];
  
  // ==========================================================================
  // STOP COUNT CHECK
  // ==========================================================================
  
  if (stops.length < MIN_STOPS) {
    reasons.push({
      code: "INSUFFICIENT_STOPS",
      message: `Tour has only ${stops.length} stops, minimum is ${MIN_STOPS}`,
      details: { expected: MIN_STOPS, actual: stops.length },
    });
    score -= 30;
  }
  
  // ==========================================================================
  // FAMOUS-FIRST CHECK — highlight-only tours are forbidden
  // ==========================================================================
  // The tour may NOT begin with a world-famous artwork. Famous pieces must
  // be EARNED through narrative buildup. If any of the first 2 stops is a
  // famous piece, reject the tour — UNLESS the stop is in the entrance
  // section (the famous work is spatially unavoidable, not cherry-picked).
  // ==========================================================================

  const entranceSection = tour.museumId ? getEntranceSection(tour.museumId) : undefined;
  const MIN_BUILDUP_STOPS = 2; // famous works must not appear before stop 3
  for (let i = 0; i < Math.min(MIN_BUILDUP_STOPS, stops.length); i++) {
    const stop = stops[i];
    const title = stop.objectTitle || "";
    const isInEntranceSection = !!entranceSection && tour.stopSectionIds?.[i] === entranceSection.id;
    if (isFamousArtwork(title, tour.museumId) && !isInEntranceSection) {
      reasons.push({
        code: "FAMOUS_FIRST",
        message: `Stop #${i + 1} "${title}" is a world-famous artwork not in the entrance section. Famous works must be earned through narrative buildup.`,
        details: {
          stopIndex: i,
          stopTitle: title,
          expected: "entrance / orientation stop",
          actual: `famous artwork "${title}"`,
        },
      });
      score -= 40; // Heavy penalty — this is a hard rule
    }
  }

  // ==========================================================================
  // STARTS-MID-MUSEUM CHECK — tour must begin at the entrance
  // ==========================================================================
  // If a museum has a known entrance section, the first stop title must match
  // an entrance highlight. This prevents tours from starting mid-gallery.
  // ==========================================================================

  if (tour.museumId && stops.length > 0) {
    const entranceSection = getEntranceSection(tour.museumId);
    if (entranceSection) {
      const firstStopTitle = (stops[0].objectTitle || "").toLowerCase();
      const entranceTitles = entranceSection.highlights.map(h => h.title.toLowerCase());
      const firstStopMatchesEntrance =
        entranceTitles.some(et => firstStopTitle.includes(et) || et.includes(firstStopTitle)) ||
        firstStopTitle.includes(entranceSection.name.toLowerCase());

      if (!firstStopMatchesEntrance) {
        reasons.push({
          code: "STARTS_MID_MUSEUM",
          message: `Tour starts at "${stops[0].objectTitle}" instead of the museum entrance ("${entranceSection.name}"). Every tour must begin at the entrance to orient the visitor.`,
          details: {
            stopIndex: 0,
            stopTitle: stops[0].objectTitle,
            expected: `entrance stop ("${entranceSection.highlights[0]?.title || entranceSection.name}")`,
            actual: stops[0].objectTitle,
          },
        });
        score -= 35; // Heavy penalty — hard rule
      }
    }
  }
  
  // ==========================================================================
  // SPATIAL CONTINUITY CHECK — tour must be a walkable path
  // ==========================================================================
  // If section IDs are provided, verify that consecutive stops are in
  // adjacent (or same) sections. A jump across the museum = rejected.
  // ==========================================================================

  if (tour.museumId && tour.stopSectionIds && tour.stopSectionIds.length > 1) {
    let jumpCount = 0;
    for (let i = 1; i < tour.stopSectionIds.length; i++) {
      const prevSec = tour.stopSectionIds[i - 1];
      const currSec = tour.stopSectionIds[i];
      if (prevSec && currSec && prevSec !== currSec) {
        if (!areSectionsAdjacent(tour.museumId, prevSec, currSec)) {
          jumpCount++;
          if (jumpCount <= 2) { // Only report first 2 to avoid noise
            warnings.push(
              `Stop #${i + 1} "${stops[i]?.objectTitle}" (${currSec}) is not adjacent to stop #${i} (${prevSec}). The tour may require backtracking.`
            );
          }
        }
      }
    }
    if (jumpCount > 0) {
      reasons.push({
        code: "SPATIAL_JUMP",
        message: `Tour has ${jumpCount} spatial jump(s) — stops are not in a walkable sequence. Tours must follow a continuous physical path through the museum.`,
        details: {
          expected: "0 spatial jumps",
          actual: `${jumpCount} jump(s)`,
        },
      });
      score -= Math.min(jumpCount * 10, 30); // Up to -30 for many jumps
    }
  }

  // ==========================================================================
  // NARRATIVE SPINE CHECK — every stop must serve the spine
  // ==========================================================================
  // If spine-relevance scores are provided, flag any stop that scored below
  // the minimum relevance threshold. A tour with too many off-spine stops
  // is narratively incoherent — reject it.
  // ==========================================================================

  if (tour.spineRelevanceScores && tour.spineRelevanceScores.length > 0) {
    const SPINE_THRESHOLD = 0.10; // Very low — anything below this truly has no connection
    let offSpineCount = 0;
    for (let i = 0; i < tour.spineRelevanceScores.length; i++) {
      const spineScore = tour.spineRelevanceScores[i];
      if (spineScore < SPINE_THRESHOLD) {
        offSpineCount++;
        if (offSpineCount <= 2) { // Only report first 2
          const title = stops[i]?.objectTitle || `Stop #${i + 1}`;
          reasons.push({
            code: "OFF_SPINE",
            message: `Stop "${title}" does not serve the narrative spine (relevance ${(spineScore * 100).toFixed(0)}%). Every stop must advance the tour's story.`,
            details: {
              stopIndex: i,
              stopTitle: title,
              expected: `>= ${SPINE_THRESHOLD * 100}% relevance`,
              actual: `${(spineScore * 100).toFixed(0)}%`,
            },
          });
        }
      }
    }
    if (offSpineCount > 0) {
      score -= Math.min(offSpineCount * 12, 36); // Up to -36 for many off-spine stops
      warnings.push(
        `${offSpineCount} of ${tour.spineRelevanceScores.length} stops don't serve the narrative spine.`
      );
    }
  }

  // ==========================================================================
  // ISOLATED STOP CHECK — every stop must reference the previous one
  // ==========================================================================
  // The tour should feel like a continuous conversation. After the first stop,
  // every stop's spoken content (arrivalSpoken or guideScript) should mention
  // the previous stop's title. If it doesn't, the stop feels isolated.
  // ==========================================================================

  if (stops.length >= 2) {
    let isolatedCount = 0;
    for (let i = 1; i < stops.length; i++) {
      const prevTitle = (stops[i - 1].objectTitle || "").toLowerCase();
      if (!prevTitle) continue; // Can't check without a title

      // Check arrival + script for any mention of the previous stop
      const arrivalText = (stops[i].arrivalSpoken || "").toLowerCase();
      const scriptText = (
        stops[i].guideScriptPlainText ||
        stops[i].guideScriptSSML?.replace(/<[^>]+>/g, "") || ""
      ).toLowerCase();
      const navText = (stops[i].navigationInstruction || "").toLowerCase();
      const combined = `${arrivalText} ${scriptText} ${navText}`;

      // Use fuzzy matching — the title or a recognizable substring
      const titleWords = prevTitle.split(/\s+/).filter(w => w.length > 3);
      const hasMention = combined.includes(prevTitle) ||
        titleWords.some(w => combined.includes(w));

      if (!hasMention) {
        isolatedCount++;
        if (isolatedCount <= 2) {
          warnings.push(
            `Stop #${i + 1} "${stops[i].objectTitle}" does not reference the previous stop "${stops[i - 1].objectTitle}". The tour should be a continuous conversation.`
          );
        }
      }
    }
    if (isolatedCount > Math.floor(stops.length / 3)) {
      // More than a third of stops are isolated — that's a problem
      reasons.push({
        code: "ISOLATED_STOP",
        message: `${isolatedCount} of ${stops.length - 1} stops don't reference their previous stop. Every stop must build on or contrast with the last.`,
        details: {
          expected: "0 isolated stops",
          actual: `${isolatedCount} isolated`,
        },
      });
      score -= Math.min(isolatedCount * 8, 24);
    }
  }

  // ==========================================================================
  // SCRIPT LENGTH CHECKS (per stop)
  // ==========================================================================
  
  let totalWords = 0;
  let minWords = Infinity;
  let maxWords = 0;
  
  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const scriptText = stop.guideScriptPlainText || stop.guideScriptSSML?.replace(/<[^>]+>/g, "") || "";
    const wordCount = countWords(scriptText, lang);
    
    totalWords += wordCount;
    minWords = Math.min(minWords, wordCount);
    maxWords = Math.max(maxWords, wordCount);
    
    // Phase-aware word count check: opening stops can be shorter (50 words),
    // middle stops need 150+ for depth, closing stops need 100+ for reflection.
    // Falls back to MIN_SCRIPT_WORDS if total stops is unknown.
    // Thresholds are adjusted for CJK/Hebrew where fewer tokens convey the same meaning.
    const phaseMinWords = (() => {
      if (stops.length < 4) return adjustThresholdForLanguage(MIN_SCRIPT_WORDS, lang);
      const progress = i / (stops.length - 1);
      if (progress < 0.25) return adjustThresholdForLanguage(50, lang);
      if (progress >= 0.75) return adjustThresholdForLanguage(100, lang);
      return adjustThresholdForLanguage(150, lang);
    })();

    if (wordCount < phaseMinWords) {
      reasons.push({
        code: "SCRIPT_TOO_SHORT",
        message: `Stop "${stop.objectTitle}" script is too short for its phase (${wordCount} words, min ${phaseMinWords})`,
        details: {
          stopIndex: i,
          stopTitle: stop.objectTitle,
          expected: `${phaseMinWords} words`,
          actual: `${wordCount} words (~${estimateDurationSec(wordCount)}s)`,
        },
      });
      score -= 10;
    }
    
    if (wordCount > MAX_SCRIPT_WORDS) {
      warnings.push(`Stop "${stop.objectTitle}" script is long (${wordCount} words, ~${estimateDurationSec(wordCount)}s)`);
      score -= 2;
    }
    
    // Check for generic content (locale-aware)
    if (hasGenericContent(scriptText, lang)) {
      reasons.push({
        code: "GENERIC_CONTENT",
        message: `Stop "${stop.objectTitle}" contains generic/shallow content`,
        details: { stopIndex: i, stopTitle: stop.objectTitle },
      });
      score -= 15;
    }

    // Check for artwork-specific content — narration must cite at least one
    // concrete object attribute from source data (material, visual detail,
    // artist, period, culture, date). Uses checkStopGrounding for detailed
    // per-attribute diagnostics.
    const exhibitProxy = {
      id: stop.id,
      title: stop.objectTitle,
      artist: stop.objectArtist,
      date: stop.objectDate,
      medium: stop.objectMedium,
      description: stop.objectVisualDescription || stop.context || "",
      visualDetails: stop.objectVisualDescription,
      dataSource: "quality-gate-check",
      confidence: 1,
    };
    const grounding = checkStopGrounding(scriptText, exhibitProxy);
    if (!grounding.grounded) {
      reasons.push({
        code: "NARRATION_NOT_ARTWORK_SPECIFIC",
        message: `Stop "${stop.objectTitle}" narration does not cite any concrete object attribute. ${grounding.summary}`,
        details: {
          stopIndex: i,
          stopTitle: stop.objectTitle,
          expected: `at least 1 of [${grounding.availableAttributes.join(", ")}]`,
          actual: `0/${grounding.availableAttributes.length} attributes cited`,
        },
      });
      score -= 12;
    }
    
    // Check for missing hook
    if (!stop.storyHook || countWords(stop.storyHook) < 10) {
      reasons.push({
        code: "NO_HOOK",
        message: `Stop "${stop.objectTitle}" is missing a compelling hook`,
        details: { stopIndex: i, stopTitle: stop.objectTitle },
      });
      score -= 5;
    }
    
    // Check for missing context
    if (!stop.context || countWords(stop.context) < 50) {
      reasons.push({
        code: "NO_CONTEXT",
        message: `Stop "${stop.objectTitle}" has insufficient context`,
        details: { stopIndex: i, stopTitle: stop.objectTitle },
      });
      score -= 8;
    }
  }
  
  const avgWords = stops.length > 0 ? Math.round(totalWords / stops.length) : 0;
  
  // ==========================================================================
  // CONFLICT/TENSION CHECK
  // ==========================================================================
  
  if (!conflicts || conflicts.length < MIN_CONFLICTS) {
    reasons.push({
      code: "NO_CONFLICTS",
      message: `Tour has no conflict/tension moments (need at least ${MIN_CONFLICTS})`,
      details: { expected: MIN_CONFLICTS, actual: conflicts?.length || 0 },
    });
    score -= 20;
  }

  // ==========================================================================
  // NARRATION-LEVEL CONFLICT MARKER CHECK
  // ==========================================================================
  // Even if the data structure says "conflict exists," the actual narration
  // scripts must contain genuine conflict language. Per AGENTS.md rule #8:
  //   "Scholars still disagree about..."
  //   "This raises an uncomfortable question..."
  //   "Not everyone sees it this way..."
  //   "The debate continues to this day..."
  // A tour whose scripts contain zero conflict markers is sanitized — rejected.
  // ==========================================================================

  let totalConflictMarkers = 0;
  for (const stop of stops) {
    const scriptText = stop.guideScriptPlainText || stop.guideScriptSSML?.replace(/<[^>]+>/g, "") || "";
    totalConflictMarkers += countConflictMarkers(scriptText, lang);
  }

  if (totalConflictMarkers === 0) {
    // Only add this as a warning if we already have data-level conflicts,
    // or as a rejection reason if we don't.
    if (conflicts && conflicts.length >= MIN_CONFLICTS) {
      warnings.push(
        `Tour has ${conflicts.length} conflict(s) in the data structure, but zero conflict marker phrases appear in the actual narration scripts. The conflict must be spoken, not just recorded.`
      );
      score -= 8;
    } else {
      // No data-level conflicts AND no narration-level markers = severe failure
      // (NO_CONFLICTS was already added above, so just deepen the penalty)
      score -= 5;
    }
  }
  
  // ==========================================================================
  // PACING ENFORCEMENT (AGENTS.md Rule #8: Tour Pacing Policy)
  // ==========================================================================
  // Rejection rules:
  //   1. First stop must NOT be longer than the average middle stop
  //   2. Last stop must reference at least one earlier stop
  // ==========================================================================

  if (stops.length >= 4) {
    // ── Rule 1: First stop must be shorter than average middle stop ──────
    const firstStop = stops[0];
    const firstStopScript = firstStop.guideScriptPlainText || firstStop.guideScriptSSML?.replace(/<[^>]+>/g, "") || "";
    const firstStopWords = firstStopScript.split(/\s+/).filter((w: string) => w.length > 0).length;

    // Compute average middle stop word count (stops in the 25%-75% range)
    const middleStopWordCounts: number[] = [];
    for (let i = 0; i < stops.length; i++) {
      const progress = i / (stops.length - 1);
      if (progress >= 0.25 && progress < 0.75) {
        const script = stops[i].guideScriptPlainText || stops[i].guideScriptSSML?.replace(/<[^>]+>/g, "") || "";
        middleStopWordCounts.push(script.split(/\s+/).filter((w: string) => w.length > 0).length);
      }
    }

    if (middleStopWordCounts.length > 0) {
      const avgMiddleWords = Math.round(
        middleStopWordCounts.reduce((a: number, b: number) => a + b, 0) / middleStopWordCounts.length,
      );

      if (firstStopWords > avgMiddleWords) {
        reasons.push({
          code: "PACING_FIRST_STOP_TOO_LONG",
          message:
            `First stop "${firstStop.objectTitle}" is ${firstStopWords} words — longer than the average middle stop (${avgMiddleWords} words). ` +
            `AGENTS.md rule #8 requires early stops to be SHORT and accessible, not heavy info dumps. ` +
            `The first 25% of the tour must build comfort, not overwhelm.`,
          details: {
            stopIndex: 0,
            stopTitle: firstStop.objectTitle,
            expected: `≤ ${avgMiddleWords} words`,
            actual: `${firstStopWords} words`,
          },
        });
        score -= 15;
      }
    }

    // ── Rule 2: Last stop must reference at least one earlier stop ───────
    const lastStop = stops[stops.length - 1];
    const lastStopScript = lastStop.guideScriptPlainText || lastStop.guideScriptSSML?.replace(/<[^>]+>/g, "") || "";
    const lastStopScriptLower = lastStopScript.toLowerCase();

    // Collect earlier stop titles and artists
    const earlierIdentifiers: string[] = [];
    for (let i = 0; i < stops.length - 1; i++) {
      if (stops[i].objectTitle) earlierIdentifiers.push(stops[i].objectTitle);
      if (stops[i].objectArtist) earlierIdentifiers.push(stops[i].objectArtist);
    }

    // Check if the last stop references any earlier stop (by title or artist)
    let hasBackReference = false;
    for (const ident of earlierIdentifiers) {
      if (!ident || ident.length < 3) continue;
      const identLower = ident.toLowerCase();
      // Match full name or first meaningful word (for multi-word titles)
      const words = identLower.split(/\s+/);
      const shortForm = words.length >= 3
        ? words.slice(0, 3).join(" ")
        : identLower;
      if (lastStopScriptLower.includes(identLower) || (shortForm.length >= 5 && lastStopScriptLower.includes(shortForm))) {
        hasBackReference = true;
        break;
      }
    }

    // Also check for generic reflective language that implies back-reference
    const reflectivePatterns = [
      /we('ve| have) seen/i,
      /everything we.*looked at/i,
      /earlier (stop|piece|work|painting)/i,
      /remember (when|the|how)/i,
      /looking back/i,
      /our journey/i,
      /we started/i,
      /the first (piece|stop|painting|work)/i,
      /all the (pieces|works|stops|paintings)/i,
      /full circle/i,
      /come together/i,
      /ties.*together/i,
    ];

    if (!hasBackReference) {
      hasBackReference = reflectivePatterns.some(p => p.test(lastStopScript));
    }

    if (!hasBackReference) {
      reasons.push({
        code: "CLOSING_NO_BACK_REFERENCE",
        message:
          `Last stop "${lastStop.objectTitle}" does not reference any earlier stop or use reflective language. ` +
          `AGENTS.md rule #8 requires late stops (final 25%) to be reflective and connective — ` +
          `they must tie themes together and reference earlier content.`,
        details: {
          stopIndex: stops.length - 1,
          stopTitle: lastStop.objectTitle,
          expected: "at least 1 reference to an earlier stop",
          actual: "0 back-references found",
        },
      });
      score -= 12;
    }
  }

  // ==========================================================================
  // SILENCE MOMENT CHECK (AGENTS.md Rule #9)
  // ==========================================================================
  // Every tour MUST include at least one intentional silence of 5-10 seconds.
  // The narration scripts must contain an approved silence prompt AND a
  // [SILENCE: X seconds] marker.
  // ==========================================================================

  const silencePromptPatterns_en = [
    /let['']?s stop talking/i,
    /be quiet now/i,
    /no words for this/i,
    /best thing a guide can do is shut up/i,
    /just take it in/i,
    /just\.{3}\s*be here/i,
    /really see it.*i['']?ll wait/i,
  ];
  const silencePromptPatterns_es = [
    /dejemos de hablar/i,
    /guardar silencio/i,
    /no hay palabras/i,
    /lo mejor.*es callarse/i,
    /solo absórbelo/i,
    /respiren profundo/i,
  ];
  const silencePromptPatterns_he = [
    /נפסיק לדבר/i,
    /להיות בשקט/i,
    /אין מילים/i,
    /לשתוק/i,
    /קלטו את זה/i,
    /קחו נשימה/i,
  ];
  const silencePromptPatterns = [
    ...(lang === "es" ? silencePromptPatterns_es : lang === "he" ? silencePromptPatterns_he : silencePromptPatterns_en),
    /\[silence:\s*\d+\s*(?:s(?:econds?)?)?\]/i,
  ];

  let hasSilenceMoment = false;
  for (const stop of stops) {
    const scriptText = stop.guideScriptPlainText || stop.guideScriptSSML?.replace(/<[^>]+>/g, "") || "";
    const matchedPrompt = silencePromptPatterns.some(p => p.test(scriptText));
    if (matchedPrompt) {
      hasSilenceMoment = true;
      break;
    }
  }

  if (!hasSilenceMoment) {
    // Surfaced both as a warning (shown with degraded tours) and as a
    // rejection reason (drives the "silence" repair dimension).
    warnings.push(
      `Tour has no intentional silence moment. AGENTS.md rule #9 requires at least one stop ` +
      `with an approved silence prompt followed by [SILENCE: X seconds].`,
    );
    reasons.push({
      code: "NO_SILENCE_MOMENT",
      message:
        `Tour has no intentional silence moment. AGENTS.md rule #9 requires at least one stop ` +
        `with an approved silence prompt ("Let's stop talking for a moment and just look", ` +
        `"I'm going to be quiet now. Just take it in", etc.) followed by [SILENCE: X seconds]. ` +
        `A tour without silence = rushed, impersonal, failed.`,
      details: {
        expected: "at least 1 silence moment",
        actual: "0 silence moments found",
      },
    });
    score -= 15;
  }

  // ==========================================================================
  // HUMAN STORY CHECK
  // ==========================================================================
  
  let humanStoryCount = 0;
  
  for (const stop of stops) {
    // Check multiple fields for human stories
    const textToCheck = [
      stop.storyHook,
      stop.context,
      stop.guideScriptPlainText || stop.guideScriptSSML?.replace(/<[^>]+>/g, ""),
    ].filter(Boolean).join(" ");
    
    if (containsHumanStory(textToCheck, lang)) {
      humanStoryCount++;
    }
  }
  
  if (humanStoryCount < MIN_HUMAN_STORIES) {
    reasons.push({
      code: "NO_HUMAN_STORIES",
      message: `Tour lacks human stories (found ${humanStoryCount}, need at least ${MIN_HUMAN_STORIES})`,
      details: { expected: MIN_HUMAN_STORIES, actual: humanStoryCount },
    });
    score -= 15;
  }
  
  // ==========================================================================
  // ENDING REFLECTION CHECK (basic — still checked for backward compat)
  // ==========================================================================
  
  if (!endingReflection || countWords(endingReflection) < 30) {
    reasons.push({
      code: "MISSING_ENDING",
      message: "Tour is missing a meaningful ending reflection",
    });
    score -= 10;
  }

  // ==========================================================================
  // AGENTS.md §9 STRUCTURED CLOSING VALIDATION
  // ==========================================================================
  // When structuredClosing is present, validate all three required sections:
  //   1. REFLECTION — references ≥2 stop titles
  //   2. PRESENT-DAY CONNECTION — ties to contemporary life
  //   3. HUMAN THANK-YOU — first-person guide voice
  // Also check for forbidden patterns.
  
  if (tour.structuredClosing) {
    const closingErrors = validateStructuredClosing(
      tour.structuredClosing,
      tour.allStopTitles ?? stops.map((s) => s.objectTitle || s.guideScriptPlainText?.slice(0, 40) || ""),
    );

    for (const err of closingErrors) {
      // Map the error to the appropriate code
      let code: QualityRejectionReason["code"] = "CLOSING_MISSING_REFLECTION";
      if (err.includes("Present-day")) code = "CLOSING_MISSING_PRESENT_DAY";
      else if (err.includes("Thank-you")) code = "CLOSING_MISSING_THANK_YOU";
      else if (err.includes("forbidden pattern")) code = "CLOSING_FORBIDDEN_PATTERN";

      reasons.push({
        code,
        message: err,
        details: { expected: "AGENTS.md §9 compliant", actual: err },
      });
      score -= 12;
    }
  } else if (endingReflection) {
    // No structuredClosing but we have endingReflection —
    // check for forbidden patterns in the ending text
    for (const pattern of FORBIDDEN_CLOSING_PATTERNS) {
      if (pattern.test(endingReflection)) {
        reasons.push({
          code: "CLOSING_FORBIDDEN_PATTERN",
          message: `Ending contains forbidden closing pattern: ${pattern.source}`,
          details: { expected: "no forbidden patterns", actual: pattern.source },
        });
        score -= 12;
        break; // One is enough to flag
      }
    }
  }
  
  // ==========================================================================
  // EMOTIONAL RANGE CHECK (locale-aware)
  // ==========================================================================
  
  const emotionalTones = new Set<string>();
  const emotionPatterns = getEmotionalTonePatterns(lang);
  
  for (const stop of stops) {
    const content = stop.guideScriptPlainText || stop.guideScriptSSML || "";
    
    if (emotionPatterns.wonder.test(content)) emotionalTones.add("wonder");
    if (emotionPatterns.curiosity.test(content)) emotionalTones.add("curiosity");
    if (emotionPatterns.melancholy.test(content)) emotionalTones.add("melancholy");
    if (emotionPatterns.playfulness.test(content)) emotionalTones.add("playfulness");
    if (emotionPatterns.discomfort.test(content)) emotionalTones.add("discomfort");
    if (emotionPatterns.admiration.test(content)) emotionalTones.add("admiration");
    if (emotionPatterns.reverence.test(content)) emotionalTones.add("reverence");
    if (emotionPatterns.critique.test(content)) emotionalTones.add("critique");
  }
  
  if (emotionalTones.size < 3) {
    reasons.push({
      code: "FLAT_EMOTIONAL_RANGE",
      message: `Tour has flat emotional range (${emotionalTones.size} tones, need at least 3)`,
      details: { expected: 3, actual: emotionalTones.size },
    });
    score -= 10;
  }
  
  // ==========================================================================
  // PROVENANCE CHECK
  // ==========================================================================
  
  const provenanceScore = calculateProvenanceScore(stops);
  
  if (provenanceScore < 30) {
    reasons.push({
      code: "MISSING_PROVENANCE",
      message: `Tour data is poorly sourced (provenance score ${provenanceScore}/100). Most stops lack verified data. The tour cannot be trusted.`,
      details: { expected: "30+", actual: `${provenanceScore}` },
    });
    score -= 20;
  } else if (provenanceScore < 50) {
    warnings.push(`Low provenance score (${provenanceScore}/100). Consider adding more verified sources.`);
    score -= 5;
  }

  // ==========================================================================
  // PROVENANCE POLICY: Low-provenance stops → observation-first rewrite
  // ==========================================================================
  // Per institutional-config.ts: stops with confidence < 0.5 should be
  // automatically flagged for "observation-first" narration. This check
  // WARNS rather than rejects — the generation pipeline should have already
  // rewritten these stops. If it didn't, flag them.
  // ==========================================================================

  let lowProvenanceCount = 0;
  for (let i = 0; i < stops.length; i++) {
    const prov = stops[i].provenance;
    if (prov) {
      const confScore = prov.confidence === "high" ? 1.0 : prov.confidence === "medium" ? 0.6 : 0.3;
      if (confScore < 0.5) {
        lowProvenanceCount++;
        // Check if the script uses observation-first language (locale-aware)
        const script = (stops[i].guideScriptPlainText || "").toLowerCase();
        const obsPatterns = getObservationPatterns(lang);
        const hasObservationLanguage = obsPatterns.phrases.some(p => script.includes(p));
        if (!hasObservationLanguage) {
          warnings.push(
            `Stop "${stops[i].objectTitle}" has low provenance (${prov.confidence}) but doesn't use observation-first language. It should describe what's visible rather than make factual claims.`
          );
        }
      }
    }
  }
  if (lowProvenanceCount > Math.floor(stops.length / 2)) {
    warnings.push(
      `${lowProvenanceCount} of ${stops.length} stops have low provenance. Consider rewriting them as observation-first narration.`
    );
  }
  
  // ==========================================================================
  // OPENING HOOK CHECK
  // ==========================================================================
  
  if (!openingHook || countWords(openingHook) < 20) {
    reasons.push({
      code: "NO_HOOK",
      message: "Tour is missing a compelling opening hook",
    });
    score -= 10;
  }
  
  // ==========================================================================
  // PERSONALIZATION FIT CHECK
  // ==========================================================================
  // If the visitor declared interests and the tour doesn't reflect them,
  // reject the tour. At least 25% of stops must relate to the visitor's
  // interests. A tour that ignores what the visitor cares about is a failure.
  // ==========================================================================

  if (tour.personalizationFit && tour.personalizationFit.declaredInterests.length > 0) {
    const fit = tour.personalizationFit;
    if (fit.score < 0.25) {
      reasons.push({
        code: "ROUTE_NOT_PERSONALIZED",
        message: `Tour does not adapt to visitor preferences. Only ${fit.matchedStops}/${fit.totalStops} stops relate to declared interests [${fit.declaredInterests.join(", ")}]. The route must change based on what the visitor cares about.`,
        details: {
          expected: `at least 25% of stops matching interests`,
          actual: `${(fit.score * 100).toFixed(0)}% match (${fit.matchedStops}/${fit.totalStops})`,
        },
      });
      score -= 25;
    } else if (fit.score < 0.4) {
      warnings.push(
        `Weak personalization: only ${(fit.score * 100).toFixed(0)}% of stops match visitor interests [${fit.declaredInterests.join(", ")}]. Consider increasing affinity-based stop selection.`
      );
      score -= 10;
    }
  }

  // ==========================================================================
  // COMPILE STATS
  // ==========================================================================
  
  const stats: TourQualityStats = {
    stopCount: stops.length,
    totalDurationSec: estimateDurationSec(totalWords),
    avgScriptWords: avgWords,
    minScriptWords: minWords === Infinity ? 0 : minWords,
    maxScriptWords: maxWords,
    conflictCount: conflicts?.length || 0,
    humanStoryCount,
    emotionalTones: Array.from(emotionalTones),
    hasEndingReflection: Boolean(endingReflection && countWords(endingReflection) >= 30),
    hasOpeningHook: Boolean(openingHook && countWords(openingHook) >= 20),
    provenanceScore,
  };
  
  // ==========================================================================
  // CONTENT MODERATION SCAN
  // ==========================================================================
  // Run the moderation engine on each stop's narration to catch bias,
  // profanity, stereotyping, and age-inappropriate content.
  // Imported lazily to avoid circular dependency.

  try {
    const { moderateTourNarration, moderationDecision } = require("./moderation/engine");
    for (let i = 0; i < stops.length; i++) {
      const stop = stops[i];
      const script = stop.guideScriptSSML || "";
      if (!script) continue;

      const modResult = moderateTourNarration(
        script,
        stop.provenance?.sources || [],
      );
      const decision = moderationDecision(modResult);

      if (decision === "block") {
        reasons.push({
          code: "MODERATION_BLOCK",
          message: `Stop #${i + 1} "${stop.objectTitle}" blocked by content moderation (safety=${(modResult.safetyScore * 100).toFixed(0)}%): ${modResult.blockingFlags.map((f: { detail: string }) => f.detail).join("; ")}`,
          details: { stopIndex: i, stopTitle: stop.objectTitle },
        });
        score -= 40;
      } else if (decision === "review") {
        warnings.push(
          `Stop #${i + 1} "${stop.objectTitle}" flagged for moderation review: ${modResult.reviewFlags.map((f: { detail: string }) => f.detail).join("; ")}`,
        );
        score -= 5;
      }
    }
  } catch {
    // Moderation module not available — skip gracefully
  }

  // ==========================================================================
  // FINAL RESULT
  // ==========================================================================
  
  // Classify reasons into hard-reject (safety/grounding) vs soft (quality/aesthetic)
  const hardRejectReasons = reasons.filter(r => HARD_REJECT_CODES.has(r.code));
  const softRejectReasons = reasons.filter(r => !HARD_REJECT_CODES.has(r.code));
  const hasCriticalFailure = hardRejectReasons.length > 0;
  
  // ==========================================================================
  // FIRST-TIMER CLARITY CHECK
  // When the tour is for a first-timer, apply additional readability checks:
  //   1. No unresolved jargon in any stop narration
  //   2. No sentence exceeds 20 words
  //   3. All stops must have plain-language narration
  // ==========================================================================
  if (tour.isFirstTimer) {
    const FIRST_TIMER_MAX_SENTENCE_WORDS = 20;

    for (let i = 0; i < stops.length; i++) {
      const narration = stops[i].guideScriptPlainText || "";

      // Check for unresolved jargon using the canonical JARGON_REPLACEMENTS
      // dictionary from first-timer.ts — same source of truth as replaceJargon()
      if (containsJargon(narration, "en")) {
        reasons.push({
          code: "FIRST_TIMER_JARGON_PRESENT",
          message: `Stop ${i + 1} contains unresolved jargon — first-timer mode requires plain language`,
          details: { stopIndex: i, stopTitle: stops[i].objectTitle, expected: "no jargon", actual: "jargon detected" },
        });
        score -= 5;
      }

      const sentences = narration.match(/[^.!?]+[.!?]+/g) || [];
      for (const sentence of sentences) {
        const wordCount = countWords(sentence.trim(), lang);
        if (wordCount > adjustThresholdForLanguage(FIRST_TIMER_MAX_SENTENCE_WORDS, lang)) {
          warnings.push(
            `Stop ${i + 1}: sentence has ${wordCount} words (max ${FIRST_TIMER_MAX_SENTENCE_WORDS} for first-timers): "${sentence.trim().slice(0, 60)}…"`,
          );
          score -= 2;
        }
      }
    }
  }

  // ==========================================================================
  // DATE MODE QUALITY CHECK
  // When the tour is for a couple, apply additional checks:
  //   1. No stop narration should be excessively long (>180 words)
  //   2. Academic register patterns should not dominate
  //   3. At least some stops should have couple-address language
  // ==========================================================================
  if (tour.isDateMode) {
    const DATE_MAX_WORDS_PER_STOP = adjustThresholdForLanguage(180, lang);
    const academicPatterns = /\b(exemplifies|juxtaposition|noteworthy|heretofore|aforementioned|subsequently|paradigmatic)\b/i;
    let coupleAddressCount = 0;
    let verboseStops = 0;
    let academicStops = 0;

    for (let i = 0; i < stops.length; i++) {
      const narration = stops[i].guideScriptPlainText || "";
      const wordCount = countWords(narration, lang);

      if (wordCount > DATE_MAX_WORDS_PER_STOP) {
        warnings.push(
          `Stop ${i + 1}: ${wordCount} words (date mode target: max ${DATE_MAX_WORDS_PER_STOP}) — consider trimming`,
        );
        score -= 2;
        verboseStops++;
      }

      if (academicPatterns.test(narration)) {
        warnings.push(
          `Stop ${i + 1}: academic register detected in date mode — tone should be warm and conversational`,
        );
        score -= 3;
        academicStops++;
      }

      if (/\byou two\b|\bboth of you\b|\btogether\b|\beach other\b/i.test(narration)) {
        coupleAddressCount++;
      }
    }

    const coupleAddressRatio = coupleAddressCount / Math.max(stops.length, 1);
    const coupleAddressPassed = coupleAddressRatio >= 0.3;
    if (!coupleAddressPassed) {
      warnings.push(
        `Only ${coupleAddressCount}/${stops.length} stops address the couple — date mode needs more shared language`,
      );
      score -= 5;
    }
    modeCheckLog.push(
      { mode: "date", check: "concise_narration", passed: verboseStops === 0, detail: `${verboseStops} verbose stops` },
      { mode: "date", check: "academic_register", passed: academicStops === 0, detail: `${academicStops} academic stops` },
      { mode: "date", check: "couple_address", passed: coupleAddressPassed, detail: `${coupleAddressCount}/${stops.length} stops (${Math.round(coupleAddressRatio * 100)}%)` },
    );
  }

  // ==========================================================================
  // GROUP MODE QUALITY CHECK
  // When the tour is for a group, apply additional checks:
  //   1. Singular "you" should be minimal (group needs plural address)
  //   2. At least some stops should have group-address language
  //   3. Academic register should be manageable for mixed expertise
  // ==========================================================================
  if (tour.isGroupMode) {
    const groupAddressPatterns = /\beveryone\b|\byou all\b|\bthe group\b|\ball of you\b|\bshow of hands\b|\beverybody\b/i;
    let groupAddressCount = 0;

    for (let i = 0; i < stops.length; i++) {
      const narration = stops[i].guideScriptPlainText || "";
      if (groupAddressPatterns.test(narration)) {
        groupAddressCount++;
      }
    }

    const groupRatio = groupAddressCount / Math.max(stops.length, 1);
    const groupPassed = groupRatio >= 0.3;
    if (!groupPassed) {
      warnings.push(
        `Only ${groupAddressCount}/${stops.length} stops use group address — group mode needs more plural language`,
      );
      score -= 5;
    }
    modeCheckLog.push(
      { mode: "group", check: "plural_address", passed: groupPassed, detail: `${groupAddressCount}/${stops.length} stops (${Math.round(groupRatio * 100)}%)` },
    );
  }

  // ==========================================================================
  // FIELD TRIP MODE QUALITY CHECK
  // School groups need:
  //   1. Attention signals present (≥50% of stops)
  //   2. Learning recaps present (≥70% of stops)
  //   3. Running learning summaries present (at least 1 for 6+ stop tours)
  //   4. Group/plural address language
  //   5. Student engagement hooks (at least 2)
  //   6. No overly academic language
  // ==========================================================================
  if (tour.isFieldTripMode) {
    const attentionPatterns = /\b(eyes up|phones down|ears open|gather in|everyone here|give me your|listen up|three seconds|attention)\b/i;
    const recapPatterns = /\b(key thing|quick summary|one thing to remember|teacher asks|bottom line|what you just learned|to sum that up|so far.*covered|scoreboard of ideas|been paying attention)\b/i;
    const engagementPatterns = /\b(raise your hand|quick game|first person|challenge|pop quiz|bet.*no one|shout it out|bragging rights)\b/i;

    let attentionCount = 0;
    let recapCount = 0;
    let engagementCount = 0;
    let summaryCount = 0;

    for (let i = 0; i < stops.length; i++) {
      const narration = stops[i].guideScriptPlainText || "";
      if (attentionPatterns.test(narration)) attentionCount++;
      if (recapPatterns.test(narration)) recapCount++;
      if (engagementPatterns.test(narration)) engagementCount++;
      if (/\b(so far.*covered|what we've covered|scoreboard|been paying attention|here's what we've)\b/i.test(narration)) summaryCount++;
    }

    // At least 50% of stops need attention signals
    const attentionRatio = attentionCount / Math.max(stops.length, 1);
    if (attentionRatio < 0.5) {
      warnings.push(
        `Only ${attentionCount}/${stops.length} stops have attention signals — field trips need classroom-management cues`,
      );
      score -= 5;
    }

    // At least 70% of stops need learning recaps
    const recapRatio = recapCount / Math.max(stops.length, 1);
    if (stops.length > 2 && recapRatio < 0.7) {
      warnings.push(
        `[FIELD_TRIP_MISSING_RECAP] Only ${recapCount}/${stops.length} stops have learning recaps (need ≥ 70%)`,
      );
      score -= 5;
    }

    // At least 2 engagement hooks
    if (engagementCount < 2) {
      warnings.push(
        `Only ${engagementCount} engagement hooks — field trips need at least 2 interactive prompts for students`,
      );
      score -= 5;
    }

    // Group address check (same as group mode)
    const groupAddressPatterns = /\beveryone\b|\byou all\b|\ball of you\b|\bgather\b|\beverybody\b|\bthe group\b/i;
    let ftGroupAddressCount = 0;
    for (const stop of stops) {
      if (groupAddressPatterns.test(stop.guideScriptPlainText || "")) ftGroupAddressCount++;
    }
    if (ftGroupAddressCount / Math.max(stops.length, 1) < 0.3) {
      warnings.push(
        `Field trip mode needs more plural address — only ${ftGroupAddressCount}/${stops.length} stops use group language`,
      );
      score -= 5;
    }

    // Running summary check for longer tours
    const summaryPassed = !(stops.length >= 6 && summaryCount < 1);
    if (!summaryPassed) {
      warnings.push(
        `No running learning summary found — field trips with ${stops.length} stops need periodic cumulative recaps`,
      );
      score -= 5;
    }
    modeCheckLog.push(
      { mode: "field_trip", check: "attention_signals", passed: attentionRatio >= 0.5, detail: `${attentionCount}/${stops.length} stops (${Math.round(attentionRatio * 100)}%)` },
      { mode: "field_trip", check: "learning_recaps", passed: !(stops.length > 2 && recapRatio < 0.7), detail: `${recapCount}/${stops.length} stops (${Math.round(recapRatio * 100)}%)` },
      { mode: "field_trip", check: "engagement_hooks", passed: engagementCount >= 2, detail: `${engagementCount} hooks` },
      { mode: "field_trip", check: "group_address", passed: ftGroupAddressCount / Math.max(stops.length, 1) >= 0.3, detail: `${ftGroupAddressCount}/${stops.length} stops` },
      { mode: "field_trip", check: "running_summary", passed: summaryPassed, detail: `${summaryCount} summaries` },
    );
  }

  // ==========================================================================
  // VISUALLY IMPAIRED MODE QUALITY CHECK
  //
  // Strict requirements:
  //   1. NO sight-dependent language in narration
  //   2. Sensory descriptions must be present (tactile, scale, spatial)
  //   3. Walking directions must not reference visual landmarks
  // ==========================================================================
  if (tour.isVIMode) {
    // Check for forbidden sight-dependent phrases in narration
    const sightPatterns = /\b(look at|see how|you can see|notice how|step back and look|your eyes|squint|at first glance|catches your eye|feast for the eyes|run your eyes|watch how|what do you see)\b/i;
    let sightViolations = 0;
    const sightViolationStops: string[] = [];

    for (let i = 0; i < stops.length; i++) {
      const narration = stops[i].guideScriptPlainText || "";
      const arrival = stops[i].arrivalSpoken || "";
      const transition = stops[i].transitionSpoken || "";
      const combined = `${narration} ${arrival} ${transition}`;

      if (sightPatterns.test(combined)) {
        sightViolations++;
        sightViolationStops.push(stops[i].objectTitle || `Stop ${i + 1}`);
      }
    }

    if (sightViolations > 0) {
      warnings.push(
        `[VI_MODE_SIGHT_LANGUAGE] ${sightViolations} stop(s) contain sight-dependent language in VI mode: ${sightViolationStops.join(", ")}`,
      );
      score -= sightViolations * 5;
    }

    // Check for sensory descriptions — at least 40% of stops should have
    // tactile/material/scale language
    const sensoryPatterns = /\b(texture|surface|feel|weight|dense|smooth|rough|warm|cold|cool|heavy|touch|thick|thin|hands|fingertips|grain|ridge|carved|polished|tall as|wide as|arm span|shoulder|waist|chest height)\b/i;
    let sensoryCount = 0;

    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      if (sensoryPatterns.test(narration)) {
        sensoryCount++;
      }
    }

    const sensoryRatio = sensoryCount / Math.max(stops.length, 1);
    if (sensoryRatio < 0.4) {
      warnings.push(
        `[VI_MODE_NO_SENSORY_DESCRIPTION] Only ${sensoryCount}/${stops.length} stops have sensory descriptions — VI mode needs tactile/spatial language in at least 40% of stops`,
      );
      score -= 5;
    }
    modeCheckLog.push(
      { mode: "vi", check: "no_sight_language", passed: sightViolations === 0, detail: `${sightViolations} violations` },
      { mode: "vi", check: "sensory_descriptions", passed: sensoryRatio >= 0.4, detail: `${sensoryCount}/${stops.length} stops (${Math.round(sensoryRatio * 100)}%)` },
    );
  }

  // ==========================================================================
  // ANALYTICAL MODE QUALITY CHECK
  //
  // Strict requirements:
  //   1. No emotional fluff (feel/imagine/magic/soul/haunts)
  //   2. Evidence-backed claims (interpretive claims need source context)
  //   3. Structural connectors present (because/therefore/evidence shows)
  // ==========================================================================
  if (tour.isAnalyticalMode) {
    // Check for emotional fluff patterns that should have been stripped
    const fluffPatterns = /\b(feel the|imagine being|magic|magical|soul|haunts?|terrified|beautiful|stunning|breathtaking|timeless|eternal|you can almost feel|poured (?:his|her|their) heart)\b/i;
    let fluffViolations = 0;
    const fluffStops: string[] = [];

    for (let i = 0; i < stops.length; i++) {
      const narration = stops[i].guideScriptPlainText || "";
      if (fluffPatterns.test(narration)) {
        fluffViolations++;
        fluffStops.push(stops[i].objectTitle || `Stop ${i + 1}`);
      }
    }

    if (fluffViolations > 1) {
      warnings.push(
        `[ANALYTICAL_MODE_EMOTIONAL_FLUFF] ${fluffViolations} stop(s) contain emotional fluff in analytical mode: ${fluffStops.join(", ")}`,
      );
      score -= fluffViolations * 3;
    }

    // Check for evidence-grounded language (at least 30% of stops should have it)
    const evidencePatterns = /\b(based on|according to|records? (?:show|indicate|confirm)|analysis|documented|attributed|provenance|catalog|technical examination|conservation report)\b/i;
    let evidenceCount = 0;

    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      if (evidencePatterns.test(narration)) {
        evidenceCount++;
      }
    }

    const evidenceRatio = evidenceCount / Math.max(stops.length, 1);
    if (evidenceRatio < 0.3) {
      warnings.push(
        `Only ${evidenceCount}/${stops.length} stops have evidence-grounded language — analytical mode needs cited evidence in at least 30% of stops`,
      );
      score -= 10;
    }
    modeCheckLog.push(
      { mode: "analytical", check: "no_emotional_fluff", passed: fluffViolations <= 1, detail: `${fluffViolations} fluff stops` },
      { mode: "analytical", check: "evidence_grounding", passed: evidenceRatio >= 0.3, detail: `${evidenceCount}/${stops.length} stops (${Math.round(evidenceRatio * 100)}%)` },
    );
  }

  // ==========================================================================
  // DECOLONIAL MODE — Colonial framing, pan-ethnic generalization, hierarchy
  // Strict requirements:
  //   1. No colonial-era terminology used as neutral descriptors
  //   2. No pan-ethnic generalizations ("African art", "Asian art")
  //   3. Provenance consciousness present in narration
  // ==========================================================================
  if (tour.isDecolonialMode) {
    const colonialTermPatterns = /\b(tribal|primitive|exotic|fetish|idol|totem|savage|barbaric|non-Western|masterpiece|high art|low art|fine art|decorative art|Old Master|New World|dark continent|civilized world)\b/i;
    let colonialViolations = 0;
    const colonialStops: string[] = [];

    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      if (colonialTermPatterns.test(narration)) {
        colonialViolations++;
        colonialStops.push(stop.objectTitle || `Stop ${stops.indexOf(stop)}`);
      }
    }

    if (colonialViolations > 0) {
      warnings.push(
        `[DECOLONIAL_MODE_COLONIAL_TERMS] ${colonialViolations} stop(s) contain colonial-era terminology: ${colonialStops.join(", ")}`,
      );
      score -= colonialViolations * 5;
    }

    // Check for pan-ethnic generalizations
    const panEthnicPatterns = /\b(African art|Asian art|Indigenous art|Native American art|Middle Eastern art|Oceanic art|Eastern art)\b/i;
    let panEthnicViolations = 0;
    const panEthnicStops: string[] = [];

    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      if (panEthnicPatterns.test(narration)) {
        panEthnicViolations++;
        panEthnicStops.push(stop.objectTitle || `Stop ${stops.indexOf(stop)}`);
      }
    }

    if (panEthnicViolations > 0) {
      warnings.push(
        `[DECOLONIAL_MODE_PAN_ETHNIC_GENERALIZATION] ${panEthnicViolations} stop(s) use pan-ethnic generalizations instead of naming specific cultures: ${panEthnicStops.join(", ")}`,
      );
      score -= panEthnicViolations * 3;
    }

    // Check for provenance-aware language (at least 25% of stops should reference provenance)
    const provenancePatterns = /\b(how .{0,20}got here|came? into .{0,15}possession|removed from|taken from|acquired|provenance|repatriat|ownership|power dynamics?|whose (?:story|voice|history)|cultural heritage|source community|colonial period|colonial era|who decided)\b/i;
    let provenanceCount = 0;
    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      if (provenancePatterns.test(narration)) {
        provenanceCount++;
      }
    }
    const provenanceRatio = provenanceCount / Math.max(stops.length, 1);
    if (provenanceRatio < 0.25) {
      warnings.push(
        `Only ${provenanceCount}/${stops.length} stops have provenance-aware language — decolonial mode needs it in at least 25% of stops`,
      );
      score -= 10;
    }
    modeCheckLog.push(
      { mode: "decolonial", check: "no_colonial_terms", passed: colonialViolations === 0, detail: `${colonialViolations} violations` },
      { mode: "decolonial", check: "no_pan_ethnic", passed: panEthnicViolations === 0, detail: `${panEthnicViolations} violations` },
      { mode: "decolonial", check: "provenance_awareness", passed: provenanceRatio >= 0.25, detail: `${provenanceCount}/${stops.length} stops (${Math.round(provenanceRatio * 100)}%)` },
    );
  }

  // ==========================================================================
  // SPEED MODE — Word count caps and stop count limits
  // Strict requirements:
  //   1. No stop narration exceeds 80 words
  //   2. No more than 6 stops total
  //   3. No preamble/reflection bloat
  // ==========================================================================
  if (tour.isSpeedMode) {
    const SPEED_MAX_WORDS_PER_STOP = adjustThresholdForLanguage(80, lang);
    const SPEED_MAX_STOPS = 6;
    let overLengthStops = 0;
    const overLengthNames: string[] = [];

    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      const wc = countWords(narration, lang);
      if (wc > SPEED_MAX_WORDS_PER_STOP) {
        overLengthStops++;
        overLengthNames.push(`${stop.objectTitle || "?"} (${wc}w)`);
      }
    }

    if (overLengthStops > 1) {
      warnings.push(
        `[SPEED_MODE_STOP_TOO_LONG] ${overLengthStops} stop(s) exceed ${SPEED_MAX_WORDS_PER_STOP} words in speed mode: ${overLengthNames.join(", ")}`,
      );
      score -= overLengthStops * 3;
    }

    const tooManyStops = stops.length > SPEED_MAX_STOPS;
    if (tooManyStops) {
      warnings.push(
        `[SPEED_MODE_TOO_MANY_STOPS] Speed tour has ${stops.length} stops (max ${SPEED_MAX_STOPS})`,
      );
      score -= 5;
    }
    modeCheckLog.push(
      { mode: "speed", check: "word_count_cap", passed: overLengthStops <= 1, detail: `${overLengthStops} over-length stops (max ${SPEED_MAX_WORDS_PER_STOP}w)` },
      { mode: "speed", check: "stop_count_cap", passed: !tooManyStops, detail: `${stops.length} stops (max ${SPEED_MAX_STOPS})` },
    );
  }

  // ==========================================================================
  // RELAXED MODE — Language complexity and recap requirements
  // Strict requirements:
  //   1. No stop narration has FK grade > 8 (ideally ≤ 6)
  //   2. Complex art terms should be simplified or defined
  //   3. Recaps should be present
  // ==========================================================================
  if (tour.isRelaxedMode) {
    const RELAXED_FK_HARD_CAP = 8;
    const complexTermPatterns = [
      /\bjuxtaposition\b/i, /\bchiaroscuro\b/i, /\bimpasto\b/i,
      /\bsfumato\b/i, /\btrompe l'oeil\b/i, /\biconography\b/i,
      /\bpost-?modernism\b/i, /\bavant-garde\b/i, /\boeuvre\b/i,
      /\btenebrism\b/i, /\bperipatetic\b/i,
      // Extended list — added for slow-pace visitor clarity audit
      /\bforeshortening\b/i, /\bpentimento\b/i, /\bencaustic\b/i,
      /\bgesso\b/i, /\bgouache\b/i, /\blithograph\b/i,
      /\bvernacular\b/i, /\bcorpus\b/i, /\baesthetic\b/i,
      /\bfigurative\b/i, /\bephemeral\b/i, /\btranslucent\b/i,
      /\bopaque\b/i, /\bpatina\b/i, /\btempera\b/i,
    ];

    let complexStops = 0;
    const complexStopNames: string[] = [];

    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";

      // Check for surviving complex terms
      for (const pat of complexTermPatterns) {
        if (pat.test(narration)) {
          complexStops++;
          complexStopNames.push(
            `${stop.objectTitle || "?"} (${pat.source.replace(/\\b/g, "")})`,
          );
          break;
        }
      }
    }

    if (complexStops > 0) {
      warnings.push(
        `[RELAXED_MODE_COMPLEX_LANGUAGE] ${complexStops} stop(s) contain complex art terms in relaxed mode: ${complexStopNames.join(", ")}`,
      );
      score -= complexStops * 3;
    }

    // Check that at least 80% of stops contain a recap phrase
    // Raised from 40% — slow-walking visitors need frequent reinforcement
    const recapPatterns = [/so,?\s*to sum up/i, /in other words/i, /the main thing/i, /what I really wanted/i, /just to make sure/i, /the key thing/i, /the simple version/i, /let me.*go over/i, /put simply/i, /basically/i, /another way to think/i, /what that really means/i, /so really/i];
    let stopsWithRecap = 0;
    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      if (recapPatterns.some(p => p.test(narration))) stopsWithRecap++;
    }
    if (stops.length > 2 && stopsWithRecap < Math.ceil(stops.length * 0.7)) {
      warnings.push(
        `[RELAXED_MODE_MISSING_RECAP] Only ${stopsWithRecap}/${stops.length} stops have recap phrases (need ≥ 70%)`,
      );
      score -= 5;
    }

    // Check for mid-narration check-ins — visitor needs reassurance INSIDE stops
    const checkInPatterns = [/are you with me/i, /does that make sense/i, /want me to say that again/i, /all clear\?/i, /still with me\?/i, /take a breath/i];
    let stopsWithMidCheckIn = 0;
    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      if (checkInPatterns.some(p => p.test(narration))) stopsWithMidCheckIn++;
    }
    if (stops.length > 3 && stopsWithMidCheckIn < Math.ceil(stops.length * 0.4)) {
      warnings.push(`Only ${stopsWithMidCheckIn}/${stops.length} stops have mid-narration check-ins. Slow-pace visitors need frequent reassurance.`);
      score -= 5;
    }

    const longSentenceThreshold = adjustThresholdForLanguage(15, lang);
    let longSentenceStops = 0;
    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      const sentences = narration.split(/[.!?]\s+/);
      for (const s of sentences) {
        if (countWords(s, lang) > longSentenceThreshold) {
          longSentenceStops++;
          break;
        }
      }
    }
    if (longSentenceStops > 1) {
      warnings.push(`${longSentenceStops} stop(s) still have sentences over 15 words in relaxed mode.`);
      score -= longSentenceStops * 3;
    }

    // Check for cross-stop repetition bridges (≥ 40% of non-first stops)
    const crossStopBridgePatterns = [/remember what we said/i, /we just talked about/i, /you'll remember we looked/i, /recall what we said/i, /the last thing we saw/i, /coming from/i];
    let stopsWithBridge = 0;
    for (let si = 1; si < stops.length; si++) {
      const narration = stops[si].guideScriptPlainText || "";
      if (crossStopBridgePatterns.some(p => p.test(narration))) stopsWithBridge++;
    }
    const nonFirstStops = Math.max(1, stops.length - 1);
    if (stops.length > 3 && stopsWithBridge < Math.ceil(nonFirstStops * 0.3)) {
      warnings.push(`Only ${stopsWithBridge}/${nonFirstStops} non-first stops have cross-stop repetition bridges (need ≥ 30%).`);
      score -= 5;
    }

    // Check for breathing pauses (PAUSE markers or <break> tags)
    const pausePatterns = [/\[PAUSE:/i, /<break\s+time=/i];
    let stopsWithPauses = 0;
    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      const ssml = stop.guideScriptSSML || "";
      if (pausePatterns.some(p => p.test(narration) || p.test(ssml))) stopsWithPauses++;
    }
    if (stops.length > 2 && stopsWithPauses < Math.ceil(stops.length * 0.5)) {
      warnings.push(`Only ${stopsWithPauses}/${stops.length} stops have breathing pauses in relaxed mode.`);
      score -= 5;
    }
    modeCheckLog.push(
      { mode: "relaxed", check: "no_complex_terms", passed: complexStops === 0, detail: `${complexStops} stops with complex terms` },
      { mode: "relaxed", check: "recap_phrases", passed: !(stops.length > 2 && stopsWithRecap < Math.ceil(stops.length * 0.7)), detail: `${stopsWithRecap}/${stops.length} stops` },
      { mode: "relaxed", check: "mid_checkins", passed: !(stops.length > 3 && stopsWithMidCheckIn < Math.ceil(stops.length * 0.4)), detail: `${stopsWithMidCheckIn}/${stops.length} stops` },
      { mode: "relaxed", check: "short_sentences", passed: longSentenceStops <= 1, detail: `${longSentenceStops} stops with long sentences` },
      { mode: "relaxed", check: "cross_stop_bridges", passed: !(stops.length > 3 && stopsWithBridge < Math.ceil(nonFirstStops * 0.3)), detail: `${stopsWithBridge}/${nonFirstStops} non-first stops` },
      { mode: "relaxed", check: "breathing_pauses", passed: !(stops.length > 2 && stopsWithPauses < Math.ceil(stops.length * 0.5)), detail: `${stopsWithPauses}/${stops.length} stops` },
    );
  }

  // ==========================================================================
  // BILINGUAL PARITY CHECKS
  // ==========================================================================
  // When the tour is in a non-English language, ensure the narration doesn't
  // contain English-only artifacts — phrases that weren't translated.
  if (tour.language && tour.language !== "en") {
    const lang = tour.language;
    const englishOnlyPatterns = [
      /\bLet me tell you\b/i,
      /\bHere's the thing\b/i,
      /\bI'm glad you asked\b/i,
      /\bNotice how\b/i,
      /\bThe main thing here is\b/i,
      /\bSo, to sum up\b/i,
      /\bAre you with me so far\b/i,
      /\bDoes that make sense\b/i,
      /\bNo rush at all\b/i,
      /\bTake your time\b/i,
      /\bLet's keep going\b/i,
      /\bWalk with me\b/i,
      /\bRemember what we said about\b/i,
      /\bSo far, we've looked at\b/i,
    ];

    let englishLeaks = 0;
    const leakStops: string[] = [];

    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      for (const pat of englishOnlyPatterns) {
        if (pat.test(narration)) {
          englishLeaks++;
          leakStops.push(stop.objectTitle || "?");
          break;
        }
      }
    }

    if (englishLeaks > 0) {
      warnings.push(`${englishLeaks} stop(s) contain English-only phrases in ${lang} tour: ${leakStops.join(", ")}. Likely untranslated content.`);
      score -= englishLeaks * 5;
    }

    // Check for conjunction mismatches: " and " in Spanish, " and " in Hebrew
    if (lang === "es") {
      let andLeaks = 0;
      for (const stop of stops) {
        const narration = stop.guideScriptPlainText || "";
        // " and " in a Spanish narration is almost certainly an untranslated English phrase
        if (/\band\b/i.test(narration) && !/\b(?:band|rand|sand|land|hand|wand)\b/i.test(narration)) {
          andLeaks++;
        }
      }
      if (andLeaks > 2) {
        warnings.push(`${andLeaks} stop(s) contain English "and" conjunction in Spanish tour. Should be "y".`);
        score -= 3;
      }
    }
  }

  // ==========================================================================
  // INTELLECTUAL MODE CHECKS
  // ==========================================================================
  // Strict requirements:
  //   1. No shallow "dead description" or ungrounded superlative patterns
  //   2. Spoken citations must appear (≥ 2 stops referencing authors/works)
  //   3. Cross-museum references must appear (≥ 1 stop)
  //   4. Concept stacking: back-references to earlier stops (≥ 2 occurrences)
  // ==========================================================================
  if (tour.isIntellectualMode) {
    // 1. Shallow insight check
    const shallowPatterns = [
      /\bThis is a (?:painting|sculpture|work|piece) (?:of|depicting|showing)\b/i,
      /\bone of the (?:greatest|most famous|most important) works\b/i,
      /\bchanged art forever\b/i,
    ];
    let shallowViolations = 0;
    const shallowStops: string[] = [];

    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      for (const pat of shallowPatterns) {
        if (pat.test(narration)) {
          shallowViolations++;
          shallowStops.push(stop.objectTitle || "?");
          break;
        }
      }
    }
    if (shallowViolations > 1) {
      warnings.push(
        `[INTELLECTUAL_MODE_SHALLOW_INSIGHT] ${shallowViolations} stop(s) contain shallow insights in intellectual mode: ${shallowStops.join(", ")}`,
      );
      score -= shallowViolations * 3;
    }

    // 2. Citation check — look for author names + work titles in narration
    const citationPatterns = [
      /\b(?:Berger|Gombrich|Benjamin|Sontag|Barthes|Nochlin|Said|Danto|Warburg|Elkins|Duncan|Baxandall|Wölfflin|Greenberg|Ingold|Kubler|Brandi|Merleau-Ponty|Jauss)\b/i,
      /\b(?:Ways of Seeing|Art and Illusion|The Work of Art|On Photography|Death of the Author|Orientalism|Civilizing Rituals|Shape of Time|Object Stares Back)\b/i,
    ];
    let stopsWithCitations = 0;
    for (const stop of stops) {
      const narration = (stop.guideScriptPlainText || "") + " " + (stop.deeperLayerPlainText || "");
      if (citationPatterns.some(p => p.test(narration))) stopsWithCitations++;
    }
    if (stopsWithCitations < 2) {
      warnings.push(
        `[INTELLECTUAL_MODE_NO_CITATIONS] Only ${stopsWithCitations} stop(s) contain spoken citations (need ≥ 2)`,
      );
      score -= 5;
    }

    // 3. Cross-museum reference check
    const crossRefPatterns = [
      /\b(?:Rijksmuseum|Louvre|Uffizi|Met|MoMA|Musée|Reina Sofía|National Gallery|Mauritshuis|British Museum|Orangerie|Art Institute|Palace Museum|Cloisters)\b/i,
      /\bin (?:Paris|London|New York|Amsterdam|Madrid|Florence|Beijing|Taipei|Tokyo|Philadelphia)\b.*\b(?:museum|gallery|collection)\b/i,
    ];
    let stopsWithCrossRefs = 0;
    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      if (crossRefPatterns.some(p => p.test(narration))) stopsWithCrossRefs++;
    }
    if (stopsWithCrossRefs < 1) {
      warnings.push(
        `[INTELLECTUAL_MODE_NO_CROSS_REFS] No stops contain cross-museum references (need ≥ 1)`,
      );
      score -= 5;
    }

    // 4. Concept stacking — back-references to earlier conceptual threads
    const conceptStackPatterns = [
      /\bRemember when we (?:talked|discussed|explored|looked)\b/i,
      /\b(?:connects to|connection to|thread (?:we|on)|concept we|idea we|earlier we|few stops? back)\b/i,
      /\bwe've been (?:building|tracking|following|tracing)\b/i,
    ];
    let stopsWithBackRefs = 0;
    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      if (conceptStackPatterns.some(p => p.test(narration))) stopsWithBackRefs++;
    }
    if (stops.length >= 5 && stopsWithBackRefs < 2) {
      warnings.push(
        `[INTELLECTUAL_MODE_NO_CONCEPT_STACKING] Only ${stopsWithBackRefs} stop(s) contain concept back-references (need ≥ 2)`,
      );
      score -= 5;
    }

    // 5. Concept progression check — back-references should appear in later stops
    //    (not in the first third of the tour)
    if (stops.length >= 6) {
      const firstThird = Math.ceil(stops.length / 3);
      let earlyBackRefs = 0;
      for (let si = 0; si < firstThird; si++) {
        const narration = stops[si]?.guideScriptPlainText || "";
        if (conceptStackPatterns.some(p => p.test(narration))) earlyBackRefs++;
      }
      // If most back-refs are in the first third, the concepts aren't building properly
      if (stopsWithBackRefs > 0 && earlyBackRefs >= stopsWithBackRefs * 0.6) {
        warnings.push(`Concept back-references are front-loaded (${earlyBackRefs}/${stopsWithBackRefs} in first third). Concepts should build across the tour, not cluster early.`);
        score -= 5;
      }
    }

    // 6. Weak comparison audit — warn if generic comparisons survive
    const weakCompPatterns = [
      /\bsimilar to (?:other )?works\b/i,
      /\btypical of (?:the |this )?period\b/i,
    ];
    let weakCompStops = 0;
    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      if (weakCompPatterns.some(p => p.test(narration))) weakCompStops++;
    }
    if (weakCompStops > 1) {
      warnings.push(`${weakCompStops} stop(s) contain weak/generic comparisons. Intellectual mode expects specific, multi-axis comparisons.`);
      score -= weakCompStops * 3;
    }
    modeCheckLog.push(
      { mode: "intellectual", check: "no_shallow_insight", passed: shallowViolations <= 1, detail: `${shallowViolations} shallow stops` },
      { mode: "intellectual", check: "spoken_citations", passed: stopsWithCitations >= 2, detail: `${stopsWithCitations} stops with citations` },
      { mode: "intellectual", check: "cross_museum_refs", passed: stopsWithCrossRefs >= 1, detail: `${stopsWithCrossRefs} stops with cross-refs` },
      { mode: "intellectual", check: "concept_stacking", passed: !(stops.length >= 5 && stopsWithBackRefs < 2), detail: `${stopsWithBackRefs} stops with back-refs` },
      { mode: "intellectual", check: "specific_comparisons", passed: weakCompStops <= 1, detail: `${weakCompStops} weak comparison stops` },
    );
  }

  // ══════════════════════════════════════════════════════════════════════
  // PASS / DEGRADE / REJECT DECISION
  // ══════════════════════════════════════════════════════════════════════
  //
  //   PASS:    No hard-reject codes AND score >= QUALITY_GATE_MIN_SCORE.
  //            Soft rejection reasons are informational warnings — they
  //            deduct score but never block a tour on their own.
  //
  //   DEGRADE: No hard-reject codes, score >= SOFT_FLOOR_SCORE but
  //            below QUALITY_GATE_MIN_SCORE. Served with labels.
  //
  //   REJECT:  Hard-reject code present, OR score < SOFT_FLOOR_SCORE
  //            (tour is too degraded to be useful even with labels).
  //
  // This split targets >95% first-pass success: only safety/grounding
  // impossibilities and extremely low scores cause rejection.
  // ══════════════════════════════════════════════════════════════════════

  const finalScore = Math.max(0, score);
  const passed = !hasCriticalFailure && finalScore >= QUALITY_GATE_MIN_SCORE;

  // canDegrade: tour can be served in degraded mode if no hard-reject
  // codes are present and the score hasn't fallen below the soft floor
  const canDegrade = !hasCriticalFailure && !passed && finalScore >= SOFT_FLOOR_SCORE;

  if (modeCheckLog.length > 0) {
    console.log(`[QualityGate] Mode-specific checks (lang=${lang}):`, JSON.stringify(modeCheckLog));
  }
  
  return {
    passed,
    score: finalScore,
    rejectionReasons: reasons,
    warnings,
    stats,
    canDegrade,
    hardRejectReasons,
    softRejectReasons,
    modeCheckLog,
  };
}

// =============================================================================
// QUALITY GATE WRAPPER
// =============================================================================

/**
 * Options for tour generation with quality gate
 */
export interface QualityGateOptions {
  /** Maximum full-restart regeneration attempts */
  maxAttempts?: number;
  /** Minimum acceptable quality score */
  minScore?: number;
  /** Whether to allow partial regeneration of failed stops */
  allowPartialRegeneration?: boolean;
  /**
   * Optional repair function for focused dimension repair.
   * When provided, the quality gate will attempt up to MAX_REPAIR_LOOPS
   * focused repairs before falling back to a full-tour restart.
   */
  repairFn?: RepairFn;
  /** Maximum focused repair loops per generation attempt (default: 2) */
  maxRepairLoops?: number;
}

const DEFAULT_OPTIONS: Required<Omit<QualityGateOptions, "repairFn">> & { repairFn?: RepairFn } = {
  maxAttempts: 3,
  minScore: QUALITY_GATE_MIN_SCORE,
  allowPartialRegeneration: true,
  repairFn: undefined,
  maxRepairLoops: 2,
};

/**
 * Result of quality-gated tour generation
 */
export interface QualityGatedTourResult {
  success: boolean;
  tour?: TourForValidation;
  quality: QualityGateResult;
  attempts: number;
  error?: TourGenerationFailedError;
  /**
   * When present, the tour was served in degraded mode.
   * The client MUST display degradation labels to the visitor.
   */
  degraded?: DegradedTourMeta;
  /**
   * When present, focused repair was attempted on at least one generation
   * attempt. Contains per-loop score deltas and dimension-level detail.
   */
  repairTrace?: RepairTrace;
}

/**
 * Tour generator function type
 */
export type TourGeneratorFn = () => Promise<TourForValidation>;

/**
 * Wrap tour generation with quality gate.
 * Automatically retries generation if quality check fails.
 *
 * NEVER-DEAD-END POLICY:
 *   - If all failures are soft (quality/aesthetic), the best attempt is
 *     returned as a degraded tour with explicit labels instead of failing.
 *   - Hard rejections (safety/grounding impossibilities) still produce a
 *     failure — these tours cannot be served at all.
 */
export async function withQualityGate(
  generateFn: TourGeneratorFn,
  options: QualityGateOptions = {}
): Promise<QualityGatedTourResult> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  
  let attempts = 0;
  let lastQuality: QualityGateResult | null = null;
  let allReasons: QualityRejectionReason[] = [];
  let bestRepairTrace: RepairTrace | undefined;

  // Track the best degradable tour across attempts
  let bestDegradableTour: TourForValidation | null = null;
  let bestDegradableQuality: QualityGateResult | null = null;
  
  while (attempts < opts.maxAttempts) {
    attempts++;
    
    try {
      let tour = await generateFn();
      let quality = validateTourQuality(tour);
      lastQuality = quality;
      
      if (quality.passed && quality.score >= opts.minScore) {
        console.log(`[QualityGate] Tour passed on attempt ${attempts} with score ${quality.score}`);
        return {
          success: true,
          tour,
          quality,
          attempts,
          repairTrace: bestRepairTrace,
        };
      }
      
      console.warn(`[QualityGate] Tour rejected on attempt ${attempts}:`, {
        score: quality.score,
        canDegrade: quality.canDegrade,
        hardRejects: quality.hardRejectReasons.map(r => r.code),
        softRejects: quality.softRejectReasons.map(r => r.code),
      });

      // ── FOCUSED REPAIR ────────────────────────────────────────────────
      // If a repairFn is provided and the tour has no hard-reject codes,
      // attempt focused repair on the failed dimensions before falling
      // back to a full-tour restart.
      // ──────────────────────────────────────────────────────────────────
      if (opts.repairFn && quality.hardRejectReasons.length === 0 && quality.softRejectReasons.length > 0) {
        console.log(`[QualityGate] Attempting focused repair on attempt ${attempts}...`);

        const repairResult = await runRepairLoops(
          tour,
          quality,
          opts.repairFn,
          opts.maxRepairLoops ?? MAX_REPAIR_LOOPS,
        );

        tour = repairResult.tour;
        quality = repairResult.quality;
        lastQuality = quality;
        bestRepairTrace = repairResult.trace;

        if (quality.passed && quality.score >= opts.minScore) {
          console.log(
            `[QualityGate] Tour PASSED after focused repair on attempt ${attempts} ` +
            `(score ${repairResult.trace.repairedFromScore} → ${quality.score})`,
          );
          return {
            success: true,
            tour,
            quality,
            attempts,
            repairTrace: repairResult.trace,
          };
        }

        console.log(
          `[QualityGate] Focused repair improved score ${repairResult.trace.repairedFromScore} → ${quality.score} ` +
          `but tour still ${quality.passed ? "has low score" : "fails"}`,
        );
      }

      // Track best degradable candidate (highest score among soft-only failures)
      if (quality.canDegrade) {
        if (!bestDegradableQuality || quality.score > bestDegradableQuality.score) {
          bestDegradableTour = tour;
          bestDegradableQuality = quality;
        }
      }
      
      allReasons = [...allReasons, ...quality.rejectionReasons];
      
      if (attempts < opts.maxAttempts) {
        console.log(`[QualityGate] Retrying full generation (attempt ${attempts + 1}/${opts.maxAttempts})...`);
      }
      
    } catch (error) {
      console.error(`[QualityGate] Generation error on attempt ${attempts}:`, error);
      if (attempts >= opts.maxAttempts) {
        throw error;
      }
    }
  }
  
  // All attempts exhausted — can we serve a degraded tour?
  if (bestDegradableTour && bestDegradableQuality) {
    const degraded = buildDegradedTourMeta(bestDegradableQuality);
    console.warn(
      `[QualityGate] Serving degraded tour (score ${bestDegradableQuality.score}/100, ` +
      `${degraded.waivedIssues.length} waived issues) instead of 422`,
    );
    return {
      success: true,
      tour: bestDegradableTour,
      quality: bestDegradableQuality,
      attempts,
      degraded,
      repairTrace: bestRepairTrace,
    };
  }

  // Hard rejection — no degradable candidate found
  const finalReasons = deduplicateReasons(allReasons);
  const error = new TourGenerationFailedError(finalReasons, attempts);
  
  console.error(`[QualityGate] Tour generation failed after ${attempts} attempts (hard reject)`, {
    reasons: finalReasons.map(r => r.message),
  });
  
  return {
    success: false,
    quality: lastQuality!,
    attempts,
    error,
    repairTrace: bestRepairTrace,
  };
}

/**
 * Remove duplicate rejection reasons
 */
function deduplicateReasons(reasons: QualityRejectionReason[]): QualityRejectionReason[] {
  const seen = new Set<string>();
  const unique: QualityRejectionReason[] = [];
  
  for (const reason of reasons) {
    const key = `${reason.code}:${reason.details?.stopIndex ?? ""}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(reason);
    }
  }
  
  return unique;
}

// =============================================================================
// HELPER FOR API RESPONSE
// =============================================================================

/**
 * Format quality gate failure for API response
 * Returns a structure compatible with TourGenerationErrorDetails
 */
export function formatQualityGateError(result: QualityGatedTourResult): {
  errorCode: "GENERATION_FAILED";
  message: string;
  details: {
    attempts: number;
    score: number;
    reasons: string[];
    stats: TourQualityStats;
    suggestions: string[];
    stopsFound: number;
    stopsRequired: number;
  };
} {
  const suggestions: string[] = [];
  
  // Generate helpful suggestions based on failure reasons
  const codes = new Set(result.quality.rejectionReasons.map(r => r.code));
  
  if (codes.has("INSUFFICIENT_STOPS")) {
    suggestions.push("Try a museum with more documented artworks");
    suggestions.push("Consider the Art Institute of Chicago or Metropolitan Museum of Art");
  }
  
  if (codes.has("NO_CONFLICTS")) {
    suggestions.push("The museum may need richer historical context");
  }
  
  if (codes.has("NO_HUMAN_STORIES")) {
    suggestions.push("Museums with well-documented artist biographies work better");
  }
  
  if (codes.has("SCRIPT_TOO_SHORT")) {
    suggestions.push("Try a longer tour duration for more detailed narration");
  }
  
  return {
    errorCode: "GENERATION_FAILED",
    message: "Unable to generate a quality tour. " + 
             (result.quality.rejectionReasons[0]?.message || "Please try a different museum."),
    details: {
      attempts: result.attempts,
      score: result.quality.score,
      reasons: result.quality.rejectionReasons.map(r => r.message),
      stats: result.quality.stats,
      suggestions,
      stopsFound: result.quality.stats.stopCount,
      stopsRequired: MIN_STOPS,
    },
  };
}

// =============================================================================
// FOCUSED REPAIR SYSTEM
// =============================================================================
//
// Instead of regenerating the entire tour when quality fails, the repair
// system identifies which DIMENSIONS failed and asks the caller to fix
// only those specific fields. This is cheaper, faster, and preserves the
// parts of the tour that already passed.
//
// Flow:
//   1. validateTourQuality() → identifies soft rejection codes
//   2. mapFailuresToRepairDimensions() → groups codes into repair dimensions
//   3. Caller-provided RepairFn fixes each dimension on the tour object
//   4. Re-validate → compare score delta
//   5. Repeat up to MAX_REPAIR_LOOPS (2) or until passed/no improvement
// =============================================================================

/**
 * A repair dimension groups related rejection codes that can be fixed
 * by regenerating a specific part of the tour.
 */
export type RepairDimension =
  | "hook"         // Opening hook + per-stop hooks
  | "context"      // Per-stop context depth
  | "conflict"     // Conflict/tension injection
  | "closing"      // Ending reflection + structured closing
  | "silence"      // Intentional silence moment
  | "script"       // Stop script length/quality (generic content, artwork specificity)
  | "emotion"      // Emotional range across stops
  | "pacing"       // First-stop length, back-references
  | "stories"      // Human stories in narration
  | "mode"         // Mode-specific issues (date/group/VI/analytical/etc.)
  | "provenance";  // Low-provenance observation-first rewrite

/**
 * Maps rejection codes → the repair dimension that can fix them.
 * Hard-reject codes are excluded (they can't be repaired — the tour
 * must be regenerated from scratch or abandoned).
 */
const CODE_TO_DIMENSION: Record<string, RepairDimension> = {
  NO_HOOK: "hook",
  NO_CONTEXT: "context",
  NO_CONFLICTS: "conflict",
  NO_SILENCE_MOMENT: "silence",
  MISSING_ENDING: "closing",
  CLOSING_MISSING_REFLECTION: "closing",
  CLOSING_MISSING_PRESENT_DAY: "closing",
  CLOSING_MISSING_THANK_YOU: "closing",
  CLOSING_FORBIDDEN_PATTERN: "closing",
  CLOSING_NO_BACK_REFERENCE: "closing",
  SCRIPT_TOO_SHORT: "script",
  GENERIC_CONTENT: "script",
  NARRATION_NOT_ARTWORK_SPECIFIC: "script",
  FLAT_EMOTIONAL_RANGE: "emotion",
  PACING_FIRST_STOP_TOO_LONG: "pacing",
  NO_HUMAN_STORIES: "stories",
  LOW_PROVENANCE_NEEDS_OBSERVATION: "provenance",
  FIRST_TIMER_JARGON_PRESENT: "mode",
  FIRST_TIMER_SENTENCES_TOO_LONG: "mode",
  DATE_MODE_TOO_VERBOSE: "mode",
  DATE_MODE_ACADEMIC_TONE: "mode",
  DATE_MODE_NO_COUPLE_ADDRESS: "mode",
  GROUP_MODE_NO_PLURAL_ADDRESS: "mode",
  VI_MODE_SIGHT_LANGUAGE: "mode",
  VI_MODE_NO_SENSORY_DESCRIPTION: "mode",
  ANALYTICAL_MODE_EMOTIONAL_FLUFF: "mode",
  ANALYTICAL_MODE_UNGROUNDED_CLAIMS: "mode",
  DECOLONIAL_MODE_COLONIAL_TERMS: "mode",
  DECOLONIAL_MODE_PAN_ETHNIC_GENERALIZATION: "mode",
  SPEED_MODE_STOP_TOO_LONG: "mode",
  SPEED_MODE_TOO_MANY_STOPS: "mode",
  RELAXED_MODE_COMPLEX_LANGUAGE: "mode",
  RELAXED_MODE_MISSING_RECAP: "mode",
  INTELLECTUAL_MODE_SHALLOW_INSIGHT: "mode",
  INTELLECTUAL_MODE_NO_CITATIONS: "mode",
  INTELLECTUAL_MODE_NO_CROSS_REFS: "mode",
  INTELLECTUAL_MODE_NO_CONCEPT_STACKING: "mode",
};

/**
 * A repair request for a specific dimension, including the stop indices
 * that triggered the failure (if stop-level).
 */
export interface RepairRequest {
  dimension: RepairDimension;
  codes: QualityRejectionReason["code"][];
  affectedStopIndices: number[];
}

/**
 * Caller-provided function that repairs a single dimension of the tour.
 * Receives the tour object (mutated in place) and the repair request.
 * Returns true if the repair was attempted, false if skipped.
 */
export type RepairFn = (
  tour: TourForValidation,
  request: RepairRequest,
) => Promise<boolean> | boolean;

/**
 * One iteration of the repair loop — captures before/after for observability.
 */
export interface RepairLoopIteration {
  loop: number;
  dimensionsAttempted: RepairDimension[];
  dimensionsSkipped: RepairDimension[];
  scoreBefore: number;
  scoreAfter: number;
  scoreDelta: number;
  codesFixedCount: number;
  codesRemainingCount: number;
  codesRemaining: QualityRejectionReason["code"][];
  durationMs: number;
}

/**
 * Full trace of the repair process — included in QualityGatedTourResult
 * for observability.
 */
export interface RepairTrace {
  iterations: RepairLoopIteration[];
  totalRepairMs: number;
  repairedFromScore: number;
  repairedToScore: number;
  fullyRepaired: boolean;
}

/**
 * Analyze quality gate failures and group them into repair dimensions.
 * Only soft rejection codes are repairable — hard-reject codes are excluded.
 */
export function mapFailuresToRepairDimensions(
  quality: QualityGateResult,
): RepairRequest[] {
  const dimensionMap = new Map<RepairDimension, {
    codes: Set<QualityRejectionReason["code"]>;
    stopIndices: Set<number>;
  }>();

  for (const reason of quality.softRejectReasons) {
    const dim = CODE_TO_DIMENSION[reason.code];
    if (!dim) continue;

    if (!dimensionMap.has(dim)) {
      dimensionMap.set(dim, { codes: new Set(), stopIndices: new Set() });
    }
    const entry = dimensionMap.get(dim)!;
    entry.codes.add(reason.code);
    if (reason.details?.stopIndex !== undefined) {
      entry.stopIndices.add(reason.details.stopIndex);
    }
  }

  return Array.from(dimensionMap.entries()).map(([dimension, { codes, stopIndices }]) => ({
    dimension,
    codes: Array.from(codes),
    affectedStopIndices: Array.from(stopIndices).sort((a, b) => a - b),
  }));
}

/** Maximum focused repair iterations before giving up or falling back */
export const MAX_REPAIR_LOOPS = 2;

/**
 * Run focused repair loops on a tour that failed quality gate.
 *
 * Each loop:
 *   1. Identifies which dimensions failed
 *   2. Calls repairFn for each dimension
 *   3. Re-validates
 *   4. Records score delta
 *   5. Stops early if passed or no improvement
 *
 * Returns the (possibly improved) tour, updated quality result, and
 * a full repair trace for observability.
 */
export async function runRepairLoops(
  tour: TourForValidation,
  initialQuality: QualityGateResult,
  repairFn: RepairFn,
  maxLoops: number = MAX_REPAIR_LOOPS,
): Promise<{
  tour: TourForValidation;
  quality: QualityGateResult;
  trace: RepairTrace;
}> {
  const traceStart = Date.now();
  const iterations: RepairLoopIteration[] = [];
  let currentQuality = initialQuality;
  const currentTour = tour;

  for (let loop = 1; loop <= maxLoops; loop++) {
    const loopStart = Date.now();
    const scoreBefore = currentQuality.score;

    const repairRequests = mapFailuresToRepairDimensions(currentQuality);

    if (repairRequests.length === 0) {
      break;
    }

    const attempted: RepairDimension[] = [];
    const skipped: RepairDimension[] = [];

    for (const request of repairRequests) {
      try {
        const didRepair = await repairFn(currentTour, request);
        if (didRepair) {
          attempted.push(request.dimension);
        } else {
          skipped.push(request.dimension);
        }
      } catch (err) {
        console.warn(
          `[RepairLoop] Repair for dimension "${request.dimension}" threw:`,
          err,
        );
        skipped.push(request.dimension);
      }
    }

    if (attempted.length === 0) {
      iterations.push({
        loop,
        dimensionsAttempted: [],
        dimensionsSkipped: skipped,
        scoreBefore,
        scoreAfter: scoreBefore,
        scoreDelta: 0,
        codesFixedCount: 0,
        codesRemainingCount: currentQuality.softRejectReasons.length,
        codesRemaining: currentQuality.softRejectReasons.map(r => r.code),
        durationMs: Date.now() - loopStart,
      });
      break;
    }

    currentQuality = validateTourQuality(currentTour);
    const scoreAfter = currentQuality.score;
    const scoreDelta = scoreAfter - scoreBefore;

    const prevCodes = new Set(
      initialQuality.softRejectReasons.map(r => r.code),
    );
    const remainingCodes = currentQuality.softRejectReasons.map(r => r.code);
    const fixedCount = prevCodes.size - new Set(remainingCodes).size;

    iterations.push({
      loop,
      dimensionsAttempted: attempted,
      dimensionsSkipped: skipped,
      scoreBefore,
      scoreAfter,
      scoreDelta,
      codesFixedCount: Math.max(0, fixedCount),
      codesRemainingCount: remainingCodes.length,
      codesRemaining: remainingCodes,
      durationMs: Date.now() - loopStart,
    });

    console.log(`[RepairLoop] Loop ${loop}: score ${scoreBefore} → ${scoreAfter} (Δ${scoreDelta >= 0 ? "+" : ""}${scoreDelta}), ` +
      `fixed ${Math.max(0, fixedCount)} codes, ${remainingCodes.length} remaining, ` +
      `dimensions: [${attempted.join(", ")}]`);

    if (currentQuality.passed) {
      break;
    }

    if (scoreDelta <= 0 && loop > 1) {
      console.warn(`[RepairLoop] No score improvement on loop ${loop}, stopping repair`);
      break;
    }
  }

  return {
    tour: currentTour,
    quality: currentQuality,
    trace: {
      iterations,
      totalRepairMs: Date.now() - traceStart,
      repairedFromScore: initialQuality.score,
      repairedToScore: currentQuality.score,
      fullyRepaired: currentQuality.passed,
    },
  };
}

// =============================================================================
// EXPORTS
// =============================================================================

export {
  countWords,
  estimateDurationSec,
  containsHumanStory,
  hasGenericContent,
  calculateProvenanceScore,
};

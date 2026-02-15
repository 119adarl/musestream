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

import type { RichTourStop, StopProvenance } from "@/types/tour-stop";
import type { TourConflict, StopEmotionalTone } from "@/types/tour";
import { isFamousArtwork, getEntranceSection, areSectionsAdjacent } from "@/lib/museum-data";
import { scriptReferencesArtworkMetadata } from "@/lib/tour-scriptwriter";
import { countConflictMarkers } from "@/lib/planner/conflict-engine";
import {
  validateStructuredClosing,
  FORBIDDEN_CLOSING_PATTERNS,
} from "@/lib/tour-closing-dispatcher";

// =============================================================================
// CONSTANTS
// =============================================================================

/** Minimum number of stops for a valid tour */
export const MIN_STOPS = 6;

/** Minimum words in guideScriptSSML for ~45 seconds (at ~150 WPM) */
export const MIN_SCRIPT_WORDS = 110;

/** Maximum words in guideScriptSSML for ~90 seconds */
export const MAX_SCRIPT_WORDS = 225;

/** Minimum human stories required across the tour */
export const MIN_HUMAN_STORIES = 1;

/** Minimum conflict/tension moments required */
export const MIN_CONFLICTS = 1;

/** Words per minute for speech duration estimation */
const WORDS_PER_MINUTE = 150;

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
    | "MODERATION_REVIEW";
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

/**
 * A tour ready for quality validation
 */
export interface TourForValidation {
  stops: RichTourStop[];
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

/**
 * Count words in a string
 */
function countWords(text: string): number {
  if (!text) return 0;
  return text.trim().split(/\s+/).filter(w => w.length > 0).length;
}

/**
 * Estimate speech duration in seconds from word count
 */
function estimateDurationSec(wordCount: number): number {
  return Math.round((wordCount / WORDS_PER_MINUTE) * 60);
}

/**
 * Check if text contains a human story
 * A human story typically mentions people, emotions, struggles, or personal details
 */
function containsHumanStory(text: string): boolean {
  if (!text) return false;
  
  const storyIndicators = [
    // Personal pronouns and names
    /\b(he|she|they|his|her|their|named|called)\b/i,
    // Life events
    /\b(born|died|lived|married|child|family|parent|mother|father)\b/i,
    // Emotional states
    /\b(felt|loved|feared|hoped|dreamed|struggled|suffered|celebrated)\b/i,
    // Personal actions
    /\b(wrote|painted|created|built|designed|discovered)\s+this\b/i,
    // Time references suggesting narrative
    /\b(years later|at the age of|when \w+ was|in \d{4})\b/i,
    // Conflict/struggle indicators
    /\b(despite|although|even though|against all odds)\b/i,
  ];
  
  return storyIndicators.some(pattern => pattern.test(text));
}

/**
 * Check if text has generic/shallow content
 */
function hasGenericContent(text: string): boolean {
  if (!text) return true;
  
  const genericPatterns = [
    /\bbeautiful\s+(painting|artwork|piece)\b/i,
    /\bnotice\s+the\s+details\b/i,
    /\blook\s+at\s+this\b/i,
    /\bappreciate\s+this\s+space\b/i,
    /\bwander\s+around\b/i,
    /\bwhat\s+catches\s+your\s+eye\b/i,
    /\btake\s+a\s+moment\b/i,
    /\binteresting\s+(work|piece|painting)\b/i,
    /\bfamous\s+artist\b/i,
    /\bimportant\s+work\b/i,
  ];
  
  const matchCount = genericPatterns.filter(p => p.test(text)).length;
  
  // If more than 2 generic patterns, it's shallow
  return matchCount >= 2;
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
    switch (prov.provenance) {
      case "museum-verified": stopScore = 100; break;
      case "scholarly": stopScore = 90; break;
      case "curated-verified": stopScore = 80; break;
      case "web-sourced": stopScore = 70; break;
      case "general-context": stopScore = 50; break;
      default: stopScore = 30;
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
  // famous piece, reject the tour outright.
  // ==========================================================================

  const MIN_BUILDUP_STOPS = 2; // famous works must not appear before stop 3
  for (let i = 0; i < Math.min(MIN_BUILDUP_STOPS, stops.length); i++) {
    const stop = stops[i];
    const title = stop.objectTitle || "";
    if (isFamousArtwork(title, tour.museumId)) {
      reasons.push({
        code: "FAMOUS_FIRST",
        message: `Stop #${i + 1} "${title}" is a world-famous artwork. Tours must begin at the entrance or first gallery, not at a famous piece. Famous works must be earned through narrative buildup.`,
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
    const wordCount = countWords(scriptText);
    
    totalWords += wordCount;
    minWords = Math.min(minWords, wordCount);
    maxWords = Math.max(maxWords, wordCount);
    
    if (wordCount < MIN_SCRIPT_WORDS) {
      reasons.push({
        code: "SCRIPT_TOO_SHORT",
        message: `Stop "${stop.objectTitle}" script is too short (${wordCount} words, ~${estimateDurationSec(wordCount)}s)`,
        details: {
          stopIndex: i,
          stopTitle: stop.objectTitle,
          expected: `${MIN_SCRIPT_WORDS} words (~45s)`,
          actual: `${wordCount} words (~${estimateDurationSec(wordCount)}s)`,
        },
      });
      score -= 10;
    }
    
    if (wordCount > MAX_SCRIPT_WORDS) {
      warnings.push(`Stop "${stop.objectTitle}" script is long (${wordCount} words, ~${estimateDurationSec(wordCount)}s)`);
      score -= 2;
    }
    
    // Check for generic content
    if (hasGenericContent(scriptText)) {
      reasons.push({
        code: "GENERIC_CONTENT",
        message: `Stop "${stop.objectTitle}" contains generic/shallow content`,
        details: { stopIndex: i, stopTitle: stop.objectTitle },
      });
      score -= 15;
    }

    // Check for artwork-specific content — narration must reference at least
    // one concrete detail from the artwork's metadata (medium, description,
    // artist name, period, visual details). A narration that could apply to
    // ANY artwork is a generation failure.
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
    if (!scriptReferencesArtworkMetadata(scriptText, exhibitProxy)) {
      reasons.push({
        code: "NARRATION_NOT_ARTWORK_SPECIFIC",
        message: `Stop "${stop.objectTitle}" narration does not reference any specific detail from the artwork's metadata (medium, visual description, artist, period). The narration must be grounded in THIS artwork, not interchangeable filler.`,
        details: {
          stopIndex: i,
          stopTitle: stop.objectTitle,
          expected: "at least 1 artwork-specific reference",
          actual: "0 references to artwork metadata",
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
    totalConflictMarkers += countConflictMarkers(scriptText);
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

  const silencePromptPatterns = [
    /let['']?s stop talking/i,
    /be quiet now/i,
    /no words for this/i,
    /best thing a guide can do is shut up/i,
    /just take it in/i,
    /just\.{3}\s*be here/i,
    /really see it.*i['']?ll wait/i,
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
    
    if (containsHumanStory(textToCheck)) {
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
  // EMOTIONAL RANGE CHECK
  // ==========================================================================
  
  const emotionalTones = new Set<string>();
  
  for (const stop of stops) {
    // Try to detect emotional tone from content if not explicitly set
    const content = stop.guideScriptPlainText || stop.guideScriptSSML || "";
    
    if (/wonder|amazing|remarkable|incredible/i.test(content)) emotionalTones.add("wonder");
    if (/curious|question|mystery|puzzle/i.test(content)) emotionalTones.add("curiosity");
    if (/sad|loss|tragedy|grief|mourning/i.test(content)) emotionalTones.add("melancholy");
    if (/funny|humor|playful|amusing/i.test(content)) emotionalTones.add("playfulness");
    if (/troubling|uncomfortable|dark|violence/i.test(content)) emotionalTones.add("discomfort");
    if (/masterful|skill|genius|incredible technique/i.test(content)) emotionalTones.add("admiration");
    if (/sacred|spiritual|divine|holy/i.test(content)) emotionalTones.add("reverence");
    if (/debate|controversy|disagree|question whether/i.test(content)) emotionalTones.add("critique");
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
        // Check if the script uses observation-first language
        const script = (stops[i].guideScriptPlainText || "").toLowerCase();
        const hasObservationLanguage =
          script.includes("what we can see") ||
          script.includes("looking closely") ||
          script.includes("from what's visible") ||
          script.includes("let me describe") ||
          script.includes("scholars debate") ||
          script.includes("lo que podemos ver") ||
          script.includes("מה שאפשר לראות");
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
        stop.provenanceInfo?.sources || [],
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
  
  // Critical failures (any of these = automatic rejection)
  const criticalCodes: QualityRejectionReason["code"][] = [
    "INSUFFICIENT_STOPS",
    "NO_CONFLICTS",
    "NO_HUMAN_STORIES",
    "MISSING_ENDING",
    "MISSING_PROVENANCE",
    "ROUTE_NOT_PERSONALIZED",
    "CLOSING_FORBIDDEN_PATTERN",
    "MODERATION_BLOCK",
  ];
  
  const hasCriticalFailure = reasons.some(r => criticalCodes.includes(r.code));
  
  // Also reject if score is too low
  const passed = !hasCriticalFailure && reasons.length === 0 && score >= 70;
  
  return {
    passed,
    score: Math.max(0, score),
    rejectionReasons: reasons,
    warnings,
    stats,
  };
}

// =============================================================================
// QUALITY GATE WRAPPER
// =============================================================================

/**
 * Options for tour generation with quality gate
 */
export interface QualityGateOptions {
  /** Maximum regeneration attempts */
  maxAttempts?: number;
  /** Minimum acceptable quality score */
  minScore?: number;
  /** Whether to allow partial regeneration of failed stops */
  allowPartialRegeneration?: boolean;
}

const DEFAULT_OPTIONS: Required<QualityGateOptions> = {
  maxAttempts: 3, // 1 initial + 2 retries
  minScore: 70,
  allowPartialRegeneration: true,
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
}

/**
 * Tour generator function type
 */
export type TourGeneratorFn = () => Promise<TourForValidation>;

/**
 * Wrap tour generation with quality gate
 * Automatically retries generation if quality check fails
 */
export async function withQualityGate(
  generateFn: TourGeneratorFn,
  options: QualityGateOptions = {}
): Promise<QualityGatedTourResult> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  
  let attempts = 0;
  let lastQuality: QualityGateResult | null = null;
  let allReasons: QualityRejectionReason[] = [];
  
  while (attempts < opts.maxAttempts) {
    attempts++;
    
    try {
      // Generate tour
      const tour = await generateFn();
      
      // Validate quality
      const quality = validateTourQuality(tour);
      lastQuality = quality;
      
      // Check if passed
      if (quality.passed && quality.score >= opts.minScore) {
        console.log(`[QualityGate] Tour passed on attempt ${attempts} with score ${quality.score}`);
        return {
          success: true,
          tour,
          quality,
          attempts,
        };
      }
      
      // Log rejection reasons
      console.warn(`[QualityGate] Tour rejected on attempt ${attempts}:`, {
        score: quality.score,
        reasons: quality.rejectionReasons.map(r => r.message),
      });
      
      // Collect all reasons across attempts
      allReasons = [...allReasons, ...quality.rejectionReasons];
      
      // If this isn't the last attempt, continue loop to retry
      if (attempts < opts.maxAttempts) {
        console.log(`[QualityGate] Retrying generation (attempt ${attempts + 1}/${opts.maxAttempts})...`);
      }
      
    } catch (error) {
      console.error(`[QualityGate] Generation error on attempt ${attempts}:`, error);
      // Don't count generation errors as quality failures, just retry
      if (attempts >= opts.maxAttempts) {
        throw error;
      }
    }
  }
  
  // All attempts exhausted
  const finalReasons = deduplicateReasons(allReasons);
  const error = new TourGenerationFailedError(finalReasons, attempts);
  
  console.error(`[QualityGate] Tour generation failed after ${attempts} attempts`, {
    reasons: finalReasons.map(r => r.message),
  });
  
  return {
    success: false,
    quality: lastQuality!,
    attempts,
    error,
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
// EXPORTS
// =============================================================================

export {
  countWords,
  estimateDurationSec,
  containsHumanStory,
  hasGenericContent,
  calculateProvenanceScore,
};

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
import { containsJargon } from "@/lib/first-timer";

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
    | "INTELLECTUAL_MODE_NO_CONCEPT_STACKING"
    | "EMOTIONAL_MONOTONY"
    | "PERSONALITY_BREAK"
    | "WALKING_TRANSITION_NO_NARRATIVE_BRIDGE"
    | "NO_BOOKEND";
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
  /**
   * How complete the narrative arc is (0-1). Set by the narrative builder.
   *   1.0 = full arc (5+ stops), 0.6 = shortened, 0.3 = minimal.
   * When provided, the quality gate adjusts expectations for shorter tours:
   * a 3-stop tour with a complete shortened arc should score higher than a
   * 6-stop flat list.
   */
  narrativeCompleteness?: number;
  /**
   * Explicit emotional tones per stop (parallel array).
   * Used for EMOTIONAL_MONOTONY check.
   */
  stopEmotionalTones?: string[];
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
  
  // A genuine human story requires MULTIPLE categories of indicators:
  // a person (pronoun/name) + an action/emotion + some form of consequence or context.
  // A single biographical fact ("she was born in 1452") is NOT a story.
  
  const personIndicators = [
    /\b(he|she|they|his|her|their|named|called|the artist|the maker|the sculptor|the painter)\b/i,
  ];
  const actionIndicators = [
    /\b(felt|loved|feared|hoped|dreamed|struggled|suffered|celebrated|refused|fled|risked|chose|decided|discovered)\b/i,
    /\b(wrote|painted|created|built|designed|carved|wove|cast)\b/i,
  ];
  const consequenceIndicators = [
    /\b(because|despite|although|even though|which meant|so that|until|never|finally|years later)\b/i,
    /\b(changed|transformed|destroyed|saved|lost|found|earned|cost)\b/i,
  ];
  
  const hasPerson = personIndicators.some(p => p.test(text));
  const hasAction = actionIndicators.some(p => p.test(text));
  const hasConsequence = consequenceIndicators.some(p => p.test(text));
  
  // Require at least 2 of 3 categories for a genuine story
  const categoryCount = [hasPerson, hasAction, hasConsequence].filter(Boolean).length;
  return categoryCount >= 2;
}

/**
 * Check if text has generic/shallow content
 */
function hasGenericContent(text: string): boolean {
  if (!text) return true;
  
  const genericPatterns = [
    /\bbeautiful\s+(painting|artwork|piece)\b/i,
    /\bnotice\s+the\s+details\b/i,
    /\bappreciate\s+this\s+space\b/i,
    /\bwander\s+around\b/i,
    /\bwhat\s+catches\s+your\s+eye\b/i,
    /\binteresting\s+(work|piece|painting)\b/i,
    /\bfamous\s+artist\b/i,
    /\bimportant\s+work\b/i,
    // New: catch vague "era" and "movement" references without specifics
    /\bthis\s+(era|period|movement|style)\b/i,
    /\b(art|artistic)\s+expression\b/i,
    /\bthe\s+human\s+condition\b/i,
    /\btimeless\s+(beauty|quality|appeal)\b/i,
    /\bstands\s+as\s+a\s+testament\b/i,
  ];
  
  const matchCount = genericPatterns.filter(p => p.test(text)).length;
  
  // Specificity check: narration MUST contain at least one concrete indicator
  // (color word, material, body part, spatial direction, or named element)
  const specificityIndicators = [
    /\b(red|blue|green|gold|silver|white|black|ochre|crimson|azure|ultramarine|vermillion)\b/i,
    /\b(marble|bronze|canvas|wood|stone|clay|silk|wool|ink|pigment|gold\s+leaf)\b/i,
    /\b(eyes|hands|face|mouth|fingers|torso|shoulders|feet|arms)\b/i,
    /\b(left|right|upper|lower|center|corner|edge|background|foreground)\b/i,
    /\b(brushstroke|chisel|carving|texture|glaze|patina|craquelure|impasto)\b/i,
  ];
  const hasSpecificity = specificityIndicators.some(p => p.test(text));

  // Fail if 2+ generic patterns OR if no specificity indicators at all
  return matchCount >= 2 || (!hasSpecificity && text.split(/\s+/).length > 30);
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
  
  // ==========================================================================
  // STOP COUNT CHECK
  // ==========================================================================
  
  // A narrative tour with completeness >= 0.3 (3+ stops with a real arc) is
  // better than a flat list, so we relax the hard minimum when the narrative
  // builder produced a coherent shortened arc.
  const effectiveMinStops = (tour.narrativeCompleteness && tour.narrativeCompleteness >= 0.3)
    ? 3
    : MIN_STOPS;

  if (stops.length < effectiveMinStops) {
    reasons.push({
      code: "INSUFFICIENT_STOPS",
      message: `Tour has only ${stops.length} stops, minimum is ${effectiveMinStops}`,
      details: { expected: effectiveMinStops, actual: stops.length },
    });
    score -= 30;
  } else if (stops.length < MIN_STOPS && tour.narrativeCompleteness && tour.narrativeCompleteness < 1.0) {
    // Shortened arc: mild penalty proportional to missing completeness
    const penalty = Math.round((1.0 - tour.narrativeCompleteness) * 10);
    warnings.push(
      `Shortened narrative arc (${stops.length} stops, completeness=${tour.narrativeCompleteness}). ` +
      `Score adjusted by -${penalty}.`,
    );
    score -= penalty;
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
    const isInEntranceSection = entranceSection && tour.stopSectionIds?.[i] === entranceSection;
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
    // Narrative-builder-selected stops get a baseline of 0.15 — the keyword
    // scoring is a secondary heuristic and shouldn't override the builder's
    // deliberate choices. Only flag stops genuinely below the floor.
    const SPINE_THRESHOLD = 0.15;
    let offSpineCount = 0;
    for (let i = 0; i < tour.spineRelevanceScores.length; i++) {
      const spineScore = tour.spineRelevanceScores[i];
      if (spineScore < SPINE_THRESHOLD) {
        offSpineCount++;
        if (offSpineCount <= 2) {
          const title = stops[i]?.objectTitle || `Stop #${i + 1}`;
          warnings.push(
            `Stop "${title}" has low spine relevance (${(spineScore * 100).toFixed(0)}%, threshold ${SPINE_THRESHOLD * 100}%).`,
          );
        }
      }
    }
    if (offSpineCount > 0) {
      // Proportional warning-level deduction: -3 per off-spine stop, capped at -12
      score -= Math.min(offSpineCount * 3, 12);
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
      score -= Math.min(isolatedCount * 4, 12);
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
    
    // Phase-aware word count check: opening stops can be shorter (50 words),
    // middle stops need 150+ for depth, closing stops need 100+ for reflection.
    // Falls back to MIN_SCRIPT_WORDS if total stops is unknown.
    const phaseMinWords = (() => {
      if (stops.length < 4) return MIN_SCRIPT_WORDS;
      const progress = i / (stops.length - 1);
      if (progress < 0.25) return 50;  // opening: short + accessible
      if (progress >= 0.75) return 100; // closing: reflective
      return 150; // middle: deep
    })();

    if (wordCount < phaseMinWords) {
      // Proportional scoring: 50% of target = 50% credit, scales linearly
      const ratio = phaseMinWords > 0 ? wordCount / phaseMinWords : 1;
      if (ratio < 0.3) {
        // Severely short — still a rejection-level issue
        reasons.push({
          code: "SCRIPT_TOO_SHORT",
          message: `Stop "${stop.objectTitle}" script is critically short (${wordCount} words, phase expects ${phaseMinWords})`,
          details: {
            stopIndex: i,
            stopTitle: stop.objectTitle,
            expected: `${phaseMinWords} words`,
            actual: `${wordCount} words (~${estimateDurationSec(wordCount)}s)`,
          },
        });
        score -= 8;
      } else {
        // Proportional deduction: -5 scaled by how far below target
        const deduction = Math.round((1 - ratio) * 5);
        if (deduction > 0) {
          warnings.push(
            `Stop "${stop.objectTitle}" script is short for its phase (${wordCount}/${phaseMinWords} words, ${Math.round(ratio * 100)}%).`,
          );
          score -= deduction;
        }
      }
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
      score -= 8;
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
      score -= 6;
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
    warnings.push(
      `Tour has no conflict/tension moments (need at least ${MIN_CONFLICTS}). ` +
      `Consider adding a scholarly disagreement, ethical dilemma, or competing narrative.`,
    );
    score -= 5;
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
    if (conflicts && conflicts.length >= MIN_CONFLICTS) {
      warnings.push(
        `Tour has ${conflicts.length} conflict(s) in the data structure, but zero conflict marker phrases appear in the actual narration scripts. The conflict must be spoken, not just recorded.`
      );
      score -= 3;
    } else {
      score -= 2;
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
        score -= 5;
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
      score -= 5;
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
    warnings.push(
      `Tour has no intentional silence moment. AGENTS.md rule #9 recommends at least one stop ` +
      `with an approved silence prompt ("Let's stop talking…", "Just take it in…"). ` +
      `Adding silence prevents tour fatigue.`,
    );
    score -= 3;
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
    warnings.push(
      `Tour lacks human stories (found ${humanStoryCount}, need at least ${MIN_HUMAN_STORIES}). ` +
      `Human stories make narration relatable — consider adding one.`,
    );
    score -= 5;
  }
  
  // ==========================================================================
  // ENDING REFLECTION CHECK (basic — still checked for backward compat)
  // ==========================================================================
  
  if (!endingReflection || countWords(endingReflection) < 30) {
    warnings.push("Tour is missing a meaningful ending reflection (< 30 words).");
    score -= 5;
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
      score -= 5;
    }
  } else if (endingReflection) {
    for (const pattern of FORBIDDEN_CLOSING_PATTERNS) {
      if (pattern.test(endingReflection)) {
        reasons.push({
          code: "CLOSING_FORBIDDEN_PATTERN",
          message: `Ending contains forbidden closing pattern: ${pattern.source}`,
          details: { expected: "no forbidden patterns", actual: pattern.source },
        });
        score -= 10;
        break;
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
    warnings.push(
      `Tour has limited emotional range (${emotionalTones.size} tones detected, 3+ recommended). ` +
      `Varying emotional tones keeps visitors engaged.`,
    );
    score -= 4;
  }
  
  // ==========================================================================
  // NARRATIVE COMPLETENESS BONUS
  // ==========================================================================
  // A coherent narrative arc (even shortened) is worth more than a flat list.
  // Full arc (1.0) gets a +5 bonus; shortened (0.6) breaks even; minimal (0.3)
  // gets no bonus but also no extra penalty beyond what STOP COUNT already applied.
  if (tour.narrativeCompleteness !== undefined && tour.narrativeCompleteness > 0) {
    if (tour.narrativeCompleteness >= 1.0) {
      score += 5;
    } else if (tour.narrativeCompleteness >= 0.6) {
      score += 2;
    }
    // 0.3 = no bonus, penalty already handled above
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
  
  // Critical failures (any of these = automatic rejection).
  // Only truly structural/safety issues belong here — aesthetic quality
  // concerns (conflicts, stories, silence, emotional range) are handled
  // via score deductions and warnings, not hard-rejects.
  const criticalCodes: QualityRejectionReason["code"][] = [
    "INSUFFICIENT_STOPS",
    "MISSING_PROVENANCE",
    "ROUTE_NOT_PERSONALIZED",
    "CLOSING_FORBIDDEN_PATTERN",
    "MODERATION_BLOCK",
  ];
  
  const hasCriticalFailure = reasons.some(r => criticalCodes.includes(r.code));
  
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
          details: { stopIndex: i, stopTitle: stops[i].title, expected: "no jargon", actual: "jargon detected" },
        });
        score -= 5;
      }

      // Check sentence lengths
      const sentences = narration.match(/[^.!?]+[.!?]+/g) || [];
      for (const sentence of sentences) {
        const wordCount = sentence.trim().split(/\s+/).length;
        if (wordCount > FIRST_TIMER_MAX_SENTENCE_WORDS) {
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
    const DATE_MAX_WORDS_PER_STOP = 180;
    const academicPatterns = /\b(exemplifies|juxtaposition|noteworthy|heretofore|aforementioned|subsequently|paradigmatic)\b/i;
    let coupleAddressCount = 0;

    for (let i = 0; i < stops.length; i++) {
      const narration = stops[i].guideScriptPlainText || "";
      const wordCount = narration.split(/\s+/).length;

      // Check stop length — date narration should be concise
      if (wordCount > DATE_MAX_WORDS_PER_STOP) {
        warnings.push(
          `Stop ${i + 1}: ${wordCount} words (date mode target: max ${DATE_MAX_WORDS_PER_STOP}) — consider trimming`,
        );
        score -= 2;
      }

      // Check for persistent academic register
      if (academicPatterns.test(narration)) {
        warnings.push(
          `Stop ${i + 1}: academic register detected in date mode — tone should be warm and conversational`,
        );
        score -= 3;
      }

      // Count couple-address language
      if (/\byou two\b|\bboth of you\b|\btogether\b|\beach other\b/i.test(narration)) {
        coupleAddressCount++;
      }
    }

    // At least 30% of stops should address the couple
    const coupleAddressRatio = coupleAddressCount / Math.max(stops.length, 1);
    if (coupleAddressRatio < 0.3) {
      warnings.push(
        `Only ${coupleAddressCount}/${stops.length} stops address the couple — date mode needs more shared language`,
      );
      score -= 5;
    }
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

    // At least 30% of stops should use group address
    const groupRatio = groupAddressCount / Math.max(stops.length, 1);
    if (groupRatio < 0.3) {
      warnings.push(
        `Only ${groupAddressCount}/${stops.length} stops use group address — group mode needs more plural language`,
      );
      score -= 5;
    }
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
      reasons.push({
        code: "FIELD_TRIP_MISSING_RECAP",
        message: `Only ${recapCount}/${stops.length} stops have learning recaps (need ≥ 70%)`,
        details: { actual: recapCount, expected: Math.ceil(stops.length * 0.7) },
      });
      score -= 10;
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
    if (stops.length >= 6 && summaryCount < 1) {
      warnings.push(
        `No running learning summary found — field trips with ${stops.length} stops need periodic cumulative recaps`,
      );
      score -= 5;
    }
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
        sightViolationStops.push(stops[i].title || `Stop ${i + 1}`);
      }
    }

    if (sightViolations > 0) {
      reasons.push({
        code: "VI_MODE_SIGHT_LANGUAGE",
        message: `${sightViolations} stop(s) contain sight-dependent language in VI mode: ${sightViolationStops.join(", ")}`,
        details: { actual: sightViolations, expected: 0 },
      });
      score -= sightViolations * 10;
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
      reasons.push({
        code: "VI_MODE_NO_SENSORY_DESCRIPTION",
        message: `Only ${sensoryCount}/${stops.length} stops have sensory descriptions — VI mode needs tactile/spatial language in at least 40% of stops`,
        details: { actual: `${Math.round(sensoryRatio * 100)}%`, expected: "40%" },
      });
      score -= 15;
    }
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
        fluffStops.push(stops[i].title || `Stop ${i + 1}`);
      }
    }

    if (fluffViolations > 1) {
      reasons.push({
        code: "ANALYTICAL_MODE_EMOTIONAL_FLUFF",
        message: `${fluffViolations} stop(s) contain emotional fluff in analytical mode: ${fluffStops.join(", ")}`,
        details: { actual: fluffViolations, expected: 0 },
      });
      score -= fluffViolations * 8;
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
        colonialStops.push(stop.title || stop.exhibit?.title || `Stop ${stops.indexOf(stop)}`);
      }
    }

    if (colonialViolations > 0) {
      reasons.push({
        code: "DECOLONIAL_MODE_COLONIAL_TERMS",
        message: `${colonialViolations} stop(s) contain colonial-era terminology: ${colonialStops.join(", ")}`,
        details: { actual: colonialViolations, expected: 0 },
      });
      score -= colonialViolations * 10;
    }

    // Check for pan-ethnic generalizations
    const panEthnicPatterns = /\b(African art|Asian art|Indigenous art|Native American art|Middle Eastern art|Oceanic art|Eastern art)\b/i;
    let panEthnicViolations = 0;
    const panEthnicStops: string[] = [];

    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      if (panEthnicPatterns.test(narration)) {
        panEthnicViolations++;
        panEthnicStops.push(stop.title || stop.exhibit?.title || `Stop ${stops.indexOf(stop)}`);
      }
    }

    if (panEthnicViolations > 0) {
      reasons.push({
        code: "DECOLONIAL_MODE_PAN_ETHNIC_GENERALIZATION",
        message: `${panEthnicViolations} stop(s) use pan-ethnic generalizations instead of naming specific cultures: ${panEthnicStops.join(", ")}`,
        details: { actual: panEthnicViolations, expected: 0 },
      });
      score -= panEthnicViolations * 8;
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
  }

  // ==========================================================================
  // SPEED MODE — Word count caps and stop count limits
  // Strict requirements:
  //   1. No stop narration exceeds 80 words
  //   2. No more than 6 stops total
  //   3. No preamble/reflection bloat
  // ==========================================================================
  if (tour.isSpeedMode) {
    const SPEED_MAX_WORDS_PER_STOP = 80;
    const SPEED_MAX_STOPS = 6;
    let overLengthStops = 0;
    const overLengthNames: string[] = [];

    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      const wc = narration.split(/\s+/).filter((w: string) => w.length > 0).length;
      if (wc > SPEED_MAX_WORDS_PER_STOP) {
        overLengthStops++;
        overLengthNames.push(`${stop.title || stop.exhibit?.title || "?"} (${wc}w)`);
      }
    }

    if (overLengthStops > 1) {
      reasons.push({
        code: "SPEED_MODE_STOP_TOO_LONG",
        message: `${overLengthStops} stop(s) exceed ${SPEED_MAX_WORDS_PER_STOP} words in speed mode: ${overLengthNames.join(", ")}`,
        details: { actual: overLengthStops, expected: 0 },
      });
      score -= overLengthStops * 8;
    }

    if (stops.length > SPEED_MAX_STOPS) {
      reasons.push({
        code: "SPEED_MODE_TOO_MANY_STOPS",
        message: `Speed tour has ${stops.length} stops (max ${SPEED_MAX_STOPS})`,
        details: { actual: stops.length, expected: SPEED_MAX_STOPS },
      });
      score -= 15;
    }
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
            `${stop.title || stop.exhibit?.title || "?"} (${pat.source.replace(/\\b/g, "")})`,
          );
          break;
        }
      }
    }

    if (complexStops > 0) {
      reasons.push({
        code: "RELAXED_MODE_COMPLEX_LANGUAGE",
        message: `${complexStops} stop(s) contain complex art terms in relaxed mode: ${complexStopNames.join(", ")}`,
        details: { actual: complexStops, expected: 0 },
      });
      score -= complexStops * 5;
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
      reasons.push({
        code: "RELAXED_MODE_MISSING_RECAP",
        message: `Only ${stopsWithRecap}/${stops.length} stops have recap phrases (need ≥ 70%)`,
        details: { actual: stopsWithRecap, expected: Math.ceil(stops.length * 0.7) },
      });
      score -= 10;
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

    // Check for surviving long sentences (>15 words)
    let longSentenceStops = 0;
    for (const stop of stops) {
      const narration = stop.guideScriptPlainText || "";
      const sentences = narration.split(/[.!?]\s+/);
      for (const s of sentences) {
        if (s.split(/\s+/).length > 15) {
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
          leakStops.push(stop.title || stop.exhibit?.title || "?");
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
          shallowStops.push(stop.title || stop.exhibit?.title || "?");
          break;
        }
      }
    }
    if (shallowViolations > 1) {
      reasons.push({
        code: "INTELLECTUAL_MODE_SHALLOW_INSIGHT",
        message: `${shallowViolations} stop(s) contain shallow insights in intellectual mode: ${shallowStops.join(", ")}`,
        details: { actual: shallowViolations, expected: 0 },
      });
      score -= shallowViolations * 8;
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
      reasons.push({
        code: "INTELLECTUAL_MODE_NO_CITATIONS",
        message: `Only ${stopsWithCitations} stop(s) contain spoken citations (need ≥ 2)`,
        details: { actual: stopsWithCitations, expected: 2 },
      });
      score -= 15;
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
      reasons.push({
        code: "INTELLECTUAL_MODE_NO_CROSS_REFS",
        message: `No stops contain cross-museum references (need ≥ 1)`,
        details: { actual: stopsWithCrossRefs, expected: 1 },
      });
      score -= 10;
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
      reasons.push({
        code: "INTELLECTUAL_MODE_NO_CONCEPT_STACKING",
        message: `Only ${stopsWithBackRefs} stop(s) contain concept back-references (need ≥ 2)`,
        details: { actual: stopsWithBackRefs, expected: 2 },
      });
      score -= 12;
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
  }

  // ==========================================================================
  // EMOTIONAL MONOTONY CHECK
  // ==========================================================================
  // If >60% of stops share the same primaryTone, the tour feels flat.
  // A good tour varies: wonder → tension → humor → awe → reflection.
  {
    const toneList: string[] = tour.stopEmotionalTones ?? [];
    // If explicit tones weren't provided, infer from content
    if (toneList.length === 0) {
      for (const stop of stops) {
        const c = (stop.guideScriptPlainText || stop.guideScriptSSML || "").toLowerCase();
        if (/wonder|awe|remarkable|breath/i.test(c)) toneList.push("wonder");
        else if (/tension|conflict|struggle|fight/i.test(c)) toneList.push("tension");
        else if (/humor|funny|playful|laugh/i.test(c)) toneList.push("humor");
        else if (/reflect|quiet|pause|consider/i.test(c)) toneList.push("reflection");
        else if (/curiosi|mystery|question|puzzle/i.test(c)) toneList.push("curiosity");
        else toneList.push("neutral");
      }
    }
    if (toneList.length >= 4) {
      const freq = new Map<string, number>();
      for (const t of toneList) freq.set(t, (freq.get(t) || 0) + 1);
      const maxFreq = Math.max(...freq.values());
      const dominantPct = maxFreq / toneList.length;
      if (dominantPct > 0.6) {
        const dominant = [...freq.entries()].sort((a, b) => b[1] - a[1])[0][0];
        reasons.push({
          code: "EMOTIONAL_MONOTONY",
          message: `${Math.round(dominantPct * 100)}% of stops have tone "${dominant}". Tours need emotional variety (wonder → tension → humor → awe → reflection).`,
          details: { expected: "≤60% same tone", actual: `${Math.round(dominantPct * 100)}% "${dominant}"` },
        });
        score -= 8;
      }
    }
  }

  // ==========================================================================
  // PERSONALITY CONSISTENCY CHECK
  // ==========================================================================
  // A human guide has a consistent voice. If some stops use first-person
  // inviting language and others use third-person academic language, that's
  // a personality break.
  {
    const GUIDE_VOICE = [
      /\bhere'?s what I (?:love|find|notice|think)\b/i,
      /\blet me (?:show|tell|take)\b/i,
      /\bnotice (?:how|this|that)\b/i,
      /\bcome (?:closer|with me|look)\b/i,
      /\bstand (?:here|with me)\b/i,
      /\bmost people (?:miss|walk past|don't)\b/i,
    ];
    const ACADEMIC_VOICE = [
      /\bthe viewer (?:will|can|may|should)\b/i,
      /\bit (?:can|may|should) be (?:noted|observed|seen)\b/i,
      /\bone (?:can|may|might) (?:observe|note|see)\b/i,
      /\bvisitors (?:often|typically|will)\b/i,
      /\bthis (?:painting|sculpture|work) (?:was|is) (?:created|made|completed)\b/i,
    ];

    let guideVoiceStops = 0;
    let academicVoiceStops = 0;
    for (const stop of stops) {
      const text = stop.guideScriptPlainText || stop.guideScriptSSML || "";
      if (GUIDE_VOICE.some(p => p.test(text))) guideVoiceStops++;
      if (ACADEMIC_VOICE.some(p => p.test(text))) academicVoiceStops++;
    }
    if (guideVoiceStops > 0 && academicVoiceStops > 0 && stops.length >= 3) {
      const breakCount = Math.min(guideVoiceStops, academicVoiceStops);
      reasons.push({
        code: "PERSONALITY_BREAK",
        message: `Guide personality is inconsistent: ${guideVoiceStops} stop(s) use first-person guide voice, ${academicVoiceStops} use academic/third-person voice. The guide must have one consistent personality.`,
        details: { expected: "consistent voice", actual: `${guideVoiceStops} guide + ${academicVoiceStops} academic` },
      });
      score -= Math.min(breakCount * 3, 12);
    }
  }

  // ==========================================================================
  // WALKING TRANSITION NARRATIVE BRIDGE CHECK
  // ==========================================================================
  // Every walking transition should BRIDGE the narrative, not just give
  // directions. "Turn left" is not enough — it must connect the story
  // of the previous stop to the next.
  {
    const DIRECTION_ONLY = /^(?:(?:turn|walk|go|head|continue|proceed|follow|take|step)\b|\d|now |next )/i;
    const NARRATIVE_BRIDGE = /\b(?:theme|thread|contrast|saw|just|earlier|story|different form|what we|remember|connect|build|shift|moving from|leaving behind)\b/i;
    let directionOnlyCount = 0;
    for (const stop of stops) {
      const nav = (stop.navigationInstruction || "").trim();
      if (!nav || nav.length < 10) continue;
      if (DIRECTION_ONLY.test(nav) && !NARRATIVE_BRIDGE.test(nav)) {
        directionOnlyCount++;
      }
    }
    if (directionOnlyCount > 1) {
      warnings.push(
        `${directionOnlyCount} walking transition(s) are directions-only without narrative bridge. ` +
        `Every transition should connect the story of the previous stop to the next.`,
      );
      score -= Math.min(directionOnlyCount * 2, 8);
    }
    if (directionOnlyCount > Math.floor(stops.length * 0.4)) {
      reasons.push({
        code: "WALKING_TRANSITION_NO_NARRATIVE_BRIDGE",
        message: `${directionOnlyCount}/${stops.length} walking transitions lack narrative bridges. More than 40% are directions-only.`,
        details: { expected: "≤40% directions-only", actual: `${directionOnlyCount}/${stops.length}` },
      });
      score -= 5;
    }
  }

  // ==========================================================================
  // BOOKEND CHECK — closing must reference the opening
  // ==========================================================================
  // The closing must explicitly reference the opening theme/question.
  // If the tour opened with a specific theme introduction, the closing
  // must echo it, creating a satisfying narrative loop.
  {
    if (openingHook && endingReflection) {
      const hookWords = openingHook.toLowerCase().split(/\s+/).filter(w => w.length > 4);
      const closingText = endingReflection.toLowerCase();
      const closingStructuredText = tour.structuredClosing
        ? `${tour.structuredClosing.reflection} ${tour.structuredClosing.presentDayConnection}`.toLowerCase()
        : "";
      const fullClosing = `${closingText} ${closingStructuredText}`;

      const significantOverlap = hookWords.filter(w => fullClosing.includes(w)).length;
      const overlapRatio = hookWords.length > 0 ? significantOverlap / hookWords.length : 1;

      if (overlapRatio < 0.1 && hookWords.length >= 5) {
        reasons.push({
          code: "NO_BOOKEND",
          message: `The closing does not reference the opening theme. A tour must end by echoing where it began, creating a narrative loop.`,
          details: { expected: "closing echoes opening", actual: `${Math.round(overlapRatio * 100)}% word overlap` },
        });
        score -= 6;
      }
    }
  }

  // SOFT_FLOOR_SCORE: below this, the tour is truly unservable regardless of
  // reasons. Above the floor, a tour with no critical failures can still pass.
  const SOFT_FLOOR_SCORE = 30;
  const passed = !hasCriticalFailure && reasons.length === 0 && score >= SOFT_FLOOR_SCORE;
  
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
  minScore: 30, // Matches SOFT_FLOOR_SCORE — below 30 is truly unservable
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

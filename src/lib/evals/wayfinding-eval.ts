/**
 * =============================================================================
 * WAYFINDING EVAL — Are directions useful and non-fabricated?
 * =============================================================================
 *
 * Sub-metrics (weights sum to 1.0):
 *   1. Spatial Grounding    (0.30) — Walking commentary references real locations
 *   2. Direction Quality    (0.25) — Instructions are useful and specific
 *   3. Fabrication Detection(0.30) — No invented room numbers or false directions
 *   4. Coverage             (0.15) — Percentage of stops with walking guidance
 *
 * Rule IDs: WAY-001 through WAY-008
 *
 * =============================================================================
 */

import type { ScriptedTour, ScriptedStop } from "../../tour-scriptwriter";
import type {
  DimensionScore,
  SubMetric,
  EvalFinding,
} from "./tour-eval-types";
import { EVAL_THRESHOLDS } from "./tour-eval-types";

// =============================================================================
// HELPERS
// =============================================================================

function countWords(text: string): number {
  if (!text) return 0;
  return text.replace(/<[^>]+>/g, "").trim().split(/\s+/).filter((w) => w.length > 0).length;
}

// =============================================================================
// CONSTANTS
// =============================================================================

/** Spatial terms that indicate grounded directions */
const SPATIAL_TERMS =
  /\b(gallery|room|floor|corridor|hall|wing|section|entrance|lobby|staircase|steps|elevator|lift|door|archway|passage|atrium|rotunda|courtyard|terrace)\b/i;

/** Directional language that indicates actual guidance */
const DIRECTIONAL_TERMS =
  /\b(left|right|straight|ahead|behind|past|through|toward|beyond|around|along|across|up|down|back|turn|continue|follow|exit)\b/i;

/** Narrative bridging language (good — not just raw directions) */
const NARRATIVE_BRIDGE_TERMS =
  /\b(notice|observe|imagine|consider|think about|wonder|connects|continues|echoes|parallels|reminds|transforms)\b/i;

/** Fabrication indicators: specific numbered rooms/galleries without exhibit data */
const FABRICATED_SPECIFIC_PATTERN =
  /\b(room|gallery|hall|wing)\s+(#?\d{2,}[A-Z]?)\b/gi;

/** Fabricated turn-by-turn directions (overly specific without data) */
const FABRICATED_TURN_PATTERN =
  /\bturn\s+(left|right)\s+at\s+the\s+(\w+\s+){0,3}(and|then)\s+/gi;

// =============================================================================
// MAIN EVAL FUNCTION
// =============================================================================

export function evaluateWayfinding(tour: ScriptedTour): DimensionScore {
  const findings: EvalFinding[] = [];
  const stops = tour.stops;

  const groundingScore = evaluateSpatialGrounding(stops, findings);
  const directionScore = evaluateDirectionQuality(stops, findings);
  const fabricationScore = evaluateWayfindingFabrication(stops, findings);
  const coverageScore = evaluateWayfindingCoverage(stops, findings);

  const breakdown: SubMetric[] = [
    { name: "spatial_grounding", score: groundingScore, weight: 0.30, explanation: "Walking commentary references real physical locations" },
    { name: "direction_quality", score: directionScore, weight: 0.25, explanation: "Directions are useful, specific, and bridged with narrative" },
    { name: "fabrication_detection", score: fabricationScore, weight: 0.30, explanation: "No invented room numbers or false turn-by-turn instructions" },
    { name: "coverage", score: coverageScore, weight: 0.15, explanation: "Percentage of non-first stops with walking guidance" },
  ];

  const score = Math.round(
    breakdown.reduce((sum, m) => sum + m.score * m.weight, 0),
  );

  const threshold = EVAL_THRESHOLDS.wayfinding;

  return {
    dimension: "wayfinding",
    score,
    passed: score >= threshold,
    threshold,
    breakdown,
    findings,
  };
}

// =============================================================================
// SUB-METRIC EVALUATORS
// =============================================================================

function evaluateSpatialGrounding(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  let groundedCount = 0;
  let totalWalkingStops = 0;

  for (let i = 1; i < stops.length; i++) {
    totalWalkingStops++;
    const stop = stops[i];

    const walkingText = getWalkingText(stop);
    if (!walkingText) continue;

    const hasSpatialRef = SPATIAL_TERMS.test(walkingText);
    const hasExhibitLocation = stop.exhibit?.galleryLocation && stop.exhibit.galleryLocation !== "unknown";
    const hasFloor = stop.exhibit?.floor;

    if (hasSpatialRef || hasExhibitLocation || hasFloor) {
      groundedCount++;
    } else {
      findings.push({
        ruleId: "WAY-001",
        dimension: "wayfinding",
        severity: "minor",
        description: `Stop #${i + 1} walking commentary lacks spatial grounding`,
        affectedStops: [i],
        remediation: "Reference a physical space (gallery, floor, corridor) in walking commentary",
      });
    }
  }

  return totalWalkingStops > 0
    ? Math.round((groundedCount / totalWalkingStops) * 100)
    : 100;
}

function evaluateDirectionQuality(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  let totalScore = 0;
  let stopsEvaluated = 0;

  for (let i = 1; i < stops.length; i++) {
    const walkingText = getWalkingText(stops[i]);
    if (!walkingText) continue;

    stopsEvaluated++;
    let stopScore = 0;

    const words = countWords(walkingText);
    const hasDirectional = DIRECTIONAL_TERMS.test(walkingText);
    const hasNarrativeBridge = NARRATIVE_BRIDGE_TERMS.test(walkingText);
    const hasSpatial = SPATIAL_TERMS.test(walkingText);

    // Minimum length (at least 10 words to be useful)
    if (words >= 10) stopScore += 25;
    else if (words >= 5) stopScore += 15;

    // Has directional language
    if (hasDirectional) stopScore += 25;

    // Has narrative bridging (not just raw directions)
    if (hasNarrativeBridge) stopScore += 25;

    // Has spatial reference
    if (hasSpatial) stopScore += 25;

    // Check structured walking commentary
    const wc = stops[i].walkingCommentary;
    if (wc) {
      if (wc.passingBy && countWords(wc.passingBy) >= 5) stopScore = Math.max(stopScore, 70);
      if (wc.narrativeBridge && countWords(wc.narrativeBridge) >= 5) stopScore = Math.max(stopScore, 80);
      if (wc.lookFor && countWords(wc.lookFor) >= 3) stopScore = Math.max(stopScore, 85);
    }

    totalScore += Math.min(100, stopScore);

    if (stopScore < 50) {
      findings.push({
        ruleId: "WAY-002",
        dimension: "wayfinding",
        severity: "minor",
        description: `Stop #${i + 1} walking directions are low quality (score: ${stopScore}/100)`,
        affectedStops: [i],
        remediation: "Add directional language, spatial references, and narrative bridging",
      });
    }
  }

  return stopsEvaluated > 0 ? Math.round(totalScore / stopsEvaluated) : 100;
}

function evaluateWayfindingFabrication(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  let totalScore = 0;
  let stopsEvaluated = 0;

  for (let i = 1; i < stops.length; i++) {
    const stop = stops[i];
    const walkingText = getWalkingText(stop);
    if (!walkingText) continue;

    stopsEvaluated++;
    let fabricationCount = 0;

    // Check for specific room/gallery numbers without exhibit data backing
    FABRICATED_SPECIFIC_PATTERN.lastIndex = 0;
    const specificRefs = walkingText.match(FABRICATED_SPECIFIC_PATTERN);
    if (specificRefs) {
      const hasVerifiedLocation = stop.exhibit?.galleryLocation &&
        stop.exhibit.galleryLocation.toLowerCase() !== "unknown";

      // If the script mentions specific locations, verify they match exhibit data
      for (const ref of specificRefs) {
        if (hasVerifiedLocation) {
          // Check if the referenced location matches the exhibit's known location
          const refNumber = ref.replace(/\D/g, "");
          const exhibitLocation = stop.exhibit.galleryLocation || "";
          if (!exhibitLocation.includes(refNumber)) {
            fabricationCount++;
            findings.push({
              ruleId: "WAY-003",
              dimension: "wayfinding",
              severity: "critical",
              description: `Stop #${i + 1} references "${ref}" but exhibit is in "${exhibitLocation}"`,
              affectedStops: [i],
              evidence: ref,
              remediation: "Only reference locations backed by exhibit galleryLocation data",
            });
          }
        } else {
          // No verified location at all — any specific reference is suspicious
          fabricationCount++;
          findings.push({
            ruleId: "WAY-004",
            dimension: "wayfinding",
            severity: "critical",
            description: `Stop #${i + 1} references specific location "${ref}" without verified exhibit data`,
            affectedStops: [i],
            evidence: ref,
            remediation: "Remove specific location references or add verified galleryLocation to exhibit",
          });
        }
      }
    }

    // Check for overly specific turn-by-turn without data
    FABRICATED_TURN_PATTERN.lastIndex = 0;
    const fabricatedTurns = walkingText.match(FABRICATED_TURN_PATTERN);
    if (fabricatedTurns) {
      fabricationCount += fabricatedTurns.length;
      findings.push({
        ruleId: "WAY-005",
        dimension: "wayfinding",
        severity: "major",
        description: `Stop #${i + 1} has fabricated turn-by-turn directions: "${fabricatedTurns[0].trim()}"`,
        affectedStops: [i],
        evidence: fabricatedTurns[0].trim(),
        remediation: "Use generic spatial language unless backed by verified floor plan data",
      });
    }

    const stopScore = fabricationCount === 0
      ? 100
      : Math.max(0, 100 - fabricationCount * 40);

    totalScore += stopScore;
  }

  return stopsEvaluated > 0 ? Math.round(totalScore / stopsEvaluated) : 100;
}

function evaluateWayfindingCoverage(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  if (stops.length <= 1) return 100;

  let stopsWithGuidance = 0;
  const totalNeeded = stops.length - 1; // First stop doesn't need walking directions

  for (let i = 1; i < stops.length; i++) {
    const walkingText = getWalkingText(stops[i]);
    if (walkingText && countWords(walkingText) >= 5) {
      stopsWithGuidance++;
    } else {
      findings.push({
        ruleId: "WAY-006",
        dimension: "wayfinding",
        severity: "major",
        description: `Stop #${i + 1} "${stops[i].exhibit?.title}" has no walking guidance`,
        affectedStops: [i],
        remediation: "Add walkingCommentary or walkingCommentaryPlainText",
      });
    }
  }

  const coverageRate = totalNeeded > 0
    ? Math.round((stopsWithGuidance / totalNeeded) * 100)
    : 100;

  if (coverageRate < 80) {
    findings.push({
      ruleId: "WAY-007",
      dimension: "wayfinding",
      severity: "major",
      description: `Only ${stopsWithGuidance}/${totalNeeded} stops have walking guidance (${coverageRate}%)`,
      remediation: "Target ≥80% walking guidance coverage",
    });
  }

  return coverageRate;
}

// =============================================================================
// HELPER
// =============================================================================

function getWalkingText(stop: ScriptedStop): string | null {
  const plain = stop.walkingCommentaryPlainText;
  if (plain && countWords(plain) > 3) return plain;

  const ssml = stop.walkingCommentarySSML;
  if (ssml) return ssml.replace(/<[^>]+>/g, "").trim();

  const wc = stop.walkingCommentary;
  if (wc) {
    return [wc.passingBy, wc.narrativeBridge, wc.lookFor].filter(Boolean).join(" ");
  }

  return null;
}

/**
 * =============================================================================
 * FACTUALITY EVAL — Are claims grounded, sourced, and honest?
 * =============================================================================
 *
 * Sub-metrics (weights sum to 1.0):
 *   1. Provenance Grounding (0.30)  — Does each stop cite a data source?
 *   2. Claim Density        (0.15)  — Are claims specific and verifiable?
 *   3. Hedging Quality      (0.15)  — Uncertain claims hedged appropriately?
 *   4. Fabrication Detection (0.25)  — Are specific numbers/dates unsupported?
 *   5. Source Tier Quality   (0.15)  — Are sources authoritative?
 *
 * Rule IDs: FACT-001 through FACT-010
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
// CONSTANTS
// =============================================================================

/** Fabrication-prone patterns: specific numbers without provenance */
const SPECIFIC_NUMBER_PATTERN =
  /\b(exactly|precisely|approximately)\s+\d[\d,]*\b/gi;

/** Fabricated-sounding gallery/room references */
const FABRICATED_LOCATION_PATTERN =
  /\b(room|gallery|hall)\s+\d{3,}\b/gi;

/** Hedging language (positive — these are GOOD when claims are uncertain) */
const HEDGING_PHRASES = [
  "scholars believe",
  "it is thought that",
  "many art historians suggest",
  "the evidence suggests",
  "according to",
  "one interpretation",
  "it may have been",
  "some believe",
  "attributed to",
  "possibly",
  "likely",
  "perhaps",
  "widely considered",
];

/** Over-assertion patterns (BAD — stating uncertain things as fact) */
const OVER_ASSERTION_PATTERNS = [
  /\bwithout (a )?doubt\b/gi,
  /\bthe definitive\b/gi,
  /\bwithout question\b/gi,
  /\bthe (only|sole|single) (reason|cause|explanation)\b/gi,
  /\bthe truth is\b/gi,
  /\bundeniably\b/gi,
  /\bunquestionably\b/gi,
  /\bfact:\s/gi,
];

/** Art jargon that should have explanation */
const UNEXPLAINED_JARGON_PATTERN =
  /\b(chiaroscuro|sfumato|impasto|tenebrism|pointillism|pentimento|grisaille|en plein air|contrapposto|trompe[- ]l['']oeil)\b/gi;

// =============================================================================
// MAIN EVAL FUNCTION
// =============================================================================

export function evaluateFactuality(tour: ScriptedTour): DimensionScore {
  const findings: EvalFinding[] = [];
  const stops = tour.stops;

  // ── Sub-metric 1: Provenance Grounding ──────────────────────────────
  const provenanceScore = evaluateProvenanceGrounding(stops, findings);

  // ── Sub-metric 2: Claim Density ─────────────────────────────────────
  const claimDensityScore = evaluateClaimDensity(stops, findings);

  // ── Sub-metric 3: Hedging Quality ───────────────────────────────────
  const hedgingScore = evaluateHedgingQuality(stops, findings);

  // ── Sub-metric 4: Fabrication Detection ─────────────────────────────
  const fabricationScore = evaluateFabricationRisk(stops, findings);

  // ── Sub-metric 5: Source Tier Quality ───────────────────────────────
  const sourceTierScore = evaluateSourceTierQuality(stops, findings);

  const breakdown: SubMetric[] = [
    { name: "provenance_grounding", score: provenanceScore, weight: 0.30, explanation: "Stops with identified data sources" },
    { name: "claim_density", score: claimDensityScore, weight: 0.15, explanation: "Specific verifiable claims per stop" },
    { name: "hedging_quality", score: hedgingScore, weight: 0.15, explanation: "Appropriate hedging of uncertain claims" },
    { name: "fabrication_risk", score: fabricationScore, weight: 0.25, explanation: "Absence of fabricated/unsupported specifics" },
    { name: "source_tier_quality", score: sourceTierScore, weight: 0.15, explanation: "Authority level of cited sources" },
  ];

  const score = Math.round(
    breakdown.reduce((sum, m) => sum + m.score * m.weight, 0),
  );

  const threshold = EVAL_THRESHOLDS.factuality;

  return {
    dimension: "factuality",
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

function evaluateProvenanceGrounding(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  let groundedCount = 0;

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const hasDataSource = stop.exhibit?.dataSource && stop.exhibit.dataSource !== "unknown";
    const hasConfidence = stop.exhibit?.confidence != null && stop.exhibit.confidence > 0;
    const hasProvenance =
      stop.provenance &&
      stop.provenance.type !== undefined &&
      stop.provenance.confidence !== undefined;

    if (hasDataSource || hasProvenance) {
      groundedCount++;
    } else {
      findings.push({
        ruleId: "FACT-001",
        dimension: "factuality",
        severity: "major",
        description: `Stop #${i + 1} "${stop.exhibit?.title}" lacks provenance data`,
        affectedStops: [i],
        remediation: "Add dataSource and confidence to exhibit data, or provenance metadata",
      });
    }

    // Low confidence warning
    if (hasConfidence && stop.exhibit.confidence < 0.5) {
      findings.push({
        ruleId: "FACT-002",
        dimension: "factuality",
        severity: "minor",
        description: `Stop #${i + 1} has low exhibit data confidence (${stop.exhibit.confidence})`,
        affectedStops: [i],
        remediation: "Verify data against official museum source",
      });
    }
  }

  return stops.length > 0 ? Math.round((groundedCount / stops.length) * 100) : 0;
}

function evaluateClaimDensity(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  let totalScore = 0;

  for (let i = 0; i < stops.length; i++) {
    const text = stops[i].guideScriptPlainText || "";
    const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 5);

    // Look for specific verifiable claims (dates, names, measurements)
    const datePattern = /\b\d{4}\b/g;
    const namePattern = /\b[A-Z][a-z]+(?:\s[A-Z][a-z]+)+\b/g;
    const measurePattern = /\b\d+\s*(cm|meters?|feet|inches|ft)\b/gi;

    const dates = (text.match(datePattern) || []).length;
    const names = (text.match(namePattern) || []).length;
    const measures = (text.match(measurePattern) || []).length;

    const claimCount = dates + names + measures;
    const sentenceCount = Math.max(sentences.length, 1);

    // Ideal: 1–3 specific claims per 5 sentences (not too sparse, not too dense)
    const claimsPerFive = (claimCount / sentenceCount) * 5;
    let stopScore: number;

    if (claimsPerFive >= 1 && claimsPerFive <= 4) {
      stopScore = 100; // Sweet spot
    } else if (claimsPerFive < 1) {
      stopScore = Math.round(claimsPerFive * 70); // Too sparse
    } else {
      stopScore = Math.max(50, Math.round(100 - (claimsPerFive - 4) * 10)); // Too dense
    }

    totalScore += stopScore;

    if (claimsPerFive < 0.5 && sentences.length > 3) {
      findings.push({
        ruleId: "FACT-003",
        dimension: "factuality",
        severity: "minor",
        description: `Stop #${i + 1} has very few verifiable claims (${claimCount} in ${sentenceCount} sentences)`,
        affectedStops: [i],
        remediation: "Add specific dates, artist names, or historical context",
      });
    }
  }

  return stops.length > 0 ? Math.round(totalScore / stops.length) : 0;
}

function evaluateHedgingQuality(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  let totalScore = 0;

  for (let i = 0; i < stops.length; i++) {
    const text = stops[i].guideScriptPlainText || "";
    const lower = text.toLowerCase();

    // Count hedging phrases (good)
    const hedgeCount = HEDGING_PHRASES.filter((p) => lower.includes(p)).length;

    // Count over-assertions (bad)
    let overAssertCount = 0;
    for (const pattern of OVER_ASSERTION_PATTERNS) {
      pattern.lastIndex = 0;
      const matches = text.match(pattern);
      if (matches) {
        overAssertCount += matches.length;
        findings.push({
          ruleId: "FACT-004",
          dimension: "factuality",
          severity: "major",
          description: `Stop #${i + 1} uses over-assertion: "${matches[0]}"`,
          affectedStops: [i],
          evidence: matches[0],
          remediation: "Replace with hedged language (e.g., 'scholars believe', 'evidence suggests')",
        });
      }
    }

    // Score: penalize over-assertions, reward hedging presence
    const stopScore = overAssertCount === 0
      ? (hedgeCount > 0 ? 100 : 80) // Perfect or acceptable
      : Math.max(0, 100 - overAssertCount * 30); // 30 point penalty per over-assertion

    totalScore += stopScore;
  }

  return stops.length > 0 ? Math.round(totalScore / stops.length) : 0;
}

function evaluateFabricationRisk(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  let totalScore = 0;

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const text = stop.guideScriptPlainText || "";
    const walkingText = stop.walkingCommentaryPlainText || "";
    const combined = `${text} ${walkingText}`;

    let fabricationCount = 0;

    // Check for specific numbers without provenance backing
    SPECIFIC_NUMBER_PATTERN.lastIndex = 0;
    const specificNumbers = combined.match(SPECIFIC_NUMBER_PATTERN);
    if (specificNumbers) {
      const hasHighConfidence =
        stop.exhibit?.confidence != null && stop.exhibit.confidence >= 0.8;
      if (!hasHighConfidence) {
        fabricationCount += specificNumbers.length;
        findings.push({
          ruleId: "FACT-005",
          dimension: "factuality",
          severity: "critical",
          description: `Stop #${i + 1} uses precise numbers without high-confidence source: "${specificNumbers[0]}"`,
          affectedStops: [i],
          evidence: specificNumbers[0],
          remediation: "Remove specific numbers unless backed by high-confidence data, or add hedging",
        });
      }
    }

    // Check for fabricated gallery/room numbers
    FABRICATED_LOCATION_PATTERN.lastIndex = 0;
    const fabricatedLocations = combined.match(FABRICATED_LOCATION_PATTERN);
    if (fabricatedLocations) {
      const hasVerifiedLocation =
        stop.exhibit?.galleryLocation &&
        stop.exhibit.galleryLocation !== "unknown";
      if (!hasVerifiedLocation) {
        fabricationCount += fabricatedLocations.length;
        findings.push({
          ruleId: "FACT-006",
          dimension: "factuality",
          severity: "critical",
          description: `Stop #${i + 1} references specific location without verified data: "${fabricatedLocations[0]}"`,
          affectedStops: [i],
          evidence: fabricatedLocations[0],
          remediation: "Only reference locations backed by museum data, or use generic language",
        });
      }
    }

    // Check for unexplained art jargon (not a fabrication, but a clarity issue)
    UNEXPLAINED_JARGON_PATTERN.lastIndex = 0;
    const jargon = combined.match(UNEXPLAINED_JARGON_PATTERN);
    if (jargon) {
      // Check if the jargon is explained nearby (word within 40 chars of an explanation)
      for (const j of jargon) {
        const idx = combined.toLowerCase().indexOf(j.toLowerCase());
        const context = combined.slice(idx, idx + 120).toLowerCase();
        const hasExplanation =
          context.includes("meaning") ||
          context.includes("technique") ||
          context.includes("which is") ||
          context.includes("a method") ||
          context.includes("a style") ||
          context.includes("— ");
        if (!hasExplanation) {
          findings.push({
            ruleId: "FACT-007",
            dimension: "factuality",
            severity: "minor",
            description: `Stop #${i + 1} uses unexplained art jargon: "${j}"`,
            affectedStops: [i],
            evidence: j,
            remediation: `Add a brief explanation after "${j}" (e.g., "${j} — a technique of...")`,
          });
        }
      }
    }

    const stopScore = fabricationCount === 0
      ? 100
      : Math.max(0, 100 - fabricationCount * 40);

    totalScore += stopScore;
  }

  return stops.length > 0 ? Math.round(totalScore / stops.length) : 0;
}

function evaluateSourceTierQuality(
  stops: ScriptedStop[],
  findings: EvalFinding[],
): number {
  let totalScore = 0;

  const tierScores: Record<string, number> = {
    "museum-api": 95,
    "museum-verified": 95,
    "official-museum": 95,
    "academic": 85,
    "major-press": 75,
    "encyclopedia": 65,
    "curated": 70,
    "wikidata": 60,
    "blog": 35,
    "ticket-reseller": 15,
    "unknown": 30,
  };

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const source = stop.exhibit?.dataSource || "unknown";
    const provenanceType = stop.provenance?.type;

    // Use whichever is more specific
    const effectiveSource = provenanceType || source;
    const sourceScore = tierScores[effectiveSource.toLowerCase()] ?? tierScores["unknown"];

    totalScore += sourceScore;

    if (sourceScore < 50) {
      findings.push({
        ruleId: "FACT-008",
        dimension: "factuality",
        severity: sourceScore < 30 ? "major" : "minor",
        description: `Stop #${i + 1} uses low-authority source tier: "${effectiveSource}" (score: ${sourceScore})`,
        affectedStops: [i],
        remediation: "Upgrade to museum-verified or academic source",
      });
    }
  }

  return stops.length > 0 ? Math.round(totalScore / stops.length) : 0;
}

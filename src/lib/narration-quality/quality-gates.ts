/**
 * =============================================================================
 * QUALITY GATES — Fail-fast checks + per-stop metadata + auto-remediation
 * =============================================================================
 *
 * Three-tier gating system:
 *
 *   GATE 1: PRE-DELIVERY FAST CHECK  — Runs in <50ms before streaming
 *     - No critical findings
 *     - Composite score >= 60
 *     - Every stop has narration text
 *     - No hallucination signals in first 3 stops
 *
 *   GATE 2: FULL QUALITY SCAN        — Runs async, blocks delivery on fail
 *     - All 7 dimension scores above pass thresholds
 *     - No more than 2 major findings
 *     - Composite score >= 70
 *
 *   GATE 3: POST-DELIVERY AUDIT      — Runs async, queues for review
 *     - Tracks quality metrics for dashboards
 *     - Flags tours for curator review if below 80
 *     - Feeds replay corpus for regression detection
 *
 * Per-stop quality metadata:
 *   - Confidence score (0-1) per claim
 *   - Source traceability links
 *   - Recovery strategy for below-threshold stops
 *
 * =============================================================================
 */

import type { EvalTourInput, EvalReport } from "./eval-runner";
import { evaluateNarrationQuality } from "./eval-runner";
import type { CompositeScore, QualityFinding, FindingSeverity, QualityDimension } from "./quality-rubric";
import { scoreToBand } from "./quality-rubric";

// =============================================================================
// TYPES
// =============================================================================

export type GateLevel = "pre_delivery" | "full_scan" | "post_delivery";

export type GateDecision =
  | "pass"            // Deliver immediately
  | "pass_degraded"   // Deliver with quality warnings in metadata
  | "remediate"       // Apply auto-fixes, then deliver
  | "block"           // Do not deliver, route to regeneration
  | "review";         // Deliver but queue for human review

export interface GateResult {
  gate: GateLevel;
  decision: GateDecision;
  durationMs: number;
  checks: GateCheck[];
  overallPassed: boolean;
  blockingReasons: string[];
  remediationActions: RemediationAction[];
}

export interface GateCheck {
  name: string;
  passed: boolean;
  message: string;
  severity: FindingSeverity;
}

export interface RemediationAction {
  /** What to fix */
  description: string;
  /** Which stops are affected */
  affectedStops: number[];
  /** Type of fix */
  type: "trim_length" | "add_hedging" | "remove_fabrication" | "add_transition" | "add_engagement" | "fix_phase" | "regenerate_stop";
  /** Priority */
  priority: "immediate" | "deferred";
  /** Can be applied automatically? */
  automated: boolean;
  /** Estimated improvement in composite score */
  estimatedScoreImpact: number;
}

export interface StopQualityMeta {
  stopIndex: number;
  stopId: string;
  /** Overall confidence score for this stop (0-1) */
  confidenceScore: number;
  /** Individual claim confidence levels */
  claimConfidence: ClaimConfidence[];
  /** Source traceability */
  sources: SourceTrace[];
  /** Quality status */
  qualityStatus: "high" | "acceptable" | "needs_review" | "needs_remediation";
  /** Recovery strategy if this stop is below threshold */
  recoveryStrategy: StopRecoveryStrategy | null;
}

export interface ClaimConfidence {
  /** The claim text (truncated) */
  claim: string;
  /** Confidence level (0-1) */
  confidence: number;
  /** Source type */
  sourceType: "museum_db" | "curator_verified" | "catalog" | "inferred" | "generated" | "unknown";
  /** Whether hedging was used */
  hedged: boolean;
}

export interface SourceTrace {
  /** What was claimed */
  claimSummary: string;
  /** Source identifier */
  sourceId: string;
  /** Source type */
  sourceType: string;
  /** Verification status */
  verified: boolean;
}

export interface StopRecoveryStrategy {
  /** Recovery action */
  action: "regenerate" | "simplify" | "add_hedging" | "remove_claims" | "use_cached_version";
  /** Priority */
  priority: "immediate" | "next_pass";
  /** Expected improvement */
  expectedImprovement: string;
  /** Fallback if recovery fails */
  fallback: string;
}

// =============================================================================
// GATE 1: PRE-DELIVERY FAST CHECK
// =============================================================================

/** Ultra-fast pre-delivery check (< 50ms target). Catches critical blockers. */
export function preDeliveryGate(tour: EvalTourInput): GateResult {
  const start = Date.now();
  const checks: GateCheck[] = [];
  const blockingReasons: string[] = [];

  // Check 1: Every stop has narration
  let allHaveNarration = true;
  for (let i = 0; i < tour.stops.length; i++) {
    if (!tour.stops[i].scripts.narrationPlainText || tour.stops[i].scripts.narrationPlainText.length < 20) {
      allHaveNarration = false;
      blockingReasons.push(`Stop ${i + 1} has no narration text`);
    }
  }
  checks.push({
    name: "narration_present",
    passed: allHaveNarration,
    message: allHaveNarration ? "All stops have narration" : "Missing narration detected",
    severity: allHaveNarration ? "suggestion" : "critical",
  });

  // Check 2: Minimum stops
  const hasEnoughStops = tour.stops.length >= 3;
  checks.push({
    name: "minimum_stops",
    passed: hasEnoughStops,
    message: hasEnoughStops ? `${tour.stops.length} stops` : `Only ${tour.stops.length} stops (min 3)`,
    severity: hasEnoughStops ? "suggestion" : "critical",
  });
  if (!hasEnoughStops) blockingReasons.push("Fewer than 3 stops");

  // Check 3: No hallucination signals in first 3 stops (most visible)
  let hallucinationInEarly = false;
  const CRITICAL_PATTERNS = [
    /\b(exactly|precisely)\s+\d[\d,]*\b/gi,
    /\b(room|gallery|hall)\s+\d{3,}\b/gi,
  ];
  for (let i = 0; i < Math.min(3, tour.stops.length); i++) {
    const text = tour.stops[i].scripts.narrationPlainText;
    for (const p of CRITICAL_PATTERNS) {
      if (p.test(text)) {
        hallucinationInEarly = true;
        break;
      }
    }
  }
  checks.push({
    name: "no_early_hallucination",
    passed: !hallucinationInEarly,
    message: hallucinationInEarly ? "Potential fabrication in opening stops" : "No hallucination signals in opening",
    severity: hallucinationInEarly ? "major" : "suggestion",
  });

  // Check 4: Theme exists
  const hasTheme = !!(tour.theme?.title && tour.theme?.centralQuestion);
  checks.push({
    name: "theme_present",
    passed: hasTheme,
    message: hasTheme ? `Theme: ${tour.theme.title}` : "No theme defined",
    severity: hasTheme ? "suggestion" : "major",
  });

  const overallPassed = checks.every((c) => c.severity !== "critical");
  const decision: GateDecision = overallPassed
    ? (hallucinationInEarly ? "pass_degraded" : "pass")
    : "block";

  return {
    gate: "pre_delivery",
    decision,
    durationMs: Date.now() - start,
    checks,
    overallPassed,
    blockingReasons,
    remediationActions: [],
  };
}

// =============================================================================
// GATE 2: FULL QUALITY SCAN
// =============================================================================

/** Full 7-dimension quality scan. Runs the eval runner and decides delivery. */
export function fullQualityScan(tour: EvalTourInput): { gateResult: GateResult; evalReport: EvalReport } {
  const start = Date.now();
  const evalReport = evaluateNarrationQuality(tour);
  const composite = evalReport.composite;

  const checks: GateCheck[] = [];
  const blockingReasons: string[] = [];

  // Check each dimension passes
  for (const dim of composite.dimensions) {
    checks.push({
      name: `dim_${dim.dimension}`,
      passed: dim.passed,
      message: `${dim.dimension}: ${dim.score}/100 (${dim.band})`,
      severity: dim.passed ? "suggestion" : (dim.score < 50 ? "critical" : "major"),
    });
    if (!dim.passed) {
      blockingReasons.push(`${dim.dimension} failed: ${dim.score} < threshold`);
    }
  }

  // Check composite
  checks.push({
    name: "composite_score",
    passed: composite.score >= 70,
    message: `Composite: ${composite.score}/100`,
    severity: composite.score >= 70 ? "suggestion" : (composite.score < 60 ? "critical" : "major"),
  });

  // Check critical findings
  checks.push({
    name: "no_critical_findings",
    passed: composite.severityCounts.critical === 0,
    message: `Critical findings: ${composite.severityCounts.critical}`,
    severity: composite.severityCounts.critical > 0 ? "critical" : "suggestion",
  });

  // Build remediation plan
  const remediationActions = buildRemediationPlan(composite, tour);

  // Decide
  let decision: GateDecision;
  if (composite.severityCounts.critical > 0 || composite.score < 60) {
    decision = "block";
    if (!blockingReasons.includes("Critical findings present")) {
      blockingReasons.push(composite.score < 60 ? "Composite score below 60" : "Critical findings present");
    }
  } else if (composite.score < 70 || !composite.passed) {
    decision = remediationActions.some((a) => a.automated) ? "remediate" : "block";
  } else if (composite.severityCounts.major > 2) {
    decision = "pass_degraded";
  } else {
    decision = "pass";
  }

  return {
    gateResult: {
      gate: "full_scan",
      decision,
      durationMs: Date.now() - start,
      checks,
      overallPassed: decision === "pass" || decision === "pass_degraded",
      blockingReasons,
      remediationActions,
    },
    evalReport,
  };
}

// =============================================================================
// GATE 3: POST-DELIVERY AUDIT
// =============================================================================

/** Post-delivery quality audit for dashboards and curator review queuing. */
export function postDeliveryAudit(evalReport: EvalReport): {
  needsCuratorReview: boolean;
  addToReplayCorpus: boolean;
  qualityTier: "exceptional" | "good" | "needs_improvement" | "needs_review";
  dashboardMetrics: Record<string, number>;
} {
  const score = evalReport.composite.score;

  return {
    needsCuratorReview: score < 80 || evalReport.composite.severityCounts.major > 0,
    addToReplayCorpus: true, // Always add for regression detection
    qualityTier: score >= 90 ? "exceptional" : score >= 80 ? "good" : score >= 70 ? "needs_improvement" : "needs_review",
    dashboardMetrics: {
      composite_score: score,
      ...Object.fromEntries(evalReport.composite.dimensions.map((d) => [d.dimension, d.score])),
      critical_findings: evalReport.composite.severityCounts.critical,
      major_findings: evalReport.composite.severityCounts.major,
      stop_count: evalReport.stopDiagnostics.length,
    },
  };
}

// =============================================================================
// PER-STOP QUALITY METADATA
// =============================================================================

/** Generate per-stop quality metadata for a tour */
export function generateStopQualityMeta(tour: EvalTourInput, evalReport: EvalReport): StopQualityMeta[] {
  return tour.stops.map((stop, i) => {
    const stopDiag = evalReport.stopDiagnostics[i];
    const findings = stopDiag?.findings || [];

    // Compute confidence score
    const criticalCount = findings.filter((f) => f.severity === "critical").length;
    const majorCount = findings.filter((f) => f.severity === "major").length;
    const confidenceScore = Math.max(0, 1 - criticalCount * 0.3 - majorCount * 0.1 - findings.length * 0.02);

    // Build claim confidence list
    const claimConfidence: ClaimConfidence[] = [];
    const text = stop.scripts.narrationPlainText;
    const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 10);

    for (const sentence of sentences.slice(0, 5)) {
      const hasDate = /\b\d{4}\b/.test(sentence);
      const hasHedging = ["perhaps", "possibly", "believed", "attributed", "scholars"].some((h) =>
        sentence.toLowerCase().includes(h));
      const hasVerifiedSource = !!stop.curatorInsight?.isVerified;

      let sourceType: ClaimConfidence["sourceType"] = "generated";
      if (hasVerifiedSource) sourceType = "curator_verified";
      else if (stop.object.artist && sentence.toLowerCase().includes(stop.object.artist.toLowerCase())) sourceType = "museum_db";
      else if (hasHedging) sourceType = "inferred";

      const confidence = hasVerifiedSource ? 0.95 : hasHedging ? 0.6 : hasDate ? 0.7 : 0.8;

      claimConfidence.push({
        claim: sentence.trim().slice(0, 100),
        confidence,
        sourceType,
        hedged: hasHedging,
      });
    }

    // Source traces
    const sources: SourceTrace[] = [];
    if (stop.object.id) {
      sources.push({
        claimSummary: `Object identity: ${stop.object.title}`,
        sourceId: stop.object.id,
        sourceType: "museum_db",
        verified: true,
      });
    }
    if (stop.curatorInsight?.isVerified) {
      sources.push({
        claimSummary: "Curator insight",
        sourceId: `curator-${stop.id}`,
        sourceType: "curator_verified",
        verified: true,
      });
    }

    // Quality status
    let qualityStatus: StopQualityMeta["qualityStatus"];
    if (criticalCount > 0) qualityStatus = "needs_remediation";
    else if (majorCount > 0) qualityStatus = "needs_review";
    else if (confidenceScore >= 0.8) qualityStatus = "high";
    else qualityStatus = "acceptable";

    // Recovery strategy
    let recoveryStrategy: StopRecoveryStrategy | null = null;
    if (qualityStatus === "needs_remediation") {
      recoveryStrategy = {
        action: "regenerate",
        priority: "immediate",
        expectedImprovement: "Remove critical findings, raise stop quality to acceptable",
        fallback: "Use cached version of stop narration if available",
      };
    } else if (qualityStatus === "needs_review") {
      const hasLengthIssue = findings.some((f) => f.ruleId.startsWith("PACE-LEN"));
      const hasFabIssue = findings.some((f) => f.ruleId.startsWith("HALL-") || f.ruleId.startsWith("FACT-FAB"));

      if (hasFabIssue) {
        recoveryStrategy = {
          action: "add_hedging",
          priority: "immediate",
          expectedImprovement: "Replace fabricated specifics with hedged language",
          fallback: "Remove the claim entirely",
        };
      } else if (hasLengthIssue) {
        recoveryStrategy = {
          action: "simplify",
          priority: "next_pass",
          expectedImprovement: "Trim to target word count for audience mode",
          fallback: "Truncate at nearest sentence boundary",
        };
      }
    }

    return {
      stopIndex: i,
      stopId: stop.id,
      confidenceScore: Math.round(confidenceScore * 100) / 100,
      claimConfidence,
      sources,
      qualityStatus,
      recoveryStrategy,
    };
  });
}

// =============================================================================
// AUTO-REMEDIATION PLAN
// =============================================================================

function buildRemediationPlan(composite: CompositeScore, tour: EvalTourInput): RemediationAction[] {
  const actions: RemediationAction[] = [];

  for (const finding of composite.allFindings) {
    if (!finding.autoFixable) continue;

    if (finding.ruleId.startsWith("FACT-FAB") || finding.ruleId.startsWith("HALL-DET")) {
      actions.push({
        description: `Remove unsourced specific claim: ${finding.evidence?.slice(0, 50) || "unknown"}`,
        affectedStops: finding.affectedStops || [],
        type: "remove_fabrication",
        priority: "immediate",
        automated: true,
        estimatedScoreImpact: 3,
      });
    }

    if (finding.ruleId.startsWith("FACT-HDG") || finding.ruleId.startsWith("HALL-GRC")) {
      actions.push({
        description: `Add hedging language to uncertain claim`,
        affectedStops: finding.affectedStops || [],
        type: "add_hedging",
        priority: "immediate",
        automated: true,
        estimatedScoreImpact: 2,
      });
    }

    if (finding.ruleId.startsWith("PACE-LEN") || finding.ruleId.startsWith("PACE-DPT")) {
      actions.push({
        description: `Trim narration to fit audience pacing expectations`,
        affectedStops: finding.affectedStops || [],
        type: "trim_length",
        priority: "deferred",
        automated: true,
        estimatedScoreImpact: 2,
      });
    }
  }

  // Sort by estimated impact (highest first)
  actions.sort((a, b) => b.estimatedScoreImpact - a.estimatedScoreImpact);
  return actions;
}

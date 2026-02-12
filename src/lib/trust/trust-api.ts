/**
 * =============================================================================
 * TRUST EXPLAINABILITY API — Per-stop, per-claim, and curator review endpoints
 * =============================================================================
 *
 * Provides structured API responses for the trust transparency layer:
 *
 *   GET  /api/trust/stop/:stopId         → StopTrustResponse
 *   GET  /api/trust/claim/:claimId       → ClaimTrustResponse
 *   GET  /api/trust/tour/:tourId         → TourTrustResponse
 *   POST /api/trust/review               → CuratorReviewResponse
 *   POST /api/trust/review/batch         → BatchReviewResponse
 *   POST /api/trust/report               → VisitorReportResponse
 *
 * All responses include a "disclosure" field with visitor-friendly copy
 * and a "raw" field with machine-readable trust data.
 *
 * =============================================================================
 */

import type {
  ClaimTrust,
  StopTrustSummary,
  TourTrustSummary,
  TrustLevel,
  CuratorReviewAction,
  BatchCuratorReview,
} from "./trust-types";

// =============================================================================
// API RESPONSE TYPES
// =============================================================================

/** Response for GET /api/trust/stop/:stopId */
export interface StopTrustResponse {
  ok: boolean;
  stopId: string;
  /** Visitor-friendly disclosure (use for UI) */
  disclosure: {
    /** Trust level badge text */
    badge: string;
    /** One-line summary */
    summary: string;
    /** Full "Why trust this?" explanation */
    whyTrustThis: string;
    /** Overall trust level */
    trustLevel: TrustLevel;
    /** Trust score (0-100) */
    trustScore: number;
    /** Curator approval percentage */
    curatorApprovalPct: number;
    /** Whether all content is fresh */
    allFresh: boolean;
    /** Number of sources cited */
    totalSources: number;
  };
  /** Full trust data (for dev tools / detailed view) */
  data: StopTrustSummary;
}

/** Response for GET /api/trust/claim/:claimId */
export interface ClaimTrustResponse {
  ok: boolean;
  claimId: string;
  /** Visitor-friendly disclosure */
  disclosure: {
    badge: string;
    explanation: string;
    trustLevel: TrustLevel;
    trustScore: number;
    /** Source names for display */
    sources: string[];
    /** Curator review badge */
    curatorBadge: string;
    /** Freshness label */
    freshnessLabel: string;
    /** Confidence label */
    confidenceLabel: string;
  };
  /** Full trust data */
  data: ClaimTrust;
}

/** Response for GET /api/trust/tour/:tourId */
export interface TourTrustResponse {
  ok: boolean;
  tourId: string;
  disclosure: {
    /** Tour-level trust badge */
    badge: string;
    /** Tour-level summary */
    summary: string;
    trustLevel: TrustLevel;
    trustScore: number;
    curatorApprovalPct: number;
    freshnessPct: number;
    totalClaims: number;
    totalStops: number;
  };
  data: TourTrustSummary;
}

/** Response for POST /api/trust/review (single claim review) */
export interface CuratorReviewResponse {
  ok: boolean;
  claimId: string;
  previousStatus: string;
  newStatus: string;
  /** Updated trust assessment after review */
  updatedTrust: ClaimTrust;
}

/** Response for POST /api/trust/review/batch */
export interface BatchReviewResponse {
  ok: boolean;
  stopId: string;
  reviewCount: number;
  /** Summary of review outcomes */
  outcomes: {
    approved: number;
    flagged: number;
    rejected: number;
    pending: number;
  };
  /** Updated stop trust summary */
  updatedStopTrust: StopTrustSummary;
}

/** Visitor issue report */
export interface VisitorReport {
  /** Which claim (optional — can report on whole stop) */
  claimId?: string;
  /** Which stop */
  stopId: string;
  /** What's wrong */
  issueType: "factual_error" | "outdated" | "offensive" | "unclear" | "other";
  /** Visitor's description */
  description: string;
  /** Visitor's suggested correction (optional) */
  suggestedCorrection?: string;
  /** Anonymous reporter ID (privacy hash) */
  reporterId?: string;
}

/** Response for POST /api/trust/report */
export interface VisitorReportResponse {
  ok: boolean;
  reportId: string;
  message: string;
  /** Whether this triggered an auto-review */
  autoReviewTriggered: boolean;
}

// =============================================================================
// API BUILDERS
// =============================================================================

/** Build a StopTrustResponse from a StopTrustSummary */
export function buildStopTrustResponse(summary: StopTrustSummary): StopTrustResponse {
  const totalSources = summary.claims.reduce(
    (sum, c) => sum + c.signals.provenance.sourceNames.length,
    0,
  );
  const totalClaims = summary.totalClaims;
  const curatorApprovalPct = totalClaims > 0
    ? Math.round((summary.curatorReview.approved / totalClaims) * 100)
    : 0;

  // Pick badge based on trust level
  const badgeMap: Record<TrustLevel, string> = {
    verified: "Verified",
    high: "Well-sourced",
    standard: "Sourced",
    provisional: "Provisional",
    low: "Interpretive",
  };

  return {
    ok: true,
    stopId: summary.stopId,
    disclosure: {
      badge: badgeMap[summary.overallTrustLevel],
      summary: summary.summaryExplanation,
      whyTrustThis: summary.whyTrustThis,
      trustLevel: summary.overallTrustLevel,
      trustScore: summary.overallTrustScore,
      curatorApprovalPct,
      allFresh: summary.freshness.allFresh,
      totalSources,
    },
    data: summary,
  };
}

/** Build a ClaimTrustResponse from a ClaimTrust */
export function buildClaimTrustResponse(
  claimTrust: ClaimTrust,
  curatorBadge: string = "Not reviewed",
  freshnessLabel: string = "Unknown",
): ClaimTrustResponse {
  const confidenceLabelMap: Record<string, string> = {
    verified: "Verified",
    high: "High confidence",
    medium: "Medium confidence",
    low: "Low confidence",
    speculative: "Speculative",
  };

  return {
    ok: true,
    claimId: claimTrust.claim.id,
    disclosure: {
      badge: claimTrust.badge,
      explanation: claimTrust.explanation,
      trustLevel: claimTrust.trustLevel,
      trustScore: claimTrust.trustScore,
      sources: claimTrust.signals.provenance.sourceNames,
      curatorBadge,
      freshnessLabel,
      confidenceLabel: confidenceLabelMap[claimTrust.signals.confidence.level] ?? "Unknown",
    },
    data: claimTrust,
  };
}

/** Build a TourTrustResponse from a TourTrustSummary */
export function buildTourTrustResponse(summary: TourTrustSummary): TourTrustResponse {
  const badgeMap: Record<TrustLevel, string> = {
    verified: "Fully Verified Tour",
    high: "Well-Sourced Tour",
    standard: "Sourced Tour",
    provisional: "Draft Tour",
    low: "Unverified Tour",
  };

  const summaryText =
    summary.overallTrustLevel === "verified" || summary.overallTrustLevel === "high"
      ? `This tour's content is well-sourced with ${summary.curatorApprovalPct}% curator approval.`
      : summary.overallTrustLevel === "standard"
        ? `This tour draws on published sources. ${summary.curatorApprovalPct}% of facts are curator-approved.`
        : `This tour is still being verified. ${summary.freshnessPct}% of content is up to date.`;

  return {
    ok: true,
    tourId: summary.tourId,
    disclosure: {
      badge: badgeMap[summary.overallTrustLevel],
      summary: summaryText,
      trustLevel: summary.overallTrustLevel,
      trustScore: summary.overallTrustScore,
      curatorApprovalPct: summary.curatorApprovalPct,
      freshnessPct: summary.freshnessPct,
      totalClaims: summary.totalClaims,
      totalStops: summary.totalStops,
    },
    data: summary,
  };
}

/** Build a visitor report response */
export function buildVisitorReportResponse(
  reportId: string,
  autoReviewTriggered: boolean = false,
): VisitorReportResponse {
  return {
    ok: true,
    reportId,
    message: "Thank you for the feedback. Our content team has been notified and will review this promptly.",
    autoReviewTriggered,
  };
}

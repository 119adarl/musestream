/**
 * =============================================================================
 * TRUST ENGINE — Compute trust scores and generate explanations
 * =============================================================================
 *
 * Core computation:
 *
 *   TrustScore = (Provenance × 0.35)
 *              + (Confidence × 0.25)
 *              + (Freshness  × 0.15)
 *              + (CuratorReview × 0.25)
 *
 * Each component is 0-100. The weighted sum maps to a TrustLevel.
 *
 * The engine also generates human-readable explanations at three levels:
 *   1. Badge label     — 1-2 words shown inline ("Verified", "Curator-approved")
 *   2. Summary         — 1 sentence for the stop header
 *   3. Full explanation — multi-paragraph for the "Why trust this?" panel
 *
 * =============================================================================
 */

import type {
  Claim,
  ClaimTrust,
  TrustSignals,
  TrustLevel,
  ProvenanceSignal,
  ConfidenceSignal,
  FreshnessSignal,
  CuratorReviewSignal,
  CuratorReviewStatus,
  StopTrustSummary,
  TourTrustSummary,
  CuratorReviewAction,
  BatchCuratorReview,
} from "./trust-types";

import {
  TRUST_LEVEL_THRESHOLDS,
  TRUST_SIGNAL_WEIGHTS,
  FRESHNESS_THRESHOLDS,
  DEFAULT_FRESHNESS_THRESHOLD_DAYS,
  CURATOR_REVIEW_SCORES,
  SOURCE_TRUST_SCORES,
} from "./trust-types";

import type { SourceType, ContentType } from "../provenance/types";

// =============================================================================
// TRUST LEVEL COMPUTATION
// =============================================================================

/** Map a 0-100 score to a TrustLevel */
export function scoreToTrustLevel(score: number): TrustLevel {
  if (score >= TRUST_LEVEL_THRESHOLDS.verified.min) return "verified";
  if (score >= TRUST_LEVEL_THRESHOLDS.high.min) return "high";
  if (score >= TRUST_LEVEL_THRESHOLDS.standard.min) return "standard";
  if (score >= TRUST_LEVEL_THRESHOLDS.provisional.min) return "provisional";
  return "low";
}

/** Compute the composite trust score from individual signals */
export function computeTrustScore(signals: TrustSignals): number {
  const raw =
    signals.provenance.score * TRUST_SIGNAL_WEIGHTS.provenance +
    signals.confidence.score * TRUST_SIGNAL_WEIGHTS.confidence +
    signals.freshness.score * TRUST_SIGNAL_WEIGHTS.freshness +
    signals.curatorReview.score * TRUST_SIGNAL_WEIGHTS.curatorReview;

  return Math.round(Math.max(0, Math.min(100, raw)));
}

// =============================================================================
// SIGNAL BUILDERS
// =============================================================================

/** Compute provenance signal from source data */
export function buildProvenanceSignal(
  primarySourceType: SourceType,
  primarySourceName: string,
  supportingSources: Array<{ type: SourceType; name: string; url?: string }>,
  primarySourceUrl?: string,
): ProvenanceSignal {
  const allTypes = [primarySourceType, ...supportingSources.map((s) => s.type)];
  const bestSourceType = allTypes.reduce<SourceType>((best, cur) =>
    SOURCE_TRUST_SCORES[cur] > SOURCE_TRUST_SCORES[best] ? cur : best,
  primarySourceType);

  // Base score from primary source
  let score = SOURCE_TRUST_SCORES[primarySourceType];

  // Bonus for supporting sources (diminishing returns)
  for (let i = 0; i < supportingSources.length; i++) {
    const bonus = SOURCE_TRUST_SCORES[supportingSources[i].type] * 0.05 * (1 / (i + 1));
    score = Math.min(100, score + bonus);
  }

  return {
    primarySourceType,
    primarySourceName,
    primarySourceUrl,
    supportingSourceCount: supportingSources.length,
    bestSourceType,
    sourceNames: [primarySourceName, ...supportingSources.map((s) => s.name)],
    score: Math.round(score),
  };
}

/** Compute confidence signal */
export function buildConfidenceSignal(
  score: number,
  reasoning: string = "",
): ConfidenceSignal {
  const clamped = Math.max(0, Math.min(100, score));
  const level: ConfidenceSignal["level"] =
    clamped >= 90 ? "verified" :
    clamped >= 75 ? "high" :
    clamped >= 55 ? "medium" :
    clamped >= 30 ? "low" : "speculative";

  return { score: clamped, level, reasoning };
}

/** Compute freshness signal */
export function buildFreshnessSignal(
  lastVerifiedAt: Date,
  contentType: ContentType,
  now: Date = new Date(),
): FreshnessSignal {
  const thresholdDays = FRESHNESS_THRESHOLDS[contentType] ?? DEFAULT_FRESHNESS_THRESHOLD_DAYS;
  const daysSinceVerification = Math.max(
    0,
    Math.floor((now.getTime() - lastVerifiedAt.getTime()) / (1000 * 60 * 60 * 24)),
  );
  const isStale = daysSinceVerification > thresholdDays;

  // Freshness score: 100 at verification, decays linearly to 0 at 2× threshold
  const freshnessPct = Math.max(0, 1 - daysSinceVerification / (thresholdDays * 2));
  const score = Math.round(freshnessPct * 100);

  return {
    lastVerifiedAt,
    daysSinceVerification,
    isStale,
    stalenessThresholdDays: thresholdDays,
    score,
  };
}

/** Compute curator review signal */
export function buildCuratorReviewSignal(
  status: CuratorReviewStatus,
  reviewerName?: string,
  reviewedAt?: Date,
  reviewNote?: string,
  museumId?: string,
): CuratorReviewSignal {
  return {
    status,
    reviewerName,
    reviewedAt,
    reviewNote,
    museumId,
    score: CURATOR_REVIEW_SCORES[status],
  };
}

// =============================================================================
// CLAIM-LEVEL TRUST
// =============================================================================

/** Compute full trust assessment for a single claim */
export function assessClaimTrust(
  claim: Claim,
  signals: TrustSignals,
): ClaimTrust {
  const trustScore = computeTrustScore(signals);
  const trustLevel = scoreToTrustLevel(trustScore);
  const badge = generateBadge(trustLevel, signals);
  const explanation = generateClaimExplanation(claim, signals, trustLevel, trustScore);

  return {
    claim,
    signals,
    trustLevel,
    trustScore,
    explanation,
    badge,
  };
}

// =============================================================================
// STOP-LEVEL AGGREGATION
// =============================================================================

/** Aggregate trust across all claims in a stop */
export function aggregateStopTrust(
  stopId: string,
  stopTitle: string,
  claimTrusts: ClaimTrust[],
): StopTrustSummary {
  if (claimTrusts.length === 0) {
    return {
      stopId,
      stopTitle,
      totalClaims: 0,
      claimsByTrustLevel: { verified: 0, high: 0, standard: 0, provisional: 0, low: 0 },
      overallTrustLevel: "low",
      overallTrustScore: 0,
      curatorReview: { approved: 0, pending: 0, unreviewed: 0, flagged: 0, rejected: 0 },
      freshness: { allFresh: true, staleClaims: 0, oldestVerificationDays: 0 },
      claims: [],
      summaryExplanation: "No trust data available for this stop.",
      whyTrustThis: "We don't have enough information to assess trust for this stop yet.",
    };
  }

  // Count claims per trust level
  const claimsByTrustLevel: Record<TrustLevel, number> = {
    verified: 0, high: 0, standard: 0, provisional: 0, low: 0,
  };
  for (const ct of claimTrusts) {
    claimsByTrustLevel[ct.trustLevel]++;
  }

  // Weighted average trust score
  const overallTrustScore = Math.round(
    claimTrusts.reduce((sum, ct) => sum + ct.trustScore, 0) / claimTrusts.length,
  );
  const overallTrustLevel = scoreToTrustLevel(overallTrustScore);

  // Curator review summary
  const curatorReview = {
    approved: claimTrusts.filter((ct) => ct.signals.curatorReview.status === "approved").length,
    pending: claimTrusts.filter((ct) => ct.signals.curatorReview.status === "pending_review").length,
    unreviewed: claimTrusts.filter((ct) => ct.signals.curatorReview.status === "unreviewed").length,
    flagged: claimTrusts.filter((ct) => ct.signals.curatorReview.status === "flagged").length,
    rejected: claimTrusts.filter((ct) => ct.signals.curatorReview.status === "rejected").length,
  };

  // Freshness summary
  const staleClaims = claimTrusts.filter((ct) => ct.signals.freshness.isStale).length;
  const maxDays = Math.max(...claimTrusts.map((ct) => ct.signals.freshness.daysSinceVerification));

  const freshness = {
    allFresh: staleClaims === 0,
    staleClaims,
    oldestVerificationDays: maxDays,
  };

  // Generate summary and "why trust this" text
  const summaryExplanation = generateStopSummary(overallTrustLevel, curatorReview, freshness, claimTrusts.length);
  const whyTrustThis = generateWhyTrustThis(overallTrustLevel, curatorReview, freshness, claimTrusts);

  return {
    stopId,
    stopTitle,
    totalClaims: claimTrusts.length,
    claimsByTrustLevel,
    overallTrustLevel,
    overallTrustScore,
    curatorReview,
    freshness,
    claims: claimTrusts,
    summaryExplanation,
    whyTrustThis,
  };
}

// =============================================================================
// TOUR-LEVEL AGGREGATION
// =============================================================================

/** Aggregate trust across all stops in a tour */
export function aggregateTourTrust(
  tourId: string,
  museumId: string,
  stopSummaries: StopTrustSummary[],
): TourTrustSummary {
  const totalStops = stopSummaries.length;
  const totalClaims = stopSummaries.reduce((sum, s) => sum + s.totalClaims, 0);

  const overallTrustScore = totalStops > 0
    ? Math.round(stopSummaries.reduce((sum, s) => sum + s.overallTrustScore, 0) / totalStops)
    : 0;

  const overallTrustLevel = scoreToTrustLevel(overallTrustScore);

  const totalApproved = stopSummaries.reduce((sum, s) => sum + s.curatorReview.approved, 0);
  const curatorApprovalPct = totalClaims > 0 ? Math.round((totalApproved / totalClaims) * 100) : 0;

  const totalStale = stopSummaries.reduce((sum, s) => sum + s.freshness.staleClaims, 0);
  const freshnessPct = totalClaims > 0 ? Math.round(((totalClaims - totalStale) / totalClaims) * 100) : 100;

  return {
    tourId,
    museumId,
    totalStops,
    totalClaims,
    overallTrustLevel,
    overallTrustScore,
    stops: stopSummaries,
    curatorApprovalPct,
    freshnessPct,
  };
}

// =============================================================================
// CURATOR REVIEW PROCESSING
// =============================================================================

/** Apply a curator review to update a claim's trust */
export function applyCuratorReview(
  claimTrust: ClaimTrust,
  review: CuratorReviewAction,
): ClaimTrust {
  const updatedReviewSignal = buildCuratorReviewSignal(
    review.status,
    review.reviewerName,
    review.reviewedAt,
    review.note,
    review.museumId,
  );

  const updatedSignals: TrustSignals = {
    ...claimTrust.signals,
    curatorReview: updatedReviewSignal,
  };

  return assessClaimTrust(claimTrust.claim, updatedSignals);
}

/** Apply a batch of curator reviews */
export function applyBatchReview(
  claimTrusts: ClaimTrust[],
  batchReview: BatchCuratorReview,
): ClaimTrust[] {
  return claimTrusts.map((ct) => {
    const review = batchReview.reviews.find((r) => r.claimId === ct.claim.id);
    if (!review) return ct;

    return applyCuratorReview(ct, {
      claimId: review.claimId,
      status: review.status,
      reviewerName: batchReview.reviewerName,
      museumId: batchReview.museumId,
      note: review.note,
      suggestedCorrection: review.suggestedCorrection,
      reviewedAt: batchReview.reviewedAt,
    });
  });
}

// =============================================================================
// BADGE GENERATION
// =============================================================================

function generateBadge(trustLevel: TrustLevel, signals: TrustSignals): string {
  // Curator-approved gets its own special badge
  if (signals.curatorReview.status === "approved") return "Curator-approved";

  // Museum-official sources get a special badge
  if (
    signals.provenance.primarySourceType === "museum_official" ||
    signals.provenance.primarySourceType === "museum_label"
  ) {
    return "Museum-verified";
  }

  // Otherwise, use trust level
  switch (trustLevel) {
    case "verified": return "Verified";
    case "high": return "Well-sourced";
    case "standard": return "Sourced";
    case "provisional": return "Provisional";
    case "low": return "Unverified";
  }
}

// =============================================================================
// EXPLANATION GENERATION
// =============================================================================

function generateClaimExplanation(
  claim: Claim,
  signals: TrustSignals,
  trustLevel: TrustLevel,
  trustScore: number,
): string {
  const parts: string[] = [];

  // Source
  const sourceName = signals.provenance.primarySourceName;
  if (signals.provenance.primarySourceType === "museum_official") {
    parts.push(`This comes directly from ${sourceName}.`);
  } else if (signals.provenance.primarySourceType === "academic_publication") {
    parts.push(`This is based on academic research (${sourceName}).`);
  } else if (signals.provenance.primarySourceType === "ai_inference") {
    parts.push("This was inferred by our AI and should be treated as an interpretation.");
  } else {
    parts.push(`Source: ${sourceName}.`);
  }

  // Supporting sources
  if (signals.provenance.supportingSourceCount > 0) {
    parts.push(
      `Backed by ${signals.provenance.supportingSourceCount} additional source${signals.provenance.supportingSourceCount > 1 ? "s" : ""}.`,
    );
  }

  // Curator review
  if (signals.curatorReview.status === "approved") {
    const reviewer = signals.curatorReview.reviewerName || "a museum curator";
    parts.push(`Reviewed and approved by ${reviewer}.`);
  } else if (signals.curatorReview.status === "pending_review") {
    parts.push("Currently awaiting curator review.");
  }

  // Freshness
  if (signals.freshness.isStale) {
    parts.push(
      `Last verified ${signals.freshness.daysSinceVerification} days ago — a refresh may be needed.`,
    );
  }

  return parts.join(" ");
}

function generateStopSummary(
  trustLevel: TrustLevel,
  curatorReview: StopTrustSummary["curatorReview"],
  freshness: StopTrustSummary["freshness"],
  totalClaims: number,
): string {
  if (trustLevel === "verified" || trustLevel === "high") {
    if (curatorReview.approved === totalClaims) {
      return "Every fact in this narration has been verified by the museum's curatorial team.";
    }
    if (curatorReview.approved > 0) {
      return `Most facts are well-sourced, and ${curatorReview.approved} of ${totalClaims} have been curator-approved.`;
    }
    return "This narration is based on authoritative museum and scholarly sources.";
  }

  if (trustLevel === "standard") {
    if (curatorReview.approved > 0) {
      return `Sourced from reputable references. ${curatorReview.approved} of ${totalClaims} facts are curator-approved.`;
    }
    return "This narration draws on published sources. Curator review is pending.";
  }

  if (trustLevel === "provisional") {
    return "Some facts in this narration are still being verified. We've marked them accordingly.";
  }

  return "This narration includes interpretive content. We recommend cross-checking key facts.";
}

function generateWhyTrustThis(
  trustLevel: TrustLevel,
  curatorReview: StopTrustSummary["curatorReview"],
  freshness: StopTrustSummary["freshness"],
  claims: ClaimTrust[],
): string {
  const parts: string[] = [];

  // Opening line — varies by trust level
  if (trustLevel === "verified" || trustLevel === "high") {
    parts.push("This narration is built on reliable, traceable sources.");
  } else if (trustLevel === "standard") {
    parts.push("We've worked to make this narration accurate and well-sourced.");
  } else {
    parts.push("We want to be transparent about how this narration was created.");
  }

  // Source diversity
  const uniqueSourceTypes = new Set(claims.map((c) => c.signals.provenance.primarySourceType));
  if (uniqueSourceTypes.has("museum_official") || uniqueSourceTypes.has("museum_label")) {
    parts.push("Key facts come directly from the museum's own records and collection data.");
  }
  if (uniqueSourceTypes.has("academic_publication") || uniqueSourceTypes.has("exhibition_catalog")) {
    parts.push("Art historical context is drawn from published scholarship.");
  }

  // Curator review
  if (curatorReview.approved > 0) {
    const pct = Math.round((curatorReview.approved / claims.length) * 100);
    parts.push(
      `${pct}% of the facts here have been reviewed and approved by a museum curator.`,
    );
  } else if (curatorReview.pending > 0) {
    parts.push("This content has been submitted for curator review and is awaiting approval.");
  }

  // Freshness
  if (freshness.allFresh) {
    parts.push("All information has been recently verified.");
  } else if (freshness.staleClaims > 0) {
    parts.push(
      `${freshness.staleClaims} fact${freshness.staleClaims > 1 ? "s" : ""} may need a freshness check — we've noted this where relevant.`,
    );
  }

  // AI transparency
  if (uniqueSourceTypes.has("ai_inference")) {
    parts.push(
      "Some interpretive content was generated by AI. These passages use language like \"it's thought that\" to signal this clearly.",
    );
  }

  // Closing
  parts.push(
    "You can tap any source badge to see exactly where a fact comes from. If something seems off, use the report button — it helps us improve.",
  );

  return parts.join(" ");
}

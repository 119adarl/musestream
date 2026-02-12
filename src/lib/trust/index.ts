/**
 * =============================================================================
 * TRUST MODULE — Provenance transparency & explainability Public API
 * =============================================================================
 *
 * Covers:
 *   - Claim-level trust types & constants
 *   - Trust score computation engine
 *   - Visitor-facing UX copy (multi-language)
 *   - Explainability API response builders
 * =============================================================================
 */

// Trust types & constants
export {
  TRUST_LEVEL_THRESHOLDS,
  TRUST_SIGNAL_WEIGHTS,
  FRESHNESS_THRESHOLDS,
  DEFAULT_FRESHNESS_THRESHOLD_DAYS,
  CURATOR_REVIEW_SCORES,
  SOURCE_TRUST_SCORES,
} from "./trust-types";
export type {
  CuratorReviewStatus,
  TrustLevel,
  Claim,
  ClaimTrust,
  TrustSignals,
  ProvenanceSignal,
  ConfidenceSignal,
  FreshnessSignal,
  CuratorReviewSignal,
  StopTrustSummary,
  TourTrustSummary,
  CuratorReviewAction,
  BatchCuratorReview,
} from "./trust-types";

// Trust engine
export {
  scoreToTrustLevel,
  computeTrustScore,
  buildProvenanceSignal,
  buildConfidenceSignal,
  buildFreshnessSignal,
  buildCuratorReviewSignal,
  assessClaimTrust,
  aggregateStopTrust,
  aggregateTourTrust,
  applyCuratorReview,
  applyBatchReview,
} from "./trust-engine";

// Trust copy (UX)
export {
  TRUST_COPY,
  getTrustCopy,
  getTrustLevelColors,
  getFreshnessLabel,
} from "./trust-copy";
export type {
  TrustLanguage,
  TrustCopySet,
} from "./trust-copy";

// Trust API response builders
export {
  buildStopTrustResponse,
  buildClaimTrustResponse,
  buildTourTrustResponse,
  buildVisitorReportResponse,
} from "./trust-api";
export type {
  StopTrustResponse,
  ClaimTrustResponse,
  TourTrustResponse,
  CuratorReviewResponse,
  BatchReviewResponse,
  VisitorReport,
  VisitorReportResponse,
} from "./trust-api";

/**
 * Grounding Module — Zero Hallucination Pipeline
 *
 * Re-exports the artwork fact registry, claim verifier, hallucination traps,
 * uncertainty language system, and post-generation audit.
 */
export {
  type ArtworkFactSheet,
  type FreshnessTier,
  type FreshnessResult,
  type MetExtendedFields,
  type AICExtendedFields,
  type RijksExtendedFields,
  registerFact,
  lookupFact,
  lookupFactByTitle,
  getMuseumFacts,
  clearMuseumFacts,
  clearAllFacts,
  getFactCount,
  evaluateFreshness,
  extractAndRegisterFacts,
  enrichWithMetData,
  enrichWithAICData,
  enrichWithRijksData,
  verifyClaimAgainstFacts,
  hasStructuredData,
  hasCuratorialDescription,
  computeDataRichness,
} from "./artwork-facts";

export {
  type ClaimStatus,
  type ClaimCategory,
  type ConfidenceLevel,
  type ExtractedClaim,
  type VerificationResult,
  type TourVerificationResult,
  extractClaims,
  verifyScript,
  verifyTourScripts,
  generateLowConfidenceCaveat,
} from "./claim-verifier";

export {
  type TrapType,
  type HallucinationTrap,
  type TrapResult,
  type TrapSuiteResult,
  HALLUCINATION_TRAPS,
  evaluateTrap,
  runTrapSuite,
  safeRespondToArtworkQuery,
  safeRespondToQuoteRequest,
  safeRespondToAttribution,
} from "./hallucination-traps";

export {
  type UncertaintyLevel,
  type UncertaintyTemplate,
  type HedgedClaim,
  hedgeClaim,
  applyUncertainty,
  getTemplates,
  confidenceToUncertainty,
  findUnhedgedClaims,
} from "./uncertainty-language";

export {
  type StopAuditResult,
  type AuditFlag,
  type TourAuditResult,
  auditTour,
  computeStopTrustScore,
  computeTourTrustScore,
} from "./post-audit";

/**
 * =============================================================================
 * NARRATION QUALITY SYSTEM — Barrel Export
 * =============================================================================
 *
 * Comprehensive quality system for AI-generated museum tour narration:
 *
 *   QUALITY RUBRIC        — 7-dimension weighted scoring framework
 *   EVAL RUNNER            — Automated scorer for all dimensions
 *   QUALITY GATES          — Pre-delivery, full-scan, and post-delivery gates
 *   REPLAY CORPUS          — Regression detection across model changes
 *   CURATOR FEEDBACK       — Human-in-the-loop quality improvement
 *   ANTI-HALLUCINATION     — Detection, prevention, confidence-aware wording
 *
 * =============================================================================
 */

// ── Quality Rubric ──────────────────────────────────────────────────
export {
  QUALITY_DIMENSIONS,
  PACING_EXPECTATIONS,
  scoreToBand,
  computeComposite,
  getDimension,
  validateRubricIntegrity,
} from "./quality-rubric";
export type {
  QualityDimension,
  QualityBand,
  AudienceMode,
  SubCriterion,
  DimensionDefinition,
  DimensionScore,
  FindingSeverity,
  QualityFinding,
  CompositeScore,
} from "./quality-rubric";

// ── Eval Runner ─────────────────────────────────────────────────────
export { evaluateNarrationQuality } from "./eval-runner";
export type {
  EvalTourInput,
  EvalStopInput,
  StopDiagnostic,
  EvalReport,
} from "./eval-runner";

// ── Quality Gates ───────────────────────────────────────────────────
export {
  preDeliveryGate,
  fullQualityScan,
  postDeliveryAudit,
  generateStopQualityMeta,
} from "./quality-gates";
export type {
  GateLevel,
  GateDecision,
  GateResult,
  GateCheck,
  RemediationAction,
  StopQualityMeta,
  ClaimConfidence,
  SourceTrace,
  StopRecoveryStrategy,
} from "./quality-gates";

// ── Replay Corpus ───────────────────────────────────────────────────
export {
  EXAMPLE_CORPUS,
  REGRESSION_THRESHOLDS,
  replayCorpus,
  formatReplayReport,
} from "./replay-corpus";
export type {
  CorpusCategory,
  CorpusEntry,
  ReplayResult,
  ReplayReport,
} from "./replay-corpus";

// ── Curator Feedback ────────────────────────────────────────────────
export {
  createFeedbackEntry,
  detectPatterns,
  generateEffectivenessReport,
  FeedbackStore,
} from "./curator-feedback";
export type {
  FeedbackCategory,
  FeedbackActionStatus,
  CuratorFeedbackEntry,
  FeedbackPattern,
  PromptSuggestion,
  PolicySuggestion,
  FeedbackEffectivenessReport,
} from "./curator-feedback";

// ── Anti-Hallucination ──────────────────────────────────────────────
export {
  detectHallucinations,
  annotateConfidence,
  autoFixHallucinations,
  getConfidenceWording,
  getPolicies,
  checkPolicyViolations,
  ANTI_HALLUCINATION_POLICIES,
} from "./anti-hallucination";
export type {
  HallucinationType,
  ConfidenceLevel,
  HallucinationSignal,
  HallucinationReport,
  ConfidenceAnnotation,
  AntiHallucinationPolicy,
} from "./anti-hallucination";

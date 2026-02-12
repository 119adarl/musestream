/**
 * =============================================================================
 * EVALS MODULE — Public API
 * =============================================================================
 *
 * Automated tour quality evaluation harness:
 *   - Factuality    — Are claims grounded, sourced, and honest?
 *   - Narrative      — Is the tour a story, not a fact list?
 *   - Accessibility  — Can every visitor engage with the content?
 *   - Wayfinding     — Are directions useful and non-fabricated?
 */

// Types
export type {
  EvalSeverity,
  EvalDimension,
  EvalFinding,
  DimensionScore,
  SubMetric,
  TourEvalResult,
  EvalSnapshot,
  EvalDiff,
} from "./tour-eval-types";
export {
  EVAL_THRESHOLDS,
  COMPOSITE_THRESHOLD,
  MAX_NEW_CRITICAL_FINDINGS,
  MAX_NEW_MAJOR_FINDINGS,
  MAX_SCORE_REGRESSION,
} from "./tour-eval-types";

// Dimension evaluators
export { evaluateFactuality } from "./factuality-eval";
export { evaluateNarrative } from "./narrative-eval";
export { evaluateAccessibility } from "./accessibility-eval";
export { evaluateWayfinding } from "./wayfinding-eval";

// Harness
export {
  evaluateTour,
  evaluateBatch,
  diffSnapshots,
  formatEvalReport,
  formatDiffReport,
  fingerprintFinding,
} from "./eval-harness";

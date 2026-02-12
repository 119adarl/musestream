/**
 * =============================================================================
 * TOUR EVAL TYPES — Shared types for the automated eval harness
 * =============================================================================
 *
 * Four evaluation dimensions:
 *   1. Factuality       — Are claims grounded, sourced, and honest?
 *   2. Narrative Quality — Is the tour a story, not a fact list?
 *   3. Accessibility     — Can every visitor engage with the content?
 *   4. Wayfinding        — Are directions useful and non-fabricated?
 *
 * Each dimension produces a 0–100 score with a pass/fail verdict, plus
 * individual findings that can be inspected and diffed.
 *
 * =============================================================================
 */

// =============================================================================
// EVAL FINDING
// =============================================================================

export type EvalSeverity = "critical" | "major" | "minor" | "info";

export type EvalDimension =
  | "factuality"
  | "narrative"
  | "accessibility"
  | "wayfinding";

export interface EvalFinding {
  /** Unique rule ID (e.g., FACT-001, NAR-003, A11Y-007, WAY-002) */
  ruleId: string;
  /** Which dimension this belongs to */
  dimension: EvalDimension;
  /** Severity */
  severity: EvalSeverity;
  /** Human-readable description */
  description: string;
  /** Which stop(s) are affected (0-indexed), undefined = tour-level */
  affectedStops?: number[];
  /** Specific evidence (e.g., the offending text) */
  evidence?: string;
  /** Suggested remediation */
  remediation?: string;
}

// =============================================================================
// DIMENSION SCORE
// =============================================================================

export interface DimensionScore {
  dimension: EvalDimension;
  /** 0–100 score */
  score: number;
  /** Pass/fail based on threshold */
  passed: boolean;
  /** The threshold used */
  threshold: number;
  /** Breakdown of sub-metrics that compose this score */
  breakdown: SubMetric[];
  /** All findings for this dimension */
  findings: EvalFinding[];
}

export interface SubMetric {
  /** Sub-metric name (e.g., "provenance_grounding", "beat_completeness") */
  name: string;
  /** 0–100 score */
  score: number;
  /** Weight in the composite (0–1, must sum to 1 across all sub-metrics) */
  weight: number;
  /** Brief explanation */
  explanation: string;
}

// =============================================================================
// EVAL RESULT (per tour)
// =============================================================================

export interface TourEvalResult {
  /** Tour identifier (hashed) */
  tourId: string;
  /** Museum identifier */
  museumId: string;
  /** Museum name */
  museumName: string;
  /** When this eval was run */
  evaluatedAt: string;
  /** Overall pass/fail */
  passed: boolean;
  /** Overall composite score (0–100) */
  compositeScore: number;
  /** Per-dimension scores */
  dimensions: {
    factuality: DimensionScore;
    narrative: DimensionScore;
    accessibility: DimensionScore;
    wayfinding: DimensionScore;
  };
  /** Total finding counts by severity */
  severityCounts: Record<EvalSeverity, number>;
  /** Number of stops evaluated */
  stopCount: number;
}

// =============================================================================
// EVAL SNAPSHOT (for CI diffing)
// =============================================================================

export interface EvalSnapshot {
  /** Snapshot version */
  version: number;
  /** When generated */
  generatedAt: string;
  /** Git commit (if available) */
  gitCommit?: string;
  /** Total tours evaluated */
  tourCount: number;
  /** Aggregate results */
  aggregate: {
    /** Mean composite score across all tours */
    meanComposite: number;
    /** Per-dimension mean scores */
    dimensionMeans: Record<EvalDimension, number>;
    /** Total findings by severity */
    severityCounts: Record<EvalSeverity, number>;
    /** Pass rate (tours passing / total) */
    passRate: number;
  };
  /** Per-tour results */
  tours: TourEvalResult[];
  /** Fingerprinted finding IDs (for regression diff) */
  findingFingerprints: string[];
}

// =============================================================================
// REGRESSION DIFF
// =============================================================================

export interface EvalDiff {
  /** New findings not in baseline */
  newFindings: EvalFinding[];
  /** Findings fixed since baseline */
  fixedFindings: EvalFinding[];
  /** Score changes per dimension */
  scoreDeltas: Record<EvalDimension, number>;
  /** Overall composite delta */
  compositeDelta: number;
  /** Whether this diff blocks the deploy */
  blocksDeployment: boolean;
  /** Reason for blocking (if applicable) */
  blockReason?: string;
}

// =============================================================================
// THRESHOLDS
// =============================================================================

/** Default pass thresholds per dimension (0–100) */
export const EVAL_THRESHOLDS: Record<EvalDimension, number> = {
  factuality: 75,
  narrative: 70,
  accessibility: 80,
  wayfinding: 70,
};

/** Overall composite threshold */
export const COMPOSITE_THRESHOLD = 72;

/** Maximum allowed new critical findings before deploy is blocked */
export const MAX_NEW_CRITICAL_FINDINGS = 0;

/** Maximum allowed new major findings before deploy is blocked */
export const MAX_NEW_MAJOR_FINDINGS = 3;

/** Maximum allowed score regression (percentage points) before deploy is blocked */
export const MAX_SCORE_REGRESSION = 5;

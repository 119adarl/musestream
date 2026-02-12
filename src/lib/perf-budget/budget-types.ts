/**
 * =============================================================================
 * PERFORMANCE BUDGET TYPES — CI/CD enforcement for mobile-first experience
 * =============================================================================
 *
 * Strict performance gates that BLOCK merges when violated:
 *
 *   BUNDLE SIZE       JS/CSS/image budgets per route and total
 *   WEB VITALS        LCP, INP, CLS budgets (mobile-first thresholds)
 *   API LATENCY       p50/p95/p99 SLOs per endpoint category
 *   ALERTS            Failure notifications with remediation suggestions
 *
 * DESIGN:
 *   - Mobile-first: all thresholds target 3G/mid-tier Android
 *   - Zero regressions: any budget violation blocks the merge
 *   - Actionable: every violation includes a fix suggestion
 *   - Baseline-aware: compare against committed baseline for delta
 *
 * =============================================================================
 */

// =============================================================================
// METRIC CATEGORIES
// =============================================================================

export type MetricCategory =
  | "bundle_size"
  | "web_vitals"
  | "api_latency"
  | "resource_count";

export type Severity = "critical" | "warning" | "info";

/** Whether the check blocks the merge */
export type EnforcementLevel = "block" | "warn" | "info";

// =============================================================================
// BUNDLE SIZE
// =============================================================================

/** A single bundle/chunk entry */
export interface BundleEntry {
  /** File path or chunk name */
  name: string;
  /** Size in bytes (parsed, not gzipped) */
  sizeBytes: number;
  /** Gzipped size in bytes */
  gzipBytes: number;
  /** Brotli-compressed size in bytes (optional) */
  brotliBytes?: number;
  /** Whether this is a shared/common chunk */
  isShared: boolean;
  /** Route this chunk belongs to (null for shared) */
  route?: string;
}

/** Bundle size budget definition */
export interface BundleBudget {
  /** Budget ID */
  id: string;
  /** Human label */
  label: string;
  /** What this budget covers */
  scope: "total_js" | "total_css" | "route_js" | "route_css" | "initial_js" | "image" | "font";
  /** Route pattern (for route-scoped budgets) */
  routePattern?: string;
  /** Max allowed size in bytes (parsed) */
  maxBytes: number;
  /** Max allowed gzip size in bytes */
  maxGzipBytes: number;
  /** Enforcement level */
  enforcement: EnforcementLevel;
}

/** Result of checking a bundle budget */
export interface BundleCheckResult {
  budget: BundleBudget;
  /** Actual parsed size */
  actualBytes: number;
  /** Actual gzip size */
  actualGzipBytes: number;
  /** Whether parsed size is within budget */
  withinParsed: boolean;
  /** Whether gzip size is within budget */
  withinGzip: boolean;
  /** Overall pass */
  passed: boolean;
  /** Overage in bytes (0 if within budget) */
  overageBytes: number;
  /** Overage as percentage */
  overagePct: number;
}

// =============================================================================
// CORE WEB VITALS
// =============================================================================

/** Web Vitals metric types */
export type WebVitalMetric = "LCP" | "INP" | "CLS" | "FCP" | "TTFB" | "TBT";

/** A single web vitals measurement */
export interface WebVitalMeasurement {
  metric: WebVitalMetric;
  /** Value in the metric's native unit (ms for LCP/INP/FCP/TTFB/TBT, unitless for CLS) */
  value: number;
  /** Page/route measured */
  route: string;
  /** Device profile */
  device: "mobile" | "desktop";
  /** Whether from lab (Lighthouse) or field (CrUX) data */
  source: "lab" | "field";
}

/** Web Vitals budget definition */
export interface WebVitalsBudget {
  metric: WebVitalMetric;
  /** "Good" threshold (green) — values at or below are excellent */
  good: number;
  /** "Needs improvement" threshold — values above this are poor */
  poor: number;
  /** Budget target: must be at or below this value */
  budget: number;
  /** Unit for display */
  unit: "ms" | "score";
  /** Enforcement level */
  enforcement: EnforcementLevel;
  /** Device scope */
  device: "mobile" | "desktop" | "both";
}

/** Result of checking a web vitals budget */
export interface WebVitalsCheckResult {
  budget: WebVitalsBudget;
  /** Actual measurement */
  measurement: WebVitalMeasurement;
  /** "good" | "needs-improvement" | "poor" */
  rating: "good" | "needs-improvement" | "poor";
  /** Within budget? */
  passed: boolean;
  /** Delta from budget (negative = within, positive = over) */
  delta: number;
  /** Delta as percentage */
  deltaPct: number;
}

// =============================================================================
// API LATENCY SLOs
// =============================================================================

/** API endpoint category */
export type APICategory =
  | "tour_generation"
  | "tour_data"
  | "tts_synthesis"
  | "museum_data"
  | "auth"
  | "billing"
  | "search"
  | "static";

/** Percentile type */
export type Percentile = "p50" | "p75" | "p95" | "p99";

/** API latency measurement */
export interface APILatencyMeasurement {
  /** Endpoint path or pattern */
  endpoint: string;
  /** Category */
  category: APICategory;
  /** Latency values by percentile (ms) */
  latencies: Record<Percentile, number>;
  /** Sample count */
  sampleCount: number;
  /** Error rate (0-1) */
  errorRate: number;
  /** Time window of measurement */
  windowStart: string;
  windowEnd: string;
}

/** API latency SLO definition */
export interface APILatencySLO {
  /** SLO ID */
  id: string;
  /** API category */
  category: APICategory;
  /** Human label */
  label: string;
  /** Latency budgets by percentile (ms) */
  targets: Partial<Record<Percentile, number>>;
  /** Max acceptable error rate */
  maxErrorRate: number;
  /** Enforcement level */
  enforcement: EnforcementLevel;
}

/** Result of checking an API latency SLO */
export interface APILatencyCheckResult {
  slo: APILatencySLO;
  measurement: APILatencyMeasurement;
  /** Per-percentile results */
  percentileResults: Array<{
    percentile: Percentile;
    target: number;
    actual: number;
    passed: boolean;
    deltaMs: number;
  }>;
  /** Error rate check */
  errorRatePassed: boolean;
  /** Overall pass */
  passed: boolean;
}

// =============================================================================
// VIOLATIONS & REMEDIATION
// =============================================================================

/** A single performance budget violation */
export interface PerfViolation {
  /** Violation ID (unique per check run) */
  id: string;
  /** Which category */
  category: MetricCategory;
  /** Severity */
  severity: Severity;
  /** Enforcement level */
  enforcement: EnforcementLevel;
  /** Human-readable title */
  title: string;
  /** Detailed description */
  description: string;
  /** Current value (formatted) */
  actual: string;
  /** Budget/target value (formatted) */
  target: string;
  /** Overage amount (formatted) */
  overage: string;
  /** Affected route or endpoint */
  affected: string;
  /** Auto-generated remediation suggestion */
  remediation: string;
}

// =============================================================================
// GATE REPORT
// =============================================================================

/** Complete performance gate report */
export interface PerfGateReport {
  /** When the report was generated */
  generatedAt: Date;
  /** Git SHA (if available) */
  gitSha?: string;
  /** Git branch */
  gitBranch?: string;

  /** Overall pass/fail */
  passed: boolean;
  /** Block merge? */
  blockMerge: boolean;

  /** Bundle size results */
  bundleResults: BundleCheckResult[];
  /** Web Vitals results */
  webVitalsResults: WebVitalsCheckResult[];
  /** API latency results */
  apiLatencyResults: APILatencyCheckResult[];

  /** All violations */
  violations: PerfViolation[];

  /** Summary counts */
  summary: {
    totalChecks: number;
    passed: number;
    warnings: number;
    failures: number;
    blocked: number;
  };

  /** Comparison to baseline (if available) */
  baselineComparison?: BaselineComparison;
}

/** Comparison against a committed baseline */
export interface BaselineComparison {
  baselineDate: string;
  baselineSha?: string;
  /** Bundle size deltas */
  bundleDeltas: Array<{
    budgetId: string;
    label: string;
    baselineBytes: number;
    currentBytes: number;
    deltaBytes: number;
    deltaPct: number;
    direction: "increase" | "decrease" | "unchanged";
  }>;
  /** Web Vitals deltas */
  vitalDeltas: Array<{
    metric: WebVitalMetric;
    route: string;
    baselineValue: number;
    currentValue: number;
    delta: number;
    deltaPct: number;
    direction: "regression" | "improvement" | "unchanged";
  }>;
  /** API latency deltas */
  latencyDeltas: Array<{
    sloId: string;
    percentile: Percentile;
    baselineMs: number;
    currentMs: number;
    deltaMs: number;
    direction: "regression" | "improvement" | "unchanged";
  }>;
}

/** Serializable baseline snapshot (committed to repo) */
export interface PerfBaseline {
  generatedAt: string;
  gitSha?: string;
  bundles: Record<string, { parsedBytes: number; gzipBytes: number }>;
  webVitals: Record<string, { value: number; route: string; device: string }>;
  apiLatencies: Record<string, Record<Percentile, number>>;
}

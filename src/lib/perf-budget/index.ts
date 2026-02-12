/**
 * =============================================================================
 * PERFORMANCE BUDGET MODULE — CI/CD enforcement Public API
 * =============================================================================
 *
 * Mobile-first performance gates that block merges on violations:
 *   - Bundle size limits (JS/CSS/images/fonts)
 *   - Core Web Vitals budgets (LCP/INP/CLS/FCP/TTFB/TBT)
 *   - API latency SLOs (p50/p95/p99 + error rates)
 *   - Auto-generated remediation suggestions
 *
 * =============================================================================
 */

// Types
export type {
  MetricCategory,
  Severity,
  EnforcementLevel,
  BundleEntry,
  BundleBudget,
  BundleCheckResult,
  WebVitalMetric,
  WebVitalMeasurement,
  WebVitalsBudget,
  WebVitalsCheckResult,
  APICategory,
  Percentile,
  APILatencyMeasurement,
  APILatencySLO,
  APILatencyCheckResult,
  PerfViolation,
  PerfGateReport,
  BaselineComparison,
  PerfBaseline,
} from "./budget-types";

// Budget definitions
export {
  BUNDLE_BUDGETS,
  WEB_VITALS_BUDGETS,
  API_LATENCY_SLOS,
  getBundleBudget,
  getWebVitalsBudget,
  getAPISLO,
} from "./budgets";

// Bundle analyzer
export {
  checkBundleBudgets,
  bundleViolations,
  parseNextBuildOutput,
  formatBytes,
} from "./bundle-analyzer";

// Web Vitals checker
export {
  checkWebVitals,
  webVitalsViolations,
  parseLighthouseReport,
} from "./web-vitals-checker";

// API latency checker
export {
  checkAPILatency,
  apiLatencyViolations,
} from "./api-latency-checker";

// Remediation
export {
  applyRemediations,
  getRemediation,
} from "./remediation";

// Gate runner
export {
  runPerfGate,
  createBaseline,
  formatCIReport,
} from "./gate-runner";

export type { GateInput } from "./gate-runner";

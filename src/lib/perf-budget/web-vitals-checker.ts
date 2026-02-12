/**
 * =============================================================================
 * WEB VITALS CHECKER — LCP / INP / CLS / FCP / TTFB / TBT enforcement
 * =============================================================================
 *
 * Checks measurements against budgets and produces violations.
 * Supports both lab (Lighthouse) and field (CrUX) data.
 *
 * =============================================================================
 */

import type {
  WebVitalMeasurement,
  WebVitalsBudget,
  WebVitalsCheckResult,
  PerfViolation,
  WebVitalMetric,
} from "./budget-types";

import { WEB_VITALS_BUDGETS } from "./budgets";

// =============================================================================
// CHECK
// =============================================================================

/** Check a set of web vitals measurements against all budgets */
export function checkWebVitals(
  measurements: WebVitalMeasurement[],
  budgets: WebVitalsBudget[] = WEB_VITALS_BUDGETS,
): WebVitalsCheckResult[] {
  const results: WebVitalsCheckResult[] = [];

  for (const m of measurements) {
    const matchingBudgets = budgets.filter(
      (b) => b.metric === m.metric && (b.device === m.device || b.device === "both"),
    );

    for (const budget of matchingBudgets) {
      const passed = m.value <= budget.budget;
      const rating = rateValue(m.value, budget);
      const delta = m.value - budget.budget;
      const deltaPct = budget.budget > 0 ? (delta / budget.budget) * 100 : 0;

      results.push({
        budget,
        measurement: m,
        rating,
        passed,
        delta: Math.round(delta * 100) / 100,
        deltaPct: Math.round(deltaPct * 10) / 10,
      });
    }
  }

  return results;
}

function rateValue(
  value: number,
  budget: WebVitalsBudget,
): "good" | "needs-improvement" | "poor" {
  if (value <= budget.good) return "good";
  if (value <= budget.poor) return "needs-improvement";
  return "poor";
}

// =============================================================================
// VIOLATION GENERATOR
// =============================================================================

/** Convert web vitals check results into violations */
export function webVitalsViolations(results: WebVitalsCheckResult[]): PerfViolation[] {
  const violations: PerfViolation[] = [];

  for (const r of results) {
    if (r.passed) continue;

    const isPoor = r.rating === "poor";
    violations.push({
      id: `vitals-${r.budget.metric}-${r.measurement.device}-${r.measurement.route}`,
      category: "web_vitals",
      severity: isPoor ? "critical" : "warning",
      enforcement: r.budget.enforcement,
      title: `${r.budget.metric} exceeds budget on ${r.measurement.device}`,
      description: `${r.budget.metric} is ${formatVitalValue(r.measurement.value, r.budget)} on ${r.measurement.route} (${r.measurement.device}) — rated "${r.rating}"`,
      actual: formatVitalValue(r.measurement.value, r.budget),
      target: formatVitalValue(r.budget.budget, r.budget),
      overage: `+${formatVitalValue(r.delta, r.budget)} (+${r.deltaPct}%)`,
      affected: `${r.measurement.route} (${r.measurement.device})`,
      remediation: "", // Filled by remediation engine
    });
  }

  return violations;
}

// =============================================================================
// LIGHTHOUSE JSON PARSER
// =============================================================================

/** Parse Lighthouse JSON report into WebVitalMeasurement[] */
export function parseLighthouseReport(
  report: LighthouseReport,
  route: string,
  device: "mobile" | "desktop" = "mobile",
): WebVitalMeasurement[] {
  const measurements: WebVitalMeasurement[] = [];
  const audits = report.audits ?? {};

  const metricMap: Array<[string, WebVitalMetric]> = [
    ["largest-contentful-paint", "LCP"],
    ["interaction-to-next-paint", "INP"],
    ["cumulative-layout-shift", "CLS"],
    ["first-contentful-paint", "FCP"],
    ["server-response-time", "TTFB"],
    ["total-blocking-time", "TBT"],
  ];

  for (const [auditId, metric] of metricMap) {
    const audit = audits[auditId];
    if (audit && typeof audit.numericValue === "number") {
      measurements.push({
        metric,
        value: metric === "CLS"
          ? Math.round(audit.numericValue * 1000) / 1000 // CLS: keep 3 decimal places
          : Math.round(audit.numericValue),               // Others: round to ms
        route,
        device,
        source: "lab",
      });
    }
  }

  return measurements;
}

/** Simplified Lighthouse report shape */
export interface LighthouseReport {
  audits?: Record<string, { numericValue?: number; score?: number }>;
}

// =============================================================================
// UTILS
// =============================================================================

function formatVitalValue(value: number, budget: WebVitalsBudget): string {
  if (budget.unit === "score") return value.toFixed(3);
  if (value >= 1000) return `${(value / 1000).toFixed(2)}s`;
  return `${Math.round(value)}ms`;
}

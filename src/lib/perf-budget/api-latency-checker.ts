/**
 * =============================================================================
 * API LATENCY CHECKER — SLO enforcement for API endpoints
 * =============================================================================
 *
 * Checks p50/p75/p95/p99 latencies and error rates against SLO targets.
 *
 * =============================================================================
 */

import type {
  APILatencyMeasurement,
  APILatencySLO,
  APILatencyCheckResult,
  Percentile,
  PerfViolation,
} from "./budget-types";

import { API_LATENCY_SLOS } from "./budgets";

// =============================================================================
// CHECK
// =============================================================================

/** Check a set of API latency measurements against SLOs */
export function checkAPILatency(
  measurements: APILatencyMeasurement[],
  slos: APILatencySLO[] = API_LATENCY_SLOS,
): APILatencyCheckResult[] {
  const results: APILatencyCheckResult[] = [];

  for (const m of measurements) {
    const matchingSLO = slos.find((s) => s.category === m.category);
    if (!matchingSLO) continue;

    const percentileResults: APILatencyCheckResult["percentileResults"] = [];
    let allPassed = true;

    for (const [pct, target] of Object.entries(matchingSLO.targets) as [Percentile, number][]) {
      const actual = m.latencies[pct];
      if (actual === undefined) continue;

      const passed = actual <= target;
      if (!passed) allPassed = false;

      percentileResults.push({
        percentile: pct,
        target,
        actual,
        passed,
        deltaMs: Math.round(actual - target),
      });
    }

    const errorRatePassed = m.errorRate <= matchingSLO.maxErrorRate;
    if (!errorRatePassed) allPassed = false;

    results.push({
      slo: matchingSLO,
      measurement: m,
      percentileResults,
      errorRatePassed,
      passed: allPassed,
    });
  }

  return results;
}

// =============================================================================
// VIOLATION GENERATOR
// =============================================================================

/** Convert API latency check results into violations */
export function apiLatencyViolations(results: APILatencyCheckResult[]): PerfViolation[] {
  const violations: PerfViolation[] = [];

  for (const r of results) {
    // Percentile violations
    for (const pr of r.percentileResults) {
      if (pr.passed) continue;

      const isCritical = pr.deltaMs > pr.target * 0.5; // >50% over target
      violations.push({
        id: `api-${r.slo.id}-${pr.percentile}`,
        category: "api_latency",
        severity: isCritical ? "critical" : "warning",
        enforcement: r.slo.enforcement,
        title: `${r.slo.label} ${pr.percentile} exceeds SLO`,
        description: `${r.slo.label} ${pr.percentile}: ${pr.actual}ms exceeds ${pr.target}ms target by ${pr.deltaMs}ms`,
        actual: `${pr.actual}ms`,
        target: `${pr.target}ms`,
        overage: `+${pr.deltaMs}ms`,
        affected: `${r.measurement.endpoint} (${r.slo.category})`,
        remediation: "",
      });
    }

    // Error rate violation
    if (!r.errorRatePassed) {
      violations.push({
        id: `api-${r.slo.id}-error-rate`,
        category: "api_latency",
        severity: "critical",
        enforcement: r.slo.enforcement,
        title: `${r.slo.label} error rate exceeds SLO`,
        description: `${r.slo.label} error rate: ${(r.measurement.errorRate * 100).toFixed(2)}% exceeds ${(r.slo.maxErrorRate * 100).toFixed(2)}% target`,
        actual: `${(r.measurement.errorRate * 100).toFixed(2)}%`,
        target: `${(r.slo.maxErrorRate * 100).toFixed(2)}%`,
        overage: `+${((r.measurement.errorRate - r.slo.maxErrorRate) * 100).toFixed(2)}pp`,
        affected: `${r.measurement.endpoint} (${r.slo.category})`,
        remediation: "",
      });
    }
  }

  return violations;
}

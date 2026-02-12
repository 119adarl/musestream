/**
 * =============================================================================
 * GATE RUNNER — Orchestrate all perf checks, report, and pass/fail decision
 * =============================================================================
 *
 * Entry point for CI:
 *   1. Collect measurements (bundle, vitals, API latency)
 *   2. Run all checks against budgets
 *   3. Generate violations with remediations
 *   4. Compare to baseline for delta reporting
 *   5. Produce formatted CI output
 *   6. Return exit code (0 = pass, 1 = blocked)
 *
 * =============================================================================
 */

import type {
  BundleEntry,
  WebVitalMeasurement,
  APILatencyMeasurement,
  PerfGateReport,
  PerfViolation,
  PerfBaseline,
  BaselineComparison,
  BundleCheckResult,
  WebVitalsCheckResult,
  APILatencyCheckResult,
  Percentile,
} from "./budget-types";

import { BUNDLE_BUDGETS, WEB_VITALS_BUDGETS, API_LATENCY_SLOS } from "./budgets";
import { checkBundleBudgets, bundleViolations } from "./bundle-analyzer";
import { checkWebVitals, webVitalsViolations } from "./web-vitals-checker";
import { checkAPILatency, apiLatencyViolations } from "./api-latency-checker";
import { applyRemediations } from "./remediation";
import { formatBytes } from "./bundle-analyzer";

// =============================================================================
// GATE INPUT
// =============================================================================

export interface GateInput {
  /** Bundle entries from build */
  bundles?: BundleEntry[];
  /** Web Vitals measurements */
  webVitals?: WebVitalMeasurement[];
  /** API latency measurements */
  apiLatency?: APILatencyMeasurement[];
  /** Previous baseline for comparison */
  baseline?: PerfBaseline;
  /** Git metadata */
  gitSha?: string;
  gitBranch?: string;
}

// =============================================================================
// GATE RUNNER
// =============================================================================

/** Run all performance budget checks and produce a report */
export function runPerfGate(input: GateInput): PerfGateReport {
  const now = new Date();

  // Run checks
  const bundleResults = input.bundles
    ? checkBundleBudgets(input.bundles)
    : [];
  const webVitalsResults = input.webVitals
    ? checkWebVitals(input.webVitals)
    : [];
  const apiLatencyResults = input.apiLatency
    ? checkAPILatency(input.apiLatency)
    : [];

  // Collect violations
  let violations: PerfViolation[] = [
    ...bundleViolations(bundleResults),
    ...webVitalsViolations(webVitalsResults),
    ...apiLatencyViolations(apiLatencyResults),
  ];

  // Apply remediations
  violations = applyRemediations(violations);

  // Determine pass/fail
  const blockingViolations = violations.filter((v) => v.enforcement === "block");
  const blockMerge = blockingViolations.length > 0;
  const passed = violations.length === 0;

  // Summary
  const allResults = [
    ...bundleResults.map((r) => r.passed),
    ...webVitalsResults.map((r) => r.passed),
    ...apiLatencyResults.map((r) => r.passed),
  ];
  const summary = {
    totalChecks: allResults.length,
    passed: allResults.filter(Boolean).length,
    warnings: violations.filter((v) => v.enforcement === "warn").length,
    failures: violations.length,
    blocked: blockingViolations.length,
  };

  // Baseline comparison
  const baselineComparison = input.baseline
    ? compareToBaseline(input.baseline, bundleResults, webVitalsResults, apiLatencyResults)
    : undefined;

  return {
    generatedAt: now,
    gitSha: input.gitSha,
    gitBranch: input.gitBranch,
    passed,
    blockMerge,
    bundleResults,
    webVitalsResults,
    apiLatencyResults,
    violations,
    summary,
    baselineComparison,
  };
}

// =============================================================================
// BASELINE COMPARISON
// =============================================================================

function compareToBaseline(
  baseline: PerfBaseline,
  bundleResults: BundleCheckResult[],
  vitalsResults: WebVitalsCheckResult[],
  latencyResults: APILatencyCheckResult[],
): BaselineComparison {
  const bundleDeltas: BaselineComparison["bundleDeltas"] = [];
  for (const r of bundleResults) {
    const bKey = r.budget.id;
    const base = baseline.bundles?.[bKey];
    if (!base) continue;
    const deltaBytes = r.actualBytes - base.parsedBytes;
    const deltaPct = base.parsedBytes > 0 ? (deltaBytes / base.parsedBytes) * 100 : 0;
    bundleDeltas.push({
      budgetId: bKey,
      label: r.budget.label,
      baselineBytes: base.parsedBytes,
      currentBytes: r.actualBytes,
      deltaBytes,
      deltaPct: Math.round(deltaPct * 10) / 10,
      direction: deltaBytes > 0 ? "increase" : deltaBytes < 0 ? "decrease" : "unchanged",
    });
  }

  const vitalDeltas: BaselineComparison["vitalDeltas"] = [];
  for (const r of vitalsResults) {
    const vKey = `${r.budget.metric}-${r.measurement.device}-${r.measurement.route}`;
    const base = baseline.webVitals?.[vKey];
    if (!base) continue;
    const delta = r.measurement.value - base.value;
    const deltaPct = base.value > 0 ? (delta / base.value) * 100 : 0;
    vitalDeltas.push({
      metric: r.budget.metric,
      route: r.measurement.route,
      baselineValue: base.value,
      currentValue: r.measurement.value,
      delta: Math.round(delta * 100) / 100,
      deltaPct: Math.round(deltaPct * 10) / 10,
      direction: delta > 10 ? "regression" : delta < -10 ? "improvement" : "unchanged",
    });
  }

  const latencyDeltas: BaselineComparison["latencyDeltas"] = [];
  for (const r of latencyResults) {
    const baseLatencies = baseline.apiLatencies?.[r.slo.id];
    if (!baseLatencies) continue;
    for (const pr of r.percentileResults) {
      const basePct = baseLatencies[pr.percentile];
      if (basePct === undefined) continue;
      latencyDeltas.push({
        sloId: r.slo.id,
        percentile: pr.percentile,
        baselineMs: basePct,
        currentMs: pr.actual,
        deltaMs: pr.actual - basePct,
        direction: pr.actual > basePct + 50 ? "regression" : pr.actual < basePct - 50 ? "improvement" : "unchanged",
      });
    }
  }

  return {
    baselineDate: baseline.generatedAt,
    baselineSha: baseline.gitSha,
    bundleDeltas,
    vitalDeltas,
    latencyDeltas,
  };
}

// =============================================================================
// BASELINE SNAPSHOT
// =============================================================================

/** Create a baseline snapshot from current results */
export function createBaseline(
  report: PerfGateReport,
  gitSha?: string,
): PerfBaseline {
  const bundles: PerfBaseline["bundles"] = {};
  for (const r of report.bundleResults) {
    bundles[r.budget.id] = { parsedBytes: r.actualBytes, gzipBytes: r.actualGzipBytes };
  }

  const webVitals: PerfBaseline["webVitals"] = {};
  for (const r of report.webVitalsResults) {
    const key = `${r.budget.metric}-${r.measurement.device}-${r.measurement.route}`;
    webVitals[key] = {
      value: r.measurement.value,
      route: r.measurement.route,
      device: r.measurement.device,
    };
  }

  const apiLatencies: PerfBaseline["apiLatencies"] = {};
  for (const r of report.apiLatencyResults) {
    const latencies: Record<string, number> = {};
    for (const pr of r.percentileResults) {
      latencies[pr.percentile] = pr.actual;
    }
    apiLatencies[r.slo.id] = latencies as Record<Percentile, number>;
  }

  return {
    generatedAt: new Date().toISOString(),
    gitSha,
    bundles,
    webVitals,
    apiLatencies,
  };
}

// =============================================================================
// CI OUTPUT FORMATTER
// =============================================================================

/** Format the report as CI-friendly console output */
export function formatCIReport(report: PerfGateReport): string {
  const lines: string[] = [];
  const divider = "═".repeat(65);

  lines.push(divider);
  lines.push("  PERFORMANCE BUDGET GATE");
  lines.push(divider);
  lines.push("");

  if (report.gitSha) lines.push(`  Git SHA:    ${report.gitSha.slice(0, 8)}`);
  if (report.gitBranch) lines.push(`  Branch:     ${report.gitBranch}`);
  lines.push(`  Timestamp:  ${report.generatedAt.toISOString()}`);
  lines.push("");

  // Summary
  const icon = report.blockMerge ? "BLOCKED" : report.passed ? "PASSED" : "WARNING";
  lines.push(`  Result: ${icon}`);
  lines.push(`  Checks: ${report.summary.passed}/${report.summary.totalChecks} passed`);
  if (report.summary.warnings > 0) lines.push(`  Warnings: ${report.summary.warnings}`);
  if (report.summary.blocked > 0) lines.push(`  Blocking: ${report.summary.blocked}`);
  lines.push("");

  // Bundle results
  if (report.bundleResults.length > 0) {
    lines.push("── Bundle Size ────────────────────────────────────────────");
    for (const r of report.bundleResults) {
      const status = r.passed ? "PASS" : "FAIL";
      lines.push(
        `  [${status}] ${r.budget.label}: ${formatBytes(r.actualBytes)} / ${formatBytes(r.budget.maxBytes)} (gzip: ${formatBytes(r.actualGzipBytes)})`,
      );
    }
    lines.push("");
  }

  // Web Vitals results
  if (report.webVitalsResults.length > 0) {
    lines.push("── Core Web Vitals ────────────────────────────────────────");
    for (const r of report.webVitalsResults) {
      const status = r.passed ? "PASS" : "FAIL";
      const val = r.budget.unit === "score"
        ? r.measurement.value.toFixed(3)
        : `${r.measurement.value}ms`;
      const target = r.budget.unit === "score"
        ? r.budget.budget.toFixed(3)
        : `${r.budget.budget}ms`;
      lines.push(
        `  [${status}] ${r.budget.metric} (${r.measurement.device}): ${val} / ${target} — ${r.rating}`,
      );
    }
    lines.push("");
  }

  // API latency results
  if (report.apiLatencyResults.length > 0) {
    lines.push("── API Latency SLOs ───────────────────────────────────────");
    for (const r of report.apiLatencyResults) {
      const status = r.passed ? "PASS" : "FAIL";
      const pctSummary = r.percentileResults
        .map((p) => `${p.percentile}=${p.actual}ms`)
        .join(", ");
      lines.push(`  [${status}] ${r.slo.label}: ${pctSummary}`);
    }
    lines.push("");
  }

  // Violations with remediations
  if (report.violations.length > 0) {
    lines.push("── Violations ─────────────────────────────────────────────");
    for (const v of report.violations) {
      const blockTag = v.enforcement === "block" ? " [BLOCKS MERGE]" : "";
      lines.push(`  ${v.severity.toUpperCase()}: ${v.title}${blockTag}`);
      lines.push(`    Actual: ${v.actual} | Target: ${v.target} | Overage: ${v.overage}`);
      lines.push(`    Affected: ${v.affected}`);
      if (v.remediation) {
        lines.push("    Remediation:");
        for (const line of v.remediation.split("\n")) {
          lines.push(`      ${line}`);
        }
      }
      lines.push("");
    }
  }

  // Baseline comparison
  if (report.baselineComparison) {
    const bc = report.baselineComparison;
    const regressions = [
      ...bc.bundleDeltas.filter((d) => d.direction === "increase"),
      ...bc.vitalDeltas.filter((d) => d.direction === "regression"),
      ...bc.latencyDeltas.filter((d) => d.direction === "regression"),
    ];

    if (regressions.length > 0) {
      lines.push("── Regressions vs. Baseline ───────────────────────────────");
      for (const d of bc.bundleDeltas.filter((d) => d.direction === "increase")) {
        lines.push(`  Bundle: ${d.label} +${formatBytes(d.deltaBytes)} (+${d.deltaPct}%)`);
      }
      for (const d of bc.vitalDeltas.filter((d) => d.direction === "regression")) {
        lines.push(`  Vital: ${d.metric} on ${d.route} +${d.delta} (+${d.deltaPct}%)`);
      }
      for (const d of bc.latencyDeltas.filter((d) => d.direction === "regression")) {
        lines.push(`  Latency: ${d.sloId} ${d.percentile} +${d.deltaMs}ms`);
      }
      lines.push("");
    }
  }

  lines.push(divider);
  if (report.blockMerge) {
    lines.push("  MERGE BLOCKED — Fix violations above before merging.");
  } else if (!report.passed) {
    lines.push("  WARNINGS DETECTED — Consider fixing before shipping.");
  } else {
    lines.push("  ALL PERFORMANCE BUDGETS MET");
  }
  lines.push(divider);

  return lines.join("\n");
}

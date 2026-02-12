/**
 * =============================================================================
 * EVAL HARNESS — Orchestrates all four evaluation dimensions
 * =============================================================================
 *
 * Runs factuality, narrative, accessibility, and wayfinding evals against
 * one or more scripted tours. Produces:
 *   - Per-tour eval results with composite scores
 *   - An aggregate snapshot for CI diffing
 *   - Regression detection against a baseline snapshot
 *   - Deploy block decision
 *
 * =============================================================================
 */

import type { ScriptedTour } from "../../tour-scriptwriter";
import type {
  TourEvalResult,
  EvalSnapshot,
  EvalDiff,
  EvalDimension,
  EvalSeverity,
  EvalFinding,
} from "./tour-eval-types";
import {
  EVAL_THRESHOLDS,
  COMPOSITE_THRESHOLD,
  MAX_NEW_CRITICAL_FINDINGS,
  MAX_NEW_MAJOR_FINDINGS,
  MAX_SCORE_REGRESSION,
} from "./tour-eval-types";
import { evaluateFactuality } from "./factuality-eval";
import { evaluateNarrative } from "./narrative-eval";
import { evaluateAccessibility } from "./accessibility-eval";
import { evaluateWayfinding } from "./wayfinding-eval";

// =============================================================================
// CORE EVAL FUNCTION
// =============================================================================

/**
 * Evaluate a single scripted tour across all four dimensions.
 */
export function evaluateTour(
  tour: ScriptedTour,
  tourId: string,
  museumId: string,
  museumName: string,
): TourEvalResult {
  const factuality = evaluateFactuality(tour);
  const narrative = evaluateNarrative(tour);
  const accessibility = evaluateAccessibility(tour);
  const wayfinding = evaluateWayfinding(tour);

  // Weighted composite (factuality is most critical)
  const compositeScore = Math.round(
    factuality.score * 0.30 +
    narrative.score * 0.30 +
    accessibility.score * 0.20 +
    wayfinding.score * 0.20,
  );

  const allFindings = [
    ...factuality.findings,
    ...narrative.findings,
    ...accessibility.findings,
    ...wayfinding.findings,
  ];

  const severityCounts = countSeverities(allFindings);

  const dimensionsPassed =
    factuality.passed &&
    narrative.passed &&
    accessibility.passed &&
    wayfinding.passed;

  return {
    tourId,
    museumId,
    museumName,
    evaluatedAt: new Date().toISOString(),
    passed: dimensionsPassed && compositeScore >= COMPOSITE_THRESHOLD,
    compositeScore,
    dimensions: {
      factuality,
      narrative,
      accessibility,
      wayfinding,
    },
    severityCounts,
    stopCount: tour.stops.length,
  };
}

/**
 * Evaluate multiple tours and produce an aggregate snapshot.
 */
export function evaluateBatch(
  tours: Array<{ tour: ScriptedTour; tourId: string; museumId: string; museumName: string }>,
  gitCommit?: string,
): EvalSnapshot {
  const results = tours.map((t) =>
    evaluateTour(t.tour, t.tourId, t.museumId, t.museumName),
  );

  const tourCount = results.length;

  // Aggregate scores
  const meanComposite = tourCount > 0
    ? Math.round(results.reduce((s, r) => s + r.compositeScore, 0) / tourCount)
    : 0;

  const dimensionMeans: Record<EvalDimension, number> = {
    factuality: mean(results.map((r) => r.dimensions.factuality.score)),
    narrative: mean(results.map((r) => r.dimensions.narrative.score)),
    accessibility: mean(results.map((r) => r.dimensions.accessibility.score)),
    wayfinding: mean(results.map((r) => r.dimensions.wayfinding.score)),
  };

  const allFindings = results.flatMap((r) => [
    ...r.dimensions.factuality.findings,
    ...r.dimensions.narrative.findings,
    ...r.dimensions.accessibility.findings,
    ...r.dimensions.wayfinding.findings,
  ]);

  const passRate = tourCount > 0
    ? Math.round((results.filter((r) => r.passed).length / tourCount) * 100) / 100
    : 0;

  const fingerprints = allFindings.map(fingerprintFinding);

  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    gitCommit,
    tourCount,
    aggregate: {
      meanComposite,
      dimensionMeans,
      severityCounts: countSeverities(allFindings),
      passRate,
    },
    tours: results,
    findingFingerprints: [...new Set(fingerprints)].sort(),
  };
}

// =============================================================================
// REGRESSION DIFFING
// =============================================================================

/**
 * Diff a current snapshot against a baseline to detect regressions.
 */
export function diffSnapshots(
  current: EvalSnapshot,
  baseline: EvalSnapshot,
): EvalDiff {
  const currentFPs = new Set(current.findingFingerprints);
  const baselineFPs = new Set(baseline.findingFingerprints);

  // New findings not in baseline
  const newFPs = [...currentFPs].filter((fp) => !baselineFPs.has(fp));
  // Fixed findings
  const fixedFPs = [...baselineFPs].filter((fp) => !currentFPs.has(fp));

  // Collect actual finding objects for new findings
  const allCurrentFindings = current.tours.flatMap((t) => [
    ...t.dimensions.factuality.findings,
    ...t.dimensions.narrative.findings,
    ...t.dimensions.accessibility.findings,
    ...t.dimensions.wayfinding.findings,
  ]);

  const allBaselineFindings = baseline.tours.flatMap((t) => [
    ...t.dimensions.factuality.findings,
    ...t.dimensions.narrative.findings,
    ...t.dimensions.accessibility.findings,
    ...t.dimensions.wayfinding.findings,
  ]);

  const newFindings = allCurrentFindings.filter(
    (f) => newFPs.includes(fingerprintFinding(f)),
  );
  const fixedFindings = allBaselineFindings.filter(
    (f) => fixedFPs.includes(fingerprintFinding(f)),
  );

  // Score deltas
  const scoreDeltas: Record<EvalDimension, number> = {
    factuality: current.aggregate.dimensionMeans.factuality - baseline.aggregate.dimensionMeans.factuality,
    narrative: current.aggregate.dimensionMeans.narrative - baseline.aggregate.dimensionMeans.narrative,
    accessibility: current.aggregate.dimensionMeans.accessibility - baseline.aggregate.dimensionMeans.accessibility,
    wayfinding: current.aggregate.dimensionMeans.wayfinding - baseline.aggregate.dimensionMeans.wayfinding,
  };

  const compositeDelta = current.aggregate.meanComposite - baseline.aggregate.meanComposite;

  // Block decision
  const newCriticals = newFindings.filter((f) => f.severity === "critical").length;
  const newMajors = newFindings.filter((f) => f.severity === "major").length;

  let blocksDeployment = false;
  let blockReason: string | undefined;

  if (newCriticals > MAX_NEW_CRITICAL_FINDINGS) {
    blocksDeployment = true;
    blockReason = `${newCriticals} new CRITICAL finding(s) (max: ${MAX_NEW_CRITICAL_FINDINGS})`;
  } else if (newMajors > MAX_NEW_MAJOR_FINDINGS) {
    blocksDeployment = true;
    blockReason = `${newMajors} new MAJOR finding(s) (max: ${MAX_NEW_MAJOR_FINDINGS})`;
  } else if (compositeDelta < -MAX_SCORE_REGRESSION) {
    blocksDeployment = true;
    blockReason = `Composite score regressed by ${Math.abs(Math.round(compositeDelta))} points (max: ${MAX_SCORE_REGRESSION})`;
  }

  // Check per-dimension regressions
  for (const [dim, delta] of Object.entries(scoreDeltas)) {
    if (delta < -MAX_SCORE_REGRESSION && !blocksDeployment) {
      blocksDeployment = true;
      blockReason = `${dim} score regressed by ${Math.abs(Math.round(delta))} points (max: ${MAX_SCORE_REGRESSION})`;
    }
  }

  return {
    newFindings,
    fixedFindings,
    scoreDeltas,
    compositeDelta,
    blocksDeployment,
    blockReason,
  };
}

// =============================================================================
// FORMATTING
// =============================================================================

/**
 * Format a tour eval result as a human-readable report.
 */
export function formatEvalReport(result: TourEvalResult): string {
  const lines: string[] = [];
  const status = result.passed ? "PASS" : "FAIL";

  lines.push(`╔═══════════════════════════════════════════════════════╗`);
  lines.push(`║  TOUR EVAL: ${result.museumName.slice(0, 40).padEnd(40)} ║`);
  lines.push(`╚═══════════════════════════════════════════════════════╝`);
  lines.push(``);
  lines.push(`  Status: ${status}  |  Composite: ${result.compositeScore}/100  |  Stops: ${result.stopCount}`);
  lines.push(``);

  for (const dim of ["factuality", "narrative", "accessibility", "wayfinding"] as EvalDimension[]) {
    const d = result.dimensions[dim];
    const icon = d.passed ? "✓" : "✗";
    lines.push(`  ${icon} ${dim.padEnd(15)} ${String(d.score).padStart(3)}/100 (threshold: ${d.threshold})`);
    for (const sub of d.breakdown) {
      lines.push(`      ${sub.name.padEnd(25)} ${String(sub.score).padStart(3)} × ${sub.weight}`);
    }
  }

  const criticals = result.severityCounts.critical || 0;
  const majors = result.severityCounts.major || 0;
  const minors = result.severityCounts.minor || 0;

  lines.push(``);
  lines.push(`  Findings: ${criticals} critical, ${majors} major, ${minors} minor`);

  if (criticals > 0) {
    lines.push(``);
    lines.push(`  CRITICAL FINDINGS:`);
    for (const dim of ["factuality", "narrative", "accessibility", "wayfinding"] as EvalDimension[]) {
      for (const f of result.dimensions[dim].findings.filter((ff) => ff.severity === "critical")) {
        lines.push(`    [${f.ruleId}] ${f.description}`);
      }
    }
  }

  lines.push(``);
  return lines.join("\n");
}

/**
 * Format a diff report for CI output.
 */
export function formatDiffReport(diff: EvalDiff): string {
  const lines: string[] = [];

  lines.push(`── Eval Regression Report ──────────────────────────────`);
  lines.push(`  Composite delta: ${diff.compositeDelta >= 0 ? "+" : ""}${Math.round(diff.compositeDelta)}`);

  for (const [dim, delta] of Object.entries(diff.scoreDeltas)) {
    const sign = delta >= 0 ? "+" : "";
    lines.push(`  ${dim.padEnd(15)} ${sign}${Math.round(delta)}`);
  }

  lines.push(``);
  lines.push(`  New findings:   ${diff.newFindings.length}`);
  lines.push(`  Fixed findings: ${diff.fixedFindings.length}`);

  if (diff.blocksDeployment) {
    lines.push(``);
    lines.push(`  ⛔ DEPLOY BLOCKED: ${diff.blockReason}`);
  } else {
    lines.push(``);
    lines.push(`  ✅ No regressions detected — deploy allowed`);
  }

  if (diff.newFindings.length > 0) {
    lines.push(``);
    lines.push(`  New findings:`);
    for (const f of diff.newFindings.slice(0, 10)) {
      lines.push(`    [${f.ruleId}] ${f.severity.toUpperCase()}: ${f.description}`);
    }
    if (diff.newFindings.length > 10) {
      lines.push(`    ... and ${diff.newFindings.length - 10} more`);
    }
  }

  return lines.join("\n");
}

// =============================================================================
// HELPERS
// =============================================================================

function countSeverities(findings: EvalFinding[]): Record<EvalSeverity, number> {
  const counts: Record<EvalSeverity, number> = { critical: 0, major: 0, minor: 0, info: 0 };
  for (const f of findings) {
    counts[f.severity] = (counts[f.severity] || 0) + 1;
  }
  return counts;
}

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);
}

/**
 * Create a deterministic fingerprint for a finding (for regression diffing).
 */
export function fingerprintFinding(f: EvalFinding): string {
  const parts = [f.ruleId, f.dimension, f.severity, f.description.slice(0, 80)];
  if (f.affectedStops) parts.push(`stops:${f.affectedStops.join(",")}`);

  // Simple hash
  let hash = 0;
  const str = parts.join("|");
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return `${f.ruleId}-${Math.abs(hash).toString(36)}`;
}

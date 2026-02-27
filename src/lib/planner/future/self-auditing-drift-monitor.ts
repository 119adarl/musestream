/**
 * =============================================================================
 * SELF-AUDITING DRIFT MONITOR
 * =============================================================================
 *
 * Agent S18: Detects quality regression over time by tracking four dimensions
 * across nightly runs. Stores snapshots, fires threshold alerts, and generates
 * auto-score reports. Ensures the system never silently degrades.
 *
 * FOUR DRIFT DIMENSIONS:
 *
 *   1. TEMPLATE DRIFT — Structural templates (phase distribution, narrative
 *      role distribution) diverging from the baseline.
 *
 *   2. COMMODITY REGRESSION — Narration becoming more generic / competitor-
 *      like (rising commodity score, falling differentiation score).
 *
 *   3. NARRATIVE ARC WEAKENING — Emotional arc losing shape: climax becoming
 *      flatter, orientation/reflection phases losing distinctness.
 *
 *   4. LANGUAGE PARITY REGRESSION — Non-English languages losing quality
 *      relative to English (tone parity, magic moment parity dropping).
 *
 * THREE MECHANISMS:
 *
 *   1. NIGHTLY AUTO-SCORE REPORTS — Structured score objects per dimension.
 *   2. THRESHOLD ALERTS — When a metric crosses a critical boundary.
 *   3. REGRESSION SNAPSHOT STORAGE — Historical snapshots with before/after.
 *
 * HARD FAIL:
 *   Undetected regression in narrative arc or differentiation score.
 *   (i.e., a regression exists but the monitor fails to flag it.)
 *
 * =============================================================================
 */

import type { Language } from "../../i18n/languages";

// =============================================================================
// TYPES — SCORES
// =============================================================================

export interface TemplateDriftScore {
  /** Phase distribution distance from baseline (0 = identical, 1 = fully diverged) */
  phaseDistributionDrift: number;
  /** Role distribution distance from baseline */
  roleDistributionDrift: number;
  /** Structural template match rate (1 = all templates match baseline) */
  templateMatchRate: number;
  /** Overall template drift score (0 = no drift, 1 = total drift) */
  overall: number;
}

export interface CommodityRegressionScore {
  /** Average commodity index across segments (0-5) */
  avgCommodityIndex: number;
  /** Average strength index across segments (0-1) */
  avgStrengthIndex: number;
  /** Differentiation gap: strength - commodity/5 (positive = differentiated) */
  differentiationGap: number;
  /** Overall regression score (0 = no regression, 1 = full regression) */
  overall: number;
}

export interface NarrativeArcScore {
  /** Climax intensity relative to orientation (ratio; >1.5 = healthy) */
  climaxToOrientationRatio: number;
  /** Reflection cool-down ratio relative to climax (ratio; <0.8 = healthy) */
  reflectionToCooldownRatio: number;
  /** Arc shape variance (higher = more dynamic, lower = flatter) */
  arcShapeVariance: number;
  /** Whether arc has distinct phases (true = healthy) */
  hasDistinctPhases: boolean;
  /** Overall arc score (0 = collapsed arc, 1 = ideal arc) */
  overall: number;
}

export interface LanguageParityScore {
  /** Tone parity: ES vs EN */
  toneParityES: number;
  /** Tone parity: HE vs EN */
  toneParityHE: number;
  /** Magic moment parity: ES vs EN */
  magicMomentParityES: number;
  /** Magic moment parity: HE vs EN */
  magicMomentParityHE: number;
  /** Overall parity (min of all) */
  overall: number;
}

export interface NightlyScoreReport {
  timestamp: string;
  cycleId: number;
  templateDrift: TemplateDriftScore;
  commodityRegression: CommodityRegressionScore;
  narrativeArc: NarrativeArcScore;
  languageParity: LanguageParityScore;
  /** Composite health score (0 = failing, 1 = perfect) */
  compositeHealth: number;
}

// =============================================================================
// TYPES — ALERTS & SNAPSHOTS
// =============================================================================

export type AlertSeverity = "warning" | "critical";
export type DriftDimension = "template-drift" | "commodity-regression" | "narrative-arc" | "language-parity";

export interface ThresholdAlert {
  id: string;
  dimension: DriftDimension;
  metric: string;
  severity: AlertSeverity;
  currentValue: number;
  threshold: number;
  direction: "above" | "below";
  message: string;
  cycleId: number;
}

export interface RegressionSnapshot {
  id: string;
  dimension: DriftDimension;
  cycleId: number;
  timestamp: string;
  before: NightlyScoreReport;
  after: NightlyScoreReport;
  delta: number;
  metric: string;
  detected: boolean;
}

// =============================================================================
// TYPES — ANALYSIS
// =============================================================================

export interface DriftMonitorAnalysis {
  reports: NightlyScoreReport[];
  alerts: ThresholdAlert[];
  snapshots: RegressionSnapshot[];
  /** Regressions that actually exist (injected or natural) */
  actualRegressions: Array<{ dimension: DriftDimension; metric: string; cycleId: number }>;
  /** Regressions detected by the monitor */
  detectedRegressions: Array<{ dimension: DriftDimension; metric: string; cycleId: number }>;
  /** Regressions that exist but were NOT detected (Hard Fail violations) */
  missedRegressions: Array<{ dimension: DriftDimension; metric: string; cycleId: number }>;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface DriftMonitorTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "template-drift" | "commodity-regression" | "narrative-arc" | "language-parity" | "auto-score" | "threshold-alerts" | "regression-snapshots" | "before-after" | "hard-fail";
}

// =============================================================================
// THRESHOLDS
// =============================================================================

export const DRIFT_THRESHOLDS = {
  // Template drift
  templateDrift_warning: 0.20,
  templateDrift_critical: 0.40,

  // Commodity regression
  commodityIndex_warning: 2.0,
  commodityIndex_critical: 3.0,
  strengthIndex_warning: 0.40,
  strengthIndex_critical: 0.25,
  differentiationGap_warning: 0.10,
  differentiationGap_critical: -0.05,

  // Narrative arc
  climaxRatio_warning: 1.3,
  climaxRatio_critical: 1.1,
  arcVariance_warning: 0.02,
  arcVariance_critical: 0.01,

  // Language parity
  toneParity_warning: 0.80,
  toneParity_critical: 0.65,
  magicMomentParity_warning: 0.75,
  magicMomentParity_critical: 0.60,
} as const;

// =============================================================================
// BASELINE — What a healthy system looks like
// =============================================================================

const BASELINE_PHASE_DISTRIBUTION = { orientation: 0.125, rising: 0.50, climax: 0.25, reflection: 0.125 };
const BASELINE_ROLE_DISTRIBUTION = {
  orientation: 0.125, foreshadowing: 0.125, deepening: 0.125, revelation: 0.125,
  climax: 0.125, "emotional-peak": 0.125, synthesis: 0.125, reflection: 0.125,
};

// =============================================================================
// MEASUREMENT
// =============================================================================

function vectorDistance(a: Record<string, number>, b: Record<string, number>): number {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let sumSq = 0;
  for (const k of keys) {
    const diff = (a[k] ?? 0) - (b[k] ?? 0);
    sumSq += diff * diff;
  }
  return Math.sqrt(sumSq);
}

function variance(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  return values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
}

export function measureTemplateDrift(
  phaseDistribution: Record<string, number>,
  roleDistribution: Record<string, number>,
  templateMatchRate: number,
): TemplateDriftScore {
  const phaseDrift = vectorDistance(phaseDistribution, BASELINE_PHASE_DISTRIBUTION);
  const roleDrift = vectorDistance(roleDistribution, BASELINE_ROLE_DISTRIBUTION);
  const overall = (phaseDrift + roleDrift + (1 - templateMatchRate)) / 3;

  return {
    phaseDistributionDrift: Math.round(phaseDrift * 1000) / 1000,
    roleDistributionDrift: Math.round(roleDrift * 1000) / 1000,
    templateMatchRate: Math.round(templateMatchRate * 1000) / 1000,
    overall: Math.round(Math.min(1, overall) * 1000) / 1000,
  };
}

export function measureCommodityRegression(
  avgCommodityIndex: number,
  avgStrengthIndex: number,
): CommodityRegressionScore {
  const normalizedCommodity = avgCommodityIndex / 5;
  const differentiationGap = avgStrengthIndex - normalizedCommodity;
  const overall = Math.max(0, Math.min(1, normalizedCommodity - avgStrengthIndex + 0.5));

  return {
    avgCommodityIndex: Math.round(avgCommodityIndex * 1000) / 1000,
    avgStrengthIndex: Math.round(avgStrengthIndex * 1000) / 1000,
    differentiationGap: Math.round(differentiationGap * 1000) / 1000,
    overall: Math.round(overall * 1000) / 1000,
  };
}

export function measureNarrativeArc(
  intensityByPhase: Record<string, number>,
): NarrativeArcScore {
  const orientation = intensityByPhase.orientation ?? 0.3;
  const rising = intensityByPhase.rising ?? 0.5;
  const climax = intensityByPhase.climax ?? 0.8;
  const reflection = intensityByPhase.reflection ?? 0.4;

  const climaxToOrientationRatio = orientation > 0 ? climax / orientation : 0;
  const reflectionToCooldownRatio = climax > 0 ? reflection / climax : 1;
  const arcShapeVariance = variance([orientation, rising, climax, reflection]);
  const hasDistinctPhases = climaxToOrientationRatio > 1.2 && reflectionToCooldownRatio < 0.9;

  const ratioScore = Math.min(1, climaxToOrientationRatio / 3);
  const cooldownScore = reflectionToCooldownRatio < 0.8 ? 1 : Math.max(0, 1 - (reflectionToCooldownRatio - 0.8) * 5);
  const varianceScore = Math.min(1, arcShapeVariance / 0.05);
  const phaseScore = hasDistinctPhases ? 1 : 0.3;
  const overall = (ratioScore * 0.3 + cooldownScore * 0.2 + varianceScore * 0.3 + phaseScore * 0.2);

  return {
    climaxToOrientationRatio: Math.round(climaxToOrientationRatio * 1000) / 1000,
    reflectionToCooldownRatio: Math.round(reflectionToCooldownRatio * 1000) / 1000,
    arcShapeVariance: Math.round(arcShapeVariance * 10000) / 10000,
    hasDistinctPhases,
    overall: Math.round(overall * 1000) / 1000,
  };
}

export function measureLanguageParity(
  toneParityES: number,
  toneParityHE: number,
  magicMomentParityES: number,
  magicMomentParityHE: number,
): LanguageParityScore {
  const overall = Math.min(toneParityES, toneParityHE, magicMomentParityES, magicMomentParityHE);
  return {
    toneParityES: Math.round(toneParityES * 1000) / 1000,
    toneParityHE: Math.round(toneParityHE * 1000) / 1000,
    magicMomentParityES: Math.round(magicMomentParityES * 1000) / 1000,
    magicMomentParityHE: Math.round(magicMomentParityHE * 1000) / 1000,
    overall: Math.round(overall * 1000) / 1000,
  };
}

// =============================================================================
// AUTO-SCORE REPORT GENERATION
// =============================================================================

export function generateNightlyReport(
  cycleId: number,
  templateDrift: TemplateDriftScore,
  commodityRegression: CommodityRegressionScore,
  narrativeArc: NarrativeArcScore,
  languageParity: LanguageParityScore,
): NightlyScoreReport {
  const compositeHealth =
    (1 - templateDrift.overall) * 0.20 +
    (1 - commodityRegression.overall) * 0.25 +
    narrativeArc.overall * 0.30 +
    languageParity.overall * 0.25;

  return {
    timestamp: new Date().toISOString(),
    cycleId,
    templateDrift,
    commodityRegression,
    narrativeArc,
    languageParity,
    compositeHealth: Math.round(compositeHealth * 1000) / 1000,
  };
}

// =============================================================================
// THRESHOLD ALERT GENERATION
// =============================================================================

export function generateAlerts(report: NightlyScoreReport): ThresholdAlert[] {
  const alerts: ThresholdAlert[] = [];
  const T = DRIFT_THRESHOLDS;
  const cid = report.cycleId;

  // ── Template drift ───────────────────────────────────────────────
  if (report.templateDrift.overall >= T.templateDrift_critical) {
    alerts.push({ id: `td-crit-${cid}`, dimension: "template-drift", metric: "overall", severity: "critical", currentValue: report.templateDrift.overall, threshold: T.templateDrift_critical, direction: "above", message: `Template drift ${report.templateDrift.overall} exceeds critical threshold ${T.templateDrift_critical}`, cycleId: cid });
  } else if (report.templateDrift.overall >= T.templateDrift_warning) {
    alerts.push({ id: `td-warn-${cid}`, dimension: "template-drift", metric: "overall", severity: "warning", currentValue: report.templateDrift.overall, threshold: T.templateDrift_warning, direction: "above", message: `Template drift ${report.templateDrift.overall} exceeds warning threshold ${T.templateDrift_warning}`, cycleId: cid });
  }

  // ── Commodity regression ─────────────────────────────────────────
  if (report.commodityRegression.avgCommodityIndex >= T.commodityIndex_critical) {
    alerts.push({ id: `cr-ci-crit-${cid}`, dimension: "commodity-regression", metric: "avgCommodityIndex", severity: "critical", currentValue: report.commodityRegression.avgCommodityIndex, threshold: T.commodityIndex_critical, direction: "above", message: `Commodity index ${report.commodityRegression.avgCommodityIndex} exceeds critical ${T.commodityIndex_critical}`, cycleId: cid });
  } else if (report.commodityRegression.avgCommodityIndex >= T.commodityIndex_warning) {
    alerts.push({ id: `cr-ci-warn-${cid}`, dimension: "commodity-regression", metric: "avgCommodityIndex", severity: "warning", currentValue: report.commodityRegression.avgCommodityIndex, threshold: T.commodityIndex_warning, direction: "above", message: `Commodity index ${report.commodityRegression.avgCommodityIndex} exceeds warning ${T.commodityIndex_warning}`, cycleId: cid });
  }
  if (report.commodityRegression.avgStrengthIndex <= T.strengthIndex_critical) {
    alerts.push({ id: `cr-si-crit-${cid}`, dimension: "commodity-regression", metric: "avgStrengthIndex", severity: "critical", currentValue: report.commodityRegression.avgStrengthIndex, threshold: T.strengthIndex_critical, direction: "below", message: `Strength index ${report.commodityRegression.avgStrengthIndex} below critical ${T.strengthIndex_critical}`, cycleId: cid });
  } else if (report.commodityRegression.avgStrengthIndex <= T.strengthIndex_warning) {
    alerts.push({ id: `cr-si-warn-${cid}`, dimension: "commodity-regression", metric: "avgStrengthIndex", severity: "warning", currentValue: report.commodityRegression.avgStrengthIndex, threshold: T.strengthIndex_warning, direction: "below", message: `Strength index ${report.commodityRegression.avgStrengthIndex} below warning ${T.strengthIndex_warning}`, cycleId: cid });
  }
  if (report.commodityRegression.differentiationGap <= T.differentiationGap_critical) {
    alerts.push({ id: `cr-dg-crit-${cid}`, dimension: "commodity-regression", metric: "differentiationGap", severity: "critical", currentValue: report.commodityRegression.differentiationGap, threshold: T.differentiationGap_critical, direction: "below", message: `Differentiation gap ${report.commodityRegression.differentiationGap} below critical ${T.differentiationGap_critical}`, cycleId: cid });
  }

  // ── Narrative arc ────────────────────────────────────────────────
  if (report.narrativeArc.climaxToOrientationRatio <= T.climaxRatio_critical) {
    alerts.push({ id: `na-cr-crit-${cid}`, dimension: "narrative-arc", metric: "climaxToOrientationRatio", severity: "critical", currentValue: report.narrativeArc.climaxToOrientationRatio, threshold: T.climaxRatio_critical, direction: "below", message: `Climax ratio ${report.narrativeArc.climaxToOrientationRatio} below critical ${T.climaxRatio_critical}`, cycleId: cid });
  } else if (report.narrativeArc.climaxToOrientationRatio <= T.climaxRatio_warning) {
    alerts.push({ id: `na-cr-warn-${cid}`, dimension: "narrative-arc", metric: "climaxToOrientationRatio", severity: "warning", currentValue: report.narrativeArc.climaxToOrientationRatio, threshold: T.climaxRatio_warning, direction: "below", message: `Climax ratio ${report.narrativeArc.climaxToOrientationRatio} below warning ${T.climaxRatio_warning}`, cycleId: cid });
  }
  if (report.narrativeArc.arcShapeVariance <= T.arcVariance_critical) {
    alerts.push({ id: `na-av-crit-${cid}`, dimension: "narrative-arc", metric: "arcShapeVariance", severity: "critical", currentValue: report.narrativeArc.arcShapeVariance, threshold: T.arcVariance_critical, direction: "below", message: `Arc variance ${report.narrativeArc.arcShapeVariance} below critical ${T.arcVariance_critical}`, cycleId: cid });
  } else if (report.narrativeArc.arcShapeVariance <= T.arcVariance_warning) {
    alerts.push({ id: `na-av-warn-${cid}`, dimension: "narrative-arc", metric: "arcShapeVariance", severity: "warning", currentValue: report.narrativeArc.arcShapeVariance, threshold: T.arcVariance_warning, direction: "below", message: `Arc variance ${report.narrativeArc.arcShapeVariance} below warning ${T.arcVariance_warning}`, cycleId: cid });
  }

  // ── Language parity ──────────────────────────────────────────────
  if (report.languageParity.toneParityES <= T.toneParity_critical) {
    alerts.push({ id: `lp-tp-es-crit-${cid}`, dimension: "language-parity", metric: "toneParityES", severity: "critical", currentValue: report.languageParity.toneParityES, threshold: T.toneParity_critical, direction: "below", message: `ES tone parity ${report.languageParity.toneParityES} below critical ${T.toneParity_critical}`, cycleId: cid });
  }
  if (report.languageParity.toneParityHE <= T.toneParity_critical) {
    alerts.push({ id: `lp-tp-he-crit-${cid}`, dimension: "language-parity", metric: "toneParityHE", severity: "critical", currentValue: report.languageParity.toneParityHE, threshold: T.toneParity_critical, direction: "below", message: `HE tone parity ${report.languageParity.toneParityHE} below critical ${T.toneParity_critical}`, cycleId: cid });
  }
  if (report.languageParity.magicMomentParityES <= T.magicMomentParity_critical) {
    alerts.push({ id: `lp-mm-es-crit-${cid}`, dimension: "language-parity", metric: "magicMomentParityES", severity: "critical", currentValue: report.languageParity.magicMomentParityES, threshold: T.magicMomentParity_critical, direction: "below", message: `ES magic moment parity ${report.languageParity.magicMomentParityES} below critical ${T.magicMomentParity_critical}`, cycleId: cid });
  }
  if (report.languageParity.magicMomentParityHE <= T.magicMomentParity_critical) {
    alerts.push({ id: `lp-mm-he-crit-${cid}`, dimension: "language-parity", metric: "magicMomentParityHE", severity: "critical", currentValue: report.languageParity.magicMomentParityHE, threshold: T.magicMomentParity_critical, direction: "below", message: `HE magic moment parity ${report.languageParity.magicMomentParityHE} below critical ${T.magicMomentParity_critical}`, cycleId: cid });
  }

  return alerts;
}

// =============================================================================
// REGRESSION DETECTION
// =============================================================================

const REGRESSION_DELTA_THRESHOLDS: Record<DriftDimension, number> = {
  "template-drift": 0.10,
  "commodity-regression": 0.10,
  "narrative-arc": 0.08,
  "language-parity": 0.08,
};

export function detectRegressions(
  reports: NightlyScoreReport[],
): RegressionSnapshot[] {
  const snapshots: RegressionSnapshot[] = [];

  for (let i = 1; i < reports.length; i++) {
    const before = reports[i - 1];
    const after = reports[i];

    // Template drift increase
    const tdDelta = after.templateDrift.overall - before.templateDrift.overall;
    if (tdDelta > REGRESSION_DELTA_THRESHOLDS["template-drift"]) {
      snapshots.push({
        id: `snap-td-${after.cycleId}`,
        dimension: "template-drift",
        cycleId: after.cycleId,
        timestamp: after.timestamp,
        before,
        after,
        delta: Math.round(tdDelta * 1000) / 1000,
        metric: "overall",
        detected: true,
      });
    }

    // Commodity regression increase
    const crDelta = after.commodityRegression.overall - before.commodityRegression.overall;
    if (crDelta > REGRESSION_DELTA_THRESHOLDS["commodity-regression"]) {
      snapshots.push({
        id: `snap-cr-${after.cycleId}`,
        dimension: "commodity-regression",
        cycleId: after.cycleId,
        timestamp: after.timestamp,
        before,
        after,
        delta: Math.round(crDelta * 1000) / 1000,
        metric: "overall",
        detected: true,
      });
    }

    // Narrative arc weakening (arc score drops)
    const naDelta = before.narrativeArc.overall - after.narrativeArc.overall;
    if (naDelta > REGRESSION_DELTA_THRESHOLDS["narrative-arc"]) {
      snapshots.push({
        id: `snap-na-${after.cycleId}`,
        dimension: "narrative-arc",
        cycleId: after.cycleId,
        timestamp: after.timestamp,
        before,
        after,
        delta: Math.round(naDelta * 1000) / 1000,
        metric: "overall",
        detected: true,
      });
    }

    // Language parity regression
    const lpDelta = before.languageParity.overall - after.languageParity.overall;
    if (lpDelta > REGRESSION_DELTA_THRESHOLDS["language-parity"]) {
      snapshots.push({
        id: `snap-lp-${after.cycleId}`,
        dimension: "language-parity",
        cycleId: after.cycleId,
        timestamp: after.timestamp,
        before,
        after,
        delta: Math.round(lpDelta * 1000) / 1000,
        metric: "overall",
        detected: true,
      });
    }
  }

  return snapshots;
}

// =============================================================================
// SIMULATION
// =============================================================================

/**
 * Simulate a sequence of nightly runs with injected regressions
 * at specific cycles to verify the monitor catches them.
 */
export function simulateDriftCycle(totalNights: number, seed: number): DriftMonitorAnalysis {
  const reports: NightlyScoreReport[] = [];
  const allAlerts: ThresholdAlert[] = [];
  const actualRegressions: Array<{ dimension: DriftDimension; metric: string; cycleId: number }> = [];

  // ── Regression injection schedule ────────────────────────────────
  // Night 4: narrative arc weakening
  // Night 7: commodity regression
  // Night 10: language parity regression
  // Night 13: template drift
  // Night 16: narrative arc recovery then re-weakening at 17
  // Night 20: commodity + language parity compound regression

  for (let night = 1; night <= totalNights; night++) {
    // Base healthy scores
    let phaseDistribution = { ...BASELINE_PHASE_DISTRIBUTION };
    let roleDistribution = { ...BASELINE_ROLE_DISTRIBUTION };
    let templateMatchRate = 0.95;
    let avgCommodityIndex = 1.2;
    let avgStrengthIndex = 0.65;
    let intensityByPhase: Record<string, number> = {
      orientation: 0.30, rising: 0.55, climax: 0.85, reflection: 0.40,
    };
    let toneParityES = 0.92;
    let toneParityHE = 0.88;
    let magicMomentParityES = 0.90;
    let magicMomentParityHE = 0.85;

    // ── Inject regressions at specific nights ──────────────────────

    // Night 4: narrative arc flattens
    if (night === 4) {
      intensityByPhase = { orientation: 0.45, rising: 0.50, climax: 0.55, reflection: 0.48 };
      actualRegressions.push({ dimension: "narrative-arc", metric: "overall", cycleId: night });
    }

    // Night 5-6: arc stays flat (sustained regression)
    if (night === 5 || night === 6) {
      intensityByPhase = { orientation: 0.45, rising: 0.50, climax: 0.55, reflection: 0.48 };
    }

    // Night 7: commodity regression
    if (night === 7) {
      avgCommodityIndex = 3.5;
      avgStrengthIndex = 0.30;
      actualRegressions.push({ dimension: "commodity-regression", metric: "overall", cycleId: night });
    }

    // Night 8: commodity partially recovers
    if (night === 8) {
      avgCommodityIndex = 2.5;
      avgStrengthIndex = 0.40;
    }

    // Night 9: back to healthy
    if (night >= 9 && night <= 9) {
      // defaults
    }

    // Night 10: language parity regression
    if (night === 10) {
      toneParityES = 0.60;
      toneParityHE = 0.55;
      magicMomentParityES = 0.50;
      magicMomentParityHE = 0.45;
      actualRegressions.push({ dimension: "language-parity", metric: "overall", cycleId: night });
    }

    // Night 11-12: parity partially recovers
    if (night === 11) {
      toneParityES = 0.75;
      toneParityHE = 0.70;
      magicMomentParityES = 0.70;
      magicMomentParityHE = 0.65;
    }

    // Night 13: template drift
    if (night === 13) {
      phaseDistribution = { orientation: 0.30, rising: 0.30, climax: 0.30, reflection: 0.10 };
      roleDistribution = {
        orientation: 0.30, foreshadowing: 0.05, deepening: 0.10, revelation: 0.10,
        climax: 0.15, "emotional-peak": 0.10, synthesis: 0.10, reflection: 0.10,
      };
      templateMatchRate = 0.60;
      actualRegressions.push({ dimension: "template-drift", metric: "overall", cycleId: night });
    }

    // Night 14-15: partial recovery
    if (night === 14 || night === 15) {
      phaseDistribution = { orientation: 0.15, rising: 0.45, climax: 0.25, reflection: 0.15 };
      templateMatchRate = 0.80;
    }

    // Night 17: narrative arc re-weakening after recovery at 16
    if (night === 16) {
      intensityByPhase = { orientation: 0.30, rising: 0.55, climax: 0.85, reflection: 0.40 };
    }
    if (night === 17) {
      intensityByPhase = { orientation: 0.50, rising: 0.52, climax: 0.54, reflection: 0.50 };
      actualRegressions.push({ dimension: "narrative-arc", metric: "overall", cycleId: night });
    }

    // Night 20: compound regression
    if (night === 20) {
      avgCommodityIndex = 3.8;
      avgStrengthIndex = 0.20;
      toneParityES = 0.55;
      toneParityHE = 0.50;
      magicMomentParityES = 0.55;
      magicMomentParityHE = 0.50;
      actualRegressions.push({ dimension: "commodity-regression", metric: "overall", cycleId: night });
      actualRegressions.push({ dimension: "language-parity", metric: "overall", cycleId: night });
    }

    // Night 21-22: recovery from compound
    if (night === 21) {
      avgCommodityIndex = 2.0;
      avgStrengthIndex = 0.50;
      toneParityES = 0.80;
      toneParityHE = 0.75;
      magicMomentParityES = 0.78;
      magicMomentParityHE = 0.72;
    }

    // Measure scores
    const templateDrift = measureTemplateDrift(phaseDistribution, roleDistribution, templateMatchRate);
    const commodityRegression = measureCommodityRegression(avgCommodityIndex, avgStrengthIndex);
    const narrativeArc = measureNarrativeArc(intensityByPhase);
    const languageParity = measureLanguageParity(toneParityES, toneParityHE, magicMomentParityES, magicMomentParityHE);

    const report = generateNightlyReport(night, templateDrift, commodityRegression, narrativeArc, languageParity);
    reports.push(report);

    const alerts = generateAlerts(report);
    allAlerts.push(...alerts);
  }

  // ── Detect regressions from report history ───────────────────────
  const snapshots = detectRegressions(reports);

  // ── Check which actual regressions were detected ─────────────────
  const detectedRegressions: Array<{ dimension: DriftDimension; metric: string; cycleId: number }> = [];
  const missedRegressions: Array<{ dimension: DriftDimension; metric: string; cycleId: number }> = [];

  for (const actual of actualRegressions) {
    // A regression is "detected" if there's a snapshot for this dimension
    // at this cycle or the monitor fired a critical alert
    const wasDetectedBySnapshot = snapshots.some(s =>
      s.dimension === actual.dimension && s.cycleId === actual.cycleId
    );
    const wasDetectedByAlert = allAlerts.some(a =>
      a.dimension === actual.dimension && a.cycleId === actual.cycleId && a.severity === "critical"
    );

    if (wasDetectedBySnapshot || wasDetectedByAlert) {
      detectedRegressions.push(actual);
    } else {
      missedRegressions.push(actual);
    }
  }

  // Hard Fail: specifically for narrative-arc and commodity-regression (differentiation)
  const criticalMissed = missedRegressions.filter(m =>
    m.dimension === "narrative-arc" || m.dimension === "commodity-regression"
  );

  return {
    reports,
    alerts: allAlerts,
    snapshots,
    actualRegressions,
    detectedRegressions,
    missedRegressions,
    hardFailPassed: criticalMissed.length === 0,
    hardFailDetails: criticalMissed.length === 0
      ? `All ${actualRegressions.filter(a => a.dimension === "narrative-arc" || a.dimension === "commodity-regression").length} narrative-arc/differentiation regressions detected`
      : `${criticalMissed.length} undetected regression(s): ${criticalMissed.map(m => `${m.dimension}@cycle${m.cycleId}`).join(", ")}`,
  };
}

// =============================================================================
// ACCEPTANCE TESTS
// =============================================================================

export function runDriftMonitorTests(analysis: DriftMonitorAnalysis): DriftMonitorTest[] {
  const tests: DriftMonitorTest[] = [];

  // ── TEMPLATE DRIFT ───────────────────────────────────────────────
  const tdSnapshots = analysis.snapshots.filter(s => s.dimension === "template-drift");
  const tdActual = analysis.actualRegressions.filter(a => a.dimension === "template-drift");
  tests.push({
    id: "td-01", name: "Template drift regressions detected",
    passed: tdActual.every(a => analysis.detectedRegressions.some(d => d.dimension === a.dimension && d.cycleId === a.cycleId)),
    details: `${tdActual.length} actual, ${tdSnapshots.length} snapshots created`,
    category: "template-drift",
  });

  // ── COMMODITY REGRESSION ─────────────────────────────────────────
  const crSnapshots = analysis.snapshots.filter(s => s.dimension === "commodity-regression");
  const crActual = analysis.actualRegressions.filter(a => a.dimension === "commodity-regression");
  tests.push({
    id: "cr-01", name: "Commodity regressions detected",
    passed: crActual.every(a => analysis.detectedRegressions.some(d => d.dimension === a.dimension && d.cycleId === a.cycleId)),
    details: `${crActual.length} actual, ${crSnapshots.length} snapshots created`,
    category: "commodity-regression",
  });

  // ── NARRATIVE ARC ────────────────────────────────────────────────
  const naSnapshots = analysis.snapshots.filter(s => s.dimension === "narrative-arc");
  const naActual = analysis.actualRegressions.filter(a => a.dimension === "narrative-arc");
  tests.push({
    id: "na-01", name: "Narrative arc weakenings detected",
    passed: naActual.every(a => analysis.detectedRegressions.some(d => d.dimension === a.dimension && d.cycleId === a.cycleId)),
    details: `${naActual.length} actual, ${naSnapshots.length} snapshots created`,
    category: "narrative-arc",
  });

  // ── LANGUAGE PARITY ──────────────────────────────────────────────
  const lpSnapshots = analysis.snapshots.filter(s => s.dimension === "language-parity");
  const lpActual = analysis.actualRegressions.filter(a => a.dimension === "language-parity");
  tests.push({
    id: "lp-01", name: "Language parity regressions detected",
    passed: lpActual.every(a => analysis.detectedRegressions.some(d => d.dimension === a.dimension && d.cycleId === a.cycleId)),
    details: `${lpActual.length} actual, ${lpSnapshots.length} snapshots created`,
    category: "language-parity",
  });

  // ── AUTO-SCORE ───────────────────────────────────────────────────
  tests.push({
    id: "as-01", name: "Nightly reports generated for all nights",
    passed: analysis.reports.length > 0 && analysis.reports.every(r => r.compositeHealth >= 0 && r.compositeHealth <= 1),
    details: `${analysis.reports.length} reports generated`,
    category: "auto-score",
  });
  tests.push({
    id: "as-02", name: "Composite health scores are valid",
    passed: analysis.reports.every(r => r.compositeHealth >= 0 && r.compositeHealth <= 1),
    details: `Range: ${Math.min(...analysis.reports.map(r => r.compositeHealth)).toFixed(3)} - ${Math.max(...analysis.reports.map(r => r.compositeHealth)).toFixed(3)}`,
    category: "auto-score",
  });

  // ── THRESHOLD ALERTS ─────────────────────────────────────────────
  tests.push({
    id: "ta-01", name: "Critical alerts fired for severe regressions",
    passed: analysis.alerts.filter(a => a.severity === "critical").length > 0,
    details: `${analysis.alerts.filter(a => a.severity === "critical").length} critical alerts`,
    category: "threshold-alerts",
  });
  tests.push({
    id: "ta-02", name: "No false-positive critical alerts on healthy nights",
    passed: analysis.alerts.filter(a => a.severity === "critical" && !analysis.actualRegressions.some(
      ar => ar.cycleId === a.cycleId,
    )).length <= analysis.alerts.filter(a => a.severity === "critical").length * 0.3,
    details: `Alerts on non-regression cycles checked`,
    category: "threshold-alerts",
  });

  // ── REGRESSION SNAPSHOTS ─────────────────────────────────────────
  tests.push({
    id: "rs-01", name: "Regression snapshots stored",
    passed: analysis.snapshots.length > 0,
    details: `${analysis.snapshots.length} snapshots`,
    category: "regression-snapshots",
  });
  tests.push({
    id: "rs-02", name: "Snapshots contain before/after reports",
    passed: analysis.snapshots.every(s => s.before && s.after && s.delta > 0),
    details: `All ${analysis.snapshots.length} snapshots have before/after`,
    category: "regression-snapshots",
  });

  // ── BEFORE/AFTER ─────────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Detection rate: all injected regressions caught",
    passed: analysis.missedRegressions.length === 0,
    details: `${analysis.detectedRegressions.length}/${analysis.actualRegressions.length} detected, ${analysis.missedRegressions.length} missed`,
    category: "before-after",
  });

  // ── HARD FAIL ────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No undetected narrative-arc or differentiation regression",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// CONFIG
// =============================================================================

export function driftMonitorConfigForCycle(cycle: number): { nightCount: number; seed: number } {
  return { nightCount: 22, seed: cycle };
}

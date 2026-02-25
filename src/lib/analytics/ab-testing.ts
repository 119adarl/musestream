/**
 * =============================================================================
 * A/B TESTING ENGINE FOR NARRATION
 * =============================================================================
 *
 * Tests different narration approaches and picks winners:
 *   - Hook type A vs B for the same stop
 *   - Long vs short narration
 *   - Facts vs stories emphasis
 *   - Different guide characters
 *
 * Statistical rigor:
 *   - Minimum 100 tours per variant before deciding
 *   - Z-test for proportions (p < 0.05)
 *   - Automatic winner rollout with audit trail
 *
 * Privacy: only aggregated engagement data, no PII
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type VariantId = string;
export type ExperimentStatus = "running" | "concluded" | "paused";

export interface Experiment {
  id: string;
  name: string;
  description: string;
  museumId: string;
  stopTitle: string;
  createdAt: string;
  status: ExperimentStatus;
  /** Minimum tours per variant before deciding */
  minSampleSize: number;
  /** Significance level (default 0.05) */
  significanceLevel: number;
  variants: Variant[];
  winner: VariantId | null;
  decidedAt: string | null;
  decisionReason: string | null;
}

export interface Variant {
  id: VariantId;
  label: string;
  description: string;
  metrics: VariantMetrics;
}

export interface VariantMetrics {
  tourCount: number;
  audioCompletionSum: number;
  timeSpentSum: number;
  skipCount: number;
  replayCount: number;
  qaCount: number;
  feedbackLoved: number;
  feedbackOkay: number;
  feedbackSkip: number;
}

export interface ExperimentResult {
  experimentId: string;
  winnerId: VariantId | null;
  confidence: number;
  pValue: number;
  significant: boolean;
  reason: string;
  metrics: Record<VariantId, ComputedVariantMetrics>;
}

export interface ComputedVariantMetrics {
  avgAudioCompletion: number;
  avgTimeSpent: number;
  skipRate: number;
  replayRate: number;
  qaRate: number;
  satisfactionScore: number;
  sampleSize: number;
}

export interface ExperimentDecision {
  experimentId: string;
  winnerId: VariantId;
  decidedAt: string;
  decidedBy: "automatic" | "manual";
  reason: string;
  pValue: number;
  sampleSizes: Record<VariantId, number>;
}

// =============================================================================
// EXPERIMENT MANAGEMENT
// =============================================================================

export function createExperiment(params: {
  id: string;
  name: string;
  description: string;
  museumId: string;
  stopTitle: string;
  variantLabels: Array<{ id: string; label: string; description: string }>;
  minSampleSize?: number;
  significanceLevel?: number;
}): Experiment {
  return {
    id: params.id,
    name: params.name,
    description: params.description,
    museumId: params.museumId,
    stopTitle: params.stopTitle,
    createdAt: new Date().toISOString(),
    status: "running",
    minSampleSize: params.minSampleSize ?? 100,
    significanceLevel: params.significanceLevel ?? 0.05,
    variants: params.variantLabels.map((v) => ({
      id: v.id,
      label: v.label,
      description: v.description,
      metrics: emptyMetrics(),
    })),
    winner: null,
    decidedAt: null,
    decisionReason: null,
  };
}

function emptyMetrics(): VariantMetrics {
  return {
    tourCount: 0,
    audioCompletionSum: 0,
    timeSpentSum: 0,
    skipCount: 0,
    replayCount: 0,
    qaCount: 0,
    feedbackLoved: 0,
    feedbackOkay: 0,
    feedbackSkip: 0,
  };
}

/**
 * Assign a visitor to a variant using deterministic hashing.
 * This ensures the same visitor always sees the same variant.
 */
export function assignVariant(
  experiment: Experiment,
  visitorId: string,
): VariantId {
  if (experiment.variants.length === 0) throw new Error("No variants");
  const hash = simpleHash(experiment.id + visitorId);
  const idx = hash % experiment.variants.length;
  return experiment.variants[idx].id;
}

function simpleHash(s: string): number {
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    const chr = s.charCodeAt(i);
    hash = ((hash << 5) - hash) + chr;
    hash |= 0;
  }
  return Math.abs(hash);
}

// =============================================================================
// METRIC RECORDING
// =============================================================================

export function recordVariantEngagement(
  experiment: Experiment,
  variantId: VariantId,
  engagement: {
    audioCompletionPct: number;
    timeSpentSec: number;
    skipped: boolean;
    replayed: boolean;
    qaTriggered: boolean;
    feedback: "loved" | "okay" | "skip" | null;
  },
): Experiment {
  const variants = experiment.variants.map((v) => {
    if (v.id !== variantId) return v;
    const m = { ...v.metrics };
    m.tourCount++;
    m.audioCompletionSum += engagement.audioCompletionPct;
    m.timeSpentSum += engagement.timeSpentSec;
    if (engagement.skipped) m.skipCount++;
    if (engagement.replayed) m.replayCount++;
    if (engagement.qaTriggered) m.qaCount++;
    if (engagement.feedback === "loved") m.feedbackLoved++;
    if (engagement.feedback === "okay") m.feedbackOkay++;
    if (engagement.feedback === "skip") m.feedbackSkip++;
    return { ...v, metrics: m };
  });
  return { ...experiment, variants };
}

// =============================================================================
// COMPUTED METRICS
// =============================================================================

export function computeVariantMetrics(variant: Variant): ComputedVariantMetrics {
  const n = variant.metrics.tourCount;
  if (n === 0) {
    return {
      avgAudioCompletion: 0,
      avgTimeSpent: 0,
      skipRate: 0,
      replayRate: 0,
      qaRate: 0,
      satisfactionScore: 0,
      sampleSize: 0,
    };
  }

  const totalFeedback = variant.metrics.feedbackLoved + variant.metrics.feedbackOkay + variant.metrics.feedbackSkip;
  const satisfactionScore = totalFeedback > 0
    ? Math.round(((variant.metrics.feedbackLoved * 3 + variant.metrics.feedbackOkay * 2 + variant.metrics.feedbackSkip * 1) / (totalFeedback * 3)) * 100)
    : 0;

  return {
    avgAudioCompletion: Math.round(variant.metrics.audioCompletionSum / n),
    avgTimeSpent: Math.round(variant.metrics.timeSpentSum / n),
    skipRate: Math.round((variant.metrics.skipCount / n) * 100),
    replayRate: Math.round((variant.metrics.replayCount / n) * 100),
    qaRate: Math.round((variant.metrics.qaCount / n) * 100),
    satisfactionScore,
    sampleSize: n,
  };
}

// =============================================================================
// STATISTICAL SIGNIFICANCE
// =============================================================================

/**
 * Z-test for two proportions. Returns p-value.
 * Used to compare audio completion rates between variants.
 */
export function zTestProportions(
  successesA: number,
  nA: number,
  successesB: number,
  nB: number,
): number {
  if (nA === 0 || nB === 0) return 1;

  const pA = successesA / nA;
  const pB = successesB / nB;
  const pPooled = (successesA + successesB) / (nA + nB);

  if (pPooled === 0 || pPooled === 1) return 1;

  const se = Math.sqrt(pPooled * (1 - pPooled) * (1 / nA + 1 / nB));
  if (se === 0) return 1;

  const z = Math.abs(pA - pB) / se;
  return zToPValue(z);
}

/**
 * Approximate two-tailed p-value from z-score using the Abramowitz & Stegun
 * rational approximation for the normal CDF.
 */
function zToPValue(z: number): number {
  const absZ = Math.abs(z);
  const t = 1 / (1 + 0.2316419 * absZ);
  const d = 0.3989422804014327;
  const p = d * Math.exp(-absZ * absZ / 2) *
    (0.3193815 * t - 0.3565638 * t * t + 1.781478 * t * t * t -
     1.8212560 * t * t * t * t + 1.3302744 * t * t * t * t * t);
  return Math.min(1, 2 * p);
}

// =============================================================================
// WINNER SELECTION
// =============================================================================

/**
 * Evaluate an experiment and determine if there's a statistically significant winner.
 */
export function evaluateExperiment(experiment: Experiment): ExperimentResult {
  const metricsMap: Record<VariantId, ComputedVariantMetrics> = {};
  for (const v of experiment.variants) {
    metricsMap[v.id] = computeVariantMetrics(v);
  }

  if (experiment.variants.length < 2) {
    return {
      experimentId: experiment.id,
      winnerId: null,
      confidence: 0,
      pValue: 1,
      significant: false,
      reason: "Need at least 2 variants",
      metrics: metricsMap,
    };
  }

  const belowMin = experiment.variants.some(
    (v) => v.metrics.tourCount < experiment.minSampleSize,
  );
  if (belowMin) {
    const counts = experiment.variants.map((v) => `${v.id}=${v.metrics.tourCount}`).join(", ");
    return {
      experimentId: experiment.id,
      winnerId: null,
      confidence: 0,
      pValue: 1,
      significant: false,
      reason: `Insufficient data (min ${experiment.minSampleSize}): ${counts}`,
      metrics: metricsMap,
    };
  }

  const [a, b] = experiment.variants;
  const successThreshold = 70;

  const successesA = Math.round((a.metrics.audioCompletionSum / a.metrics.tourCount / 100) * a.metrics.tourCount);
  const successesB = Math.round((b.metrics.audioCompletionSum / b.metrics.tourCount / 100) * b.metrics.tourCount);

  const pValue = zTestProportions(successesA, a.metrics.tourCount, successesB, b.metrics.tourCount);
  const significant = pValue < experiment.significanceLevel;
  const confidence = Math.round((1 - pValue) * 100);

  const scoreA = computeCompositeScore(metricsMap[a.id]);
  const scoreB = computeCompositeScore(metricsMap[b.id]);

  let winnerId: VariantId | null = null;
  let reason: string;

  if (!significant) {
    reason = `Not significant (p=${pValue.toFixed(4)}, threshold=${experiment.significanceLevel})`;
  } else {
    winnerId = scoreA >= scoreB ? a.id : b.id;
    reason = `Variant "${winnerId}" wins with ${confidence}% confidence (p=${pValue.toFixed(4)})`;
  }

  return {
    experimentId: experiment.id,
    winnerId,
    confidence,
    pValue,
    significant,
    reason,
    metrics: metricsMap,
  };
}

function computeCompositeScore(m: ComputedVariantMetrics): number {
  return (
    m.avgAudioCompletion * 0.35 +
    (100 - m.skipRate) * 0.25 +
    m.satisfactionScore * 0.25 +
    m.replayRate * 0.05 +
    m.qaRate * 0.10
  );
}

/**
 * Conclude an experiment by recording the winner.
 */
export function concludeExperiment(
  experiment: Experiment,
  result: ExperimentResult,
): { experiment: Experiment; decision: ExperimentDecision | null } {
  if (!result.significant || !result.winnerId) {
    return { experiment, decision: null };
  }

  const decision: ExperimentDecision = {
    experimentId: experiment.id,
    winnerId: result.winnerId,
    decidedAt: new Date().toISOString(),
    decidedBy: "automatic",
    reason: result.reason,
    pValue: result.pValue,
    sampleSizes: Object.fromEntries(
      experiment.variants.map((v) => [v.id, v.metrics.tourCount]),
    ),
  };

  const updated: Experiment = {
    ...experiment,
    status: "concluded",
    winner: result.winnerId,
    decidedAt: decision.decidedAt,
    decisionReason: result.reason,
  };

  return { experiment: updated, decision };
}

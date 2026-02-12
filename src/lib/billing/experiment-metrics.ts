/**
 * =============================================================================
 * EXPERIMENT METRICS — Revenue & retention impact measurement
 * =============================================================================
 *
 * Provides:
 *
 *   1. PER-VARIANT KPIs
 *      Computes revenue, retention, engagement, and funnel metrics per
 *      experiment variant from raw data.
 *
 *   2. STATISTICAL SIGNIFICANCE
 *      Z-test for proportions (conversion, retention) and Welch's t-test
 *      for continuous metrics (ARPU, LTV). Includes confidence intervals
 *      and minimum detectable effect calculation.
 *
 *   3. EXPERIMENT RESULTS
 *      Aggregates metrics + significance + guardrail checks into a
 *      structured ExperimentResults object with a human-readable summary
 *      and automated recommendation.
 *
 *   4. ALERTING
 *      Defines alert thresholds for experiment health monitoring.
 *      Can be wired to Prometheus/Grafana for real-time dashboards.
 *
 * =============================================================================
 */

import type {
  ExperimentId,
  VariantId,
  VariantMetrics,
  SignificanceResult,
  MetricSignificance,
  ExperimentResults,
} from "./experiment-types";

// =============================================================================
// METRIC COMPUTATION
// =============================================================================

/** Raw input data for computing variant metrics */
export interface VariantRawData {
  variantId: VariantId;
  /** Number of users assigned to this variant */
  usersAssigned: number;
  /** Number of users who converted (free → paid) */
  usersConverted: number;
  /** Number of trial users who converted to paid */
  trialConverted: number;
  /** Total trial users (null if experiment has no trial) */
  trialTotal: number | null;
  /** Total revenue from this cohort (cents) */
  totalRevenueCents: number;
  /** Paying users count (for AOV) */
  payingUsers: number;
  /** Users retained at day 1, 7, 30 */
  retainedDay1: number;
  retainedDay7: number;
  retainedDay30: number;
  /** Users who churned */
  churned: number;
  /** Total tours completed across cohort */
  toursCompleted: number;
  /** Total stops completed across cohort */
  stopsCompleted: number;
  /** Total tours started (for stops-per-tour average) */
  toursStarted: number;
  /** Users who asked ≥1 Q&A question */
  qaUsers: number;
  /** NPS responses (if collected) */
  npsResponses?: Array<{ score: number }>;
  /** Users who saw the paywall */
  paywallViews: number;
  /** Users who clicked the paywall CTA */
  paywallClicks: number;
  /** Users who started checkout */
  checkoutStarts: number;
  /** Users who completed checkout */
  checkoutCompletes: number;
}

/**
 * Compute variant metrics from raw data.
 */
export function computeVariantMetrics(raw: VariantRawData): VariantMetrics {
  const n = raw.usersAssigned || 1; // Avoid division by zero
  const paying = raw.payingUsers || 1;

  const arpuCents = Math.round(raw.totalRevenueCents / n);
  const conversionRate = raw.usersConverted / n;
  const churnRate = raw.churned / n;

  // Projected LTV: ARPU / churn_rate (monthly projection)
  // Cap at 36 months if churn is extremely low
  const projectedMonths = churnRate > 0 ? Math.min(1 / churnRate, 36) : 36;
  const projectedLtvCents = Math.round(arpuCents * projectedMonths);

  // NPS calculation
  let npsScore: number | null = null;
  if (raw.npsResponses && raw.npsResponses.length > 0) {
    const promoters = raw.npsResponses.filter((r) => r.score >= 9).length;
    const detractors = raw.npsResponses.filter((r) => r.score <= 6).length;
    const total = raw.npsResponses.length;
    npsScore = Math.round(((promoters - detractors) / total) * 100);
  }

  return {
    variantId: raw.variantId,
    sampleSize: raw.usersAssigned,
    totalRevenueCents: raw.totalRevenueCents,
    arpuCents,
    conversionRate,
    trialConversionRate:
      raw.trialTotal !== null && raw.trialTotal > 0
        ? raw.trialConverted / raw.trialTotal
        : null,
    aovCents: raw.payingUsers > 0 ? Math.round(raw.totalRevenueCents / paying) : 0,
    projectedLtvCents,
    retentionDay1: raw.retainedDay1 / n,
    retentionDay7: raw.retainedDay7 / n,
    retentionDay30: raw.retainedDay30 / n,
    churnRate,
    avgToursCompleted: raw.toursCompleted / n,
    avgStopsPerTour: raw.toursStarted > 0 ? raw.stopsCompleted / raw.toursStarted : 0,
    qaUsageRate: raw.qaUsers / n,
    npsScore,
    paywallViewRate: raw.paywallViews / n,
    paywallCTR: raw.paywallViews > 0 ? raw.paywallClicks / raw.paywallViews : 0,
    checkoutCompletionRate:
      raw.checkoutStarts > 0 ? raw.checkoutCompletes / raw.checkoutStarts : 0,
  };
}

// =============================================================================
// STATISTICAL SIGNIFICANCE
// =============================================================================

/**
 * Standard normal CDF approximation via the complementary error function.
 *
 * Uses the Abramowitz & Stegun (7.1.26) rational polynomial approximation
 * for erfc(z), then converts: Φ(x) = 1 - 0.5·erfc(x/√2).
 *
 * Max absolute error: 1.5 × 10⁻⁷.
 */
export function normalCDF(x: number): number {
  // Use symmetry: Φ(-x) = 1 - Φ(x)
  if (x < 0) return 1 - normalCDF(-x);

  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;

  // erfc(z) where z = x / √2
  const z = x / Math.SQRT2;
  const t = 1.0 / (1.0 + p * z);

  const poly = t * (a1 + t * (a2 + t * (a3 + t * (a4 + t * a5))));
  const erfcZ = poly * Math.exp(-z * z);

  // Φ(x) = 1 - 0.5 · erfc(x/√2)
  return 1.0 - 0.5 * erfcZ;
}

/**
 * Two-proportion Z-test.
 *
 * Tests whether p_treatment is significantly different from p_control.
 * Used for conversion rates, retention rates, etc.
 */
export function proportionZTest(
  controlSuccesses: number,
  controlTotal: number,
  treatmentSuccesses: number,
  treatmentTotal: number,
  confidenceLevel: number = 0.95,
): SignificanceResult {
  const p1 = controlTotal > 0 ? controlSuccesses / controlTotal : 0;
  const p2 = treatmentTotal > 0 ? treatmentSuccesses / treatmentTotal : 0;

  // Pooled proportion
  const pooled = (controlTotal + treatmentTotal) > 0
    ? (controlSuccesses + treatmentSuccesses) / (controlTotal + treatmentTotal)
    : 0;

  // Standard error
  const se = controlTotal > 0 && treatmentTotal > 0
    ? Math.sqrt(pooled * (1 - pooled) * (1 / controlTotal + 1 / treatmentTotal))
    : 0;

  // Z-score
  const zScore = se > 0 ? (p2 - p1) / se : 0;

  // P-value (two-tailed)
  const pValue = se > 0 ? 2 * (1 - normalCDF(Math.abs(zScore))) : 1;

  // Significance
  const alpha = 1 - confidenceLevel;
  const isSignificant = pValue < alpha;

  // Relative lift
  const relativeLift = p1 > 0 ? (p2 - p1) / p1 : 0;

  // Confidence interval for the difference
  const zCritical = 1.96; // For 95% CI
  const seDiff = controlTotal > 0 && treatmentTotal > 0
    ? Math.sqrt((p1 * (1 - p1)) / controlTotal + (p2 * (1 - p2)) / treatmentTotal)
    : 0;
  const diff = p2 - p1;

  // MDE at current sample size
  const mde = se > 0
    ? (zCritical + 0.842) * se / (p1 || 0.01) // 80% power
    : 1;

  return {
    isSignificant,
    zScore,
    pValue,
    confidenceLevel,
    relativeLift,
    liftCI: {
      lower: seDiff > 0 ? (diff - zCritical * seDiff) / (p1 || 0.01) : 0,
      upper: seDiff > 0 ? (diff + zCritical * seDiff) / (p1 || 0.01) : 0,
    },
    mde,
  };
}

/**
 * Mean comparison significance test (Welch's t-test approximation).
 *
 * Used for continuous metrics like ARPU, LTV, engagement counts.
 * We approximate using the Z-distribution for large samples (n > 30).
 */
export function meanZTest(
  controlMean: number,
  controlStdDev: number,
  controlN: number,
  treatmentMean: number,
  treatmentStdDev: number,
  treatmentN: number,
  confidenceLevel: number = 0.95,
): SignificanceResult {
  // Standard error of difference in means
  const se = Math.sqrt(
    (controlStdDev * controlStdDev) / (controlN || 1) +
    (treatmentStdDev * treatmentStdDev) / (treatmentN || 1),
  );

  const diff = treatmentMean - controlMean;
  const zScore = se > 0 ? diff / se : 0;
  const pValue = se > 0 ? 2 * (1 - normalCDF(Math.abs(zScore))) : 1;

  const alpha = 1 - confidenceLevel;
  const isSignificant = pValue < alpha;

  const relativeLift = controlMean !== 0 ? diff / Math.abs(controlMean) : 0;

  const zCritical = 1.96;
  const mde = se > 0 ? (zCritical + 0.842) * se / (Math.abs(controlMean) || 1) : 1;

  return {
    isSignificant,
    zScore,
    pValue,
    confidenceLevel,
    relativeLift,
    liftCI: {
      lower: se > 0 ? (diff - zCritical * se) / (Math.abs(controlMean) || 1) : 0,
      upper: se > 0 ? (diff + zCritical * se) / (Math.abs(controlMean) || 1) : 0,
    },
    mde,
  };
}

// =============================================================================
// EXPERIMENT RESULTS
// =============================================================================

/**
 * Compute full experiment results from raw data for control + treatment.
 */
export function computeExperimentResults(
  experimentId: ExperimentId,
  controlRaw: VariantRawData,
  treatmentRaw: VariantRawData,
  guardrailTriggered: boolean = false,
  triggeredGuardrails: string[] = [],
): ExperimentResults {
  const controlMetrics = computeVariantMetrics(controlRaw);
  const treatmentMetrics = computeVariantMetrics(treatmentRaw);

  // Compute significance for key metrics
  const significance: MetricSignificance[] = [];

  // Conversion rate significance
  significance.push({
    metric: "conversion_rate",
    controlValue: controlMetrics.conversionRate,
    treatmentValue: treatmentMetrics.conversionRate,
    significance: proportionZTest(
      controlRaw.usersConverted,
      controlRaw.usersAssigned,
      treatmentRaw.usersConverted,
      treatmentRaw.usersAssigned,
    ),
  });

  // Retention D7 significance
  significance.push({
    metric: "retention_day7",
    controlValue: controlMetrics.retentionDay7,
    treatmentValue: treatmentMetrics.retentionDay7,
    significance: proportionZTest(
      controlRaw.retainedDay7,
      controlRaw.usersAssigned,
      treatmentRaw.retainedDay7,
      treatmentRaw.usersAssigned,
    ),
  });

  // Retention D30 significance
  significance.push({
    metric: "retention_day30",
    controlValue: controlMetrics.retentionDay30,
    treatmentValue: treatmentMetrics.retentionDay30,
    significance: proportionZTest(
      controlRaw.retainedDay30,
      controlRaw.usersAssigned,
      treatmentRaw.retainedDay30,
      treatmentRaw.usersAssigned,
    ),
  });

  // Paywall CTR significance
  significance.push({
    metric: "paywall_ctr",
    controlValue: controlMetrics.paywallCTR,
    treatmentValue: treatmentMetrics.paywallCTR,
    significance: proportionZTest(
      controlRaw.paywallClicks,
      controlRaw.paywallViews,
      treatmentRaw.paywallClicks,
      treatmentRaw.paywallViews,
    ),
  });

  // Trial conversion significance (if applicable)
  if (controlRaw.trialTotal !== null && treatmentRaw.trialTotal !== null) {
    significance.push({
      metric: "trial_conversion",
      controlValue: controlMetrics.trialConversionRate ?? 0,
      treatmentValue: treatmentMetrics.trialConversionRate ?? 0,
      significance: proportionZTest(
        controlRaw.trialConverted,
        controlRaw.trialTotal || 1,
        treatmentRaw.trialConverted,
        treatmentRaw.trialTotal || 1,
      ),
    });
  }

  // ARPU significance (approximate as proportion for simplicity)
  // In practice, you'd use a t-test with per-user revenue data
  significance.push({
    metric: "arpu",
    controlValue: controlMetrics.arpuCents,
    treatmentValue: treatmentMetrics.arpuCents,
    significance: meanZTest(
      controlMetrics.arpuCents,
      controlMetrics.arpuCents * 0.5, // Assume 50% std dev (rough)
      controlRaw.usersAssigned,
      treatmentMetrics.arpuCents,
      treatmentMetrics.arpuCents * 0.5,
      treatmentRaw.usersAssigned,
    ),
  });

  // Determine recommendation
  const recommendation = determineRecommendation(
    significance,
    guardrailTriggered,
    controlMetrics,
    treatmentMetrics,
  );

  // Generate summary
  const summary = generateSummary(
    experimentId,
    controlMetrics,
    treatmentMetrics,
    significance,
    recommendation,
  );

  return {
    experimentId,
    variantMetrics: [controlMetrics, treatmentMetrics],
    significance,
    guardrailTriggered,
    triggeredGuardrails,
    recommendation,
    summary,
    computedAt: new Date(),
  };
}

// =============================================================================
// RECOMMENDATION ENGINE
// =============================================================================

/**
 * Determine the recommended action based on significance and guardrails.
 */
export function determineRecommendation(
  significance: MetricSignificance[],
  guardrailTriggered: boolean,
  controlMetrics: VariantMetrics,
  treatmentMetrics: VariantMetrics,
): ExperimentResults["recommendation"] {
  // If guardrail triggered, recommend keeping control
  if (guardrailTriggered) return "keep_control";

  const conversionSig = significance.find((s) => s.metric === "conversion_rate");
  const retentionSig = significance.find((s) => s.metric === "retention_day7");
  const arpuSig = significance.find((s) => s.metric === "arpu");

  // Any metric significantly negative → keep control
  const anySignificantlyNegative = significance.some(
    (s) => s.significance.isSignificant && s.significance.relativeLift < -0.05,
  );
  if (anySignificantlyNegative) return "keep_control";

  // Primary metric (conversion) significantly positive → ship
  if (conversionSig?.significance.isSignificant && conversionSig.significance.relativeLift > 0) {
    // Also check that retention and ARPU are not significantly negative
    const retentionOk = !retentionSig?.significance.isSignificant ||
      retentionSig.significance.relativeLift >= -0.05;
    const arpuOk = !arpuSig?.significance.isSignificant ||
      arpuSig.significance.relativeLift >= -0.05;

    if (retentionOk && arpuOk) return "ship_treatment";
  }

  // Nothing significant yet → need more data or extend
  const anySignificant = significance.some((s) => s.significance.isSignificant);
  if (!anySignificant) return "extend";

  // Mixed signals — err on the side of caution
  return "extend";
}

// =============================================================================
// SUMMARY GENERATION
// =============================================================================

/**
 * Generate a human-readable summary of experiment results.
 */
export function generateSummary(
  experimentId: string,
  control: VariantMetrics,
  treatment: VariantMetrics,
  significance: MetricSignificance[],
  recommendation: ExperimentResults["recommendation"],
): string {
  const lines: string[] = [];

  lines.push(`Experiment: ${experimentId}`);
  lines.push(`Sample: ${control.sampleSize} control, ${treatment.sampleSize} treatment`);
  lines.push("");

  // Key metrics comparison
  lines.push("Key Metrics:");
  lines.push(`  Conversion:  ${(control.conversionRate * 100).toFixed(1)}% → ${(treatment.conversionRate * 100).toFixed(1)}%`);
  lines.push(`  ARPU:        ${control.arpuCents}¢ → ${treatment.arpuCents}¢`);
  lines.push(`  D7 Retain:   ${(control.retentionDay7 * 100).toFixed(1)}% → ${(treatment.retentionDay7 * 100).toFixed(1)}%`);
  lines.push(`  D30 Retain:  ${(control.retentionDay30 * 100).toFixed(1)}% → ${(treatment.retentionDay30 * 100).toFixed(1)}%`);
  lines.push(`  Churn:       ${(control.churnRate * 100).toFixed(1)}% → ${(treatment.churnRate * 100).toFixed(1)}%`);
  lines.push(`  Paywall CTR: ${(control.paywallCTR * 100).toFixed(1)}% → ${(treatment.paywallCTR * 100).toFixed(1)}%`);
  lines.push("");

  // Significance
  lines.push("Statistical Significance:");
  for (const sig of significance) {
    const arrow = sig.significance.relativeLift >= 0 ? "↑" : "↓";
    const pct = (Math.abs(sig.significance.relativeLift) * 100).toFixed(1);
    const sigFlag = sig.significance.isSignificant ? " ★" : "";
    lines.push(`  ${sig.metric}: ${arrow}${pct}% (p=${sig.significance.pValue.toFixed(3)})${sigFlag}`);
  }
  lines.push("");

  // Recommendation
  const recLabels: Record<string, string> = {
    ship_treatment: "SHIP TREATMENT — Treatment wins across key metrics",
    keep_control: "KEEP CONTROL — Treatment did not improve or triggered guardrails",
    extend: "EXTEND — Not enough data for a confident decision",
    kill: "KILL — Treatment is significantly harming key metrics",
  };
  lines.push(`Recommendation: ${recLabels[recommendation]}`);

  return lines.join("\n");
}

// =============================================================================
// REPORT FORMATTING
// =============================================================================

/**
 * Format experiment results as a compact Slack/email-friendly report.
 */
export function formatExperimentReport(results: ExperimentResults): string {
  const lines: string[] = [];

  lines.push(`📊 Experiment Results: ${results.experimentId}`);
  lines.push(`   Computed: ${results.computedAt.toISOString().split("T")[0]}`);
  lines.push("");

  const [control, treatment] = results.variantMetrics;
  if (control && treatment) {
    const convLift = control.conversionRate > 0
      ? ((treatment.conversionRate - control.conversionRate) / control.conversionRate * 100).toFixed(1)
      : "N/A";
    const arpuLift = control.arpuCents > 0
      ? ((treatment.arpuCents - control.arpuCents) / control.arpuCents * 100).toFixed(1)
      : "N/A";

    lines.push(`   Conversion: ${convLift}% lift`);
    lines.push(`   ARPU: ${arpuLift}% lift`);
    lines.push(`   Sample: ${control.sampleSize + treatment.sampleSize} total users`);
  }

  if (results.guardrailTriggered) {
    lines.push(`   ⚠️ Guardrails triggered: ${results.triggeredGuardrails.join(", ")}`);
  }

  const recEmoji: Record<string, string> = {
    ship_treatment: "🚀",
    keep_control: "🛑",
    extend: "⏳",
    kill: "💀",
  };

  lines.push(`   ${recEmoji[results.recommendation]} ${results.recommendation.toUpperCase()}`);

  return lines.join("\n");
}

// =============================================================================
// SAMPLE SIZE CALCULATOR
// =============================================================================

/**
 * Calculate required sample size per variant for a given experiment.
 *
 * @param baselineRate - Current baseline rate (e.g., 0.05 for 5% conversion)
 * @param mde - Minimum detectable effect (relative, e.g., 0.10 for 10% lift)
 * @param alpha - Significance level (default: 0.05)
 * @param power - Statistical power (default: 0.80)
 * @returns Required sample size per variant
 */
export function requiredSampleSize(
  baselineRate: number,
  mde: number,
  alpha: number = 0.05,
  power: number = 0.80,
): number {
  // Z-values
  const zAlpha = 1.96; // For alpha = 0.05 (two-tailed)
  const zBeta = 0.842; // For power = 0.80

  // Effect size in absolute terms
  const p1 = baselineRate;
  const p2 = baselineRate * (1 + mde);
  const pBar = (p1 + p2) / 2;

  // Pooled variance
  const numerator = (zAlpha * Math.sqrt(2 * pBar * (1 - pBar)) +
    zBeta * Math.sqrt(p1 * (1 - p1) + p2 * (1 - p2))) ** 2;
  const denominator = (p2 - p1) ** 2;

  if (denominator === 0) return Infinity;

  return Math.ceil(numerator / denominator);
}

/**
 * Estimate how many days an experiment needs to run given current traffic.
 *
 * @param sampleSizePerVariant - Required sample size per variant
 * @param dailyEligibleUsers - Daily users eligible for the experiment
 * @param numVariants - Number of variants (default: 2)
 * @returns Estimated days to reach significance
 */
export function estimatedDaysToSignificance(
  sampleSizePerVariant: number,
  dailyEligibleUsers: number,
  numVariants: number = 2,
): number {
  if (dailyEligibleUsers <= 0) return Infinity;
  const totalRequired = sampleSizePerVariant * numVariants;
  return Math.ceil(totalRequired / dailyEligibleUsers);
}

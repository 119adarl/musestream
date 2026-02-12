/**
 * =============================================================================
 * MONETIZATION EXPERIMENT FRAMEWORK — Types & Constants
 * =============================================================================
 *
 * A pricing experimentation framework for:
 *   - Freemium limits  (tour caps, feature gates, voice tier thresholds)
 *   - Trial variants   (duration, grace period, feature access)
 *   - Bundle offers    (annual discounts, museum bundles, group pricing)
 *   - Paywall copy     (messaging, urgency, social proof)
 *
 * KEY PRINCIPLES:
 *
 *   1. DETERMINISTIC ASSIGNMENT
 *      Same user always gets the same variant (hash-based bucketing,
 *      no database needed for assignment).
 *
 *   2. GUARDRAILS
 *      Every experiment has automatic kill switches:
 *        - Revenue floor (ARPU, MRR, or conversion rate)
 *        - Retention floor (day-1, day-7, day-30)
 *        - Max exposure % (gradual rollout)
 *        - Auto-stop on statistically significant negative results
 *
 *   3. MUTUAL EXCLUSION
 *      Experiments that touch the same user-visible surface are
 *      mutually exclusive (user is in at most one).
 *
 *   4. IMPACT MEASUREMENT
 *      Every variant tracks:
 *        - Revenue per user (ARPU, LTV projection)
 *        - Conversion rate (free→paid)
 *        - Retention (day-1, 7, 30)
 *        - Engagement (tours completed, Q&A usage)
 *        - Statistical significance (Z-test)
 *
 * =============================================================================
 */

import type { PlanId } from "./plans";

// =============================================================================
// EXPERIMENT DEFINITION
// =============================================================================

/** Unique experiment identifier */
export type ExperimentId = string;

/** Unique variant identifier within an experiment */
export type VariantId = string;

/** The surface area an experiment modifies */
export type ExperimentSurface =
  | "freemium_limits"    // Tour caps, feature gates
  | "trial"              // Trial duration, features, grace period
  | "pricing"            // Price points, discount %
  | "bundle"             // Bundle offers, annual plans, museum bundles
  | "paywall"            // Paywall copy, design, urgency
  | "onboarding"         // First-run experience affecting monetization
  | "retention";         // Re-engagement offers, winback

/** Experiment lifecycle status */
export type ExperimentStatus =
  | "draft"        // Defined but not running
  | "running"      // Actively assigning users
  | "paused"       // Temporarily stopped (guardrail triggered or manual)
  | "completed"    // Reached significance or time limit — locked
  | "killed";      // Permanently stopped (negative results)

/** Why an experiment was paused or killed */
export type StopReason =
  | "guardrail_revenue"
  | "guardrail_retention"
  | "guardrail_conversion"
  | "guardrail_engagement"
  | "manual_pause"
  | "reached_significance"
  | "time_limit"
  | "superseded";

// =============================================================================
// VARIANT
// =============================================================================

/**
 * A single variant in an experiment.
 *
 * The `config` field is polymorphic — its shape depends on the experiment
 * surface. See experiment-variants.ts for concrete variant configs.
 */
export interface ExperimentVariant<TConfig = Record<string, unknown>> {
  /** Unique variant ID (e.g., "control", "trial_14d", "annual_20off") */
  id: VariantId;
  /** Human name for dashboards */
  name: string;
  /** Description of what this variant changes */
  description: string;
  /** Traffic weight (0-100). All weights in an experiment must sum to 100. */
  weight: number;
  /** Whether this is the control (status quo) */
  isControl: boolean;
  /** Variant-specific configuration */
  config: TConfig;
}

// =============================================================================
// GUARDRAILS
// =============================================================================

/**
 * Guardrails define the safety boundaries for an experiment.
 * If any metric crosses its threshold, the experiment is auto-paused.
 */
export interface ExperimentGuardrails {
  /** Minimum ARPU (cents/month). If treatment falls below, pause. */
  minArpuCents?: number;
  /** Maximum acceptable drop in conversion rate (percentage points). */
  maxConversionDropPct?: number;
  /** Minimum day-7 retention rate. If treatment falls below, pause. */
  minRetentionDay7Pct?: number;
  /** Minimum day-30 retention rate */
  minRetentionDay30Pct?: number;
  /** Maximum acceptable increase in churn rate (percentage points) */
  maxChurnIncreasePct?: number;
  /** Minimum sample size per variant before evaluating guardrails */
  minSampleSize: number;
  /** Maximum % of total users exposed to this experiment */
  maxExposurePct: number;
  /** Auto-stop after this many days (null = manual stop only) */
  maxDurationDays: number | null;
  /** Cool-down period in days after stopping before allowing re-run */
  cooldownDays: number;
}

/** Sensible defaults for guardrails */
export const DEFAULT_GUARDRAILS: ExperimentGuardrails = {
  minArpuCents: undefined,        // No ARPU floor by default
  maxConversionDropPct: 5,        // Pause if conversion drops >5pp
  minRetentionDay7Pct: undefined, // Set per-experiment
  minRetentionDay30Pct: undefined,
  maxChurnIncreasePct: 3,         // Pause if churn increases >3pp
  minSampleSize: 100,             // At least 100 users per variant
  maxExposurePct: 50,             // Start at 50%, ramp manually
  maxDurationDays: 30,            // 30 days default
  cooldownDays: 7,                // 7 day cool-down
};

// =============================================================================
// EXPERIMENT DEFINITION
// =============================================================================

/**
 * A complete experiment definition.
 */
export interface Experiment<TConfig = Record<string, unknown>> {
  /** Unique experiment ID */
  id: ExperimentId;
  /** Human-readable name */
  name: string;
  /** What this experiment is testing and why */
  hypothesis: string;
  /** Which surface this experiment modifies */
  surface: ExperimentSurface;
  /** Current status */
  status: ExperimentStatus;
  /** Variants (must include exactly one control) */
  variants: ExperimentVariant<TConfig>[];
  /** Safety guardrails */
  guardrails: ExperimentGuardrails;
  /** When the experiment was created */
  createdAt: Date;
  /** When the experiment started running */
  startedAt: Date | null;
  /** When the experiment was stopped */
  stoppedAt: Date | null;
  /** Why it was stopped */
  stopReason: StopReason | null;
  /** Who is eligible (null = all users) */
  targetAudience: TargetAudience | null;
  /** Mutual exclusion group (experiments in same group can't overlap) */
  exclusionGroup: string | null;
  /** Tags for filtering/search */
  tags: string[];
}

// =============================================================================
// TARGETING
// =============================================================================

/** Who is eligible for an experiment */
export interface TargetAudience {
  /** Only users on these plans */
  plans?: PlanId[];
  /** Only users who signed up after this date */
  signedUpAfter?: Date;
  /** Only users who signed up before this date */
  signedUpBefore?: Date;
  /** Only users who completed at least N tours */
  minToursCompleted?: number;
  /** Only users in these countries */
  countries?: string[];
  /** Only users who have NOT been in any experiment for this surface */
  pristine?: boolean;
  /** Custom predicate key (evaluated at assignment time) */
  customPredicateKey?: string;
}

// =============================================================================
// ASSIGNMENT
// =============================================================================

/** The result of assigning a user to an experiment variant */
export interface ExperimentAssignment {
  /** Experiment ID */
  experimentId: ExperimentId;
  /** Assigned variant ID */
  variantId: VariantId;
  /** The full variant config */
  config: Record<string, unknown>;
  /** Whether this is the control group */
  isControl: boolean;
  /** When this assignment was made */
  assignedAt: Date;
  /** The user's bucket (0-9999) for debugging */
  bucket: number;
}

// =============================================================================
// VARIANT CONFIGS (per surface)
// =============================================================================

/** Config for freemium limit experiments */
export interface FreemiumLimitConfig {
  /** Tours per month for free tier */
  freeTourLimit: number;
  /** Whether free users get walking directions audio */
  freeWalkingAudio: boolean;
  /** Whether free users can access floor plan navigation */
  freeFloorPlans: boolean;
  /** Maximum stops per tour for free users (-1 = unlimited) */
  freeMaxStops: number;
  /** TTS tier for free users */
  freeTTSTier: "free" | "standard";
  /** Whether to show Q&A for free users (limited) */
  freeQAEnabled: boolean;
  /** Max Q&A questions per tour for free users */
  freeQALimit: number;
}

/** Default freemium limits (current production) */
export const DEFAULT_FREEMIUM_CONFIG: FreemiumLimitConfig = {
  freeTourLimit: 1,
  freeWalkingAudio: true,
  freeFloorPlans: true,
  freeMaxStops: -1,
  freeTTSTier: "free",
  freeQAEnabled: true,
  freeQALimit: 3,
};

/** Config for trial experiments */
export interface TrialConfig {
  /** Trial duration in days */
  trialDurationDays: number;
  /** Which plan the trial emulates */
  trialPlan: PlanId;
  /** Whether to require a credit card upfront */
  requireCreditCard: boolean;
  /** Grace period after trial ends (days of continued access) */
  gracePeriodDays: number;
  /** Features available during trial */
  trialFeatures: string[];
  /** Whether to send reminder emails before trial ends */
  sendReminders: boolean;
  /** Days before expiry to send each reminder */
  reminderDaysBefore: number[];
}

/** Default trial config */
export const DEFAULT_TRIAL_CONFIG: TrialConfig = {
  trialDurationDays: 7,
  trialPlan: "plus",
  requireCreditCard: false,
  gracePeriodDays: 0,
  trialFeatures: ["premium_voices", "unlimited_tours", "priority_generation"],
  sendReminders: true,
  reminderDaysBefore: [3, 1],
};

/** Config for bundle offer experiments */
export interface BundleOfferConfig {
  /** Offer type */
  offerType: "annual_discount" | "museum_bundle" | "group_discount" | "seasonal";
  /** Discount percentage (0-100) */
  discountPct: number;
  /** Whether the offer has a deadline */
  hasDeadline: boolean;
  /** Deadline in hours from first view (for urgency) */
  deadlineHours: number;
  /** Number of museums in bundle (for museum_bundle type) */
  bundleMuseumCount?: number;
  /** Number of users required (for group_discount type) */
  groupMinSize?: number;
  /** CTA copy */
  ctaCopy: string;
  /** Offer headline */
  headline: string;
  /** Badge text (e.g., "Save 20%", "Limited Time") */
  badge: string;
}

/** Default bundle config */
export const DEFAULT_BUNDLE_CONFIG: BundleOfferConfig = {
  offerType: "annual_discount",
  discountPct: 20,
  hasDeadline: false,
  deadlineHours: 72,
  ctaCopy: "Get Annual Plan",
  headline: "Save with an annual subscription",
  badge: "Save 20%",
};

/** Config for paywall copy experiments */
export interface PaywallConfig {
  /** Headline on the paywall */
  headline: string;
  /** Subheadline / value prop */
  subheadline: string;
  /** CTA button text */
  ctaText: string;
  /** Whether to show social proof ("1,234 museum lovers chose Plus") */
  showSocialProof: boolean;
  /** Social proof text (if enabled) */
  socialProofText: string;
  /** Whether to show urgency/scarcity */
  showUrgency: boolean;
  /** Urgency text */
  urgencyText: string;
  /** Whether to show feature comparison table */
  showComparisonTable: boolean;
  /** Which plan to highlight */
  highlightPlan: PlanId;
  /** Whether to show "continue with free" link */
  showFreeOption: boolean;
}

/** Default paywall config */
export const DEFAULT_PAYWALL_CONFIG: PaywallConfig = {
  headline: "Unlock your full museum experience",
  subheadline: "Premium voices, unlimited tours, and offline access",
  ctaText: "Start Free Trial",
  showSocialProof: false,
  socialProofText: "",
  showUrgency: false,
  urgencyText: "",
  showComparisonTable: true,
  highlightPlan: "plus",
  showFreeOption: true,
};

// =============================================================================
// METRICS
// =============================================================================

/** Key metrics tracked per experiment variant */
export interface VariantMetrics {
  /** Variant ID */
  variantId: VariantId;
  /** Sample size (users assigned) */
  sampleSize: number;

  // ── Revenue ─────────────────────────────────────────────────────────
  /** Total revenue from this variant cohort (cents) */
  totalRevenueCents: number;
  /** Average revenue per user (cents/month) */
  arpuCents: number;
  /** Free-to-paid conversion rate (0-1) */
  conversionRate: number;
  /** Trial-to-paid conversion rate (0-1, null if no trial) */
  trialConversionRate: number | null;
  /** Average order value (cents) */
  aovCents: number;
  /** Projected lifetime value (cents) — ARPU / churn rate */
  projectedLtvCents: number;

  // ── Retention ───────────────────────────────────────────────────────
  /** Day-1 retention rate (0-1) */
  retentionDay1: number;
  /** Day-7 retention rate (0-1) */
  retentionDay7: number;
  /** Day-30 retention rate (0-1) */
  retentionDay30: number;
  /** Churn rate (monthly, 0-1) */
  churnRate: number;

  // ── Engagement ──────────────────────────────────────────────────────
  /** Average tours completed per user */
  avgToursCompleted: number;
  /** Average stops per tour */
  avgStopsPerTour: number;
  /** Q&A usage rate (users who asked ≥1 question) */
  qaUsageRate: number;
  /** NPS score (if collected) */
  npsScore: number | null;

  // ── Funnel ──────────────────────────────────────────────────────────
  /** Paywall view rate (users who saw paywall / total) */
  paywallViewRate: number;
  /** Paywall click-through rate (users who clicked CTA / viewed) */
  paywallCTR: number;
  /** Checkout completion rate (completed / started) */
  checkoutCompletionRate: number;
}

/** Statistical significance result */
export interface SignificanceResult {
  /** Is the result statistically significant at the given confidence level? */
  isSignificant: boolean;
  /** Z-score */
  zScore: number;
  /** P-value */
  pValue: number;
  /** Confidence level used (e.g., 0.95) */
  confidenceLevel: number;
  /** Relative lift vs. control (e.g., +12.5%) */
  relativeLift: number;
  /** Confidence interval for the lift */
  liftCI: { lower: number; upper: number };
  /** Minimum detectable effect at current sample size */
  mde: number;
}

/** Per-metric significance */
export interface MetricSignificance {
  metric: string;
  controlValue: number;
  treatmentValue: number;
  significance: SignificanceResult;
}

/** Complete experiment results */
export interface ExperimentResults {
  experimentId: ExperimentId;
  /** Metrics per variant */
  variantMetrics: VariantMetrics[];
  /** Statistical significance per key metric */
  significance: MetricSignificance[];
  /** Whether any guardrail was triggered */
  guardrailTriggered: boolean;
  /** Which guardrails were triggered */
  triggeredGuardrails: string[];
  /** Recommended action */
  recommendation: "ship_treatment" | "keep_control" | "extend" | "kill";
  /** Human-readable summary */
  summary: string;
  /** When results were computed */
  computedAt: Date;
}

// =============================================================================
// GUARDRAIL EVALUATION
// =============================================================================

/** Result of checking guardrails for a running experiment */
export interface GuardrailCheck {
  /** Whether all guardrails pass */
  allPass: boolean;
  /** Per-guardrail results */
  checks: Array<{
    name: string;
    passed: boolean;
    threshold: number;
    actual: number;
    message: string;
  }>;
  /** If any failed, the recommended action */
  action: "continue" | "pause" | "kill";
}

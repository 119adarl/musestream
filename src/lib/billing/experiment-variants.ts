/**
 * =============================================================================
 * EXPERIMENT CATALOG — Pre-defined pricing experiments
 * =============================================================================
 *
 * This file contains the concrete experiment definitions that product and
 * growth teams can activate. Each experiment is a complete definition with
 * control + treatment variants, guardrails, and targeting.
 *
 * USAGE:
 *   import { EXPERIMENTS } from "./experiment-variants";
 *   const registry = getExperimentRegistry();
 *   registry.register(EXPERIMENTS.FREEMIUM_LIMIT_GENEROUS);
 *   registry.start("freemium-limit-generous");
 *
 * NAMING CONVENTION:
 *   {surface}_{what}_{direction}
 *   e.g., FREEMIUM_LIMIT_GENEROUS, TRIAL_DURATION_14D, BUNDLE_ANNUAL_30OFF
 *
 * =============================================================================
 */

import type {
  Experiment,
  FreemiumLimitConfig,
  TrialConfig,
  BundleOfferConfig,
  PaywallConfig,
  ExperimentGuardrails,
} from "./experiment-types";

import {
  DEFAULT_GUARDRAILS,
  DEFAULT_FREEMIUM_CONFIG,
  DEFAULT_TRIAL_CONFIG,
  DEFAULT_BUNDLE_CONFIG,
  DEFAULT_PAYWALL_CONFIG,
} from "./experiment-types";

// =============================================================================
// HELPERS
// =============================================================================

function withGuardrails(overrides: Partial<ExperimentGuardrails> = {}): ExperimentGuardrails {
  return { ...DEFAULT_GUARDRAILS, ...overrides };
}

// =============================================================================
// FREEMIUM LIMIT EXPERIMENTS
// =============================================================================

/**
 * Test whether a more generous free tier (3 tours instead of 1)
 * increases activation and retention enough to drive more eventual conversions.
 *
 * Hypothesis: Users who experience more tours discover the product's value
 * faster, leading to higher conversion rates that offset the free usage cost.
 */
export const FREEMIUM_LIMIT_GENEROUS: Experiment<FreemiumLimitConfig> = {
  id: "freemium-limit-generous",
  name: "Generous Free Tier (3 tours/month)",
  hypothesis: "Raising the free tour limit from 1 to 3 will increase day-7 retention by 15%+ and free→paid conversion by 10%+, because users discover product value before hitting the paywall.",
  surface: "freemium_limits",
  status: "draft",
  variants: [
    {
      id: "control",
      name: "Current (1 tour/month)",
      description: "Status quo — 1 free tour per month",
      weight: 50,
      isControl: true,
      config: { ...DEFAULT_FREEMIUM_CONFIG },
    },
    {
      id: "generous_3",
      name: "3 tours/month",
      description: "Triple the free tour limit",
      weight: 50,
      isControl: false,
      config: {
        ...DEFAULT_FREEMIUM_CONFIG,
        freeTourLimit: 3,
      },
    },
  ],
  guardrails: withGuardrails({
    maxConversionDropPct: 3,
    minRetentionDay7Pct: 15,
    minSampleSize: 200,
    maxDurationDays: 45,
  }),
  createdAt: new Date(),
  startedAt: null,
  stoppedAt: null,
  stopReason: null,
  targetAudience: { plans: ["free"] },
  exclusionGroup: "freemium_limits",
  tags: ["freemium", "activation", "retention"],
};

/**
 * Test a restrictive free tier — free users only get 5 stops per tour.
 * Forces earlier paywall encounter.
 *
 * Hypothesis: Showing premium-quality content for 5 stops then gating creates
 * an effective "taste and want more" moment that drives higher conversion.
 */
export const FREEMIUM_LIMIT_STOPS: Experiment<FreemiumLimitConfig> = {
  id: "freemium-limit-stops",
  name: "Free Tier Stop Limit (5 stops/tour)",
  hypothesis: "Limiting free tours to 5 stops (vs unlimited) will increase paywall views by 50%+ and conversion by 15%+, without reducing day-1 retention below 40%.",
  surface: "freemium_limits",
  status: "draft",
  variants: [
    {
      id: "control",
      name: "Unlimited stops",
      description: "Status quo — no stop limit for free users",
      weight: 50,
      isControl: true,
      config: { ...DEFAULT_FREEMIUM_CONFIG },
    },
    {
      id: "limit_5",
      name: "5 stops per tour",
      description: "Free users see first 5 stops, then paywall",
      weight: 50,
      isControl: false,
      config: {
        ...DEFAULT_FREEMIUM_CONFIG,
        freeMaxStops: 5,
      },
    },
  ],
  guardrails: withGuardrails({
    maxConversionDropPct: 2, // Tight — this is aggressive
    minRetentionDay7Pct: 10,
    minSampleSize: 300,
    maxDurationDays: 30,
  }),
  createdAt: new Date(),
  startedAt: null,
  stoppedAt: null,
  stopReason: null,
  targetAudience: { plans: ["free"] },
  exclusionGroup: "freemium_limits",
  tags: ["freemium", "paywall", "conversion"],
};

// =============================================================================
// TRIAL EXPERIMENTS
// =============================================================================

/**
 * Test 14-day trial (vs 7-day default).
 *
 * Hypothesis: Longer trial gives users time to visit multiple museums,
 * which is the activation signal that predicts paid conversion.
 */
export const TRIAL_DURATION_14D: Experiment<TrialConfig> = {
  id: "trial-duration-14d",
  name: "14-Day Trial (vs 7-Day)",
  hypothesis: "A 14-day trial will increase trial→paid conversion by 20%+, because users have time to visit ≥2 museums (our activation trigger).",
  surface: "trial",
  status: "draft",
  variants: [
    {
      id: "control",
      name: "7-day trial",
      description: "Current default — 7 day trial of Plus",
      weight: 50,
      isControl: true,
      config: { ...DEFAULT_TRIAL_CONFIG },
    },
    {
      id: "trial_14d",
      name: "14-day trial",
      description: "Extended 14 day trial of Plus",
      weight: 50,
      isControl: false,
      config: {
        ...DEFAULT_TRIAL_CONFIG,
        trialDurationDays: 14,
        reminderDaysBefore: [7, 3, 1],
      },
    },
  ],
  guardrails: withGuardrails({
    maxConversionDropPct: 5,
    minSampleSize: 150,
    maxDurationDays: 60,
  }),
  createdAt: new Date(),
  startedAt: null,
  stoppedAt: null,
  stopReason: null,
  targetAudience: null, // All users
  exclusionGroup: "trial",
  tags: ["trial", "conversion"],
};

/**
 * Test Pro-tier trial (vs Plus-tier default).
 *
 * Hypothesis: Letting users taste ElevenLabs premium voices creates
 * stronger desire to stay on a paid plan.
 */
export const TRIAL_PRO_TIER: Experiment<TrialConfig> = {
  id: "trial-pro-tier",
  name: "Pro-Tier Trial (Premium Voices)",
  hypothesis: "Trialing Pro (ElevenLabs voices) instead of Plus will increase trial→paid by 25%+ and increase Pro subscriptions specifically, because hearing premium voices is the strongest emotional hook.",
  surface: "trial",
  status: "draft",
  variants: [
    {
      id: "control",
      name: "Plus trial",
      description: "Current default — trial of Plus tier",
      weight: 50,
      isControl: true,
      config: { ...DEFAULT_TRIAL_CONFIG },
    },
    {
      id: "pro_trial",
      name: "Pro trial",
      description: "Trial of Pro tier with ElevenLabs voices",
      weight: 50,
      isControl: false,
      config: {
        ...DEFAULT_TRIAL_CONFIG,
        trialPlan: "pro",
        trialFeatures: [
          "premium_voices",
          "unlimited_tours",
          "priority_generation",
          "offline_downloads",
        ],
      },
    },
  ],
  guardrails: withGuardrails({
    maxConversionDropPct: 5,
    minSampleSize: 150,
    maxDurationDays: 45,
  }),
  createdAt: new Date(),
  startedAt: null,
  stoppedAt: null,
  stopReason: null,
  targetAudience: null,
  exclusionGroup: "trial",
  tags: ["trial", "premium", "voices"],
};

/**
 * Test requiring credit card upfront for trial.
 *
 * Hypothesis: CC-required trials have 3-4x higher conversion rates (industry
 * benchmark), but lower trial starts. Net revenue impact is positive.
 */
export const TRIAL_CC_REQUIRED: Experiment<TrialConfig> = {
  id: "trial-cc-required",
  name: "Credit Card Required for Trial",
  hypothesis: "Requiring CC for trial will reduce trial starts by 50%+ but increase trial→paid conversion by 300%+, resulting in net positive revenue per visitor.",
  surface: "trial",
  status: "draft",
  variants: [
    {
      id: "control",
      name: "No CC required",
      description: "Current default — no credit card needed to start trial",
      weight: 50,
      isControl: true,
      config: { ...DEFAULT_TRIAL_CONFIG },
    },
    {
      id: "cc_required",
      name: "CC required",
      description: "Credit card required to start trial",
      weight: 50,
      isControl: false,
      config: {
        ...DEFAULT_TRIAL_CONFIG,
        requireCreditCard: true,
        gracePeriodDays: 3, // 3-day grace after trial (forgiveness window)
        reminderDaysBefore: [3, 1, 0], // Extra reminder on last day
      },
    },
  ],
  guardrails: withGuardrails({
    maxConversionDropPct: 10, // Wider — we expect lower funnel volume
    minSampleSize: 200,
    maxDurationDays: 45,
    minRetentionDay7Pct: 20,
  }),
  createdAt: new Date(),
  startedAt: null,
  stoppedAt: null,
  stopReason: null,
  targetAudience: null,
  exclusionGroup: "trial",
  tags: ["trial", "credit-card", "conversion"],
};

// =============================================================================
// BUNDLE OFFER EXPERIMENTS
// =============================================================================

/**
 * Test a 30% annual discount (vs 20% default).
 *
 * Hypothesis: A steeper annual discount increases annual plan uptake enough
 * to offset the per-user revenue reduction via lower churn.
 */
export const BUNDLE_ANNUAL_30OFF: Experiment<BundleOfferConfig> = {
  id: "bundle-annual-30off",
  name: "Annual Plan 30% Discount (vs 20%)",
  hypothesis: "Increasing the annual discount from 20% to 30% will increase annual plan adoption by 40%+, resulting in higher net LTV from reduced churn.",
  surface: "bundle",
  status: "draft",
  variants: [
    {
      id: "control",
      name: "20% annual discount",
      description: "Current default — save 20% with annual plan",
      weight: 50,
      isControl: true,
      config: { ...DEFAULT_BUNDLE_CONFIG },
    },
    {
      id: "discount_30",
      name: "30% annual discount",
      description: "Increased discount — save 30% with annual plan",
      weight: 50,
      isControl: false,
      config: {
        ...DEFAULT_BUNDLE_CONFIG,
        discountPct: 30,
        ctaCopy: "Save 30% — Go Annual",
        headline: "Your best museum year starts here",
        badge: "Save 30%",
      },
    },
  ],
  guardrails: withGuardrails({
    minArpuCents: 300, // Don't let ARPU drop below $3/month
    maxConversionDropPct: 3,
    minSampleSize: 200,
    maxDurationDays: 60,
  }),
  createdAt: new Date(),
  startedAt: null,
  stoppedAt: null,
  stopReason: null,
  targetAudience: { plans: ["plus", "pro"] },
  exclusionGroup: "bundle_pricing",
  tags: ["bundle", "annual", "pricing"],
};

/**
 * Test a limited-time urgency offer for annual plans.
 *
 * Hypothesis: Adding a 72-hour deadline to the annual offer increases
 * conversion by creating urgency, without increasing regret/churn.
 */
export const BUNDLE_URGENCY: Experiment<BundleOfferConfig> = {
  id: "bundle-urgency",
  name: "Annual Plan with 72-Hour Deadline",
  hypothesis: "Adding a 72-hour countdown to the annual offer will increase checkout starts by 30%+ and conversion by 20%+, without increasing 30-day churn.",
  surface: "bundle",
  status: "draft",
  variants: [
    {
      id: "control",
      name: "No deadline",
      description: "Current default — always-available annual offer",
      weight: 50,
      isControl: true,
      config: { ...DEFAULT_BUNDLE_CONFIG },
    },
    {
      id: "urgency_72h",
      name: "72-hour deadline",
      description: "Annual offer with 72-hour countdown timer",
      weight: 50,
      isControl: false,
      config: {
        ...DEFAULT_BUNDLE_CONFIG,
        hasDeadline: true,
        deadlineHours: 72,
        ctaCopy: "Claim Your Discount",
        headline: "Limited time: save on your annual plan",
        badge: "Expires in 72h",
      },
    },
  ],
  guardrails: withGuardrails({
    maxChurnIncreasePct: 2, // Tight — urgency shouldn't cause regret
    maxConversionDropPct: 3,
    minSampleSize: 200,
    maxDurationDays: 30,
  }),
  createdAt: new Date(),
  startedAt: null,
  stoppedAt: null,
  stopReason: null,
  targetAudience: null,
  exclusionGroup: "bundle_pricing",
  tags: ["bundle", "urgency", "pricing"],
};

/**
 * Test a museum bundle — discounted access to 3 museums.
 */
export const BUNDLE_MUSEUM_PACK: Experiment<BundleOfferConfig> = {
  id: "bundle-museum-pack",
  name: "3-Museum Bundle Pack",
  hypothesis: "Offering a 3-museum bundle at 25% discount will increase ARPU by 15%+ by encouraging multi-museum usage, which is our strongest retention signal.",
  surface: "bundle",
  status: "draft",
  variants: [
    {
      id: "control",
      name: "No bundle",
      description: "Current default — per-museum pricing only",
      weight: 50,
      isControl: true,
      config: { ...DEFAULT_BUNDLE_CONFIG },
    },
    {
      id: "museum_3pack",
      name: "3-museum bundle",
      description: "25% discount when touring 3+ museums",
      weight: 50,
      isControl: false,
      config: {
        ...DEFAULT_BUNDLE_CONFIG,
        offerType: "museum_bundle",
        discountPct: 25,
        bundleMuseumCount: 3,
        ctaCopy: "Get the Museum Bundle",
        headline: "Tour more museums, pay less",
        badge: "Bundle & Save",
      },
    },
  ],
  guardrails: withGuardrails({
    minArpuCents: 350,
    minSampleSize: 150,
    maxDurationDays: 45,
  }),
  createdAt: new Date(),
  startedAt: null,
  stoppedAt: null,
  stopReason: null,
  targetAudience: { minToursCompleted: 2 },
  exclusionGroup: "bundle_pricing",
  tags: ["bundle", "museum", "retention"],
};

// =============================================================================
// PAYWALL COPY EXPERIMENTS
// =============================================================================

/**
 * Test social proof on the paywall.
 *
 * Hypothesis: Showing "1,234 museum lovers chose Plus this month" increases
 * conversion by leveraging social validation.
 */
export const PAYWALL_SOCIAL_PROOF: Experiment<PaywallConfig> = {
  id: "paywall-social-proof",
  name: "Paywall with Social Proof",
  hypothesis: "Adding social proof ('1,234 museum lovers chose Plus this month') to the paywall will increase conversion by 15%+ by leveraging social validation.",
  surface: "paywall",
  status: "draft",
  variants: [
    {
      id: "control",
      name: "No social proof",
      description: "Current paywall — no social proof element",
      weight: 50,
      isControl: true,
      config: { ...DEFAULT_PAYWALL_CONFIG },
    },
    {
      id: "social_proof",
      name: "With social proof",
      description: "Paywall with social proof counter",
      weight: 50,
      isControl: false,
      config: {
        ...DEFAULT_PAYWALL_CONFIG,
        showSocialProof: true,
        socialProofText: "Join {count} museum lovers who upgraded this month",
      },
    },
  ],
  guardrails: withGuardrails({
    maxConversionDropPct: 3,
    minSampleSize: 300,
    maxDurationDays: 21,
  }),
  createdAt: new Date(),
  startedAt: null,
  stoppedAt: null,
  stopReason: null,
  targetAudience: null,
  exclusionGroup: "paywall_copy",
  tags: ["paywall", "copy", "social-proof"],
};

/**
 * Test emphasizing Pro (vs Plus) as the highlighted plan.
 */
export const PAYWALL_HIGHLIGHT_PRO: Experiment<PaywallConfig> = {
  id: "paywall-highlight-pro",
  name: "Highlight Pro Plan on Paywall",
  hypothesis: "Highlighting Pro instead of Plus on the paywall will increase Pro uptake by 30%+ and overall ARPU by 10%+, because hearing premium voice samples is the top-cited purchase reason.",
  surface: "paywall",
  status: "draft",
  variants: [
    {
      id: "control",
      name: "Highlight Plus",
      description: "Current default — Plus is highlighted as 'popular'",
      weight: 50,
      isControl: true,
      config: { ...DEFAULT_PAYWALL_CONFIG },
    },
    {
      id: "highlight_pro",
      name: "Highlight Pro",
      description: "Pro is highlighted with voice sample CTA",
      weight: 50,
      isControl: false,
      config: {
        ...DEFAULT_PAYWALL_CONFIG,
        highlightPlan: "pro",
        headline: "Hear the difference — Premium voices bring art to life",
        subheadline: "ElevenLabs voices, unlimited tours, offline access",
        ctaText: "Try Pro Free",
      },
    },
  ],
  guardrails: withGuardrails({
    maxConversionDropPct: 5,
    minSampleSize: 200,
    maxDurationDays: 30,
  }),
  createdAt: new Date(),
  startedAt: null,
  stoppedAt: null,
  stopReason: null,
  targetAudience: null,
  exclusionGroup: "paywall_copy",
  tags: ["paywall", "pro", "premium"],
};

// =============================================================================
// EXPERIMENT CATALOG
// =============================================================================

/**
 * All pre-defined experiments, keyed by ID.
 */
export const EXPERIMENTS = {
  // Freemium limits
  FREEMIUM_LIMIT_GENEROUS,
  FREEMIUM_LIMIT_STOPS,

  // Trial variants
  TRIAL_DURATION_14D,
  TRIAL_PRO_TIER,
  TRIAL_CC_REQUIRED,

  // Bundle offers
  BUNDLE_ANNUAL_30OFF,
  BUNDLE_URGENCY,
  BUNDLE_MUSEUM_PACK,

  // Paywall copy
  PAYWALL_SOCIAL_PROOF,
  PAYWALL_HIGHLIGHT_PRO,
} as const;

/** All experiment IDs */
export const EXPERIMENT_IDS = Object.values(EXPERIMENTS).map((e) => e.id);

/** Count of pre-defined experiments */
export const EXPERIMENT_COUNT = Object.keys(EXPERIMENTS).length;

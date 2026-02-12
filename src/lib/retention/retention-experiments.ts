/**
 * =============================================================================
 * RETENTION EXPERIMENTS — A/B testing for retention strategies
 * =============================================================================
 *
 * Test different retention approaches:
 *
 *   TIMING         Different delay windows, delivery hours
 *   CHANNEL        Push vs. email vs. in-app
 *   COPY           Message variants, CTA wording
 *   ACTION SELECT  Different scoring weights, action prioritization
 *   FREQUENCY      Aggressive vs. conservative messaging
 *   PERSONA        Different persona-based targeting rules
 *
 * Built on top of the existing experiment engine (deterministic hashing,
 * guardrails, mutual exclusion) but specialized for retention.
 *
 * =============================================================================
 */

import type {
  RetentionExperiment,
  RetentionVariant,
  RetentionVariantConfig,
  RetentionGuardrails,
  RetentionMetric,
  UserBehaviorProfile,
} from "./retention-types";

// =============================================================================
// DEFAULT GUARDRAILS FOR RETENTION EXPERIMENTS
// =============================================================================

export const DEFAULT_RETENTION_GUARDRAILS: RetentionGuardrails = {
  maxChurnIncreasePct: 2,     // Kill if churn increases by 2pp
  minActionCTR: 0.05,         // Kill if CTR falls below 5%
  maxDismissalRate: 0.40,     // Kill if 40%+ dismiss actions
  minSampleSize: 200,         // Min 200 users per variant
  maxDurationDays: 28,        // Auto-stop after 28 days
};

// =============================================================================
// DETERMINISTIC ASSIGNMENT (mirror of experiment-engine.ts)
// =============================================================================

/** Hash user+experiment to a bucket [0, 9999] for deterministic assignment */
export function retentionHashToBucket(userId: string, experimentId: string): number {
  const input = `retention:${userId}:${experimentId}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return Math.abs(h) % 10000;
}

/** Assign user to a variant based on bucket */
export function assignRetentionVariant(
  userId: string,
  experiment: RetentionExperiment,
): { variantId: string; config: RetentionVariantConfig } | null {
  if (experiment.status !== "running") return null;

  const bucket = retentionHashToBucket(userId, experiment.id);

  // Control takes first N buckets
  const controlMax = Math.round(experiment.controlWeight * 100); // e.g. 50 → 5000
  if (bucket < controlMax) {
    return {
      variantId: experiment.control.id,
      config: experiment.control.config,
    };
  }

  // Remaining buckets split among treatments
  const treatmentBuckets = 10000 - controlMax;
  const treatments = experiment.treatments;
  if (treatments.length === 0) return null;

  let offset = controlMax;
  for (const treatment of treatments) {
    const treatmentMax = offset + Math.round((treatment.weight / (100 - experiment.controlWeight)) * treatmentBuckets);
    if (bucket < treatmentMax) {
      return {
        variantId: treatment.id,
        config: treatment.config,
      };
    }
    offset = treatmentMax;
  }

  // Fallback to last treatment (rounding edge case)
  const last = treatments[treatments.length - 1];
  return { variantId: last.id, config: last.config };
}

// =============================================================================
// METRIC TRACKING
// =============================================================================

/** Metrics collected per variant during an experiment */
export interface RetentionVariantMetrics {
  variantId: string;
  sampleSize: number;
  /** Actions delivered */
  actionsDelivered: number;
  /** Actions clicked (CTR numerator) */
  actionsClicked: number;
  /** Actions dismissed */
  actionsDismissed: number;
  /** Users who returned within 7 days */
  returnedWithin7d: number;
  /** Users who returned within 30 days */
  returnedWithin30d: number;
  /** Tours per user in 30 days */
  toursPerUser30d: number;
  /** Users who shared */
  shared: number;
  /** Users who upgraded (free→paid) */
  upgraded: number;
  /** Users who churned (30d) */
  churned30d: number;
}

/** Compute derived metrics from raw variant metrics */
export function computeDerivedMetrics(metrics: RetentionVariantMetrics): {
  ctr: number;
  dismissalRate: number;
  returnRate7d: number;
  returnRate30d: number;
  shareRate: number;
  upgradeRate: number;
  churnRate30d: number;
} {
  const safe = (num: number, den: number) => den > 0 ? num / den : 0;
  return {
    ctr: safe(metrics.actionsClicked, metrics.actionsDelivered),
    dismissalRate: safe(metrics.actionsDismissed, metrics.actionsDelivered),
    returnRate7d: safe(metrics.returnedWithin7d, metrics.sampleSize),
    returnRate30d: safe(metrics.returnedWithin30d, metrics.sampleSize),
    shareRate: safe(metrics.shared, metrics.sampleSize),
    upgradeRate: safe(metrics.upgraded, metrics.sampleSize),
    churnRate30d: safe(metrics.churned30d, metrics.sampleSize),
  };
}

// =============================================================================
// GUARDRAIL EVALUATION
// =============================================================================

/** Evaluate guardrails for a running experiment */
export function evaluateRetentionGuardrails(
  experiment: RetentionExperiment,
  controlMetrics: RetentionVariantMetrics,
  treatmentMetrics: RetentionVariantMetrics,
): { passed: boolean; violations: string[] } {
  const violations: string[] = [];
  const guardrails = experiment.guardrails;

  // Skip evaluation if sample size is too small
  if (controlMetrics.sampleSize < guardrails.minSampleSize ||
      treatmentMetrics.sampleSize < guardrails.minSampleSize) {
    return { passed: true, violations: [] };
  }

  const controlDerived = computeDerivedMetrics(controlMetrics);
  const treatmentDerived = computeDerivedMetrics(treatmentMetrics);

  // Churn check
  const churnDelta = (treatmentDerived.churnRate30d - controlDerived.churnRate30d) * 100;
  if (churnDelta > guardrails.maxChurnIncreasePct) {
    violations.push(
      `Churn increased by ${churnDelta.toFixed(1)}pp (max ${guardrails.maxChurnIncreasePct}pp)`,
    );
  }

  // CTR check
  if (treatmentDerived.ctr < guardrails.minActionCTR) {
    violations.push(
      `CTR is ${(treatmentDerived.ctr * 100).toFixed(1)}% (min ${guardrails.minActionCTR * 100}%)`,
    );
  }

  // Dismissal check
  if (treatmentDerived.dismissalRate > guardrails.maxDismissalRate) {
    violations.push(
      `Dismissal rate is ${(treatmentDerived.dismissalRate * 100).toFixed(1)}% (max ${guardrails.maxDismissalRate * 100}%)`,
    );
  }

  return {
    passed: violations.length === 0,
    violations,
  };
}

// =============================================================================
// STATISTICAL SIGNIFICANCE
// =============================================================================

/** Two-proportion Z-test for comparing variant metrics */
export function retentionZTest(
  control: { successes: number; total: number },
  treatment: { successes: number; total: number },
): { zScore: number; pValue: number; significant: boolean } {
  if (control.total === 0 || treatment.total === 0) {
    return { zScore: 0, pValue: 1, significant: false };
  }

  const p1 = control.successes / control.total;
  const p2 = treatment.successes / treatment.total;
  const pPooled = (control.successes + treatment.successes) / (control.total + treatment.total);

  if (pPooled === 0 || pPooled === 1) {
    return { zScore: 0, pValue: 1, significant: false };
  }

  const se = Math.sqrt(pPooled * (1 - pPooled) * (1 / control.total + 1 / treatment.total));
  if (se === 0) return { zScore: 0, pValue: 1, significant: false };

  const z = (p2 - p1) / se;
  const pValue = 2 * (1 - normalCDF(Math.abs(z)));

  return {
    zScore: Math.round(z * 100) / 100,
    pValue: Math.round(pValue * 10000) / 10000,
    significant: pValue < 0.05,
  };
}

/** Standard normal CDF approximation (Abramowitz & Stegun) */
function normalCDF(x: number): number {
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1 / (1 + p * absX);
  const y = 1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX / 2);
  return 0.5 * (1 + sign * y);
}

// =============================================================================
// PRE-BUILT EXPERIMENT DEFINITIONS
// =============================================================================

export const RETENTION_EXPERIMENTS: Record<string, RetentionExperiment> = {
  /** Test aggressive vs. conservative messaging frequency */
  FREQUENCY_AGGRESSIVE: {
    id: "ret-freq-aggressive",
    name: "Aggressive vs. conservative messaging",
    hypothesis: "More frequent messages increase return rate without significantly increasing dismissal",
    status: "draft",
    testDimension: "frequency",
    control: {
      id: "control",
      name: "Standard frequency",
      description: "Default frequency caps",
      weight: 50,
      config: {},
    },
    treatments: [
      {
        id: "aggressive",
        name: "2x frequency",
        description: "Double the frequency caps for push and email",
        weight: 50,
        config: {
          frequencyOverrides: {
            push_notification: { maxPerDay: 2, maxPerWeek: 5, maxPerMonth: 15, minIntervalHours: 6 },
            email: { maxPerDay: 1, maxPerWeek: 3, maxPerMonth: 10, minIntervalHours: 12 },
          },
        },
      },
    ],
    controlWeight: 50,
    minSampleSize: 200,
    primaryMetric: "return_rate_7d",
    guardrails: DEFAULT_RETENTION_GUARDRAILS,
    startedAt: null,
    stoppedAt: null,
  },

  /** Test early vs. delayed return-visit nudge */
  TIMING_EARLY_NUDGE: {
    id: "ret-timing-early",
    name: "Early return-visit nudge (24h vs 48h)",
    hypothesis: "Nudging users 24h after their tour (vs 48h) increases return rate",
    status: "draft",
    testDimension: "timing",
    control: {
      id: "control",
      name: "48h delay (default)",
      description: "Default 48-hour delay for return-visit actions",
      weight: 50,
      config: {},
    },
    treatments: [
      {
        id: "early-24h",
        name: "24h delay",
        description: "Reduce return-visit delay to 24 hours",
        weight: 50,
        config: {
          timingOverrides: {
            return_visit: { minDelayHours: 24 },
          },
        },
      },
    ],
    controlWeight: 50,
    minSampleSize: 300,
    primaryMetric: "return_rate_7d",
    guardrails: DEFAULT_RETENTION_GUARDRAILS,
    startedAt: null,
    stoppedAt: null,
  },

  /** Test push-first vs. email-first channel preference */
  CHANNEL_PUSH_VS_EMAIL: {
    id: "ret-channel-preference",
    name: "Push-first vs. email-first",
    hypothesis: "Push notifications as primary channel drive higher action engagement than email",
    status: "draft",
    testDimension: "channel",
    control: {
      id: "control",
      name: "Push-first (default)",
      description: "Push notification is the preferred channel",
      weight: 50,
      config: {},
    },
    treatments: [
      {
        id: "email-first",
        name: "Email-first",
        description: "Prefer email over push for all actions",
        weight: 50,
        config: {
          // Scoring weights emphasize email-friendly content
          scoringWeights: { museumAffinity: 0.25 },
        },
      },
    ],
    controlWeight: 50,
    minSampleSize: 250,
    primaryMetric: "action_ctr",
    guardrails: DEFAULT_RETENTION_GUARDRAILS,
    startedAt: null,
    stoppedAt: null,
  },

  /** Test winback with vs without incentive */
  WINBACK_INCENTIVE: {
    id: "ret-winback-incentive",
    name: "Winback with free tour incentive",
    hypothesis: "Offering a free premium tour to lapsed users significantly increases reactivation",
    status: "draft",
    testDimension: "copy",
    control: {
      id: "control",
      name: "Gentle winback (no incentive)",
      description: "Standard winback message without incentive",
      weight: 50,
      config: {},
    },
    treatments: [
      {
        id: "incentive",
        name: "Free tour incentive",
        description: "Winback with a free premium tour offer",
        weight: 50,
        config: {
          copyOverrides: {
            "winback-gentle": {
              title: "A free premium tour, just for you",
              body: "We'd love you back. Here's a complimentary premium tour at any museum — no strings attached. Valid for 7 days.",
            },
          },
        },
      },
    ],
    controlWeight: 50,
    minSampleSize: 150,
    primaryMetric: "return_rate_30d",
    guardrails: {
      ...DEFAULT_RETENTION_GUARDRAILS,
      maxDurationDays: 42, // 6 weeks (longer for winback measurement)
    },
    startedAt: null,
    stoppedAt: null,
  },

  /** Test scholar-heavy scoring for academic users */
  PERSONA_SCHOLAR_BOOST: {
    id: "ret-persona-scholar",
    name: "Scholar persona boost",
    hypothesis: "Increasing scholarly follow-up priority for academic users improves retention",
    status: "draft",
    testDimension: "persona_targeting",
    control: {
      id: "control",
      name: "Default scoring",
      description: "Standard scoring weights",
      weight: 50,
      config: {},
    },
    treatments: [
      {
        id: "scholar-boost",
        name: "Scholar persona boost",
        description: "Increase persona fit weight for scholarly actions",
        weight: 50,
        config: {
          scoringWeights: { personaFit: 0.35, engagement: 0.25 },
        },
      },
    ],
    controlWeight: 50,
    minSampleSize: 100,
    primaryMetric: "tours_per_user_30d",
    guardrails: DEFAULT_RETENTION_GUARDRAILS,
    startedAt: null,
    stoppedAt: null,
  },
};

/** Get all experiments */
export function getAllRetentionExperiments(): RetentionExperiment[] {
  return Object.values(RETENTION_EXPERIMENTS);
}

/** Get running experiments */
export function getRunningRetentionExperiments(): RetentionExperiment[] {
  return Object.values(RETENTION_EXPERIMENTS).filter((e) => e.status === "running");
}

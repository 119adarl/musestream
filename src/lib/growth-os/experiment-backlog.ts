/**
 * =============================================================================
 * EXPERIMENT BACKLOG — ICE-scored experiment prioritization
 * =============================================================================
 *
 * Every growth experiment goes through a structured lifecycle:
 *
 *   IDEA          Captured from data, user research, competitor analysis
 *   SCORED        ICE score calculated (Impact × Confidence × Ease)
 *   DESIGNED      Hypothesis, variants, success metrics, guardrails defined
 *   QUEUED        Ready to launch, waiting for experiment slot
 *   RUNNING       Live in production, collecting data
 *   ANALYZING     Data collected, awaiting significance
 *   DECIDED       Ship / kill / iterate decision made
 *   SHIPPED       Winner rolled out to 100%
 *   ARCHIVED      Learnings documented, no longer active
 *
 * ICE SCORING:
 *   Impact (1-10)      — Expected revenue/retention impact if successful
 *   Confidence (1-10)  — How sure are we this will work? (data, research, gut)
 *   Ease (1-10)        — How easy is it to build and ship? (eng effort, risk)
 *   ICE Score = Impact × Confidence × Ease / 10 (normalized to 0-100)
 *
 * =============================================================================
 */

import type { ExperimentSurface } from "../billing/experiment-types";

// =============================================================================
// TYPES
// =============================================================================

export type BacklogStatus =
  | "idea"
  | "scored"
  | "designed"
  | "queued"
  | "running"
  | "analyzing"
  | "decided"
  | "shipped"
  | "archived";

export type ExperimentCategory =
  | "pricing"             // Price points, plan positioning
  | "free_limits"         // Freemium gate adjustments
  | "trial"              // Trial length, features, credit card
  | "paywall"            // Paywall timing, copy, design
  | "checkout"           // Checkout flow optimization
  | "churn"              // Retention, cancellation, win-back
  | "onboarding"         // Activation, first-value delivery
  | "engagement"         // Feature adoption, habit formation
  | "referral";          // Viral loops, sharing

export interface ICEScore {
  /** Expected revenue/retention impact if successful (1-10) */
  impact: number;
  /** How sure are we this will work? (1-10) */
  confidence: number;
  /** How easy to build and ship? (1-10) */
  ease: number;
  /** Computed: (impact × confidence × ease) / 10, normalized to 0-100 */
  score: number;
  /** Rationale for each score */
  rationale: {
    impact: string;
    confidence: string;
    ease: string;
  };
}

export interface BacklogItem {
  id: string;
  title: string;
  hypothesis: string;
  category: ExperimentCategory;
  surface: ExperimentSurface;
  status: BacklogStatus;
  ice: ICEScore;
  /** Primary metric this experiment aims to move */
  primaryMetric: string;
  /** Secondary metrics to monitor */
  secondaryMetrics: string[];
  /** Expected lift on primary metric (e.g., "+15% conversion") */
  expectedLift: string;
  /** Required sample size per variant */
  sampleSizeRequired: number;
  /** Estimated days to run */
  estimatedDays: number;
  /** Engineering effort in story points */
  engineeringEffort: number;
  /** Dependencies (other experiments, features, data) */
  dependencies: string[];
  /** Who proposed this */
  proposedBy: string;
  /** Decision and learnings (filled after experiment) */
  decision?: ExperimentDecision;
  /** When the item was created */
  createdAt: string;
  /** Tags for filtering */
  tags: string[];
}

export interface ExperimentDecision {
  outcome: "ship" | "kill" | "iterate" | "inconclusive";
  actualLift: string;
  wasSignificant: boolean;
  learnings: string[];
  nextSteps: string[];
  decidedAt: string;
  decidedBy: string;
}

// =============================================================================
// ICE SCORING
// =============================================================================

/** Compute ICE score */
export function computeICE(impact: number, confidence: number, ease: number): number {
  return Math.round((impact * confidence * ease) / 10);
}

/** Create a full ICE score object */
export function createICEScore(
  impact: number,
  confidence: number,
  ease: number,
  rationale: ICEScore["rationale"],
): ICEScore {
  return {
    impact: Math.min(10, Math.max(1, impact)),
    confidence: Math.min(10, Math.max(1, confidence)),
    ease: Math.min(10, Math.max(1, ease)),
    score: computeICE(impact, confidence, ease),
    rationale,
  };
}

/** Sort backlog items by ICE score (highest first) */
export function prioritizeBacklog(items: BacklogItem[]): BacklogItem[] {
  return [...items].sort((a, b) => b.ice.score - a.ice.score);
}

/** Get items ready to queue (scored + designed) */
export function getQueueReady(items: BacklogItem[]): BacklogItem[] {
  return prioritizeBacklog(items.filter((i) => i.status === "designed"));
}

// =============================================================================
// EXPERIMENT BACKLOG — TOP 20 EXPERIMENTS
// =============================================================================

export const EXPERIMENT_BACKLOG: BacklogItem[] = [
  // ─── TOP 5: IMPLEMENTATION-READY ──────────────────────────────────

  {
    id: "exp-001",
    title: "Value-moment paywall: Show upgrade after 3rd stop audio play",
    hypothesis: "Showing the paywall after the user plays audio on their 3rd stop (peak engagement moment) will increase conversion by 25%+ vs. showing it at tour limit.",
    category: "paywall",
    surface: "paywall",
    status: "designed",
    ice: createICEScore(9, 8, 8, {
      impact: "Paywall timing is the highest-leverage conversion lever. Moving from limit-based to value-moment-based should dramatically improve intent.",
      confidence: "Industry data shows 2-3x conversion lift from contextual paywalls. Our own data shows 3rd stop is peak engagement.",
      ease: "Requires behavioral trigger system + paywall component changes. Medium lift, well-scoped.",
    }),
    primaryMetric: "free_to_paid_conversion",
    secondaryMetrics: ["paywall_dismiss_rate", "tour_completion_rate", "nps"],
    expectedLift: "+25% free-to-paid conversion",
    sampleSizeRequired: 2000,
    estimatedDays: 21,
    engineeringEffort: 5,
    dependencies: ["paywall-trigger-system"],
    proposedBy: "growth-pm",
    createdAt: "2026-01-15",
    tags: ["high-priority", "q1", "conversion"],
  },

  {
    id: "exp-002",
    title: "Cancellation intercept: Offer 50% off for 3 months",
    hypothesis: "Intercepting cancellation with a 50%-off-for-3-months offer will save 30%+ of would-be churners, with positive ROI vs. full churn.",
    category: "churn",
    surface: "retention",
    status: "designed",
    ice: createICEScore(9, 9, 7, {
      impact: "Each saved subscriber is worth $60-120 in LTV. Even 20% save rate is highly impactful.",
      confidence: "Retention offers are proven across SaaS. Spotify, Netflix, and others report 25-40% save rates.",
      ease: "Requires cancellation flow rework + discount coupon creation. Moderate engineering.",
    }),
    primaryMetric: "churn_rate",
    secondaryMetrics: ["save_rate", "resubscribe_rate_90d", "arpu_saved_cohort"],
    expectedLift: "-30% monthly churn",
    sampleSizeRequired: 500,
    estimatedDays: 30,
    engineeringEffort: 5,
    dependencies: ["cancellation-intercept-flow"],
    proposedBy: "growth-pm",
    createdAt: "2026-01-15",
    tags: ["high-priority", "q1", "retention"],
  },

  {
    id: "exp-003",
    title: "Checkout trust signals: Money-back guarantee + security badges",
    hypothesis: "Adding a 30-day money-back guarantee and security badges to checkout will reduce drop-off by 20%+ by addressing the #1 checkout objection (trust).",
    category: "checkout",
    surface: "paywall",
    status: "designed",
    ice: createICEScore(8, 8, 9, {
      impact: "Checkout drop-off is 65%. Even 10% improvement = significant revenue.",
      confidence: "Trust signals are well-studied. Baymard Institute reports 17% abandonment from trust concerns.",
      ease: "Mostly copy/design changes on checkout page. Very low engineering risk.",
    }),
    primaryMetric: "checkout_completion_rate",
    secondaryMetrics: ["refund_rate", "time_to_purchase", "checkout_page_bounce"],
    expectedLift: "+20% checkout completion",
    sampleSizeRequired: 1500,
    estimatedDays: 14,
    engineeringEffort: 3,
    dependencies: [],
    proposedBy: "growth-pm",
    createdAt: "2026-01-15",
    tags: ["high-priority", "q1", "checkout"],
  },

  {
    id: "exp-004",
    title: "Pro voice preview: Let free users hear 30s of ElevenLabs voice",
    hypothesis: "Letting free users hear a 30-second ElevenLabs voice preview on their first tour will increase Pro plan uptake by 40%+, because hearing is believing.",
    category: "pricing",
    surface: "paywall",
    status: "designed",
    ice: createICEScore(8, 7, 8, {
      impact: "Pro is 2x price of Plus. Shifting even 10% of upgrades from Plus to Pro doubles upgrade ARPU.",
      confidence: "Voice quality is the #1 cited reason for Pro in our surveys. Preview should amplify this.",
      ease: "Requires voice sample generation + UI component. Moderate but contained.",
    }),
    primaryMetric: "pro_plan_uptake_rate",
    secondaryMetrics: ["arpu", "paywall_ctr", "voice_preview_play_rate"],
    expectedLift: "+40% Pro plan uptake",
    sampleSizeRequired: 2500,
    estimatedDays: 28,
    engineeringEffort: 5,
    dependencies: ["voice-preview-component"],
    proposedBy: "growth-pm",
    createdAt: "2026-01-15",
    tags: ["high-priority", "q1", "arpu"],
  },

  {
    id: "exp-005",
    title: "14-day trial with 2-day grace period",
    hypothesis: "Extending trial from 7 to 14 days with a 2-day grace period will increase trial-to-paid by 25%+, because users need 2 museum visits to activate.",
    category: "trial",
    surface: "trial",
    status: "designed",
    ice: createICEScore(8, 8, 7, {
      impact: "Trial-to-paid is currently 22%. Moving to 28%+ adds significant MRR.",
      confidence: "Data shows users who visit 2+ museums convert at 3.5x the rate. 14 days gives time for a second visit.",
      ease: "Trial config is already parameterized in experiment system. Grace period needs new logic.",
    }),
    primaryMetric: "trial_to_paid_conversion",
    secondaryMetrics: ["trial_activation_rate", "museums_visited_during_trial", "d30_retention"],
    expectedLift: "+25% trial-to-paid conversion",
    sampleSizeRequired: 1000,
    estimatedDays: 45,
    engineeringEffort: 3,
    dependencies: [],
    proposedBy: "growth-pm",
    createdAt: "2026-01-15",
    tags: ["high-priority", "q1", "trial"],
  },

  // ─── NEXT 5: READY TO DESIGN ─────────────────────────────────────

  {
    id: "exp-006",
    title: "Smart downgrade path: Offer Plus instead of full cancel",
    hypothesis: "Offering a downgrade to Plus (from Pro) during cancellation will retain 40%+ of Pro churners at a lower but non-zero revenue.",
    category: "churn",
    surface: "retention",
    status: "scored",
    ice: createICEScore(7, 8, 8, {
      impact: "Pro churn is highest-value churn. Retaining at Plus preserves 50% of ARPU.",
      confidence: "Downgrade paths are standard practice. Data shows many Pro churners cite price, not dissatisfaction.",
      ease: "Plan change is already supported. Needs UI flow in cancellation modal.",
    }),
    primaryMetric: "pro_churn_rate",
    secondaryMetrics: ["downgrade_acceptance_rate", "subsequent_churn_90d"],
    expectedLift: "-40% Pro churn (net)",
    sampleSizeRequired: 300,
    estimatedDays: 30,
    engineeringEffort: 3,
    dependencies: ["cancellation-intercept-flow"],
    proposedBy: "growth-pm",
    createdAt: "2026-01-20",
    tags: ["q1", "retention", "pro"],
  },

  {
    id: "exp-007",
    title: "Usage visibility dashboard: Show remaining tours prominently",
    hypothesis: "Showing a prominent usage meter (3 of 10 tours used) will increase upgrade urgency by 20%+ when users approach their limit.",
    category: "pricing",
    surface: "freemium_limits",
    status: "scored",
    ice: createICEScore(6, 7, 9, {
      impact: "Moderate — helps users self-select into upgrades at the right moment.",
      confidence: "Usage dashboards are proven in cloud/API products. Less tested in consumer apps.",
      ease: "Very easy — UI component only, data already available.",
    }),
    primaryMetric: "upgrade_rate_at_80pct_usage",
    secondaryMetrics: ["paywall_view_rate", "tour_start_rate"],
    expectedLift: "+20% natural upgrade rate",
    sampleSizeRequired: 3000,
    estimatedDays: 21,
    engineeringEffort: 2,
    dependencies: [],
    proposedBy: "growth-pm",
    createdAt: "2026-01-20",
    tags: ["q1", "billing-ux"],
  },

  {
    id: "exp-008",
    title: "Annual plan social proof: Show subscriber count on pricing page",
    hypothesis: "Showing 'Join 5,000+ museum lovers on the annual plan' will increase annual plan selection by 15%+.",
    category: "pricing",
    surface: "paywall",
    status: "scored",
    ice: createICEScore(6, 7, 9, {
      impact: "Annual plans have 40% lower churn. More annual = higher LTV.",
      confidence: "Social proof lifts are well-documented (5-15% typical).",
      ease: "Copy change only + dynamic count component.",
    }),
    primaryMetric: "annual_plan_selection_rate",
    secondaryMetrics: ["annual_churn_rate", "ltv_by_billing_cycle"],
    expectedLift: "+15% annual plan selection",
    sampleSizeRequired: 2000,
    estimatedDays: 21,
    engineeringEffort: 2,
    dependencies: [],
    proposedBy: "growth-pm",
    createdAt: "2026-01-20",
    tags: ["q2", "pricing", "social-proof"],
  },

  {
    id: "exp-009",
    title: "Post-tour upgrade nudge: Contextual upgrade after first completed tour",
    hypothesis: "Showing a celebration + upgrade nudge immediately after first tour completion (emotional high) will convert 10%+ of free users.",
    category: "paywall",
    surface: "paywall",
    status: "scored",
    ice: createICEScore(7, 6, 8, {
      impact: "First tour completion is the activation moment. High-intent context.",
      confidence: "Moderate — contextual nudges work but can also annoy. Need to A/B carefully.",
      ease: "Requires post-tour interstitial component + experiment wiring.",
    }),
    primaryMetric: "free_to_paid_conversion",
    secondaryMetrics: ["nudge_dismiss_rate", "nps_post_nudge"],
    expectedLift: "+10% conversion from first-tour completers",
    sampleSizeRequired: 2500,
    estimatedDays: 21,
    engineeringEffort: 4,
    dependencies: ["value-moment-system"],
    proposedBy: "growth-pm",
    createdAt: "2026-01-20",
    tags: ["q2", "paywall", "activation"],
  },

  {
    id: "exp-010",
    title: "Transparent refund policy: Add 'No questions asked, 30-day refund' badge",
    hypothesis: "Explicitly showing a no-questions-asked refund policy reduces purchase anxiety and increases conversion by 12%+.",
    category: "checkout",
    surface: "paywall",
    status: "scored",
    ice: createICEScore(6, 8, 10, {
      impact: "Moderate direct lift, but also reduces support tickets and chargebacks.",
      confidence: "Well-established e-commerce practice. Low risk.",
      ease: "Pure copy/badge change. Zero engineering risk.",
    }),
    primaryMetric: "checkout_completion_rate",
    secondaryMetrics: ["refund_request_rate", "support_ticket_rate"],
    expectedLift: "+12% checkout completion",
    sampleSizeRequired: 1500,
    estimatedDays: 14,
    engineeringEffort: 1,
    dependencies: [],
    proposedBy: "growth-pm",
    createdAt: "2026-01-20",
    tags: ["q1", "checkout", "trust"],
  },

  // ─── NEXT 10: IDEAS ───────────────────────────────────────────────

  {
    id: "exp-011",
    title: "Paywall fatigue detection: Reduce paywall frequency for repeat dismissers",
    hypothesis: "Reducing paywall frequency for users who have dismissed 3+ times will improve NPS by 10+ points without hurting conversion.",
    category: "paywall",
    surface: "paywall",
    status: "idea",
    ice: createICEScore(5, 6, 7, {
      impact: "Prevents negative brand perception. Indirect revenue via retention.",
      confidence: "Paywall fatigue is real but hard to measure. Need to instrument first.",
      ease: "Needs dismissal tracking + frequency capping logic.",
    }),
    primaryMetric: "nps",
    secondaryMetrics: ["paywall_conversion_rate", "paywall_dismiss_rate", "d30_retention"],
    expectedLift: "+10 NPS points for high-frequency users",
    sampleSizeRequired: 3000,
    estimatedDays: 30,
    engineeringEffort: 4,
    dependencies: ["paywall-fatigue-tracking"],
    proposedBy: "growth-pm",
    createdAt: "2026-02-01",
    tags: ["q2", "ux", "nps"],
  },

  {
    id: "exp-012",
    title: "Museum-specific upgrade prompt: 'Unlock all of [museum name]'",
    hypothesis: "Personalized, museum-specific upgrade copy will outperform generic copy by 20%+.",
    category: "paywall",
    surface: "paywall",
    status: "idea",
    ice: createICEScore(7, 5, 6, {
      impact: "Personalization typically lifts 10-30%.",
      confidence: "Moderate — museum context may not be the primary purchase driver for all users.",
      ease: "Needs museum name in paywall context + copy variants per museum.",
    }),
    primaryMetric: "paywall_ctr",
    secondaryMetrics: ["conversion_by_museum", "engagement_post_upgrade"],
    expectedLift: "+20% paywall CTR",
    sampleSizeRequired: 5000,
    estimatedDays: 28,
    engineeringEffort: 4,
    dependencies: ["museum-context-in-paywall"],
    proposedBy: "growth-pm",
    createdAt: "2026-02-01",
    tags: ["q2", "personalization"],
  },

  {
    id: "exp-013",
    title: "Seasonal pricing: Summer museum pass bundle",
    hypothesis: "A seasonal 'Summer Museum Pass' bundle will drive 30%+ more annual subscriptions during peak visit season (May-Aug).",
    category: "pricing",
    surface: "bundle",
    status: "idea",
    ice: createICEScore(7, 5, 5, {
      impact: "Seasonal bundles capture intent at peak demand.",
      confidence: "Seasonal offers work for travel products, less tested for museum apps.",
      ease: "Requires marketing coordination, dynamic pricing, and time-bounded offers.",
    }),
    primaryMetric: "annual_subscription_rate_summer",
    secondaryMetrics: ["arpu", "summer_retention"],
    expectedLift: "+30% annual subscriptions (May-Aug)",
    sampleSizeRequired: 3000,
    estimatedDays: 90,
    engineeringEffort: 5,
    dependencies: ["seasonal-offer-system"],
    proposedBy: "growth-pm",
    createdAt: "2026-02-01",
    tags: ["q2", "seasonal", "pricing"],
  },

  {
    id: "exp-014",
    title: "Group discount: 20% off for groups of 4+",
    hypothesis: "Offering group discounts will increase same-day sign-ups by 40%+ when visitors tour together.",
    category: "pricing",
    surface: "bundle",
    status: "idea",
    ice: createICEScore(6, 5, 5, {
      impact: "Group tours are a strong retention signal. Group pricing captures this.",
      confidence: "Museum visits are often social. But group buying UX is complex.",
      ease: "Needs group creation flow + shared checkout. Significant engineering.",
    }),
    primaryMetric: "group_conversion_rate",
    secondaryMetrics: ["group_size_avg", "group_retention_d30"],
    expectedLift: "+40% same-day group sign-ups",
    sampleSizeRequired: 1000,
    estimatedDays: 45,
    engineeringEffort: 8,
    dependencies: ["group-tour-system"],
    proposedBy: "growth-pm",
    createdAt: "2026-02-01",
    tags: ["q3", "group", "pricing"],
  },

  {
    id: "exp-015",
    title: "Win-back email: 7-day post-churn re-engagement with free tour",
    hypothesis: "Sending a free tour credit 7 days after churn will win back 8%+ of churned users.",
    category: "churn",
    surface: "retention",
    status: "idea",
    ice: createICEScore(6, 7, 7, {
      impact: "Moderate — win-back is lower value than prevention but still positive ROI.",
      confidence: "Win-back emails are well-studied. 5-15% reactivation is typical.",
      ease: "Requires email automation + tour credit system. Medium effort.",
    }),
    primaryMetric: "win_back_rate",
    secondaryMetrics: ["resubscribe_rate_30d", "won_back_ltv"],
    expectedLift: "+8% win-back from churned users",
    sampleSizeRequired: 500,
    estimatedDays: 60,
    engineeringEffort: 4,
    dependencies: ["email-automation"],
    proposedBy: "growth-pm",
    createdAt: "2026-02-01",
    tags: ["q2", "win-back", "email"],
  },

  {
    id: "exp-016",
    title: "Checkout page simplification: Single-page checkout with progress indicator",
    hypothesis: "Replacing multi-step checkout with a single-page layout will reduce abandonment by 15%+.",
    category: "checkout",
    surface: "paywall",
    status: "idea",
    ice: createICEScore(6, 6, 6, {
      impact: "Checkout simplification typically yields 10-20% lift.",
      confidence: "Single-page checkouts are trendy but not universally better.",
      ease: "Stripe Checkout handles this, but we'd need to evaluate embedded vs hosted.",
    }),
    primaryMetric: "checkout_completion_rate",
    secondaryMetrics: ["time_on_checkout", "support_tickets_billing"],
    expectedLift: "+15% checkout completion",
    sampleSizeRequired: 2000,
    estimatedDays: 21,
    engineeringEffort: 5,
    dependencies: [],
    proposedBy: "growth-pm",
    createdAt: "2026-02-01",
    tags: ["q2", "checkout"],
  },

  {
    id: "exp-017",
    title: "Free tier Q&A gate: Limit Q&A to 1 question (currently 3)",
    hypothesis: "Reducing free Q&A from 3 to 1 question will increase paywall encounters and conversion by 15%+.",
    category: "free_limits",
    surface: "freemium_limits",
    status: "idea",
    ice: createICEScore(6, 5, 8, {
      impact: "Q&A is a strong value feature. Gating it earlier may drive upgrades.",
      confidence: "Moderate — could also reduce activation if too aggressive.",
      ease: "Config change in experiment system. Very easy.",
    }),
    primaryMetric: "free_to_paid_conversion",
    secondaryMetrics: ["qa_usage_rate", "d7_retention", "nps"],
    expectedLift: "+15% conversion",
    sampleSizeRequired: 2000,
    estimatedDays: 21,
    engineeringEffort: 1,
    dependencies: [],
    proposedBy: "growth-pm",
    createdAt: "2026-02-01",
    tags: ["q2", "freemium"],
  },

  {
    id: "exp-018",
    title: "Onboarding tour preview: Show what Pro sounds like during onboarding",
    hypothesis: "Playing a Pro-quality narration sample during onboarding will increase trial starts by 20%+.",
    category: "onboarding",
    surface: "onboarding",
    status: "idea",
    ice: createICEScore(7, 5, 6, {
      impact: "Onboarding is highest-leverage funnel stage.",
      confidence: "Moderate — users may not yet have context to appreciate premium voices.",
      ease: "Requires onboarding flow changes + audio preview component.",
    }),
    primaryMetric: "trial_start_rate",
    secondaryMetrics: ["onboarding_completion", "d1_retention"],
    expectedLift: "+20% trial starts from onboarding",
    sampleSizeRequired: 3000,
    estimatedDays: 28,
    engineeringEffort: 5,
    dependencies: ["voice-preview-component"],
    proposedBy: "growth-pm",
    createdAt: "2026-02-01",
    tags: ["q2", "onboarding"],
  },

  {
    id: "exp-019",
    title: "Referral incentive: Give a tour, get a tour",
    hypothesis: "A 'give a free tour, get a free tour' referral program will generate 15%+ organic growth.",
    category: "referral",
    surface: "retention",
    status: "idea",
    ice: createICEScore(8, 4, 4, {
      impact: "High if it works — viral growth compounds.",
      confidence: "Low — referral programs have highly variable success in content apps.",
      ease: "Significant build: referral tracking, credit system, fraud detection.",
    }),
    primaryMetric: "referral_rate",
    secondaryMetrics: ["referred_user_activation", "referral_ltv_vs_organic"],
    expectedLift: "+15% organic user acquisition",
    sampleSizeRequired: 5000,
    estimatedDays: 60,
    engineeringEffort: 8,
    dependencies: ["referral-system"],
    proposedBy: "growth-pm",
    createdAt: "2026-02-01",
    tags: ["q3", "referral", "viral"],
  },

  {
    id: "exp-020",
    title: "Billing cycle optimization: Test weekly billing for price-sensitive users",
    hypothesis: "Offering a $1.49/week plan (slightly higher effective monthly) will capture price-sensitive users who balk at $4.99/month.",
    category: "pricing",
    surface: "pricing",
    status: "idea",
    ice: createICEScore(5, 4, 5, {
      impact: "Could capture a segment currently lost. But adds billing complexity.",
      confidence: "Weekly billing works for entertainment apps (Spotify, games). Less tested in niche.",
      ease: "Needs new Stripe price, plan logic, and UI changes. Moderate effort.",
    }),
    primaryMetric: "conversion_rate_price_sensitive_cohort",
    secondaryMetrics: ["arpu_weekly_plan", "churn_rate_weekly"],
    expectedLift: "+10% conversion in price-sensitive segment",
    sampleSizeRequired: 3000,
    estimatedDays: 45,
    engineeringEffort: 5,
    dependencies: ["weekly-billing-stripe"],
    proposedBy: "growth-pm",
    createdAt: "2026-02-01",
    tags: ["q3", "pricing"],
  },
];

/** Get top N experiments by ICE score */
export function getTopExperiments(n: number = 5): BacklogItem[] {
  return prioritizeBacklog(EXPERIMENT_BACKLOG).slice(0, n);
}

/** Get experiments by category */
export function getByCategory(category: ExperimentCategory): BacklogItem[] {
  return prioritizeBacklog(EXPERIMENT_BACKLOG.filter((i) => i.category === category));
}

/** Get experiments by status */
export function getByStatus(status: BacklogStatus): BacklogItem[] {
  return prioritizeBacklog(EXPERIMENT_BACKLOG.filter((i) => i.status === status));
}

/** Compute total estimated revenue impact of top N experiments */
export function estimateBacklogImpact(items: BacklogItem[]): {
  totalExperiments: number;
  avgICEScore: number;
  totalEngineeringPoints: number;
  estimatedWeeksToRunAll: number;
} {
  const total = items.length;
  const avgICE = total > 0 ? items.reduce((s, i) => s + i.ice.score, 0) / total : 0;
  const totalPoints = items.reduce((s, i) => s + i.engineeringEffort, 0);
  const totalDays = items.reduce((s, i) => s + i.estimatedDays, 0);

  return {
    totalExperiments: total,
    avgICEScore: Math.round(avgICE),
    totalEngineeringPoints: totalPoints,
    estimatedWeeksToRunAll: Math.ceil(totalDays / 7),
  };
}

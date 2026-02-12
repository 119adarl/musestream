/**
 * =============================================================================
 * CHURN PREVENTION — Cancellation intercept, downgrade paths, retention offers
 * =============================================================================
 *
 * Three-layer churn prevention:
 *
 *   1. PROACTIVE     Detect churn risk signals early, intervene before user cancels
 *   2. INTERCEPT     When user initiates cancellation, offer alternatives
 *   3. WIN-BACK      After churn, re-engage with targeted offers
 *
 * Cancellation intercept flow:
 *   Cancel button → Reason survey → Tailored counter-offer → Confirm or stay
 *
 * Key principle: NEVER make it hard to cancel. Make it easy to cancel but
 * easy to find a better alternative. Dark patterns destroy trust.
 *
 * =============================================================================
 */

import type { PlanId } from "../billing/plans";

// =============================================================================
// TYPES — CHURN RISK SIGNALS
// =============================================================================

export type ChurnRiskLevel = "low" | "medium" | "high" | "critical";

export interface ChurnSignal {
  id: string;
  name: string;
  description: string;
  /** Weight in churn risk score (0-10) */
  weight: number;
  /** Detection condition */
  condition: string;
}

export const CHURN_SIGNALS: ChurnSignal[] = [
  { id: "no_tour_14d", name: "No Tour in 14 Days", description: "User hasn't started a tour in 14+ days", weight: 8, condition: "days_since_last_tour >= 14" },
  { id: "no_login_7d", name: "No Login in 7 Days", description: "User hasn't logged in for 7+ days", weight: 6, condition: "days_since_last_login >= 7" },
  { id: "support_complaint", name: "Recent Support Complaint", description: "User filed a complaint in last 30 days", weight: 7, condition: "complaints_last_30d >= 1" },
  { id: "payment_failed", name: "Payment Failure", description: "Most recent payment failed", weight: 9, condition: "last_payment_status == 'failed'" },
  { id: "downgrade_viewed", name: "Viewed Downgrade Page", description: "User viewed plan change / downgrade page", weight: 5, condition: "viewed_downgrade_page_last_7d" },
  { id: "low_engagement", name: "Low Engagement", description: "Fewer than 2 tours in last 30 days (paid user)", weight: 7, condition: "tours_last_30d < 2 && plan != 'free'" },
  { id: "cancel_page_visited", name: "Cancel Page Visited", description: "User visited the cancellation page", weight: 10, condition: "visited_cancel_page" },
  { id: "competitor_search", name: "Competitor Search (inferred)", description: "User searched for competitor names in Q&A", weight: 3, condition: "competitor_mentions_in_qa > 0" },
  { id: "nps_detractor", name: "NPS Detractor", description: "User gave NPS score of 0-6", weight: 8, condition: "last_nps_score <= 6" },
  { id: "billing_page_frequent", name: "Frequent Billing Page Visits", description: "User visited billing page 3+ times in 7 days", weight: 6, condition: "billing_page_views_7d >= 3" },
];

/** Compute churn risk score from detected signals */
export function computeChurnRisk(activeSignalIds: string[]): {
  score: number;
  level: ChurnRiskLevel;
  activeSignals: ChurnSignal[];
} {
  const activeSignals = CHURN_SIGNALS.filter((s) => activeSignalIds.includes(s.id));
  const maxPossible = CHURN_SIGNALS.reduce((sum, s) => sum + s.weight, 0);
  const score = activeSignals.reduce((sum, s) => sum + s.weight, 0);
  const normalizedScore = Math.round((score / maxPossible) * 100);

  const level: ChurnRiskLevel =
    normalizedScore >= 70 ? "critical" :
    normalizedScore >= 45 ? "high" :
    normalizedScore >= 20 ? "medium" : "low";

  return { score: normalizedScore, level, activeSignals };
}

// =============================================================================
// TYPES — CANCELLATION REASONS
// =============================================================================

export type CancellationReason =
  | "too_expensive"
  | "not_using_enough"
  | "missing_features"
  | "found_alternative"
  | "temporary_break"
  | "technical_issues"
  | "poor_content_quality"
  | "privacy_concerns"
  | "other";

export interface CancellationReasonOption {
  id: CancellationReason;
  label: string;
  /** Follow-up question (optional) */
  followUp?: string;
  /** Which counter-offer to show */
  counterOfferStrategy: CounterOfferStrategy;
}

export const CANCELLATION_REASONS: CancellationReasonOption[] = [
  {
    id: "too_expensive",
    label: "Too expensive for my needs",
    followUp: "Would a more affordable plan work for you?",
    counterOfferStrategy: "discount_or_downgrade",
  },
  {
    id: "not_using_enough",
    label: "I'm not using it enough",
    followUp: "Would you prefer a plan pause instead?",
    counterOfferStrategy: "pause_or_downgrade",
  },
  {
    id: "missing_features",
    label: "Missing features I need",
    followUp: "What features would make MuseStream work for you?",
    counterOfferStrategy: "feature_roadmap",
  },
  {
    id: "found_alternative",
    label: "Found a better alternative",
    followUp: "What are you switching to? We'd love to improve.",
    counterOfferStrategy: "competitive_offer",
  },
  {
    id: "temporary_break",
    label: "Taking a break (will come back later)",
    followUp: "We can pause your subscription — keep your data and settings!",
    counterOfferStrategy: "pause",
  },
  {
    id: "technical_issues",
    label: "Technical problems / bugs",
    followUp: "We're sorry! Can we connect you with our support team?",
    counterOfferStrategy: "support_escalation",
  },
  {
    id: "poor_content_quality",
    label: "Content quality wasn't good enough",
    followUp: "We're constantly improving. Can you tell us which tours disappointed?",
    counterOfferStrategy: "quality_commitment",
  },
  {
    id: "privacy_concerns",
    label: "Privacy or data concerns",
    counterOfferStrategy: "privacy_assurance",
  },
  {
    id: "other",
    label: "Other reason",
    followUp: "Would you mind sharing what's on your mind?",
    counterOfferStrategy: "generic_offer",
  },
];

// =============================================================================
// TYPES — COUNTER OFFERS
// =============================================================================

export type CounterOfferStrategy =
  | "discount_or_downgrade"
  | "pause_or_downgrade"
  | "pause"
  | "feature_roadmap"
  | "competitive_offer"
  | "support_escalation"
  | "quality_commitment"
  | "privacy_assurance"
  | "generic_offer";

export interface CounterOffer {
  strategy: CounterOfferStrategy;
  headline: string;
  body: string;
  options: CounterOfferOption[];
}

export interface CounterOfferOption {
  id: string;
  label: string;
  description: string;
  type: "discount" | "downgrade" | "pause" | "extend_trial" | "support" | "feature_preview" | "none";
  /** Discount percentage (for discount type) */
  discountPct?: number;
  /** Duration of offer in months */
  durationMonths?: number;
  /** Pause duration in days */
  pauseDays?: number;
  /** Target plan for downgrade */
  targetPlan?: PlanId;
  /** CTA text */
  ctaText: string;
  /** Whether this is the primary (recommended) option */
  primary: boolean;
}

export const COUNTER_OFFERS: Record<CounterOfferStrategy, CounterOffer> = {
  discount_or_downgrade: {
    strategy: "discount_or_downgrade",
    headline: "We don't want to see you go!",
    body: "We have a couple of options that might work better for your budget:",
    options: [
      {
        id: "half_off_3mo",
        label: "50% off for 3 months",
        description: "Keep all your current features at half price",
        type: "discount",
        discountPct: 50,
        durationMonths: 3,
        ctaText: "Get 50% Off",
        primary: true,
      },
      {
        id: "downgrade_to_plus",
        label: "Downgrade to Plus ($4.99/mo)",
        description: "Keep 10 tours/month at a lower price",
        type: "downgrade",
        targetPlan: "plus",
        ctaText: "Switch to Plus",
        primary: false,
      },
      {
        id: "cancel_confirm",
        label: "Cancel my subscription",
        description: "You'll keep access until the end of your billing period",
        type: "none",
        ctaText: "Confirm Cancellation",
        primary: false,
      },
    ],
  },

  pause_or_downgrade: {
    strategy: "pause_or_downgrade",
    headline: "Not using it enough? Let's fix that",
    body: "Instead of cancelling, you can pause or switch to a lighter plan:",
    options: [
      {
        id: "pause_30d",
        label: "Pause for 30 days",
        description: "Your subscription and data are saved. Resume anytime.",
        type: "pause",
        pauseDays: 30,
        ctaText: "Pause Subscription",
        primary: true,
      },
      {
        id: "downgrade_to_free",
        label: "Switch to Free (1 tour/month)",
        description: "Keep your account and tour history. Upgrade anytime.",
        type: "downgrade",
        targetPlan: "free",
        ctaText: "Switch to Free",
        primary: false,
      },
      {
        id: "cancel_confirm",
        label: "Cancel my subscription",
        description: "You'll keep access until the end of your billing period",
        type: "none",
        ctaText: "Confirm Cancellation",
        primary: false,
      },
    ],
  },

  pause: {
    strategy: "pause",
    headline: "Taking a break? No problem!",
    body: "Pause your subscription — your tours, settings, and bookmarks will be here when you get back.",
    options: [
      {
        id: "pause_30d",
        label: "Pause for 30 days",
        description: "We'll remind you before resuming",
        type: "pause",
        pauseDays: 30,
        ctaText: "Pause for 30 Days",
        primary: true,
      },
      {
        id: "pause_60d",
        label: "Pause for 60 days",
        description: "Perfect for seasonal travelers",
        type: "pause",
        pauseDays: 60,
        ctaText: "Pause for 60 Days",
        primary: false,
      },
      {
        id: "cancel_confirm",
        label: "Cancel anyway",
        description: "",
        type: "none",
        ctaText: "Confirm Cancellation",
        primary: false,
      },
    ],
  },

  feature_roadmap: {
    strategy: "feature_roadmap",
    headline: "We hear you — new features are coming!",
    body: "Here's what's on our roadmap. Would you like to stay and be first to try them?",
    options: [
      {
        id: "early_access",
        label: "Get early access to new features",
        description: "We'll invite you to beta test upcoming features",
        type: "feature_preview",
        ctaText: "Join Early Access",
        primary: true,
      },
      {
        id: "half_off_waiting",
        label: "50% off while you wait",
        description: "Stay at half price until the features you want are ready",
        type: "discount",
        discountPct: 50,
        durationMonths: 3,
        ctaText: "Get 50% Off",
        primary: false,
      },
      {
        id: "cancel_confirm",
        label: "Cancel anyway",
        description: "",
        type: "none",
        ctaText: "Confirm Cancellation",
        primary: false,
      },
    ],
  },

  competitive_offer: {
    strategy: "competitive_offer",
    headline: "We'd love a chance to win you back",
    body: "Before you go, here's our best offer:",
    options: [
      {
        id: "competitive_discount",
        label: "50% off for 3 months",
        description: "Our best retention offer — keep premium features at half price",
        type: "discount",
        discountPct: 50,
        durationMonths: 3,
        ctaText: "Get 50% Off",
        primary: true,
      },
      {
        id: "cancel_confirm",
        label: "Cancel and try the alternative",
        description: "We'll make it easy to come back if you change your mind",
        type: "none",
        ctaText: "Confirm Cancellation",
        primary: false,
      },
    ],
  },

  support_escalation: {
    strategy: "support_escalation",
    headline: "We're sorry you've had issues",
    body: "Let us fix this. Our team will prioritize your case.",
    options: [
      {
        id: "connect_support",
        label: "Talk to our support team",
        description: "We'll get back to you within 2 hours",
        type: "support",
        ctaText: "Contact Support",
        primary: true,
      },
      {
        id: "extended_trial_fix",
        label: "Free month while we fix it",
        description: "We'll extend your subscription by 1 month, free of charge",
        type: "extend_trial",
        durationMonths: 1,
        ctaText: "Get Free Month",
        primary: false,
      },
      {
        id: "cancel_confirm",
        label: "Cancel anyway",
        description: "",
        type: "none",
        ctaText: "Confirm Cancellation",
        primary: false,
      },
    ],
  },

  quality_commitment: {
    strategy: "quality_commitment",
    headline: "Quality is our top priority",
    body: "We've recently upgraded our narration quality system. Give us another chance?",
    options: [
      {
        id: "free_month_quality",
        label: "Free month to try improved content",
        description: "Experience our latest narration quality improvements",
        type: "extend_trial",
        durationMonths: 1,
        ctaText: "Try Improved Content",
        primary: true,
      },
      {
        id: "cancel_confirm",
        label: "Cancel anyway",
        description: "",
        type: "none",
        ctaText: "Confirm Cancellation",
        primary: false,
      },
    ],
  },

  privacy_assurance: {
    strategy: "privacy_assurance",
    headline: "Your privacy matters to us",
    body: "We're GDPR compliant, never sell data, and you can export or delete everything. Would you like to review our privacy practices?",
    options: [
      {
        id: "review_privacy",
        label: "Review our privacy practices",
        description: "See exactly what data we collect and how we use it",
        type: "support",
        ctaText: "Review Privacy",
        primary: true,
      },
      {
        id: "delete_data",
        label: "Delete my data and cancel",
        description: "We'll permanently delete all your data within 30 days",
        type: "none",
        ctaText: "Delete & Cancel",
        primary: false,
      },
    ],
  },

  generic_offer: {
    strategy: "generic_offer",
    headline: "We'd love to keep you!",
    body: "Before you go, here's what we can offer:",
    options: [
      {
        id: "generic_discount",
        label: "50% off for 3 months",
        description: "Keep your premium features at half price",
        type: "discount",
        discountPct: 50,
        durationMonths: 3,
        ctaText: "Get 50% Off",
        primary: true,
      },
      {
        id: "generic_pause",
        label: "Pause for 30 days",
        description: "Take a break without losing your data",
        type: "pause",
        pauseDays: 30,
        ctaText: "Pause Subscription",
        primary: false,
      },
      {
        id: "cancel_confirm",
        label: "Cancel my subscription",
        description: "",
        type: "none",
        ctaText: "Confirm Cancellation",
        primary: false,
      },
    ],
  },
};

// =============================================================================
// TYPES — WIN-BACK
// =============================================================================

export interface WinBackCampaign {
  id: string;
  name: string;
  /** Days after churn to trigger */
  triggerDaysAfterChurn: number;
  /** Channel */
  channel: "email" | "push" | "sms";
  /** Subject / title */
  subject: string;
  /** Body text */
  body: string;
  /** Offer included */
  offer?: { type: "discount" | "free_month" | "free_tour"; value: string };
  /** Max sends per user */
  maxSends: number;
}

export const WIN_BACK_CAMPAIGNS: WinBackCampaign[] = [
  {
    id: "wb_7d_miss_you",
    name: "7-Day Miss You",
    triggerDaysAfterChurn: 7,
    channel: "email",
    subject: "We miss you at the museum",
    body: "It's been a week since you left MuseStream. Here's a free tour on us — try our latest improvements.",
    offer: { type: "free_tour", value: "1 free premium tour" },
    maxSends: 1,
  },
  {
    id: "wb_30d_whats_new",
    name: "30-Day What's New",
    triggerDaysAfterChurn: 30,
    channel: "email",
    subject: "A lot has changed at MuseStream",
    body: "In the past month, we've added new museums, improved voice quality, and launched new features. Come back and see!",
    offer: { type: "discount", value: "30% off for 2 months" },
    maxSends: 1,
  },
  {
    id: "wb_90d_big_offer",
    name: "90-Day Big Offer",
    triggerDaysAfterChurn: 90,
    channel: "email",
    subject: "Your museum experience, 50% off",
    body: "It's been a while. We'd love to have you back — here's our best offer: 50% off for 3 months.",
    offer: { type: "discount", value: "50% off for 3 months" },
    maxSends: 1,
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get counter-offer for a cancellation reason */
export function getCounterOffer(reason: CancellationReason): CounterOffer {
  const reasonConfig = CANCELLATION_REASONS.find((r) => r.id === reason);
  const strategy = reasonConfig?.counterOfferStrategy ?? "generic_offer";
  return COUNTER_OFFERS[strategy];
}

/** Get primary counter-offer option */
export function getPrimaryOffer(reason: CancellationReason): CounterOfferOption | null {
  const offer = getCounterOffer(reason);
  return offer.options.find((o) => o.primary) ?? null;
}

/** Get win-back campaigns due for a given days-since-churn */
export function getDueWinBackCampaigns(daysSinceChurn: number): WinBackCampaign[] {
  return WIN_BACK_CAMPAIGNS.filter((c) => c.triggerDaysAfterChurn <= daysSinceChurn);
}

/** Compute proactive intervention based on churn risk */
export function getProactiveIntervention(riskLevel: ChurnRiskLevel): {
  action: string;
  urgency: "immediate" | "this_week" | "next_review";
  owner: "csm" | "automated" | "product";
} | null {
  switch (riskLevel) {
    case "critical":
      return { action: "Personal outreach from CSM + retention offer", urgency: "immediate", owner: "csm" };
    case "high":
      return { action: "Automated re-engagement email + in-app value nudge", urgency: "this_week", owner: "automated" };
    case "medium":
      return { action: "Monitor + include in next cohort analysis", urgency: "next_review", owner: "product" };
    default:
      return null;
  }
}

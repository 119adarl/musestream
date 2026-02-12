/**
 * =============================================================================
 * CHECKOUT OPTIMIZATION — Reduce drop-off, improve trust, clarify refund policy
 * =============================================================================
 *
 * Current checkout funnel:
 *   Paywall view → Plan select → Stripe Checkout → Success page
 *   Drop-off points: 35% at paywall, 65% at checkout, 5% payment failure
 *
 * Optimizations:
 *   TRUST SIGNALS       Security badges, money-back guarantee, social proof
 *   PLAN CLARITY        Clear benefit comparison, usage-based recommendations
 *   FRICTION REDUCTION  Pre-fill info, progress indicators, fewer steps
 *   REFUND POLICY       Transparent, prominent, no-questions-asked
 *   PAYMENT OPTIONS     Multiple methods, currency localization
 *   RECOVERY            Abandoned checkout follow-up, payment failure handling
 *
 * =============================================================================
 */

import type { PlanId } from "../billing/plans";

// =============================================================================
// TYPES — TRUST SIGNALS
// =============================================================================

export type TrustSignalType =
  | "money_back_guarantee"
  | "security_badge"
  | "social_proof"
  | "review_score"
  | "press_mention"
  | "partner_logos"
  | "privacy_badge"
  | "cancel_anytime";

export interface TrustSignal {
  id: string;
  type: TrustSignalType;
  /** Display text */
  text: string;
  /** Optional subtext */
  subtext?: string;
  /** Icon name or URL */
  icon: string;
  /** Placement on checkout page */
  placement: "above_cta" | "below_cta" | "sidebar" | "footer";
  /** Priority order (1 = most prominent) */
  priority: number;
}

export const TRUST_SIGNALS: TrustSignal[] = [
  {
    id: "money_back",
    type: "money_back_guarantee",
    text: "30-day money-back guarantee",
    subtext: "No questions asked. Full refund within 30 days if you're not satisfied.",
    icon: "shield-check",
    placement: "above_cta",
    priority: 1,
  },
  {
    id: "cancel_anytime",
    type: "cancel_anytime",
    text: "Cancel anytime",
    subtext: "No contracts, no commitments. Cancel with one click.",
    icon: "calendar-x",
    placement: "above_cta",
    priority: 2,
  },
  {
    id: "secure_payment",
    type: "security_badge",
    text: "Secure payment via Stripe",
    subtext: "256-bit encryption. We never store your card details.",
    icon: "lock",
    placement: "below_cta",
    priority: 3,
  },
  {
    id: "social_proof_count",
    type: "social_proof",
    text: "{count}+ museum lovers upgraded this month",
    icon: "users",
    placement: "below_cta",
    priority: 4,
  },
  {
    id: "app_rating",
    type: "review_score",
    text: "4.8★ average rating from {count} reviews",
    icon: "star",
    placement: "sidebar",
    priority: 5,
  },
  {
    id: "museum_partners",
    type: "partner_logos",
    text: "Trusted by {count}+ museums worldwide",
    icon: "building",
    placement: "sidebar",
    priority: 6,
  },
  {
    id: "privacy",
    type: "privacy_badge",
    text: "GDPR compliant • Your data is yours",
    icon: "eye-off",
    placement: "footer",
    priority: 7,
  },
];

// =============================================================================
// TYPES — REFUND POLICY
// =============================================================================

export interface RefundPolicy {
  /** Number of days for full refund */
  fullRefundDays: number;
  /** Whether refund is no-questions-asked */
  noQuestionsAsked: boolean;
  /** Prorated refund available after full refund window */
  proratedAfterWindow: boolean;
  /** Refund method */
  refundMethod: "original_payment" | "account_credit" | "both";
  /** How to request a refund */
  refundProcess: string;
  /** Display-ready policy text */
  displayText: string;
  /** Short version for badges */
  badgeText: string;
}

export const REFUND_POLICY: RefundPolicy = {
  fullRefundDays: 30,
  noQuestionsAsked: true,
  proratedAfterWindow: true,
  refundMethod: "original_payment",
  refundProcess: "Email support@musestream.app or click 'Request Refund' in account settings. Refunds processed within 5-7 business days.",
  displayText: "We offer a 30-day, no-questions-asked money-back guarantee. If MuseStream isn't right for you, just let us know and we'll refund your payment in full. After 30 days, we offer prorated refunds for the unused portion of your subscription.",
  badgeText: "30-day money-back guarantee",
};

// =============================================================================
// TYPES — PLAN BENEFIT COMPARISON
// =============================================================================

export interface PlanBenefit {
  feature: string;
  free: string | boolean;
  plus: string | boolean;
  pro: string | boolean;
  /** Highlight this row as a key differentiator */
  highlight: boolean;
}

export const PLAN_COMPARISON: PlanBenefit[] = [
  { feature: "Audio tours per month", free: "1", plus: "10", pro: "Unlimited", highlight: true },
  { feature: "Voice quality", free: "Neural TTS", plus: "Neural TTS", pro: "ElevenLabs Premium", highlight: true },
  { feature: "Q&A about artworks", free: "3/tour", plus: "Unlimited", pro: "Unlimited", highlight: false },
  { feature: "Tour customization", free: "Basic", plus: "Advanced", pro: "Full", highlight: false },
  { feature: "Offline downloads", free: false, plus: false, pro: true, highlight: true },
  { feature: "Priority generation", free: false, plus: true, pro: true, highlight: false },
  { feature: "Tour history & bookmarks", free: false, plus: true, pro: true, highlight: false },
  { feature: "Walking directions audio", free: true, plus: true, pro: true, highlight: false },
  { feature: "Floor plan navigation", free: true, plus: true, pro: true, highlight: false },
  { feature: "Support", free: "Community", plus: "Email", pro: "Priority", highlight: false },
];

// =============================================================================
// TYPES — CHECKOUT FLOW
// =============================================================================

export type CheckoutStep =
  | "plan_select"
  | "billing_cycle"
  | "payment"
  | "confirmation";

export interface CheckoutConfig {
  /** Steps to show in checkout */
  steps: CheckoutStep[];
  /** Show progress indicator */
  showProgress: boolean;
  /** Pre-select recommended plan */
  preSelectedPlan: PlanId;
  /** Show annual savings prominently */
  highlightAnnualSavings: boolean;
  /** Annual discount percentage */
  annualDiscountPct: number;
  /** Show trust signals */
  showTrustSignals: boolean;
  /** Trust signals to show */
  trustSignalIds: string[];
  /** Show plan comparison table */
  showComparison: boolean;
  /** Show refund policy */
  showRefundPolicy: boolean;
  /** Show social proof */
  showSocialProof: boolean;
  /** CTA button text */
  ctaText: string;
  /** Secondary CTA (e.g., "Start free trial") */
  secondaryCTA?: string;
}

export const DEFAULT_CHECKOUT_CONFIG: CheckoutConfig = {
  steps: ["plan_select", "payment", "confirmation"],
  showProgress: true,
  preSelectedPlan: "plus",
  highlightAnnualSavings: true,
  annualDiscountPct: 20,
  showTrustSignals: true,
  trustSignalIds: ["money_back", "cancel_anytime", "secure_payment", "social_proof_count"],
  showComparison: true,
  showRefundPolicy: true,
  showSocialProof: true,
  ctaText: "Start Free Trial",
  secondaryCTA: "Continue with Free",
};

// =============================================================================
// TYPES — CHECKOUT RECOVERY
// =============================================================================

export type AbandonmentStage = "paywall_view" | "plan_select" | "checkout_started" | "payment_failed";

export interface RecoveryAction {
  stage: AbandonmentStage;
  /** Delay before recovery action (minutes) */
  delayMinutes: number;
  /** Recovery type */
  type: "email" | "push_notification" | "in_app_nudge" | "sms";
  /** Subject / title */
  subject: string;
  /** Body text */
  body: string;
  /** Include incentive */
  incentive?: { type: "discount" | "extended_trial" | "free_tour"; value: string };
  /** Max recovery attempts per user per stage */
  maxAttempts: number;
}

export const RECOVERY_ACTIONS: RecoveryAction[] = [
  {
    stage: "checkout_started",
    delayMinutes: 60,
    type: "email",
    subject: "You're one step away from unlimited museum tours",
    body: "You started checkout but didn't complete. Your selected plan is waiting — and your 30-day money-back guarantee means there's no risk.",
    maxAttempts: 1,
  },
  {
    stage: "checkout_started",
    delayMinutes: 1440, // 24 hours
    type: "email",
    subject: "Still thinking about it? Here's 10% off your first month",
    body: "We noticed you were interested in upgrading. Use code MUSEUM10 for 10% off your first month. Your premium museum experience awaits.",
    incentive: { type: "discount", value: "10% off first month" },
    maxAttempts: 1,
  },
  {
    stage: "payment_failed",
    delayMinutes: 5,
    type: "in_app_nudge",
    subject: "Payment didn't go through",
    body: "Your payment couldn't be processed. Please try a different card or payment method. Your selected plan is saved.",
    maxAttempts: 2,
  },
  {
    stage: "payment_failed",
    delayMinutes: 1440,
    type: "email",
    subject: "Let's try again — your museum experience is waiting",
    body: "Your recent payment didn't go through. If you're having trouble, try a different card or contact your bank. We're here to help.",
    maxAttempts: 1,
  },
  {
    stage: "paywall_view",
    delayMinutes: 4320, // 3 days
    type: "push_notification",
    subject: "Your next museum visit deserves premium audio",
    body: "Planning your next museum trip? Plus members get 10 tours/month with priority generation.",
    maxAttempts: 1,
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get trust signals for a specific placement */
export function getTrustSignalsByPlacement(placement: TrustSignal["placement"]): TrustSignal[] {
  return TRUST_SIGNALS
    .filter((s) => s.placement === placement)
    .sort((a, b) => a.priority - b.priority);
}

/** Get personalized plan recommendation based on user behavior */
export function recommendPlan(userBehavior: {
  toursPerMonth: number;
  usesOffline: boolean;
  valuesVoiceQuality: boolean;
  museumsVisited: number;
}): { plan: PlanId; reason: string } {
  if (userBehavior.usesOffline || userBehavior.valuesVoiceQuality) {
    return { plan: "pro", reason: "Premium voices and offline access match your usage" };
  }
  if (userBehavior.toursPerMonth > 1 || userBehavior.museumsVisited > 1) {
    return { plan: "plus", reason: "Multiple tours per month make Plus great value" };
  }
  return { plan: "free", reason: "Free plan covers casual museum visitors" };
}

/** Get recovery actions for a given abandonment stage */
export function getRecoveryActions(stage: AbandonmentStage): RecoveryAction[] {
  return RECOVERY_ACTIONS
    .filter((a) => a.stage === stage)
    .sort((a, b) => a.delayMinutes - b.delayMinutes);
}

/** Calculate annual savings for display */
export function calculateAnnualSavings(monthlyPriceCents: number, discountPct: number): {
  monthlyTotal: number;
  annualTotal: number;
  annualWithDiscount: number;
  savingsCents: number;
  effectiveMonthly: number;
} {
  const monthlyTotal = monthlyPriceCents * 12;
  const annualWithDiscount = Math.round(monthlyTotal * (1 - discountPct / 100));
  return {
    monthlyTotal,
    annualTotal: monthlyTotal,
    annualWithDiscount,
    savingsCents: monthlyTotal - annualWithDiscount,
    effectiveMonthly: Math.round(annualWithDiscount / 12),
  };
}

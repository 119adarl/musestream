/**
 * =============================================================================
 * PRICING PLANS — Single source of truth for subscription tiers
 * =============================================================================
 *
 * Tiers:
 *   Free   — 1 tour/month, Edge TTS, no premium voices
 *   Plus   — $4.99/month, 10 tours, Edge TTS + priority queue
 *   Pro    — $9.99/month, unlimited tours, ElevenLabs premium voices
 *
 * Stripe Price IDs are loaded from environment variables so the same code
 * works across dev/staging/prod Stripe accounts.
 */

// =============================================================================
// PLAN TYPES
// =============================================================================

export type PlanId = "free" | "plus" | "pro";

export interface PricingPlan {
  id: PlanId;
  name: string;
  description: string;
  priceMonthly: number;        // In cents (0, 499, 999)
  priceDisplay: string;        // Human-readable ("$0", "$4.99", "$9.99")
  tourLimit: number;           // Per billing cycle (-1 = unlimited)
  tourLimitDisplay: string;    // "1 tour/month", "10 tours/month", "Unlimited"
  features: string[];
  stripePriceId: string;       // Stripe Price ID (price_xxx)
  stripeProductId: string;     // Stripe Product ID (prod_xxx)
  ttsTier: "free" | "standard" | "premium";
  popular?: boolean;           // Highlight in UI
}

// =============================================================================
// PLAN DEFINITIONS
// =============================================================================

export const PLANS: Record<PlanId, PricingPlan> = {
  free: {
    id: "free",
    name: "Free",
    description: "Perfect for trying MuseStream",
    priceMonthly: 0,
    priceDisplay: "$0",
    tourLimit: 1,
    tourLimitDisplay: "1 tour/month",
    features: [
      "1 audio tour per month",
      "Edge TTS (neural voices)",
      "Basic tour customization",
      "Community support",
    ],
    stripePriceId: process.env.STRIPE_PRICE_FREE || "price_free",
    stripeProductId: process.env.STRIPE_PRODUCT_FREE || "prod_free",
    ttsTier: "free",
  },

  plus: {
    id: "plus",
    name: "Plus",
    description: "For frequent museum visitors",
    priceMonthly: 499,
    priceDisplay: "$4.99",
    tourLimit: 10,
    tourLimitDisplay: "10 tours/month",
    features: [
      "10 audio tours per month",
      "Edge TTS (neural voices)",
      "Advanced tour customization",
      "Priority tour generation",
      "Tour history & bookmarks",
      "Email support",
    ],
    stripePriceId: process.env.STRIPE_PRICE_PLUS || "price_plus",
    stripeProductId: process.env.STRIPE_PRODUCT_PLUS || "prod_plus",
    ttsTier: "standard",
    popular: true,
  },

  pro: {
    id: "pro",
    name: "Pro",
    description: "The ultimate museum experience",
    priceMonthly: 999,
    priceDisplay: "$9.99",
    tourLimit: -1, // Unlimited
    tourLimitDisplay: "Unlimited tours",
    features: [
      "Unlimited audio tours",
      "ElevenLabs premium voices",
      "Full tour customization",
      "Priority tour generation",
      "Offline tour downloads",
      "Tour history & bookmarks",
      "Priority support",
    ],
    stripePriceId: process.env.STRIPE_PRICE_PRO || "price_pro",
    stripeProductId: process.env.STRIPE_PRODUCT_PRO || "prod_pro",
    ttsTier: "premium",
  },
};

export const PLAN_LIST: PricingPlan[] = [PLANS.free, PLANS.plus, PLANS.pro];

// =============================================================================
// HELPERS
// =============================================================================

/** Resolve a plan from a Stripe Price ID */
export function getPlanByPriceId(stripePriceId: string): PricingPlan | null {
  return PLAN_LIST.find((p) => p.stripePriceId === stripePriceId) || null;
}

/** Resolve a plan from its ID */
export function getPlan(planId: PlanId): PricingPlan {
  return PLANS[planId] || PLANS.free;
}

/** Whether plan A is higher tier than plan B (for upgrade/downgrade logic) */
export function isUpgrade(from: PlanId, to: PlanId): boolean {
  const rank: Record<PlanId, number> = { free: 0, plus: 1, pro: 2 };
  return rank[to] > rank[from];
}

/** Whether the tour limit has been reached */
export function isLimitReached(toursUsed: number, tourLimit: number): boolean {
  if (tourLimit === -1) return false; // Unlimited
  return toursUsed >= tourLimit;
}

/** Map plan tier to TTS user tier (for the existing tier router) */
export function planToTTSTier(planId: PlanId): "free" | "standard" | "premium" {
  return PLANS[planId]?.ttsTier || "free";
}

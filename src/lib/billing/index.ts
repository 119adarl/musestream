/**
 * =============================================================================
 * BILLING MODULE — Public API
 * =============================================================================
 */

// Plans
export { PLANS, PLAN_LIST, getPlan, getPlanByPriceId, isUpgrade, isLimitReached, planToTTSTier } from "./plans";
export type { PlanId, PricingPlan } from "./plans";

// Stripe client
export { stripe, getOrCreateStripeCustomer, verifyWebhookSignature } from "./stripe";

// Checkout & subscription management
export {
  createCheckoutSession,
  createPortalSession,
  changePlan,
  cancelSubscription,
  reactivateSubscription,
  issueRefund,
  listInvoices,
  listPaymentMethods,
  removePaymentMethod,
} from "./checkout";

// Usage tracking
export { recordTourUsage, getUsageStatus, resetCycleUsage, getOrCreateCurrentCycle } from "./usage";
export type { UsageStatus } from "./usage";

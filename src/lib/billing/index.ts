/**
 * =============================================================================
 * BILLING MODULE — Public API
 * =============================================================================
 *
 * Covers:
 *   - Pricing plans (free / plus / pro)
 *   - Stripe integration (checkout, portal, webhooks)
 *   - Usage tracking & limits
 *   - Webhook resilience (ledger, DLQ, drift detection)
 *   - Monetization experiments (freemium limits, trials, bundles, paywall copy)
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

// Webhook resilience
export { getLedgerStore, resetLedgerStore, MAX_ATTEMPTS } from "./webhook-ledger";
export type { LedgerEntry, LedgerStats, DLQEntry, EventStatus } from "./webhook-ledger";
export { processWebhookEvent, replayEvent, drainDLQ } from "./webhook-processor";
export type { ProcessingResult, EventHandler, HandlerRegistry } from "./webhook-processor";
export { detectDrift, autoResolveDrifts } from "./drift-detector";
export type { DriftReport, DriftItem, DriftType, DriftSeverity } from "./drift-detector";

// Experiment framework — types
export {
  DEFAULT_GUARDRAILS,
  DEFAULT_FREEMIUM_CONFIG,
  DEFAULT_TRIAL_CONFIG,
  DEFAULT_BUNDLE_CONFIG,
  DEFAULT_PAYWALL_CONFIG,
} from "./experiment-types";
export type {
  ExperimentId,
  VariantId,
  ExperimentSurface,
  ExperimentStatus,
  StopReason,
  ExperimentVariant,
  ExperimentGuardrails,
  Experiment,
  TargetAudience,
  ExperimentAssignment,
  FreemiumLimitConfig,
  TrialConfig,
  BundleOfferConfig,
  PaywallConfig,
  VariantMetrics,
  SignificanceResult,
  MetricSignificance,
  ExperimentResults,
  GuardrailCheck,
} from "./experiment-types";

// Experiment framework — engine
export {
  ExperimentRegistry,
  getExperimentRegistry,
  hashToBucket,
  bucketToVariant,
} from "./experiment-engine";

// Experiment framework — catalog
export {
  EXPERIMENTS,
  EXPERIMENT_IDS,
  EXPERIMENT_COUNT,
} from "./experiment-variants";

// Experiment framework — metrics & significance
export {
  computeVariantMetrics,
  computeExperimentResults,
  proportionZTest,
  meanZTest,
  normalCDF,
  determineRecommendation,
  generateSummary,
  formatExperimentReport,
  requiredSampleSize,
  estimatedDaysToSignificance,
} from "./experiment-metrics";
export type { VariantRawData } from "./experiment-metrics";

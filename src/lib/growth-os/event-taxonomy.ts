/**
 * =============================================================================
 * EVENT TAXONOMY — Comprehensive event schema for growth measurement
 * =============================================================================
 *
 * Every growth-relevant user action is instrumented as a typed event.
 * Events flow to analytics (PostHog/Amplitude), the experiment engine,
 * paywall trigger system, and churn detection.
 *
 * EVENT CATEGORIES:
 *   ACQUISITION      How users find and enter the product
 *   ACTIVATION       First meaningful value delivery
 *   ENGAGEMENT       Ongoing product usage
 *   MONETIZATION     Paywall, checkout, payment events
 *   RETENTION        Return visits, subscription lifecycle
 *   REFERRAL         Sharing and viral loops
 *
 * NAMING CONVENTION:
 *   {noun}.{verb}[.{qualifier}]
 *   e.g., tour.started, checkout.completed, paywall.dismissed
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type EventCategory =
  | "acquisition"
  | "activation"
  | "engagement"
  | "monetization"
  | "retention"
  | "referral";

export interface EventDefinition {
  name: string;
  description: string;
  category: EventCategory;
  /** Required properties */
  properties: EventProperty[];
  /** Which systems consume this event */
  consumers: EventConsumer[];
  /** Used in conversion funnel calculations */
  funnelStage?: string;
  /** Is this a key metric event? */
  isKeyMetric: boolean;
}

export interface EventProperty {
  name: string;
  type: "string" | "number" | "boolean" | "date";
  required: boolean;
  description: string;
  /** Example value */
  example: string;
}

export type EventConsumer =
  | "analytics"         // PostHog / Amplitude
  | "experiment_engine" // Variant assignment + metric tracking
  | "paywall_trigger"   // Behavioral paywall trigger evaluation
  | "churn_detection"   // Churn risk signal computation
  | "billing"           // Revenue tracking
  | "dashboard"         // Growth dashboard
  | "email";            // Automated email triggers

// =============================================================================
// EVENT CATALOG
// =============================================================================

export const EVENT_TAXONOMY: EventDefinition[] = [
  // ── Acquisition ─────────────────────────────────────────────────

  {
    name: "user.signed_up",
    description: "User created an account",
    category: "acquisition",
    properties: [
      { name: "source", type: "string", required: true, description: "Acquisition source", example: "organic" },
      { name: "utm_source", type: "string", required: false, description: "UTM source parameter", example: "google" },
      { name: "utm_medium", type: "string", required: false, description: "UTM medium parameter", example: "cpc" },
      { name: "utm_campaign", type: "string", required: false, description: "UTM campaign", example: "summer-2026" },
      { name: "referral_code", type: "string", required: false, description: "Referral code used", example: "REF123" },
      { name: "device_type", type: "string", required: true, description: "Device type", example: "mobile" },
      { name: "country", type: "string", required: true, description: "User country", example: "US" },
    ],
    consumers: ["analytics", "experiment_engine", "dashboard"],
    funnelStage: "signup",
    isKeyMetric: true,
  },

  {
    name: "user.onboarding_completed",
    description: "User completed onboarding flow",
    category: "acquisition",
    properties: [
      { name: "steps_completed", type: "number", required: true, description: "Steps completed", example: "5" },
      { name: "duration_seconds", type: "number", required: true, description: "Time to complete", example: "120" },
      { name: "skipped_steps", type: "number", required: false, description: "Steps skipped", example: "0" },
    ],
    consumers: ["analytics", "dashboard"],
    funnelStage: "onboarding",
    isKeyMetric: true,
  },

  // ── Activation ──────────────────────────────────────────────────

  {
    name: "tour.started",
    description: "User started a tour",
    category: "activation",
    properties: [
      { name: "tour_id", type: "string", required: true, description: "Tour identifier", example: "tour-met-impressionist" },
      { name: "museum_id", type: "string", required: true, description: "Museum identifier", example: "met-museum" },
      { name: "is_first_tour", type: "boolean", required: true, description: "Is this the user's first tour", example: "true" },
      { name: "total_tours_started", type: "number", required: true, description: "Total tours started by user", example: "1" },
      { name: "plan", type: "string", required: true, description: "User's current plan", example: "free" },
    ],
    consumers: ["analytics", "experiment_engine", "paywall_trigger", "churn_detection", "dashboard"],
    funnelStage: "first_tour",
    isKeyMetric: true,
  },

  {
    name: "tour.completed",
    description: "User completed a tour (≥80% of stops visited)",
    category: "activation",
    properties: [
      { name: "tour_id", type: "string", required: true, description: "Tour identifier", example: "tour-met-impressionist" },
      { name: "museum_id", type: "string", required: true, description: "Museum identifier", example: "met-museum" },
      { name: "completion_pct", type: "number", required: true, description: "% of stops visited", example: "92" },
      { name: "duration_minutes", type: "number", required: true, description: "Tour duration", example: "35" },
      { name: "stops_visited", type: "number", required: true, description: "Stops visited", example: "12" },
      { name: "total_tours_completed", type: "number", required: true, description: "Lifetime tours completed", example: "3" },
    ],
    consumers: ["analytics", "experiment_engine", "paywall_trigger", "dashboard"],
    funnelStage: "activation",
    isKeyMetric: true,
  },

  // ── Engagement ──────────────────────────────────────────────────

  {
    name: "stop.audio.play",
    description: "User played audio at a tour stop",
    category: "engagement",
    properties: [
      { name: "tour_id", type: "string", required: true, description: "Tour identifier", example: "tour-met-impressionist" },
      { name: "stop_index", type: "number", required: true, description: "Stop index", example: "3" },
      { name: "tts_tier", type: "string", required: true, description: "TTS quality tier", example: "free" },
      { name: "duration_seconds", type: "number", required: true, description: "Audio duration", example: "45" },
      { name: "stops_with_audio_played", type: "number", required: true, description: "Total stops with audio played this tour", example: "3" },
      { name: "is_first_tour", type: "boolean", required: true, description: "Is user's first tour", example: "true" },
    ],
    consumers: ["analytics", "paywall_trigger", "experiment_engine"],
    isKeyMetric: false,
  },

  {
    name: "qa.question_asked",
    description: "User asked a Q&A question about an artwork",
    category: "engagement",
    properties: [
      { name: "tour_id", type: "string", required: true, description: "Tour identifier", example: "tour-met-impressionist" },
      { name: "questions_this_tour", type: "number", required: true, description: "Questions asked this tour", example: "2" },
      { name: "questions_lifetime", type: "number", required: true, description: "Lifetime questions", example: "8" },
    ],
    consumers: ["analytics", "paywall_trigger"],
    isKeyMetric: false,
  },

  {
    name: "session.engagement.high",
    description: "User session exceeded engagement threshold",
    category: "engagement",
    properties: [
      { name: "session_duration_minutes", type: "number", required: true, description: "Session duration", example: "25" },
      { name: "stops_visited", type: "number", required: true, description: "Stops visited", example: "8" },
      { name: "audio_minutes", type: "number", required: true, description: "Total audio listened", example: "15" },
    ],
    consumers: ["analytics", "paywall_trigger"],
    isKeyMetric: false,
  },

  // ── Monetization ────────────────────────────────────────────────

  {
    name: "paywall.viewed",
    description: "User saw a paywall",
    category: "monetization",
    properties: [
      { name: "trigger_id", type: "string", required: true, description: "Which trigger showed this paywall", example: "third_stop_audio_play" },
      { name: "trigger_type", type: "string", required: true, description: "Trigger type", example: "value_moment" },
      { name: "style", type: "string", required: true, description: "Paywall style", example: "bottom_sheet" },
      { name: "highlighted_plan", type: "string", required: true, description: "Plan highlighted", example: "plus" },
      { name: "experiment_variant", type: "string", required: false, description: "Experiment variant if applicable", example: "social_proof" },
      { name: "views_today", type: "number", required: true, description: "Paywall views today", example: "2" },
    ],
    consumers: ["analytics", "experiment_engine", "paywall_trigger", "dashboard"],
    funnelStage: "paywall_view",
    isKeyMetric: true,
  },

  {
    name: "paywall.cta_clicked",
    description: "User clicked upgrade CTA on paywall",
    category: "monetization",
    properties: [
      { name: "trigger_id", type: "string", required: true, description: "Which trigger", example: "third_stop_audio_play" },
      { name: "selected_plan", type: "string", required: true, description: "Plan selected", example: "plus" },
    ],
    consumers: ["analytics", "experiment_engine", "dashboard"],
    funnelStage: "paywall_click",
    isKeyMetric: true,
  },

  {
    name: "paywall.dismissed",
    description: "User dismissed the paywall",
    category: "monetization",
    properties: [
      { name: "trigger_id", type: "string", required: true, description: "Which trigger", example: "third_stop_audio_play" },
      { name: "consecutive_dismissals", type: "number", required: true, description: "Consecutive dismissals", example: "3" },
    ],
    consumers: ["analytics", "paywall_trigger"],
    isKeyMetric: false,
  },

  {
    name: "checkout.started",
    description: "User entered checkout flow",
    category: "monetization",
    properties: [
      { name: "plan_id", type: "string", required: true, description: "Selected plan", example: "plus" },
      { name: "billing_cycle", type: "string", required: true, description: "Monthly or annual", example: "monthly" },
      { name: "source", type: "string", required: true, description: "Where checkout was initiated", example: "paywall" },
    ],
    consumers: ["analytics", "experiment_engine", "billing", "dashboard"],
    funnelStage: "checkout_start",
    isKeyMetric: true,
  },

  {
    name: "checkout.completed",
    description: "User completed payment successfully",
    category: "monetization",
    properties: [
      { name: "plan_id", type: "string", required: true, description: "Plan purchased", example: "plus" },
      { name: "billing_cycle", type: "string", required: true, description: "Monthly or annual", example: "monthly" },
      { name: "amount_cents", type: "number", required: true, description: "Payment amount in cents", example: "499" },
      { name: "is_upgrade", type: "boolean", required: true, description: "Is this an upgrade", example: "true" },
      { name: "from_trial", type: "boolean", required: true, description: "Converting from trial", example: "false" },
      { name: "discount_code", type: "string", required: false, description: "Discount code used", example: "MUSEUM10" },
    ],
    consumers: ["analytics", "experiment_engine", "billing", "dashboard"],
    funnelStage: "purchase",
    isKeyMetric: true,
  },

  {
    name: "checkout.abandoned",
    description: "User started checkout but didn't complete",
    category: "monetization",
    properties: [
      { name: "plan_id", type: "string", required: true, description: "Plan attempted", example: "plus" },
      { name: "abandon_step", type: "string", required: true, description: "Step where user left", example: "payment" },
      { name: "time_in_checkout_seconds", type: "number", required: true, description: "Time spent in checkout", example: "45" },
    ],
    consumers: ["analytics", "experiment_engine", "email", "dashboard"],
    funnelStage: "checkout_abandon",
    isKeyMetric: true,
  },

  {
    name: "payment.failed",
    description: "Payment attempt failed",
    category: "monetization",
    properties: [
      { name: "plan_id", type: "string", required: true, description: "Plan attempted", example: "plus" },
      { name: "failure_reason", type: "string", required: true, description: "Failure reason", example: "card_declined" },
      { name: "attempt_number", type: "number", required: true, description: "Payment attempt number", example: "1" },
    ],
    consumers: ["analytics", "billing", "churn_detection", "dashboard"],
    isKeyMetric: true,
  },

  {
    name: "trial.started",
    description: "User started a free trial",
    category: "monetization",
    properties: [
      { name: "trial_plan", type: "string", required: true, description: "Plan being trialed", example: "plus" },
      { name: "trial_days", type: "number", required: true, description: "Trial duration", example: "7" },
      { name: "credit_card_provided", type: "boolean", required: true, description: "CC on file", example: "false" },
    ],
    consumers: ["analytics", "experiment_engine", "billing", "dashboard"],
    funnelStage: "trial_start",
    isKeyMetric: true,
  },

  {
    name: "trial.converted",
    description: "Trial user converted to paid",
    category: "monetization",
    properties: [
      { name: "trial_plan", type: "string", required: true, description: "Plan trialed", example: "plus" },
      { name: "purchased_plan", type: "string", required: true, description: "Plan purchased", example: "plus" },
      { name: "trial_days_used", type: "number", required: true, description: "Days of trial used", example: "6" },
    ],
    consumers: ["analytics", "experiment_engine", "billing", "dashboard"],
    funnelStage: "trial_convert",
    isKeyMetric: true,
  },

  {
    name: "trial.expired",
    description: "Trial ended without conversion",
    category: "monetization",
    properties: [
      { name: "trial_plan", type: "string", required: true, description: "Plan trialed", example: "plus" },
      { name: "tours_during_trial", type: "number", required: true, description: "Tours during trial", example: "2" },
    ],
    consumers: ["analytics", "experiment_engine", "email", "dashboard"],
    isKeyMetric: true,
  },

  // ── Retention ───────────────────────────────────────────────────

  {
    name: "subscription.cancelled",
    description: "User cancelled their subscription",
    category: "retention",
    properties: [
      { name: "plan_id", type: "string", required: true, description: "Plan cancelled", example: "plus" },
      { name: "reason", type: "string", required: true, description: "Cancellation reason", example: "too_expensive" },
      { name: "tenure_days", type: "number", required: true, description: "Days as subscriber", example: "45" },
      { name: "counter_offer_shown", type: "boolean", required: true, description: "Was counter-offer shown", example: "true" },
      { name: "counter_offer_accepted", type: "boolean", required: false, description: "Was counter-offer accepted", example: "false" },
    ],
    consumers: ["analytics", "billing", "churn_detection", "email", "dashboard"],
    isKeyMetric: true,
  },

  {
    name: "subscription.saved",
    description: "User accepted a retention offer and stayed",
    category: "retention",
    properties: [
      { name: "plan_id", type: "string", required: true, description: "Current plan", example: "pro" },
      { name: "save_type", type: "string", required: true, description: "Type of save", example: "discount" },
      { name: "discount_pct", type: "number", required: false, description: "Discount offered", example: "50" },
      { name: "original_reason", type: "string", required: true, description: "Original cancel reason", example: "too_expensive" },
    ],
    consumers: ["analytics", "billing", "dashboard"],
    isKeyMetric: true,
  },

  {
    name: "subscription.reactivated",
    description: "Previously churned user resubscribed",
    category: "retention",
    properties: [
      { name: "plan_id", type: "string", required: true, description: "Plan resubscribed to", example: "plus" },
      { name: "days_since_churn", type: "number", required: true, description: "Days since cancellation", example: "32" },
      { name: "win_back_campaign", type: "string", required: false, description: "Campaign that drove re-sub", example: "wb_30d_whats_new" },
    ],
    consumers: ["analytics", "billing", "email", "dashboard"],
    isKeyMetric: true,
  },

  // ── Referral ────────────────────────────────────────────────────

  {
    name: "referral.link_shared",
    description: "User shared a referral link",
    category: "referral",
    properties: [
      { name: "share_method", type: "string", required: true, description: "How shared", example: "whatsapp" },
      { name: "referral_code", type: "string", required: true, description: "Referral code", example: "REF123" },
    ],
    consumers: ["analytics", "dashboard"],
    isKeyMetric: false,
  },

  {
    name: "referral.signup",
    description: "New user signed up via referral",
    category: "referral",
    properties: [
      { name: "referral_code", type: "string", required: true, description: "Referral code used", example: "REF123" },
      { name: "referrer_id", type: "string", required: true, description: "Who referred", example: "user-456" },
    ],
    consumers: ["analytics", "billing", "dashboard"],
    isKeyMetric: true,
  },
];

// =============================================================================
// CONVERSION FUNNELS
// =============================================================================

export interface FunnelDefinition {
  id: string;
  name: string;
  description: string;
  stages: FunnelStage[];
  /** KPI this funnel measures */
  kpi: string;
}

export interface FunnelStage {
  name: string;
  eventName: string;
  /** Expected conversion rate from previous stage */
  benchmarkConversionPct: number;
}

export const CONVERSION_FUNNELS: FunnelDefinition[] = [
  {
    id: "signup_to_paid",
    name: "Signup → Paid Conversion",
    description: "Full conversion funnel from signup to first payment",
    stages: [
      { name: "Signup", eventName: "user.signed_up", benchmarkConversionPct: 100 },
      { name: "Onboarding Complete", eventName: "user.onboarding_completed", benchmarkConversionPct: 70 },
      { name: "First Tour Started", eventName: "tour.started", benchmarkConversionPct: 60 },
      { name: "First Tour Completed", eventName: "tour.completed", benchmarkConversionPct: 50 },
      { name: "Paywall Viewed", eventName: "paywall.viewed", benchmarkConversionPct: 40 },
      { name: "Paywall CTA Clicked", eventName: "paywall.cta_clicked", benchmarkConversionPct: 15 },
      { name: "Checkout Started", eventName: "checkout.started", benchmarkConversionPct: 12 },
      { name: "Purchase Completed", eventName: "checkout.completed", benchmarkConversionPct: 5 },
    ],
    kpi: "signup_to_paid_conversion",
  },

  {
    id: "trial_to_paid",
    name: "Trial → Paid Conversion",
    description: "Trial user conversion funnel",
    stages: [
      { name: "Trial Started", eventName: "trial.started", benchmarkConversionPct: 100 },
      { name: "First Tour (trial)", eventName: "tour.started", benchmarkConversionPct: 85 },
      { name: "Tour Completed (trial)", eventName: "tour.completed", benchmarkConversionPct: 60 },
      { name: "Second Museum Visit", eventName: "tour.started", benchmarkConversionPct: 35 },
      { name: "Trial Converted", eventName: "trial.converted", benchmarkConversionPct: 22 },
    ],
    kpi: "trial_to_paid_conversion",
  },

  {
    id: "paywall_to_purchase",
    name: "Paywall → Purchase",
    description: "Paywall effectiveness funnel",
    stages: [
      { name: "Paywall Viewed", eventName: "paywall.viewed", benchmarkConversionPct: 100 },
      { name: "CTA Clicked", eventName: "paywall.cta_clicked", benchmarkConversionPct: 35 },
      { name: "Checkout Started", eventName: "checkout.started", benchmarkConversionPct: 28 },
      { name: "Purchase Completed", eventName: "checkout.completed", benchmarkConversionPct: 12 },
    ],
    kpi: "paywall_conversion_rate",
  },

  {
    id: "churn_save",
    name: "Churn Save Funnel",
    description: "Cancellation intercept effectiveness",
    stages: [
      { name: "Cancel Initiated", eventName: "subscription.cancelled", benchmarkConversionPct: 100 },
      { name: "Counter-Offer Viewed", eventName: "paywall.viewed", benchmarkConversionPct: 90 },
      { name: "Saved", eventName: "subscription.saved", benchmarkConversionPct: 30 },
    ],
    kpi: "churn_save_rate",
  },
];

// =============================================================================
// DASHBOARD DEFINITIONS
// =============================================================================

export interface DashboardDefinition {
  id: string;
  name: string;
  description: string;
  /** Refresh frequency */
  refreshInterval: "realtime" | "hourly" | "daily";
  /** Metrics shown on this dashboard */
  metrics: DashboardMetric[];
  /** Target audience */
  audience: "growth_team" | "executive" | "engineering" | "all";
}

export interface DashboardMetric {
  name: string;
  eventName: string;
  aggregation: "count" | "rate" | "avg" | "sum" | "p50" | "p95";
  /** Time window for this metric */
  window: "24h" | "7d" | "30d" | "quarter";
  /** Alert if metric crosses this threshold */
  alertThreshold?: { direction: "above" | "below"; value: number };
}

export const GROWTH_DASHBOARDS: DashboardDefinition[] = [
  {
    id: "conversion_realtime",
    name: "Conversion — Real-time",
    description: "Live conversion funnel and paywall performance",
    refreshInterval: "realtime",
    metrics: [
      { name: "Paywall Views (24h)", eventName: "paywall.viewed", aggregation: "count", window: "24h" },
      { name: "Paywall CTR (24h)", eventName: "paywall.cta_clicked", aggregation: "rate", window: "24h" },
      { name: "Checkouts Started (24h)", eventName: "checkout.started", aggregation: "count", window: "24h" },
      { name: "Purchases (24h)", eventName: "checkout.completed", aggregation: "count", window: "24h" },
      { name: "Revenue (24h)", eventName: "checkout.completed", aggregation: "sum", window: "24h" },
    ],
    audience: "growth_team",
  },
  {
    id: "retention_weekly",
    name: "Retention & Churn — Weekly",
    description: "Subscription health, churn, and save rates",
    refreshInterval: "daily",
    metrics: [
      { name: "Cancellations (7d)", eventName: "subscription.cancelled", aggregation: "count", window: "7d", alertThreshold: { direction: "above", value: 50 } },
      { name: "Save Rate (7d)", eventName: "subscription.saved", aggregation: "rate", window: "7d", alertThreshold: { direction: "below", value: 0.2 } },
      { name: "Reactivations (7d)", eventName: "subscription.reactivated", aggregation: "count", window: "7d" },
      { name: "Trial-to-Paid (30d)", eventName: "trial.converted", aggregation: "rate", window: "30d" },
      { name: "D7 Retention", eventName: "tour.started", aggregation: "rate", window: "7d" },
    ],
    audience: "growth_team",
  },
  {
    id: "executive_monthly",
    name: "Executive — Monthly",
    description: "High-level growth metrics for leadership",
    refreshInterval: "daily",
    metrics: [
      { name: "MRR", eventName: "checkout.completed", aggregation: "sum", window: "30d" },
      { name: "New Subscribers (30d)", eventName: "checkout.completed", aggregation: "count", window: "30d" },
      { name: "Churn Rate (30d)", eventName: "subscription.cancelled", aggregation: "rate", window: "30d" },
      { name: "ARPU (30d)", eventName: "checkout.completed", aggregation: "avg", window: "30d" },
      { name: "Free-to-Paid (30d)", eventName: "checkout.completed", aggregation: "rate", window: "30d" },
      { name: "NPS (30d)", eventName: "tour.completed", aggregation: "avg", window: "30d" },
    ],
    audience: "executive",
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get events by category */
export function getEventsByCategory(category: EventCategory): EventDefinition[] {
  return EVENT_TAXONOMY.filter((e) => e.category === category);
}

/** Get key metric events */
export function getKeyMetricEvents(): EventDefinition[] {
  return EVENT_TAXONOMY.filter((e) => e.isKeyMetric);
}

/** Get events consumed by a specific system */
export function getEventsByConsumer(consumer: EventConsumer): EventDefinition[] {
  return EVENT_TAXONOMY.filter((e) => e.consumers.includes(consumer));
}

/** Get funnel stage events in order */
export function getFunnelEvents(funnelId: string): string[] {
  const funnel = CONVERSION_FUNNELS.find((f) => f.id === funnelId);
  return funnel ? funnel.stages.map((s) => s.eventName) : [];
}

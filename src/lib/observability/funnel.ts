/**
 * =============================================================================
 * PMF FUNNEL — Full lifecycle instrumentation
 * =============================================================================
 *
 * Instruments the complete PMF funnel:
 *
 *   Landing → Museum Select → Tour Start → Completion → Return Visit → Paid
 *
 * Each step captures:
 *   1. The event itself (what happened)
 *   2. Timing (how long since previous step)
 *   3. Attribution (how they got here)
 *   4. Context (what they're using — plan, device, language)
 *
 * Design principles:
 *   - Every tracker is fire-and-forget (never blocks the UI)
 *   - Privacy-safe (userId is hashed, no PII in properties)
 *   - Dual-write: PostHog (analytics) + Prometheus (dashboards)
 *   - Return-visit detection via session gap analysis
 *   - Activation = composite signal (completed tour + engaged with Q&A or scan)
 *
 * =============================================================================
 */

import { captureEvent, identifyUser, ANALYTICS_EVENTS } from "./posthog";
import { registry } from "./metrics";
import {
  funnelStepTotal,
  funnelDropoffTotal,
  returnVisitTotal,
  activationTotal,
  paywallViewTotal,
  conversionTotal,
  timeToValueHistogram,
} from "./funnel-metrics";
import { privacyHash } from "../planner/observability-quality-telemetry";

// =============================================================================
// TYPES
// =============================================================================

/** UTM and attribution context captured on landing */
export interface Attribution {
  /** UTM source (e.g., "google", "twitter") */
  utmSource?: string;
  /** UTM medium (e.g., "cpc", "social") */
  utmMedium?: string;
  /** UTM campaign */
  utmCampaign?: string;
  /** Referrer domain */
  referrer?: string;
  /** Entry page path */
  entryPage?: string;
  /** Device type */
  deviceType?: "mobile" | "tablet" | "desktop";
  /** Landing variant (A/B test) */
  variant?: string;
}

/** Shared context attached to every funnel event */
export interface FunnelContext {
  userId: string;
  sessionId?: string;
  plan?: string;
  language?: string;
  attribution?: Attribution;
}

/** Activation criteria — user must meet at least one engagement signal */
export interface ActivationSignals {
  completedTour: boolean;
  askedQuestion: boolean;
  scannedLabel: boolean;
  sharedTour: boolean;
  createdBookmark: boolean;
  joinedGroupTour: boolean;
}

// =============================================================================
// FUNNEL STEP 0: LANDING
// =============================================================================

/**
 * Track landing page view — the top of the funnel.
 */
export function trackLandingPageViewed(ctx: FunnelContext & {
  pageType: "home" | "museum_profile" | "city" | "blog" | "quick_start";
}): void {
  captureEvent({
    userId: ctx.userId,
    event: ANALYTICS_EVENTS.LANDING_PAGE_VIEWED,
    properties: {
      page_type: ctx.pageType,
      ...flattenAttribution(ctx.attribution),
      language: ctx.language,
      plan: ctx.plan || "none",
      session_id: ctx.sessionId,
    },
  });

  registry.inc(funnelStepTotal, { step: "landing" });
}

/**
 * Track CTA click on landing page (e.g., "Start a Tour", "Try Free").
 */
export function trackLandingCTAClicked(ctx: FunnelContext & {
  ctaLabel: string;
  ctaPosition: "hero" | "nav" | "footer" | "inline";
}): void {
  captureEvent({
    userId: ctx.userId,
    event: ANALYTICS_EVENTS.LANDING_CTA_CLICKED,
    properties: {
      cta_label: ctx.ctaLabel,
      cta_position: ctx.ctaPosition,
      ...flattenAttribution(ctx.attribution),
    },
  });
}

// =============================================================================
// FUNNEL STEP 1: MUSEUM SELECTION
// =============================================================================

/**
 * Track museum search attempt.
 */
export function trackMuseumSearched(ctx: FunnelContext & {
  queryLength: number;
  resultsCount: number;
  source: "search" | "nearby" | "browse";
}): void {
  captureEvent({
    userId: ctx.userId,
    event: ANALYTICS_EVENTS.MUSEUM_SEARCHED,
    properties: {
      query_length: ctx.queryLength,
      results_count: ctx.resultsCount,
      source: ctx.source,
    },
  });
}

/**
 * Track museum selection — the first committed funnel step.
 */
export function trackMuseumSelected(ctx: FunnelContext & {
  museumId: string;
  source: "search" | "nearby" | "qr_scan" | "recommendation" | "deep_link" | "browse";
  isFirstMuseum: boolean;
  museumIndex?: number;
}): void {
  captureEvent({
    userId: ctx.userId,
    event: ANALYTICS_EVENTS.MUSEUM_SELECTED,
    properties: {
      museum_id: ctx.museumId,
      source: ctx.source,
      is_first_museum: ctx.isFirstMuseum,
      museum_index: ctx.museumIndex,
      ...flattenAttribution(ctx.attribution),
      plan: ctx.plan,
    },
  });

  registry.inc(funnelStepTotal, { step: "museum_selected" });
}

// =============================================================================
// FUNNEL STEP 2: TOUR START
// =============================================================================

/**
 * Track tour generation started — committed intent.
 */
export function trackTourStarted(ctx: FunnelContext & {
  museumId: string;
  tourId: string;
  totalStops: number;
  requestedDurationMin: number;
  timeFromMuseumSelectMs?: number;
}): void {
  captureEvent({
    userId: ctx.userId,
    event: ANALYTICS_EVENTS.TOUR_STARTED,
    properties: {
      museum_id: ctx.museumId,
      tour_id: privacyHash(ctx.tourId),
      total_stops: ctx.totalStops,
      requested_duration_min: ctx.requestedDurationMin,
      time_from_museum_select_ms: ctx.timeFromMuseumSelectMs,
      plan: ctx.plan,
      language: ctx.language,
    },
  });

  registry.inc(funnelStepTotal, { step: "tour_started" });

  if (ctx.timeFromMuseumSelectMs != null) {
    registry.observe(timeToValueHistogram, { step: "museum_to_tour" }, ctx.timeFromMuseumSelectMs);
  }
}

// =============================================================================
// FUNNEL STEP 3: FIRST ENGAGEMENT
// =============================================================================

/**
 * Track first audio played — the "aha moment" for voice-first product.
 */
export function trackFirstAudioPlayed(ctx: FunnelContext & {
  museumId: string;
  tourId: string;
  timeFromTourStartMs: number;
}): void {
  captureEvent({
    userId: ctx.userId,
    event: ANALYTICS_EVENTS.FIRST_AUDIO_PLAYED,
    properties: {
      museum_id: ctx.museumId,
      tour_id: privacyHash(ctx.tourId),
      time_from_tour_start_ms: ctx.timeFromTourStartMs,
    },
  });

  registry.inc(funnelStepTotal, { step: "first_audio" });
  registry.observe(timeToValueHistogram, { step: "tour_to_audio" }, ctx.timeFromTourStartMs);
}

// =============================================================================
// FUNNEL STEP 4: TOUR COMPLETION
// =============================================================================

/**
 * Track tour completion — the core value delivery moment.
 */
export function trackTourCompleted(ctx: FunnelContext & {
  museumId: string;
  tourId: string;
  totalStops: number;
  stopsCompleted: number;
  stopsSkipped: number;
  totalDurationMs: number;
  qaQuestionsAsked: number;
  scansPerformed: number;
  isFirstTour: boolean;
}): void {
  const completionRate = ctx.totalStops > 0 ? ctx.stopsCompleted / ctx.totalStops : 0;
  const skipRate = ctx.totalStops > 0 ? ctx.stopsSkipped / ctx.totalStops : 0;

  captureEvent({
    userId: ctx.userId,
    event: ANALYTICS_EVENTS.TOUR_COMPLETED,
    properties: {
      museum_id: ctx.museumId,
      tour_id: privacyHash(ctx.tourId),
      plan: ctx.plan,
      total_stops: ctx.totalStops,
      stops_completed: ctx.stopsCompleted,
      stops_skipped: ctx.stopsSkipped,
      completion_rate: Math.round(completionRate * 100),
      skip_rate: Math.round(skipRate * 100),
      total_duration_min: Math.round(ctx.totalDurationMs / 60000),
      qa_questions_asked: ctx.qaQuestionsAsked,
      scans_performed: ctx.scansPerformed,
      is_first_tour: ctx.isFirstTour,
      language: ctx.language,
    },
  });

  registry.inc(funnelStepTotal, { step: "tour_completed" });
  registry.observe(timeToValueHistogram, { step: "tour_duration" }, ctx.totalDurationMs);
}

/**
 * Track tour abandoned — where they dropped off.
 */
export function trackTourAbandoned(ctx: FunnelContext & {
  museumId: string;
  tourId: string;
  lastStopIndex: number;
  totalStops: number;
  durationMs: number;
  reason?: "user_exit" | "app_background" | "error" | "network_loss" | "timeout";
}): void {
  const progressPercent = ctx.totalStops > 0
    ? Math.round((ctx.lastStopIndex / ctx.totalStops) * 100)
    : 0;

  captureEvent({
    userId: ctx.userId,
    event: ANALYTICS_EVENTS.TOUR_ABANDONED,
    properties: {
      museum_id: ctx.museumId,
      tour_id: privacyHash(ctx.tourId),
      plan: ctx.plan,
      last_stop_index: ctx.lastStopIndex,
      total_stops: ctx.totalStops,
      progress_percent: progressPercent,
      duration_min: Math.round(ctx.durationMs / 60000),
      reason: ctx.reason,
    },
  });

  registry.inc(funnelDropoffTotal, {
    step: "tour",
    reason: ctx.reason || "unknown",
  });
}

// =============================================================================
// FUNNEL STEP 5: RETURN VISIT
// =============================================================================

/**
 * Track a return visit — user comes back after a previous session.
 *
 * A "return visit" is defined as a session that starts > 1 hour after
 * the user's last session ended. This distinguishes genuine returns
 * from tab refreshes.
 */
export function trackReturnVisit(ctx: FunnelContext & {
  daysSinceLastVisit: number;
  totalPreviousVisits: number;
  totalPreviousTours: number;
  isFirstReturnVisit: boolean;
}): void {
  captureEvent({
    userId: ctx.userId,
    event: ANALYTICS_EVENTS.RETURN_VISIT,
    properties: {
      days_since_last_visit: ctx.daysSinceLastVisit,
      total_previous_visits: ctx.totalPreviousVisits,
      total_previous_tours: ctx.totalPreviousTours,
      is_first_return_visit: ctx.isFirstReturnVisit,
      plan: ctx.plan,
    },
  });

  registry.inc(funnelStepTotal, { step: "return_visit" });
  registry.inc(returnVisitTotal, {
    bucket: classifyReturnBucket(ctx.daysSinceLastVisit),
  });
}

/**
 * Track second-museum visit — strong retention signal.
 */
export function trackSecondMuseumVisited(ctx: FunnelContext & {
  museumId: string;
  daysSinceFirstMuseum: number;
}): void {
  captureEvent({
    userId: ctx.userId,
    event: ANALYTICS_EVENTS.SECOND_MUSEUM_VISITED,
    properties: {
      museum_id: ctx.museumId,
      days_since_first_museum: ctx.daysSinceFirstMuseum,
    },
  });
}

// =============================================================================
// FUNNEL STEP 6: PAID CONVERSION
// =============================================================================

/**
 * Track paywall view — user saw the upgrade prompt.
 */
export function trackPaywallViewed(ctx: FunnelContext & {
  trigger: "tour_limit" | "premium_voice" | "group_tour" | "settings" | "banner" | "post_tour";
  currentPlan: string;
}): void {
  captureEvent({
    userId: ctx.userId,
    event: ANALYTICS_EVENTS.PAYWALL_VIEWED,
    properties: {
      trigger: ctx.trigger,
      current_plan: ctx.currentPlan,
      ...flattenAttribution(ctx.attribution),
    },
  });

  registry.inc(paywallViewTotal, { trigger: ctx.trigger });
}

/**
 * Track checkout started — user initiated payment.
 */
export function trackCheckoutStarted(ctx: FunnelContext & {
  targetPlan: string;
  currentPlan: string;
  trigger: string;
  toursBeforeCheckout: number;
}): void {
  captureEvent({
    userId: ctx.userId,
    event: ANALYTICS_EVENTS.CHECKOUT_STARTED,
    properties: {
      target_plan: ctx.targetPlan,
      current_plan: ctx.currentPlan,
      trigger: ctx.trigger,
      tours_before_checkout: ctx.toursBeforeCheckout,
    },
  });

  registry.inc(funnelStepTotal, { step: "checkout_started" });
}

/**
 * Track subscription created — user became a paying customer.
 */
export function trackSubscriptionCreated(ctx: FunnelContext & {
  plan: string;
  monthlyPriceCents: number;
  toursBeforeConversion: number;
  daysFromSignup: number;
  daysFromFirstTour: number;
  conversionTrigger: string;
}): void {
  captureEvent({
    userId: ctx.userId,
    event: ANALYTICS_EVENTS.SUBSCRIPTION_CREATED,
    properties: {
      plan: ctx.plan,
      monthly_price_cents: ctx.monthlyPriceCents,
      tours_before_conversion: ctx.toursBeforeConversion,
      days_from_signup: ctx.daysFromSignup,
      days_from_first_tour: ctx.daysFromFirstTour,
      conversion_trigger: ctx.conversionTrigger,
    },
  });

  registry.inc(funnelStepTotal, { step: "paid_conversion" });
  registry.inc(conversionTotal, { plan: ctx.plan });

  // Update user cohort
  identifyUser({
    userId: ctx.userId,
    properties: {
      plan: ctx.plan,
    },
  });
}

// =============================================================================
// ACTIVATION TRACKING
// =============================================================================

/**
 * Check if a user has reached activation and track it.
 *
 * Activation = completed at least 1 tour AND had at least 1 engagement signal:
 *   - Asked a Q&A question
 *   - Scanned a label/QR
 *   - Shared a tour
 *   - Bookmarked a stop
 *   - Joined a group tour
 */
export function checkAndTrackActivation(ctx: FunnelContext & {
  signals: ActivationSignals;
}): boolean {
  if (!ctx.signals.completedTour) return false;

  const engagementCount = [
    ctx.signals.askedQuestion,
    ctx.signals.scannedLabel,
    ctx.signals.sharedTour,
    ctx.signals.createdBookmark,
    ctx.signals.joinedGroupTour,
  ].filter(Boolean).length;

  if (engagementCount === 0) return false;

  captureEvent({
    userId: ctx.userId,
    event: ANALYTICS_EVENTS.ACTIVATION_ACHIEVED,
    properties: {
      engagement_count: engagementCount,
      asked_question: ctx.signals.askedQuestion,
      scanned_label: ctx.signals.scannedLabel,
      shared_tour: ctx.signals.sharedTour,
      created_bookmark: ctx.signals.createdBookmark,
      joined_group: ctx.signals.joinedGroupTour,
      plan: ctx.plan,
    },
  });

  registry.inc(activationTotal, { plan: ctx.plan || "free" });

  return true;
}

// =============================================================================
// SESSION TRACKING
// =============================================================================

/**
 * Track session start — emitted on every app open/page load.
 */
export function trackSessionStarted(ctx: FunnelContext & {
  isNewUser: boolean;
  previousSessionAt?: Date;
  deviceType: "mobile" | "tablet" | "desktop";
}): void {
  const isReturn = ctx.previousSessionAt != null &&
    Date.now() - ctx.previousSessionAt.getTime() > 3600_000; // > 1 hour gap

  captureEvent({
    userId: ctx.userId,
    event: ANALYTICS_EVENTS.SESSION_STARTED,
    properties: {
      is_new_user: ctx.isNewUser,
      is_return: isReturn,
      device_type: ctx.deviceType,
      plan: ctx.plan,
      ...flattenAttribution(ctx.attribution),
    },
  });

  if (isReturn) {
    const daysSince = ctx.previousSessionAt
      ? Math.floor((Date.now() - ctx.previousSessionAt.getTime()) / 86400_000)
      : 0;

    registry.inc(returnVisitTotal, {
      bucket: classifyReturnBucket(daysSince),
    });
  }
}

// =============================================================================
// FEATURE DISCOVERY
// =============================================================================

/**
 * Track when a user discovers/uses a feature for the first time.
 */
export function trackFeatureDiscovered(ctx: FunnelContext & {
  feature: "qa" | "scan" | "group_tour" | "pocket_mode" | "voice_preview" | "guide_character" | "offline" | "share" | "bookmark";
  source: "organic" | "tooltip" | "onboarding" | "nudge";
}): void {
  captureEvent({
    userId: ctx.userId,
    event: ANALYTICS_EVENTS.FEATURE_DISCOVERED,
    properties: {
      feature: ctx.feature,
      source: ctx.source,
      plan: ctx.plan,
    },
  });
}

// =============================================================================
// HELPERS
// =============================================================================

function flattenAttribution(attr?: Attribution): Record<string, unknown> {
  if (!attr) return {};
  return {
    utm_source: attr.utmSource,
    utm_medium: attr.utmMedium,
    utm_campaign: attr.utmCampaign,
    referrer: attr.referrer,
    entry_page: attr.entryPage,
    device_type: attr.deviceType,
    variant: attr.variant,
  };
}

function classifyReturnBucket(daysSince: number): string {
  if (daysSince <= 1) return "next_day";
  if (daysSince <= 7) return "within_week";
  if (daysSince <= 30) return "within_month";
  return "after_month";
}

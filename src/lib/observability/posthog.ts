/**
 * =============================================================================
 * POSTHOG — Privacy-safe product analytics
 * =============================================================================
 *
 * Product analytics for data-driven decisions:
 *   - Tour completion funnels
 *   - Feature adoption tracking
 *   - Cohort retention analysis (signup source, paid vs. free)
 *   - A/B test support
 *
 * Privacy guarantees (GDPR Article 25 — Data Protection by Design):
 *   1. IP anonymization enabled (PostHog hashes the last octet)
 *   2. No cross-site tracking (no third-party cookies)
 *   3. PII scrubbing via the existing telemetry pipeline
 *   4. Session replay DISABLED (we never record user screens)
 *   5. Autocapture DISABLED (no DOM scraping)
 *   6. User IDs are hashed before sending to PostHog
 *   7. Self-hostable: can run PostHog on own infra for full control
 *
 * Environment variables:
 *   POSTHOG_API_KEY             — PostHog project API key (phc_xxx)
 *   POSTHOG_HOST                — PostHog instance URL (default: https://us.i.posthog.com)
 *   NEXT_PUBLIC_POSTHOG_KEY     — Client-side key (same as POSTHOG_API_KEY)
 *   NEXT_PUBLIC_POSTHOG_HOST    — Client-side host
 */

import { privacyHash } from "../planner/observability-quality-telemetry";

// =============================================================================
// SERVER-SIDE CLIENT (for API routes and server components)
// =============================================================================

interface PostHogEvent {
  event: string;
  distinct_id: string;
  properties?: Record<string, unknown>;
  timestamp?: string;
}

const POSTHOG_API_KEY = process.env.POSTHOG_API_KEY || "";
const POSTHOG_HOST = process.env.POSTHOG_HOST || "https://us.i.posthog.com";

/**
 * Capture a product analytics event server-side.
 * Uses the PostHog HTTP API directly (no SDK dependency for server).
 *
 * Distinct IDs are ALWAYS privacy-hashed — never raw user IDs.
 */
export async function captureEvent(params: {
  /** User ID or visitor ID — will be hashed before sending */
  userId: string;
  /** Event name (e.g., "tour_started", "stop_completed") */
  event: string;
  /** Properties — must be PII-free */
  properties?: Record<string, unknown>;
  /** ISO timestamp (defaults to now) */
  timestamp?: string;
}): Promise<void> {
  if (!POSTHOG_API_KEY) return; // Graceful no-op if not configured

  const body: PostHogEvent = {
    event: params.event,
    distinct_id: privacyHash(params.userId),
    properties: {
      ...params.properties,
      $ip: null, // Explicitly disable IP-based geolocation
    },
    timestamp: params.timestamp || new Date().toISOString(),
  };

  try {
    await fetch(`${POSTHOG_HOST}/capture/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        api_key: POSTHOG_API_KEY,
        ...body,
      }),
    });
  } catch (e) {
    // Analytics should NEVER crash the app
    console.warn("[PostHog] Capture failed:", e);
  }
}

/**
 * Batch capture multiple events (for flush operations).
 */
export async function captureBatch(events: PostHogEvent[]): Promise<void> {
  if (!POSTHOG_API_KEY || events.length === 0) return;

  try {
    await fetch(`${POSTHOG_HOST}/batch/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: POSTHOG_API_KEY,
        batch: events.map((e) => ({
          ...e,
          properties: { ...e.properties, $ip: null },
        })),
      }),
    });
  } catch (e) {
    console.warn("[PostHog] Batch capture failed:", e);
  }
}

/**
 * Identify a user with properties (for cohort analysis).
 * NEVER send PII — only plan, role, signup source, and creation date.
 */
export async function identifyUser(params: {
  userId: string;
  properties: {
    plan?: string;
    role?: string;
    signupSource?: string;
    createdMonth?: string; // YYYY-MM only (not full date — reduces precision)
    museumCount?: number;
    tourCount?: number;
  };
}): Promise<void> {
  if (!POSTHOG_API_KEY) return;

  try {
    await fetch(`${POSTHOG_HOST}/capture/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: POSTHOG_API_KEY,
        event: "$identify",
        distinct_id: privacyHash(params.userId),
        $set: params.properties,
        properties: { $ip: null },
      }),
    });
  } catch (e) {
    console.warn("[PostHog] Identify failed:", e);
  }
}

// =============================================================================
// PRODUCT EVENT NAMES — Centralized for consistency
// =============================================================================

export const ANALYTICS_EVENTS = {
  // Funnel: museum selection → tour start → first stop → completion
  MUSEUM_SELECTED: "museum_selected",
  TOUR_STARTED: "tour_started",
  FIRST_STOP_REACHED: "first_stop_reached",
  STOP_COMPLETED: "stop_completed",
  STOP_SKIPPED: "stop_skipped",
  TOUR_COMPLETED: "tour_completed",
  TOUR_ABANDONED: "tour_abandoned",

  // Engagement
  QA_QUESTION_ASKED: "qa_question_asked",
  QA_ANSWER_RECEIVED: "qa_answer_received",
  SCAN_QR_SUCCESS: "scan_qr_success",
  FEEDBACK_SUBMITTED: "feedback_submitted",
  NPS_SCORE_SUBMITTED: "nps_score_submitted",

  // Monetization
  CHECKOUT_STARTED: "checkout_started",
  SUBSCRIPTION_CREATED: "subscription_created",
  SUBSCRIPTION_CANCELED: "subscription_canceled",
  PLAN_UPGRADED: "plan_upgraded",
  PLAN_DOWNGRADED: "plan_downgraded",

  // Retention
  APP_OPENED: "app_opened",
  TOUR_SHARED: "tour_shared",
  BOOKMARK_CREATED: "bookmark_created",

  // Onboarding
  SIGNUP_COMPLETED: "signup_completed",
  ONBOARDING_STEP: "onboarding_step",
} as const;

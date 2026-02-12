/**
 * =============================================================================
 * TOUR METRICS — Key product metrics tracking
 * =============================================================================
 *
 * Tracks the 5 key metrics:
 *   1. Tour completion rate    — completed / started
 *   2. Average stop duration   — time spent per stop
 *   3. Skip rate               — stops skipped / total stops
 *   4. Q&A engagement          — questions per tour
 *   5. NPS score               — promoter / passive / detractor
 *
 * Also tracks the conversion funnel:
 *   museum_selected → tour_started → first_stop → completion
 *
 * And cohort dimensions:
 *   - Signup source (google, apple, email)
 *   - Plan tier (free, plus, pro)
 *   - First museum visited
 *   - Week of signup
 */

import { captureEvent, ANALYTICS_EVENTS } from "./posthog";
import {
  registry,
  tourCompletionsTotal,
  tourAbandonmentsTotal,
  npsScoreSum,
  npsResponsesTotal,
  tourGenerationsTotal,
} from "./metrics";
import { privacyHash } from "../planner/observability-quality-telemetry";

// =============================================================================
// FUNNEL TRACKING
// =============================================================================

/**
 * Track museum selection (funnel step 1).
 */
export function trackMuseumSelected(params: {
  userId: string;
  museumId: string;
  source: "search" | "nearby" | "qr_scan" | "recommendation" | "deep_link";
}): void {
  captureEvent({
    userId: params.userId,
    event: ANALYTICS_EVENTS.MUSEUM_SELECTED,
    properties: {
      museum_id: params.museumId,
      source: params.source,
    },
  });
}

/**
 * Track tour start (funnel step 2).
 */
export function trackTourStarted(params: {
  userId: string;
  museumId: string;
  tourId: string;
  plan: string;
  totalStops: number;
  requestedDuration: number;
  language: string;
}): void {
  captureEvent({
    userId: params.userId,
    event: ANALYTICS_EVENTS.TOUR_STARTED,
    properties: {
      museum_id: params.museumId,
      tour_id: privacyHash(params.tourId),
      plan: params.plan,
      total_stops: params.totalStops,
      requested_duration_min: params.requestedDuration,
      language: params.language,
    },
  });

  registry.inc(tourGenerationsTotal, { success: "true" });
}

/**
 * Track first stop reached (funnel step 3).
 */
export function trackFirstStopReached(params: {
  userId: string;
  museumId: string;
  tourId: string;
  timeToFirstStopMs: number;
}): void {
  captureEvent({
    userId: params.userId,
    event: ANALYTICS_EVENTS.FIRST_STOP_REACHED,
    properties: {
      museum_id: params.museumId,
      tour_id: privacyHash(params.tourId),
      time_to_first_stop_ms: params.timeToFirstStopMs,
    },
  });
}

/**
 * Track individual stop completion.
 */
export function trackStopCompleted(params: {
  userId: string;
  museumId: string;
  tourId: string;
  stopIndex: number;
  durationMs: number;
  listenedPercent: number;
  hadQA: boolean;
}): void {
  captureEvent({
    userId: params.userId,
    event: ANALYTICS_EVENTS.STOP_COMPLETED,
    properties: {
      museum_id: params.museumId,
      tour_id: privacyHash(params.tourId),
      stop_index: params.stopIndex,
      duration_ms: params.durationMs,
      listened_percent: params.listenedPercent,
      had_qa: params.hadQA,
    },
  });
}

/**
 * Track stop skipped.
 */
export function trackStopSkipped(params: {
  userId: string;
  museumId: string;
  tourId: string;
  stopIndex: number;
  reason: "user_skip" | "navigation_skip" | "time_constraint";
}): void {
  captureEvent({
    userId: params.userId,
    event: ANALYTICS_EVENTS.STOP_SKIPPED,
    properties: {
      museum_id: params.museumId,
      tour_id: privacyHash(params.tourId),
      stop_index: params.stopIndex,
      reason: params.reason,
    },
  });
}

/**
 * Track tour completion (funnel step 4).
 */
export function trackTourCompleted(params: {
  userId: string;
  museumId: string;
  tourId: string;
  plan: string;
  totalStops: number;
  stopsCompleted: number;
  stopsSkipped: number;
  totalDurationMs: number;
  avgStopDurationMs: number;
  qaQuestionsAsked: number;
}): void {
  captureEvent({
    userId: params.userId,
    event: ANALYTICS_EVENTS.TOUR_COMPLETED,
    properties: {
      museum_id: params.museumId,
      tour_id: privacyHash(params.tourId),
      plan: params.plan,
      total_stops: params.totalStops,
      stops_completed: params.stopsCompleted,
      stops_skipped: params.stopsSkipped,
      completion_rate: params.totalStops > 0 ? params.stopsCompleted / params.totalStops : 0,
      skip_rate: params.totalStops > 0 ? params.stopsSkipped / params.totalStops : 0,
      total_duration_min: Math.round(params.totalDurationMs / 60000),
      avg_stop_duration_sec: Math.round(params.avgStopDurationMs / 1000),
      qa_questions_asked: params.qaQuestionsAsked,
    },
  });

  registry.inc(tourCompletionsTotal, { plan: params.plan });
}

/**
 * Track tour abandoned.
 */
export function trackTourAbandoned(params: {
  userId: string;
  museumId: string;
  tourId: string;
  plan: string;
  lastStopIndex: number;
  totalStops: number;
  durationMs: number;
  reason?: "user_exit" | "app_background" | "error" | "network_loss";
}): void {
  captureEvent({
    userId: params.userId,
    event: ANALYTICS_EVENTS.TOUR_ABANDONED,
    properties: {
      museum_id: params.museumId,
      tour_id: privacyHash(params.tourId),
      plan: params.plan,
      last_stop_index: params.lastStopIndex,
      total_stops: params.totalStops,
      progress_percent: params.totalStops > 0
        ? Math.round((params.lastStopIndex / params.totalStops) * 100)
        : 0,
      duration_min: Math.round(params.durationMs / 60000),
      reason: params.reason,
    },
  });

  registry.inc(tourAbandonmentsTotal, { stop_reached: String(params.lastStopIndex) });
}

// =============================================================================
// NPS TRACKING
// =============================================================================

/**
 * Track NPS score submission.
 * NPS: 0-6 = detractor, 7-8 = passive, 9-10 = promoter
 */
export function trackNPSScore(params: {
  userId: string;
  score: number;
  museumId?: string;
  tourId?: string;
  comment?: never; // EXPLICITLY prevent comment text from being captured
}): void {
  const category = params.score >= 9 ? "promoter"
    : params.score >= 7 ? "passive"
    : "detractor";

  captureEvent({
    userId: params.userId,
    event: ANALYTICS_EVENTS.NPS_SCORE_SUBMITTED,
    properties: {
      score: params.score,
      category,
      museum_id: params.museumId,
      tour_id: params.tourId ? privacyHash(params.tourId) : undefined,
    },
  });

  registry.inc(npsScoreSum, {}, params.score);
  registry.inc(npsResponsesTotal, { category });
}

// =============================================================================
// Q&A ENGAGEMENT
// =============================================================================

/**
 * Track Q&A engagement (questions asked during tours).
 */
export function trackQAEngagement(params: {
  userId: string;
  museumId: string;
  tourId: string;
  questionLength: number; // NOT the question text
  answerProvided: boolean;
  source: "voice" | "text" | "scan";
}): void {
  captureEvent({
    userId: params.userId,
    event: ANALYTICS_EVENTS.QA_QUESTION_ASKED,
    properties: {
      museum_id: params.museumId,
      tour_id: privacyHash(params.tourId),
      question_length: params.questionLength,
      answer_provided: params.answerProvided,
      source: params.source,
    },
  });
}

// =============================================================================
// COHORT HELPERS
// =============================================================================

/**
 * Set cohort properties for a user (called on signup/login).
 */
export function setCohortProperties(params: {
  userId: string;
  signupSource: "google" | "apple" | "email" | "anonymous";
  plan: string;
  signupDate: Date;
}): void {
  // PostHog identify with cohort dimensions
  import("./posthog").then(({ identifyUser }) => {
    identifyUser({
      userId: params.userId,
      properties: {
        plan: params.plan,
        signupSource: params.signupSource,
        createdMonth: `${params.signupDate.getFullYear()}-${String(params.signupDate.getMonth() + 1).padStart(2, "0")}`,
      },
    });
  });
}

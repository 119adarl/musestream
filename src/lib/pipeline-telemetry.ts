/**
 * =============================================================================
 * PIPELINE FAILURE TELEMETRY
 * =============================================================================
 *
 * Every failed request across the /start → /api/museum/sync → /api/tour/generate
 * → /visit → /api/voice/tts pipeline carries a stable `failureCode` and `step`.
 *
 * Failure codes follow the format:  STEP.REASON
 *   e.g.  SYNC.MUSEUM_NOT_FOUND,  TOUR_GEN.RATE_LIMITED,  TTS.ALL_PROVIDERS_DOWN
 *
 * This module is the single source of truth for:
 *   1. The canonical list of failure codes (enum-like constants)
 *   2. The FailureEvent type every error response carries
 *   3. The emitFailure() helper that logs structured JSON for observability
 *
 * FAILURE MATRIX
 * ──────────────────────────────────────────────────────────────────────────────
 * Step                  │ Code                              │ HTTP  │ User message
 * ──────────────────────┼───────────────────────────────────┼───────┼───────────────────────────────────────
 * middleware            │ MW.AUTH_REQUIRED                   │ 401   │ Authentication required
 * middleware            │ MW.INSUFFICIENT_ROLE               │ 403   │ Insufficient permissions
 * middleware            │ MW.CRON_AUTH_FAILED                │ 401   │ Cron authentication required
 * ──────────────────────┼───────────────────────────────────┼───────┼───────────────────────────────────────
 * museum/sync           │ SYNC.MISSING_MUSEUM_ID             │ 400   │ museumId is required
 * museum/sync           │ SYNC.EXTERNAL_SYNC_FAILED          │ 500   │ Museum data sync failed
 * museum/sync           │ SYNC.INTERNAL_ERROR                │ 500   │ Museum data sync failed. Please try again.
 * museum/sync           │ SYNC.STATUS_CHECK_FAILED           │ 500   │ Could not check sync status.
 * museum/sync           │ SYNC.INVALID_MUSEUM_ID             │ 400   │ Valid museumId query parameter is required.
 * ──────────────────────┼───────────────────────────────────┼───────┼───────────────────────────────────────
 * tour/generate         │ TOUR_GEN.RATE_LIMITED               │ 429   │ (warm 429 message)
 * tour/generate         │ TOUR_GEN.BILLING_LIMIT              │ 402   │ You've used all N tours for this period
 * tour/generate         │ TOUR_GEN.VISITOR_CAP                │ 429   │ You've generated 50 tours
 * tour/generate         │ TOUR_GEN.INVALID_MUSEUM_ID          │ 400   │ Invalid museumId
 * tour/generate         │ TOUR_GEN.NO_MUSEUM_SELECTED         │ 400   │ No museum selected
 * tour/generate         │ TOUR_GEN.MUSEUM_NOT_COVERED          │ 422   │ Museum coverage insufficient
 * tour/generate         │ TOUR_GEN.MUSEUM_DATA_UNAVAILABLE     │ 404/422│ Museum data unavailable
 * tour/generate         │ TOUR_GEN.SNAPSHOT_INSUFFICIENT       │ 422   │ Museum snapshot insufficient
 * tour/generate         │ TOUR_GEN.DATA_INSUFFICIENT           │ 422   │ Not enough exhibit data
 * tour/generate         │ TOUR_GEN.QUALITY_GATE_FAILED         │ 422   │ Tour quality too low
 * tour/generate         │ TOUR_GEN.INTERNAL_ERROR              │ 500   │ Tour generation failed. Please try again.
 * ──────────────────────┼───────────────────────────────────┼───────┼───────────────────────────────────────
 * voice/tts             │ TTS.RATE_LIMITED                     │ 429   │ (warm 429 message)
 * voice/tts             │ TTS.CHAR_BUDGET_EXCEEDED             │ 429   │ Daily character budget exceeded
 * voice/tts             │ TTS.MISSING_TEXT                     │ 400   │ text is required
 * voice/tts             │ TTS.TEXT_TOO_LONG                    │ 400   │ Text exceeds maximum length
 * voice/tts             │ TTS.ALL_PROVIDERS_DOWN               │ 200*  │ Text-only fallback (success=true, no audio)
 * voice/tts             │ TTS.INTERNAL_ERROR                   │ 500   │ Failed to generate speech
 * voice/tts             │ TTS.VOICES_FETCH_FAILED              │ 500   │ Failed to fetch voices
 * ──────────────────────┼───────────────────────────────────┼───────┼───────────────────────────────────────
 * client/start          │ CLIENT.MUSEUM_LIST_FETCH_FAILED      │ n/a   │ Couldn't load the museum list
 * client/start          │ CLIENT.MUSEUM_SEARCH_FAILED          │ n/a   │ Search isn't responding
 * client/start          │ CLIENT.PREFLIGHT_FAILED              │ n/a   │ We couldn't verify the museum data
 * client/start          │ CLIENT.SYNC_FAILED                   │ n/a   │ Museum data could not be loaded
 * client/start          │ CLIENT.GENERATE_FAILED               │ n/a   │ Tour generation did not produce a valid plan
 * client/start          │ CLIENT.NETWORK_OFFLINE               │ n/a   │ You're offline right now
 * client/start          │ CLIENT.RATE_LIMITED                   │ 429   │ Rate limit countdown
 * ──────────────────────┼───────────────────────────────────┼───────┼───────────────────────────────────────
 * client/visit          │ VISIT.PLAN_LOAD_FAILED               │ n/a   │ Could not load visit plan
 * visit (hook)          │ VISIT.TOUR_STATE_ERROR               │ n/a   │ Tour error (FriendlyError shown)
 * ──────────────────────┼───────────────────────────────────┼───────┼───────────────────────────────────────
 * tts-service (lib)     │ TTS_SVC.NO_NEURAL_AVAILABLE          │ n/a   │ No neural TTS provider available
 * tts-service (lib)     │ TTS_SVC.ALL_SYNTHESIS_FAILED         │ n/a   │ All neural TTS providers failed
 * ──────────────────────────────────────────────────────────────────────────────
 *
 * * TTS.ALL_PROVIDERS_DOWN returns HTTP 200 with success=true but no audio —
 *   the client switches to text-only mode. It's a degradation, not an error.
 */

// =============================================================================
// PIPELINE STEPS (canonical order)
// =============================================================================

export const PIPELINE_STEPS_FULL = [
  "middleware",
  "museum_sync",
  "tour_generate",
  "tour_validate",
  "visit_load",
  "tts_synthesize",
] as const;

export type PipelineStepFull = (typeof PIPELINE_STEPS_FULL)[number];

// =============================================================================
// STABLE FAILURE CODES
// =============================================================================

export const FAILURE_CODES = {
  // ── Middleware ──
  MW_AUTH_REQUIRED:            "MW.AUTH_REQUIRED",
  MW_INSUFFICIENT_ROLE:        "MW.INSUFFICIENT_ROLE",
  MW_CRON_AUTH_FAILED:         "MW.CRON_AUTH_FAILED",

  // ── Museum sync ──
  SYNC_MISSING_MUSEUM_ID:      "SYNC.MISSING_MUSEUM_ID",
  SYNC_INVALID_MUSEUM_ID:      "SYNC.INVALID_MUSEUM_ID",
  SYNC_EXTERNAL_FAILED:        "SYNC.EXTERNAL_SYNC_FAILED",
  SYNC_INTERNAL_ERROR:         "SYNC.INTERNAL_ERROR",
  SYNC_STATUS_CHECK_FAILED:    "SYNC.STATUS_CHECK_FAILED",

  // ── Tour generation ──
  TOUR_GEN_RATE_LIMITED:        "TOUR_GEN.RATE_LIMITED",
  TOUR_GEN_BILLING_LIMIT:      "TOUR_GEN.BILLING_LIMIT",
  TOUR_GEN_VISITOR_CAP:        "TOUR_GEN.VISITOR_CAP",
  TOUR_GEN_INVALID_MUSEUM_ID:  "TOUR_GEN.INVALID_MUSEUM_ID",
  TOUR_GEN_NO_MUSEUM_SELECTED: "TOUR_GEN.NO_MUSEUM_SELECTED",
  TOUR_GEN_MUSEUM_NOT_COVERED: "TOUR_GEN.MUSEUM_NOT_COVERED",
  TOUR_GEN_MUSEUM_DATA_UNAVAILABLE: "TOUR_GEN.MUSEUM_DATA_UNAVAILABLE",
  TOUR_GEN_SNAPSHOT_INSUFFICIENT: "TOUR_GEN.SNAPSHOT_INSUFFICIENT",
  TOUR_GEN_DATA_INSUFFICIENT:  "TOUR_GEN.DATA_INSUFFICIENT",
  TOUR_GEN_QUALITY_GATE_FAILED: "TOUR_GEN.QUALITY_GATE_FAILED",
  TOUR_GEN_INTERNAL_ERROR:     "TOUR_GEN.INTERNAL_ERROR",

  // ── TTS ──
  TTS_RATE_LIMITED:             "TTS.RATE_LIMITED",
  TTS_CHAR_BUDGET_EXCEEDED:    "TTS.CHAR_BUDGET_EXCEEDED",
  TTS_MISSING_TEXT:             "TTS.MISSING_TEXT",
  TTS_TEXT_TOO_LONG:            "TTS.TEXT_TOO_LONG",
  TTS_ALL_PROVIDERS_DOWN:      "TTS.ALL_PROVIDERS_DOWN",
  TTS_INTERNAL_ERROR:          "TTS.INTERNAL_ERROR",
  TTS_VOICES_FETCH_FAILED:     "TTS.VOICES_FETCH_FAILED",

  // ── Client-side ──
  CLIENT_MUSEUM_LIST_FETCH:    "CLIENT.MUSEUM_LIST_FETCH_FAILED",
  CLIENT_MUSEUM_SEARCH:        "CLIENT.MUSEUM_SEARCH_FAILED",
  CLIENT_PREFLIGHT_FAILED:     "CLIENT.PREFLIGHT_FAILED",
  CLIENT_SYNC_FAILED:          "CLIENT.SYNC_FAILED",
  CLIENT_GENERATE_FAILED:      "CLIENT.GENERATE_FAILED",
  CLIENT_NETWORK_OFFLINE:      "CLIENT.NETWORK_OFFLINE",
  CLIENT_RATE_LIMITED:         "CLIENT.RATE_LIMITED",

  // ── Visit page ──
  VISIT_PLAN_LOAD_FAILED:      "VISIT.PLAN_LOAD_FAILED",
  VISIT_TOUR_STATE_ERROR:      "VISIT.TOUR_STATE_ERROR",

  // ── TTS service (lib, not route) ──
  TTS_SVC_NO_NEURAL:           "TTS_SVC.NO_NEURAL_AVAILABLE",
  TTS_SVC_ALL_SYNTHESIS_FAILED: "TTS_SVC.ALL_SYNTHESIS_FAILED",
} as const;

export type FailureCode = (typeof FAILURE_CODES)[keyof typeof FAILURE_CODES];

// =============================================================================
// FAILURE EVENT TYPE (carried in every error response)
// =============================================================================

export interface FailureEvent {
  /** Stable machine-readable failure code, e.g. "TOUR_GEN.QUALITY_GATE_FAILED" */
  failureCode: FailureCode;
  /** Which pipeline step failed */
  step: PipelineStepFull;
  /** HTTP status code (0 for client-side failures) */
  httpStatus: number;
  /** User-visible error message */
  userMessage: string;
  /** ISO-8601 timestamp */
  timestamp: string;
  /** Optional structured details for debugging */
  details?: Record<string, unknown>;
}

// =============================================================================
// EMIT FAILURE — structured logging for every pipeline failure
// =============================================================================

/**
 * Build a FailureEvent and log it as structured JSON.
 * Returns the event so it can be included in the HTTP response body.
 */
export function emitFailure(
  failureCode: FailureCode,
  step: PipelineStepFull,
  httpStatus: number,
  userMessage: string,
  details?: Record<string, unknown>,
): FailureEvent {
  const event: FailureEvent = {
    failureCode,
    step,
    httpStatus,
    userMessage,
    timestamp: new Date().toISOString(),
    ...(details ? { details } : {}),
  };

  // Structured JSON log line — picked up by log aggregators (Datadog, Loki, etc.)
  const logPayload = {
    level: httpStatus >= 500 ? "error" : "warn",
    msg: `[PipelineFailure] ${failureCode}`,
    ...event,
  };

  if (httpStatus >= 500) {
    console.error(JSON.stringify(logPayload));
  } else {
    console.warn(JSON.stringify(logPayload));
  }

  return event;
}

/**
 * Client-side variant — no server logging, just builds the event.
 * Used in the /start and /visit pages.
 */
export function buildClientFailure(
  failureCode: FailureCode,
  step: PipelineStepFull,
  userMessage: string,
  details?: Record<string, unknown>,
): FailureEvent {
  return {
    failureCode,
    step,
    httpStatus: 0,
    userMessage,
    timestamp: new Date().toISOString(),
    ...(details ? { details } : {}),
  };
}

/**
 * Extract a FailureEvent from an API JSON response body.
 * Returns null if the response doesn't carry telemetry info.
 */
export function extractFailureEvent(
  body: Record<string, unknown>,
): FailureEvent | null {
  if (body && typeof body === "object" && body.failureEvent) {
    return body.failureEvent as FailureEvent;
  }
  return null;
}

// Re-export the error contract bridge for callers who already import from here
export { resolveFailure, resolveError } from "./errors/error-contract";
export type { ResolvedError, ErrorContractCode, UIAction } from "./errors/error-contract";

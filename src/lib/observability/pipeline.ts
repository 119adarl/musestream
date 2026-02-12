/**
 * =============================================================================
 * OBSERVABILITY PIPELINE — Multi-sink event dispatcher
 * =============================================================================
 *
 * Replaces the existing stdoutSink with a production pipeline that
 * fans out telemetry events to multiple backends simultaneously:
 *
 *   ┌──────────────────┐
 *   │ emitEvent()      │  ← Existing telemetry emitter (PII-scrubbed)
 *   └────────┬─────────┘
 *            │
 *   ┌────────▼─────────┐
 *   │ productionSink   │  ← This module
 *   └────────┬─────────┘
 *            │
 *   ┌───────┬┴──────┬──────────┐
 *   │       │       │          │
 *   ▼       ▼       ▼          ▼
 * stdout  PostHog  Sentry   Prometheus
 * (logs)  (analytics) (errors) (metrics)
 *
 * The pipeline is:
 *   1. Non-blocking — sink failures never crash the app
 *   2. Buffered     — events batch before sending to PostHog
 *   3. Sampled      — not every event goes to every backend
 *   4. Privacy-safe — PII was already scrubbed by the emitter
 */

import type {
  TelemetrySink,
  TelemetryEvent,
  EventCategory,
} from "../planner/observability-quality-telemetry";
import { captureEvent, ANALYTICS_EVENTS } from "./posthog";
import { captureError, addBreadcrumb } from "./sentry";
import {
  registry,
  tourGenerationDuration,
  qualityGateResults,
} from "./metrics";
import { ALERTS } from "./pagerduty";

// =============================================================================
// EVENT BUFFER (for batch sending to PostHog)
// =============================================================================

const EVENT_BUFFER: TelemetryEvent[] = [];
const FLUSH_INTERVAL_MS = 10_000; // Flush every 10 seconds
const MAX_BUFFER_SIZE = 100;

let flushTimer: ReturnType<typeof setInterval> | null = null;

function startFlushTimer(): void {
  if (flushTimer) return;
  flushTimer = setInterval(flushBuffer, FLUSH_INTERVAL_MS);
}

async function flushBuffer(): Promise<void> {
  if (EVENT_BUFFER.length === 0) return;

  const batch = EVENT_BUFFER.splice(0, EVENT_BUFFER.length);

  try {
    const { captureBatch } = await import("./posthog");
    const posthogEvents = batch.map((e) => ({
      event: `telemetry_${e.type}`,
      distinct_id: "system", // System events, not user events
      properties: {
        category: e.category,
        type: e.type,
        schema_version: e.schemaVersion,
        ...(e.payload as Record<string, unknown>),
      },
      timestamp: e.timestamp,
    }));
    await captureBatch(posthogEvents);
  } catch (e) {
    // Buffer failed — events are lost (acceptable for telemetry)
    console.warn("[Pipeline] PostHog batch flush failed:", e);
  }
}

// =============================================================================
// PRODUCTION SINK
// =============================================================================

/**
 * The production telemetry sink — replaces stdoutSink.
 *
 * Routes events to the appropriate backends:
 *   - ALL events → stdout (for log aggregation)
 *   - ALL events → PostHog (buffered, for product analytics)
 *   - Error events → Sentry (for alerting)
 *   - Performance events → Prometheus metrics
 *   - Critical failures → PagerDuty
 */
export const productionSink: TelemetrySink = (event: TelemetryEvent) => {
  // 1. Always log to stdout (structured JSON for log aggregation)
  console.log(JSON.stringify(event));

  // 2. Buffer for PostHog batch send
  EVENT_BUFFER.push(event);
  if (EVENT_BUFFER.length >= MAX_BUFFER_SIZE) {
    flushBuffer();
  }
  startFlushTimer();

  // 3. Route to Prometheus metrics
  routeToMetrics(event);

  // 4. Route to Sentry for errors
  routeToSentry(event);

  // 5. Route to PagerDuty for critical events
  routeToPagerDuty(event);
};

// =============================================================================
// ROUTING LOGIC
// =============================================================================

function routeToMetrics(event: TelemetryEvent): void {
  switch (event.type) {
    case "tour_gen_end": {
      const payload = event.payload as { latencyMs: number; success: boolean; museumId: string };
      registry.observe(tourGenerationDuration, {
        museum_id: payload.museumId,
        success: String(payload.success),
      }, payload.latencyMs);
      break;
    }

    case "quality_gate_pass":
      registry.inc(qualityGateResults, { result: "pass" });
      break;

    case "quality_gate_reject":
      registry.inc(qualityGateResults, { result: "reject" });
      break;
  }
}

function routeToSentry(event: TelemetryEvent): void {
  // Add breadcrumbs for all tour events (helps debug user-reported issues)
  if (event.category === "tour_generation") {
    addBreadcrumb({
      category: "tour-pipeline",
      message: `${event.type}: ${JSON.stringify(event.payload).slice(0, 200)}`,
      level: event.type === "tour_gen_end"
        ? ((event.payload as { success: boolean }).success ? "info" : "error")
        : "info",
    });
  }

  // Capture tour generation failures as Sentry errors
  if (event.type === "tour_gen_end") {
    const payload = event.payload as { success: boolean; errorCode?: string; museumId: string };
    if (!payload.success && payload.errorCode) {
      captureError(new Error(`Tour generation failed: ${payload.errorCode}`), {
        tags: {
          category: "tour_generation",
          museum_id: payload.museumId,
          error_code: payload.errorCode,
        },
      });
    }
  }
}

/** Track consecutive failures for PagerDuty escalation */
const failureCounters: Record<string, { count: number; lastReset: number }> = {};
const FAILURE_THRESHOLD = 5;
const FAILURE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes

function routeToPagerDuty(event: TelemetryEvent): void {
  // Track consecutive tour generation failures
  if (event.type === "tour_gen_end") {
    const payload = event.payload as { success: boolean };
    const key = "tour_gen";
    const now = Date.now();

    if (!failureCounters[key] || now - failureCounters[key].lastReset > FAILURE_WINDOW_MS) {
      failureCounters[key] = { count: 0, lastReset: now };
    }

    if (!payload.success) {
      failureCounters[key].count++;
      if (failureCounters[key].count >= FAILURE_THRESHOLD) {
        const total = failureCounters[key].count;
        const rate = Math.round((total / (total + 1)) * 100); // Approximate
        ALERTS.tourGenSuccessLow(100 - rate, 80);
        failureCounters[key] = { count: 0, lastReset: now }; // Reset after alert
      }
    } else {
      failureCounters[key].count = Math.max(0, failureCounters[key].count - 1);
    }
  }
}

// =============================================================================
// LIFECYCLE
// =============================================================================

/**
 * Flush all buffered events. Call before process exit.
 */
export async function flushAll(): Promise<void> {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  await flushBuffer();
}

/**
 * Get current buffer size (for monitoring).
 */
export function getBufferSize(): number {
  return EVENT_BUFFER.length;
}

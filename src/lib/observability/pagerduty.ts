/**
 * =============================================================================
 * PAGERDUTY — Critical error alerting
 * =============================================================================
 *
 * Sends alerts to PagerDuty when critical system failures occur:
 *   - TTS provider completely down (all providers failing)
 *   - Database connection pool exhausted
 *   - Tour generation success rate drops below threshold
 *   - Payment webhook processing failures
 *   - Error rate spike (5xx > 5% of requests in 5 min window)
 *
 * Uses PagerDuty Events API v2 for programmatic incident creation.
 * Alerts include deduplication keys to prevent alert storms.
 *
 * Environment variables:
 *   PAGERDUTY_ROUTING_KEY   — PagerDuty Events API v2 routing key
 *   PAGERDUTY_ENABLED       — "true" to enable (default: false in dev)
 */

// =============================================================================
// TYPES
// =============================================================================

export type AlertSeverity = "critical" | "error" | "warning" | "info";

export interface AlertParams {
  /** Short summary (shown in notification) */
  summary: string;
  /** Detailed description */
  details?: string;
  /** Alert severity */
  severity: AlertSeverity;
  /** Source system / component */
  source: string;
  /** Deduplication key — prevents duplicate alerts for the same issue */
  dedupKey: string;
  /** Custom details (key-value metadata) */
  customDetails?: Record<string, string | number | boolean>;
  /** Links to relevant dashboards */
  links?: Array<{ href: string; text: string }>;
}

// =============================================================================
// ALERT FUNCTION
// =============================================================================

const PAGERDUTY_EVENTS_URL = "https://events.pagerduty.com/v2/enqueue";
const ROUTING_KEY = process.env.PAGERDUTY_ROUTING_KEY || "";
const IS_ENABLED = process.env.PAGERDUTY_ENABLED === "true";

/**
 * Send a PagerDuty alert (trigger event).
 */
export async function triggerAlert(params: AlertParams): Promise<{ success: boolean; dedupKey: string }> {
  if (!IS_ENABLED || !ROUTING_KEY) {
    console.warn(`[PagerDuty] Alert suppressed (not enabled): ${params.summary}`);
    return { success: false, dedupKey: params.dedupKey };
  }

  try {
    const response = await fetch(PAGERDUTY_EVENTS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        routing_key: ROUTING_KEY,
        event_action: "trigger",
        dedup_key: params.dedupKey,
        payload: {
          summary: `[MuseStream] ${params.summary}`,
          source: params.source,
          severity: params.severity,
          component: "musestream-api",
          group: params.source,
          class: params.severity,
          custom_details: {
            environment: process.env.NODE_ENV || "unknown",
            ...params.customDetails,
            details: params.details,
          },
        },
        links: params.links || [
          { href: "https://musestream.app/admin", text: "Admin Dashboard" },
        ],
      }),
    });

    const ok = response.status === 202;
    if (!ok) {
      console.error(`[PagerDuty] Alert failed: HTTP ${response.status}`);
    }
    return { success: ok, dedupKey: params.dedupKey };
  } catch (e) {
    console.error("[PagerDuty] Alert failed:", e);
    return { success: false, dedupKey: params.dedupKey };
  }
}

/**
 * Resolve a previously triggered alert.
 */
export async function resolveAlert(dedupKey: string): Promise<void> {
  if (!IS_ENABLED || !ROUTING_KEY) return;

  try {
    await fetch(PAGERDUTY_EVENTS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        routing_key: ROUTING_KEY,
        event_action: "resolve",
        dedup_key: dedupKey,
      }),
    });
  } catch (e) {
    console.warn("[PagerDuty] Resolve failed:", e);
  }
}

// =============================================================================
// PRE-BUILT ALERT TEMPLATES
// =============================================================================

export const ALERTS = {
  /** All TTS providers are failing */
  ttsProviderDown: (provider: string, errorRate: number) =>
    triggerAlert({
      summary: `TTS provider "${provider}" is down (${errorRate}% error rate)`,
      severity: "critical",
      source: "tts-pipeline",
      dedupKey: `tts-down-${provider}`,
      customDetails: { provider, errorRate },
      links: [{ href: "https://musestream.app/admin/analytics", text: "TTS Analytics" }],
    }),

  /** All TTS providers exhausted — no audio available */
  ttsAllProvidersDown: () =>
    triggerAlert({
      summary: "ALL TTS providers are failing — visitors receiving text-only tours",
      severity: "critical",
      source: "tts-pipeline",
      dedupKey: "tts-all-down",
    }),

  /** Database connection pool exhausted */
  dbPoolExhausted: (activeConns: number, maxConns: number) =>
    triggerAlert({
      summary: `Database connection pool exhausted (${activeConns}/${maxConns})`,
      severity: "critical",
      source: "database",
      dedupKey: "db-pool-exhausted",
      customDetails: { activeConns, maxConns },
    }),

  /** Tour generation success rate dropped */
  tourGenSuccessLow: (successRate: number, threshold: number) =>
    triggerAlert({
      summary: `Tour generation success rate dropped to ${successRate}% (threshold: ${threshold}%)`,
      severity: "error",
      source: "tour-pipeline",
      dedupKey: "tour-gen-success-low",
      customDetails: { successRate, threshold },
    }),

  /** Stripe webhook processing failure */
  stripeWebhookFailure: (eventType: string, errorMsg: string) =>
    triggerAlert({
      summary: `Stripe webhook processing failed for ${eventType}`,
      details: errorMsg,
      severity: "error",
      source: "billing",
      dedupKey: `stripe-webhook-${eventType}`,
    }),

  /** Error rate spike */
  errorRateSpike: (errorRate: number, window: string) =>
    triggerAlert({
      summary: `5xx error rate spiked to ${errorRate}% over ${window}`,
      severity: "error",
      source: "http",
      dedupKey: "error-rate-spike",
      customDetails: { errorRate, window },
    }),

  /** High API latency */
  highLatency: (endpoint: string, p99Ms: number) =>
    triggerAlert({
      summary: `High latency on ${endpoint}: p99 = ${p99Ms}ms`,
      severity: "warning",
      source: "http",
      dedupKey: `high-latency-${endpoint}`,
      customDetails: { endpoint, p99Ms },
    }),
};

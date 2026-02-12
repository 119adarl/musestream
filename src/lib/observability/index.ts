/**
 * =============================================================================
 * OBSERVABILITY MODULE — Public API
 * =============================================================================
 *
 * Unified export for the entire observability stack:
 *   - PostHog (product analytics)
 *   - Sentry (error tracking)
 *   - Prometheus metrics (Grafana)
 *   - PagerDuty (alerting)
 *   - Tour metrics (key product KPIs)
 *   - Pipeline (multi-sink dispatcher)
 */

// PostHog — Product analytics
export { captureEvent, identifyUser, ANALYTICS_EVENTS } from "./posthog";

// Sentry — Error tracking
export {
  initSentry,
  captureError,
  startTransaction,
  addBreadcrumb,
  setUser as setSentryUser,
} from "./sentry";

// Prometheus — Infrastructure metrics
export {
  registry,
  httpRequestDuration,
  httpRequestsTotal,
  ttsRequestDuration,
  ttsCacheHitTotal,
  ttsCostCents,
  ttsCharactersTotal,
  tourGenerationDuration,
  tourGenerationsTotal,
  qualityGateResults,
  activeToursGauge,
  activeTTSRequests,
  dbQueryDuration,
  dbConnectionPoolSize,
  tourCompletionsTotal,
  tourAbandonmentsTotal,
  npsScoreSum,
  npsResponsesTotal,
  revenueTotal,
} from "./metrics";

// PagerDuty — Alerting
export { triggerAlert, resolveAlert, ALERTS } from "./pagerduty";

// Tour metrics — Key product KPIs
export {
  trackMuseumSelected,
  trackTourStarted,
  trackFirstStopReached,
  trackStopCompleted,
  trackStopSkipped,
  trackTourCompleted,
  trackTourAbandoned,
  trackNPSScore,
  trackQAEngagement,
  setCohortProperties,
} from "./tour-metrics";

// Pipeline — Multi-sink dispatcher
export { productionSink, flushAll, getBufferSize } from "./pipeline";

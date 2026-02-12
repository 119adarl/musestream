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
 *   - PMF Funnel (full lifecycle instrumentation)
 *   - PMF Scorecard (weekly health check)
 *   - Dashboards (Grafana dashboard definitions)
 *   - Pipeline (multi-sink dispatcher)
 */

// PostHog — Product analytics
export { captureEvent, identifyUser, ANALYTICS_EVENTS } from "./posthog";
export type { AnalyticsEventName } from "./posthog";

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

// Funnel Prometheus metrics
export {
  funnelStepTotal,
  funnelDropoffTotal,
  returnVisitTotal,
  activationTotal,
  paywallViewTotal,
  conversionTotal,
  timeToValueHistogram,
  pmfSeanEllisScore,
  pmfWeeklyRetentionPct,
  pmfActivationRatePct,
  pmfNpsScore,
  pmfFreeToPayConversionPct,
} from "./funnel-metrics";

// PagerDuty — Alerting
export { triggerAlert, resolveAlert, ALERTS } from "./pagerduty";

// Tour metrics — Key product KPIs
export {
  trackMuseumSelected as trackMuseumSelectedLegacy,
  trackTourStarted as trackTourStartedLegacy,
  trackFirstStopReached,
  trackStopCompleted,
  trackStopSkipped,
  trackTourCompleted as trackTourCompletedLegacy,
  trackTourAbandoned as trackTourAbandonedLegacy,
  trackNPSScore,
  trackQAEngagement,
  setCohortProperties,
} from "./tour-metrics";

// PMF Funnel — Full lifecycle instrumentation
export {
  trackLandingPageViewed,
  trackLandingCTAClicked,
  trackMuseumSearched,
  trackMuseumSelected,
  trackTourStarted,
  trackFirstAudioPlayed,
  trackTourCompleted,
  trackTourAbandoned,
  trackReturnVisit,
  trackSecondMuseumVisited,
  trackPaywallViewed,
  trackCheckoutStarted,
  trackSubscriptionCreated,
  checkAndTrackActivation,
  trackSessionStarted,
  trackFeatureDiscovered,
} from "./funnel";
export type { Attribution, FunnelContext, ActivationSignals } from "./funnel";

// PMF Scorecard — Weekly health check
export {
  computeScorecard,
  computeGrade,
  formatScorecard,
  getISOWeek,
  getPreviousISOWeek,
} from "./pmf-scorecard";
export type { PMFScorecard, PMFGrade, ScorecardDataProvider } from "./pmf-scorecard";

// Dashboards — Grafana dashboard definitions
export {
  pmfFunnelDashboard,
  retentionDashboard,
  monetizationDashboard,
  pmfScorecardDashboard,
  realtimePulseDashboard,
  ALL_DASHBOARDS,
  toGrafanaJSON,
} from "./dashboards";
export type { DashboardDefinition, DashboardPanel, DashboardQuery } from "./dashboards";

// Pipeline — Multi-sink dispatcher
export { productionSink, flushAll, getBufferSize } from "./pipeline";

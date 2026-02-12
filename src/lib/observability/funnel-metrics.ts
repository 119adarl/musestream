/**
 * =============================================================================
 * FUNNEL PROMETHEUS METRICS — Counters and histograms for the PMF funnel
 * =============================================================================
 *
 * These metrics power Grafana dashboards for real-time funnel visibility.
 * They complement the PostHog event tracking with time-series aggregates.
 *
 * Metric naming convention:
 *   musestream_funnel_{metric}_{unit}
 * =============================================================================
 */

import { registry } from "./metrics";

// ── Funnel step counters ──────────────────────────────────────────────────
export const funnelStepTotal = registry.counter(
  "musestream_funnel_step_total",
  "Total funnel step events",
  ["step"],
  // step: landing, museum_selected, tour_started, first_audio,
  //       tour_completed, return_visit, checkout_started, paid_conversion
);

export const funnelDropoffTotal = registry.counter(
  "musestream_funnel_dropoff_total",
  "Funnel dropoff events by step and reason",
  ["step", "reason"],
);

// ── Return visit distribution ─────────────────────────────────────────────
export const returnVisitTotal = registry.counter(
  "musestream_return_visit_total",
  "Return visits by time bucket",
  ["bucket"],
  // bucket: next_day, within_week, within_month, after_month
);

// ── Activation ────────────────────────────────────────────────────────────
export const activationTotal = registry.counter(
  "musestream_activation_total",
  "Users who reached activation (completed tour + engagement)",
  ["plan"],
);

// ── Monetization ──────────────────────────────────────────────────────────
export const paywallViewTotal = registry.counter(
  "musestream_paywall_view_total",
  "Paywall views by trigger",
  ["trigger"],
  // trigger: tour_limit, premium_voice, group_tour, settings, banner, post_tour
);

export const conversionTotal = registry.counter(
  "musestream_conversion_total",
  "Paid conversions by plan",
  ["plan"],
);

// ── Time-to-value histograms ──────────────────────────────────────────────
export const timeToValueHistogram = registry.histogram(
  "musestream_time_to_value_ms",
  "Time between funnel steps in milliseconds",
  ["step"],
  // step: museum_to_tour, tour_to_audio, tour_duration
  [1000, 3000, 5000, 10000, 30000, 60000, 120000, 300000, 600000],
);

// ── PMF scorecard metrics ─────────────────────────────────────────────────
export const pmfSeanEllisScore = registry.gauge(
  "musestream_pmf_sean_ellis_pct",
  "Sean Ellis score: % users who'd be very disappointed without the product",
  [],
);

export const pmfWeeklyRetentionPct = registry.gauge(
  "musestream_pmf_weekly_retention_pct",
  "Week-over-week retention percentage",
  [],
);

export const pmfActivationRatePct = registry.gauge(
  "musestream_pmf_activation_rate_pct",
  "Activation rate percentage (activated / total users in cohort)",
  [],
);

export const pmfNpsScore = registry.gauge(
  "musestream_pmf_nps_score",
  "Net Promoter Score (-100 to 100)",
  [],
);

export const pmfFreeToPayConversionPct = registry.gauge(
  "musestream_pmf_free_to_pay_pct",
  "Free-to-paid conversion rate percentage",
  [],
);

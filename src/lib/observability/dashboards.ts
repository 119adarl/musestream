/**
 * =============================================================================
 * DASHBOARDS — Grafana dashboard definitions as code
 * =============================================================================
 *
 * Dashboard definitions for Grafana that can be provisioned via JSON API.
 * These are declarative panel configs — exported as typed objects so they
 * can be used by:
 *   1. Grafana provisioning (committed as JSON)
 *   2. Admin API endpoint (live preview)
 *   3. Tests (validate panel math)
 *
 * Dashboards:
 *   1. PMF Funnel          — Full conversion funnel with step-by-step rates
 *   2. Retention           — Cohort retention curves and return-visit heatmap
 *   3. Monetization        — Revenue, conversion, churn metrics
 *   4. PMF Scorecard       — Weekly health check (top-level KPIs)
 *   5. Real-Time Pulse     — Live operational metrics
 *
 * All panels reference the Prometheus metrics from metrics.ts and
 * funnel-metrics.ts.
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export interface DashboardPanel {
  /** Panel title */
  title: string;
  /** Panel type (matches Grafana panel types) */
  type: "stat" | "timeseries" | "barchart" | "bargauge" | "table" | "heatmap" | "gauge" | "text";
  /** Grid position (Grafana grid: 24 columns) */
  gridPos: { x: number; y: number; w: number; h: number };
  /** Prometheus PromQL queries */
  queries: DashboardQuery[];
  /** Panel-specific options */
  options?: Record<string, unknown>;
  /** Alert thresholds (optional) */
  thresholds?: DashboardThreshold[];
  /** Panel description */
  description?: string;
}

export interface DashboardQuery {
  /** PromQL expression */
  expr: string;
  /** Legend label */
  legendFormat?: string;
  /** Query type */
  instant?: boolean;
}

export interface DashboardThreshold {
  value: number;
  color: "green" | "yellow" | "orange" | "red";
}

export interface DashboardDefinition {
  /** Dashboard title */
  title: string;
  /** Dashboard UID (stable for provisioning) */
  uid: string;
  /** Description */
  description: string;
  /** Tags for filtering */
  tags: string[];
  /** Time range default */
  timeRange: { from: string; to: string };
  /** Auto-refresh interval */
  refresh: string;
  /** Panel definitions */
  panels: DashboardPanel[];
}

// =============================================================================
// 1. PMF FUNNEL DASHBOARD
// =============================================================================

export const pmfFunnelDashboard: DashboardDefinition = {
  title: "PMF Funnel",
  uid: "musestream-pmf-funnel",
  description: "Full conversion funnel: Landing → Museum → Tour → Completion → Return → Paid",
  tags: ["pmf", "funnel", "product"],
  timeRange: { from: "now-7d", to: "now" },
  refresh: "1m",
  panels: [
    // ── Row 1: Funnel overview ─────────────────────────────────────
    {
      title: "Funnel Overview (7d)",
      type: "bargauge",
      gridPos: { x: 0, y: 0, w: 24, h: 5 },
      queries: [
        { expr: `sum(increase(musestream_funnel_step_total{step="landing"}[7d]))`, legendFormat: "Landing", instant: true },
        { expr: `sum(increase(musestream_funnel_step_total{step="museum_selected"}[7d]))`, legendFormat: "Museum Select", instant: true },
        { expr: `sum(increase(musestream_funnel_step_total{step="tour_started"}[7d]))`, legendFormat: "Tour Start", instant: true },
        { expr: `sum(increase(musestream_funnel_step_total{step="first_audio"}[7d]))`, legendFormat: "First Audio", instant: true },
        { expr: `sum(increase(musestream_funnel_step_total{step="tour_completed"}[7d]))`, legendFormat: "Completed", instant: true },
        { expr: `sum(increase(musestream_funnel_step_total{step="return_visit"}[7d]))`, legendFormat: "Return Visit", instant: true },
        { expr: `sum(increase(musestream_funnel_step_total{step="paid_conversion"}[7d]))`, legendFormat: "Paid", instant: true },
      ],
      description: "Absolute counts for each funnel step over the last 7 days",
    },

    // ── Row 2: Step-by-step conversion rates ───────────────────────
    {
      title: "Landing → Museum Select %",
      type: "stat",
      gridPos: { x: 0, y: 5, w: 4, h: 4 },
      queries: [{
        expr: `sum(increase(musestream_funnel_step_total{step="museum_selected"}[7d])) / sum(increase(musestream_funnel_step_total{step="landing"}[7d])) * 100`,
        instant: true,
      }],
      options: { unit: "percent" },
      thresholds: [
        { value: 0, color: "red" },
        { value: 20, color: "orange" },
        { value: 40, color: "yellow" },
        { value: 60, color: "green" },
      ],
    },
    {
      title: "Museum → Tour Start %",
      type: "stat",
      gridPos: { x: 4, y: 5, w: 4, h: 4 },
      queries: [{
        expr: `sum(increase(musestream_funnel_step_total{step="tour_started"}[7d])) / sum(increase(musestream_funnel_step_total{step="museum_selected"}[7d])) * 100`,
        instant: true,
      }],
      options: { unit: "percent" },
      thresholds: [
        { value: 0, color: "red" },
        { value: 30, color: "orange" },
        { value: 50, color: "yellow" },
        { value: 70, color: "green" },
      ],
    },
    {
      title: "Tour Start → First Audio %",
      type: "stat",
      gridPos: { x: 8, y: 5, w: 4, h: 4 },
      queries: [{
        expr: `sum(increase(musestream_funnel_step_total{step="first_audio"}[7d])) / sum(increase(musestream_funnel_step_total{step="tour_started"}[7d])) * 100`,
        instant: true,
      }],
      options: { unit: "percent" },
      thresholds: [
        { value: 0, color: "red" },
        { value: 50, color: "orange" },
        { value: 70, color: "yellow" },
        { value: 85, color: "green" },
      ],
    },
    {
      title: "Audio → Completion %",
      type: "stat",
      gridPos: { x: 12, y: 5, w: 4, h: 4 },
      queries: [{
        expr: `sum(increase(musestream_funnel_step_total{step="tour_completed"}[7d])) / sum(increase(musestream_funnel_step_total{step="first_audio"}[7d])) * 100`,
        instant: true,
      }],
      options: { unit: "percent" },
      thresholds: [
        { value: 0, color: "red" },
        { value: 30, color: "orange" },
        { value: 50, color: "yellow" },
        { value: 70, color: "green" },
      ],
    },
    {
      title: "Completion → Return %",
      type: "stat",
      gridPos: { x: 16, y: 5, w: 4, h: 4 },
      queries: [{
        expr: `sum(increase(musestream_funnel_step_total{step="return_visit"}[7d])) / sum(increase(musestream_funnel_step_total{step="tour_completed"}[7d])) * 100`,
        instant: true,
      }],
      options: { unit: "percent" },
      thresholds: [
        { value: 0, color: "red" },
        { value: 10, color: "orange" },
        { value: 25, color: "yellow" },
        { value: 40, color: "green" },
      ],
    },
    {
      title: "Return → Paid %",
      type: "stat",
      gridPos: { x: 20, y: 5, w: 4, h: 4 },
      queries: [{
        expr: `sum(increase(musestream_funnel_step_total{step="paid_conversion"}[7d])) / sum(increase(musestream_funnel_step_total{step="return_visit"}[7d])) * 100`,
        instant: true,
      }],
      options: { unit: "percent" },
      thresholds: [
        { value: 0, color: "red" },
        { value: 3, color: "orange" },
        { value: 8, color: "yellow" },
        { value: 15, color: "green" },
      ],
    },

    // ── Row 3: Funnel time series ──────────────────────────────────
    {
      title: "Daily Funnel Volume",
      type: "timeseries",
      gridPos: { x: 0, y: 9, w: 16, h: 8 },
      queries: [
        { expr: `sum(increase(musestream_funnel_step_total{step="landing"}[1d]))`, legendFormat: "Landing" },
        { expr: `sum(increase(musestream_funnel_step_total{step="museum_selected"}[1d]))`, legendFormat: "Museum" },
        { expr: `sum(increase(musestream_funnel_step_total{step="tour_started"}[1d]))`, legendFormat: "Tour Start" },
        { expr: `sum(increase(musestream_funnel_step_total{step="tour_completed"}[1d]))`, legendFormat: "Completed" },
        { expr: `sum(increase(musestream_funnel_step_total{step="paid_conversion"}[1d]))`, legendFormat: "Paid" },
      ],
    },

    // ── Row 3 side: Dropoff reasons ────────────────────────────────
    {
      title: "Tour Dropoff Reasons",
      type: "barchart",
      gridPos: { x: 16, y: 9, w: 8, h: 8 },
      queries: [
        { expr: `sum by (reason) (increase(musestream_funnel_dropoff_total{step="tour"}[7d]))`, legendFormat: "{{reason}}" },
      ],
    },

    // ── Row 4: Time to value ───────────────────────────────────────
    {
      title: "Time to Value: Museum → Tour (p50/p95)",
      type: "timeseries",
      gridPos: { x: 0, y: 17, w: 8, h: 6 },
      queries: [
        { expr: `histogram_quantile(0.5, rate(musestream_time_to_value_ms_bucket{step="museum_to_tour"}[1d]))`, legendFormat: "p50" },
        { expr: `histogram_quantile(0.95, rate(musestream_time_to_value_ms_bucket{step="museum_to_tour"}[1d]))`, legendFormat: "p95" },
      ],
    },
    {
      title: "Time to Value: Tour → First Audio (p50/p95)",
      type: "timeseries",
      gridPos: { x: 8, y: 17, w: 8, h: 6 },
      queries: [
        { expr: `histogram_quantile(0.5, rate(musestream_time_to_value_ms_bucket{step="tour_to_audio"}[1d]))`, legendFormat: "p50" },
        { expr: `histogram_quantile(0.95, rate(musestream_time_to_value_ms_bucket{step="tour_to_audio"}[1d]))`, legendFormat: "p95" },
      ],
    },
    {
      title: "Tour Duration Distribution",
      type: "heatmap",
      gridPos: { x: 16, y: 17, w: 8, h: 6 },
      queries: [
        { expr: `sum(increase(musestream_time_to_value_ms_bucket{step="tour_duration"}[1d])) by (le)` },
      ],
    },
  ],
};

// =============================================================================
// 2. RETENTION DASHBOARD
// =============================================================================

export const retentionDashboard: DashboardDefinition = {
  title: "Retention & Engagement",
  uid: "musestream-retention",
  description: "Return visits, cohort retention, and engagement depth",
  tags: ["pmf", "retention", "product"],
  timeRange: { from: "now-30d", to: "now" },
  refresh: "5m",
  panels: [
    {
      title: "Return Visit Rate (7d)",
      type: "stat",
      gridPos: { x: 0, y: 0, w: 6, h: 4 },
      queries: [{
        expr: `sum(increase(musestream_return_visit_total[7d])) / sum(increase(musestream_funnel_step_total{step="tour_completed"}[14d])) * 100`,
        instant: true,
      }],
      options: { unit: "percent" },
      thresholds: [
        { value: 0, color: "red" },
        { value: 15, color: "orange" },
        { value: 30, color: "yellow" },
        { value: 50, color: "green" },
      ],
    },
    {
      title: "Activation Rate",
      type: "stat",
      gridPos: { x: 6, y: 0, w: 6, h: 4 },
      queries: [{
        expr: `sum(increase(musestream_activation_total[7d])) / sum(increase(musestream_funnel_step_total{step="tour_started"}[7d])) * 100`,
        instant: true,
      }],
      options: { unit: "percent" },
      thresholds: [
        { value: 0, color: "red" },
        { value: 20, color: "orange" },
        { value: 40, color: "yellow" },
        { value: 60, color: "green" },
      ],
    },
    {
      title: "Tour Completion Rate",
      type: "stat",
      gridPos: { x: 12, y: 0, w: 6, h: 4 },
      queries: [{
        expr: `sum(increase(musestream_tour_completions_total[7d])) / (sum(increase(musestream_tour_completions_total[7d])) + sum(increase(musestream_tour_abandonments_total[7d]))) * 100`,
        instant: true,
      }],
      options: { unit: "percent" },
      thresholds: [
        { value: 0, color: "red" },
        { value: 40, color: "orange" },
        { value: 60, color: "yellow" },
        { value: 75, color: "green" },
      ],
    },
    {
      title: "NPS Score",
      type: "gauge",
      gridPos: { x: 18, y: 0, w: 6, h: 4 },
      queries: [{
        expr: `musestream_pmf_nps_score`,
        instant: true,
      }],
      options: { min: -100, max: 100 },
      thresholds: [
        { value: -100, color: "red" },
        { value: 0, color: "orange" },
        { value: 30, color: "yellow" },
        { value: 50, color: "green" },
      ],
    },

    // Return visit distribution
    {
      title: "Return Visit Distribution",
      type: "barchart",
      gridPos: { x: 0, y: 4, w: 12, h: 6 },
      queries: [
        { expr: `sum by (bucket) (increase(musestream_return_visit_total[7d]))`, legendFormat: "{{bucket}}" },
      ],
    },

    // Return visits over time
    {
      title: "Daily Return Visits",
      type: "timeseries",
      gridPos: { x: 12, y: 4, w: 12, h: 6 },
      queries: [
        { expr: `sum(increase(musestream_return_visit_total{bucket="next_day"}[1d]))`, legendFormat: "Next day" },
        { expr: `sum(increase(musestream_return_visit_total{bucket="within_week"}[1d]))`, legendFormat: "Within week" },
        { expr: `sum(increase(musestream_return_visit_total{bucket="within_month"}[1d]))`, legendFormat: "Within month" },
      ],
    },

    // Activation over time
    {
      title: "Daily Activations",
      type: "timeseries",
      gridPos: { x: 0, y: 10, w: 12, h: 6 },
      queries: [
        { expr: `sum by (plan) (increase(musestream_activation_total[1d]))`, legendFormat: "{{plan}}" },
      ],
    },

    // Completion vs Abandonment
    {
      title: "Tour Completions vs Abandonments",
      type: "timeseries",
      gridPos: { x: 12, y: 10, w: 12, h: 6 },
      queries: [
        { expr: `sum(increase(musestream_tour_completions_total[1d]))`, legendFormat: "Completed" },
        { expr: `sum(increase(musestream_tour_abandonments_total[1d]))`, legendFormat: "Abandoned" },
      ],
    },
  ],
};

// =============================================================================
// 3. MONETIZATION DASHBOARD
// =============================================================================

export const monetizationDashboard: DashboardDefinition = {
  title: "Monetization & Conversion",
  uid: "musestream-monetization",
  description: "Revenue, conversion funnels, paywall performance",
  tags: ["pmf", "monetization", "revenue"],
  timeRange: { from: "now-30d", to: "now" },
  refresh: "5m",
  panels: [
    // Revenue
    {
      title: "Revenue (30d)",
      type: "stat",
      gridPos: { x: 0, y: 0, w: 6, h: 4 },
      queries: [{
        expr: `sum(increase(musestream_revenue_cents_total[30d])) / 100`,
        instant: true,
      }],
      options: { unit: "currencyUSD" },
    },
    {
      title: "Paid Conversions (7d)",
      type: "stat",
      gridPos: { x: 6, y: 0, w: 6, h: 4 },
      queries: [{
        expr: `sum(increase(musestream_conversion_total[7d]))`,
        instant: true,
      }],
    },
    {
      title: "Free→Paid Rate (7d)",
      type: "stat",
      gridPos: { x: 12, y: 0, w: 6, h: 4 },
      queries: [{
        expr: `musestream_pmf_free_to_pay_pct`,
        instant: true,
      }],
      options: { unit: "percent" },
      thresholds: [
        { value: 0, color: "red" },
        { value: 2, color: "orange" },
        { value: 5, color: "yellow" },
        { value: 10, color: "green" },
      ],
    },
    {
      title: "Paywall View → Checkout Rate",
      type: "stat",
      gridPos: { x: 18, y: 0, w: 6, h: 4 },
      queries: [{
        expr: `sum(increase(musestream_funnel_step_total{step="checkout_started"}[7d])) / sum(increase(musestream_paywall_view_total[7d])) * 100`,
        instant: true,
      }],
      options: { unit: "percent" },
    },

    // Revenue by plan
    {
      title: "Revenue by Plan (daily)",
      type: "timeseries",
      gridPos: { x: 0, y: 4, w: 12, h: 6 },
      queries: [
        { expr: `sum by (plan) (increase(musestream_revenue_cents_total[1d])) / 100`, legendFormat: "{{plan}}" },
      ],
    },

    // Paywall triggers
    {
      title: "Paywall Views by Trigger",
      type: "barchart",
      gridPos: { x: 12, y: 4, w: 12, h: 6 },
      queries: [
        { expr: `sum by (trigger) (increase(musestream_paywall_view_total[7d]))`, legendFormat: "{{trigger}}" },
      ],
    },

    // Conversion by plan
    {
      title: "Conversions by Plan (daily)",
      type: "timeseries",
      gridPos: { x: 0, y: 10, w: 12, h: 6 },
      queries: [
        { expr: `sum by (plan) (increase(musestream_conversion_total[1d]))`, legendFormat: "{{plan}}" },
      ],
    },

    // Tours before conversion distribution
    {
      title: "Conversion Funnel: Paywall → Checkout → Paid",
      type: "bargauge",
      gridPos: { x: 12, y: 10, w: 12, h: 6 },
      queries: [
        { expr: `sum(increase(musestream_paywall_view_total[7d]))`, legendFormat: "Paywall Views", instant: true },
        { expr: `sum(increase(musestream_funnel_step_total{step="checkout_started"}[7d]))`, legendFormat: "Checkout Started", instant: true },
        { expr: `sum(increase(musestream_conversion_total[7d]))`, legendFormat: "Paid", instant: true },
      ],
    },
  ],
};

// =============================================================================
// 4. PMF SCORECARD DASHBOARD
// =============================================================================

export const pmfScorecardDashboard: DashboardDefinition = {
  title: "PMF Scorecard",
  uid: "musestream-pmf-scorecard",
  description: "Weekly PMF health check — the 5 metrics that matter",
  tags: ["pmf", "scorecard", "executive"],
  timeRange: { from: "now-90d", to: "now" },
  refresh: "1h",
  panels: [
    // Top-level gauges
    {
      title: "Sean Ellis Score",
      type: "gauge",
      gridPos: { x: 0, y: 0, w: 5, h: 5 },
      queries: [{ expr: `musestream_pmf_sean_ellis_pct`, instant: true }],
      options: { min: 0, max: 100 },
      thresholds: [
        { value: 0, color: "red" },
        { value: 20, color: "orange" },
        { value: 30, color: "yellow" },
        { value: 40, color: "green" },
      ],
      description: 'Percentage of users who would be "very disappointed" without the product. Target: ≥40%',
    },
    {
      title: "NPS",
      type: "gauge",
      gridPos: { x: 5, y: 0, w: 5, h: 5 },
      queries: [{ expr: `musestream_pmf_nps_score`, instant: true }],
      options: { min: -100, max: 100 },
      thresholds: [
        { value: -100, color: "red" },
        { value: 0, color: "orange" },
        { value: 30, color: "yellow" },
        { value: 50, color: "green" },
      ],
      description: "Net Promoter Score. Target: ≥50",
    },
    {
      title: "Activation Rate",
      type: "gauge",
      gridPos: { x: 10, y: 0, w: 5, h: 5 },
      queries: [{ expr: `musestream_pmf_activation_rate_pct`, instant: true }],
      options: { min: 0, max: 100 },
      thresholds: [
        { value: 0, color: "red" },
        { value: 20, color: "orange" },
        { value: 40, color: "yellow" },
        { value: 60, color: "green" },
      ],
      description: "% of users who completed a tour + engaged. Target: ≥60%",
    },
    {
      title: "Weekly Retention",
      type: "gauge",
      gridPos: { x: 15, y: 0, w: 5, h: 5 },
      queries: [{ expr: `musestream_pmf_weekly_retention_pct`, instant: true }],
      options: { min: 0, max: 100 },
      thresholds: [
        { value: 0, color: "red" },
        { value: 15, color: "orange" },
        { value: 30, color: "yellow" },
        { value: 50, color: "green" },
      ],
      description: "Week-over-week returning user %. Target: ≥50%",
    },
    {
      title: "Free→Paid Conversion",
      type: "gauge",
      gridPos: { x: 20, y: 0, w: 4, h: 5 },
      queries: [{ expr: `musestream_pmf_free_to_pay_pct`, instant: true }],
      options: { min: 0, max: 30 },
      thresholds: [
        { value: 0, color: "red" },
        { value: 2, color: "orange" },
        { value: 5, color: "yellow" },
        { value: 10, color: "green" },
      ],
      description: "Free-to-paid conversion rate. Target: ≥10%",
    },

    // Trend lines
    {
      title: "PMF Metrics Over Time",
      type: "timeseries",
      gridPos: { x: 0, y: 5, w: 24, h: 8 },
      queries: [
        { expr: `musestream_pmf_sean_ellis_pct`, legendFormat: "Sean Ellis %" },
        { expr: `musestream_pmf_nps_score`, legendFormat: "NPS" },
        { expr: `musestream_pmf_activation_rate_pct`, legendFormat: "Activation %" },
        { expr: `musestream_pmf_weekly_retention_pct`, legendFormat: "Retention %" },
        { expr: `musestream_pmf_free_to_pay_pct * 10`, legendFormat: "Conversion % (×10)" },
      ],
      description: "Weekly PMF metrics trend. Conversion is multiplied by 10 for visibility.",
    },

    // Grading guide
    {
      title: "PMF Grading Guide",
      type: "text",
      gridPos: { x: 0, y: 13, w: 24, h: 3 },
      queries: [],
      options: {
        content: `
### PMF Grade Criteria
| Grade | Sean Ellis | NPS | Description |
|-------|-----------|-----|-------------|
| **A** | ≥ 40% | ≥ 50 | Strong PMF — scale growth channels |
| **B** | ≥ 30% | ≥ 30 | Early PMF — double down on what's working |
| **C** | ≥ 20% | ≥ 20 | Approaching — fix key dropoff points |
| **D** | < 20% | < 20 | Pre-PMF — talk to users, iterate |
`,
      },
    },
  ],
};

// =============================================================================
// 5. REAL-TIME PULSE DASHBOARD
// =============================================================================

export const realtimePulseDashboard: DashboardDefinition = {
  title: "Real-Time Pulse",
  uid: "musestream-realtime-pulse",
  description: "Live operational metrics for the current hour/day",
  tags: ["ops", "realtime"],
  timeRange: { from: "now-1h", to: "now" },
  refresh: "10s",
  panels: [
    {
      title: "Active Tours Now",
      type: "stat",
      gridPos: { x: 0, y: 0, w: 4, h: 4 },
      queries: [{ expr: `musestream_active_tours`, instant: true }],
    },
    {
      title: "Tours Started (1h)",
      type: "stat",
      gridPos: { x: 4, y: 0, w: 4, h: 4 },
      queries: [{ expr: `sum(increase(musestream_funnel_step_total{step="tour_started"}[1h]))`, instant: true }],
    },
    {
      title: "Tours Completed (1h)",
      type: "stat",
      gridPos: { x: 8, y: 0, w: 4, h: 4 },
      queries: [{ expr: `sum(increase(musestream_funnel_step_total{step="tour_completed"}[1h]))`, instant: true }],
    },
    {
      title: "HTTP Error Rate",
      type: "stat",
      gridPos: { x: 12, y: 0, w: 4, h: 4 },
      queries: [{
        expr: `sum(rate(musestream_http_requests_total{status=~"5.."}[5m])) / sum(rate(musestream_http_requests_total[5m])) * 100`,
        instant: true,
      }],
      options: { unit: "percent" },
      thresholds: [
        { value: 0, color: "green" },
        { value: 1, color: "yellow" },
        { value: 5, color: "red" },
      ],
    },
    {
      title: "TTS Latency (p95)",
      type: "stat",
      gridPos: { x: 16, y: 0, w: 4, h: 4 },
      queries: [{
        expr: `histogram_quantile(0.95, rate(musestream_tts_request_duration_ms_bucket[5m]))`,
        instant: true,
      }],
      options: { unit: "ms" },
      thresholds: [
        { value: 0, color: "green" },
        { value: 2000, color: "yellow" },
        { value: 5000, color: "red" },
      ],
    },
    {
      title: "Active TTS Requests",
      type: "stat",
      gridPos: { x: 20, y: 0, w: 4, h: 4 },
      queries: [{ expr: `musestream_active_tts_requests`, instant: true }],
    },

    // Request rate
    {
      title: "Request Rate (per second)",
      type: "timeseries",
      gridPos: { x: 0, y: 4, w: 12, h: 6 },
      queries: [
        { expr: `sum(rate(musestream_http_requests_total[1m]))`, legendFormat: "Total req/s" },
        { expr: `sum(rate(musestream_http_requests_total{status=~"5.."}[1m]))`, legendFormat: "5xx/s" },
      ],
    },

    // Funnel rate
    {
      title: "Live Funnel (per minute)",
      type: "timeseries",
      gridPos: { x: 12, y: 4, w: 12, h: 6 },
      queries: [
        { expr: `sum(rate(musestream_funnel_step_total{step="landing"}[1m])) * 60`, legendFormat: "Landing" },
        { expr: `sum(rate(musestream_funnel_step_total{step="tour_started"}[1m])) * 60`, legendFormat: "Tour Start" },
        { expr: `sum(rate(musestream_funnel_step_total{step="tour_completed"}[1m])) * 60`, legendFormat: "Completed" },
      ],
    },
  ],
};

// =============================================================================
// EXPORT ALL DASHBOARDS
// =============================================================================

export const ALL_DASHBOARDS: DashboardDefinition[] = [
  pmfFunnelDashboard,
  retentionDashboard,
  monetizationDashboard,
  pmfScorecardDashboard,
  realtimePulseDashboard,
];

/**
 * Convert a dashboard definition to Grafana-compatible JSON for provisioning.
 */
export function toGrafanaJSON(dashboard: DashboardDefinition): Record<string, unknown> {
  return {
    uid: dashboard.uid,
    title: dashboard.title,
    description: dashboard.description,
    tags: dashboard.tags,
    time: dashboard.timeRange,
    refresh: dashboard.refresh,
    panels: dashboard.panels.map((panel, i) => ({
      id: i + 1,
      title: panel.title,
      type: panel.type,
      gridPos: panel.gridPos,
      description: panel.description,
      targets: panel.queries.map((q, j) => ({
        refId: String.fromCharCode(65 + j), // A, B, C...
        expr: q.expr,
        legendFormat: q.legendFormat,
        instant: q.instant,
      })),
      fieldConfig: {
        defaults: {
          thresholds: panel.thresholds
            ? {
              mode: "absolute",
              steps: panel.thresholds.map((t) => ({
                value: t.value,
                color: t.color,
              })),
            }
            : undefined,
          unit: (panel.options as Record<string, unknown>)?.unit,
          min: (panel.options as Record<string, unknown>)?.min,
          max: (panel.options as Record<string, unknown>)?.max,
        },
      },
      options: panel.type === "text" ? { content: (panel.options as Record<string, unknown>)?.content, mode: "markdown" } : {},
    })),
    schemaVersion: 39,
    version: 1,
    editable: true,
  };
}

/**
 * =============================================================================
 * KPI DEFINITIONS — Single source of truth for all MuseStream metrics
 * =============================================================================
 *
 * Every metric used in dashboards, reports, OKRs, and alerts is defined HERE.
 * No metric should exist in a dashboard without a matching KPI definition.
 *
 * METRIC HIERARCHY:
 *   L0 (North Star)    — 1 metric: Weekly Active Tours Completed
 *   L1 (Executive)     — 5-8 metrics execs track weekly
 *   L2 (Team)          — 15-25 metrics teams track daily
 *   L3 (Diagnostic)    — 50+ metrics for deep-dive investigations
 *
 * DASHBOARD FAMILIES:
 *   1. PRODUCT FUNNEL    — Acquisition → Activation → Engagement → Retention
 *   2. RELIABILITY       — Uptime, latency, error rates, SLO burn
 *   3. MONETIZATION      — Revenue, ARPU, conversion, churn, LTV
 *   4. PARTNER OUTCOMES  — Museum-specific tour delivery and satisfaction
 *   5. EXECUTIVE PACK    — L0 + L1 metrics with WoW/MoM trends
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type MetricLevel = "L0_north_star" | "L1_executive" | "L2_team" | "L3_diagnostic";
export type MetricDomain = "product" | "reliability" | "monetization" | "partnership" | "growth";
export type AggregationType = "count" | "count_distinct" | "sum" | "avg" | "median" | "percentile" | "ratio" | "rate";
export type TimeGrain = "realtime" | "hourly" | "daily" | "weekly" | "monthly";
export type DashboardFamily = "product_funnel" | "reliability" | "monetization" | "partner_outcomes" | "executive_pack";

export interface KPIDefinition {
  id: string;
  name: string;
  description: string;
  level: MetricLevel;
  domain: MetricDomain;
  owner: string;
  /** How this metric is calculated */
  formula: string;
  /** SQL definition for warehouse computation */
  sql: string;
  aggregation: AggregationType;
  /** Unit of measurement */
  unit: string;
  /** Available time grains */
  timeGrains: TimeGrain[];
  /** Available breakdown dimensions */
  dimensions: string[];
  /** Which dashboards display this metric */
  dashboards: DashboardFamily[];
  /** Target value (goal) */
  target?: number;
  /** Alert thresholds */
  thresholds?: MetricThreshold;
  /** Related metrics */
  relatedMetrics: string[];
  /** Source events */
  sourceEvents: string[];
}

export interface MetricThreshold {
  /** Green: everything is fine */
  good: number;
  /** Yellow: needs attention */
  warning: number;
  /** Red: action required */
  critical: number;
  /** Is higher better? (true for revenue, false for error rate) */
  higherIsBetter: boolean;
}

export interface DashboardSpec {
  id: DashboardFamily;
  title: string;
  description: string;
  audience: string;
  refreshInterval: string;
  sections: DashboardSection[];
}

export interface DashboardSection {
  title: string;
  description: string;
  metrics: string[]; // KPI IDs
  layout: "row" | "grid" | "list";
}

// =============================================================================
// KPI CATALOG
// =============================================================================

export const KPI_DEFINITIONS: KPIDefinition[] = [
  // ══════════════════════════════════════════════════════════════
  // L0: NORTH STAR
  // ══════════════════════════════════════════════════════════════
  {
    id: "ns_weekly_tours_completed",
    name: "Weekly Active Tours Completed",
    description: "Number of unique tours completed (≥80% stops) in the past 7 days. This is MuseStream's north star metric — it captures both acquisition and engagement.",
    level: "L0_north_star",
    domain: "product",
    owner: "product",
    formula: "COUNT(DISTINCT tour_id) WHERE event_name='tour.completed' AND timestamp > NOW() - 7d",
    sql: `
      SELECT COUNT(DISTINCT properties->>'tour_id')
      FROM events
      WHERE event_name = 'tour.completed'
        AND timestamp > NOW() - INTERVAL '7 days'
    `,
    aggregation: "count_distinct",
    unit: "tours",
    timeGrains: ["daily", "weekly"],
    dimensions: ["museum_id", "plan", "audience_mode", "country"],
    dashboards: ["executive_pack", "product_funnel"],
    target: 10000,
    thresholds: { good: 8000, warning: 6000, critical: 4000, higherIsBetter: true },
    relatedMetrics: ["l1_tour_start_rate", "l1_completion_rate"],
    sourceEvents: ["tour.completed"],
  },

  // ══════════════════════════════════════════════════════════════
  // L1: EXECUTIVE METRICS
  // ══════════════════════════════════════════════════════════════
  {
    id: "l1_dau",
    name: "Daily Active Users",
    description: "Unique users with at least one session in the past 24 hours.",
    level: "L1_executive",
    domain: "product",
    owner: "product",
    formula: "COUNT(DISTINCT user_id) WHERE event_name='session.started' AND timestamp > NOW() - 1d",
    sql: `
      SELECT COUNT(DISTINCT user_id_hash)
      FROM events
      WHERE event_name = 'session.started'
        AND event_date = CURRENT_DATE
    `,
    aggregation: "count_distinct",
    unit: "users",
    timeGrains: ["daily", "weekly", "monthly"],
    dimensions: ["country", "device_type", "plan"],
    dashboards: ["executive_pack", "product_funnel"],
    target: 5000,
    thresholds: { good: 4000, warning: 3000, critical: 2000, higherIsBetter: true },
    relatedMetrics: ["l1_wau", "l2_session_duration"],
    sourceEvents: ["session.started"],
  },

  {
    id: "l1_wau",
    name: "Weekly Active Users",
    description: "Unique users with at least one session in the past 7 days.",
    level: "L1_executive",
    domain: "product",
    owner: "product",
    formula: "COUNT(DISTINCT user_id) WHERE event_name='session.started' AND timestamp > NOW() - 7d",
    sql: `
      SELECT COUNT(DISTINCT user_id_hash)
      FROM events
      WHERE event_name = 'session.started'
        AND event_date >= CURRENT_DATE - 7
    `,
    aggregation: "count_distinct",
    unit: "users",
    timeGrains: ["weekly"],
    dimensions: ["country", "plan"],
    dashboards: ["executive_pack"],
    relatedMetrics: ["l1_dau", "l1_mau"],
    sourceEvents: ["session.started"],
  },

  {
    id: "l1_tour_start_rate",
    name: "Tour Start Rate",
    description: "Percentage of sessions where a tour is started.",
    level: "L1_executive",
    domain: "product",
    owner: "product",
    formula: "sessions_with_tour_start / total_sessions * 100",
    sql: `
      SELECT
        COUNT(DISTINCT CASE WHEN event_name = 'tour.started' THEN session_id END)::float /
        NULLIF(COUNT(DISTINCT CASE WHEN event_name = 'session.started' THEN session_id END), 0) * 100
      FROM events
      WHERE event_date = CURRENT_DATE
    `,
    aggregation: "ratio",
    unit: "%",
    timeGrains: ["daily", "weekly"],
    dimensions: ["museum_id", "plan", "country", "device_type"],
    dashboards: ["product_funnel", "executive_pack"],
    target: 45,
    thresholds: { good: 40, warning: 30, critical: 20, higherIsBetter: true },
    relatedMetrics: ["l1_completion_rate", "ns_weekly_tours_completed"],
    sourceEvents: ["session.started", "tour.started"],
  },

  {
    id: "l1_completion_rate",
    name: "Tour Completion Rate",
    description: "Percentage of started tours that are completed (≥80% stops).",
    level: "L1_executive",
    domain: "product",
    owner: "product",
    formula: "tours_completed / tours_started * 100",
    sql: `
      SELECT
        COUNT(DISTINCT CASE WHEN event_name = 'tour.completed' THEN properties->>'tour_id' END)::float /
        NULLIF(COUNT(DISTINCT CASE WHEN event_name = 'tour.started' THEN properties->>'tour_id' END), 0) * 100
      FROM events
      WHERE event_date >= CURRENT_DATE - 7
    `,
    aggregation: "ratio",
    unit: "%",
    timeGrains: ["daily", "weekly"],
    dimensions: ["museum_id", "audience_mode", "plan", "language"],
    dashboards: ["product_funnel", "executive_pack", "partner_outcomes"],
    target: 72,
    thresholds: { good: 65, warning: 50, critical: 35, higherIsBetter: true },
    relatedMetrics: ["l1_tour_start_rate", "l2_avg_stops_visited"],
    sourceEvents: ["tour.started", "tour.completed"],
  },

  {
    id: "l1_mrr",
    name: "Monthly Recurring Revenue",
    description: "Total recurring revenue from active subscriptions (normalized to monthly).",
    level: "L1_executive",
    domain: "monetization",
    owner: "growth",
    formula: "SUM(monthly_equivalent_revenue) for all active subscriptions",
    sql: `
      SELECT SUM(
        CASE billing_cycle
          WHEN 'monthly' THEN amount_cents
          WHEN 'annual' THEN amount_cents / 12
        END
      ) / 100.0 AS mrr_usd
      FROM active_subscriptions
    `,
    aggregation: "sum",
    unit: "USD",
    timeGrains: ["daily", "weekly", "monthly"],
    dimensions: ["plan", "country", "billing_cycle"],
    dashboards: ["monetization", "executive_pack"],
    target: 50000,
    thresholds: { good: 40000, warning: 30000, critical: 20000, higherIsBetter: true },
    relatedMetrics: ["l1_arpu", "l2_trial_conversion_rate", "l2_churn_rate"],
    sourceEvents: ["checkout.completed"],
  },

  {
    id: "l1_arpu",
    name: "Average Revenue Per User",
    description: "Revenue divided by active users (monthly).",
    level: "L1_executive",
    domain: "monetization",
    owner: "growth",
    formula: "MRR / MAU",
    sql: `
      SELECT (mrr_usd / NULLIF(mau, 0))::float
      FROM (SELECT SUM(amount_cents)/100.0 AS mrr_usd FROM active_subscriptions) r,
           (SELECT COUNT(DISTINCT user_id_hash) AS mau FROM events WHERE event_name='session.started' AND event_date >= CURRENT_DATE - 30) u
    `,
    aggregation: "avg",
    unit: "USD",
    timeGrains: ["monthly"],
    dimensions: ["plan", "country"],
    dashboards: ["monetization", "executive_pack"],
    relatedMetrics: ["l1_mrr", "l2_ltv"],
    sourceEvents: ["checkout.completed", "session.started"],
  },

  {
    id: "l1_uptime",
    name: "Service Availability",
    description: "Percentage of successful API requests (non-5xx) across all endpoints.",
    level: "L1_executive",
    domain: "reliability",
    owner: "engineering",
    formula: "(total_requests - 5xx_responses) / total_requests * 100",
    sql: `
      SELECT
        (1 - SUM(CASE WHEN status >= 500 THEN 1 ELSE 0 END)::float / NULLIF(COUNT(*), 0)) * 100
      FROM api_requests
      WHERE timestamp > NOW() - INTERVAL '24 hours'
    `,
    aggregation: "ratio",
    unit: "%",
    timeGrains: ["realtime", "hourly", "daily"],
    dimensions: ["endpoint", "region"],
    dashboards: ["reliability", "executive_pack"],
    target: 99.9,
    thresholds: { good: 99.9, warning: 99.5, critical: 99.0, higherIsBetter: true },
    relatedMetrics: ["l2_p95_latency", "l2_error_rate"],
    sourceEvents: ["system.error"],
  },

  // ══════════════════════════════════════════════════════════════
  // L2: TEAM METRICS
  // ══════════════════════════════════════════════════════════════
  {
    id: "l2_session_duration",
    name: "Median Session Duration",
    description: "Median time (minutes) users spend in a session.",
    level: "L2_team",
    domain: "product",
    owner: "product",
    formula: "MEDIAN(duration_minutes) FROM sessions",
    sql: `SELECT PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY duration_minutes) FROM sessions WHERE session_date = CURRENT_DATE - 1`,
    aggregation: "median",
    unit: "minutes",
    timeGrains: ["daily", "weekly"],
    dimensions: ["device_type", "country", "plan"],
    dashboards: ["product_funnel"],
    relatedMetrics: ["l1_dau"],
    sourceEvents: ["session.started"],
  },

  {
    id: "l2_avg_stops_visited",
    name: "Avg Stops Visited Per Tour",
    description: "Average number of stops visited across all completed tours.",
    level: "L2_team",
    domain: "product",
    owner: "product",
    formula: "AVG(stops_visited) WHERE event_name='tour.completed'",
    sql: `SELECT AVG((properties->>'stops_visited')::int) FROM events WHERE event_name='tour.completed' AND event_date = CURRENT_DATE - 1`,
    aggregation: "avg",
    unit: "stops",
    timeGrains: ["daily", "weekly"],
    dimensions: ["museum_id", "audience_mode", "tour_style"],
    dashboards: ["product_funnel", "partner_outcomes"],
    relatedMetrics: ["l1_completion_rate"],
    sourceEvents: ["tour.completed"],
  },

  {
    id: "l2_trial_conversion_rate",
    name: "Trial-to-Paid Conversion Rate",
    description: "Percentage of trial users who convert to a paid plan.",
    level: "L2_team",
    domain: "monetization",
    owner: "growth",
    formula: "trial_converts / trial_starts * 100",
    sql: `
      SELECT
        COUNT(CASE WHEN properties->>'is_trial_conversion' = 'true' THEN 1 END)::float /
        NULLIF(COUNT(DISTINCT user_id_hash), 0) * 100
      FROM events
      WHERE event_name = 'checkout.completed'
        AND event_date >= CURRENT_DATE - 30
    `,
    aggregation: "ratio",
    unit: "%",
    timeGrains: ["weekly", "monthly"],
    dimensions: ["plan", "source"],
    dashboards: ["monetization"],
    target: 8,
    thresholds: { good: 7, warning: 5, critical: 3, higherIsBetter: true },
    relatedMetrics: ["l1_mrr", "l2_churn_rate"],
    sourceEvents: ["checkout.completed"],
  },

  {
    id: "l2_churn_rate",
    name: "Monthly Churn Rate",
    description: "Percentage of paid subscribers who cancel in a month.",
    level: "L2_team",
    domain: "monetization",
    owner: "growth",
    formula: "cancellations / active_subscribers_start_of_month * 100",
    sql: `
      SELECT
        COUNT(DISTINCT user_id_hash)::float /
        NULLIF((SELECT COUNT(*) FROM active_subscriptions WHERE created_at < DATE_TRUNC('month', CURRENT_DATE)), 0) * 100
      FROM events
      WHERE event_name = 'subscription.cancelled'
        AND event_date >= DATE_TRUNC('month', CURRENT_DATE)
    `,
    aggregation: "ratio",
    unit: "%",
    timeGrains: ["monthly"],
    dimensions: ["plan", "country", "cancellation_reason"],
    dashboards: ["monetization"],
    target: 5,
    thresholds: { good: 5, warning: 8, critical: 12, higherIsBetter: false },
    relatedMetrics: ["l1_mrr", "l2_ltv"],
    sourceEvents: ["checkout.completed"],
  },

  {
    id: "l2_ltv",
    name: "Estimated Lifetime Value",
    description: "Estimated LTV based on ARPU and churn rate: ARPU / churn_rate.",
    level: "L2_team",
    domain: "monetization",
    owner: "growth",
    formula: "ARPU / monthly_churn_rate",
    sql: `SELECT (arpu / NULLIF(churn_rate / 100.0, 0)) FROM computed_metrics`,
    aggregation: "avg",
    unit: "USD",
    timeGrains: ["monthly"],
    dimensions: ["plan", "country"],
    dashboards: ["monetization", "executive_pack"],
    relatedMetrics: ["l1_arpu", "l2_churn_rate"],
    sourceEvents: ["checkout.completed"],
  },

  {
    id: "l2_p95_latency",
    name: "P95 API Latency",
    description: "95th percentile latency across all API endpoints.",
    level: "L2_team",
    domain: "reliability",
    owner: "engineering",
    formula: "PERCENTILE(0.95, request_duration_ms)",
    sql: `SELECT PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY duration_ms) FROM api_requests WHERE timestamp > NOW() - INTERVAL '1 hour'`,
    aggregation: "percentile",
    unit: "ms",
    timeGrains: ["realtime", "hourly", "daily"],
    dimensions: ["endpoint", "region"],
    dashboards: ["reliability"],
    target: 500,
    thresholds: { good: 500, warning: 1000, critical: 3000, higherIsBetter: false },
    relatedMetrics: ["l1_uptime", "l2_error_rate"],
    sourceEvents: ["system.error"],
  },

  {
    id: "l2_error_rate",
    name: "Error Rate",
    description: "Percentage of API requests resulting in 5xx errors.",
    level: "L2_team",
    domain: "reliability",
    owner: "engineering",
    formula: "5xx_requests / total_requests * 100",
    sql: `
      SELECT SUM(CASE WHEN status >= 500 THEN 1 ELSE 0 END)::float / NULLIF(COUNT(*), 0) * 100
      FROM api_requests WHERE timestamp > NOW() - INTERVAL '1 hour'
    `,
    aggregation: "ratio",
    unit: "%",
    timeGrains: ["realtime", "hourly"],
    dimensions: ["endpoint", "error_type"],
    dashboards: ["reliability"],
    target: 0.1,
    thresholds: { good: 0.1, warning: 0.5, critical: 1.0, higherIsBetter: false },
    relatedMetrics: ["l1_uptime", "l2_p95_latency"],
    sourceEvents: ["system.error"],
  },

  {
    id: "l2_partner_nps",
    name: "Partner Museum NPS",
    description: "Net Promoter Score for museum partner experience.",
    level: "L2_team",
    domain: "partnership",
    owner: "partnerships",
    formula: "(promoters - detractors) / total_respondents * 100",
    sql: `SELECT (promoters - detractors)::float / NULLIF(total, 0) * 100 FROM partner_nps_surveys WHERE survey_month = DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month')`,
    aggregation: "avg",
    unit: "score",
    timeGrains: ["monthly"],
    dimensions: ["partner_id", "museum_tier"],
    dashboards: ["partner_outcomes"],
    target: 50,
    thresholds: { good: 40, warning: 20, critical: 0, higherIsBetter: true },
    relatedMetrics: ["l2_partner_tour_volume"],
    sourceEvents: [],
  },

  {
    id: "l2_partner_tour_volume",
    name: "Partner Tour Volume",
    description: "Total tours served per partner museum (monthly).",
    level: "L2_team",
    domain: "partnership",
    owner: "partnerships",
    formula: "COUNT(tour_id) per partner WHERE event_name='partner.tour_served'",
    sql: `
      SELECT properties->>'partner_id' AS partner, COUNT(*) AS tours
      FROM events
      WHERE event_name = 'partner.tour_served' AND event_date >= CURRENT_DATE - 30
      GROUP BY 1
    `,
    aggregation: "count",
    unit: "tours",
    timeGrains: ["daily", "weekly", "monthly"],
    dimensions: ["partner_id", "tour_type"],
    dashboards: ["partner_outcomes"],
    relatedMetrics: ["l2_partner_nps", "l1_completion_rate"],
    sourceEvents: ["partner.tour_served"],
  },
];

// =============================================================================
// DASHBOARD SPECIFICATIONS
// =============================================================================

export const DASHBOARD_SPECS: DashboardSpec[] = [
  // ── Product Funnel Dashboard ──────────────────────────────
  {
    id: "product_funnel",
    title: "Product Funnel — Acquisition to Retention",
    description: "End-to-end product funnel showing conversion at each stage with drill-down by museum, plan, and audience mode.",
    audience: "Product team, leadership",
    refreshInterval: "5m",
    sections: [
      {
        title: "Funnel Overview",
        description: "Top-level funnel: Session → Tour Start → Tour Complete → Paid Conversion",
        metrics: ["l1_dau", "l1_tour_start_rate", "l1_completion_rate", "ns_weekly_tours_completed"],
        layout: "row",
      },
      {
        title: "Engagement Depth",
        description: "How deeply users engage within tours",
        metrics: ["l2_session_duration", "l2_avg_stops_visited"],
        layout: "grid",
      },
      {
        title: "Conversion Pipeline",
        description: "Monetization conversion metrics",
        metrics: ["l2_trial_conversion_rate"],
        layout: "row",
      },
    ],
  },

  // ── Reliability Dashboard ─────────────────────────────────
  {
    id: "reliability",
    title: "Reliability & Performance",
    description: "System health, latency, error rates, and SLO tracking for the engineering team.",
    audience: "Engineering team, SRE",
    refreshInterval: "30s",
    sections: [
      {
        title: "Service Health",
        description: "Availability and error rates",
        metrics: ["l1_uptime", "l2_error_rate"],
        layout: "row",
      },
      {
        title: "Latency",
        description: "API response time percentiles",
        metrics: ["l2_p95_latency"],
        layout: "grid",
      },
    ],
  },

  // ── Monetization Dashboard ────────────────────────────────
  {
    id: "monetization",
    title: "Monetization & Revenue",
    description: "Revenue, conversion, churn, and LTV metrics for the growth team.",
    audience: "Growth team, finance",
    refreshInterval: "15m",
    sections: [
      {
        title: "Revenue",
        description: "MRR, ARPU, and revenue trends",
        metrics: ["l1_mrr", "l1_arpu"],
        layout: "row",
      },
      {
        title: "Conversion & Retention",
        description: "Trial conversion, churn, and LTV",
        metrics: ["l2_trial_conversion_rate", "l2_churn_rate", "l2_ltv"],
        layout: "grid",
      },
    ],
  },

  // ── Partner Outcomes Dashboard ────────────────────────────
  {
    id: "partner_outcomes",
    title: "Museum Partner Outcomes",
    description: "Partner-specific performance metrics for partnership team and QBR prep.",
    audience: "Partnerships team, museum partners",
    refreshInterval: "1h",
    sections: [
      {
        title: "Partner Health",
        description: "NPS and tour volume by partner",
        metrics: ["l2_partner_nps", "l2_partner_tour_volume"],
        layout: "row",
      },
      {
        title: "Partner Tour Quality",
        description: "Completion and engagement at partner museums",
        metrics: ["l1_completion_rate", "l2_avg_stops_visited"],
        layout: "grid",
      },
    ],
  },

  // ── Executive Pack ────────────────────────────────────────
  {
    id: "executive_pack",
    title: "Leadership Dashboard Pack",
    description: "Weekly executive review: north star, growth, revenue, and service health. One page, no noise.",
    audience: "CEO, CPO, CTO, investors",
    refreshInterval: "1h",
    sections: [
      {
        title: "North Star",
        description: "The one metric that matters most",
        metrics: ["ns_weekly_tours_completed"],
        layout: "row",
      },
      {
        title: "Growth",
        description: "User growth and engagement",
        metrics: ["l1_dau", "l1_wau", "l1_tour_start_rate", "l1_completion_rate"],
        layout: "row",
      },
      {
        title: "Revenue",
        description: "Business health",
        metrics: ["l1_mrr", "l1_arpu", "l2_ltv"],
        layout: "row",
      },
      {
        title: "Reliability",
        description: "Can users trust the product?",
        metrics: ["l1_uptime"],
        layout: "row",
      },
    ],
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get a KPI by id */
export function getKPI(id: string): KPIDefinition | undefined {
  return KPI_DEFINITIONS.find((k) => k.id === id);
}

/** Get all KPIs at a given level */
export function getKPIsByLevel(level: MetricLevel): KPIDefinition[] {
  return KPI_DEFINITIONS.filter((k) => k.level === level);
}

/** Get all KPIs for a domain */
export function getKPIsByDomain(domain: MetricDomain): KPIDefinition[] {
  return KPI_DEFINITIONS.filter((k) => k.domain === domain);
}

/** Get all KPIs that appear on a dashboard */
export function getKPIsForDashboard(dashboard: DashboardFamily): KPIDefinition[] {
  return KPI_DEFINITIONS.filter((k) => k.dashboards.includes(dashboard));
}

/** Get dashboard spec by ID */
export function getDashboardSpec(id: DashboardFamily): DashboardSpec | undefined {
  return DASHBOARD_SPECS.find((d) => d.id === id);
}

/** Validate that all dashboard metric references point to real KPIs */
export function validateDashboards(): { valid: boolean; errors: string[] } {
  const kpiIds = new Set(KPI_DEFINITIONS.map((k) => k.id));
  const errors: string[] = [];

  for (const dash of DASHBOARD_SPECS) {
    for (const section of dash.sections) {
      for (const metricId of section.metrics) {
        if (!kpiIds.has(metricId)) {
          errors.push(`Dashboard "${dash.id}" section "${section.title}" references unknown KPI: ${metricId}`);
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/** Evaluate a metric value against its thresholds */
export function evaluateThreshold(kpiId: string, value: number): "good" | "warning" | "critical" | "unknown" {
  const kpi = KPI_DEFINITIONS.find((k) => k.id === kpiId);
  if (!kpi?.thresholds) return "unknown";

  const t = kpi.thresholds;
  if (t.higherIsBetter) {
    if (value >= t.good) return "good";
    if (value >= t.warning) return "warning";
    return "critical";
  } else {
    if (value <= t.good) return "good";
    if (value <= t.warning) return "warning";
    return "critical";
  }
}

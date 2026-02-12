/**
 * =============================================================================
 * RELIABILITY DASHBOARDS — Engineering + Business health views
 * =============================================================================
 *
 * Two dashboard families:
 *
 *   ENGINEERING DASHBOARD
 *     - SLO burn-down charts per journey
 *     - Circuit breaker states
 *     - Dependency health matrix
 *     - Active degradation indicators
 *     - Error budget consumption
 *     - Latency percentile time series
 *
 *   BUSINESS DASHBOARD
 *     - Tour delivery reliability (user-facing)
 *     - Revenue impact of incidents
 *     - User-perceived availability
 *     - Active user count & tour completions
 *     - Cost efficiency (TTS spend vs tours served)
 *
 * All panels reference PromQL queries from the existing metrics registry
 * and the new SLO/SLI definitions.
 *
 * =============================================================================
 */

import type { DashboardPanel, DashboardQuery, DashboardThreshold } from "../observability/dashboards";

// =============================================================================
// ENGINEERING DASHBOARD
// =============================================================================

export const ENGINEERING_RELIABILITY_DASHBOARD: {
  title: string;
  description: string;
  uid: string;
  tags: string[];
  refreshInterval: string;
  panels: DashboardPanel[];
} = {
  title: "MuseStream Reliability — Engineering",
  description: "SLO tracking, error budgets, circuit breakers, dependency health, and degradation status",
  uid: "reliability-eng",
  tags: ["reliability", "sre", "slo"],
  refreshInterval: "30s",
  panels: [
    // ── Row 1: SLO Overview ──────────────────────────────────────────
    {
      title: "Tour Generation SLO",
      type: "gauge",
      gridPos: { x: 0, y: 0, w: 6, h: 4 },
      queries: [
        {
          expr: 'sum(musestream_tour_generations_total{success="true"}) / sum(musestream_tour_generations_total)',
          legendFormat: "Tour Gen Success Rate",
          instant: true,
        },
      ],
      thresholds: [
        { value: 0.99, color: "red" },
        { value: 0.995, color: "yellow" },
        { value: 0.999, color: "green" },
      ],
      description: "SLO target: 99.5%",
    },

    {
      title: "TTS Synthesis SLO",
      type: "gauge",
      gridPos: { x: 6, y: 0, w: 6, h: 4 },
      queries: [
        {
          expr: 'sum(musestream_http_requests_total{route="/api/voice/tts",status=~"2.."}) / sum(musestream_http_requests_total{route="/api/voice/tts"})',
          legendFormat: "TTS Success Rate",
          instant: true,
        },
      ],
      thresholds: [
        { value: 0.99, color: "red" },
        { value: 0.999, color: "yellow" },
        { value: 0.9999, color: "green" },
      ],
      description: "SLO target: 99.9%",
    },

    {
      title: "API Availability SLO",
      type: "gauge",
      gridPos: { x: 12, y: 0, w: 6, h: 4 },
      queries: [
        {
          expr: 'sum(musestream_http_requests_total{status!~"5.."}) / sum(musestream_http_requests_total)',
          legendFormat: "API Availability",
          instant: true,
        },
      ],
      thresholds: [
        { value: 0.99, color: "red" },
        { value: 0.999, color: "yellow" },
        { value: 0.9999, color: "green" },
      ],
      description: "SLO target: 99.9%",
    },

    {
      title: "Session Restore SLO",
      type: "gauge",
      gridPos: { x: 18, y: 0, w: 6, h: 4 },
      queries: [
        {
          expr: 'sum(musestream_http_requests_total{route="/api/session/restore",status=~"2.."}) / sum(musestream_http_requests_total{route="/api/session/restore"})',
          legendFormat: "Session Restore Rate",
          instant: true,
        },
      ],
      thresholds: [
        { value: 0.99, color: "red" },
        { value: 0.999, color: "yellow" },
        { value: 0.9999, color: "green" },
      ],
      description: "SLO target: 99.9%",
    },

    // ── Row 2: Error Budget Burn-down ──────────────────────────────────
    {
      title: "Error Budget Remaining (30d Rolling)",
      type: "timeseries",
      gridPos: { x: 0, y: 4, w: 12, h: 6 },
      queries: [
        {
          expr: '1 - ((sum(musestream_tour_generations_total{success="false"}) / sum(musestream_tour_generations_total)) / 0.005)',
          legendFormat: "Tour Gen Budget",
        },
        {
          expr: '1 - ((sum(musestream_http_requests_total{route="/api/voice/tts",status=~"5.."}) / sum(musestream_http_requests_total{route="/api/voice/tts"})) / 0.001)',
          legendFormat: "TTS Budget",
        },
        {
          expr: '1 - ((sum(musestream_http_requests_total{status=~"5.."}) / sum(musestream_http_requests_total)) / 0.001)',
          legendFormat: "API Budget",
        },
      ],
      thresholds: [
        { value: 0, color: "red" },
        { value: 0.25, color: "orange" },
        { value: 0.5, color: "yellow" },
        { value: 0.75, color: "green" },
      ],
      description: "Error budget remaining as fraction (1.0 = full budget, 0 = exhausted)",
    },

    {
      title: "Burn Rate (1h window)",
      type: "timeseries",
      gridPos: { x: 12, y: 4, w: 12, h: 6 },
      queries: [
        {
          expr: '(1 - (sum(rate(musestream_tour_generations_total{success="true"}[1h])) / sum(rate(musestream_tour_generations_total[1h])))) / 0.005',
          legendFormat: "Tour Gen Burn Rate",
        },
        {
          expr: '(sum(rate(musestream_http_requests_total{route="/api/voice/tts",status=~"5.."}[1h])) / sum(rate(musestream_http_requests_total{route="/api/voice/tts"}[1h]))) / 0.001',
          legendFormat: "TTS Burn Rate",
        },
        {
          expr: '(sum(rate(musestream_http_requests_total{status=~"5.."}[1h])) / sum(rate(musestream_http_requests_total[1h]))) / 0.001',
          legendFormat: "API Burn Rate",
        },
      ],
      thresholds: [
        { value: 1, color: "green" },
        { value: 3, color: "yellow" },
        { value: 6, color: "orange" },
        { value: 14.4, color: "red" },
      ],
      description: "Burn rate > 1 means consuming budget faster than sustainable. >14.4 = exhausted in 2h.",
    },

    // ── Row 3: Latency Percentiles ─────────────────────────────────────
    {
      title: "Tour Generation Latency Percentiles",
      type: "timeseries",
      gridPos: { x: 0, y: 10, w: 12, h: 6 },
      queries: [
        {
          expr: "histogram_quantile(0.5, sum(rate(musestream_tour_generation_duration_ms_bucket[5m])) by (le))",
          legendFormat: "P50",
        },
        {
          expr: "histogram_quantile(0.95, sum(rate(musestream_tour_generation_duration_ms_bucket[5m])) by (le))",
          legendFormat: "P95",
        },
        {
          expr: "histogram_quantile(0.99, sum(rate(musestream_tour_generation_duration_ms_bucket[5m])) by (le))",
          legendFormat: "P99",
        },
      ],
      thresholds: [
        { value: 15000, color: "red" },
      ],
      description: "Tour generation latency. SLO: P95 < 15s",
    },

    {
      title: "TTS Latency Percentiles",
      type: "timeseries",
      gridPos: { x: 12, y: 10, w: 12, h: 6 },
      queries: [
        {
          expr: "histogram_quantile(0.5, sum(rate(musestream_tts_request_duration_ms_bucket[5m])) by (le))",
          legendFormat: "P50",
        },
        {
          expr: "histogram_quantile(0.95, sum(rate(musestream_tts_request_duration_ms_bucket[5m])) by (le))",
          legendFormat: "P95",
        },
        {
          expr: "histogram_quantile(0.99, sum(rate(musestream_tts_request_duration_ms_bucket[5m])) by (le))",
          legendFormat: "P99",
        },
      ],
      thresholds: [
        { value: 3000, color: "red" },
      ],
      description: "TTS synthesis latency. SLO: P95 < 3s, P50 < 500ms",
    },

    // ── Row 4: Circuit Breakers & Dependencies ────────────────────────
    {
      title: "Circuit Breaker States",
      type: "table",
      gridPos: { x: 0, y: 16, w: 12, h: 5 },
      queries: [
        {
          expr: "musestream_circuit_breaker_state",
          legendFormat: "{{name}}",
          instant: true,
        },
      ],
      description: "0 = closed, 1 = half-open, 2 = open. Any value > 0 indicates degradation.",
    },

    {
      title: "Dependency Health Matrix",
      type: "table",
      gridPos: { x: 12, y: 16, w: 12, h: 5 },
      queries: [
        {
          expr: "musestream_dependency_health",
          legendFormat: "{{dependency}}",
          instant: true,
        },
      ],
      description: "0 = healthy, 1 = degraded_minor, 2 = degraded_major, 3 = emergency, 4 = offline",
    },

    // ── Row 5: Active Degradation ─────────────────────────────────────
    {
      title: "Active Fallbacks",
      type: "stat",
      gridPos: { x: 0, y: 21, w: 8, h: 4 },
      queries: [
        {
          expr: "sum(musestream_tts_fallback_total) by (from, to)",
          legendFormat: "{{from}} → {{to}}",
        },
      ],
      description: "Count of TTS fallback activations. Non-zero = degraded mode active.",
    },

    {
      title: "DB Read Replica Usage",
      type: "timeseries",
      gridPos: { x: 8, y: 21, w: 8, h: 4 },
      queries: [
        {
          expr: "rate(musestream_db_replica_reads_total[5m])",
          legendFormat: "Replica reads/s",
        },
      ],
      description: "Read replica usage rate. Spikes indicate primary DB issues.",
    },

    {
      title: "Cache Bypass Rate",
      type: "timeseries",
      gridPos: { x: 16, y: 21, w: 8, h: 4 },
      queries: [
        {
          expr: "rate(musestream_cache_bypass_total[5m])",
          legendFormat: "Cache bypasses/s",
        },
      ],
      description: "Rate of requests bypassing cache. Spikes indicate Redis issues.",
    },

    // ── Row 6: Database Health ────────────────────────────────────────
    {
      title: "DB Connection Pool",
      type: "timeseries",
      gridPos: { x: 0, y: 25, w: 12, h: 5 },
      queries: [
        {
          expr: 'musestream_db_pool_size{state="active"}',
          legendFormat: "Active",
        },
        {
          expr: 'musestream_db_pool_size{state="idle"}',
          legendFormat: "Idle",
        },
        {
          expr: 'musestream_db_pool_size{state="waiting"}',
          legendFormat: "Waiting",
        },
      ],
      thresholds: [
        { value: 20, color: "yellow" },
        { value: 25, color: "red" },
      ],
      description: "Database connection pool utilization. Waiting > 0 = pool exhausted.",
    },

    {
      title: "DB Query Latency (P95)",
      type: "timeseries",
      gridPos: { x: 12, y: 25, w: 12, h: 5 },
      queries: [
        {
          expr: "histogram_quantile(0.95, sum(rate(musestream_db_query_duration_ms_bucket[5m])) by (le, operation))",
          legendFormat: "{{operation}} P95",
        },
      ],
      thresholds: [
        { value: 100, color: "yellow" },
        { value: 500, color: "red" },
      ],
      description: "Database query latency by operation. >100ms = investigate. >500ms = critical.",
    },
  ],
};

// =============================================================================
// BUSINESS DASHBOARD
// =============================================================================

export const BUSINESS_RELIABILITY_DASHBOARD: {
  title: string;
  description: string;
  uid: string;
  tags: string[];
  refreshInterval: string;
  panels: DashboardPanel[];
} = {
  title: "MuseStream Reliability — Business",
  description: "User-facing reliability, revenue impact, tour delivery success, and operational costs",
  uid: "reliability-biz",
  tags: ["reliability", "business", "executive"],
  refreshInterval: "1m",
  panels: [
    // ── Row 1: User-Facing KPIs ─────────────────────────────────────
    {
      title: "Tour Delivery Success Rate",
      type: "stat",
      gridPos: { x: 0, y: 0, w: 6, h: 4 },
      queries: [
        {
          expr: 'sum(musestream_tour_generations_total{success="true"}) / sum(musestream_tour_generations_total) * 100',
          legendFormat: "Tour Success %",
          instant: true,
        },
      ],
      thresholds: [
        { value: 99, color: "red" },
        { value: 99.5, color: "yellow" },
        { value: 99.9, color: "green" },
      ],
      description: "Percentage of tour requests that successfully deliver content",
    },

    {
      title: "Audio Availability",
      type: "stat",
      gridPos: { x: 6, y: 0, w: 6, h: 4 },
      queries: [
        {
          expr: 'sum(musestream_http_requests_total{route="/api/voice/tts",status=~"2.."}) / sum(musestream_http_requests_total{route="/api/voice/tts"}) * 100',
          legendFormat: "Audio Available %",
          instant: true,
        },
      ],
      thresholds: [
        { value: 99, color: "red" },
        { value: 99.9, color: "yellow" },
        { value: 99.99, color: "green" },
      ],
      description: "Percentage of audio narration requests that succeed",
    },

    {
      title: "Active Tours Right Now",
      type: "stat",
      gridPos: { x: 12, y: 0, w: 6, h: 4 },
      queries: [
        {
          expr: "musestream_active_tours",
          legendFormat: "Active Tours",
          instant: true,
        },
      ],
      description: "Number of tours currently in progress across all museums",
    },

    {
      title: "Tours Completed Today",
      type: "stat",
      gridPos: { x: 18, y: 0, w: 6, h: 4 },
      queries: [
        {
          expr: "increase(musestream_tour_completions_total[24h])",
          legendFormat: "Completed",
          instant: true,
        },
      ],
      description: "Tours completed in the last 24 hours",
    },

    // ── Row 2: Revenue & Cost Impact ────────────────────────────────
    {
      title: "Revenue (24h)",
      type: "stat",
      gridPos: { x: 0, y: 4, w: 6, h: 4 },
      queries: [
        {
          expr: "increase(musestream_revenue_cents_total[24h]) / 100",
          legendFormat: "Revenue $",
          instant: true,
        },
      ],
      description: "Revenue generated in the last 24 hours",
    },

    {
      title: "TTS Cost (24h)",
      type: "stat",
      gridPos: { x: 6, y: 4, w: 6, h: 4 },
      queries: [
        {
          expr: "increase(musestream_tts_cost_cents_total[24h]) / 100",
          legendFormat: "TTS Cost $",
          instant: true,
        },
      ],
      description: "TTS provider costs in the last 24 hours",
    },

    {
      title: "Revenue per Incident Hour Lost",
      type: "stat",
      gridPos: { x: 12, y: 4, w: 6, h: 4 },
      queries: [
        {
          expr: "(increase(musestream_revenue_cents_total[24h]) / 100) / 24",
          legendFormat: "$/hour at risk",
          instant: true,
        },
      ],
      description: "Estimated revenue per hour of downtime",
    },

    {
      title: "TTS Cache Savings",
      type: "stat",
      gridPos: { x: 18, y: 4, w: 6, h: 4 },
      queries: [
        {
          expr: 'sum(musestream_tts_cache_hits_total{cache_layer!="miss"}) / sum(musestream_tts_cache_hits_total) * 100',
          legendFormat: "Cache Hit %",
          instant: true,
        },
      ],
      thresholds: [
        { value: 80, color: "red" },
        { value: 90, color: "yellow" },
        { value: 95, color: "green" },
      ],
      description: "TTS cache hit rate — higher = lower cost per tour",
    },

    // ── Row 3: User Experience Trends ────────────────────────────────
    {
      title: "Tour Completion Rate Trend",
      type: "timeseries",
      gridPos: { x: 0, y: 8, w: 12, h: 6 },
      queries: [
        {
          expr: "sum(rate(musestream_tour_completions_total[1h])) / (sum(rate(musestream_tour_completions_total[1h])) + sum(rate(musestream_tour_abandonments_total[1h]))) * 100",
          legendFormat: "Completion Rate %",
        },
      ],
      thresholds: [
        { value: 60, color: "red" },
        { value: 75, color: "yellow" },
        { value: 85, color: "green" },
      ],
      description: "Tour completion vs abandonment rate over time",
    },

    {
      title: "NPS Score Trend",
      type: "timeseries",
      gridPos: { x: 12, y: 8, w: 12, h: 6 },
      queries: [
        {
          expr: "increase(musestream_nps_score_sum[1h]) / increase(musestream_nps_responses_total[1h])",
          legendFormat: "Avg NPS",
        },
      ],
      thresholds: [
        { value: 0, color: "red" },
        { value: 30, color: "yellow" },
        { value: 50, color: "green" },
      ],
      description: "Rolling NPS score — proxy for user-perceived quality",
    },

    // ── Row 4: Incident Impact ──────────────────────────────────────
    {
      title: "Error Rate Impact on Tours",
      type: "timeseries",
      gridPos: { x: 0, y: 14, w: 12, h: 6 },
      queries: [
        {
          expr: 'sum(rate(musestream_http_requests_total{status=~"5.."}[5m])) / sum(rate(musestream_http_requests_total[5m])) * 100',
          legendFormat: "Error Rate %",
        },
        {
          expr: "rate(musestream_tour_abandonments_total[5m]) * 60",
          legendFormat: "Abandonments/min",
        },
      ],
      description: "Correlation between API errors and tour abandonments",
    },

    {
      title: "Degradation Mode Active",
      type: "stat",
      gridPos: { x: 12, y: 14, w: 6, h: 6 },
      queries: [
        {
          expr: "count(musestream_dependency_health > 0) or vector(0)",
          legendFormat: "Degraded Services",
          instant: true,
        },
      ],
      thresholds: [
        { value: 0, color: "green" },
        { value: 1, color: "yellow" },
        { value: 3, color: "red" },
      ],
      description: "Number of services currently in degraded mode",
    },

    {
      title: "Minutes Since Last Incident",
      type: "stat",
      gridPos: { x: 18, y: 14, w: 6, h: 6 },
      queries: [
        {
          expr: '(time() - max(musestream_last_incident_timestamp)) / 60 or vector(99999)',
          legendFormat: "Minutes",
          instant: true,
        },
      ],
      description: "Time since last P1/P2 incident",
    },
  ],
};

// =============================================================================
// ALERTING RULES (Prometheus / Grafana format)
// =============================================================================

export interface AlertRule {
  name: string;
  expr: string;
  forDuration: string;
  severity: string;
  summary: string;
  runbookUrl: string;
  dashboardUrl: string;
}

export const ALERTING_RULES: AlertRule[] = [
  {
    name: "TourGenBurnRateCritical",
    expr: '(1 - (sum(rate(musestream_tour_generations_total{success="true"}[1h])) / sum(rate(musestream_tour_generations_total[1h])))) / 0.005 > 14.4',
    forDuration: "5m",
    severity: "critical",
    summary: "Tour generation error budget burning at 14.4x rate — will exhaust in 2 hours",
    runbookUrl: "/runbooks/RB-001",
    dashboardUrl: "/grafana/d/reliability-eng?panelId=slo-tour-gen",
  },
  {
    name: "TTSBurnRateCritical",
    expr: '(sum(rate(musestream_http_requests_total{route="/api/voice/tts",status=~"5.."}[1h])) / sum(rate(musestream_http_requests_total{route="/api/voice/tts"}[1h]))) / 0.001 > 14.4',
    forDuration: "5m",
    severity: "critical",
    summary: "TTS error budget burning at 14.4x rate — will exhaust in 2 hours",
    runbookUrl: "/runbooks/RB-003",
    dashboardUrl: "/grafana/d/reliability-eng?panelId=slo-tts-success",
  },
  {
    name: "APIAvailabilityCritical",
    expr: '(sum(rate(musestream_http_requests_total{status=~"5.."}[1h])) / sum(rate(musestream_http_requests_total[1h]))) / 0.001 > 14.4',
    forDuration: "5m",
    severity: "critical",
    summary: "API availability error budget burning at 14.4x rate",
    runbookUrl: "/runbooks/RB-008",
    dashboardUrl: "/grafana/d/reliability-eng?panelId=slo-api-avail",
  },
  {
    name: "SessionRestoreBurnRateCritical",
    expr: '(sum(rate(musestream_http_requests_total{route="/api/session/restore",status=~"5.."}[1h])) / sum(rate(musestream_http_requests_total{route="/api/session/restore"}[1h]))) / 0.001 > 14.4',
    forDuration: "5m",
    severity: "critical",
    summary: "Session restore error budget burning critically",
    runbookUrl: "/runbooks/RB-005",
    dashboardUrl: "/grafana/d/reliability-eng?panelId=slo-session-restore",
  },
  {
    name: "BillingWebhookCritical",
    expr: '(sum(rate(musestream_http_requests_total{route="/api/webhooks/stripe",status="500"}[1h])) / sum(rate(musestream_http_requests_total{route="/api/webhooks/stripe"}[1h]))) / 0.001 > 14.4',
    forDuration: "2m",
    severity: "critical",
    summary: "Billing webhook processing failing at critical rate",
    runbookUrl: "/runbooks/RB-007",
    dashboardUrl: "/grafana/d/reliability-eng?panelId=slo-billing-webhook",
  },
  {
    name: "DBConnectionPoolExhaustion",
    expr: 'musestream_db_pool_size{state="waiting"} > 0',
    forDuration: "2m",
    severity: "critical",
    summary: "Database connection pool has waiting queries — pool exhausted",
    runbookUrl: "/runbooks/RB-010",
    dashboardUrl: "/grafana/d/reliability-eng?panelId=db-pool",
  },
  {
    name: "CircuitBreakerOpen",
    expr: "musestream_circuit_breaker_state == 2",
    forDuration: "1m",
    severity: "warning",
    summary: "Circuit breaker is OPEN for a dependency — degradation active",
    runbookUrl: "/runbooks/RB-008",
    dashboardUrl: "/grafana/d/reliability-eng?panelId=circuit-breakers",
  },
  {
    name: "HighTTSCostRate",
    expr: "rate(musestream_tts_cost_cents_total[1h]) > 50",
    forDuration: "15m",
    severity: "warning",
    summary: "TTS costs are unusually high — possible abuse or misconfiguration",
    runbookUrl: "/runbooks/RB-003",
    dashboardUrl: "/grafana/d/reliability-biz?panelId=tts-cost",
  },
  {
    name: "TourAbandonmentSpike",
    expr: "rate(musestream_tour_abandonments_total[15m]) / (rate(musestream_tour_completions_total[15m]) + rate(musestream_tour_abandonments_total[15m])) > 0.4",
    forDuration: "10m",
    severity: "warning",
    summary: "Tour abandonment rate > 40% — possible UX or reliability issue",
    runbookUrl: "/runbooks/RB-001",
    dashboardUrl: "/grafana/d/reliability-biz?panelId=completion-rate",
  },
];

// =============================================================================
// HELPERS
// =============================================================================

/** Get all alert rules by severity */
export function getAlertsBySeverity(severity: string): AlertRule[] {
  return ALERTING_RULES.filter((a) => a.severity === severity);
}

/** Get alert rule by name */
export function getAlertRule(name: string): AlertRule | undefined {
  return ALERTING_RULES.find((a) => a.name === name);
}

/** Export all dashboards for Grafana provisioning */
export function exportDashboardsJSON(): string {
  return JSON.stringify(
    {
      engineering: ENGINEERING_RELIABILITY_DASHBOARD,
      business: BUSINESS_RELIABILITY_DASHBOARD,
    },
    null,
    2,
  );
}

/** Export alerting rules in Prometheus format */
export function exportAlertRulesYAML(): string {
  const lines: string[] = [];
  lines.push("groups:");
  lines.push("  - name: musestream-reliability");
  lines.push("    rules:");

  for (const rule of ALERTING_RULES) {
    lines.push(`      - alert: ${rule.name}`);
    lines.push(`        expr: ${rule.expr}`);
    lines.push(`        for: ${rule.forDuration}`);
    lines.push("        labels:");
    lines.push(`          severity: ${rule.severity}`);
    lines.push("        annotations:");
    lines.push(`          summary: "${rule.summary}"`);
    lines.push(`          runbook_url: "${rule.runbookUrl}"`);
    lines.push(`          dashboard_url: "${rule.dashboardUrl}"`);
  }

  return lines.join("\n");
}

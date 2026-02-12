/**
 * =============================================================================
 * METRIC ALERTING — Anomaly detection and alerting for key metrics
 * =============================================================================
 *
 * Alerts are the last line of defense between data problems and bad decisions.
 * This module defines:
 *
 *   1. ALERT RULES      — Conditions that trigger alerts
 *   2. ANOMALY DETECTION — Statistical methods for detecting abnormal metric behavior
 *   3. ROUTING           — Where alerts go and who responds
 *   4. ESCALATION        — Time-based escalation policies
 *   5. SUPPRESSION       — Noise reduction and deduplication
 *
 * ALERT PHILOSOPHY:
 *   - Every alert must be ACTIONABLE (if you can't act on it, don't alert)
 *   - Use anomaly detection over static thresholds when possible
 *   - Alert on SYMPTOMS, not causes (users feel symptoms)
 *   - Include context: what happened, what's the impact, and the runbook link
 *   - Page only for revenue impact or data integrity threats
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type AlertSeverity = "P1_page" | "P2_urgent" | "P3_warning" | "P4_info";
export type AlertChannel = "pagerduty" | "slack_data" | "slack_product" | "slack_growth" | "slack_engineering" | "email_digest";
export type DetectionMethod = "static_threshold" | "moving_average" | "z_score" | "percentage_change" | "missing_data";
export type EscalationPolicy = "immediate" | "after_15m" | "after_1h" | "daily_digest";

export interface AlertRule {
  id: string;
  name: string;
  description: string;
  /** KPI ID this alert monitors */
  kpiId: string;
  /** How the anomaly is detected */
  detection: DetectionConfig;
  /** Where to send the alert */
  routing: AlertRouting;
  /** How often to check */
  checkIntervalMinutes: number;
  /** Minimum duration of anomaly before alerting (reduces flapping) */
  sustainedMinutes: number;
  /** Auto-resolve if metric recovers? */
  autoResolve: boolean;
  /** Information included in the alert */
  context: AlertContext;
  /** Is this alert active? */
  enabled: boolean;
}

export interface DetectionConfig {
  method: DetectionMethod;
  /** For static_threshold: the threshold value */
  threshold?: number;
  /** For static_threshold: direction */
  direction?: "above" | "below";
  /** For moving_average: window size in hours */
  windowHours?: number;
  /** For z_score: number of standard deviations */
  zScoreThreshold?: number;
  /** For percentage_change: change percentage */
  changePercent?: number;
  /** For percentage_change: comparison period */
  comparisonPeriod?: "hour_over_hour" | "day_over_day" | "week_over_week";
  /** For missing_data: expected interval */
  expectedIntervalMinutes?: number;
}

export interface AlertRouting {
  severity: AlertSeverity;
  channels: AlertChannel[];
  /** Team that owns the alert */
  ownerTeam: string;
  /** Escalation policy */
  escalation: EscalationPolicy;
  /** Who gets paged (for P1) */
  oncallRotation?: string;
}

export interface AlertContext {
  /** What to include in the alert message */
  includeCurrentValue: boolean;
  includeHistoricalComparison: boolean;
  includeAffectedDimensions: boolean;
  /** Related dashboard to link */
  dashboardLink: string;
  /** Runbook for response */
  runbookLink: string;
  /** Suggested first action */
  suggestedAction: string;
}

export interface AlertSuppressionRule {
  id: string;
  description: string;
  /** Suppress alerts matching this pattern */
  alertPattern: string;
  /** Suppression condition */
  condition: string;
  /** How long to suppress */
  suppressionMinutes: number;
}

export interface AlertEscalation {
  id: string;
  name: string;
  levels: EscalationLevel[];
}

export interface EscalationLevel {
  level: number;
  delayMinutes: number;
  channels: AlertChannel[];
  description: string;
}

// =============================================================================
// ALERT RULES
// =============================================================================

export const ALERT_RULES: AlertRule[] = [
  // ══════════════════════════════════════════════════════════════
  // PRODUCT ALERTS
  // ══════════════════════════════════════════════════════════════
  {
    id: "alert_tour_start_drop",
    name: "Tour Start Rate Anomaly",
    description: "Tour start rate dropped significantly compared to same hour last week",
    kpiId: "l1_tour_start_rate",
    detection: {
      method: "percentage_change",
      changePercent: -30,
      comparisonPeriod: "week_over_week",
    },
    routing: {
      severity: "P2_urgent",
      channels: ["slack_product", "slack_engineering"],
      ownerTeam: "product",
      escalation: "after_15m",
    },
    checkIntervalMinutes: 15,
    sustainedMinutes: 30,
    autoResolve: true,
    context: {
      includeCurrentValue: true,
      includeHistoricalComparison: true,
      includeAffectedDimensions: true,
      dashboardLink: "/dashboards/product-funnel",
      runbookLink: "runbooks/alerts/tour-start-drop.md",
      suggestedAction: "Check if tour generation API is healthy, check for deployment issues",
    },
    enabled: true,
  },

  {
    id: "alert_completion_rate_drop",
    name: "Completion Rate Below Threshold",
    description: "Tour completion rate fell below 50% (critical product health signal)",
    kpiId: "l1_completion_rate",
    detection: {
      method: "static_threshold",
      threshold: 50,
      direction: "below",
    },
    routing: {
      severity: "P2_urgent",
      channels: ["slack_product"],
      ownerTeam: "product",
      escalation: "after_15m",
    },
    checkIntervalMinutes: 30,
    sustainedMinutes: 60,
    autoResolve: true,
    context: {
      includeCurrentValue: true,
      includeHistoricalComparison: true,
      includeAffectedDimensions: true,
      dashboardLink: "/dashboards/product-funnel",
      runbookLink: "runbooks/alerts/completion-rate-drop.md",
      suggestedAction: "Check audio playback errors, TTS availability, and content quality",
    },
    enabled: true,
  },

  {
    id: "alert_dau_anomaly",
    name: "DAU Z-Score Anomaly",
    description: "DAU is more than 2.5 standard deviations from 14-day moving average",
    kpiId: "l1_dau",
    detection: {
      method: "z_score",
      windowHours: 336, // 14 days
      zScoreThreshold: 2.5,
    },
    routing: {
      severity: "P3_warning",
      channels: ["slack_product"],
      ownerTeam: "product",
      escalation: "after_1h",
    },
    checkIntervalMinutes: 60,
    sustainedMinutes: 120,
    autoResolve: true,
    context: {
      includeCurrentValue: true,
      includeHistoricalComparison: true,
      includeAffectedDimensions: false,
      dashboardLink: "/dashboards/executive-pack",
      runbookLink: "runbooks/alerts/dau-anomaly.md",
      suggestedAction: "Check marketing campaigns, PR events, or system outages that might explain the change",
    },
    enabled: true,
  },

  // ══════════════════════════════════════════════════════════════
  // REVENUE ALERTS
  // ══════════════════════════════════════════════════════════════
  {
    id: "alert_revenue_drop",
    name: "Revenue Drop",
    description: "Hourly revenue is more than 50% below same hour yesterday",
    kpiId: "l1_mrr",
    detection: {
      method: "percentage_change",
      changePercent: -50,
      comparisonPeriod: "day_over_day",
    },
    routing: {
      severity: "P1_page",
      channels: ["pagerduty", "slack_growth", "slack_engineering"],
      ownerTeam: "growth",
      escalation: "immediate",
      oncallRotation: "growth-oncall",
    },
    checkIntervalMinutes: 15,
    sustainedMinutes: 30,
    autoResolve: false,
    context: {
      includeCurrentValue: true,
      includeHistoricalComparison: true,
      includeAffectedDimensions: true,
      dashboardLink: "/dashboards/monetization",
      runbookLink: "runbooks/alerts/revenue-drop.md",
      suggestedAction: "Check Stripe status, checkout flow, paywall rendering. Verify no pricing config changes.",
    },
    enabled: true,
  },

  {
    id: "alert_churn_spike",
    name: "Churn Rate Spike",
    description: "Monthly churn rate exceeds 12% (critical threshold)",
    kpiId: "l2_churn_rate",
    detection: {
      method: "static_threshold",
      threshold: 12,
      direction: "above",
    },
    routing: {
      severity: "P2_urgent",
      channels: ["slack_growth", "slack_product"],
      ownerTeam: "growth",
      escalation: "after_15m",
    },
    checkIntervalMinutes: 60,
    sustainedMinutes: 0,
    autoResolve: false,
    context: {
      includeCurrentValue: true,
      includeHistoricalComparison: true,
      includeAffectedDimensions: true,
      dashboardLink: "/dashboards/monetization",
      runbookLink: "runbooks/alerts/churn-spike.md",
      suggestedAction: "Analyze cancellation reasons, check recent product changes, review subscription billing issues",
    },
    enabled: true,
  },

  // ══════════════════════════════════════════════════════════════
  // RELIABILITY ALERTS
  // ══════════════════════════════════════════════════════════════
  {
    id: "alert_error_rate_spike",
    name: "Error Rate Spike",
    description: "API error rate exceeds 1% (SLO breach imminent)",
    kpiId: "l2_error_rate",
    detection: {
      method: "static_threshold",
      threshold: 1.0,
      direction: "above",
    },
    routing: {
      severity: "P1_page",
      channels: ["pagerduty", "slack_engineering"],
      ownerTeam: "engineering",
      escalation: "immediate",
      oncallRotation: "sre-oncall",
    },
    checkIntervalMinutes: 5,
    sustainedMinutes: 10,
    autoResolve: true,
    context: {
      includeCurrentValue: true,
      includeHistoricalComparison: true,
      includeAffectedDimensions: true,
      dashboardLink: "/dashboards/reliability",
      runbookLink: "runbooks/alerts/error-rate-spike.md",
      suggestedAction: "Check recent deployments, dependency health, circuit breaker states",
    },
    enabled: true,
  },

  {
    id: "alert_p95_latency",
    name: "P95 Latency Breach",
    description: "P95 API latency exceeds 3 seconds",
    kpiId: "l2_p95_latency",
    detection: {
      method: "static_threshold",
      threshold: 3000,
      direction: "above",
    },
    routing: {
      severity: "P2_urgent",
      channels: ["slack_engineering"],
      ownerTeam: "engineering",
      escalation: "after_15m",
    },
    checkIntervalMinutes: 5,
    sustainedMinutes: 15,
    autoResolve: true,
    context: {
      includeCurrentValue: true,
      includeHistoricalComparison: true,
      includeAffectedDimensions: true,
      dashboardLink: "/dashboards/reliability",
      runbookLink: "runbooks/alerts/latency-breach.md",
      suggestedAction: "Check DB connection pool, TTS provider latency, cache hit rates",
    },
    enabled: true,
  },

  // ══════════════════════════════════════════════════════════════
  // DATA QUALITY ALERTS
  // ══════════════════════════════════════════════════════════════
  {
    id: "alert_event_volume_drop",
    name: "Event Volume Anomaly",
    description: "Total event volume dropped more than 40% compared to 7-day hourly average",
    kpiId: "l1_dau",
    detection: {
      method: "moving_average",
      windowHours: 168, // 7 days
      zScoreThreshold: 2.0,
    },
    routing: {
      severity: "P1_page",
      channels: ["pagerduty", "slack_data"],
      ownerTeam: "platform",
      escalation: "immediate",
      oncallRotation: "data-oncall",
    },
    checkIntervalMinutes: 15,
    sustainedMinutes: 15,
    autoResolve: true,
    context: {
      includeCurrentValue: true,
      includeHistoricalComparison: true,
      includeAffectedDimensions: false,
      dashboardLink: "/dashboards/data-quality",
      runbookLink: "runbooks/alerts/event-volume-drop.md",
      suggestedAction: "Check pipeline health (Kafka lag, collector endpoint), verify no SDK deployment broke tracking",
    },
    enabled: true,
  },

  {
    id: "alert_warehouse_stale",
    name: "Warehouse Data Stale",
    description: "No new data in warehouse events table for more than 30 minutes",
    kpiId: "l1_uptime",
    detection: {
      method: "missing_data",
      expectedIntervalMinutes: 15,
    },
    routing: {
      severity: "P2_urgent",
      channels: ["slack_data", "slack_engineering"],
      ownerTeam: "platform",
      escalation: "after_15m",
    },
    checkIntervalMinutes: 10,
    sustainedMinutes: 30,
    autoResolve: true,
    context: {
      includeCurrentValue: false,
      includeHistoricalComparison: false,
      includeAffectedDimensions: false,
      dashboardLink: "/dashboards/data-quality",
      runbookLink: "runbooks/alerts/warehouse-stale.md",
      suggestedAction: "Check warehouse load jobs, S3 bucket permissions, BigQuery quota",
    },
    enabled: true,
  },

  // ══════════════════════════════════════════════════════════════
  // PARTNER ALERTS
  // ══════════════════════════════════════════════════════════════
  {
    id: "alert_partner_zero_tours",
    name: "Partner Zero Tours",
    description: "A partner museum had zero tours for 24 hours (was previously active)",
    kpiId: "l2_partner_tour_volume",
    detection: {
      method: "static_threshold",
      threshold: 0,
      direction: "below",
    },
    routing: {
      severity: "P3_warning",
      channels: ["slack_product"],
      ownerTeam: "partnerships",
      escalation: "after_1h",
    },
    checkIntervalMinutes: 60,
    sustainedMinutes: 1440, // 24 hours
    autoResolve: true,
    context: {
      includeCurrentValue: true,
      includeHistoricalComparison: true,
      includeAffectedDimensions: true,
      dashboardLink: "/dashboards/partner-outcomes",
      runbookLink: "runbooks/alerts/partner-zero-tours.md",
      suggestedAction: "Check if museum is open, verify partner content is published, check for museum-specific errors",
    },
    enabled: true,
  },
];

// =============================================================================
// SUPPRESSION RULES
// =============================================================================

export const SUPPRESSION_RULES: AlertSuppressionRule[] = [
  {
    id: "suppress_maintenance",
    description: "Suppress all non-P1 alerts during scheduled maintenance windows",
    alertPattern: "*",
    condition: "severity != 'P1_page' AND is_maintenance_window()",
    suppressionMinutes: 120,
  },
  {
    id: "suppress_known_low_traffic",
    description: "Suppress volume-based alerts between 2am-6am local time (natural low traffic)",
    alertPattern: "alert_event_volume_drop",
    condition: "hour_of_day BETWEEN 2 AND 6",
    suppressionMinutes: 240,
  },
  {
    id: "suppress_duplicate_alerts",
    description: "Don't re-alert on the same metric within 30 minutes if already acknowledged",
    alertPattern: "*",
    condition: "same_alert_id_acknowledged_within_30m",
    suppressionMinutes: 30,
  },
];

// =============================================================================
// ESCALATION POLICIES
// =============================================================================

export const ESCALATION_POLICIES: AlertEscalation[] = [
  {
    id: "esc_revenue",
    name: "Revenue Alert Escalation",
    levels: [
      { level: 1, delayMinutes: 0, channels: ["pagerduty", "slack_growth"], description: "Immediate: Growth on-call" },
      { level: 2, delayMinutes: 15, channels: ["slack_engineering"], description: "15 min: Loop in engineering" },
      { level: 3, delayMinutes: 30, channels: ["email_digest"], description: "30 min: Notify VP Engineering + CPO" },
    ],
  },
  {
    id: "esc_reliability",
    name: "Reliability Alert Escalation",
    levels: [
      { level: 1, delayMinutes: 0, channels: ["pagerduty", "slack_engineering"], description: "Immediate: SRE on-call" },
      { level: 2, delayMinutes: 10, channels: ["slack_product"], description: "10 min: Notify product (user impact)" },
      { level: 3, delayMinutes: 30, channels: ["email_digest"], description: "30 min: Notify CTO" },
    ],
  },
  {
    id: "esc_data_quality",
    name: "Data Quality Alert Escalation",
    levels: [
      { level: 1, delayMinutes: 0, channels: ["slack_data"], description: "Immediate: Data team" },
      { level: 2, delayMinutes: 30, channels: ["slack_engineering"], description: "30 min: Platform engineering" },
      { level: 3, delayMinutes: 60, channels: ["pagerduty"], description: "60 min: Page if data still missing" },
    ],
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get an alert rule by ID */
export function getAlertRule(id: string): AlertRule | undefined {
  return ALERT_RULES.find((r) => r.id === id);
}

/** Get all enabled alerts */
export function getEnabledAlerts(): AlertRule[] {
  return ALERT_RULES.filter((r) => r.enabled);
}

/** Get alerts by severity */
export function getAlertsBySeverity(severity: AlertSeverity): AlertRule[] {
  return ALERT_RULES.filter((r) => r.routing.severity === severity);
}

/** Get alerts for a specific KPI */
export function getAlertsForKPI(kpiId: string): AlertRule[] {
  return ALERT_RULES.filter((r) => r.kpiId === kpiId);
}

/** Check if a value triggers an alert (static threshold method) */
export function evaluateStaticThreshold(rule: AlertRule, value: number): boolean {
  if (rule.detection.method !== "static_threshold") return false;
  if (rule.detection.threshold === undefined || !rule.detection.direction) return false;

  if (rule.detection.direction === "above") return value > rule.detection.threshold;
  return value < rule.detection.threshold;
}

/** Check if a value triggers a z-score anomaly */
export function evaluateZScore(value: number, mean: number, stddev: number, threshold: number): boolean {
  if (stddev === 0) return false;
  const zScore = Math.abs((value - mean) / stddev);
  return zScore > threshold;
}

/** Check if a percentage change triggers an alert */
export function evaluatePercentageChange(current: number, previous: number, thresholdPct: number): boolean {
  if (previous === 0) return current !== 0;
  const changePct = ((current - previous) / previous) * 100;
  return changePct <= thresholdPct; // thresholdPct is negative for drops
}

/** Check suppression rules */
export function isSuppressed(alertId: string, suppressionRules: AlertSuppressionRule[]): boolean {
  return suppressionRules.some((rule) => {
    if (rule.alertPattern === "*") return true; // simplified; real impl checks condition
    return rule.alertPattern === alertId;
  });
}

/** Get escalation policy by ID */
export function getEscalationPolicy(id: string): AlertEscalation | undefined {
  return ESCALATION_POLICIES.find((p) => p.id === id);
}

/** Determine which escalation level applies based on elapsed minutes */
export function getCurrentEscalationLevel(policy: AlertEscalation, elapsedMinutes: number): EscalationLevel | undefined {
  // Return the highest level whose delay has been exceeded
  const applicable = policy.levels.filter((l) => l.delayMinutes <= elapsedMinutes);
  return applicable.length > 0 ? applicable[applicable.length - 1] : undefined;
}

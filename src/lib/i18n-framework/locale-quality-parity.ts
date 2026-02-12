/**
 * =============================================================================
 * LOCALE QUALITY PARITY — Track quality across locales to prevent degradation
 * =============================================================================
 *
 * The goal: a French visitor at the Louvre should have the SAME quality
 * experience as an English visitor at the Met.
 *
 * We track:
 *   - Tour completion rate (do users finish tours?)
 *   - Satisfaction score (NPS / 5-star rating)
 *   - QA issue rate (bugs, mistranslations, cultural issues)
 *   - Audio quality score (TTS pronunciation, pacing)
 *   - UI completeness (% of strings translated)
 *   - Content coverage (% of museums with localized narration)
 *
 * Parity threshold: no locale should fall below 80% of English baseline.
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type ParityStatus = "at_parity" | "near_parity" | "below_parity" | "critical";

export interface LocaleQualityMetric {
  id: string;
  name: string;
  description: string;
  /** Unit of measurement */
  unit: "percentage" | "score_10" | "score_5" | "count" | "seconds";
  /** English baseline value */
  englishBaseline: number;
  /** Minimum acceptable value (80% of baseline by default) */
  parityThreshold: number;
  /** Critical threshold (below this triggers an alert) */
  criticalThreshold: number;
  /** How often this is measured */
  measurementFrequency: "real_time" | "daily" | "weekly" | "per_release";
  /** Data source */
  dataSource: string;
}

export interface LocaleScorecard {
  locale: string;
  localeName: string;
  /** Measurement period */
  period: string;
  /** Overall parity status */
  overallStatus: ParityStatus;
  /** Individual metric scores */
  metrics: LocaleMetricScore[];
  /** Parity score (0-100, 100 = perfect parity with English) */
  parityScore: number;
  /** Issues found this period */
  issueCount: number;
  /** Trend vs previous period */
  trend: "improving" | "stable" | "declining";
}

export interface LocaleMetricScore {
  metricId: string;
  value: number;
  englishBaseline: number;
  parityPct: number; // value / englishBaseline * 100
  status: ParityStatus;
}

export interface QualityDashboardConfig {
  id: string;
  name: string;
  description: string;
  /** Target audience */
  audience: "i18n_team" | "product" | "executive";
  /** Metrics shown */
  metrics: string[];
  /** Refresh cadence */
  refreshCadence: string;
  /** Alert conditions */
  alerts: DashboardAlert[];
}

export interface DashboardAlert {
  id: string;
  name: string;
  condition: string;
  severity: "critical" | "warning" | "info";
  /** Who gets notified */
  notifyChannel: string;
}

export interface QualityIssue {
  id: string;
  locale: string;
  category: "translation" | "cultural" | "audio" | "ui" | "content" | "technical";
  severity: "critical" | "major" | "minor";
  title: string;
  description: string;
  /** How it was discovered */
  source: "automated_check" | "user_report" | "internal_review" | "analytics";
  /** Current status */
  status: "open" | "in_progress" | "resolved" | "wont_fix";
  /** Time to resolution (hours) */
  resolutionTimeHours?: number;
}

// =============================================================================
// QUALITY METRICS
// =============================================================================

export const QUALITY_METRICS: LocaleQualityMetric[] = [
  {
    id: "tour_completion_rate",
    name: "Tour Completion Rate",
    description: "Percentage of started tours that are completed (all stops visited)",
    unit: "percentage",
    englishBaseline: 72,
    parityThreshold: 58, // 80% of 72
    criticalThreshold: 45,
    measurementFrequency: "daily",
    dataSource: "Analytics: tour.completed / tour.started",
  },
  {
    id: "user_satisfaction",
    name: "User Satisfaction (Post-Tour Rating)",
    description: "Average 5-star rating after tour completion",
    unit: "score_5",
    englishBaseline: 4.3,
    parityThreshold: 3.5,
    criticalThreshold: 3.0,
    measurementFrequency: "daily",
    dataSource: "In-app rating prompt after tour completion",
  },
  {
    id: "qa_issue_rate",
    name: "QA Issue Rate",
    description: "Number of quality issues per 1000 tours in this locale",
    unit: "count",
    englishBaseline: 2,
    parityThreshold: 5, // Inverted — higher is worse; threshold is max acceptable
    criticalThreshold: 10,
    measurementFrequency: "weekly",
    dataSource: "User reports + automated QA checks",
  },
  {
    id: "audio_quality_score",
    name: "Audio Quality Score",
    description: "Automated TTS quality score (pronunciation, pacing, naturalness)",
    unit: "score_10",
    englishBaseline: 8.5,
    parityThreshold: 6.8,
    criticalThreshold: 5.5,
    measurementFrequency: "per_release",
    dataSource: "TTS quality gate + manual listening tests",
  },
  {
    id: "ui_translation_coverage",
    name: "UI Translation Coverage",
    description: "Percentage of UI strings translated (not falling back to English)",
    unit: "percentage",
    englishBaseline: 100,
    parityThreshold: 95,
    criticalThreshold: 85,
    measurementFrequency: "per_release",
    dataSource: "String comparison: locale keys vs English keys",
  },
  {
    id: "content_museum_coverage",
    name: "Museum Content Coverage",
    description: "Percentage of partner museums with localized narration content",
    unit: "percentage",
    englishBaseline: 100,
    parityThreshold: 50,
    criticalThreshold: 25,
    measurementFrequency: "weekly",
    dataSource: "Content API: museums with locale-specific narration",
  },
  {
    id: "avg_narration_score",
    name: "Narration Quality Score",
    description: "Average quality rubric score for narration in this locale",
    unit: "score_10",
    englishBaseline: 8.2,
    parityThreshold: 6.6,
    criticalThreshold: 5.5,
    measurementFrequency: "per_release",
    dataSource: "Narration quality eval harness",
  },
  {
    id: "time_to_first_audio",
    name: "Time to First Audio",
    description: "Seconds from tour start to first audio playback",
    unit: "seconds",
    englishBaseline: 3.5,
    parityThreshold: 5.0, // Inverted — higher is worse
    criticalThreshold: 8.0,
    measurementFrequency: "daily",
    dataSource: "Performance monitoring: tour.started → audio.playing",
  },
];

// =============================================================================
// DASHBOARD CONFIGURATIONS
// =============================================================================

export const QUALITY_DASHBOARDS: QualityDashboardConfig[] = [
  {
    id: "i18n_team_dashboard",
    name: "i18n Team — Locale Quality Dashboard",
    description: "Detailed quality metrics per locale for the internationalization team",
    audience: "i18n_team",
    metrics: [
      "tour_completion_rate",
      "user_satisfaction",
      "qa_issue_rate",
      "audio_quality_score",
      "ui_translation_coverage",
      "content_museum_coverage",
      "avg_narration_score",
      "time_to_first_audio",
    ],
    refreshCadence: "Daily",
    alerts: [
      {
        id: "critical_parity_drop",
        name: "Critical Parity Drop",
        condition: "Any locale metric drops below critical threshold",
        severity: "critical",
        notifyChannel: "#i18n-alerts",
      },
      {
        id: "qa_issue_spike",
        name: "QA Issue Spike",
        condition: "QA issue rate > 2x English baseline for any locale",
        severity: "warning",
        notifyChannel: "#i18n-alerts",
      },
      {
        id: "new_locale_regression",
        name: "Newly Launched Locale Regression",
        condition: "Any metric drops > 10% week-over-week for locales launched < 30 days ago",
        severity: "warning",
        notifyChannel: "#i18n-alerts",
      },
    ],
  },
  {
    id: "product_dashboard",
    name: "Product — Global Quality Overview",
    description: "High-level quality view across all locales for product team",
    audience: "product",
    metrics: [
      "tour_completion_rate",
      "user_satisfaction",
      "qa_issue_rate",
      "content_museum_coverage",
    ],
    refreshCadence: "Weekly",
    alerts: [
      {
        id: "locale_below_parity",
        name: "Locale Below Parity",
        condition: "Any locale parity score < 70",
        severity: "warning",
        notifyChannel: "#product-alerts",
      },
    ],
  },
  {
    id: "exec_dashboard",
    name: "Executive — Global Expansion Scorecard",
    description: "High-level i18n health for leadership",
    audience: "executive",
    metrics: [
      "tour_completion_rate",
      "user_satisfaction",
      "content_museum_coverage",
    ],
    refreshCadence: "Monthly",
    alerts: [],
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Compute parity status from a value and its metric definition */
export function computeParityStatus(
  value: number,
  metric: LocaleQualityMetric,
): ParityStatus {
  // For inverted metrics (lower is worse or higher is worse)
  const isInverted = metric.id === "qa_issue_rate" || metric.id === "time_to_first_audio";

  if (isInverted) {
    // Higher value = worse. Thresholds are maximums.
    if (value >= metric.criticalThreshold) return "critical";
    if (value >= metric.parityThreshold) return "below_parity";
    if (value >= metric.englishBaseline * 1.5) return "near_parity";
    return "at_parity";
  } else {
    // Higher value = better. Thresholds are minimums.
    if (value < metric.criticalThreshold) return "critical";
    if (value < metric.parityThreshold) return "below_parity";
    if (value < metric.englishBaseline * 0.95) return "near_parity";
    return "at_parity";
  }
}

/** Compute a single metric score */
export function computeMetricScore(
  metricId: string,
  value: number,
): LocaleMetricScore | undefined {
  const metric = QUALITY_METRICS.find((m) => m.id === metricId);
  if (!metric) return undefined;

  const isInverted = metric.id === "qa_issue_rate" || metric.id === "time_to_first_audio";
  const parityPct = isInverted
    ? Math.round((metric.englishBaseline / Math.max(value, 0.01)) * 100)
    : Math.round((value / metric.englishBaseline) * 100);

  return {
    metricId,
    value,
    englishBaseline: metric.englishBaseline,
    parityPct: Math.min(parityPct, 100),
    status: computeParityStatus(value, metric),
  };
}

/** Build a full locale scorecard */
export function buildLocaleScorecard(
  locale: string,
  localeName: string,
  period: string,
  metricValues: Record<string, number>,
): LocaleScorecard {
  const metrics: LocaleMetricScore[] = [];

  for (const [metricId, value] of Object.entries(metricValues)) {
    const score = computeMetricScore(metricId, value);
    if (score) metrics.push(score);
  }

  const avgParity = metrics.length > 0
    ? Math.round(metrics.reduce((sum, m) => sum + m.parityPct, 0) / metrics.length)
    : 0;

  let overallStatus: ParityStatus = "at_parity";
  if (metrics.some((m) => m.status === "critical")) overallStatus = "critical";
  else if (metrics.some((m) => m.status === "below_parity")) overallStatus = "below_parity";
  else if (metrics.some((m) => m.status === "near_parity")) overallStatus = "near_parity";

  return {
    locale,
    localeName,
    period,
    overallStatus,
    metrics,
    parityScore: avgParity,
    issueCount: 0, // Would be populated from issue tracker
    trend: "stable", // Would be computed from historical data
  };
}

/** Get quality metric definition by ID */
export function getMetric(id: string): LocaleQualityMetric | undefined {
  return QUALITY_METRICS.find((m) => m.id === id);
}

/** Get all metrics measured at a given frequency */
export function getMetricsByFrequency(freq: LocaleQualityMetric["measurementFrequency"]): LocaleQualityMetric[] {
  return QUALITY_METRICS.filter((m) => m.measurementFrequency === freq);
}

/** Get dashboard config for an audience */
export function getDashboard(audience: QualityDashboardConfig["audience"]): QualityDashboardConfig | undefined {
  return QUALITY_DASHBOARDS.find((d) => d.audience === audience);
}

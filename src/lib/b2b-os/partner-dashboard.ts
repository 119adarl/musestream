/**
 * =============================================================================
 * PARTNER DASHBOARD — Success metrics, KPIs, and reporting engine
 * =============================================================================
 *
 * Dashboard surfaces for museum partner teams:
 *
 *   ENGAGEMENT        Tour starts, completion, avg duration, stops visited
 *   SATISFACTION      NPS, star ratings, qualitative feedback themes
 *   REVENUE           Revenue share, subscriptions attributed, ARPU
 *   RETENTION         Repeat visitors, multi-visit patterns
 *   CONTENT           Quality scores, coverage, freshness
 *
 * Reporting cadence:
 *   - Real-time dashboard (engagement, live tour counts)
 *   - Daily digest email (optional)
 *   - Weekly summary (engagement trends, top tours)
 *   - Monthly executive report (revenue, NPS, health)
 *   - Quarterly business review (comprehensive, with recommendations)
 *
 * =============================================================================
 */

import type { PartnerTierId } from "../gtm/partnership-tiers";

// =============================================================================
// KPI DEFINITIONS
// =============================================================================

export type KPICategory =
  | "engagement"
  | "satisfaction"
  | "revenue"
  | "retention"
  | "content_quality";

export type KPIAggregation = "sum" | "avg" | "p50" | "p95" | "rate" | "count";
export type KPITrend = "improving" | "stable" | "declining";

export interface KPIDefinition {
  id: string;
  name: string;
  description: string;
  category: KPICategory;
  unit: string;
  aggregation: KPIAggregation;
  /** Target value for "good" performance */
  targetGood: number;
  /** Threshold below which the KPI is "critical" */
  targetCritical: number;
  /** Available at which tiers (null = all) */
  availableTiers: PartnerTierId[] | null;
  /** How often this KPI is refreshed */
  refreshInterval: "realtime" | "hourly" | "daily" | "weekly";
}

export const KPI_CATALOG: KPIDefinition[] = [
  // ── Engagement ──────────────────────────────────────────────────────
  {
    id: "tour_starts",
    name: "Tour Starts",
    description: "Total number of tours initiated by visitors",
    category: "engagement",
    unit: "tours",
    aggregation: "sum",
    targetGood: 500,
    targetCritical: 50,
    availableTiers: null,
    refreshInterval: "realtime",
  },
  {
    id: "tour_completions",
    name: "Tour Completions",
    description: "Tours where visitor reached ≥80% of stops",
    category: "engagement",
    unit: "tours",
    aggregation: "sum",
    targetGood: 350,
    targetCritical: 25,
    availableTiers: null,
    refreshInterval: "realtime",
  },
  {
    id: "completion_rate",
    name: "Completion Rate",
    description: "Percentage of started tours that are completed",
    category: "engagement",
    unit: "%",
    aggregation: "rate",
    targetGood: 70,
    targetCritical: 30,
    availableTiers: null,
    refreshInterval: "hourly",
  },
  {
    id: "avg_stops_per_tour",
    name: "Avg Stops Per Tour",
    description: "Average number of stops visited per tour session",
    category: "engagement",
    unit: "stops",
    aggregation: "avg",
    targetGood: 8,
    targetCritical: 3,
    availableTiers: null,
    refreshInterval: "hourly",
  },
  {
    id: "avg_tour_duration",
    name: "Avg Tour Duration",
    description: "Average time spent on a tour session",
    category: "engagement",
    unit: "min",
    aggregation: "avg",
    targetGood: 35,
    targetCritical: 5,
    availableTiers: null,
    refreshInterval: "hourly",
  },
  {
    id: "audio_play_rate",
    name: "Audio Play Rate",
    description: "Percentage of stops where audio narration was played",
    category: "engagement",
    unit: "%",
    aggregation: "rate",
    targetGood: 80,
    targetCritical: 30,
    availableTiers: null,
    refreshInterval: "hourly",
  },
  {
    id: "unique_visitors",
    name: "Unique Visitors",
    description: "Distinct visitors who used MuseStream",
    category: "engagement",
    unit: "visitors",
    aggregation: "count",
    targetGood: 400,
    targetCritical: 30,
    availableTiers: null,
    refreshInterval: "daily",
  },
  {
    id: "penetration_rate",
    name: "Penetration Rate",
    description: "% of museum's total visitors using MuseStream",
    category: "engagement",
    unit: "%",
    aggregation: "rate",
    targetGood: 15,
    targetCritical: 2,
    availableTiers: ["growth", "enterprise"],
    refreshInterval: "daily",
  },

  // ── Satisfaction ────────────────────────────────────────────────────
  {
    id: "nps",
    name: "Net Promoter Score",
    description: "NPS from post-tour surveys (-100 to 100)",
    category: "satisfaction",
    unit: "score",
    aggregation: "avg",
    targetGood: 50,
    targetCritical: 0,
    availableTiers: null,
    refreshInterval: "daily",
  },
  {
    id: "star_rating",
    name: "Avg Star Rating",
    description: "Average star rating from tour reviews (1-5)",
    category: "satisfaction",
    unit: "stars",
    aggregation: "avg",
    targetGood: 4.2,
    targetCritical: 3.0,
    availableTiers: null,
    refreshInterval: "daily",
  },
  {
    id: "tour_share_rate",
    name: "Tour Share Rate",
    description: "% of completed tours shared via link/social",
    category: "satisfaction",
    unit: "%",
    aggregation: "rate",
    targetGood: 10,
    targetCritical: 1,
    availableTiers: ["growth", "enterprise"],
    refreshInterval: "daily",
  },

  // ── Revenue ─────────────────────────────────────────────────────────
  {
    id: "revenue_share",
    name: "Revenue Share",
    description: "Revenue earned by museum from MuseStream subscriptions",
    category: "revenue",
    unit: "$",
    aggregation: "sum",
    targetGood: 2000,
    targetCritical: 0,
    availableTiers: ["growth", "enterprise"],
    refreshInterval: "daily",
  },
  {
    id: "subscriptions_attributed",
    name: "Subscriptions Attributed",
    description: "New B2C subscriptions where this museum was the trigger",
    category: "revenue",
    unit: "subs",
    aggregation: "sum",
    targetGood: 50,
    targetCritical: 5,
    availableTiers: ["growth", "enterprise"],
    refreshInterval: "daily",
  },
  {
    id: "arpu",
    name: "Avg Revenue Per User",
    description: "Average revenue per unique visitor using MuseStream",
    category: "revenue",
    unit: "$",
    aggregation: "avg",
    targetGood: 5,
    targetCritical: 0.5,
    availableTiers: ["growth", "enterprise"],
    refreshInterval: "weekly",
  },
  {
    id: "gift_shop_conversion",
    name: "Gift Shop Conversion",
    description: "% of tour completers who visited gift shop (if POS integrated)",
    category: "revenue",
    unit: "%",
    aggregation: "rate",
    targetGood: 25,
    targetCritical: 5,
    availableTiers: ["enterprise"],
    refreshInterval: "daily",
  },

  // ── Retention ───────────────────────────────────────────────────────
  {
    id: "repeat_visit_rate",
    name: "Repeat Visit Rate",
    description: "% of visitors who return within 90 days for another tour",
    category: "retention",
    unit: "%",
    aggregation: "rate",
    targetGood: 15,
    targetCritical: 2,
    availableTiers: ["growth", "enterprise"],
    refreshInterval: "weekly",
  },
  {
    id: "membership_conversion",
    name: "Membership Conversion",
    description: "% of MuseStream users who become museum members",
    category: "retention",
    unit: "%",
    aggregation: "rate",
    targetGood: 5,
    targetCritical: 0.5,
    availableTiers: ["enterprise"],
    refreshInterval: "weekly",
  },

  // ── Content Quality ─────────────────────────────────────────────────
  {
    id: "narration_quality_score",
    name: "Narration Quality Score",
    description: "Composite quality score from automated narration eval",
    category: "content_quality",
    unit: "score",
    aggregation: "avg",
    targetGood: 85,
    targetCritical: 60,
    availableTiers: null,
    refreshInterval: "daily",
  },
  {
    id: "content_coverage",
    name: "Content Coverage",
    description: "% of museum exhibits/artworks with generated narrations",
    category: "content_quality",
    unit: "%",
    aggregation: "rate",
    targetGood: 80,
    targetCritical: 30,
    availableTiers: null,
    refreshInterval: "daily",
  },
  {
    id: "content_freshness",
    name: "Content Freshness",
    description: "Average age of narration content in days",
    category: "content_quality",
    unit: "days",
    aggregation: "avg",
    targetGood: 90,
    targetCritical: 365,
    availableTiers: null,
    refreshInterval: "weekly",
  },
];

// =============================================================================
// TYPES — DASHBOARD DATA
// =============================================================================

export interface KPIValue {
  kpiId: string;
  value: number;
  trend: KPITrend;
  changePercent: number;
  periodStart: string;
  periodEnd: string;
  /** Compared to target */
  status: "exceeding" | "on_target" | "below" | "critical";
}

export interface DashboardSnapshot {
  tenantId: string;
  museumId: string;
  museumName: string;
  tier: PartnerTierId;
  generatedAt: string;
  period: "day" | "week" | "month" | "quarter";
  kpis: KPIValue[];
  /** Top performing tours */
  topTours: TourPerformance[];
  /** Health score composite */
  healthScore: number;
  healthGrade: "A" | "B" | "C" | "D";
  /** Key insights (auto-generated) */
  insights: DashboardInsight[];
  /** Recommended actions */
  recommendations: string[];
}

export interface TourPerformance {
  tourId: string;
  tourName: string;
  starts: number;
  completions: number;
  completionRate: number;
  avgRating: number;
  nps: number;
  qualityScore: number;
}

export interface DashboardInsight {
  type: "positive" | "negative" | "neutral";
  category: KPICategory;
  message: string;
  /** Impact on health score (-10 to +10) */
  impactScore: number;
}

// =============================================================================
// REPORTING ENGINE
// =============================================================================

export type ReportCadence = "daily" | "weekly" | "monthly" | "quarterly";

export interface ReportConfig {
  tenantId: string;
  museumId: string;
  cadence: ReportCadence;
  /** Which KPI categories to include */
  categories: KPICategory[];
  /** Recipients */
  recipients: ReportRecipient[];
  /** Auto-send enabled */
  enabled: boolean;
  /** Include comparison to previous period */
  includePeriodComparison: boolean;
  /** Include peer benchmarks (anonymized) */
  includeBenchmarks: boolean;
}

export interface ReportRecipient {
  email: string;
  name: string;
  role: string;
}

// =============================================================================
// DASHBOARD FUNCTIONS
// =============================================================================

/** Evaluate KPI status against targets */
export function evaluateKPI(definition: KPIDefinition, value: number): KPIValue["status"] {
  // For metrics where lower is better (e.g., content freshness)
  const lowerIsBetter = definition.id === "content_freshness";

  if (lowerIsBetter) {
    if (value <= definition.targetGood) return "exceeding";
    if (value <= definition.targetGood * 1.5) return "on_target";
    if (value < definition.targetCritical) return "below";
    return "critical";
  }

  if (value >= definition.targetGood * 1.2) return "exceeding";
  if (value >= definition.targetGood) return "on_target";
  if (value >= definition.targetCritical) return "below";
  return "critical";
}

/** Compute trend from two consecutive period values */
export function computeTrend(current: number, previous: number): { trend: KPITrend; changePercent: number } {
  if (previous === 0) return { trend: current > 0 ? "improving" : "stable", changePercent: 0 };
  const changePercent = ((current - previous) / previous) * 100;
  const trend: KPITrend = changePercent > 5 ? "improving" : changePercent < -5 ? "declining" : "stable";
  return { trend, changePercent: Math.round(changePercent * 10) / 10 };
}

/** Compute health score from KPI values (0-100) */
export function computeHealthScore(kpis: KPIValue[]): { score: number; grade: "A" | "B" | "C" | "D" } {
  if (kpis.length === 0) return { score: 50, grade: "C" };

  const weights: Record<KPICategory, number> = {
    engagement: 0.30,
    satisfaction: 0.25,
    revenue: 0.20,
    retention: 0.15,
    content_quality: 0.10,
  };

  const categoryScores: Record<KPICategory, { total: number; count: number }> = {
    engagement: { total: 0, count: 0 },
    satisfaction: { total: 0, count: 0 },
    revenue: { total: 0, count: 0 },
    retention: { total: 0, count: 0 },
    content_quality: { total: 0, count: 0 },
  };

  for (const kpi of kpis) {
    const def = KPI_CATALOG.find((k) => k.id === kpi.kpiId);
    if (!def) continue;

    const statusScore = { exceeding: 100, on_target: 80, below: 50, critical: 20 }[kpi.status];
    categoryScores[def.category].total += statusScore;
    categoryScores[def.category].count++;
  }

  let weightedTotal = 0;
  let totalWeight = 0;

  for (const [cat, data] of Object.entries(categoryScores) as [KPICategory, { total: number; count: number }][]) {
    if (data.count > 0) {
      weightedTotal += (data.total / data.count) * weights[cat];
      totalWeight += weights[cat];
    }
  }

  const score = totalWeight > 0 ? Math.round(weightedTotal / totalWeight) : 50;
  const grade: "A" | "B" | "C" | "D" =
    score >= 90 ? "A" : score >= 70 ? "B" : score >= 50 ? "C" : "D";

  return { score, grade };
}

/** Generate insights from KPI values */
export function generateInsights(kpis: KPIValue[]): DashboardInsight[] {
  const insights: DashboardInsight[] = [];

  for (const kpi of kpis) {
    const def = KPI_CATALOG.find((k) => k.id === kpi.kpiId);
    if (!def) continue;

    if (kpi.status === "critical") {
      insights.push({
        type: "negative",
        category: def.category,
        message: `${def.name} is critically low at ${kpi.value}${def.unit === "%" ? "%" : ` ${def.unit}`} (target: ${def.targetGood})`,
        impactScore: -8,
      });
    } else if (kpi.status === "exceeding" && kpi.changePercent > 20) {
      insights.push({
        type: "positive",
        category: def.category,
        message: `${def.name} is exceeding target at ${kpi.value}${def.unit === "%" ? "%" : ` ${def.unit}`} (+${kpi.changePercent}% vs prior period)`,
        impactScore: 5,
      });
    } else if (kpi.trend === "declining" && kpi.changePercent < -15) {
      insights.push({
        type: "negative",
        category: def.category,
        message: `${def.name} declining sharply: ${kpi.changePercent}% vs prior period`,
        impactScore: -5,
      });
    }
  }

  return insights.sort((a, b) => a.impactScore - b.impactScore);
}

/** Generate recommendations based on KPI analysis */
export function generateRecommendations(kpis: KPIValue[]): string[] {
  const recommendations: string[] = [];
  const kpiMap = new Map(kpis.map((k) => [k.kpiId, k]));

  const completionRate = kpiMap.get("completion_rate");
  if (completionRate && completionRate.status === "critical") {
    recommendations.push("Tour completion rate is critically low. Consider: shortening tour length, improving pacing, or adding navigation cues.");
  }

  const nps = kpiMap.get("nps");
  if (nps && nps.value < 30) {
    recommendations.push("NPS below 30 indicates visitor dissatisfaction. Schedule content quality review and analyze negative feedback themes.");
  }

  const audioPlay = kpiMap.get("audio_play_rate");
  if (audioPlay && audioPlay.status === "below") {
    recommendations.push("Audio play rate is below target. Consider: prominent play buttons, auto-play on proximity, or QR code placement improvements.");
  }

  const coverage = kpiMap.get("content_coverage");
  if (coverage && coverage.value < 50) {
    recommendations.push("Less than 50% of exhibits have narrations. Prioritize high-traffic exhibits for content generation.");
  }

  const freshness = kpiMap.get("content_freshness");
  if (freshness && freshness.status === "critical") {
    recommendations.push("Content is stale (>365 days old). Schedule content refresh cycle aligned with exhibition changes.");
  }

  const penetration = kpiMap.get("penetration_rate");
  if (penetration && penetration.value < 5) {
    recommendations.push("Low visitor penetration. Improve discoverability: add QR codes at entrance, WiFi captive portal integration, ticket insert promotion.");
  }

  const repeatRate = kpiMap.get("repeat_visit_rate");
  if (repeatRate && repeatRate.status === "below") {
    recommendations.push("Low repeat visit rate. Consider: exhibition-specific tours, seasonal content, and 'what's new' notifications.");
  }

  if (recommendations.length === 0) {
    recommendations.push("All metrics on track. Focus on expansion opportunities and new exhibition content.");
  }

  return recommendations;
}

/** Get KPIs available for a given tier */
export function getAvailableKPIs(tier: PartnerTierId): KPIDefinition[] {
  return KPI_CATALOG.filter(
    (kpi) => kpi.availableTiers === null || kpi.availableTiers.includes(tier),
  );
}

/** Create a default report config for a museum */
export function createDefaultReportConfig(
  tenantId: string,
  museumId: string,
  tier: PartnerTierId,
  adminEmail: string,
  adminName: string,
): ReportConfig[] {
  const configs: ReportConfig[] = [
    {
      tenantId,
      museumId,
      cadence: "weekly",
      categories: ["engagement", "satisfaction"],
      recipients: [{ email: adminEmail, name: adminName, role: "admin" }],
      enabled: true,
      includePeriodComparison: true,
      includeBenchmarks: false,
    },
  ];

  if (tier === "growth" || tier === "enterprise") {
    configs.push({
      tenantId,
      museumId,
      cadence: "monthly",
      categories: ["engagement", "satisfaction", "revenue", "retention", "content_quality"],
      recipients: [{ email: adminEmail, name: adminName, role: "admin" }],
      enabled: true,
      includePeriodComparison: true,
      includeBenchmarks: tier === "enterprise",
    });
  }

  return configs;
}

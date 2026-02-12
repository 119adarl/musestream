/**
 * =============================================================================
 * QBR REPORTS — Automated Quarterly Business Review generation per museum
 * =============================================================================
 *
 * Every active museum partner receives an automated QBR that includes:
 *
 *   EXECUTIVE SUMMARY     Health score, key metrics, headline insights
 *   ENGAGEMENT REVIEW     Tour usage trends, completion rates, visitor growth
 *   SATISFACTION REVIEW   NPS trends, rating distribution, feedback themes
 *   REVENUE REVIEW        Revenue share, subscriptions, ARPU trends
 *   CONTENT REVIEW        Quality scores, coverage, freshness, new tours
 *   SLA COMPLIANCE        Uptime, response times, support tickets
 *   BENCHMARKS            Anonymized peer comparison (Enterprise only)
 *   ACTION ITEMS          Prioritized recommendations for next quarter
 *   EXPANSION OPP         Tier upgrade analysis, additional venues
 *
 * QBR auto-generates 15 days before quarter end.
 * CSM reviews and customizes before sharing with museum.
 *
 * =============================================================================
 */

import type { PartnerTierId } from "../gtm/partnership-tiers";
import type { KPIValue, KPICategory, DashboardInsight, TourPerformance } from "./partner-dashboard";
import { computeHealthScore, generateInsights, generateRecommendations } from "./partner-dashboard";

// =============================================================================
// TYPES
// =============================================================================

export type Quarter = "Q1" | "Q2" | "Q3" | "Q4";

export interface QBRReport {
  id: string;
  tenantId: string;
  museumId: string;
  museumName: string;
  tier: PartnerTierId;
  quarter: Quarter;
  year: number;
  generatedAt: string;
  status: "draft" | "csm_review" | "approved" | "delivered" | "acknowledged";
  sections: QBRSections;
  /** CSM who owns this QBR */
  assignedCSM: string;
  /** Museum contact for delivery */
  museumContact: string;
  /** CSM notes / customizations */
  csmNotes: string;
  /** Scheduled delivery date */
  scheduledDeliveryDate: string;
  /** Actual delivery date */
  deliveredAt?: string;
}

export interface QBRSections {
  executiveSummary: ExecutiveSummary;
  engagementReview: EngagementReview;
  satisfactionReview: SatisfactionReview;
  revenueReview: RevenueReview;
  contentReview: ContentReview;
  slaCompliance: SLAComplianceReview;
  benchmarks: BenchmarkReview | null;
  actionItems: ActionItem[];
  expansionOpportunity: ExpansionOpportunity | null;
}

// ── Section Types ───────────────────────────────────────────────────

export interface ExecutiveSummary {
  healthScore: number;
  healthGrade: "A" | "B" | "C" | "D";
  previousHealthScore: number;
  headline: string;
  keyHighlights: string[];
  keyRisks: string[];
  quarterOverQuarterTrend: "improving" | "stable" | "declining";
}

export interface EngagementReview {
  tourStarts: MetricWithTrend;
  tourCompletions: MetricWithTrend;
  completionRate: MetricWithTrend;
  uniqueVisitors: MetricWithTrend;
  avgTourDuration: MetricWithTrend;
  topTours: TourPerformance[];
  insights: DashboardInsight[];
}

export interface SatisfactionReview {
  nps: MetricWithTrend;
  avgRating: MetricWithTrend;
  totalReviews: number;
  /** Distribution of star ratings */
  ratingDistribution: Record<1 | 2 | 3 | 4 | 5, number>;
  /** Top 5 positive feedback themes */
  positiveThemes: string[];
  /** Top 5 negative feedback themes */
  negativeThemes: string[];
}

export interface RevenueReview {
  totalRevenue: MetricWithTrend;
  revenueShare: MetricWithTrend;
  subscriptionsAttributed: MetricWithTrend;
  arpu: MetricWithTrend;
  /** Revenue by tour */
  revenueByTour: { tourName: string; revenue: number }[];
}

export interface ContentReview {
  totalTours: number;
  newToursThisQuarter: number;
  avgQualityScore: MetricWithTrend;
  contentCoverage: MetricWithTrend;
  contentFreshness: MetricWithTrend;
  /** Tours needing refresh */
  toursNeedingRefresh: { tourName: string; lastUpdated: string; qualityScore: number }[];
}

export interface SLAComplianceReview {
  uptimePercent: number;
  uptimeTarget: number;
  /** P50 and P95 response times for key endpoints */
  responseTimesMs: {
    tourGenerate: { p50: number; p95: number };
    tts: { p50: number; p95: number };
    tourLoad: { p50: number; p95: number };
  };
  /** Support tickets filed this quarter */
  supportTicketsTotal: number;
  /** Average resolution time (hours) */
  avgResolutionTimeHours: number;
  /** SLA breaches */
  slaBreaches: number;
  /** Incidents */
  incidents: { date: string; description: string; impactMinutes: number; resolved: boolean }[];
}

export interface BenchmarkReview {
  /** Anonymized peer comparison — "Your museum vs. similar museums" */
  peerGroup: string;
  peerCount: number;
  metrics: {
    metric: string;
    yourValue: number;
    peerMedian: number;
    peerP75: number;
    percentile: number;
  }[];
}

export interface ActionItem {
  priority: "high" | "medium" | "low";
  category: KPICategory | "sla" | "expansion";
  title: string;
  description: string;
  owner: "museum" | "musestream" | "shared";
  dueDate: string;
}

export interface ExpansionOpportunity {
  currentTier: PartnerTierId;
  recommendedTier: PartnerTierId | null;
  /** Projected additional revenue from upgrade */
  projectedAdditionalARR: number;
  /** Reasons to expand */
  reasons: string[];
  /** Multi-venue expansion possible */
  multiVenueOpportunity: boolean;
  additionalVenueCount?: number;
}

export interface MetricWithTrend {
  current: number;
  previous: number;
  changePercent: number;
  trend: "improving" | "stable" | "declining";
}

// =============================================================================
// QBR GENERATION
// =============================================================================

/** Generate a QBR report for a museum */
export function generateQBR(
  tenantId: string,
  museumId: string,
  museumName: string,
  tier: PartnerTierId,
  quarter: Quarter,
  year: number,
  currentKPIs: KPIValue[],
  previousKPIs: KPIValue[],
  topTours: TourPerformance[],
  assignedCSM: string,
  museumContact: string,
): QBRReport {
  const healthResult = computeHealthScore(currentKPIs);
  const prevHealthResult = computeHealthScore(previousKPIs);
  const insights = generateInsights(currentKPIs);
  const recommendations = generateRecommendations(currentKPIs);

  const healthDelta = healthResult.score - prevHealthResult.score;
  const qoqTrend: "improving" | "stable" | "declining" =
    healthDelta > 5 ? "improving" : healthDelta < -5 ? "declining" : "stable";

  // Build executive summary
  const executiveSummary: ExecutiveSummary = {
    healthScore: healthResult.score,
    healthGrade: healthResult.grade,
    previousHealthScore: prevHealthResult.score,
    headline: generateHeadline(healthResult.grade, qoqTrend, museumName),
    keyHighlights: insights.filter((i) => i.type === "positive").map((i) => i.message).slice(0, 3),
    keyRisks: insights.filter((i) => i.type === "negative").map((i) => i.message).slice(0, 3),
    quarterOverQuarterTrend: qoqTrend,
  };

  // Build section-specific reviews from KPIs
  const engagementReview = buildEngagementReview(currentKPIs, previousKPIs, topTours, insights);
  const satisfactionReview = buildSatisfactionReview(currentKPIs, previousKPIs);
  const revenueReview = buildRevenueReview(currentKPIs, previousKPIs);
  const contentReview = buildContentReview(currentKPIs, previousKPIs);

  // SLA compliance (mock — in production this reads from monitoring)
  const slaCompliance = buildSLACompliance(tier);

  // Benchmarks (Enterprise only)
  const benchmarks = tier === "enterprise" ? buildBenchmarks(currentKPIs) : null;

  // Action items from recommendations
  const actionItems = buildActionItems(recommendations, quarter, year);

  // Expansion opportunity
  const expansionOpportunity = analyzeExpansionOpportunity(tier, currentKPIs, healthResult.score);

  const now = new Date();
  return {
    id: `qbr-${museumId}-${year}-${quarter}`,
    tenantId,
    museumId,
    museumName,
    tier,
    quarter,
    year,
    generatedAt: now.toISOString(),
    status: "draft",
    sections: {
      executiveSummary,
      engagementReview,
      satisfactionReview,
      revenueReview,
      contentReview,
      slaCompliance,
      benchmarks,
      actionItems,
      expansionOpportunity,
    },
    assignedCSM,
    museumContact,
    csmNotes: "",
    scheduledDeliveryDate: getQBRDeliveryDate(quarter, year),
  };
}

// =============================================================================
// SECTION BUILDERS
// =============================================================================

function generateHeadline(
  grade: "A" | "B" | "C" | "D",
  trend: "improving" | "stable" | "declining",
  museumName: string,
): string {
  const gradeMessages: Record<string, Record<string, string>> = {
    A: {
      improving: `${museumName} continues to thrive — all metrics exceeding targets`,
      stable: `${museumName} maintaining excellent performance across all dimensions`,
      declining: `${museumName} still strong but showing early signs of softening`,
    },
    B: {
      improving: `${museumName} trending upward — on track to reach top-tier performance`,
      stable: `${museumName} performing well with opportunities for optimization`,
      declining: `${museumName} healthy overall but key metrics need attention`,
    },
    C: {
      improving: `${museumName} recovering — positive trends emerging across engagement`,
      stable: `${museumName} at a crossroads — focused effort needed on engagement and satisfaction`,
      declining: `${museumName} requires immediate attention — multiple metrics declining`,
    },
    D: {
      improving: `${museumName} showing early recovery signs — continued support critical`,
      stable: `${museumName} at risk — escalation and intervention plan recommended`,
      declining: `${museumName} critical — churn risk high, executive engagement needed`,
    },
  };
  return gradeMessages[grade]?.[trend] ?? `${museumName} — ${grade} grade, ${trend} trend`;
}

function buildMetricWithTrend(currentKPIs: KPIValue[], previousKPIs: KPIValue[], kpiId: string): MetricWithTrend {
  const current = currentKPIs.find((k) => k.kpiId === kpiId);
  const previous = previousKPIs.find((k) => k.kpiId === kpiId);
  const currentVal = current?.value ?? 0;
  const previousVal = previous?.value ?? 0;
  const changePercent = previousVal > 0 ? Math.round(((currentVal - previousVal) / previousVal) * 1000) / 10 : 0;
  const trend: "improving" | "stable" | "declining" = changePercent > 5 ? "improving" : changePercent < -5 ? "declining" : "stable";
  return { current: currentVal, previous: previousVal, changePercent, trend };
}

function buildEngagementReview(
  currentKPIs: KPIValue[],
  previousKPIs: KPIValue[],
  topTours: TourPerformance[],
  insights: DashboardInsight[],
): EngagementReview {
  return {
    tourStarts: buildMetricWithTrend(currentKPIs, previousKPIs, "tour_starts"),
    tourCompletions: buildMetricWithTrend(currentKPIs, previousKPIs, "tour_completions"),
    completionRate: buildMetricWithTrend(currentKPIs, previousKPIs, "completion_rate"),
    uniqueVisitors: buildMetricWithTrend(currentKPIs, previousKPIs, "unique_visitors"),
    avgTourDuration: buildMetricWithTrend(currentKPIs, previousKPIs, "avg_tour_duration"),
    topTours: topTours.slice(0, 5),
    insights: insights.filter((i) => i.category === "engagement"),
  };
}

function buildSatisfactionReview(currentKPIs: KPIValue[], previousKPIs: KPIValue[]): SatisfactionReview {
  return {
    nps: buildMetricWithTrend(currentKPIs, previousKPIs, "nps"),
    avgRating: buildMetricWithTrend(currentKPIs, previousKPIs, "star_rating"),
    totalReviews: 0,
    ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    positiveThemes: [],
    negativeThemes: [],
  };
}

function buildRevenueReview(currentKPIs: KPIValue[], previousKPIs: KPIValue[]): RevenueReview {
  return {
    totalRevenue: buildMetricWithTrend(currentKPIs, previousKPIs, "revenue_share"),
    revenueShare: buildMetricWithTrend(currentKPIs, previousKPIs, "revenue_share"),
    subscriptionsAttributed: buildMetricWithTrend(currentKPIs, previousKPIs, "subscriptions_attributed"),
    arpu: buildMetricWithTrend(currentKPIs, previousKPIs, "arpu"),
    revenueByTour: [],
  };
}

function buildContentReview(currentKPIs: KPIValue[], previousKPIs: KPIValue[]): ContentReview {
  return {
    totalTours: 0,
    newToursThisQuarter: 0,
    avgQualityScore: buildMetricWithTrend(currentKPIs, previousKPIs, "narration_quality_score"),
    contentCoverage: buildMetricWithTrend(currentKPIs, previousKPIs, "content_coverage"),
    contentFreshness: buildMetricWithTrend(currentKPIs, previousKPIs, "content_freshness"),
    toursNeedingRefresh: [],
  };
}

function buildSLACompliance(tier: PartnerTierId): SLAComplianceReview {
  // In production, this pulls from monitoring / incident management
  const uptimeTargets: Record<PartnerTierId, number> = {
    explore: 99.0,
    growth: 99.5,
    enterprise: 99.9,
  };

  return {
    uptimePercent: 99.95,
    uptimeTarget: uptimeTargets[tier],
    responseTimesMs: {
      tourGenerate: { p50: 1200, p95: 3500 },
      tts: { p50: 800, p95: 2200 },
      tourLoad: { p50: 200, p95: 600 },
    },
    supportTicketsTotal: 0,
    avgResolutionTimeHours: 0,
    slaBreaches: 0,
    incidents: [],
  };
}

function buildBenchmarks(currentKPIs: KPIValue[]): BenchmarkReview {
  // In production, this pulls anonymized aggregate data
  return {
    peerGroup: "Medium-sized art museums (100K-500K annual visitors)",
    peerCount: 24,
    metrics: [
      { metric: "Tour Starts", yourValue: currentKPIs.find((k) => k.kpiId === "tour_starts")?.value ?? 0, peerMedian: 320, peerP75: 580, percentile: 65 },
      { metric: "Completion Rate", yourValue: currentKPIs.find((k) => k.kpiId === "completion_rate")?.value ?? 0, peerMedian: 62, peerP75: 75, percentile: 70 },
      { metric: "NPS", yourValue: currentKPIs.find((k) => k.kpiId === "nps")?.value ?? 0, peerMedian: 42, peerP75: 58, percentile: 60 },
    ],
  };
}

function buildActionItems(recommendations: string[], quarter: Quarter, year: number): ActionItem[] {
  const nextQuarter = getNextQuarterDate(quarter, year);

  return recommendations.map((rec, idx) => ({
    priority: idx === 0 ? "high" as const : idx < 3 ? "medium" as const : "low" as const,
    category: "engagement" as KPICategory,
    title: rec.split(".")[0],
    description: rec,
    owner: "shared" as const,
    dueDate: nextQuarter,
  }));
}

function analyzeExpansionOpportunity(
  currentTier: PartnerTierId,
  currentKPIs: KPIValue[],
  healthScore: number,
): ExpansionOpportunity | null {
  if (currentTier === "enterprise") return null;

  const reasons: string[] = [];
  let recommended = false;

  if (healthScore >= 80) {
    reasons.push("Health score exceeds 80 — museum is thriving on current tier");
    recommended = true;
  }

  const tourStarts = currentKPIs.find((k) => k.kpiId === "tour_starts");
  if (tourStarts && tourStarts.value > 400) {
    reasons.push(`Tour starts (${tourStarts.value}) approaching tier limits`);
    recommended = true;
  }

  const visitors = currentKPIs.find((k) => k.kpiId === "unique_visitors");
  if (visitors && visitors.value > 300) {
    reasons.push(`Unique visitors (${visitors.value}) suggest room for premium features`);
    recommended = true;
  }

  if (!recommended) return null;

  const nextTier: PartnerTierId = currentTier === "explore" ? "growth" : "enterprise";

  return {
    currentTier,
    recommendedTier: nextTier,
    projectedAdditionalARR: nextTier === "growth" ? 12_000 : 48_000,
    reasons,
    multiVenueOpportunity: currentTier === "growth",
    additionalVenueCount: currentTier === "growth" ? 2 : undefined,
  };
}

function getNextQuarterDate(quarter: Quarter, year: number): string {
  const quarterStarts: Record<Quarter, string> = {
    Q1: `${year}-04-01`,
    Q2: `${year}-07-01`,
    Q3: `${year}-10-01`,
    Q4: `${year + 1}-01-01`,
  };
  return quarterStarts[quarter];
}

function getQBRDeliveryDate(quarter: Quarter, year: number): string {
  // QBR delivered within 15 days after quarter ends
  const deliveryDates: Record<Quarter, string> = {
    Q1: `${year}-04-15`,
    Q2: `${year}-07-15`,
    Q3: `${year}-10-15`,
    Q4: `${year + 1}-01-15`,
  };
  return deliveryDates[quarter];
}

// =============================================================================
// QBR LIFECYCLE
// =============================================================================

/** Advance QBR through review workflow */
export function advanceQBR(
  report: QBRReport,
  action: "submit_for_review" | "approve" | "deliver" | "acknowledge",
  actor: string,
): QBRReport {
  const transitions: Record<string, QBRReport["status"][]> = {
    submit_for_review: ["draft"],
    approve: ["csm_review"],
    deliver: ["approved"],
    acknowledge: ["delivered"],
  };

  const validFrom = transitions[action];
  if (!validFrom || !validFrom.includes(report.status)) {
    throw new Error(`Cannot ${action} QBR in status: ${report.status}`);
  }

  const statusMap: Record<string, QBRReport["status"]> = {
    submit_for_review: "csm_review",
    approve: "approved",
    deliver: "delivered",
    acknowledge: "acknowledged",
  };

  return {
    ...report,
    status: statusMap[action],
    ...(action === "deliver" ? { deliveredAt: new Date().toISOString() } : {}),
  };
}

/** Get QBR schedule for a year — returns expected generation dates per quarter */
export function getQBRSchedule(year: number): { quarter: Quarter; generateBy: string; deliverBy: string }[] {
  return [
    { quarter: "Q1", generateBy: `${year}-03-15`, deliverBy: `${year}-04-15` },
    { quarter: "Q2", generateBy: `${year}-06-15`, deliverBy: `${year}-07-15` },
    { quarter: "Q3", generateBy: `${year}-09-15`, deliverBy: `${year}-10-15` },
    { quarter: "Q4", generateBy: `${year}-12-15`, deliverBy: `${year + 1}-01-15` },
  ];
}

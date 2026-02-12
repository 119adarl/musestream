/**
 * =============================================================================
 * MUSEUM SUCCESS METRICS — Per-museum KPIs, health scoring, QBR data
 * =============================================================================
 *
 * Tracks how well MuseStream is performing AT each museum:
 *
 *   VISITOR ENGAGEMENT   Tour starts, completion rate, avg stops, audio play %
 *   VISITOR SATISFACTION  NPS, star ratings, completion-to-share ratio
 *   REVENUE CONTRIBUTION  B2C conversions attributed, revenue share, ARPU
 *   RETENTION             Return visits, multi-museum expansion
 *   CONTENT QUALITY       Eval scores, content freshness, exhibit coverage
 *
 * HEALTH SCORE (0-100):
 *   Composite of the above 5 dimensions, weighted by partnership tier.
 *   Used for CSM prioritization, churn prediction, and QBR prep.
 *
 * HEALTH GRADES:
 *   A (90-100)  Thriving — museum is a reference customer
 *   B (70-89)   Healthy — on track, minor improvements possible
 *   C (50-69)   At Risk — needs attention, engagement declining
 *   D (0-49)    Critical — churn risk, escalation needed
 *
 * =============================================================================
 */

import type { PartnerTierId } from "./partnership-tiers";

// =============================================================================
// TYPES
// =============================================================================

export type HealthGrade = "A" | "B" | "C" | "D";

/** A museum's success metrics snapshot */
export interface MuseumMetrics {
  museumId: string;
  tierId: PartnerTierId;
  /** Period this snapshot covers */
  periodStart: Date;
  periodEnd: Date;

  // ── Visitor Engagement ────────────────────────────────────────────
  /** Total tours started during period */
  tourStarts: number;
  /** Tours that reached ≥80% of stops */
  tourCompletions: number;
  /** Tour completion rate (0-1) */
  completionRate: number;
  /** Average stops per tour */
  avgStopsPerTour: number;
  /** % of stops where audio was played */
  audioPlayRate: number;
  /** Average tour duration (minutes) */
  avgTourDurationMin: number;
  /** Unique visitors who started a tour */
  uniqueVisitors: number;
  /** % of museum's total visitors using MuseStream (if known) */
  penetrationRate: number | null;

  // ── Visitor Satisfaction ───────────────────────────────────────────
  /** Net Promoter Score (-100 to 100) */
  npsScore: number | null;
  /** Average star rating (1-5) */
  avgRating: number | null;
  /** Number of ratings collected */
  ratingsCount: number;
  /** % of tour completers who shared their tour */
  shareRate: number;
  /** Q&A usage rate */
  qaUsageRate: number;

  // ── Revenue Contribution ──────────────────────────────────────────
  /** B2C subscriptions attributed to this museum */
  attributedConversions: number;
  /** Revenue from attributed conversions (cents) */
  attributedRevenueCents: number;
  /** Museum's revenue share earned (cents) */
  revenueShareEarnedCents: number;
  /** ARPU of visitors at this museum (cents) */
  visitorArpuCents: number;

  // ── Retention ─────────────────────────────────────────────────────
  /** % of visitors who returned within 30 days */
  returnVisitRate: number;
  /** Visitors who visited a second museum via MuseStream */
  crossMuseumExpansion: number;

  // ── Content Quality ───────────────────────────────────────────────
  /** Average factuality eval score (0-100) */
  avgFactualityScore: number;
  /** Average narrative eval score (0-100) */
  avgNarrativeScore: number;
  /** Average accessibility eval score (0-100) */
  avgAccessibilityScore: number;
  /** % of exhibits covered by at least one tour */
  exhibitCoverage: number;
  /** Days since last content update */
  daysSinceContentUpdate: number;
}

/** Health score breakdown */
export interface MuseumHealthScore {
  museumId: string;
  /** Composite health score (0-100) */
  overall: number;
  /** Health grade */
  grade: HealthGrade;
  /** Per-dimension scores */
  dimensions: {
    engagement: number;
    satisfaction: number;
    revenue: number;
    retention: number;
    contentQuality: number;
  };
  /** Top 3 issues to address */
  topIssues: HealthIssue[];
  /** Recommended actions */
  recommendations: string[];
  /** Computed at */
  computedAt: Date;
}

export interface HealthIssue {
  dimension: string;
  description: string;
  severity: "critical" | "warning" | "info";
  metric: string;
  currentValue: number;
  targetValue: number;
}

/** QBR (Quarterly Business Review) data package */
export interface QBRData {
  museumId: string;
  tierId: PartnerTierId;
  quarter: string; // e.g., "2026-Q1"
  /** Current period metrics */
  currentMetrics: MuseumMetrics;
  /** Previous period metrics (for trend) */
  previousMetrics: MuseumMetrics | null;
  /** Health score */
  healthScore: MuseumHealthScore;
  /** Period-over-period changes */
  trends: MetricTrend[];
  /** Contract health */
  contractStatus: {
    renewalDate: Date;
    daysUntilRenewal: number;
    churnRisk: "low" | "medium" | "high";
    expansionOpportunity: boolean;
  };
}

export interface MetricTrend {
  metric: string;
  previousValue: number;
  currentValue: number;
  changePercent: number;
  direction: "up" | "down" | "flat";
  isPositive: boolean; // Whether the direction is good
}

// =============================================================================
// DIMENSION WEIGHTS (per tier)
// =============================================================================

/** How much each dimension contributes to the health score (must sum to 100) */
export const DIMENSION_WEIGHTS: Record<PartnerTierId, {
  engagement: number;
  satisfaction: number;
  revenue: number;
  retention: number;
  contentQuality: number;
}> = {
  explore: {
    engagement: 35,
    satisfaction: 25,
    revenue: 5,
    retention: 15,
    contentQuality: 20,
  },
  growth: {
    engagement: 25,
    satisfaction: 20,
    revenue: 20,
    retention: 15,
    contentQuality: 20,
  },
  enterprise: {
    engagement: 20,
    satisfaction: 20,
    revenue: 25,
    retention: 15,
    contentQuality: 20,
  },
};

// =============================================================================
// HEALTH SCORE COMPUTATION
// =============================================================================

/** Compute a dimension score from 0-100 */
function clamp100(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

/** Compute the engagement dimension score */
export function computeEngagementScore(m: MuseumMetrics): number {
  const completionScore = m.completionRate * 100; // 0-100 directly
  const audioScore = m.audioPlayRate * 100;
  const volumeScore = Math.min(100, (m.tourStarts / 100) * 100); // 100 tours/period = 100%
  const durationScore = Math.min(100, (m.avgTourDurationMin / 30) * 100); // 30min = 100%

  return clamp100(
    completionScore * 0.35 +
    audioScore * 0.25 +
    volumeScore * 0.20 +
    durationScore * 0.20,
  );
}

/** Compute the satisfaction dimension score */
export function computeSatisfactionScore(m: MuseumMetrics): number {
  const nps = m.npsScore !== null ? ((m.npsScore + 100) / 200) * 100 : 50; // Normalize -100..100 to 0-100
  const rating = m.avgRating !== null ? (m.avgRating / 5) * 100 : 50;
  const shareScore = Math.min(100, m.shareRate * 500); // 20% share rate = 100
  const qaScore = Math.min(100, m.qaUsageRate * 300); // 33% QA usage = 100

  return clamp100(
    nps * 0.40 +
    rating * 0.30 +
    shareScore * 0.15 +
    qaScore * 0.15,
  );
}

/** Compute the revenue dimension score */
export function computeRevenueScore(m: MuseumMetrics): number {
  const conversionScore = Math.min(100, (m.attributedConversions / 50) * 100); // 50 conversions/period = 100%
  const arpuScore = Math.min(100, (m.visitorArpuCents / 50) * 100); // 50¢ ARPU = 100%
  const revenueScore = Math.min(100, (m.attributedRevenueCents / 500000) * 100); // $5K = 100%

  return clamp100(
    conversionScore * 0.40 +
    arpuScore * 0.30 +
    revenueScore * 0.30,
  );
}

/** Compute the retention dimension score */
export function computeRetentionScore(m: MuseumMetrics): number {
  const returnScore = Math.min(100, m.returnVisitRate * 500); // 20% return rate = 100
  const crossMuseumScore = Math.min(100, (m.crossMuseumExpansion / 20) * 100); // 20 expansions = 100

  return clamp100(
    returnScore * 0.60 +
    crossMuseumScore * 0.40,
  );
}

/** Compute the content quality dimension score */
export function computeContentQualityScore(m: MuseumMetrics): number {
  const factuality = m.avgFactualityScore; // Already 0-100
  const narrative = m.avgNarrativeScore;
  const accessibility = m.avgAccessibilityScore;
  const coverage = m.exhibitCoverage * 100;
  const freshness = Math.max(0, 100 - (m.daysSinceContentUpdate / 3)); // 300 days = 0

  return clamp100(
    factuality * 0.25 +
    narrative * 0.20 +
    accessibility * 0.20 +
    coverage * 0.20 +
    freshness * 0.15,
  );
}

/** Compute the full health score */
export function computeHealthScore(m: MuseumMetrics): MuseumHealthScore {
  const dimensions = {
    engagement: computeEngagementScore(m),
    satisfaction: computeSatisfactionScore(m),
    revenue: computeRevenueScore(m),
    retention: computeRetentionScore(m),
    contentQuality: computeContentQualityScore(m),
  };

  const weights = DIMENSION_WEIGHTS[m.tierId];
  const overall = clamp100(
    dimensions.engagement * (weights.engagement / 100) +
    dimensions.satisfaction * (weights.satisfaction / 100) +
    dimensions.revenue * (weights.revenue / 100) +
    dimensions.retention * (weights.retention / 100) +
    dimensions.contentQuality * (weights.contentQuality / 100),
  );

  const grade: HealthGrade =
    overall >= 90 ? "A" :
    overall >= 70 ? "B" :
    overall >= 50 ? "C" : "D";

  const topIssues = identifyIssues(m, dimensions);
  const recommendations = generateRecommendations(grade, topIssues);

  return {
    museumId: m.museumId,
    overall,
    grade,
    dimensions,
    topIssues,
    recommendations,
    computedAt: new Date(),
  };
}

/** Grade label */
export function gradeLabel(grade: HealthGrade): string {
  const labels: Record<HealthGrade, string> = {
    A: "Thriving",
    B: "Healthy",
    C: "At Risk",
    D: "Critical",
  };
  return labels[grade];
}

// =============================================================================
// ISSUE DETECTION
// =============================================================================

function identifyIssues(
  m: MuseumMetrics,
  dimensions: MuseumHealthScore["dimensions"],
): HealthIssue[] {
  const issues: HealthIssue[] = [];

  if (m.completionRate < 0.5) {
    issues.push({
      dimension: "engagement",
      description: "Less than half of tours are completed",
      severity: m.completionRate < 0.3 ? "critical" : "warning",
      metric: "completionRate",
      currentValue: m.completionRate,
      targetValue: 0.6,
    });
  }

  if (m.npsScore !== null && m.npsScore < 20) {
    issues.push({
      dimension: "satisfaction",
      description: "NPS is below the target threshold",
      severity: m.npsScore < 0 ? "critical" : "warning",
      metric: "npsScore",
      currentValue: m.npsScore,
      targetValue: 30,
    });
  }

  if (m.audioPlayRate < 0.5) {
    issues.push({
      dimension: "engagement",
      description: "Audio is played on fewer than half of stops",
      severity: "warning",
      metric: "audioPlayRate",
      currentValue: m.audioPlayRate,
      targetValue: 0.7,
    });
  }

  if (m.returnVisitRate < 0.05) {
    issues.push({
      dimension: "retention",
      description: "Very few visitors return within 30 days",
      severity: "warning",
      metric: "returnVisitRate",
      currentValue: m.returnVisitRate,
      targetValue: 0.10,
    });
  }

  if (m.daysSinceContentUpdate > 90) {
    issues.push({
      dimension: "contentQuality",
      description: "Content hasn't been updated in over 90 days",
      severity: m.daysSinceContentUpdate > 180 ? "critical" : "warning",
      metric: "daysSinceContentUpdate",
      currentValue: m.daysSinceContentUpdate,
      targetValue: 90,
    });
  }

  if (m.exhibitCoverage < 0.5) {
    issues.push({
      dimension: "contentQuality",
      description: "Tours cover less than half of the museum's exhibits",
      severity: "info",
      metric: "exhibitCoverage",
      currentValue: m.exhibitCoverage,
      targetValue: 0.7,
    });
  }

  if (dimensions.revenue < 40) {
    issues.push({
      dimension: "revenue",
      description: "Revenue contribution is significantly below target",
      severity: "warning",
      metric: "revenueScore",
      currentValue: dimensions.revenue,
      targetValue: 60,
    });
  }

  // Sort by severity (critical first)
  const severityOrder = { critical: 0, warning: 1, info: 2 };
  issues.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  return issues.slice(0, 3);
}

// =============================================================================
// RECOMMENDATIONS
// =============================================================================

function generateRecommendations(grade: HealthGrade, issues: HealthIssue[]): string[] {
  const recs: string[] = [];

  for (const issue of issues) {
    switch (issue.metric) {
      case "completionRate":
        recs.push("Optimize tour pacing — consider shortening tours or improving stop-to-stop transitions.");
        break;
      case "npsScore":
        recs.push("Review recent feedback for common complaints. Schedule a content refresh sprint.");
        break;
      case "audioPlayRate":
        recs.push("Check audio quality in-situ (museum acoustics). Consider offering text-only mode prompts.");
        break;
      case "returnVisitRate":
        recs.push("Add exhibit rotation tours and 'what's new' notifications to drive repeat visits.");
        break;
      case "daysSinceContentUpdate":
        recs.push("Schedule a content refresh — update for seasonal exhibits and recent acquisitions.");
        break;
      case "exhibitCoverage":
        recs.push("Expand tour coverage to include underserved galleries. Consider auto-generating discovery tours.");
        break;
      case "revenueScore":
        recs.push("Optimize paywall placement — test post-tour conversion prompts and membership-drive CTAs.");
        break;
    }
  }

  if (grade === "D") {
    recs.push("URGENT: Schedule executive check-in to discuss engagement barriers and renewal risk.");
  }

  return recs;
}

// =============================================================================
// TREND COMPUTATION
// =============================================================================

export function computeTrend(
  metric: string,
  previous: number,
  current: number,
  higherIsBetter: boolean = true,
): MetricTrend {
  const changePercent = previous !== 0
    ? ((current - previous) / Math.abs(previous)) * 100
    : current > 0 ? 100 : 0;

  const direction: MetricTrend["direction"] =
    Math.abs(changePercent) < 2 ? "flat" :
    changePercent > 0 ? "up" : "down";

  return {
    metric,
    previousValue: previous,
    currentValue: current,
    changePercent: Math.round(changePercent * 10) / 10,
    direction,
    isPositive: direction === "flat" || (direction === "up" && higherIsBetter) || (direction === "down" && !higherIsBetter),
  };
}

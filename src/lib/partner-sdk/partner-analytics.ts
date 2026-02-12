/**
 * =============================================================================
 * PARTNER ANALYTICS — Dashboard data for partner self-service
 * =============================================================================
 *
 * Generates the analytics data that powers the partner dashboard:
 *   • KPI summary (tours, visitors, completion, engagement, revenue)
 *   • Time series (all metrics by hour/day/week/month)
 *   • Top museums & tours leaderboard
 *   • Funnel analysis (embed → start → complete → convert)
 *   • Usage & quota status
 *
 * =============================================================================
 */

import type {
  AnalyticsDataPoint,
  AnalyticsGranularity,
  AnalyticsMetricType,
  PartnerDashboard,
  UsageRecord,
} from "./sdk-types";

// =============================================================================
// RAW EVENT TYPES (ingested from analytics pipeline)
// =============================================================================

export interface PartnerEvent {
  tenantId: string;
  /** Event type */
  event:
    | "embed.loaded"
    | "tour.started"
    | "tour.stop_reached"
    | "tour.completed"
    | "tour.abandoned"
    | "visitor.session_start"
    | "visitor.session_end"
    | "visitor.rating"
    | "conversion.paid";
  /** Timestamp */
  timestamp: string;
  /** Visitor ID (anonymized) */
  visitorId: string;
  /** Museum ID */
  museumId?: string;
  /** Museum name */
  museumName?: string;
  /** Tour ID */
  tourId?: string;
  /** Tour name */
  tourName?: string;
  /** Numeric value (e.g., rating, duration, amount) */
  value?: number;
  /** Extra metadata */
  metadata?: Record<string, unknown>;
}

// =============================================================================
// DASHBOARD BUILDER
// =============================================================================

/** Build a complete partner dashboard from raw events */
export function buildPartnerDashboard(
  tenantId: string,
  events: PartnerEvent[],
  period: { start: string; end: string },
  granularity: AnalyticsGranularity,
): PartnerDashboard {
  const tenantEvents = events.filter((e) => e.tenantId === tenantId);

  const kpis = computeKPIs(tenantEvents);
  const timeSeries = computeTimeSeries(tenantEvents, period, granularity);
  const topMuseums = computeTopMuseums(tenantEvents);
  const topTours = computeTopTours(tenantEvents);
  const funnel = computeFunnel(tenantEvents);

  return {
    tenantId,
    period,
    granularity,
    kpis,
    timeSeries,
    topMuseums,
    topTours,
    funnel,
  };
}

// =============================================================================
// KPI COMPUTATION
// =============================================================================

function computeKPIs(events: PartnerEvent[]): PartnerDashboard["kpis"] {
  const tourStarts = events.filter((e) => e.event === "tour.started");
  const tourCompletions = events.filter((e) => e.event === "tour.completed");
  const sessionStarts = events.filter((e) => e.event === "visitor.session_start");
  const sessionEnds = events.filter((e) => e.event === "visitor.session_end");
  const ratings = events.filter((e) => e.event === "visitor.rating");
  const conversions = events.filter((e) => e.event === "conversion.paid");
  const embedLoads = events.filter((e) => e.event === "embed.loaded");

  const uniqueVisitors = new Set(events.map((e) => e.visitorId)).size;
  const totalTours = tourStarts.length;
  const completionRate = totalTours > 0 ? tourCompletions.length / totalTours : 0;

  // Avg engagement: compute from stop_reached count per tour
  const stopsPerTour = new Map<string, number>();
  for (const e of events.filter((ev) => ev.event === "tour.stop_reached")) {
    const tourKey = `${e.visitorId}:${e.tourId}`;
    stopsPerTour.set(tourKey, (stopsPerTour.get(tourKey) || 0) + 1);
  }
  const avgStops =
    stopsPerTour.size > 0
      ? Array.from(stopsPerTour.values()).reduce((s, v) => s + v, 0) / stopsPerTour.size
      : 0;
  // Normalize to 0-100 (assume 10 stops = 100%)
  const avgEngagement = Math.min(100, Math.round((avgStops / 10) * 100));

  // Avg tour duration from session ends with duration metadata
  const durations = sessionEnds
    .filter((e) => e.value && e.value > 0)
    .map((e) => e.value!);
  const avgDurationSec =
    durations.length > 0
      ? Math.round(durations.reduce((s, v) => s + v, 0) / durations.length)
      : 0;

  // Total API calls (approximate: every event = 1 API call + embed loads)
  const totalApiCalls = events.length;

  // Error rate (from metadata)
  const errors = events.filter(
    (e) => e.metadata?.error === true || e.metadata?.statusCode === 500,
  );
  const errorRate = events.length > 0 ? errors.length / events.length : 0;

  // NPS from ratings
  const npsScores = ratings.filter((e) => e.value !== undefined).map((e) => e.value!);
  const npsScore =
    npsScores.length > 0
      ? Math.round(npsScores.reduce((s, v) => s + v, 0) / npsScores.length * 10) / 10
      : null;

  // Revenue
  const revenueCents = conversions.reduce((s, e) => s + (e.value || 0), 0);

  return {
    totalTours,
    uniqueVisitors,
    completionRate: Math.round(completionRate * 100) / 100,
    avgEngagement,
    avgDurationSec,
    totalApiCalls,
    errorRate: Math.round(errorRate * 10000) / 10000,
    npsScore,
    revenueCents,
  };
}

// =============================================================================
// TIME SERIES
// =============================================================================

/** Map event types to analytics metric types */
const EVENT_TO_METRIC: Partial<Record<PartnerEvent["event"], AnalyticsMetricType>> = {
  "tour.started": "tours_served",
  "visitor.session_start": "unique_visitors",
  "tour.completed": "tour_completions",
  "conversion.paid": "revenue_cents",
};

function computeTimeSeries(
  events: PartnerEvent[],
  period: { start: string; end: string },
  granularity: AnalyticsGranularity,
): Record<AnalyticsMetricType, AnalyticsDataPoint[]> {
  const buckets = generateTimeBuckets(period.start, period.end, granularity);
  const series: Record<AnalyticsMetricType, AnalyticsDataPoint[]> = {
    tours_served: [],
    unique_visitors: [],
    tour_completions: [],
    avg_engagement_score: [],
    avg_tour_duration_sec: [],
    api_calls: [],
    error_rate: [],
    visitor_satisfaction: [],
    revenue_cents: [],
  };

  for (const bucket of buckets) {
    const bucketEnd = getNextBucket(bucket, granularity);
    const bucketEvents = events.filter((e) => {
      const t = e.timestamp;
      return t >= bucket && t < bucketEnd;
    });

    series.tours_served.push({
      timestamp: bucket,
      value: bucketEvents.filter((e) => e.event === "tour.started").length,
    });

    const visitors = new Set(
      bucketEvents
        .filter((e) => e.event === "visitor.session_start")
        .map((e) => e.visitorId),
    );
    series.unique_visitors.push({ timestamp: bucket, value: visitors.size });

    series.tour_completions.push({
      timestamp: bucket,
      value: bucketEvents.filter((e) => e.event === "tour.completed").length,
    });

    series.api_calls.push({ timestamp: bucket, value: bucketEvents.length });

    const bucketErrors = bucketEvents.filter(
      (e) => e.metadata?.error === true,
    );
    series.error_rate.push({
      timestamp: bucket,
      value:
        bucketEvents.length > 0
          ? Math.round((bucketErrors.length / bucketEvents.length) * 10000) / 10000
          : 0,
    });

    const bucketRatings = bucketEvents
      .filter((e) => e.event === "visitor.rating" && e.value !== undefined)
      .map((e) => e.value!);
    series.visitor_satisfaction.push({
      timestamp: bucket,
      value:
        bucketRatings.length > 0
          ? Math.round(
              (bucketRatings.reduce((s, v) => s + v, 0) / bucketRatings.length) * 10,
            ) / 10
          : 0,
    });

    series.revenue_cents.push({
      timestamp: bucket,
      value: bucketEvents
        .filter((e) => e.event === "conversion.paid")
        .reduce((s, e) => s + (e.value || 0), 0),
    });

    // Engagement: avg stops per tour in this bucket
    const stopsMap = new Map<string, number>();
    for (const e of bucketEvents.filter((ev) => ev.event === "tour.stop_reached")) {
      const k = `${e.visitorId}:${e.tourId}`;
      stopsMap.set(k, (stopsMap.get(k) || 0) + 1);
    }
    const avgStops =
      stopsMap.size > 0
        ? Array.from(stopsMap.values()).reduce((s, v) => s + v, 0) / stopsMap.size
        : 0;
    series.avg_engagement_score.push({
      timestamp: bucket,
      value: Math.min(100, Math.round((avgStops / 10) * 100)),
    });

    // Duration: from session_end events
    const durs = bucketEvents
      .filter((e) => e.event === "visitor.session_end" && e.value && e.value > 0)
      .map((e) => e.value!);
    series.avg_tour_duration_sec.push({
      timestamp: bucket,
      value:
        durs.length > 0
          ? Math.round(durs.reduce((s, v) => s + v, 0) / durs.length)
          : 0,
    });
  }

  return series;
}

// =============================================================================
// TOP MUSEUMS & TOURS
// =============================================================================

function computeTopMuseums(
  events: PartnerEvent[],
): PartnerDashboard["topMuseums"] {
  const museumCounts = new Map<string, { name: string; count: number }>();

  for (const e of events.filter((ev) => ev.event === "tour.started" && ev.museumId)) {
    const existing = museumCounts.get(e.museumId!) || {
      name: e.museumName || e.museumId!,
      count: 0,
    };
    existing.count++;
    museumCounts.set(e.museumId!, existing);
  }

  return Array.from(museumCounts.entries())
    .map(([museumId, data]) => ({
      museumId,
      museumName: data.name,
      tourCount: data.count,
    }))
    .sort((a, b) => b.tourCount - a.tourCount)
    .slice(0, 10);
}

function computeTopTours(
  events: PartnerEvent[],
): PartnerDashboard["topTours"] {
  const tourCompletions = new Map<
    string,
    { name: string; completions: number; ratings: number[] }
  >();

  for (const e of events.filter(
    (ev) => ev.event === "tour.completed" && ev.tourId,
  )) {
    const existing = tourCompletions.get(e.tourId!) || {
      name: e.tourName || e.tourId!,
      completions: 0,
      ratings: [],
    };
    existing.completions++;
    tourCompletions.set(e.tourId!, existing);
  }

  // Attach ratings
  for (const e of events.filter(
    (ev) => ev.event === "visitor.rating" && ev.tourId && ev.value !== undefined,
  )) {
    const existing = tourCompletions.get(e.tourId!);
    if (existing) {
      existing.ratings.push(e.value!);
    }
  }

  return Array.from(tourCompletions.entries())
    .map(([tourId, data]) => ({
      tourId,
      tourName: data.name,
      completions: data.completions,
      avgRating:
        data.ratings.length > 0
          ? Math.round(
              (data.ratings.reduce((s, v) => s + v, 0) / data.ratings.length) * 10,
            ) / 10
          : 0,
    }))
    .sort((a, b) => b.completions - a.completions)
    .slice(0, 10);
}

// =============================================================================
// FUNNEL ANALYSIS
// =============================================================================

function computeFunnel(events: PartnerEvent[]): PartnerDashboard["funnel"] {
  const embedLoaded = new Set(
    events
      .filter((e) => e.event === "embed.loaded")
      .map((e) => e.visitorId),
  ).size;

  const tourStarted = new Set(
    events
      .filter((e) => e.event === "tour.started")
      .map((e) => e.visitorId),
  ).size;

  const firstStopReached = new Set(
    events
      .filter((e) => e.event === "tour.stop_reached")
      .map((e) => e.visitorId),
  ).size;

  const tourCompleted = new Set(
    events
      .filter((e) => e.event === "tour.completed")
      .map((e) => e.visitorId),
  ).size;

  const conversionRate = embedLoaded > 0 ? tourCompleted / embedLoaded : 0;

  return {
    embedLoaded,
    tourStarted,
    firstStopReached,
    tourCompleted,
    conversionRate: Math.round(conversionRate * 10000) / 10000,
  };
}

// =============================================================================
// TIME HELPERS
// =============================================================================

function generateTimeBuckets(
  start: string,
  end: string,
  granularity: AnalyticsGranularity,
): string[] {
  const buckets: string[] = [];
  let current = new Date(start);
  const endDate = new Date(end);

  while (current < endDate) {
    buckets.push(current.toISOString());
    current = advanceDate(current, granularity);
  }

  return buckets;
}

function getNextBucket(
  bucket: string,
  granularity: AnalyticsGranularity,
): string {
  return advanceDate(new Date(bucket), granularity).toISOString();
}

function advanceDate(date: Date, granularity: AnalyticsGranularity): Date {
  const d = new Date(date);
  switch (granularity) {
    case "hour":
      d.setHours(d.getHours() + 1);
      break;
    case "day":
      d.setDate(d.getDate() + 1);
      break;
    case "week":
      d.setDate(d.getDate() + 7);
      break;
    case "month":
      d.setMonth(d.getMonth() + 1);
      break;
  }
  return d;
}

// =============================================================================
// DASHBOARD FORMATTING
// =============================================================================

/** Format a dashboard as a text report (for CLI / email digests) */
export function formatDashboardReport(dashboard: PartnerDashboard): string {
  const lines: string[] = [];
  const k = dashboard.kpis;

  lines.push("═══════════════════════════════════════════════════════════");
  lines.push(`  PARTNER DASHBOARD: ${dashboard.tenantId}`);
  lines.push(`  Period: ${dashboard.period.start} → ${dashboard.period.end}`);
  lines.push("═══════════════════════════════════════════════════════════");
  lines.push("");
  lines.push("  KEY METRICS");
  lines.push(`    Tours served .......... ${k.totalTours}`);
  lines.push(`    Unique visitors ....... ${k.uniqueVisitors}`);
  lines.push(`    Completion rate ....... ${(k.completionRate * 100).toFixed(1)}%`);
  lines.push(`    Avg engagement ........ ${k.avgEngagement}/100`);
  lines.push(`    Avg duration .......... ${Math.round(k.avgDurationSec / 60)}min`);
  lines.push(`    API calls ............. ${k.totalApiCalls.toLocaleString()}`);
  lines.push(`    Error rate ............ ${(k.errorRate * 100).toFixed(2)}%`);
  lines.push(`    NPS score ............. ${k.npsScore !== null ? k.npsScore.toFixed(1) : "N/A"}`);
  lines.push(`    Revenue ............... $${(k.revenueCents / 100).toFixed(2)}`);
  lines.push("");
  lines.push("  FUNNEL");
  lines.push(`    Embed loaded .......... ${dashboard.funnel.embedLoaded}`);
  lines.push(`    Tour started .......... ${dashboard.funnel.tourStarted}`);
  lines.push(`    First stop reached .... ${dashboard.funnel.firstStopReached}`);
  lines.push(`    Tour completed ........ ${dashboard.funnel.tourCompleted}`);
  lines.push(`    Conversion rate ....... ${(dashboard.funnel.conversionRate * 100).toFixed(2)}%`);

  if (dashboard.topMuseums.length > 0) {
    lines.push("");
    lines.push("  TOP MUSEUMS");
    for (const m of dashboard.topMuseums.slice(0, 5)) {
      lines.push(`    ${m.museumName.padEnd(30)} ${m.tourCount} tours`);
    }
  }

  if (dashboard.topTours.length > 0) {
    lines.push("");
    lines.push("  TOP TOURS");
    for (const t of dashboard.topTours.slice(0, 5)) {
      lines.push(
        `    ${t.tourName.padEnd(30)} ${t.completions} completions  ★${t.avgRating}`,
      );
    }
  }

  lines.push("");
  lines.push("═══════════════════════════════════════════════════════════");

  return lines.join("\n");
}

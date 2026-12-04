/**
 * =============================================================================
 * TOUR QUALITY TRACKER
 * =============================================================================
 *
 * Collects and aggregates engagement metrics at three levels:
 *   1. Per-stop  — time, completion, skip, replay, Q&A, feedback
 *   2. Per-tour  — completion rate, drop-off point, duration, satisfaction
 *   3. Per-museum — popular stops, best guide, peak times
 *
 * Privacy:
 *   - No PII: uses anonymous visitor IDs only
 *   - Individual events expire after 90 days
 *   - Aggregates are kept indefinitely
 *   - All IDs are opaque hashes
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export interface StopMetric {
  stopIndex: number;
  stopTitle: string;
  timeSpentSec: number;
  estimatedTimeSec: number;
  audioCompletionPct: number;
  skipped: boolean;
  replayed: boolean;
  qaTriggered: boolean;
  interactionParticipated: boolean;
  feedback: "loved" | "okay" | "skip" | null;
  walkingTimeSec: number;
  estimatedWalkingSec: number;
}

export interface TourMetric {
  tourId: string;
  visitorId: string;
  museumId: string;
  museumName: string;
  startedAt: string;
  endedAt: string | null;
  totalStops: number;
  completedStops: number;
  dropOffStopIndex: number | null;
  totalDurationSec: number;
  estimatedDurationSec: number;
  qaCount: number;
  interactionPct: number;
  satisfaction: number | null;
  isReturnVisitor: boolean;
  guideCharacter: string;
  language: string;
  socialMode: "solo" | "couple" | "group" | "field_trip";
  stops: StopMetric[];
}

export interface MuseumAggregate {
  museumId: string;
  museumName: string;
  tourCount: number;
  avgCompletionRate: number;
  avgSatisfaction: number;
  avgDurationSec: number;
  mostPopularStops: RankedStop[];
  mostSkippedStops: RankedStop[];
  bestGuideCharacter: string | null;
  bestTourDuration: number | null;
  peakHours: number[];
  returnRate: number;
}

export interface RankedStop {
  title: string;
  score: number;
  tourCount: number;
}

// =============================================================================
// STOP-LEVEL COLLECTION
// =============================================================================

export function createStopMetric(
  stopIndex: number,
  stopTitle: string,
  estimatedTimeSec: number,
  estimatedWalkingSec: number,
): StopMetric {
  return {
    stopIndex,
    stopTitle,
    timeSpentSec: 0,
    estimatedTimeSec,
    audioCompletionPct: 0,
    skipped: false,
    replayed: false,
    qaTriggered: false,
    interactionParticipated: false,
    feedback: null,
    walkingTimeSec: 0,
    estimatedWalkingSec,
  };
}

export function recordStopEngagement(
  metric: StopMetric,
  update: Partial<Pick<StopMetric,
    "timeSpentSec" | "audioCompletionPct" | "skipped" | "replayed" |
    "qaTriggered" | "interactionParticipated" | "feedback" | "walkingTimeSec"
  >>,
): StopMetric {
  return { ...metric, ...update };
}

// =============================================================================
// TOUR-LEVEL COLLECTION
// =============================================================================

export function createTourMetric(params: {
  tourId: string;
  visitorId: string;
  museumId: string;
  museumName: string;
  totalStops: number;
  estimatedDurationSec: number;
  guideCharacter: string;
  language: string;
  socialMode: TourMetric["socialMode"];
  isReturnVisitor: boolean;
}): TourMetric {
  return {
    ...params,
    startedAt: new Date().toISOString(),
    endedAt: null,
    completedStops: 0,
    dropOffStopIndex: null,
    totalDurationSec: 0,
    qaCount: 0,
    interactionPct: 0,
    satisfaction: null,
    stops: [],
  };
}

export function finalizeTourMetric(tour: TourMetric): TourMetric {
  const endedAt = new Date().toISOString();
  const completedStops = tour.stops.filter((s) => !s.skipped).length;
  const didComplete = completedStops === tour.totalStops;
  const dropOffStopIndex = didComplete
    ? null
    : tour.stops.findIndex((s) => s.skipped || s.audioCompletionPct < 10);
  const qaCount = tour.stops.filter((s) => s.qaTriggered).length;
  const interactable = tour.stops.length;
  const participated = tour.stops.filter((s) => s.interactionParticipated).length;
  const interactionPct = interactable > 0 ? Math.round((participated / interactable) * 100) : 0;
  const totalDurationSec = tour.stops.reduce(
    (sum, s) => sum + s.timeSpentSec + s.walkingTimeSec,
    0,
  );

  return {
    ...tour,
    endedAt,
    completedStops,
    dropOffStopIndex: dropOffStopIndex !== null && dropOffStopIndex >= 0 ? dropOffStopIndex : null,
    totalDurationSec,
    qaCount,
    interactionPct,
  };
}

// =============================================================================
// DERIVED METRICS
// =============================================================================

export function completionRate(tour: TourMetric): number {
  if (tour.totalStops === 0) return 0;
  return Math.round((tour.completedStops / tour.totalStops) * 100);
}

export function skipRate(stops: StopMetric[]): number {
  if (stops.length === 0) return 0;
  const skipped = stops.filter((s) => s.skipped).length;
  return Math.round((skipped / stops.length) * 100);
}

export function avgAudioCompletion(stops: StopMetric[]): number {
  if (stops.length === 0) return 0;
  const total = stops.reduce((sum, s) => sum + s.audioCompletionPct, 0);
  return Math.round(total / stops.length);
}

export function replayRate(stops: StopMetric[]): number {
  if (stops.length === 0) return 0;
  const replayed = stops.filter((s) => s.replayed).length;
  return Math.round((replayed / stops.length) * 100);
}

export function qaRate(stops: StopMetric[]): number {
  if (stops.length === 0) return 0;
  const asked = stops.filter((s) => s.qaTriggered).length;
  return Math.round((asked / stops.length) * 100);
}

export function durationAccuracy(tour: TourMetric): number {
  if (tour.estimatedDurationSec === 0) return 0;
  return Math.round((tour.totalDurationSec / tour.estimatedDurationSec) * 100);
}

// =============================================================================
// MUSEUM-LEVEL AGGREGATION
// =============================================================================

export function aggregateMuseumMetrics(
  museumId: string,
  museumName: string,
  tours: TourMetric[],
): MuseumAggregate {
  if (tours.length === 0) {
    return {
      museumId,
      museumName,
      tourCount: 0,
      avgCompletionRate: 0,
      avgSatisfaction: 0,
      avgDurationSec: 0,
      mostPopularStops: [],
      mostSkippedStops: [],
      bestGuideCharacter: null,
      bestTourDuration: null,
      peakHours: [],
      returnRate: 0,
    };
  }

  const completionRates = tours.map(completionRate);
  const avgCompletion = Math.round(
    completionRates.reduce((a, b) => a + b, 0) / completionRates.length,
  );

  const ratedTours = tours.filter((t) => t.satisfaction !== null);
  const avgSatisfaction = ratedTours.length > 0
    ? Math.round((ratedTours.reduce((s, t) => s + (t.satisfaction || 0), 0) / ratedTours.length) * 10) / 10
    : 0;

  const avgDuration = Math.round(
    tours.reduce((s, t) => s + t.totalDurationSec, 0) / tours.length,
  );

  const stopScores = new Map<string, { timeTotal: number; replayCount: number; count: number }>();
  const skipCounts = new Map<string, { skipped: number; count: number }>();

  for (const tour of tours) {
    for (const stop of tour.stops) {
      const key = stop.stopTitle;

      const existing = stopScores.get(key) || { timeTotal: 0, replayCount: 0, count: 0 };
      existing.timeTotal += stop.timeSpentSec;
      existing.replayCount += stop.replayed ? 1 : 0;
      existing.count++;
      stopScores.set(key, existing);

      const skipEntry = skipCounts.get(key) || { skipped: 0, count: 0 };
      skipEntry.skipped += stop.skipped ? 1 : 0;
      skipEntry.count++;
      skipCounts.set(key, skipEntry);
    }
  }

  const mostPopularStops: RankedStop[] = [...stopScores.entries()]
    .map(([title, data]) => ({
      title,
      score: Math.round((data.timeTotal / data.count) + (data.replayCount / data.count) * 100),
      tourCount: data.count,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  const mostSkippedStops: RankedStop[] = [...skipCounts.entries()]
    .map(([title, data]) => ({
      title,
      score: data.count > 0 ? Math.round((data.skipped / data.count) * 100) : 0,
      tourCount: data.count,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  const guideCounts = new Map<string, { completionSum: number; count: number }>();
  for (const tour of tours) {
    const existing = guideCounts.get(tour.guideCharacter) || { completionSum: 0, count: 0 };
    existing.completionSum += completionRate(tour);
    existing.count++;
    guideCounts.set(tour.guideCharacter, existing);
  }
  let bestGuide: string | null = null;
  let bestGuideScore = 0;
  for (const [guide, data] of guideCounts) {
    const avg = data.completionSum / data.count;
    if (avg > bestGuideScore) {
      bestGuideScore = avg;
      bestGuide = guide;
    }
  }

  const hourCounts = new Map<number, number>();
  for (const tour of tours) {
    const hour = new Date(tour.startedAt).getHours();
    hourCounts.set(hour, (hourCounts.get(hour) || 0) + 1);
  }
  const peakHours = [...hourCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([h]) => h);

  const returnVisitors = tours.filter((t) => t.isReturnVisitor).length;
  const returnRate = Math.round((returnVisitors / tours.length) * 100);

  const durationBuckets = new Map<number, number>();
  for (const tour of tours) {
    const bucket = Math.round(tour.totalDurationSec / 300) * 300;
    const cr = completionRate(tour);
    const existing = durationBuckets.get(bucket) || 0;
    durationBuckets.set(bucket, existing + cr);
  }

  return {
    museumId,
    museumName,
    tourCount: tours.length,
    avgCompletionRate: avgCompletion,
    avgSatisfaction,
    avgDurationSec: avgDuration,
    mostPopularStops,
    mostSkippedStops,
    bestGuideCharacter: bestGuide,
    bestTourDuration: avgDuration,
    peakHours,
    returnRate,
  };
}

// =============================================================================
// PRIVACY UTILITIES
// =============================================================================

export function anonymizeEvent(event: Record<string, unknown>): Record<string, unknown> {
  const PII_FIELDS = ["email", "name", "phone", "address", "ip", "user_agent", "device_id", "location"];
  const cleaned = { ...event };
  for (const field of PII_FIELDS) {
    if (field in cleaned) {
      delete cleaned[field];
    }
  }
  return cleaned;
}

export function isExpired(timestamp: string, retentionDays: number = 90): boolean {
  const eventDate = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - eventDate.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  return diffDays > retentionDays;
}

export function gdprCleanup(
  events: Array<{ timestamp: string; [key: string]: unknown }>,
  retentionDays: number = 90,
): Array<{ timestamp: string; [key: string]: unknown }> {
  return events.filter((e) => !isExpired(e.timestamp, retentionDays));
}

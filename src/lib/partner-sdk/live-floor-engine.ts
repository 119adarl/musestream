/**
 * =============================================================================
 * LIVE FLOOR ENGINE — Real-time museum floor view for partner directors
 * =============================================================================
 *
 * Provides the real-time data layer for "opening weekend mode":
 *
 *   1. GALLERY HEAT MAP — How many visitors are in each gallery right now
 *   2. DROP-OFF CLIFF   — Exactly which stop loses people, with severity
 *   3. REAL-TIME NPS     — Live sentiment from post-tour and in-tour ratings
 *   4. ACTIONABLE ALERTS — "Gallery 204 has 0% completion — 3 visitors
 *                           reported the Calder mobile was removed for conservation"
 *
 * Data lifecycle:
 *   - Events flow in from visitor sessions (heartbeats, stop arrivals, etc.)
 *   - Engine aggregates into per-gallery presence, per-stop funnels, NPS buckets
 *   - Dashboard polls /api/partner/floor every 10-30s for live snapshot
 *   - Alerts fire when thresholds are breached
 *
 * =============================================================================
 */

// =============================================================================
// TYPES — VISITOR SESSION
// =============================================================================

/** A live visitor session on the museum floor */
export interface LiveVisitorSession {
  /** Anonymized visitor ID */
  visitorId: string;
  /** Museum ID */
  museumId: string;
  /** Tour ID (if on a tour) */
  tourId: string;
  /** Current gallery/section the visitor is in */
  currentGallery: string;
  /** Current stop index (0-based) */
  currentStopIndex: number;
  /** Current stop title */
  currentStopTitle: string;
  /** Total stops in tour */
  totalStops: number;
  /** Tour start timestamp */
  startedAt: string;
  /** Last heartbeat timestamp */
  lastHeartbeatAt: string;
  /** Stops visited so far (ordered) */
  stopsVisited: number[];
  /** Last stop the visitor rated (if any) */
  lastRating?: number;
  /** Whether this session is still active */
  active: boolean;
}

/** A visitor event that flows into the engine */
export interface FloorEvent {
  type: FloorEventType;
  visitorId: string;
  museumId: string;
  tourId: string;
  timestamp: string;
  /** Gallery/section identifier */
  gallery?: string;
  /** Stop index (0-based) */
  stopIndex?: number;
  /** Stop title */
  stopTitle?: string;
  /** Total stops */
  totalStops?: number;
  /** Rating value (1-10 NPS, or 1-5 star) */
  rating?: number;
  /** Feedback text */
  feedback?: string;
  /** Report data */
  report?: {
    issueType: string;
    description: string;
  };
}

export type FloorEventType =
  | "session_start"
  | "stop_arrived"
  | "stop_completed"
  | "stop_skipped"
  | "tour_completed"
  | "tour_abandoned"
  | "rating_submitted"
  | "issue_reported"
  | "heartbeat";

// =============================================================================
// TYPES — FLOOR SNAPSHOT
// =============================================================================

/** Gallery-level presence data */
export interface GalleryPresence {
  /** Gallery/section identifier */
  galleryId: string;
  /** Number of active visitors in this gallery right now */
  activeVisitors: number;
  /** Heat level (derived from relative traffic) */
  heatLevel: "cold" | "warm" | "hot" | "packed";
  /** Visitors in the last 30 minutes */
  visitorsLast30min: number;
  /** Average time spent in this gallery (seconds) */
  avgDwellTimeSec: number;
  /** Stop titles currently being viewed in this gallery */
  activeStopTitles: string[];
}

/** Per-stop funnel data for drop-off analysis */
export interface StopFunnelEntry {
  /** Stop index (0-based) */
  stopIndex: number;
  /** Stop title */
  stopTitle: string;
  /** Gallery this stop is in */
  gallery: string;
  /** Number of visitors who reached this stop */
  reached: number;
  /** Number who completed (moved to next or finished tour) */
  completed: number;
  /** Number who skipped */
  skipped: number;
  /** Number who abandoned the tour at this stop */
  abandoned: number;
  /** Drop-off rate: (abandoned + skipped) / reached */
  dropOffRate: number;
  /** Whether this stop is a "cliff" (significantly higher drop-off than average) */
  isCliff: boolean;
  /** Average rating at this stop (if any) */
  avgRating: number | null;
  /** Average dwell time in seconds */
  avgDwellTimeSec: number;
}

/** Real-time NPS data */
export interface LiveNPSData {
  /** Total responses in the current window */
  totalResponses: number;
  /** Current NPS score (-100 to 100) */
  npsScore: number;
  /** Promoters (9-10) count */
  promoters: number;
  /** Passives (7-8) count */
  passives: number;
  /** Detractors (0-6) count */
  detractors: number;
  /** Recent sentiment keywords (extracted from feedback) */
  topPositiveKeywords: string[];
  /** Recent negative keywords */
  topNegativeKeywords: string[];
  /** Trend vs previous window */
  trend: "improving" | "stable" | "declining";
  /** NPS by stop (to identify which stops delight vs frustrate) */
  npsByStop: Array<{ stopIndex: number; stopTitle: string; nps: number; responses: number }>;
}

/** Actionable alert for the museum director */
export interface FloorAlert {
  /** Unique alert ID */
  id: string;
  /** Severity */
  severity: "info" | "warning" | "critical";
  /** Alert type */
  type: FloorAlertType;
  /** Human-readable title */
  title: string;
  /** Detailed description */
  description: string;
  /** Gallery affected (if specific) */
  gallery?: string;
  /** Stop affected (if specific) */
  stopIndex?: number;
  /** When the alert was created */
  createdAt: string;
  /** Whether the alert has been acknowledged */
  acknowledged: boolean;
  /** Recommended action */
  suggestedAction?: string;
}

export type FloorAlertType =
  | "gallery_zero_completion"
  | "stop_cliff"
  | "nps_drop"
  | "exhibit_reported_missing"
  | "gallery_overcrowded"
  | "tour_abandonment_spike"
  | "no_active_visitors"
  | "visitor_stuck";

/** Complete floor snapshot for the dashboard */
export interface FloorSnapshot {
  /** Museum ID */
  museumId: string;
  /** When this snapshot was generated */
  generatedAt: string;
  /** Total active visitors right now */
  totalActiveVisitors: number;
  /** Total tours started today */
  totalToursToday: number;
  /** Total tours completed today */
  totalCompletedToday: number;
  /** Completion rate today */
  completionRateToday: number;
  /** Gallery heat map data */
  galleryPresence: GalleryPresence[];
  /** Stop funnel (drop-off cliff analysis) */
  stopFunnel: StopFunnelEntry[];
  /** Live NPS data */
  nps: LiveNPSData;
  /** Active alerts */
  alerts: FloorAlert[];
  /** Polling interval recommendation (ms) */
  recommendedPollIntervalMs: number;
}

// =============================================================================
// IN-MEMORY STORE
// =============================================================================

/** Visitor sessions keyed by visitorId */
const sessionStore = new Map<string, LiveVisitorSession>();

/** Events log for aggregation (rolling window, capped at 10K events per museum) */
const eventLog = new Map<string, FloorEvent[]>();

/** Alerts store */
const alertStore = new Map<string, FloorAlert[]>();

/** Stop-level dwell times: museum -> stop index -> durations (seconds) */
const dwellTimes = new Map<string, Map<number, number[]>>();

/** Per-stop ratings: museum -> stop index -> ratings */
const stopRatings = new Map<string, Map<number, number[]>>();

const MAX_EVENTS_PER_MUSEUM = 10000;
const SESSION_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes of no heartbeat = inactive

// =============================================================================
// EVENT INGESTION
// =============================================================================

/**
 * Ingest a floor event from a visitor session.
 * This is the primary entry point for all real-time data.
 */
export function ingestFloorEvent(event: FloorEvent): void {
  // Store event
  const events = eventLog.get(event.museumId) || [];
  events.push(event);
  // Cap at MAX
  if (events.length > MAX_EVENTS_PER_MUSEUM) {
    events.splice(0, events.length - MAX_EVENTS_PER_MUSEUM);
  }
  eventLog.set(event.museumId, events);

  // Update session
  switch (event.type) {
    case "session_start":
      sessionStore.set(event.visitorId, {
        visitorId: event.visitorId,
        museumId: event.museumId,
        tourId: event.tourId,
        currentGallery: event.gallery || "unknown",
        currentStopIndex: 0,
        currentStopTitle: event.stopTitle || "",
        totalStops: event.totalStops || 0,
        startedAt: event.timestamp,
        lastHeartbeatAt: event.timestamp,
        stopsVisited: [],
        active: true,
      });
      break;

    case "stop_arrived":
    case "stop_completed": {
      const session = sessionStore.get(event.visitorId);
      if (session) {
        session.currentGallery = event.gallery || session.currentGallery;
        session.currentStopIndex = event.stopIndex ?? session.currentStopIndex;
        session.currentStopTitle = event.stopTitle || session.currentStopTitle;
        session.lastHeartbeatAt = event.timestamp;
        if (event.stopIndex !== undefined && !session.stopsVisited.includes(event.stopIndex)) {
          session.stopsVisited.push(event.stopIndex);
        }
        // Track dwell time
        if (event.type === "stop_completed" && event.stopIndex !== undefined) {
          const museumDwell = dwellTimes.get(event.museumId) || new Map();
          const stopDwells = museumDwell.get(event.stopIndex) || [];
          // Estimate dwell from event timestamp - session start or last stop
          const lastEventTime = events
            .filter(e => e.visitorId === event.visitorId && e.type === "stop_arrived" && e.stopIndex === event.stopIndex)
            .at(-1)?.timestamp;
          if (lastEventTime) {
            const dwell = (new Date(event.timestamp).getTime() - new Date(lastEventTime).getTime()) / 1000;
            if (dwell > 0 && dwell < 3600) stopDwells.push(dwell);
          }
          museumDwell.set(event.stopIndex, stopDwells);
          dwellTimes.set(event.museumId, museumDwell);
        }
      }
      break;
    }

    case "stop_skipped": {
      const session = sessionStore.get(event.visitorId);
      if (session) {
        session.lastHeartbeatAt = event.timestamp;
      }
      break;
    }

    case "tour_completed":
    case "tour_abandoned": {
      const session = sessionStore.get(event.visitorId);
      if (session) {
        session.active = false;
        session.lastHeartbeatAt = event.timestamp;
      }
      break;
    }

    case "rating_submitted": {
      const session = sessionStore.get(event.visitorId);
      if (session && event.rating !== undefined) {
        session.lastRating = event.rating;
      }
      // Track per-stop rating
      if (event.rating !== undefined && event.stopIndex !== undefined) {
        const museumRatings = stopRatings.get(event.museumId) || new Map();
        const ratings = museumRatings.get(event.stopIndex) || [];
        ratings.push(event.rating);
        museumRatings.set(event.stopIndex, ratings);
        stopRatings.set(event.museumId, museumRatings);
      }
      break;
    }

    case "issue_reported":
      checkAndCreateAlert(event);
      break;

    case "heartbeat": {
      const session = sessionStore.get(event.visitorId);
      if (session) {
        session.lastHeartbeatAt = event.timestamp;
        if (event.gallery) session.currentGallery = event.gallery;
      }
      break;
    }
  }
}

// =============================================================================
// SNAPSHOT BUILDER
// =============================================================================

/**
 * Build a complete floor snapshot for a museum.
 * This is polled by the partner dashboard every 10-30 seconds.
 */
export function buildFloorSnapshot(museumId: string): FloorSnapshot {
  const now = new Date();
  const nowStr = now.toISOString();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();

  // Expire stale sessions
  expireStaleSessions(now.getTime());

  // Get all sessions for this museum
  const allSessions = Array.from(sessionStore.values()).filter(s => s.museumId === museumId);
  const activeSessions = allSessions.filter(s => s.active);

  // Get all events for today
  const events = (eventLog.get(museumId) || []).filter(e => e.timestamp >= todayStart);

  // Build gallery presence
  const galleryPresence = buildGalleryPresence(activeSessions, events, now);

  // Build stop funnel
  const stopFunnel = buildStopFunnel(events, museumId);

  // Build NPS
  const nps = buildLiveNPS(events, museumId);

  // Build alerts
  const alerts = buildAlerts(museumId, galleryPresence, stopFunnel, nps, activeSessions, events);

  // Tour counts
  const toursStarted = events.filter(e => e.type === "session_start").length;
  const toursCompleted = events.filter(e => e.type === "tour_completed").length;

  return {
    museumId,
    generatedAt: nowStr,
    totalActiveVisitors: activeSessions.length,
    totalToursToday: toursStarted,
    totalCompletedToday: toursCompleted,
    completionRateToday: toursStarted > 0 ? Math.round((toursCompleted / toursStarted) * 100) / 100 : 0,
    galleryPresence,
    stopFunnel,
    nps,
    alerts,
    recommendedPollIntervalMs: activeSessions.length > 20 ? 10000 : 30000,
  };
}

// =============================================================================
// GALLERY PRESENCE (HEAT MAP)
// =============================================================================

function buildGalleryPresence(
  activeSessions: LiveVisitorSession[],
  events: FloorEvent[],
  now: Date,
): GalleryPresence[] {
  const galleryMap = new Map<string, {
    activeVisitors: Set<string>;
    last30min: Set<string>;
    dwellTimes: number[];
    stopTitles: Set<string>;
  }>();

  const thirtyMinAgo = new Date(now.getTime() - 30 * 60 * 1000).toISOString();

  // Count active visitors per gallery
  for (const session of activeSessions) {
    const gallery = session.currentGallery;
    const data = galleryMap.get(gallery) || {
      activeVisitors: new Set(),
      last30min: new Set(),
      dwellTimes: [],
      stopTitles: new Set(),
    };
    data.activeVisitors.add(session.visitorId);
    data.stopTitles.add(session.currentStopTitle);
    galleryMap.set(gallery, data);
  }

  // Count visitors in last 30 minutes from events
  for (const event of events) {
    if (event.timestamp >= thirtyMinAgo && event.gallery) {
      const data = galleryMap.get(event.gallery) || {
        activeVisitors: new Set(),
        last30min: new Set(),
        dwellTimes: [],
        stopTitles: new Set(),
      };
      data.last30min.add(event.visitorId);
      galleryMap.set(event.gallery, data);
    }
  }

  const totalActive = activeSessions.length || 1;

  return Array.from(galleryMap.entries())
    .map(([galleryId, data]) => {
      const activeCount = data.activeVisitors.size;
      const ratio = activeCount / totalActive;
      const heatLevel: GalleryPresence["heatLevel"] =
        ratio >= 0.3 ? "packed" :
        ratio >= 0.15 ? "hot" :
        activeCount > 0 ? "warm" : "cold";

      return {
        galleryId,
        activeVisitors: activeCount,
        heatLevel,
        visitorsLast30min: data.last30min.size,
        avgDwellTimeSec: data.dwellTimes.length > 0
          ? Math.round(data.dwellTimes.reduce((s, v) => s + v, 0) / data.dwellTimes.length)
          : 0,
        activeStopTitles: Array.from(data.stopTitles),
      };
    })
    .sort((a, b) => b.activeVisitors - a.activeVisitors);
}

// =============================================================================
// STOP FUNNEL (DROP-OFF CLIFF)
// =============================================================================

function buildStopFunnel(events: FloorEvent[], museumId: string): StopFunnelEntry[] {
  // Group events by stop index
  const stopData = new Map<number, {
    title: string;
    gallery: string;
    reached: Set<string>;
    completed: Set<string>;
    skipped: Set<string>;
    abandoned: Set<string>;
  }>();

  for (const event of events) {
    if (event.stopIndex === undefined) continue;
    const idx = event.stopIndex;
    const data = stopData.get(idx) || {
      title: event.stopTitle || `Stop ${idx + 1}`,
      gallery: event.gallery || "unknown",
      reached: new Set(),
      completed: new Set(),
      skipped: new Set(),
      abandoned: new Set(),
    };
    if (event.stopTitle) data.title = event.stopTitle;
    if (event.gallery) data.gallery = event.gallery;

    switch (event.type) {
      case "stop_arrived":
        data.reached.add(event.visitorId);
        break;
      case "stop_completed":
        data.reached.add(event.visitorId);
        data.completed.add(event.visitorId);
        break;
      case "stop_skipped":
        data.reached.add(event.visitorId);
        data.skipped.add(event.visitorId);
        break;
      case "tour_abandoned":
        data.abandoned.add(event.visitorId);
        break;
    }

    stopData.set(idx, data);
  }

  const funnel: StopFunnelEntry[] = [];
  const museumDwell = dwellTimes.get(museumId);
  const museumStopRatings = stopRatings.get(museumId);

  for (const [stopIndex, data] of Array.from(stopData.entries()).sort((a, b) => a[0] - b[0])) {
    const reached = data.reached.size;
    const completed = data.completed.size;
    const skipped = data.skipped.size;
    const abandoned = data.abandoned.size;
    const dropOffRate = reached > 0 ? (abandoned + skipped) / reached : 0;

    // Dwell time
    const stopDwells = museumDwell?.get(stopIndex) || [];
    const avgDwell = stopDwells.length > 0
      ? Math.round(stopDwells.reduce((s, v) => s + v, 0) / stopDwells.length)
      : 0;

    // Ratings
    const ratings = museumStopRatings?.get(stopIndex) || [];
    const avgRating = ratings.length > 0
      ? Math.round((ratings.reduce((s, v) => s + v, 0) / ratings.length) * 10) / 10
      : null;

    funnel.push({
      stopIndex,
      stopTitle: data.title,
      gallery: data.gallery,
      reached,
      completed,
      skipped,
      abandoned,
      dropOffRate: Math.round(dropOffRate * 100) / 100,
      isCliff: false, // calculated below
      avgRating,
      avgDwellTimeSec: avgDwell,
    });
  }

  // Mark cliffs: stops with drop-off rate > 1.5x the average
  if (funnel.length > 1) {
    const avgDropOff = funnel.reduce((s, f) => s + f.dropOffRate, 0) / funnel.length;
    const cliffThreshold = Math.max(avgDropOff * 1.5, 0.3); // at least 30%
    for (const entry of funnel) {
      entry.isCliff = entry.dropOffRate > cliffThreshold && entry.reached >= 3;
    }
  }

  return funnel;
}

// =============================================================================
// LIVE NPS
// =============================================================================

function buildLiveNPS(events: FloorEvent[], museumId: string): LiveNPSData {
  const ratingEvents = events.filter(e => e.type === "rating_submitted" && e.rating !== undefined);

  if (ratingEvents.length === 0) {
    return {
      totalResponses: 0,
      npsScore: 0,
      promoters: 0,
      passives: 0,
      detractors: 0,
      topPositiveKeywords: [],
      topNegativeKeywords: [],
      trend: "stable",
      npsByStop: [],
    };
  }

  let promoters = 0;
  let passives = 0;
  let detractors = 0;

  for (const event of ratingEvents) {
    const r = event.rating!;
    if (r >= 9) promoters++;
    else if (r >= 7) passives++;
    else detractors++;
  }

  const total = ratingEvents.length;
  const npsScore = total > 0
    ? Math.round(((promoters - detractors) / total) * 100)
    : 0;

  // Extract keywords from feedback
  const positiveKeywords = new Map<string, number>();
  const negativeKeywords = new Map<string, number>();
  const POSITIVE_WORDS = ["amazing", "beautiful", "loved", "wonderful", "great", "fascinating", "excellent", "moving", "incredible", "fun"];
  const NEGATIVE_WORDS = ["confusing", "boring", "lost", "broken", "missing", "long", "slow", "unclear", "disappointing", "removed"];

  for (const event of ratingEvents) {
    if (!event.feedback) continue;
    const words = event.feedback.toLowerCase().split(/\s+/);
    const isPositive = (event.rating ?? 0) >= 7;
    const map = isPositive ? positiveKeywords : negativeKeywords;
    const wordList = isPositive ? POSITIVE_WORDS : NEGATIVE_WORDS;
    for (const word of words) {
      if (wordList.includes(word)) {
        map.set(word, (map.get(word) || 0) + 1);
      }
    }
  }

  // Trend: compare first half vs second half of ratings
  const mid = Math.floor(ratingEvents.length / 2);
  const firstHalf = ratingEvents.slice(0, mid);
  const secondHalf = ratingEvents.slice(mid);
  const firstAvg = firstHalf.length > 0
    ? firstHalf.reduce((s, e) => s + (e.rating || 0), 0) / firstHalf.length
    : 0;
  const secondAvg = secondHalf.length > 0
    ? secondHalf.reduce((s, e) => s + (e.rating || 0), 0) / secondHalf.length
    : 0;
  const trend: LiveNPSData["trend"] =
    secondAvg > firstAvg + 0.5 ? "improving" :
    secondAvg < firstAvg - 0.5 ? "declining" : "stable";

  // NPS by stop
  const stopNPS = new Map<number, { title: string; ratings: number[] }>();
  for (const event of ratingEvents) {
    if (event.stopIndex === undefined) continue;
    const data = stopNPS.get(event.stopIndex) || { title: event.stopTitle || `Stop ${event.stopIndex + 1}`, ratings: [] };
    data.ratings.push(event.rating!);
    stopNPS.set(event.stopIndex, data);
  }

  const npsByStop = Array.from(stopNPS.entries()).map(([stopIndex, data]) => {
    let p = 0, d = 0;
    for (const r of data.ratings) {
      if (r >= 9) p++;
      else if (r < 7) d++;
    }
    return {
      stopIndex,
      stopTitle: data.title,
      nps: data.ratings.length > 0 ? Math.round(((p - d) / data.ratings.length) * 100) : 0,
      responses: data.ratings.length,
    };
  });

  return {
    totalResponses: total,
    npsScore,
    promoters,
    passives,
    detractors,
    topPositiveKeywords: Array.from(positiveKeywords.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([word]) => word),
    topNegativeKeywords: Array.from(negativeKeywords.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([word]) => word),
    trend,
    npsByStop,
  };
}

// =============================================================================
// ALERTS
// =============================================================================

function buildAlerts(
  museumId: string,
  galleries: GalleryPresence[],
  stopFunnel: StopFunnelEntry[],
  nps: LiveNPSData,
  activeSessions: LiveVisitorSession[],
  events: FloorEvent[],
): FloorAlert[] {
  const existing = alertStore.get(museumId) || [];
  const newAlerts: FloorAlert[] = [];

  // 1. Gallery with 0% completion
  for (const stop of stopFunnel) {
    if (stop.reached >= 3 && stop.completed === 0) {
      const alertId = `gallery_zero_${museumId}_${stop.gallery}_${stop.stopIndex}`;
      if (!existing.find(a => a.id === alertId)) {
        newAlerts.push({
          id: alertId,
          severity: "critical",
          type: "gallery_zero_completion",
          title: `0% completion at "${stop.stopTitle}"`,
          description: `${stop.reached} visitors reached this stop but none completed it. ${stop.abandoned} abandoned their tour here.`,
          gallery: stop.gallery,
          stopIndex: stop.stopIndex,
          createdAt: new Date().toISOString(),
          acknowledged: false,
          suggestedAction: "Check if the exhibit is still in place or if signage is confusing visitors.",
        });
      }
    }
  }

  // 2. Drop-off cliffs
  for (const stop of stopFunnel) {
    if (stop.isCliff) {
      const alertId = `cliff_${museumId}_${stop.stopIndex}`;
      if (!existing.find(a => a.id === alertId)) {
        newAlerts.push({
          id: alertId,
          severity: "warning",
          type: "stop_cliff",
          title: `Drop-off cliff at stop ${stop.stopIndex + 1}: "${stop.stopTitle}"`,
          description: `${Math.round(stop.dropOffRate * 100)}% of visitors drop off here (${stop.abandoned} abandoned, ${stop.skipped} skipped out of ${stop.reached} reached).`,
          gallery: stop.gallery,
          stopIndex: stop.stopIndex,
          createdAt: new Date().toISOString(),
          acknowledged: false,
          suggestedAction: "Review narration quality, walking directions, and exhibit visibility for this stop.",
        });
      }
    }
  }

  // 3. NPS drop below threshold
  if (nps.totalResponses >= 5 && nps.npsScore < 0) {
    const alertId = `nps_negative_${museumId}`;
    if (!existing.find(a => a.id === alertId)) {
      newAlerts.push({
        id: alertId,
        severity: "critical",
        type: "nps_drop",
        title: "NPS is negative",
        description: `Current NPS: ${nps.npsScore}. ${nps.detractors} detractors vs ${nps.promoters} promoters out of ${nps.totalResponses} responses.${nps.topNegativeKeywords.length > 0 ? ` Top complaints: ${nps.topNegativeKeywords.join(", ")}.` : ""}`,
        createdAt: new Date().toISOString(),
        acknowledged: false,
        suggestedAction: "Review negative feedback themes and address content quality issues.",
      });
    }
  }

  // 4. Exhibit reported missing/removed
  const issueReports = events.filter(e => e.type === "issue_reported");
  const reportsByStop = new Map<number, FloorEvent[]>();
  for (const report of issueReports) {
    if (report.stopIndex !== undefined) {
      const list = reportsByStop.get(report.stopIndex) || [];
      list.push(report);
      reportsByStop.set(report.stopIndex, list);
    }
  }
  for (const [stopIndex, reports] of reportsByStop) {
    if (reports.length >= 2) { // 2+ reports about the same stop
      const alertId = `exhibit_reported_${museumId}_${stopIndex}`;
      if (!existing.find(a => a.id === alertId)) {
        const stopTitle = reports[0].stopTitle || `Stop ${stopIndex + 1}`;
        const descriptions = reports
          .filter(r => r.report?.description)
          .map(r => r.report!.description);
        newAlerts.push({
          id: alertId,
          severity: "critical",
          type: "exhibit_reported_missing",
          title: `${reports.length} visitors reported issue at "${stopTitle}"`,
          description: `Multiple visitors flagged a problem at stop ${stopIndex + 1} (${reports[0].gallery || "unknown gallery"}).${descriptions.length > 0 ? ` Reports: "${descriptions[0]}"` : ""}`,
          gallery: reports[0].gallery,
          stopIndex,
          createdAt: new Date().toISOString(),
          acknowledged: false,
          suggestedAction: `Verify "${stopTitle}" is in place. Consider temporarily removing this stop from tours.`,
        });
      }
    }
  }

  // 5. Gallery overcrowded
  for (const gallery of galleries) {
    if (gallery.heatLevel === "packed" && gallery.activeVisitors >= 10) {
      const alertId = `overcrowded_${museumId}_${gallery.galleryId}`;
      if (!existing.find(a => a.id === alertId)) {
        newAlerts.push({
          id: alertId,
          severity: "warning",
          type: "gallery_overcrowded",
          title: `Gallery "${gallery.galleryId}" is packed`,
          description: `${gallery.activeVisitors} MuseStream visitors in this gallery right now, plus non-MuseStream visitors.`,
          gallery: gallery.galleryId,
          createdAt: new Date().toISOString(),
          acknowledged: false,
          suggestedAction: "Consider rerouting new tours through alternate galleries.",
        });
      }
    }
  }

  // 6. Tour abandonment spike (>50% of tours today abandoned)
  const started = events.filter(e => e.type === "session_start").length;
  const abandoned = events.filter(e => e.type === "tour_abandoned").length;
  if (started >= 5 && abandoned / started > 0.5) {
    const alertId = `abandonment_spike_${museumId}`;
    if (!existing.find(a => a.id === alertId)) {
      newAlerts.push({
        id: alertId,
        severity: "critical",
        type: "tour_abandonment_spike",
        title: "High tour abandonment rate",
        description: `${abandoned} of ${started} tours abandoned today (${Math.round((abandoned / started) * 100)}%). Expected: <30%.`,
        createdAt: new Date().toISOString(),
        acknowledged: false,
        suggestedAction: "Check connectivity, tour pacing, and whether galleries are accessible.",
      });
    }
  }

  // Merge new alerts with existing
  const allAlerts = [...existing, ...newAlerts];
  alertStore.set(museumId, allAlerts);

  // Return only unacknowledged alerts, sorted by severity
  const severityOrder = { critical: 0, warning: 1, info: 2 };
  return allAlerts
    .filter(a => !a.acknowledged)
    .sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
}

function checkAndCreateAlert(event: FloorEvent): void {
  // Issue reports are accumulated and checked in buildAlerts
  // No immediate alert needed
}

/**
 * Acknowledge an alert (dismiss it from the dashboard).
 */
export function acknowledgeAlert(museumId: string, alertId: string): boolean {
  const alerts = alertStore.get(museumId) || [];
  const alert = alerts.find(a => a.id === alertId);
  if (alert) {
    alert.acknowledged = true;
    return true;
  }
  return false;
}

// =============================================================================
// SESSION MANAGEMENT
// =============================================================================

function expireStaleSessions(nowMs: number): void {
  for (const [visitorId, session] of sessionStore) {
    if (session.active) {
      const lastHeart = new Date(session.lastHeartbeatAt).getTime();
      if (nowMs - lastHeart > SESSION_TIMEOUT_MS) {
        session.active = false;
      }
    }
  }
}

/**
 * Get active session count for a museum.
 */
export function getActiveSessionCount(museumId: string): number {
  expireStaleSessions(Date.now());
  return Array.from(sessionStore.values())
    .filter(s => s.museumId === museumId && s.active)
    .length;
}

// =============================================================================
// RESET (for testing)
// =============================================================================

export function _resetFloorStore(): void {
  sessionStore.clear();
  eventLog.clear();
  alertStore.clear();
  dwellTimes.clear();
  stopRatings.clear();
}

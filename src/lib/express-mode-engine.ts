/**
 * =============================================================================
 * EXPRESS MODE ENGINE — "Museum closing in 20 minutes" adaptive tour
 * =============================================================================
 *
 * Detects closing time, builds an ultra-compressed micro-tour of the best
 * nearby stops, generates 15-second highlight narration, and optimizes
 * wayfinding for zero backtracking.
 *
 * Four systems:
 *
 *   1. CLOSING DETECTION  — Museum operating hours + time-of-day awareness
 *   2. NEARBY SHORTLIST   — "Best N things near you" ranked by fame × proximity
 *   3. COMPRESSED NARRATION — 15-second highlight-only scripts
 *   4. SPEED WAYFINDING   — Backtrack-free path with time estimates
 *
 * =============================================================================
 */

import type { Language } from "./i18n/languages";
import { langRecord } from "./i18n/languages";
import type { MuseumInfo, MuseumSection } from "./museum-data";
import type { VisitPlanStop, TourStopNarrative } from "@/types/tour";

// =============================================================================
// 1. MUSEUM OPERATING HOURS
// =============================================================================

/** Day-of-week schedule */
export type DaySchedule =
  | {
      open: string;   // "10:00" (24h format)
      close: string;  // "17:00"
      closed?: false;
    }
  | { closed: true };

export interface MuseumHours {
  museumId: string;
  timezone: string; // IANA timezone, e.g. "America/Chicago"
  /** Schedule by day: 0=Sun, 1=Mon, ..., 6=Sat */
  schedule: Record<number, DaySchedule>;
  /** Minutes before close when "last entry" is announced */
  lastEntryMinutesBefore: number;
  /** Special closures (holidays, etc.) — ISO date strings */
  specialClosures?: string[];
  /** Extended hours dates (e.g. "First Thursday") — ISO dates */
  extendedHours?: Array<{ date: string; close: string }>;
}

/**
 * Known museum operating hours.
 * In production these would come from the museum data provider / API.
 *
 * ⚠️  APPROXIMATE DEFAULTS — NOT VERIFIED FOR ACCURACY
 * These hours are development placeholders. Museums change hours for
 * holidays, special events, and seasonal schedules. Displaying incorrect
 * closing times is a trust-eroding error. Production MUST fetch hours
 * from museum partner APIs or verified sources, with a "hours may vary"
 * disclaimer shown to users.
 */
export const MUSEUM_HOURS: Record<string, MuseumHours> = {
  aic: {
    museumId: "aic",
    timezone: "America/Chicago",
    schedule: {
      0: { open: "11:00", close: "17:00" },  // Sun
      1: { open: "11:00", close: "17:00" },  // Mon
      2: { closed: true },  // Tue — closed
      3: { open: "11:00", close: "17:00" },  // Wed
      4: { open: "11:00", close: "20:00" },  // Thu — extended
      5: { open: "11:00", close: "17:00" },  // Fri
      6: { open: "11:00", close: "17:00" },  // Sat
    },
    lastEntryMinutesBefore: 30,
  },
  met: {
    museumId: "met",
    timezone: "America/New_York",
    schedule: {
      0: { open: "10:00", close: "17:00" },
      1: { open: "10:00", close: "17:00" },
      2: { closed: true },  // Tue — closed
      3: { open: "10:00", close: "17:00" },
      4: { open: "10:00", close: "17:00" },
      5: { open: "10:00", close: "21:00" },  // Fri extended
      6: { open: "10:00", close: "21:00" },  // Sat extended
    },
    lastEntryMinutesBefore: 30,
  },
  smithsonian: {
    museumId: "smithsonian",
    timezone: "America/New_York",
    schedule: {
      0: { open: "10:00", close: "17:30" },
      1: { open: "10:00", close: "17:30" },
      2: { open: "10:00", close: "17:30" },
      3: { open: "10:00", close: "17:30" },
      4: { open: "10:00", close: "17:30" },
      5: { open: "10:00", close: "17:30" },
      6: { open: "10:00", close: "17:30" },
    },
    lastEntryMinutesBefore: 30,
  },
};

/** Time-to-close analysis result */
export interface ClosingTimeInfo {
  /** Museum is currently open */
  isOpen: boolean;
  /** Museum closes today at (HH:MM) */
  closesAt: string;
  /** Minutes until closing (-1 if closed) */
  minutesUntilClose: number;
  /** Urgency level */
  urgency: "none" | "plenty" | "limited" | "closing_soon" | "last_call" | "closed";
  /** Human-readable message */
  message: string;
  /** Whether express mode should be suggested */
  suggestExpressMode: boolean;
}

/**
 * Parse "HH:MM" to minutes since midnight.
 */
export function parseTime(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + (m || 0);
}

/**
 * Get closing time info for a museum right now.
 */
export function getClosingTimeInfo(
  museumId: string,
  /** Override the current time for testing (ISO string or Date) */
  nowOverride?: string | Date,
): ClosingTimeInfo {
  const hours = MUSEUM_HOURS[museumId];
  if (!hours) {
    return {
      isOpen: true,
      closesAt: "17:00",
      minutesUntilClose: -1,
      urgency: "none",
      message: "Museum hours not available.",
      suggestExpressMode: false,
    };
  }

  const now = nowOverride ? new Date(nowOverride) : new Date();
  const dayOfWeek = now.getDay();
  const schedule = hours.schedule[dayOfWeek];

  if (!schedule || schedule.closed) {
    return {
      isOpen: false,
      closesAt: "—",
      minutesUntilClose: -1,
      urgency: "closed",
      message: "The museum is closed today.",
      suggestExpressMode: false,
    };
  }

  // Check for extended hours
  const isoDate = now.toISOString().slice(0, 10);
  const extendedEntry = hours.extendedHours?.find(e => e.date === isoDate);
  const closeTime = extendedEntry?.close || schedule.close;

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const openMinutes = parseTime(schedule.open);
  const closeMinutes = parseTime(closeTime);

  if (currentMinutes < openMinutes) {
    return {
      isOpen: false,
      closesAt: closeTime,
      minutesUntilClose: closeMinutes - currentMinutes,
      urgency: "closed",
      message: `The museum opens at ${schedule.open}.`,
      suggestExpressMode: false,
    };
  }

  if (currentMinutes >= closeMinutes) {
    return {
      isOpen: false,
      closesAt: closeTime,
      minutesUntilClose: 0,
      urgency: "closed",
      message: "The museum has closed for today.",
      suggestExpressMode: false,
    };
  }

  const minutesLeft = closeMinutes - currentMinutes;

  let urgency: ClosingTimeInfo["urgency"];
  let message: string;
  let suggestExpressMode: boolean;

  if (minutesLeft <= 10) {
    urgency = "last_call";
    message = `The museum closes in ${minutesLeft} minutes. Time for one last look.`;
    suggestExpressMode = true;
  } else if (minutesLeft <= 20) {
    urgency = "closing_soon";
    message = `The museum closes in ${minutesLeft} minutes. Want a quick express tour?`;
    suggestExpressMode = true;
  } else if (minutesLeft <= 45) {
    urgency = "limited";
    message = `About ${minutesLeft} minutes until closing. Express mode available.`;
    suggestExpressMode = true;
  } else if (minutesLeft <= 90) {
    urgency = "plenty";
    message = `${minutesLeft} minutes until closing. Plenty of time.`;
    suggestExpressMode = false;
  } else {
    urgency = "none";
    message = `Museum open until ${closeTime}.`;
    suggestExpressMode = false;
  }

  return {
    isOpen: true,
    closesAt: closeTime,
    minutesUntilClose: minutesLeft,
    urgency,
    message,
    suggestExpressMode,
  };
}

// =============================================================================
// 2. NEARBY SHORTLIST — "Best N things near you"
// =============================================================================

/** A ranked shortlist candidate */
export interface ExpressCandidate {
  /** Section ID */
  sectionId: string;
  /** Section name */
  sectionName: string;
  /** Artwork/highlight title */
  title: string;
  /** Description */
  description: string;
  /** Walking order (lower = closer to entrance) */
  walkingOrder: number;
  /** Is this world-famous? */
  isFamous: boolean;
  /** Composite score (higher = more worth seeing in limited time) */
  score: number;
  /** Estimated walk time from the visitor's current section (minutes) */
  walkMinutesFromCurrent: number;
  /** Estimated viewing time (minutes) */
  viewingMinutes: number;
}

/**
 * Build the express shortlist: best N things near the visitor's current position.
 *
 * Scoring:
 *   - isFamous: +50 points
 *   - Proximity: -2 points per walkingOrder gap from current position
 *   - No backtracking bonus: +15 if walkingOrder > currentWalkingOrder (forward)
 *   - Section freshness: +10 if visitor hasn't been to this section
 */
export function buildExpressShortlist(
  museum: MuseumInfo,
  currentSectionId: string,
  visitedSectionIds: string[],
  timeAvailableMin: number,
  maxStops: number = 3,
): ExpressCandidate[] {
  const currentSection = museum.sections.find(s => s.id === currentSectionId);
  const currentOrder = currentSection?.walkingOrder ?? 0;

  const candidates: ExpressCandidate[] = [];

  for (const section of museum.sections) {
    for (const highlight of section.highlights) {
      const orderGap = Math.abs(section.walkingOrder - currentOrder);
      const walkMinutes = orderGap * 2; // ~2 min per section gap
      const viewingMinutes = 3; // Express stops are fast: 15-sec narration + looking time

      // Skip if this stop alone would exceed available time
      if (walkMinutes + viewingMinutes > timeAvailableMin) continue;

      let score = 0;
      // Fame
      if (highlight.isFamous) score += 50;
      // Base interest
      score += 20;
      // Proximity penalty
      score -= orderGap * 2;
      // Forward movement bonus (no backtracking)
      if (section.walkingOrder >= currentOrder) score += 15;
      // Fresh section bonus
      if (!visitedSectionIds.includes(section.id)) score += 10;

      candidates.push({
        sectionId: section.id,
        sectionName: section.name,
        title: highlight.title,
        description: highlight.description,
        walkingOrder: section.walkingOrder,
        isFamous: !!highlight.isFamous,
        score,
        walkMinutesFromCurrent: walkMinutes,
        viewingMinutes,
      });
    }
  }

  // Sort by score descending
  candidates.sort((a, b) => b.score - a.score);

  // Select top N that fit within time budget, preferring no-backtrack order
  const selected: ExpressCandidate[] = [];
  let timeUsed = 0;

  for (const candidate of candidates) {
    if (selected.length >= maxStops) break;
    // Skip if already selected a stop from same section
    if (selected.some(s => s.sectionId === candidate.sectionId && s.title === candidate.title)) continue;

    const totalTime = candidate.walkMinutesFromCurrent + candidate.viewingMinutes;
    if (timeUsed + totalTime <= timeAvailableMin) {
      selected.push(candidate);
      timeUsed += totalTime;
    }
  }

  // Re-sort selected by walkingOrder for optimal route
  selected.sort((a, b) => a.walkingOrder - b.walkingOrder);

  return selected;
}

// =============================================================================
// 3. COMPRESSED NARRATION — 15-second highlight-only scripts
// =============================================================================

/** A compressed 15-second narration for express mode */
export interface CompressedNarration {
  /** The full-length narration available (for reference) */
  fullNarrationLength: number;
  /** The compressed 15-second script */
  expressScript: string;
  /** Estimated speaking time (seconds) */
  estimatedSeconds: number;
  /** What was cut */
  cutElements: string[];
}

/**
 * Compress a full narration into a 15-second express highlight.
 *
 * Structure (max ~40 words at natural speed):
 *   1. Emotional hook (1 sentence) — from emotionalHook or whyThisStopMatters
 *   2. One detail to notice (1 sentence) — from whatToNotice
 *   3. Quick farewell — "Take it in. When you're ready, let's move."
 *
 * Everything else is cut: human stories, historical context, deep analysis.
 */
/**
 * The parts of a stop that narration compression reads. A full VisitPlanStop
 * satisfies this; express candidates only supply a subset.
 */
export type ExpressNarrationSource =
  Pick<VisitPlanStop, "shortSpokenText" | "sensoryCue" | "hiddenDetailMoment"> & {
    narrative?: Partial<TourStopNarrative>;
  };

export function compressNarration(
  stop: ExpressNarrationSource,
  language: Language = "en",
): CompressedNarration {
  const narrative = stop.narrative;
  const fullText = narrative?.spokenNarration || stop.shortSpokenText || "";
  const cutElements: string[] = [];

  // Extract the two most essential pieces
  let hook = "";
  let detail = "";

  if (narrative?.emotionalHook) {
    hook = trimToSentence(narrative.emotionalHook);
  } else if (narrative?.whyThisStopMatters) {
    hook = trimToSentence(narrative.whyThisStopMatters);
  } else {
    hook = trimToSentence(fullText);
  }

  if (narrative?.whatToNotice) {
    detail = trimToSentence(narrative.whatToNotice);
  } else if (stop.sensoryCue) {
    detail = trimToSentence(stop.sensoryCue.spokenCue);
  }

  // Track what was cut
  if (narrative?.humanStory) cutElements.push("human story");
  if (stop.hiddenDetailMoment) cutElements.push("hidden detail");
  if (narrative?.conflict) cutElements.push("conflict/tension");

  // Build express script
  const farewell = EXPRESS_FAREWELL[language];
  const parts = [hook, detail, farewell].filter(Boolean);
  const expressScript = parts.join(" ");

  // Estimate speaking time (~2.5 words per second at natural pace)
  const wordCount = expressScript.split(/\s+/).length;
  const estimatedSeconds = Math.ceil(wordCount / 2.5);

  return {
    fullNarrationLength: fullText.split(/\s+/).length,
    expressScript,
    estimatedSeconds,
    cutElements,
  };
}

const EXPRESS_FAREWELL: Record<string, string> = langRecord({
  en: "Take a moment. When you're ready, let's keep moving.",
  es: "Tómate un momento. Cuando estés listo, sigamos.",
  he: "קח רגע. כשתהיה מוכן, נמשיך.",
});

function trimToSentence(text: string): string {
  // Take first sentence, max ~20 words
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  let first = sentences[0].trim();
  const words = first.split(/\s+/);
  if (words.length > 20) {
    first = words.slice(0, 20).join(" ") + "...";
  }
  return first;
}

// =============================================================================
// 4. SPEED WAYFINDING — Backtrack-free path with time estimates
// =============================================================================

/** A step in the express walking route */
export interface ExpressRouteStep {
  /** From section */
  fromSectionId: string;
  fromSectionName: string;
  /** To section */
  toSectionId: string;
  toSectionName: string;
  /** Walking direction */
  direction: string;
  /** Estimated walk time (minutes) */
  walkMinutes: number;
  /** Cumulative time from start */
  cumulativeMinutes: number;
}

/** The complete express route */
export interface ExpressRoute {
  /** Total stops */
  totalStops: number;
  /** Total estimated time including walking + viewing */
  totalMinutes: number;
  /** Walking-only time */
  walkingMinutes: number;
  /** Viewing-only time */
  viewingMinutes: number;
  /** The step-by-step route */
  steps: ExpressRouteStep[];
  /** One-line summary */
  routeSummary: string;
  /** Whether the route requires any backtracking */
  isBacktrackFree: boolean;
}

/**
 * Build an optimized express route through the shortlisted stops.
 *
 * The shortlist is already sorted by walkingOrder (from buildExpressShortlist),
 * so the route naturally avoids backtracking.
 */
export function buildExpressRoute(
  museum: MuseumInfo,
  shortlist: ExpressCandidate[],
  currentSectionId: string,
  language: Language = "en",
): ExpressRoute {
  if (shortlist.length === 0) {
    return {
      totalStops: 0,
      totalMinutes: 0,
      walkingMinutes: 0,
      viewingMinutes: 0,
      steps: [],
      routeSummary: language === "es" ? "No hay paradas disponibles." : language === "he" ? "אין תחנות זמינות." : "No stops available.",
      isBacktrackFree: true,
    };
  }

  const steps: ExpressRouteStep[] = [];
  let totalWalkMin = 0;
  let totalViewMin = 0;
  let prevSectionId = currentSectionId;

  for (const candidate of shortlist) {
    if (candidate.sectionId === prevSectionId) {
      // Same section — no walking needed
      totalViewMin += candidate.viewingMinutes;
      continue;
    }

    const fromSection = museum.sections.find(s => s.id === prevSectionId);
    const toSection = museum.sections.find(s => s.id === candidate.sectionId);

    // Get walking direction
    let direction = "";
    if (toSection?.walkingDirections) {
      direction = toSection.walkingDirections[prevSectionId]
        || toSection.walkingDirections["*"]
        || "";
    }
    if (!direction) {
      direction = `Continue to ${toSection?.name || candidate.sectionName}.`;
    }

    const walkMin = candidate.walkMinutesFromCurrent;
    totalWalkMin += walkMin;
    totalViewMin += candidate.viewingMinutes;

    steps.push({
      fromSectionId: prevSectionId,
      fromSectionName: fromSection?.name || prevSectionId,
      toSectionId: candidate.sectionId,
      toSectionName: toSection?.name || candidate.sectionName,
      direction,
      walkMinutes: walkMin,
      cumulativeMinutes: totalWalkMin + totalViewMin,
    });

    prevSectionId = candidate.sectionId;
  }

  // Check backtracking: walkingOrders should be monotonically non-decreasing
  const orders = shortlist.map(c => c.walkingOrder);
  const isBacktrackFree = orders.every((o, i) => i === 0 || o >= orders[i - 1]);

  // Build route summary
  const stopNames = shortlist.map(c => c.title);
  const routeSummary = buildRouteSummary(stopNames, totalWalkMin + totalViewMin, isBacktrackFree, language);

  return {
    totalStops: shortlist.length,
    totalMinutes: totalWalkMin + totalViewMin,
    walkingMinutes: totalWalkMin,
    viewingMinutes: totalViewMin,
    steps,
    routeSummary,
    isBacktrackFree,
  };
}

function buildRouteSummary(
  stopNames: string[],
  totalMin: number,
  backtrackFree: boolean,
  language: Language,
): string {
  const n = stopNames.length;
  if (n === 0) return "";

  const templates: Record<string, (names: string[], min: number, bf: boolean) => string> = {
    en: (names, min, bf) => {
      const nameList = names.length <= 2
        ? names.join(" and ")
        : `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
      const route = bf ? "You can see all of them without backtracking" : "Here's the fastest route";
      return `${names.length} must-see${names.length > 1 ? "s" : ""} in about ${min} minutes: ${nameList}. ${route}.`;
    },
    es: (names, min, bf) => {
      const nameList = names.length <= 2
        ? names.join(" y ")
        : `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;
      const route = bf ? "Puedes verlos todos sin retroceder" : "Esta es la ruta más rápida";
      return `${names.length} imprescindible${names.length > 1 ? "s" : ""} en ~${min} minutos: ${nameList}. ${route}.`;
    },
    he: (names, min, bf) => {
      const nameList = names.join(", ");
      const route = bf ? "אפשר לראות הכל בלי לחזור אחורה" : "הנה המסלול המהיר ביותר";
      return `${names.length} חובה לראות בכ-${min} דקות: ${nameList}. ${route}.`;
    },
  };

  return templates[language](stopNames, totalMin, backtrackFree);
}

// =============================================================================
// 5. FULL EXPRESS MODE SESSION
// =============================================================================

/** Complete express mode session */
export interface ExpressModeSession {
  /** Session ID */
  id: string;
  /** Museum ID */
  museumId: string;
  /** Museum name */
  museumName: string;
  /** Time available */
  timeAvailableMin: number;
  /** Closing info */
  closingInfo: ClosingTimeInfo;
  /** Shortlisted stops */
  shortlist: ExpressCandidate[];
  /** Compressed narrations for each stop */
  narrations: CompressedNarration[];
  /** Optimized route */
  route: ExpressRoute;
  /** Session status */
  status: "ready" | "active" | "completed";
  /** Created at */
  createdAt: string;
}

let _sessionCounter = 0;

/**
 * Create a complete express mode session.
 *
 * This is the main entry point: given a museum, current position, and
 * available time, it produces everything needed for the express tour.
 */
export function createExpressModeSession(params: {
  museum: MuseumInfo;
  museumId: string;
  currentSectionId: string;
  visitedSectionIds?: string[];
  timeAvailableMin?: number;
  maxStops?: number;
  language?: Language;
  nowOverride?: string | Date;
}): ExpressModeSession {
  _sessionCounter++;
  const {
    museum,
    museumId,
    currentSectionId,
    visitedSectionIds = [],
    maxStops = 3,
    language = "en",
    nowOverride,
  } = params;

  // 1. Detect closing time
  const closingInfo = getClosingTimeInfo(museumId, nowOverride);

  // 2. Use closing time or explicit override for available time
  const timeAvailableMin = params.timeAvailableMin
    ?? (closingInfo.minutesUntilClose > 0 ? Math.min(closingInfo.minutesUntilClose, 30) : 20);

  // 3. Build shortlist
  const shortlist = buildExpressShortlist(
    museum,
    currentSectionId,
    visitedSectionIds,
    timeAvailableMin,
    maxStops,
  );

  // 4. Generate compressed narrations (using mock stops for now)
  const narrations = shortlist.map(candidate => {
    const mockStop = candidateToMockStop(candidate);
    return compressNarration(mockStop, language);
  });

  // 5. Build speed route
  const route = buildExpressRoute(museum, shortlist, currentSectionId, language);

  return {
    id: `express_${Date.now()}_${_sessionCounter}`,
    museumId,
    museumName: museum.name,
    timeAvailableMin,
    closingInfo,
    shortlist,
    narrations,
    route,
    status: "ready",
    createdAt: new Date().toISOString(),
  };
}

/**
 * Convert an express candidate to a minimal VisitPlanStop for narration compression.
 */
function candidateToMockStop(candidate: ExpressCandidate): ExpressNarrationSource {
  return {
    shortSpokenText: candidate.description,
    narrative: {
      spokenNarration: candidate.description,
      whyThisStopMatters: candidate.description,
      whatToNotice: candidate.isFamous
        ? `This is one of the most celebrated works in the collection. Take a close look.`
        : `Notice the details and let the piece speak to you.`,
    },
  };
}

// =============================================================================
// 6. EXPRESS STOP CONVERSION — For mid-tour express activation
// =============================================================================

/**
 * When a visitor activates express mode MID-TOUR, compress remaining stops.
 *
 * Takes the remaining stops from an existing VisitPlan and:
 *   1. Scores them by importance
 *   2. Selects the best N that fit in the time budget
 *   3. Generates compressed narrations
 *   4. Returns the express sub-plan
 */
export function convertToExpressStops(
  remainingStops: VisitPlanStop[],
  timeAvailableMin: number,
  maxStops: number = 3,
  language: Language = "en",
): {
  selectedStops: VisitPlanStop[];
  narrations: CompressedNarration[];
  droppedCount: number;
  totalMinutes: number;
} {
  if (remainingStops.length === 0) {
    return { selectedStops: [], narrations: [], droppedCount: 0, totalMinutes: 0 };
  }

  // Score each remaining stop
  const scored = remainingStops.map((stop, idx) => {
    let score = 0;
    // Earlier stops are likely closer (already in sequence)
    score -= idx * 2;
    // Narrative richness
    if (stop.narrative?.emotionalHook) score += 10;
    if (stop.narrative?.whyThisStopMatters) score += 8;
    if (stop.narrative?.humanStory) score += 5;
    // Title length as proxy for specificity (longer titles = specific artworks)
    if (stop.title.length > 15) score += 3;
    return { stop, score };
  });

  scored.sort((a, b) => b.score - a.score);

  // Select top N within time budget
  const selected: VisitPlanStop[] = [];
  let totalMin = 0;
  const expressStopDuration = 3; // 15-sec narration + looking time

  for (const { stop } of scored) {
    if (selected.length >= maxStops) break;
    if (totalMin + expressStopDuration > timeAvailableMin) break;
    selected.push(stop);
    totalMin += expressStopDuration;
  }

  // Re-sort by original order (preserve walking sequence)
  selected.sort((a, b) => a.order - b.order);

  // Compress narrations
  const narrations = selected.map(stop => compressNarration(stop, language));

  return {
    selectedStops: selected,
    narrations,
    droppedCount: remainingStops.length - selected.length,
    totalMinutes: totalMin,
  };
}

// =============================================================================
// RESET (for testing)
// =============================================================================

export function _resetExpressStore(): void {
  _sessionCounter = 0;
}

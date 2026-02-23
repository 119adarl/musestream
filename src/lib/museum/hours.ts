/**
 * =============================================================================
 * MUSEUM OPENING HOURS — Time-aware tour planning
 * =============================================================================
 *
 * Standalone hours service that works with the express mode engine.
 * Provides time-to-close calculations, tour duration recommendations,
 * and closing-time narration cues.
 *
 * Three integration points:
 *   1. PRE-TOUR: Calculate remaining time → adjust duration/suggest express
 *   2. MID-TOUR: Monitor approaching close → shorten remaining stops
 *   3. CLOSING: Trigger early wrap-up narration
 *
 * Hours data comes from the express-mode-engine's MUSEUM_HOURS config
 * (which in production should be sourced from museum partner APIs).
 * =============================================================================
 */

import {
  MUSEUM_HOURS,
  getClosingTimeInfo,
  parseTime,
  type MuseumHours,
  type ClosingTimeInfo,
  type DaySchedule,
} from "@/lib/express-mode-engine";

// =============================================================================
// TYPES
// =============================================================================

export interface TourTimeRecommendation {
  /** Recommended max tour duration (minutes) */
  recommendedDurationMin: number;
  /** Whether to auto-suggest express mode */
  suggestExpress: boolean;
  /** Whether to warn user about limited time */
  showTimeWarning: boolean;
  /** Warning message (empty if no warning) */
  warningMessage: string;
  /** Urgency level */
  urgency: ClosingTimeInfo["urgency"];
  /** Minutes until closing */
  minutesUntilClose: number;
  /** Whether the museum is currently open */
  isOpen: boolean;
  /** Closing time string (HH:MM) */
  closesAt: string;
}

export interface MidTourTimeCheck {
  /** Minutes remaining until close */
  minutesRemaining: number;
  /** Should we start wrapping up? */
  shouldWindDown: boolean;
  /** Should we skip deep content layers? */
  skipDeepContent: boolean;
  /** Should we shorten remaining stops? */
  shortenStops: boolean;
  /** Should we deliver closing narration early? */
  deliverClosingEarly: boolean;
  /** Guide notification text */
  guideMessage: string;
}

// =============================================================================
// PRE-TOUR: Calculate time and recommend duration
// =============================================================================

/**
 * Before starting a tour, check remaining time and recommend duration.
 *
 * Thresholds:
 *   - <30 min → warn, suggest 2-3 highlights only
 *   - <90 min → suggest express mode
 *   - <requested duration + 15 min buffer → cap at remaining - 15 min
 *   - Otherwise → allow full requested duration
 */
export function getPreTourTimeRecommendation(
  museumId: string,
  requestedDurationMin: number = 60,
  nowOverride?: string | Date,
): TourTimeRecommendation {
  const closingInfo = getClosingTimeInfo(museumId, nowOverride);

  if (!closingInfo.isOpen) {
    return {
      recommendedDurationMin: 0,
      suggestExpress: false,
      showTimeWarning: true,
      warningMessage: closingInfo.message,
      urgency: closingInfo.urgency,
      minutesUntilClose: closingInfo.minutesUntilClose,
      isOpen: false,
      closesAt: closingInfo.closesAt,
    };
  }

  const minutesLeft = closingInfo.minutesUntilClose;
  const buffer = 15; // Always leave 15 min for exit

  if (minutesLeft <= 30) {
    return {
      recommendedDurationMin: Math.max(10, minutesLeft - buffer),
      suggestExpress: true,
      showTimeWarning: true,
      warningMessage:
        `The museum closes soon -- I recommend visiting just 2-3 highlights in the time we have.`,
      urgency: closingInfo.urgency,
      minutesUntilClose: minutesLeft,
      isOpen: true,
      closesAt: closingInfo.closesAt,
    };
  }

  if (minutesLeft <= 90) {
    const cappedDuration = Math.min(requestedDurationMin, minutesLeft - buffer);
    return {
      recommendedDurationMin: Math.max(15, cappedDuration),
      suggestExpress: true,
      showTimeWarning: true,
      warningMessage: closingInfo.message,
      urgency: closingInfo.urgency,
      minutesUntilClose: minutesLeft,
      isOpen: true,
      closesAt: closingInfo.closesAt,
    };
  }

  // Enough time — cap if requested duration exceeds available
  const availableForTour = minutesLeft - buffer;
  const recommended = Math.min(requestedDurationMin, availableForTour);

  return {
    recommendedDurationMin: Math.max(15, recommended),
    suggestExpress: closingInfo.suggestExpressMode,
    showTimeWarning: recommended < requestedDurationMin,
    warningMessage:
      recommended < requestedDurationMin
        ? `The museum closes at ${closingInfo.closesAt}, so I'll plan a ${recommended}-minute tour to give you time to browse the gift shop on the way out.`
        : "",
    urgency: closingInfo.urgency,
    minutesUntilClose: minutesLeft,
    isOpen: true,
    closesAt: closingInfo.closesAt,
  };
}

// =============================================================================
// MID-TOUR: Periodic time check during a visit
// =============================================================================

/**
 * During a tour, periodically check how much time remains.
 * Returns guidance on whether to wind down, shorten stops, or close early.
 */
export function getMidTourTimeCheck(
  museumId: string,
  stopsRemaining: number,
  avgStopDurationMin: number = 5,
  nowOverride?: string | Date,
): MidTourTimeCheck {
  const closingInfo = getClosingTimeInfo(museumId, nowOverride);
  const minutesRemaining = closingInfo.isOpen ? closingInfo.minutesUntilClose : 0;
  const timeNeededForRemaining = stopsRemaining * avgStopDurationMin;

  if (minutesRemaining <= 10) {
    return {
      minutesRemaining,
      shouldWindDown: true,
      skipDeepContent: true,
      shortenStops: true,
      deliverClosingEarly: true,
      guideMessage:
        "The museum is about to close. Let me wrap up our tour with a final thought.",
    };
  }

  if (minutesRemaining <= 20) {
    return {
      minutesRemaining,
      shouldWindDown: true,
      skipDeepContent: true,
      shortenStops: true,
      deliverClosingEarly: false,
      guideMessage:
        `We have about ${minutesRemaining} minutes left before closing. I'll keep the remaining stops brief so we can finish comfortably.`,
    };
  }

  if (minutesRemaining <= 45 || timeNeededForRemaining > minutesRemaining - 10) {
    return {
      minutesRemaining,
      shouldWindDown: false,
      skipDeepContent: true,
      shortenStops: true,
      deliverClosingEarly: false,
      guideMessage:
        minutesRemaining <= 45
          ? `About ${minutesRemaining} minutes until closing. I'll streamline our remaining stops.`
          : `We're running a bit tight on time. I'll focus on the highlights for our last ${stopsRemaining} stops.`,
    };
  }

  return {
    minutesRemaining,
    shouldWindDown: false,
    skipDeepContent: false,
    shortenStops: false,
    deliverClosingEarly: false,
    guideMessage: "",
  };
}

// =============================================================================
// UTILITY: Check if museum is open
// =============================================================================

/**
 * Quick check if a museum is currently open.
 */
export function isMuseumOpen(
  museumId: string,
  nowOverride?: string | Date,
): boolean {
  return getClosingTimeInfo(museumId, nowOverride).isOpen;
}

/**
 * Get all known museum hours configs.
 */
export function getAllMuseumHours(): Record<string, MuseumHours> {
  return MUSEUM_HOURS;
}

/**
 * Get hours for a specific museum.
 */
export function getMuseumHours(museumId: string): MuseumHours | undefined {
  return MUSEUM_HOURS[museumId];
}

// =============================================================================
// HOLIDAY / SPECIAL CLOSURE CALENDAR
// =============================================================================

export interface HolidayClosure {
  date: string; // "MM-DD" or "YYYY-MM-DD"
  name: string;
  /** Annual recurrence (MM-DD) vs one-time (YYYY-MM-DD) */
  recurring: boolean;
}

const MUSEUM_HOLIDAYS: Record<string, HolidayClosure[]> = {
  aic: [
    { date: "01-01", name: "New Year's Day", recurring: true },
    { date: "07-04", name: "Independence Day", recurring: true },
    { date: "11-28", name: "Thanksgiving", recurring: false },
    { date: "12-25", name: "Christmas Day", recurring: true },
  ],
  met: [
    { date: "01-01", name: "New Year's Day", recurring: true },
    { date: "07-04", name: "Independence Day", recurring: true },
    { date: "12-25", name: "Christmas Day", recurring: true },
    // Thanksgiving (4th Thursday of November) — handled dynamically
  ],
  rijks: [
    { date: "04-27", name: "King's Day", recurring: true },
  ],
};

/**
 * Check if a museum is closed today due to a holiday.
 */
export function getHolidayClosure(
  museumId: string,
  nowOverride?: string | Date,
): HolidayClosure | null {
  const holidays = MUSEUM_HOLIDAYS[museumId];
  if (!holidays) return null;

  const now = nowOverride ? new Date(nowOverride) : new Date();
  const mmdd = `${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const full = now.toISOString().split("T")[0];

  for (const h of holidays) {
    if (h.recurring && h.date === mmdd) return h;
    if (!h.recurring && h.date === full) return h;
  }

  // Dynamic: check Thanksgiving for US museums (4th Thursday of November)
  if ((museumId === "aic" || museumId === "met") && now.getMonth() === 10) {
    const day = now.getDay(); // 0=Sun...4=Thu
    const date = now.getDate();
    if (day === 4 && date >= 22 && date <= 28) {
      return { date: full, name: "Thanksgiving", recurring: false };
    }
  }

  return null;
}

// =============================================================================
// PRE-TOUR TIME DISPLAY
// =============================================================================

export interface PreTourTimeDisplay {
  /** Human-readable status line */
  statusLine: string;
  /** Whether museum is open now */
  isOpen: boolean;
  /** Closing time (if open) */
  closesAt?: string;
  /** Minutes remaining (if open) */
  minutesRemaining?: number;
  /** Time-formatted remaining string (e.g. "2h 15m") */
  remainingFormatted?: string;
  /** Holiday closure info */
  holidayClosure?: HolidayClosure;
  /** Should auto-suggest express mode */
  suggestExpress: boolean;
}

function formatMinutesRemaining(minutes: number): string {
  if (minutes <= 0) return "0m";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Generate a visitor-facing time display for museum selection.
 *
 * Examples:
 *   "Open now · Closes at 5:00 PM · 2h 15m remaining"
 *   "Closed today — Thanksgiving"
 *   "Opens tomorrow at 10:00 AM"
 *   "Closing soon — express tour recommended"
 */
export function getPreTourTimeDisplay(
  museumId: string,
  nowOverride?: string | Date,
): PreTourTimeDisplay {
  const holiday = getHolidayClosure(museumId, nowOverride);
  const closingInfo = getClosingTimeInfo(museumId, nowOverride);

  if (holiday) {
    return {
      statusLine: `Closed today — ${holiday.name}`,
      isOpen: false,
      holidayClosure: holiday,
      suggestExpress: false,
    };
  }

  if (!closingInfo.isOpen) {
    const hours = getMuseumHours(museumId);
    if (hours) {
      const now = nowOverride ? new Date(nowOverride) : new Date();
      const tomorrow = (now.getDay() + 1) % 7;
      const tomorrowSchedule = hours.schedule[tomorrow];
      if (tomorrowSchedule && !tomorrowSchedule.closed) {
        return {
          statusLine: `Closed now · Opens tomorrow at ${formatTime12h(tomorrowSchedule.open)}`,
          isOpen: false,
          suggestExpress: false,
        };
      }
    }
    return {
      statusLine: closingInfo.message,
      isOpen: false,
      suggestExpress: false,
    };
  }

  const remaining = formatMinutesRemaining(closingInfo.minutesUntilClose);
  const closesAt12h = formatTime12h(closingInfo.closesAt);

  if (closingInfo.minutesUntilClose <= 60) {
    return {
      statusLine: `Closing soon · Closes at ${closesAt12h} · ${remaining} remaining — express tour recommended`,
      isOpen: true,
      closesAt: closingInfo.closesAt,
      minutesRemaining: closingInfo.minutesUntilClose,
      remainingFormatted: remaining,
      suggestExpress: true,
    };
  }

  if (closingInfo.minutesUntilClose <= 90) {
    return {
      statusLine: `Open now · Closes at ${closesAt12h} · ${remaining} remaining`,
      isOpen: true,
      closesAt: closingInfo.closesAt,
      minutesRemaining: closingInfo.minutesUntilClose,
      remainingFormatted: remaining,
      suggestExpress: true,
    };
  }

  return {
    statusLine: `Open now · Closes at ${closesAt12h} · ${remaining} remaining`,
    isOpen: true,
    closesAt: closingInfo.closesAt,
    minutesRemaining: closingInfo.minutesUntilClose,
    remainingFormatted: remaining,
    suggestExpress: false,
  };
}

function formatTime12h(time24: string): string {
  const minutes = parseTime(time24);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const period = h >= 12 ? "PM" : "AM";
  const displayH = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return m === 0 ? `${displayH}:00 ${period}` : `${displayH}:${String(m).padStart(2, "0")} ${period}`;
}

// Re-export types and functions consumers might need
export type { MuseumHours, ClosingTimeInfo, DaySchedule };
export { getClosingTimeInfo, parseTime };

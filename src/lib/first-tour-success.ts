/**
 * =============================================================================
 * FIRST TOUR SUCCESS TRACKING
 * =============================================================================
 *
 * The primary success metric for the product: did the user finish a tour?
 *
 * Tracks:
 *   - Total tours completed
 *   - First-ever completion timestamp
 *   - Museum + duration for each completion
 *
 * Storage: localStorage (client-only, no PII)
 */

// ─── Storage keys ────────────────────────────────────────────────────────────

const STORAGE_KEY = "museumguide:tour_completions";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface TourCompletion {
  /** Museum ID */
  museumId: string;
  /** Museum display name */
  museumName: string;
  /** Number of stops visited */
  stopsVisited: number;
  /** Total stops in tour */
  totalStops: number;
  /** Approximate duration in minutes */
  durationMin: number;
  /** ISO timestamp */
  completedAt: string;
  /** Tour language code (e.g., "en", "es", "he") */
  language?: string;
}

interface TourSuccessData {
  /** Total number of tours completed */
  totalCompleted: number;
  /** ISO timestamp of the very first tour completion */
  firstCompletedAt: string | null;
  /** Individual completions (most recent first, capped at 50) */
  completions: TourCompletion[];
}

// ─── Defaults ────────────────────────────────────────────────────────────────

const EMPTY_DATA: TourSuccessData = {
  totalCompleted: 0,
  firstCompletedAt: null,
  completions: [],
};

const MAX_STORED_COMPLETIONS = 50;

// ─── Read / Write ────────────────────────────────────────────────────────────

function readData(): TourSuccessData {
  if (typeof window === "undefined") return EMPTY_DATA;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_DATA;
    const parsed = JSON.parse(raw) as TourSuccessData;
    // Basic shape validation
    if (typeof parsed.totalCompleted !== "number") return EMPTY_DATA;
    return parsed;
  } catch {
    return EMPTY_DATA;
  }
}

function writeData(data: TourSuccessData): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage full or unavailable — non-critical
  }
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Record a successful tour completion.
 * Returns `true` if this was the user's very first completed tour.
 */
export function recordTourSuccess(completion: TourCompletion): boolean {
  const data = readData();
  const isFirst = data.totalCompleted === 0;

  data.totalCompleted += 1;

  if (!data.firstCompletedAt) {
    data.firstCompletedAt = completion.completedAt;
  }

  // Prepend (most recent first), cap length
  data.completions.unshift(completion);
  if (data.completions.length > MAX_STORED_COMPLETIONS) {
    data.completions = data.completions.slice(0, MAX_STORED_COMPLETIONS);
  }

  writeData(data);

  // Console log — the primary success metric
  console.log(
    `[TourSuccess] ✓ Tour #${data.totalCompleted} completed` +
      ` — ${completion.museumName}` +
      ` (${completion.stopsVisited}/${completion.totalStops} stops, ~${completion.durationMin}min)` +
      (isFirst ? " 🎉 FIRST TOUR EVER" : ""),
  );

  return isFirst;
}

/**
 * Has the user ever completed a tour?
 */
export function hasCompletedFirstTour(): boolean {
  return readData().totalCompleted > 0;
}

/**
 * Total tours completed across all time.
 */
export function getTourSuccessCount(): number {
  return readData().totalCompleted;
}

/**
 * Get the full success history.
 */
export function getTourSuccessHistory(): TourSuccessData {
  return readData();
}

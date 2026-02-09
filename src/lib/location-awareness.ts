/**
 * =============================================================================
 * LOCATION-AWARE TOUR PROGRESSION
 * =============================================================================
 *
 * Adapts the tour in real-time based on where the visitor physically is.
 *
 * ARCHITECTURE:
 *   LocationSignal  →  LocationEngine  →  LocationEvent
 *   (input)            (matching/detection)  (action for UI)
 *
 * LocationSignal is SOURCE-AGNOSTIC — it can come from:
 *   - QR anchor scans (existing qr-anchor-scanner.tsx)
 *   - BLE beacon proximity
 *   - Wi-Fi fingerprinting
 *   - Manual "I'm here" taps
 *   - GPS (outdoor museums)
 *
 * The engine matches signals to tour stops, detects behavioural patterns
 * (lingering, skipping ahead, going off-route), and emits events the UI
 * can act on — without forcing the visitor to trigger stops manually.
 *
 * RULES:
 *   1. NEVER block or interrupt narration abruptly — wait for natural pauses.
 *   2. If the visitor moves ahead, gracefully advance (don't replay missed).
 *   3. If the visitor lingers, gently offer deeper context.
 *   4. Off-route is a suggestion, not an error.
 * =============================================================================
 */

import type { VisitPlanStop } from "@/types/tour";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Source of a location signal.
 * The engine treats all sources equally — only confidence differs.
 */
export type LocationSource =
  | "qr-anchor"
  | "ble-beacon"
  | "wifi-fingerprint"
  | "manual"
  | "gps"
  | "nfc";

/**
 * A single location signal from any source.
 * Multiple signals may arrive for the same physical location.
 */
export interface LocationSignal {
  /** Unique signal ID */
  id: string;
  /** ISO timestamp */
  timestamp: string;
  /** Source technology */
  source: LocationSource;
  /** Confidence 0-1 (QR = 1.0, BLE = 0.6-0.9, GPS = 0.3-0.7) */
  confidence: number;

  // ── Location identifiers (at least one required) ──────────────────────
  /** Gallery or section name (e.g., "Gallery 205", "European Paintings") */
  galleryId?: string;
  /** Floor identifier (e.g., "2", "Ground") */
  floor?: string;
  /** Free-text description (e.g., "Near the Egyptian wing entrance") */
  locationHint?: string;
  /** Anchor code from QR scan */
  anchorCode?: string;

  // ── Optional spatial data ─────────────────────────────────────────────
  /** Latitude (GPS only) */
  lat?: number;
  /** Longitude (GPS only) */
  lng?: number;
  /** Estimated accuracy in metres */
  accuracyMetres?: number;
}

/**
 * The engine's assessment of which stop the visitor is near.
 */
export interface StopProximity {
  /** Index of the matched stop (0-based) */
  stopIndex: number;
  /** The matched stop */
  stop: VisitPlanStop;
  /** How confident the match is (0-1) */
  matchConfidence: number;
  /** How the match was determined */
  matchReason: "gallery-exact" | "gallery-fuzzy" | "floor-match" | "anchor-nearby" | "hint-match";
}

/**
 * High-level event emitted by the engine for the UI to act on.
 */
export type LocationEventType =
  | "arrived-at-stop"      // Visitor reached a stop on the tour
  | "skipped-ahead"        // Visitor moved past the current stop to a later one
  | "lingering"            // Visitor has been at the current stop longer than expected
  | "off-route"            // Visitor is not near any planned stop
  | "returned-to-route"    // Visitor came back to a planned stop after being off-route
  | "revisiting-stop";     // Visitor returned to a stop they already passed

export interface LocationEvent {
  type: LocationEventType;
  timestamp: string;
  /** The signal that triggered this event */
  signal: LocationSignal;
  /** Matched stop proximity (if any) */
  proximity?: StopProximity;

  // ── Event-specific payloads ───────────────────────────────────────────

  /** For "skipped-ahead": indices of stops that were skipped */
  skippedStopIndices?: number[];
  /** For "lingering": seconds spent at this stop so far */
  lingerDurationSec?: number;
  /** For "lingering": whether deeper content is available */
  deeperContentAvailable?: boolean;
}

// =============================================================================
// CONFIGURATION
// =============================================================================

export interface LocationEngineConfig {
  /**
   * Minimum confidence for a signal to be considered.
   * Signals below this threshold are silently ignored.
   * @default 0.3
   */
  minSignalConfidence: number;

  /**
   * Seconds at a stop before "lingering" is triggered.
   * @default 90  (1.5 × typical stop duration)
   */
  lingerThresholdSec: number;

  /**
   * Seconds between repeated linger events for the same stop.
   * Prevents spamming the visitor with offers.
   * @default 120
   */
  lingerCooldownSec: number;

  /**
   * Minimum confidence for a stop match to trigger auto-advance.
   * @default 0.5
   */
  autoAdvanceMinConfidence: number;

  /**
   * Seconds to wait after a stop match before auto-advancing.
   * Gives the visitor time to settle; prevents false triggers.
   * @default 3
   */
  autoAdvanceDelaySec: number;

  /**
   * Whether the engine should emit "arrived-at-stop" for the
   * current stop (i.e., the one already playing). Useful for
   * confirming the visitor is still in the right place.
   * @default false
   */
  confirmCurrentStop: boolean;
}

export const DEFAULT_ENGINE_CONFIG: LocationEngineConfig = {
  minSignalConfidence: 0.3,
  lingerThresholdSec: 90,
  lingerCooldownSec: 120,
  autoAdvanceMinConfidence: 0.5,
  autoAdvanceDelaySec: 3,
  confirmCurrentStop: false,
};

// =============================================================================
// STOP MATCHING
// =============================================================================

/**
 * Normalise a gallery/section string for fuzzy matching.
 * "European Paintings, Gallery 205" → "europeanpaintingsgallery205"
 */
function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/**
 * Score how well a signal matches a tour stop.
 * Returns 0 if no match, 0-1 for strength of match.
 */
function scoreStopMatch(
  signal: LocationSignal,
  stop: VisitPlanStop,
): { score: number; reason: StopProximity["matchReason"] } {
  const sectionNorm = normalise(stop.sectionHint || "");
  let best = { score: 0, reason: "gallery-fuzzy" as StopProximity["matchReason"] };

  // 1. Exact gallery match (highest priority)
  if (signal.galleryId && sectionNorm) {
    const galleryNorm = normalise(signal.galleryId);
    if (galleryNorm === sectionNorm) {
      return { score: 1.0, reason: "gallery-exact" };
    }
    // Fuzzy: one contains the other
    if (sectionNorm.includes(galleryNorm) || galleryNorm.includes(sectionNorm)) {
      best = { score: 0.8, reason: "gallery-fuzzy" };
    }
  }

  // 2. Anchor nearby — match anchor code to section hint
  if (signal.anchorCode && sectionNorm) {
    const anchorNorm = normalise(signal.anchorCode);
    if (sectionNorm.includes(anchorNorm)) {
      const s = Math.max(best.score, 0.7);
      if (s > best.score) best = { score: s, reason: "anchor-nearby" };
    }
  }

  // 3. Floor match (weak signal — same floor doesn't mean same gallery)
  if (signal.floor && stop.sectionHint) {
    const floorNorm = normalise(signal.floor);
    const hintNorm = normalise(stop.sectionHint);
    if (hintNorm.includes(floorNorm) || hintNorm.includes(`floor${floorNorm}`)) {
      const s = Math.max(best.score, 0.3);
      if (s > best.score) best = { score: s, reason: "floor-match" };
    }
  }

  // 4. Location hint substring match
  if (signal.locationHint && stop.sectionHint) {
    const hintNorm = normalise(signal.locationHint);
    if (normalise(stop.sectionHint).includes(hintNorm) || hintNorm.includes(normalise(stop.sectionHint))) {
      const s = Math.max(best.score, 0.6);
      if (s > best.score) best = { score: s, reason: "hint-match" };
    }
  }

  // Also try matching against the stop title (some museums use object names as locations)
  if (signal.locationHint && stop.title) {
    const hintNorm = normalise(signal.locationHint);
    const titleNorm = normalise(stop.title);
    if (titleNorm.includes(hintNorm) || hintNorm.includes(titleNorm)) {
      const s = Math.max(best.score, 0.5);
      if (s > best.score) best = { score: s, reason: "hint-match" };
    }
  }

  return best;
}

/**
 * Find the best-matching stop for a given signal.
 */
export function matchSignalToStop(
  signal: LocationSignal,
  stops: VisitPlanStop[],
  minConfidence: number = 0.3,
): StopProximity | null {
  let bestMatch: StopProximity | null = null;
  let bestScore = 0;

  for (let i = 0; i < stops.length; i++) {
    const { score, reason } = scoreStopMatch(signal, stops[i]);
    // Combine signal confidence with match score
    const combinedConfidence = score * signal.confidence;

    if (combinedConfidence > bestScore && combinedConfidence >= minConfidence) {
      bestScore = combinedConfidence;
      bestMatch = {
        stopIndex: i,
        stop: stops[i],
        matchConfidence: combinedConfidence,
        matchReason: reason,
      };
    }
  }

  return bestMatch;
}

// =============================================================================
// LOCATION ENGINE
// =============================================================================

/**
 * Internal state tracked by the engine.
 */
interface EngineState {
  /** Current stop index the tour is at (0-based) */
  currentStopIndex: number;
  /** Timestamp when the visitor arrived at the current stop */
  arrivedAtCurrentStopAt: string | null;
  /** Last time a linger event was emitted for the current stop */
  lastLingerEventAt: string | null;
  /** Whether the visitor is currently off-route */
  isOffRoute: boolean;
  /** Set of stop indices already visited */
  visitedStops: Set<number>;
  /** The last signal processed (for dedup) */
  lastSignalId: string | null;
}

/**
 * Stateful location engine that processes signals and emits events.
 *
 * Usage:
 *   const engine = createLocationEngine(stops, config);
 *   engine.setCurrentStopIndex(2);       // sync with tour state
 *   const events = engine.processSignal(signal);
 *   // → events: [{ type: "arrived-at-stop", ... }]
 */
export interface LocationEngine {
  /** Process a new location signal. Returns 0 or more events. */
  processSignal(signal: LocationSignal): LocationEvent[];

  /** Sync the engine's current stop index with the tour's state. */
  setCurrentStopIndex(index: number): void;

  /** Get the current engine state (for debugging/UI). */
  getState(): Readonly<EngineState>;

  /**
   * Check for time-based events (lingering) without a new signal.
   * Call this on an interval (e.g., every 10s).
   */
  tick(): LocationEvent[];

  /** Reset the engine (new tour or restart). */
  reset(): void;
}

/**
 * Create a new location engine for a set of tour stops.
 */
export function createLocationEngine(
  stops: VisitPlanStop[],
  config: Partial<LocationEngineConfig> = {},
): LocationEngine {
  const cfg: LocationEngineConfig = { ...DEFAULT_ENGINE_CONFIG, ...config };

  const state: EngineState = {
    currentStopIndex: 0,
    arrivedAtCurrentStopAt: null,
    lastLingerEventAt: null,
    isOffRoute: false,
    visitedStops: new Set([0]),
    lastSignalId: null,
  };

  function setCurrentStopIndex(index: number): void {
    if (index !== state.currentStopIndex) {
      state.currentStopIndex = index;
      state.arrivedAtCurrentStopAt = new Date().toISOString();
      state.lastLingerEventAt = null;
      state.visitedStops.add(index);
    }
  }

  function getState(): Readonly<EngineState> {
    return { ...state, visitedStops: new Set(state.visitedStops) };
  }

  function reset(): void {
    state.currentStopIndex = 0;
    state.arrivedAtCurrentStopAt = null;
    state.lastLingerEventAt = null;
    state.isOffRoute = false;
    state.visitedStops = new Set([0]);
    state.lastSignalId = null;
  }

  function processSignal(signal: LocationSignal): LocationEvent[] {
    // Dedup
    if (signal.id === state.lastSignalId) return [];
    state.lastSignalId = signal.id;

    // Filter low-confidence signals
    if (signal.confidence < cfg.minSignalConfidence) return [];

    const events: LocationEvent[] = [];
    const now = signal.timestamp;

    // Match signal to a stop
    const proximity = matchSignalToStop(signal, stops, cfg.autoAdvanceMinConfidence);

    if (!proximity) {
      // No match → off-route
      if (!state.isOffRoute) {
        state.isOffRoute = true;
        events.push({
          type: "off-route",
          timestamp: now,
          signal,
        });
      }
      return events;
    }

    const matchedIndex = proximity.stopIndex;

    // If was off-route and now matched → returned to route
    if (state.isOffRoute) {
      state.isOffRoute = false;
      events.push({
        type: "returned-to-route",
        timestamp: now,
        signal,
        proximity,
      });
    }

    // ── CASE 1: Matched stop IS the current stop ──────────────────────
    if (matchedIndex === state.currentStopIndex) {
      if (cfg.confirmCurrentStop) {
        events.push({
          type: "arrived-at-stop",
          timestamp: now,
          signal,
          proximity,
        });
      }
      // Mark arrival time if not set
      if (!state.arrivedAtCurrentStopAt) {
        state.arrivedAtCurrentStopAt = now;
      }
      return events;
    }

    // ── CASE 2: Matched stop is AHEAD of current ─────────────────────
    if (matchedIndex > state.currentStopIndex) {
      const skippedIndices: number[] = [];
      for (let i = state.currentStopIndex + 1; i < matchedIndex; i++) {
        skippedIndices.push(i);
      }

      if (skippedIndices.length > 0) {
        events.push({
          type: "skipped-ahead",
          timestamp: now,
          signal,
          proximity,
          skippedStopIndices: skippedIndices,
        });
      }

      // Advance to the matched stop
      events.push({
        type: "arrived-at-stop",
        timestamp: now,
        signal,
        proximity,
      });

      state.currentStopIndex = matchedIndex;
      state.arrivedAtCurrentStopAt = now;
      state.lastLingerEventAt = null;
      state.visitedStops.add(matchedIndex);

      return events;
    }

    // ── CASE 3: Matched stop is BEHIND current (revisiting) ──────────
    if (matchedIndex < state.currentStopIndex) {
      events.push({
        type: "revisiting-stop",
        timestamp: now,
        signal,
        proximity,
      });
      return events;
    }

    return events;
  }

  /**
   * Time-based tick: check for lingering at the current stop.
   */
  function tick(): LocationEvent[] {
    const events: LocationEvent[] = [];
    const now = new Date();

    if (!state.arrivedAtCurrentStopAt) return events;

    const arrivedAt = new Date(state.arrivedAtCurrentStopAt);
    const elapsedSec = (now.getTime() - arrivedAt.getTime()) / 1000;

    if (elapsedSec < cfg.lingerThresholdSec) return events;

    // Check cooldown
    if (state.lastLingerEventAt) {
      const lastLinger = new Date(state.lastLingerEventAt);
      const cooldownElapsed = (now.getTime() - lastLinger.getTime()) / 1000;
      if (cooldownElapsed < cfg.lingerCooldownSec) return events;
    }

    // Check if the stop has deeper content available
    const currentStop = stops[state.currentStopIndex];
    const hasDeeper = !!(
      currentStop &&
      (currentStop.narrative?.humanStory ||
        currentStop.contextSpoken ||
        currentStop.lookAtSpoken)
    );

    state.lastLingerEventAt = now.toISOString();

    events.push({
      type: "lingering",
      timestamp: now.toISOString(),
      signal: {
        id: `tick-${now.getTime()}`,
        timestamp: now.toISOString(),
        source: "manual",
        confidence: 1.0,
      },
      proximity: currentStop
        ? {
            stopIndex: state.currentStopIndex,
            stop: currentStop,
            matchConfidence: 1.0,
            matchReason: "gallery-exact",
          }
        : undefined,
      lingerDurationSec: Math.round(elapsedSec),
      deeperContentAvailable: hasDeeper,
    });

    return events;
  }

  return { processSignal, setCurrentStopIndex, getState, tick, reset };
}

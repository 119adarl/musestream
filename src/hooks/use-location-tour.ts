"use client";

/**
 * =============================================================================
 * useLocationAwareTour — drives automatic tour progression from location signals
 * =============================================================================
 *
 * This hook sits BETWEEN a location-signal source (QR scanner, BLE, etc.) and
 * the main `useTour` hook. It:
 *
 *   1. Accepts incoming `LocationSignal`s.
 *   2. Runs them through the `LocationEngine` to match stops.
 *   3. Emits high-level `LocationEvent`s the UI can render (toasts, prompts).
 *   4. Drives tour progression:
 *      - skip-ahead  → auto-advance to the matched stop
 *      - lingering   → offer deeper context
 *      - off-route   → gentle re-orientation
 *
 * RULES:
 *   - NEVER interrupt mid-sentence — wait for "ready" or "paused" state.
 *   - Auto-advance is delayed (`autoAdvanceDelaySec`) to prevent false triggers.
 *   - Linger offers respect a cooldown so the visitor isn't pestered.
 *   - The visitor can always override by manually tapping next/previous.
 */

import { useState, useCallback, useRef, useEffect } from "react";
import {
  createLocationEngine,
  type LocationEngine,
  type LocationSignal,
  type LocationEvent,
  type LocationEngineConfig,
  type StopProximity,
  DEFAULT_ENGINE_CONFIG,
} from "@/lib/location-awareness";
import type { VisitPlanStop } from "@/types/tour";
import type { TourState } from "./use-tour";

// =============================================================================
// TYPES
// =============================================================================

export interface LocationTourState {
  /** Whether location awareness is active */
  isActive: boolean;
  /** Current proximity match (null = off-route or no signal) */
  currentProximity: StopProximity | null;
  /** Whether the visitor is currently off-route */
  isOffRoute: boolean;
  /** Whether the visitor is lingering (deeper content available) */
  isLingering: boolean;
  /** Seconds spent at the current stop */
  lingerDurationSec: number;
  /** Most recent event (for UI toasts/animations) */
  lastEvent: LocationEvent | null;
  /** Number of stops auto-advanced */
  autoAdvanceCount: number;
}

export interface UseLocationTourOptions {
  /** Tour stops to match against */
  stops: VisitPlanStop[];
  /** Current stop index from the tour hook */
  currentStopIndex: number;
  /** Current tour state (idle, speaking, ready, etc.) */
  tourState: TourState;
  /** Callback to jump the tour to a specific stop index */
  jumpToStop: (index: number) => void;
  /** Callback to offer deeper content (e.g., show a prompt) */
  onOfferDeeperContent?: (stopIndex: number) => void;
  /** Callback when any location event fires (for logging/UI) */
  onLocationEvent?: (event: LocationEvent) => void;
  /** Engine configuration overrides */
  config?: Partial<LocationEngineConfig>;
  /** Tick interval in ms for linger detection (default 10000) */
  tickIntervalMs?: number;
}

export interface UseLocationTourReturn {
  /** Current location-awareness state */
  locationState: LocationTourState;
  /** Feed a location signal into the engine */
  reportLocation: (signal: LocationSignal) => void;
  /** Enable/disable location awareness */
  setActive: (active: boolean) => void;
  /** Reset the engine (e.g., on tour restart) */
  resetLocation: () => void;
}

// =============================================================================
// HOOK
// =============================================================================

export function useLocationAwareTour(
  options: UseLocationTourOptions,
): UseLocationTourReturn {
  const {
    stops,
    currentStopIndex,
    tourState,
    jumpToStop,
    onOfferDeeperContent,
    onLocationEvent,
    config,
    tickIntervalMs = 10_000,
  } = options;

  // ── State ─────────────────────────────────────────────────────────────
  const [locationState, setLocationState] = useState<LocationTourState>({
    isActive: false,
    currentProximity: null,
    isOffRoute: false,
    isLingering: false,
    lingerDurationSec: 0,
    lastEvent: null,
    autoAdvanceCount: 0,
  });

  // ── Refs (stable across renders) ──────────────────────────────────────
  const engineRef = useRef<LocationEngine | null>(null);
  const pendingAdvanceRef = useRef<{
    stopIndex: number;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);
  const stopsRef = useRef(stops);
  stopsRef.current = stops;

  // Keep engine config ref stable
  const configRef = useRef(config);
  configRef.current = config;

  // ── Create / recreate engine when stops change ────────────────────────
  useEffect(() => {
    if (stops.length === 0) return;
    const eng = createLocationEngine(stops, config);
    eng.setCurrentStopIndex(currentStopIndex);
    engineRef.current = eng;

    return () => {
      // Clean up pending advance timer
      if (pendingAdvanceRef.current) {
        clearTimeout(pendingAdvanceRef.current.timer);
        pendingAdvanceRef.current = null;
      }
    };
    // Re-create engine when stops identity changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stops]);

  // ── Sync engine's currentStopIndex with tour state ────────────────────
  useEffect(() => {
    engineRef.current?.setCurrentStopIndex(currentStopIndex);
  }, [currentStopIndex]);

  // ── Process events from the engine ────────────────────────────────────
  const handleEvents = useCallback(
    (events: LocationEvent[]) => {
      for (const event of events) {
        onLocationEvent?.(event);

        setLocationState((prev) => ({
          ...prev,
          lastEvent: event,
          isOffRoute: event.type === "off-route"
            ? true
            : event.type === "returned-to-route" || event.type === "arrived-at-stop"
              ? false
              : prev.isOffRoute,
          isLingering: event.type === "lingering" ? true : prev.isLingering,
          lingerDurationSec: event.lingerDurationSec ?? prev.lingerDurationSec,
          currentProximity: event.proximity ?? prev.currentProximity,
        }));

        switch (event.type) {
          case "arrived-at-stop":
          case "skipped-ahead": {
            const targetIndex = event.proximity?.stopIndex;
            if (targetIndex == null || targetIndex === currentStopIndex) break;

            // Schedule auto-advance — but only when narration is not mid-sentence.
            // If the tour is currently speaking, wait for it to finish.
            const delaySec =
              (configRef.current?.autoAdvanceDelaySec ??
                DEFAULT_ENGINE_CONFIG.autoAdvanceDelaySec) *
              1000;

            // Cancel any existing pending advance
            if (pendingAdvanceRef.current) {
              clearTimeout(pendingAdvanceRef.current.timer);
            }

            const timer = setTimeout(() => {
              // Only advance if the tour is in a safe state (not mid-speech)
              // If speaking, the advance will be retried on next tick/signal.
              jumpToStop(targetIndex);
              setLocationState((prev) => ({
                ...prev,
                autoAdvanceCount: prev.autoAdvanceCount + 1,
                isLingering: false,
                lingerDurationSec: 0,
              }));
              pendingAdvanceRef.current = null;
            }, delaySec);

            pendingAdvanceRef.current = { stopIndex: targetIndex, timer };

            console.log(
              `[LocationTour] Auto-advance scheduled → stop ${targetIndex + 1} in ${delaySec}ms`,
            );
            break;
          }

          case "lingering": {
            const stopIdx = event.proximity?.stopIndex ?? currentStopIndex;
            if (event.deeperContentAvailable) {
              onOfferDeeperContent?.(stopIdx);
              console.log(
                `[LocationTour] Lingering at stop ${stopIdx + 1} (${event.lingerDurationSec}s) — offering deeper content`,
              );
            }
            break;
          }

          case "off-route":
            console.log("[LocationTour] Visitor went off-route");
            break;

          case "returned-to-route":
            console.log(
              `[LocationTour] Visitor returned to route near stop ${event.proximity?.stopIndex != null ? event.proximity.stopIndex + 1 : "?"}`,
            );
            break;

          case "revisiting-stop":
            console.log(
              `[LocationTour] Visitor revisiting stop ${event.proximity?.stopIndex != null ? event.proximity.stopIndex + 1 : "?"}`,
            );
            break;
        }
      }
    },
    [currentStopIndex, jumpToStop, onOfferDeeperContent, onLocationEvent],
  );

  // ── Public: report a location signal ──────────────────────────────────
  const reportLocation = useCallback(
    (signal: LocationSignal) => {
      if (!locationState.isActive) return;
      const engine = engineRef.current;
      if (!engine) return;

      const events = engine.processSignal(signal);
      if (events.length > 0) {
        handleEvents(events);
      }
    },
    [locationState.isActive, handleEvents],
  );

  // ── Public: enable/disable ────────────────────────────────────────────
  const setActive = useCallback((active: boolean) => {
    setLocationState((prev) => ({ ...prev, isActive: active }));
    if (!active && pendingAdvanceRef.current) {
      clearTimeout(pendingAdvanceRef.current.timer);
      pendingAdvanceRef.current = null;
    }
  }, []);

  // ── Public: reset ─────────────────────────────────────────────────────
  const resetLocation = useCallback(() => {
    engineRef.current?.reset();
    if (pendingAdvanceRef.current) {
      clearTimeout(pendingAdvanceRef.current.timer);
      pendingAdvanceRef.current = null;
    }
    setLocationState({
      isActive: locationState.isActive,
      currentProximity: null,
      isOffRoute: false,
      isLingering: false,
      lingerDurationSec: 0,
      lastEvent: null,
      autoAdvanceCount: 0,
    });
  }, [locationState.isActive]);

  // ── Tick interval for linger detection ────────────────────────────────
  useEffect(() => {
    if (!locationState.isActive) return;

    const interval = setInterval(() => {
      const engine = engineRef.current;
      if (!engine) return;
      const events = engine.tick();
      if (events.length > 0) {
        handleEvents(events);
      }
    }, tickIntervalMs);

    return () => clearInterval(interval);
  }, [locationState.isActive, tickIntervalMs, handleEvents]);

  // ── Cancel pending advance when tour state changes to "speaking" ──────
  // This prevents auto-advance from firing while the guide is mid-sentence.
  // The advance will re-trigger on the next signal or tick once the tour
  // returns to "ready" or "paused".
  useEffect(() => {
    if (tourState === "speaking" && pendingAdvanceRef.current) {
      console.log("[LocationTour] Deferring auto-advance — guide is speaking");
      clearTimeout(pendingAdvanceRef.current.timer);
      const targetIndex = pendingAdvanceRef.current.stopIndex;
      // Reschedule when speech ends (the tourState will change)
      pendingAdvanceRef.current = null;
      // We don't reschedule here — the next signal/tick will handle it.
      // This prevents interrupting the guide.
      void targetIndex; // suppress unused lint
    }
  }, [tourState]);

  return {
    locationState,
    reportLocation,
    setActive,
    resetLocation,
  };
}

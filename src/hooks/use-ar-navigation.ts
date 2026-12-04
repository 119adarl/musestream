/**
 * =============================================================================
 * useARNavigation — React Hook
 * =============================================================================
 *
 * Wires the AR system into the existing tour navigation flow.
 * Manages the full lifecycle:
 *   1. Detect capabilities on mount
 *   2. Start AR session (camera + compass + pedometer)
 *   3. Render overlay arrows
 *   4. Track steps toward destination
 *   5. Auto-fallback to 2D when AR fails
 *   6. Enforce 2-minute burst limit
 *
 * Usage:
 * ```tsx
 * const ar = useARNavigation({
 *   navContext,             // from buildNavigationContext()
 *   onArrive: () => ...,
 * });
 *
 * // ar.isAvailable — can this device do AR?
 * // ar.start()    — launch AR overlay
 * // ar.stop()     — close AR
 * // ar.state      — current AR state
 * // ar.videoRef   — attach to <video> element
 * // ar.canvasRef  — attach to <canvas> overlay
 * ```
 *
 * =============================================================================
 */

"use client";

import { useRef, useState, useCallback, useEffect } from "react";
import type { NavigationContext } from "@/lib/navigation-engine";
import type {
  ARCapabilities,
  ARSessionState,
  ARNavigationState,
  DirectionOverlay,
  PedometerState,
  MarkerDetectionResult,
  AREndReason,
} from "@/lib/ar/types";
import { DEFAULT_BATTERY_CONFIG } from "@/lib/ar/types";
import { detectARCapabilities, requestMotionPermission } from "@/lib/ar/capabilities";
import { ARSession } from "@/lib/ar/session";
import { Pedometer } from "@/lib/ar/pedometer";
import { OverlayRenderer } from "@/lib/ar/overlay-renderer";
import { MarkerDetector } from "@/lib/ar/marker-detector";

// =============================================================================
// HOOK OPTIONS
// =============================================================================

interface UseARNavigationOptions {
  /** The current navigation context (from buildNavigationContext) */
  navContext: NavigationContext | null;
  /** Called when AR detects arrival at destination */
  onArrive?: () => void;
  /** Called when AR session state changes */
  onStateChange?: (state: ARSessionState) => void;
  /** Called when a marker is detected */
  onMarkerDetected?: (result: MarkerDetectionResult) => void;
  /** Whether AR is enabled by user preference */
  enabled?: boolean;
}

interface UseARNavigationReturn {
  /** Can this device do any form of AR? */
  isAvailable: boolean;
  /** Device capability details */
  capabilities: ARCapabilities | null;
  /** Current session state */
  sessionState: ARSessionState;
  /** Full AR navigation state */
  state: ARNavigationState | null;
  /** Ref to attach to <video> element */
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** Ref to attach to <canvas> overlay */
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  /** Start AR navigation */
  start: () => Promise<void>;
  /** Stop AR navigation */
  stop: () => void;
  /** Current fallback mode */
  fallbackMode: "ar" | "2d_map" | "text_only";
  /** Pedometer state */
  pedometer: PedometerState | null;
  /** Remaining burst time (ms) */
  remainingBurstMs: number;
  /** Whether in cooldown */
  inCooldown: boolean;
  /** Error message */
  error: string | null;
}

// =============================================================================
// HOOK
// =============================================================================

export function useARNavigation(options: UseARNavigationOptions): UseARNavigationReturn {
  const { navContext, onArrive, onStateChange, onMarkerDetected, enabled = true } = options;

  // Refs for DOM elements
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Refs for long-lived objects (not in state to avoid re-renders)
  const sessionRef = useRef<ARSession | null>(null);
  const pedometerRef = useRef<Pedometer | null>(null);
  const rendererRef = useRef<OverlayRenderer | null>(null);
  const markerDetectorRef = useRef<MarkerDetector | null>(null);
  const detectIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // State
  const [capabilities, setCapabilities] = useState<ARCapabilities | null>(null);
  const [sessionState, setSessionState] = useState<ARSessionState>("idle");
  const [direction, setDirection] = useState<DirectionOverlay | null>(null);
  const [pedometerState, setPedometerState] = useState<PedometerState | null>(null);
  const [remainingBurstMs, setRemainingBurstMs] = useState(DEFAULT_BATTERY_CONFIG.maxBurstMs);
  const [inCooldown, setInCooldown] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fallbackMode, setFallbackMode] = useState<"ar" | "2d_map" | "text_only">("2d_map");

  // ── Helpers: stop the polling loops (declared before their users) ──
  const stopDetectionLoop = useCallback(() => {
    if (detectIntervalRef.current) {
      clearInterval(detectIntervalRef.current);
      detectIntervalRef.current = null;
    }
  }, []);

  const stopTimerLoop = useCallback(() => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
  }, []);

  // ── Detect capabilities on mount ──────────────────────────
  useEffect(() => {
    if (!enabled) return;
    detectARCapabilities().then((caps) => {
      setCapabilities(caps);
      if (caps.arLevel === "none") {
        setFallbackMode("2d_map");
      }
    });
  }, [enabled]);

  const isAvailable = capabilities?.arLevel !== "none" && capabilities?.arLevel !== undefined;

  // ── Start AR ──────────────────────────────────────────────
  const start = useCallback(async () => {
    if (!capabilities || capabilities.arLevel === "none" || !navContext) return;

    setError(null);

    // Request motion permission on iOS
    const motionOk = await requestMotionPermission();
    if (!motionOk) {
      setError("Motion sensor permission denied. Using 2D navigation.");
      setFallbackMode("2d_map");
      return;
    }

    // Determine target bearing and distance from nav context
    const targetBearing = estimateBearing(navContext);
    const targetDistance = estimateDistance(navContext);

    // Create session
    const session = new ARSession(capabilities, {
      onStateChange: (state: ARSessionState, reason?: AREndReason) => {
        setSessionState(state);
        onStateChange?.(state);

        if (state === "cooldown") {
          setInCooldown(true);
          setFallbackMode("2d_map");
          rendererRef.current?.stopRendering();
          stopDetectionLoop();
          stopTimerLoop();
        } else if (state === "idle" && reason !== "user_dismiss") {
          setInCooldown(false);
        }

        if (state === "error") {
          setFallbackMode("2d_map");
        }
      },
      onDirectionUpdate: (dir: DirectionOverlay) => {
        setDirection(dir);
        rendererRef.current?.updateDirection(dir);
      },
      onHeadingUpdate: () => { /* compass updates are handled by direction */ },
      onError: (msg: string) => {
        setError(msg);
        setFallbackMode("2d_map");
      },
    });

    sessionRef.current = session;

    // Start session with camera (if available)
    const started = await session.start(
      videoRef.current || undefined,
      targetBearing,
      targetDistance,
      navContext.sequence.steps,
    );

    if (!started) {
      setFallbackMode("2d_map");
      return;
    }

    setFallbackMode("ar");

    // Start overlay renderer
    if (canvasRef.current) {
      const renderer = new OverlayRenderer(canvasRef.current);
      rendererRef.current = renderer;
      renderer.startRendering();
    }

    // Start pedometer
    const pedometer = new Pedometer();
    pedometerRef.current = pedometer;
    pedometer.start((state) => {
      setPedometerState(state);

      // Check if we've walked the estimated distance
      if (state.distanceMeters >= targetDistance * 0.85) {
        onArrive?.();
        session.notifyArrival();
      }
    });

    // Start marker detection loop (every 500ms)
    if (capabilities.camera && videoRef.current) {
      const detector = new MarkerDetector();
      markerDetectorRef.current = detector;

      detectIntervalRef.current = setInterval(() => {
        if (videoRef.current && detector.markerCount > 0) {
          const result = detector.detect(videoRef.current);
          if (result.detected) {
            onMarkerDetected?.(result);
          }
        }
      }, 500);
    }

    // Start burst timer update loop
    timerIntervalRef.current = setInterval(() => {
      if (sessionRef.current) {
        const remaining = sessionRef.current.remainingBurstMs;
        setRemainingBurstMs(remaining);
        rendererRef.current?.updateTimer(remaining, DEFAULT_BATTERY_CONFIG.maxBurstMs);
      }
    }, 1000);

  }, [capabilities, navContext, onArrive, onStateChange, onMarkerDetected, stopDetectionLoop, stopTimerLoop]);

  // ── Stop AR ───────────────────────────────────────────────
  const stop = useCallback(() => {
    sessionRef.current?.stop("user_dismiss");
    pedometerRef.current?.stop();
    rendererRef.current?.stopRendering();
    stopDetectionLoop();
    stopTimerLoop();
    setSessionState("idle");
    setFallbackMode("2d_map");
    setInCooldown(false);
  }, [stopDetectionLoop, stopTimerLoop]);

  // ── Cleanup on unmount ────────────────────────────────────
  useEffect(() => {
    return () => {
      sessionRef.current?.destroy();
      pedometerRef.current?.stop();
      rendererRef.current?.destroy();
      markerDetectorRef.current?.destroy();
      stopDetectionLoop();
      stopTimerLoop();
    };
  }, [stopDetectionLoop, stopTimerLoop]);

  // ── Update target when nav context changes ────────────────
  useEffect(() => {
    if (navContext && sessionRef.current?.state === "active") {
      const bearing = estimateBearing(navContext);
      const distance = estimateDistance(navContext);
      sessionRef.current.updateTarget(bearing, distance, navContext.currentStepIndex);
    }
  }, [navContext]);

  // ── Build full state snapshot ─────────────────────────────
  const fullState: ARNavigationState | null = capabilities
    ? {
        sessionState,
        capabilities,
        direction,
        pathArrows: [],
        pedometer: pedometerState || {
          totalSteps: 0,
          distanceMeters: 0,
          stepLengthMeters: 0.7,
          cadence: 0,
          isWalking: false,
          lastStepAt: 0,
        },
        lastMarker: null,
        remainingBurstMs,
        inCooldown,
        error: error || undefined,
        fallbackMode,
      }
    : null;

  return {
    isAvailable,
    capabilities,
    sessionState,
    state: fullState,
    videoRef,
    canvasRef,
    start,
    stop,
    fallbackMode,
    pedometer: pedometerState,
    remainingBurstMs,
    inCooldown,
    error,
  };
}

// =============================================================================
// BEARING / DISTANCE ESTIMATION
// =============================================================================

/**
 * Estimate the compass bearing to the destination from nav context.
 * Uses step direction hints to approximate a bearing.
 */
function estimateBearing(nav: NavigationContext): number {
  const step = nav.sequence.steps[nav.currentStepIndex] || nav.sequence.steps[0];
  if (!step) return 0;

  // Map step directions to approximate compass bearings
  switch (step.direction) {
    case "straight": return 0;
    case "left": return 270;
    case "right": return 90;
    case "u-turn": return 180;
    case "up": return 0;
    case "down": return 180;
    default: return 0;
  }
}

/**
 * Estimate distance to destination from nav context.
 * Uses total walking time estimate at average walking speed (1.2 m/s).
 */
function estimateDistance(nav: NavigationContext): number {
  const avgWalkingSpeed = 1.2; // meters per second (slow indoor walking)
  return nav.sequence.totalSeconds * avgWalkingSpeed;
}

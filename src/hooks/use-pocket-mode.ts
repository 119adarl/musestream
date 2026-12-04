"use client";

/**
 * =============================================================================
 * POCKET MODE HOOK — Enhanced
 * =============================================================================
 *
 * Keeps the screen awake (Screen Wake Lock API) while audio is playing,
 * provides gesture-based navigation, haptic feedback, and DeviceMotion-based
 * auto-wake when the phone is lifted from a pocket/face-down position.
 *
 * Gesture navigation (when pocket mode is active):
 *   - Single tap  = pause / resume
 *   - Double tap  = next stop
 *   - Triple tap  = repeat current stop
 *   - Long press  = ask a question (trigger STT)
 *
 * Haptic feedback (Vibration API):
 *   - Short buzz (40ms)   → audio starts
 *   - Double buzz          → transitioning between stops
 *   - Long buzz (400ms)    → tour complete
 *
 * DeviceMotion:
 *   - Detects face-down → face-up orientation change
 *   - Auto-wakes pocket mode when user lifts phone
 *
 * Battery considerations:
 *   - Wake Lock only held while audio is actively playing + pocket mode on.
 *   - DeviceMotion listener only active while in pocket mode.
 *   - Released on paused, between stops, or when pocket mode is off.
 */

import { useState, useEffect, useCallback, useRef } from "react";

/* ── Haptic patterns ────────────────────────────────────────────────────── */

export type PocketHapticEvent =
  | "audio_start"
  | "stop_transition"
  | "tour_complete"
  | "gesture_confirm"
  | "long_press_start";

const POCKET_HAPTIC_PATTERNS: Record<PocketHapticEvent, number | number[]> = {
  audio_start: 40,                // Short single buzz
  stop_transition: [60, 80, 60],  // Double buzz
  tour_complete: 400,             // Long buzz
  gesture_confirm: 20,            // Micro-tap confirmation
  long_press_start: [30, 50, 30, 50, 30], // Escalating pulse
};

export function firePocketHaptic(event: PocketHapticEvent): boolean {
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return false;
  const pattern = POCKET_HAPTIC_PATTERNS[event];
  if (!pattern) return false;
  try {
    navigator.vibrate(pattern);
    return true;
  } catch {
    return false;
  }
}

/* ── Gesture types ──────────────────────────────────────────────────────── */

export type PocketGesture =
  | "single_tap"    // pause/resume
  | "double_tap"    // next stop
  | "triple_tap"    // repeat current stop
  | "long_press";   // ask a question (STT)

export interface PocketGestureCallbacks {
  onSingleTap: () => void;   // pause/resume
  onDoubleTap: () => void;   // next stop
  onTripleTap: () => void;   // repeat current stop
  onLongPress: () => void;   // ask a question
}

/* ── Device orientation detection ───────────────────────────────────────── */

interface OrientationState {
  isFaceDown: boolean;
  beta: number | null; // Pitch: -180 to 180. Face-down ≈ >120 or < -120
}

/* ── Hook return type ───────────────────────────────────────────────────── */

export interface UsePocketModeReturn {
  /** Whether pocket mode is on */
  isPocketMode: boolean;
  /** Toggle pocket mode on/off */
  togglePocketMode: () => void;
  /** Explicitly set pocket mode */
  setPocketMode: (active: boolean) => void;
  /** Whether the wake lock is currently held */
  wakeLockActive: boolean;
  /** Fire a pocket-specific haptic event */
  fireHaptic: (event: PocketHapticEvent) => boolean;
  /** Ref to attach to the gesture capture area */
  gestureAreaRef: React.RefObject<HTMLDivElement | null>;
  /** Current device orientation (for debug/UI) */
  orientation: OrientationState;
  /** Whether device motion auto-wake is supported */
  motionSupported: boolean;
}

/* ── Constants ──────────────────────────────────────────────────────────── */

const TAP_TIMEOUT_MS = 350;       // Max time between taps for multi-tap
const LONG_PRESS_MS = 600;        // Min duration for long press
const FACE_DOWN_BETA_THRESHOLD = 120; // degrees — beta > 120 or < -120 = face-down
const LIFT_DEBOUNCE_MS = 800;     // Debounce for face-up detection

/* ── Main hook ──────────────────────────────────────────────────────────── */

export function usePocketMode(
  isAudioPlaying: boolean,
  gestureCallbacks?: PocketGestureCallbacks,
): UsePocketModeReturn {
  const [isPocketMode, setIsPocketMode] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [orientation, setOrientation] = useState<OrientationState>({
    isFaceDown: false,
    beta: null,
  });
  const [motionSupported, setMotionSupported] = useState(false);

  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const gestureAreaRef = useRef<HTMLDivElement | null>(null);

  // Gesture detection state
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLongPressRef = useRef(false);
  const touchStartTimeRef = useRef(0);

  // DeviceMotion state
  const wasFaceDownRef = useRef(false);
  const liftDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Toggle ───────────────────────────────────────────────────────────

  const togglePocketMode = useCallback(() => {
    setIsPocketMode((prev) => !prev);
  }, []);

  const setPocketModeExplicit = useCallback((active: boolean) => {
    setIsPocketMode(active);
  }, []);

  // ── Haptic helper ────────────────────────────────────────────────────

  const fireHapticCallback = useCallback((event: PocketHapticEvent) => {
    return firePocketHaptic(event);
  }, []);

  // ── Gesture detection ────────────────────────────────────────────────

  const handleGestureTouchStart = useCallback(() => {
    if (!isPocketMode || !gestureCallbacks) return;

    touchStartTimeRef.current = Date.now();
    isLongPressRef.current = false;

    // Start long-press timer
    longPressTimerRef.current = setTimeout(() => {
      isLongPressRef.current = true;
      firePocketHaptic("long_press_start");
      gestureCallbacks.onLongPress();
    }, LONG_PRESS_MS);
  }, [isPocketMode, gestureCallbacks]);

  const handleGestureTouchEnd = useCallback(() => {
    if (!isPocketMode || !gestureCallbacks) return;

    // Cancel long press timer
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    // If it was a long press, don't count as tap
    if (isLongPressRef.current) {
      isLongPressRef.current = false;
      return;
    }

    // It's a tap — increment tap count
    tapCountRef.current += 1;
    firePocketHaptic("gesture_confirm");

    // Clear any existing multi-tap timer
    if (tapTimerRef.current) {
      clearTimeout(tapTimerRef.current);
    }

    // Wait to see if more taps come
    tapTimerRef.current = setTimeout(() => {
      const count = tapCountRef.current;
      tapCountRef.current = 0;
      tapTimerRef.current = null;

      if (count === 1) {
        gestureCallbacks.onSingleTap();
      } else if (count === 2) {
        gestureCallbacks.onDoubleTap();
      } else if (count >= 3) {
        gestureCallbacks.onTripleTap();
      }
    }, TAP_TIMEOUT_MS);
  }, [isPocketMode, gestureCallbacks]);

  // Attach gesture listeners to the gesture area
  useEffect(() => {
    const el = gestureAreaRef.current;
    if (!el || !isPocketMode || !gestureCallbacks) return;

    el.addEventListener("touchstart", handleGestureTouchStart, { passive: true });
    el.addEventListener("touchend", handleGestureTouchEnd, { passive: true });
    // Mouse fallback for desktop testing
    el.addEventListener("mousedown", handleGestureTouchStart);
    el.addEventListener("mouseup", handleGestureTouchEnd);

    return () => {
      el.removeEventListener("touchstart", handleGestureTouchStart);
      el.removeEventListener("touchend", handleGestureTouchEnd);
      el.removeEventListener("mousedown", handleGestureTouchStart);
      el.removeEventListener("mouseup", handleGestureTouchEnd);

      // Cleanup timers
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
      if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    };
  }, [isPocketMode, gestureCallbacks, handleGestureTouchStart, handleGestureTouchEnd]);

  // ── DeviceMotion: face-down / face-up detection ──────────────────────

  // Entering pocket mode on a device with orientation events marks motion
  // as supported (state adjusted during render; a later permission denial
  // turns it off again).
  const [wasPocketMode, setWasPocketMode] = useState(false);
  if (isPocketMode !== wasPocketMode) {
    setWasPocketMode(isPocketMode);
    if (isPocketMode && typeof DeviceOrientationEvent !== "undefined") {
      setMotionSupported(true);
    }
  }

  useEffect(() => {
    if (!isPocketMode) {
      // Reset when leaving pocket mode
      wasFaceDownRef.current = false;
      if (liftDebounceRef.current) clearTimeout(liftDebounceRef.current);
      return;
    }

    // Check for DeviceOrientationEvent support
    if (typeof DeviceOrientationEvent === "undefined") return;

    const handleOrientation = (event: DeviceOrientationEvent) => {
      const beta = event.beta; // Pitch: -180 to 180
      if (beta === null) return;

      const isFaceDown =
        Math.abs(beta) > FACE_DOWN_BETA_THRESHOLD;

      setOrientation({ isFaceDown, beta });

      // Track face-down state
      if (isFaceDown) {
        wasFaceDownRef.current = true;
      }

      // Detect lift: was face-down, now face-up
      if (wasFaceDownRef.current && !isFaceDown) {
        // Debounce to avoid false triggers
        if (!liftDebounceRef.current) {
          liftDebounceRef.current = setTimeout(() => {
            liftDebounceRef.current = null;
            // Only wake if still in pocket mode and device is face-up
            if (isPocketMode && wasFaceDownRef.current) {
              wasFaceDownRef.current = false;
              // Auto-wake: exit pocket mode
              setIsPocketMode(false);
              firePocketHaptic("gesture_confirm");
            }
          }, LIFT_DEBOUNCE_MS);
        }
      }
    };

    // Request permission on iOS 13+
    const doeAny = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<string>;
    };
    if (typeof doeAny.requestPermission === "function") {
      doeAny.requestPermission().then((state: string) => {
        if (state === "granted") {
          window.addEventListener("deviceorientation", handleOrientation);
        }
      }).catch(() => {
        // Permission denied — motion detection unavailable
        setMotionSupported(false);
      });
    } else {
      window.addEventListener("deviceorientation", handleOrientation);
    }

    return () => {
      window.removeEventListener("deviceorientation", handleOrientation);
      if (liftDebounceRef.current) clearTimeout(liftDebounceRef.current);
    };
  }, [isPocketMode]);

  // ── Wake Lock management ─────────────────────────────────────────────

  useEffect(() => {
    if (!isPocketMode || !isAudioPlaying) {
      // Release if held
      const heldLock = wakeLockRef.current;
      if (heldLock) {
        wakeLockRef.current = null;
        heldLock
          .release()
          .catch(() => {})
          .then(() => setWakeLockActive(false));
      }
      return;
    }

    let cancelled = false;

    const acquire = async () => {
      if (!("wakeLock" in navigator)) return;
      try {
        const lock = await navigator.wakeLock.request("screen");
        if (cancelled) {
          lock.release().catch(() => {});
          return;
        }
        wakeLockRef.current = lock;
        setWakeLockActive(true);

        lock.addEventListener("release", () => {
          if (!cancelled) {
            setWakeLockActive(false);
            wakeLockRef.current = null;
          }
        });
      } catch {
        console.log("[PocketMode] Wake Lock not available");
      }
    };

    acquire();

    return () => {
      cancelled = true;
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
        setWakeLockActive(false);
      }
    };
  }, [isPocketMode, isAudioPlaying]);

  // Re-acquire wake lock when tab becomes visible again
  useEffect(() => {
    if (!isPocketMode) return;

    const handleVisibility = async () => {
      if (
        document.visibilityState === "visible" &&
        isPocketMode &&
        isAudioPlaying &&
        !wakeLockRef.current &&
        "wakeLock" in navigator
      ) {
        try {
          const lock = await navigator.wakeLock.request("screen");
          wakeLockRef.current = lock;
          setWakeLockActive(true);
          lock.addEventListener("release", () => {
            setWakeLockActive(false);
            wakeLockRef.current = null;
          });
        } catch {
          // ignore
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [isPocketMode, isAudioPlaying]);

  return {
    isPocketMode,
    togglePocketMode,
    setPocketMode: setPocketModeExplicit,
    wakeLockActive,
    fireHaptic: fireHapticCallback,
    gestureAreaRef,
    orientation,
    motionSupported,
  };
}

/**
 * =============================================================================
 * GESTURE HANDLER — One-Thumb Mobile Interaction System
 * =============================================================================
 *
 * Gesture vocabulary for in-tour navigation:
 *   - Swipe left:   next stop
 *   - Swipe right:  previous stop / replay current
 *   - Swipe up:     open Q&A / details panel
 *   - Swipe down:   minimize to pocket mode
 *   - Double-tap:   pause / resume
 *   - Long press:   zoom detail mode (on artwork image)
 *   - Shake device: skip to next stop (opt-in, default off)
 *
 * All gestures have button alternatives for accessibility (WCAG 2.1).
 * The gesture engine is pure logic — no DOM manipulation. The consuming
 * component wires the returned handlers to its touch/pointer event targets.
 * =============================================================================
 */

import { haptic, type HapticPattern } from "./haptics";

// =============================================================================
// TYPES
// =============================================================================

export type GestureAction =
  | "next_stop"
  | "previous_stop"
  | "open_panel"
  | "pocket_mode"
  | "toggle_playback"
  | "long_press"
  | "shake_skip"
  | "none";

export interface GestureConfig {
  /** Minimum distance in px to register a swipe */
  swipeThreshold: number;
  /** Maximum time in ms for a swipe gesture */
  swipeTimeLimit: number;
  /** Maximum interval in ms between taps for double-tap */
  doubleTapInterval: number;
  /** Minimum hold time in ms for long press */
  longPressDelay: number;
  /** Enable shake-to-skip (default false) */
  shakeEnabled: boolean;
  /** Shake acceleration threshold (m/s²) */
  shakeThreshold: number;
  /** Fire haptic on gesture recognition */
  hapticsEnabled: boolean;
}

export interface SwipeState {
  startX: number;
  startY: number;
  startTime: number;
  active: boolean;
}

export interface GestureCallbacks {
  onNextStop?: () => void;
  onPreviousStop?: () => void;
  onOpenPanel?: () => void;
  onPocketMode?: () => void;
  onTogglePlayback?: () => void;
  onLongPress?: () => void;
  onShakeSkip?: () => void;
}

export interface GestureResult {
  action: GestureAction;
  direction?: "left" | "right" | "up" | "down";
  velocity?: number;
}

// =============================================================================
// DEFAULTS
// =============================================================================

export const DEFAULT_GESTURE_CONFIG: GestureConfig = {
  swipeThreshold: 50,
  swipeTimeLimit: 300,
  doubleTapInterval: 300,
  longPressDelay: 500,
  shakeEnabled: false,
  shakeThreshold: 15,
  hapticsEnabled: true,
};

// =============================================================================
// GESTURE ENGINE
// =============================================================================

export function createGestureEngine(
  callbacks: GestureCallbacks,
  config: Partial<GestureConfig> = {},
) {
  const cfg: GestureConfig = { ...DEFAULT_GESTURE_CONFIG, ...config };
  const swipe: SwipeState = { startX: 0, startY: 0, startTime: 0, active: false };

  let lastTapTime = 0;
  let tapTimeout: ReturnType<typeof setTimeout> | null = null;
  let longPressTimeout: ReturnType<typeof setTimeout> | null = null;
  let longPressTriggered = false;

  function fireHaptic(pattern: HapticPattern): void {
    if (cfg.hapticsEnabled) haptic(pattern);
  }

  // ── Touch/pointer start ──────────────────────────────────────────────
  function onPointerDown(x: number, y: number): void {
    swipe.startX = x;
    swipe.startY = y;
    swipe.startTime = Date.now();
    swipe.active = true;
    longPressTriggered = false;

    longPressTimeout = setTimeout(() => {
      longPressTriggered = true;
      fireHaptic("tap_confirm");
      callbacks.onLongPress?.();
    }, cfg.longPressDelay);
  }

  // ── Touch/pointer end ────────────────────────────────────────────────
  function onPointerUp(x: number, y: number): GestureResult {
    if (longPressTimeout) {
      clearTimeout(longPressTimeout);
      longPressTimeout = null;
    }

    if (longPressTriggered) {
      longPressTriggered = false;
      return { action: "long_press" };
    }

    if (!swipe.active) return { action: "none" };
    swipe.active = false;

    const dx = x - swipe.startX;
    const dy = y - swipe.startY;
    const elapsed = Date.now() - swipe.startTime;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    // Check if it qualifies as a swipe
    if (elapsed <= cfg.swipeTimeLimit && (absDx >= cfg.swipeThreshold || absDy >= cfg.swipeThreshold)) {
      if (absDx > absDy) {
        // Horizontal swipe
        if (dx < 0) {
          fireHaptic("swipe_confirm");
          callbacks.onNextStop?.();
          return { action: "next_stop", direction: "left", velocity: absDx / elapsed };
        } else {
          fireHaptic("swipe_confirm");
          callbacks.onPreviousStop?.();
          return { action: "previous_stop", direction: "right", velocity: absDx / elapsed };
        }
      } else {
        // Vertical swipe
        if (dy < 0) {
          fireHaptic("swipe_confirm");
          callbacks.onOpenPanel?.();
          return { action: "open_panel", direction: "up", velocity: absDy / elapsed };
        } else {
          fireHaptic("swipe_confirm");
          callbacks.onPocketMode?.();
          return { action: "pocket_mode", direction: "down", velocity: absDy / elapsed };
        }
      }
    }

    // Not a swipe — check for double-tap
    const now = Date.now();
    if (now - lastTapTime < cfg.doubleTapInterval) {
      if (tapTimeout) {
        clearTimeout(tapTimeout);
        tapTimeout = null;
      }
      lastTapTime = 0;
      fireHaptic("pause_resume");
      callbacks.onTogglePlayback?.();
      return { action: "toggle_playback" };
    }

    lastTapTime = now;
    // Set a timeout to clear the lastTapTime if no second tap comes
    tapTimeout = setTimeout(() => {
      lastTapTime = 0;
      tapTimeout = null;
    }, cfg.doubleTapInterval);

    return { action: "none" };
  }

  // ── Pointer cancel ───────────────────────────────────────────────────
  function onPointerCancel(): void {
    swipe.active = false;
    if (longPressTimeout) {
      clearTimeout(longPressTimeout);
      longPressTimeout = null;
    }
    longPressTriggered = false;
  }

  // ── Shake detection ──────────────────────────────────────────────────
  let lastShakeTime = 0;

  function onDeviceMotion(acceleration: { x: number | null; y: number | null; z: number | null }): GestureResult {
    if (!cfg.shakeEnabled) return { action: "none" };

    const ax = acceleration.x ?? 0;
    const ay = acceleration.y ?? 0;
    const az = acceleration.z ?? 0;
    const magnitude = Math.sqrt(ax * ax + ay * ay + az * az);

    if (magnitude > cfg.shakeThreshold) {
      const now = Date.now();
      if (now - lastShakeTime > 1000) {
        lastShakeTime = now;
        fireHaptic("swipe_confirm");
        callbacks.onShakeSkip?.();
        return { action: "shake_skip" };
      }
    }

    return { action: "none" };
  }

  function destroy(): void {
    if (tapTimeout) clearTimeout(tapTimeout);
    if (longPressTimeout) clearTimeout(longPressTimeout);
  }

  return {
    onPointerDown,
    onPointerUp,
    onPointerCancel,
    onDeviceMotion,
    destroy,
    getConfig: () => ({ ...cfg }),
    updateConfig: (updates: Partial<GestureConfig>) => Object.assign(cfg, updates),
  };
}

// =============================================================================
// SWIPE DIRECTION DETECTION (standalone utility)
// =============================================================================

export type SwipeDirection = "left" | "right" | "up" | "down" | "none";

export function detectSwipeDirection(
  startX: number, startY: number,
  endX: number, endY: number,
  threshold: number = DEFAULT_GESTURE_CONFIG.swipeThreshold,
): SwipeDirection {
  const dx = endX - startX;
  const dy = endY - startY;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);

  if (absDx < threshold && absDy < threshold) return "none";

  if (absDx > absDy) {
    return dx < 0 ? "left" : "right";
  }
  return dy < 0 ? "up" : "down";
}

// =============================================================================
// TOUCH TARGET VALIDATION
// =============================================================================

export const MIN_TOUCH_TARGET = 44;

export interface TouchTargetAudit {
  element: string;
  width: number;
  height: number;
  meets44px: boolean;
}

/**
 * Audit an element's dimensions against the 44x44px minimum.
 * Pure function — no DOM access. The caller measures and passes dimensions.
 */
export function auditTouchTarget(
  elementLabel: string,
  width: number,
  height: number,
): TouchTargetAudit {
  return {
    element: elementLabel,
    width,
    height,
    meets44px: width >= MIN_TOUCH_TARGET && height >= MIN_TOUCH_TARGET,
  };
}

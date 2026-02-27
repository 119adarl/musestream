/**
 * =============================================================================
 * HAPTIC FEEDBACK LANGUAGE — A Vocabulary of Vibration Patterns
 * =============================================================================
 *
 * Every pattern is intentionally distinct so the user learns to associate
 * a vibration shape with a meaning — without looking at the screen.
 *
 * Patterns (all values in ms):
 *   tap_confirm       — 30ms single buzz: button tap acknowledged
 *   stop_transition   — 30+30ms double buzz: moved to a new stop
 *   tour_starting     — 100ms long gentle: tour audio is about to begin
 *   attention_needed  — 20+20+20ms triple rapid: gallery closed, rerouting
 *   silence_moment    — 200 on / 200 off / 200 on: silence moment beginning
 *   success           — 50 short / 120 long / 50 short: achievement, tour done
 *   error             — 80+80ms double medium: something went wrong
 *   swipe_confirm     — 15ms micro-tap: gesture registered
 *   pause_resume      — 40ms: play/pause toggled
 *   question_received — 30+60ms: Q&A question accepted
 *
 * All patterns degrade gracefully — if Vibration API is unavailable,
 * calls are silent no-ops.
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type HapticPattern =
  | "tap_confirm"
  | "stop_transition"
  | "tour_starting"
  | "attention_needed"
  | "silence_moment"
  | "success"
  | "error"
  | "swipe_confirm"
  | "pause_resume"
  | "question_received";

// =============================================================================
// PATTERN DEFINITIONS
// =============================================================================

/**
 * Each pattern is a single number (one pulse) or an array
 * of [vibrate, pause, vibrate, pause, ...] durations in ms.
 */
export const HAPTIC_PATTERNS: Record<HapticPattern, number | number[]> = {
  tap_confirm: 30,
  stop_transition: [30, 50, 30],
  tour_starting: 100,
  attention_needed: [20, 30, 20, 30, 20],
  silence_moment: [200, 200, 200],
  success: [50, 80, 120, 80, 50],
  error: [80, 60, 80],
  swipe_confirm: 15,
  pause_resume: 40,
  question_received: [30, 40, 60],
};

// =============================================================================
// CORE API
// =============================================================================

let _hapticsEnabled = true;

export function setHapticsEnabled(enabled: boolean): void {
  _hapticsEnabled = enabled;
}

export function isHapticsSupported(): boolean {
  return typeof navigator !== "undefined" && "vibrate" in navigator;
}

/**
 * Fire a named haptic pattern. Returns true if the vibration was triggered.
 */
export function haptic(pattern: HapticPattern): boolean {
  if (!_hapticsEnabled) return false;
  if (!isHapticsSupported()) return false;

  const vibration = HAPTIC_PATTERNS[pattern];
  if (vibration === undefined) return false;

  try {
    navigator.vibrate(vibration);
    return true;
  } catch {
    return false;
  }
}

/**
 * Fire a raw vibration pattern (escape hatch for custom patterns).
 */
export function hapticRaw(pattern: number | number[]): boolean {
  if (!_hapticsEnabled || !isHapticsSupported()) return false;
  try {
    navigator.vibrate(pattern);
    return true;
  } catch {
    return false;
  }
}

/**
 * Cancel any in-progress vibration.
 */
export function cancelHaptic(): void {
  if (!isHapticsSupported()) return;
  try {
    navigator.vibrate(0);
  } catch {
    /* ignore */
  }
}

// =============================================================================
// PATTERN METADATA (for settings UI / accessibility)
// =============================================================================

export interface HapticPatternInfo {
  id: HapticPattern;
  label: string;
  description: string;
  /** Total duration of the pattern in ms */
  durationMs: number;
}

function patternDuration(p: number | number[]): number {
  if (typeof p === "number") return p;
  return p.reduce((sum, v) => sum + v, 0);
}

export function getPatternInfo(pattern: HapticPattern): HapticPatternInfo {
  const descriptions: Record<HapticPattern, [string, string]> = {
    tap_confirm: ["Button tap", "Quick confirmation buzz"],
    stop_transition: ["New stop", "Double buzz — you've moved to a new artwork"],
    tour_starting: ["Tour starting", "Gentle sustained vibration — audio begins"],
    attention_needed: ["Attention", "Rapid triple pulse — gallery change or reroute"],
    silence_moment: ["Silence moment", "Slow pulse — time to just look"],
    success: ["Success", "Short-long-short — achievement or tour complete"],
    error: ["Error", "Double medium pulse — something needs attention"],
    swipe_confirm: ["Gesture", "Micro-tap — swipe registered"],
    pause_resume: ["Play/Pause", "Quick buzz — audio state changed"],
    question_received: ["Question received", "Rising buzz — your question was heard"],
  };

  const [label, description] = descriptions[pattern];
  return {
    id: pattern,
    label,
    description,
    durationMs: patternDuration(HAPTIC_PATTERNS[pattern]),
  };
}

export function getAllPatternInfo(): HapticPatternInfo[] {
  return (Object.keys(HAPTIC_PATTERNS) as HapticPattern[]).map(getPatternInfo);
}

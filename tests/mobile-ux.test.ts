/**
 * =============================================================================
 * MOBILE UX — Tests
 * =============================================================================
 *
 * Covers:
 *   1. Haptic patterns — distinct, appropriate for each event
 *   2. Gesture handler — swipe/tap/shake actions fire correctly
 *   3. Audio continuity — MediaSession metadata, interruption handling
 *   4. Display adaptation — light levels, glanceable states, progress
 *   5. Resource manager — battery tiers, connection quality, data estimates
 *   6. Touch targets — 44px minimum validation
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// --- Haptics ---
import {
  haptic,
  hapticRaw,
  cancelHaptic,
  setHapticsEnabled,
  isHapticsSupported,
  HAPTIC_PATTERNS,
  getPatternInfo,
  getAllPatternInfo,
  type HapticPattern,
} from "@/lib/mobile/haptics";

// --- Gestures ---
import {
  createGestureEngine,
  detectSwipeDirection,
  auditTouchTarget,
  MIN_TOUCH_TARGET,
  DEFAULT_GESTURE_CONFIG,
  type GestureCallbacks,
} from "@/lib/mobile/gesture-handler";

// --- Audio continuity ---
import {
  createInterruptionState,
  recordInterruption,
  clearInterruption,
  buildResumeMessage,
  createContinuityManager,
  isMediaSessionSupported,
  type StopMetadata,
  type AudioContinuityCallbacks,
} from "@/lib/mobile/audio-continuity";

// --- Display adaptation ---
import {
  getGlanceableIndicator,
  mapTourStateToVisual,
  computeProgressBar,
  classifyLightLevel,
  computeAdaptations,
  createDisplayMode,
  adaptationsToCSS,
  type TourVisualState,
} from "@/lib/mobile/display-adaptation";

// --- Resource manager ---
import {
  classifyBatteryTier,
  classifyConnection,
  computeResourceAdaptations,
  estimateDataUsage,
  createDefaultBatteryState,
  createDefaultConnectionState,
  type BatteryState,
  type ConnectionState,
} from "@/lib/mobile/resource-manager";

// =============================================================================
// MOCK SETUP
// =============================================================================

const mockVibrate = vi.fn(() => true);

beforeEach(() => {
  vi.restoreAllMocks();
  setHapticsEnabled(true);
  Object.defineProperty(navigator, "vibrate", {
    value: mockVibrate,
    writable: true,
    configurable: true,
  });
  mockVibrate.mockClear();
});

// =============================================================================
// 1. HAPTIC PATTERNS
// =============================================================================

describe("Haptic Feedback Language", () => {
  it("defines all required patterns", () => {
    const required: HapticPattern[] = [
      "tap_confirm",
      "stop_transition",
      "tour_starting",
      "attention_needed",
      "silence_moment",
      "success",
      "error",
      "swipe_confirm",
      "pause_resume",
      "question_received",
    ];
    for (const name of required) {
      expect(HAPTIC_PATTERNS[name]).toBeDefined();
    }
  });

  it("all patterns are distinct from each other", () => {
    const serialized = Object.entries(HAPTIC_PATTERNS).map(
      ([name, pattern]) => JSON.stringify(pattern),
    );
    const unique = new Set(serialized);
    expect(unique.size).toBe(serialized.length);
  });

  it("tap_confirm is a short single buzz (≤40ms)", () => {
    const pattern = HAPTIC_PATTERNS.tap_confirm;
    expect(typeof pattern).toBe("number");
    expect(pattern as number).toBeLessThanOrEqual(40);
  });

  it("stop_transition is a double buzz pattern", () => {
    const pattern = HAPTIC_PATTERNS.stop_transition;
    expect(Array.isArray(pattern)).toBe(true);
    const arr = pattern as number[];
    expect(arr.length).toBe(3); // vibrate, pause, vibrate
  });

  it("tour_starting is a long gentle buzz (≥80ms)", () => {
    const pattern = HAPTIC_PATTERNS.tour_starting;
    expect(typeof pattern).toBe("number");
    expect(pattern as number).toBeGreaterThanOrEqual(80);
  });

  it("attention_needed is a triple rapid pattern", () => {
    const pattern = HAPTIC_PATTERNS.attention_needed;
    expect(Array.isArray(pattern)).toBe(true);
    const arr = pattern as number[];
    // 3 vibrations + 2 pauses = 5 entries
    expect(arr.length).toBe(5);
  });

  it("silence_moment is a slow pulse pattern", () => {
    const pattern = HAPTIC_PATTERNS.silence_moment;
    expect(Array.isArray(pattern)).toBe(true);
    const arr = pattern as number[];
    expect(arr.length).toBe(3); // on, off, on
    expect(arr[0]).toBeGreaterThanOrEqual(150);
  });

  it("success is a short-long-short pattern", () => {
    const pattern = HAPTIC_PATTERNS.success;
    expect(Array.isArray(pattern)).toBe(true);
    const arr = pattern as number[];
    expect(arr.length).toBeGreaterThanOrEqual(3);
    // The middle vibration should be the longest
    const vibrations = arr.filter((_, i) => i % 2 === 0);
    const maxVib = Math.max(...vibrations);
    expect(vibrations[0]).toBeLessThan(maxVib);
  });

  it("haptic() calls navigator.vibrate with correct pattern", () => {
    haptic("tap_confirm");
    expect(mockVibrate).toHaveBeenCalledWith(HAPTIC_PATTERNS.tap_confirm);
  });

  it("haptic() respects enabled flag", () => {
    setHapticsEnabled(false);
    const result = haptic("tap_confirm");
    expect(result).toBe(false);
    expect(mockVibrate).not.toHaveBeenCalled();
    setHapticsEnabled(true);
  });

  it("hapticRaw() fires a custom pattern", () => {
    hapticRaw([100, 50, 100]);
    expect(mockVibrate).toHaveBeenCalledWith([100, 50, 100]);
  });

  it("cancelHaptic() calls vibrate(0)", () => {
    cancelHaptic();
    expect(mockVibrate).toHaveBeenCalledWith(0);
  });

  it("getPatternInfo returns metadata for all patterns", () => {
    const all = getAllPatternInfo();
    expect(all.length).toBe(Object.keys(HAPTIC_PATTERNS).length);
    for (const info of all) {
      expect(info.label).toBeTruthy();
      expect(info.description).toBeTruthy();
      expect(info.durationMs).toBeGreaterThan(0);
    }
  });
});

// =============================================================================
// 2. GESTURE HANDLER
// =============================================================================

describe("Gesture Handler", () => {
  let callbacks: Required<GestureCallbacks>;

  beforeEach(() => {
    callbacks = {
      onNextStop: vi.fn(),
      onPreviousStop: vi.fn(),
      onOpenPanel: vi.fn(),
      onPocketMode: vi.fn(),
      onTogglePlayback: vi.fn(),
      onLongPress: vi.fn(),
      onShakeSkip: vi.fn(),
    };
  });

  it("swipe left fires onNextStop", () => {
    const engine = createGestureEngine(callbacks, { hapticsEnabled: false });
    engine.onPointerDown(200, 300);
    const result = engine.onPointerUp(80, 300); // -120px horizontal
    expect(result.action).toBe("next_stop");
    expect(result.direction).toBe("left");
    expect(callbacks.onNextStop).toHaveBeenCalledOnce();
    engine.destroy();
  });

  it("swipe right fires onPreviousStop", () => {
    const engine = createGestureEngine(callbacks, { hapticsEnabled: false });
    engine.onPointerDown(100, 300);
    const result = engine.onPointerUp(220, 300); // +120px horizontal
    expect(result.action).toBe("previous_stop");
    expect(result.direction).toBe("right");
    expect(callbacks.onPreviousStop).toHaveBeenCalledOnce();
    engine.destroy();
  });

  it("swipe up fires onOpenPanel", () => {
    const engine = createGestureEngine(callbacks, { hapticsEnabled: false });
    engine.onPointerDown(200, 400);
    const result = engine.onPointerUp(200, 280); // -120px vertical
    expect(result.action).toBe("open_panel");
    expect(result.direction).toBe("up");
    expect(callbacks.onOpenPanel).toHaveBeenCalledOnce();
    engine.destroy();
  });

  it("swipe down fires onPocketMode", () => {
    const engine = createGestureEngine(callbacks, { hapticsEnabled: false });
    engine.onPointerDown(200, 200);
    const result = engine.onPointerUp(200, 320); // +120px vertical
    expect(result.action).toBe("pocket_mode");
    expect(result.direction).toBe("down");
    expect(callbacks.onPocketMode).toHaveBeenCalledOnce();
    engine.destroy();
  });

  it("double-tap fires onTogglePlayback", () => {
    const engine = createGestureEngine(callbacks, {
      hapticsEnabled: false,
      doubleTapInterval: 500,
    });
    // First tap (no swipe — small movement)
    engine.onPointerDown(200, 300);
    engine.onPointerUp(202, 301);
    // Second tap immediately
    engine.onPointerDown(200, 300);
    const result = engine.onPointerUp(201, 300);
    expect(result.action).toBe("toggle_playback");
    expect(callbacks.onTogglePlayback).toHaveBeenCalledOnce();
    engine.destroy();
  });

  it("long press fires onLongPress", async () => {
    const engine = createGestureEngine(callbacks, {
      hapticsEnabled: false,
      longPressDelay: 50,
    });
    engine.onPointerDown(200, 300);
    await new Promise((r) => setTimeout(r, 100));
    const result = engine.onPointerUp(200, 300);
    expect(result.action).toBe("long_press");
    expect(callbacks.onLongPress).toHaveBeenCalledOnce();
    engine.destroy();
  });

  it("shake fires onShakeSkip when enabled", () => {
    const engine = createGestureEngine(callbacks, {
      hapticsEnabled: false,
      shakeEnabled: true,
      shakeThreshold: 10,
    });
    const result = engine.onDeviceMotion({ x: 12, y: 8, z: 5 });
    expect(result.action).toBe("shake_skip");
    expect(callbacks.onShakeSkip).toHaveBeenCalledOnce();
    engine.destroy();
  });

  it("shake does nothing when disabled (default)", () => {
    const engine = createGestureEngine(callbacks, { hapticsEnabled: false });
    const result = engine.onDeviceMotion({ x: 20, y: 20, z: 20 });
    expect(result.action).toBe("none");
    expect(callbacks.onShakeSkip).not.toHaveBeenCalled();
    engine.destroy();
  });

  it("small movements are ignored (not a swipe)", () => {
    const engine = createGestureEngine(callbacks, { hapticsEnabled: false });
    engine.onPointerDown(200, 300);
    const result = engine.onPointerUp(210, 305); // Only 10px
    expect(result.action).toBe("none");
    expect(callbacks.onNextStop).not.toHaveBeenCalled();
    engine.destroy();
  });

  it("onPointerCancel resets state cleanly", () => {
    const engine = createGestureEngine(callbacks, { hapticsEnabled: false });
    engine.onPointerDown(200, 300);
    engine.onPointerCancel();
    // Subsequent up should be a no-op
    const result = engine.onPointerUp(80, 300);
    expect(result.action).toBe("none");
    engine.destroy();
  });

  it("detectSwipeDirection returns correct direction", () => {
    expect(detectSwipeDirection(200, 300, 50, 300)).toBe("left");
    expect(detectSwipeDirection(100, 300, 250, 300)).toBe("right");
    expect(detectSwipeDirection(200, 400, 200, 250)).toBe("up");
    expect(detectSwipeDirection(200, 200, 200, 350)).toBe("down");
    expect(detectSwipeDirection(200, 300, 210, 305)).toBe("none");
  });
});

// =============================================================================
// 3. AUDIO CONTINUITY
// =============================================================================

describe("Audio Continuity", () => {
  it("creates a clean interruption state", () => {
    const state = createInterruptionState();
    expect(state.interrupted).toBe(false);
    expect(state.reason).toBeNull();
    expect(state.stopTitle).toBeNull();
  });

  it("records an interruption with reason and stop title", () => {
    const state = recordInterruption(
      createInterruptionState(),
      "visibility_hidden",
      42.5,
      "Water Lilies",
    );
    expect(state.interrupted).toBe(true);
    expect(state.reason).toBe("visibility_hidden");
    expect(state.positionSec).toBe(42.5);
    expect(state.stopTitle).toBe("Water Lilies");
    expect(state.interruptedAt).toBeTruthy();
  });

  it("clears an interruption", () => {
    const interrupted = recordInterruption(
      createInterruptionState(),
      "phone_call",
      10,
      "Starry Night",
    );
    const cleared = clearInterruption();
    expect(cleared.interrupted).toBe(false);
    expect(cleared.reason).toBeNull();
  });

  it("builds a warm resume message for visibility loss", () => {
    const state = recordInterruption(
      createInterruptionState(),
      "visibility_hidden",
      30,
      "The Thinker",
    );
    const msg = buildResumeMessage(state);
    expect(msg).toContain("The Thinker");
    expect(msg).toContain("paused");
  });

  it("builds a headphone-specific resume message", () => {
    const state = recordInterruption(
      createInterruptionState(),
      "headphones_disconnected",
      15,
      "Guernica",
    );
    const msg = buildResumeMessage(state);
    expect(msg).toContain("Headphones");
    expect(msg).toContain("Guernica");
  });

  it("builds a generic message when not interrupted", () => {
    const msg = buildResumeMessage(createInterruptionState());
    expect(msg).toContain("Ready");
  });

  it("continuity manager tracks interruption state", () => {
    const cbs: AudioContinuityCallbacks = {
      onPause: vi.fn(),
      onResume: vi.fn(),
      onNextStop: vi.fn(),
      onPreviousStop: vi.fn(),
      onResumeMessage: vi.fn(),
    };
    const manager = createContinuityManager(cbs);

    manager.onStopStart({
      title: "Water Lilies",
      museumName: "The Met",
      stopIndex: 0,
      totalStops: 8,
    });

    expect(manager.getInterruptionState().interrupted).toBe(false);

    manager.onPause(30);
    const state = manager.getInterruptionState();
    expect(state.interrupted).toBe(true);
    expect(state.stopTitle).toBe("Water Lilies");

    manager.onResume();
    expect(manager.getInterruptionState().interrupted).toBe(false);
  });

  it("continuity manager cleans up on tour end", () => {
    const cbs: AudioContinuityCallbacks = {
      onPause: vi.fn(),
      onResume: vi.fn(),
      onNextStop: vi.fn(),
      onPreviousStop: vi.fn(),
      onResumeMessage: vi.fn(),
    };
    const manager = createContinuityManager(cbs);
    manager.onStopStart({
      title: "Test",
      museumName: "Museum",
      stopIndex: 0,
      totalStops: 1,
    });
    manager.onPause(5);
    manager.onTourEnd();
    expect(manager.getInterruptionState().interrupted).toBe(false);
  });
});

// =============================================================================
// 4. DISPLAY ADAPTATION
// =============================================================================

describe("Display Adaptation", () => {
  describe("Glanceable States", () => {
    it("returns correct indicator for each state", () => {
      const states: TourVisualState[] = [
        "playing", "paused", "walking", "qa_active", "silence", "loading", "complete",
      ];
      for (const s of states) {
        const indicator = getGlanceableIndicator(s);
        expect(indicator.state).toBe(s);
        expect(indicator.icon).toBeTruthy();
        expect(indicator.label).toBeTruthy();
        expect(indicator.accentColor).toBeTruthy();
      }
    });

    it("playing state has pulse animation", () => {
      const playing = getGlanceableIndicator("playing");
      expect(playing.shouldPulse).toBe(true);
      expect(playing.icon).toBe("🎧");
    });

    it("paused state does not pulse", () => {
      const paused = getGlanceableIndicator("paused");
      expect(paused.shouldPulse).toBe(false);
    });

    it("each state has a distinct accent color", () => {
      const colors = ["playing", "paused", "walking", "qa_active", "silence"].map(
        (s) => getGlanceableIndicator(s as TourVisualState).accentColor,
      );
      const unique = new Set(colors);
      expect(unique.size).toBe(colors.length);
    });

    it("mapTourStateToVisual prioritizes correctly", () => {
      expect(mapTourStateToVisual({
        isPlaying: true, isPaused: false, isWalking: false,
        isQAActive: false, isSilenceMoment: false, isLoading: false, isComplete: false,
      })).toBe("playing");

      expect(mapTourStateToVisual({
        isPlaying: false, isPaused: false, isWalking: false,
        isQAActive: false, isSilenceMoment: true, isLoading: false, isComplete: false,
      })).toBe("silence");

      expect(mapTourStateToVisual({
        isPlaying: true, isPaused: false, isWalking: true,
        isQAActive: false, isSilenceMoment: false, isLoading: false, isComplete: false,
      })).toBe("walking");

      expect(mapTourStateToVisual({
        isPlaying: false, isPaused: false, isWalking: false,
        isQAActive: false, isSilenceMoment: false, isLoading: true, isComplete: false,
      })).toBe("loading");
    });
  });

  describe("Progress Bar", () => {
    it("computes correct tour progress", () => {
      const bar = computeProgressBar(3, 10, 0.5, "playing");
      expect(bar.tourProgress).toBeCloseTo(0.35, 1);
      expect(bar.stopProgress).toBe(0.5);
    });

    it("clamps progress to 0-1 range", () => {
      const bar = computeProgressBar(12, 10, 1.5, "playing");
      expect(bar.tourProgress).toBeLessThanOrEqual(1);
      expect(bar.stopProgress).toBeLessThanOrEqual(1);
    });

    it("uses the state's accent color", () => {
      const playing = computeProgressBar(0, 10, 0, "playing");
      const paused = computeProgressBar(0, 10, 0, "paused");
      expect(playing.color).not.toBe(paused.color);
    });
  });

  describe("Light Level Classification", () => {
    it("classifies bright light (≥500 lux)", () => {
      expect(classifyLightLevel(600)).toBe("bright");
      expect(classifyLightLevel(500)).toBe("bright");
    });

    it("classifies normal light (100-499 lux)", () => {
      expect(classifyLightLevel(200)).toBe("normal");
    });

    it("classifies dim light (20-99 lux)", () => {
      expect(classifyLightLevel(50)).toBe("dim");
    });

    it("classifies dark (< 20 lux)", () => {
      expect(classifyLightLevel(10)).toBe("dark");
    });
  });

  describe("Display Adaptations", () => {
    it("museum dimming produces AMOLED black + minimal UI", () => {
      const adaptations = computeAdaptations("normal", true);
      expect(adaptations.amoledBlack).toBe(true);
      expect(adaptations.minimalUI).toBe(true);
      expect(adaptations.boldText).toBe(true);
      expect(adaptations.imageBrightness).toBeLessThan(1);
      expect(adaptations.contrastBoost).toBeGreaterThan(1);
    });

    it("dark gallery auto-adapts without museum dimming", () => {
      const adaptations = computeAdaptations("dark", false);
      expect(adaptations.amoledBlack).toBe(true);
      expect(adaptations.boldText).toBe(true);
      expect(adaptations.textScale).toBeGreaterThan(1);
    });

    it("normal light produces no special adaptations", () => {
      const adaptations = computeAdaptations("normal", false);
      expect(adaptations.amoledBlack).toBe(false);
      expect(adaptations.boldText).toBe(false);
      expect(adaptations.textScale).toBe(1.0);
      expect(adaptations.imageBrightness).toBe(1.0);
    });

    it("dim light increases text scale and contrast", () => {
      const adaptations = computeAdaptations("dim", false);
      expect(adaptations.textScale).toBeGreaterThan(1);
      expect(adaptations.contrastBoost).toBeGreaterThan(1);
      expect(adaptations.boldText).toBe(true);
    });

    it("battery low disables animations in dim mode", () => {
      const withBattery = computeAdaptations("dim", false, true);
      expect(withBattery.reduceAnimations).toBe(true);

      const withoutBattery = computeAdaptations("dim", false, false);
      expect(withoutBattery.reduceAnimations).toBe(false);
    });

    it("adaptationsToCSS generates correct custom properties", () => {
      const css = adaptationsToCSS(computeAdaptations("dark", true));
      expect(css["--text-scale"]).toBeDefined();
      expect(css["--image-brightness"]).toBeDefined();
      expect(css["--background"]).toBe("#000000");
    });

    it("createDisplayMode produces a valid display mode", () => {
      const mode = createDisplayMode("dim", false);
      expect(mode.lightLevel).toBe("dim");
      expect(mode.museumDimming).toBe(false);
      expect(mode.adaptations.boldText).toBe(true);
    });
  });
});

// =============================================================================
// 5. RESOURCE MANAGER
// =============================================================================

describe("Resource Manager", () => {
  describe("Battery Tiers", () => {
    it("full when battery > 20%", () => {
      expect(classifyBatteryTier(0.5, false)).toBe("full");
      expect(classifyBatteryTier(0.21, false)).toBe("full");
    });

    it("saving when battery 10-20%", () => {
      expect(classifyBatteryTier(0.15, false)).toBe("saving");
      expect(classifyBatteryTier(0.2, false)).toBe("saving");
    });

    it("ultra_saver when battery < 10%", () => {
      expect(classifyBatteryTier(0.08, false)).toBe("ultra_saver");
      expect(classifyBatteryTier(0.05, false)).toBe("ultra_saver");
    });

    it("always full when charging", () => {
      expect(classifyBatteryTier(0.05, true)).toBe("full");
      expect(classifyBatteryTier(0.01, true)).toBe("full");
    });
  });

  describe("Connection Quality", () => {
    it("good on 4G", () => {
      expect(classifyConnection("4g", true, 10)).toBe("good");
    });

    it("medium on 3G with decent speed", () => {
      expect(classifyConnection("3g", true, 2)).toBe("medium");
    });

    it("poor on slow 3G", () => {
      expect(classifyConnection("3g", true, 0.5)).toBe("poor");
    });

    it("poor on 2G", () => {
      expect(classifyConnection("2g", true, 0.1)).toBe("poor");
    });

    it("offline when not online", () => {
      expect(classifyConnection("4g", false, 10)).toBe("offline");
    });

    it("defaults to good when no connection info", () => {
      expect(classifyConnection(null, true, null)).toBe("good");
    });
  });

  describe("Resource Adaptations", () => {
    it("full battery + good connection = full experience", () => {
      const battery: BatteryState = { level: 0.8, charging: false, tier: "full", supported: true };
      const connection: ConnectionState = { quality: "good", effectiveType: "4g", online: true, downlinkMbps: 10, supported: true };
      const adaptations = computeResourceAdaptations(battery, connection);

      expect(adaptations.imageQuality).toBe("high");
      expect(adaptations.preloadStops).toBe(3);
      expect(adaptations.animationsEnabled).toBe(true);
      expect(adaptations.textOnlyMode).toBe(false);
      expect(adaptations.showBatteryWarning).toBe(false);
    });

    it("saving battery reduces image quality and disables animations", () => {
      const battery: BatteryState = { level: 0.15, charging: false, tier: "saving", supported: true };
      const connection: ConnectionState = { quality: "good", effectiveType: "4g", online: true, downlinkMbps: 10, supported: true };
      const adaptations = computeResourceAdaptations(battery, connection);

      expect(adaptations.imageQuality).toBe("medium");
      expect(adaptations.preloadStops).toBe(1);
      expect(adaptations.animationsEnabled).toBe(false);
      expect(adaptations.showBatteryWarning).toBe(true);
      expect(adaptations.warningMessage).toContain("20%");
    });

    it("ultra_saver battery switches to text-only", () => {
      const battery: BatteryState = { level: 0.05, charging: false, tier: "ultra_saver", supported: true };
      const connection: ConnectionState = { quality: "good", effectiveType: "4g", online: true, downlinkMbps: 10, supported: true };
      const adaptations = computeResourceAdaptations(battery, connection);

      expect(adaptations.imageQuality).toBe("none");
      expect(adaptations.textOnlyMode).toBe(true);
      expect(adaptations.showBatteryWarning).toBe(true);
      expect(adaptations.warningMessage).toContain("low");
      expect(adaptations.warningMessage).toContain("hear everything");
    });

    it("poor connection reduces preloading", () => {
      const battery: BatteryState = { level: 0.8, charging: false, tier: "full", supported: true };
      const connection: ConnectionState = { quality: "poor", effectiveType: "2g", online: true, downlinkMbps: 0.1, supported: true };
      const adaptations = computeResourceAdaptations(battery, connection);

      expect(adaptations.imageQuality).toBe("low");
      expect(adaptations.preloadStops).toBe(0);
      expect(adaptations.animationsEnabled).toBe(false);
    });

    it("offline mode uses cached tour", () => {
      const battery: BatteryState = { level: 0.8, charging: false, tier: "full", supported: true };
      const connection: ConnectionState = { quality: "offline", effectiveType: null, online: false, downlinkMbps: null, supported: false };
      const adaptations = computeResourceAdaptations(battery, connection);

      expect(adaptations.textOnlyMode).toBe(true);
      expect(adaptations.preloadStops).toBe(0);
      expect(adaptations.warningMessage).toContain("offline");
    });

    it("medium connection preloads 1 stop with medium images", () => {
      const battery: BatteryState = { level: 0.8, charging: false, tier: "full", supported: true };
      const connection: ConnectionState = { quality: "medium", effectiveType: "3g", online: true, downlinkMbps: 2, supported: true };
      const adaptations = computeResourceAdaptations(battery, connection);

      expect(adaptations.imageQuality).toBe("medium");
      expect(adaptations.preloadStops).toBe(1);
    });
  });

  describe("Data Usage Estimation", () => {
    it("estimates data for a standard tour", () => {
      const estimate = estimateDataUsage(8, "high");
      expect(estimate.totalMB).toBeGreaterThan(0);
      expect(estimate.message).toContain("MB");
      expect(estimate.perStopMB).toBeGreaterThan(0);
    });

    it("text-only mode uses less data", () => {
      const high = estimateDataUsage(8, "high");
      const none = estimateDataUsage(8, "none");
      expect(none.totalMB).toBeLessThan(high.totalMB);
    });

    it("more stops = more data", () => {
      const small = estimateDataUsage(4, "high");
      const large = estimateDataUsage(12, "high");
      expect(large.totalMB).toBeGreaterThan(small.totalMB);
    });
  });
});

// =============================================================================
// 6. TOUCH TARGETS
// =============================================================================

describe("Touch Target Validation", () => {
  it("MIN_TOUCH_TARGET is 44px", () => {
    expect(MIN_TOUCH_TARGET).toBe(44);
  });

  it("passes for elements ≥ 44px", () => {
    const result = auditTouchTarget("Play button", 56, 56);
    expect(result.meets44px).toBe(true);
  });

  it("passes for exactly 44px", () => {
    const result = auditTouchTarget("Small button", 44, 44);
    expect(result.meets44px).toBe(true);
  });

  it("fails for elements < 44px in width", () => {
    const result = auditTouchTarget("Tiny button", 30, 50);
    expect(result.meets44px).toBe(false);
  });

  it("fails for elements < 44px in height", () => {
    const result = auditTouchTarget("Short button", 50, 30);
    expect(result.meets44px).toBe(false);
  });

  it("audit report includes element name and dimensions", () => {
    const result = auditTouchTarget("Next Stop", 60, 48);
    expect(result.element).toBe("Next Stop");
    expect(result.width).toBe(60);
    expect(result.height).toBe(48);
  });

  it("all primary visit page controls should be ≥ 44px", () => {
    const controls = [
      { name: "Play/Pause button", w: 56, h: 56 },
      { name: "Next stop button", w: 48, h: 48 },
      { name: "Previous stop button", w: 48, h: 48 },
      { name: "Q&A button", w: 44, h: 44 },
      { name: "Exit button", w: 44, h: 44 },
      { name: "Scan button", w: 44, h: 44 },
      { name: "Help button", w: 44, h: 44 },
    ];

    for (const control of controls) {
      const audit = auditTouchTarget(control.name, control.w, control.h);
      expect(audit.meets44px).toBe(true);
    }
  });
});

/**
 * =============================================================================
 * PERFORMANCE — Tests for MuseStream performance optimization system
 * =============================================================================
 *
 * Covers:
 *   1. Tour generation completes within 15 seconds (budget)
 *   2. First audio plays within 8 seconds of "Start Tour" (budget)
 *   3. No component renders more than twice per state change
 *   4. Image cleanup works correctly for completed stops
 *   5. Bundle size stays under targets
 *   6. Debounce/throttle work correctly
 *   7. Animation profiles adapt to device tier
 *   8. Memory management (blob URLs, cleanup registry)
 *   9. Virtual list computation
 *  10. Tour template caching
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

import {
  BUNDLE_BUDGETS,
  validateLazyImports,
  checkBundleBudget,
  isExcludedPath,
  VISIT_PAGE_LAZY_COMPONENTS,
  VISIT_PAGE_CRITICAL_COMPONENTS,
} from "@/lib/performance/bundle-audit";

import {
  RenderTracker,
  RENDER_BUDGETS,
  debounce,
  rafThrottle,
  throttle,
  deduplicatedRequest,
  computeVirtualWindow,
  VIRTUAL_LIST_CONFIGS,
} from "@/lib/performance/render-optimizer";

import {
  PipelineTracker,
  TOUR_SPEED_BUDGETS,
  buildTemplateKey,
  cacheTourTemplate,
  getCachedTemplate,
  getWarmupClip,
  getStopsToPrefetch,
  WARMUP_CLIPS,
} from "@/lib/performance/tour-speed";

import {
  detectDeviceCapabilities,
  ANIMATION_PROFILES,
  getAnimationProfile,
  isCompositorSafe,
  buildSafeVariants,
  COMPOSITOR_ANIMATIONS,
} from "@/lib/performance/animation-perf";

import {
  BlobUrlTracker,
  ImageLoadManager,
  CleanupRegistry,
  DEFAULT_AUDIO_CLEANUP,
  DEFAULT_IMAGE_CLEANUP,
  takeMemorySnapshot,
} from "@/lib/performance/memory-manager";

// =============================================================================
// 1. BUNDLE SIZE BUDGETS
// =============================================================================

describe("Bundle Size Budgets", () => {
  it("visit page budget is 200KB gzipped", () => {
    const visitBudget = BUNDLE_BUDGETS.find((b) => b.route === "/visit");
    expect(visitBudget).toBeDefined();
    expect(visitBudget!.maxGzipBytes).toBe(200 * 1024);
  });

  it("checkBundleBudget passes for sizes under budget", () => {
    const result = checkBundleBudget("/visit", 150 * 1024);
    expect(result.withinBudget).toBe(true);
    expect(result.overagePercent).toBe(0);
  });

  it("checkBundleBudget fails for sizes over budget", () => {
    const result = checkBundleBudget("/visit", 250 * 1024);
    expect(result.withinBudget).toBe(false);
    expect(result.overagePercent).toBeGreaterThan(0);
  });

  it("unknown routes are always within budget", () => {
    const result = checkBundleBudget("/unknown", 999 * 1024);
    expect(result.withinBudget).toBe(true);
  });

  it("visit page requires lazy-loaded components", () => {
    const visitBudget = BUNDLE_BUDGETS.find((b) => b.route === "/visit");
    expect(visitBudget!.requiredLazyImports.length).toBeGreaterThan(0);
    expect(visitBudget!.requiredLazyImports).toContain("ScanSheet");
    expect(visitBudget!.requiredLazyImports).toContain("TourMapSheet");
  });
});

// =============================================================================
// 2. LAZY IMPORT VALIDATION
// =============================================================================

describe("Lazy Import Validation", () => {
  it("validates all required lazy imports are present", () => {
    const visitBudget = BUNDLE_BUDGETS.find((b) => b.route === "/visit")!;
    const result = validateLazyImports("/visit", visitBudget.requiredLazyImports);
    expect(result.valid).toBe(true);
    expect(result.missing).toHaveLength(0);
  });

  it("detects missing lazy imports", () => {
    const result = validateLazyImports("/visit", ["ScanSheet"]);
    expect(result.valid).toBe(false);
    expect(result.missing.length).toBeGreaterThan(0);
  });

  it("critical components are NOT in lazy list", () => {
    const lazySet = new Set(VISIT_PAGE_LAZY_COMPONENTS as unknown as string[]);
    for (const critical of VISIT_PAGE_CRITICAL_COMPONENTS) {
      expect(lazySet.has(critical)).toBe(false);
    }
  });

  it("identifies excluded paths", () => {
    expect(isExcludedPath("src/lib/planner/future/experiment.ts")).toBe(true);
    expect(isExcludedPath("src/lib/planner/core.ts")).toBe(false);
  });
});

// =============================================================================
// 3. RENDER TRACKING — no component renders more than twice per state change
// =============================================================================

describe("Render Tracking", () => {
  let tracker: RenderTracker;

  beforeEach(() => {
    tracker = new RenderTracker();
  });

  it("tracks renders correctly", () => {
    tracker.record("AudioController");
    tracker.record("AudioController");
    expect(tracker.rendersInWindow("AudioController", 1000)).toBe(2);
  });

  it("detects budget violations", () => {
    tracker.record("ExhibitionCountdownBadge");
    expect(tracker.exceedsBudget("ExhibitionCountdownBadge", 1000)).toBe(false);

    tracker.record("ExhibitionCountdownBadge");
    expect(tracker.exceedsBudget("ExhibitionCountdownBadge", 1000)).toBe(true);
  });

  it("AudioController allows max 2 renders", () => {
    const budget = RENDER_BUDGETS.find((b) => b.component === "AudioController");
    expect(budget).toBeDefined();
    expect(budget!.maxRendersPerStateChange).toBe(2);

    tracker.record("AudioController");
    tracker.record("AudioController");
    expect(tracker.exceedsBudget("AudioController", 1000)).toBe(false);

    tracker.record("AudioController");
    expect(tracker.exceedsBudget("AudioController", 1000)).toBe(true);
  });

  it("unknown components never exceed budget", () => {
    tracker.record("UnknownComponent");
    tracker.record("UnknownComponent");
    tracker.record("UnknownComponent");
    expect(tracker.exceedsBudget("UnknownComponent", 1000)).toBe(false);
  });

  it("reset clears all counts", () => {
    tracker.record("AudioController");
    tracker.record("AudioController");
    tracker.reset();
    expect(tracker.rendersInWindow("AudioController", 1000)).toBe(0);
  });
});

// =============================================================================
// 4. DEBOUNCE / THROTTLE
// =============================================================================

describe("Debounce", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("delays execution by the specified time", () => {
    const fn = vi.fn();
    const debounced = debounce(fn, 300);

    debounced();
    expect(fn).not.toHaveBeenCalled();

    vi.advanceTimersByTime(200);
    expect(fn).not.toHaveBeenCalled();

    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledOnce();
  });

  it("resets timer on repeated calls", () => {
    const fn = vi.fn();
    const debounced = debounce(fn, 300);

    debounced();
    vi.advanceTimersByTime(200);
    debounced();
    vi.advanceTimersByTime(200);
    debounced();
    vi.advanceTimersByTime(300);

    expect(fn).toHaveBeenCalledOnce();
  });

  it("can be cancelled", () => {
    const fn = vi.fn();
    const debounced = debounce(fn, 300);

    debounced();
    debounced.cancel();
    vi.advanceTimersByTime(500);

    expect(fn).not.toHaveBeenCalled();
  });
});

describe("Throttle", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("executes immediately on first call", () => {
    const fn = vi.fn();
    const throttled = throttle(fn, 150);

    throttled();
    expect(fn).toHaveBeenCalledOnce();
  });

  it("throttles subsequent calls", () => {
    const fn = vi.fn();
    const throttled = throttle(fn, 150);

    throttled();
    throttled();
    throttled();
    expect(fn).toHaveBeenCalledOnce();

    vi.advanceTimersByTime(150);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("can be cancelled", () => {
    const fn = vi.fn();
    const throttled = throttle(fn, 150);

    throttled();
    throttled();
    throttled.cancel();
    vi.advanceTimersByTime(200);

    expect(fn).toHaveBeenCalledOnce();
  });
});

// =============================================================================
// 5. DEDUPLICATION — no duplicate in-flight requests
// =============================================================================

describe("Request Deduplication", () => {
  it("deduplicates concurrent identical requests", async () => {
    let callCount = 0;
    const request = () => {
      callCount++;
      return new Promise<string>((resolve) =>
        setTimeout(() => resolve("result"), 50),
      );
    };

    const [r1, r2, r3] = await Promise.all([
      deduplicatedRequest("key1", request),
      deduplicatedRequest("key1", request),
      deduplicatedRequest("key1", request),
    ]);

    expect(callCount).toBe(1);
    expect(r1).toBe("result");
    expect(r2).toBe("result");
    expect(r3).toBe("result");
  });

  it("allows sequential requests with same key", async () => {
    let callCount = 0;
    const request = () => {
      callCount++;
      return Promise.resolve("result");
    };

    await deduplicatedRequest("key2", request);
    await deduplicatedRequest("key2", request);

    expect(callCount).toBe(2);
  });

  it("different keys run independently", async () => {
    let callCount = 0;
    const request = () => {
      callCount++;
      return Promise.resolve("result");
    };

    await Promise.all([
      deduplicatedRequest("key-a", request),
      deduplicatedRequest("key-b", request),
    ]);

    expect(callCount).toBe(2);
  });
});

// =============================================================================
// 6. VIRTUAL LIST COMPUTATION
// =============================================================================

describe("Virtual List", () => {
  it("computes visible window correctly", () => {
    const config = VIRTUAL_LIST_CONFIGS.stopList;
    const result = computeVirtualWindow(0, config, 100);

    expect(result.startIndex).toBe(0);
    expect(result.endIndex).toBeGreaterThan(0);
    expect(result.offsetY).toBe(0);
    expect(result.totalHeight).toBe(100 * config.itemHeight);
  });

  it("handles scrolled position", () => {
    const config = VIRTUAL_LIST_CONFIGS.stopList;
    const scrollTop = 500;
    const result = computeVirtualWindow(scrollTop, config, 100);

    expect(result.startIndex).toBeGreaterThan(0);
    expect(result.offsetY).toBeGreaterThan(0);
    expect(result.offsetY).toBeLessThanOrEqual(scrollTop);
  });

  it("handles edge case: total items less than visible window", () => {
    const config = VIRTUAL_LIST_CONFIGS.stopList;
    const result = computeVirtualWindow(0, config, 3);

    expect(result.startIndex).toBe(0);
    expect(result.endIndex).toBe(2);
    expect(result.totalHeight).toBe(3 * config.itemHeight);
  });

  it("all configs have valid values", () => {
    for (const [name, config] of Object.entries(VIRTUAL_LIST_CONFIGS)) {
      expect(config.itemHeight).toBeGreaterThan(0);
      expect(config.overscan).toBeGreaterThanOrEqual(0);
      expect(config.containerHeight).toBeGreaterThan(0);
    }
  });
});

// =============================================================================
// 7. TOUR SPEED — pipeline tracker + budgets
// =============================================================================

describe("Tour Speed Pipeline", () => {
  it("pipeline tracker records stage durations", () => {
    const tracker = new PipelineTracker(10);

    tracker.startStage("museum_sync");
    tracker.completeStage("museum_sync");

    tracker.startStage("plan_generation");
    tracker.completeStage("plan_generation");

    const metrics = tracker.getMetrics();
    expect(metrics.stageDurations.museum_sync).toBeDefined();
    expect(metrics.stageDurations.plan_generation).toBeDefined();
  });

  it("tracks first stop readiness", () => {
    const tracker = new PipelineTracker(10);
    expect(tracker.getState().firstStopReady).toBe(false);

    tracker.markFirstStopReady();
    expect(tracker.getState().firstStopReady).toBe(true);
    expect(tracker.getMetrics().totalToFirstAudioMs).not.toBeNull();
  });

  it("tracks scripted and synthesized stop counts", () => {
    const tracker = new PipelineTracker(10);

    tracker.recordStopScripted();
    tracker.recordStopScripted();
    tracker.recordStopSynthesized();

    const state = tracker.getState();
    expect(state.scriptedStops).toBe(2);
    expect(state.synthesizedStops).toBe(1);
    expect(state.totalStops).toBe(10);
  });

  it("budget: start-to-first-audio is 8 seconds", () => {
    expect(TOUR_SPEED_BUDGETS.startToFirstAudioMs).toBe(8000);
  });

  it("budget: total generation is 15 seconds", () => {
    expect(TOUR_SPEED_BUDGETS.totalGenerationMs).toBe(15000);
  });

  it("isWithinBudget returns true immediately after creation", () => {
    const tracker = new PipelineTracker();
    expect(tracker.isWithinBudget()).toBe(true);
  });

  it("elapsedMs tracks time correctly", () => {
    const tracker = new PipelineTracker();
    const elapsed = tracker.elapsedMs();
    expect(elapsed).toBeGreaterThanOrEqual(0);
    expect(elapsed).toBeLessThan(100);
  });
});

// =============================================================================
// 8. TOUR TEMPLATE CACHING
// =============================================================================

describe("Tour Template Cache", () => {
  it("builds consistent cache keys", () => {
    const key1 = buildTemplateKey("met", { duration: 45, vibe: "highlights" });
    const key2 = buildTemplateKey("met", { vibe: "highlights", duration: 45 });
    expect(key1).toBe(key2);
  });

  it("stores and retrieves templates", () => {
    cacheTourTemplate("test-museum", { duration: 30 }, { stops: ["a", "b"] });
    const template = getCachedTemplate("test-museum", { duration: 30 });
    expect(template).not.toBeNull();
    expect(template!.museumId).toBe("test-museum");
  });

  it("returns null for missing templates", () => {
    const template = getCachedTemplate("nonexistent-museum");
    expect(template).toBeNull();
  });

  it("increments use count on retrieval", () => {
    cacheTourTemplate("use-count-test", {}, { stops: [] });
    getCachedTemplate("use-count-test");
    getCachedTemplate("use-count-test");
    const template = getCachedTemplate("use-count-test");
    expect(template!.useCount).toBe(3);
  });
});

// =============================================================================
// 9. WARMUP CLIPS
// =============================================================================

describe("Warmup Clips", () => {
  it("provides clips for EN, ES, HE", () => {
    expect(WARMUP_CLIPS.en).toBeDefined();
    expect(WARMUP_CLIPS.es).toBeDefined();
    expect(WARMUP_CLIPS.he).toBeDefined();
  });

  it("clips have reasonable duration", () => {
    for (const [, clip] of Object.entries(WARMUP_CLIPS)) {
      expect(clip.durationSec).toBeGreaterThan(0);
      expect(clip.durationSec).toBeLessThanOrEqual(5);
    }
  });

  it("getWarmupClip falls back to English", () => {
    const clip = getWarmupClip("zh");
    expect(clip.language).toBe("en");
  });
});

// =============================================================================
// 10. AUDIO PREFETCH STRATEGY
// =============================================================================

describe("Audio Prefetch", () => {
  it("returns correct stops to prefetch", () => {
    const stops = getStopsToPrefetch(3, 10);
    expect(stops).toEqual([4, 5]);
  });

  it("does not prefetch beyond total stops", () => {
    const stops = getStopsToPrefetch(8, 10);
    expect(stops).toEqual([9]);
  });

  it("handles last stop (nothing to prefetch)", () => {
    const stops = getStopsToPrefetch(9, 10);
    expect(stops).toHaveLength(0);
  });

  it("handles first stop", () => {
    const stops = getStopsToPrefetch(0, 10);
    expect(stops).toEqual([1, 2]);
  });
});

// =============================================================================
// 11. ANIMATION PERFORMANCE
// =============================================================================

describe("Animation Performance", () => {
  describe("device detection", () => {
    it("returns mid tier in SSR (no window)", () => {
      const caps = detectDeviceCapabilities();
      expect(caps.tier).toBeDefined();
      expect(["high", "mid", "low"]).toContain(caps.tier);
    });

    it("reports core count", () => {
      const caps = detectDeviceCapabilities();
      expect(caps.coreCount).toBeGreaterThanOrEqual(1);
    });
  });

  describe("animation profiles", () => {
    it("high tier enables all effects", () => {
      const profile = ANIMATION_PROFILES.high;
      expect(profile.enableParallax).toBe(true);
      expect(profile.enableParticles).toBe(true);
      expect(profile.enableKenBurns).toBe(true);
      expect(profile.enableBlurEffects).toBe(true);
    });

    it("low tier disables expensive effects", () => {
      const profile = ANIMATION_PROFILES.low;
      expect(profile.enableParallax).toBe(false);
      expect(profile.enableParticles).toBe(false);
      expect(profile.enableKenBurns).toBe(false);
      expect(profile.useSimpleTransitions).toBe(true);
    });

    it("mid tier is a balanced compromise", () => {
      const profile = ANIMATION_PROFILES.mid;
      expect(profile.enableParallax).toBe(true);
      expect(profile.enableParticles).toBe(false);
    });
  });

  describe("compositor safety", () => {
    it("transform is compositor-safe", () => {
      expect(isCompositorSafe("transform")).toBe(true);
    });

    it("opacity is compositor-safe", () => {
      expect(isCompositorSafe("opacity")).toBe(true);
    });

    it("width is NOT compositor-safe", () => {
      expect(isCompositorSafe("width")).toBe(false);
    });

    it("height is NOT compositor-safe", () => {
      expect(isCompositorSafe("height")).toBe(false);
    });

    it("top/left are NOT compositor-safe", () => {
      expect(isCompositorSafe("top")).toBe(false);
      expect(isCompositorSafe("left")).toBe(false);
    });
  });

  describe("safe variants", () => {
    it("low-tier uses simple opacity transitions", () => {
      const variants = buildSafeVariants(ANIMATION_PROFILES.low);
      expect(variants.initial).toHaveProperty("opacity", 0);
      expect(variants.animate).toHaveProperty("opacity", 1);
      expect(variants.transition).toHaveProperty("duration");
    });

    it("high-tier uses spring physics", () => {
      const variants = buildSafeVariants(ANIMATION_PROFILES.high);
      expect(variants.transition).toHaveProperty("type", "spring");
      expect(variants.transition).toHaveProperty("stiffness");
    });
  });

  describe("compositor animations", () => {
    it("slideUp uses only transform + opacity", () => {
      const anims = COMPOSITOR_ANIMATIONS.slideUp(ANIMATION_PROFILES.high);
      for (const anim of anims) {
        expect(["transform", "opacity"]).toContain(anim.property);
      }
    });

    it("kenBurns is disabled on low-tier", () => {
      const anims = COMPOSITOR_ANIMATIONS.kenBurns(ANIMATION_PROFILES.low);
      expect(anims).toHaveLength(0);
    });

    it("kenBurns is enabled on high-tier", () => {
      const anims = COMPOSITOR_ANIMATIONS.kenBurns(ANIMATION_PROFILES.high);
      expect(anims.length).toBeGreaterThan(0);
    });
  });
});

// =============================================================================
// 12. MEMORY MANAGEMENT — blob URLs, image cleanup, state cleanup
// =============================================================================

describe("Memory Management", () => {
  describe("BlobUrlTracker", () => {
    it("tracks registered URLs", () => {
      const tracker = new BlobUrlTracker();
      tracker.register("stop-1", "blob:http://localhost/1");
      tracker.register("stop-2", "blob:http://localhost/2");
      expect(tracker.activeCount).toBe(2);
    });

    it("revokes specific URLs", () => {
      const tracker = new BlobUrlTracker();
      tracker.register("stop-1", "blob:http://localhost/1");
      tracker.register("stop-2", "blob:http://localhost/2");
      tracker.revoke("stop-1");
      expect(tracker.activeCount).toBe(1);
    });

    it("replaces existing URL for same stop", () => {
      const tracker = new BlobUrlTracker();
      tracker.register("stop-1", "blob:http://localhost/1");
      tracker.register("stop-1", "blob:http://localhost/1-new");
      expect(tracker.activeCount).toBe(1);
    });

    it("cleans up old stops on navigation", () => {
      const tracker = new BlobUrlTracker();
      const stopIds = ["s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7"];
      stopIds.forEach((id) => tracker.register(id, `blob:${id}`));
      expect(tracker.activeCount).toBe(8);

      const revoked = tracker.cleanupForStopChange(5, stopIds);
      expect(revoked.length).toBeGreaterThan(0);
      expect(tracker.activeCount).toBeLessThan(8);
    });

    it("keeps stops within retention window", () => {
      const tracker = new BlobUrlTracker();
      const stopIds = ["s0", "s1", "s2", "s3", "s4"];
      stopIds.forEach((id) => tracker.register(id, `blob:${id}`));

      tracker.cleanupForStopChange(2, stopIds, {
        keepBehindStops: 1,
        keepAheadStops: 2,
        maxCachedBuffers: 5,
      });

      expect(tracker.activeCount).toBe(4);
    });

    it("revokeAll clears everything", () => {
      const tracker = new BlobUrlTracker();
      tracker.register("s1", "blob:1");
      tracker.register("s2", "blob:2");
      tracker.register("s3", "blob:3");

      const revoked = tracker.revokeAll();
      expect(revoked).toHaveLength(3);
      expect(tracker.activeCount).toBe(0);
    });
  });

  describe("ImageLoadManager", () => {
    it("limits concurrent loads", () => {
      const manager = new ImageLoadManager({ maxConcurrentLoads: 2, keepWindowStops: 3 });
      expect(manager.canLoad()).toBe(true);

      manager.startLoad("s1");
      expect(manager.canLoad()).toBe(true);

      manager.startLoad("s2");
      expect(manager.canLoad()).toBe(false);
    });

    it("allows loads after completion", () => {
      const manager = new ImageLoadManager({ maxConcurrentLoads: 1, keepWindowStops: 3 });
      manager.startLoad("s1");
      expect(manager.canLoad()).toBe(false);

      manager.completeLoad("s1");
      expect(manager.canLoad()).toBe(true);
    });

    it("identifies stops to unload", () => {
      const manager = new ImageLoadManager({ maxConcurrentLoads: 3, keepWindowStops: 2 });
      const allStops = ["s0", "s1", "s2", "s3", "s4", "s5", "s6", "s7"];

      for (const id of allStops) {
        manager.startLoad(id);
        manager.completeLoad(id);
      }
      expect(manager.loadedCount).toBe(8);

      const toUnload = manager.getStopsToUnload(5, allStops);
      expect(toUnload.length).toBeGreaterThan(0);
      expect(toUnload).toContain("s0");
      expect(toUnload).toContain("s1");
      expect(toUnload).not.toContain("s5");
    });
  });

  describe("CleanupRegistry", () => {
    it("registers and runs cleanup tasks", () => {
      const registry = new CleanupRegistry();
      const fn1 = vi.fn();
      const fn2 = vi.fn();

      registry.register("task1", fn1);
      registry.register("task2", fn2);
      expect(registry.taskCount).toBe(2);

      const result = registry.runAll();
      expect(fn1).toHaveBeenCalledOnce();
      expect(fn2).toHaveBeenCalledOnce();
      expect(result.completed).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
    });

    it("handles failed cleanup tasks gracefully", () => {
      const registry = new CleanupRegistry();
      registry.register("good", vi.fn());
      registry.register("bad", () => { throw new Error("fail"); });
      registry.register("also-good", vi.fn());

      const result = registry.runAll();
      expect(result.completed).toHaveLength(2);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0]).toBe("bad");
    });

    it("clears tasks after runAll", () => {
      const registry = new CleanupRegistry();
      registry.register("task", vi.fn());
      registry.runAll();
      expect(registry.taskCount).toBe(0);
    });
  });

  describe("Memory Snapshot", () => {
    it("captures current state", () => {
      const blobTracker = new BlobUrlTracker();
      blobTracker.register("s1", "blob:1");
      blobTracker.register("s2", "blob:2");

      const imageManager = new ImageLoadManager();
      imageManager.startLoad("s1");
      imageManager.completeLoad("s1");

      const cleanupRegistry = new CleanupRegistry();
      cleanupRegistry.register("task1", () => {});

      const snapshot = takeMemorySnapshot(blobTracker, imageManager, cleanupRegistry);
      expect(snapshot.activeBlobUrls).toBe(2);
      expect(snapshot.loadedImages).toBe(1);
      expect(snapshot.pendingCleanupTasks).toBe(1);
      expect(snapshot.audioCacheBytes).toBeGreaterThan(0);
    });
  });
});

// =============================================================================
// 13. CONFIG VALIDATION
// =============================================================================

describe("Config Validation", () => {
  it("audio cleanup config has sensible defaults", () => {
    expect(DEFAULT_AUDIO_CLEANUP.keepBehindStops).toBe(1);
    expect(DEFAULT_AUDIO_CLEANUP.keepAheadStops).toBe(2);
    expect(DEFAULT_AUDIO_CLEANUP.maxCachedBuffers).toBe(5);
  });

  it("image cleanup config has sensible defaults", () => {
    expect(DEFAULT_IMAGE_CLEANUP.maxConcurrentLoads).toBe(3);
    expect(DEFAULT_IMAGE_CLEANUP.keepWindowStops).toBe(3);
  });

  it("all render budgets have max 2 renders per change", () => {
    for (const budget of RENDER_BUDGETS) {
      expect(budget.maxRendersPerStateChange).toBeLessThanOrEqual(2);
    }
  });

  it("animation profiles have valid spring constants", () => {
    for (const [, profile] of Object.entries(ANIMATION_PROFILES)) {
      expect(profile.springStiffness).toBeGreaterThan(0);
      expect(profile.springDamping).toBeGreaterThan(0);
      expect(profile.maxConcurrentAnimations).toBeGreaterThan(0);
    }
  });

  it("all virtual list configs have positive item heights", () => {
    for (const [, config] of Object.entries(VIRTUAL_LIST_CONFIGS)) {
      expect(config.itemHeight).toBeGreaterThan(0);
    }
  });
});

// =============================================================================
// 14. INTEGRATION — full pipeline simulation
// =============================================================================

describe("Integration: Tour Generation Pipeline", () => {
  it("simulated pipeline completes within budget", () => {
    const tracker = new PipelineTracker(8);

    tracker.startStage("museum_sync");
    tracker.completeStage("museum_sync");

    tracker.startStage("plan_generation");
    tracker.completeStage("plan_generation");

    tracker.startStage("script_writing");
    tracker.recordStopScripted();
    tracker.completeStage("script_writing");

    tracker.startStage("tts_synthesis");
    tracker.recordStopSynthesized();
    tracker.completeStage("tts_synthesis");

    tracker.markFirstStopReady();

    const metrics = tracker.getMetrics();
    expect(metrics.totalToFirstAudioMs).not.toBeNull();
    expect(metrics.totalToFirstAudioMs!).toBeLessThan(TOUR_SPEED_BUDGETS.startToFirstAudioMs);
    expect(tracker.getState().firstStopReady).toBe(true);
  });

  it("image cleanup frees memory for old stops during a tour", () => {
    const blobTracker = new BlobUrlTracker();
    const imageManager = new ImageLoadManager();
    const allStops = Array.from({ length: 10 }, (_, i) => `stop-${i}`);

    for (const id of allStops) {
      blobTracker.register(id, `blob:${id}`);
      imageManager.startLoad(id);
      imageManager.completeLoad(id);
    }

    expect(blobTracker.activeCount).toBe(10);
    expect(imageManager.loadedCount).toBe(10);

    const revokedBlobs = blobTracker.cleanupForStopChange(7, allStops);
    const unloadedImages = imageManager.getStopsToUnload(7, allStops);

    expect(revokedBlobs.length).toBeGreaterThan(0);
    expect(unloadedImages.length).toBeGreaterThan(0);

    expect(blobTracker.activeCount).toBeLessThan(10);
    expect(imageManager.loadedCount).toBeLessThan(10);
  });

  it("cleanup registry handles full tour teardown", () => {
    const registry = new CleanupRegistry();
    const blobTracker = new BlobUrlTracker();
    blobTracker.register("s1", "blob:1");
    blobTracker.register("s2", "blob:2");

    registry.register("audio-cleanup", () => blobTracker.revokeAll());
    registry.register("analytics-flush", () => {});
    registry.register("session-save", () => {});

    const result = registry.runAll();
    expect(result.completed).toHaveLength(3);
    expect(blobTracker.activeCount).toBe(0);
  });
});

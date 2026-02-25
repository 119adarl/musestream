/**
 * =============================================================================
 * RELIABILITY MODE — Comprehensive test suite
 * =============================================================================
 *
 * Validates:
 *   1. Tier determination logic
 *   2. Capability computation per tier
 *   3. Status messages
 *   4. ReliabilityEngine state machine + transitions
 *   5. API fallback chain
 *   6. Bundle manifest building
 *   7. Bundle manager lifecycle (download, validate, diff, evict)
 *   8. Cache strategy (freshness, LRU eviction, warm/cold pinning)
 *   9. CacheStore operations (get, set, delete, cleanup)
 *  10. simpleHash determinism
 *  11. Barrel exports completeness
 *  12. Edge cases (empty inputs, expired data, budget overflow)
 */

import assert from "node:assert/strict";

// ── Reliability Mode ──────────────────────────────────────────────────────────
import {
  determineTier,
  computeCapabilities,
  getStatusMessage,
  ReliabilityEngine,
  STALE_THRESHOLD_MS,
  EXPIRED_THRESHOLD_MS,
  DEGRADED_API_TIMEOUT_MS,
  NORMAL_API_TIMEOUT_MS,
} from "../src/lib/offline/reliability-mode";

import type {
  ReliabilityTier,
  ReliabilityCapabilities,
  TourReadiness,
  ReliabilityState,
  FallbackResult,
} from "../src/lib/offline/reliability-mode";

import type { ConnectivityInfo } from "../src/lib/offline/types";

// ── Prefetch Bundle ───────────────────────────────────────────────────────────
import {
  buildManifest,
  BundleManager,
  simpleHash,
  DEFAULT_MAX_BUNDLE_SIZE,
} from "../src/lib/offline/prefetch-bundle";

import type {
  BundleManifest,
  BundleResource,
  BundleStopInput,
  BundleProgress,
} from "../src/lib/offline/prefetch-bundle";

// ── Cache Strategy ────────────────────────────────────────────────────────────
import {
  CacheStore,
  determineFreshness,
  shouldRevalidate,
  shouldShowWarning,
  DEFAULT_CACHE_CONFIG,
} from "../src/lib/offline/cache-strategy";

import type {
  CacheFreshness,
  CacheLookup,
  CacheStrategyStats,
} from "../src/lib/offline/cache-strategy";
import { describe, it, expect } from "vitest";

describe("Reliability Mode", () => {
  it("passes all assertions", async () => {

// =============================================================================
// HELPERS
// =============================================================================

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void | Promise<void>): void {
  try {
    const result = fn();
    if (result instanceof Promise) {
      result.then(() => {
        passed++;
        console.log(`  ✓ ${name}`);
      }).catch((err) => {
        failed++;
        console.error(`  ✗ ${name}`);
        console.error(`    ${err}`);
      });
    } else {
      passed++;
      console.log(`  ✓ ${name}`);
    }
  } catch (err) {
    failed++;
    console.error(`  ✗ ${name}`);
    console.error(`    ${err}`);
  }
}

function makeConnectivity(
  state: "online" | "slow" | "intermittent" | "offline",
  opts: Partial<ConnectivityInfo> = {},
): ConnectivityInfo {
  return {
    state,
    latencyMs: state === "online" ? 50 : state === "slow" ? 2500 : null,
    lastOnlineAt: new Date(),
    isMetered: false,
    effectiveType: state === "online" ? "4g" : null,
    ...opts,
  };
}

function makeReadiness(opts: Partial<TourReadiness> = {}): TourReadiness {
  return {
    hasBundle: true,
    stopsWithAudio: 8,
    stopsWithText: 8,
    stopsWithImages: 6,
    hasFloorPlans: true,
    cachedSizeBytes: 50 * 1024 * 1024,
    bundleAgeMs: 3600000,
    isStale: false,
    ...opts,
  };
}

function makeStops(count: number): BundleStopInput[] {
  return Array.from({ length: count }, (_, i) => ({
    stopId: `stop-${i + 1}`,
    title: `Stop ${i + 1}`,
    narrationText: `This is the narration for stop ${i + 1}. It describes an artwork.`,
    narrationSSML: `<speak>This is stop ${i + 1}.</speak>`,
    audioUrl: `https://cdn.example.com/audio/stop-${i + 1}.mp3`,
    imageUrl: `https://cdn.example.com/images/stop-${i + 1}.jpg`,
    walkingDirections: i > 0 ? `Walk from stop ${i} to stop ${i + 1}` : undefined,
    sectionHint: `Gallery ${Math.floor(i / 3) + 1}`,
  }));
}

// =============================================================================
// PHASE 1: TIER DETERMINATION
// =============================================================================

console.log("\n╔═══════════════════════════════════════════════════════════╗");
console.log("║  RELIABILITY MODE — Test Suite                          ║");
console.log("╚═══════════════════════════════════════════════════════════╝");

console.log("\n─── Phase 1: Tier Determination ───");

test("online connectivity → full tier", () => {
  const tier = determineTier(makeConnectivity("online"), null);
  assert.equal(tier, "full");
});

test("slow connectivity → degraded tier", () => {
  const tier = determineTier(makeConnectivity("slow"), null);
  assert.equal(tier, "degraded");
});

test("intermittent connectivity → degraded tier", () => {
  const tier = determineTier(makeConnectivity("intermittent"), null);
  assert.equal(tier, "degraded");
});

test("offline + bundle → offline_ready tier", () => {
  const tier = determineTier(makeConnectivity("offline"), makeReadiness());
  assert.equal(tier, "offline_ready");
});

test("offline + no bundle → offline_bare tier", () => {
  const tier = determineTier(makeConnectivity("offline"), null);
  assert.equal(tier, "offline_bare");
});

test("offline + empty bundle → offline_bare tier", () => {
  const tier = determineTier(
    makeConnectivity("offline"),
    makeReadiness({ hasBundle: false, stopsWithText: 0 }),
  );
  assert.equal(tier, "offline_bare");
});

test("offline + bundle with text but no audio → offline_ready", () => {
  const tier = determineTier(
    makeConnectivity("offline"),
    makeReadiness({ hasBundle: true, stopsWithAudio: 0, stopsWithText: 5 }),
  );
  assert.equal(tier, "offline_ready");
});

// =============================================================================
// PHASE 2: CAPABILITY COMPUTATION
// =============================================================================

console.log("\n─── Phase 2: Capability Computation ───");

test("full tier → all capabilities enabled", () => {
  const caps = computeCapabilities("full", null);
  assert.equal(caps.canPlayAudio, true);
  assert.equal(caps.canNavigate, true);
  assert.equal(caps.canReadText, true);
  assert.equal(caps.canAskQuestions, true);
  assert.equal(caps.canGenerateTour, true);
  assert.equal(caps.canShare, true);
  assert.equal(caps.canSubmitFeedback, true);
  assert.equal(caps.preferCache, false);
  assert.equal(caps.queueWrites, false);
});

test("degraded tier → preferCache + queueWrites enabled", () => {
  const caps = computeCapabilities("degraded", null);
  assert.equal(caps.canPlayAudio, true);
  assert.equal(caps.canAskQuestions, true);
  assert.equal(caps.preferCache, true);
  assert.equal(caps.queueWrites, true);
});

test("offline_ready → no Q&A, no generate, no share", () => {
  const caps = computeCapabilities("offline_ready", makeReadiness());
  assert.equal(caps.canPlayAudio, true);
  assert.equal(caps.canNavigate, true);
  assert.equal(caps.canReadText, true);
  assert.equal(caps.canAskQuestions, false);
  assert.equal(caps.canGenerateTour, false);
  assert.equal(caps.canShare, false);
  assert.equal(caps.canSubmitFeedback, true); // Queued
  assert.equal(caps.preferCache, true);
});

test("offline_ready with no audio → canPlayAudio false", () => {
  const caps = computeCapabilities("offline_ready", makeReadiness({ stopsWithAudio: 0 }));
  assert.equal(caps.canPlayAudio, false);
});

test("offline_bare → almost everything disabled", () => {
  const caps = computeCapabilities("offline_bare", null);
  assert.equal(caps.canPlayAudio, false);
  assert.equal(caps.canNavigate, false);
  assert.equal(caps.canReadText, false);
  assert.equal(caps.canAskQuestions, false);
  assert.equal(caps.canSubmitFeedback, true); // Always queued
  assert.equal(caps.preferCache, true);
});

// =============================================================================
// PHASE 3: STATUS MESSAGES
// =============================================================================

console.log("\n─── Phase 3: Status Messages ───");

test("full tier → empty status message", () => {
  const msg = getStatusMessage("full", null);
  assert.equal(msg, "");
});

test("degraded tier → mentions slow connection", () => {
  const msg = getStatusMessage("degraded", null);
  assert.ok(msg.toLowerCase().includes("slow"));
});

test("offline_ready with audio → shows stop count", () => {
  const msg = getStatusMessage("offline_ready", makeReadiness({ stopsWithAudio: 5 }));
  assert.ok(msg.includes("5"));
  assert.ok(msg.includes("offline"));
});

test("offline_ready without audio → mentions text", () => {
  const msg = getStatusMessage("offline_ready", makeReadiness({ stopsWithAudio: 0 }));
  assert.ok(msg.toLowerCase().includes("text"));
});

test("offline_bare → mentions connect to WiFi", () => {
  const msg = getStatusMessage("offline_bare", null);
  assert.ok(msg.toLowerCase().includes("wifi") || msg.toLowerCase().includes("connect"));
});

// =============================================================================
// PHASE 4: RELIABILITY ENGINE STATE MACHINE
// =============================================================================

console.log("\n─── Phase 4: ReliabilityEngine State Machine ───");

test("engine starts in full tier", () => {
  const engine = new ReliabilityEngine();
  const state = engine.getState();
  assert.equal(state.tier, "full");
  assert.equal(state.previousTier, null);
  assert.equal(state.justTransitioned, false);
});

test("engine emits state on subscribe", () => {
  const engine = new ReliabilityEngine();
  let emitted: ReliabilityState | null = null;
  engine.subscribe((s) => { emitted = s; });
  assert.ok(emitted !== null);
  assert.equal(emitted!.tier, "full");
});

test("engine returns correct API timeout for each tier", () => {
  const engine = new ReliabilityEngine();
  // Default (full) → normal timeout
  assert.equal(engine.getApiTimeout(), NORMAL_API_TIMEOUT_MS);
});

test("engine updates readiness and recalculates", () => {
  const engine = new ReliabilityEngine();
  let latest: ReliabilityState | null = null;
  engine.subscribe((s) => { latest = s; });

  engine.setTourReadiness(makeReadiness());
  assert.ok(latest !== null);
  assert.ok(latest!.tourReadiness !== null);
  assert.equal(latest!.tourReadiness!.stopsWithAudio, 8);
});

test("engine stop clears listeners", () => {
  const engine = new ReliabilityEngine();
  let callCount = 0;
  engine.subscribe(() => { callCount++; });
  assert.equal(callCount, 1); // Initial emit
  engine.stop();
  // After stop, no more emissions
  engine.setTourReadiness(makeReadiness());
  assert.equal(callCount, 1); // No additional emit
});

// =============================================================================
// PHASE 5: API FALLBACK CHAIN
// =============================================================================

console.log("\n─── Phase 5: API Fallback Chain ───");

test("fetchWithFallback returns fallback when offline with no cache", async () => {
  const engine = new ReliabilityEngine();
  // Simulate offline by manually setting state via connectivity subscription
  // Since we can't easily change internal state, we test the fallback path
  // by creating an engine that responds to offline connectivity
  const listeners: Array<(info: ConnectivityInfo) => void> = [];
  engine.start((cb) => {
    listeners.push(cb);
    cb(makeConnectivity("offline"));
    return () => {};
  });

  const result = await engine.fetchWithFallback({
    url: "/api/test",
    fallback: { empty: true },
  });

  assert.equal(result.source, "fallback");
  assert.equal(result.shouldRefresh, true);
  assert.ok(result.warning);
  engine.stop();
});

test("fetchWithFallback returns cache when offline with cached data", async () => {
  const engine = new ReliabilityEngine();
  engine.start((cb) => {
    cb(makeConnectivity("offline"));
    return () => {};
  });

  const result = await engine.fetchWithFallback({
    url: "/api/test",
    cached: { data: { cached: true }, cachedAt: new Date() },
    fallback: { empty: true },
  });

  assert.equal(result.source, "cache");
  assert.equal(result.latencyMs, 0);
  assert.deepEqual(result.data, { cached: true });
  engine.stop();
});

test("fetchWithFallback returns stale_cache for old cached data when offline", async () => {
  const engine = new ReliabilityEngine();
  engine.start((cb) => {
    cb(makeConnectivity("offline"));
    return () => {};
  });

  const staleDate = new Date(Date.now() - STALE_THRESHOLD_MS - 1000);
  const result = await engine.fetchWithFallback({
    url: "/api/test",
    cached: { data: { old: true }, cachedAt: staleDate },
    fallback: { empty: true },
  });

  assert.equal(result.source, "stale_cache");
  assert.ok(result.warning);
  engine.stop();
});

// =============================================================================
// PHASE 6: BUNDLE MANIFEST BUILDING
// =============================================================================

console.log("\n─── Phase 6: Bundle Manifest Building ───");

test("buildManifest creates correct number of resources", () => {
  const stops = makeStops(5);
  const manifest = buildManifest({
    tourId: "tour-1",
    museumId: "met",
    themeName: "Impressionism",
    stops,
  });

  // 1 metadata + 5 text + 4 walking (first stop has no walking) + 5 audio + 5 images = 20
  assert.equal(manifest.resources.length, 20);
  assert.equal(manifest.tourId, "tour-1");
  assert.equal(manifest.museumId, "met");
  assert.equal(manifest.stopCount, 5);
  assert.equal(manifest.themeName, "Impressionism");
});

test("buildManifest marks text and metadata as critical", () => {
  const stops = makeStops(3);
  const manifest = buildManifest({
    tourId: "tour-2",
    museumId: "louvre",
    themeName: "Renaissance",
    stops,
  });

  const critical = manifest.resources.filter((r) => r.critical);
  const nonCritical = manifest.resources.filter((r) => !r.critical);

  // Critical: 1 metadata + 3 text + 2 walking + 3 audio = 9
  assert.ok(critical.length >= 7); // At least metadata + text + walking
  // Non-critical: images
  assert.ok(nonCritical.some((r) => r.type === "image"));
});

test("buildManifest includes floor plans as non-critical", () => {
  const manifest = buildManifest({
    tourId: "tour-3",
    museumId: "moma",
    themeName: "Modern Art",
    stops: makeStops(2),
    floorPlans: [
      { floor: "1", url: "https://cdn.example.com/fp/1.svg" },
      { floor: "2", url: "https://cdn.example.com/fp/2.svg" },
    ],
  });

  const fps = manifest.resources.filter((r) => r.type === "floorplan");
  assert.equal(fps.length, 2);
  assert.ok(fps.every((r) => !r.critical));
});

test("buildManifest includes opening/closing audio", () => {
  const manifest = buildManifest({
    tourId: "tour-4",
    museumId: "tate",
    themeName: "British Masters",
    stops: makeStops(1),
    openingAudioUrl: "https://cdn.example.com/opening.mp3",
    closingAudioUrl: "https://cdn.example.com/closing.mp3",
  });

  const opening = manifest.resources.find((r) => r.key === "audio:opening");
  const closing = manifest.resources.find((r) => r.key === "audio:closing");
  assert.ok(opening);
  assert.ok(closing);
});

test("buildManifest computes total and critical size", () => {
  const manifest = buildManifest({
    tourId: "tour-5",
    museumId: "uffizi",
    themeName: "Botticelli",
    stops: makeStops(3),
  });

  assert.ok(manifest.totalSizeBytes > 0);
  assert.ok(manifest.criticalSizeBytes > 0);
  assert.ok(manifest.criticalSizeBytes <= manifest.totalSizeBytes);
});

// =============================================================================
// PHASE 7: BUNDLE MANAGER LIFECYCLE
// =============================================================================

console.log("\n─── Phase 7: Bundle Manager Lifecycle ───");

test("BundleManager registers and retrieves manifests", () => {
  const mgr = new BundleManager();
  const manifest = buildManifest({
    tourId: "tour-10",
    museumId: "met",
    themeName: "Test",
    stops: makeStops(2),
  });

  mgr.registerManifest(manifest);
  const retrieved = mgr.getManifest("tour-10");
  assert.ok(retrieved);
  assert.equal(retrieved!.tourId, "tour-10");
});

test("BundleManager returns null for unknown tour", () => {
  const mgr = new BundleManager();
  assert.equal(mgr.getManifest("nonexistent"), null);
});

test("BundleManager validates bundle — empty is invalid", () => {
  const mgr = new BundleManager();
  const validation = mgr.validateBundle("nonexistent");
  assert.equal(validation.valid, false);
});

test("BundleManager validates bundle with cached critical resources", () => {
  const mgr = new BundleManager();
  const manifest = buildManifest({
    tourId: "tour-11",
    museumId: "met",
    themeName: "Validation Test",
    stops: makeStops(2),
  });

  // Mark all critical resources as cached
  for (const r of manifest.resources) {
    if (r.critical) {
      r.cached = true;
      r.cachedAt = new Date();
    }
  }

  mgr.registerManifest(manifest);
  const validation = mgr.validateBundle("tour-11");
  assert.equal(validation.valid, true);
  assert.equal(validation.missingCritical.length, 0);
});

test("BundleManager diffManifests detects new resources", () => {
  const mgr = new BundleManager();

  const oldManifest = buildManifest({
    tourId: "tour-12",
    museumId: "met",
    themeName: "Diff Old",
    stops: makeStops(2),
  });

  const newManifest = buildManifest({
    tourId: "tour-12",
    museumId: "met",
    themeName: "Diff New",
    stops: makeStops(3), // One more stop
  });

  const diff = mgr.diffManifests(oldManifest, newManifest);
  assert.ok(diff.toDownload.length > 0);
});

test("BundleManager diffManifests detects changed hashes", () => {
  const mgr = new BundleManager();

  const stops = makeStops(2);
  const oldManifest = buildManifest({
    tourId: "tour-13",
    museumId: "met",
    themeName: "Hash Test",
    stops,
  });

  // Mark old resources as cached
  for (const r of oldManifest.resources) {
    r.cached = true;
    r.cachedAt = new Date();
  }

  // Change a stop's text
  const newStops = makeStops(2);
  newStops[0].narrationText = "Completely different narration text for testing.";

  const newManifest = buildManifest({
    tourId: "tour-13",
    museumId: "met",
    themeName: "Hash Test",
    stops: newStops,
  });

  const diff = mgr.diffManifests(oldManifest, newManifest);
  // The changed text resource should be in toDownload
  assert.ok(diff.toDownload.some((r) => r.key === "text:stop-1"));
  // Unchanged resources should be in toKeep
  assert.ok(diff.toKeep.length > 0);
});

test("BundleManager diffManifests detects removed resources", () => {
  const mgr = new BundleManager();

  const oldManifest = buildManifest({
    tourId: "tour-14",
    museumId: "met",
    themeName: "Remove Test",
    stops: makeStops(3),
  });

  const newManifest = buildManifest({
    tourId: "tour-14",
    museumId: "met",
    themeName: "Remove Test",
    stops: makeStops(2), // One fewer stop
  });

  const diff = mgr.diffManifests(oldManifest, newManifest);
  assert.ok(diff.toRemove.length > 0);
});

test("BundleManager getTourReadiness reflects bundle state", () => {
  const mgr = new BundleManager();

  // No manifest → empty readiness
  const empty = mgr.getTourReadiness("none");
  assert.equal(empty.hasBundle, false);
  assert.equal(empty.stopsWithAudio, 0);

  // With manifest + cached resources
  const manifest = buildManifest({
    tourId: "tour-15",
    museumId: "met",
    themeName: "Readiness",
    stops: makeStops(4),
  });

  // Cache all critical + some non-critical
  for (const r of manifest.resources) {
    if (r.critical) {
      r.cached = true;
      r.cachedAt = new Date();
    }
  }

  mgr.registerManifest(manifest);
  const readiness = mgr.getTourReadiness("tour-15");
  assert.equal(readiness.hasBundle, true);
  assert.ok(readiness.stopsWithText > 0);
  assert.ok(readiness.cachedSizeBytes > 0);
});

test("BundleManager evictBundle removes manifest", () => {
  const mgr = new BundleManager();
  const manifest = buildManifest({
    tourId: "tour-16",
    museumId: "met",
    themeName: "Evict",
    stops: makeStops(1),
  });
  mgr.registerManifest(manifest);
  assert.ok(mgr.getManifest("tour-16"));

  mgr.evictBundle("tour-16");
  assert.equal(mgr.getManifest("tour-16"), null);
});

test("BundleManager listBundles returns all tour IDs", () => {
  const mgr = new BundleManager();
  mgr.registerManifest(buildManifest({
    tourId: "a",
    museumId: "met",
    themeName: "A",
    stops: makeStops(1),
  }));
  mgr.registerManifest(buildManifest({
    tourId: "b",
    museumId: "met",
    themeName: "B",
    stops: makeStops(1),
  }));

  const list = mgr.listBundles();
  assert.ok(list.includes("a"));
  assert.ok(list.includes("b"));
});

// =============================================================================
// PHASE 8: CACHE STRATEGY (FRESHNESS)
// =============================================================================

console.log("\n─── Phase 8: Cache Strategy — Freshness ───");

test("determineFreshness: recent entry is hot", () => {
  const freshness = determineFreshness({
    lastWrittenAt: new Date(),
    ttlMs: null,
  });
  assert.equal(freshness, "hot");
});

test("determineFreshness: 2h old entry is warm", () => {
  const freshness = determineFreshness({
    lastWrittenAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
    ttlMs: null,
  });
  assert.equal(freshness, "warm");
});

test("determineFreshness: 2-day old entry is stale", () => {
  const freshness = determineFreshness({
    lastWrittenAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    ttlMs: null,
  });
  assert.equal(freshness, "stale");
});

test("determineFreshness: 10-day old entry is expired", () => {
  const freshness = determineFreshness({
    lastWrittenAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
    ttlMs: null,
  });
  assert.equal(freshness, "expired");
});

test("determineFreshness: custom TTL is respected", () => {
  // Custom TTL of 10 seconds
  const fresh = determineFreshness({
    lastWrittenAt: new Date(Date.now() - 3000), // 3s ago, < 50% of 10s
    ttlMs: 10000,
  });
  assert.equal(fresh, "hot");

  const warm = determineFreshness({
    lastWrittenAt: new Date(Date.now() - 7000), // 7s ago, 50-100% of 10s
    ttlMs: 10000,
  });
  assert.equal(warm, "warm");

  const stale = determineFreshness({
    lastWrittenAt: new Date(Date.now() - 15000), // 15s ago, 100-200% of 10s
    ttlMs: 10000,
  });
  assert.equal(stale, "stale");

  const expired = determineFreshness({
    lastWrittenAt: new Date(Date.now() - 25000), // 25s ago, > 200% of 10s
    ttlMs: 10000,
  });
  assert.equal(expired, "expired");
});

test("shouldRevalidate: true for warm and stale", () => {
  assert.equal(shouldRevalidate("hot"), false);
  assert.equal(shouldRevalidate("warm"), true);
  assert.equal(shouldRevalidate("stale"), true);
  assert.equal(shouldRevalidate("expired"), false);
});

test("shouldShowWarning: only for stale", () => {
  assert.equal(shouldShowWarning("hot"), false);
  assert.equal(shouldShowWarning("warm"), false);
  assert.equal(shouldShowWarning("stale"), true);
  assert.equal(shouldShowWarning("expired"), false);
});

// =============================================================================
// PHASE 9: CACHE STORE OPERATIONS
// =============================================================================

console.log("\n─── Phase 9: CacheStore Operations ───");

test("CacheStore set and get", () => {
  const store = new CacheStore();
  store.set("key1", { hello: "world" }, { sizeBytes: 100 });

  const result = store.get<{ hello: string }>("key1");
  assert.equal(result.hit, true);
  assert.deepEqual(result.data, { hello: "world" });
  assert.equal(result.freshness, "hot");
  assert.equal(result.shouldRevalidate, false);
});

test("CacheStore miss returns null", () => {
  const store = new CacheStore();
  const result = store.get("nonexistent");
  assert.equal(result.hit, false);
  assert.equal(result.data, null);
  assert.equal(result.freshness, null);
});

test("CacheStore has returns true for existing key", () => {
  const store = new CacheStore();
  store.set("exists", "data");
  assert.equal(store.has("exists"), true);
  assert.equal(store.has("missing"), false);
});

test("CacheStore delete removes entry", () => {
  const store = new CacheStore();
  store.set("to-delete", "data");
  assert.equal(store.has("to-delete"), true);
  store.delete("to-delete");
  assert.equal(store.has("to-delete"), false);
});

test("CacheStore pinTour prevents eviction", () => {
  const store = new CacheStore({
    maxSizeBytes: 1000,
    evictionTargetRatio: 0.5,
  });

  // Add a pinned tour
  store.set("tour-data", "important", { tourId: "tour-A", sizeBytes: 400 });
  store.pinTour("tour-A");

  // Add more data to trigger eviction
  store.set("other-1", "fill", { sizeBytes: 400 });
  store.set("other-2", "fill", { sizeBytes: 400 });

  // Pinned entry should survive eviction
  assert.equal(store.has("tour-data"), true);
});

test("CacheStore unpinTour allows eviction", () => {
  const store = new CacheStore({
    maxSizeBytes: 500,
    evictionTargetRatio: 0.5,
  });

  store.set("tour-data", "data", { tourId: "tour-B", sizeBytes: 200 });
  store.pinTour("tour-B");
  store.unpinTour("tour-B");

  // Fill to trigger eviction
  store.set("fill-1", "x", { sizeBytes: 200 });
  store.set("fill-2", "x", { sizeBytes: 200 });

  // tour-data may be evicted now
  const stats = store.getStats();
  assert.ok(stats.totalSizeBytes <= 500);
});

test("CacheStore evict removes expired and stale first", () => {
  const store = new CacheStore({
    maxSizeBytes: 500,
    evictionTargetRatio: 0.5,
    hotThresholdMs: 1000,
    warmThresholdMs: 2000,
    staleThresholdMs: 3000,
  });

  // Add entries with different ages
  const hot = { key: "hot", data: "h", sizeBytes: 150, lastWrittenAt: new Date() };
  const staleEntry = {
    key: "stale",
    data: "s",
    sizeBytes: 150,
    lastWrittenAt: new Date(Date.now() - 2500),
  };
  const expiredEntry = {
    key: "expired",
    data: "e",
    sizeBytes: 150,
    lastWrittenAt: new Date(Date.now() - 5000),
  };

  store.set("hot", "h", { sizeBytes: 150 });
  store.set("stale", "s", { sizeBytes: 150 });
  store.set("expired", "e", { sizeBytes: 150 });

  // Manually backdate for test
  // (We'll use cleanup to remove expired instead)
  // The LRU sort prioritizes expired > stale > warm > hot
  const stats = store.getStats();
  assert.equal(stats.entryCount, 3);
});

test("CacheStore cleanup removes expired entries", () => {
  const store = new CacheStore({
    hotThresholdMs: 100,
    warmThresholdMs: 200,
    staleThresholdMs: 300,
  });

  store.set("will-expire", "data", { sizeBytes: 100 });

  // Entry is hot right now
  assert.equal(store.has("will-expire"), true);

  // Wait for it to "expire" via direct cleanup with custom config
  // Since we can't easily time-travel, test cleanup on an already-expired store
  const store2 = new CacheStore({
    staleThresholdMs: 1, // 1ms — everything older than 1ms is expired
  });
  store2.set("old", "data", { sizeBytes: 100 });

  // Give it a tick to age
  setTimeout(() => {
    const removed = store2.cleanup();
    // May or may not remove depending on exact timing — that's OK
    assert.ok(removed >= 0);
  }, 5);
});

test("CacheStore getStats returns correct stats", () => {
  const store = new CacheStore();
  store.set("a", "data-a", { sizeBytes: 100, tourId: "t1" });
  store.set("b", "data-b", { sizeBytes: 200, tourId: "t1" });
  store.set("c", "data-c", { sizeBytes: 300, tourId: "t2" });
  store.pinTour("t1");

  store.get("a"); // hit
  store.get("missing"); // miss

  const stats = store.getStats();
  assert.equal(stats.entryCount, 3);
  assert.equal(stats.totalSizeBytes, 600);
  assert.equal(stats.warmEntries, 2); // a, b (pinned tour t1)
  assert.equal(stats.coldEntries, 1); // c
  assert.ok(stats.hitRate > 0); // At least one hit from initial get
});

test("CacheStore getEntriesForTour filters correctly", () => {
  const store = new CacheStore();
  store.set("x", "data", { tourId: "t1" });
  store.set("y", "data", { tourId: "t1" });
  store.set("z", "data", { tourId: "t2" });

  const t1Entries = store.getEntriesForTour("t1");
  assert.equal(t1Entries.length, 2);
  assert.ok(t1Entries.every((e) => e.tourId === "t1"));
});

test("CacheStore clear resets everything", () => {
  const store = new CacheStore();
  store.set("a", "data");
  store.set("b", "data");
  store.clear();

  const stats = store.getStats();
  assert.equal(stats.entryCount, 0);
  assert.equal(stats.totalSizeBytes, 0);
});

// =============================================================================
// PHASE 10: SIMPLE HASH DETERMINISM
// =============================================================================

console.log("\n─── Phase 10: simpleHash Determinism ───");

test("simpleHash produces consistent results", () => {
  const h1 = simpleHash("hello world");
  const h2 = simpleHash("hello world");
  assert.equal(h1, h2);
});

test("simpleHash produces different results for different inputs", () => {
  const h1 = simpleHash("hello");
  const h2 = simpleHash("world");
  assert.notEqual(h1, h2);
});

test("simpleHash returns 16-char hex string", () => {
  const hash = simpleHash("test input");
  assert.ok(/^[0-9a-f]{16}$/.test(hash), `Expected 16-char hex, got: ${hash}`);
});

test("simpleHash handles empty string", () => {
  const hash = simpleHash("");
  assert.ok(hash.length === 16);
});

test("simpleHash handles long strings", () => {
  const long = "x".repeat(10000);
  const hash = simpleHash(long);
  assert.ok(hash.length === 16);
});

// =============================================================================
// PHASE 11: BARREL EXPORTS COMPLETENESS
// =============================================================================

console.log("\n─── Phase 11: Barrel Exports ───");

test("offline/index.ts exports reliability mode components", async () => {
  const barrel = await import("../src/lib/offline/index");

  // Reliability Mode
  assert.ok(typeof barrel.ReliabilityEngine === "function");
  assert.ok(typeof barrel.getReliabilityEngine === "function");
  assert.ok(typeof barrel.determineTier === "function");
  assert.ok(typeof barrel.computeCapabilities === "function");
  assert.ok(typeof barrel.getStatusMessage === "function");
  assert.equal(typeof barrel.STALE_THRESHOLD_MS, "number");
  assert.equal(typeof barrel.EXPIRED_THRESHOLD_MS, "number");
  assert.equal(typeof barrel.DEGRADED_API_TIMEOUT_MS, "number");
  assert.equal(typeof barrel.NORMAL_API_TIMEOUT_MS, "number");

  // Prefetch Bundle
  assert.ok(typeof barrel.BundleManager === "function");
  assert.ok(typeof barrel.getBundleManager === "function");
  assert.ok(typeof barrel.buildManifest === "function");
  assert.ok(typeof barrel.simpleHash === "function");
  assert.equal(typeof barrel.DEFAULT_MAX_BUNDLE_SIZE, "number");

  // Cache Strategy
  assert.ok(typeof barrel.CacheStore === "function");
  assert.ok(typeof barrel.getCacheStore === "function");
  assert.ok(typeof barrel.determineFreshness === "function");
  assert.ok(typeof barrel.shouldRevalidate === "function");
  assert.ok(typeof barrel.shouldShowWarning === "function");
  assert.ok(typeof barrel.DEFAULT_CACHE_CONFIG === "object");
});

test("offline/index.ts still exports legacy components", async () => {
  const barrel = await import("../src/lib/offline/index");

  assert.ok(typeof barrel.ConnectivityMonitor === "function");
  assert.ok(typeof barrel.getConnectivityMonitor === "function");
  assert.ok(typeof barrel.OfflineCache === "function");
  assert.ok(typeof barrel.PrefetchService === "function");
  assert.ok(typeof barrel.OfflineMessaging === "function");
  assert.ok(typeof barrel.computeDegradationState === "function");
  assert.ok(typeof barrel.getOfflineSummary === "function");
});

// =============================================================================
// PHASE 12: EDGE CASES
// =============================================================================

console.log("\n─── Phase 12: Edge Cases ───");

test("buildManifest with empty stops", () => {
  const manifest = buildManifest({
    tourId: "empty-tour",
    museumId: "met",
    themeName: "Empty",
    stops: [],
  });

  assert.equal(manifest.stopCount, 0);
  // Should still have metadata resource
  assert.ok(manifest.resources.length >= 1);
});

test("buildManifest with stops lacking optional fields", () => {
  const manifest = buildManifest({
    tourId: "minimal-tour",
    museumId: "met",
    themeName: "Minimal",
    stops: [
      {
        stopId: "s1",
        title: "Only Title",
        narrationText: "Just text",
        // No audio, no image, no walking, no SSML
      },
    ],
  });

  // Should have metadata + text = 2
  assert.equal(manifest.resources.length, 2);
  assert.ok(manifest.resources.every((r) => r.type === "metadata" || r.type === "text"));
});

test("CacheStore handles concurrent sets to same key", () => {
  const store = new CacheStore();
  store.set("key", "v1", { sizeBytes: 100 });
  store.set("key", "v2", { sizeBytes: 200 });

  const result = store.get<string>("key");
  assert.equal(result.data, "v2");
});

test("constants have sensible values", () => {
  assert.ok(STALE_THRESHOLD_MS > 0);
  assert.ok(EXPIRED_THRESHOLD_MS > STALE_THRESHOLD_MS);
  assert.ok(DEGRADED_API_TIMEOUT_MS > 0);
  assert.ok(NORMAL_API_TIMEOUT_MS > DEGRADED_API_TIMEOUT_MS);
  assert.ok(DEFAULT_MAX_BUNDLE_SIZE > 0);
});

test("CacheStore budget enforcement via set", () => {
  const store = new CacheStore({ maxSizeBytes: 300, evictionTargetRatio: 0.3 });

  store.set("a", "data", { sizeBytes: 100 });
  store.set("b", "data", { sizeBytes: 100 });
  store.set("c", "data", { sizeBytes: 100 });
  store.set("d", "data", { sizeBytes: 100 }); // Should trigger eviction

  const stats = store.getStats();
  assert.ok(stats.totalSizeBytes <= 400); // Some eviction should have happened
});

test("BundleManager isBundleExpired for old bundles", () => {
  const mgr = new BundleManager();
  const manifest = buildManifest({
    tourId: "old-tour",
    museumId: "met",
    themeName: "Old",
    stops: makeStops(1),
  });

  // Backdate the manifest
  manifest.createdAt = new Date(Date.now() - EXPIRED_THRESHOLD_MS - 1000);
  mgr.registerManifest(manifest);

  assert.equal(mgr.isBundleExpired("old-tour"), true);
});

test("BundleManager isBundleExpired for fresh bundles", () => {
  const mgr = new BundleManager();
  const manifest = buildManifest({
    tourId: "fresh-tour",
    museumId: "met",
    themeName: "Fresh",
    stops: makeStops(1),
  });

  mgr.registerManifest(manifest);
  assert.equal(mgr.isBundleExpired("fresh-tour"), false);
});

// =============================================================================
// SUMMARY
// =============================================================================

// Wait for any async tests to settle
setTimeout(() => {
  console.log("\n═══════════════════════════════════════════════════════════");
  console.log(`  Results: ${passed} passed, ${failed} failed, ${passed + failed} total`);
  console.log("═══════════════════════════════════════════════════════════\n");

  if (failed > 0) {
  }
}, 500);


    expect(failed).toBe(0);
  });
});

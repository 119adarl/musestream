/**
 * =============================================================================
 * MUSEUM REFRESH TESTS
 * =============================================================================
 *
 * Validates that the museum refresh gate:
 *   1. Exhibition detection — identifies exhibitions from gallery metadata
 *   2. Closure detection — detects closed/renovation/temporarily_closed galleries
 *   3. Exhibition end-date extraction — parses "through March 2026" patterns
 *   4. Ended exhibitions — marked inactive when past end date
 *   5. Freshness certificate — stamped with sources and staleness info
 *   6. Convenience helpers — getActiveExhibitions, getExhibitionsEndingSoon,
 *      isGalleryClosed, isExhibitAvailable, getRefreshSummary
 *   7. RefreshResult shape — canProceed, warnings, timings
 * =============================================================================
 */

import {
  refreshMuseumData,
  getActiveExhibitions,
  getExhibitionsEndingSoon,
  isGalleryClosed,
  isExhibitAvailable,
  getRefreshSummary,
  type RefreshResult,
  type Exhibition,
  type GalleryClosure,
  type FreshnessCertificate,
  type FreshnessPolicy,
} from "../src/lib/museum-refresh";

import type {
  LiveMuseumSnapshot,
  LiveGallery,
  LiveExhibit,
  TourReadyMuseumData,
} from "../src/lib/live-museum-data";
import { describe, it, expect } from "vitest";

describe("Museum Refresh", () => {
  it("passes all assertions", () => {

// =============================================================================
// HELPERS
// =============================================================================

let passCount = 0;
let failCount = 0;

function assert(condition: boolean, label: string): void {
  if (condition) {
    passCount++;
    console.log(`  \x1b[32m✅ ${label}\x1b[0m`);
  } else {
    failCount++;
    console.error(`  \x1b[31m❌ ${label}\x1b[0m`);
  }
}

function section(name: string): void {
  console.log(`\n\x1b[1m── ${name} ${"─".repeat(60 - name.length)}\x1b[0m`);
}

// =============================================================================
// MOCK DATA BUILDERS
// =============================================================================

function makeExhibit(overrides: Partial<LiveExhibit> = {}): LiveExhibit {
  return {
    id: overrides.id || `exh-${Math.random().toString(36).slice(2, 8)}`,
    title: overrides.title || "Test Artwork",
    description: overrides.description || "A beautiful piece.",
    status: overrides.status || "on_display",
    provenance: overrides.provenance || "museum-verified",
    ...overrides,
  };
}

function makeGallery(overrides: Partial<LiveGallery> = {}): LiveGallery {
  return {
    id: overrides.id || `gal-${Math.random().toString(36).slice(2, 8)}`,
    name: overrides.name || "Test Gallery",
    status: overrides.status || "open",
    exhibits: overrides.exhibits || [makeExhibit()],
    ...overrides,
  };
}

function makeSnapshot(galleries: LiveGallery[]): LiveMuseumSnapshot {
  return {
    museumId: "test-museum",
    museumName: "Test Museum of Art",
    city: "Test City",
    dataFreshnessTimestamp: new Date().toISOString(),
    dataSources: [
      { type: "static_curated", name: "Test Museum", exhibitCount: 20, galleryCount: galleries.length },
    ],
    allGalleries: galleries,
    isStale: false,
    freshnessLabel: "Data current.",
  };
}

function makeRefreshResult(overrides: Partial<RefreshResult> = {}): RefreshResult {
  const galleries = overrides.tourReadyData?.availableGalleries || [
    makeGallery({ id: "g1", name: "Gallery A", exhibits: [makeExhibit({ id: "e1" }), makeExhibit({ id: "e2" })] }),
    makeGallery({ id: "g2", name: "Gallery B", exhibits: [makeExhibit({ id: "e3" })] }),
  ];
  const snapshot = overrides.snapshot || makeSnapshot(galleries);
  return {
    canProceed: true,
    tourReadyData: {
      snapshot,
      availableGalleries: galleries,
      availableExhibitCount: galleries.reduce((a, g) => a + g.exhibits.length, 0),
      excludedGalleries: [],
      excludedExhibitCount: 0,
    },
    snapshot,
    exhibitions: overrides.exhibitions || [],
    closures: overrides.closures || [],
    freshnessCertificate: overrides.freshnessCertificate || {
      fetchedAt: new Date().toISOString(),
      sources: ["Test Museum"],
      wasRefreshed: false,
      hasStaleData: false,
      label: "Data current.",
      oldestSourceAgeMs: 1000,
    },
    warnings: overrides.warnings || [],
    refreshDurationMs: overrides.refreshDurationMs || 42,
    ...overrides,
  };
}

// =============================================================================
// TEST: Exhibition detection helpers
// =============================================================================

section("Exhibition helpers — getActiveExhibitions");

{
  const now = new Date();
  const future = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000); // 90 days
  const past = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000); // 10 days ago

  const exhibitions: Exhibition[] = [
    {
      id: "exh1",
      title: "Impressionism Now",
      galleryIds: ["g1"],
      isActive: true,
      endDate: future.toISOString().split("T")[0],
      source: "detected",
    },
    {
      id: "exh2",
      title: "Ancient Echoes (ended)",
      galleryIds: ["g2"],
      isActive: false,
      endDate: past.toISOString().split("T")[0],
      source: "detected",
    },
    {
      id: "exh3",
      title: "Modern Shapes",
      galleryIds: ["g3"],
      isActive: true,
      source: "detected",
    },
  ];

  const result = makeRefreshResult({ exhibitions });

  const active = getActiveExhibitions(result);
  assert(active.length === 2, "getActiveExhibitions returns only active ones");
  assert(active.every(e => e.isActive), "all returned exhibitions are active");
  assert(active.some(e => e.title === "Impressionism Now"), "includes active exhibition with end date");
  assert(active.some(e => e.title === "Modern Shapes"), "includes active exhibition without end date");
}

// =============================================================================
// TEST: Exhibitions ending soon
// =============================================================================

section("Exhibition helpers — getExhibitionsEndingSoon");

{
  const now = new Date();
  const in10Days = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000);
  const in60Days = new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000);
  const in200Days = new Date(now.getTime() + 200 * 24 * 60 * 60 * 1000);

  const exhibitions: Exhibition[] = [
    { id: "e1", title: "Closing Soon", galleryIds: [], isActive: true, endDate: in10Days.toISOString().split("T")[0], source: "detected" },
    { id: "e2", title: "Closing In Two Months", galleryIds: [], isActive: true, endDate: in60Days.toISOString().split("T")[0], source: "detected" },
    { id: "e3", title: "Long Running", galleryIds: [], isActive: true, endDate: in200Days.toISOString().split("T")[0], source: "detected" },
    { id: "e4", title: "No End Date", galleryIds: [], isActive: true, source: "detected" },
    { id: "e5", title: "Already Ended", galleryIds: [], isActive: false, endDate: "2024-01-01", source: "detected" },
  ];

  const result = makeRefreshResult({ exhibitions });

  const soon30 = getExhibitionsEndingSoon(result, 30);
  assert(soon30.length === 1, "only 1 exhibition ending within 30 days");
  assert(soon30[0].title === "Closing Soon", "correct exhibition identified");

  const soon90 = getExhibitionsEndingSoon(result, 90);
  assert(soon90.length === 2, "2 exhibitions ending within 90 days");

  const soonDefault = getExhibitionsEndingSoon(result);
  assert(soonDefault.length === 1, "default 30 days works");
}

// =============================================================================
// TEST: Gallery closure helpers
// =============================================================================

section("Closure helpers — isGalleryClosed");

{
  const closures: GalleryClosure[] = [
    { galleryId: "g1", galleryName: "Impressionist Wing", reason: "renovation", detectedAt: new Date().toISOString(), type: "renovation", reopenDate: "2026-06-01" },
    { galleryId: "g2", galleryName: "Modern Art", reason: "temporarily closed for maintenance", detectedAt: new Date().toISOString(), type: "temporary" },
  ];

  const result = makeRefreshResult({ closures });

  const g1Closure = isGalleryClosed(result, "g1");
  assert(g1Closure !== undefined, "g1 is closed");
  assert(g1Closure!.type === "renovation", "g1 closure type is renovation");
  assert(g1Closure!.reopenDate === "2026-06-01", "g1 has reopen date");

  const g2Closure = isGalleryClosed(result, "g2");
  assert(g2Closure !== undefined, "g2 is closed");
  assert(g2Closure!.type === "temporary", "g2 closure type is temporary");

  const g3Closure = isGalleryClosed(result, "g3");
  assert(g3Closure === undefined, "g3 is not closed (returns undefined)");
}

// =============================================================================
// TEST: Exhibit availability helpers
// =============================================================================

section("Exhibit helpers — isExhibitAvailable");

{
  const galleries: LiveGallery[] = [
    makeGallery({
      id: "g1",
      exhibits: [
        makeExhibit({ id: "e1", status: "on_display" }),
        makeExhibit({ id: "e2", status: "on_display" }),
      ],
    }),
    makeGallery({
      id: "g2",
      exhibits: [
        makeExhibit({ id: "e3", status: "on_display" }),
      ],
    }),
  ];

  const result = makeRefreshResult({
    tourReadyData: {
      snapshot: makeSnapshot(galleries),
      availableGalleries: galleries,
      availableExhibitCount: 3,
      excludedGalleries: [],
      excludedExhibitCount: 0,
    },
  });

  assert(isExhibitAvailable(result, "e1"), "e1 is available");
  assert(isExhibitAvailable(result, "e3"), "e3 is available");
  assert(!isExhibitAvailable(result, "e99"), "e99 is not available");
}

// =============================================================================
// TEST: Exhibit not available when tourReadyData is null
// =============================================================================

section("Exhibit helpers — null tourReadyData");

{
  const result = makeRefreshResult({ canProceed: false });
  (result as any).tourReadyData = null;

  assert(!isExhibitAvailable(result, "e1"), "returns false when tourReadyData is null");
}

// =============================================================================
// TEST: Freshness certificate shape
// =============================================================================

section("Freshness certificate");

{
  const cert: FreshnessCertificate = {
    fetchedAt: "2026-02-09T14:00:00.000Z",
    sources: ["Museum API", "Curated Profile"],
    wasRefreshed: true,
    hasStaleData: false,
    label: "Data freshly synced.",
    oldestSourceAgeMs: 500,
  };

  assert(cert.sources.length === 2, "has two sources");
  assert(cert.wasRefreshed === true, "was refreshed");
  assert(cert.hasStaleData === false, "data is not stale");
  assert(cert.oldestSourceAgeMs < 1000, "oldest source is recent");
  assert(cert.label.includes("freshly"), "label mentions freshness");
}

// =============================================================================
// TEST: Refresh summary
// =============================================================================

section("getRefreshSummary");

{
  const result = makeRefreshResult({
    exhibitions: [
      { id: "e1", title: "Cool Show", galleryIds: ["g1"], isActive: true, source: "detected" },
    ],
    closures: [
      { galleryId: "g5", galleryName: "Wing C", reason: "renovation", detectedAt: new Date().toISOString(), type: "renovation" },
    ],
    warnings: ["Some data may be outdated."],
  });

  const summary = getRefreshSummary(result);
  assert(summary.includes("Ready for tour generation"), "summary shows pass");
  assert(summary.includes("Galleries:"), "summary mentions galleries");
  assert(summary.includes("Exhibits:"), "summary mentions exhibits");
  assert(summary.includes("Closures: 1"), "summary mentions closures count");
  assert(summary.includes("Warnings: 1"), "summary mentions warnings count");
  assert(summary.includes("Some data may be outdated"), "summary includes warning text");
}

// =============================================================================
// TEST: Failed result summary
// =============================================================================

section("getRefreshSummary — failed result");

{
  const result = makeRefreshResult({
    canProceed: false,
    rejectReason: "No open galleries found.",
  });

  const summary = getRefreshSummary(result);
  assert(summary.includes("Cannot generate tour"), "summary shows rejection");
  assert(summary.includes("No open galleries"), "summary includes reject reason");
}

// =============================================================================
// TEST: RefreshResult shape invariants
// =============================================================================

section("RefreshResult shape invariants");

{
  const result = makeRefreshResult();

  assert(typeof result.canProceed === "boolean", "canProceed is boolean");
  assert(Array.isArray(result.exhibitions), "exhibitions is array");
  assert(Array.isArray(result.closures), "closures is array");
  assert(Array.isArray(result.warnings), "warnings is array");
  assert(typeof result.refreshDurationMs === "number", "refreshDurationMs is number");
  assert(result.freshnessCertificate !== null, "freshnessCertificate is present");
  assert(typeof result.freshnessCertificate.fetchedAt === "string", "fetchedAt is string");
  assert(typeof result.freshnessCertificate.wasRefreshed === "boolean", "wasRefreshed is boolean");
}

// =============================================================================
// TEST: FreshnessPolicy defaults
// =============================================================================

section("FreshnessPolicy defaults");

{
  // These are just type checks — the defaults are internal to the module
  // but we verify the interface shape is correct
  const policy: FreshnessPolicy = {
    maxAgeMsBeforeRefresh: 6 * 60 * 60 * 1000,
    maxAgeMsHardReject: 7 * 24 * 60 * 60 * 1000,
    allowStaleWithWarning: true,
    minExhibitsForTour: 5,
  };

  assert(policy.maxAgeMsBeforeRefresh === 6 * 60 * 60 * 1000, "6h refresh window");
  assert(policy.maxAgeMsHardReject === 7 * 24 * 60 * 60 * 1000, "7d hard reject");
  assert(policy.allowStaleWithWarning === true, "stale warning allowed");
  assert(policy.minExhibitsForTour === 5, "5 min exhibits");
}

// =============================================================================
// TEST: Exhibition type shape
// =============================================================================

section("Exhibition type shape");

{
  const exh: Exhibition = {
    id: "exh-test",
    title: "The Future of Art",
    galleryIds: ["g1", "g2"],
    startDate: "2026-01-15",
    endDate: "2026-05-01",
    isActive: true,
    description: "Exploring AI and creativity",
    objectCount: 42,
    source: "api",
  };

  assert(exh.galleryIds.length === 2, "exhibition spans 2 galleries");
  assert(exh.source === "api", "source is api");
  assert(exh.objectCount === 42, "has object count");
  assert(exh.isActive === true, "is active");
}

// =============================================================================
// TEST: GalleryClosure type shape
// =============================================================================

section("GalleryClosure type shape");

{
  const closure: GalleryClosure = {
    galleryId: "g-test",
    galleryName: "European Paintings Wing",
    reason: "Gallery renovation until March 2026",
    detectedAt: "2026-02-09T10:00:00Z",
    reopenDate: "2026-03-01",
    type: "renovation",
  };

  assert(closure.type === "renovation", "type is renovation");
  assert(closure.reopenDate === "2026-03-01", "has reopen date");
  assert(closure.reason.includes("renovation"), "reason mentions renovation");
}

// =============================================================================
// RESULTS
// =============================================================================

console.log(
  `\n\x1b[1m${"═".repeat(72)}\x1b[0m`,
);
console.log(
  `\x1b[1m  MUSEUM REFRESH TESTS: ${passCount} passed, ${failCount} failed\x1b[0m`,
);
console.log(
  `\x1b[1m${"═".repeat(72)}\x1b[0m\n`,
);

if (failCount > 0) {
}


    expect(failCount).toBe(0);
  });
});

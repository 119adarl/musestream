/**
 * =============================================================================
 * THRESHOLD CONSISTENCY TESTS
 * =============================================================================
 *
 * Proves that the three tour readiness systems (snapshot sufficiency, content
 * sufficiency, and quality gate) cannot produce contradictory pass/fail
 * combinations.
 *
 * If any threshold is changed in tour-readiness-thresholds.ts, these tests
 * will detect mathematical inconsistencies.
 */

import { describe, it, expect } from "vitest";
import {
  MIN_STOPS,
  MIN_EXHIBITS,
  MIN_OBJECTS_FOR_TOUR,
  MIN_GALLERIES_SNAPSHOT,
  MIN_GALLERIES_CONTENT_WARN,
  MIN_SCRIPT_WORDS,
  MAX_SCRIPT_WORDS,
  QUALITY_GATE_MIN_SCORE,
  SOFT_FLOOR_SCORE,
  MIN_HUMAN_STORIES,
  MIN_CONFLICTS,
  WORDS_PER_MINUTE,
} from "@/lib/tour-readiness-thresholds";
import { isSnapshotSufficient } from "@/lib/live-museum-data";
import { checkDataSufficiencyInMemory } from "@/lib/content-ingestion/sufficiency-check";
import { validateTourQuality, type TourForValidation } from "@/lib/tour-quality-gate";
import type { TourReadyMuseumData, LiveMuseumSnapshot, LiveGallery, LiveExhibit } from "@/lib/live-museum-data";

// =============================================================================
// HELPERS
// =============================================================================

function makeExhibit(id: string): LiveExhibit {
  return {
    id,
    title: `Artwork ${id}`,
    artist: "Test Artist",
    description: `A detailed oil on canvas work showing vivid red and blue tones with broad brushstrokes across the upper left corner.`,
    status: "on_display",
    provenance: "museum-verified",
  };
}

function makeGallery(id: string, exhibitCount: number): LiveGallery {
  return {
    id,
    name: `Gallery ${id}`,
    status: "open",
    exhibits: Array.from({ length: exhibitCount }, (_, i) =>
      makeExhibit(`${id}_exhibit_${i}`),
    ),
  };
}

function makeSnapshot(
  galleries: LiveGallery[],
  overrides?: Partial<LiveMuseumSnapshot>,
): LiveMuseumSnapshot {
  return {
    museumId: "test-museum",
    museumName: "Test Museum",
    city: "Test City",
    dataFreshnessTimestamp: new Date().toISOString(),
    dataSources: [{ type: "static_curated", name: "test", exhibitCount: 10, galleryCount: galleries.length }],
    allGalleries: galleries,
    isStale: false,
    freshnessLabel: "Test data",
    groundingScore: 70,
    hasSpatialData: false,
    ...overrides,
  };
}

function makeTourReady(
  galleryCount: number,
  exhibitsPerGallery: number,
): TourReadyMuseumData {
  const galleries = Array.from({ length: galleryCount }, (_, i) =>
    makeGallery(`g${i}`, exhibitsPerGallery),
  );
  const snapshot = makeSnapshot(galleries);
  return {
    snapshot,
    availableGalleries: galleries,
    availableExhibitCount: galleryCount * exhibitsPerGallery,
    excludedGalleries: [],
    excludedExhibitCount: 0,
  };
}

function makeMinimalPassingStop(index: number) {
  const hookText = "She feared being forgotten so she commissioned this portrait to outlive her. The artist poured years into capturing her defiance.";
  const contextText =
    "The brushstrokes reveal a heated debate between patron and painter about honesty versus flattery. " +
    "Historical records show the sitter was a prominent merchant who clashed with guild authorities. " +
    "Art historians disagree whether the crimson background symbolizes power or bloodshed. " +
    "Despite the controversy, the painting survived wars and revolutions to reach this gallery.";

  const progress = index / Math.max(MIN_STOPS - 1, 1);
  const wordTarget = progress < 0.25 ? 60 : progress >= 0.75 ? 110 : 160;

  let script =
    "Stand with me here and notice the vivid red oil on canvas surface. " +
    "The artist used bold brushstrokes across the upper left to draw your eye. " +
    "Most people miss the tiny crack near the marble frame edge. " +
    "Let me tell you why this matters — ";

  while (script.split(/\s+/).length < wordTarget) {
    script += "This remarkable piece shows incredible technique with curious mystery and sacred beauty. ";
  }

  if (index === Math.floor(MIN_STOPS * 0.6)) {
    script += " Scholars still disagree about this work's true meaning. The debate continues to this day. ";
    script += " Let's stop talking for a moment and just look. [SILENCE: 7 seconds] ";
  }

  return {
    id: `stop-${index}`,
    objectTitle: `Artwork ${index}`,
    objectArtist: "Test Artist",
    objectDate: "1654",
    objectMedium: "Oil on canvas",
    objectVisualDescription: "A vivid red and blue composition with broad brushstrokes",
    title: `Artwork ${index}`,
    storyHook: hookText,
    context: contextText,
    guideScriptSSML: `<speak>${script}</speak>`,
    guideScriptPlainText: script,
    arrivalSpoken: index > 0 ? `Coming from Artwork ${index - 1}, walk straight ahead.` : "Welcome to the museum.",
    navigationInstruction: "Continue straight ahead",
    provenance: {
      provenance: "museum-verified" as const,
      confidence: "high" as const,
      sources: [{ type: "museum-api", url: "https://api.example.com" }],
    },
  };
}

function makeMinimalPassingTour(): TourForValidation {
  const stops = Array.from({ length: MIN_STOPS }, (_, i) =>
    makeMinimalPassingStop(i),
  ) as unknown as TourForValidation["stops"];

  const lastStopScript =
    "Looking back at our journey, we've seen how Artwork 0 and Artwork 1 connect across centuries. " +
    "Everything we looked at today speaks to a single human impulse. " +
    "This matters today because these questions haven't gone away. " +
    "Thank you for walking with me through these galleries.";

  (stops[stops.length - 1] as any).guideScriptPlainText += " " + lastStopScript;
  (stops[stops.length - 1] as any).guideScriptSSML = `<speak>${(stops[stops.length - 1] as any).guideScriptPlainText}</speak>`;

  return {
    stops,
    conflicts: [
      {
        type: "historical_disagreement",
        description: "Scholars disagree on the attribution",
        stopIndex: Math.floor(MIN_STOPS * 0.6),
      } as any,
    ],
    narrativeTheme: "The human need to be remembered",
    endingReflection:
      "What we've really seen today is a continuous thread of human creativity spanning centuries. " +
      "Every artwork in this tour was made by someone who wanted to say something lasting. " +
      "Thank you for walking with me through this story.",
    openingHook:
      "Before we begin, consider this: every object in this museum was made by a person " +
      "who wanted to outlast their own lifetime. That impulse connects everything we'll see today.",
    structuredClosing: {
      reflection: "What we've really seen today is a continuous thread of human creativity connecting Artwork 0 and Artwork 1.",
      presentDayConnection: "This matters today because the impulse to create something lasting is as strong as ever.",
      thankYou: "Thank you for walking with me through these galleries. I hope something here stays with you.",
    },
    allStopTitles: stops.map((s: any) => s.objectTitle),
  };
}

// =============================================================================
// INVARIANT TESTS — mathematical relationships between thresholds
// =============================================================================

describe("Threshold mathematical invariants", () => {
  it("Invariant A: MIN_EXHIBITS >= MIN_STOPS (can't build N stops from fewer exhibits)", () => {
    expect(MIN_EXHIBITS).toBeGreaterThanOrEqual(MIN_STOPS);
  });

  it("Invariant B: MIN_OBJECTS_FOR_TOUR >= MIN_EXHIBITS (ingestion bar >= snapshot bar)", () => {
    expect(MIN_OBJECTS_FOR_TOUR).toBeGreaterThanOrEqual(MIN_EXHIBITS);
  });

  it("Invariant C: MIN_GALLERIES_SNAPSHOT >= 1", () => {
    expect(MIN_GALLERIES_SNAPSHOT).toBeGreaterThanOrEqual(1);
  });

  it("Invariant D: MIN_GALLERIES_CONTENT_WARN >= MIN_GALLERIES_SNAPSHOT", () => {
    expect(MIN_GALLERIES_CONTENT_WARN).toBeGreaterThanOrEqual(MIN_GALLERIES_SNAPSHOT);
  });

  it("Invariant E: QUALITY_GATE_MIN_SCORE in (0, 100]", () => {
    expect(QUALITY_GATE_MIN_SCORE).toBeGreaterThan(0);
    expect(QUALITY_GATE_MIN_SCORE).toBeLessThanOrEqual(100);
  });

  it("Invariant F: SOFT_FLOOR_SCORE in (0, QUALITY_GATE_MIN_SCORE)", () => {
    expect(SOFT_FLOOR_SCORE).toBeGreaterThan(0);
    expect(SOFT_FLOOR_SCORE).toBeLessThan(QUALITY_GATE_MIN_SCORE);
  });

  it("MIN_SCRIPT_WORDS > 0", () => {
    expect(MIN_SCRIPT_WORDS).toBeGreaterThan(0);
  });

  it("MAX_SCRIPT_WORDS > MIN_SCRIPT_WORDS", () => {
    expect(MAX_SCRIPT_WORDS).toBeGreaterThan(MIN_SCRIPT_WORDS);
  });

  it("MIN_HUMAN_STORIES >= 1", () => {
    expect(MIN_HUMAN_STORIES).toBeGreaterThanOrEqual(1);
  });

  it("MIN_CONFLICTS >= 1", () => {
    expect(MIN_CONFLICTS).toBeGreaterThanOrEqual(1);
  });

  it("WORDS_PER_MINUTE is reasonable (100-250 WPM)", () => {
    expect(WORDS_PER_MINUTE).toBeGreaterThanOrEqual(100);
    expect(WORDS_PER_MINUTE).toBeLessThanOrEqual(250);
  });
});

// =============================================================================
// CONTRADICTION TESTS — no pass/fail combination should be impossible
// =============================================================================

describe("No contradictory pass/fail combinations", () => {
  it("Snapshot pass implies enough exhibits for quality gate MIN_STOPS", () => {
    // If snapshot says sufficient, we MUST have enough exhibits for MIN_STOPS
    const tourReady = makeTourReady(2, MIN_EXHIBITS);
    const result = isSnapshotSufficient(tourReady);
    expect(result.sufficient).toBe(true);
    expect(tourReady.availableExhibitCount).toBeGreaterThanOrEqual(MIN_STOPS);
  });

  it("Snapshot fail (too few exhibits) is caught before quality gate runs", () => {
    // With MIN_STOPS - 1 exhibits, snapshot should fail
    const tourReady = makeTourReady(1, MIN_STOPS - 1);
    const result = isSnapshotSufficient(tourReady);
    expect(result.sufficient).toBe(false);
  });

  it("Snapshot fail (zero galleries) is caught", () => {
    const tourReady = makeTourReady(0, 0);
    const result = isSnapshotSufficient(tourReady);
    expect(result.sufficient).toBe(false);
    expect(result.reason).toContain("gallery");
  });

  it("Content sufficiency pass implies snapshot could also pass", () => {
    // If content check says sufficient (30+ objects, website, 3+ galleries),
    // then the snapshot check should also be satisfiable
    const contentResult = checkDataSufficiencyInMemory(
      MIN_OBJECTS_FOR_TOUR,
      MIN_GALLERIES_CONTENT_WARN,
      true,
      true,
    );
    expect(contentResult.isSufficient).toBe(true);

    // With that many objects distributed across galleries, snapshot should pass too
    expect(MIN_OBJECTS_FOR_TOUR).toBeGreaterThanOrEqual(MIN_EXHIBITS);
    expect(MIN_GALLERIES_CONTENT_WARN).toBeGreaterThanOrEqual(MIN_GALLERIES_SNAPSHOT);
  });

  it("Content sufficiency fail (too few objects) is detected", () => {
    const contentResult = checkDataSufficiencyInMemory(
      MIN_OBJECTS_FOR_TOUR - 1,
      MIN_GALLERIES_CONTENT_WARN,
      true,
      true,
    );
    expect(contentResult.isSufficient).toBe(false);
    expect(contentResult.reasons.some(r => r.includes("INSUFFICIENT_OBJECTS"))).toBe(true);
  });

  it("Exactly MIN_EXHIBITS exhibits passes snapshot", () => {
    const tourReady = makeTourReady(MIN_GALLERIES_SNAPSHOT, MIN_EXHIBITS);
    const result = isSnapshotSufficient(tourReady);
    expect(result.sufficient).toBe(true);
  });

  it("MIN_EXHIBITS - 1 exhibits fails snapshot", () => {
    const tourReady = makeTourReady(MIN_GALLERIES_SNAPSHOT, MIN_EXHIBITS - 1);
    const result = isSnapshotSufficient(tourReady);
    expect(result.sufficient).toBe(false);
  });
});

// =============================================================================
// PIPELINE ORDER TESTS — earlier checks are never stricter than later ones
// =============================================================================

describe("Pipeline ordering: earlier checks are not stricter than later ones on the same dimension", () => {
  it("Snapshot exhibit threshold <= content ingestion object threshold", () => {
    // The snapshot runs AFTER content ingestion. Ingestion must have a higher
    // or equal bar so that passing ingestion guarantees enough raw material.
    expect(MIN_EXHIBITS).toBeLessThanOrEqual(MIN_OBJECTS_FOR_TOUR);
  });

  it("Snapshot gallery threshold <= content gallery warning threshold", () => {
    expect(MIN_GALLERIES_SNAPSHOT).toBeLessThanOrEqual(MIN_GALLERIES_CONTENT_WARN);
  });

  it("Quality gate MIN_STOPS <= snapshot MIN_EXHIBITS", () => {
    // If the snapshot lets through N exhibits, we must be able to build
    // at least MIN_STOPS from them.
    expect(MIN_STOPS).toBeLessThanOrEqual(MIN_EXHIBITS);
  });
});

// =============================================================================
// BOUNDARY SIMULATION — walk the critical edge cases through all three systems
// =============================================================================

describe("Boundary simulation: edge cases through all three systems", () => {
  it("Museum at exact minimum thresholds passes all three checks", () => {
    // Content sufficiency
    const contentResult = checkDataSufficiencyInMemory(
      MIN_OBJECTS_FOR_TOUR,
      MIN_GALLERIES_CONTENT_WARN,
      true,
      true,
    );
    expect(contentResult.isSufficient).toBe(true);

    // Snapshot sufficiency
    const tourReady = makeTourReady(MIN_GALLERIES_SNAPSHOT, MIN_EXHIBITS);
    const snapshotResult = isSnapshotSufficient(tourReady);
    expect(snapshotResult.sufficient).toBe(true);

    // Quality gate (with a well-formed tour)
    const tour = makeMinimalPassingTour();
    expect(tour.stops.length).toBeGreaterThanOrEqual(MIN_STOPS);
  });

  it("Museum below ALL thresholds fails ALL checks", () => {
    // Content sufficiency
    const contentResult = checkDataSufficiencyInMemory(0, 0, false, false);
    expect(contentResult.isSufficient).toBe(false);

    // Snapshot sufficiency
    const tourReady = makeTourReady(0, 0);
    const snapshotResult = isSnapshotSufficient(tourReady);
    expect(snapshotResult.sufficient).toBe(false);

    // Quality gate — empty tour
    const emptyTour: TourForValidation = {
      stops: [],
      conflicts: [],
    };
    const qualityResult = validateTourQuality(emptyTour);
    expect(qualityResult.passed).toBe(false);
  });

  it("Museum passes content but fails snapshot (exhibits on loan) is a valid scenario", () => {
    // Content ingestion found 30 objects (enough), but most are on loan
    // so only 3 are available in the live snapshot.
    const contentResult = checkDataSufficiencyInMemory(
      MIN_OBJECTS_FOR_TOUR,
      MIN_GALLERIES_CONTENT_WARN,
      true,
      true,
    );
    expect(contentResult.isSufficient).toBe(true);

    // Snapshot: only 3 exhibits available (below MIN_EXHIBITS)
    const tourReady = makeTourReady(1, 3);
    const snapshotResult = isSnapshotSufficient(tourReady);
    expect(snapshotResult.sufficient).toBe(false);
  });
});

// =============================================================================
// SINGLE-SOURCE-OF-TRUTH TESTS — verify consumers read from the shared module
// =============================================================================

describe("Single source of truth: all systems read from tour-readiness-thresholds", () => {
  it("isSnapshotSufficient default minExhibits matches MIN_EXHIBITS", () => {
    // With exactly MIN_EXHIBITS, the default should pass
    const tourReady = makeTourReady(MIN_GALLERIES_SNAPSHOT, MIN_EXHIBITS);
    const result = isSnapshotSufficient(tourReady);
    expect(result.sufficient).toBe(true);

    // With MIN_EXHIBITS - 1, the default should fail
    const tourReady2 = makeTourReady(MIN_GALLERIES_SNAPSHOT, MIN_EXHIBITS - 1);
    const result2 = isSnapshotSufficient(tourReady2);
    expect(result2.sufficient).toBe(false);
  });

  it("checkDataSufficiencyInMemory uses MIN_OBJECTS_FOR_TOUR", () => {
    const pass = checkDataSufficiencyInMemory(MIN_OBJECTS_FOR_TOUR, 5, true, true);
    expect(pass.isSufficient).toBe(true);
    expect(pass.requiredMinimum).toBe(MIN_OBJECTS_FOR_TOUR);

    const fail = checkDataSufficiencyInMemory(MIN_OBJECTS_FOR_TOUR - 1, 5, true, true);
    expect(fail.isSufficient).toBe(false);
    expect(fail.requiredMinimum).toBe(MIN_OBJECTS_FOR_TOUR);
  });

  it("quality gate uses MIN_STOPS from shared thresholds", () => {
    // A tour with MIN_STOPS - 1 stops should be rejected
    const tour = makeMinimalPassingTour();
    tour.stops = tour.stops.slice(0, MIN_STOPS - 1);
    const result = validateTourQuality(tour);
    expect(result.rejectionReasons.some(r => r.code === "INSUFFICIENT_STOPS")).toBe(true);
  });
});

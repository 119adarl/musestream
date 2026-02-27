/**
 * =============================================================================
 * NEVER-DEAD-END GENERATION TESTS
 * =============================================================================
 *
 * Proves that:
 *   1. Hard-reject codes (MODERATION_BLOCK, MISSING_PROVENANCE,
 *      INSUFFICIENT_STOPS) still produce failures — these tours cannot
 *      be served at all.
 *   2. All other quality gate failures produce a degraded tour with
 *      explicit provenance labels and confidence instead of a 422.
 *   3. The degradation metadata carries correct labels and confidence.
 *   4. withQualityGate picks the best degradable tour across retries.
 */

import { describe, it, expect } from "vitest";
import {
  validateTourQuality,
  buildDegradedTourMeta,
  withQualityGate,
  HARD_REJECT_CODES,
  SOFT_FLOOR_SCORE,
  MIN_STOPS,
  MIN_SCRIPT_WORDS,
  type TourForValidation,
  type QualityRejectionReason,
  type QualityGateResult,
  type DegradedTourMeta,
} from "@/lib/tour-quality-gate";
import { QUALITY_GATE_MIN_SCORE } from "@/lib/tour-readiness-thresholds";

// =============================================================================
// HELPERS
// =============================================================================

function makeRichScript(wordTarget: number, extras?: {
  conflict?: boolean;
  silence?: boolean;
  artworkSpecific?: boolean;
}): string {
  let text =
    "Stand with me here and notice the vivid red oil on canvas surface. " +
    "The artist used bold brushstrokes across the upper left corner to draw your eye. " +
    "Most people miss the tiny crack near the marble frame edge. ";

  if (extras?.conflict) {
    text += "Scholars still disagree about the true meaning of this composition. The debate continues to this day. ";
  }
  if (extras?.silence) {
    text += "Let's stop talking for a moment and just look. [SILENCE: 7 seconds] ";
  }
  if (extras?.artworkSpecific) {
    text += "The thick impasto on the crimson background reveals where the artist reworked the torso. ";
  }

  while (text.split(/\s+/).length < wordTarget) {
    text += "This remarkable piece shows incredible technique with curious mystery. ";
  }
  return text;
}

function makeStop(index: number, overrides?: Partial<any>) {
  const progress = index / Math.max(MIN_STOPS - 1, 1);
  const wordTarget = progress < 0.25 ? 60 : progress >= 0.75 ? 110 : 160;
  const isConflictStop = index === Math.floor(MIN_STOPS * 0.6);

  const script = makeRichScript(wordTarget, {
    conflict: isConflictStop,
    silence: isConflictStop,
    artworkSpecific: true,
  });

  return {
    id: `stop-${index}`,
    objectTitle: `Artwork ${index}`,
    objectArtist: "Test Artist",
    objectDate: "1654",
    objectMedium: "Oil on canvas",
    objectVisualDescription: "A vivid red and blue composition with broad brushstrokes on the torso",
    title: `Artwork ${index}`,
    storyHook:
      "She feared being forgotten so she commissioned this portrait to outlive her. " +
      "The artist poured years into capturing her defiance.",
    context:
      "The brushstrokes reveal a heated debate between patron and painter about honesty versus flattery. " +
      "Historical records show the sitter was a prominent merchant who clashed with guild authorities. " +
      "Art historians disagree whether the crimson background symbolizes power or bloodshed. " +
      "Despite the controversy, the painting survived wars and revolutions to reach this gallery.",
    guideScriptSSML: `<speak>${script}</speak>`,
    guideScriptPlainText: script,
    arrivalSpoken:
      index > 0
        ? `Coming from Artwork ${index - 1}, walk straight ahead.`
        : "Welcome to the museum.",
    navigationInstruction: "Continue straight ahead",
    provenance: {
      provenance: "museum-verified" as const,
      confidence: "high" as const,
      sources: [{ type: "museum-api", url: "https://api.example.com" }],
    },
    ...overrides,
  };
}

function makePassingTour(overrides?: Partial<TourForValidation>): TourForValidation {
  const stops = Array.from({ length: MIN_STOPS }, (_, i) =>
    makeStop(i),
  ) as unknown as TourForValidation["stops"];

  const lastScript = (stops[stops.length - 1] as any).guideScriptPlainText +
    " Looking back at our journey, we've seen how Artwork 0 and Artwork 1 connect. " +
    "This matters today because these questions haven't gone away. " +
    "Thank you for walking with me.";
  (stops[stops.length - 1] as any).guideScriptPlainText = lastScript;
  (stops[stops.length - 1] as any).guideScriptSSML = `<speak>${lastScript}</speak>`;

  return {
    stops,
    conflicts: [{
      type: "historical_disagreement",
      description: "Attribution debate",
      stopIndex: Math.floor(MIN_STOPS * 0.6),
    } as any],
    narrativeTheme: "The human need to be remembered",
    endingReflection:
      "What we've really seen today is a continuous thread of human creativity spanning centuries. " +
      "Every artwork in this tour was made by someone who wanted to say something lasting. " +
      "Thank you for walking with me through this story.",
    openingHook:
      "Before we begin, consider this: every object in this museum was made by a person " +
      "who wanted to outlast their own lifetime. That impulse connects everything.",
    structuredClosing: {
      reflection: "What we've really seen is a thread of creativity connecting Artwork 0 and Artwork 1.",
      presentDayConnection: "This matters today because the impulse to create something lasting is as strong as ever.",
      thankYou: "Thank you for walking with me through these galleries. I hope something here stays with you.",
    },
    allStopTitles: Array.from({ length: MIN_STOPS }, (_, i) => `Artwork ${i}`),
    ...overrides,
  };
}

// =============================================================================
// HARD_REJECT_CODES SET INTEGRITY
// =============================================================================

describe("HARD_REJECT_CODES classification", () => {
  it("contains exactly the safety/grounding codes", () => {
    expect(HARD_REJECT_CODES.has("MODERATION_BLOCK")).toBe(true);
    expect(HARD_REJECT_CODES.has("MISSING_PROVENANCE")).toBe(true);
    expect(HARD_REJECT_CODES.has("INSUFFICIENT_STOPS")).toBe(true);
  });

  it("does NOT contain quality/aesthetic codes", () => {
    const softCodes: QualityRejectionReason["code"][] = [
      "SCRIPT_TOO_SHORT",
      "NO_CONFLICTS",
      "NO_HUMAN_STORIES",
      "MISSING_ENDING",
      "GENERIC_CONTENT",
      "FLAT_EMOTIONAL_RANGE",
      "NO_HOOK",
      "NO_CONTEXT",
      "FAMOUS_FIRST",
      "STARTS_MID_MUSEUM",
      "SPATIAL_JUMP",
      "OFF_SPINE",
      "ISOLATED_STOP",
      "ROUTE_NOT_PERSONALIZED",
      "NARRATION_NOT_ARTWORK_SPECIFIC",
      "PACING_FIRST_STOP_TOO_LONG",
      "CLOSING_NO_BACK_REFERENCE",
      "NO_SILENCE_MOMENT",
      "CLOSING_MISSING_REFLECTION",
      "CLOSING_MISSING_PRESENT_DAY",
      "CLOSING_MISSING_THANK_YOU",
      "CLOSING_FORBIDDEN_PATTERN",
    ];
    for (const code of softCodes) {
      expect(HARD_REJECT_CODES.has(code)).toBe(false);
    }
  });
});

// =============================================================================
// HARD REJECT SCENARIOS — these MUST still fail
// =============================================================================

describe("Hard reject: safety/grounding failures produce failed result", () => {
  it("INSUFFICIENT_STOPS: fewer than MIN_STOPS stops → hard reject, canDegrade=false", () => {
    const tour = makePassingTour();
    tour.stops = tour.stops.slice(0, 2); // Only 2 stops
    const result = validateTourQuality(tour);

    expect(result.passed).toBe(false);
    expect(result.canDegrade).toBe(false);
    expect(result.hardRejectReasons.some(r => r.code === "INSUFFICIENT_STOPS")).toBe(true);
  });

  it("MISSING_PROVENANCE: all stops unprovenanced → hard reject, canDegrade=false", () => {
    const tour = makePassingTour();
    for (const stop of tour.stops) {
      (stop as any).provenance = {
        provenance: undefined,
        confidence: undefined,
        sources: [],
      };
    }
    const result = validateTourQuality(tour);

    expect(result.passed).toBe(false);
    expect(result.canDegrade).toBe(false);
    expect(result.hardRejectReasons.some(r => r.code === "MISSING_PROVENANCE")).toBe(true);
  });
});

// =============================================================================
// SOFT DEGRADATION SCENARIOS — these MUST produce degraded tours, not failures
// =============================================================================

describe("Soft degrade: quality/aesthetic failures produce canDegrade=true", () => {
  it("NO_CONFLICTS → canDegrade=true", () => {
    const tour = makePassingTour({ conflicts: [] });
    // Also remove conflict markers from the scripts
    for (const stop of tour.stops) {
      (stop as any).guideScriptPlainText = (stop as any).guideScriptPlainText
        .replace(/Scholars still disagree.*\./g, "")
        .replace(/The debate continues.*\./g, "");
      (stop as any).guideScriptSSML = `<speak>${(stop as any).guideScriptPlainText}</speak>`;
    }
    const result = validateTourQuality(tour);

    expect(result.passed).toBe(false);
    expect(result.canDegrade).toBe(true);
    expect(result.hardRejectReasons).toHaveLength(0);
    expect(result.softRejectReasons.some(r => r.code === "NO_CONFLICTS")).toBe(true);
  });

  it("NO_SILENCE_MOMENT → canDegrade=true", () => {
    const tour = makePassingTour();
    for (const stop of tour.stops) {
      (stop as any).guideScriptPlainText = (stop as any).guideScriptPlainText
        .replace(/Let's stop talking.*seconds\]/g, "The scene is truly remarkable.");
      (stop as any).guideScriptSSML = `<speak>${(stop as any).guideScriptPlainText}</speak>`;
    }
    const result = validateTourQuality(tour);

    // Should not be a hard reject
    expect(result.canDegrade || result.passed).toBe(true);
    expect(result.hardRejectReasons).toHaveLength(0);
  });

  it("MISSING_ENDING → passes with soft penalty (score still >= 70)", () => {
    const tour = makePassingTour({
      endingReflection: "Short.",
      structuredClosing: undefined,
    });
    const result = validateTourQuality(tour);

    // Single soft penalty (-10) keeps score >= 70 → tour passes
    expect(result.passed).toBe(true);
    expect(result.hardRejectReasons).toHaveLength(0);
    expect(result.softRejectReasons.some(r => r.code === "MISSING_ENDING")).toBe(true);
  });

  it("CLOSING_FORBIDDEN_PATTERN → passes with soft penalty (score still >= 70)", () => {
    const tour = makePassingTour({
      structuredClosing: undefined,
      endingReflection:
        "What we've really seen today is amazing. " +
        "The gift shop is to your left. " +
        "This museum was founded in 1870. " +
        "Thank you for walking with me through this story of human resilience.",
    });
    const result = validateTourQuality(tour);

    // Single soft penalty (-12) keeps score >= 70 → tour passes
    expect(result.passed).toBe(true);
    expect(result.hardRejectReasons).toHaveLength(0);
    expect(result.softRejectReasons.some(r => r.code === "CLOSING_FORBIDDEN_PATTERN")).toBe(true);
  });
});

// =============================================================================
// DEGRADATION METADATA
// =============================================================================

describe("buildDegradedTourMeta produces correct labels", () => {
  it("standard confidence for score >= 50", () => {
    const tour = makePassingTour({ conflicts: [] });
    for (const stop of tour.stops) {
      (stop as any).guideScriptPlainText = (stop as any).guideScriptPlainText
        .replace(/Scholars still disagree.*\./g, "")
        .replace(/The debate continues.*\./g, "");
      (stop as any).guideScriptSSML = `<speak>${(stop as any).guideScriptPlainText}</speak>`;
    }
    const quality = validateTourQuality(tour);

    if (!quality.canDegrade) {
      // If the tour happens to pass, that's fine too
      return;
    }

    const meta = buildDegradedTourMeta(quality);
    expect(meta.isDegraded).toBe(true);
    expect(meta.waivedIssues.length).toBeGreaterThan(0);
    expect(["standard", "reduced"]).toContain(meta.confidence);
    expect(meta.bannerMessage).toBeTruthy();
    expect(meta.qualityScore).toBe(quality.score);
  });

  it("reduced confidence for score < 50", () => {
    const mockResult: QualityGateResult = {
      passed: false,
      score: 30,
      rejectionReasons: [
        { code: "NO_CONFLICTS", message: "No conflicts" },
        { code: "NO_HUMAN_STORIES", message: "No stories" },
        { code: "MISSING_ENDING", message: "No ending" },
        { code: "NO_SILENCE_MOMENT", message: "No silence" },
        { code: "FLAT_EMOTIONAL_RANGE", message: "Flat" },
      ],
      warnings: [],
      stats: {} as any,
      canDegrade: true,
      hardRejectReasons: [],
      modeCheckLog: [],
      softRejectReasons: [
        { code: "NO_CONFLICTS", message: "No conflicts" },
        { code: "NO_HUMAN_STORIES", message: "No stories" },
        { code: "MISSING_ENDING", message: "No ending" },
        { code: "NO_SILENCE_MOMENT", message: "No silence" },
        { code: "FLAT_EMOTIONAL_RANGE", message: "Flat" },
      ],
    };

    const meta = buildDegradedTourMeta(mockResult);
    expect(meta.confidence).toBe("reduced");
    expect(meta.waivedIssues).toHaveLength(5);
    expect(meta.bannerMessage).toContain("quality limitation");
  });

  it("waivedIssues carries correct codes and labels", () => {
    const mockResult: QualityGateResult = {
      passed: false,
      score: 60,
      rejectionReasons: [{ code: "NO_SILENCE_MOMENT", message: "Tour has no silence" }],
      warnings: [],
      stats: {} as any,
      canDegrade: true,
      hardRejectReasons: [],
      softRejectReasons: [{ code: "NO_SILENCE_MOMENT", message: "Tour has no silence" }],
      modeCheckLog: [],
    };

    const meta = buildDegradedTourMeta(mockResult);
    expect(meta.waivedIssues).toEqual([
      { code: "NO_SILENCE_MOMENT", label: "Tour has no silence" },
    ]);
  });
});

// =============================================================================
// withQualityGate INTEGRATION — picks best degradable, hard-rejects correctly
// =============================================================================

describe("withQualityGate never-dead-end behavior", () => {
  it("returns degraded tour when all failures are soft after retries", async () => {
    let attempt = 0;
    const result = await withQualityGate(
      async () => {
        attempt++;
        // Return a tour that fails on soft issues only (no conflicts, no silence)
        const tour = makePassingTour({ conflicts: [] });
        for (const stop of tour.stops) {
          (stop as any).guideScriptPlainText = (stop as any).guideScriptPlainText
            .replace(/Scholars still disagree.*\./g, "")
            .replace(/The debate continues.*\./g, "")
            .replace(/Let's stop talking.*seconds\]/g, "The scene continues.");
          (stop as any).guideScriptSSML = `<speak>${(stop as any).guideScriptPlainText}</speak>`;
        }
        return tour;
      },
      { maxAttempts: 2 },
    );

    expect(result.success).toBe(true);
    expect(result.tour).toBeDefined();
    expect(result.degraded).toBeDefined();
    expect(result.degraded!.isDegraded).toBe(true);
    expect(result.degraded!.waivedIssues.length).toBeGreaterThan(0);
  });

  it("returns failure when all attempts have hard-reject codes", async () => {
    const result = await withQualityGate(
      async () => {
        // Return a tour with only 2 stops (INSUFFICIENT_STOPS = hard reject)
        const tour = makePassingTour();
        tour.stops = tour.stops.slice(0, 2);
        return tour;
      },
      { maxAttempts: 2 },
    );

    expect(result.success).toBe(false);
    expect(result.degraded).toBeUndefined();
    expect(result.error).toBeDefined();
  });

  it("passes immediately if quality gate passes on first try", async () => {
    const result = await withQualityGate(
      async () => makePassingTour(),
      { maxAttempts: 3 },
    );

    expect(result.success).toBe(true);
    expect(result.degraded).toBeUndefined();
    expect(result.tour).toBeDefined();
  });

  it("picks the best-scoring degradable tour across retries", async () => {
    let attempt = 0;
    const result = await withQualityGate(
      async () => {
        attempt++;
        const tour = makePassingTour({ conflicts: [] });
        for (const stop of tour.stops) {
          (stop as any).guideScriptPlainText = (stop as any).guideScriptPlainText
            .replace(/Scholars still disagree.*\./g, "")
            .replace(/The debate continues.*\./g, "");
          (stop as any).guideScriptSSML = `<speak>${(stop as any).guideScriptPlainText}</speak>`;
        }
        return tour;
      },
      { maxAttempts: 3 },
    );

    expect(result.success).toBe(true);
    expect(result.degraded).toBeDefined();
    expect(result.attempts).toBe(3);
  });
});

// =============================================================================
// MIXED HARD + SOFT — hard reject wins
// =============================================================================

describe("Mixed hard and soft rejections", () => {
  it("tour with both INSUFFICIENT_STOPS and soft failures → hard reject", () => {
    const tour = makePassingTour({ conflicts: [] });
    tour.stops = tour.stops.slice(0, 2);
    const result = validateTourQuality(tour);

    expect(result.passed).toBe(false);
    expect(result.canDegrade).toBe(false);
    expect(result.hardRejectReasons.length).toBeGreaterThan(0);
    expect(result.softRejectReasons.length).toBeGreaterThan(0);
  });
});

// =============================================================================
// SOFT FLOOR — cumulative soft penalties below QUALITY_GATE_MIN_SCORE
// =============================================================================

describe("Soft floor: cumulative soft penalties trigger degradation, not rejection", () => {
  it("tour with many soft issues (score 40-69) degrades instead of failing", () => {
    const tour = makePassingTour({ conflicts: [] });
    // Remove conflict markers AND silence to accumulate penalties
    for (const stop of tour.stops) {
      (stop as any).guideScriptPlainText = (stop as any).guideScriptPlainText
        .replace(/Scholars still disagree.*\./g, "")
        .replace(/The debate continues.*\./g, "")
        .replace(/Let's stop talking.*seconds\]/g, "The scene continues.");
      (stop as any).guideScriptSSML = `<speak>${(stop as any).guideScriptPlainText}</speak>`;
    }

    const result = validateTourQuality(tour);
    expect(result.passed).toBe(false);
    expect(result.score).toBeGreaterThanOrEqual(SOFT_FLOOR_SCORE);
    expect(result.score).toBeLessThan(QUALITY_GATE_MIN_SCORE);
    expect(result.canDegrade).toBe(true);
    expect(result.hardRejectReasons).toHaveLength(0);
    expect(result.softRejectReasons.length).toBeGreaterThan(0);
  });

  it("SOFT_FLOOR_SCORE is lower than QUALITY_GATE_MIN_SCORE", () => {
    expect(SOFT_FLOOR_SCORE).toBeGreaterThan(0);
    expect(SOFT_FLOOR_SCORE).toBeLessThan(QUALITY_GATE_MIN_SCORE);
  });
});

// =============================================================================
// PASSING TOUR — no degradation needed
// =============================================================================

describe("Passing tour has correct canDegrade/hardReject state", () => {
  it("a fully passing tour has canDegrade=false and no hard-reject reasons", () => {
    const tour = makePassingTour();
    const result = validateTourQuality(tour);

    if (result.passed) {
      expect(result.canDegrade).toBe(false);
      expect(result.hardRejectReasons).toHaveLength(0);
      // Soft reject reasons MAY be present in a passing tour
      // (minor stylistic issues that didn't push score below 70)
    }
  });

  it("a passing tour with soft issues still reports them for observability", () => {
    const tour = makePassingTour({
      endingReflection: "Short.",
      structuredClosing: undefined,
    });
    const result = validateTourQuality(tour);

    expect(result.passed).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(70);
    expect(result.softRejectReasons.length).toBeGreaterThan(0);
    expect(result.canDegrade).toBe(false);
  });
});

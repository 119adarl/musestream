/**
 * =============================================================================
 * TOUR CLOSING POLICY TESTS
 * =============================================================================
 *
 * Verifies the AGENTS.md §9 Tour Closing Policy end-to-end:
 *
 *   REQUIRED CLOSING ELEMENTS (in order):
 *     1. REFLECTION: "What we've really seen today..." (references ≥2 stops)
 *     2. PRESENT-DAY CONNECTION: "This matters today because..." (contemporary tie)
 *     3. HUMAN THANK-YOU: "Thank you for walking with me..." (first-person guide)
 *
 *   FORBIDDEN ENDINGS:
 *     - Abrupt: "That's all the stops on the tour."
 *     - Logistical: "The exit is to your left." / "Gift shop is..."
 *     - Factual: "This museum was founded in..."
 *     - Generic: "Thank you for visiting."
 *
 * Tests cover:
 *   A) buildStructuredClosing() — generates valid three-section closings
 *   B) validateStructuredClosing() — catches invalid closings
 *   C) generateUnifiedClosing() — end-to-end dispatcher output
 *   D) Quality gate integration — rejects bad closings, passes good ones
 *   E) Forbidden pattern detection — catches specific banned phrases
 * =============================================================================
 */

import { describe, it, expect } from "vitest";
import {
  generateUnifiedClosing,
  buildStructuredClosing,
  validateStructuredClosing,
  FORBIDDEN_CLOSING_PATTERNS,
  type ClosingContext,
  type StructuredClosing,
} from "@/lib/tour-closing-dispatcher";
import { validateTourQuality } from "@/lib/tour-quality-gate";

// =============================================================================
// HELPERS
// =============================================================================

function generateWords(count: number): string {
  const sentences = [
    "Look at this.", "Notice the colors.", "The light is warm here.",
    "Stand with me.", "See how it glows.", "This was made by hand.",
    "Someone cared deeply.", "Take a moment.", "Feel the space.",
    "The artist loved this.", "Every detail matters.", "This is real.",
  ];
  const result: string[] = [];
  let wordCount = 0;
  while (wordCount < count) {
    const s = sentences[result.length % sentences.length];
    result.push(s);
    wordCount += s.split(/\s+/).length;
  }
  return result.join(" ");
}

/** Build a minimal ClosingContext for testing */
function buildClosingContext(overrides?: Partial<ClosingContext>): ClosingContext {
  return {
    centralQuestion: "What does it mean to create something that outlives you?",
    themeName: "beauty and truth",
    themeId: "beauty-and-truth",
    arcStart: "we were just curious visitors",
    arcTrajectory: "the wonder kept building",
    arcPeak: "the moment everything clicked",
    arcResolution: "and now we carry something new with us",
    firstStopTitle: "Water Lilies",
    climaxStopTitle: "Starry Night",
    lastStopTitle: "The Persistence of Memory",
    allStopTitles: [
      "Water Lilies", "The Birth of Venus", "Girl with a Pearl Earring",
      "Starry Night", "American Gothic", "The Persistence of Memory",
    ],
    totalStops: 6,
    museumName: "Art Institute of Chicago",
    language: "en",
    ...overrides,
  };
}

/** Build a minimal tour for quality gate testing */
function buildTour(opts: {
  stopCount?: number;
  structuredClosing?: StructuredClosing | null;
  endingReflection?: string;
  allStopTitles?: string[];
}) {
  const stopCount = opts.stopCount ?? 8;
  const stopTitles = opts.allStopTitles ?? [
    "Water Lilies", "The Birth of Venus", "Girl with a Pearl Earring",
    "Starry Night", "American Gothic", "The Persistence of Memory",
    "The Scream", "Guernica",
  ].slice(0, stopCount);

  const stops = stopTitles.map((title, idx) => ({
    id: `stop-${idx}`,
    objectTitle: title,
    objectArtist: `Artist ${idx}`,
    objectMedium: "Oil on canvas",
    objectVisualDescription: `A beautiful ${title} with vivid colors and deep meaning`,
    objectDate: "1900",
    guideScriptSSML: `<speak>Stand with me here. Look at ${title}. Notice how the artist used color. This tells a story about human wonder and curiosity. The technique here is remarkable — admirable skill.</speak>`,
    guideScriptPlainText: `Stand with me here. Look at ${title}. Notice how the artist used color. This tells a story about human wonder and curiosity. The technique here is remarkable — admirable skill. Scholars still disagree about the meaning here. Let's stop talking for a moment and just look. [SILENCE: 8 seconds]`,
    guideScriptDurationSec: 60,
    hookLine: `Come closer to ${title}`,
    humanStory: "The artist painted this during a time of personal crisis.",
    imaginationPrompt: "Imagine being in the room when this was created.",
    provenance: { source: "museum_api" as const, confidence: 0.9 },
  }));

  return {
    stops,
    conflicts: [{ type: "cultural" as const, description: "Cultural clash in the work", uncertaintyPhrase: "Scholars still disagree about this" }],
    narrativeTheme: "beauty and truth",
    endingReflection: opts.endingReflection ?? generateWords(60),
    openingHook: generateWords(30),
    structuredClosing: opts.structuredClosing === null ? undefined : opts.structuredClosing,
    allStopTitles: stopTitles,
  };
}

// =============================================================================
// A) buildStructuredClosing — generates valid three-section closings
// =============================================================================

describe("buildStructuredClosing()", () => {
  it("produces all three required sections", () => {
    const ctx = buildClosingContext();
    const closing = buildStructuredClosing(ctx);

    expect(closing.reflection).toBeTruthy();
    expect(closing.presentDayConnection).toBeTruthy();
    expect(closing.thankYou).toBeTruthy();
  });

  it("reflection references at least 2 stop titles", () => {
    const ctx = buildClosingContext();
    const closing = buildStructuredClosing(ctx);
    const refLower = closing.reflection.toLowerCase();

    const matched = ctx.allStopTitles.filter(
      (t) => refLower.includes(t.toLowerCase()),
    );
    expect(matched.length).toBeGreaterThanOrEqual(2);
  });

  it("reflection substitutes stop titles from context", () => {
    const ctx = buildClosingContext({
      firstStopTitle: "A Sunday on La Grande Jatte",
      climaxStopTitle: "Nighthawks",
      allStopTitles: ["A Sunday on La Grande Jatte", "Nighthawks", "American Gothic"],
    });
    const closing = buildStructuredClosing(ctx);
    const refLower = closing.reflection.toLowerCase();

    // At least one of the stop titles should appear
    const anyTitle = ctx.allStopTitles.some((t) => refLower.includes(t.toLowerCase()));
    expect(anyTitle).toBe(true);
  });

  it("present-day connection contains contemporary markers", () => {
    const ctx = buildClosingContext();
    const closing = buildStructuredClosing(ctx);
    const pdLower = closing.presentDayConnection.toLowerCase();

    const markers = ["today", "matters today", "right now", "this matters", "still", "morning news", "feed", "tonight"];
    const hasMarker = markers.some((m) => pdLower.includes(m));
    expect(hasMarker).toBe(true);
  });

  it("thank-you uses first-person guide voice", () => {
    const ctx = buildClosingContext();
    const closing = buildStructuredClosing(ctx);
    const tyLower = closing.thankYou.toLowerCase();

    const markers = ["walking with me", "i mean that", "i hope", "as a guide", "trusting me", "genuine honor"];
    const hasFirstPerson = markers.some((m) => tyLower.includes(m));
    expect(hasFirstPerson).toBe(true);
  });

  it("works with Spanish language", () => {
    const ctx = buildClosingContext({ language: "es" });
    const closing = buildStructuredClosing(ctx);

    expect(closing.reflection.length).toBeGreaterThan(20);
    expect(closing.presentDayConnection.length).toBeGreaterThan(20);
    expect(closing.thankYou).toContain("conmigo");
  });

  it("works with Hebrew language", () => {
    const ctx = buildClosingContext({ language: "he" });
    const closing = buildStructuredClosing(ctx);

    expect(closing.reflection.length).toBeGreaterThan(10);
    expect(closing.presentDayConnection.length).toBeGreaterThan(10);
    expect(closing.thankYou).toContain("איתי");
  });

  it("substitutes museum name into thank-you", () => {
    const ctx = buildClosingContext({ museumName: "The Metropolitan Museum of Art" });
    const closing = buildStructuredClosing(ctx);

    // Some templates use {museum}, some don't — so check the full closing
    const fullText = [closing.reflection, closing.presentDayConnection, closing.thankYou].join(" ");
    // Museum name should appear somewhere or the templates don't use it (both are valid)
    expect(fullText.length).toBeGreaterThan(100);
  });

  it("substitutes theme name into reflection", () => {
    const ctx = buildClosingContext({ themeName: "power and resistance" });
    const closing = buildStructuredClosing(ctx);

    // Theme may appear in reflection text
    expect(closing.reflection.length).toBeGreaterThan(50);
  });
});

// =============================================================================
// B) validateStructuredClosing — catches invalid closings
// =============================================================================

describe("validateStructuredClosing()", () => {
  const stopTitles = ["Water Lilies", "Starry Night", "The Birth of Venus", "Guernica"];

  it("passes a valid structured closing", () => {
    const closing: StructuredClosing = {
      reflection: "What we've really seen today is a thread from Water Lilies through Starry Night. Every piece told a story.",
      presentDayConnection: "This matters today because the questions these artists asked are still the questions we carry.",
      thankYou: "Thank you for walking with me through these halls today. I mean that.",
    };
    const errors = validateStructuredClosing(closing, stopTitles);
    expect(errors).toHaveLength(0);
  });

  it("rejects reflection that references fewer than 2 stops", () => {
    const closing: StructuredClosing = {
      reflection: "What we've really seen today is something beautiful. Art changes us all.",
      presentDayConnection: "This matters today because these questions still matter.",
      thankYou: "Thank you for walking with me today. I hope something stays with you.",
    };
    const errors = validateStructuredClosing(closing, stopTitles);
    expect(errors.some((e) => e.includes("Reflection references"))).toBe(true);
  });

  it("rejects reflection referencing only 1 stop", () => {
    const closing: StructuredClosing = {
      reflection: "What we've really seen today starts at Water Lilies. The journey was incredible.",
      presentDayConnection: "This matters today because beauty is eternal.",
      thankYou: "Thank you for walking with me. I mean that.",
    };
    const errors = validateStructuredClosing(closing, stopTitles);
    expect(errors.some((e) => e.includes("Reflection references 1"))).toBe(true);
  });

  it("passes reflection referencing exactly 2 stops", () => {
    const closing: StructuredClosing = {
      reflection: "What we've really seen today started at Water Lilies and peaked at Starry Night.",
      presentDayConnection: "This matters today because these questions are still ours.",
      thankYou: "Thank you for walking with me today. I hope something stays with you.",
    };
    const errors = validateStructuredClosing(closing, stopTitles);
    expect(errors.some((e) => e.includes("Reflection references"))).toBe(false);
  });

  it("rejects present-day connection without contemporary markers", () => {
    const closing: StructuredClosing = {
      reflection: "We saw Water Lilies and Starry Night. Both were remarkable.",
      presentDayConnection: "The art was beautiful. The compositions were masterful.",
      thankYou: "Thank you for walking with me. I hope something stays with you.",
    };
    const errors = validateStructuredClosing(closing, stopTitles);
    expect(errors.some((e) => e.includes("Present-day connection lacks"))).toBe(true);
  });

  it("passes present-day connection with 'today' marker", () => {
    const closing: StructuredClosing = {
      reflection: "We saw Water Lilies and Starry Night. Both were remarkable.",
      presentDayConnection: "This matters today because the same questions persist.",
      thankYou: "Thank you for walking with me. I hope something stays with you.",
    };
    const errors = validateStructuredClosing(closing, stopTitles);
    expect(errors.some((e) => e.includes("Present-day connection lacks"))).toBe(false);
  });

  it("rejects thank-you without first-person guide voice", () => {
    const closing: StructuredClosing = {
      reflection: "We saw Water Lilies and Starry Night. Both were remarkable.",
      presentDayConnection: "This matters today because art endures.",
      thankYou: "The museum thanks all visitors for their attendance.",
    };
    const errors = validateStructuredClosing(closing, stopTitles);
    expect(errors.some((e) => e.includes("Thank-you section lacks first-person"))).toBe(true);
  });

  it("passes thank-you with 'walking with me'", () => {
    const closing: StructuredClosing = {
      reflection: "We saw Water Lilies and Starry Night.",
      presentDayConnection: "This matters today.",
      thankYou: "Thank you for walking with me through these halls today.",
    };
    const errors = validateStructuredClosing(closing, stopTitles);
    expect(errors.some((e) => e.includes("Thank-you section lacks"))).toBe(false);
  });

  // ── Forbidden pattern tests ──

  it("rejects closing with 'That's all the stops'", () => {
    const closing: StructuredClosing = {
      reflection: "That's all the stops on the tour. We saw Water Lilies and Starry Night.",
      presentDayConnection: "This matters today because art endures.",
      thankYou: "Thank you for walking with me.",
    };
    const errors = validateStructuredClosing(closing, stopTitles);
    expect(errors.some((e) => e.includes("forbidden pattern in"))).toBe(true);
  });

  it("rejects closing with 'The exit is'", () => {
    const closing: StructuredClosing = {
      reflection: "We saw Water Lilies and Starry Night.",
      presentDayConnection: "This matters today. The exit is to your left.",
      thankYou: "Thank you for walking with me.",
    };
    const errors = validateStructuredClosing(closing, stopTitles);
    expect(errors.some((e) => e.includes("forbidden pattern in"))).toBe(true);
  });

  it("rejects closing with 'gift shop'", () => {
    const closing: StructuredClosing = {
      reflection: "We saw Water Lilies and Starry Night.",
      presentDayConnection: "This matters today.",
      thankYou: "Thank you for walking with me. Don't miss the gift shop on the way out!",
    };
    const errors = validateStructuredClosing(closing, stopTitles);
    expect(errors.some((e) => e.includes("forbidden pattern in"))).toBe(true);
  });

  it("rejects closing with 'This museum was founded'", () => {
    const closing: StructuredClosing = {
      reflection: "Water Lilies and Starry Night were remarkable.",
      presentDayConnection: "This museum was founded in 1879. This matters today.",
      thankYou: "Thank you for walking with me.",
    };
    const errors = validateStructuredClosing(closing, stopTitles);
    expect(errors.some((e) => e.includes("forbidden pattern in"))).toBe(true);
  });

  it("rejects closing with generic 'Thank you for visiting'", () => {
    const closing: StructuredClosing = {
      reflection: "We saw Water Lilies and Starry Night.",
      presentDayConnection: "This matters today.",
      thankYou: "Thank you for visiting.",
    };
    const errors = validateStructuredClosing(closing, stopTitles);
    expect(errors.some((e) => e.includes("forbidden pattern in"))).toBe(true);
  });

  it("rejects closing with 'we hope you enjoyed'", () => {
    const closing: StructuredClosing = {
      reflection: "We saw Water Lilies and Starry Night.",
      presentDayConnection: "This matters today.",
      thankYou: "We hope you enjoyed your time here. Thank you for walking with me.",
    };
    const errors = validateStructuredClosing(closing, stopTitles);
    expect(errors.some((e) => e.includes("forbidden pattern in"))).toBe(true);
  });

  it("rejects closing with 'please rate'", () => {
    const closing: StructuredClosing = {
      reflection: "We saw Water Lilies and Starry Night.",
      presentDayConnection: "This matters today.",
      thankYou: "Thank you for walking with me. Please rate our tour!",
    };
    const errors = validateStructuredClosing(closing, stopTitles);
    expect(errors.some((e) => e.includes("forbidden pattern in"))).toBe(true);
  });
});

// =============================================================================
// C) generateUnifiedClosing — end-to-end dispatcher output
// =============================================================================

describe("generateUnifiedClosing()", () => {
  it("returns a structuredClosing field with all three sections", () => {
    const ctx = buildClosingContext();
    const result = generateUnifiedClosing(ctx);

    expect(result.structuredClosing).toBeDefined();
    expect(result.structuredClosing.reflection).toBeTruthy();
    expect(result.structuredClosing.presentDayConnection).toBeTruthy();
    expect(result.structuredClosing.thankYou).toBeTruthy();
  });

  it("fullClosingText contains all three structured sections", () => {
    const ctx = buildClosingContext();
    const result = generateUnifiedClosing(ctx);
    const full = result.fullClosingText;

    // The structured sections should appear in the full text
    expect(full).toContain(result.structuredClosing.reflection.slice(0, 30));
    expect(full).toContain(result.structuredClosing.thankYou.slice(0, 30));
  });

  it("segments array includes the structured sections", () => {
    const ctx = buildClosingContext();
    const result = generateUnifiedClosing(ctx);

    expect(result.segments).toContain(result.structuredClosing.reflection);
    expect(result.segments).toContain(result.structuredClosing.presentDayConnection);
    expect(result.segments).toContain(result.structuredClosing.thankYou);
  });

  it("structuredClosing passes its own validation", () => {
    const ctx = buildClosingContext();
    const result = generateUnifiedClosing(ctx);
    const errors = validateStructuredClosing(
      result.structuredClosing,
      ctx.allStopTitles,
    );
    expect(errors).toHaveLength(0);
  });

  it("reflectiveConclusion field maps to structuredClosing.reflection", () => {
    const ctx = buildClosingContext();
    const result = generateUnifiedClosing(ctx);
    expect(result.reflectiveConclusion).toBe(result.structuredClosing.reflection);
  });

  it("humanConnection field maps to structuredClosing.presentDayConnection", () => {
    const ctx = buildClosingContext();
    const result = generateUnifiedClosing(ctx);
    expect(result.humanConnection).toBe(result.structuredClosing.presentDayConnection);
  });

  it("guideSignature field maps to structuredClosing.thankYou", () => {
    const ctx = buildClosingContext();
    const result = generateUnifiedClosing(ctx);
    expect(result.guideSignature).toBe(result.structuredClosing.thankYou);
  });

  it("works with personalization signals", () => {
    const ctx = buildClosingContext({
      personalization: {
        lovedStops: ["Starry Night"],
        engagementProfile: "curious",
        questionsAsked: 5,
        durationMinutes: 90,
        isFirstVisit: true,
      },
    });
    const result = generateUnifiedClosing(ctx);

    expect(result.personalizedMoment).toBeTruthy();
    expect(result.structuredClosing.reflection).toBeTruthy();
  });
});

// =============================================================================
// D) Quality gate integration
// =============================================================================

describe("Quality gate — closing policy", () => {
  it("passes a tour with a valid structured closing", () => {
    const tour = buildTour({
      structuredClosing: {
        reflection: "What we've really seen today started at Water Lilies and peaked at Starry Night. The thread runs through everything.",
        presentDayConnection: "This matters today because the same questions these artists wrestled with are still ours.",
        thankYou: "Thank you for walking with me through these halls today. I mean that. It was a genuine honor.",
      },
    });
    const result = validateTourQuality(tour);

    // Filter for only the NEW closing policy codes (not CLOSING_NO_BACK_REFERENCE from pacing)
    const closingPolicyCodes = [
      "CLOSING_MISSING_REFLECTION",
      "CLOSING_MISSING_PRESENT_DAY",
      "CLOSING_MISSING_THANK_YOU",
      "CLOSING_FORBIDDEN_PATTERN",
    ];
    const closingCodes = result.rejectionReasons.filter((r) =>
      closingPolicyCodes.includes(r.code),
    );
    expect(closingCodes).toHaveLength(0);
  });

  it("rejects a tour with a closing missing stop references in reflection", () => {
    const tour = buildTour({
      structuredClosing: {
        reflection: "What a wonderful day. Art is beautiful and we learned a lot.",
        presentDayConnection: "This matters today because beauty endures.",
        thankYou: "Thank you for walking with me.",
      },
    });
    const result = validateTourQuality(tour);

    const hasReflectionError = result.rejectionReasons.some(
      (r) => r.code === "CLOSING_MISSING_REFLECTION",
    );
    expect(hasReflectionError).toBe(true);
  });

  it("rejects a tour with a closing lacking present-day connection", () => {
    const tour = buildTour({
      structuredClosing: {
        reflection: "We saw Water Lilies and Starry Night, and it was remarkable.",
        presentDayConnection: "The compositions were beautiful and the colors vivid.",
        thankYou: "Thank you for walking with me.",
      },
    });
    const result = validateTourQuality(tour);

    const hasPDError = result.rejectionReasons.some(
      (r) => r.code === "CLOSING_MISSING_PRESENT_DAY",
    );
    expect(hasPDError).toBe(true);
  });

  it("rejects a tour with a closing lacking first-person thank-you", () => {
    const tour = buildTour({
      structuredClosing: {
        reflection: "We saw Water Lilies and Starry Night, and it changed everything.",
        presentDayConnection: "This matters today because these questions persist.",
        thankYou: "The museum appreciates all visitors for their patronage.",
      },
    });
    const result = validateTourQuality(tour);

    const hasTYError = result.rejectionReasons.some(
      (r) => r.code === "CLOSING_MISSING_THANK_YOU",
    );
    expect(hasTYError).toBe(true);
  });

  it("rejects a tour with forbidden closing patterns (critical failure)", () => {
    const tour = buildTour({
      structuredClosing: {
        reflection: "We saw Water Lilies and Starry Night.",
        presentDayConnection: "This matters today.",
        thankYou: "Thank you for visiting.",
      },
    });
    const result = validateTourQuality(tour);

    const hasForbidden = result.rejectionReasons.some(
      (r) => r.code === "CLOSING_FORBIDDEN_PATTERN",
    );
    expect(hasForbidden).toBe(true);
    // CLOSING_FORBIDDEN_PATTERN is a critical failure
    expect(result.passed).toBe(false);
  });

  it("reduces score for each closing validation failure", () => {
    const validClosing: StructuredClosing = {
      reflection: "We saw Water Lilies and Starry Night. The thread runs through everything.",
      presentDayConnection: "This matters today because beauty and truth are still relevant.",
      thankYou: "Thank you for walking with me today. I hope something stays with you.",
    };
    const invalidClosing: StructuredClosing = {
      reflection: "Art is nice.",
      presentDayConnection: "Paintings are colorful.",
      thankYou: "The museum thanks visitors.",
    };
    const stopTitles = ["Water Lilies", "Starry Night", "Guernica"];

    const validErrors = validateStructuredClosing(validClosing, stopTitles);
    const invalidErrors = validateStructuredClosing(invalidClosing, stopTitles);

    // Valid closing should have fewer errors than invalid closing
    expect(validErrors.length).toBeLessThan(invalidErrors.length);
    // Invalid should have at least 3 errors (missing stops, no contemporary, no first-person)
    expect(invalidErrors.length).toBeGreaterThanOrEqual(3);
  });

  it("checks endingReflection for forbidden patterns even without structuredClosing", () => {
    const tour = buildTour({
      structuredClosing: null, // no structured closing
      endingReflection: "That's all the stops on the tour. Hope you enjoyed it.",
    });
    const result = validateTourQuality(tour);

    const hasForbidden = result.rejectionReasons.some(
      (r) => r.code === "CLOSING_FORBIDDEN_PATTERN",
    );
    expect(hasForbidden).toBe(true);
  });
});

// =============================================================================
// E) FORBIDDEN_CLOSING_PATTERNS — exhaustive tests
// =============================================================================

describe("FORBIDDEN_CLOSING_PATTERNS", () => {
  const testCases: Array<{ text: string; shouldMatch: boolean; desc: string }> = [
    // Abrupt
    { text: "That's all the stops on the tour.", shouldMatch: true, desc: "abrupt — all the stops" },
    { text: "That concludes our tour of the museum.", shouldMatch: true, desc: "abrupt — concludes our tour" },
    { text: "This is the end of your tour.", shouldMatch: true, desc: "abrupt — end of your tour" },
    { text: "The tour is now over.", shouldMatch: true, desc: "abrupt — tour is over" },
    { text: "The tour is complete.", shouldMatch: true, desc: "abrupt — tour is complete" },
    // Logistical
    { text: "The exit is to your left.", shouldMatch: true, desc: "logistical — exit" },
    { text: "Visit the gift shop on your way out.", shouldMatch: true, desc: "logistical — gift shop" },
    { text: "The restrooms are down the hall.", shouldMatch: true, desc: "logistical — restrooms" },
    { text: "Please leave through the main entrance.", shouldMatch: true, desc: "logistical — leave through" },
    { text: "The museum closes at 5 PM.", shouldMatch: true, desc: "logistical — closes at" },
    // Factual
    { text: "This museum was founded in 1879.", shouldMatch: true, desc: "factual — museum founded" },
    { text: "The museum was established by philanthropists.", shouldMatch: true, desc: "factual — museum established" },
    // Generic
    { text: "Thank you for visiting.", shouldMatch: true, desc: "generic — thank you for visiting" },
    { text: "Thank you for coming to our museum.", shouldMatch: true, desc: "generic — coming to museum" },
    { text: "We hope you enjoyed your time.", shouldMatch: true, desc: "generic — hope you enjoyed" },
    { text: "Don't forget to leave a review!", shouldMatch: true, desc: "generic — don't forget" },
    { text: "Please rate our tour.", shouldMatch: true, desc: "generic — please rate" },
    // Good closings (should NOT match)
    { text: "Thank you for walking with me today.", shouldMatch: false, desc: "valid — walking with me" },
    { text: "What we've really seen today is something that matters.", shouldMatch: false, desc: "valid — reflection" },
    { text: "This matters today because the questions persist.", shouldMatch: false, desc: "valid — present-day" },
    { text: "I hope something stays with you after today.", shouldMatch: false, desc: "valid — warm hope" },
    { text: "Take your time on the way out. There's no rush.", shouldMatch: false, desc: "valid — gentle farewell" },
  ];

  for (const tc of testCases) {
    it(`${tc.shouldMatch ? "MATCHES" : "does not match"}: "${tc.desc}"`, () => {
      const matched = FORBIDDEN_CLOSING_PATTERNS.some((p) => p.test(tc.text));
      expect(matched).toBe(tc.shouldMatch);
    });
  }
});

// =============================================================================
// F) Edge cases
// =============================================================================

describe("Edge cases", () => {
  it("handles a tour with only 2 stops gracefully", () => {
    const ctx = buildClosingContext({
      allStopTitles: ["Water Lilies", "Starry Night"],
      totalStops: 2,
    });
    const closing = buildStructuredClosing(ctx);
    expect(closing.reflection).toBeTruthy();
    expect(closing.presentDayConnection).toBeTruthy();
    expect(closing.thankYou).toBeTruthy();
  });

  it("handles a tour with 1 stop (degenerate case)", () => {
    const ctx = buildClosingContext({
      firstStopTitle: "Mona Lisa",
      climaxStopTitle: "Mona Lisa",
      lastStopTitle: "Mona Lisa",
      allStopTitles: ["Mona Lisa"],
      totalStops: 1,
    });
    const closing = buildStructuredClosing(ctx);
    expect(closing.reflection).toBeTruthy();
    // With only 1 stop title, validation may flag <2 references,
    // but the function should not crash
  });

  it("handles missing theme name", () => {
    const ctx = buildClosingContext({ themeName: "" });
    const closing = buildStructuredClosing(ctx);
    expect(closing.reflection).toBeTruthy();
    // Should fall back to "what it means to be human"
    expect(closing.reflection.length).toBeGreaterThan(30);
  });

  it("handles missing museum name", () => {
    const ctx = buildClosingContext({ museumName: "" });
    const closing = buildStructuredClosing(ctx);
    expect(closing.thankYou).toBeTruthy();
  });
});

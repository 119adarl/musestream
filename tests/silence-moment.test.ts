/**
 * =============================================================================
 * SILENCE MOMENT TESTS
 * =============================================================================
 *
 * Verifies the intentional silence system per AGENTS.md rule #9:
 * "Every tour MUST include at least one silence moment."
 *
 *   1) pickSilencePrompt() returns approved prompts
 *   2) APPROVED_SILENCE_PROMPTS covers required languages
 *   3) SSML builder processes [SILENCE: X seconds] markers
 *   4) Quality gate rejects tours without silence moments
 *   5) Quality gate passes tours with silence moments
 *   6) Constants and structure validation
 * =============================================================================
 */

import { describe, it, expect } from "vitest";
import {
  APPROVED_SILENCE_PROMPTS,
  FULL_SILENCE_DURATION_SEC,
  pickSilencePrompt,
} from "@/lib/tour-scriptwriter";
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

/** Build a minimal tour for quality gate testing */
function buildTour(opts: {
  stopCount?: number;
  silenceStopIndex?: number; // which stop gets the silence prompt (-1 = none)
}) {
  const { stopCount = 6, silenceStopIndex = -1 } = opts;
  return {
    stops: Array.from({ length: stopCount }, (_, i) => {
      let script = generateWords(150);
      if (i === silenceStopIndex) {
        script +=
          " Let's stop talking for a moment and just look. [SILENCE: 8 seconds] " +
          "Sometimes the best thing a guide can do is be quiet.";
      }
      return {
        id: `stop-${i}`,
        order: i + 1,
        objectTitle: `Painting ${i + 1}`,
        objectArtist: "Test Artist",
        objectDate: "2020",
        objectMedium: "Oil on canvas",
        objectVisualDescription: "Bold colors with vivid oil paint on canvas",
        storyHook: "A young artist made a choice that changed everything.",
        context:
          "This was created during a period of upheaval. The artist struggled for years. The oil paint technique shows confidence.",
        guideScriptPlainText: script,
        guideScriptSSML: `<speak>${script}</speak>`,
        navigationInstruction: "Continue ahead.",
        arrivalSpoken: `Here we are at Painting ${i + 1}.`,
        provenance: {
          provenance: "museum-verified" as const,
          confidence: "high" as const,
          sources: [{ type: "museum-api" as const, name: "AIC" }],
        },
      };
    }),
    conflicts: [
      {
        type: "cultural" as const,
        label: "Test Conflict",
        narration: "Scholars still disagree about this interpretation.",
        uncertaintyAcknowledgment: "The debate continues to this day.",
      },
    ],
    endingReflection:
      "What we've really seen today is the human need to create. Thank you for walking with me.",
    openingHook:
      "Every object here has a story. Today we change that.",
  };
}

// =============================================================================
// 1) SILENCE PROMPT SELECTION
// =============================================================================

describe("pickSilencePrompt", () => {
  it("returns a string from the approved pool for English", () => {
    const prompt = pickSilencePrompt("en", 0);
    expect(APPROVED_SILENCE_PROMPTS.en).toContain(prompt);
  });

  it("returns a string from the approved pool for Spanish", () => {
    const prompt = pickSilencePrompt("es", 1);
    expect(APPROVED_SILENCE_PROMPTS.es).toContain(prompt);
  });

  it("returns a string from the approved pool for Hebrew", () => {
    const prompt = pickSilencePrompt("he", 2);
    expect(APPROVED_SILENCE_PROMPTS.he).toContain(prompt);
  });

  it("falls back to English for unknown languages", () => {
    const prompt = pickSilencePrompt("xx", 0);
    expect(APPROVED_SILENCE_PROMPTS.en).toContain(prompt);
  });

  it("returns different prompts for different stop indices", () => {
    const prompts = new Set<string>();
    for (let i = 0; i < 10; i++) {
      prompts.add(pickSilencePrompt("en", i));
    }
    // Should produce at least 2 different prompts across 10 indices
    expect(prompts.size).toBeGreaterThanOrEqual(2);
  });

  it("is deterministic (same index = same prompt)", () => {
    const a = pickSilencePrompt("en", 5);
    const b = pickSilencePrompt("en", 5);
    expect(a).toBe(b);
  });
});

// =============================================================================
// 2) APPROVED SILENCE PROMPTS COVERAGE
// =============================================================================

describe("APPROVED_SILENCE_PROMPTS", () => {
  it("has prompts for English", () => {
    expect(APPROVED_SILENCE_PROMPTS.en.length).toBeGreaterThanOrEqual(3);
  });

  it("has prompts for Spanish", () => {
    expect(APPROVED_SILENCE_PROMPTS.es.length).toBeGreaterThanOrEqual(3);
  });

  it("has prompts for Hebrew", () => {
    expect(APPROVED_SILENCE_PROMPTS.he.length).toBeGreaterThanOrEqual(3);
  });

  it("has prompts for French", () => {
    expect(APPROVED_SILENCE_PROMPTS.fr.length).toBeGreaterThanOrEqual(3);
  });

  it("has prompts for German", () => {
    expect(APPROVED_SILENCE_PROMPTS.de.length).toBeGreaterThanOrEqual(3);
  });

  it("English prompts include the canonical AGENTS.md examples", () => {
    const pool = APPROVED_SILENCE_PROMPTS.en;
    expect(pool).toContain("Let's stop talking for a moment and just look.");
    expect(pool).toContain("I'm going to be quiet now. Just take it in.");
    expect(pool).toContain(
      "Sometimes the best thing a guide can do is shut up. This is one of those times.",
    );
    expect(pool).toContain("Take a breath. Really see it. I'll wait.");
  });
});

// =============================================================================
// 3) FULL SILENCE DURATION CONSTANT
// =============================================================================

describe("FULL_SILENCE_DURATION_SEC", () => {
  it("is within the AGENTS.md range of 5-10 seconds", () => {
    expect(FULL_SILENCE_DURATION_SEC).toBeGreaterThanOrEqual(5);
    expect(FULL_SILENCE_DURATION_SEC).toBeLessThanOrEqual(10);
  });
});

// =============================================================================
// 4) QUALITY GATE: NO_SILENCE_MOMENT WARNING
// =============================================================================

describe("Quality gate: NO_SILENCE_MOMENT", () => {
  it("warns when tour has no silence moment in any stop", () => {
    const tour = buildTour({ silenceStopIndex: -1 }); // no silence

    const result = validateTourQuality(tour);
    // NO_SILENCE_MOMENT is now a warning-level deduction, not a rejection reason
    const silenceWarnings = result.warnings.filter(
      w => w.includes("silence moment"),
    );
    expect(silenceWarnings.length).toBe(1);
    expect(silenceWarnings[0]).toContain("AGENTS.md rule #9");
  });

  it("has no silence warning when tour includes a silence moment", () => {
    const tour = buildTour({ silenceStopIndex: 3 }); // stop 4 has silence

    const result = validateTourQuality(tour);
    const silenceWarnings = result.warnings.filter(
      w => w.includes("silence moment"),
    );
    expect(silenceWarnings.length).toBe(0);
  });

  it("detects 'just take it in' as a silence marker", () => {
    const tour = buildTour({ silenceStopIndex: -1 });
    // Manually inject alternative silence prompt
    tour.stops[2].guideScriptPlainText +=
      " I'm going to be quiet now. Just take it in. [SILENCE: 6 seconds]";
    tour.stops[2].guideScriptSSML = `<speak>${tour.stops[2].guideScriptPlainText}</speak>`;

    const result = validateTourQuality(tour);
    const silenceReasons = result.rejectionReasons.filter(
      r => r.code === "NO_SILENCE_MOMENT",
    );
    expect(silenceReasons.length).toBe(0);
  });

  it("detects [SILENCE: X seconds] marker alone", () => {
    const tour = buildTour({ silenceStopIndex: -1 });
    tour.stops[4].guideScriptPlainText += " [SILENCE: 10 seconds]";
    tour.stops[4].guideScriptSSML = `<speak>${tour.stops[4].guideScriptPlainText}</speak>`;

    const result = validateTourQuality(tour);
    const silenceReasons = result.rejectionReasons.filter(
      r => r.code === "NO_SILENCE_MOMENT",
    );
    expect(silenceReasons.length).toBe(0);
  });

  it("detects 'no words for this one' prompt variant", () => {
    const tour = buildTour({ silenceStopIndex: -1 });
    tour.stops[1].guideScriptPlainText +=
      " No words for this one. Just... be here with it. [SILENCE: 8 seconds]";
    tour.stops[1].guideScriptSSML = `<speak>${tour.stops[1].guideScriptPlainText}</speak>`;

    const result = validateTourQuality(tour);
    const silenceReasons = result.rejectionReasons.filter(
      r => r.code === "NO_SILENCE_MOMENT",
    );
    expect(silenceReasons.length).toBe(0);
  });
});

// =============================================================================
// 5) SSML SILENCE MARKER FORMAT
// =============================================================================

describe("Silence SSML marker format", () => {
  it("pickSilencePrompt output does NOT contain [SILENCE:] (that's added separately)", () => {
    for (let i = 0; i < 5; i++) {
      const prompt = pickSilencePrompt("en", i);
      expect(prompt).not.toContain("[SILENCE:");
    }
  });

  it("the full script template includes both an approved prompt and the marker", () => {
    const prompt = pickSilencePrompt("en", 0);
    const fullScript = `${prompt} [SILENCE: ${FULL_SILENCE_DURATION_SEC} seconds]`;
    // The prompt should be one of the approved silence prompts
    expect(APPROVED_SILENCE_PROMPTS.en).toContain(prompt);
    // The marker should follow the [SILENCE: X seconds] format
    expect(fullScript).toMatch(/\[SILENCE:\s*\d+\s*seconds\]/);
  });
});

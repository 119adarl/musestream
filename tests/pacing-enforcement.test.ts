/**
 * =============================================================================
 * PACING ENFORCEMENT TESTS
 * =============================================================================
 *
 * Verifies the narrative arc pacing policy per AGENTS.md rule #8:
 *   - Early stops (first 25%): short, accessible, max 120 words
 *   - Middle stops (25%-75%): deeper, richer, 150-250 words
 *   - Late stops (final 25%): reflective, connective, 100-180 words
 *
 * Tests cover:
 *   1) determinePacingPhase() — correct phase assignment
 *   2) estimateFleschKincaidGrade() — readability scoring
 *   3) computePacingScore() — full pacing compliance assessment
 *   4) findBackReferences() — closing-stop back-reference detection
 *   5) trimToWordLimit() — word count enforcement
 *   6) Quality gate: PACING_FIRST_STOP_TOO_LONG rejection
 *   7) Quality gate: CLOSING_NO_BACK_REFERENCE rejection
 * =============================================================================
 */

import { describe, it, expect } from "vitest";
import {
  determinePacingPhase,
  estimateFleschKincaidGrade,
  computePacingScore,
  findBackReferences,
  trimToWordLimit,
  PACING_WORD_LIMITS,
  OPENING_MAX_FK_GRADE,
} from "@/lib/tour-scriptwriter";
import { validateTourQuality } from "@/lib/tour-quality-gate";

// =============================================================================
// HELPERS
// =============================================================================

/** Generate N words of filler text */
function generateWords(count: number, complexity: "simple" | "complex" = "simple"): string {
  const simpleWords = [
    "Look at this.", "Notice the colors.", "The light is warm here.",
    "Stand with me.", "See how it glows.", "This was made by hand.",
    "Someone cared deeply.", "Take a moment.", "Feel the space.",
    "The artist loved this.", "Every detail matters.", "This is real.",
  ];
  const complexWords = [
    "The chiaroscuro technique demonstrates unprecedented mastery.",
    "Consider the iconographic significance of the compositional arrangement.",
    "The provenance establishes irrefutable authenticity through documentation.",
    "Revolutionary methodology fundamentally transformed contemporary discourse.",
    "The juxtaposition of complementary chromatic values creates harmonic resonance.",
  ];
  const pool = complexity === "simple" ? simpleWords : complexWords;
  const sentences: string[] = [];
  let wordCount = 0;
  while (wordCount < count) {
    const sentence = pool[sentences.length % pool.length];
    sentences.push(sentence);
    wordCount += sentence.split(/\s+/).length;
  }
  return sentences.join(" ");
}

/** Build a minimal tour for quality gate testing */
function buildPacingTour(opts: {
  /** Array of { wordCount, includeBackRef? } for each stop */
  stopConfigs: Array<{
    wordCount: number;
    title: string;
    artist?: string;
    includeBackRef?: string; // title of an earlier stop to reference
    complexity?: "simple" | "complex";
  }>;
}) {
  const { stopConfigs } = opts;
  return {
    stops: stopConfigs.map((config, i) => {
      let script = generateWords(config.wordCount, config.complexity);
      if (config.includeBackRef) {
        script += ` Looking back, ${config.includeBackRef} showed us the beginning of this story.`;
      }
      return {
        id: `stop-${i}`,
        order: i + 1,
        objectTitle: config.title,
        objectArtist: config.artist ?? "Test Artist",
        objectDate: "2020",
        objectMedium: "Oil on canvas",
        objectVisualDescription: "Bold colors and dynamic composition with vivid oil paint",
        storyHook: "A young artist made a choice that changed everything.",
        context:
          "This was created during a period of great upheaval. The artist struggled for years. The oil paint brushwork shows both confidence and vulnerability.",
        guideScriptPlainText: script,
        guideScriptSSML: `<speak>${script}</speak>`,
        navigationInstruction: "Continue straight ahead.",
        arrivalSpoken: `Here we are at ${config.title}.`,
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
      "Every object here has a story that nobody told you. Today we change that.",
  };
}

// =============================================================================
// 1) PACING PHASE DETERMINATION
// =============================================================================

describe("determinePacingPhase", () => {
  it("assigns opening to the first stop in a standard tour", () => {
    expect(determinePacingPhase(0, 8)).toBe("opening");
  });

  it("assigns opening to stops in the first 25% of a long tour", () => {
    // 12 stops: first 25% = index 0, 1, 2 (progress < 0.25)
    expect(determinePacingPhase(0, 12)).toBe("opening");
    expect(determinePacingPhase(1, 12)).toBe("opening");
    expect(determinePacingPhase(2, 12)).toBe("opening");
  });

  it("assigns middle to stops in 25%-75%", () => {
    expect(determinePacingPhase(3, 12)).toBe("middle");
    expect(determinePacingPhase(5, 12)).toBe("middle");
    expect(determinePacingPhase(7, 12)).toBe("middle");
  });

  it("assigns closing to stops in the final 25%", () => {
    // 12 stops: final 25% = index 9, 10, 11 (progress >= 0.75)
    expect(determinePacingPhase(9, 12)).toBe("closing");
    expect(determinePacingPhase(10, 12)).toBe("closing");
    expect(determinePacingPhase(11, 12)).toBe("closing");
  });

  it("handles a 2-stop tour correctly", () => {
    expect(determinePacingPhase(0, 2)).toBe("opening");
    expect(determinePacingPhase(1, 2)).toBe("closing");
  });

  it("handles a 3-stop tour correctly", () => {
    expect(determinePacingPhase(0, 3)).toBe("opening");
    expect(determinePacingPhase(1, 3)).toBe("middle");
    expect(determinePacingPhase(2, 3)).toBe("closing");
  });

  it("handles a 4-stop tour correctly", () => {
    expect(determinePacingPhase(0, 4)).toBe("opening");
    expect(determinePacingPhase(1, 4)).toBe("middle");
    expect(determinePacingPhase(2, 4)).toBe("middle");
    expect(determinePacingPhase(3, 4)).toBe("closing");
  });
});

// =============================================================================
// 2) FLESCH-KINCAID GRADE ESTIMATION
// =============================================================================

describe("estimateFleschKincaidGrade", () => {
  it("scores simple text at a low grade level", () => {
    const simple = "Look at this. It is nice. I like it. See the red.";
    const grade = estimateFleschKincaidGrade(simple);
    expect(grade).toBeLessThan(6);
  });

  it("scores complex text at a higher grade level", () => {
    const complex =
      "The unprecedented juxtaposition of complementary chromatic values " +
      "demonstrates the revolutionary methodology that fundamentally transformed " +
      "contemporary artistic discourse and iconographic representation.";
    const grade = estimateFleschKincaidGrade(complex);
    expect(grade).toBeGreaterThan(10);
  });

  it("returns 0 for empty text", () => {
    expect(estimateFleschKincaidGrade("")).toBe(0);
    expect(estimateFleschKincaidGrade("   ")).toBe(0);
  });

  it("handles single-sentence text", () => {
    const grade = estimateFleschKincaidGrade("The cat sat on the mat.");
    expect(grade).toBeGreaterThanOrEqual(0);
    expect(grade).toBeLessThan(10);
  });
});

// =============================================================================
// 3) FULL PACING SCORE COMPUTATION
// =============================================================================

describe("computePacingScore", () => {
  it("marks a short opening stop as compliant", () => {
    const text = generateWords(80);
    const score = computePacingScore(text, 0, 8, []);
    expect(score.phase).toBe("opening");
    expect(score.shortEnough).toBe(true);
    expect(score.wordCount).toBeLessThanOrEqual(PACING_WORD_LIMITS.opening.max);
  });

  it("marks an overly long opening stop as non-compliant", () => {
    const text = generateWords(200);
    const score = computePacingScore(text, 0, 8, []);
    expect(score.phase).toBe("opening");
    expect(score.shortEnough).toBe(false);
  });

  it("marks a middle stop with enough words as deep-enough", () => {
    const text = generateWords(180);
    const score = computePacingScore(text, 4, 8, []);
    expect(score.phase).toBe("middle");
    expect(score.deepEnough).toBe(true);
  });

  it("marks a thin middle stop as not deep enough", () => {
    const text = generateWords(50);
    const score = computePacingScore(text, 4, 8, []);
    expect(score.phase).toBe("middle");
    expect(score.deepEnough).toBe(false);
  });

  it("marks a closing stop with back-references as reflective-enough", () => {
    const text = "We started today with Water Lilies and look how far we have come. " +
      generateWords(100);
    const score = computePacingScore(text, 7, 8, ["Water Lilies", "The Starry Night"]);
    expect(score.phase).toBe("closing");
    expect(score.reflectiveEnough).toBe(true);
    expect(score.backReferences).toContain("Water Lilies");
  });

  it("marks a closing stop without back-references as not reflective-enough", () => {
    const text = generateWords(120);
    const score = computePacingScore(text, 7, 8, ["Water Lilies", "The Starry Night"]);
    expect(score.phase).toBe("closing");
    expect(score.reflectiveEnough).toBe(false);
    expect(score.backReferences).toHaveLength(0);
  });

  it("non-closing stops always pass reflectiveEnough", () => {
    const text = generateWords(80);
    const score = computePacingScore(text, 0, 8, []);
    expect(score.reflectiveEnough).toBe(true); // opening stops aren't checked
  });

  it("includes FK grade in the score", () => {
    const text = generateWords(100, "simple");
    const score = computePacingScore(text, 0, 8, []);
    expect(score.readingGradeLevel).toBeGreaterThanOrEqual(0);
  });
});

// =============================================================================
// 4) BACK-REFERENCE DETECTION
// =============================================================================

describe("findBackReferences", () => {
  it("finds exact title matches", () => {
    const script = "Remember the Water Lilies we saw earlier? This connects to that feeling.";
    const refs = findBackReferences(script, ["Water Lilies", "The Starry Night"]);
    expect(refs).toContain("Water Lilies");
    expect(refs).not.toContain("The Starry Night");
  });

  it("finds partial title matches (first 3 words)", () => {
    const script = "Back at A Sunday Afternoon, we noticed something similar.";
    const refs = findBackReferences(script, [
      "A Sunday Afternoon on the Island of La Grande Jatte",
    ]);
    expect(refs).toHaveLength(1);
  });

  it("returns empty array when no matches", () => {
    const script = "This is a beautiful painting with no references to anything else.";
    const refs = findBackReferences(script, ["Water Lilies", "The Starry Night"]);
    expect(refs).toHaveLength(0);
  });

  it("returns empty array for empty input", () => {
    expect(findBackReferences("", ["Water Lilies"])).toHaveLength(0);
    expect(findBackReferences("Some text", [])).toHaveLength(0);
  });

  it("is case-insensitive", () => {
    const script = "Just like water lilies showed us the power of light...";
    const refs = findBackReferences(script, ["Water Lilies"]);
    expect(refs).toContain("Water Lilies");
  });
});

// =============================================================================
// 5) WORD COUNT TRIMMING
// =============================================================================

describe("trimToWordLimit", () => {
  it("does not trim text under the limit", () => {
    const text = "This is a short sentence.";
    expect(trimToWordLimit(text, 100)).toBe(text);
  });

  it("trims text to the word limit", () => {
    const text = generateWords(200);
    const trimmed = trimToWordLimit(text, 120);
    const words = trimmed.split(/\s+/).filter(w => w.length > 0);
    expect(words.length).toBeLessThanOrEqual(125); // small overflow from sentence boundary
  });

  it("preserves sentence boundaries when possible", () => {
    const text = "First sentence here. Second sentence here. Third sentence here. Fourth sentence here.";
    const trimmed = trimToWordLimit(text, 6);
    // Should end at a sentence boundary
    expect(trimmed.endsWith(".") || trimmed.endsWith("...")).toBe(true);
  });
});

// =============================================================================
// 6) QUALITY GATE: PACING_FIRST_STOP_TOO_LONG
// =============================================================================

describe("Quality gate: PACING_FIRST_STOP_TOO_LONG", () => {
  it("rejects tour where first stop is longer than average middle stop", () => {
    // 8 stops: stop 0 = opening, stops 2-5 = middle, stops 6-7 = closing
    // Make the first stop 250 words and middle stops ~150 words
    const tour = buildPacingTour({
      stopConfigs: [
        { wordCount: 250, title: "Painting A" },          // opening — too long!
        { wordCount: 100, title: "Painting B" },           // opening
        { wordCount: 150, title: "Painting C" },           // middle
        { wordCount: 160, title: "Painting D" },           // middle
        { wordCount: 140, title: "Painting E" },           // middle
        { wordCount: 155, title: "Painting F" },           // middle
        { wordCount: 130, title: "Painting G", includeBackRef: "Painting A" }, // closing
        { wordCount: 120, title: "Painting H", includeBackRef: "Painting C" }, // closing
      ],
    });

    const result = validateTourQuality(tour);
    const pacingReasons = result.rejectionReasons.filter(
      r => r.code === "PACING_FIRST_STOP_TOO_LONG",
    );
    expect(pacingReasons.length).toBe(1);
    expect(pacingReasons[0].message).toContain("Painting A");
    expect(pacingReasons[0].details?.stopIndex).toBe(0);
  });

  it("passes when first stop is shorter than average middle stop", () => {
    const tour = buildPacingTour({
      stopConfigs: [
        { wordCount: 80, title: "Painting A" },            // opening — short!
        { wordCount: 90, title: "Painting B" },             // opening
        { wordCount: 180, title: "Painting C" },            // middle
        { wordCount: 200, title: "Painting D" },            // middle
        { wordCount: 190, title: "Painting E" },            // middle
        { wordCount: 170, title: "Painting F" },            // middle
        { wordCount: 130, title: "Painting G", includeBackRef: "Painting A" }, // closing
        { wordCount: 120, title: "Painting H", includeBackRef: "Painting C" }, // closing
      ],
    });

    const result = validateTourQuality(tour);
    const pacingReasons = result.rejectionReasons.filter(
      r => r.code === "PACING_FIRST_STOP_TOO_LONG",
    );
    expect(pacingReasons.length).toBe(0);
  });
});

// =============================================================================
// 7) QUALITY GATE: CLOSING_NO_BACK_REFERENCE
// =============================================================================

describe("Quality gate: CLOSING_NO_BACK_REFERENCE", () => {
  it("rejects tour where last stop has no back-reference", () => {
    const tour = buildPacingTour({
      stopConfigs: [
        { wordCount: 80, title: "Water Lilies" },
        { wordCount: 90, title: "The Starry Night" },
        { wordCount: 180, title: "Guernica" },
        { wordCount: 200, title: "The Scream" },
        { wordCount: 190, title: "Girl with a Pearl Earring" },
        { wordCount: 170, title: "American Gothic" },
        { wordCount: 130, title: "Nighthawks" },
        // Last stop: NO reference to any earlier stop
        { wordCount: 120, title: "The Persistence of Memory" },
      ],
    });

    const result = validateTourQuality(tour);
    const closingReasons = result.rejectionReasons.filter(
      r => r.code === "CLOSING_NO_BACK_REFERENCE",
    );
    expect(closingReasons.length).toBe(1);
    expect(closingReasons[0].message).toContain("The Persistence of Memory");
    expect(closingReasons[0].details?.stopIndex).toBe(7);
  });

  it("passes when last stop references an earlier stop by name", () => {
    const tour = buildPacingTour({
      stopConfigs: [
        { wordCount: 80, title: "Water Lilies" },
        { wordCount: 90, title: "The Starry Night" },
        { wordCount: 180, title: "Guernica" },
        { wordCount: 200, title: "The Scream" },
        { wordCount: 190, title: "Girl with a Pearl Earring" },
        { wordCount: 170, title: "American Gothic" },
        { wordCount: 130, title: "Nighthawks" },
        // Last stop references "Water Lilies"
        { wordCount: 120, title: "The Persistence of Memory", includeBackRef: "Water Lilies" },
      ],
    });

    const result = validateTourQuality(tour);
    const closingReasons = result.rejectionReasons.filter(
      r => r.code === "CLOSING_NO_BACK_REFERENCE",
    );
    expect(closingReasons.length).toBe(0);
  });

  it("passes when last stop uses reflective language without naming a stop", () => {
    const tour = buildPacingTour({
      stopConfigs: [
        { wordCount: 80, title: "Water Lilies" },
        { wordCount: 90, title: "The Starry Night" },
        { wordCount: 180, title: "Guernica" },
        { wordCount: 200, title: "The Scream" },
        { wordCount: 190, title: "Girl with a Pearl Earring" },
        { wordCount: 170, title: "American Gothic" },
        { wordCount: 130, title: "Nighthawks" },
        { wordCount: 120, title: "The Persistence of Memory" },
      ],
    });

    // Manually inject reflective language into the last stop's script
    const lastStop = tour.stops[tour.stops.length - 1];
    lastStop.guideScriptPlainText =
      "Looking back on our journey today, we've seen how art transforms the mundane into the extraordinary. " +
      lastStop.guideScriptPlainText;
    lastStop.guideScriptSSML = `<speak>${lastStop.guideScriptPlainText}</speak>`;

    const result = validateTourQuality(tour);
    const closingReasons = result.rejectionReasons.filter(
      r => r.code === "CLOSING_NO_BACK_REFERENCE",
    );
    expect(closingReasons.length).toBe(0);
  });
});

// =============================================================================
// 8) WORD LIMIT CONSTANTS
// =============================================================================

describe("Pacing word limit constants", () => {
  it("opening max is 120 words", () => {
    expect(PACING_WORD_LIMITS.opening.max).toBe(120);
  });

  it("middle range is 150-250 words", () => {
    expect(PACING_WORD_LIMITS.middle.min).toBe(150);
    expect(PACING_WORD_LIMITS.middle.max).toBe(250);
  });

  it("closing range is 100-180 words", () => {
    expect(PACING_WORD_LIMITS.closing.min).toBe(100);
    expect(PACING_WORD_LIMITS.closing.max).toBe(180);
  });

  it("opening FK grade target is 8", () => {
    expect(OPENING_MAX_FK_GRADE).toBe(8);
  });
});

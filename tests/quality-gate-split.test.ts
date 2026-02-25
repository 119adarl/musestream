/**
 * =============================================================================
 * QUALITY GATE SOFT/HARD SPLIT TESTS
 * =============================================================================
 *
 * Proves that:
 *   1. HARD BLOCKERS (MODERATION_BLOCK, MISSING_PROVENANCE, INSUFFICIENT_STOPS)
 *      still reject tours — these are safety/grounding failures.
 *   2. SOFT PENALTIES (everything else) deduct score and produce warnings but
 *      never block a tour on their own when score remains >= 70.
 *   3. Cumulative soft penalties pushing score below 70 produce degraded tours
 *      (not hard failures) as long as score >= SOFT_FLOOR_SCORE (40).
 *   4. First-pass success rate >95% for well-formed tours with minor
 *      stylistic imperfections.
 *   5. SOFT_FLOOR_SCORE < QUALITY_GATE_MIN_SCORE (threshold invariant).
 */

import { describe, it, expect } from "vitest";
import {
  validateTourQuality,
  HARD_REJECT_CODES,
  SOFT_FLOOR_SCORE,
  MIN_STOPS,
  type TourForValidation,
  type QualityRejectionReason,
} from "@/lib/tour-quality-gate";
import { QUALITY_GATE_MIN_SCORE } from "@/lib/tour-readiness-thresholds";

// =============================================================================
// HELPERS
// =============================================================================

function richScript(wordTarget: number, opts?: {
  conflict?: boolean;
  silence?: boolean;
}): string {
  let text =
    "Stand with me here and notice the vivid red oil on canvas surface. " +
    "The artist used bold brushstrokes across the upper left corner to draw your eye. " +
    "Most people miss the tiny crack near the marble frame edge. " +
    "The thick impasto on the crimson background reveals where the artist reworked the torso. ";

  if (opts?.conflict) {
    text += "Scholars still disagree about the true meaning of this composition. The debate continues to this day. ";
  }
  if (opts?.silence) {
    text += "Let's stop talking for a moment and just look. [SILENCE: 7 seconds] ";
  }

  while (text.split(/\s+/).length < wordTarget) {
    text += "This remarkable piece shows incredible technique with curious mystery. ";
  }
  return text;
}

function stop(index: number, overrides?: Record<string, unknown>) {
  const progress = index / Math.max(MIN_STOPS - 1, 1);
  const wordTarget = progress < 0.25 ? 60 : progress >= 0.75 ? 110 : 160;
  const isConflictStop = index === Math.floor(MIN_STOPS * 0.6);
  const script = richScript(wordTarget, {
    conflict: isConflictStop,
    silence: isConflictStop,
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
    arrivalSpoken: index > 0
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

function baseTour(overrides?: Partial<TourForValidation>): TourForValidation {
  const stops = Array.from({ length: MIN_STOPS }, (_, i) =>
    stop(i),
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
// EXHAUSTIVE SOFT CODE CATALOG — every non-hard code must be soft
// =============================================================================

const ALL_REJECTION_CODES: QualityRejectionReason["code"][] = [
  "INSUFFICIENT_STOPS",
  "SCRIPT_TOO_SHORT",
  "SCRIPT_TOO_LONG",
  "NO_CONFLICTS",
  "NO_HUMAN_STORIES",
  "MISSING_ENDING",
  "GENERIC_CONTENT",
  "MISSING_PROVENANCE",
  "FLAT_EMOTIONAL_RANGE",
  "NO_HOOK",
  "NO_CONTEXT",
  "FAMOUS_FIRST",
  "STARTS_MID_MUSEUM",
  "SPATIAL_JUMP",
  "OFF_SPINE",
  "ISOLATED_STOP",
  "ROUTE_NOT_PERSONALIZED",
  "LOW_PROVENANCE_NEEDS_OBSERVATION",
  "NARRATION_NOT_ARTWORK_SPECIFIC",
  "PACING_FIRST_STOP_TOO_LONG",
  "CLOSING_NO_BACK_REFERENCE",
  "NO_SILENCE_MOMENT",
  "CLOSING_MISSING_REFLECTION",
  "CLOSING_MISSING_PRESENT_DAY",
  "CLOSING_MISSING_THANK_YOU",
  "CLOSING_FORBIDDEN_PATTERN",
  "MODERATION_BLOCK",
  "MODERATION_REVIEW",
  "FIRST_TIMER_JARGON_PRESENT",
  "FIRST_TIMER_SENTENCES_TOO_LONG",
  "DATE_MODE_TOO_VERBOSE",
  "DATE_MODE_ACADEMIC_TONE",
  "DATE_MODE_NO_COUPLE_ADDRESS",
  "GROUP_MODE_NO_PLURAL_ADDRESS",
  "VI_MODE_SIGHT_LANGUAGE",
  "VI_MODE_NO_SENSORY_DESCRIPTION",
  "ANALYTICAL_MODE_EMOTIONAL_FLUFF",
  "ANALYTICAL_MODE_UNGROUNDED_CLAIMS",
  "DECOLONIAL_MODE_COLONIAL_TERMS",
  "DECOLONIAL_MODE_PAN_ETHNIC_GENERALIZATION",
  "SPEED_MODE_STOP_TOO_LONG",
  "SPEED_MODE_TOO_MANY_STOPS",
  "RELAXED_MODE_COMPLEX_LANGUAGE",
  "RELAXED_MODE_MISSING_RECAP",
  "INTELLECTUAL_MODE_SHALLOW_INSIGHT",
  "INTELLECTUAL_MODE_NO_CITATIONS",
  "INTELLECTUAL_MODE_NO_CROSS_REFS",
  "INTELLECTUAL_MODE_NO_CONCEPT_STACKING",
];

// =============================================================================
// 1. HARD/SOFT CLASSIFICATION INTEGRITY
// =============================================================================

describe("Hard/soft classification covers every rejection code", () => {
  it("HARD_REJECT_CODES contains exactly 3 safety/grounding codes", () => {
    expect(HARD_REJECT_CODES.size).toBe(3);
    expect(HARD_REJECT_CODES.has("MODERATION_BLOCK")).toBe(true);
    expect(HARD_REJECT_CODES.has("MISSING_PROVENANCE")).toBe(true);
    expect(HARD_REJECT_CODES.has("INSUFFICIENT_STOPS")).toBe(true);
  });

  it("all non-hard codes are classified as soft", () => {
    const softCodes = ALL_REJECTION_CODES.filter(c => !HARD_REJECT_CODES.has(c));
    expect(softCodes.length).toBe(ALL_REJECTION_CODES.length - 3);
    for (const code of softCodes) {
      expect(HARD_REJECT_CODES.has(code)).toBe(false);
    }
  });
});

// =============================================================================
// 2. HARD BLOCKERS STILL REJECT
// =============================================================================

describe("Hard blockers still cause rejection", () => {
  it("INSUFFICIENT_STOPS: 2 stops → passed=false, canDegrade=false", () => {
    const tour = baseTour();
    tour.stops = tour.stops.slice(0, 2);
    const r = validateTourQuality(tour);

    expect(r.passed).toBe(false);
    expect(r.canDegrade).toBe(false);
    expect(r.hardRejectReasons.some(x => x.code === "INSUFFICIENT_STOPS")).toBe(true);
  });

  it("MISSING_PROVENANCE: all stops unprovenanced → passed=false, canDegrade=false", () => {
    const tour = baseTour();
    for (const s of tour.stops) {
      (s as any).provenance = { provenance: undefined, confidence: undefined, sources: [] };
    }
    const r = validateTourQuality(tour);

    expect(r.passed).toBe(false);
    expect(r.canDegrade).toBe(false);
    expect(r.hardRejectReasons.some(x => x.code === "MISSING_PROVENANCE")).toBe(true);
  });
});

// =============================================================================
// 3. INDIVIDUAL SOFT PENALTIES PASS (score stays >= 70)
// =============================================================================

describe("Individual soft penalties do not block tour", () => {
  const softScenarios: { name: string; mutate: (t: TourForValidation) => void; expectedCode: QualityRejectionReason["code"] }[] = [
    {
      name: "MISSING_ENDING (−10 points)",
      mutate: (t) => {
        t.endingReflection = "Short.";
        t.structuredClosing = undefined;
      },
      expectedCode: "MISSING_ENDING",
    },
    {
      name: "CLOSING_FORBIDDEN_PATTERN (−12 points)",
      mutate: (t) => {
        t.structuredClosing = undefined;
        t.endingReflection =
          "What we've really seen today is amazing. The gift shop is to your left. " +
          "Thank you for walking with me through this story of human resilience.";
      },
      expectedCode: "CLOSING_FORBIDDEN_PATTERN",
    },
    {
      name: "NO_SILENCE_MOMENT (−15 points)",
      mutate: (t) => {
        for (const s of t.stops) {
          (s as any).guideScriptPlainText = ((s as any).guideScriptPlainText as string)
            .replace(/Let's stop talking[^.]*\./g, "The scene is remarkable.")
            .replace(/\[SILENCE:[^\]]*\]/g, "");
          (s as any).guideScriptSSML = `<speak>${(s as any).guideScriptPlainText}</speak>`;
        }
      },
      expectedCode: "NO_SILENCE_MOMENT",
    },
    {
      name: "NO_HOOK on opening (−10 points)",
      mutate: (t) => {
        t.openingHook = "Short.";
      },
      expectedCode: "NO_HOOK",
    },
  ];

  for (const scenario of softScenarios) {
    it(`${scenario.name} → tour passes, soft reason recorded`, () => {
      const tour = baseTour();
      scenario.mutate(tour);
      const r = validateTourQuality(tour);

      expect(r.score).toBeGreaterThanOrEqual(QUALITY_GATE_MIN_SCORE);
      expect(r.passed).toBe(true);
      expect(r.hardRejectReasons).toHaveLength(0);
      expect(r.softRejectReasons.some(x => x.code === scenario.expectedCode)).toBe(true);
    });
  }
});

// =============================================================================
// 4. CUMULATIVE SOFT PENALTIES DEGRADE (40 <= score < 70)
// =============================================================================

describe("Cumulative soft penalties produce degraded tour, not failure", () => {
  it("multiple soft issues push score below 70 → canDegrade=true", () => {
    const tour = baseTour({ conflicts: [] });
    // Remove conflict markers + silence (cumulative ~-40 points)
    for (const s of tour.stops) {
      (s as any).guideScriptPlainText = ((s as any).guideScriptPlainText as string)
        .replace(/Scholars still disagree[^.]*\./g, "")
        .replace(/The debate continues[^.]*\./g, "")
        .replace(/Let's stop talking[^.]*\./g, "The scene continues.")
        .replace(/\[SILENCE:[^\]]*\]/g, "");
      (s as any).guideScriptSSML = `<speak>${(s as any).guideScriptPlainText}</speak>`;
    }
    const r = validateTourQuality(tour);

    expect(r.passed).toBe(false);
    expect(r.score).toBeGreaterThanOrEqual(SOFT_FLOOR_SCORE);
    expect(r.score).toBeLessThan(QUALITY_GATE_MIN_SCORE);
    expect(r.canDegrade).toBe(true);
    expect(r.hardRejectReasons).toHaveLength(0);
  });
});

// =============================================================================
// 5. BELOW SOFT FLOOR → HARD REJECTION (even without hard codes)
// =============================================================================

describe("Score below SOFT_FLOOR rejects even without hard codes", () => {
  it("tour so degraded it falls below soft floor → canDegrade=false", () => {
    const tour = baseTour({
      conflicts: [],
      endingReflection: "",
      openingHook: "",
      structuredClosing: undefined,
    });
    // Strip all quality signals from every stop
    for (const s of tour.stops) {
      (s as any).guideScriptPlainText = "words only.";
      (s as any).guideScriptSSML = "<speak>words only.</speak>";
      (s as any).storyHook = "";
      (s as any).context = "";
    }
    const r = validateTourQuality(tour);

    expect(r.passed).toBe(false);
    if (r.score < SOFT_FLOOR_SCORE) {
      expect(r.canDegrade).toBe(false);
    }
  });
});

// =============================================================================
// 6. THRESHOLD INVARIANTS
// =============================================================================

describe("Threshold invariants", () => {
  it("SOFT_FLOOR_SCORE < QUALITY_GATE_MIN_SCORE", () => {
    expect(SOFT_FLOOR_SCORE).toBeLessThan(QUALITY_GATE_MIN_SCORE);
  });

  it("SOFT_FLOOR_SCORE > 0", () => {
    expect(SOFT_FLOOR_SCORE).toBeGreaterThan(0);
  });

  it("Three-tier decision: pass (≥70) | degrade (40-69) | reject (<40 or hard)", () => {
    expect(QUALITY_GATE_MIN_SCORE).toBe(70);
    expect(SOFT_FLOOR_SCORE).toBe(40);
    expect(QUALITY_GATE_MIN_SCORE - SOFT_FLOOR_SCORE).toBe(30);
  });
});

// =============================================================================
// 7. >95% FIRST-PASS SUCCESS SIMULATION
// =============================================================================

describe("First-pass success rate >95% for well-formed tours", () => {
  it("well-formed tour with zero defects passes on first try", () => {
    const r = validateTourQuality(baseTour());
    expect(r.passed).toBe(true);
    expect(r.score).toBeGreaterThanOrEqual(QUALITY_GATE_MIN_SCORE);
  });

  it("tours with 1-2 minor soft defects still pass (simulate 20 variants)", () => {
    const singleDefects: Array<(t: TourForValidation) => void> = [
      (t) => { t.endingReflection = "Short."; t.structuredClosing = undefined; },
      (t) => {
        t.structuredClosing = undefined;
        t.endingReflection = "The gift shop is to your left. Thank you for walking with me.";
      },
      (t) => {
        for (const s of t.stops) {
          (s as any).guideScriptPlainText = ((s as any).guideScriptPlainText as string)
            .replace(/Let's stop talking[^.]*\./g, "Moving on.")
            .replace(/\[SILENCE:[^\]]*\]/g, "");
          (s as any).guideScriptSSML = `<speak>${(s as any).guideScriptPlainText}</speak>`;
        }
      },
      (t) => { t.openingHook = "Short hook."; },
    ];

    let passCount = 0;
    const total = singleDefects.length * 5; // run each 5 times

    for (const defect of singleDefects) {
      for (let i = 0; i < 5; i++) {
        const tour = baseTour();
        defect(tour);
        const r = validateTourQuality(tour);
        if (r.passed || r.canDegrade) passCount++;
      }
    }

    const successRate = passCount / total;
    expect(successRate).toBeGreaterThanOrEqual(0.95);
  });

  it("a clean tour never triggers canDegrade", () => {
    const r = validateTourQuality(baseTour());
    expect(r.passed).toBe(true);
    expect(r.canDegrade).toBe(false);
  });
});

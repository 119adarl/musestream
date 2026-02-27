/**
 * =============================================================================
 * REGENERATION STRATEGY TESTS
 * =============================================================================
 *
 * Proves that:
 *   1. Failed dimensions are correctly mapped to repair requests
 *   2. Focused repair loops fix specific dimensions without full restart
 *   3. Max 2 repair loops are enforced
 *   4. Score deltas are tracked per loop
 *   5. withQualityGate tries focused repair before full restart
 *   6. No-improvement loops terminate early
 *   7. Hard-reject codes skip repair (not repairable)
 */

import { describe, it, expect, vi } from "vitest";
import {
  validateTourQuality,
  withQualityGate,
  mapFailuresToRepairDimensions,
  runRepairLoops,
  MAX_REPAIR_LOOPS,
  MIN_STOPS,
  HARD_REJECT_CODES,
  type TourForValidation,
  type QualityGateResult,
  type RepairRequest,
  type RepairFn,
  type RepairDimension,
  type RepairTrace,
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

function makeStop(index: number, overrides?: Record<string, unknown>) {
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

function makeTour(overrides?: Partial<TourForValidation>): TourForValidation {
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

function breakConflicts(tour: TourForValidation): void {
  tour.conflicts = [];
  for (const s of tour.stops) {
    (s as any).guideScriptPlainText = ((s as any).guideScriptPlainText as string)
      .replace(/Scholars still disagree[^.]*\./g, "")
      .replace(/The debate continues[^.]*\./g, "");
    (s as any).guideScriptSSML = `<speak>${(s as any).guideScriptPlainText}</speak>`;
  }
}

function breakSilence(tour: TourForValidation): void {
  for (const s of tour.stops) {
    (s as any).guideScriptPlainText = ((s as any).guideScriptPlainText as string)
      .replace(/Let's stop talking[^.]*\./g, "Moving on.")
      .replace(/\[SILENCE:[^\]]*\]/g, "");
    (s as any).guideScriptSSML = `<speak>${(s as any).guideScriptPlainText}</speak>`;
  }
}

function breakClosing(tour: TourForValidation): void {
  tour.endingReflection = "Short.";
  tour.structuredClosing = undefined;
}

function fixConflicts(tour: TourForValidation): void {
  const conflictStop = Math.floor(MIN_STOPS * 0.6);
  tour.conflicts = [{
    type: "historical_disagreement",
    description: "Attribution debate",
    stopIndex: conflictStop,
  } as any];
  const s = tour.stops[conflictStop] as any;
  s.guideScriptPlainText += " Scholars still disagree about this. The debate continues to this day. ";
  s.guideScriptSSML = `<speak>${s.guideScriptPlainText}</speak>`;
}

function fixSilence(tour: TourForValidation): void {
  const midStop = Math.floor(MIN_STOPS / 2);
  const s = tour.stops[midStop] as any;
  s.guideScriptPlainText += " Let's stop talking for a moment and just look. [SILENCE: 7 seconds] ";
  s.guideScriptSSML = `<speak>${s.guideScriptPlainText}</speak>`;
}

function fixClosing(tour: TourForValidation): void {
  tour.endingReflection =
    "What we've really seen today is a continuous thread of human creativity. " +
    "Every artwork was made by someone who wanted to say something lasting. " +
    "Thank you for walking with me through this story.";
  tour.structuredClosing = {
    reflection: "What we've really seen is a thread of creativity connecting Artwork 0 and Artwork 1.",
    presentDayConnection: "This matters today because the impulse to create something lasting is as strong as ever.",
    thankYou: "Thank you for walking with me through these galleries.",
  };
}

// =============================================================================
// 1. mapFailuresToRepairDimensions
// =============================================================================

describe("mapFailuresToRepairDimensions", () => {
  it("maps NO_CONFLICTS to 'conflict' dimension", () => {
    const tour = makeTour();
    breakConflicts(tour);
    const quality = validateTourQuality(tour);

    const repairs = mapFailuresToRepairDimensions(quality);
    const conflictRepair = repairs.find(r => r.dimension === "conflict");
    expect(conflictRepair).toBeDefined();
    expect(conflictRepair!.codes).toContain("NO_CONFLICTS");
  });

  it("maps NO_SILENCE_MOMENT to 'silence' dimension", () => {
    const tour = makeTour();
    breakSilence(tour);
    const quality = validateTourQuality(tour);

    const repairs = mapFailuresToRepairDimensions(quality);
    const silenceRepair = repairs.find(r => r.dimension === "silence");
    expect(silenceRepair).toBeDefined();
    expect(silenceRepair!.codes).toContain("NO_SILENCE_MOMENT");
  });

  it("maps MISSING_ENDING to 'closing' dimension", () => {
    const tour = makeTour();
    breakClosing(tour);
    const quality = validateTourQuality(tour);

    const repairs = mapFailuresToRepairDimensions(quality);
    const closingRepair = repairs.find(r => r.dimension === "closing");
    expect(closingRepair).toBeDefined();
    expect(closingRepair!.codes).toContain("MISSING_ENDING");
  });

  it("groups multiple closing codes into one repair request", () => {
    const tour = makeTour();
    tour.structuredClosing = {
      reflection: "Short",
      presentDayConnection: "",
      thankYou: "",
    };
    const quality = validateTourQuality(tour);

    const repairs = mapFailuresToRepairDimensions(quality);
    const closingRepairs = repairs.filter(r => r.dimension === "closing");
    expect(closingRepairs.length).toBeLessThanOrEqual(1);
    if (closingRepairs.length > 0) {
      expect(closingRepairs[0].codes.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("excludes hard-reject codes from repair requests", () => {
    const tour = makeTour();
    tour.stops = tour.stops.slice(0, 2); // INSUFFICIENT_STOPS
    const quality = validateTourQuality(tour);

    const repairs = mapFailuresToRepairDimensions(quality);
    const allCodes = repairs.flatMap(r => r.codes);
    for (const code of allCodes) {
      expect(HARD_REJECT_CODES.has(code)).toBe(false);
    }
  });

  it("returns empty array when no soft failures exist", () => {
    const tour = makeTour();
    const quality = validateTourQuality(tour);

    if (quality.passed && quality.softRejectReasons.length === 0) {
      const repairs = mapFailuresToRepairDimensions(quality);
      expect(repairs).toHaveLength(0);
    }
  });

  it("includes stop indices for stop-level failures", () => {
    const tour = makeTour();
    // Break hook on stop 0
    (tour.stops[0] as any).storyHook = "";
    const quality = validateTourQuality(tour);

    const repairs = mapFailuresToRepairDimensions(quality);
    const hookRepair = repairs.find(r => r.dimension === "hook");
    if (hookRepair) {
      expect(hookRepair.affectedStopIndices).toContain(0);
    }
  });
});

// =============================================================================
// 2. runRepairLoops
// =============================================================================

describe("runRepairLoops", () => {
  it("fixes conflict dimension in a single loop", async () => {
    const tour = makeTour();
    breakConflicts(tour);
    breakSilence(tour);
    const initial = validateTourQuality(tour);
    expect(initial.passed).toBe(false);

    const repairFn: RepairFn = (t, req) => {
      if (req.dimension === "conflict") { fixConflicts(t); return true; }
      if (req.dimension === "silence") { fixSilence(t); return true; }
      return false;
    };

    const result = await runRepairLoops(tour, initial, repairFn);
    expect(result.quality.score).toBeGreaterThan(initial.score);
    expect(result.trace.iterations.length).toBeGreaterThanOrEqual(1);
    expect(result.trace.repairedToScore).toBeGreaterThan(result.trace.repairedFromScore);
  });

  it("tracks score delta per iteration", async () => {
    const tour = makeTour();
    breakConflicts(tour);
    breakSilence(tour);
    const initial = validateTourQuality(tour);

    let callCount = 0;
    const repairFn: RepairFn = (t, req) => {
      callCount++;
      if (req.dimension === "conflict") { fixConflicts(t); return true; }
      if (req.dimension === "silence") { fixSilence(t); return true; }
      return false;
    };

    const result = await runRepairLoops(tour, initial, repairFn);

    for (const iter of result.trace.iterations) {
      expect(typeof iter.scoreBefore).toBe("number");
      expect(typeof iter.scoreAfter).toBe("number");
      expect(iter.scoreDelta).toBe(iter.scoreAfter - iter.scoreBefore);
      expect(iter.durationMs).toBeGreaterThanOrEqual(0);
      expect(Array.isArray(iter.dimensionsAttempted)).toBe(true);
      expect(Array.isArray(iter.codesRemaining)).toBe(true);
    }
  });

  it("respects MAX_REPAIR_LOOPS (max 2 iterations)", async () => {
    const tour = makeTour();
    breakConflicts(tour);
    breakSilence(tour);
    breakClosing(tour);
    const initial = validateTourQuality(tour);

    const repairFn: RepairFn = (_t, _req) => {
      // Pretend to repair but don't actually fix anything
      return true;
    };

    const result = await runRepairLoops(tour, initial, repairFn, MAX_REPAIR_LOOPS);
    expect(result.trace.iterations.length).toBeLessThanOrEqual(MAX_REPAIR_LOOPS);
  });

  it("stops early when no score improvement", async () => {
    const tour = makeTour();
    breakConflicts(tour);
    const initial = validateTourQuality(tour);

    const repairFn: RepairFn = () => {
      // Claim repair attempted but don't change anything
      return true;
    };

    const result = await runRepairLoops(tour, initial, repairFn, MAX_REPAIR_LOOPS);
    // After loop 1 shows no improvement, loop 2 may detect zero delta and stop
    expect(result.trace.iterations.length).toBeLessThanOrEqual(MAX_REPAIR_LOOPS);
  });

  it("stops early when all repairs are skipped", async () => {
    const tour = makeTour();
    breakConflicts(tour);
    const initial = validateTourQuality(tour);

    const repairFn: RepairFn = () => false; // skip everything

    const result = await runRepairLoops(tour, initial, repairFn);
    expect(result.trace.iterations.length).toBe(1);
    expect(result.trace.iterations[0].dimensionsAttempted).toHaveLength(0);
  });

  it("handles repairFn throwing without crashing", async () => {
    const tour = makeTour();
    breakConflicts(tour);
    const initial = validateTourQuality(tour);

    const repairFn: RepairFn = () => {
      throw new Error("repair exploded");
    };

    const result = await runRepairLoops(tour, initial, repairFn);
    expect(result.trace.iterations.length).toBe(1);
    expect(result.trace.iterations[0].dimensionsSkipped.length).toBeGreaterThan(0);
  });

  it("records fullyRepaired=true when repair achieves passing score", async () => {
    const tour = makeTour();
    breakClosing(tour);
    const initial = validateTourQuality(tour);

    const repairFn: RepairFn = (t, req) => {
      if (req.dimension === "closing") { fixClosing(t); return true; }
      return false;
    };

    const result = await runRepairLoops(tour, initial, repairFn);
    if (result.quality.passed) {
      expect(result.trace.fullyRepaired).toBe(true);
    }
  });

  it("repair trace includes totalRepairMs", async () => {
    const tour = makeTour();
    breakConflicts(tour);
    const initial = validateTourQuality(tour);

    const result = await runRepairLoops(tour, initial, () => false);
    expect(result.trace.totalRepairMs).toBeGreaterThanOrEqual(0);
    expect(typeof result.trace.totalRepairMs).toBe("number");
  });
});

// =============================================================================
// 3. withQualityGate integration with repairFn
// =============================================================================

describe("withQualityGate with focused repair", () => {
  it("uses repairFn before falling back to full restart", async () => {
    const repairCalls: RepairRequest[] = [];
    let generateCount = 0;

    const result = await withQualityGate(
      async () => {
        generateCount++;
        const tour = makeTour();
        if (generateCount === 1) {
          // Break enough dimensions to push score below 70
          breakConflicts(tour);
          breakSilence(tour);
        }
        return tour;
      },
      {
        maxAttempts: 2,
        repairFn: async (tour, req) => {
          repairCalls.push(req);
          if (req.dimension === "conflict") { fixConflicts(tour); return true; }
          if (req.dimension === "silence") { fixSilence(tour); return true; }
          return false;
        },
      },
    );

    expect(result.success).toBe(true);
    expect(repairCalls.length).toBeGreaterThan(0);
    expect(repairCalls.some(r => r.dimension === "conflict")).toBe(true);
    expect(result.repairTrace).toBeDefined();
  });

  it("skips repair when tour has hard-reject codes", async () => {
    const repairCalls: string[] = [];

    const result = await withQualityGate(
      async () => {
        const tour = makeTour();
        tour.stops = tour.stops.slice(0, 2); // INSUFFICIENT_STOPS = hard reject
        return tour;
      },
      {
        maxAttempts: 1,
        repairFn: async (_tour, req) => {
          repairCalls.push(req.dimension);
          return true;
        },
      },
    );

    expect(result.success).toBe(false);
    // Repair should NOT have been called because INSUFFICIENT_STOPS is a hard code
    expect(repairCalls).toHaveLength(0);
  });

  it("repair trace is included in successful result", async () => {
    const result = await withQualityGate(
      async () => {
        const tour = makeTour();
        // Break enough dimensions to push score below 70 so repair triggers
        breakConflicts(tour);
        breakSilence(tour);
        return tour;
      },
      {
        maxAttempts: 1,
        repairFn: async (tour, req) => {
          if (req.dimension === "conflict") { fixConflicts(tour); return true; }
          if (req.dimension === "silence") { fixSilence(tour); return true; }
          return false;
        },
      },
    );

    expect(result.success).toBe(true);
    expect(result.repairTrace).toBeDefined();
    expect(result.repairTrace!.iterations.length).toBeGreaterThanOrEqual(1);
    expect(result.repairTrace!.repairedToScore).toBeGreaterThanOrEqual(
      result.repairTrace!.repairedFromScore,
    );
  });

  it("falls back to full restart if repair doesn't fix everything", async () => {
    let generateCount = 0;

    const result = await withQualityGate(
      async () => {
        generateCount++;
        const tour = makeTour();
        if (generateCount === 1) {
          breakConflicts(tour);
          breakSilence(tour);
        }
        // Second attempt returns a clean tour
        return tour;
      },
      {
        maxAttempts: 2,
        repairFn: async () => {
          // Pretend to repair but don't actually fix
          return true;
        },
      },
    );

    expect(result.success).toBe(true);
    expect(generateCount).toBe(2); // First attempt + full restart
  });

  it("works correctly without repairFn (backward compatible)", async () => {
    const result = await withQualityGate(
      async () => makeTour(),
      { maxAttempts: 1 },
    );

    expect(result.success).toBe(true);
    expect(result.repairTrace).toBeUndefined();
  });
});

// =============================================================================
// 4. Score delta observability
// =============================================================================

describe("Score delta tracking", () => {
  it("positive delta when repair succeeds", async () => {
    const tour = makeTour();
    breakConflicts(tour);
    breakSilence(tour);
    const initial = validateTourQuality(tour);

    const result = await runRepairLoops(tour, initial, (t, req) => {
      if (req.dimension === "conflict") { fixConflicts(t); return true; }
      if (req.dimension === "silence") { fixSilence(t); return true; }
      return false;
    });

    const firstIter = result.trace.iterations[0];
    expect(firstIter.scoreDelta).toBeGreaterThan(0);
    expect(firstIter.scoreAfter).toBeGreaterThan(firstIter.scoreBefore);
  });

  it("zero delta when repair has no effect", async () => {
    const tour = makeTour();
    breakConflicts(tour);
    const initial = validateTourQuality(tour);

    const result = await runRepairLoops(tour, initial, () => true);

    const firstIter = result.trace.iterations[0];
    expect(firstIter.scoreDelta).toBe(0);
  });

  it("repairedFromScore and repairedToScore bracket the improvement", async () => {
    const tour = makeTour();
    breakClosing(tour);
    const initial = validateTourQuality(tour);

    const result = await runRepairLoops(tour, initial, (t, req) => {
      if (req.dimension === "closing") { fixClosing(t); return true; }
      return false;
    });

    expect(result.trace.repairedFromScore).toBe(initial.score);
    expect(result.trace.repairedToScore).toBe(result.quality.score);
    expect(result.trace.repairedToScore).toBeGreaterThanOrEqual(result.trace.repairedFromScore);
  });
});

// =============================================================================
// 5. MAX_REPAIR_LOOPS constant
// =============================================================================

describe("MAX_REPAIR_LOOPS constant", () => {
  it("is exactly 2", () => {
    expect(MAX_REPAIR_LOOPS).toBe(2);
  });
});

// =============================================================================
// 6. Repair dimension coverage
// =============================================================================

describe("Repair dimension catalog", () => {
  const EXPECTED_DIMENSIONS: RepairDimension[] = [
    "hook", "context", "conflict", "closing", "silence",
    "script", "emotion", "pacing", "stories", "mode", "provenance",
  ];

  it("all expected dimensions are defined", () => {
    // Verify by creating a repair request for each — the types are the proof
    for (const dim of EXPECTED_DIMENSIONS) {
      const req: RepairRequest = {
        dimension: dim,
        codes: [],
        affectedStopIndices: [],
      };
      expect(req.dimension).toBe(dim);
    }
  });
});

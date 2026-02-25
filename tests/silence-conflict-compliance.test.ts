/**
 * =============================================================================
 * SILENCE + CONFLICT COMPLIANCE TESTS
 * =============================================================================
 *
 * Verifies deterministic insertion logic so every tour always contains:
 *   1) At least one valid intentional silence moment in spoken narration
 *   2) At least one explicit conflict/tension phrase in spoken narration
 *
 * These are NOT just metadata checks — the tests verify that the actual
 * guideScriptPlainText contains the required patterns that the quality
 * gate scans for.
 *
 * Test groups:
 *   A) ensureSilenceInNarration — detection, injection, targeting
 *   B) ensureConflictInNarration — detection, injection, targeting
 *   C) Quality gate integration — compliance → gate passes
 *   D) Idempotency — applying twice doesn't double-inject
 *   E) Multi-language support
 * =============================================================================
 */

import { describe, it, expect } from "vitest";
import {
  ensureSilenceInNarration,
  ensureConflictInNarration,
} from "@/lib/scriptwriter/narration-compliance";
import { APPROVED_SILENCE_PROMPTS, FULL_SILENCE_DURATION_SEC } from "@/lib/scriptwriter/silence";
import { countConflictMarkers, CONFLICT_MARKER_PHRASES } from "@/lib/planner/conflict-engine";
import { validateTourQuality } from "@/lib/tour-quality-gate";

// =============================================================================
// HELPERS
// =============================================================================

function makeStops(count: number, overrides?: Partial<ReturnType<typeof makeStop>>[]) {
  return Array.from({ length: count }, (_, i) => ({
    ...makeStop(i),
    ...(overrides?.[i] || {}),
  }));
}

function makeStop(index: number) {
  return {
    guideScriptPlainText:
      `This artwork tells a powerful story about the human condition. ` +
      `Notice the vivid brushwork and the depth of emotion in every stroke. ` +
      `The artist poured their soul into creating something timeless.`,
    guideScriptSSML: `<speak>This artwork tells a powerful story.</speak>`,
    hasFullSilence: undefined as boolean | undefined,
    fullSilenceDurationSec: undefined as number | undefined,
    fullSilencePrompt: undefined as string | undefined,
    exhibit: { title: `Test Artwork ${index + 1}` },
    objectTitle: `Test Artwork ${index + 1}`,
    emotionalTone: ["curiosity", "wonder", "contemplative", "reverence"][index % 4],
    phase: index === 0 ? "opening" : index >= 6 ? "closing" : "development",
  };
}

/** Build a full tour structure for quality-gate integration tests */
function buildTourFromStops(stops: ReturnType<typeof makeStop>[]) {
  return {
    stops: stops.map((s, i) => ({
      id: `stop-${i}`,
      order: i + 1,
      objectTitle: s.objectTitle,
      objectArtist: "Test Artist",
      objectDate: "2020",
      objectMedium: "Oil on canvas",
      objectVisualDescription: "Vivid blue sky with golden clouds",
      storyHook: "A young artist made a choice that changed everything.",
      context:
        "This was created during a period of great upheaval. The artist struggled for years, faced rejection, and ultimately created something timeless. The brushwork shows both confidence and vulnerability.",
      guideScriptPlainText: s.guideScriptPlainText,
      guideScriptSSML: s.guideScriptSSML,
      navigationInstruction: "Continue straight ahead.",
      arrivalSpoken: `Here we are at ${s.objectTitle}.`,
      provenance: {
        provenance: "museum-verified" as const,
        confidence: "high" as const,
        sources: [{ type: "museum-api" as const, name: "Test API" }],
      },
    })),
    conflicts: [{ type: "cultural", description: "East vs West aesthetics" }],
    endingReflection: "What we've really seen today is the human need to create. Thank you for walking with me.",
    openingHook: "Every object here has a story that nobody told you. Today we change that.",
  };
}

// =============================================================================
// A) ensureSilenceInNarration
// =============================================================================

describe("ensureSilenceInNarration", () => {
  describe("detection — no injection when silence already present", () => {
    it("detects approved silence prompt in script text", () => {
      const stops = makeStops(6);
      stops[3].guideScriptPlainText += " Let's stop talking for a moment and just look. [SILENCE: 8 seconds]";
      const result = ensureSilenceInNarration(stops);
      expect(result.applied).toBe(false);
      expect(result.targetStopIndex).toBe(3);
      expect(result.reason).toContain("already present");
    });

    it("detects SILENCE marker even without approved prompt text", () => {
      const stops = makeStops(6);
      stops[2].guideScriptPlainText += " [SILENCE: 5 seconds]";
      const result = ensureSilenceInNarration(stops);
      expect(result.applied).toBe(false);
    });

    it("detects 'be quiet now' variant", () => {
      const stops = makeStops(6);
      stops[4].guideScriptPlainText += " I'm going to be quiet now. Just take it in.";
      const result = ensureSilenceInNarration(stops);
      expect(result.applied).toBe(false);
      expect(result.targetStopIndex).toBe(4);
    });
  });

  describe("injection — deterministic insertion when missing", () => {
    it("injects silence when no stop has silence markers", () => {
      const stops = makeStops(6);
      const result = ensureSilenceInNarration(stops);
      expect(result.applied).toBe(true);
      expect(result.targetStopIndex).not.toBeNull();
      expect(result.injectedText).not.toBeNull();
    });

    it("injected text contains a silence prompt and SILENCE marker", () => {
      const stops = makeStops(8);
      const result = ensureSilenceInNarration(stops);
      expect(result.applied).toBe(true);

      const targetStop = stops[result.targetStopIndex!];
      const script = targetStop.guideScriptPlainText!;

      expect(script).toMatch(/\[SILENCE: \d+ seconds\]/i);

      const hasApprovedPrompt = APPROVED_SILENCE_PROMPTS.en.some(
        prompt => script.includes(prompt),
      );
      expect(hasApprovedPrompt).toBe(true);
    });

    it("sets hasFullSilence, fullSilenceDurationSec, fullSilencePrompt on target stop", () => {
      const stops = makeStops(6);
      ensureSilenceInNarration(stops);

      const silenceStop = stops.find(s => s.hasFullSilence);
      expect(silenceStop).toBeDefined();
      expect(silenceStop!.fullSilenceDurationSec).toBe(FULL_SILENCE_DURATION_SEC);
      expect(silenceStop!.fullSilencePrompt).toBeDefined();
      expect(silenceStop!.fullSilencePrompt!.length).toBeGreaterThan(10);
    });

    it("updates SSML as well as plain text", () => {
      const stops = makeStops(6);
      const result = ensureSilenceInNarration(stops);
      const target = stops[result.targetStopIndex!];

      expect(target.guideScriptSSML).toContain("SILENCE");
      expect(target.guideScriptSSML).toMatch(/<speak>/);
    });
  });

  describe("targeting — chooses optimal stop", () => {
    it("targets middle third of the tour, not first or last stop", () => {
      const stops = makeStops(9);
      const result = ensureSilenceInNarration(stops);
      expect(result.targetStopIndex).toBeGreaterThan(0);
      expect(result.targetStopIndex).toBeLessThan(stops.length - 1);
    });

    it("prefers stops with emotional tones like wonder or reverence", () => {
      const stops = makeStops(9);
      stops.forEach(s => { s.emotionalTone = "curiosity"; });
      stops[4].emotionalTone = "wonder";
      const result = ensureSilenceInNarration(stops);
      expect(result.targetStopIndex).toBe(4);
    });

    it("handles very small tours (2 stops)", () => {
      const stops = makeStops(2);
      const result = ensureSilenceInNarration(stops);
      expect(result.applied).toBe(true);
      expect(result.targetStopIndex).not.toBeNull();
    });

    it("handles single-stop tours", () => {
      const stops = makeStops(1);
      const result = ensureSilenceInNarration(stops);
      expect(result.applied).toBe(true);
      expect(result.targetStopIndex).toBe(0);
    });
  });
});

// =============================================================================
// B) ensureConflictInNarration
// =============================================================================

describe("ensureConflictInNarration", () => {
  describe("detection — no injection when conflict already present", () => {
    it("detects existing conflict markers in script", () => {
      const stops = makeStops(6);
      stops[2].guideScriptPlainText += " Scholars still disagree about the meaning of this work.";
      const result = ensureConflictInNarration(stops);
      expect(result.applied).toBe(false);
      expect(result.targetStopIndex).toBe(2);
      expect(result.reason).toContain("already present");
    });

    it("detects 'not everyone sees it this way' variant", () => {
      const stops = makeStops(6);
      stops[4].guideScriptPlainText += " Not everyone sees it this way.";
      const result = ensureConflictInNarration(stops);
      expect(result.applied).toBe(false);
    });

    it("detects 'the debate continues' variant", () => {
      const stops = makeStops(6);
      stops[1].guideScriptPlainText += " The debate continues to this day.";
      const result = ensureConflictInNarration(stops);
      expect(result.applied).toBe(false);
    });

    it("detects first-timer-friendly conflict phrases", () => {
      const stops = makeStops(6);
      stops[3].guideScriptPlainText += " People disagree about what this really means.";
      const result = ensureConflictInNarration(stops);
      expect(result.applied).toBe(false);
    });
  });

  describe("injection — deterministic insertion when missing", () => {
    it("injects conflict when no stop has conflict markers", () => {
      const stops = makeStops(6);
      const result = ensureConflictInNarration(stops);
      expect(result.applied).toBe(true);
      expect(result.targetStopIndex).not.toBeNull();
      expect(result.injectedText).not.toBeNull();
    });

    it("injected text contains recognizable conflict markers", () => {
      const stops = makeStops(8);
      const result = ensureConflictInNarration(stops);
      expect(result.applied).toBe(true);

      const targetStop = stops[result.targetStopIndex!];
      const script = targetStop.guideScriptPlainText!;

      const markerCount = countConflictMarkers(script);
      expect(markerCount).toBeGreaterThanOrEqual(1);
    });

    it("updates SSML as well as plain text", () => {
      const stops = makeStops(6);
      const result = ensureConflictInNarration(stops);
      const target = stops[result.targetStopIndex!];

      expect(target.guideScriptSSML).toMatch(/<speak>/);
      expect(target.guideScriptSSML!.length).toBeGreaterThan(20);
    });
  });

  describe("targeting — chooses optimal stop", () => {
    it("targets middle of the tour, not first stop", () => {
      const stops = makeStops(9);
      const result = ensureConflictInNarration(stops);
      expect(result.targetStopIndex).toBeGreaterThan(0);
    });

    it("handles very small tours (2 stops)", () => {
      const stops = makeStops(2);
      const result = ensureConflictInNarration(stops);
      expect(result.applied).toBe(true);
    });
  });
});

// =============================================================================
// C) Quality gate integration — compliance → gate passes
// =============================================================================

describe("Quality gate integration", () => {
  it("tour without silence fails NO_SILENCE_MOMENT before compliance", () => {
    const stops = makeStops(6);
    const tour = buildTourFromStops(stops);
    const result = validateTourQuality(tour);
    const silenceReasons = result.rejectionReasons.filter(r => r.code === "NO_SILENCE_MOMENT");
    expect(silenceReasons.length).toBeGreaterThan(0);
  });

  it("tour with silence compliance passes NO_SILENCE_MOMENT check", () => {
    const stops = makeStops(6);
    ensureSilenceInNarration(stops);
    const tour = buildTourFromStops(stops);
    const result = validateTourQuality(tour);
    const silenceReasons = result.rejectionReasons.filter(r => r.code === "NO_SILENCE_MOMENT");
    expect(silenceReasons.length).toBe(0);
  });

  it("tour with conflict compliance has conflict markers in narration", () => {
    const stops = makeStops(6);
    ensureConflictInNarration(stops);
    const tour = buildTourFromStops(stops);

    let totalMarkers = 0;
    for (const stop of tour.stops) {
      totalMarkers += countConflictMarkers(stop.guideScriptPlainText || "");
    }
    expect(totalMarkers).toBeGreaterThanOrEqual(1);
  });

  it("full compliance (silence + conflict) eliminates both rejection codes", () => {
    const stops = makeStops(6);
    ensureSilenceInNarration(stops);
    ensureConflictInNarration(stops);
    const tour = buildTourFromStops(stops);
    const result = validateTourQuality(tour);

    const silenceReasons = result.rejectionReasons.filter(r => r.code === "NO_SILENCE_MOMENT");
    const conflictNarrationPenalty = result.warnings?.filter(w =>
      w.includes("zero conflict marker phrases"),
    ) || [];

    expect(silenceReasons.length).toBe(0);
    expect(conflictNarrationPenalty.length).toBe(0);
  });
});

// =============================================================================
// D) Idempotency — applying twice doesn't double-inject
// =============================================================================

describe("Idempotency", () => {
  it("ensureSilenceInNarration is idempotent — second call is a no-op", () => {
    const stops = makeStops(6);
    const first = ensureSilenceInNarration(stops);
    expect(first.applied).toBe(true);

    const second = ensureSilenceInNarration(stops);
    expect(second.applied).toBe(false);
    expect(second.reason).toContain("already present");
  });

  it("ensureConflictInNarration is idempotent — second call is a no-op", () => {
    const stops = makeStops(6);
    const first = ensureConflictInNarration(stops);
    expect(first.applied).toBe(true);

    const second = ensureConflictInNarration(stops);
    expect(second.applied).toBe(false);
    expect(second.reason).toContain("already present");
  });

  it("silence count stays at exactly 1 after double application", () => {
    const stops = makeStops(8);
    ensureSilenceInNarration(stops);
    ensureSilenceInNarration(stops);

    const silenceStops = stops.filter(s => s.hasFullSilence);
    expect(silenceStops.length).toBe(1);
  });
});

// =============================================================================
// E) Multi-language support
// =============================================================================

describe("Multi-language support", () => {
  it("silence injection uses Spanish prompts for language=es", () => {
    const stops = makeStops(6);
    const result = ensureSilenceInNarration(stops, "es");
    expect(result.applied).toBe(true);

    const target = stops[result.targetStopIndex!];
    const hasSpanish = APPROVED_SILENCE_PROMPTS.es.some(
      prompt => target.guideScriptPlainText!.includes(prompt),
    );
    expect(hasSpanish).toBe(true);
  });

  it("conflict injection uses Spanish phrases for language=es", () => {
    const stops = makeStops(6);
    const result = ensureConflictInNarration(stops, "es");
    expect(result.applied).toBe(true);

    const target = stops[result.targetStopIndex!];
    const hasSpanish =
      target.guideScriptPlainText!.includes("continúa") ||
      target.guideScriptPlainText!.includes("académicos") ||
      target.guideScriptPlainText!.includes("historiadores");
    expect(hasSpanish).toBe(true);
  });

  it("silence injection falls back to English for unknown languages", () => {
    const stops = makeStops(6);
    const result = ensureSilenceInNarration(stops, "xx");
    expect(result.applied).toBe(true);

    const target = stops[result.targetStopIndex!];
    const hasEnglish = APPROVED_SILENCE_PROMPTS.en.some(
      prompt => target.guideScriptPlainText!.includes(prompt),
    );
    expect(hasEnglish).toBe(true);
  });
});

// =============================================================================
// F) Injected text quality — passes "So What?" test
// =============================================================================

describe("Injected text quality", () => {
  it("silence injection text is human-sounding (from approved list)", () => {
    const stops = makeStops(6);
    ensureSilenceInNarration(stops);
    const silenceStop = stops.find(s => s.hasFullSilence)!;
    const prompt = silenceStop.fullSilencePrompt!;

    expect(APPROVED_SILENCE_PROMPTS.en).toContain(prompt);
  });

  it("conflict injection text contains at least one CONFLICT_MARKER_PHRASE", () => {
    const stops = makeStops(8);
    const result = ensureConflictInNarration(stops);
    const text = result.injectedText!.toLowerCase();

    const hasMarker = CONFLICT_MARKER_PHRASES.some(phrase => text.includes(phrase));
    expect(hasMarker).toBe(true);
  });

  it("conflict injection text is longer than 50 characters (not a stub)", () => {
    const stops = makeStops(6);
    const result = ensureConflictInNarration(stops);
    expect(result.injectedText!.length).toBeGreaterThan(50);
  });

  it("silence injection includes duration of 5-10 seconds", () => {
    const stops = makeStops(6);
    ensureSilenceInNarration(stops);
    const silenceStop = stops.find(s => s.hasFullSilence)!;
    expect(silenceStop.fullSilenceDurationSec).toBeGreaterThanOrEqual(5);
    expect(silenceStop.fullSilenceDurationSec).toBeLessThanOrEqual(10);
  });
});

// =============================================================================
// G) ComplianceResult structure
// =============================================================================

describe("ComplianceResult contract", () => {
  it("applied=true includes non-null targetStopIndex and injectedText", () => {
    const stops = makeStops(6);
    const result = ensureSilenceInNarration(stops);
    if (result.applied) {
      expect(result.targetStopIndex).not.toBeNull();
      expect(result.injectedText).not.toBeNull();
      expect(result.injectedText!.length).toBeGreaterThan(0);
    }
  });

  it("applied=false includes null injectedText", () => {
    const stops = makeStops(6);
    stops[2].guideScriptPlainText += " Let's stop talking for a moment and just look.";
    const result = ensureSilenceInNarration(stops);
    expect(result.applied).toBe(false);
    expect(result.injectedText).toBeNull();
  });

  it("reason is always a non-empty string", () => {
    const stops = makeStops(6);
    const r1 = ensureSilenceInNarration(stops);
    expect(r1.reason.length).toBeGreaterThan(0);

    const r2 = ensureConflictInNarration(stops);
    expect(r2.reason.length).toBeGreaterThan(0);
  });
});

import { describe, it, expect } from "vitest";
import {
  generateTemplateTour,
  detectMuseumType,
  shouldUseTemplateTour,
  TEMPLATE_TOUR_BANNER,
  TEMPLATE_TOUR_QUALITY_GATE_MIN_SCORE,
  type MuseumType,
} from "../src/lib/tour-generation/template-tour";
import type { VisitPlan, NarrativeRole, TourConflict } from "../src/types/tour";

// =============================================================================
// MUSEUM TYPE DETECTION
// =============================================================================

describe("detectMuseumType", () => {
  it("detects art museums", () => {
    expect(detectMuseumType("Metropolitan Museum of Art")).toBe("art");
    expect(detectMuseumType("National Gallery")).toBe("art");
    expect(detectMuseumType("Galleria degli Uffizi")).toBe("art");
    expect(detectMuseumType("Musée d'Art Moderne")).toBe("art");
    expect(detectMuseumType("Pinacoteca di Brera")).toBe("art");
    expect(detectMuseumType("Kunstmuseum Basel")).toBe("art");
  });

  it("detects history museums", () => {
    expect(detectMuseumType("National Museum of American History")).toBe("history");
    expect(detectMuseumType("Imperial War Museum")).toBe("history");
    expect(detectMuseumType("Museum of Civilization")).toBe("history");
    expect(detectMuseumType("National Heritage Museum")).toBe("history");
  });

  it("detects science museums", () => {
    expect(detectMuseumType("California Science Center")).toBe("science");
    expect(detectMuseumType("Exploratorium")).toBe("science");
    expect(detectMuseumType("National Air and Space Museum")).toBe("science");
    expect(detectMuseumType("Deutsches Museum", "science and technology")).toBe("science");
  });

  it("detects natural history museums", () => {
    expect(detectMuseumType("American Museum of Natural History")).toBe("natural-history");
    expect(detectMuseumType("Muséum national d'histoire naturelle")).toBe("natural-history");
    expect(detectMuseumType("Natural History Museum")).toBe("natural-history");
  });

  it("natural history beats plain history when both keywords present", () => {
    expect(detectMuseumType("Natural History Museum")).toBe("natural-history");
  });

  it("falls back to general for unknown museums", () => {
    expect(detectMuseumType("The Amazing Experience Center")).toBe("general");
    expect(detectMuseumType("City Museum")).toBe("general");
  });

  it("uses description for detection when name is ambiguous", () => {
    expect(detectMuseumType("City Museum", "A museum of contemporary art and sculpture")).toBe("art");
    expect(detectMuseumType("The Museum", "science and technology exhibits")).toBe("science");
  });

  it("uses wiki categories for detection", () => {
    expect(
      detectMuseumType("Louvre", undefined, ["Art museums in Paris", "Fine arts museums"]),
    ).toBe("art");
  });
});

// =============================================================================
// shouldUseTemplateTour
// =============================================================================

describe("shouldUseTemplateTour", () => {
  it("returns true when exhibit count < 15", () => {
    expect(shouldUseTemplateTour(0)).toBe(true);
    expect(shouldUseTemplateTour(5)).toBe(true);
    expect(shouldUseTemplateTour(14)).toBe(true);
  });

  it("returns false when exhibit count >= 15", () => {
    expect(shouldUseTemplateTour(15)).toBe(false);
    expect(shouldUseTemplateTour(30)).toBe(false);
    expect(shouldUseTemplateTour(100)).toBe(false);
  });
});

// =============================================================================
// TEMPLATE TOUR GENERATION — Structure
// =============================================================================

describe("generateTemplateTour", () => {
  const baseOpts = {
    museumId: "test-museum",
    museumName: "Test Art Museum",
    city: "Test City",
  };

  it("generates a valid VisitPlan with required fields", () => {
    const plan = generateTemplateTour(baseOpts);

    expect(plan.id).toMatch(/^template-test-museum-/);
    expect(plan.museumId).toBe("test-museum");
    expect(plan.museumName).toBe("Test Art Museum");
    expect(plan.createdAt).toBeTruthy();
    expect(plan.estimatedDurationMin).toBeGreaterThan(0);
    expect(plan.stops.length).toBeGreaterThanOrEqual(6);
    expect(plan.conflicts.length).toBeGreaterThanOrEqual(1);
    expect(plan.isTemplateTour).toBe(true);
    expect(plan.templateTourBanner).toBe(TEMPLATE_TOUR_BANNER);
  });

  it("marks all stops with general-context provenance", () => {
    const plan = generateTemplateTour(baseOpts);

    for (const stop of plan.stops) {
      expect(stop.dataProvenance).toBe("general-context");
      // ProvenanceInfo is { provenance, sources, confidence: number, note? }
      expect(stop.provenanceInfo.provenance).toBe("general-context");
      expect(stop.provenanceInfo.sources).toEqual([]);
      expect(stop.provenanceInfo.confidence).toBeLessThan(0.6);
    }
  });

  it("includes orientation text with disclaimer", () => {
    const plan = generateTemplateTour(baseOpts);

    expect(plan.orientationText).toContain("Test Art Museum");
    expect(plan.orientationText).toContain("general knowledge");
  });

  it("includes reflective conclusion", () => {
    const plan = generateTemplateTour(baseOpts);

    expect(plan.reflectiveConclusionText).toBeTruthy();
    expect(plan.reflectiveConclusionText!.length).toBeGreaterThan(50);
  });

  it("includes afterYouLeaveText with thank-you", () => {
    const plan = generateTemplateTour(baseOpts);

    expect(plan.afterYouLeaveText).toContain("Thank you");
  });

  it("includes degraded info with reduced confidence", () => {
    const plan = generateTemplateTour(baseOpts);

    expect(plan.degraded).toBeTruthy();
    expect(plan.degraded!.isDegraded).toBe(true);
    expect(plan.degraded!.confidence).toBe("reduced");
    expect(plan.degraded!.qualityScore).toBe(TEMPLATE_TOUR_QUALITY_GATE_MIN_SCORE);
    expect(plan.degraded!.waivedIssues.length).toBeGreaterThanOrEqual(1);
    expect(plan.degraded!.waivedIssues[0].code).toBe("TEMPLATE_TOUR");
  });

  it("includes dataFreshness with general-context source", () => {
    const plan = generateTemplateTour(baseOpts);

    expect(plan.dataFreshness).toBeTruthy();
    expect(plan.dataFreshness!.label).toContain("General Tour");
    expect(plan.dataFreshness!.sources).toContain("general-context");
  });
});

// =============================================================================
// TEMPLATE TOUR — Stops quality
// =============================================================================

describe("template tour stops", () => {
  it("every stop has all required fields", () => {
    const plan = generateTemplateTour({
      museumId: "louvre",
      museumName: "Musée du Louvre",
      city: "Paris",
    });

    for (const stop of plan.stops) {
      expect(stop.id).toBeTruthy();
      expect(stop.order).toBeGreaterThanOrEqual(1);
      expect(stop.title).toBeTruthy();
      expect(stop.sectionHint).toBeTruthy();
      expect(stop.durationMin).toBeGreaterThan(0);
      expect(stop.narrativeRole).toBeTruthy();
      expect(stop.narrativeRoleExplanation).toBeTruthy();
      expect(stop.emotionalIntent).toBeTruthy();
      expect(stop.rhythmProfile).toBeTruthy();
      expect(stop.tourAct).toBeGreaterThanOrEqual(1);
      expect(stop.tourAct).toBeLessThanOrEqual(3);

      // Narrative content
      expect(stop.narrative.whyThisStopMatters.length).toBeGreaterThan(20);
      expect(stop.narrative.whatToNotice.length).toBeGreaterThan(20);
      expect(stop.narrative.humanStory.length).toBeGreaterThan(20);
      expect(stop.narrative.emotionalHook.length).toBeGreaterThan(20);
      expect(stop.narrative.spokenNarration.length).toBeGreaterThan(50);
      expect(stop.narrative.emotionalTone).toBeTruthy();
      expect(stop.narrative.emotionalTone.primaryTone).toBeTruthy();
      expect(stop.narrative.emotionalTone.expressionPhrase).toBeTruthy();

      // Required sub-objects
      expect(stop.existentialContext).toBeTruthy();
      expect(stop.temporalModulation).toBeTruthy();
      expect(stop.temporalModulation.spokenCue.length).toBeGreaterThan(10);
      expect(stop.personalization).toBeTruthy();
      expect(stop.personalization.adaptations.length).toBeGreaterThan(0);
      expect(stop.visitorMirroring).toBeTruthy();
      expect(stop.visitorMirroring.spokenCue.length).toBeGreaterThan(5);
      expect(stop.visitorMirroring.framingStyle.length).toBeGreaterThanOrEqual(3);
      expect(stop.spatialNarrative).toBeTruthy();
      expect(stop.spatialNarrative.cues.length).toBeGreaterThan(0);
      expect(stop.spatialNarrative.spokenIntegration.length).toBeGreaterThanOrEqual(20);
      expect(stop.spatialNarrative.narrativePurpose.length).toBeGreaterThanOrEqual(15);
      expect(stop.guideConfidence).toBeTruthy();
      expect(stop.guideConfidence.toneMarker.length).toBeGreaterThanOrEqual(5);
      expect(stop.cognitiveLoadProfile).toBeTruthy();
      expect(stop.memoryAnchor).toBeTruthy();
      expect(stop.memoryAnchor.anchor.length).toBeGreaterThanOrEqual(15);

      // Walking & provenance
      expect(stop.walkingInstruction.length).toBeGreaterThan(10);
      expect(stop.dataProvenance).toBe("general-context");
      expect(stop.provenanceInfo).toBeTruthy();
    }
  });

  it("follows narrative arc: orientation → ... → cooldown", () => {
    const plan = generateTemplateTour({
      museumId: "test",
      museumName: "Test Art Gallery",
      city: "Test",
    });

    const roles = plan.stops.map((s) => s.narrativeRole);
    expect(roles[0]).toBe("orientation");
    expect(roles[roles.length - 1]).toBe("cooldown");
  });

  it("uses all three tour acts", () => {
    const plan = generateTemplateTour({
      museumId: "test",
      museumName: "Test Art Gallery",
      city: "Test",
    });

    const acts = new Set(plan.stops.map((s) => s.tourAct));
    expect(acts.has(1)).toBe(true);
    expect(acts.has(2)).toBe(true);
    expect(acts.has(3)).toBe(true);
  });

  it("includes at least one full silence moment", () => {
    const plan = generateTemplateTour({
      museumId: "test",
      museumName: "Test Art Gallery",
      city: "Test",
    });

    const silenceStops = plan.stops.filter((s) => s.hasFullSilence);
    expect(silenceStops.length).toBeGreaterThanOrEqual(1);
    for (const s of silenceStops) {
      expect(s.fullSilenceDurationSec).toBeGreaterThanOrEqual(5);
      expect(s.fullSilencePrompt).toBeTruthy();
    }
  });

  it("includes at least one conflict", () => {
    const plan = generateTemplateTour({
      museumId: "test",
      museumName: "Test Art Gallery",
      city: "Test",
    });

    expect(plan.conflicts.length).toBeGreaterThanOrEqual(1);
    for (const conflict of plan.conflicts) {
      expect(conflict.type).toBeTruthy();
      expect(conflict.label).toBeTruthy();
      expect(conflict.narration.length).toBeGreaterThan(20);
    }
  });

  it("spoken narration never starts with gallery numbers", () => {
    const plan = generateTemplateTour({
      museumId: "test",
      museumName: "Test Art Gallery",
      city: "Test",
    });

    for (const stop of plan.stops) {
      expect(stop.narrative.spokenNarration).not.toMatch(/^(Welcome to|Gallery \d)/);
    }
  });

  it("spoken narration uses first-person guide voice", () => {
    const plan = generateTemplateTour({
      museumId: "test",
      museumName: "Test Art Gallery",
      city: "Test",
    });

    const allNarration = plan.stops.map((s) => s.narrative.spokenNarration).join(" ");
    const firstPersonPhrases = [
      "Stand with me", "Let me", "I want", "I'll", "I can", "Here's what I",
      "I'm going", "I don't", "I may not", "Let's", "Come with me",
      "me here", "I know",
    ];
    const found = firstPersonPhrases.filter((p) => allNarration.includes(p));
    expect(found.length).toBeGreaterThanOrEqual(3);
  });
});

// =============================================================================
// MUSEUM TYPE-SPECIFIC TEMPLATES
// =============================================================================

describe("type-specific templates", () => {
  it("art museum template has art-specific content", () => {
    const plan = generateTemplateTour({
      museumId: "art-test",
      museumName: "Modern Art Museum",
      city: "New York",
      museumType: "art",
    });

    const allNarration = plan.stops.map((s) => s.narrative.spokenNarration).join(" ");
    expect(allNarration).toMatch(/paint|artist|canvas|sculpture|brushstroke|contemporary/i);
  });

  it("history museum template has history-specific content", () => {
    const plan = generateTemplateTour({
      museumId: "hist-test",
      museumName: "National History Museum",
      city: "London",
      museumType: "history",
    });

    const allNarration = plan.stops.map((s) => s.narrative.spokenNarration).join(" ");
    expect(allNarration).toMatch(/history|artifact|empire|revolution|centuries|ancient/i);
  });

  it("science museum template has science-specific content", () => {
    const plan = generateTemplateTour({
      museumId: "sci-test",
      museumName: "Science Discovery Center",
      city: "San Francisco",
      museumType: "science",
    });

    const allNarration = plan.stops.map((s) => s.narrative.spokenNarration).join(" ");
    expect(allNarration).toMatch(/science|discovery|curiosity|atom|stardust|technology/i);
  });

  it("natural history template has geological/biological content", () => {
    const plan = generateTemplateTour({
      museumId: "nh-test",
      museumName: "Museum of Natural History",
      city: "Chicago",
      museumType: "natural-history",
    });

    const allNarration = plan.stops.map((s) => s.narrative.spokenNarration).join(" ");
    expect(allNarration).toMatch(/rock|mineral|fossil|extinct|billion|evolution|specimen/i);
  });

  it("general template personalizes with museum name", () => {
    const name = "The Amazing Collection";
    const plan = generateTemplateTour({
      museumId: "gen-test",
      museumName: name,
      city: "Portland",
      museumType: "general",
    });

    const allNarration = plan.stops.map((s) => s.narrative.spokenNarration).join(" ");
    expect(allNarration).toContain(name);
  });
});

// =============================================================================
// SECTION NAME OVERRIDE
// =============================================================================

describe("section name override", () => {
  it("replaces sectionHint with provided section names", () => {
    const sectionNames = ["Wing A", "Wing B", "Wing C", "Top Floor", "Basement"];
    const plan = generateTemplateTour({
      museumId: "test",
      museumName: "Test Gallery",
      city: "Test",
      museumType: "art",
      sectionNames,
    });

    for (let i = 0; i < Math.min(sectionNames.length, plan.stops.length); i++) {
      expect(plan.stops[i].sectionHint).toBe(sectionNames[i]);
    }
  });
});

// =============================================================================
// DURATION CONTROL
// =============================================================================

describe("duration control", () => {
  it("shorter duration produces fewer stops", () => {
    const short = generateTemplateTour({
      museumId: "test",
      museumName: "Test Gallery",
      city: "Test",
      duration: 60,
    });
    const long = generateTemplateTour({
      museumId: "test",
      museumName: "Test Gallery",
      city: "Test",
      duration: 120,
    });

    expect(short.stops.length).toBeLessThanOrEqual(long.stops.length);
  });

  it("always produces at least 6 stops", () => {
    const plan = generateTemplateTour({
      museumId: "test",
      museumName: "Test Gallery",
      city: "Test",
      duration: 30,
    });

    expect(plan.stops.length).toBeGreaterThanOrEqual(6);
  });
});

// =============================================================================
// TOUR CLOSING POLICY (AGENTS.md rule #9)
// =============================================================================

describe("tour closing policy", () => {
  it("final stop includes reflection and thank-you", () => {
    const plan = generateTemplateTour({
      museumId: "test",
      museumName: "Test Gallery",
      city: "Test",
    });

    const lastStop = plan.stops[plan.stops.length - 1];
    const narration = lastStop.narrative.spokenNarration;

    expect(narration).toMatch(/what we've really/i);
    expect(narration).toMatch(/thank you/i);
  });

  it("afterYouLeaveText is meaningful", () => {
    const plan = generateTemplateTour({
      museumId: "test",
      museumName: "Test Gallery",
      city: "Test",
    });

    expect(plan.afterYouLeaveText!.length).toBeGreaterThan(50);
    expect(plan.afterYouLeaveText).toContain("Test Gallery");
  });
});

// =============================================================================
// PACING POLICY (AGENTS.md rule #8)
// =============================================================================

describe("tour pacing", () => {
  it("early stops use standard or quick-hit rhythm", () => {
    const plan = generateTemplateTour({
      museumId: "test",
      museumName: "Test Art Gallery",
      city: "Test",
    });

    const earlyStops = plan.stops.slice(0, 2);
    for (const stop of earlyStops) {
      expect(["standard", "quick-hit"]).toContain(stop.rhythmProfile);
    }
  });

  it("at least one stop uses immersive rhythm for deeper exploration", () => {
    const plan = generateTemplateTour({
      museumId: "test",
      museumName: "Test Art Gallery",
      city: "Test",
    });

    const immersiveStops = plan.stops.filter((s) => s.rhythmProfile === "immersive");
    expect(immersiveStops.length).toBeGreaterThanOrEqual(1);
  });
});

// =============================================================================
// EXISTENTIAL CONTEXT COVERAGE
// =============================================================================

describe("existential context", () => {
  it("covers all four existential questions across the tour", () => {
    const plan = generateTemplateTour({
      museumId: "test",
      museumName: "Test Art Gallery",
      city: "Test",
    });

    const allContexts = plan.stops.map((s) => s.existentialContext);
    const hasWhyMade = allContexts.some((c) => c.whyMade && c.whyMade.length > 10);
    const hasWhyHere = allContexts.some((c) => c.whyHere && c.whyHere.length > 10);
    const hasWhyThen = allContexts.some((c) => c.whyThen && c.whyThen.length > 10);
    const hasWhyStillMatters = allContexts.some((c) => c.whyStillMatters && c.whyStillMatters.length > 10);

    expect(hasWhyMade).toBe(true);
    expect(hasWhyHere).toBe(true);
    expect(hasWhyThen).toBe(true);
    expect(hasWhyStillMatters).toBe(true);
  });
});

// =============================================================================
// CONSTANTS
// =============================================================================

describe("constants", () => {
  it("TEMPLATE_TOUR_BANNER contains help request", () => {
    expect(TEMPLATE_TOUR_BANNER).toContain("AI-guided general tour");
    expect(TEMPLATE_TOUR_BANNER).toContain("help us improve");
  });

  it("TEMPLATE_TOUR_QUALITY_GATE_MIN_SCORE is lower than standard", () => {
    expect(TEMPLATE_TOUR_QUALITY_GATE_MIN_SCORE).toBeLessThan(70);
    expect(TEMPLATE_TOUR_QUALITY_GATE_MIN_SCORE).toBeGreaterThan(0);
  });
});

// =============================================================================
// EMOTIONAL VARIETY
// =============================================================================

describe("emotional variety", () => {
  it("uses at least 4 distinct emotional intents", () => {
    const plan = generateTemplateTour({
      museumId: "test",
      museumName: "Test Art Gallery",
      city: "Test",
    });

    const intents = new Set(plan.stops.map((s) => s.emotionalIntent));
    expect(intents.size).toBeGreaterThanOrEqual(4);
  });

  it("no two consecutive stops have the same emotional intent", () => {
    const plan = generateTemplateTour({
      museumId: "test",
      museumName: "Test Art Gallery",
      city: "Test",
    });

    for (let i = 1; i < plan.stops.length; i++) {
      if (plan.stops[i].emotionalIntent === plan.stops[i - 1].emotionalIntent) {
        // Allow this only if they're both reflection (common in art tours)
        // but generally we want variety
        expect(plan.stops[i].emotionalIntent).not.toBe(plan.stops[i - 1].emotionalIntent);
      }
    }
  });
});

// =============================================================================
// NARRATIVE ROLE DIVERSITY
// =============================================================================

describe("narrative role diversity", () => {
  it("uses at least 4 distinct narrative roles", () => {
    const plan = generateTemplateTour({
      museumId: "test",
      museumName: "Test Art Gallery",
      city: "Test",
    });

    const roles = new Set(plan.stops.map((s) => s.narrativeRole));
    expect(roles.size).toBeGreaterThanOrEqual(4);
  });
});

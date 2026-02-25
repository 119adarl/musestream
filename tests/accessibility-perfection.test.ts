/**
 * =============================================================================
 * ACCESSIBILITY PERFECTION TEST SUITE
 * =============================================================================
 *
 * Tests for:
 *   1. Audio descriptions cover all required elements
 *   2. Caption sync and customization
 *   3. Simple language mode stays below grade 6 reading level
 *   4. Mobility routing avoids stairs when wheelchair mode is enabled
 *   5. All WCAG AAA criteria pass automated checks
 *   6. Social stories, visual cues, transcripts, sign language info
 */

import { describe, it, expect } from "vitest";

// ── Audio Descriptions ──
import {
  generateAudioDescription,
  generateGalleryDescription,
  generateTransitionDescription,
  buildPlaybackSequence,
  buildVisionPrompt,
  buildCatalogFallbackDescription,
  validateDescription,
  type VisionDescriptionRequest,
} from "@/lib/accessibility/audio-descriptions";

// ── Cognitive Mode ──
import {
  simplifyText,
  estimateReadingLevel,
  getSettingsForMode as getCognitiveSettings,
  getCalmEnvironmentConfig,
  generateProgressMessage,
  generateExitMessage,
  generateSocialStory,
  SIMPLE_SETTINGS,
  CALM_SETTINGS,
} from "@/lib/accessibility/cognitive-mode";

// ── Mobility Routing ──
import {
  getSettingsForMode as getMobilitySettings,
  planAccessibleRoute,
  generateMobilityGuidance,
  type StopCandidate,
  type MuseumAccessibilityInfo,
} from "@/lib/accessibility/mobility-routing";

// ── Hearing Accessibility ──
import {
  getVisualCue,
  getAllVisualCues,
  createSilenceTimer,
  updateSilenceTimer,
  getCaptionStyles,
  clampFontSize,
  clampSyncOffset,
  buildTourTranscript,
  transcriptToText,
  getSignLanguageInfo,
  formatSignLanguageMessage,
  DEFAULT_CAPTION_CUSTOMIZATION,
  type CaptionCustomization,
} from "@/lib/accessibility/hearing-accessibility";

// ── WCAG Compliance ──
import {
  parseHexColor,
  relativeLuminance,
  contrastRatio,
  meetsContrastAAA,
  meetsContrastAA,
  checkAriaLabels,
  checkAltText,
  checkFocusOrder,
  checkTargetSize,
  checkTimedInteractions,
  checkKeyboardNavigation,
  runComplianceChecks,
  type ElementMetadata,
} from "@/lib/accessibility/wcag-compliance";

// ── Eyes-Free Engine ──
import {
  buildVoiceOverFlow,
  createAnnouncement,
  deduplicateQueue,
  getTourControlLabel,
  buildArtworkAudioDescription,
} from "@/lib/accessibility/eyes-free-engine";

// =============================================================================
// HELPERS
// =============================================================================

function makeStop(overrides: Record<string, any> = {}): any {
  return {
    title: "Starry Night",
    sectionHint: "Gallery 3",
    walkingDirection: "Turn left and proceed 20 steps",
    contextSpoken: "This painting shows a swirling night sky with bold blue and yellow colors.",
    shortSpokenText: "A famous painting by Van Gogh.",
    lookAtSpoken: "Notice the thick impasto brushwork creating textured surfaces.",
    arrivalSpoken: "You have arrived at the painting.",
    spokenNarration: "Van Gogh painted this during his time in the asylum. The dark blue sky swirls with bright yellow stars.",
    narrative: {
      whatToNotice: "The swirling patterns in the sky and the bold use of yellow and blue.",
      sensoryCue: "Imagine standing under that night sky.",
      emotionalHook: "Van Gogh painted this while struggling with mental illness.",
      hiddenDetailMoment: "A small village sleeps peacefully below the turbulent sky.",
    },
    ...overrides,
  };
}

function makeMuseumInfo(): MuseumAccessibilityInfo {
  return {
    museumId: "met",
    museumName: "The Met",
    hasElevator: true,
    hasRamps: true,
    wheelchairAvailable: true,
    accessibleRestrooms: true,
    floors: [
      { floor: 1, name: "Ground Floor", accessibleByElevator: true, accessibleByRamp: true, stairsOnly: false, stopCount: 4 },
      { floor: 2, name: "Upper Floor", accessibleByElevator: true, accessibleByRamp: false, stairsOnly: false, stopCount: 4 },
    ],
    elevatorLocations: ["near the main entrance"],
    rampLocations: ["south wing entrance"],
    seatingAreas: [
      { floor: 1, location: "near the atrium", nearStopIndices: [2, 3] },
      { floor: 2, location: "by the window gallery", nearStopIndices: [5, 6] },
    ],
  };
}

function makeCandidates(): StopCandidate[] {
  return [
    { index: 0, title: "Starry Night", floor: 1, wheelchairAccessible: true, nearbySeating: false, walkingTimeFromPrevMin: 2 },
    { index: 1, title: "Water Lilies", floor: 1, wheelchairAccessible: true, nearbySeating: true, walkingTimeFromPrevMin: 3 },
    { index: 2, title: "The Thinker", floor: 1, wheelchairAccessible: true, nearbySeating: true, walkingTimeFromPrevMin: 2 },
    { index: 3, title: "Mona Lisa", floor: 2, wheelchairAccessible: true, nearbySeating: false, walkingTimeFromPrevMin: 4 },
    { index: 4, title: "Girl with Pearl Earring", floor: 2, wheelchairAccessible: true, nearbySeating: true, walkingTimeFromPrevMin: 2 },
    { index: 5, title: "The Scream", floor: 2, wheelchairAccessible: false, nearbySeating: false, walkingTimeFromPrevMin: 3 },
    { index: 6, title: "Guernica", floor: 1, wheelchairAccessible: true, nearbySeating: false, walkingTimeFromPrevMin: 5 },
    { index: 7, title: "The Kiss", floor: 1, wheelchairAccessible: true, nearbySeating: true, walkingTimeFromPrevMin: 2 },
  ];
}

// =============================================================================
// 1. AUDIO DESCRIPTIONS
// =============================================================================

describe("Audio Descriptions", () => {
  it("generates brief, standard, and detailed descriptions", () => {
    const stop = makeStop();
    const brief = generateAudioDescription(stop, "brief");
    const standard = generateAudioDescription(stop, "standard");
    const detailed = generateAudioDescription(stop, "detailed");

    expect(brief).toBeTruthy();
    expect(standard.length).toBeGreaterThan(brief.length);
    expect(detailed.length).toBeGreaterThan(standard.length);
  });

  it("detailed description includes spatial context", () => {
    const stop = makeStop();
    const detailed = generateAudioDescription(stop, "detailed");

    expect(detailed).toContain("Gallery 3");
  });

  it("extracts visual elements from narration text", () => {
    const stop = makeStop();
    const standard = generateAudioDescription(stop, "standard");

    expect(standard).toContain("Starry Night");
  });

  it("generates gallery descriptions with stop count", () => {
    const desc = generateGalleryDescription("Impressionist Wing", 5);
    expect(desc).toContain("Impressionist Wing");
    expect(desc).toContain("5");
  });

  it("generates transition descriptions between stops", () => {
    const from = makeStop({ title: "Stop A" });
    const to = makeStop({ title: "Stop B" });
    const desc = generateTransitionDescription(from, to, "Turn right", "en");
    expect(desc).toContain("Stop B");
    expect(desc).toContain("Turn right");
  });

  describe("Playback modes", () => {
    const description = "A large portrait showing a woman with a mysterious smile. She sits against a misty landscape.";
    const narration = "This is the most famous painting in the world. Leonardo spent years perfecting it.";

    it("narration_only mode skips description entirely", () => {
      const seq = buildPlaybackSequence(description, narration, "narration_only");
      expect(seq.segments).toHaveLength(1);
      expect(seq.segments[0].type).toBe("narration");
    });

    it("description_first mode plays description then narration", () => {
      const seq = buildPlaybackSequence(description, narration, "description_first");
      expect(seq.segments.length).toBe(3);
      expect(seq.segments[0].type).toBe("description");
      expect(seq.segments[1].type).toBe("transition");
      expect(seq.segments[2].type).toBe("narration");
    });

    it("interleaved mode alternates description and narration", () => {
      const seq = buildPlaybackSequence(description, narration, "interleaved");
      const types = seq.segments.map((s) => s.type);
      expect(types).toContain("description");
      expect(types).toContain("narration");
      expect(seq.segments.length).toBeGreaterThan(2);
    });

    it("calculates total estimated duration", () => {
      const seq = buildPlaybackSequence(description, narration, "description_first");
      expect(seq.totalEstimatedSec).toBeGreaterThan(0);
    });
  });

  describe("Vision-LLM integration", () => {
    it("builds a structured vision prompt", () => {
      const prompt = buildVisionPrompt({
        imageUrl: "https://example.com/mona-lisa.jpg",
        artworkTitle: "Mona Lisa",
        artist: "Leonardo da Vinci",
        medium: "Oil on poplar panel",
        year: "1503-1519",
      });

      expect(prompt).toContain("audio description specialist");
      expect(prompt).toContain("Mona Lisa");
      expect(prompt).toContain("Leonardo da Vinci");
      expect(prompt).toContain("spatial language");
    });

    it("builds catalog fallback when no image available", () => {
      const result = buildCatalogFallbackDescription({
        imageUrl: "",
        artworkTitle: "Water Lilies",
        artist: "Claude Monet",
        medium: "Oil on canvas",
        museumCatalogDescription: "A large landscape painting depicting a tranquil pond with water lilies.",
      });

      expect(result.source).toBe("catalog");
      expect(result.physicalDescription).toContain("Water Lilies");
      expect(result.composition).toContain("landscape");
      expect(result.fullDescription.length).toBeGreaterThan(50);
    });

    it("validates description covers required elements", () => {
      const desc = buildCatalogFallbackDescription({
        imageUrl: "",
        artworkTitle: "Portrait of a Young Woman",
        medium: "Oil on canvas",
        museumCatalogDescription:
          "A large portrait depicting a young woman seated in a lush garden landscape. " +
          "The figure is rendered with meticulous detail, showing delicate brushwork in the face " +
          "and hands. Rich warm colors dominate the composition, with deep greens and golden " +
          "tones creating a sense of warmth and intimacy. The background features a panoramic " +
          "view of rolling hills and a distant sky at sunset.",
      });

      const validation = validateDescription(desc);
      expect(validation.valid).toBe(true);
      expect(validation.missing).toHaveLength(0);
      expect(validation.score).toBe(100);
    });

    it("reports missing elements in incomplete descriptions", () => {
      const validation = validateDescription({
        source: "generated",
        physicalDescription: "",
        composition: "",
        keyElements: [],
        condition: "",
        mood: "",
        fullDescription: "",
        estimatedDurationSec: 5,
      });

      expect(validation.valid).toBe(false);
      expect(validation.missing.length).toBeGreaterThan(0);
      expect(validation.score).toBeLessThan(50);
    });
  });

  describe("Eyes-free audio descriptions", () => {
    it("builds artwork audio description with all components", () => {
      const stop = makeStop();
      const desc = buildArtworkAudioDescription(stop, 0, "en");

      expect(desc.title).toBe("Starry Night");
      expect(desc.spatialOrientation).toContain("Gallery 3");
      expect(desc.visualDescription).toContain("Starry Night");
      expect(desc.fullSpokenText.length).toBeGreaterThan(50);
      expect(desc.estimatedDurationSec).toBeGreaterThan(0);
    });

    it("includes detail callouts for colors and textures", () => {
      const stop = makeStop();
      const desc = buildArtworkAudioDescription(stop, 0, "en");

      const hasColorCallout = desc.detailCallouts.some((c) => c.aspect === "color");
      const hasTextureCallout = desc.detailCallouts.some((c) => c.aspect === "texture");
      expect(hasColorCallout || hasTextureCallout).toBe(true);
    });
  });
});

// =============================================================================
// 2. COGNITIVE ACCESSIBILITY
// =============================================================================

describe("Cognitive Accessibility", () => {
  describe("Simple language mode", () => {
    it("replaces art jargon with plain language", () => {
      const result = simplifyText(
        "The artist used chiaroscuro and impasto techniques to create a sfumato effect.",
      );

      expect(result.simplified).not.toContain("chiaroscuro");
      expect(result.simplified).not.toContain("impasto");
      expect(result.simplified).not.toContain("sfumato");
      expect(result.simplified).toContain("contrast of light and dark");
      expect(result.simplified).toContain("thick layers of paint");
      expect(result.jargonReplaced).toContain("chiaroscuro");
      expect(result.jargonReplaced).toContain("impasto");
    });

    it("keeps reading level below grade 6 for simplified text", () => {
      const simple = simplifyText(
        "This is a painting. It shows a garden. The colors are bright.",
      );
      expect(simple.readingLevel).toBeLessThanOrEqual(6);
    });

    it("breaks long sentences into shorter ones", () => {
      const result = simplifyText(
        "The Renaissance was a period of great cultural and artistic change in Europe, and it began in Italy during the fourteenth century before spreading to the rest of the continent.",
      );

      expect(result.longestSentence).toBeLessThanOrEqual(25);
    });

    it("estimates reading level correctly for complex text", () => {
      const level = estimateReadingLevel(
        "The juxtaposition of the chiaroscuro technique with the sfumato effect creates a phenomenally complex visual experience that transcends conventional artistic paradigms.",
      );
      expect(level).toBeGreaterThan(10);
    });

    it("estimates reading level correctly for simple text", () => {
      const level = estimateReadingLevel(
        "This is a pretty painting. It shows a blue sky. There is a house.",
      );
      expect(level).toBeLessThanOrEqual(6);
    });
  });

  describe("Cognitive settings", () => {
    it("simple mode limits stops to 6", () => {
      expect(SIMPLE_SETTINGS.maxStopsPerTour).toBe(6);
      expect(SIMPLE_SETTINGS.maxWordsPerSentence).toBe(15);
    });

    it("calm mode reduces animations", () => {
      expect(CALM_SETTINGS.reducedAnimations).toBe(true);
      expect(CALM_SETTINGS.showExitButton).toBe(true);
    });

    it("returns correct settings for each mode", () => {
      const simple = getCognitiveSettings("simple");
      expect(simple.mode).toBe("simple");
      expect(simple.repeatKeyConcepts).toBe(true);

      const calm = getCognitiveSettings("calm");
      expect(calm.mode).toBe("calm");

      const standard = getCognitiveSettings("standard");
      expect(standard.mode).toBe("standard");
      expect(standard.reducedAnimations).toBe(false);
    });
  });

  describe("Calm environment", () => {
    it("provides predictable layout config", () => {
      const config = getCalmEnvironmentConfig();
      expect(config.fixedLayout).toBe(true);
      expect(config.exitButtonAlwaysVisible).toBe(true);
      expect(config.showDecorations).toBe(false);
    });

    it("generates clear progress messages", () => {
      const msg = generateProgressMessage(3, 6, "en");
      expect(msg).toBe("3 of 6 stops complete");
    });

    it("generates exit message", () => {
      const msg = generateExitMessage("en");
      expect(msg).toContain("leave");
      expect(msg).toContain("saved");
    });
  });

  describe("Social stories", () => {
    it("generates a complete social story for museum visit", () => {
      const story = generateSocialStory("The Met", 45, 8, "en");

      expect(story.title).toContain("The Met");
      expect(story.sections.length).toBeGreaterThanOrEqual(4);

      const allText = story.sections.map((s) => s.text).join(" ");
      expect(allText).toContain("quiet");
      expect(allText).toContain("headphones");
      expect(allText).toContain("break");
      expect(allText).toContain("exit");
    });

    it("generates social story in Spanish", () => {
      const story = generateSocialStory("Museo del Prado", 30, 6, "es");
      expect(story.title).toContain("Museo del Prado");
      const allText = story.sections.map((s) => s.text).join(" ");
      expect(allText).toContain("tranquilo");
    });

    it("social story addresses feelings and sensory concerns", () => {
      const story = generateSocialStory("MoMA", 40, 7, "en");
      const feelingsSection = story.sections.find((s) => s.heading.toLowerCase().includes("feel"));
      expect(feelingsSection).toBeDefined();
      expect(feelingsSection!.text).toContain("quiet mode");
    });

    it("includes visual cues for each section", () => {
      const story = generateSocialStory("The Met", 45, 8, "en");
      for (const section of story.sections) {
        expect(section.visualCue).toBeTruthy();
      }
    });
  });
});

// =============================================================================
// 3. MOBILITY-AWARE ROUTING
// =============================================================================

describe("Mobility-Aware Routing", () => {
  describe("Settings per mode", () => {
    it("wheelchair mode avoids stairs and prefers elevators", () => {
      const settings = getMobilitySettings("wheelchair");
      expect(settings.avoidStairs).toBe(true);
      expect(settings.preferElevators).toBe(true);
      expect(settings.walkingPaceMultiplier).toBeGreaterThan(1);
    });

    it("seated mode has frequent rest stops", () => {
      const settings = getMobilitySettings("seated");
      expect(settings.restStopInterval).toBe(3);
      expect(settings.maxStops).toBeLessThanOrEqual(6);
    });

    it("limited mode restricts to single floor", () => {
      const settings = getMobilitySettings("limited");
      expect(settings.singleFloorOnly).toBe(true);
    });

    it("standard mode has no restrictions", () => {
      const settings = getMobilitySettings("standard");
      expect(settings.avoidStairs).toBe(false);
      expect(settings.singleFloorOnly).toBe(false);
    });
  });

  describe("Route planning", () => {
    it("wheelchair route avoids stairs", () => {
      const candidates = makeCandidates();
      const settings = getMobilitySettings("wheelchair");
      const info = makeMuseumInfo();

      const route = planAccessibleRoute(candidates, settings, info);

      for (const stop of route.stops) {
        expect(stop.wheelchairAccessible).toBe(true);
      }

      const hasScream = route.stops.some((s) => s.title === "The Scream");
      expect(hasScream).toBe(false);
    });

    it("includes elevator transition notes between floors", () => {
      const candidates = makeCandidates();
      const settings = getMobilitySettings("wheelchair");
      const info = makeMuseumInfo();

      const route = planAccessibleRoute(candidates, settings, info);

      const hasElevatorNote = route.stops.some(
        (s) => s.transitionNote !== null && s.transitionNote.includes("elevator"),
      );

      if (route.floorsUsed.length > 1) {
        expect(hasElevatorNote).toBe(true);
        expect(route.elevatorTransitions).toBeGreaterThan(0);
      }
    });

    it("includes rest stops for seated mode", () => {
      const candidates = makeCandidates();
      const settings = getMobilitySettings("seated");
      const info = makeMuseumInfo();

      const route = planAccessibleRoute(candidates, settings, info);

      expect(route.restStopCount).toBeGreaterThan(0);
      const restStops = route.stops.filter((s) => s.isRestStop);
      expect(restStops.length).toBeGreaterThan(0);
      expect(restStops[0].restMessage).toBeTruthy();
    });

    it("limits to single floor for limited mode", () => {
      const candidates = makeCandidates();
      const settings = getMobilitySettings("limited");
      const info = makeMuseumInfo();

      const route = planAccessibleRoute(candidates, settings, info);
      expect(route.floorsUsed).toHaveLength(1);
    });

    it("adjusts walking times by pace multiplier", () => {
      const candidates = makeCandidates().slice(0, 2);
      const settings = getMobilitySettings("wheelchair");
      const info = makeMuseumInfo();

      const route = planAccessibleRoute(candidates, settings, info);
      expect(route.stops[1].walkingTimeMin).toBeGreaterThan(
        candidates[1].walkingTimeFromPrevMin,
      );
    });

    it("includes accessibility notes in route", () => {
      const candidates = makeCandidates();
      const settings = getMobilitySettings("wheelchair");
      const info = makeMuseumInfo();

      const route = planAccessibleRoute(candidates, settings, info);
      expect(route.accessibilityNotes.length).toBeGreaterThan(0);
      expect(route.accessibilityNotes.some((n) => n.includes("stairs"))).toBe(true);
    });

    it("generates mobility guidance for stops", () => {
      const candidates = makeCandidates();
      const settings = getMobilitySettings("seated");
      const info = makeMuseumInfo();

      const route = planAccessibleRoute(candidates, settings, info);
      const restStop = route.stops.find((s) => s.isRestStop);

      if (restStop) {
        const guidance = generateMobilityGuidance(restStop);
        expect(guidance).toContain("bench");
      }
    });
  });
});

// =============================================================================
// 4. HEARING ACCESSIBILITY
// =============================================================================

describe("Hearing Accessibility", () => {
  describe("Visual cues", () => {
    it("provides visual cues for all audio events", () => {
      const cues = getAllVisualCues("en");
      expect(cues.length).toBeGreaterThanOrEqual(7);

      const types = cues.map((c) => c.type);
      expect(types).toContain("narration_start");
      expect(types).toContain("narration_end");
      expect(types).toContain("stop_transition");
      expect(types).toContain("silence_moment");
    });

    it("each visual cue has aria announcement", () => {
      const cues = getAllVisualCues("en");
      for (const cue of cues) {
        expect(cue.ariaAnnouncement).toBeTruthy();
        expect(cue.animation).toBeTruthy();
        expect(cue.durationMs).toBeGreaterThan(0);
      }
    });

    it("generates cues in multiple languages", () => {
      const enCue = getVisualCue("narration_start", "en");
      const esCue = getVisualCue("narration_start", "es");
      const heCue = getVisualCue("narration_start", "he");

      expect(enCue.ariaAnnouncement).toContain("speaking");
      expect(esCue.ariaAnnouncement).toContain("hablando");
      expect(heCue.ariaAnnouncement).toContain("מדבר");
    });
  });

  describe("Silence visual timer", () => {
    it("creates a timer with correct initial state", () => {
      const timer = createSilenceTimer(10, "en");
      expect(timer.totalSec).toBe(10);
      expect(timer.elapsedSec).toBe(0);
      expect(timer.visualPercentage).toBe(0);
    });

    it("updates timer correctly", () => {
      let timer = createSilenceTimer(10, "en");
      timer = updateSilenceTimer(timer, 5, "en");

      expect(timer.elapsedSec).toBe(5);
      expect(timer.visualPercentage).toBe(50);
      expect(timer.label).toContain("5");
    });

    it("shows complete message at end", () => {
      let timer = createSilenceTimer(10, "en");
      timer = updateSilenceTimer(timer, 10, "en");

      expect(timer.visualPercentage).toBe(100);
      expect(timer.label).toContain("complete");
    });
  });

  describe("Caption customization", () => {
    it("generates caption styles from preferences", () => {
      const styles = getCaptionStyles(DEFAULT_CAPTION_CUSTOMIZATION);

      expect(styles.fontFamily).toContain("sans-serif");
      expect(styles.fontSize).toBe("18px");
      expect(styles.color).toBe("#FFFFFF");
    });

    it("applies high contrast mode (yellow on black)", () => {
      const prefs: CaptionCustomization = {
        ...DEFAULT_CAPTION_CUSTOMIZATION,
        highContrast: true,
      };
      const styles = getCaptionStyles(prefs);

      expect(styles.color).toBe("#FFFF00");
      expect(styles.backgroundColor).toBe("rgba(0,0,0,1)");
    });

    it("applies dyslexia-friendly font", () => {
      const prefs: CaptionCustomization = {
        ...DEFAULT_CAPTION_CUSTOMIZATION,
        fontFamily: "dyslexia",
      };
      const styles = getCaptionStyles(prefs);

      expect(styles.fontFamily).toContain("OpenDyslexic");
    });

    it("clamps font size to valid range (14-28px)", () => {
      expect(clampFontSize(10)).toBe(14);
      expect(clampFontSize(50)).toBe(28);
      expect(clampFontSize(20)).toBe(20);
    });

    it("clamps sync offset to ±2 seconds", () => {
      expect(clampSyncOffset(-5000)).toBe(-2000);
      expect(clampSyncOffset(5000)).toBe(2000);
      expect(clampSyncOffset(500)).toBe(500);
    });
  });

  describe("Transcript generation", () => {
    it("builds tour transcript with entries", () => {
      const entries = [
        { stopIndex: 0, stopTitle: "Starry Night", type: "narration" as const, text: "Van Gogh painted this...", timestamp: "2026-02-21T10:00:00Z" },
        { stopIndex: 0, stopTitle: "Starry Night", type: "description" as const, text: "A large painting showing...", timestamp: "2026-02-21T10:01:00Z" },
        { stopIndex: 1, stopTitle: "Water Lilies", type: "narration" as const, text: "Monet captured light...", timestamp: "2026-02-21T10:05:00Z" },
      ];

      const transcript = buildTourTranscript("The Met", entries);
      expect(transcript.totalStops).toBe(2);
      expect(transcript.entries).toHaveLength(3);
    });

    it("converts transcript to readable text", () => {
      const entries = [
        { stopIndex: 0, stopTitle: "Starry Night", type: "narration" as const, text: "Van Gogh painted this.", timestamp: "2026-02-21T10:00:00Z" },
        { stopIndex: 0, stopTitle: "Starry Night", type: "question" as const, text: "When was it painted?", timestamp: "2026-02-21T10:01:00Z" },
        { stopIndex: 0, stopTitle: "Starry Night", type: "answer" as const, text: "1889.", timestamp: "2026-02-21T10:01:05Z" },
      ];

      const transcript = buildTourTranscript("The Met", entries);
      const text = transcriptToText(transcript);

      expect(text).toContain("The Met");
      expect(text).toContain("Starry Night");
      expect(text).toContain("Q: When was it painted?");
      expect(text).toContain("A: 1889.");
    });
  });

  describe("Sign language info", () => {
    it("returns info for known museums", () => {
      const info = getSignLanguageInfo("met");
      expect(info.available).toBe(true);
      expect(info.languages).toContain("ASL");
      expect(info.schedule).toBeTruthy();
    });

    it("returns unavailable for unknown museums", () => {
      const info = getSignLanguageInfo("unknown-museum");
      expect(info.available).toBe(false);
    });

    it("formats sign language message", () => {
      const info = getSignLanguageInfo("met");
      const msg = formatSignLanguageMessage(info, "en");
      expect(msg).toBeTruthy();
      expect(msg!).toContain("ASL");
      expect(msg!).toContain("Schedule");
    });

    it("returns null for museums without sign language tours", () => {
      const info = getSignLanguageInfo("unknown");
      const msg = formatSignLanguageMessage(info);
      expect(msg).toBeNull();
    });
  });
});

// =============================================================================
// 5. WCAG AAA COMPLIANCE
// =============================================================================

describe("WCAG AAA Compliance", () => {
  describe("Color contrast", () => {
    it("calculates contrast ratio correctly", () => {
      const ratio = contrastRatio("#000000", "#FFFFFF");
      expect(ratio).toBeCloseTo(21, 0);
    });

    it("black on white meets AAA", () => {
      expect(meetsContrastAAA("#000000", "#FFFFFF")).toBe(true);
    });

    it("detects insufficient contrast", () => {
      expect(meetsContrastAAA("#777777", "#FFFFFF")).toBe(false);
    });

    it("validates museum palette colors against white background", () => {
      expect(meetsContrastAA("#2A5E4A", "#FFFFFF")).toBe(true);
    });

    it("high-contrast caption mode passes AAA", () => {
      expect(meetsContrastAAA("#FFFF00", "#000000")).toBe(true);
    });

    it("parses hex colors correctly", () => {
      const rgb = parseHexColor("#FF8800");
      expect(rgb.r).toBe(255);
      expect(rgb.g).toBe(136);
      expect(rgb.b).toBe(0);
    });

    it("parses shorthand hex correctly", () => {
      const rgb = parseHexColor("#F80");
      expect(rgb.r).toBe(255);
      expect(rgb.g).toBe(136);
      expect(rgb.b).toBe(0);
    });
  });

  describe("Aria labels check", () => {
    it("passes when all interactive elements have labels", () => {
      const elements: ElementMetadata[] = [
        { selector: "#play-btn", tagName: "button", ariaLabel: "Play narration", isInteractive: true, focusable: true },
        { selector: "#next-btn", tagName: "button", ariaLabel: "Next stop", isInteractive: true, focusable: true },
        { selector: "#bg-image", tagName: "img", alt: "Background", isInteractive: false, isDecorative: true },
      ];

      const check = checkAriaLabels(elements);
      expect(check.result).toBe("pass");
    });

    it("fails when interactive elements lack labels", () => {
      const elements: ElementMetadata[] = [
        { selector: "#play-btn", tagName: "button", isInteractive: true, focusable: true },
        { selector: "#next-btn", tagName: "button", ariaLabel: "Next stop", isInteractive: true, focusable: true },
      ];

      const check = checkAriaLabels(elements);
      expect(check.result).toBe("fail");
      expect(check.affectedElements).toContain("#play-btn");
    });
  });

  describe("Alt text check", () => {
    it("passes when all images have alt text or are decorative", () => {
      const elements: ElementMetadata[] = [
        { selector: "#art-img", tagName: "img", alt: "Starry Night painting", isInteractive: false },
        { selector: "#bg-img", tagName: "img", isDecorative: true, isInteractive: false },
      ];

      const check = checkAltText(elements);
      expect(check.result).toBe("pass");
    });

    it("fails when images missing alt text", () => {
      const elements: ElementMetadata[] = [
        { selector: "#art-img", tagName: "img", isInteractive: false },
      ];

      const check = checkAltText(elements);
      expect(check.result).toBe("fail");
    });
  });

  describe("Focus order check", () => {
    it("passes when no positive tabindex values", () => {
      const elements: ElementMetadata[] = [
        { selector: "#btn1", tagName: "button", tabIndex: 0, isInteractive: true, focusable: true },
        { selector: "#btn2", tagName: "button", tabIndex: 0, isInteractive: true, focusable: true },
      ];

      const check = checkFocusOrder(elements);
      expect(check.result).toBe("pass");
    });

    it("warns on positive tabindex values", () => {
      const elements: ElementMetadata[] = [
        { selector: "#btn1", tagName: "button", tabIndex: 2, isInteractive: true, focusable: true },
      ];

      const check = checkFocusOrder(elements);
      expect(check.result).toBe("warning");
    });
  });

  describe("Target size check", () => {
    it("passes when all targets meet 44px minimum", () => {
      const elements: ElementMetadata[] = [
        { selector: "#btn1", tagName: "button", minTargetSize: 48, isInteractive: true, focusable: true },
      ];

      const check = checkTargetSize(elements);
      expect(check.result).toBe("pass");
    });

    it("fails when targets are too small", () => {
      const elements: ElementMetadata[] = [
        { selector: "#small-btn", tagName: "button", minTargetSize: 24, isInteractive: true, focusable: true },
      ];

      const check = checkTargetSize(elements);
      expect(check.result).toBe("fail");
    });
  });

  describe("Timed interactions check", () => {
    it("passes when all timed interactions have options", () => {
      const timed = [
        { id: "quiz-timer", hasExtendOption: true, hasDisableOption: false },
        { id: "silence-moment", hasExtendOption: false, hasDisableOption: true },
      ];

      const check = checkTimedInteractions(timed);
      expect(check.result).toBe("pass");
    });

    it("fails when timed interactions lack options", () => {
      const timed = [
        { id: "quiz-timer", hasExtendOption: false, hasDisableOption: false },
      ];

      const check = checkTimedInteractions(timed);
      expect(check.result).toBe("fail");
    });
  });

  describe("Keyboard navigation check", () => {
    it("passes when all interactive elements are keyboard-reachable", () => {
      const elements: ElementMetadata[] = [
        { selector: "#btn1", tagName: "button", isInteractive: true, focusable: true },
        { selector: "#link1", tagName: "a", isInteractive: true, tabIndex: 0, focusable: false },
      ];

      const check = checkKeyboardNavigation(elements);
      expect(check.result).toBe("pass");
    });

    it("fails when interactive elements not keyboard-reachable", () => {
      const elements: ElementMetadata[] = [
        { selector: "#div-btn", tagName: "div", isInteractive: true, focusable: false },
      ];

      const check = checkKeyboardNavigation(elements);
      expect(check.result).toBe("fail");
    });
  });

  describe("Full compliance report", () => {
    it("generates comprehensive report", () => {
      const elements: ElementMetadata[] = [
        { selector: "#play-btn", tagName: "button", ariaLabel: "Play", isInteractive: true, focusable: true, minTargetSize: 48 },
        { selector: "#art-img", tagName: "img", alt: "Painting", isInteractive: false },
      ];

      const colorPairs = [
        { fg: "#000000", bg: "#FFFFFF", selector: ".main-text" },
        { fg: "#FFFF00", bg: "#000000", selector: ".caption-text" },
      ];

      const timed = [
        { id: "silence", hasExtendOption: true, hasDisableOption: true },
      ];

      const report = runComplianceChecks(elements, colorPairs, timed);

      expect(report.totalChecks).toBeGreaterThanOrEqual(7);
      expect(report.conformant).toBe(true);
      expect(report.overallScore).toBe(100);
    });

    it("reports failures correctly", () => {
      const elements: ElementMetadata[] = [
        { selector: "#no-label", tagName: "button", isInteractive: true, focusable: true },
        { selector: "#no-alt", tagName: "img", isInteractive: false },
      ];

      const colorPairs = [
        { fg: "#999999", bg: "#FFFFFF", selector: ".low-contrast" },
      ];

      const report = runComplianceChecks(elements, colorPairs, []);

      expect(report.conformant).toBe(false);
      expect(report.failed).toBeGreaterThan(0);
      expect(report.overallScore).toBeLessThan(100);
    });
  });
});

// =============================================================================
// 6. VOICEOVER FLOW & ANNOUNCEMENTS
// =============================================================================

describe("VoiceOver Flow & Announcements", () => {
  it("builds complete voice-over flow for a tour", () => {
    const stops = [makeStop({ title: "Stop A" }), makeStop({ title: "Stop B" })];
    const flow = buildVoiceOverFlow(stops, "The Met", "en");

    expect(flow.length).toBeGreaterThan(5);

    const ids = flow.map((s) => s.id);
    expect(ids).toContain("museum_confirm");
    expect(ids).toContain("tour_ready");
    expect(ids).toContain("stop_arrived");
    expect(ids).toContain("tour_complete");
  });

  it("deduplicates announcement queue by category", () => {
    const queue = [
      createAnnouncement("Stop 1", "assertive", "stop"),
      createAnnouncement("Stop 2", "assertive", "stop"),
      createAnnouncement("Playing", "polite", "playback"),
    ];

    const deduped = deduplicateQueue(queue);
    expect(deduped).toHaveLength(2);
  });

  it("provides formatted control labels", () => {
    const label = getTourControlLabel("play-pause", "en", { stopTitle: "Starry Night" });
    expect(label).toContain("Starry Night");
  });
});

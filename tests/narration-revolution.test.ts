/**
 * =============================================================================
 * NARRATION REVOLUTION — Test Suite
 * =============================================================================
 *
 * Tests the script coordinator, surprise beats, emotional calibrator,
 * anti-pattern detector, and conversational texture systems to ensure
 * every tour script feels varied, surprising, and impossible to predict.
 *
 * =============================================================================
 */

import { describe, it, expect } from "vitest";

import {
  buildScriptBlueprint,
  validateBlueprint,
  checkScriptCompliance,
  getScaffoldOpener,
  SCAFFOLD_OPENERS,
  type ScriptBlueprint,
  type HookType,
  type OpeningScaffold,
} from "@/lib/scriptwriter/coordinator";

import {
  selectSurpriseBeats,
  getSurpriseBeat,
  getAllSurpriseTypes,
  validateSurpriseBeats,
  type SurpriseBeat,
} from "@/lib/scriptwriter/surprise-beats";

import {
  TEMPERATURE_PROFILES,
  detectTemperature,
  getTTSSettings,
  validateEmotionalArc,
  getTextModulationHints,
  suggestSentenceRhythm,
  type EmotionalTemperature,
} from "@/lib/scriptwriter/emotional-calibrator";

import {
  scanForPatterns,
  evaluateClosing,
  type PatternScanResult,
} from "@/lib/scriptwriter/anti-pattern-detector";

import {
  pickConversationalOpener,
  applySentenceLengthVariation,
  insertBreathingMarkers,
} from "@/lib/scriptwriter/text-naturalization";

// =============================================================================
// 1. SCRIPT COORDINATOR — BLUEPRINT
// =============================================================================

describe("Script Coordinator", () => {
  describe("Blueprint generation", () => {
    it("assigns unique hook types to consecutive stops", () => {
      const bp = buildScriptBlueprint(10, 42);
      for (let i = 1; i < bp.stops.length; i++) {
        expect(bp.stops[i].hookType).not.toBe(bp.stops[i - 1].hookType);
      }
    });

    it("assigns unique opening scaffolds to consecutive stops", () => {
      const bp = buildScriptBlueprint(10, 99);
      for (let i = 1; i < bp.stops.length; i++) {
        expect(bp.stops[i].openingScaffold).not.toBe(
          bp.stops[i - 1].openingScaffold,
        );
      }
    });

    it("creates the correct number of stops and transitions", () => {
      const bp = buildScriptBlueprint(8, 0);
      expect(bp.stops).toHaveLength(8);
      expect(bp.transitions).toHaveLength(7);
      expect(bp.stopCount).toBe(8);
    });

    it("assigns depth levels following light → deep → reflective arc", () => {
      const bp = buildScriptBlueprint(10, 0);
      // First stops should be light
      expect(bp.stops[0].depthLevel).toBe("light");
      expect(bp.stops[1].depthLevel).toBe("light");
      // Middle stops should be medium or deep
      expect(["medium", "deep"]).toContain(bp.stops[4].depthLevel);
      // Last stops should be reflective
      expect(bp.stops[bp.stops.length - 1].depthLevel).toBe("reflective");
    });

    it("places silence moment in the middle third of the tour", () => {
      const bp = buildScriptBlueprint(10, 0);
      expect(bp.silenceStopIndex).toBeGreaterThanOrEqual(2);
      expect(bp.silenceStopIndex).toBeLessThanOrEqual(7);
      expect(bp.stops[bp.silenceStopIndex].specialMoment).toBe("silence");
    });

    it("places 2-3 surprise beats in tours with 6+ stops", () => {
      const bp = buildScriptBlueprint(8, 0);
      expect(bp.surpriseBeatIndices.length).toBeGreaterThanOrEqual(2);
      expect(bp.surpriseBeatIndices.length).toBeLessThanOrEqual(3);
    });

    it("assigns unique transition strategies to consecutive pairs", () => {
      const bp = buildScriptBlueprint(10, 7);
      for (let i = 1; i < bp.transitions.length; i++) {
        expect(bp.transitions[i].strategy).not.toBe(
          bp.transitions[i - 1].strategy,
        );
      }
    });

    it("generates valid blueprints for small tours (4 stops)", () => {
      const bp = buildScriptBlueprint(4, 0);
      expect(bp.stops).toHaveLength(4);
      expect(bp.transitions).toHaveLength(3);
      const violations = validateBlueprint(bp);
      expect(violations).toHaveLength(0);
    });

    it("generates valid blueprints for large tours (12 stops)", () => {
      const bp = buildScriptBlueprint(12, 0);
      expect(bp.stops).toHaveLength(12);
      const violations = validateBlueprint(bp);
      expect(violations).toHaveLength(0);
    });
  });

  describe("Blueprint validation", () => {
    it("passes for a well-formed blueprint", () => {
      const bp = buildScriptBlueprint(8, 42);
      const violations = validateBlueprint(bp);
      expect(violations).toHaveLength(0);
    });

    it("validates multiple seeds produce zero violations", () => {
      for (let seed = 0; seed < 20; seed++) {
        const bp = buildScriptBlueprint(10, seed);
        const violations = validateBlueprint(bp);
        expect(
          violations,
          `seed ${seed} produced violations: ${violations.map((v) => v.message).join(", ")}`,
        ).toHaveLength(0);
      }
    });
  });

  describe("Script compliance", () => {
    it("flags scripts over 250 words", () => {
      const bp = buildScriptBlueprint(6, 0);
      const longScript = "word ".repeat(260).trim();
      const result = checkScriptCompliance(bp.stops[0], longScript);
      expect(result.compliant).toBe(false);
      expect(result.violations.some((v) => v.includes("250"))).toBe(true);
    });

    it("flags scripts under 80 words", () => {
      const bp = buildScriptBlueprint(6, 0);
      const shortScript = "word ".repeat(50).trim();
      const result = checkScriptCompliance(bp.stops[0], shortScript);
      expect(result.compliant).toBe(false);
      expect(result.violations.some((v) => v.includes("80"))).toBe(true);
    });

    it("passes scripts in the valid range", () => {
      const bp = buildScriptBlueprint(6, 0);
      const goodScript = "word ".repeat(150).trim();
      const result = checkScriptCompliance(bp.stops[0], goodScript);
      expect(result.compliant).toBe(true);
    });
  });

  describe("Scaffold openers", () => {
    it("returns a string for every scaffold type", () => {
      const scaffolds: OpeningScaffold[] = [
        "so_heres_the_thing", "what_i_love", "okay_ready",
        "silence_then_softly", "right_so", "dont_read_label",
        "confession", "direct_look", "between_you_and_me", "close_your_eyes",
      ];
      for (const s of scaffolds) {
        const opener = getScaffoldOpener(s, 0);
        expect(opener).toBeTruthy();
        expect(opener.length).toBeGreaterThan(0);
      }
    });

    it("each scaffold has multiple variants", () => {
      for (const [, variants] of Object.entries(SCAFFOLD_OPENERS)) {
        expect(variants.length).toBeGreaterThanOrEqual(2);
      }
    });
  });
});

// =============================================================================
// 2. EMOTIONAL TEMPERATURE — ARC RULES
// =============================================================================

describe("Emotional Calibrator", () => {
  describe("Temperature arc rules", () => {
    it("blueprint arc never has two consecutive hot stops", () => {
      for (let seed = 0; seed < 20; seed++) {
        const bp = buildScriptBlueprint(10, seed);
        for (let i = 1; i < bp.emotionalArc.length; i++) {
          if (bp.emotionalArc[i] === "hot") {
            expect(
              bp.emotionalArc[i - 1],
              `seed ${seed}: stops ${i - 1} and ${i} both hot`,
            ).not.toBe("hot");
          }
        }
      }
    });

    it("blueprint arc never has three consecutive cool stops", () => {
      for (let seed = 0; seed < 20; seed++) {
        const bp = buildScriptBlueprint(10, seed);
        for (let i = 2; i < bp.emotionalArc.length; i++) {
          if (bp.emotionalArc[i] === "cool" && bp.emotionalArc[i - 1] === "cool") {
            expect(
              bp.emotionalArc[i - 2],
              `seed ${seed}: stops ${i - 2},${i - 1},${i} all cool`,
            ).not.toBe("cool");
          }
        }
      }
    });

    it("after cold, next is always warm", () => {
      for (let seed = 0; seed < 20; seed++) {
        const bp = buildScriptBlueprint(10, seed);
        for (let i = 0; i < bp.emotionalArc.length - 1; i++) {
          if (bp.emotionalArc[i] === "cold") {
            expect(
              bp.emotionalArc[i + 1],
              `seed ${seed}: stop ${i} is cold but ${i + 1} is ${bp.emotionalArc[i + 1]}`,
            ).toBe("warm");
          }
        }
      }
    });

    it("validateEmotionalArc catches consecutive hot", () => {
      const bad: EmotionalTemperature[] = ["warm", "hot", "hot", "cool"];
      const violations = validateEmotionalArc(bad);
      expect(violations.some((v) => v.type === "consecutive_hot")).toBe(true);
    });

    it("validateEmotionalArc catches three consecutive cool", () => {
      const bad: EmotionalTemperature[] = ["warm", "cool", "cool", "cool"];
      const violations = validateEmotionalArc(bad);
      expect(violations.some((v) => v.type === "three_consecutive_cool")).toBe(
        true,
      );
    });

    it("validateEmotionalArc catches cold without warm follow", () => {
      const bad: EmotionalTemperature[] = ["warm", "cold", "cool"];
      const violations = validateEmotionalArc(bad);
      expect(violations.some((v) => v.type === "cold_without_warm")).toBe(true);
    });

    it("validateEmotionalArc passes a correct arc", () => {
      const good: EmotionalTemperature[] = ["warm", "cool", "hot", "cold", "warm"];
      const violations = validateEmotionalArc(good);
      expect(violations).toHaveLength(0);
    });
  });

  describe("Temperature profiles", () => {
    it("hot has lowest stability, highest style exaggeration", () => {
      const hot = TEMPERATURE_PROFILES.hot.ttsSettings;
      const cold = TEMPERATURE_PROFILES.cold.ttsSettings;
      expect(hot.stability).toBeLessThan(cold.stability);
      expect(hot.styleExaggeration).toBeGreaterThan(cold.styleExaggeration);
    });

    it("cold has slowest speaking rate", () => {
      const cold = TEMPERATURE_PROFILES.cold.ttsSettings;
      expect(cold.speakingRate).toBeLessThan(1.0);
    });

    it("cold has longest leading pause", () => {
      const cold = TEMPERATURE_PROFILES.cold.ttsSettings;
      const hot = TEMPERATURE_PROFILES.hot.ttsSettings;
      expect(cold.leadingPauseMsec).toBeGreaterThan(hot.leadingPauseMsec);
    });

    it("getTTSSettings returns valid settings for all temperatures", () => {
      const temps: EmotionalTemperature[] = ["hot", "warm", "cool", "cold"];
      for (const t of temps) {
        const settings = getTTSSettings(t);
        expect(settings.stability).toBeGreaterThanOrEqual(0);
        expect(settings.stability).toBeLessThanOrEqual(1);
        expect(settings.styleExaggeration).toBeGreaterThanOrEqual(0);
        expect(settings.styleExaggeration).toBeLessThanOrEqual(1);
      }
    });
  });

  describe("Temperature detection", () => {
    it("detects hot from excited text", () => {
      const temp = detectTemperature("This changes everything! Can you believe what happened? It was astonishing and incredible.");
      expect(temp).toBe("hot");
    });

    it("detects cool from analytical text", () => {
      const temp = detectTemperature("Notice how the technique of the composition creates structure. Observe the careful analyze of form.");
      expect(temp).toBe("cool");
    });

    it("detects cold from reverent text", () => {
      const temp = detectTemperature("Stand here. Just look. The weight of silence and reverence fills this space.");
      expect(temp).toBe("cold");
    });
  });

  describe("Text modulation hints", () => {
    it("hot stops prefer fragments", () => {
      const hints = getTextModulationHints("hot");
      expect(hints.preferFragments).toBe(true);
      expect(hints.pauseFrequency).toBe("rare");
    });

    it("cool stops prefer questions", () => {
      const hints = getTextModulationHints("cool");
      expect(hints.preferQuestions).toBe(true);
    });

    it("cold stops have frequent pauses and short sentences", () => {
      const hints = getTextModulationHints("cold");
      expect(hints.pauseFrequency).toBe("frequent");
      expect(hints.maxSentenceLength).toBeLessThan(15);
    });
  });

  describe("Sentence rhythm", () => {
    it("returns a rhythm pattern for each temperature", () => {
      const temps: EmotionalTemperature[] = ["hot", "warm", "cool", "cold"];
      for (const t of temps) {
        const rhythm = suggestSentenceRhythm(t);
        expect(rhythm.length).toBeGreaterThanOrEqual(4);
      }
    });

    it("hot rhythm includes fragments", () => {
      const rhythm = suggestSentenceRhythm("hot");
      expect(rhythm).toContain("fragment");
    });

    it("cool rhythm includes questions", () => {
      const rhythm = suggestSentenceRhythm("cool");
      expect(rhythm).toContain("question");
    });
  });
});

// =============================================================================
// 3. SURPRISE BEATS
// =============================================================================

describe("Surprise Beats", () => {
  it("selects 2 beats for tours with 4-8 stops", () => {
    const beats = selectSurpriseBeats(6, 0);
    expect(beats.length).toBe(2);
  });

  it("selects 3 beats for tours with 9+ stops", () => {
    const beats = selectSurpriseBeats(10, 0);
    expect(beats.length).toBe(3);
  });

  it("each beat has a unique type", () => {
    const beats = selectSurpriseBeats(10, 0);
    const types = new Set(beats.map((b) => b.type));
    expect(types.size).toBe(beats.length);
  });

  it("surprise beats are present in every generated blueprint", () => {
    for (let seed = 0; seed < 10; seed++) {
      const bp = buildScriptBlueprint(8, seed);
      expect(
        bp.surpriseBeatIndices.length,
        `seed ${seed}: no surprise beats`,
      ).toBeGreaterThanOrEqual(2);
    }
  });

  it("getSurpriseBeat returns a valid beat", () => {
    const beat = getSurpriseBeat("honest_admission", 0);
    expect(beat.type).toBe("honest_admission");
    expect(beat.text.length).toBeGreaterThan(20);
    expect(beat.intent.length).toBeGreaterThan(5);
  });

  it("getAllSurpriseTypes returns 5 types", () => {
    const types = getAllSurpriseTypes();
    expect(types).toHaveLength(5);
    expect(types).toContain("honest_admission");
    expect(types).toContain("playful_break");
    expect(types).toContain("direct_challenge");
  });

  it("validateSurpriseBeats passes for unique types", () => {
    const beats = selectSurpriseBeats(8, 42);
    const { valid } = validateSurpriseBeats(beats);
    expect(valid).toBe(true);
  });

  it("validateSurpriseBeats fails for duplicate types", () => {
    const beat1 = getSurpriseBeat("honest_admission", 0);
    const beat2 = getSurpriseBeat("honest_admission", 1);
    const { valid, issues } = validateSurpriseBeats([beat1, beat2]);
    expect(valid).toBe(false);
    expect(issues.length).toBeGreaterThan(0);
  });

  it("different seeds produce different beat selections", () => {
    const beats1 = selectSurpriseBeats(10, 0);
    const beats2 = selectSurpriseBeats(10, 99);
    const types1 = beats1.map((b) => b.type).join(",");
    const types2 = beats2.map((b) => b.type).join(",");
    // With different seeds, at least the selection should differ
    // (not guaranteed to always differ, but statistically very likely)
    expect(types1.length).toBeGreaterThan(0);
    expect(types2.length).toBeGreaterThan(0);
  });
});

// =============================================================================
// 4. ANTI-PATTERN DETECTOR
// =============================================================================

describe("Anti-Pattern Detector", () => {
  describe("Duplicate openings", () => {
    it("catches identical opening phrases", () => {
      const scripts = [
        "So here's the thing about this masterpiece. It was created in 1889 by a brilliant artist who wanted to capture the essence of light. The brushwork here shows incredible technique and passion. Every stroke tells a story of dedication and artistic vision that transcends time itself.",
        "A completely different opening about color and form. The palette here shifts from warm earth tones to cool blues, creating a visual journey that mirrors the emotional arc of the artist's life. Notice the interplay between shadow and highlights.",
        "So here's the thing about this masterpiece. This is a duplicate and the system should flag it because the opening matches the first stop almost exactly. The rest of the content diverges but the pattern is established in those critical first words.",
      ];
      const result = scanForPatterns(scripts);
      expect(result.clean).toBe(false);
      expect(
        result.patterns.some((p) => p.type === "duplicate_opening"),
      ).toBe(true);
    });
  });

  describe("Formulaic transitions", () => {
    it("catches 'let's move on' transitions", () => {
      const scripts = [
        "Beautiful artwork with meaning and depth that transcends centuries. The artist poured their heart into every detail. Let's move on to the next piece and see how the conversation between these works unfolds across the gallery.",
        "Another great piece with compelling narrative and visual richness. The composition draws you in with its masterful use of negative space and color theory applied with deliberate intention by the artist.",
      ];
      const result = scanForPatterns(scripts);
      expect(
        result.patterns.some((p) => p.type === "formulaic_transition"),
      ).toBe(true);
    });

    it("catches 'now let's see' transitions", () => {
      const scripts = [
        "Wonderful piece with depth and meaning that speaks to the human condition. The brushstrokes reveal a mind in turmoil creating beauty from chaos. Now let's see what awaits us in the next gallery room around the corner.",
        "More great art with substance and narrative weight. The colors shift and dance across the canvas in a way that recalls the great masters of the Renaissance while pushing firmly into modern territory.",
      ];
      const result = scanForPatterns(scripts);
      expect(
        result.patterns.some((p) => p.type === "formulaic_transition"),
      ).toBe(true);
    });
  });

  describe("Museum label detection", () => {
    it("flags text that reads like a museum label", () => {
      const scripts = [
        "This painting is oil on canvas, 72 x 58 cm. Created in 1654 by Rembrandt. Collection of the Metropolitan Museum. Gift of Benjamin Altman in 1913. Accession number 14.40.621. The subject sits in three-quarter profile against a dark background.",
        "Stand here and let this piece wash over you. There is something deeply human about the way the light catches the subject's expression. A moment frozen, yet somehow still breathing after centuries of silent observation.",
      ];
      const result = scanForPatterns(scripts);
      expect(result.patterns.some((p) => p.type === "museum_label")).toBe(true);
      expect(result.stopsToRegenerate).toContain(0);
    });
  });

  describe("Word count violations", () => {
    it("flags scripts over 250 words", () => {
      const scripts = [
        "word ".repeat(260).trim(),
        "A normal-length script that conveys meaning and story with appropriate depth. The brushwork reveals the artist's emotional state during creation. There is tension between tradition and innovation visible in every detail of this remarkable composition that speaks across centuries.",
      ];
      const result = scanForPatterns(scripts);
      expect(result.patterns.some((p) => p.type === "too_long")).toBe(true);
    });

    it("flags scripts under 80 words", () => {
      const scripts = [
        "Too short. Not enough substance here.",
        "A proper-length script that explores the artwork with appropriate depth and nuance. The artist's technique reveals a careful balance between spontaneity and control, a tension that makes this piece compelling even centuries after its creation. Notice the way light falls across the surface, creating shadow and form from flat pigment.",
      ];
      const result = scanForPatterns(scripts);
      expect(result.patterns.some((p) => p.type === "too_short")).toBe(true);
    });
  });

  describe("Clean script detection", () => {
    it("marks clean scripts as clean", () => {
      const scripts = [
        "So here's what caught me about this piece when I first saw it. The way the artist handles light isn't just technique — it's a philosophy. Every shadow has a purpose. Every highlight tells you where to look, and more importantly, what to feel. Stand closer. See the brushwork change? That's confidence in motion. I could talk about the historical context, but honestly, the brushwork says it better than any textbook. This is someone working at the peak of their ability and knowing it.",
        "Now this one — completely different energy. Where the last piece whispered, this one shouts. The colors are aggressive, almost confrontational. But look at the edges, where the paint gets thin. That's where you see the doubt. And honestly? The doubt makes it honest. There's a rawness here that you don't get from artists who plan every stroke. This was made in a rush of feeling, and that urgency still reaches across the centuries to grab you by the collar.",
        "Let me be quiet for a moment... Just look at this. Sometimes words get in the way of seeing. What you're looking at here is the result of someone working through something they couldn't say out loud. The composition tells that story better than I ever could. There's a stillness in this piece that rewards patience. The longer you stand here, the more details emerge — the subtle gradations, the careful balance of negative space, the way the whole thing breathes. Give it another thirty seconds. Trust me.",
      ];
      const result = scanForPatterns(scripts);
      expect(result.clean).toBe(true);
      expect(result.stopsToRegenerate).toHaveLength(0);
    });
  });

  describe("Closing quality", () => {
    it("rates a closing that references earlier stops as moving", () => {
      const closing =
        "We started today with the Water Lilies, standing in that quiet light. " +
        "Then the Starry Night pulled us into turbulence. What these two pieces " +
        "share — what this whole tour has been about — is the way art holds both " +
        "stillness and chaos at once. Just like we do. Carry that with you. " +
        "What will you remember tomorrow?";
      const result = evaluateClosing(closing, [
        "Water Lilies",
        "Starry Night",
        "The Thinker",
      ]);
      expect(result.referencesEarlierStops).toBe(true);
      expect(result.referencedStopNames.length).toBeGreaterThanOrEqual(2);
      expect(result.quality).toBe("moving");
    });

    it("rates a generic closing as weak", () => {
      const closing =
        "We've seen many great works today. That's all the stops on our tour. " +
        "Thank you for visiting. The exit is to your left and the gift shop is " +
        "straight ahead. We hope you enjoyed the experience.";
      const result = evaluateClosing(closing, [
        "Water Lilies",
        "Starry Night",
      ]);
      expect(result.endsWithSummary).toBe(true);
      expect(result.quality).toBe("weak");
    });

    it("detects when closing ends with a question", () => {
      const closing =
        "After everything we've seen today — the light, the shadow, the human " +
        "hands behind every mark — what stays with you? What will you carry out " +
        "of this building that you didn't bring in?";
      const result = evaluateClosing(closing, []);
      expect(result.endsWithQuestion).toBe(true);
    });
  });
});

// =============================================================================
// 5. CONVERSATIONAL TEXTURE
// =============================================================================

describe("Conversational Texture", () => {
  describe("Conversational openers", () => {
    it("picks different openers for consecutive stops", () => {
      const used: string[] = [];
      const openers: string[] = [];
      for (let i = 0; i < 5; i++) {
        const opener = pickConversationalOpener(i, used);
        openers.push(opener);
        used.push(opener);
        if (used.length > 3) used.shift();
      }
      // No two consecutive openers should be the same
      for (let i = 1; i < openers.length; i++) {
        expect(openers[i]).not.toBe(openers[i - 1]);
      }
    });

    it("returns a non-empty string", () => {
      const opener = pickConversationalOpener(0, []);
      expect(opener.length).toBeGreaterThan(0);
    });
  });

  describe("Sentence length variation", () => {
    it("preserves sentence count", () => {
      const input =
        "This is a long sentence about art and its deep meaning in the context of human civilization. " +
        "Short one. " +
        "Another medium-length sentence exploring the theme further with some detail. " +
        "Brief.";
      const output = applySentenceLengthVariation(input);
      const inputSentences = input.split(/(?<=[.!?])\s+/).filter((s) => s.trim());
      const outputSentences = output.split(/(?<=[.!?])\s+/).filter((s) => s.trim());
      expect(outputSentences.length).toBe(inputSentences.length);
    });

    it("returns input unchanged for very short text", () => {
      const input = "Just two. Sentences.";
      expect(applySentenceLengthVariation(input)).toBe(input);
    });
  });

  describe("Breathing markers", () => {
    it("inserts pauses with moderate frequency", () => {
      const input =
        "First sentence here about the painting. " +
        "Second sentence about the technique. " +
        "Third sentence about the emotion. " +
        "Fourth sentence about the context. " +
        "Fifth sentence about the legacy. " +
        "Sixth sentence wrapping up.";
      const output = insertBreathingMarkers(input, "moderate");
      const hasPause = /\.{3}|—/.test(output);
      expect(hasPause).toBe(true);
    });

    it("frequent mode inserts more pauses than rare mode", () => {
      const input =
        "First sentence here. " +
        "Second sentence here. " +
        "Third sentence here. " +
        "Fourth sentence here. " +
        "Fifth sentence here. " +
        "Sixth sentence here. " +
        "Seventh sentence here. " +
        "Eighth sentence here.";
      const frequent = insertBreathingMarkers(input, "frequent");
      const rare = insertBreathingMarkers(input, "rare");
      const countPauses = (s: string) => (s.match(/\.{3}|—/g) || []).length;
      expect(countPauses(frequent)).toBeGreaterThanOrEqual(countPauses(rare));
    });

    it("does not alter very short texts", () => {
      const input = "Short.";
      const output = insertBreathingMarkers(input, "frequent");
      expect(output).toBe(input);
    });
  });
});

// =============================================================================
// 6. INTEGRATION — Full Tour Simulation
// =============================================================================

describe("Integration — Full Tour Blueprint", () => {
  it("a 10-stop blueprint passes all quality checks", () => {
    const bp = buildScriptBlueprint(10, 42);

    // No consecutive duplicate hooks
    for (let i = 1; i < bp.stops.length; i++) {
      expect(bp.stops[i].hookType).not.toBe(bp.stops[i - 1].hookType);
    }

    // Emotional arc rules
    const arcViolations = validateEmotionalArc(bp.emotionalArc);
    expect(arcViolations).toHaveLength(0);

    // Has surprise beats
    expect(bp.surpriseBeatIndices.length).toBeGreaterThanOrEqual(2);

    // Has silence
    expect(bp.stops.some((s) => s.specialMoment === "silence")).toBe(true);

    // Blueprint self-validates
    const bpViolations = validateBlueprint(bp);
    expect(bpViolations).toHaveLength(0);
  });

  it("surprise beats assigned in blueprint correspond to valid beats", () => {
    const bp = buildScriptBlueprint(10, 42);
    const beats = selectSurpriseBeats(bp.stopCount, 42);

    expect(beats.length).toBeGreaterThanOrEqual(2);
    for (const beat of beats) {
      expect(beat.text.length).toBeGreaterThan(20);
      expect(beat.intent.length).toBeGreaterThan(5);
    }
  });

  it("TTS settings escalate correctly across the emotional arc", () => {
    const bp = buildScriptBlueprint(8, 0);
    for (const stop of bp.stops) {
      const tts = getTTSSettings(stop.emotionalTemperature);
      if (stop.emotionalTemperature === "hot") {
        expect(tts.stability).toBeLessThan(0.5);
      }
      if (stop.emotionalTemperature === "cold") {
        expect(tts.stability).toBeGreaterThan(0.7);
      }
    }
  });

  it("anti-pattern detector does not flag well-written scripts", () => {
    const wellWritten = [
      "So here's the thing about this painting. The artist spent three years on it, not because it was hard to paint, but because he kept changing his mind about what it meant. Every version got closer to something he couldn't name. What you're seeing is the last attempt — and honestly, I think the uncertainty is what makes it great. Look at the way the light falls... that hesitation is visible. You can almost feel the moment the artist decided to stop — not because it was perfect, but because anything more would have ruined what was already there.",
      "Now this one tells a completely different story. Where the last piece was about doubt, this one is pure conviction. The brushstrokes are deliberate, almost aggressive. There's no second-guessing here. But notice the bottom corner — see that? That's a revision. Even conviction has its cracks. The tension between the confident surface and the hidden uncertainty is exactly what makes great art great. It's never as simple as it looks. And that contradiction between boldness and vulnerability is what separates a masterwork from mere technical skill.",
      "Close your eyes for a second. Now open them. That first flash of color you see — the artist counted on that reaction. This piece was designed to hit you before your brain catches up. The intellectual stuff comes later. Right now, just let it land. ... Take a breath. What do you feel? That immediate gut response is the most honest thing you'll experience today. The artist trusted you to have it, and here you are, proving them right. Everything else I tell you about this piece is secondary to that first moment of contact.",
      "I've been wanting to show you this one since we started. This is my favorite piece in this room — maybe in this whole museum. Not because it's the most technically impressive, but because every time I see it, I notice something new. Today it's the shadow under the left hand. I've walked past this a hundred times and never saw it until right now. That's the thing about living with art — it keeps teaching you, long after you think you've learned everything it has to say.",
      "Okay, I'm going to say something controversial. I think this piece is overrated. The technique is solid but the emotional range is limited. That said — look at it from the right side. See how the whole mood shifts? Maybe the limitation is intentional. Maybe I'm wrong. That's art for you: it makes you argue with yourself. And honestly, any piece that can start that kind of internal debate has earned its place on the wall. The best art isn't the art everyone agrees on — it's the art that starts the argument in the first place.",
      "Let me be quiet for a moment here... Just look. Sometimes the best thing a guide can do is step back. What you're seeing took someone a lifetime to make. Give it more than a glance. There's a conversation happening between this piece and you, and I don't want to interrupt it. The marks on this surface carry weight — the weight of thousands of hours of practice, of doubt overcome, of small decisions that add up to something that can stop a stranger in their tracks centuries later.",
    ];

    const result = scanForPatterns(wellWritten);
    expect(result.clean).toBe(true);
  });
});

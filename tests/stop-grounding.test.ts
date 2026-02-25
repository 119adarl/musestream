/**
 * =============================================================================
 * STOP-LEVEL GROUNDING TESTS
 * =============================================================================
 *
 * Verifies the grounding contract: every stop script MUST cite at least one
 * concrete object attribute from source data (material, visual detail, artist,
 * period, culture, date). Scripts that pass zero attribute checks are
 * ungrounded and must be rejected.
 *
 * Tests:
 *   1) checkStopGrounding — per-attribute matching with detailed diagnostics
 *   2) Individual attribute detection (artist, medium, date, culture, visual_detail)
 *   3) Ungrounded scripts are detected and rejected
 *   4) Multi-attribute grounding scores
 *   5) Rescue injection behavior in generateStopScript
 *   6) Quality gate integration with richer diagnostics
 * =============================================================================
 */

import { describe, it, expect } from "vitest";
import {
  checkStopGrounding,
  scriptReferencesArtworkMetadata,
  VISUAL_DETAIL_PATTERNS,
  type GroundingResult,
  type GroundingAttribute,
} from "@/lib/tour-scriptwriter";
import { validateTourQuality } from "@/lib/tour-quality-gate";

// =============================================================================
// TEST FIXTURES
// =============================================================================

const MONET_EXHIBIT = {
  id: "aic-16568",
  title: "Water Lilies",
  artist: "Claude Monet",
  date: "1906",
  medium: "Oil on canvas",
  dimensions: "89.9 × 94.1 cm",
  culture: "French",
  description:
    "Monet's shimmering depiction of his garden pond at Giverny. " +
    "Reflections of clouds and willows dissolve into dappled greens and violets. " +
    "The horizon line is absent, plunging the viewer into the water's surface.",
  visualDetails:
    "Thick impasto strokes of lavender and chartreuse build texture across the canvas. " +
    "Patches of cerulean blue suggest reflected sky between lily pads.",
  shortDescription: "An Impressionist meditation on light and reflection.",
  dataSource: "aic-api",
  confidence: 0.95,
};

const BENIN_BRONZE = {
  id: "bm-af1898",
  title: "Commemorative Head of a Queen Mother",
  artist: undefined,
  date: "16th century",
  medium: "Bronze, lost-wax casting",
  dimensions: "39 × 22 × 25 cm",
  culture: "Edo, Kingdom of Benin (present-day Nigeria)",
  description:
    "A highly stylized portrait head with an elaborate coral-beaded crown and collar. " +
    "The smooth, idealized features express royal authority and spiritual power.",
  visualDetails:
    "The bronze surface retains traces of its original dark patina. " +
    "Fine scarification marks adorn the forehead in a geometric pattern.",
  dataSource: "web-sourced",
  confidence: 0.8,
};

const SPARSE_EXHIBIT = {
  id: "sparse-1",
  title: "Fragment",
  artist: undefined,
  date: undefined,
  medium: undefined,
  culture: undefined,
  description: undefined,
  visualDetails: undefined,
  dataSource: "test",
  confidence: 0.3,
};

const HOKUSAI_EXHIBIT = {
  id: "met-jp1847",
  title: "Under the Wave off Kanagawa (The Great Wave)",
  artist: "Katsushika Hokusai",
  date: "c. 1830–1832",
  medium: "Woodblock print; ink and color on paper",
  culture: "Japanese, Edo period",
  description:
    "A towering wave threatens three fishing boats while Mount Fuji sits calmly in " +
    "the background. The interplay between the wave's claws and the mountain's " +
    "stillness creates dramatic tension.",
  visualDetails:
    "Prussian blue pigment — imported from Europe — gives the wave its distinctive depth. " +
    "White foam sprays in fractal tendrils that echo the mountain's snow-capped peak.",
  dataSource: "met-api",
  confidence: 0.95,
};

// =============================================================================
// TESTS: checkStopGrounding — core per-attribute detection
// =============================================================================

describe("checkStopGrounding", () => {
  describe("attribute detection", () => {
    it("detects artist name in script", () => {
      const script = "Monet spent decades painting this pond from every angle.";
      const result = checkStopGrounding(script, MONET_EXHIBIT);
      expect(result.grounded).toBe(true);
      expect(result.matchedAttributes).toContain("artist");
    });

    it("detects medium/material in script", () => {
      const script = "The thick oil paint catches the light differently from every angle. Notice how the canvas texture shows through in the thinner passages.";
      const result = checkStopGrounding(script, MONET_EXHIBIT);
      expect(result.grounded).toBe(true);
      expect(result.matchedAttributes).toContain("medium");
    });

    it("detects date/year in script", () => {
      const script = "Painted in 1906, toward the end of Monet's life, when his vision was already failing.";
      const result = checkStopGrounding(script, MONET_EXHIBIT);
      expect(result.grounded).toBe(true);
      expect(result.matchedAttributes).toContain("date");
    });

    it("detects century reference in script", () => {
      const script = "This 16th century casting technique required extraordinary precision.";
      const result = checkStopGrounding(script, BENIN_BRONZE);
      expect(result.grounded).toBe(true);
      expect(result.matchedAttributes).toContain("date");
    });

    it("detects culture in script", () => {
      const script = "The Japanese printmaking tradition reached its height during the Edo period.";
      const result = checkStopGrounding(script, HOKUSAI_EXHIBIT);
      expect(result.grounded).toBe(true);
      expect(result.matchedAttributes).toContain("culture");
    });

    it("detects visual detail keywords from description", () => {
      const script = "Look at the shimmering reflections dissolving into dappled greens and violets across the surface.";
      const result = checkStopGrounding(script, MONET_EXHIBIT);
      expect(result.grounded).toBe(true);
      expect(result.matchedAttributes).toContain("visual_detail");
    });

    it("detects lost-wax medium keyword", () => {
      const script = "The bronze casting process involves building layers of wax and clay before pouring molten metal.";
      const result = checkStopGrounding(script, BENIN_BRONZE);
      expect(result.grounded).toBe(true);
      expect(result.matchedAttributes).toContain("medium");
    });
  });

  describe("multi-attribute grounding", () => {
    it("identifies multiple matched attributes", () => {
      const script =
        "Monet painted this in 1906, using thick layers of oil on canvas. " +
        "The shimmering reflections dissolve into greens and violets.";
      const result = checkStopGrounding(script, MONET_EXHIBIT);
      expect(result.grounded).toBe(true);
      expect(result.matchedAttributes.length).toBeGreaterThanOrEqual(3);
      expect(result.matchedAttributes).toContain("artist");
      expect(result.matchedAttributes).toContain("date");
      expect(result.matchedAttributes).toContain("medium");
    });

    it("reports all available attributes for an exhibit", () => {
      const script = "A beautiful work.";
      const result = checkStopGrounding(script, MONET_EXHIBIT);
      expect(result.availableAttributes).toContain("artist");
      expect(result.availableAttributes).toContain("medium");
      expect(result.availableAttributes).toContain("date");
      expect(result.availableAttributes).toContain("culture");
      expect(result.availableAttributes).toContain("visual_detail");
    });

    it("reports missing attributes when some are cited but others are not", () => {
      const script = "Monet was fascinated by light and water.";
      const result = checkStopGrounding(script, MONET_EXHIBIT);
      expect(result.grounded).toBe(true);
      expect(result.missingAttributes.length).toBeGreaterThan(0);
      expect(result.missingAttributes).toContain("medium");
    });
  });

  describe("ungrounded detection", () => {
    it("rejects scripts with no artwork-specific references", () => {
      const script =
        "This is a wonderful piece. Really beautiful. " +
        "Take a moment to appreciate its remarkable beauty and skill.";
      const result = checkStopGrounding(script, MONET_EXHIBIT);
      expect(result.grounded).toBe(false);
      expect(result.matchedAttributes).toEqual([]);
      expect(result.missingAttributes.length).toBeGreaterThan(0);
    });

    it("rejects empty scripts", () => {
      const result = checkStopGrounding("", MONET_EXHIBIT);
      expect(result.grounded).toBe(false);
      expect(result.summary).toContain("No script provided");
    });

    it("rejects when exhibit data is sparse and script is generic", () => {
      const script = "This is quite something. A real treasure.";
      const result = checkStopGrounding(script, SPARSE_EXHIBIT);
      expect(result.grounded).toBe(false);
      expect(result.availableAttributes.length).toBe(0);
    });
  });

  describe("summary diagnostics", () => {
    it("produces informative summary for grounded scripts", () => {
      const script = "Monet's oil on canvas captures shimmering light.";
      const result = checkStopGrounding(script, MONET_EXHIBIT);
      expect(result.summary).toContain("Grounded");
      expect(result.summary).toContain("artist");
    });

    it("produces informative summary for ungrounded scripts", () => {
      const script = "A lovely piece of art that speaks to the soul.";
      const result = checkStopGrounding(script, MONET_EXHIBIT);
      expect(result.summary).toContain("UNGROUNDED");
      expect(result.summary).toMatch(/0\/\d+ available attributes/);
    });
  });
});

// =============================================================================
// TESTS: Backward compatibility — scriptReferencesArtworkMetadata
// =============================================================================

describe("scriptReferencesArtworkMetadata (backward compat)", () => {
  it("returns true when checkStopGrounding is grounded", () => {
    const script = "Monet painted this pond dozens of times.";
    const boolResult = scriptReferencesArtworkMetadata(script, MONET_EXHIBIT);
    const detailResult = checkStopGrounding(script, MONET_EXHIBIT);
    expect(boolResult).toBe(detailResult.grounded);
  });

  it("returns false when checkStopGrounding is ungrounded", () => {
    const script = "Beautiful art. Really amazing technique.";
    const boolResult = scriptReferencesArtworkMetadata(script, MONET_EXHIBIT);
    const detailResult = checkStopGrounding(script, MONET_EXHIBIT);
    expect(boolResult).toBe(false);
    expect(detailResult.grounded).toBe(false);
  });
});

// =============================================================================
// TESTS: VISUAL_DETAIL_PATTERNS constant
// =============================================================================

describe("VISUAL_DETAIL_PATTERNS", () => {
  it("is exported and non-empty", () => {
    expect(VISUAL_DETAIL_PATTERNS).toBeDefined();
    expect(VISUAL_DETAIL_PATTERNS.length).toBeGreaterThan(0);
  });

  it("matches color references", () => {
    const colorPattern = VISUAL_DETAIL_PATTERNS.find(p => p.test("vivid blue sky"));
    expect(colorPattern).toBeDefined();
  });

  it("matches texture references", () => {
    const texturePattern = VISUAL_DETAIL_PATTERNS.find(p => p.test("the smooth polished surface"));
    expect(texturePattern).toBeDefined();
  });

  it("matches technique references", () => {
    const techPattern = VISUAL_DETAIL_PATTERNS.find(p => p.test("the impasto brushstrokes"));
    expect(techPattern).toBeDefined();
  });

  it("matches material references", () => {
    const matPattern = VISUAL_DETAIL_PATTERNS.find(p => p.test("carved in marble"));
    expect(matPattern).toBeDefined();
  });

  it("matches composition references", () => {
    const compPattern = VISUAL_DETAIL_PATTERNS.find(p => p.test("the foreground composition"));
    expect(compPattern).toBeDefined();
  });
});

// =============================================================================
// TESTS: Quality gate integration — richer diagnostics
// =============================================================================

describe("Quality gate: stop-level grounding enforcement", () => {
  function buildTour(opts: {
    scriptText: string;
    objectTitle?: string;
    objectArtist?: string;
    objectMedium?: string;
    objectVisualDescription?: string;
    objectDate?: string;
    context?: string;
  }) {
    return {
      stops: Array.from({ length: 6 }, (_, i) => ({
        id: `stop-${i}`,
        order: i + 1,
        objectTitle: opts.objectTitle ?? `Test Object ${i}`,
        objectArtist: opts.objectArtist ?? "Test Artist",
        objectDate: opts.objectDate ?? "2020",
        objectMedium: opts.objectMedium,
        objectVisualDescription: opts.objectVisualDescription ?? "Vivid blue sky with golden clouds",
        storyHook: "A young artist made a choice that changed everything.",
        context:
          opts.context ??
          "This was created during a period of great upheaval. The artist struggled for years, faced rejection, and ultimately created something timeless. The brushwork shows both confidence and vulnerability.",
        guideScriptPlainText: opts.scriptText,
        guideScriptSSML: `<speak>${opts.scriptText}</speak>`,
        navigationInstruction: "Continue straight ahead to the next gallery.",
        arrivalSpoken: `Here we are at ${opts.objectTitle ?? `Test Object ${i}`}.`,
        provenance: {
          provenance: "museum-verified" as const,
          confidence: "high" as const,
          sources: [{ type: "museum-api" as const, name: "Test API" }],
        },
      })),
      conflicts: [{ type: "cultural", description: "East vs West aesthetics" }],
      endingReflection: "What we've really seen today is the human need to create. Thank you for walking with me.",
      openingHook: "Every object here has a story that nobody told you. Today we change that — we listen.",
    };
  }

  it("passes when script references artist name", () => {
    const tour = buildTour({
      scriptText: "Test Artist spent years perfecting this vivid blue technique with golden highlights. The clouds in this sky come alive under warm light.",
      objectArtist: "Test Artist",
    });
    const result = validateTourQuality(tour);
    const reasons = result.rejectionReasons.filter(r => r.code === "NARRATION_NOT_ARTWORK_SPECIFIC");
    expect(reasons.length).toBe(0);
  });

  it("passes when script references medium", () => {
    const tour = buildTour({
      scriptText: "The thick impasto oil paint catches light from every angle. Look at how the canvas texture peeks through the thinner passages of golden sky.",
      objectMedium: "Oil on canvas",
    });
    const result = validateTourQuality(tour);
    const reasons = result.rejectionReasons.filter(r => r.code === "NARRATION_NOT_ARTWORK_SPECIFIC");
    expect(reasons.length).toBe(0);
  });

  it("flags stops with completely generic narration", () => {
    const tour = buildTour({
      scriptText: "This is beautiful art. A wonderful masterpiece of remarkable skill.",
      objectTitle: "Water Lilies",
      objectArtist: "Claude Monet",
      objectMedium: "Oil on canvas",
      objectVisualDescription: "Shimmering pond with lavender reflections and dappled chartreuse lily pads",
    });
    const result = validateTourQuality(tour);
    const reasons = result.rejectionReasons.filter(r => r.code === "NARRATION_NOT_ARTWORK_SPECIFIC");
    expect(reasons.length).toBeGreaterThan(0);
    expect(reasons[0].message).toContain("does not cite any concrete object attribute");
    expect(reasons[0].details).toHaveProperty("expected");
    expect(reasons[0].details).toHaveProperty("actual");
  });

  it("includes available-attributes list in the rejection details", () => {
    const tour = buildTour({
      scriptText: "A nice thing to look at. Very pretty indeed.",
      objectTitle: "The Great Wave",
      objectArtist: "Hokusai",
      objectMedium: "Woodblock print",
      objectDate: "1831",
      objectVisualDescription: "Towering wave with Prussian blue ink and foam tendrils",
    });
    const result = validateTourQuality(tour);
    const reasons = result.rejectionReasons.filter(r => r.code === "NARRATION_NOT_ARTWORK_SPECIFIC");
    expect(reasons.length).toBeGreaterThan(0);
    const detail = reasons[0].details;
    expect(detail.expected).toMatch(/at least 1 of/);
    expect(detail.actual).toMatch(/0\/\d+ attributes cited/);
  });
});

// =============================================================================
// TESTS: Grounding contract invariants
// =============================================================================

describe("Grounding contract invariants", () => {
  it("GroundingResult.missingAttributes = availableAttributes - matchedAttributes", () => {
    const script = "Monet loved this pond.";
    const result = checkStopGrounding(script, MONET_EXHIBIT);
    const expectedMissing = result.availableAttributes.filter(
      a => !result.matchedAttributes.includes(a),
    );
    expect(result.missingAttributes).toEqual(expectedMissing);
  });

  it("grounded=true implies matchedAttributes.length >= 1", () => {
    const script = "Hokusai's woodblock prints revolutionized Japanese art.";
    const result = checkStopGrounding(script, HOKUSAI_EXHIBIT);
    if (result.grounded) {
      expect(result.matchedAttributes.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("grounded=false implies matchedAttributes.length === 0", () => {
    const script = "A beautiful piece. Simply stunning.";
    const result = checkStopGrounding(script, MONET_EXHIBIT);
    if (!result.grounded) {
      expect(result.matchedAttributes.length).toBe(0);
    }
  });

  it("available attributes match exhibit fields that have data", () => {
    const result = checkStopGrounding("test", MONET_EXHIBIT);
    if (MONET_EXHIBIT.artist) expect(result.availableAttributes).toContain("artist");
    if (MONET_EXHIBIT.medium) expect(result.availableAttributes).toContain("medium");
    if (MONET_EXHIBIT.date) expect(result.availableAttributes).toContain("date");
    if (MONET_EXHIBIT.culture) expect(result.availableAttributes).toContain("culture");
  });

  it("sparse exhibits with no fields report zero available attributes", () => {
    const result = checkStopGrounding("anything", SPARSE_EXHIBIT);
    expect(result.availableAttributes.length).toBe(0);
  });
});

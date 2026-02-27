/**
 * =============================================================================
 * ARTWORK GROUNDING TESTS
 * =============================================================================
 *
 * Verifies that narration scripts reference specific artwork metadata —
 * not just generic commentary. These tests ensure:
 *
 *   1) extractVisualDetails() finds concrete observations in descriptions
 *   2) generateMediumStory() produces human-interest stories for known mediums
 *   3) buildDimensionObservation() gives scale-awareness for various sizes
 *   4) scriptReferencesArtworkMetadata() correctly identifies grounded vs generic scripts
 *   5) The quality gate rejects stops with narration that has no artwork-specific references
 * =============================================================================
 */

import { describe, it, expect } from "vitest";
import {
  extractVisualDetails,
  generateMediumStory,
  buildDimensionObservation,
  scriptReferencesArtworkMetadata,
} from "@/lib/tour-scriptwriter";
import { validateTourQuality } from "@/lib/tour-quality-gate";

// =============================================================================
// TEST FIXTURES
// =============================================================================

/** Seurat's A Sunday Afternoon on the Island of La Grande Jatte */
const SEURAT_EXHIBIT = {
  id: "aic-27992",
  title: "A Sunday Afternoon on the Island of La Grande Jatte",
  artist: "Georges Seurat",
  date: "1884-1886",
  medium: "Oil on canvas",
  dimensions: "207.5 × 308.1 cm",
  description:
    "Seurat uses thousands of tiny dots of pure color in a technique called pointillism. " +
    "The composition shows Parisian leisure-seekers in a park along the Seine. " +
    "Vivid blue water contrasts with warm green grass and the bold crimson parasol in the foreground. " +
    "The figures are remarkably still, almost like silhouettes arranged in geometric precision.",
  visualDetails:
    "Notice the individual brushstrokes — tiny dots of blue, orange, green, and yellow that " +
    "blend optically at a distance. The woman with the crimson parasol anchors the right side " +
    "of the composition. Diagonal shadows create depth across the foreground.",
  shortDescription: "A masterwork of pointillism depicting Parisians relaxing by the Seine.",
  dataSource: "aic-api",
  confidence: 0.95,
};

/** A marble sculpture */
const MARBLE_EXHIBIT = {
  id: "met-12345",
  title: "Bust of a Young Woman",
  artist: "Antonio Canova",
  date: "1810",
  medium: "Marble",
  dimensions: "45.7 × 30.5 cm",
  description:
    "The polished marble surface captures light in a way that makes the skin appear translucent. " +
    "Delicate carved curls frame the face, each strand individually rendered.",
  visualDetails: "The smooth texture of the marble contrasts with the rough-hewn base.",
  dataSource: "met-api",
  confidence: 0.9,
};

/** A bronze sculpture */
const BRONZE_EXHIBIT = {
  id: "test-bronze-1",
  title: "The Thinker",
  artist: "Auguste Rodin",
  date: "1904",
  medium: "Bronze",
  dimensions: "180 × 98 × 145 cm",
  description:
    "A muscular figure sits hunched in deep thought. The surface texture preserves " +
    "Rodin's fingerprints and modeling marks in the patina.",
  dataSource: "test",
  confidence: 0.9,
};

/** A tiny miniature */
const MINIATURE_EXHIBIT = {
  id: "test-mini-1",
  title: "Portrait of a Lady",
  artist: "Nicholas Hilliard",
  date: "c. 1590",
  medium: "Watercolor on vellum",
  dimensions: "5.1 × 4.2 cm",
  description:
    "An extraordinarily detailed miniature portrait painted with fine brushwork on prepared vellum. " +
    "Gold leaf highlights the intricate lace collar.",
  dataSource: "test",
  confidence: 0.8,
};

/** Exhibit with no visual details */
const SPARSE_EXHIBIT = {
  id: "test-sparse-1",
  title: "Untitled Object",
  artist: "Unknown",
  date: "Unknown",
  medium: undefined,
  description: undefined,
  dataSource: "test",
  confidence: 0.3,
};

// =============================================================================
// TESTS: extractVisualDetails
// =============================================================================

describe("extractVisualDetails", () => {
  it("extracts color and technique references from Seurat description", () => {
    const details = extractVisualDetails(SEURAT_EXHIBIT);
    expect(details.length).toBeGreaterThanOrEqual(1);
    expect(details.length).toBeLessThanOrEqual(3);

    // Should find at least one reference to color or pointillism/brushstrokes
    const joined = details.join(" ").toLowerCase();
    const hasVisualRef =
      joined.includes("blue") ||
      joined.includes("crimson") ||
      joined.includes("pointill") ||
      joined.includes("brushstroke") ||
      joined.includes("dot") ||
      joined.includes("composition") ||
      joined.includes("silhouette");
    expect(hasVisualRef).toBe(true);
  });

  it("extracts texture references from marble sculpture", () => {
    const details = extractVisualDetails(MARBLE_EXHIBIT);
    expect(details.length).toBeGreaterThanOrEqual(1);

    const joined = details.join(" ").toLowerCase();
    const hasTextureRef =
      joined.includes("polished") ||
      joined.includes("translucent") ||
      joined.includes("carved") ||
      joined.includes("smooth") ||
      joined.includes("texture");
    expect(hasTextureRef).toBe(true);
  });

  it("returns empty array for sparse exhibits with no description", () => {
    const details = extractVisualDetails(SPARSE_EXHIBIT);
    expect(details).toEqual([]);
  });

  it("deduplicates overlapping sentences", () => {
    const duplicateExhibit = {
      ...SEURAT_EXHIBIT,
      description: SEURAT_EXHIBIT.description,
      // visualDetails repeats some of the same content
      visualDetails: SEURAT_EXHIBIT.description,
    };
    const details = extractVisualDetails(duplicateExhibit);
    // Should not have exact duplicates
    const unique = new Set(details.map((d) => d.toLowerCase()));
    expect(unique.size).toBe(details.length);
  });
});

// =============================================================================
// TESTS: generateMediumStory
// =============================================================================

describe("generateMediumStory", () => {
  it("generates a human story for oil on canvas", () => {
    const story = generateMediumStory(SEURAT_EXHIBIT);
    expect(story).toBeDefined();
    expect(story!.length).toBeGreaterThan(30);
    // Should mention something about oil painting process
    const lower = story!.toLowerCase();
    const hasOilRef =
      lower.includes("oil") ||
      lower.includes("layer") ||
      lower.includes("paint") ||
      lower.includes("brush") ||
      lower.includes("rework");
    expect(hasOilRef).toBe(true);
  });

  it("generates a human story for marble", () => {
    const story = generateMediumStory(MARBLE_EXHIBIT);
    expect(story).toBeDefined();
    expect(story!.toLowerCase()).toMatch(/marble|chisel|carv|sculpt|block|sea/);
  });

  it("generates a human story for bronze", () => {
    const story = generateMediumStory(BRONZE_EXHIBIT);
    expect(story).toBeDefined();
    expect(story!.toLowerCase()).toMatch(/bronze|cast|wax|mold|molten|metal|weight|permanent/);
  });

  it("generates a human story for watercolor", () => {
    const story = generateMediumStory(MINIATURE_EXHIBIT);
    expect(story).toBeDefined();
    expect(story!.toLowerCase()).toMatch(/watercolor|mistake|pigment|paper|forgiv/);
  });

  it("returns undefined for exhibits with no medium", () => {
    const story = generateMediumStory(SPARSE_EXHIBIT);
    expect(story).toBeUndefined();
  });

  it("handles complex medium strings like 'Oil on panel, transferred to canvas'", () => {
    const exhibit = {
      ...SEURAT_EXHIBIT,
      medium: "Oil on panel, transferred to canvas, 65.4 × 81.3 cm",
    };
    const story = generateMediumStory(exhibit);
    expect(story).toBeDefined();
    // Should match "oil on panel"
    expect(story!.toLowerCase()).toMatch(/oil|paint|wood|panel|surface|hard|smooth/);
  });
});

// =============================================================================
// TESTS: buildDimensionObservation
// =============================================================================

describe("buildDimensionObservation", () => {
  it("detects enormous artworks (>300cm)", () => {
    const obs = buildDimensionObservation(SEURAT_EXHIBIT); // 207.5 × 308.1 cm
    expect(obs).toBeDefined();
    expect(obs!.toLowerCase()).toMatch(/ten feet|huge|church|palace|ceilings|step back/);
  });

  it("detects tiny artworks (<25cm)", () => {
    const obs = buildDimensionObservation(MINIATURE_EXHIBIT); // 5.1 × 4.2 cm
    expect(obs).toBeDefined();
    expect(obs!.toLowerCase()).toMatch(/small|lean in|close|hold|hands|intimate/);
  });

  it("returns undefined for average-sized artworks", () => {
    const avgExhibit = {
      ...SEURAT_EXHIBIT,
      dimensions: "65 × 80 cm", // Average — no special observation needed
    };
    const obs = buildDimensionObservation(avgExhibit);
    expect(obs).toBeUndefined();
  });

  it("returns undefined for exhibits with no dimensions", () => {
    const obs = buildDimensionObservation(SPARSE_EXHIBIT);
    expect(obs).toBeUndefined();
  });

  it("handles inch dimensions", () => {
    const inchExhibit = {
      ...SEURAT_EXHIBIT,
      dimensions: "2 x 1.5 in", // ~5 × 3.8 cm — tiny
    };
    const obs = buildDimensionObservation(inchExhibit);
    expect(obs).toBeDefined();
    expect(obs!.toLowerCase()).toMatch(/small|lean|close|hold|hands|intimate/);
  });
});

// =============================================================================
// TESTS: scriptReferencesArtworkMetadata
// =============================================================================

describe("scriptReferencesArtworkMetadata", () => {
  const goodScript =
    "Seurat spent two years on this painting, applying thousands of tiny dots of pure color. " +
    "The oil paint was layered with extraordinary patience. Notice the vivid blue water " +
    "contrasting with the warm green grass.";

  const genericScript =
    "This is a beautiful painting. Notice the details in this interesting work. " +
    "The artist was truly talented and this piece shows remarkable skill.";

  const mediumOnlyScript =
    "This was painted in oils — layer after careful layer, each one drying for days. " +
    "The canvas holds centuries of patient work.";

  it("identifies artwork-specific scripts (references artist + colors)", () => {
    expect(scriptReferencesArtworkMetadata(goodScript, SEURAT_EXHIBIT)).toBe(true);
  });

  it("rejects generic scripts with no artwork-specific references", () => {
    expect(scriptReferencesArtworkMetadata(genericScript, SPARSE_EXHIBIT)).toBe(false);
  });

  it("accepts scripts that reference the medium", () => {
    expect(scriptReferencesArtworkMetadata(mediumOnlyScript, SEURAT_EXHIBIT)).toBe(true);
  });

  it("accepts scripts that reference the artist name", () => {
    const artistScript = "Canova was known for his extraordinary ability to make marble glow.";
    expect(scriptReferencesArtworkMetadata(artistScript, MARBLE_EXHIBIT)).toBe(true);
  });

  it("accepts scripts that reference the date", () => {
    const dateScript = "Created between 1884 and 1886, this work took two full years.";
    expect(scriptReferencesArtworkMetadata(dateScript, SEURAT_EXHIBIT)).toBe(true);
  });

  it("accepts scripts that reference description keywords", () => {
    const descScript =
      "The pointillism technique creates an optical illusion — individual " +
      "brushstrokes merge into a vivid scene of Parisian leisure.";
    expect(scriptReferencesArtworkMetadata(descScript, SEURAT_EXHIBIT)).toBe(true);
  });

  it("returns false for empty scripts", () => {
    expect(scriptReferencesArtworkMetadata("", SEURAT_EXHIBIT)).toBe(false);
  });
});

// =============================================================================
// TESTS: Quality Gate — NARRATION_NOT_ARTWORK_SPECIFIC
// =============================================================================

describe("Quality gate: artwork-specific narration check", () => {
  /** Build a minimal valid tour with one stop that has/lacks artwork references */
  function buildTour(opts: {
    scriptText: string;
    objectTitle?: string;
    objectArtist?: string;
    objectMedium?: string;
    objectVisualDescription?: string;
    context?: string;
    objectDate?: string;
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

  it("passes when narration references artwork metadata", () => {
    const tour = buildTour({
      scriptText:
        "Test Artist poured years into this work. Notice the vivid blue sky — it's painted with extraordinary care. The golden clouds catch the light in a way that feels almost alive.",
      objectArtist: "Test Artist",
      objectVisualDescription: "Vivid blue sky with golden clouds reflecting warm sunlight",
    });
    const result = validateTourQuality(tour);
    const artworkReasons = result.rejectionReasons.filter(
      (r) => r.code === "NARRATION_NOT_ARTWORK_SPECIFIC"
    );
    expect(artworkReasons.length).toBe(0);
  });

  it("flags stops where narration has no artwork-specific references", () => {
    const tour = buildTour({
      scriptText:
        "This is a wonderful artwork. Really beautiful. Take a moment to appreciate everything about it. The technique is quite something.",
      objectTitle: "Starry Night",
      objectArtist: "Vincent van Gogh",
      objectMedium: "Oil on canvas",
      objectVisualDescription: "Swirling cypress trees against a turbulent cobalt sky with crescent moon",
    });
    const result = validateTourQuality(tour);
    const artworkReasons = result.rejectionReasons.filter(
      (r) => r.code === "NARRATION_NOT_ARTWORK_SPECIFIC"
    );
    // At least some stops should be flagged
    expect(artworkReasons.length).toBeGreaterThan(0);
    expect(artworkReasons[0].message).toContain("does not cite any concrete object attribute");
  });
});

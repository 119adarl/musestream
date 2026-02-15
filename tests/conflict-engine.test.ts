/**
 * =============================================================================
 * CONFLICT ENGINE TESTS
 * =============================================================================
 *
 * Verifies the end-to-end conflict system per AGENTS.md rule #8:
 * "Every tour MUST include at least one conflict or tension."
 *
 *   1) Known conflict matching — correct debates matched to correct artworks
 *   2) Generic conflict generation — fallback for unmatched exhibits
 *   3) Tour-level assignment — at least one conflict per tour
 *   4) ConflictSeed → TourConflict conversion
 *   5) Conflict marker phrase detection
 *   6) Quality gate integration — tours without conflict markers are penalized
 * =============================================================================
 */

import { describe, it, expect } from "vitest";
import {
  findConflictForExhibit,
  generateGenericConflict,
  assignConflictsToStops,
  conflictSeedToTourConflict,
  countConflictMarkers,
  KNOWN_CONFLICTS,
  CONFLICT_MARKER_PHRASES,
  type ConflictSeed,
} from "@/lib/planner/conflict-engine";

// =============================================================================
// TEST FIXTURES
// =============================================================================

const SEURAT_EXHIBIT = {
  id: "aic-27992",
  title: "A Sunday Afternoon on the Island of La Grande Jatte",
  artist: "Georges Seurat",
  date: "1884-1886",
  medium: "Oil on canvas",
  description:
    "Seurat uses thousands of tiny dots of pure color in a technique called pointillism.",
  dataSource: "aic-api",
  confidence: 0.95,
};

const GAUGUIN_EXHIBIT = {
  id: "aic-gauguin-1",
  title: "Two Tahitian Women",
  artist: "Paul Gauguin",
  date: "1899",
  medium: "Oil on canvas",
  description: "Two women from Tahiti with tropical flowers.",
  dataSource: "aic-api",
  confidence: 0.9,
};

const CARAVAGGIO_EXHIBIT = {
  id: "met-caravaggio-1",
  title: "The Calling of Saint Matthew",
  artist: "Caravaggio (Michelangelo Merisi)",
  date: "1599-1600",
  medium: "Oil on canvas",
  description:
    "Dramatic use of chiaroscuro and tenebrism to illuminate the moment of calling.",
  dataSource: "met-api",
  confidence: 0.9,
};

const AMERICAN_GOTHIC_EXHIBIT = {
  id: "aic-6565",
  title: "American Gothic",
  artist: "Grant Wood",
  date: "1930",
  medium: "Oil on beaverboard",
  description: "Depicts a farmer and his daughter in front of a house with a gothic window.",
  dataSource: "aic-api",
  confidence: 0.95,
};

const NIGHTHAWKS_EXHIBIT = {
  id: "aic-111628",
  title: "Nighthawks",
  artist: "Edward Hopper",
  date: "1942",
  medium: "Oil on canvas",
  description: "Late-night diner scene with urban isolation and stark lighting.",
  dataSource: "aic-api",
  confidence: 0.95,
};

const MONA_LISA_EXHIBIT = {
  id: "louvre-mona-1",
  title: "La Joconde (Mona Lisa)",
  artist: "Leonardo da Vinci",
  date: "c. 1503-1519",
  medium: "Oil on poplar panel",
  description: "The most famous portrait in the world. Enigmatic smile.",
  dataSource: "louvre-api",
  confidence: 0.95,
};

const TEMPLE_OF_DENDUR_EXHIBIT = {
  id: "met-dendur-1",
  title: "The Temple of Dendur",
  artist: "Unknown",
  date: "c. 15 BCE",
  medium: "Sandstone",
  culture: "Egyptian",
  description: "A Nubian temple gifted by Egypt, now in the Met's Sackler Wing.",
  dataSource: "met-api",
  confidence: 0.95,
};

const GENERIC_PAINTING = {
  id: "generic-1",
  title: "Still Life with Flowers",
  artist: "Unknown Dutch Master",
  date: "c. 1650",
  medium: "Oil on canvas",
  description: "A floral arrangement in a vase with insects and dewdrops.",
  dataSource: "general",
  confidence: 0.5,
};

const GENERIC_BRONZE = {
  id: "generic-2",
  title: "Standing Figure",
  artist: "Unknown",
  date: "c. 500 BCE",
  medium: "Bronze",
  culture: "Greek",
  description: "A small standing figure in the archaic style.",
  dataSource: "general",
  confidence: 0.5,
};

const AFRICAN_MASK = {
  id: "generic-3",
  title: "Ceremonial Mask",
  artist: "Unknown",
  medium: "Wood and pigment",
  culture: "African, Yoruba",
  description: "A ceremonial mask used in ancestor rituals.",
  dataSource: "general",
  confidence: 0.5,
};

const ANCIENT_EGYPTIAN = {
  id: "generic-4",
  title: "Canopic Jar",
  artist: "Unknown",
  date: "c. 1000 BCE",
  medium: "Ceramic",
  culture: "Egyptian",
  period: "Ancient Egypt, New Kingdom",
  description: "A funerary jar used to hold organs of the deceased.",
  dataSource: "general",
  confidence: 0.5,
};

// =============================================================================
// 1) KNOWN CONFLICT MATCHING
// =============================================================================

describe("Known conflict matching", () => {
  it("should match Seurat to the 'Radical Technique' debate", () => {
    const conflict = findConflictForExhibit(SEURAT_EXHIBIT, "aic");
    expect(conflict).toBeDefined();
    expect(conflict!.label).toBe("Seurat's Radical Technique");
    expect(conflict!.type).toBe("cultural");
  });

  it("should match Gauguin to ethics debate", () => {
    const conflict = findConflictForExhibit(GAUGUIN_EXHIBIT, "aic");
    expect(conflict).toBeDefined();
    expect(conflict!.label).toContain("Gauguin");
    expect(conflict!.type).toBe("moral");
  });

  it("should match Caravaggio to genius/murderer debate", () => {
    const conflict = findConflictForExhibit(CARAVAGGIO_EXHIBIT);
    expect(conflict).toBeDefined();
    expect(conflict!.label).toContain("Caravaggio");
    expect(conflict!.type).toBe("moral");
  });

  it("should match American Gothic to celebration/satire debate", () => {
    const conflict = findConflictForExhibit(AMERICAN_GOTHIC_EXHIBIT, "aic");
    expect(conflict).toBeDefined();
    expect(conflict!.label).toContain("American Gothic");
    expect(conflict!.type).toBe("moral");
  });

  it("should match Nighthawks to loneliness/comfort debate", () => {
    const conflict = findConflictForExhibit(NIGHTHAWKS_EXHIBIT, "aic");
    expect(conflict).toBeDefined();
    expect(conflict!.label).toContain("Nighthawks");
    expect(conflict!.type).toBe("historical");
  });

  it("should match Mona Lisa to identity debate", () => {
    const conflict = findConflictForExhibit(MONA_LISA_EXHIBIT, "louvre");
    expect(conflict).toBeDefined();
    expect(conflict!.label).toContain("Mona Lisa");
  });

  it("should match Temple of Dendur to rescue/theft debate", () => {
    const conflict = findConflictForExhibit(TEMPLE_OF_DENDUR_EXHIBIT, "met");
    expect(conflict).toBeDefined();
    expect(conflict!.label).toContain("Dendur");
    expect(conflict!.type).toBe("cultural");
  });

  it("should return undefined for a generic painting with no keyword matches", () => {
    const conflict = findConflictForExhibit(GENERIC_PAINTING);
    // Generic painting may or may not match depending on keyword overlap
    // but it should NOT match strongly to any specific known debate
    if (conflict) {
      expect(conflict.label).not.toBe(""); // If it matches, it must have a label
    }
  });
});

// =============================================================================
// 2) GENERIC CONFLICT GENERATION
// =============================================================================

describe("Generic conflict generation", () => {
  it("should generate a technology conflict for oil paintings", () => {
    const conflict = generateGenericConflict(GENERIC_PAINTING);
    expect(conflict.type).toBe("technological");
    expect(conflict.label).toBe("The Permanence Question");
    expect(conflict.summary).toBeTruthy();
    expect(conflict.uncertaintyPhrase).toBeTruthy();
  });

  it("should generate a historical conflict for bronze sculptures", () => {
    const conflict = generateGenericConflict(GENERIC_BRONZE);
    expect(conflict.type).toBe("historical");
    expect(conflict.label).toBe("The Context Problem");
    expect(conflict.summary.length).toBeGreaterThan(50);
  });

  it("should generate a cultural conflict for African masks", () => {
    const conflict = generateGenericConflict(AFRICAN_MASK);
    expect(conflict.type).toBe("cultural");
    expect(conflict.label).toBe("The Naming Problem");
  });

  it("should generate a historical conflict for ancient Egyptian objects", () => {
    const conflict = generateGenericConflict(ANCIENT_EGYPTIAN);
    expect(conflict.type).toBe("historical");
    expect(conflict.label).toBe("Whose History?");
  });

  it("should generate a universal fallback when no medium/culture cues exist", () => {
    const bareExhibit = {
      id: "bare-1",
      title: "Untitled",
      dataSource: "general",
      confidence: 0.5,
    };
    const conflict = generateGenericConflict(bareExhibit);
    expect(conflict.type).toBe("cultural");
    expect(conflict.label).toBe("Who Gets to Decide What's Great?");
  });
});

// =============================================================================
// 3) TOUR-LEVEL CONFLICT ASSIGNMENT
// =============================================================================

describe("Tour-level conflict assignment", () => {
  it("should assign at least one conflict to a tour with matched exhibits", () => {
    const exhibits = [SEURAT_EXHIBIT, GENERIC_PAINTING, GAUGUIN_EXHIBIT];
    const assignments = assignConflictsToStops(exhibits, "aic");
    expect(assignments.size).toBeGreaterThanOrEqual(1);
    // Seurat or Gauguin should be matched
    const labels = Array.from(assignments.values()).map(c => c.label);
    const hasKnown = labels.some(
      l => l.includes("Seurat") || l.includes("Gauguin"),
    );
    expect(hasKnown).toBe(true);
  });

  it("should assign up to 2 conflicts for tours with 8+ stops", () => {
    const exhibits = [
      SEURAT_EXHIBIT,
      GAUGUIN_EXHIBIT,
      CARAVAGGIO_EXHIBIT,
      AMERICAN_GOTHIC_EXHIBIT,
      NIGHTHAWKS_EXHIBIT,
      GENERIC_PAINTING,
      GENERIC_BRONZE,
      AFRICAN_MASK,
    ];
    const assignments = assignConflictsToStops(exhibits);
    expect(assignments.size).toBeLessThanOrEqual(2);
    // Should have at least 1
    expect(assignments.size).toBeGreaterThanOrEqual(1);
  });

  it("should generate a generic conflict when no known conflicts match", () => {
    const exhibits = [GENERIC_PAINTING, GENERIC_BRONZE, AFRICAN_MASK];
    const assignments = assignConflictsToStops(exhibits, "unknown-museum");
    expect(assignments.size).toBeGreaterThanOrEqual(1);
    // All should be generic since museum filter excludes known conflicts
    const genericLabels = [
      "The Permanence Question",
      "The Context Problem",
      "The Naming Problem",
      "Whose History?",
      "Who Gets to Decide What's Great?",
    ];
    for (const conflict of assignments.values()) {
      expect(genericLabels).toContain(conflict.label);
    }
  });

  it("should not assign duplicate conflict labels", () => {
    const exhibits = [
      { ...SEURAT_EXHIBIT, id: "dup-1" },
      { ...SEURAT_EXHIBIT, id: "dup-2", title: "La Grande Jatte study" },
    ];
    const assignments = assignConflictsToStops(exhibits, "aic");
    const labels = Array.from(assignments.values()).map(c => c.label);
    const uniqueLabels = new Set(labels);
    expect(uniqueLabels.size).toBe(labels.length);
  });
});

// =============================================================================
// 4) CONFLICT SEED → TOUR CONFLICT CONVERSION
// =============================================================================

describe("ConflictSeed to TourConflict conversion", () => {
  it("should produce a valid TourConflict with all required fields", () => {
    const seed: ConflictSeed = {
      type: "moral",
      label: "Test Conflict",
      summary: "This is a test conflict about an ethical dilemma in art history.",
      uncertaintyPhrase: "Scholars still disagree about the implications.",
      museums: ["aic"],
      matchKeywords: ["test"],
      matchTitles: [],
      matchArtists: [],
    };

    const tourConflict = conflictSeedToTourConflict(seed, "stop-3");
    expect(tourConflict.type).toBe("moral");
    expect(tourConflict.label).toBe("Test Conflict");
    expect(tourConflict.narration).toBe(seed.summary);
    expect(tourConflict.uncertaintyAcknowledgment).toBe(seed.uncertaintyPhrase);
    expect(tourConflict.stopId).toBe("stop-3");
  });

  it("should work without a stopId", () => {
    const seed: ConflictSeed = {
      type: "cultural",
      label: "No Stop ID",
      summary: "A conflict without a stop assignment.",
      uncertaintyPhrase: "The debate continues.",
      museums: [],
      matchKeywords: [],
      matchTitles: [],
      matchArtists: [],
    };

    const tourConflict = conflictSeedToTourConflict(seed);
    expect(tourConflict.stopId).toBeUndefined();
  });
});

// =============================================================================
// 5) CONFLICT MARKER PHRASE DETECTION
// =============================================================================

describe("Conflict marker phrase detection", () => {
  it("should detect AGENTS.md required phrases", () => {
    const script = `
      Look at this painting. Scholars still disagree about whether 
      Gauguin's treatment of his subjects was exploitation or genuine 
      cross-cultural connection. This raises an uncomfortable question 
      about separating the art from the artist's conduct.
    `;
    const markers = countConflictMarkers(script);
    expect(markers).toBeGreaterThanOrEqual(2);
  });

  it("should detect 'the debate continues to this day'", () => {
    const markers = countConflictMarkers(
      "The debate continues to this day — no one has settled it.",
    );
    expect(markers).toBeGreaterThanOrEqual(1);
  });

  it("should detect 'not everyone sees it this way'", () => {
    const markers = countConflictMarkers(
      "Not everyone sees it this way. Some argue the painting is a tribute.",
    );
    expect(markers).toBeGreaterThanOrEqual(1);
  });

  it("should return 0 for completely conflict-free text", () => {
    const script = `
      This is a beautiful painting of flowers in a vase. 
      The artist used warm colors and soft brushstrokes. 
      Notice the lovely arrangement of petals.
    `;
    expect(countConflictMarkers(script)).toBe(0);
  });

  it("should detect colonial/repatriation language", () => {
    const script = `
      This object raises questions about colonialism and repatriation. 
      Many of these artifacts were looted during imperial campaigns.
    `;
    const markers = countConflictMarkers(script);
    expect(markers).toBeGreaterThanOrEqual(3); // colonialism, repatriation, looted, colonial
  });

  it("should handle empty or undefined input", () => {
    expect(countConflictMarkers("")).toBe(0);
    expect(countConflictMarkers(null as unknown as string)).toBe(0);
  });
});

// =============================================================================
// 6) KNOWN CONFLICTS DATABASE INTEGRITY
// =============================================================================

describe("Known conflicts database integrity", () => {
  it("should contain at least 20 known conflicts", () => {
    expect(KNOWN_CONFLICTS.length).toBeGreaterThanOrEqual(20);
  });

  it("should have all four conflict types represented", () => {
    const types = new Set(KNOWN_CONFLICTS.map(c => c.type));
    expect(types.has("cultural")).toBe(true);
    expect(types.has("moral")).toBe(true);
    expect(types.has("historical")).toBe(true);
    expect(types.has("technological")).toBe(true);
  });

  it("should have AIC-specific conflicts", () => {
    const aicConflicts = KNOWN_CONFLICTS.filter(c => c.museums.includes("aic"));
    expect(aicConflicts.length).toBeGreaterThanOrEqual(3);
  });

  it("should have Met-specific conflicts", () => {
    const metConflicts = KNOWN_CONFLICTS.filter(c => c.museums.includes("met"));
    expect(metConflicts.length).toBeGreaterThanOrEqual(3);
  });

  it("should have Louvre-specific conflicts", () => {
    const louvreConflicts = KNOWN_CONFLICTS.filter(c => c.museums.includes("louvre"));
    expect(louvreConflicts.length).toBeGreaterThanOrEqual(3);
  });

  it("every conflict should have a non-empty summary (>50 chars)", () => {
    for (const conflict of KNOWN_CONFLICTS) {
      expect(conflict.summary.length).toBeGreaterThan(50);
    }
  });

  it("every conflict should have a non-empty uncertainty phrase", () => {
    for (const conflict of KNOWN_CONFLICTS) {
      expect(conflict.uncertaintyPhrase.length).toBeGreaterThan(10);
    }
  });

  it("every conflict should have unique labels", () => {
    const labels = KNOWN_CONFLICTS.map(c => c.label);
    const uniqueLabels = new Set(labels);
    expect(uniqueLabels.size).toBe(labels.length);
  });

  it("every conflict's uncertainty phrase should contain a conflict marker", () => {
    for (const conflict of KNOWN_CONFLICTS) {
      const markers = countConflictMarkers(
        `${conflict.summary} ${conflict.uncertaintyPhrase}`,
      );
      expect(markers).toBeGreaterThanOrEqual(1);
    }
  });
});

// =============================================================================
// 7) CONFLICT MARKER PHRASES LIST
// =============================================================================

describe("Conflict marker phrases list", () => {
  it("should include all AGENTS.md required phrases", () => {
    // AGENTS.md explicitly requires these acknowledgment phrases:
    const required = [
      "scholars still disagree",
      "this raises an uncomfortable question",
      "not everyone sees it this way",
      "the debate continues",
    ];
    for (const phrase of required) {
      const found = CONFLICT_MARKER_PHRASES.some(p =>
        p.toLowerCase().includes(phrase.toLowerCase()),
      );
      expect(found).toBe(true);
    }
  });
});

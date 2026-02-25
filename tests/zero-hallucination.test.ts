/**
 * =============================================================================
 * ZERO HALLUCINATION PIPELINE TESTS
 * =============================================================================
 *
 * End-to-end tests for the grounding pipeline:
 *
 *   1. ArtworkFactSheet registration and lookup
 *   2. Claim extraction and classification
 *   3. Claim verification against the fact registry
 *   4. Anti-fabrication rules for data-poor artworks
 *   5. Freshness evaluation and provenance waterfall
 *   6. Confidence scoring and trust badges
 *   7. Tour-level verification (Met = rich data vs data-poor museum)
 *   8. Spoken caveat generation for low-confidence stops
 * =============================================================================
 */

import { describe, it, expect, beforeEach } from "vitest";

import {
  registerFact,
  lookupFact,
  lookupFactByTitle,
  clearAllFacts,
  getMuseumFacts,
  clearMuseumFacts,
  getFactCount,
  extractAndRegisterFacts,
  evaluateFreshness,
  verifyClaimAgainstFacts,
  hasStructuredData,
  hasCuratorialDescription,
  computeDataRichness,
  type ArtworkFactSheet,
} from "@/lib/grounding/artwork-facts";

import {
  extractClaims,
  verifyScript,
  verifyTourScripts,
  generateLowConfidenceCaveat,
} from "@/lib/grounding/claim-verifier";

import {
  getTrustBadge,
} from "@/types/tour";

import {
  evaluateDataFreshness,
} from "@/lib/providers/index";

import type { MuseumData } from "@/lib/providers/types";

// =============================================================================
// FIXTURES
// =============================================================================

function createMetFactSheet(overrides?: Partial<ArtworkFactSheet>): ArtworkFactSheet {
  return {
    artworkId: "met_12345",
    museumId: "met",
    title: "Washington Crossing the Delaware",
    artist: "Emanuel Leutze",
    date: "1851",
    medium: "Oil on canvas",
    dimensions: "378.5 × 647.7 cm",
    galleryLocation: "Gallery 760",
    creditLine: "Gift of John Stewart Kennedy, 1897",
    curatorialDescription:
      "Leutze's monumental painting depicts George Washington's surprise crossing of the " +
      "Delaware River on December 25, 1776, during the American Revolutionary War.",
    culture: "American",
    period: "19th century",
    sourceUrl: "https://collectionapi.metmuseum.org/public/collection/v1/objects/12345",
    lastVerifiedAt: new Date().toISOString(),
    provenance: "museum-verified",
    ...overrides,
  };
}

function createSparseFactSheet(): ArtworkFactSheet {
  return {
    artworkId: "sparse_1",
    museumId: "unknown-museum",
    title: "Untitled Object",
    artist: undefined,
    date: undefined,
    medium: undefined,
    dimensions: undefined,
    galleryLocation: undefined,
    creditLine: undefined,
    curatorialDescription: undefined,
    culture: undefined,
    period: undefined,
    sourceUrl: undefined,
    lastVerifiedAt: new Date().toISOString(),
    provenance: "general-context",
  };
}

function createMuseumData(): MuseumData {
  return {
    id: "met",
    name: "The Metropolitan Museum of Art",
    city: "New York",
    sections: [
      {
        id: "european_paintings",
        name: "European Paintings",
        artworks: [
          {
            id: "met_111",
            title: "Self-Portrait with a Straw Hat",
            artist: "Vincent van Gogh",
            date: "1887",
            medium: "Oil on canvas",
            description: "A vibrant self-portrait from Van Gogh's Parisian period.",
            provenance: "museum-verified",
          },
          {
            id: "met_222",
            title: "The Dance Class",
            artist: "Edgar Degas",
            date: "1874",
            medium: "Oil on canvas",
            description: "Degas captures ballet dancers during a rehearsal in a sunlit studio.",
            provenance: "museum-verified",
          },
        ],
        provenance: "museum-verified",
      },
    ],
    syncMeta: {
      lastSyncedAt: new Date().toISOString(),
      sources: [{ type: "api", name: "Met API" }],
      artworkCount: 2,
      sectionCount: 1,
      isStale: false,
    },
  };
}

// =============================================================================
// TEST SUITES
// =============================================================================

describe("Artwork Fact Registry", () => {
  beforeEach(() => {
    clearAllFacts();
  });

  it("registers and looks up a fact sheet by ID", () => {
    const fact = createMetFactSheet();
    registerFact(fact);

    const found = lookupFact("met", "met_12345");
    expect(found).toBeDefined();
    expect(found!.title).toBe("Washington Crossing the Delaware");
    expect(found!.artist).toBe("Emanuel Leutze");
  });

  it("looks up a fact sheet by title (exact)", () => {
    const fact = createMetFactSheet();
    registerFact(fact);

    const found = lookupFactByTitle("met", "Washington Crossing the Delaware");
    expect(found).toBeDefined();
    expect(found!.artworkId).toBe("met_12345");
  });

  it("looks up a fact sheet by title (case-insensitive)", () => {
    const fact = createMetFactSheet();
    registerFact(fact);

    const found = lookupFactByTitle("met", "washington crossing the delaware");
    expect(found).toBeDefined();
  });

  it("looks up by partial title match", () => {
    const fact = createMetFactSheet();
    registerFact(fact);

    const found = lookupFactByTitle("met", "Washington Crossing");
    expect(found).toBeDefined();
    expect(found!.artworkId).toBe("met_12345");
  });

  it("returns undefined for unknown artwork", () => {
    const found = lookupFact("met", "nonexistent");
    expect(found).toBeUndefined();
  });

  it("clears facts for a specific museum", () => {
    registerFact(createMetFactSheet());
    registerFact(createMetFactSheet({ artworkId: "met_99999", title: "Another Work" }));
    registerFact(createSparseFactSheet());

    expect(getFactCount()).toBe(3);

    const cleared = clearMuseumFacts("met");
    expect(cleared).toBe(2);
    expect(getMuseumFacts("met")).toHaveLength(0);
    expect(getFactCount()).toBe(1);
  });

  it("extracts facts from MuseumData on sync", () => {
    const museumData = createMuseumData();
    const count = extractAndRegisterFacts(museumData);

    expect(count).toBe(2);
    expect(getMuseumFacts("met")).toHaveLength(2);

    const vanGogh = lookupFactByTitle("met", "Self-Portrait with a Straw Hat");
    expect(vanGogh).toBeDefined();
    expect(vanGogh!.artist).toBe("Vincent van Gogh");
    expect(vanGogh!.date).toBe("1887");
    expect(vanGogh!.provenance).toBe("museum-verified");
  });
});

describe("Freshness Evaluation", () => {
  it("marks recent data (<24h) as fresh", () => {
    const fact = createMetFactSheet({
      lastVerifiedAt: new Date().toISOString(),
    });
    const result = evaluateFreshness(fact);
    expect(result.tier).toBe("fresh");
    expect(result.label).toBe("museum-verified");
  });

  it("marks 3-day-old data as recent", () => {
    const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    const fact = createMetFactSheet({
      lastVerifiedAt: threeDaysAgo.toISOString(),
    });
    const result = evaluateFreshness(fact);
    expect(result.tier).toBe("recent");
    expect(result.label).toMatch(/last verified \d+ days? ago/);
  });

  it("marks 10-day-old data as stale", () => {
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000);
    const fact = createMetFactSheet({
      lastVerifiedAt: tenDaysAgo.toISOString(),
    });
    const result = evaluateFreshness(fact);
    expect(result.tier).toBe("stale");
    expect(result.label).toMatch(/may be outdated/);
  });
});

describe("Data Freshness (Provider-Level)", () => {
  it("evaluates fresh provider data (<24h)", () => {
    const result = evaluateDataFreshness(new Date().toISOString());
    expect(result.tier).toBe("fresh");
    expect(result.label).toBe("museum-verified");
  });

  it("evaluates recent provider data (24h-7d)", () => {
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    const result = evaluateDataFreshness(twoDaysAgo);
    expect(result.tier).toBe("recent");
  });

  it("evaluates stale provider data (>7d)", () => {
    const twoWeeksAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
    const result = evaluateDataFreshness(twoWeeksAgo);
    expect(result.tier).toBe("stale");
  });

  it("treats undefined as stale", () => {
    const result = evaluateDataFreshness(undefined);
    expect(result.tier).toBe("stale");
    expect(result.label).toBe("never synced");
  });
});

describe("Claim Extraction", () => {
  it("extracts factual claims with dates", () => {
    const text = "Painted in 1851, this work shows Washington crossing the Delaware. " +
      "It is a beautiful and moving depiction. Notice the dramatic lighting.";
    const claims = extractClaims(text);

    expect(claims.length).toBeGreaterThanOrEqual(2);
    const factual = claims.filter((c) => c.category === "factual");
    expect(factual.length).toBeGreaterThanOrEqual(1);
  });

  it("classifies opinion/emotional language as exempt", () => {
    const text = "I think this is the most beautiful painting in the museum. " +
      "What strikes me most is the incredible sense of movement.";
    const claims = extractClaims(text);

    const factual = claims.filter((c) => c.category === "factual");
    expect(factual.length).toBe(0);
  });

  it("classifies observation prompts as exempt", () => {
    const text = "Notice how the light falls across the canvas. " +
      "Look closely at the brushwork in the lower left corner.";
    const claims = extractClaims(text);

    const factual = claims.filter((c) => c.category === "factual");
    expect(factual.length).toBe(0);
  });

  it("identifies attribution claims", () => {
    const text = "Created by Emanuel Leutze, this monumental canvas took two years to complete.";
    const claims = extractClaims(text);

    const factual = claims.filter((c) => c.category === "factual");
    expect(factual.length).toBeGreaterThanOrEqual(1);
  });
});

describe("Claim Verification", () => {
  beforeEach(() => {
    clearAllFacts();
    registerFact(createMetFactSheet());
  });

  it("verifies factual claims against the registry", () => {
    const script = "Painted in 1851 by Emanuel Leutze, this oil on canvas depicts " +
      "Washington crossing the Delaware River. Notice the dramatic composition.";

    const result = verifyScript(script, "met", "Washington Crossing the Delaware");

    expect(result.verified).toBeGreaterThanOrEqual(1);
    expect(result.passes).toBe(true);
    expect(result.factConfidence).toBeGreaterThan(0);
  });

  it("marks claims as ungrounded when no fact sheet exists", () => {
    const script = "This was painted in 1550 by an unknown Italian master.";

    const result = verifyScript(script, "met", "Nonexistent Painting");

    expect(result.ungrounded).toBeGreaterThanOrEqual(1);
    expect(result.factConfidence).toBe(0);
  });

  it("rejects scripts with >2 ungrounded factual claims", () => {
    const script = "Born in 1816 in Germany, Leutze moved to America in 1825. " +
      "He studied at the Royal Academy in 1840. He won the gold medal in 1843. " +
      "This painting was commissioned by the governor.";

    const result = verifyScript(script, "met", "Washington Crossing the Delaware");

    expect(result.ungrounded).toBeGreaterThan(2);
    expect(result.passes).toBe(false);
    expect(result.rejectionReason).toBeDefined();
  });

  it("exempts emotional and observation language from verification", () => {
    const script = "What a powerful painting. Notice how the light plays across the water. " +
      "I think this is one of the most dramatic scenes in American art.";

    const result = verifyScript(script, "met", "Washington Crossing the Delaware");

    expect(result.exempt).toBeGreaterThanOrEqual(2);
    expect(result.passes).toBe(true);
  });
});

describe("verifyClaimAgainstFacts", () => {
  beforeEach(() => {
    clearAllFacts();
    registerFact(createMetFactSheet());
  });

  it("finds exact match for artist name", () => {
    const match = verifyClaimAgainstFacts("met", "Washington Crossing the Delaware", "Emanuel Leutze");
    expect(match).toBeDefined();
    expect(match!.field).toBe("artist");
  });

  it("finds exact match for date", () => {
    const match = verifyClaimAgainstFacts("met", "Washington Crossing the Delaware", "1851");
    expect(match).toBeDefined();
    expect(match!.field).toBe("date");
  });

  it("finds match for medium", () => {
    const match = verifyClaimAgainstFacts("met", "Washington Crossing the Delaware", "oil on canvas");
    expect(match).toBeDefined();
    expect(match!.field).toBe("medium");
  });

  it("returns undefined for fabricated claims", () => {
    const match = verifyClaimAgainstFacts("met", "Washington Crossing the Delaware", "painted in watercolors");
    expect(match).toBeUndefined();
  });
});

describe("Structured Data Detection", () => {
  beforeEach(() => {
    clearAllFacts();
  });

  it("detects artwork with rich structured data", () => {
    registerFact(createMetFactSheet());
    expect(hasStructuredData("met", "met_12345")).toBe(true);
  });

  it("detects artwork with curatorial description", () => {
    registerFact(createMetFactSheet());
    expect(hasCuratorialDescription("met", "met_12345")).toBe(true);
  });

  it("detects artwork without structured data", () => {
    registerFact(createSparseFactSheet());
    expect(hasStructuredData("unknown-museum", "sparse_1")).toBe(false);
  });

  it("detects artwork without curatorial description", () => {
    registerFact(createSparseFactSheet());
    expect(hasCuratorialDescription("unknown-museum", "sparse_1")).toBe(false);
  });

  it("returns false for unregistered artwork", () => {
    expect(hasStructuredData("met", "nonexistent")).toBe(false);
  });
});

describe("Data Richness Score", () => {
  beforeEach(() => {
    clearAllFacts();
  });

  it("scores rich Met artwork high", () => {
    registerFact(createMetFactSheet());
    const score = computeDataRichness("met", "met_12345");
    expect(score).toBeGreaterThan(0.7);
  });

  it("scores sparse artwork low", () => {
    registerFact(createSparseFactSheet());
    const score = computeDataRichness("unknown-museum", "sparse_1");
    expect(score).toBeLessThan(0.2);
  });

  it("returns 0 for unregistered artwork", () => {
    const score = computeDataRichness("met", "nonexistent");
    expect(score).toBe(0);
  });

  it("penalizes stale data", () => {
    const freshFact = createMetFactSheet();
    registerFact(freshFact);
    const freshScore = computeDataRichness("met", "met_12345");

    clearAllFacts();

    const staleFact = createMetFactSheet({
      lastVerifiedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    });
    registerFact(staleFact);
    const staleScore = computeDataRichness("met", "met_12345");

    expect(staleScore).toBeLessThan(freshScore);
  });
});

describe("Trust Badge", () => {
  it("returns green for high confidence (>0.8)", () => {
    expect(getTrustBadge(0.95)).toBe("green");
    expect(getTrustBadge(0.81)).toBe("green");
  });

  it("returns yellow for medium confidence (0.5-0.8)", () => {
    expect(getTrustBadge(0.5)).toBe("yellow");
    expect(getTrustBadge(0.75)).toBe("yellow");
  });

  it("returns red for low confidence (<0.5)", () => {
    expect(getTrustBadge(0.49)).toBe("red");
    expect(getTrustBadge(0.1)).toBe("red");
    expect(getTrustBadge(0)).toBe("red");
  });

  it("returns red for undefined confidence", () => {
    expect(getTrustBadge(undefined)).toBe("red");
  });
});

describe("Tour-Level Verification", () => {
  beforeEach(() => {
    clearAllFacts();
    // Register rich Met data
    const museumData = createMuseumData();
    extractAndRegisterFacts(museumData);
  });

  it("verifies a Met tour with rich API data scores high", () => {
    const metStops = [
      {
        scriptText: "Van Gogh painted this self-portrait in 1887 using oil on canvas. " +
          "Notice the vibrant brushwork typical of his Parisian period.",
        artworkTitle: "Self-Portrait with a Straw Hat",
      },
      {
        scriptText: "Degas created this oil on canvas in 1874, capturing ballet " +
          "dancers during a rehearsal in a sunlit studio.",
        artworkTitle: "The Dance Class",
      },
    ];

    const result = verifyTourScripts(metStops, "met");

    expect(result.tourFactConfidence).toBeGreaterThan(0.3);
    expect(result.passes).toBe(true);
  });

  it("verifies a data-poor museum tour scores lower", () => {
    const poorStops = [
      {
        scriptText: "This sculpture was created in 1234 by Master Sculptor of Bruges. " +
          "It was commissioned by the Duke of Burgundy in 1230.",
        artworkTitle: "Unknown Sculpture",
      },
      {
        scriptText: "Born in 1180, the anonymous artist spent decades perfecting " +
          "this technique. The medium was revolutionary for its time.",
        artworkTitle: "Mystery Object",
      },
    ];

    const result = verifyTourScripts(poorStops, "unknown-museum");

    expect(result.tourFactConfidence).toBe(0);
    expect(result.totalUngrounded).toBeGreaterThan(0);
  });

  it("confidence scores differ between rich and poor data museums", () => {
    const richStops = [
      {
        scriptText: "Van Gogh painted this self-portrait in 1887.",
        artworkTitle: "Self-Portrait with a Straw Hat",
      },
    ];

    const poorStops = [
      {
        scriptText: "This was made in 1500 by an unknown artist from an unknown place.",
        artworkTitle: "Nonexistent Object",
      },
    ];

    const richResult = verifyTourScripts(richStops, "met");
    const poorResult = verifyTourScripts(poorStops, "unknown-museum");

    expect(richResult.tourFactConfidence).toBeGreaterThan(poorResult.tourFactConfidence);
  });
});

describe("Spoken Caveat Generation", () => {
  it("generates caveat for low confidence (<0.5)", () => {
    const caveat = generateLowConfidenceCaveat(0.3);
    expect(caveat).toBeDefined();
    expect(caveat).toMatch(/museum|label|certain|information/i);
  });

  it("returns undefined for adequate confidence (>=0.5)", () => {
    const caveat = generateLowConfidenceCaveat(0.6);
    expect(caveat).toBeUndefined();
  });

  it("generates Spanish caveat", () => {
    const caveat = generateLowConfidenceCaveat(0.2, "es");
    expect(caveat).toBeDefined();
    expect(caveat).toMatch(/museo/i);
  });
});

describe("Anti-Fabrication: data-poor artwork scripts", () => {
  beforeEach(() => {
    clearAllFacts();
  });

  it("data-poor artwork gets zero fabricated dates in claims", () => {
    // Register a sparse fact sheet (no artist, no date, no medium)
    registerFact(createSparseFactSheet());

    // Script with many fabricated claims — each a separate sentence
    const fabricatedScript =
      "Born in 1450 in Florence, this artist was a genius. " +
      "He died in 1520 after a long career. " +
      "Created by Leonardo da Vinci around 1490. " +
      "Commissioned by the Duke of Milan in 1485.";

    // Extract claims from fabricated script
    const claims = extractClaims(fabricatedScript);
    const factualClaims = claims.filter((c) => c.category === "factual");

    // Multiple fabricated factual claims
    expect(factualClaims.length).toBeGreaterThanOrEqual(3);

    // Verify against sparse fact sheet — should all be ungrounded
    const verification = verifyScript(
      fabricatedScript,
      "unknown-museum",
      "Untitled Object",
    );
    expect(verification.ungrounded).toBeGreaterThan(2);
    expect(verification.passes).toBe(false);
  });

  it("data-rich artwork allows factual claims that match registry", () => {
    registerFact(createMetFactSheet());

    const groundedScript = "This oil on canvas was painted in 1851 by Emanuel Leutze.";

    const verification = verifyScript(
      groundedScript,
      "met",
      "Washington Crossing the Delaware",
    );

    expect(verification.verified).toBeGreaterThanOrEqual(1);
    expect(verification.passes).toBe(true);
  });
});

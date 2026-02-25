/**
 * =============================================================================
 * MUSEUM EXPANSION — Tests for scalable museum onboarding
 * =============================================================================
 *
 * Covers:
 *   1. Auto-discovery correctly identifies museum data sources
 *   2. Smithsonian provider maps to MuseumData correctly
 *   3. IIIF parser handles both v2 and v3 manifests
 *   4. Data sufficiency scoring is calibrated correctly
 *   5. Museum personality influences narration style
 *   6. TIER 3 tours include appropriate disclaimers
 *   7. New providers (V&A, CMA, Harvard) map correctly
 */

import { describe, it, expect } from "vitest";

import {
  autoOnboardMuseum,
  detectKnownAPI,
  detectKnownIIIF,
  detectWikidata,
  computeSufficiencyScore,
  scoreToTier,
  tierToQuality,
  generateSummary,
  getTierDisclaimer,
  type DiscoveredSource,
  type DataTier,
} from "@/lib/onboarding/auto-onboard";

import {
  extractLocalizedLabel,
  extractMetadataField,
  extractImageUrl,
  manifestToArtwork,
  groupArtworksIntoSections,
  detectIIIFVersion,
  extractV2Value,
  extractV2MetadataField,
  v2ManifestToArtwork,
  IIIF_MUSEUMS,
} from "@/lib/providers/iiif-provider";

import {
  getMuseumPersonality,
  personalityInfluencesNarration,
  getMuseumOpening,
  getMuseumClosing,
  getNarrationHints,
  MUSEUM_PERSONALITIES,
} from "@/lib/museum-personality/museum-identity";

import { smithsonianProvider } from "@/lib/providers/smithsonian-provider";
import { vaProvider } from "@/lib/providers/va-provider";
import { cmaProvider } from "@/lib/providers/cma-provider";
import { harvardProvider } from "@/lib/providers/harvard-provider";

// =============================================================================
// 1. AUTO-DISCOVERY — identifies museum data sources
// =============================================================================

describe("Auto-Discovery", () => {
  describe("detectKnownAPI", () => {
    it("detects Art Institute of Chicago", () => {
      const source = detectKnownAPI("Art Institute of Chicago");
      expect(source).not.toBeNull();
      expect(source!.type).toBe("dedicated_api");
      expect(source!.name).toContain("aic");
      expect(source!.confidence).toBeGreaterThanOrEqual(90);
    });

    it("detects The Metropolitan Museum of Art", () => {
      const source = detectKnownAPI("The Metropolitan Museum of Art");
      expect(source).not.toBeNull();
      expect(source!.type).toBe("dedicated_api");
      expect(source!.name).toContain("met");
    });

    it("detects Rijksmuseum", () => {
      const source = detectKnownAPI("Rijksmuseum");
      expect(source).not.toBeNull();
      expect(source!.name).toContain("rijks");
    });

    it("detects Smithsonian", () => {
      const source = detectKnownAPI("Smithsonian American Art Museum");
      expect(source).not.toBeNull();
      expect(source!.name).toContain("smithsonian");
    });

    it("detects Victoria and Albert Museum", () => {
      const source = detectKnownAPI("Victoria and Albert Museum");
      expect(source).not.toBeNull();
      expect(source!.name).toContain("va");
    });

    it("detects Cleveland Museum of Art", () => {
      const source = detectKnownAPI("Cleveland Museum of Art");
      expect(source).not.toBeNull();
      expect(source!.name).toContain("cma");
    });

    it("detects Harvard Art Museums", () => {
      const source = detectKnownAPI("Harvard Art Museums");
      expect(source).not.toBeNull();
      expect(source!.name).toContain("harvard");
    });

    it("returns null for unknown museums", () => {
      const source = detectKnownAPI("Small Town Art Gallery");
      expect(source).toBeNull();
    });
  });

  describe("detectKnownIIIF", () => {
    it("detects National Gallery London IIIF", () => {
      const source = detectKnownIIIF("National Gallery London");
      expect(source).not.toBeNull();
      expect(source!.type).toBe("iiif_manifest");
    });

    it("detects Yale University Art Gallery IIIF", () => {
      const source = detectKnownIIIF("Yale University Art Gallery");
      expect(source).not.toBeNull();
      expect(source!.type).toBe("iiif_manifest");
    });

    it("detects Getty Museum IIIF", () => {
      const source = detectKnownIIIF("Getty Museum");
      expect(source).not.toBeNull();
    });

    it("returns null for museums without known IIIF", () => {
      const source = detectKnownIIIF("Louvre");
      expect(source).toBeNull();
    });
  });

  describe("detectWikidata", () => {
    it("gives higher confidence to museums with 'museum' in name", () => {
      const museumSource = detectWikidata("Boston Museum of Fine Arts");
      const unknownSource = detectWikidata("Random Place");
      expect(museumSource.confidence).toBeGreaterThan(unknownSource.confidence);
    });

    it("always returns a source (Wikidata is always available)", () => {
      const source = detectWikidata("anything");
      expect(source.type).toBe("wikidata");
    });
  });

  describe("autoOnboardMuseum (full pipeline)", () => {
    it("discovers TIER 1 sources for Met", () => {
      const result = autoOnboardMuseum("The Metropolitan Museum of Art", "New York");
      expect(result.tier).toBe(1);
      expect(result.sufficiencyScore).toBeGreaterThanOrEqual(80);
      expect(result.canAutoOnboard).toBe(true);
      expect(result.qualityEstimate).toBe("rich");
      expect(result.sources.some((s) => s.type === "dedicated_api")).toBe(true);
    });

    it("discovers TIER 2 sources for Yale Art Gallery", () => {
      const result = autoOnboardMuseum("Yale University Art Gallery", "New Haven");
      expect(result.tier).toBeLessThanOrEqual(2);
      expect(result.sufficiencyScore).toBeGreaterThanOrEqual(50);
      expect(result.sources.some((s) => s.type === "iiif_manifest")).toBe(true);
    });

    it("discovers TIER 3 for museums with only Wikidata", () => {
      const result = autoOnboardMuseum("Musée Rodin", "Paris");
      expect(result.tier).toBeGreaterThanOrEqual(3);
      expect(result.canAutoOnboard).toBe(false);
    });

    it("discovers TIER 4 for completely unknown venues", () => {
      const result = autoOnboardMuseum("Joe's Art Shack", "Nowhere");
      expect(result.tier).toBe(4);
      expect(result.qualityEstimate).toBe("insufficient");
      expect(result.canAutoOnboard).toBe(false);
    });

    it("includes discovery duration", () => {
      const result = autoOnboardMuseum("AIC", "Chicago");
      expect(result.discoveryDurationMs).toBeGreaterThanOrEqual(0);
    });
  });
});

// =============================================================================
// 2. SUFFICIENCY SCORING — correct calibration
// =============================================================================

describe("Data Sufficiency Scoring", () => {
  it("scores API + IIIF + Wikidata at 100 (capped)", () => {
    const sources: DiscoveredSource[] = [
      { type: "dedicated_api", name: "test", confidence: 95 },
      { type: "iiif_manifest", name: "test", confidence: 80 },
      { type: "wikidata", name: "test", confidence: 60 },
    ];
    expect(computeSufficiencyScore(sources)).toBe(100);
  });

  it("scores API + Wikidata at 85 (TIER 1)", () => {
    const sources: DiscoveredSource[] = [
      { type: "dedicated_api", name: "test", confidence: 95 },
      { type: "wikidata", name: "test", confidence: 60 },
    ];
    expect(computeSufficiencyScore(sources)).toBe(85);
  });

  it("scores IIIF + Wikidata at 55 (TIER 2)", () => {
    const sources: DiscoveredSource[] = [
      { type: "iiif_manifest", name: "test", confidence: 80 },
      { type: "wikidata", name: "test", confidence: 60 },
    ];
    expect(computeSufficiencyScore(sources)).toBe(55);
  });

  it("scores Wikidata-only (well-known museum) at 35", () => {
    const sources: DiscoveredSource[] = [
      { type: "wikidata", name: "test", confidence: 60 },
    ];
    expect(computeSufficiencyScore(sources)).toBe(35);
  });

  it("scores low-confidence Wikidata-only at 0", () => {
    const sources: DiscoveredSource[] = [
      { type: "wikidata", name: "test", confidence: 25 },
    ];
    expect(computeSufficiencyScore(sources)).toBe(0);
  });

  describe("scoreToTier", () => {
    const cases: Array<[number, DataTier]> = [
      [100, 1], [80, 1], [79, 2], [50, 2],
      [49, 3], [30, 3], [29, 4], [0, 4],
    ];

    for (const [score, expectedTier] of cases) {
      it(`maps score ${score} to TIER ${expectedTier}`, () => {
        expect(scoreToTier(score)).toBe(expectedTier);
      });
    }
  });

  describe("tierToQuality", () => {
    it("maps all tiers correctly", () => {
      expect(tierToQuality(1)).toBe("rich");
      expect(tierToQuality(2)).toBe("good");
      expect(tierToQuality(3)).toBe("basic");
      expect(tierToQuality(4)).toBe("insufficient");
    });
  });

  describe("generateSummary", () => {
    it("generates optimistic summary for TIER 1", () => {
      const summary = generateSummary("The Met", 1, [
        { type: "dedicated_api", name: "Met API", confidence: 95 },
      ]);
      expect(summary).toContain("Great news");
      expect(summary).toContain("dedicated collection API");
    });

    it("generates cautious summary for TIER 3", () => {
      const summary = generateSummary("Musée Rodin", 3, [
        { type: "wikidata", name: "Wikidata", confidence: 60 },
      ]);
      expect(summary).toContain("limited data");
      expect(summary).toContain("disclaimers");
    });

    it("generates decline summary for TIER 4", () => {
      const summary = generateSummary("Unknown Place", 4, []);
      expect(summary).toContain("don't have enough");
    });
  });
});

// =============================================================================
// 3. SMITHSONIAN PROVIDER — maps to MuseumData
// =============================================================================

describe("Smithsonian Provider", () => {
  it("has correct provider ID and name", () => {
    expect(smithsonianProvider.id).toBe("smithsonian");
    expect(smithsonianProvider.name).toContain("Smithsonian");
  });

  it("supports multiple museum IDs", () => {
    expect(smithsonianProvider.supportedMuseums).toContain("smithsonian");
    expect(smithsonianProvider.supportedMuseums).toContain("saam");
    expect(smithsonianProvider.supportedMuseums).toContain("hirshhorn");
  });

  it("resolves Smithsonian searches", async () => {
    const result = await smithsonianProvider.resolve("smithsonian");
    expect(result.success).toBe(true);
    expect(result.museums.length).toBeGreaterThan(0);
    expect(result.museums[0].provenance).toBe("museum-verified");
  });

  it("returns empty for unrelated queries", async () => {
    const result = await smithsonianProvider.resolve("louvre paris");
    expect(result.success).toBe(true);
    expect(result.museums).toHaveLength(0);
  });

  it("rejects sync for unsupported museum ID", async () => {
    const result = await smithsonianProvider.sync("louvre");
    expect(result.success).toBe(false);
    expect(result.error).toContain("does not handle");
  });
});

// =============================================================================
// 4. V&A PROVIDER — maps to MuseumData
// =============================================================================

describe("V&A Provider", () => {
  it("has correct provider ID", () => {
    expect(vaProvider.id).toBe("va");
    expect(vaProvider.supportedMuseums).toContain("v-and-a");
  });

  it("resolves V&A searches", async () => {
    const result = await vaProvider.resolve("victoria albert");
    expect(result.success).toBe(true);
    expect(result.museums.length).toBeGreaterThan(0);
    expect(result.museums[0].id).toBe("v-and-a");
  });

  it("resolves V&A abbreviation", async () => {
    const result = await vaProvider.resolve("V&A");
    expect(result.success).toBe(true);
    expect(result.museums.length).toBeGreaterThan(0);
  });

  it("rejects sync for wrong museum", async () => {
    const result = await vaProvider.sync("met");
    expect(result.success).toBe(false);
  });
});

// =============================================================================
// 5. CMA PROVIDER — maps to MuseumData
// =============================================================================

describe("CMA Provider", () => {
  it("has correct provider ID", () => {
    expect(cmaProvider.id).toBe("cma");
    expect(cmaProvider.supportedMuseums).toContain("cleveland-museum");
  });

  it("resolves Cleveland searches", async () => {
    const result = await cmaProvider.resolve("cleveland art");
    expect(result.success).toBe(true);
    expect(result.museums.length).toBeGreaterThan(0);
    expect(result.museums[0].id).toBe("cleveland-museum");
  });

  it("rejects sync for wrong museum", async () => {
    const result = await cmaProvider.sync("rijks");
    expect(result.success).toBe(false);
  });
});

// =============================================================================
// 6. HARVARD PROVIDER — maps to MuseumData
// =============================================================================

describe("Harvard Provider", () => {
  it("has correct provider ID", () => {
    expect(harvardProvider.id).toBe("harvard");
    expect(harvardProvider.supportedMuseums).toContain("harvard-art");
  });

  it("resolves Harvard searches", async () => {
    const result = await harvardProvider.resolve("harvard art");
    expect(result.success).toBe(true);
    expect(result.museums.length).toBeGreaterThan(0);
    expect(result.museums[0].id).toBe("harvard-art");
  });

  it("resolves Fogg Museum search (alias)", async () => {
    const result = await harvardProvider.resolve("Fogg Museum");
    expect(result.success).toBe(true);
    expect(result.museums.length).toBeGreaterThan(0);
  });

  it("fails sync without API key", async () => {
    const result = await harvardProvider.sync("harvard-art");
    expect(result.success).toBe(false);
    expect(result.error).toContain("API_KEY");
  });
});

// =============================================================================
// 7. IIIF PARSER — handles v2 and v3 manifests
// =============================================================================

describe("IIIF Parser", () => {
  describe("version detection", () => {
    it("detects v3 from @context", () => {
      const doc = { "@context": "http://iiif.io/api/presentation/3/context.json", type: "Manifest" };
      expect(detectIIIFVersion(doc)).toBe("v3");
    });

    it("detects v2 from @context", () => {
      const doc = { "@context": "http://iiif.io/api/presentation/2/context.json", "@type": "sc:Manifest" };
      expect(detectIIIFVersion(doc)).toBe("v2");
    });

    it("detects v3 from type field", () => {
      const doc = { type: "Collection" };
      expect(detectIIIFVersion(doc)).toBe("v3");
    });

    it("detects v2 from @type field", () => {
      const doc = { "@type": "sc:Collection" };
      expect(detectIIIFVersion(doc)).toBe("v2");
    });

    it("returns unknown for ambiguous documents", () => {
      const doc = { id: "something", label: "test" };
      expect(detectIIIFVersion(doc)).toBe("unknown");
    });

    it("detects v3 from array @context", () => {
      const doc = {
        "@context": [
          "http://www.w3.org/ns/anno.jsonld",
          "http://iiif.io/api/presentation/3/context.json",
        ],
        type: "Manifest",
      };
      expect(detectIIIFVersion(doc)).toBe("v3");
    });
  });

  describe("v3 label extraction", () => {
    it("extracts English label", () => {
      const label = extractLocalizedLabel({ en: ["Water Lilies"] });
      expect(label).toBe("Water Lilies");
    });

    it("falls back to first language", () => {
      const label = extractLocalizedLabel({ fr: ["Les Nymphéas"] });
      expect(label).toBe("Les Nymphéas");
    });

    it("joins multiple values", () => {
      const label = extractLocalizedLabel({ en: ["Part 1", "Part 2"] });
      expect(label).toBe("Part 1; Part 2");
    });

    it("returns empty for undefined", () => {
      expect(extractLocalizedLabel(undefined)).toBe("");
    });
  });

  describe("v3 metadata extraction", () => {
    it("extracts artist field", () => {
      const metadata = [
        { label: { en: ["Artist"] }, value: { en: ["Claude Monet"] } },
        { label: { en: ["Date"] }, value: { en: ["1906"] } },
      ];
      const artist = extractMetadataField(metadata, "artist", "creator");
      expect(artist).toBe("Claude Monet");
    });

    it("returns undefined for missing fields", () => {
      const metadata = [
        { label: { en: ["Title"] }, value: { en: ["Test"] } },
      ];
      expect(extractMetadataField(metadata, "artist")).toBeUndefined();
    });
  });

  describe("v3 manifest to artwork", () => {
    it("maps a complete v3 manifest", () => {
      const manifest = {
        id: "https://example.org/manifest/1",
        type: "Manifest" as const,
        label: { en: ["Starry Night"] },
        summary: { en: ["A famous painting"] },
        metadata: [
          { label: { en: ["Artist"] }, value: { en: ["Vincent van Gogh"] } },
          { label: { en: ["Date"] }, value: { en: ["1889"] } },
          { label: { en: ["Medium"] }, value: { en: ["Oil on canvas"] } },
        ],
        items: [],
      };

      const artwork = manifestToArtwork(manifest);
      expect(artwork.title).toBe("Starry Night");
      expect(artwork.artist).toBe("Vincent van Gogh");
      expect(artwork.date).toBe("1889");
      expect(artwork.medium).toBe("Oil on canvas");
      expect(artwork.description).toBe("A famous painting");
      expect(artwork.provenance).toBe("web-sourced");
    });
  });

  describe("v2 value extraction", () => {
    it("extracts plain strings", () => {
      expect(extractV2Value("Hello")).toBe("Hello");
    });

    it("extracts from @value objects", () => {
      expect(extractV2Value({ "@value": "World" })).toBe("World");
    });

    it("extracts from arrays", () => {
      expect(extractV2Value(["First", "Second"])).toBe("First");
    });

    it("handles localized v2 values", () => {
      expect(extractV2Value({ en: ["English Label"] })).toBe("English Label");
    });
  });

  describe("v2 metadata extraction", () => {
    it("extracts fields from v2 metadata", () => {
      const metadata = [
        { label: "Artist", value: "Rembrandt" },
        { label: "Date", value: "1642" },
      ];
      expect(extractV2MetadataField(metadata, "artist")).toBe("Rembrandt");
      expect(extractV2MetadataField(metadata, "date")).toBe("1642");
    });

    it("returns undefined for missing fields", () => {
      const metadata = [{ label: "Title", value: "Test" }];
      expect(extractV2MetadataField(metadata, "artist")).toBeUndefined();
    });
  });

  describe("v2 manifest to artwork", () => {
    it("maps a v2 manifest correctly", () => {
      const manifest = {
        "@id": "https://example.org/manifest/2",
        "@type": "sc:Manifest" as const,
        label: "The Night Watch",
        description: "A militia company portrait",
        metadata: [
          { label: "Artist", value: "Rembrandt van Rijn" },
          { label: "Date", value: "1642" },
          { label: "Medium", value: "Oil on canvas" },
          { label: "Department", value: "European Paintings" },
        ],
        sequences: [{
          "@id": "https://example.org/seq/1",
          "@type": "sc:Sequence" as const,
          canvases: [{
            "@id": "https://example.org/canvas/1",
            "@type": "sc:Canvas" as const,
            label: "Night Watch",
            images: [{
              "@id": "https://example.org/anno/1",
              "@type": "oa:Annotation" as const,
              motivation: "sc:painting",
              resource: {
                "@id": "https://example.org/image/1.jpg",
                "@type": "dctypes:Image",
                service: {
                  "@id": "https://example.org/iiif/image/1",
                  profile: "http://iiif.io/api/image/2/level2.json",
                },
              },
              on: "https://example.org/canvas/1",
            }],
          }],
        }],
      };

      const artwork = v2ManifestToArtwork(manifest);
      expect(artwork.title).toBe("The Night Watch");
      expect(artwork.artist).toBe("Rembrandt van Rijn");
      expect(artwork.date).toBe("1642");
      expect(artwork.medium).toBe("Oil on canvas");
      expect(artwork.galleryTitle).toBe("European Paintings");
      expect(artwork.imageUrl).toContain("example.org/iiif/image/1");
      expect(artwork.provenance).toBe("web-sourced");
    });
  });

  describe("groupArtworksIntoSections", () => {
    it("groups artworks by gallery title", () => {
      const artworks = [
        { id: "1", title: "A", galleryTitle: "European", provenance: "web-sourced" as const },
        { id: "2", title: "B", galleryTitle: "Asian", provenance: "web-sourced" as const },
        { id: "3", title: "C", galleryTitle: "European", provenance: "web-sourced" as const },
      ];
      const sections = groupArtworksIntoSections(artworks);
      expect(sections).toHaveLength(2);

      const european = sections.find((s) => s.name === "European");
      expect(european).toBeDefined();
      expect(european!.artworks).toHaveLength(2);
    });

    it("puts ungrouped artworks in General Collection", () => {
      const artworks = [
        { id: "1", title: "A", provenance: "web-sourced" as const },
      ];
      const sections = groupArtworksIntoSections(artworks);
      expect(sections[0].name).toBe("General Collection");
    });
  });

  describe("IIIF museum config", () => {
    it("includes new museums (National Gallery, Getty, Bodleian)", () => {
      const ids = IIIF_MUSEUMS.map((m) => m.id);
      expect(ids).toContain("national-gallery");
      expect(ids).toContain("getty");
      expect(ids).toContain("bodleian");
      expect(ids).toContain("princeton-art");
    });

    it("all configs have required fields", () => {
      for (const config of IIIF_MUSEUMS) {
        expect(config.id).toBeTruthy();
        expect(config.name).toBeTruthy();
        expect(config.city).toBeTruthy();
        expect(config.iiifCollectionUrl).toMatch(/^https?:\/\//);
      }
    });
  });
});

// =============================================================================
// 8. MUSEUM PERSONALITY — influences narration
// =============================================================================

describe("Museum Personality", () => {
  describe("known personalities", () => {
    it("has personality for The Met", () => {
      const personality = getMuseumPersonality("met");
      expect(personality.tagline).toContain("encyclopedic");
      expect(personality.narrationStyle).toBe("treasure_hunt");
      expect(personality.vibes).toContain("encyclopedic");
    });

    it("has personality for AIC", () => {
      const personality = getMuseumPersonality("aic");
      expect(personality.tagline).toContain("curated");
      expect(personality.narrationStyle).toBe("curated_walk");
    });

    it("has personality for Rijksmuseum", () => {
      const personality = getMuseumPersonality("rijks");
      expect(personality.tagline).toContain("Dutch pride");
      expect(personality.narrationStyle).toBe("dramatic_reveal");
    });

    it("has personality for MoMA", () => {
      const personality = getMuseumPersonality("moma");
      expect(personality.tagline).toContain("provocative");
      expect(personality.narrationStyle).toBe("challenge_assumptions");
    });

    it("has personality for Smithsonian", () => {
      const personality = getMuseumPersonality("smithsonian");
      expect(personality.tagline).toContain("patriotic");
      expect(personality.vibes).toContain("patriotic");
    });

    it("has personality for V&A", () => {
      const personality = getMuseumPersonality("v-and-a");
      expect(personality.tagline).toContain("design");
    });

    it("has personality for Cleveland Museum", () => {
      const personality = getMuseumPersonality("cleveland-museum");
      expect(personality.tagline).toContain("free");
      expect(personality.vibes).toContain("democratic");
    });

    it("has personality for Harvard", () => {
      const personality = getMuseumPersonality("harvard-art");
      expect(personality.tagline).toContain("research");
      expect(personality.narrationStyle).toBe("scholarly_discourse");
    });

    it("has personality for Louvre", () => {
      const personality = getMuseumPersonality("louvre");
      expect(personality.tagline).toContain("monumental");
    });
  });

  describe("personality influences narration", () => {
    it("Met narration uses treasure-hunt vocabulary", () => {
      const personality = getMuseumPersonality("met");
      expect(personalityInfluencesNarration(personality, "Let me show you a hidden treasure from ancient Egypt")).toBe(true);
    });

    it("AIC narration uses curatorial vocabulary", () => {
      const personality = getMuseumPersonality("aic");
      expect(personalityInfluencesNarration(personality, "Notice how the light falls intentionally on this piece")).toBe(true);
    });

    it("Rijks narration uses Dutch Masters vocabulary", () => {
      const personality = getMuseumPersonality("rijks");
      expect(personalityInfluencesNarration(personality, "Look closer at the Dutch masters' use of golden light")).toBe(true);
    });

    it("MoMA narration uses provocative vocabulary", () => {
      const personality = getMuseumPersonality("moma");
      expect(personalityInfluencesNarration(personality, "This piece challenged everything we knew about art")).toBe(true);
    });

    it("non-matching text returns false", () => {
      const personality = getMuseumPersonality("met");
      expect(personalityInfluencesNarration(personality, "plain boring text about nothing")).toBe(false);
    });
  });

  describe("opening hooks", () => {
    it("Met opening mentions labyrinth", () => {
      const opening = getMuseumOpening("met");
      expect(opening).toContain("labyrinth");
    });

    it("AIC opening mentions curators", () => {
      const opening = getMuseumOpening("aic");
      expect(opening).toContain("curators");
    });

    it("MoMA opening mentions uncomfortable", () => {
      const opening = getMuseumOpening("moma");
      expect(opening).toContain("uncomfortable");
    });

    it("every personality has a non-empty opening", () => {
      for (const [id] of Object.entries(MUSEUM_PERSONALITIES)) {
        const opening = getMuseumOpening(id);
        expect(opening.length).toBeGreaterThan(50);
      }
    });
  });

  describe("closing reflections", () => {
    it("Met closing mentions time machine", () => {
      const closing = getMuseumClosing("met");
      expect(closing).toContain("time machine");
    });

    it("every personality has a non-empty closing", () => {
      for (const [id] of Object.entries(MUSEUM_PERSONALITIES)) {
        const closing = getMuseumClosing(id);
        expect(closing.length).toBeGreaterThan(50);
      }
    });
  });

  describe("generic personality fallback", () => {
    it("generates personality for unknown museums", () => {
      const personality = getMuseumPersonality("some-unknown-museum");
      expect(personality.museumId).toBe("some-unknown-museum");
      expect(personality.openingHook.length).toBeGreaterThan(0);
      expect(personality.closingReflection.length).toBeGreaterThan(0);
      expect(personality.vibes).toContain("contemplative");
    });

    it("generic personality includes museum name", () => {
      const personality = getMuseumPersonality("national-gallery");
      expect(personality.openingHook).toContain("National Gallery");
    });
  });

  describe("narration hints", () => {
    it("returns style, vibes, emphasis, vocabulary", () => {
      const hints = getNarrationHints("met");
      expect(hints.style).toBe("treasure_hunt");
      expect(hints.vibes).toContain("encyclopedic");
      expect(hints.emphasis.length).toBeGreaterThan(0);
      expect(hints.vocabulary.length).toBeGreaterThan(0);
    });
  });
});

// =============================================================================
// 9. TIER 3 DISCLAIMERS — tours include appropriate warnings
// =============================================================================

describe("Tier Disclaimers", () => {
  it("TIER 1 has no disclaimer", () => {
    expect(getTierDisclaimer(1, "The Met")).toBeNull();
  });

  it("TIER 2 has no disclaimer", () => {
    expect(getTierDisclaimer(2, "Getty")).toBeNull();
  });

  it("TIER 3 disclaimer mentions limited information", () => {
    const disclaimer = getTierDisclaimer(3, "Musée Rodin");
    expect(disclaimer).not.toBeNull();
    expect(disclaimer).toContain("Musée Rodin");
    expect(disclaimer).toContain("same depth");
    expect(disclaimer).toContain("museum's own guides");
  });

  it("TIER 4 disclaimer advises against tour", () => {
    const disclaimer = getTierDisclaimer(4, "Unknown Gallery");
    expect(disclaimer).not.toBeNull();
    expect(disclaimer).toContain("don't have enough");
    expect(disclaimer).toContain("Unknown Gallery");
  });

  it("TIER 3 disclaimer is conversational, not robotic", () => {
    const disclaimer = getTierDisclaimer(3, "Test Museum");
    expect(disclaimer).not.toBeNull();
    expect(disclaimer).toContain("I should be upfront");
  });
});

// =============================================================================
// 10. INTEGRATION — end-to-end onboarding flow
// =============================================================================

describe("Integration: End-to-End Onboarding", () => {
  it("AIC goes through full discovery and gets TIER 1", () => {
    const result = autoOnboardMuseum("Art Institute of Chicago", "Chicago");
    expect(result.tier).toBe(1);
    expect(result.sources.length).toBeGreaterThanOrEqual(2);

    const apiSource = result.sources.find((s) => s.type === "dedicated_api");
    expect(apiSource).toBeDefined();
    expect(apiSource!.confidence).toBeGreaterThanOrEqual(90);

    const wikiSource = result.sources.find((s) => s.type === "wikidata");
    expect(wikiSource).toBeDefined();

    expect(result.summary).toContain("dedicated collection API");
  });

  it("Smithsonian gets TIER 1 with high sufficiency", () => {
    const result = autoOnboardMuseum("Smithsonian American Art Museum", "Washington D.C.");
    expect(result.tier).toBe(1);
    expect(result.sufficiencyScore).toBeGreaterThanOrEqual(80);
  });

  it("V&A gets TIER 1", () => {
    const result = autoOnboardMuseum("Victoria and Albert Museum", "London");
    expect(result.tier).toBe(1);
    expect(result.canAutoOnboard).toBe(true);
  });

  it("Cleveland Museum gets TIER 1", () => {
    const result = autoOnboardMuseum("Cleveland Museum of Art", "Cleveland");
    expect(result.tier).toBe(1);
  });

  it("Harvard gets TIER 1", () => {
    const result = autoOnboardMuseum("Harvard Art Museums", "Cambridge");
    expect(result.tier).toBe(1);
  });

  it("Getty gets TIER 2 (IIIF only)", () => {
    const result = autoOnboardMuseum("Getty Museum", "Los Angeles");
    expect(result.tier).toBeLessThanOrEqual(2);
    expect(result.sources.some((s) => s.type === "iiif_manifest")).toBe(true);
  });

  it("small unknown gallery gets TIER 4 with appropriate message", () => {
    const result = autoOnboardMuseum("Bob's Garage Art", "Nowheresville");
    expect(result.tier).toBe(4);
    expect(result.qualityEstimate).toBe("insufficient");
    expect(result.summary).toContain("don't have enough");

    const disclaimer = getTierDisclaimer(result.tier, result.museumName);
    expect(disclaimer).not.toBeNull();
  });

  it("each tier maps to correct quality and onboard flag", () => {
    const tier1 = autoOnboardMuseum("The Metropolitan Museum of Art", "New York");
    expect(tier1.qualityEstimate).toBe("rich");
    expect(tier1.canAutoOnboard).toBe(true);

    const tier4 = autoOnboardMuseum("Unknown Place", "Nowhere");
    expect(tier4.qualityEstimate).toBe("insufficient");
    expect(tier4.canAutoOnboard).toBe(false);
  });
});

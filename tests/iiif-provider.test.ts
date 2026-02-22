/**
 * =============================================================================
 * IIIF Provider Tests
 * =============================================================================
 *
 * Validates the IIIF Presentation API 3.0 provider implementation:
 *   - Localized label extraction
 *   - Metadata field extraction
 *   - Image URL extraction from canvases and thumbnails
 *   - Manifest-to-MuseumArtwork mapping
 *   - Section grouping by gallery/department
 *   - Full collection parsing with nested sub-collections
 *   - Provider registration and configuration
 *   - NGA and Yale Art Gallery integration
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  extractLocalizedLabel,
  extractMetadataField,
  extractImageUrl,
  manifestToArtwork,
  groupArtworksIntoSections,
  parseIIIFToMuseumData,
  createIIIFMuseumProvider,
  registerIIIFMuseum,
  IIIF_MUSEUMS,
  getIIIFProvider,
  iiifProviders,
  type IIIFMuseumConfig,
} from "@/lib/providers/iiif-provider";
import type { MuseumArtwork } from "@/lib/providers/types";

// =============================================================================
// TEST FIXTURES — IIIF 3.0 structures
// =============================================================================

/** Minimal IIIF Presentation 3.0 Manifest for a painting */
function makeManifest(overrides: Record<string, unknown> = {}) {
  return {
    id: "https://manifests.collections.yale.edu/yuag/obj/12345",
    type: "Manifest" as const,
    label: { en: ["Starry Night Over the Rhône"] },
    summary: {
      en: [
        "A luminous night scene painted along the banks of the Rhône in Arles. " +
          "Van Gogh captures starlight reflecting on water with bold impasto strokes.",
      ],
    },
    metadata: [
      { label: { en: ["Artist"] }, value: { en: ["Vincent van Gogh"] } },
      { label: { en: ["Date"] }, value: { en: ["1888"] } },
      { label: { en: ["Medium"] }, value: { en: ["Oil on canvas"] } },
      { label: { en: ["Department"] }, value: { en: ["European Art"] } },
      {
        label: { en: ["Dimensions"] },
        value: { en: ["72.5 × 92 cm (28.5 × 36.2 in.)"] },
      },
      {
        label: { en: ["Accession Number"] },
        value: { en: ["1999.325"] },
      },
    ],
    thumbnail: [
      {
        id: "https://images.collections.yale.edu/iiif/2/yuag:12345/full/200,/0/default.jpg",
        type: "Image" as const,
        service: [
          {
            id: "https://images.collections.yale.edu/iiif/2/yuag:12345",
            type: "ImageService3",
            profile: "level2",
          },
        ],
      },
    ],
    items: [
      {
        id: "https://manifests.collections.yale.edu/yuag/obj/12345/canvas/1",
        type: "Canvas" as const,
        width: 6000,
        height: 4800,
        items: [
          {
            id: "https://manifests.collections.yale.edu/yuag/obj/12345/canvas/1/page",
            type: "AnnotationPage" as const,
            items: [
              {
                id: "https://manifests.collections.yale.edu/yuag/obj/12345/canvas/1/page/1",
                type: "Annotation" as const,
                motivation: "painting",
                body: {
                  id: "https://images.collections.yale.edu/iiif/2/yuag:12345/full/843,/0/default.jpg",
                  type: "Image",
                  format: "image/jpeg",
                  service: [
                    {
                      id: "https://images.collections.yale.edu/iiif/2/yuag:12345",
                      type: "ImageService3",
                      profile: "level2",
                    },
                  ],
                },
                target:
                  "https://manifests.collections.yale.edu/yuag/obj/12345/canvas/1",
              },
            ],
          },
        ],
      },
    ],
    structures: [
      {
        id: "https://manifests.collections.yale.edu/yuag/range/gallery-201",
        type: "Range" as const,
        label: { en: ["Gallery 201 — Impressionism"] },
        items: [
          {
            id: "https://manifests.collections.yale.edu/yuag/obj/12345/canvas/1",
            type: "Canvas",
          },
        ],
      },
    ],
    partOf: [
      {
        id: "https://manifests.collections.yale.edu/yuag/collection/european-art",
        type: "Collection",
        label: { en: ["European Art"] },
      },
    ],
    seeAlso: [
      {
        id: "https://artgallery.yale.edu/collections/objects/12345",
        type: "Dataset",
        label: { en: ["Object record on Yale Art Gallery website"] },
        format: "text/html",
      },
    ],
    ...overrides,
  };
}

/** Generate multiple manifests across departments */
function makeYaleCollection() {
  const departments = [
    "European Art",
    "American Art",
    "Asian Art",
    "African Art",
    "Ancient Art",
    "Modern & Contemporary",
  ];

  const manifests = [];
  let objId = 100000;

  for (const dept of departments) {
    for (let i = 0; i < 3; i++) {
      objId++;
      manifests.push(
        makeManifest({
          id: `https://manifests.collections.yale.edu/yuag/obj/${objId}`,
          label: { en: [`Artwork ${objId} from ${dept}`] },
          metadata: [
            { label: { en: ["Artist"] }, value: { en: [`Artist ${i + 1}`] } },
            { label: { en: ["Date"] }, value: { en: [`${1800 + i * 50}`] } },
            { label: { en: ["Medium"] }, value: { en: ["Oil on canvas"] } },
            { label: { en: ["Department"] }, value: { en: [dept] } },
          ],
          partOf: [
            {
              id: `https://manifests.collections.yale.edu/yuag/collection/${dept.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
              type: "Collection",
              label: { en: [dept] },
            },
          ],
          structures: [],
        }),
      );
    }
  }

  return {
    collection: {
      id: "https://manifests.collections.yale.edu/yuag/collection/top",
      type: "Collection" as const,
      label: { en: ["Yale University Art Gallery"] },
      items: manifests.map((m) => ({
        id: m.id,
        type: "Manifest" as const,
        label: m.label,
      })),
    },
    manifests,
  };
}

// =============================================================================
// extractLocalizedLabel
// =============================================================================

describe("extractLocalizedLabel", () => {
  it("returns empty string for undefined", () => {
    expect(extractLocalizedLabel(undefined)).toBe("");
  });

  it("returns empty string for empty object", () => {
    expect(extractLocalizedLabel({})).toBe("");
  });

  it("extracts English label first", () => {
    const value = { en: ["Hello"], fr: ["Bonjour"] };
    expect(extractLocalizedLabel(value)).toBe("Hello");
  });

  it("falls back to en-US", () => {
    const value = { "en-US": ["Color"], fr: ["Couleur"] };
    expect(extractLocalizedLabel(value)).toBe("Color");
  });

  it("falls back to en-GB", () => {
    const value = { "en-GB": ["Colour"] };
    expect(extractLocalizedLabel(value)).toBe("Colour");
  });

  it('falls back to "none" language key', () => {
    const value = { none: ["Untitled Work"] };
    expect(extractLocalizedLabel(value)).toBe("Untitled Work");
  });

  it("falls back to first available language", () => {
    const value = { ja: ["日本語タイトル"] };
    expect(extractLocalizedLabel(value)).toBe("日本語タイトル");
  });

  it("joins multiple values with semicolon", () => {
    const value = { en: ["Part One", "Part Two"] };
    expect(extractLocalizedLabel(value)).toBe("Part One; Part Two");
  });
});

// =============================================================================
// extractMetadataField
// =============================================================================

describe("extractMetadataField", () => {
  const metadata = [
    { label: { en: ["Artist"] }, value: { en: ["Claude Monet"] } },
    { label: { en: ["Date Created"] }, value: { en: ["1872"] } },
    { label: { en: ["Medium"] }, value: { en: ["Oil on canvas"] } },
    { label: { en: ["Department"] }, value: { en: ["Impressionism"] } },
  ];

  it("returns undefined for no metadata", () => {
    expect(extractMetadataField(undefined, "Artist")).toBeUndefined();
  });

  it("extracts artist field", () => {
    expect(extractMetadataField(metadata, "artist")).toBe("Claude Monet");
  });

  it("extracts by alternative label", () => {
    expect(extractMetadataField(metadata, "date", "date created")).toBe("1872");
  });

  it("is case-insensitive", () => {
    expect(extractMetadataField(metadata, "MEDIUM")).toBe("Oil on canvas");
  });

  it("returns undefined for missing field", () => {
    expect(extractMetadataField(metadata, "provenance")).toBeUndefined();
  });

  it("matches partial labels (substring)", () => {
    // "department" is a substring of the label "Department"
    expect(extractMetadataField(metadata, "department")).toBe("Impressionism");
  });
});

// =============================================================================
// extractImageUrl
// =============================================================================

describe("extractImageUrl", () => {
  it("returns undefined for no canvas and no thumbnails", () => {
    expect(extractImageUrl(undefined, undefined)).toBeUndefined();
  });

  it("extracts full-size URL from canvas annotation with service", () => {
    const canvas = {
      id: "canvas1",
      type: "Canvas" as const,
      items: [
        {
          id: "page1",
          type: "AnnotationPage" as const,
          items: [
            {
              id: "anno1",
              type: "Annotation" as const,
              motivation: "painting",
              body: {
                id: "https://img.example.com/img1.jpg",
                type: "Image",
                service: [
                  {
                    id: "https://img.example.com/iiif/2/img1",
                    type: "ImageService3",
                    profile: "level2",
                  },
                ],
              },
              target: "canvas1",
            },
          ],
        },
      ],
    };

    const url = extractImageUrl(canvas, undefined, "full");
    expect(url).toBe("https://img.example.com/iiif/2/img1/full/843,/0/default.jpg");
  });

  it("extracts thumbnail-size URL from canvas", () => {
    const canvas = {
      id: "canvas1",
      type: "Canvas" as const,
      items: [
        {
          id: "page1",
          type: "AnnotationPage" as const,
          items: [
            {
              id: "anno1",
              type: "Annotation" as const,
              motivation: "painting",
              body: {
                id: "https://img.example.com/img1.jpg",
                type: "Image",
                service: [
                  {
                    id: "https://img.example.com/iiif/2/img1",
                    type: "ImageService3",
                    profile: "level2",
                  },
                ],
              },
              target: "canvas1",
            },
          ],
        },
      ],
    };

    const url = extractImageUrl(canvas, undefined, "thumbnail");
    expect(url).toBe("https://img.example.com/iiif/2/img1/full/200,/0/default.jpg");
  });

  it("falls back to body.id when no service", () => {
    const canvas = {
      id: "canvas1",
      type: "Canvas" as const,
      items: [
        {
          id: "page1",
          type: "AnnotationPage" as const,
          items: [
            {
              id: "anno1",
              type: "Annotation" as const,
              motivation: "painting",
              body: {
                id: "https://img.example.com/static/img1.jpg",
                type: "Image",
              },
              target: "canvas1",
            },
          ],
        },
      ],
    };

    expect(extractImageUrl(canvas)).toBe(
      "https://img.example.com/static/img1.jpg",
    );
  });

  it("falls back to thumbnail when canvas has no items", () => {
    const thumbnails = [
      {
        id: "https://img.example.com/thumb/1.jpg",
        type: "Image" as const,
      },
    ];

    expect(extractImageUrl(undefined, thumbnails)).toBe(
      "https://img.example.com/thumb/1.jpg",
    );
  });

  it("prefers thumbnail service URL over static thumbnail", () => {
    const thumbnails = [
      {
        id: "https://img.example.com/thumb/1.jpg",
        type: "Image" as const,
        service: [
          {
            id: "https://img.example.com/iiif/2/t1",
            type: "ImageService3",
            profile: "level2",
          },
        ],
      },
    ];

    expect(extractImageUrl(undefined, thumbnails, "full")).toBe(
      "https://img.example.com/iiif/2/t1/full/843,/0/default.jpg",
    );
  });
});

// =============================================================================
// manifestToArtwork
// =============================================================================

describe("manifestToArtwork", () => {
  it("extracts all metadata from a full manifest", () => {
    const manifest = makeManifest();
    const artwork = manifestToArtwork(manifest as never);

    expect(artwork.id).toBe(
      "https://manifests.collections.yale.edu/yuag/obj/12345",
    );
    expect(artwork.title).toBe("Starry Night Over the Rhône");
    expect(artwork.artist).toBe("Vincent van Gogh");
    expect(artwork.date).toBe("1888");
    expect(artwork.medium).toBe("Oil on canvas");
    expect(artwork.description).toContain("luminous night scene");
    expect(artwork.provenance).toBe("web-sourced");
  });

  it("extracts image URL from canvas service", () => {
    const manifest = makeManifest();
    const artwork = manifestToArtwork(manifest as never);

    expect(artwork.imageUrl).toContain("iiif");
    expect(artwork.imageUrl).toContain("843,");
    expect(artwork.imageUrl).toContain("default.jpg");
  });

  it("extracts galleryTitle from partOf", () => {
    const manifest = makeManifest();
    const artwork = manifestToArtwork(manifest as never);

    expect(artwork.galleryTitle).toBe("European Art");
  });

  it("falls back to structures for galleryTitle when partOf is missing", () => {
    const manifest = makeManifest({ partOf: undefined });
    const artwork = manifestToArtwork(manifest as never);

    expect(artwork.galleryTitle).toBe("Gallery 201 — Impressionism");
  });

  it("falls back to Department metadata for galleryTitle", () => {
    const manifest = makeManifest({ partOf: undefined, structures: undefined });
    const artwork = manifestToArtwork(manifest as never);

    expect(artwork.galleryTitle).toBe("European Art");
  });

  it("generates galleryId from galleryTitle", () => {
    const manifest = makeManifest();
    const artwork = manifestToArtwork(manifest as never);

    expect(artwork.galleryId).toBe("european-art");
  });

  it("handles manifest with no metadata gracefully", () => {
    const minimal = {
      id: "https://example.com/manifest/1",
      type: "Manifest" as const,
      label: { en: ["Untitled"] },
      items: [],
    };
    const artwork = manifestToArtwork(minimal as never);

    expect(artwork.title).toBe("Untitled");
    expect(artwork.artist).toBeUndefined();
    expect(artwork.date).toBeUndefined();
    expect(artwork.medium).toBeUndefined();
    expect(artwork.description).toBeUndefined();
    expect(artwork.imageUrl).toBeUndefined();
    expect(artwork.provenance).toBe("web-sourced");
  });

  it("returns Untitled when label is empty", () => {
    const manifest = makeManifest({ label: undefined });
    const artwork = manifestToArtwork(manifest as never);
    expect(artwork.title).toBe("Untitled");
  });
});

// =============================================================================
// groupArtworksIntoSections
// =============================================================================

describe("groupArtworksIntoSections", () => {
  it("groups artworks by galleryTitle", () => {
    const artworks: MuseumArtwork[] = [
      {
        id: "1",
        title: "A",
        galleryTitle: "European Art",
        provenance: "web-sourced",
      },
      {
        id: "2",
        title: "B",
        galleryTitle: "European Art",
        provenance: "web-sourced",
      },
      {
        id: "3",
        title: "C",
        galleryTitle: "Asian Art",
        provenance: "web-sourced",
      },
    ];

    const sections = groupArtworksIntoSections(artworks);

    expect(sections).toHaveLength(2);
    expect(sections.find((s) => s.name === "European Art")?.artworks).toHaveLength(2);
    expect(sections.find((s) => s.name === "Asian Art")?.artworks).toHaveLength(1);
  });

  it("puts ungrouped artworks into 'General Collection'", () => {
    const artworks: MuseumArtwork[] = [
      { id: "1", title: "A", provenance: "web-sourced" },
      { id: "2", title: "B", provenance: "web-sourced" },
    ];

    const sections = groupArtworksIntoSections(artworks);

    expect(sections).toHaveLength(1);
    expect(sections[0].name).toBe("General Collection");
    expect(sections[0].artworks).toHaveLength(2);
  });

  it("generates slug IDs", () => {
    const artworks: MuseumArtwork[] = [
      {
        id: "1",
        title: "A",
        galleryTitle: "Modern & Contemporary Art",
        provenance: "web-sourced",
      },
    ];

    const sections = groupArtworksIntoSections(artworks);
    expect(sections[0].id).toBe("modern-contemporary-art");
  });

  it("sets provenance to web-sourced on all sections", () => {
    const artworks: MuseumArtwork[] = [
      {
        id: "1",
        title: "A",
        galleryTitle: "Dept1",
        provenance: "web-sourced",
      },
      {
        id: "2",
        title: "B",
        galleryTitle: "Dept2",
        provenance: "web-sourced",
      },
    ];

    const sections = groupArtworksIntoSections(artworks);
    for (const s of sections) {
      expect(s.provenance).toBe("web-sourced");
    }
  });
});

// =============================================================================
// parseIIIFToMuseumData — with mocked fetch
// =============================================================================

describe("parseIIIFToMuseumData", () => {
  const { collection, manifests } = makeYaleCollection();

  beforeEach(() => {
    // Mock global fetch — return appropriate IIIF resources by URL
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        // Collection manifest
        if (url.includes("/collection/top")) {
          return {
            ok: true,
            json: async () => collection,
          };
        }

        // Individual manifests
        const manifest = manifests.find((m) => url.startsWith(m.id));
        if (manifest) {
          return {
            ok: true,
            json: async () => manifest,
          };
        }

        // 404 fallback
        return { ok: false, status: 404, json: async () => ({}) };
      }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const testConfig: IIIFMuseumConfig = {
    id: "yale-art-gallery",
    name: "Yale University Art Gallery",
    city: "New Haven",
    country: "USA",
    website: "https://artgallery.yale.edu",
    iiifCollectionUrl: "https://manifests.collections.yale.edu/yuag/collection/top",
  };

  it("parses collection and produces at least 10 artworks", async () => {
    const { data } = await parseIIIFToMuseumData(testConfig, {
      concurrency: 10,
      batchDelayMs: 0,
    });

    expect(data.syncMeta.artworkCount).toBeGreaterThanOrEqual(10);
  });

  it("produces at least 2 sections", async () => {
    const { data } = await parseIIIFToMuseumData(testConfig, {
      concurrency: 10,
      batchDelayMs: 0,
    });

    expect(data.sections.length).toBeGreaterThanOrEqual(2);
  });

  it("sets correct museum metadata", async () => {
    const { data } = await parseIIIFToMuseumData(testConfig, {
      concurrency: 10,
      batchDelayMs: 0,
    });

    expect(data.id).toBe("yale-art-gallery");
    expect(data.name).toBe("Yale University Art Gallery");
    expect(data.city).toBe("New Haven");
  });

  it("all artworks have provenance web-sourced", async () => {
    const { data } = await parseIIIFToMuseumData(testConfig, {
      concurrency: 10,
      batchDelayMs: 0,
    });

    for (const section of data.sections) {
      for (const artwork of section.artworks) {
        expect(artwork.provenance).toBe("web-sourced");
      }
    }
  });

  it("syncMeta records IIIF source", async () => {
    const { data } = await parseIIIFToMuseumData(testConfig, {
      concurrency: 10,
      batchDelayMs: 0,
    });

    expect(data.syncMeta.sources).toHaveLength(1);
    expect(data.syncMeta.sources[0].type).toBe("iiif");
    expect(data.syncMeta.sources[0].url).toBe(testConfig.iiifCollectionUrl);
    expect(data.syncMeta.isStale).toBe(false);
  });

  it("respects maxManifests limit", async () => {
    const { data, warnings } = await parseIIIFToMuseumData(testConfig, {
      maxManifests: 5,
      concurrency: 10,
      batchDelayMs: 0,
    });

    expect(data.syncMeta.artworkCount).toBeLessThanOrEqual(5);
    expect(warnings.some((w) => w.includes("Truncated"))).toBe(true);
  });

  it("handles fetch failure for collection gracefully", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, status: 500 })),
    );

    const { data, warnings } = await parseIIIFToMuseumData(testConfig, {
      batchDelayMs: 0,
    });

    expect(data.syncMeta.artworkCount).toBe(0);
    expect(warnings.length).toBeGreaterThan(0);
  });

  it("handles partially failing manifests", async () => {
    let callCount = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("/collection/top")) {
          return { ok: true, json: async () => collection };
        }
        callCount++;
        // Fail every other manifest
        if (callCount % 2 === 0) {
          return { ok: false, status: 500 };
        }
        const manifest = manifests.find((m) => url.startsWith(m.id));
        if (manifest) {
          return { ok: true, json: async () => manifest };
        }
        return { ok: false, status: 404 };
      }),
    );

    const { data } = await parseIIIFToMuseumData(testConfig, {
      concurrency: 10,
      batchDelayMs: 0,
    });

    // Should have some but not all artworks
    expect(data.syncMeta.artworkCount).toBeGreaterThan(0);
    expect(data.syncMeta.artworkCount).toBeLessThan(manifests.length);
  });
});

// =============================================================================
// parseIIIFToMuseumData — nested sub-collections
// =============================================================================

describe("parseIIIFToMuseumData with nested sub-collections", () => {
  const subCollections = [
    {
      id: "https://example.com/sub1",
      type: "Collection" as const,
      label: { en: ["European Paintings"] },
      items: Array.from({ length: 5 }, (_, i) => ({
        id: `https://example.com/manifest/eu-${i + 1}`,
        type: "Manifest" as const,
        label: { en: [`EU Painting ${i + 1}`] },
      })),
    },
    {
      id: "https://example.com/sub2",
      type: "Collection" as const,
      label: { en: ["American Sculpture"] },
      items: Array.from({ length: 5 }, (_, i) => ({
        id: `https://example.com/manifest/us-${i + 1}`,
        type: "Manifest" as const,
        label: { en: [`US Sculpture ${i + 1}`] },
      })),
    },
    {
      id: "https://example.com/sub3",
      type: "Collection" as const,
      label: { en: ["Asian Ceramics"] },
      items: Array.from({ length: 5 }, (_, i) => ({
        id: `https://example.com/manifest/as-${i + 1}`,
        type: "Manifest" as const,
        label: { en: [`Asian Ceramic ${i + 1}`] },
      })),
    },
  ];

  const topCollection = {
    id: "https://example.com/top",
    type: "Collection" as const,
    label: { en: ["Test Museum"] },
    items: subCollections.map((s) => ({
      id: s.id,
      type: "Collection" as const,
      label: s.label,
    })),
  };

  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url === "https://example.com/top") {
          return { ok: true, json: async () => topCollection };
        }

        // Sub-collections
        const sub = subCollections.find((s) => url === s.id);
        if (sub) {
          return { ok: true, json: async () => sub };
        }

        // Individual manifests
        const match = url.match(/\/manifest\/(eu|us|as)-(\d+)/);
        if (match) {
          const prefix = match[1];
          const num = match[2];
          const deptMap: Record<string, string> = {
            eu: "European Paintings",
            us: "American Sculpture",
            as: "Asian Ceramics",
          };
          return {
            ok: true,
            json: async () => ({
              id: url,
              type: "Manifest",
              label: { en: [`${deptMap[prefix]} ${num}`] },
              metadata: [
                {
                  label: { en: ["Artist"] },
                  value: { en: [`Artist ${prefix}-${num}`] },
                },
              ],
              items: [],
            }),
          };
        }

        return { ok: false, status: 404 };
      }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("produces artworks grouped by sub-collection labels (3 sections)", async () => {
    const { data } = await parseIIIFToMuseumData(
      {
        id: "test-museum",
        name: "Test Museum",
        city: "Test City",
        iiifCollectionUrl: "https://example.com/top",
      },
      { concurrency: 10, batchDelayMs: 0 },
    );

    expect(data.sections.length).toBeGreaterThanOrEqual(3);
    expect(data.syncMeta.artworkCount).toBe(15); // 3 sub-collections × 5 manifests each

    const euSection = data.sections.find((s) => s.name === "European Paintings");
    expect(euSection).toBeDefined();
    expect(euSection!.artworks).toHaveLength(5);
  });
});

// =============================================================================
// Provider — createIIIFMuseumProvider
// =============================================================================

describe("createIIIFMuseumProvider", () => {
  const config: IIIFMuseumConfig = {
    id: "test-iiif",
    name: "Test IIIF Museum",
    city: "Testville",
    iiifCollectionUrl: "https://example.com/iiif/top",
  };

  it("has correct provider ID", () => {
    const provider = createIIIFMuseumProvider(config);
    expect(provider.id).toBe("iiif-test-iiif");
    expect(provider.name).toContain("Test IIIF Museum");
  });

  it("supportedMuseums includes the config ID", () => {
    const provider = createIIIFMuseumProvider(config);
    expect(provider.supportedMuseums).toContain("test-iiif");
  });

  it("resolve returns the museum when query matches name", async () => {
    const provider = createIIIFMuseumProvider(config);
    const result = await provider.resolve("test iiif");
    expect(result.success).toBe(true);
    expect(result.museums).toHaveLength(1);
    expect(result.museums[0].id).toBe("test-iiif");
    expect(result.museums[0].provenance).toBe("web-sourced");
  });

  it("resolve returns empty for non-matching query", async () => {
    const provider = createIIIFMuseumProvider(config);
    const result = await provider.resolve("completely different");
    expect(result.success).toBe(true);
    expect(result.museums).toHaveLength(0);
  });

  it("resolve matches by city", async () => {
    const provider = createIIIFMuseumProvider(config);
    const result = await provider.resolve("testville");
    expect(result.museums).toHaveLength(1);
  });

  it("sync returns error for wrong museum ID", async () => {
    const provider = createIIIFMuseumProvider(config);
    const result = await provider.sync("wrong-id");
    expect(result.success).toBe(false);
    expect(result.error).toContain("does not handle");
  });
});

// =============================================================================
// IIIF_MUSEUMS config — integrity
// =============================================================================

describe("IIIF_MUSEUMS configuration", () => {
  it("NGA is registered", () => {
    const nga = IIIF_MUSEUMS.find((m) => m.id === "nga");
    expect(nga).toBeDefined();
    expect(nga!.name).toBe("National Gallery of Art");
    expect(nga!.iiifCollectionUrl).toContain("nga.gov");
  });

  it("Yale Art Gallery is registered", () => {
    const yale = IIIF_MUSEUMS.find((m) => m.id === "yale-art-gallery");
    expect(yale).toBeDefined();
    expect(yale!.name).toBe("Yale University Art Gallery");
    expect(yale!.iiifCollectionUrl).toContain("yale.edu");
  });

  it("Harvard Art Museums is registered", () => {
    const harvard = IIIF_MUSEUMS.find((m) => m.id === "harvard-art");
    expect(harvard).toBeDefined();
    expect(harvard!.iiifCollectionUrl).toContain("harvard");
  });

  it("all configs have required fields", () => {
    for (const config of IIIF_MUSEUMS) {
      expect(config.id).toBeTruthy();
      expect(config.name).toBeTruthy();
      expect(config.city).toBeTruthy();
      expect(config.iiifCollectionUrl).toMatch(/^https?:\/\//);
    }
  });

  it("no duplicate IDs", () => {
    const ids = IIIF_MUSEUMS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

// =============================================================================
// iiifProviders pre-built array
// =============================================================================

describe("iiifProviders", () => {
  it("has one provider per IIIF_MUSEUMS entry", () => {
    expect(iiifProviders.length).toBe(IIIF_MUSEUMS.length);
  });

  it("each provider can be found via getIIIFProvider", () => {
    for (const config of IIIF_MUSEUMS) {
      const provider = getIIIFProvider(config.id);
      expect(provider).toBeDefined();
      expect(provider!.supportedMuseums).toContain(config.id);
    }
  });
});

// =============================================================================
// registerIIIFMuseum
// =============================================================================

describe("registerIIIFMuseum", () => {
  it("adds a new museum config", () => {
    const before = IIIF_MUSEUMS.length;
    registerIIIFMuseum({
      id: "test-register-new",
      name: "New Museum",
      city: "Nowhere",
      iiifCollectionUrl: "https://example.com/iiif/test",
    });

    expect(IIIF_MUSEUMS.length).toBe(before + 1);
    expect(IIIF_MUSEUMS.find((m) => m.id === "test-register-new")).toBeDefined();

    // Clean up
    const idx = IIIF_MUSEUMS.findIndex((m) => m.id === "test-register-new");
    if (idx >= 0) IIIF_MUSEUMS.splice(idx, 1);
  });

  it("replaces an existing museum config", () => {
    const before = IIIF_MUSEUMS.length;
    const originalNga = IIIF_MUSEUMS.find((m) => m.id === "nga")!;
    const originalUrl = originalNga.iiifCollectionUrl;

    registerIIIFMuseum({
      ...originalNga,
      iiifCollectionUrl: "https://api.nga.gov/iiif/presentation/collection/v2",
    });

    expect(IIIF_MUSEUMS.length).toBe(before);
    expect(IIIF_MUSEUMS.find((m) => m.id === "nga")!.iiifCollectionUrl).toContain("/v2");

    // Restore
    registerIIIFMuseum({ ...originalNga, iiifCollectionUrl: originalUrl });
  });
});

// =============================================================================
// Integration: Yale Art Gallery sample parse (≥10 artworks, 2+ sections)
// =============================================================================

describe("Yale Art Gallery integration (mocked)", () => {
  const { collection, manifests } = makeYaleCollection();

  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("/collection/top")) {
          return { ok: true, json: async () => collection };
        }
        const manifest = manifests.find((m) => url.startsWith(m.id));
        if (manifest) {
          return { ok: true, json: async () => manifest };
        }
        return { ok: false, status: 404 };
      }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("produces at least 10 artworks from Yale IIIF manifest", async () => {
    const yaleConfig = IIIF_MUSEUMS.find((m) => m.id === "yale-art-gallery")!;
    const { data } = await parseIIIFToMuseumData(yaleConfig, {
      concurrency: 10,
      batchDelayMs: 0,
    });

    expect(data.syncMeta.artworkCount).toBeGreaterThanOrEqual(10);
  });

  it("produces at least 2 sections from Yale IIIF manifest", async () => {
    const yaleConfig = IIIF_MUSEUMS.find((m) => m.id === "yale-art-gallery")!;
    const { data } = await parseIIIFToMuseumData(yaleConfig, {
      concurrency: 10,
      batchDelayMs: 0,
    });

    expect(data.sections.length).toBeGreaterThanOrEqual(2);
  });

  it("every artwork has at least a title and provenance", async () => {
    const yaleConfig = IIIF_MUSEUMS.find((m) => m.id === "yale-art-gallery")!;
    const { data } = await parseIIIFToMuseumData(yaleConfig, {
      concurrency: 10,
      batchDelayMs: 0,
    });

    for (const section of data.sections) {
      for (const artwork of section.artworks) {
        expect(artwork.title).toBeTruthy();
        expect(artwork.provenance).toBe("web-sourced");
      }
    }
  });

  it("sections have meaningful names (not empty)", async () => {
    const yaleConfig = IIIF_MUSEUMS.find((m) => m.id === "yale-art-gallery")!;
    const { data } = await parseIIIFToMuseumData(yaleConfig, {
      concurrency: 10,
      batchDelayMs: 0,
    });

    for (const section of data.sections) {
      expect(section.name.length).toBeGreaterThan(0);
    }
  });

  it("NGA config has correct IIIF collection URL", () => {
    const ngaConfig = IIIF_MUSEUMS.find((m) => m.id === "nga")!;
    expect(ngaConfig.iiifCollectionUrl).toBe(
      "https://api.nga.gov/iiif/presentation/collection",
    );
    expect(ngaConfig.website).toBe("https://www.nga.gov");
  });
});

/**
 * =============================================================================
 * MUSEUM LAYOUT AUTO-DETECTION — Comprehensive Tests
 * =============================================================================
 *
 * Tests for:
 *   - Gallery extraction from floor plan pages
 *   - PDF text extraction for gallery labels
 *   - Navigation structure inference
 *   - Collection page structure inference
 *   - Layout type classification
 *   - Walking sequence generation
 *   - Walking direction integration
 *   - Template tour integration
 *   - End-to-end layout detection pipeline
 */

import { describe, it, expect } from "vitest";
import * as cheerio from "cheerio";

import {
  detectMuseumLayout,
  classifyLayoutType,
  _extractGalleriesFromFloorPlanPage,
  _extractFromNavStructure,
  _inferLayoutFromCollectionPage,
  _extractTextFromPdfBuffer,
  _isValidGalleryName,
  _parseFloorLevel,
  _deduplicateGalleries,
  _extractPdfLinks,
  type DetectedGallery,
  type DetectedFloor,
  type DetectedMuseumLayout,
  type LayoutType,
} from "@/lib/ingestion/museum-layout-detector";

import {
  mapDetectedLayoutType,
  buildDirectionOptionsFromLayout,
  reorderStopsByLayout,
  generateWalkingDirection,
  generateAllWalkingDirections,
  type WalkingStop,
  type MuseumLayout,
} from "@/lib/navigation/universal-walking-directions";

import {
  generateTemplateTour,
  type TemplateTourOptions,
} from "@/lib/tour-generation/template-tour";

// =============================================================================
// HELPER: create a mock fetcher for testing
// =============================================================================

function mockFetcher(pages: Record<string, string>) {
  return async (url: string) => {
    const path = new URL(url).pathname;
    const html = pages[path] || pages[url];
    if (html) return { html, ok: true, status: 200 };
    return { html: "", ok: false, status: 404, error: "Not found" };
  };
}

// =============================================================================
// 1. GALLERY NAME VALIDATION
// =============================================================================

describe("Gallery name validation", () => {
  it("accepts valid gallery names", () => {
    expect(_isValidGalleryName("European Paintings")).toBe(true);
    expect(_isValidGalleryName("Gallery 201")).toBe(true);
    expect(_isValidGalleryName("Modern Art Wing")).toBe(true);
    expect(_isValidGalleryName("Asian Art")).toBe(true);
  });

  it("rejects navigation / UI text", () => {
    expect(_isValidGalleryName("Home")).toBe(false);
    expect(_isValidGalleryName("Search")).toBe(false);
    expect(_isValidGalleryName("Menu")).toBe(false);
    expect(_isValidGalleryName("Close")).toBe(false);
    expect(_isValidGalleryName("Login")).toBe(false);
  });

  it("rejects empty or very short names", () => {
    expect(_isValidGalleryName("")).toBe(false);
    expect(_isValidGalleryName("A")).toBe(false);
  });

  it("rejects copyright / legal strings", () => {
    expect(_isValidGalleryName("© 2024 Museum")).toBe(false);
    expect(_isValidGalleryName("Privacy Policy")).toBe(false);
  });

  it("rejects pure numbers (years)", () => {
    expect(_isValidGalleryName("2024")).toBe(false);
  });
});

// =============================================================================
// 2. FLOOR LEVEL PARSING
// =============================================================================

describe("Floor level parsing", () => {
  it("parses numeric floors", () => {
    expect(_parseFloorLevel("Floor 1")).toBe(1);
    expect(_parseFloorLevel("Floor 3")).toBe(3);
    expect(_parseFloorLevel("Level 2")).toBe(2);
  });

  it("parses ground floor variants", () => {
    expect(_parseFloorLevel("Ground Floor")).toBe(0);
    expect(_parseFloorLevel("Main Level")).toBe(0);
    expect(_parseFloorLevel("Lobby")).toBe(0);
  });

  it("parses basement", () => {
    expect(_parseFloorLevel("Basement")).toBe(-1);
    expect(_parseFloorLevel("Lower Level")).toBe(-1);
  });

  it("parses French/German/Spanish ground floor", () => {
    expect(_parseFloorLevel("Rez-de-chaussée")).toBe(0);
    expect(_parseFloorLevel("Erdgeschoss")).toBe(0);
    expect(_parseFloorLevel("Planta Baja")).toBe(0);
  });

  it("returns undefined for unparseable names", () => {
    expect(_parseFloorLevel("Unknown")).toBeUndefined();
  });
});

// =============================================================================
// 3. GALLERY DEDUPLICATION
// =============================================================================

describe("Gallery deduplication", () => {
  it("removes duplicate gallery names (case-insensitive)", () => {
    const galleries: DetectedGallery[] = [
      { name: "European Art", walkingOrder: 0, source: "floor-plan-page" },
      { name: "european art", walkingOrder: 1, source: "nav-structure" },
      { name: "Modern Wing", walkingOrder: 2, source: "floor-plan-page" },
    ];

    const deduped = _deduplicateGalleries(galleries);
    expect(deduped).toHaveLength(2);
    expect(deduped[0].name).toBe("European Art");
    expect(deduped[1].name).toBe("Modern Wing");
  });

  it("prefers floor-plan-page source over nav-structure", () => {
    const galleries: DetectedGallery[] = [
      { name: "Gallery A", walkingOrder: 0, source: "nav-structure" },
      { name: "Gallery A", walkingOrder: 1, source: "floor-plan-page", floor: "Floor 1" },
    ];

    const deduped = _deduplicateGalleries(galleries);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].source).toBe("floor-plan-page");
    expect(deduped[0].floor).toBe("Floor 1");
  });

  it("prefers pdf-extract over collection-page", () => {
    const galleries: DetectedGallery[] = [
      { name: "Wing B", walkingOrder: 0, source: "collection-page" },
      { name: "Wing B", walkingOrder: 1, source: "pdf-extract" },
    ];

    const deduped = _deduplicateGalleries(galleries);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].source).toBe("pdf-extract");
  });
});

// =============================================================================
// 4. LAYOUT TYPE CLASSIFICATION
// =============================================================================

describe("Layout type classification", () => {
  it("classifies single-floor linear layout", () => {
    const floors: DetectedFloor[] = [
      { name: "Floor 1", level: 1, galleries: [
        { name: "Room 1", walkingOrder: 0, source: "floor-plan-page" },
        { name: "Room 2", walkingOrder: 1, source: "floor-plan-page" },
        { name: "Room 3", walkingOrder: 2, source: "floor-plan-page" },
      ] },
    ];
    const galleries = floors.flatMap((f) => f.galleries);
    expect(classifyLayoutType(floors, galleries)).toBe("linear");
  });

  it("classifies multi-floor layout (3+ floors)", () => {
    const floors: DetectedFloor[] = [
      { name: "Floor 1", level: 1, galleries: [{ name: "A", walkingOrder: 0, source: "floor-plan-page" }] },
      { name: "Floor 2", level: 2, galleries: [{ name: "B", walkingOrder: 1, source: "floor-plan-page" }] },
      { name: "Floor 3", level: 3, galleries: [{ name: "C", walkingOrder: 2, source: "floor-plan-page" }] },
    ];
    expect(classifyLayoutType(floors, floors.flatMap((f) => f.galleries))).toBe("multi-floor");
  });

  it("classifies hub-spoke layout (multiple wings)", () => {
    const floors: DetectedFloor[] = [
      { name: "Floor 1", level: 1, galleries: [
        { name: "North Wing Gallery", walkingOrder: 0, source: "floor-plan-page", wing: "North Wing" },
        { name: "South Wing Gallery", walkingOrder: 1, source: "floor-plan-page", wing: "South Wing" },
        { name: "East Wing Gallery", walkingOrder: 2, source: "floor-plan-page", wing: "East Wing" },
      ] },
    ];
    expect(classifyLayoutType(floors, floors.flatMap((f) => f.galleries))).toBe("hub-spoke");
  });

  it("classifies campus layout (buildings/pavilions)", () => {
    const floors: DetectedFloor[] = [
      { name: "Floor 1", level: 1, galleries: [
        { name: "Main Building", walkingOrder: 0, source: "floor-plan-page" },
        { name: "Pavilion A", walkingOrder: 1, source: "floor-plan-page" },
      ] },
    ];
    expect(classifyLayoutType(floors, floors.flatMap((f) => f.galleries))).toBe("campus");
  });

  it("classifies 2-floor layout as multi-floor", () => {
    const floors: DetectedFloor[] = [
      { name: "Floor 1", level: 1, galleries: [{ name: "A", walkingOrder: 0, source: "floor-plan-page" }] },
      { name: "Floor 2", level: 2, galleries: [{ name: "B", walkingOrder: 1, source: "floor-plan-page" }] },
    ];
    expect(classifyLayoutType(floors, floors.flatMap((f) => f.galleries))).toBe("multi-floor");
  });
});

// =============================================================================
// 5. FLOOR PLAN PAGE EXTRACTION
// =============================================================================

describe("Gallery extraction from floor plan page", () => {
  it("extracts galleries from structured floor containers", () => {
    const html = `
      <div class="floor" data-floor="floor-1">
        <h3>First Floor</h3>
        <div class="gallery"><h4>European Paintings</h4></div>
        <div class="gallery"><h4>Impressionist Art</h4></div>
      </div>
      <div class="floor" data-floor="floor-2">
        <h3>Second Floor</h3>
        <div class="gallery"><h4>Modern Art</h4></div>
        <div class="gallery"><h4>Contemporary Wing</h4></div>
      </div>
    `;
    const $ = cheerio.load(html);
    const galleries = _extractGalleriesFromFloorPlanPage($, "https://example.com/floor-plan");
    expect(galleries.length).toBeGreaterThanOrEqual(2);
    expect(galleries.every((g) => g.source === "floor-plan-page")).toBe(true);
  });

  it("extracts galleries from image map areas", () => {
    const html = `
      <map name="floorplan">
        <area alt="Gallery 101" href="#gallery-101" coords="10,10,50,50">
        <area alt="Gallery 102" href="#gallery-102" coords="60,10,100,50">
        <area alt="Gallery 103" href="#gallery-103" coords="110,10,150,50">
      </map>
    `;
    const $ = cheerio.load(html);
    const galleries = _extractGalleriesFromFloorPlanPage($, "https://example.com/map");
    expect(galleries).toHaveLength(3);
    expect(galleries[0].name).toBe("Gallery 101");
  });

  it("extracts galleries from headings with gallery keywords", () => {
    const html = `
      <div id="floor-plan">
        <h3>Gallery 1: Ancient Egypt</h3>
        <p>Some description</p>
        <h3>Gallery 2: Roman Empire</h3>
        <p>Some description</p>
        <h3>Gallery 3: Medieval Art</h3>
        <p>Some description</p>
      </div>
    `;
    const $ = cheerio.load(html);
    const galleries = _extractGalleriesFromFloorPlanPage($, "https://example.com/galleries");
    expect(galleries.length).toBeGreaterThanOrEqual(3);
    galleries.forEach((g) => {
      expect(g.name).toContain("Gallery");
    });
  });
});

// =============================================================================
// 6. NAVIGATION STRUCTURE EXTRACTION
// =============================================================================

describe("Navigation structure extraction", () => {
  it("extracts galleries from nav links", () => {
    const html = `
      <nav>
        <a href="/gallery/european">European Art</a>
        <a href="/gallery/asian">Asian Art</a>
        <a href="/gallery/modern">Modern and Contemporary</a>
        <a href="/about">About Us</a>
      </nav>
    `;
    const $ = cheerio.load(html);
    const galleries = _extractFromNavStructure($, "https://example.com");
    expect(galleries.length).toBe(3);
    expect(galleries.every((g) => g.source === "nav-structure")).toBe(true);
  });

  it("extracts from sidebar department links", () => {
    const html = `
      <div class="sidebar">
        <a href="/gallery/paintings">Paintings</a>
        <a href="/gallery/sculpture">Sculpture</a>
        <a href="/gallery/photography">Photography</a>
      </div>
    `;
    const $ = cheerio.load(html);
    const galleries = _extractFromNavStructure($, "https://example.com");
    expect(galleries.length).toBe(3);
  });
});

// =============================================================================
// 7. COLLECTION PAGE INFERENCE
// =============================================================================

describe("Collection page layout inference", () => {
  it("extracts departments from section headings", () => {
    const html = `
      <div>
        <h2>Ancient Egyptian Art</h2>
        <div class="artworks">...</div>
        <h2>Greek and Roman Art</h2>
        <div class="artworks">...</div>
        <h2>European Paintings</h2>
        <div class="artworks">...</div>
      </div>
    `;
    const $ = cheerio.load(html);
    const galleries = _inferLayoutFromCollectionPage($, "https://example.com/collection");
    expect(galleries.length).toBeGreaterThanOrEqual(3);
    expect(galleries[0].source).toBe("collection-page");
  });

  it("extracts from department filter dropdowns", () => {
    const html = `
      <select name="department">
        <option value="">All Departments</option>
        <option value="Asian Art">Asian Art</option>
        <option value="American Art">American Art</option>
        <option value="European Art">European Art</option>
      </select>
    `;
    const $ = cheerio.load(html);
    const galleries = _inferLayoutFromCollectionPage($, "https://example.com/collection");
    expect(galleries.length).toBeGreaterThanOrEqual(2);
  });

  it("filters out navigation text like 'View All'", () => {
    const html = `
      <div>
        <h2>View All</h2>
        <h2>Show More</h2>
        <h2>European Paintings</h2>
      </div>
    `;
    const $ = cheerio.load(html);
    const galleries = _inferLayoutFromCollectionPage($, "https://example.com/collection");
    const names = galleries.map((g) => g.name);
    expect(names).not.toContain("View All");
    expect(names).not.toContain("Show More");
    expect(names).toContain("European Paintings");
  });
});

// =============================================================================
// 8. PDF TEXT EXTRACTION
// =============================================================================

describe("PDF text extraction", () => {
  it("extracts text from PDF Tj operators", () => {
    const fakePdf = Buffer.from(
      "%PDF-1.4 (Gallery 201)Tj (Gallery 202)Tj (Gallery 203)Tj",
      "latin1",
    );
    const text = _extractTextFromPdfBuffer(fakePdf);
    expect(text).toContain("Gallery 201");
    expect(text).toContain("Gallery 202");
    expect(text).toContain("Gallery 203");
  });

  it("extracts text from TJ array operators", () => {
    const fakePdf = Buffer.from(
      "%PDF-1.4 [(European Paintings) 0 (Floor 2)] TJ",
      "latin1",
    );
    const text = _extractTextFromPdfBuffer(fakePdf);
    expect(text).toContain("European Paintings");
    expect(text).toContain("Floor 2");
  });

  it("handles PDF with no text objects", () => {
    const fakePdf = Buffer.from("%PDF-1.4 some binary content", "latin1");
    const text = _extractTextFromPdfBuffer(fakePdf);
    expect(text).toBe("");
  });
});

// =============================================================================
// 9. PDF LINK EXTRACTION
// =============================================================================

describe("PDF link extraction from HTML", () => {
  it("finds floor plan PDF links", () => {
    const html = `
      <div>
        <a href="/docs/floor-plan.pdf">Download Floor Plan</a>
        <a href="/docs/report.pdf">Annual Report</a>
        <a href="/docs/gallery-map.pdf">Gallery Map</a>
      </div>
    `;
    const $ = cheerio.load(html);
    const links = _extractPdfLinks($, "https://museum.org");
    expect(links.length).toBe(2);
    expect(links[0]).toContain("floor-plan.pdf");
    expect(links[1]).toContain("gallery-map.pdf");
  });

  it("ignores PDFs without layout-related text", () => {
    const html = `
      <a href="/docs/policies.pdf">Policies Document</a>
      <a href="/docs/report.pdf">Annual Report</a>
    `;
    const $ = cheerio.load(html);
    const links = _extractPdfLinks($, "https://museum.org");
    expect(links).toHaveLength(0);
  });
});

// =============================================================================
// 10. FULL PIPELINE (with mock fetcher)
// =============================================================================

describe("Full layout detection pipeline", () => {
  it("detects layout from a floor plan page", async () => {
    const pages: Record<string, string> = {
      "/visit/floor-plan": `
        <html><body>
          <h1>Floor Plan</h1>
          <div class="floor" data-floor="floor-1">
            <h2>First Floor</h2>
            <div class="gallery"><h3>Egyptian Art</h3></div>
            <div class="gallery"><h3>Greek and Roman Art</h3></div>
            <div class="gallery"><h3>Medieval Art</h3></div>
          </div>
          <div class="floor" data-floor="floor-2">
            <h2>Second Floor</h2>
            <div class="gallery"><h3>European Paintings</h3></div>
            <div class="gallery"><h3>American Wing</h3></div>
          </div>
        </body></html>
      `,
    };

    const layout = await detectMuseumLayout({
      websiteUrl: "https://museum.example.com",
      skipRobots: true,
      fetcher: mockFetcher(pages),
      maxPages: 10,
    });

    expect(layout.galleryNames.length).toBeGreaterThanOrEqual(3);
    expect(layout.floorCount).toBeGreaterThanOrEqual(1);
    expect(layout.walkingSequence.length).toBeGreaterThanOrEqual(3);
    expect(layout.confidence).toBeGreaterThan(0);
    expect(layout.detectedFrom).toContain("floor-plan-page");
  });

  it("detects layout from navigation structure", async () => {
    const pages: Record<string, string> = {
      "/visit": `
        <html><body>
          <h1>Plan Your Visit</h1>
          <nav>
            <a href="/gallery/ancient">Ancient World</a>
            <a href="/gallery/renaissance">Renaissance</a>
            <a href="/gallery/impressionism">Impressionism</a>
            <a href="/gallery/modern">Modern Art</a>
          </nav>
        </body></html>
      `,
    };

    const layout = await detectMuseumLayout({
      websiteUrl: "https://museum.example.com",
      skipRobots: true,
      fetcher: mockFetcher(pages),
      maxPages: 10,
    });

    expect(layout.galleryNames.length).toBeGreaterThanOrEqual(4);
    expect(layout.detectedFrom).toContain("nav-structure");
  });

  it("falls back to collection page inference", async () => {
    const pages: Record<string, string> = {
      "/collection": `
        <html><body>
          <h1>Our Collection</h1>
          <h2>Asian Art</h2>
          <div class="artworks">...</div>
          <h2>African Art</h2>
          <div class="artworks">...</div>
          <h2>Oceanic Art</h2>
          <div class="artworks">...</div>
          <h2>Pre-Columbian Art</h2>
          <div class="artworks">...</div>
        </body></html>
      `,
    };

    const layout = await detectMuseumLayout({
      websiteUrl: "https://museum.example.com",
      skipRobots: true,
      fetcher: mockFetcher(pages),
      maxPages: 10,
    });

    expect(layout.galleryNames.length).toBeGreaterThanOrEqual(3);
    expect(layout.detectedFrom).toContain("collection-page");
  });

  it("returns empty layout when no pages have relevant content", async () => {
    const pages: Record<string, string> = {};

    const layout = await detectMuseumLayout({
      websiteUrl: "https://museum.example.com",
      skipRobots: true,
      fetcher: mockFetcher(pages),
      maxPages: 10,
    });

    expect(layout.galleryNames).toHaveLength(0);
    expect(layout.confidence).toBe(0);
    expect(layout.floorCount).toBe(1);
    expect(layout.warnings.length).toBeGreaterThanOrEqual(1);
  });

  it("combines multiple detection sources", async () => {
    const pages: Record<string, string> = {
      "/visit/floor-plan": `
        <html><body>
          <h1>Museum Floor Plan</h1>
          <nav>
            <a href="/gallery/wing-a">Wing A Galleries</a>
            <a href="/gallery/wing-b">Wing B Galleries</a>
          </nav>
          <div class="floor" data-floor="floor-1">
            <h2>Ground Floor</h2>
            <div class="gallery"><h4>Main Hall</h4></div>
          </div>
        </body></html>
      `,
    };

    const layout = await detectMuseumLayout({
      websiteUrl: "https://museum.example.com",
      skipRobots: true,
      fetcher: mockFetcher(pages),
      maxPages: 10,
    });

    expect(layout.detectedFrom.length).toBeGreaterThanOrEqual(1);
    expect(layout.galleryNames.length).toBeGreaterThanOrEqual(1);
  });
});

// =============================================================================
// 11. WALKING DIRECTION INTEGRATION
// =============================================================================

describe("Walking direction layout integration", () => {
  describe("mapDetectedLayoutType", () => {
    it("maps hub-spoke to hub-and-spoke", () => {
      expect(mapDetectedLayoutType("hub-spoke")).toBe("hub-and-spoke");
    });

    it("maps known types directly", () => {
      expect(mapDetectedLayoutType("linear")).toBe("linear");
      expect(mapDetectedLayoutType("multi-floor")).toBe("multi-floor");
      expect(mapDetectedLayoutType("campus")).toBe("campus");
    });

    it("maps hub-and-spoke through", () => {
      expect(mapDetectedLayoutType("hub-and-spoke")).toBe("hub-and-spoke");
    });

    it("defaults unknown types to linear", () => {
      expect(mapDetectedLayoutType("unknown-layout")).toBe("linear");
    });
  });

  describe("buildDirectionOptionsFromLayout", () => {
    it("builds direction options from detected layout", () => {
      const layout = {
        layoutType: "hub-spoke",
        floorCount: 2,
        galleryNames: ["Egyptian Art", "Greek Art", "Modern Art"],
        floors: [
          {
            name: "Floor 1",
            level: 1,
            galleries: [
              { name: "Egyptian Art", floor: "Floor 1", walkingOrder: 0 },
              { name: "Greek Art", floor: "Floor 1", walkingOrder: 1 },
            ],
          },
          {
            name: "Floor 2",
            level: 2,
            galleries: [
              { name: "Modern Art", floor: "Floor 2", walkingOrder: 2 },
            ],
          },
        ],
      };

      const opts = buildDirectionOptionsFromLayout(layout, "en", "The Met");
      expect(opts.layout).toBe("hub-and-spoke");
      expect(opts.language).toBe("en");
      expect(opts.museumName).toBe("The Met");
      expect(opts.galleryPositions).toBeDefined();
      expect(opts.galleryPositions!.length).toBe(3);
    });

    it("sets galleryPositions to undefined when no floors", () => {
      const layout = {
        layoutType: "linear",
        floorCount: 1,
        galleryNames: ["A", "B"],
      };

      const opts = buildDirectionOptionsFromLayout(layout);
      expect(opts.galleryPositions).toBeUndefined();
    });
  });

  describe("reorderStopsByLayout", () => {
    it("reorders stops to match walking sequence", () => {
      const stops: WalkingStop[] = [
        { title: "Stop C", sectionName: "Modern Art" },
        { title: "Stop A", sectionName: "Egyptian Art" },
        { title: "Stop B", sectionName: "Greek Art" },
      ];

      const sequence = ["Egyptian Art", "Greek Art", "Modern Art"];
      const reordered = reorderStopsByLayout(stops, sequence);

      expect(reordered[0].sectionName).toBe("Egyptian Art");
      expect(reordered[1].sectionName).toBe("Greek Art");
      expect(reordered[2].sectionName).toBe("Modern Art");
    });

    it("preserves order for stops not in sequence", () => {
      const stops: WalkingStop[] = [
        { title: "Stop X", sectionName: "Unknown Section", walkingOrder: 5 },
        { title: "Stop A", sectionName: "Egyptian Art", walkingOrder: 1 },
      ];

      const sequence = ["Egyptian Art"];
      const reordered = reorderStopsByLayout(stops, sequence);
      expect(reordered[0].sectionName).toBe("Egyptian Art");
    });

    it("returns original stops when sequence is empty", () => {
      const stops: WalkingStop[] = [
        { title: "A" },
        { title: "B" },
      ];
      const reordered = reorderStopsByLayout(stops, []);
      expect(reordered).toEqual(stops);
    });

    it("handles fuzzy matching for section names", () => {
      const stops: WalkingStop[] = [
        { title: "Stop", sectionName: "modern" },
        { title: "Stop", sectionName: "Egyptian Art" },
      ];

      const sequence = ["Egyptian Art", "Modern Art"];
      const reordered = reorderStopsByLayout(stops, sequence);
      expect(reordered[0].sectionName).toBe("Egyptian Art");
    });
  });

  describe("generateWalkingDirection with layout", () => {
    it("uses layout type from detected layout for directions", () => {
      const stop1: WalkingStop = { title: "Stop 1", sectionId: "a", sectionName: "Wing A" };
      const stop2: WalkingStop = { title: "Stop 2", sectionId: "b", sectionName: "Wing B" };

      const direction = generateWalkingDirection(1, stop2, stop1, {
        language: "en",
        layout: "hub-and-spoke",
      });

      expect(direction.length).toBeGreaterThan(0);
      expect(typeof direction).toBe("string");
    });

    it("generates all walking directions with layout", () => {
      const stops: WalkingStop[] = [
        { title: "Start", sectionId: "a", sectionName: "Entrance" },
        { title: "Middle", sectionId: "b", sectionName: "Main Hall" },
        { title: "End", sectionId: "c", sectionName: "Exit Wing" },
      ];

      const directions = generateAllWalkingDirections(stops, {
        language: "en",
        layout: "campus",
      });

      expect(directions).toHaveLength(3);
      directions.forEach((d) => {
        expect(d.length).toBeGreaterThan(0);
      });
    });
  });
});

// =============================================================================
// 12. TEMPLATE TOUR INTEGRATION
// =============================================================================

describe("Template tour with layout data", () => {
  it("uses layout gallery names for section hints", () => {
    const opts: TemplateTourOptions = {
      museumId: "layout-test",
      museumName: "Layout Test Museum",
      city: "Test City",
      layout: {
        layoutType: "linear",
        floorCount: 1,
        galleryNames: ["Ancient Egypt", "Classical Greece", "Roman Empire", "Medieval", "Renaissance", "Baroque"],
        walkingSequence: ["Ancient Egypt", "Classical Greece", "Roman Empire", "Medieval", "Renaissance", "Baroque"],
        confidence: 0.7,
      },
    };

    const plan = generateTemplateTour(opts);
    expect(plan.stops.length).toBeGreaterThanOrEqual(6);

    // The first stop should use the first gallery name from layout
    expect(plan.stops[0].sectionHint).toContain("Ancient Egypt");
  });

  it("uses walking sequence over gallery names when available", () => {
    const opts: TemplateTourOptions = {
      museumId: "seq-test",
      museumName: "Sequence Test Museum",
      city: "Test City",
      layout: {
        layoutType: "multi-floor",
        floorCount: 2,
        galleryNames: ["C", "A", "B"],
        walkingSequence: ["A", "B", "C"],
        confidence: 0.8,
      },
    };

    const plan = generateTemplateTour(opts);
    // Walking sequence order should be preferred
    expect(plan.stops[0].sectionHint).toContain("A");
    expect(plan.stops[1].sectionHint).toContain("B");
  });

  it("falls back to sectionNames when no layout", () => {
    const opts: TemplateTourOptions = {
      museumId: "fallback-test",
      museumName: "Fallback Museum",
      city: "Test City",
      sectionNames: ["Impressionism", "Post-Impressionism", "Modern", "Contemporary"],
    };

    const plan = generateTemplateTour(opts);
    expect(plan.stops[0].sectionHint).toContain("Impressionism");
  });

  it("adds floor info to section hints for multi-floor layout", () => {
    const opts: TemplateTourOptions = {
      museumId: "floor-test",
      museumName: "Multi-Floor Museum",
      city: "Test City",
      layout: {
        layoutType: "multi-floor",
        floorCount: 3,
        galleryNames: ["A", "B", "C", "D", "E", "F"],
        walkingSequence: ["A", "B", "C", "D", "E", "F"],
        confidence: 0.9,
      },
    };

    const plan = generateTemplateTour(opts);
    // Some stops should have floor info in section hint
    const hasFloorInfo = plan.stops.some(
      (s) => s.sectionHint.toLowerCase().includes("floor"),
    );
    expect(hasFloorInfo).toBe(true);
  });

  it("generates valid tour without layout (backward compat)", () => {
    const opts: TemplateTourOptions = {
      museumId: "compat-test",
      museumName: "Backward Compat Museum",
      city: "Test City",
    };

    const plan = generateTemplateTour(opts);
    expect(plan.stops.length).toBeGreaterThanOrEqual(6);
    expect(plan.isTemplateTour).toBe(true);
    expect(plan.stops.every((s) => s.walkingInstruction?.length > 0)).toBe(true);
  });
});

// =============================================================================
// 13. SCRAPER RESULT TYPE
// =============================================================================

describe("Scraper result type includes layout", () => {
  it("MuseumWebScrapeResult type has optional layout field", () => {
    const withLayout: import("@/lib/ingestion/museum-website-scraper").MuseumWebScrapeResult = {
      success: true,
      museumDomain: "test.com",
      exhibits: [],
      galleries: [],
      layout: {
        layoutType: "linear",
        floorCount: 1,
        galleryNames: ["A"],
        floors: [],
        walkingSequence: ["A"],
        confidence: 0.5,
        detectedFrom: ["floor-plan-page"],
        warnings: [],
      },
      pagesFetched: 1,
      pagesDiscovered: 1,
      warnings: [],
      durationMs: 100,
      robotsAllowed: true,
    };

    const withoutLayout: import("@/lib/ingestion/museum-website-scraper").MuseumWebScrapeResult = {
      success: true,
      museumDomain: "test.com",
      exhibits: [],
      galleries: [],
      pagesFetched: 1,
      pagesDiscovered: 1,
      warnings: [],
      durationMs: 100,
      robotsAllowed: true,
    };

    expect(withLayout.layout).toBeDefined();
    expect(withoutLayout.layout).toBeUndefined();
  });
});

// =============================================================================
// 14. MUSEUM DATA MODEL
// =============================================================================

describe("MuseumData type includes layout", () => {
  it("MuseumData can carry layout info", () => {
    const museumData: import("@/lib/providers/types").MuseumData = {
      id: "test-museum",
      name: "Test Museum",
      city: "Test City",
      sections: [],
      syncMeta: {
        lastSyncedAt: new Date().toISOString(),
        sources: [],
        artworkCount: 0,
        sectionCount: 0,
        isStale: false,
      },
      layout: {
        layoutType: "hub-spoke",
        floorCount: 2,
        galleryNames: ["A", "B"],
        walkingSequence: ["A", "B"],
        confidence: 0.8,
      },
    };

    expect(museumData.layout).toBeDefined();
    expect(museumData.layout!.layoutType).toBe("hub-spoke");
    expect(museumData.layout!.galleryNames).toEqual(["A", "B"]);
  });
});

// =============================================================================
// 15. CONFIDENCE SCORING
// =============================================================================

describe("Layout detection confidence", () => {
  it("gives 0 confidence when no galleries found", async () => {
    const layout = await detectMuseumLayout({
      websiteUrl: "https://empty-museum.example.com",
      skipRobots: true,
      fetcher: mockFetcher({}),
      maxPages: 5,
    });
    expect(layout.confidence).toBe(0);
  });

  it("gives higher confidence for floor-plan-page source", async () => {
    const floorPlanPages: Record<string, string> = {
      "/visit/floor-plan": `
        <html><body>
          <h1>Floor Plan</h1>
          <area alt="Gallery A" coords="0,0,1,1">
          <area alt="Gallery B" coords="0,0,1,1">
          <area alt="Gallery C" coords="0,0,1,1">
          <area alt="Gallery D" coords="0,0,1,1">
          <area alt="Gallery E" coords="0,0,1,1">
          <area alt="Gallery F" coords="0,0,1,1">
        </body></html>
      `,
    };

    const navPages: Record<string, string> = {
      "/visit": `
        <html><body>
          <h1>Plan Your Visit</h1>
          <nav>
            <a href="/gallery/a">Gallery A</a>
            <a href="/gallery/b">Gallery B</a>
            <a href="/gallery/c">Gallery C</a>
          </nav>
        </body></html>
      `,
    };

    const floorPlanLayout = await detectMuseumLayout({
      websiteUrl: "https://floor-museum.example.com",
      skipRobots: true,
      fetcher: mockFetcher(floorPlanPages),
      maxPages: 10,
    });

    const navLayout = await detectMuseumLayout({
      websiteUrl: "https://nav-museum.example.com",
      skipRobots: true,
      fetcher: mockFetcher(navPages),
      maxPages: 10,
    });

    expect(floorPlanLayout.confidence).toBeGreaterThanOrEqual(navLayout.confidence);
  });
});

// =============================================================================
// 16. INGESTION DATA MODEL
// =============================================================================

describe("MuseumIngestionData layout fields", () => {
  it("supports layout fields", () => {
    const data: import("@/lib/content-ingestion/types").MuseumIngestionData = {
      externalId: "test",
      name: "Test Museum",
      city: "Test City",
      layoutType: "multi-floor",
      galleryNames: ["A", "B", "C"],
      layoutData: { floors: [], walkingSequence: ["A", "B", "C"] },
      layoutConfidence: 0.7,
    };

    expect(data.layoutType).toBe("multi-floor");
    expect(data.galleryNames).toHaveLength(3);
    expect(data.layoutConfidence).toBe(0.7);
  });
});

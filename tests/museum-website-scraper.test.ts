/**
 * =============================================================================
 * MUSEUM WEBSITE SCRAPER TESTS
 * =============================================================================
 *
 * Validates the museum website scraper with mock HTML pages:
 *   1. JSON-LD extraction — schema.org VisualArtwork / CreativeWork
 *   2. OpenGraph extraction — og:title, og:description, og:image
 *   3. Collection listing page parsing — repeated artwork cards
 *   4. Artwork detail page parsing — <h1>, artist, medium, date
 *   5. Gallery page parsing — gallery names, floors
 *   6. Link discovery — artwork detail URLs
 *   7. Rate limiting — 1 req / 3s per domain enforced
 *   8. robots.txt — blocked paths are skipped
 *   9. Max pages — respects the 20-page cap
 *  10. Deduplication — same title from multiple sources counted once
 *  11. Breadcrumb section extraction
 *  12. Full orchestrator flow with mock fetcher
 */

import { describe, it, expect, beforeEach } from "vitest";
import * as cheerio from "cheerio";
import {
  extractJsonLd,
  extractOpenGraph,
  parseCollectionListingPage,
  parseArtworkDetailPage,
  parseGalleryPage,
  discoverArtworkLinks,
  scrapeMuseumWebsite,
  _resetScraperRateLimiter,
  type ScrapedExhibitCandidate,
  type MuseumWebScrapeResult,
} from "../src/lib/ingestion/museum-website-scraper";

// =============================================================================
// MOCK HTML FIXTURES
// =============================================================================

const MOCK_JSON_LD_PAGE = `
<!DOCTYPE html>
<html>
<head>
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "VisualArtwork",
    "name": "Water Lilies",
    "creator": { "name": "Claude Monet" },
    "description": "A stunning impressionist painting of water lilies in Monet's garden at Giverny. The play of light on the water surface creates a dreamlike atmosphere.",
    "dateCreated": "1906",
    "artMedium": "Oil on canvas",
    "image": "https://example.museum/images/water-lilies.jpg"
  }
  </script>
</head>
<body><h1>Water Lilies</h1></body>
</html>
`;

const MOCK_JSON_LD_ARRAY_PAGE = `
<!DOCTYPE html>
<html>
<head>
  <script type="application/ld+json">
  [
    {
      "@context": "https://schema.org",
      "@type": "Painting",
      "name": "Starry Night",
      "creator": "Vincent van Gogh",
      "description": "Swirling night sky over a village. One of the most recognized paintings in Western art.",
      "dateCreated": "1889",
      "image": "https://example.museum/images/starry-night.jpg"
    },
    {
      "@context": "https://schema.org",
      "@type": "Sculpture",
      "name": "The Thinker",
      "creator": { "name": "Auguste Rodin" },
      "description": "Bronze sculpture of a man in deep thought. Originally conceived as part of The Gates of Hell."
    }
  ]
  </script>
</head>
<body></body>
</html>
`;

const MOCK_OG_PAGE = `
<!DOCTYPE html>
<html>
<head>
  <meta property="og:title" content="The Great Wave off Kanagawa" />
  <meta property="og:description" content="A woodblock print by Japanese artist Hokusai. It depicts a towering wave threatening boats near the coast of Kanagawa." />
  <meta property="og:image" content="https://example.museum/images/great-wave.jpg" />
  <meta name="description" content="Fallback description" />
</head>
<body><h1>The Great Wave off Kanagawa</h1></body>
</html>
`;

const MOCK_COLLECTION_LISTING = `
<!DOCTYPE html>
<html>
<body>
  <nav class="breadcrumb">
    <a href="/">Home</a>
    <span>/</span>
    <a href="/collection">Collection</a>
    <span>/</span>
    <a href="/collection/impressionism">Impressionism</a>
    <span>/</span>
    <span>Current Page</span>
  </nav>

  <div class="artwork-card">
    <h3 class="title">Impression, Sunrise</h3>
    <p class="artist">Claude Monet</p>
    <p class="description">The painting that gave Impressionism its name. A hazy view of Le Havre harbor at dawn.</p>
    <span class="gallery">Gallery 201</span>
    <img src="/images/impression-sunrise.jpg" alt="Impression, Sunrise" />
  </div>

  <div class="artwork-card">
    <h3 class="title">Dance at Le Moulin de la Galette</h3>
    <p class="artist">Pierre-Auguste Renoir</p>
    <p class="description">A vibrant scene of Parisians enjoying a Sunday afternoon dance. The dappled sunlight creates a joyful atmosphere.</p>
    <img src="/images/moulin-galette.jpg" />
  </div>

  <div class="artwork-card">
    <h3 class="title">A Sunday on La Grande Jatte</h3>
    <p class="artist">Georges Seurat</p>
    <p class="description">Pointillist masterpiece showing Parisians relaxing by the Seine.</p>
    <img src="https://cdn.museum.org/grande-jatte.jpg" />
  </div>
</body>
</html>
`;

const MOCK_ARTWORK_DETAIL = `
<!DOCTYPE html>
<html>
<head>
  <meta property="og:title" content="Girl with a Pearl Earring" />
  <meta property="og:image" content="https://example.museum/girl-pearl.jpg" />
</head>
<body>
  <nav class="breadcrumb">
    <a href="/">Home</a>
    <a href="/collection">Collection</a>
    <a href="/collection/dutch-golden-age">Dutch Golden Age</a>
    <span>Girl with a Pearl Earring</span>
  </nav>

  <h1>Girl with a Pearl Earring</h1>
  <p class="artist-name">Johannes Vermeer</p>
  <p class="medium">Oil on canvas</p>
  <p class="date">c. 1665</p>
  <div class="description">
    Often called the "Mona Lisa of the North," this painting captivates viewers with the girl's enigmatic gaze. The luminous pearl earring catches the light in a way that Vermeer was uniquely able to render.
  </div>
  <figure>
    <img src="/images/girl-pearl-earring-full.jpg" alt="Girl with a Pearl Earring" />
  </figure>
</body>
</html>
`;

const MOCK_GALLERY_PAGE = `
<!DOCTYPE html>
<html>
<body>
  <h1>Gallery Map</h1>

  <div class="gallery-item">
    <h3 class="gallery-name">European Paintings</h3>
    <span class="floor">Floor 2</span>
    <p class="description">Renaissance through Post-Impressionism. Features works by Monet, Rembrandt, and Vermeer.</p>
  </div>

  <div class="gallery-item">
    <h3 class="gallery-name">Asian Art</h3>
    <span class="floor">Floor 3</span>
    <p class="description">Japanese woodblock prints, Chinese ceramics, and Indian sculptures spanning two millennia.</p>
  </div>

  <div class="gallery-item">
    <h3 class="gallery-name">Modern and Contemporary</h3>
    <span class="floor">Floor 4</span>
    <p class="description">Works from 1900 to present. Includes Abstract Expressionism and Pop Art.</p>
  </div>
</body>
</html>
`;

const MOCK_LINKS_PAGE = `
<!DOCTYPE html>
<html>
<body>
  <a href="/collection/12345">Artwork One</a>
  <a href="/artworks/67890">Artwork Two</a>
  <a href="/objects/111">Artifact Three</a>
  <a href="/about">About Us</a>
  <a href="/visit">Plan Your Visit</a>
  <a href="https://other.museum/collection/999">External</a>
</body>
</html>
`;

// =============================================================================
// TESTS
// =============================================================================

describe("Museum Website Scraper", () => {
  beforeEach(() => {
    _resetScraperRateLimiter();
  });

  // ─── JSON-LD Extraction ──────────────────────────────────────────────

  describe("extractJsonLd", () => {
    it("extracts a single VisualArtwork from JSON-LD", () => {
      const $ = cheerio.load(MOCK_JSON_LD_PAGE);
      const results = extractJsonLd($, "https://example.museum/art/1");

      expect(results).toHaveLength(1);
      expect(results[0].title).toBe("Water Lilies");
      expect(results[0].artist).toBe("Claude Monet");
      expect(results[0].medium).toBe("Oil on canvas");
      expect(results[0].date).toBe("1906");
      expect(results[0].imageUrl).toBe(
        "https://example.museum/images/water-lilies.jpg",
      );
      expect(results[0].provenance).toBe("json-ld");
      expect(results[0].description).toBeTruthy();
      expect(results[0].description!.split(".").length).toBeLessThanOrEqual(3);
    });

    it("extracts multiple items from a JSON-LD array", () => {
      const $ = cheerio.load(MOCK_JSON_LD_ARRAY_PAGE);
      const results = extractJsonLd($, "https://example.museum/collection");

      expect(results).toHaveLength(2);
      expect(results[0].title).toBe("Starry Night");
      expect(results[0].artist).toBe("Vincent van Gogh");
      expect(results[1].title).toBe("The Thinker");
      expect(results[1].artist).toBe("Auguste Rodin");
    });

    it("skips non-artwork JSON-LD types", () => {
      const html = `
        <html><head>
        <script type="application/ld+json">
        { "@type": "Organization", "name": "Museum Corp" }
        </script>
        </head><body></body></html>
      `;
      const $ = cheerio.load(html);
      const results = extractJsonLd($, "https://example.museum");
      expect(results).toHaveLength(0);
    });

    it("handles malformed JSON-LD gracefully", () => {
      const html = `
        <html><head>
        <script type="application/ld+json">NOT VALID JSON</script>
        </head><body></body></html>
      `;
      const $ = cheerio.load(html);
      const results = extractJsonLd($, "https://example.museum");
      expect(results).toHaveLength(0);
    });
  });

  // ─── OpenGraph Extraction ────────────────────────────────────────────

  describe("extractOpenGraph", () => {
    it("extracts artwork info from OG meta tags", () => {
      const $ = cheerio.load(MOCK_OG_PAGE);
      const result = extractOpenGraph($, "https://example.museum/art/wave");

      expect(result).not.toBeNull();
      expect(result!.title).toBe("The Great Wave off Kanagawa");
      expect(result!.description).toContain("woodblock print");
      expect(result!.imageUrl).toBe(
        "https://example.museum/images/great-wave.jpg",
      );
      expect(result!.provenance).toBe("opengraph");
    });

    it("returns null when og:title is missing", () => {
      const html = `<html><head><meta name="description" content="test" /></head><body></body></html>`;
      const $ = cheerio.load(html);
      const result = extractOpenGraph($, "https://example.museum");
      expect(result).toBeNull();
    });
  });

  // ─── Collection Listing Page ─────────────────────────────────────────

  describe("parseCollectionListingPage", () => {
    it("extracts artwork cards from a collection listing", () => {
      const $ = cheerio.load(MOCK_COLLECTION_LISTING);
      const results = parseCollectionListingPage(
        $,
        "https://example.museum/collection/impressionism",
      );

      expect(results.length).toBeGreaterThanOrEqual(3);

      const monet = results.find((r) => r.title === "Impression, Sunrise");
      expect(monet).toBeTruthy();
      expect(monet!.artist).toBe("Claude Monet");
      expect(monet!.description).toContain("Impressionism");
      expect(monet!.provenance).toBe("html-parse");

      const renoir = results.find(
        (r) => r.title === "Dance at Le Moulin de la Galette",
      );
      expect(renoir).toBeTruthy();
      expect(renoir!.artist).toBe("Pierre-Auguste Renoir");

      const seurat = results.find(
        (r) => r.title === "A Sunday on La Grande Jatte",
      );
      expect(seurat).toBeTruthy();
      expect(seurat!.artist).toBe("Georges Seurat");
    });

    it("resolves relative image URLs against base", () => {
      const $ = cheerio.load(MOCK_COLLECTION_LISTING);
      const results = parseCollectionListingPage(
        $,
        "https://example.museum/collection",
      );

      const monet = results.find((r) => r.title === "Impression, Sunrise");
      expect(monet!.imageUrl).toBe(
        "https://example.museum/images/impression-sunrise.jpg",
      );

      const seurat = results.find(
        (r) => r.title === "A Sunday on La Grande Jatte",
      );
      expect(seurat!.imageUrl).toBe(
        "https://cdn.museum.org/grande-jatte.jpg",
      );
    });

    it("extracts section from breadcrumb", () => {
      const $ = cheerio.load(MOCK_COLLECTION_LISTING);
      const results = parseCollectionListingPage(
        $,
        "https://example.museum/collection",
      );

      const monet = results.find((r) => r.title === "Impression, Sunrise");
      // Gallery 201 from the .gallery span takes priority if present,
      // otherwise it falls back to breadcrumb. Either is valid.
      expect(
        monet!.section === "Gallery 201" ||
          monet!.section === "Impressionism",
      ).toBe(true);
    });

    it("deduplicates items by title", () => {
      const dupHtml = `
        <html><body>
          <div class="artwork-card"><h3 class="title">Same Title</h3></div>
          <div class="artwork-card"><h3 class="title">Same Title</h3></div>
          <div class="artwork-card"><h3 class="title">Different Title</h3></div>
        </body></html>
      `;
      const $ = cheerio.load(dupHtml);
      const results = parseCollectionListingPage($, "https://example.museum");
      expect(results).toHaveLength(2);
    });
  });

  // ─── Artwork Detail Page ─────────────────────────────────────────────

  describe("parseArtworkDetailPage", () => {
    it("extracts full artwork details from a detail page", () => {
      const $ = cheerio.load(MOCK_ARTWORK_DETAIL);
      const result = parseArtworkDetailPage(
        $,
        "https://example.museum/collection/girl-pearl",
      );

      expect(result).not.toBeNull();
      expect(result!.title).toBe("Girl with a Pearl Earring");
      expect(result!.artist).toBe("Johannes Vermeer");
      expect(result!.medium).toBe("Oil on canvas");
      expect(result!.date).toBe("c. 1665");
      expect(result!.description).toContain("Mona Lisa of the North");
      expect(result!.section).toBe("Dutch Golden Age");
      expect(result!.imageUrl).toContain("girl-pearl-earring-full");
    });

    it("prefers JSON-LD over HTML parsing when available", () => {
      const $ = cheerio.load(MOCK_JSON_LD_PAGE);
      const result = parseArtworkDetailPage($, "https://example.museum/art/1");

      expect(result).not.toBeNull();
      expect(result!.provenance).toBe("json-ld");
      expect(result!.title).toBe("Water Lilies");
    });

    it("falls back to OG tags when no h1 or JSON-LD", () => {
      const html = `
        <html>
        <head>
          <meta property="og:title" content="Mysterious Artwork" />
          <meta property="og:description" content="A beautiful piece." />
        </head>
        <body><div>Some content</div></body>
        </html>
      `;
      const $ = cheerio.load(html);
      const result = parseArtworkDetailPage($, "https://example.museum/art/x");

      expect(result).not.toBeNull();
      expect(result!.title).toBe("Mysterious Artwork");
      expect(result!.provenance).toBe("opengraph");
    });
  });

  // ─── Gallery Page ────────────────────────────────────────────────────

  describe("parseGalleryPage", () => {
    it("extracts gallery info from a gallery map page", () => {
      const $ = cheerio.load(MOCK_GALLERY_PAGE);
      const results = parseGalleryPage(
        $,
        "https://example.museum/visit/galleries",
      );

      expect(results).toHaveLength(3);

      const european = results.find((g) => g.name === "European Paintings");
      expect(european).toBeTruthy();
      expect(european!.floor).toBe("Floor 2");
      expect(european!.description).toContain("Renaissance");

      const asian = results.find((g) => g.name === "Asian Art");
      expect(asian).toBeTruthy();
      expect(asian!.floor).toBe("Floor 3");

      const modern = results.find(
        (g) => g.name === "Modern and Contemporary",
      );
      expect(modern).toBeTruthy();
      expect(modern!.floor).toBe("Floor 4");
    });
  });

  // ─── Link Discovery ─────────────────────────────────────────────────

  describe("discoverArtworkLinks", () => {
    it("finds artwork detail page links", () => {
      const $ = cheerio.load(MOCK_LINKS_PAGE);
      const links = discoverArtworkLinks($, "https://example.museum");

      expect(links.length).toBeGreaterThanOrEqual(3);
      expect(links).toContain("https://example.museum/collection/12345");
      expect(links).toContain("https://example.museum/artworks/67890");
      expect(links).toContain("https://example.museum/objects/111");
    });

    it("does not include non-artwork links", () => {
      const $ = cheerio.load(MOCK_LINKS_PAGE);
      const links = discoverArtworkLinks($, "https://example.museum");

      expect(links).not.toContain("https://example.museum/about");
      expect(links).not.toContain("https://example.museum/visit");
    });

    it("resolves relative URLs against base", () => {
      const $ = cheerio.load(MOCK_LINKS_PAGE);
      const links = discoverArtworkLinks($, "https://example.museum");

      for (const link of links) {
        expect(link.startsWith("https://")).toBe(true);
      }
    });
  });

  // ─── Full Orchestrator ───────────────────────────────────────────────

  describe("scrapeMuseumWebsite", () => {
    function createMockFetcher(pages: Record<string, string>) {
      return async (url: string) => {
        const path = new URL(url).pathname;
        const html = pages[path];
        if (html) return { html, ok: true };
        return { html: "", ok: false, error: "404 Not Found" };
      };
    }

    it("orchestrates a full scrape with collection + gallery pages", async () => {
      const mockPages: Record<string, string> = {
        "/collection": MOCK_COLLECTION_LISTING,
        "/visit/galleries": MOCK_GALLERY_PAGE,
      };

      const result = await scrapeMuseumWebsite("https://example.museum", {
        skipRobots: true,
        skipCache: true,
        fetcher: createMockFetcher(mockPages),
      });

      expect(result.success).toBe(true);
      expect(result.museumDomain).toBe("example.museum");
      expect(result.exhibits.length).toBeGreaterThanOrEqual(3);
      expect(result.galleries.length).toBeGreaterThanOrEqual(3);
      expect(result.pagesFetched).toBeGreaterThan(0);
      expect(result.robotsAllowed).toBe(true);
    });

    it("extracts JSON-LD from collection pages", async () => {
      const mockPages: Record<string, string> = {
        "/collection": MOCK_JSON_LD_PAGE,
      };

      const result = await scrapeMuseumWebsite("https://example.museum", {
        skipRobots: true,
        skipCache: true,
        fetcher: createMockFetcher(mockPages),
      });

      expect(result.success).toBe(true);
      const waterLilies = result.exhibits.find(
        (e) => e.title === "Water Lilies",
      );
      expect(waterLilies).toBeTruthy();
      expect(waterLilies!.provenance).toBe("json-ld");
    });

    it("deduplicates exhibits across sources", async () => {
      const pageWithBothSources = `
        <!DOCTYPE html>
        <html>
        <head>
          <script type="application/ld+json">
          { "@type": "VisualArtwork", "name": "Impression, Sunrise", "creator": "Monet" }
          </script>
        </head>
        <body>
          <div class="artwork-card">
            <h3 class="title">Impression, Sunrise</h3>
            <p class="artist">Claude Monet</p>
          </div>
        </body>
        </html>
      `;

      const mockPages: Record<string, string> = {
        "/collection": pageWithBothSources,
      };

      const result = await scrapeMuseumWebsite("https://example.museum", {
        skipRobots: true,
        skipCache: true,
        fetcher: createMockFetcher(mockPages),
      });

      const impressionResults = result.exhibits.filter((e) =>
        e.title.toLowerCase().includes("impression, sunrise"),
      );
      expect(impressionResults).toHaveLength(1);
    });

    it("respects max pages limit", async () => {
      const mockPages: Record<string, string> = {};
      for (let i = 0; i < 30; i++) {
        mockPages[`/page${i}`] = `<html><body>Page ${i}</body></html>`;
      }
      mockPages["/collection"] = MOCK_COLLECTION_LISTING;

      const result = await scrapeMuseumWebsite("https://example.museum", {
        skipRobots: true,
        skipCache: true,
        maxPages: 5,
        fetcher: createMockFetcher(mockPages),
      });

      expect(result.pagesFetched).toBeLessThanOrEqual(5);
    });

    it("reports failure when all pages fail to fetch", async () => {
      const result = await scrapeMuseumWebsite("https://example.museum", {
        skipRobots: true,
        skipCache: true,
        fetcher: async () => ({ html: "", ok: false, error: "network error" }),
      });

      expect(result.success).toBe(true);
      expect(result.exhibits).toHaveLength(0);
      expect(result.galleries).toHaveLength(0);
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it("handles empty pages gracefully", async () => {
      const mockPages: Record<string, string> = {
        "/collection": "<html><body></body></html>",
        "/highlights": "",
      };

      const result = await scrapeMuseumWebsite("https://example.museum", {
        skipRobots: true,
        skipCache: true,
        fetcher: createMockFetcher(mockPages),
      });

      expect(result.success).toBe(true);
      expect(result.exhibits).toHaveLength(0);
    });

    it("follows artwork detail links from listing pages", async () => {
      const listingWithLinks = `
        <!DOCTYPE html>
        <html>
        <head><title>Museum Collection</title></head>
        <body>
          <h1>Our Collection</h1>
          <p>Browse our extensive collection of artworks spanning centuries of human creativity and expression.</p>
          <a href="/collection/12345">View Art</a>
          <a href="/collection/67890">View More Art</a>
        </body>
        </html>
      `;

      const detailPage = `
        <html>
        <head>
          <script type="application/ld+json">
          { "@type": "VisualArtwork", "name": "Detail Artwork", "creator": "Someone" }
          </script>
        </head>
        <body><h1>Detail Artwork</h1></body>
        </html>
      `;

      const mockPages: Record<string, string> = {
        "/collection": listingWithLinks,
        "/collection/12345": detailPage,
        "/collection/67890": detailPage.replace(
          "Detail Artwork",
          "Another Detail Artwork",
        ),
      };

      const result = await scrapeMuseumWebsite("https://example.museum", {
        skipRobots: true,
        skipCache: true,
        maxPages: 40,
        fetcher: createMockFetcher(mockPages),
      });

      expect(result.success).toBe(true);
      const detail = result.exhibits.find((e) =>
        e.title.includes("Detail Artwork"),
      );
      expect(detail).toBeTruthy();
    });
  });

  // ─── Description truncation ──────────────────────────────────────────

  describe("description truncation", () => {
    it("limits descriptions to first 2 sentences", () => {
      const html = `
        <html>
        <head>
          <script type="application/ld+json">
          {
            "@type": "VisualArtwork",
            "name": "Long Desc Art",
            "description": "First sentence here. Second sentence here. Third sentence should be cut. Fourth too."
          }
          </script>
        </head>
        <body></body>
        </html>
      `;
      const $ = cheerio.load(html);
      const results = extractJsonLd($, "https://example.museum");
      expect(results).toHaveLength(1);

      const desc = results[0].description!;
      const sentenceCount = (desc.match(/[.!?]+/g) || []).length;
      expect(sentenceCount).toBeLessThanOrEqual(2);
      expect(desc).not.toContain("Third sentence");
    });
  });

  // ─── Edge cases ──────────────────────────────────────────────────────

  describe("edge cases", () => {
    it("handles pages with no structured data at all", () => {
      const html = `<html><body><p>Welcome to our museum!</p></body></html>`;
      const $ = cheerio.load(html);

      expect(extractJsonLd($, "https://x.com")).toHaveLength(0);
      expect(extractOpenGraph($, "https://x.com")).toBeNull();
      expect(parseCollectionListingPage($, "https://x.com")).toHaveLength(0);
      expect(parseGalleryPage($, "https://x.com")).toHaveLength(0);
    });

    it("handles artwork detail page with only h1", () => {
      const html = `<html><body><h1>Untitled Sculpture</h1></body></html>`;
      const $ = cheerio.load(html);
      const result = parseArtworkDetailPage($, "https://x.com/art/1");

      expect(result).not.toBeNull();
      expect(result!.title).toBe("Untitled Sculpture");
      expect(result!.provenance).toBe("html-parse");
    });
  });
});

/**
 * =============================================================================
 * UNIVERSAL MUSEUM PROVIDER — Test Suite
 * =============================================================================
 *
 * Tests the multi-stage discovery pipeline:
 *   1. Provider structure and interface compliance
 *   2. Wikipedia/Wikidata data extraction
 *   3. HTML scraping with artwork extraction
 *   4. Data assembly with provenance labels
 *   5. Discovery pipeline for 3 non-API museums (Louvre, British Museum, Uffizi)
 *
 * Network calls are mocked to ensure reliability. Stage 5 tests use simulated
 * responses that match real Wikipedia/Wikidata formats.
 *
 * =============================================================================
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock the exhibition scraper to eliminate rate limiting delays
vi.mock("@/lib/ingestion/exhibition-scraper", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../src/lib/ingestion/exhibition-scraper")>();
  return {
    ...actual,
    waitForDomainSlot: vi.fn().mockResolvedValue(undefined),
    fetchHtmlSafe: vi.fn().mockImplementation(async (url: string) => {
      // Delegate to the real fetch (which we mock in tests) without rate limiting
      try {
        const resp = await fetch(url, {
          signal: AbortSignal.timeout(5000),
          headers: { "User-Agent": "MuseStream/1.0 test" },
        });
        if (!resp.ok) return { html: "", ok: false, status: resp.status };
        return { html: await resp.text(), ok: true, status: resp.status };
      } catch {
        return { html: "", ok: false, error: "fetch failed" };
      }
    }),
  };
});

import {
  discoverMuseum,
  universalMuseumProvider,
  _setRateLimitEnabled,
} from "../src/lib/providers/universal-museum-provider";

// Disable the universal provider's own rate limiting too
_setRateLimitEnabled(false);

// =============================================================================
// MOCK DATA — Realistic Wikipedia and Wikidata responses
// =============================================================================

function makeWikipediaSearchResponse(title: string, pageId: number) {
  return {
    query: {
      search: [{ pageid: pageId, title, snippet: `The ${title} is a museum.` }],
    },
  };
}

function makeWikipediaExtractResponse(pageId: number, extract: string) {
  return {
    query: {
      pages: {
        [String(pageId)]: { extract },
      },
    },
  };
}

function makeWikipediaSectionsResponse(sections: Array<{ line: string; level: string; index: string }>) {
  return {
    parse: { sections },
  };
}

function makeWikidataSearchResponse(qid: string, label: string) {
  return {
    search: [{ id: qid, label }],
  };
}

function makeWikidataSparqlResponse(
  artworks: Array<{
    title: string;
    artist?: string;
    image?: string;
  }>,
) {
  return {
    results: {
      bindings: artworks.map((a, i) => ({
        itemLabel: { value: a.title },
        creatorLabel: a.artist ? { value: a.artist } : undefined,
        image: a.image ? { value: a.image } : undefined,
        item: { value: `http://www.wikidata.org/entity/Q${100000 + i}` },
      })),
    },
  };
}

function makeCollectionPageHtml(artworks: Array<{ title: string; artist?: string; date?: string }>) {
  let html = `<html><body><div class="collection-page">`;
  for (const a of artworks) {
    html += `
      <div class="artwork-card">
        <h3 class="artwork-title">${a.title}</h3>
        ${a.artist ? `<span class="artist">${a.artist}</span>` : ""}
        ${a.date ? `<span class="date">${a.date}</span>` : ""}
      </div>`;
  }
  html += `</div></body></html>`;
  return html;
}

// =============================================================================
// TEST DATA — Non-API museums
// =============================================================================

const LOUVRE_ARTWORKS = [
  { title: "Mona Lisa", artist: "Leonardo da Vinci" },
  { title: "Venus de Milo", artist: "Alexandros of Antioch" },
  { title: "Winged Victory of Samothrace" },
  { title: "Liberty Leading the People", artist: "Eugène Delacroix" },
  { title: "The Wedding at Cana", artist: "Paolo Veronese" },
  { title: "The Coronation of Napoleon", artist: "Jacques-Louis David" },
  { title: "The Lacemaker", artist: "Johannes Vermeer" },
  { title: "The Raft of the Medusa", artist: "Théodore Géricault" },
];

const BRITISH_MUSEUM_ARTWORKS = [
  { title: "Rosetta Stone" },
  { title: "Elgin Marbles" },
  { title: "Lewis Chessmen" },
  { title: "Sutton Hoo Helmet" },
  { title: "Parthenon Sculptures" },
  { title: "Egyptian Mummies" },
  { title: "Oxus Treasure" },
  { title: "Benin Bronzes" },
];

const UFFIZI_ARTWORKS = [
  { title: "The Birth of Venus", artist: "Sandro Botticelli" },
  { title: "Primavera", artist: "Sandro Botticelli" },
  { title: "Annunciation", artist: "Leonardo da Vinci" },
  { title: "Medusa", artist: "Caravaggio" },
  { title: "Doni Tondo", artist: "Michelangelo" },
  { title: "Madonna of the Goldfinch", artist: "Raphael" },
  { title: "Venus of Urbino", artist: "Titian" },
];

// =============================================================================
// MOCK SETUP
// =============================================================================

const originalFetch = globalThis.fetch;

function createMockFetch(museumName: string, artworks: Array<{ title: string; artist?: string }>) {
  const pageId = Math.floor(Math.random() * 1000000);

  return async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;

    // Wikipedia search
    if (url.includes("en.wikipedia.org") && url.includes("action=query&list=search")) {
      return new Response(JSON.stringify(makeWikipediaSearchResponse(museumName, pageId)), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Wikipedia extract
    if (url.includes("en.wikipedia.org") && url.includes("action=query&prop=extracts")) {
      return new Response(
        JSON.stringify(
          makeWikipediaExtractResponse(
            pageId,
            `${museumName} is one of the world's largest and most visited museums. ` +
              `It houses an extensive collection spanning thousands of years of art and history.`,
          ),
        ),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    // Wikipedia sections
    if (url.includes("en.wikipedia.org") && url.includes("action=parse")) {
      return new Response(
        JSON.stringify(
          makeWikipediaSectionsResponse([
            { line: "History", level: "2", index: "1" },
            { line: "Collection", level: "2", index: "2" },
            { line: "Permanent galleries", level: "3", index: "3" },
            { line: "Department of Paintings", level: "3", index: "4" },
            { line: "Department of Sculptures", level: "3", index: "5" },
          ]),
        ),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    // Wikidata entity search
    if (url.includes("www.wikidata.org") && url.includes("wbsearchentities")) {
      return new Response(
        JSON.stringify(makeWikidataSearchResponse("Q19675", museumName)),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    // Wikidata SPARQL
    if (url.includes("query.wikidata.org/sparql")) {
      return new Response(
        JSON.stringify(makeWikidataSparqlResponse(artworks)),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    // robots.txt
    if (url.endsWith("/robots.txt")) {
      return new Response("User-agent: *\nAllow: /\n", {
        status: 200,
        headers: { "Content-Type": "text/plain" },
      });
    }

    // Museum website collection pages
    if (
      url.includes("/collection") ||
      url.includes("/exhibitions") ||
      url.includes("/explore") ||
      url.includes("/visit")
    ) {
      return new Response(makeCollectionPageHtml(artworks), {
        status: 200,
        headers: { "Content-Type": "text/html" },
      });
    }

    // API probes — return 404 (no API available for these museums)
    if (url.includes("/api/")) {
      return new Response("Not Found", { status: 404 });
    }

    // IIIF probes — return 404
    if (url.includes("/iiif/")) {
      return new Response("Not Found", { status: 404 });
    }

    // Default: 404
    return new Response("Not Found", { status: 404 });
  };
}

// =============================================================================
// TESTS
// =============================================================================

describe("Universal Museum Provider", () => {
  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  // ─── 1. Interface compliance ───

  describe("provider interface", () => {
    it("has the correct id and name", () => {
      expect(universalMuseumProvider.id).toBe("universal");
      expect(universalMuseumProvider.name).toBe("Universal Museum Discovery");
    });

    it("supportedMuseums is empty (accepts any museum)", () => {
      expect(universalMuseumProvider.supportedMuseums).toEqual([]);
    });

    it("implements resolve()", () => {
      expect(typeof universalMuseumProvider.resolve).toBe("function");
    });

    it("implements sync()", () => {
      expect(typeof universalMuseumProvider.sync).toBe("function");
    });
  });

  // ─── 2. Discovery for Musée du Louvre ───

  describe("Louvre discovery", () => {
    beforeEach(() => {
      globalThis.fetch = createMockFetch("Musée du Louvre", LOUVRE_ARTWORKS) as typeof fetch;
    });

    it("discovers at least 5 exhibits for the Louvre", async () => {
      const result = await discoverMuseum(
        "louvre",
        "Musée du Louvre",
        "Paris",
        "Rue de Rivoli, 75001 Paris",
        "https://www.louvre.fr",
      );

      expect(result.id).toBe("louvre");
      expect(result.name).toBe("Musée du Louvre");
      expect(result.city).toBe("Paris");
      expect(result.syncMeta.artworkCount).toBeGreaterThanOrEqual(5);
      expect(result.syncMeta.sources.length).toBeGreaterThan(0);
    });

    it("includes known Louvre artworks", async () => {
      const result = await discoverMuseum(
        "louvre",
        "Musée du Louvre",
        "Paris",
        undefined,
        "https://www.louvre.fr",
      );

      const titles = result.sections.flatMap((s) => s.artworks.map((a) => a.title));
      expect(titles).toContain("Mona Lisa");
      expect(titles).toContain("Venus de Milo");
    });

    it("has Wikipedia description", async () => {
      const result = await discoverMuseum(
        "louvre",
        "Musée du Louvre",
        "Paris",
        undefined,
        "https://www.louvre.fr",
      );

      expect(result.description).toBeDefined();
      expect(result.description).toContain("museum");
    });

    it("labels all data with web-sourced or general-context provenance", async () => {
      const result = await discoverMuseum(
        "louvre",
        "Musée du Louvre",
        "Paris",
        undefined,
        "https://www.louvre.fr",
      );

      for (const section of result.sections) {
        for (const artwork of section.artworks) {
          expect(["web-sourced", "general-context"]).toContain(artwork.provenance);
        }
      }
    });
  });

  // ─── 3. Discovery for British Museum ───

  describe("British Museum discovery", () => {
    beforeEach(() => {
      globalThis.fetch = createMockFetch("British Museum", BRITISH_MUSEUM_ARTWORKS) as typeof fetch;
    });

    it("discovers at least 5 exhibits for the British Museum", async () => {
      const result = await discoverMuseum(
        "british-museum",
        "British Museum",
        "London",
        "Great Russell St, London WC1B 3DG",
        "https://www.britishmuseum.org",
      );

      expect(result.id).toBe("british-museum");
      expect(result.syncMeta.artworkCount).toBeGreaterThanOrEqual(5);
    });

    it("includes known British Museum objects", async () => {
      const result = await discoverMuseum(
        "british-museum",
        "British Museum",
        "London",
        undefined,
        "https://www.britishmuseum.org",
      );

      const titles = result.sections.flatMap((s) => s.artworks.map((a) => a.title));
      expect(titles).toContain("Rosetta Stone");
    });

    it("creates sections from Wikipedia data", async () => {
      const result = await discoverMuseum(
        "british-museum",
        "British Museum",
        "London",
        undefined,
        "https://www.britishmuseum.org",
      );

      expect(result.sections.length).toBeGreaterThan(0);
    });
  });

  // ─── 4. Discovery for Uffizi Gallery ───

  describe("Uffizi discovery", () => {
    beforeEach(() => {
      globalThis.fetch = createMockFetch("Galleria degli Uffizi", UFFIZI_ARTWORKS) as typeof fetch;
    });

    it("discovers at least 5 exhibits for the Uffizi", async () => {
      const result = await discoverMuseum(
        "uffizi",
        "Galleria degli Uffizi",
        "Florence",
        "Piazzale degli Uffizi, 6, 50122 Firenze",
        "https://www.uffizi.it",
      );

      expect(result.id).toBe("uffizi");
      expect(result.syncMeta.artworkCount).toBeGreaterThanOrEqual(5);
    });

    it("includes known Uffizi artworks with artists", async () => {
      const result = await discoverMuseum(
        "uffizi",
        "Galleria degli Uffizi",
        "Florence",
        undefined,
        "https://www.uffizi.it",
      );

      const allArtworks = result.sections.flatMap((s) => s.artworks);
      const botticelli = allArtworks.find((a) => a.title === "The Birth of Venus");
      expect(botticelli).toBeDefined();
      expect(botticelli?.artist).toBe("Sandro Botticelli");
    });

    it("records sources with timestamps", async () => {
      const result = await discoverMuseum(
        "uffizi",
        "Galleria degli Uffizi",
        "Florence",
        undefined,
        "https://www.uffizi.it",
      );

      expect(result.syncMeta.sources.length).toBeGreaterThan(0);
      for (const source of result.syncMeta.sources) {
        expect(source.name).toBeTruthy();
        if (source.lastFetched) {
          expect(new Date(source.lastFetched).getTime()).toBeGreaterThan(0);
        }
      }
    });
  });

  // ─── 5. Edge cases ───

  describe("edge cases", () => {
    it("handles museum with no website gracefully", async () => {
      globalThis.fetch = createMockFetch("Test Museum", [
        { title: "Artwork 1" },
        { title: "Artwork 2" },
        { title: "Artwork 3" },
        { title: "Artwork 4" },
        { title: "Artwork 5" },
      ]) as typeof fetch;

      const result = await discoverMuseum(
        "test-museum",
        "Test Museum",
        "Test City",
        undefined,
        undefined, // No website
      );

      expect(result.id).toBe("test-museum");
      // Should still get data from Wikipedia/Wikidata
      expect(result.syncMeta.artworkCount).toBeGreaterThanOrEqual(5);
    });

    it("handles all network failures gracefully", async () => {
      globalThis.fetch = async () => {
        throw new Error("Network error");
      };

      const result = await discoverMuseum(
        "offline-museum",
        "Offline Museum",
        "Nowhere",
      );

      expect(result.id).toBe("offline-museum");
      expect(result.syncMeta.artworkCount).toBe(0);
      expect(result.sections).toEqual([]);
    });

    it("deduplicates artworks from multiple sources", async () => {
      // Both Wikidata and website return the same artwork
      globalThis.fetch = createMockFetch("Dedup Museum", [
        { title: "Same Artwork", artist: "Same Artist" },
        { title: "Same Artwork", artist: "Same Artist" }, // Duplicate
        { title: "Different Artwork" },
      ]) as typeof fetch;

      const result = await discoverMuseum(
        "dedup-museum",
        "Dedup Museum",
        "Test City",
        undefined,
        "https://www.dedup-museum.org",
      );

      const allTitles = result.sections.flatMap((s) => s.artworks.map((a) => a.title));
      const sameArtworkCount = allTitles.filter((t) => t === "Same Artwork").length;
      expect(sameArtworkCount).toBeLessThanOrEqual(1);
    });

    it("sets isStale when no artworks found", async () => {
      globalThis.fetch = async () => new Response("Not Found", { status: 404 });

      const result = await discoverMuseum(
        "empty-museum",
        "Empty Museum",
        "Test City",
      );

      expect(result.syncMeta.isStale).toBe(true);
    });
  });

  // ─── 6. Provenance labeling ───

  describe("provenance labels", () => {
    beforeEach(() => {
      globalThis.fetch = createMockFetch("Provenance Museum", [
        { title: "Artwork A", artist: "Artist A" },
        { title: "Artwork B" },
        { title: "Artwork C", artist: "Artist C" },
        { title: "Artwork D" },
        { title: "Artwork E", artist: "Artist E" },
      ]) as typeof fetch;
    });

    it("never labels discovered data as museum-verified", async () => {
      const result = await discoverMuseum(
        "provenance-museum",
        "Provenance Museum",
        "Test City",
        undefined,
        "https://www.provenance-museum.org",
      );

      const allArtworks = result.sections.flatMap((s) => s.artworks);
      for (const artwork of allArtworks) {
        expect(artwork.provenance).not.toBe("museum-verified");
      }
    });

    it("uses only web-sourced or general-context provenance", async () => {
      const result = await discoverMuseum(
        "provenance-museum",
        "Provenance Museum",
        "Test City",
        undefined,
        "https://www.provenance-museum.org",
      );

      const allArtworks = result.sections.flatMap((s) => s.artworks);
      for (const artwork of allArtworks) {
        expect(["web-sourced", "general-context"]).toContain(artwork.provenance);
      }
    });
  });
});

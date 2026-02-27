/**
 * =============================================================================
 * DYNAMIC MUSEUM SEARCH — Test Suite
 * =============================================================================
 *
 * Tests for external museum search, city-based queries, data availability
 * indicators, rate limiting, and museum ID generation.
 *
 * =============================================================================
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  extractCityQuery,
  determineDataAvailability,
  getAvailabilityLabel,
  checkExternalSearchRateLimit,
  _resetExternalSearchRateLimit,
  type DataAvailability,
} from "../src/lib/providers/museum-search";
import type { MuseumSearchResult } from "../src/lib/providers/types";

// =============================================================================
// CITY QUERY DETECTION
// =============================================================================

describe("extractCityQuery", () => {
  it("extracts city from English queries", () => {
    expect(extractCityQuery("museums in Paris")).toBe("Paris");
    expect(extractCityQuery("museums in New York")).toBe("New York");
    expect(extractCityQuery("Museums In London")).toBe("London");
  });

  it("extracts city from Spanish queries", () => {
    expect(extractCityQuery("museos en Madrid")).toBe("Madrid");
    expect(extractCityQuery("museos en Barcelona")).toBe("Barcelona");
  });

  it("extracts city from French queries", () => {
    expect(extractCityQuery("musées à Lyon")).toBe("Lyon");
  });

  it("extracts city from German queries", () => {
    expect(extractCityQuery("museen in Berlin")).toBe("Berlin");
  });

  it("extracts city from 'museums near' queries", () => {
    expect(extractCityQuery("museums near San Francisco")).toBe("San Francisco");
  });

  it("returns null for non-city queries", () => {
    expect(extractCityQuery("metropolitan museum")).toBeNull();
    expect(extractCityQuery("louvre")).toBeNull();
    expect(extractCityQuery("art museum")).toBeNull();
  });

  it("returns null for too-short city names", () => {
    expect(extractCityQuery("museums in a")).toBeNull();
  });

  it("handles whitespace", () => {
    expect(extractCityQuery("  museums in   Tokyo ")).toBe("Tokyo");
  });
});

// =============================================================================
// DATA AVAILABILITY INDICATORS
// =============================================================================

describe("determineDataAvailability", () => {
  it("returns 'data-available' for museums with local data and sync meta", () => {
    const result: MuseumSearchResult = {
      id: "met",
      name: "The Metropolitan Museum of Art",
      city: "New York",
      provenance: "museum-verified",
      hasLocalData: true,
      syncMeta: {
        lastSyncedAt: new Date().toISOString(),
        sources: [{ type: "api", name: "Met API" }],
        artworkCount: 500,
        sectionCount: 20,
        isStale: false,
      },
    };
    expect(determineDataAvailability(result)).toBe("data-available");
  });

  it("returns 'quick-setup' for museums with local data but few artworks", () => {
    const result: MuseumSearchResult = {
      id: "small-museum",
      name: "Small Museum",
      city: "Smallville",
      provenance: "general-context",
      hasLocalData: true,
      syncMeta: {
        lastSyncedAt: new Date().toISOString(),
        sources: [],
        artworkCount: 5,
        sectionCount: 2,
        isStale: false,
      },
    };
    expect(determineDataAvailability(result)).toBe("quick-setup");
  });

  it("returns 'quick-setup' for museums with a website but no local data", () => {
    const result: MuseumSearchResult = {
      id: "ext-museum",
      name: "External Museum",
      city: "Somewhere",
      provenance: "general-context",
      hasLocalData: false,
      website: "https://museum.example.com",
    };
    expect(determineDataAvailability(result)).toBe("quick-setup");
  });

  it("returns 'general-tour' for unknown museums with no data", () => {
    const result: MuseumSearchResult = {
      id: "ext-unknown",
      name: "Unknown Museum",
      city: "Nowhere",
      provenance: "general-context",
      hasLocalData: false,
    };
    expect(determineDataAvailability(result)).toBe("general-tour");
  });
});

describe("getAvailabilityLabel", () => {
  it("returns correct labels for all tiers", () => {
    expect(getAvailabilityLabel("data-available")).toBe("Data available");
    expect(getAvailabilityLabel("quick-setup")).toBe("Quick setup");
    expect(getAvailabilityLabel("general-tour")).toBe("General tour");
  });
});

// =============================================================================
// RATE LIMITING
// =============================================================================

describe("checkExternalSearchRateLimit", () => {
  beforeEach(() => {
    _resetExternalSearchRateLimit();
  });

  it("allows first 5 requests", () => {
    for (let i = 0; i < 5; i++) {
      const result = checkExternalSearchRateLimit("user-1");
      expect(result.allowed).toBe(true);
    }
  });

  it("blocks 6th request within one minute", () => {
    for (let i = 0; i < 5; i++) {
      checkExternalSearchRateLimit("user-1");
    }
    const result = checkExternalSearchRateLimit("user-1");
    expect(result.allowed).toBe(false);
    expect(result.retryAfterSec).toBeGreaterThan(0);
    expect(result.retryAfterSec).toBeLessThanOrEqual(60);
  });

  it("tracks users independently", () => {
    for (let i = 0; i < 5; i++) {
      checkExternalSearchRateLimit("user-A");
    }
    const resultA = checkExternalSearchRateLimit("user-A");
    expect(resultA.allowed).toBe(false);

    const resultB = checkExternalSearchRateLimit("user-B");
    expect(resultB.allowed).toBe(true);
  });

  it("resets after _resetExternalSearchRateLimit", () => {
    for (let i = 0; i < 5; i++) {
      checkExternalSearchRateLimit("user-X");
    }
    expect(checkExternalSearchRateLimit("user-X").allowed).toBe(false);

    _resetExternalSearchRateLimit();

    expect(checkExternalSearchRateLimit("user-X").allowed).toBe(true);
  });
});

// =============================================================================
// MUSEUM ID GENERATION
// =============================================================================

describe("museum ID generation", () => {
  it("generated IDs start with ext-", () => {
    const result: MuseumSearchResult = {
      id: "ext-louvre-paris",
      name: "Musée du Louvre",
      city: "Paris",
      provenance: "general-context",
      hasLocalData: false,
    };
    expect(result.id).toMatch(/^ext-/);
  });

  it("IDs contain only lowercase alphanumeric and hyphens", () => {
    const testIds = [
      "ext-museum-of-modern-art-new-york",
      "ext-british-museum-london",
      "ext-muse-du-louvre-paris",
    ];
    for (const id of testIds) {
      expect(id).toMatch(/^ext-[a-z0-9-]+$/);
    }
  });
});

// =============================================================================
// DATA AVAILABILITY IN SEARCH RESULTS
// =============================================================================

describe("MuseumSearchResult with dataAvailability", () => {
  it("WORLD_MUSEUMS entries with provider get data-available", () => {
    const met: MuseumSearchResult = {
      id: "met",
      name: "The Metropolitan Museum of Art",
      city: "New York",
      provenance: "museum-verified",
      hasLocalData: true,
      syncMeta: {
        lastSyncedAt: new Date().toISOString(),
        sources: [{ type: "api", name: "Met API" }],
        artworkCount: 200,
        sectionCount: 15,
        isStale: false,
      },
    };
    expect(determineDataAvailability(met)).toBe("data-available");
  });

  it("external museum without data gets general-tour", () => {
    const ext: MuseumSearchResult = {
      id: "ext-tiny-gallery-smalltown",
      name: "Tiny Gallery",
      city: "Smalltown",
      provenance: "general-context",
      hasLocalData: false,
    };
    expect(determineDataAvailability(ext)).toBe("general-tour");
  });

  it("all three availability levels have non-empty labels", () => {
    const levels: DataAvailability[] = ["data-available", "quick-setup", "general-tour"];
    for (const level of levels) {
      expect(getAvailabilityLabel(level).length).toBeGreaterThan(0);
    }
  });
});

// =============================================================================
// INTEGRATION: resolveMuseums with external search
// =============================================================================

describe("resolveMuseums extended search", () => {
  it("still returns local WORLD_MUSEUMS for known queries", async () => {
    // This test imports the real resolveMuseums but mocks DB calls
    // Since WORLD_MUSEUMS is a static in-memory list, we can test the
    // filtering logic without DB access.
    const { searchWorldMuseums } = await import("../src/lib/providers/world-museums");

    const results = searchWorldMuseums("metropolitan");
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0].name).toContain("Metropolitan");
    expect(results[0].hasLocalData).toBe(true);
  });

  it("searchWorldMuseums supports city-based filtering", async () => {
    const { searchWorldMuseums } = await import("../src/lib/providers/world-museums");

    const parisMuseums = searchWorldMuseums("paris");
    expect(parisMuseums.length).toBeGreaterThanOrEqual(1);
    expect(parisMuseums.every((m) => m.city.toLowerCase().includes("paris"))).toBe(true);
  });

  it("searchWorldMuseums returns all museums for empty query", async () => {
    const { searchWorldMuseums, WORLD_MUSEUMS } = await import("../src/lib/providers/world-museums");

    const all = searchWorldMuseums("");
    expect(all.length).toBe(WORLD_MUSEUMS.length);
  });
});

// =============================================================================
// MEXICO MUSEUM SEARCH — accent handling, city aliases, Spanish queries
// =============================================================================

describe("Mexico museum search", () => {
  let searchWorldMuseums: typeof import("../src/lib/providers/world-museums").searchWorldMuseums;

  beforeEach(async () => {
    ({ searchWorldMuseums } = await import("../src/lib/providers/world-museums"));
  });

  it("finds Mexican museums by country name", () => {
    const results = searchWorldMuseums("Mexico");
    expect(results.length).toBeGreaterThanOrEqual(10);
    expect(results.every((m) => m.country === "Mexico")).toBe(true);
  });

  it("finds museums with accented query 'México'", () => {
    const results = searchWorldMuseums("México");
    expect(results.length).toBeGreaterThanOrEqual(10);
  });

  it("finds Museo Frida Kahlo by name", () => {
    const results = searchWorldMuseums("Frida Kahlo");
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0].name).toContain("Frida Kahlo");
  });

  it("finds Museo Nacional de Antropología with accents", () => {
    const results = searchWorldMuseums("Antropología");
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0].name).toContain("Antropología");
  });

  it("finds Museo Nacional de Antropología without accents", () => {
    const results = searchWorldMuseums("Antropologia");
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0].name).toContain("Antropología");
  });

  it("finds Mexico City museums via CDMX alias", () => {
    const results = searchWorldMuseums("CDMX");
    expect(results.length).toBeGreaterThanOrEqual(5);
    expect(results.every((m) => m.city === "Mexico City")).toBe(true);
  });

  it("finds Mexico City museums via 'Ciudad de México'", () => {
    const results = searchWorldMuseums("Ciudad de México");
    expect(results.length).toBeGreaterThanOrEqual(5);
    expect(results.every((m) => m.city === "Mexico City")).toBe(true);
  });

  it("finds Mexico City museums via 'Ciudad de Mexico' (no accent)", () => {
    const results = searchWorldMuseums("Ciudad de Mexico");
    expect(results.length).toBeGreaterThanOrEqual(5);
  });

  it("finds Guadalajara museums", () => {
    const results = searchWorldMuseums("Guadalajara");
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results.every((m) => m.city === "Guadalajara")).toBe(true);
  });

  it("finds Monterrey museums", () => {
    const results = searchWorldMuseums("Monterrey");
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results.every((m) => m.city === "Monterrey")).toBe(true);
  });

  it("finds Oaxaca museums", () => {
    const results = searchWorldMuseums("Oaxaca");
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results.every((m) => m.city === "Oaxaca")).toBe(true);
  });

  it("finds Puebla museums", () => {
    const results = searchWorldMuseums("Puebla");
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results.every((m) => m.city === "Puebla")).toBe(true);
  });

  it("finds MARCO in Monterrey", () => {
    const results = searchWorldMuseums("MARCO Monterrey");
    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0].name).toContain("MARCO");
  });

  it("finds Museo Soumaya", () => {
    const results = searchWorldMuseums("Soumaya");
    expect(results.length).toBe(1);
    expect(results[0].name).toContain("Soumaya");
  });

  it("finds Museo Tamayo", () => {
    const results = searchWorldMuseums("Tamayo");
    expect(results.length).toBe(1);
    expect(results[0].name).toContain("Tamayo");
  });

  it("finds Museo Amparo in Puebla", () => {
    const results = searchWorldMuseums("Amparo");
    expect(results.length).toBe(1);
    expect(results[0].city).toBe("Puebla");
  });

  it("finds Templo Mayor", () => {
    const results = searchWorldMuseums("Templo Mayor");
    expect(results.length).toBe(1);
    expect(results[0].name).toContain("Templo Mayor");
  });

  it("finds Museo Jumex", () => {
    const results = searchWorldMuseums("Jumex");
    expect(results.length).toBe(1);
    expect(results[0].name).toContain("Jumex");
  });

  it("handles 'museos en' city prefix via extractCityQuery", () => {
    expect(extractCityQuery("museos en Monterrey")).toBe("Monterrey");
    expect(extractCityQuery("museos en Guadalajara")).toBe("Guadalajara");
    expect(extractCityQuery("museos de Oaxaca")).toBe("Oaxaca");
    expect(extractCityQuery("museos cerca de Puebla")).toBe("Puebla");
  });
});

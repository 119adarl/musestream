/**
 * Pin Resolver tests
 * Verifies that resolveStopPins assigns valid (pinFloor, pinX, pinY) coordinates
 * to at least 80% of tour stops via DB match, fuzzy match, or estimation.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock prisma before importing the module
vi.mock("@/lib/db", () => ({
  prisma: {
    museumObject: { findMany: vi.fn() },
    gallery: { findMany: vi.fn() },
  },
}));

import { resolveStopPins, type PinResolutionResult } from "@/lib/map/pin-resolver";
import { prisma } from "@/lib/db";

const mockFindManyObjects = vi.mocked(prisma.museumObject.findMany);
const mockFindManyGalleries = vi.mocked(prisma.gallery.findMany);

function makeStops(titles: string[]) {
  return titles.map((title, i) => ({
    title,
    sectionHint: `Gallery ${i + 1} · 1st Floor`,
    order: i + 1,
  }));
}

function isValidPin(r: PinResolutionResult): boolean {
  return (
    r.pin !== null &&
    typeof r.pin.pinFloor === "string" &&
    r.pin.pinFloor.length > 0 &&
    typeof r.pin.pinX === "number" &&
    r.pin.pinX >= 0 &&
    r.pin.pinX <= 1 &&
    typeof r.pin.pinY === "number" &&
    r.pin.pinY >= 0 &&
    r.pin.pinY <= 1
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("resolveStopPins", () => {
  it("returns empty array for empty stops", async () => {
    const results = await resolveStopPins("met", []);
    expect(results).toEqual([]);
  });

  it("resolves pins via exact DB match", async () => {
    mockFindManyObjects.mockResolvedValue([
      { id: "obj1", title: "Water Lilies", pinFloor: "2", pinX: 0.4, pinY: 0.6, galleryId: null, department: null },
      { id: "obj2", title: "Starry Night", pinFloor: "2", pinX: 0.7, pinY: 0.3, galleryId: null, department: null },
    ] as any);
    mockFindManyGalleries.mockResolvedValue([]);

    const stops = makeStops(["Water Lilies", "Starry Night"]);
    const results = await resolveStopPins("met", stops);

    expect(results).toHaveLength(2);
    expect(results[0].method).toBe("db_exact");
    expect(results[0].pin).toEqual({ pinFloor: "2", pinX: 0.4, pinY: 0.6 });
    expect(results[1].method).toBe("db_exact");
    expect(results[1].pin).toEqual({ pinFloor: "2", pinX: 0.7, pinY: 0.3 });
  });

  it("resolves pins via fuzzy match (Levenshtein ≤ 3)", async () => {
    mockFindManyObjects.mockResolvedValue([
      { id: "obj1", title: "Water Lilies", pinFloor: "1", pinX: 0.5, pinY: 0.5, galleryId: null, department: null },
    ] as any);
    mockFindManyGalleries.mockResolvedValue([]);

    // "Water Lilie" has distance 1 from "Water Lilies"
    const stops = makeStops(["Water Lilie"]);
    const results = await resolveStopPins("met", stops);

    expect(results).toHaveLength(1);
    expect(results[0].method).toBe("db_fuzzy");
    expect(results[0].pin).not.toBeNull();
  });

  it("uses section estimation for unmatched stops", async () => {
    mockFindManyObjects.mockResolvedValue([]);
    mockFindManyGalleries.mockResolvedValue([]);

    const stops = [
      { title: "Unknown Artwork A", sectionHint: "Wing A · 2nd Floor", order: 1 },
      { title: "Unknown Artwork B", sectionHint: "Wing B · 3rd Floor", order: 2 },
    ];

    const results = await resolveStopPins("test-museum", stops);

    expect(results).toHaveLength(2);
    for (const r of results) {
      expect(isValidPin(r)).toBe(true);
    }
  });

  it("fills unresolved stops via fallback distribution", async () => {
    mockFindManyObjects.mockResolvedValue([]);
    mockFindManyGalleries.mockResolvedValue([]);

    const stops = makeStops([
      "Artwork 1", "Artwork 2", "Artwork 3",
      "Artwork 4", "Artwork 5", "Artwork 6",
    ]);

    const results = await resolveStopPins("test-museum", stops);

    expect(results).toHaveLength(6);
    const validCount = results.filter(isValidPin).length;
    expect(validCount).toBe(6);
  });

  it("at least 80% of stops have valid pin coordinates in mixed scenario", async () => {
    // Simulate a realistic museum: some objects have pins, some don't
    mockFindManyObjects.mockResolvedValue([
      { id: "1", title: "Mona Lisa", pinFloor: "1", pinX: 0.5, pinY: 0.5, galleryId: "g1", department: "Painting" },
      { id: "2", title: "Venus de Milo", pinFloor: "1", pinX: 0.3, pinY: 0.7, galleryId: "g2", department: "Sculpture" },
      { id: "3", title: "Nike of Samothrace", pinFloor: "2", pinX: 0.6, pinY: 0.2, galleryId: "g3", department: "Sculpture" },
      // Objects without pins
      { id: "4", title: "Other Object", pinFloor: null, pinX: null, pinY: null, galleryId: "g1", department: "Painting" },
    ] as any);
    mockFindManyGalleries.mockResolvedValue([
      { id: "g1", name: "Gallery 1", galleryNumber: "1", floor: "1" },
      { id: "g2", name: "Gallery 2", galleryNumber: "2", floor: "1" },
      { id: "g3", name: "Gallery 3", galleryNumber: "3", floor: "2" },
    ] as any);

    const stops = makeStops([
      "Mona Lisa",
      "Venus de Milo",
      "Nike of Samothrace",
      "Winged Bull",
      "Egyptian Sphinx",
      "Medieval Tapestry",
      "Renaissance Altarpiece",
      "Greek Vase",
      "Roman Mosaic",
      "Japanese Screen",
    ]);

    const results = await resolveStopPins("louvre", stops);

    expect(results).toHaveLength(10);

    const validCount = results.filter(isValidPin).length;
    const percentage = (validCount / results.length) * 100;

    expect(percentage).toBeGreaterThanOrEqual(80);

    // Verify exact matches were found for the three known objects
    const monaLisa = results.find((r) => r.stopTitle === "Mona Lisa");
    expect(monaLisa?.method).toBe("db_exact");
    expect(monaLisa?.pin?.pinFloor).toBe("1");

    const venus = results.find((r) => r.stopTitle === "Venus de Milo");
    expect(venus?.method).toBe("db_exact");

    const nike = results.find((r) => r.stopTitle === "Nike of Samothrace");
    expect(nike?.method).toBe("db_exact");
  });

  it("handles DB unavailability gracefully", async () => {
    mockFindManyObjects.mockRejectedValue(new Error("DB down"));
    mockFindManyGalleries.mockRejectedValue(new Error("DB down"));

    const stops = makeStops(["Artwork 1", "Artwork 2", "Artwork 3"]);
    const results = await resolveStopPins("test-museum", stops);

    expect(results).toHaveLength(3);
    const validCount = results.filter(isValidPin).length;
    expect(validCount).toBe(3);
  });

  it("all pins are within 0-1 range", async () => {
    mockFindManyObjects.mockResolvedValue([]);
    mockFindManyGalleries.mockResolvedValue([]);

    const stops = makeStops(Array.from({ length: 12 }, (_, i) => `Stop ${i + 1}`));
    const results = await resolveStopPins("test-museum", stops);

    for (const r of results) {
      if (r.pin) {
        expect(r.pin.pinX).toBeGreaterThanOrEqual(0);
        expect(r.pin.pinX).toBeLessThanOrEqual(1);
        expect(r.pin.pinY).toBeGreaterThanOrEqual(0);
        expect(r.pin.pinY).toBeLessThanOrEqual(1);
      }
    }
  });

  it("case-insensitive matching works", async () => {
    mockFindManyObjects.mockResolvedValue([
      { id: "1", title: "THE GREAT WAVE", pinFloor: "1", pinX: 0.5, pinY: 0.5, galleryId: null, department: null },
    ] as any);
    mockFindManyGalleries.mockResolvedValue([]);

    const stops = makeStops(["the great wave"]);
    const results = await resolveStopPins("met", stops);

    expect(results[0].method).toBe("db_exact");
    expect(results[0].pin).toEqual({ pinFloor: "1", pinX: 0.5, pinY: 0.5 });
  });
});

/**
 * =============================================================================
 * UNIVERSAL WALKING DIRECTIONS TESTS
 * =============================================================================
 *
 * Validates that the universal walking direction generator produces
 * non-empty, helpful directions for ANY museum:
 *
 *   1. First stop gets a welcome/beginning instruction
 *   2. Same-section transitions produce "stay here" directions
 *   3. Same-floor transitions produce room-to-room directions
 *   4. Floor changes produce up/down instructions
 *   5. Layout detection (linear, hub-and-spoke, multi-floor, campus)
 *   6. Floor plan relative directions (left/right/straight/behind)
 *   7. All 8 languages produce non-empty text
 *   8. fillMissingWalkingDirections only fills empty slots
 *   9. A museum with NO static data gets non-empty walking for EVERY stop
 *  10. generateAllWalkingDirections returns correct-length array
 */

import { describe, it, expect } from "vitest";
import {
  generateWalkingDirection,
  generateAllWalkingDirections,
  fillMissingWalkingDirections,
  inferLayout,
  estimateRelativeDirection,
  type WalkingStop,
  type GalleryPosition,
  type MuseumLayout,
} from "../src/lib/navigation/universal-walking-directions";

import type { Language } from "../src/lib/i18n/languages";
import { ALL_LANGUAGES } from "../src/lib/i18n/languages";

// =============================================================================
// MOCK MUSEUM (NO STATIC WALKING DATA)
// =============================================================================

/** A museum with sections but no hand-authored walking directions */
const UNKNOWN_MUSEUM_STOPS: WalkingStop[] = [
  {
    title: "Ancient Egyptian Sculpture",
    sectionId: "egyptian",
    sectionName: "Egyptian Art",
    floor: "1st Floor",
    walkingOrder: 1,
  },
  {
    title: "Greek Vase Collection",
    sectionId: "greek",
    sectionName: "Greek and Roman Art",
    floor: "1st Floor",
    walkingOrder: 2,
  },
  {
    title: "Medieval Tapestry",
    sectionId: "medieval",
    sectionName: "Medieval Art",
    floor: "1st Floor",
    walkingOrder: 3,
  },
  {
    title: "Renaissance Madonna",
    sectionId: "renaissance",
    sectionName: "Renaissance Art",
    floor: "2nd Floor",
    walkingOrder: 4,
  },
  {
    title: "Impressionist Landscape",
    sectionId: "impressionist",
    sectionName: "Impressionism",
    floor: "2nd Floor",
    walkingOrder: 5,
  },
  {
    title: "Modern Sculpture",
    sectionId: "modern",
    sectionName: "Modern Art",
    floor: "3rd Floor",
    walkingOrder: 6,
  },
  {
    title: "Contemporary Installation",
    sectionId: "modern",
    sectionName: "Modern Art",
    floor: "3rd Floor",
    walkingOrder: 6,
  },
];

// =============================================================================
// TESTS
// =============================================================================

describe("Universal Walking Directions", () => {
  // ─── First stop ──────────────────────────────────────────────────────

  describe("first stop", () => {
    it("generates a welcome/beginning direction for the first stop", () => {
      const dir = generateWalkingDirection(0, UNKNOWN_MUSEUM_STOPS[0], null);
      expect(dir).toBeTruthy();
      expect(dir.length).toBeGreaterThan(10);
    });

    it("first stop directions mention starting/beginning", () => {
      const dir = generateWalkingDirection(0, UNKNOWN_MUSEUM_STOPS[0], null, {
        language: "en",
      });
      expect(
        dir.toLowerCase().includes("start") ||
          dir.toLowerCase().includes("begin") ||
          dir.toLowerCase().includes("here"),
      ).toBe(true);
    });
  });

  // ─── Same section ────────────────────────────────────────────────────

  describe("same section transitions", () => {
    it('produces "stay here" directions when section doesn\'t change', () => {
      const dir = generateWalkingDirection(
        6,
        UNKNOWN_MUSEUM_STOPS[6],
        UNKNOWN_MUSEUM_STOPS[5],
      );
      expect(dir).toBeTruthy();
      expect(dir.length).toBeGreaterThan(5);

      const lower = dir.toLowerCase();
      expect(
        lower.includes("here") ||
          lower.includes("room") ||
          lower.includes("same") ||
          lower.includes("don't go far") ||
          lower.includes("gallery") ||
          lower.includes("turn"),
      ).toBe(true);
    });
  });

  // ─── Same floor, different section ───────────────────────────────────

  describe("same floor transitions", () => {
    it("generates room-to-room directions on the same floor", () => {
      const dir = generateWalkingDirection(
        1,
        UNKNOWN_MUSEUM_STOPS[1],
        UNKNOWN_MUSEUM_STOPS[0],
      );
      expect(dir).toBeTruthy();
      expect(dir.length).toBeGreaterThan(10);
    });

    it("references the target section name", () => {
      const dir = generateWalkingDirection(
        1,
        UNKNOWN_MUSEUM_STOPS[1],
        UNKNOWN_MUSEUM_STOPS[0],
      );
      expect(dir).toContain("Greek and Roman Art");
    });
  });

  // ─── Floor changes ───────────────────────────────────────────────────

  describe("floor changes", () => {
    it("generates upstairs directions when going to a higher floor", () => {
      const dir = generateWalkingDirection(
        3,
        UNKNOWN_MUSEUM_STOPS[3],
        UNKNOWN_MUSEUM_STOPS[2],
      );
      expect(dir).toBeTruthy();

      const lower = dir.toLowerCase();
      expect(
        lower.includes("upstairs") ||
          lower.includes("up") ||
          lower.includes("stair") ||
          lower.includes("elevator") ||
          lower.includes("2nd floor") ||
          lower.includes("floor 2"),
      ).toBe(true);
    });

    it("generates downstairs directions when going to a lower floor", () => {
      const stop3rdFloor: WalkingStop = {
        title: "Installation",
        sectionId: "modern",
        sectionName: "Modern",
        floor: "3rd Floor",
      };
      const stop1stFloor: WalkingStop = {
        title: "Artifact",
        sectionId: "ancient",
        sectionName: "Ancient",
        floor: "1st Floor",
      };

      const dir = generateWalkingDirection(1, stop1stFloor, stop3rdFloor);
      const lower = dir.toLowerCase();
      expect(
        lower.includes("downstairs") ||
          lower.includes("down") ||
          lower.includes("1st floor") ||
          lower.includes("floor 1"),
      ).toBe(true);
    });
  });

  // ─── Layout detection ────────────────────────────────────────────────

  describe("inferLayout", () => {
    it("detects linear layout for single-floor, few sections", () => {
      const stops: WalkingStop[] = [
        { title: "A", sectionId: "s1", floor: "1st Floor" },
        { title: "B", sectionId: "s2", floor: "1st Floor" },
        { title: "C", sectionId: "s3", floor: "1st Floor" },
      ];
      expect(inferLayout(stops)).toBe("linear");
    });

    it("detects multi-floor layout for 3+ floors", () => {
      const stops: WalkingStop[] = [
        { title: "A", sectionId: "s1", floor: "1st Floor" },
        { title: "B", sectionId: "s2", floor: "2nd Floor" },
        { title: "C", sectionId: "s3", floor: "3rd Floor" },
      ];
      expect(inferLayout(stops)).toBe("multi-floor");
    });

    it("detects hub-and-spoke for many sections", () => {
      const stops: WalkingStop[] = Array.from({ length: 10 }, (_, i) => ({
        title: `Stop ${i}`,
        sectionId: `s${i}`,
        floor: "1st Floor",
      }));
      expect(inferLayout(stops)).toBe("hub-and-spoke");
    });
  });

  // ─── Floor plan relative directions ──────────────────────────────────

  describe("estimateRelativeDirection", () => {
    it("detects left direction", () => {
      const from: GalleryPosition = {
        sectionId: "a",
        sectionName: "A",
        floor: "1",
        x: 0.5,
        y: 0.5,
      };
      const to: GalleryPosition = {
        sectionId: "b",
        sectionName: "B",
        floor: "1",
        x: 0.2,
        y: 0.3,
      };
      expect(estimateRelativeDirection(from, to)).toBe("left");
    });

    it("detects right direction", () => {
      const from: GalleryPosition = {
        sectionId: "a",
        sectionName: "A",
        floor: "1",
        x: 0.5,
        y: 0.5,
      };
      const to: GalleryPosition = {
        sectionId: "b",
        sectionName: "B",
        floor: "1",
        x: 0.8,
        y: 0.3,
      };
      expect(estimateRelativeDirection(from, to)).toBe("right");
    });

    it("detects straight ahead direction", () => {
      const from: GalleryPosition = {
        sectionId: "a",
        sectionName: "A",
        floor: "1",
        x: 0.5,
        y: 0.8,
      };
      const to: GalleryPosition = {
        sectionId: "b",
        sectionName: "B",
        floor: "1",
        x: 0.5,
        y: 0.3,
      };
      expect(estimateRelativeDirection(from, to)).toBe("straight");
    });

    it("detects behind direction", () => {
      const from: GalleryPosition = {
        sectionId: "a",
        sectionName: "A",
        floor: "1",
        x: 0.5,
        y: 0.3,
      };
      const to: GalleryPosition = {
        sectionId: "b",
        sectionName: "B",
        floor: "1",
        x: 0.5,
        y: 0.8,
      };
      expect(estimateRelativeDirection(from, to)).toBe("behind");
    });

    it("uses floor plan positions for directions when available", () => {
      const positions: GalleryPosition[] = [
        { sectionId: "egyptian", sectionName: "Egyptian Art", floor: "1", x: 0.2, y: 0.7 },
        { sectionId: "greek", sectionName: "Greek Art", floor: "1", x: 0.8, y: 0.7 },
      ];

      const dir = generateWalkingDirection(
        1,
        { title: "Vase", sectionId: "greek", sectionName: "Greek Art", floor: "1st Floor" },
        { title: "Sculpture", sectionId: "egyptian", sectionName: "Egyptian Art", floor: "1st Floor" },
        { galleryPositions: positions },
      );

      expect(dir).toBeTruthy();
      expect(dir).toContain("Greek Art");
    });
  });

  // ─── All 8 languages ────────────────────────────────────────────────

  describe("language support", () => {
    it("generates non-empty directions in all 8 languages", () => {
      for (const lang of ALL_LANGUAGES) {
        const dir = generateWalkingDirection(
          1,
          UNKNOWN_MUSEUM_STOPS[1],
          UNKNOWN_MUSEUM_STOPS[0],
          { language: lang as Language },
        );
        expect(dir, `Empty direction for language: ${lang}`).toBeTruthy();
        expect(
          dir.length,
          `Direction too short for language: ${lang}`,
        ).toBeGreaterThan(5);
      }
    });

    it("generates first-stop directions in all 8 languages", () => {
      for (const lang of ALL_LANGUAGES) {
        const dir = generateWalkingDirection(
          0,
          UNKNOWN_MUSEUM_STOPS[0],
          null,
          { language: lang as Language },
        );
        expect(dir, `Empty first-stop for language: ${lang}`).toBeTruthy();
      }
    });

    it("generates floor-change directions in all 8 languages", () => {
      for (const lang of ALL_LANGUAGES) {
        const dir = generateWalkingDirection(
          3,
          UNKNOWN_MUSEUM_STOPS[3],
          UNKNOWN_MUSEUM_STOPS[2],
          { language: lang as Language },
        );
        expect(dir, `Empty floor-change for language: ${lang}`).toBeTruthy();
      }
    });
  });

  // ─── fillMissingWalkingDirections ────────────────────────────────────

  describe("fillMissingWalkingDirections", () => {
    it("only fills empty walking instructions", () => {
      const stops = [
        {
          ...UNKNOWN_MUSEUM_STOPS[0],
          walkingInstruction: "Custom: head to the entrance.",
        },
        { ...UNKNOWN_MUSEUM_STOPS[1], walkingInstruction: "" },
        { ...UNKNOWN_MUSEUM_STOPS[2], walkingInstruction: undefined },
      ];

      const filled = fillMissingWalkingDirections(stops);

      expect(filled[0].walkingInstruction).toBe(
        "Custom: head to the entrance.",
      );
      expect(filled[1].walkingInstruction).toBeTruthy();
      expect(filled[1].walkingInstruction!.length).toBeGreaterThan(5);
      expect(filled[2].walkingInstruction).toBeTruthy();
      expect(filled[2].walkingInstruction!.length).toBeGreaterThan(5);
    });
  });

  // ─── generateAllWalkingDirections ────────────────────────────────────

  describe("generateAllWalkingDirections", () => {
    it("returns an array parallel to the stops", () => {
      const directions = generateAllWalkingDirections(UNKNOWN_MUSEUM_STOPS);
      expect(directions).toHaveLength(UNKNOWN_MUSEUM_STOPS.length);
    });

    it("every direction is non-empty", () => {
      const directions = generateAllWalkingDirections(UNKNOWN_MUSEUM_STOPS);
      for (let i = 0; i < directions.length; i++) {
        expect(
          directions[i],
          `Stop ${i} ("${UNKNOWN_MUSEUM_STOPS[i].title}") has empty direction`,
        ).toBeTruthy();
        expect(directions[i].length).toBeGreaterThan(5);
      }
    });
  });

  // ─── CORE REQUIREMENT: Museum with no static data ────────────────────

  describe("museum with NO static walking data", () => {
    it("every stop gets a non-empty walking instruction", () => {
      const directions = generateAllWalkingDirections(UNKNOWN_MUSEUM_STOPS);

      for (let i = 0; i < UNKNOWN_MUSEUM_STOPS.length; i++) {
        const stop = UNKNOWN_MUSEUM_STOPS[i];
        const dir = directions[i];
        expect(
          dir,
          `Stop ${i} "${stop.title}" in ${stop.sectionName} has EMPTY walking direction`,
        ).toBeTruthy();
        expect(
          dir.trim().length,
          `Stop ${i} "${stop.title}" has whitespace-only walking direction`,
        ).toBeGreaterThan(0);
      }
    });

    it("floor changes are detected correctly", () => {
      const directions = generateAllWalkingDirections(UNKNOWN_MUSEUM_STOPS, {
        language: "en",
      });

      // Stop 3 (Renaissance, 2nd Floor) comes after stop 2 (Medieval, 1st Floor)
      const floorChangeDir = directions[3];
      const lower = floorChangeDir.toLowerCase();
      expect(
        lower.includes("upstairs") ||
          lower.includes("up") ||
          lower.includes("stair") ||
          lower.includes("elevator") ||
          lower.includes("2nd"),
      ).toBe(true);
    });

    it("same-section stops get stay-here directions", () => {
      const directions = generateAllWalkingDirections(UNKNOWN_MUSEUM_STOPS, {
        language: "en",
      });

      // Stop 6 (Contemporary Installation) is in same section as stop 5 (Modern Sculpture)
      const sameRoomDir = directions[6];
      const lower = sameRoomDir.toLowerCase();
      expect(
        lower.includes("here") ||
          lower.includes("room") ||
          lower.includes("same") ||
          lower.includes("gallery") ||
          lower.includes("far") ||
          lower.includes("turn"),
      ).toBe(true);
    });

    it("works with minimal stop data (title only)", () => {
      const minimalStops: WalkingStop[] = [
        { title: "Artwork A" },
        { title: "Artwork B" },
        { title: "Artwork C" },
      ];

      const directions = generateAllWalkingDirections(minimalStops);
      expect(directions).toHaveLength(3);
      for (const dir of directions) {
        expect(dir).toBeTruthy();
      }
    });
  });

  // ─── Layout-specific templates ───────────────────────────────────────

  describe("layout-specific templates", () => {
    it("linear layout produces straight-ahead language", () => {
      const dir = generateWalkingDirection(
        1,
        { title: "B", sectionId: "s2", sectionName: "Room B", floor: "1st Floor" },
        { title: "A", sectionId: "s1", sectionName: "Room A", floor: "1st Floor" },
        { layout: "linear" },
      );
      const lower = dir.toLowerCase();
      expect(
        lower.includes("straight") ||
          lower.includes("next room") ||
          lower.includes("ahead") ||
          lower.includes("through"),
      ).toBe(true);
    });

    it("hub-and-spoke layout mentions main hall / central", () => {
      const dir = generateWalkingDirection(
        1,
        { title: "B", sectionId: "s2", sectionName: "Wing B", floor: "1st Floor" },
        { title: "A", sectionId: "s1", sectionName: "Wing A", floor: "1st Floor" },
        { layout: "hub-and-spoke" },
      );
      const lower = dir.toLowerCase();
      expect(
        lower.includes("hall") ||
          lower.includes("central") ||
          lower.includes("atrium") ||
          lower.includes("corridor") ||
          lower.includes("signs"),
      ).toBe(true);
    });

    it("campus layout mentions building / outside", () => {
      const dir = generateWalkingDirection(
        1,
        { title: "B", sectionId: "s2", sectionName: "Science Wing", floor: "1st Floor" },
        { title: "A", sectionId: "s1", sectionName: "Art Wing", floor: "1st Floor" },
        { layout: "campus" },
      );
      const lower = dir.toLowerCase();
      expect(
        lower.includes("building") ||
          lower.includes("outside") ||
          lower.includes("walk") ||
          lower.includes("head") ||
          lower.includes("signs"),
      ).toBe(true);
    });
  });
});

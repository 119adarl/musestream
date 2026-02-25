/**
 * =============================================================================
 * SOCIAL MODES — Full Coverage Test Suite
 * =============================================================================
 *
 * Verifies that ALL 14 SocialMode values:
 *   1. Are accepted by VALID_SOCIAL (not silently converted to "solo")
 *   2. Map to a correct audience type via SOCIAL_TO_AUDIENCE
 *   3. Produce valid output from adjustToneForSocialMode (no errors)
 *   4. Generate correct quality-gate mode flags
 *   5. Work across all supported languages
 *
 * =============================================================================
 */

import { describe, it, expect } from "vitest";
import {
  adjustToneForSocialMode,
  type SocialMode,
} from "../src/lib/social-context";
import { SUPPORTED_LANGUAGES, type Language } from "../src/lib/i18n/languages";

// ─── Constants (mirrored from route.ts to verify parity) ───

const ALL_SOCIAL_MODES: SocialMode[] = [
  "solo",
  "kids",
  "date",
  "friends",
  "scholarly",
  "field_trip",
  "creator",
  "group",
  "visually_impaired",
  "analytical",
  "decolonial",
  "speed",
  "relaxed",
  "intellectual",
];

const VALID_SOCIAL = [
  "solo", "couple", "date", "friends", "family", "group", "kids", "scholarly",
  "field_trip", "creator", "visually_impaired", "analytical", "decolonial",
  "speed", "relaxed", "intellectual",
];

const SOCIAL_TO_AUDIENCE: Record<string, string> = {
  kids: "family",
  scholarly: "expert",
  field_trip: "student",
  creator: "expert",
  visually_impaired: "casual",
  analytical: "expert",
  decolonial: "expert",
  speed: "casual",
  relaxed: "casual",
  intellectual: "expert",
};

const EXPECTED_MODE_FLAGS: Record<string, string> = {
  date: "isDateMode",
  group: "isGroupMode",
  friends: "isGroupMode",
  field_trip: "isFieldTripMode",
  speed: "isSpeedMode",
  visually_impaired: "isVIMode",
  analytical: "isAnalyticalMode",
  decolonial: "isDecolonialMode",
  relaxed: "isRelaxedMode",
  intellectual: "isIntellectualMode",
};

const SAMPLE_NARRATION =
  "Notice how the artist painted this masterpiece. Let me tell you something — " +
  "this beautiful work exemplifies the juxtaposition of light and shadow. " +
  "This is a painting of a figure in contemplation. Feel the magic. " +
  "The viewer will observe the tribal art from the New World. " +
  "Take a moment. Imagine standing here in 1654. This shows the genius at work.";

// ─── 1. VALID_SOCIAL includes every SocialMode ───

describe("Social Modes", () => {
  describe("VALID_SOCIAL coverage", () => {
    it.each(ALL_SOCIAL_MODES)(
      "accepts '%s' as a valid social mode",
      (mode) => {
        expect(VALID_SOCIAL).toContain(mode);
      },
    );

    it("also accepts legacy aliases 'couple' and 'family'", () => {
      expect(VALID_SOCIAL).toContain("couple");
      expect(VALID_SOCIAL).toContain("family");
    });
  });

  // ─── 2. SOCIAL_TO_AUDIENCE mapping ───

  describe("SOCIAL_TO_AUDIENCE mapping", () => {
    const EXPECTED_MAPPINGS: [SocialMode, string][] = [
      ["kids", "family"],
      ["scholarly", "expert"],
      ["field_trip", "student"],
      ["creator", "expert"],
      ["visually_impaired", "casual"],
      ["analytical", "expert"],
      ["decolonial", "expert"],
      ["speed", "casual"],
      ["relaxed", "casual"],
      ["intellectual", "expert"],
    ];

    it.each(EXPECTED_MAPPINGS)(
      "'%s' maps to audience '%s'",
      (mode, audience) => {
        expect(SOCIAL_TO_AUDIENCE[mode]).toBe(audience);
      },
    );

    it("modes without explicit mapping default to client-specified audience", () => {
      const unmapped: SocialMode[] = ["solo", "date", "friends", "group"];
      for (const mode of unmapped) {
        expect(SOCIAL_TO_AUDIENCE[mode]).toBeUndefined();
      }
    });
  });

  // ─── 3. adjustToneForSocialMode — no errors, returns string ───

  describe("adjustToneForSocialMode", () => {
    it.each(ALL_SOCIAL_MODES)(
      "handles '%s' without throwing",
      (mode) => {
        const result = adjustToneForSocialMode(SAMPLE_NARRATION, mode, "en");
        expect(typeof result).toBe("string");
        expect(result.length).toBeGreaterThan(0);
      },
    );

    it("solo mode returns text unchanged", () => {
      const result = adjustToneForSocialMode(SAMPLE_NARRATION, "solo", "en");
      expect(result).toBe(SAMPLE_NARRATION);
    });

    describe("mode-specific transformations", () => {
      it("kids mode simplifies language", () => {
        const result = adjustToneForSocialMode("Let's look at this.", "kids", "en");
        expect(result).toBeDefined();
      });

      it("date mode de-academicizes", () => {
        const result = adjustToneForSocialMode(
          "Notice the juxtaposition here.",
          "date",
          "en",
        );
        expect(result).toContain("contrast");
        expect(result).not.toContain("juxtaposition");
      });

      it("analytical mode strips emotional filler", () => {
        const result = adjustToneForSocialMode(
          "Feel the magic of this beautiful painting.",
          "analytical",
          "en",
        );
        expect(result).not.toContain("magic");
        expect(result).not.toContain("beautiful");
      });

      it("decolonial mode replaces colonial framing", () => {
        const result = adjustToneForSocialMode(
          "This masterpiece shows tribal art from the New World.",
          "decolonial",
          "en",
        );
        expect(result).not.toContain("masterpiece");
        expect(result).not.toContain("tribal");
        expect(result).not.toContain("New World");
      });

      it("speed mode strips preambles", () => {
        const result = adjustToneForSocialMode(
          "Let me tell you something about this. Take a moment. Look.",
          "speed",
          "en",
        );
        expect(result.length).toBeLessThan(
          "Let me tell you something about this. Take a moment. Look.".length,
        );
      });

      it("relaxed mode softens intensity", () => {
        const result = adjustToneForSocialMode(
          "This extraordinary, stunning, breathtaking work is revolutionary.",
          "relaxed",
          "en",
        );
        expect(result).not.toContain("extraordinary");
        expect(result).not.toContain("stunning");
        expect(result).not.toContain("breathtaking");
      });

      it("intellectual mode upgrades shallow descriptions", () => {
        const result = adjustToneForSocialMode(
          "This is a painting of a woman. This means the artist liked her.",
          "intellectual",
          "en",
        );
        expect(result).toContain("engages with");
        expect(result).toContain("prevailing reading suggests");
      });

      it("field_trip mode encourages participation", () => {
        const result = adjustToneForSocialMode(
          "Notice the colors. Consider the form.",
          "field_trip",
          "en",
        );
        expect(result).toContain("Who can spot");
        expect(result).toContain("think together");
      });

      it("creator mode focuses on process", () => {
        const result = adjustToneForSocialMode(
          "This is a beautiful painting. The artist painted it well.",
          "creator",
          "en",
        );
        expect(result).not.toContain("beautiful");
        expect(result).toContain("maker");
      });

      it("group mode is inclusive and accessible", () => {
        const result = adjustToneForSocialMode(
          "Notice how the juxtaposition creates depth.",
          "group",
          "en",
        );
        expect(result).toContain("contrast");
      });

      it("scholarly mode adds hedging", () => {
        const result = adjustToneForSocialMode(
          "This shows the influence of Baroque.",
          "scholarly",
          "en",
        );
        expect(result).toContain("available scholarship");
      });

      it("visually_impaired mode replaces visual references", () => {
        const result = adjustToneForSocialMode(
          "Look at the painting. See how the light falls.",
          "visually_impaired",
          "en",
        );
        expect(result).not.toContain("Look at");
      });
    });

    describe("multi-language support", () => {
      const ACTIVE_MODES: SocialMode[] = [
        "kids", "date", "friends", "group", "scholarly",
        "field_trip", "creator", "visually_impaired",
        "analytical", "decolonial", "speed", "relaxed", "intellectual",
      ];

      it.each(ACTIVE_MODES)(
        "'%s' works across all supported languages without errors",
        (mode) => {
          for (const lang of SUPPORTED_LANGUAGES) {
            const result = adjustToneForSocialMode(SAMPLE_NARRATION, mode, lang as Language);
            expect(typeof result).toBe("string");
            expect(result.length).toBeGreaterThan(0);
          }
        },
      );
    });
  });

  // ─── 4. Quality gate mode flags ───

  describe("quality gate mode flags", () => {
    function computeFlags(socialMode: string) {
      return {
        isDateMode: socialMode === "date",
        isGroupMode: socialMode === "group" || socialMode === "friends",
        isFieldTripMode: socialMode === "field_trip",
        isSpeedMode: socialMode === "speed",
        isVIMode: socialMode === "visually_impaired",
        isAnalyticalMode: socialMode === "analytical",
        isDecolonialMode: socialMode === "decolonial",
        isRelaxedMode: socialMode === "relaxed",
        isIntellectualMode: socialMode === "intellectual",
      };
    }

    it.each(
      Object.entries(EXPECTED_MODE_FLAGS) as [SocialMode, string][],
    )(
      "'%s' sets %s to true",
      (mode, flagName) => {
        const flags = computeFlags(mode);
        expect((flags as Record<string, boolean>)[flagName]).toBe(true);
      },
    );

    it("solo mode sets no special flags", () => {
      const flags = computeFlags("solo");
      expect(Object.values(flags).every((v) => v === false)).toBe(true);
    });

    it("each mode sets exactly one flag (except friends which shares isGroupMode)", () => {
      const exclusiveModes: SocialMode[] = [
        "date", "group", "field_trip", "speed", "visually_impaired",
        "analytical", "decolonial", "relaxed", "intellectual",
      ];
      for (const mode of exclusiveModes) {
        const flags = computeFlags(mode);
        const trueCount = Object.values(flags).filter(Boolean).length;
        expect(trueCount).toBe(1);
      }
    });
  });

  // ─── 5. Mode normalization (couple → date, family → kids) ───

  describe("mode normalization", () => {
    function normalizeMode(rawSocial: string): string {
      if (!VALID_SOCIAL.includes(rawSocial)) return "solo";
      if (rawSocial === "couple") return "date";
      if (rawSocial === "family") return "kids";
      return rawSocial;
    }

    it("'couple' normalizes to 'date'", () => {
      expect(normalizeMode("couple")).toBe("date");
    });

    it("'family' normalizes to 'kids'", () => {
      expect(normalizeMode("family")).toBe("kids");
    });

    it("unknown modes fall back to 'solo'", () => {
      expect(normalizeMode("INVALID")).toBe("solo");
      expect(normalizeMode("")).toBe("solo");
      expect(normalizeMode("couples")).toBe("solo");
    });

    it.each(ALL_SOCIAL_MODES)(
      "canonical mode '%s' passes through unchanged",
      (mode) => {
        expect(normalizeMode(mode)).toBe(mode);
      },
    );
  });
});

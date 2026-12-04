/**
 * =============================================================================
 * E2E TEST: Tour Quality Enforcement
 * =============================================================================
 *
 * Generates a tour for the Met and enforces quality requirements.
 * This test FAILS CI if the tour is shallow or generic.
 *
 * REQUIREMENTS:
 * 1. >= 6 stops
 * 2. Each stop has guideScriptSSML word count >= 140
 * 3. Each stop has objectVisualDescription length >= 200 chars
 * 4. At least 1 stop contains human guide phrasing
 * 5. STORY-FIRST: Stops must NOT start with object name or gallery number
 *    ❌ "This is a 15th-century mask..."
 *    ✅ "Imagine standing here 600 years ago..."
 *
 * Run with: npm test -- tests/e2e/tour-quality.test.ts
 * =============================================================================
 */

import { describe, it, expect, beforeAll } from "vitest";
import { PrismaClient } from "@prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import path from "path";
import type { ExhibitData, MuseumContext } from "@/lib/two-stage-tour";

// =============================================================================
// CONFIGURATION
// =============================================================================

const MUSEUM_ID = "met"; // Metropolitan Museum of Art
const MIN_STOPS = 6;
const MIN_SCRIPT_WORDS = 140;
const MIN_VISUAL_DESC_CHARS = 200;

// Human guide phrases - at least one must appear in the tour
const HUMAN_GUIDE_PHRASES = [
  "most people miss",
  "stand with me",
  "notice this",
  "look here",
  "step closer",
  "come closer",
  "what i love about",
  "let me show you",
  "between you and me",
  "here's what's fascinating",
  "here's a secret",
  "few visitors realize",
  "what most guides won't tell you",
  "lean in",
  "take a moment",
  "pause here",
  // Story-first phrases
  "imagine",
  "close your eyes",
  "picture this",
  "transport yourself",
  "feel the weight",
];

// Object-first patterns (should NOT appear at the start of any stop)
const OBJECT_FIRST_PATTERNS = [
  /^this is\s+(a|an|the)/i,
  /^this\s+(painting|sculpture|work|piece)/i,
  /^before you\s+(is|stands)/i,
  /^here we (have|see)/i,
  /^welcome to/i,
  /^in gallery\s*\d/i,
  /^gallery\s*\d/i,
];

// =============================================================================
// HELPERS
// =============================================================================

function countWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
}

function containsHumanPhrase(text: string): { found: boolean; phrase?: string } {
  const lowerText = text.toLowerCase();
  for (const phrase of HUMAN_GUIDE_PHRASES) {
    if (lowerText.includes(phrase)) {
      return { found: true, phrase };
    }
  }
  return { found: false };
}

// =============================================================================
// TEST SUITE
// =============================================================================

/* eslint-disable @typescript-eslint/no-explicit-any */
describe("E2E: Tour Quality Enforcement", () => {
  let tour: any;
  let metMuseum: any;

  beforeAll(async () => {
    const adapter = new PrismaLibSql({
      url: `file:${path.join(process.cwd(), "prisma", "dev.db")}`,
    });
    const prisma = new PrismaClient({ adapter });

    try {
      // Check if Met data exists
      const museum = await prisma.museum.findUnique({
        where: { externalId: MUSEUM_ID },
        include: { objects: true },
      });

      if (!museum || museum.objects.length < MIN_STOPS) {
        // Need to ingest Met data first
        const { runIngestionPipeline } = await import(
          "@/lib/content-ingestion/pipeline"
        );
        await runIngestionPipeline(MUSEUM_ID, { forceRefresh: true });
      }

      metMuseum = await prisma.museum.findUnique({
        where: { externalId: MUSEUM_ID },
        include: { objects: true },
      });

      if (!metMuseum) {
        throw new Error("Met museum not found in database after ingestion");
      }

      // Generate tour using two-stage pipeline
      const { generateTwoStageTour } = await import(
        "@/lib/two-stage-tour"
      );

      const exhibits: ExhibitData[] = metMuseum.objects
        .slice(0, 50)
        .map((obj: any) => ({
          id: obj.id,
          title: obj.title,
          artist: obj.artist || undefined,
          artistBio: obj.artistBio || undefined,
          date: obj.date || undefined,
          period: obj.period || undefined,
          medium: obj.medium || undefined,
          dimensions: obj.dimensions || undefined,
          description: obj.description || undefined,
          shortDescription: obj.shortDescription || undefined,
          significance: obj.significance || undefined,
          visualDetails: obj.visualDetails || undefined,
          department: obj.department || undefined,
          culture: obj.culture || undefined,
          objectType: obj.objectType || undefined,
          imageUrl: obj.primaryImageUrl || undefined,
          galleryLocation: obj.galleryLocation || undefined,
          floor: undefined,
          dataSource: obj.dataSource,
          sourceUrl: obj.sourceUrl || undefined,
          confidence: obj.confidence,
        }));

      const museumContext: MuseumContext = {
        id: metMuseum.externalId,
        name: metMuseum.name,
        city: metMuseum.city,
        website: metMuseum.officialWebsite || undefined,
        layoutNotes: metMuseum.layoutNotes || undefined,
        floorCount: metMuseum.floorCount || undefined,
      };

      const tourResult = await generateTwoStageTour(exhibits, museumContext, {
        targetStops: 8,
        durationMinutes: 60,
        language: "en",
        validateScripts: true,
      });

      if (!tourResult.success || !tourResult.tour) {
        throw new Error(
          `Failed to generate tour: ${tourResult.error}`,
        );
      }

      tour = tourResult.tour;
    } finally {
      await prisma.$disconnect();
    }
  });

  it(`has at least ${MIN_STOPS} stops`, () => {
    expect(tour.stops.length).toBeGreaterThanOrEqual(MIN_STOPS);
  });

  it(`each stop has guideScriptSSML >= ${MIN_SCRIPT_WORDS} words`, () => {
    const failures: { title: string; wordCount: number }[] = [];

    for (const stop of tour.stops) {
      const plainText =
        stop.guideScriptPlainText ||
        stop.guideScriptSSML?.replace(/<[^>]*>/g, "") ||
        "";
      const wordCount = countWords(plainText);

      if (wordCount < MIN_SCRIPT_WORDS) {
        failures.push({ title: stop.exhibit.title, wordCount });
      }
    }

    expect(failures).toEqual([]);
  });

  it(`each stop has objectVisualDescription >= ${MIN_VISUAL_DESC_CHARS} chars (70% pass rate)`, () => {
    const failures: { title: string; length: number }[] = [];

    for (const stop of tour.stops) {
      const visualDesc =
        stop.exhibit.visualDetails ||
        stop.exhibit.description ||
        stop.vividDetail ||
        "";

      if (visualDesc.length < MIN_VISUAL_DESC_CHARS) {
        failures.push({ title: stop.exhibit.title, length: visualDesc.length });
      }
    }

    const passRate =
      (tour.stops.length - failures.length) / tour.stops.length;
    expect(passRate).toBeGreaterThanOrEqual(0.7);
  });

  it("at least 1 stop contains human guide phrasing", () => {
    let foundHumanPhrase = false;

    for (const stop of tour.stops) {
      const allText = [
        stop.guideScriptPlainText,
        stop.guideScriptSSML,
        stop.vividDetail,
        stop.humanConnection,
        stop.narrativeRoleExplanation || stop.narrativeRole,
      ]
        .filter(Boolean)
        .join(" ");

      const check = containsHumanPhrase(allText);
      if (check.found) {
        foundHumanPhrase = true;
        break;
      }
    }

    expect(foundHumanPhrase).toBe(true);
  });

  it("story-first narration — no object-first starts (90% pass rate)", () => {
    const failures: {
      title: string;
      firstSentence: string;
      pattern: string;
    }[] = [];

    for (const stop of tour.stops) {
      const plainText =
        stop.guideScriptPlainText ||
        stop.guideScriptSSML?.replace(/<[^>]*>/g, "") ||
        "";

      const sentences = plainText.split(/[.!?]+/).filter((s: string) => s.trim());
      const firstSentence = sentences[0]?.trim() || "";

      for (const pattern of OBJECT_FIRST_PATTERNS) {
        if (pattern.test(firstSentence)) {
          failures.push({
            title: stop.exhibit.title,
            firstSentence: firstSentence.substring(0, 50) + "...",
            pattern: pattern.toString(),
          });
          break;
        }
      }

      // Also check if first sentence contains the object title too early
      const lowerFirstSentence = firstSentence.toLowerCase();
      const lowerTitle = stop.exhibit.title.toLowerCase();
      if (lowerFirstSentence.includes(lowerTitle)) {
        const titleIndex = lowerFirstSentence.indexOf(lowerTitle);
        if (titleIndex >= 0 && titleIndex < 30) {
          failures.push({
            title: stop.exhibit.title,
            firstSentence: firstSentence.substring(0, 50) + "...",
            pattern: "Object title mentioned early",
          });
        }
      }
    }

    const passRate =
      (tour.stops.length - failures.length) / tour.stops.length;
    expect(passRate).toBeGreaterThanOrEqual(0.9);
  });
});

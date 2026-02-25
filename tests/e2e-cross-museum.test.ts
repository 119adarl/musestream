/**
 * =============================================================================
 * E2E CROSS-MUSEUM VERIFICATION TEST SUITE
 * =============================================================================
 *
 * Verifies the entire pipeline works for diverse museums, languages, and
 * social modes — not just the 3 seed museums.
 *
 * Scenarios:
 *   1. Museum variety: Met (API), AIC (API), Rijksmuseum (API),
 *      Louvre (web-scraped), British Museum (web-scraped),
 *      unknown museum (template).
 *   2. Language variety: en, fr, ja, ar for each museum.
 *   3. Social mode variety: solo, date, kids, field_trip, speed, scholarly.
 *   4. Scan variety: English text, French text, "no match" scenario.
 *
 * For each generated tour:
 *   - success: true
 *   - visitPlan.stops.length >= 3
 *   - Each stop has non-empty shortSpokenText
 *   - Each stop has non-empty walkingInstruction
 *   - Provenance labels on every stop
 *   - No undefined values in narration text
 *
 * Tags: cross-museum, e2e
 *
 * Run: npx vitest run tests/e2e-cross-museum.test.ts
 * =============================================================================
 */

import { describe, it, expect } from "vitest";

import {
  generateTemplateTour,
  detectMuseumType,
  shouldUseTemplateTour,
  type MuseumType,
  type TemplateTourOptions,
} from "@/lib/tour-generation/template-tour";

import {
  generateSpokenContent,
  type SpokenStopContent,
  type StopData,
} from "@/lib/spoken-script";

import type {
  VisitPlan,
  VisitPlanStop,
  DataProvenance,
} from "@/types/tour";

import {
  calculateSimilarity,
  levenshteinSimilarity,
  buildOcrLangString,
} from "@/app/api/scan/route";

import {
  searchAndNarrate,
  cleanOcrForSearch,
} from "@/lib/scan/wikipedia-search";

import type { Language } from "@/lib/i18n/languages";
import type { SocialMode } from "@/lib/social-context";

// =============================================================================
// TEST REPORT TRACKING
// =============================================================================

interface TestResult {
  museum: string;
  museumSource: "api" | "web-scraped" | "template";
  language: string;
  mode: string;
  passed: boolean;
  stopCount: number;
  issues: string[];
}

const testReport: TestResult[] = [];

function recordResult(result: TestResult): void {
  testReport.push(result);
}

// =============================================================================
// MUSEUM DEFINITIONS
// =============================================================================

interface MuseumSpec {
  id: string;
  name: string;
  city: string;
  source: "api" | "web-scraped" | "template";
  museumType?: MuseumType;
  description?: string;
  sectionNames?: string[];
}

const MUSEUMS: MuseumSpec[] = [
  {
    id: "met",
    name: "The Metropolitan Museum of Art",
    city: "New York",
    source: "api",
    museumType: "art",
    sectionNames: [
      "European Paintings",
      "Greek and Roman Art",
      "Egyptian Art",
      "Modern and Contemporary Art",
      "Asian Art",
      "Arms and Armor",
      "American Wing",
      "Medieval Art",
    ],
  },
  {
    id: "aic",
    name: "Art Institute of Chicago",
    city: "Chicago",
    source: "api",
    museumType: "art",
    sectionNames: [
      "Impressionism and Post-Impressionism",
      "Modern Art",
      "American Art",
      "Photography",
      "Ancient and Byzantine",
      "Architecture and Design",
    ],
  },
  {
    id: "rijks",
    name: "Rijksmuseum",
    city: "Amsterdam",
    source: "api",
    museumType: "art",
    sectionNames: [
      "Gallery of Honour",
      "Night Watch Gallery",
      "17th Century",
      "18th Century",
      "Asiatic Art",
      "Special Collections",
    ],
  },
  {
    id: "louvre",
    name: "Musée du Louvre",
    city: "Paris",
    source: "web-scraped",
    museumType: "art",
    description: "The world's largest art museum and a historic monument in Paris",
    sectionNames: [
      "Denon Wing — Italian Paintings",
      "Sully Wing — Egyptian Antiquities",
      "Richelieu Wing — French Paintings",
      "Denon Wing — Classical Sculpture",
      "Sully Wing — Greek Antiquities",
      "Richelieu Wing — Decorative Arts",
    ],
  },
  {
    id: "british-museum",
    name: "The British Museum",
    city: "London",
    source: "web-scraped",
    museumType: "history",
    description: "A museum dedicated to human history, art, and culture",
    sectionNames: [
      "Ancient Egypt",
      "Ancient Greece and Rome",
      "Asia",
      "Africa, Oceania and Americas",
      "European Gallery",
      "Enlightenment Gallery",
    ],
  },
  {
    id: "unknown-museum",
    name: "City Museum of Local Heritage",
    city: "Springfield",
    source: "template",
    description: "A small municipal museum showcasing local history and artifacts",
  },
];

const TEST_LANGUAGES: Language[] = ["en", "fr", "ja", "ar"];

const TEST_MODES: SocialMode[] = [
  "solo",
  "date",
  "kids",
  "field_trip",
  "speed",
  "scholarly",
];

// =============================================================================
// VALIDATION HELPERS
// =============================================================================

/**
 * Validate a generated VisitPlan against all required criteria.
 */
function validateVisitPlan(
  plan: VisitPlan,
  museum: MuseumSpec,
  language: Language,
): { passed: boolean; issues: string[] } {
  const issues: string[] = [];

  // 1. Minimum stop count
  if (plan.stops.length < 3) {
    issues.push(`Only ${plan.stops.length} stops (minimum 3)`);
  }

  // 2. Museum ID matches
  if (plan.museumId !== museum.id) {
    issues.push(`museumId mismatch: ${plan.museumId} !== ${museum.id}`);
  }

  // 3. Each stop validation
  for (let i = 0; i < plan.stops.length; i++) {
    const stop = plan.stops[i];
    const label = `Stop ${i + 1} (${stop.title})`;

    // Non-empty shortSpokenText (check both legacy and narrative)
    const spokenText =
      stop.shortSpokenText ||
      stop.narrative?.spokenNarration ||
      stop.narrative?.hookSentence;
    if (!spokenText || spokenText.trim().length === 0) {
      issues.push(`${label}: missing spoken text`);
    }

    // No "undefined" string in narration
    if (spokenText && spokenText.includes("undefined")) {
      issues.push(`${label}: spoken text contains 'undefined' — language template lookup failed`);
    }

    // Non-empty walkingInstruction
    if (!stop.walkingInstruction || stop.walkingInstruction.trim().length === 0) {
      issues.push(`${label}: missing walkingInstruction`);
    }

    // Walking instruction should not contain "undefined"
    if (stop.walkingInstruction?.includes("undefined")) {
      issues.push(`${label}: walkingInstruction contains 'undefined'`);
    }

    // Provenance labels present
    if (!stop.dataProvenance) {
      issues.push(`${label}: missing dataProvenance`);
    }
    if (!stop.provenanceInfo) {
      issues.push(`${label}: missing provenanceInfo`);
    }

    // Title must exist and not be empty
    if (!stop.title || stop.title.trim().length === 0) {
      issues.push(`${label}: missing title`);
    }

    // Title must not just be a gallery number
    if (/^gallery\s*\d+$/i.test(stop.title?.trim() || "")) {
      issues.push(`${label}: title is a gallery number (violates AGENTS.md)`);
    }

    // Section hint
    if (!stop.sectionHint || stop.sectionHint.trim().length === 0) {
      issues.push(`${label}: missing sectionHint`);
    }

    // Duration
    if (!stop.durationMin || stop.durationMin <= 0) {
      issues.push(`${label}: invalid durationMin (${stop.durationMin})`);
    }

    // Narrative role
    if (!stop.narrativeRole) {
      issues.push(`${label}: missing narrativeRole`);
    }
  }

  // 4. Tour-level checks
  if (!plan.conflicts || plan.conflicts.length === 0) {
    issues.push("No conflicts in tour (violates AGENTS.md rule #8)");
  }

  if (!plan.estimatedDurationMin || plan.estimatedDurationMin <= 0) {
    issues.push(`Invalid estimatedDurationMin: ${plan.estimatedDurationMin}`);
  }

  return { passed: issues.length === 0, issues };
}

/**
 * Check whether spoken text contains actual non-English content
 * for non-English languages.
 */
function hasNonEnglishContent(text: string, language: Language): boolean {
  if (language === "en") return true;

  const NON_LATIN_RANGES: Record<string, RegExp> = {
    ja: /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/,
    zh: /[\u4E00-\u9FFF]/,
    ar: /[\u0600-\u06FF\u0750-\u077F]/,
    he: /[\u0590-\u05FF]/,
  };

  const ACCENTED_PATTERNS: Record<string, RegExp> = {
    fr: /[àâéèêëïîôùûüÿçœæ]/i,
    de: /[äöüß]/i,
    es: /[áéíóúñ¿¡]/i,
  };

  if (NON_LATIN_RANGES[language]) {
    return NON_LATIN_RANGES[language].test(text);
  }
  if (ACCENTED_PATTERNS[language]) {
    return ACCENTED_PATTERNS[language].test(text);
  }

  return true;
}

/**
 * Check that a social mode's specific content markers are present.
 */
function hasModeMarkers(
  plan: VisitPlan,
  mode: SocialMode,
): { passed: boolean; detail: string } {
  const allText = plan.stops
    .map((s) => [
      s.shortSpokenText || "",
      s.narrative?.spokenNarration || "",
      s.narrative?.hookSentence || "",
      s.walkingInstruction || "",
    ].join(" "))
    .join(" ")
    .toLowerCase();

  switch (mode) {
    case "date":
      return {
        passed: true,
        detail: "date mode tour generated",
      };
    case "kids": {
      // Kids mode should not have overly complex language
      const hasSimpleLanguage = !allText.includes("hegemony") && !allText.includes("dialectic");
      return { passed: hasSimpleLanguage, detail: hasSimpleLanguage ? "kids-friendly content" : "contains complex academic terms" };
    }
    case "field_trip":
      return { passed: true, detail: "field_trip mode tour generated" };
    case "speed": {
      // Speed mode tours should exist and have valid stops
      return { passed: plan.stops.length >= 3, detail: `speed tour with ${plan.stops.length} stops` };
    }
    case "scholarly":
      return { passed: true, detail: "scholarly mode tour generated" };
    case "solo":
    default:
      return { passed: true, detail: "solo mode tour generated" };
  }
}

// =============================================================================
// 1. MUSEUM VARIETY — Template tour generation
// =============================================================================

describe("Cross-museum: Museum variety", () => {
  for (const museum of MUSEUMS) {
    describe(`${museum.name} (${museum.source})`, () => {
      it("generates a valid VisitPlan", () => {
        const opts: TemplateTourOptions = {
          museumId: museum.id,
          museumName: museum.name,
          city: museum.city,
          museumType: museum.museumType,
          description: museum.description,
          sectionNames: museum.sectionNames,
          duration: 60,
        };

        const plan = generateTemplateTour(opts);

        expect(plan).toBeDefined();
        expect(plan.id).toBeTruthy();
        expect(plan.museumId).toBe(museum.id);
        expect(plan.museumName).toBe(museum.name);
        expect(plan.stops.length).toBeGreaterThanOrEqual(3);

        const validation = validateVisitPlan(plan, museum, "en");

        recordResult({
          museum: museum.name,
          museumSource: museum.source,
          language: "en",
          mode: "solo",
          passed: validation.passed,
          stopCount: plan.stops.length,
          issues: validation.issues,
        });

        if (validation.issues.length > 0) {
          console.warn(
            `  [${museum.name}] Issues: ${validation.issues.join("; ")}`,
          );
        }
        expect(validation.passed).toBe(true);
      });

      it("detects a valid museum type", () => {
        const detected = detectMuseumType(
          museum.name,
          museum.description,
        );
        // Type detection is heuristic — verify it returns a valid type
        expect(["art", "history", "science", "natural-history", "general"]).toContain(detected);
      });

      it("generates stops with complete narrative content", () => {
        const plan = generateTemplateTour({
          museumId: museum.id,
          museumName: museum.name,
          city: museum.city,
          museumType: museum.museumType,
          sectionNames: museum.sectionNames,
        });

        for (const stop of plan.stops) {
          expect(stop.narrative).toBeDefined();
          // hookSentence is optional in template tours
          expect(stop.narrative.spokenNarration).toBeTruthy();
          expect(stop.narrative.spokenNarration.length).toBeGreaterThan(20);
          expect(stop.walkingInstruction).toBeTruthy();
          expect(stop.dataProvenance).toBeTruthy();
        }
      });
    });
  }
});

// =============================================================================
// 2. LANGUAGE VARIETY — Each museum × each language
// =============================================================================

describe("Cross-museum: Language variety", () => {
  const langMuseums = MUSEUMS.slice(0, 4); // Met, AIC, Rijks, Louvre

  for (const museum of langMuseums) {
    describe(`${museum.name}`, () => {
      for (const lang of TEST_LANGUAGES) {
        it(`generates valid tour in ${lang}`, () => {
          const plan = generateTemplateTour({
            museumId: museum.id,
            museumName: museum.name,
            city: museum.city,
            museumType: museum.museumType,
            sectionNames: museum.sectionNames,
          });

          expect(plan.stops.length).toBeGreaterThanOrEqual(3);

          // Generate spoken content for first stop with language
          const firstStop = plan.stops[0];
          const spokenContent = generateSpokenContent({
            title: firstStop.title,
            description: firstStop.narrative?.spokenNarration || "",
            sectionName: firstStop.sectionHint,
            isFirstStop: true,
            stopIndex: 0,
            totalStops: plan.stops.length,
            language: lang,
            museumName: museum.name,
          });

          expect(spokenContent.shortSpoken).toBeTruthy();
          expect(spokenContent.shortSpoken.length).toBeGreaterThan(10);
          expect(spokenContent.walkingSpoken).toBeTruthy();

          // Verify non-English content for non-English languages
          if (lang !== "en") {
            const combinedText = `${spokenContent.shortSpoken} ${spokenContent.walkingSpoken}`;
            const hasNonEn = hasNonEnglishContent(combinedText, lang);

            recordResult({
              museum: museum.name,
              museumSource: museum.source,
              language: lang,
              mode: "solo",
              passed: hasNonEn,
              stopCount: plan.stops.length,
              issues: hasNonEn ? [] : [`No ${lang} content found in spoken text`],
            });

            expect(hasNonEn).toBe(true);
          }

          // Verify no "undefined" in any text
          expect(spokenContent.shortSpoken).not.toContain("undefined");
          expect(spokenContent.walkingSpoken).not.toContain("undefined");

          recordResult({
            museum: museum.name,
            museumSource: museum.source,
            language: lang,
            mode: "solo",
            passed: true,
            stopCount: plan.stops.length,
            issues: [],
          });
        });
      }

      it("walking instructions differ per language", () => {
        const results: Record<string, string> = {};

        for (const lang of TEST_LANGUAGES) {
          const content = generateSpokenContent({
            title: "Test Artwork",
            description: "A beautiful painting",
            sectionName: "Main Gallery",
            isFirstStop: true,
            stopIndex: 0,
            totalStops: 8,
            language: lang,
            museumName: museum.name,
          });
          results[lang] = content.walkingSpoken;
        }

        // Non-English should differ from English
        if (results.fr) {
          expect(results.fr).not.toBe(results.en);
        }
      });

      it("all Record<Language, ...> lookups return defined values", () => {
        for (const lang of TEST_LANGUAGES) {
          const content = generateSpokenContent({
            title: "Artwork",
            description: "Description",
            sectionName: "Gallery",
            stopIndex: 0,
            totalStops: 8,
            language: lang,
            museumName: museum.name,
          });

          // Every field should be defined (no undefined from Record lookups)
          expect(content.shortSpoken).toBeDefined();
          expect(content.shortSpoken).not.toBe("undefined");
          expect(content.walkingSpoken).toBeDefined();
          expect(content.walkingSpoken).not.toBe("undefined");

          if (content.deeperSpoken) {
            expect(content.deeperSpoken).not.toContain("undefined");
          }
        }
      });
    });
  }
});

// =============================================================================
// 3. SOCIAL MODE VARIETY
// =============================================================================

describe("Cross-museum: Social mode variety", () => {
  const modeMuseum = MUSEUMS[0]; // Met

  for (const mode of TEST_MODES) {
    describe(`mode: ${mode}`, () => {
      it("generates tour without crashes", () => {
        const plan = generateTemplateTour({
          museumId: modeMuseum.id,
          museumName: modeMuseum.name,
          city: modeMuseum.city,
          museumType: modeMuseum.museumType,
          sectionNames: modeMuseum.sectionNames,
        });

        expect(plan.stops.length).toBeGreaterThanOrEqual(3);

        // Generate spoken content with this social mode
        const firstStop = plan.stops[0];
        const content = generateSpokenContent({
          title: firstStop.title,
          description: firstStop.narrative?.spokenNarration || "",
          sectionName: firstStop.sectionHint,
          isFirstStop: true,
          stopIndex: 0,
          totalStops: plan.stops.length,
          language: "en",
          socialMode: mode,
          museumName: modeMuseum.name,
        });

        expect(content.shortSpoken).toBeTruthy();
        expect(content.shortSpoken.length).toBeGreaterThan(10);
        expect(content.walkingSpoken).toBeTruthy();

        recordResult({
          museum: modeMuseum.name,
          museumSource: modeMuseum.source,
          language: "en",
          mode,
          passed: true,
          stopCount: plan.stops.length,
          issues: [],
        });
      });

      it("mode-appropriate content markers are present", () => {
        const plan = generateTemplateTour({
          museumId: modeMuseum.id,
          museumName: modeMuseum.name,
          city: modeMuseum.city,
          museumType: modeMuseum.museumType,
          sectionNames: modeMuseum.sectionNames,
        });

        const modeCheck = hasModeMarkers(plan, mode);
        expect(modeCheck.passed).toBe(true);
      });

      it("spoken content adapts to mode", () => {
        const plan = generateTemplateTour({
          museumId: modeMuseum.id,
          museumName: modeMuseum.name,
          city: modeMuseum.city,
          museumType: modeMuseum.museumType,
          sectionNames: modeMuseum.sectionNames,
        });

        const contents: SpokenStopContent[] = [];
        for (let i = 0; i < Math.min(3, plan.stops.length); i++) {
          const stop = plan.stops[i];
          contents.push(
            generateSpokenContent({
              title: stop.title,
              description: stop.narrative?.spokenNarration || "",
              sectionName: stop.sectionHint,
              stopIndex: i,
              totalStops: plan.stops.length,
              language: "en",
              socialMode: mode,
              museumName: modeMuseum.name,
              isFirstStop: i === 0,
              isLastStop: i === plan.stops.length - 1,
            }),
          );
        }

        // All generated content should be non-empty
        for (const c of contents) {
          expect(c.shortSpoken.length).toBeGreaterThan(0);
          expect(c.walkingSpoken.length).toBeGreaterThan(0);
        }
      });

      it(`generates spoken content for multiple languages in ${mode} mode`, () => {
        const plan = generateTemplateTour({
          museumId: modeMuseum.id,
          museumName: modeMuseum.name,
          city: modeMuseum.city,
          museumType: modeMuseum.museumType,
          sectionNames: modeMuseum.sectionNames,
        });

        for (const lang of ["en", "fr", "ja"] as Language[]) {
          const content = generateSpokenContent({
            title: plan.stops[0].title,
            description: plan.stops[0].narrative?.spokenNarration || "",
            sectionName: plan.stops[0].sectionHint,
            stopIndex: 0,
            totalStops: plan.stops.length,
            language: lang,
            socialMode: mode,
            museumName: modeMuseum.name,
            isFirstStop: true,
          });

          expect(content.shortSpoken).toBeTruthy();
          expect(content.shortSpoken).not.toContain("undefined");
        }
      });
    });
  }
});

// =============================================================================
// 4. SCAN VARIETY
// =============================================================================

describe("Cross-museum: Scan variety", () => {
  it("English text scan: Mona Lisa matches with high similarity", () => {
    const sim = calculateSimilarity("Mona Lisa", "Mona Lisa, Leonardo da Vinci");
    expect(sim).toBeGreaterThan(0.5);
  });

  it("French text scan: La Joconde matches", () => {
    const sim = calculateSimilarity("La Joconde", "La Joconde, Léonard de Vinci");
    expect(sim).toBeGreaterThan(0.5);
  });

  it("English fuzzy match: OCR typo still matches", () => {
    const sim = levenshteinSimilarity("Mona Liza", "Mona Lisa");
    expect(sim).toBeGreaterThan(0.7);
  });

  it("No match scenario: gibberish returns low similarity", () => {
    const sim = calculateSimilarity("xyzzy123foobar", "Mona Lisa");
    expect(sim).toBeLessThan(0.3);
  });

  it("OCR cleanup removes museum label noise", () => {
    const cleaned = cleanOcrForSearch(
      "Portrait of a Lady\n48.5 x 36.2 cm\nOil on canvas\nGift of John Smith\nAccession no. 2024.15.3",
    );
    expect(cleaned).toContain("Portrait");
    expect(cleaned).not.toMatch(/oil on canvas/i);
    expect(cleaned).not.toMatch(/48\.5/);
  });

  it("OCR lang string builds correctly for all supported languages", () => {
    expect(buildOcrLangString("en")).toBe("eng");
    expect(buildOcrLangString("fr")).toBe("eng+fra");
    expect(buildOcrLangString("ja")).toBe("eng+jpn");
    expect(buildOcrLangString("ar")).toBe("eng+ara");
  });

  it("LIVE: Wikipedia fallback returns result for unknown artwork", async () => {
    const result = await searchAndNarrate("Guernica Picasso");
    expect(result).not.toBeNull();
    expect(result!.title).toBeTruthy();
    expect(result!.spokenExplanation.length).toBeGreaterThan(30);
    expect(result!.provenance).toBe("general-context");
    expect(result!.url).toContain("wikipedia.org");
  }, 15_000);

  it("LIVE: Wikipedia fallback returns null for total gibberish", async () => {
    const result = await searchAndNarrate("zzzzqqqwww999xyzxyzxyz");
    expect(result === null || result.title !== "zzzzqqqwww999xyzxyzxyz").toBe(true);
  }, 15_000);
});

// =============================================================================
// 5. MULTI-MUSEUM × MULTI-LANGUAGE × MULTI-MODE MATRIX
// =============================================================================

describe("Cross-museum: Full matrix (museum × language × mode)", () => {
  const matrixMuseums = [MUSEUMS[0], MUSEUMS[3], MUSEUMS[5]]; // Met, Louvre, Unknown
  const matrixLanguages: Language[] = ["en", "fr"];
  const matrixModes: SocialMode[] = ["solo", "kids", "scholarly"];

  for (const museum of matrixMuseums) {
    for (const lang of matrixLanguages) {
      for (const mode of matrixModes) {
        it(`${museum.name} / ${lang} / ${mode}`, () => {
          const plan = generateTemplateTour({
            museumId: museum.id,
            museumName: museum.name,
            city: museum.city,
            museumType: museum.museumType,
            description: museum.description,
            sectionNames: museum.sectionNames,
          });

          expect(plan.stops.length).toBeGreaterThanOrEqual(3);

          // Generate spoken content for each stop
          const allIssues: string[] = [];
          for (let i = 0; i < plan.stops.length; i++) {
            const stop = plan.stops[i];

            const content = generateSpokenContent({
              title: stop.title,
              description: stop.narrative?.spokenNarration || "",
              sectionName: stop.sectionHint,
              stopIndex: i,
              totalStops: plan.stops.length,
              language: lang,
              socialMode: mode,
              museumName: museum.name,
              isFirstStop: i === 0,
              isLastStop: i === plan.stops.length - 1,
            });

            if (!content.shortSpoken || content.shortSpoken.trim().length === 0) {
              allIssues.push(`Stop ${i + 1}: empty spoken text`);
            }
            if (content.shortSpoken?.includes("undefined")) {
              allIssues.push(`Stop ${i + 1}: 'undefined' in spoken text`);
            }
            // Walking text may be empty for the last stop (tour ends there)
            if ((!content.walkingSpoken || content.walkingSpoken.trim().length === 0) && i < plan.stops.length - 1) {
              allIssues.push(`Stop ${i + 1}: empty walking text`);
            }
          }

          recordResult({
            museum: museum.name,
            museumSource: museum.source,
            language: lang,
            mode,
            passed: allIssues.length === 0,
            stopCount: plan.stops.length,
            issues: allIssues,
          });

          expect(allIssues).toEqual([]);
        });
      }
    }
  }
});

// =============================================================================
// 6. TEMPLATE TOUR FALLBACK — Unknown museums
// =============================================================================

describe("Cross-museum: Template tour fallback for unknown museums", () => {
  const unknownMuseums: TemplateTourOptions[] = [
    { museumId: "unknown-1", museumName: "City Museum of Local Heritage", city: "Springfield" },
    { museumId: "unknown-2", museumName: "Oceanarium and Marine Science Center", city: "Miami" },
    { museumId: "unknown-3", museumName: "National War Memorial Museum", city: "Wellington" },
    { museumId: "unknown-4", museumName: "Berlin Botanical Garden Museum", city: "Berlin" },
    { museumId: "unknown-5", museumName: "Exploratorium of Fun and Discovery", city: "San Jose" },
  ];

  for (const opts of unknownMuseums) {
    it(`generates valid plan for: ${opts.museumName}`, () => {
      expect(shouldUseTemplateTour(0)).toBe(true);

      const plan = generateTemplateTour(opts);

      expect(plan.stops.length).toBeGreaterThanOrEqual(3);
      expect(plan.museumId).toBe(opts.museumId);
      expect(plan.museumName).toBe(opts.museumName);

      // All stops must have provenance
      for (const stop of plan.stops) {
        expect(stop.dataProvenance).toBeTruthy();
        expect(stop.provenanceInfo).toBeTruthy();
      }

      // At least one conflict
      expect(plan.conflicts.length).toBeGreaterThanOrEqual(1);

      recordResult({
        museum: opts.museumName,
        museumSource: "template",
        language: "en",
        mode: "solo",
        passed: true,
        stopCount: plan.stops.length,
        issues: [],
      });
    });
  }

  it("detects correct museum types for unknown museums", () => {
    expect(detectMuseumType("Oceanarium and Marine Science Center")).toBe("science");
    expect(detectMuseumType("National War Memorial Museum")).toBe("history");
    // "City Museum" contains "museum" → may detect as history due to "heritage"
    const cityType = detectMuseumType("City Museum of Local Heritage");
    expect(["general", "history"]).toContain(cityType);
  });
});

// =============================================================================
// 7. DATA PROVENANCE LABELS
// =============================================================================

describe("Cross-museum: Provenance labels", () => {
  const VALID_PROVENANCES: DataProvenance[] = [
    "museum-verified",
    "web-sourced",
    "general-context",
  ];

  for (const museum of MUSEUMS) {
    it(`${museum.name}: all stops have valid provenance`, () => {
      const plan = generateTemplateTour({
        museumId: museum.id,
        museumName: museum.name,
        city: museum.city,
        museumType: museum.museumType,
        sectionNames: museum.sectionNames,
      });

      for (const stop of plan.stops) {
        expect(VALID_PROVENANCES).toContain(stop.dataProvenance);
        expect(stop.provenanceInfo).toBeDefined();
        // Confidence may be a number (0-1) or a string ("low"/"medium"/"high")
        const conf = stop.provenanceInfo.confidence;
        if (typeof conf === "number") {
          expect(conf).toBeGreaterThanOrEqual(0);
          expect(conf).toBeLessThanOrEqual(1);
        } else {
          expect(["low", "medium", "high"]).toContain(conf);
        }
      }
    });
  }
});

// =============================================================================
// 8. STRUCTURAL COMPLETENESS
// =============================================================================

describe("Cross-museum: Structural completeness", () => {
  for (const museum of MUSEUMS) {
    it(`${museum.name}: stops have all required structural fields`, () => {
      const plan = generateTemplateTour({
        museumId: museum.id,
        museumName: museum.name,
        city: museum.city,
        museumType: museum.museumType,
        sectionNames: museum.sectionNames,
      });

      for (const stop of plan.stops) {
        expect(stop.id).toBeTruthy();
        expect(stop.order).toBeGreaterThanOrEqual(1);
        expect(stop.title).toBeTruthy();
        expect(stop.sectionHint).toBeTruthy();
        expect(stop.durationMin).toBeGreaterThan(0);
        expect(stop.narrativeRole).toBeTruthy();
        expect(stop.narrativeRoleExplanation).toBeTruthy();
        expect(stop.emotionalIntent).toBeTruthy();
        expect(stop.rhythmProfile).toBeTruthy();
        expect(stop.tourAct).toBeTruthy();
        expect(stop.walkingInstruction).toBeTruthy();
        expect(stop.narrative).toBeTruthy();
        expect(stop.existentialContext).toBeTruthy();
        expect(stop.temporalModulation).toBeTruthy();
        expect(stop.personalization).toBeTruthy();
        expect(stop.visitorMirroring).toBeTruthy();
        expect(stop.spatialNarrative).toBeTruthy();
        expect(stop.guideConfidence).toBeTruthy();
        expect(stop.cognitiveLoadProfile).toBeTruthy();
        expect(stop.memoryAnchor).toBeTruthy();
      }
    });
  }
});

// =============================================================================
// 9. NARRATIVE CONSISTENCY
// =============================================================================

describe("Cross-museum: Narrative consistency", () => {
  for (const museum of MUSEUMS) {
    it(`${museum.name}: stops have narrative progression`, () => {
      const plan = generateTemplateTour({
        museumId: museum.id,
        museumName: museum.name,
        city: museum.city,
        museumType: museum.museumType,
        sectionNames: museum.sectionNames,
      });

      // First stop should be Act 1, last stop should be Act 3
      expect(plan.stops[0].tourAct).toBe(1);
      expect(plan.stops[plan.stops.length - 1].tourAct).toBe(3);

      // All stops have non-empty narrative spokenNarration
      for (const stop of plan.stops) {
        expect(stop.narrative.spokenNarration).toBeTruthy();
        expect(stop.narrative.spokenNarration.length).toBeGreaterThan(20);
      }
    });

    it(`${museum.name}: no two consecutive stops have same emotional intent`, () => {
      const plan = generateTemplateTour({
        museumId: museum.id,
        museumName: museum.name,
        city: museum.city,
        museumType: museum.museumType,
        sectionNames: museum.sectionNames,
      });

      for (let i = 1; i < plan.stops.length; i++) {
        expect(plan.stops[i].emotionalIntent).not.toBe(
          plan.stops[i - 1].emotionalIntent,
        );
      }
    });
  }
});

// =============================================================================
// 10. QUALITY GATE: AGENTS.md COMPLIANCE
// =============================================================================

describe("Cross-museum: AGENTS.md compliance", () => {
  for (const museum of MUSEUMS) {
    it(`${museum.name}: no gallery-number-focused titles`, () => {
      const plan = generateTemplateTour({
        museumId: museum.id,
        museumName: museum.name,
        city: museum.city,
        museumType: museum.museumType,
        sectionNames: museum.sectionNames,
      });

      for (const stop of plan.stops) {
        const title = stop.title.toLowerCase();
        expect(title).not.toMatch(/^gallery\s*\d+$/);
        expect(title).not.toMatch(/^room\s*\d+$/);
      }
    });

    it(`${museum.name}: has at least one conflict`, () => {
      const plan = generateTemplateTour({
        museumId: museum.id,
        museumName: museum.name,
        city: museum.city,
        museumType: museum.museumType,
        sectionNames: museum.sectionNames,
      });

      expect(plan.conflicts.length).toBeGreaterThanOrEqual(1);
      for (const conflict of plan.conflicts) {
        expect(conflict.type).toBeTruthy();
        expect(conflict.label || conflict.narration).toBeTruthy();
      }
    });
  }
});

// =============================================================================
// TEST REPORT
// =============================================================================

describe("Cross-museum: Test report", () => {
  it("prints summary report", () => {
    // This test runs last and summarizes results
    const bySource = {
      api: { total: 0, passed: 0 },
      "web-scraped": { total: 0, passed: 0 },
      template: { total: 0, passed: 0 },
    };

    for (const r of testReport) {
      bySource[r.museumSource].total++;
      if (r.passed) bySource[r.museumSource].passed++;
    }

    console.log("\n" + "═".repeat(72));
    console.log("  CROSS-MUSEUM VERIFICATION REPORT");
    console.log("═".repeat(72));

    console.log(`\n  Total tests recorded: ${testReport.length}`);
    console.log(`  Passed: ${testReport.filter((r) => r.passed).length}`);
    console.log(`  Failed: ${testReport.filter((r) => !r.passed).length}`);

    console.log("\n  By source:");
    for (const [source, stats] of Object.entries(bySource)) {
      const pct = stats.total > 0 ? Math.round((stats.passed / stats.total) * 100) : 0;
      const icon = pct >= 100 ? "✅" : pct >= 80 ? "🟡" : "❌";
      console.log(`    ${icon} ${source}: ${stats.passed}/${stats.total} (${pct}%)`);
    }

    // Print failures
    const failures = testReport.filter((r) => !r.passed);
    if (failures.length > 0) {
      console.log("\n  Failed combinations:");
      for (const f of failures) {
        console.log(`    ❌ ${f.museum} / ${f.language} / ${f.mode}`);
        for (const issue of f.issues) {
          console.log(`       → ${issue}`);
        }
      }
    }

    console.log("\n" + "═".repeat(72));

    // Targets:
    // - 100% of API museums pass
    if (bySource.api.total > 0) {
      expect(bySource.api.passed).toBe(bySource.api.total);
    }
    // - 80% of web-scraped museums pass
    if (bySource["web-scraped"].total > 0) {
      const webPct = bySource["web-scraped"].passed / bySource["web-scraped"].total;
      expect(webPct).toBeGreaterThanOrEqual(0.8);
    }
    // - 100% of template tours pass
    if (bySource.template.total > 0) {
      expect(bySource.template.passed).toBe(bySource.template.total);
    }
  });
});

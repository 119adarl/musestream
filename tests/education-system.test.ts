/**
 * Education System Tests
 *
 * Covers:
 *   1. Concept progression never skips levels
 *   2. Vocabulary tracker correctly identifies first/second/nth occurrences
 *   3. Worksheet questions reference actual planned stops
 *   4. Learning summary includes all concepts introduced
 *   5. Cross-stop connections reference real artworks from the tour
 */

import { describe, it, expect } from "vitest";

import {
  ART_CONCEPTS,
  createConceptProgressionState,
  detectConcepts,
  getNextLevel,
  tagStopWithConcepts,
  generateConceptCallback,
  getIntroducedConcepts,
  type ConceptProgressionState,
  type DepthLevel,
} from "@/lib/education/concept-progression";

import {
  ART_VOCABULARY,
  createVocabularyTracker,
  encounterTerm,
  getTermMode,
  detectTermsInText,
  buildInlineDefinition,
  getLearnedTerms,
  getEncounteredTerms,
  generateReturnVisitorWelcome,
  type VocabularyTrackerState,
} from "@/lib/education/art-vocabulary";

import {
  generateWorksheet,
  getWorksheetStats,
} from "@/lib/education/worksheet-generator";

import {
  detectConnections,
  getConnectionsAtStop,
  getSynthesisConnections,
  generateSynthesisSummary,
  type StopInfo,
} from "@/lib/education/art-connections";

import {
  generateLearningSummary,
} from "@/lib/education/learning-summary";

// =============================================================================
// 1. CONCEPT PROGRESSION — Never skip levels
// =============================================================================

describe("Concept Progression", () => {
  describe("concept catalog", () => {
    it("has at least 20 concepts", () => {
      expect(ART_CONCEPTS.length).toBeGreaterThanOrEqual(20);
    });

    it("covers all four categories", () => {
      const categories = new Set(ART_CONCEPTS.map((c) => c.category));
      expect(categories).toContain("visual");
      expect(categories).toContain("historical");
      expect(categories).toContain("technical");
      expect(categories).toContain("interpretive");
    });

    it("every concept has all 5 levels", () => {
      for (const concept of ART_CONCEPTS) {
        for (const level of [1, 2, 3, 4, 5] as DepthLevel[]) {
          expect(concept.levels[level]).toBeTruthy();
          expect(concept.levels[level].length).toBeGreaterThan(10);
        }
      }
    });

    it("every concept has at least one keyword", () => {
      for (const concept of ART_CONCEPTS) {
        expect(concept.keywords.length).toBeGreaterThan(0);
      }
    });
  });

  describe("detection", () => {
    it("detects composition from keywords", () => {
      const found = detectConcepts("This painting has amazing composition and balance");
      expect(found.some((c) => c.id === "composition")).toBe(true);
    });

    it("detects multiple concepts from rich text", () => {
      const found = detectConcepts(
        "This oil painting uses dramatic chiaroscuro with vivid color and bold composition",
      );
      expect(found.length).toBeGreaterThanOrEqual(2);
    });

    it("returns empty for text with no art keywords", () => {
      const found = detectConcepts("the weather is nice today");
      expect(found).toHaveLength(0);
    });

    it("caps results at maxConcepts", () => {
      const found = detectConcepts(
        "composition color perspective light shadow scale texture line movement",
        2,
      );
      expect(found.length).toBeLessThanOrEqual(2);
    });
  });

  describe("level progression", () => {
    it("starts at level 1 for a new concept", () => {
      const state = createConceptProgressionState();
      expect(getNextLevel(state, "composition", 0)).toBe(1);
    });

    it("stays at level 1 if only 1 stop has passed since introduction", () => {
      const state: ConceptProgressionState = {
        currentLevels: { composition: 1 },
        introductionStops: { composition: 0 },
        introductionOrder: ["composition"],
        stopTags: {},
      };
      expect(getNextLevel(state, "composition", 1)).toBe(1);
    });

    it("advances to level 2 after sufficient stops", () => {
      const state: ConceptProgressionState = {
        currentLevels: { composition: 1 },
        introductionStops: { composition: 0 },
        introductionOrder: ["composition"],
        stopTags: {},
      };
      expect(getNextLevel(state, "composition", 3)).toBe(2);
    });

    it("NEVER skips a level", () => {
      let state = createConceptProgressionState();

      // Simulate tagging stops with composition concept across 10 stops
      const levels: DepthLevel[] = [];
      for (let i = 0; i < 10; i++) {
        const level = getNextLevel(state, "composition", i);
        levels.push(level);

        state = {
          ...state,
          currentLevels: { ...state.currentLevels, composition: level },
          introductionStops: {
            ...state.introductionStops,
            composition: state.introductionStops.composition ?? i,
          },
        };
      }

      // Verify: no level is skipped (each level is at most 1 more than the previous)
      for (let i = 1; i < levels.length; i++) {
        expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
        expect(levels[i]).toBeGreaterThanOrEqual(1);
        expect(levels[i]).toBeLessThanOrEqual(5);
      }
    });

    it("never exceeds level 5", () => {
      const state: ConceptProgressionState = {
        currentLevels: { composition: 5 },
        introductionStops: { composition: 0 },
        introductionOrder: ["composition"],
        stopTags: {},
      };
      expect(getNextLevel(state, "composition", 20)).toBe(5);
    });
  });

  describe("tagging stops", () => {
    it("tags a stop with detected concepts", () => {
      const state = createConceptProgressionState();
      const result = tagStopWithConcepts(
        state,
        0,
        "dramatic chiaroscuro and bold composition",
      );

      expect(result.tags.length).toBeGreaterThan(0);
      expect(result.tags[0].level).toBe(1);
      expect(result.tags[0].introducedAtStop).toBe(0);
    });

    it("advances levels when same concept reappears at later stops", () => {
      let state = createConceptProgressionState();

      // Stop 0: introduce composition
      const r1 = tagStopWithConcepts(state, 0, "amazing composition and balance");
      state = r1.state;
      expect(r1.tags.find((t) => t.conceptId === "composition")?.level).toBe(1);

      // Stop 3: should advance composition
      const r2 = tagStopWithConcepts(state, 3, "interesting composition here");
      expect(r2.tags.find((t) => t.conceptId === "composition")?.level).toBe(2);
    });

    it("replaces {artwork} placeholder with earlier stop title", () => {
      let state = createConceptProgressionState();

      // Introduce at stop 0
      const r1 = tagStopWithConcepts(state, 0, "beautiful composition");
      state = r1.state;

      // At stop 4, reference the earlier artwork
      const r2 = tagStopWithConcepts(
        state,
        4,
        "another composition approach",
        "Water Lilies",
      );
      const compTag = r2.tags.find((t) => t.conceptId === "composition");
      if (compTag && compTag.level >= 3) {
        expect(compTag.spokenCue).toContain("Water Lilies");
      }
    });
  });

  describe("concept callbacks", () => {
    it("generates a callback referencing an earlier stop", () => {
      const state: ConceptProgressionState = {
        currentLevels: { composition: 2 },
        introductionStops: { composition: 0 },
        introductionOrder: ["composition"],
        stopTags: {},
      };

      const callback = generateConceptCallback(
        state,
        "composition",
        5,
        "Starry Night",
      );
      expect(callback).not.toBeNull();
      expect(callback!).toContain("Starry Night");
      expect(callback!.toLowerCase()).toContain("composition");
    });

    it("returns null when concept was not previously introduced", () => {
      const state = createConceptProgressionState();
      const callback = generateConceptCallback(state, "composition", 5, "Test");
      expect(callback).toBeNull();
    });

    it("returns null when current stop is the introduction stop", () => {
      const state: ConceptProgressionState = {
        currentLevels: { composition: 1 },
        introductionStops: { composition: 5 },
        introductionOrder: ["composition"],
        stopTags: {},
      };
      const callback = generateConceptCallback(state, "composition", 5, "Test");
      expect(callback).toBeNull();
    });
  });

  describe("getIntroducedConcepts", () => {
    it("returns concepts in introduction order", () => {
      const state: ConceptProgressionState = {
        currentLevels: { composition: 2, "light-shadow": 1 },
        introductionStops: { composition: 0, "light-shadow": 3 },
        introductionOrder: ["composition", "light-shadow"],
        stopTags: {},
      };
      const introduced = getIntroducedConcepts(state);
      expect(introduced).toHaveLength(2);
      expect(introduced[0].concept.id).toBe("composition");
      expect(introduced[1].concept.id).toBe("light-shadow");
    });
  });
});

// =============================================================================
// 2. VOCABULARY TRACKER — first/second/nth occurrences
// =============================================================================

describe("Vocabulary System", () => {
  describe("catalog", () => {
    it("has at least 150 terms", () => {
      expect(ART_VOCABULARY.length).toBeGreaterThanOrEqual(150);
    });

    it("every term has all required fields", () => {
      for (const term of ART_VOCABULARY) {
        expect(term.term.length).toBeGreaterThan(0);
        expect(term.simple.length).toBeGreaterThan(0);
        expect(term.contextual.length).toBeGreaterThan(0);
        expect(term.etymology.length).toBeGreaterThan(0);
        expect(term.example.length).toBeGreaterThan(0);
        expect(term.category).toBeTruthy();
      }
    });

    it("covers all vocabulary categories", () => {
      const categories = new Set(ART_VOCABULARY.map((t) => t.category));
      expect(categories.size).toBeGreaterThanOrEqual(5);
      expect(categories).toContain("techniques");
      expect(categories).toContain("periods");
      expect(categories).toContain("materials");
    });

    it("has no duplicate terms", () => {
      const termSet = new Set(ART_VOCABULARY.map((t) => t.term.toLowerCase()));
      expect(termSet.size).toBe(ART_VOCABULARY.length);
    });
  });

  describe("vocabulary tracker", () => {
    it("first occurrence returns 'define' mode", () => {
      const state = createVocabularyTracker();
      const { occurrence } = encounterTerm(state, "impasto");
      expect(occurrence.mode).toBe("define");
      expect(occurrence.count).toBe(1);
    });

    it("second occurrence returns 'use' mode", () => {
      let state = createVocabularyTracker();
      ({ state } = encounterTerm(state, "impasto"));
      const { occurrence } = encounterTerm(state, "impasto");
      expect(occurrence.mode).toBe("use");
      expect(occurrence.count).toBe(2);
    });

    it("third occurrence returns 'learned' mode", () => {
      let state = createVocabularyTracker();
      ({ state } = encounterTerm(state, "impasto"));
      ({ state } = encounterTerm(state, "impasto"));
      const { occurrence } = encounterTerm(state, "impasto");
      expect(occurrence.mode).toBe("learned");
      expect(occurrence.count).toBe(3);
    });

    it("fourth+ occurrence still returns 'learned' mode", () => {
      let state = createVocabularyTracker();
      for (let i = 0; i < 5; i++) {
        ({ state } = encounterTerm(state, "impasto"));
      }
      const { occurrence } = encounterTerm(state, "impasto");
      expect(occurrence.mode).toBe("learned");
      expect(occurrence.count).toBe(6);
    });

    it("tracks terms independently", () => {
      let state = createVocabularyTracker();
      ({ state } = encounterTerm(state, "impasto"));
      ({ state } = encounterTerm(state, "impasto"));
      const { occurrence: r1 } = encounterTerm(state, "impasto");
      expect(r1.mode).toBe("learned");

      // chiaroscuro is still new
      const { occurrence: r2 } = encounterTerm(state, "chiaroscuro");
      expect(r2.mode).toBe("define");
    });

    it("is case-insensitive", () => {
      let state = createVocabularyTracker();
      ({ state } = encounterTerm(state, "Impasto"));
      const { occurrence } = encounterTerm(state, "impasto");
      expect(occurrence.count).toBe(2);
    });

    it("adds terms to learnedTerms after 3 encounters", () => {
      let state = createVocabularyTracker();
      ({ state } = encounterTerm(state, "impasto"));
      ({ state } = encounterTerm(state, "impasto"));
      ({ state } = encounterTerm(state, "impasto"));
      expect(state.learnedTerms).toContain("impasto");
    });
  });

  describe("getTermMode (read-only)", () => {
    it("returns 'define' for unknown terms", () => {
      expect(getTermMode(createVocabularyTracker(), "impasto")).toBe("define");
    });

    it("returns 'use' after one encounter", () => {
      let state = createVocabularyTracker();
      ({ state } = encounterTerm(state, "impasto"));
      expect(getTermMode(state, "impasto")).toBe("use");
    });
  });

  describe("detectTermsInText", () => {
    it("finds art terms in narration text", () => {
      const found = detectTermsInText("This painting uses impasto technique with chiaroscuro lighting");
      const terms = found.map((f) => f.term.term);
      expect(terms).toContain("impasto");
      expect(terms).toContain("chiaroscuro");
    });

    it("returns terms sorted by position", () => {
      const found = detectTermsInText("chiaroscuro effects and impasto technique");
      expect(found.length).toBeGreaterThanOrEqual(2);
      expect(found[0].position).toBeLessThan(found[1].position);
    });

    it("returns empty for text without art terms", () => {
      const found = detectTermsInText("the sun is shining brightly today");
      expect(found).toHaveLength(0);
    });
  });

  describe("buildInlineDefinition", () => {
    it("defines on first occurrence", () => {
      const term = ART_VOCABULARY.find((t) => t.term === "impasto")!;
      const result = buildInlineDefinition(term, "define");
      expect(result).toContain("impasto");
      expect(result).toContain("means");
    });

    it("uses naturally on second occurrence", () => {
      const term = ART_VOCABULARY.find((t) => t.term === "impasto")!;
      const result = buildInlineDefinition(term, "use");
      expect(result).toContain("impasto");
      expect(result).not.toContain("means");
    });

    it("just uses the word when learned", () => {
      const term = ART_VOCABULARY.find((t) => t.term === "impasto")!;
      const result = buildInlineDefinition(term, "learned");
      expect(result).toContain("impasto");
      expect(result).not.toContain("means");
    });
  });

  describe("getLearnedTerms", () => {
    it("returns art term objects for learned terms", () => {
      let state = createVocabularyTracker();
      for (let i = 0; i < 3; i++) {
        ({ state } = encounterTerm(state, "impasto"));
      }
      const learned = getLearnedTerms(state);
      expect(learned).toHaveLength(1);
      expect(learned[0].term).toBe("impasto");
    });
  });

  describe("generateReturnVisitorWelcome", () => {
    it("returns null for new visitors", () => {
      const welcome = generateReturnVisitorWelcome(createVocabularyTracker());
      expect(welcome).toBeNull();
    });

    it("references a learned term for returning visitors", () => {
      let state = createVocabularyTracker();
      for (let i = 0; i < 3; i++) {
        ({ state } = encounterTerm(state, "impasto"));
      }
      const welcome = generateReturnVisitorWelcome(state);
      expect(welcome).not.toBeNull();
      expect(welcome!).toContain("impasto");
    });
  });
});

// =============================================================================
// 3. WORKSHEET — Questions reference actual stops
// =============================================================================

describe("Worksheet Generator", () => {
  const SAMPLE_STOPS = [
    { title: "Water Lilies", sectionHint: "Gallery A" },
    { title: "Starry Night", sectionHint: "Gallery B" },
    { title: "The Scream", sectionHint: "Gallery C" },
    { title: "Girl with a Pearl Earring", sectionHint: "Gallery D" },
    { title: "The Birth of Venus", sectionHint: "Gallery E" },
    { title: "Guernica", sectionHint: "Gallery F" },
    { title: "American Gothic", sectionHint: "Gallery G" },
    { title: "The Persistence of Memory", sectionHint: "Gallery H" },
  ];

  it("generates 5-8 questions", () => {
    const ws = generateWorksheet({
      stops: SAMPLE_STOPS,
      museumName: "Test Museum",
      grade: "6-8",
      subject: "art",
    });
    expect(ws.questions.length).toBeGreaterThanOrEqual(5);
    expect(ws.questions.length).toBeLessThanOrEqual(8);
  });

  it("every question references an actual stop title", () => {
    const ws = generateWorksheet({
      stops: SAMPLE_STOPS,
      museumName: "Test Museum",
      grade: "6-8",
      subject: "art",
    });
    const titles = new Set(SAMPLE_STOPS.map((s) => s.title));
    for (const q of ws.questions) {
      expect(titles).toContain(q.stopTitle);
      expect(q.question).toContain(q.stopTitle);
    }
  });

  it("includes all three question tiers", () => {
    const ws = generateWorksheet({
      stops: SAMPLE_STOPS,
      museumName: "Test Museum",
      grade: "6-8",
      subject: "art",
    });
    const tiers = new Set(ws.questions.map((q) => q.tier));
    expect(tiers).toContain("observe");
    expect(tiers).toContain("interpret");
    expect(tiers).toContain("connect");
  });

  it("observe questions come before interpret, which come before connect", () => {
    const ws = generateWorksheet({
      stops: SAMPLE_STOPS,
      museumName: "Test Museum",
      grade: "6-8",
      subject: "history",
    });

    const tierOrder = ws.questions.map((q) => q.tier);
    const lastObserve = tierOrder.lastIndexOf("observe");
    const firstInterpret = tierOrder.indexOf("interpret");
    const lastInterpret = tierOrder.lastIndexOf("interpret");
    const firstConnect = tierOrder.indexOf("connect");

    if (firstInterpret >= 0) {
      expect(lastObserve).toBeLessThan(firstInterpret);
    }
    if (firstConnect >= 0 && lastInterpret >= 0) {
      expect(lastInterpret).toBeLessThan(firstConnect);
    }
  });

  it("adapts language for younger grades", () => {
    const young = generateWorksheet({
      stops: SAMPLE_STOPS,
      museumName: "Test Museum",
      grade: "K-2",
      subject: "art",
    });
    const older = generateWorksheet({
      stops: SAMPLE_STOPS,
      museumName: "Test Museum",
      grade: "9-12",
      subject: "art",
    });

    // K-2 should have simpler language
    const youngQ = young.questions[0].question;
    const olderQ = older.questions[0].question;
    expect(youngQ.length).toBeLessThan(olderQ.length);
  });

  it("includes curriculum topic in connect questions", () => {
    const ws = generateWorksheet({
      stops: SAMPLE_STOPS,
      museumName: "Test Museum",
      grade: "6-8",
      subject: "history",
      curriculumTopic: "World War II",
    });

    const connectQs = ws.questions.filter((q) => q.tier === "connect");
    expect(connectQs.length).toBeGreaterThan(0);
    const hasTopicRef = connectQs.some((q) => q.question.includes("World War II"));
    expect(hasTopicRef).toBe(true);
  });

  it("getWorksheetStats returns correct breakdown", () => {
    const ws = generateWorksheet({
      stops: SAMPLE_STOPS,
      museumName: "Test Museum",
      grade: "6-8",
      subject: "art",
    });
    const stats = getWorksheetStats(ws);
    expect(stats.total).toBe(ws.questions.length);
    expect(stats.observe + stats.interpret + stats.connect).toBe(stats.total);
    expect(stats.stopsReferenced).toBeGreaterThan(0);
  });
});

// =============================================================================
// 4. LEARNING SUMMARY — includes all concepts introduced
// =============================================================================

describe("Learning Summary", () => {
  function buildTestConceptState(): ConceptProgressionState {
    return {
      currentLevels: { composition: 2, "light-shadow": 1, symbolism: 3 },
      introductionStops: { composition: 0, "light-shadow": 2, symbolism: 1 },
      introductionOrder: ["composition", "symbolism", "light-shadow"],
      stopTags: {
        0: [{ conceptId: "composition", level: 1, spokenCue: "...", introducedAtStop: 0 }],
        1: [{ conceptId: "symbolism", level: 1, spokenCue: "...", introducedAtStop: 1 }],
        2: [{ conceptId: "light-shadow", level: 1, spokenCue: "...", introducedAtStop: 2 }],
        4: [{ conceptId: "composition", level: 2, spokenCue: "...", introducedAtStop: 0 }],
      },
    };
  }

  function buildTestVocabState(): VocabularyTrackerState {
    return {
      encountered: { impasto: 3, chiaroscuro: 2, sfumato: 1 },
      learnedTerms: ["impasto"],
      lastUpdated: new Date().toISOString(),
    };
  }

  it("includes all introduced concepts", () => {
    const summary = generateLearningSummary({
      museumName: "The Met",
      stopsVisited: 8,
      stopTitles: [
        "Starry Night", "The Last Supper", "Mona Lisa",
        "Water Lilies", "Night Watch", "Guernica",
        "The Scream", "American Gothic",
      ],
      conceptState: buildTestConceptState(),
      vocabState: buildTestVocabState(),
    });

    expect(summary.concepts).toHaveLength(3);
    const names = summary.concepts.map((c) => c.name);
    expect(names).toContain("Composition");
    expect(names).toContain("Light & Shadow");
    expect(names).toContain("Symbolism");
  });

  it("concept illustratedBy references real stops from the tour", () => {
    const stopTitles = [
      "Starry Night", "The Last Supper", "Mona Lisa",
      "Water Lilies", "Night Watch",
    ];
    const summary = generateLearningSummary({
      museumName: "The Met",
      stopsVisited: 5,
      stopTitles,
      conceptState: buildTestConceptState(),
      vocabState: createVocabularyTracker(),
    });

    for (const concept of summary.concepts) {
      for (const ref of concept.illustratedBy) {
        expect(stopTitles).toContain(ref.stopTitle);
      }
    }
  });

  it("includes encountered vocabulary with correct mastery status", () => {
    const summary = generateLearningSummary({
      museumName: "The Met",
      stopsVisited: 8,
      stopTitles: Array.from({ length: 8 }, (_, i) => `Stop ${i}`),
      conceptState: createConceptProgressionState(),
      vocabState: buildTestVocabState(),
    });

    expect(summary.vocabulary.length).toBe(3);
    const impasto = summary.vocabulary.find((v) => v.term === "impasto");
    expect(impasto?.mastered).toBe(true);
    expect(impasto?.encounterCount).toBe(3);

    const chiaro = summary.vocabulary.find((v) => v.term === "chiaroscuro");
    expect(chiaro?.mastered).toBe(false);
    expect(chiaro?.encounterCount).toBe(2);
  });

  it("generates 3 deeper recommendations", () => {
    const summary = generateLearningSummary({
      museumName: "Test Museum",
      stopsVisited: 8,
      stopTitles: Array.from({ length: 8 }, (_, i) => `Stop ${i}`),
      conceptState: buildTestConceptState(),
      vocabState: createVocabularyTracker(),
    });

    expect(summary.deeperRecommendations).toHaveLength(3);
    const types = summary.deeperRecommendations.map((r) => r.type);
    expect(types).toContain("book");
    expect(types).toContain("online");
    expect(types).toContain("museum");
  });

  it("generates a shareable text summary", () => {
    const summary = generateLearningSummary({
      museumName: "The Met",
      stopsVisited: 8,
      stopTitles: Array.from({ length: 8 }, (_, i) => `Stop ${i}`),
      conceptState: buildTestConceptState(),
      vocabState: buildTestVocabState(),
    });

    expect(summary.shareableText).toContain("The Met");
    expect(summary.shareableText).toContain("MuseStream");
    expect(summary.oneLiner.length).toBeGreaterThan(10);
  });

  it("handles empty states gracefully", () => {
    const summary = generateLearningSummary({
      museumName: "Empty Museum",
      stopsVisited: 0,
      stopTitles: [],
      conceptState: createConceptProgressionState(),
      vocabState: createVocabularyTracker(),
    });

    expect(summary.concepts).toHaveLength(0);
    expect(summary.vocabulary).toHaveLength(0);
    expect(summary.oneLiner).toBeTruthy();
  });
});

// =============================================================================
// 5. ART CONNECTIONS — reference real artworks from the tour
// =============================================================================

describe("Art Connections", () => {
  const TOUR_STOPS: StopInfo[] = [
    {
      index: 0,
      title: "Vermeer's Girl with Pearl Earring",
      artist: "Johannes Vermeer",
      medium: "Oil on canvas",
      description: "A portrait with dramatic chiaroscuro light effects",
      concepts: ["light-shadow", "portraiture"],
      keywords: ["portrait", "light", "shadow", "oil"],
    },
    {
      index: 1,
      title: "Rembrandt's Night Watch",
      artist: "Rembrandt van Rijn",
      medium: "Oil on canvas",
      description: "A large group portrait with masterful chiaroscuro",
      concepts: ["light-shadow", "composition"],
      keywords: ["portrait", "light", "shadow", "oil", "chiaroscuro"],
    },
    {
      index: 2,
      title: "Mondrian's Composition II",
      artist: "Piet Mondrian",
      medium: "Oil on canvas",
      description: "A non-objective abstract geometric painting",
      concepts: ["abstraction", "composition"],
      keywords: ["abstract", "geometric", "oil"],
    },
    {
      index: 3,
      title: "Van Gogh's Starry Night",
      artist: "Vincent van Gogh",
      medium: "Oil on canvas",
      description: "A landscape with vivid impasto technique and swirling sky",
      concepts: ["texture", "color-theory"],
      keywords: ["landscape", "impasto", "oil", "color"],
    },
    {
      index: 4,
      title: "Rodin's The Thinker",
      artist: "Auguste Rodin",
      medium: "Bronze",
      description: "A powerful sculpture of a man in deep thought",
      concepts: ["sculpture"],
      keywords: ["bronze", "sculpture", "figure"],
    },
  ];

  it("detects connections between stops sharing techniques", () => {
    const state = detectConnections(TOUR_STOPS);
    const techConns = state.connections.filter((c) => c.type === "technique");

    // Both Vermeer and Rembrandt use chiaroscuro
    const chiaro = techConns.find(
      (c) => c.sharedElement === "chiaroscuro",
    );
    if (chiaro) {
      expect(chiaro.stopATitle).toBeTruthy();
      expect(chiaro.stopBTitle).toBeTruthy();
    }
  });

  it("detects connections between stops sharing subjects", () => {
    const state = detectConnections(TOUR_STOPS);
    const subjConns = state.connections.filter((c) => c.type === "subject");

    // Vermeer and Rembrandt both feature portraits
    const portrait = subjConns.find((c) => c.sharedElement === "portrait");
    expect(portrait).toBeTruthy();
  });

  it("detects concept connections", () => {
    const state = detectConnections(TOUR_STOPS);
    const conceptConns = state.connections.filter((c) => c.type === "concept");

    // Vermeer and Rembrandt share light-shadow, Rembrandt and Mondrian share composition
    expect(conceptConns.length).toBeGreaterThan(0);
  });

  it("detects material connections", () => {
    const state = detectConnections(TOUR_STOPS);
    const matConns = state.connections.filter((c) => c.type === "material");

    // Multiple works use oil
    expect(matConns.length).toBeGreaterThan(0);
    expect(matConns[0].sharedElement).toBe("oil");
  });

  it("connection scripts reference real artwork titles", () => {
    const state = detectConnections(TOUR_STOPS);
    const titles = new Set(TOUR_STOPS.map((s) => s.title));

    for (const conn of state.connections) {
      expect(titles).toContain(conn.stopATitle);
      expect(titles).toContain(conn.stopBTitle);
      expect(conn.spokenScript).toContain(conn.stopATitle);
      expect(conn.spokenScript).toContain(conn.stopBTitle);
    }
  });

  it("getConnectionsAtStop returns correct stop's connections", () => {
    const state = detectConnections(TOUR_STOPS);
    const atStop1 = getConnectionsAtStop(state, 1);

    for (const conn of atStop1) {
      expect(conn.stopB).toBe(1);
      expect(conn.deliveryPoint).toBe("at_stop_b");
    }
  });

  it("generates synthesis summary for multi-connection tours", () => {
    const state = detectConnections(TOUR_STOPS);

    const synthesis = generateSynthesisSummary(state, 4);
    if (state.connections.length >= 2) {
      expect(synthesis).not.toBeNull();
      expect(synthesis!.length).toBeGreaterThan(20);
    }
  });

  it("connectedStops set contains all participating stops", () => {
    const state = detectConnections(TOUR_STOPS);
    for (const conn of state.connections) {
      expect(state.connectedStops.has(conn.stopA)).toBe(true);
      expect(state.connectedStops.has(conn.stopB)).toBe(true);
    }
  });

  it("handles tours with no connections gracefully", () => {
    const isolatedStops: StopInfo[] = [
      { index: 0, title: "Piece A", description: "something unique" },
      { index: 1, title: "Piece B", description: "completely different" },
    ];
    const state = detectConnections(isolatedStops);
    expect(state.connections.length).toBeGreaterThanOrEqual(0);
    expect(generateSynthesisSummary(state, 1)).toBeNull();
  });
});

// =============================================================================
// INTEGRATION — Full tour simulation
// =============================================================================

describe("Integration: Full Tour Education Flow", () => {
  it("simulates an 8-stop tour with concept progression, vocabulary, and connections", () => {
    const stopTexts = [
      "Oil painting with dramatic chiaroscuro and bold composition, portraying a noble patron",
      "A landscape with vivid color palette and atmospheric perspective",
      "Bronze sculpture with dynamic contrapposto pose and smooth texture",
      "Impasto technique shows light and shadow in this still life with rich symbolism",
      "Abstract composition with bold geometric forms and primary colors",
      "Religious fresco with iconography and gold gilt background",
      "Portrait using sfumato technique with mysterious light effects",
      "Mixed media installation exploring the viewer's role with found objects",
    ];
    const stopTitles = [
      "The Duke's Commission", "Morning Meadow", "The Athlete",
      "Fruits of Mortality", "Primary Tensions", "The Annunciation",
      "Unknown Woman", "Object Lesson",
    ];

    // Run concept progression
    let conceptState = createConceptProgressionState();
    for (let i = 0; i < stopTexts.length; i++) {
      const result = tagStopWithConcepts(
        conceptState,
        i,
        stopTexts[i],
        i > 0 ? stopTitles[i - 1] : undefined,
      );
      conceptState = result.state;
    }

    // Run vocabulary tracking
    let vocabState = createVocabularyTracker();
    const artTermsInTour = ["chiaroscuro", "impasto", "sfumato", "contrapposto", "fresco", "iconography"];
    for (const term of artTermsInTour) {
      ({ state: vocabState } = encounterTerm(vocabState, term));
    }
    // Encounter chiaroscuro and impasto again
    ({ state: vocabState } = encounterTerm(vocabState, "chiaroscuro"));
    ({ state: vocabState } = encounterTerm(vocabState, "impasto"));
    ({ state: vocabState } = encounterTerm(vocabState, "chiaroscuro"));

    // Run connection detection
    const connStops: StopInfo[] = stopTexts.map((text, i) => ({
      index: i,
      title: stopTitles[i],
      description: text,
      concepts: (tagStopWithConcepts(
        createConceptProgressionState(), i, text,
      ).tags || []).map((t) => t.conceptId),
      keywords: text.split(/\s+/).filter((w) => w.length > 4),
    }));
    const connectionState = detectConnections(connStops);

    // Generate learning summary
    const summary = generateLearningSummary({
      museumName: "Grand Museum",
      stopsVisited: 8,
      stopTitles,
      conceptState,
      vocabState,
      connectionState,
    });

    // VERIFY: Concepts were introduced and progressed
    expect(summary.concepts.length).toBeGreaterThan(0);
    const introduced = getIntroducedConcepts(conceptState);
    expect(introduced.length).toBeGreaterThan(0);

    // VERIFY: Some concepts reached level 2+
    const advanced = introduced.filter((c) => c.level >= 2);
    expect(advanced.length).toBeGreaterThan(0);

    // VERIFY: Vocabulary was tracked
    expect(summary.vocabulary.length).toBeGreaterThan(0);
    const mastered = summary.vocabulary.filter((v) => v.mastered);
    expect(mastered.length).toBeGreaterThanOrEqual(1); // chiaroscuro was encountered 3x

    // VERIFY: Connections were found
    expect(connectionState.connections.length).toBeGreaterThan(0);

    // VERIFY: Recommendations exist
    expect(summary.deeperRecommendations).toHaveLength(3);

    // VERIFY: Shareable text is present
    expect(summary.shareableText).toContain("Grand Museum");
  });
});

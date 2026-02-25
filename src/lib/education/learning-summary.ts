/**
 * Learning Summary — "What You Learned" Post-Tour Report
 *
 * After tour completion, generates a comprehensive summary of:
 *   - Concepts introduced with the artworks that illustrated them
 *   - New vocabulary acquired (with definitions)
 *   - "Want to go deeper?" next steps (book, museum, online resource)
 *   - Saveable and shareable
 */

import type { ConceptProgressionState } from "./concept-progression";
import { ART_CONCEPTS } from "./concept-progression";
import type { VocabularyTrackerState, ArtTerm } from "./art-vocabulary";
import { ART_VOCABULARY, getEncounteredTerms, getLearnedTerms } from "./art-vocabulary";
import type { ConnectionPlanState } from "./art-connections";

// =============================================================================
// TYPES
// =============================================================================

export interface LearnedConcept {
  name: string;
  category: string;
  /** The highest depth level reached during this tour */
  maxLevel: number;
  /** The artwork(s) that illustrated this concept */
  illustratedBy: Array<{ stopTitle: string; stopIndex: number }>;
}

export interface LearnedWord {
  term: string;
  definition: string;
  category: string;
  /** How many times encountered in this tour */
  encounterCount: number;
  /** Whether the visitor "learned" it (3+ encounters) */
  mastered: boolean;
}

export interface DeeperRecommendation {
  type: "book" | "museum" | "online";
  title: string;
  description: string;
  url?: string;
}

export interface ConnectionThread {
  theme: string;
  artworks: string[];
  insight: string;
}

export interface LearningSummary {
  /** Tour identification */
  museumName: string;
  tourDate: string;
  stopsVisited: number;

  /** Concepts learned */
  concepts: LearnedConcept[];

  /** Vocabulary acquired */
  vocabulary: LearnedWord[];

  /** Cross-stop connections discovered */
  connectionThreads: ConnectionThread[];

  /** "Want to go deeper?" recommendations */
  deeperRecommendations: DeeperRecommendation[];

  /** One-sentence summary of the learning journey */
  oneLiner: string;

  /** Shareable text version */
  shareableText: string;
}

// =============================================================================
// GENERATOR
// =============================================================================

/**
 * Generate a comprehensive "What You Learned" summary.
 */
export function generateLearningSummary(params: {
  museumName: string;
  stopsVisited: number;
  stopTitles: string[];
  conceptState: ConceptProgressionState;
  vocabState: VocabularyTrackerState;
  connectionState?: ConnectionPlanState;
}): LearningSummary {
  const {
    museumName,
    stopsVisited,
    stopTitles,
    conceptState,
    vocabState,
    connectionState,
  } = params;

  const concepts = extractLearnedConcepts(conceptState, stopTitles);
  const vocabulary = extractLearnedVocabulary(vocabState);
  const connectionThreads = extractConnectionThreads(connectionState);
  const deeperRecommendations = generateRecommendations(concepts);
  const oneLiner = generateOneLiner(concepts, vocabulary);
  const shareableText = generateShareableText(
    museumName,
    concepts,
    vocabulary,
    oneLiner,
  );

  return {
    museumName,
    tourDate: new Date().toISOString(),
    stopsVisited,
    concepts,
    vocabulary,
    connectionThreads,
    deeperRecommendations,
    oneLiner,
    shareableText,
  };
}

// =============================================================================
// CONCEPT EXTRACTION
// =============================================================================

function extractLearnedConcepts(
  state: ConceptProgressionState,
  stopTitles: string[],
): LearnedConcept[] {
  return state.introductionOrder.map((id) => {
    const concept = ART_CONCEPTS.find((c) => c.id === id);
    if (!concept) {
      return {
        name: id,
        category: "unknown",
        maxLevel: state.currentLevels[id] || 1,
        illustratedBy: [],
      };
    }

    // Find all stops where this concept appeared
    const stopEntries: Array<{ stopTitle: string; stopIndex: number }> = [];
    for (const [stopIdxStr, tags] of Object.entries(state.stopTags)) {
      const stopIdx = parseInt(stopIdxStr, 10);
      if (tags.some((t) => t.conceptId === id)) {
        stopEntries.push({
          stopTitle: stopTitles[stopIdx] || `Stop ${stopIdx + 1}`,
          stopIndex: stopIdx,
        });
      }
    }

    return {
      name: concept.name,
      category: concept.category,
      maxLevel: state.currentLevels[id] || 1,
      illustratedBy: stopEntries,
    };
  });
}

// =============================================================================
// VOCABULARY EXTRACTION
// =============================================================================

function extractLearnedVocabulary(
  state: VocabularyTrackerState,
): LearnedWord[] {
  const encountered = getEncounteredTerms(state);
  const learned = getLearnedTerms(state);
  const learnedSet = new Set(learned.map((t) => t.term.toLowerCase()));

  return encountered.map(({ term, count }) => ({
    term: term.term,
    definition: term.simple,
    category: term.category,
    encounterCount: count,
    mastered: learnedSet.has(term.term.toLowerCase()),
  }));
}

// =============================================================================
// CONNECTION THREADS
// =============================================================================

function extractConnectionThreads(
  state?: ConnectionPlanState,
): ConnectionThread[] {
  if (!state || state.connections.length === 0) return [];

  const themeMap = new Map<string, { artworks: Set<string>; types: Set<string> }>();

  for (const conn of state.connections) {
    const existing = themeMap.get(conn.sharedElement) || {
      artworks: new Set<string>(),
      types: new Set<string>(),
    };
    existing.artworks.add(conn.stopATitle);
    existing.artworks.add(conn.stopBTitle);
    existing.types.add(conn.type);
    themeMap.set(conn.sharedElement, existing);
  }

  return Array.from(themeMap.entries()).map(([theme, data]) => ({
    theme,
    artworks: Array.from(data.artworks),
    insight: generateConnectionInsight(theme, data.artworks.size, Array.from(data.types)[0]),
  }));
}

function generateConnectionInsight(
  theme: string,
  artworkCount: number,
  type: string,
): string {
  const insights: Record<string, string> = {
    technique: `You saw ${artworkCount} different artists using ${theme} — each with their own interpretation.`,
    subject: `The theme of ${theme} appeared ${artworkCount} times, showing how different eras and cultures approach the same subject.`,
    material: `${theme} appeared in ${artworkCount} works, demonstrating the versatility of a single medium.`,
    concept: `The concept of ${theme} threaded through ${artworkCount} artworks — you can now recognize it anywhere.`,
    contrast: `The contrast of ${theme} between ${artworkCount} works showed you the full spectrum of artistic possibility.`,
  };
  return insights[type] || `${theme} connected ${artworkCount} artworks in your tour.`;
}

// =============================================================================
// RECOMMENDATIONS
// =============================================================================

const BOOK_RECOMMENDATIONS: Array<{
  concepts: string[];
  book: DeeperRecommendation;
}> = [
  {
    concepts: ["composition", "perspective", "line", "color-theory"],
    book: {
      type: "book",
      title: "Ways of Seeing — John Berger",
      description: "A revolutionary look at how we perceive art, originally a BBC series. Short, readable, and mind-expanding.",
    },
  },
  {
    concepts: ["light-shadow", "oil-painting", "texture"],
    book: {
      type: "book",
      title: "The Story of Art — E.H. Gombrich",
      description: "The most popular art history book ever written. Accessible, engaging, and covers everything.",
    },
  },
  {
    concepts: ["iconography", "symbolism", "religious-art", "narrative"],
    book: {
      type: "book",
      title: "Art and Illusion — E.H. Gombrich",
      description: "Why art looks the way it does. Explores perception, representation, and the psychology of seeing.",
    },
  },
  {
    concepts: ["artistic-movements", "abstraction", "mixed-media"],
    book: {
      type: "book",
      title: "The Shock of the New — Robert Hughes",
      description: "Modern art explained with wit and passion. From Impressionism to Pop Art.",
    },
  },
  {
    concepts: ["patronage", "art-politics", "cultural-exchange"],
    book: {
      type: "book",
      title: "Art as Therapy — Alain de Botton & John Armstrong",
      description: "Why art matters for everyday life. A fresh, personal approach to looking at art.",
    },
  },
  {
    concepts: ["portraiture", "artists-gaze", "viewers-role"],
    book: {
      type: "book",
      title: "Portrait of an Artist — Laurie Schneider Adams",
      description: "Deep dives into individual artists' lives and methods. Beautifully illustrated.",
    },
  },
];

const ONLINE_RECOMMENDATIONS: DeeperRecommendation[] = [
  {
    type: "online",
    title: "Smarthistory",
    description: "Free, expert-written art history content with videos. Like a museum guide for your browser.",
    url: "https://smarthistory.org",
  },
  {
    type: "online",
    title: "Google Arts & Culture",
    description: "Ultra-high-resolution artwork viewing and virtual museum tours worldwide.",
    url: "https://artsandculture.google.com",
  },
  {
    type: "online",
    title: "Khan Academy Art History",
    description: "Free structured art history courses, from prehistoric to contemporary.",
    url: "https://www.khanacademy.org/humanities/art-history",
  },
];

function generateRecommendations(concepts: LearnedConcept[]): DeeperRecommendation[] {
  const recs: DeeperRecommendation[] = [];

  const conceptIds = concepts.map((c) => c.name.toLowerCase().replace(/\s+/g, "-"));

  // Find the best-matching book
  let bestBook: DeeperRecommendation | null = null;
  let bestBookScore = 0;
  for (const rec of BOOK_RECOMMENDATIONS) {
    const score = rec.concepts.filter((c) => conceptIds.includes(c)).length;
    if (score > bestBookScore) {
      bestBookScore = score;
      bestBook = rec.book;
    }
  }
  if (bestBook) recs.push(bestBook);

  // Add first online recommendation
  if (ONLINE_RECOMMENDATIONS.length > 0) {
    recs.push(ONLINE_RECOMMENDATIONS[0]);
  }

  // Museum recommendation is tour-specific (placeholder)
  recs.push({
    type: "museum",
    title: "Visit again with a different focus",
    description: "Try a different tour type next time — you'll see the same museum through completely new eyes.",
  });

  return recs.slice(0, 3);
}

// =============================================================================
// TEXT GENERATION
// =============================================================================

function generateOneLiner(
  concepts: LearnedConcept[],
  vocabulary: LearnedWord[],
): string {
  const conceptCount = concepts.length;
  const vocabCount = vocabulary.length;

  if (conceptCount === 0 && vocabCount === 0) {
    return "You explored a museum and saw the world through artists' eyes.";
  }

  const topConcept = concepts[0]?.name || "art";
  const mastered = vocabulary.filter((v) => v.mastered).length;

  if (mastered > 0) {
    return `You explored ${conceptCount} art concepts — from ${topConcept.toLowerCase()} to more — and mastered ${mastered} new art term${mastered > 1 ? "s" : ""}.`;
  }

  return `You explored ${conceptCount} art concept${conceptCount !== 1 ? "s" : ""} and encountered ${vocabCount} art term${vocabCount !== 1 ? "s" : ""}.`;
}

function generateShareableText(
  museumName: string,
  concepts: LearnedConcept[],
  vocabulary: LearnedWord[],
  oneLiner: string,
): string {
  const lines: string[] = [
    `What I Learned at ${museumName}`,
    "",
    oneLiner,
    "",
  ];

  if (concepts.length > 0) {
    lines.push("Art concepts explored:");
    for (const c of concepts.slice(0, 5)) {
      const artworks = c.illustratedBy.map((a) => a.stopTitle).join(", ");
      lines.push(`  • ${c.name}${artworks ? ` (seen in: ${artworks})` : ""}`);
    }
    lines.push("");
  }

  if (vocabulary.length > 0) {
    const mastered = vocabulary.filter((v) => v.mastered);
    if (mastered.length > 0) {
      lines.push("New words I learned:");
      for (const w of mastered.slice(0, 5)) {
        lines.push(`  • ${w.term}: ${w.definition}`);
      }
      lines.push("");
    }
  }

  lines.push("Tour by MuseStream — musestream.app");

  return lines.join("\n");
}

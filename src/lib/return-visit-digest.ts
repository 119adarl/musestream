/**
 * =============================================================================
 * RETURN VISIT DIGEST — Visit History Intelligence for Tour Generation
 * =============================================================================
 *
 * Transforms raw visit history (stored in localStorage via visit-summary.ts)
 * into a compact digest that tour generation uses to:
 *
 *   1. NEVER REPEAT mode  — Exclude all previously seen stops
 *   2. REVISIT DEEPER mode — Return to favorites with deeper narration
 *   3. SHOW MISSED mode   — Focus on what was skipped or unseen
 *
 * The digest is sent as part of the /api/tour/generate request body.
 * It contains NO PII — only stop titles, section names, and interest scores.
 *
 * =============================================================================
 */

import type { VisitSummaryData, SummarizedStop } from "./visit-summary";
import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/** The three return-visit tour modes */
export type ReturnVisitMode = "never_repeat" | "revisit_deeper" | "show_missed";

/** A compact digest of a visitor's history at a specific museum */
export interface VisitHistoryDigest {
  /** Museum ID this digest is for */
  museumId: string;
  /** Museum name */
  museumName: string;
  /** Number of previous visits to this museum */
  visitCount: number;
  /** All stop titles the visitor has seen (deduplicated) */
  seenStopTitles: string[];
  /** All section names visited (deduplicated) */
  visitedSections: string[];
  /** Favorite stops (highest engagement) with interest scores */
  favoriteStops: { title: string; section: string; interestScore: number }[];
  /** Sections the visitor spent the most time in */
  topSections: { name: string; totalTimeSeconds: number; visitCount: number }[];
  /** Top interests discovered across all visits */
  topInterests: string[];
  /** Average completion percentage across visits */
  avgCompletionPercent: number;
  /** Total questions asked across all visits */
  totalQuestionsAsked: number;
  /** Date of the most recent visit (ISO) */
  lastVisitDate: string;
  /** The selected return-visit mode */
  mode: ReturnVisitMode;
}

/** Constraints for tour generation based on history */
export interface ReturnVisitConstraints {
  /** Stop titles to EXCLUDE (never_repeat mode) */
  excludeStopTitles: string[];
  /** Stop titles to PRIORITIZE (revisit_deeper mode) */
  prioritizeStopTitles: string[];
  /** Sections to PRIORITIZE (show_missed — sections not visited or barely visited) */
  prioritizeSections: string[];
  /** Sections to de-prioritize (already well-explored) */
  deprioritizeSections: string[];
  /** Depth level adjustment */
  depthAdjustment: "standard" | "deeper" | "expert";
  /** Whether to include "welcome back" framing in narration */
  includeWelcomeBack: boolean;
  /** Contextual phrases for the guide's narration */
  narrativeHints: string[];
}

/** Welcome-back message for the UI */
export interface ReturnVisitorWelcome {
  /** Whether this is a returning visitor for this museum */
  isReturning: boolean;
  /** Number of previous visits */
  visitCount: number;
  /** The museum name */
  museumName: string;
  /** The visitor's top interest at this museum */
  topInterest: string | null;
  /** Their favorite section */
  favoriteSection: string | null;
  /** How much of the collection they've seen */
  coveragePercent: number;
  /** Suggested mode with explanation */
  suggestedMode: ReturnVisitMode;
  /** Localized welcome message */
  welcomeMessage: string;
  /** Localized mode descriptions for the UI */
  modeOptions: { mode: ReturnVisitMode; label: string; description: string }[];
}

// =============================================================================
// DIGEST BUILDER
// =============================================================================

/**
 * Build a VisitHistoryDigest from raw visit history for a specific museum.
 */
export function buildVisitHistoryDigest(
  history: VisitSummaryData[],
  museumId: string,
  mode: ReturnVisitMode = "never_repeat",
): VisitHistoryDigest | null {
  // Filter to this museum only
  const museumVisits = history.filter(v => v.museum.id === museumId);
  if (museumVisits.length === 0) return null;

  // Sort by date (most recent first)
  const sorted = [...museumVisits].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
  );

  // Collect all seen stops (deduplicated by title)
  const seenStopMap = new Map<string, { section: string; totalInterest: number; count: number }>();
  for (const visit of sorted) {
    for (const stop of visit.allStops) {
      const existing = seenStopMap.get(stop.title);
      if (existing) {
        existing.totalInterest += stop.interestScore;
        existing.count++;
      } else {
        seenStopMap.set(stop.title, {
          section: stop.section,
          totalInterest: stop.interestScore,
          count: 1,
        });
      }
    }
  }

  const seenStopTitles = [...seenStopMap.keys()];

  // Visited sections (deduplicated)
  const visitedSections = [...new Set(
    sorted.flatMap(v => v.allStops.map(s => s.section)),
  )];

  // Favorites — top stops by average interest score
  const favoriteStops = [...seenStopMap.entries()]
    .map(([title, data]) => ({
      title,
      section: data.section,
      interestScore: data.totalInterest / data.count,
    }))
    .sort((a, b) => b.interestScore - a.interestScore)
    .slice(0, 10);

  // Top sections by total time
  const sectionTimeMap = new Map<string, { totalTime: number; visitCount: number }>();
  for (const visit of sorted) {
    for (const stop of visit.allStops) {
      const existing = sectionTimeMap.get(stop.section);
      if (existing) {
        existing.totalTime += stop.timeSpent;
        existing.visitCount++;
      } else {
        sectionTimeMap.set(stop.section, {
          totalTime: stop.timeSpent,
          visitCount: 1,
        });
      }
    }
  }

  const topSections = [...sectionTimeMap.entries()]
    .map(([name, data]) => ({
      name,
      totalTimeSeconds: data.totalTime,
      visitCount: data.visitCount,
    }))
    .sort((a, b) => b.totalTimeSeconds - a.totalTimeSeconds)
    .slice(0, 5);

  // Top interests across visits
  const interestCounts = new Map<string, number>();
  for (const visit of sorted) {
    for (const interest of visit.topInterests) {
      interestCounts.set(interest, (interestCounts.get(interest) || 0) + 1);
    }
  }
  const topInterests = [...interestCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([interest]) => interest)
    .slice(0, 5);

  // Aggregate stats
  const avgCompletionPercent = sorted.reduce((sum, v) => sum + v.completionPercent, 0) / sorted.length;
  const totalQuestionsAsked = sorted.reduce((sum, v) => sum + v.questionsAsked, 0);

  return {
    museumId,
    museumName: sorted[0].museum.name,
    visitCount: sorted.length,
    seenStopTitles,
    visitedSections,
    favoriteStops,
    topSections,
    topInterests,
    avgCompletionPercent: Math.round(avgCompletionPercent),
    totalQuestionsAsked,
    lastVisitDate: sorted[0].date instanceof Date
      ? sorted[0].date.toISOString()
      : new Date(sorted[0].date).toISOString(),
    mode,
  };
}

// =============================================================================
// CONSTRAINTS BUILDER (used by tour generation API)
// =============================================================================

/**
 * Convert a digest into concrete constraints for tour generation.
 */
export function buildReturnVisitConstraints(
  digest: VisitHistoryDigest,
  allMuseumSections: string[] = [],
): ReturnVisitConstraints {
  const { mode, seenStopTitles, favoriteStops, visitedSections, topSections, visitCount, topInterests } = digest;

  const constraints: ReturnVisitConstraints = {
    excludeStopTitles: [],
    prioritizeStopTitles: [],
    prioritizeSections: [],
    deprioritizeSections: [],
    depthAdjustment: "standard",
    includeWelcomeBack: true,
    narrativeHints: [],
  };

  switch (mode) {
    case "never_repeat": {
      // Exclude all previously seen stops
      constraints.excludeStopTitles = [...seenStopTitles];
      // De-prioritize heavily visited sections (but don't exclude)
      constraints.deprioritizeSections = topSections
        .filter(s => s.visitCount >= 3)
        .map(s => s.name);
      // Depth stays standard — it's fresh content
      constraints.depthAdjustment = "standard";
      constraints.narrativeHints = [
        `This is your visit #${visitCount + 1}. You've already seen ${seenStopTitles.length} stops here.`,
        "Focus on pieces they haven't encountered yet.",
        topInterests.length > 0
          ? `Their interests lean toward: ${topInterests.slice(0, 3).join(", ")}.`
          : "",
      ].filter(Boolean);
      break;
    }

    case "revisit_deeper": {
      // Prioritize high-engagement stops for deeper exploration
      constraints.prioritizeStopTitles = favoriteStops
        .filter(s => s.interestScore >= 0.4)
        .map(s => s.title);
      // Go deeper since visitor already has context
      constraints.depthAdjustment = visitCount >= 3 ? "expert" : "deeper";
      constraints.narrativeHints = [
        `Returning visitor (visit #${visitCount + 1}). They want to go deeper on favorites.`,
        "Skip introductory explanations — they already know the basics.",
        "Focus on technique details, conservation stories, and expert-level observations.",
        constraints.prioritizeStopTitles.length > 0
          ? `Their top favorites: ${constraints.prioritizeStopTitles.slice(0, 5).join(", ")}.`
          : "",
      ].filter(Boolean);
      break;
    }

    case "show_missed": {
      // Find sections they haven't visited
      const unseenSections = allMuseumSections.filter(s => !visitedSections.includes(s));
      constraints.prioritizeSections = unseenSections.length > 0
        ? unseenSections
        : allMuseumSections.filter(s =>
            !topSections.some(ts => ts.name === s && ts.visitCount >= 2),
          );
      // Exclude previously seen stops
      constraints.excludeStopTitles = [...seenStopTitles];
      // Depth is standard — it's new territory
      constraints.depthAdjustment = "standard";
      constraints.narrativeHints = [
        `Returning visitor (visit #${visitCount + 1}). Show them what they missed.`,
        `They've covered: ${visitedSections.slice(0, 4).join(", ")}${visitedSections.length > 4 ? "…" : ""}.`,
        unseenSections.length > 0
          ? `Unseen sections to explore: ${unseenSections.slice(0, 4).join(", ")}.`
          : "They've seen most sections — find hidden gems within familiar galleries.",
      ];
      break;
    }
  }

  return constraints;
}

// =============================================================================
// WELCOME MESSAGE BUILDER (used by the UI)
// =============================================================================

const MODE_LABELS: FullLanguageRecord<Record<ReturnVisitMode, { label: string; description: string }>> = langRecord({
  en: {
    never_repeat: {
      label: "Show me something new",
      description: "A completely fresh tour — nothing you've seen before",
    },
    revisit_deeper: {
      label: "Go deeper on your highlights",
      description: "Return to the pieces that stood out to you, with richer stories",
    },
    show_missed: {
      label: "Show me what I missed",
      description: "Explore the sections and pieces you haven't seen yet",
    },
  },
  es: {
    never_repeat: {
      label: "Muéstrame algo nuevo",
      description: "Un tour completamente nuevo — nada que hayas visto antes",
    },
    revisit_deeper: {
      label: "Profundizar en mis favoritos",
      description: "Volver a las piezas que te encantaron con historias más ricas",
    },
    show_missed: {
      label: "Muéstrame lo que me perdí",
      description: "Explora las secciones y piezas que aún no has visto",
    },
  },
  he: {
    never_repeat: {
      label: "הראה לי משהו חדש",
      description: "סיור חדש לגמרי — שום דבר שראית קודם",
    },
    revisit_deeper: {
      label: "להעמיק במועדפים שלי",
      description: "חזור ליצירות שאהבת עם סיפורים עשירים יותר",
    },
    show_missed: {
      label: "הראה לי מה פספסתי",
      description: "חקור את האגפים והיצירות שעוד לא ראית",
    },
  },
});

const WELCOME_TEMPLATES: FullLanguageRecord<{
  basic: (name: string, count: number) => string;
  withInterest: (name: string, count: number, interest: string) => string;
  withSection: (name: string, count: number, section: string) => string;
  withBoth: (name: string, count: number, interest: string, section: string) => string;
}> = langRecord({
  en: {
    basic: (name, count) =>
      `Welcome back to ${name}! This is your visit #${count + 1}.`,
    withInterest: (name, count, interest) =>
      `Welcome back to ${name}! Last time you loved ${interest} — ready for more?`,
    withSection: (name, count, section) =>
      `Welcome back! You spent a lot of time in ${section} last time. Want to explore somewhere new today?`,
    withBoth: (name, count, interest, section) =>
      `Welcome back! Last time you loved ${interest} in the ${section}. Want to go deeper, or discover something new?`,
  },
  es: {
    basic: (name, count) =>
      `¡Bienvenido de vuelta a ${name}! Esta es tu visita #${count + 1}.`,
    withInterest: (name, count, interest) =>
      `¡Bienvenido de vuelta a ${name}! La última vez disfrutaste ${interest} — ¿listo para más?`,
    withSection: (name, count, section) =>
      `¡Bienvenido de vuelta! Pasaste mucho tiempo en ${section}. ¿Quieres explorar algo nuevo hoy?`,
    withBoth: (name, count, interest, section) =>
      `¡Bienvenido de vuelta! La última vez amaste ${interest} en ${section}. ¿Quieres profundizar o descubrir algo nuevo?`,
  },
  he: {
    basic: (name, count) =>
      `ברוך שובך ל${name}! זהו ביקור מספר ${count + 1}.`,
    withInterest: (name, count, interest) =>
      `ברוך שובך ל${name}! בפעם הקודמת נהנית מ${interest} — מוכן ליותר?`,
    withSection: (name, count, section) =>
      `ברוך שובך! בפעם הקודמת בילית הרבה ב${section}. רוצה לחקור מקום חדש היום?`,
    withBoth: (name, count, interest, section) =>
      `ברוך שובך! בפעם הקודמת אהבת ${interest} ב${section}. רוצה להעמיק, או לגלות משהו חדש?`,
  },
});

/**
 * Build a welcome message and mode suggestions for a returning visitor.
 */
export function buildReturnVisitorWelcome(
  history: VisitSummaryData[],
  museumId: string,
  language: Language = "en",
): ReturnVisitorWelcome {
  const digest = buildVisitHistoryDigest(history, museumId);

  if (!digest) {
    return {
      isReturning: false,
      visitCount: 0,
      museumName: "",
      topInterest: null,
      favoriteSection: null,
      coveragePercent: 0,
      suggestedMode: "never_repeat",
      welcomeMessage: "",
      modeOptions: [],
    };
  }

  const topInterest = digest.topInterests[0] || null;
  const favoriteSection = digest.topSections[0]?.name || null;
  const templates = WELCOME_TEMPLATES[language] || WELCOME_TEMPLATES.en;
  const labels = MODE_LABELS[language] || MODE_LABELS.en;

  // Build welcome message
  let welcomeMessage: string;
  if (topInterest && favoriteSection) {
    welcomeMessage = templates.withBoth(digest.museumName, digest.visitCount, topInterest, favoriteSection);
  } else if (topInterest) {
    welcomeMessage = templates.withInterest(digest.museumName, digest.visitCount, topInterest);
  } else if (favoriteSection) {
    welcomeMessage = templates.withSection(digest.museumName, digest.visitCount, favoriteSection);
  } else {
    welcomeMessage = templates.basic(digest.museumName, digest.visitCount);
  }

  // Suggest a mode based on history
  let suggestedMode: ReturnVisitMode;
  if (digest.avgCompletionPercent < 60) {
    // Low completion — suggest showing what they missed
    suggestedMode = "show_missed";
  } else if (digest.favoriteStops.some(s => s.interestScore >= 0.6)) {
    // High engagement favorites — suggest deeper
    suggestedMode = "revisit_deeper";
  } else {
    // Default — something fresh
    suggestedMode = "never_repeat";
  }

  return {
    isReturning: true,
    visitCount: digest.visitCount,
    museumName: digest.museumName,
    topInterest,
    favoriteSection,
    coveragePercent: digest.avgCompletionPercent,
    suggestedMode,
    welcomeMessage,
    modeOptions: [
      { mode: "never_repeat", ...labels.never_repeat },
      { mode: "revisit_deeper", ...labels.revisit_deeper },
      { mode: "show_missed", ...labels.show_missed },
    ],
  };
}

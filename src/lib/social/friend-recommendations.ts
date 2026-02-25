/**
 * =============================================================================
 * FRIEND RECOMMENDATIONS & TOUR SHARING
 * =============================================================================
 *
 * Post-tour social features:
 *   1. "Who else would love this?" share flow
 *   2. Personalized share messages with highlight references
 *   3. Deep links that pre-select museum + preferences
 *   4. "Tour together later" — save & share a tour plan
 *   5. Async comparison: both do the same tour, then compare notes
 *   6. Discussion threads on shared artworks
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export interface ShareMessage {
  /** Personalized share text */
  text: string;
  /** Deep link URL */
  url: string;
  /** Museum name */
  museumName: string;
  /** Highlight referenced in the message */
  highlight: string;
  /** Language */
  language: Language;
}

export interface TourPlan {
  id: string;
  museumId: string;
  museumName: string;
  city: string;
  /** Preferences used to generate the tour */
  preferences: TourPreferences;
  /** Stop titles in order */
  stopTitles: string[];
  /** Duration estimate in minutes */
  estimatedDurationMin: number;
  /** Who created this plan */
  creatorName: string;
  /** When it was created */
  createdAt: string;
  /** People who have done this tour */
  completions: TourCompletion[];
  /** Discussion threads on shared artworks */
  discussions: ArtworkDiscussion[];
}

export interface TourPreferences {
  interests: string[];
  duration: "short" | "medium" | "long";
  depth: "casual" | "moderate" | "deep";
  language: Language;
}

export interface TourCompletion {
  id: string;
  personName: string;
  completedAt: string;
  /** Their favorite stop from the tour */
  favoriteStop: string;
  /** Personal rating 1-5 */
  rating: number;
  /** Brief note */
  note?: string;
  /** Stops they especially liked */
  likedStops: string[];
}

export interface ArtworkDiscussion {
  artworkTitle: string;
  stopIndex: number;
  comments: DiscussionComment[];
}

export interface DiscussionComment {
  id: string;
  authorName: string;
  text: string;
  createdAt: string;
  /** Reference to the completion (to know when they visited) */
  completionId: string;
}

export interface ComparisonResult {
  /** Stops both people loved */
  sharedFavorites: string[];
  /** Stops only person A liked */
  uniqueToA: { personName: string; stops: string[] };
  /** Stops only person B liked */
  uniqueToB: { personName: string; stops: string[] };
  /** Similarity score 0-100 */
  similarityScore: number;
  /** Spoken comparison script */
  comparisonScript: string;
}

// =============================================================================
// 1. PERSONALIZED SHARE MESSAGE
// =============================================================================

export function generateShareMessage(
  museumName: string,
  city: string,
  highlight: string,
  museumId: string,
  preferences: TourPreferences,
  baseUrl: string,
  language: Language = "en",
): ShareMessage {
  const templates = SHARE_TEMPLATES[language] || SHARE_TEMPLATES.en;
  const text = templates.message
    .replace("{museum}", museumName)
    .replace("{highlight}", highlight)
    .replace("{city}", city);

  const url = buildDeepLink(baseUrl, museumId, preferences);

  return { text, url, museumName, highlight, language };
}

export function buildDeepLink(
  baseUrl: string,
  museumId: string,
  preferences: TourPreferences,
): string {
  const params = new URLSearchParams({
    museum: museumId,
    interests: preferences.interests.join(","),
    duration: preferences.duration,
    depth: preferences.depth,
    lang: preferences.language,
    ref: "friend",
  });
  return `${baseUrl}/start?${params.toString()}`;
}

// =============================================================================
// 2. TOUR PLAN SAVE & SHARE
// =============================================================================

export function createTourPlan(params: {
  museumId: string;
  museumName: string;
  city: string;
  preferences: TourPreferences;
  stopTitles: string[];
  estimatedDurationMin: number;
  creatorName: string;
}): TourPlan {
  return {
    id: `plan_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    museumId: params.museumId,
    museumName: params.museumName,
    city: params.city,
    preferences: params.preferences,
    stopTitles: params.stopTitles,
    estimatedDurationMin: params.estimatedDurationMin,
    creatorName: params.creatorName,
    createdAt: new Date().toISOString(),
    completions: [],
    discussions: [],
  };
}

export function buildTourPlanShareUrl(
  baseUrl: string,
  planId: string,
): string {
  return `${baseUrl}/tour-plan/${planId}`;
}

export function generatePlanShareMessage(
  plan: TourPlan,
  language: Language = "en",
): string {
  const templates = PLAN_SHARE_TEMPLATES[language] || PLAN_SHARE_TEMPLATES.en;
  return templates.message
    .replace("{creator}", plan.creatorName)
    .replace("{museum}", plan.museumName)
    .replace("{stops}", String(plan.stopTitles.length))
    .replace("{duration}", String(plan.estimatedDurationMin));
}

// =============================================================================
// 3. TOUR COMPLETION & COMPARISON
// =============================================================================

export function addCompletion(
  plan: TourPlan,
  completion: TourCompletion,
): TourPlan {
  return {
    ...plan,
    completions: [...plan.completions, completion],
  };
}

export function createCompletion(params: {
  personName: string;
  favoriteStop: string;
  rating: number;
  note?: string;
  likedStops: string[];
}): TourCompletion {
  return {
    id: `comp_${Date.now()}`,
    personName: params.personName,
    completedAt: new Date().toISOString(),
    favoriteStop: params.favoriteStop,
    rating: params.rating,
    note: params.note,
    likedStops: params.likedStops,
  };
}

export function compareTours(
  plan: TourPlan,
  completionA: TourCompletion,
  completionB: TourCompletion,
  language: Language = "en",
): ComparisonResult {
  const setA = new Set(completionA.likedStops);
  const setB = new Set(completionB.likedStops);

  const sharedFavorites = completionA.likedStops.filter((s) => setB.has(s));
  const uniqueToA = completionA.likedStops.filter((s) => !setB.has(s));
  const uniqueToB = completionB.likedStops.filter((s) => !setA.has(s));

  const allLiked = new Set([...completionA.likedStops, ...completionB.likedStops]);
  const similarityScore = allLiked.size > 0
    ? Math.round((sharedFavorites.length / allLiked.size) * 100)
    : 0;

  const templates = COMPARISON_TEMPLATES[language] || COMPARISON_TEMPLATES.en;
  const comparisonScript = buildComparisonScript(
    completionA.personName,
    completionB.personName,
    sharedFavorites,
    uniqueToA,
    uniqueToB,
    similarityScore,
    templates,
  );

  return {
    sharedFavorites,
    uniqueToA: { personName: completionA.personName, stops: uniqueToA },
    uniqueToB: { personName: completionB.personName, stops: uniqueToB },
    similarityScore,
    comparisonScript,
  };
}

function buildComparisonScript(
  nameA: string,
  nameB: string,
  shared: string[],
  uniqueA: string[],
  uniqueB: string[],
  similarity: number,
  templates: ComparisonTemplateSet,
): string {
  const lines: string[] = [];

  if (shared.length > 0) {
    lines.push(templates.shared
      .replace("{names}", `${nameA} and ${nameB}`)
      .replace("{stops}", shared.slice(0, 3).join(", ")));
  }

  if (uniqueA.length > 0) {
    lines.push(templates.unique
      .replace("{name}", nameA)
      .replace("{stop}", uniqueA[0]));
  }

  if (uniqueB.length > 0) {
    lines.push(templates.unique
      .replace("{name}", nameB)
      .replace("{stop}", uniqueB[0]));
  }

  if (similarity >= 70) {
    lines.push(templates.highSimilarity);
  } else if (similarity >= 30) {
    lines.push(templates.mediumSimilarity);
  } else {
    lines.push(templates.lowSimilarity);
  }

  return lines.join(" ");
}

// =============================================================================
// 4. ARTWORK DISCUSSIONS
// =============================================================================

export function addDiscussionComment(
  plan: TourPlan,
  artworkTitle: string,
  stopIndex: number,
  comment: DiscussionComment,
): TourPlan {
  const existing = plan.discussions.find((d) => d.artworkTitle === artworkTitle);

  if (existing) {
    const discussions = plan.discussions.map((d) => {
      if (d.artworkTitle !== artworkTitle) return d;
      return { ...d, comments: [...d.comments, comment] };
    });
    return { ...plan, discussions };
  }

  return {
    ...plan,
    discussions: [
      ...plan.discussions,
      { artworkTitle, stopIndex, comments: [comment] },
    ],
  };
}

export function createComment(
  authorName: string,
  text: string,
  completionId: string,
): DiscussionComment {
  return {
    id: `comment_${Date.now()}`,
    authorName,
    text,
    createdAt: new Date().toISOString(),
    completionId,
  };
}

// =============================================================================
// 5. SOCIAL PROOF AGGREGATION
// =============================================================================

export interface MuseumSocialProof {
  museumId: string;
  museumName: string;
  totalToursCompleted: number;
  averageDurationMin: number;
  mostPopularTime: string;
  visitorFavorites: string[];
  averageRating: number;
}

export function aggregateSocialProof(
  museumId: string,
  museumName: string,
  completions: Array<{
    completedAt: string;
    durationMin: number;
    favoriteStop: string;
    rating: number;
  }>,
): MuseumSocialProof {
  if (completions.length === 0) {
    return {
      museumId,
      museumName,
      totalToursCompleted: 0,
      averageDurationMin: 0,
      mostPopularTime: "Saturday afternoon",
      visitorFavorites: [],
      averageRating: 0,
    };
  }

  const totalDuration = completions.reduce((sum, c) => sum + c.durationMin, 0);
  const avgDuration = Math.round(totalDuration / completions.length);

  const totalRating = completions.reduce((sum, c) => sum + c.rating, 0);
  const avgRating = Math.round((totalRating / completions.length) * 10) / 10;

  const dayCounts = new Map<string, number>();
  for (const c of completions) {
    const date = new Date(c.completedAt);
    const dayName = date.toLocaleDateString("en-US", { weekday: "long" });
    const hour = date.getHours();
    const period = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
    const key = `${dayName} ${period}`;
    dayCounts.set(key, (dayCounts.get(key) || 0) + 1);
  }

  let mostPopularTime = "Saturday afternoon";
  let maxDayCount = 0;
  for (const [key, count] of dayCounts) {
    if (count > maxDayCount) {
      maxDayCount = count;
      mostPopularTime = key;
    }
  }

  const favCounts = new Map<string, number>();
  for (const c of completions) {
    favCounts.set(c.favoriteStop, (favCounts.get(c.favoriteStop) || 0) + 1);
  }
  const sortedFavs = [...favCounts.entries()].sort((a, b) => b[1] - a[1]);
  const visitorFavorites = sortedFavs.slice(0, 3).map(([title]) => title);

  return {
    museumId,
    museumName,
    totalToursCompleted: completions.length,
    averageDurationMin: avgDuration,
    mostPopularTime,
    visitorFavorites,
    averageRating: avgRating,
  };
}

// =============================================================================
// LOCALIZED TEMPLATES
// =============================================================================

const SHARE_TEMPLATES: FullLanguageRecord<{ message: string }> = langRecord({
  en: {
    message: "I just had an amazing time at {museum}. You'd love the {highlight}. Try it: ",
  },
  es: {
    message: "Acabo de tener un momento increíble en {museum}. Te encantaría {highlight}. Pruébalo: ",
  },
  he: {
    message: "עכשיו חוויתי זמן מדהים ב{museum}. היית אוהב/ת את {highlight}. נסה: ",
  },
});

const PLAN_SHARE_TEMPLATES: FullLanguageRecord<{ message: string }> = langRecord({
  en: {
    message: "{creator} saved a tour of {museum} — {stops} stops, about {duration} minutes. Want to try the same route?",
  },
  es: {
    message: "{creator} guardó un tour de {museum} — {stops} paradas, unos {duration} minutos. ¿Quieres probar la misma ruta?",
  },
  he: {
    message: "{creator} שמר/ה סיור ב{museum} — {stops} תחנות, כ-{duration} דקות. רוצה לנסות את אותו מסלול?",
  },
});

interface ComparisonTemplateSet {
  shared: string;
  unique: string;
  highSimilarity: string;
  mediumSimilarity: string;
  lowSimilarity: string;
}

const COMPARISON_TEMPLATES: FullLanguageRecord<ComparisonTemplateSet> = langRecord({
  en: {
    shared: "{names} both loved {stops}.",
    unique: "{name} was uniquely drawn to {stop}.",
    highSimilarity: "You two see art the same way — kindred spirits.",
    mediumSimilarity: "Some overlap, some surprises — that's what makes it interesting.",
    lowSimilarity: "Completely different tastes — you should go together and debate.",
  },
  es: {
    shared: "{names} amaron {stops}.",
    unique: "{name} se sintió atraído/a por {stop}.",
    highSimilarity: "Ustedes ven el arte de la misma manera — almas gemelas.",
    mediumSimilarity: "Algo en común, algunas sorpresas — eso lo hace interesante.",
    lowSimilarity: "Gustos completamente diferentes — deberían ir juntos y debatir.",
  },
  he: {
    shared: "{names} אהבו {stops}.",
    unique: "{name} נמשך/ה ייחודית ל{stop}.",
    highSimilarity: "אתם רואים אמנות באותו אופן — נשמות תואמות.",
    mediumSimilarity: "קצת חפיפה, כמה הפתעות — זה מה שהופך את זה למעניין.",
    lowSimilarity: "טעמים שונים לגמרי — כדאי שתלכו ביחד ותתווכחו.",
  },
});

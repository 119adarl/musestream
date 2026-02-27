/**
 * Recommendation Engine
 * 
 * Generates personalized exhibit recommendations based on
 * user interests, behavior, and exhibit classifications.
 */

import type { VisitPlanStop } from "@/types/tour";
import type { Language } from "../i18n/languages";
import { getLocalizedTemplate } from "../i18n/languages";
import {
  classifyExhibit,
  type ExhibitClassification,
  type ExhibitCategory,
  type HistoricalPeriod,
  type ArtMovement,
  CATEGORY_LABELS,
  PERIOD_LABELS,
  MOVEMENT_LABELS,
} from "./categories";

/**
 * User interest profile
 */
export interface InterestProfile {
  /** Category preferences with scores (0-1) */
  categories: Record<string, number>;
  /** Period preferences with scores (0-1) */
  periods: Record<string, number>;
  /** Movement preferences with scores (0-1) */
  movements: Record<string, number>;
  /** Themes preferences with scores (0-1) */
  themes: Record<string, number>;
  /** Time spent on different categories (seconds) */
  timeSpent: Record<string, number>;
  /** Questions asked about different topics */
  questionsAsked: Record<string, number>;
  /** Total stops visited */
  stopsVisited: number;
  /** Last updated timestamp */
  lastUpdated: number;
}

/**
 * A recommendation with context
 */
export interface Recommendation {
  /** The recommended stop */
  stop: VisitPlanStop;
  /** Why this is recommended */
  reason: string;
  /** Match score (0-1) */
  score: number;
  /** Categories that matched */
  matchedCategories: string[];
  /** Recommendation type */
  type: "similar" | "explore" | "popular" | "nearby" | "curated";
  /** Distance hint if available */
  distanceHint?: string;
}

/**
 * A curated mini-tour
 */
export interface MiniTour {
  /** Tour title */
  title: string;
  /** Tour description */
  description: string;
  /** Stops in the mini-tour */
  stops: VisitPlanStop[];
  /** Why this tour was recommended */
  reason: string;
  /** Estimated duration in minutes */
  estimatedDuration: number;
  /** Interest categories this tour covers */
  categories: string[];
}

/**
 * Default empty interest profile
 */
export function createEmptyProfile(): InterestProfile {
  return {
    categories: {},
    periods: {},
    movements: {},
    themes: {},
    timeSpent: {},
    questionsAsked: {},
    stopsVisited: 0,
    lastUpdated: Date.now(),
  };
}

/**
 * Update interest profile based on stop interaction
 */
export function updateProfile(
  profile: InterestProfile,
  stop: VisitPlanStop,
  interaction: {
    timeSpent: number;
    askedQuestion: boolean;
    skipped: boolean;
    favorited: boolean;
  }
): InterestProfile {
  const classification = classifyExhibit(
    stop.title,
    stop.contextSpoken || stop.shortSpokenText || "",
    stop.sectionHint
  );
  
  const updated = { ...profile };
  updated.stopsVisited += 1;
  updated.lastUpdated = Date.now();
  
  // Calculate interest delta based on interaction
  let delta = 0;
  if (interaction.skipped) {
    delta = -0.1;
  } else {
    // Time-based interest: 0.05 per 30 seconds, max 0.3
    delta += Math.min(interaction.timeSpent / 30 * 0.05, 0.3);
    if (interaction.askedQuestion) delta += 0.2;
    if (interaction.favorited) delta += 0.3;
  }
  
  // Apply delta to all matched categories
  for (const category of classification.categories) {
    updated.categories[category] = Math.max(0, Math.min(1,
      (updated.categories[category] || 0.5) + delta
    ));
    updated.timeSpent[category] = (updated.timeSpent[category] || 0) + interaction.timeSpent;
  }
  
  for (const period of classification.periods) {
    updated.periods[period] = Math.max(0, Math.min(1,
      (updated.periods[period] || 0.5) + delta
    ));
  }
  
  for (const movement of classification.movements) {
    updated.movements[movement] = Math.max(0, Math.min(1,
      (updated.movements[movement] || 0.5) + delta
    ));
  }
  
  for (const theme of classification.themes) {
    updated.themes[theme] = Math.max(0, Math.min(1,
      (updated.themes[theme] || 0.5) + delta
    ));
  }
  
  if (interaction.askedQuestion) {
    for (const category of classification.categories) {
      updated.questionsAsked[category] = (updated.questionsAsked[category] || 0) + 1;
    }
  }
  
  return updated;
}

/**
 * Get top interests from profile
 */
export function getTopInterests(
  profile: InterestProfile,
  limit: number = 3
): { type: string; key: string; score: number }[] {
  const allInterests: { type: string; key: string; score: number }[] = [];
  
  for (const [key, score] of Object.entries(profile.categories)) {
    allInterests.push({ type: "category", key, score });
  }
  for (const [key, score] of Object.entries(profile.periods)) {
    allInterests.push({ type: "period", key, score });
  }
  for (const [key, score] of Object.entries(profile.movements)) {
    allInterests.push({ type: "movement", key, score });
  }
  
  return allInterests
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/**
 * Calculate match score between profile and stop
 */
export function calculateMatchScore(
  profile: InterestProfile,
  stop: VisitPlanStop
): { score: number; matchedCategories: string[] } {
  const classification = classifyExhibit(
    stop.title,
    stop.contextSpoken || stop.shortSpokenText || "",
    stop.sectionHint
  );
  
  let score = 0;
  let matches = 0;
  const matchedCategories: string[] = [];
  
  // Match categories (highest weight)
  for (const category of classification.categories) {
    if (profile.categories[category]) {
      score += profile.categories[category] * 0.4;
      matches++;
      matchedCategories.push(category);
    }
  }
  
  // Match periods
  for (const period of classification.periods) {
    if (profile.periods[period]) {
      score += profile.periods[period] * 0.25;
      matches++;
      matchedCategories.push(period);
    }
  }
  
  // Match movements
  for (const movement of classification.movements) {
    if (profile.movements[movement]) {
      score += profile.movements[movement] * 0.2;
      matches++;
      matchedCategories.push(movement);
    }
  }
  
  // Match themes
  for (const theme of classification.themes) {
    if (profile.themes[theme]) {
      score += profile.themes[theme] * 0.15;
      matches++;
    }
  }
  
  // Normalize score
  const normalizedScore = matches > 0 ? score / matches : 0;
  
  return { score: normalizedScore, matchedCategories };
}

/**
 * Generate recommendations based on profile and available stops
 */
export function generateRecommendations(
  profile: InterestProfile,
  allStops: VisitPlanStop[],
  visitedStopIds: Set<string>,
  currentStopId?: string,
  language: Language = "en",
  limit: number = 5
): Recommendation[] {
  const recommendations: Recommendation[] = [];
  const topInterests = getTopInterests(profile, 3);
  
  // Score and filter unvisited stops
  const scoredStops = allStops
    .filter(stop => !visitedStopIds.has(stop.id) && stop.id !== currentStopId)
    .map(stop => {
      const { score, matchedCategories } = calculateMatchScore(profile, stop);
      return { stop, score, matchedCategories };
    })
    .sort((a, b) => b.score - a.score);
  
  // Generate reasons for top matches
  for (const { stop, score, matchedCategories } of scoredStops.slice(0, limit)) {
    if (score < 0.1) continue; // Skip low-relevance matches
    
    const reason = generateReason(matchedCategories, topInterests, language);
    
    recommendations.push({
      stop,
      reason,
      score,
      matchedCategories,
      type: score > 0.6 ? "similar" : score > 0.3 ? "explore" : "nearby",
    });
  }
  
  // If we don't have enough recommendations, add some exploratory ones
  if (recommendations.length < 3) {
    const unexploredCategories = findUnexploredCategories(profile);
    for (const stop of scoredStops.slice(limit)) {
      if (recommendations.length >= limit) break;
      
      const classification = classifyExhibit(
        stop.stop.title,
        stop.stop.contextSpoken || stop.stop.shortSpokenText || "",
        stop.stop.sectionHint
      );
      
      const hasUnexplored = classification.categories.some(c => 
        unexploredCategories.includes(c)
      );
      
      if (hasUnexplored) {
        const reason = language === "he"
          ? "זה יכול להרחיב את חוויית המוזיאון שלך"
          : language === "es"
          ? "Esto podría ampliar tu experiencia en el museo"
          : "This could broaden your museum experience";
        
        recommendations.push({
          stop: stop.stop,
          reason,
          score: 0.2,
          matchedCategories: classification.categories,
          type: "explore",
        });
      }
    }
  }
  
  return recommendations;
}

/**
 * Generate a human-readable reason for recommendation
 */
function generateReason(
  matchedCategories: string[],
  topInterests: { type: string; key: string; score: number }[],
  language: Language
): string {
  const topMatch = matchedCategories[0];
  const interest = topInterests.find(i => i.key === topMatch);
  
  if (!interest) {
    return language === "he"
      ? "מבוסס על ההעדפות שלך"
      : language === "es"
      ? "Basado en tus preferencias"
      : "Based on your preferences";
  }
  
  const label = getLabel(interest.key, interest.type, language);
  
  if (language === "he") {
    const templates = [
      `כי נראה שאתה אוהב ${label}`,
      `מבוסס על העניין שלך ב${label}`,
      `זה מתאים לאהבתך ל${label}`,
    ];
    return templates[Math.floor(Math.random() * templates.length)];
  }
  
  if (language === "es") {
    const templates = [
      `Porque parece que te gusta ${label}`,
      `Basado en tu interés en ${label}`,
      `Esto coincide con tu amor por ${label}`,
    ];
    return templates[Math.floor(Math.random() * templates.length)];
  }
  
  const templates = [
    `Since you seem to enjoy ${label}`,
    `Based on your interest in ${label}`,
    `This matches your love for ${label}`,
  ];
  return templates[Math.floor(Math.random() * templates.length)];
}

/**
 * Get localized label for a category/period/movement
 */
function getLabel(key: string, type: string, language: Language): string {
  if (type === "category" && CATEGORY_LABELS[key as ExhibitCategory]) {
    return getLocalizedTemplate(CATEGORY_LABELS[key as ExhibitCategory], language);
  }
  if (type === "period" && PERIOD_LABELS[key as HistoricalPeriod]) {
    return getLocalizedTemplate(PERIOD_LABELS[key as HistoricalPeriod], language);
  }
  if (type === "movement" && MOVEMENT_LABELS[key as ArtMovement]) {
    return getLocalizedTemplate(MOVEMENT_LABELS[key as ArtMovement], language);
  }
  // Fallback to key with proper formatting
  return key.replace(/-/g, " ").replace(/\b\w/g, l => l.toUpperCase());
}

/**
 * Find categories the user hasn't explored much
 */
function findUnexploredCategories(profile: InterestProfile): string[] {
  const allCategories: ExhibitCategory[] = [
    "painting", "sculpture", "photography", "textiles",
    "decorative-arts", "ceramics", "jewelry", "manuscripts",
  ];
  
  return allCategories.filter(cat => 
    !profile.categories[cat] || profile.categories[cat] < 0.3
  );
}

/**
 * Generate a curated mini-tour based on interests
 */
export function generateMiniTour(
  profile: InterestProfile,
  allStops: VisitPlanStop[],
  visitedStopIds: Set<string>,
  language: Language = "en",
  maxStops: number = 5
): MiniTour | null {
  const topInterests = getTopInterests(profile, 2);
  if (topInterests.length === 0) return null;
  
  const primaryInterest = topInterests[0];
  const label = getLabel(primaryInterest.key, primaryInterest.type, language);
  
  // Find matching stops
  const matchingStops = allStops
    .filter(stop => !visitedStopIds.has(stop.id))
    .map(stop => {
      const { score, matchedCategories } = calculateMatchScore(profile, stop);
      return { stop, score, matchedCategories };
    })
    .filter(({ matchedCategories }) => 
      matchedCategories.includes(primaryInterest.key)
    )
    .sort((a, b) => b.score - a.score)
    .slice(0, maxStops)
    .map(({ stop }) => stop);
  
  if (matchingStops.length < 2) return null;
  
  // Calculate estimated duration (3-5 min per stop)
  const estimatedDuration = matchingStops.length * 4;
  
  // Generate tour title and description
  const { title, description } = generateMiniTourText(
    label,
    matchingStops.length,
    language
  );
  
  const reason = language === "he"
    ? `בהתבסס על העניין החזק שלך ב${label}, יצרנו סיור ממוקד במיוחד בשבילך.`
    : language === "es"
    ? `Basado en tu fuerte interés en ${label}, hemos creado un recorrido especialmente enfocado para ti.`
    : `Based on your strong interest in ${label}, we've created a specially focused tour for you.`;
  
  return {
    title,
    description,
    stops: matchingStops,
    reason,
    estimatedDuration,
    categories: [primaryInterest.key],
  };
}

/**
 * Generate mini-tour title and description
 */
function generateMiniTourText(
  interestLabel: string,
  stopCount: number,
  language: Language
): { title: string; description: string } {
  if (language === "he") {
    return {
      title: `מסע ${interestLabel}`,
      description: `סיור קצר של ${stopCount} יצירות נבחרות המתמקד ב${interestLabel} - מותאם אישית להעדפות שלך.`,
    };
  }
  
  if (language === "es") {
    return {
      title: `Viaje de ${interestLabel}`,
      description: `Un breve recorrido de ${stopCount} obras seleccionadas centradas en ${interestLabel} - personalizado según tus preferencias.`,
    };
  }
  
  return {
    title: `${interestLabel} Journey`,
    description: `A curated tour of ${stopCount} selected works focusing on ${interestLabel} - tailored to your preferences.`,
  };
}

/**
 * Generate contextual recommendation message
 */
export function generateRecommendationMessage(
  recommendation: Recommendation,
  language: Language = "en"
): string {
  const { stop, reason, type } = recommendation;
  
  if (language === "he") {
    switch (type) {
      case "similar":
        return `${reason}, אולי תאהב גם את "${stop.title}".`;
      case "explore":
        return `מעוניין לחקור משהו חדש? "${stop.title}" נמצא בקרבת מקום.`;
      case "nearby":
        return `בזמן שאתה כאן, "${stop.title}" נמצא ממש קרוב.`;
      case "curated":
        return `המלצה מיוחדת: "${stop.title}" מתאים מאוד לטעם שלך.`;
      default:
        return `אתה עשוי ליהנות מ"${stop.title}".`;
    }
  }
  
  if (language === "es") {
    switch (type) {
      case "similar":
        return `${reason}, también podrías disfrutar de "${stop.title}".`;
      case "explore":
        return `¿Interesado en explorar algo nuevo? "${stop.title}" está cerca.`;
      case "nearby":
        return `Mientras estás aquí, "${stop.title}" está muy cerca.`;
      case "curated":
        return `Recomendación especial: "${stop.title}" se adapta muy bien a tus gustos.`;
      default:
        return `Podrías disfrutar de "${stop.title}".`;
    }
  }
  
  switch (type) {
    case "similar":
      return `${reason}, you might also enjoy "${stop.title}".`;
    case "explore":
      return `Interested in exploring something new? "${stop.title}" is nearby.`;
    case "nearby":
      return `While you're here, "${stop.title}" is just steps away.`;
    case "curated":
      return `Special recommendation: "${stop.title}" suits your taste very well.`;
    default:
      return `You might enjoy "${stop.title}".`;
  }
}

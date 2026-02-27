import type { Language } from "./i18n/languages";
/**
 * Visitor memory and preference management
 * Tracks user behavior and learns preferences across visits
 */

import type { VisitPlanStop } from "@/types/tour";

export interface VisitorPreferences {
  topics: string[];
  interests: Record<string, number>; // topic -> interest score (0.0-1.0)
  preferredDuration?: number;
  preferredPacing?: "slow" | "normal" | "fast";
  skippedTopics: string[];
}

export interface BehaviorEvent {
  type: "linger" | "question" | "skip" | "favorite";
  stopId?: string;
  topic?: string;
  durationSeconds?: number;
  questionText?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Extract topics/keywords from a stop title or description
 */
export function extractTopics(stop: VisitPlanStop): string[] {
  const topics: string[] = [];
  const text = `${stop.title} ${stop.sectionHint} ${stop.shortSpokenText}`.toLowerCase();
  
  // Common museum topic keywords
  const topicKeywords: Record<string, string[]> = {
    "ancient history": ["ancient", "egypt", "greece", "rome", "classical", "antiquity"],
    "medieval": ["medieval", "middle ages", "gothic", "renaissance"],
    "impressionism": ["impressionist", "monet", "renoir", "degas", "impressionism"],
    "modern art": ["modern", "contemporary", "abstract", "cubism", "picasso"],
    "sculpture": ["sculpture", "statue", "bronze", "marble"],
    "painting": ["painting", "canvas", "oil", "watercolor"],
    "photography": ["photograph", "photo", "camera", "daguerreotype"],
    "asian art": ["asian", "china", "japan", "korea", "buddhist"],
    "african art": ["african", "tribal", "mask", "ceremony"],
    "american art": ["american", "colonial", "federal", "folk art"],
  };
  
  for (const [topic, keywords] of Object.entries(topicKeywords)) {
    if (keywords.some((keyword) => text.includes(keyword))) {
      topics.push(topic);
    }
  }
  
  return topics;
}

/**
 * Calculate interest score based on behavior
 * - Linger: +0.1 per 30 seconds
 * - Question: +0.2
 * - Favorite: +0.3
 * - Skip: -0.1
 */
export function calculateInterestDelta(behavior: BehaviorEvent): number {
  switch (behavior.type) {
    case "linger":
      return behavior.durationSeconds ? Math.min(0.1 * (behavior.durationSeconds / 30), 0.3) : 0;
    case "question":
      return 0.2;
    case "favorite":
      return 0.3;
    case "skip":
      return -0.1;
    default:
      return 0;
  }
}

/**
 * Generate personalized greeting based on preferences
 */
export function generatePersonalizedGreeting(
  preferences: VisitorPreferences | null,
  museumName: string,
  language: Language = "en"
): string {
  if (!preferences || preferences.topics.length === 0) {
    if (language === "he") {
      return `ברוכים השבים ל${museumName}. מוכנים לחקור?`;
    }
    return language === "es"
      ? `Bienvenido de nuevo a ${museumName}. ¿Listo para explorar?`
      : `Welcome back to ${museumName}. Ready to explore?`;
  }
  
  // Get top interest
  const topTopic = preferences.topics
    .sort((a, b) => (preferences.interests[b] || 0) - (preferences.interests[a] || 0))[0];
  
  if (!topTopic) {
    if (language === "he") {
      return `ברוכים השבים ל${museumName}.`;
    }
    return language === "es"
      ? `Bienvenido de nuevo a ${museumName}.`
      : `Welcome back to ${museumName}.`;
  }
  
  const interestScore = preferences.interests[topTopic] || 0;
  
  if (interestScore > 0.5) {
    if (language === "he") {
      return `ברוכים השבים. בפעם הקודמת נהנית מ${topTopic}—בואו נתחיל משם שוב.`;
    }
    return language === "es"
      ? `Bienvenido de nuevo. La última vez disfrutaste de ${topTopic}—empecemos por ahí de nuevo.`
      : `Welcome back. Last time you enjoyed ${topTopic}—let's start there again.`;
  }
  
  if (language === "he") {
    return `ברוכים השבים ל${museumName}. אני רואה שאתה מתעניין ב${topTopic}.`;
  }
  return language === "es"
    ? `Bienvenido de nuevo a ${museumName}. Veo que te interesa ${topTopic}.`
    : `Welcome back to ${museumName}. I see you're interested in ${topTopic}.`;
}

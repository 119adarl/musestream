/**
 * Proactive Helper System
 * Suggests practical things like bathroom breaks, rest spots, café timing
 * Based on time and movement data to feel experienced and caring
 */

import type { Language } from "./i18n/languages";
import { langRecord } from "./i18n/languages";

export type SuggestionType = "bathroom" | "rest" | "cafe" | "quieter" | "gift_shop";

export interface ProactiveSuggestion {
  type: SuggestionType;
  text: string;
  /** Priority (0.0 - 1.0), higher = more urgent */
  priority: number;
  /** When this suggestion should be shown (in seconds from tour start) */
  suggestedAt: number;
}

export interface TourContext {
  /** Total time spent in tour (seconds) */
  tourDuration: number;
  /** Number of stops visited */
  stopsVisited: number;
  /** Average time per stop (seconds) */
  averageStopTime: number;
  /** Time since last break (seconds) */
  timeSinceLastBreak: number;
  /** Current stop index */
  currentStopIndex: number;
  /** Total stops in tour */
  totalStops: number;
  /** Whether user seems tired (from emotional awareness) */
  seemsTired?: boolean;
  /** Whether user seems rushed (from emotional awareness) */
  seemsRushed?: boolean;
}

/**
 * Generate proactive suggestions based on tour context
 */
export function generateProactiveSuggestions(
  context: TourContext,
  language: Language = "en"
): ProactiveSuggestion[] {
  const suggestions: ProactiveSuggestion[] = [];
  const { tourDuration, stopsVisited, averageStopTime, timeSinceLastBreak, currentStopIndex, totalStops, seemsTired, seemsRushed } = context;

  // Helper for trilingual text
  const getText = (en: string, es: string, he: string): string => {
    if (language === "he") return he;
    if (language === "es") return es;
    return en;
  };

  // 1. BATHROOM BREAKS
  // Suggest after 45 minutes or if tour is >60 minutes and at a good stopping point
  if (tourDuration > 45 * 60 && timeSinceLastBreak > 30 * 60) {
    // Only suggest at natural stopping points (not in middle of a section)
    if (currentStopIndex > 0 && currentStopIndex % 3 === 0) {
      suggestions.push({
        type: "bathroom",
        text: getText(
          "By the way, if you need a break, the restrooms are near the main entrance. We can pause here whenever you'd like.",
          "Por cierto, si necesitas un descanso, los baños están cerca de la entrada principal. Podemos pausar aquí cuando quieras.",
          "אגב, אם אתה צריך הפסקה, השירותים ליד הכניסה הראשית. נוכל לעצור כשתרצה."
        ),
        priority: tourDuration > 60 * 60 ? 0.8 : 0.5,
        suggestedAt: tourDuration,
      });
    }
  }

  // 2. REST SPOTS
  // Suggest if user seems tired or has been touring for >90 minutes
  if ((seemsTired || tourDuration > 90 * 60) && timeSinceLastBreak > 45 * 60) {
    suggestions.push({
      type: "rest",
      text: getText(
        "There are benches right here if you'd like to sit for a moment. No rush—take your time.",
        "Hay bancos justo aquí si quieres sentarte un momento. No hay prisa—tómate tu tiempo.",
        "יש ספסלים ממש כאן אם תרצה לשבת רגע. אין לחץ—קח את הזמן שלך."
      ),
      priority: seemsTired ? 0.9 : 0.6,
      suggestedAt: tourDuration,
    });
  }

  // 3. CAFÉ SUGGESTIONS
  // Suggest around 60-75% through tour, or if tour is >2 hours
  const tourProgress = totalStops > 0 ? currentStopIndex / totalStops : 0;
  if ((tourProgress >= 0.6 && tourProgress <= 0.75) || tourDuration > 120 * 60) {
    if (timeSinceLastBreak > 60 * 60) {
      suggestions.push({
        type: "cafe",
        text: getText(
          "If you'd like a coffee or a quick break, the café is on the second floor. We can continue after.",
          "Si te apetece un café o un pequeño descanso, el café está en el segundo piso. Podemos continuar después.",
          "אם בא לך קפה או הפסקה קצרה, בית הקפה בקומה השנייה. נוכל להמשיך אחרי."
        ),
        priority: tourDuration > 120 * 60 ? 0.7 : 0.5,
        suggestedAt: tourDuration,
      });
    }
  }

  // 4. QUIETER SECTIONS
  // Suggest if user seems rushed or if we're in a busy area (heuristic: many stops in short time)
  if (seemsRushed || (averageStopTime < 30 && stopsVisited > 5)) {
    // Only suggest if we're not already near the end
    if (tourProgress < 0.8) {
      suggestions.push({
        type: "quieter",
        text: getText(
          "The second-floor gallery is usually quieter if you're looking for a more peaceful space.",
          "La galería del segundo piso suele estar más tranquila si buscas un espacio más silencioso.",
          "הגלריה בקומה השנייה בדרך כלל שקטה יותר אם אתה מחפש מקום רגוע יותר."
        ),
        priority: seemsRushed ? 0.6 : 0.4,
        suggestedAt: tourDuration,
      });
    }
  }

  // 5. GIFT SHOP
  // Suggest near the end of tour (last 20% of stops)
  if (tourProgress >= 0.8 && tourProgress < 0.95) {
    suggestions.push({
      type: "gift_shop",
      text: getText(
        "The gift shop is near the exit. If you'd like, we can stop by there at the end of the tour.",
        "La tienda de regalos está cerca de la salida. Si quieres, podemos pasar por ahí al final del recorrido.",
        "חנות המזכרות ליד היציאה. אם תרצה, נוכל לעבור שם בסוף הסיור."
      ),
      priority: 0.4,
      suggestedAt: tourDuration,
    });
  }

  return suggestions;
}

/**
 * Check if a suggestion should be shown now
 * Returns the highest priority suggestion that's ready
 */
export function getNextSuggestion(
  context: TourContext,
  lastSuggestionTime: number,
  language: Language = "en"
): ProactiveSuggestion | null {
  // Don't suggest too frequently (min 5 minutes between suggestions)
  const timeSinceLastSuggestion = (Date.now() / 1000) - lastSuggestionTime;
  if (timeSinceLastSuggestion < 5 * 60) {
    return null;
  }

  const suggestions = generateProactiveSuggestions(context, language);
  
  if (suggestions.length === 0) {
    return null;
  }

  // Sort by priority (highest first)
  suggestions.sort((a, b) => b.priority - a.priority);

  // Return highest priority suggestion
  return suggestions[0];
}

/**
 * Format suggestion for natural speech
 */
export function formatSuggestion(suggestion: ProactiveSuggestion, language: Language = "en"): string {
  // Add natural transitions based on type
  const transitions: Record<SuggestionType, Record<Language, string[]>> = {
    bathroom: langRecord({
      en: ["Just so you know...", "By the way...", "Quick note..."],
      es: ["Solo para que sepas...", "Por cierto...", "Nota rápida..."],
      he: ["רק שתדע...", "אגב...", "הערה קצרה..."],
    }),
    rest: langRecord({
      en: ["If you need a moment...", "Feel free to...", "Just a heads up..."],
      es: ["Si necesitas un momento...", "Siéntete libre de...", "Solo para avisarte..."],
      he: ["אם אתה צריך רגע...", "הרגש חופשי...", "רק שתדע..."],
    }),
    cafe: langRecord({
      en: ["If you'd like a break...", "Just letting you know...", "In case you're interested..."],
      es: ["Si quieres un descanso...", "Solo para informarte...", "Por si te interesa..."],
      he: ["אם בא לך הפסקה...", "רק לידיעתך...", "למקרה שמעניין אותך..."],
    }),
    quieter: langRecord({
      en: ["If it's getting busy...", "Just a tip...", "In case you want some quiet..."],
      es: ["Si se está poniendo ocupado...", "Solo un consejo...", "Por si quieres algo de tranquilidad..."],
      he: ["אם נהיה עמוס...", "טיפ קטן...", "למקרה שאתה רוצה קצת שקט..."],
    }),
    gift_shop: langRecord({
      en: ["Before we finish...", "Just so you know...", "In case you're interested..."],
      es: ["Antes de terminar...", "Solo para que sepas...", "Por si te interesa..."],
      he: ["לפני שנסיים...", "רק שתדע...", "למקרה שמעניין אותך..."],
    }),
  };

  const transitionOptions = transitions[suggestion.type][language] || transitions[suggestion.type]["en"];
  const transition = transitionOptions[Math.floor(Math.random() * transitionOptions.length)];

  return `${transition} ${suggestion.text}`;
}

/**
 * Check if we're at a good stopping point for a suggestion
 * (Not in the middle of explaining something important)
 */
export function isGoodStoppingPoint(
  currentStopIndex: number,
  totalStops: number,
  timeSinceLastStop: number
): boolean {
  // Good stopping points:
  // - After completing a stop (not mid-explanation)
  // - At natural breaks (every 3-4 stops)
  // - Not at the very beginning (first 2 stops)
  // - Not at the very end (last stop)

  if (currentStopIndex < 2 || currentStopIndex >= totalStops - 1) {
    return false;
  }

  // Good if we've been at current stop for at least 30 seconds
  if (timeSinceLastStop < 30) {
    return false;
  }

  // Good if we're at a natural break point
  return currentStopIndex % 3 === 0 || currentStopIndex % 4 === 0;
}

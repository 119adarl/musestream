/**
 * Visit Summary System
 * Generates personalized summaries of museum visits for post-tour engagement
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";
import type { VisitPlan, VisitPlanStop } from "@/types/tour";

/**
 * A summarized stop for the recap card
 */
export interface SummarizedStop {
  id: string;
  title: string;
  artist?: string;
  section: string;
  /** Time spent at this stop in seconds */
  timeSpent: number;
  /** Whether user asked questions about this stop */
  hadQuestions: boolean;
  /** Whether user marked as favorite */
  isFavorite: boolean;
  /** Fun fact about this stop */
  funFact?: string;
  /** User's interest score (0-1) */
  interestScore: number;
}

/**
 * Complete visit summary data
 */
export interface VisitSummaryData {
  /** Unique visit ID */
  visitId: string;
  /** Museum info */
  museum: {
    id: string;
    name: string;
    city?: string;
  };
  /** Visit date */
  date: Date;
  /** Total duration in minutes */
  totalDurationMin: number;
  /** Number of stops visited */
  stopsVisited: number;
  /** Total stops in tour */
  totalStops: number;
  /** Key highlights (top 3-5 stops by interest) */
  highlights: SummarizedStop[];
  /** All stops with summary data */
  allStops: SummarizedStop[];
  /** Fun facts collected */
  funFacts: string[];
  /** User's top interests discovered */
  topInterests: string[];
  /** Questions asked count */
  questionsAsked: number;
  /** Tour vibe used */
  tourVibe: string;
  /** Audience type */
  audienceType?: string;
  /** Social mode */
  socialMode?: string;
  /** Completion percentage */
  completionPercent: number;
  /** Shareable quote/tagline */
  shareableQuote: string;
}

/**
 * Stored favorite stop
 */
export interface FavoriteStop {
  stopId: string;
  title: string;
  artist?: string;
  museumId: string;
  museumName: string;
  section: string;
  savedAt: Date;
  notes?: string;
  funFact?: string;
}

/**
 * Storage keys
 */
const FAVORITES_KEY = "museum-guide-favorites";
const VISIT_HISTORY_KEY = "museum-guide-visit-history";

/**
 * Fun facts by category (for generating visit summaries)
 */
const FUN_FACTS: FullLanguageRecord<Record<string, string[]>> = langRecord<Record<string, string[]>>({
  en: {
    painting: [
      "The colors in this painting have likely changed over centuries due to pigment oxidation.",
      "Artists often painted over mistakes - X-rays reveal hidden layers beneath many masterpieces.",
      "Many old masters ground their own pigments, making each color unique.",
    ],
    sculpture: [
      "Ancient Greek sculptures were originally painted in bright colors, not white marble.",
      "Michelangelo could visualize the sculpture 'trapped' inside the marble block.",
      "Bronze sculptures are hollow - solid bronze would be too heavy and expensive.",
    ],
    impressionism: [
      "Impressionists were initially rejected by the art establishment and mocked by critics.",
      "They painted outdoors (en plein air) to capture natural light - revolutionary at the time.",
      "The name 'Impressionism' came from a critic's insult about Monet's 'Impression, Sunrise'.",
    ],
    ancient: [
      "Many museum artifacts were once everyday objects - dishes, tools, toys.",
      "Ancient Egyptians believed art would come alive in the afterlife.",
      "Roman copies preserved many Greek originals that have since been lost.",
    ],
    modern: [
      "Modern art challenged what 'counts' as art - some pieces were initially thrown away by mistake.",
      "Many modern artists deliberately rejected traditional techniques.",
      "Abstract art often has precise rules and theories behind its apparent chaos.",
    ],
    general: [
      "Museums control temperature and humidity precisely to preserve artworks.",
      "Many masterpieces have survived wars, theft attempts, and natural disasters.",
      "The frames around paintings are often historically significant artworks themselves.",
    ],
  },
  es: {
    painting: [
      "Los colores en esta pintura probablemente han cambiado a lo largo de los siglos debido a la oxidación.",
      "Los artistas a menudo pintaban sobre errores - los rayos X revelan capas ocultas.",
      "Muchos maestros antiguos molían sus propios pigmentos, haciendo cada color único.",
    ],
    sculpture: [
      "Las esculturas griegas antiguas estaban originalmente pintadas en colores brillantes.",
      "Miguel Ángel podía visualizar la escultura 'atrapada' dentro del bloque de mármol.",
      "Las esculturas de bronce son huecas - el bronce sólido sería demasiado pesado.",
    ],
    general: [
      "Los museos controlan la temperatura y humedad con precisión para preservar las obras.",
      "Muchas obras maestras han sobrevivido guerras, robos e desastres naturales.",
      "Los marcos de las pinturas son a menudo obras de arte históricamente significativas.",
    ],
  },
  he: {
    painting: [
      "הצבעים בציור הזה כנראה השתנו במהלך המאות בגלל חמצון הפיגמנטים.",
      "אמנים לעתים קרובות ציירו מעל טעויות - צילומי רנטגן חושפים שכבות נסתרות.",
      "אמנים רבים טחנו את הפיגמנטים שלהם בעצמם, מה שהפך כל צבע לייחודי.",
    ],
    sculpture: [
      "פסלים יווניים עתיקים היו מקורית צבועים בצבעים בהירים, לא שיש לבן.",
      "מיכאלאנג'לו יכול היה לדמיין את הפסל 'כלוא' בתוך גוש השיש.",
      "פסלי ברונזה הם חלולים - ברונזה מוצקה תהיה כבדה ויקרה מדי.",
    ],
    general: [
      "מוזיאונים שולטים בטמפרטורה ולחות בדייקנות כדי לשמר יצירות אמנות.",
      "יצירות מופת רבות שרדו מלחמות, ניסיונות גניבה ואסונות טבע.",
      "המסגרות סביב ציורים הן לעתים קרובות יצירות אמנות משמעותיות בפני עצמן.",
    ],
  },
});

/**
 * Shareable quotes by language
 */
const SHAREABLE_QUOTES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Just explored {count} incredible pieces at {museum} ✨",
    "An unforgettable journey through art at {museum} 🎨",
    "Discovered hidden stories behind {count} masterpieces at {museum}",
    "My personalized tour at {museum} - {duration} minutes of wonder",
    "Art speaks to the soul. Today it spoke at {museum} 🖼️",
  ],
  es: [
    "Acabo de explorar {count} piezas increíbles en {museum} ✨",
    "Un viaje inolvidable a través del arte en {museum} 🎨",
    "Descubrí historias ocultas detrás de {count} obras maestras en {museum}",
    "Mi tour personalizado en {museum} - {duration} minutos de maravilla",
  ],
  he: [
    "הרגע חקרתי {count} יצירות מדהימות ב{museum} ✨",
    "מסע בלתי נשכח דרך האמנות ב{museum} 🎨",
    "גיליתי סיפורים נסתרים מאחורי {count} יצירות מופת ב{museum}",
    "הסיור המותאם אישית שלי ב{museum} - {duration} דקות של פליאה",
  ],
});

/**
 * Get a random fun fact for a category
 */
export function getRandomFunFact(category: string, language: Language): string {
  const facts = FUN_FACTS[language]?.[category] || FUN_FACTS[language]?.general || FUN_FACTS.en.general;
  return facts[Math.floor(Math.random() * facts.length)];
}

/**
 * Generate a shareable quote
 */
export function generateShareableQuote(
  museumName: string,
  stopCount: number,
  durationMin: number,
  language: Language
): string {
  const quotes = SHAREABLE_QUOTES[language] || SHAREABLE_QUOTES.en;
  const template = quotes[Math.floor(Math.random() * quotes.length)];
  
  return template
    .replace("{museum}", museumName)
    .replace("{count}", stopCount.toString())
    .replace("{duration}", durationMin.toString());
}

/**
 * Detect category from stop data
 */
function detectCategory(stop: VisitPlanStop): string {
  const text = `${stop.title} ${stop.sectionHint}`.toLowerCase();
  
  if (text.includes("paint") || text.includes("canvas") || text.includes("oil")) return "painting";
  if (text.includes("sculpt") || text.includes("marble") || text.includes("bronze")) return "sculpture";
  if (text.includes("impress") || text.includes("monet") || text.includes("renoir")) return "impressionism";
  if (text.includes("ancient") || text.includes("egypt") || text.includes("roman") || text.includes("greek")) return "ancient";
  if (text.includes("modern") || text.includes("contemporary") || text.includes("abstract")) return "modern";
  
  return "general";
}

/**
 * Generate visit summary from tour data
 */
export function generateVisitSummary(
  visitPlan: VisitPlan,
  stopsVisited: number,
  timeSpentPerStop: Record<string, number>,
  questionsPerStop: Record<string, number>,
  favorites: Set<string>,
  topInterests: string[],
  totalDurationMin: number,
  language: Language = "en"
): VisitSummaryData {
  // Summarize each stop
  const allStops: SummarizedStop[] = visitPlan.stops.slice(0, stopsVisited).map((stop) => {
    const timeSpent = timeSpentPerStop[stop.id] || 0;
    const hadQuestions = (questionsPerStop[stop.id] || 0) > 0;
    const isFavorite = favorites.has(stop.id);
    const category = detectCategory(stop);
    
    // Calculate interest score based on time and interaction
    const avgTimePerStop = totalDurationMin * 60 / stopsVisited;
    const timeScore = Math.min(timeSpent / avgTimePerStop, 1.5) / 1.5;
    const interactionScore = hadQuestions ? 0.3 : 0;
    const favoriteScore = isFavorite ? 0.2 : 0;
    const interestScore = Math.min(timeScore * 0.5 + interactionScore + favoriteScore, 1);
    
    return {
      id: stop.id,
      title: stop.title,
      artist: undefined, // Would come from artwork data
      section: stop.sectionHint.split("•")[0].trim(),
      timeSpent,
      hadQuestions,
      isFavorite,
      funFact: getRandomFunFact(category, language),
      interestScore,
    };
  });
  
  // Get top highlights (sorted by interest score)
  const highlights = [...allStops]
    .sort((a, b) => b.interestScore - a.interestScore)
    .slice(0, 5);
  
  // Collect fun facts from highlights
  const funFacts = highlights
    .filter((h) => h.funFact)
    .map((h) => h.funFact!)
    .slice(0, 3);
  
  // Generate shareable quote
  const shareableQuote = generateShareableQuote(
    visitPlan.museumName,
    stopsVisited,
    totalDurationMin,
    language
  );
  
  // Calculate completion
  const completionPercent = Math.round((stopsVisited / visitPlan.stops.length) * 100);
  
  return {
    visitId: visitPlan.id,
    museum: {
      id: visitPlan.museumId,
      name: visitPlan.museumName,
    },
    date: new Date(),
    totalDurationMin,
    stopsVisited,
    totalStops: visitPlan.stops.length,
    highlights,
    allStops,
    funFacts,
    topInterests,
    questionsAsked: Object.values(questionsPerStop).reduce((a, b) => a + b, 0),
    tourVibe: "highlights", // Would come from preferences
    completionPercent,
    shareableQuote,
  };
}

// ============ FAVORITES SYSTEM ============

/**
 * Get all favorites from storage
 */
export function getFavorites(): FavoriteStop[] {
  if (typeof window === "undefined") return [];
  
  try {
    const stored = localStorage.getItem(FAVORITES_KEY);
    if (stored) {
      const favorites = JSON.parse(stored) as FavoriteStop[];
      return favorites.map((f) => ({
        ...f,
        savedAt: new Date(f.savedAt),
      }));
    }
  } catch {
    // Ignore errors
  }
  
  return [];
}

/**
 * Save favorites to storage
 */
function saveFavorites(favorites: FavoriteStop[]): void {
  if (typeof window === "undefined") return;
  
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  } catch {
    // Ignore errors
  }
}

/**
 * Add a stop to favorites
 */
export function addToFavorites(
  stop: VisitPlanStop,
  museumId: string,
  museumName: string,
  notes?: string
): FavoriteStop {
  const favorites = getFavorites();
  
  // Check if already exists
  const existing = favorites.find((f) => f.stopId === stop.id && f.museumId === museumId);
  if (existing) {
    return existing;
  }
  
  const category = detectCategory(stop);
  
  const newFavorite: FavoriteStop = {
    stopId: stop.id,
    title: stop.title,
    museumId,
    museumName,
    section: stop.sectionHint.split("•")[0].trim(),
    savedAt: new Date(),
    notes,
    funFact: getRandomFunFact(category, "en"),
  };
  
  favorites.unshift(newFavorite);
  saveFavorites(favorites);
  
  return newFavorite;
}

/**
 * Remove a stop from favorites
 */
export function removeFromFavorites(stopId: string, museumId: string): void {
  const favorites = getFavorites();
  const filtered = favorites.filter(
    (f) => !(f.stopId === stopId && f.museumId === museumId)
  );
  saveFavorites(filtered);
}

/**
 * Check if a stop is favorited
 */
export function isFavorited(stopId: string, museumId: string): boolean {
  const favorites = getFavorites();
  return favorites.some((f) => f.stopId === stopId && f.museumId === museumId);
}

/**
 * Toggle favorite status
 */
export function toggleFavorite(
  stop: VisitPlanStop,
  museumId: string,
  museumName: string
): boolean {
  if (isFavorited(stop.id, museumId)) {
    removeFromFavorites(stop.id, museumId);
    return false;
  } else {
    addToFavorites(stop, museumId, museumName);
    return true;
  }
}

// ============ VISIT HISTORY ============

/**
 * Save visit to history
 */
export function saveVisitToHistory(summary: VisitSummaryData): void {
  if (typeof window === "undefined") return;
  
  try {
    const stored = localStorage.getItem(VISIT_HISTORY_KEY);
    const history: VisitSummaryData[] = stored ? JSON.parse(stored) : [];
    
    // Add new visit at the beginning
    history.unshift(summary);
    
    // Keep only last 20 visits
    const trimmed = history.slice(0, 20);
    
    localStorage.setItem(VISIT_HISTORY_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore errors
  }
}

/**
 * Get visit history
 */
export function getVisitHistory(): VisitSummaryData[] {
  if (typeof window === "undefined") return [];
  
  try {
    const stored = localStorage.getItem(VISIT_HISTORY_KEY);
    if (stored) {
      const history = JSON.parse(stored) as VisitSummaryData[];
      return history.map((v) => ({
        ...v,
        date: new Date(v.date),
      }));
    }
  } catch {
    // Ignore errors
  }
  
  return [];
}

/**
 * Get visits for a specific museum
 */
export function getMuseumVisits(museumId: string): VisitSummaryData[] {
  return getVisitHistory().filter((v) => v.museum.id === museumId);
}

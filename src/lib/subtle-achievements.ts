/**
 * Subtle Achievements System
 * Quiet, tasteful recognition of meaningful tour moments
 * Never interrupts - only revealed at natural pauses or end
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";

/**
 * Achievement categories
 */
export type AchievementCategory =
  | "exploration"   // Going beyond highlights
  | "curiosity"     // Asking questions, lingering
  | "journey"       // Completing arcs/themes
  | "connection"    // Personal engagement
  | "discovery"     // Finding hidden gems
  | "contemplation" // Taking time to reflect
  | "growth";       // Learning progression

/**
 * Achievement rarity/significance
 */
export type AchievementRarity = "common" | "notable" | "rare" | "special";

/**
 * Achievement definition
 */
export interface Achievement {
  id: string;
  category: AchievementCategory;
  rarity: AchievementRarity;
  /** Internal name */
  name: string;
  /** Localized display title */
  title: FullLanguageRecord<string>;
  /** Localized description - warm, not gamey */
  description: FullLanguageRecord<string>;
  /** Icon or emoji */
  icon: string;
  /** Check if earned */
  check: (stats: TourStats) => boolean;
  /** Only show once per user ever */
  oneTime: boolean;
}

/**
 * Stats tracked during tour for achievement checking
 */
export interface TourStats {
  /** Total stops visited */
  stopsVisited: number;
  /** Total stops in tour */
  totalStops: number;
  /** Questions asked */
  questionsAsked: number;
  /** Favorites added */
  favoritesAdded: number;
  /** Stops where user lingered (>2x expected time) */
  stopsLingered: number;
  /** Stops skipped */
  stopsSkipped: number;
  /** Deep content requested */
  deepDivesRequested: number;
  /** Pauses taken */
  pausesTaken: number;
  /** Theme sections completed */
  themesCompleted: string[];
  /** Narrative arc completed */
  narrativeArcCompleted: boolean;
  /** Time spent in museum (minutes) */
  totalTimeMinutes: number;
  /** Different galleries visited */
  galleriesVisited: string[];
  /** Is first visit to this museum */
  isFirstVisit: boolean;
  /** Is user's first museum tour ever */
  isFirstEverTour: boolean;
  /** Hidden gems discovered (off main path) */
  hiddenGemsFound: number;
  /** Consecutive stops without skipping */
  longestStreak: number;
  /** Return visits to same piece */
  revisitedStops: number;
}

/**
 * Earned achievement with context
 */
export interface EarnedAchievement {
  achievement: Achievement;
  earnedAt: string;
  /** Context about when/why earned */
  context?: string;
}

/**
 * All defined achievements
 */
const ACHIEVEMENTS: Achievement[] = [
  // EXPLORATION
  {
    id: "full-journey",
    category: "exploration",
    rarity: "notable",
    name: "Full Journey",
    title: langRecord({
      en: "The Complete Journey",
      es: "El Viaje Completo",
      he: "המסע המלא",
    }),
    description: langRecord({
      en: "You followed the entire tour from start to finish.",
      es: "Seguiste todo el recorrido de principio a fin.",
      he: "עברת את כל הסיור מההתחלה ועד הסוף.",
    }),
    icon: "🌟",
    check: (stats) => stats.stopsVisited >= stats.totalStops,
    oneTime: false,
  },
  {
    id: "beyond-highlights",
    category: "exploration",
    rarity: "notable",
    name: "Beyond the Highlights",
    title: langRecord({
      en: "Beyond the Highlights",
      es: "Más Allá de lo Destacado",
      he: "מעבר לעיקרים",
    }),
    description: langRecord({
      en: "You explored pieces most visitors walk past.",
      es: "Exploraste piezas que la mayoría pasa de largo.",
      he: "חקרת יצירות שרוב המבקרים עוברים לידן.",
    }),
    icon: "🔍",
    check: (stats) => stats.hiddenGemsFound >= 2,
    oneTime: false,
  },
  {
    id: "gallery-hopper",
    category: "exploration",
    rarity: "common",
    name: "Gallery Hopper",
    title: langRecord({
      en: "World Traveler",
      es: "Viajero del Mundo",
      he: "מטייל בעולמות",
    }),
    description: langRecord({
      en: "You journeyed through multiple galleries today.",
      es: "Viajaste por múltiples galerías hoy.",
      he: "טיילת במספר גלריות היום.",
    }),
    icon: "🗺️",
    check: (stats) => stats.galleriesVisited.length >= 3,
    oneTime: false,
  },

  // CURIOSITY
  {
    id: "curious-mind",
    category: "curiosity",
    rarity: "notable",
    name: "Curious Mind",
    title: langRecord({
      en: "A Curious Mind",
      es: "Una Mente Curiosa",
      he: "נפש סקרנית",
    }),
    description: langRecord({
      en: "You asked questions. That's what the best visitors do.",
      es: "Hiciste preguntas. Eso hacen los mejores visitantes.",
      he: "שאלת שאלות. זה מה שהמבקרים הטובים עושים.",
    }),
    icon: "💭",
    check: (stats) => stats.questionsAsked >= 3,
    oneTime: false,
  },
  {
    id: "deep-diver",
    category: "curiosity",
    rarity: "rare",
    name: "Deep Diver",
    title: langRecord({
      en: "Going Deeper",
      es: "Profundizando",
      he: "צולל לעומק",
    }),
    description: langRecord({
      en: "You wanted to know more. Real engagement.",
      es: "Quisiste saber más. Compromiso real.",
      he: "רצית לדעת יותר. מעורבות אמיתית.",
    }),
    icon: "🌊",
    check: (stats) => stats.deepDivesRequested >= 3,
    oneTime: false,
  },

  // JOURNEY
  {
    id: "story-complete",
    category: "journey",
    rarity: "rare",
    name: "Story Complete",
    title: langRecord({
      en: "You Followed the Story",
      es: "Seguiste la Historia",
      he: "עקבת אחרי הסיפור",
    }),
    description: langRecord({
      en: "You experienced the full narrative arc. Beginning, middle, end.",
      es: "Experimentaste el arco narrativo completo. Inicio, medio, fin.",
      he: "חווית את כל הקשת הסיפורית. התחלה, אמצע, סוף.",
    }),
    icon: "📖",
    check: (stats) => stats.narrativeArcCompleted,
    oneTime: false,
  },
  {
    id: "theme-master",
    category: "journey",
    rarity: "notable",
    name: "Theme Master",
    title: langRecord({
      en: "Theme Explorer",
      es: "Explorador de Temas",
      he: "חוקר נושאים",
    }),
    description: langRecord({
      en: "You completed an entire thematic section.",
      es: "Completaste una sección temática completa.",
      he: "השלמת קטע נושאי שלם.",
    }),
    icon: "🎭",
    check: (stats) => stats.themesCompleted.length >= 1,
    oneTime: false,
  },

  // CONNECTION
  {
    id: "found-favorites",
    category: "connection",
    rarity: "common",
    name: "Found Favorites",
    title: langRecord({
      en: "Found Your Favorites",
      es: "Encontraste tus Favoritos",
      he: "מצאת את המועדפים שלך",
    }),
    description: langRecord({
      en: "You found pieces that spoke to you.",
      es: "Encontraste piezas que te hablaron.",
      he: "מצאת יצירות שדיברו אליך.",
    }),
    icon: "❤️",
    check: (stats) => stats.favoritesAdded >= 2,
    oneTime: false,
  },
  {
    id: "revisitor",
    category: "connection",
    rarity: "rare",
    name: "Second Look",
    title: langRecord({
      en: "Worth a Second Look",
      es: "Vale una Segunda Mirada",
      he: "שווה מבט נוסף",
    }),
    description: langRecord({
      en: "You went back to see something again. That's real connection.",
      es: "Volviste a ver algo de nuevo. Esa es una conexión real.",
      he: "חזרת לראות משהו שוב. זו התחברות אמיתית.",
    }),
    icon: "🔄",
    check: (stats) => stats.revisitedStops >= 1,
    oneTime: false,
  },

  // CONTEMPLATION
  {
    id: "lingerer",
    category: "contemplation",
    rarity: "notable",
    name: "Taking Time",
    title: langRecord({
      en: "You Took Your Time",
      es: "Te Tomaste tu Tiempo",
      he: "לקחת את הזמן שלך",
    }),
    description: langRecord({
      en: "You lingered. Some things deserve more than a glance.",
      es: "Te demoraste. Algunas cosas merecen más que una mirada.",
      he: "התעכבת. יש דברים שמגיע להם יותר ממבט חטוף.",
    }),
    icon: "⏳",
    check: (stats) => stats.stopsLingered >= 3,
    oneTime: false,
  },
  {
    id: "pauser",
    category: "contemplation",
    rarity: "common",
    name: "Mindful Visitor",
    title: langRecord({
      en: "Mindful Moments",
      es: "Momentos Conscientes",
      he: "רגעים של מודעות",
    }),
    description: langRecord({
      en: "You paused to reflect. Museums are for that.",
      es: "Pausaste para reflexionar. Los museos son para eso.",
      he: "עצרת להרהר. לשם כך מוזיאונים.",
    }),
    icon: "🧘",
    check: (stats) => stats.pausesTaken >= 2,
    oneTime: false,
  },
  {
    id: "unhurried",
    category: "contemplation",
    rarity: "rare",
    name: "Unhurried",
    title: langRecord({
      en: "Beautifully Unhurried",
      es: "Maravillosamente sin Prisa",
      he: "ללא מהירות, להנאה",
    }),
    description: langRecord({
      en: "You didn't rush. That's increasingly rare.",
      es: "No te apuraste. Eso es cada vez más raro.",
      he: "לא מיהרת. זה יותר ויותר נדיר.",
    }),
    icon: "🍃",
    check: (stats) => stats.stopsSkipped === 0 && stats.stopsVisited >= 5,
    oneTime: false,
  },

  // DISCOVERY
  {
    id: "first-visit",
    category: "discovery",
    rarity: "special",
    name: "First Visit",
    title: langRecord({
      en: "First Time Here",
      es: "Primera Vez Aquí",
      he: "פעם ראשונה כאן",
    }),
    description: langRecord({
      en: "Your first visit to this museum. Here's to many more.",
      es: "Tu primera visita a este museo. Que sean muchas más.",
      he: "הביקור הראשון שלך במוזיאון הזה. שיהיו עוד רבים.",
    }),
    icon: "🎉",
    check: (stats) => stats.isFirstVisit,
    oneTime: true,
  },
  {
    id: "museum-initiate",
    category: "discovery",
    rarity: "special",
    name: "Museum Initiate",
    title: langRecord({
      en: "Welcome to Museums",
      es: "Bienvenido a los Museos",
      he: "ברוכים הבאים למוזיאונים",
    }),
    description: langRecord({
      en: "Your very first guided tour. You're one of us now.",
      es: "Tu primera visita guiada. Ahora eres uno de nosotros.",
      he: "הסיור המודרך הראשון שלך. עכשיו אתה אחד מאיתנו.",
    }),
    icon: "✨",
    check: (stats) => stats.isFirstEverTour,
    oneTime: true,
  },

  // GROWTH
  {
    id: "steady-pace",
    category: "growth",
    rarity: "notable",
    name: "Steady Pace",
    title: langRecord({
      en: "Found Your Rhythm",
      es: "Encontraste tu Ritmo",
      he: "מצאת את הקצב שלך",
    }),
    description: langRecord({
      en: "You found a comfortable pace. The tour adapted to you.",
      es: "Encontraste un ritmo cómodo. El tour se adaptó a ti.",
      he: "מצאת קצב נוח. הסיור הסתגל אליך.",
    }),
    icon: "🎵",
    check: (stats) => stats.longestStreak >= 5,
    oneTime: false,
  },
  {
    id: "time-well-spent",
    category: "growth",
    rarity: "rare",
    name: "Time Well Spent",
    title: langRecord({
      en: "Time Well Spent",
      es: "Tiempo Bien Invertido",
      he: "זמן שהושקע היטב",
    }),
    description: langRecord({
      en: "Over an hour of genuine engagement. That's meaningful.",
      es: "Más de una hora de compromiso genuino. Eso es significativo.",
      he: "יותר משעה של מעורבות אמיתית. זה משמעותי.",
    }),
    icon: "⌛",
    check: (stats) => stats.totalTimeMinutes >= 60,
    oneTime: false,
  },
];

/**
 * Check earned achievements
 */
export function checkAchievements(
  stats: TourStats,
  previouslyEarned: string[] = []
): EarnedAchievement[] {
  const earned: EarnedAchievement[] = [];

  for (const achievement of ACHIEVEMENTS) {
    // Skip if already earned (for one-time achievements)
    if (achievement.oneTime && previouslyEarned.includes(achievement.id)) {
      continue;
    }

    // Check if earned
    if (achievement.check(stats)) {
      earned.push({
        achievement,
        earnedAt: new Date().toISOString(),
      });
    }
  }

  return earned;
}

/**
 * Get achievements suitable for end-of-tour display
 */
export function getEndOfTourAchievements(
  earned: EarnedAchievement[],
  maxToShow: number = 3
): EarnedAchievement[] {
  // Prioritize by rarity: special > rare > notable > common
  const rarityOrder: Record<AchievementRarity, number> = {
    special: 4,
    rare: 3,
    notable: 2,
    common: 1,
  };

  return earned
    .sort((a, b) => {
      const aRarity = rarityOrder[a.achievement.rarity];
      const bRarity = rarityOrder[b.achievement.rarity];
      return bRarity - aRarity;
    })
    .slice(0, maxToShow);
}

/**
 * Generate a warm, non-gamey announcement for achievements
 */
export function generateAchievementMessage(
  achievements: EarnedAchievement[],
  language: Language
): string {
  if (achievements.length === 0) return "";

  const intros: FullLanguageRecord<string[]> = langRecord({
    en: [
      "A few things stood out about your visit today:",
      "Here's what made your visit special:",
      "Some quiet wins from today:",
      "You might not have noticed, but:",
    ],
    es: [
      "Algunas cosas destacaron de tu visita hoy:",
      "Esto hizo especial tu visita:",
      "Algunos logros silenciosos de hoy:",
    ],
    he: [
      "כמה דברים בלטו בביקור שלך היום:",
      "הנה מה שהפך את הביקור שלך למיוחד:",
      "כמה הישגים שקטים מהיום:",
    ],
  });

  const intro = intros[language][Math.floor(Math.random() * intros[language].length)];

  const achievementLines = achievements.map((e) => {
    return `${e.achievement.icon} ${e.achievement.title[language]}`;
  });

  return `${intro}\n\n${achievementLines.join("\n")}`;
}

/**
 * Generate a single subtle acknowledgment for an achievement
 * (for natural pause moments)
 */
export function generateSubtleAcknowledgment(
  achievement: Achievement,
  language: Language
): string {
  const templates: Record<AchievementCategory, FullLanguageRecord<string[]>> = langRecordMap({
    exploration: langRecord({
      en: [
        "You're really exploring today.",
        "Love that you're taking the scenic route.",
      ],
      es: [
        "Realmente estás explorando hoy.",
        "Me encanta que tomes el camino escénico.",
      ],
      he: [
        "אתה באמת חוקר היום.",
        "אוהב שאתה לוקח את המסלול הציורי.",
      ],
    }),
    curiosity: langRecord({
      en: [
        "Great questions today.",
        "Your curiosity is showing.",
      ],
      es: [
        "Grandes preguntas hoy.",
        "Tu curiosidad se nota.",
      ],
      he: [
        "שאלות מצוינות היום.",
        "הסקרנות שלך ניכרת.",
      ],
    }),
    journey: langRecord({
      en: [
        "You're really following the thread.",
        "The story is coming together.",
      ],
      es: [
        "Realmente estás siguiendo el hilo.",
        "La historia se está armando.",
      ],
      he: [
        "אתה באמת עוקב אחרי החוט.",
        "הסיפור מתחבר.",
      ],
    }),
    connection: langRecord({
      en: [
        "Glad you're finding things that speak to you.",
        "Some pieces just resonate, don't they?",
      ],
      es: [
        "Me alegra que encuentres cosas que te hablen.",
        "Algunas piezas simplemente resuenan, ¿verdad?",
      ],
      he: [
        "שמח שאתה מוצא דברים שמדברים אליך.",
        "יש יצירות שפשוט מהדהדות, לא?",
      ],
    }),
    discovery: langRecord({
      en: [
        "First time here? Good choice.",
        "Welcome to a new favorite place.",
      ],
      es: [
        "¿Primera vez aquí? Buena elección.",
        "Bienvenido a un nuevo lugar favorito.",
      ],
      he: [
        "פעם ראשונה כאן? בחירה טובה.",
        "ברוכים הבאים למקום אהוב חדש.",
      ],
    }),
    contemplation: langRecord({
      en: [
        "Taking your time. I like that.",
        "No rush. That's the way.",
      ],
      es: [
        "Tomándote tu tiempo. Me gusta eso.",
        "Sin prisa. Así es.",
      ],
      he: [
        "לוקח את הזמן שלך. אני אוהב את זה.",
        "בלי מהירות. ככה צריך.",
      ],
    }),
    growth: langRecord({
      en: [
        "You've found your rhythm.",
        "This is quality time.",
      ],
      es: [
        "Has encontrado tu ritmo.",
        "Este es tiempo de calidad.",
      ],
      he: [
        "מצאת את הקצב שלך.",
        "זה זמן איכות.",
      ],
    }),
  });

  const categoryTemplates = templates[achievement.category][language];
  return categoryTemplates[Math.floor(Math.random() * categoryTemplates.length)];
}

/**
 * Get achievement by ID
 */
export function getAchievementById(id: string): Achievement | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

/**
 * Get all achievements (for settings/profile display)
 */
export function getAllAchievements(): Achievement[] {
  return [...ACHIEVEMENTS];
}

/**
 * Get achievements by category
 */
export function getAchievementsByCategory(category: AchievementCategory): Achievement[] {
  return ACHIEVEMENTS.filter((a) => a.category === category);
}

/**
 * Calculate achievement progress for a specific achievement
 */
export function getAchievementProgress(
  achievement: Achievement,
  stats: TourStats
): { current: number; target: number; percentage: number } | null {
  // Only some achievements have meaningful progress
  switch (achievement.id) {
    case "full-journey":
      return {
        current: stats.stopsVisited,
        target: stats.totalStops,
        percentage: Math.min(100, (stats.stopsVisited / stats.totalStops) * 100),
      };
    case "curious-mind":
      return {
        current: stats.questionsAsked,
        target: 3,
        percentage: Math.min(100, (stats.questionsAsked / 3) * 100),
      };
    case "deep-diver":
      return {
        current: stats.deepDivesRequested,
        target: 3,
        percentage: Math.min(100, (stats.deepDivesRequested / 3) * 100),
      };
    case "found-favorites":
      return {
        current: stats.favoritesAdded,
        target: 2,
        percentage: Math.min(100, (stats.favoritesAdded / 2) * 100),
      };
    case "lingerer":
      return {
        current: stats.stopsLingered,
        target: 3,
        percentage: Math.min(100, (stats.stopsLingered / 3) * 100),
      };
    default:
      return null;
  }
}

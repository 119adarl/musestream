/**
 * =============================================================================
 * FAMILY SCAVENGER HUNT
 * =============================================================================
 *
 * Auto-generated scavenger hunts based on tour stops:
 *   - 8-12 items to find across the museum
 *   - Mix of easy & hard challenges
 *   - Age-appropriate difficulty tiers (4-7, 8-12, 13+)
 *   - Photo verification integration
 *   - Progress tracking + celebration
 *   - Certificate/badge at completion
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type AgeGroup = "young" | "middle" | "teen";

export type ClueCategory =
  | "visual_match"    // Find the painting with X
  | "detail_spot"     // Find the hidden symbol in artwork Y
  | "color_hunt"      // Find something predominantly red
  | "shape_find"      // Find a circular painting
  | "story_connect"   // Find the artwork about a king
  | "technique_spot"  // Find a sculpture made of bronze
  | "emotion_read"    // Find the saddest-looking portrait
  | "comparison"      // Find two artworks by the same artist
  | "interpretive";   // Why do you think the artist chose...

export type ClueDifficulty = "easy" | "medium" | "hard";

export interface ScavengerClue {
  id: string;
  /** The clue text shown to the player */
  clueText: string;
  /** Hint if they're stuck */
  hint: string;
  /** Which stop this relates to */
  relatedStopIndex: number;
  relatedStopTitle: string;
  /** Category */
  category: ClueCategory;
  /** Difficulty */
  difficulty: ClueDifficulty;
  /** Points awarded */
  points: number;
  /** Whether this clue has been found */
  found: boolean;
  /** Timestamp when found */
  foundAt?: number;
  /** Whether photo verification was used */
  photoVerified: boolean;
}

export interface ScavengerHunt {
  id: string;
  museumName: string;
  ageGroup: AgeGroup;
  language: Language;
  clues: ScavengerClue[];
  totalPoints: number;
  earnedPoints: number;
  foundCount: number;
  totalClues: number;
  startedAt: number;
  completedAt?: number;
  /** Whether all clues have been found */
  completed: boolean;
  /** Participant names (for group play) */
  playerNames: string[];
}

export interface HuntCertificate {
  museumName: string;
  playerNames: string[];
  cluesFound: number;
  totalClues: number;
  earnedPoints: number;
  totalPoints: number;
  completedAt: string;
  badge: HuntBadge;
  funFact: string;
}

export type HuntBadge =
  | "museum_explorer"     // Found all clues
  | "sharp_eye"           // Found 75%+
  | "curious_visitor"     // Found 50%+
  | "first_timer";        // Found <50%

// =============================================================================
// AGE GROUP DETECTION
// =============================================================================

export function detectAgeGroup(age: number): AgeGroup {
  if (age <= 7) return "young";
  if (age <= 12) return "middle";
  return "teen";
}

// =============================================================================
// CLUE GENERATION
// =============================================================================

export interface StopData {
  index: number;
  title: string;
  artist?: string;
  medium?: string;
  hasHiddenDetail?: boolean;
  hiddenDetail?: string;
  period?: string;
  dominantColors?: string[];
  subject?: string;
}

export function generateScavengerHunt(
  stops: StopData[],
  ageGroup: AgeGroup,
  museumName: string,
  language: Language = "en",
  playerNames: string[] = [],
): ScavengerHunt {
  const templates = CLUE_TEMPLATES[language] || CLUE_TEMPLATES.en;
  const difficultyConfig = DIFFICULTY_CONFIG[ageGroup];
  const clues: ScavengerClue[] = [];
  const targetCount = Math.min(Math.max(stops.length, 8), 12);

  for (const stop of stops) {
    if (clues.length >= targetCount) break;

    const generated = generateCluesForStop(stop, ageGroup, templates, difficultyConfig);
    for (const clue of generated) {
      if (clues.length >= targetCount) break;
      clues.push(clue);
    }
  }

  const totalPoints = clues.reduce((sum, c) => sum + c.points, 0);

  return {
    id: `hunt_${Date.now()}`,
    museumName,
    ageGroup,
    language,
    clues,
    totalPoints,
    earnedPoints: 0,
    foundCount: 0,
    totalClues: clues.length,
    startedAt: Date.now(),
    completed: false,
    playerNames,
  };
}

function generateCluesForStop(
  stop: StopData,
  ageGroup: AgeGroup,
  templates: ClueTemplateSet,
  config: DifficultyProfile,
): ScavengerClue[] {
  const clues: ScavengerClue[] = [];

  if (ageGroup === "young") {
    clues.push(buildClue(
      stop,
      "visual_match",
      "easy",
      templates.visualMatch.replace("{title}", stop.title),
      templates.visualMatchHint.replace("{title}", stop.title),
      config.easyPoints,
    ));
  } else if (ageGroup === "middle") {
    if (stop.hasHiddenDetail && stop.hiddenDetail) {
      clues.push(buildClue(
        stop,
        "detail_spot",
        "medium",
        templates.detailSpot
          .replace("{title}", stop.title)
          .replace("{detail}", stop.hiddenDetail),
        templates.detailSpotHint.replace("{title}", stop.title),
        config.mediumPoints,
      ));
    } else {
      clues.push(buildClue(
        stop,
        "visual_match",
        "easy",
        templates.visualMatch.replace("{title}", stop.title),
        templates.visualMatchHint.replace("{title}", stop.title),
        config.easyPoints,
      ));
    }
  } else {
    if (stop.hasHiddenDetail && stop.hiddenDetail) {
      clues.push(buildClue(
        stop,
        "interpretive",
        "hard",
        templates.interpretive
          .replace("{title}", stop.title)
          .replace("{detail}", stop.hiddenDetail),
        templates.interpretiveHint.replace("{title}", stop.title),
        config.hardPoints,
      ));
    } else if (stop.artist) {
      clues.push(buildClue(
        stop,
        "story_connect",
        "medium",
        templates.storyConnect
          .replace("{title}", stop.title)
          .replace("{artist}", stop.artist),
        templates.storyConnectHint.replace("{artist}", stop.artist),
        config.mediumPoints,
      ));
    } else {
      clues.push(buildClue(
        stop,
        "emotion_read",
        "medium",
        templates.emotionRead.replace("{title}", stop.title),
        templates.emotionReadHint,
        config.mediumPoints,
      ));
    }
  }

  return clues;
}

function buildClue(
  stop: StopData,
  category: ClueCategory,
  difficulty: ClueDifficulty,
  clueText: string,
  hint: string,
  points: number,
): ScavengerClue {
  return {
    id: `clue_${stop.index}_${category}`,
    clueText,
    hint,
    relatedStopIndex: stop.index,
    relatedStopTitle: stop.title,
    category,
    difficulty,
    points,
    found: false,
    photoVerified: false,
  };
}

// =============================================================================
// PROGRESS TRACKING
// =============================================================================

export function markClueFound(
  hunt: ScavengerHunt,
  clueId: string,
  photoVerified = false,
): ScavengerHunt {
  const clues = hunt.clues.map((c) => {
    if (c.id !== clueId || c.found) return c;
    return { ...c, found: true, foundAt: Date.now(), photoVerified };
  });

  const foundCount = clues.filter((c) => c.found).length;
  const earnedPoints = clues.filter((c) => c.found).reduce((sum, c) => sum + c.points, 0);
  const completed = foundCount === clues.length;

  return {
    ...hunt,
    clues,
    foundCount,
    earnedPoints,
    completed,
    completedAt: completed ? Date.now() : hunt.completedAt,
  };
}

export function getProgress(hunt: ScavengerHunt): {
  found: number;
  total: number;
  percentage: number;
  pointsEarned: number;
  pointsTotal: number;
} {
  return {
    found: hunt.foundCount,
    total: hunt.totalClues,
    percentage: hunt.totalClues > 0 ? Math.round((hunt.foundCount / hunt.totalClues) * 100) : 0,
    pointsEarned: hunt.earnedPoints,
    pointsTotal: hunt.totalPoints,
  };
}

export function getNextUnfoundClue(hunt: ScavengerHunt): ScavengerClue | null {
  return hunt.clues.find((c) => !c.found) || null;
}

// =============================================================================
// CERTIFICATE / BADGE
// =============================================================================

export function determineBadge(hunt: ScavengerHunt): HuntBadge {
  const pct = hunt.totalClues > 0 ? hunt.foundCount / hunt.totalClues : 0;
  if (pct >= 1) return "museum_explorer";
  if (pct >= 0.75) return "sharp_eye";
  if (pct >= 0.5) return "curious_visitor";
  return "first_timer";
}

export function generateCertificate(
  hunt: ScavengerHunt,
  language: Language = "en",
): HuntCertificate {
  const badge = determineBadge(hunt);
  const templates = FUN_FACTS[language] || FUN_FACTS.en;
  const funFact = templates[hunt.foundCount % templates.length];

  return {
    museumName: hunt.museumName,
    playerNames: hunt.playerNames,
    cluesFound: hunt.foundCount,
    totalClues: hunt.totalClues,
    earnedPoints: hunt.earnedPoints,
    totalPoints: hunt.totalPoints,
    completedAt: new Date(hunt.completedAt || Date.now()).toISOString(),
    badge,
    funFact,
  };
}

export function getBadgeLabel(badge: HuntBadge, language: Language = "en"): string {
  const labels = BADGE_LABELS[language] || BADGE_LABELS.en;
  return labels[badge];
}

// =============================================================================
// DIFFICULTY CONFIGURATION
// =============================================================================

interface DifficultyProfile {
  easyPoints: number;
  mediumPoints: number;
  hardPoints: number;
  easyRatio: number;
  mediumRatio: number;
  hardRatio: number;
}

const DIFFICULTY_CONFIG: Record<AgeGroup, DifficultyProfile> = {
  young: { easyPoints: 10, mediumPoints: 20, hardPoints: 30, easyRatio: 0.8, mediumRatio: 0.2, hardRatio: 0 },
  middle: { easyPoints: 10, mediumPoints: 25, hardPoints: 40, easyRatio: 0.3, mediumRatio: 0.5, hardRatio: 0.2 },
  teen: { easyPoints: 5, mediumPoints: 20, hardPoints: 50, easyRatio: 0.1, mediumRatio: 0.4, hardRatio: 0.5 },
};

// =============================================================================
// LOCALIZED TEMPLATES
// =============================================================================

interface ClueTemplateSet {
  visualMatch: string;
  visualMatchHint: string;
  detailSpot: string;
  detailSpotHint: string;
  storyConnect: string;
  storyConnectHint: string;
  emotionRead: string;
  emotionReadHint: string;
  interpretive: string;
  interpretiveHint: string;
}

const CLUE_TEMPLATES: FullLanguageRecord<ClueTemplateSet> = langRecord({
  en: {
    visualMatch: "Can you find \"{title}\"? Look around the gallery!",
    visualMatchHint: "Ask a grown-up to help you look for \"{title}\" — it's nearby!",
    detailSpot: "In \"{title}\", can you spot {detail}? Look very carefully!",
    detailSpotHint: "Get up close to \"{title}\" and look at the details.",
    storyConnect: "Find \"{title}\" by {artist}. What story do you think it tells?",
    storyConnectHint: "Look for artworks by {artist} in this gallery.",
    emotionRead: "Look at \"{title}\" — what feeling does it give you? Happy, sad, or mysterious?",
    emotionReadHint: "Take a step back and look at the whole piece.",
    interpretive: "In \"{title}\", there's {detail}. Why do you think the artist included it?",
    interpretiveHint: "Think about the time period when \"{title}\" was created.",
  },
  es: {
    visualMatch: "¿Puedes encontrar \"{title}\"? ¡Mira por la galería!",
    visualMatchHint: "Pide ayuda a un adulto para buscar \"{title}\" — ¡está cerca!",
    detailSpot: "En \"{title}\", ¿puedes encontrar {detail}? ¡Mira con atención!",
    detailSpotHint: "Acércate a \"{title}\" y mira los detalles.",
    storyConnect: "Encuentra \"{title}\" de {artist}. ¿Qué historia crees que cuenta?",
    storyConnectHint: "Busca obras de {artist} en esta galería.",
    emotionRead: "Mira \"{title}\" — ¿qué sentimiento te da? ¿Alegría, tristeza o misterio?",
    emotionReadHint: "Da un paso atrás y mira toda la pieza.",
    interpretive: "En \"{title}\", hay {detail}. ¿Por qué crees que el artista lo incluyó?",
    interpretiveHint: "Piensa en la época en que se creó \"{title}\".",
  },
  he: {
    visualMatch: "אתם יכולים למצוא את \"{title}\"? חפשו בגלריה!",
    visualMatchHint: "בקשו ממבוגר לעזור לכם למצוא את \"{title}\" — זה קרוב!",
    detailSpot: "ב\"{title}\", אתם יכולים למצוא {detail}? תסתכלו בזהירות!",
    detailSpotHint: "התקרבו ל\"{title}\" ותסתכלו על הפרטים.",
    storyConnect: "מצאו את \"{title}\" מאת {artist}. איזה סיפור לדעתכם זה מספר?",
    storyConnectHint: "חפשו יצירות של {artist} בגלריה הזו.",
    emotionRead: "תסתכלו על \"{title}\" — איזו הרגשה זה נותן לכם? שמחה, עצב או מסתורין?",
    emotionReadHint: "קחו צעד אחורה ותסתכלו על כל היצירה.",
    interpretive: "ב\"{title}\", יש {detail}. למה לדעתכם האמן הכליל את זה?",
    interpretiveHint: "חשבו על התקופה שבה נוצרה \"{title}\".",
  },
});

const BADGE_LABELS: FullLanguageRecord<Record<HuntBadge, string>> = langRecord({
  en: {
    museum_explorer: "Museum Explorer",
    sharp_eye: "Sharp Eye",
    curious_visitor: "Curious Visitor",
    first_timer: "First Timer",
  },
  es: {
    museum_explorer: "Explorador del Museo",
    sharp_eye: "Ojo Agudo",
    curious_visitor: "Visitante Curioso",
    first_timer: "Primera Vez",
  },
  he: {
    museum_explorer: "חוקר מוזיאון",
    sharp_eye: "עין חדה",
    curious_visitor: "מבקר סקרן",
    first_timer: "פעם ראשונה",
  },
});

const FUN_FACTS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Did you know? The average museum visitor spends 27 seconds looking at each artwork.",
    "Fun fact: The Louvre has over 380,000 objects in its collection!",
    "You're amazing! Only 30% of museum visitors complete a scavenger hunt.",
    "Great job! Museums have been around for over 2,500 years.",
    "You did it! The world's smallest museum fits inside a phone booth.",
  ],
  es: [
    "¿Sabías? El visitante promedio pasa 27 segundos mirando cada obra.",
    "Dato curioso: ¡El Louvre tiene más de 380,000 objetos en su colección!",
    "¡Eres increíble! Solo el 30% de los visitantes completan una búsqueda del tesoro.",
    "¡Buen trabajo! Los museos existen desde hace más de 2,500 años.",
    "¡Lo lograste! El museo más pequeño del mundo cabe en una cabina telefónica.",
  ],
  he: [
    "הידעתם? המבקר הממוצע מסתכל על כל יצירה 27 שניות.",
    "עובדה מעניינת: ללובר יש מעל 380,000 פריטים באוסף!",
    "אתם מדהימים! רק 30% מהמבקרים משלימים ציד אוצרות.",
    "כל הכבוד! מוזיאונים קיימים כבר למעלה מ-2,500 שנה.",
    "עשיתם את זה! המוזיאון הכי קטן בעולם נכנס לתא טלפון.",
  ],
});

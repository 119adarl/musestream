/**
 * =============================================================================
 * COGNITIVE ACCESSIBILITY MODE
 * =============================================================================
 *
 * Three modes for cognitive accessibility:
 *
 *   1. SIMPLE LANGUAGE — 6th grade reading level, shorter sentences,
 *      no jargon, fewer stops, longer pauses, more repetition
 *
 *   2. CALM ENVIRONMENT — Reduced visual complexity, slower animations,
 *      predictable layout, clear progress, exit always visible
 *
 *   3. SOCIAL STORIES — Pre-visit narratives for visitors with autism
 *      explaining what to expect at the museum
 *
 * Principles:
 *   - Simplification removes complexity, never meaning
 *   - Calm mode is about predictability, not emptiness
 *   - Social stories are warm and reassuring, never clinical
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type CognitiveMode = "standard" | "simple" | "calm";

export interface CognitiveSettings {
  mode: CognitiveMode;
  maxStopsPerTour: number;
  maxWordsPerSentence: number;
  pauseBetweenSentencesMs: number;
  repeatKeyConcepts: boolean;
  showExitButton: boolean;
  reducedAnimations: boolean;
  showProgressBar: boolean;
  fontSize: "normal" | "large" | "extra-large";
}

export interface SimplifiedText {
  original: string;
  simplified: string;
  readingLevel: number;
  wordCount: number;
  sentenceCount: number;
  longestSentence: number;
  jargonReplaced: string[];
}

export interface SocialStory {
  title: string;
  sections: SocialStorySection[];
  language: Language;
  museumName: string;
}

export interface SocialStorySection {
  heading: string;
  text: string;
  visualCue?: string;
}

export interface CalmEnvironmentConfig {
  maxVisibleElements: number;
  animationDurationMs: number;
  transitionType: "fade" | "none";
  showDecorations: boolean;
  fixedLayout: boolean;
  exitButtonAlwaysVisible: boolean;
  progressFormat: "fraction" | "bar";
}

// =============================================================================
// 1. SIMPLE LANGUAGE MODE
// =============================================================================

export const SIMPLE_SETTINGS: CognitiveSettings = {
  mode: "simple",
  maxStopsPerTour: 6,
  maxWordsPerSentence: 15,
  pauseBetweenSentencesMs: 1500,
  repeatKeyConcepts: true,
  showExitButton: true,
  reducedAnimations: true,
  showProgressBar: true,
  fontSize: "large",
};

export const CALM_SETTINGS: CognitiveSettings = {
  mode: "calm",
  maxStopsPerTour: 8,
  maxWordsPerSentence: 20,
  pauseBetweenSentencesMs: 1000,
  repeatKeyConcepts: false,
  showExitButton: true,
  reducedAnimations: true,
  showProgressBar: true,
  fontSize: "large",
};

export const STANDARD_SETTINGS: CognitiveSettings = {
  mode: "standard",
  maxStopsPerTour: 12,
  maxWordsPerSentence: 40,
  pauseBetweenSentencesMs: 500,
  repeatKeyConcepts: false,
  showExitButton: false,
  reducedAnimations: false,
  showProgressBar: false,
  fontSize: "normal",
};

export function getSettingsForMode(mode: CognitiveMode): CognitiveSettings {
  switch (mode) {
    case "simple": return { ...SIMPLE_SETTINGS };
    case "calm": return { ...CALM_SETTINGS };
    default: return { ...STANDARD_SETTINGS };
  }
}

/**
 * Jargon dictionary — art terms replaced with plain language.
 */
const JARGON_MAP: Record<string, string> = {
  "chiaroscuro": "contrast of light and dark",
  "impasto": "thick layers of paint",
  "sfumato": "soft, smoky blending",
  "trompe l'oeil": "a trick that looks real",
  "pentimento": "a hidden earlier painting underneath",
  "provenance": "where this artwork has been",
  "iconography": "the symbols and meanings in the picture",
  "allegory": "a story with a hidden meaning",
  "patron": "the person who paid for the artwork",
  "commission": "a request to make the artwork",
  "medium": "the materials used to make it",
  "genre painting": "a painting of everyday life",
  "still life": "a painting of objects like flowers or fruit",
  "tempera": "paint made with egg",
  "fresco": "paint applied on wet plaster",
  "bas-relief": "a sculpture that sticks out slightly from a flat surface",
  "patina": "the color that forms on old metal",
  "gilded": "covered with a thin layer of gold",
  "contrapposto": "a relaxed standing pose",
  "tableau": "an arranged scene",
  "oeuvre": "all the work by one artist",
  "en plein air": "painted outdoors",
  "juxtaposition": "things placed side by side to compare",
  "composition": "how the parts of the artwork are arranged",
  "perspective": "how the artwork shows depth and distance",
  "foreshortening": "making something look shorter to show depth",
  "Renaissance": "a time of great art and learning in Europe",
  "Baroque": "a dramatic, detailed art style",
  "Impressionism": "a style that captures light and feeling",
  "Expressionism": "a style that shows strong emotions",
  "Abstract": "art that doesn't look like real things",
  "Cubism": "art that shows many angles at once",
  "Surrealism": "art inspired by dreams and imagination",
};

/**
 * Simplify text for cognitive accessibility.
 * - Replace jargon with plain language
 * - Break long sentences
 * - Target 6th grade reading level
 */
export function simplifyText(text: string, language: Language = "en"): SimplifiedText {
  if (language !== "en") {
    return {
      original: text,
      simplified: text,
      readingLevel: estimateReadingLevel(text),
      wordCount: text.split(/\s+/).length,
      sentenceCount: text.split(/[.!?]+/).filter(Boolean).length,
      longestSentence: longestSentenceWords(text),
      jargonReplaced: [],
    };
  }

  let simplified = text;
  const replaced: string[] = [];

  for (const [jargon, plain] of Object.entries(JARGON_MAP)) {
    const regex = new RegExp(`\\b${escapeRegex(jargon)}\\b`, "gi");
    if (regex.test(simplified)) {
      replaced.push(jargon);
      simplified = simplified.replace(regex, plain);
    }
  }

  simplified = breakLongSentences(simplified, 15);
  simplified = simplified.replace(/\s+/g, " ").trim();

  return {
    original: text,
    simplified,
    readingLevel: estimateReadingLevel(simplified),
    wordCount: simplified.split(/\s+/).length,
    sentenceCount: simplified.split(/[.!?]+/).filter(Boolean).length,
    longestSentence: longestSentenceWords(simplified),
    jargonReplaced: replaced,
  };
}

/**
 * Estimate Flesch-Kincaid grade level.
 */
export function estimateReadingLevel(text: string): number {
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);

  if (sentences.length === 0 || words.length === 0) return 0;

  const avgWordsPerSentence = words.length / sentences.length;
  const avgSyllablesPerWord = syllables / words.length;

  const grade = 0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59;
  return Math.max(0, Math.round(grade * 10) / 10);
}

function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (w.length <= 2) return 1;
  const vowelGroups = w.match(/[aeiouy]+/g);
  let count = vowelGroups ? vowelGroups.length : 1;
  if (w.endsWith("e") && count > 1) count--;
  return Math.max(1, count);
}

function breakLongSentences(text: string, maxWords: number): string {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const result: string[] = [];

  for (const sentence of sentences) {
    const words = sentence.split(/\s+/);
    if (words.length <= maxWords) {
      result.push(sentence);
      continue;
    }

    const breakpoints = [
      /,\s/,
      /\s(and|but|or|so|because|which|that|where|when|while)\s/i,
      /\s(—|–)\s/,
    ];

    let broken = false;
    for (const bp of breakpoints) {
      const match = sentence.match(bp);
      if (match && match.index) {
        const firstPart = sentence.slice(0, match.index).trim();
        const secondPart = sentence.slice(match.index + match[0].length).trim();
        if (firstPart.length > 5 && secondPart.length > 5) {
          result.push(firstPart.endsWith(".") ? firstPart : firstPart + ".");
          result.push(secondPart.charAt(0).toUpperCase() + secondPart.slice(1));
          broken = true;
          break;
        }
      }
    }

    if (!broken) {
      result.push(sentence);
    }
  }

  return result.join(" ");
}

function longestSentenceWords(text: string): number {
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  return Math.max(0, ...sentences.map((s) => s.trim().split(/\s+/).length));
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// =============================================================================
// 2. CALM ENVIRONMENT MODE
// =============================================================================

export function getCalmEnvironmentConfig(): CalmEnvironmentConfig {
  return {
    maxVisibleElements: 5,
    animationDurationMs: 600,
    transitionType: "fade",
    showDecorations: false,
    fixedLayout: true,
    exitButtonAlwaysVisible: true,
    progressFormat: "fraction",
  };
}

/**
 * Generate a clear progress message for calm mode.
 */
export function generateProgressMessage(
  currentStop: number,
  totalStops: number,
  language: Language = "en",
): string {
  const templates = PROGRESS_TEMPLATES[language] || PROGRESS_TEMPLATES.en;
  return templates.progress
    .replace("{current}", String(currentStop))
    .replace("{total}", String(totalStops));
}

/**
 * Generate an exit confirmation message.
 */
export function generateExitMessage(language: Language = "en"): string {
  const templates = PROGRESS_TEMPLATES[language] || PROGRESS_TEMPLATES.en;
  return templates.exit;
}

const PROGRESS_TEMPLATES: FullLanguageRecord<{ progress: string; exit: string }> = langRecord({
  en: {
    progress: "{current} of {total} stops complete",
    exit: "You can leave the tour at any time. Your progress is saved.",
  },
  es: {
    progress: "{current} de {total} paradas completadas",
    exit: "Puedes salir del tour en cualquier momento. Tu progreso se guarda.",
  },
  he: {
    progress: "{current} מתוך {total} תחנות הושלמו",
    exit: "אפשר לעזוב את הסיור בכל רגע. ההתקדמות שלך נשמרת.",
  },
});

// =============================================================================
// 3. SOCIAL STORIES
// =============================================================================

/**
 * Generate a social story for a museum visit.
 * Designed for visitors with autism to preview and prepare for the experience.
 */
export function generateSocialStory(
  museumName: string,
  tourDurationMin: number,
  stopCount: number,
  language: Language = "en",
): SocialStory {
  const templates = SOCIAL_STORY_TEMPLATES[language] || SOCIAL_STORY_TEMPLATES.en;

  return {
    title: templates.title.replace("{museum}", museumName),
    museumName,
    language,
    sections: [
      {
        heading: templates.beforeHeading,
        text: templates.before
          .replace("{museum}", museumName)
          .replace("{duration}", String(tourDurationMin)),
        visualCue: "museum building",
      },
      {
        heading: templates.insideHeading,
        text: templates.inside.replace("{museum}", museumName),
        visualCue: "quiet gallery",
      },
      {
        heading: templates.guideHeading,
        text: templates.guide
          .replace("{stops}", String(stopCount)),
        visualCue: "headphones",
      },
      {
        heading: templates.feelingsHeading,
        text: templates.feelings,
        visualCue: "calm face",
      },
      {
        heading: templates.endHeading,
        text: templates.end.replace("{museum}", museumName),
        visualCue: "exit sign",
      },
    ],
  };
}

const SOCIAL_STORY_TEMPLATES: FullLanguageRecord<{
  title: string;
  beforeHeading: string;
  before: string;
  insideHeading: string;
  inside: string;
  guideHeading: string;
  guide: string;
  feelingsHeading: string;
  feelings: string;
  endHeading: string;
  end: string;
}> = langRecord({
  en: {
    title: "My Visit to {museum}",
    beforeHeading: "Before We Go",
    before: "Today we are going to {museum}. A museum is a quiet place where people look at art and interesting things. We will be there for about {duration} minutes. We will walk slowly and listen to a guide through headphones.",
    insideHeading: "Inside the Museum",
    inside: "Inside {museum}, there are big rooms with art on the walls. The rooms are quiet. Some rooms might be darker than others. There might be other people walking around too. That is okay.",
    guideHeading: "Our Audio Guide",
    guide: "We will wear headphones and listen to a friendly guide. The guide will tell us about {stops} different artworks. We can stop and take a break anytime we want. We can also skip any artwork if we do not want to hear about it.",
    feelingsHeading: "How I Might Feel",
    feelings: "Museums can be exciting or tiring. If it gets too loud or too crowded, we can use quiet mode. If I need a break, I can press the pause button. If I want to leave, I can press the exit button anytime. It is okay to feel any way I feel.",
    endHeading: "When We Are Done",
    end: "When the tour is over, the guide will say goodbye. We can look at a summary of what we saw. Then we can leave {museum}. It will be a good visit.",
  },
  es: {
    title: "Mi Visita a {museum}",
    beforeHeading: "Antes de Ir",
    before: "Hoy vamos a {museum}. Un museo es un lugar tranquilo donde la gente mira arte. Estaremos ahí unos {duration} minutos. Caminaremos despacio y escucharemos un guía por auriculares.",
    insideHeading: "Dentro del Museo",
    inside: "Dentro de {museum}, hay salas grandes con arte en las paredes. Las salas son tranquilas. Algunas pueden estar más oscuras. Puede haber otras personas caminando. Eso está bien.",
    guideHeading: "Nuestro Guía de Audio",
    guide: "Usaremos auriculares y escucharemos un guía amigable. El guía nos contará sobre {stops} obras de arte diferentes. Podemos parar y descansar cuando queramos. También podemos saltarnos cualquier obra.",
    feelingsHeading: "Cómo Me Puedo Sentir",
    feelings: "Los museos pueden ser emocionantes o cansadores. Si hay mucho ruido, podemos usar el modo silencioso. Si necesito un descanso, puedo presionar pausa. Si quiero irme, puedo presionar salir. Está bien sentir lo que sienta.",
    endHeading: "Cuando Terminemos",
    end: "Cuando el tour termine, el guía se despedirá. Podemos ver un resumen de lo que vimos. Luego podemos irnos de {museum}. Será una buena visita.",
  },
  he: {
    title: "הביקור שלי ב{museum}",
    beforeHeading: "לפני שנלך",
    before: "היום אנחנו הולכים ל{museum}. מוזיאון הוא מקום שקט שבו אנשים מסתכלים על אמנות. נהיה שם בערך {duration} דקות. נלך לאט ונקשיב למדריך דרך אוזניות.",
    insideHeading: "בתוך המוזיאון",
    inside: "בתוך {museum}, יש חדרים גדולים עם אמנות על הקירות. החדרים שקטים. חלק מהחדרים יכולים להיות חשוכים יותר. יכולים להיות אנשים אחרים שמסתובבים. זה בסדר.",
    guideHeading: "המדריך השמע שלנו",
    guide: "נרכיב אוזניות ונקשיב למדריך ידידותי. המדריך יספר לנו על {stops} יצירות אמנות שונות. אפשר לעצור ולנוח מתי שרוצים. אפשר גם לדלג על כל יצירה.",
    feelingsHeading: "איך אני עלול להרגיש",
    feelings: "מוזיאונים יכולים להיות מרגשים או מעייפים. אם יש יותר מדי רעש, אפשר להשתמש במצב שקט. אם צריך הפסקה, אפשר ללחוץ על כפתור ההשהיה. אם רוצים ללכת, אפשר ללחוץ על יציאה. זה בסדר להרגיש מה שמרגישים.",
    endHeading: "כשנסיים",
    end: "כשהסיור יסתיים, המדריך ייפרד. נוכל לראות סיכום של מה שראינו. אחר כך נוכל לעזוב את {museum}. זה יהיה ביקור טוב.",
  },
});

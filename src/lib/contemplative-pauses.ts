/**
 * Contemplative Pauses System
 * Adds intentional moments of silence for looking and reflection
 * Makes users feel present, not rushed
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";

/**
 * Types of contemplative pauses
 */
export type PauseType =
  | "looking"        // Just look at the work
  | "reflection"     // Think about what you see
  | "absorption"     // Take it in
  | "breathing"      // Reset, breathe
  | "gratitude"      // Appreciate the moment
  | "wonder";        // Sit with the mystery

/**
 * A contemplative pause
 */
export interface ContemplativePause {
  /** Type of pause */
  type: PauseType;
  /** What the guide says before the pause */
  introduction: string;
  /** Duration in seconds */
  durationSeconds: number;
  /** What the guide says after (optional) */
  resumption?: string;
  /** Background audio hint (silence, ambient, soft tone) */
  audioHint: "silence" | "ambient" | "soft-tone";
}

/**
 * Pause introductions by type and language
 */
const PAUSE_INTRODUCTIONS: Record<PauseType, FullLanguageRecord<string[]>> = langRecordMap({
  looking: langRecord({
    en: [
      "Let's stop talking for a moment and just look.",
      "I'm going to be quiet now. Just... take this in.",
      "No words for a second. Just your eyes and this.",
      "Sometimes the best thing I can do is shut up. Look.",
      "Let me give you a moment with this.",
      "Take a few seconds. Really see it.",
      "I'll pause here. Just look.",
      "Let's be quiet together for a moment.",
    ],
    es: [
      "Dejemos de hablar un momento y solo miremos.",
      "Voy a guardar silencio ahora. Solo... absorbe esto.",
      "Sin palabras por un segundo. Solo tus ojos y esto.",
      "A veces lo mejor que puedo hacer es callarme. Mira.",
      "Te doy un momento con esto.",
      "Toma unos segundos. Realmente míralo.",
    ],
    he: [
      "בואו נפסיק לדבר לרגע ופשוט נסתכל.",
      "אני הולך להיות שקט עכשיו. פשוט... תספגו את זה.",
      "בלי מילים לשנייה. רק העיניים שלכם וזה.",
      "לפעמים הדבר הכי טוב שאני יכול לעשות זה לשתוק. תסתכלו.",
      "תנו לי לתת לכם רגע עם זה.",
      "קחו כמה שניות. באמת תראו את זה.",
    ],
  }),
  reflection: langRecord({
    en: [
      "What does this make you feel? Take a moment.",
      "Sit with that for a second.",
      "Let that sink in.",
      "Think about what you just saw.",
      "Take a breath and let it settle.",
      "Give yourself a moment to process that.",
    ],
    es: [
      "¿Qué te hace sentir esto? Toma un momento.",
      "Quédate con eso por un segundo.",
      "Deja que eso se asiente.",
      "Piensa en lo que acabas de ver.",
      "Respira y deja que se asiente.",
    ],
    he: [
      "מה זה גורם לכם להרגיש? קחו רגע.",
      "שבו עם זה לשנייה.",
      "תנו לזה לשקוע.",
      "תחשבו על מה שראיתם עכשיו.",
      "קחו נשימה ותנו לזה להתיישב.",
    ],
  }),
  absorption: langRecord({
    en: [
      "Just breathe and take this in.",
      "Let yourself really be here for a moment.",
      "Don't think. Just absorb.",
      "Be present with this.",
      "Let the image wash over you.",
      "There's no hurry. Just be here.",
    ],
    es: [
      "Solo respira y absorbe esto.",
      "Permítete realmente estar aquí por un momento.",
      "No pienses. Solo absorbe.",
      "Sé presente con esto.",
      "Deja que la imagen te envuelva.",
    ],
    he: [
      "פשוט נשמו וקלטו את זה.",
      "תנו לעצמכם באמת להיות כאן לרגע.",
      "אל תחשבו. פשוט תספגו.",
      "היו נוכחים עם זה.",
      "תנו לתמונה לשטוף אתכם.",
    ],
  }),
  breathing: langRecord({
    en: [
      "Take a breath.",
      "Let's just breathe for a second.",
      "Pause. Breathe.",
      "Reset for a moment.",
      "Deep breath. We're in no rush.",
    ],
    es: [
      "Toma una respiración.",
      "Solo respiremos un segundo.",
      "Pausa. Respira.",
      "Reinicia por un momento.",
      "Respiración profunda. No tenemos prisa.",
    ],
    he: [
      "קחו נשימה.",
      "בואו פשוט נשמו לשנייה.",
      "עצרו. נשמו.",
      "התאפסו לרגע.",
      "נשימה עמוקה. אנחנו לא ממהרים.",
    ],
  }),
  gratitude: langRecord({
    en: [
      "How lucky are we to see this in person?",
      "This has been here for centuries. And here we are.",
      "Take a moment to appreciate that you're standing here.",
      "Millions of people have stood where you're standing.",
      "This moment is yours.",
    ],
    es: [
      "¿Qué suerte tenemos de ver esto en persona?",
      "Esto ha estado aquí por siglos. Y aquí estamos.",
      "Toma un momento para apreciar que estás aquí.",
      "Millones de personas han estado donde estás.",
      "Este momento es tuyo.",
    ],
    he: [
      "כמה מזל יש לנו לראות את זה בעצמנו?",
      "זה היה כאן במשך מאות שנים. והנה אנחנו.",
      "קחו רגע להעריך שאתם עומדים כאן.",
      "מיליוני אנשים עמדו איפה שאתם עומדים.",
      "הרגע הזה שלכם.",
    ],
  }),
  wonder: langRecord({
    en: [
      "Some things don't need words.",
      "Not everything needs to be explained.",
      "Let the mystery stay a mystery for a moment.",
      "Some questions are better left open.",
      "Just wonder.",
    ],
    es: [
      "Algunas cosas no necesitan palabras.",
      "No todo necesita ser explicado.",
      "Deja que el misterio siga siendo un misterio por un momento.",
      "Algunas preguntas es mejor dejarlas abiertas.",
      "Solo asómbrate.",
    ],
    he: [
      "יש דברים שלא צריכים מילים.",
      "לא הכל צריך הסבר.",
      "תנו לתעלומה להישאר תעלומה לרגע.",
      "יש שאלות שעדיף להשאיר פתוחות.",
      "פשוט התפלאו.",
    ],
  }),
});

/**
 * Resumption phrases after a pause
 */
const RESUMPTION_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Okay.",
    "Alright.",
    "...",
    "Now...",
    "So...",
    "Moving on...",
    "When you're ready...",
    "Let's continue.",
    "Back to it.",
  ],
  es: [
    "Bien.",
    "De acuerdo.",
    "...",
    "Ahora...",
    "Entonces...",
    "Continuando...",
    "Cuando estés listo...",
    "Continuemos.",
  ],
  he: [
    "אוקיי.",
    "בסדר.",
    "...",
    "עכשיו...",
    "אז...",
    "ממשיכים...",
    "כשאתם מוכנים...",
    "בואו נמשיך.",
  ],
});

/**
 * Silent interval markers for TTS
 */
export const SILENCE_MARKERS = {
  short: "<silence duration='5s' />",     // 5 seconds
  medium: "<silence duration='8s' />",    // 8 seconds
  long: "<silence duration='10s' />",     // 10 seconds
  breath: "<silence duration='3s' />",    // 3 seconds (just a breath)
};

/**
 * SSML-style pause markers for different TTS engines
 */
export function getSilenceMarker(seconds: number, engine: "ssml" | "text" | "browser"): string {
  switch (engine) {
    case "ssml":
      return `<break time="${seconds}s"/>`;
    case "browser":
      // Browser TTS uses special character sequences or timing
      // We'll use a special marker that the playback system can interpret
      return `[PAUSE:${seconds}]`;
    case "text":
    default:
      // For plain text, use ellipsis with duration hint
      return `... [${seconds} seconds of silence] ...`;
  }
}

/**
 * Get random item from array
 */
function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Get a pause introduction
 */
export function getPauseIntroduction(type: PauseType, language: Language): string {
  return randomFrom(PAUSE_INTRODUCTIONS[type][language]);
}

/**
 * Get a resumption phrase
 */
export function getResumptionPhrase(language: Language): string {
  return randomFrom(RESUMPTION_PHRASES[language]);
}

/**
 * Generate a contemplative pause
 */
export function generateContemplativePause(
  type: PauseType,
  language: Language,
  durationSeconds: number = 7
): ContemplativePause {
  return {
    type,
    introduction: getPauseIntroduction(type, language),
    durationSeconds,
    resumption: getResumptionPhrase(language),
    audioHint: type === "breathing" ? "soft-tone" : "silence",
  };
}

/**
 * Determine if we should add a pause at this stop
 */
export function shouldAddPause(
  stopIndex: number,
  totalStops: number,
  durationMin: number,
  isHighlight: boolean = false
): boolean {
  // Don't pause on very short stops
  if (durationMin < 2) return false;
  
  // Don't pause on first stop (let them settle in)
  if (stopIndex === 0) return false;
  
  // Always pause at highlights if time permits
  if (isHighlight && durationMin >= 3) return true;
  
  // Add pause roughly every 3-4 stops
  // But randomize slightly to feel natural
  const pauseEveryN = 3 + Math.floor(Math.random() * 2);
  if (stopIndex > 0 && stopIndex % pauseEveryN === 0) return true;
  
  // Near the end, add a reflective pause
  if (stopIndex === totalStops - 2 && durationMin >= 3) return true;
  
  return false;
}

/**
 * Select the best pause type for the context
 */
export function selectPauseType(
  stopIndex: number,
  totalStops: number,
  isHighlight: boolean,
  hasEmotionalContent: boolean
): PauseType {
  // Highlights: looking or wonder
  if (isHighlight) {
    return Math.random() > 0.5 ? "looking" : "wonder";
  }
  
  // Near the end: gratitude or reflection
  if (stopIndex >= totalStops - 2) {
    return Math.random() > 0.5 ? "gratitude" : "reflection";
  }
  
  // Emotional content: absorption or reflection
  if (hasEmotionalContent) {
    return Math.random() > 0.5 ? "absorption" : "reflection";
  }
  
  // Mid-tour: breathing or looking
  if (stopIndex > 2 && stopIndex < totalStops - 3) {
    const types: PauseType[] = ["breathing", "looking", "absorption"];
    return randomFrom(types);
  }
  
  // Default: looking
  return "looking";
}

/**
 * Generate pause content with proper markers
 */
export function generatePauseContent(
  type: PauseType,
  language: Language,
  durationSeconds: number = 7,
  ttsEngine: "ssml" | "text" | "browser" = "browser"
): {
  spokenIntro: string;
  silenceMarker: string;
  spokenResumption: string;
  totalDurationSeconds: number;
} {
  const pause = generateContemplativePause(type, language, durationSeconds);
  
  return {
    spokenIntro: pause.introduction,
    silenceMarker: getSilenceMarker(durationSeconds, ttsEngine),
    spokenResumption: pause.resumption || "",
    totalDurationSeconds: durationSeconds + 2, // Account for intro/resumption
  };
}

/**
 * Wrap content with a contemplative pause
 */
export function wrapWithPause(
  contentBefore: string,
  contentAfter: string,
  pauseType: PauseType,
  language: Language,
  durationSeconds: number = 7,
  ttsEngine: "ssml" | "text" | "browser" = "browser"
): string {
  const { spokenIntro, silenceMarker, spokenResumption } = generatePauseContent(
    pauseType,
    language,
    durationSeconds,
    ttsEngine
  );
  
  return `${contentBefore} ${spokenIntro} ${silenceMarker} ${spokenResumption} ${contentAfter}`;
}

/**
 * Generate a standalone pause segment
 */
export function generateStandalonePause(
  language: Language,
  context: "mid-tour" | "highlight" | "emotional" | "final" = "mid-tour",
  ttsEngine: "ssml" | "text" | "browser" = "browser"
): {
  type: PauseType;
  fullContent: string;
  durationSeconds: number;
} {
  let pauseType: PauseType;
  let duration: number;
  
  switch (context) {
    case "highlight":
      pauseType = Math.random() > 0.5 ? "looking" : "wonder";
      duration = 8;
      break;
    case "emotional":
      pauseType = "absorption";
      duration = 10;
      break;
    case "final":
      pauseType = "gratitude";
      duration = 7;
      break;
    case "mid-tour":
    default:
      pauseType = Math.random() > 0.5 ? "breathing" : "looking";
      duration = 5;
  }
  
  const { spokenIntro, silenceMarker, spokenResumption } = generatePauseContent(
    pauseType,
    language,
    duration,
    ttsEngine
  );
  
  return {
    type: pauseType,
    fullContent: `${spokenIntro} ${silenceMarker} ${spokenResumption}`,
    durationSeconds: duration,
  };
}

/**
 * Parse pause markers for playback
 */
export function parsePauseMarkers(content: string): {
  segments: Array<{ type: "speech" | "pause"; content: string; durationMs?: number }>;
} {
  const segments: Array<{ type: "speech" | "pause"; content: string; durationMs?: number }> = [];
  
  // Match [PAUSE:X] markers
  const pausePattern = /\[PAUSE:(\d+)\]/g;
  let lastIndex = 0;
  let match;
  
  while ((match = pausePattern.exec(content)) !== null) {
    // Add speech segment before pause
    if (match.index > lastIndex) {
      const speech = content.slice(lastIndex, match.index).trim();
      if (speech) {
        segments.push({ type: "speech", content: speech });
      }
    }
    
    // Add pause segment
    const seconds = parseInt(match[1], 10);
    segments.push({ 
      type: "pause", 
      content: "", 
      durationMs: seconds * 1000 
    });
    
    lastIndex = match.index + match[0].length;
  }
  
  // Add remaining speech
  if (lastIndex < content.length) {
    const speech = content.slice(lastIndex).trim();
    if (speech) {
      segments.push({ type: "speech", content: speech });
    }
  }
  
  return { segments };
}

/**
 * Micro-Quiz Moments — Gentle, Playful Knowledge Checks
 *
 * NOT school quizzes. These are playful "guess what?" moments that
 * make visitors feel clever rather than tested. The guide always
 * responds warmly regardless of whether the visitor got it right.
 *
 * Rules:
 *   - 1-2 per tour, never more
 *   - Always playful, never judgmental
 *   - Correct or not, the guide responds with genuine warmth
 *   - Questions connect to what the visitor has already seen
 *   - No multiple-choice format — free-form guessing is OK
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type QuizStyle =
  | "connection"   // Links two things the visitor has seen
  | "material"     // Guess what it's made of
  | "origin"       // Where/when was this made
  | "hidden-detail" // Spot something specific
  | "artist-intent"; // Why did the artist do X?

export interface MicroQuiz {
  id: string;
  style: QuizStyle;
  /** Setup — builds anticipation */
  setup: string;
  /** The hint the guide gives */
  hint: string;
  /** The correct answer */
  answer: string;
  /** Full reveal script (spoken after visitor responds) */
  revealScript: string;
  /** Warm response if visitor got it right */
  correctResponse: string;
  /** Warm response if visitor got it wrong */
  incorrectResponse: string;
  /** Reference to an earlier stop (if connection-style) */
  referencesStopIndex?: number;
  /** Spoken text for the entire sequence */
  fullSpokenSequence: string;
}

export interface MicroQuizState {
  quizzesShown: number;
  maxQuizzes: number;
  results: MicroQuizResult[];
  quizStopIndices: number[];
}

export interface MicroQuizResult {
  quizId: string;
  stopIndex: number;
  answeredCorrectly: boolean | null;
  timestamp: number;
}

// =============================================================================
// QUIZ TEMPLATES
// =============================================================================

const QUIZ_SETUPS: FullLanguageRecord<Record<QuizStyle, string[]>> = langRecord({
  en: {
    connection: [
      "Here's a fun one. This piece and the one we saw earlier share something in common. Can you guess what?",
      "Okay, I'll give you a challenge. Look at this piece. Now think back to {earlierStop}. What do they have in common?",
      "Quick test of your memory. Does anything about this remind you of something we saw earlier?",
    ],
    material: [
      "I'll give you a hint: this wasn't originally made of what you think. What do you think the original material was?",
      "Here's something interesting — this looks like one material, but it's actually something completely different. Any guesses?",
      "Pop quiz, no pressure. What do you think this is made of? You might be surprised.",
    ],
    origin: [
      "How old do you think this is? Take a guess. I'll give you the answer in a second.",
      "Without looking at the label — where do you think this was made? The answer might surprise you.",
      "Here's a question: this was made during a very specific historical moment. Can you guess what was happening in the world?",
    ],
    "hidden-detail": [
      "I see something in this piece that most visitors miss entirely. Can you find it? I'll give you a hint.",
      "There's a tiny detail hidden in this piece. The artist put it there on purpose. Ten seconds to find it.",
      "Here's a little game. Somewhere in this piece, the artist left a signature that isn't their name. Can you find it?",
    ],
    "artist-intent": [
      "Here's a question worth thinking about: why is this piece so small? The artist could have made it any size.",
      "The artist made one very deliberate choice here that changes everything. Can you spot what it is?",
      "Why do you think the artist chose to leave this unfinished? Because it was a choice, not an accident.",
    ],
  },
  es: {
    connection: [
      "Aquí va una divertida. Esta pieza y la que vimos antes tienen algo en común. ¿Pueden adivinar qué?",
      "Un desafío. Miren esta pieza. Ahora piensen en {earlierStop}. ¿Qué tienen en común?",
      "Prueba rápida de memoria. ¿Algo de esto les recuerda a algo que vimos antes?",
    ],
    material: [
      "Les doy una pista: esto no fue hecho originalmente del material que creen. ¿De qué creen que era?",
      "Algo interesante — parece un material, pero en realidad es otro completamente diferente.",
      "Cuestionario sorpresa, sin presión. ¿De qué creen que está hecho? Se van a sorprender.",
    ],
    origin: [
      "¿Qué tan viejo creen que es esto? Adivinen. Les doy la respuesta en un segundo.",
      "Sin mirar la etiqueta — ¿dónde creen que fue hecho?",
      "Una pregunta: esto fue hecho durante un momento histórico muy específico. ¿Pueden adivinar cuál?",
    ],
    "hidden-detail": [
      "Veo algo en esta pieza que la mayoría no nota. ¿Pueden encontrarlo? Les doy una pista.",
      "Hay un pequeño detalle escondido aquí. El artista lo puso a propósito. Diez segundos.",
      "Un juego. En algún lugar de esta pieza, el artista dejó una firma que no es su nombre.",
    ],
    "artist-intent": [
      "¿Por qué creen que esta pieza es tan pequeña? El artista podía hacerla de cualquier tamaño.",
      "El artista tomó una decisión muy deliberada que lo cambia todo. ¿Pueden ver cuál?",
      "¿Por qué creen que el artista eligió dejar esto sin terminar? Fue una elección, no un accidente.",
    ],
  },
  he: {
    connection: [
      "הנה אחת מהנה. ליצירה הזו וזו שראינו קודם יש משהו משותף. מצליחים לנחש מה?",
      "אתגר. תסתכלו על היצירה. עכשיו תחשבו על {earlierStop}. מה יש להם במשותף?",
      "מבחן זיכרון מהיר. משהו פה מזכיר לכם משהו שראינו קודם?",
    ],
    material: [
      "אני נותן לכם רמז: הדבר הזה לא נעשה במקור מהחומר שאתם חושבים. ממה לדעתכם?",
      "משהו מעניין — זה נראה כמו חומר אחד, אבל בפועל זה משהו אחר לגמרי.",
      "חידון הפתעה, בלי לחץ. ממה לדעתכם זה עשוי?",
    ],
    origin: [
      "מה לדעתכם הגיל של זה? תנחשו. אני נותן את התשובה עוד שנייה.",
      "בלי להסתכל על השלט — איפה לדעתכם זה נוצר?",
      "שאלה: זה נוצר ברגע היסטורי מאוד ספציפי. מצליחים לנחש מה קרה בעולם?",
    ],
    "hidden-detail": [
      "אני רואה משהו ביצירה שרוב המבקרים מפספסים. מצליחים למצוא? אני נותן רמז.",
      "יש פרט קטן מוסתר כאן. האמן שם אותו בכוונה. עשר שניות.",
      "משחק קטן. איפשהו ביצירה, האמן השאיר חתימה שהיא לא השם שלו.",
    ],
    "artist-intent": [
      "שאלה ששווה לחשוב עליה: למה היצירה כל כך קטנה? האמן יכול היה לעשות אותה בכל גודל.",
      "האמן עשה בחירה אחת מכוונת שמשנה הכל. מצליחים לראות מה?",
      "למה לדעתכם האמן בחר להשאיר את זה לא גמור? כי זו הייתה בחירה, לא תאונה.",
    ],
  },
});

// =============================================================================
// WARM RESPONSES — Never judgmental
// =============================================================================

const CORRECT_RESPONSES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Good eye! That's exactly it.",
    "You got it. Most people don't catch that.",
    "Nailed it. You've been paying attention.",
    "That's right. I'm impressed.",
    "Exactly. You're a natural at this.",
  ],
  es: [
    "¡Buen ojo! Eso es exactamente.",
    "Lo lograron. La mayoría no lo nota.",
    "¡Exacto! Han estado prestando atención.",
    "Así es. Estoy impresionado.",
    "Exactamente. Son naturales en esto.",
  ],
  he: [
    "עין טובה! זה בדיוק זה.",
    "נכון. רוב האנשים לא תופסים את זה.",
    "בול. שמתם לב.",
    "נכון. אני מתרשם.",
    "בדיוק. אתם טבעיים בזה.",
  ],
});

const INCORRECT_RESPONSES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Not quite, but that's actually an interesting thought because...",
    "Good guess! The real answer is even more surprising though.",
    "Close! Here's what's actually going on...",
    "I love that guess. The truth is a bit different, but your instinct tells me something about how you see art.",
    "Not what I was thinking, but honestly, your answer is more creative than the real one.",
  ],
  es: [
    "No exactamente, pero es un pensamiento interesante porque...",
    "¡Buena conjetura! Pero la respuesta real es aún más sorprendente.",
    "¡Cerca! Lo que realmente pasa es...",
    "Me encanta esa respuesta. La verdad es un poco diferente, pero su instinto me dice algo.",
    "No es lo que pensaba, pero honestamente, su respuesta es más creativa que la real.",
  ],
  he: [
    "לא בדיוק, אבל זו מחשבה מעניינת כי...",
    "ניחוש טוב! אבל התשובה האמיתית עוד יותר מפתיעה.",
    "קרוב! הנה מה שבאמת קורה...",
    "אני אוהב את הניחוש. האמת קצת שונה, אבל האינטואיציה שלכם מספרת לי משהו.",
    "לא מה שחשבתי, אבל בכנות, התשובה שלכם יותר יצירתית מהאמיתית.",
  ],
});

// =============================================================================
// STATE MANAGEMENT
// =============================================================================

export function createMicroQuizState(maxQuizzes: number = 2): MicroQuizState {
  return {
    quizzesShown: 0,
    maxQuizzes,
    results: [],
    quizStopIndices: [],
  };
}

// =============================================================================
// QUIZ GENERATION
// =============================================================================

/**
 * Should a quiz appear at this stop?
 * Max 1-2 per tour, never at first/last stop, spaced apart.
 */
export function shouldShowQuiz(
  state: MicroQuizState,
  stopIndex: number,
  totalStops: number,
): boolean {
  if (state.quizzesShown >= state.maxQuizzes) return false;
  if (stopIndex < 2 || stopIndex >= totalStops - 1) return false;

  if (state.quizStopIndices.length > 0) {
    const last = state.quizStopIndices[state.quizStopIndices.length - 1];
    if (stopIndex - last < 3) return false;
  }

  const targetPositions = state.maxQuizzes === 1
    ? [Math.floor(totalStops * 0.5)]
    : [Math.floor(totalStops * 0.35), Math.floor(totalStops * 0.7)];

  const nextTarget = targetPositions[state.quizzesShown] ?? targetPositions[0];
  return Math.abs(stopIndex - nextTarget) <= 1;
}

/**
 * Generate a micro-quiz for a stop.
 */
export function generateMicroQuiz(
  stopIndex: number,
  answer: string,
  style: QuizStyle,
  language: Language,
  earlierStopTitle?: string,
  earlierStopIndex?: number,
): MicroQuiz {
  const setups = QUIZ_SETUPS[language]?.[style] || QUIZ_SETUPS.en[style];
  const correctPool = CORRECT_RESPONSES[language] || CORRECT_RESPONSES.en;
  const incorrectPool = INCORRECT_RESPONSES[language] || INCORRECT_RESPONSES.en;

  let setup = setups[stopIndex % setups.length];
  if (earlierStopTitle) {
    setup = setup.replace("{earlierStop}", `"${earlierStopTitle}"`);
  }

  const hint = generateHint(answer, language);
  const correctResponse = correctPool[stopIndex % correctPool.length];
  const incorrectResponse = incorrectPool[stopIndex % incorrectPool.length];

  const revealScript = `${answer}. ${generateRevealColor(style, language)}`;

  const fullSpokenSequence = [
    setup,
    "...",
    hint,
    "...",
    revealScript,
  ].join(" ");

  return {
    id: `quiz-${stopIndex}-${style}`,
    style,
    setup,
    hint,
    answer,
    revealScript,
    correctResponse,
    incorrectResponse,
    referencesStopIndex: earlierStopIndex,
    fullSpokenSequence,
  };
}

function generateHint(answer: string, language: Language): string {
  const hints: FullLanguageRecord<string[]> = langRecord({
    en: [
      "I'll give you a hint...",
      "Here's a clue...",
      "Think about it for a second...",
    ],
    es: [
      "Les doy una pista...",
      "Aquí va una pista...",
      "Piénsenlo un segundo...",
    ],
    he: [
      "אני נותן לכם רמז...",
      "הנה רמז...",
      "תחשבו על זה שנייה...",
    ],
  });
  const pool = hints[language] || hints.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateRevealColor(style: QuizStyle, language: Language): string {
  const colors: FullLanguageRecord<Record<QuizStyle, string>> = langRecord({
    en: {
      connection: "The artist was obsessed with this theme throughout their career.",
      material: "The material choice was revolutionary for the time.",
      origin: "And that historical context changes how you see it, doesn't it?",
      "hidden-detail": "Once you see it, you can't unsee it.",
      "artist-intent": "Every choice an artist makes is a statement.",
    },
    es: {
      connection: "El artista estaba obsesionado con este tema durante toda su carrera.",
      material: "La elección del material fue revolucionaria para la época.",
      origin: "Y ese contexto histórico cambia cómo lo ven, ¿no?",
      "hidden-detail": "Una vez que lo ven, no pueden dejar de verlo.",
      "artist-intent": "Cada elección de un artista es una declaración.",
    },
    he: {
      connection: "האמן היה אובססיבי לגבי הנושא הזה לאורך כל הקריירה.",
      material: "בחירת החומר הייתה מהפכנית בזמנה.",
      origin: "וההקשר ההיסטורי הזה משנה את איך שאתם רואים את זה, נכון?",
      "hidden-detail": "ברגע שרואים את זה, אי אפשר להפסיק.",
      "artist-intent": "כל בחירה של אמן היא הצהרה.",
    },
  });
  return colors[language]?.[style] || colors.en[style];
}

/**
 * Record quiz response.
 */
export function recordQuizResult(
  state: MicroQuizState,
  quizId: string,
  stopIndex: number,
  correct: boolean,
): MicroQuizState {
  return {
    ...state,
    quizzesShown: state.quizzesShown + 1,
    quizStopIndices: [...state.quizStopIndices, stopIndex],
    results: [
      ...state.results,
      { quizId, stopIndex, answeredCorrectly: correct, timestamp: Date.now() },
    ],
  };
}

/**
 * Select the best quiz style for a stop based on its metadata.
 */
export function selectQuizStyle(
  hasEarlierConnection: boolean,
  hasMaterialInfo: boolean,
  hasDateInfo: boolean,
  hasHiddenDetail: boolean,
): QuizStyle {
  if (hasEarlierConnection) return "connection";
  if (hasMaterialInfo) return "material";
  if (hasHiddenDetail) return "hidden-detail";
  if (hasDateInfo) return "origin";
  return "artist-intent";
}

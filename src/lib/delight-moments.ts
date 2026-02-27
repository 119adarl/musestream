/**
 * Subtle Moments of Delight
 * Poetic lines, silence prompts, and reflective questions
 * that feel human and thoughtful, not gimmicky
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";

export type DelightMomentType = "poetic" | "silence" | "reflection";

export interface DelightMoment {
  type: DelightMomentType;
  content: string;
  pauseAfter?: number; // milliseconds to pause after speaking
}

/**
 * Determine if a delight moment should be included
 * Returns true with a low probability (5-10% chance)
 */
export function shouldIncludeDelightMoment(
  stopIndex: number,
  totalStops: number,
  isFirstStop: boolean,
  isLastStop: boolean
): boolean {
  // Never on first or last stop (too important)
  if (isFirstStop || isLastStop) return false;
  
  // Slightly higher chance in middle stops (where people are more relaxed)
  const isMiddleStop = stopIndex > 1 && stopIndex < totalStops - 2;
  const baseProbability = isMiddleStop ? 0.10 : 0.05;
  
  return Math.random() < baseProbability;
}

/**
 * Generate a poetic line based on context
 */
function generatePoeticLine(
  title: string,
  description: string,
  language: Language = "en"
): string | null {
  const text = `${title} ${description}`.toLowerCase();
  
  const poeticLines: FullLanguageRecord<string[]> = langRecord({
    en: [
      "There's something quietly profound about standing before a work that has outlived its creator.",
      "Art has a way of making time feel both infinite and fleeting.",
      "In this moment, you're part of a conversation that spans centuries.",
      "Sometimes the most powerful stories are the ones left untold.",
      "This piece holds a silence that speaks volumes.",
      "Every brushstroke here was a decision, every detail a choice.",
      "What you're seeing is someone's entire world, captured in stillness.",
    ],
    es: [
      "Hay algo profundamente silencioso en estar frente a una obra que ha sobrevivido a su creador.",
      "El arte tiene una forma de hacer que el tiempo se sienta infinito y efímero a la vez.",
      "En este momento, eres parte de una conversación que abarca siglos.",
      "A veces las historias más poderosas son las que quedan sin contar.",
      "Esta pieza guarda un silencio que habla volúmenes.",
      "Cada pincelada aquí fue una decisión, cada detalle una elección.",
      "Lo que estás viendo es el mundo entero de alguien, capturado en quietud.",
    ],
    he: [
      "יש משהו עמוק ושקט בלעמוד מול יצירה ששרדה את יוצרה.",
      "לאמנות יש דרך לגרום לזמן להרגיש גם אינסופי וגם חולף.",
      "ברגע זה, אתה חלק משיחה שמשתרעת על פני מאות שנים.",
      "לפעמים הסיפורים החזקים ביותר הם אלה שנשארים ללא מילים.",
      "היצירה הזו מחזיקה שקט שמדבר המונים.",
      "כל משיכת מכחול כאן הייתה החלטה, כל פרט היה בחירה.",
      "מה שאתה רואה הוא עולם שלם של מישהו, לכוד בדממה.",
    ],
  });

  // Context-aware selection
  if (text.includes("ancient") || text.includes("old") || text.includes("antiguo") || text.includes("עתיק")) {
    const contextLines: FullLanguageRecord<string> = langRecord({
      en: "This piece has seen entire generations pass. Imagine the stories it could tell.",
      es: "Esta pieza ha visto pasar generaciones enteras. Imagina las historias que podría contar.",
      he: "היצירה הזו ראתה דורות שלמים עוברים. דמיין את הסיפורים שהיא יכולה לספר.",
    });
    return contextLines[language];
  }

  if (text.includes("portrait") || text.includes("retrato") || text.includes("דיוקן")) {
    const contextLines: FullLanguageRecord<string> = langRecord({
      en: "Look into this person's eyes. What were they thinking in the moment this image was created?",
      es: "Mira a los ojos de esta persona. ¿Qué estaban pensando en el momento en que se creó esta imagen?",
      he: "הסתכל לתוך העיניים של האדם הזה. על מה הוא חשב ברגע שהתמונה הזו נוצרה?",
    });
    return contextLines[language];
  }

  if (text.includes("landscape") || text.includes("paisaje") || text.includes("נוף")) {
    const contextLines: FullLanguageRecord<string> = langRecord({
      en: "This place existed long before you did, and will exist long after.",
      es: "Este lugar existía mucho antes de que existieras, y seguirá existiendo mucho después.",
      he: "המקום הזה היה קיים הרבה לפני שנולדת, וימשיך להתקיים הרבה אחריך.",
    });
    return contextLines[language];
  }

  if (text.includes("sculpture") || text.includes("escultura") || text.includes("פסל")) {
    const contextLines: FullLanguageRecord<string> = langRecord({
      en: "Think of the hands that shaped this, the time it took, the patience it required.",
      es: "Piensa en las manos que dieron forma a esto, el tiempo que tomó, la paciencia que requirió.",
      he: "חשוב על הידיים שעיצבו את זה, על הזמן שזה לקח, על הסבלנות שזה דרש.",
    });
    return contextLines[language];
  }

  // Random poetic line if no specific match
  const options = poeticLines[language];
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Generate a silence prompt
 */
function generateSilencePrompt(
  title: string,
  language: Language = "en"
): string {
  const silencePrompts: FullLanguageRecord<string[]> = langRecord({
    en: [
      "Take a moment to just look.",
      "Pause here for a second.",
      "Let your eyes wander for a moment.",
      "Take this in quietly.",
      "Just... look.",
      "Give yourself a moment with this.",
    ],
    es: [
      "Tómate un momento para simplemente mirar.",
      "Pausa aquí por un segundo.",
      "Deja que tus ojos deambulen por un momento.",
      "Absorbe esto en silencio.",
      "Simplemente... mira.",
      "Date un momento con esto.",
    ],
    he: [
      "קח רגע פשוט להסתכל.",
      "עצור כאן לשנייה.",
      "תן לעיניים שלך לנדוד לרגע.",
      "קלוט את זה בשקט.",
      "פשוט... הסתכל.",
      "תן לעצמך רגע עם זה.",
    ],
  });

  const options = silencePrompts[language];
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Generate a reflective question
 */
function generateReflectiveQuestion(
  title: string,
  description: string,
  language: Language = "en"
): string | null {
  const text = `${title} ${description}`.toLowerCase();
  
  const reflectiveQuestions: FullLanguageRecord<string[]> = langRecord({
    en: [
      "What draws your eye first?",
      "What emotion does this evoke in you?",
      "If this piece could speak, what would it say?",
      "What do you think the artist was feeling when they created this?",
      "How does this make you feel?",
      "What story does this tell you?",
    ],
    es: [
      "¿Qué llama tu atención primero?",
      "¿Qué emoción te evoca esto?",
      "Si esta pieza pudiera hablar, ¿qué diría?",
      "¿Qué crees que sentía el artista cuando creó esto?",
      "¿Cómo te hace sentir esto?",
      "¿Qué historia te cuenta esto?",
    ],
    he: [
      "מה קודם כל מושך את עינך?",
      "איזו רגש זה מעורר בך?",
      "אם היצירה הזו יכלה לדבר, מה היא הייתה אומרת?",
      "מה לדעתך האמן הרגיש כשיצר את זה?",
      "איך זה גורם לך להרגיש?",
      "איזה סיפור זה מספר לך?",
    ],
  });

  // Context-aware questions
  if (text.includes("portrait") || text.includes("retrato") || text.includes("דיוקן")) {
    const contextQuestions: FullLanguageRecord<string> = langRecord({
      en: "What do you see in this person's expression?",
      es: "¿Qué ves en la expresión de esta persona?",
      he: "מה אתה רואה בהבעה של האדם הזה?",
    });
    return contextQuestions[language];
  }

  if (text.includes("color") || text.includes("צבע")) {
    const contextQuestions: FullLanguageRecord<string> = langRecord({
      en: "How do these colors affect you?",
      es: "¿Cómo te afectan estos colores?",
      he: "איך הצבעים האלה משפיעים עליך?",
    });
    return contextQuestions[language];
  }

  if (text.includes("light") || text.includes("luz") || text.includes("אור")) {
    const contextQuestions: FullLanguageRecord<string> = langRecord({
      en: "Notice how the light plays here. What does it tell you?",
      es: "Observa cómo la luz juega aquí. ¿Qué te dice?",
      he: "שים לב איך האור משחק כאן. מה זה אומר לך?",
    });
    return contextQuestions[language];
  }

  // Random reflective question
  const options = reflectiveQuestions[language];
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Generate a delight moment based on context
 */
export function generateDelightMoment(
  title: string,
  description: string,
  language: Language = "en",
  stopIndex: number,
  totalStops: number
): DelightMoment | null {
  // Determine which type of moment to use
  const momentType = Math.random();
  
  let content: string | null = null;
  let type: DelightMomentType;
  let pauseAfter: number | undefined;

  if (momentType < 0.4) {
    // 40% chance: Poetic line
    type = "poetic";
    content = generatePoeticLine(title, description, language);
  } else if (momentType < 0.7) {
    // 30% chance: Silence prompt
    type = "silence";
    content = generateSilencePrompt(title, language);
    pauseAfter = 3000; // 3 second pause after silence prompt
  } else {
    // 30% chance: Reflective question
    type = "reflection";
    content = generateReflectiveQuestion(title, description, language);
    pauseAfter = 2000; // 2 second pause after question
  }

  if (!content) return null;

  return {
    type,
    content,
    pauseAfter,
  };
}

/**
 * Format a delight moment for speech
 * Returns the formatted text and pause duration
 */
export function formatDelightMoment(
  moment: DelightMoment,
  language: Language = "en"
): { text: string; pauseAfter: number } {
  let text = moment.content;
  
  // Add gentle transitions based on type
  if (moment.type === "poetic") {
    // Poetic lines stand alone, no transition needed
    text = moment.content;
  } else if (moment.type === "silence") {
    // Silence prompts are gentle pauses
    text = moment.content;
  } else if (moment.type === "reflection") {
    // Reflective questions are gentle invitations
    const prefixes: FullLanguageRecord<string> = langRecord({
      en: "Consider this:",
      es: "Piénsalo:",
      he: "חשוב על זה:",
    });
    text = `${prefixes[language]} ${moment.content}`;
  }

  return {
    text,
    pauseAfter: moment.pauseAfter || 0,
  };
}

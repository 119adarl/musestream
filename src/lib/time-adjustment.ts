/**
 * Dynamic Time Adjustment System
 * Allows users to adjust remaining tour time without restarting
 * Provides gentle prompts and clear explanations of changes
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";

/**
 * Time adjustment types
 */
export type TimeAdjustmentType =
  | "extend"      // User has more time
  | "reduce"      // User has less time
  | "wrap-up"     // Finish soon
  | "keep-going"; // Continue as planned

/**
 * Tour adjustment result
 */
export interface TimeAdjustment {
  /** Type of adjustment */
  type: TimeAdjustmentType;
  /** Original stops remaining */
  originalStopsRemaining: number;
  /** New stops to include */
  adjustedStopsRemaining: number;
  /** Stops to skip (for reduce/wrap-up) */
  stopsToSkip: string[];
  /** Stops to add (for extend) */
  stopsToAdd: string[];
  /** Estimated new time remaining (minutes) */
  newTimeEstimate: number;
  /** Explanation for user */
  explanation: string;
  /** What will be included/excluded */
  summary: string;
}

/**
 * Stop priority for adjustment
 */
export interface StopPriority {
  id: string;
  title: string;
  priority: "must-see" | "recommended" | "optional" | "extra";
  estimatedMinutes: number;
  isHighlight: boolean;
}

/**
 * Get random item from array
 */
function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Gentle prompts for time check-ins
 */
const TIME_CHECK_PROMPTS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "How are we doing on time?",
    "Still feeling good about our pace?",
    "Want to keep going, or start wrapping up?",
    "We can take our time, or speed things up. Up to you.",
    "Got time for a few more, or should we head toward the end?",
  ],
  es: [
    "¿Cómo vamos de tiempo?",
    "¿Aún te sientes bien con el ritmo?",
    "¿Quieres seguir o empezar a terminar?",
    "Podemos tomarnos nuestro tiempo o acelerar. Tú decides.",
  ],
  he: [
    "איך אנחנו בזמן?",
    "עדיין מרגישים טוב עם הקצב?",
    "רוצים להמשיך או להתחיל לסיים?",
    "אנחנו יכולים לקחת את הזמן שלנו או להאיץ. הבחירה שלכם.",
  ],
});

/**
 * Time options prompts
 */
const TIME_OPTIONS: FullLanguageRecord<{ wrapUp: string; keepGoing: string; moreTime: string }> = langRecord({
  en: {
    wrapUp: "Let's wrap it up in about 10 minutes.",
    keepGoing: "I've got time. Let's keep going.",
    moreTime: "Actually, I have more time than I thought.",
  },
  es: {
    wrapUp: "Terminemos en unos 10 minutos.",
    keepGoing: "Tengo tiempo. Sigamos.",
    moreTime: "En realidad, tengo más tiempo del que pensaba.",
  },
  he: {
    wrapUp: "בואו נסיים בעוד כ-10 דקות.",
    keepGoing: "יש לי זמן. בואו נמשיך.",
    moreTime: "בעצם, יש לי יותר זמן ממה שחשבתי.",
  },
});

/**
 * Explanation templates for adjustments
 */
const ADJUSTMENT_EXPLANATIONS: Record<TimeAdjustmentType, FullLanguageRecord<string[]>> = langRecordMap({
  extend: langRecord({
    en: [
      "Great! Since we have more time, I can show you a few extra pieces.",
      "Wonderful! Let me add some stops that are well worth seeing.",
      "Perfect. There are a few more things I was hoping we'd have time for.",
    ],
    es: [
      "¡Genial! Como tenemos más tiempo, puedo mostrarte algunas piezas extra.",
      "¡Maravilloso! Déjame agregar algunas paradas que creo que te encantarán.",
    ],
    he: [
      "מעולה! כיוון שיש לנו יותר זמן, אני יכול להראות לך כמה יצירות נוספות.",
      "נפלא! תן לי להוסיף כמה תחנות שאני חושב שתאהב.",
    ],
  }),
  reduce: langRecord({
    en: [
      "No problem. Let's focus on the highlights from here.",
      "Got it. I'll take us to the best of what's left.",
      "Understood. We'll see the essentials and skip the rest.",
    ],
    es: [
      "No hay problema. Enfoquémonos en los destacados desde aquí.",
      "Entendido. Te llevaré a lo mejor de lo que queda.",
    ],
    he: [
      "אין בעיה. בואו נתמקד בעיקרים מכאן.",
      "הבנתי. אקח אותך לדברים הכי טובים שנותרו.",
    ],
  }),
  "wrap-up": {
    en: [
      "Okay, let's head toward a nice ending.",
      "We'll wrap up with something memorable.",
      "Let me take you to one last special piece.",
    ],
    es: [
      "Está bien, vamos hacia un buen final.",
      "Terminaremos con algo memorable.",
    ],
    he: [
      "אוקיי, בואו נתקדם לסיום יפה.",
      "נסיים עם משהו בלתי נשכח.",
    ],
  },
  "keep-going": {
    en: [
      "Let's keep exploring.",
      "Onward we go.",
      "There's more to see.",
    ],
    es: [
      "Sigamos explorando.",
      "Continuemos.",
    ],
    he: [
      "בואו נמשיך לחקור.",
      "קדימה אנחנו הולכים.",
    ],
  },
});

/**
 * Summary templates for what will change
 */
const SUMMARY_TEMPLATES: FullLanguageRecord<{
  skipping: string;
  adding: string;
  focusing: string;
  including: string;
}> = langRecord({
  en: {
    skipping: "We'll skip {count} stops to save time.",
    adding: "I'm adding {count} extra stops you'll enjoy.",
    focusing: "We're focusing on the {count} must-sees.",
    including: "Now including {count} bonus pieces.",
  },
  es: {
    skipping: "Saltaremos {count} paradas para ahorrar tiempo.",
    adding: "Estoy agregando {count} paradas extra que disfrutarás.",
    focusing: "Nos enfocamos en las {count} imperdibles.",
    including: "Ahora incluimos {count} piezas extra.",
  },
  he: {
    skipping: "נדלג על {count} תחנות כדי לחסוך זמן.",
    adding: "מוסיף {count} תחנות נוספות שתהנה מהן.",
    focusing: "מתמקדים ב-{count} החובה.",
    including: "עכשיו כולל {count} יצירות בונוס.",
  },
});

/**
 * Get a time check-in prompt
 */
export function getTimeCheckPrompt(language: Language): string {
  return randomFrom(TIME_CHECK_PROMPTS[language]);
}

/**
 * Get time adjustment options
 */
export function getTimeOptions(language: Language): { wrapUp: string; keepGoing: string; moreTime: string } {
  return TIME_OPTIONS[language];
}

/**
 * Calculate time adjustment based on user choice
 */
export function calculateTimeAdjustment(
  adjustmentType: TimeAdjustmentType,
  remainingStops: StopPriority[],
  extraStops: StopPriority[] = [],
  targetMinutes: number = 10,
  language: Language = "en"
): TimeAdjustment {
  let stopsToKeep: StopPriority[] = [];
  let stopsToSkip: string[] = [];
  let stopsToAdd: string[] = [];
  let explanation = "";
  let summary = "";

  switch (adjustmentType) {
    case "extend": {
      // Add extra stops
      stopsToKeep = [...remainingStops];
      const extraToAdd = extraStops.filter(s => s.priority !== "extra").slice(0, 3);
      stopsToAdd = extraToAdd.map(s => s.title);
      stopsToKeep = [...stopsToKeep, ...extraToAdd];
      explanation = randomFrom(ADJUSTMENT_EXPLANATIONS.extend[language]);
      if (stopsToAdd.length > 0) {
        summary = SUMMARY_TEMPLATES[language].adding.replace("{count}", stopsToAdd.length.toString());
      }
      break;
    }

    case "reduce": {
      // Keep only must-see and some recommended
      const mustSees = remainingStops.filter(s => s.priority === "must-see" || s.isHighlight);
      const recommended = remainingStops.filter(s => s.priority === "recommended" && !s.isHighlight);
      
      // Calculate how many stops fit in target time
      let timeRemaining = targetMinutes;
      stopsToKeep = [...mustSees];
      
      for (const stop of recommended) {
        if (timeRemaining >= stop.estimatedMinutes) {
          stopsToKeep.push(stop);
          timeRemaining -= stop.estimatedMinutes;
        }
      }
      
      stopsToSkip = remainingStops
        .filter(s => !stopsToKeep.find(k => k.id === s.id))
        .map(s => s.title);
      
      explanation = randomFrom(ADJUSTMENT_EXPLANATIONS.reduce[language]);
      if (stopsToSkip.length > 0) {
        summary = SUMMARY_TEMPLATES[language].skipping.replace("{count}", stopsToSkip.length.toString());
      }
      break;
    }

    case "wrap-up": {
      // Keep only 1-2 must-sees for a quick ending
      const mustSees = remainingStops.filter(s => s.priority === "must-see" || s.isHighlight);
      stopsToKeep = mustSees.slice(0, 2);
      
      if (stopsToKeep.length === 0 && remainingStops.length > 0) {
        // At least end with one stop
        stopsToKeep = [remainingStops[0]];
      }
      
      stopsToSkip = remainingStops
        .filter(s => !stopsToKeep.find(k => k.id === s.id))
        .map(s => s.title);
      
      explanation = randomFrom(ADJUSTMENT_EXPLANATIONS["wrap-up"][language]);
      summary = SUMMARY_TEMPLATES[language].focusing.replace("{count}", stopsToKeep.length.toString());
      break;
    }

    case "keep-going":
    default: {
      stopsToKeep = [...remainingStops];
      explanation = randomFrom(ADJUSTMENT_EXPLANATIONS["keep-going"][language]);
      break;
    }
  }

  const newTimeEstimate = stopsToKeep.reduce((sum, s) => sum + s.estimatedMinutes, 0);

  return {
    type: adjustmentType,
    originalStopsRemaining: remainingStops.length,
    adjustedStopsRemaining: stopsToKeep.length,
    stopsToSkip,
    stopsToAdd,
    newTimeEstimate,
    explanation,
    summary,
  };
}

/**
 * Generate a natural language description of the adjustment
 */
export function describeAdjustment(
  adjustment: TimeAdjustment,
  language: Language
): string {
  const parts: string[] = [];
  
  parts.push(adjustment.explanation);
  
  if (adjustment.summary) {
    parts.push(adjustment.summary);
  }
  
  // Add time estimate
  const timeEstimates: FullLanguageRecord<string> = langRecord({
    en: `About ${adjustment.newTimeEstimate} minutes left from here.`,
    es: `Unos ${adjustment.newTimeEstimate} minutos desde aquí.`,
    he: `כ-${adjustment.newTimeEstimate} דקות מכאן.`,
  });
  
  if (adjustment.newTimeEstimate > 0) {
    parts.push(timeEstimates[language]);
  }
  
  return parts.join(" ");
}

/**
 * Generate a confirmation after adjustment
 */
export function getAdjustmentConfirmation(
  adjustment: TimeAdjustment,
  language: Language
): string {
  const confirmations: Record<TimeAdjustmentType, FullLanguageRecord<string[]>> = langRecordMap({
    extend: langRecord({
      en: [
        "Great, we've got more to explore now.",
        "I've added a few more stops. You'll like these.",
      ],
      es: [
        "Genial, tenemos más para explorar ahora.",
        "He agregado algunas paradas más. Te gustarán.",
      ],
      he: [
        "מעולה, יש לנו עוד מה לחקור עכשיו.",
        "הוספתי עוד כמה תחנות. תאהב אותן.",
      ],
    }),
    reduce: langRecord({
      en: [
        "All set. We'll hit the highlights from here.",
        "Done. I've streamlined the rest of our tour.",
      ],
      es: [
        "Listo. Veremos los destacados desde aquí.",
        "Hecho. He simplificado el resto del tour.",
      ],
      he: [
        "מסודר. נעבור על העיקרים מכאן.",
        "בוצע. פישטתי את שאר הסיור.",
      ],
    }),
    "wrap-up": {
      en: [
        "Let's finish strong with one more special piece.",
        "Heading to the finale.",
      ],
      es: [
        "Terminemos fuerte con una pieza especial más.",
        "Hacia el final.",
      ],
      he: [
        "בואו נסיים חזק עם עוד יצירה מיוחדת.",
        "לקראת הסיום.",
      ],
    },
    "keep-going": {
      en: [
        "Sounds good. Let's continue.",
        "Perfect, we're on track.",
      ],
      es: [
        "Suena bien. Continuemos.",
        "Perfecto, vamos bien.",
      ],
      he: [
        "נשמע טוב. בואו נמשיך.",
        "מושלם, אנחנו בכיוון.",
      ],
    },
  });

  return randomFrom(confirmations[adjustment.type][language]);
}

/**
 * Should we offer a time check-in at this point?
 */
export function shouldOfferTimeCheck(
  currentStopIndex: number,
  totalStops: number,
  minutesElapsed: number,
  lastTimeCheckIndex: number
): boolean {
  // Don't check too early or too late
  if (currentStopIndex < 3 || currentStopIndex >= totalStops - 2) {
    return false;
  }
  
  // Check roughly at the midpoint or if it's been a while
  const isNearMidpoint = currentStopIndex === Math.floor(totalStops / 2);
  const isNearThreeQuarters = currentStopIndex === Math.floor(totalStops * 0.75);
  
  // Don't check if we recently checked
  const stopsSinceLastCheck = currentStopIndex - lastTimeCheckIndex;
  if (stopsSinceLastCheck < 4) {
    return false;
  }
  
  // Check at natural points
  if (isNearMidpoint || isNearThreeQuarters) {
    return true;
  }
  
  // Random chance if it's been long enough
  return minutesElapsed > 30 && stopsSinceLastCheck >= 5 && Math.random() < 0.2;
}

/**
 * Generate a time remaining estimate message
 */
export function getTimeRemainingMessage(
  stopsRemaining: number,
  estimatedMinutes: number,
  language: Language
): string {
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `About ${stopsRemaining} more stops, roughly ${estimatedMinutes} minutes.`,
      `We have ${stopsRemaining} stops left, maybe ${estimatedMinutes} more minutes.`,
      `${stopsRemaining} to go. Should be about ${estimatedMinutes} minutes.`,
    ],
    es: [
      `Unas ${stopsRemaining} paradas más, aproximadamente ${estimatedMinutes} minutos.`,
      `Nos quedan ${stopsRemaining} paradas, tal vez ${estimatedMinutes} minutos más.`,
    ],
    he: [
      `עוד כ-${stopsRemaining} תחנות, בערך ${estimatedMinutes} דקות.`,
      `נשארו לנו ${stopsRemaining} תחנות, אולי עוד ${estimatedMinutes} דקות.`,
    ],
  });

  return randomFrom(templates[language]);
}

/**
 * Generate a "running out of time" warning
 */
export function getTimeWarning(
  minutesRemaining: number,
  language: Language
): string {
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `Just a heads up — we're at about ${minutesRemaining} minutes. Want to keep going or wrap up?`,
      `We've been at this for a while. Still feeling good, or should we start wrapping up?`,
      `Checking in — ready to continue, or should we find a good stopping point?`,
    ],
    es: [
      `Solo un aviso — estamos en unos ${minutesRemaining} minutos. ¿Seguimos o terminamos?`,
      `Llevamos un rato. ¿Aún te sientes bien o empezamos a terminar?`,
    ],
    he: [
      `רק עדכון — אנחנו בערך ב-${minutesRemaining} דקות. רוצים להמשיך או לסיים?`,
      `אנחנו בזה כבר זמן מה. עדיין מרגישים טוב או נתחיל לסיים?`,
    ],
  });

  return randomFrom(templates[language]);
}

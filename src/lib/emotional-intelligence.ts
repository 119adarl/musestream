/**
 * Emotional Intelligence System
 * Makes the guide emotionally aware and responsive
 * Detects user emotions and responds naturally
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";

/**
 * Detectable emotional states
 */
export type EmotionalState =
  | "energized"     // Moving fast, asking questions
  | "curious"       // Asking many questions, lingering
  | "fatigued"      // Slowing down, skipping
  | "overwhelmed"   // Quick skips, short attention
  | "moved"         // Long pauses, emotional content
  | "excited"       // Rapid engagement, positive signals
  | "contemplative" // Long silences, reflective
  | "neutral";      // Default state

/**
 * Behavioral signals that indicate emotions
 */
export interface EmotionalSignals {
  /** Time spent at recent stops (ratio to expected) */
  stopTimeRatios: number[];
  /** Questions asked recently */
  questionsAsked: number;
  /** Stops skipped recently */
  stopsSkipped: number;
  /** Pauses taken */
  pausesTaken: number;
  /** Favorites added */
  favoritesAdded: number;
  /** Content depth requested */
  deepContentRequested: number;
  /** Time since last interaction */
  timeSinceLastInteraction: number;
}

/**
 * Emotional response from the guide
 */
export interface EmotionalResponse {
  /** The acknowledgment phrase */
  acknowledgment: string;
  /** Suggested action */
  suggestion: string;
  /** Combined spoken response */
  spoken: string;
  /** Should we slow down? */
  shouldSlowDown: boolean;
  /** Should we speed up? */
  shouldSpeedUp: boolean;
  /** Should we offer a break? */
  shouldOfferBreak: boolean;
}

/**
 * Emotional acknowledgments by state
 */
const EMOTIONAL_ACKNOWLEDGMENTS: Record<EmotionalState, FullLanguageRecord<string[]>> = langRecordMap({
  energized: langRecord({
    en: [
      "I can feel your energy! Love it.",
      "You're really into this. I like that.",
      "Your enthusiasm is contagious.",
      "I can tell you're excited. Me too!",
      "You've got a great pace going.",
    ],
    es: [
      "¡Puedo sentir tu energía! Me encanta.",
      "Realmente estás metido en esto. Me gusta.",
      "Tu entusiasmo es contagioso.",
    ],
    he: [
      "אני מרגיש את האנרגיה שלך! אוהב את זה.",
      "אתה באמת בעניין. אני אוהב את זה.",
      "ההתלהבות שלך מדבקת.",
    ],
  }),
  curious: langRecord({
    en: [
      "I love that you're asking questions.",
      "Your curiosity is wonderful.",
      "Those are great questions. Keep them coming.",
      "I can tell you really want to understand this.",
      "You're digging deep. I appreciate that.",
    ],
    es: [
      "Me encanta que estés haciendo preguntas.",
      "Tu curiosidad es maravillosa.",
      "Esas son muy buenas preguntas.",
    ],
    he: [
      "אני אוהב שאתה שואל שאלות.",
      "הסקרנות שלך נפלאה.",
      "אלו שאלות מעולות. תמשיך לשאול.",
    ],
  }),
  fatigued: langRecord({
    en: [
      "Let's slow down for a bit.",
      "I sense you might need a moment.",
      "We've covered a lot. No need to rush.",
      "It's okay to take it easy.",
      "Museums can be tiring. Let's breathe.",
      "Maybe we should pace ourselves a bit.",
    ],
    es: [
      "Vamos más despacio por un momento.",
      "Siento que podrías necesitar un momento.",
      "Hemos cubierto mucho. No hay prisa.",
      "Está bien tomarlo con calma.",
    ],
    he: [
      "בואו נאט קצת.",
      "אני מרגיש שאולי אתה צריך רגע.",
      "כיסינו הרבה. אין צורך למהר.",
      "זה בסדר לקחת את זה בקלות.",
    ],
  }),
  overwhelmed: langRecord({
    en: [
      "There's a lot here. Let's focus on just a few things.",
      "We don't have to see everything.",
      "Quality over quantity. Let's slow down.",
      "It's okay to be selective.",
      "Let's just enjoy what's right in front of us.",
    ],
    es: [
      "Hay mucho aquí. Enfoquémonos en algunas cosas.",
      "No tenemos que ver todo.",
      "Calidad sobre cantidad. Vamos más despacio.",
    ],
    he: [
      "יש פה הרבה. בואו נתמקד בכמה דברים.",
      "אנחנו לא חייבים לראות הכל.",
      "איכות על פני כמות. בואו נאט.",
    ],
  }),
  moved: langRecord({
    en: [
      "This one touched you, didn't it?",
      "Take your time. Some things need a moment.",
      "I understand. Art can do that.",
      "It's okay to feel something here.",
      "This one stays with people. I get it.",
    ],
    es: [
      "Este te tocó, ¿verdad?",
      "Toma tu tiempo. Algunas cosas necesitan un momento.",
      "Entiendo. El arte puede hacer eso.",
    ],
    he: [
      "זה נגע בך, נכון?",
      "קח את הזמן שלך. יש דברים שצריכים רגע.",
      "אני מבין. אמנות יכולה לעשות את זה.",
    ],
  }),
  excited: langRecord({
    en: [
      "This seems to be sparking something—let's stay here.",
      "I can tell this one's hitting different.",
      "You're really connecting with this. I love seeing that.",
      "Something about this is speaking to you.",
      "Let's explore this one more. You're clearly feeling it.",
    ],
    es: [
      "Esto parece estar despertando algo—quedémonos aquí.",
      "Puedo ver que este te está llegando diferente.",
      "Realmente estás conectando con esto.",
    ],
    he: [
      "זה נראה שמדליק משהו — בואו נישאר כאן.",
      "אני רואה שזה פוגע אחרת.",
      "אתה באמת מתחבר לזה. אני אוהב לראות את זה.",
    ],
  }),
  contemplative: langRecord({
    en: [
      "I'll give you a moment with your thoughts.",
      "Take all the time you need.",
      "Sometimes the quiet says more.",
      "I'll be here when you're ready.",
      "The silence is part of it.",
    ],
    es: [
      "Te daré un momento con tus pensamientos.",
      "Toma todo el tiempo que necesites.",
      "A veces el silencio dice más.",
    ],
    he: [
      "אתן לך רגע עם המחשבות שלך.",
      "קח את כל הזמן שאתה צריך.",
      "לפעמים השקט אומר יותר.",
    ],
  }),
  neutral: langRecord({
    en: [
      "Let's keep going.",
      "Ready for the next one?",
      "Onward we go.",
    ],
    es: [
      "Sigamos adelante.",
      "¿Listo para el siguiente?",
    ],
    he: [
      "בואו נמשיך.",
      "מוכן לבא?",
    ],
  }),
});

/**
 * Suggestions based on emotional state
 */
const EMOTIONAL_SUGGESTIONS: Record<EmotionalState, FullLanguageRecord<string[]>> = langRecordMap({
  energized: langRecord({
    en: [
      "Want to keep this pace?",
      "There's more great stuff ahead.",
      "Let's keep that momentum going.",
    ],
    es: [
      "¿Quieres mantener este ritmo?",
      "Hay más cosas geniales adelante.",
    ],
    he: [
      "רוצה לשמור על הקצב הזה?",
      "יש עוד דברים מעולים קדימה.",
    ],
  }),
  curious: langRecord({
    en: [
      "Should I go deeper on this?",
      "Want me to tell you more?",
      "There's a lot more I could share here.",
    ],
    es: [
      "¿Quieres que profundice en esto?",
      "¿Quieres que te cuente más?",
    ],
    he: [
      "רוצה שאעמיק בזה?",
      "רוצה שאספר לך עוד?",
    ],
  }),
  fatigued: langRecord({
    en: [
      "Want to find a place to sit?",
      "Should we take a short break?",
      "We can always come back to the rest.",
      "The café isn't far if you need a rest.",
    ],
    es: [
      "¿Quieres encontrar un lugar para sentarte?",
      "¿Deberíamos tomar un breve descanso?",
    ],
    he: [
      "רוצה למצוא מקום לשבת?",
      "נלקח הפסקה קצרה?",
    ],
  }),
  overwhelmed: langRecord({
    en: [
      "Want me to pick the highlights from here?",
      "I can simplify the rest of our tour.",
      "Let's just see three more, then call it?",
    ],
    es: [
      "¿Quieres que elija los destacados de aquí?",
      "Puedo simplificar el resto del tour.",
    ],
    he: [
      "רוצה שאבחר את הדברים הכי טובים מכאן?",
      "אני יכול לפשט את שאר הסיור.",
    ],
  }),
  moved: langRecord({
    en: [
      "We can stay here as long as you like.",
      "There's no hurry to move on.",
      "Would you like to know more about this one?",
    ],
    es: [
      "Podemos quedarnos aquí todo el tiempo que quieras.",
      "No hay prisa para seguir.",
    ],
    he: [
      "אנחנו יכולים להישאר כאן כמה שתרצה.",
      "אין מהירות להמשיך.",
    ],
  }),
  excited: langRecord({
    en: [
      "Want to spend more time here?",
      "Should I tell you the full story?",
      "There's more to discover if you're interested.",
    ],
    es: [
      "¿Quieres pasar más tiempo aquí?",
      "¿Quieres que te cuente la historia completa?",
    ],
    he: [
      "רוצה לבלות עוד זמן כאן?",
      "רוצה שאספר לך את כל הסיפור?",
    ],
  }),
  contemplative: langRecord({
    en: [
      "Let me know when you're ready.",
      "I'm here whenever.",
      "Just say the word.",
    ],
    es: [
      "Avísame cuando estés listo.",
      "Estoy aquí cuando quieras.",
    ],
    he: [
      "תגיד לי כשאתה מוכן.",
      "אני כאן מתי שתרצה.",
    ],
  }),
  neutral: langRecord({
    en: [
      "",
    ],
    es: [
      "",
    ],
    he: [
      "",
    ],
  }),
});

/**
 * Gentle check-in phrases
 */
const CHECK_IN_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "How are you feeling so far?",
    "Doing okay?",
    "Still with me?",
    "How's the pace feeling?",
    "Need anything?",
    "All good?",
    "Taking it all in?",
    "How are you holding up?",
    "Enjoying yourself?",
    "Everything making sense?",
  ],
  es: [
    "¿Cómo te sientes hasta ahora?",
    "¿Todo bien?",
    "¿Sigues conmigo?",
    "¿Cómo se siente el ritmo?",
    "¿Necesitas algo?",
    "¿Disfrutando?",
  ],
  he: [
    "איך אתה מרגיש עד עכשיו?",
    "הכל בסדר?",
    "עדיין איתי?",
    "איך מרגיש הקצב?",
    "צריך משהו?",
    "נהנה?",
  ],
});

/**
 * Break offer phrases
 */
const BREAK_OFFERS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "There's a nice spot to sit just ahead.",
    "The café here is pretty good, just saying.",
    "Museums have benches for a reason. Use them.",
    "Want to grab some water? I'll wait.",
    "No shame in taking a breather.",
    "Your feet might appreciate a short rest.",
  ],
  es: [
    "Hay un buen lugar para sentarse más adelante.",
    "La cafetería aquí es bastante buena, solo digo.",
    "Los museos tienen bancos por una razón. Úsalos.",
  ],
  he: [
    "יש מקום נחמד לשבת ממש קדימה.",
    "הקפה כאן די טוב, רק אומר.",
    "למוזיאונים יש ספסלים מסיבה. תשתמש בהם.",
  ],
});

/**
 * Energy boost phrases (when user seems to be picking up)
 */
const ENERGY_BOOST: FullLanguageRecord<string[]> = langRecord({
  en: [
    "That's the spirit!",
    "Now we're talking!",
    "I like where this is going.",
    "There we go!",
    "That's what I like to see.",
  ],
  es: [
    "¡Ese es el espíritu!",
    "¡Ahora sí!",
    "Me gusta a dónde va esto.",
  ],
  he: [
    "זו הרוח!",
    "עכשיו אנחנו מדברים!",
    "אני אוהב לאן זה הולך.",
  ],
});

/**
 * Get random item from array
 */
function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Detect emotional state from behavioral signals
 */
export function detectEmotionalState(signals: EmotionalSignals): EmotionalState {
  const recentTimes = signals.stopTimeRatios.slice(-3);
  const avgTimeRatio = recentTimes.length > 0 
    ? recentTimes.reduce((a, b) => a + b, 0) / recentTimes.length 
    : 1;
  
  // High question rate = curious
  if (signals.questionsAsked >= 3) {
    return "curious";
  }
  
  // Many skips = overwhelmed
  if (signals.stopsSkipped >= 3) {
    return "overwhelmed";
  }
  
  // Very short times + skips = fatigued
  if (avgTimeRatio < 0.4 && signals.stopsSkipped >= 1) {
    return "fatigued";
  }
  
  // Very long times = could be moved or contemplative
  if (avgTimeRatio > 2.0) {
    // If they added favorites = moved/excited
    if (signals.favoritesAdded > 0) {
      return "moved";
    }
    // Long silence = contemplative
    if (signals.pausesTaken > 0 || signals.timeSinceLastInteraction > 30000) {
      return "contemplative";
    }
    return "moved";
  }
  
  // Fast pace + questions = energized
  if (avgTimeRatio > 0.8 && avgTimeRatio < 1.3 && signals.questionsAsked >= 1) {
    return "energized";
  }
  
  // Quick engagement + favorites = excited
  if (signals.favoritesAdded > 0 && avgTimeRatio > 0.7) {
    return "excited";
  }
  
  // Requested deep content = curious
  if (signals.deepContentRequested > 0) {
    return "curious";
  }
  
  // Default
  return "neutral";
}

/**
 * Generate emotional response
 */
export function generateEmotionalResponse(
  state: EmotionalState,
  language: Language
): EmotionalResponse {
  const acknowledgment = randomFrom(EMOTIONAL_ACKNOWLEDGMENTS[state][language]);
  const suggestion = randomFrom(EMOTIONAL_SUGGESTIONS[state][language]) || "";
  
  const spoken = suggestion 
    ? `${acknowledgment}... ${suggestion}`
    : acknowledgment;
  
  return {
    acknowledgment,
    suggestion,
    spoken,
    shouldSlowDown: state === "fatigued" || state === "overwhelmed" || state === "contemplative",
    shouldSpeedUp: state === "energized",
    shouldOfferBreak: state === "fatigued",
  };
}

/**
 * Get a check-in phrase
 */
export function getCheckInPhrase(language: Language): string {
  return randomFrom(CHECK_IN_PHRASES[language]);
}

/**
 * Get a break offer
 */
export function getBreakOffer(language: Language): string {
  return randomFrom(BREAK_OFFERS[language]);
}

/**
 * Get an energy boost phrase
 */
export function getEnergyBoost(language: Language): string {
  return randomFrom(ENERGY_BOOST[language]);
}

/**
 * Should we do a check-in at this stop?
 */
export function shouldCheckIn(
  stopIndex: number,
  totalStops: number,
  lastCheckInStop: number
): boolean {
  // Check in roughly every 4-5 stops
  const stopsSinceLastCheckIn = stopIndex - lastCheckInStop;
  if (stopsSinceLastCheckIn < 4) return false;
  
  // More likely to check in at 1/3 and 2/3 through
  const progress = stopIndex / totalStops;
  if ((progress > 0.3 && progress < 0.4) || (progress > 0.6 && progress < 0.7)) {
    return true;
  }
  
  // Random chance otherwise
  return Math.random() < 0.15;
}

/**
 * Generate a contextual check-in (based on what just happened)
 */
export function generateContextualCheckIn(
  state: EmotionalState,
  stopIndex: number,
  totalStops: number,
  language: Language
): string {
  const progress = stopIndex / totalStops;
  
  // Different check-ins based on context
  if (progress < 0.3) {
    // Early in tour
    const early: FullLanguageRecord<string[]> = langRecord({
      en: ["Getting the hang of it?", "How's the tour feeling so far?", "Settling in okay?"],
      es: ["¿Le estás agarrando el truco?", "¿Cómo se siente el tour hasta ahora?"],
      he: ["נכנס לעניינים?", "איך מרגיש הסיור עד עכשיו?"],
    });
    return randomFrom(early[language]);
  } else if (progress > 0.7) {
    // Near end
    const late: FullLanguageRecord<string[]> = langRecord({
      en: ["Still going strong?", "Almost there! How are you doing?", "Holding up okay?"],
      es: ["¿Todavía con fuerza?", "¡Casi llegamos! ¿Cómo vas?"],
      he: ["עדיין חזק?", "כמעט שם! איך אתה?"],
    });
    return randomFrom(late[language]);
  }
  
  // Mid-tour: use emotional state
  if (state === "fatigued" || state === "overwhelmed") {
    return getBreakOffer(language);
  }
  
  // Default check-in
  return getCheckInPhrase(language);
}

/**
 * Generate a transition with emotional awareness
 */
export function generateEmotionalTransition(
  state: EmotionalState,
  language: Language,
  isToHighlight: boolean = false
): string {
  // If moving to highlight and user is energized/excited
  if (isToHighlight && (state === "energized" || state === "excited")) {
    const excitedTransitions: FullLanguageRecord<string[]> = langRecord({
      en: [
        "Okay, you're going to love this next one.",
        "Ready for something really special?",
        "The next one is a big deal. Let's go.",
      ],
      es: [
        "Bien, te va a encantar el siguiente.",
        "¿Listo para algo realmente especial?",
      ],
      he: [
        "אוקיי, אתה הולך לאהוב את הבא.",
        "מוכן למשהו באמת מיוחד?",
      ],
    });
    return randomFrom(excitedTransitions[language]);
  }
  
  // If fatigued, gentle transition
  if (state === "fatigued") {
    const gentleTransitions: FullLanguageRecord<string[]> = langRecord({
      en: [
        "When you're ready, there's just one more I want to show you.",
        "Take your time. The next one is worth it.",
        "No rush. Let me know when you're ready to continue.",
      ],
      es: [
        "Cuando estés listo, solo hay uno más que quiero mostrarte.",
        "Toma tu tiempo. El siguiente vale la pena.",
      ],
      he: [
        "כשתהיה מוכן, יש עוד אחד שאני רוצה להראות לך.",
        "קח את הזמן שלך. הבא שווה את זה.",
      ],
    });
    return randomFrom(gentleTransitions[language]);
  }
  
  // Default transitions based on state
  const response = generateEmotionalResponse(state, language);
  return response.suggestion || getCheckInPhrase(language);
}

/**
 * Respond to a detected mood shift
 */
export function respondToMoodShift(
  previousState: EmotionalState,
  currentState: EmotionalState,
  language: Language
): string | null {
  // Only respond if there's a significant shift
  if (previousState === currentState) return null;
  
  // Positive shifts
  if ((previousState === "fatigued" || previousState === "overwhelmed") && 
      (currentState === "energized" || currentState === "excited" || currentState === "curious")) {
    return getEnergyBoost(language);
  }
  
  // Negative shifts - acknowledge gently
  if ((previousState === "energized" || previousState === "excited") && 
      (currentState === "fatigued" || currentState === "overwhelmed")) {
    const gentleAcknowledge: FullLanguageRecord<string[]> = langRecord({
      en: ["I noticed we're slowing down. That's totally fine.", "Let's take it easier from here."],
      es: ["Noté que estamos más lentos. Está bien.", "Vamos más tranquilos de aquí."],
      he: ["שמתי לב שאנחנו מאטים. זה בסדר גמור.", "בואו ניקח את זה יותר בקלות מכאן."],
    });
    return randomFrom(gentleAcknowledge[language]);
  }
  
  // Shift to moved/contemplative - give space
  if (currentState === "moved" || currentState === "contemplative") {
    const giveSpace: FullLanguageRecord<string[]> = langRecord({
      en: ["I'll give you a moment.", "Take all the time you need."],
      es: ["Te daré un momento.", "Toma todo el tiempo que necesites."],
      he: ["אתן לך רגע.", "קח את כל הזמן שאתה צריך."],
    });
    return randomFrom(giveSpace[language]);
  }
  
  return null;
}

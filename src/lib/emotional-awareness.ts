import type { Language } from "./i18n/languages";
/**
 * Emotional awareness system for the guide
 * Detects user emotional state from behavior patterns
 */

export type EmotionalState = "neutral" | "bored" | "curious" | "reflective" | "tired" | "engaged" | "contemplative" | "energized" | "fatigued" | "overwhelmed" | "moved" | "excited";

export interface EmotionalSignals {
  /** Number of stops skipped in quick succession */
  rapidSkips: number;
  /** Number of questions asked recently */
  recentQuestions: number;
  /** Average time spent at stops (seconds) */
  averageLingerTime: number;
  /** Time since last interaction (seconds) */
  timeSinceLastInteraction: number;
  /** Number of stops visited in current session */
  stopsVisited: number;
}

export interface EmotionalContext {
  state: EmotionalState;
  confidence: number; // 0.0 - 1.0
  signals: EmotionalSignals;
  lastDetectedAt: string;
}

/**
 * Detect emotional state from behavior signals
 */
export function detectEmotionalState(signals: EmotionalSignals): EmotionalState {
  const { rapidSkips, recentQuestions, averageLingerTime, timeSinceLastInteraction, stopsVisited } = signals;

  // Bored: rapid skipping (3+ skips in last 5 stops)
  if (rapidSkips >= 3) {
    return "bored";
  }

  // Curious: many questions (3+ questions in recent stops)
  if (recentQuestions >= 3) {
    return "curious";
  }

  // Reflective: long pauses (average linger > 120 seconds) or long time since interaction
  if (averageLingerTime > 120 || timeSinceLastInteraction > 60) {
    return "reflective";
  }

  // Tired: many stops visited (>10) with decreasing engagement
  if (stopsVisited > 10 && averageLingerTime < 30 && recentQuestions === 0) {
    return "tired";
  }

  // Engaged: good balance of questions and lingering
  if (recentQuestions >= 1 && averageLingerTime > 60 && rapidSkips === 0) {
    return "engaged";
  }

  return "neutral";
}

/**
 * Calculate confidence in emotional state detection
 */
export function calculateEmotionalConfidence(signals: EmotionalSignals, detectedState: EmotionalState): number {
  let confidence = 0.5; // Base confidence

  switch (detectedState) {
    case "bored":
      // High confidence if many rapid skips
      confidence = Math.min(0.9, 0.5 + (signals.rapidSkips * 0.1));
      break;
    case "curious":
      // High confidence if many questions
      confidence = Math.min(0.9, 0.5 + (signals.recentQuestions * 0.15));
      break;
    case "reflective":
      // High confidence if very long linger times
      confidence = Math.min(0.9, 0.5 + ((signals.averageLingerTime - 60) / 200));
      break;
    case "tired":
      // Moderate confidence based on multiple factors
      confidence = Math.min(0.8, 0.4 + (signals.stopsVisited / 20));
      break;
    case "engaged":
      // High confidence if multiple positive signals
      confidence = Math.min(0.9, 0.5 + (signals.recentQuestions * 0.1) + (signals.averageLingerTime / 200));
      break;
    default:
      confidence = 0.5;
  }

  return Math.max(0.3, Math.min(1.0, confidence));
}

/**
 * Get appropriate tone/pacing adjustments for emotional state
 */
export function getEmotionalAdjustments(state: EmotionalState): {
  pacing: "slow" | "normal" | "fast";
  tone: "calm" | "energetic" | "contemplative" | "supportive";
  pauseMultiplier: number; // Multiplier for pause durations
} {
  switch (state) {
    case "bored":
      return {
        pacing: "fast",
        tone: "energetic",
        pauseMultiplier: 0.7, // Shorter pauses
      };
    case "curious":
      return {
        pacing: "normal",
        tone: "energetic",
        pauseMultiplier: 1.0,
      };
    case "reflective":
      return {
        pacing: "slow",
        tone: "contemplative",
        pauseMultiplier: 1.5, // Longer pauses
      };
    case "tired":
      return {
        pacing: "slow",
        tone: "supportive",
        pauseMultiplier: 1.2,
      };
    case "engaged":
      return {
        pacing: "normal",
        tone: "calm",
        pauseMultiplier: 1.0,
      };
    default:
      return {
        pacing: "normal",
        tone: "calm",
        pauseMultiplier: 1.0,
      };
  }
}

/**
 * Generate emotionally-aware conversational prompts
 */
export function generateEmotionalPrompt(
  state: EmotionalState,
  language: Language = "en"
): string | null {
  const prompts: Record<EmotionalState, Record<string, string[]>> = {
    bored: {
      en: [
        "Want to speed things up? We can move faster if you'd like.",
        "I notice we're moving quickly. Want to skip ahead to something more interesting?",
        "We can pick up the pace if you're ready to move on.",
      ],
      es: [
        "¿Quieres acelerar? Podemos ir más rápido si quieres.",
        "Noto que vamos rápido. ¿Quieres saltar a algo más interesante?",
        "Podemos aumentar el ritmo si estás listo para continuar.",
      ],
      he: [
        "רוצה להאיץ קצת? נוכל לנוע מהר יותר אם תרצה.",
        "אני מבחין שאנחנו נעים מהר. רוצה לדלג למשהו מעניין יותר?",
        "נוכל להגביר את הקצב אם אתה מוכן להמשיך.",
      ],
    },
    curious: {
      en: [
        "Want to go deeper here? I can tell you more if you're interested.",
        "You seem curious about this. Want to explore more?",
        "I can dive deeper into this if you'd like.",
      ],
      es: [
        "¿Quieres profundizar aquí? Puedo contarte más si te interesa.",
        "Pareces curioso sobre esto. ¿Quieres explorar más?",
        "Puedo profundizar más en esto si quieres.",
      ],
      he: [
        "רוצה להעמיק כאן? אני יכול לספר לך יותר אם מעניין.",
        "אתה נראה סקרן לגבי זה. רוצה לחקור יותר?",
        "אני יכול לצלול עמוק יותר לזה אם תרצה.",
      ],
    },
    reflective: {
      en: [
        "Take your time. There's no rush here.",
        "I'll wait while you take this in.",
        "Feel free to pause and reflect. I'm here when you're ready.",
      ],
      es: [
        "Tómate tu tiempo. No hay prisa aquí.",
        "Esperaré mientras lo asimilas.",
        "Siéntete libre de pausar y reflexionar. Estoy aquí cuando estés listo.",
      ],
      he: [
        "קח את הזמן שלך. אין פה לחץ.",
        "אחכה בזמן שאתה קולט את זה.",
        "הרגש חופשי לעצור ולהרהר. אני כאן כשתהיה מוכן.",
      ],
    },
    tired: {
      en: [
        "We can slow down if you're feeling tired. No pressure.",
        "Want to take a break? We can pause anytime.",
        "I can keep things lighter if you're getting tired.",
      ],
      es: [
        "Podemos ir más despacio si te sientes cansado. Sin presión.",
        "¿Quieres tomar un descanso? Podemos pausar en cualquier momento.",
        "Puedo mantener las cosas más ligeras si te estás cansando.",
      ],
      he: [
        "נוכל להאט אם אתה מרגיש עייף. בלי לחץ.",
        "רוצה לקחת הפסקה? נוכל לעצור מתי שתרצה.",
        "אני יכול להשאיר את הדברים קלילים יותר אם אתה מתעייף.",
      ],
    },
    engaged: {
      en: [
        "You seem really engaged with this. Want to explore more?",
        "I'm glad you're enjoying this. There's so much more to see.",
      ],
      es: [
        "Pareces muy interesado en esto. ¿Quieres explorar más?",
        "Me alegra que estés disfrutando esto. Hay mucho más que ver.",
      ],
      he: [
        "נראה שאתה ממש מעורב בזה. רוצה לחקור יותר?",
        "אני שמח שאתה נהנה מזה. יש עוד הרבה מה לראות.",
      ],
    },
    neutral: {
      en: [],
      es: [],
      he: [],
    },
    contemplative: {
      en: [
        "I'll give you a moment with your thoughts.",
        "Take all the time you need.",
        "Sometimes the quiet says more.",
      ],
      es: [
        "Te daré un momento con tus pensamientos.",
        "Toma todo el tiempo que necesites.",
      ],
      he: [
        "אתן לך רגע עם המחשבות שלך.",
        "קח את כל הזמן שאתה צריך.",
      ],
    },
    energized: {
      en: [
        "I can feel your energy! Love it.",
        "You're really into this. Let's keep going!",
      ],
      es: [
        "¡Puedo sentir tu energía! Me encanta.",
        "Realmente estás metido en esto. ¡Sigamos!",
      ],
      he: [
        "אני מרגיש את האנרגיה שלך! אוהב את זה.",
        "אתה באמת בעניין. בואו נמשיך!",
      ],
    },
    fatigued: {
      en: [
        "Let's slow down for a bit.",
        "I sense you might need a moment.",
        "Museums can be tiring. Let's breathe.",
      ],
      es: [
        "Vamos más despacio por un momento.",
        "Siento que podrías necesitar un momento.",
      ],
      he: [
        "בואו נאט קצת.",
        "אני מרגיש שאולי אתה צריך רגע.",
      ],
    },
    overwhelmed: {
      en: [
        "There's a lot here. Let's focus on just a few things.",
        "We don't have to see everything.",
      ],
      es: [
        "Hay mucho aquí. Enfoquémonos en algunas cosas.",
        "No tenemos que ver todo.",
      ],
      he: [
        "יש פה הרבה. בואו נתמקד בכמה דברים.",
        "אנחנו לא חייבים לראות הכל.",
      ],
    },
    moved: {
      en: [
        "This one touched you, didn't it?",
        "Take your time. Some things need a moment.",
      ],
      es: [
        "Este te tocó, ¿verdad?",
        "Toma tu tiempo. Algunas cosas necesitan un momento.",
      ],
      he: [
        "זה נגע בך, נכון?",
        "קח את הזמן שלך. יש דברים שצריכים רגע.",
      ],
    },
    excited: {
      en: [
        "This seems to be sparking something—let's stay here.",
        "I can tell this one's hitting different.",
      ],
      es: [
        "Esto parece estar despertando algo—quedémonos aquí.",
        "Puedo ver que este te está llegando diferente.",
      ],
      he: [
        "זה נראה שמדליק משהו — בואו נישאר כאן.",
        "אני רואה שזה פוגע אחרת.",
      ],
    },
  };

  const statePrompts = prompts[state][language] || prompts[state]["en"];
  if (statePrompts.length === 0) return null;

  return statePrompts[Math.floor(Math.random() * statePrompts.length)];
}

/**
 * Check if we should offer an emotional prompt
 * Only prompt if confidence is high enough and state is significant
 */
export function shouldOfferEmotionalPrompt(
  context: EmotionalContext,
  lastPromptTime?: number
): boolean {
  // Don't prompt too frequently (max once per 5 minutes)
  if (lastPromptTime && Date.now() - lastPromptTime < 5 * 60 * 1000) {
    return false;
  }

  // Only prompt for significant states with good confidence
  const significantStates: EmotionalState[] = ["bored", "curious", "reflective", "tired"];
  if (!significantStates.includes(context.state)) {
    return false;
  }

  // Require minimum confidence
  return context.confidence >= 0.6;
}

/**
 * Adaptive Pacing System
 * Adjusts tour content in real-time based on visitor behavior
 * Makes the guide feel attentive and human
 */

import type { Language } from "./i18n/languages";

/**
 * Behavioral signals the guide can detect
 */
export type BehaviorSignal = 
  | "skip"           // User skipped to next stop quickly
  | "linger"         // User spent extra time at a stop
  | "question"       // User asked a question
  | "rapid-skip"     // Multiple consecutive skips
  | "deep-dive"      // Multiple questions or long linger
  | "normal";        // Standard pacing

/**
 * Pacing mode based on accumulated signals
 */
export type PacingMode = 
  | "condensed"      // Keep it brief
  | "normal"         // Standard pacing
  | "expanded"       // Offer more depth
  | "conversational"; // Lots of questions, slow down

/**
 * Behavior tracking state
 */
export interface BehaviorState {
  /** Total stops visited */
  stopsVisited: number;
  /** Number of quick skips (< 30% of allocated time) */
  quickSkips: number;
  /** Number of lingers (> 120% of allocated time) */
  lingers: number;
  /** Total questions asked */
  questionsAsked: number;
  /** Consecutive quick skips (resets on linger) */
  consecutiveSkips: number;
  /** Last signal detected */
  lastSignal: BehaviorSignal;
  /** Current pacing mode */
  pacingMode: PacingMode;
  /** Whether we've acknowledged the current mode change */
  modeAcknowledged: boolean;
}

/**
 * Initial behavior state
 */
export function createInitialBehaviorState(): BehaviorState {
  return {
    stopsVisited: 0,
    quickSkips: 0,
    lingers: 0,
    questionsAsked: 0,
    consecutiveSkips: 0,
    lastSignal: "normal",
    pacingMode: "normal",
    modeAcknowledged: true,
  };
}

/**
 * Thresholds for behavior detection
 */
const THRESHOLDS = {
  /** Time ratio below which counts as a skip */
  skipRatio: 0.3,
  /** Time ratio above which counts as a linger */
  lingerRatio: 1.2,
  /** Consecutive skips to trigger condensed mode */
  rapidSkipCount: 2,
  /** Total skips ratio to stay condensed */
  skipTriggerRatio: 0.4,
  /** Linger ratio to trigger expanded mode */
  lingerTriggerRatio: 0.3,
  /** Questions ratio to trigger conversational */
  questionTriggerRatio: 0.5,
};

/**
 * Record a stop visit and update behavior state
 */
export function recordStopVisit(
  state: BehaviorState,
  actualTimeSeconds: number,
  allocatedTimeSeconds: number,
  askedQuestion: boolean
): BehaviorState {
  const timeRatio = actualTimeSeconds / allocatedTimeSeconds;
  const newState = { ...state };
  
  newState.stopsVisited++;
  
  // Detect signal
  if (askedQuestion) {
    newState.questionsAsked++;
    newState.lastSignal = "question";
    newState.consecutiveSkips = 0;
  } else if (timeRatio < THRESHOLDS.skipRatio) {
    newState.quickSkips++;
    newState.consecutiveSkips++;
    newState.lastSignal = newState.consecutiveSkips >= THRESHOLDS.rapidSkipCount 
      ? "rapid-skip" 
      : "skip";
  } else if (timeRatio > THRESHOLDS.lingerRatio) {
    newState.lingers++;
    newState.consecutiveSkips = 0;
    newState.lastSignal = newState.lingers >= 2 ? "deep-dive" : "linger";
  } else {
    newState.lastSignal = "normal";
    // Reset consecutive skips on normal behavior
    if (newState.consecutiveSkips > 0) {
      newState.consecutiveSkips = Math.max(0, newState.consecutiveSkips - 1);
    }
  }
  
  // Determine pacing mode
  const oldMode = state.pacingMode;
  newState.pacingMode = determinePacingMode(newState);
  
  // Track if mode changed (so we can acknowledge it)
  if (newState.pacingMode !== oldMode) {
    newState.modeAcknowledged = false;
  }
  
  return newState;
}

/**
 * Record a question asked
 */
export function recordQuestion(state: BehaviorState): BehaviorState {
  const newState = { ...state };
  newState.questionsAsked++;
  newState.lastSignal = "question";
  newState.consecutiveSkips = 0;
  
  const oldMode = state.pacingMode;
  newState.pacingMode = determinePacingMode(newState);
  
  if (newState.pacingMode !== oldMode) {
    newState.modeAcknowledged = false;
  }
  
  return newState;
}

/**
 * Determine pacing mode based on behavior patterns
 */
function determinePacingMode(state: BehaviorState): PacingMode {
  if (state.stopsVisited < 2) return "normal";
  
  const skipRatio = state.quickSkips / state.stopsVisited;
  const lingerRatio = state.lingers / state.stopsVisited;
  const questionRatio = state.questionsAsked / state.stopsVisited;
  
  // Rapid skipping takes priority
  if (state.consecutiveSkips >= THRESHOLDS.rapidSkipCount) {
    return "condensed";
  }
  
  // High question rate = conversational
  if (questionRatio >= THRESHOLDS.questionTriggerRatio) {
    return "conversational";
  }
  
  // Consistent skipping = condensed
  if (skipRatio >= THRESHOLDS.skipTriggerRatio) {
    return "condensed";
  }
  
  // Consistent lingering or deep questions = expanded
  if (lingerRatio >= THRESHOLDS.lingerTriggerRatio || state.lastSignal === "deep-dive") {
    return "expanded";
  }
  
  return "normal";
}

/**
 * Acknowledgment phrases when guide adapts
 */
const ACKNOWLEDGMENTS: Record<Language, Record<PacingMode, string[]>> = {
  en: {
    condensed: [
      "I'll keep this one shorter.",
      "Let me give you the highlights.",
      "Quick version for this one.",
      "I can tell you want to keep moving — here's the essential.",
      "No problem, I'll be brief.",
    ],
    normal: [
      "Back to our usual pace.",
      "Alright, let's continue.",
    ],
    expanded: [
      "Want to dive a little deeper here?",
      "I sense you're curious — let me tell you more.",
      "Since you're interested, here's the full story.",
      "Let's take our time with this one.",
      "There's a lot more to say here if you'd like.",
    ],
    conversational: [
      "I love that you're asking questions. Let's slow down.",
      "Your curiosity is great — let's explore this together.",
      "Since we're having a conversation, take your time.",
      "I'll give you more time to think and ask.",
    ],
  },
  es: {
    condensed: [
      "Mantendré este breve.",
      "Déjame darte lo más importante.",
      "Versión rápida para este.",
      "Puedo ver que quieres seguir — aquí está lo esencial.",
      "Sin problema, seré breve.",
    ],
    normal: [
      "Volvemos a nuestro ritmo habitual.",
      "Bien, continuemos.",
    ],
    expanded: [
      "¿Quieres profundizar un poco más aquí?",
      "Siento que tienes curiosidad — déjame contarte más.",
      "Ya que estás interesado, aquí está la historia completa.",
      "Tomemos nuestro tiempo con este.",
      "Hay mucho más que decir si quieres.",
    ],
    conversational: [
      "Me encanta que hagas preguntas. Vamos más despacio.",
      "Tu curiosidad es genial — exploremos esto juntos.",
      "Ya que estamos conversando, toma tu tiempo.",
      "Te daré más tiempo para pensar y preguntar.",
    ],
  },
  he: {
    condensed: [
      "אשמור את זה קצר.",
      "תן לי לתת לך את העיקר.",
      "גרסה מהירה לזה.",
      "אני יכול לראות שאתה רוצה להמשיך — הנה העיקר.",
      "אין בעיה, אהיה קצר.",
    ],
    normal: [
      "חזרה לקצב הרגיל שלנו.",
      "בסדר, בואו נמשיך.",
    ],
    expanded: [
      "רוצים להעמיק קצת כאן?",
      "אני מרגיש שאתם סקרנים — תנו לי לספר עוד.",
      "מכיוון שאתם מעוניינים, הנה הסיפור המלא.",
      "בואו ניקח את הזמן עם זה.",
      "יש הרבה יותר לספר כאן אם תרצו.",
    ],
    conversational: [
      "אני אוהב שאתם שואלים שאלות. בואו נאט.",
      "הסקרנות שלכם מעולה — בואו נחקור את זה יחד.",
      "מכיוון שאנחנו משוחחים, קחו את הזמן.",
      "אתן לכם יותר זמן לחשוב ולשאול.",
    ],
  },
};

/**
 * Get acknowledgment phrase for current mode (if not yet acknowledged)
 */
export function getAdaptationAcknowledgment(
  state: BehaviorState,
  language: Language
): string | null {
  // Don't acknowledge normal mode or if already acknowledged
  if (state.pacingMode === "normal" || state.modeAcknowledged) {
    return null;
  }
  
  const phrases = ACKNOWLEDGMENTS[language][state.pacingMode];
  return phrases[Math.floor(Math.random() * phrases.length)];
}

/**
 * Mark the current mode as acknowledged
 */
export function markModeAcknowledged(state: BehaviorState): BehaviorState {
  return { ...state, modeAcknowledged: true };
}

/**
 * Offer phrases for deeper content
 */
const DEEPER_OFFERS: Record<Language, string[]> = {
  en: [
    "There's more to this if you're interested.",
    "I could tell you the backstory if you'd like.",
    "Want to know the secret behind this one?",
    "If you have a moment, there's a fascinating detail.",
    "Curious to know more?",
  ],
  es: [
    "Hay más sobre esto si te interesa.",
    "Podría contarte la historia si quieres.",
    "¿Quieres saber el secreto detrás de esto?",
    "Si tienes un momento, hay un detalle fascinante.",
    "¿Curioso por saber más?",
  ],
  he: [
    "יש עוד על זה אם אתם מעוניינים.",
    "אני יכול לספר לכם את הסיפור אם תרצו.",
    "רוצים לדעת את הסוד מאחורי זה?",
    "אם יש לכם רגע, יש פרט מרתק.",
    "סקרנים לדעת יותר?",
  ],
};

/**
 * Get a deeper content offer phrase
 */
export function getDeeperOffer(language: Language): string {
  const offers = DEEPER_OFFERS[language];
  return offers[Math.floor(Math.random() * offers.length)];
}

/**
 * Speed acknowledgments when condensing
 */
const SPEED_ACKNOWLEDGES: Record<Language, string[]> = {
  en: [
    "Moving on.",
    "Next up.",
    "Let's keep going.",
    "Right this way.",
    "Onward.",
  ],
  es: [
    "Seguimos.",
    "Lo siguiente.",
    "Continuemos.",
    "Por aquí.",
    "Adelante.",
  ],
  he: [
    "ממשיכים.",
    "הבא.",
    "בואו נמשיך.",
    "לכאן.",
    "קדימה.",
  ],
};

/**
 * Get a quick transition phrase for condensed mode
 */
export function getQuickTransition(language: Language): string {
  const phrases = SPEED_ACKNOWLEDGES[language];
  return phrases[Math.floor(Math.random() * phrases.length)];
}

/**
 * Calculate content length multiplier based on pacing mode
 */
export function getContentLengthMultiplier(pacingMode: PacingMode): number {
  switch (pacingMode) {
    case "condensed":
      return 0.5; // Half length
    case "expanded":
      return 1.5; // 50% more
    case "conversational":
      return 1.3; // 30% more, with pauses
    default:
      return 1.0;
  }
}

/**
 * Adjust text length based on pacing mode
 */
export function adjustContentForPacing(
  content: string,
  pacingMode: PacingMode,
  language: Language
): string {
  if (pacingMode === "condensed") {
    // For condensed mode, take roughly first third of sentences
    const sentences = content.split(/(?<=[.!?])\s+/);
    const targetCount = Math.max(2, Math.ceil(sentences.length / 3));
    return sentences.slice(0, targetCount).join(" ");
  }
  
  if (pacingMode === "expanded") {
    // For expanded, add a deeper offer at the end
    const offer = getDeeperOffer(language);
    return `${content}... ${offer}`;
  }
  
  if (pacingMode === "conversational") {
    // For conversational, add more pauses
    return content.replace(/\. /g, "... ");
  }
  
  return content;
}

/**
 * Check-in phrases to gauge visitor engagement
 */
const CHECK_INS: Record<Language, string[]> = {
  en: [
    "How are you doing?",
    "Still with me?",
    "Doing okay?",
    "Need a break?",
    "All good?",
  ],
  es: [
    "¿Cómo vas?",
    "¿Sigues conmigo?",
    "¿Todo bien?",
    "¿Necesitas un descanso?",
    "¿Bien?",
  ],
  he: [
    "מה נשמע?",
    "עדיין איתי?",
    "בסדר?",
    "צריכים הפסקה?",
    "הכל טוב?",
  ],
};

/**
 * Get a check-in phrase (used sparingly after many stops)
 */
export function getCheckIn(language: Language): string {
  const phrases = CHECK_INS[language];
  return phrases[Math.floor(Math.random() * phrases.length)];
}

/**
 * Should we check in with the visitor?
 */
export function shouldCheckIn(stopsVisited: number): boolean {
  // Check in around stop 5-6 and again around 10-11
  return stopsVisited === 5 || stopsVisited === 10;
}

/**
 * Get summary of behavior for debugging/analytics
 */
export function getBehaviorSummary(state: BehaviorState): string {
  const skipRate = state.stopsVisited > 0 
    ? Math.round((state.quickSkips / state.stopsVisited) * 100) 
    : 0;
  const lingerRate = state.stopsVisited > 0 
    ? Math.round((state.lingers / state.stopsVisited) * 100) 
    : 0;
  const questionRate = state.stopsVisited > 0 
    ? Math.round((state.questionsAsked / state.stopsVisited) * 100) 
    : 0;
  
  return `Mode: ${state.pacingMode}, Skips: ${skipRate}%, Lingers: ${lingerRate}%, Questions: ${questionRate}%`;
}

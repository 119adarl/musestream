/**
 * =============================================================================
 * TOUR MEMORY - The Guide's Awareness System
 * =============================================================================
 * 
 * This makes the guide feel like a THINKING PRESENCE, not a pre-recorded narrator.
 * 
 * The guide:
 * - Thinks aloud: "I want to show you this next because..."
 * - References past stops: "Remember that object we saw earlier..."
 * - Tracks user behavior: lingering, skipping, questions
 * - Adapts tone and depth based on engagement
 * 
 * GOAL: The guide feels aware, intentional, and mentally present.
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/**
 * A remembered stop with engagement data
 */
export interface RememberedStop {
  stopIndex: number;
  title: string;
  artist?: string;
  
  // What made this stop memorable
  keyDetail?: string;
  humanMoment?: string;
  theme?: string;
  
  // User engagement signals
  engagement: {
    lingered: boolean;           // User stayed longer than expected
    skipped: boolean;            // User skipped this stop
    askedQuestion: boolean;      // User asked a question here
    questionTopics?: string[];   // What they asked about
    replayedAudio: boolean;      // User replayed the narration
  };
  
  // Emotional resonance
  emotionalNote?: "moved" | "curious" | "confused" | "neutral" | "bored";
}

/**
 * Questions the user has asked during the tour
 */
export interface RememberedQuestion {
  stopIndex: number;
  question: string;
  topic: string;  // e.g., "artist", "technique", "history", "meaning"
  wasAnswered: boolean;
}

/**
 * The guide's running memory of the tour
 */
export interface TourMemory {
  // Visited stops with engagement data
  visitedStops: RememberedStop[];
  
  // Questions asked during the tour
  questions: RememberedQuestion[];
  
  // Overall engagement pattern
  engagementPattern: {
    averageLingerRatio: number;     // 0-2 (1 = normal, >1 = lingering)
    skipCount: number;
    questionCount: number;
    replayCount: number;
  };
  
  // What themes resonate with this visitor
  resonatingThemes: string[];
  
  // Adaptive settings
  adaptive: {
    shouldSlowDown: boolean;        // User is engaged, take more time
    shouldSpeedUp: boolean;         // User seems rushed
    shouldGoDeeper: boolean;        // User asks curious questions
    shouldSimplify: boolean;        // User seems overwhelmed
    preferredTone: "contemplative" | "energetic" | "conversational";
  };
  
  // Key moments to reference later
  keyMoments: {
    stopIndex: number;
    title: string;
    moment: string;  // Short phrase describing what happened
  }[];
}

// =============================================================================
// THINKING ALOUD PHRASES
// =============================================================================

/**
 * Phrases the guide uses to think aloud.
 * These make the guide feel intentional and present.
 */
export const THINKING_ALOUD_PHRASES: FullLanguageRecord<{
  showingNext: string[];
  connecting: string[];
  wondering: string[];
  noticing: string[];
  reflecting: string[];
}> = langRecord({
  en: {
    showingNext: [
      "I want to show you this next because...",
      "I brought you here for a reason...",
      "There's something about this one I've been thinking about...",
      "I chose this next stop deliberately...",
      "This is where things get interesting...",
    ],
    connecting: [
      "This connects to what we saw earlier in a subtle way...",
      "Remember when I showed you that? This is the other side of it...",
      "Here's the thread I've been following...",
      "This is why that earlier piece matters...",
      "Now you might start to see the pattern...",
    ],
    wondering: [
      "I've always wondered about this one...",
      "Here's what keeps me coming back to this...",
      "I'm not sure anyone has the full answer, but...",
      "This is one of those pieces that changes meaning the longer you look...",
      "I still notice something new every time I'm here...",
    ],
    noticing: [
      "I noticed you spent time with that earlier piece...",
      "Since you asked about that, let me show you something...",
      "Given what you've responded to so far...",
      "I have a feeling this one will speak to you...",
      "Based on what's caught your eye today...",
    ],
    reflecting: [
      "I'm realizing something as we walk...",
      "It's funny — I didn't plan to say this, but...",
      "Standing here with you, I'm thinking about...",
      "There's something I want to share with you...",
      "This is making me think of something...",
    ],
  },
  es: {
    showingNext: [
      "Quiero mostrarte esto porque...",
      "Te traje aquí por una razón...",
      "Hay algo sobre esta pieza en lo que he estado pensando...",
      "Elegí esta parada deliberadamente...",
    ],
    connecting: [
      "Esto conecta con lo que vimos antes de manera sutil...",
      "¿Recuerdas cuando te mostré eso? Esto es el otro lado...",
      "Aquí está el hilo que he estado siguiendo...",
    ],
    wondering: [
      "Siempre me he preguntado sobre esta...",
      "Esto es lo que me hace volver a esta...",
      "No estoy seguro de que nadie tenga la respuesta completa, pero...",
    ],
    noticing: [
      "Noté que pasaste tiempo con esa pieza anterior...",
      "Ya que preguntaste sobre eso, déjame mostrarte algo...",
      "Dado lo que te ha llamado la atención hoy...",
    ],
    reflecting: [
      "Me estoy dando cuenta de algo mientras caminamos...",
      "Es curioso — no planeaba decir esto, pero...",
      "Parado aquí contigo, estoy pensando en...",
    ],
  },
  he: {
    showingNext: [
      "אני רוצה להראות לך את זה כי...",
      "הבאתי אותך לכאן מסיבה...",
      "יש משהו בזה שחשבתי עליו...",
      "בחרתי את התחנה הזו בכוונה...",
    ],
    connecting: [
      "זה מתחבר למה שראינו קודם בצורה עדינה...",
      "זוכר כשהראיתי לך את זה? זה הצד השני...",
      "הנה החוט שעקבתי אחריו...",
    ],
    wondering: [
      "תמיד תהיתי על זה...",
      "זה מה שגורם לי לחזור לזה...",
      "אני לא בטוח שלמישהו יש את התשובה המלאה, אבל...",
    ],
    noticing: [
      "שמתי לב שבילית זמן עם היצירה ההיא קודם...",
      "מאחר ששאלת על זה, תן לי להראות לך משהו...",
      "בהתחשב במה שתפס את העין שלך היום...",
    ],
    reflecting: [
      "אני מבין משהו בזמן שאנחנו הולכים...",
      "זה מצחיק — לא תכננתי להגיד את זה, אבל...",
      "עומד כאן איתך, אני חושב על...",
    ],
  },
});

/**
 * Back-reference phrases for connecting to past stops
 */
export const BACK_REFERENCE_PHRASES: FullLanguageRecord<{
  remember: string[];
  earlier: string[];
  contrast: string[];
  continuation: string[];
}> = langRecord({
  en: {
    remember: [
      "Remember {title}? This is...",
      "Think back to {title} for a moment...",
      "That piece we saw — {title} — this answers something it asked...",
      "You've seen this before, in a way. {title} started this thread...",
    ],
    earlier: [
      "Earlier, when we stood in front of {title}...",
      "What we saw in {title} — that same feeling is here, but different...",
      "I'm thinking about {title} again now...",
    ],
    contrast: [
      "This is almost the opposite of {title}...",
      "Where {title} was quiet, this one shouts...",
      "If {title} asked a question, this one answers...",
    ],
    continuation: [
      "This picks up exactly where {title} left off...",
      "The story we started with {title} continues here...",
      "Here's the next chapter after {title}...",
    ],
  },
  es: {
    remember: [
      "¿Recuerdas {title}? Esto es...",
      "Piensa en {title} por un momento...",
    ],
    earlier: [
      "Antes, cuando estábamos frente a {title}...",
      "Lo que vimos en {title} — ese mismo sentimiento está aquí...",
    ],
    contrast: [
      "Esto es casi lo opuesto a {title}...",
      "Donde {title} era silencioso, este grita...",
    ],
    continuation: [
      "Esto continúa exactamente donde {title} terminó...",
      "La historia que comenzamos con {title} continúa aquí...",
    ],
  },
  he: {
    remember: [
      "זוכר את {title}? זה...",
      "חשוב על {title} לרגע...",
    ],
    earlier: [
      "קודם, כשעמדנו מול {title}...",
      "מה שראינו ב-{title} — אותה תחושה כאן, אבל שונה...",
    ],
    contrast: [
      "זה כמעט ההיפך מ-{title}...",
      "איפה ש-{title} היה שקט, זה צועק...",
    ],
    continuation: [
      "זה ממשיך בדיוק מאיפה ש-{title} הפסיק...",
      "הסיפור שהתחלנו עם {title} ממשיך כאן...",
    ],
  },
});

// =============================================================================
// MEMORY INITIALIZATION
// =============================================================================

/**
 * Create an empty tour memory
 */
export function createEmptyMemory(): TourMemory {
  return {
    visitedStops: [],
    questions: [],
    engagementPattern: {
      averageLingerRatio: 1,
      skipCount: 0,
      questionCount: 0,
      replayCount: 0,
    },
    resonatingThemes: [],
    adaptive: {
      shouldSlowDown: false,
      shouldSpeedUp: false,
      shouldGoDeeper: false,
      shouldSimplify: false,
      preferredTone: "conversational",
    },
    keyMoments: [],
  };
}

// =============================================================================
// MEMORY UPDATES
// =============================================================================

/**
 * Record a stop visit in memory
 */
export function recordStopVisit(
  memory: TourMemory,
  stop: {
    index: number;
    title: string;
    artist?: string;
    keyDetail?: string;
    humanMoment?: string;
    theme?: string;
  },
  engagement: RememberedStop["engagement"]
): TourMemory {
  const rememberedStop: RememberedStop = {
    stopIndex: stop.index,
    title: stop.title,
    artist: stop.artist,
    keyDetail: stop.keyDetail,
    humanMoment: stop.humanMoment,
    theme: stop.theme,
    engagement,
    emotionalNote: deriveEmotionalNote(engagement),
  };
  
  const newMemory = {
    ...memory,
    visitedStops: [...memory.visitedStops, rememberedStop],
  };
  
  // Update engagement pattern
  newMemory.engagementPattern = updateEngagementPattern(newMemory);
  
  // Update adaptive settings
  newMemory.adaptive = updateAdaptiveSettings(newMemory);
  
  // Record key moments
  if (engagement.lingered || engagement.askedQuestion) {
    newMemory.keyMoments = [
      ...memory.keyMoments,
      {
        stopIndex: stop.index,
        title: stop.title,
        moment: engagement.askedQuestion 
          ? `asked about ${engagement.questionTopics?.[0] || "this"}`
          : `lingered on ${stop.keyDetail || "this piece"}`,
      },
    ];
  }
  
  return newMemory;
}

/**
 * Record a question in memory
 */
export function recordQuestion(
  memory: TourMemory,
  stopIndex: number,
  question: string,
  topic: string
): TourMemory {
  return {
    ...memory,
    questions: [
      ...memory.questions,
      { stopIndex, question, topic, wasAnswered: true },
    ],
    engagementPattern: {
      ...memory.engagementPattern,
      questionCount: memory.engagementPattern.questionCount + 1,
    },
  };
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Derive emotional note from engagement
 */
function deriveEmotionalNote(engagement: RememberedStop["engagement"]): RememberedStop["emotionalNote"] {
  if (engagement.skipped) return "bored";
  if (engagement.askedQuestion && engagement.lingered) return "curious";
  if (engagement.lingered) return "moved";
  if (engagement.replayedAudio) return "curious";
  return "neutral";
}

/**
 * Update engagement pattern based on visited stops
 */
function updateEngagementPattern(memory: TourMemory): TourMemory["engagementPattern"] {
  const stops = memory.visitedStops;
  if (stops.length === 0) return memory.engagementPattern;
  
  const lingerCount = stops.filter(s => s.engagement.lingered).length;
  const skipCount = stops.filter(s => s.engagement.skipped).length;
  const questionCount = stops.filter(s => s.engagement.askedQuestion).length;
  const replayCount = stops.filter(s => s.engagement.replayedAudio).length;
  
  return {
    averageLingerRatio: lingerCount / stops.length + 0.5, // Normalize around 1
    skipCount,
    questionCount,
    replayCount,
  };
}

/**
 * Update adaptive settings based on engagement
 */
function updateAdaptiveSettings(memory: TourMemory): TourMemory["adaptive"] {
  const pattern = memory.engagementPattern;
  const stops = memory.visitedStops;
  
  // Slow down if user lingers a lot
  const shouldSlowDown = pattern.averageLingerRatio > 1.3;
  
  // Speed up if user skips a lot
  const shouldSpeedUp = pattern.skipCount > stops.length * 0.3;
  
  // Go deeper if user asks questions
  const shouldGoDeeper = pattern.questionCount >= 2;
  
  // Simplify if user seems overwhelmed (lots of skips, few questions)
  const shouldSimplify = pattern.skipCount > 2 && pattern.questionCount === 0;
  
  // Determine preferred tone
  let preferredTone: TourMemory["adaptive"]["preferredTone"] = "conversational";
  if (shouldSlowDown && !shouldGoDeeper) preferredTone = "contemplative";
  if (shouldGoDeeper && !shouldSlowDown) preferredTone = "energetic";
  
  return {
    shouldSlowDown,
    shouldSpeedUp,
    shouldGoDeeper,
    shouldSimplify,
    preferredTone,
  };
}

// =============================================================================
// PHRASE GENERATION
// =============================================================================

/**
 * Module-level phrase counter for deterministic selection.
 * Increments each time a phrase is picked, ensuring variety across
 * subsequent calls within the same session.
 */
let _phraseCounter = 0;

/**
 * Reset the phrase counter (useful for testing reproducibility).
 */
export function resetPhraseCounter(seed?: number): void {
  _phraseCounter = seed ?? 0;
}

/**
 * Pick a phrase from an array using a deterministic rotating index.
 * This ensures that consecutive calls don't repeat the same phrase
 * while still being reproducible within a session.
 */
function randomPhrase(phrases: string[]): string {
  const idx = _phraseCounter % phrases.length;
  _phraseCounter++;
  return phrases[idx];
}

/**
 * Generate a thinking-aloud phrase based on context
 */
export function generateThinkingAloud(
  type: keyof typeof THINKING_ALOUD_PHRASES.en,
  language: Language,
  memory?: TourMemory
): string {
  const phrases = THINKING_ALOUD_PHRASES[language]?.[type] || THINKING_ALOUD_PHRASES.en[type];
  let phrase = randomPhrase(phrases);
  
  // If we have memory and user has been engaged, use noticing phrases
  if (memory && type === "showingNext") {
    const recentEngaged = memory.visitedStops
      .slice(-3)
      .filter(s => s.engagement.lingered || s.engagement.askedQuestion);
    
    if (recentEngaged.length > 0) {
      // Switch to noticing phrases based on engagement count (deterministic)
      if (recentEngaged.length >= 2 || memory.visitedStops.length % 2 === 0) {
        const noticingPhrases = THINKING_ALOUD_PHRASES[language]?.noticing || THINKING_ALOUD_PHRASES.en.noticing;
        phrase = randomPhrase(noticingPhrases);
      }
    }
  }
  
  return phrase;
}

/**
 * Generate a back-reference to a past stop
 */
export function generateBackReference(
  type: keyof typeof BACK_REFERENCE_PHRASES.en,
  pastStopTitle: string,
  language: Language
): string {
  const phrases = BACK_REFERENCE_PHRASES[language]?.[type] || BACK_REFERENCE_PHRASES.en[type];
  const phrase = randomPhrase(phrases);
  return phrase.replace("{title}", `"${pastStopTitle}"`);
}

/**
 * Find a relevant past stop to reference
 */
export function findRelevantPastStop(
  memory: TourMemory,
  currentTheme?: string
): RememberedStop | undefined {
  if (memory.visitedStops.length === 0) return undefined;
  
  // Priority: stops where user was engaged
  const engagedStops = memory.visitedStops.filter(
    s => s.engagement.lingered || s.engagement.askedQuestion
  );
  
  if (engagedStops.length > 0) {
    // If we have a theme, try to match it
    if (currentTheme) {
      const themeMatch = engagedStops.find(s => s.theme === currentTheme);
      if (themeMatch) return themeMatch;
    }
    
    // Otherwise return the most recent engaged stop
    return engagedStops[engagedStops.length - 1];
  }
  
  // Fallback: any stop that's not too recent (avoid "remember what we just saw")
  if (memory.visitedStops.length >= 2) {
    return memory.visitedStops[memory.visitedStops.length - 2];
  }
  
  return undefined;
}

/**
 * Should we add a thinking-aloud moment at this stop?
 * 
 * Uses a mix of deterministic scheduling (every other stop in the middle)
 * and randomness to feel natural but consistent.
 */
export function shouldThinkAloud(
  stopIndex: number,
  totalStops: number,
  memory: TourMemory
): { should: boolean; type: keyof typeof THINKING_ALOUD_PHRASES.en } {
  // Always think aloud occasionally, but more often if user is engaged
  const isEngaged = memory.engagementPattern.averageLingerRatio > 1 || 
                    memory.engagementPattern.questionCount > 0;
  
  const baseChance = isEngaged ? 0.6 : 0.3;
  
  // Don't think aloud at every stop — but use a seeded approach
  // to ensure at least some thinking-aloud per tour
  const seed = (stopIndex * 13 + totalStops * 7) % 100;
  if (seed / 100 > baseChance) {
    return { should: false, type: "showingNext" };
  }
  
  // Choose type based on position in tour
  const position = stopIndex / totalStops;
  
  if (position < 0.3) {
    // Early: "I want to show you this because..."
    return { should: true, type: "showingNext" };
  } else if (position < 0.6) {
    // Middle: Connect to earlier or wonder aloud — alternate based on index
    return { should: true, type: stopIndex % 2 === 0 ? "connecting" : "wondering" };
  } else if (position < 0.85) {
    // Late: More connecting and noticing — alternate
    return { should: true, type: stopIndex % 2 === 0 ? "connecting" : "noticing" };
  } else {
    // Near end: Reflecting
    return { should: true, type: "reflecting" };
  }
}

/**
 * Should we add a back-reference to a past stop?
 * 
 * Guarantees at least one back-reference per tour (when there are 4+ stops)
 * by using a "safety net" at the last eligible stop if none have fired yet.
 * Also uses stopIndex-based seeding for more consistent (yet varied) results.
 */
export function shouldBackReference(
  stopIndex: number,
  memory: TourMemory,
  totalStops?: number,
): { should: boolean; stop?: RememberedStop; type: keyof typeof BACK_REFERENCE_PHRASES.en } {
  // Need at least 2 visited stops to reference
  if (memory.visitedStops.length < 2) {
    return { should: false, type: "remember" };
  }
  
  // Higher chance of back-reference if there are engaged stops
  const hasEngagedStops = memory.visitedStops.some(
    s => s.engagement.lingered || s.engagement.askedQuestion
  );
  
  const chance = hasEngagedStops ? 0.45 : 0.25;
  
  // Safety net: if we're at the last 2 stops and haven't back-referenced yet,
  // guarantee one so the tour always feels connected.
  const total = totalStops || (memory.visitedStops.length + 2);
  const hasExistingBackRef = memory.keyMoments.some(m => m.moment.startsWith("referenced"));
  const isNearEnd = stopIndex >= total - 2;
  const forceBackRef = isNearEnd && !hasExistingBackRef && memory.visitedStops.length >= 3;
  
  if (!forceBackRef && Math.random() > chance) {
    return { should: false, type: "remember" };
  }
  
  const relevantStop = findRelevantPastStop(memory);
  if (!relevantStop) {
    return { should: false, type: "remember" };
  }
  
  // Choose type based on position and context
  const types: (keyof typeof BACK_REFERENCE_PHRASES.en)[] = [
    "remember", "earlier", "continuation"
  ];
  // Use a deterministic seed based on stop index for consistent variety
  const typeSeed = (stopIndex * 7 + memory.visitedStops.length * 3) % types.length;
  const type = types[typeSeed];
  
  return { should: true, stop: relevantStop, type };
}

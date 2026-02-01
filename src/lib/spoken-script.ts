/**
 * Spoken Script Generator
 * Transforms structured stop data into natural, human-like spoken scripts
 * Includes anti-hallucination guardrails for low-confidence content
 * Supports multiple languages
 */

import type { VoicePacing } from "./voice-config";
import type { ProvenanceInfo, DataProvenance } from "@/types/tour";
import type { Language } from "./i18n/languages";
import { getPersonalityMoment, formatPersonalityMoment } from "./personality-moments";
import { getBehindScenesInsight, formatBehindScenesInsight } from "./behind-scenes";
import type { SocialMode } from "./social-context";
import {
  getSocialContext,
  generateKidQuestions,
  generateDateConversationStarters,
  generateDebateQuestions,
  generateFunFacts,
  shortenForKids,
  adjustToneForSocialMode,
} from "./social-context";
import {
  createMicroLearningChunk,
  formatMicroLearningChunk,
  isComplexStop,
  generateRecapOffer,
} from "./micro-learning";
import {
  shouldIncludeDelightMoment,
  generateDelightMoment,
  formatDelightMoment,
} from "./delight-moments";
import {
  generateCredibilityIntro,
  formatCredibilityIntro,
} from "./credibility";
import {
  generateRichTourContent,
  type ContentGenerationInput,
} from "./tour-content-generator";
import {
  generateFirstTimerOpening,
  generateEtiquetteReminder,
  getFirstTimerTransition,
  getEncouragementMessage,
  replaceJargon,
} from "./first-timer";
import {
  shouldAddPause,
  selectPauseType,
  generatePauseContent,
  parsePauseMarkers,
  type PauseType,
} from "./contemplative-pauses";
import {
  replaceSystemPhrases,
  transformToCompanionVoice,
  generateCompanionOpening,
  generateCompanionTransition,
  generateCompanionObservation,
  shouldAddAppreciation,
  getAppreciationPhrase,
  addPersonalTouch,
} from "./companion-voice";
import {
  generateTransition,
  generateShortTransition,
  detectConnectionType,
  generateSectionTransition,
  generateThematicTransition,
  type ConnectionType,
} from "./thoughtful-transitions";
import {
  generateNarrativeStructure,
  generateStopNarrative,
  generateNarrativeOpening,
  getArcPhase,
  type NarrativeStructure,
} from "./narrative-arc";
import {
  shouldAddHook,
  generateCuriosityHook,
  formatHookForSpeech,
  detectHookContext,
} from "./curiosity-hooks";

/**
 * Low confidence threshold - below this, we add a spoken disclaimer
 */
export const LOW_CONFIDENCE_THRESHOLD = 0.6;

/**
 * Structured spoken content for a tour stop (embodied, spatial guide)
 */
export interface SpokenStopContent {
  /** When arriving at the stop - spatial positioning */
  arrivalSpoken: string;
  /** Directing attention - where to look */
  lookAtSpoken: string;
  /** Context and information about what they're seeing */
  contextSpoken: string;
  /** Transition to next stop - spatial movement */
  transitionSpoken: string;
  /** Legacy: Short intro (deprecated, use arrivalSpoken + lookAtSpoken) */
  shortSpoken: string;
  /** Legacy: Walking direction (deprecated, use transitionSpoken) */
  walkingSpoken: string;
  /** Deeper content for "tell me more" (2-4 sentences, ~20-30 seconds) */
  deeperSpoken?: string;
  /** Whether a low-confidence disclaimer was added */
  hasDisclaimer: boolean;
  /** Recap offer for complex stops */
  recapOffer?: string;
  /** Main idea for recap */
  mainIdea?: string;
  /** Summary of what was just seen (for transition) */
  transitionSummary?: string;
  /** Hint about next stop (for transition) */
  transitionHint?: string;
  /** Connection type to next stop */
  connectionType?: string;
}

import type { AudienceType } from "./audience/types";

/**
 * Raw stop data input for script generation
 */
export interface StopData {
  title: string;
  artist?: string;
  year?: string;
  description: string;
  sectionName: string;
  floor?: string;
  isFirstStop?: boolean;
  isLastStop?: boolean;
  stopIndex?: number;
  totalStops?: number;
  /** Duration allocated for this stop in minutes */
  durationMin?: number;
  tourVibe?: "highlights" | "deep" | "chill";
  /** Provenance info for adding guardrails */
  provenanceInfo?: ProvenanceInfo;
  /** Language for generation */
  language?: Language;
  /** Museum name for credibility introduction */
  museumName?: string;
  /** Include behind the scenes content */
  includeBehindScenes?: boolean;
  /** Social mode for tour */
  socialMode?: SocialMode;
  /** Audience type for content adaptation */
  audienceType?: AudienceType;
  /** First-timer mode for extra welcoming content */
  isFirstTimer?: boolean;
  /** Avoid art jargon */
  avoidJargon?: boolean;
  /** Narrative structure for story threading */
  narrativeStructure?: NarrativeStructure;
  /** Previous stop titles for callbacks */
  previousStopTitles?: string[];
  /** Is this a highlight piece (for pauses) */
  isHighlight?: boolean;
  /** Does this piece have emotional content */
  hasEmotionalContent?: boolean;
  /** Key takeaway from this stop (for transitions) */
  keyTakeaway?: string;
  /** Next stop info for generating thoughtful transitions */
  nextStop?: {
    title: string;
    artist?: string;
    year?: string;
    description: string;
    sectionName?: string;
  };
}

/**
 * Configuration for chunking spoken content
 */
export const SPOKEN_CHUNK_CONFIG = {
  /** Target duration per chunk in seconds */
  targetDurationSec: 14,
  /** Minimum duration per chunk */
  minDurationSec: 10,
  /** Maximum duration per chunk */
  maxDurationSec: 18,
  /** Average words per second at normal pace */
  wordsPerSecond: 2.5,
  /** Pause between chunks in ms */
  interChunkPauseMs: 400,
  /** Pause after walking instruction in ms */
  afterWalkingPauseMs: 600,
};

/**
 * Conversational openers for different contexts (multilingual)
 */
const OPENERS: Record<Language, {
  firstStop: string[];
  highlights: string[];
  deep: string[];
  chill: string[];
  transition: string[];
}> = {
  en: {
    firstStop: [
      "Welcome! Let's begin with",
      "Alright, let's start your tour with",
      "Great to have you! First up,",
      "Welcome aboard. We're starting with",
    ],
    highlights: [
      "Here's",
      "This is",
      "You're looking at",
      "Now this is",
      "Take a look at",
    ],
    deep: [
      "Let's spend some time with",
      "Now here's something special.",
      "This one deserves your attention.",
      "Pause here a moment.",
    ],
    chill: [
      "Oh nice,",
      "Check this out—",
      "Here's a good one.",
      "This is pretty cool.",
    ],
    transition: [
      "Next up,",
      "Moving along,",
      "Our next stop is",
      "Now let's see",
    ],
  },
  es: {
    firstStop: [
      "¡Bienvenido! Comencemos con",
      "Muy bien, iniciemos tu recorrido con",
      "¡Qué gusto tenerte! Primero,",
      "Bienvenido. Empezamos con",
    ],
    highlights: [
      "Aquí está",
      "Esto es",
      "Estás viendo",
      "Ahora esto es",
      "Mira",
    ],
    deep: [
      "Dediquemos tiempo a",
      "Ahora aquí hay algo especial.",
      "Esta pieza merece tu atención.",
      "Pausa aquí un momento.",
    ],
    chill: [
      "Qué bien,",
      "Mira esto—",
      "Aquí hay una buena.",
      "Esto es bastante genial.",
    ],
    transition: [
      "Siguiente,",
      "Continuando,",
      "Nuestra próxima parada es",
      "Ahora veamos",
    ],
  },
  he: {
    firstStop: [
      "ברוכים הבאים! נתחיל עם",
      "בסדר, נתחיל את הסיור שלך עם",
      "נהדר שהצטרפת! קודם כל,",
      "ברוכים הבאים. נתחיל עם",
    ],
    highlights: [
      "הנה",
      "זה",
      "אתה מסתכל על",
      "עכשיו זה",
      "הסתכל על",
    ],
    deep: [
      "בואו נקדיש זמן ל",
      "הנה משהו מיוחד.",
      "היצירה הזו ראויה לתשומת לבך.",
      "עצור כאן לרגע.",
    ],
    chill: [
      "יפה,",
      "תראה את זה—",
      "הנה אחד טוב.",
      "זה די מגניב.",
    ],
    transition: [
      "הבא,",
      "ממשיכים,",
      "התחנה הבאה שלנו היא",
      "עכשיו בואו נראה",
    ],
  },
};

/**
 * Spatial arrival phrases (embodied, like standing together)
 */
const ARRIVAL_PHRASES: Record<Language, string[]> = {
  en: [
    "Stand here with me...",
    "Let's pause here for a moment.",
    "Come stand right here...",
    "Let's stop here together.",
    "Right here... take a moment.",
  ],
  es: [
    "Párate aquí conmigo...",
    "Pausemos aquí un momento.",
    "Ven, párate aquí...",
    "Detengámonos aquí juntos.",
    "Aquí mismo... toma un momento.",
  ],
  he: [
    "עמוד כאן איתי...",
    "בואו נעצור כאן לרגע.",
    "בוא לעמוד כאן...",
    "נעצור כאן יחד.",
    "ממש כאן... קח רגע.",
  ],
};

/**
 * Spatial look-at phrases (directing attention)
 */
const LOOK_AT_PHRASES: Record<Language, string[]> = {
  en: [
    "Turn slightly to your left...",
    "Look straight ahead...",
    "Turn your gaze to the right...",
    "Look up there...",
    "Direct your attention here...",
    "See that piece in front of you?",
  ],
  es: [
    "Gira ligeramente a tu izquierda...",
    "Mira directamente al frente...",
    "Dirige tu mirada a la derecha...",
    "Mira ahí arriba...",
    "Dirige tu atención aquí...",
    "¿Ves esa pieza frente a ti?",
  ],
  he: [
    "סובב קצת לשמאל שלך...",
    "הסתכל ישר קדימה...",
    "הפנה את המבט שלך לימין...",
    "הסתכל למעלה שם...",
    "הפנה את תשומת לבך לכאן...",
    "רואה את היצירה הזו מולך?",
  ],
};

/**
 * Spatial transition phrases (moving together)
 */
const TRANSITION_PHRASES: Record<Language, string[]> = {
  en: [
    "Let's walk together to the next piece...",
    "Come with me this way...",
    "Follow me over here...",
    "Let's move to the next gallery...",
    "Walk with me to...",
  ],
  es: [
    "Caminemos juntos a la siguiente pieza...",
    "Ven conmigo por aquí...",
    "Sígueme por aquí...",
    "Movámonos a la siguiente galería...",
    "Camina conmigo hacia...",
  ],
  he: [
    "בואו נלך יחד ליצירה הבאה...",
    "בוא איתי לכיוון הזה...",
    "לך אחרי לכאן...",
    "בואו נתקדם לגלריה הבאה...",
    "לך איתי אל...",
  ],
};

/**
 * Walking direction templates (spatial, embodied)
 */
const WALKING_TEMPLATES: Record<Language, {
  straight: string[];
  left: string[];
  right: string[];
  stairs: string[];
  nearby: string[];
}> = {
  en: {
    straight: [
      "Let's head straight through... you'll see it ahead.",
      "Continue straight with me...",
      "Keep walking forward... I'm right here with you.",
    ],
    left: [
      "Turn left with me... follow this way.",
      "Let's take a left here... come along.",
      "Turn left... I'll guide you.",
    ],
    right: [
      "Turn right... it's just ahead.",
      "Let's go right here... follow me.",
      "Turn right with me... this way.",
    ],
    stairs: [
      "Let's head up the stairs together...",
      "Come with me up these stairs...",
      "Let's go up one level... I'm with you.",
    ],
    nearby: [
      "Just a few steps ahead... I'm right here.",
      "It's right nearby... come with me.",
      "Just around the corner... follow me.",
    ],
  },
  es: {
    straight: [
      "Vamos directo... lo verás adelante.",
      "Continúa directo conmigo...",
      "Sigue caminando hacia adelante... estoy aquí contigo.",
    ],
    left: [
      "Gira a la izquierda conmigo... sigue por aquí.",
      "Tomemos la izquierda aquí... ven.",
      "Gira a la izquierda... te guío.",
    ],
    right: [
      "Gira a la derecha... está justo adelante.",
      "Vamos a la derecha aquí... sígueme.",
      "Gira a la derecha conmigo... por aquí.",
    ],
    stairs: [
      "Subamos las escaleras juntos...",
      "Ven conmigo por estas escaleras...",
      "Subamos un nivel... estoy contigo.",
    ],
    nearby: [
      "Solo unos pasos adelante... estoy aquí.",
      "Está muy cerca... ven conmigo.",
      "Justo a la vuelta de la esquina... sígueme.",
    ],
  },
  he: {
    straight: [
      "בואו נלך ישר... תראה את זה לפניך.",
      "המשך ישר איתי...",
      "המשך ללכת קדימה... אני כאן איתך.",
    ],
    left: [
      "סובב שמאלה איתי... לך בכיוון הזה.",
      "נקח שמאלה כאן... בוא.",
      "סובב שמאלה... אני אנחה אותך.",
    ],
    right: [
      "סובב ימינה... זה ממש לפניך.",
      "בואו נלך ימינה כאן... לך אחרי.",
      "סובב ימינה איתי... בכיוון הזה.",
    ],
    stairs: [
      "בואו נעלה במדרגות יחד...",
      "בוא איתי במדרגות האלה...",
      "נעלה קומה אחת... אני איתך.",
    ],
    nearby: [
      "רק כמה צעדים קדימה... אני כאן.",
      "זה ממש קרוב... בוא איתי.",
      "ממש מעבר לפינה... לך אחרי.",
    ],
  },
};

/**
 * Generate a random item from an array
 */
function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Clean and normalize text for speech
 */
function cleanForSpeech(text: string): string {
  return text
    // Remove multiple spaces
    .replace(/\s+/g, " ")
    // Remove markdown-style formatting
    .replace(/[*_~`]/g, "")
    // Normalize quotes
    .replace(/[""]/g, '"')
    .replace(/['']/g, "'")
    // Remove parenthetical references like (1890) unless part of title
    .replace(/\s*\(\d{4}\)\s*/g, " ")
    // Normalize dashes
    .replace(/—/g, "—")
    .replace(/--/g, "—")
    .trim();
}

/**
 * Shorten a description to target length while keeping it natural
 */
function shortenDescription(desc: string, maxSentences: number = 2): string {
  const sentences = desc.match(/[^.!?]+[.!?]+/g) || [desc];
  return sentences.slice(0, maxSentences).join(" ").trim();
}

/**
 * Low-confidence disclaimers (spoken naturally, multilingual)
 */
const LOW_CONFIDENCE_DISCLAIMERS: Record<Language, string[]> = {
  en: [
    "I'm not fully sure about this—here's what public sources suggest.",
    "Based on what I've gathered, though you might want to verify with museum staff.",
    "I should mention this is based on general knowledge, not verified museum data.",
  ],
  es: [
    "No estoy completamente seguro de esto—esto es lo que sugieren las fuentes públicas.",
    "Basado en lo que he recopilado, aunque podrías querer verificar con el personal del museo.",
    "Debo mencionar que esto se basa en conocimiento general, no en datos verificados del museo.",
  ],
  he: [
    "אני לא בטוח לגמרי בזה—הנה מה שמקורות ציבוריים מציעים.",
    "על סמך מה שאספתי, אבל כדאי לאמת עם צוות המוזיאון.",
    "אני צריך לציין שזה מבוסס על ידע כללי, לא נתונים מאומתים מהמוזיאון.",
  ],
};

/**
 * Add breathing cues and pauses to make speech feel natural
 * Ellipses create natural pauses in speech synthesis
 */
function addBreathingCues(text: string): string {
  // Don't double-add ellipses
  if (text.includes("...")) {
    return text;
  }
  
  return text
    // Add pause after spatial positioning phrases
    .replace(/(Stand here|Let's pause|Come stand|Right here|Párate aquí|Pausemos aquí)([^.!?])/g, "$1...$2")
    // Add pause after spatial direction phrases
    .replace(/(Turn slightly|Look straight|Turn your gaze|Look up|Direct your attention|Gira ligeramente|Mira directamente)([^.!?])/g, "$1...$2")
    // Add pause after "Let's" / "Vamos" phrases for natural flow
    .replace(/(Let's [^.!?]{10,40})([.!?])/g, "$1...$2")
    .replace(/(Vamos [^.!?]{10,40})([.!?])/g, "$1...$2")
    // Add pause between short sentences for breathing
    .replace(/\. ([A-Z][^.!?]{0,40})\./g, "... $1.")
    // Add pause after questions
    .replace(/\? ([A-Z])/g, "?... $1")
    // Ensure natural pauses in longer sentences (mid-sentence break)
    .replace(/([^.!?]{60,})([.!?])/g, (match, before, punct) => {
      const midPoint = Math.floor(before.length / 2);
      const lastComma = before.lastIndexOf(",", midPoint);
      const lastSpace = before.lastIndexOf(" ", midPoint);
      const breakPoint = lastComma > 0 ? lastComma : lastSpace;
      if (breakPoint > 20 && breakPoint < before.length - 20) {
        return before.slice(0, breakPoint + 1) + "..." + before.slice(breakPoint + 1) + punct;
      }
      return match;
    });
}

/**
 * Generate spoken content from stop data (embodied, spatial guide)
 * Creates a human companion feel with spatial language
 */
export function generateSpokenContent(data: StopData): SpokenStopContent {
  const { title, artist, year, description, sectionName, floor, isFirstStop = false, isLastStop = false, stopIndex = 0, totalStops = 1, durationMin = 3, tourVibe = "highlights", provenanceInfo, language = "en", includeBehindScenes = true, socialMode = "solo", museumName, audienceType = "casual", isFirstTimer = false, avoidJargon = false, narrativeStructure, previousStopTitles = [] } = data;
  
  // Generate narrative structure if not provided
  const narrative = narrativeStructure || generateNarrativeStructure(
    museumName || "Museum",
    totalStops,
    language,
    tourVibe
  );
  
  // Get narrative elements for this stop
  const stopNarrative = generateStopNarrative(
    stopIndex,
    totalStops,
    title,
    previousStopTitles,
    narrative,
    language
  );
  
  // Get social context adjustments
  const socialContext = getSocialContext(socialMode);
  
  // Check if we need a low-confidence disclaimer
  const needsDisclaimer = provenanceInfo && provenanceInfo.confidence < LOW_CONFIDENCE_THRESHOLD;
  
  // Clean inputs
  const cleanTitle = cleanForSpeech(title);
  const cleanDesc = cleanForSpeech(description);
  
  // Get language-specific patterns
  const langOpeners = OPENERS[language];
  const arrivalPhrases = ARRIVAL_PHRASES[language];
  const lookAtPhrases = LOOK_AT_PHRASES[language];
  const transitionPhrases = TRANSITION_PHRASES[language];
  
  // Build attribution string (language-specific)
  let attribution = "";
  if (artist) {
    if (language === "es") {
      attribution = `de ${artist}`;
      if (year) {
        attribution += `, de ${year}`;
      }
    } else {
      attribution = `by ${artist}`;
      if (year) {
        attribution += `, from ${year}`;
      }
    }
  }

  // 1. ARRIVAL SPOKEN - Spatial positioning, like standing together
  let arrivalSpoken: string;
  if (isFirstStop) {
    // Generate credibility introduction (functions imported at top of file)
    const museumNameForIntro = museumName || (sectionName.includes("•") 
      ? sectionName.split("•")[0].trim() 
      : sectionName || "this museum");
    
    if (isFirstTimer) {
      // First-timer gets a special welcoming intro
      arrivalSpoken = generateFirstTimerOpening(museumNameForIntro, language);
      // Add quick etiquette reminder
      arrivalSpoken += `... ${generateEtiquetteReminder(language)}`;
    } else {
      // Start with the narrative opening - why this museum matters
      const narrativeOpening = generateNarrativeOpening(narrative, museumNameForIntro, language);
      
      // Add credibility intro
      const credibilityIntro = generateCredibilityIntro(museumNameForIntro, language);
      const credibilityScript = formatCredibilityIntro(credibilityIntro, language);
      
      arrivalSpoken = `${narrativeOpening}... ${credibilityScript}`;
    }
  } else {
    // Build arrival with narrative elements
    let narrativePrefix = "";
    
    // Add phase transition at key moments
    if (stopNarrative.phaseTransition) {
      narrativePrefix = `${stopNarrative.phaseTransition} `;
    }
    
    // Add tension payoff if this is the reveal stop
    if (stopNarrative.tensionPayoff) {
      narrativePrefix += `${stopNarrative.tensionPayoff} `;
    }
    
    // For subsequent stops, first-timers get encouraging transitions
    if (isFirstTimer) {
      arrivalSpoken = narrativePrefix + getFirstTimerTransition(stopIndex, totalStops, language);
    } else {
      arrivalSpoken = narrativePrefix + randomFrom(arrivalPhrases);
    }
  }
  
  // 2. LOOK AT SPOKEN - Directing attention spatially
  const lookAtSpoken = `${randomFrom(lookAtPhrases)} ${cleanTitle}${attribution ? `, ${attribution}` : ""}.`;
  
  // 3. CONTEXT SPOKEN - Generate rich, engaging tour guide content
  // Use the rich content generator for substantial, interesting narration
  const richContentInput: ContentGenerationInput = {
    title: cleanTitle,
    artist,
    year,
    description: cleanDesc,
    durationMin,
    language,
    isFirstStop,
    isLastStop,
    stopIndex,
    totalStops,
  };
  
  const richContent = generateRichTourContent(richContentInput);
  
  // Use the full rich script as the base context
  let contextSpoken = richContent.fullScript;
  
  // Adjust for social mode
  if (socialContext.adjustments.sentenceLength === "short") {
    // Kids mode: shorten sentences
    contextSpoken = shortenForKids(contextSpoken, language);
  }
  
  // Adjust tone for social mode
  contextSpoken = adjustToneForSocialMode(contextSpoken, socialMode, language);
  
  // Replace jargon with simple explanations for first-timers
  if (avoidJargon) {
    contextSpoken = replaceJargon(contextSpoken, language);
  }
  
  // Add periodic encouragement for first-timers
  if (isFirstTimer && stopIndex > 0 && stopIndex % 3 === 0) {
    const encouragement = getEncouragementMessage(language);
    contextSpoken = `${encouragement}... ${contextSpoken}`;
  }
  
  // Add narrative elements to weave the story
  // Big picture reminder connects this stop to the overall theme
  if (stopNarrative.bigPictureReminder) {
    contextSpoken = `${contextSpoken}... ${stopNarrative.bigPictureReminder}`;
  }
  
  // Callback to earlier stops creates connections
  if (stopNarrative.callback) {
    contextSpoken = `${stopNarrative.callback}... ${contextSpoken}`;
  }
  
  // Tension setup foreshadows what's to come
  if (stopNarrative.tensionSetup) {
    contextSpoken = `${contextSpoken}... ${stopNarrative.tensionSetup}`;
  }
  
  // Add natural pauses in the middle of longer descriptions
  if (contextSpoken.length > 80) {
    const midPoint = Math.floor(contextSpoken.length / 2);
    const lastSpace = contextSpoken.lastIndexOf(" ", midPoint);
    if (lastSpace > 0) {
      contextSpoken = contextSpoken.slice(0, lastSpace) + "..." + contextSpoken.slice(lastSpace + 1);
    }
  }
  
  // Add social mode specific content
  if (socialContext.adjustments.includeQuestions && socialMode === "kids") {
    // Add kid-friendly questions
    const kidQuestions = generateKidQuestions(cleanTitle, cleanDesc, language);
    if (kidQuestions.length > 0 && Math.random() < 0.3) {
      // 30% chance to add a question
      const question = kidQuestions[Math.floor(Math.random() * kidQuestions.length)];
      contextSpoken = `${contextSpoken} ${question}`;
    }
  }
  
  if (socialContext.adjustments.includeFunFacts) {
    // Add fun facts for kids/friends
    const facts = generateFunFacts(cleanTitle, cleanDesc, artist, language);
    if (facts.length > 0 && Math.random() < 0.25) {
      // 25% chance to add a fun fact
      const fact = facts[Math.floor(Math.random() * facts.length)];
      const prefix = language === "es" ? "¡Dato curioso!" : "Fun fact!";
      contextSpoken = `${contextSpoken} ${prefix} ${fact}`;
    }
  }
  
  if (socialContext.adjustments.includeDebates && socialMode === "friends") {
    // Add debate questions for friends
    const debateQuestions = generateDebateQuestions(cleanTitle, cleanDesc, language);
    if (debateQuestions.length > 0 && Math.random() < 0.2) {
      // 20% chance to add a debate question
      const question = debateQuestions[Math.floor(Math.random() * debateQuestions.length)];
      contextSpoken = `${contextSpoken} ${question}`;
    }
  }
  
  if (socialMode === "date") {
    // Add conversation starters for date mode
    const starters = generateDateConversationStarters(cleanTitle, cleanDesc, language);
    if (starters.length > 0 && Math.random() < 0.25) {
      // 25% chance to add a conversation starter
      const starter = starters[Math.floor(Math.random() * starters.length)];
      contextSpoken = `${contextSpoken} ${starter}`;
    }
  }
  
  // Add personality moment (rare, contextual)
  const personalityMoment = getPersonalityMoment(
    cleanTitle,
    cleanDesc,
    sectionName,
    artist,
    provenanceInfo,
    language
  );
  
  if (personalityMoment) {
    const formattedMoment = formatPersonalityMoment(personalityMoment, language);
    // Insert personality moment naturally (after first sentence or at the end)
    const sentences = contextSpoken.match(/[^.!?]+[.!?]+/g) || [contextSpoken];
    if (sentences.length > 1) {
      // Insert after first sentence for natural flow
      contextSpoken = `${sentences[0]} ${formattedMoment} ${sentences.slice(1).join(" ")}`;
    } else {
      // If only one sentence, add at the end
      contextSpoken = `${contextSpoken} ${formattedMoment}`;
    }
  }

  // Add behind-the-scenes insight (rare, contextual, labeled)
  if (includeBehindScenes) {
    const behindScenesInsight = getBehindScenesInsight(
      cleanTitle,
      cleanDesc,
      sectionName,
      floor,
      language
    );

    if (behindScenesInsight) {
      const formattedInsight = formatBehindScenesInsight(behindScenesInsight, language);
      // Insert after main content, before disclaimer if present
      const sentences = contextSpoken.match(/[^.!?]+[.!?]+/g) || [contextSpoken];
      if (sentences.length > 1) {
        // Insert after second sentence for natural flow
        contextSpoken = `${sentences.slice(0, 2).join(" ")} ${formattedInsight} ${sentences.slice(2).join(" ")}`;
      } else {
        // If only one sentence, add at the end
        contextSpoken = `${contextSpoken} ${formattedInsight}`;
      }
    }
  }
  
  // Add disclaimer if needed (after personality moment)
  if (needsDisclaimer) {
    const disclaimer = randomFrom(LOW_CONFIDENCE_DISCLAIMERS[language]);
    contextSpoken = `${disclaimer} ${contextSpoken}`;
  }
  
  // Check if this is a complex stop that needs a recap
  const needsRecap = isComplexStop(cleanDesc, contextSpoken);
  let recapOffer: string | undefined;
  let mainIdeaForRecap: string | undefined;
  
  if (needsRecap && !isFirstStop) {
    // Create micro-learning chunk to extract main idea
    const microChunk = createMicroLearningChunk(cleanTitle, cleanDesc, language);
    const recap = generateRecapOffer(cleanTitle, microChunk.mainIdea, language);
    recapOffer = recap.question;
    mainIdeaForRecap = recap.summary;
  }
  
  // Add subtle delight moment (rare, context-aware)
  // Only add after main content, before transition
  if (shouldIncludeDelightMoment(stopIndex, totalStops, isFirstStop, isLastStop)) {
    const delightMoment = generateDelightMoment(
      cleanTitle,
      cleanDesc,
      language,
      stopIndex,
      totalStops
    );
    
    if (delightMoment) {
      const formatted = formatDelightMoment(delightMoment, language);
      
      // Insert delight moment after context, before transition
      // Add a natural pause before it (represented by ellipsis)
      contextSpoken = `${contextSpoken}... ${formatted.text}`;
      
      // Note: The pause will be handled by the TTS system via breathing cues
      // We add extra ellipsis to indicate a longer pause
      if (formatted.pauseAfter > 0) {
        contextSpoken = `${contextSpoken}...`;
      }
    }
  }
  
  // 4. TRANSITION SPOKEN - Thoughtful connection to next stop
  let transitionSpoken = "";
  let transitionSummary: string | undefined;
  let transitionHint: string | undefined;
  let connectionType: string | undefined;
  
  // Use thoughtful transitions if we have next stop info
  if (data.nextStop && !isLastStop) {
    const currentSectionName = sectionName || "";
    const nextSectionName = data.nextStop.sectionName || "";
    
    // Detect connection type for all transitions
    connectionType = detectConnectionType(
      cleanTitle,
      cleanDesc,
      artist,
      year,
      data.nextStop.title,
      data.nextStop.description,
      data.nextStop.artist,
      data.nextStop.year
    );
    
    // If changing sections, add section transition
    if (currentSectionName && nextSectionName && currentSectionName !== nextSectionName) {
      transitionSpoken = generateSectionTransition(currentSectionName, nextSectionName, language);
    } else {
      // Generate thoughtful transition with summary, connection, and hint
      const transitionContent = generateTransition(
        {
          title: cleanTitle,
          artist: artist,
          year: year,
          description: cleanDesc,
          keyTakeaway: data.keyTakeaway,
        },
        {
          title: data.nextStop.title,
          artist: data.nextStop.artist,
          year: data.nextStop.year,
          description: data.nextStop.description,
        },
        language
      );
      transitionSpoken = transitionContent.spoken;
      transitionSummary = transitionContent.summary;
      transitionHint = transitionContent.hint;
    }
    
    // Add walking direction
    const walkingDir = generateWalkingDirection(sectionName, floor, language);
    transitionSpoken = `${transitionSpoken}... ${walkingDir}`;
  } else if (!isLastStop) {
    // Fallback to basic walking direction
    transitionSpoken = generateWalkingDirection(sectionName, floor, language);
  } else {
    // Last stop - no transition needed
    transitionSpoken = "";
  }
  
  // Add curiosity hook sparingly to create anticipation (not on last stop)
  if (!isLastStop && shouldAddHook(stopIndex, totalStops, -3)) {
    const hookContext = detectHookContext(cleanTitle, cleanDesc);
    const hook = generateCuriosityHook(stopIndex, totalStops, language, hookContext);
    if (hook) {
      const hookText = formatHookForSpeech(hook);
      // Insert hook before the transition for better flow
      transitionSpoken = `${hookText}... ${transitionSpoken}`;
    }
  }
  
  // Legacy fields for backward compatibility
  const shortSpoken = `${arrivalSpoken} ${lookAtSpoken}`;
  const walkingSpoken = transitionSpoken;
  
  // Generate deeper content
  let deeperSpoken = generateDeeperContent(cleanTitle, cleanDesc, attribution, tourVibe, language);
  if (needsDisclaimer && language === "en") {
    deeperSpoken = `Please note this is based on general knowledge. ${deeperSpoken}`;
  } else if (needsDisclaimer && language === "es") {
    deeperSpoken = `Ten en cuenta que esto se basa en conocimiento general. ${deeperSpoken}`;
  }
  
  // CONTEMPLATIVE PAUSE - Add intentional silence moments
  let contemplativePause: string | undefined;
  const isHighlight = data.isHighlight || false;
  const hasEmotionalContent = data.hasEmotionalContent || detectEmotionalContent(cleanDesc);
  
  if (shouldAddPause(stopIndex, totalStops, durationMin, isHighlight)) {
    const pauseType = selectPauseType(stopIndex, totalStops, isHighlight, hasEmotionalContent);
    const pauseDuration = isHighlight ? 8 : (hasEmotionalContent ? 10 : 7);
    const pauseContent = generatePauseContent(pauseType, language, pauseDuration, "browser");
    
    // Insert pause after context - the prime moment for reflection
    contemplativePause = `${pauseContent.spokenIntro} ${pauseContent.silenceMarker} ${pauseContent.spokenResumption}`;
    
    // Add pause into context spoken for a natural flow
    contextSpoken = `${contextSpoken}... ${contemplativePause}`;
  }

  // COMPANION VOICE TRANSFORMATION
  // Replace system phrases with inclusive, companion-like language
  let finalArrival = replaceSystemPhrases(arrivalSpoken, language);
  let finalLookAt = replaceSystemPhrases(lookAtSpoken, language);
  let finalContext = replaceSystemPhrases(contextSpoken, language);
  let finalTransition = replaceSystemPhrases(transitionSpoken, language);
  let finalWalking = replaceSystemPhrases(walkingSpoken, language);
  let finalDeeper = deeperSpoken ? replaceSystemPhrases(deeperSpoken, language) : undefined;
  
  // Add appreciation at certain stops (roughly every 3-4 stops)
  if (shouldAddAppreciation(stopIndex, totalStops) || data.isHighlight) {
    const appreciation = getAppreciationPhrase(language);
    // Insert appreciation after the lookAt segment
    finalLookAt = `${finalLookAt}... ${appreciation}`;
  }
  
  // Add personal touch to context for highlights
  if (data.isHighlight) {
    finalContext = addPersonalTouch(finalContext, language, "warm");
  } else if (Math.random() < 0.25) {
    // Random personal touch on some stops
    finalContext = addPersonalTouch(finalContext, language, "subtle");
  }

  // Add breathing cues to all spoken segments
  return {
    arrivalSpoken: addBreathingCues(cleanForSpeech(finalArrival)),
    lookAtSpoken: addBreathingCues(cleanForSpeech(finalLookAt)),
    contextSpoken: addBreathingCues(cleanForSpeech(finalContext)),
    transitionSpoken: addBreathingCues(cleanForSpeech(finalTransition)),
    shortSpoken: addBreathingCues(cleanForSpeech(shortSpoken)),
    walkingSpoken: addBreathingCues(cleanForSpeech(finalWalking)),
    deeperSpoken: finalDeeper ? addBreathingCues(cleanForSpeech(finalDeeper)) : undefined,
    hasDisclaimer: needsDisclaimer || false,
    recapOffer: recapOffer ? addBreathingCues(cleanForSpeech(recapOffer)) : undefined,
    mainIdea: mainIdeaForRecap,
    transitionSummary: transitionSummary,
    transitionHint: transitionHint,
    connectionType: connectionType,
  };
}

/**
 * Generate a walking direction based on section hints (spatial, embodied)
 */
function generateWalkingDirection(sectionName: string, floor?: string, language: Language = "en"): string {
  const templates = WALKING_TEMPLATES[language];
  
  // Simple heuristics based on common section naming patterns
  const lowerSection = sectionName.toLowerCase();
  
  if (lowerSection.includes("entrance") || lowerSection.includes("lobby")) {
    return randomFrom(templates.straight);
  }
  if (lowerSection.includes("wing") || lowerSection.includes("gallery")) {
    if (lowerSection.includes("east") || lowerSection.includes("right")) {
      return randomFrom(templates.right);
    }
    if (lowerSection.includes("west") || lowerSection.includes("left")) {
      return randomFrom(templates.left);
    }
  }
  if (floor && (floor.includes("2") || floor.includes("upper") || floor.includes("second"))) {
    return randomFrom(templates.stairs);
  }
  
  // Default to nearby
  return randomFrom(templates.nearby);
}

/**
 * Detect if content has emotional themes
 */
function detectEmotionalContent(description: string): boolean {
  const emotionalKeywords = [
    // Feelings
    "love", "death", "grief", "joy", "sorrow", "pain", "hope", "fear",
    "longing", "despair", "passion", "suffering", "loss", "mourning",
    // Themes
    "war", "peace", "tragedy", "triumph", "sacrifice", "devotion",
    "mother", "child", "family", "farewell", "reunion",
    // Spanish
    "amor", "muerte", "dolor", "alegría", "tristeza", "esperanza",
    // Hebrew
    "אהבה", "מוות", "כאב", "שמחה", "עצב", "תקווה",
  ];
  
  const lowerDesc = description.toLowerCase();
  return emotionalKeywords.some(word => lowerDesc.includes(word));
}

/**
 * Generate deeper exploration content (multilingual)
 */
function generateDeeperContent(
  title: string, 
  description: string, 
  attribution: string,
  vibe: string,
  language: Language = "en"
): string {
  // Use the full description for deeper content
  const sentences = description.match(/[^.!?]+[.!?]+/g) || [description];
  
  const endings: Record<Language, Record<string, string[]>> = {
    en: {
      highlights: ["Notice how the artist captured this moment.", "What stands out to you?"],
      deep: ["Consider the historical context here.", "There's so much depth to explore."],
      chill: ["Pretty fascinating, right?", "Take your time with this one."],
    },
    es: {
      highlights: ["Observa cómo el artista capturó este momento.", "¿Qué te llama la atención?"],
      deep: ["Considera el contexto histórico aquí.", "Hay tanta profundidad por explorar."],
      chill: ["Bastante fascinante, ¿verdad?", "Tómate tu tiempo con esta."],
    },
    he: {
      highlights: ["שים לב איך האמן תפס את הרגע הזה.", "מה בולט לעיניך?"],
      deep: ["חשוב על ההקשר ההיסטורי כאן.", "יש כאן כל כך הרבה עומק לחקור."],
      chill: ["מרתק, לא?", "קח את הזמן שלך עם זה."],
    },
  };
  
  if (sentences.length <= 2) {
    // If description is short, add some context
    const shortContexts: Record<Language, { created: string; is: string; notice: string }> = {
      en: { created: "was created", is: "is", notice: "Take your time to notice the details that catch your eye." },
      es: { created: "fue creado", is: "es", notice: "Tómate tu tiempo para notar los detalles que llamen tu atención." },
      he: { created: "נוצר", is: "הוא", notice: "קח את הזמן שלך לשים לב לפרטים שמושכים את עינך." },
    };
    const ctx = shortContexts[language];
    return `${title} ${attribution ? `${ctx.created} ${attribution}. ` : `${ctx.is} `}${description} ${ctx.notice}`;
  }
  
  // For longer descriptions, take 2-4 sentences
  const deepContent = sentences.slice(0, Math.min(4, sentences.length)).join(" ");
  
  // Add a reflective ending based on vibe
  const ending = randomFrom(endings[language][vibe] || endings[language].highlights);
  return `${deepContent} ${ending}`;
}

/**
 * Estimate duration of spoken text in seconds
 */
export function estimateSpokenDuration(text: string, pacing: VoicePacing = "normal"): number {
  const wordCount = text.split(/\s+/).length;
  const pacingMultipliers: Record<VoicePacing, number> = {
    calm: 0.85,
    normal: 1.0,
    fast: 1.15,
    noisy: 0.8, // Slower for noisy environments
  };
  const adjustedWPS = SPOKEN_CHUNK_CONFIG.wordsPerSecond * pacingMultipliers[pacing];
  return Math.ceil(wordCount / adjustedWPS);
}

/**
 * A speech chunk optimized for natural delivery
 */
export interface SpeechChunk {
  text: string;
  durationSec: number;
  index: number;
  isWalking?: boolean;
}

/**
 * Split text into natural speech chunks (10-18 seconds each)
 */
export function chunkForSpeech(text: string, pacing: VoicePacing = "normal"): SpeechChunk[] {
  const { minDurationSec, maxDurationSec, targetDurationSec, wordsPerSecond } = SPOKEN_CHUNK_CONFIG;
  
  // Calculate word targets based on pacing
  const pacingMultipliers: Record<VoicePacing, number> = {
    calm: 0.85,
    normal: 1.0,
    fast: 1.15,
    noisy: 0.8, // Slower for noisy environments
  };
  const adjustedWPS = wordsPerSecond * pacingMultipliers[pacing];
  const targetWords = Math.floor(targetDurationSec * adjustedWPS);
  const minWords = Math.floor(minDurationSec * adjustedWPS);
  const maxWords = Math.floor(maxDurationSec * adjustedWPS);
  
  // Split into sentences
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  const chunks: SpeechChunk[] = [];
  let currentChunk: string[] = [];
  let currentWordCount = 0;
  
  for (const sentence of sentences) {
    const sentenceWords = sentence.trim().split(/\s+/).length;
    
    // If adding this sentence exceeds max, start a new chunk
    if (currentWordCount + sentenceWords > maxWords && currentChunk.length > 0) {
      const chunkText = currentChunk.join(" ").trim();
      chunks.push({
        text: chunkText,
        durationSec: estimateSpokenDuration(chunkText, pacing),
        index: chunks.length,
      });
      currentChunk = [];
      currentWordCount = 0;
    }
    
    currentChunk.push(sentence.trim());
    currentWordCount += sentenceWords;
    
    // If we've reached target and have enough, complete the chunk
    if (currentWordCount >= targetWords && currentWordCount >= minWords) {
      const chunkText = currentChunk.join(" ").trim();
      chunks.push({
        text: chunkText,
        durationSec: estimateSpokenDuration(chunkText, pacing),
        index: chunks.length,
      });
      currentChunk = [];
      currentWordCount = 0;
    }
  }
  
  // Handle remaining content
  if (currentChunk.length > 0) {
    const chunkText = currentChunk.join(" ").trim();
    const wordCount = chunkText.split(/\s+/).length;
    
    // If it's too short and we have previous chunks, merge with the last one
    if (wordCount < minWords && chunks.length > 0) {
      const lastChunk = chunks[chunks.length - 1];
      const mergedText = `${lastChunk.text} ${chunkText}`;
      const mergedWordCount = mergedText.split(/\s+/).length;
      
      // Only merge if combined is still under max
      if (mergedWordCount <= maxWords * 1.2) {
        lastChunk.text = mergedText;
        lastChunk.durationSec = estimateSpokenDuration(mergedText, pacing);
      } else {
        // Otherwise keep as separate chunk
        chunks.push({
          text: chunkText,
          durationSec: estimateSpokenDuration(chunkText, pacing),
          index: chunks.length,
        });
      }
    } else {
      chunks.push({
        text: chunkText,
        durationSec: estimateSpokenDuration(chunkText, pacing),
        index: chunks.length,
      });
    }
  }
  
  // Re-index after any merging
  return chunks.map((chunk, i) => ({ ...chunk, index: i }));
}

/**
 * Generate a complete spoken script for a stop with proper chunking
 */
export function generateStopScript(
  data: StopData,
  options: {
    includeWalking?: boolean;
    includeDeeper?: boolean;
    pacing?: VoicePacing;
  } = {}
): SpeechChunk[] {
  const { includeWalking = true, includeDeeper = false, pacing = "normal" } = options;
  
  const content = generateSpokenContent(data);
  const allChunks: SpeechChunk[] = [];
  
  // Add walking instruction first (if included)
  if (includeWalking && content.walkingSpoken) {
    allChunks.push({
      text: content.walkingSpoken,
      durationSec: estimateSpokenDuration(content.walkingSpoken, pacing),
      index: 0,
      isWalking: true,
    });
  }
  
  // Add main content chunks
  const mainChunks = chunkForSpeech(content.shortSpoken, pacing);
  allChunks.push(...mainChunks.map((c, i) => ({
    ...c,
    index: allChunks.length + i,
  })));
  
  // Add deeper content if requested
  if (includeDeeper && content.deeperSpoken) {
    const deeperChunks = chunkForSpeech(content.deeperSpoken, pacing);
    allChunks.push(...deeperChunks.map((c, i) => ({
      ...c,
      index: allChunks.length + i,
    })));
  }
  
  // Final re-indexing
  return allChunks.map((chunk, i) => ({ ...chunk, index: i }));
}

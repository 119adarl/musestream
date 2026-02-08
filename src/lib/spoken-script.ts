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
  validateObjectAnchoring,
  filterValidObjectAnchoredStops,
  OBJECT_ANCHORING_REQUIREMENTS,
  // Narrative transition utilities
  validateNarrativeConnection,
  detectNarrativeConnectionType,
  filterValidNarrativeStops,
  buildNarrativeConnections,
  NARRATIVE_TRANSITION_REQUIREMENTS,
  // Human story utilities
  validateTourHasHumanStory,
  HUMAN_STORY_REQUIREMENTS,
  // Tour quality check
  runTourQualityCheck,
  formatQualityReport,
  validateAndRegenerateTour,
  wouldTourPass,
  TOUR_QUALITY_STANDARDS,
  // SSML utilities
  convertToSSML,
  convertContentToSSML,
  stripSSML,
  validateSSML,
  createSSMLNarration,
  wrapInSSML,
  ssmlBreak,
  ssmlEmphasis,
  ssmlProsody,
  SSML_PAUSE,
  type ContentGenerationInput,
  type NarrativeConnectionType,
  type HumanStoryType,
  type HumanStory,
  type TourQualityResult,
  type TourRejectionReason,
  type SSMLEmphasisLevel,
  type SSMLProsody,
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

// ============================================================================
// NARRATION STRATEGY: FULL PROSE FIRST, THEN CHUNK
// ============================================================================
// 
// CRITICAL: Generate complete, natural prose FIRST. Then split into chunks.
// 
// WHY: Sentence-by-sentence TTS causes robotic cadence. The TTS engine
// processes each chunk independently, losing the natural flow between
// sentences. By generating full prose first, we ensure:
// - Natural rhythm and cadence across the entire narration
// - Smooth transitions between ideas
// - Emotional consistency throughout
// - Prosodic patterns that span multiple sentences
//
// The chunks are ONLY for TTS technical requirements (buffer limits, 
// streaming, interruptibility) - NOT for content generation.
// ============================================================================

/**
 * A single audio chunk derived from the full narration.
 * 
 * IMPORTANT: These chunks are derived FROM the full narration,
 * not generated independently. The full narration is the source of truth.
 */
export interface AudioChunk {
  /** The text content for this chunk */
  text: string;
  /** The purpose of this chunk (for debugging/logging) */
  purpose: "arrival" | "attention" | "content" | "transition" | "deeper" | "emotional";
  /** Approximate duration in seconds (for UI/timing) */
  estimatedDurationSec: number;
  /** Whether this chunk can be skipped (for impatient listeners) */
  skippable: boolean;
  /** Natural break point type - affects TTS pause duration */
  breakType: "sentence" | "paragraph" | "thought" | "dramatic";
}

/**
 * Full narration with derived audio chunks.
 * 
 * CRITICAL RULE: Generate fullNarration FIRST as natural prose.
 * THEN derive audioChunks from it. NEVER generate chunks independently.
 */
export interface NarrationWithChunks {
  /**
   * THE SOURCE OF TRUTH: Complete narration as natural prose.
   * This is what would be spoken if TTS had no buffer limits.
   * All audio chunks are derived from this.
   */
  fullNarration: string;
  
  /**
   * Audio chunks derived from fullNarration.
   * These exist ONLY for TTS technical requirements.
   * Concatenating all chunk texts should equal fullNarration.
   */
  audioChunks: AudioChunk[];
  
  /**
   * Word count of the full narration
   */
  wordCount: number;
  
  /**
   * Estimated total duration in seconds
   */
  estimatedDurationSec: number;
}

/**
 * Structured spoken content for a tour stop (embodied, spatial guide)
 */
export interface SpokenStopContent {
  // ========== PRIMARY: FULL NARRATION (GENERATE THIS FIRST) ==========
  
  /**
   * THE PRIMARY SPOKEN CONTENT: Full narration as natural prose.
   * Generate this FIRST. All other spoken fields are derived or secondary.
   * 75-150 words, 30-60 seconds when spoken naturally.
   */
  fullNarration: NarrationWithChunks;
  
  // ========== LEGACY FIELDS (for backward compatibility) ==========
  // These are now DERIVED from fullNarration, not generated independently.
  
  /** @deprecated Use fullNarration.audioChunks instead */
  arrivalSpoken: string;
  /** @deprecated Use fullNarration.audioChunks instead */
  lookAtSpoken: string;
  /** @deprecated Use fullNarration.audioChunks instead */
  contextSpoken: string;
  /** @deprecated Use fullNarration.audioChunks instead */
  transitionSpoken: string;
  /** @deprecated Use fullNarration instead */
  shortSpoken: string;
  /** @deprecated Use fullNarration.audioChunks instead */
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
  
  // ========== REQUIRED NARRATIVE FIELDS (TourStopNarrative) ==========
  // These fields make visitors CARE - every stop MUST have these
  
  /** 
   * Why this stop matters (2-3 sentences)
   * Must answer: Why should someone stop here instead of walking past?
   */
  whyThisStopMatters: string;
  
  /**
   * Specific visual details to notice
   * Must be concrete, not generic "notice the technique"
   */
  whatToNotice: string;
  
  /**
   * Human story - a person, moment, or conflict
   * Every stop MUST have a human element
   */
  humanStory: string;
  
  /**
   * Emotional hook - why should a human care?
   * Connect to universal emotions
   */
  emotionalHook: string;
  
  /**
   * @deprecated Use fullNarration instead
   * Natural spoken narration (75-150 words, 30-60 seconds)
   * The primary spoken content that weaves all elements together
   */
  spokenNarration: string;
  
  /**
   * Emotional tone for this stop
   * The guide MUST express genuine emotion, not deliver facts flatly
   * A flat emotional tone = failed tour
   */
  emotionalTone: import("./tour-content-generator").StopEmotionalTone;
}

import type { AudienceType } from "./audience/types";

/**
 * Raw stop data input for script generation
 * 
 * IMPORTANT: Every stop MUST be anchored to a specific object/artifact/artwork.
 * The object-anchored fields are REQUIRED for all stops.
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
    /** The object name for narrative connection */
    objectName?: string;
    /** Narrative thread for foreshadowing */
    narrativeThread?: string;
  };
  
  /** Previous stop info for narrative transitions */
  previousStop?: {
    title: string;
    artist?: string;
    year?: string;
    description: string;
    /** The object name for narrative connection */
    objectName?: string;
    /** Narrative thread from previous stop */
    narrativeThread?: string;
  };
  
  // ========== OBJECT-ANCHORED CONTENT ==========
  // Every stop SHOULD center on a specific object. Stops with proper object
  // anchoring are preferred. If these fields cannot be filled with real content,
  // consider removing the stop from the tour.
  // 
  // BEST PRACTICE: Data providers should supply these fields for all objects.
  // When missing, fallback content will be generated but quality will be reduced.
  
  /** The specific object/artifact/artwork this stop centers on */
  objectName?: string;
  /** Visual description of the object - what it looks like (materials, colors, size, condition) */
  visualDescription?: string;
  /** Why the object was created - its original purpose */
  whyItExists?: string;
  /** How the object survived to the present day */
  whyItSurvived?: string;
  /** Why this object is in this museum/collection */
  whyItIsHere?: string;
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
  /** Average words per second at warm pace */
  wordsPerSecond: 2.2,
  /** Pause between chunks in ms — generous for warmth */
  interChunkPauseMs: 600,
  /** Pause after walking instruction in ms */
  afterWalkingPauseMs: 800,
};

// =============================================================================
// GUIDE PRESENCE INTROS
// =============================================================================
//
// Short, human phrases spoken BEFORE each narration block.
// Purpose: mask robotic TTS onset, establish human warmth, signal
// that a real person is thinking and about to share something.
//
// Rules:
// - 3-8 words max
// - Casual, conversational — like a breath before speaking
// - Varied to avoid repetition (selected round-robin, not random)
// - Context-aware: first stop, middle, late, final

/**
 * Guide presence intros by context and language.
 * Selected at playback time, not baked into stored content.
 */
export const GUIDE_PRESENCE_INTROS: Record<Language, {
  first: string[];
  middle: string[];
  late: string[];
  final: string[];
}> = {
  en: {
    first: [
      "Okay. Here we go.",
      "Ready? Let's start.",
      "Alright... first one.",
    ],
    middle: [
      "Okay, let's take this one slowly.",
      "This part is special.",
      "Here's a good one.",
      "Alright...",
      "Now...",
      "Let me show you this.",
      "This one's worth your time.",
      "Oh, I like this one.",
    ],
    late: [
      "Almost there...",
      "One more I love.",
      "Here's something beautiful.",
      "Okay. Stay with me.",
      "This one's a quiet gem.",
    ],
    final: [
      "Last one... and it's special.",
      "One more. I saved this for you.",
      "Here's how we end.",
    ],
  },
  es: {
    first: [
      "Bien. Aquí vamos.",
      "¿Listo? Empecemos.",
      "Muy bien... la primera.",
    ],
    middle: [
      "Tomemos esta con calma.",
      "Esta parte es especial.",
      "Esta es buena.",
      "Bien...",
      "Ahora...",
      "Déjame mostrarte esto.",
      "Esta vale la pena.",
      "Oh, me gusta esta.",
    ],
    late: [
      "Ya casi...",
      "Una más que me encanta.",
      "Algo hermoso aquí.",
      "Quédate conmigo.",
      "Esta es una joya silenciosa.",
    ],
    final: [
      "La última... y es especial.",
      "Una más. La guardé para ti.",
      "Así terminamos.",
    ],
  },
  he: {
    first: [
      "בסדר. יאללה.",
      "מוכנים? נתחיל.",
      "טוב... הראשונה.",
    ],
    middle: [
      "בואו ניקח את זה לאט.",
      "החלק הזה מיוחד.",
      "הנה אחת טובה.",
      "טוב...",
      "עכשיו...",
      "תן לי להראות לך.",
      "זו שווה את הזמן.",
      "אוי, אני אוהב את זו.",
    ],
    late: [
      "כמעט שם...",
      "עוד אחת שאני אוהב.",
      "הנה משהו יפה.",
      "תישאר איתי.",
      "זו פנינה שקטה.",
    ],
    final: [
      "אחרונה... והיא מיוחדת.",
      "עוד אחת. שמרתי אותה בשבילך.",
      "ככה אנחנו מסיימים.",
    ],
  },
};

/**
 * Pick a guide presence intro based on stop position in the tour.
 * Uses round-robin (counter-based) to avoid repeating the same phrase.
 */
let _presenceCounter = 0;

export function pickPresenceIntro(
  stopIndex: number,
  totalStops: number,
  language: Language = "en",
): string {
  const intros = GUIDE_PRESENCE_INTROS[language] || GUIDE_PRESENCE_INTROS.en;

  let pool: string[];
  if (stopIndex === 0) {
    pool = intros.first;
  } else if (stopIndex >= totalStops - 1) {
    pool = intros.final;
  } else if (stopIndex >= totalStops * 0.75) {
    pool = intros.late;
  } else {
    pool = intros.middle;
  }

  const intro = pool[_presenceCounter % pool.length];
  _presenceCounter++;
  return intro;
}

/**
 * Conversational openers for different contexts (multilingual)
 * FIRST-PERSON GUIDE VOICE: Speaking as if physically present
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
      "Welcome... I'm glad you're here. Let me show you",
      "Hey, come with me. I want you to see",
      "So glad you made it. Our first stop is",
      "Welcome. I've been waiting for this. Let's start with",
    ],
    highlights: [
      "Stand here with me... This is",
      "Come look at this —",
      "Right here. See this?",
      "Let me show you this. It's",
      "Here's what I wanted to show you —",
    ],
    deep: [
      "Let's slow down here...",
      "Okay. This is the good stuff.",
      "This one's special to me.",
      "Take a breath here. This one deserves it.",
    ],
    chill: [
      "Oh, I love this one —",
      "Look at this with me —",
      "This is a favorite of mine.",
      "There's something lovely here.",
    ],
    transition: [
      "Ready? Come this way —",
      "Walk with me. I want to show you something.",
      "Our next one is just over here —",
      "Come. There's something you'll like.",
    ],
  },
  es: {
    firstStop: [
      "¡Bienvenido! Me alegra que estés aquí. Déjame empezar mostrándote",
      "Muy bien, hagamos esto. Ven conmigo — quiero mostrarte",
      "¡Qué gusto tenerte! Párate aquí conmigo. Nuestra primera parada es",
      "Bienvenido. Estaba esperando esto. Empecemos con",
    ],
    highlights: [
      "Párate aquí conmigo. Esto es",
      "Ven a mirar esto conmigo —",
      "Justo aquí. Quiero que veas",
      "Déjame mostrarte algo. Esto es",
      "Esto es lo que quería mostrarte —",
    ],
    deep: [
      "Vamos más despacio aquí. Quiero pasar tiempo con",
      "Bien, esto es lo bueno. Quédate conmigo.",
      "Esta es especial para mí. Déjame contarte por qué.",
      "Respira conmigo aquí. Esto merece nuestra atención.",
    ],
    chill: [
      "Ay, me encanta esta. Ven a mirar —",
      "Mira esto conmigo —",
      "Esta es una de mis favoritas.",
      "Esto es increíble. Déjame mostrarte.",
    ],
    transition: [
      "¿Listo? Déjame llevarte a",
      "Ven conmigo por aquí. Quiero mostrarte",
      "Nuestra próxima parada está justo aquí —",
      "Camina conmigo. Hay algo que quiero que veas.",
    ],
  },
  he: {
    firstStop: [
      "ברוכים הבאים! אני שמח שאתם כאן. תנו לי להתחיל להראות לכם",
      "בסדר, בואו נעשה את זה. בואו איתי — אני רוצה להראות לכם",
      "נהדר שהצטרפתם! עמדו כאן איתי. התחנה הראשונה שלנו היא",
      "ברוכים הבאים. חיכיתי לזה. בואו נתחיל עם",
    ],
    highlights: [
      "עמדו איתי כאן. זה",
      "בואו להסתכל על זה איתי —",
      "ממש כאן. אני רוצה שתראו",
      "תנו לי להראות לכם משהו. זה",
      "הנה מה שחיכיתי להראות לכם —",
    ],
    deep: [
      "בואו נאט כאן. אני רוצה לבלות זמן עם",
      "אוקיי, זה הדבר הטוב. הישארו איתי.",
      "זו מיוחדת לי. תנו לי לספר לכם למה.",
      "קחו נשימה איתי כאן. זה ראוי לתשומת הלב שלנו.",
    ],
    chill: [
      "אוי, אני אוהב את זו. בואו תסתכלו —",
      "תסתכלו על זה איתי —",
      "זו אחת האהובות עליי.",
      "זה מדהים. תנו לי להראות לכם.",
    ],
    transition: [
      "מוכנים? תנו לי לקחת אתכם ל",
      "בואו איתי לכאן. אני רוצה להראות לכם",
      "התחנה הבאה שלנו ממש כאן —",
      "לכו איתי. יש משהו שאני רוצה שתראו.",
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
/**
 * FIRST-PERSON GUIDE VOICE: Directing attention together
 */
const LOOK_AT_PHRASES: Record<Language, string[]> = {
  en: [
    "Look to the left with me...",
    "Look straight ahead...",
    "See it there, to the right?",
    "Look up...",
    "Right here...",
    "See that, right in front of us?",
    "Look here...",
  ],
  es: [
    "Gira conmigo ligeramente a la izquierda...",
    "Mira directamente al frente conmigo...",
    "Ahora dirige tu mirada a la derecha — ¿lo ves?",
    "Mira ahí arriba conmigo...",
    "Justo aquí — déjame mostrarte...",
    "¿Ves esa pieza justo frente a nosotros?",
  ],
  he: [
    "פנו איתי קצת לשמאל...",
    "הסתכלו ישר קדימה איתי...",
    "עכשיו הפנו את המבט ימינה — רואים?",
    "הסתכלו למעלה שם איתי...",
    "ממש כאן — תנו לי להראות לכם...",
    "רואים את היצירה ממש מולנו?",
  ],
};

/**
 * Spatial transition phrases (moving together)
 * FIRST-PERSON GUIDE VOICE: Walking alongside the visitor
 */
const TRANSITION_PHRASES: Record<Language, string[]> = {
  en: [
    "Ready? Let's walk...",
    "Come this way — there's something you'll like.",
    "Follow me... you'll love this next one.",
    "Let's keep going...",
    "Walk with me. This next one's a favorite.",
    "This way... somewhere special.",
  ],
  es: [
    "¿Listo? Caminemos juntos a la siguiente pieza...",
    "Ven conmigo por aquí — hay algo que quiero mostrarte...",
    "Sígueme por aquí... creo que te va a gustar esto...",
    "Sigamos — estoy emocionado de mostrarte lo que sigue...",
    "Camina conmigo... nuestra próxima parada es una de mis favoritas...",
  ],
  he: [
    "מוכנים? בואו נלך יחד ליצירה הבאה...",
    "בואו איתי לכאן — יש משהו שאני רוצה להראות לכם...",
    "עקבו אחריי — אני חושב שתאהבו את זה...",
    "בואו נמשיך — אני נרגש להראות לכם מה הלאה...",
    "לכו איתי... התחנה הבאה שלנו היא אחת האהובות עליי...",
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

// ========== FALLBACK OBJECT-ANCHORED CONTENT GENERATORS ==========
// =========================================================================
// ⚠️  WARNING: ROOT CAUSE OF SHALLOW TOURS
// =========================================================================
// These fallback generators produce GENERIC content when real exhibit data
// is missing. They are a PRIMARY SOURCE of shallow, meaningless tours.
//
// PROBLEMS WITH FALLBACK CONTENT:
// 1. Templates are generic platitudes that apply to ANY artwork
// 2. No specific details about the actual piece
// 3. No real human stories, just manufactured sentimentality
// 4. Violates the core promise of expert-level guidance
//
// EXAMPLES OF BAD OUTPUT (from these functions):
// - "This piece exists because someone had something important to communicate"
// - "The survival of this work speaks to its value across generations"
// - "This piece found its way here as part of the museum's mission"
//
// CORRECT APPROACH:
// 1. Museum data providers MUST supply rich, specific content
// 2. API should FAIL with INSUFFICIENT_MUSEUM_DATA if content is missing
// 3. Never generate content that sounds like a museum label wrote itself
//
// These functions remain for backward compatibility but should be phased out.
// New code should require proper data or fail explicitly.
// =========================================================================

/**
 * Generate a fallback visual description from the general description
 */
function generateFallbackVisualDescription(description: string, language: Language): string {
  // Extract visual elements from description
  const sentences = description.match(/[^.!?]+[.!?]+/g) || [description];
  const visualSentence = sentences[0]; // First sentence often describes appearance
  
  const prefixes: Record<Language, string> = {
    en: "Looking at this piece, you'll notice",
    es: "Al observar esta pieza, notarás",
    he: "כשמסתכלים על היצירה הזו, תבחינו",
  };
  
  return `${prefixes[language]} ${visualSentence.toLowerCase().trim()}`;
}

/**
 * Generate a fallback "why it exists" from title and description
 */
function generateFallbackWhyItExists(title: string, description: string, language: Language): string {
  const templates: Record<Language, string[]> = {
    en: [
      `${title} was created to capture a moment, an idea, or a feeling that the artist felt compelled to express.`,
      `This piece exists because someone had something important to communicate through their craft.`,
      `The creation of this work served a purpose - whether artistic expression, commemoration, or practical function.`,
    ],
    es: [
      `${title} fue creado para capturar un momento, una idea o un sentimiento que el artista sintió la necesidad de expresar.`,
      `Esta pieza existe porque alguien tenía algo importante que comunicar a través de su arte.`,
      `La creación de esta obra tuvo un propósito - ya sea expresión artística, conmemoración o función práctica.`,
    ],
    he: [
      `${title} נוצר כדי לתפוס רגע, רעיון או תחושה שהאמן הרגיש צורך לבטא.`,
      `היצירה הזו קיימת כי מישהו היה לו משהו חשוב לתקשר דרך האומנות שלו.`,
      `יצירת העבודה הזו שירתה מטרה - בין אם ביטוי אמנותי, הנצחה או פונקציה מעשית.`,
    ],
  };
  
  const options = templates[language];
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Generate a fallback "why it survived" narrative
 */
function generateFallbackWhyItSurvived(title: string, language: Language): string {
  const templates: Record<Language, string[]> = {
    en: [
      `That ${title} survives today is itself remarkable. Through centuries of change, war, and neglect, this piece endured.`,
      `The survival of this work speaks to its value across generations. Someone, at every crucial moment, chose to preserve it.`,
      `This piece has journeyed through time to reach you today. Its survival was never guaranteed.`,
    ],
    es: [
      `Que ${title} sobreviva hoy es en sí mismo notable. A través de siglos de cambio, guerra y abandono, esta pieza perduró.`,
      `La supervivencia de esta obra habla de su valor a través de las generaciones. Alguien, en cada momento crucial, eligió preservarla.`,
      `Esta pieza ha viajado a través del tiempo para llegar a ti hoy. Su supervivencia nunca estuvo garantizada.`,
    ],
    he: [
      `ש${title} שורד עד היום הוא עצמו יוצא דופן. במשך מאות שנים של שינוי, מלחמה והזנחה, היצירה הזו שרדה.`,
      `ההישרדות של עבודה זו מעידה על ערכה לאורך הדורות. מישהו, בכל רגע קריטי, בחר לשמר אותה.`,
      `היצירה הזו עברה מסע בזמן כדי להגיע אליך היום. הישרדותה מעולם לא הייתה מובטחת.`,
    ],
  };
  
  const options = templates[language];
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Generate a fallback "why it is here" (in this museum)
 */
function generateFallbackWhyItIsHere(title: string, museumName: string, language: Language): string {
  const templates: Record<Language, string[]> = {
    en: [
      `${title} found its way to ${museumName} as part of the museum's mission to preserve and share cultural heritage.`,
      `This piece is here because curators believed it had something important to offer visitors like you.`,
      `The journey that brought this work to ${museumName} is part of its story - a story of collection, preservation, and sharing.`,
    ],
    es: [
      `${title} llegó a ${museumName} como parte de la misión del museo de preservar y compartir el patrimonio cultural.`,
      `Esta pieza está aquí porque los curadores creyeron que tenía algo importante que ofrecer a visitantes como tú.`,
      `El viaje que trajo esta obra a ${museumName} es parte de su historia - una historia de colección, preservación y compartir.`,
    ],
    he: [
      `${title} מצא את דרכו ל${museumName} כחלק ממשימת המוזיאון לשמר ולחלוק מורשת תרבותית.`,
      `היצירה הזו כאן כי אוצרים האמינו שיש לה משהו חשוב להציע למבקרים כמוך.`,
      `המסע שהביא את העבודה הזו ל${museumName} הוא חלק מהסיפור שלה - סיפור של איסוף, שימור ושיתוף.`,
    ],
  };
  
  const options = templates[language];
  return options[Math.floor(Math.random() * options.length)];
}

// ============================================================================
// NARRATION CHUNKING SYSTEM
// ============================================================================
// 
// CRITICAL: This takes FULL narration and splits it for TTS.
// NEVER generate chunks independently - always derive from full prose.
// ============================================================================

/**
 * Average speaking rate in words per second (conversational pace)
 */
const WORDS_PER_SECOND = 2.5;

/**
 * Maximum words per audio chunk (TTS buffer limit)
 * Keep chunks natural - break at sentence/paragraph boundaries
 */
const MAX_CHUNK_WORDS = 60;

/**
 * Split full narration into audio chunks for TTS.
 * 
 * CRITICAL: This function DERIVES chunks from full narration.
 * It does NOT generate new content - it only splits existing prose.
 * 
 * The goal is to find NATURAL break points that preserve:
 * - Sentence integrity (never break mid-sentence)
 * - Thought groups (keep related ideas together)
 * - Prosodic flow (break at natural pauses)
 */
export function splitNarrationIntoChunks(fullNarration: string): NarrationWithChunks {
  // Clean the narration
  const cleaned = fullNarration.replace(/\s+/g, " ").trim();
  const words = cleaned.split(" ");
  const wordCount = words.length;
  const estimatedDurationSec = wordCount / WORDS_PER_SECOND;
  
  // Split into sentences (preserve punctuation)
  const sentencePattern = /([^.!?]+[.!?]+)\s*/g;
  const sentences: string[] = [];
  let match;
  while ((match = sentencePattern.exec(cleaned)) !== null) {
    sentences.push(match[1].trim());
  }
  
  // If no sentences found, treat entire text as one sentence
  if (sentences.length === 0) {
    sentences.push(cleaned);
  }
  
  // Group sentences into natural chunks
  const chunks: AudioChunk[] = [];
  let currentChunk: string[] = [];
  let currentWordCount = 0;
  let chunkIndex = 0;
  
  for (let i = 0; i < sentences.length; i++) {
    const sentence = sentences[i];
    const sentenceWords = sentence.split(" ").length;
    
    // Check if adding this sentence would exceed chunk limit
    if (currentWordCount + sentenceWords > MAX_CHUNK_WORDS && currentChunk.length > 0) {
      // Create chunk from accumulated sentences
      const chunkText = currentChunk.join(" ");
      const chunkPurpose = determineChunkPurpose(chunkIndex, chunks.length, sentences.length);
      const breakType = detectBreakType(chunkText, sentences[i] || "");
      
      chunks.push({
        text: chunkText,
        purpose: chunkPurpose,
        estimatedDurationSec: currentWordCount / WORDS_PER_SECOND,
        skippable: chunkPurpose === "deeper",
        breakType,
      });
      
      currentChunk = [sentence];
      currentWordCount = sentenceWords;
      chunkIndex++;
    } else {
      currentChunk.push(sentence);
      currentWordCount += sentenceWords;
    }
  }
  
  // Don't forget the last chunk
  if (currentChunk.length > 0) {
    const chunkText = currentChunk.join(" ");
    const chunkPurpose = determineChunkPurpose(chunkIndex, chunks.length, sentences.length);
    
    chunks.push({
      text: chunkText,
      purpose: chunkPurpose,
      estimatedDurationSec: currentWordCount / WORDS_PER_SECOND,
      skippable: chunkPurpose === "deeper",
      breakType: "paragraph", // Final chunk gets paragraph break
    });
  }
  
  return {
    fullNarration: cleaned,
    audioChunks: chunks,
    wordCount,
    estimatedDurationSec,
  };
}

/**
 * Determine the purpose of a chunk based on its position
 */
function determineChunkPurpose(
  chunkIndex: number,
  totalChunksSoFar: number,
  totalSentences: number
): AudioChunk["purpose"] {
  const position = chunkIndex / Math.max(totalSentences / MAX_CHUNK_WORDS, 1);
  
  if (chunkIndex === 0) return "arrival";
  if (position < 0.2) return "attention";
  if (position < 0.7) return "content";
  if (position < 0.9) return "emotional";
  return "transition";
}

/**
 * Detect the type of break between chunks for TTS pause handling
 */
function detectBreakType(
  currentChunk: string,
  nextSentence: string
): AudioChunk["breakType"] {
  // Dramatic pause indicators
  const dramaticIndicators = [
    "...", "—", "but", "however", "yet", "still",
    "and then", "suddenly", "until", "finally",
  ];
  const lowerCurrent = currentChunk.toLowerCase();
  const lowerNext = nextSentence.toLowerCase();
  
  if (dramaticIndicators.some(i => lowerCurrent.endsWith(i) || lowerNext.startsWith(i))) {
    return "dramatic";
  }
  
  // Thought group break (topic shift)
  if (currentChunk.endsWith("?") || lowerNext.startsWith("now") || lowerNext.startsWith("so")) {
    return "thought";
  }
  
  // Paragraph break (longer pause)
  if (currentChunk.length > 200 || currentChunk.split(".").length > 2) {
    return "paragraph";
  }
  
  return "sentence";
}

/**
 * Reassemble chunks back into full narration (for verification)
 */
export function reassembleFromChunks(chunks: AudioChunk[]): string {
  return chunks.map(c => c.text).join(" ");
}

/**
 * Generate spoken content from stop data (embodied, spatial guide)
 * Creates a human companion feel with spatial language
 * 
 * IMPORTANT: This now generates FULL narration first, then derives chunks.
 * The legacy arrivalSpoken/lookAtSpoken/etc fields are deprecated.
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
  // 
  // OBJECT-ANCHORED CONTENT POLICY:
  // Every stop SHOULD center on a specific object. When proper object-anchored
  // content is provided, the tour quality is significantly higher. When missing,
  // we generate fallback content from the description, but this should be
  // improved by data providers.
  
  // Generate fallback object-anchored content when not provided
  const objectName = data.objectName || cleanTitle;
  const visualDescription = data.visualDescription || 
    generateFallbackVisualDescription(cleanDesc, language);
  const whyItExists = data.whyItExists || 
    generateFallbackWhyItExists(cleanTitle, cleanDesc, language);
  const whyItSurvived = data.whyItSurvived || 
    generateFallbackWhyItSurvived(cleanTitle, language);
  const whyItIsHere = data.whyItIsHere || 
    generateFallbackWhyItIsHere(cleanTitle, museumName || "this museum", language);
  
  // Build previousStop info for narrative transition
  const previousStopInfo = data.previousStop ? {
    objectName: data.previousStop.objectName || data.previousStop.title,
    title: data.previousStop.title,
    description: data.previousStop.description,
    narrativeThread: data.previousStop.narrativeThread,
  } : undefined;
  
  // Build nextStop info for narrative foreshadowing
  const nextStopInfo = data.nextStop ? {
    objectName: data.nextStop.objectName || data.nextStop.title,
    title: data.nextStop.title,
    description: data.nextStop.description,
    narrativeThread: data.nextStop.narrativeThread,
  } : undefined;
  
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
    // Object-anchored content
    objectName,
    visualDescription,
    whyItExists,
    whyItSurvived,
    whyItIsHere,
    // Narrative transitions
    previousStop: previousStopInfo,
    nextStop: nextStopInfo,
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

  // ========== GENERATE FULL NARRATION FIRST ==========
  // CRITICAL: This is the new strategy - generate complete prose, THEN chunk.
  // The spokenNarration from richContent is the SOURCE OF TRUTH.
  // Legacy fields (arrivalSpoken, lookAtSpoken, etc.) are derived for backward compatibility.
  
  // Build the complete narration as natural prose
  // This weaves together all narrative elements into one flowing piece
  const completeNarration = buildCompleteNarration(
    richContent.spokenNarration,
    finalArrival,
    finalLookAt,
    finalContext,
    finalTransition,
    richContent.emotionalTone.expressionPhrase,
    language
  );
  
  // Split the complete narration into audio chunks
  // This is ONLY for TTS technical requirements - the prose is the source of truth
  const fullNarration = splitNarrationIntoChunks(
    addBreathingCues(cleanForSpeech(completeNarration))
  );
  
  // Legacy fields - now derived, kept for backward compatibility
  return {
    // PRIMARY: Full narration with audio chunks
    fullNarration,
    
    // LEGACY: These are deprecated but kept for backward compatibility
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
    
    // REQUIRED NARRATIVE FIELDS from TourStopNarrative
    // These are the core content that makes visitors CARE
    whyThisStopMatters: addBreathingCues(cleanForSpeech(richContent.whyThisStopMatters)),
    whatToNotice: addBreathingCues(cleanForSpeech(richContent.whatToNotice)),
    humanStory: addBreathingCues(cleanForSpeech(richContent.humanStory)),
    emotionalHook: addBreathingCues(cleanForSpeech(richContent.emotionalHook)),
    spokenNarration: fullNarration.fullNarration, // Use the complete narration
    
    // Emotional tone - the guide MUST express genuine emotion
    // A flat emotional tone = failed tour
    emotionalTone: richContent.emotionalTone,
  };
}

/**
 * Build complete narration as natural prose.
 * 
 * CRITICAL: This combines all narrative elements into ONE flowing piece.
 * The result should read like natural speech, not a list of segments.
 * Sentence-by-sentence TTS causes robotic cadence - this avoids that.
 */
function buildCompleteNarration(
  spokenNarration: string,
  arrival: string,
  lookAt: string,
  context: string,
  transition: string,
  emotionalPhrase: string,
  language: Language
): string {
  // The spokenNarration from tour-content-generator is already complete prose
  // that weaves together whyThisStopMatters, whatToNotice, humanStory, and emotionalHook.
  // 
  // We enhance it with:
  // 1. An emotional expression at the start (sets the tone)
  // 2. The arrival context (spatial grounding)
  // 3. The core narration (the story)
  // 4. The transition hint (what comes next)
  
  const parts: string[] = [];
  
  // Start with emotional expression to set tone (if not already in narration)
  if (emotionalPhrase && !spokenNarration.toLowerCase().includes(emotionalPhrase.toLowerCase().slice(0, 15))) {
    parts.push(emotionalPhrase);
  }
  
  // Add arrival only if it contains unique spatial information not in narration
  const arrivalLower = arrival.toLowerCase();
  const narrationLower = spokenNarration.toLowerCase();
  const hasUniqueArrival = arrivalLower.includes("here") || 
    arrivalLower.includes("stand") || 
    arrivalLower.includes("look") ||
    arrivalLower.includes("turn");
  
  if (hasUniqueArrival && !narrationLower.includes(arrivalLower.slice(0, 20))) {
    // Extract just the spatial part, not redundant content
    const spatialOnly = extractSpatialGuidance(arrival, language);
    if (spatialOnly) {
      parts.push(spatialOnly);
    }
  }
  
  // The core narration is the source of truth
  parts.push(spokenNarration);
  
  // Add transition if moving to next stop (not for last stop)
  if (transition && transition.length > 10 && !transition.toLowerCase().includes("end")) {
    // Extract just the directional hint
    const transitionHint = extractTransitionHint(transition, language);
    if (transitionHint) {
      parts.push(transitionHint);
    }
  }
  
  // Join with natural connectors, not mechanical breaks
  return parts.filter(p => p.trim()).join(" ");
}

/**
 * Extract only the spatial guidance from arrival text
 */
function extractSpatialGuidance(arrival: string, language: Language): string {
  // Look for spatial phrases
  const spatialPatterns: Record<Language, RegExp[]> = {
    en: [
      /(?:stand|step|come|move)\s+(?:here|closer|back|to)/i,
      /(?:look|turn|face)\s+(?:at|to|toward)/i,
      /(?:in front of|beside|near|next to)/i,
    ],
    es: [
      /(?:párate|acércate|ven)\s+(?:aquí|más cerca)/i,
      /(?:mira|gira|voltea)\s+(?:a|hacia)/i,
      /(?:frente a|al lado de|cerca de)/i,
    ],
    he: [
      /(?:עמוד|התקרב|בוא)\s+(?:כאן|יותר קרוב)/i,
      /(?:הסתכל|פנה)\s+(?:אל|לכיוון)/i,
      /(?:מול|ליד|קרוב ל)/i,
    ],
  };
  
  const patterns = spatialPatterns[language] || spatialPatterns.en;
  
  for (const pattern of patterns) {
    const match = arrival.match(pattern);
    if (match) {
      // Find the sentence containing the spatial phrase
      const sentences = arrival.match(/[^.!?]+[.!?]+/g) || [arrival];
      for (const sentence of sentences) {
        if (pattern.test(sentence)) {
          return sentence.trim();
        }
      }
    }
  }
  
  return "";
}

/**
 * Extract transition hint without full walking direction
 */
function extractTransitionHint(transition: string, language: Language): string {
  // Look for the essence - what comes next
  const hintPatterns: Record<Language, RegExp[]> = {
    en: [
      /(?:next|now|then)\s+(?:we'll|let's|I'll show)/i,
      /(?:follow me|this way|come along)/i,
    ],
    es: [
      /(?:ahora|después|luego)\s+(?:vamos|veremos)/i,
      /(?:sígueme|por aquí|vamos)/i,
    ],
    he: [
      /(?:עכשיו|אחר כך|הבא)\s+(?:נלך|נראה)/i,
      /(?:עקוב אחרי|בואו|לכאן)/i,
    ],
  };
  
  const patterns = hintPatterns[language] || hintPatterns.en;
  
  for (const pattern of patterns) {
    const match = transition.match(pattern);
    if (match) {
      // Find the sentence containing the hint
      const sentences = transition.match(/[^.!?]+[.!?]+/g) || [transition];
      for (const sentence of sentences) {
        if (pattern.test(sentence)) {
          return sentence.trim();
        }
      }
    }
  }
  
  // If no pattern matched, return first sentence as simple hint
  const firstSentence = transition.match(/[^.!?]+[.!?]+/);
  return firstSentence ? firstSentence[0].trim() : "";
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

// ========== OBJECT ANCHORING UTILITIES ==========
// Re-export validation utilities for tour builders

export { 
  validateObjectAnchoring, 
  filterValidObjectAnchoredStops, 
  OBJECT_ANCHORING_REQUIREMENTS,
  // Narrative transition utilities
  validateNarrativeConnection,
  detectNarrativeConnectionType,
  filterValidNarrativeStops,
  buildNarrativeConnections,
  NARRATIVE_TRANSITION_REQUIREMENTS,
  type NarrativeConnectionType,
  // Human story utilities
  validateTourHasHumanStory,
  HUMAN_STORY_REQUIREMENTS,
  type HumanStoryType,
  type HumanStory,
  // Tour quality check
  runTourQualityCheck,
  formatQualityReport,
  validateAndRegenerateTour,
  wouldTourPass,
  TOUR_QUALITY_STANDARDS,
  type TourQualityResult,
  type TourRejectionReason,
  // SSML utilities
  convertToSSML,
  convertContentToSSML,
  stripSSML,
  validateSSML,
  createSSMLNarration,
  wrapInSSML,
  ssmlBreak,
  ssmlEmphasis,
  ssmlProsody,
  SSML_PAUSE,
  type SSMLEmphasisLevel,
  type SSMLProsody,
};

/**
 * Validate that a StopData has valid object anchoring.
 * Use this before calling generateSpokenContent to ensure the stop is valid.
 * 
 * @param stop - The stop data to validate
 * @returns true if the stop has valid object anchoring, false otherwise
 */
export function validateStopData(stop: Partial<StopData>): boolean {
  return validateObjectAnchoring({
    objectName: stop.objectName,
    visualDescription: stop.visualDescription,
    whyItExists: stop.whyItExists,
    whyItSurvived: stop.whyItSurvived,
    whyItIsHere: stop.whyItIsHere,
  });
}

/**
 * Filter a list of StopData to only include those with valid object anchoring.
 * Stops that cannot anchor to a real object are removed.
 * 
 * @param stops - Array of potential tour stops
 * @returns Object with valid stops and list of removed stops with reasons
 */
export function filterValidStops(stops: StopData[]): {
  validStops: StopData[];
  removedStops: Array<{ stop: StopData; reason: string }>;
} {
  // Type assertion needed due to StopData being a superset of ContentGenerationInput
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result = filterValidObjectAnchoredStops(stops as any);
  return {
    validStops: result.validStops as StopData[],
    removedStops: result.removedStops as Array<{ stop: StopData; reason: string }>,
  };
}

/**
 * Spoken Script Generator
 * Transforms structured stop data into natural, human-like spoken scripts
 * Includes anti-hallucination guardrails for low-confidence content
 * Supports multiple languages
 */

import type { VoicePacing } from "./voice-config";
import type { ProvenanceInfo, DataProvenance } from "@/types/tour";
import type { Language } from "./i18n/languages";

/**
 * Safely resolve a language key with fallback to English.
 * Many template objects only have en/es/he — for other languages we fall back to English.
 */
function langFb<T>(map: Record<string, T>, lang: Language): T {
  return map[lang] ?? map["en"];
}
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
  adjustPOVForCouple,
} from "./social-context";
import {
  selectDatePrompt,
  selectWhisperedAside,
  trimFactsForDateMode,
} from "./date-mode";
import {
  adjustPOVForGroup,
  softenForGroup,
  selectGroupPoll,
  selectPhotoStop,
} from "./group-mode";
import {
  translateVisualToSensory,
  enrichColorsWithAssociations,
  selectPacingPause,
} from "./visually-impaired-mode";
import {
  stripFluff as stripAnalyticalFluff,
} from "./analytical-mode";
import {
  stripColonialTerms,
} from "./decolonial-mode";
import {
  compressForSpeed,
  SPEED_WORD_LIMITS,
} from "./speed-mode";
import {
  simplifyVocabulary,
  simplifyVocabularyDeep,
  splitLongSentences,
  splitLongSentencesDeep,
} from "./relaxed-mode";
import {
  upgradeShallowInsights as upgradeShallowInsightsInScript,
} from "./intellectual-depth-mode";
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
  stripImpliedAuthority,
} from "./credibility";
import {
  SPECIAL_EXHIBIT_CAVEATS,
  OBSERVATION_FIRST_INTROS,
  getProvenancePolicy,
  AVAILABILITY_COPY,
} from "./institutional-config";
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
  
  /**
   * If true, this stop is the museum entrance / starting hall.
   * The guide MUST orient the visitor: where they are, what kind of
   * museum this is, and what story today's tour will tell.
   */
  isEntranceStop?: boolean;

  /**
   * Contextual data for entrance orientation.
   * Required when isEntranceStop is true.
   */
  entranceContext?: {
    /** Physical entrance name, e.g. "The Glass Pyramid" */
    entranceName: string;
    /** Short description of the entrance space */
    entranceDescription: string;
    /** What kind of museum this is (character / identity) */
    museumCharacter: string;
    /** The story / theme this particular tour will follow */
    tourStoryPreview: string;
    /** How many stops the tour has */
    totalStops: number;
    /** Estimated tour duration in minutes */
    estimatedMinutes: number;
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

  // ========== WARM-UP STOP GUIDANCE ==========
  // Warm-up stops (typically stops 2–3) are small, curious, inviting pieces
  // that introduce the time period, the people, and the mindset of the museum.
  // They must NOT be treated as "important" — they are gentle, intimate moments.

  /** If true, this is a warm-up stop — keep it light, curious, inviting */
  isWarmUp?: boolean;

  /** Tone guidance for warm-up stops — how the guide should present this piece */
  warmUpToneGuidance?: string;

  // ========== BACK-REFERENCE (continuous conversation) ==========
  // Every stop after the first MUST reference the previous stop.
  // The guide says HOW this stop builds on or contrasts with the last.
  // No isolated explanations — the tour is one conversation.

  /** Spoken back-reference to the previous stop (generated by narrative builder) */
  backReference?: string;

  /** The relationship type: builds_on, contrasts_with, deepens, shifts */
  backReferenceType?: "builds_on" | "contrasts_with" | "deepens" | "shifts";

  // ========== BRIEF STOP (engagement-based path personalization) ==========
  // When a visitor's engagement style is "casual" or "quick", not every stop
  // gets full narration. Brief stops get 1-2 sentences — just enough to
  // acknowledge the piece and keep the tour's narrative thread alive.

  /**
   * If true, this is a BRIEF stop — keep narration to 1-2 sentences.
   * The guide acknowledges the piece but doesn't linger. This is
   * determined by the visitor's engagement style and path profile.
   */
  isBriefStop?: boolean;

  // ========== MASTERPIECE APPROACH (climax + resonance) ==========
  // Famous works should feel like CLIMAXES, not checklist items.
  // When this stop IS a masterpiece, the guide slows down and
  // creates an emotional moment before any factual narration.

  // ========== JOURNEY CLOSING (last stop only) ==========
  // The tour must feel FINISHED, not cut off. When this is the last stop,
  // the guide reflects on the whole journey, names what changed, gives
  // the visitor something to carry, and suggests where to go next.

  /**
   * The full journey-aware closing narration. Only provided on the last stop.
   * Replaces the generic "thanks for visiting" with a journey-aware reflection.
   */
  journeyClosingText?: string;

  // ========== MASTERPIECE APPROACH (climax + resonance) ==========
  // Famous works should feel like CLIMAXES, not checklist items.
  // When this stop IS a masterpiece, the guide slows down and
  // creates an emotional moment before any factual narration.

  /**
   * If true, this stop is a MASTERPIECE CLIMAX — the guide must
   * slow down, create silence, and let the piece land emotionally
   * BEFORE any explanation.
   */
  isMasterpieceClimax?: boolean;

  /**
   * Special climax arrival text — replaces the normal arrival
   * with a slower, more emotional, moment-creating spoken text.
   */
  masterpieceClimaxArrival?: string;

  /**
   * A pause/silence cue (e.g., "... Take a breath.") to insert
   * right before the reveal.
   */
  masterpieceClimaxPause?: string;

  /**
   * Present-day resonance — WHY this masterpiece matters NOW,
   * not just historically. Appended after the main narration.
   */
  masterpieceResonance?: string;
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
      "Alright, here's the first one.",
    ],
    middle: [
      "Now.",
      "Alright.",
      "Next one.",
      "Okay, this one.",
      "Ready for this?",
      "Here we go.",
      "This is a good one.",
      "Okay.",
    ],
    late: [
      "Almost there, just a few more.",
      "Just a couple more.",
      "Okay. Stay with me.",
      "Here we go.",
    ],
    final: [
      "Last one.",
      "One more, then we're done.",
      "Here's how we end.",
    ],
  },
  es: {
    first: [
      "Bien. Aquí vamos.",
      "¿Listo? Empecemos.",
      "Muy bien, aquí va la primera.",
    ],
    middle: [
      "Tomemos esta con calma.",
      "Esta parte es especial.",
      "Esta es buena.",
      "Bien, vamos con esta.",
      "Ahora, mira esto.",
      "Déjame mostrarte esto.",
      "Esta vale la pena.",
      "Oh, me gusta esta.",
    ],
    late: [
      "Ya casi terminamos, quédate conmigo.",
      "Una más que me encanta.",
      "Algo hermoso aquí.",
      "Quédate conmigo.",
      "Esta es una joya silenciosa.",
    ],
    final: [
      "La última, y es especial.",
      "Una más. La guardé para ti.",
      "Así terminamos.",
    ],
  },
  he: {
    first: [
      "בסדר. יאללה.",
      "מוכנים? נתחיל.",
      "טוב, הנה הראשונה.",
    ],
    middle: [
      "בואו ניקח את זה לאט.",
      "החלק הזה מיוחד.",
      "הנה אחת טובה.",
      "טוב, בואו נראה את זו.",
      "עכשיו, תסתכל על זה.",
      "תן לי להראות לך.",
      "זו שווה את הזמן.",
      "אוי, אני אוהב את זו.",
    ],
    late: [
      "כמעט שם, עוד קצת.",
      "עוד אחת שאני אוהב.",
      "הנה משהו יפה.",
      "תישאר איתי.",
      "זו פנינה שקטה.",
    ],
    final: [
      "אחרונה, והיא מיוחדת.",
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
      "Alright. Let's start with",
      "Hey. Come with me — I want you to see",
      "Welcome. First one is right here —",
      "Okay. Let's do this. First up is",
    ],
    highlights: [
      "Stop. This is",
      "This next one —",
      "You need to see this. It's",
      "Pay attention to this one. It's",
      "This is the one I wanted to show you —",
    ],
    deep: [
      "Let's slow down here for a moment.",
      "Okay. This is the good stuff.",
      "This one's special to me.",
      "Take a breath here. This one deserves it.",
    ],
    chill: [
      "Oh, this one's a gem.",
      "This one's nice.",
      "This is a standout.",
      "There's something lovely about this one.",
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
    "Okay, stop. We're at the next one.",
    "Let's pause for a moment.",
    "Slow down. This is our next stop.",
    "We're here. Take a moment.",
    "Stop walking. This one's worth your time.",
  ],
  es: [
    "Bien, para. Estamos en la siguiente.",
    "Pausemos un momento.",
    "Ve más despacio. Esta es nuestra siguiente parada.",
    "Llegamos. Toma un momento.",
    "Deja de caminar. Esta vale tu tiempo.",
  ],
  he: [
    "טוב, עצור. אנחנו בתחנה הבאה.",
    "נעצור לרגע.",
    "תאט. זו התחנה הבאה שלנו.",
    "הגענו. קח רגע.",
    "תפסיק ללכת. הזו שווה את הזמן שלך.",
  ],
};

/**
 * Spatial look-at phrases (directing attention)
 */
/**
 * FIRST-PERSON GUIDE VOICE: Directing attention together
 */
/**
 * LOOK_AT_PHRASES — Non-directional attention cues.
 *
 * CRITICAL: These must NOT include left/right directions because the
 * system has no spatial data about where an exhibit hangs. Random
 * left/right would contradict itself on replay or backward navigation.
 * Only use phrases that work regardless of the visitor's orientation.
 */
const LOOK_AT_PHRASES: Record<Language, string[]> = {
  en: [
    "Right here —",
    "Straight ahead of you —",
    "Up above you —",
    "Right in front of you —",
    "Here on the wall —",
    "Take a look —",
    "See this —",
  ],
  es: [
    "Justo aquí —",
    "Justo frente a ti —",
    "Arriba, sobre ti —",
    "Justo delante de ti —",
    "Aquí en la pared —",
    "Mira esto —",
    "Observa —",
  ],
  he: [
    "ממש כאן —",
    "ישר מולכם —",
    "למעלה מעליכם —",
    "ממש מולכם —",
    "כאן על הקיר —",
    "תסתכלו —",
    "ראו את זה —",
  ],
};

/**
 * Spatial transition phrases (moving together)
 * FIRST-PERSON GUIDE VOICE: Walking alongside the visitor
 */
const TRANSITION_PHRASES: Record<Language, string[]> = {
  en: [
    "This way.",
    "Come this way.",
    "Let's keep going.",
    "Walk with me.",
    "Just over here.",
    "Ready? This way.",
  ],
  es: [
    "Por aquí.",
    "Ven conmigo.",
    "Sigamos.",
    "Camina conmigo.",
    "Justo por aquí.",
    "¿Listo? Por aquí.",
  ],
  he: [
    "לכאן.",
    "בואו איתי.",
    "נמשיך.",
    "לכו איתי.",
    "ממש כאן.",
    "מוכנים? לכאן.",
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
  stairsDown: string[];
  nearby: string[];
  backtrack: string[];
  skipAhead: string[];
}> = {
  en: {
    straight: [
      "Let's head straight through. You'll see it just ahead.",
      "Continue straight with me, we're almost there.",
      "Keep walking forward, I'm right here with you.",
    ],
    left: [
      "Turn left with me and follow this way.",
      "Let's take a left here, come along.",
      "Turn left, I'll guide you from here.",
    ],
    right: [
      "Turn right, it's just ahead.",
      "Let's go right here, follow me.",
      "Turn right with me, it's this way.",
    ],
    stairs: [
      "Let's head up the stairs together.",
      "Come with me up these stairs.",
      "Let's go up one level, I'm with you.",
    ],
    stairsDown: [
      "Let's head down the stairs together.",
      "Come with me, we're going down a level.",
      "Let's go down one floor, I'm with you.",
    ],
    nearby: [
      "A few steps forward, same wall.",
      "Stay in this room. It's close — just ahead of you.",
      "Don't go far. Turn slightly and you'll see the next one.",
      "It's right next to us — just a step over.",
      "We barely need to move. Look just to your side.",
      "Stay here with me. Just shift your gaze this way.",
      "Right around the corner from where we are.",
      "Just over here — I want to show you something.",
      "Take a couple of steps with me, it's close.",
    ],
    backtrack: [
      "Let's go back the way we came.",
      "We're retracing our steps here — follow me back.",
      "Let's head back. I want you to see this again.",
    ],
    skipAhead: [
      "We're jumping ahead a bit. Walk with me.",
      "Let's skip ahead — there's something I want you to see.",
      "We're going to move forward a few stops. Stay with me.",
    ],
  },
  es: {
    straight: [
      "Vamos directo, lo verás adelante.",
      "Continúa directo conmigo, ya casi llegamos.",
      "Sigue caminando hacia adelante, estoy aquí contigo.",
    ],
    left: [
      "Gira a la izquierda conmigo y sigue por aquí.",
      "Tomemos la izquierda aquí, ven conmigo.",
      "Gira a la izquierda, yo te guío.",
    ],
    right: [
      "Gira a la derecha, está justo adelante.",
      "Vamos a la derecha aquí, sígueme.",
      "Gira a la derecha conmigo, por aquí.",
    ],
    stairs: [
      "Subamos las escaleras juntos.",
      "Ven conmigo por estas escaleras.",
      "Subamos un nivel, estoy contigo.",
    ],
    stairsDown: [
      "Bajemos las escaleras juntos.",
      "Ven conmigo, bajamos un nivel.",
      "Bajemos un piso, estoy contigo.",
    ],
    nearby: [
      "Unos pasos hacia adelante, misma pared.",
      "Quédate en esta sala. Está cerca — justo delante de ti.",
      "No vayas lejos. Gira un poco y verás la siguiente.",
      "Está justo a nuestro lado — un paso más.",
      "Casi no nos movemos. Mira a tu lado.",
      "Quédate aquí conmigo. Solo mira hacia aquí.",
      "Justo a la vuelta de donde estamos.",
      "Ven por aquí — quiero mostrarte algo.",
      "Da un par de pasos conmigo, está cerca.",
    ],
    backtrack: [
      "Volvamos por donde vinimos.",
      "Estamos deshaciendo el camino — sígueme.",
      "Regresemos. Quiero que veas esto de nuevo.",
    ],
    skipAhead: [
      "Vamos a adelantarnos un poco. Camina conmigo.",
      "Saltemos adelante — hay algo que quiero mostrarte.",
      "Vamos a avanzar unas paradas. Quédate conmigo.",
    ],
  },
  he: {
    straight: [
      "בואו נלך ישר, תראה את זה ממש לפניך.",
      "המשך ישר איתי, כמעט שם.",
      "המשך ללכת קדימה, אני כאן איתך.",
    ],
    left: [
      "סובב שמאלה איתי ולך בכיוון הזה.",
      "נקח שמאלה כאן, בוא איתי.",
      "סובב שמאלה, אני אנחה אותך.",
    ],
    right: [
      "סובב ימינה, זה ממש לפניך.",
      "בואו נלך ימינה כאן, לך אחרי.",
      "סובב ימינה איתי, בכיוון הזה.",
    ],
    stairs: [
      "בואו נעלה במדרגות יחד.",
      "בוא איתי במדרגות האלה.",
      "נעלה קומה אחת, אני איתך.",
    ],
    stairsDown: [
      "בואו נרד במדרגות יחד.",
      "בוא איתי, אנחנו יורדים קומה.",
      "נרד קומה אחת, אני איתך.",
    ],
    nearby: [
      "כמה צעדים קדימה, אותו קיר.",
      "תישאר באולם הזה. זה קרוב — ממש לפניך.",
      "אל תלך רחוק. סובב קצת ותראה את הבאה.",
      "זה ממש לידנו — רק צעד אחד.",
      "כמעט לא צריך לזוז. תסתכל לצד.",
      "תישאר כאן איתי. רק תסתכל לכיוון הזה.",
      "ממש מעבר לפינה מאיפה שאנחנו.",
      "בוא לכאן — אני רוצה להראות לך משהו.",
      "תעשה איתי כמה צעדים, זה קרוב.",
    ],
    backtrack: [
      "בואו נחזור בדרך שבאנו.",
      "אנחנו חוזרים על העקבות שלנו — לך אחרי.",
      "בואו נחזור. אני רוצה שתראה את זה שוב.",
    ],
    skipAhead: [
      "אנחנו מדלגים קצת קדימה. לך איתי.",
      "בואו נדלג קדימה — יש משהו שאני רוצה שתראה.",
      "אנחנו ממשיכים קדימה כמה תחנות. תישאר איתי.",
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
 * Clean up text for TTS readability.
 *
 * Previously this injected "..." as breathing cues, but TTS engines
 * either read them as "dot dot dot" or strip them inconsistently.
 * Natural pauses are now handled by:
 *   - Edge TTS: splitIntoBreathGroups() + silence buffer insertion
 *   - ElevenLabs: native prosody from sentence boundaries
 *
 * This function now only sanitizes stray ellipses and ensures clean
 * sentence boundaries so TTS engines can insert natural pauses.
 */
function addBreathingCues(text: string): string {
  let result = text;

  // 1. Replace any remaining "..." with a proper sentence boundary.
  //    A period + space gives TTS a clean cue to pause naturally.
  result = result.replace(/\.{2,}/g, ".");

  // 2. Ensure spacing after sentence-ending punctuation
  result = result.replace(/([.!?])([A-ZÀ-ÖØ-Ý\u0590-\u05FF])/g, "$1 $2");

  // 3. Collapse excessive whitespace
  result = result.replace(/\s{2,}/g, " ");

  return result.trim();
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
  
  return `${langFb(prefixes, language)} ${visualSentence.toLowerCase().trim()}`;
}

/**
 * Generate a fallback "why it exists" from title and description
 */
function generateFallbackWhyItExists(title: string, description: string, language: Language, stopIndex = 0): string {
  const templates: Record<Language, string[]> = {
    en: [
      `${title} was born from a need — to capture something before it slipped away.`,
      `Someone felt compelled to make ${title}. We may not know every detail of why, but the urge to create it was undeniable.`,
      `This was no accident. ${title} was a deliberate act of will — a choice to bring something new into the world.`,
      `The story of why ${title} exists begins with a question: what did its maker need to say?`,
      `Before this was art, it was an impulse. Someone needed to make ${title}, and that need tells us something important.`,
      `Every work starts with a gap between what exists and what should exist. ${title} filled that gap.`,
      `Why was this made? Because someone looked at the world and felt something was missing.`,
      `The creation of ${title} wasn't inevitable. Someone chose this moment, this form, this statement.`,
      `Long before this hung in a museum, it lived in someone's imagination. They fought to make it real.`,
      `${title} exists because one person refused to let an idea stay abstract. They made it tangible.`,
    ],
    es: [
      `${title} nació de una necesidad — capturar algo antes de que se desvaneciera.`,
      `Alguien sintió la necesidad de crear ${title}. No conocemos cada detalle, pero el impulso fue innegable.`,
      `Esto no fue un accidente. ${title} fue un acto deliberado de voluntad.`,
      `La historia de por qué existe ${title} comienza con una pregunta: ¿qué necesitaba decir su creador?`,
      `Antes de ser arte, fue un impulso. Alguien necesitaba hacer ${title}.`,
    ],
    he: [
      `${title} נולד מצורך — ללכוד משהו לפני שייעלם.`,
      `מישהו הרגיש צורך ליצור את ${title}. אולי לא נדע כל פרט, אבל הדחף היה בלתי ניתן להכחשה.`,
      `זה לא היה מקרי. ${title} היה מעשה מכוון של רצון.`,
      `הסיפור של למה ${title} קיים מתחיל בשאלה: מה היוצר שלו היה צריך לומר?`,
      `לפני שזה היה אמנות, זה היה דחף. מישהו היה צריך ליצור את ${title}.`,
    ],
  };
  
  const options = langFb(templates, language);
  return options[stopIndex % options.length];
}

/**
 * Generate a fallback "why it survived" narrative
 */
function generateFallbackWhyItSurvived(title: string, language: Language, stopIndex = 0): string {
  const templates: Record<Language, string[]> = {
    en: [
      `Most things from this era didn't survive. This one did — and that's a story worth telling.`,
      `Think about everything that could have destroyed this: fires, floods, wars, indifference. Somehow it's still here.`,
      `Its survival wasn't guaranteed. Someone, at every turn, chose to keep it safe. That's not luck — that's love.`,
      `Countless works were lost. This one made it through because people across centuries decided it mattered.`,
      `The journey from creation to this gallery involved hands we'll never know — restorers, protectors, quiet guardians.`,
      `Centuries of upheaval, and this persisted. Not because objects endure by nature, but because people made it so.`,
      `Every era had a chance to let this disappear. None did. That tells you something about its power.`,
      `What you're looking at is a survivor. Not all art makes it this far. This one earned its place.`,
      `The simple fact that this exists today is extraordinary. Time destroys most things. Not this.`,
      `Wars, revolutions, neglect — this outlasted them all. Its survival is its own kind of masterpiece.`,
    ],
    es: [
      `La mayoría de las cosas de esta época no sobrevivieron. Esta sí — y eso es una historia que vale la pena contar.`,
      `Piensa en todo lo que podría haberla destruido. De alguna manera sigue aquí.`,
      `Su supervivencia no estaba garantizada. Alguien eligió protegerla en cada momento.`,
      `Innumerables obras se perdieron. Esta sobrevivió porque alguien decidió que importaba.`,
      `El viaje desde su creación hasta esta galería involucró manos que nunca conoceremos.`,
    ],
    he: [
      `רוב הדברים מהתקופה הזו לא שרדו. זה כן — וזה סיפור שווה לספר.`,
      `תחשוב על כל מה שיכול היה להרוס את זה. איכשהו זה עדיין כאן.`,
      `ההישרדות שלו לא הייתה מובטחת. מישהו בכל פעם בחר לשמור עליו.`,
      `עבודות אינספור אבדו. זה שרד כי מישהו החליט שזה חשוב.`,
      `המסע מהיצירה עד הגלריה הזו כלל ידיים שלעולם לא נכיר.`,
    ],
  };
  
  const options = langFb(templates, language);
  return options[stopIndex % options.length];
}

/**
 * Generate a fallback "why it is here" (in this museum)
 */
function generateFallbackWhyItIsHere(title: string, museumName: string, language: Language, stopIndex = 0): string {
  const templates: Record<Language, string[]> = {
    en: [
      `${museumName} chose this piece deliberately. Out of thousands of works, this one made the cut.`,
      `How this ended up at ${museumName} is its own adventure — collectors, donors, curators all played a part.`,
      `A curator once stood where you're standing and said: "This belongs here." That conviction put it on this wall.`,
      `${museumName} didn't just accept this — they pursued it. Museums compete for works like this.`,
      `Its journey to ${museumName} may have involved an auction, a gift, or a long negotiation. Either way, someone fought for it.`,
      `Think of ${museumName}'s collection as a conversation. This piece was invited because it had something to say.`,
      `Every work in ${museumName} earned its spot. This one is here because it fills a gap nothing else could.`,
      `The fact that you're seeing this at ${museumName} means a chain of decisions spanning decades led to this moment.`,
      `Museums tell stories through what they choose to show. ${museumName} chose this chapter.`,
      `Before it was "in the permanent collection," someone had to make the case that ${museumName} needed it. They were right.`,
    ],
    es: [
      `${museumName} eligió esta pieza deliberadamente. De miles de obras, esta pasó el corte.`,
      `Cómo llegó a ${museumName} es su propia aventura — coleccionistas, donantes, curadores jugaron un papel.`,
      `Un curador una vez estuvo donde estás y dijo: "Esto pertenece aquí."`,
      `${museumName} no solo aceptó esto — lo buscaron activamente.`,
      `Su viaje a ${museumName} pudo haber involucrado una subasta, un regalo o una larga negociación.`,
    ],
    he: [
      `${museumName} בחר ביצירה הזו במכוון. מתוך אלפי עבודות, זו עברה את הסינון.`,
      `איך זה הגיע ל${museumName} זו הרפתקה בפני עצמה — אספנים, תורמים, אוצרים — כולם שיחקו תפקיד.`,
      `אוצר פעם עמד איפה שאתה עומד ואמר: "זה שייך כאן."`,
      `${museumName} לא רק קיבל את זה — הם רדפו אחרי זה.`,
      `המסע שלו ל${museumName} אולי כלל מכירה פומבית, מתנה או משא ומתן ארוך.`,
    ],
  };
  
  const options = langFb(templates, language);
  return options[stopIndex % options.length];
}

// ============================================================================
// PASS-BY NARRATION FALLBACK
// ============================================================================
// When there's no static pass-by narration for a transition, generate a
// generic but engaging line about "things we're passing". These keep the
// museum feeling alive and full even when we don't have curated data.
// ============================================================================

/**
 * Generate a fallback pass-by narration when static data isn't available.
 * Uses the destination section name to create a plausible "passing by" line.
 */
export function generateFallbackPassBy(
  fromSectionName: string,
  toSectionName: string,
  language: Language,
): string {
  const templates: Record<Language, string[]> = {
    en: [
      `Glance around as we walk — there's always something worth seeing between stops.`,
      `Don't rush through here. Some of the quieter pieces in a museum are the best ones.`,
      `Look around as we go. You might notice something that catches you off guard.`,
      `There's plenty worth a second look even between our stops. Keep your eyes open.`,
      `Take your time walking through here — every room has something.`,
    ],
    es: [
      `Mira alrededor mientras caminamos. Hay cosas buenas en estas paredes.`,
      `¿Esa escultura a tu izquierda? Alguien pasó años en ella.`,
      `No apures la mirada aquí. Algunas de las piezas más silenciosas son las mejores.`,
      `Mira alrededor. Podrías ver algo que nadie más notó hoy.`,
      `Hay arte que vale una segunda mirada incluso entre nuestras paradas.`,
    ],
    he: [
      `תסתכלו סביב בזמן שאנחנו הולכים. יש דברים טובים על הקירות האלה.`,
      `הפסל משמאלכם? מישהו בילה שנים עליו.`,
      `אל תמהרו עם העיניים כאן. כמה מהיצירות השקטות ביותר הן הכי טובות.`,
      `תסתכלו סביב. אולי תתפסו משהו שאף אחד אחר לא שם לב אליו היום.`,
      `יש אמנות ששווה מבט שני גם בין התחנות שלנו.`,
    ],
  };

  const options = langFb(templates, language);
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

// =============================================================================
// ENTRANCE ORIENTATION GENERATOR
// =============================================================================
// Every tour MUST start at the museum entrance. The guide orients the visitor:
//   1. WHERE they physically are (name the space)
//   2. WHAT KIND of museum this is (character / identity)
//   3. WHAT STORY today's tour will tell
// =============================================================================

/**
 * Generate a rich entrance-orientation opening that grounds the visitor
 * in the physical space before the tour begins.
 */
function generateEntranceOrientation(
  ctx: NonNullable<StopData["entranceContext"]>,
  museumName: string,
  language: Language,
  isFirstTimer: boolean,
): string {
  const { entranceName, entranceDescription, museumCharacter, tourStoryPreview, totalStops, estimatedMinutes } = ctx;

  const templates: Record<Language, string> = {
    en: [
      // 1. Where you are
      isFirstTimer
        ? `Welcome. You're standing in ${entranceName}. ${entranceDescription} Take a moment to look around — this is where your visit begins.`
        : `Here we are — ${entranceName}. ${entranceDescription}`,
      // 2. What kind of place this is
      `${museumName} ${museumCharacter}`,
      // 3. What story today's tour will tell
      `Today we have ${totalStops} stops ahead of us, about ${estimatedMinutes} minutes together. ${tourStoryPreview}`,
      // Transition
      `Let's begin.`,
    ].join(" "),

    es: [
      isFirstTimer
        ? `Bienvenido. Estás en ${entranceName}. ${entranceDescription} Tómate un momento para mirar a tu alrededor — aquí es donde comienza tu visita.`
        : `Aquí estamos — ${entranceName}. ${entranceDescription}`,
      `${museumName} ${museumCharacter}`,
      `Hoy tenemos ${totalStops} paradas por delante, unos ${estimatedMinutes} minutos juntos. ${tourStoryPreview}`,
      `Comencemos.`,
    ].join(" "),

    he: [
      isFirstTimer
        ? `ברוכים הבאים. אתם עומדים ב${entranceName}. ${entranceDescription} קחו רגע להסתכל סביב — כאן מתחילה הביקור שלכם.`
        : `הנה אנחנו — ${entranceName}. ${entranceDescription}`,
      `${museumName} ${museumCharacter}`,
      `היום יש לנו ${totalStops} תחנות לפנינו, בערך ${estimatedMinutes} דקות ביחד. ${tourStoryPreview}`,
      `בואו נתחיל.`,
    ].join(" "),
  };

  return langFb(templates, language);
}

/**
 * Build scholarly additions — provenance cues, uncertainty hedging,
 * and source references for scholarly mode.
 *
 * Rules:
 *   - Always hedge when data confidence is low
 *   - Reference provenance source when available
 *   - Use careful academic phrasing ("attributed to", "circa", "scholars suggest")
 *   - Never claim certainty beyond what the data supports
 */
function buildScholarlyAdditions(
  provenanceInfo: ProvenanceInfo | undefined,
  artist: string | undefined,
  year: string | undefined,
  title: string,
  language: Language,
): string {
  const parts: string[] = [];

  // Attribution hedging
  if (artist && provenanceInfo) {
    if (provenanceInfo.confidence < 0.7) {
      const hedges: Record<Language, string> = {
        en: `The attribution to ${artist} is not universally agreed upon. Some scholars have proposed alternative attributions, and the question remains open.`,
        es: `La atribuci\u00f3n a ${artist} no es universalmente aceptada. Algunos acad\u00e9micos han propuesto atribuciones alternativas, y la cuesti\u00f3n sigue abierta.`,
        he: `\u05d4\u05d9\u05d9\u05d7\u05d5\u05e1 \u05dc${artist} \u05d0\u05d9\u05e0\u05d5 \u05de\u05d5\u05e1\u05db\u05dd \u05e2\u05dc\u05d9\u05d5. \u05d7\u05d5\u05e7\u05e8\u05d9\u05dd \u05d0\u05d7\u05d3\u05d9\u05dd \u05d4\u05e6\u05d9\u05e2\u05d5 \u05d9\u05d9\u05d7\u05d5\u05e1\u05d9\u05dd \u05d7\u05dc\u05d5\u05e4\u05d9\u05d9\u05dd, \u05d5\u05d4\u05e9\u05d0\u05dc\u05d4 \u05e0\u05d5\u05ea\u05e8\u05d4 \u05e4\u05ea\u05d5\u05d7\u05d4.`,
      };
      parts.push(langFb(hedges, language));
    } else {
      const attributions: Record<string, string> = {
        en: `This work is attributed to ${artist}${year ? `, dating to approximately ${year}` : ""}. The attribution is considered well-supported by current scholarship.`,
        es: `Esta obra se atribuye a ${artist}${year ? `, fechada aproximadamente en ${year}` : ""}. La atribuci\u00f3n est\u00e1 bien respaldada por la investigaci\u00f3n actual.`,
        he: `\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d6\u05d5 \u05de\u05d9\u05d5\u05d7\u05e1\u05ea \u05dc${artist}${year ? `, \u05de\u05ea\u05d5\u05d0\u05e8\u05db\u05ea \u05dc\u05e1\u05d1\u05d9\u05d1\u05d5\u05ea ${year}` : ""}. \u05d4\u05d9\u05d9\u05d7\u05d5\u05e1 \u05e0\u05d7\u05e9\u05d1 \u05de\u05d1\u05d5\u05e1\u05e1 \u05d4\u05d9\u05d8\u05d1 \u05e2\u05dc \u05d9\u05d3\u05d9 \u05d4\u05de\u05d7\u05e7\u05e8 \u05d4\u05e0\u05d5\u05db\u05d7\u05d9.`,
      };
      parts.push(langFb(attributions, language));
    }
  }

  // Provenance note
  if (provenanceInfo?.note) {
    const sourceLabels: Record<Language, string> = {
      en: "A note on provenance:",
      es: "Una nota sobre la procedencia:",
      he: "\u05d4\u05e2\u05e8\u05d4 \u05dc\u05d2\u05d1\u05d9 \u05de\u05e7\u05d5\u05e8:",
    };
    parts.push(`${langFb(sourceLabels, language)} ${provenanceInfo.note}`);
  }

  // Source reference
  if (provenanceInfo?.source) {
    const sourceDescriptions: Record<string, Record<Language, string>> = {
      "museum-verified": {
        en: "This information comes from the museum's own verified records.",
        es: "Esta informaci\u00f3n proviene de los registros verificados del propio museo.",
        he: "\u05de\u05d9\u05d3\u05e2 \u05d6\u05d4 \u05de\u05d2\u05d9\u05e2 \u05de\u05d4\u05e8\u05e9\u05d5\u05de\u05d5\u05ea \u05d4\u05de\u05d0\u05d5\u05de\u05ea\u05d5\u05ea \u05e9\u05dc \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df.",
      },
      "curated-verified": {
        en: "This is drawn from curated scholarly sources, not the museum's own database.",
        es: "Esto se basa en fuentes acad\u00e9micas curadas, no en la base de datos del museo.",
        he: "\u05d6\u05d4 \u05de\u05d1\u05d5\u05e1\u05e1 \u05e2\u05dc \u05de\u05e7\u05d5\u05e8\u05d5\u05ea \u05d0\u05e7\u05d3\u05de\u05d9\u05d9\u05dd \u05de\u05d0\u05e6\u05e8\u05d9\u05dd, \u05dc\u05d0 \u05de\u05de\u05e1\u05d3 \u05d4\u05e0\u05ea\u05d5\u05e0\u05d9\u05dd \u05e9\u05dc \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df.",
      },
    };
    const srcDesc = sourceDescriptions[provenanceInfo.source];
    const desc = srcDesc ? langFb(srcDesc, language) : undefined;
    if (desc) parts.push(desc);
  }

  // General uncertainty framing when no specific provenance
  if (parts.length === 0) {
    const generalHedges: Record<Language, string[]> = {
      en: [
        "Art historical interpretations naturally vary. What I share reflects a widely accepted reading, though alternative perspectives exist.",
        "As with much in art history, our understanding continues to evolve as new research emerges.",
      ],
      es: [
        "Las interpretaciones del arte naturalmente var\u00edan. Lo que comparto refleja una lectura ampliamente aceptada, aunque existen perspectivas alternativas.",
        "Como ocurre con gran parte de la historia del arte, nuestra comprensi\u00f3n sigue evolucionando con nuevas investigaciones.",
      ],
      he: [
        "\u05e4\u05e8\u05e9\u05e0\u05d5\u05d9\u05d5\u05ea \u05d1\u05d4\u05d9\u05e1\u05d8\u05d5\u05e8\u05d9\u05d4 \u05e9\u05dc \u05d4\u05d0\u05de\u05e0\u05d5\u05ea \u05de\u05e9\u05ea\u05e0\u05d5\u05ea \u05d1\u05d0\u05d5\u05e4\u05df \u05d8\u05d1\u05e2\u05d9. \u05de\u05d4 \u05e9\u05d0\u05e0\u05d9 \u05de\u05e9\u05ea\u05e3 \u05de\u05e9\u05e7\u05e3 \u05e7\u05e8\u05d9\u05d0\u05d4 \u05de\u05e7\u05d5\u05d1\u05dc\u05ea, \u05d0\u05dd \u05db\u05d9 \u05e7\u05d9\u05d9\u05de\u05d5\u05ea \u05e4\u05e8\u05e1\u05e4\u05e7\u05d8\u05d9\u05d1\u05d5\u05ea \u05d7\u05dc\u05d5\u05e4\u05d9\u05d5\u05ea.",
        "\u05db\u05de\u05d5 \u05d1\u05d4\u05e8\u05d1\u05d4 \u05de\u05d4\u05d9\u05e1\u05d8\u05d5\u05e8\u05d9\u05d4 \u05e9\u05dc \u05d4\u05d0\u05de\u05e0\u05d5\u05ea, \u05d4\u05d4\u05d1\u05e0\u05d4 \u05e9\u05dc\u05e0\u05d5 \u05de\u05de\u05e9\u05d9\u05db\u05d4 \u05dc\u05d4\u05ea\u05e4\u05ea\u05d7 \u05e2\u05dd \u05de\u05d7\u05e7\u05e8\u05d9\u05dd \u05d7\u05d3\u05e9\u05d9\u05dd.",
      ],
    };
    const hedgeSet = langFb(generalHedges, language);
    // Add a general hedge every other stop
    if (stopIndex % 2 === 1 && hedgeSet.length > 0) {
      parts.push(hedgeSet[Math.floor(Math.random() * hedgeSet.length)]);
    }
  }

  return parts.join(" ");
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
  const langOpeners = langFb(OPENERS, language);
  const arrivalPhrases = langFb(ARRIVAL_PHRASES, language);
  const lookAtPhrases = langFb(LOOK_AT_PHRASES, language);
  const transitionPhrases = langFb(TRANSITION_PHRASES, language);
  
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
    
    // ─── ENTRANCE ORIENTATION ──────────────────────────────────────────
    // If this is an entrance stop with context, ground the visitor in the
    // physical space FIRST, then layer on the narrative opening.
    // ───────────────────────────────────────────────────────────────────
    if (data.isEntranceStop && data.entranceContext) {
      const entranceNarration = generateEntranceOrientation(
        data.entranceContext,
        museumNameForIntro,
        language,
        isFirstTimer,
      );

      if (isFirstTimer) {
        // First-timer: entrance orientation + etiquette
        arrivalSpoken = `${entranceNarration} ${generateEtiquetteReminder(language)}`;
      } else {
        // Returning visitor: entrance orientation (already includes story preview)
        arrivalSpoken = entranceNarration;
      }
    } else if (isFirstTimer) {
      // First-timer but no entrance context — use legacy welcome
      arrivalSpoken = generateFirstTimerOpening(museumNameForIntro, language);
      arrivalSpoken += ` ${generateEtiquetteReminder(language)}`;
    } else {
      // No entrance context — fall back to narrative opening + credibility
      const narrativeOpening = generateNarrativeOpening(narrative, museumNameForIntro, language);
      
      // Determine credibility tier based on actual data provenance
      // CRITICAL: Never claim "official database access" when we only have curated data
      const credibilityTier = provenanceInfo?.source === "museum-verified" ? "api-verified" as const
        : provenanceInfo?.source === "curated-verified" ? "curated" as const
        : "curated" as const; // Default to curated (honest middle ground)
      const credibilityIntro = generateCredibilityIntro(museumNameForIntro, language, credibilityTier);
      const credibilityScript = formatCredibilityIntro(credibilityIntro, language);
      
      arrivalSpoken = `${narrativeOpening} ${credibilityScript}`;
    }
  } else if (data.isWarmUp) {
    // ─── WARM-UP STOP ARRIVAL ──────────────────────────────────────────
    // Warm-up stops get a special intimate, curious arrival tone.
    // The guide is sharing a "secret" — something most visitors walk past.
    // ───────────────────────────────────────────────────────────────────
    const warmUpArrivals: Record<Language, string[]> = {
      en: [
        `Now, before we get to the big names, let me show you something most people walk right past.`,
        `Okay, come this way. I want to show you something small but fascinating.`,
        `Here's where it gets interesting. Most tours skip this, but that's their loss.`,
        `Hold on — before we go further, there's something here. This is the kind of detail people are glad they didn't miss.`,
        `Let me share a secret with you. This little piece tells you more about this museum than any masterpiece could.`,
      ],
      es: [
        `Ahora, antes de llegar a los grandes nombres, déjame mostrarte algo que la mayoría pasa de largo.`,
        `Bien, ven por aquí. Quiero mostrarte algo pequeño pero fascinante.`,
        `Aquí es donde se pone interesante. La mayoría de los tours se saltan esto, pero se lo pierden.`,
        `Espera — antes de seguir, hay algo aquí. Es el tipo de cosa que me encanta mostrar.`,
        `Déjame compartir un secreto contigo. Esta pequeña pieza te dice más sobre este museo que cualquier obra maestra.`,
      ],
      he: [
        `עכשיו, לפני שנגיע לשמות הגדולים, תן לי להראות לך משהו שרוב האנשים עוברים לידו.`,
        `טוב, בוא לכאן. אני רוצה להראות לך משהו קטן אבל מרתק.`,
        `כאן זה נהיה מעניין. רוב הסיורים מדלגים על זה, אבל זו הפסד שלהם.`,
        `רגע — לפני שנמשיך הלאה, יש כאן משהו. זה הסוג של דבר שאני אוהב להראות לאנשים.`,
        `תן לי לשתף אותך בסוד. היצירה הקטנה הזו מספרת לך יותר על המוזיאון הזה מכל יצירת מופת.`,
      ],
    };
    // Back-reference first (connects to previous stop), then warm-up arrival
    const warmUpArrival = randomFrom(langFb(warmUpArrivals, language));
    arrivalSpoken = data.backReference
      ? `${data.backReference} ${warmUpArrival}`
      : warmUpArrival;
  } else {
    // Build arrival with narrative elements
    let narrativePrefix = "";

    // ─── BACK-REFERENCE (continuous conversation) ────────────────────
    // Every non-first stop starts by explicitly referencing the previous
    // stop — HOW this stop builds on, contrasts with, deepens, or shifts
    // from the last. This comes BEFORE the phase transition and arrival.
    // ─────────────────────────────────────────────────────────────────
    if (data.backReference) {
      narrativePrefix = `${data.backReference} `;
    }
    
    // Add phase transition at key moments
    if (stopNarrative.phaseTransition) {
      narrativePrefix += `${stopNarrative.phaseTransition} `;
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

  // ═══════════════════════════════════════════════════════════════════════════
  // MASTERPIECE CLIMAX ARRIVAL
  // ═══════════════════════════════════════════════════════════════════════════
  // If this stop is a masterpiece climax, REPLACE the normal arrival with
  // a dramatic, slow, emotionally-charged climax arrival. The guide slows
  // down, creates silence, and lets the piece land BEFORE any explanation.
  // Famous works should feel like CLIMAXES, not checklist items.
  // ═══════════════════════════════════════════════════════════════════════════
  if (data.isMasterpieceClimax && data.masterpieceClimaxArrival) {
    // Keep back-reference (continuous conversation), but replace everything else
    const backRef = data.backReference ? `${data.backReference} ` : "";
    const pause = data.masterpieceClimaxPause || "";
    arrivalSpoken = `${backRef}${pause} ${data.masterpieceClimaxArrival}`;
  }
  
  // ── Mode-specific arrival adjustments ───────────────────────────────
  if (socialMode === "kids" && !isFirstStop) {
    // Kids: replace formal arrivals with energy and curiosity
    const kidsArrivals: Record<Language, string[]> = {
      en: [
        "Okay, ready for the next one?",
        "Come look at this one, it is really cool.",
        "Alright, next stop! You are going to like this.",
        "Here we go! Check this out.",
        "One more awesome thing to see.",
      ],
      es: [
        "\u00bfListos para el siguiente?",
        "Vengan a ver este, es genial.",
        "\u00a1Siguiente parada! Les va a gustar.",
        "\u00a1Aqu\u00ed vamos! Miren esto.",
        "Una cosa m\u00e1s incre\u00edble por ver.",
      ],
      he: [
        "\u05de\u05d5\u05db\u05e0\u05d9\u05dd \u05dc\u05d4\u05d1\u05d0?",
        "\u05d1\u05d5\u05d0\u05d5 \u05ea\u05e8\u05d0\u05d5 \u05d0\u05ea \u05d6\u05d4, \u05d6\u05d4 \u05de\u05de\u05e9 \u05de\u05d2\u05e0\u05d9\u05d1.",
        "\u05ea\u05d7\u05e0\u05d4 \u05d4\u05d1\u05d0\u05d4! \u05d0\u05ea\u05dd \u05ea\u05d0\u05d4\u05d1\u05d5 \u05d0\u05ea \u05d6\u05d4.",
        "\u05d4\u05e0\u05d4 \u05d6\u05d4! \u05ea\u05e1\u05ea\u05db\u05dc\u05d5 \u05e2\u05dc \u05d6\u05d4.",
        "\u05e2\u05d5\u05d3 \u05de\u05e9\u05d4\u05d5 \u05de\u05d3\u05d4\u05d9\u05dd \u05dc\u05e8\u05d0\u05d5\u05ea.",
      ],
    };
    arrivalSpoken = randomFrom(langFb(kidsArrivals, language));
  }

  if (socialMode === "intellectual" && !isFirstStop) {
    // Intellectual depth: arrivals that set up conceptual engagement
    const intellectualArrivals: Record<Language, string[]> = {
      en: [
        "Now — this is where the argument gets interesting.",
        "What we're about to see takes everything we've discussed and complicates it.",
        "This next piece is going to test the framework we've been building.",
        "Here's where the conceptual thread pays off. Look closely.",
        "This one connects to at least two ideas we've already laid down. See if you can spot them.",
        "Before I say anything, take ten seconds and see what you notice. Then I'll tell you what the scholarship says.",
        "This is one of those pieces where the standard reading and the deeper reading diverge. Let me show you both.",
      ],
      es: [
        "Ahora — aquí es donde el argumento se pone interesante.",
        "Lo que estamos por ver toma todo lo que discutimos y lo complica.",
        "Esta pieza va a poner a prueba el marco que hemos construido.",
      ],
      he: [
        "עכשיו — כאן הטיעון נהיה מעניין.",
        "מה שנראה עכשיו לוקח את כל מה שדיברנו עליו ומסבך את זה.",
        "היצירה הזו הולכת לבחון את המסגרת שבנינו.",
      ],
    };
    arrivalSpoken = randomFrom(langFb(intellectualArrivals, language));
  }

  if (socialMode === "scholarly" && !isFirstStop) {
    // Scholarly: more measured, directing attention with analytical framing
    const scholarlyArrivals: Record<Language, string[]> = {
      en: [
        "Let us turn our attention now to the next work.",
        "Moving on to a significant piece in this collection.",
        "The next work offers an interesting point of comparison.",
        "Now, this next piece raises some notable questions.",
        "Here is a work worth examining carefully.",
      ],
      es: [
        "Dirijamos nuestra atenci\u00f3n a la siguiente obra.",
        "Pasemos a una pieza significativa de esta colecci\u00f3n.",
        "La siguiente obra ofrece un punto de comparaci\u00f3n interesante.",
        "Ahora, esta pr\u00f3xima pieza plantea preguntas notables.",
        "Aqu\u00ed hay una obra que vale la pena examinar cuidadosamente.",
      ],
      he: [
        "\u05d1\u05d5\u05d0\u05d5 \u05e0\u05e4\u05e0\u05d4 \u05d0\u05ea \u05ea\u05e9\u05d5\u05de\u05ea \u05dc\u05d1\u05e0\u05d5 \u05dc\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d4\u05d1\u05d0\u05d4.",
        "\u05e0\u05e2\u05d1\u05d5\u05e8 \u05dc\u05d9\u05e6\u05d9\u05e8\u05d4 \u05de\u05e9\u05de\u05e2\u05d5\u05ea\u05d9\u05ea \u05d1\u05d0\u05d5\u05e1\u05e3 \u05d6\u05d4.",
        "\u05d4\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d4\u05d1\u05d0\u05d4 \u05de\u05e6\u05d9\u05e2\u05d4 \u05e0\u05e7\u05d5\u05d3\u05ea \u05d4\u05e9\u05d5\u05d5\u05d0\u05d4 \u05de\u05e2\u05e0\u05d9\u05d9\u05e0\u05ea.",
        "\u05d4\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d4\u05d6\u05d5 \u05de\u05e2\u05dc\u05d4 \u05e9\u05d0\u05dc\u05d5\u05ea \u05e8\u05d0\u05d5\u05d9\u05d5\u05ea \u05dc\u05e6\u05d9\u05d5\u05df.",
        "\u05db\u05d0\u05df \u05d9\u05e9 \u05d9\u05e6\u05d9\u05e8\u05d4 \u05e9\u05e9\u05d5\u05d5\u05d4 \u05dc\u05d4\u05ea\u05d1\u05d5\u05e0\u05df \u05d1\u05d4 \u05d1\u05e7\u05e4\u05d9\u05d3\u05d4.",
      ],
    };
    arrivalSpoken = randomFrom(langFb(scholarlyArrivals, language));
  }

  // 2. LOOK AT SPOKEN - Directing attention spatially
  let lookAtSpoken = `${randomFrom(lookAtPhrases)} ${cleanTitle}${attribution ? `, ${attribution}` : ""}.`;
  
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
    generateFallbackWhyItExists(cleanTitle, cleanDesc, language, stopIndex);
  const whyItSurvived = data.whyItSurvived || 
    generateFallbackWhyItSurvived(cleanTitle, language, stopIndex);
  const whyItIsHere = data.whyItIsHere || 
    generateFallbackWhyItIsHere(cleanTitle, museumName || "this museum", language, stopIndex);
  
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
  
  // ─── WARM-UP CONTEXT ADJUSTMENT ────────────────────────────────────
  // Warm-up stops should feel intimate and scene-setting, not analytical.
  // Prepend the warm-up guidance tone and keep it conversational.
  // ───────────────────────────────────────────────────────────────────
  if (data.isWarmUp && data.warmUpToneGuidance) {
    // The tone guidance tells the content HOW to be presented —
    // we weave it into the context as a warm-up framing.
    const warmUpFraming: Record<Language, string> = {
      en: `This is the kind of piece that rewards a closer look. Most people rush past it, but it has a story worth hearing.`,
      es: `Este es el tipo de pieza que recompensa una mirada más cercana. La mayoría pasa de largo, pero tiene una historia que vale la pena escuchar.`,
      he: `זה סוג היצירה שמתגמלת מבט מקרוב. רוב האנשים ממהרים לעבור, אבל יש לה סיפור ששווה לשמוע.`,
    };
    contextSpoken = `${langFb(warmUpFraming, language)} ${contextSpoken}`;
  }

  // Add periodic encouragement for first-timers
  if (isFirstTimer && stopIndex > 0 && stopIndex % 3 === 0) {
    const encouragement = getEncouragementMessage(language);
    contextSpoken = `${encouragement} ${contextSpoken}`;
  }
  
  // Add narrative elements to weave the story
  // Big picture reminder connects this stop to the overall theme
  if (stopNarrative.bigPictureReminder) {
    contextSpoken = `${contextSpoken} ${stopNarrative.bigPictureReminder}`;
  }
  
  // Callback to earlier stops creates connections
  if (stopNarrative.callback) {
    contextSpoken = `${stopNarrative.callback} ${contextSpoken}`;
  }
  
  // Tension setup foreshadows what's to come
  if (stopNarrative.tensionSetup) {
    contextSpoken = `${contextSpoken} ${stopNarrative.tensionSetup}`;
  }
  
  // Natural pauses in longer descriptions are handled by the TTS engine:
  // Edge TTS splits into breath-groups at sentence boundaries.
  // ElevenLabs uses native prosody. No manual "..." injection needed.
  
  // ── Social mode specific content ──────────────────────────────────────
  // Each mode materially changes what the visitor hears.

  if (socialContext.adjustments.includeQuestions && socialMode === "kids") {
    // Kids: interactive questions on ~60% of stops (was 30% — kids need engagement)
    const kidQuestions = generateKidQuestions(cleanTitle, cleanDesc, language);
    if (kidQuestions.length > 0 && Math.random() < 0.6) {
      const question = kidQuestions[Math.floor(Math.random() * kidQuestions.length)];
      contextSpoken = `${contextSpoken} ${question}`;
    }
  }

  if (socialContext.adjustments.includeFunFacts) {
    // Fun facts for kids/friends — 50% chance (was 25%)
    const facts = generateFunFacts(cleanTitle, cleanDesc, artist, language);
    if (facts.length > 0 && Math.random() < 0.5) {
      const fact = facts[Math.floor(Math.random() * facts.length)];
      contextSpoken = `${contextSpoken} ${fact}`;
    }
  }

  if (socialContext.adjustments.includeDebates && (socialMode === "friends" || socialMode === "group")) {
    // Friends/Group: debate prompts on ~40% of stops
    const debateQuestions = generateDebateQuestions(cleanTitle, cleanDesc, language);
    if (debateQuestions.length > 0 && Math.random() < 0.4) {
      const question = debateQuestions[Math.floor(Math.random() * debateQuestions.length)];
      contextSpoken = `${contextSpoken} ${question}`;
    }
  }

  if (socialMode === "date") {
    // ── DATE MODE: Full couple experience ────────────────────────────────
    // 1. POV: "you" → "you two" naturally
    arrivalSpoken = adjustPOVForCouple(arrivalSpoken, language);
    lookAtSpoken = adjustPOVForCouple(lookAtSpoken, language);
    contextSpoken = adjustPOVForCouple(contextSpoken, language);

    // 2. Trim fact density — couples don't need a lecture
    contextSpoken = trimFactsForDateMode(contextSpoken, language);

    // 3. Progressive date prompt — escalates from light → medium → deep
    const datePrompt = selectDatePrompt(stopIndex, totalStops, language);
    if (datePrompt) {
      contextSpoken = `${contextSpoken} ${datePrompt}`;
    }

    // 4. Whispered aside on ~30% of stops — the guide shares something personal
    if (!isFirstStop && Math.random() < 0.3) {
      const aside = selectWhisperedAside(language);
      arrivalSpoken = `${aside} ${arrivalSpoken}`;
    }
  }

  if (socialMode === "group") {
    // ── GROUP MODE: Multi-person experience ──────────────────────────────
    // 1. POV: singular → natural group plural
    arrivalSpoken = adjustPOVForGroup(arrivalSpoken, language);
    lookAtSpoken = adjustPOVForGroup(lookAtSpoken, language);
    contextSpoken = adjustPOVForGroup(contextSpoken, language);

    // 2. Soften academic register for mixed expertise
    contextSpoken = softenForGroup(contextSpoken, language);

    // 3. Group poll on ~40% of non-first stops
    if (!isFirstStop && Math.random() < 0.4) {
      const poll = selectGroupPoll(language);
      contextSpoken = `${contextSpoken} ${poll}`;
    }

    // 4. Photo stop on ~20% of stops
    if (!isFirstStop && Math.random() < 0.2) {
      const photo = selectPhotoStop(language);
      contextSpoken = `${contextSpoken} ${photo}`;
    }
  }

  if (socialMode === "visually_impaired") {
    // ── VISUALLY IMPAIRED MODE: Sensory-first experience ───────────────
    // All visual language → sensory-inclusive language
    arrivalSpoken = translateVisualToSensory(arrivalSpoken, language);
    contextSpoken = translateVisualToSensory(contextSpoken, language);
    // Enrich colors for EN
    if (language === "en") {
      contextSpoken = enrichColorsWithAssociations(contextSpoken, language);
    }
    // Pacing pause on longer descriptions
    if (contextSpoken.length > 250) {
      const pause = selectPacingPause(language);
      const mid = Math.floor(contextSpoken.length / 2);
      const sentEnd = contextSpoken.indexOf(". ", mid);
      if (sentEnd > 0 && sentEnd < contextSpoken.length - 40) {
        contextSpoken =
          contextSpoken.slice(0, sentEnd + 1) +
          ` ${pause} ` +
          contextSpoken.slice(sentEnd + 1);
      }
    }
  }

  if (socialMode === "analytical") {
    // ── ANALYTICAL MODE: Evidence-first, no emotional fluff ─────────────
    // Strip fluff from both arrival and context
    const { text: cleanedArrival } = stripAnalyticalFluff(arrivalSpoken, language);
    arrivalSpoken = cleanedArrival;
    const { text: cleanedContext } = stripAnalyticalFluff(contextSpoken, language);
    contextSpoken = cleanedContext;
  }

  if (socialMode === "decolonial") {
    // ── DECOLONIAL MODE: Strip colonial framing, hierarchy language ──────
    const { text: cleanedArrival } = stripColonialTerms(arrivalSpoken, language);
    arrivalSpoken = cleanedArrival;
    const { text: cleanedContext } = stripColonialTerms(contextSpoken, language);
    contextSpoken = cleanedContext;
  }

  if (socialMode === "speed") {
    // ── SPEED MODE: Compress everything, strip preambles, hard word cap ──
    const { text: compArrival } = compressForSpeed(arrivalSpoken, language, SPEED_WORD_LIMITS.opening.max);
    arrivalSpoken = compArrival;
    const { text: compContext } = compressForSpeed(contextSpoken, language, SPEED_WORD_LIMITS.middle.max);
    contextSpoken = compContext;
  }

  if (socialMode === "relaxed") {
    // ── RELAXED MODE: Deep simplification + recursive sentence splitting ──
    const { text: simpArrival } = simplifyVocabularyDeep(arrivalSpoken, language);
    arrivalSpoken = splitLongSentencesDeep(simpArrival, 12);
    const { text: simpContext } = simplifyVocabularyDeep(contextSpoken, language);
    contextSpoken = splitLongSentencesDeep(simpContext, 12);
  }

  if (socialMode === "intellectual") {
    // ── INTELLECTUAL DEPTH MODE: Concept-first, citations in speech, cross-refs ──
    // Upgrade shallow insights in both arrival and context
    const { text: upgArrival, modifications: arrMods } = upgradeShallowInsightsInScript(arrivalSpoken, language);
    arrivalSpoken = upgArrival;
    const { text: upgContext, modifications: ctxMods } = upgradeShallowInsightsInScript(contextSpoken, language);
    contextSpoken = upgContext;
    if (arrMods + ctxMods > 0) {
      console.log(`[SpokenScript] Intellectual mode: upgraded ${arrMods + ctxMods} shallow insight(s)`);
    }
  }

  if (socialMode === "scholarly") {
    // Scholarly mode: add provenance cues, uncertainty hedging, and source references.
    // This mode uses more careful language and always surfaces provenance data.
    const scholarlyAdditions = buildScholarlyAdditions(
      provenanceInfo,
      artist,
      year,
      cleanTitle,
      language,
    );
    if (scholarlyAdditions) {
      contextSpoken = `${contextSpoken} ${scholarlyAdditions}`;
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
    const disclaimer = randomFrom(langFb(LOW_CONFIDENCE_DISCLAIMERS, language));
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
      
      // Insert delight moment after context, before transition.
      // TTS engines pause naturally at sentence boundaries.
      contextSpoken = `${contextSpoken} ${formatted.text}`;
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
    
    // After climax stops: let the power breathe. Just walk. No commentary.
    const arcPhase = getArcPhase(stopIndex, totalStops);
    if (arcPhase === "climax") {
      const walkingDir = generateWalkingDirection(sectionName, floor, language, undefined, undefined, stopIndex);
      transitionSpoken = walkingDir;
    } else if (currentSectionName && nextSectionName && currentSectionName !== nextSectionName) {
      transitionSpoken = generateSectionTransition(currentSectionName, nextSectionName, language);
      const walkingDir = generateWalkingDirection(sectionName, floor, language, undefined, undefined, stopIndex);
      transitionSpoken = `${transitionSpoken} ${walkingDir}`;
    } else {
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
      const walkingDir = generateWalkingDirection(sectionName, floor, language, undefined, undefined, stopIndex);
      transitionSpoken = `${transitionSpoken} ${walkingDir}`;
    }
  } else if (!isLastStop) {
    transitionSpoken = generateWalkingDirection(sectionName, floor, language, undefined, undefined, stopIndex);
  } else if (isLastStop && data.journeyClosingText) {
    // Last stop with journey-aware closing — this IS the transition:
    // from the final exhibit back to the visitor's own life.
    transitionSpoken = data.journeyClosingText;
  } else {
    // Last stop without journey closing — no transition needed
    transitionSpoken = "";
  }
  
  // Add curiosity hook sparingly to create anticipation (not on last stop)
  if (!isLastStop && shouldAddHook(stopIndex, totalStops, -3)) {
    const hookContext = detectHookContext(cleanTitle, cleanDesc);
    const hook = generateCuriosityHook(stopIndex, totalStops, language, hookContext);
    if (hook) {
      const hookText = formatHookForSpeech(hook);
      // Insert hook before the transition for better flow
      transitionSpoken = `${hookText} ${transitionSpoken}`;
    }
  }
  
  // Legacy fields for backward compatibility
  // FIXED: shortSpoken used to be just arrival + lookAt (~20 words).
  // It now includes the full contextSpoken so the client receives the
  // complete narration through narrative.spokenNarration, which
  // previously appeared cut-off.
  const shortSpoken = [arrivalSpoken, lookAtSpoken, contextSpoken].filter(Boolean).join(" ");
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
    contextSpoken = `${contextSpoken} ${contemplativePause}`;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // BRIEF STOP CONDENSATION
  // ═══════════════════════════════════════════════════════════════════════════
  // When the visitor's engagement style calls for brief stops, we condense
  // the narration to 1-2 sentences. The guide acknowledges the piece and
  // its connection to the narrative thread, but doesn't linger.
  // This physically changes the tour experience — fewer deep pauses,
  // more flow, more pass-by energy.
  if (data.isBriefStop) {
    const briefTemplates: Record<Language, string[]> = {
      en: [
        `Take a quick look at ${title}${artist ? ` by ${artist}` : ""}. ${description.split(".")[0]}.`,
        `Here's ${title}${artist ? `, ${artist}` : ""} — ${description.split(".")[0]}. Worth a glance as we pass through.`,
        `On our way, notice ${title}. ${description.split(".")[0]}. We'll keep moving, but let it register.`,
      ],
      es: [
        `Echa un vistazo rápido a ${title}${artist ? ` de ${artist}` : ""}. ${description.split(".")[0]}.`,
        `Aquí está ${title}${artist ? `, ${artist}` : ""} — ${description.split(".")[0]}. Vale la pena un vistazo.`,
        `De paso, fíjate en ${title}. ${description.split(".")[0]}. Seguimos adelante, pero que se note.`,
      ],
      he: [
        `תעיף מבט מהיר על ${title}${artist ? ` מאת ${artist}` : ""}. ${description.split(".")[0]}.`,
        `הנה ${title}${artist ? `, ${artist}` : ""} — ${description.split(".")[0]}. שווה מבט תוך כדי שאנחנו עוברים.`,
        `בדרך, שים לב ל${title}. ${description.split(".")[0]}. ממשיכים הלאה, אבל תן לזה להירשם.`,
      ],
    };

    const briefArrival = data.backReference
      ? `${data.backReference} ${randomFrom(langFb(briefTemplates, language))}`
      : randomFrom(langFb(briefTemplates, language));

    // For brief stops, skip the deep content — just arrival + transition
    const briefContent = replaceSystemPhrases(briefArrival, language);
    const finalBriefTransition = replaceSystemPhrases(transitionSpoken, language);
    const briefWalking = replaceSystemPhrases(walkingSpoken, language);

    const briefNarration = buildCompleteNarration(
      briefContent,
      briefContent,
      "", // no lookAt for brief stops
      "", // no context for brief stops
      finalBriefTransition,
      "",
      language
    );

    const briefFullNarration = splitNarrationIntoChunks(
      addBreathingCues(cleanForSpeech(briefNarration))
    );

    return {
      fullNarration: briefFullNarration,
      arrivalSpoken: addBreathingCues(cleanForSpeech(briefContent)),
      lookAtSpoken: "",
      contextSpoken: "",
      transitionSpoken: addBreathingCues(cleanForSpeech(finalBriefTransition)),
      shortSpoken: addBreathingCues(cleanForSpeech(briefContent)),
      walkingSpoken: addBreathingCues(cleanForSpeech(briefWalking)),
      deeperSpoken: undefined,
      hasDisclaimer: false,
      recapOffer: undefined,
      mainIdea: description.split(".")[0],
      transitionSummary: undefined,
      transitionHint: undefined,
      connectionType: undefined,
      whyThisStopMatters: briefContent,
      whatToNotice: description.split(".")[0],
      humanStory: "",
      emotionalHook: "",
      spokenNarration: briefFullNarration.fullNarration,
      emotionalTone: richContent.emotionalTone,
    };
  }

  // COMPANION VOICE TRANSFORMATION
  // Replace system phrases with inclusive, companion-like language
  let finalArrival = replaceSystemPhrases(arrivalSpoken, language);
  let finalLookAt = replaceSystemPhrases(lookAtSpoken, language);
  let finalContext = replaceSystemPhrases(contextSpoken, language);
  let finalTransition = replaceSystemPhrases(transitionSpoken, language);
  let finalWalking = replaceSystemPhrases(walkingSpoken, language);
  let finalDeeper = deeperSpoken ? replaceSystemPhrases(deeperSpoken, language) : undefined;

  // INSTITUTIONAL AUTHORITY GUARD
  // Strip any phrases that imply museum endorsement or impersonate staff.
  // This runs on ALL content before it reaches the visitor's ears.
  finalArrival = stripImpliedAuthority(finalArrival);
  finalLookAt = stripImpliedAuthority(finalLookAt);
  finalContext = stripImpliedAuthority(finalContext);
  if (finalDeeper) finalDeeper = stripImpliedAuthority(finalDeeper);
  
  // Add appreciation at certain stops (roughly every 3-4 stops)
  if (shouldAddAppreciation(stopIndex, totalStops) || data.isHighlight) {
    const appreciation = getAppreciationPhrase(language);
    // Insert appreciation after the lookAt segment
    finalLookAt = `${finalLookAt} ${appreciation}`;
  }
  
  // Add personal touch to context for highlights
  if (data.isHighlight) {
    finalContext = addPersonalTouch(finalContext, language, "warm");
  } else if (Math.random() < 0.25) {
    // Random personal touch on some stops
    finalContext = addPersonalTouch(finalContext, language, "subtle");
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // MASTERPIECE: PRESENT-DAY RESONANCE
  // ═══════════════════════════════════════════════════════════════════════════
  // For masterpiece climax stops, append WHY THIS PIECE MATTERS NOW after the
  // main context. This is the emotional capstone — not a history lesson, but
  // a reflection on why this piece still moves people centuries later.
  // ═══════════════════════════════════════════════════════════════════════════
  if (data.isMasterpieceClimax && data.masterpieceResonance) {
    const resonanceIntro: Record<Language, string[]> = {
      en: [
        "But here's why this really matters.",
        "Now, here's what I want you to take away from this.",
        "But beyond the history, think about this.",
      ],
      es: [
        "Pero esto es lo que realmente importa.",
        "Ahora, esto es lo que quiero que te lleves de aquí.",
        "Pero más allá de la historia, piensa en esto.",
      ],
      he: [
        "אבל הנה למה זה באמת חשוב.",
        "עכשיו, הנה מה שאני רוצה שתיקח מפה.",
        "אבל מעבר להיסטוריה, חשוב על זה.",
      ],
    };
    const intro = randomFrom(langFb(resonanceIntro, language));
    finalContext = `${finalContext} ${intro} ${data.masterpieceResonance}`;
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
 * Generate a walking direction based on section hints (spatial, embodied).
 * 
 * GROUNDING RULE: This function MUST NOT fabricate specific directions
 * (left, right, straight) from section names alone. A section named
 * "East Wing" does not mean "turn right" — that depends on the physical
 * layout. Only use verified walkingDirections from museum data for
 * specific directions. Without verified data, use non-directional cues.
 * 
 * @param verifiedDirection - Pre-fetched walking direction from museum data (if available)
 */
function generateWalkingDirection(sectionName: string, floor?: string, language: Language = "en", verifiedDirection?: string, sourceFloor?: string, stopIndex: number = 0): string {
  if (verifiedDirection) {
    return verifiedDirection;
  }

  const templates = langFb(WALKING_TEMPLATES, language);
  
  // Floor changes are safe to infer — they require stairs/elevator regardless of layout.
  if (floor && sourceFloor && floor !== sourceFloor) {
    const destNum = extractFloorNum(floor);
    const srcNum = extractFloorNum(sourceFloor);
    if (destNum !== null && srcNum !== null) {
      return destNum > srcNum
        ? templates.stairs[stopIndex % templates.stairs.length]
        : templates.stairsDown[stopIndex % templates.stairsDown.length];
    }
    return templates.stairs[stopIndex % templates.stairs.length];
  }
  
  if (floor && !sourceFloor && (floor.includes("2") || floor.includes("upper") || floor.includes("second"))) {
    return templates.stairs[stopIndex % templates.stairs.length];
  }
  
  // Use stop-index-based selection to guarantee no repeats across sequential stops.
  return templates.nearby[stopIndex % templates.nearby.length];
}

/**
 * Extract numeric floor from a floor label string.
 * "2nd Floor" → 2, "Ground Floor" → 0, "Basement" → -1.
 */
function extractFloorNum(floor: string): number | null {
  const match = floor.match(/(\d+)/);
  if (match) return parseInt(match[1], 10);
  if (/ground|lobby|entrada|כניסה|rez/i.test(floor)) return 0;
  if (/basement|sótano|מרתף|sous-sol|lower/i.test(floor)) return -1;
  if (/upper/i.test(floor)) return 2;
  return null;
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
      en: { created: "was created", is: "is", notice: "Let your eyes trace the surface slowly — there are stories in the smallest choices." },
      es: { created: "fue creado", is: "es", notice: "Tómate tu tiempo para notar los detalles que llamen tu atención." },
      he: { created: "נוצר", is: "הוא", notice: "קח את הזמן שלך לשים לב לפרטים שמושכים את עינך." },
    };
    const ctx = langFb(shortContexts, language);
    return `${title} ${attribution ? `${ctx.created} ${attribution}. ` : `${ctx.is} `}${description} ${ctx.notice}`;
  }
  
  // For longer descriptions, take 2-4 sentences
  const deepContent = sentences.slice(0, Math.min(4, sentences.length)).join(" ");
  
  // Add a reflective ending based on vibe
  const langEndings = langFb(endings, language);
  const ending = randomFrom(langEndings[vibe] || langEndings.highlights);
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

/**
 * Spoken Script Generator
 * Transforms structured stop data into natural, human-like spoken scripts
 * Includes anti-hallucination guardrails for low-confidence content
 * Supports multiple languages
 */

import type { VoicePacing } from "./voice-config";
import type { ProvenanceInfo, DataProvenance } from "@/types/tour";
import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";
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
export const GUIDE_PRESENCE_INTROS: FullLanguageRecord<{
  first: string[];
  middle: string[];
  late: string[];
  final: string[];
}> = langRecord({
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
  fr: {
    first: [
      "Bien. C'est parti.",
      "Prêt ? Commençons.",
      "Très bien, voici la première.",
    ],
    middle: [
      "Maintenant.",
      "Bien.",
      "La suivante.",
      "Celle-ci.",
      "Prêt pour celle-ci ?",
      "C'est parti.",
      "Celle-ci est bien.",
      "D'accord.",
    ],
    late: [
      "On y est presque, encore quelques-unes.",
      "Plus que deux ou trois.",
      "Restez avec moi.",
      "C'est parti.",
    ],
    final: [
      "La dernière.",
      "Encore une, et c'est fini.",
      "Voilà comment on termine.",
    ],
  },
  de: {
    first: [
      "Gut. Los geht's.",
      "Bereit? Fangen wir an.",
      "Also gut, hier ist das erste.",
    ],
    middle: [
      "Jetzt.",
      "Also.",
      "Das nächste.",
      "Okay, dieses hier.",
      "Bereit dafür?",
      "Weiter geht's.",
      "Das hier ist gut.",
      "Okay.",
    ],
    late: [
      "Fast geschafft, nur noch ein paar.",
      "Nur noch ein paar.",
      "Bleiben Sie bei mir.",
      "Weiter geht's.",
    ],
    final: [
      "Das letzte.",
      "Noch eins, dann sind wir fertig.",
      "So enden wir.",
    ],
  },
  zh: {
    first: [
      "好，我们开始吧。",
      "准备好了吗？开始吧。",
      "好的，这是第一件。",
    ],
    middle: [
      "现在。",
      "好的。",
      "下一件。",
      "看看这件。",
      "准备好了吗？",
      "继续吧。",
      "这件很不错。",
      "好。",
    ],
    late: [
      "快到了，还有几件。",
      "还有几件。",
      "跟紧我。",
      "继续吧。",
    ],
    final: [
      "最后一件。",
      "再看一件就结束了。",
      "这是我们的结束。",
    ],
  },
  ja: {
    first: [
      "さあ、始めましょう。",
      "準備はいいですか？始めます。",
      "では、最初の作品です。",
    ],
    middle: [
      "では。",
      "さて。",
      "次の作品です。",
      "こちらをご覧ください。",
      "準備はいいですか？",
      "行きましょう。",
      "これはいい作品です。",
      "では。",
    ],
    late: [
      "もう少しです、あと数点。",
      "あと少しです。",
      "もう少しお付き合いください。",
      "行きましょう。",
    ],
    final: [
      "最後の一点です。",
      "あともう一つで終わりです。",
      "こうして締めくくりましょう。",
    ],
  },
  ar: {
    first: [
      "حسناً، هيا بنا.",
      "مستعدون؟ لنبدأ.",
      "طيب، هذه هي الأولى.",
    ],
    middle: [
      "الآن.",
      "حسناً.",
      "التالية.",
      "هذه.",
      "مستعد لهذه؟",
      "هيا بنا.",
      "هذه جميلة.",
      "طيب.",
    ],
    late: [
      "اقتربنا، بقي القليل.",
      "بقي عدد قليل فقط.",
      "ابقَ معي.",
      "هيا بنا.",
    ],
    final: [
      "الأخيرة.",
      "واحدة أخيرة ثم ننتهي.",
      "هكذا ننتهي.",
    ],
  },
});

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
const OPENERS: FullLanguageRecord<{
  firstStop: string[];
  highlights: string[];
  deep: string[];
  chill: string[];
  transition: string[];
}> = langRecord({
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
  fr: {
    firstStop: [
      "Bienvenue ! Je suis ravi de vous avoir. Commençons par",
      "Très bien, allons-y. Venez avec moi — je veux vous montrer",
      "Ravi de vous accueillir ! Restez ici avec moi. Notre premier arrêt est",
      "Bienvenue. J'attendais ce moment. Commençons par",
    ],
    highlights: [
      "Restez ici avec moi. Voici",
      "Venez regarder ceci avec moi —",
      "Juste ici. Je veux que vous voyiez",
      "Laissez-moi vous montrer quelque chose. Voici",
      "C'est ce que je voulais vous montrer —",
    ],
    deep: [
      "Ralentissons ici. Je veux prendre le temps avec",
      "Bien, voilà le meilleur. Restez avec moi.",
      "Celle-ci est spéciale pour moi. Laissez-moi vous dire pourquoi.",
      "Respirez avec moi ici. Cela mérite notre attention.",
    ],
    chill: [
      "Oh, j'adore celle-ci. Venez voir —",
      "Regardez ceci avec moi —",
      "C'est l'une de mes préférées.",
      "C'est magnifique. Laissez-moi vous montrer.",
    ],
    transition: [
      "Prêt ? Laissez-moi vous emmener vers",
      "Venez par ici. Je veux vous montrer",
      "Notre prochain arrêt est juste ici —",
      "Marchez avec moi. Il y a quelque chose que je veux que vous voyiez.",
    ],
  },
  de: {
    firstStop: [
      "Willkommen! Ich freue mich, dass Sie hier sind. Lassen Sie mich Ihnen zuerst zeigen",
      "Gut, fangen wir an. Kommen Sie mit — ich möchte Ihnen zeigen",
      "Schön, dass Sie da sind! Stellen Sie sich hier neben mich. Unser erster Stopp ist",
      "Willkommen. Ich habe mich darauf gefreut. Beginnen wir mit",
    ],
    highlights: [
      "Stehen Sie hier bei mir. Das ist",
      "Kommen Sie und schauen Sie sich das an —",
      "Genau hier. Ich möchte, dass Sie das sehen",
      "Lassen Sie mich Ihnen etwas zeigen. Das ist",
      "Das wollte ich Ihnen zeigen —",
    ],
    deep: [
      "Lassen Sie uns hier langsamer werden. Ich möchte Zeit verbringen mit",
      "Okay, jetzt wird es richtig gut. Bleiben Sie bei mir.",
      "Dieses Werk ist mir besonders wichtig. Lassen Sie mich Ihnen sagen, warum.",
      "Atmen Sie hier mit mir durch. Das verdient unsere Aufmerksamkeit.",
    ],
    chill: [
      "Oh, ich liebe dieses Werk. Kommen Sie, schauen Sie —",
      "Schauen Sie sich das mit mir an —",
      "Das ist eines meiner Lieblingsstücke.",
      "Das ist wunderschön. Lassen Sie mich es Ihnen zeigen.",
    ],
    transition: [
      "Bereit? Lassen Sie mich Sie zu",
      "Kommen Sie mit mir hierher. Ich möchte Ihnen zeigen",
      "Unser nächster Stopp ist gleich hier —",
      "Gehen Sie mit mir. Es gibt etwas, das ich Ihnen zeigen möchte.",
    ],
  },
  zh: {
    firstStop: [
      "欢迎！很高兴你来了。让我先带你看",
      "好的，我们开始吧。跟我来——我想让你看看",
      "很高兴你加入！站在我旁边。我们的第一站是",
      "欢迎。我一直在期待这一刻。让我们从这里开始",
    ],
    highlights: [
      "站在我旁边。这是",
      "过来和我一起看看——",
      "就在这里。我想让你看到",
      "让我给你看点东西。这是",
      "这就是我想给你看的——",
    ],
    deep: [
      "让我们在这里慢下来。我想花点时间看",
      "好了，精彩的来了。跟紧我。",
      "这件对我来说很特别。让我告诉你为什么。",
      "在这里深呼吸。这值得我们细细品味。",
    ],
    chill: [
      "哦，我喜欢这件。过来看看——",
      "和我一起看看这件——",
      "这是我最喜欢的之一。",
      "这太美了。让我带你看。",
    ],
    transition: [
      "准备好了吗？跟我走",
      "跟我到这边来。我想给你看看",
      "我们的下一站就在这里——",
      "跟我走。有样东西我想让你看看。",
    ],
  },
  ja: {
    firstStop: [
      "ようこそ！ご参加いただき嬉しいです。まずはこちらをお見せしましょう",
      "さあ、始めましょう。こちらへどうぞ——お見せしたいものがあります",
      "お越しいただきありがとうございます！私のそばに立ってください。最初のストップは",
      "ようこそ。この瞬間を楽しみにしていました。では、こちらから始めましょう",
    ],
    highlights: [
      "ここに立ってください。こちらは",
      "一緒にこちらを見てみましょう——",
      "ちょうどここです。ぜひ見ていただきたい",
      "お見せしたいものがあります。こちらは",
      "これがお見せしたかったものです——",
    ],
    deep: [
      "ここで少しゆっくりしましょう。じっくり見たいのは",
      "さあ、ここからが本番です。ついてきてください。",
      "この作品は私にとって特別です。その理由をお話ししましょう。",
      "ここで一息つきましょう。この作品はじっくりと味わう価値があります。",
    ],
    chill: [
      "ああ、この作品が大好きです。こちらをどうぞ——",
      "一緒にこちらを見てみましょう——",
      "お気に入りの一つです。",
      "素晴らしいですね。お見せしましょう。",
    ],
    transition: [
      "準備はいいですか？次はこちらへ",
      "こちらへどうぞ。お見せしたいものがあります",
      "次のストップはすぐそこです——",
      "一緒に歩きましょう。見ていただきたいものがあります。",
    ],
  },
  ar: {
    firstStop: [
      "أهلاً! سعيد بوجودكم هنا. دعوني أبدأ بإراءتكم",
      "حسناً، لنبدأ. تعالوا معي — أريد أن أريكم",
      "سعيد بانضمامكم! قفوا هنا بجانبي. محطتنا الأولى هي",
      "أهلاً. كنت أنتظر هذه اللحظة. لنبدأ بـ",
    ],
    highlights: [
      "قفوا هنا معي. هذا",
      "تعالوا انظروا إلى هذا معي —",
      "هنا تحديداً. أريدكم أن تروا",
      "دعوني أريكم شيئاً. هذا",
      "هذا ما أردت أن أريكم —",
    ],
    deep: [
      "لنبطئ قليلاً هنا. أريد قضاء وقت مع",
      "حسناً، هنا يبدأ الجزء الجميل. ابقوا معي.",
      "هذه خاصة بالنسبة لي. دعوني أخبركم لماذا.",
      "خذوا نفساً معي هنا. هذا يستحق انتباهنا.",
    ],
    chill: [
      "أوه، أحب هذه. تعالوا انظروا —",
      "انظروا إلى هذا معي —",
      "هذه من المفضلة لديّ.",
      "هذا رائع. دعوني أريكم.",
    ],
    transition: [
      "مستعدون؟ دعوني آخذكم إلى",
      "تعالوا معي من هنا. أريد أن أريكم",
      "محطتنا التالية هنا تماماً —",
      "امشوا معي. هناك شيء أريدكم أن تروه.",
    ],
  },
});

/**
 * Spatial arrival phrases (embodied, like standing together)
 */
const ARRIVAL_PHRASES: FullLanguageRecord<string[]> = langRecord({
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
  fr: [
    "Arrêtez-vous. Nous y sommes.",
    "Faisons une pause.",
    "Ralentissez. Voici notre prochain arrêt.",
    "Nous y sommes. Prenez un moment.",
    "Arrêtez de marcher. Celle-ci vaut le détour.",
  ],
  de: [
    "Halt. Wir sind da.",
    "Lassen Sie uns einen Moment innehalten.",
    "Langsamer. Das ist unser nächster Stopp.",
    "Wir sind hier. Nehmen Sie sich einen Moment.",
    "Bleiben Sie stehen. Das hier lohnt sich.",
  ],
  zh: [
    "好，停一下。我们到了下一件。",
    "让我们停一下。",
    "慢下来。这是我们的下一站。",
    "到了。花点时间看看。",
    "停下来。这件值得你花时间。",
  ],
  ja: [
    "はい、止まってください。次の作品です。",
    "少し立ち止まりましょう。",
    "ゆっくりどうぞ。次のストップです。",
    "到着しました。少しお時間を。",
    "足を止めてください。これは見る価値がありますよ。",
  ],
  ar: [
    "توقف. وصلنا إلى التالية.",
    "لنتوقف للحظة.",
    "تمهّل. هذه محطتنا التالية.",
    "وصلنا. خذ لحظة.",
    "توقف عن المشي. هذه تستحق وقتك.",
  ],
});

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
const LOOK_AT_PHRASES: FullLanguageRecord<string[]> = langRecord({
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
  fr: [
    "Juste ici —",
    "Droit devant vous —",
    "Au-dessus de vous —",
    "Juste en face de vous —",
    "Ici sur le mur —",
    "Regardez —",
    "Voyez ceci —",
  ],
  de: [
    "Genau hier —",
    "Direkt vor Ihnen —",
    "Über Ihnen —",
    "Direkt vor Ihnen —",
    "Hier an der Wand —",
    "Schauen Sie —",
    "Sehen Sie das —",
  ],
  zh: [
    "就在这里——",
    "在你正前方——",
    "在你上方——",
    "就在你面前——",
    "在墙上——",
    "看这里——",
    "看看这个——",
  ],
  ja: [
    "ここです——",
    "正面をご覧ください——",
    "上をご覧ください——",
    "目の前にあります——",
    "壁にあります——",
    "ご覧ください——",
    "こちらを——",
  ],
  ar: [
    "هنا تحديداً —",
    "أمامكم مباشرة —",
    "فوقكم —",
    "أمامكم مباشرة —",
    "هنا على الجدار —",
    "انظروا —",
    "شاهدوا هذا —",
  ],
});

/**
 * Spatial transition phrases (moving together)
 * FIRST-PERSON GUIDE VOICE: Walking alongside the visitor
 */
const TRANSITION_PHRASES: FullLanguageRecord<string[]> = langRecord({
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
  fr: [
    "Par ici.",
    "Venez par ici.",
    "Continuons.",
    "Marchez avec moi.",
    "Juste par ici.",
    "Prêt ? Par ici.",
  ],
  de: [
    "Hier entlang.",
    "Kommen Sie mit.",
    "Gehen wir weiter.",
    "Gehen Sie mit mir.",
    "Gleich hier drüben.",
    "Bereit? Hier entlang.",
  ],
  zh: [
    "这边走。",
    "跟我来。",
    "继续走吧。",
    "跟我走。",
    "就在这边。",
    "准备好了吗？这边走。",
  ],
  ja: [
    "こちらです。",
    "こちらへどうぞ。",
    "続けましょう。",
    "一緒に歩きましょう。",
    "すぐそこです。",
    "準備はいいですか？こちらです。",
  ],
  ar: [
    "من هنا.",
    "تعالوا من هنا.",
    "لنكمل.",
    "امشوا معي.",
    "هنا تماماً.",
    "مستعدون؟ من هنا.",
  ],
});

/**
 * Walking direction templates (spatial, embodied)
 */
const WALKING_TEMPLATES: FullLanguageRecord<{
  straight: string[];
  left: string[];
  right: string[];
  stairs: string[];
  stairsDown: string[];
  nearby: string[];
  backtrack: string[];
  skipAhead: string[];
}> = langRecord({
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
  fr: {
    straight: [
      "Allons tout droit. Vous le verrez juste devant.",
      "Continuez tout droit avec moi, on y est presque.",
      "Continuez à marcher, je suis juste à côté de vous.",
    ],
    left: [
      "Tournez à gauche avec moi, par ici.",
      "Prenons à gauche ici, venez.",
      "Tournez à gauche, je vous guide.",
    ],
    right: [
      "Tournez à droite, c'est juste devant.",
      "Allons à droite ici, suivez-moi.",
      "Tournez à droite avec moi, c'est par là.",
    ],
    stairs: [
      "Montons les escaliers ensemble.",
      "Venez avec moi dans les escaliers.",
      "Montons d'un étage, je suis avec vous.",
    ],
    stairsDown: [
      "Descendons les escaliers ensemble.",
      "Venez avec moi, on descend d'un étage.",
      "Descendons d'un étage, je suis avec vous.",
    ],
    nearby: [
      "Quelques pas en avant, même mur.",
      "Restez dans cette salle. C'est tout près.",
      "Ne vous éloignez pas. Tournez un peu et vous le verrez.",
      "C'est juste à côté de nous.",
      "On n'a presque pas besoin de bouger.",
      "Restez ici avec moi. Regardez par ici.",
      "Juste au coin de là où nous sommes.",
      "Par ici — je veux vous montrer quelque chose.",
      "Faites quelques pas avec moi, c'est tout près.",
    ],
    backtrack: [
      "Retournons sur nos pas.",
      "On revient en arrière — suivez-moi.",
      "Revenons. Je veux que vous revoyiez ceci.",
    ],
    skipAhead: [
      "On avance un peu. Marchez avec moi.",
      "Sautons un peu — il y a quelque chose que je veux vous montrer.",
      "On va avancer de quelques arrêts. Restez avec moi.",
    ],
  },
  de: {
    straight: [
      "Gehen wir geradeaus. Sie werden es gleich sehen.",
      "Weiter geradeaus, wir sind fast da.",
      "Gehen Sie weiter, ich bin bei Ihnen.",
    ],
    left: [
      "Biegen Sie mit mir links ab.",
      "Nehmen wir hier links, kommen Sie.",
      "Links abbiegen, ich führe Sie.",
    ],
    right: [
      "Biegen Sie rechts ab, es ist gleich da.",
      "Gehen wir hier rechts, folgen Sie mir.",
      "Rechts abbiegen, hier entlang.",
    ],
    stairs: [
      "Gehen wir zusammen die Treppe hoch.",
      "Kommen Sie mit mir die Treppe hoch.",
      "Ein Stockwerk höher, ich bin bei Ihnen.",
    ],
    stairsDown: [
      "Gehen wir zusammen die Treppe runter.",
      "Kommen Sie mit, wir gehen eine Etage runter.",
      "Ein Stockwerk tiefer, ich bin bei Ihnen.",
    ],
    nearby: [
      "Ein paar Schritte weiter, gleiche Wand.",
      "Bleiben Sie in diesem Raum. Es ist ganz nah.",
      "Gehen Sie nicht weit. Drehen Sie sich leicht und Sie sehen es.",
      "Es ist direkt neben uns.",
      "Wir müssen kaum einen Schritt machen.",
      "Bleiben Sie hier bei mir. Schauen Sie hierhin.",
      "Gleich um die Ecke von hier.",
      "Kommen Sie hierher — ich möchte Ihnen etwas zeigen.",
      "Machen Sie ein paar Schritte mit mir, es ist nah.",
    ],
    backtrack: [
      "Gehen wir den Weg zurück.",
      "Wir gehen unsere Schritte zurück — folgen Sie mir.",
      "Gehen wir zurück. Ich möchte, dass Sie das noch einmal sehen.",
    ],
    skipAhead: [
      "Wir überspringen ein Stück. Gehen Sie mit mir.",
      "Springen wir voraus — es gibt etwas, das ich Ihnen zeigen möchte.",
      "Wir gehen ein paar Stationen weiter. Bleiben Sie bei mir.",
    ],
  },
});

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
const LOW_CONFIDENCE_DISCLAIMERS: FullLanguageRecord<string[]> = langRecord({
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
  fr: [
    "Je ne suis pas tout à fait sûr — voici ce que les sources publiques suggèrent.",
    "D'après ce que j'ai rassemblé, mais vous voudrez peut-être vérifier avec le personnel du musée.",
    "Je dois mentionner que ceci est basé sur des connaissances générales, pas sur des données vérifiées du musée.",
  ],
  de: [
    "Da bin ich mir nicht ganz sicher — das sagen öffentliche Quellen.",
    "Nach dem, was ich zusammengetragen habe, aber Sie sollten es beim Museumspersonal überprüfen.",
    "Ich muss erwähnen, dass dies auf allgemeinem Wissen basiert, nicht auf verifizierten Museumsdaten.",
  ],
  zh: [
    "我不完全确定——以下是公开资料的说法。",
    "根据我收集到的信息，不过你可能想向博物馆工作人员确认。",
    "我应该说明这是基于一般知识，不是博物馆验证过的数据。",
  ],
  ja: [
    "完全には確信が持てませんが、公開情報ではこう言われています。",
    "私が集めた情報に基づいていますが、美術館スタッフにご確認いただくのもよいでしょう。",
    "これは一般的な知識に基づくもので、美術館の検証済みデータではないことをお伝えしておきます。",
  ],
  ar: [
    "لست متأكداً تماماً — هذا ما تشير إليه المصادر العامة.",
    "بناءً على ما جمعته، لكن قد ترغب في التحقق مع موظفي المتحف.",
    "يجب أن أذكر أن هذا مبني على معرفة عامة، وليس بيانات موثّقة من المتحف.",
  ],
});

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
  
  const prefixes: FullLanguageRecord<string> = langRecord({
    en: "Looking at this piece, you'll notice",
    es: "Al observar esta pieza, notarás",
    he: "כשמסתכלים על היצירה הזו, תבחינו",
    fr: "En regardant cette pièce, vous remarquerez",
    de: "Wenn Sie dieses Stück betrachten, werden Sie bemerken",
    zh: "仔细看这件作品，你会注意到",
    ja: "この作品を見ると、気づくのは",
    ar: "عند النظر إلى هذه القطعة، ستلاحظ",
  });
  
  return `${getLocalizedTemplate(prefixes, language)} ${visualSentence.toLowerCase().trim()}`;
}

/**
 * Generate a fallback "why it exists" from title and description
 */
function generateFallbackWhyItExists(title: string, description: string, language: Language): string {
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `The full story of why ${title} was made isn't entirely known. What we can say is that it was deliberately created — someone chose to bring this into the world.`,
      `The circumstances behind this work's creation aren't fully documented. But the fact that it exists tells us someone had a reason to make it.`,
    ],
    es: [
      `La historia completa de por qué se hizo ${title} no se conoce del todo. Lo que podemos decir es que fue creado deliberadamente.`,
      `Las circunstancias detrás de la creación de esta obra no están completamente documentadas. Pero el hecho de que exista nos dice que alguien tuvo una razón para hacerla.`,
    ],
    he: [
      `הסיפור המלא מאחורי יצירת ${title} אינו ידוע במלואו. מה שאפשר לומר הוא שזה נוצר בכוונה — מישהו בחר להביא את זה לעולם.`,
      `הנסיבות מאחורי יצירת העבודה הזו אינן מתועדות במלואן. אבל העובדה שזה קיים אומרת לנו שמישהו מצא סיבה ליצור אותה.`,
    ],
    fr: [
      `L'histoire complète de la création de ${title} n'est pas entièrement connue. Ce que l'on peut dire, c'est que c'était un acte délibéré.`,
      `Les circonstances de la création de cette œuvre ne sont pas entièrement documentées. Mais le fait qu'elle existe nous dit que quelqu'un avait une raison de la créer.`,
    ],
    de: [
      `Die vollständige Geschichte der Entstehung von ${title} ist nicht gänzlich bekannt. Wir können aber sagen, dass es bewusst geschaffen wurde.`,
      `Die Umstände der Entstehung dieses Werkes sind nicht vollständig dokumentiert. Aber die Tatsache, dass es existiert, sagt uns, dass jemand einen Grund hatte, es zu schaffen.`,
    ],
    zh: [
      `${title}为何被创作的完整故事并不完全清楚。但可以说的是，这是一件刻意创作的作品——有人选择将它带到世间。`,
      `这件作品创作背后的情况没有完整记录。但它存在的事实告诉我们，有人有理由创作它。`,
    ],
    ja: [
      `${title}がなぜ作られたかの全容は完全にはわかっていません。確かなのは、これは意図的に創られたということです。`,
      `この作品が生まれた経緯は完全には記録されていません。しかし、存在するという事実が、誰かがそれを作る理由を持っていたことを物語っています。`,
    ],
    ar: [
      `القصة الكاملة لسبب صنع ${title} ليست معروفة بالكامل. ما يمكننا قوله هو أنه تم إنشاؤه عمداً.`,
      `الظروف وراء إنشاء هذا العمل غير موثقة بالكامل. لكن حقيقة وجوده تخبرنا أن شخصاً ما كان لديه سبب لصنعه.`,
    ],
  });
  
  const options = getLocalizedTemplate(templates, language);
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Generate a fallback "why it survived" narrative
 */
function generateFallbackWhyItSurvived(title: string, language: Language): string {
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `The fact that this is still here isn't something to take for granted. Many works from the same period were lost to time, conflict, or neglect.`,
      `Its survival likely involved some combination of deliberate preservation and fortunate circumstances — though the specifics aren't always documented.`,
    ],
    es: [
      `El hecho de que esto siga aquí no es algo que se deba dar por sentado. Muchas obras del mismo período se perdieron por el tiempo, conflictos o descuido.`,
      `Su supervivencia probablemente involucró alguna combinación de preservación deliberada y circunstancias afortunadas — aunque los detalles no siempre están documentados.`,
    ],
    he: [
      `העובדה שזה עדיין כאן היא לא מובנת מאליה. עבודות רבות מאותה תקופה אבדו בגלל הזמן, סכסוכים או הזנחה.`,
      `ההישרדות שלה ככל הנראה כללה שילוב כלשהו של שימור מכוון ונסיבות מזל — אם כי הפרטים לא תמיד מתועדים.`,
    ],
    fr: [
      `Le fait que ceci soit encore ici n'est pas à prendre pour acquis. De nombreuses œuvres de la même période ont été perdues.`,
      `Sa survie a probablement impliqué une combinaison de préservation délibérée et de circonstances favorables.`,
    ],
    de: [
      `Dass dieses Werk noch erhalten ist, ist keineswegs selbstverständlich. Viele Werke derselben Epoche gingen durch Zeit, Konflikte oder Vernachlässigung verloren.`,
      `Sein Überleben verdankt es wahrscheinlich einer Mischung aus bewusster Bewahrung und glücklichen Umständen.`,
    ],
    zh: [
      `这件作品依然存在并非理所当然。同时期的许多作品已因时间、冲突或疏忽而失散。`,
      `它的存留可能源于有意保存和幸运因素的结合——尽管具体细节并不总是有记录的。`,
    ],
    ja: [
      `この作品が今もここにあることは、決して当たり前ではありません。同時代の多くの作品は失われてしまいました。`,
      `その存続には、意図的な保存と幸運な状況の組み合わせがあったのでしょう。`,
    ],
    ar: [
      `حقيقة أن هذا لا يزال هنا ليست أمراً مسلّماً به. فقد العديد من الأعمال من نفس الفترة بسبب الزمن أو الصراعات أو الإهمال.`,
      `بقاؤه على الأرجح تضمّن مزيجاً من الحفظ المتعمّد والظروف المواتية.`,
    ],
  });
  
  const options = getLocalizedTemplate(templates, language);
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Generate a fallback "why it is here" (in this museum)
 */
function generateFallbackWhyItIsHere(title: string, museumName: string, language: Language): string {
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `How this work came to be part of ${museumName}'s collection is a story in itself — one that involves decisions by collectors, donors, and the museum over time.`,
      `Its presence at ${museumName} reflects the museum's collecting history. The specific path it took to arrive here may involve donations, acquisitions, or transfers.`,
    ],
    es: [
      `Cómo esta obra llegó a formar parte de la colección de ${museumName} es una historia en sí misma — una que involucra decisiones de coleccionistas, donantes y el museo a lo largo del tiempo.`,
      `Su presencia en ${museumName} refleja la historia de la colección del museo. El camino específico que tomó para llegar aquí puede involucrar donaciones, adquisiciones o transferencias.`,
    ],
    he: [
      `איך העבודה הזו הגיעה להיות חלק מהאוסף של ${museumName} זה סיפור בפני עצמו — כזה שכולל החלטות של אספנים, תורמים והמוזיאון לאורך זמן.`,
      `נוכחותה ב${museumName} משקפת את היסטוריית האיסוף של המוזיאון. הנתיב הספציפי שהיא עברה כדי להגיע לכאן עשוי לכלול תרומות, רכישות או העברות.`,
    ],
    fr: [
      `Comment cette œuvre est devenue partie de la collection de ${museumName} est une histoire en soi — une histoire de collectionneurs, donateurs et du musée au fil du temps.`,
      `Sa présence à ${museumName} reflète l'histoire de la collection du musée.`,
    ],
    de: [
      `Wie dieses Werk in die Sammlung von ${museumName} gelangte, ist eine Geschichte für sich — eine, die Sammler, Spender und das Museum über die Zeit einbezieht.`,
      `Seine Präsenz im ${museumName} spiegelt die Sammlungsgeschichte des Museums wider.`,
    ],
    zh: [
      `这件作品如何成为${museumName}收藏的一部分，本身就是一个故事——涉及收藏家、捐赠者和博物馆多年来的决定。`,
      `它在${museumName}的存在反映了博物馆的收藏历史。`,
    ],
    ja: [
      `この作品がどのようにして${museumName}のコレクションの一部になったかは、それ自体が物語です。`,
      `${museumName}にあるという事実は、美術館の収集の歴史を反映しています。`,
    ],
    ar: [
      `كيف أصبح هذا العمل جزءاً من مجموعة ${museumName} هو قصة بحد ذاتها — تتضمن قرارات جامعي الأعمال والمتبرعين والمتحف عبر الزمن.`,
      `وجوده في ${museumName} يعكس تاريخ مقتنيات المتحف.`,
    ],
  });
  
  const options = getLocalizedTemplate(templates, language);
  return options[Math.floor(Math.random() * options.length)];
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
  const templates: FullLanguageRecord<string[]> = langRecord({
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
    fr: [
      `Regardez autour de vous en marchant — il y a toujours quelque chose à voir entre les arrêts.`,
      `Ne vous pressez pas ici. Les pièces les plus discrètes sont parfois les meilleures.`,
      `Ouvrez l'œil. Vous pourriez remarquer quelque chose d'inattendu.`,
    ],
    de: [
      `Schauen Sie sich um, während wir gehen — zwischen den Stopps gibt es immer etwas Sehenswertes.`,
      `Hetzen Sie nicht. Manchmal sind die stilleren Werke die besten.`,
      `Halten Sie die Augen offen. Vielleicht entdecken Sie etwas Überraschendes.`,
    ],
    zh: [
      `走的时候看看周围——站点之间也总有值得一看的东西。`,
      `别急着走。博物馆里有些安静的作品反而是最好的。`,
      `看看周围。你可能会发现一些意想不到的东西。`,
    ],
    ja: [
      `歩きながら周りを見てください——ストップの間にも見る価値のあるものがあります。`,
      `急がないでください。静かな作品の中に最高のものがあることもあります。`,
      `周りを見てみてください。思わぬ発見があるかもしれません。`,
    ],
    ar: [
      `انظروا حولكم ونحن نمشي — هناك دائماً ما يستحق المشاهدة بين المحطات.`,
      `لا تتعجلوا هنا. بعض القطع الهادئة في المتحف هي الأفضل.`,
      `ابقوا منتبهين. قد تلاحظون شيئاً يفاجئكم.`,
    ],
  });

  const options = getLocalizedTemplate(templates, language);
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

  const templates: FullLanguageRecord<string> = langRecord({
    en: [
      isFirstTimer
        ? `Welcome. You're standing in ${entranceName}. ${entranceDescription} Take a moment to look around — this is where your visit begins.`
        : `Here we are — ${entranceName}. ${entranceDescription}`,
      `${museumName} ${museumCharacter}`,
      `Today we have ${totalStops} stops ahead of us, about ${estimatedMinutes} minutes together. ${tourStoryPreview}`,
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

    fr: [
      isFirstTimer
        ? `Bienvenue. Vous êtes dans ${entranceName}. ${entranceDescription} Prenez un moment pour regarder autour — c'est ici que votre visite commence.`
        : `Nous y voilà — ${entranceName}. ${entranceDescription}`,
      `${museumName} ${museumCharacter}`,
      `Aujourd'hui, nous avons ${totalStops} arrêts devant nous, environ ${estimatedMinutes} minutes ensemble. ${tourStoryPreview}`,
      `Commençons.`,
    ].join(" "),

    de: [
      isFirstTimer
        ? `Willkommen. Sie stehen in ${entranceName}. ${entranceDescription} Nehmen Sie sich einen Moment, um sich umzuschauen — hier beginnt Ihr Besuch.`
        : `Hier sind wir — ${entranceName}. ${entranceDescription}`,
      `${museumName} ${museumCharacter}`,
      `Heute haben wir ${totalStops} Stationen vor uns, etwa ${estimatedMinutes} Minuten zusammen. ${tourStoryPreview}`,
      `Fangen wir an.`,
    ].join(" "),

    zh: [
      isFirstTimer
        ? `欢迎。您现在站在${entranceName}。${entranceDescription}花点时间环顾四周——这里是您参观的起点。`
        : `我们到了——${entranceName}。${entranceDescription}`,
      `${museumName} ${museumCharacter}`,
      `今天我们有${totalStops}个站点，大约${estimatedMinutes}分钟的旅程。${tourStoryPreview}`,
      `让我们开始吧。`,
    ].join(" "),

    ja: [
      isFirstTimer
        ? `ようこそ。ここは${entranceName}です。${entranceDescription}少し見渡してみてください——ここから見学が始まります。`
        : `着きました——${entranceName}。${entranceDescription}`,
      `${museumName} ${museumCharacter}`,
      `今日は${totalStops}のストップ、約${estimatedMinutes}分のツアーです。${tourStoryPreview}`,
      `では、始めましょう。`,
    ].join(" "),

    ar: [
      isFirstTimer
        ? `أهلاً. أنتم الآن في ${entranceName}. ${entranceDescription} خذوا لحظة للنظر حولكم — هنا تبدأ زيارتكم.`
        : `ها نحن هنا — ${entranceName}. ${entranceDescription}`,
      `${museumName} ${museumCharacter}`,
      `اليوم لدينا ${totalStops} محطات أمامنا، حوالي ${estimatedMinutes} دقيقة معاً. ${tourStoryPreview}`,
      `لنبدأ.`,
    ].join(" "),
  });

  return getLocalizedTemplate(templates, language);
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
  stopIndex: number = 0,
): string {
  const parts: string[] = [];

  // Attribution hedging
  if (artist && provenanceInfo) {
    if (provenanceInfo.confidence < 0.7) {
      const hedges = langRecord({
        en: `The attribution to ${artist} is not universally agreed upon. Some scholars have proposed alternative attributions, and the question remains open.`,
        es: `La atribuci\u00f3n a ${artist} no es universalmente aceptada. Algunos acad\u00e9micos han propuesto atribuciones alternativas, y la cuesti\u00f3n sigue abierta.`,
        he: `\u05d4\u05d9\u05d9\u05d7\u05d5\u05e1 \u05dc${artist} \u05d0\u05d9\u05e0\u05d5 \u05de\u05d5\u05e1\u05db\u05dd \u05e2\u05dc\u05d9\u05d5. \u05d7\u05d5\u05e7\u05e8\u05d9\u05dd \u05d0\u05d7\u05d3\u05d9\u05dd \u05d4\u05e6\u05d9\u05e2\u05d5 \u05d9\u05d9\u05d7\u05d5\u05e1\u05d9\u05dd \u05d7\u05dc\u05d5\u05e4\u05d9\u05d9\u05dd, \u05d5\u05d4\u05e9\u05d0\u05dc\u05d4 \u05e0\u05d5\u05ea\u05e8\u05d4 \u05e4\u05ea\u05d5\u05d7\u05d4.`,
      });
      parts.push(getLocalizedTemplate(hedges, language));
    } else {
      const attributions = langRecord({
        en: `This work is attributed to ${artist}${year ? `, dating to approximately ${year}` : ""}. The attribution is considered well-supported by current scholarship.`,
        es: `Esta obra se atribuye a ${artist}${year ? `, fechada aproximadamente en ${year}` : ""}. La atribuci\u00f3n est\u00e1 bien respaldada por la investigaci\u00f3n actual.`,
        he: `\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d6\u05d5 \u05de\u05d9\u05d5\u05d7\u05e1\u05ea \u05dc${artist}${year ? `, \u05de\u05ea\u05d5\u05d0\u05e8\u05db\u05ea \u05dc\u05e1\u05d1\u05d9\u05d1\u05d5\u05ea ${year}` : ""}. \u05d4\u05d9\u05d9\u05d7\u05d5\u05e1 \u05e0\u05d7\u05e9\u05d1 \u05de\u05d1\u05d5\u05e1\u05e1 \u05d4\u05d9\u05d8\u05d1 \u05e2\u05dc \u05d9\u05d3\u05d9 \u05d4\u05de\u05d7\u05e7\u05e8 \u05d4\u05e0\u05d5\u05db\u05d7\u05d9.`,
      });
      parts.push(getLocalizedTemplate(attributions, language));
    }
  }

  // Provenance note
  if (provenanceInfo?.note) {
    const sourceLabels = langRecord({
      en: "A note on provenance:",
      es: "Una nota sobre la procedencia:",
      he: "\u05d4\u05e2\u05e8\u05d4 \u05dc\u05d2\u05d1\u05d9 \u05de\u05e7\u05d5\u05e8:",
      fr: "Une note sur la provenance :",
      de: "Ein Hinweis zur Herkunft:",
      zh: "关于来历的注释：",
      ja: "来歴についての注記：",
      ar: "ملاحظة حول المصدر:",
    });
    parts.push(`${getLocalizedTemplate(sourceLabels, language)} ${provenanceInfo.note}`);
  }

  // Source reference
  if (provenanceInfo?.provenance) {
    const sourceDescriptions: Partial<Record<DataProvenance, FullLanguageRecord<string>>> = {
      "museum-verified": langRecord({
        en: "This information comes from the museum's own verified records.",
        es: "Esta informaci\u00f3n proviene de los registros verificados del propio museo.",
        he: "\u05de\u05d9\u05d3\u05e2 \u05d6\u05d4 \u05de\u05d2\u05d9\u05e2 \u05de\u05d4\u05e8\u05e9\u05d5\u05de\u05d5\u05ea \u05d4\u05de\u05d0\u05d5\u05de\u05ea\u05d5\u05ea \u05e9\u05dc \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df.",
      }),
      "curated-verified": langRecord({
        en: "This is drawn from curated scholarly sources, not the museum's own database.",
        es: "Esto se basa en fuentes acad\u00e9micas curadas, no en la base de datos del museo.",
        he: "\u05d6\u05d4 \u05de\u05d1\u05d5\u05e1\u05e1 \u05e2\u05dc \u05de\u05e7\u05d5\u05e8\u05d5\u05ea \u05d0\u05e7\u05d3\u05de\u05d9\u05d9\u05dd \u05de\u05d0\u05e6\u05e8\u05d9\u05dd, \u05dc\u05d0 \u05de\u05de\u05e1\u05d3 \u05d4\u05e0\u05ea\u05d5\u05e0\u05d9\u05dd \u05e9\u05dc \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df.",
      }),
    };
    const sourceDescription = sourceDescriptions[provenanceInfo.provenance];
    const desc = sourceDescription ? getLocalizedTemplate(sourceDescription, language) : undefined;
    if (desc) parts.push(desc);
  }

  // General uncertainty framing when no specific provenance
  if (parts.length === 0) {
    const generalHedges: FullLanguageRecord<string[]> = langRecord({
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
    });
    const hedgeSet = getLocalizedTemplate(generalHedges, language);
    // Add a general hedge every other stop
    if (stopIndex % 2 === 1 && hedgeSet.length > 0) {
      parts.push(hedgeSet[Math.floor(Math.random() * hedgeSet.length)]);
    }
  }

  return parts.join(" ");
}

// =============================================================================
// MODE-SPECIFIC TRANSITIONS
// =============================================================================

const MODE_TRANSITIONS: Partial<Record<SocialMode, FullLanguageRecord<string[]>>> = {
  date: langRecord({
    en: [
      "Walk with me... I want to show you both something.",
      "Ready to move on together?",
      "Take each other's hand — the next one's not far.",
      "Let's wander over to the next one, no rush.",
    ],
    es: [
      "Caminen conmigo... quiero mostrarles algo.",
      "¿Listos para seguir juntos?",
      "Tómense de la mano — la siguiente no está lejos.",
      "Vayamos a la siguiente, sin prisa.",
    ],
    he: [
      "לכו איתי... אני רוצה להראות לשניכם משהו.",
      "מוכנים להמשיך ביחד?",
      "תפסו ידיים — הבאה לא רחוקה.",
      "נטייל אל הבאה, בלי לחץ.",
    ],
    fr: ["Suivez-moi... j'ai quelque chose à vous montrer à tous les deux.", "Prêts à continuer ensemble ?", "Prenez-vous par la main — la prochaine n'est pas loin.", "Allons tranquillement vers la suivante."],
    de: ["Kommt mit... ich möchte euch beiden etwas zeigen.", "Bereit, zusammen weiterzugehen?", "Nehmt euch an der Hand — das nächste ist nicht weit.", "Schlendert mit mir zum nächsten, kein Stress."],
    zh: ["跟我走... 我想给你们俩看样东西。", "准备好一起往前走了吗？", "手牵手吧——下一件不远。", "我们慢慢走到下一件。"],
    ja: ["一緒に来てください... お二人に見せたいものがあります。", "一緒に進む準備はいいですか？", "手をつないで——次はすぐそこです。", "ゆっくり次へ行きましょう。"],
    ar: ["امشيا معي... أريد أن أريكما شيئاً.", "مستعدان للمتابعة معاً؟", "أمسكا بأيدي بعضكما — التالية ليست بعيدة.", "لنمشِ إلى التالية بهدوء."],
  }),
  friends: langRecord({
    en: [
      "Come on, the next one's even better.",
      "You guys are going to love what's next.",
      "Let's keep moving — the good stuff keeps coming.",
      "Race you to the next one! Just kidding. Walk with me.",
    ],
    es: ["Vamos, la siguiente es aún mejor.", "Les va a encantar lo que sigue.", "Sigamos — lo bueno sigue.", "¡Les echo una carrera! Es broma. Caminen conmigo."],
    he: ["בואו, הבאה אפילו יותר טובה.", "אתם הולכים לאהוב את מה שבא.", "נמשיך — הדברים הטובים ממשיכים.", "מרוץ לבאה! צחוק. לכו איתי."],
    fr: ["Allez, la prochaine est encore mieux.", "Vous allez adorer ce qui vient.", "Continuons — ça ne fait que s'améliorer.", "On fait la course ? Je plaisante. Venez."],
    de: ["Kommt, das nächste ist noch besser.", "Ihr werdet lieben, was kommt.", "Weiter geht's — es wird immer besser.", "Wettrennen? Spaß. Kommt mit."],
    zh: ["走吧，下一件更精彩。", "你们会爱上接下来的。", "继续走——好东西还在后面。", "比赛跑到下一件！开玩笑的。跟我走。"],
    ja: ["さあ、次はもっといいですよ。", "次のを見たら絶対好きになります。", "続けましょう——まだまだいいのがあります。", "次まで競争！冗談です。一緒に行きましょう。"],
    ar: ["هيا، التالية أفضل.", "ستحبون ما يأتي بعد.", "لنكمل — الأفضل قادم.", "سباق للتالية! أمزح. امشوا معي."],
  }),
  group: langRecord({
    en: [
      "Alright everyone, this way to the next one.",
      "Follow me, group. You're going to want to see this.",
      "Everyone together now — let's head over.",
      "Stick together, we're going just over here.",
    ],
    es: ["Bien, todos, por aquí a la siguiente.", "Síganme, grupo. Van a querer ver esto.", "Todos juntos ahora — vamos.", "Quédense juntos, vamos aquí al lado."],
    he: ["טוב כולם, לכאן לבאה.", "עקבו אחריי. אתם תרצו לראות את זה.", "כולם ביחד עכשיו — נלך.", "תישארו ביחד, אנחנו הולכים ממש לכאן."],
    fr: ["Tout le monde, par ici pour la suivante.", "Suivez-moi, le groupe. Vous allez vouloir voir ça.", "Tous ensemble — allons-y.", "Restez groupés, c'est juste à côté."],
    de: ["So, alle zusammen, hier entlang.", "Folgt mir. Ihr werdet das sehen wollen.", "Alle zusammen — gehen wir rüber.", "Bleibt zusammen, wir gehen gleich hier hin."],
    zh: ["好，大家这边走。", "跟我来，各位。你们会想看这个的。", "大家一起走。", "别走散了，就在旁边。"],
    ja: ["はい、皆さんこちらです。", "ついてきてください。次も見る価値ありますよ。", "皆さん一緒に行きましょう。", "まとまって、すぐそこです。"],
    ar: ["حسناً الجميع، من هنا للتالية.", "اتبعوني. ستودون رؤية هذا.", "الكل معاً الآن — لنذهب.", "ابقوا معاً، نحن ذاهبون هنا بجانبنا."],
  }),
  field_trip: langRecord({
    en: [
      "Okay class, let's move to the next one. Stay together.",
      "This way — and think about what we just discussed.",
      "Follow me. The next one ties into what we just learned.",
      "Single file, everyone. Next stop coming up.",
    ],
    es: ["Bien clase, vamos a la siguiente. Quédense juntos.", "Por aquí — y piensen en lo que discutimos.", "Síganme. La siguiente conecta con lo que aprendimos.", "En fila, todos. Viene la siguiente parada."],
    he: ["טוב כיתה, נעבור לבאה. תישארו ביחד.", "לכאן — וחשבו על מה שדיברנו.", "עקבו אחריי. הבאה קשורה למה שלמדנו.", "בשורה, כולם. התחנה הבאה בדרך."],
    fr: ["Bien, classe, passons à la suivante. Restez groupés.", "Par ici — et réfléchissez à ce dont nous avons parlé.", "Suivez-moi. La prochaine est liée à ce que nous avons appris.", "En file, tout le monde. Prochain arrêt bientôt."],
    de: ["So, Klasse, weiter zur nächsten. Bleibt zusammen.", "Hier entlang — und denkt über das Besprochene nach.", "Folgt mir. Das nächste hängt mit dem Gelernten zusammen.", "Hintereinander, alle. Nächster Stopp kommt."],
    zh: ["好同学们，走向下一件。在一起。", "这边走——想想我们刚才讨论的。", "跟我来。下一件和我们刚学到的有关。", "排好队，各位。下一站快到了。"],
    ja: ["さあ、次へ移動しましょう。まとまって。", "こちらへ——今話したことを考えながら。", "ついてきて。次は今学んだことにつながります。", "一列に並んで。次のストップです。"],
    ar: ["حسناً يا طلاب، لننتقل للتالية. ابقوا معاً.", "من هنا — وفكروا فيما ناقشناه.", "اتبعوني. التالية مرتبطة بما تعلمناه.", "بالصف، الجميع. المحطة التالية قادمة."],
  }),
  creator: langRecord({
    en: [
      "Let's move on — I want to show you the technique in the next one.",
      "Walk with me. The next piece uses a completely different approach.",
      "As a maker, you'll want to compare this with what's next.",
      "Keep that in mind — the next one does the opposite.",
    ],
    es: ["Sigamos — quiero mostrarte la técnica de la siguiente.", "Camina conmigo. La siguiente usa un enfoque diferente.", "Como creador, querrás comparar esto con lo que sigue.", "Tenlo en mente — la siguiente hace lo contrario."],
    he: ["נמשיך — אני רוצה להראות לך את הטכניקה בבאה.", "לך איתי. הבאה משתמשת בגישה אחרת לגמרי.", "כיוצר, תרצה להשוות את זה עם מה שבא.", "תזכור את זה — הבאה עושה את ההפך."],
    fr: ["Avançons — je veux vous montrer la technique suivante.", "Marchez avec moi. La prochaine utilise une approche différente.", "En tant que créateur, vous voudrez comparer.", "Gardez ça en tête — la suivante fait l'inverse."],
    de: ["Gehen wir weiter — ich zeige Ihnen die Technik im nächsten.", "Gehen Sie mit mir. Das nächste nutzt einen ganz anderen Ansatz.", "Als Schaffender werden Sie vergleichen wollen.", "Behalten Sie das im Kopf — das nächste macht das Gegenteil."],
    zh: ["继续走——我想让你看下一件的技法。", "跟我走。下一件用了完全不同的方式。", "作为创作者，你会想比较一下。", "记住这个——下一件做的正好相反。"],
    ja: ["次へ行きましょう——次の技法をお見せしたい。", "一緒に歩きましょう。次はまったく違うアプローチです。", "作り手として、比較したくなるでしょう。", "これを覚えておいて——次は正反対です。"],
    ar: ["لنتقدم — أريد أن أريكم التقنية في التالية.", "امشوا معي. التالية تستخدم أسلوباً مختلفاً تماماً.", "كمبدعين، ستودون المقارنة.", "تذكروا هذا — التالية تفعل العكس."],
  }),
  visually_impaired: langRecord({
    en: [
      "Let me walk you to the next one. It's about ten steps ahead.",
      "We're moving now. I'll describe the next piece as we arrive.",
      "Take my lead — the next one has a completely different feel.",
      "We're walking forward. The floor stays level.",
    ],
    es: ["Los guio a la siguiente. Son unos diez pasos.", "Nos movemos. Describiré la siguiente cuando lleguemos.", "Sigan mi guía — la siguiente tiene un sentir diferente.", "Caminamos recto. El piso sigue plano."],
    he: ["אני מוביל אתכם לבאה. כעשרה צעדים קדימה.", "אנחנו זזים. אתאר את הבאה כשנגיע.", "עקבו אחריי — לבאה יש אופי אחר לגמרי.", "הולכים ישר. הרצפה שטוחה."],
    fr: ["Je vous guide vers la suivante. C'est à dix pas.", "Nous avançons. Je décrirai la prochaine en arrivant.", "Suivez-moi — la suivante a un tout autre ressenti.", "Nous marchons. Le sol reste plat."],
    de: ["Ich führe Sie zur nächsten. Etwa zehn Schritte.", "Wir gehen weiter. Ich beschreibe das nächste Werk bei Ankunft.", "Folgen Sie mir — das nächste fühlt sich ganz anders an.", "Wir gehen geradeaus. Der Boden bleibt eben."],
    zh: ["我带你去下一件。大约十步远。", "我们走了。到了我会描述下一件。", "跟着我——下一件感觉完全不同。", "我们直走。地面是平的。"],
    ja: ["次へご案内します。十歩ほどです。", "移動します。到着したら次の作品を描写します。", "私について来てください——次は全く違う感触です。", "まっすぐ歩きます。床は平らです。"],
    ar: ["سأقودكم للتالية. حوالي عشر خطوات.", "نتحرك الآن. سأصف التالية عند الوصول.", "اتبعوا قيادتي — التالية لها إحساس مختلف تماماً.", "نمشي للأمام. الأرضية مستوية."],
  }),
  speed: langRecord({
    en: ["Next.", "Moving on.", "Quick — this way.", "Next stop, let's go."],
    es: ["Siguiente.", "Avanzamos.", "Rápido — por aquí.", "Siguiente parada, vamos."],
    he: ["הבא.", "ממשיכים.", "מהר — לכאן.", "תחנה הבאה, יאללה."],
    fr: ["Suivant.", "On avance.", "Vite — par ici.", "Prochain arrêt, allons-y."],
    de: ["Weiter.", "Nächstes.", "Schnell — hier entlang.", "Nächster Stopp, los."],
    zh: ["下一个。", "继续。", "快——这边。", "下一站，走。"],
    ja: ["次へ。", "進みましょう。", "早く——こちら。", "次のストップへ。"],
    ar: ["التالي.", "نتقدم.", "بسرعة — من هنا.", "المحطة التالية، هيا."],
  }),
  relaxed: langRecord({
    en: [
      "Whenever you're ready, we can drift over to the next one.",
      "No hurry. Take a last look, then join me.",
      "In your own time... the next one is just over there.",
      "Let's stroll to the next one. No rush at all.",
    ],
    es: ["Cuando quieras, podemos ir a la siguiente.", "Sin prisa. Da un último vistazo, luego ven conmigo.", "A tu ritmo... la siguiente está ahí.", "Paseemos a la siguiente. Sin prisa alguna."],
    he: ["כשתהיו מוכנים, נלך לבאה.", "אין לחץ. מבט אחרון, ואז בואו איתי.", "בקצב שלכם... הבאה ממש שם.", "נטייל לבאה. בלי שום לחץ."],
    fr: ["Quand vous serez prêt, on peut aller voir la suivante.", "Pas de hâte. Un dernier regard, puis rejoignez-moi.", "À votre rythme... la suivante est juste là.", "Flânons vers la suivante. Aucune précipitation."],
    de: ["Wenn Sie bereit sind, schlendern wir zum nächsten.", "Keine Eile. Ein letzter Blick, dann kommen Sie mit.", "In Ihrem Tempo... das nächste ist gleich dort.", "Spazieren wir zum nächsten. Ganz entspannt."],
    zh: ["准备好了就去下一件。", "不着急。最后看一眼，然后跟我来。", "按你的节奏... 下一件就在那边。", "慢慢走到下一件。完全不赶时间。"],
    ja: ["準備ができたら、次へ行きましょう。", "急がなくて大丈夫。もう一度見て、それから来てください。", "ご自分のペースで... 次はすぐそこです。", "ゆっくり次へ行きましょう。まったく急ぎません。"],
    ar: ["عندما تكونون مستعدين، ننتقل للتالية.", "لا عجلة. نظرة أخيرة، ثم انضموا إليّ.", "بوتيرتكم... التالية هناك.", "لنتمشى إلى التالية. لا استعجال أبداً."],
  }),
  analytical: langRecord({
    en: [
      "Now consider the next work in contrast.",
      "Let's move to the next piece — keep that analysis in mind.",
      "The next one will give you another data point.",
      "Compare what we just saw with what's ahead.",
    ],
    es: ["Ahora consideren la siguiente obra en contraste.", "Pasemos a la siguiente — tengan ese análisis en mente.", "La siguiente les dará otro punto de datos.", "Comparen lo que vimos con lo que viene."],
    he: ["עכשיו חשבו על היצירה הבאה בהשוואה.", "נעבור לבאה — תשמרו את הניתוח בראש.", "הבאה תיתן לכם נקודת מידע נוספת.", "השוו את מה שראינו עם מה שלפנינו."],
    fr: ["Considérez maintenant l'œuvre suivante par contraste.", "Passons à la suivante — gardez cette analyse en tête.", "La suivante vous donnera un autre point de comparaison.", "Comparez ce que nous avons vu avec ce qui vient."],
    de: ["Betrachten Sie nun das nächste Werk im Vergleich.", "Gehen wir weiter — behalten Sie die Analyse im Kopf.", "Das nächste gibt Ihnen einen weiteren Datenpunkt.", "Vergleichen Sie das Gesehene mit dem, was kommt."],
    zh: ["现在对比考虑下一件作品。", "走向下一件——记住这个分析。", "下一件会给你另一个参考点。", "把刚才看到的和接下来的比较一下。"],
    ja: ["次の作品を対比して考えてみましょう。", "次へ行きましょう——分析を覚えておいて。", "次の作品はもう一つのデータポイントになります。", "今見たものと次を比較してみてください。"],
    ar: ["الآن فكروا بالعمل التالي للمقارنة.", "لننتقل — احتفظوا بهذا التحليل.", "التالية ستعطيكم نقطة بيانات أخرى.", "قارنوا ما رأيناه بما يأتي."],
  }),
  decolonial: langRecord({
    en: [
      "The next one continues our conversation about power and representation.",
      "Let's carry these questions to the next work.",
      "Keep that critical lens as we move on.",
      "The next piece complicates the story further. Let's go see.",
    ],
    es: ["La siguiente continúa nuestra conversación sobre poder y representación.", "Llevemos estas preguntas a la siguiente.", "Mantengan esa mirada crítica.", "La siguiente complica más la historia. Vamos a ver."],
    he: ["הבאה ממשיכה את השיחה שלנו על כוח וייצוג.", "ניקח את השאלות האלה ליצירה הבאה.", "תשמרו על העדשה הביקורתית.", "הבאה מסבכת עוד את הסיפור. בואו נראה."],
    fr: ["La suivante poursuit notre conversation sur le pouvoir et la représentation.", "Emportons ces questions avec nous.", "Gardez ce regard critique.", "La prochaine complique encore l'histoire. Allons voir."],
    de: ["Das nächste setzt unser Gespräch über Macht und Repräsentation fort.", "Nehmen wir diese Fragen mit.", "Behaltet den kritischen Blick bei.", "Das nächste verkompliziert die Geschichte weiter."],
    zh: ["下一件继续我们关于权力和表征的对话。", "带着这些问题去看下一件。", "保持批判性的视角。", "下一件让故事更复杂了。去看看。"],
    ja: ["次は権力と表象についての会話を続けます。", "これらの問いを次の作品に持っていきましょう。", "批判的な視点を保ちましょう。", "次の作品は物語をさらに複雑にします。見に行きましょう。"],
    ar: ["التالية تكمل حوارنا حول السلطة والتمثيل.", "لنحمل هذه الأسئلة إلى العمل التالي.", "حافظوا على العدسة النقدية.", "التالية تعقّد القصة أكثر. لنذهب لنرى."],
  }),
};

function applyModeTransition(
  transition: string,
  mode: SocialMode,
  language: Language,
  _stopIndex: number,
  _totalStops: number,
): string {
  const modeTransitions = MODE_TRANSITIONS[mode];
  if (!modeTransitions) return transition;

  const phrases = getLocalizedTemplate(modeTransitions, language);
  if (phrases.length === 0) return transition;

  return randomFrom(phrases);
}

// =============================================================================
// MODE-SPECIFIC CLOSINGS
// =============================================================================

const MODE_CLOSINGS: Partial<Record<SocialMode, FullLanguageRecord<string[]>>> = {
  date: langRecord({
    en: [
      "I hope this gave you both something to talk about over dinner. Thank you for sharing this time together — some of the best conversations start in places like this.",
    ],
    es: ["Espero que esto les haya dado algo de qué hablar en la cena. Gracias por compartir este tiempo juntos — algunas de las mejores conversaciones comienzan en lugares como este."],
    he: ["אני מקווה שזה נתן לשניכם על מה לדבר בארוחת הערב. תודה שחלקתם את הזמן הזה ביחד — כמה מהשיחות הטובות ביותר מתחילות במקומות כאלה."],
    fr: ["J'espère que cela vous a donné à tous les deux matière à discussion. Merci d'avoir partagé ce moment ensemble."],
    de: ["Ich hoffe, das hat euch beiden Gesprächsstoff gegeben. Danke, dass ihr diese Zeit zusammen geteilt habt."],
    zh: ["希望这给了你们俩一些可以在晚餐时聊的话题。谢谢你们一起分享这段时光。"],
    ja: ["お二人にとって、夕食で話すきっかけになれば嬉しいです。一緒に過ごしてくれてありがとうございます。"],
    ar: ["آمل أن هذا أعطاكما شيئاً للحديث عنه. شكراً لمشاركة هذا الوقت معاً."],
  }),
  friends: langRecord({
    en: [
      "That was a blast. I hope you all found something that surprised you — and something you'll argue about later. That's the sign of a good museum visit. Thanks for hanging out with me.",
    ],
    es: ["Fue genial. Espero que todos hayan encontrado algo sorprendente — y algo sobre lo que discutir después. Eso es señal de una buena visita. Gracias por acompañarme."],
    he: ["זה היה מטורף. אני מקווה שכולכם מצאתם משהו מפתיע — ומשהו שתתווכחו עליו אחר כך. זה סימן לביקור טוב. תודה שהייתם איתי."],
    fr: ["C'était super. J'espère que vous avez tous trouvé quelque chose de surprenant — et de quoi débattre plus tard. Merci d'avoir traîné avec moi."],
    de: ["Das war toll. Ich hoffe, ihr habt alle etwas Überraschendes gefunden — und Stoff zum Diskutieren. Danke für eure Begleitung."],
    zh: ["太棒了。希望你们都发现了一些惊喜——以及之后可以争论的话题。感谢你们的陪伴。"],
    ja: ["楽しかったです。皆さんが何か驚くものを見つけたなら嬉しいです。一緒に過ごしてくれてありがとう。"],
    ar: ["كان رائعاً. آمل أنكم جميعاً وجدتم شيئاً مفاجئاً. شكراً لرفقتكم."],
  }),
  group: langRecord({
    en: [
      "Everyone — thanks for being such a great group. I hope each of you takes away something different from today. That's the beauty of experiencing art together: we all see something unique. Enjoy the rest of your day.",
    ],
    es: ["Todos — gracias por ser un grupo tan genial. Espero que cada uno se lleve algo diferente de hoy. Disfruten el resto de su día."],
    he: ["כולם — תודה שהייתם קבוצה כל כך מעולה. אני מקווה שכל אחד מכם לוקח משהו שונה מהיום. תהנו מהמשך היום."],
    fr: ["Tout le monde — merci d'avoir été un si bon groupe. J'espère que chacun repart avec quelque chose de différent. Profitez du reste de la journée."],
    de: ["Alle zusammen — danke, dass ihr so eine tolle Gruppe wart. Genießt den Rest des Tages."],
    zh: ["各位——感谢你们成为这么棒的一个团体。希望你们每个人今天都有不同的收获。"],
    ja: ["皆さん——素晴らしいグループでした。それぞれ違うものを持ち帰ってもらえたら嬉しいです。"],
    ar: ["الجميع — شكراً لكونكم مجموعة رائعة. آمل أن كل واحد منكم يأخذ شيئاً مختلفاً من اليوم."],
  }),
  field_trip: langRecord({
    en: [
      "Great job today, everyone. I hope this visit gave you a new way of looking at things — in the museum and in your everyday life. Remember: asking questions is the most important skill you practiced today.",
    ],
    es: ["Buen trabajo hoy, todos. Espero que esta visita les haya dado una nueva forma de ver las cosas. Recuerden: hacer preguntas es la habilidad más importante que practicaron hoy."],
    he: ["עבודה טובה היום, כולם. אני מקווה שהביקור נתן לכם דרך חדשה להסתכל על דברים. זכרו: לשאול שאלות זו המיומנות הכי חשובה שתרגלתם היום."],
    fr: ["Bon travail aujourd'hui. J'espère que cette visite vous a donné un nouveau regard. N'oubliez pas : poser des questions, c'est ce que vous avez le mieux fait aujourd'hui."],
    de: ["Gut gemacht heute. Ich hoffe, dieser Besuch hat euch eine neue Sichtweise gegeben. Denkt dran: Fragen stellen war die wichtigste Fähigkeit heute."],
    zh: ["今天大家都做得很好。希望这次参观给你们看事物的新角度。记住：提问是你们今天练习的最重要技能。"],
    ja: ["今日は頑張りました。この訪問が物事の見方を変えるきっかけになれば。覚えておいて：質問することが今日一番大切なスキルです。"],
    ar: ["أحسنتم اليوم. آمل أن هذه الزيارة أعطتكم طريقة جديدة للنظر إلى الأشياء. تذكروا: طرح الأسئلة هو أهم مهارة مارستموها اليوم."],
  }),
  creator: langRecord({
    en: [
      "I hope this sparked something for your own work. The best museum visits for creators aren't about copying — they're about absorbing process. Take what you noticed about technique, composition, and risk, and let it sit. The next thing you make might surprise you.",
    ],
    es: ["Espero que esto haya encendido algo para tu propio trabajo. Las mejores visitas para creadores no son sobre copiar — son sobre absorber proceso. Toma lo que notaste y déjalo reposar."],
    he: ["אני מקווה שזה הצית משהו לעבודה שלך. הביקורים הטובים ביותר ליוצרים הם לא על העתקה — הם על ספיגת תהליך. קח את מה ששמת לב אליו ותן לזה לשקוע."],
    fr: ["J'espère que cela a inspiré votre propre travail. Les meilleures visites pour les créateurs, c'est absorber le processus. Laissez mûrir ce que vous avez observé."],
    de: ["Ich hoffe, das hat etwas für Ihre eigene Arbeit entfacht. Die besten Museumsbesuche für Kreative handeln vom Aufnehmen des Prozesses."],
    zh: ["希望这为你自己的创作点燃了灵感。对创作者来说，最好的博物馆体验不是模仿——是吸收过程。"],
    ja: ["あなた自身の作品に何かインスピレーションを与えられたなら嬉しいです。クリエイターにとって最高の美術館体験は、プロセスを吸収することです。"],
    ar: ["آمل أن هذا أشعل شيئاً لعملك. أفضل زيارات المتاحف للمبدعين ليست عن النسخ — بل عن استيعاب العملية."],
  }),
  visually_impaired: langRecord({
    en: [
      "Thank you for walking through this with me. I hope my words helped paint a picture that you can carry with you. Art isn't only for the eyes — it's for anyone willing to stop and really experience it. You did that beautifully today.",
    ],
    es: ["Gracias por caminar conmigo. Espero que mis palabras hayan pintado una imagen que puedas llevar contigo. El arte no es solo para los ojos."],
    he: ["תודה שהלכת איתי. אני מקווה שהמילים שלי ציירו תמונה שתוכל לקחת איתך. אמנות היא לא רק לעיניים."],
    fr: ["Merci d'avoir marché avec moi. J'espère que mes mots ont peint une image que vous garderez. L'art n'est pas que pour les yeux."],
    de: ["Danke, dass Sie mit mir gegangen sind. Ich hoffe, meine Worte haben ein Bild gemalt, das Sie mitnehmen können. Kunst ist nicht nur für die Augen."],
    zh: ["感谢你和我一起走过这段旅程。希望我的话为你描绘了一幅可以带走的画面。艺术不仅仅是给眼睛看的。"],
    ja: ["一緒に歩いてくれてありがとうございます。私の言葉が、持ち帰れる絵を描けていたら嬉しいです。芸術は目だけのものではありません。"],
    ar: ["شكراً لمشيكم معي. آمل أن كلماتي رسمت صورة يمكنكم حملها معكم. الفن ليس للعيون فقط."],
  }),
  speed: langRecord({
    en: [
      "That's the highlights. Fast but real. I hope something stuck. If you want to go deeper on any of those, come back and take your time. Thanks for the speed run.",
    ],
    es: ["Esos fueron los destacados. Rápido pero real. Si quieres profundizar, vuelve con calma. Gracias por el recorrido rápido."],
    he: ["אלה היו הדגשים. מהר אבל אמיתי. אם תרצה להעמיק, חזור בנחת. תודה על הסיור המהיר."],
    fr: ["Voilà les temps forts. Rapide mais authentique. Revenez prendre votre temps si vous voulez approfondir. Merci pour cette visite express."],
    de: ["Das waren die Highlights. Schnell, aber echt. Kommen Sie wieder, wenn Sie vertiefen wollen. Danke für den Schnelldurchlauf."],
    zh: ["这就是精华。快但真实。如果想深入了解，改天再来。感谢快速游览。"],
    ja: ["ハイライトは以上です。速いけど本物です。深く知りたければまた来てください。スピードツアーありがとう。"],
    ar: ["هذه كانت أبرز النقاط. سريع لكن حقيقي. إذا أردتم التعمق، عودوا بهدوء. شكراً على الجولة السريعة."],
  }),
  relaxed: langRecord({
    en: [
      "There's no grand finale here — just a gentle end to a gentle visit. I hope you feel a little more at peace than when you walked in. That's what good art does: it slows you down. Thank you for slowing down with me.",
    ],
    es: ["No hay un gran final — solo un cierre suave para una visita suave. Espero que te sientas un poco más en paz. Gracias por ir despacio conmigo."],
    he: ["אין כאן סוף גדול — רק סיום עדין לביקור עדין. אני מקווה שאתה מרגיש קצת יותר שלו. תודה שהאטת איתי."],
    fr: ["Pas de grand final — juste une fin douce pour une visite douce. J'espère que vous vous sentez un peu plus apaisé. Merci d'avoir ralenti avec moi."],
    de: ["Kein großes Finale — nur ein sanftes Ende für einen sanften Besuch. Ich hoffe, Sie fühlen sich etwas friedlicher. Danke für das Langsamwerden mit mir."],
    zh: ["没有盛大的结局——只是温柔访问的温柔结尾。希望你比进来时更平静一点。感谢你和我一起慢下来。"],
    ja: ["大きなフィナーレはありません——穏やかな訪問の穏やかな終わりです。少し心が落ち着いていたら嬉しいです。一緒にゆっくりしてくれてありがとう。"],
    ar: ["لا نهاية عظيمة هنا — مجرد ختام لطيف لزيارة لطيفة. آمل أنكم تشعرون بسلام أكثر. شكراً لإبطائكم معي."],
  }),
  analytical: langRecord({
    en: [
      "We covered a lot of ground today — formal analysis, compositional evidence, contextual reading. I hope the methodology was useful. The best part about analytical seeing is that you can apply it anywhere. Every image you encounter from now on will be richer for it.",
    ],
    es: ["Cubrimos mucho hoy — análisis formal, evidencia compositiva, lectura contextual. Espero que la metodología haya sido útil. Cada imagen que encuentres será más rica."],
    he: ["כיסינו הרבה היום — ניתוח צורני, ראיות קומפוזיציוניות, קריאה הקשרית. אני מקווה שהמתודולוגיה הייתה שימושית."],
    fr: ["Nous avons couvert beaucoup de terrain — analyse formelle, preuves compositionnelles. J'espère que la méthodologie vous sera utile."],
    de: ["Wir haben heute viel abgedeckt — formale Analyse, kompositorische Evidenz. Ich hoffe, die Methodik war nützlich."],
    zh: ["今天我们涵盖了很多——形式分析、构图证据、语境阅读。希望这种方法论对你有用。"],
    ja: ["今日は多くを扱いました——形式分析、構図の証拠、文脈的読解。方法論がお役に立てば幸いです。"],
    ar: ["غطينا الكثير اليوم — تحليل شكلي، أدلة تكوينية. آمل أن المنهجية كانت مفيدة."],
  }),
  decolonial: langRecord({
    en: [
      "We asked hard questions today. We didn't always find comfortable answers — and that's the point. Museums are not neutral spaces. What you saw today was curated, selected, and framed by people with specific perspectives. Take that awareness with you. It changes how you see everything.",
    ],
    es: ["Hicimos preguntas difíciles hoy. No siempre encontramos respuestas cómodas — y ese es el punto. Los museos no son espacios neutrales. Lleva esa conciencia contigo."],
    he: ["שאלנו שאלות קשות היום. לא תמיד מצאנו תשובות נוחות — וזו הנקודה. מוזיאונים הם לא מרחבים ניטרליים. קח את המודעות הזו איתך."],
    fr: ["Nous avons posé des questions difficiles aujourd'hui. Les musées ne sont pas des espaces neutres. Emportez cette conscience avec vous."],
    de: ["Wir haben heute schwierige Fragen gestellt. Museen sind keine neutralen Räume. Nehmen Sie dieses Bewusstsein mit."],
    zh: ["今天我们提出了困难的问题。博物馆不是中立的空间。带走这种意识吧。"],
    ja: ["今日は難しい問いを投げかけました。美術館は中立な空間ではありません。その意識を持ち帰ってください。"],
    ar: ["طرحنا أسئلة صعبة اليوم. المتاحف ليست أماكن محايدة. خذوا هذا الوعي معكم."],
  }),
};

function generateModeClosing(
  mode: SocialMode,
  language: Language,
  _museumName: string,
): string | null {
  const closings = MODE_CLOSINGS[mode];
  if (!closings) return null;
  const phrases = getLocalizedTemplate(closings, language);
  if (phrases.length === 0) return null;
  return randomFrom(phrases);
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
      const credibilityTier = provenanceInfo?.provenance === "museum-verified" ? "api-verified" as const
        : provenanceInfo?.provenance === "curated-verified" ? "curated" as const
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
    const warmUpArrivals: FullLanguageRecord<string[]> = langRecord({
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
    });
    const warmUpArrival = randomFrom(getLocalizedTemplate(warmUpArrivals, language));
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
    const kidsArrivals: FullLanguageRecord<string[]> = langRecord({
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
    });
    arrivalSpoken = randomFrom(getLocalizedTemplate(kidsArrivals, language));
  }

  if (socialMode === "intellectual" && !isFirstStop) {
    // Intellectual depth: arrivals that set up conceptual engagement
    const intellectualArrivals: FullLanguageRecord<string[]> = langRecord({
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
    });
    arrivalSpoken = randomFrom(getLocalizedTemplate(intellectualArrivals, language));
  }

  if (socialMode === "scholarly" && !isFirstStop) {
    // Scholarly: more measured, directing attention with analytical framing
    const scholarlyArrivals: FullLanguageRecord<string[]> = langRecord({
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
    });
    arrivalSpoken = randomFrom(getLocalizedTemplate(scholarlyArrivals, language));
  }

  if (socialMode === "date" && !isFirstStop) {
    const dateArrivals: FullLanguageRecord<string[]> = langRecord({
      en: [
        "Look at this together...",
        "Come closer, both of you. This one's special.",
        "What do you both see here?",
        "Here's one you'll want to talk about later.",
        "Stand here side by side. Take it in together.",
      ],
      es: [
        "Miren esto juntos...",
        "Acérquense los dos. Esta es especial.",
        "¿Qué ven los dos aquí?",
        "Esta les va a dar de qué hablar después.",
        "Quédense aquí, uno al lado del otro. Disfrútenlo juntos.",
      ],
      he: [
        "תסתכלו על זה ביחד...",
        "התקרבו שניכם. הזו מיוחדת.",
        "מה שניכם רואים כאן?",
        "הנה משהו שתרצו לדבר עליו אחר כך.",
        "עמדו כאן זה לצד זה. קלטו את זה ביחד.",
      ],
      fr: [
        "Regardez ça ensemble...",
        "Approchez-vous tous les deux. Celle-ci est particulière.",
        "Qu'est-ce que vous voyez tous les deux ici ?",
        "En voici une dont vous parlerez plus tard.",
        "Tenez-vous côte à côte. Savourez ce moment ensemble.",
      ],
      de: [
        "Schaut euch das zusammen an...",
        "Kommt beide näher. Dieses hier ist besonders.",
        "Was seht ihr beide hier?",
        "Über dieses Werk werdet ihr später noch reden.",
        "Stellt euch nebeneinander. Nehmt es gemeinsam auf.",
      ],
      zh: [
        "一起看看这个...",
        "你们俩都靠近一点。这件很特别。",
        "你们两个在这里看到了什么？",
        "这件以后你们会想聊的。",
        "并肩站在这里。一起感受它。",
      ],
      ja: [
        "一緒にこれを見てください...",
        "お二人とも近づいてください。これは特別です。",
        "お二人にはここで何が見えますか？",
        "後で話したくなる作品ですよ。",
        "隣り合って立ってください。一緒に味わいましょう。",
      ],
      ar: [
        "انظرا إلى هذا معاً...",
        "اقتربا كلاكما. هذه مميزة.",
        "ماذا ترى كلاكما هنا؟",
        "ستودّان التحدث عن هذه لاحقاً.",
        "قفا جنباً إلى جنب. استمتعا بها معاً.",
      ],
    });
    arrivalSpoken = randomFrom(getLocalizedTemplate(dateArrivals, language));
  }

  if (socialMode === "friends" && !isFirstStop) {
    const friendsArrivals: FullLanguageRecord<string[]> = langRecord({
      en: [
        "Check this out!",
        "Okay, this one is going to blow your minds.",
        "Get over here — you need to see this.",
        "You guys are not going to believe this one.",
        "Alright, gather round. This is a good one.",
      ],
      es: [
        "¡Miren esto!",
        "Esta les va a volar la cabeza.",
        "Vengan aquí — tienen que ver esto.",
        "No van a creer lo que viene.",
        "Bien, acérquense. Esta es buena.",
      ],
      he: [
        "תבדקו את זה!",
        "הזה הולך לפוצץ לכם את הראש.",
        "בואו הנה — אתם חייבים לראות את זה.",
        "לא תאמינו מה יש כאן.",
        "טוב, התקבצו. הזו טובה.",
      ],
      fr: [
        "Regardez-moi ça !",
        "Celle-ci va vous épater.",
        "Venez par ici — il faut voir ça.",
        "Vous n'allez pas en croire vos yeux.",
        "Bon, rassemblez-vous. Celle-ci est top.",
      ],
      de: [
        "Schaut euch das an!",
        "Das hier wird euch umhauen.",
        "Kommt her — das müsst ihr sehen.",
        "Das werdet ihr nicht glauben.",
        "Okay, kommt zusammen. Das hier ist gut.",
      ],
      zh: [
        "快来看这个！",
        "这个会让你们大吃一惊。",
        "过来——你们必须看看这个。",
        "你们不会相信这个。",
        "好，围过来。这个很精彩。",
      ],
      ja: [
        "これ見てみて！",
        "これはびっくりしますよ。",
        "こっちに来て——これは見なきゃ。",
        "信じられないと思いますよ。",
        "さあ、集まって。これはいいですよ。",
      ],
      ar: [
        "انظروا إلى هذا!",
        "هذه ستذهلكم.",
        "تعالوا هنا — يجب أن تروا هذا.",
        "لن تصدقوا ما هنا.",
        "حسناً، اقتربوا. هذه رائعة.",
      ],
    });
    arrivalSpoken = randomFrom(getLocalizedTemplate(friendsArrivals, language));
  }

  if (socialMode === "group" && !isFirstStop) {
    const groupArrivals: FullLanguageRecord<string[]> = langRecord({
      en: [
        "Everyone, gather here for a moment.",
        "Alright, all of you — eyes up here.",
        "Who can spot what makes this one different?",
        "Come closer, everyone. This one's for all of you.",
        "Okay, group — this is where it gets interesting.",
      ],
      es: [
        "Todos, reúnanse aquí un momento.",
        "Bien, todos — miren hacia aquí.",
        "¿Quién puede notar qué hace diferente a esta?",
        "Acérquense todos. Esta es para todos.",
        "Grupo — aquí es donde se pone interesante.",
      ],
      he: [
        "כולם, התאספו כאן לרגע.",
        "טוב, כולכם — עיניים לכאן.",
        "מי יכול לזהות מה מיוחד בזו?",
        "התקרבו כולכם. הזו בשבילכם.",
        "חברים — כאן זה נהיה מעניין.",
      ],
      fr: [
        "Tout le monde, rassemblez-vous ici.",
        "Bien, regardez tous par ici.",
        "Qui peut repérer ce qui rend celle-ci différente ?",
        "Approchez-vous tous. Celle-ci est pour vous.",
        "Bon, le groupe — c'est ici que ça devient intéressant.",
      ],
      de: [
        "Alle mal herkommen, bitte.",
        "So, alle — Augen hierher.",
        "Wer kann erkennen, was dieses Werk besonders macht?",
        "Kommt alle näher. Das hier ist für euch alle.",
        "Okay, Gruppe — jetzt wird es spannend.",
      ],
      zh: [
        "大家，到这里来一下。",
        "好，所有人——看这里。",
        "谁能发现这件作品的不同之处？",
        "大家都靠近一点。这件是给你们所有人看的。",
        "好了，各位——精彩的来了。",
      ],
      ja: [
        "皆さん、ここに集まってください。",
        "はい、皆さん——こちらをご覧ください。",
        "この作品の違いに気づける方はいますか？",
        "皆さん近くに来てください。これは皆さんのためのものです。",
        "さあ、皆さん——ここからが面白くなりますよ。",
      ],
      ar: [
        "الجميع، اجتمعوا هنا للحظة.",
        "حسناً، الكل — انظروا إلى هنا.",
        "من يستطيع أن يكتشف ما يميز هذه؟",
        "اقتربوا جميعاً. هذه لكم كلكم.",
        "المجموعة — هنا يصبح الأمر مثيراً.",
      ],
    });
    arrivalSpoken = randomFrom(getLocalizedTemplate(groupArrivals, language));
  }

  if (socialMode === "field_trip" && !isFirstStop) {
    const fieldTripArrivals: FullLanguageRecord<string[]> = langRecord({
      en: [
        "Eyes up here, everyone.",
        "Here's your next question to think about...",
        "Alright class, what do you think this one is about?",
        "This one connects to what we've been studying. See if you can tell how.",
        "Before I explain this one, I want each of you to notice one thing.",
      ],
      es: [
        "Atención aquí, todos.",
        "Aquí va su siguiente pregunta para pensar...",
        "Bien, clase, ¿qué creen que trata esta?",
        "Esta se conecta con lo que hemos estudiado. Vean si pueden decir cómo.",
        "Antes de explicar esta, quiero que cada uno note una cosa.",
      ],
      he: [
        "עיניים לכאן, כולם.",
        "הנה השאלה הבאה שלכם לחשוב עליה...",
        "טוב, כיתה, מה לדעתכם זה?",
        "הזו קשורה למה שלמדנו. נסו לגלות איך.",
        "לפני שאסביר, אני רוצה שכל אחד ישים לב לדבר אחד.",
      ],
      fr: [
        "Les yeux ici, tout le monde.",
        "Voici votre prochaine question à considérer...",
        "Bien, classe, à votre avis, de quoi parle celle-ci ?",
        "Celle-ci est liée à ce que nous avons étudié. Essayez de deviner comment.",
        "Avant que j'explique, je veux que chacun remarque une chose.",
      ],
      de: [
        "Alle mal herschauen.",
        "Hier ist eure nächste Frage zum Nachdenken...",
        "So, Klasse, was denkt ihr, worum es hier geht?",
        "Das hier hängt mit dem zusammen, was wir gelernt haben. Seht ihr wie?",
        "Bevor ich erkläre, möchte ich, dass jeder von euch eine Sache bemerkt.",
      ],
      zh: [
        "同学们，看这里。",
        "这是你们要思考的下一个问题...",
        "好，同学们，你们觉得这件讲的是什么？",
        "这件和我们学过的内容有关。看看你们能不能找到联系。",
        "在我讲解之前，我希望每个人注意一件事。",
      ],
      ja: [
        "皆さん、こちらを見てください。",
        "次に考えてほしい問いかけです...",
        "さあ、みんな、これは何についてだと思いますか？",
        "これは私たちが学んできたことと繋がっています。どう繋がるか考えてみて。",
        "説明する前に、一人ひとつ気づいたことを見つけてください。",
      ],
      ar: [
        "انتبهوا هنا، الجميع.",
        "إليكم سؤالكم التالي للتفكير...",
        "حسناً يا طلاب، برأيكم ما موضوع هذه؟",
        "هذه ترتبط بما كنا ندرسه. حاولوا معرفة كيف.",
        "قبل أن أشرح، أريد من كل واحد منكم أن يلاحظ شيئاً واحداً.",
      ],
    });
    arrivalSpoken = randomFrom(getLocalizedTemplate(fieldTripArrivals, language));
  }

  if (socialMode === "creator" && !isFirstStop) {
    const creatorArrivals: FullLanguageRecord<string[]> = langRecord({
      en: [
        "Notice the technique here...",
        "Look at the brushwork on this one.",
        "This is a masterclass in composition. Watch how...",
        "As a creative, you'll appreciate what happens next.",
        "From a maker's perspective, this is fascinating.",
      ],
      es: [
        "Fíjate en la técnica aquí...",
        "Mira las pinceladas en esta.",
        "Esto es una clase magistral de composición. Observa cómo...",
        "Como creativo, vas a apreciar lo que viene.",
        "Desde la perspectiva de un creador, esto es fascinante.",
      ],
      he: [
        "שים לב לטכניקה כאן...",
        "תסתכל על עבודת המכחול בזו.",
        "זו שיעור אמן בקומפוזיציה. שימו לב איך...",
        "כיוצרים, תעריכו את מה שבא עכשיו.",
        "מנקודת מבט של יוצר, זה מרתק.",
      ],
      fr: [
        "Observez la technique ici...",
        "Regardez le travail du pinceau.",
        "C'est un cours magistral de composition. Voyez comment...",
        "En tant que créatif, vous allez apprécier ce qui suit.",
        "Du point de vue d'un créateur, c'est fascinant.",
      ],
      de: [
        "Achten Sie auf die Technik hier...",
        "Schauen Sie sich die Pinselführung an.",
        "Das ist eine Meisterklasse in Komposition. Beachten Sie, wie...",
        "Als Kreative werden Sie das Folgende zu schätzen wissen.",
        "Aus der Perspektive eines Schaffenden ist das faszinierend.",
      ],
      zh: [
        "注意看这里的技法...",
        "看看这件作品的笔触。",
        "这是构图的大师课。注意看...",
        "作为创作者，你会欣赏接下来的内容。",
        "从创作者的角度来看，这非常迷人。",
      ],
      ja: [
        "ここの技法に注目してください...",
        "この作品の筆使いをご覧ください。",
        "これは構図のマスタークラスです。見てください...",
        "クリエイターとして、次の展開をきっと楽しめるでしょう。",
        "作り手の視点から見ると、これは魅力的です。",
      ],
      ar: [
        "لاحظوا التقنية هنا...",
        "انظروا إلى عمل الفرشاة في هذه.",
        "هذا درس في التكوين. لاحظوا كيف...",
        "كمبدعين، ستقدرون ما سيأتي بعد ذلك.",
        "من منظور الصانع، هذا ساحر.",
      ],
    });
    arrivalSpoken = randomFrom(getLocalizedTemplate(creatorArrivals, language));
  }

  if (socialMode === "visually_impaired" && !isFirstStop) {
    const viArrivals: FullLanguageRecord<string[]> = langRecord({
      en: [
        "I'll paint this picture for you with words...",
        "The texture you'd feel here is remarkable.",
        "Let me describe what's in front of us now.",
        "Close your eyes for a moment — let me set the scene.",
        "We're standing before something extraordinary. Let me walk you through it.",
      ],
      es: [
        "Les voy a pintar esta imagen con palabras...",
        "La textura que sentirían aquí es notable.",
        "Permítanme describir lo que tenemos enfrente.",
        "Cierren los ojos un momento — déjenme crear la escena.",
        "Estamos frente a algo extraordinario. Los guiaré.",
      ],
      he: [
        "אצייר לכם את התמונה הזו במילים...",
        "המרקם שהייתם מרגישים כאן מדהים.",
        "תנו לי לתאר מה לפנינו עכשיו.",
        "עצמו עיניים לרגע — תנו לי לבנות את הסצנה.",
        "אנחנו עומדים מול משהו יוצא דופן. אני אוביל אתכם.",
      ],
      fr: [
        "Je vais vous peindre cette image avec des mots...",
        "La texture que vous sentiriez ici est remarquable.",
        "Laissez-moi vous décrire ce qui se trouve devant nous.",
        "Fermez les yeux un instant — je vais planter le décor.",
        "Nous sommes devant quelque chose d'extraordinaire. Je vais vous guider.",
      ],
      de: [
        "Ich male Ihnen dieses Bild mit Worten...",
        "Die Textur, die Sie hier fühlen würden, ist bemerkenswert.",
        "Lassen Sie mich beschreiben, was vor uns liegt.",
        "Schließen Sie kurz die Augen — ich setze die Szene.",
        "Wir stehen vor etwas Außergewöhnlichem. Lassen Sie mich Sie durchführen.",
      ],
      zh: [
        "让我用语言为你描绘这幅画...",
        "你能触摸到的质感非常出色。",
        "让我来描述我们面前的东西。",
        "闭上眼睛一会儿——让我为你设定场景。",
        "我们面前是一件非凡的作品。让我带你了解。",
      ],
      ja: [
        "言葉でこの絵を描いてみましょう...",
        "ここで感じられる質感は驚くべきものです。",
        "今目の前にあるものを説明させてください。",
        "少し目を閉じてください——場面を描きます。",
        "今、特別なものの前に立っています。ご案内しますね。",
      ],
      ar: [
        "سأرسم لكم هذه الصورة بالكلمات...",
        "الملمس الذي ستشعرون به هنا رائع.",
        "دعوني أصف ما أمامنا الآن.",
        "أغمضوا أعينكم للحظة — دعوني أرسم المشهد.",
        "نحن أمام شيء استثنائي. دعوني أرشدكم خلاله.",
      ],
    });
    arrivalSpoken = randomFrom(getLocalizedTemplate(viArrivals, language));
  }

  if (socialMode === "speed" && !isFirstStop) {
    const speedArrivals: FullLanguageRecord<string[]> = langRecord({
      en: [
        "Quick one:",
        "Key thing:",
        "Don't miss:",
        "Next — fast take:",
        "Heads up:",
      ],
      es: [
        "Rápido:",
        "Clave:",
        "No te lo pierdas:",
        "Siguiente — en breve:",
        "Atención:",
      ],
      he: [
        "בקצרה:",
        "עיקר:",
        "אל תפספסו:",
        "הבא — במהירות:",
        "שימו לב:",
      ],
      fr: [
        "En bref :",
        "L'essentiel :",
        "À ne pas manquer :",
        "Suivant — en un mot :",
        "Attention :",
      ],
      de: [
        "Kurz und knapp:",
        "Das Wichtigste:",
        "Nicht verpassen:",
        "Weiter — Kurzfassung:",
        "Aufgepasst:",
      ],
      zh: [
        "快速看一下：",
        "重点：",
        "别错过：",
        "下一个——速览：",
        "注意：",
      ],
      ja: [
        "手短に：",
        "ポイント：",
        "見逃さないで：",
        "次——さっと：",
        "注目：",
      ],
      ar: [
        "باختصار:",
        "النقطة الرئيسية:",
        "لا تفوتوا:",
        "التالي — بسرعة:",
        "انتبهوا:",
      ],
    });
    arrivalSpoken = randomFrom(getLocalizedTemplate(speedArrivals, language));
  }

  if (socialMode === "relaxed" && !isFirstStop) {
    const relaxedArrivals: FullLanguageRecord<string[]> = langRecord({
      en: [
        "Take your time with this one...",
        "No rush — just enjoy.",
        "Whenever you're ready... here's the next one.",
        "Breathe. This one deserves a slow look.",
        "Easy does it. Let this one come to you.",
      ],
      es: [
        "Tómate tu tiempo con esta...",
        "Sin prisa — solo disfruta.",
        "Cuando estés listo... aquí está la siguiente.",
        "Respira. Esta merece una mirada lenta.",
        "Con calma. Deja que esta venga a ti.",
      ],
      he: [
        "קח את הזמן עם הזו...",
        "אין לחץ — פשוט תהנה.",
        "כשתהיה מוכן... הנה הבאה.",
        "תנשום. הזו ראויה למבט איטי.",
        "לאט לאט. תן לזה לבוא אליך.",
      ],
      fr: [
        "Prenez votre temps avec celle-ci...",
        "Pas de précipitation — profitez simplement.",
        "Quand vous serez prêt... voici la suivante.",
        "Respirez. Celle-ci mérite un regard posé.",
        "Doucement. Laissez-la venir à vous.",
      ],
      de: [
        "Nehmen Sie sich Zeit für dieses hier...",
        "Keine Eile — genießen Sie einfach.",
        "Wenn Sie bereit sind... hier ist das nächste.",
        "Atmen Sie. Dieses verdient einen ruhigen Blick.",
        "Ganz langsam. Lassen Sie es auf sich wirken.",
      ],
      zh: [
        "慢慢看这件...",
        "不着急——好好享受。",
        "准备好了的话... 这是下一件。",
        "深呼吸。这件值得慢慢看。",
        "慢慢来。让它自己走向你。",
      ],
      ja: [
        "これはゆっくりどうぞ...",
        "急がなくていいですよ。楽しんでください。",
        "準備ができたら... 次の作品です。",
        "深呼吸して。これはゆっくり見る価値があります。",
        "焦らずに。感じるままに。",
      ],
      ar: [
        "خذوا وقتكم مع هذه...",
        "لا عجلة — استمتعوا فقط.",
        "عندما تكونون مستعدين... ها هي التالية.",
        "تنفسوا. هذه تستحق نظرة هادئة.",
        "بهدوء. دعوها تأتي إليكم.",
      ],
    });
    arrivalSpoken = randomFrom(getLocalizedTemplate(relaxedArrivals, language));
  }

  if (socialMode === "analytical" && !isFirstStop) {
    const analyticalArrivals: FullLanguageRecord<string[]> = langRecord({
      en: [
        "Consider the evidence here...",
        "Note the composition and what it reveals.",
        "Let's examine the formal elements of this one.",
        "There's a structural argument being made here. See if you can read it.",
        "This one rewards close, careful looking.",
      ],
      es: [
        "Consideren la evidencia aquí...",
        "Noten la composición y lo que revela.",
        "Examinemos los elementos formales de esta.",
        "Hay un argumento estructural aquí. Vean si pueden leerlo.",
        "Esta recompensa la observación cuidadosa.",
      ],
      he: [
        "שקלו את הראיות כאן...",
        "שימו לב לקומפוזיציה ולמה שהיא חושפת.",
        "בואו נבחן את האלמנטים הצורניים של זו.",
        "יש כאן טיעון מבני. נסו לקרוא אותו.",
        "הזו מתגמלת הסתכלות קפדנית.",
      ],
      fr: [
        "Considérez les indices ici...",
        "Notez la composition et ce qu'elle révèle.",
        "Examinons les éléments formels de celle-ci.",
        "Il y a un argument structurel ici. Essayez de le lire.",
        "Celle-ci récompense l'observation attentive.",
      ],
      de: [
        "Betrachten Sie die Hinweise hier...",
        "Beachten Sie die Komposition und was sie zeigt.",
        "Untersuchen wir die formalen Elemente dieses Werks.",
        "Hier wird ein strukturelles Argument gemacht. Können Sie es erkennen?",
        "Dieses Werk belohnt genaues Hinsehen.",
      ],
      zh: [
        "考虑一下这里的线索...",
        "注意构图及其揭示的内容。",
        "让我们考察这件作品的形式元素。",
        "这里有一个结构性的论点。看看你能否读懂它。",
        "这件作品值得仔细审视。",
      ],
      ja: [
        "ここの証拠を考えてみてください...",
        "構図とそれが示すものに注目してください。",
        "この作品の形式的要素を検討しましょう。",
        "ここには構造的な主張があります。読み取れますか。",
        "この作品は注意深い観察に報います。",
      ],
      ar: [
        "تأملوا الأدلة هنا...",
        "لاحظوا التكوين وما يكشفه.",
        "لنفحص العناصر الشكلية لهذه.",
        "هناك حجة بنيوية هنا. حاولوا قراءتها.",
        "هذه تكافئ النظر الدقيق والمتأني.",
      ],
    });
    arrivalSpoken = randomFrom(getLocalizedTemplate(analyticalArrivals, language));
  }

  if (socialMode === "decolonial" && !isFirstStop) {
    const decolonialArrivals: FullLanguageRecord<string[]> = langRecord({
      en: [
        "Let's ask whose story this tells...",
        "Consider who made this — and who decided it belongs here.",
        "Before we admire this, let's think about what's missing from the story.",
        "This one raises some uncomfortable questions. Good.",
        "Who benefits from the way this is presented?",
      ],
      es: [
        "Preguntémonos de quién es esta historia...",
        "Consideren quién hizo esto — y quién decidió que pertenece aquí.",
        "Antes de admirar, pensemos en lo que falta de la historia.",
        "Esta plantea preguntas incómodas. Bien.",
        "¿Quién se beneficia de cómo se presenta esto?",
      ],
      he: [
        "בואו נשאל את מי הסיפור הזה מספר...",
        "חשבו מי יצר את זה — ומי החליט שזה שייך כאן.",
        "לפני שנתפעל, נחשוב מה חסר מהסיפור.",
        "הזו מעלה שאלות לא נוחות. טוב.",
        "מי נהנה מהאופן שבו זה מוצג?",
      ],
      fr: [
        "Demandons-nous de qui cette œuvre raconte l'histoire...",
        "Réfléchissez à qui a fait ceci — et qui a décidé que ça a sa place ici.",
        "Avant d'admirer, pensons à ce qui manque dans ce récit.",
        "Celle-ci pose des questions dérangeantes. Tant mieux.",
        "Qui profite de la manière dont c'est présenté ?",
      ],
      de: [
        "Fragen wir uns, wessen Geschichte hier erzählt wird...",
        "Überlegen Sie, wer das geschaffen hat — und wer entschied, dass es hierher gehört.",
        "Bevor wir bewundern, denken wir darüber nach, was in der Geschichte fehlt.",
        "Dieses Werk wirft unbequeme Fragen auf. Gut so.",
        "Wer profitiert davon, wie das hier präsentiert wird?",
      ],
      zh: [
        "让我们问问这讲的是谁的故事...",
        "想想是谁创造了它——又是谁决定它属于这里。",
        "在欣赏之前，让我们想想故事中缺失了什么。",
        "这件作品提出了一些不舒服的问题。很好。",
        "谁从这种展示方式中受益？",
      ],
      ja: [
        "これが誰の物語を語っているのか考えてみましょう...",
        "誰がこれを作ったのか、そして誰がここに置くと決めたのか。",
        "賞賛する前に、語られていないことについて考えましょう。",
        "この作品は居心地の悪い問いを投げかけます。それでいいのです。",
        "この展示の仕方で得をするのは誰でしょう？",
      ],
      ar: [
        "لنسأل: قصة مَن يرويها هذا العمل؟",
        "فكروا مَن صنع هذا — ومَن قرر أنه ينتمي هنا.",
        "قبل أن نعجب، لنفكر فيما يغيب عن القصة.",
        "هذه تطرح أسئلة غير مريحة. وهذا جيد.",
        "مَن يستفيد من طريقة عرض هذا؟",
      ],
    });
    arrivalSpoken = randomFrom(getLocalizedTemplate(decolonialArrivals, language));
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
  
  // ─── WARM-UP CONTEXT ADJUSTMENT ────────────────────────────────────
  // Warm-up stops should feel intimate and scene-setting, not analytical.
  // Prepend the warm-up guidance tone and keep it conversational.
  // ───────────────────────────────────────────────────────────────────
  if (data.isWarmUp && data.warmUpToneGuidance) {
    // The tone guidance tells the content HOW to be presented —
    // we weave it into the context as a warm-up framing.
    const warmUpFraming = langRecord({
      en: `This is the kind of piece that rewards a closer look. Most people rush past it, but it has a story worth hearing.`,
      es: `Este es el tipo de pieza que recompensa una mirada más cercana. La mayoría pasa de largo, pero tiene una historia que vale la pena escuchar.`,
      he: `זה סוג היצירה שמתגמלת מבט מקרוב. רוב האנשים ממהרים לעבור, אבל יש לה סיפור ששווה לשמוע.`,
      fr: `C'est le genre de pièce qui récompense un regard attentif. La plupart des gens passent devant, mais elle a une histoire qui vaut la peine d'être entendue.`,
      de: `Das ist die Art von Stück, das einen genaueren Blick belohnt. Die meisten eilen daran vorbei, aber es hat eine Geschichte, die es wert ist, gehört zu werden.`,
      zh: `这是那种值得仔细欣赏的作品。大多数人匆匆而过，但它有一个值得倾听的故事。`,
      ja: `これは近くで見る価値のある作品です。多くの人が通り過ぎますが、聞く価値のある物語があります。`,
      ar: `هذا النوع من القطع يكافئ من يتأمله عن قرب. معظم الناس يمرون بسرعة، لكن لديها قصة تستحق السماع.`,
    });
    contextSpoken = `${getLocalizedTemplate(warmUpFraming, language)} ${contextSpoken}`;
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
      stopIndex,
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
      transitionSpoken = `${hookText} ${transitionSpoken}`;
    }
  }

  // ── MODE-SPECIFIC TRANSITION ADJUSTMENTS ─────────────────────────────
  if (!isLastStop && transitionSpoken) {
    transitionSpoken = applyModeTransition(transitionSpoken, socialMode, language, stopIndex, totalStops);
  }

  // ── MODE-SPECIFIC CLOSING (last stop only) ───────────────────────────
  if (isLastStop && !data.journeyClosingText) {
    const modeClosing = generateModeClosing(socialMode, language, museumName || "this museum");
    if (modeClosing) {
      transitionSpoken = modeClosing;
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
    const briefTemplates: FullLanguageRecord<string[]> = langRecord({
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
    });

    const briefArrival = data.backReference
      ? `${data.backReference} ${randomFrom(getLocalizedTemplate(briefTemplates, language))}`
      : randomFrom(getLocalizedTemplate(briefTemplates, language));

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
  const finalTransition = replaceSystemPhrases(transitionSpoken, language);
  const finalWalking = replaceSystemPhrases(walkingSpoken, language);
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
    const resonanceIntro: FullLanguageRecord<string[]> = langRecord({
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
    });
    const intro = randomFrom(getLocalizedTemplate(resonanceIntro, language));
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
  const spatialPatterns: FullLanguageRecord<RegExp[]> = langRecord({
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
    fr: [
      /(?:tenez-vous|approchez|venez)\s+(?:ici|plus près)/i,
      /(?:regardez|tournez)\s+(?:vers|à)/i,
      /(?:en face de|à côté de|près de)/i,
    ],
    de: [
      /(?:stehen|kommen|treten)\s+(?:Sie|hier|näher)/i,
      /(?:schauen|drehen)\s+(?:Sie|sich)/i,
      /(?:vor|neben|in der Nähe)/i,
    ],
  });
  
  const patterns = getLocalizedTemplate(spatialPatterns, language);
  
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
  const hintPatterns: FullLanguageRecord<RegExp[]> = langRecord({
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
    fr: [
      /(?:ensuite|maintenant|puis)\s+(?:nous|allons|je vais)/i,
      /(?:suivez-moi|par ici|venez)/i,
    ],
    de: [
      /(?:als nächstes|jetzt|dann)\s+(?:werden wir|lassen Sie uns)/i,
      /(?:folgen Sie mir|hier entlang|kommen Sie)/i,
    ],
  });
  
  const patterns = getLocalizedTemplate(hintPatterns, language);
  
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

  const templates = WALKING_TEMPLATES[language];
  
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
  
  const endings: FullLanguageRecord<Record<string, string[]>> = langRecord({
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
    fr: {
      highlights: ["Remarquez comment l'artiste a capturé ce moment.", "Qu'est-ce qui vous frappe ?"],
      deep: ["Considérez le contexte historique ici.", "Il y a tant de profondeur à explorer."],
      chill: ["Assez fascinant, non ?", "Prenez votre temps avec celui-ci."],
    },
    de: {
      highlights: ["Beachten Sie, wie der Künstler diesen Moment eingefangen hat.", "Was fällt Ihnen auf?"],
      deep: ["Bedenken Sie den historischen Kontext.", "Es gibt so viel Tiefe zu erkunden."],
      chill: ["Ziemlich faszinierend, nicht wahr?", "Nehmen Sie sich Zeit damit."],
    },
    zh: {
      highlights: ["注意艺术家是如何捕捉这一刻的。", "什么最引人注目？"],
      deep: ["考虑一下这里的历史背景。", "有太多深度值得探索。"],
      chill: ["很迷人，对吧？", "慢慢来。"],
    },
    ja: {
      highlights: ["この瞬間をどう捉えたか注目してください。", "何が印象に残りますか？"],
      deep: ["ここでの歴史的背景を考えてみてください。", "探求すべき深さがたくさんあります。"],
      chill: ["なかなか魅力的ですよね？", "ゆっくりご覧ください。"],
    },
    ar: {
      highlights: ["لاحظ كيف التقط الفنان هذه اللحظة.", "ما الذي يلفت انتباهك؟"],
      deep: ["فكّر في السياق التاريخي هنا.", "هناك الكثير من العمق لاستكشافه."],
      chill: ["مثير للاهتمام، أليس كذلك؟", "خذ وقتك مع هذه."],
    },
  });
  
  if (sentences.length <= 2) {
    // If description is short, add some context
    const shortContexts: FullLanguageRecord<{ created: string; is: string; notice: string }> = langRecord({
      en: { created: "was created", is: "is", notice: "Let your eyes trace the surface slowly — there are stories in the smallest choices." },
      es: { created: "fue creado", is: "es", notice: "Tómate tu tiempo para notar los detalles que llamen tu atención." },
      he: { created: "נוצר", is: "הוא", notice: "קח את הזמן שלך לשים לב לפרטים שמושכים את עינך." },
      fr: { created: "a été créé", is: "est", notice: "Laissez votre regard parcourir lentement la surface — il y a des histoires dans les plus petits détails." },
      de: { created: "wurde geschaffen", is: "ist", notice: "Lassen Sie Ihren Blick langsam über die Oberfläche gleiten — in den kleinsten Details stecken Geschichten." },
      zh: { created: "被创作于", is: "是", notice: "让你的目光慢慢扫过表面——最小的细节中也有故事。" },
      ja: { created: "に作られた", is: "は", notice: "ゆっくりと表面をたどってみてください——細部にも物語が隠されています。" },
      ar: { created: "تم إنشاؤه", is: "هو", notice: "دع عينيك تتتبع السطح ببطء — هناك قصص في أصغر التفاصيل." },
    });
    const ctx = shortContexts[language];
    return `${title} ${attribution ? `${ctx.created} ${attribution}. ` : `${ctx.is} `}${description} ${ctx.notice}`;
  }
  
  // For longer descriptions, take 2-4 sentences
  const deepContent = sentences.slice(0, Math.min(4, sentences.length)).join(" ");
  
  // Add a reflective ending based on vibe
  const langEndings = getLocalizedTemplate(endings, language);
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

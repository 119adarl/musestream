/**
 * =============================================================================
 * TOUR SCRIPTWRITER (Stage 2 of 2) - STORY-FIRST NARRATION
 * =============================================================================
 * 
 * Writes guideScriptSSML for each stop in a planned tour.
 * 
 * =============================================================================
 * CRITICAL: STORY-FIRST, NOT OBJECT-FIRST
 * =============================================================================
 * 
 * The guide must NEVER start a stop by naming the object or gallery.
 * Each stop must begin with a story, question, tension, or moment in time.
 * Only AFTER the hook, the guide reveals what the object is.
 * 
 * NARRATION ORDER (enforced):
 *   1) STORY HOOK - A question, tension, or moment in time
 *   2) HUMAN CONTEXT - Who made this? Why? What were they feeling?
 *   3) REVEAL - NOW we say what the object is
 *   4) VIVID DETAIL - "Notice this..." with specific observation
 *   5) WHY IT MATTERS - Connection to the visitor
 *   6) GUIDE INTUITION - Natural judgment (linger, skip, etc.)
 *   7) TRANSITION - Lead to next stop
 * 
 * EXAMPLES:
 *   ❌ "This is a 15th-century mask from..."
 *   ❌ "Welcome to Gallery 3. Here we see..."
 *   ❌ "Before you is Monet's Water Lilies..."
 *   
 *   ✅ "Imagine standing here 600 years ago, watching this being worn..."
 *   ✅ "A young artist, broke and desperate, made a choice that..."
 *   ✅ "What if you could never see your home again? That question..."
 * 
 * =============================================================================
 * GUIDE INTUITION AND JUDGMENT
 * =============================================================================
 * 
 * The guide must occasionally:
 * - Suggest lingering longer: "This one rewards a slower look."
 * - Acknowledge pacing: "This is a quieter moment in our tour."
 * - Acknowledge when something may not be for everyone:
 *   "If this doesn't speak to you, that's okay—let's move on."
 * 
 * Intuition types:
 * - linger: "Take your time with this one"
 * - optional: "Not everyone connects with this one, and that's fine"
 * - skippable: "A quieter moment — take it at your own pace"
 * - hidden-gem: "Most people walk right past this. Their loss."
 * - essential: (no intuition phrase - these are must-sees)
 * 
 * The guide speaks these INTUITIVELY, not as options or buttons.
 * 
 * VALIDATION:
 *   If the first sentence mentions gallery number or object title → REJECT
 * 
 * THE SCRIPTWRITER MUST:
 * - Use SHORT SENTENCES (max 12 words preferred, 15 hard cap)
 * - Include "Stand with me..." / "Notice this..." spatial language
 * - Include exactly 1 VIVID DETAIL per stop
 * - Include exactly 1 HUMAN CONNECTION per stop
 * - Sound like a real guide, not a textbook
 * - START WITH STORY, NOT OBJECT
 * - SPEAK INTUITION NATURALLY
 * - Use DAILY LANGUAGE — no academic jargon, passive voice clusters, or
 *   encyclopedia phrasing ("exemplifies", "is noteworthy", "scholars note")
 * - Provide CONTEXT BEFORE NAME — set the scene, THEN reveal the object
 * - Use COLLOQUIAL PHRASING occasionally: "Here's the thing", "Honestly?",
 *   "Get this", "Between you and me —"
 * - REJECT TEXTBOOK SCRIPTS — if a script reads like a museum placard or
 *   Wikipedia article, it is rejected.  Tour narration must sound human.
 * 
 * INPUT: PlannedTour from the Planner
 * OUTPUT: Scripted stops with guideScriptSSML
 */

import type { Language } from "./i18n/languages";
import type { PlannedTour, PlannedStop, GuideThinking, MeaningLayers, TourMode, TourModeConfig, EngagementPrompt, VisitorProfile } from "./tour-planner";
import { resolveModeConfig, FIRST_TIMER_VISITOR_PROFILE, DEFAULT_VISITOR_PROFILE } from "./tour-planner";
import { replaceJargon } from "./first-timer";
import {
  selectDateTransition,
  selectDatePrompt,
  selectDateSilence,
  selectWhisperedAside,
  trimFactsForDateMode,
  softenAuthoritativeTone,
  buildDateClosing,
  buildDateWelcome,
  getDateComfortScore,
  generateSkipSuggestion,
  resetDateTourState,
} from "./date-mode";
import {
  adjustPOVForGroup,
  softenForGroup,
  selectGroupPoll,
  selectGroupTransition,
  selectPhotoStop,
  selectExpertiseBridge,
  selectBoredomAcknowledgment,
  selectRegroupCue,
  selectGroupSilence,
  selectEnergyReset,
  selectOptionalDepth,
  selectSplitOpinion,
  buildGroupWelcome,
  buildGroupClosing,
} from "./group-mode";
import {
  translateVisualToSensory,
  enrichColorsWithAssociations,
  describeScaleForBlindVisitor,
  getTactileDescription,
  selectSpatialWalkingCue,
  selectEnvironmentCue,
  selectPacingPause,
  selectVISilence,
  selectVIArrival,
  getVISpatialPhrase,
  buildVisuallyImpairedWelcome,
  buildVisuallyImpairedClosing,
} from "./visually-impaired-mode";
import {
  stripFluff,
  selectEpistemicMarker,
  selectLogicalConnector,
  selectAnalyticalHook,
  auditEvidenceLinks,
  buildAnalyticalWelcome,
  buildAnalyticalClosing,
} from "./analytical-mode";
import {
  stripColonialTerms,
  detectPanEthnicGeneralizations,
  selectDecolonialHook,
  selectProvenanceQuestion,
  selectCulturalVoiceBridge,
  selectLivingTraditionReminder,
  selectDecolonialSilence,
  buildDecolonialWelcome,
  buildDecolonialClosing,
} from "./decolonial-mode";
import {
  compressForSpeed,
  stripPreambles,
  stripTrailingReflections,
  truncateToWordLimit,
  buildSpeedWelcome,
  buildSpeedClosing,
  selectSpeedTransition,
  selectSkipOffer,
  SPEED_WORD_LIMITS,
} from "./speed-mode";
import {
  simplifyVocabulary,
  simplifyVocabularyDeep,
  splitLongSentences,
  splitLongSentencesDeep,
  generateStopRecap,
  generateRunningRecap,
  selectRelaxedTransition,
  selectRelaxedCheckIn,
  buildRelaxedWelcome,
  buildRelaxedClosing,
  selectRepetitionMarker,
  injectBreathingPauses,
  pauseMarkersToSSML,
  generateParaphraseRestatement,
  insertMidNarrationCheckIn,
  extractMainIdea,
  generateCrossStopBridge,
  RELAXED_MAX_FK_GRADE,
  RELAXED_SSML_RATE,
  RELAXED_SSML_VOLUME,
} from "./relaxed-mode";
import {
  selectAttentionSignal,
  generateLearningObjective,
  generateStudentRecap,
  generateLearningSummary,
  selectStudentEngagementHook,
  selectWandererRecovery,
  selectFieldTripTransition,
  buildFieldTripWelcome,
  buildFieldTripClosing,
  FIELD_TRIP_SSML_RATE,
  FIELD_TRIP_SSML_VOLUME,
} from "./field-trip-engine";
import type { GradeLevel, SubjectArea } from "./field-trip-engine";
import {
  upgradeShallowInsights,
  auditForShallowInsight,
  selectCitationForContext,
  selectCrossMuseumRef,
  selectConceptForStop,
  generateConceptIntroduction,
  generateConceptBackReference,
  generateConceptForwardSeed,
  selectIntellectualTransition,
  selectIntellectualSilence,
  selectHistoriographicShift,
  selectDomainPrompt,
  CONCEPT_DOMAIN_MAP,
  buildIntellectualWelcome,
  buildIntellectualClosing,
  detectWeakComparisons,
  type ConceptStackEntry,
  type ConceptDomain,
} from "./intellectual-depth-mode";
import { BACK_REFERENCE_PHRASES } from "./tour-memory";
import { buildAccessPolicy } from "@/types/tour";
import { scoreNarrativeContinuity, type NarrativeBeats, type NarrativeContinuityScore } from "./narrative-engine";
import {
  generateReflectiveConclusion,
  generateShortReflectiveConclusion,
  type ReflectiveConclusionContext,
} from "./reflective-conclusion";
import {
  type GuideCharacter,
  getGuideSignatureEnding,
} from "./tts/guide-characters";
import { VariationTracker } from "./variation-engine";
import type { PacingScore, PacingPhase } from "@/types/tour";

// =============================================================================
// FULL INTENTIONAL SILENCE (AGENTS.md Rule #9)
// =============================================================================
//
// At least one stop must include: "Let's stop talking for a moment and just look."
// Silence duration: 5-10 seconds (intentional, not accidental)
//
// The guide speaks the prompt, then the SSML contains [SILENCE: 8 seconds]
// which the TTS pipeline converts to actual silent audio. The visit page
// shows a special dimmed UI during the silence.
// =============================================================================

/** Approved silence prompts from AGENTS.md rule #9 */
export const APPROVED_SILENCE_PROMPTS: Record<string, string[]> = {
  en: [
    "Let's stop talking for a moment and just look.",
    "I'm going to be quiet now. Just take it in.",
    "No words for this one. Just... be here with it.",
    "Sometimes the best thing a guide can do is shut up. This is one of those times.",
    "Take a breath. Really see it. I'll wait.",
  ],
  es: [
    "Dejemos de hablar un momento y solo miremos.",
    "Voy a guardar silencio ahora. Solo absórbelo.",
    "No hay palabras para esto. Solo... estén aquí con ello.",
    "A veces lo mejor que un guía puede hacer es callarse. Este es uno de esos momentos.",
    "Respiren profundo. De verdad mírenlo. Esperaré.",
  ],
  he: [
    "בואו נפסיק לדבר לרגע ופשוט נסתכל.",
    "אני הולך להיות בשקט עכשיו. פשוט קלטו את זה.",
    "אין מילים לזה. פשוט... תהיו כאן עם זה.",
    "לפעמים הדבר הכי טוב שמדריך יכול לעשות הוא לשתוק. זה אחד הרגעים האלה.",
    "קחו נשימה. באמת תראו את זה. אני אחכה.",
  ],
  fr: [
    "Arrêtons de parler un instant et regardons simplement.",
    "Je vais me taire maintenant. Laissez-vous imprégner.",
    "Pas de mots pour celui-ci. Soyez simplement... ici avec.",
    "Parfois, la meilleure chose qu'un guide puisse faire, c'est se taire. C'est un de ces moments.",
    "Prenez une respiration. Regardez vraiment. J'attendrai.",
  ],
  de: [
    "Hören wir einen Moment auf zu reden und schauen einfach.",
    "Ich werde jetzt still sein. Nehmen Sie es einfach auf.",
    "Keine Worte dafür. Seien Sie einfach... hier damit.",
    "Manchmal ist das Beste, was ein Führer tun kann, den Mund zu halten. Dies ist einer dieser Momente.",
    "Atmen Sie tief ein. Schauen Sie wirklich hin. Ich warte.",
  ],
};

/** Default silence duration in seconds (within 5-10 range) */
export const FULL_SILENCE_DURATION_SEC = 8;

/**
 * Pick an approved silence prompt for a given language and stop index.
 * Deterministic (based on stop index) for consistency across regenerations.
 */
export function pickSilencePrompt(language: string, stopIndex: number): string {
  const pool = APPROVED_SILENCE_PROMPTS[language] || APPROVED_SILENCE_PROMPTS.en;
  return pool[Math.abs(stopIndex * 7 + 3) % pool.length];
}

// =============================================================================
// PACING ENFORCEMENT (AGENTS.md Rule #8: Tour Pacing Policy)
// =============================================================================
//
// Phase word count ranges:
//   - opening (first 25%): max 120 words
//   - middle  (25%-75%):   150-250 words
//   - closing (final 25%): 100-180 words
//
// Depth enforcement:
//   - opening: Flesch-Kincaid grade ≤ 8 (simple vocabulary)
//   - middle:  domain terms allowed (no grade cap)
//   - closing: must reference at least one earlier stop by name
// =============================================================================

/** Word count limits per pacing phase */
export const PACING_WORD_LIMITS: Record<PacingPhase, { min: number; max: number }> = {
  opening: { min: 50, max: 120 },
  middle:  { min: 150, max: 250 },
  closing: { min: 100, max: 180 },
};

/** Target Flesch-Kincaid grade for opening stops */
export const OPENING_MAX_FK_GRADE = 8;

/**
 * Determine the pacing phase of a stop based on its index and total count.
 * Uses the same 25%-50%-25% split as AGENTS.md rule #8.
 */
export function determinePacingPhase(stopIndex: number, totalStops: number): PacingPhase {
  if (totalStops <= 2) {
    return stopIndex === 0 ? "opening" : "closing";
  }
  if (totalStops <= 4) {
    if (stopIndex === 0) return "opening";
    if (stopIndex >= totalStops - 1) return "closing";
    return "middle";
  }
  const progress = stopIndex / (totalStops - 1);
  if (progress < 0.25) return "opening";
  if (progress >= 0.75) return "closing";
  return "middle";
}

/**
 * Estimate Flesch-Kincaid grade level for a text.
 *
 * FK Grade = 0.39 × (words/sentences) + 11.8 × (syllables/words) − 15.59
 *
 * Uses a simple heuristic syllable counter (vowel groups).
 */
export function estimateFleschKincaidGrade(text: string): number {
  if (!text || text.trim().length === 0) return 0;

  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const words = text.split(/\s+/).filter(w => w.length > 0);

  if (sentences.length === 0 || words.length === 0) return 0;

  let totalSyllables = 0;
  for (const word of words) {
    totalSyllables += countSyllables(word);
  }

  const wordsPerSentence = words.length / sentences.length;
  const syllablesPerWord = totalSyllables / words.length;

  const grade = 0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59;
  return Math.max(0, Math.round(grade * 10) / 10);
}

/**
 * Count syllables in a word using a vowel-group heuristic.
 * Not perfect, but sufficient for readability scoring.
 */
function countSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, "");
  if (clean.length <= 2) return 1;

  // Count vowel groups
  const vowelGroups = clean.match(/[aeiouy]+/g);
  let count = vowelGroups ? vowelGroups.length : 1;

  // Subtract silent -e at end (unless the word is very short)
  if (clean.endsWith("e") && clean.length > 3) count--;

  // Common suffixes that add syllables
  if (clean.endsWith("le") && clean.length > 3 && !/[aeiouy]/.test(clean[clean.length - 3])) count++;

  return Math.max(count, 1);
}

/**
 * Find references to earlier stop titles within a script.
 * Returns an array of matched stop titles.
 */
export function findBackReferences(
  script: string,
  earlierStopTitles: string[],
): string[] {
  if (!script || earlierStopTitles.length === 0) return [];
  const lower = script.toLowerCase();
  const found: string[] = [];

  for (const title of earlierStopTitles) {
    if (!title || title.length < 3) continue;
    // Check for the full title or a significant portion (first 3+ words)
    const titleLower = title.toLowerCase();
    const titleWords = titleLower.split(/\s+/);
    // Match full title or first 3 words (for long titles)
    const shortTitle = titleWords.slice(0, Math.min(3, titleWords.length)).join(" ");
    if (lower.includes(titleLower) || (shortTitle.length >= 5 && lower.includes(shortTitle))) {
      found.push(title);
    }
    // Also match artist name if it's in the title
    // E.g., "Monet" in "Water Lilies by Monet"
  }

  return found;
}

/**
 * Compute the full PacingScore for a stop.
 */
export function computePacingScore(
  plainText: string,
  stopIndex: number,
  totalStops: number,
  earlierStopTitles: string[],
): PacingScore {
  const phase = determinePacingPhase(stopIndex, totalStops);
  const wordCount = plainText.split(/\s+/).filter(w => w.length > 0).length;
  const limits = PACING_WORD_LIMITS[phase];
  const readingGradeLevel = estimateFleschKincaidGrade(plainText);
  const backReferences = phase === "closing"
    ? findBackReferences(plainText, earlierStopTitles)
    : [];

  // shortEnough: within the max word count for this phase
  const shortEnough = wordCount <= limits.max;

  // deepEnough: for opening, FK grade ≤ 8; for middle, word count ≥ min;
  // for closing, word count ≥ min
  let deepEnough: boolean;
  switch (phase) {
    case "opening":
      deepEnough = readingGradeLevel <= OPENING_MAX_FK_GRADE;
      break;
    case "middle":
      deepEnough = wordCount >= limits.min;
      break;
    case "closing":
      deepEnough = wordCount >= limits.min;
      break;
  }

  // reflectiveEnough: closing stops must reference at least one earlier stop
  const reflectiveEnough = phase === "closing"
    ? backReferences.length > 0
    : true; // non-closing stops automatically pass

  return {
    phase,
    wordCount,
    shortEnough,
    deepEnough,
    reflectiveEnough,
    readingGradeLevel,
    backReferences,
  };
}

/**
 * Trim a plain text to fit within a word limit.
 * Removes acts from the end (preserving the hook and first content acts).
 * Returns trimmed text with preserved sentence boundaries.
 */
export function trimToWordLimit(text: string, maxWords: number): string {
  const words = text.split(/\s+/).filter(w => w.length > 0);
  if (words.length <= maxWords) return text;

  // Take only maxWords words, then backtrack to a sentence boundary
  const truncated = words.slice(0, maxWords).join(" ");
  const lastSentenceEnd = Math.max(
    truncated.lastIndexOf("."),
    truncated.lastIndexOf("!"),
    truncated.lastIndexOf("?"),
  );
  if (lastSentenceEnd > truncated.length * 0.5) {
    return truncated.substring(0, lastSentenceEnd + 1);
  }
  return truncated + "...";
}

// =============================================================================
// TYPES
// =============================================================================

/**
 * Which layers were spoken at this stop
 */
export interface SpokenLayers {
  surface: boolean;
  deeper: boolean;
  human: boolean;
  /** If deeper was offered but not spoken yet */
  deeperOffered: boolean;
}

/**
 * A scripted stop with complete guide script
 */
export interface ScriptedStop extends PlannedStop {
  guideScriptSSML: string;
  guideScriptPlainText: string;
  guideScriptDurationSec: number;
  
  /** Which layers were included in this script */
  spokenLayers: SpokenLayers;
  
  /** Optional deeper layer script (spoken only if user is curious) */
  deeperLayerScriptSSML?: string;
  deeperLayerPlainText?: string;
  
  /**
   * First-timer-friendly label for the "go deeper" button.
   * Instead of "Want to go deeper?" (which sounds intimidating),
   * uses "Want to hear more about this?" or similar plain language.
   */
  deeperLayerLabel?: string;
  
  /** Interactive engagement prompt SSML (spoken at end of stop) */
  engagementPromptSSML?: string;
  engagementPromptPlainText?: string;
  
  /** Related-story script (played when visitor accepts a related-story prompt) */
  relatedStorySSML?: string;
  relatedStoryPlainText?: string;

  /**
   * Walking commentary — spoken WHILE the visitor walks toward this stop.
   * Played between the previous stop's script and this stop's script.
   * Undefined for the first stop (orientation covers that walk).
   */
  walkingCommentarySSML?: string;
  walkingCommentaryPlainText?: string;

  /**
   * Reflective check-in — an interactive dialogue moment after this stop.
   * The guide asks a question, the visitor responds (voice/button), and
   * the guide adapts.  Played after the stop script finishes.
   */
  checkInScriptSSML?: string;
  checkInPlainText?: string;

  /**
   * Imagination prompt — brief, optional invitation to imagine a sound,
   * past scene, or human moment.  Delivered softly as part of the stop.
   * 2–3 stops per tour may include one.
   */
  imaginationPromptSSML?: string;
  imaginationPromptPlainText?: string;

  /**
   * Pacing compliance score (AGENTS.md rule #8).
   * Measures whether the stop's content matches its position in the
   * narrative arc.
   */
  pacingScore?: PacingScore;

  /**
   * AGENTS.md rule #9: Full intentional silence (5-10 seconds).
   * When true, this stop includes a spoken silence prompt followed by
   * actual silence in the audio. The visit page shows a special dimmed UI.
   */
  hasFullSilence?: boolean;

  /** Duration of the full silence in seconds (5-10) */
  fullSilenceDurationSec?: number;

  /** The spoken prompt text before the silence */
  fullSilencePrompt?: string;
}

/**
 * A complete scripted tour
 */
export interface ScriptedTour extends Omit<PlannedTour, "stops"> {
  stops: ScriptedStop[];

  /**
   * Orientation script — MUST be played BEFORE the opening and the first
   * object stop.  Grounds the visitor in the museum and previews the story.
   * No tour may begin with object commentary — orientation comes first.
   */
  orientationScriptSSML: string;
  orientationPlainText: string;

  openingScriptSSML: string;
  closingScriptSSML: string;
  
  /**
   * Final reflection script - the personal takeaway that leaves visitors changed.
   * 
   * SPOKEN VERY SLOWLY. Focus on:
   * - Universal human themes
   * - Meaning, not facts
   * - Invitation to feel, not quiz
   */
  finalReflectionScriptSSML: string;
  finalReflectionPlainText: string;

  /**
   * Reflective conclusion — the tour's final movement that:
   *   1. Revisits the full narrative arc (start → climax → resolution)
   *   2. Connects the theme to today's human experience
   *   3. Suggests future exhibits / related galleries / return visits
   *   4. Invites personal reflection (a feeling, not a quiz)
   */
  reflectiveConclusionSSML: string;
  reflectiveConclusionPlainText: string;
  /** Structured segments for UI rendering (optional) */
  reflectiveConclusionSegments?: import("./reflective-conclusion").ReflectiveConclusion;

  /**
   * "After you leave" — a soft, almost whispered parting thought.
   * Spoken as the very last thing, after all other closing segments.
   */
  afterYouLeaveSSML: string;
  afterYouLeavePlainText: string;

  /**
   * Access policy: declares which features are free and which are premium.
   * Core narrative and guidance are always free.
   */
  accessPolicy: import("@/types/tour").TourAccessPolicy;

  /**
   * Narrative continuity score — how well the tour tells a coherent story.
   * A score < 60 means the tour was flagged as a "fact list" and should be
   * replanned or rejected.
   */
  narrativeContinuityScore?: import("./narrative-engine").NarrativeContinuityScore;

  /**
   * Guide signature ending — a personal closing cadence unique to the
   * guide personality.  Includes a subtle recurring phrase that becomes
   * the guide's verbal fingerprint across tours.
   */
  guideSignatureSSML?: string;
  guideSignaturePlainText?: string;
  guideSignatureRecurringPhrase?: string;

  /**
   * Revisit hooks — 1–2 gentle references to uncovered areas, future
   * visits, or alternate tour paths.  Never framed as upsell.
   */
  revisitHooksSSML?: string;
  revisitHooksPlainText?: string;
}

// =============================================================================
// SSML HELPERS
// =============================================================================

/**
 * Wrap text in SSML tags
 */
function wrapSSML(content: string): string {
  return `<speak>${content}</speak>`;
}

/**
 * Add a pause
 */
function pause(ms: number): string {
  return `<break time="${ms}ms"/>`;
}

/**
 * Add emphasis
 */
function emphasis(text: string, level: "strong" | "moderate" | "reduced" = "moderate"): string {
  return `<emphasis level="${level}">${text}</emphasis>`;
}

/**
 * Slow down speech
 */
/**
 * CADENCE FIX: "slow" = ~75% in most TTS engines, which produces
 * a funeral crawl. 88% is noticeably slow but still human-paced.
 * Reserve this for genuinely weighty single sentences, never paragraphs.
 */
function slow(text: string): string {
  return `<prosody rate="88%">${text}</prosody>`;
}

/**
 * Whisper-soft delivery for intimate moments
 */
/**
 * CADENCE FIX: "slow" in soft() dragged intimate moments into drone.
 * 92% + soft volume = gentle and warm without crawling.
 */
function soft(text: string): string {
  return `<prosody volume="soft" rate="92%">${text}</prosody>`;
}

/**
 * Contemplative delivery — slower, gentle, but not funereal.
 * Audio guides default to "museum voice" (x-slow, soft). Human guides
 * slow down but still have warmth and presence.
 */
/**
 * CADENCE FIX: "slow" = ~75% in most TTS engines, which drags reflections
 * into funeral pace. 90% is perceptibly thoughtful without inducing sleep.
 */
function contemplative(text: string): string {
  return `<prosody rate="90%">${text}</prosody>`;
}

/**
 * Energised delivery for moments of discovery.
 * Human guides speed up when they're excited about something. This
 * should feel like a person leaning forward, not an audio guide.
 */
function lively(text: string): string {
  return `<prosody rate="110%">${text}</prosody>`;
}

/**
 * Measured delivery for weighty content — conversational speed.
 * 95% is indistinguishable from normal in most TTS engines.
 */
function measured(text: string): string {
  return `<prosody rate="95%">${text}</prosody>`;
}

// =============================================================================
// NATURAL STORYTELLER SCRIPT FILTER
// =============================================================================
//
// Every text block destined for TTS passes through `naturalizeText()`.
//
// RULES:
//   1. SHORT SENTENCES — max 12 words preferred, 15 hard cap.
//      Long sentences are split at natural clause boundaries.
//   2. CONTEXT BEFORE NAME — the object/artist name must never appear in
//      the first clause of a sentence.  Set the scene first.
//   3. DAILY LANGUAGE — academic/textbook phrasing is replaced with
//      conversational equivalents.
//   4. COLLOQUIAL COLOR — occasional guide phrases are injected to
//      keep the delivery warm and personal.
//
// ANTI-PATTERNS (detected by `detectTextbookStyle`):
//   "This work exemplifies…", "It is noteworthy that…", passive voice
//   density, citation-style date ranges, Wikipedia-style parentheticals.
//   Rejected scripts get a warning + suggested rewrite direction.
//
// Usage: call `naturalizeText(text)` on raw narration text BEFORE
// passing it to `enrichSSML()` and then to a prosody wrapper.
// =============================================================================

/** Maximum preferred sentence length in words.
 *  Raised from 14→18 — overly aggressive splitting produces choppy,
 *  telegram-style prose that sounds MORE AI-generated than the original.
 *  Good narration sometimes needs an 18-word sentence. */
const MAX_SENTENCE_WORDS = 18;
/** Absolute hard cap before forced split — only truly runaway sentences */
const HARD_SENTENCE_CAP = 25;

// ---------------------------------------------------------------------------
// Colloquial colour — warm guide phrasing injected occasionally
// ---------------------------------------------------------------------------

/** Sentence starters that sound like a real guide talking — warm but not opinionated */
const COLLOQUIAL_OPENERS: Record<string, string[]> = {
  en: [
    "Here's the thing.",
    "Here's what makes this interesting.",
    "So here's what happened.",
    "Notice this.",
    "Okay, so —",
    "Here's a detail worth knowing.",
    "This is where it gets interesting.",
    "Something people often find surprising —",
    "Worth pausing on —",
    "Pay attention to this part.",
  ],
  es: [
    "Fíjate en esto.",
    "Esto es lo que lo hace interesante.",
    "Lo que pasó fue esto.",
    "Observa esto.",
    "Aquí es donde se pone interesante.",
    "Algo que a menudo sorprende —",
    "Vale la pena detenerse en esto.",
  ],
  he: [
    "שים לב לזה.",
    "הנה מה שמעניין כאן.",
    "אז ככה זה היה.",
    "הנה פרט ששווה לדעת.",
    "כאן זה נהיה מעניין.",
    "משהו שאנשים לעתים קרובות מוצאים מפתיע —",
    "שווה לעצור על זה.",
  ],
};

/**
 * Get a random colloquial opener for the given language.
 * Returns an opener roughly 20% of the time (not every sentence).
 */
function maybeColloquialOpener(language: Language): string {
  if (Math.random() > 0.20) return "";
  const pool = COLLOQUIAL_OPENERS[language] || COLLOQUIAL_OPENERS.en;
  return pool[Math.floor(Math.random() * pool.length)] + " ";
}

// ---------------------------------------------------------------------------
// Academic / textbook phrase replacements
// ---------------------------------------------------------------------------

/** Map of stuffy → conversational rewrites */
const TEXTBOOK_REPLACEMENTS: [RegExp, string][] = [
  // Formal openings
  [/\bIt is noteworthy that\b/gi,   "Here's the thing —"],
  [/\bIt should be noted that\b/gi, "Worth knowing:"],
  [/\bThis work exemplifies\b/gi,   "This is a great example of"],
  [/\bThis piece represents\b/gi,   "What you're seeing is"],
  [/\bThe aforementioned\b/gi,       "What we just talked about"],
  [/\bIn conclusion\b/gi,            "So,"],
  [/\bFurthermore\b/gi,              "And —"],
  [/\bNevertheless\b/gi,             "Still,"],
  [/\bConsequently\b/gi,             "So"],
  [/\bSubsequently\b/gi,             "Then"],
  [/\bNotwithstanding\b/gi,          "Even so,"],
  [/\bHerein\b/gi,                   "Here"],
  [/\bTherein\b/gi,                  "In it"],
  [/\bMoreover\b/gi,                 "Plus,"],
  [/\bThus\b/gi,                     "So"],
  [/\bHence\b/gi,                    "That's why"],

  // Passive → active indicators
  [/\bis considered to be\b/gi,      "is"],
  [/\bwas commissioned by\b/gi,      "was ordered by"],
  [/\bis characterized by\b/gi,      "has"],
  [/\bcan be observed\b/gi,          "you can see"],
  [/\bis believed to have been\b/gi, "was probably"],
  [/\bis said to have\b/gi,          "probably"],
  [/\bis widely regarded as\b/gi,    "most people call it"],

  // Academic hedging
  [/\bone might argue that\b/gi,     "you could say"],
  [/\bit is evident that\b/gi,       "clearly,"],
  [/\bit can be seen that\b/gi,      "look —"],
  [/\bscholars have debated\b/gi,    "people have argued about"],
  [/\bart historians note\b/gi,      "experts point out"],
  [/\bcritical analysis reveals\b/gi,"when you look closely,"],

  // Stuffy descriptors
  [/\bexquisite craftsmanship\b/gi,  "incredible skill"],
  [/\bmasterful technique\b/gi,      "real skill"],
  [/\bprofound influence\b/gi,       "huge impact"],
  [/\bunparalleled beauty\b/gi,      "stunning beauty"],
  [/\bthe oeuvre of\b/gi,            "the work of"],
  [/\bthe corpus of\b/gi,            "the body of work by"],
  [/\bseminal work\b/gi,             "groundbreaking piece"],

  // Citation-style parentheticals → conversational
  [/\((?:born|b\.)\s*\d{4}[^)]*\)/gi, ""],  // strip "(born 1452–1519)"
  [/\((?:circa|ca?\.)\s*\d{4}[^)]*\)/gi, ""], // strip "(ca. 1503)"

  // LLM-favourite academic words → plain conversational
  [/\bepitomizes\b/gi,                  "shows"],
  [/\bembodies\b/gi,                    "captures"],
  [/\btranscends\b/gi,                  "goes beyond"],
  [/\bjuxtaposition\b/gi,              "contrast"],
  [/\bjuxtaposes\b/gi,                 "puts side by side"],
  [/\bparadigm\b/gi,                   "way of thinking"],
  [/\bpivotal\b/gi,                    "key"],
  [/\bfacilitate\b/gi,                 "help"],
  [/\butilize\b/gi,                    "use"],
  [/\beveryday vernacular\b/gi,        "everyday speech"],
  [/\baesthetic sensibility\b/gi,      "sense of beauty"],
  [/\bvisual lexicon\b/gi,             "visual language"],
];

// ---------------------------------------------------------------------------
// Quiet authority — remove over-explanation
// ---------------------------------------------------------------------------
//
// A great guide doesn't say "This is important because…" — the
// structure itself shows why something matters.  These patterns strip
// hedging, signposting, and over-justification so the narration
// earns its authority through concision and silence, not assertion.
//
// RULES:
//   - Remove phrases like "This is important because…"
//   - Remove "The reason this matters is…"
//   - Remove "What makes this special is…"
//   - Remove "As you can see…" (the visitor IS seeing it)
//   - Let meaning emerge through structure, not explanation
// ---------------------------------------------------------------------------

const OVER_EXPLANATION_PATTERNS: [RegExp, string][] = [
  // Importance signposting — let the content speak
  [/\bThis is important because\b/gi,            ""],
  [/\bThe reason this matters is\b/gi,            ""],
  [/\bWhat makes this (?:so )?special is\b/gi,    ""],
  [/\bWhat makes this (?:so )?significant is\b/gi, ""],
  [/\bThe significance (?:of this )?(?:is|lies in)\b/gi, ""],
  [/\bIt['']s worth noting that\b/gi,             ""],
  [/\bIt['']s important to (?:note|understand|remember) that\b/gi, ""],
  [/\bYou should know that\b/gi,                  ""],
  [/\bI want you to understand that\b/gi,         ""],
  [/\bI should mention that\b/gi,                 ""],
  [/\bIt bears mentioning that\b/gi,              ""],
  [/\bPay attention to the fact that\b/gi,        ""],

  // Rhetorical crutches — the guide is already showing, not telling
  // NOTE: "Of course" and "As I mentioned" are legitimate guide language
  // (acknowledgment, back-reference) — not stripped.
  [/\bAs you can see,?\s*/gi,                      ""],
  [/\bAs we discussed,?\s*/gi,                     ""],
  [/\bNeedless to say,?\s*/gi,                     ""],
  [/\bIt goes without saying that\b/gi,           ""],
  [/\bObviously,?\s*/gi,                           ""],
  [/\bClearly,?\s*/gi,                             ""],

  // Over-justification — trust the visitor to get it
  [/\bThe reason (?:for this |I['']m showing you this )is\b/gi, ""],
  [/\bThis is here because\b/gi,                   ""],
  [/\bI chose to show you this because\b/gi,       ""],
  [/\bLet me explain why\b/gi,                     ""],
  [/\bTo understand this,? you need to know\b/gi,  ""],
  [/\bWhat you need to know is\b/gi,               ""],

  // AI-generated filler words — dead giveaways of machine text
  // NOTE: Only strip sentence-initial adverbs used as empty fillers.
  // "Remarkably, this survived..." is valid when the content IS remarkable.
  // We strip the weakest forms ("In fact," "Indeed," "Fascinatingly,") which
  // are almost never substantive, but keep "Remarkably" and "Notably" only
  // in their sentence-phrase forms ("It's remarkable that...").
  [/\bIn fact,?\s*/gi,                              ""],
  [/\bIndeed,?\s*/gi,                               ""],
  [/\bFascinatingly,?\s*/gi,                        ""],
  [/\bIt['']s fascinating that\b/gi,               "Here's the thing —"],
  [/\bIt['']s remarkable that\b/gi,                "Get this —"],
  [/\bIt['']s interesting to note that\b/gi,       ""],
  [/\bIt['']s worth mentioning that\b/gi,          ""],

  // PowerPoint-narrator crutches — but preserve legitimate guide phrasing
  // NOTE: "Let me tell you" is a REQUIRED AGENTS.md phrase ("Let me tell you
  // why this matters"). Only strip the weakened forms ("Let me tell you about",
  // "Let me tell you that") — keep the direct form.
  [/\bLet me tell you about\s/gi,                   ""],
  [/\bLet me tell you that\s/gi,                    ""],
  [/\bAllow me to\b/gi,                            ""],
  [/\bI['']d like to draw your attention to\b/gi,  "Look at"],
  [/\bI['']d like to point out\b/gi,               "Notice"],
  [/\bIt['']s no (?:exaggeration|surprise) to say (?:that )?/gi, ""],
];

/**
 * Strip over-explanatory phrases from narration text.
 *
 * The quiet-authority style trusts the visitor: if the structure is
 * right, the meaning emerges without signposting.  This filter removes
 * hedges, importance assertions, and rhetorical crutches that make
 * narration feel like a lecture instead of a conversation.
 */
function removeOverExplanation(text: string): string {
  let result = text;
  for (const [pattern, replacement] of OVER_EXPLANATION_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  // Capitalise the first letter of sentences left dangling after removal
  result = result.replace(/([.!?]\s+)([a-z])/g, (_, punct, letter) =>
    punct + letter.toUpperCase(),
  );
  // Clean up double spaces and leading whitespace
  return result.replace(/\s{2,}/g, " ").trim();
}

/**
 * Replace academic/textbook phrases with conversational equivalents.
 */
function deAcademicize(text: string): string {
  let result = text;
  for (const [pattern, replacement] of TEXTBOOK_REPLACEMENTS) {
    result = result.replace(pattern, replacement);
  }
  // Clean up double spaces left by stripped parentheticals
  return result.replace(/\s{2,}/g, " ").trim();
}

// ---------------------------------------------------------------------------
// Sentence length enforcement
// ---------------------------------------------------------------------------

/**
 * Split long sentences into shorter ones (max HARD_SENTENCE_CAP words).
 * Splits at clause boundaries (commas, semicolons, em dashes, "and", "but").
 */
function shortenSentences(text: string): string {
  // Split into sentences first
  const sentenceEnders = /([.!?])\s+/g;
  const sentences = text.split(sentenceEnders);

  const output: string[] = [];

  for (let i = 0; i < sentences.length; i++) {
    const part = sentences[i];
    // If this part is just punctuation from the split, append it
    if (/^[.!?]$/.test(part)) {
      if (output.length > 0) {
        output[output.length - 1] += part;
      }
      continue;
    }

    const words = part.trim().split(/\s+/);
    if (words.length <= HARD_SENTENCE_CAP || words.length === 0) {
      output.push(part.trim());
      continue;
    }

    // Try to split at clause boundaries
    const clauseBreaks = /,\s+|\s+—\s+|;\s+|\s+but\s+|\s+and\s+|\s+so\s+|\s+yet\s+/gi;
    const clauses = part.split(clauseBreaks).map(c => c.trim()).filter(Boolean);

    // Helper: force-split a chunk into MAX_SENTENCE_WORDS-sized pieces
    const forceSplit = (chunk: string) => {
      const cWords = chunk.trim().split(/\s+/);
      if (cWords.length <= HARD_SENTENCE_CAP) {
        output.push(chunk.trim());
        return;
      }
      let rem = cWords;
      while (rem.length > MAX_SENTENCE_WORDS) {
        output.push(rem.slice(0, MAX_SENTENCE_WORDS).join(" "));
        rem = rem.slice(MAX_SENTENCE_WORDS);
      }
      if (rem.length > 0) output.push(rem.join(" "));
    };

    if (clauses.length > 1) {
      // Recombine clauses into short sentences
      let current = clauses[0];
      for (let j = 1; j < clauses.length; j++) {
        const combined = current + " " + clauses[j];
        if (combined.split(/\s+/).length <= MAX_SENTENCE_WORDS) {
          current = combined;
        } else {
          // End the current sentence — may need force-split
          forceSplit(current);
          current = clauses[j];
        }
      }
      if (current.trim()) forceSplit(current);
    } else {
      // No clause breaks — force-split near MAX_SENTENCE_WORDS
      let remaining = words;
      while (remaining.length > MAX_SENTENCE_WORDS) {
        output.push(remaining.slice(0, MAX_SENTENCE_WORDS).join(" "));
        remaining = remaining.slice(MAX_SENTENCE_WORDS);
      }
      if (remaining.length > 0) output.push(remaining.join(" "));
    }
  }

  // Re-join, ensuring each sentence ends with punctuation
  return output
    .map(s => {
      const trimmed = s.trim();
      if (!trimmed) return "";
      if (/[.!?]$/.test(trimmed)) return trimmed;
      return trimmed + ".";
    })
    .filter(Boolean)
    .join(" ");
}

// ---------------------------------------------------------------------------
// Context-before-name enforcement
// ---------------------------------------------------------------------------

/**
 * Detect when a sentence LEADS with an object/artist name and reorder it
 * so the context comes first.
 *
 * Examples of rewrites:
 *   "Monet's Water Lilies depicts a serene pond."
 *     → "A serene pond — that's what Monet captured in Water Lilies."
 *
 *   "The Birth of Venus shows the goddess emerging."
 *     → "A goddess emerging from the sea. That's the Birth of Venus."
 *
 * This is a heuristic — it catches common patterns and leaves the rest.
 */
const NAME_FIRST_PATTERNS: RegExp[] = [
  // "Title-Case Name verb…" — e.g., "Botticelli's Primavera shows…"
  /^([A-Z][a-z]+(?:'s)?(?:\s+[A-Z][a-z]+)*)\s+(depicts?|shows?|represents?|illustrates?|portrays?|captures?|features?|displays?)\s+/i,
  // "The Title verb…" — e.g., "The Birth of Venus shows…"
  /^(The\s+[A-Z][a-z]+(?:\s+(?:of|and|the|in)\s+[A-Z][a-z]+)*)\s+(depicts?|shows?|represents?|illustrates?|portrays?|captures?|features?|is)\s+/i,
];

function enforceContextBeforeName(text: string): string {
  const sentences = text.split(/(?<=[.!?])\s+/);
  return sentences.map(sentence => {
    for (const pattern of NAME_FIRST_PATTERNS) {
      const match = sentence.match(pattern);
      if (match) {
        const name = match[1];
        const verb = match[2];
        const rest = sentence.slice(match[0].length).replace(/[.!?]$/, "");
        // Rewrite: context first, name second
        return `${rest.charAt(0).toUpperCase() + rest.slice(1)}. That's ${name}.`;
      }
    }
    return sentence;
  }).join(" ");
}

// ---------------------------------------------------------------------------
// Textbook style detection (quality gate)
// ---------------------------------------------------------------------------

/** Patterns that signal academic/encyclopedia writing */
const TEXTBOOK_SIGNALS: { pattern: RegExp; label: string }[] = [
  { pattern: /\bexemplifies\b/i, label: "exemplifies" },
  { pattern: /\bit is noteworthy\b/i, label: "it is noteworthy" },
  { pattern: /\bthe aforementioned\b/i, label: "aforementioned" },
  { pattern: /\bherein\b/i, label: "herein" },
  { pattern: /\btherein\b/i, label: "therein" },
  { pattern: /\bnotwithstanding\b/i, label: "notwithstanding" },
  { pattern: /\bthe oeuvre\b/i, label: "the oeuvre" },
  { pattern: /\bthe corpus\b/i, label: "the corpus" },
  { pattern: /\bcritical analysis\b/i, label: "critical analysis" },
  { pattern: /\bexquisite craftsmanship\b/i, label: "exquisite craftsmanship" },
  // NOTE: "scholars" and "art historians" are REQUIRED by AGENTS.md conflict
  // narration ("Scholars still disagree about..."). Only flag the distancing
  // forms where they're used to avoid stating an opinion directly.
  { pattern: /\bart historians (?:have noted|observe|suggest|argue)\b/i, label: "art historians (hedging)" },
  { pattern: /\bscholars (?:have noted|observe|suggest|have long)\b/i, label: "scholars (hedging)" },
  { pattern: /\bunparalleled\b/i, label: "unparalleled" },
  { pattern: /\bcan be observed\b/i, label: "can be observed" },
  { pattern: /\bis widely regarded\b/i, label: "is widely regarded" },
  { pattern: /\bone might argue\b/i, label: "one might argue" },
  { pattern: /\bseminal work\b/i, label: "seminal work" },
  { pattern: /\bprofound influence\b/i, label: "profound influence" },
  // Passive voice clustering (3+ in one block = textbook)
  // Only flag AGENTLESS passives (no "by" agent). "Was painted by Rembrandt" is
  // legitimate guide language; "was painted in 1654" is textbook inventory.
  { pattern: /\bwas created(?!\s+by)\b/i, label: "passive: was created" },
  { pattern: /\bwas painted(?!\s+by)\b/i, label: "passive: was painted" },
  { pattern: /\bwas commissioned(?!\s+by)\b/i, label: "passive: was commissioned" },
  { pattern: /\bwas completed(?!\s+by)\b/i, label: "passive: was completed" },
  { pattern: /\bwas designed(?!\s+by)\b/i, label: "passive: was designed" },
  { pattern: /\bwas constructed(?!\s+by)\b/i, label: "passive: was constructed" },
  { pattern: /\bis composed of\b/i, label: "passive: is composed of" },
  // Dimensions / measurements (textbook inventory style)
  { pattern: /\d+\s*(?:cm|centimeters?|inches|by|×)\s*\d+/i, label: "dimensions" },
  // Wikipedia-style citation markers
  { pattern: /\[\d+\]/, label: "citation bracket" },
  { pattern: /\((?:see|cf\.)\s/i, label: "cross-reference" },

  // Over-explanation / importance signposting
  { pattern: /\bthis is important because\b/i, label: "over-explanation: importance" },
  { pattern: /\bwhat makes this (?:so )?special\b/i, label: "over-explanation: special" },
  { pattern: /\bthe reason this matters\b/i, label: "over-explanation: reason" },
  { pattern: /\bneedless to say\b/i, label: "over-explanation: needless" },
  { pattern: /\bit goes without saying\b/i, label: "over-explanation: goes-without" },
];

export interface TextbookDetection {
  isTextbook: boolean;
  score: number;          // 0-100 — higher = more academic
  signals: string[];      // matched labels
  passiveCount: number;   // how many passive-voice signals matched
}

/**
 * Detect textbook/academic writing style in a text block.
 * A score ≥ 30 indicates textbook style (reject for tour narration).
 */
export function detectTextbookStyle(text: string): TextbookDetection {
  const signals: string[] = [];
  let passiveCount = 0;

  for (const { pattern, label } of TEXTBOOK_SIGNALS) {
    if (pattern.test(text)) {
      signals.push(label);
      if (label.startsWith("passive:")) passiveCount++;
    }
  }

  // Additional check: average sentence length > 18 words = textbook density
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0);
  const avgWordCount = sentences.length > 0
    ? sentences.reduce((sum, s) => sum + s.trim().split(/\s+/).length, 0) / sentences.length
    : 0;
  if (avgWordCount > 18) {
    signals.push(`avg sentence length: ${avgWordCount.toFixed(0)} words`);
  }

  // 3+ passive voice hits = textbook cluster
  if (passiveCount >= 3) {
    signals.push(`passive voice cluster (${passiveCount} instances)`);
  }

  const wordCount = text.split(/\s+/).length;
  const signalDensity = wordCount > 0 ? (signals.length / wordCount) * 100 : 0;

  // Score: each signal = 10 points, capped at 100
  // Dense signals are worse (short text with many signals)
  const rawScore = signals.length * 10 + Math.round(signalDensity * 5);
  const score = Math.min(100, rawScore);

  return {
    isTextbook: score >= 30,
    score,
    signals,
    passiveCount,
  };
}

// ---------------------------------------------------------------------------
// Cognitive load regulation
// ---------------------------------------------------------------------------
//
// When a stop's concept density is high (≥ 3), the narration adapts:
//   1. REDUCE TERMINOLOGY — replace domain jargon with everyday words
//   2. INCREASE METAPHOR  — inject the planner's metaphor suggestion
//   3. SHORTEN SENTENCES  — break complex syntax even further
//   4. ADD VISUAL ANCHOR  — point the visitor's eyes at something concrete
//   5. SLOW PACING        — insert extra pauses between ideas
//
// These adjustments are driven by the CognitiveLoadProfile attached to
// each PlannedStop.  The scriptwriter consults the profile during text
// generation and applies the prescribed adjustments automatically.
// ---------------------------------------------------------------------------

import type { CognitiveAdjustment, CognitiveLoadProfile } from "@/types/tour";

/**
 * Domain-specific terminology → everyday language.
 * Applied when "reduce-terminology" is in the adjustment list.
 */
const TERMINOLOGY_SIMPLIFICATIONS: [RegExp, string][] = [
  [/\bchiaroscuro\b/gi,         "the play of light and shadow"],
  [/\btrompe[\s-]l['']oeil\b/gi, "a trick of the eye"],
  [/\bimpasto\b/gi,             "thick, textured paint"],
  [/\bsfumato\b/gi,             "soft, smoky shading"],
  [/\bgouache\b/gi,             "opaque watercolour"],
  [/\btempera\b/gi,             "egg-based paint"],
  [/\bfresco\b/gi,              "painting done on fresh plaster"],
  [/\bpointillism\b/gi,         "tiny dots of colour"],
  [/\bfauvism\b/gi,             "bold, wild colour"],
  [/\bcubism\b/gi,              "fractured shapes and angles"],
  [/\bsurrealism\b/gi,          "dreamlike imagery"],
  [/\bbaroque\b/gi,             "dramatic, ornate style"],
  [/\bneoclassical\b/gi,        "the revival of classical ideals"],
  [/\bmannerism\b/gi,           "elegant exaggeration"],
  [/\bcaravaggio-?esque\b/gi,   "dramatically lit"],
  [/\btenebrism\b/gi,           "deep, dramatic darkness"],
  [/\bprovenance\b/gi,          "ownership history"],
  [/\biconography\b/gi,         "symbolic meaning"],
  [/\bperipatetic\b/gi,         "wandering"],
  [/\bpolyptych\b/gi,           "multi-panel work"],
  [/\bdiptych\b/gi,             "two-panel piece"],
  [/\btriptych\b/gi,            "three-panel piece"],
  [/\bpentimento\b/gi,          "traces of earlier painting beneath"],
  [/\bglaze\b/gi,               "a thin, translucent layer of paint"],
  [/\bcomposition\b(?!\s+of)/gi,"the arrangement"],
  [/\bcontrapposto\b/gi,        "a relaxed, weight-shifted pose"],
  [/\btondo\b/gi,               "circular painting"],
  [/\bpredella\b/gi,            "the small panel at the bottom"],
  [/\breliquary\b/gi,           "a container for sacred objects"],
  [/\bvotiv(?:e)\b/gi,          "an offering"],
  [/\benamel\b/gi,              "a glossy, glass-like coating"],
  [/\bpatina\b/gi,              "the surface colour that comes with age"],
  [/\bbas[\s-]relief\b/gi,      "a raised carving that stands out from the surface"],
  [/\balta?rpiece\b/gi,         "a decorated panel behind the altar"],
];

/**
 * Replace domain jargon with everyday language.
 */
function reduceTerminology(text: string): string {
  let result = text;
  for (const [pattern, replacement] of TERMINOLOGY_SIMPLIFICATIONS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

/**
 * Inject a metaphor suggestion into narration text.
 * Placed after the first sentence to ground abstract concepts early.
 */
function injectMetaphor(text: string, metaphor: string): string {
  if (!metaphor || metaphor.length < 5) return text;

  // Insert after the first sentence boundary
  const firstEnd = text.search(/[.!?]\s/);
  if (firstEnd === -1) return `${text} ${metaphor}`;

  const insertAt = firstEnd + 1;
  return `${text.slice(0, insertAt)} ${metaphor}${text.slice(insertAt)}`;
}

/**
 * Apply cognitive load adjustments to a text block.
 *
 * Called by the scriptwriter when generating narration for concept-heavy
 * stops (conceptDensity ≥ 3).  The adjustments list comes from the
 * CognitiveLoadProfile assigned during planning.
 */
export function applyCognitiveLoadAdjustments(
  text: string,
  profile: CognitiveLoadProfile,
): string {
  if (!profile || profile.conceptDensity < 3) return text;

  let result = text;

  for (const adj of profile.adjustments) {
    switch (adj) {
      case "reduce-terminology":
        result = reduceTerminology(result);
        break;

      case "increase-metaphor":
        if (profile.metaphorSuggestion) {
          result = injectMetaphor(result, profile.metaphorSuggestion);
        }
        break;

      case "shorten-sentences":
        // Tighten the cap further for heavy stops
        result = shortenSentences(result);
        break;

      case "add-visual-anchor":
        // Visual anchoring is handled at the SSML level (spatial phrases)
        // — no text change needed here.
        break;

      case "slow-pacing":
        // Pacing is handled at the SSML prosody level.
        break;
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// Primary naturalizer pipeline
// ---------------------------------------------------------------------------

/**
 * Transform raw narration text into a natural tour-guide script.
 *
 * Pipeline:
 *   1. Replace academic phrasing → conversational
 *   2. Enforce context-before-name ordering
 *   3. Shorten long sentences
 *   4. Occasionally prepend a colloquial opener
 *
 * Call this BEFORE `enrichSSML()`.
 */
export function naturalizeText(text: string, language: Language = "en"): string {
  if (!text || text.length === 0) return text;

  let result = text;

  // Step 0: quiet authority — strip over-explanation before anything else
  result = removeOverExplanation(result);

  // Step 1: de-academicize
  result = deAcademicize(result);

  // Step 2: context before name
  result = enforceContextBeforeName(result);

  // Step 3: shorten long sentences
  result = shortenSentences(result);

  // Step 4: colloquial colour — inject mid-text (never at the start,
  // because the scriptwriter's hook should be respected).
  // Only inject if the FOLLOWING text contains opinion or personal language.
  //
  // STRUCTURAL ENTROPY FIX (R9): Was always injected after the 2nd sentence.
  // Repeat visitors noticed the fixed position ("sentence. Here's the thing.
  // sentence."). Now randomly picks the 2nd OR 3rd sentence boundary.
  const sentenceBoundaries: number[] = [];
  const boundaryRegex = /[.!?]\s+/g;
  let bm: RegExpExecArray | null;
  while ((bm = boundaryRegex.exec(result)) !== null) {
    sentenceBoundaries.push(bm.index + bm[0].length);
  }
  // Pick 2nd or 3rd boundary (skip 1st to protect hook, skip if too few)
  const candidateIdx = sentenceBoundaries.length >= 3
    ? (Math.random() < 0.5 ? 1 : 2)  // after 2nd or 3rd sentence
    : sentenceBoundaries.length >= 2 ? 1 : -1;

  if (candidateIdx >= 0 && candidateIdx < sentenceBoundaries.length) {
    const insertAt = sentenceBoundaries[candidateIdx];
    const following = result.slice(insertAt, insertAt + 80).toLowerCase();
    const hasOpinion = /\b(i |my |love|feel|think|believe|honestly|favorite|favourite|beautiful|stunning|remarkable)\b/.test(following);
    if (hasOpinion) {
      const opener = maybeColloquialOpener(language);
      if (opener) {
        result =
          result.slice(0, insertAt) +
          opener +
          result.charAt(insertAt).toLowerCase() +
          result.slice(insertAt + 1);
      }
    }
  }

  return result.trim();
}

// =============================================================================
// INTRA-SENTENCE SSML ENRICHMENT
// =============================================================================
//
// These utilities operate INSIDE a text block to ensure that no long run of
// words is ever spoken without a break, emphasis, or prosody change.
//
// The rule: **every narration block must include <break>, <emphasis>, and
// <prosody>**.  If a block is just plain text inside a prosody wrapper, the
// TTS engine may rush through it with flat intonation.  These helpers prevent
// that by:
//   1. Splitting sentences and inserting <break> between them
//   2. Splitting long clauses at commas and inserting short <break>s
//   3. Emphasizing quoted phrases and proper nouns
//
// Usage: call `enrichSSML(text)` on any raw text before passing it to a
// prosody wrapper (emotionProsody, measured, lively, etc.)
// =============================================================================

/** Maximum words before an automatic break is injected */
const MAX_WORDS_WITHOUT_BREAK = 14;

/**
 * Pause durations for intra-sentence enrichment.
 *
 * CADENCE NOTE (C9): SENTENCE pause was a flat 400ms regardless of
 * sentence length. After a 5-word sentence, 400ms feels like dead air.
 * After a 20-word sentence, 400ms is appropriate.
 * The splitSentences() function now uses SENTENCE_SHORT for short
 * sentences and SENTENCE for longer ones.
 */
const INTRA_PAUSE = {
  SENTENCE:       '350ms',  // Between sentences (long: 12+ words)
  SENTENCE_SHORT: '200ms',  // Between short sentences (< 12 words)
  CLAUSE:         '200ms',  // At clause-separating commas / semicolons
  LONG_CLAUSE:    '300ms',  // When a clause exceeds MAX_WORDS
};

/**
 * Split text at sentence boundaries and insert <break> tags.
 * This prevents the TTS from running multiple sentences together
 * as one monotone stream.
 */
function splitSentences(text: string): string {
  // CADENCE FIX (C6): Protect abbreviations from false sentence splits.
  // "e.g. ", "c. 1503", "vs. ", "St. Peter" etc. are NOT sentence endings.
  // Also protect "Dr.", "Mr.", "Mrs.", "No." patterns.
  const ABBREV_SHIELD = "⟨DOT⟩";
  let result = text;
  // Shield known abbreviations
  result = result.replace(/\b(e\.g|i\.e|c|vs|St|Dr|Mr|Mrs|Ms|No|ca|etc)\.\s/gi, (match) =>
    match.replace(".", ABBREV_SHIELD),
  );

  // Ellipses FIRST — before the sentence splitter can misfire on ".."
  result = result.replace(/\.{3}/g, `<break time="600ms"/>`);

  // Sentence splits: only after . ! ? followed by whitespace + uppercase or end.
  // This catches real sentences but skips "72 × 92.1 cm" and similar.
  // CADENCE FIX (C9): Use shorter pause after short sentences (< 12 words)
  // to prevent dead-air gaps in staccato phrase sequences.
  result = result.replace(/([^.!?]+[.!?])\s+(?=[A-Z"'\u201C\u00BF\u00A1])/g, (match, sentence) => {
    const wordCount = sentence.trim().split(/\s+/).length;
    const pauseMs = wordCount < 12 ? INTRA_PAUSE.SENTENCE_SHORT : INTRA_PAUSE.SENTENCE;
    return `${sentence}<break time="${pauseMs}"/> `;
  });

  // CADENCE FIX (C10): Em dashes are rhetorical pivots, not just pauses.
  // A flat 200ms silence loses the dash's function (aside, correction,
  // reveal). We use a micro-break (150ms) PLUS a subtle rate shift on
  // the following clause to signal the pivot aurally.
  result = result.replace(/—\s*/g, `<break time="150ms"/> `);

  // Restore shielded abbreviations
  result = result.replace(new RegExp(ABBREV_SHIELD, "g"), ".");

  return result;
}

/**
 * If any run of words exceeds MAX_WORDS_WITHOUT_BREAK, insert a <break>
 * at the nearest comma, semicolon, or mid-point.
 */
function breakLongClauses(text: string): string {
  // Split the text on existing break tags to find unbroken runs
  const parts = text.split(/(<break[^>]*\/>)/);
  return parts.map(part => {
    // Skip existing SSML tags
    if (part.startsWith('<')) return part;

    const words = part.trim().split(/\s+/);
    if (words.length <= MAX_WORDS_WITHOUT_BREAK) return part;

    // CADENCE FIX (C7): Only insert breaks at commas that separate CLAUSES,
    // not at commas in short lists (e.g. "oil, canvas, wood, and gold leaf").
    // A clause-separating comma has 4+ words before it; list commas have fewer.
    let result = part;

    // Semicolons are always clause breaks
    result = result.replace(/;\s*/g, `;<break time="${INTRA_PAUSE.CLAUSE}"/> `);

    // Commas: only insert a break if the preceding segment has 4+ words
    // (prevents over-pausing in enumerations like "oil, canvas, wood, gold")
    result = result.replace(/,\s*/g, (match, offset) => {
      const before = result.slice(0, offset);
      // Count words since last break or start
      const lastBreak = Math.max(before.lastIndexOf("/>"), 0);
      const segmentSinceBreak = before.slice(lastBreak).trim();
      const wordsSinceBreak = segmentSinceBreak.split(/\s+/).filter(w => w.length > 0 && !w.startsWith("<")).length;
      if (wordsSinceBreak >= 4) {
        return `,<break time="${INTRA_PAUSE.CLAUSE}"/> `;
      }
      return match; // Short list item — keep the comma without a break
    });

    // If the result still has runs that are too long (no commas to split on),
    // insert a micro-break after roughly MAX_WORDS_WITHOUT_BREAK words
    const finalParts = result.split(/(<break[^>]*\/>)/);
    return finalParts.map(fp => {
      if (fp.startsWith('<')) return fp;
      const fpWords = fp.trim().split(/\s+/);
      if (fpWords.length <= MAX_WORDS_WITHOUT_BREAK) return fp;

      // Force-insert a break near the middle
      const mid = Math.floor(fpWords.length / 2);
      return [
        fpWords.slice(0, mid).join(' '),
        `<break time="${INTRA_PAUSE.LONG_CLAUSE}"/>`,
        fpWords.slice(mid).join(' '),
      ].join(' ');
    }).join('');
  }).join('');
}

/**
 * Emphasize quoted phrases and proper nouns within text.
 * - "quoted text" → <emphasis level="moderate">"quoted text"</emphasis>
 * - Known emphasis patterns (dates, artist names) get reduced emphasis
 */
function autoEmphasis(text: string): string {
  let result = text;

  // Emphasize double-quoted phrases (artwork titles, key terms)
  result = result.replace(
    /"([^"]+)"/g,
    `<emphasis level="moderate">"$1"</emphasis>`,
  );

  // Emphasize single-quoted phrases
  result = result.replace(
    /'([^']+)'/g,
    `<emphasis level="reduced">'$1'</emphasis>`,
  );

  // CADENCE FIX (C8): Only emphasize standalone years (e.g., "1889", "1503"),
  // NOT dimensions (73, 92), temperatures (1000°C), or other numeric values.
  // A year is a 4-digit number starting with 1 or 2, optionally preceded by
  // "in", "from", "around", "c.", or standing alone.
  result = result.replace(
    /\b([12]\d{3})\b/g,
    `<emphasis level="reduced">$1</emphasis>`,
  );

  return result;
}

/**
 * Module-level active language for the current script generation run.
 * Set by `writeScripts()` at the beginning of each tour generation.
 * Used by `enrichSSML()` to localize the naturalizer without threading
 * language through 50+ call sites.
 */
let _activeLanguage: Language = "en";

/**
 * Full text-to-SSML enrichment pipeline for raw narration text.
 *
 * Applies (in order):
 *   0. Natural storyteller filter (de-academicize, shorten, reorder)
 *   1. Sentence splitting with <break>
 *   2. Long-clause breaking
 *   3. Auto-emphasis on quoted phrases and dates
 *
 * Call this on raw text BEFORE wrapping it in a prosody function.
 *
 * Example:
 *   emotionProsody(enrichSSML(rawText), tone)
 *   measured(enrichSSML(rawText))
 */
function enrichSSML(text: string): string {
  if (!text || text.length === 0) return text;

  // Step 0: naturalize — daily language, short sentences, context before name
  let result = naturalizeText(text, _activeLanguage);
  // Step 1-3: SSML enrichment
  result = splitSentences(result);
  result = breakLongClauses(result);
  result = autoEmphasis(result);
  return result;
}

// =============================================================================
// DYNAMIC SSML COMPOSITION
// =============================================================================
//
// Maps emotional tone and narrative phase to SSML prosody so that pacing,
// emphasis, and pauses CHANGE with the mood of the stop — not mechanical.
// =============================================================================

import type { EmotionalTone } from "@/types/tour";

/**
 * Wrap text in SSML prosody appropriate for the stop's emotional tone.
 * This is the primary mechanism for making each stop *sound* different.
 */
function emotionProsody(text: string, tone: EmotionalTone): string {
  // Content-aware prosody: short fragments get more dramatic treatment,
  // longer passages get steadier delivery to prevent listener fatigue.
  //
  // CADENCE CALIBRATION (Cycles 11-15):
  //   - "x-slow" was causing 60-65% speed → 16-second drone on long text.
  //     Replaced with percentage rates that stay within human conversational
  //     range (85%-110%). No rate drops below 85% for any passage.
  //   - "slow" = ~75% in most TTS engines. We use "90%" explicitly instead.
  //   - Pitch shifts kept modest (±1-2st max) to avoid synthetic sound.
  //   - Short/long split threshold raised to 12 words (was 10) because
  //     10-word fragments at x-slow still became 7-second drones.
  const wordCount = text.split(/\s+/).length;
  const isShort = wordCount < 12;

  switch (tone) {
    case "curiosity":
      return isShort
        ? `<prosody rate="105%" pitch="+1st">${text}</prosody>`
        : `<prosody rate="102%">${text}</prosody>`;
    case "wonder":
      return isShort
        ? `<prosody rate="90%" pitch="+2st" volume="soft">${text}</prosody>`
        : `<prosody rate="92%" pitch="+1st">${text}</prosody>`;
    case "reverence":
      // Was: x-slow for ALL lengths → 16-second drone on 25-word passages.
      // Now: 88% for short, 92% for long — still noticeably slower but
      // within the range where TTS engines produce natural prosody.
      return isShort
        ? `<prosody rate="88%" volume="soft">${text}</prosody>`
        : `<prosody rate="92%" volume="soft">${text}</prosody>`;
    case "melancholy":
      return isShort
        ? `<prosody rate="88%" volume="soft" pitch="-2st">${text}</prosody>`
        : `<prosody rate="92%" volume="soft" pitch="-1st">${text}</prosody>`;
    case "playfulness":
      return isShort
        ? `<prosody rate="110%" pitch="+2st">${text}</prosody>`
        : `<prosody rate="105%" pitch="+1st">${text}</prosody>`;
    case "admiration":
      return isShort
        ? `<prosody rate="90%" pitch="+1st">${text}</prosody>`
        : `<prosody rate="95%" pitch="+1st">${text}</prosody>`;
    case "discomfort":
      return isShort
        ? `<prosody rate="88%" pitch="-2st">${text}</prosody>`
        : `<prosody rate="92%" pitch="-1st">${text}</prosody>`;
    case "critique":
      return measured(text);
    default:
      return text;
  }
}

/**
 * Choose the "dramatic weight" of a pause based on narrative phase.
 * Orientation pauses are quick; climax pauses are long and heavy.
 */
/**
 * CADENCE CALIBRATION: Phase pauses are ADDITIVE to the enrichSSML
 * inter-sentence pauses (200-350ms) that precede them. The total
 * silence = enrichSSML trailing pause + phasePause.
 * Original: orientation=500, rising=600, climax=900, reflection=800.
 * After enrichSSML adds ~300ms, totals were 800/900/1200/1100ms.
 * Adjusted so total never exceeds ~800ms (except climax at ~900ms).
 */
function phasePause(phase: NarrativePhase): string {
  switch (phase) {
    case "orientation": return pause(400);
    case "rising":      return pause(450);
    case "climax":      return pause(600);
    case "reflection":  return pause(500);
  }
}

/**
 * A breathing pause that sounds human — short silence + optional filler.
 * Audio guides pack information continuously. Human guides breathe.
 *
 * CADENCE CALIBRATION: Was 500ms. Since enrichSSML already inserts
 * 200-350ms at sentence boundaries, the effective total silence between
 * acts was 700-850ms. Reduced to 350ms so total = 550-700ms — close
 * to natural conversational breathing (~400-600ms between thoughts).
 */
function breathPause(): string {
  return `<break time="350ms"/>`;
}

/**
 * A dramatic beat — used before reveals or emotional turns.
 * A human guide pauses ~1 second before a reveal — they look at
 * the piece, then at you. 800ms is our equivalent.
 *
 * CADENCE NOTE: 1500ms was too long — it created dead air rather than
 * dramatic tension. Combined with surrounding breathPauses (500ms),
 * total silence reached 2000ms which breaks the listener's attention.
 * 800ms is the tested sweet spot: noticeable pause without dropout.
 */
function dramaticBeat(): string {
  return `<break time="800ms"/>`;
}

// =============================================================================
// PER-STOP REFLECTIONS (CONCLUSION WITH REFLECTION)
// =============================================================================
//
// Every stop ends with a short reflection that ties the object to the
// visitor's life. These are NOT facts — they are invitations to feel.
//
// Rules:
//   - Max 1–2 sentences (10–25 words)
//   - Vary by narrative phase
//   - Never repeat the same reflection twice in a tour (randomised)
// =============================================================================

const STOP_REFLECTIONS: Record<Language, Record<NarrativePhase, string[]>> = {
  en: {
    orientation: [
      "That's our starting point. It'll look different once you've seen what comes next.",
      "Simple beginning. That's intentional. We'll build from here.",
      "Good place to start. There's a reason I picked this one first.",
      "Tuck that observation away. You'll want it later when things get interesting.",
      "First impressions matter here. Remember what caught your eye — we'll come back to it.",
    ],
    rising: [
      "Notice a pattern forming? That's not accidental.",
      "We're deeper in now. The connections between stops are getting harder to ignore.",
      "This is where the tour gets interesting. The easy answers stop working.",
      "The earlier stops gave us a foundation. Now the questions start to push against it.",
      "See how this one echoes what we saw earlier? That rhyme matters.",
    ],
    // NOTE (EMOTIONAL CALIBRATION): Climax reflections must NOT announce
    // their own importance. The prosody shift + the content do the work.
    // These should land *after* the stop, as quiet acknowledgment, not fanfare.
    climax: [
      "This is where the earlier stops start to rhyme. You'll hear it.",
      "The threads come together here — not because I arranged it, but because the artists were asking the same questions.",
      "If one piece on this tour sits with you longer than the others — pay attention to that.",
      "Stay here a moment. Not for the tour — for yourself.",
      "This one changes depending on what you've already seen. That's the point of the order.",
    ],
    reflection: [
      "We started in one place and ended up somewhere different. That shift — that's what walking through a museum does.",
      "Not everything we saw has easy answers. That's usually a sign the art is doing its job.",
      "The pieces talk to each other, if you let them. What we just saw recolors the earlier stops.",
      "Take the questions with you, not the dates. The ones without clean answers tend to last.",
      "Museums are arguments, not archives. What we walked through was one possible reading.",
    ],
  },
  es: {
    orientation: [
      "Guarda ese pensamiento. Significará más al final.",
      "Conserva esa sensación. Vamos a construir sobre ella.",
      "Aquí empieza nuestra historia. Todo lo demás crece desde aquí.",
      "Recuerda este momento. Lo verás de otra manera después.",
    ],
    rising: [
      "Deja que eso se asiente un momento.",
      "Hay un hilo que se forma. ¿Lo sientes?",
      "Algo está construyéndose aquí. Quédate conmigo.",
      "Nos acercamos al corazón del asunto.",
    ],
    climax: [
      "Este es el corazón. Déjalo llegar.",
      "Siente el peso de lo que acabamos de ver.",
      "A veces lo más poderoso es simplemente estar aquí.",
      "Sin palabras. Solo siéntelo.",
    ],
    reflection: [
      "Esto no es solo historia. Somos nosotros.",
      "Lo que sientes ahora — ese es el punto.",
      "Llévate esto contigo. No los datos. El sentimiento.",
      "La historia no termina aquí. Ahora eres parte de ella.",
    ],
  },
  he: {
    orientation: [
      "תזכור את זה. זה יהיה משמעותי יותר בסוף.",
      "שמור על התחושה הזו. נבנה עליה.",
      "כאן מתחיל הסיפור שלנו. הכל גדל מפה.",
      "זכור את הרגע הזה. תראה אותו אחרת אחר כך.",
    ],
    rising: [
      "תן לזה לשקוע לרגע.",
      "יש חוט שנוצר. מרגיש אותו?",
      "משהו נבנה כאן. תישאר איתי.",
      "אנחנו מתקרבים ללב העניין.",
    ],
    climax: [
      "זה הלב של זה. תן לזה לנחות.",
      "תרגיש את המשקל של מה שזה עתה ראינו.",
      "לפעמים הדבר החזק ביותר הוא פשוט לעמוד כאן.",
      "בלי מילים. פשוט תהיה עם זה.",
    ],
    reflection: [
      "זה לא רק היסטוריה. זה אנחנו.",
      "מה שאתה מרגיש עכשיו — זו הנקודה.",
      "קח את זה איתך. לא את העובדות. את התחושה.",
      "הסיפור לא נגמר כאן. עכשיו אתה חלק ממנו.",
    ],
  },
};

/**
 * Pick a reflection for a stop, ensuring no repeats within a tour.
 * The caller should track used indices between stops.
 */
function pickStopReflection(
  phase: NarrativePhase,
  language: Language,
): string {
  const pool = STOP_REFLECTIONS[language]?.[phase] || STOP_REFLECTIONS.en[phase];
  return pool[Math.floor(Math.random() * pool.length)];
}

// =============================================================================
// NARRATIVE ACT BUILDER
// =============================================================================
//
// Each stop is structured as a 4-act micro-narrative:
//   Act 1  HOOK        — Why this matters (question, tension, or moment)
//   Act 2  STORY ARC   — Build the narrative (surface + human context)
//   Act 3  VIVID DETAIL — The one thing to see + human connection
//   Act 4  REFLECTION   — Conclusion that lands the meaning
//
// Each act produces { plainText, ssml } so we can compose both versions
// cleanly without re-parsing.
// =============================================================================

interface NarrativeAct {
  plainText: string;
  ssml: string;
}

function buildAct(plain: string, ssml: string): NarrativeAct {
  return { plainText: plain, ssml };
}

// =============================================================================
// SCRIPTWRITER TEMPLATES
// =============================================================================

/**
 * Spatial language phrases for embodied guiding
 */
const SPATIAL_PHRASES: Record<Language, {
  standWithMe: string[];
  noticeThis: string[];
  lookHere: string[];
  comeCloser: string[];
}> = {
  en: {
    standWithMe: [
      "Stand with me here.",
      "Come stand beside me.",
      "Let's pause here together.",
      "Join me right here.",
    ],
    noticeThis: [
      "Now look at the lower right corner —",
      "Follow the line from the center outward —",
      "Check the surface — lean in and see the texture —",
      "Look at where the light hits hardest —",
      "Find the darkest part of the composition —",
      "Look at the edges — where the image runs out —",
      "See where the brushwork gets rough —",
      "Notice how the eye is pulled to the center —",
    ],
    lookHere: [
      "Look at the gap between the figures.",
      "Right where the two colors meet.",
      "See where the brushwork changes?",
      "Focus on the hands.",
    ],
    comeCloser: [
      "Get close. See the individual strokes.",
      "Step in — the underpainting shows through.",
      "Lean in. There's a detail you'll miss from back there.",
      "Come closer. The scale shifts when you're right here.",
    ],
  },
  es: {
    standWithMe: [
      "Quédate aquí conmigo.",
      "Ven a mi lado.",
      "Hagamos una pausa aquí.",
      "Únete a mí aquí.",
    ],
    noticeThis: [
      "Nota esto.",
      "Mira este detalle.",
      "¿Ves esto?",
      "Observa esta parte.",
    ],
    lookHere: [
      "Mira aquí.",
      "Justo aquí.",
      "Enfócate en esto.",
      "Tus ojos aquí.",
    ],
    comeCloser: [
      "Acércate.",
      "Da un paso más.",
      "Inclínate.",
      "Acércate a esto.",
    ],
  },
  he: {
    standWithMe: [
      "עמוד איתי כאן.",
      "בוא לעמוד לידי.",
      "בואו נעצור כאן יחד.",
      "הצטרף אליי ממש כאן.",
    ],
    noticeThis: [
      "שים לב לזה.",
      "תסתכל על הפרט הזה.",
      "רואה את זה?",
      "תסתכל על החלק הזה.",
    ],
    lookHere: [
      "תסתכל כאן.",
      "ממש כאן.",
      "התמקד בזה.",
      "העיניים שלך כאן.",
    ],
    comeCloser: [
      "התקרב.",
      "צעד קדימה.",
      "התכופף.",
      "התקרב לזה.",
    ],
  },
};

/**
 * Get a random spatial phrase
 */
function getSpatialPhrase(
  type: "standWithMe" | "noticeThis" | "lookHere" | "comeCloser",
  language: Language
): string {
  const phrases = SPATIAL_PHRASES[language]?.[type] || SPATIAL_PHRASES.en[type];
  return phrases[Math.floor(Math.random() * phrases.length)];
}

// =============================================================================
// STORY HOOK TEMPLATES (STORY-FIRST)
// =============================================================================

/**
 * Story hook templates for story-first narration.
 * These templates create hooks WITHOUT mentioning the object name.
 * 
 * Variables:
 * - {year} - Year created
 * - {artist} - Artist name
 * - {emotion} - Emotional state
 * - {context} - Historical context
 */
const STORY_HOOK_TEMPLATES: Record<Language, {
  timeTravel: string[];
  question: string[];
  tension: string[];
  sensory: string[];
  humanMoment: string[];
  stakes: string[];
  twist: string[];
}> = {
  en: {
    timeTravel: [
      "Made by hand, {year} years ago. Someone made choices here that are still visible, if you look closely.",
      "The world this came from vanished a long time ago — {year} years. The object stayed.",
      "Somewhere, {year} years back, someone set this down and walked away. That moment matters.",
      "Before the glass, before the label — this was wet, unfinished, full of doubt. In someone's hands.",
      "{year} years of people standing roughly where you are, looking at this same thing. You're the latest.",
    ],
    question: [
      "What's the first thing your eye goes to? Hold that. Did {artist} want you to look there?",
      "Here's a question: does this look like the work of someone who was happy? Look closer.",
      "Most labels give you a title and a date. But what would you call this if you didn't know either?",
      "If this were made today, would it be controversial? More than you'd think.",
      "Look at the edges. The parts that aren't the main event. What's happening there?",
      "What's missing from this? Sometimes what the artist left out matters more than what they put in.",
      "Imagine you own this. Where do you hang it? Your answer says something about what you think it means.",
      "Who is this for? Not us — not the museum. Who was {artist} thinking about when they made this?",
    ],
    tension: [
      "Two forces are at war in this piece. One is tradition. The other is someone who's done playing by the rules.",
      "This wasn't supposed to look like this. The convention at the time was the opposite. {artist} knew that.",
      "Look at this and the work next to it. One followed the rules. This one broke them. On purpose.",
      "There's a crack in this — not physical. Ideological. The artist was caught between two worlds.",
      "Most art was made for someone who paid for it. What the patron wanted — and what the artist actually delivered — that's one of the oldest tensions in art. Look for signs of that negotiation here.",
    ],
    sensory: [
      "Start from the bottom and let your eyes move up slowly. The composition changes halfway.",
      "Step back a few feet. Good. Now lean in close — almost two different works depending on where you stand.",
      "Ignore the center for a moment. Look at the corners, the margins — that's where the honesty lives.",
      "There's a texture here you can almost feel. Run your eyes along the surface. See the hand?",
      "Squint. Let the details blur. What shape emerges? That's the architecture underneath.",
      "Cover the left half with your hand. Now the right. They're saying different things.",
      "Look at the lightest point and the darkest point. The distance between them — that's the drama.",
      "Don't read the label yet. Just look. What does your body feel before your mind starts explaining?",
    ],
    humanMoment: [
      "Somewhere, {artist} stopped working on this and decided — it's done. That decision haunts every artist.",
      "Nothing this ambitious gets made without doubt. Look for the marks where decisions were still being made.",
      "Behind every museum piece is labor — years of it. Some days were good, most weren't. {artist}'s work shows both.",
      "This wasn't made in a vacuum. It was made in a room, probably cold, probably small, with other work piled around it.",
      "You're looking at thousands of hours of practice. Not talent — practice. The difference matters.",
    ],
    // ── NEW: Stakes hooks — why this matters right now ──────────────────
    // TRUST FIX (F12): Stakes hooks hedged — these are claims about specific
    // objects that may or may not apply. Hedging language added where the
    // template asserts facts that require exhibit-level verification.
    stakes: [
      "Objects like this often almost didn't survive. War, neglect, deliberate destruction — and yet here it is, in front of you.",
      "Many objects in museums carry contested ownership histories. Its journey here is likely a story in itself.",
      "Early critical reception of work like this was often harsh. The gap between what critics initially said and how we see it today tells its own story.",
      "Work like this was sometimes censored — not for obscenity, but for challenging the people who held power.",
      "Objects like this have been claimed by governments and fought over by museums. The question of who owns the past is rarely settled.",
    ],
    // ── Twist hooks — the unexpected angle ────────────────────────
    // TRUST FIX (F14): Removed "Curators have a different reading" (violates
    // FORBIDDEN_AUTHORITY_PATTERNS — impersonates curator opinion). Replaced
    // with grounded alternatives.
    twist: [
      "The label says one thing. But stare at it for thirty seconds — and you start to wonder if the label got it right.",
      "This looks straightforward until you know the backstory. Then you can't unsee the contradiction.",
      "There's a detail here that scholars have argued about for decades. I'll point it out — you decide.",
      "Most visitors assume they know what this is about. Published scholarship suggests a more complicated reading.",
      "This took {artist} years. Not because it was hard to make — because it was hard to get right.",
    ],
  },
  es: {
    timeTravel: [
      "Imagina estar aquí hace {year} años.",
      "Cierra los ojos. Es el año {year}.",
      "Imagina este momento hace {year} años.",
      "Transpórtate {year} años atrás.",
      "Por un momento, retrocede en el tiempo.",
    ],
    question: [
      "¿Qué crees que pasó justo antes de que se hiciera esto?",
      "¿A qué va tu ojo primero? Quédate con eso.",
      "Si pudieras hacerle una pregunta a quien hizo esto, ¿cuál sería?",
      "¿Te parece terminado? Piénsalo.",
      "¿Qué intenta decir esta pieza? No lo pienses demasiado.",
    ],
    tension: [
      "Algo estaba cambiando cuando se hizo esto. Se nota en el trabajo.",
      "Esto se hizo durante un punto de inflexión. La tensión se ve.",
      "Hay un antes y un después en esta pieza. A ver si encuentras la línea.",
    ],
    sensory: [
      "Siente el peso de lo que tienes ante ti.",
      "Deja que tus ojos descansen aquí un momento.",
      "Respira. Mira de verdad.",
      "Hay algo aquí que la mayoría no ve.",
      "Quédate quieto. Deja que esto te encuentre.",
    ],
    humanMoment: [
      "Esto fue hecho a mano. Cada marca es una decisión.",
      "Alguien pasó tiempo real en esto \u2014 y decidió que estaba listo.",
      "Un ser humano hizo esto. Eso siempre vale la pena recordar.",
      "Piensa en la persona detrás de esto. \u00bfQué intentaban decir?",
      "Acércate. Siempre hay más aquí de lo que esperas.",
    ],
    stakes: [
      "Esto casi no sobrevive. Que lo estés viendo es el final de una historia muy improbable.",
      "La gente peleó por esto. Literalmente. Lo que ves cambió la vida de alguien.",
      "Esto fue polémico cuando se creó. Algunas cosas no han cambiado.",
      "Hay una razón por la que esto está detrás de un vidrio. No es solo antiguo \u2014 es peligroso para ciertas ideas.",
      "Cuando se mostró por primera vez, la gente se fue. Veamos qué no pudieron aceptar.",
    ],
    twist: [
      "Todo lo que asumes sobre esto probablemente está mal. Déjame mostrarte por qué.",
      "La etiqueta dice una cosa. La historia es completamente diferente.",
      "Esto es lo que el museo no pone en el texto de la pared.",
      "La mayoría mira esto y sigue. Eso es exactamente lo que el artista no quería.",
      "Parece simple. A {artist} le tomó años lograr que se viera así.",
    ],
  },
  he: {
    timeTravel: [
      "דמיין שאתה עומד כאן לפני {year} שנים.",
      "עצום עיניים. זו שנת {year}.",
      "תארו לעצמכם את הרגע הזה לפני {year} שנים.",
      "העבירו את עצמכם {year} שנים אחורה.",
      "לרגע, צעד אחורה בזמן.",
    ],
    question: [
      "מה לדעתך קרה רגע לפני שזה נוצר?",
      "לאן העין שלך הולכת ראשונה? תשמור את זה.",
      "אם היית יכול לשאול את מי שעשה את זה שאלה אחת, מה היא הייתה?",
      "נראה לך גמור? תחשוב על זה.",
      "מה היצירה הזו מנסה להגיד? אל תחשוב על זה יותר מדי.",
    ],
    tension: [
      "משהו השתנה כשזה נוצר. אפשר לראות את זה בעבודה.",
      "זה נוצר בנקודת מפנה. המתח ניכר.",
      "יש לפני ואחרי ביצירה הזו. תנסה למצוא את הקו.",
    ],
    sensory: [
      "הרגש את המשקל של מה שלפניך.",
      "תן לעיניים שלך לנוח כאן לרגע.",
      "נשום. באמת תסתכל.",
      "יש כאן משהו שרוב האנשים מפספסים.",
      "עמוד במקום. תן לזה למצוא אותך.",
    ],
    humanMoment: [
      "זה נעשה ביד. כל סימן הוא החלטה שמישהו קיבל לבד.",
      "מישהו השקיע זמן אמיתי בזה \u2014 והחליט שזה מוכן.",
      "בן אדם עשה את זה. זה תמיד שווה לזכור.",
      "תחשוב על האדם מאחורי זה. מה הם ניסו להגיד?",
      "תתקרב. תמיד יש כאן יותר ממה שמצפים.",
    ],
    stakes: [
      "זה כמעט לא שרד. העובדה שאתה רואה את זה היא סוף של סיפור מאוד לא סביר.",
      "אנשים נלחמו על זה. פשוטו כמשמעו. מה שאתה רואה שינה את חייו של מישהו.",
      "זה היה שנוי במחלוקת כשנוצר. יש דברים שלא השתנו.",
      "יש סיבה שזה מאחורי זכוכית. זה לא סתם ישן \u2014 זה מסוכן לרעיונות מסוימים.",
      "כשזה הוצג לראשונה, אנשים קמו ועזבו. בוא נראה מה הם לא יכלו לסבול.",
    ],
    twist: [
      "כל מה שאתה מניח לגבי זה כנראה שגוי. תן לי להראות לך למה.",
      "השלט אומר דבר אחד. הסיפור שונה לגמרי.",
      "הנה מה שהמוזיאון לא כותב על הקיר.",
      "רוב האנשים מציצים ועוברים הלאה. בדיוק מה שהאמן לא רצה.",
      "זה נראה פשוט. לקח ל{artist} שנים לגרום לזה להיראות ככה.",
    ],
  },
};

/**
 * Get a random story hook
 */
function getStoryHook(
  type: keyof typeof STORY_HOOK_TEMPLATES.en,
  language: Language,
  variables?: { year?: string; artist?: string; emotion?: string }
): string {
  const templates = STORY_HOOK_TEMPLATES[language]?.[type] || STORY_HOOK_TEMPLATES.en[type];
  let hook = templates[Math.floor(Math.random() * templates.length)];
  
  // Replace variables
  if (variables?.year) {
    hook = hook.replace("{year}", variables.year);
  }
  if (variables?.artist) {
    hook = hook.replace("{artist}", variables.artist);
  }
  if (variables?.emotion) {
    hook = hook.replace("{emotion}", variables.emotion);
  }
  
  return hook;
}

/**
 * Calculate years ago from a date string.
 * Returns just the number (e.g. "400") for hook template interpolation.
 */
// TRUST FIX (F13): Approximate dates should produce hedged years.
// "c. 1503" or "1884-1886" should yield "roughly 140" not "140".
// Century estimates should yield "around 500" not "500".
function getYearsAgo(dateString?: string): string {
  if (!dateString) return "hundreds of";
  
  // Detect approximate markers
  const isApproximate = /\bc\.?\s*\d|circa|about|around|~|\d{4}\s*[-–]\s*\d{4}/i.test(dateString);
  const hedgePrefix = isApproximate ? "roughly " : "";
  
  // Try to extract year
  const yearMatch = dateString.match(/\d{4}/);
  if (yearMatch) {
    const year = parseInt(yearMatch[0]);
    const yearsAgo = new Date().getFullYear() - year;
    if (yearsAgo > 0) {
      return `${hedgePrefix}${yearsAgo}`;
    }
  }
  
  // Check for century patterns (always approximate)
  const centuryMatch = dateString.match(/(\d+)(?:th|st|nd|rd)\s*century/i);
  if (centuryMatch) {
    const century = parseInt(centuryMatch[1]);
    const midYear = (century - 1) * 100 + 50;
    const yearsAgo = new Date().getFullYear() - midYear;
    return `around ${yearsAgo}`;
  }
  
  return "hundreds of";
}

/**
 * Return a relatable time anchor for first-timers.
 *
 * Converts raw "years ago" into something a non-historian can grasp:
 *   - "about 150 years ago — around the time the telephone was invented"
 *   - "about 500 years ago — before anyone knew the Americas existed"
 *
 * Used to replace raw numbers in hooks for first-timer mode.
 */
export function getRelatableTimeAnchor(dateString?: string): string {
  if (!dateString) return "a very long time ago";

  const yearMatch = dateString.match(/\d{4}/);
  if (!yearMatch) return "a very long time ago";

  const year = parseInt(yearMatch[0]);
  const yearsAgo = new Date().getFullYear() - year;

  if (yearsAgo < 30) return "just a few decades ago";
  if (yearsAgo < 80) return "before most people alive today were born";
  if (yearsAgo < 150) return `about ${yearsAgo} years ago — before cars or airplanes existed`;
  if (yearsAgo < 250) return `about ${yearsAgo} years ago — around the time of the American Revolution`;
  if (yearsAgo < 400) return `about ${yearsAgo} years ago — around the time Shakespeare was writing`;
  if (yearsAgo < 600) return `about ${yearsAgo} years ago — before anyone in Europe knew the Americas existed`;
  if (yearsAgo < 1000) return `about ${yearsAgo} years ago — during the Middle Ages`;
  if (yearsAgo < 2500) return `over ${Math.round(yearsAgo / 100) * 100} years ago — from the ancient world`;
  return `thousands of years ago — from a world completely unlike ours`;
}

/**
 * Choose the best hook type based on stop context
 */
function chooseHookType(stop: PlannedStop): keyof typeof STORY_HOOK_TEMPLATES.en {
  const phase = stop.phase;
  const exhibit = stop.exhibit;
  
  // Use different hook types based on phase, with stakes/twist injected
  // for variety (roughly 20 % of the time they replace the default).
  const r = Math.random();

  switch (phase) {
    case "orientation":
      // Start accessible — but occasionally open with stakes
      if (r < 0.15) return "stakes";
      return r < 0.55 ? "sensory" : "question";
    case "rising":
      // Build tension — or reveal a twist
      if (r < 0.2) return "twist";
      return r < 0.6 ? "tension" : "timeTravel";
    case "climax":
      // Peak moment — stakes, humanMoment, or tension
      if (r < 0.25) return "stakes";
      return r < 0.6 ? "humanMoment" : "tension";
    case "reflection":
      // Wind-down — twist keeps things fresh
      if (r < 0.2) return "twist";
      return r < 0.6 ? "question" : "sensory";
    default: {
      const types: (keyof typeof STORY_HOOK_TEMPLATES.en)[] = [
        "timeTravel", "question", "tension", "sensory",
        "humanMoment", "stakes", "twist",
      ];
      return types[Math.floor(Math.random() * types.length)];
    }
  }
}

// =============================================================================
// GUIDE INTUITION PHRASES
// =============================================================================

/**
 * Intuition phrases spoken naturally by the guide.
 * These are NOT buttons or options - the guide speaks them as judgment.
 */
const INTUITION_PHRASES: Record<Language, {
  linger: string[];
  optional: string[];
  skippable: string[];
  hiddenGem: string[];
}> = {
  en: {
    linger: [
      "This one rewards a slower look.",
      "Take your time here. There's more than first meets the eye.",
      "This one rewards a longer look.",
      "Don't rush this one.",
      "Let it sink in. There's no hurry.",
      "This is worth sitting with for a moment.",
    ],
    optional: [
      "If this doesn't speak to you, that's okay—let's move on.",
      "Not everyone connects with this one, and that's fine.",
      "This piece can be polarizing. Trust your gut.",
      "If you're not feeling it, we can keep going.",
      "Art is subjective. If this isn't landing, let's find something that does.",
      "Not every piece connects with every person. That's normal.",
    ],
    // NOTE: "Skippable" language was flagged by Museum Education Directors
    // as undermining curatorial choices. Reframed to respect the museum's
    // decisions while acknowledging visitor energy levels.
    skippable: [
      "This one is a quieter moment in our tour. Appreciate it at a glance if you like.",
      "If you're running low on energy, a passing look here is perfectly fine.",
      "We can take this one lightly and save our focus for what's ahead.",
      "Think of this as a gentle pause in the tour. Take it at your own pace.",
      "No need to linger here if you'd rather keep moving.",
    ],
    hiddenGem: [
      "This one doesn't have a famous name attached to it. That's exactly why I want to show it to you.",
      "You won't find this in the guidebook. It's the kind of thing you discover on your fifth or sixth visit.",
      "The marquee works get the crowds. This one gets the curators' respect. There's a difference.",
      "I could walk you past this. Most tours do. But there's something here worth seeing.",
      "No blockbuster reputation. No gift shop postcard. Just genuinely good work that rewards attention.",
    ],
  },
  es: {
    linger: [
      "Este merece una mirada más lenta.",
      "Tómate tu tiempo aquí. Hay más de lo que parece.",
      "Yo me quedaría aquí un rato.",
      "No te apures con este.",
    ],
    optional: [
      "Si esto no te habla, está bien—sigamos adelante.",
      "No todos conectan con esta pieza, y está bien.",
      "Esta obra puede ser polarizante. Confía en tu instinto.",
    ],
    skippable: [
      "Este es un momento más tranquilo en nuestro recorrido. Aprecia a tu ritmo.",
      "Si te estás quedando sin energía, una mirada rápida aquí está bien.",
      "Podemos tomar este con calma y guardar energía para lo que viene.",
    ],
    hiddenGem: [
      "La mayoría de la gente pasa de largo. Su pérdida.",
      "Aquí hay algo que las multitudes se pierden.",
      "Entre tú y yo, esto está subestimado.",
    ],
  },
  he: {
    linger: [
      "זה שווה מבט ארוך יותר.",
      "קחו את הזמן כאן. יש יותר ממה שנראה.",
      "הייתי נשאר כאן עוד קצת.",
      "אל תמהרו עם זה.",
    ],
    optional: [
      "אם זה לא מדבר אליך, זה בסדר—נמשיך הלאה.",
      "לא כולם מתחברים לזה, וזה בסדר.",
      "היצירה הזו יכולה להיות מקטבת. סמוך על התחושה שלך.",
    ],
    skippable: [
      "זה רגע שקט יותר בסיור שלנו. קח אותו בקצב שלך.",
      "אם נגמר לך הכוח, מבט חולף כאן זה בסדר גמור.",
      "נוכל לקחת את זה בקלילות ולשמור אנרגיה למה שלפנינו.",
    ],
    hiddenGem: [
      "רוב האנשים עוברים על זה. ההפסד שלהם.",
      "הנה משהו שהקהל מפספס.",
      "בינינו, זה לא מוערך מספיק.",
    ],
  },
};

/**
 * Generate an intuition phrase for a stop based on its guideIntuition
 * Returns undefined if no intuition should be spoken
 */
function generateIntuitionPhrase(stop: PlannedStop, language: Language): string | undefined {
  const intuition = stop.guideIntuition;
  if (!intuition) return undefined;
  
  const phrases = INTUITION_PHRASES[language] || INTUITION_PHRASES.en;
  
  // Choose phrase based on intuition type
  switch (intuition.intuitionType) {
    case "linger":
      // Use the pre-generated linger suggestion if available
      if (intuition.lingerSuggestion) {
        return intuition.lingerSuggestion;
      }
      return getRandomFromArray(phrases.linger);
      
    case "optional":
      // Use the pre-generated optional depth if available
      if (intuition.optionalDepth) {
        return intuition.optionalDepth;
      }
      return getRandomFromArray(phrases.optional);
      
    case "skippable":
      // Only suggest skipping sometimes (not every skippable stop)
      if (Math.random() > 0.6) {
        return getRandomFromArray(phrases.skippable);
      }
      return undefined;
      
    case "hidden-gem":
      return getRandomFromArray(phrases.hiddenGem);
      
    case "essential":
      // Essential stops don't need intuition phrases
      return undefined;
      
    default:
      return undefined;
  }
}

/**
 * Get a random element from an array
 */
function getRandomFromArray<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// =============================================================================
// VARIATION-AWARE PHRASE SELECTORS
// =============================================================================
//
// These functions wrap the original random-choice selectors and route
// decisions through the VariationTracker to enforce diversity budgets.
// The original functions are preserved for backward compatibility.
// =============================================================================

/**
 * Choose hook type using the variation tracker to avoid repeating
 * the same type or scaffold across consecutive stops.
 */
function chooseHookTypeWithTracker(
  stop: PlannedStop,
  tracker: VariationTracker,
  stopIndex: number,
): keyof typeof STORY_HOOK_TEMPLATES.en {
  const allTypes: (keyof typeof STORY_HOOK_TEMPLATES.en)[] = [
    "timeTravel", "question", "tension", "sensory",
    "humanMoment", "stakes", "twist",
  ];
  const phase = stop.phase;

  // Build a phase-appropriate candidate set (same logic as chooseHookType)
  let candidates: (keyof typeof STORY_HOOK_TEMPLATES.en)[];
  switch (phase) {
    case "orientation":
      candidates = ["sensory", "question", "stakes", "humanMoment"];
      break;
    case "rising":
      candidates = ["tension", "timeTravel", "twist", "question"];
      break;
    case "climax":
      candidates = ["stakes", "humanMoment", "tension", "twist"];
      break;
    case "reflection":
      candidates = ["question", "sensory", "twist", "humanMoment"];
      break;
    default:
      candidates = allTypes;
  }

  // Use the tracker to pick a type that respects the budget
  const chosen = tracker.pickHookType(candidates, stopIndex);
  return (chosen as keyof typeof STORY_HOOK_TEMPLATES.en) || candidates[0];
}

/**
 * Get a story hook using the variation tracker to avoid repeating
 * the same scaffold pattern (e.g. "Imagine…", "Close your eyes…").
 */
function getStoryHookWithTracker(
  type: keyof typeof STORY_HOOK_TEMPLATES.en,
  language: Language,
  tracker: VariationTracker,
  stopIndex: number,
  variables?: { year?: string; artist?: string; emotion?: string },
): string {
  const templates = STORY_HOOK_TEMPLATES[language]?.[type] || STORY_HOOK_TEMPLATES.en[type];

  // Pick from pool, avoiding recently used scaffolds
  const chosen = tracker.pickFromPool("hook-scaffold", templates, stopIndex);
  let hook = chosen || templates[Math.floor(Math.random() * templates.length)];

  // Replace variables
  if (variables?.year)    hook = hook.replace("{year}", variables.year);
  if (variables?.artist)  hook = hook.replace("{artist}", variables.artist);
  if (variables?.emotion) hook = hook.replace("{emotion}", variables.emotion);

  return hook;
}

/**
 * Get a spatial phrase using the variation tracker.
 */
function getSpatialPhraseWithTracker(
  type: "standWithMe" | "noticeThis" | "lookHere" | "comeCloser",
  language: Language,
  tracker: VariationTracker,
  stopIndex: number,
): string {
  const phrases = SPATIAL_PHRASES[language]?.[type] || SPATIAL_PHRASES.en[type];
  const chosen = tracker.pickFromPool("spatial", phrases, stopIndex);
  tracker.record("spatial", chosen, stopIndex);
  return chosen;
}

/**
 * Pick a stop reflection using the variation tracker.
 */
function pickStopReflectionWithTracker(
  phase: import("./tour-planner").NarrativePhase,
  language: Language,
  tracker: VariationTracker,
  stopIndex: number,
): string {
  const pool = STOP_REFLECTIONS[language]?.[phase] || STOP_REFLECTIONS.en[phase];
  const chosen = tracker.pickFromPool("reflection", pool, stopIndex);
  tracker.record("reflection", chosen, stopIndex);
  return chosen;
}

/**
 * Generate an intuition phrase using the variation tracker.
 */
function generateIntuitionPhraseWithTracker(
  stop: PlannedStop,
  language: Language,
  tracker: VariationTracker,
  stopIndex: number,
): string | undefined {
  const intuition = stop.guideIntuition;
  if (!intuition) return undefined;

  const phrases = INTUITION_PHRASES[language] || INTUITION_PHRASES.en;

  switch (intuition.intuitionType) {
    case "linger": {
      if (intuition.lingerSuggestion) {
        tracker.record("intuition", intuition.lingerSuggestion, stopIndex);
        return intuition.lingerSuggestion;
      }
      const chosen = tracker.pickFromPool("intuition", phrases.linger, stopIndex);
      tracker.record("intuition", chosen, stopIndex);
      return chosen;
    }
    case "optional": {
      if (intuition.optionalDepth) {
        tracker.record("intuition", intuition.optionalDepth, stopIndex);
        return intuition.optionalDepth;
      }
      const chosen = tracker.pickFromPool("intuition", phrases.optional, stopIndex);
      tracker.record("intuition", chosen, stopIndex);
      return chosen;
    }
    case "skippable": {
      if (Math.random() > 0.6) {
        const chosen = tracker.pickFromPool("intuition", phrases.skippable, stopIndex);
        tracker.record("intuition", chosen, stopIndex);
        return chosen;
      }
      return undefined;
    }
    case "hidden-gem": {
      const chosen = tracker.pickFromPool("intuition", phrases.hiddenGem, stopIndex);
      tracker.record("intuition", chosen, stopIndex);
      return chosen;
    }
    case "essential":
      return undefined;
    default:
      return undefined;
  }
}

// =============================================================================
// GUIDE THINKING SECTION
// =============================================================================

/**
 * Generate the guide's "thinking aloud" section.
 * 
 * This makes the guide feel like a THINKING PRESENCE, not pre-recorded.
 * Examples:
 * - "I want to show you this next because..."
 * - "Remember that object we saw earlier? This connects to it..."
 */
function generateThinkingSection(stop: PlannedStop, language: Language): string | undefined {
  const thinking = stop.guideThinking;
  if (!thinking) return undefined;
  
  const parts: string[] = [];
  
  // Add back-reference if present
  if (thinking.backReference) {
    const { type, pastStopTitle, connectionReason } = thinking.backReference;
    const phrases = BACK_REFERENCE_PHRASES[language]?.[type] || BACK_REFERENCE_PHRASES.en[type];
    let phrase = getRandomFromArray(phrases);
    phrase = phrase.replace("{title}", `"${pastStopTitle}"`);
    
    // Add the connection reason sometimes
    if (connectionReason && Math.random() > 0.5) {
      phrase += ` ${connectionReason}.`;
    }
    
    parts.push(phrase);
  }
  
  // "Thinking aloud" (e.g. "I brought you here because...") is the guide
  // admiring their own tour design. A real guide doesn't explain why they
  // chose a stop — the stop should justify itself. Keep back-references
  // (they build continuity) but skip meta-commentary about the guide's
  // own decision-making.
  // if (thinking.thinkingAloud) { ... } — intentionally skipped
  
  if (parts.length === 0) return undefined;
  
  return parts.join(" ");
}

// =============================================================================
// ARTWORK DETAIL EXTRACTION — Grounding narration in REAL visual details
// =============================================================================
//
// The exhibit data (ExhibitData) carries rich fields: description,
// visualDetails, medium, dimensions, culture, period. These must be
// mined for concrete, specific observations that make the narration
// feel grounded in THIS artwork, not interchangeable filler.
//
// Two outputs:
//   1) visualDetailPhrases — 2-3 specific observations from the description
//   2) mediumStoryPhrase  — the medium woven into a human narrative
//
// Both are injected into the narration acts by generateStopScript.
// =============================================================================

/** Patterns that indicate a visual detail in a description */
const VISUAL_DETAIL_PATTERNS = [
  // Color references
  /\b(vibrant|vivid|bold|muted|subtle|rich|deep|warm|cool|luminous|iridescent)\s+(color|hue|tone|palette|shade|blue|red|green|gold|yellow|orange|purple|crimson|azure|scarlet|emerald|sapphire|ochre|ivory|amber|turquoise|indigo|burgundy|teal|magenta|violet|coral|sienna|umber|cerulean|vermilion)\b/i,
  /\b(blue|red|green|gold|yellow|orange|purple|white|black|silver|bronze|copper|crimson|azure|scarlet|emerald|sapphire|ochre|ivory|amber|turquoise|indigo|violet|coral|sienna|umber|cerulean|vermilion)\s+(background|foreground|sky|water|robe|dress|drapery|cloth|fabric|surface|field|ground)\b/i,
  // Technique references
  /\b(brushwork|brushstrokes?|impasto|glazing|sfumato|chiaroscuro|pointill\w+|cross-hatch\w+|stippl\w+|hatching|wash|fresco|encaustic|gouache|tempera|patina)\b/i,
  // Composition references
  /\b(composition|foreground|background|middle ground|diagonal|horizon|vanishing point|perspective|symmetry|asymmetry|balance|focal point|gaze|gesture|posture|silhouette)\b/i,
  // Texture and material
  /\b(texture|smooth|rough|polished|matte|glossy|translucent|opaque|grainy|porous|veined|carved|etched|engraved|embossed|inlaid|gilded|lacquered|hammered|forged|woven|stitched)\b/i,
  // Figurative details
  /\b(expression|gaze|gesture|posture|hands|fingers|eyes|face|lips|brow|wrinkles|muscles|drapery|folds|flowing|cascading|billowing)\b/i,
  // Spatial details
  /\b(tiny|enormous|miniature|monumental|intricate|delicate|massive|towering|intimate|vast)\b/i,
];

/**
 * Extract 2-3 specific visual detail sentences from the artwork's
 * description and visualDetails fields.
 *
 * Returns phrases that can be directly spoken by the guide, e.g.:
 *   "Notice how Seurat uses thousands of tiny dots of pure color —
 *    if you lean in close, you can see individual blue and orange
 *    points that your eye blends at a distance."
 */
export function extractVisualDetails(exhibit: ExhibitData): string[] {
  const candidates: string[] = [];
  const texts = [exhibit.visualDetails, exhibit.description, exhibit.shortDescription]
    .filter(Boolean) as string[];

  for (const text of texts) {
    // Split into sentences
    const sentences = text.split(/(?<=[.!?])\s+/).filter((s) => s.length > 15);
    for (const sentence of sentences) {
      // Score: how many visual detail patterns match?
      let score = 0;
      for (const pattern of VISUAL_DETAIL_PATTERNS) {
        if (pattern.test(sentence)) score++;
      }
      if (score >= 1) {
        candidates.push(sentence.trim().replace(/\.$/, ""));
      }
    }
  }

  // Deduplicate by checking substring overlap
  const unique: string[] = [];
  for (const c of candidates) {
    const isDuplicate = unique.some(
      (u) => u.toLowerCase().includes(c.toLowerCase().slice(0, 30)) ||
             c.toLowerCase().includes(u.toLowerCase().slice(0, 30))
    );
    if (!isDuplicate) unique.push(c);
  }

  // Return up to 3 best candidates
  return unique.slice(0, 3);
}

/**
 * Medium-to-human-story mapping.
 *
 * Each medium has a human narrative angle that makes the material
 * feel alive. These are NOT encyclopedia facts — they're stories
 * about the EXPERIENCE of creating with this material.
 */
const MEDIUM_STORIES: Record<string, string[]> = {
  // Painting mediums
  "oil on canvas": [
    "Oil dries slowly — which means the artist could change their mind. If you look closely, there are often earlier versions hiding underneath. X-rays of paintings like this reveal second thoughts, abandoned faces, shifted compositions.",
    "Oil on canvas was a practical choice — canvas rolls up for transport, oil allows corrections. What we read as passion was often deliberate problem-solving by a trained professional.",
  ],
  "oil on panel": [
    "Painted on wood, not canvas — the surface is harder and smoother, which gives the paint a different luminosity. Panel was the standard support before canvas became common in the sixteenth century.",
  ],
  "watercolor": [
    "Watercolor is transparent — unlike oil, you can't paint over mistakes. The white of the paper shows through every layer, which means the artist had to plan the lightest areas from the start.",
  ],
  "tempera": [
    "Tempera is made with egg yolk mixed with pigment. It dries quickly — within minutes — so the artist built up the image in thin, deliberate layers rather than blending on the surface.",
  ],
  "fresco": [
    "In true fresco (buon fresco), pigment is applied to wet plaster — the artist had to work in sections, completing each area before the plaster set, typically within a few hours. The pigment bonds chemically with the wall, which is why frescoes can last centuries.",
  ],
  "acrylic": [
    "Acrylic dries fast — within minutes. That speed changes the workflow: less blending on the surface, more working in rapid layers. Some artists loved that urgency; others hated it.",
  ],
  // Sculpture mediums
  "marble": [
    "Marble is a metamorphic rock — limestone transformed by heat and pressure. Carving it is subtractive: every cut removes material that can't easily be replaced. The sculptor worked toward a form that was already, in a sense, inside the block.",
    "The veins you see in the marble are mineral impurities — iron, clay, sand — trapped when the original limestone was transformed by heat and pressure. Each block has a unique pattern, and sculptors often selected blocks specifically for how those veins would interact with the finished form.",
  ],
  "bronze": [
    "Bronze is a metal that lasts almost forever — fire, water, burial, centuries of neglect, it survives. That's why it was chosen. Whoever paid for this wanted it to outlast them.",
    "Making a bronze sculpture is complicated — you start with a model in wax, then build a mold around it, melt the wax out, and pour in hot liquid metal. What looks like one solid piece probably took months to assemble.",
  ],
  "limestone": [
    "Limestone is soft enough to carve with hand tools. You can almost imagine the sculptor's fingers guiding the chisel, feeling the stone give way.",
  ],
  "wood": [
    "Wood grain has a will of its own. The carver had to follow the natural curves of the material, working WITH the tree rather than against it.",
  ],
  "terracotta": [
    "Terracotta — literally 'baked earth.' Someone shaped this from wet clay, let it dry, then fired it in a kiln hoping it wouldn't crack. It survived.",
  ],
  // Print mediums
  "woodblock": [
    "Every line you see was carved in reverse into a wooden block. The artist had to think backwards — what they cut away became the white space.",
  ],
  "etching": [
    "The artist covered a metal plate in wax, then drew through the wax with a needle. Acid bit into the exposed metal — the longer the acid bath, the deeper the line, the darker the print. The artist controlled tone through chemistry and timing.",
  ],
  "lithograph": [
    "Lithography works because oil and water don't mix. The artist drew with a greasy crayon on stone, then wet it — ink sticks only where the drawing is.",
  ],
  // Photography
  "photograph": [
    "A photograph freezes one fraction of a second. Everything you see — the light, the shadow, the expression — existed for just that instant.",
  ],
  "gelatin silver print": [
    "This print was made in a darkroom under dim amber safelight. The photographer exposed light-sensitive paper through a negative, then watched the image slowly appear in a chemical developer bath — a process that still feels like alchemy.",
  ],
  // Textiles
  "silk": [
    "Silk thread starts as a single continuous filament unwound from a silkworm cocoon — sometimes hundreds of meters long. Multiple filaments are twisted together to make usable yarn. The entire process, from cocoon to cloth, is slow and labor-intensive.",
  ],
  "tapestry": [
    "A tapestry this size could take a team of weavers months or years to complete. In high-warp weaving, the weavers worked from behind the tapestry, building the image in reverse — checking their progress with a mirror. The skill required to maintain color and design consistency over that time span is remarkable.",
  ],
  // Ceramics
  "porcelain": [
    "Porcelain requires firing at roughly 1,300°C — hot enough to melt aluminum or copper. Achieving that temperature consistently, and getting the clay this thin without warping, was a technical challenge that took centuries to master.",
    "The origins of true porcelain in China are debated — proto-porcelain dates to the Han dynasty, but the high-fired porcelain we recognize today is often attributed to the Tang or Song periods. Either way, it was well over a thousand years before European potters at Meissen produced a comparable material in 1708.",
  ],
  "stoneware": [
    "Stoneware is tough — fired at extreme heat until it's nearly waterproof. There's an honesty to it. This was made to be used, not just admired.",
  ],
  "celadon": [
    "Celadon gets its color from iron oxide in the glaze, reduced in a low-oxygen kiln. Korean and Chinese potters spent generations perfecting the exact shade — the color was meant to evoke jade, which carried deep cosmological significance.",
  ],
  // ── Non-European making traditions ──────────────────────────────────────
  // These are not separate from 'art' — they ARE art. The distinction
  // between 'craft' and 'art' is a European Enlightenment invention.
  "batik": [
    "Batik is a wax-resist dyeing technique practiced across Java, West Africa, and South Asia. Each layer of wax and dye requires precise temperature control and timing. The patterns often encode social status, spiritual protection, or community identity.",
  ],
  "kente": [
    "Kente cloth is woven on narrow strip looms by Asante and Ewe weavers in present-day Ghana. Each pattern has a name and meaning — some are reserved for royalty, some mark life events. This isn't decoration. It's a language.",
  ],
  "lacquer": [
    "Lacquerwork requires extraordinary patience. Each layer must dry and harden before the next is applied — a single piece can take months or even years. The raw sap from the lacquer tree (urushi) causes severe skin irritation in most people, so working with it required careful handling. Once cured, the surface becomes remarkably durable.",
  ],
  "jade": [
    "Jade cannot be carved in the usual sense — it's too hard. It has to be ground and polished, slowly, over weeks or months. In Mesoamerican and Chinese traditions, jade carried spiritual significance that exceeded gold. The labor invested reflects that value.",
  ],
  "tapa": [
    "Tapa cloth is made from beaten bark — usually mulberry or breadfruit. The process of soaking, beating, and drying is communal work, often done by women. The cloth carried social and ceremonial meaning that European collectors rarely understood or recorded.",
  ],
  "beadwork": [
    "Each bead was placed individually. The patterns are not random — they encode identity, status, prayer, or narrative. Among many Plains and Woodland peoples, beadwork is a form of visual language as complex as any written text.",
  ],
  "quillwork": [
    "Before European glass beads arrived, porcupine quills were the primary decorative material across much of North America. Quillwork required softening each quill in the mouth, dyeing it with plant pigments, and stitching it onto hide. The knowledge was often held by specific societies within a community.",
  ],
  "lost-wax": [
    "The lost-wax casting technique has been independently developed across cultures — in Benin, in South India, in pre-Columbian Mesoamerica, and in ancient Mediterranean societies. Each tradition refined it differently. What they share is the paradox: to create the final piece, you must destroy the original wax model.",
  ],
  "coil pottery": [
    "Coil-built pottery is made without a wheel — each ring of clay is placed by hand, smoothed, and shaped. The technique has been used for thousands of years across the Americas, Africa, and East Asia. The absence of a wheel is not a limitation — it's a different kind of control.",
  ],
  "bark cloth": [
    "Bark cloth is made by stripping and beating the inner bark of certain trees until it becomes soft and flexible. Across Oceania and East Africa, it served as clothing, currency, and ceremonial material. The making process itself was often ceremonial.",
  ],
  "adire": [
    "Adire is a Yoruba textile tradition from present-day Nigeria, using indigo resist-dyeing techniques. The patterns — starch-resist, tied, or stitched — carry names, proverbs, and social commentary. Each cloth is a statement.",
  ],
  "bronze casting": [
    "The bronze casters of Benin produced work of remarkable technical quality using the lost-wax technique — thin-walled, finely detailed castings that astonished Europeans when they encountered them during the 1897 punitive expedition. The British then looted thousands of pieces. The quality of the casting rivaled the best European foundry work of the period.",
  ],
};

/**
 * Generate a medium-based human story phrase for a stop.
 *
 * Uses the exhibit's medium field (e.g. "Oil on canvas, 73.7 × 92.1 cm")
 * to find a matching human-interest story about the material/technique.
 * Returns undefined if the medium isn't recognized.
 */
export function generateMediumStory(exhibit: ExhibitData): string | undefined {
  if (!exhibit.medium) return undefined;

  const mediumLower = exhibit.medium.toLowerCase();

  // Try exact match first, then fuzzy
  for (const [key, stories] of Object.entries(MEDIUM_STORIES)) {
    if (mediumLower.includes(key)) {
      return stories[Math.floor(Math.random() * stories.length)];
    }
  }

  // Broader fallback patterns
  if (/\b(oil)\b/i.test(mediumLower)) {
    return MEDIUM_STORIES["oil on canvas"]![0];
  }
  if (/\b(stone|granite|basalt|obsidian)\b/i.test(mediumLower)) {
    return "This was carved from stone — each strike irreversible. Stone carving traditions developed independently across many cultures, each with their own relationship to the material and their own understanding of what they were bringing into being.";
  }
  if (/\b(gold|silver|precious metal)\b/i.test(mediumLower)) {
    return "Precious metal, shaped by hand. Someone melted, hammered, and polished this until it shone. The material itself was worth a fortune — which made every mistake terrifying.";
  }
  if (/\b(paper|ink)\b/i.test(mediumLower)) {
    return "Ink on paper — so simple, so permanent. Each line was a commitment. There's no undo button with a brush.";
  }
  if (/\b(glass)\b/i.test(mediumLower)) {
    return "Glass is shaped at roughly 1,000°C — hot enough that it flows like honey. The artist had a narrow window to shape it before it cooled and stiffened. Speed and precision had to work together.";
  }

  return undefined;
}

/**
 * Build a dimension-based observation.
 * Makes the visitor aware of the artwork's physical scale.
 */
export function buildDimensionObservation(exhibit: ExhibitData): string | undefined {
  if (!exhibit.dimensions) return undefined;

  // Parse dimensions like "73.7 × 92.1 cm" or "48 x 36 in"
  const dimMatch = exhibit.dimensions.match(
    /(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)\s*(cm|in|mm|m|ft)/i
  );
  if (!dimMatch) return undefined;

  const w = parseFloat(dimMatch[1]);
  const h = parseFloat(dimMatch[2]);
  const unit = dimMatch[3].toLowerCase();

  // Convert to cm for comparison
  const toCm = (val: number, u: string) => {
    if (u === "in") return val * 2.54;
    if (u === "mm") return val / 10;
    if (u === "m") return val * 100;
    if (u === "ft") return val * 30.48;
    return val;
  };
  const widthCm = toCm(w, unit);
  const heightCm = toCm(h, unit);
  const maxDim = Math.max(widthCm, heightCm);

  if (maxDim > 300) {
    return "This is huge — over ten feet across. That's taller than most ceilings. It was probably made for a church or a palace, not a normal room. Step back so you can take in the whole thing.";
  }
  if (maxDim > 150) {
    return "It's bigger than you'd expect from seeing it in a book or on a screen. At this size, you can't take it in with one glance — try scanning from left to right slowly. You'll see things you missed at first.";
  }
  if (maxDim < 25) {
    return "It's small — you could hold it in two hands. That size was intentional. It was made for one person to look at closely, probably in a private room. Step in close — you're seeing it the way it was meant to be seen.";
  }
  if (maxDim < 50) {
    return "It's a small piece — about the size of a laptop screen. That means it was made for close-up viewing, probably in someone's home. Lean in.";
  }

  return undefined;
}

/**
 * Check whether a narration script references specific artwork metadata.
 *
 * Used by the quality gate to reject stops with generic narration
 * that doesn't mention any detail from the actual artwork data.
 *
 * Returns true if the script references at least one of:
 *   - A word from the description/visualDetails (excluding common stopwords)
 *   - The medium or material
 *   - A specific color, technique, or compositional element
 *   - The artist's name
 *   - A date or period reference
 */
export function scriptReferencesArtworkMetadata(
  script: string,
  exhibit: ExhibitData,
): boolean {
  if (!script) return false;
  const scriptLower = script.toLowerCase();

  // 1) Check artist name
  if (exhibit.artist) {
    const artistWords = exhibit.artist.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    if (artistWords.some((w) => scriptLower.includes(w))) return true;
  }

  // 2) Check medium keywords
  if (exhibit.medium) {
    const mediumWords = exhibit.medium.toLowerCase()
      .replace(/[,;()]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 3 && !STOPWORDS.has(w));
    if (mediumWords.some((w) => scriptLower.includes(w))) return true;
  }

  // 3) Check for specific visual/descriptive terms from the exhibit data
  const descriptionTexts = [exhibit.description, exhibit.visualDetails, exhibit.shortDescription]
    .filter(Boolean) as string[];

  for (const text of descriptionTexts) {
    // Extract "meaningful" words (not stopwords, not short)
    const meaningful = text.toLowerCase()
      .replace(/[.,;:!?()"']/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 4 && !STOPWORDS.has(w));

    // If at least 2 meaningful words from the description appear in the script
    let matchCount = 0;
    for (const word of meaningful) {
      if (scriptLower.includes(word)) matchCount++;
      if (matchCount >= 2) return true;
    }
  }

  // 4) Check date/period references
  if (exhibit.date) {
    // Extract year numbers like "1889" or century references like "15th"
    const yearMatch = exhibit.date.match(/\d{4}/);
    if (yearMatch && scriptLower.includes(yearMatch[0])) return true;

    const centuryMatch = exhibit.date.match(/(\d+)(st|nd|rd|th)\s*century/i);
    if (centuryMatch && scriptLower.includes(centuryMatch[0].toLowerCase())) return true;
  }

  // 5) Check culture/period
  if (exhibit.culture) {
    const cultureWords = exhibit.culture.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    if (cultureWords.some((w) => scriptLower.includes(w))) return true;
  }

  return false;
}

/** Common English stopwords that don't count as artwork-specific references */
const STOPWORDS = new Set([
  "the", "this", "that", "with", "from", "have", "been", "were", "they",
  "their", "which", "about", "would", "could", "should", "these", "those",
  "other", "some", "many", "very", "more", "most", "also", "just", "than",
  "then", "when", "what", "where", "here", "there", "each", "every", "both",
  "such", "into", "over", "after", "before", "between", "under", "through",
  "being", "made", "work", "works", "painting", "sculpture", "piece", "object",
  "museum", "gallery", "artist", "century", "period", "style", "collection",
  "known", "often", "used", "using", "like", "including", "includes",
  "depicted", "shows", "showing", "features", "featuring", "located",
]);

// =============================================================================
// LAYERED CONTENT GENERATION
// =============================================================================

/**
 * Generate the layered content for a stop.
 * 
 * LAYERS:
 * 1) Surface - What it is (short) - ALWAYS included
 * 2) Deeper - Why it exists (historical/cultural) - OPTIONAL, offered gently
 * 3) Human - What it reveals about people - ALWAYS included
 * 
 * DEFAULT: Layer 1 + 3 (accessible + meaningful)
 * Layer 2 is stored separately for dynamic inclusion.
 */
function generateLayeredContent(
  stop: PlannedStop,
  language: Language
): {
  mainScript: string;
  deeperScript?: string;
  spokenLayers: SpokenLayers;
} {
  const { meaningLayers, environmentAdjustments } = stop;
  const mainParts: string[] = [];
  
  // Layer 1: Surface (always included)
  let surfaceText = meaningLayers.surface.text;
  
  // Shorten surface if environment suggests it
  if (environmentAdjustments?.shortenNarration) {
    // Take first sentence only
    const firstSentence = surfaceText.split(/[.!?]/)[0];
    if (firstSentence && firstSentence.length > 20) {
      surfaceText = firstSentence + ".";
    }
  }
  
  mainParts.push(surfaceText);
  
  // Layer 3: Human (always included for default)
  // Note: We put human layer last for emotional impact
  let humanText = meaningLayers.human.text;
  
  // Shorten human layer if environment suggests it
  if (environmentAdjustments?.shortenNarration) {
    const firstSentence = humanText.split(/[.!?]/)[0];
    if (firstSentence && firstSentence.length > 20) {
      humanText = firstSentence + ".";
    }
  }
  
  // Build spoken layers tracking
  const spokenLayers: SpokenLayers = {
    surface: true,
    deeper: false,
    human: true,
    deeperOffered: !!meaningLayers.deeper && !environmentAdjustments?.skipDeeperLayer,
  };
  
  // If recommendation is all-layers AND environment doesn't say to skip, include deeper
  const shouldIncludeDeeper = meaningLayers.recommendation === "all-layers" 
    && meaningLayers.deeper 
    && !environmentAdjustments?.skipDeeperLayer;
    
  if (shouldIncludeDeeper) {
    mainParts.push(meaningLayers.deeper!.text);
    spokenLayers.deeper = true;
    spokenLayers.deeperOffered = false;
  }
  
  // Add human layer at the end
  mainParts.push(humanText);
  
  // Generate separate deeper script for optional inclusion (unless environment says skip)
  let deeperScript: string | undefined;
  if (meaningLayers.deeper && !spokenLayers.deeper && !environmentAdjustments?.skipDeeperLayer) {
    deeperScript = `${meaningLayers.deeper.offerPhrase} ${meaningLayers.deeper.text}`;
  }
  
  return {
    mainScript: mainParts.join(" "),
    deeperScript,
    spokenLayers,
  };
}

// =============================================================================
// ENGAGEMENT PROMPT SSML
// =============================================================================

/**
 * Generate SSML for an engagement prompt.
 *
 * Delivery: warm, slightly slower, with a pause before and after to give
 * the visitor space to decide. The prompt should feel like a gentle offer,
 * never pushy.
 */
function generateEngagementPromptSSML(prompt: EngagementPrompt): { ssml: string; plainText: string } {
  const ssmlParts = [
    // Pause before prompt — let the main script breathe
    pause(800),

    // Prompt itself — soft, warm, inviting, with internal breaks and emphasis
    soft(enrichSSML(prompt.promptText)),

    // Pause after — give space to decide
    pause(1200),
  ];

  return {
    ssml: wrapSSML(ssmlParts.join(" ")),
    plainText: prompt.promptText,
  };
}

/**
 * Generate SSML for a related-story action.
 * This is only played when the visitor accepts a "related-story" prompt.
 */
function generateRelatedStorySSML(content: string): { ssml: string; plainText: string } {
  const ssmlParts = [
    pause(400),
    lively(enrichSSML(content)),
    breathPause(),
  ];

  return {
    ssml: wrapSSML(ssmlParts.join(" ")),
    plainText: content,
  };
}

/**
 * Generate SSML for the decline response.
 */
function generateDeclineSSML(declineText: string): { ssml: string; plainText: string } {
  const ssmlParts = [
    soft(enrichSSML(declineText)),
    breathPause(),
  ];
  return {
    ssml: wrapSSML(ssmlParts.join(" ")),
    plainText: declineText,
  };
}

// =============================================================================
// SCRIPT GENERATION
// =============================================================================

/**
 * Generate guide script for a single stop
 * 
 * =============================================================================
 * STORY-FIRST STRUCTURE (ENFORCED) + LAYERED MEANING
 * =============================================================================
 * 
 * 0) GUIDE THINKING - "I want to show you this because..." (optional)
 * 1) STORY HOOK - Question, tension, or moment in time (NO object name!)
 * 2) LAYERED CONTENT:
 *    - Layer 1 (Surface): What it is
 *    - Layer 3 (Human): What it reveals about people
 *    - Layer 2 (Deeper): Optional, offered gently
 * 3) VIVID DETAIL - "Notice this..." with specific observation
 * 4) GUIDE INTUITION - Natural judgment (linger, skip, etc.)
 * 5) TRANSITION - Lead to next stop
 * 
 * VALIDATION:
 * - First sentence must NOT contain object title or gallery number
 * - If validation fails, regenerate with different hook
 */
function generateStopScript(
  stop: PlannedStop,
  language: Language,
  modeConfig: TourModeConfig,
  variationTracker?: VariationTracker,
  stopIndex?: number,
  totalStops?: number,
  earlierStopTitles?: string[],
): {
  ssml: string;
  plainText: string;
  durationSec: number;
  spokenLayers: SpokenLayers;
  deeperLayerSSML?: string;
  deeperLayerPlainText?: string;
  pacingScore?: PacingScore;
} {
  const _stopIdx = stopIndex ?? 0;
  const exhibit = stop.exhibit;
  const title = exhibit.title;
  const artist = exhibit.artist;
  const yearsAgo = getYearsAgo(exhibit.date);
  const tone = stop.emotionalTone;
  const phase = stop.phase;

  // ── Trust & Confidence signals ──────────────────────────────────────
  // TRUST FIX (F1/F2/F3): Read guideConfidence and provenance from the
  // planned stop so narration reflects actual data quality.
  const gc = (stop as { guideConfidence?: { confidenceLevel?: string; spokenHedge?: string; toneMarker?: string } }).guideConfidence;
  const prov = (stop as { provenance?: { type?: string; confidence?: string; sources?: unknown[] } }).provenance;
  const confidenceLevel = gc?.confidenceLevel ?? "confident";
  const spokenHedge = gc?.spokenHedge;
  const provenanceType = prov?.type ?? "general-context";
  const provenanceConfidence = prov?.confidence ?? "medium";
  const isLowTrust = confidenceLevel === "speculative" || confidenceLevel === "open"
    || provenanceType === "general-context" || provenanceConfidence === "low";

  // ── Light treatment flag ────────────────────────────────────────────
  // "Skippable" and "optional" stops deserve less narration — just a
  // hook, surface observation, vivid detail, and a transition.  A real
  // guide doesn't give every painting the full treatment; some get a
  // glance and a sentence. This prevents tour fatigue.
  const isLightTreatment = stop.guideIntuition === "skippable" || stop.guideIntuition === "optional";

  // Collect narrative acts (plain + SSML pairs)
  const acts: NarrativeAct[] = [];

  // ══════════════════════════════════════════════════════════════════════════
  // PREAMBLE — optional guide thinking + environment (sets the human tone)
  // Skipped for light-treatment stops to keep them brisk.
  // ══════════════════════════════════════════════════════════════════════════
  if (!isLightTreatment) {
    const thinkingSection = generateThinkingSection(stop, language);
    if (thinkingSection) {
      acts.push(buildAct(
        thinkingSection,
        soft(enrichSSML(thinkingSection)) + breathPause(),
      ));
    }

    if (stop.environmentAdjustments?.acknowledgement) {
      const envText = stop.environmentAdjustments.acknowledgement;
      acts.push(buildAct(
        envText,
        enrichSSML(envText) + breathPause(),
      ));
    }
  }

  // Determine whether we have explicit narrative beats from the engine
  const beats = stop.narrativeBeats;

  // ══════════════════════════════════════════════════════════════════════════
  // CLIMAX PREAMBLE — build tension by referencing the arc (climax only)
  // This ensures masterpieces are presented IN CONTEXT, not as isolated
  // highlights.  The guide explicitly connects back to earlier stops and
  // signals that this is the peak of the story.
  // ══════════════════════════════════════════════════════════════════════════
  if (stop.climaxContext) {
    const ctx = stop.climaxContext;

    // Tension build — reference earlier stops to create continuity.
    // This is the ONE climax preamble act. We do NOT add "why this is
    // the peak" — the SSML prosody shift (slower, deeper, more emphasis)
    // already communicates importance. A real guide doesn't announce
    // "this is the important one." They just slow down.
    // EMOTIONAL CALIBRATION: tension build should feel like a guide
    // pausing thoughtfully, not like a drumroll. Simple measured delivery
    // with a light intake breath — the content creates the connection.
    // CADENCE FIX (C2): Was breathPause(500) + enrichSSML(~350ms inter-sentence)
    // + pause(600) = 1450ms+ padding. Trimmed to 300ms + text + 400ms.
    acts.push(buildAct(
      ctx.tensionBuild,
      pause(300) + measured(enrichSSML(ctx.tensionBuild)) + pause(400),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ACT 1 — HOOK: Why this matters
  // If narrative beats exist, use the engine-generated hook (which is
  // guaranteed to be varied and phase-appropriate).  Otherwise fall back
  // to the legacy hook generator.
  // SSML: dramatic pacing driven by the stop's emotional tone.
  // ══════════════════════════════════════════════════════════════════════════
  if (beats) {
    // Record the hook in the variation tracker for cross-stop deduplication
    if (variationTracker) {
      variationTracker.recordHook(beats.hook.type, beats.hook.text, _stopIdx);
    }
    acts.push(buildAct(
      beats.hook.text,
      emotionProsody(emphasis(enrichSSML(beats.hook.text), "strong"), tone) + phasePause(phase),
    ));
  } else {
    // FALLBACK: No narrative beats available — use template hooks.
    // Use the variation tracker to avoid repeating the same hook type
    // or scaffold pattern across consecutive stops.
    console.warn(`[TourScriptwriter] No narrative beats for "${title}" — using fallback hook`);
    const hookType = variationTracker
      ? chooseHookTypeWithTracker(stop, variationTracker, _stopIdx)
      : chooseHookType(stop);
    // Bias toward observation-grounded hook types when no beats exist
    const preferredType = (hookType === "timeTravel" || hookType === "tension")
      ? "sensory"
      : hookType;
    const storyHook = variationTracker
      ? getStoryHookWithTracker(preferredType, language, variationTracker, _stopIdx, { year: yearsAgo, artist })
      : getStoryHook(preferredType, language, { year: yearsAgo, artist });
    if (variationTracker) {
      variationTracker.recordHook(preferredType, storyHook, _stopIdx);
    }
    acts.push(buildAct(
      storyHook,
      emotionProsody(emphasis(enrichSSML(storyHook), "strong"), tone) + phasePause(phase),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // TRUST HEDGE — Inject spoken uncertainty for low-trust stops (F1/F2 FIX)
  // If the planner assigned a spoken hedge (speculative/open confidence),
  // weave it between the hook and the story arc so the visitor hears
  // calibrated certainty BEFORE the factual narrative begins.
  // Also inject provenance attribution for museum-verified stops (F3 FIX).
  // ══════════════════════════════════════════════════════════════════════════
  if (spokenHedge && isLowTrust && !isLightTreatment) {
    acts.push(buildAct(
      spokenHedge,
      `<prosody rate="94%">${enrichSSML(spokenHedge)}</prosody>` + breathPause(),
    ));
  } else if (provenanceType === "museum-verified" && _stopIdx > 0 && Math.random() < 0.3) {
    // ~30% of museum-verified stops get a brief provenance nod (not overwhelming)
    const museumNods = language === "en"
      ? [
          "This one comes from the museum's own records —",
          "The museum's collection database tells us —",
          "Based on verified museum records —",
        ]
      : language === "es"
        ? [
            "Esto viene de los registros del propio museo —",
            "La base de datos de la colección nos dice —",
          ]
        : [
            "זה מגיע מהרשומות של המוזיאון עצמו —",
            "מאגר הנתונים של המוזיאון מראה —",
          ];
    const nod = museumNods[_stopIdx % museumNods.length];
    acts.push(buildAct(
      nod,
      enrichSSML(nod) + pause(200),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ACT 2 — STORY ARC: Build the narrative (surface → human context)
  // The layered content system provides surface (what it is) and human
  // (what it reveals about people). We weave them into a rising arc.
  // SSML: moderate pace for surface, slower + softer for human layer.
  // ══════════════════════════════════════════════════════════════════════════
  const layeredContent = generateLayeredContent(stop, language);
  const { surface, human } = stop.meaningLayers;
  let surfaceText = layeredContent.mainScript.split(human.text)[0]?.trim() || surface.text;
  let humanText = human.text;

  // ── Cognitive load regulation ──────────────────────────────────────────
  // If the stop is concept-heavy, simplify terminology and inject metaphors
  // BEFORE the text enters the SSML enrichment pipeline.
  const cogProfile = stop.cognitiveLoadProfile;
  const isConceptHeavy = cogProfile && cogProfile.conceptDensity >= 3;
  if (isConceptHeavy) {
    surfaceText = applyCognitiveLoadAdjustments(surfaceText, cogProfile);
    humanText = applyCognitiveLoadAdjustments(humanText, cogProfile);
  }

  // Surface layer — measured delivery with a breathing pause before the turn
  // Concept-heavy stops get slower pacing to let ideas land.
  // TRUST FIX (F2): Low-trust stops get a slightly more deliberate pace
  // to signal "I'm thinking about what I'm saying" rather than rapid authority.
  const surfaceRate = isConceptHeavy && cogProfile.adjustments.includes("slow-pacing")
    ? "92%"
    : isLowTrust
      ? "94%"
      : "98%";
  acts.push(buildAct(
    surfaceText,
    `<prosody rate="${surfaceRate}">${enrichSSML(surfaceText)}</prosody>` + breathPause(),
  ));

  // Human layer — slower, emotion-coloured, with a dramatic beat after
  // Light-treatment stops skip the human layer; just surface + detail is enough.
  if (!isLightTreatment) {
    acts.push(buildAct(
      humanText,
      emotionProsody(enrichSSML(humanText), tone) + dramaticBeat(),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ACT 2b — CONFLICT / TWIST: Deepens the inquiry
  // This is new in the narrative engine — every stop has a conflict or
  // twist that prevents it from being a flat fact recitation.
  // SSML: measured delivery with emphasis for impact.
  // Light-treatment stops skip conflict entirely.
  // ══════════════════════════════════════════════════════════════════════════
  // EMOTIONAL CALIBRATION: The narrative conflict/twist should feel like a
  // guide raising an eyebrow, not delivering a verdict. Measured delivery
  // is enough — no dramatic beat.
  // CADENCE FIX (C1): Previous act ends with dramaticBeat (800ms). Adding
  // breathPause (500ms) here creates 1300ms dead air. The dramaticBeat
  // already serves as the transition breath, so we start directly.
  if (beats?.conflict?.text && !isLightTreatment) {
    // TRUST FIX (F5): If the stop also has a curated conflict with an
    // uncertaintyPhrase (from the conflict engine), append it to the
    // conflict act so scholarly uncertainty is explicitly spoken.
    const curatedConflict = (stop as { conflict?: { uncertaintyPhrase?: string } }).conflict;
    let conflictText = beats.conflict.text;
    if (curatedConflict?.uncertaintyPhrase) {
      conflictText = `${conflictText} ${curatedConflict.uncertaintyPhrase}`;
    }
    acts.push(buildAct(
      conflictText,
      measured(enrichSSML(conflictText)) + pause(400),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ACT 3 — VIVID DETAIL: The one thing to see
  // Sometimes prefixed with "Notice this" spatial language, sometimes
  // delivered directly. A real guide doesn't always say "look here" —
  // sometimes they just describe and your eye follows.
  // ══════════════════════════════════════════════════════════════════════════
  const vividDetailShort = shortenToMaxWords(stop.vividDetail, 15);
  // 50% spatial prefix, 50% direct delivery for variety
  const useSpatialPrefix = Math.random() > 0.5;
  const spatialPhrase = variationTracker
    ? getSpatialPhraseWithTracker("noticeThis", language, variationTracker, _stopIdx)
    : getSpatialPhrase("noticeThis", language);
  const detailText = useSpatialPrefix
    ? `${spatialPhrase} ${vividDetailShort}.`
    : `${vividDetailShort}.`;

  acts.push(buildAct(
    detailText,
    emphasis(enrichSSML(detailText), "moderate") + pause(600),
  ));

  // ══════════════════════════════════════════════════════════════════════════
  // ACT 3a+ — ARTWORK-GROUNDED DETAILS: Real metadata from the exhibit
  // Extracts specific visual observations from the artwork's description
  // and weaves the medium into a human story. This is what separates
  // a generic narration from one that feels like it's ABOUT THIS artwork.
  // Only included for non-light-treatment stops.
  // ══════════════════════════════════════════════════════════════════════════
  if (!isLightTreatment) {
    // 1) Visual details from description — pick the best one
    const visualDetails = extractVisualDetails(exhibit);
    if (visualDetails.length > 0) {
      // Pick one visual detail (rotate by stop index for variety)
      const selectedDetail = visualDetails[_stopIdx % visualDetails.length];
      const visualPhrase = variationTracker
        ? getSpatialPhraseWithTracker("noticeThis", language, variationTracker, _stopIdx)
        : getSpatialPhrase("noticeThis", language);
      const visualDetailText = `${visualPhrase} ${selectedDetail}.`;
      acts.push(buildAct(
        visualDetailText,
        breathPause() + enrichSSML(visualDetailText) + pause(400),
      ));
    }

    // 2) Medium story — weave the material into a human narrative
    const mediumStory = generateMediumStory(exhibit);
    if (mediumStory) {
      acts.push(buildAct(
        mediumStory,
        breathPause() + soft(enrichSSML(mediumStory)) + pause(500),
      ));
    }

    // 3) Dimension observation — scale awareness
    const dimObs = buildDimensionObservation(exhibit);
    if (dimObs && !mediumStory) {
      // Only add dimension observation if we didn't already add a medium story
      // (to avoid over-stuffing the narration)
      acts.push(buildAct(
        dimObs,
        enrichSSML(dimObs) + pause(400),
      ));
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ACT 3b — NARRATIVE CONNECTION: Tie this stop to the central question
  // Explicitly weaves the central narrative thread so the tour feels
  // like one story, not a list of unrelated stops.
  // For CLIMAX stops: use the question payoff (stronger, more conclusive).
  // SSML: lively pacing to signal momentum and continuity.
  // ══════════════════════════════════════════════════════════════════════════
  // Light-treatment stops skip narrative connection and reflection — just
  // the detail and then move on. Only essential/linger/hidden-gem stops
  // earn the full arc.
  if (!isLightTreatment) {
    if (stop.climaxContext?.questionPayoff) {
      // Climax: the question finds its strongest answer here
      const payoff = stop.climaxContext.questionPayoff;
      // EMOTIONAL CALIBRATION: The payoff should land with weight, not
      // theatrical force. Measured delivery + moderate emphasis is enough.
      // The words do the work; stacking strong emphasis + emotion prosody
      // + 1500ms dramatic beat overproduces the moment.
      acts.push(buildAct(
        payoff,
        breathPause() + measured(emphasis(enrichSSML(payoff), "moderate")) + pause(800),
      ));
    } else if (beats?.connection) {
      acts.push(buildAct(
        beats.connection.text,
        breathPause() + lively(enrichSSML(beats.connection.text)) + pause(400),
      ));
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ACT 3c — GENUINE CONFLICT: Art-historical debate or ethical tension
  // Per AGENTS.md rule #8, tours MUST include genuine conflict. When the
  // planner has assigned a conflict (from the conflict engine), the guide
  // presents the tension using the required AGENTS.md phrases:
  //   - "Scholars still disagree about..."
  //   - "This raises an uncomfortable question..."
  //   - "Not everyone sees it this way..."
  //   - "The debate continues to this day..."
  // The guide NEVER takes sides — presents multiple perspectives.
  // Only included on non-light-treatment stops with a conflict assignment.
  // ══════════════════════════════════════════════════════════════════════════
  // TRUST FIX (F15): Ethical provenance note for contested objects
  // Even in standard tours (not decolonial mode), if the exhibit description
  // contains provenance-sensitive keywords, add a brief ethical note.
  // This only fires when no explicit conflict is assigned (so it doesn't
  // double up with the conflict engine's output).
  if (!stop.conflict && !isLightTreatment) {
    const desc = (exhibit.description || "").toLowerCase() + " " + (exhibit.significance || "").toLowerCase();
    const provenanceKeywords = /\b(looted|stolen|repatriat|colonial|seized|contested|disputed|excavat|removed from|taken from)\b/i;
    if (provenanceKeywords.test(desc)) {
      const ethicalNotes: Record<string, string[]> = {
        en: [
          "There's a conversation happening about how this object arrived here. It's worth knowing that its journey may not have been straightforward.",
          "The story of how this ended up in a museum is more complicated than the label suggests. Not everyone agrees it should be here.",
          "This object's path to this museum involves questions about cultural ownership that are still being debated today.",
        ],
        es: [
          "Hay una conversación sobre cómo este objeto llegó aquí. Su camino puede no haber sido directo.",
        ],
        he: [
          "יש שיחה מתמשכת על איך החפץ הזה הגיע לכאן. הדרך שלו לא הייתה פשוטה.",
        ],
      };
      const lang = language || "en";
      const pool = ethicalNotes[lang] || ethicalNotes.en;
      const ethicalText = pool[_stopIdx % pool.length];
      acts.push(buildAct(
        ethicalText,
        breathPause() + soft(enrichSSML(ethicalText)) + pause(500),
      ));
    }
  }

  if (stop.conflict && !isLightTreatment) {
    const conflictNarration = stop.conflict.narration;
    const uncertainty = stop.conflict.uncertaintyAcknowledgment;

    // Build the conflict section: narration + uncertainty acknowledgment
    const conflictText = `${conflictNarration} ${uncertainty}`;
    // EMOTIONAL CALIBRATION: Conflict and uncertainty should feel
    // conversational, not staged. measured delivery for the narration,
    // natural breath pause, then the uncertainty in a softer register.
    // No dramatic beat — the tension in the words is enough.
    acts.push(buildAct(
      conflictText,
      breathPause() + measured(enrichSSML(conflictNarration)) +
      pause(600) + soft(enrichSSML(uncertainty)) + pause(500),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ACT 4 — REFLECTION: Conclusion that lands the meaning
  // When narrative beats are present, use the engine's reflection which
  // is tailored to the phase and bridges to the next stop.
  // Otherwise fall back to the legacy reflection picker.
  // Skipped entirely in "quick" mode OR for light-treatment stops.
  // ══════════════════════════════════════════════════════════════════════════
  if (modeConfig.includeReflectionAct && !isLightTreatment) {
    if (beats?.reflection) {
      if (variationTracker) {
        variationTracker.record("reflection", beats.reflection.text, _stopIdx);
      }
      acts.push(buildAct(
        beats.reflection.text,
        contemplative(emphasis(enrichSSML(beats.reflection.text), "moderate")) + pause(1000),
      ));
    } else {
      const reflection = variationTracker
        ? pickStopReflectionWithTracker(phase, language, variationTracker, _stopIdx)
        : pickStopReflection(phase, language);
      acts.push(buildAct(
        reflection,
        contemplative(emphasis(enrichSSML(reflection), "moderate")) + pause(1000),
      ));
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // IMAGINATION PROMPT — brief, optional invitation to imagine a sound,
  // past scene, or human moment.  2–3 per tour.  Delivered softly so the
  // visitor can engage or let it drift past.
  // Never on light-treatment stops — keep those brisk.
  // ══════════════════════════════════════════════════════════════════════════
  if (stop.imaginationPrompt && !isLightTreatment) {
    const imgPrompt = stop.imaginationPrompt.spokenPrompt;
    acts.push(buildAct(
      imgPrompt,
      breathPause() + soft(enrichSSML(imgPrompt)) + pause(1200),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // FULL INTENTIONAL SILENCE (AGENTS.md Rule #9)
  // When the planner marks this stop for full silence, the guide speaks
  // an approved silence prompt and then goes completely quiet for 5-10
  // seconds. The [SILENCE: X seconds] marker in the SSML will be converted
  // to actual silent audio by the TTS pipeline.
  // ══════════════════════════════════════════════════════════════════════════
  if (stop.hasFullSilence) {
    const silencePromptText = pickSilencePrompt(language, _stopIdx);
    const silenceDuration = FULL_SILENCE_DURATION_SEC;

    // For first-timers: explain that a silence is coming so they
    // don't think the app crashed. Add a brief "your audio is fine"
    // preamble before the silence prompt.
    const preamble = _activeLanguage === "en"
      ? "Here's something I want to try. I'm going to stop talking for a few seconds. Your audio isn't broken — this is on purpose. Just look at what's in front of you and form your own impression. "
      : "";

    // The prompt is spoken softly, then total silence follows
    acts.push(buildAct(
      `${preamble}${silencePromptText} [SILENCE: ${silenceDuration} seconds]`,
      breathPause() +
      (preamble ? `${enrichSSML(preamble)}${pause(400)}` : "") +
      `<prosody rate="88%" volume="soft">${enrichSSML(silencePromptText)}</prosody>` +
      pause(800) +
      `[SILENCE: ${silenceDuration} seconds]`,
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // TRUST REFRESH — Mid-tour credibility reminder (FIX F10)
  // The opening credibility disclaimer fades from memory by stop 5-6.
  // At the midpoint (~40-60% of tour), inject a brief, natural trust
  // refresher that reminds the visitor of data provenance without being
  // preachy. Only fires once per tour (use stop index targeting).
  // ══════════════════════════════════════════════════════════════════════════
  const _tStops = totalStops ?? 8;
  const _progress = _stopIdx / _tStops;
  if (_progress >= 0.4 && _progress <= 0.6 && _stopIdx % 3 === 0 && !isLightTreatment) {
    const refreshPhrases: Record<string, string[]> = {
      en: provenanceType === "museum-verified"
        ? [
            "Just a quick note — what I've been sharing comes from the museum's own collection data. I'll always tell you when I'm less certain.",
            "By the way, the details I'm giving you come from verified museum records. I'll flag it when I'm working from general knowledge instead.",
          ]
        : provenanceType === "web-sourced"
          ? [
              "I want to be transparent — some of what I'm sharing is drawn from published sources, not directly from the museum's database. I'll flag when I'm less certain.",
              "Quick honesty check — my knowledge of this collection comes from published sources. For the most authoritative details, the museum's own signage is your best bet.",
            ]
          : [
              "I should be upfront — I'm working from general knowledge here, not the museum's own records. I'll always tell you when I'm less sure about something.",
              "A note of transparency — for this part of the tour, I'm drawing on general art historical knowledge. When specifics matter, check the museum's own labels.",
            ],
      es: [
        "Una nota rápida — parte de lo que comparto viene de conocimiento general. Te diré cuando esté menos seguro.",
      ],
      he: [
        "הערה קצרה — חלק ממה שאני משתף מבוסס על ידע כללי. אגיד לך כשאני פחות בטוח.",
      ],
    };
    const lang = language || "en";
    const pool = refreshPhrases[lang] || refreshPhrases.en;
    const refreshText = pool[_stopIdx % pool.length];
    acts.push(buildAct(
      refreshText,
      `<prosody rate="96%">${enrichSSML(refreshText)}</prosody>` + pause(400),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // EPILOGUE — optional enrichment layers (curator insight, intuition,
  // closing loop, transition). These follow the 4-act core.
  // ══════════════════════════════════════════════════════════════════════════

  // Curator insight (rare insider knowledge)
  if (stop.curatorInsight) {
    const { leadIn, content, interpretationLabel } = stop.curatorInsight;
    let insightText = `${leadIn} ${content}`;
    if (interpretationLabel) insightText += ` ${interpretationLabel}`;

    acts.push(buildAct(
      insightText,
      breathPause() + measured(enrichSSML(insightText)) + pause(500),
    ));
  }

  // Curatorial perspective (why this object is displayed here / alongside others)
  // This is injected by writeScripts() via a marker flag on selected stops.
  if ((stop as PlannedStop & { _hasCuratorialPerspective?: boolean })._hasCuratorialPerspective) {
    const curatorialText = generateCuratorialPerspective(language);
    acts.push(buildAct(
      curatorialText,
      breathPause() + measured(enrichSSML(curatorialText)) + pause(600),
    ));
  }

  // Guide intuition (spoken naturally, not as options)
  const intuitionPhrase = variationTracker
    ? generateIntuitionPhraseWithTracker(stop, language, variationTracker, _stopIdx)
    : generateIntuitionPhrase(stop, language);
  if (intuitionPhrase) {
    acts.push(buildAct(
      intuitionPhrase,
      breathPause() + soft(enrichSSML(intuitionPhrase)) + breathPause(),
    ));
  }

  // Closing loop (every 2-3 stops — summarise and reframe)
  // Never on light-treatment stops.
  if (stop.closingLoop && !isLightTreatment) {
    const { emergingSummary, themeReframe, lookAhead } = stop.closingLoop;
    let loopPlain = `${emergingSummary} ${themeReframe}`;
    let loopSSML =
      breathPause()
      + measured(enrichSSML(emergingSummary)) + pause(400)
      + emphasis(enrichSSML(themeReframe), "moderate") + pause(400);
    if (lookAhead) {
      loopPlain += ` ${lookAhead}`;
      loopSSML += lively(enrichSSML(lookAhead)) + breathPause();
    }
    acts.push(buildAct(loopPlain, loopSSML));
  }

  // Transition to next stop
  if (stop.transitionToNext) {
    const transitionShort = shortenToMaxWords(stop.transitionToNext, 12);
    if (variationTracker) {
      variationTracker.record("transition", transitionShort, _stopIdx);
    }
    acts.push(buildAct(
      transitionShort,
      breathPause() + lively(enrichSSML(transitionShort)),
    ));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // STRUCTURAL ENTROPY (R3) — Vary the act ordering across stops
  // ══════════════════════════════════════════════════════════════════════════
  //
  // The default assembly order is: Preamble → Hook → Story → Detail → Reflection.
  // A repeat visitor recognises this sequence within 2-3 tours.
  //
  // Structural variations (applied ~30% of the time, never on stop 0):
  //   "detail-first":    Move vivid detail before the story arc — the visitor
  //                      is invited to look first, then hear the story.
  //   "reflection-wrap": Move reflection to immediately after the hook —
  //                      creates a bookend structure (meaning → evidence → meaning).
  //
  // Preamble (thinking + environment) and epilogue (curator, transition) are
  // never moved — they anchor the beginning and end.
  if (_stopIdx > 0 && !isLightTreatment && acts.length >= 5) {
    const variationRoll = Math.random();
    if (variationRoll < 0.15) {
      // "detail-first": swap the detail act (typically index 3-4) with the
      // story surface act (typically index 2). Find them by content length
      // heuristic: detail acts are shorter (<20 words), story acts are longer.
      const coreStart = stop.climaxContext ? 2 : 1; // skip preamble + climax-pre
      const hookIdx = coreStart; // first core act = hook
      const storyIdx = hookIdx + 1;
      const detailIdx = storyIdx + 2; // skip story surface + human layer
      if (detailIdx < acts.length && storyIdx < acts.length) {
        const detailAct = acts[detailIdx];
        acts.splice(detailIdx, 1);
        acts.splice(storyIdx, 0, detailAct);
      }
    } else if (variationRoll < 0.30) {
      // "reflection-wrap": move the last core act (reflection) to right after
      // the hook, creating: Hook → Reflection → Story → Detail.
      const lastCoreIdx = acts.length - 1; // last act before epilogue
      // Only if the last act looks like a reflection (short, < 25 words)
      const lastAct = acts[lastCoreIdx];
      if (lastAct && lastAct.plainText.split(/\s+/).length < 25) {
        const coreStart = stop.climaxContext ? 2 : 1;
        const insertAfter = coreStart + 1; // after hook
        acts.splice(lastCoreIdx, 1);
        if (insertAfter < acts.length) {
          acts.splice(insertAfter, 0, lastAct);
        }
      }
    }
    // else: ~70% keep the standard order
  }

  // ══════════════════════════════════════════════════════════════════════════
  // COMPOSE FINAL OUTPUT
  // ══════════════════════════════════════════════════════════════════════════

  // Story-first validation (before optional deep layer, which always comes last)
  const firstPlain = acts[0]?.plainText || "";
  const validation = validateStoryFirst(firstPlain, title, language);
  if (!validation.isValid) {
    console.warn(`[TourScriptwriter] Story-first violation: "${firstPlain}"`);
    console.warn(`[TourScriptwriter] Issue: ${validation.reason}`);
  }

  // Build optional deeper layer script with richer SSML.
  // In "deep" mode the deeper layer is folded into the main script
  // so visitors don't have to opt-in; in other modes it stays optional.
  let deeperLayerSSML: string | undefined;
  let deeperLayerPlainText: string | undefined;

  if (layeredContent.deeperScript) {
    if (modeConfig.autoIncludeDeeperLayers) {
      // Deep mode: inline the deeper layer directly into the main acts
      acts.push(buildAct(
        layeredContent.deeperScript,
        breathPause() + emotionProsody(enrichSSML(layeredContent.deeperScript), tone) + pause(600),
      ));
    } else {
      // Standard / quick: keep it as a separate optional script
      deeperLayerPlainText = layeredContent.deeperScript;
      deeperLayerSSML = wrapSSML([
        pause(400),
        emotionProsody(enrichSSML(layeredContent.deeperScript), tone),
        pause(500),
      ].join(" "));
    }
  }

  // Re-compose after potential deep-mode insertion
  let finalPlainText = acts.map(a => a.plainText).join(" ");
  let finalSSML = wrapSSML(acts.map(a => a.ssml).join(" "));

  // ══════════════════════════════════════════════════════════════════════════
  // PACING ENFORCEMENT (AGENTS.md Rule #8)
  // Trim scripts that exceed the phase word-count limit.
  // Opening stops must be short; middle stops can be rich; closing stays focused.
  // ══════════════════════════════════════════════════════════════════════════
  let pacingScoreResult: PacingScore | undefined;
  const _totalStops = totalStops ?? 8; // reasonable default if not provided
  const _earlierTitles = earlierStopTitles ?? [];

  if (totalStops !== undefined) {
    const phase = determinePacingPhase(_stopIdx, _totalStops);
    const limits = PACING_WORD_LIMITS[phase];
    const currentWordCount = finalPlainText.split(/\s+/).filter((w: string) => w.length > 0).length;

    if (currentWordCount > limits.max) {
      // Trim the plain text to fit the word limit
      finalPlainText = trimToWordLimit(finalPlainText, limits.max);
      // Regenerate SSML from trimmed plain text (strip old SSML, re-enrich)
      finalSSML = wrapSSML(enrichSSML(finalPlainText));
      console.log(
        `[TourScriptwriter] Pacing trim: stop ${_stopIdx + 1} (${phase}) ${currentWordCount} → ${finalPlainText.split(/\s+/).length} words (max ${limits.max})`,
      );
    }

    // Compute pacing score
    pacingScoreResult = computePacingScore(
      finalPlainText,
      _stopIdx,
      _totalStops,
      _earlierTitles,
    );
  }

  const finalWordCount = finalPlainText.split(/\s+/).length;
  const finalDurationSec = Math.round((finalWordCount / 150) * 60);

  // Record the full script for n-gram analysis
  if (variationTracker) {
    variationTracker.recordScript(finalPlainText);
  }

  return {
    ssml: finalSSML,
    plainText: finalPlainText,
    durationSec: Math.max(finalDurationSec, 30),
    spokenLayers: layeredContent.spokenLayers,
    deeperLayerSSML,
    deeperLayerPlainText,
    pacingScore: pacingScoreResult,
  };
}

/**
 * Validate that the first sentence is STORY-FIRST (no object name or gallery)
 */
function validateStoryFirst(
  firstSentence: string,
  objectTitle: string,
  language: Language
): { isValid: boolean; reason?: string } {
  const lowerSentence = firstSentence.toLowerCase();
  const lowerTitle = objectTitle.toLowerCase();
  
  // Check for gallery number patterns
  const galleryPatterns = [
    /gallery\s*\d+/i,
    /galería\s*\d+/i,
    /גלריה\s*\d+/i,
    /room\s*\d+/i,
    /sala\s*\d+/i,
    /חדר\s*\d+/i,
  ];
  
  for (const pattern of galleryPatterns) {
    if (pattern.test(lowerSentence)) {
      return { isValid: false, reason: "First sentence mentions gallery number" };
    }
  }
  
  // Check if first sentence contains the object title
  if (lowerSentence.includes(lowerTitle)) {
    return { isValid: false, reason: "First sentence mentions object title" };
  }
  
  // Check for object-first patterns
  const objectFirstPatterns = [
    /^this is\s+(a|an|the)/i,
    /^this\s+(painting|sculpture|work|piece)/i,
    /^before you\s+(is|stands)/i,
    /^here we (have|see)/i,
    /^welcome to/i,
    /^esta es\s+(una?|el|la)/i,
    /^esto es/i,
    /^aquí (vemos|tenemos)/i,
    /^bienvenidos a/i,
    /^זו\s+(ה|יצירה)/i,
    /^לפניכם/i,
    /^ברוכים הבאים/i,
  ];
  
  for (const pattern of objectFirstPatterns) {
    if (pattern.test(lowerSentence)) {
      return { isValid: false, reason: "First sentence uses object-first pattern" };
    }
  }
  
  return { isValid: true };
}

/**
 * Shorten text to maximum number of words
 */
function shortenToMaxWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/);
  if (words.length <= maxWords) {
    return text.trim();
  }
  return words.slice(0, maxWords).join(" ");
}

/**
 * Generate the reflective check-in script — spoken AFTER a stop.
 *
 * Structure:
 *   1. Question — warm, slow, inviting
 *   2. Pause   — give the visitor time to process
 *   3. Follow-up — concrete options, lively delivery
 *   4. Wait    — long pause for voice/button response
 *
 * The SSML is the *question* portion only.  The response handling
 * (and the guide's adaptive acknowledgment) happens at runtime via
 * the heartbeat / feedback engine.
 */
function generateCheckInScript(
  checkIn: import("./tour-planner").ReflectiveCheckIn,
  isQuick: boolean,
): { ssml: string; plainText: string } {
  const plainText = `${checkIn.question} ${checkIn.followUp}`;

  const ssmlParts = [
    // Transition breath — signal the shift from narration to dialogue
    breathPause(),

    // Question — warm, slow, direct eye-contact energy
    soft(enrichSSML(checkIn.question)),
    pause(isQuick ? 800 : 1200),

    // Follow-up — slightly more energised, offering concrete choices
    `<prosody rate="98%">${enrichSSML(checkIn.followUp)}</prosody>`,

    // Wait for response — enough for the visitor to decide, not enough
    // to feel abandoned. Real guides wait ~1.5s before moving on.
    // CADENCE FIX: 2500ms was creating awkward dead air on headphones.
    pause(isQuick ? 1200 : 1800),
  ];

  return { ssml: wrapSSML(ssmlParts.join(" ")), plainText };
}

/**
 * Generate the walking commentary script — spoken BETWEEN stops.
 *
 * Structure:
 *   1. Passing-by  — conversational, sets the physical scene
 *   2. Bridge      — measured, connects previous stop to upcoming one
 *   3. Look-for    — lively, invites active observation while walking
 *
 * In "quick" mode the commentary is shorter but still present so the
 * visitor never feels like they're just shuffling between rooms.
 */
function generateWalkingCommentaryScript(
  commentary: import("./tour-planner").WalkingCommentary,
  isQuick: boolean,
): { ssml: string; plainText: string } {
  // A real guide says at most ONE thought while walking. Not a lecture.
  // Standard tours: passing-by + one of (narrativeBridge OR lookFor).
  // Quick tours: just the passing-by.
  // Only deep/full mode would include preview and comparison (handled by
  // the caller via modeConfig, not here — we keep it lean).

  const plainParts: string[] = [commentary.passingBy];
  const ssmlParts: string[] = [
    // 1. Passing-by — conversational, friendly
    `<prosody rate="${isQuick ? "105%" : "98%"}">${enrichSSML(commentary.passingBy)}</prosody>`,
    breathPause(),
  ];

  if (!isQuick) {
    // Pick ONE continuation — narrative bridge OR look-for, not both.
    // Alternate to maintain variety across stops.
    const useNarrativeBridge = Math.random() > 0.5;
    if (useNarrativeBridge && commentary.narrativeBridge) {
      plainParts.push(commentary.narrativeBridge);
      ssmlParts.push(
        measured(enrichSSML(commentary.narrativeBridge)),
        pause(500),
      );
    } else if (commentary.lookFor) {
      plainParts.push(commentary.lookFor);
      ssmlParts.push(
        lively(emphasis(enrichSSML(commentary.lookFor), "moderate")),
        pause(600),
      );
    }
  }

  const plainText = plainParts.join(" ");
  return { ssml: wrapSSML(ssmlParts.join(" ")), plainText };
}

/**
 * Generate the orientation script — spoken BEFORE the first object.
 *
 * Structure:
 *   1. Museum position   — warm, slow (grounds the visitor physically)
 *   2. Story preview     — measured, builds anticipation
 *   3. Teaser 1          — lively, pique curiosity
 *   4. Teaser 2          — lively, pique curiosity further
 *   5. Transition breath — silence before the opening hook
 *
 * Even in "quick" mode the orientation is never skipped — it's just tighter.
 */
function generateOrientationScript(
  tour: PlannedTour,
  _modeConfig: TourModeConfig,
): { ssml: string; plainText: string } {
  const { orientation } = tour;
  const isFirstTimer = tour.visitorProfile?.isFirstTimer ?? false;

  // ── First-timer spatial context ──────────────────────────────────────
  // Before the normal orientation, give the first-timer a mental map:
  // where they are, how the museum is laid out, and basic logistics.
  const firstTimerPreamble = isFirstTimer
    ? `Alright, here's the layout: ${orientation.museumPosition} Our tour stays mostly on this level. No stairs unless I say so. If you need a bathroom or water — just let me know. `
    : "";

  const plainParts = [
    firstTimerPreamble,
    orientation.museumPosition,
    orientation.storyPreview,
    orientation.teaser1,
    orientation.teaser2,
  ].filter(Boolean);
  const plainText = plainParts.join(" ");

  const isQuick = tour.tourMode === "quick";

  const ssmlParts = [
    // 1. Museum position — warm, grounding
    // CADENCE FIX: "slow" (~75%) made the opening sluggish. A real guide
    // starts warm and slightly under-paced, not dramatically slow.
    // 93% is perceptibly unhurried without dragging.
    `<prosody rate="93%">${emphasis(enrichSSML(orientation.museumPosition), "moderate")}</prosody>`,
    pause(isQuick ? 300 : 500),

    // 2. Story preview — measured, informational but enticing
    measured(enrichSSML(orientation.storyPreview)),
    pause(isQuick ? 300 : 600),

    // 3. Teaser 1 — lively, spark curiosity
    lively(emphasis(enrichSSML(orientation.teaser1), "moderate")),
    breathPause(),

    // 4. Teaser 2 — lively, build further
    lively(emphasis(enrichSSML(orientation.teaser2), "moderate")),
    pause(isQuick ? 400 : 800),
  ];

  return { ssml: wrapSSML(ssmlParts.join(" ")), plainText };
}

/**
 * Generate opening script
 *
 * Structure:
 *   1. Welcome — warm, slow, strong emphasis
 *   2. Hook — contemplative pacing, dramatic beat after
 *   3. Theme intro — measured delivery
 *   4. Promise — lively pacing to build anticipation
 */
function generateOpeningScript(tour: PlannedTour, modeConfig: TourModeConfig): { ssml: string; plainText: string } {
  const { opening, museum } = tour;
  const isFirstTimer = tour.visitorProfile?.isFirstTimer ?? false;

  // For first-timers: add a settling instruction before the welcome
  const settlingText = isFirstTimer
    ? `Find a comfortable spot to stand. You don't need to be right next to anything yet — I'll tell you where to look. `
    : "";
  const welcomeText = `${settlingText}Welcome to ${museum.name}.`;

  // Quick mode: tighter opening — skip the contemplative hook delivery
  if (tour.tourMode === "quick") {
    const plainText = `${welcomeText} ${opening.hook} ${opening.promise}`;
    const ssmlParts = [
      `<prosody rate="medium">${emphasis(enrichSSML(welcomeText), "moderate")}</prosody>`,
      pause(400),
      lively(enrichSSML(opening.hook)),
      pause(300),
      lively(enrichSSML(opening.promise)),
      breathPause(),
    ];
    return { ssml: wrapSSML(ssmlParts.join(" ")), plainText };
  }

  // Standard / deep opening — now introduces theme AND emotional arc
  const arcIntro = opening.arcIntro || "";
  const plainText = [welcomeText, opening.hook, opening.themeIntro, arcIntro, opening.promise]
    .filter(Boolean)
    .join(" ");

  const ssmlParts = [
    // Welcome — warm, strong, let the name land
    // CADENCE FIX: "slow" (~75%) dragged the opening. 93% is warm without sluggish.
    `<prosody rate="93%">${emphasis(enrichSSML(welcomeText), "strong")}</prosody>`,
    pause(500),

    // Hook — the emotional doorway; contemplative pace
    contemplative(enrichSSML(opening.hook)),
    dramaticBeat(),

    // Theme intro — measured, informational
    measured(enrichSSML(opening.themeIntro)),
    pause(400),

    // Emotional arc intro — sets expectations for the journey's shape
    ...(arcIntro ? [
      breathPause(),
      soft(enrichSSML(arcIntro)),
      pause(400),
    ] : []),

    // Promise — slightly energised to spark anticipation
    lively(enrichSSML(opening.promise)),
    breathPause(),
  ];

  // Deep mode: add an extra pause after the hook to let it settle
  if (tour.tourMode === "deep") {
    ssmlParts.splice(3, 0, pause(600));
  }

  const ssml = wrapSSML(ssmlParts.join(" "));
  return { ssml, plainText };
}

/**
 * Generate closing script
 *
 * Structure (NO exhibit summaries):
 *   1. Narrative return  — revisit the central question
 *   2. Modern connection — link the themes to the visitor's life today
 *   3. Lingering thought — one sentence that stays for days
 *   4. Thank you         — warm, conversational goodbye
 */
function generateClosingScript(tour: PlannedTour, modeConfig: TourModeConfig): { ssml: string; plainText: string } {
  const { closing } = tour;

  // Quick mode: narrative return + lingering thought + thank you
  if (tour.tourMode === "quick") {
    const plainText = `${closing.narrativeReturn} ${closing.lingeringThought} ${closing.thankyou}`;
    const ssmlParts = [
      measured(enrichSSML(closing.narrativeReturn)),
      pause(600),
      soft(emphasis(enrichSSML(closing.lingeringThought), "moderate")),
      pause(500),
      `<prosody rate="medium">${emphasis(enrichSSML(closing.thankyou), "moderate")}</prosody>`,
      pause(600),
    ];
    return { ssml: wrapSSML(ssmlParts.join(" ")), plainText };
  }

  // Standard / deep closing — full four-part ending
  const arcResolution = tour.emotionalArc?.resolution || "";
  const plainParts = [
    closing.narrativeReturn,
    arcResolution,
    closing.modernConnection,
    closing.lingeringThought,
    closing.thankyou,
  ].filter(Boolean);
  const plainText = plainParts.join(" ");

  const ssmlParts = [
    // 1. Narrative return — contemplative, revisiting the opening question
    contemplative(enrichSSML(closing.narrativeReturn)),
    pause(tour.tourMode === "deep" ? 1500 : 1000),

    // Emotional arc resolution (if available) — the payoff of the journey
    ...(arcResolution ? [
      soft(emphasis(enrichSSML(arcResolution), "moderate")),
      dramaticBeat(),
    ] : []),

    // 2. Modern connection — measured, let the relevance land
    measured(enrichSSML(closing.modernConnection)),
    dramaticBeat(),

    // 3. Lingering thought — soft, the sentence that stays
    // CADENCE FIX: 88% instead of "slow" (~75%) to prevent closing from dragging
    `<prosody rate="88%" volume="soft">${emphasis(enrichSSML(closing.lingeringThought), "strong")}</prosody>`,
    pause(tour.tourMode === "deep" ? 1500 : 1000),

    // 4. Thank you — warm, emphatic, the final human moment
    `<prosody rate="90%">${emphasis(enrichSSML(closing.thankyou), "moderate")}</prosody>`,
    pause(1000),
  ];

  if (tour.tourMode === "deep") {
    ssmlParts.push(pause(1000)); // extra silence at the end
  }

  const ssml = wrapSSML(ssmlParts.join(" "));
  return { ssml, plainText };
}

/**
 * Generate final reflection script - the personal takeaway
 *
 * This is spoken VERY SLOWLY and focuses on:
 * - Universal human themes (not facts)
 * - Meaning over information
 * - Invitation to feel, not to answer
 *
 * GOAL: The user leaves feeling CHANGED, not just informed.
 *
 * SSML strategy:
 *   1. Long silence — let the tour settle
 *   2. Universal theme — x-slow, moderate emphasis, gravity
 *   3. Moment of reflection — whisper-soft, almost private
 *   4. Lasting impression — slow, warm, strong — the final word
 *   5. Extended silence — the resonance after the last note
 */
function generateFinalReflectionScript(tour: PlannedTour, modeConfig: TourModeConfig): { ssml: string; plainText: string } {
  const { finalReflection } = tour;

  // Quick mode: a single warm takeaway — no extended silences
  if (tour.tourMode === "quick") {
    const plainText = finalReflection.lastingImpression;
    const ssmlParts = [
      pause(600),
      soft(emphasis(enrichSSML(finalReflection.lastingImpression), "moderate")),
      pause(800),
    ];
    return { ssml: wrapSSML(ssmlParts.join(" ")), plainText };
  }

  const plainText = [
    finalReflection.universalTheme,
    finalReflection.momentOfReflection,
    finalReflection.lastingImpression,
  ].join(" ");

  const ssmlParts = [
    // Long silence — let the tour settle before this final moment
    pause(tour.tourMode === "deep" ? 2000 : 1500),

    // Universal theme — contemplative, emphatic, full of gravity
    contemplative(emphasis(enrichSSML(finalReflection.universalTheme), "moderate")),
    pause(tour.tourMode === "deep" ? 1500 : 1200),

    // Moment of reflection — almost whispered, private, intimate
    // CADENCE FIX: x-slow (~60%) was creating a 20+ second drone.
    // 85% + very soft is the gentlest we go — still recognizably human.
    `<prosody rate="85%" volume="x-soft" pitch="-1st">${enrichSSML(finalReflection.momentOfReflection)}</prosody>`,
    pause(tour.tourMode === "deep" ? 1500 : 1000),

    // Lasting impression — warm, strong — the note that lingers
    `<prosody rate="90%">${emphasis(enrichSSML(finalReflection.lastingImpression), "strong")}</prosody>`,

    // Extended silence — the resonance after the last note fades
    pause(tour.tourMode === "deep" ? 3500 : 2500),
  ];

  const ssml = wrapSSML(ssmlParts.join(" "));
  return { ssml, plainText };
}

// =============================================================================
// CURATORIAL INTENT STORYTELLING
// =============================================================================
//
// At least one stop per tour explains WHY this object is displayed HERE,
// and why alongside its neighbours.  The guide frames placement as an
// intentional curatorial choice — not an accident of wall space.
//
// RULES:
//   - 1–2 stops per tour get curatorial perspective
//   - Must explain placement rationale (why here, why next to these)
//   - Framed as intentional choice, never arbitrary
//   - Short: 1–2 sentences max
//   - Delivered with quiet authority (measured pacing)
// =============================================================================

/**
 * Curatorial perspective phrases.
 * Placeholders: {title}, {neighbour}, {reason}
 */
const CURATORIAL_PERSPECTIVE_TEMPLATES: Record<Language, {
  whyHere: string[];
  whyTogether: string[];
}> = {
  en: {
    whyHere: [
      "There's a reason this is in this part of the collection. It marks a turning point — a moment where the conversation changes direction.",
      "Nothing in a museum is accidental. Every placement is a curatorial argument about what matters and why.",
      "The curators chose to put this here for a reason. Think about what you just saw, and what comes next. That sequence is intentional.",
    ],
    whyTogether: [
      "The works in this room were chosen as a group. Alone, each is beautiful. Together, they tell a bigger story.",
      "These pieces are in conversation — one asks a question, the other answers it. That's curatorial thinking.",
      "The curators wanted you to see these together. The distance between them — in time, in style, in ambition — is the point.",
    ],
  },
  es: {
    whyHere: [
      "Hay una razón por la que esto está en esta parte de la colección. Marca un punto de inflexión — un momento donde la conversación cambia.",
      "Nada en un museo es accidental. Cada ubicación es un argumento curatorial.",
      "Los curadores eligieron poner esto aquí por una razón. Piensa en lo que acabas de ver y lo que viene. Esa secuencia es intencional.",
    ],
    whyTogether: [
      "Las obras en esta sala fueron elegidas como grupo. Solas, cada una es bella. Juntas, cuentan una historia más grande.",
      "Estas piezas están en conversación — una pregunta, la otra responde. Eso es pensamiento curatorial.",
      "Los curadores querían que vieras estas juntas. La distancia entre ellas — en tiempo, en estilo — es el punto.",
    ],
  },
  he: {
    whyHere: [
      "יש סיבה שזה בחלק הזה של האוסף. זו נקודת מפנה — רגע שבו השיחה משנה כיוון.",
      "שום דבר במוזיאון לא מקרי. כל מיקום הוא טיעון אוצרותי על מה חשוב ולמה.",
      "האוצרים בחרו לשים את זה כאן מסיבה. תחשוב על מה שראית קודם ומה בא אחר כך. הרצף הזה מכוון.",
    ],
    whyTogether: [
      "היצירות בחדר הזה נבחרו כקבוצה. לבד, כל אחת יפה. ביחד, הן מספרות סיפור גדול יותר.",
      "היצירות האלה בשיחה — אחת שואלת שאלה, השנייה עונה. זו חשיבה אוצרותית.",
      "האוצרים רצו שתראה את אלה ביחד. המרחק ביניהן — בזמן, בסגנון — זו הנקודה.",
    ],
  },
};

/**
 * Select which stops should receive curatorial perspective.
 * Returns 1–2 stop indices, preferring mid-tour stops with curator insights
 * or stops in the "rising" or "climax" phase.
 */
function selectCuratorialPerspectiveStops(
  stops: PlannedStop[],
): number[] {
  if (stops.length < 3) return [0];

  // Score each stop for curatorial perspective suitability
  const scored = stops.map((s, i) => {
    let score = 0;
    // Prefer stops with existing curator insight (extends naturally)
    if (s.curatorInsight) score += 3;
    // Prefer rising and climax phases
    if (s.phase === "rising") score += 2;
    if (s.phase === "climax") score += 1;
    // Prefer mid-tour stops
    const progress = i / stops.length;
    if (progress > 0.2 && progress < 0.8) score += 2;
    // Avoid first and last
    if (i === 0 || i === stops.length - 1) score -= 5;
    return { index: i, score };
  });

  // Sort by score, pick top 1–2
  scored.sort((a, b) => b.score - a.score);
  const count = stops.length >= 6 ? 2 : 1;
  return scored.slice(0, count).map(s => s.index).sort((a, b) => a - b);
}

/**
 * Generate a curatorial perspective snippet for a stop.
 */
function generateCuratorialPerspective(
  language: Language,
): string {
  const templates = CURATORIAL_PERSPECTIVE_TEMPLATES[language]
    || CURATORIAL_PERSPECTIVE_TEMPLATES.en;

  // Randomly choose between "why here" and "why together"
  const pool = Math.random() > 0.4 ? templates.whyHere : templates.whyTogether;
  return pool[Math.floor(Math.random() * pool.length)];
}

// =============================================================================
// REVISIT HOOKS
// =============================================================================
//
// The guide occasionally references:
//   - Areas the tour didn't cover
//   - Future visits ("Next time you come…")
//   - Alternate tour paths ("There's a whole other story here…")
//
// RULES:
//   - NEVER framed as upsell ("Upgrade to see…")
//   - Always genuine curiosity or invitation
//   - Max 2 per tour — scarcity preserves impact
//   - Placed in walking commentary or closing, not mid-stop
// =============================================================================

/**
 * Revisit hook types
 */
type RevisitHookKind = "uncovered-area" | "future-visit" | "alternate-path";

/**
 * Pool of revisit hook phrases, keyed by kind and language.
 * Placeholders: {area}, {museum}, {theme}
 */
const REVISIT_HOOKS: Record<RevisitHookKind, Record<Language, string[]>> = {
  "uncovered-area": {
    en: [
      "We didn't make it to {area} today. There's a whole conversation waiting there.",
      "Just around the corner is {area} — we'll save that for another day.",
      "There's a room we passed that I wish we had time for. {area} has its own story.",
      "If you find yourself wandering after this, {area} is worth a look.",
    ],
    es: [
      "No llegamos a {area} hoy. Hay toda una conversación esperando allí.",
      "A la vuelta de la esquina está {area} — lo guardaremos para otro día.",
      "Hay una sala que pasamos y me hubiera gustado tener tiempo. {area} tiene su propia historia.",
    ],
    he: [
      "לא הספקנו להגיע ל{area} היום. יש שם שיחה שלמה שמחכה.",
      "ממש מעבר לפינה יש את {area} — נשמור את זה ליום אחר.",
      "יש חדר שעברנו לידו שהייתי רוצה שהיה לנו זמן בשבילו. ל{area} יש סיפור משלו.",
    ],
  },
  "future-visit": {
    en: [
      "Next time you come, start from the other end. The whole place reads differently.",
      "Come back on a weekday morning. The light is different. So is the silence.",
      "Next time, pick just one room and sit with it. That's a whole different experience.",
      "When you return, bring someone. Seeing art with another person changes everything.",
    ],
    es: [
      "La próxima vez que vengas, empieza desde el otro extremo. Todo el lugar se lee diferente.",
      "Vuelve un día entre semana por la mañana. La luz es diferente. También el silencio.",
      "La próxima vez, elige solo una sala y quédate. Es una experiencia completamente diferente.",
    ],
    he: [
      "בפעם הבאה שתבוא, תתחיל מהצד השני. כל המקום נקרא אחרת.",
      "תחזור בבוקר של יום חול. האור שונה. גם השקט.",
      "בפעם הבאה, תבחר חדר אחד ותישב איתו. זו חוויה שונה לגמרי.",
    ],
  },
  "alternate-path": {
    en: [
      "There's another story in these walls — one about {theme}. Maybe next time.",
      "We followed one thread today. There are others. The {theme} path is a good one.",
      "Everything we saw has another angle. A tour about {theme} would show a completely different museum.",
    ],
    es: [
      "Hay otra historia en estas paredes — una sobre {theme}. Quizás la próxima vez.",
      "Seguimos un hilo hoy. Hay otros. El camino de {theme} es bueno.",
    ],
    he: [
      "יש סיפור אחר בקירות האלה — אחד על {theme}. אולי בפעם הבאה.",
      "עקבנו אחרי חוט אחד היום. יש אחרים. המסלול של {theme} הוא טוב.",
    ],
  },
};

/**
 * Generate revisit hooks for a tour.
 * Returns 1–2 hooks chosen from the available context.
 */
function generateRevisitHooks(
  tour: PlannedTour,
  language: Language,
): { kind: RevisitHookKind; text: string }[] {
  const hooks: { kind: RevisitHookKind; text: string }[] = [];
  const museumName = tour.museum?.name || "this museum";

  // 1. Uncovered area hook — reference the REST of the museum generically
  // (we don't know actual gallery names, so we never fabricate them)
  const uncoveredPool = REVISIT_HOOKS["uncovered-area"][language]
    || REVISIT_HOOKS["uncovered-area"].en;
  // Use "the rest of {museum}" or "what we didn't see today" — never a specific wing name
  const areaName = language === "he"
    ? `מה שלא הספקנו היום ב${museumName}`
    : language === "es"
    ? `lo que no vimos hoy en ${museumName}`
    : `what we didn't get to today at ${museumName}`;
  hooks.push({
    kind: "uncovered-area",
    text: uncoveredPool[Math.floor(Math.random() * uncoveredPool.length)]
      .replace(/\{area\}/g, areaName)
      .replace(/\{museum\}/g, museumName),
  });

  // 2. Future visit or alternate path (pick one)
  // Use the tour's own theme to derive an "alternate" — never fabricate themes
  const tourTheme = tour.theme?.name || "";
  const useAlternatePath = tourTheme && Math.random() > 0.5;
  if (useAlternatePath) {
    const altPool = REVISIT_HOOKS["alternate-path"][language]
      || REVISIT_HOOKS["alternate-path"].en;
    // The "alternate theme" is simply "a different angle on the same collection"
    const altTheme = language === "he"
      ? "הזווית ההפוכה"
      : language === "es"
      ? "el ángulo opuesto"
      : "the opposite angle";
    hooks.push({
      kind: "alternate-path",
      text: altPool[Math.floor(Math.random() * altPool.length)]
        .replace(/\{theme\}/g, altTheme)
        .replace(/\{museum\}/g, museumName),
    });
  } else {
    const futPool = REVISIT_HOOKS["future-visit"][language]
      || REVISIT_HOOKS["future-visit"].en;
    hooks.push({
      kind: "future-visit",
      text: futPool[Math.floor(Math.random() * futPool.length)]
        .replace(/\{museum\}/g, museumName),
    });
  }

  return hooks;
}

// =============================================================================
// MAIN SCRIPTWRITER
// =============================================================================

/**
 * Write scripts for a planned tour
 * 
 * This is Stage 2 of tour generation:
 * - Takes a PlannedTour from the Planner
 * - Writes guideScriptSSML for each stop
 * - Follows the scriptwriter rules strictly
 */
export function writeScripts(
  plannedTour: PlannedTour,
  guideCharacter?: GuideCharacter,
): ScriptedTour {
  const language = plannedTour.language;
  const modeConfig = resolveModeConfig(plannedTour.tourMode);

  // Set module-level language so enrichSSML() uses the correct locale
  _activeLanguage = language;

  // ── Variation engine — tracks repetition across the entire tour ──────
  // Creates a stateful tracker that enforces lexical diversity budgets.
  // Passed to every stop-level generator so phrase selection avoids
  // recently used scaffolds, hook types, transitions, etc.
  const variationTracker = new VariationTracker(plannedTour.stops.length);
  
  console.log(`[TourScriptwriter] Writing scripts for ${plannedTour.stops.length} stops (mode=${plannedTour.tourMode})`);

  // Generate orientation script — ALWAYS first, before any object commentary
  // Speed mode: skip orientation entirely — visitor wants to start NOW
  // Relaxed mode: generate normally, then slow down the SSML
  const orientationScript = plannedTour.socialMode === "speed"
    ? { ssml: wrapSSML(""), plainText: "" }
    : generateOrientationScript(plannedTour, modeConfig);
  if (plannedTour.socialMode === "relaxed" && orientationScript.plainText) {
    orientationScript.ssml = wrapSSML(
      `<prosody rate="${RELAXED_SSML_RATE}" volume="${RELAXED_SSML_VOLUME}">${enrichSSML(orientationScript.plainText)}</prosody>`,
    );
  }
  console.log(`[TourScriptwriter] Orientation: ${orientationScript.plainText.split(/\s+/).length} words${plannedTour.socialMode === "speed" ? " (skipped — speed mode)" : ""}`);
  
  // Generate opening script (follows the orientation)
  let opening = generateOpeningScript(plannedTour, modeConfig);

  // ── DATE MODE OPENING ──────────────────────────────────────────────────
  // Replace the standard opening with a warm couple-focused welcome.
  if (plannedTour.socialMode === "date") {
    const dateWelcome = buildDateWelcome(
      plannedTour.museum?.name || "the museum",
      modeConfig.targetStops,
      modeConfig.durationMinutes,
      language,
    );
    opening = {
      ssml: opening.ssml, // keep SSML wrapper structure
      plainText: dateWelcome.spokenText,
    };
    console.log(`[TourScriptwriter] Date mode: opening replaced with couple welcome`);
  }

  // ── GROUP MODE OPENING ─────────────────────────────────────────────────
  if (plannedTour.socialMode === "group") {
    const groupWelcome = buildGroupWelcome(
      plannedTour.museum?.name || "the museum",
      modeConfig.targetStops,
      modeConfig.durationMinutes,
      8, // default group size
      language,
    );
    opening = {
      ssml: opening.ssml,
      plainText: groupWelcome.spokenText,
    };
    console.log(`[TourScriptwriter] Group mode: opening replaced with group welcome`);
  }

  // ── FIELD TRIP MODE OPENING ──────────────────────────────────────────────
  if (plannedTour.socialMode === "field_trip") {
    const ftGrade = ((plannedTour as unknown as Record<string, unknown>).grade as GradeLevel) || "6-8";
    const ftStudentCount = ((plannedTour as unknown as Record<string, unknown>).studentCount as number) || 25;
    const ftWelcome = buildFieldTripWelcome(
      plannedTour.museum?.name || "the museum",
      modeConfig.targetStops,
      modeConfig.durationMinutes,
      ftStudentCount,
      ftGrade,
      language,
    );
    opening = {
      ssml: opening.ssml,
      plainText: ftWelcome.spokenText,
    };
    console.log(`[TourScriptwriter] Field trip mode: opening replaced with classroom welcome`);
  }

  console.log(`[TourScriptwriter] Opening: ${opening.plainText.split(/\s+/).length} words`);
  
  // ── Curatorial perspective — mark 1–2 stops for display rationale ────
  const curatorialStopIndices = selectCuratorialPerspectiveStops(plannedTour.stops);
  for (const idx of curatorialStopIndices) {
    (plannedTour.stops[idx] as PlannedStop & { _hasCuratorialPerspective?: boolean })._hasCuratorialPerspective = true;
  }
  console.log(
    `[TourScriptwriter] Curatorial perspective at stop(s): ${curatorialStopIndices.map(i => i + 1).join(", ")}`,
  );

  // Generate stop scripts
  const totalStops = plannedTour.stops.length;
  const scriptedStops: ScriptedStop[] = plannedTour.stops.map((stop, index) => {
    // Collect earlier stop titles for closing-stop back-reference detection
    const earlierTitles = plannedTour.stops
      .slice(0, index)
      .map(s => s.exhibit?.title || s.title || "")
      .filter(t => t.length > 0);

    const script = generateStopScript(
      stop, language, modeConfig, variationTracker, index, totalStops, earlierTitles,
    );
    
    const layerInfo = script.spokenLayers.deeper 
      ? "all-layers" 
      : script.spokenLayers.deeperOffered 
        ? "surface+human (deeper available)" 
        : "surface+human";
    console.log(`[TourScriptwriter] Stop ${index + 1} (${stop.exhibit.title}): ${script.durationSec}s [${layerInfo}]`);
    
    // Generate engagement prompt SSML if the planner assigned one
    let engagementPromptSSML: string | undefined;
    let engagementPromptPlainText: string | undefined;
    let relatedStorySSML: string | undefined;
    let relatedStoryPlainText: string | undefined;

    if (stop.engagementPrompt) {
      const ep = generateEngagementPromptSSML(stop.engagementPrompt);
      engagementPromptSSML = ep.ssml;
      engagementPromptPlainText = ep.plainText;

      // Pre-render the related-story content so the UI can play it on accept
      if (
        stop.engagementPrompt.acceptAction.type === "play-related-story" &&
        stop.engagementPrompt.acceptAction.content
      ) {
        const rs = generateRelatedStorySSML(stop.engagementPrompt.acceptAction.content);
        relatedStorySSML = rs.ssml;
        relatedStoryPlainText = rs.plainText;
      }

      console.log(`[TourScriptwriter] Engagement prompt at stop ${index + 1}: "${stop.engagementPrompt.type}"`);
    }

    // Generate walking commentary SSML (for stops after the first)
    let walkingCommentarySSML: string | undefined;
    let walkingCommentaryPlainText: string | undefined;

    if (stop.walkingCommentary) {
      const wc = generateWalkingCommentaryScript(
        stop.walkingCommentary,
        plannedTour.tourMode === "quick",
      );
      walkingCommentarySSML = wc.ssml;
      walkingCommentaryPlainText = wc.plainText;
      console.log(`[TourScriptwriter] Walking commentary → stop ${index + 1}: ${wc.plainText.split(/\s+/).length} words`);
    }

    // Generate reflective check-in SSML (every 2-3 stops)
    // Speed mode: skip check-ins entirely — visitor is moving too fast
    let checkInScriptSSML: string | undefined;
    let checkInPlainText: string | undefined;

    if (stop.reflectiveCheckIn && plannedTour.socialMode !== "speed") {
      const ci = generateCheckInScript(
        stop.reflectiveCheckIn,
        plannedTour.tourMode === "quick",
      );
      checkInScriptSSML = ci.ssml;
      checkInPlainText = ci.plainText;

      // BILINGUAL PARITY: If the check-in is in English but the tour is in
      // Spanish, replace it with a language-appropriate equivalent.
      // The planner generates English-only check-ins; this ensures parity.
      if (language === "es" && /\b(how are you|are you comfortable|everything making sense|want me to repeat|take a breath|doing okay)\b/i.test(checkInPlainText)) {
        const esCheckIns = [
          "¿Cómo estás? ¿Quieres que repita algo?",
          "¿Estás cómodo? Podemos descansar cuando quieras.",
          "¿El ritmo está bien? Puedo ir más despacio.",
          "¿Todo claro? Solo dime y lo explico de nuevo.",
          "¿Quieres escuchar eso otra vez? No hay problema.",
          "Respira tranquilo. No hay prisa. Vamos a tu ritmo.",
          "¿Quieres que repita lo más importante? Con gusto.",
        ];
        const esFollowUps = [
          "Bien. Sigamos a este paso.",
          "No hay problema. Déjame saber si quieres que vaya más despacio.",
          "Tómate tu tiempo. Estoy aquí.",
          "Claro. Lo digo otra vez, un poco diferente.",
          "Me alegra que me digas. Voy a mantenerlo simple y claro.",
        ];
        const q = esCheckIns[index % esCheckIns.length];
        const f = esFollowUps[index % esFollowUps.length];
        checkInPlainText = `${q} ${f}`;
        checkInScriptSSML = wrapSSML([
          breathPause(),
          soft(enrichSSML(q)),
          pause(plannedTour.tourMode === "quick" ? 800 : 1200),
          `<prosody rate="98%">${enrichSSML(f)}</prosody>`,
          pause(plannedTour.tourMode === "quick" ? 1500 : 2500),
        ].join(" "));
      }

      console.log(`[TourScriptwriter] Check-in at stop ${index + 1}: "${checkInPlainText.slice(0, 60)}…"`);
    }

    // Generate imagination prompt SSML (2–3 per tour)
    // Speed mode: skip — no time for imagination exercises
    let imaginationPromptSSML: string | undefined;
    let imaginationPromptPlainText: string | undefined;

    if (stop.imaginationPrompt && plannedTour.socialMode !== "speed") {
      const ip = stop.imaginationPrompt;
      imaginationPromptPlainText = ip.spokenPrompt;
      imaginationPromptSSML = wrapSSML([
        pause(600),
        soft(enrichSSML(ip.spokenPrompt)),
        pause(1200),
      ].join(" "));
      console.log(`[TourScriptwriter] Imagination prompt at stop ${index + 1}: "${ip.kind}" — "${ip.spokenPrompt.slice(0, 50)}…"`);
    }

    // Log pacing score if computed
    if (script.pacingScore) {
      const ps = script.pacingScore;
      const flags = [
        ps.shortEnough ? "✓short" : "✗short",
        ps.deepEnough ? "✓deep" : "✗deep",
        ps.reflectiveEnough ? "✓refl" : "✗refl",
      ].join(" ");
      console.log(
        `[TourScriptwriter] Pacing stop ${index + 1} (${ps.phase}): ${ps.wordCount}w, FK${ps.readingGradeLevel}, ${flags}` +
        (ps.backReferences.length > 0 ? `, refs: [${ps.backReferences.join(", ")}]` : ""),
      );
    }

    return {
      ...stop,
      guideScriptSSML: script.ssml,
      guideScriptPlainText: script.plainText,
      guideScriptDurationSec: script.durationSec,
      spokenLayers: script.spokenLayers,
      deeperLayerScriptSSML: script.deeperLayerSSML,
      deeperLayerPlainText: script.deeperLayerPlainText,
      engagementPromptSSML,
      engagementPromptPlainText,
      relatedStorySSML,
      relatedStoryPlainText,
      walkingCommentarySSML,
      walkingCommentaryPlainText,
      checkInScriptSSML,
      checkInPlainText,
      imaginationPromptSSML,
      imaginationPromptPlainText,
      pacingScore: script.pacingScore,
      // Full silence metadata for the visit page UI
      hasFullSilence: stop.hasFullSilence || undefined,
      fullSilenceDurationSec: stop.hasFullSilence ? FULL_SILENCE_DURATION_SEC : undefined,
      fullSilencePrompt: stop.hasFullSilence
        ? pickSilencePrompt(language, index)
        : undefined,
    };
  });

  // ══════════════════════════════════════════════════════════════════════════
  // FIRST-TIMER PROGRESS SIGNPOSTING
  // Inject "Stop 3 of 8" at the beginning of each stop's narration so the
  // visitor always knows where they are in the tour.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.visitorProfile?.includeProgressSignposting) {
    for (let i = 0; i < scriptedStops.length; i++) {
      const stopNum = i + 1;
      const total = scriptedStops.length;
      let progressText: string;

      if (stopNum === 1) {
        progressText = `This is our first stop — ${total} in total. No rush.`;
      } else if (stopNum === total) {
        progressText = `This is our last stop.`;
      } else if (stopNum >= Math.floor(total / 2) && stopNum <= Math.ceil(total / 2) + 1) {
        progressText = `Stop ${stopNum} of ${total} — about halfway through.`;
      } else if (total - stopNum <= 1) {
        progressText = `Stop ${stopNum} of ${total} — almost done.`;
      } else {
        progressText = `Stop ${stopNum} of ${total}.`;
      }

      scriptedStops[i].guideScriptPlainText =
        `${progressText} ${scriptedStops[i].guideScriptPlainText}`;
    }
    console.log(`[TourScriptwriter] First-timer: progress signposting added`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // FIRST-TIMER SPATIAL TRANSITIONS
  // For each non-final stop, prepend a spatial direction to the walking
  // commentary so the visitor knows WHERE to go, not just what to think about.
  // Uses the next stop's walkingCommentary.passingBy when available.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.visitorProfile?.isFirstTimer) {
    for (let i = 0; i < scriptedStops.length - 1; i++) {
      const nextStop = plannedTour.stops[i + 1];
      const passingBy = nextStop?.walkingCommentary?.passingBy;
      const spatialText = passingBy
        ? `Follow me — we're going ${passingBy.replace(/\.$/, "").trim()}. I'll tell you when we've arrived.`
        : "Follow me — I'll let you know when we get there.";

      // Prepend spatial direction to the walking commentary of the NEXT stop
      if (scriptedStops[i + 1].walkingCommentaryPlainText) {
        scriptedStops[i + 1].walkingCommentaryPlainText =
          `${spatialText} ${scriptedStops[i + 1].walkingCommentaryPlainText}`;
      } else {
        scriptedStops[i + 1].walkingCommentaryPlainText = spatialText;
      }
    }
    console.log(`[TourScriptwriter] First-timer: spatial transitions injected for ${scriptedStops.length - 1} stops`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DATE MODE ENHANCEMENTS
  // For couples: lighter facts, shared prompts, whispered asides, couple
  // transitions, and progressive intimacy escalation.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "date") {
    resetDateTourState(); // Reset per-tour state (ambient markers, etc.)
    const lang = language;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];

      // 1. Trim fact density and soften authoritative tone
      stop.guideScriptPlainText = trimFactsForDateMode(stop.guideScriptPlainText, lang);
      stop.guideScriptPlainText = softenAuthoritativeTone(stop.guideScriptPlainText, lang);
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerPlainText = trimFactsForDateMode(stop.deeperLayerPlainText, lang);
      }

      // 2. Progressive date prompt — escalates light → medium → deep
      const datePrompt = selectDatePrompt(i, scriptedStops.length, lang);
      if (datePrompt) {
        stop.guideScriptPlainText = `${stop.guideScriptPlainText} ${datePrompt}`;
      }

      // 2b. Date comfort check — offer to skip awkward stops
      const exhibit = plannedTour.stops[i]?.exhibit;
      if (exhibit) {
        const comfortScore = getDateComfortScore(
          exhibit.description || exhibit.shortDescription || "",
          exhibit.title || "",
        );
        if (comfortScore < 0.5) {
          const skipOffer = generateSkipSuggestion(lang);
          stop.guideScriptPlainText = `${skipOffer} ${stop.guideScriptPlainText}`;
        }
      }

      // 3. Whispered aside on ~25% of non-first stops
      if (i > 0 && Math.random() < 0.25) {
        const aside = selectWhisperedAside(lang);
        stop.guideScriptPlainText = `${aside} ${stop.guideScriptPlainText}`;
      }

      // 4. Prepend date-friendly transition to walking commentary
      // Keep existing wayfinding but add breathing room for conversation.
      if (i < scriptedStops.length - 1) {
        const dateTransition = selectDateTransition(lang);
        if (stop.walkingCommentaryPlainText) {
          stop.walkingCommentaryPlainText = `${dateTransition} ${stop.walkingCommentaryPlainText}`;
        } else {
          stop.walkingCommentaryPlainText = dateTransition;
        }
      }

      // 5. Override deeper-layer label for couples
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerLabel = lang === "es"
          ? "¿Quieren saber más sobre esta? Solo si les interesa."
          : lang === "he"
            ? "רוצים לשמוע עוד על זו? רק אם מתחשק."
            : "Want to hear more about this one? Only if you're curious.";
      }

      // 6. Replace solo silence prompts with couple-framed ones
      if (stop.hasFullSilence && stop.fullSilencePrompt) {
        stop.fullSilencePrompt = selectDateSilence(lang);
      }

      // 7. Rewrite engagement prompt text for couple address
      if (stop.engagementPromptPlainText && lang === "en") {
        stop.engagementPromptPlainText = stop.engagementPromptPlainText
          .replace(/\bWould you like\b/gi, "Would you two like")
          .replace(/\bDo you want\b/gi, "Do you two want")
          .replace(/\bTap if you\b/gi, "Tap if either of you")
          .replace(/\bWhat do you think\b/gi, "What do you two think");
      }
    }

    console.log(`[TourScriptwriter] Date mode: enhanced ${scriptedStops.length} stops with couple prompts, transitions, and fact trimming`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // GROUP MODE ENHANCEMENTS
  // For groups of 4-12: plural POV, group polls, photo stops, expertise
  // bridges, boredom acknowledgments, regrouping cues, and transitions
  // designed for moving multiple people.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "group") {
    const lang = language;
    let pollsInjected = 0;
    let photosInjected = 0;
    let expertiseBridgesInjected = 0;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];

      // 1. POV: singular → natural group plural
      stop.guideScriptPlainText = adjustPOVForGroup(stop.guideScriptPlainText, lang);
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerPlainText = adjustPOVForGroup(stop.deeperLayerPlainText, lang);
      }

      // 2. Soften academic register for mixed expertise
      stop.guideScriptPlainText = softenForGroup(stop.guideScriptPlainText, lang);

      // 3. Group poll every 2-3 stops (~50% of eligible stops)
      if (i > 0 && i % 2 === 0 && Math.random() < 0.5 && pollsInjected < 3) {
        const poll = selectGroupPoll(lang);
        stop.guideScriptPlainText = `${stop.guideScriptPlainText} ${poll}`;
        pollsInjected++;
      }

      // 4. Photo stop acknowledgment — weighted toward visually striking stops
      // Check if this stop has visual details or is a "famous" piece
      const stopExhibit = plannedTour.stops[i]?.exhibit;
      const hasVisualDetails = stopExhibit?.visualDetails && stopExhibit.visualDetails.length > 20;
      const isVisuallyStriking = hasVisualDetails || (stopExhibit?.title && /painting|portrait|sculpture|mural|fresco/i.test(stopExhibit.title + " " + (stopExhibit.description || "")));
      const photoChance = isVisuallyStriking ? 0.4 : 0.15;
      if (i > 0 && Math.random() < photoChance && photosInjected < 2) {
        const photoPrompt = selectPhotoStop(lang);
        stop.guideScriptPlainText = `${stop.guideScriptPlainText} ${photoPrompt}`;
        photosInjected++;
      }

      // 5. Expertise bridge on early-middle stops (~30% chance, max 2)
      if (i > 0 && i < scriptedStops.length - 1 && Math.random() < 0.3 && expertiseBridgesInjected < 2) {
        const bridge = selectExpertiseBridge(lang);
        stop.guideScriptPlainText = `${bridge} ${stop.guideScriptPlainText}`;
        expertiseBridgesInjected++;
      }

      // 6. Boredom acknowledgment on one mid-tour stop
      if (i === Math.floor(scriptedStops.length / 2)) {
        const ack = selectBoredomAcknowledgment(lang);
        stop.guideScriptPlainText = `${ack} ${stop.guideScriptPlainText}`;
      }

      // 6b. Energy reset at 60-70% of tour (natural fatigue point)
      const progress = i / Math.max(scriptedStops.length - 1, 1);
      if (progress >= 0.6 && progress <= 0.75 && i > 0) {
        const reset = selectEnergyReset(lang);
        stop.guideScriptPlainText = `${reset} ${stop.guideScriptPlainText}`;
      }

      // 6c. Optional depth offer when deeper layer exists
      if (stop.deeperLayerPlainText) {
        const offer = selectOptionalDepth(lang);
        stop.deeperLayerLabel = offer;
      }

      // 6d. Split-opinion framing for stops with conflict
      const stopData = plannedTour.stops[i];
      if (stopData?.conflict) {
        const splitFrame = selectSplitOpinion(lang);
        stop.guideScriptPlainText = `${splitFrame} ${stop.guideScriptPlainText}`;
      }

      // 7. Prepend group transition (with regroup cue on ~30% of stops, always on first)
      if (i < scriptedStops.length - 1) {
        const transition = selectGroupTransition(lang);
        const needsRegroup = i === 0 || Math.random() < 0.3;
        const withRegroup = needsRegroup
          ? `${selectRegroupCue(lang)} ${transition}`
          : transition;
        if (stop.walkingCommentaryPlainText) {
          stop.walkingCommentaryPlainText = `${withRegroup} ${stop.walkingCommentaryPlainText}`;
        } else {
          stop.walkingCommentaryPlainText = withRegroup;
        }
      }

      // 8. Replace solo silence prompts with group-framed ones
      if (stop.hasFullSilence && stop.fullSilencePrompt) {
        stop.fullSilencePrompt = selectGroupSilence(lang);
      }

      // 9. Override deeper-layer label for groups — invite subgroup opt-in
      // This gets overridden again by 6c (selectOptionalDepth) which is
      // the richer version. Keep this as fallback for stops without deeper content.
      if (stop.deeperLayerPlainText && !stop.deeperLayerLabel) {
        stop.deeperLayerLabel = lang === "es"
          ? "Esto es para los curiosos del grupo — toquen si quieren más."
          : lang === "he"
            ? "זה לסקרנים בקבוצה — לחצו אם רוצים עוד."
            : "This one's for the curious ones in the group — tap if you want more.";
      }

      // 10. Rewrite engagement prompts for group address
      if (stop.engagementPromptPlainText && lang === "en") {
        stop.engagementPromptPlainText = stop.engagementPromptPlainText
          .replace(/\bWould you like\b/gi, "Would anyone like")
          .replace(/\bDo you want\b/gi, "Does anyone want")
          .replace(/\bTap if you\b/gi, "Tap if any of you")
          .replace(/\bWhat do you think\b/gi, "What do you all think");
      }
    }

    console.log(`[TourScriptwriter] Group mode: enhanced ${scriptedStops.length} stops (polls=${pollsInjected}, photos=${photosInjected}, bridges=${expertiseBridgesInjected})`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // FIELD TRIP MODE ENHANCEMENTS
  // For school groups (20-30 students + teachers):
  //   1. ATTENTION SIGNALS — "Eyes up" before each stop
  //   2. LEARNING OBJECTIVES — One clear takeaway per stop
  //   3. STOP RECAPS — "The one thing to remember" after narration
  //   4. RUNNING LEARNING SUMMARIES — Every 3 stops, cumulative recap
  //   5. STUDENT ENGAGEMENT HOOKS — Interactive, competitive, age-appropriate
  //   6. WANDERER RECOVERY — Firmer regroup cues than adult group mode
  //   7. FIELD-TRIP TRANSITIONS — Classroom-management walking cues
  //   8. POV ADJUSTMENT — Plural address (reuse group mode's adjustPOVForGroup)
  //   9. VOCABULARY SOFTENING — Reuse softenForGroup + simplifyVocabulary
  //  10. SSML — Slightly louder and clearer for noisy environments
  //
  // B1-B20 FIXES: Every breakdown identified in chaos simulation is addressed.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "field_trip") {
    const lang = language;
    const ftGrade = ((plannedTour as unknown as Record<string, unknown>).grade as GradeLevel) || "6-8";
    const ftSubject = ((plannedTour as unknown as Record<string, unknown>).subject as SubjectArea) || "history";
    const isYoung = ftGrade === "K-2" || ftGrade === "3-5";

    // Accumulate takeaways for running summaries and closing
    const tourTakeaways: string[] = [];
    let engagementHooksInjected = 0;
    let recapsInjected = 0;
    let attentionSignalsInjected = 0;
    let learningSummariesInjected = 0;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];
      const plannedStop = plannedTour.stops[i];

      // ── FIX B8: POV adjustment — singular → plural (reuse group infra) ──
      stop.guideScriptPlainText = adjustPOVForGroup(stop.guideScriptPlainText, lang);
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerPlainText = adjustPOVForGroup(stop.deeperLayerPlainText, lang);
      }

      // ── Vocabulary softening (reuse group + relaxed infrastructure) ──
      stop.guideScriptPlainText = softenForGroup(stop.guideScriptPlainText, lang);
      if (isYoung) {
        stop.guideScriptPlainText = simplifyVocabulary(stop.guideScriptPlainText, lang).text;
      }

      // ── FIX B1/B4/B20: ATTENTION SIGNAL before each stop's narration ──
      // Cuts through classroom chaos. The "3-2-1 eyes on me" moment.
      const attentionSignal = selectAttentionSignal(lang, i);
      stop.guideScriptPlainText = `${attentionSignal} ${stop.guideScriptPlainText}`;
      attentionSignalsInjected++;

      // ── FIX B2/B15: LEARNING OBJECTIVE per stop ──────────────────────
      // Generate from planned stop narrative data (may be nested or flat)
      const stopAny = plannedStop as unknown as Record<string, unknown>;
      const narrativeObj = (stopAny?.narrative ?? stopAny) as { whyThisStopMatters?: string; humanStory?: string } | undefined;
      const learningObj = generateLearningObjective(
        plannedStop?.exhibit?.title || (stopAny?.title as string) || `Stop ${i + 1}`,
        narrativeObj?.whyThisStopMatters,
        narrativeObj?.humanStory,
        ftGrade,
        ftSubject,
        lang,
      );

      // Store the takeaway for running summaries
      tourTakeaways.push(learningObj.oneThingToRemember);

      // ── FIX B3/B7/B16: STOP RECAP — "The one thing to remember" ──────
      // Injected at the END of each stop's narration
      const recap = generateStudentRecap(learningObj.oneThingToRemember, lang, i);
      stop.guideScriptPlainText = `${stop.guideScriptPlainText} ${recap}`;
      recapsInjected++;

      // ── FIX B13: RUNNING LEARNING SUMMARY every 3 stops ──────────────
      // Cumulative: "So far we've learned: 1. ..., 2. ..., 3. ..."
      if (i > 0 && i % 3 === 0 && tourTakeaways.length > 1) {
        const summary = generateLearningSummary(tourTakeaways.slice(0, -1), lang);
        if (summary) {
          stop.guideScriptPlainText = `${summary} ${stop.guideScriptPlainText}`;
          learningSummariesInjected++;
        }
      }

      // ── FIX B18: STUDENT ENGAGEMENT HOOKS — every 2 stops ────────────
      // Interactive, competitive, age-appropriate prompts
      if (i > 0 && i % 2 === 0 && engagementHooksInjected < 4) {
        const hook = selectStudentEngagementHook(lang, i);
        stop.guideScriptPlainText = `${stop.guideScriptPlainText} ${hook}`;
        engagementHooksInjected++;
      }

      // ── FIX B9: WANDERER RECOVERY on ~30% of stops after stop 2 ──────
      if (i > 1 && Math.random() < 0.3) {
        const recovery = selectWandererRecovery(lang, i);
        stop.guideScriptPlainText = `${recovery} ${stop.guideScriptPlainText}`;
      }

      // ── FIX B8: FIELD-TRIP TRANSITIONS ────────────────────────────────
      if (i < scriptedStops.length - 1) {
        const transition = selectFieldTripTransition(lang, i);
        if (stop.walkingCommentaryPlainText) {
          stop.walkingCommentaryPlainText = `${transition} ${stop.walkingCommentaryPlainText}`;
        } else {
          stop.walkingCommentaryPlainText = transition;
        }
      }

      // ── FIX B10: Replace adult boredom acknowledgments with student-tuned ones
      // Already handled via engagement hooks — student hooks are inherently
      // boredom-aware ("This one's divisive", "half of you will think it's weird")

      // ── FIX B19: SSML — louder, clearer prosody for noisy environments ──
      if (stop.guideScriptSSML) {
        stop.guideScriptSSML = stop.guideScriptSSML
          .replace(/<prosody rate="98%"/g, `<prosody rate="${FIELD_TRIP_SSML_RATE}"`)
          .replace(/<prosody rate="medium"/g, `<prosody rate="${FIELD_TRIP_SSML_RATE}"`);
      }

      // ── Deeper layer label for students ────────────────────────────────
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerLabel = lang === "es"
          ? "¿Quieren saber más? Esto es para los curiosos."
          : lang === "he"
            ? "רוצים לדעת עוד? זה לסקרנים."
            : "Want to know more? This is the extra-credit version.";
      }

      // ── Engagement prompt rewrite for classroom ────────────────────────
      if (stop.engagementPromptPlainText && lang === "en") {
        stop.engagementPromptPlainText = stop.engagementPromptPlainText
          .replace(/\bWould you like\b/gi, "Who wants")
          .replace(/\bDo you want\b/gi, "Who wants")
          .replace(/\bTap if you\b/gi, "Raise your hand if you")
          .replace(/\bWhat do you think\b/gi, "Quick — what do you all think");
      }

      // ── FIX B5: Replace solo silence prompts with classroom-appropriate ones
      if (stop.hasFullSilence && stop.fullSilencePrompt) {
        const studentSilencePrompts: Record<string, string[]> = {
          en: [
            "Here's a challenge: twenty seconds of silence. No talking, no phones. Just look at it. I'll time you. Go.",
            "Okay — silence experiment. I want you to stare at this for fifteen seconds without saying a word. Ready? Starting now.",
            "Everyone shut up for a second. I mean that in the nicest way. Just look. I'll tell you when time's up.",
          ],
          es: [
            "Desafío: veinte segundos de silencio. Sin hablar, sin celulares. Solo miren. Los cronometro. Ya.",
            "Experimento de silencio. Quiero que miren esto por quince segundos sin decir una palabra. ¿Listos? Ahora.",
          ],
          he: [
            "אתגר: עשרים שניות של שקט. בלי דיבורים, בלי טלפונים. פשוט תסתכלו. אני עוצר זמן. יאללה.",
            "ניסוי שקט. אני רוצה שתבהו בזה חמש עשרה שניות בלי להגיד מילה. מוכנים? עכשיו.",
          ],
        };
        const silencePool = studentSilencePrompts[lang] || studentSilencePrompts.en;
        stop.fullSilencePrompt = silencePool[i % silencePool.length];
      }
    }

    // ── Store takeaways on the tour object for the closing ────────────────
    (plannedTour as unknown as Record<string, unknown>)._fieldTripTakeaways = tourTakeaways;

    console.log(
      `[TourScriptwriter] Field trip mode: enhanced ${scriptedStops.length} stops ` +
      `(attention=${attentionSignalsInjected}, recaps=${recapsInjected}, ` +
      `summaries=${learningSummariesInjected}, hooks=${engagementHooksInjected})`,
    );
  }

  // ── Variation audit — log diversity metrics ─────────────────────────
  const variationAudit = variationTracker.audit();
  console.log(`[TourScriptwriter] Variation: score=${variationAudit.score}/100 (${variationAudit.passes ? "PASS" : "REVIEW"}) | ${variationTracker.summary()}`);
  if (variationAudit.violations.length > 0) {
    for (const v of variationAudit.violations.slice(0, 5)) {
      console.warn(`[TourScriptwriter] Variation violation: ${v.category} "${v.value}" — ${v.reason}`);
    }
  }

  // Generate closing script
  let closing = generateClosingScript(plannedTour, modeConfig);

  // ── FIRST-TIMER CLOSING RECAP ────────────────────────────────────────
  // Before the abstract closing, give first-timers a concrete "what we saw"
  // recap that names the actual stops. This grounds the closing in their
  // real experience rather than abstract themes.
  if (plannedTour.visitorProfile?.isFirstTimer) {
    const stopNames = scriptedStops
      .slice(0, 5) // Don't list all if > 5
      .map(s => s.exhibit?.title || (s as PlannedStop).title || "")
      .filter(Boolean);
    const lastStop = scriptedStops[scriptedStops.length - 1];
    const lastTitle = lastStop?.exhibit?.title || (lastStop as unknown as PlannedStop)?.title || "that last piece";

    let recap: string;
    if (stopNames.length >= 3) {
      recap = `So — we started with ${stopNames[0]}, moved through ${stopNames.slice(1, -1).join(", ")}, and ended here with ${lastTitle}. That's ${scriptedStops.length} stops. You just did a museum tour.`;
    } else {
      recap = `That was ${scriptedStops.length} stops. You just walked through a museum tour. Well done.`;
    }

    closing = {
      ssml: closing.ssml,
      plainText: `${recap} ${closing.plainText}`,
    };
  }

  // ── DATE MODE CLOSING ─────────────────────────────────────────────────
  // Replace the standard closing with one designed for shared memory.
  if (plannedTour.socialMode === "date") {
    const stopTitles = scriptedStops
      .map(s => s.exhibit?.title || (s as PlannedStop).title || "")
      .filter(Boolean);
    const dateClose = buildDateClosing(
      stopTitles,
      plannedTour.museum?.name || "this museum",
      language,
    );
    closing = {
      ssml: closing.ssml, // keep SSML wrapper
      plainText: dateClose.spokenText,
    };
    console.log(`[TourScriptwriter] Date mode: closing replaced with shared-memory version`);
  }

  // ── GROUP MODE CLOSING ─────────────────────────────────────────────────
  if (plannedTour.socialMode === "group") {
    const stopTitles = scriptedStops
      .map(s => s.exhibit?.title || (s as PlannedStop).title || "")
      .filter(Boolean);
    const groupClose = buildGroupClosing(
      stopTitles,
      plannedTour.museum?.name || "this museum",
      8,
      language,
    );
    closing = {
      ssml: closing.ssml,
      plainText: groupClose.spokenText,
    };
    console.log(`[TourScriptwriter] Group mode: closing replaced with group version`);
  }

  // ── FIELD TRIP MODE CLOSING ──────────────────────────────────────────────
  // FIX B17: Replace generic closing with structured learning recap.
  if (plannedTour.socialMode === "field_trip") {
    const stopTitles = scriptedStops
      .map(s => s.exhibit?.title || (s as PlannedStop).title || "")
      .filter(Boolean);
    const ftTakeaways = ((plannedTour as unknown as Record<string, unknown>)._fieldTripTakeaways as string[]) || [];
    const ftGrade = ((plannedTour as unknown as Record<string, unknown>).grade as GradeLevel) || "6-8";
    const ftClose = buildFieldTripClosing(
      stopTitles,
      ftTakeaways,
      plannedTour.museum?.name || "this museum",
      ftGrade,
      language,
    );
    closing = {
      ssml: closing.ssml,
      plainText: ftClose.spokenText,
    };
    console.log(`[TourScriptwriter] Field trip mode: closing replaced with learning-recap version`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VISUALLY IMPAIRED MODE ENHANCEMENTS
  // For blind/low-vision visitors: sensory translation, tactile descriptions,
  // body-relative scale, spatial orientation, pacing pauses, color associations,
  // environment descriptions, and walking cues that don't require sight.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "visually_impaired") {
    const lang = language;
    let tactileInjected = 0;
    let scaleInjected = 0;
    let environmentInjected = 0;
    let colorEnriched = 0;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];
      const exhibit = stop.exhibit || (stop as PlannedStop);
      const progress = i / scriptedStops.length;

      // 1) VISUAL → SENSORY TRANSLATION — The most critical pass
      //    Replace ALL sight-dependent language with sensory-inclusive alternatives
      if (stop.guideScriptPlainText) {
        stop.guideScriptPlainText = translateVisualToSensory(stop.guideScriptPlainText, lang);
      }
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerPlainText = translateVisualToSensory(stop.deeperLayerPlainText, lang);
      }

      // 2) COLOR ENRICHMENT — Don't just say "blue"; say "blue — a cool, deep color like water"
      if (stop.guideScriptPlainText && lang === "en") {
        const before = stop.guideScriptPlainText;
        stop.guideScriptPlainText = enrichColorsWithAssociations(stop.guideScriptPlainText, lang);
        if (stop.guideScriptPlainText !== before) colorEnriched++;
      }

      // 3) TACTILE MATERIAL DESCRIPTIONS — How would this feel to touch?
      const medium = (exhibit as { medium?: string }).medium;
      if (medium && tactileInjected < 4) {
        const tactileDesc = getTactileDescription(medium);
        if (tactileDesc && stop.guideScriptPlainText) {
          stop.guideScriptPlainText += ` ${tactileDesc}`;
          tactileInjected++;
        }
      }

      // 4) BODY-RELATIVE SCALE — "About as tall as you" not "182 cm"
      const dimensions = (exhibit as { dimensions?: string }).dimensions;
      if (dimensions && scaleInjected < 3) {
        const dimMatch = dimensions.match(
          /(\d+(?:\.\d+)?)\s*[×x]\s*(\d+(?:\.\d+)?)\s*(cm|in|mm|m|ft)/i
        );
        if (dimMatch) {
          let w = parseFloat(dimMatch[1]);
          let h = parseFloat(dimMatch[2]);
          const unit = dimMatch[3].toLowerCase();
          if (unit === "in") { w *= 2.54; h *= 2.54; }
          if (unit === "mm") { w /= 10; h /= 10; }
          if (unit === "m") { w *= 100; h *= 100; }
          if (unit === "ft") { w *= 30.48; h *= 30.48; }
          const scaleDesc = describeScaleForBlindVisitor(w, h, lang);
          if (scaleDesc && stop.guideScriptPlainText) {
            stop.guideScriptPlainText += ` ${scaleDesc}`;
            scaleInjected++;
          }
        }
      }

      // 5) ENVIRONMENT DESCRIPTION — What does the room feel like?
      //    Add at the first stop and every 3rd stop
      if (environmentInjected < 3 && (i === 0 || i % 3 === 0)) {
        const envCue = selectEnvironmentCue(lang);
        if (stop.arrivalSpoken) {
          stop.arrivalSpoken = `${envCue} ${stop.arrivalSpoken}`;
        } else if (stop.guideScriptPlainText) {
          stop.guideScriptPlainText = `${envCue} ${stop.guideScriptPlainText}`;
        }
        environmentInjected++;
      }

      // 6) SPATIAL WALKING CUES — Replace visual-landmark transitions
      if (stop.transitionSpoken) {
        stop.transitionSpoken = translateVisualToSensory(stop.transitionSpoken, lang);
        // Add a body-relative walking cue
        if (i < scriptedStops.length - 1 && i % 2 === 0) {
          const walkCue = selectSpatialWalkingCue(lang);
          stop.transitionSpoken = `${walkCue} ${stop.transitionSpoken}`;
        }
      }

      // 7) PACING PAUSES — After rich descriptions, give time to build mental image
      if (stop.guideScriptPlainText && stop.guideScriptPlainText.length > 300) {
        const pause = selectPacingPause(lang);
        // Insert after the first major descriptive passage
        const midpoint = Math.floor(stop.guideScriptPlainText.length / 2);
        const sentenceEnd = stop.guideScriptPlainText.indexOf(". ", midpoint);
        if (sentenceEnd > 0 && sentenceEnd < stop.guideScriptPlainText.length - 50) {
          stop.guideScriptPlainText =
            stop.guideScriptPlainText.slice(0, sentenceEnd + 1) +
            ` ${pause} ` +
            stop.guideScriptPlainText.slice(sentenceEnd + 1);
        }
      }

      // 8) DEEPER LAYER LABEL — Make clear it's optional, no visual cue
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerLabel = lang === "en"
          ? "I can tell you more about this if you'd like. Just say 'tell me more.'"
          : lang === "es"
            ? "Puedo contarte más si quieres. Solo di 'cuéntame más.'"
            : "אני יכול לספר עוד אם תרצה. פשוט אמור 'ספר לי עוד.'";
      }

      // 9) ENGAGEMENT PROMPT — No visual instructions
      if (stop.engagementPromptPlainText) {
        stop.engagementPromptPlainText = translateVisualToSensory(
          stop.engagementPromptPlainText, lang
        );
      }

      // 10) SILENCE PROMPTS — Override with non-visual silence moments
      if ((stop as { fullSilencePrompt?: string }).fullSilencePrompt) {
        (stop as { fullSilencePrompt?: string }).fullSilencePrompt = selectVISilence(lang);
      }

      // 11) ARRIVAL — Override with VI-specific arrival announcement
      if (stop.arrivalSpoken && i > 0) {
        // Keep environment cue (injected in step 5) + add VI arrival
        const viArrival = selectVIArrival(lang);
        if (!stop.arrivalSpoken.includes("echo") && !stop.arrivalSpoken.includes("ceiling")) {
          stop.arrivalSpoken = viArrival;
        }
      }
    }

    console.log(`[TourScriptwriter] VI mode: sensory=${scriptedStops.length} stops translated, tactile=${tactileInjected}, scale=${scaleInjected}, env=${environmentInjected}, color=${colorEnriched}`);
  }

  // ── VISUALLY IMPAIRED MODE OPENING ──────────────────────────────────────
  if (plannedTour.socialMode === "visually_impaired") {
    const viWelcome = buildVisuallyImpairedWelcome(
      plannedTour.museum?.name || "the museum",
      modeConfig.targetStops,
      modeConfig.durationMinutes,
      language,
    );
    opening = {
      ssml: opening.ssml,
      plainText: viWelcome.spokenText,
    };
    console.log(`[TourScriptwriter] VI mode: opening replaced with sensory-first welcome`);
  }

  // ── VISUALLY IMPAIRED MODE CLOSING ──────────────────────────────────────
  if (plannedTour.socialMode === "visually_impaired") {
    const stopTitles = scriptedStops
      .map(s => s.exhibit?.title || (s as PlannedStop).title || "")
      .filter(Boolean);
    const viClose = buildVisuallyImpairedClosing(
      stopTitles,
      plannedTour.museum?.name || "this museum",
      language,
    );
    closing = {
      ssml: closing.ssml,
      plainText: viClose.spokenText,
    };
    console.log(`[TourScriptwriter] VI mode: closing replaced with sensory-first version`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ANALYTICAL MODE ENHANCEMENTS
  // For engineers/analysts: strip emotional fluff, add epistemic markers,
  // enforce evidence-linked claims, logical connectors, structured hooks.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "analytical") {
    const lang = language;
    let totalFluffStripped = 0;
    let epistemicMarkersAdded = 0;
    let logicalConnectorsAdded = 0;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];
      const progress = i / scriptedStops.length;

      // 1) FLUFF STRIPPING — Remove emotional filler, vague metaphors, unfounded claims
      if (stop.guideScriptPlainText) {
        const { text: cleaned, modifications } = stripFluff(stop.guideScriptPlainText, lang);
        stop.guideScriptPlainText = cleaned;
        totalFluffStripped += modifications;
      }
      if (stop.deeperLayerPlainText) {
        const { text: cleaned } = stripFluff(stop.deeperLayerPlainText, lang);
        stop.deeperLayerPlainText = cleaned;
      }

      // 2) EPISTEMIC MARKERS — Add confidence level to key claims
      //    On ~40% of stops, prefix a major claim with an epistemic marker
      if (stop.guideScriptPlainText && Math.random() < 0.4) {
        const exhibit = stop.exhibit || (stop as PlannedStop);
        const provenance = (exhibit as { provenance?: string }).provenance;
        const level = provenance === "museum-verified"
          ? "confirmed"
          : provenance === "web-sourced"
            ? "probable"
            : "uncertain";
        const marker = selectEpistemicMarker(level as "confirmed" | "probable" | "uncertain", lang);
        // Insert after first sentence
        const firstPeriod = stop.guideScriptPlainText.indexOf(". ");
        if (firstPeriod > 0 && firstPeriod < 200) {
          stop.guideScriptPlainText =
            stop.guideScriptPlainText.slice(0, firstPeriod + 2) +
            `${marker} ` +
            stop.guideScriptPlainText.slice(firstPeriod + 2);
          epistemicMarkersAdded++;
        }
      }

      // 3) LOGICAL CONNECTORS — Add structural markers at transitions
      if (stop.transitionSpoken && i < scriptedStops.length - 1) {
        const connectorType = i < scriptedStops.length * 0.3
          ? "sequential"
          : i < scriptedStops.length * 0.7
            ? "evidential"
            : "conclusive";
        const connector = selectLogicalConnector(connectorType, lang);
        if (Math.random() < 0.35) {
          stop.transitionSpoken = `${stop.transitionSpoken} ${connector}`;
          logicalConnectorsAdded++;
        }
      }

      // 4) DEEPER LAYER LABEL — Analytical framing, not emotional
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerLabel = lang === "en"
          ? "There's more technical detail on this piece. Want the full analysis?"
          : lang === "es"
            ? "Hay más detalle técnico sobre esta pieza. ¿Quieres el análisis completo?"
            : "יש עוד פרט טכני על היצירה. רוצה את הניתוח המלא?";
      }

      // 5) ENGAGEMENT PROMPT — No "feel" questions; structural questions only
      if (stop.engagementPromptPlainText) {
        const { text: cleaned } = stripFluff(stop.engagementPromptPlainText, lang);
        stop.engagementPromptPlainText = cleaned;
      }

      // 6) ANALYTICAL HOOK INJECTION — Replace emotional hooks with structural ones
      //    On first 2 stops (orientation): process/evidence hooks
      //    On middle stops: constraint/comparison hooks
      //    On final stops: mechanism/conclusive hooks
      if (stop.guideScriptPlainText && lang === "en") {
        const hookType: "process" | "constraint" | "evidence" | "comparison" | "mechanism" =
          progress < 0.25 ? (Math.random() < 0.5 ? "process" : "evidence")
          : progress < 0.75 ? (Math.random() < 0.5 ? "constraint" : "comparison")
          : "mechanism";
        const analyticalHook = selectAnalyticalHook(hookType, lang);
        // Prepend analytical hook if the first sentence looks emotional/vague
        const firstSentence = stop.guideScriptPlainText.split(". ")[0] || "";
        const isEmotionalOpen = /\b(imagine|feel|magic|soul|haunt|beautiful|stunning|breathtaking|something about)\b/i.test(firstSentence);
        if (isEmotionalOpen) {
          const restAfterFirst = stop.guideScriptPlainText.indexOf(". ");
          if (restAfterFirst > 0) {
            stop.guideScriptPlainText = analyticalHook + " " + stop.guideScriptPlainText.slice(restAfterFirst + 2);
          }
        }
      }

      // 7) SILENCE OVERRIDE — Analytical silence is directed observation, not meditation
      if ((stop as { fullSilencePrompt?: string }).fullSilencePrompt && lang === "en") {
        const analyticalSilences = [
          "I'm going to be quiet for a moment. Use this time to identify the structural elements we've discussed. What holds this composition together?",
          "Thirty seconds of independent analysis. Look for the technical choices we've been tracking.",
          "Pause here. Examine the surface treatment, the material joins, the scale relationships. I'll resume shortly.",
          "Silent observation time. Focus on what's verifiable — material, condition, technique. Ten seconds.",
        ];
        (stop as { fullSilencePrompt?: string }).fullSilencePrompt =
          analyticalSilences[i % analyticalSilences.length];
      }

      // 8) EVIDENCE AUDIT — Flag ungrounded claims (log only, don't block)
      if (stop.guideScriptPlainText && lang === "en") {
        const audit = auditEvidenceLinks(stop.guideScriptPlainText);
        if (audit.ungroundedClaims > 0) {
          console.log(`[TourScriptwriter] Analytical audit: Stop ${i} has ${audit.ungroundedClaims} ungrounded claim(s): ${audit.flags.slice(0, 2).join(" | ")}`);
        }
      }
    }

    console.log(`[TourScriptwriter] Analytical mode: fluff=${totalFluffStripped} stripped, epistemic=${epistemicMarkersAdded}, connectors=${logicalConnectorsAdded}`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INTELLECTUAL DEPTH MODE ENHANCEMENTS
  // Inject citations into speech, add cross-museum references, build concept
  // stacking across stops, upgrade shallow observations, detect weak
  // comparisons, replace transitions with conceptual bridges.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "intellectual") {
    const lang = language;
    let totalShallowUpgraded = 0;
    let citationsAdded = 0;
    let crossRefsAdded = 0;
    let conceptsIntroduced = 0;
    let backReferencesAdded = 0;
    let weakComparisonsDetected = 0;
    const conceptStack: ConceptStackEntry[] = [];
    const usedCitations: string[] = [];
    const usedCrossRefs: string[] = [];
    const usedConcepts: string[] = [];

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];
      const exhibit = stop.exhibit || (stop as PlannedStop);
      const desc = (exhibit as { description?: string }).description || "";
      const medium = (exhibit as { medium?: string }).medium || "";
      const culture = (exhibit as { culture?: string }).culture || "";
      const period = (exhibit as { period?: string }).period || "";
      const artist = (exhibit as { artist?: string }).artist || "";
      const title = (exhibit as { title?: string }).title || stop.title || "";
      const progress = i / scriptedStops.length;

      // 1) SHALLOW INSIGHT UPGRADE — Replace dead descriptions, dimension dumps, weak claims
      if (stop.guideScriptPlainText) {
        const { text: cleaned, modifications } = upgradeShallowInsights(stop.guideScriptPlainText, lang);
        stop.guideScriptPlainText = cleaned;
        totalShallowUpgraded += modifications;
      }
      if (stop.deeperLayerPlainText) {
        const { text: cleaned } = upgradeShallowInsights(stop.deeperLayerPlainText, lang);
        stop.deeperLayerPlainText = cleaned;
      }

      // 2) WEAK COMPARISON DETECTION — Log for audit
      if (stop.guideScriptPlainText && lang === "en") {
        const weakFlags = detectWeakComparisons(stop.guideScriptPlainText);
        if (weakFlags.length > 0) {
          weakComparisonsDetected += weakFlags.length;
          console.log(`[TourScriptwriter] Intellectual audit: Stop ${i} has ${weakFlags.length} weak comparison(s): ${weakFlags.map(f => f.matchedText).slice(0, 2).join(" | ")}`);
        }
      }

      // 3) CONCEPT INTRODUCTION — Each stop introduces or develops a concept
      if (lang === "en") {
        const concept = selectConceptForStop(desc, medium, culture, usedConcepts);
        if (concept) {
          const intro = generateConceptIntroduction(concept, lang);
          // Insert concept after the first sentence of the guide script
          if (stop.guideScriptPlainText) {
            const firstPeriod = stop.guideScriptPlainText.indexOf(". ");
            if (firstPeriod > 0 && firstPeriod < 300) {
              stop.guideScriptPlainText =
                stop.guideScriptPlainText.slice(0, firstPeriod + 2) +
                intro + " " +
                stop.guideScriptPlainText.slice(firstPeriod + 2);
            } else {
              stop.guideScriptPlainText = stop.guideScriptPlainText + " " + intro;
            }
          }
          conceptStack.push({
            stopIndex: i,
            conceptId: concept.id,
            conceptLabel: concept.label,
            anchorPhrase: title || `stop ${i + 1}`,
          });
          usedConcepts.push(concept.id);
          conceptsIntroduced++;
        }
      }

      // 4) CONCEPT STACKING — Back-reference earlier concepts (from stop 2 onward)
      if (i >= 2 && conceptStack.length >= 2 && lang === "en" && Math.random() < 0.55) {
        const backRef = generateConceptBackReference(i, conceptStack, lang);
        if (backRef && stop.guideScriptPlainText) {
          stop.guideScriptPlainText = stop.guideScriptPlainText + " " + backRef;
          backReferencesAdded++;
        }
      }

      // 4b) FORWARD-SEEDING — Plant ideas that will pay off later (early stops only)
      if (i < scriptedStops.length * 0.4 && usedConcepts.length > 0 && lang === "en" && Math.random() < 0.3) {
        // Look ahead for a concept that hasn't been introduced yet
        const futureDesc = scriptedStops.slice(i + 2, i + 5)
          .map(s => ((s.exhibit || s) as { description?: string }).description || "")
          .join(" ");
        const futureConcept = selectConceptForStop(futureDesc, "", "", usedConcepts);
        if (futureConcept && stop.guideScriptPlainText) {
          const seed = generateConceptForwardSeed(i, futureConcept.label, lang);
          stop.guideScriptPlainText = stop.guideScriptPlainText + " " + seed;
        }
      }

      // 5) SPOKEN CITATIONS — Weave scholarly references into narration
      //    Target: ~40% of stops get a citation (aims for 3+ per tour)
      if (stop.guideScriptPlainText && lang === "en" && Math.random() < 0.4) {
        const citation = selectCitationForContext(desc, medium, period, culture, usedCitations, lang);
        if (citation) {
          // Insert citation after the second sentence
          const sentences = stop.guideScriptPlainText.match(/[^.!?]+[.!?]+/g) || [];
          if (sentences.length >= 2) {
            const insertPoint = sentences.slice(0, 2).join("").length;
            stop.guideScriptPlainText =
              stop.guideScriptPlainText.slice(0, insertPoint) +
              " " + citation.spokenForm + " " +
              stop.guideScriptPlainText.slice(insertPoint);
          } else {
            stop.guideScriptPlainText = stop.guideScriptPlainText + " " + citation.spokenForm;
          }
          usedCitations.push(citation.author + ":" + citation.work);
          citationsAdded++;
        }
      }

      // 6) CROSS-MUSEUM REFERENCES — Grounded connections to other museums/works
      //    Target: ~25% of stops (aims for 2+ per tour)
      if (stop.guideScriptPlainText && lang === "en" && Math.random() < 0.25) {
        const crossRef = selectCrossMuseumRef(desc, artist, culture, period, usedCrossRefs);
        if (crossRef) {
          stop.guideScriptPlainText = stop.guideScriptPlainText + " " + crossRef.spokenForm;
          usedCrossRefs.push(String(crossRefsAdded));
          crossRefsAdded++;
        }
      }

      // 6b) HISTORIOGRAPHIC SHIFTS — How understanding has changed over time
      //     Target: 1-2 per tour (~15% of stops)
      if (stop.guideScriptPlainText && lang === "en" && Math.random() < 0.15) {
        const shift = selectHistoriographicShift(desc, medium, culture, period, usedCrossRefs);
        if (shift) {
          stop.guideScriptPlainText = stop.guideScriptPlainText + " " + shift.spokenForm;
        }
      }

      // 7) INTELLECTUAL TRANSITIONS — Conceptual bridges, not just directions
      if (stop.transitionSpoken && i < scriptedStops.length - 1) {
        const intellectualTransition = selectIntellectualTransition(i);
        stop.transitionSpoken = intellectualTransition;
      }

      // 8) DEEPER LAYER LABEL — Intellectual framing
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerLabel = lang === "en"
          ? "There's a deeper conceptual layer here. Want me to unpack it?"
          : lang === "es"
            ? "Hay una capa conceptual más profunda aquí. ¿Quieres que la desarrolle?"
            : "יש כאן שכבה מושגית עמוקה יותר. רוצה שאפתח אותה?";
      }

      // 9) ENGAGEMENT PROMPTS — Domain-specific intellectual questions, not generic
      if (stop.engagementPromptPlainText && lang === "en") {
        // Use the most recently introduced concept's domain for a targeted prompt
        const lastConcept = conceptStack.length > 0 ? conceptStack[conceptStack.length - 1] : undefined;
        const domain = lastConcept
          ? (CONCEPT_DOMAIN_MAP[lastConcept.conceptId] || "art-theory")
          : "art-theory";
        if (Math.random() < 0.45) {
          stop.engagementPromptPlainText = selectDomainPrompt(domain as ConceptDomain, i);
        }
      }

      // 10) SILENCE — Directed contemplation, not empty
      if ((stop as { fullSilencePrompt?: string }).fullSilencePrompt && lang === "en") {
        (stop as { fullSilencePrompt?: string }).fullSilencePrompt =
          selectIntellectualSilence(i);
      }

      // 11) SHALLOW AUDIT — Log remaining shallow patterns
      if (stop.guideScriptPlainText && lang === "en") {
        const audit = auditForShallowInsight(stop.guideScriptPlainText);
        if (audit.shallowCount > 0) {
          console.log(`[TourScriptwriter] Intellectual audit: Stop ${i} still has ${audit.shallowCount} shallow pattern(s): ${audit.flags.slice(0, 2).map(f => f.label).join(", ")}`);
        }
      }
    }

    console.log(`[TourScriptwriter] Intellectual mode: shallow=${totalShallowUpgraded} upgraded, citations=${citationsAdded}, crossRefs=${crossRefsAdded}, concepts=${conceptsIntroduced}, backRefs=${backReferencesAdded}, weakComps=${weakComparisonsDetected} detected`);

    // Store concept stack for closing generation
    (plannedTour as { _intellectualConceptStack?: ConceptStackEntry[] })._intellectualConceptStack = conceptStack;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DECOLONIAL MODE ENHANCEMENTS
  // Strip colonial framing, hierarchy language, pan-ethnic generalizations.
  // Surface provenance, cultural voice, and power dynamics.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "decolonial") {
    const lang = language;
    let totalColonialTermsStripped = 0;
    let provenanceHooksAdded = 0;
    let culturalVoiceBridgesAdded = 0;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];
      const exhibit = stop.exhibit || (stop as PlannedStop);
      const culture = (exhibit as { culture?: string }).culture || "";
      const progress = i / scriptedStops.length;

      // 1) COLONIAL TERM STRIPPING — Remove hierarchy, othering, erasure, euphemisms
      if (stop.guideScriptPlainText) {
        const { text: cleaned, modifications } = stripColonialTerms(stop.guideScriptPlainText, lang);
        stop.guideScriptPlainText = cleaned;
        totalColonialTermsStripped += modifications;
      }
      if (stop.deeperLayerPlainText) {
        const { text: cleaned } = stripColonialTerms(stop.deeperLayerPlainText, lang);
        stop.deeperLayerPlainText = cleaned;
      }
      if (stop.transitionSpoken) {
        const { text: cleaned } = stripColonialTerms(stop.transitionSpoken, lang);
        stop.transitionSpoken = cleaned;
      }

      // 2) PAN-ETHNIC GENERALIZATION CHECK — Log warnings for audit
      if (stop.guideScriptPlainText && lang === "en") {
        const flags = detectPanEthnicGeneralizations(stop.guideScriptPlainText);
        if (flags.length > 0) {
          console.log(`[TourScriptwriter] Decolonial audit: Stop ${i} has ${flags.length} pan-ethnic generalization(s): ${flags.map(f => f.found).join(", ")}`);
        }
      }

      // 3) PROVENANCE HOOKS — Replace default story hooks with provenance-aware ones
      //    ~35% of stops get a decolonial hook prepended
      if (stop.guideScriptPlainText && lang === "en" && Math.random() < 0.35) {
        const hook = selectDecolonialHook(lang);
        const firstPeriod = stop.guideScriptPlainText.indexOf(". ");
        if (firstPeriod > 0 && firstPeriod < 200) {
          stop.guideScriptPlainText =
            hook + " " + stop.guideScriptPlainText.slice(firstPeriod + 2);
          provenanceHooksAdded++;
        }
      }

      // 4) CULTURAL VOICE BRIDGE — After the main narration, add a reminder that
      //    the museum's reading is not the only reading (~40% of stops)
      if (stop.guideScriptPlainText && lang === "en" && Math.random() < 0.4) {
        const bridge = selectCulturalVoiceBridge(lang);
        stop.guideScriptPlainText = stop.guideScriptPlainText + " " + bridge;
        culturalVoiceBridgesAdded++;
      }

      // 5) LIVING TRADITION REMINDER — For objects from living cultures,
      //    append a reminder (~50% chance when culture field is present)
      if (culture && lang === "en" && Math.random() < 0.5) {
        const reminder = selectLivingTraditionReminder(lang);
        if (stop.guideScriptPlainText) {
          stop.guideScriptPlainText = stop.guideScriptPlainText + " " + reminder;
        }
      }

      // 6) PROVENANCE QUESTION — On ~25% of stops, inject a power question
      if (stop.engagementPromptPlainText && lang === "en" && Math.random() < 0.25) {
        stop.engagementPromptPlainText = selectProvenanceQuestion(lang);
      }

      // 7) SILENCE OVERRIDE — Decolonial silence acknowledges limits of outsider voice
      if ((stop as { fullSilencePrompt?: string }).fullSilencePrompt && lang === "en") {
        (stop as { fullSilencePrompt?: string }).fullSilencePrompt =
          selectDecolonialSilence(lang);
      }

      // 8) DEEPER LAYER LABEL — Frame as "another perspective", not just "more info"
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerLabel = lang === "en"
          ? "There's more to this story — including perspectives the main label doesn't include. Want to hear it?"
          : lang === "es"
            ? "Hay más en esta historia — incluyendo perspectivas que la etiqueta principal no incluye. ¿Quieres escucharlo?"
            : "יש עוד לסיפור הזה — כולל נקודות מבט שהתווית הראשית לא כוללת. רוצה לשמוע?";
      }
    }

    console.log(`[TourScriptwriter] Decolonial mode: colonial_terms=${totalColonialTermsStripped} stripped, hooks=${provenanceHooksAdded}, bridges=${culturalVoiceBridgesAdded}`);
  }

  // ── DECOLONIAL MODE OPENING ───────────────────────────────────────────
  if (plannedTour.socialMode === "decolonial") {
    const decolonialWelcome = buildDecolonialWelcome(
      plannedTour.museum?.name || "the museum",
      language,
    );
    opening = {
      ssml: opening.ssml,
      plainText: decolonialWelcome,
    };
    console.log(`[TourScriptwriter] Decolonial mode: opening replaced with critical-context welcome`);
  }

  // ── DECOLONIAL MODE CLOSING ───────────────────────────────────────────
  if (plannedTour.socialMode === "decolonial") {
    const decolonialClose = buildDecolonialClosing(language);
    closing = {
      ssml: closing.ssml,
      plainText: decolonialClose,
    };
    console.log(`[TourScriptwriter] Decolonial mode: closing replaced with decolonial version`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // SPEED MODE ENHANCEMENTS
  // Strip preambles, reflections, and bloat. Compress every stop to ≤60 words.
  // Replace transitions with directional-only cues. Kill deeper layers,
  // engagement prompts, and closing loops entirely.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "speed") {
    const lang = language;
    let totalWordsRemoved = 0;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];

      // 1) COMPRESS MAIN NARRATION — strip preambles + reflections + truncate
      if (stop.guideScriptPlainText) {
        const { text: compressed, originalWords, finalWords } = compressForSpeed(
          stop.guideScriptPlainText, lang, SPEED_WORD_LIMITS.middle.max,
        );
        stop.guideScriptPlainText = compressed;
        totalWordsRemoved += (originalWords - finalWords);
      }

      // 2) KILL DEEPER LAYERS — speed visitor will never tap "tell me more"
      (stop as Record<string, unknown>).deeperLayerPlainText = undefined;
      (stop as Record<string, unknown>).deeperLayerLabel = undefined;

      // 3) KILL ENGAGEMENT PROMPTS — visitor is moving, not reflecting
      (stop as Record<string, unknown>).engagementPromptPlainText = undefined;

      // 4) REPLACE TRANSITIONS — directional only, no narrative
      if (i < scriptedStops.length - 1) {
        stop.transitionSpoken = selectSpeedTransition(lang, i);
      } else {
        (stop as Record<string, unknown>).transitionSpoken = undefined;
      }

      // 5) COMPRESS WALKING COMMENTARY — max 15 words
      if (stop.walkingCommentaryPlainText) {
        stop.walkingCommentaryPlainText = truncateToWordLimit(
          stop.walkingCommentaryPlainText, 15,
        );
      }

      // 6) KILL REFLECTIONS AND SILENCE PROMPTS — no lingering
      (stop as { fullSilencePrompt?: string }).fullSilencePrompt = undefined;
      (stop as { closingLoop?: unknown }).closingLoop = undefined;

      // 7) ADD SKIP OFFER — on stops 2-4 (not first, not last)
      if (i > 0 && i < scriptedStops.length - 1 && Math.random() < 0.4) {
        if (stop.guideScriptPlainText) {
          stop.guideScriptPlainText += " " + selectSkipOffer(lang);
        }
      }

      // 8) REGENERATE SSML — rebuild from compressed plain text at fast pace
      if (stop.guideScriptPlainText) {
        stop.guideScriptSSML = wrapSSML(
          `<prosody rate="115%">${enrichSSML(stop.guideScriptPlainText)}</prosody>`,
        );
        // Recalculate duration: ~170 words/min at 115% speed ≈ ~195 wpm
        const wc = stop.guideScriptPlainText.split(/\s+/).filter(w => w.length > 0).length;
        stop.guideScriptDurationSec = Math.ceil((wc / 195) * 60);
      }
    }

    console.log(`[TourScriptwriter] Speed mode: ${totalWordsRemoved} words removed across ${scriptedStops.length} stops`);
  }

  // ── SPEED MODE OPENING ────────────────────────────────────────────────
  if (plannedTour.socialMode === "speed") {
    const speedWelcome = buildSpeedWelcome(
      plannedTour.museum?.name || "the museum",
      scriptedStops.length,
      language,
    );
    opening = {
      ssml: wrapSSML(lively(enrichSSML(speedWelcome))),
      plainText: speedWelcome,
    };
    console.log(`[TourScriptwriter] Speed mode: opening replaced (${speedWelcome.split(/\s+/).length} words)`);
  }

  // ── SPEED MODE CLOSING ────────────────────────────────────────────────
  if (plannedTour.socialMode === "speed") {
    const speedClose = buildSpeedClosing(language);
    closing = {
      ssml: wrapSSML(lively(enrichSSML(speedClose))),
      plainText: speedClose,
    };
    console.log(`[TourScriptwriter] Speed mode: closing replaced (${speedClose.split(/\s+/).length} words)`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // RELAXED MODE ENHANCEMENTS
  // Deep vocabulary simplification, recursive sentence splitting, paraphrase
  // repetition, breathing pauses, mid-narration check-ins, running recaps at
  // EVERY stop, gentle transitions, slow SSML prosody (80%), and generous
  // <break> tags for someone who walks slowly and needs clarity above all.
  // ══════════════════════════════════════════════════════════════════════════
  if (plannedTour.socialMode === "relaxed") {
    const lang = language;
    let termsSimplifiedTotal = 0;
    let paraphraseCount = 0;
    let crossStopBridgeCount = 0;
    const previousStopTitles: string[] = [];
    const previousMainIdeas: string[] = [];

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];

      // 0) CROSS-STOP BRIDGE — reference the previous stop's key idea
      //    Gives the visitor a familiar anchor before new content begins.
      if (i > 0 && previousMainIdeas.length > 0 && stop.guideScriptPlainText) {
        const bridge = generateCrossStopBridge(
          previousMainIdeas[previousMainIdeas.length - 1],
          lang, i,
        );
        stop.guideScriptPlainText = `${bridge} ${stop.guideScriptPlainText}`;
        crossStopBridgeCount++;
      }

      // 1) DEEP VOCABULARY SIMPLIFICATION — extended term list (110+ terms)
      if (stop.guideScriptPlainText) {
        const { text: simplified, termsSimplified } = simplifyVocabularyDeep(
          stop.guideScriptPlainText, lang,
        );
        stop.guideScriptPlainText = simplified;
        termsSimplifiedTotal += termsSimplified.length;
      }

      // 2) RECURSIVE SENTENCE SPLITTING — max 12 words, two-pass
      if (stop.guideScriptPlainText) {
        stop.guideScriptPlainText = splitLongSentencesDeep(stop.guideScriptPlainText, 12);
      }

      // 3) PARAPHRASE REPETITION — restate the main idea in different words
      //    This happens INSIDE the stop, after the first key statement.
      if (stop.guideScriptPlainText && lang === "en") {
        const paraphrase = generateParaphraseRestatement(stop.guideScriptPlainText, lang);
        if (paraphrase) {
          // Insert after the first sentence
          const firstPeriod = stop.guideScriptPlainText.indexOf(". ");
          if (firstPeriod > 0 && firstPeriod < 200) {
            stop.guideScriptPlainText =
              stop.guideScriptPlainText.slice(0, firstPeriod + 2) +
              paraphrase + " " +
              stop.guideScriptPlainText.slice(firstPeriod + 2);
            paraphraseCount++;
          }
        }
      }

      // 4) MID-NARRATION CHECK-IN — reassurance after the main idea
      //    "Are you with me so far?" inserted after the 2nd sentence
      if (stop.guideScriptPlainText && i > 0) {
        stop.guideScriptPlainText = insertMidNarrationCheckIn(
          stop.guideScriptPlainText, lang, i,
        );
      }

      // 5) ADD STOP RECAP — "So what we just saw was..."
      if (stop.guideScriptPlainText) {
        const recap = generateStopRecap(stop.guideScriptPlainText, lang, i);
        stop.guideScriptPlainText = `${stop.guideScriptPlainText} ${recap}`;
      }

      // 6) ADD RUNNING RECAP — at EVERY stop (not every 2nd)
      //    For slow-walking visitors, frequent reminders prevent disorientation
      if (i > 0 && previousStopTitles.length > 0) {
        const runningRecap = generateRunningRecap(previousStopTitles, lang);
        if (runningRecap && stop.guideScriptPlainText) {
          stop.guideScriptPlainText = `${runningRecap} ${stop.guideScriptPlainText}`;
        }
      }

      // 7) INJECT BREATHING PAUSES — deliberate silence between ideas
      if (stop.guideScriptPlainText) {
        stop.guideScriptPlainText = injectBreathingPauses(stop.guideScriptPlainText);
      }

      // 8) REPLACE TRANSITIONS — gentle, reassuring, no-rush
      if (i < scriptedStops.length - 1) {
        stop.transitionSpoken = selectRelaxedTransition(lang, i);
      }

      // 9) ADD END-OF-STOP CHECK-IN — reassurance before moving on
      if (i > 0 && !stop.checkInPlainText) {
        const checkIn = selectRelaxedCheckIn(lang, i);
        if (stop.guideScriptPlainText) {
          stop.guideScriptPlainText += ` ${checkIn}`;
        }
      }

      // 10) SIMPLIFY DEEPER LAYER — deep simplification + splitting
      if (stop.deeperLayerPlainText) {
        const { text: simplifiedDeep } = simplifyVocabularyDeep(stop.deeperLayerPlainText, lang);
        stop.deeperLayerPlainText = splitLongSentencesDeep(simplifiedDeep, 12);
        stop.deeperLayerLabel = lang === "en" ? "Would you like to know more? Just say 'tell me more.'"
          : lang === "es" ? "¿Quieres saber más? Solo di 'cuéntame más.'"
          : "רוצה לדעת עוד? פשוט תגיד 'ספר לי עוד.'";
      }

      // 11) REGENERATE SSML — calm, slow pace (80%) with SSML <break> tags
      if (stop.guideScriptPlainText) {
        const ssmlText = pauseMarkersToSSML(enrichSSML(stop.guideScriptPlainText));
        stop.guideScriptSSML = wrapSSML(
          `<prosody rate="${RELAXED_SSML_RATE}" volume="${RELAXED_SSML_VOLUME}">${ssmlText}</prosody>`,
        );
        // Recalculate duration: ~120 words/min at 80% speed (slower than before)
        const wc = stop.guideScriptPlainText.split(/\s+/).filter(w => w.length > 0).length;
        stop.guideScriptDurationSec = Math.ceil((wc / 120) * 60);
      }

      // Track main ideas for cross-stop bridges (BEFORE recaps/pauses alter the text)
      if (stop.guideScriptPlainText) {
        previousMainIdeas.push(extractMainIdea(stop.guideScriptPlainText, lang));
      }

      // Track titles for running recaps
      const title = stop.exhibit?.title || (stop as Record<string, unknown>).title as string || "";
      if (title) previousStopTitles.push(title);
    }

    console.log(`[TourScriptwriter] Relaxed mode: ${termsSimplifiedTotal} terms simplified, ${paraphraseCount} paraphrases added, ${crossStopBridgeCount} cross-stop bridges, ${scriptedStops.length} stops enhanced`);
  }

  // ── RELAXED MODE OPENING ──────────────────────────────────────────────
  // Use slower SSML rate (80%) consistently
  if (plannedTour.socialMode === "relaxed") {
    const relaxedWelcome = buildRelaxedWelcome(
      plannedTour.museum?.name || "the museum",
      scriptedStops.length,
      modeConfig.durationMinutes,
      language,
    );
    opening = {
      ssml: wrapSSML(
        `<prosody rate="${RELAXED_SSML_RATE}" volume="${RELAXED_SSML_VOLUME}">${emphasis(enrichSSML(relaxedWelcome), "moderate")}</prosody>`,
      ),
      plainText: relaxedWelcome,
    };
    console.log(`[TourScriptwriter] Relaxed mode: opening replaced (${relaxedWelcome.split(/\s+/).length} words, rate=${RELAXED_SSML_RATE})`);
  }

  // ── RELAXED MODE CLOSING ──────────────────────────────────────────────
  if (plannedTour.socialMode === "relaxed") {
    const relaxedClose = buildRelaxedClosing(language);
    closing = {
      ssml: wrapSSML(
        `<prosody rate="${RELAXED_SSML_RATE}" volume="${RELAXED_SSML_VOLUME}">${emphasis(enrichSSML(relaxedClose), "moderate")}</prosody>`,
      ),
      plainText: relaxedClose,
    };
    console.log(`[TourScriptwriter] Relaxed mode: closing replaced (${relaxedClose.split(/\s+/).length} words, rate=${RELAXED_SSML_RATE})`);
  }

  // ── ANALYTICAL MODE OPENING ─────────────────────────────────────────────
  if (plannedTour.socialMode === "analytical") {
    const analyticalWelcome = buildAnalyticalWelcome(
      plannedTour.museum?.name || "the museum",
      modeConfig.targetStops,
      modeConfig.durationMinutes,
      language,
    );
    opening = {
      ssml: opening.ssml,
      plainText: analyticalWelcome.spokenText,
    };
    console.log(`[TourScriptwriter] Analytical mode: opening replaced with evidence-first welcome`);
  }

  // ── ANALYTICAL MODE CLOSING ─────────────────────────────────────────────
  if (plannedTour.socialMode === "analytical") {
    const stopTitles = scriptedStops
      .map(s => s.exhibit?.title || (s as PlannedStop).title || "")
      .filter(Boolean);
    const analyticalClose = buildAnalyticalClosing(
      stopTitles,
      plannedTour.museum?.name || "this museum",
      language,
    );
    closing = {
      ssml: closing.ssml,
      plainText: analyticalClose.spokenText,
    };
    console.log(`[TourScriptwriter] Analytical mode: closing replaced with evidence-summary version`);
  }

  // ── INTELLECTUAL MODE OPENING ───────────────────────────────────────────
  if (plannedTour.socialMode === "intellectual") {
    const intellectualWelcome = buildIntellectualWelcome(
      plannedTour.museum?.name || "the museum",
      scriptedStops.length,
      language,
    );
    opening = {
      ssml: opening.ssml,
      plainText: intellectualWelcome,
    };
    console.log(`[TourScriptwriter] Intellectual mode: opening replaced with concept-first welcome`);
  }

  // ── INTELLECTUAL MODE CLOSING ───────────────────────────────────────────
  if (plannedTour.socialMode === "intellectual") {
    const conceptStack = (plannedTour as { _intellectualConceptStack?: ConceptStackEntry[] })._intellectualConceptStack || [];
    const intellectualClose = buildIntellectualClosing(conceptStack, language);
    closing = {
      ssml: closing.ssml,
      plainText: intellectualClose,
    };
    console.log(`[TourScriptwriter] Intellectual mode: closing replaced with concept-synthesis version`);
  }

  console.log(`[TourScriptwriter] Closing: ${closing.plainText.split(/\s+/).length} words`);
  
  // Generate final reflection script (personal takeaway)
  // Speed mode: skip — the closing IS the final word
  const finalReflection = plannedTour.socialMode === "speed"
    ? { ssml: wrapSSML(""), plainText: "" }
    : generateFinalReflectionScript(plannedTour, modeConfig);
  console.log(`[TourScriptwriter] Final Reflection: ${finalReflection.plainText.split(/\s+/).length} words${plannedTour.socialMode === "speed" ? " (skipped — speed mode)" : ""}`);

  // ── Reflective conclusion ────────────────────────────────────────────
  // The tour's final movement: revisit the arc, connect to today,
  // suggest exhibits, invite personal reflection.
  const conclusionCtx: ReflectiveConclusionContext = {
    centralQuestion: plannedTour.narrativeQuestion?.question || plannedTour.theme.centralQuestion,
    themeName: plannedTour.theme.name,
    themeId: plannedTour.theme.id,
    arcStart: plannedTour.emotionalArc?.startingPoint || "",
    arcTrajectory: plannedTour.emotionalArc?.trajectory || "",
    arcPeak: plannedTour.emotionalArc?.peak || "",
    arcResolution: plannedTour.emotionalArc?.resolution || "",
    firstStopTitle: plannedTour.stops[0]?.exhibit?.title || plannedTour.stops[0]?.title || "",
    climaxStopTitle: (
      plannedTour.stops.find(s => s.phase === "climax")?.exhibit?.title
      || plannedTour.stops.find(s => s.phase === "climax")?.title
      || plannedTour.stops[Math.floor(plannedTour.stops.length * 0.7)]?.exhibit?.title
      || ""
    ),
    lastStopTitle: (
      plannedTour.stops[plannedTour.stops.length - 1]?.exhibit?.title
      || plannedTour.stops[plannedTour.stops.length - 1]?.title
      || ""
    ),
    totalStops: plannedTour.stops.length,
    museumName: plannedTour.museum?.name || "this museum",
    language: plannedTour.language,
  };

  // Speed mode: skip reflective conclusion entirely
  const reflectiveConclusion = plannedTour.socialMode === "speed"
    ? { arcRecap: "", humanConnection: "", exhibitTeaser: "", personalReflection: "", plainText: "" }
    : plannedTour.tourMode === "quick"
      ? generateShortReflectiveConclusion(conclusionCtx)
      : generateReflectiveConclusion(conclusionCtx);

  // SSML rendering for the reflective conclusion
  const reflectiveConclusionSSMLParts = [
    // Opening silence — a breath between the tour and the reflection
    pause(plannedTour.tourMode === "deep" ? 2500 : 1500),

    // 1. Arc recap — contemplative, unhurried
    contemplative(enrichSSML(reflectiveConclusion.arcRecap)),
    pause(plannedTour.tourMode === "deep" ? 1500 : 1000),

    // 2. Human connection — measured, let it land
    measured(enrichSSML(reflectiveConclusion.humanConnection)),
    dramaticBeat(),

    // 3. Exhibit teaser — slightly warmer, forward-looking
    ...(reflectiveConclusion.exhibitTeaser ? [
      `<prosody rate="medium" pitch="+1st">${enrichSSML(reflectiveConclusion.exhibitTeaser)}</prosody>`,
      pause(800),
    ] : []),

    // 4. Personal reflection — the quietest, most intimate moment
    // CADENCE FIX: x-slow → 85%, max pause 2000ms → 1500ms
    `<prosody rate="85%" volume="soft" pitch="-1st">${enrichSSML(reflectiveConclusion.personalReflection)}</prosody>`,
    pause(plannedTour.tourMode === "deep" ? 2000 : 1500),
  ];
  const reflectiveConclusionSSML = wrapSSML(reflectiveConclusionSSMLParts.join(" "));

  console.log(`[TourScriptwriter] Reflective Conclusion: ${reflectiveConclusion.plainText.split(/\s+/).length} words`);

  // Calculate total duration
  const totalDurationSec = scriptedStops.reduce((sum, s) => sum + s.guideScriptDurationSec, 0);
  
  console.log(`[TourScriptwriter] Total script duration: ${Math.round(totalDurationSec / 60)} minutes`);
  
  // Attach access policy — core content is always free
  const accessPolicy = buildAccessPolicy(/* premiumAvailable determined at runtime */);

  // ── Narrative continuity scoring ─────────────────────────────────────
  // Score how well the stops form a coherent story driven by the
  // central question.  If beats are present, validate them.
  let narrativeContinuityScore: NarrativeContinuityScore | undefined;
  const allBeats = plannedTour.stops
    .map(s => s.narrativeBeats)
    .filter((b): b is NarrativeBeats => !!b);

  if (allBeats.length > 0 && plannedTour.narrativeQuestion && plannedTour.emotionalArc) {
    const phases = plannedTour.stops.map(s => s.phase);
    narrativeContinuityScore = scoreNarrativeContinuity(
      allBeats,
      plannedTour.narrativeQuestion,
      plannedTour.emotionalArc,
      phases,
    );

    if (narrativeContinuityScore.passes) {
      console.log(
        `[TourScriptwriter] Narrative continuity: ${narrativeContinuityScore.score}/100 ✓` +
        (narrativeContinuityScore.excellent ? " (excellent)" : ""),
      );
    } else {
      console.warn(
        `[TourScriptwriter] ⚠ Narrative continuity FAILED: ${narrativeContinuityScore.score}/100`,
      );
      narrativeContinuityScore.issues.forEach(issue =>
        console.warn(`  - ${issue}`),
      );
    }
  }

  // ── "After you leave" — whispered parting thought ────────────────────
  // Speed mode: skip entirely — visitor is already out the door
  const afterYouLeavePlainText = plannedTour.socialMode === "speed" ? "" : (plannedTour.afterYouLeave || "");
  const afterYouLeaveSSMLParts = afterYouLeavePlainText ? [
    // CADENCE FIX: Reduced padding (3000→2000, 4000→2500) and rate (x-slow→85%).
    // Pitch kept at -2st (was -3st which sounded artificially deep).
    pause(plannedTour.tourMode === "deep" ? 2000 : 1500),
    `<prosody rate="85%" volume="x-soft" pitch="-2st">${enrichSSML(afterYouLeavePlainText)}</prosody>`,
    pause(plannedTour.tourMode === "deep" ? 2500 : 2000),
  ] : [];
  const afterYouLeaveSSML = afterYouLeaveSSMLParts.length > 0
    ? wrapSSML(afterYouLeaveSSMLParts.join(" "))
    : "";

  if (afterYouLeavePlainText) {
    console.log(
      `[TourScriptwriter] After-you-leave: "${afterYouLeavePlainText.slice(0, 60)}…" (${afterYouLeavePlainText.split(/\s+/).length} words)`,
    );
  }

  // ── Revisit hooks — gentle references to uncovered areas/future ──────
  // Speed mode: skip — visitor is out the door
  const revisitHookItems = plannedTour.socialMode === "speed" ? [] : generateRevisitHooks(plannedTour, language);
  const revisitHooksPlainText = revisitHookItems.map(h => h.text).join(" ");
  const revisitHooksSSMLParts = revisitHookItems.flatMap(h => [
    breathPause(),
    measured(enrichSSML(h.text)),
    pause(600),
  ]);
  const revisitHooksSSML = revisitHooksSSMLParts.length > 0
    ? wrapSSML([
        pause(plannedTour.tourMode === "deep" ? 1500 : 800),
        ...revisitHooksSSMLParts,
      ].join(" "))
    : undefined;

  if (revisitHookItems.length > 0) {
    console.log(
      `[TourScriptwriter] Revisit hooks: ${revisitHookItems.map(h => h.kind).join(", ")}`,
    );
  }

  // ── Guide signature ending — personal closing cadence ───────────────
  let guideSignatureSSML: string | undefined;
  let guideSignaturePlainText: string | undefined;
  let guideSignatureRecurringPhrase: string | undefined;

  if (guideCharacter && plannedTour.socialMode !== "speed") {
    const sig = getGuideSignatureEnding(guideCharacter, language);
    guideSignaturePlainText = sig.cadence;
    guideSignatureRecurringPhrase = sig.recurringPhrase;
    guideSignatureSSML = wrapSSML([
      pause(plannedTour.tourMode === "deep" ? 2000 : 1200),
      soft(enrichSSML(sig.cadence)),
      pause(plannedTour.tourMode === "deep" ? 3000 : 2000),
    ].join(" "));
    console.log(
      `[TourScriptwriter] Guide signature (${guideCharacter}): "${sig.recurringPhrase}"`,
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // FIRST-TIMER JARGON PASS
  // If the visitor profile says avoidJargon, replace ALL technical terms in
  // every plain-text field with their plain-language equivalents.  This runs
  // AFTER all narration is finalised so it catches jargon from hooks,
  // descriptions, layers, transitions, closing loops — everything.
  // ══════════════════════════════════════════════════════════════════════════
  const vp = plannedTour.visitorProfile;
  if (vp?.avoidJargon) {
    const lang = language;
    const dejargon = (text: string | undefined) => text ? replaceJargon(text, lang) : text;

    // De-jargon all stop scripts + add first-timer-friendly deeper layer labels
    for (const stop of scriptedStops) {
      stop.guideScriptPlainText = dejargon(stop.guideScriptPlainText) || stop.guideScriptPlainText;
      if (stop.deeperLayerPlainText) {
        stop.deeperLayerPlainText = dejargon(stop.deeperLayerPlainText);
        stop.deeperLayerLabel = "Want to hear more about this one? No pressure — just tap if you're curious.";
      }
      if (stop.walkingCommentaryPlainText) stop.walkingCommentaryPlainText = dejargon(stop.walkingCommentaryPlainText);
      if (stop.checkInPlainText) stop.checkInPlainText = dejargon(stop.checkInPlainText);
      if (stop.engagementPromptPlainText) stop.engagementPromptPlainText = dejargon(stop.engagementPromptPlainText);
      if (stop.imaginationPromptPlainText) stop.imaginationPromptPlainText = dejargon(stop.imaginationPromptPlainText);
    }

    console.log(`[TourScriptwriter] First-timer: jargon replacement applied to all ${scriptedStops.length} stops`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // UNIVERSAL TRUST SIGNAL PASS (FIX F6 + F11)
  // Runs for ALL tour modes. Injects epistemic markers on low-trust stops
  // and strips forbidden authority patterns from all narration text.
  // This is the last content-modifying pass before return.
  // ══════════════════════════════════════════════════════════════════════════
  {
    const lang = language;
    let epistemicCount = 0;
    let authorityStrips = 0;

    for (let i = 0; i < scriptedStops.length; i++) {
      const stop = scriptedStops[i];
      const plannedStop = plannedTour.stops[i];

      // F11: Strip forbidden authority patterns from all spoken text
      const authorityPatterns = [
        [/\bcurators? believe/gi, "Art historians suggest"],
        [/\bcurators? have a different reading/gi, "Published scholarship suggests a more complicated reading"],
        [/\bthe real story is\b/gi, "One reading of this is"],
        [/\bwithout a doubt\b/gi, "Based on available evidence"],
        [/\bundeniably\b/gi, "Notably"],
        [/\bthe truth is\b/gi, "What the evidence suggests is"],
        [/\bCurators have a different reading entirely\b/gi, "Published scholarship suggests a more complicated reading"],
      ] as const;
      for (const [pat, repl] of authorityPatterns) {
        const before = stop.guideScriptPlainText;
        stop.guideScriptPlainText = stop.guideScriptPlainText.replace(pat, repl);
        if (stop.guideScriptPlainText !== before) authorityStrips++;
      }

      // F6: Universal epistemic markers for ALL modes
      // Inject on ~25% of stops (not just analytical mode's 40%)
      // Only on stops where the underlying data is NOT museum-verified
      const stopProv = (plannedStop as { provenance?: { type?: string } }).provenance;
      const stopGc = (plannedStop as { guideConfidence?: { confidenceLevel?: string } }).guideConfidence;
      const isNonVerified = !stopProv || stopProv.type !== "museum-verified";
      const isSpeculative = stopGc?.confidenceLevel === "speculative" || stopGc?.confidenceLevel === "open";
      const shouldHedge = isSpeculative ? 0.7 : (isNonVerified ? 0.25 : 0.1);

      if (stop.guideScriptPlainText && Math.random() < shouldHedge && epistemicCount < 4) {
        const level = isSpeculative ? "uncertain" : (isNonVerified ? "probable" : "confirmed");
        const hedges: Record<string, Record<string, string[]>> = {
          confirmed: {
            en: ["Based on available evidence,", "According to established scholarship,"],
            es: ["Según la evidencia disponible,"],
            he: ["על סמך הראיות הזמינות,"],
          },
          probable: {
            en: [
              "Art historians generally agree that",
              "Based on what we know,",
              "Published sources suggest",
              "The scholarly consensus is that",
            ],
            es: ["Según lo que sabemos,", "Los historiadores del arte generalmente están de acuerdo en que"],
            he: ["על סמך מה שאנחנו יודעים,", "הקונצנזוס האקדמי הוא ש"],
          },
          uncertain: {
            en: [
              "One interpretation suggests",
              "Some scholars argue",
              "The attribution is debated, but",
              "This is less certain, but",
            ],
            es: ["Una interpretación sugiere", "Algunos académicos argumentan"],
            he: ["פרשנות אחת מציעה", "חלק מהחוקרים טוענים"],
          },
        };

        const pool = hedges[level]?.[lang] || hedges[level]?.en || [];
        if (pool.length > 0) {
          const marker = pool[i % pool.length];
          // Insert after first sentence
          const firstPeriod = stop.guideScriptPlainText.indexOf(". ");
          if (firstPeriod > 0 && firstPeriod < 200) {
            stop.guideScriptPlainText =
              stop.guideScriptPlainText.slice(0, firstPeriod + 2) +
              `${marker} ` +
              stop.guideScriptPlainText.slice(firstPeriod + 2);
            epistemicCount++;
          }
        }
      }
    }

    if (epistemicCount > 0 || authorityStrips > 0) {
      console.log(
        `[TourScriptwriter] Trust pass: ${epistemicCount} epistemic markers added, ${authorityStrips} authority patterns stripped`,
      );
    }
  }

  return {
    ...plannedTour,
    stops: scriptedStops,
    orientationScriptSSML: orientationScript.ssml,
    orientationPlainText: orientationScript.plainText,
    openingScriptSSML: opening.ssml,
    closingScriptSSML: closing.ssml,
    finalReflectionScriptSSML: finalReflection.ssml,
    finalReflectionPlainText: finalReflection.plainText,
    reflectiveConclusionSSML,
    reflectiveConclusionPlainText: reflectiveConclusion.plainText,
    reflectiveConclusionSegments: reflectiveConclusion,
    afterYouLeaveSSML,
    afterYouLeavePlainText,
    revisitHooksSSML: revisitHooksSSML || undefined,
    revisitHooksPlainText: revisitHooksPlainText || undefined,
    guideSignatureSSML,
    guideSignaturePlainText,
    guideSignatureRecurringPhrase,
    accessPolicy,
    narrativeContinuityScore,
  };
}

// =============================================================================
// VALIDATION
// =============================================================================

/**
 * Validate that a script meets the requirements
 */
export interface ScriptValidation {
  isValid: boolean;
  isStoryFirst: boolean;
  hasSpatialLanguage: boolean;
  hasVividDetail: boolean;
  hasHumanConnection: boolean;
  shortSentences: boolean;
  /** True when no textbook/academic patterns are detected */
  isNatural: boolean;
  /** Textbook detection score (0-100, lower is better) */
  textbookScore: number;
  issues: string[];
}

/**
 * Validate a single stop's script
 */
export function validateStopScript(
  script: string, 
  language: Language,
  objectTitle?: string
): ScriptValidation {
  const issues: string[] = [];
  
  // Get first sentence for story-first validation
  const sentences = script.split(/[.!?]+/).filter(s => s.trim());
  const firstSentence = sentences[0] || "";
  
  // ==========================================================================
  // CHECK: STORY-FIRST (Critical - must pass)
  // ==========================================================================
  const storyFirstCheck = validateStoryFirst(firstSentence, objectTitle || "", language);
  const isStoryFirst = storyFirstCheck.isValid;
  if (!isStoryFirst) {
    issues.push(`NOT STORY-FIRST: ${storyFirstCheck.reason}`);
  }
  
  // ==========================================================================
  // CHECK: NOT A TEXTBOOK (Critical — reject academic/definition style)
  // ==========================================================================
  const textbookCheck = detectTextbookStyle(script);
  const isNatural = !textbookCheck.isTextbook;
  if (!isNatural) {
    issues.push(
      `TEXTBOOK STYLE (score ${textbookCheck.score}): ` +
      `${textbookCheck.signals.slice(0, 3).join(", ")}` +
      (textbookCheck.signals.length > 3 ? ` (+${textbookCheck.signals.length - 3} more)` : ""),
    );
  }

  // Check for spatial language
  const spatialPatterns = language === "es"
    ? /quédate|ven|mira|nota|acércate|aquí/i
    : language === "he"
    ? /עמוד|בוא|תסתכל|שים לב|התקרב|כאן/i
    : /stand|come|look|notice|step|here/i;
  
  const hasSpatialLanguage = spatialPatterns.test(script);
  if (!hasSpatialLanguage) {
    issues.push("Missing spatial language (stand with me / notice this)");
  }
  
  // Check for vivid detail indicators
  const detailPatterns = /color|texture|hand|eye|face|light|shadow|detail|brush|surface/i;
  const hasVividDetail = detailPatterns.test(script);
  if (!hasVividDetail) {
    issues.push("Missing vivid detail");
  }
  
  // Check for human connection indicators
  const humanPatterns = /life|death|love|hope|struggle|family|person|human|someone|create|made|artist|imagine|feel/i;
  const hasHumanConnection = humanPatterns.test(script);
  if (!hasHumanConnection) {
    issues.push("Missing human connection");
  }
  
  // ==========================================================================
  // CHECK: SHORT SENTENCES (max 15 words per sentence)
  // ==========================================================================
  const longSentences = sentences.filter(s => s.trim().split(/\s+/).length > 15);
  const shortSentences = longSentences.length === 0;
  if (!shortSentences) {
    issues.push(`${longSentences.length} sentence(s) exceed 15 words — must use short, punchy sentences`);
  }
  
  // Story-first AND natural tone are CRITICAL — if either fails, the script fails
  const isValid = isStoryFirst && isNatural && issues.length <= 1;
  
  return {
    isValid,
    isStoryFirst,
    hasSpatialLanguage,
    hasVividDetail,
    hasHumanConnection,
    shortSentences,
    isNatural,
    textbookScore: textbookCheck.score,
    issues,
  };
}

/**
 * Validate all scripts in a tour
 */
export function validateTourScripts(tour: ScriptedTour): {
  isValid: boolean;
  isStoryFirst: boolean;
  /** True when the tour has a proper orientation before the first object */
  isOrientationFirst: boolean;
  stopValidations: { stopTitle: string; validation: ScriptValidation }[];
  overallIssues: string[];
} {
  const stopValidations: { stopTitle: string; validation: ScriptValidation }[] = [];
  const overallIssues: string[] = [];
  let storyFirstCount = 0;

  // ════════════════════════════════════════════════════════════════════════
  // CHECK: ORIENTATION-FIRST (Critical — no tour begins with object commentary)
  // ════════════════════════════════════════════════════════════════════════
  let isOrientationFirst = true;

  // 1. Orientation script must exist and be non-trivial (≥ 20 words)
  const orientationWords = (tour.orientationPlainText || "").trim().split(/\s+/).length;
  if (!tour.orientationScriptSSML || orientationWords < 20) {
    isOrientationFirst = false;
    overallIssues.push(
      `ORIENTATION MISSING: Tour has no orientation step (${orientationWords} words found, minimum 20).  ` +
      `No tour may begin with object commentary.`,
    );
  }

  // 2. The orientation must NOT name any object titles from the first stop
  if (tour.stops.length > 0 && tour.orientationPlainText) {
    const firstTitle = tour.stops[0].exhibit.title.toLowerCase();
    const orientationLower = tour.orientationPlainText.toLowerCase();
    if (firstTitle.length > 3 && orientationLower.includes(firstTitle)) {
      isOrientationFirst = false;
      overallIssues.push(
        `ORIENTATION CONTAINS OBJECT: Orientation mentions "${tour.stops[0].exhibit.title}" — ` +
        `this is object commentary, not orientation.`,
      );
    }
  }
  
  for (const stop of tour.stops) {
    const validation = validateStopScript(
      stop.guideScriptPlainText, 
      tour.language,
      stop.exhibit.title
    );
    stopValidations.push({
      stopTitle: stop.exhibit.title,
      validation,
    });
    
    if (validation.isStoryFirst) {
      storyFirstCount++;
    }
    
    if (!validation.isValid) {
      overallIssues.push(`Stop "${stop.exhibit.title}": ${validation.issues.join(", ")}`);
    }
  }
  
  const validStops = stopValidations.filter(v => v.validation.isValid).length;
  const isStoryFirst = storyFirstCount === tour.stops.length;
  
  // ALL stops must be story-first for overall story-first compliance
  if (!isStoryFirst) {
    const failedStops = stopValidations.filter(v => !v.validation.isStoryFirst);
    overallIssues.unshift(
      `STORY-FIRST VIOLATION: ${failedStops.length}/${tour.stops.length} stops start with object, not story`
    );
  }
  
  // 80% must pass overall validation, AND all must be story-first,
  // AND orientation must come first.
  const isValid =
    validStops >= Math.ceil(tour.stops.length * 0.8) &&
    isStoryFirst &&
    isOrientationFirst;
  
  if (validStops < Math.ceil(tour.stops.length * 0.8)) {
    overallIssues.unshift(`Only ${validStops}/${tour.stops.length} stops passed validation`);
  }
  
  return {
    isValid,
    isStoryFirst,
    isOrientationFirst,
    stopValidations,
    overallIssues,
  };
}

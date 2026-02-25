import type { Language } from "../i18n/languages";
/**
 * =============================================================================
 * MULTILINGUAL NARRATION SYSTEM - Types
 * =============================================================================
 * 
 * Separates content intent from language rendering.
 * Preserves personality, pacing, and emotion across languages.
 * 
 * Key principle: Do NOT translate literally — ADAPT.
 */

// =============================================================================
// SUPPORTED LANGUAGES
// =============================================================================

export type SupportedLanguage = Language;

export interface LanguageConfig {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  direction: "ltr" | "rtl";
  /** TTS voice preferences for this language */
  voicePreferences: {
    preferredGender: "male" | "female" | "neutral";
    speakingRateDefault: number; // 0.8-1.2
    pitchDefault: number; // -20 to +20
  };
  /** Cultural adaptation notes */
  culturalNotes: string[];
}

export const LANGUAGE_CONFIGS: Record<SupportedLanguage, LanguageConfig> = {
  en: {
    code: "en",
    name: "English",
    nativeName: "English",
    direction: "ltr",
    voicePreferences: { preferredGender: "neutral", speakingRateDefault: 1.0, pitchDefault: 0 },
    culturalNotes: ["Direct style", "Comfortable with humor", "Values efficiency"],
  },
  es: {
    code: "es",
    name: "Spanish",
    nativeName: "Español",
    direction: "ltr",
    voicePreferences: { preferredGender: "neutral", speakingRateDefault: 0.95, pitchDefault: 0 },
    culturalNotes: ["Warmer tone", "More elaborate phrasing", "Emotional expression valued"],
  },
  he: {
    code: "he",
    name: "Hebrew",
    nativeName: "עברית",
    direction: "rtl",
    voicePreferences: { preferredGender: "neutral", speakingRateDefault: 0.9, pitchDefault: 0 },
    culturalNotes: ["Direct but warm", "Questions as engagement", "Historical connection"],
  },
  fr: {
    code: "fr",
    name: "French",
    nativeName: "Français",
    direction: "ltr",
    voicePreferences: { preferredGender: "neutral", speakingRateDefault: 0.95, pitchDefault: 0 },
    culturalNotes: ["Elegant phrasing", "Art appreciation assumed", "Subtle humor"],
  },
  de: {
    code: "de",
    name: "German",
    nativeName: "Deutsch",
    direction: "ltr",
    voicePreferences: { preferredGender: "neutral", speakingRateDefault: 0.95, pitchDefault: 0 },
    culturalNotes: ["Precision valued", "Depth appreciated", "Structure important"],
  },
  zh: {
    code: "zh",
    name: "Chinese",
    nativeName: "中文",
    direction: "ltr",
    voicePreferences: { preferredGender: "neutral", speakingRateDefault: 0.9, pitchDefault: 0 },
    culturalNotes: ["Poetic references appreciated", "Historical context valued", "Indirect guidance"],
  },
  ja: {
    code: "ja",
    name: "Japanese",
    nativeName: "日本語",
    direction: "ltr",
    voicePreferences: { preferredGender: "neutral", speakingRateDefault: 0.9, pitchDefault: 0 },
    culturalNotes: ["Politeness essential", "Subtle suggestion", "Seasonal references"],
  },
  ar: {
    code: "ar",
    name: "Arabic",
    nativeName: "العربية",
    direction: "rtl",
    voicePreferences: { preferredGender: "neutral", speakingRateDefault: 0.9, pitchDefault: 0 },
    culturalNotes: ["Eloquence valued", "Hospitality tone", "Rich metaphors"],
  },
};

// =============================================================================
// NARRATION INTENT - Language-agnostic content
// =============================================================================

/**
 * A narration "beat" - a single unit of storytelling intent.
 * This is what we want to SAY, not how we say it.
 */
export interface NarrationBeat {
  /** Unique identifier */
  id: string;
  /** Type of beat */
  type: BeatType;
  /** The core intent/meaning (language-agnostic) */
  intent: string;
  /** Emotional tone for this beat */
  emotion: EmotionMarker;
  /** Pacing for this beat */
  pacing: PacingMarker;
  /** Optional: specific details that must be preserved */
  preservedDetails?: PreservedDetail[];
  /** Optional: cultural adaptation hints */
  adaptationHints?: AdaptationHint[];
}

export type BeatType =
  | "hook"           // Story opener, question, tension
  | "context"        // Historical/cultural background
  | "observation"    // What to look at
  | "insight"        // Deeper meaning
  | "connection"     // Link to theme or previous stop
  | "transition"     // Moving to next topic
  | "invitation"     // Inviting closer look or reflection
  | "revelation"     // The "aha" moment
  | "reflection"     // Contemplative pause
  | "closing";       // Wrapping up

export type EmotionMarker =
  | "wonder"         // Awe, amazement
  | "curiosity"      // Questioning, exploring
  | "warmth"         // Friendly, welcoming
  | "contemplation"  // Thoughtful, quiet
  | "excitement"     // Energy, discovery
  | "reverence"      // Respect, solemnity
  | "playfulness"    // Light, humorous
  | "intimacy"       // Personal, confiding
  | "tension"        // Drama, conflict
  | "peace";         // Calm, resolution

export type PacingMarker =
  | "quick"          // Energetic, flowing
  | "normal"         // Conversational
  | "measured"       // Deliberate, clear
  | "slow"           // Contemplative
  | "pause_before"   // Silence before this beat
  | "pause_after"    // Silence after this beat
  | "dramatic_pause"; // Long pause for effect

export interface PreservedDetail {
  /** The detail that must be preserved */
  value: string;
  /** Type of detail */
  type: "name" | "date" | "number" | "title" | "place" | "quote";
  /** How to pronounce in each language (if non-obvious) */
  pronunciations?: Partial<Record<SupportedLanguage, string>>;
}

export interface AdaptationHint {
  /** The cultural concept */
  concept: string;
  /** How to adapt for different cultures */
  adaptations: Partial<Record<SupportedLanguage, string>>;
}

// =============================================================================
// NARRATION SCRIPT - Complete stop narration
// =============================================================================

/**
 * A complete narration for a stop, expressed as a sequence of beats.
 * This is the "source of truth" that gets adapted to each language.
 */
export interface NarrationScript {
  /** Stop ID */
  stopId: string;
  /** Version for cache invalidation */
  version: string;
  /** Ordered sequence of beats */
  beats: NarrationBeat[];
  /** Overall emotional arc */
  emotionalArc: EmotionMarker[];
  /** Guide personality traits to express */
  personalityTraits: PersonalityTrait[];
  /** Target duration in seconds */
  targetDurationSeconds: number;
}

export type PersonalityTrait =
  | "knowledgeable"   // Knows the subject deeply
  | "curious"         // Still learning, discovering
  | "warm"            // Friendly, approachable
  | "witty"           // Subtle humor
  | "poetic"          // Lyrical, beautiful language
  | "direct"          // Gets to the point
  | "storyteller"     // Narrative focus
  | "mentor";         // Teaching, guiding

// =============================================================================
// RENDERED NARRATION - Language-specific output
// =============================================================================

/**
 * A narration rendered for a specific language.
 * This is what actually gets spoken.
 */
export interface RenderedNarration {
  /** Stop ID */
  stopId: string;
  /** Language code */
  language: SupportedLanguage;
  /** Source script version */
  sourceVersion: string;
  /** Plain text (for display) */
  plainText: string;
  /** SSML with full prosody (for TTS) */
  ssml: string;
  /** Estimated duration in seconds */
  estimatedDurationSeconds: number;
  /** Breakdown by beat (for debugging) */
  beatTexts: { beatId: string; text: string }[];
}

// =============================================================================
// PRONUNCIATION RULES
// =============================================================================

export interface PronunciationRule {
  /** The word/phrase to match */
  match: string;
  /** Match type */
  matchType: "exact" | "prefix" | "suffix" | "contains" | "regex";
  /** Language this rule applies to */
  language: SupportedLanguage;
  /** How to pronounce (IPA or phonetic spelling) */
  pronunciation: string;
  /** Optional: SSML phoneme element */
  ssmlPhoneme?: string;
  /** Category for organization */
  category: "artist" | "museum" | "artwork" | "place" | "term" | "name";
}

// =============================================================================
// ADAPTATION STRATEGIES
// =============================================================================

export interface AdaptationStrategy {
  /** Strategy name */
  name: string;
  /** When to use this strategy */
  trigger: {
    beatType?: BeatType;
    emotion?: EmotionMarker;
    targetLanguage?: SupportedLanguage;
  };
  /** How to adapt */
  transform: {
    /** Adjust sentence structure */
    sentenceStyle?: "shorter" | "longer" | "more_formal" | "less_formal";
    /** Adjust emotional intensity */
    emotionIntensity?: "increase" | "decrease" | "maintain";
    /** Add cultural context */
    addContext?: string;
    /** Use specific phrasing patterns */
    phrasingPattern?: string;
  };
}

// =============================================================================
// NARRATION RENDERER INTERFACE
// =============================================================================

export interface INarrationRenderer {
  /**
   * Render a narration script to a specific language
   */
  render(
    script: NarrationScript,
    language: SupportedLanguage,
    options?: RenderOptions
  ): Promise<RenderedNarration>;
  
  /**
   * Get pronunciation rules for a language
   */
  getPronunciationRules(language: SupportedLanguage): PronunciationRule[];
  
  /**
   * Add a custom pronunciation rule
   */
  addPronunciationRule(rule: PronunciationRule): void;
  
  /**
   * Validate a rendered narration
   */
  validate(narration: RenderedNarration): ValidationResult;
}

export interface RenderOptions {
  /** Guide character (affects phrasing) */
  guideCharacter?: "warm" | "professional" | "storyteller" | "energetic";
  /** Speaking rate multiplier */
  speakingRate?: number;
  /** Include pronunciation hints in SSML */
  includePronunciationHints?: boolean;
  /** Force re-render even if cached */
  forceRefresh?: boolean;
}

export interface ValidationResult {
  valid: boolean;
  issues: {
    severity: "error" | "warning";
    message: string;
    beatId?: string;
  }[];
}

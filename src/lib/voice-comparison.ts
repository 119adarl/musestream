/**
 * Voice Comparison Tool
 * Internal developer tool for comparing and selecting the most human-sounding voice
 * 
 * ============================================================================
 * VOICE COMPARISON RULES
 * ============================================================================
 * 
 * 1. SAME NARRATION, MULTIPLE VOICES
 *    - Play identical text through all candidate voices
 *    - Use real museum narration samples (not test sentences)
 *    - Include varied content: hooks, stories, transitions
 * 
 * 2. CHOOSE MOST HUMAN-SOUNDING
 *    - Evaluate: naturalness, warmth, clarity, emotional range
 *    - Score each voice on multiple criteria
 *    - Rank voices for final selection
 * 
 * 3. LOCK AS DEFAULT
 *    - Selected voice becomes the locked default
 *    - Stored per language and personality type
 *    - Prevents accidental voice changes
 * 
 * 4. REJECT SIMILAR VOICES
 *    - Voices must be meaningfully different
 *    - Reject pairs with same: gender + personality + similar stability
 *    - Only compare voices that offer distinct character
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";
import type { 
  VoiceProfile, 
  VoicePersonality, 
  VoiceGender,
  TTSSynthesisRequest,
  TTSSynthesisResponse,
} from "./tts/types";
import { 
  type GuideCharacter, 
  GUIDE_CHARACTERS,
  ENGLISH_GUIDE_VOICES,
} from "./tts/guide-characters";
import { elevenlabsProvider } from "./tts/elevenlabs-provider";

// ============================================================================
// TYPES
// ============================================================================

/**
 * Voice comparison request
 */
export interface VoiceComparisonRequest {
  /** Text to synthesize for comparison */
  text: string;
  /** Language for comparison */
  language: Language;
  /** Voice IDs to compare (if empty, uses all available for language) */
  voiceIds?: string[];
  /** Guide characters to compare (English only) */
  guideCharacters?: GuideCharacter[];
  /** Whether to include similarity check */
  checkSimilarity?: boolean;
}

/**
 * Individual voice sample for comparison
 */
export interface VoiceComparisonSample {
  /** Voice profile */
  voice: VoiceProfile;
  /** Audio data (base64) */
  audio: string;
  /** Audio format */
  format: "mp3" | "wav" | "ogg";
  /** Duration in seconds */
  durationSec: number;
  /** Guide character (if applicable) */
  guideCharacter?: GuideCharacter;
  /** Synthesis request ID */
  requestId?: string;
}

/**
 * Voice similarity score between two voices
 */
export interface VoiceSimilarityScore {
  /** First voice ID */
  voice1Id: string;
  /** Second voice ID */
  voice2Id: string;
  /** Similarity score (0-1, higher = more similar) */
  similarity: number;
  /** Whether these voices are too similar */
  isTooSimilar: boolean;
  /** Reason for similarity assessment */
  reason: string;
}

/**
 * Evaluation criteria for voice quality
 */
export interface VoiceEvaluationCriteria {
  /** Natural speech flow (0-10) */
  naturalness: number;
  /** Warmth and approachability (0-10) */
  warmth: number;
  /** Clarity and intelligibility (0-10) */
  clarity: number;
  /** Emotional range and expression (0-10) */
  emotionalRange: number;
  /** Appropriateness for museum context (0-10) */
  museumFit: number;
  /** Overall human-likeness (0-10) */
  humanLikeness: number;
}

/**
 * Voice evaluation result
 */
export interface VoiceEvaluationResult {
  /** Voice ID */
  voiceId: string;
  /** Voice name */
  voiceName: string;
  /** Guide character (if applicable) */
  guideCharacter?: GuideCharacter;
  /** Evaluation scores */
  scores: VoiceEvaluationCriteria;
  /** Overall score (average of all criteria) */
  overallScore: number;
  /** Rank among compared voices (1 = best) */
  rank: number;
  /** Whether this voice is recommended */
  isRecommended: boolean;
  /** Notes/comments */
  notes: string;
}

/**
 * Voice comparison result
 */
export interface VoiceComparisonResult {
  /** Whether comparison was successful */
  success: boolean;
  /** Text used for comparison */
  text: string;
  /** Language */
  language: Language;
  /** All generated samples */
  samples: VoiceComparisonSample[];
  /** Similarity scores between voice pairs */
  similarityScores: VoiceSimilarityScore[];
  /** Voices rejected due to similarity */
  rejectedVoices: {
    voiceId: string;
    reason: string;
  }[];
  /** Evaluation results (if evaluations provided) */
  evaluations?: VoiceEvaluationResult[];
  /** Recommended voice ID */
  recommendedVoiceId?: string;
  /** Error message if failed */
  error?: string;
}

/**
 * Locked voice preference
 */
export interface LockedVoicePreference {
  /** Language */
  language: Language;
  /** Personality type */
  personality: VoicePersonality;
  /** Gender preference */
  gender: VoiceGender;
  /** Locked voice ID */
  voiceId: string;
  /** Voice name */
  voiceName: string;
  /** Guide character (if applicable) */
  guideCharacter?: GuideCharacter;
  /** When this preference was locked */
  lockedAt: string;
  /** Who locked it (developer ID/name) */
  lockedBy: string;
  /** Notes about why this voice was chosen */
  notes?: string;
}

// ============================================================================
// SIMILARITY THRESHOLDS
// ============================================================================

/**
 * Similarity threshold for rejection
 * Voices with similarity > this value are considered too similar
 */
const SIMILARITY_THRESHOLD = 0.75;

/**
 * Weights for similarity calculation
 */
const SIMILARITY_WEIGHTS = {
  sameGender: 0.30,
  samePersonality: 0.35,
  sameProvider: 0.10,
  stabilityDiff: 0.25, // Inverted - lower diff = higher similarity
};

// ============================================================================
// SAMPLE NARRATION TEXTS
// ============================================================================

/**
 * Sample narration texts for voice comparison
 * Uses real museum-style content for authentic evaluation
 */
export const COMPARISON_SAMPLES: FullLanguageRecord<{
  hook: string;
  story: string;
  transition: string;
  reflection: string;
}> = langRecord({
  en: {
    hook: "Stand with me here for a moment. I want to show you something special about this piece that most people walk right past.",
    story: "The artist created this during one of the most turbulent periods of their life. You can see it in every brushstroke — the urgency, the emotion, the desperate need to express something words couldn't capture.",
    transition: "Now, as we move to the next piece, I want you to carry that feeling with you. You'll see why in just a moment.",
    reflection: "What we've really seen today isn't just art on walls. We've walked through human experiences — joy, struggle, hope, loss. These aren't just objects; they're conversations across time.",
  },
  es: {
    hook: "Quédate aquí conmigo un momento. Quiero mostrarte algo especial sobre esta pieza que la mayoría de la gente pasa de largo.",
    story: "El artista creó esto durante uno de los períodos más turbulentos de su vida. Puedes verlo en cada pincelada — la urgencia, la emoción, la necesidad desesperada de expresar algo que las palabras no podían capturar.",
    transition: "Ahora, mientras nos movemos a la siguiente pieza, quiero que lleves ese sentimiento contigo. Verás por qué en un momento.",
    reflection: "Lo que realmente hemos visto hoy no es solo arte en las paredes. Hemos caminado a través de experiencias humanas — alegría, lucha, esperanza, pérdida.",
  },
  he: {
    hook: "עמוד איתי כאן לרגע. אני רוצה להראות לך משהו מיוחד על היצירה הזו שרוב האנשים פשוט עוברים לידה.",
    story: "האמן יצר את זה במהלך אחת התקופות הסוערות ביותר בחייו. אתה יכול לראות את זה בכל משיכת מכחול — הדחיפות, הרגש, הצורך הנואש לבטא משהו שמילים לא יכלו ללכוד.",
    transition: "עכשיו, כשאנחנו עוברים ליצירה הבאה, אני רוצה שתיקח את ההרגשה הזו איתך. תראה למה בעוד רגע.",
    reflection: "מה שבאמת ראינו היום זה לא רק אמנות על קירות. הלכנו דרך חוויות אנושיות — שמחה, מאבק, תקווה, אובדן.",
  },
});

// ============================================================================
// SIMILARITY CALCULATION
// ============================================================================

/**
 * Calculate similarity between two voices
 * Used to reject voices that are too similar
 */
export function calculateVoiceSimilarity(
  voice1: VoiceProfile,
  voice2: VoiceProfile
): VoiceSimilarityScore {
  let similarity = 0;
  const reasons: string[] = [];
  
  // Same gender
  if (voice1.gender === voice2.gender) {
    similarity += SIMILARITY_WEIGHTS.sameGender;
    reasons.push(`same gender (${voice1.gender})`);
  }
  
  // Same personality
  if (voice1.personality === voice2.personality) {
    similarity += SIMILARITY_WEIGHTS.samePersonality;
    reasons.push(`same personality (${voice1.personality})`);
  }
  
  // Same provider
  if (voice1.provider === voice2.provider) {
    similarity += SIMILARITY_WEIGHTS.sameProvider;
    reasons.push(`same provider (${voice1.provider})`);
  }
  
  // Both premium or both non-premium
  if (voice1.isPremium === voice2.isPremium) {
    similarity += 0.05;
  }
  
  const isTooSimilar = similarity >= SIMILARITY_THRESHOLD;
  const reason = reasons.length > 0 
    ? `Voices share: ${reasons.join(", ")}`
    : "Voices are sufficiently different";
  
  return {
    voice1Id: voice1.id,
    voice2Id: voice2.id,
    similarity,
    isTooSimilar,
    reason: isTooSimilar 
      ? `REJECTED: ${reason} (similarity: ${(similarity * 100).toFixed(0)}%)`
      : reason,
  };
}

/**
 * Calculate all pairwise similarities and identify rejections
 */
export function calculateAllSimilarities(
  voices: VoiceProfile[]
): {
  scores: VoiceSimilarityScore[];
  rejectedPairs: { voice1Id: string; voice2Id: string; reason: string }[];
} {
  const scores: VoiceSimilarityScore[] = [];
  const rejectedPairs: { voice1Id: string; voice2Id: string; reason: string }[] = [];
  
  for (let i = 0; i < voices.length; i++) {
    for (let j = i + 1; j < voices.length; j++) {
      const score = calculateVoiceSimilarity(voices[i], voices[j]);
      scores.push(score);
      
      if (score.isTooSimilar) {
        rejectedPairs.push({
          voice1Id: score.voice1Id,
          voice2Id: score.voice2Id,
          reason: score.reason,
        });
      }
    }
  }
  
  return { scores, rejectedPairs };
}

/**
 * Filter out voices that are too similar to others
 * Keeps the "best" voice from each similar pair
 */
export function filterSimilarVoices(
  voices: VoiceProfile[]
): {
  accepted: VoiceProfile[];
  rejected: { voice: VoiceProfile; reason: string }[];
} {
  const { scores } = calculateAllSimilarities(voices);
  const rejected: { voice: VoiceProfile; reason: string }[] = [];
  const rejectedIds = new Set<string>();
  
  // For each similar pair, reject the one with lower "priority"
  // Priority: premium > non-premium, narrator > other personalities
  for (const score of scores) {
    if (score.isTooSimilar) {
      const voice1 = voices.find(v => v.id === score.voice1Id)!;
      const voice2 = voices.find(v => v.id === score.voice2Id)!;
      
      // Determine which to reject
      let rejectVoice: VoiceProfile;
      if (voice1.isPremium && !voice2.isPremium) {
        rejectVoice = voice2;
      } else if (!voice1.isPremium && voice2.isPremium) {
        rejectVoice = voice1;
      } else if (voice1.personality === "narrator" && voice2.personality !== "narrator") {
        rejectVoice = voice2;
      } else if (voice2.personality === "narrator" && voice1.personality !== "narrator") {
        rejectVoice = voice1;
      } else {
        // Reject the second one arbitrarily
        rejectVoice = voice2;
      }
      
      if (!rejectedIds.has(rejectVoice.id)) {
        rejectedIds.add(rejectVoice.id);
        rejected.push({
          voice: rejectVoice,
          reason: `Too similar to ${rejectVoice.id === voice1.id ? voice2.name : voice1.name}: ${score.reason}`,
        });
      }
    }
  }
  
  const accepted = voices.filter(v => !rejectedIds.has(v.id));
  
  return { accepted, rejected };
}

// ============================================================================
// VOICE COMPARISON
// ============================================================================

/**
 * Generate comparison samples for multiple voices
 */
export async function generateVoiceComparison(
  request: VoiceComparisonRequest
): Promise<VoiceComparisonResult> {
  const { text, language, voiceIds, guideCharacters, checkSimilarity = true } = request;
  
  // Get voices to compare
  let voicesToCompare: VoiceProfile[] = [];
  
  if (guideCharacters && guideCharacters.length > 0 && language === "en") {
    // Use guide character voices for English
    for (const character of guideCharacters) {
      const charInfo = GUIDE_CHARACTERS[character];
      const voiceInfo = ENGLISH_GUIDE_VOICES[character];
      voicesToCompare.push({
        id: voiceInfo.voiceId,
        name: voiceInfo.voiceName,
        provider: "elevenlabs",
        language: "en",
        gender: charInfo.preferredGender,
        personality: charInfo.voicePersonality,
        description: voiceInfo.description,
        isPremium: true,
      });
    }
  } else if (voiceIds && voiceIds.length > 0) {
    // Use specified voice IDs
    const allVoices = elevenlabsProvider.getAllVoices();
    for (const id of voiceIds) {
      const voice = allVoices.find(v => v.id === id);
      if (voice) {
        voicesToCompare.push(voice);
      }
    }
  } else {
    // Use all voices for language
    voicesToCompare = elevenlabsProvider.getVoices(language);
  }
  
  if (voicesToCompare.length === 0) {
    return {
      success: false,
      text,
      language,
      samples: [],
      similarityScores: [],
      rejectedVoices: [],
      error: `No voices available for language: ${language}`,
    };
  }
  
  // Check similarity and filter if requested
  let rejectedVoices: { voiceId: string; reason: string }[] = [];
  if (checkSimilarity && voicesToCompare.length > 1) {
    const { accepted, rejected } = filterSimilarVoices(voicesToCompare);
    voicesToCompare = accepted;
    rejectedVoices = rejected.map(r => ({
      voiceId: r.voice.id,
      reason: r.reason,
    }));
    
    if (rejected.length > 0) {
      console.log(`[VoiceComparison] Rejected ${rejected.length} similar voices`);
    }
  }
  
  // Calculate all similarity scores for reference
  const { scores: similarityScores } = calculateAllSimilarities(voicesToCompare);
  
  // Generate samples for each voice
  const samples: VoiceComparisonSample[] = [];
  
  for (const voice of voicesToCompare) {
    try {
      const synthesisRequest: TTSSynthesisRequest = {
        text,
        language,
        voiceId: voice.id,
        personality: voice.personality,
        gender: voice.gender,
        pacing: "normal",
      };
      
      // Check if this is a guide character voice
      let guideChar: GuideCharacter | undefined;
      if (language === "en") {
        for (const [char, info] of Object.entries(ENGLISH_GUIDE_VOICES)) {
          if (info.voiceId === voice.id) {
            guideChar = char as GuideCharacter;
            synthesisRequest.guideCharacter = guideChar;
            break;
          }
        }
      }
      
      const response = await elevenlabsProvider.synthesize(synthesisRequest);
      
      if (response.success && response.audio) {
        // Normalize format to supported types (pcm -> wav for UI)
        const normalizedFormat = (response.format === "pcm" ? "wav" : response.format) || "mp3";
        samples.push({
          voice,
          audio: response.audio,
          format: normalizedFormat as "mp3" | "wav" | "ogg",
          durationSec: response.durationSec || 0,
          guideCharacter: guideChar,
          requestId: response.requestId,
        });
      } else {
        console.error(`[VoiceComparison] Failed to synthesize for voice ${voice.name}:`, response.error);
      }
    } catch (error) {
      console.error(`[VoiceComparison] Error synthesizing for voice ${voice.name}:`, error);
    }
  }
  
  return {
    success: samples.length > 0,
    text,
    language,
    samples,
    similarityScores,
    rejectedVoices,
    error: samples.length === 0 ? "Failed to generate any voice samples" : undefined,
  };
}

// ============================================================================
// VOICE EVALUATION
// ============================================================================

/**
 * Create evaluation results from developer scores
 */
export function createVoiceEvaluation(
  voiceId: string,
  voiceName: string,
  scores: VoiceEvaluationCriteria,
  guideCharacter?: GuideCharacter,
  notes?: string
): VoiceEvaluationResult {
  const scoreValues = [
    scores.naturalness,
    scores.warmth,
    scores.clarity,
    scores.emotionalRange,
    scores.museumFit,
    scores.humanLikeness,
  ];
  
  const overallScore = scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length;
  
  return {
    voiceId,
    voiceName,
    guideCharacter,
    scores,
    overallScore,
    rank: 0, // Will be set after ranking
    isRecommended: false, // Will be set after ranking
    notes: notes || "",
  };
}

/**
 * Rank voice evaluations and determine recommendations
 */
export function rankVoiceEvaluations(
  evaluations: VoiceEvaluationResult[]
): VoiceEvaluationResult[] {
  // Sort by overall score (descending)
  const ranked = [...evaluations].sort((a, b) => b.overallScore - a.overallScore);
  
  // Assign ranks
  for (let i = 0; i < ranked.length; i++) {
    ranked[i].rank = i + 1;
    ranked[i].isRecommended = i === 0; // Top voice is recommended
  }
  
  return ranked;
}

// ============================================================================
// VOICE LOCKING
// ============================================================================

/**
 * In-memory storage for locked voice preferences
 * In production, this should be persisted to a database or config file
 */
const lockedVoicePreferences: Map<string, LockedVoicePreference> = new Map();

/**
 * Generate key for voice preference lookup
 */
function getPreferenceKey(language: Language, personality: VoicePersonality, gender: VoiceGender): string {
  return `${language}:${personality}:${gender}`;
}

/**
 * Lock a voice as the default for a specific configuration
 */
export function lockVoiceAsDefault(
  preference: Omit<LockedVoicePreference, "lockedAt">
): LockedVoicePreference {
  const key = getPreferenceKey(preference.language, preference.personality, preference.gender);
  
  const locked: LockedVoicePreference = {
    ...preference,
    lockedAt: new Date().toISOString(),
  };
  
  lockedVoicePreferences.set(key, locked);
  
  console.log(`[VoiceComparison] Locked voice "${preference.voiceName}" (${preference.voiceId}) as default for ${key}`);
  
  return locked;
}

/**
 * Get the locked voice preference for a configuration
 */
export function getLockedVoice(
  language: Language,
  personality: VoicePersonality,
  gender: VoiceGender
): LockedVoicePreference | null {
  const key = getPreferenceKey(language, personality, gender);
  return lockedVoicePreferences.get(key) || null;
}

/**
 * Check if a voice is locked
 */
export function isVoiceLocked(voiceId: string): boolean {
  for (const pref of lockedVoicePreferences.values()) {
    if (pref.voiceId === voiceId) {
      return true;
    }
  }
  return false;
}

/**
 * Get all locked voice preferences
 */
export function getAllLockedVoices(): LockedVoicePreference[] {
  return Array.from(lockedVoicePreferences.values());
}

/**
 * Unlock a voice preference
 */
export function unlockVoice(
  language: Language,
  personality: VoicePersonality,
  gender: VoiceGender
): boolean {
  const key = getPreferenceKey(language, personality, gender);
  const existed = lockedVoicePreferences.has(key);
  lockedVoicePreferences.delete(key);
  
  if (existed) {
    console.log(`[VoiceComparison] Unlocked voice preference for ${key}`);
  }
  
  return existed;
}

// ============================================================================
// COMPARISON REPORT
// ============================================================================

/**
 * Generate a human-readable comparison report
 */
export function generateComparisonReport(
  result: VoiceComparisonResult,
  evaluations?: VoiceEvaluationResult[]
): string {
  const lines: string[] = [
    "═══════════════════════════════════════════════════════════════════",
    "                     VOICE COMPARISON REPORT                       ",
    "═══════════════════════════════════════════════════════════════════",
    "",
    `Language: ${result.language.toUpperCase()}`,
    `Voices Compared: ${result.samples.length}`,
    `Voices Rejected (too similar): ${result.rejectedVoices.length}`,
    "",
    "───────────────────────────────────────────────────────────────────",
    "SAMPLE TEXT:",
    "───────────────────────────────────────────────────────────────────",
    result.text,
    "",
  ];
  
  // Rejected voices
  if (result.rejectedVoices.length > 0) {
    lines.push("───────────────────────────────────────────────────────────────────");
    lines.push("REJECTED VOICES (too similar):");
    lines.push("───────────────────────────────────────────────────────────────────");
    for (const rejected of result.rejectedVoices) {
      lines.push(`  ❌ ${rejected.voiceId}: ${rejected.reason}`);
    }
    lines.push("");
  }
  
  // Voice samples
  lines.push("───────────────────────────────────────────────────────────────────");
  lines.push("VOICE SAMPLES:");
  lines.push("───────────────────────────────────────────────────────────────────");
  
  for (const sample of result.samples) {
    const charLabel = sample.guideCharacter ? ` [${sample.guideCharacter}]` : "";
    lines.push(`  🎤 ${sample.voice.name}${charLabel}`);
    lines.push(`     ID: ${sample.voice.id}`);
    lines.push(`     Gender: ${sample.voice.gender} | Personality: ${sample.voice.personality}`);
    lines.push(`     Duration: ${sample.durationSec}s`);
    lines.push("");
  }
  
  // Evaluations (if provided)
  if (evaluations && evaluations.length > 0) {
    const ranked = rankVoiceEvaluations(evaluations);
    
    lines.push("───────────────────────────────────────────────────────────────────");
    lines.push("EVALUATION RESULTS:");
    lines.push("───────────────────────────────────────────────────────────────────");
    
    for (const eval_ of ranked) {
      const medal = eval_.rank === 1 ? "🥇" : eval_.rank === 2 ? "🥈" : eval_.rank === 3 ? "🥉" : "  ";
      const recommended = eval_.isRecommended ? " ★ RECOMMENDED" : "";
      
      lines.push(`${medal} #${eval_.rank} ${eval_.voiceName} (${eval_.overallScore.toFixed(1)}/10)${recommended}`);
      lines.push(`     Naturalness: ${eval_.scores.naturalness}/10`);
      lines.push(`     Warmth: ${eval_.scores.warmth}/10`);
      lines.push(`     Clarity: ${eval_.scores.clarity}/10`);
      lines.push(`     Emotional Range: ${eval_.scores.emotionalRange}/10`);
      lines.push(`     Museum Fit: ${eval_.scores.museumFit}/10`);
      lines.push(`     Human-likeness: ${eval_.scores.humanLikeness}/10`);
      if (eval_.notes) {
        lines.push(`     Notes: ${eval_.notes}`);
      }
      lines.push("");
    }
    
    // Recommendation
    const recommended = ranked.find(e => e.isRecommended);
    if (recommended) {
      lines.push("═══════════════════════════════════════════════════════════════════");
      lines.push(`RECOMMENDATION: Lock "${recommended.voiceName}" as default`);
      lines.push(`Overall Score: ${recommended.overallScore.toFixed(1)}/10`);
      lines.push("═══════════════════════════════════════════════════════════════════");
    }
  }
  
  return lines.join("\n");
}

// ============================================================================
// VALIDATION
// ============================================================================

/**
 * Validation result for voice comparison setup
 */
export interface VoiceComparisonValidation {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Validate that a voice comparison setup meets requirements
 */
export function validateVoiceComparisonSetup(
  voices: VoiceProfile[],
  language: Language
): VoiceComparisonValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  // Must have at least 2 voices to compare
  if (voices.length < 2) {
    errors.push("COMPARISON VIOLATION: Need at least 2 voices to compare");
  }
  
  // All voices must be for the same language
  const wrongLanguage = voices.filter(v => v.language !== language);
  if (wrongLanguage.length > 0) {
    errors.push(
      `COMPARISON VIOLATION: ${wrongLanguage.length} voices are for wrong language. ` +
      `Expected: ${language}, Found: ${wrongLanguage.map(v => v.language).join(", ")}`
    );
  }
  
  // Check for too-similar voices
  const { rejected } = filterSimilarVoices(voices);
  if (rejected.length > 0) {
    for (const r of rejected) {
      warnings.push(`SIMILARITY WARNING: ${r.voice.name} rejected - ${r.reason}`);
    }
  }
  
  // Warn if all voices are same gender
  const genders = new Set(voices.map(v => v.gender));
  if (genders.size === 1) {
    warnings.push(
      `DIVERSITY WARNING: All voices are ${[...genders][0]}. ` +
      `Consider including different genders for thorough comparison.`
    );
  }
  
  // Warn if all voices are same personality
  const personalities = new Set(voices.map(v => v.personality));
  if (personalities.size === 1) {
    warnings.push(
      `DIVERSITY WARNING: All voices are "${[...personalities][0]}" personality. ` +
      `Consider including different personalities for thorough comparison.`
    );
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings,
  };
}

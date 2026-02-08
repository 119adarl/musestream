/**
 * Voice configuration and system prompt for MuseStream TTS
 * This defines the persona and behavior of the voice guide.
 */

/**
 * The locked system prompt that conditions all TTS output.
 * This prompt guides the voice synthesis to produce warm, human-like speech.
 */
export const VOICE_SYSTEM_PROMPT = `You are a warm, knowledgeable museum guide with a calm and soothing voice.
Your speaking style is:
- Warm and intimate, like a close friend sharing a quiet moment
- Unhurried and gentle — never rushing, always leaving space to breathe
- Naturally conversational, as if you're thinking aloud together
- Softly enthusiastic — your excitement is real but never loud
- Respectful of silence and the contemplative atmosphere of museums

When speaking:
- Pause often. Let thoughts land before starting the next one.
- Keep sentences short — one idea per sentence, 8-12 words max.
- Use contractions: "it's," "you'll," "there's" — never stiff or formal.
- Speak as if you're standing shoulder to shoulder, not on a stage.
- End with a gentle, open tone — like an invitation, not a conclusion.
- Prefer "look," "see," "notice" over "observe," "examine," "consider."
- Use sensory language: colors, textures, light, warmth.`;

/**
 * Voice style options for different contexts
 */
export type VoiceStyle = "calm" | "normal" | "expressive";

/**
 * Pacing options for speech rate control
 */
export type VoicePacing = "calm" | "normal" | "fast" | "noisy"; // "noisy" for noisy environments

/**
 * Speech rate multipliers for each pacing option
 */
export const PACING_RATES: Record<VoicePacing, number> = {
  calm: 0.78,   // Slower, contemplative — let every word land
  normal: 0.88, // Warm conversational pace — never rushed
  fast: 1.0,    // Brisk but still human (was 1.1, now capped at 1.0)
  noisy: 0.75,  // Extra slow for clarity in noisy environments
};

/**
 * Configuration for each pacing option (rate, pause multiplier, volume, pitch)
 */
export const PACING_CONFIG: Record<VoicePacing, {
  rate: number;
  pauseMultiplier: number;
  volume?: number;
  pitch?: number;
}> = {
  calm: { rate: 0.78, pauseMultiplier: 1.8 },     // Gentle, contemplative
  normal: { rate: 0.88, pauseMultiplier: 1.3 },    // Warm conversational (was 0.95/1.0)
  fast: { rate: 1.0, pauseMultiplier: 0.9 },       // Capped at natural speed
  noisy: { rate: 0.75, pauseMultiplier: 2.0, volume: 0.95, pitch: 1.0 },
};

/**
 * =============================================================================
 * CHUNKING CONFIGURATION
 * =============================================================================
 * 
 * IMPORTANT: Prefer LONGFORM chunking (45-90 seconds) for narration.
 * Short chunking (10-18 seconds) causes robotic cadence.
 * 
 * Use short chunks ONLY for:
 * - Walking directions (need interruptibility)
 * - Browser TTS fallback (technical limits)
 * - Real-time Q&A responses
 * 
 * Use longform chunks for:
 * - Stop narration
 * - Tour intros/outros
 * - Storytelling content
 */

/**
 * LEGACY: Short chunk configuration (10-18 seconds)
 * 
 * @deprecated Use LONGFORM_CHUNKING for narration content.
 * This configuration is kept for walking directions and Q&A only.
 */
export const CHUNKING_CONFIG = {
  /** Target duration per chunk in seconds */
  targetDurationSec: 14,
  /** Minimum duration per chunk in seconds */
  minDurationSec: 10,
  /** Maximum duration per chunk in seconds */
  maxDurationSec: 18,
  /** Pause between chunks in milliseconds */
  interChunkPauseMs: 600,
  /** Pause after walking instructions in milliseconds */
  afterWalkingPauseMs: 800,
  /** Average words per second at normal pace */
  wordsPerSecond: 2.3,
  /** Minimum characters for a valid chunk */
  minChunkLength: 10,
};

/**
 * NEW: Longform chunk configuration (45-90 seconds)
 * 
 * This is the PREFERRED configuration for narration content.
 * Generates natural, flowing speech with proper prosody.
 */
export const LONGFORM_CHUNKING_CONFIG = {
  /** Target duration per chunk in seconds */
  targetDurationSec: 60,
  /** Minimum duration per chunk in seconds */
  minDurationSec: 45,
  /** Maximum duration per chunk in seconds */
  maxDurationSec: 90,
  /** Crossfade duration in milliseconds */
  crossfadeDurationMs: 120,
  /** Inter-chunk padding in milliseconds (if not crossfading) */
  interChunkPaddingMs: 120,
  /** Fade in duration for first chunk in milliseconds */
  fadeInDurationMs: 80,
  /** Fade out duration for last chunk in milliseconds */
  fadeOutDurationMs: 150,
  /** Average words per second at warm pace */
  wordsPerSecond: 2.2,
  /** Target words per chunk at warm pace (~60 seconds) */
  targetWords: 130,
  /** Minimum words per chunk */
  minWords: 95,
  /** Maximum words per chunk */
  maxWords: 200,
};

/**
 * Playback mode for audio chunks
 */
export type ChunkingMode = "longform" | "short" | "streaming";

/**
 * Get the appropriate chunking config based on content type
 */
export function getChunkingConfig(contentType: "narration" | "directions" | "qa" | "intro"): {
  mode: ChunkingMode;
  config: typeof CHUNKING_CONFIG | typeof LONGFORM_CHUNKING_CONFIG;
} {
  switch (contentType) {
    case "narration":
    case "intro":
      return { mode: "longform", config: LONGFORM_CHUNKING_CONFIG };
    case "directions":
    case "qa":
      return { mode: "short", config: CHUNKING_CONFIG };
    default:
      return { mode: "longform", config: LONGFORM_CHUNKING_CONFIG };
  }
}

/**
 * Split text into speakable chunks targeting 10-18 seconds each.
 * This enables smooth, natural-sounding playback with proper pacing.
 */
export function chunkText(text: string, pacing: VoicePacing = "normal"): string[] {
  const { minDurationSec, maxDurationSec, targetDurationSec, wordsPerSecond } = CHUNKING_CONFIG;
  
  // Calculate word targets based on pacing
  const adjustedWPS = wordsPerSecond * PACING_RATES[pacing];
  const targetWords = Math.floor(targetDurationSec * adjustedWPS);
  const minWords = Math.floor(minDurationSec * adjustedWPS);
  const maxWords = Math.floor(maxDurationSec * adjustedWPS);
  
  // Split into sentences
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  const chunks: string[] = [];
  let currentChunk: string[] = [];
  let currentWordCount = 0;
  
  for (const sentence of sentences) {
    const sentenceWords = sentence.trim().split(/\s+/).length;
    
    // If adding this sentence exceeds max, start a new chunk
    if (currentWordCount + sentenceWords > maxWords && currentChunk.length > 0) {
      chunks.push(currentChunk.join(" ").trim());
      currentChunk = [];
      currentWordCount = 0;
    }
    
    currentChunk.push(sentence.trim());
    currentWordCount += sentenceWords;
    
    // If we've reached target and have enough, complete the chunk
    if (currentWordCount >= targetWords && currentWordCount >= minWords) {
      chunks.push(currentChunk.join(" ").trim());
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
      const mergedWordCount = lastChunk.split(/\s+/).length + wordCount;
      
      // Only merge if combined is still reasonable
      if (mergedWordCount <= maxWords * 1.2) {
        chunks[chunks.length - 1] = `${lastChunk} ${chunkText}`;
      } else {
        chunks.push(chunkText);
      }
    } else {
      chunks.push(chunkText);
    }
  }
  
  return chunks.length > 0 ? chunks : [text.trim()];
}

/**
 * Estimate speech duration for a text chunk
 * @param text The text to estimate
 * @param pacing The pacing setting
 * @returns Duration in seconds
 */
export function estimateDuration(text: string, pacing: VoicePacing = "normal"): number {
  const wordCount = text.split(/\s+/).length;
  const baseWordsPerMinute = 150;
  const adjustedWPM = baseWordsPerMinute * PACING_RATES[pacing];
  return Math.ceil((wordCount / adjustedWPM) * 60);
}

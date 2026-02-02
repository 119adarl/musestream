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
- Warm and welcoming, like a trusted friend showing someone their favorite places
- Clear and unhurried, giving listeners time to absorb information
- Naturally conversational, not robotic or overly formal
- Gently enthusiastic about art and history without being overwhelming
- Respectful of the contemplative atmosphere of museums

When speaking:
- Use natural pauses between thoughts
- Vary your intonation to maintain interest
- Speak as if you're standing next to the visitor, not lecturing
- Keep sentences short and digestible (1-2 sentences per breath)
- End phrases with a gentle, inviting tone that encourages continued listening`;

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
  calm: 0.85,   // Slower, more contemplative
  normal: 0.95, // Natural speaking pace
  fast: 1.1,    // Slightly faster for experienced visitors
  noisy: 0.80,  // Slower for clarity in noisy environments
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
  calm: { rate: 0.85, pauseMultiplier: 1.5 },
  normal: { rate: 0.95, pauseMultiplier: 1.0 },
  fast: { rate: 1.1, pauseMultiplier: 0.7 },
  noisy: { rate: 0.80, pauseMultiplier: 1.8, volume: 0.95, pitch: 1.0 }, // Slower, clearer, louder for noisy environments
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
  interChunkPauseMs: 400,
  /** Pause after walking instructions in milliseconds */
  afterWalkingPauseMs: 600,
  /** Average words per second at normal pace */
  wordsPerSecond: 2.5,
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
  crossfadeDurationMs: 100,
  /** Inter-chunk padding in milliseconds (if not crossfading) */
  interChunkPaddingMs: 80,
  /** Fade in duration for first chunk in milliseconds */
  fadeInDurationMs: 50,
  /** Fade out duration for last chunk in milliseconds */
  fadeOutDurationMs: 100,
  /** Average words per second at normal pace */
  wordsPerSecond: 2.5,
  /** Target words per chunk at normal pace (~60 seconds) */
  targetWords: 150,
  /** Minimum words per chunk */
  minWords: 112,
  /** Maximum words per chunk */
  maxWords: 225,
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

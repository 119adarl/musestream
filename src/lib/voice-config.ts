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
 * Configuration for speech chunking
 * Optimized for 10-18 second natural speech segments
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

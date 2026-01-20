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
export type VoicePacing = "calm" | "normal" | "fast";

/**
 * Speech rate multipliers for each pacing option
 */
export const PACING_RATES: Record<VoicePacing, number> = {
  calm: 0.85,   // Slower, more contemplative
  normal: 0.95, // Natural speaking pace
  fast: 1.1,    // Slightly faster for experienced visitors
};

/**
 * Configuration for speech chunking
 */
export const CHUNKING_CONFIG = {
  /** Maximum sentences per chunk */
  maxSentencesPerChunk: 2,
  /** Pause between chunks in milliseconds */
  interChunkPauseMs: 300,
  /** Minimum characters for a valid chunk */
  minChunkLength: 10,
};

/**
 * Split text into speakable chunks (1-2 sentences each)
 * This enables smooth, natural-sounding playback with proper pacing.
 */
export function chunkText(text: string): string[] {
  // Split by sentence-ending punctuation while preserving the punctuation
  const sentenceRegex = /([^.!?]+[.!?]+)\s*/g;
  const sentences: string[] = [];
  let match;

  while ((match = sentenceRegex.exec(text)) !== null) {
    sentences.push(match[1].trim());
  }

  // Handle any remaining text without sentence-ending punctuation
  const lastIndex = text.lastIndexOf(sentences[sentences.length - 1] || "");
  if (lastIndex >= 0) {
    const remainder = text.slice(lastIndex + (sentences[sentences.length - 1]?.length || 0)).trim();
    if (remainder.length >= CHUNKING_CONFIG.minChunkLength) {
      sentences.push(remainder);
    }
  }

  // If no sentences found, return the original text as a single chunk
  if (sentences.length === 0 && text.trim().length > 0) {
    return [text.trim()];
  }

  // Group sentences into chunks of 1-2 sentences
  const chunks: string[] = [];
  for (let i = 0; i < sentences.length; i += CHUNKING_CONFIG.maxSentencesPerChunk) {
    const chunk = sentences
      .slice(i, i + CHUNKING_CONFIG.maxSentencesPerChunk)
      .join(" ");
    if (chunk.length >= CHUNKING_CONFIG.minChunkLength) {
      chunks.push(chunk);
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

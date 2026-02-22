/**
 * =============================================================================
 * LONGFORM NARRATION CHUNKING
 * =============================================================================
 * 
 * Generate 45-90 second audio blocks for natural, flowing narration.
 * 
 * PHILOSOPHY:
 * - Stop generating audio per sentence (causes robotic cadence)
 * - Generate longer blocks that allow natural prosody to develop
 * - Chunk ONLY for streaming/playback stability
 * - Add crossfade or padding between chunks for smooth transitions
 * 
 * CHUNK SIZES:
 * - Target: 60 seconds (~150 words at normal pace)
 * - Minimum: 45 seconds (~112 words)
 * - Maximum: 90 seconds (~225 words)
 * 
 * CROSSFADE:
 * - Overlap audio at chunk boundaries
 * - Or add tiny padding (50-100ms) between chunks
 * - Ensures no jarring transitions
 */

import type { VoicePacing } from "../voice-config";

// =============================================================================
// CONFIGURATION
// =============================================================================

/**
 * Longform chunking configuration
 * 
 * These values are MUCH larger than the old sentence-based chunking.
 * We want TTS to generate long, flowing narration with natural prosody.
 */
export const LONGFORM_CHUNK_CONFIG = {
  /** Target duration per chunk in seconds */
  targetDurationSec: 60,
  
  /** Minimum duration per chunk in seconds */
  minDurationSec: 45,
  
  /** Maximum duration per chunk in seconds */
  maxDurationSec: 90,
  
  /** Average words per second at warm museum pace
   *  CADENCE FIX: Was 2.5 WPS which underestimated duration by ~12%.
   *  After prosody fixes (most rates 88-95%), actual WPS is ~2.1-2.3.
   *  2.2 WPS matches voice-config.ts and produces accurate estimates. */
  wordsPerSecond: 2.2,
  
  /** Words per minute at warm museum pace */
  wordsPerMinute: 132,
  
  /** Crossfade duration in milliseconds (for audio overlap) */
  crossfadeDurationMs: 100,
  
  /** Padding between chunks in milliseconds (if not crossfading) */
  interChunkPaddingMs: 80,
  
  /** Fade in duration for first chunk in milliseconds */
  fadeInDurationMs: 50,
  
  /** Fade out duration for last chunk in milliseconds */
  fadeOutDurationMs: 100,
};

/**
 * Calculate word targets based on pacing
 */
function getWordTargets(pacing: VoicePacing = "normal"): {
  targetWords: number;
  minWords: number;
  maxWords: number;
  wordsPerSecond: number;
} {
  const pacingMultipliers: Record<VoicePacing, number> = {
    calm: 0.85,
    normal: 1.0,
    fast: 1.15,
    noisy: 0.80,
  };
  
  const { targetDurationSec, minDurationSec, maxDurationSec, wordsPerSecond } = LONGFORM_CHUNK_CONFIG;
  const adjustedWPS = wordsPerSecond * pacingMultipliers[pacing];
  
  return {
    targetWords: Math.floor(targetDurationSec * adjustedWPS),
    minWords: Math.floor(minDurationSec * adjustedWPS),
    maxWords: Math.floor(maxDurationSec * adjustedWPS),
    wordsPerSecond: adjustedWPS,
  };
}

// =============================================================================
// TYPES
// =============================================================================

/**
 * A longform audio chunk for TTS synthesis
 */
export interface LongformChunk {
  /** The text content for this chunk */
  text: string;
  
  /** Zero-based chunk index */
  index: number;
  
  /** Estimated duration in seconds */
  estimatedDurationSec: number;
  
  /** Word count */
  wordCount: number;
  
  /** Whether this is the first chunk (may need fade-in) */
  isFirst: boolean;
  
  /** Whether this is the last chunk (may need fade-out) */
  isLast: boolean;
  
  /** Crossfade info for this chunk */
  crossfade: {
    /** Crossfade into this chunk from previous */
    fadeInMs: number;
    /** Crossfade out of this chunk to next */
    fadeOutMs: number;
  };
  
  /** Break type at the end of this chunk (for debugging) */
  breakType: "paragraph" | "sentence" | "natural";
}

/**
 * Result of splitting narration into longform chunks
 */
export interface LongformChunkedNarration {
  /** The original full narration text */
  fullNarration: string;
  
  /** The chunks for TTS synthesis */
  chunks: LongformChunk[];
  
  /** Total word count */
  totalWordCount: number;
  
  /** Total estimated duration in seconds */
  totalDurationSec: number;
  
  /** Number of chunks */
  chunkCount: number;
  
  /** Configuration used */
  config: typeof LONGFORM_CHUNK_CONFIG;
}

// =============================================================================
// CHUNKING FUNCTIONS
// =============================================================================

/**
 * Split narration into longform chunks (45-90 seconds each)
 * 
 * IMPORTANT: This is for streaming/playback stability only.
 * The goal is to preserve natural prosody across chunks.
 * 
 * @param narration Full narration text
 * @param pacing Voice pacing setting
 * @returns Chunked narration with metadata
 */
export function chunkForLongform(
  narration: string,
  pacing: VoicePacing = "normal"
): LongformChunkedNarration {
  // Clean the narration
  const cleaned = narration.replace(/\s+/g, " ").trim();
  const totalWords = cleaned.split(/\s+/).filter(w => w.length > 0).length;
  const { targetWords, minWords, maxWords, wordsPerSecond } = getWordTargets(pacing);
  
  // If narration is short enough, return as single chunk
  if (totalWords <= maxWords) {
    const chunk: LongformChunk = {
      text: cleaned,
      index: 0,
      estimatedDurationSec: totalWords / wordsPerSecond,
      wordCount: totalWords,
      isFirst: true,
      isLast: true,
      crossfade: {
        fadeInMs: LONGFORM_CHUNK_CONFIG.fadeInDurationMs,
        fadeOutMs: LONGFORM_CHUNK_CONFIG.fadeOutDurationMs,
      },
      breakType: "paragraph",
    };
    
    return {
      fullNarration: cleaned,
      chunks: [chunk],
      totalWordCount: totalWords,
      totalDurationSec: chunk.estimatedDurationSec,
      chunkCount: 1,
      config: LONGFORM_CHUNK_CONFIG,
    };
  }
  
  // Find natural break points (paragraphs first, then sentences)
  const paragraphs = splitIntoParagraphs(cleaned);
  const chunks: LongformChunk[] = [];
  
  let currentText: string[] = [];
  let currentWordCount = 0;
  let chunkIndex = 0;
  
  for (let i = 0; i < paragraphs.length; i++) {
    const para = paragraphs[i];
    const paraWordCount = para.split(/\s+/).filter(w => w.length > 0).length;
    
    // Check if adding this paragraph would exceed max
    if (currentWordCount + paraWordCount > maxWords && currentText.length > 0) {
      // Create chunk from accumulated text
      const chunkText = currentText.join("\n\n");
      chunks.push(createChunk(chunkText, chunkIndex, wordsPerSecond, false, false));
      
      currentText = [para];
      currentWordCount = paraWordCount;
      chunkIndex++;
    } else {
      currentText.push(para);
      currentWordCount += paraWordCount;
      
      // If we've reached target and have a good break point, chunk here
      if (currentWordCount >= targetWords) {
        const chunkText = currentText.join("\n\n");
        chunks.push(createChunk(chunkText, chunkIndex, wordsPerSecond, false, false));
        
        currentText = [];
        currentWordCount = 0;
        chunkIndex++;
      }
    }
  }
  
  // Handle remaining content
  if (currentText.length > 0) {
    const chunkText = currentText.join("\n\n");
    const wordCount = chunkText.split(/\s+/).filter(w => w.length > 0).length;
    
    // If remaining is too short, try to merge with last chunk
    if (wordCount < minWords && chunks.length > 0) {
      const lastChunk = chunks[chunks.length - 1];
      const mergedWordCount = lastChunk.wordCount + wordCount;
      
      // Only merge if combined is still within max (with some tolerance)
      if (mergedWordCount <= maxWords * 1.1) {
        const mergedText = lastChunk.text + "\n\n" + chunkText;
        chunks[chunks.length - 1] = createChunk(
          mergedText,
          lastChunk.index,
          wordsPerSecond,
          lastChunk.isFirst,
          true
        );
      } else {
        chunks.push(createChunk(chunkText, chunkIndex, wordsPerSecond, false, true));
      }
    } else {
      chunks.push(createChunk(chunkText, chunkIndex, wordsPerSecond, false, true));
    }
  }
  
  // Mark first and last chunks
  if (chunks.length > 0) {
    chunks[0].isFirst = true;
    chunks[0].crossfade.fadeInMs = LONGFORM_CHUNK_CONFIG.fadeInDurationMs;
    
    chunks[chunks.length - 1].isLast = true;
    chunks[chunks.length - 1].crossfade.fadeOutMs = LONGFORM_CHUNK_CONFIG.fadeOutDurationMs;
  }
  
  // Calculate totals
  const totalDurationSec = chunks.reduce((sum, c) => sum + c.estimatedDurationSec, 0);
  
  return {
    fullNarration: cleaned,
    chunks,
    totalWordCount: totalWords,
    totalDurationSec,
    chunkCount: chunks.length,
    config: LONGFORM_CHUNK_CONFIG,
  };
}

/**
 * Create a chunk object
 */
function createChunk(
  text: string,
  index: number,
  wordsPerSecond: number,
  isFirst: boolean,
  isLast: boolean
): LongformChunk {
  const wordCount = text.split(/\s+/).filter(w => w.length > 0).length;
  const { crossfadeDurationMs, interChunkPaddingMs } = LONGFORM_CHUNK_CONFIG;
  
  return {
    text,
    index,
    estimatedDurationSec: wordCount / wordsPerSecond,
    wordCount,
    isFirst,
    isLast,
    crossfade: {
      fadeInMs: isFirst ? LONGFORM_CHUNK_CONFIG.fadeInDurationMs : crossfadeDurationMs,
      fadeOutMs: isLast ? LONGFORM_CHUNK_CONFIG.fadeOutDurationMs : crossfadeDurationMs,
    },
    breakType: text.includes("\n\n") ? "paragraph" : "sentence",
  };
}

/**
 * Split text into paragraphs (double newlines) or sentence groups
 */
function splitIntoParagraphs(text: string): string[] {
  // First try to split by paragraphs
  const paragraphs = text.split(/\n\n+/).filter(p => p.trim().length > 0);
  
  if (paragraphs.length > 1) {
    return paragraphs.map(p => p.trim());
  }
  
  // If no paragraphs, split by sentence groups (~3-4 sentences each)
  const sentences = text.match(/[^.!?]+[.!?]+/g) || [text];
  const groups: string[] = [];
  
  for (let i = 0; i < sentences.length; i += 4) {
    const group = sentences.slice(i, i + 4).join(" ").trim();
    if (group.length > 0) {
      groups.push(group);
    }
  }
  
  return groups.length > 0 ? groups : [text];
}

// =============================================================================
// PLAYBACK HELPERS
// =============================================================================

/**
 * Calculate the crossfade/padding timing for seamless playback
 */
export function getPlaybackTiming(chunk: LongformChunk, nextChunk?: LongformChunk): {
  /** When to start loading the next chunk (ms before end) */
  preloadBeforeEndMs: number;
  /** When to start fading out this chunk (ms before end) */
  fadeOutStartMs: number;
  /** Total playback duration including fade (ms) */
  totalPlaybackMs: number;
} {
  const chunkDurationMs = chunk.estimatedDurationSec * 1000;
  const fadeOutMs = chunk.crossfade.fadeOutMs;
  
  return {
    // Start loading next chunk 2 seconds before this one ends
    preloadBeforeEndMs: Math.min(2000, chunkDurationMs * 0.1),
    // Start fade out at the specified time before end
    fadeOutStartMs: chunkDurationMs - fadeOutMs,
    // Total playback is chunk duration (fades are overlap, not addition)
    totalPlaybackMs: chunkDurationMs,
  };
}

/**
 * Estimate how many chunks a narration will produce
 */
export function estimateChunkCount(wordCount: number, pacing: VoicePacing = "normal"): number {
  const { targetWords } = getWordTargets(pacing);
  return Math.max(1, Math.ceil(wordCount / targetWords));
}

/**
 * Convert old-style short chunks to longform chunks
 * (for migration/compatibility)
 */
export function migrateToLongform(
  shortChunks: { text: string }[],
  pacing: VoicePacing = "normal"
): LongformChunkedNarration {
  // Combine all short chunks into full narration
  const fullNarration = shortChunks.map(c => c.text).join(" ");
  
  // Re-chunk as longform
  return chunkForLongform(fullNarration, pacing);
}

// =============================================================================
// STREAMING HELPERS
// =============================================================================

/**
 * Configuration for streaming longform audio
 */
export interface StreamingConfig {
  /** Whether to use crossfade between chunks */
  useCrossfade: boolean;
  /** Preload buffer (number of chunks to synthesize ahead) */
  preloadBuffer: number;
  /** Whether to cache synthesized chunks */
  cacheChunks: boolean;
}

export const DEFAULT_STREAMING_CONFIG: StreamingConfig = {
  useCrossfade: true,
  preloadBuffer: 1, // Preload 1 chunk ahead
  cacheChunks: true,
};

/**
 * Get the chunks that should be pre-synthesized for streaming
 * 
 * @param chunks All chunks
 * @param currentIndex Currently playing chunk index
 * @param config Streaming configuration
 * @returns Array of chunk indices to synthesize
 */
export function getChunksToPreload(
  chunks: LongformChunk[],
  currentIndex: number,
  config: StreamingConfig = DEFAULT_STREAMING_CONFIG
): number[] {
  const toPreload: number[] = [];
  
  // Current chunk (if not already playing)
  if (currentIndex < chunks.length) {
    toPreload.push(currentIndex);
  }
  
  // Preload buffer
  for (let i = 1; i <= config.preloadBuffer; i++) {
    const nextIndex = currentIndex + i;
    if (nextIndex < chunks.length) {
      toPreload.push(nextIndex);
    }
  }
  
  return toPreload;
}

// =============================================================================
// EXPORT
// =============================================================================

export default {
  LONGFORM_CHUNK_CONFIG,
  chunkForLongform,
  getPlaybackTiming,
  estimateChunkCount,
  migrateToLongform,
  getChunksToPreload,
  DEFAULT_STREAMING_CONFIG,
};

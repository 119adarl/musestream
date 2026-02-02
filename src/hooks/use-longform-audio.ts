"use client";

/**
 * =============================================================================
 * LONGFORM AUDIO HOOK
 * =============================================================================
 * 
 * Handles playback of longform narration (45-90 second chunks).
 * 
 * Features:
 * - Fetches audio for 45-90 second blocks (not sentences)
 * - Crossfade or padding between chunks for smooth transitions
 * - Preloads next chunk while current is playing
 * - Smooth volume transitions using Web Audio API
 * 
 * This replaces the old sentence-by-sentence audio queue.
 */

import { useState, useCallback, useRef, useEffect } from "react";
import {
  chunkForLongform,
  getPlaybackTiming,
  getChunksToPreload,
  DEFAULT_STREAMING_CONFIG,
  LONGFORM_CHUNK_CONFIG,
  type LongformChunk,
  type LongformChunkedNarration,
} from "@/lib/tts/longform-chunking";
import type { VoicePacing } from "@/lib/voice-config";

// =============================================================================
// TYPES
// =============================================================================

export type LongformAudioState = "idle" | "loading" | "playing" | "paused" | "complete" | "error";

interface SynthesizedChunk {
  index: number;
  audioBuffer: AudioBuffer | null;
  audioUrl: string | null;
  ready: boolean;
  error?: string;
}

interface UseLongformAudioReturn {
  /** Current playback state */
  state: LongformAudioState;
  
  /** Currently playing chunk index */
  currentChunkIndex: number;
  
  /** Total chunks */
  totalChunks: number;
  
  /** Progress through current chunk (0-1) */
  progress: number;
  
  /** Overall progress through all chunks (0-1) */
  overallProgress: number;
  
  /** Total duration in seconds */
  totalDurationSec: number;
  
  /** Current time in seconds */
  currentTimeSec: number;
  
  /** Whether audio is actively playing */
  isPlaying: boolean;
  
  /** Load narration and start playing */
  play: (narration: string, options?: PlayOptions) => Promise<void>;
  
  /** Pause playback */
  pause: () => void;
  
  /** Resume playback */
  resume: () => void;
  
  /** Stop playback and reset */
  stop: () => void;
  
  /** Skip to next chunk */
  skipToNextChunk: () => void;
  
  /** Go back to previous chunk */
  goToPreviousChunk: () => void;
  
  /** Current error if any */
  error: string | null;
}

interface PlayOptions {
  /** Voice pacing setting */
  pacing?: VoicePacing;
  /** Guide character for voice selection */
  guideCharacter?: string;
  /** Language code */
  language?: string;
  /** Stop ID for caching */
  stopId?: string;
  /** Whether to use crossfade between chunks */
  crossfade?: boolean;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const PRELOAD_AHEAD = 1; // Preload 1 chunk ahead
const CROSSFADE_MS = LONGFORM_CHUNK_CONFIG.crossfadeDurationMs;
const INTER_CHUNK_PADDING_MS = LONGFORM_CHUNK_CONFIG.interChunkPaddingMs;

// =============================================================================
// HOOK
// =============================================================================

export function useLongformAudio(): UseLongformAudioReturn {
  // State
  const [state, setState] = useState<LongformAudioState>("idle");
  const [currentChunkIndex, setCurrentChunkIndex] = useState(0);
  const [totalChunks, setTotalChunks] = useState(0);
  const [progress, setProgress] = useState(0);
  const [totalDurationSec, setTotalDurationSec] = useState(0);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [error, setError] = useState<string | null>(null);
  
  // Refs
  const chunksRef = useRef<LongformChunk[]>([]);
  const synthesizedRef = useRef<Map<number, SynthesizedChunk>>(new Map());
  const audioContextRef = useRef<AudioContext | null>(null);
  const currentSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const shouldContinueRef = useRef(true);
  const playbackStartTimeRef = useRef(0);
  const chunkStartTimeRef = useRef(0);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const optionsRef = useRef<PlayOptions>({});
  
  // Derived state
  const overallProgress = totalChunks > 0 
    ? (currentChunkIndex + progress) / totalChunks 
    : 0;
  
  const isPlaying = state === "playing";
  
  // =============================================================================
  // CLEANUP
  // =============================================================================
  
  useEffect(() => {
    return () => {
      shouldContinueRef.current = false;
      clearProgressInterval();
      stopCurrentAudio();
      
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, []);
  
  const clearProgressInterval = useCallback(() => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
  }, []);
  
  const stopCurrentAudio = useCallback(() => {
    if (currentSourceRef.current) {
      try {
        currentSourceRef.current.stop();
      } catch {
        // Already stopped
      }
      currentSourceRef.current = null;
    }
    
    if (audioElementRef.current) {
      audioElementRef.current.pause();
      audioElementRef.current.src = "";
      audioElementRef.current = null;
    }
  }, []);
  
  // =============================================================================
  // AUDIO SYNTHESIS
  // =============================================================================
  
  /**
   * Synthesize a chunk using the TTS API
   */
  const synthesizeChunk = useCallback(async (
    chunk: LongformChunk,
    options: PlayOptions
  ): Promise<SynthesizedChunk> => {
    try {
      const response = await fetch("/api/voice/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: chunk.text,
          pacing: options.pacing || "normal",
          guideCharacter: options.guideCharacter,
          language: options.language || "en",
          stopId: options.stopId ? `${options.stopId}-chunk-${chunk.index}` : undefined,
          useLongform: true,
        }),
      });
      
      if (!response.ok) {
        throw new Error(`TTS API error: ${response.status}`);
      }
      
      const data = await response.json();
      
      if (!data.success) {
        throw new Error(data.error || "TTS synthesis failed");
      }
      
      // If we got base64 audio, create an audio URL
      if (data.audio) {
        const audioUrl = `data:audio/${data.format || "mp3"};base64,${data.audio}`;
        
        return {
          index: chunk.index,
          audioBuffer: null, // We'll decode on demand if using Web Audio
          audioUrl,
          ready: true,
        };
      }
      
      throw new Error("No audio returned from TTS API");
    } catch (err) {
      console.error(`[LongformAudio] Failed to synthesize chunk ${chunk.index}:`, err);
      return {
        index: chunk.index,
        audioBuffer: null,
        audioUrl: null,
        ready: false,
        error: err instanceof Error ? err.message : "Synthesis failed",
      };
    }
  }, []);
  
  /**
   * Preload upcoming chunks
   */
  const preloadChunks = useCallback(async (fromIndex: number) => {
    const chunks = chunksRef.current;
    const options = optionsRef.current;
    
    const indicesToPreload = getChunksToPreload(
      chunks,
      fromIndex,
      { ...DEFAULT_STREAMING_CONFIG, preloadBuffer: PRELOAD_AHEAD }
    );
    
    for (const index of indicesToPreload) {
      if (!synthesizedRef.current.has(index) && index < chunks.length) {
        // Start synthesis in background
        synthesizeChunk(chunks[index], options).then(result => {
          synthesizedRef.current.set(index, result);
        });
      }
    }
  }, [synthesizeChunk]);
  
  // =============================================================================
  // PLAYBACK
  // =============================================================================
  
  /**
   * Play a single chunk using HTMLAudioElement
   * (More reliable than Web Audio API for our use case)
   */
  const playChunk = useCallback(async (chunk: LongformChunk): Promise<void> => {
    return new Promise(async (resolve, reject) => {
      const synthesized = synthesizedRef.current.get(chunk.index);
      
      if (!synthesized || !synthesized.ready || !synthesized.audioUrl) {
        // Try to synthesize on demand
        const result = await synthesizeChunk(chunk, optionsRef.current);
        synthesizedRef.current.set(chunk.index, result);
        
        if (!result.ready || !result.audioUrl) {
          reject(new Error(result.error || "Failed to synthesize chunk"));
          return;
        }
      }
      
      const audioUrl = synthesizedRef.current.get(chunk.index)?.audioUrl;
      if (!audioUrl) {
        reject(new Error("No audio URL"));
        return;
      }
      
      const audio = new Audio(audioUrl);
      audioElementRef.current = audio;
      
      // Track progress
      const estimatedDuration = chunk.estimatedDurationSec * 1000;
      chunkStartTimeRef.current = Date.now();
      
      progressIntervalRef.current = setInterval(() => {
        if (audio.duration && !isNaN(audio.duration)) {
          const currentProgress = audio.currentTime / audio.duration;
          setProgress(Math.min(currentProgress, 1));
          setCurrentTimeSec(playbackStartTimeRef.current + audio.currentTime);
        }
      }, 100);
      
      audio.onended = () => {
        clearProgressInterval();
        setProgress(1);
        resolve();
      };
      
      audio.onerror = (e) => {
        clearProgressInterval();
        reject(new Error("Audio playback failed"));
      };
      
      // Apply fade-in if this is the first chunk
      if (chunk.isFirst) {
        audio.volume = 0;
        audio.play().catch(reject);
        
        // Fade in over fadeInMs
        const fadeInMs = chunk.crossfade.fadeInMs;
        const fadeSteps = 10;
        const stepMs = fadeInMs / fadeSteps;
        let step = 0;
        
        const fadeInterval = setInterval(() => {
          step++;
          audio.volume = Math.min(1, step / fadeSteps);
          if (step >= fadeSteps) {
            clearInterval(fadeInterval);
          }
        }, stepMs);
      } else {
        audio.play().catch(reject);
      }
    });
  }, [synthesizeChunk, clearProgressInterval]);
  
  /**
   * Process the chunk queue
   */
  const processQueue = useCallback(async (startIndex: number = 0) => {
    shouldContinueRef.current = true;
    setState("playing");
    
    const chunks = chunksRef.current;
    let cumulativeTime = 0;
    
    // Calculate cumulative time up to start index
    for (let i = 0; i < startIndex; i++) {
      cumulativeTime += chunks[i].estimatedDurationSec;
    }
    playbackStartTimeRef.current = cumulativeTime;
    
    for (let i = startIndex; i < chunks.length; i++) {
      if (!shouldContinueRef.current) break;
      
      setCurrentChunkIndex(i);
      setProgress(0);
      
      // Preload upcoming chunks
      preloadChunks(i);
      
      try {
        await playChunk(chunks[i]);
        
        // Add tiny padding between chunks (if not crossfading)
        if (i < chunks.length - 1 && shouldContinueRef.current) {
          await new Promise(r => setTimeout(r, INTER_CHUNK_PADDING_MS));
        }
        
        playbackStartTimeRef.current += chunks[i].estimatedDurationSec;
      } catch (err) {
        console.error(`[LongformAudio] Chunk ${i} playback error:`, err);
        setError(err instanceof Error ? err.message : "Playback error");
        
        // Continue to next chunk on error
        if (!shouldContinueRef.current) break;
      }
    }
    
    if (shouldContinueRef.current) {
      setState("complete");
      setProgress(1);
    }
  }, [playChunk, preloadChunks]);
  
  // =============================================================================
  // PUBLIC API
  // =============================================================================
  
  /**
   * Load narration and start playing
   */
  const play = useCallback(async (narration: string, options: PlayOptions = {}) => {
    setState("loading");
    setError(null);
    
    // Stop any current playback
    shouldContinueRef.current = false;
    stopCurrentAudio();
    clearProgressInterval();
    
    // Store options
    optionsRef.current = options;
    
    try {
      // Chunk the narration into longform blocks
      const chunked = chunkForLongform(narration, options.pacing || "normal");
      
      console.log(`[LongformAudio] Chunked narration into ${chunked.chunkCount} blocks (${chunked.totalDurationSec.toFixed(1)}s)`);
      
      chunksRef.current = chunked.chunks;
      synthesizedRef.current.clear();
      setTotalChunks(chunked.chunkCount);
      setTotalDurationSec(chunked.totalDurationSec);
      setCurrentChunkIndex(0);
      setProgress(0);
      setCurrentTimeSec(0);
      playbackStartTimeRef.current = 0;
      
      // Preload first few chunks
      await preloadChunks(0);
      
      // Wait for first chunk to be ready
      let attempts = 0;
      while (!synthesizedRef.current.get(0)?.ready && attempts < 30) {
        await new Promise(r => setTimeout(r, 100));
        attempts++;
      }
      
      if (!synthesizedRef.current.get(0)?.ready) {
        throw new Error("Failed to synthesize first chunk");
      }
      
      // Start playback
      await processQueue(0);
    } catch (err) {
      console.error("[LongformAudio] Play error:", err);
      setError(err instanceof Error ? err.message : "Failed to play");
      setState("error");
    }
  }, [stopCurrentAudio, clearProgressInterval, preloadChunks, processQueue]);
  
  /**
   * Pause playback
   */
  const pause = useCallback(() => {
    if (audioElementRef.current) {
      audioElementRef.current.pause();
    }
    clearProgressInterval();
    setState("paused");
  }, [clearProgressInterval]);
  
  /**
   * Resume playback
   */
  const resume = useCallback(() => {
    if (audioElementRef.current && state === "paused") {
      audioElementRef.current.play().catch(console.error);
      
      // Resume progress tracking
      progressIntervalRef.current = setInterval(() => {
        const audio = audioElementRef.current;
        if (audio && audio.duration && !isNaN(audio.duration)) {
          const currentProgress = audio.currentTime / audio.duration;
          setProgress(Math.min(currentProgress, 1));
        }
      }, 100);
      
      setState("playing");
    }
  }, [state]);
  
  /**
   * Stop playback and reset
   */
  const stop = useCallback(() => {
    shouldContinueRef.current = false;
    stopCurrentAudio();
    clearProgressInterval();
    
    chunksRef.current = [];
    synthesizedRef.current.clear();
    setCurrentChunkIndex(0);
    setTotalChunks(0);
    setProgress(0);
    setCurrentTimeSec(0);
    setTotalDurationSec(0);
    setError(null);
    setState("idle");
  }, [stopCurrentAudio, clearProgressInterval]);
  
  /**
   * Skip to next chunk
   */
  const skipToNextChunk = useCallback(() => {
    const nextIndex = currentChunkIndex + 1;
    if (nextIndex < chunksRef.current.length) {
      stopCurrentAudio();
      clearProgressInterval();
      processQueue(nextIndex);
    }
  }, [currentChunkIndex, stopCurrentAudio, clearProgressInterval, processQueue]);
  
  /**
   * Go back to previous chunk
   */
  const goToPreviousChunk = useCallback(() => {
    const prevIndex = Math.max(0, currentChunkIndex - 1);
    if (prevIndex !== currentChunkIndex) {
      stopCurrentAudio();
      clearProgressInterval();
      processQueue(prevIndex);
    }
  }, [currentChunkIndex, stopCurrentAudio, clearProgressInterval, processQueue]);
  
  // =============================================================================
  // RETURN
  // =============================================================================
  
  return {
    state,
    currentChunkIndex,
    totalChunks,
    progress,
    overallProgress,
    totalDurationSec,
    currentTimeSec,
    isPlaying,
    play,
    pause,
    resume,
    stop,
    skipToNextChunk,
    goToPreviousChunk,
    error,
  };
}

export default useLongformAudio;

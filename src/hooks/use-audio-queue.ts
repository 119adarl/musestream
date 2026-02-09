"use client";

/**
 * =============================================================================
 * AUDIO QUEUE HOOK — BROWSER TTS FULLY REMOVED
 * =============================================================================
 *
 * Browser speechSynthesis (Web Speech API) is FORBIDDEN.
 * All voice output MUST go through the neural TTS pipeline
 * (ElevenLabs or other approved provider via /api/voice/*).
 *
 * This hook is retained for backwards API compatibility but:
 *   - speakChunk() resolves immediately (silent/text-only)
 *   - pause/resume/stop operate on neural audio only
 *   - getBestVoice() always returns null
 *
 * @deprecated Prefer using useTour().speakText() which enforces Neural TTS.
 */

import { useState, useCallback, useRef, useEffect } from "react";
import type { TTSChunk, TTSResponse } from "@/types/tour";
import { CHUNKING_CONFIG, type VoicePacing } from "@/lib/voice-config";

// WARN_BROWSER_TTS / BLOCK_BROWSER_TTS removed — browser TTS is now
// unconditionally forbidden in all environments.

/**
 * Audio queue state
 */
export type AudioQueueState = "idle" | "loading" | "playing" | "paused" | "complete";

/**
 * Prefetched chunk data
 */
interface PrefetchedChunk {
  chunk: TTSChunk;
  ready: boolean;
}

/**
 * Audio queue hook return type
 */
interface UseAudioQueueReturn {
  /** Current queue state */
  state: AudioQueueState;
  /** Current chunk being played */
  currentChunkIndex: number;
  /** Total chunks in queue */
  totalChunks: number;
  /** Whether audio is actively playing */
  isSpeaking: boolean;
  /** Current pacing setting */
  pacing: VoicePacing;
  /** Progress through current chunk (0-1) */
  chunkProgress: number;
  /** Load and start playing chunks from text */
  loadAndPlay: (text: string, stopId?: string) => Promise<void>;
  /** Pause playback */
  pause: () => void;
  /** Resume playback */
  resume: () => void;
  /** Stop playback and clear queue */
  stop: () => void;
  /** Set pacing (affects next chunk) */
  setPacing: (pacing: VoicePacing) => void;
  /** Skip to next chunk */
  skipToNext: () => void;
}

/**
 * Hook for managing audio playback queue with prefetch
 * Preloads current + next 2 chunks for smooth playback
 */
export function useAudioQueue(): UseAudioQueueReturn {
  const [state, setState] = useState<AudioQueueState>("idle");
  const [currentChunkIndex, setCurrentChunkIndex] = useState(0);
  const [totalChunks, setTotalChunks] = useState(0);
  const [pacing, setPacingState] = useState<VoicePacing>("normal");
  const [chunkProgress, setChunkProgress] = useState(0);

  // Refs for managing playback state
  const chunksRef = useRef<TTSChunk[]>([]);
  const prefetchedRef = useRef<Map<number, PrefetchedChunk>>(new Map());
  // utteranceRef removed — SpeechSynthesisUtterance is FORBIDDEN.
  const shouldContinueRef = useRef(true);
  const isPlayingRef = useRef(false);
  const progressIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      shouldContinueRef.current = false;
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
      // Browser speechSynthesis cleanup removed — FORBIDDEN.
    };
  }, []);

  /**
   * Prefetch chunks (current + next 2)
   */
  const prefetchChunks = useCallback((startIndex: number) => {
    const chunks = chunksRef.current;
    const prefetched = prefetchedRef.current;

    // Prefetch current + next 2 chunks
    for (let i = startIndex; i < Math.min(startIndex + 3, chunks.length); i++) {
      if (!prefetched.has(i)) {
        prefetched.set(i, {
          chunk: chunks[i],
          ready: true, // In browser TTS, chunks are always "ready"
        });
      }
    }

    // Clean up old prefetched chunks (keep only needed ones)
    for (const key of prefetched.keys()) {
      if (key < startIndex - 1) {
        prefetched.delete(key);
      }
    }
  }, []);

  /**
   * Speak a single chunk — BROWSER TTS FORBIDDEN
   *
   * All audio must come from the neural TTS pipeline.  This stub resolves
   * immediately so the queue advances without producing robotic audio.
   */
  const speakChunk = useCallback((_chunk: TTSChunk): Promise<void> => {
    if (process.env.NODE_ENV === "development") {
      console.warn(
        "[AudioQueue] Browser speechSynthesis is FORBIDDEN. " +
        "Chunk resolves silently — use neural TTS via /api/voice/tts instead.",
      );
    }
    return Promise.resolve();
  }, []);

  /**
   * Process the chunk queue
   */
  const processQueue = useCallback(async (startIndex: number = 0) => {
    if (isPlayingRef.current) return;
    isPlayingRef.current = true;
    shouldContinueRef.current = true;
    setState("playing");

    const chunks = chunksRef.current;

    for (let i = startIndex; i < chunks.length; i++) {
      if (!shouldContinueRef.current) break;

      setCurrentChunkIndex(i);
      setChunkProgress(0);

      // Prefetch upcoming chunks
      prefetchChunks(i);

      try {
        await speakChunk(chunks[i]);

        // Add pause between chunks (longer after walking instructions)
        if (i < chunks.length - 1 && shouldContinueRef.current) {
          const pauseMs = CHUNKING_CONFIG.interChunkPauseMs;
          await new Promise((resolve) => setTimeout(resolve, pauseMs));
        }
      } catch (err) {
        console.error("Chunk playback error:", err);
      }
    }

    isPlayingRef.current = false;

    if (shouldContinueRef.current) {
      setState("complete");
      setChunkProgress(1);
    }
  }, [prefetchChunks, speakChunk]);

  /**
   * Load text and start playing
   */
  const loadAndPlay = useCallback(async (text: string, stopId?: string) => {
    setState("loading");
    
    // Stop any current playback (browser speechSynthesis removed — forbidden)
    shouldContinueRef.current = false;

    try {
      // Fetch chunks from TTS API
      const response = await fetch("/api/voice/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          pacing,
          stopId,
        }),
      });

      const data: TTSResponse = await response.json();

      if (!data.success || !data.chunks.length) {
        throw new Error(data.error || "No chunks returned");
      }

      // Set up the queue
      chunksRef.current = data.chunks;
      prefetchedRef.current.clear();
      setTotalChunks(data.chunks.length);
      setCurrentChunkIndex(0);

      // Start playback
      isPlayingRef.current = false;
      await processQueue(0);
    } catch (err) {
      console.error("Load and play error:", err);
      setState("idle");
    }
  }, [pacing, processQueue]);

  /**
   * Pause playback
   */
  const pause = useCallback(() => {
    // Browser speechSynthesis.pause() removed — forbidden.
    // Neural audio pausing is handled at a higher level.
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
    }
    setState("paused");
  }, []);

  /**
   * Resume playback
   */
  const resume = useCallback(() => {
    // Browser speechSynthesis.resume() removed — forbidden.
    setState("playing");
  }, []);

  /**
   * Stop playback and clear queue
   */
  const stop = useCallback(() => {
    shouldContinueRef.current = false;
    isPlayingRef.current = false;
    
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
    }
    // Browser speechSynthesis.cancel() removed — forbidden.

    chunksRef.current = [];
    prefetchedRef.current.clear();
    setCurrentChunkIndex(0);
    setTotalChunks(0);
    setChunkProgress(0);
    setState("idle");
  }, []);

  /**
   * Skip to next chunk
   */
  const skipToNext = useCallback(() => {
    // Browser speechSynthesis.cancel() removed — forbidden.
    // Neural audio skip is handled at a higher level.
  }, []);

  /**
   * Set pacing
   */
  const setPacing = useCallback((newPacing: VoicePacing) => {
    setPacingState(newPacing);
  }, []);

  return {
    state,
    currentChunkIndex,
    totalChunks,
    isSpeaking: state === "playing",
    pacing,
    chunkProgress,
    loadAndPlay,
    pause,
    resume,
    stop,
    setPacing,
    skipToNext,
  };
}

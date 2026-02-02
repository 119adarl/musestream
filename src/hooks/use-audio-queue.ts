"use client";

/**
 * =============================================================================
 * AUDIO QUEUE HOOK
 * =============================================================================
 * 
 * WARNING: This hook uses browser speechSynthesis as fallback.
 * Browser TTS is FORBIDDEN in production per Neural TTS Only policy.
 * 
 * This hook is kept for backwards compatibility but should be replaced
 * with the neural TTS implementation in use-tour.ts where possible.
 * 
 * @deprecated Prefer using useTour().speakText() which enforces Neural TTS.
 */

import { useState, useCallback, useRef, useEffect } from "react";
import type { TTSChunk, TTSResponse } from "@/types/tour";
import { CHUNKING_CONFIG, PACING_CONFIG, type VoicePacing } from "@/lib/voice-config";

/** Whether to show warnings for browser TTS usage */
const WARN_BROWSER_TTS = process.env.NODE_ENV === "development";

/** Whether to block browser TTS in production */
const BLOCK_BROWSER_TTS = process.env.NODE_ENV === "production";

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
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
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
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  /**
   * Get the best available voice
   */
  const getBestVoice = useCallback((): SpeechSynthesisVoice | null => {
    if (typeof window === "undefined" || !window.speechSynthesis) return null;

    const voices = window.speechSynthesis.getVoices();
    const preferredNames = [
      "Samantha", "Karen", "Daniel",
      "Google US English", "Google UK English Female",
      "Microsoft Zira", "Microsoft David",
    ];

    for (const name of preferredNames) {
      const voice = voices.find((v) => v.name.includes(name));
      if (voice) return voice;
    }

    return voices.find((v) => v.lang.startsWith("en")) || null;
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
   * Speak a single chunk
   * 
   * WARNING: Uses browser speechSynthesis which is FORBIDDEN in production.
   * This should only be used in development when no neural TTS is available.
   */
  const speakChunk = useCallback((chunk: TTSChunk): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (typeof window === "undefined" || !window.speechSynthesis) {
        reject(new Error("Speech synthesis not available"));
        return;
      }
      
      // Block browser TTS in production
      if (BLOCK_BROWSER_TTS) {
        console.error("[AudioQueue] ✗ FORBIDDEN: Browser TTS blocked in production");
        resolve(); // Don't play audio, just continue
        return;
      }
      
      // Warn in development
      if (WARN_BROWSER_TTS) {
        console.warn("[AudioQueue] ⚠️ Using browser TTS (FORBIDDEN in production)");
      }

      const utterance = new SpeechSynthesisUtterance(chunk.text);
      utteranceRef.current = utterance;

      // Apply pacing (including noisy environment settings)
      const pacingConfig = PACING_CONFIG[pacing] || PACING_CONFIG.normal;
      utterance.rate = pacingConfig.rate;
      utterance.pitch = pacingConfig.pitch || 1.0;
      utterance.volume = pacingConfig.volume || 1.0;

      // Set voice
      const voice = getBestVoice();
      if (voice) {
        utterance.voice = voice;
      }

      // Track progress
      const estimatedDuration = chunk.durationSec * 1000;
      const startTime = Date.now();
      
      progressIntervalRef.current = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / estimatedDuration, 1);
        setChunkProgress(progress);
      }, 100);

      utterance.onend = () => {
        if (progressIntervalRef.current) {
          clearInterval(progressIntervalRef.current);
        }
        setChunkProgress(1);
        resolve();
      };

      utterance.onerror = (event) => {
        if (progressIntervalRef.current) {
          clearInterval(progressIntervalRef.current);
        }
        if (event.error !== "canceled") {
          reject(new Error(`Speech error: ${event.error}`));
        } else {
          resolve();
        }
      };

      window.speechSynthesis.speak(utterance);
    });
  }, [pacing, getBestVoice]);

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
    
    // Stop any current playback
    shouldContinueRef.current = false;
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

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
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.pause();
    }
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
    }
    setState("paused");
  }, []);

  /**
   * Resume playback
   */
  const resume = useCallback(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.resume();
    }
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
    
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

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
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    // The onend handler will trigger the next chunk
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

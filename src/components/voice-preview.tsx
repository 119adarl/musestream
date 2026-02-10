"use client";

/**
 * =============================================================================
 * VOICE PREVIEW BUTTON — Play a short TTS sample during onboarding
 * =============================================================================
 *
 * When tapped:
 *   1. Fetches a persona-specific audio sample from /api/voice/preview
 *   2. Plays it through an Audio element
 *   3. Shows loading / playing / idle states with smooth transitions
 *
 * Cached: once fetched, the audio blob is kept in a Map so repeat taps are
 * instant.  Switching persona stops the current playback.
 */

import React, { useRef, useCallback, useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Volume2, Loader2, Square } from "lucide-react";
import type { GuideCharacter } from "@/lib/tts/guide-characters";
import type { Language } from "@/lib/i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export interface VoicePreviewProps {
  character: GuideCharacter;
  language: Language;
  /** Optional class for the outer wrapper */
  className?: string;
}

type PreviewState = "idle" | "loading" | "playing" | "error";

// =============================================================================
// IN-MEMORY AUDIO CACHE (per session)
// =============================================================================

const audioCache = new Map<string, string>(); // key → blob URL

function cacheKey(character: string, language: string): string {
  return `${character}:${language}`;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function VoicePreview({ character, language, className }: VoicePreviewProps) {
  const [previewState, setPreviewState] = useState<PreviewState>("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Stop playback when character changes or component unmounts
  useEffect(() => {
    return () => {
      stopAudio();
      abortRef.current?.abort();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [character]);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setPreviewState("idle");
  }, []);

  const playPreview = useCallback(async () => {
    // If already playing, stop
    if (previewState === "playing") {
      stopAudio();
      return;
    }

    // If loading, ignore repeated taps
    if (previewState === "loading") return;

    const key = cacheKey(character, language);

    // Check cache first
    const cached = audioCache.get(key);
    if (cached) {
      setPreviewState("playing");
      const audio = new Audio(cached);
      audioRef.current = audio;
      audio.onended = () => setPreviewState("idle");
      audio.onerror = () => setPreviewState("idle");
      audio.play().catch(() => setPreviewState("idle"));
      return;
    }

    // Fetch from API
    setPreviewState("loading");
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/voice/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ character, language }),
        signal: controller.signal,
      });

      if (!res.ok) {
        setPreviewState("error");
        setTimeout(() => setPreviewState("idle"), 2000);
        return;
      }

      const data = await res.json();
      if (!data.success || !data.audio) {
        setPreviewState("error");
        setTimeout(() => setPreviewState("idle"), 2000);
        return;
      }

      // Convert base64 → blob URL and cache
      const binary = atob(data.audio);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: `audio/${data.format || "mp3"}` });
      const blobUrl = URL.createObjectURL(blob);
      audioCache.set(key, blobUrl);

      // Play
      setPreviewState("playing");
      const audio = new Audio(blobUrl);
      audioRef.current = audio;
      audio.onended = () => setPreviewState("idle");
      audio.onerror = () => setPreviewState("idle");
      audio.play().catch(() => setPreviewState("idle"));
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setPreviewState("error");
      setTimeout(() => setPreviewState("idle"), 2000);
    }
  }, [character, language, previewState, stopAudio]);

  // Icon + label per state
  const stateConfig = {
    idle:    { Icon: Volume2, label: "Preview", color: "text-muted-foreground hover:text-foreground hover:bg-muted/60" },
    loading: { Icon: Loader2, label: "Loading…", color: "text-muted-foreground cursor-wait" },
    playing: { Icon: Square, label: "Stop", color: "text-[var(--terracotta)] bg-[var(--terracotta)]/10" },
    error:   { Icon: Volume2, label: "Unavailable", color: "text-destructive/50 cursor-default" },
  };

  const { Icon, label, color } = stateConfig[previewState];

  return (
    <span
      role="button"
      tabIndex={previewState === "error" ? -1 : 0}
      onClick={(e) => { e.stopPropagation(); playPreview(); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.stopPropagation(); e.preventDefault(); playPreview(); } }}
      aria-disabled={previewState === "error"}
      aria-label={`Preview ${character} voice`}
      className={`
        inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg
        text-xs font-medium transition-all duration-200
        min-h-[32px] min-w-[32px] select-none
        ${color}
        ${className ?? ""}
      `}
    >
      <AnimatePresence mode="wait">
        <motion.span
          key={previewState}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.8, opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="flex items-center gap-1.5"
        >
          <Icon className={`w-3.5 h-3.5 ${previewState === "loading" ? "animate-spin" : ""}`} />
          <span>{label}</span>
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export default VoicePreview;

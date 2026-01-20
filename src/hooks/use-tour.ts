"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import type { VisitPlan, VisitPlanStop, GenerateTourResponse, TTSResponse } from "@/types/tour";

export type TourState = "idle" | "generating" | "ready" | "speaking" | "paused" | "error";

interface UseTourReturn {
  state: TourState;
  visitPlan: VisitPlan | null;
  currentStopIndex: number;
  currentStop: VisitPlanStop | null;
  error: string | null;
  generateTour: (museumId: string) => Promise<void>;
  nextStop: () => void;
  previousStop: () => void;
  togglePlayPause: () => void;
  speakCurrentStop: () => void;
}

export function useTour(): UseTourReturn {
  const [state, setState] = useState<TourState>("idle");
  const [visitPlan, setVisitPlan] = useState<VisitPlan | null>(null);
  const [currentStopIndex, setCurrentStopIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const speechSynthRef = useRef<SpeechSynthesisUtterance | null>(null);
  const autoStartTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const currentStop = visitPlan?.stops[currentStopIndex] ?? null;

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (autoStartTimeoutRef.current) {
        clearTimeout(autoStartTimeoutRef.current);
      }
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  /**
   * Speak text using browser's Web Speech API
   */
  const speakText = useCallback((text: string): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (typeof window === "undefined" || !window.speechSynthesis) {
        reject(new Error("Speech synthesis not available"));
        return;
      }

      // Cancel any ongoing speech
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      speechSynthRef.current = utterance;

      // Configure for natural, calm voice
      utterance.rate = 0.9; // Slightly slower
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      // Try to find a good English voice
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice = voices.find(
        (v) =>
          v.lang.startsWith("en") &&
          (v.name.includes("Samantha") ||
            v.name.includes("Karen") ||
            v.name.includes("Daniel") ||
            v.name.includes("Google"))
      );
      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }

      utterance.onend = () => {
        resolve();
      };

      utterance.onerror = (event) => {
        if (event.error !== "canceled") {
          reject(new Error(`Speech error: ${event.error}`));
        } else {
          resolve();
        }
      };

      window.speechSynthesis.speak(utterance);
    });
  }, []);

  /**
   * Speak the current stop's text
   */
  const speakCurrentStop = useCallback(async () => {
    if (!currentStop) return;

    setState("speaking");

    try {
      // Call TTS API (which currently signals browser TTS fallback)
      const response = await fetch("/api/voice/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: currentStop.shortSpokenText,
          stopId: currentStop.id,
        }),
      });

      const data: TTSResponse = await response.json();

      if (!data.success) {
        throw new Error(data.error || "TTS failed");
      }

      // Use browser TTS (audioData is null in scaffold mode)
      await speakText(currentStop.shortSpokenText);

      setState("ready");
    } catch (err) {
      console.error("TTS error:", err);
      // Don't set error state, just mark as ready - TTS is non-critical
      setState("ready");
    }
  }, [currentStop, speakText]);

  /**
   * Generate a tour for a museum
   */
  const generateTour = useCallback(async (museumId: string) => {
    setState("generating");
    setError(null);

    try {
      const response = await fetch("/api/tour/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ museumId }),
      });

      const data: GenerateTourResponse = await response.json();

      if (!data.success || !data.visitPlan) {
        throw new Error(data.error || "Failed to generate tour");
      }

      setVisitPlan(data.visitPlan);
      setCurrentStopIndex(0);
      setState("ready");

      // Auto-start voice within 5 seconds (requirement from AGENTS.md)
      // We use a short delay to let the UI render first
      autoStartTimeoutRef.current = setTimeout(async () => {
        if (data.visitPlan && data.visitPlan.stops.length > 0) {
          setState("speaking");
          try {
            await speakText(data.visitPlan.stops[0].shortSpokenText);
            setState("ready");
          } catch {
            setState("ready");
          }
        }
      }, 500); // 500ms delay for UI to settle, well within 5s requirement
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
      setState("error");
    }
  }, [speakText]);

  /**
   * Go to next stop
   */
  const nextStop = useCallback(() => {
    if (!visitPlan) return;

    // Cancel any ongoing speech
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    const nextIndex = currentStopIndex + 1;
    if (nextIndex < visitPlan.stops.length) {
      setCurrentStopIndex(nextIndex);
      // Auto-speak the next stop
      setTimeout(async () => {
        setState("speaking");
        try {
          await speakText(visitPlan.stops[nextIndex].shortSpokenText);
          setState("ready");
        } catch {
          setState("ready");
        }
      }, 300);
    }
  }, [visitPlan, currentStopIndex, speakText]);

  /**
   * Go to previous stop
   */
  const previousStop = useCallback(() => {
    if (!visitPlan) return;

    // Cancel any ongoing speech
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    const prevIndex = currentStopIndex - 1;
    if (prevIndex >= 0) {
      setCurrentStopIndex(prevIndex);
    }
  }, [visitPlan, currentStopIndex]);

  /**
   * Toggle play/pause
   */
  const togglePlayPause = useCallback(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;

    if (state === "speaking") {
      window.speechSynthesis.pause();
      setState("paused");
    } else if (state === "paused") {
      window.speechSynthesis.resume();
      setState("speaking");
    } else if (state === "ready" && currentStop) {
      speakCurrentStop();
    }
  }, [state, currentStop, speakCurrentStop]);

  return {
    state,
    visitPlan,
    currentStopIndex,
    currentStop,
    error,
    generateTour,
    nextStop,
    previousStop,
    togglePlayPause,
    speakCurrentStop,
  };
}

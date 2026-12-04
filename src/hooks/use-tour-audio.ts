"use client";

/**
 * =============================================================================
 * use-tour-audio — Audio playback state for the visit page
 * =============================================================================
 *
 * Manages:
 *   - Spoken text derivation from current stop
 *   - Transcript entry accumulation
 *   - Text-only reading progress tracking
 *   - Narration panel visibility (auto-show/hide + manual toggle)
 *   - Audio description integration (eyes-free engine)
 *   - Silence moment detection (AGENTS.md rule #9)
 */

import { readNumberField } from "./stop-fields";
import { useState, useRef, useEffect, useCallback } from "react";
import {
  buildArtworkAudioDescription,
  type ArtworkAudioDescription,
} from "@/lib/accessibility/eyes-free-engine";
import type { Language } from "@/lib/i18n/languages";
import { toContentLanguage } from "@/lib/i18n/languages";
import type { VisitPlanStop } from "@/types/tour";

export interface TranscriptEntry {
  id: string;
  text: string;
  timestamp: number;
  isCurrent: boolean;
  type: "narration" | "description" | "qa" | "system";
}

export interface UseTourAudioOptions {
  currentStop: VisitPlanStop | null;
  currentStopIndex: number;
  isPlaying: boolean;
  isTextOnlyMode: boolean;
  state: string;
  language: Language;
  audioDescEnabled: boolean;
  a11yAudioDescriptions: boolean;
  speakText: (text: string) => void;
  announce: (message: string, priority: "polite" | "assertive") => void;
  t: { visit: { stop: string } };
}

export function useTourAudio(opts: UseTourAudioOptions) {
  const {
    currentStop,
    currentStopIndex,
    isPlaying,
    isTextOnlyMode,
    state,
    language,
    audioDescEnabled,
    a11yAudioDescriptions,
    speakText,
    announce,
    t,
  } = opts;

  // ── Current spoken text derivation ──────────────────────────────────────
  const [currentSpokenText, setCurrentSpokenText] = useState("");
  const [transcriptEntries, setTranscriptEntries] = useState<TranscriptEntry[]>([]);
  const [currentAudioDesc, setCurrentAudioDesc] = useState<ArtworkAudioDescription | null>(null);

  useEffect(() => {
    if (!currentStop) return;

    const fullNarration =
      currentStop.narrative?.spokenNarration ||
      currentStop.shortSpokenText ||
      "";
    const individualFields = [
      currentStop.arrivalSpoken,
      currentStop.lookAtSpoken,
      currentStop.contextSpoken,
    ].filter(Boolean);
    const individualText = individualFields.join(" ");
    const fullWords = fullNarration.split(/\s+/).length;
    const individualWords = individualText.split(/\s+/).length;

    let fullText: string;
    if (fullNarration.trim() && fullWords > individualWords * 1.5) {
      fullText = fullNarration;
    } else if (individualFields.length > 0) {
      fullText = individualText;
    } else if (fullNarration.trim()) {
      fullText = fullNarration;
    } else {
      fullText = "";
    }
    setCurrentSpokenText(fullText);

    if (fullText.trim()) {
      setTranscriptEntries((prev) => {
        const updated = prev.map((e) => ({ ...e, isCurrent: false }));
        return [
          ...updated,
          {
            id: `stop-${currentStop.id}-${Date.now()}`,
            text: fullText,
            timestamp: Date.now(),
            isCurrent: true,
            type: "narration" as const,
          },
        ].slice(-100);
      });
    }

    // Audio description for visually impaired users
    if (audioDescEnabled || a11yAudioDescriptions) {
      const richAD = buildArtworkAudioDescription(
        currentStop,
        currentStopIndex,
        toContentLanguage(language),
      );
      setCurrentAudioDesc(richAD);
      setTranscriptEntries((prev) => [
        ...prev,
        {
          id: `desc-${currentStop.id}-${Date.now()}`,
          text: richAD.fullSpokenText,
          timestamp: Date.now(),
          isCurrent: false,
          type: "description" as const,
        },
      ]);
      setTimeout(() => speakText(richAD.fullSpokenText), 500);
    } else {
      setCurrentAudioDesc(null);
    }

    announce(`${t.visit.stop} ${currentStop.order}: ${currentStop.title}`, "assertive");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStop?.id, audioDescEnabled, a11yAudioDescriptions]);

  // ── Narration panel visibility ──────────────────────────────────────────
  const [showNarrationText, setShowNarrationText] = useState(true);
  const userToggledTranscript = useRef(false);

  useEffect(() => {
    if (userToggledTranscript.current) return;
    if (isTextOnlyMode) {
      setShowNarrationText(true);
    } else if (isPlaying) {
      setShowNarrationText(false);
    } else if (state === "ready" || state === "paused") {
      setShowNarrationText(true);
    }
  }, [isPlaying, isTextOnlyMode, state]);

  const toggleNarrationText = useCallback((show: boolean) => {
    userToggledTranscript.current = true;
    setShowNarrationText(show);
  }, []);

  // ── Text-only reading progress ─────────────────────────────────────────
  const [textReadProgress, setTextReadProgress] = useState(0);
  const textReadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (textReadTimerRef.current) {
      clearInterval(textReadTimerRef.current);
      textReadTimerRef.current = null;
    }

    if (isTextOnlyMode && currentSpokenText && !isPlaying) {
      setTextReadProgress(0);
      const wordCount = currentSpokenText.split(/\s+/).length;
      const readTimeMs = Math.max(5000, wordCount * 200);
      const intervalMs = 100;
      const steps = readTimeMs / intervalMs;
      let step = 0;

      textReadTimerRef.current = setInterval(() => {
        step++;
        setTextReadProgress(Math.min(1, step / steps));
        if (step >= steps) {
          if (textReadTimerRef.current) clearInterval(textReadTimerRef.current);
        }
      }, intervalMs);
    }

    return () => {
      if (textReadTimerRef.current) clearInterval(textReadTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStop?.id, isTextOnlyMode]);

  // ── Silence moment detection (AGENTS.md rule #9) ───────────────────────
  const [silenceMomentActive, setSilenceMomentActive] = useState(false);

  useEffect(() => {
    if (!isPlaying || !currentStop) return;
    const stopData = currentStop as typeof currentStop & {
      hasFullSilence?: boolean;
      fullSilenceDurationSec?: number;
    };
    if (!stopData.hasFullSilence) return;

    const totalDurationSec = readNumberField(currentStop, "guideScriptDurationSec") || 60;
    const silenceSec = stopData.fullSilenceDurationSec || 8;
    const delayMs = Math.max(0, (totalDurationSec - silenceSec - 2) * 1000);

    const timer = setTimeout(() => setSilenceMomentActive(true), delayMs);
    return () => clearTimeout(timer);
  }, [isPlaying, currentStop, currentStopIndex]);

  useEffect(() => {
    if (!isPlaying && silenceMomentActive) {
      const t = setTimeout(() => setSilenceMomentActive(false), 500);
      return () => clearTimeout(t);
    }
  }, [isPlaying, silenceMomentActive]);

  const handleSilenceComplete = useCallback(() => {
    setSilenceMomentActive(false);
  }, []);

  return {
    currentSpokenText,
    setCurrentSpokenText,
    transcriptEntries,
    currentAudioDesc,
    showNarrationText,
    toggleNarrationText,
    textReadProgress,
    silenceMomentActive,
    handleSilenceComplete,
  };
}

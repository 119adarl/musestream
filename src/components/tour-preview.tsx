"use client";

/**
 * =============================================================================
 * TOUR PREVIEW - Calm, focused preview before walking
 * =============================================================================
 * 
 * Shows what's ahead in a calm, reassuring way:
 * - Simple stop list
 * - Time estimate
 * - One button: Start
 * 
 * REMOVED: Theme cards, regenerate buttons, stats badges
 * The goal is calm confidence, not feature display.
 */

import type { Language } from "@/lib/i18n/languages";
import { getLocalizedTemplate } from "@/lib/i18n/languages";
import { useState, useCallback } from "react";
import { motion } from "framer-motion";
import {
  Play,
  Clock,
  Volume2,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type { VisitPlan, VisitPlanStop } from "@/types/tour";

export interface TourPreviewProps {
  visitPlan: VisitPlan;
  themeName?: string;
  themeQuestion?: string;
  onStartTour: () => void;
  onRegenerate?: () => void;
  isRegenerating?: boolean;
  language?: Language;
}

interface StopPreview {
  order: number;
  title: string;
  hook: string;
  sectionHint: string;
}

function extractHook(stop: VisitPlanStop): string {
  if (stop.narrative?.emotionalHook) {
    return stop.narrative.emotionalHook;
  }
  if (stop.arrivalSpoken) {
    const firstSentence = stop.arrivalSpoken.split(/[.!?]/)[0];
    if (firstSentence && firstSentence.length > 10) {
      return firstSentence.trim() + ".";
    }
  }
  return `Discover ${stop.title}`;
}

function toStopPreviews(stops: VisitPlanStop[]): StopPreview[] {
  return stops.map(stop => ({
    order: stop.order,
    title: stop.title,
    hook: extractHook(stop),
    sectionHint: stop.sectionHint,
  }));
}

const UI_TEXT = {
  en: {
    yourJourney: "Your journey",
    stops: "stops",
    minutes: "min",
    startTour: "Start Tour",
    previewVoice: "Preview voice",
  },
  es: {
    yourJourney: "Tu recorrido",
    stops: "paradas",
    minutes: "min",
    startTour: "Iniciar",
    previewVoice: "Escuchar voz",
  },
  he: {
    yourJourney: "המסלול שלך",
    stops: "עצירות",
    minutes: "דק'",
    startTour: "התחל",
    previewVoice: "האזן",
  },
};

export function TourPreview({
  visitPlan,
  onStartTour,
  language = "en",
}: TourPreviewProps) {
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  
  const text = getLocalizedTemplate(UI_TEXT, language);
  const stops = toStopPreviews(visitPlan.stops);
  const totalTime = visitPlan.estimatedDurationMin;
  
  const handlePreviewVoice = useCallback(async () => {
    if (isPreviewPlaying) return;
    setIsPreviewPlaying(true);
    
    try {
      const firstStop = visitPlan.stops[0];
      const textToSpeak = firstStop?.arrivalSpoken || 
                          firstStop?.shortSpokenText ||
                          `Welcome. Let me show you ${firstStop?.title}.`;
      
      const response = await fetch("/api/voice/sample", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textToSpeak,
          stopId: firstStop?.id,
          language,
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.audioUrl) {
          const audio = new Audio(data.audioUrl);
          audio.onended = () => setIsPreviewPlaying(false);
          audio.onerror = () => setIsPreviewPlaying(false);
          await audio.play();
          return;
        }
      }
      
      // Browser TTS fallback is FORBIDDEN.
      // If the neural TTS API failed, we stay silent and fall back to text-only.
      if (process.env.NODE_ENV === "development") {
        console.warn("[TTS] Neural preview unavailable — browser TTS is forbidden. Text-only fallback.");
      }
      setIsPreviewPlaying(false);
    } catch {
      setIsPreviewPlaying(false);
    }
  }, [visitPlan, isPreviewPlaying, language]);
  
  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header — read-only info, ok for top zone */}
      <header className="px-6 pt-10 pb-6 safe-area-top">
        <p className="text-base text-muted-foreground mb-2">
          {text.yourJourney}
        </p>
        <h1 className="font-serif text-3xl text-foreground leading-tight">
          {visitPlan.museumName}
        </h1>
        <div className="flex items-center gap-2 mt-3 text-base text-muted-foreground">
          <Clock className="w-5 h-5" />
          <span>{stops.length} {text.stops} · {totalTime} {text.minutes}</span>
        </div>
      </header>
      
      {/* Stop list - simple, scrollable */}
      <div className="flex-1 overflow-y-auto px-6">
        <div className="space-y-6 pb-6">
          {stops.map((stop, index) => (
            <motion.div
              key={stop.order}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              className="flex gap-3"
            >
              {/* Number */}
              <div className={`
                w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold shrink-0
                ${index === 0 
                  ? "bg-[var(--terracotta)] text-white" 
                  : "bg-muted text-muted-foreground"
                }
              `}>
                {stop.order}
              </div>
              
              {/* Content */}
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-foreground text-base">
                  {stop.title}
                </h3>
                <p className="text-sm text-muted-foreground mt-1 line-clamp-2 leading-relaxed">
                  {stop.hook}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
      
      {/* Footer — primary actions in thumb zone */}
      <div className="p-6 safe-area-bottom space-y-3">
        {/* Start button — primary, largest target */}
        <Button
          onClick={onStartTour}
          className="w-full h-16 text-lg font-bold rounded-2xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 shadow-lg"
        >
          <Play className="w-6 h-6 mr-2" />
          {text.startTour}
        </Button>

        {/* Preview voice — secondary, still a proper button */}
        <button
          onClick={handlePreviewVoice}
          disabled={isPreviewPlaying}
          className="w-full min-h-[48px] py-3 text-base text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-2 disabled:opacity-50 rounded-xl"
        >
          {isPreviewPlaying ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Volume2 className="w-5 h-5" />
          )}
          {text.previewVoice}
        </button>
      </div>
    </div>
  );
}

export default TourPreview;

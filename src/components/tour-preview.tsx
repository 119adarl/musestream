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
  language?: "en" | "es" | "he";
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
  
  const text = UI_TEXT[language] || UI_TEXT.en;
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
      
      // Fallback
      const utterance = new SpeechSynthesisUtterance(textToSpeak);
      utterance.lang = language === "es" ? "es-ES" : language === "he" ? "he-IL" : "en-US";
      utterance.rate = 0.9;
      utterance.onend = () => setIsPreviewPlaying(false);
      utterance.onerror = () => setIsPreviewPlaying(false);
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsPreviewPlaying(false);
    }
  }, [visitPlan, isPreviewPlaying, language]);
  
  return (
    <div className="flex flex-col h-full bg-background">
      {/* Header */}
      <header className="px-6 pt-10 pb-6 safe-area-top">
        <p className="text-sm text-muted-foreground mb-2">
          {text.yourJourney}
        </p>
        <h1 className="font-serif text-3xl text-foreground">
          {visitPlan.museumName}
        </h1>
        <div className="flex items-center gap-1 mt-3 text-sm text-muted-foreground">
          <Clock className="w-4 h-4" />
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
                w-7 h-7 rounded-full flex items-center justify-center text-sm font-medium shrink-0
                ${index === 0 
                  ? "bg-[var(--terracotta)] text-white" 
                  : "bg-muted text-muted-foreground"
                }
              `}>
                {stop.order}
              </div>
              
              {/* Content */}
              <div className="flex-1 min-w-0">
                <h3 className="font-medium text-foreground">
                  {stop.title}
                </h3>
                <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">
                  {stop.hook}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
      
      {/* Footer - clean, focused */}
      <div className="p-6 safe-area-bottom">
        {/* Preview voice - subtle */}
        <button
          onClick={handlePreviewVoice}
          disabled={isPreviewPlaying}
          className="w-full mb-4 py-3 text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {isPreviewPlaying ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Volume2 className="w-4 h-4" />
          )}
          {text.previewVoice}
        </button>
        
        {/* Start button - primary */}
        <Button
          onClick={onStartTour}
          className="w-full h-14 text-lg font-medium rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90"
        >
          <Play className="w-5 h-5 mr-2" />
          {text.startTour}
        </Button>
      </div>
    </div>
  );
}

export default TourPreview;

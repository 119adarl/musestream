"use client";

/**
 * =============================================================================
 * TOUR PREVIEW COMPONENT
 * =============================================================================
 * 
 * Shows a preview of the tour BEFORE starting audio:
 * - Theme title
 * - Stop list with 1-sentence hook each
 * - Total time estimate
 * - "Preview voice sample" button for Stop 1
 * 
 * PURPOSE: Makes it obvious if the tour is real before walking.
 */

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Pause,
  Clock,
  MapPin,
  Sparkles,
  ChevronRight,
  Volume2,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { VisitPlan, VisitPlanStop } from "@/types/tour";

// =============================================================================
// TYPES
// =============================================================================

export interface TourPreviewProps {
  /** The generated tour to preview */
  visitPlan: VisitPlan;
  /** Theme name (if available from two-stage generation) */
  themeName?: string;
  /** Theme central question */
  themeQuestion?: string;
  /** Callback when user confirms to start the tour */
  onStartTour: () => void;
  /** Callback when user wants to regenerate */
  onRegenerate?: () => void;
  /** Whether the tour is being regenerated */
  isRegenerating?: boolean;
  /** Language for UI */
  language?: "en" | "es" | "he";
}

interface StopPreview {
  order: number;
  title: string;
  hook: string;
  durationMin: number;
  sectionHint: string;
}

// =============================================================================
// HOOK EXTRACTION
// =============================================================================

/**
 * Extract a 1-sentence hook from stop data
 */
function extractHook(stop: VisitPlanStop): string {
  // Priority: narrative hook > arrival spoken > context > fallback
  if (stop.narrative?.emotionalHook) {
    return stop.narrative.emotionalHook;
  }
  
  if (stop.arrivalSpoken) {
    // Get first sentence
    const firstSentence = stop.arrivalSpoken.split(/[.!?]/)[0];
    if (firstSentence && firstSentence.length > 10) {
      return firstSentence.trim() + ".";
    }
  }
  
  if (stop.contextSpoken) {
    const firstSentence = stop.contextSpoken.split(/[.!?]/)[0];
    if (firstSentence && firstSentence.length > 10) {
      return firstSentence.trim() + ".";
    }
  }
  
  // Fallback
  return `Discover "${stop.title}" on this tour.`;
}

/**
 * Convert VisitPlanStops to preview format
 */
function toStopPreviews(stops: VisitPlanStop[]): StopPreview[] {
  return stops.map(stop => ({
    order: stop.order,
    title: stop.title,
    hook: extractHook(stop),
    durationMin: stop.durationMin,
    sectionHint: stop.sectionHint,
  }));
}

// =============================================================================
// UI TEXT
// =============================================================================

const UI_TEXT = {
  en: {
    yourTour: "Your Tour",
    stops: "stops",
    minutes: "minutes",
    totalTime: "Total time",
    previewVoice: "Preview voice",
    playing: "Playing...",
    startTour: "Start Tour",
    regenerate: "Try different stops",
    theme: "Theme",
    question: "Question",
    stopPrefix: "Stop",
  },
  es: {
    yourTour: "Tu Tour",
    stops: "paradas",
    minutes: "minutos",
    totalTime: "Tiempo total",
    previewVoice: "Escuchar voz",
    playing: "Reproduciendo...",
    startTour: "Iniciar Tour",
    regenerate: "Probar otras paradas",
    theme: "Tema",
    question: "Pregunta",
    stopPrefix: "Parada",
  },
  he: {
    yourTour: "הסיור שלך",
    stops: "עצירות",
    minutes: "דקות",
    totalTime: "זמן כולל",
    previewVoice: "האזן לקול",
    playing: "מנגן...",
    startTour: "התחל סיור",
    regenerate: "נסה עצירות אחרות",
    theme: "נושא",
    question: "שאלה",
    stopPrefix: "עצירה",
  },
};

// =============================================================================
// STOP CARD COMPONENT
// =============================================================================

interface StopCardProps {
  stop: StopPreview;
  isFirst: boolean;
  isLast: boolean;
  isPlaying: boolean;
  onPreviewVoice?: () => void;
  text: typeof UI_TEXT.en;
}

function StopCard({ stop, isFirst, isLast, isPlaying, onPreviewVoice, text }: StopCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: stop.order * 0.05 }}
      className="relative"
    >
      {/* Connector line */}
      {!isLast && (
        <div className="absolute left-4 top-12 w-0.5 h-[calc(100%-24px)] bg-border" />
      )}
      
      <div className="flex gap-3">
        {/* Order number */}
        <div className={`
          w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium shrink-0
          ${isFirst 
            ? "bg-[var(--terracotta)] text-white" 
            : "bg-muted text-muted-foreground"
          }
        `}>
          {stop.order}
        </div>
        
        {/* Content */}
        <div className="flex-1 pb-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="font-medium text-foreground leading-tight">
                {stop.title}
              </h4>
              <p className="text-xs text-muted-foreground mt-0.5">
                {stop.sectionHint}
              </p>
            </div>
            <span className="text-xs text-muted-foreground shrink-0">
              {stop.durationMin} min
            </span>
          </div>
          
          <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
            {stop.hook}
          </p>
          
          {/* Preview button for first stop only */}
          {isFirst && onPreviewVoice && (
            <Button
              variant="outline"
              size="sm"
              onClick={onPreviewVoice}
              disabled={isPlaying}
              className="mt-3 h-8"
            >
              {isPlaying ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                  {text.playing}
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 mr-2" />
                  {text.previewVoice}
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function TourPreview({
  visitPlan,
  themeName,
  themeQuestion,
  onStartTour,
  onRegenerate,
  isRegenerating = false,
  language = "en",
}: TourPreviewProps) {
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [previewComplete, setPreviewComplete] = useState(false);
  
  const text = UI_TEXT[language] || UI_TEXT.en;
  const stops = toStopPreviews(visitPlan.stops);
  const totalTime = visitPlan.estimatedDurationMin;
  
  // Preview voice for Stop 1
  const handlePreviewVoice = useCallback(async () => {
    if (isPreviewPlaying) return;
    
    setIsPreviewPlaying(true);
    setPreviewComplete(false);
    
    try {
      // Get the first stop's spoken text
      const firstStop = visitPlan.stops[0];
      const textToSpeak = firstStop?.arrivalSpoken || 
                          firstStop?.shortSpokenText ||
                          `Welcome. Let me show you "${firstStop?.title}".`;
      
      // Call the voice sample API
      const response = await fetch("/api/voice/sample", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: textToSpeak,
          stopId: firstStop?.id,
          language,
        }),
      });
      
      if (!response.ok) {
        throw new Error("Failed to generate voice sample");
      }
      
      const data = await response.json();
      
      if (data.audioUrl) {
        // Play the audio
        const audio = new Audio(data.audioUrl);
        audio.onended = () => {
          setIsPreviewPlaying(false);
          setPreviewComplete(true);
        };
        audio.onerror = () => {
          setIsPreviewPlaying(false);
        };
        await audio.play();
      } else {
        // Fallback: use Web Speech API for demo
        const utterance = new SpeechSynthesisUtterance(textToSpeak);
        utterance.lang = language === "es" ? "es-ES" : language === "he" ? "he-IL" : "en-US";
        utterance.rate = 0.9;
        utterance.onend = () => {
          setIsPreviewPlaying(false);
          setPreviewComplete(true);
        };
        utterance.onerror = () => {
          setIsPreviewPlaying(false);
        };
        window.speechSynthesis.speak(utterance);
      }
    } catch (err) {
      console.error("Voice preview error:", err);
      setIsPreviewPlaying(false);
    }
  }, [visitPlan, isPreviewPlaying, language]);
  
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="flex flex-col h-full"
    >
      {/* Header */}
      <div className="px-6 pt-6 pb-4">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-5 h-5 text-[var(--terracotta)]" />
          <span className="text-sm font-medium text-muted-foreground uppercase tracking-wide">
            {text.yourTour}
          </span>
        </div>
        
        <h2 className="font-serif text-2xl text-foreground">
          {visitPlan.museumName}
        </h2>
        
        {/* Stats */}
        <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-4 h-4" />
            <span>{stops.length} {text.stops}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="w-4 h-4" />
            <span>{totalTime} {text.minutes}</span>
          </div>
        </div>
        
        {/* Theme (if available) */}
        {themeName && (
          <Card className="mt-4 bg-muted/50 border-dashed">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-full bg-[var(--terracotta)]/10 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4 text-[var(--terracotta)]" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">
                    {text.theme}
                  </p>
                  <p className="font-medium text-foreground">
                    {themeName}
                  </p>
                  {themeQuestion && (
                    <p className="text-sm text-muted-foreground mt-1 italic">
                      "{themeQuestion}"
                    </p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
      
      {/* Stop list */}
      <ScrollArea className="flex-1 px-6">
        <div className="py-2">
          {stops.map((stop, index) => (
            <StopCard
              key={stop.order}
              stop={stop}
              isFirst={index === 0}
              isLast={index === stops.length - 1}
              isPlaying={isPreviewPlaying && index === 0}
              onPreviewVoice={index === 0 ? handlePreviewVoice : undefined}
              text={text}
            />
          ))}
        </div>
      </ScrollArea>
      
      {/* Footer */}
      <div className="p-6 border-t bg-background/80 backdrop-blur-sm safe-area-bottom">
        {previewComplete && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400 mb-4"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Voice preview complete</span>
          </motion.div>
        )}
        
        <Button
          onClick={onStartTour}
          disabled={isRegenerating}
          className="w-full h-14 text-lg font-medium bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90"
        >
          <Play className="w-5 h-5 mr-2" />
          {text.startTour}
          <ChevronRight className="w-5 h-5 ml-2" />
        </Button>
        
        {onRegenerate && (
          <Button
            variant="ghost"
            onClick={onRegenerate}
            disabled={isRegenerating}
            className="w-full mt-2 text-muted-foreground"
          >
            {isRegenerating ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Regenerating...
              </>
            ) : (
              text.regenerate
            )}
          </Button>
        )}
      </div>
    </motion.div>
  );
}

export default TourPreview;

"use client";

/**
 * Live Captions Component
 * 
 * Displays real-time captions and full transcripts for all spoken audio.
 * Essential for visitors with hearing impairments.
 */

import type { Language } from "@/lib/i18n/languages";
import React, { useState, useEffect, useRef, useCallback, useSyncExternalStore } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Captions, 
  CaptionsOff, 
  ScrollText, 
  ChevronDown, 
  ChevronUp,
  Volume2,
  VolumeX,
  Settings2,
  Download
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

interface CaptionEntry {
  id: string;
  text: string;
  timestamp: number;
  isCurrent: boolean;
  type: "narration" | "description" | "qa" | "system";
}

/**
 * Append-only caption log kept outside React state. Narration text arrives
 * as a stream of prop changes; each one is an event that is pushed into the
 * log from an effect and read back with useSyncExternalStore.
 */
function createCaptionLog(initial: CaptionEntry[]) {
  let entries = initial;
  const listeners = new Set<() => void>();
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => entries,
    append(entry: CaptionEntry) {
      // Mark previous entries as not current; keep the last 50
      entries = [...entries.map(e => ({ ...e, isCurrent: false })), entry].slice(-50);
      listeners.forEach(listener => listener());
    },
  };
}

interface LiveCaptionsProps {
  /** Current spoken text */
  currentText: string;
  /** Whether audio is currently playing */
  isPlaying: boolean;
  /** Caption history for transcript */
  history?: CaptionEntry[];
  /** Callback when caption text changes */
  onTextChange?: (text: string) => void;
  /** Show captions initially */
  defaultVisible?: boolean;
  /** Allow transcript view toggle */
  showTranscriptToggle?: boolean;
  /** Font size override */
  fontSize?: "normal" | "large" | "extra-large";
  /** High contrast mode */
  highContrast?: boolean;
  /** Position on screen */
  position?: "top" | "bottom";
  /** Compact mode for mobile */
  compact?: boolean;
}

export function LiveCaptions({
  currentText,
  isPlaying,
  history = [],
  onTextChange,
  defaultVisible = true,
  showTranscriptToggle = true,
  fontSize = "normal",
  highContrast = false,
  position = "bottom",
  compact = false,
}: LiveCaptionsProps) {
  const { t, language } = useI18n();
  const [isVisible, setIsVisible] = useState(defaultVisible);
  const [showTranscript, setShowTranscript] = useState(false);
  const [captionLog] = useState(() => createCaptionLog(history));
  const captionHistory = useSyncExternalStore(
    captionLog.subscribe,
    captionLog.getSnapshot,
    captionLog.getSnapshot,
  );
  const transcriptRef = useRef<HTMLDivElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);

  // Add new caption to history when text changes
  useEffect(() => {
    if (currentText && currentText.trim()) {
      captionLog.append({
        id: `caption-${Date.now()}`,
        text: currentText,
        timestamp: Date.now(),
        isCurrent: true,
        type: "narration",
      });
      
      onTextChange?.(currentText);
    }
  }, [currentText, onTextChange, captionLog]);

  // Auto-scroll transcript to bottom
  useEffect(() => {
    if (showTranscript && transcriptRef.current) {
      transcriptRef.current.scrollTop = transcriptRef.current.scrollHeight;
    }
  }, [captionHistory, showTranscript]);

  // Export transcript as text
  const downloadTranscript = useCallback(() => {
    const text = captionHistory
      .map(e => {
        const time = new Date(e.timestamp).toLocaleTimeString();
        return `[${time}] ${e.text}`;
      })
      .join("\n\n");
    
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `museum-tour-transcript-${new Date().toISOString().split("T")[0]}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }, [captionHistory]);

  // Get font size class
  const fontSizeClass = fontSize === "large" 
    ? "text-lg" 
    : fontSize === "extra-large" 
    ? "text-xl" 
    : "text-base";

  // Get contrast classes
  const contrastClass = highContrast
    ? "bg-black text-yellow-300 border-yellow-300"
    : "bg-black/85 text-white";

  if (!isVisible && !showTranscript) {
    return (
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setIsVisible(true)}
        className="fixed bottom-24 right-4 z-40 bg-background/80 backdrop-blur-sm"
        aria-label="Show captions"
      >
        <CaptionsOff className="w-5 h-5" />
      </Button>
    );
  }

  return (
    <AnimatePresence mode="wait">
      {/* Caption display area */}
      {isVisible && !showTranscript && (
        <motion.div
          initial={{ opacity: 0, y: position === "bottom" ? 20 : -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: position === "bottom" ? 20 : -20 }}
          className={cn(
            "fixed left-4 right-4 z-40 rounded-xl p-4 shadow-2xl",
            contrastClass,
            position === "bottom" ? "bottom-28" : "top-20",
            compact && "p-2"
          )}
          role="region"
          aria-live="polite"
          aria-label="Live captions"
          ref={captionRef}
        >
          {/* Header with controls */}
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Captions className="w-4 h-4" />
              <span className="text-xs font-medium uppercase tracking-wider opacity-70">
                {language === "he" ? "כתוביות" : language === "es" ? "Subtítulos" : "Captions"}
              </span>
              {isPlaying && (
                <span className="flex items-center gap-1">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                  </span>
                </span>
              )}
            </div>
            
            <div className="flex items-center gap-1">
              {showTranscriptToggle && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowTranscript(true)}
                  className="h-7 w-7 p-0 text-current hover:bg-white/20"
                  aria-label="View full transcript"
                >
                  <ScrollText className="w-4 h-4" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsVisible(false)}
                className="h-7 w-7 p-0 text-current hover:bg-white/20"
                aria-label="Hide captions"
              >
                <CaptionsOff className="w-4 h-4" />
              </Button>
            </div>
          </div>
          
          {/* Caption text */}
          <p className={cn(
            fontSizeClass,
            "leading-relaxed",
            compact && "line-clamp-2"
          )}>
            {currentText || (
              <span className="opacity-50 italic">
                {language === "he" 
                  ? "הכתוביות יופיעו כאן..." 
                  : language === "es"
                  ? "Los subtítulos aparecerán aquí..."
                  : "Captions will appear here..."}
              </span>
            )}
          </p>
        </motion.div>
      )}

      {/* Full transcript view */}
      {showTranscript && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className={cn(
            "fixed inset-4 z-50 rounded-2xl flex flex-col shadow-2xl",
            contrastClass
          )}
          role="dialog"
          aria-label="Full transcript"
          aria-modal="true"
        >
          {/* Transcript header */}
          <div className="flex items-center justify-between p-4 border-b border-white/20">
            <div className="flex items-center gap-2">
              <ScrollText className="w-5 h-5" />
              <h2 className="font-semibold">
                {language === "he" 
                  ? "תמליל מלא" 
                  : language === "es"
                  ? "Transcripción completa"
                  : "Full Transcript"}
              </h2>
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={downloadTranscript}
                className="text-current hover:bg-white/20"
                aria-label="Download transcript"
              >
                <Download className="w-4 h-4 mr-2" />
                {language === "he" ? "הורד" : language === "es" ? "Descargar" : "Download"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowTranscript(false)}
                className="h-8 w-8 p-0 text-current hover:bg-white/20"
                aria-label="Close transcript"
              >
                ×
              </Button>
            </div>
          </div>
          
          {/* Transcript content */}
          <div
            ref={transcriptRef}
            className="flex-1 overflow-y-auto p-4 space-y-4"
          >
            {captionHistory.length === 0 ? (
              <p className="opacity-50 italic text-center">
                {language === "he" 
                  ? "התמליל יופיע כאן במהלך הסיור"
                  : language === "es"
                  ? "La transcripción aparecerá aquí durante el tour"
                  : "Transcript will appear here during the tour"}
              </p>
            ) : (
              captionHistory.map((entry) => (
                <div
                  key={entry.id}
                  className={cn(
                    "p-3 rounded-lg",
                    entry.isCurrent ? "bg-white/10" : "bg-transparent",
                    fontSizeClass
                  )}
                >
                  <div className="flex items-center gap-2 mb-1 text-xs opacity-50">
                    <span>{new Date(entry.timestamp).toLocaleTimeString()}</span>
                    {entry.type === "description" && (
                      <span className="bg-blue-500/30 px-1.5 rounded text-xs">
                        {language === "he" ? "תיאור" : "Description"}
                      </span>
                    )}
                    {entry.type === "qa" && (
                      <span className="bg-green-500/30 px-1.5 rounded text-xs">
                        {language === "he" ? "שאלה ותשובה" : "Q&A"}
                      </span>
                    )}
                  </div>
                  <p className="leading-relaxed">{entry.text}</p>
                </div>
              ))
            )}
          </div>
          
          {/* Current caption at bottom */}
          {currentText && (
            <div className={cn(
              "p-4 border-t border-white/20",
              "bg-white/10"
            )}>
              <div className="flex items-center gap-2 mb-1">
                {isPlaying && (
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                  </span>
                )}
                <span className="text-xs uppercase tracking-wider opacity-70">
                  {language === "he" ? "עכשיו מדבר" : language === "es" ? "Hablando ahora" : "Now speaking"}
                </span>
              </div>
              <p className={cn(fontSizeClass, "leading-relaxed")}>
                {currentText}
              </p>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Minimal caption indicator for when captions are off
 */
export function CaptionToggleButton({
  isEnabled,
  onToggle,
}: {
  isEnabled: boolean;
  onToggle: () => void;
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={onToggle}
      className={cn(
        "h-10 w-10 p-0",
        isEnabled && "bg-[var(--terracotta)]/10"
      )}
      aria-label={isEnabled ? "Disable captions" : "Enable captions"}
      aria-pressed={isEnabled}
    >
      {isEnabled ? (
        <Captions className="w-5 h-5 text-[var(--terracotta)]" />
      ) : (
        <CaptionsOff className="w-5 h-5" />
      )}
    </Button>
  );
}

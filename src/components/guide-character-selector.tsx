"use client";

/**
 * =============================================================================
 * GUIDE CHARACTER SELECTOR
 * =============================================================================
 * 
 * Allows users to choose from distinct guide personalities during onboarding.
 * 
 * Personalities:
 * - Warm Companion: Friendly, conversational
 * - Professional Docent: Authoritative, educational
 * - Storyteller: Dramatic, expressive
 * - Energetic Friend: Upbeat, fun
 * 
 * Each personality has:
 * - Distinct ElevenLabs voice
 * - SSML style parameters (rate, pitch, emphasis)
 * - "Preview voice" button
 */

import { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Volume2, Mic2, Play, Square, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";
import type { Language } from "@/lib/i18n/languages";
import { 
  type GuideCharacter, 
  GUIDE_CHARACTERS,
  getAllGuideCharacters,
  getPreviewTextForCharacter,
} from "@/lib/tts/client";

interface GuideCharacterSelectorProps {
  currentCharacter: GuideCharacter;
  onCharacterChange: (character: GuideCharacter) => void;
  className?: string;
  /** Show expanded view with more details */
  expanded?: boolean;
}

export function GuideCharacterSelector({
  currentCharacter,
  onCharacterChange,
  className = "",
  expanded = true,
}: GuideCharacterSelectorProps) {
  const { language } = useI18n();
  const characters = getAllGuideCharacters();
  const [previewingCharacter, setPreviewingCharacter] = useState<GuideCharacter | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreview = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPreviewingCharacter(null);
  }, []);

  const handlePreviewVoice = useCallback(async (character: GuideCharacter) => {
    // Stop any existing preview
    stopPreview();
    setPreviewError(null);
    setPreviewingCharacter(character);
    
    try {
      // Get character-specific preview text
      const previewText = getPreviewTextForCharacter(character, language as Language);
      
      // Request a short sample from the TTS API
      const response = await fetch("/api/voice/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          character,
          language,
          text: previewText,
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.audio) {
          const audio = new Audio(`data:audio/mp3;base64,${data.audio}`);
          audioRef.current = audio;
          audio.onended = () => {
            setPreviewingCharacter(null);
            audioRef.current = null;
          };
          audio.onerror = () => {
            setPreviewError("Audio playback failed");
            setPreviewingCharacter(null);
            audioRef.current = null;
          };
          await audio.play();
        } else {
          setPreviewError("No audio returned");
          setPreviewingCharacter(null);
        }
      } else {
        const errorData = await response.json().catch(() => ({}));
        setPreviewError(errorData.error || "Preview unavailable");
        setPreviewingCharacter(null);
      }
    } catch (error) {
      console.error("Voice preview error:", error);
      setPreviewError("Preview failed");
      setPreviewingCharacter(null);
    }
  }, [language, stopPreview]);

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-foreground flex items-center gap-2">
          <Mic2 className="w-4 h-4 text-[var(--sage)]" />
          Choose Your Guide
        </label>
        {previewError && (
          <span className="text-xs text-destructive">{previewError}</span>
        )}
      </div>
      
      {/* Character cards */}
      <div className="space-y-3">
        {characters.map((char) => {
          const isSelected = currentCharacter === char.id;
          const isPreviewing = previewingCharacter === char.id;
          
          return (
            <motion.div
              key={char.id}
              layout
              className={`relative rounded-xl border-2 transition-all overflow-hidden ${
                isSelected
                  ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5"
                  : "border-border hover:border-muted-foreground bg-card"
              }`}
            >
              {/* Main button area */}
              <button
                onClick={() => onCharacterChange(char.id)}
                className="w-full p-4 text-left flex items-start gap-4"
              >
                {/* Character emoji/avatar */}
                <div className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center text-2xl ${
                  isSelected 
                    ? "bg-[var(--terracotta)]/20" 
                    : "bg-muted"
                }`}>
                  {char.emoji}
                </div>
                
                {/* Character info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className={`font-semibold ${
                      isSelected ? "text-[var(--terracotta)]" : "text-foreground"
                    }`}>
                      {char.name[language as Language] || char.name.en}
                    </h3>
                    {isSelected && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--terracotta)] text-white text-xs"
                      >
                        <Check className="w-3 h-3" />
                        Selected
                      </motion.div>
                    )}
                  </div>
                  
                  {/* Tagline */}
                  <p className="text-sm text-muted-foreground">
                    {char.tagline[language as Language] || char.tagline.en}
                  </p>
                  
                  {/* Full description (expanded view) */}
                  {expanded && (
                    <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                      {char.description[language as Language] || char.description.en}
                    </p>
                  )}
                  
                  {/* Best for tags (expanded view) */}
                  {expanded && char.bestFor && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {char.bestFor.slice(0, 3).map((tag, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-muted text-muted-foreground"
                        >
                          <Sparkles className="w-3 h-3" />
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </button>
              
              {/* Preview voice button - always visible */}
              <div className="absolute top-4 right-4">
                <Button
                  variant={isPreviewing ? "default" : "outline"}
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isPreviewing) {
                      stopPreview();
                    } else {
                      handlePreviewVoice(char.id);
                    }
                  }}
                  disabled={previewingCharacter !== null && !isPreviewing}
                  className={`h-9 gap-2 ${
                    isPreviewing 
                      ? "bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white" 
                      : ""
                  }`}
                >
                  <AnimatePresence mode="wait">
                    {isPreviewing ? (
                      <motion.div
                        key="playing"
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.8, opacity: 0 }}
                        className="flex items-center gap-2"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        <span className="text-xs">Stop</span>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="idle"
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.8, opacity: 0 }}
                        className="flex items-center gap-2"
                      >
                        <Play className="w-3 h-3" />
                        <span className="text-xs">Preview</span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Button>
              </div>
              
              {/* Playing indicator bar */}
              {isPreviewing && (
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{ duration: 5, ease: "linear" }}
                  className="absolute bottom-0 left-0 right-0 h-1 bg-[var(--terracotta)] origin-left"
                />
              )}
            </motion.div>
          );
        })}
      </div>
      
      {/* Helper text */}
      <p className="text-xs text-muted-foreground text-center">
        Tap <Play className="w-3 h-3 inline mx-1" /> to hear each guide&apos;s voice
      </p>
    </div>
  );
}

/**
 * Compact version for settings/preferences
 */
export function GuideCharacterSelectorCompact({
  currentCharacter,
  onCharacterChange,
}: Omit<GuideCharacterSelectorProps, 'expanded'>) {
  const { language } = useI18n();
  const characters = getAllGuideCharacters();

  return (
    <div className="grid grid-cols-2 gap-2">
      {characters.map((char) => {
        const isSelected = currentCharacter === char.id;
        return (
          <button
            key={char.id}
            onClick={() => onCharacterChange(char.id)}
            className={`p-3 rounded-lg border-2 transition-all text-center ${
              isSelected
                ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5"
                : "border-border hover:border-muted-foreground"
            }`}
          >
            <span className="text-xl">{char.emoji}</span>
            <p className={`text-sm font-medium mt-1 ${
              isSelected ? "text-[var(--terracotta)]" : "text-foreground"
            }`}>
              {char.name[language as Language] || char.name.en}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {char.tagline[language as Language] || char.tagline.en}
            </p>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Current guide indicator for header/footer
 */
export function CurrentGuideIndicator({
  character,
  onClick,
}: {
  character: GuideCharacter;
  onClick?: () => void;
}) {
  const { language } = useI18n();
  const charInfo = GUIDE_CHARACTERS[character];
  
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted hover:bg-muted/80 transition-colors"
    >
      <span className="text-sm">{charInfo.emoji}</span>
      <span className="text-xs font-medium text-foreground">
        {charInfo.name[language as Language] || charInfo.name.en}
      </span>
      <Volume2 className="w-3 h-3 text-muted-foreground" />
    </button>
  );
}

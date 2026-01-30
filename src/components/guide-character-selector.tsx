"use client";

/**
 * Guide Character Selector Component
 * 
 * Allows users to choose from distinct guide personalities,
 * each with its own voice style and narration approach.
 */

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Volume2, Mic2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";
import { 
  type GuideCharacter, 
  GUIDE_CHARACTERS,
  getAllGuideCharacters,
} from "@/lib/tts";

interface GuideCharacterSelectorProps {
  currentCharacter: GuideCharacter;
  onCharacterChange: (character: GuideCharacter) => void;
  className?: string;
}

export function GuideCharacterSelector({
  currentCharacter,
  onCharacterChange,
  className = "",
}: GuideCharacterSelectorProps) {
  const { language } = useI18n();
  const characters = getAllGuideCharacters();
  const [previewingCharacter, setPreviewingCharacter] = useState<GuideCharacter | null>(null);

  const handlePreviewVoice = async (character: GuideCharacter) => {
    setPreviewingCharacter(character);
    
    try {
      // Request a short sample from the TTS API
      const response = await fetch("/api/voice/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          character,
          language,
          text: language === "he" 
            ? "שלום וברוכים הבאים למוזיאון"
            : language === "es"
            ? "Hola y bienvenidos al museo"
            : "Welcome to the museum. I'll be your guide today.",
        }),
      });
      
      if (response.ok) {
        const data = await response.json();
        if (data.audio) {
          const audio = new Audio(`data:audio/mp3;base64,${data.audio}`);
          audio.onended = () => setPreviewingCharacter(null);
          audio.onerror = () => setPreviewingCharacter(null);
          await audio.play();
        } else {
          setPreviewingCharacter(null);
        }
      } else {
        setPreviewingCharacter(null);
      }
    } catch (error) {
      console.error("Voice preview error:", error);
      setPreviewingCharacter(null);
    }
  };

  return (
    <div className={`space-y-3 ${className}`}>
      <label className="text-sm font-medium text-foreground flex items-center gap-2">
        <Mic2 className="w-4 h-4 text-[var(--sage)]" />
        Guide Voice
      </label>
      
      <div className="space-y-2">
        {characters.map((char) => (
          <motion.button
            key={char.id}
            onClick={() => onCharacterChange(char.id)}
            className={`w-full p-4 rounded-xl border-2 transition-all text-left flex items-center justify-between ${
              currentCharacter === char.id
                ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5"
                : "border-border hover:border-muted-foreground"
            }`}
            whileTap={{ scale: 0.98 }}
          >
            <div className="flex items-start gap-3 flex-1">
              {/* Character emoji */}
              <span className="text-2xl">{char.emoji}</span>
              
              {/* Character info */}
              <div className="flex-1 min-w-0">
                <p className={`font-medium ${
                  currentCharacter === char.id ? "text-[var(--terracotta)]" : "text-foreground"
                }`}>
                  {char.name[language]}
                </p>
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {char.description[language]}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-2 ml-2">
              {/* Preview button */}
              <Button
                variant="ghost"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePreviewVoice(char.id);
                }}
                disabled={previewingCharacter !== null}
                className="h-8 w-8 p-0 rounded-full"
              >
                <AnimatePresence mode="wait">
                  {previewingCharacter === char.id ? (
                    <motion.div
                      key="playing"
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.8, opacity: 0 }}
                      className="flex items-center justify-center"
                    >
                      <span className="relative flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--terracotta)] opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-[var(--terracotta)]"></span>
                      </span>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="idle"
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.8, opacity: 0 }}
                    >
                      <Volume2 className="h-4 w-4 text-muted-foreground" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </Button>
              
              {/* Selection indicator */}
              {currentCharacter === char.id && (
                <Check className="w-5 h-5 text-[var(--terracotta)]" />
              )}
            </div>
          </motion.button>
        ))}
      </div>
      
      {/* Helper text */}
      <p className="text-xs text-muted-foreground text-center mt-2">
        Tap the speaker icon to preview each voice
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
}: GuideCharacterSelectorProps) {
  const { language } = useI18n();
  const characters = getAllGuideCharacters();

  return (
    <div className="grid grid-cols-2 gap-2">
      {characters.map((char) => (
        <button
          key={char.id}
          onClick={() => onCharacterChange(char.id)}
          className={`p-3 rounded-lg border-2 transition-all text-center ${
            currentCharacter === char.id
              ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5"
              : "border-border hover:border-muted-foreground"
          }`}
        >
          <span className="text-xl">{char.emoji}</span>
          <p className={`text-sm font-medium mt-1 ${
            currentCharacter === char.id ? "text-[var(--terracotta)]" : "text-foreground"
          }`}>
            {char.name[language]}
          </p>
        </button>
      ))}
    </div>
  );
}

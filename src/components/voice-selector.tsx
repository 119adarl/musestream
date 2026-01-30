"use client";

/**
 * Voice Selector Component
 * Allows users to choose their preferred TTS voice and settings
 * Supports Hebrew, English, and Spanish voices with different personalities
 */

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Volume2, ChevronDown, Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/context";
import type { Language } from "@/lib/i18n/languages";
import type { VoiceProfile, VoicePersonality, VoiceGender } from "@/lib/tts/types";

interface VoiceSelectorProps {
  /** Current language */
  language: Language;
  /** Currently selected voice ID */
  selectedVoiceId?: string;
  /** Callback when voice is selected */
  onVoiceSelect: (voiceId: string, profile: VoiceProfile) => void;
  /** Show compact mode for inline display */
  compact?: boolean;
}

/**
 * Personality icons and descriptions
 */
const PERSONALITY_INFO: Record<VoicePersonality, { emoji: string; color: string }> = {
  calm: { emoji: "🧘", color: "text-blue-500" },
  warm: { emoji: "☀️", color: "text-amber-500" },
  narrator: { emoji: "📖", color: "text-purple-500" },
  professional: { emoji: "👔", color: "text-slate-600" },
  energetic: { emoji: "⚡", color: "text-orange-500" },
};

/**
 * Gender icons
 */
const GENDER_INFO: Record<VoiceGender, { emoji: string }> = {
  male: { emoji: "👨" },
  female: { emoji: "👩" },
  neutral: { emoji: "🧑" },
};

export function VoiceSelector({
  language,
  selectedVoiceId,
  onVoiceSelect,
  compact = false,
}: VoiceSelectorProps) {
  const { t } = useI18n();
  const [voices, setVoices] = useState<VoiceProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);
  const [isPremiumAvailable, setIsPremiumAvailable] = useState(false);

  // Fetch available voices for the language
  useEffect(() => {
    async function fetchVoices() {
      setLoading(true);
      try {
        const response = await fetch(`/api/voice/tts?language=${language}`);
        const data = await response.json();
        
        if (data.success) {
          setVoices(data.voices || []);
          setIsPremiumAvailable(data.isPremiumAvailable || false);
        }
      } catch (err) {
        console.error("Failed to fetch voices:", err);
      } finally {
        setLoading(false);
      }
    }
    
    fetchVoices();
  }, [language]);

  // Find selected voice
  const selectedVoice = voices.find(v => v.id === selectedVoiceId);

  // Group voices by gender
  const maleVoices = voices.filter(v => v.gender === "male");
  const femaleVoices = voices.filter(v => v.gender === "female");
  const neutralVoices = voices.filter(v => v.gender === "neutral");

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground text-sm">
        <Volume2 className="w-4 h-4 animate-pulse" />
        <span>{t.common.loading}</span>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="relative">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2"
        >
          <Volume2 className="w-4 h-4" />
          <span className="max-w-[100px] truncate">
            {selectedVoice?.name || t.voice.selectVoice}
          </span>
          {selectedVoice?.isPremium && (
            <Sparkles className="w-3 h-3 text-amber-500" />
          )}
          <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
        </Button>

        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute top-full left-0 mt-2 w-64 bg-card border border-border rounded-xl shadow-lg z-50 overflow-hidden"
            >
              <div className="max-h-80 overflow-y-auto p-2">
                {voices.map(voice => (
                  <VoiceOption
                    key={voice.id}
                    voice={voice}
                    isSelected={voice.id === selectedVoiceId}
                    onClick={() => {
                      onVoiceSelect(voice.id, voice);
                      setIsOpen(false);
                    }}
                    language={language}
                  />
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // Full voice selector card
  return (
    <Card>
      <CardContent className="p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-medium text-foreground flex items-center gap-2">
            <Volume2 className="w-5 h-5 text-muted-foreground" />
            {t.voice.selectVoice}
          </h3>
          {isPremiumAvailable && (
            <span className="text-xs text-amber-600 bg-amber-50 px-2 py-1 rounded-full flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              {t.voice.premiumVoice}
            </span>
          )}
        </div>

        {/* Female voices */}
        {femaleVoices.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
              {GENDER_INFO.female.emoji} {t.voice.female}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {femaleVoices.map(voice => (
                <VoiceOption
                  key={voice.id}
                  voice={voice}
                  isSelected={voice.id === selectedVoiceId}
                  onClick={() => onVoiceSelect(voice.id, voice)}
                  language={language}
                />
              ))}
            </div>
          </div>
        )}

        {/* Male voices */}
        {maleVoices.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
              {GENDER_INFO.male.emoji} {t.voice.male}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {maleVoices.map(voice => (
                <VoiceOption
                  key={voice.id}
                  voice={voice}
                  isSelected={voice.id === selectedVoiceId}
                  onClick={() => onVoiceSelect(voice.id, voice)}
                  language={language}
                />
              ))}
            </div>
          </div>
        )}

        {/* Neutral voices */}
        {neutralVoices.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
              {GENDER_INFO.neutral.emoji} {t.voice.neutral}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {neutralVoices.map(voice => (
                <VoiceOption
                  key={voice.id}
                  voice={voice}
                  isSelected={voice.id === selectedVoiceId}
                  onClick={() => onVoiceSelect(voice.id, voice)}
                  language={language}
                />
              ))}
            </div>
          </div>
        )}

        {voices.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">
            {t.voice.browserVoice}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Individual voice option button
 */
function VoiceOption({
  voice,
  isSelected,
  onClick,
  language,
}: {
  voice: VoiceProfile;
  isSelected: boolean;
  onClick: () => void;
  language: Language;
}) {
  const personalityInfo = PERSONALITY_INFO[voice.personality];
  const isRTL = language === "he";

  return (
    <button
      onClick={onClick}
      className={`
        w-full p-3 rounded-lg border text-left transition-all
        ${isSelected 
          ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5" 
          : "border-border hover:border-muted-foreground/30 hover:bg-muted/50"
        }
      `}
      dir={isRTL ? "rtl" : "ltr"}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-sm truncate">{voice.name}</span>
            {voice.isPremium && (
              <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
            )}
          </div>
          <div className="flex items-center gap-1 mt-0.5">
            <span className="text-xs">{personalityInfo.emoji}</span>
            <span className={`text-xs ${personalityInfo.color}`}>
              {voice.personality}
            </span>
          </div>
        </div>
        {isSelected && (
          <Check className="w-4 h-4 text-[var(--terracotta)] shrink-0" />
        )}
      </div>
      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
        {voice.description}
      </p>
    </button>
  );
}

/**
 * Quick voice style picker (for simpler UI)
 */
export function VoiceStylePicker({
  selectedPersonality,
  onSelect,
  language,
}: {
  selectedPersonality: VoicePersonality;
  onSelect: (personality: VoicePersonality) => void;
  language: Language;
}) {
  const { t } = useI18n();
  const isRTL = language === "he";

  const personalities: VoicePersonality[] = ["calm", "warm", "narrator", "professional", "energetic"];

  return (
    <div className="flex flex-wrap gap-2" dir={isRTL ? "rtl" : "ltr"}>
      {personalities.map(p => {
        const info = PERSONALITY_INFO[p];
        const isSelected = p === selectedPersonality;
        
        return (
          <button
            key={p}
            onClick={() => onSelect(p)}
            className={`
              px-3 py-1.5 rounded-full text-sm flex items-center gap-1.5 transition-all
              ${isSelected
                ? "bg-[var(--terracotta)] text-white"
                : "bg-muted text-muted-foreground hover:bg-muted/80"
              }
            `}
          >
            <span>{info.emoji}</span>
            <span>{t.voice[p]}</span>
          </button>
        );
      })}
    </div>
  );
}

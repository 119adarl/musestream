"use client";

/**
 * =============================================================================
 * FIRST-TIMER WELCOME — Full-screen audio welcome for museum newcomers
 * =============================================================================
 *
 * Shown AFTER the AI disclosure and BEFORE the tour starts, only for visitors
 * who have never used the app before. Covers:
 *   - Welcome greeting
 *   - "Here's what to expect in the next hour"
 *   - How museums work (no wrong way, go your pace)
 *   - Quick etiquette (friendly, not preachy)
 *   - "You belong here" reassurance
 *
 * The 60-second welcome auto-speaks via neural TTS. Sections are shown
 * progressively as the guide speaks. User can skip at any time.
 *
 * =============================================================================
 */

import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Headphones,
  Clock,
  Compass,
  Heart,
  Star,
  ChevronRight,
  Volume2,
  SkipForward,
  Hand,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  buildWelcomeScript,
  buildExpectationsCard,
  completeFirstTimerExperience,
  type WelcomeScript,
  type WelcomeSection,
  type ExpectationsCard,
} from "@/lib/first-timer-experience";
import { MUSEUM_ETIQUETTE } from "@/lib/first-timer";
import type { Language } from "@/lib/i18n/languages";

// =============================================================================
// ICON MAP
// =============================================================================

const SECTION_ICONS: Record<string, React.ReactNode> = {
  wave: <Hand className="w-5 h-5" />,
  clock: <Clock className="w-5 h-5" />,
  compass: <Compass className="w-5 h-5" />,
  heart: <Heart className="w-5 h-5" />,
  star: <Star className="w-5 h-5" />,
};

// =============================================================================
// LOCALIZED COPY
// =============================================================================

const T = {
  en: {
    title: "Before we begin...",
    subtitle: "A quick welcome for first-time visitors",
    listenWelcome: "Listen to your welcome",
    skipWelcome: "Skip welcome",
    readyToGo: "I'm ready — let's go!",
    expectations: "What to expect",
    etiquette: "Quick tips",
    speaking: "Your guide is speaking...",
  },
  es: {
    title: "Antes de empezar...",
    subtitle: "Una bienvenida rápida para visitantes primerizos",
    listenWelcome: "Escucha tu bienvenida",
    skipWelcome: "Saltar bienvenida",
    readyToGo: "¡Estoy listo — vamos!",
    expectations: "Qué esperar",
    etiquette: "Consejos rápidos",
    speaking: "Tu guía está hablando...",
  },
  he: {
    title: "...לפני שמתחילים",
    subtitle: "ברוכים הבאים למבקרים חדשים",
    listenWelcome: "שמעו את הברכה",
    skipWelcome: "דלג על הברכה",
    readyToGo: "!אני מוכן — קדימה",
    expectations: "מה לצפות",
    etiquette: "טיפים מהירים",
    speaking: "...המדריך שלכם מדבר",
  },
} as const;
type Lang = keyof typeof T;

// =============================================================================
// PROPS
// =============================================================================

export interface FirstTimerWelcomeProps {
  /** Museum name */
  museumName: string;
  /** Estimated tour duration */
  estimatedMinutes: number;
  /** Number of stops */
  stopCount: number;
  /** Speak text via neural TTS */
  onSpeak: (text: string) => void;
  /** Called when user completes/skips the welcome */
  onComplete: () => void;
  /** Language */
  language?: string;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function FirstTimerWelcome({
  museumName,
  estimatedMinutes,
  stopCount,
  onSpeak,
  onComplete,
  language = "en",
}: FirstTimerWelcomeProps) {
  const t = T[(language in T ? language : "en") as Lang];
  const lang = (language in T ? language : "en") as Language;
  const isRTL = language === "he";

  // Build the welcome content
  const [script] = useState<WelcomeScript>(() =>
    buildWelcomeScript(museumName, estimatedMinutes, stopCount, lang),
  );
  const [expectations] = useState<ExpectationsCard>(() =>
    buildExpectationsCard(estimatedMinutes, stopCount, lang),
  );
  const etiquette = MUSEUM_ETIQUETTE[lang] || MUSEUM_ETIQUETTE.en;

  // Progressive reveal state
  const [activeSectionIdx, setActiveSectionIdx] = useState(-1);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showExpectations, setShowExpectations] = useState(false);
  const [showEtiquette, setShowEtiquette] = useState(false);
  const sectionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clean up timers
  useEffect(() => {
    return () => {
      if (sectionTimerRef.current) clearTimeout(sectionTimerRef.current);
    };
  }, []);

  // ── Speak the welcome ──
  const handleListenWelcome = useCallback(() => {
    setIsSpeaking(true);
    setActiveSectionIdx(0);
    onSpeak(script.spokenText);

    // Progressively reveal sections based on estimated word timing
    let delay = 0;
    for (let i = 0; i < script.sections.length; i++) {
      const words = script.sections[i].text.split(/\s+/).length;
      const sectionDuration = (words / 2.5) * 1000; // ~2.5 words/sec
      delay += sectionDuration;

      const idx = i + 1;
      setTimeout(() => {
        if (idx < script.sections.length) {
          setActiveSectionIdx(idx);
        }
      }, delay);
    }

    // Show expectations and etiquette after speech ends
    const totalDuration = delay + 2000;
    setTimeout(() => {
      setIsSpeaking(false);
      setShowExpectations(true);
    }, totalDuration);
    setTimeout(() => {
      setShowEtiquette(true);
    }, totalDuration + 500);
  }, [script, onSpeak]);

  // ── Skip and continue ──
  const handleSkip = useCallback(() => {
    // Show everything immediately
    setActiveSectionIdx(script.sections.length - 1);
    setShowExpectations(true);
    setShowEtiquette(true);
    setIsSpeaking(false);
  }, [script]);

  // ── Complete ──
  const handleComplete = useCallback(() => {
    completeFirstTimerExperience();
    onComplete();
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-background z-[55] flex flex-col"
      dir={isRTL ? "rtl" : "ltr"}
    >
      <div className="flex-1 overflow-y-auto px-6 pt-12 pb-32 safe-area-top">
        {/* ── Header ── */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--sage)]/10 border border-[var(--sage)]/20 mb-4">
            <Headphones className="w-4 h-4 text-[var(--sage)]" />
            <span className="text-sm font-medium text-[var(--sage)]">{t.subtitle}</span>
          </div>
          <h1 className="font-serif text-3xl text-foreground leading-tight">
            {t.title}
          </h1>
        </motion.div>

        {/* ── Listen button (if not yet started) ── */}
        {activeSectionIdx < 0 && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="space-y-3 mb-8"
          >
            <Button
              onClick={handleListenWelcome}
              className="w-full h-14 text-base rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
            >
              <Volume2 className="w-5 h-5 mr-2" />
              {t.listenWelcome}
            </Button>
            <button
              onClick={() => { handleSkip(); setShowExpectations(true); setShowEtiquette(true); }}
              className="w-full py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              {t.skipWelcome}
            </button>
          </motion.div>
        )}

        {/* ── Speaking indicator ── */}
        {isSpeaking && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center justify-center gap-2 mb-6"
          >
            <div className="flex gap-1">
              {[0, 1, 2].map(i => (
                <motion.div
                  key={i}
                  animate={{ scaleY: [1, 1.8, 1] }}
                  transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
                  className="w-1 h-4 rounded-full bg-[var(--terracotta)]"
                />
              ))}
            </div>
            <span className="text-sm text-muted-foreground">{t.speaking}</span>
            <button
              onClick={handleSkip}
              className="ml-3 text-xs text-muted-foreground hover:text-foreground underline"
            >
              <SkipForward className="w-3.5 h-3.5 inline mr-1" />
              {t.skipWelcome}
            </button>
          </motion.div>
        )}

        {/* ── Welcome sections (progressive reveal) ── */}
        <div className="space-y-3 mb-8">
          <AnimatePresence>
            {script.sections.map((section, i) => (
              i <= activeSectionIdx && (
                <motion.div
                  key={section.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                  className={`p-4 rounded-xl border transition-colors ${
                    i === activeSectionIdx && isSpeaking
                      ? "bg-[var(--terracotta)]/5 border-[var(--terracotta)]/20"
                      : "bg-muted/30 border-border"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`mt-0.5 shrink-0 ${
                      i === activeSectionIdx && isSpeaking ? "text-[var(--terracotta)]" : "text-muted-foreground"
                    }`}>
                      {SECTION_ICONS[section.icon] || <Star className="w-5 h-5" />}
                    </div>
                    <div>
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                        {section.title}
                      </p>
                      <p className="text-sm text-foreground leading-relaxed">
                        {section.text}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )
            ))}
          </AnimatePresence>
        </div>

        {/* ── Expectations card ── */}
        <AnimatePresence>
          {showExpectations && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6"
            >
              <h2 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--sage)]" />
                {t.expectations}
              </h2>
              <div className="space-y-2">
                {[
                  expectations.durationText,
                  expectations.stopsText,
                  expectations.walkingText,
                  expectations.bringText,
                  expectations.breakText,
                ].map((text, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: isRTL ? 12 : -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.08 }}
                    className="flex items-start gap-2 text-sm text-muted-foreground"
                  >
                    <span className="text-[var(--sage)] shrink-0 mt-1">•</span>
                    <span>{text}</span>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Etiquette tips ── */}
        <AnimatePresence>
          {showEtiquette && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-8"
            >
              <h2 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                <Hand className="w-4 h-4 text-[var(--sage)]" />
                {t.etiquette}
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {etiquette.tips.slice(0, 6).map((tip, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: i * 0.06 }}
                    className="p-3 rounded-xl bg-muted/30 border border-border"
                  >
                    <div className="text-lg mb-1">{tip.icon}</div>
                    <p className="text-xs font-medium text-foreground">{tip.tip}</p>
                    {tip.reason && (
                      <p className="text-[10px] text-muted-foreground mt-0.5">{tip.reason}</p>
                    )}
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Fixed CTA ── */}
      <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-background via-background to-transparent safe-area-bottom">
        <Button
          onClick={handleComplete}
          disabled={activeSectionIdx < 0 && !showExpectations}
          className="w-full h-16 text-lg font-bold rounded-2xl bg-gradient-to-r from-[#E07A5F] via-[#D96248] to-[#C94C32] hover:from-[#D96248] hover:to-[#B84028] text-white shadow-lg shadow-[var(--terracotta)]/30 disabled:opacity-40"
        >
          <span className="flex items-center gap-2">
            {t.readyToGo}
            <ChevronRight className="w-5 h-5" />
          </span>
        </Button>
      </div>
    </motion.div>
  );
}

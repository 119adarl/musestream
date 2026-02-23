"use client";

import React, { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Headphones, BookOpen, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AutoplayRecoveryOverlayProps {
  visible: boolean;
  onRetry: () => Promise<boolean>;
  onReadingMode: () => void;
  language: string;
}

const LABELS: Record<string, {
  title: string;
  subtitle: string;
  button: string;
  iosNote: string;
  failHint: string;
  readingMode: string;
}> = {
  en: {
    title: "Tap to Start Your Tour",
    subtitle: "Your browser needs a tap to start audio. This is a one-time thing.",
    button: "Start Audio",
    iosNote: "iPhone requires a tap to allow audio. This is Apple's policy, not a bug.",
    failHint: "Having trouble? You can also enjoy the tour as a reading guide.",
    readingMode: "Continue in reading mode",
  },
  es: {
    title: "Toca para Iniciar tu Tour",
    subtitle: "Tu navegador necesita un toque para iniciar el audio. Es solo una vez.",
    button: "Iniciar Audio",
    iosNote: "iPhone requiere un toque para permitir el audio. Es una política de Apple.",
    failHint: "¿Problemas? También puedes disfrutar el tour como guía de lectura.",
    readingMode: "Continuar en modo lectura",
  },
  he: {
    title: "הקש כדי להתחיל את הסיור",
    subtitle: "הדפדפן שלך צריך הקשה כדי להפעיל אודיו. זה דבר חד-פעמי.",
    button: "הפעל אודיו",
    iosNote: "אייפון דורש הקשה להפעלת אודיו. זו מדיניות של Apple, לא באג.",
    failHint: "מתקשה? אפשר גם ליהנות מהסיור כמדריך קריאה.",
    readingMode: "המשך במצב קריאה",
  },
};

function isIOSSafari(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS|OPiOS/.test(ua);
}

export function AutoplayRecoveryOverlay({
  visible,
  onRetry,
  onReadingMode,
  language,
}: AutoplayRecoveryOverlayProps) {
  const [tapCount, setTapCount] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);
  const l = LABELS[language] ?? LABELS.en;
  const showIosNote = isIOSSafari();
  const showReadingFallback = tapCount >= 3;

  const handleTap = useCallback(async () => {
    setIsRetrying(true);
    const success = await onRetry();
    setIsRetrying(false);
    if (!success) {
      setTapCount((c) => c + 1);
    }
  }, [onRetry]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="autoplay-recovery"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.4 } }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-gradient-to-b from-[#f8f5f0] to-[#ede8e0] dark:from-[#1a1815] dark:to-[#121110] px-8"
          dir={language === "he" ? "rtl" : "ltr"}
        >
          {/* Warm animated icon */}
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.15, type: "spring", stiffness: 200, damping: 20 }}
            className="mb-8"
          >
            <div className="w-24 h-24 rounded-full bg-[var(--terracotta)]/10 flex items-center justify-center">
              <Headphones className="w-12 h-12 text-[var(--terracotta)]" strokeWidth={1.5} />
            </div>
          </motion.div>

          {/* Title */}
          <motion.h1
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.25 }}
            className="font-serif text-3xl text-foreground text-center leading-snug max-w-xs"
          >
            {l.title}
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.35 }}
            className="mt-3 text-base text-muted-foreground text-center max-w-sm leading-relaxed"
          >
            {l.subtitle}
          </motion.p>

          {/* iOS Safari note */}
          {showIosNote && (
            <motion.p
              initial={{ y: 10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.45 }}
              className="mt-2 text-xs text-muted-foreground/70 text-center max-w-xs italic"
            >
              {l.iosNote}
            </motion.p>
          )}

          {/* Primary CTA */}
          <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.5, type: "spring", stiffness: 200, damping: 20 }}
            className="mt-10"
          >
            <Button
              onClick={handleTap}
              disabled={isRetrying}
              size="lg"
              className="h-16 px-10 text-lg font-bold rounded-2xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white shadow-lg shadow-[var(--terracotta)]/20 transition-all active:scale-95"
            >
              <Volume2 className="w-6 h-6 mr-3" />
              {isRetrying ? "..." : l.button}
            </Button>
          </motion.div>

          {/* Reading mode fallback after 3 failed taps */}
          <AnimatePresence>
            {showReadingFallback && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="mt-8 flex flex-col items-center gap-2"
              >
                <p className="text-sm text-muted-foreground text-center max-w-xs">
                  {l.failHint}
                </p>
                <button
                  onClick={onReadingMode}
                  className="flex items-center gap-2 text-sm font-medium text-[var(--sage)] hover:text-[var(--sage)]/80 transition-colors py-2 px-4 rounded-lg hover:bg-[var(--sage)]/5"
                >
                  <BookOpen className="w-4 h-4" />
                  {l.readingMode}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

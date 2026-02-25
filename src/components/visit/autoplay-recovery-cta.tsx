"use client";

/**
 * Sticky CTA shown when browser autoplay policy blocks audio.play().
 * Disappears automatically when audio resumes (or user taps).
 */

import { motion, AnimatePresence } from "framer-motion";
import { Volume2 } from "lucide-react";

export interface AutoplayRecoveryProps {
  /** True when audio.play() threw NotAllowedError */
  visible: boolean;
  /** Call to retry playback — must happen inside a user gesture */
  onTap: () => void;
  language: string;
}

const COPY: Record<string, { label: string; hint: string }> = {
  en: { label: "Tap to start audio", hint: "Your browser paused audio — one tap and we\u2019re back." },
  es: { label: "Toca para iniciar el audio", hint: "Tu navegador pausó el audio — un toque y continuamos." },
  he: { label: "\u05dc\u05d7\u05e5 \u05dc\u05d4\u05e4\u05e2\u05dc\u05ea \u05d0\u05d5\u05d3\u05d9\u05d5", hint: "\u05d4\u05d3\u05e4\u05d3\u05e4\u05df \u05d4\u05e9\u05d4\u05d4 \u05d0\u05ea \u05d4\u05d0\u05d5\u05d3\u05d9\u05d5 \u2014 \u05dc\u05d7\u05d9\u05e6\u05d4 \u05d0\u05d7\u05ea \u05d5\u05e0\u05de\u05e9\u05d9\u05da." },
};

export function AutoplayRecoveryCTA({ visible, onTap, language }: AutoplayRecoveryProps) {
  const copy = COPY[language] ?? COPY.en;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 0, y: -24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -24 }}
          transition={{ type: "spring", damping: 22, stiffness: 260 }}
          className="fixed top-0 left-0 right-0 z-[60] safe-area-top"
        >
          <button
            type="button"
            onClick={onTap}
            className="w-full flex items-center justify-center gap-3 px-5 py-4 bg-[var(--terracotta)] text-white shadow-lg shadow-[var(--terracotta)]/25 active:scale-[0.98] transition-transform"
            aria-label={copy.label}
          >
            <motion.div
              animate={{ scale: [1, 1.15, 1] }}
              transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
            >
              <Volume2 className="w-5 h-5" />
            </motion.div>
            <div className="text-left">
              <p className="text-sm font-semibold leading-tight">{copy.label}</p>
              <p className="text-[11px] opacity-80 leading-tight mt-0.5">{copy.hint}</p>
            </div>
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

"use client";

/**
 * =============================================================================
 * SILENCE MOMENT OVERLAY
 * =============================================================================
 *
 * Per AGENTS.md rule #9, when a full intentional silence plays:
 *   - Dim the screen slightly
 *   - Hide navigation controls
 *   - Show only the artwork image (if available)
 *   - Soft pulse animation for the silence duration
 *
 * The overlay is shown when `isActive` is true and auto-hides when the
 * silence timer completes.
 * =============================================================================
 */

import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";

export interface SilenceMomentOverlayProps {
  /** Whether the silence moment is currently active */
  isActive: boolean;
  /** Duration of the silence in seconds (5-10) */
  durationSec: number;
  /** The spoken prompt that was just said (e.g., "Let's stop talking...") */
  promptText?: string;
  /** Artwork image URL for the current stop */
  artworkImageUrl?: string;
  /** Artwork title for the current stop */
  artworkTitle?: string;
  /** Called when the silence duration completes */
  onSilenceComplete: () => void;
}

export function SilenceMomentOverlay({
  isActive,
  durationSec,
  promptText,
  artworkImageUrl,
  artworkTitle,
  onSilenceComplete,
}: SilenceMomentOverlayProps) {
  const [progress, setProgress] = useState(0);
  const [timeRemaining, setTimeRemaining] = useState(durationSec);

  // Reset state when activated (adjusted during render)
  const activationKey = `${isActive}|${durationSec}`;
  const [prevActivationKey, setPrevActivationKey] = useState<string | null>(null);
  if (prevActivationKey !== activationKey) {
    setPrevActivationKey(activationKey);
    if (isActive) {
      setProgress(0);
      setTimeRemaining(durationSec);
    }
  }

  // Progress timer
  useEffect(() => {
    if (!isActive) return;

    const startTime = Date.now();
    const totalMs = durationSec * 1000;

    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const pct = Math.min(elapsed / totalMs, 1);
      setProgress(pct);
      setTimeRemaining(Math.max(0, Math.ceil((totalMs - elapsed) / 1000)));

      if (pct >= 1) {
        clearInterval(interval);
        onSilenceComplete();
      }
    }, 100);

    return () => clearInterval(interval);
  }, [isActive, durationSec, onSilenceComplete]);

  return (
    <AnimatePresence>
      {isActive && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.2, ease: "easeInOut" }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center"
          style={{ backgroundColor: "rgba(15, 15, 12, 0.88)" }}
        >
          {/* Artwork image (if available) */}
          {artworkImageUrl && (
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 1.5, ease: "easeOut" }}
              className="relative mb-8 max-w-[80vw] max-h-[50vh] overflow-hidden rounded-lg shadow-2xl"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={artworkImageUrl}
                alt={artworkTitle || "Artwork"}
                className="max-w-full max-h-[50vh] object-contain"
              />
              {/* Soft pulsing glow border */}
              <motion.div
                animate={{
                  boxShadow: [
                    "0 0 20px rgba(210, 180, 140, 0.1)",
                    "0 0 40px rgba(210, 180, 140, 0.25)",
                    "0 0 20px rgba(210, 180, 140, 0.1)",
                  ],
                }}
                transition={{
                  duration: 4,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="absolute inset-0 rounded-lg pointer-events-none"
              />
            </motion.div>
          )}

          {/* No image: show a soft breathing circle */}
          {!artworkImageUrl && (
            <motion.div
              animate={{
                scale: [1, 1.08, 1],
                opacity: [0.4, 0.7, 0.4],
              }}
              transition={{
                duration: 5,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="w-32 h-32 rounded-full mb-8"
              style={{
                background: "radial-gradient(circle, rgba(210,180,140,0.3) 0%, transparent 70%)",
              }}
            />
          )}

          {/* Prompt text (fades in, then fades to very dim) */}
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: [0, 0.8, 0.3] }}
            transition={{ duration: 3, times: [0, 0.3, 1] }}
            className="text-center text-stone-300/80 text-lg font-light italic max-w-[70vw] leading-relaxed"
          >
            {promptText || "Just look."}
          </motion.p>

          {/* Minimal progress indicator — thin line at the bottom */}
          <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-stone-800">
            <motion.div
              className="h-full bg-stone-500/50"
              style={{ width: `${progress * 100}%` }}
              transition={{ duration: 0.1 }}
            />
          </div>

          {/* Timer (very subtle, bottom-right) */}
          <div className="absolute bottom-4 right-4 text-stone-600 text-xs font-mono">
            {timeRemaining}s
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

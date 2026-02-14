"use client";

/**
 * Pocket Mode Overlay
 * Fullscreen minimal UI with huge tap targets for phone-in-pocket use.
 */

import { motion, AnimatePresence } from "framer-motion";
import { Pause, Play, ChevronRight } from "lucide-react";

export interface PocketModeProps {
  active: boolean;
  isPlaying: boolean;
  currentStopTitle: string;
  hasNextStop: boolean;
  language: string;
  labels: {
    pause: string;
    resume: string;
    nextStop: string;
    exitPocket: string;
  };
  onTogglePocketMode: () => void;
  onTogglePlayPause: () => void;
  onNextStop?: () => void;
}

export function PocketModeOverlay({
  active,
  isPlaying,
  currentStopTitle,
  hasNextStop,
  language,
  labels,
  onTogglePocketMode,
  onTogglePlayPause,
  onNextStop,
}: PocketModeProps) {
  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key="pocket-mode"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] bg-black flex flex-col items-center justify-center"
          onClick={onTogglePocketMode}
          role="dialog"
          aria-modal="true"
          aria-label={
            language === "es"
              ? "Modo bolsillo"
              : language === "he"
                ? "מצב כיס"
                : "Pocket mode — simplified controls"
          }
        >
          <div
            className="text-center space-y-8"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Giant play/pause */}
            <button
              onClick={onTogglePlayPause}
              className="w-32 h-32 rounded-full bg-white/10 flex items-center justify-center active:bg-white/20 transition-colors"
              aria-label={isPlaying ? labels.pause : labels.resume}
            >
              {isPlaying ? (
                <Pause className="w-16 h-16 text-white" />
              ) : (
                <Play className="w-16 h-16 text-white ml-2" />
              )}
            </button>

            {/* Stop title */}
            <p className="text-white/60 text-lg max-w-[280px] line-clamp-2">
              {currentStopTitle}
            </p>

            {/* Giant next */}
            <button
              onClick={hasNextStop ? onNextStop : undefined}
              disabled={!hasNextStop}
              className="w-full max-w-[280px] h-16 rounded-2xl bg-white/10 text-white text-lg font-medium flex items-center justify-center gap-2 active:bg-white/20 transition-colors disabled:opacity-30"
            >
              <ChevronRight className="w-6 h-6" />
              {labels.nextStop}
            </button>

            {/* Exit hint */}
            <p className="text-white/30 text-sm mt-8">{labels.exitPocket}</p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

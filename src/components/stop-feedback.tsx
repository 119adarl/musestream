"use client";

/**
 * =============================================================================
 * STOP FEEDBACK - Post-stop "Loved it / Meh / Skip" rating strip
 * =============================================================================
 *
 * Design constraints (audio-first, phone-in-pocket):
 *   - Minimal footprint: a single row of 3 large-tap-target buttons
 *   - Appears with a soft slide-up after the guide finishes a stop
 *   - Disappears on selection, dismiss, or when the visitor moves on
 *   - Each button is icon + short label for clarity
 *   - Haptic-feel colour flash on selection before fading out
 */

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, Minus, SkipForward } from "lucide-react";
import type { FeedbackRating } from "@/lib/feedback-engine";

// =============================================================================
// TYPES
// =============================================================================

export interface StopFeedbackProps {
  /** Whether the feedback strip should be visible */
  visible: boolean;
  /** Called when the visitor taps a rating */
  onRate: (rating: FeedbackRating) => void;
  /** Called when the visitor dismisses without rating */
  onDismiss: () => void;
}

// =============================================================================
// RATING BUTTON CONFIGS
// =============================================================================

interface RatingOption {
  rating: FeedbackRating;
  label: string;
  Icon: React.FC<{ className?: string }>;
  /** Colours: idle / flash */
  idle: string;
  flash: string;
}

const OPTIONS: RatingOption[] = [
  {
    rating: "loved",
    label: "Loved it",
    Icon: Heart,
    idle: "text-rose-400 hover:text-rose-500 hover:bg-rose-500/10",
    flash: "bg-rose-500 text-white scale-110",
  },
  {
    rating: "meh",
    label: "Meh",
    Icon: Minus,
    idle: "text-muted-foreground hover:text-foreground hover:bg-muted/60",
    flash: "bg-muted text-foreground scale-110",
  },
  {
    rating: "skip",
    label: "Too long",
    Icon: SkipForward,
    idle: "text-muted-foreground hover:text-foreground hover:bg-muted/60",
    flash: "bg-slate-500 text-white scale-110",
  },
];

// =============================================================================
// COMPONENT
// =============================================================================

export function StopFeedback({ visible, onRate, onDismiss }: StopFeedbackProps) {
  const [selected, setSelected] = useState<FeedbackRating | null>(null);

  const handleRate = (rating: FeedbackRating) => {
    setSelected(rating);
    // Brief flash, then notify parent (which will hide us)
    setTimeout(() => {
      onRate(rating);
      // Reset for next appearance
      setSelected(null);
    }, 350);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="stop-feedback"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ type: "spring", damping: 22, stiffness: 300 }}
          className="w-full max-w-sm mx-auto"
        >
          {/* Subtle label */}
          <p className="text-xs text-muted-foreground text-center mb-2 tracking-wide uppercase">
            How was that stop?
          </p>

          {/* Rating buttons */}
          <div className="flex items-center justify-center gap-3">
            {OPTIONS.map(({ rating, label, Icon, idle, flash }) => {
              const isSelected = selected === rating;
              return (
                <button
                  key={rating}
                  onClick={() => handleRate(rating)}
                  disabled={selected !== null}
                  aria-label={label}
                  className={`
                    flex flex-col items-center justify-center
                    min-w-[72px] min-h-[56px] px-4 py-2
                    rounded-xl transition-all duration-200
                    ${isSelected ? flash : idle}
                    disabled:pointer-events-none
                  `}
                >
                  <Icon className="w-5 h-5 mb-0.5" />
                  <span className="text-xs font-medium">{label}</span>
                </button>
              );
            })}
          </div>

          {/* Dismiss tap zone (the strip itself can be swiped away on mobile — 
              for now, a tiny "skip" text link) */}
          <button
            onClick={onDismiss}
            className="block mx-auto mt-2 text-[11px] text-muted-foreground/50 hover:text-muted-foreground transition-colors"
          >
            not now
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default StopFeedback;

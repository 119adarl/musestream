"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

// =============================================================================
// TYPES
// =============================================================================

interface StopTransitionProps {
  /** Whether the transition is currently active */
  isTransitioning: boolean;
  /** Section/location hint for the next stop */
  nextSectionHint?: string;
  /** Estimated walking time in seconds */
  walkingTimeSec?: number;
  /** Title of the next stop */
  nextTitle?: string;
  /** Callback when transition finishes */
  onComplete?: () => void;
}

// =============================================================================
// WALKING ARROW ANIMATION
// =============================================================================

function WalkingIndicator() {
  return (
    <motion.div
      className="flex items-center gap-3 text-foreground/50"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.2 }}
    >
      {/* Animated walking dots */}
      <div className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-[var(--sage)]"
            animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1.2, 0.8] }}
            transition={{
              duration: 1.2,
              repeat: Infinity,
              delay: i * 0.2,
              ease: "easeInOut",
            }}
          />
        ))}
      </div>

      {/* Arrow */}
      <motion.svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        animate={{ x: [0, 6, 0] }}
        transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
      >
        <path d="M5 12h14M12 5l7 7-7 7" />
      </motion.svg>
    </motion.div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function StopTransition({
  isTransitioning,
  nextSectionHint,
  walkingTimeSec,
  nextTitle,
  onComplete,
}: StopTransitionProps) {
  const [progress, setProgress] = useState(0);
  const duration = walkingTimeSec || 3;

  // Reset the bar whenever a transition starts or ends
  const [prevTransitioning, setPrevTransitioning] = useState(isTransitioning);
  if (prevTransitioning !== isTransitioning) {
    setPrevTransitioning(isTransitioning);
    setProgress(0);
  }

  useEffect(() => {
    if (!isTransitioning) return;

    const start = Date.now();
    const durationMs = duration * 1000;

    const frame = () => {
      const elapsed = Date.now() - start;
      const p = Math.min(elapsed / durationMs, 1);
      setProgress(p);

      if (p < 1) {
        requestAnimationFrame(frame);
      } else {
        onComplete?.();
      }
    };

    const id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [isTransitioning, duration, onComplete]);

  return (
    <AnimatePresence>
      {isTransitioning && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="absolute inset-0 z-30 bg-background/95 backdrop-blur-sm flex flex-col items-center justify-center gap-6 px-8"
        >
          <WalkingIndicator />

          {nextSectionHint && (
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="text-sm text-muted-foreground text-center"
            >
              {nextSectionHint}
            </motion.p>
          )}

          {nextTitle && (
            <motion.h3
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
              className="font-serif text-lg text-foreground text-center"
            >
              {nextTitle}
            </motion.h3>
          )}

          {/* Progress bar */}
          <div className="w-48 h-1 rounded-full bg-muted overflow-hidden">
            <motion.div
              className="h-full bg-[var(--sage)] rounded-full"
              style={{ width: `${progress * 100}%` }}
            />
          </div>

          {walkingTimeSec && (
            <p className="text-xs text-muted-foreground/60">
              ~{Math.ceil(walkingTimeSec * (1 - progress))}s walk
            </p>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

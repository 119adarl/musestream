"use client";

/**
 * =============================================================================
 * CONTEXTUAL TIP BANNER — Natural mid-tour tips for first-timers
 * =============================================================================
 *
 * Pops up naturally during the tour based on what the visitor is seeing.
 * Examples:
 *   - At an old painting: "This painting is 400 years old — the museum
 *     carefully controls lighting to protect it."
 *   - At a famous piece: "This is one of the museum's most famous pieces.
 *     Take a breath, find a spot, and give it a real look."
 *   - Mid-tour: "We're about halfway through. If you need a break, sit on
 *     any bench you see."
 *
 * Tips auto-dismiss after 12 seconds or on user tap.
 * Only active in first-timer mode.
 *
 * =============================================================================
 */

import React, { useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Lightbulb,
  Shield,
  Clock,
  Eye,
  Hand,
  Camera,
  Volume2,
  X,
} from "lucide-react";
import type { ContextualTip } from "@/lib/first-timer-experience";

// =============================================================================
// ICON MAP
// =============================================================================

const TIP_ICONS: Record<string, React.ReactNode> = {
  lightbulb: <Lightbulb className="w-4 h-4" />,
  shield: <Shield className="w-4 h-4" />,
  clock: <Clock className="w-4 h-4" />,
  eye: <Eye className="w-4 h-4" />,
  hand: <Hand className="w-4 h-4" />,
  camera: <Camera className="w-4 h-4" />,
  volume: <Volume2 className="w-4 h-4" />,
};

/** Auto-dismiss after this many ms */
const AUTO_DISMISS_MS = 12_000;

// =============================================================================
// PROPS
// =============================================================================

export interface ContextualTipBannerProps {
  /** The tip to display (null = hidden) */
  tip: ContextualTip | null;
  /** Called when the tip is dismissed (by user or auto) */
  onDismiss: (tipId: string) => void;
  /** Whether first-timer mode is active */
  enabled: boolean;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function ContextualTipBanner({ tip, onDismiss, enabled }: ContextualTipBannerProps) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-dismiss after timeout
  useEffect(() => {
    if (!tip || !enabled) return;

    timerRef.current = setTimeout(() => {
      onDismiss(tip.id);
    }, AUTO_DISMISS_MS);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [tip?.id, enabled, onDismiss]);

  const handleDismiss = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (tip) onDismiss(tip.id);
  }, [tip, onDismiss]);

  if (!enabled) return null;

  return (
    <AnimatePresence>
      {tip && (
        <motion.div
          key={tip.id}
          initial={{ opacity: 0, y: -12, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -12, scale: 0.97 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="w-full max-w-xs"
        >
          <div className="bg-[var(--sage)]/8 border border-[var(--sage)]/20 rounded-2xl p-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="text-[var(--sage)] shrink-0 mt-0.5">
                {TIP_ICONS[tip.icon] || <Lightbulb className="w-4 h-4" />}
              </div>
              <p className="text-sm text-foreground leading-relaxed flex-1 min-w-0">
                {tip.text}
              </p>
              <button
                onClick={handleDismiss}
                className="shrink-0 p-1 -mr-1 -mt-1 rounded-full hover:bg-muted/60 transition-colors"
                aria-label="Dismiss tip"
              >
                <X className="w-3.5 h-3.5 text-muted-foreground" />
              </button>
            </div>

            {/* Progress bar (auto-dismiss indicator) */}
            <div className="mt-3 h-0.5 rounded-full bg-[var(--sage)]/10 overflow-hidden">
              <motion.div
                initial={{ width: "100%" }}
                animate={{ width: "0%" }}
                transition={{ duration: AUTO_DISMISS_MS / 1000, ease: "linear" }}
                className="h-full bg-[var(--sage)]/40 rounded-full"
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

"use client";

/**
 * =============================================================================
 * VOCABULARY TOOLTIP — Inline jargon definitions for first-timers
 * =============================================================================
 *
 * When narration text is displayed, this component scans it for art jargon
 * and renders subtle underlined terms with tap-to-reveal definitions.
 *
 * Example: "Notice the chiaroscuro in this painting"
 *          → "chiaroscuro" gets an underline; tapping shows "dramatic light and shadow"
 *
 * Only active in first-timer mode. Experienced visitors never see this.
 *
 * =============================================================================
 */

import React, { useState, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, X } from "lucide-react";
import { detectVocabularyTerms, type VocabularyTerm } from "@/lib/first-timer-experience";
import type { Language } from "@/lib/i18n/languages";

// =============================================================================
// PROPS
// =============================================================================

export interface VocabularyTooltipTextProps {
  /** The narration text to render */
  text: string;
  /** Language for jargon detection */
  language: Language;
  /** Whether vocabulary mode is active (first-timer only) */
  enabled: boolean;
  /** Base text class name */
  className?: string;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function VocabularyTooltipText({
  text,
  language,
  enabled,
  className = "text-sm text-foreground leading-relaxed",
}: VocabularyTooltipTextProps) {
  const [activeTermIdx, setActiveTermIdx] = useState<number | null>(null);

  // Detect jargon terms
  const terms = useMemo(
    () => (enabled ? detectVocabularyTerms(text, language) : []),
    [text, language, enabled],
  );

  const dismissTerm = useCallback(() => setActiveTermIdx(null), []);

  // If no terms or disabled, render plain text
  if (!enabled || terms.length === 0) {
    return <p className={className}>{text}</p>;
  }

  // Build text segments with interleaved jargon highlights
  const segments: React.ReactNode[] = [];
  let cursor = 0;

  for (let i = 0; i < terms.length; i++) {
    const term = terms[i];
    // Text before this term
    if (term.position > cursor) {
      segments.push(
        <span key={`pre-${i}`}>{text.slice(cursor, term.position)}</span>,
      );
    }

    // The jargon term (highlighted)
    const termEnd = term.position + term.term.length;
    const actualWord = text.slice(term.position, termEnd);

    segments.push(
      <span key={`term-${i}`} className="relative inline">
        <button
          onClick={() => setActiveTermIdx(activeTermIdx === i ? null : i)}
          className="underline decoration-dotted decoration-[var(--sage)]/60 underline-offset-2 hover:decoration-[var(--sage)] transition-colors cursor-help"
          aria-label={`Define: ${actualWord}`}
        >
          {actualWord}
        </button>
      </span>,
    );

    cursor = termEnd;
  }

  // Remaining text after last term
  if (cursor < text.length) {
    segments.push(<span key="tail">{text.slice(cursor)}</span>);
  }

  // Active term's definition
  const activeTerm = activeTermIdx !== null ? terms[activeTermIdx] : null;

  return (
    <div className="relative">
      <p className={className}>{segments}</p>

      {/* Floating definition tooltip */}
      <AnimatePresence>
        {activeTerm && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.2 }}
            className="mt-2 p-3 rounded-xl bg-[var(--sage)]/10 border border-[var(--sage)]/20"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <BookOpen className="w-3.5 h-3.5 text-[var(--sage)] shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs font-semibold text-foreground">
                    {activeTerm.term}
                  </span>
                  <span className="text-xs text-muted-foreground"> — {activeTerm.definition}</span>
                </div>
              </div>
              <button
                onClick={dismissTerm}
                className="shrink-0 p-1 rounded-full hover:bg-muted transition-colors"
              >
                <X className="w-3 h-3 text-muted-foreground" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

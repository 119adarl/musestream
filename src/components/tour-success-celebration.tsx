"use client";

/**
 * =============================================================================
 * TOUR SUCCESS CELEBRATION
 * =============================================================================
 *
 * Shown after the user finishes the last stop. Calm, warm, encouraging.
 *
 * Two modes:
 *   1. First-ever tour  → extra warmth, explicit "you did it" energy
 *   2. Returning visitor → quieter acknowledgment, invite to explore more
 *
 * Always: log the success metric, encourage reuse, never feel "gamified."
 */

import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, ArrowRight, RotateCcw } from "lucide-react";
import type { Language, FullLanguageRecord } from "@/lib/i18n/languages";
import { langRecord, getLocalizedTemplate } from "@/lib/i18n/languages";

// ─── Copy (per-language) ─────────────────────────────────────────────────────

interface CelebrationCopy {
  firstHeading: string;
  firstBody: string;
  returningHeading: string;
  returningBody: string;
  stopsLabel: string;
  durationLabel: string;
  encourageReuse: string;
  newTour: string;
  done: string;
}

const COPY: FullLanguageRecord<CelebrationCopy> = langRecord({
  en: {
    firstHeading: "You did it.",
    firstBody:
      "Your very first audio tour — done. That's a big deal. Museums are better when someone walks you through them.",
    returningHeading: "Another great visit.",
    returningBody:
      "Every tour shows you something new, even in the same museum. Nice work.",
    stopsLabel: "stops explored",
    durationLabel: "minutes together",
    encourageReuse:
      "There's always more to see. A different museum, a different mood — every tour is unique.",
    newTour: "Start another tour",
    done: "Done",
  },
  es: {
    firstHeading: "Lo lograste.",
    firstBody:
      "Tu primer recorrido con audio — completado. Los museos son mejores cuando alguien te acompaña.",
    returningHeading: "Otra gran visita.",
    returningBody:
      "Cada recorrido te muestra algo nuevo, incluso en el mismo museo. Bien hecho.",
    stopsLabel: "paradas exploradas",
    durationLabel: "minutos juntos",
    encourageReuse:
      "Siempre hay más por ver. Un museo diferente, un estado de ánimo diferente — cada recorrido es único.",
    newTour: "Iniciar otro recorrido",
    done: "Listo",
  },
  he: {
    firstHeading: "עשית את זה.",
    firstBody:
      "הסיור הראשון שלך עם מדריך אודיו — הושלם. מוזיאונים טובים יותר כשמישהו מלווה אותך.",
    returningHeading: "עוד ביקור מצוין.",
    returningBody:
      "כל סיור מראה לך משהו חדש, אפילו באותו מוזיאון. כל הכבוד.",
    stopsLabel: "תחנות שנחקרו",
    durationLabel: "דקות ביחד",
    encourageReuse:
      "תמיד יש עוד מה לראות. מוזיאון אחר, מצב רוח אחר — כל סיור הוא ייחודי.",
    newTour: "התחל סיור נוסף",
    done: "סיום",
  },
});

// ─── Props ───────────────────────────────────────────────────────────────────

export interface TourSuccessCelebrationProps {
  /** Was this the user's very first completed tour? */
  isFirstEver: boolean;
  /** Museum display name */
  museumName: string;
  /** Stops visited in this tour */
  stopsVisited: number;
  /** Total stops in the tour */
  totalStops: number;
  /** Approximate duration (minutes) */
  durationMin: number;
  /** UI language */
  language: Language;
  /** Called when user taps "Done" — navigate home */
  onDone: () => void;
  /** Called when user taps "Start another tour" */
  onNewTour: () => void;
  /** Optional: speak text aloud */
  speakText?: (text: string) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

export function TourSuccessCelebration({
  isFirstEver,
  museumName,
  stopsVisited,
  totalStops,
  durationMin,
  language,
  onDone,
  onNewTour,
  speakText,
}: TourSuccessCelebrationProps) {
  const copy = COPY[language];
  const [phase, setPhase] = useState<"check" | "message" | "stats" | "actions">("check");
  const hasSpoken = useRef(false);

  // Animate through phases
  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase("message"), 900),
      setTimeout(() => setPhase("stats"), 2800),
      setTimeout(() => setPhase("actions"), 4200),
    ];
    return () => timers.forEach(clearTimeout);
  }, []);

  // Speak the full confirmation once (heading + body for emotional closure)
  useEffect(() => {
    if (phase === "message" && speakText && !hasSpoken.current) {
      hasSpoken.current = true;
      const heading = isFirstEver ? copy.firstHeading : copy.returningHeading;
      const body = isFirstEver ? copy.firstBody : copy.returningBody;
      speakText(`${heading} ... ${body}`);
    }
  }, [phase, speakText, isFirstEver, copy]);

  const heading = isFirstEver ? copy.firstHeading : copy.returningHeading;
  const body = isFirstEver ? copy.firstBody : copy.returningBody;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-stone-950 via-stone-900 to-stone-950"
    >
      {/* Warm ambient glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.5, ease: "easeOut" }}
          className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-amber-500/8 rounded-full blur-3xl"
        />
      </div>

      {/* Content */}
      <div className="relative flex-1 flex flex-col items-center justify-center px-8 max-w-md mx-auto w-full">
        {/* ── Phase 1: Gentle checkmark ── */}
        <AnimatePresence>
          {phase === "check" && (
            <motion.div
              key="check"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 1.2, opacity: 0 }}
              transition={{ type: "spring", damping: 15, stiffness: 200 }}
              className="w-20 h-20 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center"
            >
              <Check className="w-10 h-10 text-emerald-400" strokeWidth={2.5} />
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Phase 2+: Heading + body ── */}
        <AnimatePresence>
          {(phase === "message" || phase === "stats" || phase === "actions") && (
            <motion.div
              key="message"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="text-center"
            >
              <h1 className="text-3xl font-serif text-stone-100 mb-4">
                {heading}
              </h1>
              <p className="text-base text-stone-400 leading-relaxed">
                {body}
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Phase 3+: Quiet stats ── */}
        <AnimatePresence>
          {(phase === "stats" || phase === "actions") && (
            <motion.div
              key="stats"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="mt-8 flex items-center gap-6"
            >
              <div className="text-center">
                <p className="text-2xl font-semibold text-stone-200 tabular-nums">
                  {stopsVisited}/{totalStops}
                </p>
                <p className="text-xs text-stone-500 mt-0.5">{copy.stopsLabel}</p>
              </div>
              <div className="w-px h-10 bg-stone-700" />
              <div className="text-center">
                <p className="text-2xl font-semibold text-stone-200 tabular-nums">
                  ~{durationMin}
                </p>
                <p className="text-xs text-stone-500 mt-0.5">{copy.durationLabel}</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Phase 4: Encouragement + actions ── */}
        <AnimatePresence>
          {phase === "actions" && (
            <motion.div
              key="actions"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="mt-10 w-full space-y-4"
            >
              {/* Encouragement */}
              <p className="text-sm text-stone-500 text-center leading-relaxed">
                {copy.encourageReuse}
              </p>

              {/* Primary: new tour */}
              <button
                onClick={onNewTour}
                className="
                  w-full py-4 rounded-2xl
                  bg-[var(--terracotta)] text-white font-medium
                  hover:bg-[var(--terracotta)]/90 transition-colors
                  flex items-center justify-center gap-2
                "
              >
                <RotateCcw className="w-5 h-5" />
                {copy.newTour}
              </button>

              {/* Secondary: done */}
              <button
                onClick={onDone}
                className="
                  w-full py-3.5 rounded-xl
                  bg-white/10 text-stone-300
                  hover:bg-white/15 transition-colors
                  flex items-center justify-center gap-2
                "
              >
                {copy.done}
                <ArrowRight className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Museum name — subtle footer */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5 }}
        className="text-center text-xs text-stone-600 pb-8 safe-area-bottom"
      >
        {museumName}
      </motion.p>
    </motion.div>
  );
}

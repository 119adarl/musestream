"use client";

/**
 * =============================================================================
 * RATE LIMIT BANNER — Transparent, humane rate-limit visibility
 * =============================================================================
 *
 * Design principles:
 *   1. NEVER blame the user.  The system hit a limit, not them.
 *   2. Explain WHY clearly — "lots of audio / questions today" not "error".
 *   3. Show a LIVE countdown so the visitor knows exactly when it resolves.
 *   4. State what STILL WORKS — the tour doesn't break.
 *   5. Auto-dismiss when the cooldown ends; no manual close needed.
 *   6. Placement: top banner (persistent but non-blocking), not modal.
 *
 * Hard Fail:
 *   User is blocked without explanation or recovery timeline.
 */

import type { Language } from "@/lib/i18n/languages";
import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Clock, Volume2, MessageCircle, Camera, Sparkles, Info } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

// =============================================================================
// RATE LIMIT CONTEXT — what was rate-limited and why
// =============================================================================

export type RateLimitContext =
  | "tts"           // Audio narration
  | "qa"            // Q&A questions
  | "tour-gen"      // Tour generation
  | "scan"          // OCR scanning
  | "tts-budget"    // Daily TTS character budget
  | "general";      // Fallback

// =============================================================================
// LOCALISED COPY
// =============================================================================

interface RateLimitCopy {
  /** Title line — what happened */
  title: string;
  /** Explanation — why, no blame */
  explanation: string;
  /** What still works */
  stillWorks: string;
  /** Countdown prefix */
  resumesIn: string;
  /** Ready message when countdown ends */
  ready: string;
}

const COPY: Record<string, Record<RateLimitContext, RateLimitCopy>> = {
  en: {
    tts: {
      title: "Audio is taking a short break",
      explanation: "You\u2019ve been listening a lot \u2014 that\u2019s great. The audio system needs a moment to catch up.",
      stillWorks: "Your tour continues \u2014 narration text is on screen.",
      resumesIn: "Audio returns in",
      ready: "Audio is back \u2014 enjoy!",
    },
    qa: {
      title: "Great questions \u2014 give me a moment",
      explanation: "You\u2019ve been asking terrific questions. I need a brief pause to keep answers accurate.",
      stillWorks: "You can still explore the tour and read narration text.",
      resumesIn: "Questions reopen in",
      ready: "Ready for your next question!",
    },
    "tour-gen": {
      title: "Tour creation is cooling down",
      explanation: "You\u2019ve generated several tours recently. Each one takes significant processing.",
      stillWorks: "Your current tour is unaffected \u2014 keep exploring.",
      resumesIn: "New tours available in",
      ready: "You can create a new tour now.",
    },
    scan: {
      title: "Scanner is resting",
      explanation: "You\u2019ve scanned many labels \u2014 impressive! The scanner needs a brief cooldown.",
      stillWorks: "You can still ask questions or continue the tour.",
      resumesIn: "Scanning resumes in",
      ready: "Scanner is ready again!",
    },
    "tts-budget": {
      title: "Daily audio limit reached",
      explanation: "You\u2019ve listened to a lot of audio today \u2014 that\u2019s wonderful. The daily audio budget resets tomorrow.",
      stillWorks: "All narration text remains on screen. Your tour continues normally.",
      resumesIn: "Audio resets in",
      ready: "Audio budget has been refreshed!",
    },
    general: {
      title: "Taking a brief pause",
      explanation: "The system needs a moment. This isn\u2019t anything you did wrong.",
      stillWorks: "Your tour and all text content remain available.",
      resumesIn: "Resumes in",
      ready: "All good \u2014 carry on!",
    },
  },
  es: {
    tts: {
      title: "El audio toma un breve descanso",
      explanation: "Has estado escuchando mucho \u2014 genial. El sistema de audio necesita un momento.",
      stillWorks: "Tu recorrido contin\u00faa \u2014 el texto de la narraci\u00f3n est\u00e1 en pantalla.",
      resumesIn: "El audio vuelve en",
      ready: "\u00a1El audio est\u00e1 de vuelta!",
    },
    qa: {
      title: "Grandes preguntas \u2014 dame un momento",
      explanation: "Has hecho preguntas excelentes. Necesito una breve pausa para mantener las respuestas precisas.",
      stillWorks: "Puedes seguir explorando el recorrido y leer la narraci\u00f3n.",
      resumesIn: "Las preguntas se reabren en",
      ready: "\u00a1Lista para tu siguiente pregunta!",
    },
    "tour-gen": {
      title: "La creaci\u00f3n de recorridos se est\u00e1 enfriando",
      explanation: "Has generado varios recorridos recientemente. Cada uno requiere mucho procesamiento.",
      stillWorks: "Tu recorrido actual no se ve afectado \u2014 sigue explorando.",
      resumesIn: "Nuevos recorridos disponibles en",
      ready: "Ya puedes crear un nuevo recorrido.",
    },
    scan: {
      title: "El esc\u00e1ner descansa",
      explanation: "Has escaneado muchas etiquetas \u2014 \u00a1impresionante! El esc\u00e1ner necesita un breve descanso.",
      stillWorks: "Puedes seguir haciendo preguntas o continuar el recorrido.",
      resumesIn: "El escaneo se reanuda en",
      ready: "\u00a1El esc\u00e1ner est\u00e1 listo!",
    },
    "tts-budget": {
      title: "L\u00edmite diario de audio alcanzado",
      explanation: "Has escuchado mucho audio hoy \u2014 maravilloso. El l\u00edmite diario se renueva ma\u00f1ana.",
      stillWorks: "Todo el texto de la narraci\u00f3n permanece en pantalla.",
      resumesIn: "El audio se renueva en",
      ready: "\u00a1El presupuesto de audio se ha renovado!",
    },
    general: {
      title: "Breve pausa",
      explanation: "El sistema necesita un momento. No es nada que hayas hecho mal.",
      stillWorks: "Tu recorrido y todo el contenido de texto siguen disponibles.",
      resumesIn: "Se reanuda en",
      ready: "\u00a1Todo bien \u2014 contin\u00faa!",
    },
  },
  he: {
    tts: {
      title: "\u05d4\u05e9\u05de\u05e2 \u05dc\u05d5\u05e7\u05d7 \u05d4\u05e4\u05e1\u05e7\u05d4 \u05e7\u05e6\u05e8\u05d4",
      explanation: "\u05d4\u05e7\u05e9\u05d1\u05ea \u05d4\u05e8\u05d1\u05d4 \u2014 \u05de\u05e2\u05d5\u05dc\u05d4. \u05de\u05e2\u05e8\u05db\u05ea \u05d4\u05e9\u05de\u05e2 \u05e6\u05e8\u05d9\u05db\u05d4 \u05e8\u05d2\u05e2.",
      stillWorks: "\u05d4\u05e1\u05d9\u05d5\u05e8 \u05e9\u05dc\u05da \u05de\u05de\u05e9\u05d9\u05da \u2014 \u05d8\u05e7\u05e1\u05d8 \u05d4\u05d4\u05e7\u05e8\u05d0\u05d4 \u05e2\u05dc \u05d4\u05de\u05e1\u05da.",
      resumesIn: "\u05d4\u05e9\u05de\u05e2 \u05d7\u05d5\u05d6\u05e8 \u05d1\u05e2\u05d5\u05d3",
      ready: "!\u05d4\u05e9\u05de\u05e2 \u05d7\u05d6\u05e8",
    },
    qa: {
      title: "\u05e9\u05d0\u05dc\u05d5\u05ea \u05de\u05e6\u05d5\u05d9\u05e0\u05d5\u05ea \u2014 \u05e8\u05d2\u05e2",
      explanation: "\u05e9\u05d0\u05dc\u05ea \u05e9\u05d0\u05dc\u05d5\u05ea \u05e0\u05d4\u05d3\u05e8\u05d5\u05ea. \u05d0\u05e0\u05d9 \u05e6\u05e8\u05d9\u05da \u05d4\u05e4\u05e1\u05e7\u05d4 \u05e7\u05e6\u05e8\u05d4 \u05db\u05d3\u05d9 \u05dc\u05e9\u05de\u05d5\u05e8 \u05e2\u05dc \u05d3\u05d9\u05d5\u05e7 \u05d4\u05ea\u05e9\u05d5\u05d1\u05d5\u05ea.",
      stillWorks: "\u05d0\u05e4\u05e9\u05e8 \u05dc\u05d4\u05de\u05e9\u05d9\u05da \u05dc\u05d7\u05e7\u05d5\u05e8 \u05d0\u05ea \u05d4\u05e1\u05d9\u05d5\u05e8 \u05d5\u05dc\u05e7\u05e8\u05d5\u05d0 \u05d0\u05ea \u05d4\u05d4\u05e7\u05e8\u05d0\u05d4.",
      resumesIn: "\u05e9\u05d0\u05dc\u05d5\u05ea \u05e0\u05e4\u05ea\u05d7\u05d5\u05ea \u05de\u05d7\u05d3\u05e9 \u05d1\u05e2\u05d5\u05d3",
      ready: "!\u05de\u05d5\u05db\u05df \u05dc\u05e9\u05d0\u05dc\u05d4 \u05d4\u05d1\u05d0\u05d4",
    },
    "tour-gen": {
      title: "\u05d9\u05e6\u05d9\u05e8\u05ea \u05e1\u05d9\u05d5\u05e8\u05d9\u05dd \u05de\u05ea\u05e7\u05e8\u05e8\u05ea",
      explanation: "\u05d9\u05e6\u05e8\u05ea \u05db\u05de\u05d4 \u05e1\u05d9\u05d5\u05e8\u05d9\u05dd \u05dc\u05d0\u05d7\u05e8\u05d5\u05e0\u05d4. \u05db\u05dc \u05d0\u05d7\u05d3 \u05d3\u05d5\u05e8\u05e9 \u05e2\u05d9\u05d1\u05d5\u05d3 \u05de\u05e9\u05de\u05e2\u05d5\u05ea\u05d9.",
      stillWorks: "\u05d4\u05e1\u05d9\u05d5\u05e8 \u05d4\u05e0\u05d5\u05db\u05d7\u05d9 \u05e9\u05dc\u05da \u05dc\u05d0 \u05de\u05d5\u05e9\u05e4\u05e2 \u2014 \u05d4\u05de\u05e9\u05da \u05dc\u05d7\u05e7\u05d5\u05e8.",
      resumesIn: "\u05e1\u05d9\u05d5\u05e8\u05d9\u05dd \u05d7\u05d3\u05e9\u05d9\u05dd \u05d6\u05de\u05d9\u05e0\u05d9\u05dd \u05d1\u05e2\u05d5\u05d3",
      ready: ".\u05d0\u05e4\u05e9\u05e8 \u05dc\u05d9\u05e6\u05d5\u05e8 \u05e1\u05d9\u05d5\u05e8 \u05d7\u05d3\u05e9",
    },
    scan: {
      title: "\u05d4\u05e1\u05d5\u05e8\u05e7 \u05e0\u05d7",
      explanation: "\u05e1\u05e8\u05e7\u05ea \u05d4\u05e8\u05d1\u05d4 \u05ea\u05d5\u05d5\u05d9\u05d5\u05ea \u2014 \u05de\u05e8\u05e9\u05d9\u05dd! \u05d4\u05e1\u05d5\u05e8\u05e7 \u05e6\u05e8\u05d9\u05da \u05d4\u05e4\u05e1\u05e7\u05d4 \u05e7\u05e6\u05e8\u05d4.",
      stillWorks: "\u05d0\u05e4\u05e9\u05e8 \u05dc\u05e9\u05d0\u05d5\u05dc \u05e9\u05d0\u05dc\u05d5\u05ea \u05d0\u05d5 \u05dc\u05d4\u05de\u05e9\u05d9\u05da \u05d1\u05e1\u05d9\u05d5\u05e8.",
      resumesIn: "\u05d4\u05e1\u05e8\u05d9\u05e7\u05d4 \u05de\u05ea\u05d7\u05d3\u05e9\u05ea \u05d1\u05e2\u05d5\u05d3",
      ready: "!\u05d4\u05e1\u05d5\u05e8\u05e7 \u05de\u05d5\u05db\u05df \u05e9\u05d5\u05d1",
    },
    "tts-budget": {
      title: "\u05de\u05db\u05e1\u05ea \u05d4\u05e9\u05de\u05e2 \u05d4\u05d9\u05d5\u05de\u05d9\u05ea \u05d4\u05d2\u05d9\u05e2\u05d4 \u05dc\u05e7\u05e6\u05d4",
      explanation: "\u05d4\u05e7\u05e9\u05d1\u05ea \u05d4\u05e8\u05d1\u05d4 \u05e9\u05de\u05e2 \u05d4\u05d9\u05d5\u05dd \u2014 \u05e0\u05e4\u05dc\u05d0. \u05d4\u05de\u05db\u05e1\u05d4 \u05d4\u05d9\u05d5\u05de\u05d9\u05ea \u05de\u05ea\u05d7\u05d3\u05e9\u05ea \u05de\u05d7\u05e8.",
      stillWorks: "\u05db\u05dc \u05d8\u05e7\u05e1\u05d8 \u05d4\u05d4\u05e7\u05e8\u05d0\u05d4 \u05e0\u05e9\u05d0\u05e8 \u05e2\u05dc \u05d4\u05de\u05e1\u05da.",
      resumesIn: "\u05d4\u05e9\u05de\u05e2 \u05de\u05ea\u05d7\u05d3\u05e9 \u05d1\u05e2\u05d5\u05d3",
      ready: "!\u05ea\u05e7\u05e6\u05d9\u05d1 \u05d4\u05e9\u05de\u05e2 \u05d4\u05ea\u05d7\u05d3\u05e9",
    },
    general: {
      title: "\u05d4\u05e4\u05e1\u05e7\u05d4 \u05e7\u05e6\u05e8\u05d4",
      explanation: "\u05d4\u05de\u05e2\u05e8\u05db\u05ea \u05e6\u05e8\u05d9\u05db\u05d4 \u05e8\u05d2\u05e2. \u05d6\u05d4 \u05dc\u05d0 \u05de\u05e9\u05d4\u05d5 \u05e9\u05e2\u05e9\u05d9\u05ea.",
      stillWorks: "\u05d4\u05e1\u05d9\u05d5\u05e8 \u05d5\u05db\u05dc \u05ea\u05d5\u05db\u05df \u05d4\u05d8\u05e7\u05e1\u05d8 \u05e0\u05e9\u05d0\u05e8\u05d9\u05dd \u05d6\u05de\u05d9\u05e0\u05d9\u05dd.",
      resumesIn: "\u05de\u05ea\u05d7\u05d3\u05e9 \u05d1\u05e2\u05d5\u05d3",
      ready: "!\u05d4\u05db\u05dc \u05d1\u05e1\u05d3\u05e8 \u2014 \u05d4\u05de\u05e9\u05d9\u05db\u05d5",
    },
  },
};

// =============================================================================
// CONTEXT → ICON MAPPING
// =============================================================================

const CONTEXT_ICONS: Record<RateLimitContext, typeof Clock> = {
  tts: Volume2,
  qa: MessageCircle,
  "tour-gen": Sparkles,
  scan: Camera,
  "tts-budget": Volume2,
  general: Info,
};

// =============================================================================
// LIVE COUNTDOWN HOOK
// =============================================================================

function useLiveCountdown(initialSeconds: number, onComplete?: () => void) {
  const [remaining, setRemaining] = useState(initialSeconds);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Restart the countdown when a new retry window arrives
  const [prevInitialSeconds, setPrevInitialSeconds] = useState(initialSeconds);
  if (prevInitialSeconds !== initialSeconds) {
    setPrevInitialSeconds(initialSeconds);
    setRemaining(initialSeconds);
  }

  useEffect(() => {
    if (initialSeconds <= 0) return;

    intervalRef.current = setInterval(() => {
      setRemaining((prev) => {
        const next = prev - 1;
        if (next <= 0) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          onComplete?.();
          return 0;
        }
        return next;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [initialSeconds]); // eslint-disable-line react-hooks/exhaustive-deps

  return remaining;
}

/**
 * Format seconds as "Xm Ys" or "Ys"
 */
function formatCountdown(seconds: number): string {
  if (seconds <= 0) return "0s";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

// =============================================================================
// COMPONENT PROPS
// =============================================================================

export interface RateLimitBannerProps {
  /** Whether the rate limit is active */
  active: boolean;
  /** What triggered the limit */
  context: RateLimitContext;
  /** Seconds until the limit resets */
  retryAfterSec: number;
  /** Server-provided message (fallback if localised copy unavailable) */
  serverMessage?: string;
  /** Called when the countdown finishes */
  onExpired?: () => void;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function RateLimitBanner({
  active,
  context,
  retryAfterSec,
  serverMessage,
  onExpired,
}: RateLimitBannerProps) {
  const { language } = useI18n();
  const isRTL = language === "he";
  const [showReady, setShowReady] = useState(false);

  const copy = COPY[language]?.[context] ?? COPY.en?.[context] ?? COPY.en.general;
  const Icon = CONTEXT_ICONS[context] ?? Clock;

  const remaining = useLiveCountdown(active ? retryAfterSec : 0, () => {
    setShowReady(true);
    onExpired?.();
    // Auto-hide the "ready" state after 3 seconds
    setTimeout(() => setShowReady(false), 3000);
  });

  return (
    <AnimatePresence>
      {(active || showReady) && (
        <motion.div
          key="rate-limit-banner"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.3 }}
          dir={isRTL ? "rtl" : "ltr"}
          role="status"
          aria-live="polite"
          className={`w-full border-b ${
            showReady
              ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200/50 dark:border-emerald-800/30"
              : "bg-amber-50 dark:bg-amber-950/30 border-amber-200/50 dark:border-amber-800/30"
          }`}
        >
          <div className="px-4 py-3 max-w-lg mx-auto">
            {showReady ? (
              /* ── Ready state ─────────────────────────────────── */
              <p className="text-xs text-emerald-700 dark:text-emerald-400 text-center font-medium">
                {copy.ready}
              </p>
            ) : (
              /* ── Active rate-limit state ─────────────────────── */
              <div className="space-y-1.5">
                {/* Title + icon */}
                <div className="flex items-center justify-center gap-1.5">
                  <Icon className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                    {copy.title}
                  </p>
                </div>

                {/* Explanation — no blame */}
                <p className="text-[11px] text-amber-700/80 dark:text-amber-400/70 text-center leading-relaxed">
                  {copy.explanation}
                </p>

                {/* What still works */}
                <p className="text-[11px] text-amber-700/60 dark:text-amber-400/50 text-center">
                  {copy.stillWorks}
                </p>

                {/* Live countdown */}
                {remaining > 0 && (
                  <div className="flex items-center justify-center gap-1.5 pt-1">
                    <Clock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                    <p className="text-xs font-mono font-semibold text-amber-800 dark:text-amber-300 tabular-nums">
                      {copy.resumesIn} {formatCountdown(remaining)}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// =============================================================================
// UTILITY: Detect rate-limit context from server prefix
// =============================================================================

/**
 * Infer the RateLimitContext from the error message or the API route.
 * Used by the client when the server doesn't explicitly tag the context.
 */
export function inferRateLimitContext(
  message: string,
  url?: string,
): RateLimitContext {
  if (url?.includes("/voice/tts") || url?.includes("/voice/preview") || url?.includes("/voice/sample")) return "tts";
  if (url?.includes("/qa")) return "qa";
  if (url?.includes("/tour/generate") || url?.includes("/tour-engine/generate")) return "tour-gen";
  if (url?.includes("/scan")) return "scan";

  // Fallback: sniff the message
  const lower = message.toLowerCase();
  if (lower.includes("audio") || lower.includes("breather")) return "tts";
  if (lower.includes("question")) return "qa";
  if (lower.includes("tour")) return "tour-gen";
  if (lower.includes("scan")) return "scan";
  if (lower.includes("daily")) return "tts-budget";

  return "general";
}

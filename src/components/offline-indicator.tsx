"use client";

/**
 * =============================================================================
 * OFFLINE INDICATOR — Global connectivity banner (rendered in layout.tsx)
 * =============================================================================
 *
 * Design principles:
 *   1. Never alarming — museum WiFi is unreliable; that's normal.
 *   2. Acknowledges the context — you're in a museum, not at home.
 *   3. Tells the user what STILL works, not just what's broken.
 *   4. Auto-appears on offline / degraded, auto-dismisses on reconnect.
 *   5. Dismissible — tapping ✕ hides for the current offline episode.
 *   6. Localized — EN / ES / HE baseline, with fallback.
 */

import type { Language } from "@/lib/i18n/languages";
import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { WifiOff, Wifi, CheckCircle2, X, ChevronDown, ChevronUp } from "lucide-react";
import { useOffline } from "@/hooks/use-offline";
import { useI18n } from "@/lib/i18n/context";

// =============================================================================
// COPY — localized, museum-WiFi-friendly
// =============================================================================

const COPY = {
  en: {
    // Offline headlines
    offlineTitle: "You\u2019re offline right now",
    offlineBody:
      "Museum WiFi can be spotty \u2014 this is completely normal. " +
      "Your tour experience continues.",
    // Degraded (slow) headlines
    slowTitle: "Connection is a bit slow",
    slowBody:
      "Museum networks get busy. Things may take a moment, but your tour is safe.",
    // What still works
    stillWorksTitle: "What still works:",
    tourContinues: "Your tour is saved and ready",
    audioCached: "Audio for upcoming stops is cached",
    directionsSaved: "Directions and stop info available",
    questionsLimited: "Questions about visited stops",
    // What needs connection
    needsConnection: "Starting a new tour needs WiFi",
    // Reconnected toast
    reconnected: "You\u2019re back online \u2014 all features restored",
    // Controls
    showMore: "More info",
    showLess: "Less",
    dismiss: "Dismiss",
  },
  es: {
    offlineTitle: "Est\u00e1s sin conexi\u00f3n",
    offlineBody:
      "El WiFi del museo puede ser inestable \u2014 es completamente normal. " +
      "Tu experiencia de tour contin\u00faa.",
    slowTitle: "La conexi\u00f3n est\u00e1 un poco lenta",
    slowBody:
      "Las redes del museo se saturan. Puede tardar un momento, pero tu tour est\u00e1 seguro.",
    stillWorksTitle: "Lo que sigue funcionando:",
    tourContinues: "Tu tour est\u00e1 guardado y listo",
    audioCached: "Audio de las pr\u00f3ximas paradas en cach\u00e9",
    directionsSaved: "Direcciones e info de paradas disponibles",
    questionsLimited: "Preguntas sobre paradas visitadas",
    needsConnection: "Iniciar un nuevo tour necesita WiFi",
    reconnected: "Est\u00e1s de vuelta en l\u00ednea \u2014 todas las funciones restauradas",
    showMore: "M\u00e1s info",
    showLess: "Menos",
    dismiss: "Descartar",
  },
  he: {
    offlineTitle: "\u05d0\u05ea\u05d4 \u05dc\u05d0 \u05de\u05d7\u05d5\u05d1\u05e8 \u05db\u05e8\u05d2\u05e2",
    offlineBody:
      "WiFi \u05d1\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05e0\u05d9\u05dd \u05d9\u05db\u05d5\u05dc \u05dc\u05d4\u05d9\u05d5\u05ea \u05dc\u05d0 \u05d9\u05e6\u05d9\u05d1 \u2014 \u05d6\u05d4 \u05dc\u05d2\u05de\u05e8\u05d9 \u05e0\u05d5\u05e8\u05de\u05dc\u05d9. " +
      "\u05d7\u05d5\u05d5\u05d9\u05d9\u05ea \u05d4\u05e1\u05d9\u05d5\u05e8 \u05e9\u05dc\u05da \u05de\u05de\u05e9\u05d9\u05db\u05d4.",
    slowTitle: "\u05d4\u05d7\u05d9\u05d1\u05d5\u05e8 \u05e7\u05e6\u05ea \u05d0\u05d9\u05d8\u05d9",
    slowBody:
      "\u05e8\u05e9\u05ea\u05d5\u05ea \u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05e0\u05d9\u05dd \u05e2\u05de\u05d5\u05e1\u05d5\u05ea. \u05d6\u05d4 \u05d9\u05db\u05d5\u05dc \u05dc\u05e7\u05d7\u05ea \u05e8\u05d2\u05e2, \u05d0\u05d1\u05dc \u05d4\u05e1\u05d9\u05d5\u05e8 \u05e9\u05dc\u05da \u05d1\u05d8\u05d5\u05d7.",
    stillWorksTitle: "\u05de\u05d4 \u05e2\u05d3\u05d9\u05d9\u05df \u05e2\u05d5\u05d1\u05d3:",
    tourContinues: "\u05d4\u05e1\u05d9\u05d5\u05e8 \u05e9\u05dc\u05da \u05e9\u05de\u05d5\u05e8 \u05d5\u05de\u05d5\u05db\u05df",
    audioCached: "\u05d0\u05d5\u05d3\u05d9\u05d5 \u05dc\u05ea\u05d7\u05e0\u05d5\u05ea \u05d4\u05d1\u05d0\u05d5\u05ea \u05e9\u05de\u05d5\u05e8",
    directionsSaved: "\u05d4\u05db\u05d5\u05d5\u05e0\u05d5\u05ea \u05d5\u05de\u05d9\u05d3\u05e2 \u05e2\u05dc \u05ea\u05d7\u05e0\u05d5\u05ea \u05d6\u05de\u05d9\u05e0\u05d9\u05dd",
    questionsLimited: "\u05e9\u05d0\u05dc\u05d5\u05ea \u05e2\u05dc \u05ea\u05d7\u05e0\u05d5\u05ea \u05e9\u05d1\u05d9\u05e7\u05e8\u05ea",
    needsConnection: "\u05d4\u05ea\u05d7\u05dc\u05ea \u05e1\u05d9\u05d5\u05e8 \u05d7\u05d3\u05e9 \u05d3\u05d5\u05e8\u05e9\u05ea WiFi",
    reconnected: "\u05d0\u05ea\u05d4 \u05e9\u05d5\u05d1 \u05de\u05d7\u05d5\u05d1\u05e8 \u2014 \u05db\u05dc \u05d4\u05ea\u05db\u05d5\u05e0\u05d5\u05ea \u05d6\u05de\u05d9\u05e0\u05d5\u05ea",
    showMore: "\u05e2\u05d5\u05d3",
    showLess: "\u05e4\u05d7\u05d5\u05ea",
    dismiss: "\u05e1\u05d2\u05d5\u05e8",
  },
} as const;

type Lang = keyof typeof COPY;

// =============================================================================
// COMPONENT
// =============================================================================

export function OfflineIndicator() {
  const { isOffline, isDegraded, capabilities, isTourCached, cachedStopsAhead } = useOffline();
  const { language } = useI18n();
  const lang: Lang = (language in COPY ? language : "en") as Lang;
  const copy = COPY[lang];

  // Expand/collapse the "what still works" section
  const [expanded, setExpanded] = useState(false);
  // User-dismissed for this offline episode
  const [dismissed, setDismissed] = useState(false);
  // Reconnected toast
  const [showReconnected, setShowReconnected] = useState(false);

  // ── Transition detection (adjusted during render on status change) ──────
  const [prevStatus, setPrevStatus] = useState({ isOffline, isDegraded });
  if (prevStatus.isOffline !== isOffline || prevStatus.isDegraded !== isDegraded) {
    const wasOfflineOrDegraded = prevStatus.isOffline || prevStatus.isDegraded;
    const isNowFine = !isOffline && !isDegraded;
    setPrevStatus({ isOffline, isDegraded });

    if (wasOfflineOrDegraded && isNowFine) {
      // offline/degraded → online: show "reconnected" toast
      setShowReconnected(true);
      setDismissed(false); // reset dismiss for next episode
    } else if ((isOffline || isDegraded) && !wasOfflineOrDegraded) {
      // entering offline/degraded: reset dismiss so banner shows
      setDismissed(false);
      setExpanded(false);
    }
  }

  // Hide the "reconnected" toast after 4 s
  useEffect(() => {
    if (!showReconnected) return;
    const timer = setTimeout(() => setShowReconnected(false), 4000);
    return () => clearTimeout(timer);
  }, [showReconnected]);

  // ── Determine visibility ────────────────────────────────────────────────
  const showBanner = (isOffline || isDegraded) && !dismissed;

  const handleDismiss = useCallback(() => {
    setDismissed(true);
    setExpanded(false);
  }, []);

  // ── Compute "what still works" items ────────────────────────────────────
  const stillWorksItems: string[] = [];
  if (isTourCached) {
    stillWorksItems.push(copy.tourContinues);
  }
  if (cachedStopsAhead > 0) {
    stillWorksItems.push(copy.audioCached);
  }
  if (capabilities.canNavigate) {
    stillWorksItems.push(copy.directionsSaved);
  }
  if (capabilities.canAnswerQuestions) {
    stillWorksItems.push(copy.questionsLimited);
  }

  // Pick copy for the current state
  const title = isOffline ? copy.offlineTitle : copy.slowTitle;
  const body = isOffline ? copy.offlineBody : copy.slowBody;
  const isRtl = lang === "he";

  return (
    <AnimatePresence mode="wait">
      {/* ── Offline / degraded banner ── */}
      {showBanner && (
        <motion.div
          key="offline-banner"
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 25 }}
          role="status"
          aria-live="polite"
          dir={isRtl ? "rtl" : "ltr"}
          className={`
            fixed top-0 left-0 right-0 z-50 safe-area-top shadow-lg
            ${isOffline
              ? "bg-amber-50 dark:bg-amber-950/90 border-b border-amber-200 dark:border-amber-800"
              : "bg-blue-50 dark:bg-blue-950/90 border-b border-blue-200 dark:border-blue-800"
            }
          `}
        >
          <div className="max-w-lg mx-auto px-4 py-3">
            {/* ── Top row: icon + title + dismiss ── */}
            <div className="flex items-start gap-3">
              <div
                className={`mt-0.5 flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                  isOffline
                    ? "bg-amber-100 dark:bg-amber-900/50"
                    : "bg-blue-100 dark:bg-blue-900/50"
                }`}
              >
                {isOffline ? (
                  <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                ) : (
                  <Wifi className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p
                  className={`text-sm font-semibold leading-tight ${
                    isOffline
                      ? "text-amber-900 dark:text-amber-200"
                      : "text-blue-900 dark:text-blue-200"
                  }`}
                >
                  {title}
                </p>
                <p
                  className={`text-xs mt-1 leading-relaxed ${
                    isOffline
                      ? "text-amber-700 dark:text-amber-400"
                      : "text-blue-700 dark:text-blue-400"
                  }`}
                >
                  {body}
                </p>
              </div>

              <button
                onClick={handleDismiss}
                aria-label={copy.dismiss}
                className={`flex-shrink-0 mt-0.5 p-1 rounded-full transition-colors ${
                  isOffline
                    ? "hover:bg-amber-200/60 dark:hover:bg-amber-800/40 text-amber-500 dark:text-amber-400"
                    : "hover:bg-blue-200/60 dark:hover:bg-blue-800/40 text-blue-500 dark:text-blue-400"
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* ── Expand/collapse: what still works ── */}
            {isOffline && stillWorksItems.length > 0 && (
              <div className="mt-2">
                <button
                  onClick={() => setExpanded((e) => !e)}
                  className="flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-400 hover:text-amber-900 dark:hover:text-amber-300 transition-colors"
                >
                  {expanded ? (
                    <>
                      {copy.showLess}
                      <ChevronUp className="w-3 h-3" />
                    </>
                  ) : (
                    <>
                      {copy.showMore}
                      <ChevronDown className="w-3 h-3" />
                    </>
                  )}
                </button>

                <AnimatePresence>
                  {expanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="pt-2 pb-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-500 mb-1.5">
                          {copy.stillWorksTitle}
                        </p>
                        <ul className="space-y-1">
                          {stillWorksItems.map((item) => (
                            <li
                              key={item}
                              className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-300"
                            >
                              <CheckCircle2 className="w-3 h-3 text-emerald-500 dark:text-emerald-400 flex-shrink-0" />
                              {item}
                            </li>
                          ))}
                        </ul>
                        {!capabilities.canGenerateTour && (
                          <p className="mt-2 text-[10px] text-amber-500 dark:text-amber-500 italic">
                            {copy.needsConnection}
                          </p>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* ── Reconnected toast ── */}
      {showReconnected && !isOffline && !isDegraded && (
        <motion.div
          key="reconnected"
          initial={{ y: -100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -100, opacity: 0 }}
          transition={{ type: "spring", stiffness: 260, damping: 25, delay: 0.15 }}
          role="status"
          aria-live="polite"
          dir={isRtl ? "rtl" : "ltr"}
          className="fixed top-0 left-0 right-0 z-50 safe-area-top bg-emerald-50 dark:bg-emerald-950/90 border-b border-emerald-200 dark:border-emerald-800"
        >
          <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
              {copy.reconnected}
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

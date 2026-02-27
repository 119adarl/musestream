"use client";

/**
 * =============================================================================
 * EXPRESS MODE — UI components for time-limited tours
 * =============================================================================
 *
 * Four components:
 *   1. CLOSING BANNER     — "Museum closes in 20 minutes" strip
 *   2. EXPRESS OFFER      — "Want to see the 3 best things near you?" card
 *   3. EXPRESS SHORTLIST   — The shortlisted stops with compressed narrations
 *   4. EXPRESS ROUTE CARD  — Speed-optimized wayfinding directions
 *
 * Design: urgent but calm. Orange/amber accents. Large tap targets.
 * No panic — this should feel like a helpful concierge, not an alarm.
 * =============================================================================
 */

import type { Language } from "@/lib/i18n/languages";
import { getLocalizedTemplate } from "@/lib/i18n/languages";
import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Clock,
  Zap,
  MapPin,
  ChevronRight,
  Star,
  Timer,
  Footprints,
  Play,
  X,
  AlertTriangle,
} from "lucide-react";
import type {
  ClosingTimeInfo,
  ExpressModeSession,
  ExpressCandidate,
  CompressedNarration,
  ExpressRoute,
  ExpressRouteStep,
} from "@/lib/express-mode-engine";

// =============================================================================
// 1. CLOSING BANNER — Persistent top strip
// =============================================================================

export interface ClosingBannerProps {
  closingInfo: ClosingTimeInfo;
  onActivateExpress: () => void;
  language?: Language;
}

export function ClosingBanner({
  closingInfo,
  onActivateExpress,
  language = "en",
}: ClosingBannerProps) {
  if (!closingInfo.isOpen || closingInfo.urgency === "none" || closingInfo.urgency === "plenty") {
    return null;
  }

  const urgencyStyles: Record<string, { bg: string; text: string; border: string }> = {
    limited: { bg: "bg-amber-50 dark:bg-amber-950/30", text: "text-amber-800 dark:text-amber-200", border: "border-amber-200 dark:border-amber-800" },
    closing_soon: { bg: "bg-orange-50 dark:bg-orange-950/30", text: "text-orange-800 dark:text-orange-200", border: "border-orange-200 dark:border-orange-800" },
    last_call: { bg: "bg-red-50 dark:bg-red-950/30", text: "text-red-800 dark:text-red-200", border: "border-red-200 dark:border-red-800" },
  };

  const style = urgencyStyles[closingInfo.urgency] || urgencyStyles.limited;

  const ctaLabel = language === "es" ? "Modo express" : language === "he" ? "מצב מהיר" : "Express mode";

  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      className={`w-full px-4 py-2.5 ${style.bg} border-b ${style.border} flex items-center justify-between gap-3`}
      role="alert"
      aria-live="polite"
    >
      <div className="flex items-center gap-2 min-w-0">
        <Clock className={`w-4 h-4 ${style.text} flex-shrink-0`} />
        <p className={`text-sm ${style.text} truncate`}>
          {closingInfo.message}
        </p>
      </div>
      {closingInfo.suggestExpressMode && (
        <button
          onClick={onActivateExpress}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-500 text-white text-xs font-semibold rounded-full hover:bg-orange-600 transition-colors flex-shrink-0"
        >
          <Zap className="w-3.5 h-3.5" />
          {ctaLabel}
        </button>
      )}
    </motion.div>
  );
}

// =============================================================================
// 2. EXPRESS OFFER — "Want to see the 3 best things?" card
// =============================================================================

export interface ExpressOfferProps {
  minutesLeft: number;
  onAccept: () => void;
  onDismiss: () => void;
  language?: Language;
}

export function ExpressOffer({
  minutesLeft,
  onAccept,
  onDismiss,
  language = "en",
}: ExpressOfferProps) {
  const labels = {
    en: {
      title: "Running low on time?",
      subtitle: `About ${minutesLeft} minutes before closing.`,
      body: "I can show you the 3 absolute must-sees near you — quick highlights, no backtracking.",
      accept: "Show me the best 3",
      dismiss: "I'm fine, thanks",
    },
    es: {
      title: "¿Poco tiempo?",
      subtitle: `Faltan ~${minutesLeft} minutos para cerrar.`,
      body: "Puedo mostrarte las 3 obras imprescindibles más cercanas — rápido y sin retroceder.",
      accept: "Muéstrame las 3 mejores",
      dismiss: "Estoy bien, gracias",
    },
    he: {
      title: "נגמר הזמן?",
      subtitle: `כ-${minutesLeft} דקות לסגירה.`,
      body: "אני יכול להראות לך את 3 היצירות שחייבים לראות הכי קרובות — מהיר, בלי לחזור אחורה.",
      accept: "הראה לי את 3 הטובות",
      dismiss: "אני בסדר, תודה",
    },
  };

  const l = getLocalizedTemplate(labels, language);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, y: 20 }}
      className="bg-white dark:bg-stone-900 rounded-2xl border border-orange-200 dark:border-orange-800 shadow-xl p-6 max-w-sm mx-auto"
    >
      <div className="flex items-center gap-3 mb-3">
        <div className="w-10 h-10 bg-orange-100 dark:bg-orange-900/40 rounded-full flex items-center justify-center">
          <Zap className="w-5 h-5 text-orange-600" />
        </div>
        <div>
          <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">{l.title}</h3>
          <p className="text-xs text-orange-600">{l.subtitle}</p>
        </div>
      </div>

      <p className="text-sm text-stone-600 dark:text-stone-400 mb-5">{l.body}</p>

      <div className="flex gap-3">
        <button
          onClick={onAccept}
          className="flex-1 flex items-center justify-center gap-2 py-3 bg-orange-500 text-white font-semibold rounded-xl hover:bg-orange-600 transition-colors text-sm"
        >
          <Zap className="w-4 h-4" />
          {l.accept}
        </button>
        <button
          onClick={onDismiss}
          className="px-4 py-3 text-sm text-stone-500 dark:text-stone-400 hover:text-stone-700 transition-colors rounded-xl"
        >
          {l.dismiss}
        </button>
      </div>
    </motion.div>
  );
}

// =============================================================================
// 3. EXPRESS SHORTLIST — The stops to see
// =============================================================================

export interface ExpressShortlistProps {
  session: ExpressModeSession;
  currentStopIndex: number;
  onStartStop: (index: number) => void;
  language?: Language;
}

export function ExpressShortlist({
  session,
  currentStopIndex,
  onStartStop,
  language = "en",
}: ExpressShortlistProps) {
  const { shortlist, narrations, route } = session;

  return (
    <div className="space-y-3">
      {/* Route summary */}
      <div className="flex items-center gap-2 px-1">
        <MapPin className="w-4 h-4 text-orange-500" />
        <p className="text-sm text-stone-600 dark:text-stone-400">
          {route.routeSummary}
        </p>
      </div>

      {/* Stop cards */}
      {shortlist.map((candidate, idx) => {
        const narration = narrations[idx];
        const isCurrent = idx === currentStopIndex;
        const isCompleted = idx < currentStopIndex;

        return (
          <motion.div
            key={`${candidate.sectionId}-${candidate.title}`}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.1 }}
            className={`rounded-xl border p-4 transition-colors ${
              isCurrent
                ? "border-orange-400 bg-orange-50 dark:bg-orange-950/30"
                : isCompleted
                  ? "border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800/50 opacity-60"
                  : "border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                    isCurrent
                      ? "bg-orange-500 text-white"
                      : isCompleted
                        ? "bg-stone-300 text-stone-600"
                        : "bg-stone-100 dark:bg-stone-700 text-stone-600 dark:text-stone-300"
                  }`}>
                    {idx + 1}
                  </span>
                  <h4 className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                    {candidate.title}
                  </h4>
                  {candidate.isFamous && (
                    <Star className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                  )}
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400 mb-1">
                  {candidate.sectionName}
                </p>
                {narration && (
                  <p className="text-xs text-stone-400 dark:text-stone-500 flex items-center gap-1">
                    <Timer className="w-3 h-3" />
                    ~{narration.estimatedSeconds}s narration
                  </p>
                )}
              </div>

              {!isCompleted && (
                <button
                  onClick={() => onStartStop(idx)}
                  className={`p-2 rounded-lg transition-colors ${
                    isCurrent
                      ? "bg-orange-500 text-white hover:bg-orange-600"
                      : "bg-stone-100 dark:bg-stone-700 text-stone-600 dark:text-stone-300 hover:bg-stone-200"
                  }`}
                  aria-label={`${isCurrent ? "Play" : "Go to"} ${candidate.title}`}
                >
                  {isCurrent ? <Play className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
              )}
            </div>
          </motion.div>
        );
      })}

      {/* Time budget */}
      <div className="flex items-center justify-between px-1 pt-2 text-xs text-stone-400">
        <span className="flex items-center gap-1">
          <Footprints className="w-3 h-3" />
          {route.walkingMinutes} min walking
        </span>
        <span className="flex items-center gap-1">
          <Timer className="w-3 h-3" />
          {route.totalMinutes} min total
        </span>
      </div>
    </div>
  );
}

// =============================================================================
// 4. EXPRESS ROUTE CARD — Walking directions optimized for speed
// =============================================================================

export interface ExpressRouteCardProps {
  step: ExpressRouteStep;
  isActive: boolean;
  language?: Language;
}

export function ExpressRouteCard({
  step,
  isActive,
  language = "en",
}: ExpressRouteCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-xl p-4 ${
        isActive
          ? "bg-orange-50 dark:bg-orange-950/30 border border-orange-300 dark:border-orange-700"
          : "bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700"
      }`}
      role="status"
      aria-live={isActive ? "assertive" : "off"}
      data-focus={isActive ? "walking-direction" : undefined}
    >
      <div className="flex items-start gap-3">
        <Footprints className={`w-5 h-5 mt-0.5 flex-shrink-0 ${isActive ? "text-orange-500" : "text-stone-400"}`} />
        <div className="flex-1">
          <p className={`text-sm font-medium ${isActive ? "text-orange-900 dark:text-orange-100" : "text-stone-700 dark:text-stone-300"}`}>
            {language === "es" ? "Hacia" : language === "he" ? "לכיוון" : "Head to"} {step.toSectionName}
          </p>
          <p className="text-sm text-stone-600 dark:text-stone-400 mt-1">
            {step.direction}
          </p>
          <p className="text-xs text-stone-400 dark:text-stone-500 mt-1 flex items-center gap-1">
            <Clock className="w-3 h-3" />
            ~{step.walkMinutes} min walk
          </p>
        </div>
      </div>
    </motion.div>
  );
}

// =============================================================================
// 5. EXPRESS MODE OVERLAY — Full-screen express activation
// =============================================================================

export interface ExpressModeOverlayProps {
  session: ExpressModeSession;
  onStart: () => void;
  onDismiss: () => void;
  language?: Language;
}

export function ExpressModeOverlay({
  session,
  onStart,
  onDismiss,
  language = "en",
}: ExpressModeOverlayProps) {
  const labels = {
    en: {
      title: "Express Tour",
      subtitle: `${session.shortlist.length} must-sees in ~${session.route.totalMinutes} minutes`,
      noBacktrack: "No backtracking — straight-line route",
      hasBacktrack: "Fastest route optimized for your time",
      letsGo: "Let's go!",
      cancel: "Cancel",
    },
    es: {
      title: "Tour Express",
      subtitle: `${session.shortlist.length} imprescindibles en ~${session.route.totalMinutes} minutos`,
      noBacktrack: "Sin retroceder — ruta en línea recta",
      hasBacktrack: "Ruta más rápida optimizada para tu tiempo",
      letsGo: "¡Vamos!",
      cancel: "Cancelar",
    },
    he: {
      title: "סיור מהיר",
      subtitle: `${session.shortlist.length} חובה לראות בכ-${session.route.totalMinutes} דקות`,
      noBacktrack: "בלי לחזור אחורה — מסלול ישר",
      hasBacktrack: "המסלול המהיר ביותר עבורך",
      letsGo: "!יאללה",
      cancel: "ביטול",
    },
  };

  const l = getLocalizedTemplate(labels, language);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] bg-black/50 flex items-end justify-center"
      role="dialog"
      aria-modal="true"
      aria-label={l.title}
    >
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="bg-white dark:bg-stone-900 rounded-t-3xl w-full max-w-lg max-h-[85vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-stone-100 dark:border-stone-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-orange-100 dark:bg-orange-900/40 rounded-full flex items-center justify-center">
                <Zap className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-stone-900 dark:text-stone-100">{l.title}</h2>
                <p className="text-sm text-orange-600">{l.subtitle}</p>
              </div>
            </div>
            <button
              onClick={onDismiss}
              className="p-2 text-stone-400 hover:text-stone-600 transition-colors"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex items-center gap-2 mt-3 text-xs text-stone-500">
            <MapPin className="w-3.5 h-3.5" />
            <span>{session.route.isBacktrackFree ? l.noBacktrack : l.hasBacktrack}</span>
          </div>
        </div>

        {/* Shortlist */}
        <div className="px-6 py-4">
          <ExpressShortlist
            session={session}
            currentStopIndex={-1}
            onStartStop={() => onStart()}
            language={language}
          />
        </div>

        {/* Start button */}
        <div className="px-6 pb-8 safe-area-bottom">
          <button
            onClick={onStart}
            className="w-full py-4 bg-orange-500 text-white font-bold text-lg rounded-2xl hover:bg-orange-600 transition-colors flex items-center justify-center gap-2 shadow-lg"
          >
            <Zap className="w-5 h-5" />
            {l.letsGo}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

"use client";

/**
 * Pocket Mode Overlay — Enhanced
 *
 * Fullscreen black screen optimized for phone-in-pocket or phone-at-side use.
 *
 * Visual states:
 *   - SLEEP: black screen with subtle "Tap anywhere to wake" hint
 *   - AWAKE: shows current stop info + gesture hint legend
 *
 * Gesture navigation is handled by the parent hook (use-pocket-mode.ts)
 * which attaches listeners to the gestureAreaRef. This component just
 * renders the visual layer and provides the ref target.
 *
 * Gesture legend (shown on wake):
 *   - 1 tap  = pause / resume
 *   - 2 taps = next stop
 *   - 3 taps = repeat
 *   - long press = ask question
 */

import React, { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Pause,
  Play,
  SkipForward,
  RotateCcw,
  Mic,
  Smartphone,
  Volume2,
} from "lucide-react";

/* ── i18n labels ────────────────────────────────────────────────────────── */

interface PocketLabels {
  tapToWake: string;
  pocketMode: string;
  nowPlaying: string;
  paused: string;
  singleTap: string;
  doubleTap: string;
  tripleTap: string;
  longPress: string;
  exitPocket: string;
  gestureHint: string;
  stopOf: string; // "of" between stop numbers
  tourComplete: string;
  listeningForQuestion: string;
}

const LABELS: Record<string, PocketLabels> = {
  en: {
    tapToWake: "Tap anywhere to wake",
    pocketMode: "Pocket Mode",
    nowPlaying: "Now Playing",
    paused: "Paused",
    singleTap: "Pause / Resume",
    doubleTap: "Next Stop",
    tripleTap: "Repeat Stop",
    longPress: "Ask a Question",
    exitPocket: "Swipe up to exit",
    gestureHint: "Gesture Controls",
    stopOf: "of",
    tourComplete: "Tour Complete",
    listeningForQuestion: "Listening...",
  },
  es: {
    tapToWake: "Toca para despertar",
    pocketMode: "Modo Bolsillo",
    nowPlaying: "Reproduciendo",
    paused: "Pausado",
    singleTap: "Pausa / Reanudar",
    doubleTap: "Siguiente parada",
    tripleTap: "Repetir parada",
    longPress: "Hacer pregunta",
    exitPocket: "Desliza arriba para salir",
    gestureHint: "Controles gestuales",
    stopOf: "de",
    tourComplete: "Tour Completo",
    listeningForQuestion: "Escuchando...",
  },
  he: {
    tapToWake: "הקש בכל מקום להתעוררות",
    pocketMode: "מצב כיס",
    nowPlaying: "מנגן כעת",
    paused: "מושהה",
    singleTap: "השהה / המשך",
    doubleTap: "תחנה הבאה",
    tripleTap: "חזור על התחנה",
    longPress: "שאל שאלה",
    exitPocket: "החלק למעלה ליציאה",
    gestureHint: "שליטה במחוות",
    stopOf: "מתוך",
    tourComplete: "הסיור הסתיים",
    listeningForQuestion: "...מאזין",
  },
  fr: {
    tapToWake: "Touchez pour réveiller",
    pocketMode: "Mode Poche",
    nowPlaying: "En cours",
    paused: "En pause",
    singleTap: "Pause / Reprendre",
    doubleTap: "Arrêt suivant",
    tripleTap: "Répéter l'arrêt",
    longPress: "Poser une question",
    exitPocket: "Glissez vers le haut pour quitter",
    gestureHint: "Contrôles gestuels",
    stopOf: "sur",
    tourComplete: "Visite terminée",
    listeningForQuestion: "Écoute...",
  },
  de: {
    tapToWake: "Tippen zum Aufwecken",
    pocketMode: "Taschenmodus",
    nowPlaying: "Wird abgespielt",
    paused: "Pausiert",
    singleTap: "Pause / Fortsetzen",
    doubleTap: "Nächster Stopp",
    tripleTap: "Stopp wiederholen",
    longPress: "Frage stellen",
    exitPocket: "Nach oben wischen zum Beenden",
    gestureHint: "Gestensteuerung",
    stopOf: "von",
    tourComplete: "Tour abgeschlossen",
    listeningForQuestion: "Zuhören...",
  },
};

/* ── Props ──────────────────────────────────────────────────────────────── */

export interface PocketModeProps {
  active: boolean;
  isPlaying: boolean;
  currentStopTitle: string;
  currentStopIndex: number;
  totalStops: number;
  hasNextStop: boolean;
  isTourComplete: boolean;
  isListeningForQuestion: boolean;
  language: string;
  /** The gesture area ref from usePocketMode — gesture listeners attach here */
  gestureAreaRef: React.RefObject<HTMLDivElement | null>;
  /** Last detected gesture for visual feedback */
  lastGesture: string | null;
  onExitPocketMode: () => void;
}

/* ── Gesture feedback badge ─────────────────────────────────────────────── */

function GestureFeedback({ gesture, language }: { gesture: string | null; language: string }) {
  const l = LABELS[language] || LABELS.en;

  const gestureLabel = (() => {
    switch (gesture) {
      case "single_tap": return l.singleTap;
      case "double_tap": return l.doubleTap;
      case "triple_tap": return l.tripleTap;
      case "long_press": return l.longPress;
      default: return null;
    }
  })();

  const gestureIcon = (() => {
    switch (gesture) {
      case "single_tap": return <Pause className="w-5 h-5" />;
      case "double_tap": return <SkipForward className="w-5 h-5" />;
      case "triple_tap": return <RotateCcw className="w-5 h-5" />;
      case "long_press": return <Mic className="w-5 h-5" />;
      default: return null;
    }
  })();

  return (
    <AnimatePresence>
      {gestureLabel && (
        <motion.div
          key={gesture}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ duration: 0.2 }}
          className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center gap-3 bg-white/10 backdrop-blur-sm rounded-2xl px-6 py-3 z-10"
        >
          <span className="text-white/80">{gestureIcon}</span>
          <span className="text-white text-lg font-medium">{gestureLabel}</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ── Main component ─────────────────────────────────────────────────────── */

export function PocketModeOverlay({
  active,
  isPlaying,
  currentStopTitle,
  currentStopIndex,
  totalStops,
  hasNextStop,
  isTourComplete,
  isListeningForQuestion,
  language,
  gestureAreaRef,
  lastGesture,
  onExitPocketMode,
}: PocketModeProps) {
  const l = LABELS[language] || LABELS.en;
  const [isAwake, setIsAwake] = useState(false);
  const awakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swipeStartRef = useRef<number | null>(null);

  // Auto-sleep after 5 seconds of inactivity in awake state
  useEffect(() => {
    if (!active || !isAwake) return;

    awakeTimerRef.current = setTimeout(() => {
      setIsAwake(false);
    }, 5000);

    return () => {
      if (awakeTimerRef.current) clearTimeout(awakeTimerRef.current);
    };
  }, [active, isAwake, lastGesture]);

  // Reset awake state when entering/leaving pocket mode, and wake on gesture.
  // Adjusted during render from the previous props.
  const [prevActive, setPrevActive] = useState<boolean | null>(null);
  const [prevGesture, setPrevGesture] = useState(lastGesture);
  if (prevActive !== active || prevGesture !== lastGesture) {
    const activeChanged = prevActive !== active;
    setPrevActive(active);
    setPrevGesture(lastGesture);
    if (activeChanged) {
      setIsAwake(active); // Show gesture legend briefly on entry
    }
    if (lastGesture && active) {
      setIsAwake(true);
    }
  }

  // Swipe-up to exit detection
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    swipeStartRef.current = e.touches[0].clientY;
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (swipeStartRef.current === null) return;
    const delta = swipeStartRef.current - e.changedTouches[0].clientY;
    swipeStartRef.current = null;
    // Swipe up > 100px = exit pocket mode
    if (delta > 100) {
      onExitPocketMode();
    }
  }, [onExitPocketMode]);

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key="pocket-mode"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-[70] bg-black select-none"
          role="dialog"
          aria-modal="true"
          aria-label={l.pocketMode}
        >
          {/* Gesture capture area — covers entire screen */}
          <div
            ref={gestureAreaRef}
            className="absolute inset-0 z-[71]"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          />

          {/* Gesture feedback badge */}
          <GestureFeedback gesture={lastGesture} language={language} />

          {/* Listening indicator */}
          <AnimatePresence>
            {isListeningForQuestion && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                className="absolute top-16 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 bg-red-500/20 border border-red-500/30 rounded-full px-5 py-2"
              >
                <motion.div
                  animate={{ scale: [1, 1.3, 1] }}
                  transition={{ repeat: Infinity, duration: 1.5 }}
                >
                  <Mic className="w-5 h-5 text-red-400" />
                </motion.div>
                <span className="text-red-300 text-sm font-medium">
                  {l.listeningForQuestion}
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Content — Sleep or Awake state */}
          <div className="absolute inset-0 flex flex-col items-center justify-center z-[1] pointer-events-none">
            <AnimatePresence mode="wait">
              {!isAwake ? (
                /* ── SLEEP STATE: minimal black screen ── */
                <motion.div
                  key="sleep"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-center"
                >
                  {/* Large play/pause indicator (80px) */}
                  <div className="mb-6">
                    <motion.div
                      animate={isPlaying ? { scale: [1, 1.05, 1] } : {}}
                      transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
                      className="w-20 h-20 rounded-full bg-white/8 border border-white/15 flex items-center justify-center mx-auto"
                    >
                      {isPlaying ? (
                        <Pause className="w-8 h-8 text-white/50" />
                      ) : (
                        <Play className="w-8 h-8 text-white/50 ml-1" />
                      )}
                    </motion.div>
                  </div>

                  {/* Stop counter — large and clear */}
                  <p className="text-white/70 text-2xl font-light tabular-nums mb-4">
                    {currentStopIndex + 1}<span className="text-white/30 mx-1">/</span>{totalStops}
                  </p>

                  {/* Stop progress dots */}
                  <div className="flex items-center gap-1.5 justify-center mb-6">
                    {Array.from({ length: Math.min(totalStops, 12) }).map((_, i) => (
                      <div
                        key={i}
                        className={`w-2 h-2 rounded-full transition-colors ${
                          i < currentStopIndex
                            ? "bg-white/40"
                            : i === currentStopIndex
                              ? "bg-white"
                              : "bg-white/10"
                        }`}
                      />
                    ))}
                  </div>

                  {/* Subtle hint */}
                  <motion.p
                    animate={{ opacity: [0.15, 0.35, 0.15] }}
                    transition={{ repeat: Infinity, duration: 3, ease: "easeInOut" }}
                    className="text-white/25 text-sm"
                  >
                    {l.tapToWake}
                  </motion.p>
                </motion.div>
              ) : (
                /* ── AWAKE STATE: stop info + gesture legend ── */
                <motion.div
                  key="awake"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25 }}
                  className="text-center space-y-8 max-w-[320px] mx-auto px-6"
                >
                  {/* Status badge */}
                  <div className="flex items-center justify-center gap-2">
                    <div
                      className={`w-2.5 h-2.5 rounded-full ${
                        isTourComplete
                          ? "bg-amber-400"
                          : isPlaying
                            ? "bg-emerald-400 animate-pulse"
                            : "bg-white/40"
                      }`}
                    />
                    <span className="text-white/60 text-sm font-medium uppercase tracking-wider">
                      {isTourComplete
                        ? l.tourComplete
                        : isPlaying
                          ? l.nowPlaying
                          : l.paused}
                    </span>
                  </div>

                  {/* Current stop */}
                  <div>
                    <p className="text-white/40 text-xs mb-1">
                      {currentStopIndex + 1} {l.stopOf} {totalStops}
                    </p>
                    <h2 className="text-white text-xl font-semibold line-clamp-2 leading-tight">
                      {currentStopTitle}
                    </h2>
                  </div>

                  {/* Gesture legend */}
                  <div className="space-y-3 pt-4 border-t border-white/10">
                    <p className="text-white/30 text-[11px] uppercase tracking-widest mb-3">
                      {l.gestureHint}
                    </p>
                    <GestureLegendRow
                      icon={<Play className="w-4 h-4" />}
                      taps="1×"
                      label={l.singleTap}
                    />
                    <GestureLegendRow
                      icon={<SkipForward className="w-4 h-4" />}
                      taps="2×"
                      label={l.doubleTap}
                      dimmed={!hasNextStop}
                    />
                    <GestureLegendRow
                      icon={<RotateCcw className="w-4 h-4" />}
                      taps="3×"
                      label={l.tripleTap}
                    />
                    <GestureLegendRow
                      icon={<Mic className="w-4 h-4" />}
                      taps="⟴"
                      label={l.longPress}
                    />
                  </div>

                  {/* Exit hint */}
                  <motion.p
                    animate={{ opacity: [0.3, 0.6, 0.3] }}
                    transition={{ repeat: Infinity, duration: 2.5 }}
                    className="text-white/25 text-xs pt-4"
                  >
                    {l.exitPocket}
                  </motion.p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Bottom: pocket mode indicator */}
          <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 z-[1]">
            <Smartphone className="w-3.5 h-3.5 text-white/20" />
            <span className="text-white/20 text-[10px] uppercase tracking-widest">
              {l.pocketMode}
            </span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ── Gesture legend row ─────────────────────────────────────────────────── */

function GestureLegendRow({
  icon,
  taps,
  label,
  dimmed,
}: {
  icon: React.ReactNode;
  taps: string;
  label: string;
  dimmed?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-3 ${
        dimmed ? "opacity-20" : "opacity-60"
      }`}
    >
      <span className="text-white/70">{icon}</span>
      <span className="text-white/50 text-sm font-mono w-6 text-center">
        {taps}
      </span>
      <span className="text-white/70 text-sm">{label}</span>
    </div>
  );
}

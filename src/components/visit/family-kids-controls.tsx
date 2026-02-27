"use client";

/**
 * Family / Kids Controls — extracted from visit/page.tsx (L2655-2808).
 * Contains:
 *   - "Tell me more" button
 *   - Snack break / tired flow (gated by parent lock)
 *   - Parent lock toggle (long-press 2s to unlock)
 *   - Break menu overlay (restroom/cafe directions)
 *   - Museum etiquette coaching (periodic reminders)
 */

import type { Language } from "@/lib/i18n/languages";
import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Coffee, Lock, Unlock, Sparkles, Hand } from "lucide-react";

function haptic(pattern: number | number[] = 30) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
}

interface FamilyKidsControlsProps {
  language: string;
  vl: Record<string, string>;
  isPlaying: boolean;
  walkingTransition: string | null;
  currentStop: { id: string; title: string } | null;
  currentStopIndex: number;
  speakCurrentStop: () => void;
  togglePlayPause: () => void;
  speakText: (text: string) => void;
  // Parent lock — state lives in parent because StopNavigator also reads it
  parentLockActive: boolean;
  setParentLockActive: (v: boolean) => void;
  parentLockTimerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>;
  // Break menu
  showBreakMenu: boolean;
  setShowBreakMenu: (v: boolean) => void;
  // Tell me more
  showTellMeMore: boolean;
  setShowTellMeMore: (v: boolean) => void;
}

export function FamilyKidsControls({
  language,
  vl,
  isPlaying,
  walkingTransition,
  currentStop,
  currentStopIndex,
  speakCurrentStop,
  togglePlayPause,
  speakText,
  parentLockActive,
  setParentLockActive,
  parentLockTimerRef,
  showBreakMenu,
  setShowBreakMenu,
  showTellMeMore,
  setShowTellMeMore,
}: FamilyKidsControlsProps) {
  return (
    <>
      {/* "Tell me more" button — expands narration for curious kids */}
      <button
        onClick={() => {
          setShowTellMeMore(true);
          speakCurrentStop();
          haptic();
        }}
        disabled={isPlaying || !currentStop}
        className="w-full py-2.5 text-sm font-medium text-amber-600 hover:text-amber-700 bg-amber-50 dark:bg-amber-950/20 hover:bg-amber-100 dark:hover:bg-amber-950/30 transition-colors rounded-xl flex items-center justify-center gap-2 disabled:opacity-30 disabled:pointer-events-none"
      >
        <Sparkles className="w-4 h-4" />
        {vl.tellMeMore}
      </button>

      {/* Snack break / we're tired — gated by parent lock */}
      {!parentLockActive && (
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setShowBreakMenu(true);
              if (isPlaying) togglePlayPause();
              haptic();
            }}
            className="flex-1 py-2 min-h-[44px] text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5 rounded-xl"
          >
            <Coffee className="w-4 h-4" />
            {vl.snackBreak}
          </button>
          <button
            onClick={() => {
              setShowBreakMenu(true);
              if (isPlaying) togglePlayPause();
              haptic();
            }}
            className="flex-1 py-2 min-h-[44px] text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5 rounded-xl"
          >
            {vl.wereTired}
          </button>
        </div>
      )}

      {/* Parent lock toggle — long-press (2 s) required to unlock */}
      <button
        onPointerDown={() => {
          if (parentLockActive) {
            // Start long-press timer to unlock
            parentLockTimerRef.current = setTimeout(() => {
              setParentLockActive(false);
              haptic([50, 100, 50]);
              parentLockTimerRef.current = null;
            }, 2000);
          } else {
            // Instant lock
            setParentLockActive(true);
            haptic();
          }
        }}
        onPointerUp={() => {
          // Cancel long-press if released early
          if (parentLockTimerRef.current) {
            clearTimeout(parentLockTimerRef.current);
            parentLockTimerRef.current = null;
          }
        }}
        onPointerLeave={() => {
          if (parentLockTimerRef.current) {
            clearTimeout(parentLockTimerRef.current);
            parentLockTimerRef.current = null;
          }
        }}
        className="w-full py-1.5 text-[11px] text-muted-foreground/50 hover:text-muted-foreground transition-colors text-center flex items-center justify-center gap-1 select-none"
      >
        {parentLockActive ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
        {parentLockActive ? vl.unlockHint : vl.parentLock}
      </button>

      {/* Break menu overlay — real rerouting actions for restroom/cafe */}
      <AnimatePresence>
        {showBreakMenu && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200/30 dark:border-amber-800/20 space-y-3"
          >
            <p className="text-sm font-medium text-foreground text-center">
              {language === "he" ? "\u05d1\u05e1\u05d3\u05e8, \u05e0\u05d7\u05db\u05d4. \u05e7\u05d7\u05d5 \u05d0\u05ea \u05d4\u05d6\u05de\u05df." : language === "es" ? "T\u00f3mense su tiempo. Los esperamos." : "Take your time. We\u2019ll be here."}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  const restroomDir = language === "es"
                    ? "Busca las se\u00f1ales de ba\u00f1os. Suelen estar cerca de las escaleras o la entrada principal."
                    : language === "he"
                      ? "\u05d7\u05e4\u05e9\u05d5 \u05e9\u05dc\u05d8\u05d9\u05dd \u05dc\u05e9\u05d9\u05e8\u05d5\u05ea\u05d9\u05dd. \u05d4\u05dd \u05d1\u05d3\u05e8\u05da \u05db\u05dc\u05dc \u05dc\u05d9\u05d3 \u05d4\u05de\u05d3\u05e8\u05d2\u05d5\u05ea \u05d0\u05d5 \u05d4\u05db\u05e0\u05d9\u05e1\u05d4 \u05d4\u05e8\u05d0\u05e9\u05d9\u05ea."
                      : "Look for restroom signs. They\u2019re usually near the staircases or main entrance.";
                  speakText(restroomDir);
                  setShowBreakMenu(false);
                }}
                className="flex-1 py-2 text-xs text-muted-foreground hover:text-foreground bg-background rounded-lg border border-border flex items-center justify-center gap-1"
              >
                {vl.nearbyRestrooms}
              </button>
              <button
                onClick={() => {
                  const cafeDir = language === "es"
                    ? "El caf\u00e9 suele estar en la planta baja o cerca de la tienda del museo. Pregunta a cualquier empleado."
                    : language === "he"
                      ? "\u05d1\u05d9\u05ea \u05d4\u05e7\u05e4\u05d4 \u05d1\u05d3\u05e8\u05da \u05db\u05dc\u05dc \u05d1\u05e7\u05d5\u05de\u05ea \u05d4\u05e7\u05e8\u05e7\u05e2 \u05d0\u05d5 \u05dc\u05d9\u05d3 \u05d7\u05e0\u05d5\u05ea \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df. \u05e9\u05d0\u05dc\u05d5 \u05db\u05dc \u05e2\u05d5\u05d1\u05d3."
                      : "The caf\u00e9 is usually on the ground floor or near the museum shop. Ask any staff member.";
                  speakText(cafeDir);
                  setShowBreakMenu(false);
                }}
                className="flex-1 py-2 text-xs text-muted-foreground hover:text-foreground bg-background rounded-lg border border-border flex items-center justify-center gap-1"
              >
                <Coffee className="w-3 h-3" />
                {vl.nearbyCafe}
              </button>
            </div>
            <button
              onClick={() => {
                setShowBreakMenu(false);
                haptic();
              }}
              className="w-full py-2.5 text-sm font-medium text-amber-700 bg-amber-100 dark:bg-amber-900/30 hover:bg-amber-200 dark:hover:bg-amber-900/50 rounded-xl transition-colors"
            >
              {vl.resumeTour}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Museum etiquette coaching — gentle, periodic reminders for families */}
      {currentStopIndex > 0 && currentStopIndex % 4 === 0 && !walkingTransition && !isPlaying && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-[11px] text-amber-600/70 text-center px-4 flex items-center justify-center gap-1"
        >
          <Hand className="w-3 h-3" />
          {currentStopIndex % 8 === 0
            ? vl.insideVoices
            : currentStopIndex % 8 === 4
              ? vl.dontTouch
              : vl.stayClose}
        </motion.p>
      )}
    </>
  );
}

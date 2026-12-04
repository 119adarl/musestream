"use client";

/**
 * Stop Navigator
 * Bottom control bar: primary action button (play/pause/next/finish),
 * previous/next stop buttons, secondary controls row (repeat, scan, describe, help).
 */

import type { FeedbackRating } from "@/lib/pacing-engine";
import type { Language } from "@/lib/i18n/languages";
import React from "react";
import type { LucideIcon } from "lucide-react";
import {
  ChevronLeft,
  ChevronDownIcon,
  RotateCcw,
  Eye,
  Scan,
  Sparkles,
  HelpCircle,
  Map as MapIcon,
  Smartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { QAButton } from "@/components/qa-button";
import { StopFeedback } from "@/components/stop-feedback";
import type { VisitPlan, VisitPlanStop } from "@/types/tour";

export interface PrimaryAction {
  label: string;
  Icon: LucideIcon;
  action: () => void;
  color: string;
}

export interface StopNavigatorProps {
  // ── Tour state ──
  visitPlan: VisitPlan | null;
  currentStop: VisitPlanStop | null;
  currentStopIndex: number;
  isPlaying: boolean;
  isInterrupted: boolean;
  isTextOnlyMode: boolean;
  walkingTransition: string | null;
  hasPreviousStop: boolean;
  parentLockActive: boolean;
  language: string;

  // ── Primary action ──
  primaryAction: PrimaryAction;

  // ── Callbacks ──
  onPreviousStop: () => void;
  onSpeakCurrentStop: () => void;
  onOpenScan: () => void;
  onOpenSerendipity: () => void;
  onShowHelp: () => void;
  onOpenMap?: () => void;
  onTogglePocketMode?: () => void;
  onHaptic: (pattern?: number | number[]) => void;

  // ── Audio description ──
  audioDescEnabled: boolean;
  onToggleAudioDesc: () => void;

  // ── Q&A ──
  onQuestion: (question: string) => Promise<void>;
  lastQAAnswer?: string;
  isKidsMode: boolean;

  // ── Feedback ──
  pendingFeedback: boolean;
  onRate: (rating: FeedbackRating) => void;
  onDismissFeedback: () => void;
  isCoupleMode: boolean;
  isFriendsMode: boolean;
  isScholarlyMode: boolean;

  // ── Solo mode disclosure ──
  isSoloMode: boolean;
  showSecondaryControls: boolean;
  onShowSecondaryControls: () => void;

  // ── Labels ──
  labels: {
    repeatThat: string;
    scan: string;
    imLost: string;
  };
}

export function StopNavigator({
  visitPlan,
  currentStop,
  currentStopIndex,
  isPlaying,
  isInterrupted,
  isTextOnlyMode,
  walkingTransition,
  hasPreviousStop,
  parentLockActive,
  language,
  primaryAction,
  onPreviousStop,
  onSpeakCurrentStop,
  onOpenScan,
  onOpenSerendipity,
  onShowHelp,
  onOpenMap,
  onTogglePocketMode,
  onHaptic,
  audioDescEnabled,
  onToggleAudioDesc,
  onQuestion,
  lastQAAnswer,
  isKidsMode,
  pendingFeedback,
  onRate,
  onDismissFeedback,
  isCoupleMode,
  isFriendsMode,
  isScholarlyMode,
  isSoloMode,
  showSecondaryControls,
  onShowSecondaryControls,
  labels,
}: StopNavigatorProps) {
  return (
    <>
      {/* Post-stop feedback strip */}
      <StopFeedback
        visible={
          pendingFeedback &&
          !isPlaying &&
          !walkingTransition &&
          !isInterrupted
        }
        onRate={onRate}
        onDismiss={onDismissFeedback}
        isCoupleMode={isCoupleMode}
        isKidsMode={isKidsMode}
        isFriendsMode={isFriendsMode}
        isScholarlyMode={isScholarlyMode}
      />

      {/* Action row — gated by parent lock in kids mode */}
      <div
        className={`flex items-center gap-3 ${parentLockActive ? "opacity-40 pointer-events-none" : ""}`}
      >
        {/* Previous (small) */}
        <button
          onClick={onPreviousStop}
          disabled={!hasPreviousStop || parentLockActive}
          className="min-w-[52px] min-h-[52px] rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors disabled:opacity-30 disabled:pointer-events-none"
          aria-label="Previous stop"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>

        {/* PRIMARY ACTION — the one thing on screen */}
        <Button
          onClick={() => {
            onHaptic();
            primaryAction.action();
          }}
          disabled={!currentStop || parentLockActive}
          aria-label={primaryAction.label}
          data-focus="primary-action"
          className={`flex-1 h-16 text-lg font-bold rounded-2xl shadow-lg transition-all ${primaryAction.color}`}
        >
          <primaryAction.Icon className="w-6 h-6 mr-2" />
          {primaryAction.label}
        </Button>

        {/* Ask question (small) */}
        <QAButton
          onQuestion={onQuestion}
          isActive={isInterrupted}
          isSpeaking={isPlaying}
          variant="minimal"
          className="min-w-[52px] min-h-[52px] rounded-xl"
          lastAnswer={isTextOnlyMode ? lastQAAnswer : undefined}
          isKidsMode={isKidsMode}
        />
      </div>

      {/* Solo minimal mode: disclosure toggle for secondary controls */}
      {isSoloMode && !showSecondaryControls && (
        <button
          onClick={onShowSecondaryControls}
          className="w-full py-1.5 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors flex items-center justify-center gap-1"
        >
          <ChevronDownIcon className="w-3.5 h-3.5" />
          {language === "es"
            ? "Más opciones"
            : language === "he"
              ? "אפשרויות נוספות"
              : "More options"}
        </button>
      )}

      {/* Secondary row — Repeat | Describe | Scan | Explore | Where am I? */}
      {(showSecondaryControls || !isSoloMode) && (
        <div className="flex items-center gap-2">
          {/* Repeat last narration */}
          <button
            onClick={onSpeakCurrentStop}
            disabled={isPlaying || !currentStop}
            className="flex-1 py-2 min-h-[44px] text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5 rounded-xl disabled:opacity-30 disabled:pointer-events-none"
            aria-label={labels.repeatThat}
          >
            <RotateCcw className="w-4 h-4" />
            {labels.repeatThat}
          </button>

          {/* Audio Description toggle */}
          <button
            onClick={onToggleAudioDesc}
            data-focus="audio-desc-toggle"
            role="switch"
            aria-checked={audioDescEnabled}
            aria-label={
              language === "es"
                ? "Describir obras de arte"
                : language === "he"
                  ? "תאר יצירות"
                  : "Describe artwork"
            }
            className={`flex-1 py-2 min-h-[44px] text-sm transition-colors flex items-center justify-center gap-1.5 rounded-xl ${
              audioDescEnabled
                ? "text-blue-600 bg-blue-50 dark:bg-blue-950/20 font-medium"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Eye className="w-4 h-4" />
            {language === "es"
              ? "Describir"
              : language === "he"
                ? "תאר"
                : "Describe"}
          </button>

          {/* Scan label or QR */}
          {visitPlan && (
            <button
              onClick={onOpenScan}
              disabled={!currentStop}
              className="flex-1 py-2 min-h-[44px] text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5 rounded-xl disabled:opacity-30 disabled:pointer-events-none"
              aria-label={labels.scan}
            >
              <Scan className="w-4 h-4" />
              {labels.scan}
            </button>
          )}

          {/* Scan Anything — serendipity discovery mode */}
          {visitPlan && (
            <button
              onClick={onOpenSerendipity}
              disabled={!currentStop}
              className="flex-1 py-2 min-h-[44px] text-sm text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 transition-colors flex items-center justify-center gap-1.5 rounded-xl disabled:opacity-30 disabled:pointer-events-none"
              aria-label={
                language === "es"
                  ? "Explorar"
                  : language === "he"
                    ? "חקור"
                    : "Explore"
              }
            >
              <Sparkles className="w-4 h-4" />
              {language === "es"
                ? "Explorar"
                : language === "he"
                  ? "חקור"
                  : "Explore"}
            </button>
          )}

          {/* Map */}
          {onOpenMap && (
            <button
              onClick={onOpenMap}
              className="flex-1 py-2 min-h-[44px] text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5 rounded-xl"
              aria-label="Open tour map"
            >
              <MapIcon className="w-4 h-4" />
              {language === "es"
                ? "Mapa"
                : language === "he"
                  ? "מפה"
                  : "Map"}
            </button>
          )}

          {/* Pocket mode toggle — phone icon */}
          {onTogglePocketMode && (
            <button
              onClick={() => {
                onHaptic();
                onTogglePocketMode();
              }}
              className="flex-1 py-2 min-h-[44px] text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5 rounded-xl"
              aria-label={
                language === "es"
                  ? "Modo bolsillo"
                  : language === "he"
                    ? "מצב כיס"
                    : "Pocket mode"
              }
            >
              <Smartphone className="w-4 h-4" />
              {language === "es"
                ? "Bolsillo"
                : language === "he"
                  ? "כיס"
                  : "Pocket"}
            </button>
          )}

          {/* Help */}
          <button
            onClick={onShowHelp}
            className="flex-1 py-2 min-h-[44px] text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5 rounded-xl"
          >
            <HelpCircle className="w-4 h-4" />
            {labels.imLost}
          </button>
        </div>
      )}
    </>
  );
}

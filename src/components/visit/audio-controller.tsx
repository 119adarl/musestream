"use client";

/**
 * Audio Controller
 * Guide center panel: speaking avatar, state label, narration text / rich reading card,
 * walking direction card, transcript toggle, sources, scholarly/creator tools.
 */

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Footprints,
  BookOpen,
  AlertTriangle,
  RefreshCw,
  Check,
  MapPin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SpeakingAvatar } from "@/components/speaking-avatar";
import { NavigationCard } from "@/components/navigation-card";
import { ContextualTipBanner } from "@/components/contextual-tip-banner";
import { VocabularyTooltipText } from "@/components/vocabulary-tooltip";
import { RichNarrationCard } from "@/components/rich-narration-card";
import { StopSourcesView } from "@/components/stop-sources-view";
import { StopIssueReport } from "@/components/stop-issue-report";
import { ScholarlyToolbar } from "@/components/scholarly-tools";
import { CreatorToolbar } from "@/components/creator-tools";
import type { VisitPlan, VisitPlanStop } from "@/types/tour";
import type { NavigationContext as NavContextType } from "@/lib/navigation-engine";
import type { ContextualTip } from "@/lib/first-timer-experience";

export interface AudioControllerProps {
  // ── Tour state ──
  visitPlan: VisitPlan | null;
  currentStop: VisitPlanStop | null;
  currentStopIndex: number;
  isPlaying: boolean;
  isInterrupted: boolean;
  isTextOnlyMode: boolean;
  /** Non-premium neural TTS — audio plays but at lower quality */
  isReducedQualityAudio?: boolean;
  /** Data staleness for the current tour */
  dataStaleness?: "fresh" | "aging" | "stale";
  isFirstTimerMode: boolean;
  isScholarlyMode: boolean;
  isCreatorMode: boolean;
  museumId: string;
  language: string;
  guideStateLabel: string;

  // ── Audio chunk progress ──
  currentChunkIndex: number;
  totalChunks: number;

  // ── Narration text ──
  currentSpokenText: string;
  showNarrationText: boolean;
  onToggleNarrationText: (show: boolean) => void;

  // ── Walking transition ──
  walkingTransition: string | null;
  navContext: NavContextType | null;
  walkingProgress: number;
  onSkipWalking: () => void;
  onShowOnMap?: () => void;
  nextStopData: VisitPlanStop | null;

  // ── Gallery reroute ──
  hasReroute: boolean;
  galleryReroutePlan: { actions: Array<{ type: string; reason: string }> } | null;
  rerouteApplied: boolean;
  onAcceptReroute: () => void;
  onDismissReroute: () => void;

  // ── Contextual tips ──
  activeTip: ContextualTip | null;
  onDismissTip: (tipId: string) => void;

  // ── Labels ──
  labels: {
    hideTranscript: string;
    showTranscript: string;
    stReady: string;
  };

  // ── i18n helper ──
  t: { visit: { stop: string; of: string } };
}

export function AudioController({
  visitPlan,
  currentStop,
  currentStopIndex,
  isPlaying,
  isInterrupted,
  isTextOnlyMode,
  isReducedQualityAudio,
  dataStaleness,
  isFirstTimerMode,
  isScholarlyMode,
  isCreatorMode,
  museumId,
  language,
  guideStateLabel,
  currentChunkIndex,
  totalChunks,
  currentSpokenText,
  showNarrationText,
  onToggleNarrationText,
  walkingTransition,
  navContext,
  walkingProgress,
  onSkipWalking,
  onShowOnMap,
  nextStopData,
  hasReroute,
  galleryReroutePlan,
  rerouteApplied,
  onAcceptReroute,
  onDismissReroute,
  activeTip,
  onDismissTip,
  labels,
  t,
}: AudioControllerProps) {
  const hasNextStop = visitPlan
    ? currentStopIndex < visitPlan.stops.length - 1
    : false;

  return (
    <div
      className={`flex-1 flex flex-col items-center px-6 overflow-y-auto ${
        isTextOnlyMode ? "justify-start pt-6" : "pt-[12vh]"
      }`}
    >
      {/* Giant guide avatar */}
      <SpeakingAvatar
        isSpeaking={isPlaying}
        isListening={isInterrupted}
        size="xl"
        progress={currentChunkIndex / Math.max(totalChunks, 1)}
        tourProgress={
          visitPlan ? currentStopIndex / visitPlan.stops.length : 0
        }
      />

      {/* State label — one word */}
      <AnimatePresence mode="wait">
        <motion.p
          key={guideStateLabel}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          aria-live="polite"
          aria-atomic="true"
          role="status"
          className="mt-6 text-sm font-medium uppercase tracking-widest text-muted-foreground"
        >
          {guideStateLabel}
        </motion.p>

        {/* Screen reader tour progress */}
        <span
          className="sr-only"
          aria-live="assertive"
          aria-atomic="true"
          data-focus="stop-title"
          tabIndex={-1}
          role="heading"
          aria-level={2}
        >
          {currentStop
            ? `Stop ${currentStopIndex + 1} of ${visitPlan?.stops.length ?? 0}: ${currentStop.title}`
            : ""}
        </span>
      </AnimatePresence>

      {/* ── Reduced quality audio badge ── */}
      {isReducedQualityAudio && !isTextOnlyMode && (
        <p className="mt-1 text-[11px] text-muted-foreground/60 tracking-wide">
          Free voice quality
        </p>
      )}

      {/* ── Gallery reroute notification banner ── */}
      <AnimatePresence>
        {hasReroute && galleryReroutePlan && (
          <motion.div
            key="gallery-reroute"
            initial={{ opacity: 0, y: -16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.98 }}
            transition={{ duration: 0.35, ease: "easeOut" }}
            className="mt-4 w-full max-w-xs"
          >
            <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 rounded-2xl p-4 shadow-sm">
              <div className="flex items-start gap-3 mb-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-amber-900 dark:text-amber-100">
                    {galleryReroutePlan.actions[0]?.type === "swap"
                      ? language === "es"
                        ? "Cambio de ruta"
                        : language === "he"
                          ? "שינוי מסלול"
                          : "Route Change"
                      : galleryReroutePlan.actions[0]?.type === "defer"
                        ? language === "es"
                          ? "Parada pospuesta"
                          : language === "he"
                            ? "תחנה נדחתה"
                            : "Stop Deferred"
                        : language === "es"
                          ? "Parada omitida"
                          : language === "he"
                            ? "תחנה הושמטה"
                            : "Stop Skipped"}
                  </p>
                  <p className="text-xs text-amber-700 dark:text-amber-300 mt-1 leading-relaxed">
                    {galleryReroutePlan.actions[0]?.reason}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="default"
                  className="flex-1 bg-amber-600 hover:bg-amber-700 text-white text-xs h-8"
                  onClick={onAcceptReroute}
                >
                  <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                  {language === "es"
                    ? "Aceptar"
                    : language === "he"
                      ? "אשר"
                      : "Accept"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-xs h-8"
                  onClick={onDismissReroute}
                >
                  {language === "es"
                    ? "Continuar así"
                    : language === "he"
                      ? "המשך כרגיל"
                      : "Keep route"}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Reroute applied flash ── */}
      <AnimatePresence>
        {rerouteApplied && (
          <motion.div
            key="reroute-applied"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="mt-3 flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400"
          >
            <Check className="w-4 h-4" />
            <span>
              {language === "es"
                ? "Ruta actualizada"
                : language === "he"
                  ? "המסלול עודכן"
                  : "Route updated"}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── First-timer contextual tip ── */}
      <ContextualTipBanner
        tip={activeTip}
        onDismiss={onDismissTip}
        enabled={isFirstTimerMode}
      />

      {/* ── Walking direction card (shown between stops) ── */}
      <AnimatePresence mode="wait">
        {walkingTransition && navContext ? (
          <NavigationCard
            key="walking-nav"
            nav={navContext}
            passBy={undefined}
            onArrive={onSkipWalking}
            onShowOnMap={onShowOnMap}
            isSpeaking={isPlaying}
            compact={false}
            walkingProgress={walkingProgress}
            className="mt-5"
          />
        ) : walkingTransition ? (
          /* Fallback: "Walk to next stop" card when navContext isn't built */
          <motion.div
            key="walking-simple"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="mt-5 w-full max-w-sm"
            role="status"
            aria-live="assertive"
            data-focus="walking-direction"
            tabIndex={-1}
          >
            <div className="bg-background border border-border rounded-2xl shadow-lg overflow-hidden">
              {/* Header */}
              <div className="px-4 pt-4 pb-3 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <Footprints className="w-5 h-5 text-[var(--sage)]" />
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Walk to next stop
                  </span>
                </div>
              </div>

              {/* Walking instruction */}
              <div className="px-4 py-4">
                <p className="text-base text-foreground leading-relaxed">
                  {walkingTransition}
                </p>

                {/* Walking progress bar */}
                <div className="mt-3 h-1 rounded-full bg-[var(--sage)]/10 overflow-hidden">
                  <div
                    className="h-full bg-[var(--sage)]/60 rounded-full transition-all duration-200"
                    style={{ width: `${walkingProgress * 100}%` }}
                  />
                </div>
              </div>

              {/* Action buttons */}
              <div className="px-4 pb-4 flex gap-2">
                {onShowOnMap && (
                  <button
                    onClick={onShowOnMap}
                    className="h-12 px-4 rounded-xl border border-[var(--terracotta)]/30 text-[var(--terracotta)] text-sm font-medium hover:bg-[var(--terracotta)]/5 active:scale-[0.98] transition-all flex items-center gap-1.5"
                  >
                    <MapPin className="w-4 h-4" />
                    Map
                  </button>
                )}
                <button
                  onClick={onSkipWalking}
                  className="flex-1 h-12 rounded-xl bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white text-base font-medium active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                >
                  <Check className="w-5 h-5" />
                  I&apos;m there
                </button>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="current"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="mt-6 w-full max-w-sm mx-auto"
          >
            {/* Stop card — fills the space with clear structure */}
            <div className="bg-card/50 border border-border/40 rounded-2xl p-5">
              {/* Stop counter + section */}
              <div className="flex items-center justify-between mb-3">
                {visitPlan && (
                  <span className="text-[11px] uppercase tracking-widest text-muted-foreground/70 font-medium">
                    {t.visit.stop} {currentStopIndex + 1} {t.visit.of} {visitPlan.stops.length}
                  </span>
                )}
                {currentStop?.sectionHint && (
                  <span className="text-xs text-muted-foreground bg-muted/40 px-2 py-0.5 rounded-full truncate max-w-[45%]">
                    {currentStop.sectionHint}
                  </span>
                )}
              </div>

              {/* Stop title — large, serif, prominent */}
              <h1 className="font-serif text-2xl text-foreground leading-tight">
                {currentStop?.title ?? "Loading\u2026"}
              </h1>

              {/* Emotional hook or narration teaser */}
              {currentStop?.narrative?.emotionalHook && !showNarrationText && (
                <p className="mt-3 text-sm text-muted-foreground/80 italic leading-relaxed line-clamp-2">
                  &ldquo;{currentStop.narrative.emotionalHook}&rdquo;
                </p>
              )}

              {/* Walking instruction preview when guide is ready */}
              {guideStateLabel === labels.stReady &&
                hasNextStop &&
                nextStopData?.walkingInstruction && (
                  <div className="mt-4 pt-3 border-t border-border/30 flex items-start gap-2 text-sm text-muted-foreground">
                    <Footprints className="w-4 h-4 shrink-0 mt-0.5" />
                    <span className="line-clamp-2 leading-relaxed">
                      {nextStopData.walkingInstruction}
                    </span>
                  </div>
                )}
            </div>

            {/* ── Narration panel ── */}
            {isTextOnlyMode && currentStop ? (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-4 w-full max-w-md mx-auto text-left overflow-y-auto scroll-smooth max-h-[65vh]"
              >
                <RichNarrationCard
                  stop={currentStop}
                  museumId={museumId}
                  language={language}
                  isFirstTimer={isFirstTimerMode}
                  stopIndex={currentStopIndex}
                  totalStops={visitPlan?.stops.length}
                />

                {/* ── Sources + Issue Report ── */}
                {(currentStop as any).provenance && (
                  <div className="mt-3 flex items-center gap-3">
                    <StopSourcesView
                      provenance={(currentStop as any).provenance}
                      scholarlyMode={isScholarlyMode}
                      staleness={dataStaleness}
                    />
                    <StopIssueReport
                      stopId={currentStop.id}
                      stopTitle={currentStop.title}
                      museumId={museumId}
                    />
                  </div>
                )}

                {/* ── Scholarly research tools ── */}
                {isScholarlyMode && currentStop && (
                  <ScholarlyToolbar
                    stop={currentStop}
                    museumName={visitPlan?.museumName || museumId}
                    museumCity=""
                    museumId={museumId}
                    language={language}
                  />
                )}

                {/* ── Creator tools ── */}
                {isCreatorMode && currentStop && (
                  <CreatorToolbar
                    stop={currentStop}
                    museumId={museumId}
                    museumName={visitPlan?.museumName || museumId}
                  />
                )}
              </motion.div>
            ) : (
              currentSpokenText &&
              showNarrationText && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-4 w-full max-w-sm mx-auto text-left"
                >
                  <div className="bg-muted/30 rounded-xl p-4 overflow-y-auto scroll-smooth max-h-[35vh]">
                    {isFirstTimerMode ? (
                      <VocabularyTooltipText
                        text={currentSpokenText}
                        language={
                          (language as "en" | "es" | "he") || "en"
                        }
                        enabled={isFirstTimerMode}
                        className="leading-relaxed text-sm text-muted-foreground"
                      />
                    ) : (
                      <p className="leading-relaxed text-sm text-muted-foreground">
                        {currentSpokenText}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => onToggleNarrationText(false)}
                    className="mt-1 text-xs text-muted-foreground hover:text-foreground transition-colors mx-auto block"
                  >
                    {labels.hideTranscript}
                  </button>

                  {/* ── Sources + Issue Report ── */}
                  {currentStop && (currentStop as any).provenance && (
                    <div className="mt-2 flex items-center gap-3">
                      <StopSourcesView
                        provenance={(currentStop as any).provenance}
                        scholarlyMode={isScholarlyMode}
                        staleness={dataStaleness}
                      />
                      <StopIssueReport
                        stopId={currentStop.id}
                        stopTitle={currentStop.title}
                        museumId={museumId}
                      />
                    </div>
                  )}

                  {/* ── Scholarly research tools ── */}
                  {isScholarlyMode && currentStop && (
                    <ScholarlyToolbar
                      stop={currentStop}
                      museumName={visitPlan?.museumName || museumId}
                      museumCity=""
                      museumId={museumId}
                      language={language}
                    />
                  )}

                  {/* ── Creator tools ── */}
                  {isCreatorMode && currentStop && (
                    <CreatorToolbar
                      stop={currentStop}
                      museumId={museumId}
                      museumName={visitPlan?.museumName || museumId}
                    />
                  )}
                </motion.div>
              )
            )}

            {/* Toggle to show transcript (when hidden and audio is playing) */}
            {currentSpokenText &&
              !showNarrationText &&
              !isTextOnlyMode &&
              isPlaying && (
                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 1 }}
                  onClick={() => onToggleNarrationText(true)}
                  className="mt-3 text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 mx-auto"
                >
                  <BookOpen className="w-3 h-3" />
                  {labels.showTranscript}
                </motion.button>
              )}

          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

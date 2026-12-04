"use client";

/**
 * Audio Controller
 * Guide center panel: speaking avatar, state label, narration text / rich reading card,
 * walking direction card, transcript toggle, sources, scholarly/creator tools.
 */

import type { Language } from "@/lib/i18n/languages";
import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Footprints,
  BookOpen,
  AlertTriangle,
  RefreshCw,
  Check,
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
import { ArtworkHero } from "@/components/artwork-hero";
import type { VisitPlan, VisitPlanStop, ProvenanceInfo } from "@/types/tour";
import type { StopProvenance } from "@/types/tour-stop";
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
  isFirstTimerMode: boolean;
  isScholarlyMode: boolean;
  isCreatorMode: boolean;
  museumId: string;
  language: Language;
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

/**
 * Adapt a stop's ProvenanceInfo (numeric confidence, {url,title} sources) to
 * the StopProvenance shape the sources view renders. Thresholds match the
 * server-side mapping in /api/tour/generate.
 */
function toStopProvenance(info: ProvenanceInfo): StopProvenance {
  return {
    provenance: info.provenance,
    confidence: info.confidence >= 0.8 ? "high" : info.confidence >= 0.5 ? "medium" : "low",
    sources: info.sources.map((s) => ({
      type: "other" as const,
      name: s.title || s.url,
      url: s.url,
    })),
    note: info.note,
  };
}

export function AudioController({
  visitPlan,
  currentStop,
  currentStopIndex,
  isPlaying,
  isInterrupted,
  isTextOnlyMode,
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

  const artworkImageUrl = currentStop?.imageUrl || null;
  // Stops carry no structured artist field; the hero falls back to the title.
  const artworkArtist: string | undefined = undefined;
  const stopProvenance = currentStop ? toStopProvenance(currentStop.provenanceInfo) : null;

  return (
    <div
      className={`flex-1 flex flex-col overflow-y-auto ${
        isTextOnlyMode ? "pt-0" : ""
      }`}
    >
      {/* ── Artwork hero image (top 40% of screen) ── */}
      {currentStop && !walkingTransition && (
        <AnimatePresence mode="wait">
          <motion.div
            key={`hero-${currentStop.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          >
            <ArtworkHero
              imageUrl={artworkImageUrl}
              title={currentStop.title}
              artist={artworkArtist}
              factConfidence={currentStop.factConfidence}
            />
          </motion.div>
        </AnimatePresence>
      )}

      {/* Guide avatar — smaller, positioned below the hero */}
      <div className="flex flex-col items-center px-6">
        <div className={walkingTransition ? "mt-6" : "-mt-6 relative z-10"}>
          <SpeakingAvatar
            isSpeaking={isPlaying}
            isListening={isInterrupted}
            size="xl"
            progress={currentChunkIndex / Math.max(totalChunks, 1)}
            tourProgress={
              visitPlan ? currentStopIndex / visitPlan.stops.length : 0
            }
          />
        </div>

        {/* State label */}
        <AnimatePresence mode="wait">
          <motion.p
            key={guideStateLabel}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            aria-live="polite"
            aria-atomic="true"
            role="status"
            className="mt-3 text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground"
          >
            {guideStateLabel}
          </motion.p>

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

      {/* ── Walking direction card (slides up cleanly between stops) ── */}
      <AnimatePresence mode="wait">
        {walkingTransition && navContext ? (
          <NavigationCard
            key="walking-nav"
            nav={navContext}
            passBy={undefined}
            onArrive={onSkipWalking}
            isSpeaking={isPlaying}
            compact={false}
            walkingProgress={walkingProgress}
            className="mt-5"
          />
        ) : walkingTransition ? (
          <motion.div
            key="walking-simple"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="mt-5 w-full max-w-sm mx-auto"
            role="status"
            aria-live="assertive"
            data-focus="walking-direction"
            tabIndex={-1}
          >
            <div className="bg-card border border-border rounded-2xl p-5 shadow-sm museum-card">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--sage)]/10 flex items-center justify-center shrink-0">
                  <Footprints className="w-5 h-5 text-[var(--sage)]" aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground mb-0.5">
                    {language === "es" ? "Caminando" : language === "he" ? "הליכה" : "Walking"}
                  </p>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {walkingTransition}
                  </p>
                </div>
              </div>
              <div className="mt-3 h-1.5 rounded-full bg-muted overflow-hidden">
                <motion.div
                  className="h-full bg-[var(--sage)] rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${walkingProgress * 100}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="current"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="mt-4 text-center"
          >
            {/* Stop title (only if no hero image showed it) */}
            {!artworkImageUrl && currentStop && (
              <>
                {visitPlan && (
                  <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground/50 mb-2">
                    {currentStopIndex + 1} / {visitPlan.stops.length}
                  </p>
                )}
                <h1 className="font-serif text-2xl text-foreground leading-tight max-w-xs mx-auto">
                  {currentStop.title}
                </h1>
                {currentStop.sectionHint && (
                  <p className="mt-1 text-sm text-muted-foreground italic">
                    {currentStop.sectionHint}
                  </p>
                )}
              </>
            )}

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
                {stopProvenance && (
                  <div className="mt-3 flex items-center gap-3">
                    <StopSourcesView
                      provenance={stopProvenance}
                      scholarlyMode={isScholarlyMode}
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
                          language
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
                  {currentStop && stopProvenance && (
                    <div className="mt-2 flex items-center gap-3">
                      <StopSourcesView
                        provenance={stopProvenance}
                        scholarlyMode={isScholarlyMode}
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

            {/* Subtle next-direction hint when guide is ready */}
            {guideStateLabel === labels.stReady &&
              hasNextStop &&
              nextStopData?.walkingInstruction && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.5 }}
                  className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground"
                >
                  <Footprints className="w-4 h-4 shrink-0" />
                  <span className="line-clamp-1">
                    {nextStopData.walkingInstruction}
                  </span>
                </motion.div>
              )}
          </motion.div>
        )}
      </AnimatePresence>
      </div>
    </div>
  );
}

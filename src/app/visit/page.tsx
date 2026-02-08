"use client";

/**
 * =============================================================================
 * AUDIO-FIRST TOUR SCREEN
 * =============================================================================
 *
 * Designed for phone-in-pocket use. When you pull the phone out:
 *   1. Giant guide avatar — tells you state at a glance
 *   2. One word: "Speaking" or "Paused"
 *   3. One action: Pause / Resume / Next Stop
 *
 * Text is secondary. Audio is primary. No clutter.
 */

import React, { Suspense, useEffect, useState, useCallback, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  ChevronRight,
  ChevronLeft,
  Pause,
  Play,
  Volume2,
  Loader2,
  AlertCircle,
  X,
  HelpCircle,
  Check,
} from "lucide-react";
import { useTour } from "@/hooks/use-tour";
import { useSession } from "@/hooks/use-session";
import { useVisitorMemory } from "@/hooks/use-visitor-memory";
import { useHeartbeat } from "@/hooks/use-heartbeat";
import { QAButton } from "@/components/qa-button";
import { useI18n } from "@/lib/i18n/context";
import type { VisitPlan } from "@/types/tour";
import { useKeyboardNavigation } from "@/hooks/use-keyboard-navigation";
import { LiveCaptions } from "@/components/live-captions";
import { useAccessibility } from "@/lib/accessibility/context";
import { SpeakingAvatar } from "@/components/speaking-avatar";
import { TourPreview } from "@/components/tour-preview";

// ── Error state ──────────────────────────────────────────────────────────────

function ErrorState({
  message,
  onRetry,
  onBack,
}: {
  message: string;
  onRetry: () => void;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const stepMatch = message.match(/^Step (\d) failed — ([^:]+): (.+)$/);
  const failedStepLabel = stepMatch ? stepMatch[2] : null;
  const failedReason = stepMatch ? stepMatch[3] : message;

  return (
    <div className="min-h-dvh bg-background flex flex-col items-center justify-center p-8">
      <AlertCircle className="w-12 h-12 text-destructive mb-4" />
      {failedStepLabel && (
        <p className="text-sm font-medium text-destructive mb-2 px-3 py-1 bg-destructive/10 rounded-full">
          Failed at: {failedStepLabel}
        </p>
      )}
      <h2 className="font-serif text-2xl text-foreground mb-2 text-center">
        Tour could not be created
      </h2>
      <p className="text-muted-foreground text-center mb-6 max-w-xs leading-relaxed">
        {failedReason}
      </p>
      <div className="flex gap-3">
        <Button onClick={onBack} variant="outline" className="h-12 px-6 text-base">
          {t.common.back}
        </Button>
        <Button onClick={onRetry} className="h-12 px-6 text-base">
          {t.errors.tryAgain}
        </Button>
      </div>
    </div>
  );
}

// ── Help overlay ─────────────────────────────────────────────────────────────

function HelpOverlay({
  sectionHint,
  walkingInstruction,
  onClose,
  onSpeak,
}: {
  sectionHint?: string;
  walkingInstruction?: string;
  onClose: () => void;
  onSpeak: (text: string) => void;
}) {
  const helpText =
    walkingInstruction || `Head toward ${sectionHint || "the next gallery"}`;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        className="bg-background rounded-2xl p-6 w-full max-w-sm shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-serif text-xl text-foreground mb-4">
          Finding your way?
        </h3>
        <div className="space-y-4">
          <div className="bg-muted/50 rounded-xl p-4">
            <p className="text-base text-muted-foreground mb-1">Head toward:</p>
            <p className="text-xl font-medium text-foreground">
              {sectionHint || "The next gallery"}
            </p>
          </div>
          {walkingInstruction && (
            <p className="text-base text-muted-foreground leading-relaxed">
              {walkingInstruction}
            </p>
          )}
          <Button
            onClick={() => {
              onSpeak(helpText);
              onClose();
            }}
            className="w-full h-14 text-base rounded-xl"
          >
            <Volume2 className="w-5 h-5 mr-2" />
            Read directions aloud
          </Button>
          <p className="text-sm text-center text-muted-foreground">
            Tip: Look for gallery numbers on the walls
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// VISIT CONTENT
// ═══════════════════════════════════════════════════════════════════════════════

function VisitContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t, language } = useI18n();
  const museumId = searchParams.get("museum") || "";
  const autoplay = searchParams.get("autoplay") === "true";

  // ── Session + plan loading ────────────────────────────────────────────────
  const { session, loading: sessionLoading, updateStopIndex } = useSession();

  const [initialPlan, setInitialPlan] = useState<VisitPlan | null>(null);
  const [initialStopIndex, setInitialStopIndex] = useState(0);
  const [initialSessionId, setInitialSessionId] = useState<string | null>(null);
  const [planLoaded, setPlanLoaded] = useState(false);

  const handleStopIndexChange = useCallback(
    (index: number) => updateStopIndex(index),
    [updateStopIndex],
  );

  const { trackBehavior } = useVisitorMemory();

  useEffect(() => {
    if (sessionLoading) return;
    if (session && session.visitPlan.museumId === museumId) {
      setInitialPlan(session.visitPlan);
      setInitialStopIndex(session.currentStopIndex);
      setInitialSessionId(session.id);
      setPlanLoaded(true);
      return;
    }
    if (typeof window !== "undefined") {
      const storedPlan = sessionStorage.getItem("visitPlan");
      const storedSessionId = sessionStorage.getItem("sessionId");
      if (storedPlan) {
        try {
          const plan = JSON.parse(storedPlan) as VisitPlan;
          if (plan.museumId === museumId) {
            setInitialPlan(plan);
            setInitialSessionId(storedSessionId);
            sessionStorage.removeItem("visitPlan");
            sessionStorage.removeItem("sessionId");
          }
        } catch {
          /* invalid JSON */
        }
      }
      setPlanLoaded(true);
    }
  }, [museumId, session, sessionLoading]);

  // ── Tour hook ─────────────────────────────────────────────────────────────
  const {
    visitPlan,
    currentStop,
    currentStopIndex,
    state,
    error,
    nextStop,
    previousStop,
    speakCurrentStop,
    speakText,
    togglePlayPause,
    generateTour,
    interruptForQuestion,
    resumeAfterQuestion,
    isInterrupted,
    currentChunkIndex,
    totalChunks,
  } = useTour({
    initialPlan,
    initialStopIndex,
    sessionId: initialSessionId,
    onStopIndexChange: handleStopIndexChange,
  } as Parameters<typeof useTour>[0]);

  // ── Computed values (derived from tour state) ─────────────────────────────
  const isPlaying = state === "speaking";
  const isLoading = state === "generating" || (state === "idle" && !planLoaded);
  const hasNextStop = visitPlan
    ? currentStopIndex < visitPlan.stops.length - 1
    : false;
  const hasPreviousStop = currentStopIndex > 0;

  // ── UI state ──────────────────────────────────────────────────────────────
  const [hasUserStarted, setHasUserStarted] = useState(autoplay);
  const [showHelp, setShowHelp] = useState(false);
  const hasAutoStarted = useRef(false);

  // Tour heartbeat
  const heartbeat = useHeartbeat({
    totalStops: visitPlan?.stops.length ?? 0,
    expectedStopDurationMin: 5,
    onHeartbeat: (phrase) => setTimeout(() => speakText(phrase), 500),
    enabled: hasUserStarted && !!visitPlan,
  });

  // Accessibility
  const { settings: a11ySettings } = useAccessibility();

  // Keyboard nav
  useKeyboardNavigation({
    onNext: hasNextStop ? nextStop : undefined,
    onPrevious: hasPreviousStop ? previousStop : undefined,
    onPlayPause: togglePlayPause,
    onEscape: () => router.push("/"),
    enabled: hasUserStarted && !showHelp,
  });

  // Auto-start when autoplay=true (ref prevents re-firing)
  useEffect(() => {
    if (
      autoplay &&
      !hasAutoStarted.current &&
      visitPlan &&
      state === "ready" &&
      !isLoading
    ) {
      hasAutoStarted.current = true;
      setHasUserStarted(true);
      setTimeout(() => speakCurrentStop(), 100);
    }
  }, [autoplay, visitPlan, state, isLoading, speakCurrentStop]);

  // Track stop views
  useEffect(() => {
    if (currentStop && hasUserStarted) {
      trackBehavior({
        type: "stop_view",
        stopId: currentStop.id,
        timestamp: Date.now(),
      });
      heartbeat.onStopChange(currentStopIndex);
    }
  }, [currentStop?.id, currentStopIndex, hasUserStarted, trackBehavior, heartbeat]);

  const handleBack = () => router.push("/");

  // ── Primary action (context-sensitive) ────────────────────────────────────
  const primaryAction = (() => {
    if (isPlaying)
      return {
        label: "Pause",
        Icon: Pause,
        action: togglePlayPause,
        color: "bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white",
      };
    if (state === "paused")
      return {
        label: "Resume",
        Icon: Play,
        action: togglePlayPause,
        color:
          "bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white",
      };
    if (hasNextStop)
      return {
        label: "Next Stop",
        Icon: ChevronRight,
        action: () => nextStop(),
        color:
          "bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white",
      };
    return {
      label: "Finish Tour",
      Icon: Check,
      action: handleBack,
      color: "bg-muted text-foreground hover:bg-muted/80",
    };
  })();

  // ── Guide state label ─────────────────────────────────────────────────────
  const guideStateLabel = isInterrupted
    ? "Listening"
    : isPlaying
      ? "Speaking"
      : state === "paused"
        ? "Paused"
        : hasNextStop
          ? "Ready"
          : "Complete";

  // ── Error state ───────────────────────────────────────────────────────────
  if (state === "error") {
    return (
      <ErrorState
        message={error || "Tour generation did not produce a valid result."}
        onRetry={() => generateTour(museumId)}
        onBack={handleBack}
      />
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <main className="min-h-dvh bg-background flex flex-col">
      {/* ── Overlays ── */}

      {/* Tour Preview (non-autoplay only) */}
      <AnimatePresence>
        {!isLoading && visitPlan && !hasUserStarted && state === "ready" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background z-50"
          >
            <TourPreview
              visitPlan={visitPlan}
              onStartTour={() => {
                setHasUserStarted(true);
                setTimeout(() => speakCurrentStop(), 300);
              }}
              onRegenerate={async () => {
                if (museumId) {
                  setHasUserStarted(false);
                  await generateTour(museumId, {
                    duration: visitPlan.estimatedDurationMin,
                    vibe: "highlights",
                    language: language as "en" | "es",
                  });
                }
              }}
              language={language as "en" | "es" | "he"}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading */}
      <AnimatePresence>
        {isLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background z-50 flex flex-col items-center justify-center p-8"
          >
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
              className="mb-6"
            >
              <Loader2 className="w-10 h-10 text-[var(--terracotta)]" />
            </motion.div>
            <p className="text-muted-foreground">
              {sessionLoading
                ? "Restoring your tour..."
                : "Preparing your tour..."}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Help */}
      <AnimatePresence>
        {showHelp && currentStop && (
          <HelpOverlay
            sectionHint={currentStop.sectionHint}
            walkingInstruction={currentStop.walkingInstruction}
            onClose={() => setShowHelp(false)}
            onSpeak={speakText}
          />
        )}
      </AnimatePresence>

      {/* ── Minimal header ── */}
      <header className="px-6 pt-10 safe-area-top flex items-center justify-between">
        <button
          onClick={handleBack}
          className="p-3 -ml-3 min-w-[44px] min-h-[44px] flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Exit tour"
        >
          <X className="w-6 h-6" />
        </button>
        {visitPlan && (
          <span className="text-base text-muted-foreground tabular-nums">
            {currentStop?.order ?? 1} of {visitPlan.stops.length}
          </span>
        )}
      </header>

      {/* ══════════════════════════════════════════════════════════════════════
           AUDIO-FIRST CENTER — the only thing that matters at a glance
         ══════════════════════════════════════════════════════════════════════ */}
      <div className="flex-1 flex flex-col items-center justify-center px-6 -mt-8">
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
            className="mt-6 text-sm font-medium uppercase tracking-widest text-muted-foreground"
          >
            {guideStateLabel}
          </motion.p>
        </AnimatePresence>

        {/* Stop title — secondary, calm */}
        <h1 className="mt-5 font-serif text-2xl text-foreground text-center leading-tight max-w-xs">
          {currentStop?.title ?? "Loading…"}
        </h1>
        {currentStop?.sectionHint && (
          <p className="mt-1 text-sm text-muted-foreground text-center">
            {currentStop.sectionHint}
          </p>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
           BOTTOM CONTROLS — one primary action, two secondary
         ══════════════════════════════════════════════════════════════════════ */}
      <div className="px-6 pb-8 safe-area-bottom space-y-3">
        {/* Action row */}
        <div className="flex items-center gap-3">
          {/* Previous (small) */}
          <button
            onClick={previousStop}
            disabled={!hasPreviousStop}
            className="min-w-[52px] min-h-[52px] rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors disabled:opacity-30 disabled:pointer-events-none"
            aria-label="Previous stop"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          {/* PRIMARY ACTION — the one thing on screen */}
          <Button
            onClick={primaryAction.action}
            disabled={!currentStop}
            className={`flex-1 h-16 text-lg font-bold rounded-2xl shadow-lg transition-all ${primaryAction.color}`}
          >
            <primaryAction.Icon className="w-6 h-6 mr-2" />
            {primaryAction.label}
          </Button>

          {/* Ask question (small) */}
          <QAButton
            onQuestion={async (question) => {
              heartbeat.onQuestion();
              await interruptForQuestion(question);
            }}
            isActive={isInterrupted}
            isSpeaking={isPlaying}
            variant="minimal"
            className="min-w-[52px] min-h-[52px] rounded-xl"
          />
        </div>

        {/* Help — subtle, bottom-most */}
        <button
          onClick={() => setShowHelp(true)}
          className="w-full py-2 min-h-[44px] text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-2 rounded-xl"
        >
          <HelpCircle className="w-4 h-4" />
          I&apos;m lost
        </button>
      </div>

      {/* Live Captions — accessibility */}
      {a11ySettings.showCaptions && (
        <LiveCaptions
          currentText={undefined}
          isPlaying={isPlaying}
          defaultVisible={true}
          fontSize={a11ySettings.captionFontSize}
          highContrast={a11ySettings.highContrast}
          position="bottom"
          compact={true}
        />
      )}
    </main>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════

export default function VisitPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-background flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-[var(--terracotta)] animate-spin" />
        </div>
      }
    >
      <VisitContent />
    </Suspense>
  );
}

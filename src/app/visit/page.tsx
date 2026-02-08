"use client";

/**
 * =============================================================================
 * CALM TOUR SCREEN - Walk, Look, Listen
 * =============================================================================
 * 
 * This screen is designed to feel calm, not app-like.
 * Every element must help the user: walk, look, or listen.
 * 
 * REMOVED (not essential):
 * - Language selector (set before tour)
 * - Accessibility settings panel (set before tour)
 * - Tour duration display
 * - Provenance badge (data quality indicators)
 * - Museum name (redundant)
 * - Pacing mode indicator badges
 * - Favorite button
 * - Chunk progress indicator
 * - Scan button (camera scanning)
 * - Pacing selector
 * - QR Scan button (merged into "I'm lost")
 * - Explore/Recommendations button
 * - Pocket Mode button (tap screen instead)
 * - Recommendation hints
 * - Share card during tour
 * - Visit summary during tour
 * - Choice moments
 * - TTS dev banner
 * - High contrast toggle
 * - Connectivity indicator
 * 
 * KEPT (essential for walk/look/listen):
 * - Exit button (escape hatch)
 * - Stop counter (minimal: "3 of 8")
 * - Stop title (what to look at)
 * - Section hint (where to walk)
 * - Walking instruction (how to get there)
 * - Speaking avatar (listening indicator)
 * - Preview text (what you're hearing)
 * - Play/Pause (listen control)
 * - Replay (re-listen)
 * - Ask button (understand more)
 * - Previous/Next (navigation)
 * - "I'm lost" contextual help
 * - Live captions (accessibility)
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
  RotateCcw,
  HelpCircle,
  MessageCircle,
} from "lucide-react";
import { useTour } from "@/hooks/use-tour";
import { useSession } from "@/hooks/use-session";
import { useVisitorMemory } from "@/hooks/use-visitor-memory";
import { useHeartbeat } from "@/hooks/use-heartbeat";
import { QAButton } from "@/components/qa-button";
import { useI18n } from "@/lib/i18n/context";
import type { VisitPlan } from "@/types/tour";
import { useKeyboardNavigation } from "@/hooks/use-keyboard-navigation";
import { cn } from "@/lib/utils";
import { LiveCaptions } from "@/components/live-captions";
import { useAccessibility } from "@/lib/accessibility/context";
import { SpeakingAvatar } from "@/components/speaking-avatar";
import { TourPreview } from "@/components/tour-preview";

function ErrorState({ message, onRetry, onBack }: { message: string; onRetry: () => void; onBack: () => void }) {
  const { t } = useI18n();

  // Try to extract "Step N failed — Label:" prefix from the message to split
  // into a badge + body.  Format: "Step N failed — Label: reason"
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

/**
 * Pocket Mode - dims the screen while audio continues
 * Triggered by tapping the dim area, not a button
 */
function PocketMode({ onExit }: { onExit: () => void }) {
  return (
    <div
      className="min-h-dvh bg-black flex flex-col items-center justify-center p-8 cursor-pointer"
      onClick={onExit}
    >
      <motion.div
        animate={{ scale: [1, 1.02, 1] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        className="text-center"
      >
        <motion.div
          animate={{ opacity: [0.2, 0.5, 0.2] }}
          transition={{ duration: 3, repeat: Infinity }}
        >
          <Volume2 className="w-16 h-16 text-white/40 mx-auto mb-6" />
        </motion.div>
        <p className="text-white/40 text-sm">Tap to return</p>
      </motion.div>
    </div>
  );
}

/**
 * Simple help overlay - contextual, not a menu
 */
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
  const helpText = walkingInstruction || `Head toward ${sectionHint || "the next gallery"}`;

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

function VisitContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t, language } = useI18n();
  const museumId = searchParams.get("museum") || "";
  const autoplay = searchParams.get("autoplay") === "true";
  
  // Session management
  const {
    session,
    loading: sessionLoading,
    updateStopIndex,
  } = useSession();
  
  // Load visit plan from session storage
  const [initialPlan, setInitialPlan] = useState<VisitPlan | null>(null);
  const [initialStopIndex, setInitialStopIndex] = useState(0);
  const [initialSessionId, setInitialSessionId] = useState<string | null>(null);
  const [planLoaded, setPlanLoaded] = useState(false);

  const handleStopIndexChange = useCallback((index: number) => {
    updateStopIndex(index);
  }, [updateStopIndex]);

  // Visitor memory for behavior tracking (minimal)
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
          // Invalid JSON
        }
      }
      setPlanLoaded(true);
    }
  }, [museumId, session, sessionLoading]);

  const {
    visitPlan,
    currentStop,
    currentStopIndex,
    state,
    error,
    isLoading,
    isPlaying,
    isReady,
    hasNextStop,
    hasPreviousStop,
    nextStop,
    previousStop,
    speakCurrentStop,
    speakText,
    togglePlayPause,
    generateTour,
    interruptForQuestion,
    resumeAfterQuestion,
    isInterrupted,
    currentSpokenText,
    currentChunkIndex,
    totalChunks,
  } = useTour({ 
    museumId,
    initialPlan, 
    initialStopIndex,
    initialSessionId,
    autoGenerate: !initialPlan && planLoaded,
    onStopChange: handleStopIndexChange,
    language: language as "en" | "es" | "he",
  });

  // Track if user has initiated the tour (pre-set if autoplay to avoid TourPreview flash)
  const [hasUserStarted, setHasUserStarted] = useState(autoplay);
  
  // Pocket mode and help overlay
  const [pocketMode, setPocketMode] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  
  // Tour heartbeat - periodic acknowledgments and adaptive adjustments
  const heartbeat = useHeartbeat({
    totalStops: visitPlan?.stops.length ?? 0,
    expectedStopDurationMin: 5,
    onHeartbeat: (phrase) => {
      // Speak the heartbeat phrase naturally, with a brief pause
      setTimeout(() => {
        speakText(phrase);
      }, 500);
    },
    enabled: hasUserStarted && !!visitPlan,
  });
  
  // Accessibility settings
  const { settings: a11ySettings } = useAccessibility();
  
  // Keyboard navigation
  useKeyboardNavigation({
    onNext: hasNextStop ? nextStop : undefined,
    onPrevious: hasPreviousStop ? previousStop : undefined,
    onPlayPause: togglePlayPause,
    onEscape: () => router.push("/"),
    enabled: hasUserStarted && !showHelp && !pocketMode,
  });

  // Auto-start tour when autoplay=true
  useEffect(() => {
    if (autoplay && !hasUserStarted && visitPlan && state === "ready" && !isLoading) {
      console.log("[Visit] Autoplay mode - starting immediately");
      setHasUserStarted(true);
      setTimeout(() => speakCurrentStop(), 100);
    }
  }, [autoplay, hasUserStarted, visitPlan, state, isLoading, speakCurrentStop]);

  // Track stop views and notify heartbeat
  useEffect(() => {
    if (currentStop && hasUserStarted) {
      trackBehavior({
        type: "stop_view",
          stopId: currentStop.id,
        timestamp: Date.now(),
      });
      // Notify heartbeat of stop change
      heartbeat.onStopChange(currentStopIndex);
    }
  }, [currentStop?.id, currentStopIndex, hasUserStarted, trackBehavior, heartbeat]);

  const handleBack = () => {
    router.push("/");
  };

  const handleNextStop = () => {
    if (hasNextStop) {
      nextStop();
    }
  };

  // Handle error state
  if (state === "error") {
    return (
      <ErrorState
        message={error || "Tour generation did not produce a valid result."}
        onRetry={() => generateTour(museumId)}
        onBack={handleBack}
      />
    );
  }

  return (
    <main className="min-h-dvh bg-background flex flex-col">
      {/* Pocket mode overlay */}
      <AnimatePresence>
        {pocketMode && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100]"
          >
            <PocketMode onExit={() => setPocketMode(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tour Preview - shows before audio starts */}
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

      {/* Loading overlay */}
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
              {sessionLoading ? "Restoring your tour..." : "Preparing your tour..."}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Help overlay */}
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

      {/* ===== HEADER — read-only info, ok for top zone ===== */}
      <header className="px-6 pt-10 pb-4 safe-area-top">
        {/* Minimal top bar */}
        <div className="flex items-center justify-between mb-4">
            <button
              onClick={handleBack}
            className="p-3 -ml-3 min-w-[44px] min-h-[44px] flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Exit tour"
            >
            <X className="w-6 h-6" />
            </button>
          
            {visitPlan && (
            <span className="text-base text-muted-foreground">
              {currentStop?.order ?? 1} of {visitPlan.stops.length}
            </span>
          )}
        </div>

        {/* Stop title — large, readable */}
        <h1 className="font-serif text-3xl text-foreground tracking-tight leading-tight">
          {currentStop?.title ?? "Loading..."}
        </h1>
        
        {/* Section hint */}
        {currentStop?.sectionHint && (
          <p className="text-base text-muted-foreground mt-2">
            {currentStop.sectionHint}
          </p>
        )}
      </header>

      {/* ===== SCROLLABLE CONTENT (top 60%) ===== */}
      <div className="flex-1 px-6 overflow-y-auto">
        {/* Walking instruction */}
        {currentStop?.walkingInstruction && (
      <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-4 p-4 bg-muted/30 rounded-xl"
          >
            <p className="text-base text-muted-foreground leading-relaxed">
              {currentStop.walkingInstruction}
            </p>
          </motion.div>
        )}

        {/* Guide preview — compact, read-only */}
        <div className="flex items-start gap-4 mb-4">
          <SpeakingAvatar 
            isSpeaking={isPlaying}
            isListening={isInterrupted}
            size="md"
            progress={currentChunkIndex / Math.max(totalChunks, 1)}
            tourProgress={visitPlan ? currentStopIndex / visitPlan.stops.length : 0}
          />
          <div className="flex-1 min-w-0">
            <p className="text-base text-muted-foreground leading-relaxed line-clamp-4">
              {currentStop?.shortSpokenText ?? "Your guide is ready..."}
            </p>
          </div>
        </div>
      </div>

      {/* ===== BOTTOM CONTROLS — all actions in bottom 40% ===== */}
      <div className="px-6 pb-6 safe-area-bottom space-y-4">
        {/* Audio controls — primary action row */}
        <div className="flex items-center justify-center gap-4">
          {/* Replay */}
          <button
            onClick={() => {
              heartbeat.onReplay();
              speakCurrentStop();
            }}
            className="min-w-[48px] min-h-[48px] p-3 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors flex items-center justify-center"
            aria-label="Replay"
          >
            <RotateCcw className="w-6 h-6" />
          </button>

          {/* Play/Pause — largest target */}
          <Button
            variant="outline"
            size="icon"
            className="w-[72px] h-[72px] rounded-full border-2 border-[var(--terracotta)]/30 hover:bg-[var(--terracotta)]/10 transition-all"
            onClick={togglePlayPause}
            disabled={!currentStop}
            aria-label={isPlaying ? "Pause" : "Play"}
          >
            <AnimatePresence mode="wait">
              {isPlaying ? (
                <motion.div
                  key="pause"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                >
                  <Pause className="w-8 h-8 text-[var(--terracotta)]" />
                </motion.div>
              ) : (
                <motion.div
                  key="play"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                >
                  <Play className="w-8 h-8 text-[var(--terracotta)] ml-1" />
                </motion.div>
              )}
            </AnimatePresence>
          </Button>

          {/* Ask a question */}
          <QAButton
            onQuestion={async (question) => {
              heartbeat.onQuestion();
              await interruptForQuestion(question);
            }}
            isActive={isInterrupted}
            isSpeaking={isPlaying}
            variant="minimal"
            className="min-w-[48px] min-h-[48px] p-3 rounded-xl"
          />
        </div>

        {/* Navigation row */}
        <div className="flex gap-3">
          {/* Previous */}
          <Button
            variant="ghost"
            className="h-16 px-5 rounded-xl min-w-[56px]"
            onClick={previousStop}
            disabled={!hasPreviousStop}
            aria-label="Previous stop"
          >
            <ChevronLeft className="w-6 h-6" />
          </Button>

          {/* Next — primary */}
          <Button
            className="flex-1 h-16 text-lg font-bold rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
            onClick={handleNextStop}
            disabled={!visitPlan || !hasNextStop}
          >
            {hasNextStop ? (
              <>
                Next
                <ChevronRight className="w-6 h-6 ml-1" />
              </>
            ) : (
              "Tour Complete"
            )}
          </Button>
        </div>

        {/* Help + Pocket — secondary row */}
        <div className="flex gap-3">
          <button
            onClick={() => setShowHelp(true)}
            className="flex-1 min-h-[48px] py-3 text-base text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-2 rounded-xl hover:bg-muted/50"
          >
            <HelpCircle className="w-5 h-5" />
            I'm lost
          </button>
          <button
            onClick={() => setPocketMode(true)}
            className="flex-1 min-h-[48px] py-3 text-base text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-2 rounded-xl hover:bg-muted/50"
          >
            <Volume2 className="w-5 h-5" />
            Pocket mode
          </button>
        </div>
      </div>

      {/* Live Captions - accessibility */}
      {a11ySettings.showCaptions && (
        <LiveCaptions
          currentText={currentSpokenText}
          isPlaying={state === "speaking"}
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

export default function VisitPage() {
  return (
    <Suspense fallback={
        <div className="min-h-dvh bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[var(--terracotta)] animate-spin" />
        </div>
    }>
      <VisitContent />
    </Suspense>
  );
}

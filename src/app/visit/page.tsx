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
  X,
  HelpCircle,
  Check,
  Footprints,
  MapPin,
  Compass,
  BookOpen,
  ChevronDown as ChevronDownIcon,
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
import { generateAudioDescription, type DescriptionLevel } from "@/lib/accessibility/audio-descriptions";
import { toContentLanguage } from "@/lib/i18n/languages";
import { MidTourSettingsPanel } from "@/components/mid-tour-settings";
import { NavigationCard } from "@/components/navigation-card";
import {
  buildNavigationContext,
  generateFallbackGuidance,
  type NavigationContext as NavContextType,
} from "@/lib/navigation-engine";
import { MUSEUMS, findSectionForHighlight } from "@/lib/museum-data";
import { SpeakingAvatar } from "@/components/speaking-avatar";
import { TourPreview } from "@/components/tour-preview";
import { FriendlyError } from "@/components/friendly-error";
import { TourSuccessCelebration } from "@/components/tour-success-celebration";
import { recordTourSuccess } from "@/lib/first-tour-success";
import { useFeedback } from "@/hooks/use-feedback";
import { StopFeedback } from "@/components/stop-feedback";

// ── Error state (delegates to FriendlyError) ────────────────────────────────

function ErrorState({
  onRetry,
  onBack,
}: {
  message: string; // kept for API compat, but not displayed raw
  onRetry: () => void;
  onBack: () => void;
}) {
  return (
    <FriendlyError
      flavor="tour"
      onRetry={onRetry}
      onGoHome={onBack}
    />
  );
}

// Browser TTS is FORBIDDEN — all voice output uses the neural TTS pipeline
// (speakText from useTour → /api/voice/tts → ElevenLabs).
// The speakBrowserTTS stub has been removed; all call-sites now use speakText.

// ── Reorientation sheet ("I'm lost") ─────────────────────────────────────────

function ReorientationSheet({
  sectionHint,
  walkingInstruction,
  stopTitle,
  nextSectionHint,
  nextWalkingInstruction,
  language,
  onClose,
  onSpeak,
}: {
  sectionHint?: string;
  walkingInstruction?: string;
  stopTitle?: string;
  nextSectionHint?: string;
  nextWalkingInstruction?: string;
  language: string;
  onClose: () => void;
  onSpeak?: (text: string) => void;
}) {
  const currentDirection =
    walkingInstruction ||
    `Look for ${sectionHint || "the current gallery"}.`;

  const handleSpeak = () => {
    const text = language === "he"
      ? `אתה צריך להיות ליד ${sectionHint || "הגלריה הנוכחית"}. ${walkingInstruction || ""} קח את הזמן שלך — אני מחכה.`
      : language === "es"
      ? `Deberías estar cerca de ${sectionHint || "la galería actual"}. ${walkingInstruction || ""} Tómate tu tiempo — te espero.`
      : `You should be near ${sectionHint || "the current gallery"}. ${walkingInstruction || ""} Take your time — I'll wait.`;
    if (onSpeak) {
      onSpeak(text);
    }
  };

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
        className="bg-background rounded-t-2xl rounded-b-xl p-6 w-full max-w-sm shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-[var(--terracotta)]" />
            <h3 className="font-serif text-xl text-foreground">
              Let&apos;s get you back on track
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-muted"
            aria-label="Close"
          >
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Where you should be */}
          <div className="bg-[var(--terracotta)]/5 border border-[var(--terracotta)]/15 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[var(--terracotta)] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">
                  You should be near
                </p>
                <p className="text-lg font-medium text-foreground leading-tight">
                  {sectionHint || "The current gallery"}
                </p>
                {stopTitle && (
                  <p className="text-sm text-muted-foreground mt-1">
                    Looking for: {stopTitle}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Walking direction */}
          {walkingInstruction && (
            <div className="flex items-start gap-3 p-4 bg-muted/40 rounded-xl">
              <Footprints className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
              <p className="text-base text-foreground leading-relaxed">
                {walkingInstruction}
              </p>
            </div>
          )}

          {/* Speak directions */}
          <Button
            onClick={handleSpeak}
            className="w-full h-14 text-base rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
          >
            <Volume2 className="w-5 h-5 mr-2" />
            Speak directions aloud
          </Button>

          {/* Fallback advice */}
          <div className="flex items-start gap-3 pt-2">
            <HelpCircle className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
            <p className="text-sm text-muted-foreground leading-relaxed">
              Can&apos;t find it? Ask any museum staff member — they can point you
              the right way. Look for gallery numbers above doorways.
            </p>
          </div>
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

  // ── Depth hint ref: bridges heartbeat → tour hook for adaptive narration ──
  // A traditional audio guide plays the same track for everyone.
  // This ref lets the tour hook read the heartbeat's current depth signal
  // so it can append deeper layers for curious visitors or keep it light
  // for those who are rushing.
  const depthHintRef = useRef<"surface" | "normal" | "deep">("normal");
  const getDepthHint = useCallback(() => depthHintRef.current, []);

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
    ttsProviderInfo,
    conversationHistory,
    jumpToStop,
  } = useTour({
    initialPlan,
    initialStopIndex,
    sessionId: initialSessionId,
    onStopIndexChange: handleStopIndexChange,
    getDepthHint,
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
  const [walkingTransition, setWalkingTransition] = useState<string | null>(null);
  const [navContext, setNavContext] = useState<NavContextType | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [isFirstEverTour, setIsFirstEverTour] = useState(false);
  const hasAutoStarted = useRef(false);
  const walkingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [walkingProgress, setWalkingProgress] = useState(0);
  const walkingProgressRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const tourStartedAtRef = useRef<number>(Date.now());

  // ── Text-only mode detection ─────────────────────────────────────────────
  // When no premium TTS is available, narration text becomes the primary
  // content — not an optional accessibility feature.
  const isTextOnlyMode = ttsProviderInfo?.provider === "browser" || 
    (ttsProviderInfo !== null && !ttsProviderInfo.isPremium);

  // ── Last QA answer (for text-only display) ──────────────────────────────
  const lastQAAnswer = conversationHistory
    ?.filter(m => m.role === "assistant")
    .at(-1)?.content;
  // Transcript is always visible — the guide speaks AND shows the text.
  // Visitors benefit from reading along, and it's essential for
  // noisy museum environments and accessibility.
  const [showNarrationText, setShowNarrationText] = useState(true);

  // Tour heartbeat
  const heartbeat = useHeartbeat({
    totalStops: visitPlan?.stops.length ?? 0,
    expectedStopDurationMin: 5,
    onHeartbeat: (phrase) => setTimeout(() => speakText(phrase), 500),
    enabled: hasUserStarted && !!visitPlan,
  });

  // Post-stop feedback ("Loved it / Meh / Skip")
  const feedback = useFeedback({
    totalStops: visitPlan?.stops.length ?? 0,
    enabled: hasUserStarted && !!visitPlan,
    onGuidePhrase: (phrase) => setTimeout(() => speakText(phrase), 600),
    onAdjustmentsChange: (adj) => {
      // Forward feedback-derived pacing and depth to the heartbeat
      heartbeat.applyExternalAdjustments({
        paceMultiplier: adj.paceMultiplier,
        depthLevel: adj.depthLevel,
      });
      // Update depth hint for adaptive narration (competitive advantage
      // over fixed audio guides)
      if (adj.depthLevel) {
        depthHintRef.current = adj.depthLevel;
      }
    },
  });

  // Accessibility
  const { settings: a11ySettings, announce } = useAccessibility();

  // ── Track current spoken text for captions + transcript ─────────────
  // Derives the current spoken text from the stop's content segments.
  // Updates whenever the current stop or playing state changes.
  const [currentSpokenText, setCurrentSpokenText] = useState<string>("");
  const [transcriptEntries, setTranscriptEntries] = useState<
    { id: string; text: string; timestamp: number; isCurrent: boolean; type: "narration" | "description" | "qa" | "system" }[]
  >([]);

  // When current stop changes, build the text that would be spoken.
  // Mirrors the priority logic in speakCurrentStop (use-tour.ts):
  //   1. Full composed narration from scriptwriter (narrative.spokenNarration / shortSpokenText)
  //   2. Individual fields (arrival + lookAt + context) when richer
  //   3. Fallback
  useEffect(() => {
    if (!currentStop) return;

    const fullNarration = (currentStop as any).narrative?.spokenNarration
      || currentStop.shortSpokenText
      || "";
    const individualFields = [
      currentStop.arrivalSpoken,
      currentStop.lookAtSpoken,
      currentStop.contextSpoken,
    ].filter(Boolean);
    const individualText = individualFields.join(" ");

    const fullWords = fullNarration.split(/\s+/).length;
    const individualWords = individualText.split(/\s+/).length;

    let fullText: string;
    if (fullNarration.trim() && fullWords > individualWords * 1.5) {
      fullText = fullNarration;
    } else if (individualFields.length > 0) {
      fullText = individualText;
    } else if (fullNarration.trim()) {
      fullText = fullNarration;
    } else {
      fullText = "";
    }
    setCurrentSpokenText(fullText);

    // Add to transcript
    if (fullText.trim()) {
      setTranscriptEntries(prev => {
        const updated = prev.map(e => ({ ...e, isCurrent: false }));
        return [...updated, {
          id: `stop-${currentStop.id}-${Date.now()}`,
          text: fullText,
          timestamp: Date.now(),
          isCurrent: true,
          type: "narration" as const,
        }].slice(-100); // Keep last 100 entries
      });
    }

    // Audio description for visually impaired users
    if (a11ySettings.audioDescriptions) {
      const audioDesc = generateAudioDescription(
        currentStop,
        "standard" as DescriptionLevel,
        toContentLanguage(language),
      );
      if (audioDesc) {
        // Add audio description to transcript
        setTranscriptEntries(prev => [...prev, {
          id: `desc-${currentStop.id}-${Date.now()}`,
          text: audioDesc,
          timestamp: Date.now(),
          isCurrent: false,
          type: "description" as const,
        }]);
        // Speak the audio description after a brief delay via neural TTS
        setTimeout(() => {
          speakText(audioDesc);
        }, 500);
      }
    }

    // Announce stop change to screen readers
    announce(`${t.visit.stop} ${currentStop.order}: ${currentStop.title}`, "assertive");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStop?.id, a11ySettings.audioDescriptions]);

  // ── Text-only reading progress ──────────────────────────────────────────
  // In text-only mode, track how long the narration text has been visible
  // so we can show a subtle reading progress and not immediately push
  // the visitor to the next stop.
  const [textReadProgress, setTextReadProgress] = useState(0);
  const textReadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  
  useEffect(() => {
    if (textReadTimerRef.current) {
      clearInterval(textReadTimerRef.current);
      textReadTimerRef.current = null;
    }
    
    if (isTextOnlyMode && currentSpokenText && !isPlaying) {
      setTextReadProgress(0);
      const wordCount = currentSpokenText.split(/\s+/).length;
      const readTimeMs = Math.max(5000, wordCount * 200); // ~200ms per word, min 5s
      const intervalMs = 100;
      const steps = readTimeMs / intervalMs;
      let step = 0;
      
      textReadTimerRef.current = setInterval(() => {
        step++;
        setTextReadProgress(Math.min(1, step / steps));
        if (step >= steps) {
          if (textReadTimerRef.current) clearInterval(textReadTimerRef.current);
        }
      }, intervalMs);
    }
    
    return () => {
      if (textReadTimerRef.current) clearInterval(textReadTimerRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStop?.id, isTextOnlyMode]);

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
      tourStartedAtRef.current = Date.now();
      // Brief settling pause — let the visitor orient to the screen
      // before the guide begins. Mirrors a real guide making eye contact.
      setTimeout(() => speakCurrentStop(), 1200);
    }
  }, [autoplay, visitPlan, state, isLoading, speakCurrentStop]);

  // Track stop views + dismiss feedback on stop change
  useEffect(() => {
    if (currentStop && hasUserStarted) {
      trackBehavior({
        type: "stop_view",
        stopId: currentStop.id,
        timestamp: Date.now(),
      });
      heartbeat.onStopChange(currentStopIndex);
      feedback.onStopChanged(currentStopIndex);
    }
  }, [currentStop?.id, currentStopIndex, hasUserStarted, trackBehavior, heartbeat, feedback]);

  // Detect when guide finishes speaking a stop → show feedback prompt
  const prevStateRef = useRef(state);
  useEffect(() => {
    const wasSpeaking = prevStateRef.current === "speaking";
    prevStateRef.current = state;

    if (wasSpeaking && state === "ready" && currentStop && hasUserStarted) {
      // In text-only mode, give the reader time to actually read before
      // asking for feedback. Estimate ~200ms per word, minimum 8 seconds.
      const delayMs = isTextOnlyMode
        ? Math.max(8000, (currentSpokenText?.split(/\s+/).length ?? 40) * 200)
        : 800;
      const timer = setTimeout(() => {
        feedback.onStopFinished(
          currentStopIndex,
          currentStop.id,
          currentStop.title,
          // Pass content tags for preference tracking
          [
            currentStop.sectionHint,
            // Add any other tag-like fields from the stop
          ].filter((t): t is string => !!t),
        );
      }, delayMs);
      return () => clearTimeout(timer);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, currentStop?.id, currentStopIndex, hasUserStarted]);

  const handleBack = () => router.push("/");

  // ── Finish tour — speak conclusion + record success + show celebration ──
  const handleFinishTour = useCallback(async () => {
    if (!visitPlan) {
      handleBack();
      return;
    }

    // Speak the reflective conclusion before showing the celebration.
    // This is the emotional arc wrap-up that gives meaning to the tour.
    const conclusionText = visitPlan.reflectiveConclusionText;
    const afterText = visitPlan.afterYouLeaveText;
    const signatureText = visitPlan.guideSignatureText;

    if (conclusionText) {
      // Build the closing sequence — like a human guide's farewell.
      // Audio guides end with "please return the device." We end with
      // a personal closing + an invitation for final questions.
      const closingSegments = [conclusionText];
      if (afterText) closingSegments.push(afterText);
      // Final Q&A invitation — human guides always offer this
      const finalQA: Record<string, string> = {
        en: "Before I let you go — any last questions about what we saw today?",
        es: "Antes de despedirme — ¿alguna última pregunta sobre lo que vimos hoy?",
        he: "לפני שנפרד — יש שאלות אחרונות על מה שראינו היום?",
      };
      closingSegments.push(finalQA[language as string] || finalQA.en);
      if (signatureText) closingSegments.push(signatureText);
      
      // Update narration text for text-only mode
      setCurrentSpokenText(closingSegments.join(" "));
      
      // Speak the conclusion
      await speakText(closingSegments.join("... "));
      
      // Brief pause before celebration
      await new Promise(resolve => setTimeout(resolve, 1500));
    }

    const durationMin = Math.round((Date.now() - tourStartedAtRef.current) / 60_000);
    const wasFirst = recordTourSuccess({
      museumId: visitPlan.museumId,
      museumName: visitPlan.museumName,
      stopsVisited: currentStopIndex + 1,
      totalStops: visitPlan.stops.length,
      durationMin: durationMin || visitPlan.estimatedDurationMin,
      completedAt: new Date().toISOString(),
    });

    setIsFirstEverTour(wasFirst);
    setShowCelebration(true);
  }, [visitPlan, currentStopIndex, handleBack, speakText]);

  // ── Next stop data (for walking directions) ─────────────────────────────
  const nextStopData = visitPlan?.stops[currentStopIndex + 1] ?? null;

  // ── handleNextStop — build navigation context, speak directions, advance ──
  const handleNextStop = useCallback(() => {
    if (!hasNextStop || !nextStopData || !currentStop) return;

    // Detect if this is a skip (user advancing before narration finished)
    if (isPlaying || (isTextOnlyMode && textReadProgress < 0.8)) {
      heartbeat.onSkip();
    }

    // Get the raw walking direction
    const direction = nextStopData.walkingInstruction;

    // Resolve museum data for floor plan
    const museum = museumId ? MUSEUMS[museumId] || null : null;

    // Find section IDs for current + next stops
    const fromSectionId = museum
      ? findSectionForHighlight(museumId, currentStop.title)?.id
      : undefined;
    const toSectionId = museum
      ? findSectionForHighlight(museumId, nextStopData.title)?.id
      : undefined;

    // Collect all section IDs on the tour path for mini-map highlighting
    const tourSectionIds = (visitPlan?.stops || [])
      .map(s => museum ? findSectionForHighlight(museumId, s.title)?.id : undefined)
      .filter((id): id is string => !!id);

    // Build the spoken direction (use existing data or generate fallback)
    const spokenDirection = direction
      || generateFallbackGuidance(
           currentStop.title,
           nextStopData.title,
           nextStopData.sectionHint,
           toContentLanguage(language),
         );

    // Build full navigation context (step-by-step + floor plan)
    const nav = buildNavigationContext({
      museum,
      fromTitle: currentStop.title,
      fromSection: currentStop.sectionHint,
      fromSectionId,
      toTitle: nextStopData.title,
      toSection: nextStopData.sectionHint,
      toSectionId,
      walkingDirection: spokenDirection,
      passBy: nextStopData.transitionSpoken
        ? undefined // pass-by already baked into transitionSpoken
        : undefined,
      tourSectionIds,
      language: toContentLanguage(language),
    });

    // Set navigation state
    setNavContext(nav);
    setWalkingTransition(spokenDirection);

    // Speak: navigation → transition tease → walking commentary.
    // Human guides fill walks with anticipation ("You're going to love
    // what's next"). Audio guides: silence. We do both.
    const transitionTease = currentStop.transitionSpoken || "";
    const walkingCommentary = (nextStopData as any)?.walkingCommentaryPlainText
      || (nextStopData as any)?.narrative?.walkingCommentaryPlainText
      || "";
    const walkParts = [
      nav.sequence.spokenSummary,
      transitionTease,
      walkingCommentary,
    ].filter(Boolean);
    speakText(walkParts.join("  ...  "));

    // Clear any previous timer
    if (walkingTimerRef.current) clearTimeout(walkingTimerRef.current);
    if (walkingProgressRef.current) clearInterval(walkingProgressRef.current);

    // Haptic feedback on transition start (subtle pulse)
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(80);
    }

    // Auto-advance after walking time (minimum 5s, use estimated time + buffer).
    // Use jumpToStop instead of nextStop to avoid re-speaking the transition —
    // walking directions have already been spoken above.
    const nextIdx = currentStopIndex + 1;
    const autoAdvanceMs = Math.max(5000, nav.sequence.totalSeconds * 1000 + 2000);

    // Walking progress indicator (updates every 200ms for smooth animation)
    setWalkingProgress(0);
    const progressStep = 200 / autoAdvanceMs;
    walkingProgressRef.current = setInterval(() => {
      setWalkingProgress((prev) => Math.min(1, prev + progressStep));
    }, 200);

    walkingTimerRef.current = setTimeout(() => {
      if (walkingProgressRef.current) clearInterval(walkingProgressRef.current);
      setWalkingProgress(0);
      setWalkingTransition(null);
      setNavContext(null);
      // Haptic feedback on arrival
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate([50, 100, 50]);
      }
      jumpToStop(nextIdx);
    }, autoAdvanceMs);
  }, [hasNextStop, nextStopData, currentStop, museumId, visitPlan, language, jumpToStop, currentStopIndex, speakText, isPlaying, isTextOnlyMode, textReadProgress, heartbeat]);

  // Allow user to skip walking transition early ("I'm there")
  const skipWalkingTransition = useCallback(() => {
    if (walkingTimerRef.current) clearTimeout(walkingTimerRef.current);
    if (walkingProgressRef.current) clearInterval(walkingProgressRef.current);
    setWalkingProgress(0);
    setWalkingTransition(null);
    setNavContext(null);
    // Haptic tap to confirm "arrived"
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(50);
    }
    // Jump directly — walking directions were already spoken
    jumpToStop(currentStopIndex + 1);
  }, [jumpToStop, currentStopIndex]);

  // Keyboard nav (must be after handleNextStop is defined)
  useKeyboardNavigation({
    onNext: hasNextStop ? handleNextStop : undefined,
    onPrevious: hasPreviousStop ? previousStop : undefined,
    onPlayPause: togglePlayPause,
    onEscape: () => router.push("/"),
    enabled: hasUserStarted && !showHelp,
  });

  // ── Primary action (context-sensitive) ────────────────────────────────────
  const primaryAction = (() => {
    // Still loading — show a disabled "loading" state
    if (isLoading || !visitPlan)
      return {
        label: "Loading…",
        Icon: Loader2,
        action: () => {},
        color: "bg-muted text-muted-foreground cursor-wait",
      };
    // Walking transition in progress — user can skip
    if (walkingTransition)
      return {
        label: "I\u2019m there",
        Icon: Check,
        action: skipWalkingTransition,
        color: "bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white",
      };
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
    if (hasNextStop) {
      // In text-only mode, show reading progress before "Next Stop"
      if (isTextOnlyMode && textReadProgress < 1) {
        return {
          label: "Reading\u2026",
          Icon: BookOpen,
          action: handleNextStop, // still allows skipping
          color: "bg-muted text-muted-foreground hover:bg-[var(--sage)] hover:text-white",
        };
      }
      return {
        label: "Next Stop",
        Icon: ChevronRight,
        action: handleNextStop,
        color:
          "bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white",
      };
    }
    return {
      label: "Finish Tour",
      Icon: Check,
      action: handleFinishTour,
      color: "bg-muted text-foreground hover:bg-muted/80",
    };
  })();

  // ── Guide state label ─────────────────────────────────────────────────────
  const guideStateLabel = isLoading
    ? "Loading"
    : walkingTransition
      ? "Walking"
      : isInterrupted
        ? "Listening"
        : isPlaying && !isTextOnlyMode
          ? "Speaking"
          : state === "paused"
            ? "Paused"
            : !visitPlan
              ? "Loading"
              : isTextOnlyMode && currentSpokenText
                ? "Read"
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
                tourStartedAtRef.current = Date.now();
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

      {/* Tour Success Celebration */}
      <AnimatePresence>
        {showCelebration && visitPlan && (
          <TourSuccessCelebration
            isFirstEver={isFirstEverTour}
            museumName={visitPlan.museumName}
            stopsVisited={currentStopIndex + 1}
            totalStops={visitPlan.stops.length}
            durationMin={
              Math.round((Date.now() - tourStartedAtRef.current) / 60_000) ||
              visitPlan.estimatedDurationMin
            }
            language={language as "en" | "es" | "he"}
            onDone={handleBack}
            onNewTour={() => router.push("/")}
            speakText={(text) => speakText(text)}
          />
        )}
      </AnimatePresence>

      {/* Reorientation ("I'm lost") */}
      <AnimatePresence>
        {showHelp && currentStop && (
          <ReorientationSheet
            sectionHint={currentStop.sectionHint}
            walkingInstruction={currentStop.walkingInstruction}
            stopTitle={currentStop.title}
            nextSectionHint={nextStopData?.sectionHint}
            nextWalkingInstruction={nextStopData?.walkingInstruction}
            language={language}
            onClose={() => setShowHelp(false)}
            onSpeak={(text) => speakText(text)}
          />
        )}
      </AnimatePresence>

      {/* ── Text-only mode banner ── */}
      {isTextOnlyMode && hasUserStarted && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200/50 dark:border-amber-800/30"
        >
          <p className="text-xs text-amber-700 dark:text-amber-400 text-center">
            Text-only mode — narration text shown below each stop
          </p>
        </motion.div>
      )}

      {/* ── Minimal header with accessibility controls ── */}
      <header className="px-6 pt-10 safe-area-top flex items-center justify-between">
        <button
          onClick={handleBack}
          className="p-3 -ml-3 min-w-[44px] min-h-[44px] flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
          aria-label={t.visit.exit}
        >
          <X className="w-6 h-6" />
        </button>
        <div className="flex items-center gap-2">
          {visitPlan && (
            <span className="text-base text-muted-foreground tabular-nums">
              {currentStop?.order ?? 1} {t.visit.of} {visitPlan.stops.length}
            </span>
          )}
          {/* Mid-tour settings (language + accessibility) */}
          <MidTourSettingsPanel
            onLanguageChange={(newLang) => {
              announce(
                t.accessibility.languageChanged.replace("{language}", newLang),
                "assertive",
              );
            }}
          />
        </div>
      </header>

      {/* ══════════════════════════════════════════════════════════════════════
           AUDIO-FIRST CENTER — the only thing that matters at a glance
         ══════════════════════════════════════════════════════════════════════ */}
      <div className={`flex-1 flex flex-col items-center px-6 overflow-y-auto ${
        isTextOnlyMode ? "justify-start pt-6" : "justify-center -mt-8"
      }`}>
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

          {/* Screen reader tour progress announcement */}
          <span className="sr-only" aria-live="polite" aria-atomic="true">
            {currentStop ? `Stop ${currentStopIndex + 1} of ${visitPlan?.stops.length ?? 0}: ${currentStop.title}` : ""}
          </span>
        </AnimatePresence>

        {/* ── Walking direction card (shown between stops) ── */}
        <AnimatePresence mode="wait">
          {walkingTransition && navContext ? (
            <NavigationCard
              key="walking-nav"
              nav={navContext}
              passBy={nextStopData?.transitionSpoken ? undefined : undefined}
              onArrive={skipWalkingTransition}
              isSpeaking={isPlaying}
              compact={false}
              walkingProgress={walkingProgress}
              className="mt-5"
            />
          ) : walkingTransition ? (
            /* Fallback: simple text card when navContext isn't built */
            <motion.div
              key="walking-simple"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="mt-5 w-full max-w-xs"
            >
              <div className="bg-[var(--sage)]/10 border border-[var(--sage)]/20 rounded-2xl p-5">
                <div className="flex items-start gap-3">
                  <Footprints className="w-6 h-6 text-[var(--sage)] shrink-0 mt-0.5" />
                  <p className="text-base text-foreground leading-relaxed">
                    {walkingTransition}
                  </p>
                </div>
                {/* Walking progress bar */}
                <div className="mt-3 h-1 rounded-full bg-[var(--sage)]/10 overflow-hidden">
                  <div
                    className="h-full bg-[var(--sage)]/60 rounded-full transition-all duration-200"
                    style={{ width: `${walkingProgress * 100}%` }}
                  />
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="current"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="mt-5 text-center"
            >
              {/* Stop counter — subtle progress hint */}
              {visitPlan && (
                <p className="text-[11px] uppercase tracking-widest text-muted-foreground/60 mb-2">
                  {currentStopIndex + 1} / {visitPlan.stops.length}
                </p>
              )}

              {/* Stop title — secondary, calm */}
              <h1 className="font-serif text-2xl text-foreground leading-tight max-w-xs">
                {currentStop?.title ?? "Loading\u2026"}
              </h1>
              {currentStop?.sectionHint && (
                <p className="mt-1 text-sm text-muted-foreground">
                  {currentStop.sectionHint}
                </p>
              )}

              {/* ── Narration text panel ─────────────────────────── */}
              {/* Always visible in text-only mode, toggleable otherwise */}
              {currentSpokenText && (showNarrationText || isTextOnlyMode) && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-4 w-full max-w-sm mx-auto text-left"
                >
                  {isTextOnlyMode && (
                    <div className="flex items-center gap-1.5 mb-2 justify-center">
                      <BookOpen className="w-3.5 h-3.5 text-[var(--terracotta)]" />
                      <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                        Guide narration
                      </span>
                    </div>
                  )}
                  <div className={`bg-muted/30 rounded-xl p-4 overflow-y-auto scroll-smooth ${
                    isTextOnlyMode ? "max-h-[55vh]" : "max-h-[35vh]"
                  }`}>
                    <p className={`leading-relaxed ${
                      isTextOnlyMode 
                        ? "text-[15px] text-foreground leading-7" 
                        : "text-sm text-muted-foreground"
                    }`}>
                      {currentSpokenText}
                    </p>
                  </div>
                  {!isTextOnlyMode && (
                    <button
                      onClick={() => setShowNarrationText(false)}
                      className="mt-1 text-xs text-muted-foreground hover:text-foreground transition-colors mx-auto block"
                    >
                      Hide transcript
                    </button>
                  )}
                </motion.div>
              )}

              {/* Toggle to show transcript (when hidden and audio is playing) */}
              {currentSpokenText && !showNarrationText && !isTextOnlyMode && isPlaying && (
                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 1 }}
                  onClick={() => setShowNarrationText(true)}
                  className="mt-3 text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 mx-auto"
                >
                  <BookOpen className="w-3 h-3" />
                  Show transcript
                </motion.button>
              )}

              {/* Subtle next-direction hint when guide is ready */}
              {guideStateLabel === "Ready" &&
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

      {/* ══════════════════════════════════════════════════════════════════════
           BOTTOM CONTROLS — one primary action, two secondary
         ══════════════════════════════════════════════════════════════════════ */}
      <div className="px-6 pb-8 safe-area-bottom space-y-3">
        {/* Post-stop feedback strip (appears when guide finishes a stop) */}
        <StopFeedback
          visible={
            !!feedback.pendingFeedback &&
            !isPlaying &&
            !walkingTransition &&
            !isInterrupted
          }
          onRate={(rating) => feedback.submitRating(rating)}
          onDismiss={() => feedback.dismiss()}
        />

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
            aria-label={primaryAction.label}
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
            lastAnswer={isTextOnlyMode ? lastQAAnswer : undefined}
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

        {/* Data freshness timestamp — subtle, informational */}
        {visitPlan?.dataFreshness?.label && (
          <p className="text-[10px] text-muted-foreground/50 text-center leading-tight mt-1">
            {visitPlan.dataFreshness.label}
          </p>
        )}
      </div>

      {/* Live Captions — show if explicitly enabled in a11y settings.
          In text-only mode, the narration panel already displays the text,
          so captions only add value for transcript history. */}
      {(a11ySettings.showCaptions) && (
        <LiveCaptions
          currentText={currentSpokenText}
          isPlaying={isPlaying || (isTextOnlyMode && !!currentSpokenText)}
          history={transcriptEntries}
          defaultVisible={true}
          showTranscriptToggle={a11ySettings.showTranscript || isTextOnlyMode}
          fontSize={isTextOnlyMode ? "large" : a11ySettings.captionFontSize}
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

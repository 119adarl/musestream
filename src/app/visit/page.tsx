"use client";

/**
 * =============================================================================
 * GUIDED TOUR SCREEN — Orchestrator
 * =============================================================================
 *
 * This page composes extracted hooks and components.
 * All domain logic lives in custom hooks; UI sections are separate components.
 *
 * Hooks:   use-tour, use-tour-audio, use-tour-navigation, use-couple-mode,
 *          use-scan-mode, use-pacing, use-pocket-mode, use-session, etc.
 * Modals:  ScanSheet, SerendipitySheet, TourMapSheet loaded via React.lazy()
 */

import React, { Suspense, lazy, useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  ChevronRight, Pause, Play, Loader2, X, Check, BookOpen,
  Headphones, Volume1,
} from "lucide-react";
import { useTour } from "@/hooks/use-tour";
import { useSession } from "@/hooks/use-session";
import { useVisitorMemory } from "@/hooks/use-visitor-memory";
import { usePacing } from "@/hooks/use-pacing";
import { useTourAudio } from "@/hooks/use-tour-audio";
import { useTourNavigation } from "@/hooks/use-tour-navigation";
import { useCoupleMode } from "@/hooks/use-couple-mode";
import { useScanMode } from "@/hooks/use-scan-mode";
import {
  generateUnifiedClosing,
  buildClosingContextFromPlan,
  type ClosingPersonalization,
} from "@/lib/tour-closing-dispatcher";
import { usePocketMode, firePocketHaptic, type PocketGestureCallbacks } from "@/hooks/use-pocket-mode";
import { useTourSharing } from "@/hooks/use-tour-sharing";
import { useI18n } from "@/lib/i18n/context";
import type { VisitPlan } from "@/types/tour";
import { useGalleryStatus } from "@/hooks/use-gallery-status";
import { useKeyboardNavigation } from "@/hooks/use-keyboard-navigation";
import { useAccessibility } from "@/lib/accessibility/context";
import {
  executeFocusDirective,
  fireHaptic,
  createAnnouncement,
  deduplicateQueue,
  type QueuedAnnouncement,
} from "@/lib/accessibility/eyes-free-engine";
import { useOfflineTour } from "@/hooks/use-offline-tour";
import { useRecommendations } from "@/hooks/use-recommendations";
import { recordTourSuccess } from "@/lib/first-tour-success";
import { generateVisitSummary, saveVisitToHistory, type VisitSummaryData } from "@/lib/visit-summary";
import { determineMuseumPersonality, extractMemorableFacts, generateShareText as generateShareTextFromSummary, type VisitSummary } from "@/lib/museum-personality";
import { isFirstTimeVisitor, buildContextualTips, selectContextualTip, type ContextualTip } from "@/lib/first-timer-experience";
import { MUSEUMS } from "@/lib/museum-data";
import { getClosingTimeInfo, createExpressModeSession, type ClosingTimeInfo, type ExpressModeSession } from "@/lib/express-mode-engine";
import { getContentStrategy, BASIC_MODE_DISCLAIMERS, type ExpandedLanguage } from "@/lib/multilingual-engine";
import { createAfterDarkSession, getSocialPulse, recordReaction, submitAttendeeQuote, joinEvent, type AfterDarkSession } from "@/lib/after-dark-engine";
import type { Language } from "@/lib/i18n/languages";
import { VL } from "@/components/visit/visit-labels";
import {
  PocketModeOverlay, ExpressModeManager, AudioController, StopNavigator,
  SilenceMomentOverlay, useQAPanel, FamilyKidsControls, FieldTripControls,
  CoupleControls, PostTourSummaryOverlay, ReorientationSheet, PostTourFeedback,
  AutoplayRecoveryCTA,
  TextOnlyStatusBanner,
  ScanHistoryStrip, getScanHistory,
  type ScanHistoryItem,
  type PrimaryAction,
  type TextOnlyReason,
} from "@/components/visit";
import { recordAutoplayBlocked, recordAutoplayRecovered } from "@/lib/analytics/autoplay-recovery";
import { FriendlyError } from "@/components/friendly-error";
import { TourPreview } from "@/components/tour-preview";
import { TourSuccessCelebration } from "@/components/tour-success-celebration";
import { FirstTimerWelcome } from "@/components/first-timer-welcome";
import { OfflineBanner } from "@/components/offline-banner";
import { RateLimitBanner, type RateLimitContext } from "@/components/rate-limit-banner";
import { LiveCaptions } from "@/components/live-captions";
import { BasicModeBanner } from "@/components/multilingual-picker";
import { AfterDarkBanner, AtmosphereIndicator, SocialPulsePanel, ThemedTourOverlay } from "@/components/after-dark-ui";
import { MidTourSettingsPanel } from "@/components/mid-tour-settings";
import { OurEveningCard } from "@/components/couple-experience";
import { buildOurEveningSouvenir } from "@/lib/couple-experience";
import { PostTourRecommendations } from "@/components/post-tour-recommendations";

// ── React.lazy for heavy modals most users never open ────────────────────
const ScanSheet = lazy(() => import("@/components/scan-sheet").then(m => ({ default: m.ScanSheet })));
const SerendipitySheet = lazy(() => import("@/components/serendipity-sheet").then(m => ({ default: m.SerendipitySheet })));
const TourMapSheet = lazy(() => import("@/components/tour-map-sheet").then(m => ({ default: m.TourMapSheet })));

/** Tiny haptic helper */
function haptic(pattern: number | number[] = 30) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
}

// ═══════════════════════════════════════════════════════════════════════════════
// VISIT CONTENT — slim orchestrator
// ═══════════════════════════════════════════════════════════════════════════════

function VisitContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t, language } = useI18n();
  const vl = VL[language] ?? VL.en;
  const museumId = searchParams.get("museum") || "";
  const autoplay = searchParams.get("autoplay") === "true";

  // ── Social mode detection ──────────────────────────────────────────────
  const [socialMode, setSocialMode] = useState("solo");
  useEffect(() => {
    const stored = typeof window !== "undefined" ? sessionStorage.getItem("socialMode") : null;
    if (stored) setSocialMode(stored);
  }, []);
  const isCoupleMode = socialMode === "date";
  const isKidsMode = socialMode === "kids";
  const isScholarlyMode = socialMode === "scholarly";
  const isFieldTripMode = socialMode === "field_trip";
  const isCreatorMode = socialMode === "creator";
  const isSoloMode = !isCoupleMode && !isKidsMode && socialMode !== "friends" && !isScholarlyMode && !isFieldTripMode;

  // ── Field trip + kids state (minimal, kept here) ───────────────────────
  const [fieldTripSessionId, setFieldTripSessionId] = useState<string | null>(null);
  const [fieldTripPaused, setFieldTripPaused] = useState(false);
  const [fieldTripAnnouncement, setFieldTripAnnouncement] = useState<string | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<any>(null);
  useEffect(() => {
    if (!isFieldTripMode) return;
    const s = typeof window !== "undefined" ? sessionStorage.getItem("fieldTripSessionId") : null;
    if (s) setFieldTripSessionId(s);
  }, [isFieldTripMode]);

  const [kidsAgeRange, setKidsAgeRange] = useState("7-10");
  useEffect(() => {
    if (!isKidsMode) return;
    try {
      const stored = typeof window !== "undefined" ? sessionStorage.getItem("familyOptions") : null;
      if (stored) { const o = JSON.parse(stored); if (o.ageRange) setKidsAgeRange(o.ageRange); }
    } catch { /* ignore */ }
  }, [isKidsMode]);

  const [showTellMeMore, setShowTellMeMore] = useState(false);
  const [kidQuestion, setKidQuestion] = useState<string | null>(null);
  const [showBreakMenu, setShowBreakMenu] = useState(false);
  const [parentLockActive, setParentLockActive] = useState(false);
  const parentLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showSecondaryControls, setShowSecondaryControls] = useState(!isSoloMode);
  const [audioMode, setAudioMode] = useState<"headphones" | "speaker">("headphones");
  const [showSpeakerWarning, setShowSpeakerWarning] = useState(false);

  // ── Tour sharing ───────────────────────────────────────────────────────
  const { copyJoinUrl, justCopied: joinLinkCopied } = useTourSharing();

  // ── Session + plan loading ─────────────────────────────────────────────
  const { session, loading: sessionLoading, updateStopIndex } = useSession();
  const [initialPlan, setInitialPlan] = useState<VisitPlan | null>(null);
  const [initialStopIndex, setInitialStopIndex] = useState(0);
  const [initialSessionId, setInitialSessionId] = useState<string | null>(null);
  const [planLoaded, setPlanLoaded] = useState(false);
  const handleStopIndexChange = useCallback((i: number) => updateStopIndex(i), [updateStopIndex]);
  const { trackBehavior } = useVisitorMemory();

  // ── Scan history ──────────────────────────────────────────────────────
  const [scanHistory, setScanHistory] = useState<ScanHistoryItem[]>([]);
  useEffect(() => { setScanHistory(getScanHistory()); }, []);
  const refreshScanHistory = useCallback(() => { setScanHistory(getScanHistory()); }, []);

  const depthHintRef = useRef<"surface" | "normal" | "deep">("normal");
  const getDepthHint = useCallback(() => depthHintRef.current, []);

  useEffect(() => {
    if (sessionLoading) return;
    if (session && session.visitPlan.museumId === museumId) {
      setInitialPlan(session.visitPlan); setInitialStopIndex(session.currentStopIndex);
      setInitialSessionId(session.id); setPlanLoaded(true); return;
    }
    if (typeof window !== "undefined") {
      const storedPlan = sessionStorage.getItem("visitPlan");
      const storedSessionId = sessionStorage.getItem("sessionId");
      if (storedPlan) {
        try {
          const plan = JSON.parse(storedPlan) as VisitPlan;
          if (plan.museumId === museumId) {
            setInitialPlan(plan); setInitialSessionId(storedSessionId);
            sessionStorage.removeItem("visitPlan"); sessionStorage.removeItem("sessionId");
          }
        } catch { /* ignore */ }
      }
      setPlanLoaded(true);
    }
  }, [museumId, session, sessionLoading]);

  // ── Core tour hook ─────────────────────────────────────────────────────
  const {
    visitPlan, currentStop, currentStopIndex, state, error,
    nextStop, previousStop, speakCurrentStop, speakText, togglePlayPause,
    generateTour, interruptForQuestion, resumeAfterQuestion, isInterrupted,
    currentChunkIndex, totalChunks, ttsProviderInfo, conversationHistory,
    jumpToStop, stopSpeaking, rateLimitInfo, setPacing: setTourPacing,
    textOnlyReason, textOnlyDetail,
    autoplayBlocked, retryAutoplay,
  } = useTour({ initialPlan, initialStopIndex, sessionId: initialSessionId, onStopIndexChange: handleStopIndexChange, getDepthHint } as Parameters<typeof useTour>[0]);

  // ── Derived state ──────────────────────────────────────────────────────
  const isPlaying = state === "speaking";
  const isLoading = state === "generating" || (state === "idle" && !planLoaded);
  const hasNextStop = visitPlan ? currentStopIndex < visitPlan.stops.length - 1 : false;
  const hasPreviousStop = currentStopIndex > 0;

  // ── Accessibility ──────────────────────────────────────────────────────
  const { settings: a11ySettings, announce } = useAccessibility();
  const isEyesFreeMode = a11ySettings.screenReaderOptimized;
  const [audioDescEnabled, setAudioDescEnabled] = useState(a11ySettings.audioDescriptions);
  const [eyesFreeAnnouncementQueue, setEyesFreeAnnouncementQueue] = useState<QueuedAnnouncement[]>([]);
  const queueAnnouncement = useCallback((msg: string, priority: "polite" | "assertive", cat: QueuedAnnouncement["category"]) => {
    const ann = createAnnouncement(msg, priority, cat);
    setEyesFreeAnnouncementQueue(prev => deduplicateQueue([...prev, ann]));
    announce(msg, priority);
  }, [announce]);

  // ── Text-only / reading guide mode ─────────────────────────────────────
  const isTextOnlyMode = a11ySettings.readingGuide || ttsProviderInfo?.provider === "browser" || (ttsProviderInfo !== null && !ttsProviderInfo.isPremium);

  // Derive effective text-only reason for the status banner.
  // Priority: user_choice > autoplay_block > rate_limit > hook reason.
  const effectiveTextOnlyReason: TextOnlyReason | null = (() => {
    if (!isTextOnlyMode) return null;
    if (a11ySettings.readingGuide) return "user_choice";
    if (autoplayBlocked) return "autoplay_block";
    if (rateLimitInfo.isRateLimited && (rateLimitInfo.context === "tts" || rateLimitInfo.context === "tts-budget")) {
      return rateLimitInfo.context === "tts-budget" ? "budget_cap" : "rate_limit";
    }
    if (textOnlyReason) return textOnlyReason;
    if (ttsProviderInfo?.provider === "browser" || (ttsProviderInfo && !ttsProviderInfo.isPremium)) return "no_api_key";
    return null;
  })();

  // ── Tour audio hook ────────────────────────────────────────────────────
  const audio = useTourAudio({
    currentStop, currentStopIndex, isPlaying, isTextOnlyMode, state, language,
    audioDescEnabled, a11yAudioDescriptions: a11ySettings.audioDescriptions,
    speakText, announce, t,
  });

  // ── Pacing engine ──────────────────────────────────────────────────────
  const [hasUserStarted, setHasUserStarted] = useState(autoplay);
  const tourStartedAtRef = useRef(Date.now());
  const pacing = usePacing({
    totalStops: visitPlan?.stops.length ?? 0, expectedStopDurationMin: 5, language,
    onGuidePhrase: (phrase) => setTimeout(() => speakText(phrase), 500),
    onProfileChange: (p) => console.log("[Pacing] Profile →", p),
    enabled: hasUserStarted && !!visitPlan,
  });
  useEffect(() => { depthHintRef.current = pacing.depthLevel; }, [pacing.depthLevel]);
  useEffect(() => {
    const ep = pacing.pacingState.voicePacing;
    if (ep) setTourPacing(ep);
  }, [pacing.pacingState.voicePacing, setTourPacing]);

  // ── Q&A panel ──────────────────────────────────────────────────────────
  const lastQAAnswer = conversationHistory?.filter(m => m.role === "assistant").at(-1)?.content;
  const qa = useQAPanel({
    onPacingQuestion: pacing.onQuestion, interruptForQuestion,
    trackRecommendationQuestion: () => {}, isTextOnlyMode, lastQAAnswer,
  });

  // ── Tour navigation hook ───────────────────────────────────────────────
  const navigation = useTourNavigation({
    visitPlan, currentStop, currentStopIndex, isPlaying, isTextOnlyMode,
    textReadProgress: audio.textReadProgress, hasNextStop, museumId, language,
    speakText, jumpToStop, queueAnnouncement, onSkip: pacing.onSkip,
  });

  // ── Couple mode hook ───────────────────────────────────────────────────
  const couple = useCoupleMode({
    isCoupleMode, currentStop, currentStopIndex, visitPlan, state, isPlaying, language,
  });

  // ── Scan mode hook ─────────────────────────────────────────────────────
  const scan = useScanMode({ isPlaying, stopSpeaking, speakText, visitPlan });

  // ── Offline tour ───────────────────────────────────────────────────────
  const {
    isOffline: isDeviceOffline, offlineBannerMode, cacheCurrentTour,
    queueQuestion: queueOfflineQ, pendingQuestionCount,
  } = useOfflineTour({ tourId: visitPlan?.id, livePlan: visitPlan, currentStopIndex, language });
  useEffect(() => { if (visitPlan && !isDeviceOffline) cacheCurrentTour(visitPlan); }, [visitPlan?.id]);
  const [offlineQueuedMsg, setOfflineQueuedMsg] = useState<string | null>(null);
  const offlineAwareQuestion = useCallback(async (question: string) => {
    if (isDeviceOffline) {
      const msg = await queueOfflineQ(currentStop?.id ?? "", currentStop?.title ?? "", question);
      setOfflineQueuedMsg(msg); setTimeout(() => setOfflineQueuedMsg(null), 5000); return;
    }
    return qa.handleQuestion(question);
  }, [isDeviceOffline, currentStop?.id, currentStop?.title, queueOfflineQ, qa.handleQuestion]);

  // ── Recommendations ────────────────────────────────────────────────────
  const { recommendations, miniTour: recommendedMiniTour, profile: interestProfile, topInterests: recTopInterests, trackStopView: recTrackStopView, generatePersonalMiniTour } = useRecommendations(visitPlan, currentStopIndex, language as Language);

  // ── Gallery status + reroute ───────────────────────────────────────────
  const { hasReroute, reroutePlan: galleryReroutePlan, applyReroute: applyGalleryReroute, dismissReroute: dismissGalleryReroute, voiceNotification: rerouteVoiceNotification } = useGalleryStatus(visitPlan, currentStopIndex, language as Language);
  const [rerouteApplied, setRerouteApplied] = useState(false);
  const handleAcceptReroute = useCallback(() => {
    const up = applyGalleryReroute();
    if (up && rerouteVoiceNotification) { speakText(rerouteVoiceNotification); setRerouteApplied(true); setTimeout(() => setRerouteApplied(false), 5000); }
  }, [applyGalleryReroute, rerouteVoiceNotification, speakText]);

  // ── UI state ───────────────────────────────────────────────────────────
  const [showHelp, setShowHelp] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);
  const [showPostTourSummary, setShowPostTourSummary] = useState(false);
  const [postTourSummary, setPostTourSummary] = useState<VisitSummaryData | null>(null);
  const [showShareCard, setShowShareCard] = useState(false);
  const [shareVisitSummary, setShareVisitSummary] = useState<VisitSummary | null>(null);
  const [isFirstEverTour, setIsFirstEverTour] = useState(false);

  // ── First-timer tips ───────────────────────────────────────────────────
  const [isFirstTimerMode, setIsFirstTimerMode] = useState(false);
  const [contextualTips] = useState<ContextualTip[]>(() => buildContextualTips(language));
  const [shownTipIds, setShownTipIds] = useState<Set<string>>(new Set());
  const [activeTip, setActiveTip] = useState<ContextualTip | null>(null);
  const [showFirstTimerWelcome, setShowFirstTimerWelcome] = useState(false);
  useEffect(() => { const f = isFirstTimeVisitor(); setIsFirstTimerMode(f); if (f) setShowFirstTimerWelcome(true); }, []);
  useEffect(() => {
    if (!isFirstTimerMode || !currentStop || !visitPlan) return;
    const tip = selectContextualTip(contextualTips, currentStop, currentStopIndex, visitPlan.stops.length, shownTipIds);
    if (tip) { const tm = setTimeout(() => setActiveTip(tip), 3000); return () => clearTimeout(tm); }
  }, [isFirstTimerMode, currentStop?.id, currentStopIndex]);
  const handleDismissTip = useCallback((id: string) => { setShownTipIds(p => new Set(p).add(id)); setActiveTip(null); }, []);

  const handleDismissTip = useCallback((tipId: string) => {
    setShownTipIds(prev => new Set(prev).add(tipId));
    setActiveTip(null);
  }, []);

  const hasAutoStarted = useRef(false);
  const walkingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [walkingProgress, setWalkingProgress] = useState(0);
  const walkingProgressRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const tourStartedAtRef = useRef<number>(Date.now());
  const [scanOpen, setScanOpen] = useState(false);

  // ── Autoplay recovery: forced reading mode after repeated failures ──────
  const [forcedReadingMode, setForcedReadingMode] = useState(false);
  const handleReadingModeFallback = useCallback(() => {
    setForcedReadingMode(true);
  }, []);

  // ── Reading Guide / text-only mode detection ────────────────────────────
  // Declared as let, assigned after a11ySettings is initialized below.
  let isTextOnlyMode = false;

  // Non-premium neural providers still produce audio, but at lower quality.
  // Show a subtle badge instead of hiding audio controls entirely.
  const isReducedQualityAudio =
    ttsProviderInfo !== null &&
    ttsProviderInfo.provider !== "none" &&
    ttsProviderInfo.isNeural &&
    !ttsProviderInfo.isPremium;

  // ── Last QA answer (for text-only display) ──────────────────────────────
  const lastQAAnswer = conversationHistory
    ?.filter(m => m.role === "assistant")
    .at(-1)?.content;

  // ── Unified pacing engine (ARCH-02: single source of truth) ──────────
  // Replaces the former useHeartbeat + useFeedback duo.
  // All engagement signals (heartbeat, feedback, pauses, skips, etc.)
  // flow through a single PacingAdaptationEngine.
  const pacing = usePacing({
    totalStops: visitPlan?.stops.length ?? 0,
    expectedStopDurationMin: 5,
    language: language as Language,
    onGuidePhrase: (phrase) => setTimeout(() => speakText(phrase), 500),
    onProfileChange: (profile) => {
      console.log("[Pacing] Profile changed to:", profile);
    },
    enabled: hasUserStarted && !!visitPlan,
  });

  // ── Q&A panel hook (composes pacing + interrupt callbacks) ─────────────
  const qa = useQAPanel({
    onPacingQuestion: pacing.onQuestion,
    interruptForQuestion,
    trackRecommendationQuestion: (question: string) => {
      if (currentStop) recTrackQuestion(currentStop);
    },
    isTextOnlyMode,
    lastQAAnswer,
  });

  // ── Offline-aware Q&A: queue questions when offline ───────────────────
  const [offlineQueuedMsg, setOfflineQueuedMsg] = useState<string | null>(null);
  const offlineAwareQuestion = useCallback(async (question: string) => {
    if (isDeviceOffline) {
      const stopId = currentStop?.id ?? "";
      const stopTitle = currentStop?.title ?? "";
      const msg = await queueOfflineQ(stopId, stopTitle, question);
      setOfflineQueuedMsg(msg);
      // Auto-clear after 5 seconds
      setTimeout(() => setOfflineQueuedMsg(null), 5000);
      return;
    }
    // Online: normal flow
    return qa.handleQuestion(question);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDeviceOffline, currentStop?.id, currentStop?.title, queueOfflineQ, qa.handleQuestion]);

  // ── Save this moment (couple + solo) ─────────────────────────────────────
  const saveMoment = useCallback((reaction?: SharedFavorite["reaction"]) => {
    if (!currentStop) return;
    const m = { stopId: currentStop.id, stopTitle: currentStop.title, savedAt: new Date() };
    setSavedMoments((prev) => {
      if (prev.some((p) => p.stopId === m.stopId)) return prev;
      return [...prev, m];
    });

    // In couple mode, also add to shared favorites wall
    if (isCoupleMode) {
      const myName = typeof window !== "undefined" ? sessionStorage.getItem("visitorName") || "You" : "You";
      const fav = createSharedFavorite("partner1", myName, currentStop, currentStopIndex, undefined, reaction);
      setSharedFavorites(prev => {
        if (prev.some(f => f.savedBy === "partner1" && f.stopIndex === currentStopIndex)) return prev;
        return [...prev, fav];
      });
    }

    setJustSaved(true);
    haptic([15, 50, 15]);
    setTimeout(() => setJustSaved(false), 1500);
  }, [currentStop, currentStopIndex, isCoupleMode]);

  // ── Couple: generate conversation starters between stops ────────────────
  useEffect(() => {
    if (!isCoupleMode || !visitPlan || !currentStop) return;
    // Only show when a stop has just finished playing (transition moment)
    if (state !== "ready" || isPlaying) return;
    // Don't re-show if already dismissed for this stop
    if (activeConvStarter?.afterStopIndex === currentStopIndex) return;

    const starters = generateConversationStarters(
      currentStop,
      currentStopIndex,
      visitPlan.stops.length,
      (language as "en" | "es" | "he") || "en",
    );
    if (starters.length > 0) {
      setActiveConvStarter(starters[0]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStopIndex, isCoupleMode, state]);

  // Transcript is always visible — the guide speaks AND shows the text.
  // Smart transcript visibility:
  //  - Auto-show in text-only mode (audio can't play).
  //  - Auto-show after audio failure (fallback).
  //  - Auto-hide during successful audio playback (less clutter).
  //  - Visitor can always toggle manually; manual choice is sticky.
  const [showNarrationText, setShowNarrationText] = useState(true);
  const userToggledTranscript = useRef(false);

  // Auto-hide narration panel once audio is playing successfully
  // (but respect the visitor's manual toggle).
  useEffect(() => {
    if (userToggledTranscript.current) return; // user chose — don't override
    if (isTextOnlyMode) {
      setShowNarrationText(true);
    } else if (isPlaying) {
      // Audio is working — collapse transcript to reduce noise
      setShowNarrationText(false);
    } else if (state === "ready" || state === "paused") {
      // Audio stopped — show text so visitor can read
      setShowNarrationText(true);
    }
  }, [isPlaying, isTextOnlyMode, state]);

  const toggleNarrationText = useCallback((show: boolean) => {
    userToggledTranscript.current = true;
    setShowNarrationText(show);
  }, []);

  // Pocket mode — keeps screen awake during audio + gesture navigation + haptics
  const [lastPocketGesture, setLastPocketGesture] = useState<string | null>(null);
  const [isListeningForQuestion, setIsListeningForQuestion] = useState(false);
  const lastPocketGestureTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Use refs so gesture callbacks always see latest values without
  // needing to be recreated (handleNextStop is defined further down).
  const pocketActionsRef = useRef({
    togglePlayPause,
    speakCurrentStop,
    interruptForQuestion,
    handleNextStop: (() => {}) as () => void,
    hasNextStop,
  });
  // Updated on every render to stay current:
  pocketActionsRef.current.togglePlayPause = togglePlayPause;
  pocketActionsRef.current.speakCurrentStop = speakCurrentStop;
  pocketActionsRef.current.interruptForQuestion = interruptForQuestion;
  pocketActionsRef.current.hasNextStop = hasNextStop;

  const pocketGestureCallbacks = useMemo<PocketGestureCallbacks>(() => ({
    onSingleTap: () => {
      setLastPocketGesture("single_tap");
      pocketActionsRef.current.togglePlayPause();
    },
    onDoubleTap: () => {
      setLastPocketGesture("double_tap");
      if (pocketActionsRef.current.hasNextStop) {
        pocketActionsRef.current.handleNextStop();
      }
    },
    onTripleTap: () => {
      setLastPocketGesture("triple_tap");
      pocketActionsRef.current.speakCurrentStop();
    },
    onLongPress: () => {
      setLastPocketGesture("long_press");
      setIsListeningForQuestion(true);
      pocketActionsRef.current.interruptForQuestion("");
    },
  }), []);

  const {
    isPocketMode,
    togglePocketMode,
    setPocketMode,
    gestureAreaRef: pocketGestureAreaRef,
  } = usePocketMode(isPlaying, pocketGestureCallbacks);

  // Clear gesture feedback badge after a delay
  useEffect(() => {
    if (!lastPocketGesture) return;
    lastPocketGestureTimer.current = setTimeout(() => {
      setLastPocketGesture(null);
    }, 1200);
    return () => {
      if (lastPocketGestureTimer.current) clearTimeout(lastPocketGestureTimer.current);
    };
  }, [lastPocketGesture]);

  // Clear listening state when question flow resumes
  useEffect(() => {
    if (!isInterrupted) {
      setIsListeningForQuestion(false);
    }
  }, [isInterrupted]);

  // ── Pocket mode haptic events ─────────────────────────────────────────
  // Short buzz when audio starts
  const prevIsPlayingRef = useRef(isPlaying);
  useEffect(() => {
    if (isPlaying && !prevIsPlayingRef.current && isPocketMode) {
      firePocketHaptic("audio_start");
    }
    prevIsPlayingRef.current = isPlaying;
  }, [isPlaying, isPocketMode]);

  // Double buzz on stop transition
  const prevStopIndexRef = useRef(currentStopIndex);
  useEffect(() => {
    if (currentStopIndex !== prevStopIndexRef.current && isPocketMode) {
      firePocketHaptic("stop_transition");
    }
    prevStopIndexRef.current = currentStopIndex;
  }, [currentStopIndex, isPocketMode]);

  // Long buzz on tour complete
  useEffect(() => {
    if (showCelebration && isPocketMode) {
      firePocketHaptic("tour_complete");
    }
  }, [showCelebration, isPocketMode]);

  // ── Silence moment detection (AGENTS.md rule #9) ──────────────────────
  // When the current stop has hasFullSilence and is playing, estimate when
  // the silence portion begins (based on total script duration minus silence
  // duration) and activate the overlay.
  useEffect(() => {
    if (!isPlaying || !currentStop) return;
    const stopData = currentStop as typeof currentStop & {
      hasFullSilence?: boolean;
      fullSilenceDurationSec?: number;
    };
    if (!stopData.hasFullSilence) return;

    // Estimate when the silence starts: total duration - silence duration
    const totalDurationSec = (currentStop as any).guideScriptDurationSec || 60;
    const silenceSec = stopData.fullSilenceDurationSec || 8;
    const delayMs = Math.max(0, (totalDurationSec - silenceSec - 2) * 1000);

    const timer = setTimeout(() => {
      setSilenceMomentActive(true);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [isPlaying, currentStop, currentStopIndex]);

  // Auto-dismiss silence when audio finishes or stop changes
  useEffect(() => {
    if (!isPlaying && silenceMomentActive) {
      // Give a small delay for the overlay to feel intentional
      const t = setTimeout(() => setSilenceMomentActive(false), 500);
      return () => clearTimeout(t);
    }
  }, [isPlaying, silenceMomentActive]);

  const handleSilenceComplete = useCallback(() => {
    setSilenceMomentActive(false);
  }, []);

  // Sync pacing depth into the depth hint ref used by useTour
  useEffect(() => {
    depthHintRef.current = pacing.depthLevel;
  }, [pacing.depthLevel]);

  // ── ARCH-02: Bridge voicePacing from pacing engine → TTS pipeline ──
  // The PacingAdaptationEngine outputs voicePacing ("calm" | "normal" | "fast")
  // based on the visitor's engagement profile. This effect syncs that output
  // into useTour's pacing state, which flows into the /api/voice/tts request.
  // Without this bridge, the engine adapts but TTS stays at the default rate.
  useEffect(() => {
    const enginePacing = pacing.pacingState.voicePacing;
    if (enginePacing) {
      setTourPacing(enginePacing);
    }
  }, [pacing.pacingState.voicePacing, setTourPacing]);

  // Accessibility
  const { settings: a11ySettings, announce } = useAccessibility();

  // ── Reading Guide / text-only mode detection (reassignment) ─────────────
  isTextOnlyMode = a11ySettings.readingGuide ||
    ttsProviderInfo?.provider === "none" ||
    forcedReadingMode;

  // ── Eyes-free mode state (VoiceOver/TalkBack) ──────────────────────────
  const isEyesFreeMode = a11ySettings.screenReaderOptimized;
  const [audioDescEnabled, setAudioDescEnabled] = useState(a11ySettings.audioDescriptions);
  const [currentAudioDesc, setCurrentAudioDesc] = useState<ArtworkAudioDescription | null>(null);
  const [eyesFreeAnnouncementQueue, setEyesFreeAnnouncementQueue] = useState<QueuedAnnouncement[]>([]);

  // Queue an announcement with deduplication
  const queueAnnouncement = useCallback((message: string, priority: "polite" | "assertive", category: QueuedAnnouncement["category"]) => {
    const ann = createAnnouncement(message, priority, category);
    setEyesFreeAnnouncementQueue(prev => deduplicateQueue([...prev, ann]));
    announce(message, priority);
  }, [announce]);

  // ── Express mode state (time-limited tours) ──────────────────────────────
  const [expressSession, setExpressSession] = useState<ExpressModeSession | null>(null);
  const [closingInfo, setClosingInfo] = useState<ClosingTimeInfo | null>(null);
  const [showExpressOffer, setShowExpressOffer] = useState(false);
  const [showExpressOverlay, setShowExpressOverlay] = useState(false);
  const [expressStopIndex, setExpressStopIndex] = useState(0);
  const [isExpressMode, setIsExpressMode] = useState(false);

  useEffect(() => {
    if (!museumId || !hasUserStarted) return;
    const check = () => { const info = getClosingTimeInfo(museumId); setClosingInfo(info); if (info.suggestExpressMode && !isExpressMode && !showExpressOffer && !expressSession) setShowExpressOffer(true); };
    check(); const iv = setInterval(check, 60_000); return () => clearInterval(iv);
  }, [museumId, hasUserStarted, isExpressMode]);

  const activateExpressMode = useCallback(() => {
    setShowExpressOffer(false);
    const staticMuseum = MUSEUMS[museumId]; if (!staticMuseum) return;
    const currentSectionId = currentStop?.sectionHint ? (staticMuseum.sections.find(s => s.name === currentStop.sectionHint || s.highlights.some(h => h.title === currentStop.title))?.id || staticMuseum.sections[0]?.id || "entrance") : (staticMuseum.sections[0]?.id || "entrance");
    const visitedIds = visitPlan?.stops.slice(0, currentStopIndex + 1).map(s => { const sec = staticMuseum.sections.find(sec => sec.name === s.sectionHint || sec.highlights.some(h => h.title === s.title)); return sec?.id; }).filter(Boolean) as string[] || [];
    const session = createExpressModeSession({ museum: staticMuseum, museumId, currentSectionId, visitedSectionIds: visitedIds, timeAvailableMin: closingInfo?.minutesUntilClose ?? 20, maxStops: 3, language: language });
    setExpressSession(session); setShowExpressOverlay(true);
  }, [museumId, currentStop, currentStopIndex, visitPlan, closingInfo, language]);

  // ── Multilingual ───────────────────────────────────────────────────────
  const [tourLanguage, setTourLanguage] = useState<ExpandedLanguage>(() => typeof window !== "undefined" ? (sessionStorage.getItem("tour_language") as ExpandedLanguage) || (language as ExpandedLanguage) || "en" : (language as ExpandedLanguage) || "en");
  const [showBasicBanner, setShowBasicBanner] = useState(true);
  const contentStrategy = useMemo(() => getContentStrategy(tourLanguage, museumId), [tourLanguage, museumId]);

  // ── After-dark ─────────────────────────────────────────────────────────
  const [afterDarkSession, setAfterDarkSession] = useState<AfterDarkSession | null>(null);
  const [showAfterDarkBanner, setShowAfterDarkBanner] = useState(true);
  const [showThemedOverlay, setShowThemedOverlay] = useState(false);
  const [themedStopIndex, setThemedStopIndex] = useState(0);
  useEffect(() => { if (!museumId) return; const s = createAfterDarkSession(museumId); setAfterDarkSession(s); if (s.socialPulseEventId) joinEvent(s.socialPulseEventId); }, [museumId]);

  // ── Pocket mode ────────────────────────────────────────────────────────
  const [lastPocketGesture, setLastPocketGesture] = useState<string | null>(null);
  const [isListeningForQuestion, setIsListeningForQuestion] = useState(false);
  const pocketActionsRef = useRef({ togglePlayPause, speakCurrentStop, interruptForQuestion, handleNextStop: (() => {}) as () => void, hasNextStop });
  pocketActionsRef.current = { togglePlayPause, speakCurrentStop, interruptForQuestion, handleNextStop: navigation.handleNextStop, hasNextStop };
  const pocketGestureCallbacks = useMemo<PocketGestureCallbacks>(() => ({
    onSingleTap: () => { setLastPocketGesture("single_tap"); pocketActionsRef.current.togglePlayPause(); },
    onDoubleTap: () => { setLastPocketGesture("double_tap"); if (pocketActionsRef.current.hasNextStop) pocketActionsRef.current.handleNextStop(); },
    onTripleTap: () => { setLastPocketGesture("triple_tap"); pocketActionsRef.current.speakCurrentStop(); },
    onLongPress: () => { setLastPocketGesture("long_press"); setIsListeningForQuestion(true); pocketActionsRef.current.interruptForQuestion(); },
  }), []);
  const { isPocketMode, togglePocketMode, setPocketMode, gestureAreaRef: pocketGestureAreaRef } = usePocketMode(isPlaying, pocketGestureCallbacks);
  useEffect(() => { if (!lastPocketGesture) return; const t = setTimeout(() => setLastPocketGesture(null), 1200); return () => clearTimeout(t); }, [lastPocketGesture]);
  useEffect(() => { if (!isInterrupted) setIsListeningForQuestion(false); }, [isInterrupted]);

  // ── Pocket mode haptics ────────────────────────────────────────────────
  const prevIsPlayingRef = useRef(isPlaying);
  useEffect(() => { if (isPlaying && !prevIsPlayingRef.current && isPocketMode) firePocketHaptic("audio_start"); prevIsPlayingRef.current = isPlaying; }, [isPlaying, isPocketMode]);
  const prevStopIndexRef = useRef(currentStopIndex);
  useEffect(() => { if (currentStopIndex !== prevStopIndexRef.current && isPocketMode) firePocketHaptic("stop_transition"); prevStopIndexRef.current = currentStopIndex; }, [currentStopIndex, isPocketMode]);
  useEffect(() => { if (showCelebration && isPocketMode) firePocketHaptic("tour_complete"); }, [showCelebration, isPocketMode]);

  // ── Eyes-free focus on stop change ─────────────────────────────────────
  useEffect(() => { if (!currentStop) return; executeFocusDirective("stop_changed"); fireHaptic("stop_arrived"); queueAnnouncement(`Stop ${currentStopIndex + 1}${visitPlan ? ` of ${visitPlan.stops.length}` : ""}: ${currentStop.title}`, "assertive", "stop"); }, [currentStop?.id]);

  // ── Autoplay recovery analytics ──────────────────────────────────────
  const autoplayBlockedAtRef = useRef<number | null>(null);
  useEffect(() => {
    if (autoplayBlocked && autoplayBlockedAtRef.current === null) {
      autoplayBlockedAtRef.current = Date.now();
      recordAutoplayBlocked(museumId, currentStopIndex);
    }
  }, [autoplayBlocked, museumId, currentStopIndex]);
  useEffect(() => {
    if (!autoplayBlocked && autoplayBlockedAtRef.current !== null) {
      recordAutoplayRecovered(museumId, currentStopIndex, "interaction_listener", autoplayBlockedAtRef.current);
      autoplayBlockedAtRef.current = null;
    }
  }, [autoplayBlocked, museumId, currentStopIndex]);

  const handleAutoplayRecoveryTap = useCallback(() => {
    if (autoplayBlockedAtRef.current !== null) {
      recordAutoplayRecovered(museumId, currentStopIndex, "cta_tap", autoplayBlockedAtRef.current);
      autoplayBlockedAtRef.current = null;
    }
    retryAutoplay();
  }, [retryAutoplay, museumId, currentStopIndex]);

  // ── Auto-start ─────────────────────────────────────────────────────────
  const hasAutoStarted = useRef(false);
  useEffect(() => {
    if (autoplay && !hasAutoStarted.current && visitPlan && state === "ready" && !isLoading && !showFirstTimerWelcome) {
      hasAutoStarted.current = true; setHasUserStarted(true); tourStartedAtRef.current = Date.now();
      setTimeout(() => speakCurrentStop(), 1200);
    }
  }, [autoplay, visitPlan, state, isLoading, speakCurrentStop, showFirstTimerWelcome]);

  // ── Track stop views + pacing signals ──────────────────────────────────
  const { onStopChange: pacingOnStopChange, onStopChanged: pacingOnStopChanged } = pacing;
  useEffect(() => {
    if (currentStop && hasUserStarted) {
      trackBehavior({
        type: "linger",
        stopId: currentStop.id,
        metadata: { trigger: "stop_view" },
      }, initialSessionId ?? visitPlan?.id ?? "");
      pacingOnStopChange(currentStopIndex);
      pacingOnStopChanged(currentStopIndex);
    }
  }, [currentStop?.id, currentStopIndex, hasUserStarted, trackBehavior, pacingOnStopChange, pacingOnStopChanged]);

  const prevStateRef = useRef(state);
  useEffect(() => {
    const wasSpeaking = prevStateRef.current === "speaking"; prevStateRef.current = state;
    if (wasSpeaking && state === "ready" && currentStop && hasUserStarted) {
      recTrackStopView(currentStop, 30);
      const delayMs = isTextOnlyMode ? Math.max(8000, (audio.currentSpokenText?.split(/\s+/).length ?? 40) * 200) : 800;
      const tm = setTimeout(() => pacing.onStopFinished(currentStopIndex, currentStop.id, currentStop.title, [currentStop.sectionHint].filter((t): t is string => !!t)), delayMs);
      return () => clearTimeout(tm);
    }
  }, [state, currentStop?.id, currentStopIndex, hasUserStarted]);

  // ── Keyboard navigation ────────────────────────────────────────────────
  useKeyboardNavigation({ onNext: hasNextStop ? navigation.handleNextStop : undefined, onPrevious: hasPreviousStop ? previousStop : undefined, onPlayPause: togglePlayPause, onEscape: () => router.push("/"), enabled: hasUserStarted && !showHelp });

  // ── Handlers ───────────────────────────────────────────────────────────
  const handleBack = () => router.push("/");

  const handleFinishTour = useCallback(async () => {
    if (!visitPlan) { handleBack(); return; }
    const personalization: ClosingPersonalization = { engagementProfile: pacing.profile, feedbackMomentum: pacing.pacingState.feedbackMomentum, questionsAsked: pacing.pacingState._debug.signalCount, lovedTags: pacing.pacingState.lovedTags, durationMinutes: Math.round((Date.now() - tourStartedAtRef.current) / 60_000) };
    const lovedStopTitles = pacing.feedbackHistory.filter(f => f.rating === "loved").map(f => visitPlan.stops[f.stopIndex]?.title).filter((t): t is string => !!t);
    if (lovedStopTitles.length > 0) personalization.lovedStops = lovedStopTitles;
    const closingCtx = buildClosingContextFromPlan(visitPlan as Parameters<typeof buildClosingContextFromPlan>[0], language as Language, personalization);
    const closing = generateUnifiedClosing(closingCtx);
    audio.setCurrentSpokenText(closing.plainText);
    await speakText(closing.fullClosingText);
    await new Promise(r => setTimeout(r, 1500));
    const dMin = Math.round((Date.now() - tourStartedAtRef.current) / 60_000);
    const wasFirst = recordTourSuccess({ museumId: visitPlan.museumId, museumName: visitPlan.museumName, stopsVisited: currentStopIndex + 1, totalStops: visitPlan.stops.length, durationMin: dMin || visitPlan.estimatedDurationMin, completedAt: new Date().toISOString(), language });
    setIsFirstEverTour(wasFirst); setShowCelebration(true);
    fireHaptic("tour_complete"); queueAnnouncement("Tour complete! Thank you for visiting with MuseStream.", "assertive", "stop"); executeFocusDirective("tour_complete");
  }, [visitPlan, currentStopIndex, handleBack, speakText, language, pacing, queueAnnouncement]);

  const handleCelebrationDone = useCallback(() => {
    if (!visitPlan) { handleBack(); return; }
    const dMin = Math.round((Date.now() - tourStartedAtRef.current) / 60_000) || visitPlan.estimatedDurationMin;
    const timeSpentPerStop: Record<string, number> = {}; const questionsPerStop: Record<string, number> = {}; const favorites = new Set<string>();
    const ratingByIndex = new Map(pacing.feedbackHistory.map(f => [f.stopIndex, f.rating]));
    visitPlan.stops.forEach((stop, idx) => { timeSpentPerStop[stop.id] = Math.round((dMin * 60) / (currentStopIndex + 1)); questionsPerStop[stop.id] = 0; if (ratingByIndex.get(idx) === "loved") favorites.add(stop.id); });
    const summary = generateVisitSummary(visitPlan, currentStopIndex + 1, timeSpentPerStop, questionsPerStop, favorites, [], dMin, language as Language);
    setPostTourSummary(summary);
    const avgStopTime = Math.round((dMin * 60) / Math.max(currentStopIndex + 1, 1));
    const topicsExplored = visitPlan.stops.slice(0, currentStopIndex + 1).map(s => s.sectionHint).filter((x): x is string => !!x);
    const personality = determineMuseumPersonality(dMin, currentStopIndex + 1, avgStopTime, 0, topicsExplored, language as Language);
    const memorableFacts = extractMemorableFacts(topicsExplored, 0, visitPlan.museumName, language as Language);
    setShareVisitSummary({ museumName: visitPlan.museumName, duration: dMin, stopsVisited: currentStopIndex + 1, totalStops: visitPlan.stops.length, averageStopTime: avgStopTime, questionsAsked: 0, topicsExplored, personality, memorableFacts, language: language as Language });
    saveVisitToHistory(summary); generatePersonalMiniTour(); setShowCelebration(false); setShowPostTourSummary(true);
  }, [visitPlan, currentStopIndex, handleBack, pacing, language, generatePersonalMiniTour]);

  // ── Next stop data (for walking directions) ─────────────────────────────
  const nextStopData = visitPlan?.stops[currentStopIndex + 1] ?? null;

  // ── handleNextStop — build navigation context, speak directions, advance ──
  // ── Scan sheet open/close ──────────────────────────────────────────────
  const [wasSpeakingOnScanOpen, setWasSpeakingOnScanOpen] = useState(false);

  const openScan = useCallback(() => {
    // Remember if guide was speaking so the scan sheet can show "Audio paused"
    setWasSpeakingOnScanOpen(isPlaying);
    // Pause any playing audio before opening the scanner
    if (isPlaying) stopSpeaking();
    setScanOpen(true);
  }, [isPlaying, stopSpeaking]);

  const closeScan = useCallback(() => {
    setScanOpen(false);
    setWasSpeakingOnScanOpen(false);
    // Don't auto-resume — user taps Play when ready
  }, []);

  // ── Serendipity "Scan Anything" sheet ──────────────────────────────────
  const [serendipityOpen, setSerendipityOpen] = useState(false);
  const [wasSpeakingOnSerendipity, setWasSpeakingOnSerendipity] = useState(false);

  const openSerendipity = useCallback(() => {
    setWasSpeakingOnSerendipity(isPlaying);
    if (isPlaying) stopSpeaking();
    setSerendipityOpen(true);
  }, [isPlaying, stopSpeaking]);

  const closeSerendipity = useCallback(() => {
    setSerendipityOpen(false);
    setWasSpeakingOnSerendipity(false);
  }, []);

  const handleSerendipityInsert = useCallback((insertAfterIndex: number, narration: SerendipityNarration) => {
    if (!visitPlan) return;
    const updated = applyTourInsertion(visitPlan, insertAfterIndex, narration.artwork as any);
    // The tour hook manages visitPlan internally — we need to update it.
    // For now, speak the narration immediately as confirmation.
    speakText(narration.spokenText);
    if (process.env.NODE_ENV === "development") {
      console.log("[Serendipity] Inserted stop after index", insertAfterIndex, "→", narration.title);
    }
  }, [visitPlan, speakText]);

  const handleNextStop = useCallback(() => {
    if (!hasNextStop || !nextStopData || !currentStop) return;

    // Detect if this is a skip (user advancing before narration finished)
    if (isPlaying || (isTextOnlyMode && textReadProgress < 0.8)) {
      pacing.onSkip();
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
    setWalkingFromIdx(currentStopIndex);
    setWalkingToIdx(currentStopIndex + 1);

    // Eyes-free: haptic direction hint + screen reader announcement
    if (spokenDirection) {
      const dirHaptic = inferDirectionalHaptic(spokenDirection);
      fireHaptic(dirHaptic);
      queueAnnouncement(
        `${language === "es" ? "Dirección" : language === "he" ? "כיוון" : "Walking direction"}: ${spokenDirection}`,
        "assertive",
        "navigation",
      );
      executeFocusDirective("walking_started");
    }

    // Speak: navigation → transition tease → walking commentary.
    // Human guides fill walks with anticipation ("You're going to love
    // what's next"). Audio guides: silence. We do both.
    const transitionTease = currentStop.transitionSpoken || "";
    const walkingCommentary = walkingCommentaryEnabled
      ? (nextStopData?.walkingCommentaryText || "")
      : "";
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
      setWalkingFromIdx(undefined);
      setWalkingToIdx(undefined);
      // Haptic feedback on arrival
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate([50, 100, 50]);
      }
      jumpToStop(nextIdx);
    }, autoAdvanceMs);
  }, [hasNextStop, nextStopData, currentStop, museumId, visitPlan, language, jumpToStop, currentStopIndex, speakText, isPlaying, isTextOnlyMode, textReadProgress, pacing]);

  // Keep pocket mode ref in sync with handleNextStop
  pocketActionsRef.current.handleNextStop = handleNextStop;

  // Allow user to skip walking transition early ("I'm there")
  const skipWalkingTransition = useCallback(() => {
    if (walkingTimerRef.current) clearTimeout(walkingTimerRef.current);
    if (walkingProgressRef.current) clearInterval(walkingProgressRef.current);
    setWalkingProgress(0);
    setWalkingTransition(null);
    setNavContext(null);
    setWalkingFromIdx(undefined);
    setWalkingToIdx(undefined);
    // Haptic tap to confirm "arrived"
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(50);
    }
    // Jump directly — walking directions were already spoken
    jumpToStop(currentStopIndex + 1);
  }, [jumpToStop, currentStopIndex]);

  // Keyboard nav (must be after handleNextStop is defined)
  useKeyboardNavigation({
    ...(hasUserStarted && !showHelp ? {
      arrowright: hasNextStop ? handleNextStop : () => {},
      arrowleft: hasPreviousStop ? previousStop : () => {},
      " ": togglePlayPause,
      escape: () => router.push("/"),
    } : {}),
  });

  // ── Primary action (context-sensitive) ────────────────────────────────────
  const primaryAction: PrimaryAction = (() => {
    if (isLoading || !visitPlan) return { label: vl.loading, Icon: Loader2, action: () => {}, color: "bg-muted text-muted-foreground cursor-wait" };
    if (navigation.walkingTransition) return { label: vl.imThere, Icon: Check, action: navigation.skipWalkingTransition, color: "bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white" };
    if (isPlaying) return { label: vl.pause, Icon: Pause, action: togglePlayPause, color: "bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white" };
    if (state === "paused") return { label: vl.resume, Icon: Play, action: togglePlayPause, color: "bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white" };
    if (hasNextStop) {
      if (isTextOnlyMode && audio.textReadProgress < 1) return { label: vl.reading, Icon: BookOpen, action: navigation.handleNextStop, color: "bg-muted text-muted-foreground hover:bg-[var(--sage)] hover:text-white" };
      return { label: vl.nextStop, Icon: ChevronRight, action: navigation.handleNextStop, color: "bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white" };
    }
    return { label: vl.finishTour, Icon: Check, action: handleFinishTour, color: "bg-muted text-foreground hover:bg-muted/80" };
  })();

  // ── Guide state label ──────────────────────────────────────────────────
  const guideStateLabel = isLoading ? vl.stLoading : navigation.walkingTransition ? vl.stWalking : isInterrupted ? vl.stListening : isPlaying && !isTextOnlyMode ? vl.stSpeaking : state === "paused" ? vl.stPaused : !visitPlan ? vl.stLoading : isTextOnlyMode && audio.currentSpokenText ? vl.stRead : hasNextStop ? vl.stReady : vl.stComplete;

  // ── Error state ────────────────────────────────────────────────────────
  if (state === "error") return <FriendlyError flavor="tour" onRetry={() => generateTour(museumId)} onGoHome={handleBack} />;

  // ═══════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════
  return (
    <main className="min-h-dvh bg-background flex flex-col" id="main-content" aria-label="Guided tour screen">
      {/* ── Autoplay recovery CTA — sticky banner when browser blocks audio ── */}
      <AutoplayRecoveryCTA
        visible={autoplayBlocked && hasUserStarted}
        onTap={handleAutoplayRecoveryTap}
        language={language}
      />

      {/* ── Full-screen overlays ── */}
      <AnimatePresence>
        {!isLoading && visitPlan && !hasUserStarted && state === "ready" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background z-50"
            role="dialog"
            aria-modal="true"
            aria-label={language === "es" ? "Vista previa del tour" : language === "he" ? "תצוגה מקדימה של הסיור" : "Tour preview — review your stops before starting"}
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
                  });
                }
              }}
              language={language as "en" | "es" | "he"}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{isLoading && (<motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-background z-50 flex flex-col items-center justify-center p-8"><motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }} className="mb-6"><Loader2 className="w-10 h-10 text-[var(--terracotta)]" /></motion.div><p className="text-muted-foreground">{sessionLoading ? vl.restoring : vl.preparing}</p></motion.div>)}</AnimatePresence>

      <AnimatePresence>{showFirstTimerWelcome && visitPlan && !isLoading && (<FirstTimerWelcome museumName={visitPlan.museumName} estimatedMinutes={visitPlan.estimatedDurationMin || 45} stopCount={visitPlan.stops.length} onSpeak={speakText} onComplete={() => setShowFirstTimerWelcome(false)} language={language} />)}</AnimatePresence>

      <AnimatePresence>{showCelebration && visitPlan && (<TourSuccessCelebration isFirstEver={isFirstEverTour} museumName={visitPlan.museumName} stopsVisited={currentStopIndex + 1} totalStops={visitPlan.stops.length} durationMin={Math.round((Date.now() - tourStartedAtRef.current) / 60_000) || visitPlan.estimatedDurationMin} language={language as Language} onDone={handleCelebrationDone} onNewTour={() => router.push("/")} speakText={speakText} />)}</AnimatePresence>

      {/* Post-Tour Summary — shown after celebration */}
      <AnimatePresence>
        {showPostTourSummary && postTourSummary && visitPlan && (
          <PostTourSummaryOverlay
            postTourSummary={postTourSummary}
            language={language}
            isScholarlyMode={isScholarlyMode}
            socialMode={socialMode}
            visitPlan={visitPlan}
            tourStartedAt={tourStartedAtRef.current}
            recommendations={recommendations.map(r => ({ title: r.stop.title, reason: r.reason, score: r.score }))}
            recommendedMiniTour={recommendedMiniTour ? { title: recommendedMiniTour.title, stops: recommendedMiniTour.stops.map(s => ({ title: s.title, reason: recommendedMiniTour.reason })) } : null}
            interestProfile={interestProfile ? { topInterests: recTopInterests.map(i => typeof i === "string" ? i : i.key) } : null}
            recTopInterests={recTopInterests.map(i => typeof i === "string" ? i : i.key)}
            shareVisitSummary={shareVisitSummary as any}
            showShareCard={showShareCard}
            setShowShareCard={setShowShareCard}
            generateShareTextFromSummary={generateShareTextFromSummary as any}
            announce={announce}
            onBack={handleBack}
            onStartNewTour={() => router.push("/")}
            onViewHistory={() => router.push("/history")}
            onViewFavorites={() => {
              announce(language === "es" ? "Mostrando favoritos" : language === "he" ? "\u05de\u05e6\u05d9\u05d2 \u05de\u05d5\u05e2\u05d3\u05e4\u05d9\u05dd" : "Showing favorites");
            }}
            onExploreMore={() => router.push("/")}
            feedbackElement={<PostTourFeedback language={language} />}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>{showHelp && currentStop && (<ReorientationSheet sectionHint={currentStop.sectionHint} walkingInstruction={currentStop.walkingInstruction} stopTitle={currentStop.title} nextSectionHint={navigation.nextStopData?.sectionHint} nextWalkingInstruction={navigation.nextStopData?.walkingInstruction} language={language} onClose={() => setShowHelp(false)} onSpeak={speakText} />)}</AnimatePresence>

      {/* ── Reading Guide mode banner ── */}
      {/* NOT a degraded fallback — this is the full experience for text readers. */}
      {isTextOnlyMode && hasUserStarted && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="px-4 py-2 bg-[var(--sage)]/8 dark:bg-[var(--sage)]/10 border-b border-[var(--sage)]/15 dark:border-[var(--sage)]/20"
        >
          <div className="flex items-center justify-center gap-2">
            <BookOpen className="w-3.5 h-3.5 text-[var(--sage)]" />
            <p className="text-xs text-[var(--sage)] dark:text-[var(--sage)] font-medium">
              {language === "es" ? "Guía de lectura activa" : language === "he" ? "מדריך קריאה פעיל" : "Reading guide active"}
            </p>
          </div>
        </motion.div>
      )}

      {/* ── Offline / degraded connectivity banner (tour-specific) ── */}
      {/* When offline with cached data: subtle "Offline — using cached data" */}
      {/* When offline with no cache: full warning banner */}
      {hasUserStarted && (
        <OfflineBanner
          language={language as "en" | "es" | "he"}
          tourId={visitPlan?.id}
          currentStopIndex={currentStopIndex}
          minimal={offlineBannerMode !== "cached"}
          mode={offlineBannerMode === "cached" ? "cached" : offlineBannerMode === "no-cache" ? "no-cache" : "auto"}
          pendingQuestions={pendingQuestionCount}
        />
      )}

      {/* ── Stale data warning banner ── */}
      {hasUserStarted && (visitPlan as any)?.freshness?.staleness && (visitPlan as any).freshness.staleness !== "fresh" && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`px-4 py-2 border-b ${
            (visitPlan as any).freshness.staleness === "stale"
              ? "bg-yellow-50/80 dark:bg-yellow-900/10 border-yellow-200/40 dark:border-yellow-700/30"
              : "bg-amber-50/50 dark:bg-amber-900/5 border-amber-200/30 dark:border-amber-700/20"
          }`}
        >
          <div className="flex items-center justify-center gap-2">
            <AlertTriangle className={`w-3.5 h-3.5 ${
              (visitPlan as any).freshness.staleness === "stale" ? "text-yellow-600" : "text-amber-500"
            }`} />
            <p className={`text-xs font-medium ${
              (visitPlan as any).freshness.staleness === "stale" ? "text-yellow-700 dark:text-yellow-400" : "text-amber-600 dark:text-amber-400"
            }`}>
              {(visitPlan as any).freshness.staleDataWarning ||
                (language === "es" ? "Los datos pueden no reflejar el diseño actual" :
                 language === "he" ? "הנתונים עשויים שלא לשקף את הפריסה של היום" :
                 "Data may not reflect today's layout")}
            </p>
          </div>
        </motion.div>
      )}

      {/* ── Rate-limit banner with live countdown + no-blame copy ── */}
      <RateLimitBanner
        active={rateLimitInfo.isRateLimited}
        context={(rateLimitInfo.context || "general") as RateLimitContext}
        retryAfterSec={rateLimitInfo.retryAfterSec}
        serverMessage={rateLimitInfo.message}
      />
      {hasUserStarted && (<OfflineBanner language={language as Language} tourId={visitPlan?.id} currentStopIndex={currentStopIndex} minimal={offlineBannerMode !== "cached"} mode={offlineBannerMode === "cached" ? "cached" : offlineBannerMode === "no-cache" ? "no-cache" : "auto"} pendingQuestions={pendingQuestionCount} />)}
      <RateLimitBanner active={rateLimitInfo.isRateLimited} context={(rateLimitInfo.context || "general") as RateLimitContext} retryAfterSec={rateLimitInfo.retryAfterSec} serverMessage={rateLimitInfo.message} />
      <ExpressModeManager hasUserStarted={hasUserStarted} language={language} closingInfo={closingInfo} isExpressMode={isExpressMode} expressSession={expressSession} showExpressOffer={showExpressOffer} showExpressOverlay={showExpressOverlay} expressStopIndex={expressStopIndex} onActivateExpress={activateExpressMode} onDismissOffer={() => setShowExpressOffer(false)} onStartExpressTour={() => { setShowExpressOverlay(false); setIsExpressMode(true); setExpressStopIndex(0); }} onDismissOverlay={() => { setShowExpressOverlay(false); setExpressSession(null); }} onSelectExpressStop={(idx) => setExpressStopIndex(idx)} />
      {hasUserStarted && showBasicBanner && contentStrategy.showDisclaimer && (<BasicModeBanner language={tourLanguage} disclaimer={BASIC_MODE_DISCLAIMERS[tourLanguage]} onSwitchToEnglish={() => { setTourLanguage("en"); setShowBasicBanner(false); }} onDismiss={() => setShowBasicBanner(false)} />)}
      {afterDarkSession?.active && showAfterDarkBanner && hasUserStarted && (<AfterDarkBanner session={afterDarkSession} onExploreTour={() => { setShowThemedOverlay(true); setShowAfterDarkBanner(false); }} onDismiss={() => setShowAfterDarkBanner(false)} />)}
      <AnimatePresence>{showThemedOverlay && afterDarkSession?.themedOverlay && (<ThemedTourOverlay overlay={afterDarkSession.themedOverlay} currentStopIndex={themedStopIndex} onSelectStop={setThemedStopIndex} onClose={() => setShowThemedOverlay(false)} />)}</AnimatePresence>

      {/* ── Header — minimal, floating over content ── */}
      <header className="px-5 pt-10 safe-area-top flex items-center justify-between relative z-20">
        <button onClick={handleBack} className="p-3 -ml-3 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-background/60 backdrop-blur-sm transition-all" aria-label={t.visit.exit}><X className="w-5 h-5" /></button>
        <div className="flex items-center gap-1.5" role="navigation" aria-label="Tour progress">
          {visitPlan && (
            <span className="text-sm text-muted-foreground tabular-nums font-medium px-2.5 py-1 rounded-full bg-background/60 backdrop-blur-sm" role="progressbar" aria-valuenow={currentStopIndex + 1} aria-valuemin={1} aria-valuemax={visitPlan.stops.length}>
              {currentStop?.order ?? 1} {t.visit.of} {visitPlan.stops.length}
            </span>
          )}
          {afterDarkSession?.active && (<AtmosphereIndicator level={afterDarkSession.atmosphere.level} timeOfDay={afterDarkSession.atmosphere.timeOfDay} eventTitle={afterDarkSession.event?.theme?.title} />)}
          <MidTourSettingsPanel onLanguageChange={(newLang) => announce(t.accessibility.languageChanged.replace("{language}", newLang), "assertive")} />
        </div>
      </header>

      {/* ══════════════════════════════════════════════════════════════════════
           GUIDE CENTER — audio mode: avatar + state; reading mode: rich text
         ══════════════════════════════════════════════════════════════════════ */}
      <AudioController
        visitPlan={visitPlan}
        currentStop={currentStop}
        currentStopIndex={currentStopIndex}
        isPlaying={isPlaying}
        isInterrupted={isInterrupted}
        isTextOnlyMode={isTextOnlyMode}
        isReducedQualityAudio={isReducedQualityAudio}
        dataStaleness={(visitPlan as any)?.freshness?.staleness}
        isFirstTimerMode={isFirstTimerMode}
        isScholarlyMode={isScholarlyMode}
        isCreatorMode={isCreatorMode}
        museumId={museumId}
        language={language}
        guideStateLabel={guideStateLabel}
        currentChunkIndex={currentChunkIndex}
        totalChunks={totalChunks}
        currentSpokenText={currentSpokenText}
        showNarrationText={showNarrationText}
        onToggleNarrationText={toggleNarrationText}
        walkingTransition={walkingTransition}
        navContext={navContext}
        walkingProgress={walkingProgress}
        onSkipWalking={skipWalkingTransition}
        onShowOnMap={() => setShowMap(true)}
        nextStopData={nextStopData}
        hasReroute={hasReroute}
        galleryReroutePlan={galleryReroutePlan as any}
        rerouteApplied={rerouteApplied}
        onAcceptReroute={handleAcceptReroute}
        onDismissReroute={dismissGalleryReroute}
        activeTip={activeTip}
        onDismissTip={handleDismissTip}
        labels={{
          hideTranscript: vl.hideTranscript,
          showTranscript: vl.showTranscript,
          stReady: vl.stReady,
        }}
        t={t}
      />

      {/* ── Bottom controls ── */}
      <div className="px-6 pb-8 safe-area-bottom space-y-3">
        {/* ── Core navigation controls (prev / primary action / QA + secondary row) ── */}
        <StopNavigator
          visitPlan={visitPlan}
          currentStop={currentStop}
          currentStopIndex={currentStopIndex}
          isPlaying={isPlaying}
          isInterrupted={isInterrupted}
          isTextOnlyMode={isTextOnlyMode}
          walkingTransition={walkingTransition}
          hasPreviousStop={hasPreviousStop}
          parentLockActive={parentLockActive}
          language={language}
          primaryAction={primaryAction}
          onPreviousStop={previousStop}
          onSpeakCurrentStop={() => speakCurrentStop()}
          onOpenScan={openScan}
          onOpenSerendipity={openSerendipity}
          onShowHelp={() => setShowHelp(true)}
          onOpenMap={() => setShowMap(true)}
          onTogglePocketMode={togglePocketMode}
          onHaptic={haptic}
          audioDescEnabled={audioDescEnabled}
          onToggleAudioDesc={() => {
            setAudioDescEnabled(prev => !prev);
            haptic();
            const newState = !audioDescEnabled;
            queueAnnouncement(
              newState
                ? (language === "es" ? "Descripciones de audio activadas" : language === "he" ? "תיאורי שמע מופעלים" : "Audio descriptions on. Artwork visuals will be described before each narration.")
                : (language === "es" ? "Descripciones de audio desactivadas" : language === "he" ? "תיאורי שמע כבויים" : "Audio descriptions off."),
              "assertive",
              "description",
            );
          }}
          onQuestion={offlineAwareQuestion}
          lastQAAnswer={offlineQueuedMsg || qa.displayAnswer}
          isKidsMode={isKidsMode}
          pendingFeedback={!!pacing.pendingFeedback}
          onRate={(rating) => pacing.submitRating(rating as any)}
          onDismissFeedback={() => pacing.dismissFeedback()}
          isCoupleMode={isCoupleMode}
          isFriendsMode={socialMode === "friends"}
          isScholarlyMode={isScholarlyMode}
          isSoloMode={isSoloMode}
          showSecondaryControls={showSecondaryControls}
          onShowSecondaryControls={() => setShowSecondaryControls(true)}
          labels={{
            repeatThat: vl.repeatThat,
            scan: vl.scan,
            imLost: vl.imLost,
          }}
        />

        {afterDarkSession?.socialPulseEventId && currentStop && hasUserStarted && (<SocialPulsePanel eventId={afterDarkSession.socialPulseEventId} currentStopId={currentStop.id} stopEntry={getSocialPulse(afterDarkSession.socialPulseEventId).stops.get(currentStop.id) || null} activeAttendees={getSocialPulse(afterDarkSession.socialPulseEventId).activeAttendees} trending={getSocialPulse(afterDarkSession.socialPulseEventId).trending} onReact={(type) => { if (afterDarkSession.socialPulseEventId && currentStop) recordReaction(afterDarkSession.socialPulseEventId, currentStop.id, type); }} onSubmitQuote={(quote) => { if (afterDarkSession.socialPulseEventId && currentStop) submitAttendeeQuote(afterDarkSession.socialPulseEventId, currentStop.id, quote); }} />)}

        {/* ── Couple experience controls ──────────────────────────── */}
        {isCoupleMode && (
          <CoupleControls
            language={language}
            vl={vl}
            isPlaying={isPlaying}
            currentStop={currentStop}
            currentStopIndex={currentStopIndex}
            visitPlan={visitPlan}
            hasNextStop={hasNextStop}
            activeConvStarter={activeConvStarter}
            setActiveConvStarter={setActiveConvStarter}
            engagedConversations={engagedConversations}
            setEngagedConversations={setEngagedConversations}
            saveMoment={saveMoment as any}
            justSaved={justSaved}
            audioMode={audioMode}
            setAudioMode={setAudioMode}
            showSpeakerWarning={showSpeakerWarning}
            setShowSpeakerWarning={setShowSpeakerWarning}
            sharedWall={sharedWall as any}
            showSharedWall={showSharedWall}
            setShowSharedWall={setShowSharedWall}
            couplePartnerName={couplePartnerName}
            sharedFavorites={sharedFavorites}
            jumpToStop={jumpToStop}
            speakCurrentStop={speakCurrentStop}
            copyJoinUrl={copyJoinUrl}
            joinLinkCopied={joinLinkCopied}
            museumId={museumId}
            showOurEvening={showOurEvening}
            setShowOurEvening={setShowOurEvening}
          />
        )}

        {visitPlan?.dataFreshness?.label && (<p className="text-[10px] text-muted-foreground/50 text-center leading-tight mt-1">{visitPlan.dataFreshness.label}</p>)}
      </div>

      {/* ── Scan history strip ── */}
      {hasUserStarted && scanHistory.length > 0 && (
        <ScanHistoryStrip
          items={scanHistory}
          onSpeak={speakText}
        />
      )}

      {/* ── Full-screen overlays (bottom layer) ── */}
      <SilenceMomentOverlay isActive={audio.silenceMomentActive && !isPocketMode} durationSec={(currentStop as any)?.fullSilenceDurationSec || 8} promptText={(currentStop as any)?.fullSilencePrompt} artworkImageUrl={(currentStop as any)?.narrative?.imageUrl || (currentStop as any)?.imageUrl} artworkTitle={currentStop?.title} onSilenceComplete={audio.handleSilenceComplete} />
      <PocketModeOverlay active={isPocketMode && hasUserStarted} isPlaying={isPlaying} currentStopTitle={currentStop?.title || ""} currentStopIndex={currentStopIndex} totalStops={visitPlan?.stops.length ?? 0} hasNextStop={hasNextStop} isTourComplete={showCelebration} isListeningForQuestion={isListeningForQuestion} language={language} gestureAreaRef={pocketGestureAreaRef} lastGesture={lastPocketGesture} onExitPocketMode={() => setPocketMode(false)} />
      {a11ySettings.showCaptions && (<LiveCaptions currentText={audio.currentSpokenText} isPlaying={isPlaying || (isTextOnlyMode && !!audio.currentSpokenText)} history={audio.transcriptEntries} defaultVisible showTranscriptToggle={a11ySettings.showTranscript || isTextOnlyMode} fontSize={isTextOnlyMode ? "large" : a11ySettings.captionFontSize} highContrast={a11ySettings.highContrast} position="bottom" compact />)}

      {/* ── Lazy-loaded modal sheets ── */}
      <Suspense fallback={null}>
        <ScanSheet open={scan.scanOpen} onClose={() => { scan.closeScan(); refreshScanHistory(); }} museumId={museumId} visitPlanId={visitPlan?.id} currentStopIndex={currentStopIndex} stops={visitPlan?.stops.map(s => ({ id: s.id, title: s.title })) ?? []} onSpeak={speakText} onJumpToStop={jumpToStop} onTrackBehavior={(evt) => { if (process.env.NODE_ENV === "development") console.log("[Scan]", evt); }} language={language} tourLanguage={tourLanguage} isKidsMode={isKidsMode} wasSpeaking={scan.wasSpeakingOnScanOpen} />
      </Suspense>
      <Suspense fallback={null}>
        <SerendipitySheet open={scan.serendipityOpen} onClose={scan.closeSerendipity} museumId={museumId} onSpeak={speakText} onJumpToStop={jumpToStop} onInsertStop={scan.handleSerendipityInsert} onTrackBehavior={(evt) => { if (process.env.NODE_ENV === "development") console.log("[Serendipity]", evt); }} tourStops={visitPlan?.stops.map(s => ({ id: s.id, title: s.title, sectionHint: s.sectionHint })) ?? []} visitPlanJson={visitPlan ? JSON.stringify(visitPlan) : undefined} currentStopIndex={currentStopIndex} language={language} wasSpeaking={scan.wasSpeakingOnSerendipity} />
      </Suspense>
      <Suspense fallback={null}>
        <TourMapSheet isOpen={showMap} onClose={() => setShowMap(false)} museumId={museumId} stops={visitPlan?.stops ?? []} currentStopIndex={currentStopIndex} onStopTap={(idx) => { jumpToStop(idx); setShowMap(false); }} language={language} />
      </Suspense>

      {/* ── Our Evening souvenir (couple mode) ── */}
      <AnimatePresence>
        {couple.showOurEvening && isCoupleMode && visitPlan && (
          <OurEveningCard souvenir={buildOurEveningSouvenir({ museumName: visitPlan.museumName || museumId, partner1Name: typeof window !== "undefined" ? sessionStorage.getItem("visitorName") || "You" : "You", partner2Name: couple.couplePartnerName || "Partner", visitDate: new Date(), durationMin: Math.round((Date.now() - tourStartedAtRef.current) / 60000), stopsVisited: currentStopIndex + 1, favorites: couple.sharedFavorites, conversationStarters: couple.engagedConversations, language: language })} onClose={() => couple.setShowOurEvening(false)} onShare={() => { if (navigator.share) navigator.share({ title: `Our Evening at ${visitPlan.museumName}`, text: `We visited ${currentStopIndex + 1} stops.`, url: window.location.href }).catch(() => {}); }} />
        )}
      </AnimatePresence>
    </main>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════

export default function VisitPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background flex items-center justify-center"><Loader2 className="w-8 h-8 text-[var(--terracotta)] animate-spin" /></div>}>
      <VisitContent />
    </Suspense>
  );
}

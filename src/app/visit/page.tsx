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
import { useHydrated } from "@/hooks/use-hydrated";
import { useAccessibility } from "@/lib/accessibility/context";
import {
  executeFocusDirective,
  fireHaptic,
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
import type { QuizQuestion } from "@/components/visit/field-trip-controls";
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
  // Session-scoped choices made on /start live in sessionStorage; they are
  // read during render once hydrated instead of being copied into state.
  const hydrated = useHydrated();
  const socialMode = useMemo(
    () => (hydrated ? sessionStorage.getItem("socialMode") : null) || "solo",
    [hydrated],
  );
  const isCoupleMode = socialMode === "date";
  const isKidsMode = socialMode === "kids";
  const isScholarlyMode = socialMode === "scholarly";
  const isFieldTripMode = socialMode === "field_trip";
  const isCreatorMode = socialMode === "creator";
  const isSoloMode = !isCoupleMode && !isKidsMode && socialMode !== "friends" && !isScholarlyMode && !isFieldTripMode;

  // ── Field trip + kids state (minimal, kept here) ───────────────────────
  const fieldTripSessionId = useMemo(
    () => (hydrated && isFieldTripMode ? sessionStorage.getItem("fieldTripSessionId") || null : null),
    [hydrated, isFieldTripMode],
  );
  const [fieldTripPaused, setFieldTripPaused] = useState(false);
  const [fieldTripAnnouncement, setFieldTripAnnouncement] = useState<string | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<QuizQuestion | null>(null);

  const kidsAgeRange = useMemo<string>(() => {
    if (!hydrated || !isKidsMode) return "7-10";
    try {
      const stored = sessionStorage.getItem("familyOptions");
      if (stored) { const o = JSON.parse(stored); if (typeof o.ageRange === "string" && o.ageRange) return o.ageRange; }
    } catch { /* ignore */ }
    return "7-10";
  }, [hydrated, isKidsMode]);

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
  const handleStopIndexChange = useCallback((i: number) => updateStopIndex(i), [updateStopIndex]);
  const { trackBehavior } = useVisitorMemory();

  // ── Scan history ──────────────────────────────────────────────────────
  const storedScanHistory = useMemo<ScanHistoryItem[]>(() => (hydrated ? getScanHistory() : []), [hydrated]);
  const [refreshedScanHistory, setRefreshedScanHistory] = useState<ScanHistoryItem[] | null>(null);
  const scanHistory = refreshedScanHistory ?? storedScanHistory;
  const refreshScanHistory = useCallback(() => { setRefreshedScanHistory(getScanHistory()); }, []);

  const depthHintRef = useRef<"surface" | "normal" | "deep">("normal");
  const getDepthHint = useCallback(() => depthHintRef.current, []);

  // Plan handed over from /start through sessionStorage (read once hydrated;
  // the keys are cleared by the effect below once the plan has been taken).
  const handoff = useMemo<{ plan: VisitPlan; sessionId: string | null } | null>(() => {
    if (!hydrated) return null;
    const storedPlan = sessionStorage.getItem("visitPlan");
    if (!storedPlan) return null;
    try {
      const plan = JSON.parse(storedPlan) as VisitPlan;
      if (plan.museumId === museumId) return { plan, sessionId: sessionStorage.getItem("sessionId") };
    } catch { /* ignore */ }
    return null;
  }, [hydrated, museumId]);
  // A persisted session for this museum wins over the handoff.
  const activeSession = !sessionLoading && session && session.visitPlan.museumId === museumId ? session : null;
  const useHandoff = !sessionLoading && !activeSession && handoff !== null;
  useEffect(() => {
    if (!useHandoff) return;
    sessionStorage.removeItem("visitPlan"); sessionStorage.removeItem("sessionId");
  }, [useHandoff]);
  const initialPlan: VisitPlan | null = activeSession ? activeSession.visitPlan : useHandoff && handoff ? handoff.plan : null;
  const initialStopIndex = activeSession ? activeSession.currentStopIndex : 0;
  const initialSessionId: string | null = activeSession ? activeSession.id : useHandoff && handoff ? handoff.sessionId : null;
  const planLoaded = hydrated && !sessionLoading;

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
  // Announcements go straight to the live region. (A local queue used to be
  // kept in state here but nothing ever read it.)
  const queueAnnouncement = useCallback<
    (msg: string, priority: "polite" | "assertive", cat: QueuedAnnouncement["category"]) => void
  >((msg, priority) => {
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
  // Start time is stamped at first render (and re-stamped when playback actually
  // starts); elapsedMin mirrors it into state so render never reads the clock.
  const [tourStartedAt, setTourStartedAt] = useState(() => Date.now());
  const tourStartedAtRef = useRef(tourStartedAt);
  const stampTourStart = useCallback(() => {
    tourStartedAtRef.current = Date.now();
  }, []);
  const [elapsedMin, setElapsedMin] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      setElapsedMin(Math.round((Date.now() - tourStartedAtRef.current) / 60_000));
    }, 30_000);
    return () => clearInterval(id);
  }, []);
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
  const isFirstTimerMode = useMemo(() => hydrated && isFirstTimeVisitor(), [hydrated]);
  const [contextualTips] = useState<ContextualTip[]>(() => buildContextualTips(language));
  const [shownTipIds, setShownTipIds] = useState<Set<string>>(new Set());
  const [activeTip, setActiveTip] = useState<ContextualTip | null>(null);
  const [firstTimerWelcomeDone, setFirstTimerWelcomeDone] = useState(false);
  const showFirstTimerWelcome = isFirstTimerMode && !firstTimerWelcomeDone;
  useEffect(() => {
    if (!isFirstTimerMode || !currentStop || !visitPlan) return;
    const tip = selectContextualTip(contextualTips, currentStop, currentStopIndex, visitPlan.stops.length, shownTipIds);
    if (tip) { const tm = setTimeout(() => setActiveTip(tip), 3000); return () => clearTimeout(tm); }
  }, [isFirstTimerMode, currentStop?.id, currentStopIndex]);
  const handleDismissTip = useCallback((id: string) => { setShownTipIds(p => new Set(p).add(id)); setActiveTip(null); }, []);

  // ── Express mode ───────────────────────────────────────────────────────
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
  const afterDarkSession = useMemo<AfterDarkSession | null>(
    () => (hydrated && museumId ? createAfterDarkSession(museumId) : null),
    [hydrated, museumId],
  );
  const [showAfterDarkBanner, setShowAfterDarkBanner] = useState(true);
  const [showThemedOverlay, setShowThemedOverlay] = useState(false);
  const [themedStopIndex, setThemedStopIndex] = useState(0);
  const afterDarkEventId = afterDarkSession?.socialPulseEventId;
  useEffect(() => { if (afterDarkEventId) joinEvent(afterDarkEventId); }, [afterDarkEventId]);

  // ── Pocket mode ────────────────────────────────────────────────────────
  const [lastPocketGesture, setLastPocketGesture] = useState<string | null>(null);
  const [isListeningForQuestion, setIsListeningForQuestion] = useState(false);
  const pocketActionsRef = useRef({ togglePlayPause, speakCurrentStop, interruptForQuestion, handleNextStop: (() => {}) as () => void, hasNextStop });
  useEffect(() => {
    pocketActionsRef.current = { togglePlayPause, speakCurrentStop, interruptForQuestion, handleNextStop: navigation.handleNextStop, hasNextStop };
  });
  const pocketGestureCallbacks = useMemo<PocketGestureCallbacks>(() => ({
    onSingleTap: () => { setLastPocketGesture("single_tap"); pocketActionsRef.current.togglePlayPause(); },
    onDoubleTap: () => { setLastPocketGesture("double_tap"); if (pocketActionsRef.current.hasNextStop) pocketActionsRef.current.handleNextStop(); },
    onTripleTap: () => { setLastPocketGesture("triple_tap"); pocketActionsRef.current.speakCurrentStop(); },
    onLongPress: () => { setLastPocketGesture("long_press"); setIsListeningForQuestion(true); pocketActionsRef.current.interruptForQuestion(""); },
  }), []);
  const { isPocketMode, togglePocketMode, setPocketMode, gestureAreaRef: pocketGestureAreaRef } = usePocketMode(isPlaying, pocketGestureCallbacks);
  useEffect(() => { if (!lastPocketGesture) return; const t = setTimeout(() => setLastPocketGesture(null), 1200); return () => clearTimeout(t); }, [lastPocketGesture]);
  const [prevIsInterrupted, setPrevIsInterrupted] = useState(isInterrupted);
  if (prevIsInterrupted !== isInterrupted) {
    setPrevIsInterrupted(isInterrupted);
    if (!isInterrupted) setIsListeningForQuestion(false);
  }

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
      // hasUserStarted is already true here: it is initialised from `autoplay`.
      hasAutoStarted.current = true; stampTourStart();
      setTimeout(() => speakCurrentStop(), 1200);
    }
  }, [autoplay, visitPlan, state, isLoading, speakCurrentStop, showFirstTimerWelcome, stampTourStart]);

  // ── Track stop views + pacing signals ──────────────────────────────────
  const { onStopChange: pacingOnStopChange, onStopChanged: pacingOnStopChanged } = pacing;
  useEffect(() => { if (currentStop && hasUserStarted) { trackBehavior({ type: "linger", stopId: currentStop.id, metadata: { trigger: "stop_view" } }, initialSessionId ?? visitPlan?.id ?? ""); pacingOnStopChange(currentStopIndex); pacingOnStopChanged(currentStopIndex); } }, [currentStop?.id, currentStopIndex, hasUserStarted, trackBehavior, pacingOnStopChange, pacingOnStopChanged]);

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
  useKeyboardNavigation(
    hasUserStarted && !showHelp
      ? {
          arrowright: hasNextStop ? navigation.handleNextStop : () => {},
          arrowleft: hasPreviousStop ? previousStop : () => {},
          " ": togglePlayPause,
          escape: () => router.push("/"),
        }
      : {},
  );

  // ── Handlers ───────────────────────────────────────────────────────────
  const handleBack = useCallback(() => router.push("/"), [router]);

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
    setElapsedMin(dMin);
    const wasFirst = recordTourSuccess({ museumId: visitPlan.museumId, museumName: visitPlan.museumName, stopsVisited: currentStopIndex + 1, totalStops: visitPlan.stops.length, durationMin: dMin || visitPlan.estimatedDurationMin, completedAt: new Date().toISOString(), language });
    setIsFirstEverTour(wasFirst); setShowCelebration(true);
    fireHaptic("tour_complete"); queueAnnouncement("Tour complete! Thank you for visiting with MuseStream.", "assertive", "stop"); executeFocusDirective("tour_complete");
  }, [visitPlan, currentStopIndex, handleBack, speakText, language, pacing, queueAnnouncement]);

  const handleCelebrationDone = useCallback(() => {
    if (!visitPlan) { handleBack(); return; }
    const dMin = Math.round((Date.now() - tourStartedAtRef.current) / 60_000) || visitPlan.estimatedDurationMin;
    setTourStartedAt(tourStartedAtRef.current);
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

  // ── Primary action (context-sensitive button) ──────────────────────────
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
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-background z-50" role="dialog" aria-modal="true">
            <TourPreview visitPlan={visitPlan} onStartTour={() => { setHasUserStarted(true); stampTourStart(); setTimeout(() => speakCurrentStop(), 300); }} onRegenerate={async () => { if (museumId) { setHasUserStarted(false); await generateTour(museumId, { duration: visitPlan.estimatedDurationMin, vibe: "highlights" }); } }} language={language as Language} />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{isLoading && (<motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-background z-50 flex flex-col items-center justify-center p-8"><motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: "linear" }} className="mb-6"><Loader2 className="w-10 h-10 text-[var(--terracotta)]" /></motion.div><p className="text-muted-foreground">{sessionLoading ? vl.restoring : vl.preparing}</p></motion.div>)}</AnimatePresence>

      <AnimatePresence>{showFirstTimerWelcome && visitPlan && !isLoading && (<FirstTimerWelcome museumName={visitPlan.museumName} estimatedMinutes={visitPlan.estimatedDurationMin || 45} stopCount={visitPlan.stops.length} onSpeak={speakText} onComplete={() => setFirstTimerWelcomeDone(true)} language={language} />)}</AnimatePresence>

      <AnimatePresence>{showCelebration && visitPlan && (<TourSuccessCelebration isFirstEver={isFirstEverTour} museumName={visitPlan.museumName} stopsVisited={currentStopIndex + 1} totalStops={visitPlan.stops.length} durationMin={elapsedMin || visitPlan.estimatedDurationMin} language={language as Language} onDone={handleCelebrationDone} onNewTour={() => router.push("/")} speakText={speakText} />)}</AnimatePresence>

      <AnimatePresence>{showPostTourSummary && postTourSummary && visitPlan && (<PostTourSummaryOverlay postTourSummary={postTourSummary} language={language} isScholarlyMode={isScholarlyMode} socialMode={socialMode} visitPlan={visitPlan} tourStartedAt={tourStartedAt} recommendations={recommendations} recommendedMiniTour={recommendedMiniTour} interestProfile={interestProfile} recTopInterests={recTopInterests} shareVisitSummary={shareVisitSummary} showShareCard={showShareCard} setShowShareCard={setShowShareCard} generateShareTextFromSummary={generateShareTextFromSummary} announce={announce} onBack={handleBack} onStartNewTour={() => router.push("/")} onViewHistory={() => router.push("/history")} onViewFavorites={() => announce("Showing favorites")} onExploreMore={() => router.push("/")} feedbackElement={<PostTourFeedback language={language} />} />)}</AnimatePresence>

      <AnimatePresence>{showHelp && currentStop && (<ReorientationSheet sectionHint={currentStop.sectionHint} walkingInstruction={currentStop.walkingInstruction} stopTitle={currentStop.title} nextSectionHint={navigation.nextStopData?.sectionHint} nextWalkingInstruction={navigation.nextStopData?.walkingInstruction} language={language} onClose={() => setShowHelp(false)} onSpeak={speakText} />)}</AnimatePresence>

      {/* ── Banners ── */}
      {/* Text-only status — shows WHY audio is absent with a retry button.
          Excluded for rate_limit (RateLimitBanner has countdown) and
          autoplay_block (AutoplayRecoveryCTA has tap-to-resume). */}
      <TextOnlyStatusBanner
        visible={!!effectiveTextOnlyReason && hasUserStarted && effectiveTextOnlyReason !== "rate_limit" && effectiveTextOnlyReason !== "autoplay_block"}
        reason={effectiveTextOnlyReason || "provider_outage"}
        detail={textOnlyDetail}
        language={language}
        onRetry={effectiveTextOnlyReason === "user_choice" ? null : () => speakCurrentStop()}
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

      {/* ── Guide center ── */}
      <AudioController visitPlan={visitPlan} currentStop={currentStop} currentStopIndex={currentStopIndex} isPlaying={isPlaying} isInterrupted={isInterrupted} isTextOnlyMode={isTextOnlyMode} isFirstTimerMode={isFirstTimerMode} isScholarlyMode={isScholarlyMode} isCreatorMode={isCreatorMode} museumId={museumId} language={language} guideStateLabel={guideStateLabel} currentChunkIndex={currentChunkIndex} totalChunks={totalChunks} currentSpokenText={audio.currentSpokenText} showNarrationText={audio.showNarrationText} onToggleNarrationText={audio.toggleNarrationText} walkingTransition={navigation.walkingTransition} navContext={navigation.navContext} walkingProgress={navigation.walkingProgress} onSkipWalking={navigation.skipWalkingTransition} nextStopData={navigation.nextStopData} hasReroute={hasReroute} galleryReroutePlan={galleryReroutePlan} rerouteApplied={rerouteApplied} onAcceptReroute={handleAcceptReroute} onDismissReroute={dismissGalleryReroute} activeTip={activeTip} onDismissTip={handleDismissTip} labels={{ hideTranscript: vl.hideTranscript, showTranscript: vl.showTranscript, stReady: vl.stReady }} t={t} />

      {/* ── Bottom controls ── */}
      <div className="px-6 pb-8 safe-area-bottom space-y-3">
        <StopNavigator visitPlan={visitPlan} currentStop={currentStop} currentStopIndex={currentStopIndex} isPlaying={isPlaying} isInterrupted={isInterrupted} isTextOnlyMode={isTextOnlyMode} walkingTransition={navigation.walkingTransition} hasPreviousStop={hasPreviousStop} parentLockActive={parentLockActive} language={language} primaryAction={primaryAction} onPreviousStop={previousStop} onSpeakCurrentStop={() => speakCurrentStop()} onOpenScan={scan.openScan} onOpenSerendipity={scan.openSerendipity} onShowHelp={() => setShowHelp(true)} onOpenMap={() => setShowMap(true)} onTogglePocketMode={togglePocketMode} onHaptic={haptic} audioDescEnabled={audioDescEnabled} onToggleAudioDesc={() => { setAudioDescEnabled(p => !p); haptic(); queueAnnouncement(!audioDescEnabled ? "Audio descriptions on." : "Audio descriptions off.", "assertive", "description"); }} onQuestion={offlineAwareQuestion} lastQAAnswer={offlineQueuedMsg || qa.displayAnswer} isKidsMode={isKidsMode} pendingFeedback={!!pacing.pendingFeedback} onRate={(r) => pacing.submitRating(r)} onDismissFeedback={() => pacing.dismissFeedback()} isCoupleMode={isCoupleMode} isFriendsMode={socialMode === "friends"} isScholarlyMode={isScholarlyMode} isSoloMode={isSoloMode} showSecondaryControls={showSecondaryControls} onShowSecondaryControls={() => setShowSecondaryControls(true)} labels={{ repeatThat: vl.repeatThat, scan: vl.scan, imLost: vl.imLost }} />

        {afterDarkSession?.socialPulseEventId && currentStop && hasUserStarted && (<SocialPulsePanel eventId={afterDarkSession.socialPulseEventId} currentStopId={currentStop.id} stopEntry={getSocialPulse(afterDarkSession.socialPulseEventId).stops.get(currentStop.id) || null} activeAttendees={getSocialPulse(afterDarkSession.socialPulseEventId).activeAttendees} trending={getSocialPulse(afterDarkSession.socialPulseEventId).trending} onReact={(type) => { if (afterDarkSession.socialPulseEventId && currentStop) recordReaction(afterDarkSession.socialPulseEventId, currentStop.id, type); }} onSubmitQuote={(quote) => { if (afterDarkSession.socialPulseEventId && currentStop) submitAttendeeQuote(afterDarkSession.socialPulseEventId, currentStop.id, quote); }} />)}

        {isCoupleMode && (<CoupleControls language={language} vl={vl} isPlaying={isPlaying} currentStop={currentStop} currentStopIndex={currentStopIndex} visitPlan={visitPlan} hasNextStop={hasNextStop} activeConvStarter={couple.activeConvStarter} setActiveConvStarter={couple.setActiveConvStarter} engagedConversations={couple.engagedConversations} setEngagedConversations={couple.setEngagedConversations} saveMoment={couple.saveMoment} justSaved={couple.justSaved} audioMode={audioMode} setAudioMode={setAudioMode} showSpeakerWarning={showSpeakerWarning} setShowSpeakerWarning={setShowSpeakerWarning} sharedWall={couple.sharedWall} showSharedWall={couple.showSharedWall} setShowSharedWall={couple.setShowSharedWall} couplePartnerName={couple.couplePartnerName} sharedFavorites={couple.sharedFavorites} jumpToStop={jumpToStop} speakCurrentStop={speakCurrentStop} copyJoinUrl={copyJoinUrl} joinLinkCopied={joinLinkCopied} museumId={museumId} showOurEvening={couple.showOurEvening} setShowOurEvening={couple.setShowOurEvening} />)}
        {isKidsMode && (<FamilyKidsControls language={language} vl={vl} isPlaying={isPlaying} walkingTransition={navigation.walkingTransition} currentStop={currentStop} currentStopIndex={currentStopIndex} speakCurrentStop={speakCurrentStop} togglePlayPause={togglePlayPause} speakText={speakText} parentLockActive={parentLockActive} setParentLockActive={setParentLockActive} parentLockTimerRef={parentLockTimerRef} showBreakMenu={showBreakMenu} setShowBreakMenu={setShowBreakMenu} showTellMeMore={showTellMeMore} setShowTellMeMore={setShowTellMeMore} />)}
        {isFieldTripMode && (<FieldTripControls language={language} fieldTripAnnouncement={fieldTripAnnouncement} setFieldTripAnnouncement={setFieldTripAnnouncement} activeQuiz={activeQuiz} setActiveQuiz={setActiveQuiz} fieldTripSessionId={fieldTripSessionId} fieldTripPaused={fieldTripPaused} />)}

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
      <SilenceMomentOverlay isActive={audio.silenceMomentActive && !isPocketMode} durationSec={currentStop?.fullSilenceDurationSec || 8} promptText={currentStop?.fullSilencePrompt} artworkImageUrl={currentStop?.imageUrl} artworkTitle={currentStop?.title} onSilenceComplete={audio.handleSilenceComplete} />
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
          <OurEveningCard souvenir={buildOurEveningSouvenir({ museumName: visitPlan.museumName || museumId, partner1Name: typeof window !== "undefined" ? sessionStorage.getItem("visitorName") || "You" : "You", partner2Name: couple.couplePartnerName || "Partner", visitDate: new Date(), durationMin: elapsedMin, stopsVisited: currentStopIndex + 1, favorites: couple.sharedFavorites, conversationStarters: couple.engagedConversations, language: language })} onClose={() => couple.setShowOurEvening(false)} onShare={() => { if (navigator.share) navigator.share({ title: `Our Evening at ${visitPlan.museumName}`, text: `We visited ${currentStopIndex + 1} stops.`, url: window.location.href }).catch(() => {}); }} />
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

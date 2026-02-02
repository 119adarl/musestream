"use client";

import React, { Suspense, useEffect, useState, useCallback, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ChevronRight,
  ChevronLeft,
  Mic,
  Camera,
  Moon,
  Pause,
  Play,
  Volume2,
  Loader2,
  AlertCircle,
  Gauge,
  X,
  RotateCcw,
  Sparkles,
  Headphones,
  Map,
  Heart,
  Trophy,
  Navigation,
  QrCode,
} from "lucide-react";
import { useTour } from "@/hooks/use-tour";
import { useSession } from "@/hooks/use-session";
import { useAudioQueue } from "@/hooks/use-audio-queue";
import { useVisitorMemory } from "@/hooks/use-visitor-memory";
import { useProactiveHelper } from "@/hooks/use-proactive-helper";
import { useRecommendations } from "@/hooks/use-recommendations";
import { useFavorites } from "@/hooks/use-favorites";
import { useVisitSummary } from "@/hooks/use-visit-summary";
import { useAdaptivePacing } from "@/hooks/use-adaptive-pacing";
import { useChoiceMoments } from "@/hooks/use-choice-moments";
import { ChoiceMomentCard } from "@/components/choice-moment";
import { RecommendationHint, RecommendationsPanel } from "@/components/recommendations-panel";
import { VisitSummaryCard, FavoritesList } from "@/components/visit-summary-card";
import type { TourContext } from "@/lib/proactive-helper";
import { ShareableCard } from "@/components/shareable-card";
import { determineMuseumPersonality, extractMemorableFacts, type VisitSummary } from "@/lib/museum-personality";
import { generateTourEnding, formatTourEnding, type TourEndingData } from "@/lib/tour-ending";
import { ConnectivityIndicator } from "@/components/connectivity-indicator";
import { HighContrastToggle } from "@/components/high-contrast-toggle";
import { cacheVisitPlan, precacheUpcomingStops, areLiveFeaturesAvailable } from "@/lib/connectivity";
import { detectOffRoute, generateReorientationMessage, formatReorientationMessage } from "@/lib/off-route";
import { SpeakingAvatar } from "@/components/speaking-avatar";
import { ProvenanceBadge } from "@/components/provenance-badge";
import { ScanButton } from "@/components/scan-button";
import { QAButton } from "@/components/qa-button";
import { useI18n, formatTranslation } from "@/lib/i18n/context";
import { LanguageSelector } from "@/components/language-selector";
import type { VoicePacing } from "@/lib/voice-config";
import type { VisitPlan } from "@/types/tour";
import { useKeyboardNavigation } from "@/hooks/use-keyboard-navigation";
import { cn } from "@/lib/utils";
import { LiveCaptions, CaptionToggleButton } from "@/components/live-captions";
import { AccessibilitySettingsPanel } from "@/components/accessibility-settings";
import { useAccessibility } from "@/lib/accessibility/context";
import { generateAudioDescription } from "@/lib/accessibility/audio-descriptions";
import { useNavigation } from "@/hooks/use-navigation";
// NOTE: Old MuseumMap disabled - was unreliable. Using PocketNavigation + FloorplanMap instead.
// import { MuseumMap, MapButton } from "@/components/museum-map";
import { PocketNavigation, CompactNavigation } from "@/components/pocket-navigation";
import { FloorplanMap, CompactMapPreview, type FloorplanData, type StopPin } from "@/components/floorplan-map";
import { QrAnchorScanner, LocationIndicator, type AnchorLocation, type DirectionToStop } from "@/components/qr-anchor-scanner";
import { StepByStepDirections, CompactRouteSummary, type RouteStep } from "@/components/step-by-step-directions";
import { TTSInfoBanner } from "@/components/tts-info-banner";
import { TourPreview } from "@/components/tour-preview";

const PACING_LABELS: Record<VoicePacing, { label: string }> = {
  calm: { label: "Calm" },
  normal: { label: "Normal" },
  fast: { label: "Fast" },
  noisy: { label: "Clear" }, // "Clear" is more user-friendly than "Noisy"
};

function ErrorState({ message, onRetry, onBack }: { message: string; onRetry: () => void; onBack: () => void }) {
  const { t } = useI18n();
  return (
    <div className="min-h-dvh bg-background flex flex-col items-center justify-center p-8">
      <AlertCircle className="w-12 h-12 text-destructive mb-4" />
      <h2 className="font-serif text-2xl text-foreground mb-2">
        {t.errors.somethingWentWrong}
      </h2>
      <p className="text-muted-foreground text-center mb-6 max-w-xs">{message}</p>
      <div className="flex gap-3">
        <Button onClick={onBack} variant="outline">
          {t.common.back}
        </Button>
        <Button onClick={onRetry}>
          {t.errors.tryAgain}
        </Button>
      </div>
    </div>
  );
}

/**
 * Pocket Mode - dims the screen while audio continues
 * Perfect for putting phone in pocket or bag while walking between stops
 */
function PocketMode({ onExit }: { onExit: () => void }) {
  return (
    <div
      className="min-h-dvh bg-black flex flex-col items-center justify-center p-8 cursor-pointer"
      onClick={onExit}
    >
      <motion.div
        animate={{ scale: [1, 1.05, 1] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        className="text-center"
      >
        <motion.div
          animate={{ opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          <Volume2 className="w-20 h-20 text-[var(--terracotta)] mx-auto mb-8" />
        </motion.div>
        <p className="text-white/80 text-xl font-medium mb-2">Pocket Mode</p>
        <p className="text-white/50 text-base mb-6">
          Audio continues • Screen stays dim
        </p>
        <p className="text-white/30 text-sm">Tap anywhere to return</p>
      </motion.div>
    </div>
  );
}

function PacingSelector({
  currentPacing,
  onPacingChange,
}: {
  currentPacing: VoicePacing;
  onPacingChange: (pacing: VoicePacing) => void;
}) {
  const pacingOptions: VoicePacing[] = ["calm", "normal", "fast", "noisy"];

  return (
    <div className="flex items-center gap-2">
      <Gauge className="w-4 h-4 text-muted-foreground" />
      <div className="flex rounded-lg bg-muted p-1">
        {pacingOptions.map((p) => (
          <button
            key={p}
            onClick={() => onPacingChange(p)}
            className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
              currentPacing === p
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {PACING_LABELS[p].label}
          </button>
        ))}
      </div>
    </div>
  );
}

function VisitContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t, language } = useI18n();
  const museumId = searchParams.get("museum") || "";
  const autoplay = searchParams.get("autoplay") === "true"; // Quick-start mode
  
  // Session management
  const {
    session,
    loading: sessionLoading,
    updateStopIndex,
    completeSession,
    abandonSession,
  } = useSession();
  
  // Load visit plan from session storage (for fresh navigations from /start)
  const [initialPlan, setInitialPlan] = useState<VisitPlan | null>(null);
  const [initialStopIndex, setInitialStopIndex] = useState(0);
  const [initialSessionId, setInitialSessionId] = useState<string | null>(null);
  const [planLoaded, setPlanLoaded] = useState(false);

  // Handle stop index changes for session persistence
  const handleStopIndexChange = useCallback((index: number) => {
    updateStopIndex(index);
  }, [updateStopIndex]);

  // Visitor memory for behavior tracking
  const {
    trackBehavior,
    startLingerTracking,
    stopLingerTracking,
    emotionalContext,
    trackSkipForEmotion,
    trackQuestionForEmotion,
    trackLingerForEmotion,
    updateEmotionalSignals,
  } = useVisitorMemory();

  // Proactive helper for practical suggestions
  const proactiveHelper = useProactiveHelper();
  const tourStartTimeRef = useRef<number>(0); // Will be initialized when tour starts
  const lastBreakTimeRef = useRef<number>(0); // Will be initialized when tour starts
  const stopStartTimesRef = useRef<number[]>([]);

  useEffect(() => {
    if (sessionLoading) return;

    // First, check if we have a session from the database
    if (session && session.visitPlan.museumId === museumId) {
      setInitialPlan(session.visitPlan);
      setInitialStopIndex(session.currentStopIndex);
      setInitialSessionId(session.id);
      setPlanLoaded(true);
      return;
    }

    // Otherwise, try to load plan from session storage (set by /start page)
    if (typeof window !== "undefined") {
      const storedPlan = sessionStorage.getItem("visitPlan");
      const storedSessionId = sessionStorage.getItem("sessionId");
      
      if (storedPlan) {
        try {
          const plan = JSON.parse(storedPlan) as VisitPlan;
          // Verify it's for the right museum
          if (plan.museumId === museumId) {
            setInitialPlan(plan);
            setInitialSessionId(storedSessionId);
            // Clear it so it's not reused on refresh
            sessionStorage.removeItem("visitPlan");
            sessionStorage.removeItem("sessionId");
          }
        } catch {
          // Invalid JSON, ignore
        }
      }
      setPlanLoaded(true);
    }
  }, [museumId, session, sessionLoading]);

  const {
    state,
    visitPlan,
    currentStopIndex,
    currentStop,
    error,
    pacing,
    currentChunkIndex,
    totalChunks,
    conversationHistory,
    isInterrupted,
    ttsProviderInfo,
    generateTour,
    loadPlan,
    nextStop,
    previousStop,
    togglePlayPause,
    speakCurrentStop,
    speakText,
    interruptForQuestion,
    resumeAfterQuestion,
    setPacing,
  } = useTour({ 
    initialPlan, 
    initialStopIndex,
    autoStart: false, // Disabled - browser requires user gesture for speech
    sessionId: initialSessionId,
    onStopIndexChange: handleStopIndexChange,
    emotionalState: emotionalContext?.state || null,
  });
  
  // Track if user has initiated the tour with a gesture (required for speech)
  const [hasUserStarted, setHasUserStarted] = useState(false);
  
  // Auto-start tour when autoplay=true (quick-start mode)
  useEffect(() => {
    if (autoplay && !hasUserStarted && visitPlan && state === "ready" && !isLoading) {
      console.log("[Visit] Autoplay mode - starting tour immediately");
      setHasUserStarted(true);
      // Start speaking immediately
      setTimeout(() => {
        speakCurrentStop();
      }, 100);
    }
  }, [autoplay, hasUserStarted, visitPlan, state, isLoading]);
  
  // Personalized recommendations based on interests
  const {
    recommendations,
    miniTour,
    profile: interestProfile,
    topInterests,
    trackStopView,
    trackQuestion: trackQuestionForRecs,
    trackSkip: trackSkipForRecs,
    trackFavorite,
  } = useRecommendations(visitPlan, currentStopIndex, language);
  
  // Museum navigation and wayfinding
  const {
    layout: museumLayout,
    position: visitorPosition,
    stopPositions,
    currentStopPosition,
    nextStopPosition,
    currentFloor,
    floors,
    directionsToNext,
    updateFromQR,
    updateManually,
    centerOnCurrentStop,
    setCurrentFloor,
    speakDirections,
  } = useNavigation({
    visitPlan,
    currentStopIndex,
    language,
    onDirectionsGenerated: (directions) => {
      // Optional: could auto-speak directions when they change
      console.log("[Navigation] Directions updated:", directions);
    },
  });
  
  // Navigation (pocket nav + floorplan map + QR anchors + routing)
  const [showNavigation, setShowNavigation] = useState(false);
  const [showFloorplanMap, setShowFloorplanMap] = useState(false);
  const [showQrScanner, setShowQrScanner] = useState(false);
  const [showStepByStep, setShowStepByStep] = useState(false);
  const [floorplans, setFloorplans] = useState<FloorplanData[]>([]);
  const [currentAnchor, setCurrentAnchor] = useState<AnchorLocation | null>(null);
  const [anchorDirections, setAnchorDirections] = useState<DirectionToStop[]>([]);
  const [calculatedRoute, setCalculatedRoute] = useState<{
    route: RouteStep[];
    totalTimeSeconds: number;
    toLocationName: string;
    hasRoutingData: boolean;
  } | null>(null);
  const [showRecommendations, setShowRecommendations] = useState(false);
  const [currentRecommendationHint, setCurrentRecommendationHint] = useState<typeof recommendations[0] | null>(null);
  
  // Favorites system
  const { 
    favorites, 
    isFavorite, 
    toggle: toggleFavoriteStop, 
    remove: removeFavorite 
  } = useFavorites();
  
  // Visit summary for post-tour engagement
  const {
    summary: visitSummaryData,
    trackStopTime: trackStopTimeForSummary,
    trackQuestion: trackQuestionForSummary,
    markFavorite: markFavoriteForSummary,
    finalize: finalizeVisitSummary,
    isFinalized: isSummaryFinalized,
  } = useVisitSummary({
    visitPlan,
    language,
    topInterests: topInterests.map((i) => i.key),
  });
  
  const [showVisitSummary, setShowVisitSummary] = useState(false);
  const [showFavorites, setShowFavorites] = useState(false);
  
  // Adaptive pacing - adjusts based on visitor behavior
  const {
    pacingMode,
    recordStop: recordStopForPacing,
    recordQuestionAsked: recordQuestionForPacing,
    getAcknowledgment: getPacingAcknowledgment,
    adjustContent: adjustContentForPacing,
    shouldDoCheckIn,
    getCheckInPhrase,
    lastSignal: lastBehaviorSignal,
  } = useAdaptivePacing({
    language,
    onPacingChange: (mode) => {
      console.log("[AdaptivePacing] Mode changed to:", mode);
    },
    onAcknowledgment: (text) => {
      // Speak the acknowledgment when pacing changes
      speakText(text);
    },
  });
  
  // Choice moments - occasional meaningful forks
  const {
    pendingChoice,
    checkForChoice,
    selectOption,
    getSpokenPrompt,
    dismissChoice,
    choicesMade,
  } = useChoiceMoments({
    language,
    tourVibe: "highlights", // Could come from tour preferences
    totalStops: visitPlan?.stops.length || 10,
    maxChoices: 2,
    onChoiceMade: (choice, option, acknowledgment) => {
      console.log("[ChoiceMoments] Choice made:", choice.id, "->", option.id);
      // Speak the acknowledgment
      speakText(acknowledgment);
    },
  });

  // Load initial plan if we got one from storage or session
  useEffect(() => {
    if (initialPlan && !visitPlan) {
      loadPlan(initialPlan, initialStopIndex);
      // Initialize tour start time when plan is loaded
      tourStartTimeRef.current = Date.now();
      lastBreakTimeRef.current = Date.now();
      // Cache the visit plan for offline access
      cacheVisitPlan(initialPlan);
      // Pre-cache upcoming stops
      precacheUpcomingStops(initialPlan, initialStopIndex);
    }
  }, [initialPlan, initialStopIndex, visitPlan, loadPlan]);
  
  // Fetch floorplans for the museum
  useEffect(() => {
    if (!museumId) return;
    
    const fetchFloorplans = async () => {
      try {
        const response = await fetch(`/api/museum/floorplan?museumId=${encodeURIComponent(museumId)}`);
        if (response.ok) {
          const data = await response.json();
          if (data.success && data.floorplans) {
            setFloorplans(data.floorplans);
          }
        }
      } catch (error) {
        console.warn("[Visit] Failed to fetch floorplans:", error);
      }
    };
    
    fetchFloorplans();
  }, [museumId]);
  
  // Pre-cache upcoming stops when stop changes
  useEffect(() => {
    if (visitPlan && currentStopIndex >= 0) {
      precacheUpcomingStops(visitPlan, currentStopIndex);
    }
  }, [visitPlan, currentStopIndex]);
  
  // Check for choice moments when stop changes
  useEffect(() => {
    if (visitPlan && currentStopIndex >= 0 && state === "ready") {
      const choice = checkForChoice(currentStopIndex);
      if (choice) {
        // Pause and present choice
        const prompt = getSpokenPrompt();
        if (prompt) {
          speakText(prompt);
        }
      }
    }
  }, [visitPlan, currentStopIndex, state, checkForChoice, getSpokenPrompt, speakText]);

  // Initialize tour start time when tour begins
  useEffect(() => {
    if (visitPlan && (state === "speaking" || state === "ready") && tourStartTimeRef.current === 0) {
      tourStartTimeRef.current = Date.now();
      lastBreakTimeRef.current = Date.now();
    }
  }, [visitPlan, state]);

  // Track behavior: start lingering timer when stop changes
  const stopStartTimeRef = useRef<number>(Date.now());
  
  useEffect(() => {
    if (currentStop && initialSessionId) {
      // Calculate linger time for previous stop
      if (currentStopIndex > 0) {
        const prevStop = visitPlan?.stops[currentStopIndex - 1];
        if (prevStop) {
          stopLingerTracking(prevStop.id);
          const lingerDuration = Math.floor((Date.now() - stopStartTimeRef.current) / 1000);
          trackLingerForEmotion(lingerDuration);
          stopStartTimesRef.current.push(lingerDuration);
          // Keep only last 10 stop times
          if (stopStartTimesRef.current.length > 10) {
            stopStartTimesRef.current.shift();
          }
        }
      }

      // Start tracking current stop
      stopStartTimeRef.current = Date.now();
      startLingerTracking(currentStop.id, initialSessionId);
    }

    return () => {
      if (currentStop) {
        stopLingerTracking(currentStop.id);
        const lingerDuration = Math.floor((Date.now() - stopStartTimeRef.current) / 1000);
        trackLingerForEmotion(lingerDuration);
        // Track for recommendations
        trackStopView(currentStop, lingerDuration);
      }
    };
  }, [currentStop, currentStopIndex, initialSessionId, visitPlan, startLingerTracking, stopLingerTracking, trackLingerForEmotion, trackStopView]);
  
  // Show recommendation hint periodically (every 3rd stop)
  useEffect(() => {
    if (currentStopIndex > 0 && currentStopIndex % 3 === 0 && recommendations.length > 0) {
      // Show a recommendation hint after viewing 3 stops
      const topRec = recommendations[0];
      if (topRec && topRec.score > 0.3) {
        setCurrentRecommendationHint(topRec);
        // Auto-dismiss after 15 seconds
        const timer = setTimeout(() => {
          setCurrentRecommendationHint(null);
        }, 15000);
        return () => clearTimeout(timer);
      }
    }
  }, [currentStopIndex, recommendations]);

  // Generate tour if we don't have a plan and none was provided
  useEffect(() => {
    if (planLoaded && !initialPlan && museumId && state === "idle") {
      generateTour(museumId);
    }
  }, [planLoaded, initialPlan, museumId, state, generateTour]);

  const [pocketMode, setPocketMode] = useState(false);
  
  // Accessibility settings
  const { settings: a11ySettings, announce } = useAccessibility();
  const [currentSpokenText, setCurrentSpokenText] = useState("");
  
  // Track spoken text for captions
  useEffect(() => {
    if (currentStop && state === "speaking") {
      // Build caption text based on what's being spoken
      const captionText = a11ySettings.audioDescriptions && currentStop
        ? generateAudioDescription(currentStop, "standard", language)
        : currentStop?.contextSpoken || currentStop?.shortSpokenText || currentStop?.title || "";
      setCurrentSpokenText(captionText);
    }
  }, [currentStop, state, language, a11ySettings.audioDescriptions]);

  // Track visit data for summary
  const [showShareCard, setShowShareCard] = useState(false);
  const [visitSummary, setVisitSummary] = useState<VisitSummary | null>(null);
  const questionsAskedRef = useRef<number>(0);
  const topicsExploredRef = useRef<Set<string>>(new Set());

  // Track questions asked
  useEffect(() => {
    if (conversationHistory.length > 0) {
      const userMessages = conversationHistory.filter((m) => m.role === "user");
      questionsAskedRef.current = userMessages.length;
    }
  }, [conversationHistory]);

  // Track topics explored from current stop
  useEffect(() => {
    if (currentStop) {
      // Extract topics from stop (simple keyword matching)
      const stopText = `${currentStop.title} ${currentStop.sectionHint}`.toLowerCase();
      const topicKeywords: Record<string, string> = {
        "ancient history": "ancient history",
        "impressionism": "impressionism",
        "modern art": "modern art",
        "sculpture": "sculpture",
        "painting": "painting",
      };

      for (const [topic, keyword] of Object.entries(topicKeywords)) {
        if (stopText.includes(keyword)) {
          topicsExploredRef.current.add(topic);
        }
      }
    }
  }, [currentStop]);

  // Check for off-route and offer gentle re-orientation
  useEffect(() => {
    if (!currentStop || !visitPlan || state !== "ready") return;
    
    // In a real implementation, you'd use location services or QR code scanning
    // For now, we'll check if user scanned a different section
    // This would be triggered by the scan button matching a different section
    
    // Check connectivity and warn if live features unavailable
    if (!areLiveFeaturesAvailable() && state === "ready") {
      // This would show a subtle warning, but we'll handle it via ConnectivityIndicator
    }
  }, [currentStop, visitPlan, state]);

  // Handle back navigation
  const handleBack = useCallback(() => {
    // Pause the session when leaving
    abandonSession();
    router.push("/start");
  }, [abandonSession, router]);

  // Handle tour completion and track skip behavior
  const handleNextStop = useCallback(() => {
    if (!visitPlan) return;
    
    // Track for adaptive pacing (before moving to next stop)
    if (currentStop) {
      const allocatedTimeSeconds = currentStop.durationMin * 60;
      // Record the stop for pacing analysis (askedQuestion will be tracked separately)
      recordStopForPacing(allocatedTimeSeconds, false);
    }
    
    // Track skip behavior if user didn't spend much time at current stop
    if (currentStop && initialSessionId && currentStopIndex < visitPlan.stops.length - 1) {
      trackBehavior(
        {
          type: "skip",
          stopId: currentStop.id,
        },
        initialSessionId
      );
      
      // Track for emotional awareness
      trackSkipForEmotion();
      updateEmotionalSignals({ stopsVisited: currentStopIndex + 1 });
    }
    
    if (currentStopIndex >= visitPlan.stops.length - 1) {
      // Complete the tour and generate summary
      completeSession();
      
      // Generate visit summary
      const tourStart = tourStartTimeRef.current || Date.now();
      const tourDuration = Math.floor((Date.now() - tourStart) / 1000 / 60);
      const averageStopTime = stopStartTimesRef.current.length > 0
        ? stopStartTimesRef.current.reduce((a, b) => a + b, 0) / stopStartTimesRef.current.length
        : 60;

      const personality = determineMuseumPersonality(
        tourDuration,
        currentStopIndex + 1,
        averageStopTime,
        questionsAskedRef.current,
        Array.from(topicsExploredRef.current),
        language
      );

      const memorableFacts = extractMemorableFacts(
        Array.from(topicsExploredRef.current),
        questionsAskedRef.current,
        visitPlan.museumName,
        language
      );

      const summary: VisitSummary = {
        museumName: visitPlan.museumName,
        duration: tourDuration,
        stopsVisited: currentStopIndex + 1,
        totalStops: visitPlan.stops.length,
        averageStopTime,
        questionsAsked: questionsAskedRef.current,
        topicsExplored: Array.from(topicsExploredRef.current),
        personality,
        memorableFacts,
        language,
      };

      // Generate and speak tour ending
      const endingData: TourEndingData = {
        museumName: visitPlan.museumName,
        stopsVisited: currentStopIndex + 1,
        totalStops: visitPlan.stops.length,
        topicsExplored: Array.from(topicsExploredRef.current),
        questionsAsked: questionsAskedRef.current,
        duration: tourDuration,
        language,
        socialMode: "solo", // Default, could be stored in visit plan in future
      };

      const ending = generateTourEnding(endingData);
      const endingScript = formatTourEnding(ending, language);
      
      // Speak the ending
      setTimeout(() => {
        speakText(endingScript);
      }, 1000); // Small delay after completion

      setVisitSummary(summary);
      setShowShareCard(true);
      
      // Also generate the new visit summary for post-tour engagement
      try {
        finalizeVisitSummary(currentStopIndex + 1, tourDuration);
        // Show the new summary card after a delay
        setTimeout(() => {
          setShowVisitSummary(true);
        }, 5000); // Show after tour ending speech
      } catch (e) {
        console.debug("[VisitSummary] Could not finalize:", e);
      }
    } else {
      nextStop();
    }
  }, [visitPlan, currentStopIndex, currentStop, initialSessionId, nextStop, completeSession, trackBehavior, trackSkipForEmotion, updateEmotionalSignals, language, tourStartTimeRef, stopStartTimesRef, finalizeVisitSummary, speakText]);

  // Keyboard navigation shortcuts
  useKeyboardNavigation({
    " ": () => {
      // Spacebar: Play/Pause
      if (visitPlan && currentStop && (state === "ready" || state === "paused" || state === "speaking")) {
        togglePlayPause();
      }
    },
    arrowright: () => {
      // Right arrow: Next stop
      if (visitPlan && currentStopIndex < visitPlan.stops.length - 1) {
        handleNextStop();
      }
    },
    arrowleft: () => {
      // Left arrow: Previous stop
      if (visitPlan && currentStopIndex > 0) {
        previousStop();
      }
    },
    escape: () => {
      // Escape: Exit tour or close navigation
      if (showNavigation) {
        setShowNavigation(false);
      } else {
        handleBack();
      }
    },
    n: () => {
      // N: Toggle navigation panel
      setShowNavigation((prev) => !prev);
    },
    d: () => {
      // D: Speak directions
      if (directionsToNext) {
        speakText(directionsToNext);
      }
    },
  });

  // Computed state (must be before hooks that use them)
  const isPlaying = state === "speaking";
  const isReady = state === "ready" || state === "paused";
  const isLoading = state === "generating" || state === "idle" || sessionLoading;
  const hasNextStop = visitPlan && currentStopIndex < visitPlan.stops.length - 1;
  const hasPreviousStop = currentStopIndex > 0;
  
  // Convert visit plan stops to StopPin format for floorplan map
  const stopPins: StopPin[] = React.useMemo(() => {
    if (!visitPlan?.stops) return [];
    
    return visitPlan.stops
      .filter((stop) => {
        // Only include stops that have pin coordinates
        // For now, extract floor from sectionHint or use default
        return true; // Include all stops, pins without coords will be filtered in component
      })
      .map((stop, index) => {
        // Extract floor from sectionHint (e.g., "Floor 2, Gallery 205")
        const floorMatch = stop.sectionHint.match(/floor\s*(\d+|ground|basement)/i);
        const floor = floorMatch ? floorMatch[1] : "1";
        
        // For now, use placeholder coordinates if not set
        // In production, these come from VisitPlanStop.pinX/pinY
        const pinX = (stop as unknown as { pinX?: number }).pinX ?? (0.2 + (index * 0.1) % 0.6);
        const pinY = (stop as unknown as { pinY?: number }).pinY ?? (0.3 + (index * 0.08) % 0.4);
        const pinFloor = (stop as unknown as { pinFloor?: string }).pinFloor ?? floor;
        
        return {
          id: stop.id,
          order: stop.order,
          title: stop.title,
          sectionHint: stop.sectionHint,
          floor: pinFloor,
          pinX,
          pinY,
          isCurrentStop: index === currentStopIndex,
          isVisited: index < currentStopIndex,
          isUpcoming: index > currentStopIndex,
        };
      });
  }, [visitPlan?.stops, currentStopIndex]);

  // Auto-resume after Q&A if interrupted and answer is complete
  useEffect(() => {
    if (isInterrupted && state === "ready" && !isPlaying && conversationHistory.length > 0) {
      // Check if the last message was from the assistant (answer complete)
      const lastMessage = conversationHistory[conversationHistory.length - 1];
      if (lastMessage.role === "assistant") {
        // User finished asking, auto-resume tour after a brief pause
        const timer = setTimeout(() => {
          resumeAfterQuestion();
        }, 2000); // 2 second pause after answer before resuming
        
        return () => clearTimeout(timer);
      }
    }
  }, [isInterrupted, state, isPlaying, conversationHistory, resumeAfterQuestion]);

  // Check for proactive suggestions when stop completes (with debounce)
  useEffect(() => {
    if (!visitPlan || !currentStop || state !== "ready" || isPlaying) {
      return;
    }

    // Only check after a brief delay to avoid checking too frequently
    const timer = setTimeout(() => {
      // Skip if tour hasn't started yet
      if (tourStartTimeRef.current === 0) {
        return;
      }

      // Calculate tour context
      const tourDuration = Math.floor((Date.now() - tourStartTimeRef.current) / 1000);
      const averageStopTime = stopStartTimesRef.current.length > 0
        ? stopStartTimesRef.current.reduce((a, b) => a + b, 0) / stopStartTimesRef.current.length
        : 60;
      const timeSinceLastBreak = Math.floor((Date.now() - lastBreakTimeRef.current) / 1000);

      const tourContext: TourContext = {
        tourDuration,
        stopsVisited: currentStopIndex + 1,
        averageStopTime,
        timeSinceLastBreak,
        currentStopIndex,
        totalStops: visitPlan.stops.length,
        seemsTired: emotionalContext?.state === "tired",
        seemsRushed: emotionalContext?.state === "bored",
      };

      // Check for suggestion
      const suggestion = proactiveHelper.checkForSuggestion(tourContext, (text) => {
        // Speak the suggestion naturally
        speakText(text);
      });

      if (suggestion) {
        // Update break time if it's a break-related suggestion
        if (suggestion.type === "bathroom" || suggestion.type === "rest" || suggestion.type === "cafe") {
          lastBreakTimeRef.current = Date.now();
        }
        proactiveHelper.markSuggestionShown();
      }
    }, 3000); // Wait 3 seconds after stop completes before checking

    return () => clearTimeout(timer);
  }, [currentStopIndex, state, isPlaying, visitPlan, currentStop, emotionalContext, proactiveHelper, speakText]);

  // Handle error state (after all hooks)
  if (state === "error") {
    return (
      <ErrorState
        message={error || "Failed to generate tour"}
        onRetry={() => generateTour(museumId)}
        onBack={handleBack}
      />
    );
  }

  return (
    <main className="min-h-dvh bg-background flex flex-col">
      {/* Pocket mode overlay - dims screen, audio continues */}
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
              themeName={
                // Extract theme from narrative if available
                visitPlan.stops[0]?.narrative?.whyThisStopMatters?.includes("human") 
                  ? "What It Means to Be Human"
                  : visitPlan.stops[0]?.narrative?.whyThisStopMatters?.includes("power")
                  ? "Power and Resistance"
                  : visitPlan.stops[0]?.narrative?.whyThisStopMatters?.includes("beauty")
                  ? "Beauty and Truth"
                  : undefined
              }
              onStartTour={() => {
                setHasUserStarted(true);
                // Small delay then start speaking
                setTimeout(() => {
                  speakCurrentStop();
                }, 300);
              }}
              onRegenerate={async () => {
                // Regenerate tour with different stops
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
              <Loader2 className="w-12 h-12 text-[var(--terracotta)]" />
            </motion.div>
            <h2 className="font-serif text-2xl text-foreground mb-2">
              {sessionLoading ? t.session.loading : t.tour.preparing}
            </h2>
            <p className="text-muted-foreground text-center max-w-xs">
              {sessionLoading ? t.session.restoring : t.common.loading}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header with current stop */}
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="px-6 pt-10 pb-4 safe-area-top"
      >
        {/* Exit button and accessibility controls */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <button
              onClick={handleBack}
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
              aria-label={t.visit.exit}
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span className="sr-only md:not-sr-only">{t.visit.exit}</span>
            </button>
            <LanguageSelector size="sm" variant="dropdown" />
          </div>
          <div className="flex items-center gap-1">
            {/* Caption toggle */}
            <CaptionToggleButton
              isEnabled={a11ySettings.showCaptions}
              onToggle={() => {
                const newValue = !a11ySettings.showCaptions;
                // This would need to be passed to the context
                announce(newValue ? "Captions enabled" : "Captions disabled");
              }}
            />
            {/* Accessibility settings */}
            <AccessibilitySettingsPanel />
            {visitPlan && (
              <p className="text-xs text-muted-foreground ml-2">
                ~{visitPlan.estimatedDurationMin} {t.visit.minutes}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 mb-1">
          <p className="text-sm font-medium text-[var(--sage)] tracking-wide uppercase">
            {t.visit.stop} {currentStop?.order ?? "-"} {t.visit.of} {visitPlan?.stops.length ?? "-"}
          </p>
        </div>
        <h1 className="font-serif text-3xl font-normal text-foreground tracking-tight">
          {currentStop?.title ?? "Loading..."}
        </h1>
        <div className="flex items-center gap-2 mt-1">
          <p className="text-xs text-muted-foreground">
            {currentStop?.sectionHint ?? ""}
          </p>
          {currentStop?.provenanceInfo && (
            <ProvenanceBadge 
              provenanceInfo={currentStop.provenanceInfo}
              size="sm"
            />
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">
          {visitPlan?.museumName ?? ""}
        </p>
      </motion.header>

      {/* Audio visualization / Now playing card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.1 }}
        className="px-6 mb-4"
      >
        <Card className="bg-card border-border overflow-hidden">
          <CardContent className="p-6">
            {/* Walking instruction with compact navigation */}
            {(currentStop?.walkingInstruction || directionsToNext) && (
              <div className="mb-4 pb-4 border-b border-border">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-medium text-[var(--sage)] uppercase">
                    {t.visit.walkingDirection}
                  </p>
                  <button
                    onClick={() => setShowNavigation(true)}
                    className="text-xs text-[var(--sage)] hover:underline flex items-center gap-1"
                  >
                    <Navigation className="w-3 h-3" />
                    {language === "he" ? "ניווט" : language === "es" ? "Navegación" : "Navigation"}
                  </button>
                </div>
                <p className="text-sm text-foreground mb-3">
                  {directionsToNext || currentStop?.walkingInstruction || ""}
                </p>
                
                {/* Location indicator from QR scan */}
                {currentAnchor && (
                  <div className="mb-3 space-y-2">
                    <LocationIndicator
                      anchor={currentAnchor}
                      nextDirection={anchorDirections.find((d, i) => i >= currentStopIndex)}
                      onRescan={() => setShowQrScanner(true)}
                      onSpeakDirections={() => {
                        const dir = anchorDirections.find((d, i) => i >= currentStopIndex);
                        if (dir) {
                          speakText(`You are near ${currentAnchor.locationName}. ${dir.direction}`);
                        }
                      }}
                      language={language as "en" | "es" | "he"}
                    />
                    
                    {/* Route summary (if anchor graph routing available) */}
                    {calculatedRoute && calculatedRoute.route.length > 0 && (
                      <CompactRouteSummary
                        stepCount={calculatedRoute.route.length}
                        totalTimeSeconds={calculatedRoute.totalTimeSeconds}
                        toLocationName={calculatedRoute.toLocationName}
                        onExpand={() => setShowStepByStep(true)}
                        onSpeak={() => {
                          const steps = calculatedRoute.route.map((s, i) => 
                            `${i === 0 ? "First" : i === calculatedRoute.route.length - 1 ? "Finally" : "Then"}, ${s.direction}`
                          ).join(". ");
                          speakText(`Here's how to get there. ${steps}.`);
                        }}
                        language={language as "en" | "es" | "he"}
                      />
                    )}
                  </div>
                )}
                
                {/* Compact navigation bar or map preview */}
                {floorplans.length > 0 ? (
                  <CompactMapPreview
                    floorplans={floorplans}
                    stops={stopPins}
                    currentStopIndex={currentStopIndex}
                    onExpand={() => setShowFloorplanMap(true)}
                    language={language as "en" | "es" | "he"}
                  />
                ) : (
                  <CompactNavigation
                    sectionHint={currentStop.sectionHint}
                    onRepeatDirections={() => {
                      const directions = currentStop.walkingInstruction || directionsToNext;
                      if (directions) {
                        speakText(directions);
                      }
                    }}
                    onImLost={() => setShowNavigation(true)}
                    language={language as "en" | "es" | "he"}
                  />
                )}
              </div>
            )}

            <div className="flex items-start gap-4">
              {/* Speaking Avatar with pacing indicator */}
              <div className="relative">
                <SpeakingAvatar 
                  isSpeaking={isPlaying} 
                  size="md"
                  progress={currentChunkIndex / Math.max(totalChunks, 1)}
                />
                {/* Pacing mode indicator */}
                {pacingMode !== "normal" && (
                  <div className={cn(
                    "absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium",
                    pacingMode === "condensed" && "bg-amber-100 text-amber-700",
                    pacingMode === "expanded" && "bg-emerald-100 text-emerald-700",
                    pacingMode === "conversational" && "bg-blue-100 text-blue-700"
                  )}>
                    {pacingMode === "condensed" && "⚡"}
                    {pacingMode === "expanded" && "📖"}
                    {pacingMode === "conversational" && "💬"}
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {currentStop?.shortSpokenText ?? "Preparing your tour..."}
                </p>
              </div>
              
              {/* Favorite button */}
              {currentStop && visitPlan && (
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    const nowFavorite = toggleFavoriteStop(currentStop, visitPlan.museumId, visitPlan.museumName);
                    if (nowFavorite) {
                      markFavoriteForSummary(currentStop.id);
                    }
                  }}
                  className={cn(
                    "p-2 rounded-full transition-colors",
                    isFavorite(currentStop.id, visitPlan.museumId)
                      ? "bg-rose-100 text-rose-500"
                      : "bg-muted text-muted-foreground hover:text-rose-400"
                  )}
                  aria-label={isFavorite(currentStop.id, visitPlan.museumId) ? "Remove from favorites" : "Add to favorites"}
                >
                  <Heart 
                    className={cn(
                      "w-5 h-5 transition-all",
                      isFavorite(currentStop.id, visitPlan.museumId) && "fill-rose-500"
                    )} 
                  />
                </motion.button>
              )}
            </div>

            {/* Chunk progress indicator */}
            {isPlaying && totalChunks > 1 && (
              <div className="mt-4 flex justify-center gap-1">
                {[...Array(totalChunks)].map((_, i) => (
                  <div
                    key={i}
                    className={`w-2 h-2 rounded-full transition-colors ${
                      i <= currentChunkIndex
                        ? "bg-[var(--terracotta)]"
                        : "bg-border"
                    }`}
                  />
                ))}
              </div>
            )}

            {/* Playback control */}
            <div className="flex items-center justify-center mt-6 gap-4">
              {/* Replay button */}
              {isReady && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={speakCurrentStop}
                  className="text-muted-foreground"
                >
                  <RotateCcw className="w-4 h-4 mr-1" />
                  {t.visit.replay}
                </Button>
              )}

              {/* Scan button */}
              {visitPlan && (
                <ScanButton
                  museumId={visitPlan.museumId}
                  visitPlanId={visitPlan.id}
                  onMatchSelect={async (match) => {
                    // Stop any current speech
                    if (typeof window !== "undefined" && window.speechSynthesis) {
                      window.speechSynthesis.cancel();
                    }
                    // Use the tour's TTS system to speak the match
                    await speakText(match.description);
                  }}
                  disabled={!visitPlan}
                />
              )}

              {/* Play/Pause */}
              <Button
                variant="outline"
                size="icon"
                className="w-14 h-14 rounded-full border-2 border-[var(--terracotta)]/30 hover:bg-[var(--terracotta)]/10"
                onClick={togglePlayPause}
                disabled={!currentStop}
                aria-label={isPlaying ? "Pause tour (Space)" : "Play tour (Space)"}
                title={isPlaying ? "Pause (Space)" : "Play (Space)"}
              >
                <AnimatePresence mode="wait">
                  {isPlaying ? (
                    <motion.div
                      key="pause"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                    >
                      <Pause className="w-6 h-6 text-[var(--terracotta)]" />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="play"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      exit={{ scale: 0 }}
                    >
                      <Play className="w-6 h-6 text-[var(--terracotta)] ml-0.5" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </Button>
            </div>

            {/* Pacing control + Duration info */}
            <div className="mt-4 flex items-center justify-between">
              <PacingSelector currentPacing={pacing} onPacingChange={setPacing} />
              {currentStop && (
                <p className="text-xs text-muted-foreground">
                  ~{currentStop.durationMin} min
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Bottom action bar */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.3 }}
        className="px-6 pb-8 safe-area-bottom"
      >
        {/* Secondary actions row */}
        <div className="grid grid-cols-4 gap-2 mb-4">
          {/* Ask / Mic - Q&A with voice interruption */}
          <QAButton
            onQuestion={async (question) => {
              await interruptForQuestion(question);
              trackQuestionForRecs(currentStop!);
              // Track question for adaptive pacing
              recordQuestionForPacing();
              trackQuestionForSummary(currentStop!.id);
            }}
            isActive={isInterrupted}
            isSpeaking={isPlaying}
            className="h-14"
          />

          {/* Map button (shows floorplan if available, else nav) */}
          <Button
            variant="outline"
            className={cn(
              "h-14 flex-col gap-1 rounded-xl border-border hover:bg-accent/50 touch-target relative",
              floorplans.length > 0 ? "border-[var(--terracotta)]/30" : "border-[var(--sage)]/30"
            )}
            onClick={() => {
              if (floorplans.length > 0) {
                setShowFloorplanMap(true);
              } else {
                setShowNavigation(true);
              }
            }}
          >
            {floorplans.length > 0 ? (
              <>
                <Map className="w-5 h-5 text-[var(--terracotta)]" />
                <span className="text-[10px] font-medium">
                  {language === "he" ? "מפה" : language === "es" ? "Mapa" : "Map"}
                </span>
              </>
            ) : (
              <>
                <Navigation className="w-5 h-5 text-[var(--sage)]" />
                <span className="text-[10px] font-medium">
                  {language === "he" ? "ניווט" : language === "es" ? "Nav" : "Nav"}
                </span>
              </>
            )}
          </Button>

          {/* QR Scan button (for location anchoring) */}
          <Button
            variant="outline"
            className={cn(
              "h-14 flex-col gap-1 rounded-xl border-border hover:bg-accent/50 touch-target relative",
              currentAnchor && "border-[var(--terracotta)]/30"
            )}
            onClick={() => setShowQrScanner(true)}
          >
            <QrCode className={cn(
              "w-5 h-5",
              currentAnchor ? "text-[var(--terracotta)]" : "text-muted-foreground"
            )} />
            <span className="text-[10px] font-medium">
              {language === "he" ? "סרוק" : language === "es" ? "Scan" : "Scan"}
            </span>
            {currentAnchor && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[var(--terracotta)]" />
            )}
          </Button>

          {/* Explore / Recommendations */}
          <Button
            variant="outline"
            className={cn(
              "h-14 flex-col gap-1 rounded-xl border-border hover:bg-accent/50 touch-target relative",
              recommendations.length > 0 && "border-[var(--terracotta)]/30"
            )}
            onClick={() => setShowRecommendations(true)}
          >
            <Sparkles className={cn(
              "w-5 h-5",
              recommendations.length > 0 ? "text-[var(--terracotta)]" : "text-[var(--sage)]"
            )} />
            <span className="text-[10px] font-medium">Explore</span>
            {recommendations.length > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[var(--terracotta)]" />
            )}
          </Button>

          {/* Pocket Mode */}
          <Button
            variant="outline"
            className="h-14 flex-col gap-1 rounded-xl border-border hover:bg-accent/50 touch-target"
            onClick={() => setPocketMode(true)}
          >
            <Moon className="w-5 h-5 text-[var(--sage)]" />
            <span className="text-[10px] font-medium">Pocket</span>
          </Button>
        </div>
        
        {/* Recommendation hint (shows periodically) */}
        <AnimatePresence>
          {currentRecommendationHint && !showRecommendations && (
            <RecommendationHint
              recommendation={currentRecommendationHint}
              onSelect={() => {
                setShowRecommendations(true);
                setCurrentRecommendationHint(null);
              }}
              onDismiss={() => setCurrentRecommendationHint(null)}
              className="mb-4"
            />
          )}
        </AnimatePresence>

        {/* Navigation row */}
        <div className="flex gap-3">
          {/* Previous */}
          <Button
            variant="outline"
            className="h-14 rounded-xl border-border touch-target"
            onClick={previousStop}
            disabled={!hasPreviousStop}
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            <span className="sr-only">Previous stop</span>
          </Button>

          {/* Next */}
          <Button
            className="flex-1 h-14 text-lg font-semibold rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white touch-target"
            onClick={handleNextStop}
            disabled={!visitPlan || (!hasNextStop && showShareCard)}
            aria-label={hasNextStop ? "Go to next stop" : showShareCard ? "View tour summary" : "Tour complete"}
          >
            {hasNextStop ? "Next Stop" : showShareCard ? "View Summary" : "Tour Complete"}
            {hasNextStop && <ChevronRight className="w-5 h-5 ml-1" aria-hidden="true" />}
          </Button>
        </div>
      </motion.div>

      {/* Shareable Card Modal */}
      <AnimatePresence>
        {showShareCard && visitSummary && (
          <ShareableCard
            summary={visitSummary}
            onClose={() => setShowShareCard(false)}
          />
        )}
      </AnimatePresence>
      
      {/* Live Captions for accessibility */}
      {a11ySettings.showCaptions && (
        <LiveCaptions
          currentText={currentSpokenText}
          isPlaying={state === "speaking"}
          defaultVisible={true}
          showTranscriptToggle={a11ySettings.showTranscript}
          fontSize={a11ySettings.captionFontSize}
          highContrast={a11ySettings.highContrast}
          position="bottom"
          compact={true}
        />
      )}
      
      {/* Full Recommendations Panel */}
      <AnimatePresence>
        {showRecommendations && (
          <RecommendationsPanel
            recommendations={recommendations}
            miniTour={miniTour}
            profile={interestProfile}
            topInterests={topInterests}
            onSelectRecommendation={(rec) => {
              // Navigate to the recommended stop
              const stopIndex = visitPlan?.stops.findIndex(s => s.id === rec.stop.id);
              if (stopIndex !== undefined && stopIndex >= 0) {
                // Jump to that stop
                for (let i = currentStopIndex; i < stopIndex; i++) {
                  nextStop();
                }
              }
              setShowRecommendations(false);
            }}
            onStartMiniTour={(tour) => {
              // Start the mini-tour (navigate to first stop)
              const firstStop = tour.stops[0];
              const stopIndex = visitPlan?.stops.findIndex(s => s.id === firstStop.id);
              if (stopIndex !== undefined && stopIndex >= 0) {
                for (let i = currentStopIndex; i < stopIndex; i++) {
                  nextStop();
                }
              }
              setShowRecommendations(false);
            }}
            onClose={() => setShowRecommendations(false)}
            variant="modal"
          />
        )}
      </AnimatePresence>

      {/* Pocket Navigation Panel (replaces unreliable map) */}
      <AnimatePresence>
        {showNavigation && currentStop && (
          <motion.div
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            className="fixed inset-x-0 bottom-0 z-50 p-4 bg-background/95 backdrop-blur-sm border-t safe-area-bottom"
          >
            <div className="max-w-lg mx-auto">
              <PocketNavigation
                sectionHint={currentStop.sectionHint}
                stopTitle={currentStop.title}
                walkingInstruction={currentStop.walkingInstruction}
                galleryNumber={undefined} // Extracted from sectionHint
                floor={undefined}
                isLastStop={currentStopIndex === (visitPlan?.stops.length ?? 1) - 1}
                onNext={() => {
                  nextStop();
                  setShowNavigation(false);
                }}
                onRepeatDirections={() => {
                  const directions = currentStop.walkingInstruction || directionsToNext;
                  if (directions) {
                    speakText(directions);
                  }
                }}
                onImLost={() => {
                  // Log that user was lost for analytics
                  console.log("[Navigation] User reported being lost at stop:", currentStop.title);
                }}
                language={language as "en" | "es" | "he"}
              />
              <Button
                variant="ghost"
                onClick={() => setShowNavigation(false)}
                className="w-full mt-2 text-muted-foreground"
              >
                Close
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floorplan Map (full screen) */}
      <AnimatePresence>
        {showFloorplanMap && floorplans.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50"
          >
            <FloorplanMap
              floorplans={floorplans}
              stops={stopPins}
              currentStopIndex={currentStopIndex}
              isFullScreen={true}
              onStopTap={(stopId, order) => {
                console.log("[Map] Stop tapped:", stopId, order);
              }}
              onClose={() => setShowFloorplanMap(false)}
              language={language as "en" | "es" | "he"}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* QR Anchor Scanner */}
      <AnimatePresence>
        {showQrScanner && (
          <QrAnchorScanner
            museumId={museumId}
            visitPlanId={visitPlan?.id}
            currentStopIndex={currentStopIndex}
            onLocationUpdate={async (anchor, directions) => {
              setCurrentAnchor(anchor);
              setAnchorDirections(directions);
              console.log("[QR] Location updated:", anchor.locationName);
              
              // Try to calculate route to next stop
              if (currentStop) {
                try {
                  const params = new URLSearchParams({
                    museumId,
                    fromAnchorId: anchor.id,
                    toSection: currentStop.sectionHint,
                    language,
                  });
                  const response = await fetch(`/api/museum/route-to-stop?${params}`);
                  const data = await response.json();
                  
                  if (data.success && data.hasRoutingData && data.route?.length > 0) {
                    setCalculatedRoute({
                      route: data.route,
                      totalTimeSeconds: data.totalTimeSeconds,
                      toLocationName: data.toAnchor?.locationName || currentStop.sectionHint,
                      hasRoutingData: true,
                    });
                    console.log("[Route] Calculated route with", data.route.length, "steps");
                  } else {
                    setCalculatedRoute(null);
                    console.log("[Route] No route available:", data.noRouteReason || data.error);
                  }
                } catch (error) {
                  console.warn("[Route] Failed to calculate route:", error);
                  setCalculatedRoute(null);
                }
              }
            }}
            onSpeakDirections={(text) => speakText(text)}
            onClose={() => setShowQrScanner(false)}
            language={language as "en" | "es" | "he"}
          />
        )}
      </AnimatePresence>

      {/* Step-by-Step Directions (from anchor routing) */}
      <AnimatePresence>
        {showStepByStep && calculatedRoute && calculatedRoute.route.length > 0 && (
          <StepByStepDirections
            route={calculatedRoute.route}
            fromLocationName={currentAnchor?.locationName || "Current location"}
            toLocationName={calculatedRoute.toLocationName}
            totalTimeSeconds={calculatedRoute.totalTimeSeconds}
            onSpeak={(text) => speakText(text)}
            onComplete={() => {
              setShowStepByStep(false);
              setCalculatedRoute(null);
              // Clear anchor after arriving
              setCurrentAnchor(null);
            }}
            onClose={() => setShowStepByStep(false)}
            language={language as "en" | "es" | "he"}
            autoSpeak={true}
          />
        )}
      </AnimatePresence>

      {/* Choice Moment Card */}
      {pendingChoice && (
        <ChoiceMomentCard
          choice={pendingChoice}
          isVisible={!!pendingChoice}
          onSelect={(option) => {
            selectOption(option);
          }}
        />
      )}

      {/* Visit Summary Card (post-tour) */}
      <AnimatePresence>
        {showVisitSummary && visitSummaryData && (
          <VisitSummaryCard
            summary={visitSummaryData}
            language={language}
            onClose={() => setShowVisitSummary(false)}
            onViewFavorites={() => {
              setShowVisitSummary(false);
              setShowFavorites(true);
            }}
          />
        )}
      </AnimatePresence>

      {/* Favorites Modal */}
      <AnimatePresence>
        {showFavorites && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={(e) => e.target === e.currentTarget && setShowFavorites(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="w-full max-w-md max-h-[80vh] bg-background rounded-2xl shadow-2xl overflow-hidden"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-4 border-b">
                <div className="flex items-center gap-2">
                  <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
                  <h2 className="font-serif text-lg font-medium">
                    {language === "he" ? "המועדפים שלי" : language === "es" ? "Mis Favoritos" : "My Favorites"}
                  </h2>
                </div>
                <button
                  onClick={() => setShowFavorites(false)}
                  className="p-2 rounded-full hover:bg-muted"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              {/* Content */}
              <div className="p-4 overflow-y-auto max-h-[60vh]">
                <FavoritesList
                  favorites={favorites}
                  language={language}
                  onRemove={removeFavorite}
                />
              </div>
              
              {/* Footer */}
              {favorites.length > 0 && (
                <div className="p-4 border-t">
                  <p className="text-xs text-center text-muted-foreground">
                    {language === "he" 
                      ? `${favorites.length} פריטים שמורים`
                      : language === "es"
                      ? `${favorites.length} elementos guardados`
                      : `${favorites.length} items saved`}
                  </p>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Summary Button (shows after tour) */}
      {isSummaryFinalized && !showVisitSummary && (
        <motion.button
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="fixed bottom-24 right-4 z-40 p-4 rounded-full bg-[var(--terracotta)] text-white shadow-lg"
          onClick={() => setShowVisitSummary(true)}
        >
          <Trophy className="w-6 h-6" />
        </motion.button>
      )}
      
      {/* TTS Provider Info Banner (dev mode only) */}
      <TTSInfoBanner
        info={ttsProviderInfo}
        show={!!ttsProviderInfo}
        position="bottom"
      />
    </main>
  );
}

export default function VisitPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-background flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[var(--terracotta)]" />
        </div>
      }
    >
      <VisitContent />
    </Suspense>
  );
}

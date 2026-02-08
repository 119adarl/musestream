"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  MapPin,
  Navigation,
  Clock,
  Sparkles,
  Loader2,
  Check,
  ChevronRight,
  Headphones,
  Play,
  X,
  Settings,
  AlertCircle,
} from "lucide-react";
import { useSession } from "@/hooks/use-session";
import { useVisitorMemory } from "@/hooks/use-visitor-memory";
import { getVisitorId } from "@/lib/visitor";
import { useI18n, formatTranslation } from "@/lib/i18n/context";
import { LanguageSelector } from "@/components/language-selector";
import { PreferencesDialog } from "@/components/preferences-dialog";
import { generatePersonalizedGreeting } from "@/lib/visitor-memory";
import { SocialModeSelector } from "@/components/social-mode-selector";
import { GuideCharacterSelector } from "@/components/guide-character-selector";
import { AudienceSelector, AudienceBadge } from "@/components/audience-selector";
import { FirstTimerToggle } from "@/components/first-timer-toggle";
import { MuseumProfileCard, MuseumAvatar } from "@/components/museum-profile-card";
import { getMuseumProfile } from "@/lib/museum-profiles";
import type { SocialMode } from "@/lib/social-context";
import type { GuideCharacter } from "@/lib/tts/client";
import type { AudienceConfig } from "@/lib/audience/types";
import { DEFAULT_FIRST_TIMER_CONFIG, type FirstTimerConfig } from "@/lib/first-timer";
import { extractPipelineFailure, type PipelineFailure } from "@/lib/tour-pipeline";

// Types
type Step = 1 | 2 | 3;
type TourDuration = 30 | 60 | 120;
type TourVibe = "highlights" | "deep" | "chill";

interface Museum {
  id: string;
  name: string;
  city: string;
  country?: string;
}

interface BuildState {
  step: "idle" | "resolving" | "syncing" | "generating" | "done" | "error";
  message: string;
  /** Which pipeline step failed (only set when step === "error") */
  failedStep?: string;
  /** Human-readable reason (only set when step === "error") */
  failedReason?: string;
}

// ── Preflight types ──────────────────────────────────────────────────────
type PreflightStatus = "idle" | "checking" | "ready" | "failed";

interface PreflightIssue {
  code: string;
  message: string;
}

interface PreflightState {
  status: PreflightStatus;
  issues: PreflightIssue[];
  /** Resolved museum name from server */
  museumName?: string;
}

// Constants - will be populated with i18n in component
const DURATIONS: { value: TourDuration; labelKey: string; descKey: string }[] = [
  { value: 30, labelKey: "quickVisit", descKey: "quickVisit" },
  { value: 60, labelKey: "standardTour", descKey: "standardTour" },
  { value: 120, labelKey: "deepDive", descKey: "deepDive" },
];

const VIBES: { value: TourVibe; labelKey: string; descKey: string }[] = [
  { value: "highlights", labelKey: "mustSee", descKey: "mustSee" },
  { value: "deep", labelKey: "inDepth", descKey: "inDepth" },
  { value: "chill", labelKey: "relaxed", descKey: "relaxed" },
];

// Step indicator component
function StepIndicator({ currentStep }: { currentStep: Step }) {
  const steps = [
    { num: 1, label: "Museum" },
    { num: 2, label: "Personalize" },
    { num: 3, label: "Start" },
  ];

  return (
    <div className="flex items-center justify-center gap-2 mb-8">
      {steps.map((step, idx) => (
        <div key={step.num} className="flex items-center">
          <div
            className={`flex items-center justify-center w-10 h-10 rounded-full text-sm font-semibold transition-colors ${
              currentStep >= step.num
                ? "bg-[var(--terracotta)] text-white"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {currentStep > step.num ? (
              <Check className="w-5 h-5" />
            ) : (
              step.num
            )}
          </div>
          <span
            className={`ml-2 text-sm ${
              currentStep >= step.num
                ? "text-foreground font-medium"
                : "text-muted-foreground"
            }`}
          >
            {step.label}
          </span>
          {idx < steps.length - 1 && (
            <div
              className={`w-8 h-0.5 mx-3 transition-colors ${
                currentStep > step.num ? "bg-[var(--terracotta)]" : "bg-muted"
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}

// Building tour overlay
function BuildingOverlay({ state }: { state: BuildState }) {
  const { t } = useI18n();
  const messages: Record<BuildState["step"], string> = {
    idle: "",
    resolving: t.start.resolvingMuseum,
    syncing: t.start.syncingData,
    generating: t.start.generatingTour,
    done: t.start.tourReady,
    error: state.message,
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-background/95 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-8"
    >
      {state.step !== "error" ? (
        <>
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
            className="mb-6"
          >
            <Loader2 className="w-12 h-12 text-[var(--terracotta)]" />
          </motion.div>
          <h2 className="font-serif text-2xl text-foreground mb-2">
            {t.start.buildingTour}
          </h2>
          <p className="text-muted-foreground text-center max-w-xs">
            {messages[state.step]}
          </p>
          
          {/* Progress steps */}
          <div className="mt-8 flex flex-col gap-3 w-full max-w-xs">
            {(["resolving", "syncing", "generating"] as const).map((s) => {
              const isActive = state.step === s;
              const isDone =
                (s === "resolving" && ["syncing", "generating", "done"].includes(state.step)) ||
                (s === "syncing" && ["generating", "done"].includes(state.step)) ||
                (s === "generating" && state.step === "done");

              return (
                <div key={s} className="flex items-center gap-3">
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center transition-colors ${
                      isDone
                        ? "bg-[var(--sage)] text-white"
                        : isActive
                        ? "bg-[var(--terracotta)] text-white"
                        : "bg-muted"
                    }`}
                  >
                    {isDone ? (
                      <Check className="w-4 h-4" />
                    ) : isActive ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : null}
                  </div>
                  <span
                    className={`text-sm ${
                      isActive || isDone ? "text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {s === "resolving" && "Finding museum"}
                    {s === "syncing" && "Syncing exhibits"}
                    {s === "generating" && "Creating tour"}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mb-6">
            <AlertCircle className="w-7 h-7 text-destructive" />
          </div>

          {/* Show exact step that failed */}
          {state.failedStep && (
            <p className="text-sm font-medium text-destructive mb-2 px-3 py-1 bg-destructive/10 rounded-full">
              Failed at: {state.failedStep}
            </p>
          )}

          <h2 className="font-serif text-2xl text-foreground mb-2 text-center">
            Tour could not be created
          </h2>

          {/* Human-readable reason — never generic */}
          <p className="text-muted-foreground text-center max-w-xs leading-relaxed">
            {state.failedReason || state.message}
          </p>
        </>
      )}
    </motion.div>
  );
}

export default function StartPage() {
  const router = useRouter();
  const { t, language } = useI18n();
  
  // Session management (check for active session)
  const {
    session: activeSession,
    hasActiveSession,
    loading: sessionLoading,
    abandonSession,
  } = useSession();
  
  // Step state
  const [currentStep, setCurrentStep] = useState<Step>(1);
  
  // Step 1: Museum selection
  const [museumInput, setMuseumInput] = useState("");
  const [selectedMuseum, setSelectedMuseum] = useState<Museum | null>(null);
  const [museumSuggestions, setMuseumSuggestions] = useState<Museum[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loadingLocation, setLoadingLocation] = useState(false);
  
  // Step 2: Preferences
  const [duration, setDuration] = useState<TourDuration>(60);
  const [vibe, setVibe] = useState<TourVibe>("highlights");
  const [socialMode, setSocialMode] = useState<SocialMode>("solo");
  const [guideCharacter, setGuideCharacter] = useState<GuideCharacter>("warm");
  const [audienceConfig, setAudienceConfig] = useState<AudienceConfig | null>({ type: "casual" });
  const [firstTimerConfig, setFirstTimerConfig] = useState<FirstTimerConfig>(DEFAULT_FIRST_TIMER_CONFIG);
  
  // Step 3: Building
  const [buildState, setBuildState] = useState<BuildState>({ step: "idle", message: "" });
  
  // Dismiss active session banner
  const [sessionBannerDismissed, setSessionBannerDismissed] = useState(false);
  
  // Preferences dialog
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  
  // Scroll tracking for Step 2 - must scroll to bottom to enable Start Tour
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
  const step2ScrollRef = useRef<HTMLDivElement>(null);
  const scrollSentinelRef = useRef<HTMLDivElement>(null);
  
  // Visitor memory
  const { preferences } = useVisitorMemory();

  // ── Preflight validation ────────────────────────────────────────────────
  const [preflight, setPreflight] = useState<PreflightState>({
    status: "idle",
    issues: [],
  });

  // Client-side preference validation (instant, no network)
  const clientIssues: PreflightIssue[] = [];
  if (!selectedMuseum) {
    clientIssues.push({ code: "MISSING_MUSEUM", message: "Select a museum to continue." });
  }
  if (!audienceConfig) {
    clientIssues.push({ code: "MISSING_AUDIENCE", message: "Choose who's visiting." });
  }

  // Fire server preflight whenever the selected museum changes
  useEffect(() => {
    if (!selectedMuseum) {
      setPreflight({ status: "idle", issues: [] });
      return;
    }

    let cancelled = false;
    setPreflight({ status: "checking", issues: [] });

    (async () => {
      try {
        const res = await fetch("/api/tour/preflight", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            museumId: selectedMuseum.id,
            preferences: { duration, vibe },
          }),
        });
        if (cancelled) return;
        const data = await res.json();

        setPreflight({
          status: data.ready ? "ready" : "failed",
          issues: data.issues || [],
          museumName: data.museumName,
        });
      } catch {
        if (cancelled) return;
        setPreflight({
          status: "failed",
          issues: [{ code: "NETWORK", message: "Could not verify museum data. Check your connection." }],
        });
      }
    })();

    return () => { cancelled = true; };
  }, [selectedMuseum?.id, duration, vibe]);

  // Combined readiness: client checks + server preflight + scroll
  const allIssues = [
    ...clientIssues,
    ...(preflight.status === "failed" ? preflight.issues : []),
  ];
  const preflightReady = preflight.status === "ready" && clientIssues.length === 0;

  // Fetch museum suggestions
  useEffect(() => {
    async function fetchSuggestions() {
      if (museumInput.length < 2) {
        setMuseumSuggestions([]);
        setShowSuggestions(false);
        return;
      }

      try {
        const res = await fetch("/api/museum/resolve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: museumInput }),
        });
        
        if (!res.ok) {
          console.error("Museum search failed:", res.status, res.statusText);
          setMuseumSuggestions([]);
          setShowSuggestions(false);
          return;
        }
        
        const data = await res.json();
        if (data.success && data.museums) {
          setMuseumSuggestions(data.museums);
          setShowSuggestions(true);
        } else {
          setMuseumSuggestions([]);
          setShowSuggestions(false);
        }
      } catch (err) {
        console.error("Museum search error:", err);
        setMuseumSuggestions([]);
        setShowSuggestions(false);
      }
    }

    const debounce = setTimeout(fetchSuggestions, 300);
    return () => clearTimeout(debounce);
  }, [museumInput]);

  // Load all museums on mount for autocomplete
  useEffect(() => {
    async function loadMuseums() {
      try {
        const res = await fetch("/api/museum/resolve", { method: "GET" });
        const data = await res.json();
        if (data.success) {
          setMuseumSuggestions(data.museums);
        }
      } catch {
        // Ignore
      }
    }
    loadMuseums();
  }, []);

  // Handle museum selection
  const selectMuseum = (museum: Museum) => {
    setSelectedMuseum(museum);
    setMuseumInput(`${museum.name}, ${museum.city}`);
    setShowSuggestions(false);
    setCurrentStep(2);
  };

  // Handle location button
  const handleUseLocation = useCallback(async () => {
    setLoadingLocation(true);
    
    // In a real app, we'd use geolocation and reverse geocode
    // For now, simulate with a default museum
    setTimeout(() => {
      const defaultMuseum = { id: "aic", name: "Art Institute of Chicago", city: "Chicago" };
      selectMuseum(defaultMuseum);
      setLoadingLocation(false);
    }, 1000);
  }, []);

  // Handle resume existing tour
  const handleResumeTour = useCallback(() => {
    if (!activeSession) return;
    
    // Store the session in sessionStorage for the visit page
    sessionStorage.setItem("visitPlan", JSON.stringify(activeSession.visitPlan));
    sessionStorage.setItem("sessionId", activeSession.id);
    
    router.push(`/visit?museum=${activeSession.visitPlan.museumId}`);
  }, [activeSession, router]);

  // Handle abandon existing session to start new
  const handleStartNewTour = useCallback(async () => {
    if (activeSession) {
      await abandonSession();
    }
    setSessionBannerDismissed(true);
  }, [activeSession, abandonSession]);

  /**
   * Helper: set an error build-state from either a PipelineFailure or a raw
   * error, then auto-reset after 4 seconds.
   */
  const failBuild = (failure: PipelineFailure | null, fallbackMessage: string) => {
    setBuildState({
      step: "error",
      message: fallbackMessage,
      failedStep: failure?.stepLabel,
      failedReason: failure?.reason || fallbackMessage,
    });
    setTimeout(() => setBuildState({ step: "idle", message: "" }), 4000);
  };

  // Handle start tour — fully instrumented pipeline
  // Guard: never fire if preflight hasn't passed
  const handleStartTour = async () => {
    if (!selectedMuseum || !preflightReady) return;

    try {
      // ── 1. Preferences received ──────────────────────────────────────────
      setBuildState({ step: "resolving", message: "" });
      console.log("[Pipeline 1/5 →] Preferences received",
        { museum: selectedMuseum.id, duration, vibe, language });
      await new Promise((r) => setTimeout(r, 400));

      // ── 2. Museum resolved (sync data) ──────────────────────────────────
      setBuildState({ step: "syncing", message: "" });
      console.log("[Pipeline 2/5 →] Syncing museum data", selectedMuseum.id);

      const syncRes = await fetch("/api/museum/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ museumId: selectedMuseum.id, forceRefresh: true }),
      });
      let syncData = await syncRes.json();
      
      if (!syncData.success) {
        // One retry without force-refresh
        const retryRes = await fetch("/api/museum/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ museumId: selectedMuseum.id, forceRefresh: false }),
        });
        syncData = await retryRes.json();
        
        if (!syncData.success) {
          const pf = extractPipelineFailure(syncData);
          failBuild(pf, syncData.error || "Museum data could not be loaded.");
          return;
        }
      }
      console.log("[Pipeline 2/5 ✓] Museum data synced");

      // ── 3–5. Generate tour (server runs data check + generation + validation) ─
      setBuildState({ step: "generating", message: "" });
      console.log("[Pipeline 3–5 →] Generating tour");

      const visitorId = getVisitorId();
      const generateRes = await fetch("/api/tour/generate", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "x-visitor-id": visitorId,
          "x-language": language,
        },
        body: JSON.stringify({
          museumId: selectedMuseum.id,
          preferences: { 
            duration, 
            vibe, 
            language, 
            socialMode, 
            guideCharacter,
            audienceType: audienceConfig?.type || "casual",
            audienceOptions: audienceConfig?.familyOptions || audienceConfig?.expertOptions || audienceConfig?.groupOptions,
            isFirstTimer: firstTimerConfig.isFirstTime,
            avoidJargon: firstTimerConfig.avoidJargon,
            extraReassurance: firstTimerConfig.extraReassurance,
          },
        }),
      });
      const generateData = await generateRes.json();

      if (!generateData.success || !generateData.visitPlan) {
        const pf = extractPipelineFailure(generateData);
        failBuild(pf, generateData.error || "Tour generation did not produce a valid plan.");
        return;
      }

      console.log("[Pipeline 5/5 ✓] Tour generated and validated");

      // ── Success — navigate to visit ──────────────────────────────────────
      setBuildState({ step: "done", message: "" });
      
      sessionStorage.setItem("visitPlan", JSON.stringify(generateData.visitPlan));
      if (generateData.sessionId) {
        sessionStorage.setItem("sessionId", generateData.sessionId);
      }
      sessionStorage.setItem("guideCharacter", guideCharacter);
      
      await new Promise((r) => setTimeout(r, 500));
      router.push(`/visit?museum=${selectedMuseum.id}`);
    } catch (err) {
      // Network-level or unexpected errors
      const message = err instanceof Error
        ? err.message
        : "A network error occurred. Please check your connection.";
      failBuild(null, message);
    }
  };

  // Reset scroll state when going back to step 1
  useEffect(() => {
    if (currentStep === 1) {
      setHasScrolledToBottom(false);
    }
  }, [currentStep]);

  // Track scroll position in Step 2 - use simple scroll event
  useEffect(() => {
    if (currentStep !== 2) {
      return;
    }
    
    // Reset scroll state when entering step 2
    setHasScrolledToBottom(false);
    
    const checkScroll = () => {
      const sentinel = scrollSentinelRef.current;
      if (!sentinel) {
        // Fallback: enable after small delay if no sentinel
        return;
      }
      
      // Get sentinel position relative to viewport
      const rect = sentinel.getBoundingClientRect();
      // Account for the fixed footer (approximately 120px)
      const viewportBottom = window.innerHeight - 120;
      
      // Sentinel is visible when its top is above the viewport bottom
      if (rect.top < viewportBottom) {
        setHasScrolledToBottom(true);
      }
    };
    
    // Initial check after DOM renders
    const initialCheckTimeout = setTimeout(() => {
      checkScroll();
      
      // Also check if content is short enough to not need scrolling
      const sentinel = scrollSentinelRef.current;
      if (sentinel) {
        const rect = sentinel.getBoundingClientRect();
        const viewportBottom = window.innerHeight - 120;
        if (rect.top < viewportBottom) {
          setHasScrolledToBottom(true);
        }
      }
    }, 100);
    
    // Listen for scroll events on window
    const handleScroll = () => {
      checkScroll();
    };
    
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });
    
    return () => {
      clearTimeout(initialCheckTimeout);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, [currentStep]);

  // Navigate steps
  const canProceedStep1 = !!selectedMuseum;
  const canProceedStep2 = hasScrolledToBottom && preflightReady;

  return (
    <main className="min-h-dvh bg-background flex flex-col">
      {/* Building overlay */}
      <AnimatePresence>
        {buildState.step !== "idle" && <BuildingOverlay state={buildState} />}
      </AnimatePresence>

      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="px-6 pt-10 pb-4 safe-area-top"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center justify-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--terracotta)]" />
            <span className="text-sm font-medium text-muted-foreground tracking-wide uppercase">
              MuseStream
            </span>
          </div>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              onClick={() => setPreferencesOpen(true)}
              className="min-h-[44px] min-w-[44px] p-2"
              aria-label="Settings"
            >
              <Settings className="w-5 h-5" />
            </Button>
            <LanguageSelector size="sm" variant="dropdown" />
          </div>
        </div>
        <h1 className="font-serif text-3xl font-normal text-foreground tracking-tight text-center">
          {t.start.title}
        </h1>
        <p className="text-sm text-muted-foreground text-center mt-2">
          {t.start.subtitle}
        </p>
      </motion.header>

      {/* Resume tour banner */}
      <AnimatePresence>
        {hasActiveSession && !sessionBannerDismissed && !sessionLoading && activeSession && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="px-6 mb-4"
          >
            <Card className="bg-[var(--sage)]/10 border-[var(--sage)]/30">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1">
                    <div className="p-2 rounded-full bg-[var(--sage)]/20 shrink-0 mt-0.5">
                      <Play className="w-4 h-4 text-[var(--sage)]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground text-sm">
                        {t.start.resumeTour}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {activeSession.visitPlan.museumName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t.visit.stop} {activeSession.currentStopIndex + 1} {t.visit.of} {activeSession.visitPlan.stops.length}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setSessionBannerDismissed(true)}
                    className="text-muted-foreground hover:text-foreground p-2 min-w-[44px] min-h-[44px] flex items-center justify-center"
                    aria-label="Dismiss"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex gap-2 mt-3">
                  <Button
                    onClick={handleResumeTour}
                    className="flex-1 h-12 bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white text-base"
                  >
                    <Play className="w-5 h-5 mr-1" />
                    {t.start.resumeTour}
                  </Button>
                  <Button
                    onClick={handleStartNewTour}
                    variant="outline"
                    className="flex-1 h-12 text-base"
                  >
                    {t.start.startTour}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Step indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="px-6"
      >
        <StepIndicator currentStep={currentStep} />
      </motion.div>

      {/* Step content */}
      <div className="flex-1 px-6 pb-32">
        <AnimatePresence mode="wait">
          {/* Step 1: Select Museum */}
          {currentStep === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="text-center mb-6">
                <h2 className="text-xl font-medium text-foreground mb-1">
                  {t.start.title}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {t.start.subtitle}
                </p>
              </div>

              {/* Museum input */}
              <div className="relative">
                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground z-10" />
                <Input
                  type="text"
                  placeholder={t.start.searchPlaceholder}
                  value={museumInput}
                  onChange={(e) => {
                    setMuseumInput(e.target.value);
                    setSelectedMuseum(null);
                  }}
                  onFocus={() => {
                    if (museumSuggestions.length > 0) {
                      setShowSuggestions(true);
                    }
                  }}
                  className="pl-12 h-14 text-base rounded-xl border-border bg-card"
                />
                
                {/* Suggestions dropdown */}
                <AnimatePresence>
                  {showSuggestions && museumSuggestions.length > 0 && !selectedMuseum && (
                    <>
                      {/* Click outside to close */}
                      <div
                        className="fixed inset-0 z-40"
                        onClick={() => setShowSuggestions(false)}
                      />
                      <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-xl shadow-lg overflow-hidden z-50 max-h-80 overflow-y-auto"
                      >
                        <div className="p-2 space-y-1">
                          {museumSuggestions.slice(0, 8).map((museum) => {
                            const profile = getMuseumProfile(museum.id);
                            return (
                              <MuseumProfileCard
                                key={museum.id}
                                museumId={museum.id}
                                fallbackName={museum.name}
                                fallbackCity={museum.city}
                                compact
                                onSelect={() => selectMuseum(museum)}
                              />
                            );
                          })}
                        </div>
                        {museumSuggestions.length > 8 && (
                          <div className="px-4 py-2 text-xs text-muted-foreground text-center border-t border-border bg-muted/30">
                            +{museumSuggestions.length - 8} more museums...
                          </div>
                        )}
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

              {/* Use location button */}
              <Button
                variant="outline"
                onClick={handleUseLocation}
                disabled={loadingLocation}
                className="w-full h-14 rounded-xl text-base"
              >
                {loadingLocation ? (
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                ) : (
                  <Navigation className="w-5 h-5 mr-2" />
                )}
                {t.start.subtitle}
              </Button>

              {/* Selected museum profile */}
              {selectedMuseum && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  <MuseumProfileCard
                    museumId={selectedMuseum.id}
                    fallbackName={selectedMuseum.name}
                    fallbackCity={selectedMuseum.city}
                    expanded={true}
                    isSelected={true}
                  />
                </motion.div>
              )}
            </motion.div>
          )}

          {/* Step 2: Preferences */}
          {currentStep === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              {/* Scroll indicator - shows at top when not scrolled */}
              {!hasScrolledToBottom && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-center py-2 bg-[var(--terracotta)]/10 rounded-lg border border-[var(--terracotta)]/20"
                >
                  <p className="text-sm text-[var(--terracotta)] flex items-center justify-center gap-2">
                    <span className="animate-bounce">↓</span>
                    Scroll through all options to continue
                    <span className="animate-bounce">↓</span>
                  </p>
                </motion.div>
              )}

              <div className="text-center mb-6">
                <h2 className="text-xl font-medium text-foreground mb-1">
                  {t.start.title}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {t.start.subtitle}
                </p>
              </div>

              {/* First-Timer Mode - Remove intimidation */}
              <FirstTimerToggle
                value={firstTimerConfig}
                onChange={setFirstTimerConfig}
                language={language}
              />

              {/* Divider */}
              <div className="border-t border-border my-2" />

              {/* Audience Selector - Who's visiting */}
              <AudienceSelector
                value={audienceConfig}
                onChange={setAudienceConfig}
                language={language}
                showDetails={true}
              />

              {/* Divider */}
              <div className="border-t border-border my-4" />

              {/* Social Mode Selector */}
              <SocialModeSelector
                currentMode={socialMode}
                onModeChange={setSocialMode}
              />

              {/* Guide Character Selector */}
              <GuideCharacterSelector
                currentCharacter={guideCharacter}
                onCharacterChange={setGuideCharacter}
              />

              {/* Duration selector */}
              <div className="space-y-3">
                <label className="text-sm font-medium text-foreground flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[var(--sage)]" />
                  {t.start.durationLabel}
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {DURATIONS.map((d) => (
                    <button
                      key={d.value}
                      onClick={() => setDuration(d.value)}
                      className={`p-4 rounded-xl border-2 transition-all text-center ${
                        duration === d.value
                          ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5"
                          : "border-border hover:border-muted-foreground"
                      }`}
                    >
                      <p className={`text-lg font-semibold ${
                        duration === d.value ? "text-[var(--terracotta)]" : "text-foreground"
                      }`}>
                        {d.value === 30 ? "30 min" : d.value === 60 ? "60 min" : "2 hours"}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {t.start[d.descKey as keyof typeof t.start] as string}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Vibe selector */}
              <div className="space-y-3">
                <label className="text-sm font-medium text-foreground flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[var(--sage)]" />
                  {t.start.vibeLabel}
                </label>
                <div className="space-y-2">
                  {VIBES.map((v) => (
                    <button
                      key={v.value}
                      onClick={() => setVibe(v.value)}
                      className={`w-full p-4 rounded-xl border-2 transition-all text-left flex items-center justify-between ${
                        vibe === v.value
                          ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5"
                          : "border-border hover:border-muted-foreground"
                      }`}
                    >
                      <div>
                        <p className={`font-medium ${
                          vibe === v.value ? "text-[var(--terracotta)]" : "text-foreground"
                        }`}>
                          {t.start[v.labelKey as keyof typeof t.start] as string}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {t.start[v.descKey as keyof typeof t.start] as string}
                        </p>
                      </div>
                      {vibe === v.value && (
                        <Check className="w-5 h-5 text-[var(--terracotta)]" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Headphones reminder */}
              <Card className="bg-muted/50 border-0">
                <CardContent className="flex items-center gap-3 p-4">
                  <Headphones className="w-5 h-5 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    Headphones recommended
                  </p>
                </CardContent>
              </Card>

              {/* Scroll completion + preflight status sentinel */}
              <div 
                ref={scrollSentinelRef}
                className="text-center py-4"
              >
                {hasScrolledToBottom && preflightReady ? (
                  <motion.p 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-sm text-[var(--sage)] flex items-center justify-center gap-2 bg-[var(--sage)]/10 rounded-lg py-3 px-4 border border-[var(--sage)]/20"
                  >
                    <Check className="w-5 h-5" />
                    All checks passed. Ready when you are.
                  </motion.p>
                ) : hasScrolledToBottom && preflight.status === "checking" ? (
                  <p className="text-sm text-muted-foreground flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Verifying museum data…
                  </p>
                ) : hasScrolledToBottom && allIssues.length > 0 ? (
                  <div className="text-sm text-destructive flex items-center justify-center gap-2 bg-destructive/5 rounded-lg py-3 px-4 border border-destructive/10">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {allIssues[0].message}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground animate-pulse">
                    ↓ Review all options ↓
                  </p>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Fixed bottom CTA */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-background via-background to-transparent safe-area-bottom"
      >
        {currentStep === 1 ? (
          <Button
            onClick={() => setCurrentStep(2)}
            disabled={!canProceedStep1}
            className={`w-full h-16 text-lg font-bold rounded-2xl touch-target transition-all shadow-lg ${
              canProceedStep1
                ? "bg-gradient-to-r from-[#E07A5F] via-[#D96248] to-[#C94C32] hover:from-[#D96248] hover:to-[#B84028] text-white shadow-[var(--terracotta)]/30"
                : "bg-muted text-muted-foreground"
            }`}
          >
            <span className="flex items-center gap-2">
              {canProceedStep1 && <Sparkles className="w-5 h-5" />}
              {t.common.next}
              <ChevronRight className="w-6 h-6" />
            </span>
          </Button>
        ) : (
          <div className="space-y-3">
            {/* Preflight issue banner — shown above button when something blocks start */}
            {hasScrolledToBottom && !preflightReady && allIssues.length > 0 && (
              <div className="flex items-start gap-2 p-3 bg-destructive/10 border border-destructive/20 rounded-xl">
                <AlertCircle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
                <p className="text-sm text-destructive leading-snug">
                  {allIssues[0].message}
                </p>
              </div>
            )}

            {/* Preflight checking indicator */}
            {hasScrolledToBottom && preflight.status === "checking" && (
              <div className="flex items-center justify-center gap-2 p-3 bg-muted/50 rounded-xl">
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                <p className="text-sm text-muted-foreground">
                  Verifying museum data…
                </p>
              </div>
            )}

            <Button
              onClick={handleStartTour}
              disabled={!canProceedStep2}
              className={`w-full h-16 text-lg font-bold rounded-2xl touch-target transition-all group ${
                canProceedStep2
                  ? "bg-gradient-to-r from-[#81B29A] via-[#6A9C86] to-[#5A8A75] hover:from-[#6A9C86] hover:to-[#4A7865] text-white shadow-lg shadow-[var(--sage)]/30"
                  : "bg-muted text-muted-foreground cursor-not-allowed"
              }`}
            >
              <span className="flex items-center gap-2">
                {canProceedStep2 ? (
                  <Play className="w-5 h-5 group-hover:scale-110 transition-transform" />
                ) : preflight.status === "checking" ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : allIssues.length > 0 ? (
                  <AlertCircle className="w-5 h-5" />
                ) : (
                  <span className="animate-bounce">↓</span>
                )}
                {canProceedStep2
                  ? t.start.startTour
                  : !hasScrolledToBottom
                    ? "Scroll to continue"
                    : preflight.status === "checking"
                      ? "Checking…"
                      : allIssues.length > 0
                        ? "Can't start yet"
                        : "Scroll to continue"}
                {canProceedStep2 && (
                  <ChevronRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
                )}
              </span>
            </Button>
            <button
              onClick={() => setCurrentStep(1)}
              className="w-full py-3 min-h-[48px] text-base text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1"
            >
              <ChevronRight className="w-5 h-5 rotate-180" />
              {t.common.back}
            </button>
          </div>
        )}
      </motion.div>
    </main>
  );
}

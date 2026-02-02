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
            className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-medium transition-colors ${
              currentStep >= step.num
                ? "bg-[var(--terracotta)] text-white"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {currentStep > step.num ? (
              <Check className="w-4 h-4" />
            ) : (
              step.num
            )}
          </div>
          <span
            className={`ml-2 text-sm hidden sm:inline ${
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
            <span className="text-2xl">😔</span>
          </div>
          <h2 className="font-serif text-2xl text-foreground mb-2">
            Something went wrong
          </h2>
          <p className="text-muted-foreground text-center max-w-xs">
            {state.message}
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

  // Handle start tour
  const handleStartTour = async () => {
    if (!selectedMuseum) return;

    setBuildState({ step: "resolving", message: "" });

    try {
      // Step 1: Resolve museum (already done but verify)
      setBuildState({ step: "resolving", message: "" });
      await new Promise((r) => setTimeout(r, 500));

      // Step 2: Sync museum data (always force refresh for fresh data)
      setBuildState({ step: "syncing", message: "" });
      const syncRes = await fetch("/api/museum/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          museumId: selectedMuseum.id,
          forceRefresh: true, // Always get fresh data for new tours
        }),
      });
      const syncData = await syncRes.json();
      
      if (!syncData.success) {
        // Try one more time without force refresh as fallback
        const retryRes = await fetch("/api/museum/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ museumId: selectedMuseum.id, forceRefresh: false }),
        });
        const retryData = await retryRes.json();
        
        if (!retryData.success) {
          throw new Error(
            syncData.error || retryData.error || "Failed to load museum data. Please check your internet connection and try again."
          );
        }
      }

      // Step 3: Generate tour
      setBuildState({ step: "generating", message: "" });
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
        // Handle specific error codes with helpful messages
        if (generateData.error === "INSUFFICIENT_MUSEUM_DATA") {
          const details = generateData.details;
          throw new Error(
            `${selectedMuseum?.name || "This museum"} doesn't have enough exhibit data yet. ` +
            `Try "${details?.suggestion || "a museum with verified data"}" instead.`
          );
        }
        throw new Error(generateData.message || "Failed to generate tour");
      }

      // Success - navigate to visit
      setBuildState({ step: "done", message: "" });
      
      // Store visit plan and session ID in session storage for the visit page
      sessionStorage.setItem("visitPlan", JSON.stringify(generateData.visitPlan));
      if (generateData.sessionId) {
        sessionStorage.setItem("sessionId", generateData.sessionId);
      }
      // Store guide character preference for TTS
      sessionStorage.setItem("guideCharacter", guideCharacter);
      
      // Brief delay to show success, then navigate
      await new Promise((r) => setTimeout(r, 500));
      router.push(`/visit?museum=${selectedMuseum.id}`);
    } catch (err) {
      setBuildState({
        step: "error",
        message: err instanceof Error ? err.message : "Something went wrong",
      });
      
      // Reset after 3 seconds
      setTimeout(() => {
        setBuildState({ step: "idle", message: "" });
      }, 3000);
    }
  };

  // Reset scroll state when going back to step 1
  useEffect(() => {
    if (currentStep === 1) {
      setHasScrolledToBottom(false);
    }
  }, [currentStep]);

  // Track scroll position in Step 2 using IntersectionObserver on sentinel element
  useEffect(() => {
    if (currentStep !== 2) return;
    
    let observer: IntersectionObserver | null = null;
    let resizeHandler: (() => void) | null = null;
    
    // Small delay to ensure the DOM is fully rendered
    const timeoutId = setTimeout(() => {
      const sentinel = scrollSentinelRef.current;
      if (!sentinel) {
        // No sentinel found - enable button as fallback
        setHasScrolledToBottom(true);
        return;
      }
      
      // Check if page actually requires scrolling
      const docHeight = document.documentElement.scrollHeight;
      const windowHeight = window.innerHeight;
      const isScrollable = docHeight > windowHeight + 100; // 100px buffer
      
      if (!isScrollable) {
        // Content fits on screen - no scrolling needed, enable button
        setHasScrolledToBottom(true);
        return;
      }
      
      // Page is scrollable - set up intersection observer
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              setHasScrolledToBottom(true);
            }
          });
        },
        { 
          threshold: 0.3, // Trigger when 30% of sentinel is visible
        }
      );

      observer.observe(sentinel);
      
      // Also listen for resize in case window changes
      resizeHandler = () => {
        const newDocHeight = document.documentElement.scrollHeight;
        const newWindowHeight = window.innerHeight;
        if (newDocHeight <= newWindowHeight + 100) {
          setHasScrolledToBottom(true);
        }
      };
      
      window.addEventListener("resize", resizeHandler);
    }, 300);

    return () => {
      clearTimeout(timeoutId);
      observer?.disconnect();
      if (resizeHandler) {
        window.removeEventListener("resize", resizeHandler);
      }
    };
  }, [currentStep]);

  // Navigate steps
  const canProceedStep1 = !!selectedMuseum;
  const canProceedStep2 = hasScrolledToBottom; // Must scroll to bottom first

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
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setPreferencesOpen(true)}
              className="h-8 w-8 p-0 touch-target"
            >
              <Settings className="w-4 h-4" />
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
                    className="text-muted-foreground hover:text-foreground p-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex gap-2 mt-3">
                  <Button
                    onClick={handleResumeTour}
                    size="sm"
                    className="flex-1 bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white"
                  >
                    <Play className="w-4 h-4 mr-1" />
                    {t.start.resumeTour}
                  </Button>
                  <Button
                    onClick={handleStartNewTour}
                    size="sm"
                    variant="outline"
                    className="flex-1"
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
                className="w-full h-12 rounded-xl"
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
                    Put on your headphones for the best experience
                  </p>
                </CardContent>
              </Card>

              {/* Scroll completion indicator + sentinel for intersection observer */}
              <div 
                ref={scrollSentinelRef}
                className="text-center py-4"
              >
                {hasScrolledToBottom ? (
                  <motion.p 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-sm text-[var(--sage)] flex items-center justify-center gap-2 bg-[var(--sage)]/10 rounded-lg py-3 px-4 border border-[var(--sage)]/20"
                  >
                    <Check className="w-5 h-5" />
                    You&apos;ve reviewed all options. Ready to start!
                  </motion.p>
                ) : (
                  <p className="text-sm text-muted-foreground animate-pulse">
                    ↓ Keep scrolling to review all options ↓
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
                ) : (
                  <span className="animate-bounce">↓</span>
                )}
                {canProceedStep2 ? t.start.startTour : "Scroll to continue"}
                {canProceedStep2 && (
                  <ChevronRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
                )}
              </span>
            </Button>
            <button
              onClick={() => setCurrentStep(1)}
              className="w-full py-2 text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1"
            >
              <ChevronRight className="w-4 h-4 rotate-180" />
              {t.common.back}
            </button>
          </div>
        )}
      </motion.div>
    </main>
  );
}

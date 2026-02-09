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
  Play,
  X,
  Settings,
  AlertCircle,
  Mic2,
} from "lucide-react";
import { useSession } from "@/hooks/use-session";
import { useVisitorMemory } from "@/hooks/use-visitor-memory";
import { getVisitorId } from "@/lib/visitor";
import { useI18n } from "@/lib/i18n/context";
import { LanguageSelector } from "@/components/language-selector";
import { PreferencesDialog } from "@/components/preferences-dialog";
import { MuseumProfileCard } from "@/components/museum-profile-card";
import { PreVisitPlanner } from "@/components/pre-visit-planner";
import type { GuideCharacter } from "@/lib/tts/client";
import { getAllGuideCharacters, GUIDE_CHARACTERS } from "@/lib/tts/client";
import { VoicePreview } from "@/components/voice-preview";
import { DEFAULT_FIRST_TIMER_CONFIG } from "@/lib/first-timer";
import type { Language } from "@/lib/i18n/languages";
import type { VisitPlan } from "@/types/tour";
import { extractPipelineFailure, type PipelineFailure } from "@/lib/tour-pipeline";

// ── Types ────────────────────────────────────────────────────────────────────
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
  visitPlan?: VisitPlan;
  sessionId?: string;
  failedStep?: string;
  failedReason?: string;
}

// ── Preflight types ──────────────────────────────────────────────────────────
type PreflightStatus = "idle" | "checking" | "ready" | "failed";
interface PreflightIssue { code: string; message: string }
interface PreflightState {
  status: PreflightStatus;
  issues: PreflightIssue[];
  museumName?: string;
}

// ── Step indicator ───────────────────────────────────────────────────────────
function StepIndicator({ currentStep }: { currentStep: Step }) {
  const steps = [
    { num: 1, label: "Museum" },
    { num: 2, label: "Style" },
    { num: 3, label: "Go" },
  ];
  return (
    <div className="flex items-center justify-center gap-1 mb-8 px-2">
      {steps.map((step, idx) => (
        <div key={step.num} className="flex items-center shrink-0">
          <div
            className={`flex items-center justify-center w-8 h-8 rounded-full text-xs font-semibold transition-colors ${
              currentStep >= step.num
                ? "bg-[var(--terracotta)] text-white"
                : "bg-muted text-muted-foreground"
            }`}
          >
            {currentStep > step.num ? <Check className="w-4 h-4" /> : step.num}
          </div>
          <span
            className={`ml-1.5 text-xs ${
              currentStep >= step.num
                ? "text-foreground font-medium"
                : "text-muted-foreground"
            }`}
          >
            {step.label}
          </span>
          {idx < steps.length - 1 && (
            <div
              className={`w-6 h-0.5 mx-2 transition-colors ${
                currentStep > step.num ? "bg-[var(--terracotta)]" : "bg-muted"
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}

// ── Guide voice helpers ──────────────────────────────────────────────────────

/**
 * BROWSER TTS IS FORBIDDEN.
 *
 * All voice output MUST go through the approved neural TTS pipeline
 * (ElevenLabs or other approved provider).  This stub exists only so
 * call-sites compile — it intentionally does nothing.
 *
 * If a neural voice is unavailable, the UI falls back to text-only
 * display.  Silent is better than robotic.
 */
function speakBrowserTTS(_text: string, _lang: string) {
  if (process.env.NODE_ENV === "development") {
    console.warn(
      "[TTS] Browser speechSynthesis is FORBIDDEN. " +
      "Use the neural TTS pipeline via /api/voice/* endpoints instead. " +
      "Falling back to silent / text-only mode.",
    );
  }
  // Intentionally empty — never call window.speechSynthesis
}

const LAUNCH_GREETINGS: Record<string, Record<string, string>> = {
  warm: {
    en: "Hold on, let me put something special together for you.",
    es: "Espera, déjame preparar algo especial para ti.",
    he: "רגע, תן לי להכין משהו מיוחד בשבילך.",
  },
  professional: {
    en: "One moment. I'm reviewing the collection for your visit.",
    es: "Un momento. Estoy revisando la colección para su visita.",
    he: "רגע אחד. אני סוקר את האוסף לביקור שלך.",
  },
  storyteller: {
    en: "Give me a second — I'm finding the best stories to share.",
    es: "Dame un segundo — estoy buscando las mejores historias.",
    he: "תן לי שנייה — אני מחפש את הסיפורים הכי טובים.",
  },
  enthusiastic: {
    en: "Oh, this is gonna be great! Let me pick out the best stuff!",
    es: "¡Esto va a ser genial! ¡Déjame elegir lo mejor!",
    he: "אוי, זה יהיה מדהים! תן לי לבחור את הדברים הכי טובים!",
  },
};

const LAUNCH_CONFIRMATIONS: Record<string, Record<string, (title: string) => string>> = {
  warm: {
    en: (t) => `I've got a tour for you. Let's start with ${t}.`,
    es: (t) => `Tengo un recorrido para ti. Empecemos con ${t}.`,
    he: (t) => `יש לי סיור בשבילך. נתחיל עם ${t}.`,
  },
  professional: {
    en: (t) => `Your tour is ready. We'll begin at ${t}.`,
    es: (t) => `Su recorrido está listo. Comenzaremos en ${t}.`,
    he: (t) => `הסיור שלך מוכן. נתחיל ב${t}.`,
  },
  storyteller: {
    en: (t) => `I've got a story to tell you. It starts at ${t}.`,
    es: (t) => `Tengo una historia para contarte. Comienza en ${t}.`,
    he: (t) => `יש לי סיפור לספר לך. הוא מתחיל ב${t}.`,
  },
  enthusiastic: {
    en: (t) => `Yes! Got an amazing tour! First up — ${t}!`,
    es: (t) => `¡Sí! ¡Tengo un recorrido increíble! Primero — ${t}!`,
    he: (t) => `כן! יש לי סיור מדהים! ראשון — ${t}!`,
  },
};

const THINKING_PHRASES: Record<string, string[]> = {
  warm: [
    "Looking through the collection for you…",
    "Finding a nice route…",
    "Almost ready…",
  ],
  professional: [
    "Reviewing available exhibits…",
    "Optimizing the route…",
    "Finalizing selections…",
  ],
  storyteller: [
    "Searching for the best stories…",
    "Connecting the narrative thread…",
    "Weaving your journey…",
  ],
  enthusiastic: [
    "So many cool things to see!",
    "Mapping out the best route…",
    "This is going to be awesome…",
  ],
};

// ── Tour launch overlay ──────────────────────────────────────────────────────

interface TourLaunchOverlayProps {
  buildState: BuildState;
  guideCharacter: GuideCharacter;
  language: string;
  museumName: string;
  onNavigate: () => void;
  onDismissError: () => void;
}

function TourLaunchOverlay({
  buildState,
  guideCharacter,
  language,
  museumName,
  onNavigate,
  onDismissError,
}: TourLaunchOverlayProps) {
  type Phase = "greeting" | "building" | "reveal" | "error";
  const [phase, setPhase] = useState<Phase>("greeting");
  const [thinkingIdx, setThinkingIdx] = useState(0);
  const hasSpokenGreeting = useRef(false);
  const hasSpokenConfirmation = useRef(false);
  const onNavigateRef = useRef(onNavigate);
  onNavigateRef.current = onNavigate;

  const charInfo = GUIDE_CHARACTERS[guideCharacter];
  const greetingText =
    LAUNCH_GREETINGS[guideCharacter]?.[language] || LAUNCH_GREETINGS.warm.en;
  const thinkingPhrases =
    THINKING_PHRASES[guideCharacter] || THINKING_PHRASES.warm;

  // Browser TTS cleanup removed — FORBIDDEN.
  // Neural audio cleanup happens via the TTS pipeline.
  useEffect(() => {
    return () => {
      // no-op: browser speechSynthesis never started
    };
  }, []);

  // Phase 1 — speak greeting immediately
  useEffect(() => {
    if (!hasSpokenGreeting.current) {
      hasSpokenGreeting.current = true;
      speakBrowserTTS(greetingText, language);
    }
    const timer = setTimeout(() => {
      setPhase((p) => (p === "greeting" ? "building" : p));
    }, 1400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cycle thinking phrases during "building" phase
  useEffect(() => {
    if (phase !== "building") return;
    const interval = setInterval(() => {
      setThinkingIdx((i) => (i + 1) % thinkingPhrases.length);
    }, 2500);
    return () => clearInterval(interval);
  }, [phase, thinkingPhrases.length]);

  // Transition to "reveal" when visitPlan arrives
  useEffect(() => {
    if (
      buildState.visitPlan &&
      phase !== "reveal" &&
      phase !== "error"
    ) {
      setPhase("reveal");

      if (!hasSpokenConfirmation.current) {
        hasSpokenConfirmation.current = true;
        const firstStop = buildState.visitPlan.stops[0];
        const confirmFn =
          LAUNCH_CONFIRMATIONS[guideCharacter]?.[language] ||
          LAUNCH_CONFIRMATIONS.warm.en;
        speakBrowserTTS(
          confirmFn(firstStop?.title || "the first stop"),
          language,
        );
      }
    }
  }, [buildState.visitPlan, phase, guideCharacter, language]);

  // Auto-navigate 3 s after reveal
  useEffect(() => {
    if (phase !== "reveal") return;
    const timer = setTimeout(() => onNavigateRef.current(), 3000);
    return () => clearTimeout(timer);
  }, [phase]);

  // Error
  useEffect(() => {
    if (buildState.step === "error" && phase !== "error") {
      setPhase("error");
      // Browser speechSynthesis cancel removed — FORBIDDEN (never started).
    }
  }, [buildState.step, phase]);

  const firstStop = buildState.visitPlan?.stops[0];
  const totalStops = buildState.visitPlan?.stops.length || 0;
  const totalMin = buildState.visitPlan?.estimatedDurationMin || 0;

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-background z-50 flex flex-col items-center justify-center p-6"
    >
      {phase === "error" ? (
        /* ── Error state ───────────────────────────────────────────── */
        <>
          <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mb-6">
            <AlertCircle className="w-7 h-7 text-destructive" />
          </div>
          {buildState.failedStep && (
            <p className="text-sm font-medium text-destructive mb-2 px-3 py-1 bg-destructive/10 rounded-full">
              Failed at: {buildState.failedStep}
            </p>
          )}
          <h2 className="font-serif text-2xl text-foreground mb-2 text-center">
            Tour could not be created
          </h2>
          <p className="text-muted-foreground text-center max-w-xs leading-relaxed mb-6">
            {buildState.failedReason || buildState.message}
          </p>
          <Button
            variant="outline"
            onClick={onDismissError}
            className="min-h-[48px] px-8 text-base rounded-xl"
          >
            Try again
          </Button>
        </>
      ) : phase === "reveal" ? (
        /* ── Reveal — first stop preview ───────────────────────────── */
        <>
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-center mb-8"
          >
            <span className="text-4xl mb-3 block">{charInfo.emoji}</span>
            <p className="font-serif text-xl text-foreground">
              I&apos;ve got a tour for you.
            </p>
          </motion.div>

          {firstStop && (
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, type: "spring", damping: 20 }}
              className="w-full max-w-sm"
            >
              <div className="bg-card border border-border rounded-2xl p-5 shadow-lg">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-[var(--terracotta)] text-white flex items-center justify-center text-sm font-bold shrink-0">
                    1
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-lg text-foreground leading-tight">
                      {firstStop.title}
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {firstStop.sectionHint}
                    </p>
                    {firstStop.narrative?.emotionalHook && (
                      <p className="text-sm text-foreground/80 mt-2 italic line-clamp-2">
                        &ldquo;{firstStop.narrative.emotionalHook}&rdquo;
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-sm text-muted-foreground">
                  <span>{totalStops} stops · {totalMin} min</span>
                  <span className="truncate ml-2">{museumName}</span>
                </div>
              </div>
            </motion.div>
          )}

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            className="mt-6 flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Loader2 className="w-4 h-4 animate-spin" />
            Starting your tour…
          </motion.div>
        </>
      ) : (
        /* ── Greeting + Building phases ────────────────────────────── */
        <>
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", damping: 15, stiffness: 200 }}
            className="mb-6"
          >
            <div className="w-24 h-24 rounded-full bg-[var(--terracotta)]/10 flex items-center justify-center">
              <span className="text-5xl">{charInfo.emoji}</span>
            </div>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3"
          >
            {charInfo.name[language as "en" | "es" | "he"] || charInfo.name.en}
          </motion.p>

          <AnimatePresence mode="wait">
            {phase === "greeting" ? (
              <motion.p
                key="greeting"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="font-serif text-xl text-foreground text-center max-w-xs leading-relaxed"
              >
                {greetingText}
              </motion.p>
            ) : (
              <motion.p
                key={`thinking-${thinkingIdx}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="text-base text-muted-foreground text-center"
              >
                {thinkingPhrases[thinkingIdx]}
              </motion.p>
            )}
          </AnimatePresence>

          {/* Voice equalizer — the guide is "alive", not a dead spinner */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="mt-8 flex items-end gap-1"
          >
            {[0, 1, 2, 3, 4].map((i) => (
              <motion.div
                key={i}
                animate={{ height: [8, 20, 8] }}
                transition={{
                  duration: 0.8,
                  repeat: Infinity,
                  delay: i * 0.15,
                  ease: "easeInOut",
                }}
                className="w-1.5 bg-[var(--terracotta)]/60 rounded-full"
                style={{ height: 8 }}
              />
            ))}
          </motion.div>
        </>
      )}
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ═══════════════════════════════════════════════════════════════════════════════

export default function StartPage() {
  const router = useRouter();
  const { t, language } = useI18n();

  // Session
  const { session: activeSession, hasActiveSession, loading: sessionLoading, abandonSession } = useSession();

  // Step state
  const [currentStep, setCurrentStep] = useState<Step>(1);

  // Step 1: Museum
  const [museumInput, setMuseumInput] = useState("");
  const [selectedMuseum, setSelectedMuseum] = useState<Museum | null>(null);
  const [museumSuggestions, setMuseumSuggestions] = useState<Museum[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loadingLocation, setLoadingLocation] = useState(false);

  // Step 2: Three questions only
  const [duration, setDuration] = useState<TourDuration>(60);
  const [vibe, setVibe] = useState<TourVibe>("highlights");
  const [guideCharacter, setGuideCharacter] = useState<GuideCharacter>("warm");

  // Defaults (not shown in onboarding — adapts later)
  const socialMode = "solo";
  const audienceConfig = { type: "casual" as const };
  const firstTimerConfig = DEFAULT_FIRST_TIMER_CONFIG;

  // Step 3: Building + launch
  const [buildState, setBuildState] = useState<BuildState>({ step: "idle", message: "" });
  const sessionIdRef = useRef<string | null>(null);

  // Banner / dialog
  const [sessionBannerDismissed, setSessionBannerDismissed] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  // Visitor memory (used by PreferencesDialog through context)
  useVisitorMemory();

  // ── Preflight validation ────────────────────────────────────────────────
  const [preflight, setPreflight] = useState<PreflightState>({ status: "idle", issues: [] });

  const clientIssues: PreflightIssue[] = [];
  if (!selectedMuseum) {
    clientIssues.push({ code: "MISSING_MUSEUM", message: "Select a museum to continue." });
  }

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
          body: JSON.stringify({ museumId: selectedMuseum.id, preferences: { duration, vibe } }),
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

  const allIssues = [...clientIssues, ...(preflight.status === "failed" ? preflight.issues : [])];
  const preflightReady = preflight.status === "ready" && clientIssues.length === 0;

  // ── Museum search ───────────────────────────────────────────────────────
  useEffect(() => {
    async function fetchSuggestions() {
      if (museumInput.length < 2) { setMuseumSuggestions([]); setShowSuggestions(false); return; }
      try {
        const res = await fetch("/api/museum/resolve", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: museumInput }),
        });
        if (!res.ok) { setMuseumSuggestions([]); setShowSuggestions(false); return; }
        const data = await res.json();
        if (data.success && data.museums) { setMuseumSuggestions(data.museums); setShowSuggestions(true); }
        else { setMuseumSuggestions([]); setShowSuggestions(false); }
      } catch { setMuseumSuggestions([]); setShowSuggestions(false); }
    }
    const debounce = setTimeout(fetchSuggestions, 300);
    return () => clearTimeout(debounce);
  }, [museumInput]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/museum/resolve", { method: "GET" });
        const data = await res.json();
        if (data.success) setMuseumSuggestions(data.museums);
      } catch { /* ignore */ }
    })();
  }, []);

  // ── Handlers ────────────────────────────────────────────────────────────
  const selectMuseum = (museum: Museum) => {
    setSelectedMuseum(museum);
    setMuseumInput(`${museum.name}, ${museum.city}`);
    setShowSuggestions(false);
    setCurrentStep(2);
  };

  const handleUseLocation = useCallback(async () => {
    setLoadingLocation(true);
    setTimeout(() => {
      selectMuseum({ id: "aic", name: "Art Institute of Chicago", city: "Chicago" });
      setLoadingLocation(false);
    }, 1000);
  }, []);

  const handleResumeTour = useCallback(() => {
    if (!activeSession) return;
    sessionStorage.setItem("visitPlan", JSON.stringify(activeSession.visitPlan));
    sessionStorage.setItem("sessionId", activeSession.id);
    router.push(`/visit?museum=${activeSession.visitPlan.museumId}`);
  }, [activeSession, router]);

  const handleStartNewTour = useCallback(async () => {
    if (activeSession) await abandonSession();
    setSessionBannerDismissed(true);
  }, [activeSession, abandonSession]);

  const failBuild = (failure: PipelineFailure | null, fallbackMessage: string) => {
    setBuildState({
      step: "error", message: fallbackMessage,
      failedStep: failure?.stepLabel,
      failedReason: failure?.reason || fallbackMessage,
    });
    // No auto-dismiss — the overlay shows a "Try again" button instead
  };

  /** Called by the TourLaunchOverlay after the reveal animation finishes. */
  const handleLaunchNavigate = useCallback(() => {
    if (!selectedMuseum || !buildState.visitPlan) return;
    sessionStorage.setItem("visitPlan", JSON.stringify(buildState.visitPlan));
    if (sessionIdRef.current) sessionStorage.setItem("sessionId", sessionIdRef.current);
    sessionStorage.setItem("guideCharacter", guideCharacter);
    router.push(`/visit?museum=${selectedMuseum.id}&autoplay=true`);
  }, [selectedMuseum, buildState.visitPlan, guideCharacter, router]);

  const handleStartTour = async () => {
    if (!selectedMuseum || !preflightReady) return;
    try {
      setBuildState({ step: "resolving", message: "" });
      console.log("[Pipeline 1/5 →] Preferences received", { museum: selectedMuseum.id, duration, vibe, language });
      await new Promise((r) => setTimeout(r, 200)); // let overlay render

      setBuildState({ step: "syncing", message: "" });
      const syncRes = await fetch("/api/museum/sync", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ museumId: selectedMuseum.id, forceRefresh: true }),
      });
      let syncData = await syncRes.json();
      if (!syncData.success) {
        const retryRes = await fetch("/api/museum/sync", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ museumId: selectedMuseum.id, forceRefresh: false }),
        });
        syncData = await retryRes.json();
        if (!syncData.success) { failBuild(extractPipelineFailure(syncData), syncData.error || "Museum data could not be loaded."); return; }
      }

      setBuildState({ step: "generating", message: "" });
      const visitorId = getVisitorId();
      const generateRes = await fetch("/api/tour/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-visitor-id": visitorId, "x-language": language },
        body: JSON.stringify({
          museumId: selectedMuseum.id,
          preferences: {
            duration, vibe, language, socialMode, guideCharacter,
            audienceType: audienceConfig.type,
            isFirstTimer: firstTimerConfig.isFirstTime,
            avoidJargon: firstTimerConfig.avoidJargon,
            extraReassurance: firstTimerConfig.extraReassurance,
          },
        }),
      });
      const generateData = await generateRes.json();
      if (!generateData.success || !generateData.visitPlan) {
        failBuild(extractPipelineFailure(generateData), generateData.error || "Tour generation did not produce a valid plan.");
        return;
      }

      // Hand the plan to the overlay — it shows the first-stop reveal,
      // speaks confirmation, then calls handleLaunchNavigate.
      sessionIdRef.current = generateData.sessionId || null;
      setBuildState({ step: "done", message: "", visitPlan: generateData.visitPlan });
    } catch (err) {
      failBuild(null, err instanceof Error ? err.message : "A network error occurred. Please check your connection.");
    }
  };

  // ── Navigation gates ────────────────────────────────────────────────────
  const canProceedStep1 = !!selectedMuseum;
  const canProceedStep2 = preflightReady;

  // Guide character data for Q3
  const guideCharacters = getAllGuideCharacters();

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <main className="min-h-dvh bg-background flex flex-col">
      {/* Tour launch overlay — voice-first, no dead spinners */}
      <AnimatePresence>
        {buildState.step !== "idle" && (
          <TourLaunchOverlay
            buildState={buildState}
            guideCharacter={guideCharacter}
            language={language}
            museumName={selectedMuseum?.name || ""}
            onNavigate={handleLaunchNavigate}
            onDismissError={() => setBuildState({ step: "idle", message: "" })}
          />
        )}
      </AnimatePresence>

      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="px-5 pt-10 pb-2 safe-area-top"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--terracotta)]" />
            <span className="text-sm font-medium text-muted-foreground tracking-wide uppercase">
              MuseStream
            </span>
          </div>
          <div className="flex items-center gap-0.5">
            <Button
              variant="ghost"
              onClick={() => setPreferencesOpen(true)}
              className="min-h-[44px] min-w-[44px] p-2"
              aria-label="Settings"
            >
              <Settings className="w-5 h-5" />
            </Button>
            <LanguageSelector size="sm" variant="dropdown" compact />
          </div>
        </div>
      </motion.header>

      {/* Resume tour banner */}
      <AnimatePresence>
        {hasActiveSession && !sessionBannerDismissed && !sessionLoading && activeSession && (
          <motion.div
            initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }} className="px-6 mb-4"
          >
            <Card className="bg-[var(--sage)]/10 border-[var(--sage)]/30">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1">
                    <div className="p-2 rounded-full bg-[var(--sage)]/20 shrink-0 mt-0.5">
                      <Play className="w-4 h-4 text-[var(--sage)]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground text-sm">{t.start.resumeTour}</p>
                      <p className="text-xs text-muted-foreground truncate">{activeSession.visitPlan.museumName}</p>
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
                  <Button onClick={handleResumeTour} className="flex-1 h-12 bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white text-base">
                    <Play className="w-5 h-5 mr-1" />{t.start.resumeTour}
                  </Button>
                  <Button onClick={handleStartNewTour} variant="outline" className="flex-1 h-12 text-base">
                    {t.start.startTour}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Step indicator */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="px-6">
        <StepIndicator currentStep={currentStep} />
      </motion.div>

      {/* ═══ Step content ═══ */}
      <div className="flex-1 px-6 pb-52">
        <AnimatePresence mode="wait">
          {/* ──────────────── STEP 1: Select Museum ──────────────── */}
          {currentStep === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }} className="space-y-6"
            >
              <div className="text-center mb-4">
                <h2 className="font-serif text-2xl font-normal text-foreground mb-1">{t.start.title}</h2>
                <p className="text-sm text-muted-foreground">{t.start.subtitle}</p>
              </div>

              {/* Museum input */}
              <div className="relative">
                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground z-10" />
                <Input
                  type="text"
                  placeholder={t.start.searchPlaceholder}
                  value={museumInput}
                  onChange={(e) => { setMuseumInput(e.target.value); setSelectedMuseum(null); }}
                  onFocus={() => { if (museumSuggestions.length > 0) setShowSuggestions(true); }}
                  className="pl-12 h-14 text-base rounded-xl border-border bg-card"
                />
                <AnimatePresence>
                  {showSuggestions && museumSuggestions.length > 0 && !selectedMuseum && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setShowSuggestions(false)} />
                      <motion.div
                        initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-xl shadow-lg overflow-hidden z-50 max-h-80 overflow-y-auto"
                      >
                        <div className="p-2 space-y-1">
                          {museumSuggestions.slice(0, 8).map((museum) => (
                            <MuseumProfileCard
                              key={museum.id} museumId={museum.id}
                              fallbackName={museum.name} fallbackCity={museum.city}
                              compact onSelect={() => selectMuseum(museum)}
                            />
                          ))}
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

              <Button variant="outline" onClick={handleUseLocation} disabled={loadingLocation} className="w-full h-14 rounded-xl text-base">
                {loadingLocation ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Navigation className="w-5 h-5 mr-2" />}
                {t.start.nearMe}
              </Button>

              {selectedMuseum && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
                  <MuseumProfileCard
                    museumId={selectedMuseum.id} fallbackName={selectedMuseum.name}
                    fallbackCity={selectedMuseum.city} expanded isSelected
                  />
                </motion.div>
              )}
            </motion.div>
          )}

          {/* ──────────────── STEP 2: Three Questions ──────────────── */}
          {currentStep === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }} className="space-y-8"
            >
              <div className="text-center">
                <h2 className="text-xl font-medium text-foreground mb-1">
                  Three quick questions
                </h2>
                <p className="text-sm text-muted-foreground">
                  Everything else adjusts as you go.
                </p>
              </div>

              {/* ── Pre-visit planning panel ──────────────────────── */}
              {selectedMuseum && (
                <PreVisitPlanner
                  museumId={selectedMuseum.id}
                  selectedDuration={duration}
                  onTimeSelect={(m) => setDuration(m as TourDuration)}
                  compact
                />
              )}

              {/* ── Q1: How much time? ─────────────────────────────── */}
              <div className="space-y-3">
                <label className="text-base font-medium text-foreground flex items-center gap-2">
                  <Clock className="w-5 h-5 text-[var(--sage)]" />
                  How much time do you have?
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {([
                    { value: 30 as TourDuration, label: "30 min", desc: "Quick visit" },
                    { value: 60 as TourDuration, label: "1 hour", desc: "Standard" },
                    { value: 120 as TourDuration, label: "2 hours", desc: "Deep dive" },
                  ]).map((d) => (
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
                      }`}>{d.label}</p>
                      <p className="text-xs text-muted-foreground mt-1">{d.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* ── Q2: What are you most curious about? ──────────── */}
              <div className="space-y-3">
                <label className="text-base font-medium text-foreground flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[var(--sage)]" />
                  What are you most curious about?
                </label>
                <div className="space-y-2">
                  {([
                    { value: "highlights" as TourVibe, label: "The must-see pieces", desc: "Greatest hits, no FOMO" },
                    { value: "deep" as TourVibe, label: "Going deep on a few", desc: "Fewer stops, richer stories" },
                    { value: "chill" as TourVibe, label: "Just wandering", desc: "Relaxed, no pressure" },
                  ]).map((v) => (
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
                        <p className={`font-medium ${vibe === v.value ? "text-[var(--terracotta)]" : "text-foreground"}`}>
                          {v.label}
                        </p>
                        <p className="text-sm text-muted-foreground">{v.desc}</p>
                      </div>
                      {vibe === v.value && <Check className="w-5 h-5 text-[var(--terracotta)]" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* ── Q3: Choose your guide voice ────────────────── */}
              <div className="space-y-3">
                <label className="text-base font-medium text-foreground flex items-center gap-2">
                  <Mic2 className="w-5 h-5 text-[var(--sage)]" />
                  Choose your guide voice
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {guideCharacters.map((char) => {
                    const isSelected = guideCharacter === char.id;
                    return (
                      <button
                        key={char.id}
                        onClick={() => setGuideCharacter(char.id)}
                        className={`p-4 rounded-xl border-2 transition-all text-left relative ${
                          isSelected
                            ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5"
                            : "border-border hover:border-muted-foreground"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-2xl">{char.emoji}</span>
                          {/* Voice preview — plays a short audio sample */}
                          <VoicePreview
                            character={char.id}
                            language={language as Language}
                          />
                        </div>
                        <p className={`text-sm font-medium mt-2 ${
                          isSelected ? "text-[var(--terracotta)]" : "text-foreground"
                        }`}>
                          {char.name[language]}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {char.tagline[language]}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Preflight status */}
              {preflight.status === "checking" && (
                <div className="flex items-center justify-center gap-2 py-2">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Verifying museum data…</p>
                </div>
              )}
              {preflightReady && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex items-center justify-center gap-2 py-2 text-[var(--sage)]"
                >
                  <Check className="w-4 h-4" />
                  <p className="text-sm">Ready to go.</p>
                </motion.div>
              )}
              {preflight.status === "failed" && allIssues.length > 0 && (
                <div className="flex items-center gap-2 p-3 bg-destructive/10 rounded-xl">
                  <AlertCircle className="w-4 h-4 text-destructive shrink-0" />
                  <p className="text-sm text-destructive">{allIssues[0].message}</p>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ═══ Fixed bottom CTA ═══ */}
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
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
                ) : preflight.status === "checking" ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : allIssues.length > 0 ? (
                  <AlertCircle className="w-5 h-5" />
                ) : (
                  <Loader2 className="w-5 h-5 animate-spin" />
                )}
                {canProceedStep2
                  ? t.start.startTour
                  : preflight.status === "checking"
                    ? "Checking…"
                    : allIssues.length > 0
                      ? "Can't start yet"
                      : "Preparing…"}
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

      {/* Preferences dialog (for power users) */}
      <PreferencesDialog open={preferencesOpen} onOpenChange={setPreferencesOpen} />
    </main>
  );
}

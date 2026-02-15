"use client";

/**
 * =============================================================================
 * QUICK START PAGE - Tour in under 10 seconds
 * =============================================================================
 *
 * GOAL: Time to first spoken narration ≤ 10 seconds
 *
 * FLOW:
 * 1) Auto-detect location (0-2 seconds)
 * 2) Show museum with "Start my tour" button
 * 3) One tap to start
 * 4) Tour generates + starts speaking immediately
 *
 * DEFAULTS:
 * - Duration: 60 minutes
 * - Vibe: highlights
 * - Guide: warm
 * - Audience: casual
 *
 * Preferences can be refined AFTER the tour starts.
 *
 * HARDENING (matches start page & use-tour patterns):
 * - All fetches use safeFetchJSON (resilient to HTML 502, non-JSON bodies)
 * - Sync retries with forceRefresh:false on first failure
 * - Rate-limit 429 → dedicated FriendlyError flavor with countdown
 * - Offline → FriendlyError "network" flavor
 * - Timeouts via AbortSignal on all network calls
 * - Retry targets the FAILED step, not full restart
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  MapPin,
  Play,
  Loader2,
  Check,
  Settings,
  ChevronRight,
  Headphones,
  Sparkles,
} from "lucide-react";
import { FriendlyError, type ErrorFlavor } from "@/components/friendly-error";
import { useI18n } from "@/lib/i18n/context";
import { OnboardingDisclosure, useOnboardingGate } from "@/components/onboarding-disclosure";
import type { UILanguage } from "@/lib/i18n/languages";
import { getVisitorId } from "@/lib/visitor";
import { MuseumAvatar } from "@/components/museum-profile-card";
import { getMuseumProfile } from "@/lib/museum-profiles";
import { extractPipelineFailure, type PipelineFailure } from "@/lib/tour-pipeline";
import { safeFetchJSON, type SafeFetchError } from "@/lib/client-fetch";
import { resilientFetchJSON } from "@/lib/network/resilient-fetch";
import { RateLimitBanner, type RateLimitContext } from "@/components/rate-limit-banner";

// Types
interface Museum {
  id: string;
  name: string;
  city: string;
  country?: string;
}

type LoadingState =
  | "detecting"      // Finding your museum
  | "ready"          // Museum found, ready to start
  | "starting"       // Generating tour
  | "speaking"       // Tour started, first words playing
  | "manual"         // User wants to pick manually
  | "error";

// Quick defaults - can be refined after tour starts
const QUICK_DEFAULTS = {
  duration: 60,
  vibe: "highlights" as const,
  guideCharacter: "warm" as const,
  audienceType: "casual" as const,
  socialMode: "solo" as const,
};

/** Default timeout for API calls (ms). Museum WiFi can be slow. */
const FETCH_TIMEOUT_MS = 15_000;

export default function QuickStartPage() {
  const router = useRouter();
  const { language } = useI18n();

  // Onboarding gate — AI disclosure must be seen before any tour
  const { needsOnboarding, completeOnboarding, loading: onboardingLoading } = useOnboardingGate();

  const [state, setState] = useState<LoadingState>("detecting");
  const [museum, setMuseum] = useState<Museum | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [errorFlavor, setErrorFlavor] = useState<ErrorFlavor>("tour");
  const [startTime] = useState(Date.now());
  const [elapsedTime, setElapsedTime] = useState(0);

  // Rate-limit state — mirrors use-tour.ts pattern
  const [rateLimitInfo, setRateLimitInfo] = useState({
    active: false,
    retryAfterSec: 0,
    message: "",
    context: "tour-gen" as RateLimitContext,
  });

  // Track which step failed so retry targets the right step
  const failedStepRef = useRef<"detect" | "start" | null>(null);

  // Track elapsed time for the 10-second goal
  useEffect(() => {
    const interval = setInterval(() => {
      setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
    }, 100);
    return () => clearInterval(interval);
  }, [startTime]);

  // Auto-detect museum on mount
  useEffect(() => {
    detectMuseum();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ═══════════════════════════════════════════════════════════════════════════
  // HELPERS
  // ═══════════════════════════════════════════════════════════════════════════

  /** Classify an error and set the appropriate FriendlyError flavor. */
  const failWithError = useCallback((
    err: unknown,
    fallback: string,
    step: "detect" | "start",
  ) => {
    failedStepRef.current = step;

    const sfErr = err as SafeFetchError;

    // 429 rate-limit → dedicated countdown
    if (sfErr?.status === 429) {
      setRateLimitInfo({
        active: true,
        retryAfterSec: sfErr.retryAfterSec || 30,
        message: sfErr.message,
        context: "tour-gen",
      });
      setErrorFlavor("rate-limit");
      setErrorMessage(sfErr.message);
      setState("error");
      return;
    }

    // Offline → "network" flavor
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setErrorFlavor("network");
      setErrorMessage("");
      setState("error");
      return;
    }

    // Generic
    setErrorFlavor("tour");
    setErrorMessage(err instanceof Error ? err.message : fallback);
    setState("error");
  }, []);

  // ═══════════════════════════════════════════════════════════════════════════
  // MUSEUM DETECTION — hardened
  // ═══════════════════════════════════════════════════════════════════════════

  const detectMuseum = useCallback(async () => {
    setState("detecting");

    try {
      // Try to get user's location
      if ("geolocation" in navigator) {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            timeout: 3000, // 3 second timeout — fast!
            enableHighAccuracy: false,
          });
        }).catch(() => null);

        if (position) {
          // Call API to find nearest museum — resilient fetch with retries
          try {
            const { data } = await resilientFetchJSON<{
              success: boolean;
              museum?: Museum;
            }>("/api/museum/nearby", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                lat: position.coords.latitude,
                lng: position.coords.longitude,
              }),
              circuitKey: "musestream:nearby",
            });

            if (data.success && data.museum) {
              setMuseum(data.museum);
              setState("ready");
              return;
            }
          } catch {
            // Nearby failed — fall through to museum list
          }
        }
      }

      // Fallback: get most popular museum or first available
      const { data: fallbackData } = await resilientFetchJSON<{
        success: boolean;
        museums?: Museum[];
      }>("/api/museum/resolve", {
        method: "GET",
        circuitKey: "musestream:resolve",
      });

      if (fallbackData.success && fallbackData.museums?.length) {
        // Use first museum (sorted by popularity or verified data)
        setMuseum(fallbackData.museums[0]);
        setState("ready");
      } else {
        setState("manual");
      }
    } catch (err) {
      console.error("Museum detection error:", err);
      // If we're offline, show the network error; otherwise manual selection
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        failWithError(err, "Museum detection failed", "detect");
      } else {
        setState("manual");
      }
    }
  }, [failWithError]);

  // ═══════════════════════════════════════════════════════════════════════════
  // TOUR GENERATION — hardened to match start page
  // ═══════════════════════════════════════════════════════════════════════════

  const handleStartTour = useCallback(async () => {
    if (!museum) return;

    setState("starting");

    try {
      // ── Step 1: Sync museum data ──
      // Retry with cache on first failure (matches start page pattern)
      let syncData: { success: boolean; error?: string };
      try {
        // resilientFetchJSON handles retries with exponential backoff
        const syncResult = await resilientFetchJSON<{ success: boolean; error?: string }>(
          "/api/museum/sync",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              museumId: museum.id,
              forceRefresh: false, // Use cache for speed
            }),
            circuitKey: "musestream:sync",
          },
        );
        syncData = syncResult.data;
      } catch (syncErr) {
        // Final fallback: try from cache (with fresh resilient fetch)
        const retryResult = await resilientFetchJSON<{ success: boolean; error?: string }>(
          "/api/museum/sync",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              museumId: museum.id,
              forceRefresh: false,
            }),
            circuitKey: "musestream:sync",
            maxRetries: 2,
          },
        );
        syncData = retryResult.data;
      }

      if (!syncData.success) {
        const pf = extractPipelineFailure(syncData);
        throw new Error(
          pf?.reason ||
          syncData.error ||
          "Museum data could not be loaded. Check your connection and try again.",
        );
      }

      // ── Step 2: Generate tour ──
      const visitorId = getVisitorId();
      const { data: generateData } = await resilientFetchJSON<{
        success: boolean;
        visitPlan?: { museumId: string; [key: string]: unknown };
        sessionId?: string;
        error?: string;
      }>("/api/tour/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-visitor-id": visitorId,
          "x-language": language,
        },
        body: JSON.stringify({
          museumId: museum.id,
          preferences: {
            ...QUICK_DEFAULTS,
            language,
          },
          quickStart: true, // Signal for faster generation
        }),
        circuitKey: "musestream:generate",
        maxRetries: 2, // generate is expensive — fewer retries
      });

      if (!generateData.success || !generateData.visitPlan) {
        const pf = extractPipelineFailure(generateData);
        if (pf) {
          throw new Error(pf.reason);
        }
        throw new Error(
          generateData.error ||
          "Tour generation did not produce a valid plan.",
        );
      }

      // ── Success! ──
      setState("speaking");

      // Store tour data
      sessionStorage.setItem("visitPlan", JSON.stringify(generateData.visitPlan));
      if (generateData.sessionId) {
        sessionStorage.setItem("sessionId", generateData.sessionId);
      }
      sessionStorage.setItem("guideCharacter", QUICK_DEFAULTS.guideCharacter);
      sessionStorage.setItem("quickStarted", "true"); // Flag for showing preferences later

      // Navigate immediately — visit page will auto-play
      router.push(`/visit?museum=${museum.id}&autoplay=true`);
    } catch (err) {
      console.error("Quick start error:", err);
      failWithError(err, "A network error occurred. Please check your connection.", "start");
    }
  }, [museum, language, router, failWithError]);

  // ═══════════════════════════════════════════════════════════════════════════
  // NAVIGATION / RETRY
  // ═══════════════════════════════════════════════════════════════════════════

  const handleManualSelect = () => {
    router.push("/start");
  };

  const handleChangeMuseum = () => {
    router.push("/start");
  };

  /**
   * Retry targets the FAILED step — not a full restart.
   * - Detection error → re-detect museum
   * - Tour start error → re-start tour (museum already detected)
   */
  const handleRetry = useCallback(() => {
    setErrorMessage("");
    setErrorFlavor("tour");
    setRateLimitInfo({ active: false, retryAfterSec: 0, message: "", context: "tour-gen" });

    if (failedStepRef.current === "start" && museum) {
      // Museum was already detected — retry from generation
      handleStartTour();
    } else {
      // Re-detect museum
      detectMuseum();
    }
  }, [museum, handleStartTour, detectMuseum]);

  const profile = museum ? getMuseumProfile(museum.id) : null;

  return (
    <main className="min-h-dvh bg-background flex flex-col items-center justify-center p-6 safe-area-inset">
      {/* ── Onboarding AI disclosure — shown once, gates everything ── */}
      <AnimatePresence>
        {!onboardingLoading && needsOnboarding && (
          <OnboardingDisclosure
            language={language as UILanguage}
            onComplete={completeOnboarding}
          />
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {/* DETECTING STATE */}
        {state === "detecting" && (() => {
          const qc: Record<string, { finding: string; moment: string }> = {
            en: { finding: "Finding your museum...", moment: "This takes just a moment" },
            es: { finding: "Buscando tu museo...", moment: "Solo un momento" },
            he: { finding: "...מחפש את המוזיאון שלך", moment: "זה לוקח רק רגע" },
          };
          const q = qc[language] ?? qc.en;
          return (
            <motion.div
              key="detecting"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="text-center"
            >
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="mb-6 inline-block"
              >
                <MapPin className="w-12 h-12 text-[var(--terracotta)]" />
              </motion.div>
              <h1 className="font-serif text-2xl text-foreground mb-2">
                {q.finding}
              </h1>
              <p className="text-muted-foreground text-sm">
                {q.moment}
              </p>
            </motion.div>
          );
        })()}

        {/* READY STATE - Museum found */}
        {state === "ready" && museum && (() => {
          const qc: Record<string, { verified: string; startTour: string; tourLen: string; highlights: string; customize: string }> = {
            en: { verified: "Verified museum data", startTour: "Start My Tour", tourLen: "60 min tour", highlights: "Highlights", customize: "Different museum or customize" },
            es: { verified: "Datos del museo verificados", startTour: "Iniciar mi recorrido", tourLen: "Recorrido de 60 min", highlights: "Destacados", customize: "Otro museo o personalizar" },
            he: { verified: "נתוני מוזיאון מאומתים", startTour: "התחל את הסיור שלי", tourLen: "סיור של 60 דק׳", highlights: "דגשים", customize: "מוזיאון אחר או התאמה אישית" },
          };
          const q = qc[language] ?? qc.en;
          return (
            <motion.div
              key="ready"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="text-center w-full max-w-sm"
            >
              <motion.div
                initial={{ scale: 0.9 }}
                animate={{ scale: 1 }}
                className="mb-8"
              >
                <div className="flex items-center justify-center mb-4">
                  <MuseumAvatar
                    museumId={museum.id}
                    size="lg"
                    className="ring-4 ring-[var(--sage)]/30"
                  />
                </div>
                <h1 className="font-serif text-2xl text-foreground mb-1">
                  {museum.name}
                </h1>
                <p className="text-muted-foreground text-sm flex items-center justify-center gap-1">
                  <MapPin className="w-4 h-4" />
                  {museum.city}
                </p>
                {profile?.verified && (
                  <div className="flex items-center justify-center gap-1 mt-2 text-xs text-[var(--sage)]">
                    <Check className="w-3 h-3" />
                    {q.verified}
                  </div>
                )}
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
              >
                <Button
                  onClick={handleStartTour}
                  className="w-full h-20 text-xl font-bold rounded-2xl bg-gradient-to-r from-[var(--terracotta)] to-[#C94C32] hover:from-[#D96248] hover:to-[#B84028] text-white shadow-xl shadow-[var(--terracotta)]/30 group"
                >
                  <span className="flex items-center gap-3">
                    <Play className="w-8 h-8 group-hover:scale-110 transition-transform" />
                    {q.startTour}
                    <ChevronRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
                  </span>
                </Button>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="mt-6 flex items-center justify-center gap-4 text-xs text-muted-foreground"
              >
                <span className="flex items-center gap-1">
                  <Headphones className="w-4 h-4" />
                  {q.tourLen}
                </span>
                <span className="flex items-center gap-1">
                  <Sparkles className="w-4 h-4" />
                  {q.highlights}
                </span>
              </motion.div>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
                className="mt-8"
              >
                <button
                  onClick={handleChangeMuseum}
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 mx-auto"
                >
                  <Settings className="w-4 h-4" />
                  {q.customize}
                </button>
              </motion.div>
            </motion.div>
          );
        })()}

        {/* STARTING STATE - Generating tour */}
        {state === "starting" && (() => {
          const qc: Record<string, { creating: string; speakingSoon: string }> = {
            en: { creating: "Creating your tour...", speakingSoon: "Your guide will start speaking in moments" },
            es: { creating: "Creando tu recorrido...", speakingSoon: "Tu guía empezará a hablar en un momento" },
            he: { creating: "...יוצר את הסיור שלך", speakingSoon: "המדריך שלך יתחיל לדבר בעוד רגע" },
          };
          const q = qc[language] ?? qc.en;
          return (
            <motion.div
              key="starting"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="text-center"
            >
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                className="mb-6 inline-block"
              >
                <Loader2 className="w-12 h-12 text-[var(--terracotta)]" />
              </motion.div>
              <h1 className="font-serif text-2xl text-foreground mb-2">
                {q.creating}
              </h1>
              <p className="text-muted-foreground text-sm">
                {q.speakingSoon}
              </p>

              <div className="mt-6 text-xs text-muted-foreground">
                {elapsedTime}s
              </div>
            </motion.div>
          );
        })()}

        {/* MANUAL STATE - Need to pick museum */}
        {state === "manual" && (() => {
          const qc: Record<string, { whichMuseum: string; noLocation: string; chooseMuseum: string }> = {
            en: { whichMuseum: "Which museum are you visiting?", noLocation: "We couldn\u2019t detect your location", chooseMuseum: "Choose a Museum" },
            es: { whichMuseum: "¿Qué museo estás visitando?", noLocation: "No pudimos detectar tu ubicación", chooseMuseum: "Elegir un museo" },
            he: { whichMuseum: "?באיזה מוזיאון אתה מבקר", noLocation: "לא הצלחנו לזהות את המיקום שלך", chooseMuseum: "בחר מוזיאון" },
          };
          const q = qc[language] ?? qc.en;
          return (
            <motion.div
              key="manual"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="text-center"
            >
              <div className="mb-6">
                <MapPin className="w-12 h-12 text-muted-foreground mx-auto" />
              </div>
              <h1 className="font-serif text-2xl text-foreground mb-2">
                {q.whichMuseum}
              </h1>
              <p className="text-muted-foreground text-sm mb-8">
                {q.noLocation}
              </p>
              <Button
                onClick={handleManualSelect}
                className="w-full max-w-xs h-14 text-lg rounded-xl"
              >
                {q.chooseMuseum}
              </Button>
            </motion.div>
          );
        })()}

        {/* ERROR STATE — flavor-aware */}
        {state === "error" && (
          <motion.div
            key="error"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full max-w-sm mx-auto"
          >
            {/* Rate-limit countdown banner (when applicable) */}
            {rateLimitInfo.active && (
              <div className="mb-4">
                <RateLimitBanner
                  active={rateLimitInfo.active}
                  context={rateLimitInfo.context}
                  retryAfterSec={rateLimitInfo.retryAfterSec}
                  serverMessage={rateLimitInfo.message}
                  onExpired={() =>
                    setRateLimitInfo((prev) => ({ ...prev, active: false }))
                  }
                />
              </div>
            )}

            <FriendlyError
              flavor={errorFlavor}
              body={errorMessage || undefined}
              onRetry={handleRetry}
              onGoHome={handleManualSelect}
              fullScreen={false}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Timer in corner during development */}
      {process.env.NODE_ENV === "development" && (
        <div className="fixed bottom-4 right-4 bg-black/80 text-white text-xs px-2 py-1 rounded font-mono">
          {elapsedTime}s / 10s goal
        </div>
      )}
    </main>
  );
}

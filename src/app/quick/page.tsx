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
 */

import { useState, useEffect, useCallback } from "react";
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
  RefreshCw,
  AlertCircle,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { getVisitorId } from "@/lib/visitor";
import { MuseumAvatar } from "@/components/museum-profile-card";
import { getMuseumProfile } from "@/lib/museum-profiles";
import { extractPipelineFailure, type PipelineFailure } from "@/lib/tour-pipeline";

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

export default function QuickStartPage() {
  const router = useRouter();
  const { language } = useI18n();
  
  const [state, setState] = useState<LoadingState>("detecting");
  const [museum, setMuseum] = useState<Museum | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [startTime] = useState(Date.now());
  const [elapsedTime, setElapsedTime] = useState(0);
  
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
  }, []);

  // Detect museum from location or default
  const detectMuseum = useCallback(async () => {
    setState("detecting");
    
    try {
      // Try to get user's location
      if ("geolocation" in navigator) {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            timeout: 3000, // 3 second timeout - fast!
            enableHighAccuracy: false,
          });
        }).catch(() => null);
        
        if (position) {
          // Call API to find nearest museum
          const res = await fetch("/api/museum/nearby", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              lat: position.coords.latitude,
              lng: position.coords.longitude,
            }),
          });
          
          if (res.ok) {
            const data = await res.json();
            if (data.success && data.museum) {
              setMuseum(data.museum);
              setState("ready");
              return;
            }
          }
        }
      }
      
      // Fallback: get most popular museum or first available
      const fallbackRes = await fetch("/api/museum/resolve", { method: "GET" });
      const fallbackData = await fallbackRes.json();
      
      if (fallbackData.success && fallbackData.museums?.length > 0) {
        // Use first museum (should be sorted by popularity or verified data)
        setMuseum(fallbackData.museums[0]);
        setState("ready");
      } else {
        setState("manual");
      }
    } catch (err) {
      console.error("Museum detection error:", err);
      setState("manual");
    }
  }, []);

  // Start tour immediately with defaults
  const handleStartTour = async () => {
    if (!museum) return;
    
    setState("starting");
    
    try {
      // Sync museum data (quick, use cached if available)
      const syncRes = await fetch("/api/museum/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          museumId: museum.id,
          forceRefresh: false, // Use cache for speed
        }),
      });
      
      const syncData = await syncRes.json();
      if (!syncData.success) {
        const pf = extractPipelineFailure(syncData);
        throw new Error(
          pf?.reason ||
          syncData.error ||
          "Museum data could not be loaded. Check your connection and try again.",
        );
      }

      // Generate tour with defaults
      const visitorId = getVisitorId();
      const generateRes = await fetch("/api/tour/generate", {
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
      });
      
      const generateData = await generateRes.json();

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

      // Success!
      setState("speaking");
      
      // Store tour data
      sessionStorage.setItem("visitPlan", JSON.stringify(generateData.visitPlan));
      if (generateData.sessionId) {
        sessionStorage.setItem("sessionId", generateData.sessionId);
      }
      sessionStorage.setItem("guideCharacter", QUICK_DEFAULTS.guideCharacter);
      sessionStorage.setItem("quickStarted", "true"); // Flag for showing preferences later
      
      // Navigate immediately - visit page will auto-play
      router.push(`/visit?museum=${museum.id}&autoplay=true`);
      
    } catch (err) {
      console.error("Quick start error:", err);
      setErrorMessage(err instanceof Error ? err.message : "A network error occurred. Please check your connection.");
      setState("error");
    }
  };

  // Switch to manual mode
  const handleManualSelect = () => {
    router.push("/start");
  };

  // Change detected museum
  const handleChangeMuseum = () => {
    router.push("/start");
  };

  // Retry after error
  const handleRetry = () => {
    setErrorMessage("");
    detectMuseum();
  };

  const profile = museum ? getMuseumProfile(museum.id) : null;

  return (
    <main className="min-h-dvh bg-background flex flex-col items-center justify-center p-6 safe-area-inset">
      <AnimatePresence mode="wait">
        {/* DETECTING STATE */}
        {state === "detecting" && (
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
              Finding your museum...
            </h1>
            <p className="text-muted-foreground text-sm">
              This takes just a moment
            </p>
          </motion.div>
        )}

        {/* READY STATE - Museum found */}
        {state === "ready" && museum && (
          <motion.div
            key="ready"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="text-center w-full max-w-sm"
          >
            {/* Museum card */}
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
                  Verified museum data
                </div>
              )}
            </motion.div>

            {/* Big start button */}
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
                  Start My Tour
                  <ChevronRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
                </span>
              </Button>
            </motion.div>

            {/* Quick info */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
              className="mt-6 flex items-center justify-center gap-4 text-xs text-muted-foreground"
            >
              <span className="flex items-center gap-1">
                <Headphones className="w-4 h-4" />
                60 min tour
              </span>
              <span className="flex items-center gap-1">
                <Sparkles className="w-4 h-4" />
                Highlights
              </span>
            </motion.div>

            {/* Change museum / customize link */}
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
                Different museum or customize
              </button>
            </motion.div>
          </motion.div>
        )}

        {/* STARTING STATE - Generating tour */}
        {state === "starting" && (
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
              Creating your tour...
            </h1>
            <p className="text-muted-foreground text-sm">
              Your guide will start speaking in moments
            </p>
            
            {/* Elapsed time indicator */}
            <div className="mt-6 text-xs text-muted-foreground">
              {elapsedTime}s
            </div>
          </motion.div>
        )}

        {/* MANUAL STATE - Need to pick museum */}
        {state === "manual" && (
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
              Which museum are you visiting?
            </h1>
            <p className="text-muted-foreground text-sm mb-8">
              We couldn&apos;t detect your location
            </p>
            <Button
              onClick={handleManualSelect}
              className="w-full max-w-xs h-14 text-lg rounded-xl"
            >
              Choose a Museum
            </Button>
          </motion.div>
        )}

        {/* ERROR STATE */}
        {state === "error" && (
          <motion.div
            key="error"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="text-center"
          >
            <div className="mb-6 w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center mx-auto">
              <AlertCircle className="w-8 h-8 text-destructive" />
            </div>
            <h1 className="font-serif text-2xl text-foreground mb-2">
              Tour could not be created
            </h1>
            <p className="text-muted-foreground text-base mb-8 max-w-xs mx-auto leading-relaxed">
              {errorMessage}
            </p>
            <div className="flex gap-3 justify-center">
              <Button
                onClick={handleRetry}
                variant="outline"
                className="flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Try Again
              </Button>
              <Button
                onClick={handleManualSelect}
              >
                Choose Manually
              </Button>
            </div>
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

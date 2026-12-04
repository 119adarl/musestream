"use client";

/**
 * =============================================================================
 * AR NAVIGATION OVERLAY
 * =============================================================================
 *
 * Full-screen AR navigation component that renders the camera feed + directional
 * arrows when the device supports AR, with graceful fallback to the existing
 * NavigationCard (2D map + step-by-step directions) when it doesn't.
 *
 * Layout (AR active):
 * ┌─────────────────────────────────┐
 * │  Camera video feed (full screen) │
 * │  ┌───────────────────────────┐  │
 * │  │   Canvas overlay          │  │
 * │  │   (direction arrow,       │  │
 * │  │    distance, timer)       │  │
 * │  └───────────────────────────┘  │
 * │  ┌───┐  ┌─────────┐  ┌─────┐  │
 * │  │ X │  │ Steps: 3 │  │2:00 │  │  ← HUD bar
 * │  └───┘  └─────────┘  └─────┘  │
 * │  ┌───────────────────────────┐  │
 * │  │      I'm there ✓         │  │  ← Arrive button
 * │  └───────────────────────────┘  │
 * └─────────────────────────────────┘
 *
 * Fallback (no AR):
 *   → Renders the existing NavigationCard component
 *
 * =============================================================================
 */

import React, { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Camera,
  CameraOff,
  Navigation,
  X,
  Check,
  Footprints,
  Timer,
  AlertCircle,
  MapPin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useARNavigation } from "@/hooks/use-ar-navigation";
import { NavigationCard } from "@/components/navigation-card";
import type { NavigationContext } from "@/lib/navigation-engine";

// =============================================================================
// PROPS
// =============================================================================

interface ARNavigationProps {
  /** Navigation context from buildNavigationContext() */
  nav: NavigationContext;
  /** Pass-by narration text (while walking) */
  passBy?: string;
  /** Called when user arrives at destination */
  onArrive: () => void;
  /** Whether narration is currently speaking */
  isSpeaking?: boolean;
  /** Walking progress (0-1) */
  walkingProgress?: number;
  /** Additional class name */
  className?: string;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function ARNavigation({
  nav,
  passBy,
  onArrive,
  isSpeaking = false,
  walkingProgress = 0,
  className,
}: ARNavigationProps) {
  const [arDismissed, setArDismissed] = useState(false);

  // Destructured so the refs (videoRef/canvasRef) are passed straight to the
  // elements and never read through a wrapper object during render.
  const {
    isAvailable: arAvailable,
    sessionState: arSessionState,
    state: arState,
    videoRef,
    canvasRef,
    start: startAR,
    stop: stopAR,
    fallbackMode,
    pedometer,
    remainingBurstMs,
    inCooldown,
    error: arError,
  } = useARNavigation({
    navContext: nav,
    onArrive,
    enabled: !arDismissed,
  });

  const handleStartAR = useCallback(async () => {
    await startAR();
  }, [startAR]);

  const handleStopAR = useCallback(() => {
    stopAR();
  }, [stopAR]);

  const handleDismissAR = useCallback(() => {
    stopAR();
    setArDismissed(true);
  }, [stopAR]);

  // ── Fallback: standard NavigationCard ──────────────────
  if (!arAvailable || arDismissed || fallbackMode !== "ar") {
    return (
      <div className={className}>
        {/* Show AR start button if available but not active */}
        {arAvailable && !arDismissed && arSessionState === "idle" && (
          <button
            onClick={handleStartAR}
            className="flex items-center gap-2 text-xs text-[var(--sage)] hover:text-[var(--sage)]/80 mb-2 px-1 transition-colors"
          >
            <Camera className="w-3.5 h-3.5" />
            Open AR navigation
          </button>
        )}

        {/* Cooldown notice */}
        {inCooldown && (
          <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-2 mb-2">
            <Timer className="w-3.5 h-3.5" />
            AR cooling down — saving battery. Try again in a moment.
          </div>
        )}

        {/* Error notice */}
        {arError && (
          <div className="flex items-center gap-2 text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2 mb-2">
            <AlertCircle className="w-3.5 h-3.5" />
            {arError}
          </div>
        )}

        <NavigationCard
          nav={nav}
          passBy={passBy}
          onArrive={onArrive}
          isSpeaking={isSpeaking}
          walkingProgress={walkingProgress}
        />
      </div>
    );
  }

  // ── AR active: full-screen overlay ─────────────────────
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className={cn(
          "fixed inset-0 z-50 bg-black",
          className,
        )}
      >
        {/* Camera feed */}
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover"
          playsInline
          muted
          autoPlay
        />

        {/* Canvas overlay (arrows, distance, timer) */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />

        {/* Top HUD bar */}
        <div className="absolute top-0 left-0 right-0 flex items-center justify-between px-4 pt-safe-top pb-2 bg-gradient-to-b from-black/60 to-transparent">
          {/* Close button */}
          <button
            onClick={handleDismissAR}
            className="w-10 h-10 rounded-full bg-black/40 backdrop-blur flex items-center justify-center text-white"
            aria-label="Close AR navigation"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Destination */}
          <div className="flex-1 text-center px-4">
            <p className="text-white text-sm font-medium truncate">
              {nav.sequence.toTitle}
            </p>
            <p className="text-white/60 text-xs">
              {nav.sequence.toSection}
            </p>
          </div>

          {/* Burst timer */}
          <div className={cn(
            "text-sm font-mono px-2 py-1 rounded-lg",
            remainingBurstMs < 30_000
              ? "bg-red-500/30 text-red-200"
              : "bg-black/40 backdrop-blur text-white/80",
          )}>
            <Timer className="w-3 h-3 inline mr-1" />
            {formatTimer(remainingBurstMs)}
          </div>
        </div>

        {/* Bottom bar */}
        <div className="absolute bottom-0 left-0 right-0 px-4 pb-safe-bottom pt-4 bg-gradient-to-t from-black/70 to-transparent">
          {/* Step indicator + pedometer */}
          <div className="flex items-center justify-between mb-3 text-white/70 text-xs">
            <div className="flex items-center gap-1.5">
              <Footprints className="w-3.5 h-3.5" />
              <span>{pedometer?.totalSteps || 0} steps</span>
              {pedometer?.distanceMeters ? (
                <span className="text-white/50">
                  ({Math.round(pedometer.distanceMeters)}m)
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              <span>
                {arState?.direction?.distanceMeters
                  ? `~${Math.round(arState.direction.distanceMeters)}m`
                  : "Calculating..."}
              </span>
            </div>
          </div>

          {/* Direction text */}
          {arState?.direction?.directionText && (
            <p className="text-white text-center text-sm mb-3 font-medium">
              {arState.direction.directionText}
            </p>
          )}

          {/* Action buttons */}
          <div className="flex gap-3">
            <Button
              onClick={handleStopAR}
              variant="outline"
              className="flex-1 h-14 rounded-xl border-white/20 text-white bg-white/10 backdrop-blur hover:bg-white/20"
            >
              <CameraOff className="w-4 h-4 mr-2" />
              Switch to Map
            </Button>

            <Button
              onClick={onArrive}
              className="flex-1 h-14 rounded-xl bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white font-medium"
            >
              <Check className="w-5 h-5 mr-2" />
              I&apos;m there
            </Button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

// =============================================================================
// HELPERS
// =============================================================================

function formatTimer(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  return `${min}:${sec.toString().padStart(2, "0")}`;
}

"use client";

/**
 * =============================================================================
 * FRIENDLY ERROR COMPONENT
 * =============================================================================
 *
 * The single source of truth for all error UI across the app.
 *
 * Rules:
 * - Friendly language only. No jargon, no codes, no stack traces.
 * - Clear recovery steps (numbered, actionable).
 * - Calm and trustworthy even when something breaks.
 * - Museum-themed warmth — terracotta, sage, serif headings.
 */

import { motion } from "framer-motion";
import { RotateCcw, Home, WifiOff, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";

// =============================================================================
// TYPES
// =============================================================================

export type ErrorFlavor =
  | "general"     // Default: something unexpected
  | "network"     // Offline or fetch failed
  | "tour"        // Tour generation or playback issue
  | "audio"       // TTS or microphone problem
  | "not-found";  // Page doesn't exist

interface FriendlyErrorProps {
  /** Which flavor of error to display */
  flavor?: ErrorFlavor;
  /** Override the heading */
  heading?: string;
  /** Override the body text */
  body?: string;
  /** Called when user taps "Try again" */
  onRetry?: () => void;
  /** Called when user taps "Go home" / navigates away */
  onGoHome?: () => void;
  /** Whether this is full-screen (vs. inline card) */
  fullScreen?: boolean;
}

// =============================================================================
// COPY — warm, human, zero jargon
// =============================================================================

const COPY: Record<ErrorFlavor, { emoji: string; heading: string; body: string; steps: string[] }> = {
  general: {
    emoji: "🌿",
    heading: "We hit a small bump",
    body: "Something didn\u2019t work as expected. It\u2019s not your fault \u2014 let\u2019s try again.",
    steps: [
      "Tap \u201CTry again\u201D below.",
      "If that doesn\u2019t help, head back to the start.",
      "Still stuck? Close the app and reopen it.",
    ],
  },
  network: {
    emoji: "📡",
    heading: "Can\u2019t reach the internet",
    body: "Your connection dropped for a moment. This happens \u2014 especially inside museums with thick walls.",
    steps: [
      "Check your Wi-Fi or mobile data.",
      "Move closer to a doorway or window.",
      "Tap \u201CTry again\u201D when you\u2019re back online.",
    ],
  },
  tour: {
    emoji: "🗺️",
    heading: "Tour couldn\u2019t load",
    body: "We weren\u2019t able to set up your tour this time. Let\u2019s give it another shot.",
    steps: [
      "Tap \u201CTry again\u201D \u2014 it often works on the second try.",
      "If the museum is new to us, try a shorter tour.",
      "Head back and pick a different museum if needed.",
    ],
  },
  audio: {
    emoji: "🔇",
    heading: "Audio isn\u2019t working",
    body: "The voice guide couldn\u2019t start. Your tour content is still here \u2014 just without sound for now.",
    steps: [
      "Make sure your phone isn\u2019t on silent.",
      "Try plugging in headphones or turning up the volume.",
      "Tap \u201CTry again\u201D to restart the audio.",
    ],
  },
  "not-found": {
    emoji: "🏛️",
    heading: "This page doesn\u2019t exist",
    body: "Looks like you wandered off the path. No worries \u2014 let\u2019s get you back.",
    steps: [
      "Head back to the start to pick a museum.",
      "If you had a tour in progress, it\u2019s still saved.",
    ],
  },
};

// =============================================================================
// FRIENDLY ERROR ICON
// =============================================================================

function FlavorIcon({ flavor }: { flavor: ErrorFlavor }) {
  const iconClass = "w-6 h-6 text-[var(--terracotta)]";

  switch (flavor) {
    case "network":
      return <WifiOff className={iconClass} />;
    case "audio":
      return <Volume2 className={iconClass} />;
    default:
      return null;
  }
}

// =============================================================================
// COMPONENT
// =============================================================================

export function FriendlyError({
  flavor = "general",
  heading,
  body,
  onRetry,
  onGoHome,
  fullScreen = true,
}: FriendlyErrorProps) {
  const copy = COPY[flavor] || COPY.general;
  const displayHeading = heading || copy.heading;
  const displayBody = body || copy.body;

  const content = (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="w-full max-w-sm mx-auto text-center"
    >
      {/* Emoji + optional icon */}
      <div className="flex items-center justify-center gap-3 mb-6">
        <span className="text-4xl" role="img" aria-hidden="true">
          {copy.emoji}
        </span>
        <FlavorIcon flavor={flavor} />
      </div>

      {/* Heading */}
      <h1 className="font-serif text-2xl text-foreground leading-tight">
        {displayHeading}
      </h1>

      {/* Body */}
      <p className="mt-3 text-base text-muted-foreground leading-relaxed">
        {displayBody}
      </p>

      {/* Recovery steps */}
      {copy.steps.length > 0 && (
        <ol className="mt-6 text-left space-y-2 text-sm text-muted-foreground">
          {copy.steps.map((step, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="shrink-0 w-6 h-6 rounded-full bg-[var(--terracotta)]/10 text-[var(--terracotta)] text-xs font-bold flex items-center justify-center mt-0.5">
                {i + 1}
              </span>
              <span className="leading-relaxed">{step}</span>
            </li>
          ))}
        </ol>
      )}

      {/* Actions */}
      <div className="mt-8 flex flex-col gap-3">
        {onRetry && (
          <Button
            onClick={onRetry}
            className="w-full h-14 text-base rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
          >
            <RotateCcw className="w-5 h-5 mr-2" />
            Try again
          </Button>
        )}
        {onGoHome && (
          <Button
            variant="outline"
            onClick={onGoHome}
            className="w-full h-14 text-base rounded-xl"
          >
            <Home className="w-5 h-5 mr-2" />
            Back to start
          </Button>
        )}
      </div>
    </motion.div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-dvh bg-background flex flex-col items-center justify-center px-6 py-12 safe-area-top safe-area-bottom">
        {content}
      </div>
    );
  }

  return <div className="px-6 py-8">{content}</div>;
}

export default FriendlyError;

"use client";

/**
 * =============================================================================
 * PAGE-LEVEL ERROR BOUNDARY (Next.js convention)
 * =============================================================================
 *
 * Catches unhandled errors in any page component.
 * Shows a calm, friendly recovery screen — no jargon, no stack traces.
 */

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { FriendlyError } from "@/components/friendly-error";
import type { ErrorFlavor } from "@/components/friendly-error";

function detectFlavor(error: Error & { digest?: string }): ErrorFlavor {
  const msg = (error.message || "").toLowerCase();
  if (msg.includes("fetch") || msg.includes("network") || msg.includes("offline")) {
    return "network";
  }
  if (msg.includes("tour") || msg.includes("generate") || msg.includes("pipeline")) {
    return "tour";
  }
  if (msg.includes("audio") || msg.includes("tts") || msg.includes("speech")) {
    return "audio";
  }
  return "general";
}

export default function PageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  // Log to console for developers — never show to users
  useEffect(() => {
    console.error("[PageError]", error);
  }, [error]);

  return (
    <FriendlyError
      flavor={detectFlavor(error)}
      onRetry={reset}
      onGoHome={() => router.push("/")}
    />
  );
}

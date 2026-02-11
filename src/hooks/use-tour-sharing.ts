"use client";

/**
 * =============================================================================
 * TOUR SHARING HOOK
 * =============================================================================
 *
 * Enables "Join my tour" for couples / groups:
 *   1. Host generates a share URL with encoded tour state.
 *   2. Guest scans QR or taps link to join.
 *   3. Guest receives the tour plan + current stop index.
 *
 * Data model (encoded in URL hash to avoid server round-trip):
 *   - museumId
 *   - visitPlanId
 *   - stopIndex (current position)
 *   - language
 *   - guideCharacter
 *
 * Reconnection: if guest loses connection, they can re-scan.
 * The share URL is regenerated each time host taps "Share".
 */

import { useState, useCallback, useMemo } from "react";

export interface TourSharePayload {
  museumId: string;
  visitPlanId: string;
  stopIndex: number;
  language: string;
  guideCharacter: string;
}

interface UseTourSharingReturn {
  /** Generate a join URL for the current tour state */
  generateJoinUrl: (payload: TourSharePayload) => string;
  /** Parse a join URL from location hash */
  parseJoinUrl: (hash: string) => TourSharePayload | null;
  /** Copy join URL to clipboard */
  copyJoinUrl: (payload: TourSharePayload) => Promise<boolean>;
  /** Whether a URL was just copied */
  justCopied: boolean;
}

export function useTourSharing(): UseTourSharingReturn {
  const [justCopied, setJustCopied] = useState(false);

  const generateJoinUrl = useCallback((payload: TourSharePayload): string => {
    const base = typeof window !== "undefined" ? window.location.origin : "";
    const params = new URLSearchParams({
      museum: payload.museumId,
      join: "true",
      stop: String(payload.stopIndex),
      lang: payload.language,
      voice: payload.guideCharacter,
      plan: payload.visitPlanId,
    });
    return `${base}/visit?${params.toString()}`;
  }, []);

  const parseJoinUrl = useCallback((search: string): TourSharePayload | null => {
    try {
      const params = new URLSearchParams(search);
      if (params.get("join") !== "true") return null;
      const museumId = params.get("museum");
      const visitPlanId = params.get("plan");
      const stopIndex = parseInt(params.get("stop") || "0", 10);
      const language = params.get("lang") || "en";
      const guideCharacter = params.get("voice") || "warm";
      if (!museumId || !visitPlanId) return null;
      return { museumId, visitPlanId, stopIndex, language, guideCharacter };
    } catch {
      return null;
    }
  }, []);

  const copyJoinUrl = useCallback(async (payload: TourSharePayload): Promise<boolean> => {
    const url = generateJoinUrl(payload);
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      } else {
        // Fallback for older browsers
        const ta = document.createElement("textarea");
        ta.value = url;
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setJustCopied(true);
      setTimeout(() => setJustCopied(false), 2000);
      return true;
    } catch {
      return false;
    }
  }, [generateJoinUrl]);

  return { generateJoinUrl, parseJoinUrl, copyJoinUrl, justCopied };
}

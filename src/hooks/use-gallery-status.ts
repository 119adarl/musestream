"use client";

/**
 * =============================================================================
 * useGalleryStatus — Real-time gallery status polling + mid-tour reroute
 * =============================================================================
 *
 * During an active tour, polls /api/gallery/status every POLL_INTERVAL_MS.
 * When a gallery becomes inaccessible or crowded:
 *   1. Calls /api/gallery/status?museumId=xxx&action=reroute to generate a
 *      server-side reroute plan (which has access to the in-memory status store)
 *   2. Returns voice notification text for the guide to speak
 *   3. Returns the updated visit plan
 *
 * The visit page calls applyReroute() to accept the reroute, which:
 *   - Updates the visit plan in state
 *   - Triggers the voice notification
 *
 * ARCHITECTURE NOTE: The in-memory gallery status store lives server-side.
 * This hook ONLY polls the API — it never imports the store directly.
 *
 * =============================================================================
 */

import type { Language } from "@/lib/i18n/languages";
import { useState, useEffect, useCallback, useRef } from "react";
import type { VisitPlan } from "@/types/tour";
import type { ReroutePlan, GalleryStatusUpdate } from "@/lib/gallery-status";
import { resilientFetchJSON } from "@/lib/network/resilient-fetch";

/** How often to poll gallery status for UPCOMING stops (ms) */
const POLL_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes

/** Minimum time between reroute suggestions (prevent rapid-fire) */
const REROUTE_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes

export interface UseGalleryStatusReturn {
  /** Whether a reroute is available (user hasn't accepted/dismissed yet) */
  hasReroute: boolean;
  /** The pending reroute plan */
  reroutePlan: ReroutePlan | null;
  /** Accept the reroute — returns the updated VisitPlan */
  applyReroute: () => VisitPlan | null;
  /** Dismiss the reroute suggestion */
  dismissReroute: () => void;
  /** Current gallery status for the museum */
  galleryStatuses: Record<string, GalleryStatusUpdate>;
  /** The voice notification text for the first reroute action */
  voiceNotification: string | null;
  /** Whether we're currently polling */
  isPolling: boolean;
  /** Last poll timestamp */
  lastPollAt: string | null;
  /** Force an immediate poll */
  pollNow: () => Promise<void>;
}

export function useGalleryStatus(
  visitPlan: VisitPlan | null,
  currentStopIndex: number,
  language: Language = "en",
  enabled: boolean = true,
): UseGalleryStatusReturn {
  const [galleryStatuses, setGalleryStatuses] = useState<Record<string, GalleryStatusUpdate>>({});
  const [reroutePlan, setReroutePlan] = useState<ReroutePlan | null>(null);
  const [lastPollAt, setLastPollAt] = useState<string | null>(null);
  const [isPolling, setIsPolling] = useState(false);

  const lastRerouteAt = useRef<number>(0);
  const currentStopRef = useRef(currentStopIndex);
  currentStopRef.current = currentStopIndex;
  const visitPlanRef = useRef(visitPlan);
  visitPlanRef.current = visitPlan;

  // ── Poll gallery status + server-side reroute check ──
  const pollGalleryStatus = useCallback(async () => {
    const plan = visitPlanRef.current;
    if (!plan || !enabled) return;

    setIsPolling(true);
    try {
      // Step 1: Fetch current gallery statuses
      const { data: statusData } = await resilientFetchJSON<{
        success: boolean;
        galleries?: Record<string, GalleryStatusUpdate>;
      }>(`/api/gallery/status?museumId=${encodeURIComponent(plan.museumId)}`, {
        circuitKey: "musestream:gallery-status",
      });

      if (statusData.success && statusData.galleries) {
        setGalleryStatuses(statusData.galleries);
        setLastPollAt(new Date().toISOString());

        // Step 2: If there are gallery issues, ask the server to compute reroute
        const hasIssues = Object.values(statusData.galleries).some(
          g => g.status !== "open",
        );

        const now = Date.now();
        if (hasIssues && (now - lastRerouteAt.current > REROUTE_COOLDOWN_MS)) {
          const { data: rerouteData } = await resilientFetchJSON<{
            success: boolean;
            reroutePlan?: ReroutePlan;
          }>("/api/gallery/status/reroute", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              visitPlan: plan,
              currentStopIndex: currentStopRef.current,
              language,
            }),
            circuitKey: "musestream:gallery-status",
          });

          if (rerouteData.success && rerouteData.reroutePlan?.needsReroute) {
            setReroutePlan(rerouteData.reroutePlan);
            lastRerouteAt.current = now;
          }
        }
      }
    } catch (err) {
      // Polling failure is silent — gallery status is best-effort
      console.debug("[GalleryStatus] Poll failed:", err);
    } finally {
      setIsPolling(false);
    }
  }, [enabled, language]);

  // ── Periodic polling ──
  useEffect(() => {
    if (!visitPlan || !enabled) return;

    // Initial poll (short delay to let tour stabilize)
    const initialTimer = setTimeout(pollGalleryStatus, 3_000);

    // Set up interval for periodic checks every 15 minutes
    const interval = setInterval(pollGalleryStatus, POLL_INTERVAL_MS);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [visitPlan?.id, enabled, pollGalleryStatus]);

  // ── Re-sync gallery status when network recovers ──
  useEffect(() => {
    if (!visitPlan || !enabled) return;

    const handleOnline = () => {
      console.debug("[GalleryStatus] Network recovered, re-syncing gallery status");
      pollGalleryStatus();
    };

    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [visitPlan?.id, enabled, pollGalleryStatus]);

  // ── Apply reroute ──
  const applyReroute = useCallback((): VisitPlan | null => {
    if (!reroutePlan?.updatedPlan) return null;
    const updated = reroutePlan.updatedPlan;
    setReroutePlan(null);
    return updated;
  }, [reroutePlan]);

  // ── Dismiss reroute ──
  const dismissReroute = useCallback(() => {
    setReroutePlan(null);
  }, []);

  // ── Voice notification for the first action ──
  const voiceNotification = reroutePlan?.actions[0]?.voiceNotification || null;

  return {
    hasReroute: !!reroutePlan?.needsReroute,
    reroutePlan,
    applyReroute,
    dismissReroute,
    galleryStatuses,
    voiceNotification,
    isPolling,
    lastPollAt,
    pollNow: pollGalleryStatus,
  };
}

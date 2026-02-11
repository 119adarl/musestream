"use client";

/**
 * =============================================================================
 * POCKET MODE HOOK
 * =============================================================================
 *
 * Keeps the screen awake (via Screen Wake Lock API) while audio is playing,
 * and provides a "pocket mode" state for the visit UI to show large,
 * touch-friendly controls.
 *
 * Battery considerations:
 *   - Wake Lock is only held while audio is actively playing.
 *   - Released when paused, between stops, or when pocket mode is off.
 *   - The Screen Wake Lock API is non-blocking and battery-friendly
 *     (it only prevents the screen from dimming, not the CPU).
 *
 * Usage:
 *   const { isPocketMode, togglePocketMode, wakeLockActive } = usePocketMode(isPlaying);
 */

import { useState, useEffect, useCallback, useRef } from "react";

interface UsePocketModeReturn {
  /** Whether pocket mode is on */
  isPocketMode: boolean;
  /** Toggle pocket mode */
  togglePocketMode: () => void;
  /** Whether the wake lock is currently held */
  wakeLockActive: boolean;
}

export function usePocketMode(isAudioPlaying: boolean): UsePocketModeReturn {
  const [isPocketMode, setIsPocketMode] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  const togglePocketMode = useCallback(() => {
    setIsPocketMode((prev) => !prev);
  }, []);

  // Acquire / release wake lock based on pocket mode + audio state
  useEffect(() => {
    if (!isPocketMode || !isAudioPlaying) {
      // Release if held
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
        setWakeLockActive(false);
      }
      return;
    }

    // Acquire wake lock
    let cancelled = false;

    const acquire = async () => {
      if (!("wakeLock" in navigator)) return;
      try {
        const lock = await navigator.wakeLock.request("screen");
        if (cancelled) {
          lock.release().catch(() => {});
          return;
        }
        wakeLockRef.current = lock;
        setWakeLockActive(true);

        lock.addEventListener("release", () => {
          if (!cancelled) {
            setWakeLockActive(false);
            wakeLockRef.current = null;
          }
        });
      } catch {
        // Wake Lock not supported or denied — no-op
        console.log("[PocketMode] Wake Lock not available");
      }
    };

    acquire();

    return () => {
      cancelled = true;
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
        setWakeLockActive(false);
      }
    };
  }, [isPocketMode, isAudioPlaying]);

  // Re-acquire wake lock when the document becomes visible again
  // (browser releases wake lock on visibility change)
  useEffect(() => {
    if (!isPocketMode) return;

    const handleVisibility = async () => {
      if (
        document.visibilityState === "visible" &&
        isPocketMode &&
        isAudioPlaying &&
        !wakeLockRef.current &&
        "wakeLock" in navigator
      ) {
        try {
          const lock = await navigator.wakeLock.request("screen");
          wakeLockRef.current = lock;
          setWakeLockActive(true);
          lock.addEventListener("release", () => {
            setWakeLockActive(false);
            wakeLockRef.current = null;
          });
        } catch {
          // ignore
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [isPocketMode, isAudioPlaying]);

  return { isPocketMode, togglePocketMode, wakeLockActive };
}

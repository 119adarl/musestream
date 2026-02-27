/**
 * =============================================================================
 * AUDIO CONTINUITY — Lock Screen, Interrupts, Bluetooth
 * =============================================================================
 *
 * Keeps the tour experience seamless across real-world disruptions:
 *
 *   1. MEDIA SESSION — Lock screen controls (play/pause/next/prev) + artwork
 *      metadata so the phone looks like a museum guide, not a music player.
 *
 *   2. INTERRUPTION HANDLING — Phone calls, app switches, notifications.
 *      Auto-pause on visibility loss, warm resume on return.
 *
 *   3. BLUETOOTH MANAGEMENT — Detect headphone connect/disconnect.
 *      Auto-pause on disconnect, ready-prompt on reconnect.
 *
 * This module is pure logic — it returns configuration objects and callbacks
 * that the audio player hooks into. No actual audio playback here.
 * =============================================================================
 */

import { haptic } from "./haptics";

// =============================================================================
// TYPES
// =============================================================================

export interface StopMetadata {
  title: string;
  artist?: string;
  museumName: string;
  /** URL of artwork image for lock screen */
  artworkImageUrl?: string;
  stopIndex: number;
  totalStops: number;
}

export type InterruptionReason =
  | "visibility_hidden"
  | "phone_call"
  | "headphones_disconnected"
  | "user_paused";

export interface InterruptionState {
  interrupted: boolean;
  reason: InterruptionReason | null;
  /** Audio position in seconds when interrupted */
  positionSec: number;
  /** Stop that was playing when interrupted */
  stopTitle: string | null;
  /** Timestamp of interruption */
  interruptedAt: number | null;
}

export interface AudioContinuityCallbacks {
  onPause: () => void;
  onResume: () => void;
  onNextStop: () => void;
  onPreviousStop: () => void;
  /** Called when interruption ends and guide should speak a resume message */
  onResumeMessage: (message: string) => void;
}

export type HeadphoneState = "connected" | "disconnected" | "unknown";

// =============================================================================
// MEDIA SESSION
// =============================================================================

export function isMediaSessionSupported(): boolean {
  return typeof navigator !== "undefined" && "mediaSession" in navigator;
}

export function updateMediaSessionMetadata(meta: StopMetadata): void {
  if (!isMediaSessionSupported()) return;

  const artwork: MediaImage[] = meta.artworkImageUrl
    ? [{ src: meta.artworkImageUrl, sizes: "512x512", type: "image/jpeg" }]
    : [];

  navigator.mediaSession.metadata = new MediaMetadata({
    title: meta.title,
    artist: meta.artist || meta.museumName,
    album: `${meta.museumName} — Stop ${meta.stopIndex + 1}/${meta.totalStops}`,
    artwork,
  });
}

export function setupMediaSessionHandlers(
  callbacks: Pick<AudioContinuityCallbacks, "onPause" | "onResume" | "onNextStop" | "onPreviousStop">,
): void {
  if (!isMediaSessionSupported()) return;

  navigator.mediaSession.setActionHandler("play", () => {
    haptic("pause_resume");
    callbacks.onResume();
  });
  navigator.mediaSession.setActionHandler("pause", () => {
    haptic("pause_resume");
    callbacks.onPause();
  });
  navigator.mediaSession.setActionHandler("nexttrack", () => {
    haptic("stop_transition");
    callbacks.onNextStop();
  });
  navigator.mediaSession.setActionHandler("previoustrack", () => {
    haptic("stop_transition");
    callbacks.onPreviousStop();
  });
}

export function setMediaSessionPlaybackState(state: "playing" | "paused" | "none"): void {
  if (!isMediaSessionSupported()) return;
  navigator.mediaSession.playbackState = state;
}

export function clearMediaSession(): void {
  if (!isMediaSessionSupported()) return;
  navigator.mediaSession.metadata = null;
  navigator.mediaSession.playbackState = "none";
  for (const action of ["play", "pause", "nexttrack", "previoustrack"] as MediaSessionAction[]) {
    try {
      navigator.mediaSession.setActionHandler(action, null);
    } catch {
      /* some browsers throw on null handler */
    }
  }
}

// =============================================================================
// INTERRUPTION HANDLING
// =============================================================================

export function createInterruptionState(): InterruptionState {
  return {
    interrupted: false,
    reason: null,
    positionSec: 0,
    stopTitle: null,
    interruptedAt: null,
  };
}

export function recordInterruption(
  state: InterruptionState,
  reason: InterruptionReason,
  positionSec: number,
  stopTitle: string,
): InterruptionState {
  return {
    interrupted: true,
    reason,
    positionSec,
    stopTitle,
    interruptedAt: Date.now(),
  };
}

export function clearInterruption(): InterruptionState {
  return createInterruptionState();
}

export function buildResumeMessage(state: InterruptionState): string {
  if (!state.interrupted || !state.stopTitle) {
    return "Ready when you are.";
  }

  switch (state.reason) {
    case "visibility_hidden":
    case "phone_call":
      return `Welcome back. I paused right where we were — at "${state.stopTitle}."`;
    case "headphones_disconnected":
      return `Headphones reconnected. Ready when you are. We were looking at "${state.stopTitle}."`;
    default:
      return `We were at "${state.stopTitle}." Ready to continue?`;
  }
}

// =============================================================================
// VISIBILITY CHANGE DETECTOR
// =============================================================================

export interface VisibilityHandler {
  attach: () => void;
  detach: () => void;
}

export function createVisibilityHandler(
  onHidden: () => void,
  onVisible: () => void,
): VisibilityHandler {
  const handler = () => {
    if (document.visibilityState === "hidden") {
      onHidden();
    } else if (document.visibilityState === "visible") {
      onVisible();
    }
  };

  return {
    attach: () => document.addEventListener("visibilitychange", handler),
    detach: () => document.removeEventListener("visibilitychange", handler),
  };
}

// =============================================================================
// BLUETOOTH / HEADPHONE DETECTION
// =============================================================================

/**
 * Detect audio output changes using the AudioContext API.
 * Falls back to "unknown" if the browser doesn't support device enumeration.
 */
export async function detectHeadphoneState(): Promise<HeadphoneState> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) {
    return "unknown";
  }

  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const audioOutputs = devices.filter((d) => d.kind === "audiooutput");
    const hasExternalOutput = audioOutputs.some(
      (d) =>
        d.label.toLowerCase().includes("bluetooth") ||
        d.label.toLowerCase().includes("headphone") ||
        d.label.toLowerCase().includes("airpod") ||
        d.label.toLowerCase().includes("wireless") ||
        d.label.toLowerCase().includes("earphone"),
    );
    return hasExternalOutput ? "connected" : "disconnected";
  } catch {
    return "unknown";
  }
}

export interface AudioDeviceHandler {
  attach: () => void;
  detach: () => void;
}

export function createAudioDeviceHandler(
  onDeviceChange: (state: HeadphoneState) => void,
): AudioDeviceHandler {
  let previousState: HeadphoneState = "unknown";

  const handler = async () => {
    const newState = await detectHeadphoneState();
    if (newState !== previousState && newState !== "unknown") {
      previousState = newState;
      onDeviceChange(newState);
    }
  };

  return {
    attach: () => {
      if (typeof navigator !== "undefined" && navigator.mediaDevices) {
        navigator.mediaDevices.addEventListener("devicechange", handler);
        // Initial check
        handler();
      }
    },
    detach: () => {
      if (typeof navigator !== "undefined" && navigator.mediaDevices) {
        navigator.mediaDevices.removeEventListener("devicechange", handler);
      }
    },
  };
}

// =============================================================================
// CONTINUITY ORCHESTRATOR
// =============================================================================

export interface ContinuityManager {
  /** Call when a new stop starts playing */
  onStopStart: (meta: StopMetadata) => void;
  /** Call when audio pauses (user-initiated) */
  onPause: (positionSec: number) => void;
  /** Call when audio resumes (user-initiated) */
  onResume: () => void;
  /** Call when tour ends */
  onTourEnd: () => void;
  /** Get the current interruption state */
  getInterruptionState: () => InterruptionState;
  /** Attach all listeners */
  attach: () => void;
  /** Detach all listeners */
  detach: () => void;
}

export function createContinuityManager(
  callbacks: AudioContinuityCallbacks,
): ContinuityManager {
  let interruptionState = createInterruptionState();
  let currentMeta: StopMetadata | null = null;
  let isPlaying = false;

  const visibilityHandler = createVisibilityHandler(
    () => {
      if (isPlaying && currentMeta) {
        interruptionState = recordInterruption(
          interruptionState, "visibility_hidden", 0, currentMeta.title,
        );
        callbacks.onPause();
      }
    },
    () => {
      if (interruptionState.interrupted && interruptionState.reason === "visibility_hidden") {
        const msg = buildResumeMessage(interruptionState);
        interruptionState = clearInterruption();
        callbacks.onResumeMessage(msg);
      }
    },
  );

  const deviceHandler = createAudioDeviceHandler((state) => {
    if (state === "disconnected" && isPlaying && currentMeta) {
      interruptionState = recordInterruption(
        interruptionState, "headphones_disconnected", 0, currentMeta.title,
      );
      haptic("attention_needed");
      callbacks.onPause();
    } else if (state === "connected" && interruptionState.reason === "headphones_disconnected") {
      const msg = buildResumeMessage(interruptionState);
      interruptionState = clearInterruption();
      haptic("tap_confirm");
      callbacks.onResumeMessage(msg);
    }
  });

  return {
    onStopStart: (meta) => {
      currentMeta = meta;
      isPlaying = true;
      updateMediaSessionMetadata(meta);
      setMediaSessionPlaybackState("playing");
    },
    onPause: (positionSec) => {
      isPlaying = false;
      setMediaSessionPlaybackState("paused");
      if (currentMeta) {
        interruptionState = recordInterruption(
          interruptionState, "user_paused", positionSec, currentMeta.title,
        );
      }
    },
    onResume: () => {
      isPlaying = true;
      interruptionState = clearInterruption();
      setMediaSessionPlaybackState("playing");
    },
    onTourEnd: () => {
      isPlaying = false;
      clearMediaSession();
      interruptionState = clearInterruption();
    },
    getInterruptionState: () => ({ ...interruptionState }),
    attach: () => {
      setupMediaSessionHandlers(callbacks);
      visibilityHandler.attach();
      deviceHandler.attach();
    },
    detach: () => {
      clearMediaSession();
      visibilityHandler.detach();
      deviceHandler.detach();
    },
  };
}

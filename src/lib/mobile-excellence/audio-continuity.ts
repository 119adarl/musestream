/**
 * =============================================================================
 * AUDIO CONTINUITY — Seamless, resilient audio for museum tours
 * =============================================================================
 *
 * The audio experience is THE product. When audio breaks, the tour is broken.
 *
 * Museum-floor audio challenges:
 *   - User walks between stops → audio must transition smoothly
 *   - Phone calls, notifications, AirPod disconnection → must resume gracefully
 *   - Lock screen → controls must work, audio must continue
 *   - Network drops → cached audio must play, buffer next segment
 *   - Bluetooth handoff (one earbud dies) → no interruption
 *
 * Audio continuity guarantee:
 *   "Once a user presses play, audio should never stop unexpectedly.
 *    If it must stop, it fades out gracefully and explains why."
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type AudioState =
  | "idle"
  | "loading"
  | "buffering"
  | "playing"
  | "paused"
  | "seeking"
  | "transitioning" // Crossfading between stops
  | "interrupted"   // Phone call, Siri, etc.
  | "error"
  | "offline_playing"; // Playing from cache while offline

export type InterruptionType =
  | "phone_call"
  | "notification"
  | "siri_assistant"
  | "alarm"
  | "bluetooth_disconnect"
  | "headphone_unplug"
  | "app_background"
  | "lock_screen"
  | "network_loss"
  | "audio_focus_loss" // Another app took audio focus
  | "route_change"     // User navigated away from tour
  | "low_battery";     // Device entered low-power mode

export type ResumeStrategy =
  | "auto_resume"         // Resume automatically when interruption ends
  | "auto_resume_rewind"  // Resume from 3s before interruption point
  | "manual_resume"       // Wait for user to press play
  | "continue_playing"    // Don't interrupt at all
  | "fade_and_pause"      // Fade out, pause, require manual resume
  | "stop_and_save";      // Stop playback, save position for later

export interface InterruptionHandler {
  type: InterruptionType;
  /** What to do when this interruption starts */
  onInterrupt: ResumeStrategy;
  /** Whether to fade out (and duration in ms) */
  fadeOutMs: number;
  /** Whether to duck volume instead of pausing */
  duckVolume: boolean;
  /** Duck target (0-1) if ducking */
  duckTarget: number;
  /** Whether to rewind slightly on resume */
  rewindOnResumeMs: number;
  /** Whether to fade back in (and duration in ms) */
  fadeInMs: number;
  /** Timeout before saving position and giving up (0 = infinite) */
  resumeTimeoutMs: number;
  /** User notification when interrupted */
  userMessage: string | null;
}

export interface StopTransition {
  id: string;
  name: string;
  description: string;
  /** Crossfade duration between stops */
  crossfadeMs: number;
  /** Gap between stops (silence) */
  gapMs: number;
  /** Whether to use a transition sound */
  transitionSound: "none" | "chime" | "fade" | "nature";
  /** Volume curve type */
  volumeCurve: "linear" | "exponential" | "s_curve";
  /** When to start prefetching next stop audio */
  prefetchTrigger: "immediately" | "halfway" | "last_30s" | "on_demand";
}

export interface AudioBufferStrategy {
  id: string;
  name: string;
  /** Minimum buffered-ahead seconds for uninterrupted playback */
  minBufferSec: number;
  /** Target buffer ahead in seconds */
  targetBufferSec: number;
  /** Maximum buffer in memory (bytes) */
  maxBufferBytes: number;
  /** When to show buffering indicator (seconds remaining) */
  bufferingThresholdSec: number;
  /** Network conditions this strategy applies to */
  networkProfile: string;
}

export interface LockScreenConfig {
  /** Show playback controls on lock screen */
  showControls: boolean;
  /** Artwork to show on lock screen */
  showArtwork: boolean;
  /** Metadata fields to display */
  metadataFields: string[];
  /** Support skip forward/backward */
  skipControls: boolean;
  /** Skip interval in seconds */
  skipIntervalSec: number;
  /** Keep screen info updated (title changes between stops) */
  autoUpdateMetadata: boolean;
}

export interface AudioSessionConfig {
  /** iOS audio session category */
  iosCategory: "playback" | "ambient" | "playAndRecord";
  /** iOS audio session mode */
  iosMode: "default" | "spokenAudio" | "moviePlayback";
  /** Android audio focus type */
  androidFocusType: "gain" | "gain_transient" | "gain_transient_may_duck";
  /** Allow mixing with other audio */
  mixWithOthers: boolean;
  /** Duck other audio instead of pausing it */
  duckOthers: boolean;
  /** Handle audio route changes */
  handleRouteChanges: boolean;
}

// =============================================================================
// INTERRUPTION HANDLERS
// =============================================================================

export const INTERRUPTION_HANDLERS: InterruptionHandler[] = [
  {
    type: "phone_call",
    onInterrupt: "fade_and_pause",
    fadeOutMs: 500,
    duckVolume: false,
    duckTarget: 0,
    rewindOnResumeMs: 3000,
    fadeInMs: 1000,
    resumeTimeoutMs: 0, // Wait indefinitely for call to end
    userMessage: null, // OS handles call UI
  },
  {
    type: "notification",
    onInterrupt: "continue_playing",
    fadeOutMs: 0,
    duckVolume: true,
    duckTarget: 0.6,
    rewindOnResumeMs: 0,
    fadeInMs: 300,
    resumeTimeoutMs: 0,
    userMessage: null,
  },
  {
    type: "siri_assistant",
    onInterrupt: "fade_and_pause",
    fadeOutMs: 300,
    duckVolume: false,
    duckTarget: 0,
    rewindOnResumeMs: 2000,
    fadeInMs: 500,
    resumeTimeoutMs: 30000,
    userMessage: null,
  },
  {
    type: "alarm",
    onInterrupt: "fade_and_pause",
    fadeOutMs: 200,
    duckVolume: false,
    duckTarget: 0,
    rewindOnResumeMs: 3000,
    fadeInMs: 1000,
    resumeTimeoutMs: 0,
    userMessage: null,
  },
  {
    type: "bluetooth_disconnect",
    onInterrupt: "fade_and_pause",
    fadeOutMs: 200,
    duckVolume: false,
    duckTarget: 0,
    rewindOnResumeMs: 2000,
    fadeInMs: 500,
    resumeTimeoutMs: 60000, // Wait 60s for reconnection
    userMessage: "Audio paused — headphones disconnected. Tap play to continue through speakers.",
  },
  {
    type: "headphone_unplug",
    onInterrupt: "fade_and_pause",
    fadeOutMs: 100,
    duckVolume: false,
    duckTarget: 0,
    rewindOnResumeMs: 2000,
    fadeInMs: 500,
    resumeTimeoutMs: 0,
    userMessage: "Audio paused — headphones removed. Tap play to continue.",
  },
  {
    type: "app_background",
    onInterrupt: "continue_playing",
    fadeOutMs: 0,
    duckVolume: false,
    duckTarget: 1,
    rewindOnResumeMs: 0,
    fadeInMs: 0,
    resumeTimeoutMs: 0,
    userMessage: null, // Audio continues in background
  },
  {
    type: "lock_screen",
    onInterrupt: "continue_playing",
    fadeOutMs: 0,
    duckVolume: false,
    duckTarget: 1,
    rewindOnResumeMs: 0,
    fadeInMs: 0,
    resumeTimeoutMs: 0,
    userMessage: null, // Lock screen controls available
  },
  {
    type: "network_loss",
    onInterrupt: "auto_resume",
    fadeOutMs: 0,
    duckVolume: false,
    duckTarget: 1,
    rewindOnResumeMs: 0,
    fadeInMs: 0,
    resumeTimeoutMs: 0,
    userMessage: "Playing from cache. Next stop will download when connection returns.",
  },
  {
    type: "audio_focus_loss",
    onInterrupt: "fade_and_pause",
    fadeOutMs: 500,
    duckVolume: false,
    duckTarget: 0,
    rewindOnResumeMs: 3000,
    fadeInMs: 1000,
    resumeTimeoutMs: 30000,
    userMessage: null,
  },
  {
    type: "route_change",
    onInterrupt: "fade_and_pause",
    fadeOutMs: 500,
    duckVolume: false,
    duckTarget: 0,
    rewindOnResumeMs: 0,
    fadeInMs: 0,
    resumeTimeoutMs: 0,
    userMessage: "Tour paused. Return to your tour to continue listening.",
  },
  {
    type: "low_battery",
    onInterrupt: "continue_playing",
    fadeOutMs: 0,
    duckVolume: false,
    duckTarget: 1,
    rewindOnResumeMs: 0,
    fadeInMs: 0,
    resumeTimeoutMs: 0,
    userMessage: "Low battery detected. Audio will continue, but background downloads are paused to save power.",
  },
];

// =============================================================================
// STOP TRANSITION PRESETS
// =============================================================================

export const STOP_TRANSITIONS: StopTransition[] = [
  {
    id: "smooth_crossfade",
    name: "Smooth Crossfade",
    description: "Default transition: current stop fades out while next fades in",
    crossfadeMs: 1500,
    gapMs: 0,
    transitionSound: "none",
    volumeCurve: "s_curve",
    prefetchTrigger: "last_30s",
  },
  {
    id: "chime_transition",
    name: "Chime Transition",
    description: "Gentle chime between stops, signaling a new artwork",
    crossfadeMs: 0,
    gapMs: 500,
    transitionSound: "chime",
    volumeCurve: "linear",
    prefetchTrigger: "last_30s",
  },
  {
    id: "natural_pause",
    name: "Natural Pause",
    description: "Brief silence between stops — gives user a moment to look at new artwork",
    crossfadeMs: 0,
    gapMs: 2000,
    transitionSound: "none",
    volumeCurve: "linear",
    prefetchTrigger: "halfway",
  },
  {
    id: "immediate",
    name: "Immediate",
    description: "No gap or crossfade — for sequential content within a single artwork",
    crossfadeMs: 0,
    gapMs: 0,
    transitionSound: "none",
    volumeCurve: "linear",
    prefetchTrigger: "immediately",
  },
];

// =============================================================================
// BUFFER STRATEGIES (by network condition)
// =============================================================================

export const BUFFER_STRATEGIES: AudioBufferStrategy[] = [
  {
    id: "good_network",
    name: "Good Network",
    minBufferSec: 5,
    targetBufferSec: 30,
    maxBufferBytes: 5 * 1024 * 1024, // 5 MB
    bufferingThresholdSec: 2,
    networkProfile: "museum_wifi_good",
  },
  {
    id: "congested_network",
    name: "Congested Network",
    minBufferSec: 10,
    targetBufferSec: 60,
    maxBufferBytes: 10 * 1024 * 1024, // 10 MB
    bufferingThresholdSec: 5,
    networkProfile: "museum_wifi_congested",
  },
  {
    id: "poor_network",
    name: "Poor / Intermittent Network",
    minBufferSec: 30,
    targetBufferSec: 120,
    maxBufferBytes: 20 * 1024 * 1024, // 20 MB
    bufferingThresholdSec: 15,
    networkProfile: "museum_wifi_poor",
  },
  {
    id: "offline",
    name: "Offline (Cache Only)",
    minBufferSec: 0,
    targetBufferSec: 0,
    maxBufferBytes: 0,
    bufferingThresholdSec: 0,
    networkProfile: "museum_offline",
  },
];

// =============================================================================
// LOCK SCREEN & MEDIA SESSION CONFIG
// =============================================================================

export const LOCK_SCREEN_CONFIG: LockScreenConfig = {
  showControls: true,
  showArtwork: true,
  metadataFields: [
    "tourName",       // "The Met Highlights"
    "stopTitle",      // "Starry Night — Van Gogh"
    "stopNumber",     // "Stop 3 of 12"
    "museumName",     // "Metropolitan Museum of Art"
  ],
  skipControls: true,
  skipIntervalSec: 15,
  autoUpdateMetadata: true,
};

export const AUDIO_SESSION_CONFIG: AudioSessionConfig = {
  iosCategory: "playback",
  iosMode: "spokenAudio",
  androidFocusType: "gain",
  mixWithOthers: false,
  duckOthers: false,
  handleRouteChanges: true,
};

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get the interruption handler for a specific interruption type */
export function getInterruptionHandler(type: InterruptionType): InterruptionHandler {
  return INTERRUPTION_HANDLERS.find((h) => h.type === type) ?? INTERRUPTION_HANDLERS[0];
}

/** Get the appropriate buffer strategy for current network conditions */
export function selectBufferStrategy(
  networkProfile: string,
  isOffline: boolean,
): AudioBufferStrategy {
  if (isOffline) return BUFFER_STRATEGIES[3]; // offline
  return BUFFER_STRATEGIES.find((b) => b.networkProfile === networkProfile) ?? BUFFER_STRATEGIES[1]; // default congested
}

/** Calculate minimum prefetch requirements for a tour */
export function calculatePrefetchRequirements(
  totalStops: number,
  avgAudioDurationSec: number,
  avgAudioSizeBytes: number,
  networkProfile: string,
): {
  stopsToPreload: number;
  totalPreloadBytes: number;
  totalPreloadMB: number;
  estimatedDownloadTimeSec: number;
} {
  // How many stops to preload based on network quality
  const stopsMap: Record<string, number> = {
    museum_wifi_good: 3,
    museum_wifi_congested: 2,
    museum_wifi_poor: 1,
    museum_cellular_4g: 2,
    museum_cellular_3g: 1,
    museum_offline: 0,
  };

  const stopsToPreload = Math.min(stopsMap[networkProfile] ?? 1, totalStops);
  const totalPreloadBytes = stopsToPreload * avgAudioSizeBytes;

  // Estimate download speed from network profile name
  const speedKbps: Record<string, number> = {
    museum_wifi_good: 12000,
    museum_wifi_congested: 3000,
    museum_wifi_poor: 800,
    museum_cellular_4g: 5000,
    museum_cellular_3g: 1500,
    museum_offline: 0,
  };

  const speed = speedKbps[networkProfile] ?? 3000;
  const estimatedDownloadTimeSec = speed > 0
    ? Math.ceil((totalPreloadBytes * 8) / (speed * 1024))
    : Infinity;

  return {
    stopsToPreload,
    totalPreloadBytes,
    totalPreloadMB: Math.round((totalPreloadBytes / (1024 * 1024)) * 10) / 10,
    estimatedDownloadTimeSec,
  };
}

/** Determine the ideal transition based on content context */
export function selectTransition(context: {
  sameArtwork: boolean;
  autoAdvance: boolean;
  userTriggered: boolean;
}): StopTransition {
  if (context.sameArtwork) return STOP_TRANSITIONS[3]; // immediate — same artwork, different section
  if (context.autoAdvance) return STOP_TRANSITIONS[2]; // natural pause — let user look at next artwork
  if (context.userTriggered) return STOP_TRANSITIONS[0]; // smooth crossfade — user initiated
  return STOP_TRANSITIONS[0]; // default crossfade
}

/** Get all handlers that auto-resume (for testing) */
export function getAutoResumeHandlers(): InterruptionHandler[] {
  return INTERRUPTION_HANDLERS.filter(
    (h) => h.onInterrupt === "auto_resume" || h.onInterrupt === "auto_resume_rewind" || h.onInterrupt === "continue_playing",
  );
}

/** Get handlers that require user action to resume */
export function getManualResumeHandlers(): InterruptionHandler[] {
  return INTERRUPTION_HANDLERS.filter(
    (h) => h.onInterrupt === "fade_and_pause" || h.onInterrupt === "manual_resume" || h.onInterrupt === "stop_and_save",
  );
}

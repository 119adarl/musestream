/**
 * =============================================================================
 * DISPLAY ADAPTATION — Low-Light Mode & Glanceable State Indicators
 * =============================================================================
 *
 * Adapts the display for museum conditions:
 *
 *   1. LOW-LIGHT DETECTION — Uses AmbientLightSensor API (where available)
 *      to detect dim galleries and automatically adjust contrast/brightness.
 *
 *   2. MUSEUM DIMMING MODE — AMOLED-black background, minimal UI, only
 *      essential controls visible. Avoids disturbing other visitors.
 *
 *   3. GLANCEABLE STATE — Users glance at the phone for <1 second.
 *      Large icons, color-coded states, thin progress bar at top.
 *
 * States:
 *   🎧 playing  — sage/green accent, subtle pulse
 *   ⏸  paused   — amber accent
 *   🚶 walking  — blue accent, direction arrow
 *   🤔 qa       — purple accent
 *   🔇 silence  — muted accent
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type TourVisualState =
  | "playing"
  | "paused"
  | "walking"
  | "qa_active"
  | "silence"
  | "loading"
  | "complete";

export interface GlanceableIndicator {
  state: TourVisualState;
  icon: string;
  label: string;
  /** CSS color variable or hex for accent */
  accentColor: string;
  /** Whether the icon should pulse */
  shouldPulse: boolean;
}

export type LightLevel = "bright" | "normal" | "dim" | "dark";

export interface DisplayMode {
  /** Current ambient light classification */
  lightLevel: LightLevel;
  /** Whether museum dimming mode is active (manual or auto) */
  museumDimming: boolean;
  /** Display adaptations currently applied */
  adaptations: DisplayAdaptations;
}

export interface DisplayAdaptations {
  /** Background should be pure black (AMOLED optimization) */
  amoledBlack: boolean;
  /** Text should be bolder for readability */
  boldText: boolean;
  /** Text size multiplier (1.0 = normal) */
  textScale: number;
  /** Image brightness multiplier (1.0 = normal, 0.7 = dimmed) */
  imageBrightness: number;
  /** Contrast boost multiplier (1.0 = normal, 1.3 = boosted) */
  contrastBoost: number;
  /** Whether animations should be disabled */
  reduceAnimations: boolean;
  /** Whether to show only essential controls */
  minimalUI: boolean;
}

// =============================================================================
// GLANCEABLE STATE INDICATORS
// =============================================================================

const STATE_INDICATORS: Record<TourVisualState, Omit<GlanceableIndicator, "state">> = {
  playing: {
    icon: "🎧",
    label: "Playing",
    accentColor: "var(--sage, #7C9A6E)",
    shouldPulse: true,
  },
  paused: {
    icon: "⏸",
    label: "Paused",
    accentColor: "#D4A574",
    shouldPulse: false,
  },
  walking: {
    icon: "🚶",
    label: "Walking to next stop",
    accentColor: "#5B8DB8",
    shouldPulse: false,
  },
  qa_active: {
    icon: "🤔",
    label: "Q&A",
    accentColor: "#8B6FA5",
    shouldPulse: false,
  },
  silence: {
    icon: "🔇",
    label: "Silence moment",
    accentColor: "#8A8A8A",
    shouldPulse: false,
  },
  loading: {
    icon: "⏳",
    label: "Loading",
    accentColor: "#8A8A8A",
    shouldPulse: true,
  },
  complete: {
    icon: "✨",
    label: "Tour complete",
    accentColor: "var(--terracotta, #C67A5C)",
    shouldPulse: false,
  },
};

export function getGlanceableIndicator(state: TourVisualState): GlanceableIndicator {
  const info = STATE_INDICATORS[state];
  return { state, ...info };
}

export function mapTourStateToVisual(opts: {
  isPlaying: boolean;
  isPaused: boolean;
  isWalking: boolean;
  isQAActive: boolean;
  isSilenceMoment: boolean;
  isLoading: boolean;
  isComplete: boolean;
}): TourVisualState {
  if (opts.isLoading) return "loading";
  if (opts.isComplete) return "complete";
  if (opts.isSilenceMoment) return "silence";
  if (opts.isQAActive) return "qa_active";
  if (opts.isWalking) return "walking";
  if (opts.isPlaying) return "playing";
  if (opts.isPaused) return "paused";
  return "loading";
}

// =============================================================================
// PROGRESS BAR
// =============================================================================

export interface ProgressBarState {
  /** 0-1 overall tour progress */
  tourProgress: number;
  /** 0-1 current stop audio progress */
  stopProgress: number;
  /** Accent color for the bar */
  color: string;
}

export function computeProgressBar(
  stopIndex: number,
  totalStops: number,
  audioProgress: number,
  state: TourVisualState,
): ProgressBarState {
  const tourProgress = totalStops > 0 ? (stopIndex + audioProgress) / totalStops : 0;
  const indicator = getGlanceableIndicator(state);

  return {
    tourProgress: Math.min(1, Math.max(0, tourProgress)),
    stopProgress: Math.min(1, Math.max(0, audioProgress)),
    color: indicator.accentColor,
  };
}

// =============================================================================
// AMBIENT LIGHT DETECTION
// =============================================================================

export function isAmbientLightSupported(): boolean {
  return typeof window !== "undefined" && "AmbientLightSensor" in window;
}

export function classifyLightLevel(lux: number): LightLevel {
  if (lux >= 500) return "bright";
  if (lux >= 100) return "normal";
  if (lux >= 20) return "dim";
  return "dark";
}

export interface AmbientLightHandler {
  start: () => void;
  stop: () => void;
}

/** The slice of the Generic Sensor API used here (not in the TS DOM lib). */
interface AmbientLightSensorLike {
  readonly illuminance: number;
  addEventListener(type: "reading", listener: () => void): void;
  start(): void;
  stop(): void;
}

export function createAmbientLightHandler(
  onLightChange: (level: LightLevel, lux: number) => void,
): AmbientLightHandler {
  let sensor: AmbientLightSensorLike | null = null;
  let lastLevel: LightLevel = "normal";

  return {
    start: () => {
      if (!isAmbientLightSupported()) return;
      try {
        // @ts-expect-error — AmbientLightSensor is not in all TS lib defs
        const created: AmbientLightSensorLike = new AmbientLightSensor();
        sensor = created;
        created.addEventListener("reading", () => {
          const lux = created.illuminance;
          const level = classifyLightLevel(lux);
          if (level !== lastLevel) {
            lastLevel = level;
            onLightChange(level, lux);
          }
        });
        created.start();
      } catch {
        /* sensor unavailable or permission denied */
      }
    },
    stop: () => {
      if (sensor) {
        try { sensor.stop(); } catch { /* ignore */ }
        sensor = null;
      }
    },
  };
}

// =============================================================================
// DISPLAY ADAPTATIONS
// =============================================================================

export function computeAdaptations(
  lightLevel: LightLevel,
  museumDimming: boolean,
  batteryLow: boolean = false,
): DisplayAdaptations {
  if (museumDimming) {
    return {
      amoledBlack: true,
      boldText: true,
      textScale: 1.15,
      imageBrightness: 0.6,
      contrastBoost: 1.4,
      reduceAnimations: true,
      minimalUI: true,
    };
  }

  switch (lightLevel) {
    case "dark":
      return {
        amoledBlack: true,
        boldText: true,
        textScale: 1.1,
        imageBrightness: 0.65,
        contrastBoost: 1.35,
        reduceAnimations: batteryLow,
        minimalUI: false,
      };
    case "dim":
      return {
        amoledBlack: false,
        boldText: true,
        textScale: 1.05,
        imageBrightness: 0.8,
        contrastBoost: 1.2,
        reduceAnimations: batteryLow,
        minimalUI: false,
      };
    case "normal":
      return {
        amoledBlack: false,
        boldText: false,
        textScale: 1.0,
        imageBrightness: 1.0,
        contrastBoost: 1.0,
        reduceAnimations: batteryLow,
        minimalUI: false,
      };
    case "bright":
      return {
        amoledBlack: false,
        boldText: false,
        textScale: 1.0,
        imageBrightness: 1.0,
        contrastBoost: 1.1,
        reduceAnimations: batteryLow,
        minimalUI: false,
      };
  }
}

export function createDisplayMode(
  lightLevel: LightLevel = "normal",
  museumDimming: boolean = false,
): DisplayMode {
  return {
    lightLevel,
    museumDimming,
    adaptations: computeAdaptations(lightLevel, museumDimming),
  };
}

/**
 * Convert adaptations to inline CSS custom properties.
 * Apply to a container element to cascade display changes.
 */
export function adaptationsToCSS(a: DisplayAdaptations): Record<string, string> {
  return {
    "--text-scale": String(a.textScale),
    "--image-brightness": String(a.imageBrightness),
    "--contrast-boost": String(a.contrastBoost),
    ...(a.amoledBlack ? { "--background": "#000000", "--card": "#0a0a0a" } : {}),
    ...(a.boldText ? { "--font-weight-base": "600" } : {}),
  };
}

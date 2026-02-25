/**
 * =============================================================================
 * ANIMATION PERFORMANCE — Compositor-only animations and device adaptation
 * =============================================================================
 *
 * Rules:
 *   1. Only transform + opacity (no width/height/top/left)
 *   2. will-change only during active animations
 *   3. Respect prefers-reduced-motion
 *   4. Detect low-end devices and simplify
 */

// =============================================================================
// DEVICE CAPABILITY DETECTION
// =============================================================================

export type DeviceTier = "high" | "mid" | "low";

export interface DeviceCapabilities {
  tier: DeviceTier;
  coreCount: number;
  prefersReducedMotion: boolean;
  supportsWillChange: boolean;
  maxConcurrentAnimations: number;
}

/**
 * Detect device capabilities for animation performance decisions.
 * Safe for SSR — returns "mid" defaults when window is unavailable.
 */
export function detectDeviceCapabilities(): DeviceCapabilities {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return {
      tier: "mid",
      coreCount: 4,
      prefersReducedMotion: false,
      supportsWillChange: true,
      maxConcurrentAnimations: 3,
    };
  }

  const coreCount = navigator.hardwareConcurrency || 4;
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let tier: DeviceTier;
  if (coreCount >= 8) {
    tier = "high";
  } else if (coreCount >= 4) {
    tier = "mid";
  } else {
    tier = "low";
  }

  if (prefersReducedMotion) {
    tier = "low";
  }

  const maxConcurrentAnimations = tier === "high" ? 6 : tier === "mid" ? 3 : 1;

  return {
    tier,
    coreCount,
    prefersReducedMotion,
    supportsWillChange: true,
    maxConcurrentAnimations,
  };
}

// =============================================================================
// ANIMATION PROFILES — tier-specific animation configs
// =============================================================================

export interface AnimationProfile {
  /** Enable parallax effects */
  enableParallax: boolean;
  /** Enable particle effects */
  enableParticles: boolean;
  /** Transition duration multiplier (1.0 = standard) */
  transitionDurationMultiplier: number;
  /** Enable Ken Burns effect on images */
  enableKenBurns: boolean;
  /** Enable blur/backdrop effects */
  enableBlurEffects: boolean;
  /** Maximum simultaneous animations */
  maxConcurrentAnimations: number;
  /** Use simplified transition variants */
  useSimpleTransitions: boolean;
  /** Spring physics stiffness (higher = snappier) */
  springStiffness: number;
  /** Spring physics damping */
  springDamping: number;
}

export const ANIMATION_PROFILES: Record<DeviceTier, AnimationProfile> = {
  high: {
    enableParallax: true,
    enableParticles: true,
    transitionDurationMultiplier: 1.0,
    enableKenBurns: true,
    enableBlurEffects: true,
    maxConcurrentAnimations: 6,
    useSimpleTransitions: false,
    springStiffness: 260,
    springDamping: 20,
  },
  mid: {
    enableParallax: true,
    enableParticles: false,
    transitionDurationMultiplier: 0.8,
    enableKenBurns: true,
    enableBlurEffects: true,
    maxConcurrentAnimations: 3,
    useSimpleTransitions: false,
    springStiffness: 300,
    springDamping: 25,
  },
  low: {
    enableParallax: false,
    enableParticles: false,
    transitionDurationMultiplier: 0.5,
    enableKenBurns: false,
    enableBlurEffects: false,
    maxConcurrentAnimations: 1,
    useSimpleTransitions: true,
    springStiffness: 400,
    springDamping: 30,
  },
};

/**
 * Get the animation profile for the current device.
 */
export function getAnimationProfile(): AnimationProfile {
  const capabilities = detectDeviceCapabilities();
  return ANIMATION_PROFILES[capabilities.tier];
}

// =============================================================================
// COMPOSITOR-SAFE ANIMATIONS — transform + opacity only
// =============================================================================

export interface CompositorAnimation {
  property: "transform" | "opacity";
  from: string;
  to: string;
  duration: number;
  easing: string;
}

/**
 * Predefined compositor-safe animation presets.
 * These ONLY use transform + opacity to guarantee 60fps on the GPU.
 */
export const COMPOSITOR_ANIMATIONS = {
  slideUp: (profile: AnimationProfile): CompositorAnimation[] => [
    {
      property: "transform",
      from: "translateY(100%)",
      to: "translateY(0%)",
      duration: 300 * profile.transitionDurationMultiplier,
      easing: "cubic-bezier(0.16, 1, 0.3, 1)",
    },
    {
      property: "opacity",
      from: "0",
      to: "1",
      duration: 200 * profile.transitionDurationMultiplier,
      easing: "ease-out",
    },
  ],

  fadeIn: (profile: AnimationProfile): CompositorAnimation[] => [
    {
      property: "opacity",
      from: "0",
      to: "1",
      duration: 200 * profile.transitionDurationMultiplier,
      easing: "ease-in-out",
    },
  ],

  scaleIn: (profile: AnimationProfile): CompositorAnimation[] => [
    {
      property: "transform",
      from: "scale(0.95)",
      to: "scale(1)",
      duration: 250 * profile.transitionDurationMultiplier,
      easing: "cubic-bezier(0.16, 1, 0.3, 1)",
    },
    {
      property: "opacity",
      from: "0",
      to: "1",
      duration: 200 * profile.transitionDurationMultiplier,
      easing: "ease-out",
    },
  ],

  kenBurns: (profile: AnimationProfile): CompositorAnimation[] =>
    profile.enableKenBurns
      ? [
          {
            property: "transform",
            from: "scale(1) translate(0, 0)",
            to: "scale(1.1) translate(-2%, -1%)",
            duration: 15000,
            easing: "linear",
          },
        ]
      : [],

  crossfade: (_profile: AnimationProfile): CompositorAnimation[] => [
    {
      property: "opacity",
      from: "0",
      to: "1",
      duration: 500,
      easing: "ease-in-out",
    },
  ],
} as const;

// =============================================================================
// WILL-CHANGE MANAGER — apply only during active animations
// =============================================================================

/**
 * Properties that are safe for will-change hints.
 * Only apply during animations, remove when idle.
 */
export const WILL_CHANGE_SAFE_PROPERTIES = ["transform", "opacity"] as const;

/**
 * Validate that a CSS property is safe for animation.
 * Returns true only for compositor-thread properties.
 */
export function isCompositorSafe(property: string): boolean {
  const safeProperties = new Set([
    "transform",
    "opacity",
    "filter",
    "backdrop-filter",
    "clip-path",
  ]);
  return safeProperties.has(property);
}

/**
 * Build framer-motion variants that are compositor-safe.
 */
export function buildSafeVariants(
  profile: AnimationProfile,
): {
  initial: Record<string, string | number>;
  animate: Record<string, string | number>;
  exit: Record<string, string | number>;
  transition: Record<string, number | string>;
} {
  if (profile.useSimpleTransitions) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1 },
      exit: { opacity: 0 },
      transition: { duration: 0.15 },
    };
  }

  return {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -10 },
    transition: {
      type: "spring",
      stiffness: profile.springStiffness,
      damping: profile.springDamping,
    },
  };
}

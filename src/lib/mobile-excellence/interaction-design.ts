/**
 * =============================================================================
 * INTERACTION DESIGN — One-thumb, museum-floor-optimized mobile UX
 * =============================================================================
 *
 * Museum context constraints:
 *   - User is standing and walking; one hand holds phone, other hand is free
 *   - Eyes split between phone and artwork — low attention budget
 *   - Ambient noise varies: quiet galleries → noisy atria → outdoor courtyards
 *   - Lighting: dimly lit rooms, bright outdoor spaces, glare on screens
 *   - Sessions: 2-5 seconds of active interaction, then back to artwork
 *
 * Design principles:
 *   1. Thumb Zone First — all primary actions within natural thumb arc
 *   2. Glanceable — information hierarchy visible in <2 seconds
 *   3. Forgiving — large tap targets, undo available, no destructive taps
 *   4. Minimal Cognitive Load — at most 3 choices per screen
 *   5. Audio-Primary — screen is secondary; ears are primary sense
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type ThumbZone = "natural" | "stretch" | "hard_to_reach";
export type InteractionPriority = "primary" | "secondary" | "tertiary";
export type GestureType = "tap" | "long_press" | "swipe_left" | "swipe_right" | "swipe_up" | "swipe_down" | "pinch" | "double_tap";

export interface TouchTarget {
  id: string;
  name: string;
  /** Minimum tap target size in CSS px */
  minSize: number;
  /** Recommended tap target size in CSS px */
  recommendedSize: number;
  /** Minimum spacing between adjacent targets in CSS px */
  minSpacing: number;
  /** Where in thumb zone this should live */
  thumbZone: ThumbZone;
  /** Interaction priority */
  priority: InteractionPriority;
  /** Which gesture triggers this */
  gesture: GestureType;
  /** Whether it needs haptic feedback */
  hapticFeedback: boolean;
  /** Visual feedback on tap (ms) — how quickly state changes */
  feedbackLatencyMs: number;
}

export interface LayoutZone {
  id: string;
  name: string;
  description: string;
  /** Percentage of screen height from bottom */
  bottomPct: number;
  /** Percentage of screen height from top */
  topPct: number;
  /** What goes here */
  contents: string[];
  /** Reachability */
  thumbReach: ThumbZone;
}

export interface GlanceableRule {
  id: string;
  name: string;
  description: string;
  maxItems: number;
  maxTextLength: number;
  /** Font size minimum in sp (Android) / pt (iOS) */
  minFontSize: number;
  /** Line height multiplier */
  lineHeightMultiplier: number;
  /** Contrast ratio minimum */
  minContrastRatio: number;
}

export interface NavigationPattern {
  id: string;
  name: string;
  description: string;
  trigger: GestureType;
  /** Fallback gesture if primary is unavailable */
  fallbackTrigger?: GestureType;
  /** Visual cue for discoverability */
  visualAffordance: string;
  /** Animation duration in ms */
  transitionMs: number;
  /** Can be undone? */
  reversible: boolean;
}

// =============================================================================
// TOUCH TARGET SPECIFICATIONS
// =============================================================================

export const TOUCH_TARGETS: TouchTarget[] = [
  // ── Primary Controls (Always Visible, Bottom of Screen) ──────────

  {
    id: "play_pause",
    name: "Play/Pause Button",
    minSize: 56,
    recommendedSize: 64,
    minSpacing: 16,
    thumbZone: "natural",
    priority: "primary",
    gesture: "tap",
    hapticFeedback: true,
    feedbackLatencyMs: 16, // Instant — one frame
  },
  {
    id: "next_stop",
    name: "Next Stop Button",
    minSize: 48,
    recommendedSize: 56,
    minSpacing: 12,
    thumbZone: "natural",
    priority: "primary",
    gesture: "tap",
    hapticFeedback: true,
    feedbackLatencyMs: 16,
  },
  {
    id: "prev_stop",
    name: "Previous Stop Button",
    minSize: 48,
    recommendedSize: 56,
    minSpacing: 12,
    thumbZone: "natural",
    priority: "primary",
    gesture: "tap",
    hapticFeedback: true,
    feedbackLatencyMs: 16,
  },

  // ── Secondary Controls ──────────────────────────────────────────

  {
    id: "seek_bar",
    name: "Audio Seek Bar",
    minSize: 44,
    recommendedSize: 48,
    minSpacing: 8,
    thumbZone: "natural",
    priority: "secondary",
    gesture: "swipe_left",
    hapticFeedback: false,
    feedbackLatencyMs: 33, // Two frames
  },
  {
    id: "volume_control",
    name: "Volume Control",
    minSize: 44,
    recommendedSize: 48,
    minSpacing: 8,
    thumbZone: "stretch",
    priority: "secondary",
    gesture: "swipe_up",
    hapticFeedback: true,
    feedbackLatencyMs: 33,
  },
  {
    id: "speed_control",
    name: "Playback Speed",
    minSize: 44,
    recommendedSize: 48,
    minSpacing: 8,
    thumbZone: "stretch",
    priority: "secondary",
    gesture: "tap",
    hapticFeedback: true,
    feedbackLatencyMs: 50,
  },
  {
    id: "stop_list",
    name: "Stop List / Overview",
    minSize: 44,
    recommendedSize: 48,
    minSpacing: 8,
    thumbZone: "stretch",
    priority: "secondary",
    gesture: "swipe_up",
    hapticFeedback: false,
    feedbackLatencyMs: 100,
  },

  // ── Tertiary Controls ──────────────────────────────────────────

  {
    id: "share_button",
    name: "Share Tour",
    minSize: 44,
    recommendedSize: 44,
    minSpacing: 8,
    thumbZone: "hard_to_reach",
    priority: "tertiary",
    gesture: "tap",
    hapticFeedback: false,
    feedbackLatencyMs: 100,
  },
  {
    id: "settings",
    name: "Tour Settings",
    minSize: 44,
    recommendedSize: 44,
    minSpacing: 8,
    thumbZone: "hard_to_reach",
    priority: "tertiary",
    gesture: "tap",
    hapticFeedback: false,
    feedbackLatencyMs: 100,
  },
  {
    id: "feedback",
    name: "Rate This Stop",
    minSize: 44,
    recommendedSize: 48,
    minSpacing: 8,
    thumbZone: "stretch",
    priority: "tertiary",
    gesture: "tap",
    hapticFeedback: true,
    feedbackLatencyMs: 50,
  },
];

// =============================================================================
// THUMB ZONE LAYOUT
// =============================================================================

export const LAYOUT_ZONES: LayoutZone[] = [
  {
    id: "primary_action_bar",
    name: "Primary Action Bar",
    description: "Bottom bar with audio controls — always visible, always reachable",
    bottomPct: 0,
    topPct: 15,
    contents: ["Play/Pause", "Prev Stop", "Next Stop", "Seek Bar"],
    thumbReach: "natural",
  },
  {
    id: "content_area",
    name: "Content Area",
    description: "Scrollable area with stop info, artwork image, narration text",
    bottomPct: 15,
    topPct: 75,
    contents: ["Artwork Image", "Stop Title", "Narration Text", "Fun Facts"],
    thumbReach: "stretch",
  },
  {
    id: "status_header",
    name: "Status Header",
    description: "Minimal header with tour progress, back button, settings",
    bottomPct: 75,
    topPct: 100,
    contents: ["Tour Progress (3/12)", "Back Button", "Settings Gear"],
    thumbReach: "hard_to_reach",
  },
];

// =============================================================================
// NAVIGATION PATTERNS
// =============================================================================

export const NAVIGATION_PATTERNS: NavigationPattern[] = [
  {
    id: "swipe_next_stop",
    name: "Swipe to Next Stop",
    description: "Swipe left on content area to advance to next stop",
    trigger: "swipe_left",
    fallbackTrigger: "tap", // Next button fallback
    visualAffordance: "Peek of next stop card visible at right edge",
    transitionMs: 250,
    reversible: true,
  },
  {
    id: "swipe_prev_stop",
    name: "Swipe to Previous Stop",
    description: "Swipe right on content area to go back one stop",
    trigger: "swipe_right",
    visualAffordance: "Peek of previous stop card visible at left edge",
    transitionMs: 250,
    reversible: true,
  },
  {
    id: "swipe_up_overview",
    name: "Pull Up Stop Overview",
    description: "Swipe up from bottom bar to see all stops in a scrollable list",
    trigger: "swipe_up",
    fallbackTrigger: "tap", // Stop list button fallback
    visualAffordance: "Small handle/pill at top of action bar",
    transitionMs: 300,
    reversible: true,
  },
  {
    id: "double_tap_bookmark",
    name: "Double-Tap to Bookmark",
    description: "Double-tap artwork image to bookmark this stop",
    trigger: "double_tap",
    visualAffordance: "Heart animation overlay (like Instagram)",
    transitionMs: 200,
    reversible: true,
  },
  {
    id: "long_press_qa",
    name: "Long Press for Q&A",
    description: "Long press on narration text to ask a question about this artwork",
    trigger: "long_press",
    fallbackTrigger: "tap", // Q&A button fallback
    visualAffordance: "Subtle pulsing glow on text when Q&A is available",
    transitionMs: 300,
    reversible: true,
  },
];

// =============================================================================
// GLANCEABLE RULES
// =============================================================================

export const GLANCEABLE_RULES: GlanceableRule[] = [
  {
    id: "stop_title",
    name: "Stop Title",
    description: "Artwork/stop name must be readable in <1s",
    maxItems: 1,
    maxTextLength: 40,
    minFontSize: 20,
    lineHeightMultiplier: 1.3,
    minContrastRatio: 4.5,
  },
  {
    id: "tour_progress",
    name: "Tour Progress Indicator",
    description: "How far through the tour — visual + text",
    maxItems: 1,
    maxTextLength: 10, // e.g. "3 / 12"
    minFontSize: 14,
    lineHeightMultiplier: 1.2,
    minContrastRatio: 3.0, // Relaxed — supplementary info
  },
  {
    id: "audio_status",
    name: "Audio Status",
    description: "Playing/paused, current time, total time",
    maxItems: 3,
    maxTextLength: 15, // e.g. "2:15 / 4:30"
    minFontSize: 14,
    lineHeightMultiplier: 1.2,
    minContrastRatio: 4.5,
  },
  {
    id: "action_choices",
    name: "Per-Screen Action Choices",
    description: "Maximum number of distinct actions visible at once",
    maxItems: 3,
    maxTextLength: 20,
    minFontSize: 16,
    lineHeightMultiplier: 1.4,
    minContrastRatio: 4.5,
  },
];

// =============================================================================
// LOW-COGNITIVE-LOAD PRINCIPLES
// =============================================================================

export interface CognitiveLoadRule {
  id: string;
  principle: string;
  description: string;
  maxComplexity: string;
  verification: string;
}

export const COGNITIVE_LOAD_RULES: CognitiveLoadRule[] = [
  {
    id: "max_3_choices",
    principle: "Hick's Law: 3 Choices Max",
    description: "No screen should present more than 3 primary actions. Secondary actions are hidden behind a gesture or overflow menu.",
    maxComplexity: "3 primary actions per screen state",
    verification: "UI audit: count visible interactive elements per state",
  },
  {
    id: "progressive_disclosure",
    principle: "Progressive Disclosure",
    description: "Show essential info first; details available on demand. Tour player shows: artwork image, title, play button. Swipe or tap for description, fun facts, Q&A.",
    maxComplexity: "2 levels of information depth",
    verification: "Measure average content depth reached per session",
  },
  {
    id: "audio_primary",
    principle: "Audio-First, Screen-Second",
    description: "The narration carries the experience. The screen supplements. User should never need to read the screen to understand the tour.",
    maxComplexity: "0 required screen interactions during narration",
    verification: "Usability test: can user complete tour with screen off?",
  },
  {
    id: "consistent_placement",
    principle: "Spatial Consistency",
    description: "Controls are in the same position on every stop. Muscle memory works across the entire tour.",
    maxComplexity: "0 layout changes between stops",
    verification: "Compare layout screenshots across stops",
  },
  {
    id: "forgiving_interactions",
    principle: "Forgiving Input",
    description: "No single tap should cause irreversible action. Accidental taps are common when walking. Undo is always available.",
    maxComplexity: "All actions reversible within 5 seconds",
    verification: "Audit destructive action paths",
  },
  {
    id: "minimal_text_input",
    principle: "No Text Input During Tour",
    description: "Never ask user to type while touring. Use tap, swipe, voice, or selection-based inputs only.",
    maxComplexity: "0 keyboard appearances during active tour",
    verification: "Monitor keyboard appearance events during tour sessions",
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get touch targets for a specific priority */
export function getTargetsByPriority(priority: InteractionPriority): TouchTarget[] {
  return TOUCH_TARGETS.filter((t) => t.priority === priority);
}

/** Get targets in a specific thumb zone */
export function getTargetsByThumbZone(zone: ThumbZone): TouchTarget[] {
  return TOUCH_TARGETS.filter((t) => t.thumbZone === zone);
}

/** Validate that a tap target meets minimum size requirements */
export function validateTouchTarget(
  elementId: string,
  actualSize: number,
  actualSpacing: number,
): { valid: boolean; issues: string[] } {
  const spec = TOUCH_TARGETS.find((t) => t.id === elementId);
  if (!spec) return { valid: true, issues: [] };

  const issues: string[] = [];
  if (actualSize < spec.minSize) {
    issues.push(
      `${spec.name}: size ${actualSize}px < minimum ${spec.minSize}px (recommended: ${spec.recommendedSize}px)`,
    );
  }
  if (actualSpacing < spec.minSpacing) {
    issues.push(
      `${spec.name}: spacing ${actualSpacing}px < minimum ${spec.minSpacing}px`,
    );
  }
  return { valid: issues.length === 0, issues };
}

/** Check if a layout respects thumb zone constraints */
export function validateThumbZoneLayout(
  elements: Array<{ id: string; bottomPct: number }>,
): { valid: boolean; misplacements: string[] } {
  const misplacements: string[] = [];
  for (const el of elements) {
    const target = TOUCH_TARGETS.find((t) => t.id === el.id);
    if (!target) continue;

    if (target.thumbZone === "natural" && el.bottomPct > 20) {
      misplacements.push(
        `${target.name} should be in natural thumb zone (bottom 20%) but is at ${el.bottomPct}% from bottom`,
      );
    }
    if (target.thumbZone === "stretch" && el.bottomPct > 60) {
      misplacements.push(
        `${target.name} should be in stretch zone (bottom 60%) but is at ${el.bottomPct}% from bottom`,
      );
    }
  }
  return { valid: misplacements.length === 0, misplacements };
}

/** Get cognitive complexity score for a screen (lower = better) */
export function assessCognitiveLoad(screen: {
  primaryActions: number;
  visibleTextBlocks: number;
  requiresReading: boolean;
  requiresTyping: boolean;
  layoutChangesFromPrev: number;
}): { score: number; level: "low" | "medium" | "high"; issues: string[] } {
  let score = 0;
  const issues: string[] = [];

  if (screen.primaryActions > 3) {
    score += (screen.primaryActions - 3) * 2;
    issues.push(`Too many primary actions: ${screen.primaryActions} (max 3)`);
  }
  if (screen.visibleTextBlocks > 4) {
    score += (screen.visibleTextBlocks - 4);
    issues.push(`Too many text blocks: ${screen.visibleTextBlocks}`);
  }
  if (screen.requiresReading) {
    score += 2;
    issues.push("Requires reading to proceed — should be audio-first");
  }
  if (screen.requiresTyping) {
    score += 3;
    issues.push("Requires typing during tour — use tap/swipe/voice instead");
  }
  if (screen.layoutChangesFromPrev > 0) {
    score += screen.layoutChangesFromPrev * 2;
    issues.push(`Layout differs from previous screen in ${screen.layoutChangesFromPrev} ways`);
  }

  const level = score <= 2 ? "low" : score <= 5 ? "medium" : "high";
  return { score, level, issues };
}

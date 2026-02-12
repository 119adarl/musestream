/**
 * =============================================================================
 * ACCESSIBILITY AT SCALE — Museum tours for everyone
 * =============================================================================
 *
 * Museums are public spaces. Our product must be usable by:
 *   - Visitors with low vision (25%+ of 65+ museum visitors)
 *   - Visitors using screen readers (VoiceOver, TalkBack)
 *   - Visitors with motor impairments (limited fine motor control)
 *   - Visitors with cognitive disabilities (simple, predictable UX)
 *   - Visitors in bright sunlight or dimly lit galleries
 *   - Visitors who are deaf/hard-of-hearing (transcript + captions)
 *   - International visitors (RTL, non-Latin scripts, text expansion)
 *
 * Standards:
 *   - WCAG 2.2 AA minimum, AAA where practical
 *   - iOS Dynamic Type + Android display size fully supported
 *   - Screen reader experience is a first-class product, not an afterthought
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type A11yLevel = "A" | "AA" | "AAA";

export interface DynamicTextConfig {
  id: string;
  element: string;
  /** Default font size in CSS rem */
  defaultRem: number;
  /** Minimum font size in CSS rem (for legibility floor) */
  minRem: number;
  /** Maximum font size in CSS rem (to avoid layout breakage) */
  maxRem: number;
  /** Line height multiplier */
  lineHeight: number;
  /** Letter spacing in em (if needed for legibility) */
  letterSpacing: number;
  /** Whether text should wrap or truncate */
  overflow: "wrap" | "truncate" | "ellipsis";
  /** Maximum lines before truncation (0 = unlimited) */
  maxLines: number;
  /** Whether this element uses clamp() for fluid scaling */
  usesFluidType: boolean;
}

export interface ScreenReaderAnnouncement {
  id: string;
  event: string;
  /** What VoiceOver/TalkBack should announce */
  announcement: string;
  /** ARIA live region politeness */
  politeness: "polite" | "assertive" | "off";
  /** Whether to interrupt current announcement */
  interrupt: boolean;
  /** Delay in ms before announcing (to avoid collision with other announcements) */
  delayMs: number;
}

export interface ScreenReaderNavigation {
  id: string;
  region: string;
  /** ARIA role */
  role: string;
  /** ARIA label */
  label: string;
  /** Landmark or section */
  landmark: "main" | "navigation" | "complementary" | "banner" | "contentinfo" | "region";
  /** Rotor/heading level (1-6) */
  headingLevel?: number;
  /** Tab order */
  tabIndex: number;
  /** Custom actions available (iOS Rotor, Android TalkBack actions) */
  customActions: string[];
}

export interface ContrastRequirement {
  id: string;
  element: string;
  /** Minimum contrast ratio for normal text */
  minRatioNormal: number;
  /** Minimum contrast ratio for large text (18pt+ or 14pt+ bold) */
  minRatioLarge: number;
  /** Minimum contrast ratio for non-text elements (icons, borders) */
  minRatioNonText: number;
  /** Targeted WCAG level */
  level: A11yLevel;
  /** Which themes this applies to */
  themes: ("light" | "dark" | "high_contrast")[];
}

export interface HighContrastTheme {
  id: string;
  name: string;
  description: string;
  colors: {
    /** Primary text */
    textPrimary: string;
    /** Secondary text */
    textSecondary: string;
    /** Background */
    background: string;
    /** Surface (cards, dialogs) */
    surface: string;
    /** Primary action */
    actionPrimary: string;
    /** Primary action text */
    actionPrimaryText: string;
    /** Borders */
    border: string;
    /** Focus ring */
    focusRing: string;
    /** Error state */
    error: string;
    /** Success state */
    success: string;
    /** Link text */
    link: string;
    /** Audio player background */
    playerBg: string;
    /** Audio player controls */
    playerControls: string;
  };
  /** Minimum contrast ratio achieved */
  minContrastRatio: number;
}

export interface ReducedMotionPolicy {
  id: string;
  animation: string;
  /** Default behavior */
  defaultBehavior: string;
  /** Behavior when prefers-reduced-motion is active */
  reducedMotionBehavior: string;
  /** Whether animation is essential for understanding */
  essential: boolean;
}

export interface A11yAuditCheck {
  id: string;
  name: string;
  category: "dynamic_text" | "screen_reader" | "contrast" | "motor" | "cognitive" | "multimedia";
  description: string;
  wcagCriteria: string;
  level: A11yLevel;
  automatable: boolean;
  /** How to test manually */
  manualTestSteps: string[];
}

// =============================================================================
// DYNAMIC TEXT CONFIGURATION
// =============================================================================

export const DYNAMIC_TEXT_CONFIG: DynamicTextConfig[] = [
  {
    id: "stop_title",
    element: "Stop/Artwork Title",
    defaultRem: 1.5,
    minRem: 1.125,
    maxRem: 2.5,
    lineHeight: 1.2,
    letterSpacing: -0.01,
    overflow: "wrap",
    maxLines: 3,
    usesFluidType: true,
  },
  {
    id: "narration_text",
    element: "Narration Transcript",
    defaultRem: 1.0,
    minRem: 0.875,
    maxRem: 2.0,
    lineHeight: 1.6,
    letterSpacing: 0,
    overflow: "wrap",
    maxLines: 0, // unlimited
    usesFluidType: true,
  },
  {
    id: "audio_timestamp",
    element: "Audio Timer / Progress",
    defaultRem: 0.875,
    minRem: 0.75,
    maxRem: 1.5,
    lineHeight: 1.2,
    letterSpacing: 0.05,
    overflow: "truncate",
    maxLines: 1,
    usesFluidType: false,
  },
  {
    id: "button_label",
    element: "Button Labels",
    defaultRem: 1.0,
    minRem: 0.875,
    maxRem: 1.75,
    lineHeight: 1.2,
    letterSpacing: 0.02,
    overflow: "truncate",
    maxLines: 1,
    usesFluidType: false,
  },
  {
    id: "body_text",
    element: "Body / Description Text",
    defaultRem: 1.0,
    minRem: 0.875,
    maxRem: 2.0,
    lineHeight: 1.6,
    letterSpacing: 0,
    overflow: "wrap",
    maxLines: 0,
    usesFluidType: true,
  },
  {
    id: "caption",
    element: "Captions / Labels",
    defaultRem: 0.8125,
    minRem: 0.75,
    maxRem: 1.5,
    lineHeight: 1.4,
    letterSpacing: 0.02,
    overflow: "wrap",
    maxLines: 2,
    usesFluidType: false,
  },
  {
    id: "tour_progress",
    element: "Tour Progress Indicator",
    defaultRem: 0.875,
    minRem: 0.75,
    maxRem: 1.5,
    lineHeight: 1.2,
    letterSpacing: 0.05,
    overflow: "truncate",
    maxLines: 1,
    usesFluidType: false,
  },
];

// =============================================================================
// SCREEN READER ANNOUNCEMENTS
// =============================================================================

export const SCREEN_READER_ANNOUNCEMENTS: ScreenReaderAnnouncement[] = [
  {
    id: "tour_started",
    event: "tour.started",
    announcement: "Tour started. {tourName}. {totalStops} stops. Swipe left to advance to the first stop, or double-tap the play button to begin narration.",
    politeness: "assertive",
    interrupt: true,
    delayMs: 0,
  },
  {
    id: "stop_changed",
    event: "stop.changed",
    announcement: "Stop {currentStop} of {totalStops}. {stopTitle}. {artworkArtist}, {artworkYear}. Double-tap play to hear the narration.",
    politeness: "assertive",
    interrupt: true,
    delayMs: 300,
  },
  {
    id: "audio_playing",
    event: "audio.playing",
    announcement: "Playing. {stopTitle}. Duration {duration}.",
    politeness: "polite",
    interrupt: false,
    delayMs: 0,
  },
  {
    id: "audio_paused",
    event: "audio.paused",
    announcement: "Paused at {currentTime} of {duration}.",
    politeness: "polite",
    interrupt: false,
    delayMs: 0,
  },
  {
    id: "audio_ended",
    event: "audio.ended",
    announcement: "Narration complete. Swipe left for the next stop, or explore this artwork further.",
    politeness: "polite",
    interrupt: false,
    delayMs: 500,
  },
  {
    id: "tour_completed",
    event: "tour.completed",
    announcement: "Tour complete! You've visited all {totalStops} stops. Double-tap to rate this tour or swipe down to return to the museum page.",
    politeness: "assertive",
    interrupt: true,
    delayMs: 500,
  },
  {
    id: "buffering",
    event: "audio.buffering",
    announcement: "Loading audio. Please wait.",
    politeness: "polite",
    interrupt: false,
    delayMs: 2000, // Only announce if buffering takes > 2s
  },
  {
    id: "offline_mode",
    event: "network.offline",
    announcement: "You're offline. Cached content is available. Some features may be limited.",
    politeness: "polite",
    interrupt: false,
    delayMs: 0,
  },
  {
    id: "error",
    event: "error",
    announcement: "Something went wrong. {errorMessage}. Double-tap to try again.",
    politeness: "assertive",
    interrupt: true,
    delayMs: 0,
  },
];

// =============================================================================
// SCREEN READER NAVIGATION REGIONS
// =============================================================================

export const SCREEN_READER_REGIONS: ScreenReaderNavigation[] = [
  {
    id: "tour_header",
    region: "Tour Header",
    role: "banner",
    label: "Tour progress and navigation",
    landmark: "banner",
    headingLevel: 1,
    tabIndex: 0,
    customActions: ["Go to stop list", "Exit tour"],
  },
  {
    id: "artwork_content",
    region: "Artwork Content",
    role: "main",
    label: "Current artwork information and narration",
    landmark: "main",
    headingLevel: 2,
    tabIndex: 0,
    customActions: ["Read full description", "Ask a question about this artwork"],
  },
  {
    id: "audio_controls",
    region: "Audio Player Controls",
    role: "toolbar",
    label: "Audio playback controls",
    landmark: "complementary",
    tabIndex: 0,
    customActions: ["Play", "Pause", "Skip forward 15 seconds", "Skip backward 15 seconds", "Change speed"],
  },
  {
    id: "stop_navigation",
    region: "Stop Navigation",
    role: "navigation",
    label: "Navigate between tour stops",
    landmark: "navigation",
    tabIndex: 0,
    customActions: ["Next stop", "Previous stop", "View all stops"],
  },
];

// =============================================================================
// CONTRAST REQUIREMENTS
// =============================================================================

export const CONTRAST_REQUIREMENTS: ContrastRequirement[] = [
  {
    id: "body_text",
    element: "Body text, narration transcript",
    minRatioNormal: 4.5,
    minRatioLarge: 3.0,
    minRatioNonText: 3.0,
    level: "AA",
    themes: ["light", "dark", "high_contrast"],
  },
  {
    id: "ui_controls",
    element: "Buttons, icons, interactive elements",
    minRatioNormal: 4.5,
    minRatioLarge: 3.0,
    minRatioNonText: 3.0,
    level: "AA",
    themes: ["light", "dark", "high_contrast"],
  },
  {
    id: "high_contrast_text",
    element: "All text in high contrast mode",
    minRatioNormal: 7.0,
    minRatioLarge: 4.5,
    minRatioNonText: 3.0,
    level: "AAA",
    themes: ["high_contrast"],
  },
  {
    id: "focus_indicator",
    element: "Focus rings and keyboard navigation indicators",
    minRatioNormal: 3.0,
    minRatioLarge: 3.0,
    minRatioNonText: 3.0,
    level: "AA",
    themes: ["light", "dark", "high_contrast"],
  },
];

// =============================================================================
// HIGH CONTRAST THEMES
// =============================================================================

export const HIGH_CONTRAST_THEMES: HighContrastTheme[] = [
  {
    id: "high_contrast_light",
    name: "High Contrast Light",
    description: "Maximum contrast for bright environments (outdoor sculpture gardens, sunlit galleries)",
    colors: {
      textPrimary: "#000000",
      textSecondary: "#1A1A1A",
      background: "#FFFFFF",
      surface: "#F5F5F5",
      actionPrimary: "#0052CC",
      actionPrimaryText: "#FFFFFF",
      border: "#000000",
      focusRing: "#0052CC",
      error: "#CC0000",
      success: "#006600",
      link: "#0052CC",
      playerBg: "#F0F0F0",
      playerControls: "#000000",
    },
    minContrastRatio: 12.6,
  },
  {
    id: "high_contrast_dark",
    name: "High Contrast Dark",
    description: "Maximum contrast for dimly lit galleries and evening events",
    colors: {
      textPrimary: "#FFFFFF",
      textSecondary: "#E0E0E0",
      background: "#000000",
      surface: "#1A1A1A",
      actionPrimary: "#66B2FF",
      actionPrimaryText: "#000000",
      border: "#FFFFFF",
      focusRing: "#66B2FF",
      error: "#FF6666",
      success: "#66CC66",
      link: "#66B2FF",
      playerBg: "#1A1A1A",
      playerControls: "#FFFFFF",
    },
    minContrastRatio: 15.3,
  },
];

// =============================================================================
// REDUCED MOTION POLICIES
// =============================================================================

export const REDUCED_MOTION_POLICIES: ReducedMotionPolicy[] = [
  {
    id: "stop_transition",
    animation: "Stop-to-stop slide transition",
    defaultBehavior: "Slide left/right with 250ms ease-out",
    reducedMotionBehavior: "Instant content swap with no animation",
    essential: false,
  },
  {
    id: "audio_visualizer",
    animation: "Audio waveform/equalizer animation",
    defaultBehavior: "Real-time animated waveform bars",
    reducedMotionBehavior: "Static progress bar only",
    essential: false,
  },
  {
    id: "loading_spinner",
    animation: "Loading/buffering spinner",
    defaultBehavior: "Rotating spinner with pulse",
    reducedMotionBehavior: "Static 'Loading...' text with dots",
    essential: false,
  },
  {
    id: "bookmark_heart",
    animation: "Bookmark heart animation",
    defaultBehavior: "Heart scales up with bounce",
    reducedMotionBehavior: "Heart appears instantly, no animation",
    essential: false,
  },
  {
    id: "progress_indicator",
    animation: "Tour progress bar fill",
    defaultBehavior: "Smooth fill animation over 300ms",
    reducedMotionBehavior: "Instant fill, no animation",
    essential: false,
  },
  {
    id: "audio_play_feedback",
    animation: "Play button press ripple",
    defaultBehavior: "Ripple effect from tap point",
    reducedMotionBehavior: "Immediate color change only",
    essential: false,
  },
];

// =============================================================================
// ACCESSIBILITY AUDIT CHECKLIST
// =============================================================================

export const A11Y_AUDIT_CHECKS: A11yAuditCheck[] = [
  // ── Dynamic Text ──────────────────────────────────────────────

  {
    id: "dynamic_text_support",
    name: "Dynamic Type / Font Scaling",
    category: "dynamic_text",
    description: "All text must scale with system font size settings (iOS Dynamic Type, Android font scale)",
    wcagCriteria: "1.4.4 Resize text",
    level: "AA",
    automatable: true,
    manualTestSteps: [
      "Set system font size to maximum (iOS: Settings > Display > Text Size > max, Android: Settings > Display > Font Size > max)",
      "Open tour player",
      "Verify all text is readable and no content is cut off",
      "Verify layout does not break (no overlapping elements)",
      "Verify buttons remain tappable (not obscured by enlarged text)",
    ],
  },
  {
    id: "text_reflow",
    name: "Text Reflow at 400% Zoom",
    category: "dynamic_text",
    description: "Content must reflow in a single column at 400% zoom without horizontal scrolling",
    wcagCriteria: "1.4.10 Reflow",
    level: "AA",
    automatable: false,
    manualTestSteps: [
      "In browser, zoom to 400%",
      "Verify no horizontal scrollbar appears",
      "Verify all content is accessible by vertical scrolling only",
      "Verify no content is hidden or truncated",
    ],
  },

  // ── Screen Reader ──────────────────────────────────────────────

  {
    id: "screen_reader_tour_flow",
    name: "Complete Tour Flow with Screen Reader",
    category: "screen_reader",
    description: "A user must be able to complete an entire tour using only VoiceOver or TalkBack",
    wcagCriteria: "2.1.1 Keyboard (screen reader equivalent)",
    level: "A",
    automatable: false,
    manualTestSteps: [
      "Enable VoiceOver (iOS) or TalkBack (Android)",
      "Navigate to a tour and start it",
      "Verify tour start is announced",
      "Navigate through all stops using swipe gestures",
      "Play, pause, and seek audio",
      "Verify each stop change is announced with title and artist",
      "Complete the tour and verify completion announcement",
    ],
  },
  {
    id: "aria_landmarks",
    name: "ARIA Landmarks and Roles",
    category: "screen_reader",
    description: "All major regions have correct ARIA roles and labels",
    wcagCriteria: "1.3.1 Info and Relationships",
    level: "A",
    automatable: true,
    manualTestSteps: [
      "Open Accessibility Inspector (Xcode) or Accessibility Scanner (Android)",
      "Verify banner, main, navigation, and complementary landmarks exist",
      "Verify all landmarks have descriptive labels",
      "Verify heading hierarchy is logical (h1 > h2 > h3)",
    ],
  },
  {
    id: "live_regions",
    name: "Live Region Announcements",
    category: "screen_reader",
    description: "Dynamic content changes are announced via ARIA live regions",
    wcagCriteria: "4.1.3 Status Messages",
    level: "AA",
    automatable: false,
    manualTestSteps: [
      "Enable screen reader",
      "Start audio playback — verify 'Playing' is announced",
      "Pause audio — verify 'Paused' is announced",
      "Navigate to next stop — verify stop change is announced",
      "Trigger a network error — verify error message is announced",
    ],
  },

  // ── Contrast ───────────────────────────────────────────────────

  {
    id: "contrast_normal",
    name: "Text Contrast (Normal)",
    category: "contrast",
    description: "All normal-size text meets 4.5:1 contrast ratio",
    wcagCriteria: "1.4.3 Contrast (Minimum)",
    level: "AA",
    automatable: true,
    manualTestSteps: [
      "Run axe-core or Lighthouse accessibility audit",
      "Check all text elements for contrast ratio >= 4.5:1",
      "Test in both light and dark modes",
    ],
  },
  {
    id: "contrast_high_contrast",
    name: "High Contrast Mode",
    category: "contrast",
    description: "High contrast theme achieves 7:1 ratio for all text",
    wcagCriteria: "1.4.6 Contrast (Enhanced)",
    level: "AAA",
    automatable: true,
    manualTestSteps: [
      "Enable high contrast mode in app settings",
      "Verify all text achieves 7:1 contrast ratio",
      "Verify UI remains usable and aesthetically acceptable",
    ],
  },

  // ── Motor ──────────────────────────────────────────────────────

  {
    id: "touch_target_size",
    name: "Touch Target Size (44x44 minimum)",
    category: "motor",
    description: "All interactive elements are at least 44x44 CSS px",
    wcagCriteria: "2.5.8 Target Size (Minimum)",
    level: "AA",
    automatable: true,
    manualTestSteps: [
      "Use browser DevTools to measure all button/link/control sizes",
      "Verify all are >= 44x44 CSS px",
      "Verify spacing between adjacent targets is >= 8px",
    ],
  },
  {
    id: "switch_control",
    name: "Switch Control / Voice Control Compatible",
    category: "motor",
    description: "Tour can be operated via iOS Switch Control or Android Switch Access",
    wcagCriteria: "2.1.1 Keyboard",
    level: "A",
    automatable: false,
    manualTestSteps: [
      "Enable Switch Control (iOS) or Switch Access (Android)",
      "Navigate through tour using switch scanning",
      "Verify all actions are reachable",
      "Verify focus order is logical",
    ],
  },

  // ── Cognitive ──────────────────────────────────────────────────

  {
    id: "simple_language",
    name: "Simple Language in UI",
    category: "cognitive",
    description: "UI labels, instructions, and error messages use simple, clear language",
    wcagCriteria: "3.1.5 Reading Level",
    level: "AAA",
    automatable: false,
    manualTestSteps: [
      "Review all UI copy for reading level (target: 8th grade or below)",
      "Verify error messages explain what happened and what to do",
      "Verify no jargon in user-facing text",
    ],
  },

  // ── Multimedia ─────────────────────────────────────────────────

  {
    id: "audio_transcript",
    name: "Audio Transcript Available",
    category: "multimedia",
    description: "Full text transcript is available for all audio narration",
    wcagCriteria: "1.2.1 Audio-only (Prerecorded)",
    level: "A",
    automatable: true,
    manualTestSteps: [
      "Open any tour stop",
      "Verify a 'Show Transcript' or 'Read Along' option is available",
      "Verify transcript text matches audio content",
      "Verify transcript updates/highlights as audio plays",
    ],
  },
  {
    id: "no_autoplay",
    name: "No Autoplay Audio",
    category: "multimedia",
    description: "Audio never plays automatically without user action",
    wcagCriteria: "1.4.2 Audio Control",
    level: "A",
    automatable: true,
    manualTestSteps: [
      "Navigate to a tour stop",
      "Verify audio does NOT play automatically",
      "Verify a clear play button is visible",
    ],
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get audit checks by category */
export function getAuditChecksByCategory(category: A11yAuditCheck["category"]): A11yAuditCheck[] {
  return A11Y_AUDIT_CHECKS.filter((c) => c.category === category);
}

/** Get audit checks by WCAG level */
export function getAuditChecksByLevel(level: A11yLevel): A11yAuditCheck[] {
  return A11Y_AUDIT_CHECKS.filter((c) => c.level === level);
}

/** Get automatable checks only */
export function getAutomatableChecks(): A11yAuditCheck[] {
  return A11Y_AUDIT_CHECKS.filter((c) => c.automatable);
}

/** Validate contrast ratio meets requirement */
export function validateContrast(
  foregroundHex: string,
  backgroundHex: string,
  isLargeText: boolean,
  level: A11yLevel,
): { passes: boolean; ratio: number; required: number } {
  const fgLuminance = relativeLuminance(foregroundHex);
  const bgLuminance = relativeLuminance(backgroundHex);

  const lighter = Math.max(fgLuminance, bgLuminance);
  const darker = Math.min(fgLuminance, bgLuminance);
  const ratio = (lighter + 0.05) / (darker + 0.05);

  let required: number;
  if (level === "AAA") {
    required = isLargeText ? 4.5 : 7.0;
  } else {
    required = isLargeText ? 3.0 : 4.5;
  }

  return {
    passes: ratio >= required,
    ratio: Math.round(ratio * 100) / 100,
    required,
  };
}

/** Calculate relative luminance from hex color */
function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  const [r, g, b] = rgb.map((c) => {
    const sRGB = c / 255;
    return sRGB <= 0.03928 ? sRGB / 12.92 : Math.pow((sRGB + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Convert hex color to RGB values */
function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.substring(0, 2), 16),
    parseInt(clean.substring(2, 4), 16),
    parseInt(clean.substring(4, 6), 16),
  ];
}

/** Get screen reader announcement for an event */
export function getAnnouncement(eventName: string): ScreenReaderAnnouncement | undefined {
  return SCREEN_READER_ANNOUNCEMENTS.find((a) => a.event === eventName);
}

/** Format an announcement with dynamic values */
export function formatAnnouncement(
  announcement: ScreenReaderAnnouncement,
  values: Record<string, string | number>,
): string {
  let text = announcement.announcement;
  for (const [key, value] of Object.entries(values)) {
    text = text.replace(`{${key}}`, String(value));
  }
  return text;
}

/** Check if all dynamic text configs support fluid scaling */
export function auditFluidTextSupport(): {
  supported: number;
  total: number;
  unsupported: string[];
} {
  const unsupported = DYNAMIC_TEXT_CONFIG.filter((c) => !c.usesFluidType).map((c) => c.element);
  return {
    supported: DYNAMIC_TEXT_CONFIG.length - unsupported.length,
    total: DYNAMIC_TEXT_CONFIG.length,
    unsupported,
  };
}

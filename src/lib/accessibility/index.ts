/**
 * =============================================================================
 * Accessibility Module — Public API
 * =============================================================================
 *
 * Centralized accessibility features for WCAG 2.2 AAA conformance:
 * - Context & settings management (simplified mode, preferences)
 * - Audio descriptions (artwork + all visual content)
 * - Extended audio descriptions (SC 1.2.7 — pauses narration)
 * - Closed captions (WebVTT, multi-format export)
 * - Screen reader utilities (live regions, skip links, focus management)
 * - WCAG audit engine (automated SC mapping)
 * - Preferences export/import (cross-device sync)
 * =============================================================================
 */

// Context and Provider
export {
  AccessibilityProvider,
  useAccessibility,
  type AccessibilitySettings,
} from "./context";

// Audio descriptions (artwork-level)
export {
  generateAudioDescription,
  generateGalleryDescription,
  generateTransitionDescription,
  type AudioDescription,
  type DescriptionLevel,
} from "./audio-descriptions";

// Extended audio descriptions (all visual content — SC 1.2.7 AAA)
export {
  describeUIControl,
  describeMap,
  describePhoto,
  describeChart,
  describeEnvironment,
  describeTransition,
  buildADTrack,
  adTrackToWebVTT,
  type ExtendedDescription,
  type AudioDescriptionTrack,
  type VisualContentType,
} from "./extended-audio-descriptions";

// Closed captions (WebVTT — SC 1.2.2, 1.2.4)
export {
  trackToWebVTT,
  createNarrationTrack,
  createTrackFromText,
  exportCaptionFile,
  exportTranscript,
  exportAsSRT,
  captionStyles,
  saveCaptionPreferences,
  loadCaptionPreferences,
  DEFAULT_CAPTION_PREFS,
  type CaptionCue,
  type CaptionCueType,
  type CaptionTrack,
  type CaptionPreferences,
} from "./closed-captions";

// Screen reader utilities
export {
  ScreenReaderOnly,
  Announcer,
  skipLinkTarget,
  useAnnounce,
  useFocusTrap,
  SkipToMainContent,
  useRovingTabIndex,
  AccessibleDescriptionList,
} from "./screen-reader-utils";

// WCAG 2.2 AAA audit engine
export {
  runWCAGAudit,
  parseColor,
  relativeLuminance,
  contrastRatio,
  meetsContrastLevel,
  WCAG_CRITERIA,
  type AuditFinding,
  type AuditReport,
  type AuditSeverity,
  type WCAGLevel,
  type WCAGPrinciple,
} from "./wcag-audit";

// Preferences export/import (cross-device sync)
export {
  exportPreferences,
  downloadPreferencesFile,
  preferencesToUrlParam,
  getShareableUrl,
  parsePreferencesFile,
  parsePreferencesFromUrl,
  checkUrlForPreferences,
  promptFileImport,
  mergePreferences,
  type AccessibilityPreferencesBundle,
} from "./preferences-sync";

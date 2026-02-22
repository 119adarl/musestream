/**
 * =============================================================================
 * UX SCENARIOS — Public API
 * =============================================================================
 *
 * 50 visitor scenario simulations + the fixes they drove.
 *
 * A. Accessibility Surfacing — wheelchair, text mode, gentle, large targets
 * B. Language & Culture — language status, cultural context, step labels
 * C. Navigation & Quick Entry — value prop, quick start, scan & learn
 * D. Situational Awareness — battery, data, duration, practical info, wrap-up
 * E. Technical Resilience — device detection, session persistence, reading mode
 * F. Social & Emotional Safety — emergency comfort, crowd comfort, auto-pilot
 * G. Content Control — sensitivity filter, departments, TLDR, export, reports
 * H. Device Adaptation — small screen, audio buffering
 * I. Trust & Preview — unsupported museums, preview/demo mode, home preview
 * J. Walking Distance — distance estimation
 * =============================================================================
 */

// Scenarios
export {
  VISITOR_SCENARIOS,
  getScenarioStats,
  getScenariosByPriority,
  getScenariosByCategory,
  type VisitorScenario,
  type ScenarioFix,
  type FailureCategory,
  type FixPriority,
} from "./visitor-scenarios";

// A. Accessibility surfacing
export {
  ACCESSIBILITY_QUICK_PICKS,
  DEFAULT_ACCESSIBILITY_NEEDS,
  getActiveAccessibilityLabels,
  getStopStateIndicator,
  type AccessibilityQuickPick,
  type AccessibilityNeeds,
  type StopStateIndicator,
} from "./ux-fixes";

// B. Language & Culture
export {
  EXPANDED_LANGUAGE_STATUS,
  getLanguageStatus,
  getAvailableLanguages,
  getLanguageUnavailableMessage,
  STEP_LABELS,
  getStepLabels,
  WESTERN_ART_CONCEPTS,
  shouldShowCulturalContext,
  type LanguageAvailability,
  type CulturalContextConfig,
} from "./ux-fixes";

// C. Navigation & Quick Entry
export {
  VALUE_PROPOSITION,
  getValueProposition,
  getQuickStartDefaults,
  QUICK_START_LABELS,
  SCAN_LEARN_LABELS,
  CONTINUE_EXPLORING_LABELS,
  type QuickStartDefaults,
  type ScanAndLearnConfig,
} from "./ux-fixes";

// D. Situational Awareness
export {
  DURATION_OPTIONS,
  getDurationOption,
  suggestDurationFromClosingTime,
  PRACTICAL_INFO_TYPES,
  getPracticalInfoLabel,
  assessBattery,
  estimateDataUsage,
  WRAP_UP_LABELS,
  DISPLAY_MODES,
  type ExtendedDuration,
  type PracticalInfo,
  type BatteryWarning,
  type DataUsageEstimate,
  type DisplayMode,
} from "./ux-fixes";

// E. Technical Resilience
export {
  detectDeviceCapability,
  saveTourPosition,
  loadTourPosition,
  READING_MODE_LABELS,
  type DeviceCapability,
  type PersistedTourPosition,
} from "./ux-fixes";

// F. Social & Emotional Safety
export {
  EMERGENCY_OPTIONS,
  EMERGENCY_HEADER,
  BREATHING_EXERCISE,
  getBreathingCycleDuration,
  CROWD_COMFORT_LABELS,
  DEFAULT_AUTO_PILOT,
  AUTO_PILOT_LABELS,
  type EmergencyOption,
  type BreathingStep,
  type CrowdComfortConfig,
  type AutoPilotConfig,
} from "./ux-fixes";

// G. Content Control
export {
  DEFAULT_CONTENT_SENSITIVITY,
  CONTENT_SENSITIVITY_LABELS,
  MUSEUM_DEPARTMENTS,
  getDepartmentsForMuseum,
  TLDR_LABELS,
  EXPORT_LABELS,
  REPORT_CATEGORIES,
  createContentReport,
  type ContentSensitivityFilter,
  type DepartmentFilter,
  type DepartmentOption,
  type ReportCategory,
  type ContentReport,
} from "./ux-fixes";

// H. Device Adaptation
export {
  isSmallScreen,
  getGuideGridColumns,
  getAudioBufferingConfig,
  type AudioBufferingConfig,
} from "./ux-fixes";

// I. Trust & Preview
export {
  getUnsupportedMuseumMessage,
  PREVIEW_MODE_LABELS,
  HOME_PREVIEW_LABELS,
  type UnsupportedMuseumInfo,
} from "./ux-fixes";

// J. Walking Distance
export {
  estimateWalkingDistance,
  type WalkingDistanceEstimate,
} from "./ux-fixes";

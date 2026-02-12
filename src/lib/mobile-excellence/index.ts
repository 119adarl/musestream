/**
 * =============================================================================
 * MOBILE EXCELLENCE — Best-in-class museum tour experience on real phones
 * =============================================================================
 *
 * Six workstreams:
 *   1. Performance Optimization — JS payload, hydration, museum-floor network
 *   2. Interaction Design — One-thumb nav, large targets, low cognitive load
 *   3. Audio Continuity — Seamless transitions, interruption handling, lock screen
 *   4. Battery & Data Efficiency — Cache policies, audio compression, prefetch
 *   5. Accessibility at Scale — Dynamic text, screen reader, high contrast
 *   6. Device Matrix QA — Real-device testing, known issues, museum floor checks
 *
 * =============================================================================
 */

// ── Performance Optimization ─────────────────────────────────────
export {
  type NetworkProfile,
  type MobilePerfBudget,
  type OptimizationStrategy,
  type PerfBenchmark,
  MUSEUM_NETWORK_PROFILES,
  MOBILE_PERF_BUDGETS,
  OPTIMIZATION_STRATEGIES,
  EXPECTED_BENCHMARKS,
  getBudgetsByCategory,
  getBudgetsForDevice,
  getBlockingBudgets,
  checkBudget,
  getStrategiesByROI,
  selectNetworkProfile,
  createBenchmark,
} from "./performance-optimization";

// ── Interaction Design ───────────────────────────────────────────
export {
  type ThumbZone,
  type InteractionPriority,
  type GestureType,
  type TouchTarget,
  type LayoutZone,
  type GlanceableRule,
  type NavigationPattern,
  type CognitiveLoadRule,
  TOUCH_TARGETS,
  LAYOUT_ZONES,
  NAVIGATION_PATTERNS,
  GLANCEABLE_RULES,
  COGNITIVE_LOAD_RULES,
  getTargetsByPriority,
  getTargetsByThumbZone,
  validateTouchTarget,
  validateThumbZoneLayout,
  assessCognitiveLoad,
} from "./interaction-design";

// ── Audio Continuity ─────────────────────────────────────────────
export {
  type AudioState,
  type InterruptionType,
  type ResumeStrategy,
  type InterruptionHandler,
  type StopTransition,
  type AudioBufferStrategy,
  type LockScreenConfig,
  type AudioSessionConfig,
  INTERRUPTION_HANDLERS,
  STOP_TRANSITIONS,
  BUFFER_STRATEGIES,
  LOCK_SCREEN_CONFIG,
  AUDIO_SESSION_CONFIG,
  getInterruptionHandler,
  selectBufferStrategy,
  calculatePrefetchRequirements,
  selectTransition,
  getAutoResumeHandlers,
  getManualResumeHandlers,
} from "./audio-continuity";

// ── Battery & Data Efficiency ────────────────────────────────────
export {
  type BatteryLevel,
  type DataMode,
  type AudioCodec,
  type AudioCompressionProfile,
  type CachePolicy,
  type PrefetchRule,
  type PrefetchCondition,
  type BatteryPolicy,
  type DataUsageEstimate,
  AUDIO_COMPRESSION_PROFILES,
  CACHE_POLICIES,
  PREFETCH_RULES,
  BATTERY_POLICIES,
  selectAudioProfile,
  getBatteryPolicy,
  estimateDataUsage,
  getActivePrefetchRules,
  getCachePolicy,
} from "./battery-data-efficiency";

// ── Accessibility at Scale ───────────────────────────────────────
export {
  type A11yLevel,
  type DynamicTextConfig,
  type ScreenReaderAnnouncement,
  type ScreenReaderNavigation,
  type ContrastRequirement,
  type HighContrastTheme,
  type ReducedMotionPolicy,
  type A11yAuditCheck,
  DYNAMIC_TEXT_CONFIG,
  SCREEN_READER_ANNOUNCEMENTS,
  SCREEN_READER_REGIONS,
  CONTRAST_REQUIREMENTS,
  HIGH_CONTRAST_THEMES,
  REDUCED_MOTION_POLICIES,
  A11Y_AUDIT_CHECKS,
  getAuditChecksByCategory,
  getAuditChecksByLevel,
  getAutomatableChecks,
  validateContrast,
  getAnnouncement,
  formatAnnouncement,
  auditFluidTextSupport,
} from "./accessibility-mobile";

// ── Device Matrix QA ────────────────────────────────────────────
export {
  type DeviceTier,
  type OS,
  type TestResult,
  type IssueSeverity,
  type IssueStatus,
  type TestDevice,
  type KnownIssue,
  type CompatibilityTestCase,
  type MuseumFloorTest,
  type CompatibilityMatrix,
  TEST_DEVICES,
  KNOWN_ISSUES,
  COMPATIBILITY_TESTS,
  MUSEUM_FLOOR_TESTS,
  getDevicesByTier,
  getDevicesByOS,
  getDevicesByPriority,
  getIssuesBySeverity,
  getIssuesForDevice,
  getOpenIssues,
  getBlockingTests,
  getTestsByCategory,
  buildEmptyCompatibilityMatrix,
  calculateVisitorCoverage,
  getReleaseBlockingFloorTests,
} from "./device-matrix-qa";

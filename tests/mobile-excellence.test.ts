/**
 * =============================================================================
 * MOBILE EXCELLENCE TEST SUITE
 * =============================================================================
 *
 * Tests all six workstreams of the mobile excellence program:
 *   1. Performance Optimization
 *   2. Interaction Design
 *   3. Audio Continuity
 *   4. Battery & Data Efficiency
 *   5. Accessibility at Scale
 *   6. Device Matrix QA
 *
 * Run: npx vitest run tests/mobile-excellence.test.ts
 * =============================================================================
 */

import {
  // Performance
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

  // Interaction Design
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

  // Audio Continuity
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

  // Battery & Data
  AUDIO_COMPRESSION_PROFILES,
  CACHE_POLICIES,
  PREFETCH_RULES,
  BATTERY_POLICIES,
  selectAudioProfile,
  getBatteryPolicy,
  estimateDataUsage,
  getActivePrefetchRules,
  getCachePolicy,

  // Accessibility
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

  // Device Matrix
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
} from "../src/lib/mobile-excellence";
import { describe, it, expect } from "vitest";

describe("Mobile Excellence", () => {
  it("passes all assertions", () => {

// =============================================================================
// TEST RUNNER
// =============================================================================

let passed = 0;
let failed = 0;

function assert(condition: boolean, name: string, detail?: string): void {
  if (condition) {
    passed++;
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

// =============================================================================
// 1. PERFORMANCE OPTIMIZATION
// =============================================================================

console.log("\n━━━ 1. PERFORMANCE OPTIMIZATION ━━━\n");

// Network profiles
assert(MUSEUM_NETWORK_PROFILES.length >= 5, "At least 5 museum network profiles defined");
assert(
  MUSEUM_NETWORK_PROFILES.some((p) => p.connectionType === "offline"),
  "Offline network profile exists",
);
assert(
  MUSEUM_NETWORK_PROFILES.some((p) => p.intermittent),
  "Intermittent network profile exists",
);

// Performance budgets
assert(MOBILE_PERF_BUDGETS.length >= 12, `At least 12 mobile perf budgets defined (got ${MOBILE_PERF_BUDGETS.length})`);
assert(
  getBudgetsByCategory("js_payload").length >= 2,
  "At least 2 JS payload budgets",
);
assert(
  getBudgetsByCategory("audio").length >= 2,
  "At least 2 audio-specific budgets",
);
assert(
  getBlockingBudgets().length >= 5,
  `At least 5 blocking budgets (got ${getBlockingBudgets().length})`,
);

// Budget for low-end devices
const lowEndBudgets = getBudgetsForDevice("low_end");
assert(
  lowEndBudgets.length >= 2,
  `Low-end device has specific budgets (got ${lowEndBudgets.length})`,
);

// Budget checking function
const jsBudget = MOBILE_PERF_BUDGETS.find((b) => b.id === "initial-js-gzip")!;
const passResult = checkBudget(jsBudget, 55);
assert(passResult.passed, "55KB gzip passes 60KB budget");
assert(passResult.overBy === 0, "No overage when under budget");

const failResult = checkBudget(jsBudget, 80);
assert(!failResult.passed, "80KB gzip fails 60KB budget");
assert(failResult.overBy === 20, `Over by 20KB (got ${failResult.overBy})`);
assert(failResult.overByPct === 33, `33% over budget (got ${failResult.overByPct})`);

// Optimization strategies
assert(OPTIMIZATION_STRATEGIES.length >= 7, `At least 7 optimization strategies (got ${OPTIMIZATION_STRATEGIES.length})`);
const roiSorted = getStrategiesByROI();
assert(
  roiSorted[0].impact === "high" || roiSorted[0].effort === "low",
  "Top ROI strategy has high impact or low effort",
);

// Benchmarks
assert(EXPECTED_BENCHMARKS.length >= 8, `At least 8 expected benchmarks (got ${EXPECTED_BENCHMARKS.length})`);
for (const bench of EXPECTED_BENCHMARKS) {
  assert(
    bench.after < bench.before,
    `Benchmark "${bench.metric}" improves (${bench.before} → ${bench.after} ${bench.unit})`,
  );
  assert(bench.improvementPct > 0, `Benchmark "${bench.metric}" has positive improvement (${bench.improvementPct}%)`);
}

// Network profile selection
const slowNetwork = selectNetworkProfile("3g", 1.5, 300);
assert(slowNetwork.connectionType === "3g", `3G network detected as 3G (got ${slowNetwork.connectionType})`);
const fastNetwork = selectNetworkProfile("4g", 15, 50);
assert(fastNetwork.connectionType === "wifi", "Fast 4G treated as good WiFi");

// createBenchmark function
const custom = createBenchmark("Test Metric", "Pixel 7a", "Museum WiFi", 100, 50, "ms", "custom-opt");
assert(custom.improvementPct === 50, `createBenchmark calculates 50% improvement (got ${custom.improvementPct})`);

// =============================================================================
// 2. INTERACTION DESIGN
// =============================================================================

console.log("\n━━━ 2. INTERACTION DESIGN ━━━\n");

// Touch targets
assert(TOUCH_TARGETS.length >= 8, `At least 8 touch targets defined (got ${TOUCH_TARGETS.length})`);

// All targets meet 44px minimum
for (const target of TOUCH_TARGETS) {
  assert(target.minSize >= 44, `${target.name} meets 44px minimum (${target.minSize}px)`);
}

// Play/pause is the largest and fastest-feedback target
const playPause = TOUCH_TARGETS.find((t) => t.id === "play_pause")!;
assert(playPause.recommendedSize >= 56, `Play/Pause recommended size >= 56px (got ${playPause.recommendedSize})`);
assert(playPause.feedbackLatencyMs <= 16, `Play/Pause feedback in <= 16ms (got ${playPause.feedbackLatencyMs}ms)`);
assert(playPause.thumbZone === "natural", "Play/Pause is in natural thumb zone");
assert(playPause.hapticFeedback, "Play/Pause has haptic feedback");

// Priority distribution
const primary = getTargetsByPriority("primary");
const secondary = getTargetsByPriority("secondary");
const tertiary = getTargetsByPriority("tertiary");
assert(primary.length >= 3, `At least 3 primary targets (got ${primary.length})`);
assert(secondary.length >= 3, `At least 3 secondary targets (got ${secondary.length})`);
assert(tertiary.length >= 2, `At least 2 tertiary targets (got ${tertiary.length})`);

// All primary targets are in natural thumb zone
for (const t of primary) {
  assert(t.thumbZone === "natural", `Primary target "${t.name}" is in natural thumb zone`);
}

// Thumb zone validation
const goodLayout = validateThumbZoneLayout([
  { id: "play_pause", bottomPct: 5 },
  { id: "next_stop", bottomPct: 5 },
]);
assert(goodLayout.valid, "Good layout passes thumb zone validation");

const badLayout = validateThumbZoneLayout([
  { id: "play_pause", bottomPct: 80 }, // Play button at top — wrong!
]);
assert(!badLayout.valid, "Play button at top of screen fails validation");
assert(badLayout.misplacements.length > 0, "Misplacement details provided");

// Touch target validation
const validTarget = validateTouchTarget("play_pause", 64, 16);
assert(validTarget.valid, "64px play button with 16px spacing is valid");

const invalidTarget = validateTouchTarget("play_pause", 30, 4);
assert(!invalidTarget.valid, "30px play button with 4px spacing is invalid");
assert(invalidTarget.issues.length === 2, `2 issues found (got ${invalidTarget.issues.length})`);

// Layout zones
assert(LAYOUT_ZONES.length >= 3, "At least 3 layout zones defined");
assert(LAYOUT_ZONES[0].thumbReach === "natural", "Bottom zone is natural thumb reach");

// Navigation patterns
assert(NAVIGATION_PATTERNS.length >= 4, `At least 4 navigation patterns (got ${NAVIGATION_PATTERNS.length})`);
assert(
  NAVIGATION_PATTERNS.every((n) => n.reversible),
  "All navigation patterns are reversible",
);

// Glanceable rules
assert(GLANCEABLE_RULES.length >= 3, `At least 3 glanceable rules (got ${GLANCEABLE_RULES.length})`);
const actionChoices = GLANCEABLE_RULES.find((r) => r.id === "action_choices");
assert(actionChoices?.maxItems === 3, "Max 3 action choices per screen");

// Cognitive load assessment
const lowLoad = assessCognitiveLoad({
  primaryActions: 2,
  visibleTextBlocks: 3,
  requiresReading: false,
  requiresTyping: false,
  layoutChangesFromPrev: 0,
});
assert(lowLoad.level === "low", `2 actions, 3 text blocks = low load (got ${lowLoad.level})`);

const highLoad = assessCognitiveLoad({
  primaryActions: 6,
  visibleTextBlocks: 8,
  requiresReading: true,
  requiresTyping: true,
  layoutChangesFromPrev: 2,
});
assert(highLoad.level === "high", `Overloaded screen = high cognitive load (got ${highLoad.level})`);
assert(highLoad.issues.length >= 4, `At least 4 issues flagged (got ${highLoad.issues.length})`);

// Cognitive load rules
assert(COGNITIVE_LOAD_RULES.length >= 5, `At least 5 cognitive load rules (got ${COGNITIVE_LOAD_RULES.length})`);
assert(
  COGNITIVE_LOAD_RULES.some((r) => r.id === "audio_primary"),
  "Audio-first principle is defined",
);

// =============================================================================
// 3. AUDIO CONTINUITY
// =============================================================================

console.log("\n━━━ 3. AUDIO CONTINUITY ━━━\n");

// Interruption handlers
assert(INTERRUPTION_HANDLERS.length >= 10, `At least 10 interruption handlers (got ${INTERRUPTION_HANDLERS.length})`);

// Phone call: must pause and rewind
const phoneHandler = getInterruptionHandler("phone_call");
assert(phoneHandler.onInterrupt === "fade_and_pause", "Phone call fades and pauses");
assert(phoneHandler.rewindOnResumeMs > 0, `Phone call rewinds on resume (${phoneHandler.rewindOnResumeMs}ms)`);

// Notification: should duck, not pause
const notifHandler = getInterruptionHandler("notification");
assert(notifHandler.duckVolume, "Notification ducks volume instead of pausing");
assert(notifHandler.onInterrupt === "continue_playing", "Notification continues playing");

// Lock screen: must continue playing
const lockHandler = getInterruptionHandler("lock_screen");
assert(lockHandler.onInterrupt === "continue_playing", "Lock screen continues playing");

// Background: must continue playing
const bgHandler = getInterruptionHandler("app_background");
assert(bgHandler.onInterrupt === "continue_playing", "App background continues playing");

// Bluetooth disconnect: must pause with message
const btHandler = getInterruptionHandler("bluetooth_disconnect");
assert(btHandler.onInterrupt === "fade_and_pause", "Bluetooth disconnect pauses");
assert(btHandler.userMessage !== null, "Bluetooth disconnect shows user message");

// Auto vs manual resume categories
const autoHandlers = getAutoResumeHandlers();
const manualHandlers = getManualResumeHandlers();
assert(autoHandlers.length >= 4, `At least 4 auto-resume handlers (got ${autoHandlers.length})`);
assert(manualHandlers.length >= 4, `At least 4 manual-resume handlers (got ${manualHandlers.length})`);

// Stop transitions
assert(STOP_TRANSITIONS.length >= 4, `At least 4 stop transition types (got ${STOP_TRANSITIONS.length})`);

// Transition selection
const autoAdvance = selectTransition({ sameArtwork: false, autoAdvance: true, userTriggered: false });
assert(autoAdvance.id === "natural_pause", `Auto-advance uses natural pause (got ${autoAdvance.id})`);

const sameArtwork = selectTransition({ sameArtwork: true, autoAdvance: false, userTriggered: false });
assert(sameArtwork.id === "immediate", `Same artwork uses immediate (got ${sameArtwork.id})`);

const userTrigger = selectTransition({ sameArtwork: false, autoAdvance: false, userTriggered: true });
assert(userTrigger.id === "smooth_crossfade", `User trigger uses crossfade (got ${userTrigger.id})`);

// Buffer strategies
assert(BUFFER_STRATEGIES.length >= 4, `At least 4 buffer strategies (got ${BUFFER_STRATEGIES.length})`);
const offlineBuffer = selectBufferStrategy("museum_offline", true);
assert(offlineBuffer.id === "offline", `Offline selects offline strategy (got ${offlineBuffer.id})`);

const congestedBuffer = selectBufferStrategy("museum_wifi_congested", false);
assert(congestedBuffer.minBufferSec >= 10, `Congested buffer min >= 10s (got ${congestedBuffer.minBufferSec})`);

// Prefetch calculation
const prefetch = calculatePrefetchRequirements(12, 180, 500_000, "museum_wifi_good");
assert(prefetch.stopsToPreload === 3, `Good WiFi preloads 3 stops (got ${prefetch.stopsToPreload})`);
assert(prefetch.totalPreloadMB > 0, "Preload size is positive");

const poorPrefetch = calculatePrefetchRequirements(12, 180, 500_000, "museum_wifi_poor");
assert(poorPrefetch.stopsToPreload === 1, `Poor WiFi preloads 1 stop (got ${poorPrefetch.stopsToPreload})`);

// Lock screen config
assert(LOCK_SCREEN_CONFIG.showControls, "Lock screen controls enabled");
assert(LOCK_SCREEN_CONFIG.showArtwork, "Lock screen shows artwork");
assert(LOCK_SCREEN_CONFIG.autoUpdateMetadata, "Lock screen auto-updates metadata");
assert(LOCK_SCREEN_CONFIG.skipIntervalSec > 0, "Lock screen has skip interval");

// Audio session
assert(AUDIO_SESSION_CONFIG.iosCategory === "playback", "iOS audio category is playback");
assert(AUDIO_SESSION_CONFIG.iosMode === "spokenAudio", "iOS mode is spokenAudio");
assert(AUDIO_SESSION_CONFIG.handleRouteChanges, "Handles audio route changes");

// =============================================================================
// 4. BATTERY & DATA EFFICIENCY
// =============================================================================

console.log("\n━━━ 4. BATTERY & DATA EFFICIENCY ━━━\n");

// Audio compression profiles
assert(AUDIO_COMPRESSION_PROFILES.length >= 5, `At least 5 audio profiles (got ${AUDIO_COMPRESSION_PROFILES.length})`);

// Opus should have best quality/size ratio for speech
const opusHigh = AUDIO_COMPRESSION_PROFILES.find((p) => p.id === "opus_high")!;
const mp3Legacy = AUDIO_COMPRESSION_PROFILES.find((p) => p.id === "mp3_legacy")!;
assert(
  opusHigh.qualityRating > mp3Legacy.qualityRating,
  `Opus high quality (${opusHigh.qualityRating}) > MP3 (${mp3Legacy.qualityRating})`,
);
assert(
  opusHigh.bytesPerMinute <= mp3Legacy.bytesPerMinute,
  "Opus high is same or smaller than MP3 per minute",
);

// Audio profile selection
const highQuality = selectAudioProfile(12000, false, "full", true);
assert(highQuality.id === "opus_high", `Good conditions select opus_high (got ${highQuality.id})`);

const dataSaver = selectAudioProfile(1000, true, "normal", true);
assert(dataSaver.id === "opus_medium", `Data saver selects opus_medium (got ${dataSaver.id})`);

const critBattery = selectAudioProfile(12000, false, "critical", true);
assert(critBattery.id === "opus_low", `Critical battery selects opus_low (got ${critBattery.id})`);

const noOpus = selectAudioProfile(12000, false, "full", false);
assert(noOpus.codec !== "opus", `No Opus support falls back to non-Opus (got ${noOpus.codec})`);

// Cache policies
assert(CACHE_POLICIES.length >= 5, `At least 5 cache policies (got ${CACHE_POLICIES.length})`);

const audioCache = getCachePolicy("audio");
assert(audioCache?.strategy === "cache_first", "Audio uses cache-first strategy");
assert(audioCache?.priority === 10, "Audio has highest cache priority");

const apiCache = getCachePolicy("api_response");
assert(apiCache?.strategy === "network_first", "API uses network-first strategy");

const appShell = getCachePolicy("app_shell");
assert(appShell?.precache, "App shell is precached");

// Battery policies
assert(BATTERY_POLICIES.length >= 4, `At least 4 battery policies (got ${BATTERY_POLICIES.length})`);

const critPolicy = getBatteryPolicy(3);
assert(critPolicy.level === "critical", `3% battery = critical (got ${critPolicy.level})`);
assert(!critPolicy.backgroundSync, "Critical battery disables background sync");
assert(!critPolicy.locationTracking, "Critical battery disables location");

const lowPolicy = getBatteryPolicy(12);
assert(lowPolicy.level === "low", `12% battery = low (got ${lowPolicy.level})`);
assert(lowPolicy.prefetch === "none", "Low battery disables prefetch");
assert(lowPolicy.notification !== null, "Low battery shows notification");

const normalPolicy = getBatteryPolicy(35);
assert(normalPolicy.level === "normal", `35% battery = normal (got ${normalPolicy.level})`);

const fullPolicy = getBatteryPolicy(80);
assert(fullPolicy.level === "full", `80% battery = full (got ${fullPolicy.level})`);
assert(fullPolicy.prefetch === "full", "Full battery allows full prefetch");

// Data usage estimation
const usage = estimateDataUsage(12, 3, opusHigh, true);
assert(usage.totalStops === 12, "Data usage for 12 stops");
assert(usage.totalMB > 0, "Total data usage is positive");
assert(usage.totalMB < 100, `Total data usage < 100MB for 12 stops (got ${usage.totalMB}MB)`);
assert(usage.audioBytes > usage.imageBytes, "Audio is larger than images");

// Without images
const noImages = estimateDataUsage(12, 3, opusHigh, false);
assert(noImages.imageBytes === 0, "No images = 0 image bytes");
assert(noImages.totalMB < usage.totalMB, "Without images uses less data");

// Prefetch rules
assert(PREFETCH_RULES.length >= 4, `At least 4 prefetch rules (got ${PREFETCH_RULES.length})`);

const activePrefetch = getActivePrefetchRules("wifi", 80, "normal", 200 * 1024 * 1024);
assert(activePrefetch.length >= 2, `Good conditions: at least 2 active prefetch rules (got ${activePrefetch.length})`);

const saverPrefetch = getActivePrefetchRules("wifi", 80, "saver", 200 * 1024 * 1024);
assert(
  saverPrefetch.length < activePrefetch.length,
  "Data saver mode has fewer active prefetch rules",
);

const offlinePrefetch = getActivePrefetchRules("wifi", 80, "offline", 200 * 1024 * 1024);
assert(offlinePrefetch.length === 0, "Offline mode has no prefetch rules");

// =============================================================================
// 5. ACCESSIBILITY AT SCALE
// =============================================================================

console.log("\n━━━ 5. ACCESSIBILITY AT SCALE ━━━\n");

// Dynamic text config
assert(DYNAMIC_TEXT_CONFIG.length >= 6, `At least 6 dynamic text configs (got ${DYNAMIC_TEXT_CONFIG.length})`);

// All text has accessible minimum
for (const cfg of DYNAMIC_TEXT_CONFIG) {
  assert(cfg.minRem >= 0.75, `${cfg.element} min font >= 0.75rem (got ${cfg.minRem})`);
  assert(cfg.lineHeight >= 1.2, `${cfg.element} line height >= 1.2 (got ${cfg.lineHeight})`);
}

// Fluid text audit
const fluidAudit = auditFluidTextSupport();
assert(fluidAudit.supported >= 3, `At least 3 elements support fluid text (got ${fluidAudit.supported})`);
assert(fluidAudit.total === DYNAMIC_TEXT_CONFIG.length, "Audit covers all text configs");

// Screen reader announcements
assert(SCREEN_READER_ANNOUNCEMENTS.length >= 7, `At least 7 SR announcements (got ${SCREEN_READER_ANNOUNCEMENTS.length})`);

// Critical announcements exist
const tourStartAnnouncement = getAnnouncement("tour.started");
assert(tourStartAnnouncement !== undefined, "Tour start announcement exists");
assert(tourStartAnnouncement!.politeness === "assertive", "Tour start is assertive");

const stopChangeAnnouncement = getAnnouncement("stop.changed");
assert(stopChangeAnnouncement !== undefined, "Stop change announcement exists");

const errorAnnouncement = getAnnouncement("error");
assert(errorAnnouncement !== undefined, "Error announcement exists");
assert(errorAnnouncement!.politeness === "assertive", "Error is assertive");

// Announcement formatting
const formatted = formatAnnouncement(stopChangeAnnouncement!, {
  currentStop: 3,
  totalStops: 12,
  stopTitle: "Starry Night",
  artworkArtist: "Van Gogh",
  artworkYear: "1889",
});
assert(formatted.includes("3"), "Formatted announcement includes stop number");
assert(formatted.includes("Starry Night"), "Formatted announcement includes stop title");
assert(!formatted.includes("{"), "No unresolved placeholders");

// Screen reader regions
assert(SCREEN_READER_REGIONS.length >= 4, `At least 4 SR regions (got ${SCREEN_READER_REGIONS.length})`);
assert(
  SCREEN_READER_REGIONS.some((r) => r.landmark === "main"),
  "Main landmark defined",
);
assert(
  SCREEN_READER_REGIONS.some((r) => r.landmark === "navigation"),
  "Navigation landmark defined",
);

// Contrast validation
const goodContrast = validateContrast("#000000", "#FFFFFF", false, "AA");
assert(goodContrast.passes, "Black on white passes AA");
assert(goodContrast.ratio >= 21, `Black/white ratio >= 21 (got ${goodContrast.ratio})`);

const failContrast = validateContrast("#777777", "#999999", false, "AA");
assert(!failContrast.passes, "Gray on gray fails AA");

const hcLight = HIGH_CONTRAST_THEMES.find((t) => t.id === "high_contrast_light")!;
const hcLightContrast = validateContrast(hcLight.colors.textPrimary, hcLight.colors.background, false, "AAA");
assert(hcLightContrast.passes, "HC Light theme passes AAA for text");

const hcDark = HIGH_CONTRAST_THEMES.find((t) => t.id === "high_contrast_dark")!;
const hcDarkContrast = validateContrast(hcDark.colors.textPrimary, hcDark.colors.background, false, "AAA");
assert(hcDarkContrast.passes, "HC Dark theme passes AAA for text");

// High contrast themes
assert(HIGH_CONTRAST_THEMES.length >= 2, "At least 2 high contrast themes");
for (const theme of HIGH_CONTRAST_THEMES) {
  assert(theme.minContrastRatio >= 7, `${theme.name} min contrast >= 7:1 (got ${theme.minContrastRatio})`);
}

// Reduced motion policies
assert(REDUCED_MOTION_POLICIES.length >= 5, `At least 5 reduced motion policies (got ${REDUCED_MOTION_POLICIES.length})`);
assert(
  REDUCED_MOTION_POLICIES.every((p) => !p.essential),
  "No animations are marked as essential",
);

// Audit checks
assert(A11Y_AUDIT_CHECKS.length >= 10, `At least 10 a11y audit checks (got ${A11Y_AUDIT_CHECKS.length})`);

const srChecks = getAuditChecksByCategory("screen_reader");
assert(srChecks.length >= 2, `At least 2 screen reader checks (got ${srChecks.length})`);

const aChecks = getAuditChecksByLevel("A");
assert(aChecks.length >= 3, `At least 3 Level A checks (got ${aChecks.length})`);

const autoChecks = getAutomatableChecks();
assert(autoChecks.length >= 4, `At least 4 automatable checks (got ${autoChecks.length})`);

// Contrast requirements
assert(CONTRAST_REQUIREMENTS.length >= 3, `At least 3 contrast requirements (got ${CONTRAST_REQUIREMENTS.length})`);
assert(
  CONTRAST_REQUIREMENTS.some((c) => c.level === "AAA"),
  "At least one AAA contrast requirement",
);

// =============================================================================
// 6. DEVICE MATRIX QA
// =============================================================================

console.log("\n━━━ 6. DEVICE MATRIX QA ━━━\n");

// Test devices
assert(TEST_DEVICES.length >= 10, `At least 10 test devices (got ${TEST_DEVICES.length})`);

const iosDevices = getDevicesByOS("ios");
const androidDevices = getDevicesByOS("android");
assert(iosDevices.length >= 4, `At least 4 iOS devices (got ${iosDevices.length})`);
assert(androidDevices.length >= 5, `At least 5 Android devices (got ${androidDevices.length})`);

// Budget devices (most important for museum visitors)
const budgetDevices = getDevicesByTier("budget");
assert(budgetDevices.length >= 3, `At least 3 budget devices (got ${budgetDevices.length})`);

// Visitor coverage
const allDeviceIds = TEST_DEVICES.map((d) => d.id);
const totalCoverage = calculateVisitorCoverage(allDeviceIds);
assert(totalCoverage >= 80, `Device matrix covers >= 80% of visitors (got ${totalCoverage}%)`);

// Priority ordering
const prioritized = getDevicesByPriority();
assert(
  prioritized[0].testPriority <= prioritized[prioritized.length - 1].testPriority,
  "Devices are sorted by priority (ascending)",
);

// Known issues
assert(KNOWN_ISSUES.length >= 5, `At least 5 known issues documented (got ${KNOWN_ISSUES.length})`);

const criticalIssues = getIssuesBySeverity("critical");
assert(criticalIssues.length >= 2, `At least 2 critical issues (got ${criticalIssues.length})`);

const openIssues = getOpenIssues();
assert(openIssues.length >= 2, `At least 2 open/workaround issues (got ${openIssues.length})`);

// Issues for budget Android
const galaxyIssues = getIssuesForDevice("galaxy_a14");
assert(galaxyIssues.length >= 2, `Galaxy A14 has at least 2 known issues (got ${galaxyIssues.length})`);

const xiaomiIssues = getIssuesForDevice("redmi_note_12");
assert(xiaomiIssues.length >= 1, `Redmi Note 12 has at least 1 known issue (got ${xiaomiIssues.length})`);

// All known issues have workaround or explanation
for (const issue of KNOWN_ISSUES) {
  assert(
    issue.workaround !== null || issue.status === "open" || issue.status === "fixed" || issue.status === "wont_fix",
    `Issue "${issue.title}" has workaround or clear status`,
  );
  assert(issue.repro.length >= 2, `Issue "${issue.title}" has reproduction steps`);
}

// Compatibility tests
assert(COMPATIBILITY_TESTS.length >= 12, `At least 12 compatibility tests (got ${COMPATIBILITY_TESTS.length})`);

const blockingCompTests = getBlockingTests();
assert(blockingCompTests.length >= 6, `At least 6 blocking tests (got ${blockingCompTests.length})`);

const audioTests = getTestsByCategory("audio");
assert(audioTests.length >= 3, `At least 3 audio tests (got ${audioTests.length})`);

const perfTests = getTestsByCategory("performance");
assert(perfTests.length >= 2, `At least 2 performance tests (got ${perfTests.length})`);

// Compatibility matrix builder
const matrix = buildEmptyCompatibilityMatrix();
assert(matrix.length === TEST_DEVICES.length, `Matrix has entry for each device (${matrix.length})`);
assert(
  Object.keys(matrix[0].tests).length === COMPATIBILITY_TESTS.length,
  `Each device has all tests (${Object.keys(matrix[0].tests).length})`,
);
assert(
  Object.values(matrix[0].tests).every((r) => r === "not_tested"),
  "New matrix starts with all not_tested",
);

// Museum floor tests
assert(MUSEUM_FLOOR_TESTS.length >= 4, `At least 4 museum floor tests (got ${MUSEUM_FLOOR_TESTS.length})`);

const releaseTests = getReleaseBlockingFloorTests();
assert(releaseTests.length >= 3, `At least 3 release-blocking floor tests (got ${releaseTests.length})`);

for (const test of MUSEUM_FLOOR_TESTS) {
  assert(test.steps.length >= 3, `Floor test "${test.name}" has at least 3 steps`);
  assert(test.successCriteria.length >= 2, `Floor test "${test.name}" has at least 2 success criteria`);
  assert(test.logItems.length >= 2, `Floor test "${test.name}" has at least 2 log items`);
}

// Walking tour test is the most comprehensive
const walkingTest = MUSEUM_FLOOR_TESTS.find((t) => t.id === "walking_tour_e2e")!;
assert(walkingTest.durationMin >= 45, `Walking tour test is at least 45 min (got ${walkingTest.durationMin})`);
assert(walkingTest.frequency === "every_release", "Walking tour runs every release");

// =============================================================================
// RESULTS
// =============================================================================

console.log("\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
console.log(`  RESULTS: ${passed} passed, ${failed} failed, ${passed + failed} total`);
console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");

if (failed > 0) {
}


    expect(failed).toBe(0);
  });
});

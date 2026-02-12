/**
 * =============================================================================
 * DEVICE MATRIX QA — Real-device testing for museum floor conditions
 * =============================================================================
 *
 * Museum visitors arrive with every device imaginable:
 *   - $100 Android phones from 3 years ago (most common)
 *   - Latest iPhones and Pixels
 *   - International travelers with region-specific devices
 *   - Borrowed/rented museum devices (often old iPads)
 *
 * We can't test on every device, but we MUST test on the ones that
 * represent 85%+ of our visitor traffic.
 *
 * Testing philosophy:
 *   1. Test on real devices, not just emulators
 *   2. Test in museum-like conditions (WiFi congestion, walking, one hand)
 *   3. Test the full tour flow, not just individual screens
 *   4. Track known issues per device and workaround them
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type DeviceTier = "flagship" | "mid_range" | "budget" | "legacy";
export type OS = "ios" | "android";
export type TestResult = "pass" | "fail" | "partial" | "not_tested";
export type IssueSeverity = "critical" | "major" | "minor" | "cosmetic";
export type IssueStatus = "open" | "workaround" | "fixed" | "wont_fix";

export interface TestDevice {
  id: string;
  name: string;
  os: OS;
  osVersion: string;
  /** Minimum OS version we test */
  minOsVersion: string;
  tier: DeviceTier;
  /** Approximate market share among museum visitors (%) */
  visitorSharePct: number;
  /** Screen size in inches */
  screenSize: number;
  /** Screen resolution */
  resolution: string;
  /** RAM in GB */
  ramGB: number;
  /** Notable hardware constraints */
  constraints: string[];
  /** Browser(s) to test */
  browsers: string[];
  /** Priority (1 = highest) */
  testPriority: number;
}

export interface KnownIssue {
  id: string;
  title: string;
  description: string;
  severity: IssueSeverity;
  status: IssueStatus;
  /** Affected devices */
  affectedDevices: string[];
  /** Affected OS versions */
  affectedOsVersions: string[];
  /** Affected browsers */
  affectedBrowsers: string[];
  /** Category of issue */
  category: "audio" | "rendering" | "performance" | "camera" | "touch" | "network" | "a11y" | "pwa";
  /** Root cause */
  rootCause: string;
  /** Workaround if available */
  workaround: string | null;
  /** Steps to reproduce */
  repro: string[];
  /** Linked to a fix/PR */
  fixRef: string | null;
}

export interface CompatibilityTestCase {
  id: string;
  name: string;
  description: string;
  /** Category */
  category: "audio" | "rendering" | "performance" | "camera" | "touch" | "network" | "a11y" | "pwa" | "battery";
  /** Steps to execute */
  steps: string[];
  /** Expected result */
  expectedResult: string;
  /** Which device tiers this applies to */
  deviceTiers: DeviceTier[];
  /** Automated or manual */
  automatable: boolean;
  /** Blocking (must pass for release) */
  blocking: boolean;
}

export interface MuseumFloorTest {
  id: string;
  name: string;
  description: string;
  /** Physical environment requirements */
  environment: string;
  /** Duration in minutes */
  durationMin: number;
  /** Steps */
  steps: string[];
  /** Success criteria */
  successCriteria: string[];
  /** What to log */
  logItems: string[];
  /** Frequency */
  frequency: "every_release" | "monthly" | "quarterly";
}

export interface CompatibilityMatrix {
  device: string;
  tests: Record<string, TestResult>;
  lastTestedDate: string;
  notes: string;
}

// =============================================================================
// TEST DEVICE MATRIX
// =============================================================================

export const TEST_DEVICES: TestDevice[] = [
  // ── iOS ─────────────────────────────────────────────────────────

  {
    id: "iphone_15_pro",
    name: "iPhone 15 Pro",
    os: "ios",
    osVersion: "17",
    minOsVersion: "16",
    tier: "flagship",
    visitorSharePct: 12,
    screenSize: 6.1,
    resolution: "2556x1179",
    ramGB: 8,
    constraints: [],
    browsers: ["Safari 17", "Chrome iOS"],
    testPriority: 2,
  },
  {
    id: "iphone_13",
    name: "iPhone 13",
    os: "ios",
    osVersion: "17",
    minOsVersion: "16",
    tier: "mid_range",
    visitorSharePct: 18,
    screenSize: 6.1,
    resolution: "2532x1170",
    ramGB: 4,
    constraints: [],
    browsers: ["Safari 17"],
    testPriority: 1, // Most common iOS device
  },
  {
    id: "iphone_se3",
    name: "iPhone SE (3rd gen)",
    os: "ios",
    osVersion: "17",
    minOsVersion: "16",
    tier: "mid_range",
    visitorSharePct: 8,
    screenSize: 4.7,
    resolution: "1334x750",
    ramGB: 4,
    constraints: ["Small screen — thumb zone is tighter", "No Face ID (Touch ID only)"],
    browsers: ["Safari 17"],
    testPriority: 3,
  },
  {
    id: "iphone_11",
    name: "iPhone 11",
    os: "ios",
    osVersion: "17",
    minOsVersion: "16",
    tier: "legacy",
    visitorSharePct: 6,
    screenSize: 6.1,
    resolution: "1792x828",
    ramGB: 4,
    constraints: ["A13 chip — slower JS execution", "LCD display — less contrast than OLED"],
    browsers: ["Safari 17"],
    testPriority: 4,
  },
  {
    id: "ipad_9th_gen",
    name: "iPad (9th gen) — Museum Rental",
    os: "ios",
    osVersion: "17",
    minOsVersion: "16",
    tier: "mid_range",
    visitorSharePct: 5,
    screenSize: 10.2,
    resolution: "2160x1620",
    ramGB: 3,
    constraints: ["No GPS (WiFi-only model)", "Touch targets designed for phone, not tablet", "May be in guided access mode"],
    browsers: ["Safari 17"],
    testPriority: 5,
  },

  // ── Android ─────────────────────────────────────────────────────

  {
    id: "pixel_7a",
    name: "Google Pixel 7a",
    os: "android",
    osVersion: "14",
    minOsVersion: "12",
    tier: "mid_range",
    visitorSharePct: 5,
    screenSize: 6.1,
    resolution: "2400x1080",
    ramGB: 8,
    constraints: [],
    browsers: ["Chrome 120+"],
    testPriority: 3,
  },
  {
    id: "galaxy_a14",
    name: "Samsung Galaxy A14",
    os: "android",
    osVersion: "14",
    minOsVersion: "13",
    tier: "budget",
    visitorSharePct: 15,
    screenSize: 6.6,
    resolution: "2408x1080",
    ramGB: 4,
    constraints: [
      "MediaTek Helio G80 — slow JS execution",
      "4GB RAM — aggressive app killing",
      "Samsung Internet may be default browser",
    ],
    browsers: ["Chrome 120+", "Samsung Internet 23+"],
    testPriority: 1, // Most common budget Android
  },
  {
    id: "moto_g_power",
    name: "Motorola Moto G Power (2023)",
    os: "android",
    osVersion: "13",
    minOsVersion: "12",
    tier: "budget",
    visitorSharePct: 8,
    screenSize: 6.5,
    resolution: "1600x720",
    ramGB: 4,
    constraints: [
      "720p display — lower resolution",
      "Snapdragon 480 — limited CPU/GPU",
      "Good battery life (test battery drain is realistic)",
    ],
    browsers: ["Chrome 120+"],
    testPriority: 2,
  },
  {
    id: "galaxy_s23",
    name: "Samsung Galaxy S23",
    os: "android",
    osVersion: "14",
    minOsVersion: "13",
    tier: "flagship",
    visitorSharePct: 7,
    screenSize: 6.1,
    resolution: "2340x1080",
    ramGB: 8,
    constraints: [],
    browsers: ["Chrome 120+", "Samsung Internet 23+"],
    testPriority: 4,
  },
  {
    id: "redmi_note_12",
    name: "Xiaomi Redmi Note 12",
    os: "android",
    osVersion: "13",
    minOsVersion: "12",
    tier: "budget",
    visitorSharePct: 10,
    screenSize: 6.67,
    resolution: "2400x1080",
    ramGB: 4,
    constraints: [
      "MIUI may override PWA behavior",
      "Aggressive battery optimization kills background audio",
      "Common among international visitors",
    ],
    browsers: ["Chrome 120+", "Mi Browser"],
    testPriority: 2,
  },
  {
    id: "oppo_a78",
    name: "OPPO A78 5G",
    os: "android",
    osVersion: "13",
    minOsVersion: "12",
    tier: "budget",
    visitorSharePct: 6,
    screenSize: 6.56,
    resolution: "2400x1080",
    ramGB: 4,
    constraints: [
      "ColorOS may block background processes",
      "Common in Asian and European visitor segments",
    ],
    browsers: ["Chrome 120+"],
    testPriority: 5,
  },
];

// =============================================================================
// KNOWN ISSUES TRACKER
// =============================================================================

export const KNOWN_ISSUES: KnownIssue[] = [
  {
    id: "ios_safari_audio_interrupt",
    title: "Safari pauses audio on page visibility change",
    description: "When Safari tab becomes invisible (home screen, tab switch), audio pauses after ~30 seconds without MediaSession API handling.",
    severity: "critical",
    status: "workaround",
    affectedDevices: ["iphone_13", "iphone_11", "iphone_se3", "iphone_15_pro"],
    affectedOsVersions: ["16", "17"],
    affectedBrowsers: ["Safari 16", "Safari 17"],
    category: "audio",
    rootCause: "Safari's power-saving feature pauses media when page is not visible. MediaSession API + audio element with playback category mitigates but doesn't fully solve.",
    workaround: "Use Web Audio API with silent audio pumping to keep audio context alive. Register MediaSession handlers for play/pause/seekbackward/seekforward.",
    repro: [
      "Start tour and begin audio playback",
      "Press Home button (do not close Safari)",
      "Wait 30+ seconds",
      "Return to Safari — audio may have paused",
    ],
    fixRef: null,
  },
  {
    id: "samsung_internet_sw",
    title: "Samsung Internet drops service worker on memory pressure",
    description: "Samsung Internet on low-RAM devices (Galaxy A14, A54) aggressively kills service workers, breaking offline functionality.",
    severity: "major",
    status: "workaround",
    affectedDevices: ["galaxy_a14"],
    affectedOsVersions: ["13", "14"],
    affectedBrowsers: ["Samsung Internet 23+"],
    category: "pwa",
    rootCause: "Samsung Internet's aggressive memory management kills SW. Device has 4GB RAM and Samsung skin uses significant overhead.",
    workaround: "Prompt Samsung Internet users to add PWA to home screen (standalone mode preserves SW better). Cache critical audio in IndexedDB as fallback.",
    repro: [
      "Open tour in Samsung Internet on Galaxy A14",
      "Download a tour for offline use",
      "Use other apps for 10 minutes (create memory pressure)",
      "Return to MuseStream — cached content may be unavailable",
    ],
    fixRef: null,
  },
  {
    id: "xiaomi_battery_kill",
    title: "MIUI kills background audio after 5 minutes",
    description: "Xiaomi's MIUI battery optimization kills background audio playback even with the screen locked.",
    severity: "critical",
    status: "workaround",
    affectedDevices: ["redmi_note_12"],
    affectedOsVersions: ["13"],
    affectedBrowsers: ["Chrome 120+", "Mi Browser"],
    category: "audio",
    rootCause: "MIUI's aggressive battery optimization considers PWA audio as a background process and kills it. Native apps are whitelisted but PWAs are not.",
    workaround: "Show one-time prompt asking user to disable battery optimization for Chrome/MuseStream. Provide step-by-step instructions with screenshots. Deep-link to settings when possible.",
    repro: [
      "Open tour in Chrome on Redmi Note 12",
      "Start audio playback",
      "Lock screen",
      "Wait 5+ minutes",
      "Audio stops playing",
    ],
    fixRef: null,
  },
  {
    id: "old_webview_opus",
    title: "Opus audio not supported on older Android WebView",
    description: "Android WebView < 100 does not support Opus audio codec, falling back to AAC/MP3.",
    severity: "minor",
    status: "workaround",
    affectedDevices: ["galaxy_a14", "moto_g_power", "oppo_a78"],
    affectedOsVersions: ["12"],
    affectedBrowsers: ["Android WebView < 100"],
    category: "audio",
    rootCause: "Opus support in Android WebView was added in version 100. Older WebViews in in-app browsers may not support it.",
    workaround: "Detect Opus support via canPlayType('audio/ogg; codecs=opus'). Serve AAC fallback when Opus is unsupported.",
    repro: [
      "Open MuseStream link in an app that uses old WebView (e.g., older Instagram, Facebook)",
      "Start tour audio",
      "If Opus is served without fallback, audio fails to play",
    ],
    fixRef: null,
  },
  {
    id: "ios_safari_camera_qr",
    title: "Safari camera permission resets on each visit",
    description: "Safari does not persist camera permission for PWAs. Users must grant camera access every time they scan a QR code to start a tour.",
    severity: "major",
    status: "open",
    affectedDevices: ["iphone_13", "iphone_11", "iphone_se3", "iphone_15_pro"],
    affectedOsVersions: ["16", "17"],
    affectedBrowsers: ["Safari 16", "Safari 17"],
    category: "camera",
    rootCause: "Safari treats web app camera permissions as temporary. Only native apps and Add-to-Home-Screen PWAs get persistent permissions.",
    workaround: "Encourage users to add MuseStream to Home Screen for persistent permissions. Also offer manual tour code entry as camera-free alternative.",
    repro: [
      "Open MuseStream in Safari (not added to Home Screen)",
      "Tap 'Scan QR Code' to start a tour",
      "Grant camera permission",
      "Close Safari, reopen MuseStream",
      "Tap 'Scan QR Code' again — must re-grant permission",
    ],
    fixRef: null,
  },
  {
    id: "cls_samsung_keyboard",
    title: "CLS spike when Samsung keyboard appears",
    description: "Samsung keyboard animation causes layout shift (CLS) in the Q&A input area on Samsung devices.",
    severity: "minor",
    status: "open",
    affectedDevices: ["galaxy_a14", "galaxy_s23"],
    affectedOsVersions: ["13", "14"],
    affectedBrowsers: ["Samsung Internet 23+", "Chrome 120+"],
    category: "rendering",
    rootCause: "Samsung's keyboard has a unique animation that pushes content differently than stock Android keyboard. Our layout doesn't account for the timing difference.",
    workaround: null,
    repro: [
      "Open tour Q&A panel on Samsung device",
      "Tap the question input field",
      "Observe content jumping/shifting as keyboard animates in",
    ],
    fixRef: null,
  },
];

// =============================================================================
// COMPATIBILITY TEST CASES
// =============================================================================

export const COMPATIBILITY_TESTS: CompatibilityTestCase[] = [
  // ── Audio ───────────────────────────────────────────────────────

  {
    id: "audio_playback_basic",
    name: "Basic Audio Playback",
    description: "Audio plays, pauses, seeks, and resumes correctly",
    category: "audio",
    steps: [
      "Start a tour and navigate to first stop",
      "Tap play — audio should begin within 2 seconds",
      "Tap pause — audio should stop",
      "Tap play — audio should resume from same position",
      "Drag seek bar to middle — playback should jump",
      "Let audio play to end — 'narration complete' event should fire",
    ],
    expectedResult: "All playback controls work, no audio glitches or gaps",
    deviceTiers: ["flagship", "mid_range", "budget", "legacy"],
    automatable: false,
    blocking: true,
  },
  {
    id: "audio_lock_screen",
    name: "Lock Screen Audio Controls",
    description: "Audio continues on lock screen with working controls",
    category: "audio",
    steps: [
      "Start audio playback",
      "Lock the device",
      "Verify audio continues playing",
      "Use lock screen controls to pause",
      "Use lock screen controls to resume",
      "Use skip forward/backward buttons",
      "Verify artwork and metadata are correct on lock screen",
    ],
    expectedResult: "Audio continues, all lock screen controls function, metadata is correct",
    deviceTiers: ["flagship", "mid_range", "budget"],
    automatable: false,
    blocking: true,
  },
  {
    id: "audio_bluetooth",
    name: "Bluetooth Audio Handoff",
    description: "Audio transitions cleanly when Bluetooth connects/disconnects",
    category: "audio",
    steps: [
      "Start audio playback through device speakers",
      "Connect Bluetooth headphones — audio should switch without restart",
      "Disconnect Bluetooth — audio should pause (not blast through speakers)",
      "Reconnect — audio should resume (or show prompt to resume)",
    ],
    expectedResult: "Clean audio transitions, no unexpected loud playback",
    deviceTiers: ["flagship", "mid_range", "budget"],
    automatable: false,
    blocking: true,
  },
  {
    id: "audio_phone_call",
    name: "Phone Call Interruption",
    description: "Audio handles phone call gracefully",
    category: "audio",
    steps: [
      "Start audio playback",
      "Receive a phone call (or simulate with another phone)",
      "Audio should fade out and pause",
      "Answer and end the call",
      "Return to MuseStream — audio should resume from 3s before interruption",
    ],
    expectedResult: "Audio pauses for call, resumes with 3s rewind after call ends",
    deviceTiers: ["flagship", "mid_range", "budget", "legacy"],
    automatable: false,
    blocking: true,
  },

  // ── Performance ────────────────────────────────────────────────

  {
    id: "perf_initial_load",
    name: "Initial Load Performance",
    description: "App loads within budget on congested WiFi",
    category: "performance",
    steps: [
      "Clear browser cache",
      "Connect to throttled network (3 Mbps, 200ms RTT)",
      "Navigate to a tour URL",
      "Measure time to first contentful paint (FCP)",
      "Measure time to interactive (TTI)",
    ],
    expectedResult: "FCP < 2.5s, TTI < 3.5s on mid-range devices",
    deviceTiers: ["mid_range", "budget"],
    automatable: true,
    blocking: true,
  },
  {
    id: "perf_stop_transition",
    name: "Stop-to-Stop Transition Speed",
    description: "Navigating between stops is smooth and fast",
    category: "performance",
    steps: [
      "Start a 12-stop tour",
      "Navigate from stop 1 to stop 2 (tap next)",
      "Measure transition time (from tap to fully rendered next stop)",
      "Repeat for stops 2→3, 3→4",
      "Verify no jank or frame drops during transition",
    ],
    expectedResult: "Transition < 300ms, no visible jank",
    deviceTiers: ["mid_range", "budget"],
    automatable: true,
    blocking: false,
  },
  {
    id: "perf_memory_leak",
    name: "Memory Leak Check (12-Stop Tour)",
    description: "Memory usage does not grow unbounded during long tour",
    category: "performance",
    steps: [
      "Open Chrome DevTools > Memory tab (or Safari Web Inspector)",
      "Start a 12-stop tour",
      "Record baseline memory",
      "Navigate through all 12 stops",
      "Record memory after stop 12",
      "Navigate back to stop 1",
      "Record final memory",
    ],
    expectedResult: "Memory after full tour < 2x baseline. Final memory after returning to stop 1 ≈ baseline (within 20%)",
    deviceTiers: ["mid_range", "budget"],
    automatable: true,
    blocking: false,
  },

  // ── Touch / Interaction ────────────────────────────────────────

  {
    id: "touch_target_audit",
    name: "Touch Target Size Audit",
    description: "All interactive elements meet 44x44px minimum",
    category: "touch",
    steps: [
      "Open tour player in DevTools",
      "Measure all buttons, links, and interactive elements",
      "Verify each is at least 44x44 CSS px",
      "Verify spacing between adjacent targets is >= 8px",
    ],
    expectedResult: "All targets >= 44x44px, all spacing >= 8px",
    deviceTiers: ["flagship", "mid_range", "budget", "legacy"],
    automatable: true,
    blocking: true,
  },
  {
    id: "swipe_navigation",
    name: "Swipe Navigation",
    description: "Swipe left/right navigates between stops",
    category: "touch",
    steps: [
      "Start a tour at stop 1",
      "Swipe left — should advance to stop 2",
      "Swipe right — should go back to stop 1",
      "Swipe right at stop 1 — should not navigate (edge bounce)",
      "Navigate to last stop, swipe left — should show tour complete (not crash)",
    ],
    expectedResult: "Swipe works in both directions, edge cases handled gracefully",
    deviceTiers: ["flagship", "mid_range", "budget", "legacy"],
    automatable: false,
    blocking: true,
  },

  // ── Network ────────────────────────────────────────────────────

  {
    id: "offline_cached_tour",
    name: "Offline Tour Playback",
    description: "Previously loaded tour works offline",
    category: "network",
    steps: [
      "Load a tour and play through at least 3 stops while online",
      "Enable airplane mode",
      "Navigate back to stop 1",
      "Verify content and audio play from cache",
      "Navigate forward through cached stops",
    ],
    expectedResult: "Cached stops play fully offline. Non-cached stops show clear 'offline' message.",
    deviceTiers: ["flagship", "mid_range", "budget"],
    automatable: false,
    blocking: true,
  },
  {
    id: "network_switch",
    name: "WiFi ↔ Cellular Transition",
    description: "App handles network type change without disruption",
    category: "network",
    steps: [
      "Start tour on WiFi",
      "Begin audio playback",
      "Disable WiFi (switch to cellular)",
      "Audio should continue (from buffer or cellular download)",
      "Re-enable WiFi",
      "Verify no duplicate requests or state issues",
    ],
    expectedResult: "Seamless network transition, no audio interruption",
    deviceTiers: ["flagship", "mid_range", "budget"],
    automatable: false,
    blocking: true,
  },

  // ── Accessibility ──────────────────────────────────────────────

  {
    id: "a11y_screen_reader_flow",
    name: "Full Tour with Screen Reader",
    description: "Complete tour navigable via VoiceOver/TalkBack",
    category: "a11y",
    steps: [
      "Enable VoiceOver (iOS) or TalkBack (Android)",
      "Open a tour",
      "Navigate to first stop",
      "Verify stop title, artist, and description are announced",
      "Double-tap play — verify 'Playing' announcement",
      "Swipe to next stop — verify transition announcement",
      "Complete tour — verify completion announcement",
    ],
    expectedResult: "Full tour completable with screen reader only",
    deviceTiers: ["flagship", "mid_range"],
    automatable: false,
    blocking: true,
  },

  // ── Camera ─────────────────────────────────────────────────────

  {
    id: "camera_qr_scan",
    name: "QR Code Scanning",
    description: "Camera opens and scans museum QR codes reliably",
    category: "camera",
    steps: [
      "Navigate to QR scanner",
      "Grant camera permission",
      "Hold phone 6-12 inches from QR code",
      "Verify scan completes within 2 seconds",
      "Verify correct tour loads after scan",
      "Test in low-light conditions (dimly lit gallery)",
    ],
    expectedResult: "QR scan works in 1-2 seconds, even in dim lighting",
    deviceTiers: ["flagship", "mid_range", "budget", "legacy"],
    automatable: false,
    blocking: false,
  },

  // ── PWA ────────────────────────────────────────────────────────

  {
    id: "pwa_install",
    name: "PWA Install and Standalone Mode",
    description: "App can be installed as PWA and runs in standalone mode",
    category: "pwa",
    steps: [
      "Open MuseStream in browser",
      "Look for install prompt or manually add to Home Screen",
      "Open from Home Screen icon",
      "Verify standalone mode (no browser chrome)",
      "Verify all features work in standalone mode",
      "Verify back navigation works (no browser back button)",
    ],
    expectedResult: "Clean standalone experience, all features functional",
    deviceTiers: ["flagship", "mid_range", "budget"],
    automatable: false,
    blocking: false,
  },
];

// =============================================================================
// MUSEUM FLOOR TEST CHECKLIST
// =============================================================================

export const MUSEUM_FLOOR_TESTS: MuseumFloorTest[] = [
  {
    id: "walking_tour_e2e",
    name: "Walking Tour End-to-End",
    description: "Complete a full tour while physically walking through a museum or museum-like space",
    environment: "Any large indoor space with variable WiFi (museum, mall, university). Ideally an actual partner museum.",
    durationMin: 60,
    steps: [
      "Start tour at entrance (scan QR or enter code)",
      "Walk to first stop, begin narration",
      "Navigate through all stops, walking between them (1-3 min walk between stops)",
      "Test with headphones and without",
      "Lock screen between stops — verify audio continues",
      "Receive a text message during narration — verify interruption handling",
      "Navigate to a dead zone (if possible) — verify offline behavior",
      "Complete the tour and rate it",
    ],
    successCriteria: [
      "Audio never stops unexpectedly",
      "Stop transitions are instant or near-instant",
      "No crashes or white screens",
      "All content loads (no broken images)",
      "Lock screen controls work",
      "Phone call interruption resumes correctly",
      "Battery usage < 8% for 1-hour tour",
    ],
    logItems: [
      "Device model and OS version",
      "Network type at each stop (WiFi/cellular/offline)",
      "Audio playback interruptions (count and cause)",
      "Any crash or white screen (screenshot)",
      "Battery level at start and end",
      "Subjective experience rating (1-5)",
    ],
    frequency: "every_release",
  },
  {
    id: "one_hand_test",
    name: "One-Hand Usability Test",
    description: "Complete a full tour using only one hand (simulating holding a bag, child's hand, or gesture pointing at art)",
    environment: "Any space where you can walk and operate phone one-handed",
    durationMin: 30,
    steps: [
      "Hold phone in dominant hand only",
      "Start a tour (QR scan or code entry)",
      "Navigate through 5+ stops using only thumb",
      "Play, pause, and seek audio",
      "Navigate to next/previous stops",
      "Try to access settings/stop list",
      "Rate the tour at the end",
    ],
    successCriteria: [
      "All primary actions (play/pause, next/prev) reachable with thumb",
      "No accidental taps on wrong targets",
      "Swipe navigation works reliably",
      "No need to use second hand for basic tour flow",
    ],
    logItems: [
      "Device model and screen size",
      "Hand size (small/medium/large)",
      "Misfire count (taps that hit wrong target)",
      "Actions that required two hands (if any)",
    ],
    frequency: "every_release",
  },
  {
    id: "low_battery_test",
    name: "Low Battery Tour Completion",
    description: "Start a tour at 15% battery and verify it can be completed",
    environment: "Drain device to 15% before testing",
    durationMin: 45,
    steps: [
      "Drain device to 15% battery",
      "Start a 12-stop tour",
      "Verify low-battery notification appears in-app",
      "Verify background prefetch is disabled",
      "Complete at least 6 stops",
      "Note battery level at each stop",
      "Verify audio doesn't cut out due to power saving",
    ],
    successCriteria: [
      "Tour runs at 15% battery",
      "Audio playback works with power-saving active",
      "In-app notification about battery is shown",
      "At least 30 minutes of use before critical battery",
    ],
    logItems: [
      "Battery level at each stop",
      "Any audio interruptions",
      "Whether device entered emergency power saving during test",
      "Data downloaded during test (check data usage stats)",
    ],
    frequency: "every_release",
  },
  {
    id: "congested_wifi_test",
    name: "Congested WiFi Stress Test",
    description: "Use MuseStream while WiFi is congested (throttle to 2 Mbps, 200ms latency)",
    environment: "Use network throttling proxy or real congested WiFi",
    durationMin: 30,
    steps: [
      "Throttle network to 2 Mbps / 200ms RTT",
      "Open MuseStream and start a tour",
      "Measure initial load time",
      "Play audio — measure time to first audio",
      "Navigate through 5 stops",
      "Verify prefetch works (next stop available without wait)",
      "Toggle between stops rapidly (stress test)",
    ],
    successCriteria: [
      "Initial load < 5 seconds",
      "Audio starts within 3 seconds",
      "No permanent loading states",
      "Prefetch keeps next stop ready",
      "Error messages are clear when content can't load",
    ],
    logItems: [
      "Load time per stop",
      "Audio buffering events (count, duration)",
      "Any failed requests",
      "User-perceived latency for interactions",
    ],
    frequency: "every_release",
  },
  {
    id: "bright_sunlight_test",
    name: "Outdoor / Bright Sunlight Legibility",
    description: "Verify app is usable in bright outdoor light (sculpture garden, outdoor exhibits)",
    environment: "Outdoors on a sunny day, or under bright indoor lighting",
    durationMin: 15,
    steps: [
      "Go outdoors on a bright day",
      "Open tour player at max brightness",
      "Verify stop title is readable",
      "Verify audio controls are visible",
      "Verify progress bar is distinguishable",
      "Switch to high contrast mode — verify improvement",
      "Test with and without sunglasses",
    ],
    successCriteria: [
      "Core UI is readable at max brightness outdoors",
      "High contrast mode significantly improves readability",
      "Audio controls can be found and tapped without squinting",
    ],
    logItems: [
      "Lighting conditions (estimate lux or describe)",
      "Which elements were hard to read",
      "Whether high contrast mode was needed",
    ],
    frequency: "quarterly",
  },
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get test devices by tier */
export function getDevicesByTier(tier: DeviceTier): TestDevice[] {
  return TEST_DEVICES.filter((d) => d.tier === tier);
}

/** Get test devices by OS */
export function getDevicesByOS(os: OS): TestDevice[] {
  return TEST_DEVICES.filter((d) => d.os === os);
}

/** Get devices sorted by test priority */
export function getDevicesByPriority(): TestDevice[] {
  return [...TEST_DEVICES].sort((a, b) => a.testPriority - b.testPriority);
}

/** Get known issues by severity */
export function getIssuesBySeverity(severity: IssueSeverity): KnownIssue[] {
  return KNOWN_ISSUES.filter((i) => i.severity === severity);
}

/** Get known issues affecting a specific device */
export function getIssuesForDevice(deviceId: string): KnownIssue[] {
  return KNOWN_ISSUES.filter((i) => i.affectedDevices.includes(deviceId));
}

/** Get open issues only */
export function getOpenIssues(): KnownIssue[] {
  return KNOWN_ISSUES.filter((i) => i.status === "open" || i.status === "workaround");
}

/** Get blocking compatibility tests */
export function getBlockingTests(): CompatibilityTestCase[] {
  return COMPATIBILITY_TESTS.filter((t) => t.blocking);
}

/** Get tests by category */
export function getTestsByCategory(category: CompatibilityTestCase["category"]): CompatibilityTestCase[] {
  return COMPATIBILITY_TESTS.filter((t) => t.category === category);
}

/** Build a compatibility matrix (empty, ready to fill) */
export function buildEmptyCompatibilityMatrix(): CompatibilityMatrix[] {
  return TEST_DEVICES.map((device) => ({
    device: device.id,
    tests: Object.fromEntries(COMPATIBILITY_TESTS.map((t) => [t.id, "not_tested" as TestResult])),
    lastTestedDate: "",
    notes: "",
  }));
}

/** Calculate total visitor coverage for a set of devices */
export function calculateVisitorCoverage(deviceIds: string[]): number {
  return TEST_DEVICES
    .filter((d) => deviceIds.includes(d.id))
    .reduce((sum, d) => sum + d.visitorSharePct, 0);
}

/** Get museum floor tests that run every release */
export function getReleaseBlockingFloorTests(): MuseumFloorTest[] {
  return MUSEUM_FLOOR_TESTS.filter((t) => t.frequency === "every_release");
}

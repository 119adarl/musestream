/**
 * =============================================================================
 * LAUNCH CHECKLIST — Done criteria, QA scripts, on-site validation
 * =============================================================================
 *
 * Three checklists:
 *   1. LAUNCH-READY CHECKLIST  — Every item must be green to ship
 *   2. ON-SITE QA SCRIPTS      — Step-by-step scripts for museum walk-through
 *   3. DEVICE MATRIX QA         — Per-device test results
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type CheckStatus = "pass" | "fail" | "skip" | "not_tested";
export type CheckCategory = "data" | "content" | "quality" | "tours" | "audio" | "wayfinding" | "analytics" | "conversion" | "infra" | "partner" | "legal";

export interface LaunchCheckItem {
  id: string;
  category: CheckCategory;
  name: string;
  description: string;
  /** Is this a hard blocker (must pass to launch)? */
  blocker: boolean;
  /** Who verifies this */
  verifiedBy: string;
  /** How to verify */
  verificationMethod: string;
  /** Expected result */
  expectedResult: string;
  status: CheckStatus;
  notes: string;
}

export interface QAScript {
  id: string;
  name: string;
  description: string;
  /** When this script should be run */
  timing: "pre_launch" | "on_site" | "post_launch";
  /** Estimated time to complete */
  estimatedMinutes: number;
  steps: QAStep[];
  /** Devices required */
  devicesRequired: string[];
  /** Location requirement */
  location: "museum" | "office" | "any";
}

export interface QAStep {
  stepNumber: number;
  action: string;
  expectedResult: string;
  /** What to check/verify */
  verification: string;
  /** What to do if it fails */
  onFail: string;
  status: CheckStatus;
  notes: string;
}

export interface DeviceTestResult {
  device: string;
  os: string;
  osVersion: string;
  browser: string;
  screenSize: string;
  tests: DeviceTest[];
  overallPass: boolean;
}

export interface DeviceTest {
  name: string;
  passed: boolean;
  notes: string;
}

// =============================================================================
// LAUNCH-READY CHECKLIST
// =============================================================================

export const LAUNCH_CHECKLIST: LaunchCheckItem[] = [
  // ── Data ──────────────────────────────────────────────────
  { id: "lc_data_ingested", category: "data", name: "Content ingested", description: "All museum content ingested via pipeline with IngestionResult.success === true", blocker: true, verifiedBy: "TL", verificationMethod: "Check IngestionResult in DB", expectedResult: "success: true, objects >= 30", status: "not_tested", notes: "" },
  { id: "lc_data_sufficient", category: "data", name: "Data sufficiency passes", description: "checkDataSufficiency returns isSufficient: true", blocker: true, verifiedBy: "TL", verificationMethod: "Run sufficiency check", expectedResult: "isSufficient: true", status: "not_tested", notes: "" },
  { id: "lc_data_quality", category: "data", name: "Quality score ≥ 0.6", description: "Content quality scoring engine returns overallScore ≥ 0.6", blocker: true, verifiedBy: "AI", verificationMethod: "Run quality scoring", expectedResult: "overallScore >= 0.6; grade B or above", status: "not_tested", notes: "" },
  { id: "lc_data_deduped", category: "data", name: "No duplicate objects", description: "Deduplication pass complete; zero duplicates remaining", blocker: true, verifiedBy: "TL", verificationMethod: "Run dedup check", expectedResult: "0 duplicates", status: "not_tested", notes: "" },
  { id: "lc_images_valid", category: "data", name: "Images ≥ 70% coverage", description: "At least 70% of on-view objects have working image URLs", blocker: false, verifiedBy: "FE", verificationMethod: "Image audit script", expectedResult: "≥ 70% valid image URLs", status: "not_tested", notes: "" },

  // ── Content / Provenance ──────────────────────────────────
  { id: "lc_provenance_complete", category: "content", name: "Provenance 100% coverage", description: "Every object has ContentProvenance record with ≥ 1 source", blocker: true, verifiedBy: "AI", verificationMethod: "Query provenance table", expectedResult: "100% objects have provenance", status: "not_tested", notes: "" },
  { id: "lc_confidence_avg", category: "content", name: "Avg confidence ≥ medium", description: "Average confidence.score across all objects ≥ 60", blocker: true, verifiedBy: "AI", verificationMethod: "Compute avg confidence", expectedResult: "avg score ≥ 60", status: "not_tested", notes: "" },
  { id: "lc_floor_plan", category: "content", name: "Floor plan mapped", description: "Floor plan ingested; ≥ 80% galleries mapped", blocker: false, verifiedBy: "TL", verificationMethod: "Check gallery→floor mapping", expectedResult: "≥ 80% galleries mapped", status: "not_tested", notes: "" },

  // ── Tours ─────────────────────────────────────────────────
  { id: "lc_solo_tours", category: "tours", name: "3 solo tours generated", description: "Quick, Standard, and Deep Dive solo tours all generated with narration for every stop", blocker: true, verifiedBy: "AI", verificationMethod: "Check tour records in DB", expectedResult: "3 tours, all stops have narration", status: "not_tested", notes: "" },
  { id: "lc_family_tour", category: "tours", name: "Family tour generated", description: "Family mode tour generated with age-adaptive narration", blocker: true, verifiedBy: "AI", verificationMethod: "Check tour record", expectedResult: "1 family tour, all stops have narration", status: "not_tested", notes: "" },
  { id: "lc_scholarly_tour", category: "tours", name: "Scholarly tour generated", description: "Expert/scholarly tour with provenance citations", blocker: true, verifiedBy: "AI", verificationMethod: "Check tour record", expectedResult: "1 scholarly tour with citations", status: "not_tested", notes: "" },

  // ── Quality Gates ─────────────────────────────────────────
  { id: "lc_quality_gate_solo", category: "quality", name: "Solo tours pass quality gate", description: "All 3 solo tours pass full_scan quality gate (score ≥ 70)", blocker: true, verifiedBy: "AI", verificationMethod: "Run quality gate", expectedResult: "All pass; score ≥ 70; ≤ 2 major findings each", status: "not_tested", notes: "" },
  { id: "lc_quality_gate_family", category: "quality", name: "Family tour passes quality gate", description: "Family tour passes with pacing_fit ≥ 65 for family audience", blocker: true, verifiedBy: "AI", verificationMethod: "Run quality gate", expectedResult: "Pass; pacing_fit ≥ 65", status: "not_tested", notes: "" },
  { id: "lc_quality_gate_scholarly", category: "quality", name: "Scholarly tour passes quality gate", description: "Scholarly tour passes with factuality ≥ 75", blocker: true, verifiedBy: "AI", verificationMethod: "Run quality gate", expectedResult: "Pass; factuality ≥ 75", status: "not_tested", notes: "" },
  { id: "lc_moderation_pass", category: "quality", name: "Moderation: zero critical flags", description: "Automated moderation pass complete with zero critical findings", blocker: true, verifiedBy: "AI", verificationMethod: "Run moderation", expectedResult: "0 critical findings", status: "not_tested", notes: "" },
  { id: "lc_curator_signoff", category: "quality", name: "Curator sign-off received", description: "Museum curator has reviewed and approved content", blocker: true, verifiedBy: "BD", verificationMethod: "Email/document confirmation", expectedResult: "Explicit written approval", status: "not_tested", notes: "" },

  // ── Audio ─────────────────────────────────────────────────
  { id: "lc_tts_complete", category: "audio", name: "TTS synthesis complete", description: "Audio files generated for all stops across all tours", blocker: true, verifiedBy: "TL", verificationMethod: "Count audio files vs stops", expectedResult: "Audio file for every stop", status: "not_tested", notes: "" },
  { id: "lc_tts_pronunciation", category: "audio", name: "Pronunciation verified", description: "All proper nouns (artist names, artwork titles) pronounced correctly", blocker: true, verifiedBy: "QA", verificationMethod: "Listen-through test", expectedResult: "Zero mispronunciation of key terms", status: "not_tested", notes: "" },
  { id: "lc_audio_duration", category: "audio", name: "Audio duration in range", description: "Per-stop audio: 30s-180s for solo, 20s-120s for family", blocker: false, verifiedBy: "QA", verificationMethod: "Check audio durations", expectedResult: "All stops within range", status: "not_tested", notes: "" },

  // ── Wayfinding / On-site ──────────────────────────────────
  { id: "lc_onsite_walkthrough", category: "wayfinding", name: "On-site walk-through complete", description: "Physical museum walk-through completed with ≥ 85% stop accuracy", blocker: true, verifiedBy: "QA", verificationMethod: "Walk-through report", expectedResult: "≥ 85% stops verified present and correct", status: "not_tested", notes: "" },
  { id: "lc_qr_scan_works", category: "wayfinding", name: "QR scan → first audio < 30s", description: "Visitor entry flow from QR scan to first audio plays in under 30 seconds", blocker: true, verifiedBy: "QA", verificationMethod: "Timed QR test on 4 devices", expectedResult: "< 30s on all devices", status: "not_tested", notes: "" },
  { id: "lc_offline_tested", category: "wayfinding", name: "Offline mode tested in museum", description: "Tour plays correctly in airplane mode after pre-cache at entrance", blocker: true, verifiedBy: "QA", verificationMethod: "Airplane mode test", expectedResult: "Audio plays for all pre-cached stops", status: "not_tested", notes: "" },

  // ── Analytics & Conversion ────────────────────────────────
  { id: "lc_analytics_events", category: "analytics", name: "Analytics events firing", description: "tour.started, tour.completed, stop.audio.play, partner.tour_served all verified in staging", blocker: true, verifiedBy: "FE", verificationMethod: "Event validation in staging", expectedResult: "All events fire with correct properties", status: "not_tested", notes: "" },
  { id: "lc_partner_dashboard", category: "analytics", name: "Partner dashboard live", description: "Museum admin can log into partner dashboard and see data", blocker: false, verifiedBy: "BD", verificationMethod: "Admin login test", expectedResult: "Dashboard loads with data", status: "not_tested", notes: "" },
  { id: "lc_conversion_flow", category: "conversion", name: "Conversion flow tested", description: "Paywall → checkout → payment → confirmation flow works", blocker: true, verifiedBy: "FE", verificationMethod: "Test purchase", expectedResult: "Test purchase completes", status: "not_tested", notes: "" },

  // ── Infrastructure ────────────────────────────────────────
  { id: "lc_feature_flag", category: "infra", name: "Feature flag configured", description: "Museum content is behind feature flag; can be toggled instantly", blocker: true, verifiedBy: "TL", verificationMethod: "Toggle flag in staging", expectedResult: "Museum appears/disappears on toggle", status: "not_tested", notes: "" },
  { id: "lc_monitoring_alerts", category: "infra", name: "Monitoring alerts active", description: "Museum-specific alerts configured and tested", blocker: false, verifiedBy: "TL", verificationMethod: "Trigger test alert", expectedResult: "Alert routes to on-call", status: "not_tested", notes: "" },
  { id: "lc_rollback_tested", category: "infra", name: "Rollback tested", description: "Feature flag rollback tested in staging", blocker: true, verifiedBy: "TL", verificationMethod: "Toggle off in staging", expectedResult: "Museum cleanly disappears; no errors", status: "not_tested", notes: "" },

  // ── Partner / Legal ───────────────────────────────────────
  { id: "lc_partner_agreement", category: "partner", name: "Partner agreement signed", description: "Museum has signed partnership agreement", blocker: true, verifiedBy: "BD", verificationMethod: "Contract on file", expectedResult: "Signed agreement", status: "not_tested", notes: "" },
  { id: "lc_data_rights", category: "legal", name: "Data usage rights confirmed", description: "Confirmed right to use museum data for tour generation and analytics", blocker: true, verifiedBy: "BD", verificationMethod: "Agreement clause review", expectedResult: "Data usage rights explicit in agreement", status: "not_tested", notes: "" },
];

// =============================================================================
// ON-SITE QA SCRIPTS
// =============================================================================

export const QA_SCRIPTS: QAScript[] = [
  {
    id: "qa_entry_flow",
    name: "Visitor Entry Flow",
    description: "Tests the complete first-time visitor experience from QR code scan to first audio playback",
    timing: "on_site",
    estimatedMinutes: 10,
    devicesRequired: ["iPhone (latest)", "iPhone (older)", "Android flagship", "Android budget"],
    location: "museum",
    steps: [
      { stepNumber: 1, action: "Stand at museum entrance. Open phone camera.", expectedResult: "Camera opens and recognizes QR code", verification: "QR code detected within 3 seconds", onFail: "Check QR code print quality; try different lighting angle", status: "not_tested", notes: "" },
      { stepNumber: 2, action: "Scan QR code", expectedResult: "App opens or app store page loads (for new users)", verification: "Correct museum landing page appears", onFail: "Verify QR URL; check deep link configuration", status: "not_tested", notes: "" },
      { stepNumber: 3, action: "Select 'Standard Tour' for solo adult mode", expectedResult: "Tour loads with stop list and map", verification: "All stops visible; first stop highlighted", onFail: "Check tour data loading; verify API response", status: "not_tested", notes: "" },
      { stepNumber: 4, action: "Tap 'Play' on first stop", expectedResult: "Audio begins playing within 3 seconds", verification: "Audio is clear; correct content; volume adequate", onFail: "Check audio file URL; verify TTS synthesis; test audio playback engine", status: "not_tested", notes: "" },
      { stepNumber: 5, action: "Time from QR scan to first audio", expectedResult: "< 30 seconds total", verification: "Stopwatch measurement on each device", onFail: "Profile loading bottleneck; optimize pre-fetch; reduce initial payload", status: "not_tested", notes: "" },
    ],
  },

  {
    id: "qa_full_tour_walkthrough",
    name: "Full Tour Walk-Through",
    description: "Walk the entire standard tour physically in the museum, verifying every stop",
    timing: "on_site",
    estimatedMinutes: 60,
    devicesRequired: ["Primary test device (iPhone)", "Secondary test device (Android)"],
    location: "museum",
    steps: [
      { stepNumber: 1, action: "Start standard solo tour from entry flow", expectedResult: "Tour begins at stop 1", verification: "Stop 1 artwork is physically present and matches data", onFail: "Log artwork status; check if moved/removed/on loan", status: "not_tested", notes: "" },
      { stepNumber: 2, action: "At each stop: verify artwork presence", expectedResult: "Artwork is physically present at described location", verification: "Title, artist, and gallery match app data", onFail: "Photo-document discrepancy; mark for data update", status: "not_tested", notes: "" },
      { stepNumber: 3, action: "At each stop: listen to full narration", expectedResult: "Narration plays completely; content matches artwork", verification: "No factual errors; pronunciation correct; audio quality good", onFail: "Log specific issue (timestamp, description); mark for fix", status: "not_tested", notes: "" },
      { stepNumber: 4, action: "At each stop: check wayfinding to next stop", expectedResult: "Directions lead logically to next artwork with no confusion", verification: "Follow directions literally; arrive at correct next stop", onFail: "Document navigation confusion; suggest clearer directions", status: "not_tested", notes: "" },
      { stepNumber: 5, action: "At each gallery transition: note WiFi signal", expectedResult: "Consistent connectivity or seamless offline fallback", verification: "No audio interruption during gallery transitions", onFail: "Map dead zone; verify offline pre-cache for affected stops", status: "not_tested", notes: "" },
      { stepNumber: 6, action: "Complete tour; rate experience", expectedResult: "Rating prompt appears; submission succeeds", verification: "Rating appears in analytics dashboard within 60 seconds", onFail: "Check rating event tracking; verify collector endpoint", status: "not_tested", notes: "" },
    ],
  },

  {
    id: "qa_offline_resilience",
    name: "Offline Resilience Test",
    description: "Verify the tour works with no connectivity",
    timing: "on_site",
    estimatedMinutes: 20,
    devicesRequired: ["Any smartphone"],
    location: "museum",
    steps: [
      { stepNumber: 1, action: "Connect to museum WiFi and open the app", expectedResult: "App loads; tour data syncs", verification: "Tour list shows this museum's tours", onFail: "Check WiFi connectivity; try cellular fallback", status: "not_tested", notes: "" },
      { stepNumber: 2, action: "Start standard tour (this triggers pre-cache)", expectedResult: "Pre-cache progress indicator appears", verification: "Pre-cache completes (or shows progress)", onFail: "Check pre-cache trigger; verify storage space available", status: "not_tested", notes: "" },
      { stepNumber: 3, action: "Enable airplane mode", expectedResult: "App remains functional", verification: "No crash; no error screen; tour interface stays stable", onFail: "Check offline state handling; verify local cache", status: "not_tested", notes: "" },
      { stepNumber: 4, action: "Navigate to 3 different stops and play audio", expectedResult: "Audio plays for all pre-cached stops", verification: "Audio quality same as online; no buffering spinner", onFail: "Check audio cache completeness; verify file sizes", status: "not_tested", notes: "" },
      { stepNumber: 5, action: "Disable airplane mode", expectedResult: "App reconnects seamlessly; syncs any queued analytics", verification: "No crash on reconnect; tour continues from where user left off", onFail: "Check reconnection handler; verify session restore", status: "not_tested", notes: "" },
    ],
  },

  {
    id: "qa_family_mode",
    name: "Family Mode Experience Test",
    description: "Evaluate the family tour experience for age-appropriateness and engagement",
    timing: "on_site",
    estimatedMinutes: 30,
    devicesRequired: ["Any smartphone"],
    location: "museum",
    steps: [
      { stepNumber: 1, action: "Start family mode tour", expectedResult: "Family mode UI appears with age-appropriate design", verification: "UI is friendly; no complex jargon on screen; tour title inviting", onFail: "Log UI concerns; flag for design review", status: "not_tested", notes: "" },
      { stepNumber: 2, action: "Listen to first 3 stops", expectedResult: "Language is age-appropriate; tone is engaging and curious", verification: "No adult-only vocabulary; asks discovery questions; uses wonder language", onFail: "Log specific language concerns; flag for narration policy adjustment", status: "not_tested", notes: "" },
      { stepNumber: 3, action: "Check narration length per stop", expectedResult: "Shorter than solo mode (20s-90s per stop)", verification: "Time each stop; verify within family range", onFail: "If too long: flag for pacing adjustment in family policy", status: "not_tested", notes: "" },
      { stepNumber: 4, action: "Evaluate engagement hooks", expectedResult: "'Can you find...' questions, fun facts, surprising connections", verification: "At least 1 engagement hook per 3 stops", onFail: "Flag for content enrichment; add discovery questions", status: "not_tested", notes: "" },
    ],
  },
];

// =============================================================================
// DEVICE MATRIX
// =============================================================================

export const DEVICE_MATRIX: string[] = [
  "iPhone 15 Pro — iOS 18 — Safari",
  "iPhone 12 — iOS 17 — Safari",
  "Samsung Galaxy S24 — Android 14 — Chrome",
  "Samsung Galaxy A14 — Android 13 — Chrome (budget device)",
];

export const DEVICE_TESTS: string[] = [
  "App loads within 5 seconds",
  "Tour list renders correctly",
  "Audio playback starts within 3 seconds",
  "Audio continues when screen locks",
  "Audio continues during app backgrounding",
  "Offline mode works after pre-cache",
  "QR scan entry works",
  "Navigation controls are touch-friendly (44px+ targets)",
  "Text is readable (16px+ base)",
  "Images load without layout shift",
  "Paywall renders correctly",
  "Checkout flow completes",
  "Rating prompt appears after tour",
];

// =============================================================================
// FUNCTIONS
// =============================================================================

/** Get all blocker checklist items */
export function getBlockers(): LaunchCheckItem[] {
  return LAUNCH_CHECKLIST.filter((c) => c.blocker);
}

/** Get checklist items by category */
export function getChecksByCategory(category: CheckCategory): LaunchCheckItem[] {
  return LAUNCH_CHECKLIST.filter((c) => c.category === category);
}

/** Check if launch-ready (all blockers pass) */
export function isLaunchReady(): boolean {
  return LAUNCH_CHECKLIST.filter((c) => c.blocker).every((c) => c.status === "pass");
}

/** Get launch readiness summary */
export function getLaunchReadiness(): { ready: boolean; blockersPassed: number; blockersTotal: number; nonBlockersPassed: number; totalItems: number } {
  const blockers = LAUNCH_CHECKLIST.filter((c) => c.blocker);
  const blockersPassed = blockers.filter((c) => c.status === "pass").length;
  const nonBlockersPassed = LAUNCH_CHECKLIST.filter((c) => !c.blocker && c.status === "pass").length;
  return {
    ready: blockersPassed === blockers.length,
    blockersPassed,
    blockersTotal: blockers.length,
    nonBlockersPassed,
    totalItems: LAUNCH_CHECKLIST.length,
  };
}

/** Get QA script by ID */
export function getQAScript(id: string): QAScript | undefined {
  return QA_SCRIPTS.find((s) => s.id === id);
}

/** Get all on-site QA scripts */
export function getOnsiteScripts(): QAScript[] {
  return QA_SCRIPTS.filter((s) => s.location === "museum");
}

/** Calculate total on-site QA time */
export function totalOnsiteQAMinutes(): number {
  return QA_SCRIPTS.filter((s) => s.location === "museum").reduce((sum, s) => sum + s.estimatedMinutes, 0);
}

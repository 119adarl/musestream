/**
 * =============================================================================
 * AR NAVIGATION — PUBLIC API
 * =============================================================================
 *
 * Browser-based augmented reality navigation for museum wayfinding.
 * No app install required. All processing on-device.
 *
 * Subsystems:
 * 1. Types         — AR capabilities, session state, overlays, markers
 * 2. Capabilities  — Device feature detection (WebXR, camera, sensors)
 * 3. Session       — Camera lifecycle, compass, battery timer
 * 4. Pedometer     — Accelerometer step counting + distance estimation
 * 5. Overlay       — Canvas-based direction arrow renderer
 * 6. Markers       — On-device image fingerprint matching
 *
 * =============================================================================
 */

// ── Types ──────────────────────────────────────────────────
export type {
  ARCapabilities,
  ARLevel,
  ARSessionState,
  AREndReason,
  ARBatteryConfig,
  PathArrow,
  DirectionOverlay,
  PedometerState,
  AccelSample,
  ARMarker,
  MarkerDetectionResult,
  ARNavigationState,
} from "./types";

export { DEFAULT_BATTERY_CONFIG, AR_PRIVACY_POLICY } from "./types";

// ── Capabilities ───────────────────────────────────────────
export {
  detectARCapabilities,
  canDoAR,
  requestMotionPermission,
  clearCapabilitiesCache,
} from "./capabilities";

// ── Session ────────────────────────────────────────────────
export { ARSession } from "./session";
export type { ARSessionCallbacks } from "./session";

// ── Pedometer ──────────────────────────────────────────────
export { Pedometer, createPedometer } from "./pedometer";

// ── Overlay Renderer ───────────────────────────────────────
export { OverlayRenderer } from "./overlay-renderer";

// ── Marker Detector ────────────────────────────────────────
export { MarkerDetector } from "./marker-detector";
export type { ColorFingerprint } from "./marker-detector";

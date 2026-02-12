/**
 * =============================================================================
 * AUGMENTED REALITY NAVIGATION — TYPE DEFINITIONS
 * =============================================================================
 *
 * Types for the browser-based AR navigation system.
 *
 * Design constraints:
 * - WebXR (preferred) + canvas fallback — no app install
 * - All camera processing on-device — no images uploaded
 * - Battery-conscious: 2-minute AR bursts, then audio-only
 * - Graceful degradation: AR → 2D map → text directions
 *
 * Inspiration: Google Maps Live View, IKEA Place.
 * =============================================================================
 */

// =============================================================================
// DEVICE CAPABILITIES
// =============================================================================

/** Detected device AR capabilities */
export interface ARCapabilities {
  /** WebXR immersive-ar support */
  webXR: boolean;
  /** Camera access available */
  camera: boolean;
  /** DeviceMotion / accelerometer */
  accelerometer: boolean;
  /** DeviceOrientation / gyroscope */
  gyroscope: boolean;
  /** Magnetometer / compass heading */
  magnetometer: boolean;
  /** Is this a mobile device? (AR makes no sense on desktop) */
  isMobile: boolean;
  /** Screen orientation API */
  screenOrientation: boolean;
  /** Overall AR readiness level */
  arLevel: ARLevel;
}

/** AR capability tier — determines which features to enable */
export type ARLevel =
  | "full"      // WebXR + camera + motion sensors → full 3D overlay
  | "camera"    // Camera but no WebXR → canvas-based arrow overlay
  | "motion"    // Motion sensors but no camera → compass-guided directions
  | "none";     // No AR capabilities → 2D map + text fallback

// =============================================================================
// AR SESSION STATE
// =============================================================================

/** AR session lifecycle state */
export type ARSessionState =
  | "idle"           // Not started
  | "requesting"     // Requesting camera/sensor permissions
  | "initializing"   // Setting up WebXR or canvas
  | "active"         // AR overlay is live
  | "paused"         // Paused (battery save, backgrounded)
  | "cooldown"       // 2-minute limit reached, cooling down
  | "error"          // Failed to start
  | "unsupported";   // Device doesn't support AR

/** Reason an AR session ended */
export type AREndReason =
  | "user_dismiss"     // User closed AR
  | "battery_limit"    // 2-minute burst limit
  | "arrived"          // Reached destination
  | "error"            // Technical failure
  | "backgrounded"     // App went to background
  | "permission_denied"; // User denied camera

/** Battery / performance constraints */
export interface ARBatteryConfig {
  /** Maximum AR duration per burst (ms) — default 120000 (2 min) */
  maxBurstMs: number;
  /** Cooldown between bursts (ms) — default 60000 (1 min) */
  cooldownMs: number;
  /** Target frame rate for AR rendering */
  targetFps: number;
  /** Whether to reduce resolution on low battery */
  adaptiveQuality: boolean;
}

export const DEFAULT_BATTERY_CONFIG: ARBatteryConfig = {
  maxBurstMs: 120_000,    // 2 minutes
  cooldownMs: 60_000,     // 1 minute cooldown
  targetFps: 30,
  adaptiveQuality: true,
};

// =============================================================================
// PATHFINDING OVERLAY
// =============================================================================

/** A 3D arrow rendered on the floor pointing toward the next stop */
export interface PathArrow {
  /** Arrow position in world coordinates (meters from origin) */
  position: { x: number; y: number; z: number };
  /** Rotation in radians (yaw — direction the arrow points) */
  rotation: number;
  /** Arrow type */
  type: "straight" | "turn_left" | "turn_right" | "stairs_up" | "stairs_down" | "arrive";
  /** Distance to this arrow from current position (meters) */
  distanceFromUser: number;
  /** Whether this arrow is currently visible on screen */
  isVisible: boolean;
}

/** Direction indicator overlay shown on the camera feed */
export interface DirectionOverlay {
  /** Compass bearing to destination (0-360 degrees) */
  bearing: number;
  /** Distance to destination (meters, estimated) */
  distanceMeters: number;
  /** Human-readable direction text */
  directionText: string;
  /** Current navigation step being shown */
  currentStep: number;
  /** Total steps */
  totalSteps: number;
  /** Confidence of the bearing estimate (0-1) */
  confidence: number;
}

// =============================================================================
// STEP COUNTING / PEDOMETER
// =============================================================================

/** Pedometer state */
export interface PedometerState {
  /** Total steps since session start */
  totalSteps: number;
  /** Estimated distance in meters */
  distanceMeters: number;
  /** Average step length (calibrated or default 0.7m) */
  stepLengthMeters: number;
  /** Walking pace: steps per minute */
  cadence: number;
  /** Whether the user is currently walking */
  isWalking: boolean;
  /** Time of last detected step */
  lastStepAt: number;
}

/** Accelerometer sample for step detection */
export interface AccelSample {
  x: number;
  y: number;
  z: number;
  timestamp: number;
}

// =============================================================================
// VISUAL MARKER DETECTION
// =============================================================================

/** A museum landmark that can be recognized by the camera */
export interface ARMarker {
  /** Marker ID (matches museum object/section ID) */
  id: string;
  /** Display name */
  name: string;
  /** Type of marker */
  type: "painting" | "sculpture" | "sign" | "qr_code" | "architectural";
  /** Reference image data (base64 thumbnail for on-device matching) */
  referenceImage?: string;
  /** Physical dimensions for scale estimation (meters) */
  physicalWidth?: number;
  physicalHeight?: number;
  /** Associated section in the museum */
  sectionId?: string;
  /** Associated stop in the tour */
  stopId?: string;
}

/** Result of a marker detection attempt */
export interface MarkerDetectionResult {
  /** Whether a marker was detected */
  detected: boolean;
  /** The detected marker (if any) */
  marker?: ARMarker;
  /** Confidence of the detection (0-1) */
  confidence: number;
  /** Estimated distance to the marker (meters) */
  estimatedDistance?: number;
  /** Processing time (ms) */
  processingTimeMs: number;
}

// =============================================================================
// AR NAVIGATION STATE (full combined state)
// =============================================================================

/** Complete AR navigation state for the UI */
export interface ARNavigationState {
  /** Current AR session state */
  sessionState: ARSessionState;
  /** Device capabilities */
  capabilities: ARCapabilities;
  /** Current direction overlay (if AR is active) */
  direction: DirectionOverlay | null;
  /** Path arrows (if full AR with floor overlay) */
  pathArrows: PathArrow[];
  /** Pedometer data */
  pedometer: PedometerState;
  /** Last detected marker (if any) */
  lastMarker: MarkerDetectionResult | null;
  /** Remaining AR burst time (ms) */
  remainingBurstMs: number;
  /** Whether in cooldown */
  inCooldown: boolean;
  /** Error message (if state is "error") */
  error?: string;
  /** Current fallback mode */
  fallbackMode: "ar" | "2d_map" | "text_only";
}

// =============================================================================
// PRIVACY POLICY
// =============================================================================

/**
 * Privacy constraints — enforced at the API level.
 * All camera frames stay on-device. Period.
 */
export const AR_PRIVACY_POLICY = {
  /** Camera frames are NEVER sent to any server */
  uploadFrames: false,
  /** Image matching is ALWAYS on-device */
  onDeviceProcessing: true,
  /** No persistent camera recording */
  recordVideo: false,
  /** No photos taken without explicit user action */
  autoCapture: false,
  /** Location data is not shared externally */
  shareLocation: false,
} as const;

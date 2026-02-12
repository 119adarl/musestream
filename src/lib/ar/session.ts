/**
 * =============================================================================
 * AR — SESSION MANAGER
 * =============================================================================
 *
 * Manages the AR session lifecycle:
 * 1. Camera acquisition + permission handling
 * 2. Battery timer (2-minute burst limit)
 * 3. Compass heading from DeviceOrientation
 * 4. Auto-fallback when AR fails
 * 5. Privacy enforcement (no frame upload)
 *
 * State machine:
 *   idle → requesting → initializing → active → (paused | cooldown | error)
 *
 * =============================================================================
 */

import type {
  ARSessionState,
  AREndReason,
  ARBatteryConfig,
  ARCapabilities,
  DirectionOverlay,
} from "./types";
import { DEFAULT_BATTERY_CONFIG, AR_PRIVACY_POLICY } from "./types";
import type { NavigationStep } from "../navigation-engine";

// =============================================================================
// TYPES
// =============================================================================

export interface ARSessionCallbacks {
  onStateChange: (state: ARSessionState, reason?: AREndReason) => void;
  onDirectionUpdate: (direction: DirectionOverlay) => void;
  onHeadingUpdate: (headingDegrees: number) => void;
  onError: (error: string) => void;
}

// =============================================================================
// AR SESSION
// =============================================================================

export class ARSession {
  private _state: ARSessionState = "idle";
  private _capabilities: ARCapabilities;
  private _config: ARBatteryConfig;
  private _callbacks: ARSessionCallbacks;

  // Camera
  private _cameraStream: MediaStream | null = null;
  private _videoElement: HTMLVideoElement | null = null;

  // Timers
  private _burstTimer: ReturnType<typeof setTimeout> | null = null;
  private _cooldownTimer: ReturnType<typeof setTimeout> | null = null;
  private _burstStartTime = 0;

  // Compass
  private _compassHeading = 0;
  private _orientationListener: ((e: DeviceOrientationEvent) => void) | null = null;

  // Navigation context
  private _targetBearing = 0; // Compass bearing to destination
  private _targetDistance = 0; // Estimated distance to destination
  private _navSteps: NavigationStep[] = [];
  private _currentStepIndex = 0;

  constructor(
    capabilities: ARCapabilities,
    callbacks: ARSessionCallbacks,
    config: Partial<ARBatteryConfig> = {},
  ) {
    this._capabilities = capabilities;
    this._callbacks = callbacks;
    this._config = { ...DEFAULT_BATTERY_CONFIG, ...config };
  }

  // ═══════════════════════════════════════════════════════════════════════
  // PUBLIC API
  // ═══════════════════════════════════════════════════════════════════════

  get state(): ARSessionState {
    return this._state;
  }

  get compassHeading(): number {
    return this._compassHeading;
  }

  get remainingBurstMs(): number {
    if (this._state !== "active") return this._config.maxBurstMs;
    return Math.max(0, this._config.maxBurstMs - (Date.now() - this._burstStartTime));
  }

  /**
   * Start an AR session.
   * Requests camera permission, starts compass, begins burst timer.
   */
  async start(
    videoElement?: HTMLVideoElement,
    targetBearing = 0,
    targetDistance = 0,
    steps: NavigationStep[] = [],
  ): Promise<boolean> {
    if (this._state === "active") return true;
    if (this._state === "cooldown") {
      this._callbacks.onError("AR is cooling down. Please wait before starting again.");
      return false;
    }

    this._targetBearing = targetBearing;
    this._targetDistance = targetDistance;
    this._navSteps = steps;
    this._currentStepIndex = 0;

    this._setState("requesting");

    // ── Start compass ────────────────────────────────────
    this._startCompass();

    // ── Acquire camera (if capable) ──────────────────────
    if (this._capabilities.camera && videoElement) {
      try {
        this._videoElement = videoElement;
        this._cameraStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: "environment", // Rear camera
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        // Privacy enforcement: confirm no recording/upload
        if (!AR_PRIVACY_POLICY.onDeviceProcessing) {
          throw new Error("Privacy violation: off-device processing not allowed");
        }

        videoElement.srcObject = this._cameraStream;
        await videoElement.play();
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Camera access denied";
        if (msg.includes("Permission") || msg.includes("NotAllowed")) {
          this._setState("error", "permission_denied");
          this._callbacks.onError("Camera permission denied. Using 2D navigation instead.");
          return false;
        }
        // Camera failed but we can still do compass-guided navigation
        console.warn("[AR] Camera failed, falling back to compass mode:", msg);
      }
    }

    // ── Start burst timer ────────────────────────────────
    this._setState("active");
    this._burstStartTime = Date.now();
    this._burstTimer = setTimeout(() => {
      this._endBurst("battery_limit");
    }, this._config.maxBurstMs);

    // ── Start direction updates ──────────────────────────
    this._emitDirection();

    return true;
  }

  /**
   * Stop the AR session.
   */
  stop(reason: AREndReason = "user_dismiss"): void {
    this._releaseCamera();
    this._stopCompass();
    this._clearTimers();
    this._setState(reason === "battery_limit" ? "cooldown" : "idle", reason);

    if (reason === "battery_limit") {
      this._cooldownTimer = setTimeout(() => {
        this._setState("idle");
      }, this._config.cooldownMs);
    }
  }

  /**
   * Update the navigation target (when the user progresses to a new step).
   */
  updateTarget(bearing: number, distance: number, stepIndex: number): void {
    this._targetBearing = bearing;
    this._targetDistance = distance;
    this._currentStepIndex = stepIndex;
    if (this._state === "active") {
      this._emitDirection();
    }
  }

  /**
   * Notify arrival at destination.
   */
  notifyArrival(): void {
    this.stop("arrived");
  }

  // ═══════════════════════════════════════════════════════════════════════
  // COMPASS / HEADING
  // ═══════════════════════════════════════════════════════════════════════

  private _startCompass(): void {
    if (typeof window === "undefined") return;

    this._orientationListener = (event: DeviceOrientationEvent) => {
      // alpha = compass heading (0-360, 0 = north)
      if (event.alpha !== null) {
        this._compassHeading = event.alpha;
        this._callbacks.onHeadingUpdate(event.alpha);
        if (this._state === "active") {
          this._emitDirection();
        }
      }
    };

    window.addEventListener("deviceorientation", this._orientationListener, {
      passive: true,
    });
  }

  private _stopCompass(): void {
    if (this._orientationListener) {
      window.removeEventListener("deviceorientation", this._orientationListener);
      this._orientationListener = null;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // DIRECTION OVERLAY
  // ═══════════════════════════════════════════════════════════════════════

  private _emitDirection(): void {
    // Calculate relative bearing (where the destination is relative to user's heading)
    const relativeBearing = (this._targetBearing - this._compassHeading + 360) % 360;

    // Generate direction text from current step
    const step = this._navSteps[this._currentStepIndex];
    const directionText = step?.instruction || "Walk forward";

    // Confidence based on whether we have a compass reading
    const confidence = this._compassHeading !== 0 ? 0.7 : 0.3;

    this._callbacks.onDirectionUpdate({
      bearing: relativeBearing,
      distanceMeters: this._targetDistance,
      directionText,
      currentStep: this._currentStepIndex + 1,
      totalSteps: this._navSteps.length,
      confidence,
    });
  }

  // ═══════════════════════════════════════════════════════════════════════
  // CAMERA LIFECYCLE
  // ═══════════════════════════════════════════════════════════════════════

  private _releaseCamera(): void {
    if (this._cameraStream) {
      for (const track of this._cameraStream.getTracks()) {
        track.stop();
      }
      this._cameraStream = null;
    }
    if (this._videoElement) {
      this._videoElement.srcObject = null;
      this._videoElement = null;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // TIMER MANAGEMENT
  // ═══════════════════════════════════════════════════════════════════════

  private _endBurst(reason: AREndReason): void {
    this._releaseCamera();
    this._clearTimers();
    this._setState("cooldown", reason);

    this._cooldownTimer = setTimeout(() => {
      this._setState("idle");
    }, this._config.cooldownMs);
  }

  private _clearTimers(): void {
    if (this._burstTimer) {
      clearTimeout(this._burstTimer);
      this._burstTimer = null;
    }
    if (this._cooldownTimer) {
      clearTimeout(this._cooldownTimer);
      this._cooldownTimer = null;
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // STATE MACHINE
  // ═══════════════════════════════════════════════════════════════════════

  private _setState(state: ARSessionState, reason?: AREndReason): void {
    this._state = state;
    this._callbacks.onStateChange(state, reason);
  }

  /**
   * Clean up all resources.
   */
  destroy(): void {
    this.stop("user_dismiss");
    this._stopCompass();
    this._clearTimers();
  }
}

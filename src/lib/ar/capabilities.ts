/**
 * =============================================================================
 * AR — DEVICE CAPABILITY DETECTION
 * =============================================================================
 *
 * Probes the device for AR-related capabilities:
 * - WebXR immersive-ar session support
 * - Camera (getUserMedia) availability
 * - Accelerometer / DeviceMotion
 * - Gyroscope / DeviceOrientation
 * - Magnetometer / compass heading
 *
 * Returns an ARLevel tier that determines the navigation experience:
 *   full   → WebXR 3D overlay (Google Maps Live View style)
 *   camera → Canvas-based 2D arrow overlay on camera feed
 *   motion → Compass + step counter (no camera)
 *   none   → 2D map + text fallback
 *
 * All checks are non-blocking and gracefully handle missing APIs.
 * =============================================================================
 */

import type { ARCapabilities, ARLevel } from "./types";

// =============================================================================
// CACHED RESULT
// =============================================================================

let _cachedCapabilities: ARCapabilities | null = null;

// =============================================================================
// INDIVIDUAL PROBES
// =============================================================================

/** Check if WebXR immersive-ar is supported */
/** The slice of the WebXR Device API used here (not in the TS DOM lib). */
interface NavigatorWithXR extends Navigator {
  xr?: { isSessionSupported(mode: string): Promise<boolean> };
}

async function probeWebXR(): Promise<boolean> {
  if (typeof navigator === "undefined") return false;
  if (!("xr" in navigator)) return false;

  try {
    const xr = (navigator as NavigatorWithXR).xr;
    if (!xr) return false;
    return await xr.isSessionSupported("immersive-ar");
  } catch {
    return false;
  }
}

/** Check if camera is available via getUserMedia */
async function probeCamera(): Promise<boolean> {
  if (typeof navigator === "undefined") return false;
  if (!navigator.mediaDevices?.getUserMedia) return false;

  try {
    // Only check if the API exists and the constraint is satisfiable.
    // We do NOT request actual camera access here — that's deferred to session start.
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.some((d) => d.kind === "videoinput");
  } catch {
    return false;
  }
}

/** Check if accelerometer (DeviceMotionEvent) is available */
function probeAccelerometer(): boolean {
  if (typeof window === "undefined") return false;
  return "DeviceMotionEvent" in window;
}

/** Check if gyroscope (DeviceOrientationEvent) is available */
function probeGyroscope(): boolean {
  if (typeof window === "undefined") return false;
  return "DeviceOrientationEvent" in window;
}

/** Check if magnetometer / compass heading is available */
function probeMagnetometer(): boolean {
  if (typeof window === "undefined") return false;
  // DeviceOrientationEvent.alpha gives compass heading when available
  // Also check for the Sensor API
  return "DeviceOrientationEvent" in window || "AbsoluteOrientationSensor" in window;
}

/** Check if this is a mobile device */
function probeIsMobile(): boolean {
  if (typeof navigator === "undefined") return false;
  // Use multiple heuristics for reliability
  const ua = navigator.userAgent.toLowerCase();
  const isMobileUA = /android|webos|iphone|ipad|ipod|blackberry|iemobile|opera mini/i.test(ua);
  const hasTouchScreen = "ontouchstart" in window || navigator.maxTouchPoints > 0;
  const isSmallScreen = typeof window !== "undefined" && window.innerWidth < 768;

  return isMobileUA || (hasTouchScreen && isSmallScreen);
}

/** Check screen orientation API */
function probeScreenOrientation(): boolean {
  if (typeof screen === "undefined") return false;
  return "orientation" in screen;
}

// =============================================================================
// LEVEL DETERMINATION
// =============================================================================

/**
 * Determine the AR capability level from individual probe results.
 */
function determineLevel(caps: Omit<ARCapabilities, "arLevel">): ARLevel {
  if (!caps.isMobile) return "none";

  // Full AR: WebXR + camera + motion sensors
  if (caps.webXR && caps.camera && caps.accelerometer && caps.gyroscope) {
    return "full";
  }

  // Camera AR: camera + motion sensors (canvas overlay)
  if (caps.camera && caps.accelerometer && caps.gyroscope) {
    return "camera";
  }

  // Motion only: compass + step counter
  if (caps.accelerometer && caps.gyroscope) {
    return "motion";
  }

  // No AR capability
  return "none";
}

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Detect all AR capabilities of the current device.
 * Results are cached — safe to call multiple times.
 *
 * @returns ARCapabilities with individual flags and an overall arLevel
 */
export async function detectARCapabilities(): Promise<ARCapabilities> {
  if (_cachedCapabilities) return _cachedCapabilities;

  const [webXR, camera] = await Promise.all([
    probeWebXR(),
    probeCamera(),
  ]);

  const partial = {
    webXR,
    camera,
    accelerometer: probeAccelerometer(),
    gyroscope: probeGyroscope(),
    magnetometer: probeMagnetometer(),
    isMobile: probeIsMobile(),
    screenOrientation: probeScreenOrientation(),
  };

  _cachedCapabilities = {
    ...partial,
    arLevel: determineLevel(partial),
  };

  return _cachedCapabilities;
}

/**
 * Quick check: can this device do any form of AR?
 */
export async function canDoAR(): Promise<boolean> {
  const caps = await detectARCapabilities();
  return caps.arLevel !== "none";
}

/**
 * Request iOS 13+ motion sensor permission.
 * Must be called from a user gesture event handler.
 * Returns true if permission was granted.
 */
export async function requestMotionPermission(): Promise<boolean> {
  if (typeof window === "undefined") return false;

  // iOS 13+ requires explicit permission for DeviceMotion / DeviceOrientation
  const DME = (window as Window & { DeviceMotionEvent?: { requestPermission?: () => Promise<string> } }).DeviceMotionEvent;
  if (DME?.requestPermission) {
    try {
      const result = await DME.requestPermission();
      return result === "granted";
    } catch {
      return false;
    }
  }

  const DOE = (window as Window & { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
  if (DOE?.requestPermission) {
    try {
      const result = await DOE.requestPermission();
      return result === "granted";
    } catch {
      return false;
    }
  }

  // Non-iOS: permission is implicit
  return true;
}

/**
 * Clear the cached capabilities (for testing).
 */
export function clearCapabilitiesCache(): void {
  _cachedCapabilities = null;
}

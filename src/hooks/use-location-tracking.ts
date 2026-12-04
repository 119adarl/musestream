"use client";

/**
 * =============================================================================
 * useLocationTracking — Opt-in GPS + step-count position tracking
 * =============================================================================
 *
 * Privacy-first: the hook does NOTHING until the user calls `requestTracking()`.
 * If the user denies the Geolocation permission, a one-time message is shown
 * and the hook never prompts again.
 *
 * When GPS is available, we feed coordinates through an affine transform
 * (see geo-transform.ts) to produce floorplan (x, y). Indoors, GPS often
 * drifts or disappears entirely — when that happens, DeviceMotionEvent
 * step counting estimates movement from the last known position.
 *
 * The hook exposes:
 *   - `floorplanPosition` — the user's current position on the floorplan
 *   - `breadcrumbs`       — an array of past positions for the trail line
 *   - `isTracking`        — whether tracking is active
 *   - `permissionState`   — "prompt" | "granted" | "denied" | "unavailable"
 *   - `requestTracking()` — start tracking (asks for permission)
 *   - `stopTracking()`    — stop tracking
 */

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useHydrated } from "./use-hydrated";
import type {
  FloorCalibration,
  FloorplanPosition,
} from "@/lib/map/geo-transform";
import {
  buildGeoToFloorplanTransform,
  haversineDistanceM,
} from "@/lib/map/geo-transform";

// ── Types ────────────────────────────────────────────────────────────────────

export type LocationPermission = "prompt" | "granted" | "denied" | "unavailable";

export interface LocationTrackingState {
  /** Current position on the floorplan (null if unknown) */
  floorplanPosition: FloorplanPosition | null;
  /** Raw GPS coordinates (null if unavailable) */
  gpsPosition: { lat: number; lng: number; accuracy: number } | null;
  /** Historical positions for the breadcrumb trail */
  breadcrumbs: FloorplanPosition[];
  /** Whether tracking is currently active */
  isTracking: boolean;
  /** Current permission state */
  permissionState: LocationPermission;
  /** Whether GPS signal was lost and we're dead-reckoning */
  isDeadReckoning: boolean;
  /** Whether the one-time denial message was already shown */
  denialMessageShown: boolean;
  /** Request location tracking (asks for permission if needed) */
  requestTracking: () => void;
  /** Stop tracking */
  stopTracking: () => void;
}

// ── Constants ────────────────────────────────────────────────────────────────

const DENIAL_STORAGE_KEY = "musestream_location_denied";
const BREADCRUMB_MAX = 200;
const STEP_LENGTH_M = 0.7; // average step length in meters
const STEP_ACCEL_THRESHOLD = 1.2; // m/s² threshold for step detection
const GPS_STALE_MS = 10_000; // GPS older than 10s triggers dead reckoning

// ── Hook ─────────────────────────────────────────────────────────────────────

export function useLocationTracking(
  calibrations: FloorCalibration[],
  currentFloor: string,
): LocationTrackingState {
  const [isTracking, setIsTracking] = useState(false);
  // Permission known at mount (browser support + a remembered denial). It is
  // derived rather than copied into state; later changes override it.
  const hydrated = useHydrated();
  const mountPermission = useMemo<LocationPermission>(() => {
    if (!hydrated) return "prompt";
    if (!("geolocation" in navigator)) return "unavailable";
    try {
      if (localStorage.getItem(DENIAL_STORAGE_KEY) === "true") return "denied";
    } catch { /* localStorage unavailable */ }
    return "prompt";
  }, [hydrated]);
  const [permissionOverride, setPermissionState] = useState<LocationPermission | null>(null);
  const permissionState = permissionOverride ?? mountPermission;
  const [gpsPosition, setGpsPosition] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [floorplanPosition, setFloorplanPosition] = useState<FloorplanPosition | null>(null);
  const [breadcrumbs, setBreadcrumbs] = useState<FloorplanPosition[]>([]);
  const [isDeadReckoning, setIsDeadReckoning] = useState(false);
  const [denialShownOverride, setDenialMessageShown] = useState<boolean | null>(null);
  const denialMessageShown = denialShownOverride ?? mountPermission === "denied";

  const watchIdRef = useRef<number | null>(null);
  const lastGpsTimeRef = useRef(0);
  const stepCountRef = useRef(0);
  const lastAccelRef = useRef(0);
  const lastPositionRef = useRef<FloorplanPosition | null>(null);

  // Build transform for the current floor
  const transformRef = useRef<ReturnType<typeof buildGeoToFloorplanTransform> | null>(null);
  useEffect(() => {
    const cal = calibrations.find(c => c.floor === currentFloor);
    transformRef.current = cal ? buildGeoToFloorplanTransform(cal) : null;
  }, [calibrations, currentFloor]);

  // Check if geolocation is available and previous denial
  useEffect(() => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      return;
    }

    // Query actual permission state if available
    if ("permissions" in navigator) {
      navigator.permissions.query({ name: "geolocation" }).then(result => {
        if (result.state === "denied") {
          setPermissionState("denied");
        } else if (result.state === "granted") {
          setPermissionState("granted");
        }
        result.addEventListener("change", () => {
          setPermissionState(result.state === "denied" ? "denied" : result.state === "granted" ? "granted" : "prompt");
        });
      }).catch(() => { /* permissions API not supported */ });
    }
  }, []);

  // Add breadcrumb (deduplicates close positions)
  const addBreadcrumb = useCallback((pos: FloorplanPosition) => {
    setBreadcrumbs(prev => {
      const last = prev[prev.length - 1];
      if (last && Math.hypot(last.x - pos.x, last.y - pos.y) < 0.005) {
        return prev; // Too close to last breadcrumb
      }
      const next = [...prev, pos];
      return next.length > BREADCRUMB_MAX ? next.slice(-BREADCRUMB_MAX) : next;
    });
  }, []);

  // Handle GPS position update
  const handlePosition = useCallback((position: GeolocationPosition) => {
    const { latitude, longitude, accuracy } = position.coords;
    lastGpsTimeRef.current = Date.now();
    setIsDeadReckoning(false);
    setGpsPosition({ lat: latitude, lng: longitude, accuracy });

    if (!transformRef.current) return;
    const fpPos = transformRef.current(latitude, longitude);
    if (!fpPos) return;

    setFloorplanPosition(fpPos);
    lastPositionRef.current = fpPos;
    addBreadcrumb(fpPos);
  }, [addBreadcrumb]);

  // Handle GPS error
  const handlePositionError = useCallback((error: GeolocationPositionError) => {
    if (error.code === error.PERMISSION_DENIED) {
      setPermissionState("denied");
      setIsTracking(false);
      try { localStorage.setItem(DENIAL_STORAGE_KEY, "true"); } catch { /* */ }
    }
    // For other errors (position unavailable, timeout), switch to dead reckoning
    setIsDeadReckoning(true);
  }, []);

  // DeviceMotion step detection for dead reckoning
  useEffect(() => {
    if (!isTracking || typeof window === "undefined") return;

    const handleMotion = (e: DeviceMotionEvent) => {
      const accel = e.accelerationIncludingGravity;
      if (!accel || accel.y == null) return;

      const mag = Math.sqrt((accel.x || 0) ** 2 + (accel.y || 0) ** 2 + (accel.z || 0) ** 2);
      const delta = Math.abs(mag - lastAccelRef.current);
      lastAccelRef.current = mag;

      // Only count steps when GPS is stale
      if (Date.now() - lastGpsTimeRef.current < GPS_STALE_MS) return;

      if (delta > STEP_ACCEL_THRESHOLD) {
        stepCountRef.current++;
        setIsDeadReckoning(true);

        // Estimate displacement in floorplan space
        // This is very rough — one step ≈ 0.7m, and the floorplan
        // scale depends on calibration. We assume the building is ~100m
        // across, so one step ≈ 0.007 in normalized space.
        const stepInFP = STEP_LENGTH_M / 100; // rough scale
        const last = lastPositionRef.current;
        if (last) {
          // Move toward the bearing of the last two breadcrumbs
          const prevCrumbs = breadcrumbs.slice(-2);
          let dx = 0, dy = stepInFP;
          if (prevCrumbs.length >= 2) {
            const [a, b] = prevCrumbs;
            const bearing = Math.atan2(b.x - a.x, b.y - a.y);
            dx = Math.sin(bearing) * stepInFP;
            dy = Math.cos(bearing) * stepInFP;
          }

          const newPos: FloorplanPosition = {
            x: Math.max(0, Math.min(1, last.x + dx)),
            y: Math.max(0, Math.min(1, last.y + dy)),
            floor: last.floor,
          };
          setFloorplanPosition(newPos);
          lastPositionRef.current = newPos;
          addBreadcrumb(newPos);
        }
      }
    };

    window.addEventListener("devicemotion", handleMotion);
    return () => window.removeEventListener("devicemotion", handleMotion);
  }, [isTracking, breadcrumbs, addBreadcrumb]);

  // Start GPS tracking
  const requestTracking = useCallback(() => {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
      setPermissionState("unavailable");
      return;
    }

    // Don't re-prompt if already denied
    if (permissionState === "denied") {
      if (!denialMessageShown) {
        setDenialMessageShown(true);
      }
      return;
    }

    setIsTracking(true);

    watchIdRef.current = navigator.geolocation.watchPosition(
      handlePosition,
      handlePositionError,
      {
        enableHighAccuracy: true,
        maximumAge: 5_000,
        timeout: 10_000,
      },
    );
  }, [permissionState, denialMessageShown, handlePosition, handlePositionError]);

  // Stop tracking
  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setIsTracking(false);
    setIsDeadReckoning(false);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  return {
    floorplanPosition,
    gpsPosition,
    breadcrumbs,
    isTracking,
    permissionState,
    isDeadReckoning,
    denialMessageShown,
    requestTracking,
    stopTracking,
  };
}

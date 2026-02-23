/**
 * =============================================================================
 * GEO TRANSFORM — GPS coordinates ↔ floorplan positions
 * =============================================================================
 *
 * Maps GPS lat/lng to floorplan (x, y) in 0-1 normalized space using an
 * affine transformation derived from two calibration points per floor.
 *
 * Calibration: an admin marks two real-world GPS positions on the floorplan,
 * giving us two (lat, lng) → (fpX, fpY) correspondences. From these we
 * compute a simple linear mapping (scale + translate, no rotation).
 *
 * If calibration data is unavailable, the transform returns null so the
 * caller can fall back gracefully (e.g., hide the blue dot).
 */

export interface CalibrationPoint {
  lat: number;
  lng: number;
  fpX: number; // 0-1 normalized floorplan X
  fpY: number; // 0-1 normalized floorplan Y
}

export interface FloorCalibration {
  floor: string;
  p1: CalibrationPoint;
  p2: CalibrationPoint;
}

export interface FloorplanPosition {
  x: number; // 0-1 normalized
  y: number; // 0-1 normalized
  floor: string;
}

/**
 * Compute an affine transform (scale + translate) from two calibration points.
 * Returns a function that maps (lat, lng) → (fpX, fpY).
 */
export function buildGeoToFloorplanTransform(
  cal: FloorCalibration,
): (lat: number, lng: number) => FloorplanPosition | null {
  const dLat = cal.p2.lat - cal.p1.lat;
  const dLng = cal.p2.lng - cal.p1.lng;

  if (Math.abs(dLat) < 1e-10 && Math.abs(dLng) < 1e-10) {
    return () => null; // Degenerate calibration
  }

  const dFpX = cal.p2.fpX - cal.p1.fpX;
  const dFpY = cal.p2.fpY - cal.p1.fpY;

  // Scale factors
  const sX = Math.abs(dLng) > 1e-10 ? dFpX / dLng : 0;
  const sY = Math.abs(dLat) > 1e-10 ? dFpY / dLat : 0;

  // Offsets
  const oX = cal.p1.fpX - sX * cal.p1.lng;
  const oY = cal.p1.fpY - sY * cal.p1.lat;

  return (lat: number, lng: number): FloorplanPosition | null => {
    const x = sX * lng + oX;
    const y = sY * lat + oY;

    // Reject positions wildly outside the floorplan
    if (x < -0.2 || x > 1.2 || y < -0.2 || y > 1.2) return null;

    return {
      x: Math.max(0, Math.min(1, x)),
      y: Math.max(0, Math.min(1, y)),
      floor: cal.floor,
    };
  };
}

/**
 * Haversine distance between two GPS points, in meters.
 */
export function haversineDistanceM(
  lat1: number, lng1: number,
  lat2: number, lng2: number,
): number {
  const R = 6_371_000; // Earth radius in meters
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Euclidean distance between two floorplan points (0-1 space).
 * Useful for step-count dead reckoning.
 */
export function floorplanDistance(
  x1: number, y1: number,
  x2: number, y2: number,
): number {
  return Math.hypot(x2 - x1, y2 - y1);
}

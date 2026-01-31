/**
 * Indoor Positioning System
 * Handles visitor position tracking via GPS, QR codes, and estimation
 */

import type {
  VisitorPosition,
  MapPoint,
  LocationAnchor,
  MuseumLayout,
  StopMapPosition,
} from "./types";

/**
 * Position storage key
 */
const POSITION_STORAGE_KEY = "museum-visitor-position";

/**
 * Default position (center of map)
 */
const DEFAULT_POSITION: VisitorPosition = {
  position: { x: 50, y: 50 },
  floor: "1",
  confidence: 0.1,
  source: "estimated",
  updatedAt: Date.now(),
};

/**
 * Get saved position from storage
 */
export function getSavedPosition(): VisitorPosition | null {
  if (typeof window === "undefined") return null;
  
  try {
    const saved = localStorage.getItem(POSITION_STORAGE_KEY);
    if (saved) {
      const position = JSON.parse(saved) as VisitorPosition;
      // Position is stale after 30 minutes
      if (Date.now() - position.updatedAt < 30 * 60 * 1000) {
        return position;
      }
    }
  } catch {
    // Ignore errors
  }
  
  return null;
}

/**
 * Save position to storage
 */
export function savePosition(position: VisitorPosition): void {
  if (typeof window === "undefined") return;
  
  try {
    localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(position));
  } catch {
    // Ignore errors
  }
}

/**
 * Update position from QR code scan
 */
export function updatePositionFromQR(
  qrCode: string,
  layout: MuseumLayout
): VisitorPosition | null {
  // Find the anchor matching this QR code
  for (const floor of layout.floors) {
    for (const anchor of floor.anchors) {
      if (anchor.qrCode === qrCode) {
        const position: VisitorPosition = {
          position: anchor.position,
          floor: floor.id,
          confidence: 0.95, // High confidence from QR scan
          source: "qr-scan",
          updatedAt: Date.now(),
        };
        savePosition(position);
        return position;
      }
    }
  }
  
  return null;
}

/**
 * Update position from manual selection on map
 */
export function updatePositionManual(
  point: MapPoint,
  floor: string
): VisitorPosition {
  const position: VisitorPosition = {
    position: point,
    floor,
    confidence: 0.8, // Good confidence from manual selection
    source: "manual",
    updatedAt: Date.now(),
  };
  savePosition(position);
  return position;
}

/**
 * Estimate position based on current stop
 */
export function estimatePositionFromStop(
  stop: StopMapPosition
): VisitorPosition {
  const position: VisitorPosition = {
    position: stop.position,
    floor: stop.floor,
    confidence: 0.6, // Moderate confidence - assuming user is at stop
    source: "estimated",
    updatedAt: Date.now(),
  };
  savePosition(position);
  return position;
}

/**
 * Get initial position (from storage, GPS, or default)
 */
export function getInitialPosition(
  layout?: MuseumLayout,
  currentStop?: StopMapPosition
): VisitorPosition {
  // Try saved position first
  const saved = getSavedPosition();
  if (saved && saved.confidence > 0.5) {
    return saved;
  }
  
  // Estimate from current stop
  if (currentStop) {
    return estimatePositionFromStop(currentStop);
  }
  
  // Use layout's default floor
  if (layout) {
    return {
      ...DEFAULT_POSITION,
      floor: layout.defaultFloor,
      updatedAt: Date.now(),
    };
  }
  
  return {
    ...DEFAULT_POSITION,
    updatedAt: Date.now(),
  };
}

/**
 * Calculate if position needs update (confidence decay)
 */
export function positionNeedsUpdate(position: VisitorPosition): boolean {
  // Decay confidence over time
  const ageMinutes = (Date.now() - position.updatedAt) / (1000 * 60);
  const decayedConfidence = position.confidence * Math.exp(-ageMinutes / 10);
  
  return decayedConfidence < 0.3;
}

/**
 * Find nearest anchor to a point
 */
export function findNearestAnchor(
  point: MapPoint,
  floor: string,
  layout: MuseumLayout
): LocationAnchor | null {
  const floorData = layout.floors.find((f) => f.id === floor);
  if (!floorData) return null;
  
  let nearest: LocationAnchor | null = null;
  let nearestDistance = Infinity;
  
  for (const anchor of floorData.anchors) {
    const dx = anchor.position.x - point.x;
    const dy = anchor.position.y - point.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearest = anchor;
    }
  }
  
  return nearest;
}

/**
 * Parse QR code to extract location data
 * Format: museum:floor:x:y or museum:anchor-id
 */
export function parseLocationQR(qrCode: string): {
  museumId?: string;
  floor?: string;
  position?: MapPoint;
  anchorId?: string;
} | null {
  try {
    // Format: museum:floor:x:y
    const parts = qrCode.split(":");
    
    if (parts.length === 4) {
      return {
        museumId: parts[0],
        floor: parts[1],
        position: {
          x: parseFloat(parts[2]),
          y: parseFloat(parts[3]),
        },
      };
    }
    
    // Format: museum:anchor-id
    if (parts.length === 2) {
      return {
        museumId: parts[0],
        anchorId: parts[1],
      };
    }
    
    return null;
  } catch {
    return null;
  }
}

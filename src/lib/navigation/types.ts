/**
 * Museum Navigation Types
 * Types for indoor positioning, mapping, and wayfinding
 */

import type { Language } from "../i18n/languages";

/**
 * A point in 2D space (museum coordinates)
 * x and y are percentages (0-100) of the floor map dimensions
 */
export interface MapPoint {
  x: number;
  y: number;
}

/**
 * A location anchor (QR code or beacon)
 */
export interface LocationAnchor {
  id: string;
  /** Human-readable name */
  name: string;
  /** Position on the map */
  position: MapPoint;
  /** Floor this anchor is on */
  floor: string;
  /** QR code value (if QR-based) */
  qrCode?: string;
  /** Beacon ID (if beacon-based) */
  beaconId?: string;
}

/**
 * A floor in the museum
 */
export interface MuseumFloor {
  id: string;
  name: string;
  /** Floor number (0 = ground, negative = basement) */
  level: number;
  /** SVG map of the floor (inline SVG or URL) */
  mapSvg?: string;
  /** Map image URL (fallback if no SVG) */
  mapImageUrl?: string;
  /** Width of the map in display units */
  width: number;
  /** Height of the map in display units */
  height: number;
  /** Location anchors on this floor */
  anchors: LocationAnchor[];
}

/**
 * A navigation waypoint (point along a route)
 */
export interface Waypoint {
  position: MapPoint;
  floor: string;
  /** Optional label */
  label?: string;
  /** Direction change at this point */
  direction?: "straight" | "left" | "right" | "up" | "down" | "turn-around";
  /** Distance from previous waypoint in meters */
  distanceFromPrevious?: number;
}

/**
 * A route between two stops
 */
export interface NavigationRoute {
  /** Starting point */
  from: MapPoint;
  fromFloor: string;
  /** Ending point */
  to: MapPoint;
  toFloor: string;
  /** Waypoints along the route */
  waypoints: Waypoint[];
  /** Total distance in meters */
  totalDistance: number;
  /** Estimated walking time in seconds */
  estimatedWalkingTime: number;
  /** Spoken directions */
  spokenDirections: Record<Language, string>;
}

/**
 * Current visitor position
 */
export interface VisitorPosition {
  /** Current position on map */
  position: MapPoint;
  /** Current floor */
  floor: string;
  /** Confidence level (0-1) */
  confidence: number;
  /** How position was determined */
  source: "gps" | "qr-scan" | "beacon" | "manual" | "estimated";
  /** Last updated timestamp */
  updatedAt: number;
}

/**
 * Museum layout data
 */
export interface MuseumLayout {
  museumId: string;
  museumName: string;
  /** All floors in the museum */
  floors: MuseumFloor[];
  /** Default floor to show */
  defaultFloor: string;
  /** Pre-computed routes between common points */
  routes?: Map<string, NavigationRoute>;
}

/**
 * Navigation instruction for spoken directions
 */
export interface NavigationInstruction {
  /** Type of instruction */
  type: "start" | "turn" | "continue" | "stairs" | "elevator" | "arrive" | "landmark";
  /** Direction if applicable */
  direction?: "left" | "right" | "straight" | "up" | "down";
  /** Distance in meters */
  distance?: number;
  /** Landmark to reference */
  landmark?: string;
  /** Floor change info */
  floorChange?: {
    from: string;
    to: string;
    method: "stairs" | "elevator" | "escalator";
  };
}

/**
 * Stop position on map
 */
export interface StopMapPosition {
  stopId: string;
  stopTitle: string;
  position: MapPoint;
  floor: string;
  /** Section/gallery name */
  section?: string;
}

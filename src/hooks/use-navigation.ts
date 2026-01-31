/**
 * useNavigation Hook
 * Manages museum indoor navigation, positioning, and wayfinding
 */

import { useState, useCallback, useEffect, useMemo } from "react";
import type { Language } from "@/lib/i18n/languages";
import type { VisitPlan, VisitPlanStop } from "@/types/tour";
import {
  type MuseumLayout,
  type VisitorPosition,
  type StopMapPosition,
  type Waypoint,
  getMuseumLayout,
  generateSchematicLayout,
  estimateStopPositions,
  getInitialPosition,
  updatePositionManual,
  updatePositionFromQR,
  estimatePositionFromStop,
  generateWalkingDirections,
  generateContextualDirections,
  calculateDistance,
} from "@/lib/navigation";

export interface UseNavigationOptions {
  visitPlan: VisitPlan | null;
  currentStopIndex: number;
  language?: Language;
  onDirectionsGenerated?: (directions: string) => void;
}

export interface UseNavigationReturn {
  /** Museum layout with floor plans */
  layout: MuseumLayout | null;
  /** Current visitor position */
  position: VisitorPosition | null;
  /** All stop positions on map */
  stopPositions: StopMapPosition[];
  /** Current stop position */
  currentStopPosition: StopMapPosition | null;
  /** Next stop position */
  nextStopPosition: StopMapPosition | null;
  /** Currently selected floor */
  currentFloor: string;
  /** Available floors */
  floors: Array<{ id: string; name: string; level: number }>;
  /** Whether navigation is ready */
  isReady: boolean;
  /** Walking directions to next stop */
  directionsToNext: string;
  /** Update position from QR scan */
  updateFromQR: (qrCode: string) => boolean;
  /** Update position manually (tap on map) */
  updateManually: (x: number, y: number, floor: string) => void;
  /** Center on current stop */
  centerOnCurrentStop: () => void;
  /** Change floor view */
  setCurrentFloor: (floor: string) => void;
  /** Get directions spoken */
  speakDirections: () => string;
}

export function useNavigation({
  visitPlan,
  currentStopIndex,
  language = "en",
  onDirectionsGenerated,
}: UseNavigationOptions): UseNavigationReturn {
  // State
  const [layout, setLayout] = useState<MuseumLayout | null>(null);
  const [position, setPosition] = useState<VisitorPosition | null>(null);
  const [currentFloor, setCurrentFloor] = useState<string>("1");
  
  // Load layout when visit plan changes
  useEffect(() => {
    if (!visitPlan) {
      setLayout(null);
      return;
    }
    
    // Try to get predefined layout
    let museumLayout = getMuseumLayout(visitPlan.museumId);
    
    // Generate schematic if no predefined layout
    if (!museumLayout) {
      // Extract sections from stops
      const sections = visitPlan.stops.map((stop) => ({
        name: stop.sectionHint.split("•")[0].trim(),
        floor: extractFloor(stop.sectionHint),
      }));
      
      // Remove duplicates
      const uniqueSections = Array.from(
        new Map(sections.map((s) => [s.name, s])).values()
      );
      
      museumLayout = generateSchematicLayout(
        visitPlan.museumId,
        visitPlan.museumName,
        uniqueSections
      );
    }
    
    setLayout(museumLayout);
    setCurrentFloor(museumLayout.defaultFloor);
  }, [visitPlan]);
  
  // Calculate stop positions
  const stopPositions = useMemo((): StopMapPosition[] => {
    if (!layout || !visitPlan) return [];
    
    return estimateStopPositions(
      layout,
      visitPlan.stops.map((s) => ({
        id: s.id,
        title: s.title,
        sectionHint: s.sectionHint,
      }))
    );
  }, [layout, visitPlan]);
  
  // Current and next stop positions
  const currentStopPosition = useMemo(() => {
    return stopPositions[currentStopIndex] || null;
  }, [stopPositions, currentStopIndex]);
  
  const nextStopPosition = useMemo(() => {
    return stopPositions[currentStopIndex + 1] || null;
  }, [stopPositions, currentStopIndex]);
  
  // Initialize position
  useEffect(() => {
    if (layout && currentStopPosition) {
      const initialPos = getInitialPosition(layout, currentStopPosition);
      setPosition(initialPos);
    }
  }, [layout, currentStopPosition]);
  
  // Update position when stop changes (estimate user is at current stop)
  useEffect(() => {
    if (currentStopPosition) {
      const newPosition = estimatePositionFromStop(currentStopPosition);
      setPosition(newPosition);
      // Also switch floor view to current stop's floor
      setCurrentFloor(currentStopPosition.floor);
    }
  }, [currentStopPosition]);
  
  // Generate walking directions
  const directionsToNext = useMemo((): string => {
    if (!position || !nextStopPosition) return "";
    
    // Get waypoints (for now, empty - could be enhanced with pathfinding)
    const waypoints: Waypoint[] = [];
    
    // If on same floor, just generate simple directions
    if (position.floor === nextStopPosition.floor) {
      return generateWalkingDirections(
        position.position,
        position.floor,
        nextStopPosition,
        waypoints,
        language
      );
    }
    
    // Cross-floor navigation
    return generateContextualDirections(
      currentStopPosition?.section || "",
      nextStopPosition.section || "",
      position.floor,
      nextStopPosition.floor,
      language
    );
  }, [position, nextStopPosition, currentStopPosition, language]);
  
  // Notify when directions change
  useEffect(() => {
    if (directionsToNext && onDirectionsGenerated) {
      onDirectionsGenerated(directionsToNext);
    }
  }, [directionsToNext, onDirectionsGenerated]);
  
  // Update from QR scan
  const updateFromQR = useCallback((qrCode: string): boolean => {
    if (!layout) return false;
    
    const newPosition = updatePositionFromQR(qrCode, layout);
    if (newPosition) {
      setPosition(newPosition);
      setCurrentFloor(newPosition.floor);
      return true;
    }
    return false;
  }, [layout]);
  
  // Update manually
  const updateManually = useCallback((x: number, y: number, floor: string) => {
    const newPosition = updatePositionManual({ x, y }, floor);
    setPosition(newPosition);
  }, []);
  
  // Center on current stop
  const centerOnCurrentStop = useCallback(() => {
    if (currentStopPosition) {
      setCurrentFloor(currentStopPosition.floor);
    }
  }, [currentStopPosition]);
  
  // Get directions for speaking
  const speakDirections = useCallback((): string => {
    return directionsToNext;
  }, [directionsToNext]);
  
  // Available floors
  const floors = useMemo(() => {
    if (!layout) return [];
    return layout.floors.map((f) => ({
      id: f.id,
      name: f.name,
      level: f.level,
    }));
  }, [layout]);
  
  return {
    layout,
    position,
    stopPositions,
    currentStopPosition,
    nextStopPosition,
    currentFloor,
    floors,
    isReady: !!layout && !!position,
    directionsToNext,
    updateFromQR,
    updateManually,
    centerOnCurrentStop,
    setCurrentFloor,
    speakDirections,
  };
}

/**
 * Extract floor from section hint
 */
function extractFloor(sectionHint: string): string | undefined {
  const floorMatch = sectionHint.match(/(?:Floor|Level|קומה)\s*(\d+|[A-Z]+)/i);
  return floorMatch ? floorMatch[1] : undefined;
}

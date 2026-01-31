"use client";

import React, { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Map,
  MapPin,
  Navigation2,
  ChevronUp,
  ChevronDown,
  Locate,
  X,
  QrCode,
  Volume2,
  Footprints,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  MuseumLayout,
  VisitorPosition,
  StopMapPosition,
  MuseumFloor,
} from "@/lib/navigation/types";

interface MuseumMapProps {
  /** Museum layout with floor plans */
  layout: MuseumLayout | null;
  /** Current visitor position */
  position: VisitorPosition | null;
  /** All stop positions */
  stopPositions: StopMapPosition[];
  /** Current stop index */
  currentStopIndex: number;
  /** Currently selected floor */
  currentFloor: string;
  /** Available floors */
  floors: Array<{ id: string; name: string; level: number }>;
  /** Walking directions text */
  directionsText?: string;
  /** Whether map is in full screen mode */
  isFullScreen?: boolean;
  /** Callback when floor changes */
  onFloorChange: (floor: string) => void;
  /** Callback when user taps on map */
  onMapTap?: (x: number, y: number, floor: string) => void;
  /** Callback to center on current stop */
  onCenterCurrent?: () => void;
  /** Callback to speak directions */
  onSpeakDirections?: () => void;
  /** Callback to close full screen */
  onClose?: () => void;
  /** Language for labels */
  language?: "en" | "es" | "he";
}

/**
 * Interactive Museum Map Component
 * Displays floor plan, stops, position, and routes
 */
export function MuseumMap({
  layout,
  position,
  stopPositions,
  currentStopIndex,
  currentFloor,
  floors,
  directionsText,
  isFullScreen = false,
  onFloorChange,
  onMapTap,
  onCenterCurrent,
  onSpeakDirections,
  onClose,
  language = "en",
}: MuseumMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [showDirections, setShowDirections] = useState(false);
  
  // Get current floor data
  const currentFloorData = layout?.floors.find((f) => f.id === currentFloor);
  
  // Get stops on current floor
  const stopsOnFloor = stopPositions.filter((s) => s.floor === currentFloor);
  
  // Current and next stops
  const currentStop = stopPositions[currentStopIndex];
  const nextStop = stopPositions[currentStopIndex + 1];
  
  // Handle map click/tap
  const handleMapClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!mapRef.current || !onMapTap) return;
    
    const rect = mapRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    
    onMapTap(x, y, currentFloor);
  }, [currentFloor, onMapTap]);
  
  // Center on current stop when it changes
  useEffect(() => {
    if (currentStop && currentStop.floor === currentFloor) {
      // Center the view on current stop
      setOffset({
        x: 50 - currentStop.position.x,
        y: 50 - currentStop.position.y,
      });
    }
  }, [currentStop, currentFloor]);
  
  // Translations
  const t = {
    en: {
      map: "Map",
      yourLocation: "Your location",
      currentStop: "Current stop",
      nextStop: "Next stop",
      directions: "Directions",
      speakDirections: "Speak directions",
      floor: "Floor",
      centerOnMe: "Center on me",
      scanQR: "Scan QR for exact location",
    },
    es: {
      map: "Mapa",
      yourLocation: "Tu ubicación",
      currentStop: "Parada actual",
      nextStop: "Próxima parada",
      directions: "Direcciones",
      speakDirections: "Hablar direcciones",
      floor: "Piso",
      centerOnMe: "Centrar en mí",
      scanQR: "Escanea QR para ubicación exacta",
    },
    he: {
      map: "מפה",
      yourLocation: "המיקום שלך",
      currentStop: "תחנה נוכחית",
      nextStop: "התחנה הבאה",
      directions: "הוראות",
      speakDirections: "הקרא הנחיות",
      floor: "קומה",
      centerOnMe: "מרכז עליי",
      scanQR: "סרוק QR למיקום מדויק",
    },
  }[language];
  
  if (!layout) {
    return (
      <div className="flex items-center justify-center h-48 bg-muted/30 rounded-xl">
        <div className="text-center text-muted-foreground">
          <Map className="w-8 h-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm">Map loading...</p>
        </div>
      </div>
    );
  }
  
  const mapContent = (
    <>
      {/* Floor selector */}
      <div className="absolute top-3 left-3 z-10 flex flex-col gap-1">
        {floors
          .slice()
          .sort((a, b) => b.level - a.level)
          .map((floor) => (
            <button
              key={floor.id}
              onClick={() => onFloorChange(floor.id)}
              className={`
                px-3 py-1.5 text-xs font-medium rounded-lg transition-all
                ${currentFloor === floor.id
                  ? "bg-[var(--terracotta)] text-white shadow-lg"
                  : "bg-white/90 text-foreground hover:bg-white shadow"
                }
              `}
            >
              {floor.name}
            </button>
          ))}
      </div>
      
      {/* Map area */}
      <div
        ref={mapRef}
        className="relative w-full h-full overflow-hidden cursor-grab active:cursor-grabbing"
        onClick={handleMapClick}
        style={{
          transform: `scale(${scale}) translate(${offset.x}px, ${offset.y}px)`,
        }}
      >
        {/* Floor background */}
        <div className="absolute inset-0 bg-gradient-to-br from-stone-100 to-stone-200 rounded-lg">
          {/* Grid pattern */}
          <svg className="absolute inset-0 w-full h-full opacity-20">
            <defs>
              <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
                <path d="M 10 0 L 0 0 0 10" fill="none" stroke="currentColor" strokeWidth="0.5" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
          </svg>
          
          {/* Section labels from anchors */}
          {currentFloorData?.anchors.map((anchor) => (
            <div
              key={anchor.id}
              className="absolute transform -translate-x-1/2 -translate-y-1/2 pointer-events-none"
              style={{
                left: `${anchor.position.x}%`,
                top: `${anchor.position.y}%`,
              }}
            >
              <div className="px-2 py-1 bg-white/80 rounded text-[10px] font-medium text-stone-600 whitespace-nowrap shadow-sm">
                {anchor.name}
              </div>
            </div>
          ))}
        </div>
        
        {/* Route line between current and next stop */}
        {currentStop && nextStop && currentStop.floor === currentFloor && nextStop.floor === currentFloor && (
          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            <defs>
              <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                <polygon points="0 0, 10 3.5, 0 7" fill="var(--terracotta)" />
              </marker>
            </defs>
            <motion.line
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.8 }}
              x1={`${currentStop.position.x}%`}
              y1={`${currentStop.position.y}%`}
              x2={`${nextStop.position.x}%`}
              y2={`${nextStop.position.y}%`}
              stroke="var(--terracotta)"
              strokeWidth="3"
              strokeDasharray="8 4"
              markerEnd="url(#arrowhead)"
              opacity="0.8"
            />
          </svg>
        )}
        
        {/* Stop markers */}
        {stopsOnFloor.map((stop, idx) => {
          const stopIndex = stopPositions.indexOf(stop);
          const isCurrent = stopIndex === currentStopIndex;
          const isNext = stopIndex === currentStopIndex + 1;
          const isPast = stopIndex < currentStopIndex;
          const isFuture = stopIndex > currentStopIndex + 1;
          
          return (
            <motion.div
              key={stop.stopId}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="absolute transform -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${stop.position.x}%`,
                top: `${stop.position.y}%`,
                zIndex: isCurrent ? 30 : isNext ? 20 : 10,
              }}
            >
              {/* Stop marker */}
              <div
                className={`
                  relative flex items-center justify-center rounded-full transition-all
                  ${isCurrent
                    ? "w-10 h-10 bg-[var(--terracotta)] text-white shadow-lg ring-4 ring-[var(--terracotta)]/30"
                    : isNext
                    ? "w-8 h-8 bg-[var(--sage)] text-white shadow-md ring-2 ring-[var(--sage)]/30"
                    : isPast
                    ? "w-6 h-6 bg-stone-400 text-white shadow"
                    : "w-6 h-6 bg-white text-stone-600 shadow border border-stone-200"
                  }
                `}
              >
                <span className="text-xs font-bold">{stopIndex + 1}</span>
                
                {/* Pulse animation for current stop */}
                {isCurrent && (
                  <motion.div
                    animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }}
                    transition={{ duration: 2, repeat: Infinity }}
                    className="absolute inset-0 rounded-full bg-[var(--terracotta)]"
                  />
                )}
              </div>
              
              {/* Stop label */}
              {(isCurrent || isNext) && (
                <div
                  className={`
                    absolute top-full left-1/2 transform -translate-x-1/2 mt-1
                    px-2 py-0.5 rounded text-[10px] font-medium whitespace-nowrap
                    ${isCurrent ? "bg-[var(--terracotta)] text-white" : "bg-[var(--sage)] text-white"}
                  `}
                >
                  {stop.stopTitle.length > 20 ? stop.stopTitle.substring(0, 18) + "..." : stop.stopTitle}
                </div>
              )}
            </motion.div>
          );
        })}
        
        {/* Current position marker */}
        {position && position.floor === currentFloor && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="absolute transform -translate-x-1/2 -translate-y-1/2 z-40"
            style={{
              left: `${position.position.x}%`,
              top: `${position.position.y}%`,
            }}
          >
            <div className="relative">
              {/* Position accuracy ring */}
              <motion.div
                animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.1, 0.3] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="absolute inset-0 w-12 h-12 -m-3 rounded-full bg-blue-500/30"
              />
              
              {/* Position dot */}
              <div className="w-6 h-6 rounded-full bg-blue-500 border-3 border-white shadow-lg flex items-center justify-center">
                <Navigation2 className="w-3 h-3 text-white" />
              </div>
            </div>
          </motion.div>
        )}
      </div>
      
      {/* Bottom controls */}
      <div className="absolute bottom-3 left-3 right-3 z-10 flex items-center justify-between gap-2">
        {/* Center on me button */}
        <Button
          size="sm"
          variant="secondary"
          className="bg-white/90 shadow"
          onClick={onCenterCurrent}
        >
          <Locate className="w-4 h-4 mr-1" />
          {t.centerOnMe}
        </Button>
        
        {/* Speak directions button */}
        {directionsText && (
          <Button
            size="sm"
            className="bg-[var(--terracotta)] text-white shadow"
            onClick={() => {
              setShowDirections(!showDirections);
              if (onSpeakDirections) onSpeakDirections();
            }}
          >
            <Volume2 className="w-4 h-4 mr-1" />
            {t.speakDirections}
          </Button>
        )}
      </div>
      
      {/* Directions panel */}
      <AnimatePresence>
        {showDirections && directionsText && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="absolute bottom-16 left-3 right-3 z-20 bg-white rounded-xl shadow-lg p-4"
          >
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-full bg-[var(--terracotta)]/10">
                <Footprints className="w-5 h-5 text-[var(--terracotta)]" />
              </div>
              <div className="flex-1">
                <h4 className="font-medium text-sm text-foreground mb-1">
                  {t.directions}
                </h4>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {directionsText}
                </p>
              </div>
              <button
                onClick={() => setShowDirections(false)}
                className="p-1 rounded-full hover:bg-muted"
              >
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Position confidence indicator */}
      {position && position.confidence < 0.5 && (
        <div className="absolute top-3 right-3 z-10">
          <button
            className="flex items-center gap-2 px-3 py-1.5 bg-amber-100 text-amber-800 rounded-lg text-xs font-medium shadow"
          >
            <QrCode className="w-4 h-4" />
            {t.scanQR}
          </button>
        </div>
      )}
    </>
  );
  
  // Compact view (for inline display)
  if (!isFullScreen) {
    return (
      <div className="relative h-48 rounded-xl overflow-hidden border border-border bg-stone-50">
        {mapContent}
      </div>
    );
  }
  
  // Full screen view
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-background"
    >
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 z-20 p-4 bg-gradient-to-b from-background to-transparent">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-medium">{t.map}</h2>
          <Button size="icon" variant="ghost" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>
      </div>
      
      {/* Map */}
      <div className="absolute inset-0 pt-16 pb-4">
        {mapContent}
      </div>
      
      {/* Legend */}
      <div className="absolute bottom-20 left-4 z-10 bg-white/90 backdrop-blur rounded-xl p-3 shadow-lg">
        <div className="space-y-2 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full bg-blue-500 flex items-center justify-center">
              <Navigation2 className="w-2 h-2 text-white" />
            </div>
            <span>{t.yourLocation}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full bg-[var(--terracotta)]" />
            <span>{t.currentStop}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded-full bg-[var(--sage)]" />
            <span>{t.nextStop}</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

/**
 * Compact map button for action bar
 */
export function MapButton({
  onClick,
  hasNextStop,
  language = "en",
}: {
  onClick: () => void;
  hasNextStop: boolean;
  language?: "en" | "es" | "he";
}) {
  const label = {
    en: "Map",
    es: "Mapa",
    he: "מפה",
  }[language];
  
  return (
    <Button
      size="sm"
      variant="ghost"
      className="relative flex flex-col items-center gap-0.5 h-auto py-2"
      onClick={onClick}
    >
      <Map className="w-5 h-5" />
      <span className="text-[10px]">{label}</span>
      
      {/* Indicator dot when navigation is available */}
      {hasNextStop && (
        <motion.div
          animate={{ scale: [1, 1.2, 1] }}
          transition={{ duration: 1.5, repeat: Infinity }}
          className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[var(--sage)]"
        />
      )}
    </Button>
  );
}

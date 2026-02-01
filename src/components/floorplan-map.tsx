"use client";

/**
 * =============================================================================
 * FLOORPLAN MAP v1
 * =============================================================================
 * 
 * Image-based floorplan with stop pins.
 * 
 * FEATURES:
 * - Display uploaded floorplan images per floor
 * - Show pins for stops at x/y coordinates
 * - Floor selector (if multiple floors)
 * - Zoom/pan support
 * - Current stop highlighted
 * - Tap pin to see stop info
 * 
 * NO ROUTING: This version just shows pins, no pathfinding.
 */

import React, { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MapPin,
  Navigation,
  ChevronUp,
  ChevronDown,
  X,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Layers,
  CircleDot,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import Image from "next/image";

// =============================================================================
// TYPES
// =============================================================================

export interface FloorplanData {
  id: string;
  floor: string;
  floorLabel: string;
  floorOrder: number;
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
}

export interface StopPin {
  id: string;
  order: number;
  title: string;
  sectionHint: string;
  floor: string;
  pinX: number; // 0-1 normalized
  pinY: number; // 0-1 normalized
  isCurrentStop?: boolean;
  isVisited?: boolean;
  isUpcoming?: boolean;
}

export interface FloorplanMapProps {
  /** Available floorplans */
  floorplans: FloorplanData[];
  /** Stop pins to display */
  stops: StopPin[];
  /** Index of current stop */
  currentStopIndex: number;
  /** Whether to show in fullscreen mode */
  isFullScreen?: boolean;
  /** Initial floor to display */
  initialFloor?: string;
  /** Callback when stop pin is tapped */
  onStopTap?: (stopId: string, order: number) => void;
  /** Callback to close fullscreen */
  onClose?: () => void;
  /** Language */
  language?: "en" | "es" | "he";
}

// =============================================================================
// UI TEXT
// =============================================================================

const UI_TEXT = {
  en: {
    floor: "Floor",
    currentStop: "You are here",
    visited: "Visited",
    upcoming: "Upcoming",
    noFloorplan: "No floorplan available for this museum",
    tapToView: "Tap a pin to view stop details",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    close: "Close map",
  },
  es: {
    floor: "Piso",
    currentStop: "Estás aquí",
    visited: "Visitado",
    upcoming: "Próximo",
    noFloorplan: "No hay plano disponible para este museo",
    tapToView: "Toca un pin para ver detalles",
    zoomIn: "Acercar",
    zoomOut: "Alejar",
    close: "Cerrar mapa",
  },
  he: {
    floor: "קומה",
    currentStop: "אתה כאן",
    visited: "ביקרת",
    upcoming: "הבא",
    noFloorplan: "אין תוכנית קומה זמינה למוזיאון זה",
    tapToView: "הקש על סיכה לפרטים",
    zoomIn: "התקרב",
    zoomOut: "התרחק",
    close: "סגור מפה",
  },
};

// =============================================================================
// STOP PIN COMPONENT
// =============================================================================

interface PinProps {
  stop: StopPin;
  onTap?: () => void;
  scale: number;
}

function Pin({ stop, onTap, scale }: PinProps) {
  const pinSize = Math.max(24, 32 / scale); // Adjust pin size based on zoom
  
  // Determine pin style based on stop status
  const getPinStyle = () => {
    if (stop.isCurrentStop) {
      return {
        bg: "bg-[var(--terracotta)]",
        border: "border-white",
        shadow: "shadow-lg shadow-[var(--terracotta)]/50",
        pulse: true,
      };
    }
    if (stop.isVisited) {
      return {
        bg: "bg-muted",
        border: "border-muted-foreground/30",
        shadow: "",
        pulse: false,
      };
    }
    return {
      bg: "bg-[var(--sage)]",
      border: "border-white",
      shadow: "shadow-md",
      pulse: false,
    };
  };
  
  const style = getPinStyle();
  
  return (
    <motion.button
      initial={{ scale: 0 }}
      animate={{ scale: 1 }}
      exit={{ scale: 0 }}
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.95 }}
      onClick={onTap}
      className={cn(
        "absolute flex items-center justify-center rounded-full border-2 transition-colors",
        style.bg,
        style.border,
        style.shadow,
        "focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--terracotta)]"
      )}
      style={{
        left: `${stop.pinX * 100}%`,
        top: `${stop.pinY * 100}%`,
        width: pinSize,
        height: pinSize,
        transform: "translate(-50%, -50%)",
        zIndex: stop.isCurrentStop ? 20 : 10,
      }}
    >
      {/* Stop number */}
      <span className={cn(
        "text-xs font-bold",
        stop.isCurrentStop ? "text-white" : stop.isVisited ? "text-muted-foreground" : "text-white"
      )}>
        {stop.order}
      </span>
      
      {/* Pulse animation for current stop */}
      {style.pulse && (
        <motion.span
          className="absolute inset-0 rounded-full bg-[var(--terracotta)]"
          animate={{ scale: [1, 1.5, 1], opacity: [0.5, 0, 0.5] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      )}
    </motion.button>
  );
}

// =============================================================================
// FLOOR SELECTOR
// =============================================================================

interface FloorSelectorProps {
  floors: FloorplanData[];
  currentFloor: string;
  onFloorChange: (floor: string) => void;
  stopsPerFloor: Record<string, number>;
  language: "en" | "es" | "he";
}

function FloorSelector({ floors, currentFloor, onFloorChange, stopsPerFloor, language }: FloorSelectorProps) {
  const text = UI_TEXT[language];
  
  if (floors.length <= 1) return null;
  
  // Sort by floorOrder
  const sortedFloors = [...floors].sort((a, b) => a.floorOrder - b.floorOrder);
  
  return (
    <div className="absolute top-4 right-4 z-30 flex flex-col gap-1">
      {sortedFloors.map((floor) => (
        <Button
          key={floor.id}
          variant={currentFloor === floor.floor ? "default" : "outline"}
          size="sm"
          className={cn(
            "h-10 min-w-[60px] font-medium relative",
            currentFloor === floor.floor && "bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90"
          )}
          onClick={() => onFloorChange(floor.floor)}
        >
          {floor.floorLabel || `${text.floor} ${floor.floor}`}
          
          {/* Stop count badge */}
          {stopsPerFloor[floor.floor] > 0 && (
            <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-[var(--sage)] text-white text-xs flex items-center justify-center">
              {stopsPerFloor[floor.floor]}
            </span>
          )}
        </Button>
      ))}
    </div>
  );
}

// =============================================================================
// STOP INFO POPUP
// =============================================================================

interface StopInfoPopupProps {
  stop: StopPin;
  onClose: () => void;
  onNavigate?: () => void;
  language: "en" | "es" | "he";
}

function StopInfoPopup({ stop, onClose, onNavigate, language }: StopInfoPopupProps) {
  const text = UI_TEXT[language];
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="absolute bottom-4 left-4 right-4 z-40"
    >
      <Card className="bg-background/95 backdrop-blur-sm border-border">
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              {/* Stop badge */}
              <div className="flex items-center gap-2 mb-1">
                <span className={cn(
                  "inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold text-white",
                  stop.isCurrentStop ? "bg-[var(--terracotta)]" : stop.isVisited ? "bg-muted-foreground" : "bg-[var(--sage)]"
                )}>
                  {stop.order}
                </span>
                {stop.isCurrentStop && (
                  <span className="text-xs text-[var(--terracotta)] font-medium">
                    {text.currentStop}
                  </span>
                )}
                {stop.isVisited && !stop.isCurrentStop && (
                  <span className="text-xs text-muted-foreground">
                    {text.visited}
                  </span>
                )}
              </div>
              
              {/* Title */}
              <h3 className="font-medium text-foreground truncate">{stop.title}</h3>
              <p className="text-sm text-muted-foreground truncate">{stop.sectionHint}</p>
            </div>
            
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function FloorplanMap({
  floorplans,
  stops,
  currentStopIndex,
  isFullScreen = false,
  initialFloor,
  onStopTap,
  onClose,
  language = "en",
}: FloorplanMapProps) {
  const text = UI_TEXT[language];
  const containerRef = useRef<HTMLDivElement>(null);
  
  // State
  const [currentFloor, setCurrentFloor] = useState<string>(
    initialFloor || floorplans[0]?.floor || ""
  );
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [selectedStop, setSelectedStop] = useState<StopPin | null>(null);
  
  // Get current floorplan
  const currentFloorplan = floorplans.find((f) => f.floor === currentFloor);
  
  // Filter stops for current floor
  const stopsOnCurrentFloor = stops.filter((s) => s.floor === currentFloor);
  
  // Count stops per floor
  const stopsPerFloor = stops.reduce((acc, stop) => {
    acc[stop.floor] = (acc[stop.floor] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  
  // Auto-switch to floor of current stop
  useEffect(() => {
    const currentStop = stops.find((s) => s.order === currentStopIndex + 1);
    if (currentStop && currentStop.floor !== currentFloor) {
      setCurrentFloor(currentStop.floor);
    }
  }, [currentStopIndex, stops, currentFloor]);
  
  // Zoom handlers
  const handleZoomIn = useCallback(() => {
    setScale((s) => Math.min(s * 1.5, 4));
  }, []);
  
  const handleZoomOut = useCallback(() => {
    setScale((s) => Math.max(s / 1.5, 0.5));
  }, []);
  
  const handleReset = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);
  
  // Pan handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return; // Only left click
    setIsDragging(true);
    setDragStart({ x: e.clientX - offset.x, y: e.clientY - offset.y });
  }, [offset]);
  
  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return;
    setOffset({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  }, [isDragging, dragStart]);
  
  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);
  
  // Touch handlers for mobile
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    setIsDragging(true);
    setDragStart({ x: touch.clientX - offset.x, y: touch.clientY - offset.y });
  }, [offset]);
  
  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isDragging || e.touches.length !== 1) return;
    const touch = e.touches[0];
    setOffset({
      x: touch.clientX - dragStart.x,
      y: touch.clientY - dragStart.y,
    });
  }, [isDragging, dragStart]);
  
  const handleTouchEnd = useCallback(() => {
    setIsDragging(false);
  }, []);
  
  // Handle stop pin tap
  const handlePinTap = useCallback((stop: StopPin) => {
    setSelectedStop(stop);
    onStopTap?.(stop.id, stop.order);
  }, [onStopTap]);
  
  // No floorplans available
  if (!floorplans.length || !currentFloorplan) {
    return (
      <div className={cn(
        "flex items-center justify-center bg-muted/50 rounded-lg",
        isFullScreen ? "fixed inset-0 z-50" : "h-48"
      )}>
        <div className="text-center text-muted-foreground p-6">
          <Layers className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>{text.noFloorplan}</p>
        </div>
        
        {isFullScreen && onClose && (
          <Button
            variant="outline"
            size="icon"
            onClick={onClose}
            className="absolute top-4 left-4 z-50"
          >
            <X className="w-5 h-5" />
          </Button>
        )}
      </div>
    );
  }
  
  return (
    <div
      ref={containerRef}
      className={cn(
        "relative bg-muted/30 overflow-hidden select-none",
        isFullScreen ? "fixed inset-0 z-50 bg-background" : "rounded-lg h-64"
      )}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Close button (fullscreen) */}
      {isFullScreen && onClose && (
        <Button
          variant="outline"
          size="icon"
          onClick={onClose}
          className="absolute top-4 left-4 z-50 bg-background"
        >
          <X className="w-5 h-5" />
        </Button>
      )}
      
      {/* Floor selector */}
      <FloorSelector
        floors={floorplans}
        currentFloor={currentFloor}
        onFloorChange={setCurrentFloor}
        stopsPerFloor={stopsPerFloor}
        language={language}
      />
      
      {/* Zoom controls */}
      <div className="absolute bottom-4 right-4 z-30 flex flex-col gap-1">
        <Button variant="outline" size="icon" onClick={handleZoomIn} title={text.zoomIn}>
          <ZoomIn className="w-4 h-4" />
        </Button>
        <Button variant="outline" size="icon" onClick={handleZoomOut} title={text.zoomOut}>
          <ZoomOut className="w-4 h-4" />
        </Button>
        <Button variant="outline" size="icon" onClick={handleReset}>
          <Maximize2 className="w-4 h-4" />
        </Button>
      </div>
      
      {/* Floorplan image with pins */}
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{
          transform: `scale(${scale}) translate(${offset.x / scale}px, ${offset.y / scale}px)`,
          cursor: isDragging ? "grabbing" : "grab",
        }}
      >
        {/* Floorplan image container */}
        <div
          className="relative"
          style={{
            width: "100%",
            maxWidth: isFullScreen ? "90vw" : "100%",
            aspectRatio: `${currentFloorplan.imageWidth} / ${currentFloorplan.imageHeight}`,
          }}
        >
          {/* Floorplan image */}
          <Image
            src={currentFloorplan.imageUrl}
            alt={`${currentFloorplan.floorLabel || currentFloorplan.floor} floorplan`}
            fill
            className="object-contain pointer-events-none"
            priority
          />
          
          {/* Stop pins */}
          <AnimatePresence mode="popLayout">
            {stopsOnCurrentFloor.map((stop) => (
              <Pin
                key={stop.id}
                stop={stop}
                scale={scale}
                onTap={() => handlePinTap(stop)}
              />
            ))}
          </AnimatePresence>
        </div>
      </div>
      
      {/* Legend (compact mode) */}
      {!isFullScreen && stopsOnCurrentFloor.length > 0 && (
        <div className="absolute bottom-2 left-2 z-20 flex items-center gap-3 px-2 py-1 rounded bg-background/80 backdrop-blur-sm text-xs">
          <span className="flex items-center gap-1">
            <CircleDot className="w-3 h-3 text-[var(--terracotta)]" />
            {text.currentStop}
          </span>
          <span className="flex items-center gap-1">
            <CircleDot className="w-3 h-3 text-[var(--sage)]" />
            {text.upcoming}
          </span>
        </div>
      )}
      
      {/* Selected stop popup */}
      <AnimatePresence>
        {selectedStop && (
          <StopInfoPopup
            stop={selectedStop}
            onClose={() => setSelectedStop(null)}
            language={language}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// =============================================================================
// COMPACT MAP PREVIEW (for inline use)
// =============================================================================

export interface CompactMapPreviewProps {
  floorplans: FloorplanData[];
  stops: StopPin[];
  currentStopIndex: number;
  onExpand?: () => void;
  language?: "en" | "es" | "he";
}

export function CompactMapPreview({
  floorplans,
  stops,
  currentStopIndex,
  onExpand,
  language = "en",
}: CompactMapPreviewProps) {
  const currentStop = stops.find((s) => s.order === currentStopIndex + 1);
  const currentFloorplan = floorplans.find((f) => f.floor === currentStop?.floor);
  
  if (!currentFloorplan) {
    return null;
  }
  
  const stopsOnFloor = stops.filter((s) => s.floor === currentStop?.floor);
  
  return (
    <button
      onClick={onExpand}
      className="relative w-full h-32 rounded-lg overflow-hidden bg-muted/50 group"
    >
      {/* Mini floorplan */}
      <Image
        src={currentFloorplan.imageUrl}
        alt="Floorplan preview"
        fill
        className="object-cover opacity-60 group-hover:opacity-80 transition-opacity"
      />
      
      {/* Pins overlay */}
      <div className="absolute inset-0">
        {stopsOnFloor.map((stop) => (
          <div
            key={stop.id}
            className={cn(
              "absolute w-3 h-3 rounded-full border border-white",
              stop.isCurrentStop ? "bg-[var(--terracotta)]" : stop.isVisited ? "bg-muted-foreground" : "bg-[var(--sage)]"
            )}
            style={{
              left: `${stop.pinX * 100}%`,
              top: `${stop.pinY * 100}%`,
              transform: "translate(-50%, -50%)",
            }}
          />
        ))}
      </div>
      
      {/* Expand overlay */}
      <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity">
        <Maximize2 className="w-6 h-6 text-white" />
      </div>
    </button>
  );
}

export default FloorplanMap;

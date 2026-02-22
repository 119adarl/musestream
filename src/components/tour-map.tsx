"use client";

/**
 * =============================================================================
 * TOUR MAP — Floorplan overlay with numbered stop pins and path
 * =============================================================================
 *
 * Renders the museum floorplan image with:
 *   1. Numbered stop pins at (pinX, pinY) coordinates (0-1 normalized)
 *   2. A pulsing animation on the current stop
 *   3. A dotted SVG path connecting stops in tour order
 *   4. A floor switcher when the museum has multiple floors
 *   5. Pinch-to-zoom and pan (touch + mouse wheel)
 *
 * USAGE:
 *   <TourMap
 *     museumId="met"
 *     stops={visitPlan.stops}
 *     currentStopIndex={3}
 *     onStopTap={(index) => jumpToStop(index)}
 *   />
 */

import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Layers, ZoomIn, ZoomOut, LocateFixed } from "lucide-react";
import type { VisitPlanStop } from "@/types/tour";

// =============================================================================
// TYPES
// =============================================================================

export interface FloorplanData {
  id: string;
  floor: string;
  floorLabel: string | null;
  floorOrder: number;
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  wingName?: string | null;
  description?: string | null;
}

interface MapStop {
  id: string;
  index: number;
  title: string;
  pinFloor: string;
  pinX: number;
  pinY: number;
  sectionHint: string;
}

export interface TourMapProps {
  /** Museum ID for fetching floorplans */
  museumId: string;
  /** Ordered tour stops */
  stops: VisitPlanStop[];
  /** Current stop index (0-based) */
  currentStopIndex: number;
  /** Callback when a stop pin is tapped */
  onStopTap?: (stopIndex: number) => void;
  /** Optional pre-loaded floorplan data (skips API fetch) */
  floorplans?: FloorplanData[];
  /** Compact mode for sheet display */
  compact?: boolean;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const PIN_RADIUS = 16;
const PIN_RADIUS_CURRENT = 20;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 4;
const ZOOM_STEP = 0.3;

// Museum-like color palette
const PIN_COLOR = "#c4704b";        // terracotta
const PIN_CURRENT_COLOR = "#b55a34"; // darker terracotta
const PIN_VISITED_COLOR = "#a3a092"; // warm gray
const PATH_COLOR = "#c4704b";
const PIN_TEXT_COLOR = "#ffffff";

// =============================================================================
// COMPONENT
// =============================================================================

export function TourMap({
  museumId,
  stops,
  currentStopIndex,
  onStopTap,
  floorplans: preloadedFloorplans,
  compact = false,
}: TourMapProps) {
  // ── State ──────────────────────────────────────────────────────────────
  const [floorplans, setFloorplans] = useState<FloorplanData[]>(
    preloadedFloorplans ?? []
  );
  const [loading, setLoading] = useState(!preloadedFloorplans);
  const [error, setError] = useState<string | null>(null);
  const [activeFloor, setActiveFloor] = useState<string>("");
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const panStartRef = useRef({ x: 0, y: 0 });
  const lastPanRef = useRef({ x: 0, y: 0 });
  const lastTouchDistRef = useRef<number | null>(null);

  // ── Extract stops with valid pins ─────────────────────────────────────
  const mapStops: MapStop[] = useMemo(() => {
    return stops
      .map((stop, idx) => ({
        id: stop.id,
        index: idx,
        title: stop.title,
        pinFloor: stop.pinFloor ?? "1",
        pinX: stop.pinX ?? -1,
        pinY: stop.pinY ?? -1,
        sectionHint: stop.sectionHint,
      }))
      .filter((s) => s.pinX >= 0 && s.pinX <= 1 && s.pinY >= 0 && s.pinY <= 1);
  }, [stops]);

  // ── Unique floors from stops ──────────────────────────────────────────
  const stopFloors = useMemo(() => {
    const floors = new Set(mapStops.map((s) => s.pinFloor));
    return Array.from(floors);
  }, [mapStops]);

  // ── Fetch floorplans ──────────────────────────────────────────────────
  useEffect(() => {
    if (preloadedFloorplans) {
      setFloorplans(preloadedFloorplans);
      setLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(
          `/api/museum/floorplan?museumId=${encodeURIComponent(museumId)}`
        );
        if (!res.ok) throw new Error("Failed to load floorplans");
        const data = await res.json();
        if (cancelled) return;

        if (data.success && data.floorplans?.length > 0) {
          setFloorplans(data.floorplans);
        } else {
          setError("No floorplan images available for this museum.");
        }
      } catch {
        if (!cancelled) setError("Could not load the museum map.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [museumId, preloadedFloorplans]);

  // ── Set initial floor to the current stop's floor ─────────────────────
  useEffect(() => {
    if (activeFloor) return; // Don't override user selection

    const currentStop = mapStops.find((s) => s.index === currentStopIndex);
    if (currentStop) {
      setActiveFloor(currentStop.pinFloor);
    } else if (floorplans.length > 0) {
      setActiveFloor(floorplans[0].floor);
    }
  }, [mapStops, currentStopIndex, floorplans, activeFloor]);

  // ── Active floorplan ──────────────────────────────────────────────────
  const activeFloorplan = useMemo(
    () => floorplans.find((fp) => fp.floor === activeFloor) ?? floorplans[0],
    [floorplans, activeFloor]
  );

  // ── Stops on current floor ────────────────────────────────────────────
  const stopsOnFloor = useMemo(
    () => mapStops.filter((s) => s.pinFloor === activeFloor),
    [mapStops, activeFloor]
  );

  // ── Auto-center on current stop when it changes ───────────────────────
  useEffect(() => {
    const current = mapStops.find((s) => s.index === currentStopIndex);
    if (!current) return;

    // Switch floor if needed
    if (current.pinFloor !== activeFloor) {
      setActiveFloor(current.pinFloor);
    }

    // Center view on current stop
    if (containerRef.current && zoom > 1) {
      const container = containerRef.current;
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      setPanOffset({
        x: cw / 2 - current.pinX * cw * zoom,
        y: ch / 2 - current.pinY * ch * zoom,
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStopIndex]);

  // ── Zoom controls ─────────────────────────────────────────────────────
  const zoomIn = useCallback(() => {
    setZoom((z) => Math.min(z + ZOOM_STEP, MAX_ZOOM));
  }, []);

  const zoomOut = useCallback(() => {
    setZoom((z) => {
      const next = Math.max(z - ZOOM_STEP, MIN_ZOOM);
      if (next <= 1) setPanOffset({ x: 0, y: 0 });
      return next;
    });
  }, []);

  const resetView = useCallback(() => {
    setZoom(1);
    setPanOffset({ x: 0, y: 0 });
  }, []);

  // ── Pan handlers (mouse) ──────────────────────────────────────────────
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (zoom <= 1) return;
      setIsPanning(true);
      panStartRef.current = { x: e.clientX - panOffset.x, y: e.clientY - panOffset.y };
    },
    [zoom, panOffset]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isPanning) return;
      setPanOffset({
        x: e.clientX - panStartRef.current.x,
        y: e.clientY - panStartRef.current.y,
      });
    },
    [isPanning]
  );

  const handleMouseUp = useCallback(() => {
    setIsPanning(false);
  }, []);

  // ── Touch handlers (pinch zoom + pan) ─────────────────────────────────
  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        lastTouchDistRef.current = Math.hypot(dx, dy);
      } else if (e.touches.length === 1 && zoom > 1) {
        setIsPanning(true);
        panStartRef.current = {
          x: e.touches[0].clientX - panOffset.x,
          y: e.touches[0].clientY - panOffset.y,
        };
      }
    },
    [zoom, panOffset]
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length === 2 && lastTouchDistRef.current !== null) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const scale = dist / lastTouchDistRef.current;
        lastTouchDistRef.current = dist;

        setZoom((z) => Math.min(Math.max(z * scale, MIN_ZOOM), MAX_ZOOM));
      } else if (e.touches.length === 1 && isPanning) {
        setPanOffset({
          x: e.touches[0].clientX - panStartRef.current.x,
          y: e.touches[0].clientY - panStartRef.current.y,
        });
      }
    },
    [isPanning]
  );

  const handleTouchEnd = useCallback(() => {
    lastTouchDistRef.current = null;
    setIsPanning(false);
  }, []);

  // ── Wheel zoom ────────────────────────────────────────────────────────
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.1 : 0.1;
    setZoom((z) => Math.min(Math.max(z + delta, MIN_ZOOM), MAX_ZOOM));
  }, []);

  // ── Loading / error states ────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-stone-400">
        <div className="animate-pulse flex flex-col items-center gap-2">
          <Layers className="w-8 h-8" />
          <span className="text-sm">Loading map...</span>
        </div>
      </div>
    );
  }

  if (error || !activeFloorplan) {
    return (
      <div className="flex items-center justify-center h-64 text-stone-400">
        <div className="text-center px-6">
          <Layers className="w-8 h-8 mx-auto mb-2 opacity-50" />
          <p className="text-sm">{error || "No floorplan available"}</p>
        </div>
      </div>
    );
  }

  const hasMultipleFloors = floorplans.length > 1 || stopFloors.length > 1;

  return (
    <div className="flex flex-col h-full">
      {/* ── Floor switcher ──────────────────────────────────────────────── */}
      {hasMultipleFloors && (
        <div className="flex items-center gap-1.5 px-4 py-2 overflow-x-auto scrollbar-none">
          <Layers className="w-4 h-4 text-stone-400 flex-shrink-0" />
          {floorplans.map((fp) => {
            const isActive = fp.floor === activeFloor;
            const hasStops = stopFloors.includes(fp.floor);
            return (
              <button
                key={fp.id}
                onClick={() => {
                  setActiveFloor(fp.floor);
                  setZoom(1);
                  setPanOffset({ x: 0, y: 0 });
                }}
                className={`
                  px-3 py-1 rounded-full text-xs font-medium transition-all whitespace-nowrap
                  ${isActive
                    ? "bg-[var(--terracotta)] text-white shadow-sm"
                    : hasStops
                      ? "bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700"
                      : "bg-stone-50 dark:bg-stone-900 text-stone-400 dark:text-stone-500"
                  }
                `}
              >
                {fp.floorLabel || `Floor ${fp.floor}`}
                {hasStops && !isActive && (
                  <span className="ml-1 w-1.5 h-1.5 rounded-full bg-[var(--terracotta)] inline-block" />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* ── Map viewport ────────────────────────────────────────────────── */}
      <div
        ref={containerRef}
        className={`
          relative flex-1 overflow-hidden bg-stone-50 dark:bg-stone-900 rounded-xl
          ${compact ? "min-h-[250px]" : "min-h-[350px]"}
          ${isPanning ? "cursor-grabbing" : zoom > 1 ? "cursor-grab" : ""}
        `}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onWheel={handleWheel}
        style={{ touchAction: "none" }}
      >
        {/* Zoomable + pannable layer */}
        <div
          className="relative w-full h-full origin-top-left transition-transform duration-100 ease-out"
          style={{
            transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoom})`,
            transformOrigin: "0 0",
          }}
        >
          {/* Floorplan image */}
          <img
            ref={imageRef}
            src={activeFloorplan.imageUrl}
            alt={activeFloorplan.description || `Floor ${activeFloorplan.floor} map`}
            className="w-full h-full object-contain select-none pointer-events-none"
            draggable={false}
          />

          {/* SVG overlay for path + pins */}
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {/* Dotted path connecting stops */}
            {stopsOnFloor.length > 1 && (
              <path
                d={buildPathD(stopsOnFloor)}
                fill="none"
                stroke={PATH_COLOR}
                strokeWidth={0.4}
                strokeDasharray="1 0.8"
                strokeLinecap="round"
                opacity={0.5}
              />
            )}
          </svg>

          {/* Stop pins */}
          {stopsOnFloor.map((stop) => {
            const isCurrent = stop.index === currentStopIndex;
            const isVisited = stop.index < currentStopIndex;
            const r = isCurrent ? PIN_RADIUS_CURRENT : PIN_RADIUS;

            return (
              <div
                key={stop.id}
                className="absolute pointer-events-auto"
                style={{
                  left: `${stop.pinX * 100}%`,
                  top: `${stop.pinY * 100}%`,
                  transform: "translate(-50%, -50%)",
                  zIndex: isCurrent ? 20 : 10,
                }}
              >
                {/* Pulsing ring for current stop */}
                {isCurrent && (
                  <motion.div
                    className="absolute rounded-full"
                    style={{
                      width: r * 2.8,
                      height: r * 2.8,
                      left: "50%",
                      top: "50%",
                      transform: "translate(-50%, -50%)",
                      backgroundColor: PIN_CURRENT_COLOR,
                    }}
                    animate={{
                      scale: [1, 1.6, 1],
                      opacity: [0.4, 0, 0.4],
                    }}
                    transition={{
                      duration: 2,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                  />
                )}

                {/* Pin circle */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onStopTap?.(stop.index);
                  }}
                  className="relative flex items-center justify-center rounded-full shadow-lg transition-transform active:scale-90"
                  style={{
                    width: r * 2,
                    height: r * 2,
                    backgroundColor: isCurrent
                      ? PIN_CURRENT_COLOR
                      : isVisited
                        ? PIN_VISITED_COLOR
                        : PIN_COLOR,
                    border: isCurrent
                      ? "3px solid white"
                      : "2px solid rgba(255,255,255,0.7)",
                    boxShadow: isCurrent
                      ? "0 2px 8px rgba(181, 90, 52, 0.5)"
                      : "0 1px 4px rgba(0,0,0,0.2)",
                  }}
                  aria-label={`Stop ${stop.index + 1}: ${stop.title}`}
                >
                  <span
                    className="font-bold select-none"
                    style={{
                      color: PIN_TEXT_COLOR,
                      fontSize: isCurrent ? 13 : 11,
                      lineHeight: 1,
                    }}
                  >
                    {stop.index + 1}
                  </span>
                </button>

                {/* Stop title tooltip (current stop only) */}
                {isCurrent && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="absolute left-1/2 -translate-x-1/2 mt-1 whitespace-nowrap"
                    style={{ top: "100%" }}
                  >
                    <span className="px-2 py-0.5 bg-stone-900/80 text-white text-[10px] rounded-full shadow">
                      {stop.title.length > 30
                        ? stop.title.slice(0, 28) + "..."
                        : stop.title}
                    </span>
                  </motion.div>
                )}
              </div>
            );
          })}
        </div>

        {/* ── Zoom controls overlay ───────────────────────────────────── */}
        <div className="absolute bottom-3 right-3 flex flex-col gap-1.5 z-30">
          <button
            onClick={zoomIn}
            className="w-9 h-9 flex items-center justify-center rounded-full bg-white/90 dark:bg-stone-800/90 shadow-md text-stone-700 dark:text-stone-300 hover:bg-white dark:hover:bg-stone-700 transition-colors"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={zoomOut}
            className="w-9 h-9 flex items-center justify-center rounded-full bg-white/90 dark:bg-stone-800/90 shadow-md text-stone-700 dark:text-stone-300 hover:bg-white dark:hover:bg-stone-700 transition-colors"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          {zoom > 1 && (
            <button
              onClick={resetView}
              className="w-9 h-9 flex items-center justify-center rounded-full bg-white/90 dark:bg-stone-800/90 shadow-md text-stone-700 dark:text-stone-300 hover:bg-white dark:hover:bg-stone-700 transition-colors"
              aria-label="Reset view"
            >
              <LocateFixed className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* ── Stop count badge ────────────────────────────────────────── */}
        <div className="absolute top-3 left-3 z-30">
          <span className="px-2.5 py-1 bg-white/90 dark:bg-stone-800/90 rounded-full text-xs font-medium text-stone-600 dark:text-stone-300 shadow-sm">
            {stopsOnFloor.length} stop{stopsOnFloor.length !== 1 ? "s" : ""} on this floor
          </span>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// SVG PATH BUILDER
// =============================================================================

/**
 * Build an SVG path `d` attribute connecting stops with smooth curves.
 * Coordinates are in 0-100 range (SVG viewBox).
 */
function buildPathD(stops: MapStop[]): string {
  if (stops.length < 2) return "";

  const sorted = [...stops].sort((a, b) => a.index - b.index);
  const points = sorted.map((s) => ({
    x: s.pinX * 100,
    y: s.pinY * 100,
  }));

  // Start with M (move to)
  let d = `M ${points[0].x} ${points[0].y}`;

  // Use quadratic bezier curves for smooth path
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    // Control point at midpoint for a gentle curve
    const cx = (prev.x + curr.x) / 2;
    const cy = (prev.y + curr.y) / 2;
    d += ` Q ${cx} ${cy} ${curr.x} ${curr.y}`;
  }

  return d;
}

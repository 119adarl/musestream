"use client";

/**
 * =============================================================================
 * MINI MAP — Always-visible floating floorplan overlay
 * =============================================================================
 *
 * A small 120×120 px floating widget (bottom-right) that shows:
 *   - The current floor's floorplan image with stop pins
 *   - A pulsing dot on the current stop ("you are here")
 *   - Tiny numbered dots for upcoming stops
 *   - Smooth animation when the active stop changes
 *   - A brief floor-change transition when the tour crosses floors
 *
 * If no floorplan images are available, renders a schematic view:
 *   numbered dots connected by a line, highlighting the current stop.
 *
 * Tapping the minimap opens the full TourMapSheet.
 */

import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Map as MapIcon } from "lucide-react";
import type { VisitPlanStop } from "@/types/tour";
import type { FloorplanData } from "@/components/tour-map";

// ── Types ────────────────────────────────────────────────────────────────────

export interface MiniMapProps {
  stops: VisitPlanStop[];
  currentStopIndex: number;
  museumId: string;
  onTap: () => void;
  floorplans?: FloorplanData[];
  hidden?: boolean;
  /** User's real-time position on the floorplan (from location tracking) */
  userPosition?: { x: number; y: number; floor: string } | null;
}

interface MiniStop {
  index: number;
  pinFloor: string;
  pinX: number;
  pinY: number;
}

// ── Constants ────────────────────────────────────────────────────────────────

const SIZE = 120;
const DOT_R_CURRENT = 6;
const DOT_R_DEFAULT = 3;
const DOT_R_VISITED = 2.5;
const TERRACOTTA = "#c4704b";
const TERRACOTTA_DARK = "#b55a34";
const VISITED_GRAY = "#a3a092";

// ── Component ────────────────────────────────────────────────────────────────

const USER_DOT_COLOR = "#3b82f6";

export function MiniMap({
  stops,
  currentStopIndex,
  museumId,
  onTap,
  floorplans: preloadedFloorplans,
  hidden = false,
  userPosition,
}: MiniMapProps) {
  const [floorplans, setFloorplans] = useState<FloorplanData[]>(preloadedFloorplans ?? []);
  const [floorChanging, setFloorChanging] = useState(false);
  const prevFloorRef = useRef<string>("");

  // Parse stops with valid pins
  const miniStops: MiniStop[] = useMemo(() => {
    return stops
      .map((s, i) => ({
        index: i,
        pinFloor: s.pinFloor ?? "1",
        pinX: s.pinX ?? -1,
        pinY: s.pinY ?? -1,
      }))
      .filter((s) => s.pinX >= 0 && s.pinX <= 1 && s.pinY >= 0 && s.pinY <= 1);
  }, [stops]);

  // Current stop's floor
  const currentFloor = useMemo(() => {
    const cur = miniStops.find((s) => s.index === currentStopIndex);
    return cur?.pinFloor ?? "1";
  }, [miniStops, currentStopIndex]);

  // Detect floor changes
  useEffect(() => {
    if (prevFloorRef.current && prevFloorRef.current !== currentFloor) {
      setFloorChanging(true);
      const timer = setTimeout(() => setFloorChanging(false), 600);
      return () => clearTimeout(timer);
    }
    prevFloorRef.current = currentFloor;
  }, [currentFloor]);

  // Stops on current floor
  const stopsOnFloor = useMemo(
    () => miniStops.filter((s) => s.pinFloor === currentFloor),
    [miniStops, currentFloor],
  );

  // Active floorplan
  const activeFloorplan = useMemo(
    () => floorplans.find((fp) => fp.floor === currentFloor) ?? floorplans[0],
    [floorplans, currentFloor],
  );

  // Fetch floorplans if not preloaded
  useEffect(() => {
    if (preloadedFloorplans && preloadedFloorplans.length > 0) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/museum/floorplan?museumId=${encodeURIComponent(museumId)}`,
        );
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (!cancelled && data.success && data.floorplans?.length > 0) {
          setFloorplans(data.floorplans);
        }
      } catch {
        // non-critical
      }
    })();
    return () => { cancelled = true; };
  }, [museumId, preloadedFloorplans]);

  const hasFloorplan = !!activeFloorplan;
  const hasPins = miniStops.length > 0;

  if (hidden) return null;

  return (
    <motion.button
      onClick={onTap}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.8 }}
      whileTap={{ scale: 0.92 }}
      className="fixed bottom-28 right-3 z-30 rounded-2xl shadow-xl overflow-hidden border-2 border-white/60 dark:border-stone-700/60"
      style={{ width: SIZE, height: SIZE }}
      aria-label="Open tour map"
    >
      <AnimatePresence mode="wait">
        {floorChanging ? (
          <FloorChangeOverlay key="floor-change" currentFloor={currentFloor} />
        ) : hasFloorplan && hasPins ? (
          <FloorplanView
            key={`fp-${currentFloor}`}
            floorplan={activeFloorplan}
            stopsOnFloor={stopsOnFloor}
            currentStopIndex={currentStopIndex}
            userPosition={userPosition}
            currentFloor={currentFloor}
          />
        ) : hasPins ? (
          <SchematicView
            key="schematic"
            stops={miniStops}
            currentStopIndex={currentStopIndex}
          />
        ) : (
          <EmptyView key="empty" />
        )}
      </AnimatePresence>

      {/* Floor badge */}
      {floorplans.length > 1 && !floorChanging && (
        <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 bg-black/50 rounded text-[8px] font-bold text-white leading-none">
          F{currentFloor}
        </div>
      )}

      {/* Map icon watermark */}
      <div className="absolute bottom-1.5 right-1.5 opacity-40">
        <MapIcon className="w-3.5 h-3.5 text-white drop-shadow" />
      </div>
    </motion.button>
  );
}

// ── Sub-views ────────────────────────────────────────────────────────────────

function FloorplanView({
  floorplan,
  stopsOnFloor,
  currentStopIndex,
  userPosition,
  currentFloor,
}: {
  floorplan: FloorplanData;
  stopsOnFloor: MiniStop[];
  currentStopIndex: number;
  userPosition?: { x: number; y: number; floor: string } | null;
  currentFloor: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative w-full h-full"
    >
      {/* Floorplan image */}
      <img
        src={floorplan.imageUrl}
        alt=""
        className="w-full h-full object-cover select-none"
        draggable={false}
      />

      {/* Semi-transparent overlay for contrast */}
      <div className="absolute inset-0 bg-stone-900/20" />

      {/* Stop dots */}
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 120 120">
        {/* Path connecting stops */}
        {stopsOnFloor.length > 1 && (
          <path
            d={buildMiniPath(stopsOnFloor)}
            fill="none"
            stroke="white"
            strokeWidth={1}
            strokeDasharray="3 2"
            opacity={0.5}
          />
        )}

        {stopsOnFloor.map((stop) => {
          const isCurrent = stop.index === currentStopIndex;
          const isVisited = stop.index < currentStopIndex;
          const cx = stop.pinX * SIZE;
          const cy = stop.pinY * SIZE;

          if (isCurrent) {
            return (
              <g key={stop.index}>
                {/* Pulsing ring */}
                <motion.circle
                  cx={cx}
                  cy={cy}
                  r={DOT_R_CURRENT}
                  fill="none"
                  stroke="white"
                  strokeWidth={1.5}
                  animate={{
                    r: [DOT_R_CURRENT, DOT_R_CURRENT * 2.2, DOT_R_CURRENT],
                    opacity: [0.8, 0, 0.8],
                  }}
                  transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                />
                {/* Solid dot */}
                <motion.circle
                  cx={cx}
                  cy={cy}
                  r={DOT_R_CURRENT}
                  fill={TERRACOTTA_DARK}
                  stroke="white"
                  strokeWidth={2}
                  animate={{ cx, cy }}
                  transition={{ type: "spring", stiffness: 200, damping: 20 }}
                />
                {/* Number label */}
                <text
                  x={cx}
                  y={cy + 0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="white"
                  fontSize={7}
                  fontWeight="bold"
                >
                  {stop.index + 1}
                </text>
              </g>
            );
          }

          return (
            <g key={stop.index}>
              <circle
                cx={cx}
                cy={cy}
                r={isVisited ? DOT_R_VISITED : DOT_R_DEFAULT}
                fill={isVisited ? VISITED_GRAY : TERRACOTTA}
                stroke="white"
                strokeWidth={1}
                opacity={isVisited ? 0.6 : 0.9}
              />
              <text
                x={cx}
                y={cy + 0.3}
                textAnchor="middle"
                dominantBaseline="central"
                fill="white"
                fontSize={5}
                fontWeight="600"
                opacity={isVisited ? 0.5 : 0.9}
              >
                {stop.index + 1}
              </text>
            </g>
          );
        })}

        {/* Blue user position dot */}
        {userPosition && userPosition.floor === currentFloor && (
          <g>
            <circle
              cx={userPosition.x * SIZE}
              cy={userPosition.y * SIZE}
              r={3}
              fill={USER_DOT_COLOR}
              stroke="white"
              strokeWidth={1.2}
            />
            <circle
              cx={userPosition.x * SIZE}
              cy={userPosition.y * SIZE}
              r={3}
              fill="none"
              stroke={USER_DOT_COLOR}
              strokeWidth={0.5}
              opacity={0.5}
            >
              <animate attributeName="r" values="3;7;3" dur="2s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.5;0;0.5" dur="2s" repeatCount="indefinite" />
            </circle>
          </g>
        )}
      </svg>
    </motion.div>
  );
}

/**
 * Schematic fallback — numbered dots connected by a line when no floorplan
 * images are available. Arranges stops in a gentle serpentine layout.
 */
function SchematicView({
  stops,
  currentStopIndex,
}: {
  stops: MiniStop[];
  currentStopIndex: number;
}) {
  const positions = useMemo(() => {
    const n = stops.length;
    if (n === 0) return [];

    const margin = 16;
    const usable = SIZE - margin * 2;
    const cols = Math.ceil(Math.sqrt(n));
    const rows = Math.ceil(n / cols);
    const xStep = usable / Math.max(cols - 1, 1);
    const yStep = usable / Math.max(rows - 1, 1);

    return stops.map((s, i) => {
      const row = Math.floor(i / cols);
      const colInRow = i % cols;
      const col = row % 2 === 0 ? colInRow : cols - 1 - colInRow;
      return {
        index: s.index,
        x: margin + col * xStep,
        y: margin + row * yStep,
      };
    });
  }, [stops]);

  if (positions.length === 0) return <EmptyView />;

  const pathD = positions
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
    .join(" ");

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="relative w-full h-full bg-stone-100 dark:bg-stone-800"
    >
      <svg className="w-full h-full" viewBox={`0 0 ${SIZE} ${SIZE}`}>
        {/* Connecting line */}
        <path
          d={pathD}
          fill="none"
          stroke={TERRACOTTA}
          strokeWidth={1.5}
          strokeDasharray="4 3"
          opacity={0.4}
        />

        {positions.map((p) => {
          const isCurrent = p.index === currentStopIndex;
          const isVisited = p.index < currentStopIndex;

          if (isCurrent) {
            return (
              <g key={p.index}>
                <motion.circle
                  cx={p.x}
                  cy={p.y}
                  r={DOT_R_CURRENT}
                  fill="none"
                  stroke={TERRACOTTA}
                  strokeWidth={1}
                  animate={{
                    r: [DOT_R_CURRENT, DOT_R_CURRENT * 2, DOT_R_CURRENT],
                    opacity: [0.6, 0, 0.6],
                  }}
                  transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                />
                <motion.circle
                  cx={p.x}
                  cy={p.y}
                  r={DOT_R_CURRENT}
                  fill={TERRACOTTA_DARK}
                  stroke="white"
                  strokeWidth={2}
                  animate={{ cx: p.x, cy: p.y }}
                  transition={{ type: "spring", stiffness: 200, damping: 20 }}
                />
                <text
                  x={p.x}
                  y={p.y + 0.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="white"
                  fontSize={7}
                  fontWeight="bold"
                >
                  {p.index + 1}
                </text>
              </g>
            );
          }

          return (
            <g key={p.index}>
              <circle
                cx={p.x}
                cy={p.y}
                r={isVisited ? DOT_R_VISITED : DOT_R_DEFAULT}
                fill={isVisited ? VISITED_GRAY : TERRACOTTA}
                stroke="white"
                strokeWidth={1}
                opacity={isVisited ? 0.5 : 0.8}
              />
              <text
                x={p.x}
                y={p.y + 0.3}
                textAnchor="middle"
                dominantBaseline="central"
                fill={isVisited ? "#777" : "white"}
                fontSize={5}
                fontWeight="600"
              >
                {p.index + 1}
              </text>
            </g>
          );
        })}
      </svg>
    </motion.div>
  );
}

function FloorChangeOverlay({ currentFloor }: { currentFloor: string }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="w-full h-full flex flex-col items-center justify-center bg-stone-900"
    >
      <motion.div
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 0.6, ease: "easeInOut" }}
      >
        <MapIcon className="w-6 h-6 text-[var(--terracotta)]" />
      </motion.div>
      <span className="text-[10px] text-white/80 font-semibold mt-1">
        Floor {currentFloor}
      </span>
    </motion.div>
  );
}

function EmptyView() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-stone-100 dark:bg-stone-800">
      <MapIcon className="w-6 h-6 text-stone-300 dark:text-stone-600" />
    </div>
  );
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function buildMiniPath(stops: MiniStop[]): string {
  const sorted = [...stops].sort((a, b) => a.index - b.index);
  return sorted
    .map((s, i) => {
      const x = s.pinX * SIZE;
      const y = s.pinY * SIZE;
      return `${i === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");
}

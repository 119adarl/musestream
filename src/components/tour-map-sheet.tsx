"use client";

/**
 * =============================================================================
 * TOUR MAP SHEET — Swipe-up bottom sheet wrapping the TourMap
 * =============================================================================
 *
 * Opens via a map icon in the bottom toolbar. Uses framer-motion for the sheet
 * animation with drag-to-dismiss. The sheet has three snap points:
 *   - Closed (off-screen)
 *   - Half-open (50% viewport)
 *   - Full-open (90% viewport)
 *
 * USAGE:
 *   <TourMapSheet
 *     isOpen={showMap}
 *     onClose={() => setShowMap(false)}
 *     museumId="met"
 *     stops={visitPlan.stops}
 *     currentStopIndex={3}
 *     onStopTap={(idx) => jumpToStop(idx)}
 *   />
 */

import React, { useCallback, useRef } from "react";
import {
  motion,
  AnimatePresence,
  useDragControls,
  type PanInfo,
} from "framer-motion";
import { X, Map as MapIcon, GripHorizontal } from "lucide-react";
import { TourMap, type FloorplanData, type UserMapPosition } from "./tour-map";
import type { VisitPlanStop } from "@/types/tour";

// =============================================================================
// TYPES
// =============================================================================

export interface TourMapSheetProps {
  /** Whether the sheet is open */
  isOpen: boolean;
  /** Close callback */
  onClose: () => void;
  /** Museum ID */
  museumId: string;
  /** Tour stops */
  stops: VisitPlanStop[];
  /** Current stop index */
  currentStopIndex: number;
  /** Stop tap callback */
  onStopTap?: (stopIndex: number) => void;
  /** Pre-loaded floorplan data */
  floorplans?: FloorplanData[];
  /** Language for labels */
  language?: string;
  /** Walking animation: from-stop index */
  walkingFromIndex?: number;
  /** Walking animation: to-stop index */
  walkingToIndex?: number;
  /** Walking animation: progress 0–1 */
  walkingProgress?: number;
  /** User's real-time position on the floorplan */
  userPosition?: UserMapPosition | null;
  /** Walking breadcrumb trail */
  breadcrumbs?: UserMapPosition[];
  /** Whether position is from dead reckoning */
  isDeadReckoning?: boolean;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const SHEET_HEIGHT_VH = 85; // % of viewport height when fully open
const DISMISS_THRESHOLD = 150; // px drag down to dismiss

const LABELS: Record<string, { title: string; yourRoute: string }> = {
  en: { title: "Tour Map", yourRoute: "Your route" },
  es: { title: "Mapa del tour", yourRoute: "Tu ruta" },
  he: { title: "מפת הסיור", yourRoute: "המסלול שלך" },
  fr: { title: "Plan du parcours", yourRoute: "Votre parcours" },
  de: { title: "Tourplan", yourRoute: "Ihre Route" },
};

// =============================================================================
// COMPONENT
// =============================================================================

export function TourMapSheet({
  isOpen,
  onClose,
  museumId,
  stops,
  currentStopIndex,
  onStopTap,
  floorplans,
  language = "en",
  walkingFromIndex,
  walkingToIndex,
  walkingProgress,
  userPosition,
  breadcrumbs,
  isDeadReckoning,
}: TourMapSheetProps) {
  const dragControls = useDragControls();
  const sheetRef = useRef<HTMLDivElement>(null);
  const labels = LABELS[language] || LABELS.en;

  const handleDragEnd = useCallback(
    (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
      // If dragged down past threshold, close
      if (info.offset.y > DISMISS_THRESHOLD) {
        onClose();
      }
    },
    [onClose]
  );

  const handleStopTap = useCallback(
    (idx: number) => {
      onStopTap?.(idx);
      // Don't auto-close — let the user see where they are on the map
    },
    [onStopTap]
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/40 z-40"
            onClick={onClose}
          />

          {/* Sheet */}
          <motion.div
            ref={sheetRef}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{
              type: "spring",
              damping: 30,
              stiffness: 300,
              mass: 0.8,
            }}
            drag="y"
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={0.2}
            onDragEnd={handleDragEnd}
            className="fixed bottom-0 left-0 right-0 z-50 flex flex-col bg-white dark:bg-stone-900 rounded-t-2xl shadow-2xl"
            style={{
              height: `${SHEET_HEIGHT_VH}vh`,
              maxHeight: `${SHEET_HEIGHT_VH}vh`,
            }}
          >
            {/* ── Drag handle ─────────────────────────────────────────── */}
            <div
              className="flex flex-col items-center pt-3 pb-2 cursor-grab active:cursor-grabbing"
              onPointerDown={(e) => dragControls.start(e)}
            >
              <div className="w-10 h-1 rounded-full bg-stone-300 dark:bg-stone-600" />
            </div>

            {/* ── Header ──────────────────────────────────────────────── */}
            <div className="flex items-center justify-between px-5 pb-3">
              <div className="flex items-center gap-2">
                <MapIcon className="w-5 h-5 text-[var(--terracotta)]" />
                <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
                  {labels.title}
                </h2>
              </div>
              <button
                onClick={onClose}
                className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors"
                aria-label="Close map"
              >
                <X className="w-5 h-5 text-stone-500" />
              </button>
            </div>

            {/* ── Route summary ────────────────────────────────────────── */}
            <div className="px-5 pb-3">
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {labels.yourRoute} &middot;{" "}
                {stops.length} stop{stops.length !== 1 ? "s" : ""} &middot;{" "}
                Stop {currentStopIndex + 1} of {stops.length}
              </p>
            </div>

            {/* ── Map ─────────────────────────────────────────────────── */}
            <div className="flex-1 px-3 pb-4 overflow-hidden">
              <TourMap
                museumId={museumId}
                stops={stops}
                currentStopIndex={currentStopIndex}
                onStopTap={handleStopTap}
                floorplans={floorplans}
                compact
                walkingFromIndex={walkingFromIndex}
                walkingToIndex={walkingToIndex}
                walkingProgress={walkingProgress}
                userPosition={userPosition}
                breadcrumbs={breadcrumbs}
                isDeadReckoning={isDeadReckoning}
              />
            </div>

            {/* ── Stop list (mini) ────────────────────────────────────── */}
            <div className="border-t border-stone-200 dark:border-stone-700 px-5 pt-3 pb-5 safe-area-bottom">
              <div className="flex gap-2 overflow-x-auto scrollbar-none pb-1">
                {stops.map((stop, idx) => {
                  const isCurrent = idx === currentStopIndex;
                  const isVisited = idx < currentStopIndex;
                  return (
                    <button
                      key={stop.id}
                      onClick={() => handleStopTap(idx)}
                      className={`
                        flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition-all flex-shrink-0
                        ${isCurrent
                          ? "bg-[var(--terracotta)] text-white font-semibold shadow-sm"
                          : isVisited
                            ? "bg-stone-100 dark:bg-stone-800 text-stone-400 dark:text-stone-500"
                            : "bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 hover:bg-stone-200 dark:hover:bg-stone-700"
                        }
                      `}
                    >
                      <span
                        className={`
                          w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold
                          ${isCurrent
                            ? "bg-white/20 text-white"
                            : isVisited
                              ? "bg-stone-200 dark:bg-stone-700 text-stone-400 dark:text-stone-500"
                              : "bg-stone-200 dark:bg-stone-700 text-stone-600 dark:text-stone-400"
                          }
                        `}
                      >
                        {idx + 1}
                      </span>
                      {stop.title.length > 20
                        ? stop.title.slice(0, 18) + "..."
                        : stop.title}
                    </button>
                  );
                })}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

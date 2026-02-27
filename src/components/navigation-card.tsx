"use client";

/**
 * =============================================================================
 * NAVIGATION CARD
 * =============================================================================
 *
 * Rich visual component for walking transitions between tour stops.
 * Replaces the simple text-only walking direction with:
 *   - Step-by-step instructions with icons
 *   - Mini floor plan with current position dot (when data available)
 *   - Floor change indicator
 *   - Estimated walking time
 *   - "I'm there" button to skip ahead
 *
 * Gracefully degrades to text-only when floor plan data is unavailable.
 * =============================================================================
 */

import type { Language } from "@/lib/i18n/languages";
import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Footprints,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  MoveRight,
  CornerDownRight,
  CornerDownLeft,
  ArrowUpDown,
  MapPin,
  Navigation,
  Clock,
  Layers,
  Check,
  ChevronRight,
  Landmark,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import type {
  NavigationContext,
  NavigationStep,
  FloorPlan,
  FloorPlanPosition,
} from "@/lib/navigation-engine";

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

/**
 * Icon for a navigation step type + direction.
 */
function StepIcon({ step }: { step: NavigationStep }) {
  const iconClass = "w-4 h-4";

  switch (step.type) {
    case "start":
      return <MapPin className={cn(iconClass, "text-[var(--terracotta)]")} />;
    case "stairs":
      return <ArrowUpDown className={cn(iconClass, "text-blue-500")} />;
    case "elevator":
      return <Layers className={cn(iconClass, "text-blue-500")} />;
    case "arrive":
      return <Navigation className={cn(iconClass, "text-green-600")} />;
    case "landmark":
      return <Landmark className={cn(iconClass, "text-amber-600")} />;
    case "turn":
      if (step.direction === "left") return <CornerDownLeft className={cn(iconClass, "text-[var(--sage)]")} />;
      if (step.direction === "right") return <CornerDownRight className={cn(iconClass, "text-[var(--sage)]")} />;
      return <MoveRight className={cn(iconClass, "text-[var(--sage)]")} />;
    default:
      if (step.direction === "left") return <ArrowLeft className={cn(iconClass, "text-muted-foreground")} />;
      if (step.direction === "right") return <ArrowRight className={cn(iconClass, "text-muted-foreground")} />;
      if (step.direction === "up") return <ArrowUp className={cn(iconClass, "text-muted-foreground")} />;
      if (step.direction === "down") return <ArrowDown className={cn(iconClass, "text-muted-foreground")} />;
      return <MoveRight className={cn(iconClass, "text-muted-foreground")} />;
  }
}

/**
 * A single step in the step-by-step list.
 */
function NavigationStepRow({
  step,
  isActive,
  isCompleted,
}: {
  step: NavigationStep;
  isActive: boolean;
  isCompleted: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: step.order * 0.1 }}
      className={cn(
        "flex items-start gap-3 py-2 px-3 rounded-lg transition-colors",
        isActive && "bg-[var(--terracotta)]/5",
        isCompleted && "opacity-50",
      )}
      role="listitem"
      aria-current={isActive ? "step" : undefined}
    >
      {/* Step indicator */}
      <div className={cn(
        "flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center mt-0.5",
        isActive
          ? "bg-[var(--terracotta)]/10 ring-2 ring-[var(--terracotta)]"
          : isCompleted
          ? "bg-green-100"
          : "bg-muted",
      )}>
        {isCompleted ? (
          <Check className="w-3.5 h-3.5 text-green-600" />
        ) : (
          <StepIcon step={step} />
        )}
      </div>

      {/* Step content */}
      <div className="flex-1 min-w-0">
        <p className={cn(
          "text-sm leading-relaxed",
          isActive ? "text-foreground font-medium" : "text-muted-foreground",
        )}>
          {step.instruction}
        </p>
        {step.floor && step.type === "stairs" && (
          <span className="inline-flex items-center gap-1 mt-1 text-xs text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
            <Layers className="w-3 h-3" />
            {step.floor}
          </span>
        )}
      </div>
    </motion.div>
  );
}

/**
 * Mini floor plan visualization.
 * Renders section positions as dots with the current position highlighted.
 */
function MiniFloorPlan({ floorPlan }: { floorPlan: FloorPlan }) {
  return (
    <div
      className="relative w-full aspect-[4/3] bg-muted/30 rounded-xl border border-border overflow-hidden"
      role="img"
      aria-label={`Floor plan: ${floorPlan.floor}`}
    >
      {/* Floor label */}
      <div className="absolute top-2 left-2 text-[10px] font-medium text-muted-foreground uppercase tracking-wider bg-background/80 px-2 py-0.5 rounded">
        {floorPlan.floor}
      </div>

      {/* Connection lines between adjacent positions on the path */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
        {floorPlan.positions
          .filter(p => p.isOnPath)
          .map((pos, idx, arr) => {
            if (idx === 0) return null;
            const prev = arr[idx - 1];
            return (
              <line
                key={`${prev.sectionId}-${pos.sectionId}`}
                x1={`${prev.x * 100}%`}
                y1={`${prev.y * 100}%`}
                x2={`${pos.x * 100}%`}
                y2={`${pos.y * 100}%`}
                stroke="var(--terracotta)"
                strokeWidth="1.5"
                strokeDasharray="4 4"
                opacity="0.4"
              />
            );
          })}
      </svg>

      {/* Section dots */}
      {floorPlan.positions.map((pos) => (
        <div
          key={pos.sectionId}
          className="absolute transform -translate-x-1/2 -translate-y-1/2"
          style={{ left: `${pos.x * 100}%`, top: `${pos.y * 100}%` }}
        >
          {/* Dot */}
          <div className={cn(
            "rounded-full transition-all",
            pos.isCurrent
              ? "w-4 h-4 bg-[var(--terracotta)] ring-4 ring-[var(--terracotta)]/20"
              : pos.isDestination
              ? "w-3.5 h-3.5 bg-green-500 ring-4 ring-green-500/20"
              : pos.isOnPath
              ? "w-2.5 h-2.5 bg-[var(--terracotta)]/40"
              : "w-2 h-2 bg-muted-foreground/20",
          )}>
            {/* Pulse animation for current position */}
            {pos.isCurrent && (
              <span className="absolute inset-0 rounded-full animate-ping bg-[var(--terracotta)]/30" />
            )}
          </div>

          {/* Label (only for current, destination, or if few positions) */}
          {(pos.isCurrent || pos.isDestination || floorPlan.positions.length <= 6) && (
            <span className={cn(
              "absolute top-full mt-1 left-1/2 -translate-x-1/2 text-[9px] whitespace-nowrap font-medium",
              pos.isCurrent
                ? "text-[var(--terracotta)]"
                : pos.isDestination
                ? "text-green-600"
                : "text-muted-foreground",
            )}>
              {pos.sectionName}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

interface NavigationCardProps {
  /** Complete navigation context */
  nav: NavigationContext;
  /** Pass-by narration text (shown subtly during walk) */
  passBy?: string;
  /** Callback when user says "I'm there" */
  onArrive: () => void;
  /** Whether audio is currently playing the walking direction */
  isSpeaking?: boolean;
  /** Compact mode for smaller screens */
  compact?: boolean;
  /** Walking progress 0–1 for visual indicator */
  walkingProgress?: number;
  /** Opens the full TourMapSheet centered on the destination */
  onShowOnMap?: () => void;
  className?: string;
}

export function NavigationCard({
  nav,
  passBy,
  onArrive,
  isSpeaking = false,
  compact = false,
  walkingProgress = 0,
  onShowOnMap,
  className,
}: NavigationCardProps) {
  const { t, language } = useI18n();
  const { sequence, floorPlans, hasFloorPlan } = nav;
  const [activeStep, setActiveStep] = useState(0);
  const [showAllSteps, setShowAllSteps] = useState(false);

  // Auto-advance active step based on time estimates
  useEffect(() => {
    if (!isSpeaking || sequence.steps.length <= 1) return;

    let elapsed = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];

    for (let i = 0; i < sequence.steps.length; i++) {
      elapsed += (sequence.steps[i].estimatedSeconds || 10) * 1000;
      timers.push(setTimeout(() => setActiveStep(i), elapsed));
    }

    return () => timers.forEach(t => clearTimeout(t));
  }, [isSpeaking, sequence.steps]);

  // Format walking time
  const walkingTimeLabel = sequence.totalSeconds < 60
    ? `~${sequence.totalSeconds}s`
    : `~${Math.ceil(sequence.totalSeconds / 60)} ${t.visit.minutes}`;

  // Estimate time remaining from active step onward
  const timeRemainingSeconds = sequence.steps
    .slice(activeStep)
    .reduce((sum, s) => sum + (s.estimatedSeconds || 10), 0);
  const timeRemainingLabel = timeRemainingSeconds < 60
    ? `${timeRemainingSeconds}s`
    : `${Math.ceil(timeRemainingSeconds / 60)} min`;

  // Decide what to show
  const visibleSteps = showAllSteps
    ? sequence.steps
    : sequence.steps.slice(0, compact ? 2 : 3);

  const hasMoreSteps = sequence.steps.length > visibleSteps.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -16 }}
      className={cn(
        "w-full max-w-sm rounded-2xl overflow-hidden",
        "bg-background border border-border shadow-lg",
        className,
      )}
      role="navigation"
      aria-label={
        language === "he"
          ? `ניווט ל${sequence.toTitle}`
          : `Navigation to ${sequence.toTitle}`
      }
    >
      {/* Header — destination + floor change badge */}
      <div className="px-4 pt-4 pb-3 border-b border-border/50">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Footprints className="w-5 h-5 text-[var(--sage)]" />
            <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {language === "he" ? "הליכה" : language === "es" ? "Caminando" : "Walking"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {sequence.crossesFloors && (
              <span className="inline-flex items-center gap-1 text-xs text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
                <ArrowUpDown className="w-3 h-3" />
                {sequence.toFloor}
              </span>
            )}
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="w-3 h-3" />
              {walkingTimeLabel}
            </span>
          </div>
        </div>

        {/* Destination */}
        <h3 className="mt-2 text-lg font-serif text-foreground leading-tight">
          {sequence.toTitle}
        </h3>
        {sequence.toSection && (
          <p className="text-sm text-muted-foreground mt-0.5">
            {sequence.toSection}
          </p>
        )}

        {/* Step progress indicator */}
        {sequence.steps.length > 1 && (
          <div className="flex items-center justify-between mt-2.5">
            <span className="text-xs font-medium text-[var(--terracotta)]">
              {language === "he"
                ? `שלב ${activeStep + 1} מתוך ${sequence.steps.length}`
                : language === "es"
                ? `Paso ${activeStep + 1} de ${sequence.steps.length}`
                : `Step ${activeStep + 1} of ${sequence.steps.length}`}
            </span>
            <span className="text-xs text-muted-foreground">
              ~{timeRemainingLabel}{" "}
              {language === "he" ? "נותרו" : language === "es" ? "restante" : "remaining"}
            </span>
          </div>
        )}
      </div>

      {/* Mini floor plan (when available) */}
      {hasFloorPlan && floorPlans.length > 0 && !compact && (
        <div className="px-4 pt-3">
          {floorPlans.map((fp) => (
            <MiniFloorPlan key={fp.floor} floorPlan={fp} />
          ))}
        </div>
      )}

      {/* Step-by-step directions */}
      <div className="px-4 py-3" role="list" aria-label="Navigation steps">
        {visibleSteps.map((step, idx) => (
          <NavigationStepRow
            key={step.order}
            step={step}
            isActive={idx === activeStep}
            isCompleted={idx < activeStep}
          />
        ))}

        {/* Show more button */}
        {hasMoreSteps && !showAllSteps && (
          <button
            onClick={() => setShowAllSteps(true)}
            className="flex items-center gap-1 text-xs text-[var(--terracotta)] hover:text-[var(--terracotta)]/80 px-3 py-1.5 transition-colors"
          >
            <ChevronRight className="w-3 h-3" />
            {sequence.steps.length - visibleSteps.length} more step{sequence.steps.length - visibleSteps.length !== 1 ? "s" : ""}
          </button>
        )}
      </div>

      {/* Pass-by narration (subtle, atmospheric) */}
      {passBy && (
        <div className="px-4 pb-3">
          <div className="bg-amber-50/50 border border-amber-200/30 rounded-xl p-3">
            <p className="text-xs text-amber-800/70 leading-relaxed italic">
              {passBy}
            </p>
          </div>
        </div>
      )}

      {/* Walking progress bar */}
      {walkingProgress > 0 && (
        <div className="px-4 pb-2">
          <div className="h-1 rounded-full bg-[var(--sage)]/10 overflow-hidden">
            <div
              className="h-full bg-[var(--sage)]/60 rounded-full transition-all duration-200"
              style={{ width: `${walkingProgress * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Action buttons */}
      <div className="px-4 pb-4 flex gap-2">
        {onShowOnMap && (
          <Button
            onClick={onShowOnMap}
            variant="outline"
            className="h-14 px-4 rounded-xl border-[var(--terracotta)]/30 text-[var(--terracotta)] hover:bg-[var(--terracotta)]/5 font-medium active:scale-[0.98] transition-transform"
          >
            <MapPin className="w-5 h-5 mr-1.5" />
            {language === "he" ? "מפה" : language === "es" ? "Mapa" : "Map"}
          </Button>
        )}
        <Button
          onClick={onArrive}
          className="flex-1 h-14 text-lg rounded-xl bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white font-medium active:scale-[0.98] transition-transform"
        >
          <Check className="w-5 h-5 mr-2" />
          {language === "he" ? "הגעתי" : language === "es" ? "Ya llegué" : "I'm there"}
        </Button>
      </div>
    </motion.div>
  );
}

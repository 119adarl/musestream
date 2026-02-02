"use client";

/**
 * =============================================================================
 * STEP-BY-STEP DIRECTIONS
 * =============================================================================
 * 
 * Display and speak turn-by-turn directions from anchor graph routing.
 * Shows one step at a time with progress indicator.
 */

import React, { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Navigation,
  ChevronRight,
  ChevronLeft,
  Volume2,
  X,
  Check,
  MapPin,
  Clock,
  Footprints,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// =============================================================================
// TYPES
// =============================================================================

export interface RouteStep {
  anchorId: string;
  anchorCode: string;
  locationName: string;
  floor: string;
  direction: string;
  walkingTimeSeconds: number;
  cumulativeTimeSeconds: number;
  edgeType: string;
  isFirstStep: boolean;
  isLastStep: boolean;
}

export interface StepByStepDirectionsProps {
  /** Route steps to display */
  route: RouteStep[];
  /** Starting location name */
  fromLocationName: string;
  /** Destination location name */
  toLocationName: string;
  /** Total estimated time in seconds */
  totalTimeSeconds: number;
  /** Callback to speak a direction */
  onSpeak?: (text: string) => void;
  /** Callback when user completes route */
  onComplete?: () => void;
  /** Callback to close directions */
  onClose?: () => void;
  /** Language */
  language?: "en" | "es" | "he";
  /** Start with directions spoken */
  autoSpeak?: boolean;
}

// =============================================================================
// UI TEXT
// =============================================================================

const UI_TEXT = {
  en: {
    directions: "Directions",
    from: "From",
    to: "To",
    step: "Step",
    of: "of",
    next: "Next step",
    previous: "Previous",
    done: "I'm there!",
    hearStep: "Hear this step",
    hearAll: "Hear all directions",
    totalTime: "Total time",
    remaining: "remaining",
    floor: "Floor",
    close: "Close",
  },
  es: {
    directions: "Direcciones",
    from: "Desde",
    to: "Hacia",
    step: "Paso",
    of: "de",
    next: "Siguiente",
    previous: "Anterior",
    done: "¡Ya llegué!",
    hearStep: "Escuchar paso",
    hearAll: "Escuchar todo",
    totalTime: "Tiempo total",
    remaining: "restante",
    floor: "Piso",
    close: "Cerrar",
  },
  he: {
    directions: "הוראות",
    from: "מ",
    to: "אל",
    step: "צעד",
    of: "מתוך",
    next: "הבא",
    previous: "הקודם",
    done: "הגעתי!",
    hearStep: "שמע צעד",
    hearAll: "שמע הכל",
    totalTime: "זמן כולל",
    remaining: "נותר",
    floor: "קומה",
    close: "סגור",
  },
};

// =============================================================================
// TIME FORMATTER
// =============================================================================

function formatTime(seconds: number, language: "en" | "es" | "he"): string {
  if (seconds < 60) {
    const templates = {
      en: `${seconds}s`,
      es: `${seconds}s`,
      he: `${seconds} שניות`,
    };
    return templates[language];
  }
  
  const minutes = Math.ceil(seconds / 60);
  const templates = {
    en: `${minutes} min`,
    es: `${minutes} min`,
    he: `${minutes} דקות`,
  };
  return templates[language];
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function StepByStepDirections({
  route,
  fromLocationName,
  toLocationName,
  totalTimeSeconds,
  onSpeak,
  onComplete,
  onClose,
  language = "en",
  autoSpeak = false,
}: StepByStepDirectionsProps) {
  const text = UI_TEXT[language];
  const [currentStep, setCurrentStep] = useState(0);
  
  // Speak current step
  const speakCurrentStep = useCallback(() => {
    if (!onSpeak || !route[currentStep]) return;
    
    const step = route[currentStep];
    const prefix = currentStep === 0 ? "First, " : currentStep === route.length - 1 ? "Finally, " : "Next, ";
    onSpeak(`${prefix}${step.direction}`);
  }, [onSpeak, route, currentStep]);
  
  // Speak all directions
  const speakAllDirections = useCallback(() => {
    if (!onSpeak || route.length === 0) return;
    
    const allDirections = route.map((step, index) => {
      const prefix = index === 0 ? "First, " : index === route.length - 1 ? "Finally, " : "Then, ";
      return `${prefix}${step.direction}`;
    }).join(". ");
    
    onSpeak(`Here's how to get there. ${allDirections}. You'll arrive at ${toLocationName}.`);
  }, [onSpeak, route, toLocationName]);
  
  // Auto-speak first step on mount
  React.useEffect(() => {
    if (autoSpeak && onSpeak && route.length > 0) {
      setTimeout(speakCurrentStep, 500);
    }
  }, [autoSpeak, onSpeak, route.length, speakCurrentStep]);
  
  const goToNextStep = useCallback(() => {
    if (currentStep < route.length - 1) {
      setCurrentStep((s) => s + 1);
    }
  }, [currentStep, route.length]);
  
  const goToPreviousStep = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep((s) => s - 1);
    }
  }, [currentStep]);
  
  const handleComplete = useCallback(() => {
    onComplete?.();
    onClose?.();
  }, [onComplete, onClose]);
  
  if (route.length === 0) {
    return null;
  }
  
  const step = route[currentStep];
  const remainingTime = totalTimeSeconds - (step?.cumulativeTimeSeconds || 0) + (step?.walkingTimeSeconds || 0);
  const progress = ((currentStep + 1) / route.length) * 100;
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="fixed inset-x-0 bottom-0 z-50 safe-area-bottom"
    >
      <Card className="rounded-t-2xl rounded-b-none border-b-0 shadow-2xl">
        <CardContent className="p-0">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-[var(--terracotta)]/10 flex items-center justify-center">
                <Navigation className="w-5 h-5 text-[var(--terracotta)]" />
              </div>
              <div>
                <h3 className="font-medium text-foreground">{text.directions}</h3>
                <p className="text-xs text-muted-foreground">
                  {text.to} {toLocationName}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <div className="text-right">
                <p className="text-xs text-muted-foreground">{text.totalTime}</p>
                <p className="text-sm font-medium">{formatTime(totalTimeSeconds, language)}</p>
              </div>
              {onClose && (
                <Button variant="ghost" size="icon" onClick={onClose}>
                  <X className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>
          
          {/* Progress bar */}
          <div className="h-1 bg-muted">
            <motion.div
              className="h-full bg-[var(--terracotta)]"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
          
          {/* Current step */}
          <div className="p-4">
            {/* Step indicator */}
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-muted-foreground">
                {text.step} {currentStep + 1} {text.of} {route.length}
              </span>
              <span className="text-sm text-muted-foreground flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {formatTime(remainingTime, language)} {text.remaining}
              </span>
            </div>
            
            {/* Direction card */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="bg-muted/50 rounded-lg p-4 mb-4"
              >
                <div className="flex items-start gap-3">
                  <div className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                    step.isLastStep ? "bg-green-100 dark:bg-green-900/30" : "bg-[var(--sage)]/20"
                  )}>
                    {step.isLastStep ? (
                      <MapPin className="w-4 h-4 text-green-600 dark:text-green-400" />
                    ) : (
                      <Footprints className="w-4 h-4 text-[var(--sage)]" />
                    )}
                  </div>
                  
                  <div className="flex-1">
                    <p className="text-foreground font-medium mb-1">
                      {step.direction}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatTime(step.walkingTimeSeconds, language)}
                      </span>
                      {step.floor && (
                        <span>
                          {text.floor} {step.floor}
                        </span>
                      )}
                      {step.edgeType !== "normal" && (
                        <span className="capitalize">{step.edgeType}</span>
                      )}
                    </div>
                  </div>
                </div>
                
                {/* Arriving at */}
                <div className="mt-3 pt-3 border-t border-border/50">
                  <p className="text-xs text-muted-foreground">
                    → {step.locationName}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
            
            {/* Step dots */}
            <div className="flex items-center justify-center gap-1 mb-4">
              {route.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentStep(index)}
                  className={cn(
                    "w-2 h-2 rounded-full transition-all",
                    index === currentStep
                      ? "w-4 bg-[var(--terracotta)]"
                      : index < currentStep
                      ? "bg-[var(--sage)]"
                      : "bg-muted-foreground/30"
                  )}
                />
              ))}
            </div>
            
            {/* Navigation buttons */}
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={goToPreviousStep}
                disabled={currentStep === 0}
                className="flex-1"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                {text.previous}
              </Button>
              
              {onSpeak && (
                <Button
                  variant="outline"
                  onClick={speakCurrentStep}
                  className="w-12"
                >
                  <Volume2 className="w-4 h-4" />
                </Button>
              )}
              
              {currentStep < route.length - 1 ? (
                <Button
                  onClick={goToNextStep}
                  className="flex-1 bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90"
                >
                  {text.next}
                  <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
              ) : (
                <Button
                  onClick={handleComplete}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                >
                  <Check className="w-4 h-4 mr-1" />
                  {text.done}
                </Button>
              )}
            </div>
            
            {/* Hear all */}
            {onSpeak && route.length > 1 && (
              <Button
                variant="ghost"
                onClick={speakAllDirections}
                className="w-full mt-2 text-muted-foreground"
              >
                <Volume2 className="w-4 h-4 mr-2" />
                {text.hearAll}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

// =============================================================================
// COMPACT ROUTE SUMMARY
// =============================================================================

export interface CompactRouteSummaryProps {
  stepCount: number;
  totalTimeSeconds: number;
  toLocationName: string;
  onExpand: () => void;
  onSpeak?: () => void;
  language?: "en" | "es" | "he";
}

export function CompactRouteSummary({
  stepCount,
  totalTimeSeconds,
  toLocationName,
  onExpand,
  onSpeak,
  language = "en",
}: CompactRouteSummaryProps) {
  const text = UI_TEXT[language];
  
  return (
    <Card 
      className="cursor-pointer hover:bg-accent/50 transition-colors"
      onClick={onExpand}
    >
      <CardContent className="p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Navigation className="w-4 h-4 text-[var(--terracotta)] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground truncate">
                {stepCount} {text.step.toLowerCase()}{stepCount > 1 ? "s" : ""} → {toLocationName}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatTime(totalTimeSeconds, language)}
              </p>
            </div>
          </div>
          
          <div className="flex items-center gap-1 shrink-0">
            {onSpeak && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={(e) => {
                  e.stopPropagation();
                  onSpeak();
                }}
                className="h-8 w-8 p-0"
              >
                <Volume2 className="w-4 h-4" />
              </Button>
            )}
            <ChevronRight className="w-4 h-4 text-muted-foreground" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default StepByStepDirections;

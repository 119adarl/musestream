"use client";

/**
 * =============================================================================
 * POCKET NAVIGATION
 * =============================================================================
 * 
 * Simple, reliable navigation without complex maps.
 * 
 * FEATURES:
 * - Big "Next" button
 * - "Repeat directions" button
 * - Clear text: "Head toward: [sectionHint]"
 * - Optional gallery number for wayfinding
 * - "I'm lost" button with re-orientation tips
 * 
 * WHY: The map was unreliable. This is simple and works.
 */

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronRight,
  RotateCcw,
  MapPin,
  HelpCircle,
  Navigation,
  Volume2,
  X,
  Compass,
  ArrowRight,
  Footprints,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

// =============================================================================
// TYPES
// =============================================================================

export interface PocketNavigationProps {
  /** Current stop section hint (e.g., "European Paintings, Gallery 205") */
  sectionHint: string;
  /** Current stop title */
  stopTitle: string;
  /** Walking instruction to current stop */
  walkingInstruction?: string;
  /** Optional gallery number for wayfinding */
  galleryNumber?: string;
  /** Floor hint */
  floor?: string;
  /** Whether this is the last stop */
  isLastStop?: boolean;
  /** Callback to go to next stop */
  onNext: () => void;
  /** Callback to repeat directions */
  onRepeatDirections: () => void;
  /** Callback for "I'm lost" */
  onImLost?: () => void;
  /** Language */
  language?: "en" | "es" | "he";
}

// =============================================================================
// UI TEXT
// =============================================================================

const UI_TEXT = {
  en: {
    headToward: "Head toward",
    gallery: "Gallery",
    floor: "Floor",
    next: "Next",
    finish: "Finish Tour",
    repeatDirections: "Repeat directions",
    imLost: "I'm lost",
    lostTitle: "Finding Your Way",
    lostTips: [
      "Look for gallery numbers on the walls or doorways",
      "Ask any museum staff — they're happy to help",
      "Head back to the last gallery you recognized",
      "Look for a floor map near the elevators or stairs",
    ],
    lostAction: "Repeat walking directions",
    gotIt: "Got it",
    youreHeadingTo: "You're heading to",
    lookingFor: "Looking for",
  },
  es: {
    headToward: "Dirígete hacia",
    gallery: "Galería",
    floor: "Piso",
    next: "Siguiente",
    finish: "Terminar Tour",
    repeatDirections: "Repetir direcciones",
    imLost: "Estoy perdido",
    lostTitle: "Encontrando tu camino",
    lostTips: [
      "Busca números de galería en las paredes o puertas",
      "Pregunta a cualquier empleado del museo",
      "Vuelve a la última galería que reconociste",
      "Busca un mapa del piso cerca de los ascensores",
    ],
    lostAction: "Repetir direcciones",
    gotIt: "Entendido",
    youreHeadingTo: "Te diriges a",
    lookingFor: "Buscando",
  },
  he: {
    headToward: "פנה לכיוון",
    gallery: "גלריה",
    floor: "קומה",
    next: "הבא",
    finish: "סיים סיור",
    repeatDirections: "חזור על הוראות",
    imLost: "אני אבוד",
    lostTitle: "מוצאים את הדרך",
    lostTips: [
      "חפש מספרי גלריה על הקירות או הפתחים",
      "שאל כל עובד מוזיאון — הם ישמחו לעזור",
      "חזור לגלריה האחרונה שזיהית",
      "חפש מפת קומה ליד המעליות או המדרגות",
    ],
    lostAction: "חזור על הוראות הליכה",
    gotIt: "הבנתי",
    youreHeadingTo: "אתה הולך אל",
    lookingFor: "מחפש",
  },
};

// =============================================================================
// LOST HELP PANEL
// =============================================================================

interface LostHelpPanelProps {
  onClose: () => void;
  onRepeatDirections: () => void;
  sectionHint: string;
  galleryNumber?: string;
  language: "en" | "es" | "he";
}

function LostHelpPanel({ 
  onClose, 
  onRepeatDirections, 
  sectionHint, 
  galleryNumber,
  language 
}: LostHelpPanelProps) {
  const text = UI_TEXT[language] || UI_TEXT.en;
  
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-background/95 backdrop-blur-sm z-50 flex flex-col p-6 safe-area-inset"
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
            <Compass className="w-6 h-6 text-amber-600 dark:text-amber-400" />
          </div>
          <h2 className="font-serif text-2xl text-foreground">
            {text.lostTitle}
          </h2>
        </div>
        <Button variant="ghost" size="icon" onClick={onClose}>
          <X className="w-5 h-5" />
        </Button>
      </div>
      
      {/* Current destination */}
      <Card className="mb-6 border-dashed">
        <CardContent className="p-4">
          <p className="text-sm text-muted-foreground mb-1">
            {text.lookingFor}
          </p>
          <p className="text-lg font-medium text-foreground">
            {sectionHint}
          </p>
          {galleryNumber && (
            <p className="text-2xl font-bold text-[var(--terracotta)] mt-1">
              {text.gallery} {galleryNumber}
            </p>
          )}
        </CardContent>
      </Card>
      
      {/* Tips */}
      <div className="flex-1 space-y-3 mb-6">
        {text.lostTips.map((tip, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.1 }}
            className="flex items-start gap-3 p-3 rounded-lg bg-muted/50"
          >
            <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center shrink-0 mt-0.5">
              <span className="text-sm font-medium text-muted-foreground">
                {index + 1}
              </span>
            </div>
            <p className="text-sm text-foreground">{tip}</p>
          </motion.div>
        ))}
      </div>
      
      {/* Actions */}
      <div className="space-y-3">
        <Button
          onClick={() => {
            onRepeatDirections();
            onClose();
          }}
          className="w-full h-14 text-lg bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90"
        >
          <Volume2 className="w-5 h-5 mr-2" />
          {text.lostAction}
        </Button>
        <Button
          variant="outline"
          onClick={onClose}
          className="w-full h-12"
        >
          {text.gotIt}
        </Button>
      </div>
    </motion.div>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function PocketNavigation({
  sectionHint,
  stopTitle,
  walkingInstruction,
  galleryNumber,
  floor,
  isLastStop = false,
  onNext,
  onRepeatDirections,
  onImLost,
  language = "en",
}: PocketNavigationProps) {
  const [showLostHelp, setShowLostHelp] = useState(false);
  const text = UI_TEXT[language] || UI_TEXT.en;
  
  // Extract gallery number from sectionHint if not provided
  const extractedGallery = galleryNumber || extractGalleryNumber(sectionHint);
  
  const handleImLost = useCallback(() => {
    setShowLostHelp(true);
    onImLost?.();
  }, [onImLost]);
  
  return (
    <>
      {/* Lost help panel */}
      <AnimatePresence>
        {showLostHelp && (
          <LostHelpPanel
            onClose={() => setShowLostHelp(false)}
            onRepeatDirections={onRepeatDirections}
            sectionHint={sectionHint}
            galleryNumber={extractedGallery}
            language={language}
          />
        )}
      </AnimatePresence>
      
      {/* Main navigation card */}
      <Card className="border-2">
        <CardContent className="p-5">
          {/* Destination header */}
          <div className="flex items-start gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-[var(--terracotta)]/10 flex items-center justify-center shrink-0">
              <Navigation className="w-5 h-5 text-[var(--terracotta)]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-muted-foreground">
                {text.headToward}
              </p>
              <p className="font-medium text-foreground text-lg leading-tight truncate">
                {sectionHint}
              </p>
              
              {/* Big gallery number if available */}
              {extractedGallery && (
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-[var(--terracotta)]">
                    {extractedGallery}
                  </span>
                  {floor && (
                    <span className="text-sm text-muted-foreground">
                      • {text.floor} {floor}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
          
          {/* Walking instruction */}
          {walkingInstruction && (
            <div className="mb-4 p-3 rounded-lg bg-muted/50 flex items-start gap-3">
              <Footprints className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
              <p className="text-sm text-foreground leading-relaxed">
                {walkingInstruction}
              </p>
            </div>
          )}
          
          {/* Action buttons */}
          <div className="space-y-3">
            {/* Big Next button */}
            <Button
              onClick={onNext}
              className="w-full h-16 text-xl font-semibold bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90"
            >
              {isLastStop ? text.finish : text.next}
              <ChevronRight className="w-6 h-6 ml-2" />
            </Button>
            
            {/* Secondary actions */}
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={onRepeatDirections}
                className="flex-1 h-12"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                {text.repeatDirections}
              </Button>
              
              <Button
                variant="outline"
                onClick={handleImLost}
                className="h-12 px-4"
              >
                <HelpCircle className="w-4 h-4 mr-2" />
                {text.imLost}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </>
  );
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Extract gallery number from section hint
 * e.g., "European Paintings, Gallery 205" → "205"
 */
function extractGalleryNumber(sectionHint: string): string | undefined {
  const match = sectionHint.match(/gallery\s*(\d+[a-z]?)/i);
  return match ? match[1] : undefined;
}

// =============================================================================
// COMPACT NAVIGATION BAR (for inline use)
// =============================================================================

export interface CompactNavigationProps {
  sectionHint: string;
  galleryNumber?: string;
  onRepeatDirections: () => void;
  onImLost?: () => void;
  language?: "en" | "es" | "he";
}

export function CompactNavigation({
  sectionHint,
  galleryNumber,
  onRepeatDirections,
  onImLost,
  language = "en",
}: CompactNavigationProps) {
  const text = UI_TEXT[language] || UI_TEXT.en;
  const extractedGallery = galleryNumber || extractGalleryNumber(sectionHint);
  
  return (
    <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-muted/50">
      <div className="flex items-center gap-3 min-w-0">
        <MapPin className="w-5 h-5 text-[var(--terracotta)] shrink-0" />
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{text.headToward}</p>
          <p className="text-sm font-medium text-foreground truncate">
            {extractedGallery ? `${text.gallery} ${extractedGallery}` : sectionHint}
          </p>
        </div>
      </div>
      
      <div className="flex items-center gap-1 shrink-0">
        <Button
          variant="ghost"
          size="sm"
          onClick={onRepeatDirections}
          className="h-8 w-8 p-0"
        >
          <Volume2 className="w-4 h-4" />
        </Button>
        {onImLost && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onImLost}
            className="h-8 w-8 p-0"
          >
            <HelpCircle className="w-4 h-4" />
          </Button>
        )}
      </div>
    </div>
  );
}

export default PocketNavigation;

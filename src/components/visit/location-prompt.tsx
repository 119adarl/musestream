"use client";

/**
 * =============================================================================
 * LOCATION PROMPT — Opt-in UI for real-time position tracking
 * =============================================================================
 *
 * Two modes:
 *   1. OPT-IN banner: "Enable live position?" with Accept / Skip buttons.
 *   2. DENIAL message: A one-time note explaining the feature was skipped,
 *      shown briefly and then auto-dismissed.
 *
 * Privacy-first: the tour works perfectly without location. This is purely
 * an enhancement for the walking navigation experience.
 */

import React, { useEffect, useState } from "react";
import { useHydrated } from "@/hooks/use-hydrated";
import { motion, AnimatePresence } from "framer-motion";
import { MapPin, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { LocationPermission } from "@/hooks/use-location-tracking";

interface LocationPromptProps {
  permissionState: LocationPermission;
  isTracking: boolean;
  denialMessageShown: boolean;
  onEnable: () => void;
  onDismiss: () => void;
  language?: string;
}

const LABELS: Record<string, {
  title: string;
  subtitle: string;
  enable: string;
  skip: string;
  denied: string;
}> = {
  en: {
    title: "See yourself on the map?",
    subtitle: "We can show your position on the floorplan as you walk. No data leaves your device.",
    enable: "Enable",
    skip: "No thanks",
    denied: "Location was skipped. You can enable it later in tour settings.",
  },
  es: {
    title: "¿Ver tu posición en el mapa?",
    subtitle: "Podemos mostrar tu ubicación en el plano mientras caminas. Los datos no salen de tu dispositivo.",
    enable: "Activar",
    skip: "No, gracias",
    denied: "La ubicación fue omitida. Puedes activarla en los ajustes del tour.",
  },
  he: {
    title: "?לראות את עצמך על המפה",
    subtitle: ".נוכל להציג את מיקומך על תוכנית הקומה בזמן שאתה הולך. שום נתון לא עוזב את המכשיר שלך",
    enable: "הפעל",
    skip: "לא תודה",
    denied: ".המיקום דולג. ניתן להפעיל אותו בהגדרות הסיור",
  },
};

const OPT_IN_STORAGE_KEY = "musestream_location_prompted";

export function LocationPrompt({
  permissionState,
  isTracking,
  denialMessageShown,
  onEnable,
  onDismiss,
  language = "en",
}: LocationPromptProps) {
  const l = LABELS[language] ?? LABELS.en;
  const [visible, setVisible] = useState(false);
  const hydrated = useHydrated();

  // Has the visitor already answered the opt-in prompt this session?
  const alreadyPrompted = (() => {
    if (!hydrated) return true;
    try {
      return !!sessionStorage.getItem(OPT_IN_STORAGE_KEY);
    } catch {
      return false; /* sessionStorage unavailable */
    }
  })();
  const promptEligible = !isTracking && permissionState !== "unavailable" && !alreadyPrompted;

  // Permission denied: show the explanation for 5 s (once per denial)
  const deniedEligible = promptEligible && permissionState === "denied" && !denialMessageShown;
  const [deniedExpired, setDeniedExpired] = useState(false);
  const [prevDeniedEligible, setPrevDeniedEligible] = useState(deniedEligible);
  if (prevDeniedEligible !== deniedEligible) {
    setPrevDeniedEligible(deniedEligible);
    if (deniedEligible) setDeniedExpired(false);
  }
  const showDenied = deniedEligible && !deniedExpired;
  useEffect(() => {
    if (!deniedEligible) return;
    const timer = setTimeout(() => setDeniedExpired(true), 5000);
    return () => clearTimeout(timer);
  }, [deniedEligible]);

  // Show the opt-in prompt once per session (if not already tracking/denied)
  useEffect(() => {
    if (!promptEligible || permissionState === "denied") return;

    // Show after a short delay so the tour has time to load
    const timer = setTimeout(() => setVisible(true), 3000);
    return () => clearTimeout(timer);
  }, [promptEligible, permissionState]);

  const handleEnable = () => {
    setVisible(false);
    try { sessionStorage.setItem(OPT_IN_STORAGE_KEY, "true"); } catch { /* */ }
    onEnable();
  };

  const handleDismiss = () => {
    setVisible(false);
    try { sessionStorage.setItem(OPT_IN_STORAGE_KEY, "true"); } catch { /* */ }
    onDismiss();
  };

  return (
    <AnimatePresence>
      {/* Opt-in banner */}
      {visible && !isTracking && (
        <motion.div
          key="opt-in"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="fixed bottom-36 left-4 right-4 z-40 max-w-md mx-auto"
        >
          <div className="bg-card/95 backdrop-blur-sm border border-border rounded-2xl shadow-xl p-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center flex-shrink-0">
                <MapPin className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground">{l.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  {l.subtitle}
                </p>
                <div className="flex items-center gap-2 mt-3">
                  <Button
                    size="sm"
                    onClick={handleEnable}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-4"
                  >
                    <MapPin className="w-3 h-3 mr-1" />
                    {l.enable}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleDismiss}
                    className="text-xs text-muted-foreground"
                  >
                    {l.skip}
                  </Button>
                </div>
              </div>
              <button
                onClick={handleDismiss}
                className="p-1 rounded-full hover:bg-muted transition-colors"
              >
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
          </div>
        </motion.div>
      )}

      {/* One-time denial message */}
      {showDenied && (
        <motion.div
          key="denied"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          className="fixed bottom-36 left-4 right-4 z-40 max-w-md mx-auto"
        >
          <div className="bg-card/90 backdrop-blur-sm border border-border rounded-xl shadow-lg px-4 py-3">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <p className="text-xs text-muted-foreground">{l.denied}</p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

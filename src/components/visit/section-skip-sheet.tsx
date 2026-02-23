"use client";

import React, { useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ChevronRight,
  MapPin,
  Check,
  SkipForward,
  Layers,
} from "lucide-react";
import type { VisitPlan } from "@/types/tour";

interface TourSection {
  name: string;
  startIndex: number;
  endIndex: number;
  stopCount: number;
  stops: { index: number; title: string }[];
  floor?: string;
}

interface SectionSkipSheetProps {
  open: boolean;
  onClose: () => void;
  visitPlan: VisitPlan;
  currentStopIndex: number;
  onJumpToStop: (index: number) => void;
  language: string;
}

const T = {
  en: {
    title: "Tour sections",
    subtitle: "Jump to any section",
    current: "You are here",
    visited: "Visited",
    skipTo: "Skip to this section",
    stops: "stops",
    stop: "stop",
  },
  es: {
    title: "Secciones del tour",
    subtitle: "Salta a cualquier sección",
    current: "Estás aquí",
    visited: "Visitado",
    skipTo: "Saltar a esta sección",
    stops: "paradas",
    stop: "parada",
  },
  he: {
    title: "חלקי הסיור",
    subtitle: "קפוץ לכל חלק",
    current: "אתה כאן",
    visited: "ביקרת",
    skipTo: "דלג לחלק זה",
    stops: "תחנות",
    stop: "תחנה",
  },
} as const;
type Lang = keyof typeof T;

export function SectionSkipSheet({
  open,
  onClose,
  visitPlan,
  currentStopIndex,
  onJumpToStop,
  language,
}: SectionSkipSheetProps) {
  const t = T[(language in T ? language : "en") as Lang];
  const isRTL = language === "he";

  const sections = useMemo<TourSection[]>(() => {
    if (!visitPlan?.stops?.length) return [];

    const groups: TourSection[] = [];
    let currentSection: TourSection | null = null;

    for (let i = 0; i < visitPlan.stops.length; i++) {
      const stop = visitPlan.stops[i];
      const sectionName = stop.sectionHint?.split("·")[0]?.trim()
        || stop.sectionHint
        || "Gallery";

      const floorMatch = stop.sectionHint?.match(/(\d+)(?:st|nd|rd|th)?\s*(?:floor|level|piso|קומה)/i);
      const floor = floorMatch ? floorMatch[0] : undefined;

      if (!currentSection || currentSection.name !== sectionName) {
        currentSection = {
          name: sectionName,
          startIndex: i,
          endIndex: i,
          stopCount: 1,
          stops: [{ index: i, title: stop.title }],
          floor,
        };
        groups.push(currentSection);
      } else {
        currentSection.endIndex = i;
        currentSection.stopCount++;
        currentSection.stops.push({ index: i, title: stop.title });
      }
    }

    return groups;
  }, [visitPlan]);

  const handleJump = (index: number) => {
    onJumpToStop(index);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] bg-black/40"
            onClick={onClose}
          />

          {/* Sheet */}
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="fixed bottom-0 left-0 right-0 z-[81] bg-background rounded-t-3xl max-h-[80vh] flex flex-col safe-area-bottom"
            dir={isRTL ? "rtl" : "ltr"}
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-muted-foreground/20" />
            </div>

            {/* Header */}
            <div className="flex items-center justify-between px-5 pb-3">
              <div>
                <h2 className="font-serif text-lg text-foreground">{t.title}</h2>
                <p className="text-xs text-muted-foreground">{t.subtitle}</p>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-full hover:bg-muted transition-colors"
              >
                <X className="w-5 h-5 text-muted-foreground" />
              </button>
            </div>

            {/* Section list */}
            <div className="flex-1 overflow-y-auto px-5 pb-6">
              <div className="space-y-2">
                {sections.map((section, sIdx) => {
                  const isCurrent =
                    currentStopIndex >= section.startIndex &&
                    currentStopIndex <= section.endIndex;
                  const isVisited = currentStopIndex > section.endIndex;
                  const isFuture = currentStopIndex < section.startIndex;

                  return (
                    <motion.div
                      key={`${section.name}-${section.startIndex}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: sIdx * 0.04 }}
                      className={`rounded-2xl border overflow-hidden transition-colors ${
                        isCurrent
                          ? "border-[var(--terracotta)]/30 bg-[var(--terracotta)]/5"
                          : isVisited
                            ? "border-border/50 bg-muted/20"
                            : "border-border bg-background"
                      }`}
                    >
                      {/* Section header */}
                      <div className="flex items-center justify-between px-4 py-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                            isCurrent
                              ? "bg-[var(--terracotta)]/10"
                              : isVisited
                                ? "bg-green-100"
                                : "bg-muted"
                          }`}>
                            {isCurrent ? (
                              <MapPin className="w-4 h-4 text-[var(--terracotta)]" />
                            ) : isVisited ? (
                              <Check className="w-4 h-4 text-green-600" />
                            ) : (
                              <Layers className="w-4 h-4 text-muted-foreground" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className={`text-sm font-medium truncate ${
                              isVisited ? "text-muted-foreground" : "text-foreground"
                            }`}>
                              {section.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {section.stopCount} {section.stopCount === 1 ? t.stop : t.stops}
                              {section.floor ? ` · ${section.floor}` : ""}
                              {isCurrent ? ` · ${t.current}` : ""}
                              {isVisited ? ` · ${t.visited}` : ""}
                            </p>
                          </div>
                        </div>

                        {/* Skip button for future sections */}
                        {isFuture && (
                          <button
                            onClick={() => handleJump(section.startIndex)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--sage)] text-white text-xs font-medium hover:bg-[var(--sage)]/90 transition-colors shrink-0"
                          >
                            <SkipForward className="w-3.5 h-3.5" />
                            {t.skipTo}
                          </button>
                        )}
                      </div>

                      {/* Individual stops (expanded for current section) */}
                      {isCurrent && (
                        <div className="px-4 pb-3 space-y-1">
                          {section.stops.map((stop) => {
                            const isCurrentStop = stop.index === currentStopIndex;
                            const isStopVisited = stop.index < currentStopIndex;

                            return (
                              <button
                                key={stop.index}
                                onClick={() => handleJump(stop.index)}
                                disabled={isCurrentStop}
                                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-colors ${
                                  isCurrentStop
                                    ? "bg-[var(--terracotta)]/10 cursor-default"
                                    : "hover:bg-muted/50"
                                }`}
                              >
                                <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 text-[10px] font-bold ${
                                  isCurrentStop
                                    ? "bg-[var(--terracotta)] text-white"
                                    : isStopVisited
                                      ? "bg-green-100 text-green-700"
                                      : "bg-muted text-muted-foreground"
                                }`}>
                                  {isStopVisited ? (
                                    <Check className="w-3 h-3" />
                                  ) : (
                                    stop.index + 1
                                  )}
                                </div>
                                <span className={`text-sm truncate ${
                                  isCurrentStop
                                    ? "font-medium text-foreground"
                                    : isStopVisited
                                      ? "text-muted-foreground"
                                      : "text-foreground/80"
                                }`}>
                                  {stop.title}
                                </span>
                                {isCurrentStop && (
                                  <ChevronRight className="w-3.5 h-3.5 text-[var(--terracotta)] ml-auto shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Collapsed future section: show first stop title as preview */}
                      {isFuture && section.stops.length > 0 && (
                        <div className="px-4 pb-3">
                          <p className="text-xs text-muted-foreground truncate pl-11">
                            {section.stops[0].title}
                            {section.stops.length > 1
                              ? `, ${section.stops[1]?.title}…`
                              : ""}
                          </p>
                        </div>
                      )}
                    </motion.div>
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

"use client";

/**
 * =============================================================================
 * EXHIBITION BANNER — "Currently showing" on the start page
 * =============================================================================
 *
 * Displays active temporary exhibitions for a selected museum.
 * Shows: exhibition title, closing date, status badge, and tour mode selector.
 *
 * Variants:
 *   - "Now Showing" (green) — currently open
 *   - "Closing Soon" (red) — ends within 14 days
 *   - "Coming Soon" (blue) — not yet open
 *
 * =============================================================================
 */

import type { Language } from "@/lib/i18n/languages";
import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Calendar, Clock, Sparkles, Image, Check, ChevronRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { resilientFetchJSON } from "@/lib/network/resilient-fetch";
import type { ExhibitionBanner as ExhibitionBannerData } from "@/lib/exhibition-engine";
import type { ExhibitionTourMode } from "@/lib/exhibition-engine";

// =============================================================================
// LOCALIZED COPY
// =============================================================================

const T = {
  en: {
    currentlyShowing: "Currently showing",
    closingSoon: "Don't miss it",
    comingSoon: "Coming soon",
    artworks: "artworks",
    includeTour: "Include in tour",
    exhibitionOnly: "Exhibition only",
    exhibitionFocused: "Exhibition focus",
    blended: "Mix with collection",
    permanentPeek: "Quick peek",
    daysLeft: "days left",
    endsSoon: "Ends soon!",
  },
  es: {
    currentlyShowing: "Ahora en exhibición",
    closingSoon: "No te lo pierdas",
    comingSoon: "Próximamente",
    artworks: "obras",
    includeTour: "Incluir en el tour",
    exhibitionOnly: "Solo la exhibición",
    exhibitionFocused: "Enfoque en exhibición",
    blended: "Mezclar con colección",
    permanentPeek: "Un vistazo rápido",
    daysLeft: "días restantes",
    endsSoon: "¡Termina pronto!",
  },
  he: {
    currentlyShowing: "מוצג כעת",
    closingSoon: "אל תפספסו",
    comingSoon: "בקרוב",
    artworks: "יצירות",
    includeTour: "לכלול בסיור",
    exhibitionOnly: "רק התערוכה",
    exhibitionFocused: "דגש על התערוכה",
    blended: "שילוב עם האוסף",
    permanentPeek: "הצצה קצרה",
    daysLeft: "ימים נותרו",
    endsSoon: "!נגמר בקרוב",
  },
} as const;
type Lang = keyof typeof T;

// =============================================================================
// TOUR MODE OPTIONS
// =============================================================================

interface TourModeOption {
  mode: ExhibitionTourMode;
  labelKey: keyof typeof T.en;
  description: string;
}

const TOUR_MODES: TourModeOption[] = [
  { mode: "exhibition_focused", labelKey: "exhibitionFocused", description: "60-70% exhibition, rest permanent" },
  { mode: "blended", labelKey: "blended", description: "50/50 mix" },
  { mode: "exhibition_only", labelKey: "exhibitionOnly", description: "100% exhibition" },
  { mode: "permanent_with_peek", labelKey: "permanentPeek", description: "Mainly permanent, 1-2 exhibition highlights" },
];

// =============================================================================
// STATUS COLORS
// =============================================================================

const STATUS_STYLES: Record<string, string> = {
  green: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  red: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  blue: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
};

// =============================================================================
// PROPS
// =============================================================================

export interface ExhibitionBannerProps {
  /** Museum ID to fetch exhibitions for */
  museumId: string;
  /** Language */
  language?: string;
  /** Called when user selects an exhibition tour mode */
  onSelectExhibition?: (exhibitionId: string, mode: ExhibitionTourMode) => void;
  /** Currently selected exhibition ID */
  selectedExhibitionId?: string;
  /** Currently selected mode */
  selectedMode?: ExhibitionTourMode;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function ExhibitionBanner({
  museumId,
  language = "en",
  onSelectExhibition,
  selectedExhibitionId,
  selectedMode,
}: ExhibitionBannerProps) {
  const t = T[(language in T ? language : "en") as Lang];
  const isRTL = language === "he";

  // Result of the last completed fetch, tagged with the request it answers;
  // "loading" is simply "no result for the current request yet".
  const requestKey = `${museumId}|${language}`;
  const [result, setResult] = useState<{ key: string; banners: ExhibitionBannerData[] } | null>(null);
  const loading = result?.key !== requestKey;
  const banners = loading || !result ? [] : result.banners;
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Fetch exhibition banners
  useEffect(() => {
    if (!museumId) return;

    let cancelled = false;

    resilientFetchJSON<{ banners: ExhibitionBannerData[] }>(
      `/api/exhibitions?museumId=${encodeURIComponent(museumId)}&banners=true&language=${language}`,
      { circuitKey: "musestream:exhibitions" },
    ).then(response => {
      if (cancelled) return;
      setResult({ key: requestKey, banners: response.data?.banners ?? [] });
    }).catch(() => {
      if (!cancelled) setResult({ key: requestKey, banners: [] });
    });

    return () => { cancelled = true; };
  }, [museumId, language, requestKey]);

  const handleToggleExpand = useCallback((id: string) => {
    setExpandedId(prev => prev === id ? null : id);
  }, []);

  const handleSelectMode = useCallback((exhibitionId: string, mode: ExhibitionTourMode) => {
    onSelectExhibition?.(exhibitionId, mode);
  }, [onSelectExhibition]);

  // Don't render if no exhibitions
  if (loading || banners.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15, duration: 0.35 }}
      className="space-y-3"
      dir={isRTL ? "rtl" : "ltr"}
    >
      {banners.map((banner) => {
        const isExpanded = expandedId === banner.exhibitionId;
        const isSelected = selectedExhibitionId === banner.exhibitionId;
        const statusStyle = STATUS_STYLES[banner.statusColor] || STATUS_STYLES.green;

        return (
          <Card
            key={banner.exhibitionId}
            className={`overflow-hidden border transition-all ${
              isSelected
                ? "border-[var(--terracotta)]/50 bg-[var(--terracotta)]/5"
                : "border-border hover:border-[var(--sage)]/30"
            }`}
          >
            <CardContent className="p-4">
              {/* Main row */}
              <button
                onClick={() => handleToggleExpand(banner.exhibitionId)}
                className="w-full flex items-start gap-3 text-left"
              >
                {/* Icon */}
                <div className="w-10 h-10 rounded-xl bg-[var(--terracotta)]/10 flex items-center justify-center shrink-0 mt-0.5">
                  <Image className="w-5 h-5 text-[var(--terracotta)]" />
                </div>

                <div className="flex-1 min-w-0">
                  {/* Status badge + label */}
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide ${statusStyle}`}>
                      {banner.statusBadge}
                    </span>
                    {banner.daysRemaining !== null && banner.daysRemaining > 0 && banner.daysRemaining <= 14 && (
                      <span className="text-[10px] text-red-500 font-medium">
                        {banner.daysRemaining} {t.daysLeft}
                      </span>
                    )}
                  </div>

                  {/* Title */}
                  <p className="text-sm font-semibold text-foreground leading-snug">
                    {banner.title}
                  </p>

                  {/* Date + artwork count */}
                  <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                    {banner.dateLabel && (
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {banner.dateLabel}
                      </span>
                    )}
                    {banner.artworkCount > 0 && (
                      <span className="flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        {banner.artworkCount} {t.artworks}
                      </span>
                    )}
                  </div>
                </div>

                {/* Expand chevron */}
                <ChevronRight
                  className={`w-4 h-4 text-muted-foreground shrink-0 mt-3 transition-transform ${
                    isExpanded ? "rotate-90" : ""
                  }`}
                />
              </button>

              {/* Expanded: Tour mode selector */}
              <AnimatePresence>
                {isExpanded && banner.canGenerateTour && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="mt-3 pt-3 border-t border-border"
                  >
                    <p className="text-xs font-medium text-muted-foreground mb-2">
                      {t.includeTour}
                    </p>
                    <div className="space-y-2">
                      {TOUR_MODES.map((opt) => (
                        <button
                          key={opt.mode}
                          onClick={() => handleSelectMode(banner.exhibitionId, opt.mode)}
                          className={`w-full p-2.5 rounded-lg border transition-all text-left ${
                            isSelected && selectedMode === opt.mode
                              ? "border-[var(--terracotta)] bg-[var(--terracotta)]/8"
                              : "border-border hover:border-[var(--terracotta)]/30"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className={`text-xs font-medium ${
                              isSelected && selectedMode === opt.mode
                                ? "text-[var(--terracotta)]"
                                : "text-foreground"
                            }`}>
                              {t[opt.labelKey]}
                            </span>
                            {isSelected && selectedMode === opt.mode && (
                              <Check className="w-3.5 h-3.5 text-[var(--terracotta)]" />
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </CardContent>
          </Card>
        );
      })}
    </motion.div>
  );
}

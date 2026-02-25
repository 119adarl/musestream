"use client";

/**
 * =============================================================================
 * EXHIBITION COUNTDOWN BADGE
 * =============================================================================
 *
 * A small pill badge displayed on tour stops that belong to a temporary
 * exhibition. Shows how many days remain before the exhibition closes.
 *
 * Visual states:
 *   - > 30 days: green — "Showing through [date]"
 *   - 8-30 days: amber — "Ends in X days"
 *   - 1-7 days: red pulsing — "Ends in X days!"
 *   - 0 days: red — "Last day!"
 *   - negative: muted — "Exhibition ended"
 *
 * =============================================================================
 */

import type { Language } from "@/lib/i18n/languages";
import React, { useMemo } from "react";
import { motion } from "framer-motion";
import { Clock, Calendar, AlertTriangle } from "lucide-react";

// =============================================================================
// LOCALIZED COPY
// =============================================================================

const T = {
  en: {
    endsIn: "Ends in",
    days: "days",
    day: "day",
    lastDay: "Last day!",
    showingThrough: "Through",
    ended: "Exhibition ended",
    temporaryExhibition: "Temporary exhibition",
  },
  es: {
    endsIn: "Termina en",
    days: "días",
    day: "día",
    lastDay: "¡Último día!",
    showingThrough: "Hasta",
    ended: "Exposición terminada",
    temporaryExhibition: "Exposición temporal",
  },
  he: {
    endsIn: "נגמר בעוד",
    days: "ימים",
    day: "יום",
    lastDay: "!יום אחרון",
    showingThrough: "עד",
    ended: "התערוכה הסתיימה",
    temporaryExhibition: "תערוכה זמנית",
  },
} as const;

type Lang = keyof typeof T;

// =============================================================================
// PROPS
// =============================================================================

export interface ExhibitionCountdownBadgeProps {
  /** ISO date string when the exhibition ends */
  endDate: string;
  /** Exhibition title (for tooltip/accessibility) */
  exhibitionTitle?: string;
  /** Language */
  language?: string;
  /** Compact mode — just the countdown, no icon */
  compact?: boolean;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function ExhibitionCountdownBadge({
  endDate,
  exhibitionTitle,
  language = "en",
  compact = false,
}: ExhibitionCountdownBadgeProps) {
  const t = T[(language in T ? language : "en") as Lang];
  const isRTL = language === "he";

  const { daysRemaining, label, colorClass, shouldPulse, Icon } = useMemo(() => {
    const now = new Date();
    const end = new Date(endDate);
    const diffMs = end.getTime() - now.getTime();
    const days = Math.ceil(diffMs / (24 * 60 * 60 * 1000));

    let lbl: string;
    let color: string;
    let pulse = false;
    let icon = Calendar;

    if (days < 0) {
      lbl = t.ended;
      color = "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400";
      icon = Clock;
    } else if (days === 0) {
      lbl = t.lastDay;
      color = "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400";
      pulse = true;
      icon = AlertTriangle;
    } else if (days <= 7) {
      lbl = `${t.endsIn} ${days} ${days === 1 ? t.day : t.days}!`;
      color = "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400";
      pulse = true;
      icon = AlertTriangle;
    } else if (days <= 30) {
      lbl = `${t.endsIn} ${days} ${t.days}`;
      color = "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400";
      icon = Clock;
    } else {
      const formatted = end.toLocaleDateString(
        language === "es" ? "es-ES" : language === "he" ? "he-IL" : "en-US",
        { month: "short", day: "numeric" },
      );
      lbl = `${t.showingThrough} ${formatted}`;
      color = "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400";
      icon = Calendar;
    }

    return { daysRemaining: days, label: lbl, colorClass: color, shouldPulse: pulse, Icon: icon };
  }, [endDate, t, language]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${colorClass} ${
        shouldPulse ? "animate-pulse" : ""
      }`}
      dir={isRTL ? "rtl" : "ltr"}
      title={exhibitionTitle ? `${t.temporaryExhibition}: ${exhibitionTitle}` : t.temporaryExhibition}
      role="status"
      aria-label={label}
    >
      {!compact && <Icon className="w-3 h-3 shrink-0" />}
      <span>{label}</span>
    </motion.div>
  );
}

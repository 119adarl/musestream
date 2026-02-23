"use client";

/**
 * =============================================================================
 * STOP SOURCES VIEW — Per-stop provenance and citations
 * =============================================================================
 *
 * Shows:
 *   1. Confidence label (High / Medium / Low) with color coding
 *   2. Data provenance tier (Museum-verified / Curated / General)
 *   3. Source references with optional URLs
 *   4. Provenance note (if any)
 *
 * Design: Optional, non-intrusive. Collapsed by default behind a small
 * "Sources" link. Scholars and researchers can expand; casual visitors
 * never notice it.
 */

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BookOpen, ExternalLink, ShieldCheck, ChevronDown, ChevronUp, AlertTriangle, Info } from "lucide-react";
import type { StopProvenance, ConfidenceLevel, DataProvenance } from "@/types/tour-stop";
import { useI18n } from "@/lib/i18n/context";

// ── Localised labels ─────────────────────────────────────────────────────────

const L: Record<string, {
  sources: string;
  confidence: string;
  dataTier: string;
  high: string;
  medium: string;
  low: string;
  museumVerified: string;
  curatedVerified: string;
  scholarly: string;
  webSourced: string;
  generalContext: string;
  noSources: string;
  accessedAt: string;
  note: string;
}> = {
  en: {
    sources: "Sources",
    confidence: "Confidence",
    dataTier: "Data tier",
    high: "High",
    medium: "Medium",
    low: "Low",
    museumVerified: "Museum-verified records",
    curatedVerified: "Curated and cross-checked",
    scholarly: "Academic / scholarly sources",
    webSourced: "Published web sources",
    generalContext: "General historical knowledge",
    noSources: "No specific sources available for this stop.",
    accessedAt: "Accessed",
    note: "Note",
  },
  es: {
    sources: "Fuentes",
    confidence: "Confianza",
    dataTier: "Nivel de datos",
    high: "Alta",
    medium: "Media",
    low: "Baja",
    museumVerified: "Registros verificados del museo",
    curatedVerified: "Curados y verificados",
    scholarly: "Fuentes académicas / escolares",
    webSourced: "Fuentes web publicadas",
    generalContext: "Conocimiento histórico general",
    noSources: "No hay fuentes específicas disponibles para esta parada.",
    accessedAt: "Consultado",
    note: "Nota",
  },
  he: {
    sources: "מקורות",
    confidence: "רמת ביטחון",
    dataTier: "שכבת נתונים",
    high: "גבוהה",
    medium: "בינונית",
    low: "נמוכה",
    museumVerified: "רשומות מאומתות של המוזיאון",
    curatedVerified: "אצורים ובדוקים",
    scholarly: "מקורות אקדמיים / מחקריים",
    webSourced: "מקורות אינטרנט מפורסמים",
    generalContext: "ידע היסטורי כללי",
    noSources: "אין מקורות ספציפיים זמינים לתחנה זו.",
    accessedAt: "נצפה",
    note: "הערה",
  },
};

// ── Confidence badge colours ─────────────────────────────────────────────────

const CONFIDENCE_COLOURS: Record<ConfidenceLevel, string> = {
  high: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300",
  medium: "bg-amber-100 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300",
  low: "bg-red-100 text-red-800 dark:bg-red-950/30 dark:text-red-300",
};

const TIER_LABELS: Record<DataProvenance, (l: typeof L.en) => string> = {
  "museum-verified": (l) => l.museumVerified,
  "curated-verified": (l) => l.curatedVerified,
  "scholarly": (l) => l.scholarly,
  "web-sourced": (l) => l.webSourced,
  "general-context": (l) => l.generalContext,
};

// ── Component ────────────────────────────────────────────────────────────────

interface StopSourcesViewProps {
  provenance: StopProvenance;
  /** When true, the component renders in scholarly mode (expanded by default) */
  scholarlyMode?: boolean;
  /** Data staleness — shows a yellow warning badge when "stale" */
  staleness?: "fresh" | "aging" | "stale";
}

export function StopSourcesView({ provenance, scholarlyMode = false, staleness }: StopSourcesViewProps) {
  const { language } = useI18n();
  const l = L[language] ?? L.en;
  const [expanded, setExpanded] = useState(scholarlyMode);

  const confidenceLabel = l[provenance.confidence] || l.medium;
  const tierLabel = TIER_LABELS[provenance.provenance]?.(l) ?? l.generalContext;

  return (
    <div className="mt-2">
      {/* Toggle button — small, non-intrusive */}
      <button
        onClick={() => setExpanded((prev) => !prev)}
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
        aria-expanded={expanded}
      >
        <BookOpen className="w-3.5 h-3.5" />
        <span>{l.sources}</span>
        {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-2 space-y-3 p-3 rounded-xl bg-muted/40 border border-border/50 text-xs">
              {/* Confidence + Tier row */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Confidence badge */}
                <div className="flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-muted-foreground">{l.confidence}:</span>
                  <span className={`px-2 py-0.5 rounded-full font-medium ${CONFIDENCE_COLOURS[provenance.confidence]}`}>
                    {confidenceLabel}
                  </span>
                </div>

                {/* Tier */}
                <div className="flex items-center gap-1 text-muted-foreground">
                  <Info className="w-3 h-3" />
                  <span>{tierLabel}</span>
                </div>

                {/* Stale data warning */}
                {staleness === "stale" && (
                  <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-yellow-100 dark:bg-yellow-900/20 border border-yellow-300 dark:border-yellow-700">
                    <AlertTriangle className="w-3 h-3 text-yellow-600 dark:text-yellow-400" />
                    <span className="text-yellow-700 dark:text-yellow-400 font-medium text-[10px]">
                      {language === "es" ? "Datos antiguos" : language === "he" ? "נתונים ישנים" : "Stale data"}
                    </span>
                  </div>
                )}
              </div>

              {/* Sources list */}
              {provenance.sources && provenance.sources.length > 0 ? (
                <div className="space-y-1.5">
                  {provenance.sources.map((src, i) => (
                    <div key={i} className="flex items-start gap-2 text-foreground/80">
                      <span className="mt-0.5 shrink-0 w-1.5 h-1.5 rounded-full bg-muted-foreground/40" />
                      <div className="flex-1 min-w-0">
                        <span className="font-medium">{src.name}</span>
                        {src.url && (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-0.5 ml-1.5 text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" />
                            link
                          </a>
                        )}
                        {src.accessedAt && (
                          <span className="ml-2 text-muted-foreground">
                            {l.accessedAt}: {src.accessedAt}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground italic">{l.noSources}</p>
              )}

              {/* Provenance note */}
              {provenance.note && (
                <div className="flex items-start gap-1.5 text-muted-foreground pt-1 border-t border-border/30">
                  <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
                  <p>{l.note}: {provenance.note}</p>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

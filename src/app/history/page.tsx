"use client";

/**
 * =============================================================================
 * TOUR HISTORY PAGE — "My Tours"
 * =============================================================================
 *
 * Displays completed tours from two localStorage stores:
 *   1. first-tour-success.ts  → TourCompletion (basic, 50-item cap)
 *   2. visit-summary.ts       → VisitSummaryData (rich, 20-item cap)
 *
 * The page merges both sources, deduplicating by museum + date, and shows a
 * unified card for each tour.  When the 50-tour cap is approaching, a clear
 * notice explains what will happen (oldest tour removed first).
 *
 * Design principles:
 *   - No copy references data the user cannot access
 *   - Cap notice only shown when history has entries
 *   - "Oldest removed first" is stated plainly
 *   - Language shown per tour (when available)
 */

import type { Language } from "@/lib/i18n/languages";
import { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  ArrowLeft,
  Clock,
  Trash2,
  Footprints,
  Sparkles,
  Globe,
  AlertCircle,
  BarChart3,
  Info,
} from "lucide-react";
import {
  getTourSuccessHistory,
  type TourCompletion,
} from "@/lib/first-tour-success";
import { getVisitHistory, type VisitSummaryData } from "@/lib/visit-summary";
import { useI18n } from "@/lib/i18n/context";
import { useHydrated } from "@/hooks/use-hydrated";
import type { UILanguage } from "@/lib/i18n/languages";
import { langRecord } from "@/lib/i18n/languages";

// =============================================================================
// LOCALISED COPY
// =============================================================================

interface HistoryCopy {
  title: string;
  empty: string;
  emptyHint: string;
  startTour: string;
  stops: string;
  minutes: string;
  delete: string;
  deleteConfirm: string;
  cancel: string;
  totalTours: string;
  completion: string;
  questions: string;
  capNotice: string;
  capExplain: string;
  nearCap: string;
  oldestLabel: string;
}

const COPY: Partial<Record<UILanguage, HistoryCopy>> & Record<"en", HistoryCopy> = {
  en: {
    title: "My Tours",
    empty: "No tours yet",
    emptyHint:
      "Your completed tours will appear here. Start your first tour to begin!",
    startTour: "Start a tour",
    stops: "stops",
    minutes: "min",
    delete: "Remove",
    deleteConfirm: "Remove this tour from your history?",
    cancel: "Cancel",
    totalTours: "tours completed",
    completion: "complete",
    questions: "questions",
    capNotice: "Your device stores up to 50 tours.",
    capExplain:
      "When the limit is reached, the oldest tour is automatically removed to make room for new ones.",
    nearCap: "Almost full — your oldest tour will be replaced next.",
    oldestLabel: "Oldest — will be replaced next",
  },
  es: {
    title: "Mis Recorridos",
    empty: "Aún no hay recorridos",
    emptyHint:
      "Tus recorridos completados aparecerán aquí. ¡Inicia tu primer recorrido!",
    startTour: "Iniciar un recorrido",
    stops: "paradas",
    minutes: "min",
    delete: "Eliminar",
    deleteConfirm: "¿Eliminar este recorrido de tu historial?",
    cancel: "Cancelar",
    totalTours: "recorridos completados",
    completion: "completado",
    questions: "preguntas",
    capNotice: "Tu dispositivo almacena hasta 50 recorridos.",
    capExplain:
      "Cuando se alcance el límite, el recorrido más antiguo se elimina automáticamente para dar espacio a los nuevos.",
    nearCap: "Casi lleno — tu recorrido más antiguo se reemplazará a continuación.",
    oldestLabel: "El más antiguo — será reemplazado",
  },
  he: {
    title: "הסיורים שלי",
    empty: "עדיין אין סיורים",
    emptyHint: "הסיורים שהשלמת יופיעו כאן. התחל את הסיור הראשון שלך!",
    startTour: "התחל סיור",
    stops: "תחנות",
    minutes: "דק׳",
    delete: "הסרה",
    deleteConfirm: "להסיר את הסיור הזה מההיסטוריה?",
    cancel: "ביטול",
    totalTours: "סיורים הושלמו",
    completion: "הושלם",
    questions: "שאלות",
    capNotice: "המכשיר שלך שומר עד 50 סיורים.",
    capExplain:
      "כשהמגבלה מגיעה, הסיור הישן ביותר מוסר אוטומטית כדי לפנות מקום לחדשים.",
    nearCap: "כמעט מלא — הסיור הישן ביותר שלך יוחלף בהמשך.",
    oldestLabel: "הישן ביותר — יוחלף הבא",
  },
};

// =============================================================================
// LANGUAGE DISPLAY NAMES (for the per-tour badge)
// =============================================================================

const LANG_NAMES: Record<string, Record<string, string>> = {
  en: langRecord({ en: "English", es: "Spanish", he: "Hebrew" }),
  es: langRecord({ en: "Inglés", es: "Español", he: "Hebreo" }),
  he: langRecord({ en: "אנגלית", es: "ספרדית", he: "עברית" }),
};

function getLangName(tourLang: string, uiLang: string): string {
  return LANG_NAMES[uiLang]?.[tourLang] ?? tourLang.toUpperCase();
}

// =============================================================================
// STORAGE KEY (must match first-tour-success.ts)
// =============================================================================

const STORAGE_KEY = "museumguide:tour_completions";
const MAX_STORED = 50;

// =============================================================================
// MERGED TOUR TYPE — unifies both sources into a single display model
// =============================================================================

interface MergedTour {
  /** From first-tour-success (primary) */
  museumId: string;
  museumName: string;
  stopsVisited: number;
  totalStops: number;
  durationMin: number;
  completedAt: string;
  language?: string;
  /** Index in the first-tour-success completions array (for deletion) */
  completionIndex: number;
  /** Enrichment from visit-summary (if matched) */
  completionPercent?: number;
  questionsAsked?: number;
  topInterests?: string[];
  shareableQuote?: string;
  highlights?: Array<{ title: string; section: string }>;
}

/**
 * Merge the two history stores into one unified list.
 * Primary source: first-tour-success (authoritative list, used for deletion).
 * Enrichment: visit-summary (richer data, matched by museumId + date proximity).
 */
function mergeHistories(
  completions: TourCompletion[],
  richHistory: VisitSummaryData[],
): MergedTour[] {
  return completions.map((tour, index) => {
    const merged: MergedTour = {
      museumId: tour.museumId,
      museumName: tour.museumName,
      stopsVisited: tour.stopsVisited,
      totalStops: tour.totalStops,
      durationMin: tour.durationMin,
      completedAt: tour.completedAt,
      language: tour.language,
      completionIndex: index,
    };

    // Try to find a matching rich summary (same museum, within 5 minutes of each other)
    const tourTime = new Date(tour.completedAt).getTime();
    const match = richHistory.find((v) => {
      if (v.museum.id !== tour.museumId) return false;
      const vTime = new Date(v.date).getTime();
      return Math.abs(vTime - tourTime) < 5 * 60 * 1000; // 5-minute window
    });

    if (match) {
      merged.completionPercent = match.completionPercent;
      merged.questionsAsked = match.questionsAsked;
      merged.topInterests = match.topInterests;
      merged.shareableQuote = match.shareableQuote;
      merged.highlights = match.highlights?.slice(0, 3).map((h) => ({
        title: h.title,
        section: h.section,
      }));
    } else {
      // Compute completion percent from basic data
      merged.completionPercent = Math.round(
        (tour.stopsVisited / Math.max(tour.totalStops, 1)) * 100,
      );
    }

    return merged;
  });
}

// =============================================================================
// COMPONENT
// =============================================================================

export default function HistoryPage() {
  const router = useRouter();
  const { language } = useI18n();
  const copy = COPY[(language as UILanguage) ?? "en"] ?? COPY.en;
  const isRTL = language === "he";

  // History lives in localStorage: read it once hydrated; a deletion
  // replaces it with the re-merged result.
  const hydrated = useHydrated();
  const [afterDelete, setAfterDelete] = useState<{ tours: MergedTour[]; totalCompleted: number } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  // Load and merge both history stores
  const stored = useMemo<{ tours: MergedTour[]; totalCompleted: number }>(() => {
    if (!hydrated) return { tours: [], totalCompleted: 0 };
    const successData = getTourSuccessHistory();
    const richHistory = getVisitHistory();
    return {
      tours: mergeHistories(successData.completions, richHistory),
      totalCompleted: successData.totalCompleted,
    };
  }, [hydrated]);
  const { tours, totalCompleted } = afterDelete ?? stored;

  // Delete a single completion by its original index
  const handleDelete = useCallback(
    (completionIndex: number) => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        const data = JSON.parse(raw);
        if (!Array.isArray(data.completions)) return;
        data.completions.splice(completionIndex, 1);
        data.totalCompleted = Math.max(0, (data.totalCompleted || 0) - 1);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

        // Re-merge after deletion
        const richHistory = getVisitHistory();
        setAfterDelete({
          tours: mergeHistories(data.completions, richHistory),
          totalCompleted: data.totalCompleted,
        });
      } catch {
        /* localStorage error — non-critical */
      }
      setConfirmDelete(null);
    },
    [],
  );

  const formatDate = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString(
        language === "he" ? "he-IL" : language === "es" ? "es-ES" : "en-US",
        { weekday: "short", month: "short", day: "numeric", year: "numeric" },
      );
    } catch {
      return iso;
    }
  };

  const formatTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString(
        language === "he" ? "he-IL" : language === "es" ? "es-ES" : "en-US",
        { hour: "2-digit", minute: "2-digit" },
      );
    } catch {
      return "";
    }
  };

  // Cap state
  const storedCount = tours.length;
  const isNearCap = storedCount >= 45;
  const isAtCap = storedCount >= MAX_STORED;
  const showCapNotice = storedCount > 0;

  return (
    <main
      className="min-h-dvh bg-background flex flex-col"
      dir={isRTL ? "rtl" : "ltr"}
    >
      {/* ── Header ── */}
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="px-5 pt-10 pb-4 safe-area-top"
      >
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/")}
            className="p-2 -ml-2 min-w-[44px] min-h-[44px] flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <h1 className="text-2xl font-serif text-foreground">{copy.title}</h1>
            {totalCompleted > 0 && (
              <p className="text-sm text-muted-foreground">
                {totalCompleted} {copy.totalTours}
              </p>
            )}
          </div>
        </div>
      </motion.header>

      {/* ── Content ── */}
      <div className="flex-1 px-5 pb-8">
        {tours.length === 0 ? (
          /* ── Empty state ── */
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center text-center px-6 py-16"
          >
            <div className="w-16 h-16 rounded-full bg-[var(--terracotta)]/10 flex items-center justify-center mb-4">
              <Sparkles className="w-8 h-8 text-[var(--terracotta)]" />
            </div>
            <h2 className="text-lg font-serif text-foreground mb-2">
              {copy.empty}
            </h2>
            <p className="text-sm text-muted-foreground mb-6 max-w-xs">
              {copy.emptyHint}
            </p>
            <Button
              onClick={() => router.push("/")}
              className="h-12 px-8 bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white rounded-xl"
            >
              {copy.startTour}
            </Button>
          </motion.div>
        ) : (
          <div className="space-y-3">
            {/* ── Tour cards ── */}
            {tours.map((tour, displayIndex) => {
              const isOldest = displayIndex === tours.length - 1;
              const pct = tour.completionPercent ?? 0;

              return (
                <motion.div
                  key={`${tour.completedAt}-${tour.completionIndex}`}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: displayIndex * 0.04 }}
                >
                  <Card className="rounded-xl border bg-card overflow-hidden">
                    {/* ── Completion progress bar (subtle top edge) ── */}
                    <div className="h-1 bg-muted">
                      <div
                        className="h-full bg-gradient-to-r from-[var(--terracotta)] to-[var(--sage)] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        {/* ── Tour info ── */}
                        <div className="flex-1 min-w-0">
                          <h3 className="font-serif text-base text-foreground truncate">
                            {tour.museumName}
                          </h3>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {formatDate(tour.completedAt)}
                            <span className="mx-1.5 opacity-40">·</span>
                            {formatTime(tour.completedAt)}
                          </p>

                          {/* ── Stats row ── */}
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2">
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Footprints className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {tour.stopsVisited}/{tour.totalStops} {copy.stops}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                ~{tour.durationMin} {copy.minutes}
                              </span>
                            </div>
                            {pct > 0 && (
                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <BarChart3 className="w-3.5 h-3.5 shrink-0" />
                                <span>{pct}% {copy.completion}</span>
                              </div>
                            )}
                            {tour.questionsAsked != null && tour.questionsAsked > 0 && (
                              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                                <span>{tour.questionsAsked} {copy.questions}</span>
                              </div>
                            )}
                          </div>

                          {/* ── Language badge ── */}
                          {tour.language && (
                            <div className="mt-2">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-muted text-[10px] font-medium text-muted-foreground">
                                <Globe className="w-3 h-3" />
                                {getLangName(tour.language, language)}
                              </span>
                            </div>
                          )}

                          {/* ── Interests (from rich data) ── */}
                          {tour.topInterests && tour.topInterests.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                              {tour.topInterests.slice(0, 3).map((interest, i) => (
                                <span
                                  key={i}
                                  className="px-2 py-0.5 rounded-full bg-[var(--sage)]/10 text-[var(--sage)] text-[10px] font-medium"
                                >
                                  {interest}
                                </span>
                              ))}
                            </div>
                          )}

                          {/* ── Oldest tour indicator (only when near cap) ── */}
                          {isOldest && isNearCap && (
                            <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-2 flex items-center gap-1">
                              <AlertCircle className="w-3 h-3 shrink-0" />
                              {copy.oldestLabel}
                            </p>
                          )}
                        </div>

                        {/* ── Delete button ── */}
                        <button
                          onClick={() => setConfirmDelete(tour.completionIndex)}
                          className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center text-muted-foreground/50 hover:text-destructive transition-colors rounded-lg"
                          aria-label={copy.delete}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* ── Delete confirmation ── */}
                      <AnimatePresence>
                        {confirmDelete === tour.completionIndex && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            className="mt-3 pt-3 border-t flex items-center justify-between gap-2"
                          >
                            <p className="text-xs text-muted-foreground flex-1">
                              {copy.deleteConfirm}
                            </p>
                            <div className="flex gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setConfirmDelete(null)}
                                className="min-h-[36px] text-xs"
                              >
                                {copy.cancel}
                              </Button>
                              <Button
                                variant="destructive"
                                size="sm"
                                onClick={() => handleDelete(tour.completionIndex)}
                                className="min-h-[36px] text-xs"
                              >
                                {copy.delete}
                              </Button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}

            {/* ── Storage cap notice (only when history is non-empty) ── */}
            {showCapNotice && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.3 }}
                className={`mt-4 p-3 rounded-xl border text-xs leading-relaxed ${
                  isNearCap || isAtCap
                    ? "bg-amber-50/50 dark:bg-amber-950/20 border-amber-200/50 dark:border-amber-800/30 text-amber-700 dark:text-amber-400"
                    : "bg-muted/30 border-border/50 text-muted-foreground"
                }`}
              >
                <div className="flex items-start gap-2">
                  <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <div>
                    <p className="font-medium">
                      {copy.capNotice}
                      <span className="font-normal opacity-80 ml-1">
                        ({storedCount}/{MAX_STORED})
                      </span>
                    </p>
                    <p className="mt-1 opacity-80">
                      {isNearCap ? copy.nearCap : copy.capExplain}
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

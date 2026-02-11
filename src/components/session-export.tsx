"use client";

/**
 * =============================================================================
 * SESSION EXPORT — Researcher-grade tour data export
 * =============================================================================
 *
 * Generates a JSON export of the tour session that includes:
 *   - Museum info, tour metadata (no PII)
 *   - Stops visited: title, section, confidence, source tier, time spent
 *   - Questions asked with grounding status
 *   - Privacy notice
 *
 * The export file can be used for educational research, museum analytics,
 * or scholarly citation. It NEVER includes personally identifiable data.
 */

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FileDown, Copy, Check, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";
import { getExportPrivacyNotice, type SessionExport } from "@/lib/institutional-config";
import type { Language } from "@/lib/i18n/languages";

// ── Localised labels ─────────────────────────────────────────────────────────

const EL: Record<string, {
  title: string;
  desc: string;
  download: string;
  copy: string;
  copied: string;
  privacy: string;
  close: string;
  stopsVisited: string;
  questionsAsked: string;
  confidenceAvg: string;
}> = {
  en: {
    title: "Export session data",
    desc: "Download a privacy-safe JSON file of this tour session for educational or research use.",
    download: "Download JSON",
    copy: "Copy to clipboard",
    copied: "Copied",
    privacy: "Privacy",
    close: "Close",
    stopsVisited: "Stops visited",
    questionsAsked: "Questions asked",
    confidenceAvg: "Avg. confidence",
  },
  es: {
    title: "Exportar datos de sesión",
    desc: "Descarga un archivo JSON sin datos personales de esta sesión para uso educativo o de investigación.",
    download: "Descargar JSON",
    copy: "Copiar al portapapeles",
    copied: "Copiado",
    privacy: "Privacidad",
    close: "Cerrar",
    stopsVisited: "Paradas visitadas",
    questionsAsked: "Preguntas realizadas",
    confidenceAvg: "Confianza promedio",
  },
  he: {
    title: "ייצוא נתוני סשן",
    desc: "הורד קובץ JSON ללא מידע אישי של סשן הסיור הזה לשימוש חינוכי או מחקרי.",
    download: "הורד JSON",
    copy: "העתק ללוח",
    copied: "הועתק",
    privacy: "פרטיות",
    close: "סגור",
    stopsVisited: "תחנות שביקרת",
    questionsAsked: "שאלות שנשאלו",
    confidenceAvg: "ביטחון ממוצע",
  },
};

// ── Types ────────────────────────────────────────────────────────────────────

interface SessionExportButtonProps {
  sessionData: SessionExport;
  /** Whether to render as a compact icon-only button */
  compact?: boolean;
}

// ── Component ────────────────────────────────────────────────────────────────

export function SessionExportButton({ sessionData, compact = false }: SessionExportButtonProps) {
  const { language } = useI18n();
  const el = EL[language] ?? EL.en;
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const totalQuestions = sessionData.stops.reduce((acc, s) => acc + s.questions.length, 0);
  const avgConfidence = sessionData.stops.length > 0
    ? sessionData.stops.reduce((acc, s) => acc + s.confidenceScore, 0) / sessionData.stops.length
    : 0;

  const exportJSON = JSON.stringify(sessionData, null, 2);

  const handleDownload = () => {
    const blob = new Blob([exportJSON], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `museum-session-${sessionData.museum.id}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportJSON);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* fallback: do nothing */
    }
  };

  return (
    <>
      {/* Trigger */}
      {compact ? (
        <button
          onClick={() => setOpen(true)}
          className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          title={el.title}
        >
          <FileDown className="w-4 h-4" />
        </button>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors py-1"
        >
          <FileDown className="w-3.5 h-3.5" />
          <span>{el.title}</span>
        </button>
      )}

      {/* Modal */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4"
            onClick={() => setOpen(false)}
          >
            <motion.div
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              className="bg-background rounded-2xl p-5 w-full max-w-md shadow-xl"
              onClick={(e) => e.stopPropagation()}
              dir={language === "he" ? "rtl" : "ltr"}
            >
              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
                    <FileDown className="w-4 h-4 text-[var(--terracotta)]" />
                    {el.title}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1">{el.desc}</p>
                </div>
                <button
                  onClick={() => setOpen(false)}
                  className="p-2 rounded-full hover:bg-muted min-w-[40px] min-h-[40px] flex items-center justify-center"
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>

              {/* Summary stats */}
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="text-center p-3 rounded-xl bg-muted/40">
                  <p className="text-lg font-bold text-foreground">{sessionData.stops.length}</p>
                  <p className="text-[10px] text-muted-foreground">{el.stopsVisited}</p>
                </div>
                <div className="text-center p-3 rounded-xl bg-muted/40">
                  <p className="text-lg font-bold text-foreground">{totalQuestions}</p>
                  <p className="text-[10px] text-muted-foreground">{el.questionsAsked}</p>
                </div>
                <div className="text-center p-3 rounded-xl bg-muted/40">
                  <p className="text-lg font-bold text-foreground">{(avgConfidence * 100).toFixed(0)}%</p>
                  <p className="text-[10px] text-muted-foreground">{el.confidenceAvg}</p>
                </div>
              </div>

              {/* Privacy notice */}
              <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/10 border border-emerald-200/30 dark:border-emerald-800/20 mb-4">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300 mb-0.5">
                    {el.privacy}
                  </p>
                  <p className="text-[11px] text-emerald-700/80 dark:text-emerald-400/70 leading-relaxed">
                    {getExportPrivacyNotice(language as Language)}
                  </p>
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-2">
                <Button
                  onClick={handleDownload}
                  className="w-full h-11 rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
                >
                  <FileDown className="w-4 h-4 mr-2" />
                  {el.download}
                </Button>
                <Button
                  onClick={handleCopy}
                  variant="outline"
                  className="w-full h-11 rounded-xl"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 mr-2 text-emerald-500" />
                      {el.copied}
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 mr-2" />
                      {el.copy}
                    </>
                  )}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

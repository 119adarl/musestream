"use client";

/**
 * =============================================================================
 * STOP ISSUE REPORT — Museum-facing correction pipeline
 * =============================================================================
 *
 * Lets visitors and museum staff report issues with a specific stop:
 *   - Factual error, misleading tone, cultural insensitivity, outdated info,
 *     missing context, technical issue, or other
 *   - Captures stopId, category, description, language, timestamp
 *   - Sends to the correction pipeline API (or stores locally for later sync)
 *
 * Design: A small "Report issue" link that opens a half-sheet.
 * Non-intrusive for regular visitors; visible enough for staff.
 */

import type { Language } from "@/lib/i18n/languages";
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Flag, X, Send, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";
import {
  ISSUE_REPORT_LABELS,
  type IssueCategory,
} from "@/lib/institutional-config";

// ── Types ────────────────────────────────────────────────────────────────────

interface StopIssueReportProps {
  stopId: string;
  stopTitle: string;
  museumId: string;
  /** Caller can provide an onSubmit handler; if absent, we store locally */
  onSubmit?: (report: {
    stopId: string;
    stopTitle: string;
    museumId: string;
    category: IssueCategory;
    description: string;
    language: string;
    timestamp: Date;
  }) => void;
}

// ── Issue categories in order ────────────────────────────────────────────────

const CATEGORIES: IssueCategory[] = [
  "factual-error",
  "misleading-tone",
  "cultural-insensitivity",
  "outdated-info",
  "missing-context",
  "technical-issue",
  "other",
];

// ── Component ────────────────────────────────────────────────────────────────

export function StopIssueReport({ stopId, stopTitle, museumId, onSubmit }: StopIssueReportProps) {
  const { language } = useI18n();
  const labels = ISSUE_REPORT_LABELS[language] ?? ISSUE_REPORT_LABELS.en;

  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<IssueCategory | null>(null);
  const [description, setDescription] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    if (!category) return;

    const report = {
      stopId,
      stopTitle,
      museumId,
      category,
      description,
      language,
      timestamp: new Date(),
    };

    if (onSubmit) {
      onSubmit(report);
    } else {
      // Fallback: store locally for later sync
      try {
        const existing = JSON.parse(localStorage.getItem("musestream_issue_reports") || "[]");
        existing.push(report);
        localStorage.setItem("musestream_issue_reports", JSON.stringify(existing));
      } catch {
        /* silent */
      }
    }

    setSubmitted(true);
    setTimeout(() => {
      setOpen(false);
      // Reset after close animation
      setTimeout(() => {
        setSubmitted(false);
        setCategory(null);
        setDescription("");
      }, 300);
    }, 2000);
  };

  return (
    <>
      {/* Trigger link — small, non-intrusive */}
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-1 text-xs text-muted-foreground/60 hover:text-muted-foreground transition-colors py-1"
      >
        <Flag className="w-3 h-3" />
        <span>{labels.title.split(" ").slice(0, 3).join(" ")}</span>
      </button>

      {/* Half-sheet overlay */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center p-4"
            onClick={() => setOpen(false)}
          >
            <motion.div
              initial={{ y: 200, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 200, opacity: 0 }}
              className="bg-background rounded-2xl p-5 w-full max-w-md shadow-xl"
              onClick={(e) => e.stopPropagation()}
              dir={language === "he" ? "rtl" : "ltr"}
            >
              {submitted ? (
                /* ── Thank-you state ─────────────────────────────── */
                <div className="flex flex-col items-center gap-3 py-6">
                  <CheckCircle2 className="w-10 h-10 text-emerald-500" />
                  <p className="text-sm font-medium text-foreground text-center">
                    {labels.thanks}
                  </p>
                </div>
              ) : (
                /* ── Report form ──────────────────────────────────── */
                <>
                  {/* Header */}
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-base font-semibold text-foreground">
                        {labels.title}
                      </h3>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {labels.desc}
                      </p>
                    </div>
                    <button
                      onClick={() => setOpen(false)}
                      className="p-2 rounded-full hover:bg-muted min-w-[40px] min-h-[40px] flex items-center justify-center"
                    >
                      <X className="w-4 h-4 text-muted-foreground" />
                    </button>
                  </div>

                  {/* Stop being reported */}
                  <p className="text-xs text-muted-foreground mb-3 bg-muted/40 px-3 py-2 rounded-lg">
                    {stopTitle}
                  </p>

                  {/* Category selector */}
                  <p className="text-xs font-medium text-foreground mb-2">
                    {labels.categoryLabel}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setCategory(cat)}
                        className={`px-3 py-1.5 rounded-full text-xs transition-all border ${
                          category === cat
                            ? "border-[var(--terracotta)] bg-[var(--terracotta)]/10 text-[var(--terracotta)] font-medium"
                            : "border-border text-muted-foreground hover:border-muted-foreground"
                        }`}
                      >
                        {labels.categories[cat]}
                      </button>
                    ))}
                  </div>

                  {/* Description */}
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={labels.descPlaceholder}
                    rows={3}
                    className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-[var(--terracotta)]/30 resize-none mb-4"
                  />

                  {/* Submit */}
                  <Button
                    onClick={handleSubmit}
                    disabled={!category}
                    className="w-full h-11 rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white disabled:opacity-40"
                  >
                    <Send className="w-4 h-4 mr-2" />
                    {labels.submit}
                  </Button>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

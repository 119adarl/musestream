"use client";

/**
 * =============================================================================
 * FAMILY MEMORY CARD
 * =============================================================================
 *
 * Post-tour "family memory page" for kids mode:
 *   - 3 highlight moments (from saved moments or auto-picked favorites)
 *   - 1 "kid quote" (from Q&A or feedback)
 *   - A printable explorer badge with the museum name + date
 *   - Uses existing VisitJournal / SavedMoment types as backbone
 *
 * Design: warm, fun, slightly scrapbook-y — something families save.
 */

import type { Language } from "@/lib/i18n/languages";
import React, { useRef, useState } from "react";
import { motion } from "framer-motion";
import { Award, Download, Copy, Check, Star, MessageCircle, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";

interface FamilyMemoryCardProps {
  museumName: string;
  stopsVisited: number;
  duration: number; // minutes
  /** Top 3 moments (stop titles that got "loved" or were saved) */
  highlights: string[];
  /** A question the kids asked during the tour */
  kidQuote?: string;
  /** Date of the visit */
  visitDate: Date;
  onClose?: () => void;
}

const L: Record<string, {
  title: string;
  badge: string;
  highlights: string;
  kidSaid: string;
  stats: string;
  stops: string;
  mins: string;
  download: string;
  copy: string;
  copied: string;
}> = {
  en: {
    title: "Our Museum Adventure",
    badge: "Junior Explorer",
    highlights: "Favorite moments",
    kidSaid: "Best question of the day",
    stats: "The adventure in numbers",
    stops: "stops explored",
    mins: "minutes of discovery",
    download: "Save as image",
    copy: "Copy text",
    copied: "Copied!",
  },
  es: {
    title: "Nuestra Aventura en el Museo",
    badge: "Explorador Junior",
    highlights: "Momentos favoritos",
    kidSaid: "Mejor pregunta del d\u00eda",
    stats: "La aventura en n\u00fameros",
    stops: "paradas exploradas",
    mins: "minutos de descubrimiento",
    download: "Guardar como imagen",
    copy: "Copiar texto",
    copied: "\u00a1Copiado!",
  },
  he: {
    title: "\u05d4\u05d4\u05e8\u05e4\u05ea\u05e7\u05d4 \u05e9\u05dc\u05e0\u05d5 \u05d1\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df",
    badge: "\u05d7\u05d5\u05e7\u05e8 \u05e6\u05e2\u05d9\u05e8",
    highlights: "\u05e8\u05d2\u05e2\u05d9\u05dd \u05d0\u05d4\u05d5\u05d1\u05d9\u05dd",
    kidSaid: "\u05d4\u05e9\u05d0\u05dc\u05d4 \u05d4\u05db\u05d9 \u05d8\u05d5\u05d1\u05d4 \u05e9\u05dc \u05d4\u05d9\u05d5\u05dd",
    stats: "\u05d4\u05d4\u05e8\u05e4\u05ea\u05e7\u05d4 \u05d1\u05de\u05e1\u05e4\u05e8\u05d9\u05dd",
    stops: "\u05ea\u05d7\u05e0\u05d5\u05ea \u05e0\u05d7\u05e7\u05e8\u05d5",
    mins: "\u05d3\u05e7\u05d5\u05ea \u05e9\u05dc \u05d2\u05d9\u05dc\u05d5\u05d9",
    download: "\u05e9\u05de\u05d5\u05e8 \u05db\u05ea\u05de\u05d5\u05e0\u05d4",
    copy: "\u05d4\u05e2\u05ea\u05e7 \u05d8\u05e7\u05e1\u05d8",
    copied: "!\u05d4\u05d5\u05e2\u05ea\u05e7",
  },
};

export function FamilyMemoryCard({
  museumName,
  stopsVisited,
  duration,
  highlights,
  kidQuote,
  visitDate,
  onClose,
}: FamilyMemoryCardProps) {
  const { language } = useI18n();
  const l = L[language] ?? L.en;
  const cardRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  const dateStr = visitDate.toLocaleDateString(
    language === "he" ? "he-IL" : language === "es" ? "es-ES" : "en-US",
    { year: "numeric", month: "long", day: "numeric" }
  );

  const handleCopy = async () => {
    const text = [
      `\u2b50 ${l.title} \u2014 ${museumName}`,
      dateStr,
      "",
      `${l.highlights}:`,
      ...highlights.slice(0, 3).map((h, i) => `  ${i + 1}. ${h}`),
      kidQuote ? `\n\ud83d\udcac ${l.kidSaid}: "${kidQuote}"` : "",
      "",
      `${stopsVisited} ${l.stops} \u00b7 ${duration} ${l.mins}`,
      "",
      `\ud83c\udfc5 ${l.badge}`,
    ].filter(Boolean).join("\n");

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* ignore */ }
  };

  const handleDownload = async () => {
    if (!cardRef.current) return;
    try {
      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: "#fffbeb",
        scale: 2,
        logging: false,
      });
      const link = document.createElement("a");
      link.download = `family-adventure-${Date.now()}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch {
      handleCopy(); // fallback
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-background rounded-2xl shadow-2xl max-w-md w-full overflow-hidden"
    >
      {/* Printable card */}
      <div
        ref={cardRef}
        className="bg-gradient-to-br from-amber-50 via-orange-50 to-yellow-50 dark:from-amber-950/30 dark:via-orange-950/20 dark:to-yellow-950/20 p-6 space-y-5"
      >
        {/* Header */}
        <div className="text-center">
          <p className="text-4xl mb-2">\u2b50</p>
          <h2 className="font-serif text-2xl font-bold text-amber-900 dark:text-amber-100">
            {l.title}
          </h2>
          <p className="text-sm text-amber-700/70 dark:text-amber-300/70 mt-1">
            {museumName} \u00b7 {dateStr}
          </p>
        </div>

        {/* Explorer badge */}
        <div className="flex justify-center">
          <div className="relative px-6 py-3 bg-amber-100 dark:bg-amber-900/40 rounded-full border-2 border-amber-300 dark:border-amber-700 flex items-center gap-2">
            <Award className="w-6 h-6 text-amber-600" />
            <span className="font-bold text-amber-800 dark:text-amber-200 text-lg">
              {l.badge}
            </span>
            <Sparkles className="w-4 h-4 text-amber-500" />
          </div>
        </div>

        {/* Highlights */}
        {highlights.length > 0 && (
          <div>
            <p className="text-xs font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wider mb-2 flex items-center gap-1">
              <Star className="w-3.5 h-3.5" />
              {l.highlights}
            </p>
            <div className="space-y-2">
              {highlights.slice(0, 3).map((h, i) => (
                <div key={i} className="flex items-start gap-2 bg-white/60 dark:bg-white/5 rounded-lg px-3 py-2">
                  <span className="text-amber-500 font-bold text-sm">{i + 1}.</span>
                  <p className="text-sm text-amber-900 dark:text-amber-100 flex-1">{h}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Kid quote */}
        {kidQuote && (
          <div className="bg-white/60 dark:bg-white/5 rounded-xl p-4 text-center">
            <MessageCircle className="w-4 h-4 text-amber-500 mx-auto mb-1" />
            <p className="text-xs font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wider mb-1">
              {l.kidSaid}
            </p>
            <p className="text-sm text-amber-900 dark:text-amber-100 italic">
              &ldquo;{kidQuote}&rdquo;
            </p>
          </div>
        )}

        {/* Stats */}
        <div className="flex justify-center gap-6 text-center">
          <div>
            <p className="text-2xl font-bold text-amber-700 dark:text-amber-300">{stopsVisited}</p>
            <p className="text-[10px] text-amber-600/70 dark:text-amber-400/70">{l.stops}</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-amber-700 dark:text-amber-300">{duration}</p>
            <p className="text-[10px] text-amber-600/70 dark:text-amber-400/70">{l.mins}</p>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="p-4 bg-background space-y-2">
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={handleDownload} className="h-11">
            <Download className="w-4 h-4 mr-2" />
            {l.download}
          </Button>
          <Button variant="outline" onClick={handleCopy} className="h-11">
            {copied ? <Check className="w-4 h-4 mr-2 text-emerald-500" /> : <Copy className="w-4 h-4 mr-2" />}
            {copied ? l.copied : l.copy}
          </Button>
        </div>
        {onClose && (
          <Button variant="ghost" onClick={onClose} className="w-full text-muted-foreground">
            {language === "he" ? "\u05e1\u05d2\u05d5\u05e8" : language === "es" ? "Cerrar" : "Close"}
          </Button>
        )}
      </div>
    </motion.div>
  );
}

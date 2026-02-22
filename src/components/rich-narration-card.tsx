"use client";

/**
 * =============================================================================
 * RICH NARRATION CARD — First-class text experience, not a fallback
 * =============================================================================
 *
 * Replaces the single-paragraph narration dump with beautifully structured
 * reading sections. For deaf/HoH visitors, this IS the product.
 *
 * Features:
 *   - Structured sections with labels, icons, and visual hierarchy
 *   - Detail pointers with directional spatial cues
 *   - Visual rhythm markers (breathing space, section breaks)
 *   - ASL video integration points
 *   - Reading time estimate
 *   - Adjustable text size and spacing
 *
 * =============================================================================
 */

import React, { useState, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Eye,
  Heart,
  Lightbulb,
  Search,
  MessageCircle,
  AlertTriangle,
  Cloud,
  BookOpen,
  Hand,
  Clock,
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Play,
} from "lucide-react";
import {
  buildRichTextStopData,
  type RichTextStopData,
  type NarrationSection,
  type DetailPointer,
  type VisualRhythmMarker,
  type ASLVideoPoint,
} from "@/lib/rich-text-mode";
import { VocabularyTooltipText } from "@/components/vocabulary-tooltip";
import type { VisitPlanStop } from "@/types/tour";
import type { Language } from "@/lib/i18n/languages";

// =============================================================================
// ICON MAP
// =============================================================================

const SECTION_ICONS: Record<string, React.ReactNode> = {
  sparkle: <Sparkles className="w-4 h-4" />,
  eye: <Eye className="w-4 h-4" />,
  heart: <Heart className="w-4 h-4" />,
  lightbulb: <Lightbulb className="w-4 h-4" />,
  search: <Search className="w-4 h-4" />,
  message: <MessageCircle className="w-4 h-4" />,
  alert: <AlertTriangle className="w-4 h-4" />,
  cloud: <Cloud className="w-4 h-4" />,
  book: <BookOpen className="w-4 h-4" />,
  hand: <Hand className="w-4 h-4" />,
};

// =============================================================================
// EMPHASIS STYLES
// =============================================================================

const EMPHASIS_STYLES: Record<string, string> = {
  normal: "text-foreground",
  highlight: "text-foreground font-medium",
  quiet: "text-muted-foreground italic",
  dramatic: "text-foreground font-semibold",
};

const EMPHASIS_BG: Record<string, string> = {
  normal: "bg-muted/20",
  highlight: "bg-[var(--sage)]/8 border-[var(--sage)]/15",
  quiet: "bg-muted/10",
  dramatic: "bg-[var(--terracotta)]/5 border-[var(--terracotta)]/15",
};

// =============================================================================
// LOCALIZED COPY
// =============================================================================

const T = {
  en: {
    readTime: "min read",
    aslAvailable: "ASL video available",
    watchASL: "Watch in ASL",
    showDetails: "Show visual details",
    hideDetails: "Hide visual details",
    detailPointer: "Detail",
    fontSize: "Text size",
    readingGuide: "Reading guide",
  },
  es: {
    readTime: "min de lectura",
    aslAvailable: "Video en lengua de señas disponible",
    watchASL: "Ver en lengua de señas",
    showDetails: "Mostrar detalles visuales",
    hideDetails: "Ocultar detalles visuales",
    detailPointer: "Detalle",
    fontSize: "Tamaño del texto",
    readingGuide: "Guía de lectura",
  },
  he: {
    readTime: "דק׳ קריאה",
    aslAvailable: "סרטון שפת סימנים זמין",
    watchASL: "צפה בשפת סימנים",
    showDetails: "הצג פרטים חזותיים",
    hideDetails: "הסתר פרטים חזותיים",
    detailPointer: "פרט",
    fontSize: "גודל טקסט",
    readingGuide: "מדריך קריאה",
  },
} as const;
type Lang = keyof typeof T;

// =============================================================================
// DIRECTION LABELS
// =============================================================================

const DIRECTION_LABELS: Record<string, string> = {
  "upper-left": "↖ Upper left",
  "upper-right": "↗ Upper right",
  "lower-left": "↙ Lower left",
  "lower-right": "↘ Lower right",
  "center": "◎ Center",
  "foreground": "▲ Foreground",
  "background": "▼ Background",
  "left-side": "← Left side",
  "right-side": "→ Right side",
  "top": "↑ Top",
  "bottom": "↓ Bottom",
  "edge": "⬚ Edge/Corner",
};

// =============================================================================
// PROPS
// =============================================================================

export interface RichNarrationCardProps {
  /** The current tour stop */
  stop: VisitPlanStop;
  /** Museum ID (for ASL partner lookup) */
  museumId: string;
  /** Language */
  language?: string;
  /** Whether the user is a first-timer (enables vocabulary tooltips) */
  isFirstTimer?: boolean;
  /** Current stop index */
  stopIndex?: number;
  /** Total stops */
  totalStops?: number;
}

// =============================================================================
// COMPONENT
// =============================================================================

export function RichNarrationCard({
  stop,
  museumId,
  language = "en",
  isFirstTimer = false,
  stopIndex,
  totalStops,
}: RichNarrationCardProps) {
  const t = T[(language in T ? language : "en") as Lang];
  const lang = (language in T ? language : "en") as Language;
  const isRTL = language === "he";

  // Build rich text data
  const richData = useMemo(
    () => buildRichTextStopData(stop, museumId, lang),
    [stop.id, museumId, lang],
  );

  // UI state
  const [showDetails, setShowDetails] = useState(false);
  const [fontSizeLevel, setFontSizeLevel] = useState(1); // 0=small, 1=normal, 2=large, 3=xl

  const fontSizeClass = ["text-sm", "text-base", "text-lg", "text-xl"][fontSizeLevel] || "text-base";
  const lineHeightClass = ["leading-relaxed", "leading-relaxed", "leading-loose", "leading-loose"][fontSizeLevel] || "leading-relaxed";

  const adjustFontSize = useCallback((delta: number) => {
    setFontSizeLevel(prev => Math.max(0, Math.min(3, prev + delta)));
  }, []);

  if (richData.sections.length === 0) return null;

  return (
    <div
      className="w-full max-w-md mx-auto"
      dir={isRTL ? "rtl" : "ltr"}
    >
      {/* ── Header: reading time + font size + stop progress ── */}
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="w-3 h-3" />
            {Math.max(1, Math.round(richData.estimatedReadTimeSec / 60))} {t.readTime}
          </span>
          {stopIndex !== undefined && totalStops !== undefined && (
            <span className="text-xs text-muted-foreground">
              {stopIndex + 1}/{totalStops}
            </span>
          )}
        </div>

        {/* Font size controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => adjustFontSize(-1)}
            disabled={fontSizeLevel === 0}
            className="p-1 rounded-md hover:bg-muted disabled:opacity-30 transition-colors"
            aria-label="Decrease text size"
          >
            <Minus className="w-3 h-3 text-muted-foreground" />
          </button>
          <span className="text-[10px] text-muted-foreground w-5 text-center">Aa</span>
          <button
            onClick={() => adjustFontSize(1)}
            disabled={fontSizeLevel === 3}
            className="p-1 rounded-md hover:bg-muted disabled:opacity-30 transition-colors"
            aria-label="Increase text size"
          >
            <Plus className="w-3 h-3 text-muted-foreground" />
          </button>
        </div>
      </div>

      {/* ── ASL Video Banner (if available) ── */}
      {richData.aslVideo.available && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-3"
        >
          <a
            href={richData.aslVideo.videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/40 hover:bg-blue-100 dark:hover:bg-blue-950/50 transition-colors"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-500/20 flex items-center justify-center shrink-0">
              <Play className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-blue-900 dark:text-blue-100">
                {t.watchASL}
              </p>
              <p className="text-[11px] text-blue-600 dark:text-blue-400">
                {richData.aslVideo.provider}
                {richData.aslVideo.durationSec && ` • ${Math.round(richData.aslVideo.durationSec / 60)} min`}
              </p>
            </div>
          </a>
        </motion.div>
      )}

      {/* ── Narration Sections ── */}
      <div className="space-y-0">
        {richData.sections.map((section, i) => (
          <React.Fragment key={`section-${i}`}>
            <NarrationSectionCard
              section={section}
              fontSizeClass={fontSizeClass}
              lineHeightClass={lineHeightClass}
              language={lang}
              isFirstTimer={isFirstTimer}
              index={i}
            />
            {/* Visual rhythm marker between sections */}
            <RhythmMarker
              markers={richData.rhythmMarkers}
              afterSection={i}
            />
          </React.Fragment>
        ))}
      </div>

      {/* ── Detail Pointers (collapsible) ── */}
      {richData.detailPointers.length > 0 && (
        <div className="mt-4">
          <button
            onClick={() => setShowDetails(!showDetails)}
            className="flex items-center gap-2 text-xs font-medium text-[var(--sage)] hover:text-foreground transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            {showDetails ? t.hideDetails : t.showDetails}
            {showDetails
              ? <ChevronUp className="w-3 h-3" />
              : <ChevronDown className="w-3 h-3" />
            }
          </button>

          <AnimatePresence>
            {showDetails && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-2 space-y-2"
              >
                {richData.detailPointers.map((pointer, i) => (
                  <DetailPointerCard key={i} pointer={pointer} label={t.detailPointer} />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* ── Visual rhythm profile indicator ── */}
      <div className="mt-4 flex items-center justify-center gap-2">
        <RhythmDots profile={richData.rhythmProfile} />
      </div>
    </div>
  );
}

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

/** A single narration section card */
function NarrationSectionCard({
  section,
  fontSizeClass,
  lineHeightClass,
  language,
  isFirstTimer,
  index,
}: {
  section: NarrationSection;
  fontSizeClass: string;
  lineHeightClass: string;
  language: Language;
  isFirstTimer: boolean;
  index: number;
}) {
  const textClass = `${fontSizeClass} ${lineHeightClass} ${EMPHASIS_STYLES[section.emphasis] || EMPHASIS_STYLES.normal}`;
  const bgClass = EMPHASIS_BG[section.emphasis] || EMPHASIS_BG.normal;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.06, duration: 0.3 }}
      className={`p-4 rounded-xl border ${bgClass} mb-2`}
    >
      {/* Section label */}
      <div className="flex items-center gap-2 mb-2">
        <span className="text-[var(--sage)]">
          {SECTION_ICONS[section.icon] || <BookOpen className="w-4 h-4" />}
        </span>
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          {section.label}
        </span>
      </div>

      {/* Section text */}
      {isFirstTimer ? (
        <VocabularyTooltipText
          text={section.text}
          language={language}
          enabled={isFirstTimer}
          className={textClass}
        />
      ) : (
        <p className={textClass}>{section.text}</p>
      )}
    </motion.div>
  );
}

/** Visual rhythm marker between sections */
function RhythmMarker({
  markers,
  afterSection,
}: {
  markers: VisualRhythmMarker[];
  afterSection: number;
}) {
  const marker = markers.find(m => m.afterSection === afterSection);
  if (!marker) return null;

  // Don't render transition markers (they're the last item)
  if (marker.type === "transition") return null;

  const height = marker.durationHint === "extended" ? "h-8" :
    marker.durationHint === "moderate" ? "h-5" : "h-3";

  return (
    <div className={`flex items-center justify-center ${height} my-1`}>
      {marker.cue ? (
        <span className="text-xs text-muted-foreground/50 italic tracking-widest">
          {marker.cue}
        </span>
      ) : marker.type === "dramatic-pause" ? (
        <div className="flex gap-2">
          {[0, 1, 2].map(i => (
            <div key={i} className="w-1 h-1 rounded-full bg-muted-foreground/20" />
          ))}
        </div>
      ) : marker.type === "reflection" ? (
        <div className="w-16 h-px bg-gradient-to-r from-transparent via-muted-foreground/20 to-transparent" />
      ) : null}
    </div>
  );
}

/** Detail pointer card with directional cue */
function DetailPointerCard({
  pointer,
  label,
}: {
  pointer: DetailPointer;
  label: string;
}) {
  const emphasisBorder = pointer.emphasis === "key"
    ? "border-[var(--terracotta)]/30 bg-[var(--terracotta)]/5"
    : pointer.emphasis === "important"
      ? "border-[var(--sage)]/30 bg-[var(--sage)]/5"
      : "border-border bg-muted/10";

  return (
    <div className={`p-3 rounded-lg border ${emphasisBorder}`}>
      <div className="flex items-start gap-2">
        {/* Direction badge */}
        {pointer.direction && (
          <span className="shrink-0 px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-muted text-muted-foreground">
            {DIRECTION_LABELS[pointer.direction] || pointer.direction}
          </span>
        )}
        <p className="text-sm text-foreground leading-relaxed flex-1">
          {pointer.text}
        </p>
      </div>
      {pointer.aspect && (
        <span className="inline-block mt-1 text-[10px] text-muted-foreground uppercase tracking-wide">
          {pointer.aspect}
        </span>
      )}
    </div>
  );
}

/** Rhythm profile dots — visual indicator of reading pace */
function RhythmDots({ profile }: { profile: string }) {
  const dotCount = profile === "quick-hit" ? 1 : profile === "immersive" ? 3 : 2;
  const label = profile === "quick-hit" ? "Quick read"
    : profile === "immersive" ? "Deep read"
    : "Standard";

  return (
    <div className="flex items-center gap-1.5" title={label}>
      {Array.from({ length: 3 }, (_, i) => (
        <div
          key={i}
          className={`w-1.5 h-1.5 rounded-full transition-colors ${
            i < dotCount
              ? "bg-[var(--sage)]"
              : "bg-muted-foreground/15"
          }`}
        />
      ))}
      <span className="text-[10px] text-muted-foreground ml-1">{label}</span>
    </div>
  );
}

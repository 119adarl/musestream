"use client";

/**
 * =============================================================================
 * MULTILINGUAL PICKER — Expanded language selection with quality indicators
 * =============================================================================
 *
 * Three components:
 *   1. LANGUAGE PICKER   — Full language grid ranked by museum demographics
 *   2. QUALITY BADGE     — Per-stop translation quality indicator
 *   3. BASIC MODE BANNER — Disclaimer for machine-translated tours
 *
 * Design: Clean, information-dense for language selection, then minimal
 * during the tour. Quality badge is subtle (not shaming).
 * =============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Globe,
  Check,
  ChevronDown,
  ChevronUp,
  Star,
  Sparkles,
  AlertTriangle,
  Info,
  X,
} from "lucide-react";
import {
  getMuseumLanguageOptions,
  getLanguageReadiness,
  getContentStrategy,
  LANGUAGE_READINESS,
  MUSEUM_DEMOGRAPHICS,
  type ExpandedLanguage,
  type ReadinessLevel,
  type LanguageReadiness,
} from "@/lib/multilingual-engine";

// =============================================================================
// 1. LANGUAGE PICKER — Museum-aware language selection
// =============================================================================

export interface LanguagePickerProps {
  museumId: string;
  currentLanguage: string;
  onSelectLanguage: (lang: ExpandedLanguage) => void;
  compact?: boolean;
}

export function LanguagePicker({
  museumId,
  currentLanguage,
  onSelectLanguage,
  compact = false,
}: LanguagePickerProps) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const options = useMemo(() => getMuseumLanguageOptions(museumId), [museumId]);
  const demographics = MUSEUM_DEMOGRAPHICS[museumId];

  // Top languages (those with visitor data for this museum)
  const topOptions = useMemo(
    () => options.filter(o => o.demographic !== null).slice(0, 10),
    [options],
  );

  // Other available languages
  const otherOptions = useMemo(
    () => options.filter(o => o.demographic === null && o.readiness.level !== "unsupported"),
    [options],
  );

  const currentReadiness = LANGUAGE_READINESS[currentLanguage as ExpandedLanguage];

  const readinessIcon = (level: ReadinessLevel) => {
    switch (level) {
      case "certified": return <Check className="w-3 h-3 text-emerald-500" />;
      case "beta": return <Sparkles className="w-3 h-3 text-blue-500" />;
      case "basic": return <Globe className="w-3 h-3 text-amber-500" />;
      default: return <AlertTriangle className="w-3 h-3 text-stone-400" />;
    }
  };

  const readinessLabel = (level: ReadinessLevel) => {
    switch (level) {
      case "certified": return "Full quality";
      case "beta": return "High quality";
      case "basic": return "Auto-translated";
      default: return "Not available";
    }
  };

  if (compact) {
    return (
      <div className="relative">
        <button
          onClick={() => setOpen(prev => !prev)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg bg-stone-100 dark:bg-stone-800 hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors"
        >
          <span>{currentReadiness?.flag || "\u{1F310}"}</span>
          <span className="font-medium">{currentReadiness?.nativeName || currentLanguage}</span>
          {readinessIcon(currentReadiness?.level || "basic")}
          <ChevronDown className="w-3 h-3 text-stone-400" />
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -4, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.95 }}
              className="absolute top-full mt-1 right-0 z-50 bg-white dark:bg-stone-900 rounded-xl border border-stone-200 dark:border-stone-700 shadow-xl p-2 min-w-[200px] max-h-[300px] overflow-y-auto"
            >
              {topOptions.map(opt => (
                <LanguageRow
                  key={opt.readiness.language}
                  readiness={opt.readiness}
                  demographic={opt.demographic}
                  isSelected={opt.readiness.language === currentLanguage}
                  onSelect={() => { onSelectLanguage(opt.readiness.language); setOpen(false); }}
                  readinessIcon={readinessIcon}
                />
              ))}
              {otherOptions.length > 0 && showAll && (
                <>
                  <div className="border-t border-stone-100 dark:border-stone-800 my-1" />
                  {otherOptions.map(opt => (
                    <LanguageRow
                      key={opt.readiness.language}
                      readiness={opt.readiness}
                      isSelected={opt.readiness.language === currentLanguage}
                      onSelect={() => { onSelectLanguage(opt.readiness.language); setOpen(false); }}
                      readinessIcon={readinessIcon}
                    />
                  ))}
                </>
              )}
              {otherOptions.length > 0 && !showAll && (
                <button
                  onClick={() => setShowAll(true)}
                  className="w-full text-center text-[11px] text-stone-400 hover:text-stone-600 py-1.5"
                >
                  + {otherOptions.length} more languages
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // Full-size picker
  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center gap-2">
        <Globe className="w-4 h-4 text-stone-500" />
        <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
          Choose your language
        </h3>
      </div>

      {/* Museum demographics note */}
      {demographics && (
        <p className="text-xs text-stone-400">
          Based on {demographics.museumName} visitor demographics
        </p>
      )}

      {/* Top languages grid */}
      <div className="grid grid-cols-2 gap-2">
        {topOptions.map(opt => (
          <button
            key={opt.readiness.language}
            onClick={() => onSelectLanguage(opt.readiness.language)}
            className={`flex items-center gap-2.5 p-3 rounded-xl border transition-colors text-left ${
              opt.readiness.language === currentLanguage
                ? "border-indigo-400 bg-indigo-50 dark:bg-indigo-950/30"
                : "border-stone-200 dark:border-stone-700 hover:border-stone-300 dark:hover:border-stone-600"
            }`}
          >
            <span className="text-lg">{opt.readiness.flag}</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-stone-900 dark:text-stone-100 truncate">
                {opt.readiness.nativeName}
              </p>
              <div className="flex items-center gap-1 mt-0.5">
                {readinessIcon(opt.readiness.level)}
                <span className="text-[10px] text-stone-400">
                  {readinessLabel(opt.readiness.level)}
                </span>
              </div>
            </div>
            {opt.readiness.language === currentLanguage && (
              <Check className="w-4 h-4 text-indigo-500 flex-shrink-0" />
            )}
          </button>
        ))}
      </div>

      {/* "More languages" expander */}
      {otherOptions.length > 0 && (
        <>
          <button
            onClick={() => setShowAll(prev => !prev)}
            className="flex items-center gap-1.5 text-xs text-stone-500 hover:text-stone-700 transition-colors"
          >
            {showAll ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            {showAll ? "Show fewer" : `+ ${otherOptions.length} more languages`}
          </button>
          {showAll && (
            <div className="grid grid-cols-2 gap-2">
              {otherOptions.map(opt => (
                <button
                  key={opt.readiness.language}
                  onClick={() => onSelectLanguage(opt.readiness.language)}
                  className={`flex items-center gap-2 p-2.5 rounded-xl border transition-colors text-left ${
                    opt.readiness.language === currentLanguage
                      ? "border-indigo-400 bg-indigo-50 dark:bg-indigo-950/30"
                      : "border-stone-200 dark:border-stone-700 hover:border-stone-300"
                  }`}
                >
                  <span>{opt.readiness.flag}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-stone-900 dark:text-stone-100 truncate">
                      {opt.readiness.nativeName}
                    </p>
                    <div className="flex items-center gap-1">
                      {readinessIcon(opt.readiness.level)}
                      <span className="text-[10px] text-stone-400">
                        {readinessLabel(opt.readiness.level)}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** Single language row for compact dropdown */
function LanguageRow({
  readiness,
  demographic,
  isSelected,
  onSelect,
  readinessIcon,
}: {
  readiness: LanguageReadiness;
  demographic?: { visitorPercentage: number } | null;
  isSelected: boolean;
  onSelect: () => void;
  readinessIcon: (level: ReadinessLevel) => React.ReactNode;
}) {
  return (
    <button
      onClick={onSelect}
      className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left transition-colors ${
        isSelected
          ? "bg-indigo-50 dark:bg-indigo-950/30"
          : "hover:bg-stone-50 dark:hover:bg-stone-800"
      }`}
    >
      <span className="text-sm">{readiness.flag}</span>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-stone-900 dark:text-stone-100 truncate">
          {readiness.nativeName}
        </p>
      </div>
      {readinessIcon(readiness.level)}
      {demographic && (
        <span className="text-[10px] text-stone-400">{demographic.visitorPercentage}%</span>
      )}
      {isSelected && <Check className="w-3.5 h-3.5 text-indigo-500" />}
    </button>
  );
}

// =============================================================================
// 2. QUALITY BADGE — Per-stop translation quality indicator
// =============================================================================

export interface QualityBadgeProps {
  tier: "excellent" | "good" | "acceptable" | "poor";
  mode: "certified" | "beta" | "basic";
  /** Show details on click */
  showDetails?: boolean;
}

export function QualityBadge({ tier, mode, showDetails = false }: QualityBadgeProps) {
  const [expanded, setExpanded] = useState(false);

  if (mode === "certified") return null; // No badge needed for certified content

  const badgeStyles: Record<string, { bg: string; text: string; label: string }> = {
    beta: { bg: "bg-blue-100 dark:bg-blue-950/30", text: "text-blue-700 dark:text-blue-300", label: "Beta" },
    basic: { bg: "bg-amber-100 dark:bg-amber-950/30", text: "text-amber-700 dark:text-amber-300", label: "Auto" },
  };

  const style = badgeStyles[mode] || badgeStyles.basic;

  return (
    <div className="inline-flex items-center">
      <button
        onClick={showDetails ? () => setExpanded(prev => !prev) : undefined}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${style.bg} ${style.text} ${showDetails ? "cursor-pointer hover:opacity-80" : ""}`}
      >
        {mode === "beta" ? <Sparkles className="w-2.5 h-2.5" /> : <Globe className="w-2.5 h-2.5" />}
        {style.label}
      </button>

      <AnimatePresence>
        {expanded && showDetails && (
          <motion.div
            initial={{ opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -4 }}
            className="ml-2 text-[10px] text-stone-400"
          >
            {mode === "beta" ? "High quality — awaiting native speaker certification" : "Machine translated — quality may vary"}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// =============================================================================
// 3. BASIC MODE BANNER — Disclaimer for machine-translated tours
// =============================================================================

export interface BasicModeBannerProps {
  language: ExpandedLanguage;
  disclaimer: string;
  onSwitchToEnglish: () => void;
  onDismiss: () => void;
}

export function BasicModeBanner({
  language,
  disclaimer,
  onSwitchToEnglish,
  onDismiss,
}: BasicModeBannerProps) {
  const readiness = LANGUAGE_READINESS[language];

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full px-4 py-2.5 bg-amber-50 dark:bg-amber-950/20 border-b border-amber-200 dark:border-amber-800 flex items-start gap-3"
    >
      <div className="flex items-center gap-1.5 mt-0.5 flex-shrink-0">
        <span className="text-sm">{readiness?.flag || "\u{1F310}"}</span>
        <Globe className="w-3.5 h-3.5 text-amber-600" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-amber-800 dark:text-amber-200" dir={readiness?.direction || "ltr"}>
          {disclaimer}
        </p>
        {readiness?.limitations && readiness.limitations.length > 0 && (
          <p className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5">
            {readiness.limitations[0]}
          </p>
        )}
      </div>
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <button
          onClick={onSwitchToEnglish}
          className="text-[10px] px-2 py-1 bg-white dark:bg-stone-800 rounded-md text-stone-600 dark:text-stone-300 hover:bg-stone-100 transition-colors"
        >
          English
        </button>
        <button
          onClick={onDismiss}
          className="p-1 text-amber-500 hover:text-amber-700 transition-colors"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    </motion.div>
  );
}

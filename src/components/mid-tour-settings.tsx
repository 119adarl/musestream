"use client";

/**
 * =============================================================================
 * MID-TOUR SETTINGS PANEL
 * =============================================================================
 *
 * A compact, accessible panel that lets visitors switch languages and toggle
 * accessibility features WITHOUT leaving the tour. Slides up from a small
 * button in the tour header.
 *
 * Features:
 *   - Language picker (EN / ES / FR / HE) with immediate switching
 *   - Caption toggle (on/off with font size)
 *   - Audio description toggle
 *   - Transcript toggle
 *   - High contrast toggle
 *   - Font size adjustment
 *
 * Design principles:
 *   - One-tap toggles — no nested menus
 *   - Screen-reader announced — every change is spoken
 *   - RTL-aware — Hebrew layout flips correctly
 *   - Works with gloves / large tap targets
 * =============================================================================
 */

import React, { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Settings2,
  Languages,
  Captions,
  CaptionsOff,
  Eye,
  Type,
  Contrast,
  ScrollText,
  Check,
  X,
  Map as MapIcon,
  Footprints,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";
import { useAccessibility, type AccessibilitySettings } from "@/lib/accessibility/context";
import {
  SUPPORTED_LANGUAGES,
  LANGUAGE_NAMES,
  LANGUAGE_FLAGS,
  RTL_LANGUAGES,
  type UILanguage,
} from "@/lib/i18n/languages";
import { cn } from "@/lib/utils";

interface MidTourSettingsPanelProps {
  /** Called when language changes mid-tour (for re-narration or announcement) */
  onLanguageChange?: (newLang: UILanguage) => void;
  /** Whether the floating mini-map is visible */
  showMiniMap?: boolean;
  /** Toggle mini-map visibility */
  onToggleMiniMap?: (show: boolean) => void;
  /** Whether walking commentary (pass-by narration) is enabled */
  walkingCommentary?: boolean;
  /** Toggle walking commentary */
  onToggleWalkingCommentary?: (enabled: boolean) => void;
  className?: string;
}

export function MidTourSettingsPanel({
  onLanguageChange,
  showMiniMap = true,
  onToggleMiniMap,
  walkingCommentary = true,
  onToggleWalkingCommentary,
  className,
}: MidTourSettingsPanelProps) {
  const { language, setLanguage, t } = useI18n();
  const { settings, updateSettings, announce } = useAccessibility();
  const [isOpen, setIsOpen] = useState(false);

  const isRTL = RTL_LANGUAGES.includes(language);

  // ── Language switch handler ──
  const handleLanguageSwitch = useCallback((newLang: UILanguage) => {
    setLanguage(newLang);
    announce(
      t.accessibility.languageChanged.replace("{language}", LANGUAGE_NAMES[newLang]),
      "assertive",
    );
    onLanguageChange?.(newLang);
  }, [setLanguage, announce, t.accessibility.languageChanged, onLanguageChange]);

  // ── Toggle handler ──
  const handleToggle = useCallback(<K extends keyof AccessibilitySettings>(
    key: K,
    value: AccessibilitySettings[K],
    label: string,
  ) => {
    updateSettings({ [key]: value });
    announce(`${label}: ${value ? "on" : "off"}`, "polite");
  }, [updateSettings, announce]);

  return (
    <>
      {/* Trigger button — small, fits in header */}
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setIsOpen(true)}
        className={cn(
          "h-10 w-10 p-0 rounded-full",
          className,
        )}
        aria-label={t.accessibility.settings}
      >
        <Settings2 className="w-5 h-5 text-muted-foreground" />
      </Button>

      {/* Panel overlay */}
      <AnimatePresence>
        {isOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/40 z-50"
              onClick={() => setIsOpen(false)}
            />

            {/* Settings sheet */}
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 z-50 bg-background rounded-t-3xl shadow-2xl max-h-[80vh] overflow-y-auto safe-area-bottom"
              dir={isRTL ? "rtl" : "ltr"}
              role="dialog"
              aria-label={t.accessibility.settings}
              aria-modal="true"
            >
              {/* Handle bar */}
              <div className="flex justify-center py-3">
                <div className="w-10 h-1 bg-muted-foreground/20 rounded-full" />
              </div>

              {/* Header */}
              <div className="flex items-center justify-between px-6 pb-4">
                <h2 className="text-lg font-semibold">{t.accessibility.settings}</h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsOpen(false)}
                  className="h-9 w-9 p-0 rounded-full"
                  aria-label={t.common.close}
                >
                  <X className="w-5 h-5" />
                </Button>
              </div>

              <div className="px-6 pb-8 space-y-6">
                {/* ── LANGUAGE SELECTOR ── */}
                <section>
                  <div className="flex items-center gap-2 mb-3">
                    <Languages className="w-4 h-4 text-[var(--terracotta)]" />
                    <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
                      {t.visit.language}
                    </h3>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {SUPPORTED_LANGUAGES.map((lang) => (
                      <button
                        key={lang}
                        onClick={() => handleLanguageSwitch(lang)}
                        className={cn(
                          "flex items-center gap-3 p-3 rounded-xl border-2 transition-all",
                          language === lang
                            ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5"
                            : "border-border hover:border-muted-foreground",
                        )}
                        aria-pressed={language === lang}
                        aria-label={LANGUAGE_NAMES[lang]}
                      >
                        <span className="text-xl" role="img" aria-hidden="true">
                          {LANGUAGE_FLAGS[lang]}
                        </span>
                        <span className={cn(
                          "text-sm font-medium",
                          language === lang && "text-[var(--terracotta)]",
                        )}>
                          {LANGUAGE_NAMES[lang]}
                        </span>
                        {language === lang && (
                          <Check className="w-4 h-4 text-[var(--terracotta)] ml-auto" />
                        )}
                      </button>
                    ))}
                  </div>
                </section>

                {/* ── ACCESSIBILITY QUICK TOGGLES ── */}
                <section>
                  <div className="flex items-center gap-2 mb-3">
                    <Eye className="w-4 h-4 text-[var(--terracotta)]" />
                    <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
                      {t.accessibility.settings}
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {/* Captions */}
                    <ToggleRow
                      icon={settings.showCaptions ? <Captions className="w-5 h-5" /> : <CaptionsOff className="w-5 h-5" />}
                      label={t.accessibility.captions}
                      checked={settings.showCaptions}
                      onChange={(v) => handleToggle("showCaptions", v, t.accessibility.captions)}
                    />

                    {/* Full Transcript */}
                    <ToggleRow
                      icon={<ScrollText className="w-5 h-5" />}
                      label={t.accessibility.transcript}
                      checked={settings.showTranscript}
                      onChange={(v) => handleToggle("showTranscript", v, t.accessibility.transcript)}
                    />

                    {/* Audio Descriptions */}
                    <ToggleRow
                      icon={<Eye className="w-5 h-5" />}
                      label={t.accessibility.audioDescription}
                      checked={settings.audioDescriptions}
                      onChange={(v) => handleToggle("audioDescriptions", v, t.accessibility.audioDescription)}
                    />

                    {/* High Contrast */}
                    <ToggleRow
                      icon={<Contrast className="w-5 h-5" />}
                      label={t.accessibility.highContrast}
                      checked={settings.highContrast}
                      onChange={(v) => handleToggle("highContrast", v, t.accessibility.highContrast)}
                    />

                    {/* Font Size */}
                    <div className="flex items-center justify-between p-3 rounded-xl border border-border">
                      <div className="flex items-center gap-3">
                        <Type className="w-5 h-5 text-muted-foreground" />
                        <span className="text-sm font-medium">{t.accessibility.fontSize}</span>
                      </div>
                      <div className="flex gap-1">
                        {(["normal", "large", "extra-large"] as const).map((size) => (
                          <button
                            key={size}
                            onClick={() => {
                              updateSettings({ fontSize: size });
                              announce(`${t.accessibility.fontSize}: ${size}`, "polite");
                            }}
                            className={cn(
                              "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
                              settings.fontSize === size
                                ? "bg-[var(--terracotta)] text-white"
                                : "bg-muted hover:bg-muted/80",
                            )}
                            aria-pressed={settings.fontSize === size}
                          >
                            {size === "normal" ? "A" : size === "large" ? "A+" : "A++"}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Simplified Language */}
                    <ToggleRow
                      icon={<Languages className="w-5 h-5" />}
                      label={t.accessibility.simplifiedLanguage}
                      checked={settings.simplifiedLanguage}
                      onChange={(v) => handleToggle("simplifiedLanguage", v, t.accessibility.simplifiedLanguage)}
                    />
                  </div>
                </section>

                {/* ── DISPLAY PREFERENCES ── */}
                {onToggleMiniMap && (
                  <section>
                    <div className="flex items-center gap-2 mb-3">
                      <MapIcon className="w-4 h-4 text-[var(--terracotta)]" />
                      <h3 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
                        Display
                      </h3>
                    </div>
                    <div className="space-y-2">
                      <ToggleRow
                        icon={<MapIcon className="w-5 h-5" />}
                        label="Floating Mini Map"
                        checked={showMiniMap}
                        onChange={(v) => {
                          onToggleMiniMap(v);
                          announce(`Mini map: ${v ? "on" : "off"}`, "polite");
                        }}
                      />
                      {onToggleWalkingCommentary && (
                        <ToggleRow
                          icon={<Footprints className="w-5 h-5" />}
                          label="Walking Commentary"
                          checked={walkingCommentary}
                          onChange={(v) => {
                            onToggleWalkingCommentary(v);
                            announce(`Walking commentary: ${v ? "on" : "off"}`, "polite");
                          }}
                        />
                      )}
                    </div>
                  </section>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

// ── Toggle Row sub-component ──

function ToggleRow({
  icon,
  label,
  checked,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className={cn(
        "w-full flex items-center justify-between p-3 rounded-xl border-2 transition-all",
        checked
          ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5"
          : "border-border hover:border-muted-foreground",
      )}
      role="switch"
      aria-checked={checked}
      aria-label={label}
    >
      <div className="flex items-center gap-3">
        <span className={cn(
          checked ? "text-[var(--terracotta)]" : "text-muted-foreground",
        )}>
          {icon}
        </span>
        <span className={cn(
          "text-sm font-medium",
          checked && "text-[var(--terracotta)]",
        )}>
          {label}
        </span>
      </div>
      <div className={cn(
        "w-10 h-6 rounded-full transition-colors relative flex-shrink-0",
        checked ? "bg-[var(--terracotta)]" : "bg-muted",
      )}>
        <div className={cn(
          "absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform",
          checked ? "translate-x-5" : "translate-x-1",
        )} />
      </div>
    </button>
  );
}

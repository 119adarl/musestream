"use client";

/**
 * =============================================================================
 * CONTENT PREFERENCES PANEL
 * =============================================================================
 *
 * Compact settings panel for content sensitivity:
 *   - Romantic language toggle
 *   - Trauma/violence warning toggle
 *   - Contested provenance handling (mention / skip / deep-dive)
 *
 * Appears in /start preferences when couple mode is selected,
 * and in mid-tour settings for all modes.
 */

import React from "react";
import { Shield } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { ContentPreferences } from "@/lib/content-preferences";
import { CONTENT_PREFS_LABELS } from "@/lib/content-preferences";

interface ContentPreferencesPanelProps {
  preferences: ContentPreferences;
  onChange: (prefs: ContentPreferences) => void;
  /** Show the romantic language toggle (only relevant in couple mode) */
  showRomanticToggle?: boolean;
}

export function ContentPreferencesPanel({
  preferences,
  onChange,
  showRomanticToggle = false,
}: ContentPreferencesPanelProps) {
  const { language } = useI18n();
  const L = CONTENT_PREFS_LABELS[language] ?? CONTENT_PREFS_LABELS.en;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-1">
        <Shield className="w-5 h-5 text-[var(--sage)]" />
        <div>
          <p className="text-base font-medium text-foreground">{L.sectionTitle}</p>
          <p className="text-xs text-muted-foreground">{L.sectionDesc}</p>
        </div>
      </div>

      {/* Romantic language (couple mode only) */}
      {showRomanticToggle && (
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={preferences.avoidRomanticLanguage}
            onChange={(e) => onChange({ ...preferences, avoidRomanticLanguage: e.target.checked })}
            className="mt-1 w-4 h-4 rounded border-border accent-[var(--terracotta)]"
          />
          <div>
            <p className="text-sm font-medium text-foreground">{L.romanticLabel}</p>
            <p className="text-xs text-muted-foreground">{L.romanticDesc}</p>
          </div>
        </label>
      )}

      {/* Trauma / violence heads-up */}
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={preferences.warnBeforeTrauma}
          onChange={(e) => onChange({ ...preferences, warnBeforeTrauma: e.target.checked })}
          className="mt-1 w-4 h-4 rounded border-border accent-[var(--terracotta)]"
        />
        <div>
          <p className="text-sm font-medium text-foreground">{L.traumaLabel}</p>
          <p className="text-xs text-muted-foreground">{L.traumaDesc}</p>
        </div>
      </label>

      {/* Contested provenance */}
      <div className="space-y-2">
        <div>
          <p className="text-sm font-medium text-foreground">{L.contestedLabel}</p>
          <p className="text-xs text-muted-foreground">{L.contestedDesc}</p>
        </div>
        <div className="flex gap-2">
          {(["mention", "skip", "deep-dive"] as const).map((opt) => {
            const label = opt === "mention" ? L.contestedMention : opt === "skip" ? L.contestedSkip : L.contestedDeep;
            const isActive = preferences.contestedAcquisitions === opt;
            return (
              <button
                key={opt}
                onClick={() => onChange({ ...preferences, contestedAcquisitions: opt })}
                className={`flex-1 py-2 px-3 text-xs rounded-lg border transition-all ${
                  isActive
                    ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5 text-[var(--terracotta)] font-medium"
                    : "border-border text-muted-foreground hover:border-muted-foreground"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

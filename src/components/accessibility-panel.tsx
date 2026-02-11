"use client";

/**
 * =============================================================================
 * ACCESSIBILITY & INCLUSION PANEL
 * =============================================================================
 *
 * Institution-grade accessibility options:
 *   - Neurodiversity: reduce sudden sounds, add transition warnings
 *   - Hearing impairment: always show captions, larger text
 *   - Language learner: slower pace, simpler vocabulary, key terms defined
 *   - Low vision: high contrast mode, larger controls
 *   - Motor impairment: larger tap targets, fewer gestures
 *
 * Saved to sessionStorage so preferences persist during the visit.
 */

import React from "react";
import { Brain, Ear, Globe2, Eye, Hand } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { AccessibilityProfile } from "@/lib/institutional-config";

// ── Localised labels ─────────────────────────────────────────────────────────

const AL: Record<string, {
  heading: string;
  sub: string;
  neurodiversity: string;
  neurodiversityDesc: string;
  hearing: string;
  hearingDesc: string;
  language: string;
  languageDesc: string;
  lowVision: string;
  lowVisionDesc: string;
  motor: string;
  motorDesc: string;
}> = {
  en: {
    heading: "Accessibility",
    sub: "Adapt the tour to your needs",
    neurodiversity: "Sensory-friendly",
    neurodiversityDesc: "Softer transitions, no sudden sounds",
    hearing: "Hearing support",
    hearingDesc: "Always show captions, larger text",
    language: "Language learner",
    languageDesc: "Simpler vocabulary, slower pace",
    lowVision: "Low vision",
    lowVisionDesc: "High contrast, larger controls",
    motor: "Motor accessibility",
    motorDesc: "Larger tap targets, fewer gestures",
  },
  es: {
    heading: "Accesibilidad",
    sub: "Adapta el recorrido a tus necesidades",
    neurodiversity: "Sensorial amigable",
    neurodiversityDesc: "Transiciones suaves, sin sonidos repentinos",
    hearing: "Soporte auditivo",
    hearingDesc: "Siempre mostrar subtítulos, texto más grande",
    language: "Aprendiz de idioma",
    languageDesc: "Vocabulario más simple, ritmo más lento",
    lowVision: "Baja visión",
    lowVisionDesc: "Alto contraste, controles más grandes",
    motor: "Accesibilidad motriz",
    motorDesc: "Objetivos de toque más grandes, menos gestos",
  },
  he: {
    heading: "נגישות",
    sub: "התאם את הסיור לצרכים שלך",
    neurodiversity: "ידידותי חושית",
    neurodiversityDesc: "מעברים רכים, ללא צלילים פתאומיים",
    hearing: "תמיכה שמיעתית",
    hearingDesc: "הצג תמיד כתוביות, טקסט גדול יותר",
    language: "לומד שפה",
    languageDesc: "אוצר מילים פשוט, קצב איטי יותר",
    lowVision: "ראייה מופחתת",
    lowVisionDesc: "ניגודיות גבוהה, פקדים גדולים יותר",
    motor: "נגישות מוטורית",
    motorDesc: "משטחי מגע גדולים יותר, פחות מחוות",
  },
};

// ── Option definitions ───────────────────────────────────────────────────────

interface AccessibilityOption {
  key: keyof AccessibilityProfile;
  icon: typeof Brain;
  labelKey: "neurodiversity" | "hearing" | "language" | "lowVision" | "motor";
  descKey: "neurodiversityDesc" | "hearingDesc" | "languageDesc" | "lowVisionDesc" | "motorDesc";
}

const OPTIONS: AccessibilityOption[] = [
  { key: "neurodiversityFriendly", icon: Brain, labelKey: "neurodiversity", descKey: "neurodiversityDesc" },
  { key: "hearingImpairment", icon: Ear, labelKey: "hearing", descKey: "hearingDesc" },
  { key: "languageLearner", icon: Globe2, labelKey: "language", descKey: "languageDesc" },
  { key: "lowVision", icon: Eye, labelKey: "lowVision", descKey: "lowVisionDesc" },
  { key: "motorImpairment", icon: Hand, labelKey: "motor", descKey: "motorDesc" },
];

// ── Props ────────────────────────────────────────────────────────────────────

interface AccessibilityPanelProps {
  profile: AccessibilityProfile;
  onChange: (profile: AccessibilityProfile) => void;
}

// ── Component ────────────────────────────────────────────────────────────────

export function AccessibilityPanel({ profile, onChange }: AccessibilityPanelProps) {
  const { language } = useI18n();
  const al = AL[language] ?? AL.en;

  const toggle = (key: keyof AccessibilityProfile) => {
    onChange({ ...profile, [key]: !profile[key] });
  };

  return (
    <div className="space-y-3 p-4 rounded-xl bg-blue-50/50 dark:bg-blue-950/10 border border-blue-200/30 dark:border-blue-800/20">
      <div>
        <h3 className="text-sm font-semibold text-foreground">{al.heading}</h3>
        <p className="text-xs text-muted-foreground">{al.sub}</p>
      </div>

      <div className="space-y-2">
        {OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = profile[opt.key];
          return (
            <button
              key={opt.key}
              onClick={() => toggle(opt.key)}
              className={`w-full flex items-center gap-3 p-3 rounded-xl border-2 transition-all text-left ${
                active
                  ? "border-blue-500/50 bg-blue-500/5"
                  : "border-transparent bg-background/50 hover:bg-background"
              }`}
            >
              <div className={`shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${
                active ? "bg-blue-500/10 text-blue-600 dark:text-blue-400" : "bg-muted text-muted-foreground"
              }`}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className={`text-sm font-medium ${active ? "text-blue-700 dark:text-blue-300" : "text-foreground"}`}>
                  {al[opt.labelKey]}
                </p>
                <p className="text-xs text-muted-foreground">
                  {al[opt.descKey]}
                </p>
              </div>
              <div className={`shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                active ? "border-blue-500 bg-blue-500" : "border-muted-foreground/30"
              }`}>
                {active && <div className="w-2 h-2 rounded-full bg-white" />}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Persistence ──────────────────────────────────────────────────────────────

export function saveAccessibilityProfile(profile: AccessibilityProfile): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem("accessibilityProfile", JSON.stringify(profile));
}

export function loadAccessibilityProfile(): AccessibilityProfile {
  const defaults: AccessibilityProfile = {
    neurodiversityFriendly: false,
    hearingImpairment: false,
    languageLearner: false,
    lowVision: false,
    motorImpairment: false,
  };
  if (typeof window === "undefined") return defaults;
  try {
    const stored = sessionStorage.getItem("accessibilityProfile");
    if (stored) return { ...defaults, ...JSON.parse(stored) };
  } catch { /* ignore */ }
  return defaults;
}

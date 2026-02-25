"use client";

/**
 * =============================================================================
 * FAMILY OPTIONS PANEL
 * =============================================================================
 *
 * Shown when SocialMode = "kids" is selected on /start.
 * Captures:
 *   - Kids age range (4-6 / 7-10 / 11-14)
 *   - Stroller/wheelchair-friendly routing
 *   - Avoid graphic/violent content
 */

import type { Language } from "@/lib/i18n/languages";
import React from "react";
import { Baby, Accessibility, ShieldCheck, Languages } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type { FamilyOptions, KidsAgeRange } from "@/lib/social-context";

interface FamilyOptionsPanelProps {
  options: FamilyOptions;
  onChange: (opts: FamilyOptions) => void;
}

const L: Record<string, {
  ageQ: string; ageDesc: string;
  a46: string; a46d: string; a710: string; a710d: string; a1114: string; a1114d: string;
  strollerLabel: string; strollerDesc: string;
  safeLabel: string; safeDesc: string;
  bilingualLabel: string; bilingualDesc: string; bilingualNone: string;
}> = {
  en: {
    ageQ: "How old are the kids?", ageDesc: "We\u2019ll adapt the language and themes.",
    a46: "4\u20136", a46d: "Short, sensory, playful", a710: "7\u201310", a710d: "Curious, fun facts",
    a1114: "11\u201314", a1114d: "Behind the scenes",
    strollerLabel: "Stroller / wheelchair routing", strollerDesc: "We\u2019ll pick stops with elevator access and wider paths.",
    safeLabel: "Keep it kid-friendly", safeDesc: "Skip works with violence, nudity, or scary themes.",
    bilingualLabel: "Kids speak a different language?", bilingualDesc: "Key phrases will repeat simply in their language.", bilingualNone: "Same as me",
  },
  es: {
    ageQ: "\u00bfQu\u00e9 edad tienen?", ageDesc: "Adaptaremos el lenguaje y los temas.",
    a46: "4\u20136", a46d: "Corto, sensorial, juguet\u00f3n", a710: "7\u201310", a710d: "Curioso, datos divertidos",
    a1114: "11\u201314", a1114d: "Tras bambalinas",
    strollerLabel: "Ruta accesible / cochecito", strollerDesc: "Elegiremos paradas con ascensor y pasillos amplios.",
    safeLabel: "Apto para ni\u00f1os", safeDesc: "Evitar obras con violencia, desnudos o temas aterradores.",
    bilingualLabel: "\u00bfLos ni\u00f1os hablan otro idioma?", bilingualDesc: "Las frases clave se repetir\u00e1n de forma simple en su idioma.", bilingualNone: "Igual que yo",
  },
  he: {
    ageQ: "\u05d1\u05e0\u05d9 \u05db\u05de\u05d4 \u05d4\u05d9\u05dc\u05d3\u05d9\u05dd?", ageDesc: "\u05e0\u05ea\u05d0\u05d9\u05dd \u05d0\u05ea \u05d4\u05e9\u05e4\u05d4 \u05d5\u05d4\u05e0\u05d5\u05e9\u05d0\u05d9\u05dd.",
    a46: "4\u20136", a46d: "\u05e7\u05e6\u05e8, \u05d7\u05d5\u05e9\u05d9, \u05de\u05e9\u05e2\u05e9\u05e2", a710: "7\u201310", a710d: "\u05e1\u05e7\u05e8\u05e0\u05d9, \u05e2\u05d5\u05d1\u05d3\u05d5\u05ea \u05de\u05e2\u05e0\u05d9\u05d9\u05e0\u05d5\u05ea",
    a1114: "11\u201314", a1114d: "\u05de\u05d0\u05d7\u05d5\u05e8\u05d9 \u05d4\u05e7\u05dc\u05e2\u05d9\u05dd",
    strollerLabel: "\u05de\u05e1\u05dc\u05d5\u05dc \u05e0\u05d2\u05d9\u05e9 / \u05db\u05e1\u05d0 \u05d2\u05dc\u05d2\u05dc\u05d9\u05dd", strollerDesc: "\u05e0\u05d1\u05d7\u05e8 \u05ea\u05d7\u05e0\u05d5\u05ea \u05e2\u05dd \u05de\u05e2\u05dc\u05d9\u05ea \u05d5\u05de\u05e2\u05d1\u05e8\u05d9\u05dd \u05e8\u05d7\u05d1\u05d9\u05dd.",
    safeLabel: "\u05de\u05ea\u05d0\u05d9\u05dd \u05dc\u05d9\u05dc\u05d3\u05d9\u05dd", safeDesc: "\u05dc\u05d3\u05dc\u05d2 \u05e2\u05dc \u05d9\u05e6\u05d9\u05e8\u05d5\u05ea \u05e2\u05dd \u05d0\u05dc\u05d9\u05de\u05d5\u05ea, \u05e2\u05d9\u05e8\u05d5\u05dd \u05d0\u05d5 \u05e0\u05d5\u05e9\u05d0\u05d9\u05dd \u05de\u05e4\u05d7\u05d9\u05d3\u05d9\u05dd.",
    bilingualLabel: "\u05d4\u05d9\u05dc\u05d3\u05d9\u05dd \u05de\u05d3\u05d1\u05e8\u05d9\u05dd \u05e9\u05e4\u05d4 \u05d0\u05d7\u05e8\u05ea?", bilingualDesc: "\u05de\u05e9\u05e4\u05d8\u05d9\u05dd \u05de\u05e4\u05ea\u05d7 \u05d9\u05d7\u05d6\u05e8\u05d5 \u05d1\u05e7\u05e6\u05e8\u05d4 \u05d1\u05e9\u05e4\u05d4 \u05e9\u05dc\u05d4\u05dd.", bilingualNone: "\u05d0\u05d5\u05ea\u05d5 \u05d3\u05d1\u05e8 \u05db\u05de\u05d5\u05e0\u05d9",
  },
};

const AGE_RANGES: { value: KidsAgeRange; labelKey: "a46" | "a710" | "a1114"; descKey: "a46d" | "a710d" | "a1114d" }[] = [
  { value: "4-6", labelKey: "a46", descKey: "a46d" },
  { value: "7-10", labelKey: "a710", descKey: "a710d" },
  { value: "11-14", labelKey: "a1114", descKey: "a1114d" },
];

export function FamilyOptionsPanel({ options, onChange }: FamilyOptionsPanelProps) {
  const { language } = useI18n();
  const l = L[language] ?? L.en;

  return (
    <div className="space-y-4 p-4 rounded-xl bg-amber-50/50 dark:bg-amber-950/10 border border-amber-200/30 dark:border-amber-800/20">
      {/* Age range selector */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Baby className="w-5 h-5 text-amber-600" />
          <div>
            <p className="text-sm font-medium text-foreground">{l.ageQ}</p>
            <p className="text-xs text-muted-foreground">{l.ageDesc}</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {AGE_RANGES.map(({ value, labelKey, descKey }) => {
            const isActive = options.ageRange === value;
            return (
              <button
                key={value}
                onClick={() => onChange({ ...options, ageRange: value })}
                className={`p-3 rounded-xl border-2 transition-all text-center ${
                  isActive
                    ? "border-amber-500 bg-amber-500/10"
                    : "border-border hover:border-muted-foreground"
                }`}
              >
                <span className={`text-lg font-bold ${isActive ? "text-amber-600" : "text-foreground"}`}>
                  {l[labelKey]}
                </span>
                <p className="text-[10px] text-muted-foreground mt-0.5 leading-tight">{l[descKey]}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Stroller / wheelchair routing */}
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={options.accessibleRouting}
          onChange={(e) => onChange({ ...options, accessibleRouting: e.target.checked })}
          className="mt-1 w-4 h-4 rounded border-border accent-amber-600"
        />
        <div>
          <div className="flex items-center gap-1.5">
            <Accessibility className="w-3.5 h-3.5 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">{l.strollerLabel}</p>
          </div>
          <p className="text-xs text-muted-foreground">{l.strollerDesc}</p>
        </div>
      </label>

      {/* Kid-safe content */}
      <label className="flex items-start gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={options.avoidGraphicContent}
          onChange={(e) => onChange({ ...options, avoidGraphicContent: e.target.checked })}
          className="mt-1 w-4 h-4 rounded border-border accent-amber-600"
        />
        <div>
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">{l.safeLabel}</p>
          </div>
          <p className="text-xs text-muted-foreground">{l.safeDesc}</p>
        </div>
      </label>

      {/* Bilingual family — kid language */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <Languages className="w-3.5 h-3.5 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium text-foreground">{l.bilingualLabel}</p>
            <p className="text-xs text-muted-foreground">{l.bilingualDesc}</p>
          </div>
        </div>
        <div className="flex gap-2">
          {([null, "en", "es", "he"] as const).map((lang) => {
            const isActive = options.kidLanguage === lang;
            const label = lang === null ? l.bilingualNone : lang === "en" ? "English" : lang === "es" ? "Espa\u00f1ol" : "\u05e2\u05d1\u05e8\u05d9\u05ea";
            return (
              <button
                key={lang ?? "none"}
                onClick={() => onChange({ ...options, kidLanguage: lang })}
                className={`flex-1 py-2 px-2 text-xs rounded-lg border transition-all text-center ${
                  isActive
                    ? "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-medium"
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

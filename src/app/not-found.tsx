"use client";

/**
 * =============================================================================
 * 404 — NOT FOUND
 * =============================================================================
 *
 * Shown when a visitor navigates to a page that doesn't exist.
 * Calm, helpful, museum-themed. Fully localised for EN / ES / HE.
 */

import type { Language } from "@/lib/i18n/languages";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/context";

const NF_COPY: Record<string, { heading: string; body: string; step1: string; step2: string; cta: string }> = {
  en: {
    heading: "This page doesn\u2019t exist",
    body: "Looks like you wandered off the path. No worries \u2014 let\u2019s get you back.",
    step1: "Head back to the start to pick a museum.",
    step2: "If you had a tour in progress, it\u2019s still saved.",
    cta: "Back to start",
  },
  es: {
    heading: "Esta página no existe",
    body: "Parece que te saliste del camino. No te preocupes \u2014 te ayudamos a volver.",
    step1: "Vuelve al inicio para elegir un museo.",
    step2: "Si tenías un recorrido en curso, sigue guardado.",
    cta: "Volver al inicio",
  },
  he: {
    heading: "הדף הזה לא קיים",
    body: "נראה שסטית מהמסלול. אל דאגה \u2014 נחזיר אותך.",
    step1: "חזור לדף הבית כדי לבחור מוזיאון.",
    step2: "אם היה לך סיור פעיל, הוא עדיין שמור.",
    cta: "חזרה לדף הבית",
  },
};

export default function NotFound() {
  const { language } = useI18n();
  const c = NF_COPY[language] ?? NF_COPY.en;

  return (
    <div
      className="min-h-dvh bg-background flex flex-col items-center justify-center px-6 py-12 safe-area-top safe-area-bottom"
      dir={language === "he" ? "rtl" : "ltr"}
    >
      <div className="w-full max-w-sm mx-auto text-center">
        {/* Emoji */}
        <span className="text-5xl block mb-6" role="img" aria-hidden="true">
          🏛️
        </span>

        {/* Heading */}
        <h1 className="font-serif text-2xl text-foreground leading-tight">
          {c.heading}
        </h1>

        {/* Body */}
        <p className="mt-3 text-base text-muted-foreground leading-relaxed">
          {c.body}
        </p>

        {/* Steps */}
        <ol className="mt-6 text-left space-y-2 text-sm text-muted-foreground">
          <li className="flex items-start gap-3">
            <span className="shrink-0 w-6 h-6 rounded-full bg-[var(--terracotta)]/10 text-[var(--terracotta)] text-xs font-bold flex items-center justify-center mt-0.5">
              1
            </span>
            <span className="leading-relaxed">
              {c.step1}
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="shrink-0 w-6 h-6 rounded-full bg-[var(--terracotta)]/10 text-[var(--terracotta)] text-xs font-bold flex items-center justify-center mt-0.5">
              2
            </span>
            <span className="leading-relaxed">
              {c.step2}
            </span>
          </li>
        </ol>

        {/* Action */}
        <Link
          href="/"
          className="mt-8 inline-flex items-center justify-center w-full h-14 text-base font-medium rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white transition-colors"
        >
          {c.cta}
        </Link>
      </div>
    </div>
  );
}

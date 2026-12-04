"use client";

/**
 * =============================================================================
 * AI DISCLOSURE & ONBOARDING
 * =============================================================================
 *
 * Shown ONCE before a user's first tour. After dismissal, stored in
 * localStorage so it never blocks again.
 *
 * Purpose:
 *   1. Tell the user this is AI — clearly, upfront, no fine print.
 *   2. Explain what it can do (audio tours, Q&A, navigation).
 *   3. Explain what it cannot do (real-time exhibit status, ticket info).
 *   4. Frame limitations as honesty, not apology.
 *
 * Tone: Quietly confident. No hype. No apology. A guide introducing itself.
 */

import type { Language } from "@/lib/i18n/languages";
import { useState } from "react";
import { useHydrated } from "@/hooks/use-hydrated";
import { motion, AnimatePresence } from "framer-motion";
import { Bot, Headphones, MessageCircle, ShieldCheck, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { UILanguage, FullLanguageRecord } from "@/lib/i18n/languages";
import { langRecord, getLocalizedTemplate } from "@/lib/i18n/languages";

// ── localStorage key ─────────────────────────────────────────────────────────
const ONBOARDING_KEY = "musestream_onboarding_complete";

// ── Copy per language ────────────────────────────────────────────────────────

interface OnboardingCopy {
  badge: string;
  headline: string;
  subheadline: string;
  capabilities: { icon: "audio" | "qa" | "honesty"; text: string }[];
  limitations: string;
  cta: string;
}

// Tone: A confident, friendly guide introducing itself. Not a legal disclaimer.
// The visitor should think "this is cool" not "this is a robot".
const COPY: FullLanguageRecord<OnboardingCopy> = langRecord({
  en: {
    badge: "AI Guide",
    headline: "Hi \u2014 I\u2019m your guide today.",
    subheadline:
      "I\u2019m not a person, but I know these galleries well. I build every tour from verified museum records and adapt to what interests you.",
    capabilities: [
      {
        icon: "audio",
        text: "I\u2019ll narrate each stop in a natural voice",
      },
      {
        icon: "qa",
        text: "Ask me anything \u2014 I\u2019ll answer if I can",
      },
      {
        icon: "honesty",
        text: "If I\u2019m not sure, I\u2019ll say so",
      },
    ],
    limitations:
      "One thing I can\u2019t do: confirm whether a specific work is on view today. Some pieces travel. If something looks different from what I describe, trust your eyes \u2014 and ask a staff member nearby.",
    cta: "Sounds good \u2014 let\u2019s go",
  },
  es: {
    badge: "Gu\u00eda IA",
    headline: "Hola \u2014 soy tu gu\u00eda hoy.",
    subheadline:
      "No soy una persona, pero conozco bien estas galer\u00edas. Cada recorrido lo construyo con datos verificados del museo y lo adapto a lo que te interesa.",
    capabilities: [
      {
        icon: "audio",
        text: "Narrar\u00e9 cada parada con voz natural",
      },
      {
        icon: "qa",
        text: "Preg\u00fantame lo que quieras \u2014 responder\u00e9 si puedo",
      },
      {
        icon: "honesty",
        text: "Si no estoy seguro, te lo dir\u00e9",
      },
    ],
    limitations:
      "Algo que no puedo hacer: confirmar si una obra espec\u00edfica est\u00e1 en exhibici\u00f3n hoy. Algunas piezas viajan. Si algo se ve diferente de lo que describo, conf\u00eda en tus ojos \u2014 y pregunta a un empleado cercano.",
    cta: "Perfecto \u2014 vamos",
  },
  he: {
    badge: "\u05de\u05d3\u05e8\u05d9\u05da AI",
    headline: "\u05d4\u05d9\u05d9 \u2014 \u05d0\u05e0\u05d9 \u05d4\u05de\u05d3\u05e8\u05d9\u05da \u05e9\u05dc\u05da \u05d4\u05d9\u05d5\u05dd.",
    subheadline:
      "\u05d0\u05e0\u05d9 \u05dc\u05d0 \u05d1\u05df \u05d0\u05d3\u05dd, \u05d0\u05d1\u05dc \u05d0\u05e0\u05d9 \u05de\u05db\u05d9\u05e8 \u05d0\u05ea \u05d4\u05d2\u05dc\u05e8\u05d9\u05d5\u05ea \u05d4\u05d0\u05dc\u05d4 \u05d4\u05d9\u05d8\u05d1. \u05db\u05dc \u05e1\u05d9\u05d5\u05e8 \u05d1\u05e0\u05d5\u05d9 \u05de\u05e0\u05ea\u05d5\u05e0\u05d9\u05dd \u05de\u05d0\u05d5\u05de\u05ea\u05d9\u05dd \u05e9\u05dc \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05d5\u05de\u05d5\u05ea\u05d0\u05dd \u05dc\u05de\u05d4 \u05e9\u05de\u05e2\u05e0\u05d9\u05d9\u05df \u05d0\u05d5\u05ea\u05da.",
    capabilities: [
      {
        icon: "audio",
        text: "\u05d0\u05e7\u05e8\u05d9\u05d0 \u05db\u05dc \u05ea\u05d7\u05e0\u05d4 \u05d1\u05e7\u05d5\u05dc \u05d8\u05d1\u05e2\u05d9",
      },
      {
        icon: "qa",
        text: "\u05ea\u05e9\u05d0\u05dc \u05d0\u05d5\u05ea\u05d9 \u05de\u05d4 \u05e9\u05ea\u05e8\u05e6\u05d4 \u2014 \u05d0\u05e2\u05e0\u05d4 \u05d0\u05dd \u05d0\u05d5\u05db\u05dc",
      },
      {
        icon: "honesty",
        text: "\u05d0\u05dd \u05d0\u05e0\u05d9 \u05dc\u05d0 \u05d1\u05d8\u05d5\u05d7, \u05d0\u05d2\u05d9\u05d3 \u05dc\u05da",
      },
    ],
    limitations:
      "\u05d3\u05d1\u05e8 \u05d0\u05d7\u05d3 \u05e9\u05d0\u05e0\u05d9 \u05dc\u05d0 \u05d9\u05db\u05d5\u05dc \u05dc\u05e2\u05e9\u05d5\u05ea: \u05dc\u05d0\u05e9\u05e8 \u05d0\u05dd \u05d9\u05e6\u05d9\u05e8\u05d4 \u05de\u05e1\u05d5\u05d9\u05de\u05ea \u05de\u05d5\u05e6\u05d2\u05ea \u05d4\u05d9\u05d5\u05dd. \u05d7\u05dc\u05e7 \u05de\u05d4\u05e2\u05d1\u05d5\u05d3\u05d5\u05ea \u05e0\u05d5\u05e1\u05e2\u05d5\u05ea. \u05d0\u05dd \u05de\u05e9\u05d4\u05d5 \u05e0\u05e8\u05d0\u05d4 \u05d0\u05d7\u05e8\u05ea \u05de\u05de\u05d4 \u05e9\u05d0\u05e0\u05d9 \u05de\u05ea\u05d0\u05e8, \u05e1\u05de\u05d5\u05da \u05e2\u05dc \u05d4\u05e2\u05d9\u05e0\u05d9\u05d9\u05dd \u05e9\u05dc\u05da \u2014 \u05d5\u05ea\u05e9\u05d0\u05dc \u05e2\u05d5\u05d1\u05d3 \u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05e7\u05e8\u05d5\u05d1.",
    cta: "\u05e0\u05e9\u05de\u05e2 \u05d8\u05d5\u05d1 \u2014 \u05e7\u05d3\u05d9\u05de\u05d4",
  },
  fr: {
    badge: "Guide IA",
    headline: "Bonjour \u2014 je suis votre guide aujourd\u2019hui.",
    subheadline:
      "Je ne suis pas une personne, mais je connais bien ces galeries. Chaque visite est construite \u00e0 partir de donn\u00e9es v\u00e9rifi\u00e9es du mus\u00e9e et adapt\u00e9e \u00e0 ce qui vous int\u00e9resse.",
    capabilities: [
      {
        icon: "audio",
        text: "Je narrerai chaque arr\u00eat d\u2019une voix naturelle",
      },
      {
        icon: "qa",
        text: "Posez-moi vos questions \u2014 je r\u00e9pondrai si je peux",
      },
      {
        icon: "honesty",
        text: "Si je ne suis pas s\u00fbr, je vous le dirai",
      },
    ],
    limitations:
      "Je ne peux pas confirmer si une \u0153uvre sp\u00e9cifique est visible aujourd\u2019hui. Certaines pi\u00e8ces voyagent. En cas de doute, fiez-vous \u00e0 vos yeux \u2014 et demandez au personnel.",
    cta: "C\u2019est parti",
  },
});

// ── Capability icon ──────────────────────────────────────────────────────────

function CapabilityIcon({ type }: { type: "audio" | "qa" | "honesty" }) {
  const cls = "w-5 h-5 text-[var(--terracotta)]";
  switch (type) {
    case "audio":
      return <Headphones className={cls} />;
    case "qa":
      return <MessageCircle className={cls} />;
    case "honesty":
      return <ShieldCheck className={cls} />;
  }
}

// ── Hook: check whether onboarding is needed ─────────────────────────────────

export function useOnboardingGate(): {
  needsOnboarding: boolean;
  completeOnboarding: () => void;
  loading: boolean;
} {
  const hydrated = useHydrated();
  const [completed, setCompleted] = useState(false);
  // Until hydration we cannot read localStorage, so report "loading".
  const loading = !hydrated;
  const needsOnboarding =
    hydrated && !completed && !localStorage.getItem(ONBOARDING_KEY);

  const completeOnboarding = () => {
    if (typeof window === "undefined") return;
    localStorage.setItem(ONBOARDING_KEY, new Date().toISOString());
    setCompleted(true);
  };

  return { needsOnboarding, completeOnboarding, loading };
}

// ── Component ────────────────────────────────────────────────────────────────

interface OnboardingDisclosureProps {
  language: UILanguage;
  onComplete: () => void;
}

export function OnboardingDisclosure({
  language,
  onComplete,
}: OnboardingDisclosureProps) {
  const copy = COPY[language] ?? COPY.en!;
  const isRTL = language === "he";

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-background z-[60] flex flex-col"
      dir={isRTL ? "rtl" : "ltr"}
    >
      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto px-6 pt-16 pb-32 safe-area-top">
        {/* AI badge — unmistakable */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="flex justify-center mb-8"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[var(--terracotta)]/10 border border-[var(--terracotta)]/20">
            <Bot className="w-4 h-4 text-[var(--terracotta)]" />
            <span className="text-sm font-semibold text-[var(--terracotta)] tracking-wide">
              {copy.badge}
            </span>
          </div>
        </motion.div>

        {/* Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="font-serif text-3xl text-foreground text-center leading-tight mb-4"
        >
          {copy.headline}
        </motion.h1>

        {/* Subheadline */}
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="text-base text-muted-foreground text-center leading-relaxed max-w-sm mx-auto mb-10"
        >
          {copy.subheadline}
        </motion.p>

        {/* Capabilities */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="space-y-4 max-w-sm mx-auto mb-10"
        >
          {copy.capabilities.map((cap, i) => (
            <div
              key={i}
              className="flex items-start gap-4 p-4 rounded-xl bg-muted/40"
            >
              <div className="mt-0.5 shrink-0">
                <CapabilityIcon type={cap.icon} />
              </div>
              <p className="text-sm text-foreground leading-relaxed">
                {cap.text}
              </p>
            </div>
          ))}
        </motion.div>

        {/* Limitations — honest, not apologetic */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="max-w-sm mx-auto"
        >
          <p className="text-sm text-muted-foreground leading-relaxed text-center">
            {copy.limitations}
          </p>
        </motion.div>
      </div>

      {/* Fixed CTA */}
      <div className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-background via-background to-transparent safe-area-bottom">
        <Button
          onClick={onComplete}
          className="w-full h-16 text-lg font-bold rounded-2xl bg-gradient-to-r from-[#E07A5F] via-[#D96248] to-[#C94C32] hover:from-[#D96248] hover:to-[#B84028] text-white shadow-lg shadow-[var(--terracotta)]/30"
        >
          <span className="flex items-center gap-2">
            {copy.cta}
            <ChevronRight className="w-5 h-5" />
          </span>
        </Button>
      </div>
    </motion.div>
  );
}

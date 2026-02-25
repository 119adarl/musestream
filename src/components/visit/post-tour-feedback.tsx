"use client";

/**
 * PostTourFeedback — quick 2-tap categories + optional open text
 */

import type { Language } from "@/lib/i18n/languages";
import React, { useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";

const FEEDBACK_CATEGORIES: Record<string, { positive: string[]; negative: string[] }> = {
  en: {
    positive: ["Learned something new", "Great narration", "Loved the route", "Will come back"],
    negative: ["Audio issues", "Directions were confusing", "Too long / too short", "Didn\u2019t match interests"],
  },
  es: {
    positive: ["Aprendí algo nuevo", "Gran narración", "Me gustó la ruta", "Volveré"],
    negative: ["Problemas de audio", "Las indicaciones confundían", "Muy largo / muy corto", "No coincidió con mis intereses"],
  },
  he: {
    positive: ["\u05dc\u05de\u05d3\u05ea\u05d9 \u05de\u05e9\u05d4\u05d5 \u05d7\u05d3\u05e9", "\u05d4\u05e7\u05e8\u05d9\u05d9\u05e0\u05d5\u05ea \u05de\u05e2\u05d5\u05dc\u05d4", "\u05d0\u05d4\u05d1\u05ea\u05d9 \u05d0\u05ea \u05d4\u05de\u05e1\u05dc\u05d5\u05dc", "\u05d0\u05d7\u05d6\u05d5\u05e8"],
    negative: ["\u05d1\u05e2\u05d9\u05d5\u05ea \u05d0\u05d5\u05d3\u05d9\u05d5", "\u05d4\u05db\u05d9\u05d5\u05d5\u05e0\u05d9\u05dd \u05d1\u05dc\u05d1\u05dc\u05d5", "\u05d0\u05e8\u05d5\u05da/\u05e7\u05e6\u05e8 \u05de\u05d3\u05d9", "\u05dc\u05d0 \u05d4\u05ea\u05d0\u05d9\u05dd \u05dc\u05ea\u05d7\u05d5\u05de\u05d9 \u05d4\u05e2\u05e0\u05d9\u05d9\u05df"],
  },
};

const PTF_LABELS: Record<string, { heading: string; thanks: string; whatWorked: string; whatDidnt: string; placeholder: string; send: string }> = {
  en: { heading: "Quick feedback?", thanks: "Thanks \u2014 this helps us improve.", whatWorked: "What worked", whatDidnt: "What didn\u2019t", placeholder: "Anything else? (optional)", send: "Send feedback" },
  es: { heading: "\u00bfComentarios rápidos?", thanks: "Gracias \u2014 esto nos ayuda a mejorar.", whatWorked: "Qué funcionó", whatDidnt: "Qué no funcionó", placeholder: "\u00bfAlgo más? (opcional)", send: "Enviar" },
  he: { heading: "\u05de\u05e9\u05d5\u05d1 \u05de\u05d4\u05d9\u05e8?", thanks: "\u05ea\u05d5\u05d3\u05d4 \u2014 \u05d6\u05d4 \u05e2\u05d5\u05d6\u05e8 \u05dc\u05e0\u05d5 \u05dc\u05d4\u05e9\u05ea\u05e4\u05e8.", whatWorked: "\u05de\u05d4 \u05e2\u05d1\u05d3", whatDidnt: "\u05de\u05d4 \u05dc\u05d0", placeholder: "\u05de\u05e9\u05d4\u05d5 \u05e0\u05d5\u05e1\u05e3? (\u05d0\u05d5\u05e4\u05e6\u05d9\u05d5\u05e0\u05dc\u05d9)", send: "\u05e9\u05dc\u05d7 \u05de\u05e9\u05d5\u05d1" },
};

export function PostTourFeedback({ language }: { language: string }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [openText, setOpenText] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const cats = FEEDBACK_CATEGORIES[language] ?? FEEDBACK_CATEGORIES.en;
  const lb = PTF_LABELS[language] ?? PTF_LABELS.en;

  const toggle = (tag: string) =>
    setSelected((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));

  const handleSubmit = () => {
    console.log("[PostTourFeedback]", { selected, openText });
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center text-sm text-muted-foreground py-4">
        {lb.thanks}
      </motion.p>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md mt-4 space-y-3" dir={language === "he" ? "rtl" : "ltr"}>
      <p className="text-sm font-medium text-muted-foreground text-center">{lb.heading}</p>
      <div>
        <p className="text-xs text-muted-foreground/70 mb-1">{lb.whatWorked}</p>
        <div className="flex flex-wrap gap-2">
          {cats.positive.map((tag) => (
            <button key={tag} onClick={() => toggle(tag)} className={`px-3 py-1.5 rounded-full text-xs transition-all border ${selected.includes(tag) ? "border-[var(--sage)] bg-[var(--sage)]/10 text-[var(--sage)] font-medium" : "border-border text-muted-foreground hover:border-muted-foreground"}`}>
              {tag}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="text-xs text-muted-foreground/70 mb-1">{lb.whatDidnt}</p>
        <div className="flex flex-wrap gap-2">
          {cats.negative.map((tag) => (
            <button key={tag} onClick={() => toggle(tag)} className={`px-3 py-1.5 rounded-full text-xs transition-all border ${selected.includes(tag) ? "border-[var(--terracotta)] bg-[var(--terracotta)]/10 text-[var(--terracotta)] font-medium" : "border-border text-muted-foreground hover:border-muted-foreground"}`}>
              {tag}
            </button>
          ))}
        </div>
      </div>
      <input
        type="text"
        value={openText}
        onChange={(e) => setOpenText(e.target.value)}
        placeholder={lb.placeholder}
        className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-[var(--terracotta)]/30"
      />
      {selected.length > 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Button onClick={handleSubmit} className="w-full h-10 rounded-xl bg-muted text-foreground hover:bg-muted/80">{lb.send}</Button>
        </motion.div>
      )}
    </motion.div>
  );
}

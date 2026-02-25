"use client";

/**
 * ReorientationSheet — "Where am I?" modal
 * Helps visitors who are lost find their way back to the current stop.
 */

import type { Language } from "@/lib/i18n/languages";
import React from "react";
import { motion } from "framer-motion";
import { Compass, MapPin, X, Footprints, Volume2, HelpCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Localised strings */
const RL: Record<string, {
  title: string; near: string; lookingFor: string;
  speakDirections: string; fallback: string; close: string;
  defaultGallery: string;
}> = {
  en: { title: "Let\u2019s get you back on track", near: "You should be near", lookingFor: "Looking for:", speakDirections: "Speak directions aloud", fallback: "Can\u2019t find it? Ask any museum staff member \u2014 they can point you the right way. Look for gallery numbers above doorways.", close: "Close", defaultGallery: "The current gallery" },
  es: { title: "Te ayudamos a volver al camino", near: "Deberías estar cerca de", lookingFor: "Buscando:", speakDirections: "Escuchar indicaciones", fallback: "\u00bfNo lo encuentras? Pregunta a cualquier empleado del museo \u2014 te indicarán el camino. Busca los números de sala sobre las puertas.", close: "Cerrar", defaultGallery: "La galería actual" },
  he: { title: "\u05d1\u05d5\u05d0 \u05e0\u05d7\u05d6\u05d9\u05e8 \u05d0\u05d5\u05ea\u05da \u05dc\u05de\u05e1\u05dc\u05d5\u05dc", near: "\u05d0\u05ea\u05d4 \u05e6\u05e8\u05d9\u05da \u05dc\u05d4\u05d9\u05d5\u05ea \u05dc\u05d9\u05d3", lookingFor: ":\u05de\u05d7\u05e4\u05e9", speakDirections: "\u05d4\u05e9\u05de\u05e2 \u05d4\u05d5\u05e8\u05d0\u05d5\u05ea \u05d1\u05e7\u05d5\u05dc", fallback: "\u05dc\u05d0 \u05de\u05d5\u05e6\u05d0? \u05e9\u05d0\u05dc \u05db\u05dc \u05e2\u05d5\u05d1\u05d3 \u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u2014 \u05d4\u05dd \u05d9\u05e9\u05de\u05d7\u05d5 \u05dc\u05e2\u05d6\u05d5\u05e8. \u05d7\u05e4\u05e9 \u05de\u05e1\u05e4\u05e8\u05d9 \u05d2\u05dc\u05e8\u05d9\u05d4 \u05de\u05e2\u05dc \u05d4\u05d3\u05dc\u05ea\u05d5\u05ea.", close: "\u05e1\u05d2\u05d5\u05e8", defaultGallery: "\u05d4\u05d2\u05dc\u05e8\u05d9\u05d4 \u05d4\u05e0\u05d5\u05db\u05d7\u05d9\u05ea" },
};

export interface ReorientationSheetProps {
  sectionHint?: string;
  walkingInstruction?: string;
  stopTitle?: string;
  nextSectionHint?: string;
  nextWalkingInstruction?: string;
  language: string;
  onClose: () => void;
  onSpeak?: (text: string) => void;
}

export function ReorientationSheet({
  sectionHint,
  walkingInstruction,
  stopTitle,
  language,
  onClose,
  onSpeak,
}: ReorientationSheetProps) {
  const r = RL[language] ?? RL.en;

  const handleSpeak = () => {
    const text =
      language === "he"
        ? `\u05d0\u05ea\u05d4 \u05e6\u05e8\u05d9\u05da \u05dc\u05d4\u05d9\u05d5\u05ea \u05dc\u05d9\u05d3 ${sectionHint || "\u05d4\u05d2\u05dc\u05e8\u05d9\u05d4 \u05d4\u05e0\u05d5\u05db\u05d7\u05d9\u05ea"}. ${walkingInstruction || ""} \u05e7\u05d7 \u05d0\u05ea \u05d4\u05d6\u05de\u05df \u05e9\u05dc\u05da \u2014 \u05d0\u05e0\u05d9 \u05de\u05d7\u05db\u05d4.`
        : language === "es"
          ? `Deber\u00edas estar cerca de ${sectionHint || "la galer\u00eda actual"}. ${walkingInstruction || ""} T\u00f3mate tu tiempo \u2014 te espero.`
          : `You should be near ${sectionHint || "the current gallery"}. ${walkingInstruction || ""} Take your time \u2014 I'll wait.`;
    if (onSpeak) onSpeak(text);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        className="bg-background rounded-t-2xl rounded-b-xl p-6 w-full max-w-sm shadow-xl"
        onClick={(e) => e.stopPropagation()}
        dir={language === "he" ? "rtl" : "ltr"}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-[var(--terracotta)]" />
            <h3 className="font-serif text-xl text-foreground">{r.title}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-muted"
            aria-label={r.close}
          >
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        <div className="space-y-4">
          <div className="bg-[var(--terracotta)]/5 border border-[var(--terracotta)]/15 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[var(--terracotta)] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">{r.near}</p>
                <p className="text-lg font-medium text-foreground leading-tight">{sectionHint || r.defaultGallery}</p>
                {stopTitle && <p className="text-sm text-muted-foreground mt-1">{r.lookingFor} {stopTitle}</p>}
              </div>
            </div>
          </div>

          {walkingInstruction && (
            <div className="flex items-start gap-3 p-4 bg-muted/40 rounded-xl">
              <Footprints className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
              <p className="text-base text-foreground leading-relaxed">{walkingInstruction}</p>
            </div>
          )}

          <Button
            onClick={handleSpeak}
            className="w-full h-14 text-base rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
          >
            <Volume2 className="w-5 h-5 mr-2" />
            {r.speakDirections}
          </Button>

          <div className="flex items-start gap-3 pt-2">
            <HelpCircle className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
            <p className="text-sm text-muted-foreground leading-relaxed">{r.fallback}</p>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

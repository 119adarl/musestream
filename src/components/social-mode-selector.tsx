"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Users, Heart, Baby, User, GraduationCap, Camera } from "lucide-react";
import type { SocialMode } from "@/lib/social-context";
import { useI18n } from "@/lib/i18n/context";

interface SocialModeSelectorProps {
  currentMode: SocialMode;
  onModeChange: (mode: SocialMode) => void;
}

/**
 * Social mode selector component
 * Allows users to choose who they're visiting with
 */
export function SocialModeSelector({ currentMode, onModeChange }: SocialModeSelectorProps) {
  const { t, language } = useI18n();

  const L: Record<string, { q: string; solo: string; solod: string; couple: string; coupled: string; kids: string; kidsd: string; friends: string; friendsd: string; scholarly: string; scholarlyd: string; creator: string; creatord: string }> = {
    en: { q: "Who are you with?", solo: "Just me", solod: "Personal pace", couple: "With someone", coupled: "Lighter tone, conversation starters", kids: "With kids", kidsd: "Fun, short, interactive", friends: "With friends", friendsd: "Debates and fun facts", scholarly: "Scholarly", scholarlyd: "Deeper context, sources, interpretations", creator: "Creator", creatord: "Photo tips, caption facts, audio clips" },
    es: { q: "\u00bfCon qui\u00e9n visitas?", solo: "Solo/a", solod: "A mi ritmo", couple: "En pareja", coupled: "Tono ligero, temas de conversaci\u00f3n", kids: "Con ni\u00f1os", kidsd: "Divertido, corto, interactivo", friends: "Con amigos", friendsd: "Datos curiosos y debates", scholarly: "Acad\u00e9mico", scholarlyd: "Contexto profundo, fuentes, interpretaciones", creator: "Creador", creatord: "Fotos, datos para redes, clips de audio" },
    he: { q: "\u05e2\u05dd \u05de\u05d9 \u05d0\u05ea\u05d4 \u05de\u05d1\u05e7\u05e8?", solo: "\u05dc\u05d1\u05d3", solod: "\u05d1\u05e7\u05e6\u05d1 \u05e9\u05dc\u05d9", couple: "\u05d1\u05d6\u05d5\u05d2", coupled: "\u05d8\u05d5\u05df \u05e7\u05dc\u05d9\u05dc, \u05e0\u05d5\u05e9\u05d0\u05d9 \u05e9\u05d9\u05d7\u05d4", kids: "\u05e2\u05dd \u05d9\u05dc\u05d3\u05d9\u05dd", kidsd: "\u05db\u05d9\u05e3, \u05e7\u05e6\u05e8, \u05d0\u05d9\u05e0\u05d8\u05e8\u05d0\u05e7\u05d8\u05d9\u05d1\u05d9", friends: "\u05e2\u05dd \u05d7\u05d1\u05e8\u05d9\u05dd", friendsd: "\u05e2\u05d5\u05d1\u05d3\u05d5\u05ea \u05de\u05e2\u05e0\u05d9\u05d9\u05e0\u05d5\u05ea \u05d5\u05d3\u05d9\u05d5\u05e0\u05d9\u05dd", scholarly: "\u05d0\u05e7\u05d3\u05de\u05d9", scholarlyd: "\u05d4\u05e7\u05e9\u05e8 \u05de\u05e2\u05de\u05d9\u05e7, \u05de\u05e7\u05d5\u05e8\u05d5\u05ea, \u05e4\u05e8\u05e9\u05e0\u05d5\u05d9\u05d5\u05ea", creator: "\u05d9\u05d5\u05e6\u05e8", creatord: "\u05d8\u05d9\u05e4\u05d9\u05dd \u05dc\u05e6\u05d9\u05dc\u05d5\u05dd, \u05e2\u05d5\u05d1\u05d3\u05d5\u05ea, \u05e7\u05dc\u05d9\u05e4\u05d9\u05dd" },
  };
  const l = L[language] ?? L.en;

  const modes: Array<{
    mode: SocialMode;
    icon: React.ReactNode;
    label: string;
    description: string;
  }> = [
    { mode: "solo", icon: <User className="w-5 h-5" />, label: l.solo, description: l.solod },
    { mode: "date", icon: <Heart className="w-5 h-5" />, label: l.couple, description: l.coupled },
    { mode: "kids", icon: <Baby className="w-5 h-5" />, label: l.kids, description: l.kidsd },
    { mode: "friends", icon: <Users className="w-5 h-5" />, label: l.friends, description: l.friendsd },
    { mode: "scholarly", icon: <GraduationCap className="w-5 h-5" />, label: l.scholarly, description: l.scholarlyd },
    { mode: "creator", icon: <Camera className="w-5 h-5" />, label: l.creator, description: l.creatord },
  ];

  return (
    <div className="space-y-3">
      <label className="text-base font-medium text-foreground flex items-center gap-2">
        <Users className="w-5 h-5 text-[var(--sage)]" />
        {l.q}
      </label>
      <div className="grid grid-cols-2 gap-2">
        {modes.map((modeOption) => (
          <button
            key={modeOption.mode}
            onClick={() => onModeChange(modeOption.mode)}
            className={`p-3 rounded-xl border-2 transition-all text-left ${
              currentMode === modeOption.mode
                ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5"
                : "border-border hover:border-muted-foreground"
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              <div
                className={`${
                  currentMode === modeOption.mode
                    ? "text-[var(--terracotta)]"
                    : "text-muted-foreground"
                }`}
              >
                {modeOption.icon}
              </div>
              <span
                className={`text-sm font-semibold ${
                  currentMode === modeOption.mode
                    ? "text-[var(--terracotta)]"
                    : "text-foreground"
                }`}
              >
                {modeOption.label}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">{modeOption.description}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

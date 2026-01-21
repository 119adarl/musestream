"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Users, Heart, Baby, User } from "lucide-react";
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

  const modes: Array<{
    mode: SocialMode;
    icon: React.ReactNode;
    label: string;
    description: string;
  }> = [
    {
      mode: "solo",
      icon: <User className="w-5 h-5" />,
      label: language === "es" ? "Solo" : "Solo",
      description: language === "es" ? "Visita individual" : "Individual visit",
    },
    {
      mode: "kids",
      icon: <Baby className="w-5 h-5" />,
      label: language === "es" ? "Con Niños" : "Kids Mode",
      description: language === "es" ? "Adaptado para niños" : "Adapted for kids",
    },
    {
      mode: "date",
      icon: <Heart className="w-5 h-5" />,
      label: language === "es" ? "En Pareja" : "Date Mode",
      description: language === "es" ? "Tono ligero y conversacional" : "Light, conversational tone",
    },
    {
      mode: "friends",
      icon: <Users className="w-5 h-5" />,
      label: language === "es" ? "Con Amigos" : "Friends Mode",
      description: language === "es" ? "Datos curiosos y debates" : "Fun facts and debates",
    },
  ];

  return (
    <div className="space-y-3">
      <label className="text-sm font-medium text-foreground flex items-center gap-2">
        <Users className="w-4 h-4 text-[var(--sage)]" />
        {language === "es" ? "¿Con quién visitas?" : "Who are you visiting with?"}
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

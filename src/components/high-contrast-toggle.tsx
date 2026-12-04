"use client";

import type { Language } from "@/lib/i18n/languages";
import { useState, useEffect } from "react";
import { useHydrated } from "@/hooks/use-hydrated";
import { Button } from "@/components/ui/button";
import { Contrast } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

/**
 * High contrast mode toggle
 * Helps with screen glare in bright museum environments
 */
export function HighContrastToggle() {
  const { language } = useI18n();
  const hydrated = useHydrated();
  // null = the visitor has not toggled in this session; fall back to the
  // saved preference once we are on the client.
  const [override, setIsHighContrast] = useState<boolean | null>(null);
  const isHighContrast =
    override ?? (hydrated && localStorage.getItem("highContrastMode") === "true");

  useEffect(() => {
    // Apply a previously saved preference on first load
    if (isHighContrast) {
      document.documentElement.classList.add("high-contrast");
    }
  }, [isHighContrast]);

  const toggleHighContrast = () => {
    const newValue = !isHighContrast;
    setIsHighContrast(newValue);
    
    if (typeof window !== "undefined") {
      localStorage.setItem("highContrastMode", String(newValue));
      
      if (newValue) {
        document.documentElement.classList.add("high-contrast");
      } else {
        document.documentElement.classList.remove("high-contrast");
      }
    }
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggleHighContrast}
      className="h-10 w-10 p-0"
      title={language === "es" ? "Alto contraste" : "High contrast"}
    >
      <Contrast className={`w-4 h-4 ${isHighContrast ? "text-[var(--terracotta)]" : ""}`} />
    </Button>
  );
}

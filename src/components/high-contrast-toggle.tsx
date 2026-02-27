"use client";

import type { Language } from "@/lib/i18n/languages";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Contrast } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";

/**
 * High contrast mode toggle
 * Helps with screen glare in bright museum environments
 */
export function HighContrastToggle() {
  const { language } = useI18n();
  const [isHighContrast, setIsHighContrast] = useState(false);

  useEffect(() => {
    // Check if high contrast was previously enabled
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("highContrastMode");
      if (saved === "true") {
        setIsHighContrast(true);
        document.documentElement.classList.add("high-contrast");
      }
    }
  }, []);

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

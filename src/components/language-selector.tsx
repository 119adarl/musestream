"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Globe, Check } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { SUPPORTED_LANGUAGES, LANGUAGE_NAMES, LANGUAGE_FLAGS, type UILanguage } from "@/lib/i18n/languages";
import { Button } from "@/components/ui/button";

interface LanguageSelectorProps {
  /** Size variant */
  size?: "sm" | "md" | "lg";
  /** Show as dropdown or inline buttons */
  variant?: "dropdown" | "inline";
  /** Compact mode — icon only, no text label on the trigger */
  compact?: boolean;
  /** Custom class name */
  className?: string;
}

/**
 * Language selector component
 */
export function LanguageSelector({
  size = "md",
  variant = "dropdown",
  compact = false,
  className = "",
}: LanguageSelectorProps) {
  const { language, setLanguage } = useI18n();
  const [isOpen, setIsOpen] = React.useState(false);

  const sizeClasses = {
    sm: "text-xs px-2 py-1",
    md: "text-sm px-3 py-1.5",
    lg: "text-base px-4 py-2",
  };

  if (variant === "inline") {
    return (
      <div className={`flex items-center gap-2 ${className}`}>
        {SUPPORTED_LANGUAGES.map((lang) => (
          <button
            key={lang}
            onClick={() => setLanguage(lang)}
            className={`
              flex items-center gap-1.5 rounded-lg border transition-colors touch-target
              ${sizeClasses[size]}
              ${
                language === lang
                  ? "bg-[var(--terracotta)]/10 border-[var(--terracotta)]/30 text-[var(--terracotta)]"
                  : "bg-muted border-border text-muted-foreground hover:bg-muted/80"
              }
            `}
          >
            <span>{LANGUAGE_FLAGS[lang]}</span>
            <span className="font-medium">{LANGUAGE_NAMES[lang]}</span>
            {language === lang && <Check className="w-3 h-3" />}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <Button
        variant="outline"
        size={size === "sm" ? "sm" : "default"}
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-1.5 ${compact ? "px-2" : "gap-2"}`}
      >
        <Globe className="w-4 h-4" />
        <span>{LANGUAGE_FLAGS[language]}</span>
        {!compact && <span>{LANGUAGE_NAMES[language]}</span>}
      </Button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={() => setIsOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute top-full mt-2 right-0 z-50 bg-card border border-border rounded-lg shadow-lg overflow-hidden min-w-[160px]"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  onClick={() => {
                    setLanguage(lang);
                    setIsOpen(false);
                  }}
                  className={`
                    w-full flex items-center gap-2 px-3 py-2 text-left transition-colors touch-target
                    ${
                      language === lang
                        ? "bg-[var(--terracotta)]/10 text-[var(--terracotta)]"
                        : "hover:bg-muted text-foreground"
                    }
                  `}
                >
                  <span>{LANGUAGE_FLAGS[lang]}</span>
                  <span className="flex-1 font-medium">{LANGUAGE_NAMES[lang]}</span>
                  {language === lang && <Check className="w-4 h-4" />}
                </button>
              ))}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

// Fix React import
import React from "react";

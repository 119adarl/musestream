"use client";

import type { Language } from "../i18n/languages";
import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import type { UILanguage } from "./languages";
import { translations, SUPPORTED_LANGUAGES } from "./languages";

const LANGUAGE_STORAGE_KEY = "museum_language";

interface I18nContextValue {
  language: UILanguage;
  setLanguage: (lang: UILanguage) => void;
  t: typeof translations.en;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

/**
 * Get initial language from localStorage or browser preference
 */
function getInitialLanguage(): UILanguage {
  if (typeof window === "undefined") return "en";
  
  const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (stored && SUPPORTED_LANGUAGES.includes(stored as UILanguage)) {
    return stored as UILanguage;
  }
  
  // Try to detect from browser
  const browserLang = navigator.language.split("-")[0];
  if (browserLang === "es") return "es";
  if (browserLang === "fr") return "fr";
  if (browserLang === "he") return "he";
  
  return "en";
}

/**
 * I18n Provider component
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<UILanguage>(getInitialLanguage);

  useEffect(() => {
    // Sync with localStorage
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored && SUPPORTED_LANGUAGES.includes(stored as UILanguage)) {
      setLanguageState(stored as UILanguage);
    }
  }, []);

  const setLanguage = (lang: UILanguage) => {
    setLanguageState(lang);
    if (typeof window !== "undefined") {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    }
  };

  const value: I18nContextValue = {
    language,
    setLanguage,
    t: translations[language],
  };

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/**
 * Hook to use i18n translations
 */
export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return context;
}

/**
 * Helper to format strings with placeholders
 * Example: format("Found {count} items", { count: 5 })
 */
export function formatTranslation(
  template: string,
  values: Record<string, string | number>
): string {
  let result = template;
  for (const [key, value] of Object.entries(values)) {
    result = result.replace(new RegExp(`\\{${key}\\}`, "g"), String(value));
  }
  return result;
}

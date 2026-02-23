"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  ReactNode,
} from "react";
import type { UILanguage, Translations, StaticLanguage } from "./languages";
import { translations as staticTranslations, SUPPORTED_LANGUAGES, STATIC_LANGUAGES } from "./languages";
import {
  loadCachedTranslations,
  saveCachedTranslations,
  fetchTranslations,
} from "./translator";

const LANGUAGE_STORAGE_KEY = "museum_language";

interface I18nContextValue {
  language: UILanguage;
  setLanguage: (lang: UILanguage) => void;
  t: Translations;
  isTranslating: boolean;
}

const I18nContext = createContext<I18nContextValue | undefined>(undefined);

function isStaticLanguage(lang: UILanguage): lang is StaticLanguage {
  return (STATIC_LANGUAGES as string[]).includes(lang);
}

function getInitialLanguage(): UILanguage {
  if (typeof window === "undefined") return "en";

  const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (stored && (SUPPORTED_LANGUAGES as string[]).includes(stored)) {
    return stored as UILanguage;
  }

  const browserLang = navigator.language.split("-")[0];
  if ((SUPPORTED_LANGUAGES as string[]).includes(browserLang)) {
    return browserLang as UILanguage;
  }

  return "en";
}

function getTranslationsSync(lang: UILanguage): Translations {
  if (isStaticLanguage(lang)) {
    return staticTranslations[lang];
  }
  const cached = loadCachedTranslations(lang);
  if (cached) return cached;
  return staticTranslations.en;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<UILanguage>(getInitialLanguage);
  const [currentTranslations, setCurrentTranslations] = useState<Translations>(
    () => getTranslationsSync(getInitialLanguage()),
  );
  const [isTranslating, setIsTranslating] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const loadDynamicTranslations = useCallback(async (lang: UILanguage) => {
    if (isStaticLanguage(lang)) {
      setCurrentTranslations(staticTranslations[lang]);
      return;
    }

    const cached = loadCachedTranslations(lang);
    if (cached) {
      setCurrentTranslations(cached);
      return;
    }

    setIsTranslating(true);
    // Fall back to English immediately while we fetch
    setCurrentTranslations(staticTranslations.en);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const translated = await fetchTranslations(lang, controller.signal);
      if (!controller.signal.aborted) {
        saveCachedTranslations(lang, translated);
        setCurrentTranslations(translated);
      }
    } catch {
      // On failure, keep English — the UI is still usable
    } finally {
      if (!controller.signal.aborted) {
        setIsTranslating(false);
      }
    }
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored && (SUPPORTED_LANGUAGES as string[]).includes(stored)) {
      const lang = stored as UILanguage;
      setLanguageState(lang);
      loadDynamicTranslations(lang);
    }
  }, [loadDynamicTranslations]);

  const setLanguage = useCallback(
    (lang: UILanguage) => {
      setLanguageState(lang);
      if (typeof window !== "undefined") {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
      }
      loadDynamicTranslations(lang);
    },
    [loadDynamicTranslations],
  );

  const value: I18nContextValue = {
    language,
    setLanguage,
    t: currentTranslations,
    isTranslating,
  };

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return context;
}

/**
 * Helper to format strings with placeholders.
 * Example: format("Found {count} items", { count: 5 })
 */
export function formatTranslation(
  template: string,
  values: Record<string, string | number>,
): string {
  let result = template;
  for (const [key, value] of Object.entries(values)) {
    result = result.replace(new RegExp(`\\{${key}\\}`, "g"), String(value));
  }
  return result;
}

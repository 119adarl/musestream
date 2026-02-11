"use client";

/**
 * =============================================================================
 * HTML LANG + DIR SYNC
 * =============================================================================
 *
 * Keeps <html lang="…" dir="…"> in sync with the current i18n language.
 * Rendered inside <body> so it doesn't interfere with the server-rendered
 * <html> tag. Uses useEffect to patch the DOM attributes client-side.
 *
 * This is important for:
 *   - Screen reader language detection
 *   - Browser auto-translate features
 *   - Document-level RTL for Hebrew
 */

import { useEffect } from "react";
import { useI18n } from "@/lib/i18n/context";

const RTL_LANGUAGES = new Set(["he", "ar"]);

export function HtmlLangSync() {
  const { language } = useI18n();

  useEffect(() => {
    const html = document.documentElement;
    html.lang = language;
    html.dir = RTL_LANGUAGES.has(language) ? "rtl" : "ltr";
  }, [language]);

  return null;
}

/**
 * Dynamic translation service for UI strings.
 *
 * Providers (in priority order):
 *   1. DeepL API — high-quality neural MT, requires DEEPL_API_KEY
 *   2. LibreTranslate — open-source self-hostable fallback
 *   3. Google Translate (free endpoint) — last resort
 *
 * The client never calls providers directly. Instead it POSTs to
 * /api/translate which runs server-side. Translated bundles are
 * cached in localStorage so subsequent visits are instant.
 */

import type { Translations } from "./languages";
import type { UILanguage } from "./languages";
import { translations as staticTranslations } from "./languages";

const CACHE_PREFIX = "musestream_i18n_";
const CACHE_VERSION = 1;

interface CachedBundle {
  v: number;
  lang: UILanguage;
  translations: Translations;
  ts: number;
}

function cacheKey(lang: UILanguage): string {
  return `${CACHE_PREFIX}${lang}_v${CACHE_VERSION}`;
}

/**
 * Load cached translation bundle from localStorage.
 * Returns null if missing, expired (>7 days), or wrong version.
 */
export function loadCachedTranslations(lang: UILanguage): Translations | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(cacheKey(lang));
    if (!raw) return null;
    const parsed: CachedBundle = JSON.parse(raw);
    if (parsed.v !== CACHE_VERSION) return null;
    const sevenDays = 7 * 24 * 60 * 60 * 1000;
    if (Date.now() - parsed.ts > sevenDays) return null;
    return parsed.translations;
  } catch {
    return null;
  }
}

/**
 * Save a translated bundle to localStorage.
 */
export function saveCachedTranslations(lang: UILanguage, t: Translations): void {
  if (typeof window === "undefined") return;
  try {
    const bundle: CachedBundle = {
      v: CACHE_VERSION,
      lang,
      translations: t,
      ts: Date.now(),
    };
    localStorage.setItem(cacheKey(lang), JSON.stringify(bundle));
  } catch {
    // localStorage full or unavailable — silently ignore
  }
}

/**
 * Flatten a Translations object into a Record<string, string>
 * where keys are dot-separated paths (e.g. "common.loading").
 */
export function flattenTranslations(t: Translations): Record<string, string> {
  const flat: Record<string, string> = {};
  for (const [section, values] of Object.entries(t)) {
    for (const [key, value] of Object.entries(values as Record<string, string>)) {
      flat[`${section}.${key}`] = value;
    }
  }
  return flat;
}

/**
 * Unflatten a Record<string, string> back into a Translations object.
 */
export function unflattenTranslations(flat: Record<string, string>): Translations {
  const result: Record<string, Record<string, string>> = {};
  for (const [path, value] of Object.entries(flat)) {
    const [section, key] = path.split(".");
    if (!result[section]) result[section] = {};
    result[section][key] = value;
  }
  return result as unknown as Translations;
}

/**
 * Fetch translations for a language from the server-side translation API.
 * The API handles provider selection (DeepL, LibreTranslate, etc.).
 */
export async function fetchTranslations(
  targetLang: UILanguage,
  signal?: AbortSignal,
): Promise<Translations> {
  const englishStrings = flattenTranslations(staticTranslations.en);

  const res = await fetch("/api/translate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      texts: englishStrings,
      targetLang,
      sourceLang: "en",
    }),
    signal,
  });

  if (!res.ok) {
    throw new Error(`Translation API returned ${res.status}`);
  }

  const data = await res.json() as { translations: Record<string, string> };
  return unflattenTranslations(data.translations);
}

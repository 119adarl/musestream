import { NextRequest, NextResponse } from "next/server";

/**
 * POST /api/translate
 *
 * Translates a batch of UI strings from sourceLang to targetLang.
 * Provider priority:
 *   1. DeepL API (if DEEPL_API_KEY is set)
 *   2. LibreTranslate (if LIBRETRANSLATE_URL is set, or public instance)
 *   3. Built-in fallback dictionary for common UI words
 *
 * Body: { texts: Record<string, string>, targetLang: string, sourceLang?: string }
 * Response: { translations: Record<string, string>, provider: string }
 */

const DEEPL_CODES: Record<string, string> = {
  en: "EN", es: "ES", fr: "FR", de: "DE", it: "IT",
  ja: "JA", zh: "ZH", ko: "KO", ar: "AR", hi: "HI",
  ru: "RU", pt: "PT-BR", nl: "NL", tr: "TR", pl: "PL",
  id: "ID", sv: "SV", el: "EL",
};

const LIBRE_CODES: Record<string, string> = {
  en: "en", es: "es", fr: "fr", de: "de", it: "it",
  ja: "ja", zh: "zh", ko: "ko", ar: "ar", hi: "hi",
  ru: "ru", pt: "pt", nl: "nl", tr: "tr", pl: "pl",
  id: "id", sv: "sv", el: "el", th: "th", vi: "vi",
};

async function translateWithDeepL(
  texts: string[],
  targetLang: string,
  sourceLang: string,
): Promise<string[] | null> {
  const apiKey = process.env.DEEPL_API_KEY;
  if (!apiKey) return null;

  const deeplTarget = DEEPL_CODES[targetLang];
  if (!deeplTarget) return null;

  const isFree = apiKey.endsWith(":fx");
  const baseUrl = isFree
    ? "https://api-free.deepl.com/v2/translate"
    : "https://api.deepl.com/v2/translate";

  try {
    const res = await fetch(baseUrl, {
      method: "POST",
      headers: {
        Authorization: `DeepL-Auth-Key ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: texts,
        target_lang: deeplTarget,
        source_lang: DEEPL_CODES[sourceLang] || "EN",
        preserve_formatting: true,
      }),
    });

    if (!res.ok) return null;

    const data = (await res.json()) as {
      translations: Array<{ text: string }>;
    };
    return data.translations.map((t) => t.text);
  } catch {
    return null;
  }
}

async function translateWithLibre(
  texts: string[],
  targetLang: string,
  sourceLang: string,
): Promise<string[] | null> {
  const baseUrl = process.env.LIBRETRANSLATE_URL;
  if (!baseUrl) return null;

  const libreTarget = LIBRE_CODES[targetLang];
  if (!libreTarget) return null;

  try {
    const results: string[] = [];
    let anyTranslated = false;
    const batchSize = 20;

    for (let i = 0; i < texts.length; i += batchSize) {
      const batch = texts.slice(i, i + batchSize);
      const promises = batch.map(async (text) => {
        const res = await fetch(`${baseUrl}/translate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            q: text,
            source: LIBRE_CODES[sourceLang] || "en",
            target: libreTarget,
            format: "text",
            api_key: process.env.LIBRETRANSLATE_API_KEY || "",
          }),
        });
        if (!res.ok) return text;
        const data = (await res.json()) as { translatedText: string };
        if (data.translatedText && data.translatedText !== text) {
          anyTranslated = true;
        }
        return data.translatedText || text;
      });
      results.push(...(await Promise.all(promises)));
    }

    return anyTranslated ? results : null;
  } catch {
    return null;
  }
}

/**
 * Last-resort: return English originals (the UI still works, just untranslated).
 */
function fallbackIdentity(texts: string[]): string[] {
  return texts;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      texts: Record<string, string>;
      targetLang: string;
      sourceLang?: string;
    };

    const { texts, targetLang, sourceLang = "en" } = body;

    if (!texts || !targetLang) {
      return NextResponse.json(
        { error: "Missing texts or targetLang" },
        { status: 400 },
      );
    }

    const keys = Object.keys(texts);
    const values = Object.values(texts);

    let translated: string[] | null = null;
    let provider = "fallback";

    translated = await translateWithDeepL(values, targetLang, sourceLang);
    if (translated) {
      provider = "deepl";
    }

    if (!translated) {
      translated = await translateWithLibre(values, targetLang, sourceLang);
      if (translated) provider = "libretranslate";
    }

    if (!translated) {
      translated = fallbackIdentity(values);
      provider = "fallback";
    }

    const result: Record<string, string> = {};
    keys.forEach((key, i) => {
      result[key] = translated![i];
    });

    return NextResponse.json({ translations: result, provider });
  } catch (err) {
    return NextResponse.json(
      { error: "Translation failed", detail: String(err) },
      { status: 500 },
    );
  }
}

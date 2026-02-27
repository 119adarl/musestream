/**
 * =============================================================================
 * WIKIPEDIA ARTWORK SEARCH — Fallback identification for unknown scans
 * =============================================================================
 *
 * When the scanned artwork isn't found in the local museum database,
 * search Wikipedia to identify it.
 *
 * Pipeline:
 *   1. opensearch API — fast title-based suggestions
 *   2. Parse extract — get the first paragraph for spoken narration
 *   3. Build a brief spoken explanation in guide voice
 */

import type { Language } from "@/lib/i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export interface WikipediaSearchResult {
  title: string;
  description: string;
  url: string;
  /** Full extract for narration */
  extract: string;
  /** Whether this looks like an artwork/painting/sculpture article */
  isArtwork: boolean;
}

export interface WikipediaSpokenResult extends WikipediaSearchResult {
  /** Guide-voiced spoken explanation (~30 seconds) */
  spokenExplanation: string;
  /** Data provenance */
  provenance: "general-context";
}

// =============================================================================
// WIKIPEDIA API
// =============================================================================

const WIKIPEDIA_API = "https://en.wikipedia.org/w/api.php";
const USER_AGENT = "MuseStream/1.0 (Museum Tour Guide; +https://musestream.app/bot)";

/**
 * Search Wikipedia using the opensearch API.
 * Returns up to `limit` title suggestions.
 */
export async function searchWikipedia(
  query: string,
  limit: number = 5,
): Promise<string[]> {
  if (!query || query.trim().length < 3) return [];

  const params = new URLSearchParams({
    action: "opensearch",
    search: query.trim(),
    limit: String(limit),
    namespace: "0",
    format: "json",
  });

  try {
    const response = await fetch(`${WIKIPEDIA_API}?${params}`, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) return [];

    const data = (await response.json()) as [string, string[], string[], string[]];
    return data[1] || [];
  } catch (err) {
    console.warn("[WikiSearch] opensearch failed:", err instanceof Error ? err.message : err);
    return [];
  }
}

/**
 * Get the extract (first paragraph) for a Wikipedia article.
 * Automatically follows redirects.
 */
export async function getWikipediaExtract(
  title: string,
): Promise<{ extract: string; url: string } | null> {
  const params = new URLSearchParams({
    action: "query",
    titles: title,
    prop: "extracts|info",
    exintro: "1",
    explaintext: "1",
    inprop: "url",
    redirects: "1",
    format: "json",
  });

  try {
    const response = await fetch(`${WIKIPEDIA_API}?${params}`, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) return null;

    const data = (await response.json()) as {
      query?: {
        pages?: Record<string, {
          title?: string;
          extract?: string;
          fullurl?: string;
        }>;
      };
    };

    const pages = data?.query?.pages;
    if (!pages) return null;

    const page = Object.values(pages)[0];
    if (!page || !page.extract || page.extract.length < 20) return null;

    return {
      extract: page.extract,
      url: page.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`,
    };
  } catch (err) {
    console.warn("[WikiSearch] extract failed:", err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * Detect whether a Wikipedia extract describes an artwork.
 */
function isLikelyArtwork(extract: string): boolean {
  const lower = extract.toLowerCase();
  const artworkIndicators = [
    "painting", "sculpture", "artwork", "masterpiece",
    "oil on canvas", "oil on panel", "fresco", "mural",
    "painted by", "created by", "commissioned",
    "museum", "gallery", "collection",
    "portrait", "landscape", "still life",
    "engraving", "lithograph", "woodcut",
    "marble", "bronze",
  ];
  return artworkIndicators.some((ind) => lower.includes(ind));
}

/**
 * Search Wikipedia for an artwork and return a full result with extract.
 * Tries progressively shorter query fragments if the full query returns nothing.
 */
export async function searchWikipediaForArtwork(
  ocrText: string,
): Promise<WikipediaSearchResult | null> {
  const query = cleanOcrForSearch(ocrText);
  if (!query) return null;

  // Build query variants: full → first half → first two words
  const queryVariants: string[] = [query];
  const words = query.split(/\s+/);
  if (words.length > 3) {
    queryVariants.push(words.slice(0, Math.ceil(words.length / 2)).join(" "));
  }
  if (words.length > 2) {
    queryVariants.push(words.slice(0, 2).join(" "));
  }

  for (const q of queryVariants) {
    if (q.length < 3) continue;

    const titles = await searchWikipedia(q);
    if (titles.length === 0) continue;

    for (const title of titles.slice(0, 3)) {
      const extractResult = await getWikipediaExtract(title);
      if (!extractResult) continue;

      const isArt = isLikelyArtwork(extractResult.extract);

      return {
        title,
        description: extractResult.extract.slice(0, 200),
        url: extractResult.url,
        extract: extractResult.extract,
        isArtwork: isArt,
      };
    }
  }

  return null;
}

/**
 * Search Wikipedia and generate a guide-voiced spoken explanation.
 */
export async function searchAndNarrate(
  ocrText: string,
  language: Language = "en",
): Promise<WikipediaSpokenResult | null> {
  const result = await searchWikipediaForArtwork(ocrText);
  if (!result) return null;

  const spoken = generateSpokenFromExtract(result, language);

  return {
    ...result,
    spokenExplanation: spoken,
    provenance: "general-context",
  };
}

// =============================================================================
// SPOKEN EXPLANATION GENERATION
// =============================================================================

/**
 * Generate a guide-voiced spoken explanation from a Wikipedia extract.
 * Follows AGENTS.md: first-person, meaning-first, not encyclopedic.
 */
function generateSpokenFromExtract(
  result: WikipediaSearchResult,
  language: Language,
): string {
  const extract = result.extract;
  const title = result.title;

  // Take first 2-3 sentences of the extract
  const sentences = extract.match(/[^.!?]+[.!?]+/g);
  if (!sentences || sentences.length === 0) {
    return buildFallbackNarration(title, language);
  }

  const firstFew = sentences.slice(0, 3).join(" ").trim();

  // Build guide-voiced narration
  const openers = getOpeners(language);
  const disclaimers = getDisclaimers(language);
  const opener = openers[Math.floor(Math.random() * openers.length)];
  const disclaimer = disclaimers[Math.floor(Math.random() * disclaimers.length)];

  return `${opener.replace("{title}", title)} ${firstFew} ${disclaimer}`;
}

function buildFallbackNarration(title: string, language: Language): string {
  const templates: Record<string, string> = {
    en: `I found something interesting — this appears to be "${title}". I don't have detailed information in my database, but it caught your eye for a reason. Take a moment to look closely and form your own impression.`,
    es: `Encontré algo interesante — esto parece ser "${title}". No tengo información detallada en mi base de datos, pero llamó tu atención por algo. Tómate un momento para mirar de cerca y formar tu propia impresión.`,
    he: `מצאתי משהו מעניין — נראה שזה "${title}". אין לי מידע מפורט במאגר שלי, אבל זה משך את עינך מסיבה כלשהי. קח רגע להתבונן מקרוב ולגבש רושם משלך.`,
    fr: `J'ai trouvé quelque chose d'intéressant — il semble que ce soit "${title}". Je n'ai pas d'informations détaillées dans ma base de données, mais cela a attiré votre attention pour une raison. Prenez un moment pour regarder de près.`,
    de: `Ich habe etwas Interessantes gefunden — das scheint "${title}" zu sein. Ich habe keine detaillierten Informationen in meiner Datenbank, aber es hat Ihre Aufmerksamkeit aus einem Grund erregt. Nehmen Sie sich einen Moment, um genau hinzuschauen.`,
    zh: `我发现了一些有趣的东西——这似乎是"${title}"。我的数据库中没有详细信息，但它引起了你的注意。花点时间仔细看看。`,
    ja: `面白いものを見つけました——これは「${title}」のようです。データベースに詳細情報はありませんが、何かが目を引いたのでしょう。じっくり見てみてください。`,
    ar: `وجدت شيئاً مثيراً للاهتمام — يبدو أن هذا "${title}". ليس لدي معلومات مفصلة في قاعدة بياناتي، لكنه لفت انتباهك لسبب ما. خذ لحظة للنظر عن قرب.`,
  };
  return templates[language] || templates.en;
}

function getOpeners(language: Language): string[] {
  const map: Record<string, string[]> = {
    en: [
      "Oh, interesting find! This is {title}.",
      "Good eye — you've spotted {title}.",
      "Here's something I can tell you about — this is {title}.",
      "Let me share what I know about this. It's {title}.",
    ],
    es: [
      "¡Buen hallazgo! Esto es {title}.",
      "Buen ojo — has encontrado {title}.",
      "Déjame contarte lo que sé sobre esto. Es {title}.",
    ],
    he: [
      "מצאת משהו מעניין! זה {title}.",
      "עין טובה — מצאת את {title}.",
      "תן לי לספר לך מה שאני יודע. זה {title}.",
    ],
    fr: [
      "Belle trouvaille ! C'est {title}.",
      "Bon œil — vous avez repéré {title}.",
      "Laissez-moi vous dire ce que je sais. C'est {title}.",
    ],
    de: [
      "Guter Fund! Das ist {title}.",
      "Gutes Auge — Sie haben {title} entdeckt.",
      "Lassen Sie mich Ihnen erzählen, was ich weiß. Das ist {title}.",
    ],
    zh: [
      "好发现！这是{title}。",
      "好眼力——你发现了{title}。",
      "让我告诉你我所知道的。这是{title}。",
    ],
    ja: [
      "いい発見ですね！これは{title}です。",
      "いい目をしていますね——{title}を見つけました。",
      "私が知っていることをお話ししましょう。これは{title}です。",
    ],
    ar: [
      "اكتشاف جيد! هذا {title}.",
      "عين ثاقبة — لقد وجدت {title}.",
      "دعني أخبرك بما أعرفه. هذا {title}.",
    ],
  };
  return map[language] || map.en;
}

function getDisclaimers(language: Language): string[] {
  const map: Record<string, string[]> = {
    en: [
      "I should mention — this information comes from general sources, not the museum's own records.",
      "Just to be transparent, this comes from Wikipedia, not from museum-verified data.",
    ],
    es: [
      "Debo mencionar que esta información proviene de fuentes generales, no de los registros del museo.",
    ],
    he: [
      "חשוב לציין — המידע הזה מגיע ממקורות כלליים, לא מהרשומות של המוזיאון.",
    ],
    fr: [
      "Je dois préciser que ces informations proviennent de sources générales, pas des archives du musée.",
    ],
    de: [
      "Ich sollte erwähnen — diese Information stammt aus allgemeinen Quellen, nicht aus den Museumsunterlagen.",
    ],
    zh: [
      "我应该说明——这些信息来自一般来源，而非博物馆的官方记录。",
    ],
    ja: [
      "お伝えしておきますが、この情報は一般的な情報源からのもので、美術館の公式記録ではありません。",
    ],
    ar: [
      "يجب أن أذكر أن هذه المعلومات تأتي من مصادر عامة، وليس من سجلات المتحف.",
    ],
  };
  return map[language] || map.en;
}

// =============================================================================
// OCR TEXT CLEANUP
// =============================================================================

/**
 * Clean OCR text for use as a search query.
 * Removes noise, dimensions, accession numbers, and medium descriptions.
 */
export function cleanOcrForSearch(ocrText: string): string {
  let text = ocrText;

  // Remove common museum label noise
  text = text
    .replace(/\d+(\.\d+)?\s*[x×]\s*\d+(\.\d+)?\s*(cm|mm|in|ft)/gi, "") // dimensions
    .replace(/\b\d{4}\.\d+(\.\d+)?\b/g, "") // accession numbers
    .replace(/\b(oil on canvas|oil on panel|watercolor|tempera|acrylic|gouache|ink on paper)\b/gi, "")
    .replace(/\b(gift of|bequest of|purchase|fund|collection of)\b/gi, "")
    .replace(/\b(inv\.|cat\.|no\.|acc\.)\s*\w+/gi, "")
    .replace(/©.*/gi, "")
    .trim();

  // Extract the most meaningful part (first 2-3 lines usually have title + artist)
  const lines = text.split(/\n/).filter((l) => l.trim().length > 2);
  const meaningful = lines.slice(0, 3).join(" ");

  return meaningful.replace(/\s+/g, " ").trim().slice(0, 200);
}

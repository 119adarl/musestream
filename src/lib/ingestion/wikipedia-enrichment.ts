/**
 * =============================================================================
 * WIKIPEDIA / WIKIDATA ENRICHMENT — Tier 4 Museum Data Source
 * =============================================================================
 *
 * Backup data source for museums without APIs or scrapable websites.
 * Uses Wikipedia for narrative context and Wikidata SPARQL for structured
 * artwork data.
 *
 * PROVENANCE: All data from this module is labeled "general-context" per
 * AGENTS.md requirements. It must NEVER be presented as museum-verified.
 *
 * Pipeline:
 *   1. RESOLVE the museum's Wikipedia article title
 *   2. FETCH the article extract via the Wikipedia API
 *   3. EXTRACT structured sections: type, history, notable works, galleries
 *   4. QUERY Wikidata SPARQL for artworks with P195 = collection
 *   5. ENRICH each artwork with Wikimedia Commons image URLs
 *   6. COMBINE with web scraper results for a complete picture
 *
 * Rate limits:
 *   - Wikipedia API: ≤200 req/s (generous; we do ~3 calls total)
 *   - Wikidata SPARQL: ≤5 concurrent (we run 1 query)
 *   - Wikimedia Commons: re-uses Wikidata image URLs (no extra calls)
 */

import type { DataProvenance } from "@/lib/providers/types";
import type {
  ScrapedExhibitCandidate,
  ScrapedGalleryInfo,
  MuseumWebScrapeResult,
} from "./museum-website-scraper";

// =============================================================================
// TYPES
// =============================================================================

/** An artwork discovered via Wikidata SPARQL */
export interface WikidataArtwork {
  wikidataId: string;
  title: string;
  artist?: string;
  date?: string;
  description?: string;
  imageUrl?: string;
  wikimediaCommonsUrl?: string;
  medium?: string;
  /** Always "general-context" */
  provenance: DataProvenance;
  sourceUrl: string;
  /** General Context — sourced from Wikipedia/Wikidata, not museum-verified */
  disclaimer: string;
}

/** Structured info extracted from the museum's Wikipedia article */
export interface WikipediaMuseumInfo {
  /** Full article title */
  articleTitle: string;
  /** URL to the Wikipedia article */
  articleUrl: string;
  /** Museum type/category (e.g. "art museum", "national museum") */
  museumType?: string;
  /** Historical background suitable for tour narration context */
  historicalBackground?: string;
  /** Notable artworks mentioned in the article text */
  notableArtworks: string[];
  /** Gallery/section structure if described in the article */
  sections: WikipediaSectionInfo[];
  /** Raw article extract (plain text) */
  extract: string;
  provenance: DataProvenance;
  disclaimer: string;
}

/** A section discovered in the Wikipedia article */
export interface WikipediaSectionInfo {
  title: string;
  content: string;
  level: number;
}

/** Combined enrichment result */
export interface WikipediaEnrichmentResult {
  success: boolean;
  museumName: string;
  /** Structured info from the Wikipedia article */
  museumInfo: WikipediaMuseumInfo | null;
  /** Artworks discovered via Wikidata SPARQL */
  artworks: WikidataArtwork[];
  /** Wikidata entity ID for the museum (e.g. Q19675) */
  wikidataId?: string;
  warnings: string[];
  error?: string;
  durationMs: number;
}

/** Combined result merging Wikipedia enrichment + web scraper */
export interface CombinedMuseumData {
  museumName: string;
  /** Exhibits from web scraper (current exhibitions, gallery layout) */
  scraperExhibits: ScrapedExhibitCandidate[];
  /** Galleries from web scraper */
  scraperGalleries: ScrapedGalleryInfo[];
  /** Notable artworks from Wikidata (general context) */
  wikidataArtworks: WikidataArtwork[];
  /** Narrative context from Wikipedia */
  museumInfo: WikipediaMuseumInfo | null;
  /** All warnings */
  warnings: string[];
}

// =============================================================================
// CONSTANTS
// =============================================================================

const WIKIPEDIA_API = "https://en.wikipedia.org/w/api.php";
const WIKIDATA_SPARQL = "https://query.wikidata.org/sparql";
const WIKIDATA_API = "https://www.wikidata.org/w/api.php";

const USER_AGENT =
  "MuseStream/1.0 (Museum Tour Guide; +https://musestream.app/bot)";

const GENERAL_CONTEXT_DISCLAIMER =
  "General Context — sourced from Wikipedia/Wikidata, not museum-verified. " +
  "This information may be outdated or inaccurate. " +
  "Always cross-reference with official museum sources.";

const PROVENANCE: DataProvenance = "general-context";

const FETCH_TIMEOUT_MS = 15_000;

/** Museum type keywords to detect from article text */
const MUSEUM_TYPE_KEYWORDS = [
  "art museum",
  "national museum",
  "science museum",
  "history museum",
  "natural history museum",
  "archaeological museum",
  "contemporary art",
  "modern art",
  "fine arts",
  "decorative arts",
  "ethnographic museum",
  "maritime museum",
  "military museum",
  "children's museum",
  "technology museum",
  "cultural center",
  "cultural centre",
  "gallery",
  "kunstmuseum",
  "pinacoteca",
  "musée",
];

// =============================================================================
// WIKIPEDIA API — Article Fetching
// =============================================================================

/**
 * Fetch a museum's Wikipedia article extract.
 * Uses the MediaWiki API with prop=extracts for plain text.
 */
export async function fetchWikipediaArticle(
  museumName: string,
  options?: { fetcher?: typeof fetch },
): Promise<{
  title: string;
  extract: string;
  pageId: number;
  missing?: boolean;
} | null> {
  const doFetch = options?.fetcher || fetch;

  const params = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    prop: "extracts",
    titles: museumName,
    explaintext: "1",
    exlimit: "1",
  });

  try {
    const response = await doFetch(`${WIKIPEDIA_API}?${params}`, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) return null;

    const data = await response.json();
    const pages = data?.query?.pages;
    if (!pages || !Array.isArray(pages) || pages.length === 0) return null;

    const page = pages[0];
    if (page.missing) return { title: page.title, extract: "", pageId: -1, missing: true };

    return {
      title: page.title,
      extract: page.extract || "",
      pageId: page.pageid,
    };
  } catch (err) {
    console.warn("[WikiEnrich] Failed to fetch Wikipedia article:", err);
    return null;
  }
}

/**
 * Fetch article sections via the Wikipedia API (parse action).
 */
export async function fetchWikipediaSections(
  title: string,
  options?: { fetcher?: typeof fetch },
): Promise<WikipediaSectionInfo[]> {
  const doFetch = options?.fetcher || fetch;

  const params = new URLSearchParams({
    action: "parse",
    format: "json",
    formatversion: "2",
    page: title,
    prop: "sections",
  });

  try {
    const response = await doFetch(`${WIKIPEDIA_API}?${params}`, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) return [];

    const data = await response.json();
    const sections = data?.parse?.sections;
    if (!Array.isArray(sections)) return [];

    return sections.map((s: { line: string; level: string; index: string }) => ({
      title: s.line,
      content: "",
      level: parseInt(s.level, 10) || 2,
    }));
  } catch {
    return [];
  }
}

// =============================================================================
// WIKIPEDIA ARTICLE PARSING
// =============================================================================

/**
 * Extract structured museum info from the Wikipedia article extract.
 */
export function parseMuseumArticle(
  title: string,
  extract: string,
  sections: WikipediaSectionInfo[],
): WikipediaMuseumInfo {
  const articleUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`;

  return {
    articleTitle: title,
    articleUrl,
    museumType: detectMuseumType(extract),
    historicalBackground: extractHistoricalBackground(extract),
    notableArtworks: extractNotableArtworks(extract),
    sections,
    extract,
    provenance: PROVENANCE,
    disclaimer: GENERAL_CONTEXT_DISCLAIMER,
  };
}

/** Detect museum type from the article text */
function detectMuseumType(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const keyword of MUSEUM_TYPE_KEYWORDS) {
    if (lower.includes(keyword)) return keyword;
  }
  return undefined;
}

/**
 * Extract the first ~3 sentences from the article as historical background.
 * Typically the opening paragraph contains founding date, location, and key facts.
 */
function extractHistoricalBackground(text: string): string | undefined {
  if (!text) return undefined;

  const firstParagraph = text.split("\n\n")[0] || text.split("\n")[0] || "";
  const sentences = firstParagraph.match(/[^.!?]+[.!?]+/g);
  if (!sentences || sentences.length === 0) return undefined;

  return sentences.slice(0, 3).join(" ").trim();
}

/**
 * Extract notable artwork names mentioned in the Wikipedia article.
 * Looks for patterns like "houses X", "including X", "notable works"
 * and italic/quoted titles.
 */
export function extractNotableArtworks(text: string): string[] {
  const artworks = new Set<string>();

  // Pattern 1: Quoted artwork titles — "The Mona Lisa"
  const quotedTitles = text.match(/"([A-Z][^"]{3,60})"/g);
  if (quotedTitles) {
    for (const match of quotedTitles) {
      const title = match.replace(/"/g, "").trim();
      if (isLikelyArtworkTitle(title)) {
        artworks.add(title);
      }
    }
  }

  // Pattern 2: Parenthetical artwork refs — Mona Lisa (Leonardo da Vinci)
  const parenthetical = text.match(
    /([A-Z][A-Za-zÀ-ÿ\s'-]{3,50})\s*\([A-Z][A-Za-zÀ-ÿ\s'-]+,?\s*(?:c\.\s*)?\d{3,4}/g,
  );
  if (parenthetical) {
    for (const match of parenthetical) {
      const title = match.replace(/\s*\(.+$/, "").trim();
      if (isLikelyArtworkTitle(title)) {
        artworks.add(title);
      }
    }
  }

  // Pattern 3: "such as X, Y, and Z" listing pattern
  const listingPatterns = [
    /(?:such as|including|notably|features?|houses?|contains?|displays?)\s+(?:the\s+)?([A-Z][^.]{10,200})/gi,
  ];

  for (const pattern of listingPatterns) {
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const segment = match[1];
      const items = segment.split(/,\s*(?:and\s+)?|;\s*/);
      for (const item of items) {
        const cleaned = item.replace(/^(?:the|a|an)\s+/i, "").trim();
        if (cleaned.length >= 4 && cleaned.length <= 80 && /^[A-Z]/.test(cleaned)) {
          if (isLikelyArtworkTitle(cleaned)) {
            artworks.add(cleaned);
          }
        }
      }
    }
  }

  // Pattern 4: "X by Y" — find "by [Artist]" and scan backward for the title
  const BY_ARTIST_RE = /\bby\s+([A-Z][A-Za-zÀ-ÿ][\w\s'-]{4,39})/g;
  const NON_TITLE_START_RE =
    /^(the|a|an|and|or|in|at|of|from|to|for|with|its|their|his|her|this|that|gallery|museum|features?|includes?|shows?|displays?|houses?|contains?|collection|notably)\s+/i;
  let byMatch;
  while ((byMatch = BY_ARTIST_RE.exec(text)) !== null) {
    const before = text.slice(Math.max(0, byMatch.index - 80), byMatch.index).trim();
    const words = before.split(/\s+/);
    const titleWords: string[] = [];
    for (let i = words.length - 1; i >= 0 && titleWords.length < 6; i--) {
      if (/^[A-Za-zÀ-ÿ'-]+$/.test(words[i])) {
        titleWords.unshift(words[i]);
      } else {
        break;
      }
    }
    let candidate = titleWords.join(" ");
    while (NON_TITLE_START_RE.test(candidate)) {
      candidate = candidate.replace(NON_TITLE_START_RE, "");
    }
    candidate = candidate.trim();
    if (/^[A-Z]/.test(candidate) && isLikelyArtworkTitle(candidate)) {
      artworks.add(candidate);
    }
  }

  return [...artworks];
}

const NON_ARTWORK_WORDS = new Set([
  "the museum", "the building", "the collection", "the gallery",
  "this museum", "the city", "the country", "the government",
  "the department", "the wing", "the floor", "the section",
  "the entrance", "the exhibition", "the visitor", "french",
  "world war", "second world", "first world", "united states",
  "the united", "new york", "the president", "the director",
]);

function isLikelyArtworkTitle(text: string): boolean {
  const lower = text.toLowerCase();
  if (NON_ARTWORK_WORDS.has(lower)) return false;
  if (text.length < 3 || text.length > 80) return false;
  if (/^\d+$/.test(text)) return false;
  if (/^(the|a|an|in|on|at|by|for|of|to|and|or|but|is|was|were|are|has|had|have)\s*$/i.test(text)) return false;
  return true;
}

// =============================================================================
// WIKIDATA — Resolve museum entity ID
// =============================================================================

/**
 * Resolve a museum name to its Wikidata entity ID.
 * Uses the wbsearchentities API.
 */
export async function resolveWikidataId(
  museumName: string,
  options?: { fetcher?: typeof fetch },
): Promise<string | null> {
  const doFetch = options?.fetcher || fetch;

  const params = new URLSearchParams({
    action: "wbsearchentities",
    format: "json",
    language: "en",
    type: "item",
    limit: "5",
    search: museumName,
  });

  try {
    const response = await doFetch(`${WIKIDATA_API}?${params}`, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (!response.ok) return null;

    const data = await response.json();
    const results = data?.search;
    if (!Array.isArray(results) || results.length === 0) return null;

    // Pick the first result whose description mentions "museum"
    for (const r of results) {
      const desc = (r.description || "").toLowerCase();
      if (
        desc.includes("museum") ||
        desc.includes("gallery") ||
        desc.includes("art") ||
        desc.includes("collection")
      ) {
        return r.id;
      }
    }

    // Fall back to first result
    return results[0].id;
  } catch {
    return null;
  }
}

// =============================================================================
// WIKIDATA SPARQL — Artworks in Collection (P195)
// =============================================================================

/**
 * Query Wikidata for artworks in a museum's collection using P195.
 *
 * Returns up to `limit` artworks with title, artist, date, description,
 * and Wikimedia Commons image URL.
 */
export async function queryWikidataArtworks(
  wikidataMuseumId: string,
  options?: { limit?: number; fetcher?: typeof fetch; timeoutMs?: number },
): Promise<WikidataArtwork[]> {
  const doFetch = options?.fetcher || fetch;
  const limit = options?.limit || 100;
  const timeoutMs = options?.timeoutMs || 45_000;

  // Use a painting-focused query for large museums; falls back to general
  const sparql = `
SELECT ?item ?itemLabel ?itemDescription ?creatorLabel ?date ?image WHERE {
  ?item wdt:P195 wd:${wikidataMuseumId} .
  ?item wdt:P18 ?image .
  OPTIONAL { ?item wdt:P170 ?creator . }
  OPTIONAL { ?item wdt:P571 ?date . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en" . }
}
LIMIT ${limit}
  `.trim();

  const artworks = await runSparqlQuery(sparql, doFetch, timeoutMs);
  if (artworks.length > 0) return artworks;

  // Fallback: try without requiring an image (smaller museums)
  const fallbackSparql = `
SELECT ?item ?itemLabel ?itemDescription ?creatorLabel ?date ?image WHERE {
  ?item wdt:P195 wd:${wikidataMuseumId} .
  OPTIONAL { ?item wdt:P170 ?creator . }
  OPTIONAL { ?item wdt:P571 ?date . }
  OPTIONAL { ?item wdt:P18 ?image . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en" . }
}
LIMIT ${limit}
  `.trim();

  return runSparqlQuery(fallbackSparql, doFetch, timeoutMs);
}

async function runSparqlQuery(
  sparql: string,
  doFetch: typeof fetch,
  timeoutMs: number,
): Promise<WikidataArtwork[]> {
  try {
    // POST is recommended by Wikidata for complex queries
    const response = await doFetch(WIKIDATA_SPARQL, {
      method: "POST",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/sparql-results+json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: `query=${encodeURIComponent(sparql)}`,
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!response.ok) {
      console.warn(`[WikiEnrich] SPARQL query failed: HTTP ${response.status}`);
      return [];
    }

    const data = await response.json();
    const bindings = data?.results?.bindings;
    if (!Array.isArray(bindings)) return [];

    const seen = new Set<string>();
    const artworks: WikidataArtwork[] = [];

    for (const row of bindings) {
      const itemUri = row.item?.value;
      if (!itemUri || seen.has(itemUri)) continue;
      seen.add(itemUri);

      const wikidataId = itemUri.split("/").pop() || "";
      const title = row.itemLabel?.value;
      if (!title || title === wikidataId) continue;

      const imageUrl = row.image?.value || undefined;

      artworks.push({
        wikidataId,
        title,
        artist: row.creatorLabel?.value || undefined,
        date: row.date?.value
          ? formatWikidataDate(row.date.value)
          : undefined,
        description: row.itemDescription?.value || undefined,
        imageUrl,
        wikimediaCommonsUrl: imageUrl || undefined,
        provenance: PROVENANCE,
        sourceUrl: `https://www.wikidata.org/wiki/${wikidataId}`,
        disclaimer: GENERAL_CONTEXT_DISCLAIMER,
      });
    }

    return artworks;
  } catch (err) {
    console.warn("[WikiEnrich] SPARQL query error:", err);
    return [];
  }
}

/** Format Wikidata dates (ISO 8601 with timezone) to a readable year */
function formatWikidataDate(dateStr: string): string {
  if (!dateStr) return "";
  // Wikidata dates look like "1503-01-01T00:00:00Z" or "-0500-01-01T00:00:00Z"
  const match = dateStr.match(/^(-?\d{1,4})/);
  if (match) {
    const year = parseInt(match[1], 10);
    if (year < 0) return `${Math.abs(year)} BC`;
    return String(year);
  }
  return dateStr;
}

// =============================================================================
// MAIN ENRICHMENT PIPELINE
// =============================================================================

export interface EnrichmentOptions {
  /** Custom fetcher (for tests) */
  fetcher?: typeof fetch;
  /** Override the Wikidata entity ID (skip auto-resolution) */
  wikidataId?: string;
  /** Max artworks from Wikidata SPARQL */
  maxArtworks?: number;
  /** Skip Wikidata SPARQL query */
  skipWikidata?: boolean;
  /** Skip Wikipedia article fetch */
  skipWikipedia?: boolean;
}

/**
 * Run the full Wikipedia/Wikidata enrichment pipeline for a museum.
 *
 * @param museumName - The museum name (used for Wikipedia article lookup + Wikidata search)
 */
export async function enrichFromWikipedia(
  museumName: string,
  options: EnrichmentOptions = {},
): Promise<WikipediaEnrichmentResult> {
  const startTime = Date.now();
  const warnings: string[] = [];
  const {
    fetcher,
    wikidataId: providedWikidataId,
    maxArtworks = 100,
    skipWikidata = false,
    skipWikipedia = false,
  } = options;

  const fetchOpts = fetcher ? { fetcher } : undefined;

  let museumInfo: WikipediaMuseumInfo | null = null;
  let artworks: WikidataArtwork[] = [];
  let wikidataId = providedWikidataId;

  // ── Step 1: Fetch Wikipedia article ──
  if (!skipWikipedia) {
    const article = await fetchWikipediaArticle(museumName, fetchOpts);

    if (article && !article.missing && article.extract) {
      const sections = await fetchWikipediaSections(article.title, fetchOpts);
      museumInfo = parseMuseumArticle(article.title, article.extract, sections);
    } else {
      warnings.push(
        article?.missing
          ? `Wikipedia article "${museumName}" not found`
          : `Failed to fetch Wikipedia article for "${museumName}"`,
      );
    }
  }

  // ── Step 2: Resolve Wikidata ID ──
  if (!wikidataId && !skipWikidata) {
    wikidataId = await resolveWikidataId(museumName, fetchOpts) || undefined;
    if (!wikidataId) {
      warnings.push(`Could not resolve Wikidata ID for "${museumName}"`);
    }
  }

  // ── Step 3: Query Wikidata SPARQL for artworks ──
  if (wikidataId && !skipWikidata) {
    artworks = await queryWikidataArtworks(wikidataId, {
      limit: maxArtworks,
      fetcher,
    });

    if (artworks.length === 0) {
      warnings.push(`No artworks found in Wikidata for ${wikidataId}`);
    }
  }

  return {
    success: !!(museumInfo || artworks.length > 0),
    museumName,
    museumInfo,
    artworks,
    wikidataId,
    warnings,
    durationMs: Date.now() - startTime,
  };
}

// =============================================================================
// COMBINER — Merge Wikipedia enrichment with web scraper results
// =============================================================================

/**
 * Combine Wikipedia/Wikidata enrichment with web scraper results.
 *
 * - Web scraper provides: current exhibitions, gallery layout, recent data
 * - Wikipedia provides: notable artworks, historical context, background
 *
 * The two sources are complementary, not overlapping.
 */
export function combineWithScraper(
  enrichment: WikipediaEnrichmentResult,
  scraperResult: MuseumWebScrapeResult | null,
): CombinedMuseumData {
  const warnings: string[] = [
    ...enrichment.warnings,
    ...(scraperResult?.warnings || []),
  ];

  return {
    museumName: enrichment.museumName,
    scraperExhibits: scraperResult?.exhibits || [],
    scraperGalleries: scraperResult?.galleries || [],
    wikidataArtworks: enrichment.artworks,
    museumInfo: enrichment.museumInfo,
    warnings,
  };
}

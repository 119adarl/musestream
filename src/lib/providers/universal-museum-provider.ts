/**
 * =============================================================================
 * UNIVERSAL MUSEUM PROVIDER — Works for ANY Museum in the World
 * =============================================================================
 *
 * Multi-stage discovery pipeline:
 *   Stage 1: Probe for known APIs (common REST endpoints, IIIF manifests)
 *   Stage 2: Wikipedia / Wikidata — notable artworks, gallery structure, facts
 *   Stage 3: Museum website scraping — collection highlights, exhibitions, visitor info
 *   Stage 4: Assemble template tour from discovered data with provenance labels
 *
 * All scraped data is labeled "web-sourced" and includes explicit disclaimers.
 * Rate limited: max 1 request per 2 seconds to any domain.
 * Caches results in Postgres via persistMuseumToDb.
 *
 * =============================================================================
 */

import type {
  MuseumProvider,
  MuseumData,
  MuseumSection,
  MuseumArtwork,
  MuseumSource,
  ResolveResult,
  SyncResult,
  DataProvenance,
} from "./types";
import { getMuseumById, searchWorldMuseums } from "./world-museums";
import {
  parseRobotsTxt,
  isPathAllowed,
  fetchHtmlSafe,
  isUrlSafe,
  extractTextFromHtml,
  findElements,
} from "../ingestion/exhibition-scraper";

// =============================================================================
// RATE LIMITING (1 req / 2s per domain)
// =============================================================================

const domainTimestamps = new Map<string, number>();
const MIN_DELAY_MS = 2000;

async function rateLimitedWait(domain: string): Promise<void> {
  const now = Date.now();
  const last = domainTimestamps.get(domain);
  if (last) {
    const elapsed = now - last;
    if (elapsed < MIN_DELAY_MS) {
      await new Promise((r) => setTimeout(r, MIN_DELAY_MS - elapsed));
    }
  }
  domainTimestamps.set(domain, Date.now());
}

/** Reset rate limiter state (for tests) */
export function _resetUniversalRateLimiter(): void {
  domainTimestamps.clear();
}

/** Disable rate limiting (for tests) */
let rateLimitEnabled = true;
export function _setRateLimitEnabled(enabled: boolean): void {
  rateLimitEnabled = enabled;
}

async function throttle(domain: string): Promise<void> {
  if (!rateLimitEnabled) return;
  await rateLimitedWait(domain);
}

// =============================================================================
// CONFIGURATION
// =============================================================================

const PROVIDER_ID = "universal";
const PROVIDER_NAME = "Universal Museum Discovery";

const PROVENANCE: DataProvenance = "web-sourced";

const WIKIPEDIA_API = "https://en.wikipedia.org/w/api.php";
const WIKIDATA_API = "https://www.wikidata.org/w/api.php";
const WIKIDATA_SPARQL = "https://query.wikidata.org/sparql";

const USER_AGENT = "MuseStream/1.0 (Museum Tour Guide; +https://musestream.app/bot)";

const COMMON_API_PATHS = [
  "/api/v1/artworks",
  "/api/v2/artworks",
  "/api/artworks",
  "/api/objects",
  "/api/collection",
  "/api/v1/objects",
];

const IIIF_MANIFEST_PATHS = [
  "/iiif/manifest.json",
  "/api/iiif/manifest",
  "/iiif/collection/top",
  "/api/iiif/2/collection/top",
];

const COLLECTION_PAGE_PATHS = [
  "/collection",
  "/collections",
  "/collection/highlights",
  "/art/collection",
  "/en/collection",
  "/explore",
  "/explore/collection",
  "/visit/galleries",
  "/galleries",
  "/plan-your-visit",
  "/visit",
  "/whats-on",
  "/exhibitions",
  "/current-exhibitions",
  "/en/exhibitions",
];

// =============================================================================
// TYPES
// =============================================================================

interface DiscoveryResult {
  artworks: MuseumArtwork[];
  sections: MuseumSection[];
  sources: MuseumSource[];
  description?: string;
  /** Layout data discovered during scraping */
  layout?: import("@/lib/ingestion/museum-layout-detector").DetectedMuseumLayout;
}

interface WikipediaArtwork {
  title: string;
  artist?: string;
  date?: string;
  description?: string;
  imageUrl?: string;
  sourceUrl?: string;
}

// =============================================================================
// STAGE 1: PROBE FOR KNOWN APIs
// =============================================================================

async function probeForApis(websiteUrl: string): Promise<DiscoveryResult> {
  const result: DiscoveryResult = { artworks: [], sections: [], sources: [] };

  if (!websiteUrl) return result;

  const baseUrl = websiteUrl.replace(/\/+$/, "");
  const domain = new URL(baseUrl).hostname;

  for (const path of COMMON_API_PATHS) {
    const url = `${baseUrl}${path}?limit=20`;
    try {
      await throttle(domain);
      const response = await fetch(url, {
        signal: AbortSignal.timeout(8000),
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      });

      if (!response.ok) continue;

      const data = await response.json() as Record<string, unknown>;

      const items = (data.data || data.artworks || data.objects || data.records || data.items) as
        Array<Record<string, unknown>> | undefined;
      if (!Array.isArray(items) || items.length === 0) continue;

      console.log(`[UniversalProvider] Found API at ${url} with ${items.length} items`);

      for (const item of items.slice(0, 30)) {
        const artwork: MuseumArtwork = {
          id: String(item.id || item.objectID || item.identifier || `api-${result.artworks.length}`),
          title: String(item.title || item.name || "Untitled"),
          artist: item.artist_title || item.artistDisplayName || item.artist || item.creator
            ? String(item.artist_title || item.artistDisplayName || item.artist || item.creator)
            : undefined,
          date: item.date_display || item.objectDate || item.date
            ? String(item.date_display || item.objectDate || item.date)
            : undefined,
          medium: item.medium_display || item.medium
            ? String(item.medium_display || item.medium)
            : undefined,
          description: item.description || item.creditLine
            ? String(item.description || item.creditLine).slice(0, 500)
            : undefined,
          galleryTitle: item.gallery_title || item.gallery
            ? String(item.gallery_title || item.gallery)
            : undefined,
          provenance: "web-sourced",
          sourceUrl: url,
        };
        result.artworks.push(artwork);
      }

      result.sources.push({
        type: "api",
        name: `Discovered API: ${path}`,
        url,
        lastFetched: new Date().toISOString(),
      });
      break; // Found a working API, stop probing
    } catch {
      // Not an API endpoint, continue probing
    }
  }

  // Probe IIIF manifests
  for (const path of IIIF_MANIFEST_PATHS) {
    const url = `${baseUrl}${path}`;
    try {
      await throttle(domain);
      const response = await fetch(url, {
        signal: AbortSignal.timeout(8000),
        headers: { "User-Agent": USER_AGENT, Accept: "application/ld+json, application/json" },
      });

      if (!response.ok) continue;

      const manifest = await response.json() as Record<string, unknown>;
      if (!manifest["@context"] && !manifest["@type"]) continue;

      const sequences = (manifest.sequences || manifest.items) as
        Array<Record<string, unknown>> | undefined;
      if (!Array.isArray(sequences)) continue;

      console.log(`[UniversalProvider] Found IIIF manifest at ${url}`);
      result.sources.push({
        type: "iiif",
        name: `IIIF Manifest: ${path}`,
        url,
        lastFetched: new Date().toISOString(),
      });
      break;
    } catch {
      // Not a IIIF endpoint
    }
  }

  return result;
}

// =============================================================================
// STAGE 2: WIKIPEDIA / WIKIDATA
// =============================================================================

async function fetchWikipediaData(museumName: string): Promise<DiscoveryResult> {
  const result: DiscoveryResult = { artworks: [], sections: [], sources: [] };

  try {
    // Search Wikipedia for the museum article
    const searchUrl = `${WIKIPEDIA_API}?action=query&list=search&srsearch=${encodeURIComponent(museumName + " museum")}&format=json&srlimit=3&origin=*`;

    await throttle("en.wikipedia.org");
    const searchResp = await fetch(searchUrl, {
      signal: AbortSignal.timeout(10000),
      headers: { "User-Agent": USER_AGENT },
    });

    if (!searchResp.ok) return result;

    const searchData = await searchResp.json() as {
      query?: { search?: Array<{ pageid: number; title: string; snippet: string }> };
    };
    const pages = searchData?.query?.search;
    if (!pages || pages.length === 0) return result;

    const pageTitle = pages[0].title;
    const pageId = pages[0].pageid;

    // Fetch full article extract
    const extractUrl = `${WIKIPEDIA_API}?action=query&prop=extracts|pageimages&exintro=1&explaintext=1&pageids=${pageId}&format=json&origin=*`;

    await throttle("en.wikipedia.org");
    const extractResp = await fetch(extractUrl, {
      signal: AbortSignal.timeout(10000),
      headers: { "User-Agent": USER_AGENT },
    });

    if (extractResp.ok) {
      const extractData = await extractResp.json() as {
        query?: { pages?: Record<string, { extract?: string }> };
      };
      const pageData = extractData?.query?.pages?.[String(pageId)];
      if (pageData?.extract) {
        result.description = pageData.extract.slice(0, 1000);
      }
    }

    // Fetch sections to understand gallery structure
    const sectionsUrl = `${WIKIPEDIA_API}?action=parse&pageid=${pageId}&prop=sections&format=json&origin=*`;

    await throttle("en.wikipedia.org");
    const sectionsResp = await fetch(sectionsUrl, {
      signal: AbortSignal.timeout(10000),
      headers: { "User-Agent": USER_AGENT },
    });

    if (sectionsResp.ok) {
      const sectionsData = await sectionsResp.json() as {
        parse?: { sections?: Array<{ line: string; level: string; index: string }> };
      };
      const sections = sectionsData?.parse?.sections || [];
      const collectionSections = sections.filter((s) => {
        const name = s.line.toLowerCase();
        return (
          name.includes("collection") ||
          name.includes("gallery") ||
          name.includes("department") ||
          name.includes("wing") ||
          name.includes("floor") ||
          name.includes("notable") ||
          name.includes("highlight") ||
          name.includes("permanent")
        );
      });

      for (const sec of collectionSections) {
        result.sections.push({
          id: `wiki-section-${sec.index}`,
          name: sec.line,
          artworks: [],
          provenance: "general-context",
        });
      }
    }

    // Try Wikidata to find notable artworks
    const wikidataArtworks = await fetchWikidataArtworks(museumName);
    result.artworks.push(...wikidataArtworks);

    result.sources.push({
      type: "web",
      name: `Wikipedia: ${pageTitle}`,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(pageTitle.replace(/ /g, "_"))}`,
      lastFetched: new Date().toISOString(),
    });
  } catch (err) {
    console.warn(`[UniversalProvider] Wikipedia fetch failed for "${museumName}":`, err);
  }

  return result;
}

async function fetchWikidataArtworks(museumName: string): Promise<MuseumArtwork[]> {
  const artworks: MuseumArtwork[] = [];

  try {
    // SPARQL: find artworks located at this museum
    const sparql = `
      SELECT ?item ?itemLabel ?creatorLabel ?image ?inception ?materialLabel WHERE {
        ?museum rdfs:label "${museumName}"@en .
        ?item wdt:P276 ?museum .
        ?item wdt:P31/wdt:P279* wd:Q838948 .
        OPTIONAL { ?item wdt:P170 ?creator . }
        OPTIONAL { ?item wdt:P18 ?image . }
        OPTIONAL { ?item wdt:P571 ?inception . }
        OPTIONAL { ?item wdt:P186 ?material . }
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en" . }
      }
      LIMIT 30
    `.trim();

    await throttle("query.wikidata.org");
    const response = await fetch(
      `${WIKIDATA_SPARQL}?query=${encodeURIComponent(sparql)}&format=json`,
      {
        signal: AbortSignal.timeout(15000),
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      },
    );

    if (!response.ok) {
      // Try a simpler search approach
      return fetchWikidataArtworksSimple(museumName);
    }

    const data = await response.json() as {
      results?: {
        bindings?: Array<{
          itemLabel?: { value: string };
          creatorLabel?: { value: string };
          image?: { value: string };
          inception?: { value: string };
          materialLabel?: { value: string };
          item?: { value: string };
        }>;
      };
    };

    const bindings = data?.results?.bindings || [];

    for (const binding of bindings) {
      const title = binding.itemLabel?.value;
      if (!title || title.startsWith("Q")) continue; // Skip unresolved QIDs

      artworks.push({
        id: `wikidata-${artworks.length}`,
        title,
        artist: binding.creatorLabel?.value?.startsWith("Q")
          ? undefined
          : binding.creatorLabel?.value,
        date: binding.inception?.value
          ? new Date(binding.inception.value).getFullYear().toString()
          : undefined,
        medium: binding.materialLabel?.value?.startsWith("Q")
          ? undefined
          : binding.materialLabel?.value,
        imageUrl: binding.image?.value,
        sourceUrl: binding.item?.value,
        provenance: "general-context",
      });
    }
  } catch (err) {
    console.warn(`[UniversalProvider] Wikidata SPARQL failed for "${museumName}":`, err);
    return fetchWikidataArtworksSimple(museumName);
  }

  return artworks;
}

async function fetchWikidataArtworksSimple(museumName: string): Promise<MuseumArtwork[]> {
  const artworks: MuseumArtwork[] = [];

  try {
    // Simpler: search Wikidata for the museum entity
    const searchUrl = `${WIKIDATA_API}?action=wbsearchentities&search=${encodeURIComponent(museumName)}&language=en&limit=1&format=json&origin=*`;

    await throttle("www.wikidata.org");
    const resp = await fetch(searchUrl, {
      signal: AbortSignal.timeout(8000),
      headers: { "User-Agent": USER_AGENT },
    });

    if (!resp.ok) return artworks;

    const data = await resp.json() as {
      search?: Array<{ id: string; label: string }>;
    };
    const museumQid = data?.search?.[0]?.id;
    if (!museumQid) return artworks;

    // Find artworks at this museum via simplified SPARQL
    const sparql = `
      SELECT ?item ?itemLabel ?creatorLabel ?image WHERE {
        ?item wdt:P276 wd:${museumQid} .
        ?item wdt:P31/wdt:P279* wd:Q838948 .
        OPTIONAL { ?item wdt:P170 ?creator . }
        OPTIONAL { ?item wdt:P18 ?image . }
        SERVICE wikibase:label { bd:serviceParam wikibase:language "en" . }
      }
      LIMIT 30
    `.trim();

    await throttle("query.wikidata.org");
    const sparqlResp = await fetch(
      `${WIKIDATA_SPARQL}?query=${encodeURIComponent(sparql)}&format=json`,
      {
        signal: AbortSignal.timeout(15000),
        headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
      },
    );

    if (!sparqlResp.ok) return artworks;

    const sparqlData = await sparqlResp.json() as {
      results?: {
        bindings?: Array<{
          itemLabel?: { value: string };
          creatorLabel?: { value: string };
          image?: { value: string };
          item?: { value: string };
        }>;
      };
    };

    for (const binding of (sparqlData?.results?.bindings || [])) {
      const title = binding.itemLabel?.value;
      if (!title || title.startsWith("Q")) continue;

      artworks.push({
        id: `wikidata-${artworks.length}`,
        title,
        artist: binding.creatorLabel?.value?.startsWith("Q")
          ? undefined
          : binding.creatorLabel?.value,
        imageUrl: binding.image?.value,
        sourceUrl: binding.item?.value,
        provenance: "general-context",
      });
    }
  } catch (err) {
    console.warn(`[UniversalProvider] Wikidata simple search failed:`, err);
  }

  return artworks;
}

// =============================================================================
// STAGE 3: WEBSITE SCRAPING
// =============================================================================

async function scrapeMuseumWebsite(websiteUrl: string): Promise<DiscoveryResult> {
  const result: DiscoveryResult = { artworks: [], sections: [], sources: [] };

  if (!websiteUrl) return result;

  const safety = isUrlSafe(websiteUrl);
  if (!safety.safe) return result;

  const baseUrl = websiteUrl.replace(/\/+$/, "");
  const domain = new URL(baseUrl).hostname;

  // Fetch robots.txt first
  let robotsRules = parseRobotsTxt("");
  try {
    await throttle(domain);
    const robotsResp = await fetch(`${baseUrl}/robots.txt`, {
      signal: AbortSignal.timeout(5000),
      headers: { "User-Agent": USER_AGENT },
    });
    if (robotsResp.ok) {
      robotsRules = parseRobotsTxt(await robotsResp.text());
    }
  } catch {
    // No robots.txt or fetch failed — allow all
  }

  // Scrape collection / gallery pages
  for (const path of COLLECTION_PAGE_PATHS) {
    if (!isPathAllowed(path, robotsRules)) {
      console.log(`[UniversalProvider] robots.txt disallows ${path} on ${domain}`);
      continue;
    }

    const url = `${baseUrl}${path}`;
    const { html, ok } = await fetchHtmlSafe(url);
    if (!ok || !html) continue;

    console.log(`[UniversalProvider] Scraping ${url}`);

    const pageArtworks = extractArtworksFromHtml(html, url);
    const pageSections = extractSectionsFromHtml(html, path);

    if (pageArtworks.length > 0 || pageSections.length > 0) {
      result.artworks.push(...pageArtworks);
      result.sections.push(...pageSections);
      result.sources.push({
        type: "web",
        name: `Museum website: ${path}`,
        url,
        lastFetched: new Date().toISOString(),
      });
    }

    // Stop after getting enough data to avoid over-scraping
    if (result.artworks.length >= 20) break;
  }

  // Run layout detection
  try {
    const { detectMuseumLayout } = await import("@/lib/ingestion/museum-layout-detector");
    const layout = await detectMuseumLayout({
      websiteUrl,
      skipRobots: false,
      maxPages: 3,
    });
    if (layout.galleryNames.length > 0) {
      result.layout = layout;
    }
  } catch (err) {
    console.warn(`[UniversalProvider] Layout detection failed:`, err);
  }

  return result;
}

function extractArtworksFromHtml(html: string, sourceUrl: string): MuseumArtwork[] {
  const artworks: MuseumArtwork[] = [];
  const seen = new Set<string>();

  // Common patterns for artwork listings across museum websites
  const containerSelectors = [
    ".artwork-item", ".object-item", ".collection-item",
    ".artwork-card", ".collection-card", ".object-card",
    ".highlight-item", ".featured-artwork", ".grid-item",
    ".search-result", ".result-item", ".item-card",
    "article.artwork", "article.object", ".masonry-item",
    ".teaser--artwork", ".teaser--object", ".c-artwork",
  ];

  const containers = findElements(html, containerSelectors);

  for (const container of containers) {
    const titleEls = findElements(container, [
      "h2", "h3", "h4",
      ".artwork-title", ".object-title", ".title",
      ".card-title", ".item-title", ".object-name",
    ]);
    const title = titleEls.length > 0
      ? extractTextFromHtml(titleEls[0]).trim().slice(0, 200)
      : "";

    if (!title || title.length < 3 || seen.has(title.toLowerCase())) continue;
    seen.add(title.toLowerCase());

    const artistEls = findElements(container, [
      ".artist", ".creator", ".maker", ".author",
      ".object-artist", ".artwork-artist", ".artist-name",
    ]);
    const artist = artistEls.length > 0
      ? extractTextFromHtml(artistEls[0]).trim().slice(0, 100)
      : undefined;

    const dateEls = findElements(container, [
      ".date", ".object-date", ".artwork-date", ".year",
      ".creation-date", ".period",
    ]);
    const date = dateEls.length > 0
      ? extractTextFromHtml(dateEls[0]).trim().slice(0, 50)
      : undefined;

    const descEls = findElements(container, [
      ".description", ".object-description", ".blurb",
      ".excerpt", ".summary", ".object-details",
    ]);
    const description = descEls.length > 0
      ? extractTextFromHtml(descEls[0]).trim().slice(0, 500)
      : undefined;

    // Look for images
    const imgMatch = container.match(/<img[^>]+src=["']([^"']+)["']/i);
    const imageUrl = imgMatch?.[1];

    artworks.push({
      id: `web-${artworks.length}`,
      title,
      artist: artist || undefined,
      date: date || undefined,
      description: description || undefined,
      imageUrl,
      sourceUrl,
      provenance: PROVENANCE,
    });
  }

  // Fallback: if no structured containers found, try generic heading + paragraph patterns
  if (artworks.length === 0) {
    const headings = findElements(html, ["h2", "h3"]);
    for (const heading of headings.slice(0, 20)) {
      const text = extractTextFromHtml(heading).trim();
      if (text.length < 3 || text.length > 150 || seen.has(text.toLowerCase())) continue;
      // Skip navigation-like headings
      if (/^(menu|nav|search|footer|header|sign|log|cart|shop|gift)/i.test(text)) continue;
      seen.add(text.toLowerCase());

      artworks.push({
        id: `web-heading-${artworks.length}`,
        title: text,
        provenance: PROVENANCE,
        sourceUrl,
      });
    }
  }

  return artworks;
}

function extractSectionsFromHtml(html: string, pagePath: string): MuseumSection[] {
  const sections: MuseumSection[] = [];
  const seen = new Set<string>();

  // Look for gallery/department navigation links
  const navSelectors = [
    ".gallery-nav", ".department-nav", ".collection-nav",
    ".sidebar-nav", ".filter-list", ".department-list",
    "nav.collection", "nav.galleries",
  ];

  const navElements = findElements(html, navSelectors);
  for (const nav of navElements) {
    const links = findElements(nav, ["a", "li"]);
    for (const link of links) {
      const text = extractTextFromHtml(link).trim();
      if (text.length < 3 || text.length > 100 || seen.has(text.toLowerCase())) continue;
      if (/^(all|view|show|filter|sort|search|clear)/i.test(text)) continue;
      seen.add(text.toLowerCase());

      sections.push({
        id: `web-section-${sections.length}`,
        name: text,
        artworks: [],
        provenance: PROVENANCE,
      });
    }
  }

  // Also look for section headers within the page
  if (sections.length === 0) {
    const sectionHeaders = findElements(html, ["h2", "h3"]);
    for (const header of sectionHeaders) {
      const text = extractTextFromHtml(header).trim();
      if (text.length < 3 || text.length > 100 || seen.has(text.toLowerCase())) continue;
      if (/^(menu|nav|search|footer|header|sign|log|cart|shop|gift|cookie|privacy|about us)/i.test(text)) continue;

      const lower = text.toLowerCase();
      if (
        lower.includes("gallery") ||
        lower.includes("collection") ||
        lower.includes("department") ||
        lower.includes("wing") ||
        lower.includes("floor") ||
        lower.includes("exhibition") ||
        lower.includes("permanent") ||
        lower.includes("highlights")
      ) {
        seen.add(lower);
        sections.push({
          id: `web-section-${sections.length}`,
          name: text,
          artworks: [],
          provenance: PROVENANCE,
        });
      }
    }
  }

  return sections;
}

// =============================================================================
// STAGE 4: ASSEMBLE MUSEUM DATA
// =============================================================================

function assembleMuseumData(
  museumId: string,
  museumName: string,
  city: string,
  address: string | undefined,
  website: string | undefined,
  discoveries: DiscoveryResult[],
): MuseumData {
  const allArtworks: MuseumArtwork[] = [];
  const allSections: MuseumSection[] = [];
  const allSources: MuseumSource[] = [];
  let description: string | undefined;
  const seenTitles = new Set<string>();

  for (const disc of discoveries) {
    if (disc.description && !description) {
      description = disc.description;
    }
    allSources.push(...disc.sources);

    // Deduplicate artworks by title
    for (const artwork of disc.artworks) {
      const key = artwork.title.toLowerCase().trim();
      if (seenTitles.has(key)) continue;
      seenTitles.add(key);
      allArtworks.push(artwork);
    }

    for (const section of disc.sections) {
      const key = section.name.toLowerCase().trim();
      if (!allSections.find((s) => s.name.toLowerCase().trim() === key)) {
        allSections.push(section);
      }
    }
  }

  // Distribute artworks into sections if possible
  if (allSections.length > 0 && allArtworks.length > 0) {
    const unassigned = allArtworks.filter(
      (a) => !a.galleryTitle || !allSections.find((s) => s.name === a.galleryTitle),
    );

    // Assign artworks with gallery info to matching sections
    for (const artwork of allArtworks) {
      if (artwork.galleryTitle) {
        const section = allSections.find((s) => s.name === artwork.galleryTitle);
        if (section) {
          section.artworks.push(artwork);
        }
      }
    }

    // Distribute unassigned artworks evenly across sections
    if (unassigned.length > 0) {
      for (let i = 0; i < unassigned.length; i++) {
        const section = allSections[i % allSections.length];
        section.artworks.push(unassigned[i]);
      }
    }
  } else if (allArtworks.length > 0 && allSections.length === 0) {
    // Create synthetic sections from artwork clusters
    const chunkSize = Math.max(3, Math.ceil(allArtworks.length / 4));
    for (let i = 0; i < allArtworks.length; i += chunkSize) {
      const chunk = allArtworks.slice(i, i + chunkSize);
      const sectionIdx = Math.floor(i / chunkSize) + 1;
      allSections.push({
        id: `discovered-section-${sectionIdx}`,
        name: `Highlights Collection ${sectionIdx}`,
        artworks: chunk,
        provenance: PROVENANCE,
      });
    }
  }

  // Extract layout from discoveries (first one that has it wins)
  const discoveredLayout = discoveries.find((d) => d.layout)?.layout;
  const layout = discoveredLayout
    ? {
        layoutType: discoveredLayout.layoutType,
        floorCount: discoveredLayout.floorCount,
        galleryNames: discoveredLayout.galleryNames,
        walkingSequence: discoveredLayout.walkingSequence,
        confidence: discoveredLayout.confidence,
      }
    : undefined;

  return {
    id: museumId,
    name: museumName,
    city,
    address,
    description,
    website,
    sections: allSections,
    layout,
    syncMeta: {
      lastSyncedAt: new Date().toISOString(),
      sources: allSources.length > 0
        ? allSources
        : [{ type: "manual", name: "Universal Discovery (no data found)" }],
      artworkCount: allArtworks.length,
      sectionCount: allSections.length,
      isStale: allArtworks.length === 0,
    },
  };
}

// =============================================================================
// PROVIDER IMPLEMENTATION
// =============================================================================

/**
 * Run the full multi-stage discovery pipeline for a museum.
 * Exported for testing.
 */
export async function discoverMuseum(
  museumId: string,
  museumName: string,
  city: string,
  address?: string,
  website?: string,
): Promise<MuseumData> {
  console.log(`[UniversalProvider] Starting discovery for "${museumName}" (${museumId})`);

  const discoveries: DiscoveryResult[] = [];

  // Stage 1: Probe for APIs (only if we have a website)
  if (website) {
    try {
      const apiResult = await probeForApis(website);
      if (apiResult.artworks.length > 0 || apiResult.sources.length > 0) {
        console.log(`[UniversalProvider] Stage 1 (API): found ${apiResult.artworks.length} artworks`);
        discoveries.push(apiResult);
      }
    } catch (err) {
      console.warn(`[UniversalProvider] Stage 1 failed:`, err);
    }
  }

  // Stage 2: Wikipedia / Wikidata
  try {
    const wikiResult = await fetchWikipediaData(museumName);
    if (wikiResult.artworks.length > 0 || wikiResult.sections.length > 0 || wikiResult.description) {
      console.log(
        `[UniversalProvider] Stage 2 (Wiki): found ${wikiResult.artworks.length} artworks, ` +
          `${wikiResult.sections.length} sections`,
      );
      discoveries.push(wikiResult);
    }
  } catch (err) {
    console.warn(`[UniversalProvider] Stage 2 failed:`, err);
  }

  // Stage 3: Website scraping (only if we still need more data)
  const totalArtworks = discoveries.reduce((sum, d) => sum + d.artworks.length, 0);
  if (totalArtworks < 10 && website) {
    try {
      const scrapeResult = await scrapeMuseumWebsite(website);
      if (scrapeResult.artworks.length > 0 || scrapeResult.sections.length > 0) {
        console.log(
          `[UniversalProvider] Stage 3 (Scrape): found ${scrapeResult.artworks.length} artworks, ` +
            `${scrapeResult.sections.length} sections`,
        );
        discoveries.push(scrapeResult);
      }
    } catch (err) {
      console.warn(`[UniversalProvider] Stage 3 failed:`, err);
    }
  }

  // Stage 4: Assemble
  const museumData = assembleMuseumData(museumId, museumName, city, address, website, discoveries);

  console.log(
    `[UniversalProvider] Discovery complete for "${museumName}": ` +
      `${museumData.syncMeta.artworkCount} artworks, ${museumData.syncMeta.sectionCount} sections`,
  );

  return museumData;
}

export const universalMuseumProvider: MuseumProvider = {
  id: PROVIDER_ID,
  name: PROVIDER_NAME,
  supportedMuseums: [], // Accepts any museum as fallback

  async resolve(query: string): Promise<ResolveResult> {
    // Search world museums for matches
    const results = searchWorldMuseums(query);
    return {
      success: true,
      museums: results.map((m) => ({
        ...m,
        provenance: "general-context" as DataProvenance,
      })),
    };
  },

  async sync(museumId: string, forceRefresh?: boolean): Promise<SyncResult> {
    const museum = getMuseumById(museumId);
    if (!museum) {
      return { success: false, error: `Museum "${museumId}" not found in world museums database` };
    }

    const websiteUrl = museum.website;

    const museumData = await discoverMuseum(
      museum.id,
      museum.name,
      museum.city,
      museum.address,
      websiteUrl,
    );

    if (museumData.syncMeta.artworkCount === 0) {
      return {
        success: false,
        error: `Insufficient data discovered for "${museum.name}". ` +
          `The universal provider could not find enough artwork data from APIs, Wikipedia, or the museum website.`,
      };
    }

    return { success: true, museum: museumData };
  },
};

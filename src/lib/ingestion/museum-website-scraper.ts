/**
 * =============================================================================
 * MUSEUM WEBSITE SCRAPER — Structured Exhibit Discovery from Official Sites
 * =============================================================================
 *
 * Backbone scraper for the universal museum provider (Tier 3). Discovers
 * exhibits, floor/gallery layout, and current exhibitions from any museum
 * website by parsing common page patterns.
 *
 * Pipeline:
 *   1. CHECK robots.txt — respect the museum's crawling policy
 *   2. DISCOVER pages — probe common collection/gallery/visit URLs
 *   3. PARSE each page — cheerio DOM parser + JSON-LD + OpenGraph + <meta>
 *   4. EXTRACT ExhibitCandidates — title, artist, description, section, image
 *   5. DEDUPLICATE — by title similarity
 *   6. CACHE in Postgres — 7-day TTL to avoid re-scraping
 *
 * Safety:
 *   - SSRF-safe fetcher (re-uses exhibition-scraper's fetchHtmlSafe / isUrlSafe)
 *   - robots.txt respected (re-uses exhibition-scraper's parseRobotsTxt)
 *   - Max 20 pages per museum
 *   - Rate limit: 1 request per 3 seconds per domain
 *   - User-Agent clearly identifies the bot
 */

import * as cheerio from "cheerio";

import {
  parseRobotsTxt,
  isPathAllowed,
  isUrlSafe,
  type RobotsRules,
} from "./exhibition-scraper";

/**
 * Derived from cheerio.load so these stay correct regardless of which cheerio
 * typings (bundled 1.x or the legacy @types/cheerio) the compiler resolves.
 */
type CheerioRoot = ReturnType<typeof cheerio.load>;

// =============================================================================
// TYPES
// =============================================================================

/** A candidate exhibit discovered from a museum website */
export interface ScrapedExhibitCandidate {
  title: string;
  artist?: string;
  description?: string;
  section?: string;
  imageUrl?: string;
  sourceUrl: string;
  medium?: string;
  date?: string;
  /** How the data was obtained */
  provenance: "json-ld" | "opengraph" | "meta" | "html-parse";
}

/** Gallery/floor layout info discovered from the website */
export interface ScrapedGalleryInfo {
  name: string;
  floor?: string;
  description?: string;
  sourceUrl: string;
}

/** Full scrape result for a museum website */
export interface MuseumWebScrapeResult {
  success: boolean;
  museumDomain: string;
  exhibits: ScrapedExhibitCandidate[];
  galleries: ScrapedGalleryInfo[];
  /** Auto-detected physical layout (floors, wings, galleries, walking order) */
  layout?: import("./museum-layout-detector").DetectedMuseumLayout;
  /** Pages actually fetched */
  pagesFetched: number;
  /** Total pages discovered (may exceed max) */
  pagesDiscovered: number;
  warnings: string[];
  error?: string;
  durationMs: number;
  robotsAllowed: boolean;
}

/** Postgres-cached scrape row */
export interface CachedScrapeRow {
  id: string;
  museumDomain: string;
  data: MuseumWebScrapeResult;
  createdAt: Date;
  expiresAt: Date;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const MAX_PAGES = 20;
const RATE_LIMIT_MS = 3000;
const FETCH_TIMEOUT_MS = 15_000;
const CACHE_TTL_DAYS = 7;

const USER_AGENT =
  "MuseStream/1.0 (Museum Tour Guide; +https://musestream.app/bot)";

/** Paths to probe for collection / highlights pages */
const COLLECTION_PATHS = [
  "/collection",
  "/collections",
  "/collection/highlights",
  "/highlights",
  "/artworks",
  "/art",
  "/art/collection",
  "/art/collection/highlights",
  "/explore",
  "/explore/collection",
  "/en/collection",
];

/** Paths to probe for gallery / floor plan pages */
const GALLERY_PATHS = [
  "/visit/galleries",
  "/galleries",
  "/visit/map",
  "/visit/floor-plan",
  "/floor-plan",
  "/gallery-map",
  "/plan-your-visit",
  "/visit",
  "/en/visit",
];

/** Paths to probe for exhibitions pages */
const EXHIBITION_PATHS = [
  "/exhibitions",
  "/exhibitions/current",
  "/whats-on",
  "/on-view",
  "/now-on-view",
  "/current-exhibitions",
];

/** URL path segments that indicate an artwork detail page */
const ARTWORK_DETAIL_SEGMENTS = [
  "/collection/",
  "/artworks/",
  "/objects/",
  "/art/collection/",
  "/works/",
  "/pieces/",
];

// =============================================================================
// PER-DOMAIN RATE LIMITER (1 req / 3s)
// =============================================================================

const domainLastFetchAt = new Map<string, number>();

async function waitForSlot(domain: string): Promise<void> {
  const now = Date.now();
  const last = domainLastFetchAt.get(domain);
  if (last) {
    const elapsed = now - last;
    if (elapsed < RATE_LIMIT_MS) {
      await new Promise((r) => setTimeout(r, RATE_LIMIT_MS - elapsed));
    }
  }
  domainLastFetchAt.set(domain, Date.now());
}

/** Reset rate limiter (for tests) */
export function _resetScraperRateLimiter(): void {
  domainLastFetchAt.clear();
}

// =============================================================================
// SSRF-SAFE HTML FETCHER (3s rate-limit variant)
// =============================================================================

export async function fetchPageSafe(
  url: string,
): Promise<{ html: string; ok: boolean; status?: number; error?: string }> {
  const safety = isUrlSafe(url);
  if (!safety.safe) {
    return { html: "", ok: false, error: `SSRF blocked: ${safety.reason}` };
  }

  const domain = new URL(url).hostname;
  await waitForSlot(domain);

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "User-Agent": USER_AGENT,
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });

    if (!response.ok) {
      return {
        html: "",
        ok: false,
        status: response.status,
        error: `HTTP ${response.status}`,
      };
    }

    const html = await response.text();
    return { html, ok: true, status: response.status };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { html: "", ok: false, error: msg };
  }
}

// =============================================================================
// ROBOTS.TXT
// =============================================================================

export async function fetchAndParseRobots(
  baseUrl: string,
): Promise<RobotsRules> {
  try {
    const parsed = new URL(baseUrl);
    const robotsUrl = `${parsed.protocol}//${parsed.host}/robots.txt`;

    const domain = parsed.hostname;
    await waitForSlot(domain);

    const response = await fetch(robotsUrl, {
      signal: AbortSignal.timeout(8000),
      headers: { "User-Agent": USER_AGENT },
    });

    if (!response.ok) {
      return { disallowed: [], allowed: [], sitemaps: [], parsed: false };
    }

    const text = await response.text();
    return parseRobotsTxt(text);
  } catch {
    return { disallowed: [], allowed: [], sitemaps: [], parsed: false };
  }
}

// =============================================================================
// JSON-LD EXTRACTION
// =============================================================================

/**
 * Extract structured data from JSON-LD script tags.
 * Museums often embed schema.org VisualArtwork / CreativeWork objects.
 */
export function extractJsonLd(
  $: CheerioRoot,
  sourceUrl: string,
): ScrapedExhibitCandidate[] {
  const results: ScrapedExhibitCandidate[] = [];

  $('script[type="application/ld+json"]').each((_, el) => {
    try {
      const raw = $(el).text();
      if (!raw.trim()) return;
      const data = JSON.parse(raw);
      const items = Array.isArray(data) ? data : [data];

      for (const item of items) {
        const type = item["@type"];
        if (
          !type ||
          !["VisualArtwork", "CreativeWork", "Painting", "Sculpture", "Photograph", "Article"].includes(
            typeof type === "string" ? type : "",
          )
        ) {
          continue;
        }

        const title =
          item.name || item.headline || item.alternateName;
        if (!title || typeof title !== "string" || title.length < 2) continue;

        const artist =
          typeof item.creator === "string"
            ? item.creator
            : item.creator?.name || item.artist?.name;

        const description =
          typeof item.description === "string"
            ? firstTwoSentences(item.description)
            : undefined;

        const imageUrl =
          typeof item.image === "string"
            ? item.image
            : item.image?.url || item.image?.contentUrl;

        results.push({
          title,
          artist: artist || undefined,
          description,
          imageUrl: imageUrl || undefined,
          sourceUrl,
          medium: item.artMedium || item.material || undefined,
          date: item.dateCreated || item.datePublished || undefined,
          provenance: "json-ld",
        });
      }
    } catch {
      // malformed JSON-LD — skip
    }
  });

  return results;
}

// =============================================================================
// OPENGRAPH + META EXTRACTION
// =============================================================================

/**
 * Extract artwork info from OpenGraph and <meta> tags.
 * Useful on artwork detail pages where og:title = artwork title, etc.
 */
export function extractOpenGraph(
  $: CheerioRoot,
  sourceUrl: string,
): ScrapedExhibitCandidate | null {
  const ogTitle =
    $('meta[property="og:title"]').attr("content") ||
    $('meta[name="og:title"]').attr("content");
  const ogDescription =
    $('meta[property="og:description"]').attr("content") ||
    $('meta[name="description"]').attr("content");
  const ogImage =
    $('meta[property="og:image"]').attr("content") ||
    $('meta[name="og:image"]').attr("content");

  if (!ogTitle || ogTitle.length < 3) return null;

  return {
    title: ogTitle,
    description: ogDescription
      ? firstTwoSentences(ogDescription)
      : undefined,
    imageUrl: ogImage || undefined,
    sourceUrl,
    provenance: "opengraph",
  };
}

// =============================================================================
// HTML DOM PARSING — COLLECTION / GALLERY LISTING PAGES
// =============================================================================

/**
 * Parse a collection listing page for exhibit candidates.
 * Looks for repeated cards/items with title, artist, image patterns.
 */
export function parseCollectionListingPage(
  $: CheerioRoot,
  sourceUrl: string,
): ScrapedExhibitCandidate[] {
  const results: ScrapedExhibitCandidate[] = [];
  const seen = new Set<string>();

  const containerSelectors = [
    ".artwork-card",
    ".collection-item",
    ".object-card",
    ".art-item",
    ".highlight-item",
    ".search-result",
    ".grid-item",
    'article[class*="artwork"]',
    'article[class*="object"]',
    'li[class*="artwork"]',
    'li[class*="collection"]',
    'div[class*="artwork-listing"]',
    'div[class*="collection-listing"]',
    ".card",
  ];

  for (const selector of containerSelectors) {
    const items = $(selector);
    if (items.length === 0) continue;

    items.each((_, el) => {
      const $item = $(el);

      const title =
        $item.find("h2, h3, h4, .title, .artwork-title, .object-title").first().text().trim() ||
        $item.find("a[title]").first().attr("title") ||
        "";

      if (!title || title.length < 2 || seen.has(title.toLowerCase())) return;
      seen.add(title.toLowerCase());

      const artist =
        $item.find(".artist, .creator, .maker, .artist-name").first().text().trim() || undefined;

      const descEl =
        $item.find(".description, .excerpt").first();
      const desc = (
        descEl.length > 0
          ? descEl.text().trim()
          : $item.find("p").not(".artist, .creator, .maker, .artist-name, .gallery, .location, .department, .date, .medium").first().text().trim()
      ) || undefined;

      const img =
        $item.find("img").first().attr("src") ||
        $item.find("img").first().attr("data-src") ||
        undefined;

      const section =
        $item.find(".gallery, .location, .department").first().text().trim() ||
        extractSectionFromBreadcrumb($) ||
        undefined;

      results.push({
        title: title.slice(0, 200),
        artist: artist?.slice(0, 150),
        description: desc ? firstTwoSentences(desc) : undefined,
        section: section?.slice(0, 100),
        imageUrl: img ? resolveUrl(img, sourceUrl) : undefined,
        sourceUrl,
        provenance: "html-parse",
      });
    });

    if (results.length > 0) break;
  }

  return results;
}

/**
 * Parse an artwork detail page for a single exhibit candidate.
 * Uses <h1> for title, JSON-LD, OG tags, and semantic HTML.
 */
export function parseArtworkDetailPage(
  $: CheerioRoot,
  sourceUrl: string,
): ScrapedExhibitCandidate | null {
  // Try JSON-LD first (most reliable)
  const jsonLdResults = extractJsonLd($, sourceUrl);
  if (jsonLdResults.length > 0) return jsonLdResults[0];

  // <h1> is typically the artwork title on detail pages
  const h1 = $("h1").first().text().trim();
  if (!h1 || h1.length < 2) {
    // Fall back to OG
    return extractOpenGraph($, sourceUrl);
  }

  const artist =
    $(".artist, .creator, .maker, .artist-name, [class*='artist']")
      .first()
      .text()
      .trim() || undefined;

  const medium =
    $(".medium, .materials, [class*='medium']")
      .first()
      .text()
      .trim() || undefined;

  const date =
    $(".date, .year, .creation-date, [class*='date']")
      .first()
      .text()
      .trim() || undefined;

  const descEl = $(".description, .tombstone-text, .object-description, article p, .body-text p");
  const description = descEl.length > 0
    ? firstTwoSentences(descEl.first().text().trim())
    : undefined;

  const img =
    $("figure img, .artwork-image img, .object-image img, main img")
      .first()
      .attr("src") || undefined;

  const section = extractSectionFromBreadcrumb($) || undefined;

  return {
    title: h1.slice(0, 200),
    artist: artist?.slice(0, 150),
    description,
    section: section?.slice(0, 100),
    imageUrl: img ? resolveUrl(img, sourceUrl) : undefined,
    sourceUrl,
    medium: medium?.slice(0, 100),
    date: date?.slice(0, 50),
    provenance: "html-parse",
  };
}

/**
 * Parse a gallery / floor-plan page for gallery layout info.
 */
export function parseGalleryPage(
  $: CheerioRoot,
  sourceUrl: string,
): ScrapedGalleryInfo[] {
  const galleries: ScrapedGalleryInfo[] = [];
  const seen = new Set<string>();

  const containerSelectors = [
    ".gallery-item",
    ".gallery-card",
    ".floor-section",
    ".map-area",
    'li[class*="gallery"]',
    'div[class*="gallery-listing"]',
    'article[class*="gallery"]',
  ];

  for (const selector of containerSelectors) {
    const items = $(selector);
    if (items.length === 0) continue;

    items.each((_, el) => {
      const $item = $(el);
      const name =
        $item.find("h2, h3, h4, .gallery-name, .title").first().text().trim();
      if (!name || name.length < 2 || seen.has(name.toLowerCase())) return;
      seen.add(name.toLowerCase());

      const floor =
        $item.find(".floor, .level, [class*='floor']").first().text().trim() || undefined;
      const desc =
        $item.find(".description, p").first().text().trim() || undefined;

      galleries.push({
        name: name.slice(0, 150),
        floor: floor?.slice(0, 50),
        description: desc ? firstTwoSentences(desc) : undefined,
        sourceUrl,
      });
    });

    if (galleries.length > 0) break;
  }

  return galleries;
}

// =============================================================================
// LINK DISCOVERY — find artwork detail page links
// =============================================================================

/**
 * Discover artwork detail page URLs from a collection listing page.
 */
export function discoverArtworkLinks(
  $: CheerioRoot,
  baseUrl: string,
): string[] {
  const links = new Set<string>();

  $("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (!href) return;

    const resolved = resolveUrl(href, baseUrl);
    for (const segment of ARTWORK_DETAIL_SEGMENTS) {
      if (resolved.includes(segment)) {
        links.add(resolved);
        break;
      }
    }
  });

  return [...links];
}

// =============================================================================
// POSTGRES CACHE (7-day TTL)
// =============================================================================

/**
 * Retrieve cached scrape results from Postgres.
 * Returns null if no cache or cache expired.
 *
 * Uses raw SQL via Prisma.$queryRawUnsafe since the model may not exist
 * in every schema version. The table is created on first write if missing.
 */
export async function getCachedScrape(
  museumDomain: string,
): Promise<MuseumWebScrapeResult | null> {
  try {
    const { prisma } = await import("@/lib/db");
    const rows: CachedScrapeRow[] = await prisma.$queryRawUnsafe(
      `SELECT id, "museumDomain", data, "createdAt", "expiresAt"
       FROM "WebScrapeCache"
       WHERE "museumDomain" = $1
         AND "expiresAt" > NOW()
       ORDER BY "createdAt" DESC
       LIMIT 1`,
      museumDomain,
    );
    if (rows.length === 0) return null;
    return typeof rows[0].data === "string"
      ? JSON.parse(rows[0].data)
      : rows[0].data;
  } catch {
    return null;
  }
}

/**
 * Persist scrape results in Postgres with a 7-day TTL.
 * Creates the cache table if it doesn't exist yet.
 */
export async function setCachedScrape(
  museumDomain: string,
  data: MuseumWebScrapeResult,
): Promise<void> {
  try {
    const { prisma } = await import("@/lib/db");

    await prisma.$executeRawUnsafe(`
      CREATE TABLE IF NOT EXISTS "WebScrapeCache" (
        id             TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
        "museumDomain" TEXT NOT NULL,
        data           JSONB NOT NULL,
        "createdAt"    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        "expiresAt"    TIMESTAMPTZ NOT NULL
      )
    `);

    await prisma.$executeRawUnsafe(`
      CREATE INDEX IF NOT EXISTS "idx_web_scrape_cache_domain"
        ON "WebScrapeCache" ("museumDomain")
    `);

    await prisma.$executeRawUnsafe(
      `INSERT INTO "WebScrapeCache" ("museumDomain", data, "expiresAt")
       VALUES ($1, $2::jsonb, NOW() + INTERVAL '${CACHE_TTL_DAYS} days')
       ON CONFLICT ("museumDomain")
       DO UPDATE SET data = EXCLUDED.data,
                     "createdAt" = NOW(),
                     "expiresAt" = NOW() + INTERVAL '${CACHE_TTL_DAYS} days'`,
      museumDomain,
      JSON.stringify(data),
    );
  } catch (err) {
    console.warn("[MuseumWebScraper] Failed to write cache:", err);
  }
}

// =============================================================================
// MAIN SCRAPER ORCHESTRATOR
// =============================================================================

export interface ScrapeOptions {
  /** Skip robots.txt (for tests) */
  skipRobots?: boolean;
  /** Skip Postgres cache */
  skipCache?: boolean;
  /** Override max pages */
  maxPages?: number;
  /** Custom fetcher (for tests — replaces fetchPageSafe) */
  fetcher?: (url: string) => Promise<{ html: string; ok: boolean; error?: string }>;
}

/**
 * Scrape a museum website for exhibits, galleries, and exhibitions.
 *
 * @param museumWebsiteUrl - Base URL of the museum website (e.g. https://www.metmuseum.org)
 * @param options - Configuration overrides
 */
export async function scrapeMuseumWebsite(
  museumWebsiteUrl: string,
  options: ScrapeOptions = {},
): Promise<MuseumWebScrapeResult> {
  const startTime = Date.now();
  const warnings: string[] = [];
  const {
    skipRobots = false,
    skipCache = false,
    maxPages = MAX_PAGES,
    fetcher = fetchPageSafe,
  } = options;

  const parsedBase = new URL(museumWebsiteUrl);
  const domain = parsedBase.hostname;

  // ── 0. Check cache ──
  if (!skipCache) {
    const cached = await getCachedScrape(domain);
    if (cached) {
      console.log(`[MuseumWebScraper] Cache hit for ${domain}`);
      return cached;
    }
  }

  // ── 1. robots.txt ──
  let robots: RobotsRules = {
    disallowed: [],
    allowed: [],
    sitemaps: [],
    parsed: false,
  };

  if (!skipRobots) {
    robots = await fetchAndParseRobots(museumWebsiteUrl);
  }

  // ── 2. Build page queue ──
  const allPaths = [...COLLECTION_PATHS, ...GALLERY_PATHS, ...EXHIBITION_PATHS];
  const allowedPaths = skipRobots
    ? allPaths
    : allPaths.filter((p) => {
        const ok = isPathAllowed(p, robots);
        if (!ok) warnings.push(`robots.txt disallows ${p}`);
        return ok;
      });

  if (allowedPaths.length === 0) {
    const result: MuseumWebScrapeResult = {
      success: false,
      museumDomain: domain,
      exhibits: [],
      galleries: [],
      pagesFetched: 0,
      pagesDiscovered: 0,
      warnings,
      error: "robots.txt blocks all discoverable paths",
      durationMs: Date.now() - startTime,
      robotsAllowed: false,
    };
    return result;
  }

  // ── 3. Fetch & parse pages ──
  const exhibits: ScrapedExhibitCandidate[] = [];
  const galleries: ScrapedGalleryInfo[] = [];
  const seenTitles = new Set<string>();
  let pagesFetched = 0;
  const artworkDetailUrls: string[] = [];

  // Phase A: Listing/gallery pages
  for (const path of allowedPaths) {
    if (pagesFetched >= maxPages) break;

    const url = new URL(path, museumWebsiteUrl).toString();
    const { html, ok, error } = await fetcher(url);
    pagesFetched++;

    if (!ok || !html || html.length < 200) {
      if (error && !error.includes("404")) {
        warnings.push(`Failed to fetch ${path}: ${error}`);
      }
      continue;
    }

    const $ = cheerio.load(html);

    // Extract JSON-LD from every page
    const jsonLd = extractJsonLd($, url);
    for (const item of jsonLd) {
      if (!seenTitles.has(item.title.toLowerCase())) {
        seenTitles.add(item.title.toLowerCase());
        exhibits.push(item);
      }
    }

    // Collection pages → exhibit candidates
    if (
      COLLECTION_PATHS.some((cp) => path === cp) ||
      path.includes("collection") ||
      path.includes("highlight") ||
      path.includes("artwork")
    ) {
      const items = parseCollectionListingPage($, url);
      for (const item of items) {
        if (!seenTitles.has(item.title.toLowerCase())) {
          seenTitles.add(item.title.toLowerCase());
          exhibits.push(item);
        }
      }

      const links = discoverArtworkLinks($, url);
      artworkDetailUrls.push(...links);
    }

    // Gallery pages → gallery info
    if (
      GALLERY_PATHS.some((gp) => path === gp) ||
      path.includes("galler") ||
      path.includes("floor") ||
      path.includes("map")
    ) {
      const items = parseGalleryPage($, url);
      galleries.push(...items);
    }
  }

  // Phase B: Artwork detail pages (up to remaining page budget)
  const detailBudget = maxPages - pagesFetched;
  const detailUrls = [...new Set(artworkDetailUrls)].slice(0, detailBudget);

  for (const detailUrl of detailUrls) {
    if (pagesFetched >= maxPages) break;

    if (!skipRobots) {
      const detailPath = new URL(detailUrl).pathname;
      if (!isPathAllowed(detailPath, robots)) continue;
    }

    const { html, ok } = await fetcher(detailUrl);
    pagesFetched++;

    if (!ok || !html || html.length < 200) continue;

    const $ = cheerio.load(html);
    const candidate = parseArtworkDetailPage($, detailUrl);
    if (candidate && !seenTitles.has(candidate.title.toLowerCase())) {
      seenTitles.add(candidate.title.toLowerCase());
      exhibits.push(candidate);
    }
  }

  // ── 4. Detect physical layout ──
  let layout: import("./museum-layout-detector").DetectedMuseumLayout | undefined;
  try {
    const { detectMuseumLayout } = await import("./museum-layout-detector");
    const remaining = maxPages - pagesFetched;
    if (remaining > 0) {
      layout = await detectMuseumLayout({
        websiteUrl: museumWebsiteUrl,
        robots,
        skipRobots,
        fetcher,
        maxPages: Math.min(remaining, 5),
      });
      if (layout.galleryNames.length > 0) {
        console.log(
          `[MuseumWebScraper] Layout detected: ${layout.layoutType}, ${layout.floorCount} floors, ${layout.galleryNames.length} galleries`,
        );
      }
    }
  } catch (layoutErr) {
    warnings.push(`Layout detection failed: ${layoutErr instanceof Error ? layoutErr.message : String(layoutErr)}`);
  }

  const result: MuseumWebScrapeResult = {
    success: true,
    museumDomain: domain,
    exhibits,
    galleries,
    layout,
    pagesFetched,
    pagesDiscovered: allowedPaths.length + detailUrls.length,
    warnings,
    durationMs: Date.now() - startTime,
    robotsAllowed: true,
  };

  // ── 5. Persist to cache ──
  if (!skipCache) {
    await setCachedScrape(domain, result);
  }

  console.log(
    `[MuseumWebScraper] Done: ${domain} — ${exhibits.length} exhibits, ${galleries.length} galleries, ${pagesFetched} pages in ${result.durationMs}ms`,
  );

  return result;
}

// =============================================================================
// HELPERS
// =============================================================================

/** Extract the first 2 sentences from a text block */
function firstTwoSentences(text: string): string {
  if (!text) return "";
  const cleaned = text.replace(/\s+/g, " ").trim();
  const sentences = cleaned.match(/[^.!?]+[.!?]+/g);
  if (!sentences) return cleaned.slice(0, 300);
  return sentences.slice(0, 2).join(" ").trim();
}

/** Resolve a potentially relative URL against a base */
function resolveUrl(href: string, baseUrl: string): string {
  if (href.startsWith("http://") || href.startsWith("https://")) return href;
  if (href.startsWith("//")) return `https:${href}`;
  try {
    return new URL(href, baseUrl).toString();
  } catch {
    return href;
  }
}

/** Try to extract a section name from breadcrumb navigation */
function extractSectionFromBreadcrumb($: CheerioRoot): string | null {
  const breadcrumb = $(
    "nav.breadcrumb, .breadcrumbs, [aria-label='breadcrumb'], .breadcrumb",
  );
  if (breadcrumb.length === 0) return null;

  const crumbs = breadcrumb.find("a, span, li");
  if (crumbs.length < 2) return null;

  // The second-to-last breadcrumb is usually the section/department
  const section = crumbs.eq(crumbs.length - 2).text().trim();
  return section && section.length > 1 ? section : null;
}

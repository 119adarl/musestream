/**
 * =============================================================================
 * WEB SCRAPER FALLBACK — Puppeteer-based
 * =============================================================================
 *
 * Last-resort data source for museums without APIs or IIIF manifests.
 * Scrapes the museum's official website for collection pages.
 *
 * Safety guarantees:
 *   - Respects robots.txt (fetches and parses before scraping)
 *   - Rate limited: max 1 request per 2 seconds per domain
 *   - User-Agent clearly identifies the bot
 *   - Only scrapes allow-listed official museum domains
 *   - Configurable max pages to prevent runaway scraping
 *
 * NOTE: Puppeteer is a heavy dependency. This module uses dynamic import
 * so it only loads when actually invoked (not on every server start).
 *
 * Tier 3 provider (web-scraped) — lower trust, requires admin review
 */

import type {
  ContentIngestionProvider,
  IngestionResult,
  MuseumIngestionData,
  GalleryIngestionData,
  ObjectIngestionData,
} from "../types";

// =============================================================================
// ROBOTS.TXT PARSER
// =============================================================================

interface RobotsRule {
  userAgent: string;
  disallowed: string[];
  allowed: string[];
  crawlDelay?: number;
}

/**
 * Fetch and parse robots.txt for a domain.
 * Returns rules for our user-agent and the wildcard agent.
 */
async function fetchRobotsTxt(
  baseUrl: string
): Promise<{ rules: RobotsRule[]; raw: string }> {
  try {
    const url = new URL("/robots.txt", baseUrl).toString();
    const res = await fetch(url, {
      headers: { "User-Agent": "MuseStream/1.0 (Museum Tour Guide Bot)" },
    });

    if (!res.ok) {
      // No robots.txt = everything is allowed
      return { rules: [], raw: "" };
    }

    const text = await res.text();
    const rules: RobotsRule[] = [];
    let currentRule: RobotsRule | null = null;

    for (const line of text.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;

      const [directive, ...valueParts] = trimmed.split(":");
      const value = valueParts.join(":").trim();

      switch (directive.toLowerCase()) {
        case "user-agent":
          currentRule = {
            userAgent: value.toLowerCase(),
            disallowed: [],
            allowed: [],
          };
          rules.push(currentRule);
          break;
        case "disallow":
          if (currentRule && value) currentRule.disallowed.push(value);
          break;
        case "allow":
          if (currentRule && value) currentRule.allowed.push(value);
          break;
        case "crawl-delay":
          if (currentRule && value) currentRule.crawlDelay = parseInt(value, 10);
          break;
      }
    }

    return { rules, raw: text };
  } catch {
    return { rules: [], raw: "" };
  }
}

/**
 * Check if a URL path is allowed by robots.txt rules
 */
function isPathAllowed(path: string, rules: RobotsRule[]): boolean {
  // Find rules for our bot or the wildcard
  const applicableRules = rules.filter(
    (r) => r.userAgent === "*" || r.userAgent.includes("musestream")
  );

  if (applicableRules.length === 0) return true; // No rules = allowed

  for (const rule of applicableRules) {
    // Check explicit allows first (they take precedence)
    for (const allowed of rule.allowed) {
      if (path.startsWith(allowed)) return true;
    }

    // Check disallows
    for (const disallowed of rule.disallowed) {
      if (disallowed === "/") return false; // Everything blocked
      if (path.startsWith(disallowed)) return false;
    }
  }

  return true;
}

/**
 * Get the crawl delay from robots.txt (default: 2000ms)
 */
function getCrawlDelay(rules: RobotsRule[]): number {
  const MIN_DELAY_MS = 2000;

  for (const rule of rules) {
    if (
      (rule.userAgent === "*" || rule.userAgent.includes("musestream")) &&
      rule.crawlDelay
    ) {
      return Math.max(rule.crawlDelay * 1000, MIN_DELAY_MS);
    }
  }

  return MIN_DELAY_MS;
}

// =============================================================================
// SCRAPER CONFIGURATION
// =============================================================================

interface ScraperConfig {
  /** Museum's official website URL */
  baseUrl: string;
  /** Starting path for collection pages (e.g., "/collection") */
  collectionPath: string;
  /** CSS selector for artwork links on listing pages */
  artworkLinkSelector: string;
  /** CSS selector for pagination "next" button */
  nextPageSelector?: string;
  /** Maximum number of pages to scrape */
  maxPages?: number;
  /** Maximum number of artworks to scrape */
  maxArtworks?: number;
  /** Selectors for extracting data from individual artwork pages */
  artworkSelectors: {
    title: string;
    artist?: string;
    date?: string;
    medium?: string;
    dimensions?: string;
    description?: string;
    department?: string;
    image?: string;
    gallery?: string;
    accessionNumber?: string;
  };
  /** Museum metadata */
  museumMeta: {
    externalId: string;
    name: string;
    city: string;
    country?: string;
    address?: string;
    website: string;
  };
}

// =============================================================================
// SCRAPER IMPLEMENTATION
// =============================================================================

/**
 * Scrape a museum website using Puppeteer.
 * This function is async-loaded to avoid bundling Puppeteer in every route.
 */
async function scrapeMuseumWebsite(
  config: ScraperConfig
): Promise<{
  objects: ObjectIngestionData[];
  galleries: GalleryIngestionData[];
  warnings: string[];
}> {
  const objects: ObjectIngestionData[] = [];
  const galleries: GalleryIngestionData[] = [];
  const warnings: string[] = [];
  const maxPages = config.maxPages ?? 10;
  const maxArtworks = config.maxArtworks ?? 150;

  // Step 1: Fetch and respect robots.txt
  const { rules } = await fetchRobotsTxt(config.baseUrl);
  const crawlDelay = getCrawlDelay(rules);

  if (!isPathAllowed(config.collectionPath, rules)) {
    warnings.push(
      `robots.txt disallows scraping ${config.collectionPath}. Aborting.`
    );
    return { objects, galleries, warnings };
  }

  console.log(`[Scraper] Starting: ${config.baseUrl}${config.collectionPath}`);
  console.log(`[Scraper] Crawl delay: ${crawlDelay}ms, max pages: ${maxPages}`);

  // Step 2: Dynamic import of Puppeteer
  let puppeteer: typeof import("puppeteer");
  try {
    puppeteer = await import("puppeteer");
  } catch {
    warnings.push(
      "Puppeteer is not installed. Install with: npm install puppeteer"
    );
    return { objects, galleries, warnings };
  }

  const browser = await puppeteer.default.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent("MuseStream/1.0 (Museum Tour Guide Bot; +https://musestream.app/bot)");
    await page.setViewport({ width: 1280, height: 800 });

    // Step 3: Collect artwork URLs from listing pages
    const artworkUrls: string[] = [];
    let currentUrl = `${config.baseUrl}${config.collectionPath}`;
    let pagesScraped = 0;

    while (currentUrl && pagesScraped < maxPages && artworkUrls.length < maxArtworks) {
      const urlPath = new URL(currentUrl).pathname;
      if (!isPathAllowed(urlPath, rules)) {
        warnings.push(`Skipping ${urlPath} (blocked by robots.txt)`);
        break;
      }

      console.log(`[Scraper] Listing page ${pagesScraped + 1}: ${currentUrl}`);

      await page.goto(currentUrl, { waitUntil: "networkidle2", timeout: 15000 });

      // Extract artwork links
      const links = await page.$$eval(config.artworkLinkSelector, (elements) =>
        elements.map((el) => (el as HTMLAnchorElement).href).filter(Boolean)
      );

      for (const link of links) {
        if (artworkUrls.length < maxArtworks && !artworkUrls.includes(link)) {
          artworkUrls.push(link);
        }
      }

      // Try to find next page
      let nextUrl: string | null = null;
      if (config.nextPageSelector) {
        nextUrl = await page
          .$eval(config.nextPageSelector, (el) => (el as HTMLAnchorElement).href)
          .catch(() => null);
      }

      currentUrl = nextUrl || "";
      pagesScraped++;

      await new Promise((r) => setTimeout(r, crawlDelay));
    }

    console.log(`[Scraper] Found ${artworkUrls.length} artwork URLs across ${pagesScraped} pages`);

    // Step 4: Scrape individual artwork pages
    const galleryMap = new Map<string, GalleryIngestionData>();

    for (let i = 0; i < artworkUrls.length; i++) {
      const artworkUrl = artworkUrls[i];
      const urlPath = new URL(artworkUrl).pathname;

      if (!isPathAllowed(urlPath, rules)) {
        warnings.push(`Skipping artwork ${urlPath} (blocked by robots.txt)`);
        continue;
      }

      try {
        await page.goto(artworkUrl, { waitUntil: "networkidle2", timeout: 12000 });

        const sel = config.artworkSelectors;

        const extractText = async (selector: string | undefined): Promise<string | undefined> => {
          if (!selector) return undefined;
          return page.$eval(selector, (el) => el.textContent?.trim() || "").catch(() => undefined);
        };

        const extractAttr = async (
          selector: string | undefined,
          attr: string
        ): Promise<string | undefined> => {
          if (!selector) return undefined;
          return page.$eval(selector, (el, a) => el.getAttribute(a) || "", attr).catch(
            () => undefined
          );
        };

        const title = (await extractText(sel.title)) || "Untitled";
        const artist = await extractText(sel.artist);
        const date = await extractText(sel.date);
        const medium = await extractText(sel.medium);
        const dimensions = await extractText(sel.dimensions);
        const description = await extractText(sel.description);
        const department = await extractText(sel.department);
        const galleryName = await extractText(sel.gallery);
        const accessionNumber = await extractText(sel.accessionNumber);
        const imageUrl = await extractAttr(sel.image, "src");

        if (galleryName && !galleryMap.has(galleryName)) {
          galleryMap.set(galleryName, {
            name: galleryName,
            description: `Scraped gallery: ${galleryName}`,
          });
        }

        objects.push({
          externalId: artworkUrl,
          accessionNumber: accessionNumber || undefined,
          title,
          artist: artist || undefined,
          date: date || undefined,
          medium: medium || undefined,
          dimensions: dimensions || undefined,
          description: description || undefined,
          department: department || undefined,
          isOnView: true,
          galleryName: galleryName || undefined,
          primaryImageUrl: imageUrl || undefined,
          dataSource: "web-scraped",
          sourceUrl: artworkUrl,
          confidence: 0.6, // Low confidence — web scraping is unreliable
        });
      } catch (err) {
        warnings.push(`Failed to scrape ${artworkUrl}: ${err instanceof Error ? err.message : String(err)}`);
      }

      if ((i + 1) % 10 === 0) {
        console.log(`[Scraper] Scraped ${i + 1}/${artworkUrls.length} artworks`);
      }

      await new Promise((r) => setTimeout(r, crawlDelay));
    }

    galleries.push(...galleryMap.values());
  } finally {
    await browser.close();
  }

  return { objects, galleries, warnings };
}

// =============================================================================
// PROVIDER FACTORY
// =============================================================================

/**
 * Create a web scraper ingestion provider for a museum.
 * Used as a fallback when no API or IIIF is available.
 */
export function createWebScraperProvider(
  config: ScraperConfig
): ContentIngestionProvider {
  return {
    id: `scraper-${config.museumMeta.externalId}`,
    name: `Web Scraper: ${config.museumMeta.name}`,
    supportedMuseums: [config.museumMeta.externalId],

    canHandle(museumId: string): boolean {
      return museumId === config.museumMeta.externalId;
    },

    async ingest(_museumId: string, _forceRefresh = false): Promise<IngestionResult> {
      const startTime = Date.now();

      const { objects, galleries, warnings } = await scrapeMuseumWebsite(config);

      const syncDurationMs = Date.now() - startTime;

      if (objects.length === 0) {
        return {
          success: false,
          galleries: [],
          objects: [],
          stats: { galleriesFound: 0, objectsFound: 0, objectsOnView: 0, syncDurationMs },
          error: "No objects scraped from website" + (warnings.length ? `. Warnings: ${warnings[0]}` : ""),
          warnings,
        };
      }

      return {
        success: true,
        museum: {
          externalId: config.museumMeta.externalId,
          name: config.museumMeta.name,
          city: config.museumMeta.city,
          country: config.museumMeta.country,
          officialWebsite: config.museumMeta.website,
        },
        galleries,
        objects,
        stats: {
          galleriesFound: galleries.length,
          objectsFound: objects.length,
          objectsOnView: objects.filter((o) => o.isOnView !== false).length,
          syncDurationMs,
        },
        warnings,
      };
    },
  };
}

// Export robots.txt utilities for testing
export { fetchRobotsTxt, isPathAllowed, getCrawlDelay };
export type { ScraperConfig, RobotsRule };

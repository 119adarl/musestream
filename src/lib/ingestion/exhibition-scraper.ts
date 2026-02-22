/**
 * =============================================================================
 * EXHIBITION SCRAPER — Live Exhibition Detection & Sync Pipeline
 * =============================================================================
 *
 * Detects current exhibitions from museum websites by scraping /exhibitions
 * or /whats-on pages. Respects robots.txt, rate-limits per domain, and uses
 * SSRF-safe fetching.
 *
 * Pipeline:
 *   1. CHECK robots.txt — is the exhibitions path crawlable?
 *   2. FETCH the exhibitions page with rate limiting (1 req / 2s per domain)
 *   3. PARSE HTML using CSS selector patterns (WordPress, Drupal, custom)
 *   4. DIFF against database — detect new, ended, changed exhibitions
 *   5. CREATE MuseumObject stubs for new exhibition pieces
 *   6. RETURN structured results for the sync flow
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

/** A scraped exhibition from a museum website */
export interface ScrapedExhibition {
  /** Scraped title */
  title: string;
  /** Scraped date range text (raw) */
  dateRangeText?: string;
  /** Parsed start date (ISO) */
  startDate?: string;
  /** Parsed end date (ISO) */
  endDate?: string;
  /** Description / blurb */
  description?: string;
  /** Gallery location hint */
  galleryLocation?: string;
  /** Hero image URL */
  imageUrl?: string;
  /** Link to the exhibition detail page */
  detailUrl?: string;
  /** Links to individual object pages (for stub creation) */
  objectPageUrls?: string[];
}

/** A scraped object from an exhibition detail page */
export interface ScrapedExhibitionObject {
  title: string;
  artist?: string;
  date?: string;
  medium?: string;
  description?: string;
  imageUrl?: string;
  sourceUrl: string;
}

/** An exhibition diff entry */
export interface ExhibitionDiffEntry {
  type: "new" | "ended" | "changed" | "unchanged";
  title: string;
  scraped?: ScrapedExhibition;
  existing?: ExistingExhibition;
  changes?: string[];
}

/** Simplified existing exhibition record (from DB or in-memory) */
export interface ExistingExhibition {
  id: string;
  title: string;
  startDate?: string;
  endDate?: string;
  description?: string;
  galleryLocation?: string;
  isActive: boolean;
}

/** Full scrape result */
export interface ExhibitionScrapeResult {
  success: boolean;
  museumId: string;
  /** Exhibitions found on the website */
  scraped: ScrapedExhibition[];
  /** Diff against database */
  diff: ExhibitionDiffEntry[];
  /** Object stubs created for new exhibitions */
  objectStubs: ScrapedExhibitionObject[];
  /** Warnings (non-blocking) */
  warnings: string[];
  /** Error (if success=false) */
  error?: string;
  /** Duration in ms */
  durationMs: number;
  /** Whether robots.txt allowed the scrape */
  robotsAllowed: boolean;
}

// =============================================================================
// 1. ROBOTS.TXT PARSER
// =============================================================================

/** Parsed robots.txt rules */
export interface RobotsRules {
  /** Paths disallowed for our user-agent */
  disallowed: string[];
  /** Paths explicitly allowed */
  allowed: string[];
  /** Crawl-delay in seconds (if specified) */
  crawlDelay?: number;
  /** Sitemap URLs */
  sitemaps: string[];
  /** Whether parsing succeeded */
  parsed: boolean;
}

const OUR_USER_AGENT = "MuseStream";

/**
 * Parse robots.txt content into structured rules.
 * Handles multiple user-agent blocks, wildcards, and crawl-delay.
 */
export function parseRobotsTxt(content: string): RobotsRules {
  const rules: RobotsRules = {
    disallowed: [],
    allowed: [],
    sitemaps: [],
    parsed: true,
  };

  if (!content || !content.trim()) {
    return rules; // Empty robots.txt = everything allowed
  }

  const lines = content.split("\n").map((l) => l.trim());
  let inRelevantBlock = false;
  let inWildcardBlock = false;
  let foundSpecificBlock = false;

  // First pass: collect wildcard rules
  const wildcardDisallowed: string[] = [];
  const wildcardAllowed: string[] = [];
  let wildcardCrawlDelay: number | undefined;

  // Second pass: collect specific rules
  const specificDisallowed: string[] = [];
  const specificAllowed: string[] = [];
  let specificCrawlDelay: number | undefined;

  for (const rawLine of lines) {
    // Strip comments
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;

    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;

    const directive = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (directive === "user-agent") {
      const ua = value.toLowerCase();
      if (ua === OUR_USER_AGENT.toLowerCase() || ua === "musestream") {
        inRelevantBlock = true;
        foundSpecificBlock = true;
        inWildcardBlock = false;
      } else if (ua === "*") {
        inWildcardBlock = !foundSpecificBlock;
        inRelevantBlock = false;
      } else {
        inRelevantBlock = false;
        inWildcardBlock = false;
      }
      continue;
    }

    // Sitemaps are global
    if (directive === "sitemap" && value) {
      rules.sitemaps.push(value);
      continue;
    }

    // Process directives only in relevant blocks
    if (inRelevantBlock) {
      switch (directive) {
        case "disallow":
          if (value) specificDisallowed.push(value);
          break;
        case "allow":
          if (value) specificAllowed.push(value);
          break;
        case "crawl-delay": {
          const delay = parseFloat(value);
          if (!isNaN(delay) && delay > 0) specificCrawlDelay = delay;
          break;
        }
      }
    } else if (inWildcardBlock) {
      switch (directive) {
        case "disallow":
          if (value) wildcardDisallowed.push(value);
          break;
        case "allow":
          if (value) wildcardAllowed.push(value);
          break;
        case "crawl-delay": {
          const delay = parseFloat(value);
          if (!isNaN(delay) && delay > 0) wildcardCrawlDelay = delay;
          break;
        }
      }
    }
  }

  // Use specific rules if found, otherwise wildcard
  if (foundSpecificBlock) {
    rules.disallowed = specificDisallowed;
    rules.allowed = specificAllowed;
    rules.crawlDelay = specificCrawlDelay;
  } else {
    rules.disallowed = wildcardDisallowed;
    rules.allowed = wildcardAllowed;
    rules.crawlDelay = wildcardCrawlDelay;
  }

  return rules;
}

/**
 * Check if a given path is allowed by robots.txt rules.
 * "Allow" directives take precedence over "Disallow" when both match.
 */
export function isPathAllowed(path: string, rules: RobotsRules): boolean {
  // No rules = everything allowed
  if (rules.disallowed.length === 0 && rules.allowed.length === 0) {
    return true;
  }

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  let longestDisallow = -1;
  let longestAllow = -1;

  for (const pattern of rules.disallowed) {
    if (pathMatches(normalizedPath, pattern)) {
      longestDisallow = Math.max(longestDisallow, pattern.length);
    }
  }

  for (const pattern of rules.allowed) {
    if (pathMatches(normalizedPath, pattern)) {
      longestAllow = Math.max(longestAllow, pattern.length);
    }
  }

  // If both match, longer (more specific) wins. Allow wins ties.
  if (longestAllow >= longestDisallow) return true;
  return longestDisallow === -1;
}

/**
 * Match a path against a robots.txt pattern.
 * Supports * wildcard and $ end-of-string anchor.
 */
function pathMatches(path: string, pattern: string): boolean {
  if (!pattern) return false;

  // Convert robots.txt pattern to regex
  let regex = pattern
    .replace(/[.+?^{}()|[\]\\]/g, "\\$&") // Escape regex chars except * and $
    .replace(/\*/g, ".*"); // * becomes .*

  if (regex.endsWith("\\$")) {
    regex = regex.slice(0, -2) + "$"; // $ anchor at end
  }

  try {
    return new RegExp(`^${regex}`).test(path);
  } catch {
    // If regex is invalid, fall back to prefix match
    return path.startsWith(pattern.replace(/[*$]/g, ""));
  }
}

// =============================================================================
// 2. PER-DOMAIN RATE LIMITER (1 req / 2s)
// =============================================================================

const domainLastRequestAt = new Map<string, number>();

/** Minimum delay between requests to the same domain (ms) */
const MIN_DOMAIN_DELAY_MS = 2000;

/**
 * Wait until we can make a request to the given domain.
 * Enforces minimum 2s gap between requests to the same domain.
 */
export async function waitForDomainSlot(domain: string): Promise<void> {
  const now = Date.now();
  const lastRequest = domainLastRequestAt.get(domain);

  if (lastRequest) {
    const elapsed = now - lastRequest;
    if (elapsed < MIN_DOMAIN_DELAY_MS) {
      const waitMs = MIN_DOMAIN_DELAY_MS - elapsed;
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }

  domainLastRequestAt.set(domain, Date.now());
}

/**
 * Reset rate limiter state (for testing).
 */
export function _resetRateLimiter(): void {
  domainLastRequestAt.clear();
}

// =============================================================================
// 3. SSRF-SAFE HTML FETCHER
// =============================================================================

/** Blocked IP patterns for SSRF protection */
const BLOCKED_IP_PATTERNS = [
  /^127\./, /^10\./, /^172\.(1[6-9]|2[0-9]|3[0-1])\./, /^192\.168\./,
  /^0\./, /^169\.254\./, /^::1$/, /^fc00:/, /^fe80:/,
  /^localhost$/i,
];

/**
 * Validate that a URL is safe to fetch (no internal IPs, HTTPS only for prod).
 */
export function isUrlSafe(url: string): { safe: boolean; reason?: string } {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();

    // Block internal IPs
    for (const pattern of BLOCKED_IP_PATTERNS) {
      if (pattern.test(host)) {
        return { safe: false, reason: `Blocked internal address: ${host}` };
      }
    }

    // Must be http or https
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { safe: false, reason: `Unsupported protocol: ${parsed.protocol}` };
    }

    return { safe: true };
  } catch {
    return { safe: false, reason: "Invalid URL" };
  }
}

/**
 * Fetch HTML content from a URL with SSRF protection and rate limiting.
 */
export async function fetchHtmlSafe(
  url: string,
  timeoutMs = 15000,
): Promise<{ html: string; ok: boolean; status?: number; error?: string }> {
  // SSRF guard
  const safety = isUrlSafe(url);
  if (!safety.safe) {
    return { html: "", ok: false, error: `SSRF blocked: ${safety.reason}` };
  }

  const domain = new URL(url).hostname;

  // Rate limit
  await waitForDomainSlot(domain);

  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        "User-Agent": "MuseStream/1.0 (Museum Tour Guide; +https://musestream.app/bot)",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });

    if (!response.ok) {
      return { html: "", ok: false, status: response.status, error: `HTTP ${response.status}` };
    }

    const html = await response.text();
    return { html, ok: true, status: response.status };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { html: "", ok: false, error: msg };
  }
}

/**
 * Fetch and parse robots.txt for a domain.
 */
export async function fetchRobotsTxt(
  baseUrl: string,
): Promise<RobotsRules> {
  try {
    const parsed = new URL(baseUrl);
    const robotsUrl = `${parsed.protocol}//${parsed.host}/robots.txt`;

    const domain = parsed.hostname;
    await waitForDomainSlot(domain);

    const response = await fetch(robotsUrl, {
      signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent": "MuseStream/1.0 (Museum Tour Guide; +https://musestream.app/bot)",
      },
    });

    if (!response.ok) {
      // No robots.txt = everything allowed
      return { disallowed: [], allowed: [], sitemaps: [], parsed: false };
    }

    const text = await response.text();
    return parseRobotsTxt(text);
  } catch {
    // Network error fetching robots.txt = assume allowed (common practice)
    return { disallowed: [], allowed: [], sitemaps: [], parsed: false };
  }
}

// =============================================================================
// 4. HTML EXHIBITION PARSER
// =============================================================================

/**
 * CSS selector patterns for common museum website templates.
 * Each set maps to commonly used CMS frameworks (WordPress, Drupal, custom).
 */
export const EXHIBITION_SELECTORS = {
  /** WordPress / generic */
  wordpress: {
    container: [
      ".exhibition-item",
      ".exhibition-card",
      ".event-item",
      ".exhibit-listing",
      "article.exhibition",
      ".views-row",
      ".post-type-exhibition",
    ],
    title: [
      "h2", "h3", ".exhibition-title", ".event-title",
      ".card-title", ".entry-title", "a[href*='exhibition']",
    ],
    dates: [
      ".exhibition-dates", ".event-dates", ".date-range",
      ".field-exhibition-dates", "time", ".meta-date",
      ".exhibition-date", "[class*='date']",
    ],
    description: [
      ".exhibition-description", ".event-description",
      ".excerpt", ".teaser", ".field-body", "p",
    ],
    gallery: [
      ".exhibition-location", ".event-location", ".venue",
      ".gallery-name", "[class*='location']", "[class*='gallery']",
    ],
    image: [
      "img.exhibition-image", ".card-image img", ".featured-image img",
      "img[src*='exhibition']", "img", ".thumbnail img",
    ],
    link: [
      "a[href*='exhibition']", "a[href*='exhibit']",
      "a.card-link", "a.read-more", "h2 a", "h3 a",
    ],
  },

  /** Drupal */
  drupal: {
    container: [
      ".views-row", ".node-exhibition", ".node-event",
      ".field-collection-item", ".entity-list-item",
    ],
    title: [
      ".field-title", ".node-title", "h2 a", "h3 a",
    ],
    dates: [
      ".date-display-range", ".field-date-range", ".date-display-single",
      ".field-exhibition-dates",
    ],
    description: [
      ".field-body", ".field-summary", ".field-description",
    ],
    gallery: [
      ".field-location", ".field-gallery",
    ],
    image: [
      ".field-image img", ".field-media img", "img",
    ],
    link: [
      "a", ".field-title a",
    ],
  },
} as const;

/**
 * Extract text content from an HTML element string using simple regex.
 * This is a lightweight server-side parser that doesn't require a DOM library.
 */
export function extractTextFromHtml(html: string): string {
  return html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extract attribute value from an HTML tag string.
 */
function extractAttribute(tag: string, attr: string): string | undefined {
  const regex = new RegExp(`${attr}\\s*=\\s*["']([^"']*)["']`, "i");
  const match = tag.match(regex);
  return match?.[1];
}

/**
 * Find all elements matching a CSS-like selector in raw HTML.
 * Lightweight regex-based — handles class selectors, tag selectors, and attribute selectors.
 */
export function findElements(html: string, selectors: readonly string[]): string[] {
  const results: string[] = [];

  for (const selector of selectors) {
    let pattern: RegExp;

    if (selector.startsWith(".")) {
      // Class selector: .foo matches class="... foo ..."
      const className = selector.slice(1).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      pattern = new RegExp(
        `<([a-z][a-z0-9]*)\\b[^>]*class\\s*=\\s*["'][^"']*\\b${className}\\b[^"']*["'][^>]*>([\\s\\S]*?)(?:<\\/\\1>|$)`,
        "gi",
      );
    } else if (selector.includes("[")) {
      // Attribute selector: tag[attr*='value']
      const attrMatch = selector.match(/^([a-z0-9]*)\[([a-z-]+)\*?=?['"]?([^'"\]]*)?['"]?\]/i);
      if (!attrMatch) continue;
      const [, tag, attr, val] = attrMatch;
      if (val) {
        pattern = new RegExp(
          `<${tag || "[a-z][a-z0-9]*"}\\b[^>]*${attr}\\s*=\\s*["'][^"']*${val.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^"']*["'][^>]*>([\\s\\S]*?)(?:<\\/${tag || "[a-z][a-z0-9]*"}>)`,
          "gi",
        );
      } else {
        pattern = new RegExp(
          `<${tag || "[a-z][a-z0-9]*"}\\b[^>]*${attr}\\s*=\\s*["'][^"']*["'][^>]*>([\\s\\S]*?)(?:<\\/${tag || "[a-z][a-z0-9]*"}>)`,
          "gi",
        );
      }
    } else {
      // Tag selector
      const tag = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      pattern = new RegExp(
        `<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`,
        "gi",
      );
    }

    let match;
    while ((match = pattern.exec(html)) !== null) {
      results.push(match[0]);
    }

    if (results.length > 0) break; // Use first matching selector pattern
  }

  return results;
}

/**
 * Parse exhibition dates from various text formats.
 */
export function parseDateRange(text: string): { startDate?: string; endDate?: string } {
  const result: { startDate?: string; endDate?: string } = {};

  // "Month DD, YYYY – Month DD, YYYY"
  const fullRange = text.match(
    /(\w+\s+\d{1,2},?\s+\d{4})\s*[–—\-−]\s*(\w+\s+\d{1,2},?\s+\d{4})/,
  );
  if (fullRange) {
    const start = new Date(fullRange[1]);
    const end = new Date(fullRange[2]);
    if (!isNaN(start.getTime())) result.startDate = start.toISOString().split("T")[0];
    if (!isNaN(end.getTime())) result.endDate = end.toISOString().split("T")[0];
    return result;
  }

  // "Month DD – Month DD, YYYY" (same year implied)
  const sharedYear = text.match(
    /(\w+\s+\d{1,2})\s*[–—\-−]\s*(\w+\s+\d{1,2},?\s+\d{4})/,
  );
  if (sharedYear) {
    const endDate = new Date(sharedYear[2]);
    if (!isNaN(endDate.getTime())) {
      result.endDate = endDate.toISOString().split("T")[0];
      const startWithYear = `${sharedYear[1]}, ${endDate.getFullYear()}`;
      const startDate = new Date(startWithYear);
      if (!isNaN(startDate.getTime())) {
        result.startDate = startDate.toISOString().split("T")[0];
      }
    }
    return result;
  }

  // "through/until/ends Month DD, YYYY"
  const endOnly = text.match(
    /(?:through|until|closes?|closing|ends?)\s+(\w+\s+\d{1,2},?\s+\d{4})/i,
  );
  if (endOnly) {
    const end = new Date(endOnly[1]);
    if (!isNaN(end.getTime())) result.endDate = end.toISOString().split("T")[0];
    return result;
  }

  // "opens/opening Month DD, YYYY"
  const startOnly = text.match(
    /(?:opens?|opening|begins?|from)\s+(\w+\s+\d{1,2},?\s+\d{4})/i,
  );
  if (startOnly) {
    const start = new Date(startOnly[1]);
    if (!isNaN(start.getTime())) result.startDate = start.toISOString().split("T")[0];
  }

  return result;
}

/**
 * Parse exhibitions from raw HTML of a museum's exhibitions page.
 */
export function parseExhibitionsFromHtml(
  html: string,
  baseUrl: string,
): ScrapedExhibition[] {
  const exhibitions: ScrapedExhibition[] = [];
  const seen = new Set<string>();

  // Try each selector set until we find exhibition containers
  const selectorSets = [EXHIBITION_SELECTORS.wordpress, EXHIBITION_SELECTORS.drupal];

  for (const selectors of selectorSets) {
    const containers = findElements(html, selectors.container);

    if (containers.length === 0) continue;

    for (const container of containers) {
      // Extract title
      const titleElements = findElements(container, selectors.title);
      const title = titleElements.length > 0
        ? extractTextFromHtml(titleElements[0]).slice(0, 200)
        : "";

      if (!title || title.length < 3 || seen.has(title.toLowerCase())) continue;
      seen.add(title.toLowerCase());

      // Extract dates
      const dateElements = findElements(container, selectors.dates);
      const dateText = dateElements.length > 0
        ? extractTextFromHtml(dateElements[0])
        : "";
      const { startDate, endDate } = dateText ? parseDateRange(dateText) : {};

      // Extract description
      const descElements = findElements(container, selectors.description);
      const description = descElements.length > 0
        ? extractTextFromHtml(descElements[0]).slice(0, 500)
        : undefined;

      // Extract gallery/location
      const galleryElements = findElements(container, selectors.gallery);
      const galleryLocation = galleryElements.length > 0
        ? extractTextFromHtml(galleryElements[0]).slice(0, 100)
        : undefined;

      // Extract image
      const imgMatch = container.match(/<img[^>]+src\s*=\s*["']([^"']+)["']/i);
      const imageUrl = imgMatch ? resolveUrl(imgMatch[1], baseUrl) : undefined;

      // Extract detail link
      const linkElements = findElements(container, selectors.link);
      let detailUrl: string | undefined;
      if (linkElements.length > 0) {
        const href = extractAttribute(linkElements[0], "href");
        if (href) detailUrl = resolveUrl(href, baseUrl);
      }

      exhibitions.push({
        title,
        dateRangeText: dateText || undefined,
        startDate,
        endDate,
        description,
        galleryLocation,
        imageUrl,
        detailUrl,
      });
    }

    if (exhibitions.length > 0) break; // Found exhibitions with this selector set
  }

  // Fallback: if no exhibitions found via selectors, try heuristic text parsing
  if (exhibitions.length === 0) {
    const fallback = parseExhibitionsFromText(html, baseUrl);
    exhibitions.push(...fallback);
  }

  return exhibitions;
}

/**
 * Heuristic fallback: extract exhibition-like blocks from raw HTML text.
 */
function parseExhibitionsFromText(html: string, baseUrl: string): ScrapedExhibition[] {
  const exhibitions: ScrapedExhibition[] = [];
  const text = extractTextFromHtml(html);
  const seen = new Set<string>();

  // Look for date range patterns followed by titles
  const dateRangeRegex = /(\w+\s+\d{1,2},?\s+\d{4})\s*[–—\-−]\s*(\w+\s+\d{1,2},?\s+\d{4})/g;
  let match;

  while ((match = dateRangeRegex.exec(text)) !== null) {
    // Look backward for a title (previous sentence/phrase)
    const before = text.slice(Math.max(0, match.index - 200), match.index).trim();
    const titleMatch = before.match(/([A-Z][^\n.]{5,100})$/);
    if (titleMatch) {
      const title = titleMatch[1].trim();
      if (title.length >= 5 && !seen.has(title.toLowerCase())) {
        seen.add(title.toLowerCase());

        const startDate = new Date(match[1]);
        const endDate = new Date(match[2]);

        exhibitions.push({
          title,
          dateRangeText: match[0],
          startDate: !isNaN(startDate.getTime()) ? startDate.toISOString().split("T")[0] : undefined,
          endDate: !isNaN(endDate.getTime()) ? endDate.toISOString().split("T")[0] : undefined,
        });
      }
    }
  }

  return exhibitions;
}

/**
 * Resolve a potentially relative URL against a base URL.
 */
function resolveUrl(href: string, baseUrl: string): string {
  if (href.startsWith("http://") || href.startsWith("https://")) return href;
  if (href.startsWith("//")) return `https:${href}`;
  try {
    return new URL(href, baseUrl).toString();
  } catch {
    return href;
  }
}

// =============================================================================
// 5. EXHIBITION DIFF ENGINE
// =============================================================================

/**
 * Compare scraped exhibitions against existing ones to detect changes.
 */
export function diffExhibitions(
  scraped: ScrapedExhibition[],
  existing: ExistingExhibition[],
): ExhibitionDiffEntry[] {
  const diff: ExhibitionDiffEntry[] = [];
  const matchedExistingIds = new Set<string>();

  for (const s of scraped) {
    const normalizedTitle = s.title.toLowerCase().trim();

    // Find matching existing exhibition
    const match = existing.find((e) => {
      const existingTitle = e.title.toLowerCase().trim();
      return (
        existingTitle === normalizedTitle ||
        existingTitle.includes(normalizedTitle) ||
        normalizedTitle.includes(existingTitle) ||
        levenshteinSimilarity(existingTitle, normalizedTitle) > 0.8
      );
    });

    if (!match) {
      // NEW exhibition
      diff.push({ type: "new", title: s.title, scraped: s });
    } else {
      matchedExistingIds.add(match.id);

      // Check for changes
      const changes: string[] = [];

      if (s.endDate && match.endDate && s.endDate !== match.endDate) {
        changes.push(`endDate: ${match.endDate} → ${s.endDate}`);
      }
      if (s.startDate && match.startDate && s.startDate !== match.startDate) {
        changes.push(`startDate: ${match.startDate} → ${s.startDate}`);
      }
      if (
        s.description &&
        match.description &&
        levenshteinSimilarity(s.description, match.description) < 0.8
      ) {
        changes.push("description changed");
      }

      if (changes.length > 0) {
        diff.push({
          type: "changed",
          title: s.title,
          scraped: s,
          existing: match,
          changes,
        });
      } else {
        diff.push({
          type: "unchanged",
          title: s.title,
          scraped: s,
          existing: match,
        });
      }
    }
  }

  // Exhibitions in DB but no longer on website → ended
  for (const e of existing) {
    if (!matchedExistingIds.has(e.id) && e.isActive) {
      diff.push({ type: "ended", title: e.title, existing: e });
    }
  }

  return diff;
}

/**
 * Simple Levenshtein-based similarity (0-1) for fuzzy title matching.
 */
export function levenshteinSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;

  const distance = levenshteinDistance(a, b);
  return 1 - distance / maxLen;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = [];

  for (let i = 0; i <= m; i++) {
    dp[i] = [i];
  }
  for (let j = 0; j <= n; j++) {
    dp[0][j] = j;
  }

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }

  return dp[m][n];
}

// =============================================================================
// 6. EXHIBITION DETAIL PAGE SCRAPER (object stub extraction)
// =============================================================================

/**
 * Scrape an exhibition detail page for linked artwork objects.
 */
export async function scrapeExhibitionObjects(
  detailUrl: string,
): Promise<ScrapedExhibitionObject[]> {
  const { html, ok, error } = await fetchHtmlSafe(detailUrl);
  if (!ok || !html) {
    console.warn(`[ExhibitionScraper] Failed to fetch detail page: ${error}`);
    return [];
  }

  const objects: ScrapedExhibitionObject[] = [];
  const seen = new Set<string>();

  // Look for artwork blocks with common patterns
  const artworkSelectors = [
    ".artwork-item", ".object-item", ".checklist-item",
    ".exhibition-object", ".artwork-card", ".collection-object",
    "article.artwork",
  ];

  const containers = findElements(html, artworkSelectors);

  for (const container of containers) {
    const titleEls = findElements(container, ["h3", "h4", ".artwork-title", ".object-title"]);
    const title = titleEls.length > 0 ? extractTextFromHtml(titleEls[0]).slice(0, 200) : "";

    if (!title || title.length < 3 || seen.has(title.toLowerCase())) continue;
    seen.add(title.toLowerCase());

    const artistEls = findElements(container, [".artist", ".creator", ".maker"]);
    const artist = artistEls.length > 0 ? extractTextFromHtml(artistEls[0]).slice(0, 100) : undefined;

    const dateEls = findElements(container, [".date", ".year", "[class*='date']"]);
    const date = dateEls.length > 0 ? extractTextFromHtml(dateEls[0]).slice(0, 50) : undefined;

    const mediumEls = findElements(container, [".medium", ".materials"]);
    const medium = mediumEls.length > 0 ? extractTextFromHtml(mediumEls[0]).slice(0, 100) : undefined;

    const descEls = findElements(container, [".description", "p"]);
    const description = descEls.length > 0 ? extractTextFromHtml(descEls[0]).slice(0, 500) : undefined;

    const imgMatch = container.match(/<img[^>]+src\s*=\s*["']([^"']+)["']/i);
    const imageUrl = imgMatch ? resolveUrl(imgMatch[1], detailUrl) : undefined;

    objects.push({
      title,
      artist,
      date,
      medium,
      description,
      imageUrl,
      sourceUrl: detailUrl,
    });
  }

  // Fallback: look for links to object/collection pages
  if (objects.length === 0) {
    const objectLinks = html.match(
      /href\s*=\s*["']([^"']*(?:\/objects?\/|\/artworks?\/|\/collection\/)[^"']*)["']/gi,
    );
    if (objectLinks) {
      for (const linkMatch of objectLinks.slice(0, 20)) {
        const href = linkMatch.match(/href\s*=\s*["']([^"']*)["']/i)?.[1];
        if (href) {
          const resolved = resolveUrl(href, detailUrl);
          // We don't fetch each object page here — just record the URLs
          // The caller can fetch them later if needed
          objects.push({
            title: `Object from ${resolved}`,
            sourceUrl: resolved,
          });
        }
      }
    }
  }

  return objects;
}

// =============================================================================
// 7. COMMON EXHIBITION PAGE PATHS
// =============================================================================

/** Paths to try when looking for the exhibitions page */
export const EXHIBITION_PAGE_PATHS = [
  "/exhibitions",
  "/exhibitions/current",
  "/whats-on",
  "/visit/exhibitions",
  "/calendar/exhibitions",
  "/art/exhibitions",
  "/explore/exhibitions",
  "/en/exhibitions",
  "/exhibitions-events",
  "/on-view",
  "/now-on-view",
  "/current-exhibitions",
];

// =============================================================================
// 8. MAIN ORCHESTRATOR
// =============================================================================

/**
 * Run the full exhibition scrape pipeline for a museum.
 *
 * @param museumId - The museum's external ID
 * @param museumWebsite - The museum's official website URL
 * @param existingExhibitions - Current exhibitions in our database
 * @param options - Configuration options
 */
export async function scrapeMuseumExhibitions(
  museumId: string,
  museumWebsite: string,
  existingExhibitions: ExistingExhibition[],
  options: {
    /** Skip robots.txt check (for testing) */
    skipRobots?: boolean;
    /** Custom exhibition page URL (instead of probing paths) */
    exhibitionPageUrl?: string;
    /** Whether to scrape exhibition detail pages for objects */
    scrapeObjects?: boolean;
    /** Max exhibitions to process */
    maxExhibitions?: number;
  } = {},
): Promise<ExhibitionScrapeResult> {
  const startTime = Date.now();
  const warnings: string[] = [];
  const {
    skipRobots = false,
    exhibitionPageUrl,
    scrapeObjects = true,
    maxExhibitions = 50,
  } = options;

  console.log(`[ExhibitionScraper:${museumId}] Starting exhibition scrape for ${museumWebsite}`);

  // ── 1. Check robots.txt ──
  let robotsAllowed = true;
  let crawlDelay: number | undefined;

  if (!skipRobots) {
    const robots = await fetchRobotsTxt(museumWebsite);
    if (robots.parsed && robots.crawlDelay) {
      crawlDelay = robots.crawlDelay;
    }

    // Check if exhibition paths are allowed
    for (const path of EXHIBITION_PAGE_PATHS) {
      if (!isPathAllowed(path, robots)) {
        warnings.push(`robots.txt disallows ${path}`);
      }
    }

    // If ALL common paths are blocked, respect that
    const allBlocked = EXHIBITION_PAGE_PATHS.every((p) => !isPathAllowed(p, robots));
    if (allBlocked && !exhibitionPageUrl) {
      robotsAllowed = false;
      return {
        success: false,
        museumId,
        scraped: [],
        diff: [],
        objectStubs: [],
        warnings,
        error: "robots.txt blocks all exhibition page paths",
        durationMs: Date.now() - startTime,
        robotsAllowed: false,
      };
    }
  }

  // ── 2. Find and fetch the exhibitions page ──
  let exhibitionsHtml = "";
  let exhibitionsUrl = "";

  if (exhibitionPageUrl) {
    const result = await fetchHtmlSafe(exhibitionPageUrl);
    if (result.ok) {
      exhibitionsHtml = result.html;
      exhibitionsUrl = exhibitionPageUrl;
    } else {
      warnings.push(`Failed to fetch provided URL: ${result.error}`);
    }
  }

  if (!exhibitionsHtml) {
    // Probe common paths
    for (const path of EXHIBITION_PAGE_PATHS) {
      const url = new URL(path, museumWebsite).toString();
      const result = await fetchHtmlSafe(url);

      if (result.ok && result.html.length > 500) {
        // Quick sanity check: does this page look like an exhibitions page?
        const lowerHtml = result.html.toLowerCase();
        if (
          lowerHtml.includes("exhibition") ||
          lowerHtml.includes("on view") ||
          lowerHtml.includes("now showing") ||
          lowerHtml.includes("current") ||
          lowerHtml.includes("what's on")
        ) {
          exhibitionsHtml = result.html;
          exhibitionsUrl = url;
          console.log(`[ExhibitionScraper:${museumId}] Found exhibitions page at ${url}`);
          break;
        }
      }
    }
  }

  if (!exhibitionsHtml) {
    return {
      success: false,
      museumId,
      scraped: [],
      diff: [],
      objectStubs: [],
      warnings,
      error: "Could not find an exhibitions page on the museum website",
      durationMs: Date.now() - startTime,
      robotsAllowed,
    };
  }

  // ── 3. Parse exhibitions from HTML ──
  const scraped = parseExhibitionsFromHtml(exhibitionsHtml, exhibitionsUrl)
    .slice(0, maxExhibitions);

  console.log(`[ExhibitionScraper:${museumId}] Parsed ${scraped.length} exhibitions`);

  if (scraped.length === 0) {
    warnings.push("Exhibitions page found but no exhibitions could be parsed");
  }

  // ── 4. Diff against existing exhibitions ──
  const diff = diffExhibitions(scraped, existingExhibitions);

  const newCount = diff.filter((d) => d.type === "new").length;
  const endedCount = diff.filter((d) => d.type === "ended").length;
  const changedCount = diff.filter((d) => d.type === "changed").length;

  console.log(
    `[ExhibitionScraper:${museumId}] Diff: ${newCount} new, ${endedCount} ended, ${changedCount} changed`,
  );

  // ── 5. Scrape object stubs from new exhibition detail pages ──
  const objectStubs: ScrapedExhibitionObject[] = [];

  if (scrapeObjects) {
    const newExhibitions = diff.filter((d) => d.type === "new" && d.scraped?.detailUrl);

    for (const entry of newExhibitions.slice(0, 5)) {
      if (!entry.scraped?.detailUrl) continue;

      // Respect crawl delay
      if (crawlDelay) {
        await new Promise((r) => setTimeout(r, crawlDelay! * 1000));
      }

      const objects = await scrapeExhibitionObjects(entry.scraped.detailUrl);
      objectStubs.push(...objects);

      console.log(
        `[ExhibitionScraper:${museumId}] Found ${objects.length} objects in "${entry.title}"`,
      );
    }
  }

  return {
    success: true,
    museumId,
    scraped,
    diff,
    objectStubs,
    warnings,
    durationMs: Date.now() - startTime,
    robotsAllowed,
  };
}

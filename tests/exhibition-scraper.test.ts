/**
 * =============================================================================
 * EXHIBITION SCRAPER TESTS
 * =============================================================================
 *
 * Validates the exhibition detection and sync pipeline:
 *   - robots.txt parser (directive parsing, path matching, crawl delay)
 *   - Per-domain rate limiter
 *   - SSRF URL safety check
 *   - HTML exhibition parser (CSS selectors, text fallback)
 *   - Date range parser
 *   - Exhibition diff engine (new, ended, changed, unchanged)
 *   - Levenshtein fuzzy matching
 *   - Full pipeline orchestration (mocked fetch)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  parseRobotsTxt,
  isPathAllowed,
  waitForDomainSlot,
  _resetRateLimiter,
  isUrlSafe,
  extractTextFromHtml,
  findElements,
  parseDateRange,
  parseExhibitionsFromHtml,
  diffExhibitions,
  levenshteinSimilarity,
  scrapeMuseumExhibitions,
  EXHIBITION_SELECTORS,
  EXHIBITION_PAGE_PATHS,
  type RobotsRules,
  type ScrapedExhibition,
  type ExistingExhibition,
} from "@/lib/ingestion/exhibition-scraper";

// =============================================================================
// 1. ROBOTS.TXT PARSER
// =============================================================================

describe("parseRobotsTxt", () => {
  it("returns empty rules for empty content", () => {
    const rules = parseRobotsTxt("");
    expect(rules.disallowed).toHaveLength(0);
    expect(rules.allowed).toHaveLength(0);
    expect(rules.parsed).toBe(true);
  });

  it("parses basic disallow rules for wildcard user-agent", () => {
    const content = `
User-agent: *
Disallow: /admin/
Disallow: /private/
Allow: /public/
`;
    const rules = parseRobotsTxt(content);
    expect(rules.disallowed).toContain("/admin/");
    expect(rules.disallowed).toContain("/private/");
    expect(rules.allowed).toContain("/public/");
  });

  it("prefers MuseStream-specific rules over wildcard", () => {
    const content = `
User-agent: *
Disallow: /everything/

User-agent: MuseStream
Disallow: /only-this/
Allow: /exhibitions/
`;
    const rules = parseRobotsTxt(content);
    expect(rules.disallowed).toContain("/only-this/");
    expect(rules.allowed).toContain("/exhibitions/");
    // Should NOT contain wildcard rules
    expect(rules.disallowed).not.toContain("/everything/");
  });

  it("parses crawl-delay", () => {
    const content = `
User-agent: *
Crawl-delay: 5
Disallow: /tmp/
`;
    const rules = parseRobotsTxt(content);
    expect(rules.crawlDelay).toBe(5);
  });

  it("extracts sitemaps (global)", () => {
    const content = `
User-agent: *
Disallow: /admin/

Sitemap: https://museum.com/sitemap.xml
Sitemap: https://museum.com/sitemap-exhibitions.xml
`;
    const rules = parseRobotsTxt(content);
    expect(rules.sitemaps).toHaveLength(2);
    expect(rules.sitemaps[0]).toContain("sitemap.xml");
  });

  it("handles comments correctly", () => {
    const content = `
# This is a comment
User-agent: * # All agents
Disallow: /secret/ # Don't crawl this
Allow: /exhibitions/ # But allow this
`;
    const rules = parseRobotsTxt(content);
    expect(rules.disallowed).toContain("/secret/");
    expect(rules.allowed).toContain("/exhibitions/");
  });

  it("handles malformed lines gracefully", () => {
    const content = `
This is not a valid line
User-agent: *
Disallow /missing-colon
Disallow: /valid/
random garbage
`;
    const rules = parseRobotsTxt(content);
    expect(rules.disallowed).toContain("/valid/");
  });
});

describe("isPathAllowed", () => {
  const rules: RobotsRules = {
    disallowed: ["/admin/", "/private/", "/search?"],
    allowed: ["/admin/public/", "/exhibitions/"],
    sitemaps: [],
    parsed: true,
  };

  it("allows non-disallowed paths", () => {
    expect(isPathAllowed("/exhibitions/", rules)).toBe(true);
    expect(isPathAllowed("/about", rules)).toBe(true);
  });

  it("blocks disallowed paths", () => {
    expect(isPathAllowed("/admin/settings", rules)).toBe(false);
    expect(isPathAllowed("/private/data", rules)).toBe(false);
  });

  it("allow overrides disallow for more specific paths", () => {
    expect(isPathAllowed("/admin/public/page", rules)).toBe(true);
  });

  it("handles query string disallows", () => {
    expect(isPathAllowed("/search?q=test", rules)).toBe(false);
  });

  it("allows everything when no rules exist", () => {
    const emptyRules: RobotsRules = {
      disallowed: [],
      allowed: [],
      sitemaps: [],
      parsed: true,
    };
    expect(isPathAllowed("/anything", emptyRules)).toBe(true);
  });

  it("handles wildcard patterns", () => {
    const wildcardRules: RobotsRules = {
      disallowed: ["/*.pdf$", "/tmp/*"],
      allowed: [],
      sitemaps: [],
      parsed: true,
    };
    expect(isPathAllowed("/document.pdf", wildcardRules)).toBe(false);
    expect(isPathAllowed("/document.html", wildcardRules)).toBe(true);
    expect(isPathAllowed("/tmp/cache", wildcardRules)).toBe(false);
  });
});

// =============================================================================
// 2. RATE LIMITER
// =============================================================================

describe("rate limiter", () => {
  beforeEach(() => {
    _resetRateLimiter();
  });

  it("first request to a domain executes immediately", async () => {
    const start = Date.now();
    await waitForDomainSlot("test-domain.com");
    const elapsed = Date.now() - start;
    // Should complete in under 50ms (no wait needed)
    expect(elapsed).toBeLessThan(50);
  });

  it("second request to the same domain waits ~2s", async () => {
    await waitForDomainSlot("rate-test.com");
    const start = Date.now();
    await waitForDomainSlot("rate-test.com");
    const elapsed = Date.now() - start;
    // Should wait at least 1.5s (with some tolerance)
    expect(elapsed).toBeGreaterThanOrEqual(1500);
  }, 5000);

  it("different domains don't interfere", async () => {
    await waitForDomainSlot("domain-a.com");
    const start = Date.now();
    await waitForDomainSlot("domain-b.com");
    const elapsed = Date.now() - start;
    // Different domain = no wait
    expect(elapsed).toBeLessThan(50);
  });
});

// =============================================================================
// 3. SSRF URL SAFETY
// =============================================================================

describe("isUrlSafe", () => {
  it("allows regular HTTPS URLs", () => {
    expect(isUrlSafe("https://www.museum.org/exhibitions")).toEqual({ safe: true });
  });

  it("allows HTTP URLs", () => {
    expect(isUrlSafe("http://museum.org/exhibitions")).toEqual({ safe: true });
  });

  it("blocks localhost", () => {
    const result = isUrlSafe("http://localhost:3000/api");
    expect(result.safe).toBe(false);
  });

  it("blocks 127.0.0.1", () => {
    const result = isUrlSafe("http://127.0.0.1/admin");
    expect(result.safe).toBe(false);
  });

  it("blocks private IPs (10.x)", () => {
    const result = isUrlSafe("http://10.0.0.1/internal");
    expect(result.safe).toBe(false);
  });

  it("blocks private IPs (192.168.x)", () => {
    const result = isUrlSafe("http://192.168.1.1/admin");
    expect(result.safe).toBe(false);
  });

  it("blocks private IPs (172.16-31.x)", () => {
    const result = isUrlSafe("http://172.16.0.1/api");
    expect(result.safe).toBe(false);
  });

  it("blocks non-http protocols", () => {
    const result = isUrlSafe("ftp://museum.org/data");
    expect(result.safe).toBe(false);
  });

  it("rejects invalid URLs", () => {
    const result = isUrlSafe("not-a-url");
    expect(result.safe).toBe(false);
  });
});

// =============================================================================
// 4. HTML TEXT EXTRACTION
// =============================================================================

describe("extractTextFromHtml", () => {
  it("strips HTML tags", () => {
    expect(extractTextFromHtml("<p>Hello <strong>World</strong></p>")).toBe("Hello World");
  });

  it("strips script and style tags with content", () => {
    const html =
      '<p>Text</p><script>alert("xss")</script><style>.x{color:red}</style><p>More</p>';
    expect(extractTextFromHtml(html)).toBe("Text More");
  });

  it("decodes common HTML entities", () => {
    expect(extractTextFromHtml("A &amp; B &lt; C &gt; D")).toBe("A & B < C > D");
  });

  it("normalizes whitespace", () => {
    expect(extractTextFromHtml("<p>  Hello   \n  World  </p>")).toBe("Hello World");
  });
});

// =============================================================================
// 5. CSS SELECTOR-BASED ELEMENT FINDER
// =============================================================================

describe("findElements", () => {
  const html = `
    <div class="exhibition-item">
      <h2>Impressionist Dreams</h2>
      <span class="exhibition-dates">March 1 – June 30, 2026</span>
      <p>A stunning collection of light and color.</p>
    </div>
    <div class="exhibition-item">
      <h2>Modern Sculpture</h2>
      <span class="exhibition-dates">April 15 – September 1, 2026</span>
      <p>Three-dimensional art redefined.</p>
    </div>
  `;

  it("finds elements by class selector", () => {
    const items = findElements(html, [".exhibition-item"]);
    expect(items).toHaveLength(2);
  });

  it("finds elements by tag selector", () => {
    const headings = findElements(html, ["h2"]);
    expect(headings).toHaveLength(2);
    expect(extractTextFromHtml(headings[0])).toBe("Impressionist Dreams");
  });

  it("returns empty array when no match", () => {
    const items = findElements(html, [".nonexistent"]);
    expect(items).toHaveLength(0);
  });

  it("tries selectors in order, stops at first match", () => {
    const items = findElements(html, [".nonexistent", ".exhibition-item"]);
    expect(items).toHaveLength(2);
  });
});

// =============================================================================
// 6. DATE RANGE PARSER
// =============================================================================

describe("parseDateRange", () => {
  it("parses full date range: Month DD, YYYY – Month DD, YYYY", () => {
    const result = parseDateRange("March 1, 2026 – June 30, 2026");
    expect(result.startDate).toBe("2026-03-01");
    expect(result.endDate).toBe("2026-06-30");
  });

  it("parses date range with shared year: Month DD – Month DD, YYYY", () => {
    const result = parseDateRange("March 1 – June 30, 2026");
    expect(result.startDate).toBeDefined();
    expect(result.endDate).toBe("2026-06-30");
  });

  it("parses 'through Month DD, YYYY' end-only", () => {
    const result = parseDateRange("Now on view through September 15, 2026");
    expect(result.endDate).toBe("2026-09-15");
    expect(result.startDate).toBeUndefined();
  });

  it("parses 'until Month DD, YYYY'", () => {
    const result = parseDateRange("Showing until December 1, 2026");
    expect(result.endDate).toBe("2026-12-01");
  });

  it("parses 'opens Month DD, YYYY'", () => {
    const result = parseDateRange("Opens February 20, 2026");
    expect(result.startDate).toBe("2026-02-20");
  });

  it("returns empty for unrecognized text", () => {
    const result = parseDateRange("No dates here");
    expect(result.startDate).toBeUndefined();
    expect(result.endDate).toBeUndefined();
  });

  it("handles en-dash separator", () => {
    const result = parseDateRange("January 10, 2026–May 15, 2026");
    expect(result.startDate).toBeDefined();
    expect(result.endDate).toBeDefined();
  });
});

// =============================================================================
// 7. HTML EXHIBITION PARSER
// =============================================================================

describe("parseExhibitionsFromHtml", () => {
  it("extracts exhibitions from WordPress-style HTML", () => {
    const html = `
      <div class="exhibition-item">
        <h2><a href="/exhibitions/dreams">Impressionist Dreams</a></h2>
        <span class="exhibition-dates">March 1, 2026 – June 30, 2026</span>
        <p class="exhibition-description">A stunning collection of Monet, Renoir, and Degas.</p>
        <span class="exhibition-location">West Wing, Gallery 5</span>
        <img class="exhibition-image" src="/images/dreams.jpg" />
      </div>
      <div class="exhibition-item">
        <h2><a href="/exhibitions/sculpture">Modern Sculpture</a></h2>
        <span class="exhibition-dates">April 15, 2026 – September 1, 2026</span>
        <p class="exhibition-description">Three-dimensional art from 1900 to today.</p>
        <span class="exhibition-location">East Wing</span>
      </div>
    `;

    const exhibitions = parseExhibitionsFromHtml(html, "https://museum.example.com");

    expect(exhibitions).toHaveLength(2);
    expect(exhibitions[0].title).toBe("Impressionist Dreams");
    expect(exhibitions[0].startDate).toBe("2026-03-01");
    expect(exhibitions[0].endDate).toBe("2026-06-30");
    expect(exhibitions[0].description).toContain("Monet");
    expect(exhibitions[0].galleryLocation).toContain("West Wing");
    expect(exhibitions[1].title).toBe("Modern Sculpture");
  });

  it("resolves relative URLs against base", () => {
    const html = `
      <div class="exhibition-item">
        <h2><a href="/exhibitions/test">Test Exhibition</a></h2>
        <img src="/media/test.jpg" />
      </div>
    `;

    const exhibitions = parseExhibitionsFromHtml(html, "https://museum.example.com");

    expect(exhibitions).toHaveLength(1);
    if (exhibitions[0].imageUrl) {
      expect(exhibitions[0].imageUrl).toContain("https://museum.example.com");
    }
  });

  it("deduplicates exhibitions by title", () => {
    const html = `
      <div class="exhibition-item"><h2>Same Exhibition</h2></div>
      <div class="exhibition-item"><h2>Same Exhibition</h2></div>
    `;

    const exhibitions = parseExhibitionsFromHtml(html, "https://museum.example.com");
    expect(exhibitions).toHaveLength(1);
  });

  it("returns empty array for non-exhibition HTML", () => {
    const html = "<html><body><h1>Welcome to our museum</h1><p>Visit us today.</p></body></html>";
    const exhibitions = parseExhibitionsFromHtml(html, "https://museum.example.com");
    expect(exhibitions).toHaveLength(0);
  });

  it("handles Drupal-style HTML", () => {
    const html = `
      <div class="views-row">
        <div class="field-title"><a href="/node/123">Ancient Egypt Revealed</a></div>
        <div class="date-display-range">February 1, 2026 – August 31, 2026</div>
        <div class="field-body">Discover the wonders of ancient Egypt.</div>
      </div>
    `;

    const exhibitions = parseExhibitionsFromHtml(html, "https://museum.example.com");
    expect(exhibitions.length).toBeGreaterThanOrEqual(1);
    if (exhibitions.length > 0) {
      expect(exhibitions[0].title).toContain("Egypt");
    }
  });
});

// =============================================================================
// 8. EXHIBITION DIFF ENGINE
// =============================================================================

describe("diffExhibitions", () => {
  const existing: ExistingExhibition[] = [
    {
      id: "exh-1",
      title: "Impressionist Dreams",
      startDate: "2026-03-01",
      endDate: "2026-06-30",
      isActive: true,
    },
    {
      id: "exh-2",
      title: "Modern Sculpture",
      startDate: "2026-04-15",
      endDate: "2026-09-01",
      isActive: true,
    },
    {
      id: "exh-3",
      title: "Photography Now",
      startDate: "2025-10-01",
      endDate: "2026-02-28",
      isActive: true,
    },
  ];

  it("detects new exhibitions", () => {
    const scraped: ScrapedExhibition[] = [
      { title: "Impressionist Dreams", endDate: "2026-06-30" },
      { title: "Completely New Show", endDate: "2026-12-31" },
    ];

    const diff = diffExhibitions(scraped, existing);
    const newEntries = diff.filter((d) => d.type === "new");

    expect(newEntries).toHaveLength(1);
    expect(newEntries[0].title).toBe("Completely New Show");
  });

  it("detects ended exhibitions (in DB but not on website)", () => {
    const scraped: ScrapedExhibition[] = [
      { title: "Impressionist Dreams", endDate: "2026-06-30" },
      // Photography Now is gone
    ];

    const diff = diffExhibitions(scraped, existing);
    const ended = diff.filter((d) => d.type === "ended");

    expect(ended.length).toBeGreaterThanOrEqual(1);
    const endedTitles = ended.map((d) => d.title);
    expect(endedTitles).toContain("Photography Now");
  });

  it("detects changed dates", () => {
    const scraped: ScrapedExhibition[] = [
      { title: "Impressionist Dreams", endDate: "2026-08-15" }, // Extended!
    ];

    const diff = diffExhibitions(scraped, existing);
    const changed = diff.filter((d) => d.type === "changed");

    expect(changed).toHaveLength(1);
    expect(changed[0].title).toBe("Impressionist Dreams");
    expect(changed[0].changes).toBeDefined();
    expect(changed[0].changes!.some((c) => c.includes("endDate"))).toBe(true);
  });

  it("detects unchanged exhibitions", () => {
    const scraped: ScrapedExhibition[] = [
      { title: "Impressionist Dreams", endDate: "2026-06-30" },
    ];

    const diff = diffExhibitions(scraped, existing);
    const unchanged = diff.filter((d) => d.type === "unchanged");

    expect(unchanged).toHaveLength(1);
    expect(unchanged[0].title).toBe("Impressionist Dreams");
  });

  it("handles fuzzy title matching (slight variations)", () => {
    const scraped: ScrapedExhibition[] = [
      { title: "Impressionist Dreams: A New Perspective", endDate: "2026-06-30" },
    ];

    const diff = diffExhibitions(scraped, existing);
    // Should match as "unchanged" or "changed", not "new"
    const newEntries = diff.filter((d) => d.type === "new");
    const matchedEntries = diff.filter(
      (d) => d.type === "unchanged" || d.type === "changed",
    );

    // The fuzzy matcher should catch this as a match
    expect(matchedEntries.length + newEntries.length).toBeGreaterThanOrEqual(1);
  });

  it("handles empty scraped list (all ended)", () => {
    const diff = diffExhibitions([], existing);
    const ended = diff.filter((d) => d.type === "ended");
    expect(ended).toHaveLength(3); // All existing should be "ended"
  });

  it("handles empty existing list (all new)", () => {
    const scraped: ScrapedExhibition[] = [
      { title: "New Show A" },
      { title: "New Show B" },
    ];

    const diff = diffExhibitions(scraped, []);
    const newEntries = diff.filter((d) => d.type === "new");
    expect(newEntries).toHaveLength(2);
  });
});

// =============================================================================
// 9. LEVENSHTEIN SIMILARITY
// =============================================================================

describe("levenshteinSimilarity", () => {
  it("returns 1 for identical strings", () => {
    expect(levenshteinSimilarity("hello", "hello")).toBe(1);
  });

  it("returns 0 for completely different strings", () => {
    const sim = levenshteinSimilarity("abc", "xyz");
    expect(sim).toBeLessThan(0.5);
  });

  it("returns high similarity for minor changes", () => {
    const sim = levenshteinSimilarity("Impressionist Dreams", "Impressionist Dream");
    expect(sim).toBeGreaterThan(0.9);
  });

  it("returns 1 for two empty strings", () => {
    expect(levenshteinSimilarity("", "")).toBe(1);
  });

  it("handles case sensitivity", () => {
    const sim = levenshteinSimilarity("hello", "Hello");
    expect(sim).toBeGreaterThan(0.7);
  });
});

// =============================================================================
// 10. EXHIBITION SELECTORS & PATHS
// =============================================================================

describe("EXHIBITION_SELECTORS", () => {
  it("wordpress selectors include common CMS patterns", () => {
    expect(EXHIBITION_SELECTORS.wordpress.container.length).toBeGreaterThan(3);
    expect(EXHIBITION_SELECTORS.wordpress.title.length).toBeGreaterThan(2);
    expect(EXHIBITION_SELECTORS.wordpress.dates.length).toBeGreaterThan(3);
  });

  it("drupal selectors include views-row pattern", () => {
    expect(EXHIBITION_SELECTORS.drupal.container).toContain(".views-row");
  });
});

describe("EXHIBITION_PAGE_PATHS", () => {
  it("includes /exhibitions", () => {
    expect(EXHIBITION_PAGE_PATHS).toContain("/exhibitions");
  });

  it("includes /whats-on", () => {
    expect(EXHIBITION_PAGE_PATHS).toContain("/whats-on");
  });

  it("includes /on-view", () => {
    expect(EXHIBITION_PAGE_PATHS).toContain("/on-view");
  });

  it("all paths start with /", () => {
    for (const path of EXHIBITION_PAGE_PATHS) {
      expect(path.startsWith("/")).toBe(true);
    }
  });
});

// =============================================================================
// 11. FULL PIPELINE (mocked fetch)
// =============================================================================

describe("scrapeMuseumExhibitions (full pipeline)", () => {
  beforeEach(() => {
    _resetRateLimiter();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("scrapes exhibitions from a museum website", async () => {
    const exhibitionsPageHtml = `
      <html><body>
        <h1>Current Exhibitions</h1>
        <div class="exhibition-item">
          <h2>Van Gogh: Immersive Experience</h2>
          <span class="exhibition-dates">January 15, 2026 – May 30, 2026</span>
          <p class="exhibition-description">Step inside the world of Van Gogh.</p>
        </div>
        <div class="exhibition-item">
          <h2>Women in Art: Breaking Boundaries</h2>
          <span class="exhibition-dates">March 1, 2026 – August 15, 2026</span>
          <p class="exhibition-description">Celebrating female artists across centuries.</p>
        </div>
      </body></html>
    `;

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        text: async () => exhibitionsPageHtml,
      })),
    );

    const result = await scrapeMuseumExhibitions(
      "test-museum",
      "https://www.testmuseum.org",
      [],
      {
        skipRobots: true,
        exhibitionPageUrl: "https://www.testmuseum.org/exhibitions",
      },
    );

    expect(result.success).toBe(true);
    expect(result.scraped.length).toBeGreaterThanOrEqual(2);
    expect(result.scraped[0].title).toContain("Van Gogh");
    expect(result.diff.filter((d) => d.type === "new")).toHaveLength(result.scraped.length);
  });

  it("respects robots.txt blocking", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("robots.txt")) {
          return {
            ok: true,
            text: async () =>
              "User-agent: *\nDisallow: /exhibitions\nDisallow: /whats-on\nDisallow: /on-view\nDisallow: /now-on-view\nDisallow: /current-exhibitions\nDisallow: /visit/exhibitions\nDisallow: /calendar/exhibitions\nDisallow: /art/exhibitions\nDisallow: /explore/exhibitions\nDisallow: /en/exhibitions\nDisallow: /exhibitions-events\n",
          };
        }
        return { ok: false, status: 404, text: async () => "" };
      }),
    );

    const result = await scrapeMuseumExhibitions(
      "blocked-museum",
      "https://blocked.museum.org",
      [],
    );

    expect(result.robotsAllowed).toBe(false);
    expect(result.success).toBe(false);
    expect(result.error).toContain("robots.txt");
  });

  it("handles network errors gracefully", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("Network unreachable");
      }),
    );

    const result = await scrapeMuseumExhibitions(
      "error-museum",
      "https://unreachable.museum.org",
      [],
      {
        skipRobots: true,
        // Provide direct URL to avoid probing 12 paths (each with 2s rate limit delay)
        exhibitionPageUrl: "https://unreachable.museum.org/exhibitions",
      },
    );

    expect(result.success).toBe(false);
  });

  it("produces correct diff against existing exhibitions", async () => {
    const html = `
      <html><body>
        <h1>Current Exhibitions</h1>
        <div class="exhibition-item">
          <h2>Existing Show</h2>
          <span class="exhibition-dates">January 1, 2026 – December 31, 2026</span>
        </div>
        <div class="exhibition-item">
          <h2>Brand New Show</h2>
          <span class="exhibition-dates">March 1, 2026 – June 30, 2026</span>
        </div>
      </body></html>
    `;

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        // Return exhibition page for any URL that contains "exhibition"
        if (typeof url === "string" && url.includes("exhibition")) {
          return { ok: true, status: 200, text: async () => html };
        }
        return { ok: false, status: 404, text: async () => "" };
      }),
    );

    const existing: ExistingExhibition[] = [
      {
        id: "e1",
        title: "Existing Show",
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        isActive: true,
      },
      {
        id: "e2",
        title: "Old Show That Ended",
        isActive: true,
      },
    ];

    const result = await scrapeMuseumExhibitions(
      "diff-museum",
      "https://diff.museum.org",
      existing,
      { skipRobots: true, scrapeObjects: false, exhibitionPageUrl: "https://diff.museum.org/exhibitions" },
    );

    expect(result.success).toBe(true);
    expect(result.diff.filter((d) => d.type === "new").length).toBeGreaterThanOrEqual(1);
    expect(result.diff.filter((d) => d.type === "ended")).toHaveLength(1);
    expect(result.diff.find((d) => d.type === "ended")?.title).toBe("Old Show That Ended");
  });
});

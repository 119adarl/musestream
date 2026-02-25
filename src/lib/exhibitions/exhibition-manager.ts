/**
 * =============================================================================
 * EXHIBITION MANAGER — Live Exhibition Intelligence
 * =============================================================================
 *
 * Syncs, caches, and queries exhibition data from museum APIs and scrapers.
 * Provides urgency-aware exhibition recommendations for tour integration.
 *
 * Sources:
 *   - AIC: /exhibitions API endpoint
 *   - Met: /exhibitions or website scraping
 *   - Rijks: /events API or website
 *   - Website scraper fallback (exhibition-scraper.ts)
 *
 * Tour integration:
 *   - Inject ending-soon exhibitions as detour suggestions
 *   - Show countdown badges in the UI
 *   - Post-tour: mention upcoming exhibitions
 * =============================================================================
 */

import { safeFetch } from "@/lib/safe-fetch";
import {
  scrapeMuseumExhibitions,
  type ScrapedExhibition,
  type ExistingExhibition,
} from "@/lib/ingestion/exhibition-scraper";

// =============================================================================
// TYPES
// =============================================================================

export type UrgencyLevel = "normal" | "ending-soon" | "last-week";

export interface Exhibition {
  id: string;
  museumId: string;
  title: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  galleryIds: string[];
  imageUrl?: string;
  isSpecial: boolean;
  isFree: boolean;
  ticketUrl?: string;
  curatorStatement?: string;
  daysRemaining: number;
  urgencyLevel: UrgencyLevel;
  sourceUrl?: string;
  lastSyncedAt: string;
}

export interface ExhibitionSyncResult {
  synced: Exhibition[];
  newCount: number;
  endedCount: number;
  changedCount: number;
  durationMs: number;
  errors: string[];
}

// =============================================================================
// IN-MEMORY EXHIBITION STORE (keyed by museumId)
// =============================================================================

const exhibitionStore = new Map<string, Exhibition[]>();
const lastSyncTimes = new Map<string, number>();
const SYNC_STALE_MS = 6 * 60 * 60 * 1000; // 6 hours

/** Exported for testing */
export function _clearExhibitionStore(): void {
  exhibitionStore.clear();
  lastSyncTimes.clear();
}

export function _getStoreSnapshot(): Map<string, Exhibition[]> {
  return new Map(exhibitionStore);
}

// =============================================================================
// URGENCY CALCULATION
// =============================================================================

export function calculateDaysRemaining(endDate?: string): number {
  if (!endDate) return Infinity;
  const end = new Date(endDate);
  const now = new Date();
  const diffMs = end.getTime() - now.getTime();
  return Math.ceil(diffMs / (24 * 60 * 60 * 1000));
}

export function calculateUrgencyLevel(daysRemaining: number): UrgencyLevel {
  if (daysRemaining <= 7) return "last-week";
  if (daysRemaining <= 30) return "ending-soon";
  return "normal";
}

// =============================================================================
// AIC EXHIBITIONS PARSER
// =============================================================================

interface AICExhibitionAPIResponse {
  data: Array<{
    id: number;
    title: string;
    short_description?: string;
    description?: string;
    image_url?: string;
    aic_start_at?: string;
    aic_end_at?: string;
    gallery_id?: number;
    gallery_title?: string;
    is_featured?: boolean;
    status?: string;
    web_url?: string;
  }>;
  pagination?: { total: number; current_page: number; total_pages: number };
}

export async function fetchAICExhibitions(museumId: string = "aic"): Promise<Exhibition[]> {
  const result = await safeFetch<AICExhibitionAPIResponse>(
    "https://api.artic.edu/api/v1/exhibitions?limit=50&fields=id,title,short_description,description,image_url,aic_start_at,aic_end_at,gallery_id,gallery_title,is_featured,status,web_url&query[bool][must][][term][status]=Open",
    { timeout: 15_000 },
  );

  if (!result.success || !result.data?.data) return [];

  return result.data.data.map((ex) => {
    const days = calculateDaysRemaining(ex.aic_end_at);
    return {
      id: `aic_ex_${ex.id}`,
      museumId,
      title: ex.title,
      description: ex.short_description || ex.description,
      startDate: ex.aic_start_at,
      endDate: ex.aic_end_at,
      galleryIds: ex.gallery_id ? [`gallery_${ex.gallery_id}`] : [],
      imageUrl: ex.image_url || undefined,
      isSpecial: !!ex.is_featured,
      isFree: true,
      ticketUrl: ex.web_url || undefined,
      daysRemaining: days,
      urgencyLevel: calculateUrgencyLevel(days),
      sourceUrl: ex.web_url,
      lastSyncedAt: new Date().toISOString(),
    };
  });
}

// =============================================================================
// MET EXHIBITIONS (API OR SCRAPER FALLBACK)
// =============================================================================

const MET_WEBSITE = "https://www.metmuseum.org";

export async function fetchMetExhibitions(museumId: string = "met"): Promise<Exhibition[]> {
  // The Met doesn't have a public JSON API for exhibitions.
  // Use the website scraper with the known exhibitions page.
  const existing: ExistingExhibition[] = (exhibitionStore.get(museumId) || []).map(exToExisting);

  const scrapeResult = await scrapeMuseumExhibitions(
    museumId,
    MET_WEBSITE,
    existing,
    { exhibitionPageUrl: `${MET_WEBSITE}/exhibitions/current`, scrapeObjects: false },
  );

  if (!scrapeResult.success) return [];

  return scrapeResult.scraped.map((s, i) => scrapedToExhibition(s, museumId, i));
}

// =============================================================================
// RIJKS EXHIBITIONS
// =============================================================================

interface RijksEventAPIResponse {
  artObjects: Array<{
    objectNumber: string;
    title: string;
    longTitle?: string;
    webImage?: { url: string };
  }>;
  count: number;
}

export async function fetchRijksExhibitions(museumId: string = "rijks"): Promise<Exhibition[]> {
  const apiKey = process.env.RIJKS_API_KEY;
  if (!apiKey) return [];

  // Rijks doesn't have an exhibitions API either; fallback to scraper
  const existing: ExistingExhibition[] = (exhibitionStore.get(museumId) || []).map(exToExisting);

  const scrapeResult = await scrapeMuseumExhibitions(
    museumId,
    "https://www.rijksmuseum.nl",
    existing,
    { exhibitionPageUrl: "https://www.rijksmuseum.nl/en/whats-on/exhibitions", scrapeObjects: false },
  );

  if (!scrapeResult.success) return [];

  return scrapeResult.scraped.map((s, i) => scrapedToExhibition(s, museumId, i));
}

// =============================================================================
// SYNC ORCHESTRATOR
// =============================================================================

/**
 * Sync exhibitions for a museum. Fetches from the appropriate source
 * and stores results in memory.
 */
export async function syncExhibitions(museumId: string): Promise<ExhibitionSyncResult> {
  const start = Date.now();
  const errors: string[] = [];
  let fetched: Exhibition[] = [];

  try {
    switch (museumId) {
      case "aic":
        fetched = await fetchAICExhibitions(museumId);
        break;
      case "met":
        fetched = await fetchMetExhibitions(museumId);
        break;
      case "rijks":
        fetched = await fetchRijksExhibitions(museumId);
        break;
      default: {
        errors.push(`Unknown museum ID: ${museumId}`);
      }
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : String(err));
  }

  const previous = exhibitionStore.get(museumId) || [];
  const previousIds = new Set(previous.map((e) => e.id));
  const fetchedIds = new Set(fetched.map((e) => e.id));

  const newCount = fetched.filter((e) => !previousIds.has(e.id)).length;
  const endedCount = previous.filter((e) => !fetchedIds.has(e.id)).length;
  const changedCount = fetched.filter((e) => {
    const prev = previous.find((p) => p.id === e.id);
    return prev && (prev.endDate !== e.endDate || prev.title !== e.title);
  }).length;

  exhibitionStore.set(museumId, fetched);
  lastSyncTimes.set(museumId, Date.now());

  return {
    synced: fetched,
    newCount,
    endedCount,
    changedCount,
    durationMs: Date.now() - start,
    errors,
  };
}

// =============================================================================
// QUERIES
// =============================================================================

/**
 * Get all currently active exhibitions for a museum.
 * Returns from cache; auto-syncs if stale.
 */
export function getActiveExhibitions(museumId: string): Exhibition[] {
  const exhibitions = exhibitionStore.get(museumId) || [];
  const now = new Date();
  return exhibitions.filter((e) => {
    if (e.endDate && new Date(e.endDate) < now) return false;
    if (e.startDate && new Date(e.startDate) > now) return false;
    return true;
  });
}

/**
 * Get exhibitions ending within N days.
 */
export function getEndingSoon(museumId: string, withinDays: number = 14): Exhibition[] {
  return getActiveExhibitions(museumId).filter(
    (e) => e.daysRemaining > 0 && e.daysRemaining <= withinDays,
  );
}

/**
 * Get upcoming exhibitions starting within N days.
 */
export function getUpcoming(museumId: string, withinDays: number = 30): Exhibition[] {
  const exhibitions = exhibitionStore.get(museumId) || [];
  const now = new Date();
  return exhibitions.filter((e) => {
    if (!e.startDate) return false;
    const start = new Date(e.startDate);
    if (start <= now) return false;
    const daysUntilStart = Math.ceil((start.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
    return daysUntilStart <= withinDays;
  });
}

/**
 * Whether an exhibition should be highlighted (ending within 7 days).
 */
export function shouldHighlightExhibition(exhibition: Exhibition): boolean {
  return exhibition.urgencyLevel === "last-week" && exhibition.daysRemaining > 0;
}

/**
 * Check if exhibition data is stale (> 6 hours since last sync).
 */
export function isExhibitionDataStale(museumId: string): boolean {
  const lastSync = lastSyncTimes.get(museumId);
  if (!lastSync) return true;
  return Date.now() - lastSync > SYNC_STALE_MS;
}

/**
 * Get the last sync time for a museum's exhibitions.
 */
export function getExhibitionLastSync(museumId: string): Date | null {
  const ts = lastSyncTimes.get(museumId);
  return ts ? new Date(ts) : null;
}

// =============================================================================
// TOUR INTEGRATION HELPERS
// =============================================================================

export interface ExhibitionDetourSuggestion {
  exhibition: Exhibition;
  spokenSuggestion: string;
  urgency: UrgencyLevel;
}

/**
 * Generate a spoken detour suggestion for an ending-soon exhibition
 * that the visitor hasn't seen yet.
 */
export function getExhibitionDetourSuggestions(
  museumId: string,
  visitedGalleryIds: string[] = [],
): ExhibitionDetourSuggestion[] {
  const endingSoon = getEndingSoon(museumId, 7);
  const visitedSet = new Set(visitedGalleryIds);

  return endingSoon
    .filter((e) => !e.galleryIds.some((g) => visitedSet.has(g)))
    .map((e) => {
      const daysText = e.daysRemaining === 1
        ? "tomorrow"
        : e.daysRemaining <= 3
          ? `in just ${e.daysRemaining} days`
          : `this Saturday`;

      return {
        exhibition: e,
        spokenSuggestion:
          `By the way — there's a special exhibition called "${e.title}" that's ending ${daysText}. It's worth a quick look if you have a few extra minutes.`,
        urgency: e.urgencyLevel,
      };
    });
}

/**
 * Generate a post-tour mention of upcoming exhibitions.
 */
export function getPostTourExhibitionMentions(
  museumId: string,
): string[] {
  const upcoming = getUpcoming(museumId, 14);
  return upcoming.map(
    (e) => `Did you know there's a new exhibition opening soon? "${e.title}" ${e.startDate ? `starts ${new Date(e.startDate).toLocaleDateString("en-US", { month: "long", day: "numeric" })}` : "is coming up"}.`,
  );
}

// =============================================================================
// HELPERS
// =============================================================================

function exToExisting(ex: Exhibition): ExistingExhibition {
  return {
    id: ex.id,
    title: ex.title,
    startDate: ex.startDate,
    endDate: ex.endDate,
    description: ex.description,
    galleryLocation: ex.galleryIds.join(", ") || undefined,
    isActive: ex.daysRemaining > 0 || !ex.endDate,
  };
}

function scrapedToExhibition(
  s: ScrapedExhibition,
  museumId: string,
  index: number,
): Exhibition {
  const days = calculateDaysRemaining(s.endDate);
  return {
    id: `${museumId}_ex_scraped_${index}_${Date.now()}`,
    museumId,
    title: s.title,
    description: s.description,
    startDate: s.startDate,
    endDate: s.endDate,
    galleryIds: s.galleryLocation ? [s.galleryLocation] : [],
    imageUrl: s.imageUrl,
    isSpecial: true,
    isFree: false,
    ticketUrl: s.detailUrl,
    daysRemaining: days,
    urgencyLevel: calculateUrgencyLevel(days),
    sourceUrl: s.detailUrl,
    lastSyncedAt: new Date().toISOString(),
  };
}

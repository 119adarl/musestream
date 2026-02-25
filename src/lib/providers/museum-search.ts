/**
 * =============================================================================
 * DYNAMIC MUSEUM SEARCH — Find Any Museum in the World
 * =============================================================================
 *
 * When the hardcoded WORLD_MUSEUMS list doesn't match a query, this module
 * searches external APIs to find museums anywhere:
 *
 *   1. Google Places API (if GOOGLE_PLACES_API_KEY is set)
 *   2. OpenStreetMap Nominatim (free, no key needed) — fallback
 *
 * Also supports city-based searches: "museums in Paris" lists museums
 * in that city.
 *
 * All results are normalized into MuseumSearchResult with hasLocalData: false
 * and a dataAvailability indicator.
 *
 * =============================================================================
 */

import type { MuseumSearchResult, DataProvenance } from "./types";
import { prisma } from "@/lib/db";

// ─────────────────────────────────────────────────────────────────────────────
// RATE LIMITING (5 external searches per minute per user)
// ─────────────────────────────────────────────────────────────────────────────

const userSearchTimestamps = new Map<string, number[]>();
const MAX_EXTERNAL_SEARCHES_PER_MIN = 5;

export function checkExternalSearchRateLimit(userId: string): {
  allowed: boolean;
  retryAfterSec?: number;
} {
  const now = Date.now();
  const oneMinuteAgo = now - 60_000;
  const timestamps = (userSearchTimestamps.get(userId) ?? []).filter(
    (t) => t > oneMinuteAgo,
  );

  if (timestamps.length >= MAX_EXTERNAL_SEARCHES_PER_MIN) {
    const oldestInWindow = timestamps[0];
    const retryAfterSec = Math.ceil((oldestInWindow + 60_000 - now) / 1000);
    return { allowed: false, retryAfterSec };
  }

  timestamps.push(now);
  userSearchTimestamps.set(userId, timestamps);
  return { allowed: true };
}

/** Reset rate limiter (for tests) */
export function _resetExternalSearchRateLimit(): void {
  userSearchTimestamps.clear();
}

// ─────────────────────────────────────────────────────────────────────────────
// DATA AVAILABILITY INDICATOR
// ─────────────────────────────────────────────────────────────────────────────

export type DataAvailability = "data-available" | "quick-setup" | "general-tour";

export interface EnrichedMuseumSearchResult extends MuseumSearchResult {
  dataAvailability: DataAvailability;
  dataAvailabilityLabel: string;
}

export function determineDataAvailability(
  result: MuseumSearchResult,
): DataAvailability {
  if (result.hasLocalData && result.syncMeta && result.syncMeta.artworkCount > 10) {
    return "data-available";
  }
  if (result.hasLocalData || result.website) {
    return "quick-setup";
  }
  return "general-tour";
}

const AVAILABILITY_LABELS: Record<DataAvailability, string> = {
  "data-available": "Data available",
  "quick-setup": "Quick setup",
  "general-tour": "General tour",
};

export function getAvailabilityLabel(avail: DataAvailability): string {
  return AVAILABILITY_LABELS[avail];
}

// ─────────────────────────────────────────────────────────────────────────────
// CITY QUERY DETECTION
// ─────────────────────────────────────────────────────────────────────────────

const CITY_PREFIXES = [
  "museums in ",
  "museums near ",
  "museum in ",
  "museos en ",
  "museos de ",
  "museos cerca de ",
  "museo en ",
  "musées à ",
  "musées de ",
  "museen in ",
  "musei a ",
  "musei di ",
  "muzea w ",
  "muzea v ",
  "博物馆在",
  "美術館 ",
];

/**
 * Detect city-based queries like "museums in Paris" and extract the city name.
 */
export function extractCityQuery(query: string): string | null {
  const lower = query.toLowerCase().trim();
  for (const prefix of CITY_PREFIXES) {
    if (lower.startsWith(prefix)) {
      const city = query.trim().slice(prefix.length).trim();
      if (city.length >= 2) return city;
    }
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// STABLE ID GENERATION
// ─────────────────────────────────────────────────────────────────────────────

function generateMuseumId(name: string, city: string): string {
  const slug = `${name}-${city}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
  return `ext-${slug}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// GOOGLE PLACES API
// ─────────────────────────────────────────────────────────────────────────────

interface GooglePlaceResult {
  name: string;
  formatted_address: string;
  place_id: string;
  geometry?: {
    location: { lat: number; lng: number };
  };
  types?: string[];
  business_status?: string;
}

async function searchGooglePlaces(
  query: string,
  isCitySearch: boolean,
): Promise<MuseumSearchResult[]> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) return [];

  const searchQuery = isCitySearch ? `museums in ${query}` : `${query} museum`;
  const url = new URL("https://maps.googleapis.com/maps/api/place/textsearch/json");
  url.searchParams.set("query", searchQuery);
  url.searchParams.set("type", "museum");
  url.searchParams.set("key", apiKey);

  try {
    const res = await fetch(url.toString(), {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      console.warn(`[MuseumSearch] Google Places returned ${res.status}`);
      return [];
    }

    const data = (await res.json()) as {
      results?: GooglePlaceResult[];
      status: string;
    };

    if (data.status !== "OK" || !data.results) return [];

    return data.results.slice(0, 10).map((place) => {
      const addressParts = place.formatted_address.split(",").map((s) => s.trim());
      const city = addressParts.length >= 2 ? addressParts[addressParts.length - 2] : addressParts[0];

      return {
        id: generateMuseumId(place.name, city),
        name: place.name,
        city,
        address: place.formatted_address,
        provenance: "general-context" as DataProvenance,
        hasLocalData: false,
      };
    });
  } catch (err) {
    console.warn(
      `[MuseumSearch] Google Places search failed:`,
      err instanceof Error ? err.message : err,
    );
    return [];
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// OPENSTREETMAP NOMINATIM (free fallback, no API key needed)
// ─────────────────────────────────────────────────────────────────────────────

interface NominatimResult {
  place_id: number;
  display_name: string;
  name?: string;
  address?: {
    museum?: string;
    tourism?: string;
    city?: string;
    town?: string;
    village?: string;
    state?: string;
    country?: string;
  };
  lat: string;
  lon: string;
  type?: string;
  class?: string;
}

async function searchNominatim(
  query: string,
  isCitySearch: boolean,
): Promise<MuseumSearchResult[]> {
  const searchQuery = isCitySearch ? `museum ${query}` : query;

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", searchQuery);
  url.searchParams.set("format", "json");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("limit", "10");
  url.searchParams.set("extratags", "1");

  // Nominatim requires a User-Agent per their usage policy
  try {
    const res = await fetch(url.toString(), {
      headers: {
        "User-Agent": "MuseStream/1.0 (museum-tour-guide-app)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      console.warn(`[MuseumSearch] Nominatim returned ${res.status}`);
      return [];
    }

    const results = (await res.json()) as NominatimResult[];

    // Filter to museum-like results
    const museumResults = results.filter((r) => {
      const displayLower = r.display_name.toLowerCase();
      const isMuseumType =
        r.type === "museum" ||
        r.class === "tourism" ||
        r.address?.museum ||
        r.address?.tourism === "museum" ||
        displayLower.includes("museum") ||
        displayLower.includes("gallery") ||
        displayLower.includes("musée") ||
        displayLower.includes("museo") ||
        displayLower.includes("muzeum");
      return isMuseumType;
    });

    return museumResults.slice(0, 10).map((result) => {
      const name =
        result.name ||
        result.address?.museum ||
        result.display_name.split(",")[0].trim();

      const city =
        result.address?.city ||
        result.address?.town ||
        result.address?.village ||
        result.address?.state ||
        "";

      const addressParts = [
        result.display_name.split(",").slice(0, 3).join(",").trim(),
      ];
      const country = result.address?.country;

      return {
        id: generateMuseumId(name, city || country || "unknown"),
        name,
        city,
        country,
        address: addressParts[0],
        provenance: "general-context" as DataProvenance,
        hasLocalData: false,
      };
    });
  } catch (err) {
    console.warn(
      `[MuseumSearch] Nominatim search failed:`,
      err instanceof Error ? err.message : err,
    );
    return [];
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// DATABASE: Previously discovered museums
// ─────────────────────────────────────────────────────────────────────────────

async function searchPreviouslyDiscovered(
  query: string,
): Promise<MuseumSearchResult[]> {
  try {
    const normalizedQuery = query.toLowerCase();
    const museums = await prisma.museum.findMany({
      where: {
        OR: [
          { name: { contains: query, mode: "insensitive" } },
          { city: { contains: query, mode: "insensitive" } },
        ],
        externalId: { startsWith: "ext-" },
      },
      take: 10,
      orderBy: { name: "asc" },
    });

    return museums.map((m) => ({
      id: m.externalId,
      name: m.name,
      city: m.city,
      address: m.address ?? undefined,
      website: m.officialWebsite ?? undefined,
      provenance: "general-context" as DataProvenance,
      hasLocalData: (m.objectCount ?? 0) > 0,
      syncMeta: m.lastSyncedAt
        ? {
            lastSyncedAt: m.lastSyncedAt.toISOString(),
            sources: [{ type: "manual" as const, name: "Previously discovered" }],
            artworkCount: m.objectCount ?? 0,
            sectionCount: m.galleryCount ?? 0,
            isStale: Date.now() - m.lastSyncedAt.getTime() > 7 * 24 * 60 * 60 * 1000,
          }
        : undefined,
    }));
  } catch {
    return [];
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// SAVE DISCOVERED MUSEUM
// ─────────────────────────────────────────────────────────────────────────────

export async function saveDiscoveredMuseum(
  museum: MuseumSearchResult,
): Promise<void> {
  try {
    await prisma.museum.upsert({
      where: { externalId: museum.id },
      update: {
        name: museum.name,
        city: museum.city,
        address: museum.address,
        officialWebsite: museum.website,
      },
      create: {
        externalId: museum.id,
        name: museum.name,
        city: museum.city,
        address: museum.address,
        officialWebsite: museum.website,
        syncStatus: "pending",
        objectCount: 0,
        galleryCount: 0,
      },
    });
    console.log(`[MuseumSearch] Saved discovered museum "${museum.name}" (${museum.id})`);
  } catch (err) {
    console.warn(
      `[MuseumSearch] Failed to save museum "${museum.id}":`,
      err instanceof Error ? err.message : err,
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PUBLIC API: EXTERNAL MUSEUM SEARCH
// ─────────────────────────────────────────────────────────────────────────────

export interface ExternalSearchOptions {
  userId?: string;
  maxResults?: number;
}

/**
 * Search for museums beyond the WORLD_MUSEUMS list.
 *
 * Search order:
 *   1. Previously discovered museums in DB
 *   2. Google Places API (if key available)
 *   3. OpenStreetMap Nominatim (free fallback)
 *
 * Returns deduplicated results with data availability indicators.
 */
export async function searchExternalMuseums(
  query: string,
  options: ExternalSearchOptions = {},
): Promise<EnrichedMuseumSearchResult[]> {
  const { maxResults = 10 } = options;
  const cityQuery = extractCityQuery(query);
  const effectiveQuery = cityQuery || query;
  const isCitySearch = !!cityQuery;

  const seen = new Set<string>();
  const results: MuseumSearchResult[] = [];

  const addResults = (newResults: MuseumSearchResult[]) => {
    for (const r of newResults) {
      const dedupeKey = r.name.toLowerCase().replace(/\s+/g, " ").trim();
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      results.push(r);
    }
  };

  // 1. Previously discovered museums in DB
  const dbResults = await searchPreviouslyDiscovered(effectiveQuery);
  addResults(dbResults);

  // 2. Google Places
  if (results.length < maxResults) {
    const googleResults = await searchGooglePlaces(effectiveQuery, isCitySearch);
    addResults(googleResults);
  }

  // 3. Nominatim fallback (only if Google didn't find enough)
  if (results.length < 3) {
    const nominatimResults = await searchNominatim(effectiveQuery, isCitySearch);
    addResults(nominatimResults);
  }

  // Enrich with data availability
  const enriched: EnrichedMuseumSearchResult[] = results
    .slice(0, maxResults)
    .map((r) => {
      const avail = determineDataAvailability(r);
      return {
        ...r,
        dataAvailability: avail,
        dataAvailabilityLabel: getAvailabilityLabel(avail),
      };
    });

  // Save all discovered museums to DB (fire-and-forget)
  for (const r of enriched) {
    if (r.id.startsWith("ext-")) {
      saveDiscoveredMuseum(r).catch(() => {});
    }
  }

  return enriched;
}

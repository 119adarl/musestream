/**
 * =============================================================================
 * Museum Provider Registry
 * =============================================================================
 *
 * Aggregates all museum providers and provides unified access.
 *
 * Persistence strategy:
 *   L1: In-process TTL cache (10 min) — avoids DB round-trips for hot reads
 *   L2: Postgres via Prisma (Museum + Gallery + MuseumObject rows)
 *   L3: External APIs (AIC, Met, etc.) — fetched on cache miss or forced refresh
 *
 * Every cold start falls through L1 → L2 → L3 so that serverless deployments
 * never lose synced data.
 */

import type {
  MuseumProvider,
  ResolveResult,
  SyncResult,
  MuseumSearchResult,
  MuseumData,
} from "./types";
import { isStale } from "./types";
import { aicProvider, getAICSyncedData } from "./aic-provider";
import { metProvider, getMetSyncedData } from "./met-provider";
import { rijksProvider, getRijksSyncedData } from "./rijks-provider";
import { iiifProviders } from "./iiif-provider";
import { WORLD_MUSEUMS, searchWorldMuseums, getMuseumById } from "./world-museums";
import { universalMuseumProvider, discoverMuseum } from "./universal-museum-provider";
import {
  searchExternalMuseums,
  determineDataAvailability,
  getAvailabilityLabel,
  type DataAvailability,
  type EnrichedMuseumSearchResult,
} from "./museum-search";
import { TTLCache } from "./ttl-cache";
import { prisma } from "@/lib/db";
import { getMuseum } from "@/lib/museum-data";
import { extractAndRegisterFacts } from "@/lib/grounding/artwork-facts";

// Re-export types
export * from "./types";
export { isStale };

// =============================================================================
// FRESHNESS TIERS
// =============================================================================

const FRESH_MS = 24 * 60 * 60 * 1000;     // 24 hours
const RECENT_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export type DataFreshness = "fresh" | "recent" | "stale";

/**
 * Evaluate data freshness with a 3-tier system:
 *   - fresh (<24h): use directly as museum-verified
 *   - recent (24h–7d): use with "last verified X days ago" label
 *   - stale (>7d): force re-sync before tour generation
 */
export function evaluateDataFreshness(lastSyncedAt: string | undefined): {
  tier: DataFreshness;
  ageMs: number;
  label: string;
} {
  if (!lastSyncedAt) {
    return { tier: "stale", ageMs: Infinity, label: "never synced" };
  }

  const ageMs = Date.now() - new Date(lastSyncedAt).getTime();

  if (ageMs <= FRESH_MS) {
    return { tier: "fresh", ageMs, label: "museum-verified" };
  }

  if (ageMs <= RECENT_MS) {
    const days = Math.ceil(ageMs / (24 * 60 * 60 * 1000));
    return {
      tier: "recent",
      ageMs,
      label: `last verified ${days} day${days === 1 ? "" : "s"} ago`,
    };
  }

  const days = Math.ceil(ageMs / (24 * 60 * 60 * 1000));
  return {
    tier: "stale",
    ageMs,
    label: `data is ${days} days old — may be outdated`,
  };
}

// =============================================================================
// CONFIGURATION
// =============================================================================

/** Registered providers — dedicated API providers + IIIF providers */
const providers: MuseumProvider[] = [aicProvider, metProvider, rijksProvider, ...iiifProviders];

/**
 * L1 hot cache with 10-minute TTL.
 * Falls through to Postgres on miss.
 */
const museumCache = new TTLCache<MuseumData>({ ttlMs: 10 * 60 * 1000 });

// =============================================================================
// DATABASE HELPERS (L2)
// =============================================================================

/**
 * Load assembled MuseumData from Postgres for any museum by its externalId.
 */
async function loadMuseumFromDb(externalId: string): Promise<MuseumData | undefined> {
  try {
    const museum = await prisma.museum.findUnique({
      where: { externalId },
      include: {
        galleries: {
          include: {
            objects: {
              where: { isOnView: true },
              orderBy: { title: "asc" },
              take: 5,
            },
          },
          orderBy: { name: "asc" },
        },
      },
    });

    if (!museum || !museum.lastSyncedAt) return undefined;

    const sections = museum.galleries
      .filter((g) => g.objects.length > 0)
      .map((gallery) => ({
        id: gallery.galleryNumber ? `gallery_${gallery.galleryNumber}` : gallery.id,
        name: gallery.name,
        floor: gallery.floor ?? undefined,
        description: gallery.description ?? undefined,
        artworks: gallery.objects.map((obj) => ({
          id: obj.externalId ?? obj.id,
          title: obj.title,
          artist: obj.artist ?? undefined,
          date: obj.date ?? undefined,
          medium: obj.medium ?? undefined,
          description: obj.shortDescription ?? obj.description ?? undefined,
          imageUrl: obj.primaryImageUrl ?? undefined,
          galleryTitle: gallery.name,
          galleryId: gallery.galleryNumber ?? gallery.id,
          provenance: (obj.dataSource === "museum-api"
            ? "museum-verified"
            : "general-context") as "museum-verified" | "general-context",
        })),
        provenance: "museum-verified" as const,
      }));

    return {
      id: museum.externalId,
      name: museum.name,
      city: museum.city,
      address: museum.address ?? undefined,
      description: undefined,
      website: museum.officialWebsite ?? undefined,
      sections,
      syncMeta: {
        lastSyncedAt: museum.lastSyncedAt.toISOString(),
        sources: [
          {
            type: museum.apiEndpoint ? "api" : "manual",
            name: `${museum.name} data`,
            url: museum.apiEndpoint ?? undefined,
            lastFetched: museum.lastSyncedAt.toISOString(),
          },
        ],
        artworkCount: museum.objectCount,
        sectionCount: sections.length,
        isStale: isStale(museum.lastSyncedAt.toISOString()),
      },
    };
  } catch (err) {
    console.error(`[ProviderRegistry] Failed to load museum "${externalId}" from DB:`, err);
    return undefined;
  }
}

/**
 * Persist a MuseumData snapshot to Postgres (for non-provider museums like
 * world-museum metadata-only entries).
 */
async function persistMuseumToDb(data: MuseumData): Promise<void> {
  try {
    await prisma.museum.upsert({
      where: { externalId: data.id },
      update: {
        name: data.name,
        city: data.city,
        address: data.address,
        officialWebsite: data.website,
        lastSyncedAt: new Date(data.syncMeta.lastSyncedAt),
        syncStatus: data.sections.length > 0 ? "synced" : "pending",
        objectCount: data.syncMeta.artworkCount,
        galleryCount: data.syncMeta.sectionCount,
      },
      create: {
        externalId: data.id,
        name: data.name,
        city: data.city,
        address: data.address,
        officialWebsite: data.website,
        lastSyncedAt: new Date(data.syncMeta.lastSyncedAt),
        syncStatus: data.sections.length > 0 ? "synced" : "pending",
        objectCount: data.syncMeta.artworkCount,
        galleryCount: data.syncMeta.sectionCount,
      },
    });
  } catch (err) {
    console.error(`[ProviderRegistry] Failed to persist museum "${data.id}" to DB:`, err);
  }
}

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Get provider for a museum
 */
export function getProviderForMuseum(museumId: string): MuseumProvider | undefined {
  return providers.find((p) => p.supportedMuseums.includes(museumId));
}

/**
 * Resolve museums from all providers + world museums database.
 *
 * When no WORLD_MUSEUMS match the query, searches externally via
 * Google Places API (if key set) or OpenStreetMap Nominatim (free).
 * Also handles city-based queries like "museums in Paris".
 *
 * @param opts.userId — caller identifier for external search rate limiting
 * @param opts.includeExternal — whether to search beyond WORLD_MUSEUMS (default true)
 */
export async function resolveMuseums(
  query?: string,
  opts?: { userId?: string; includeExternal?: boolean },
): Promise<ResolveResult> {
  const results: MuseumSearchResult[] = [];
  const normalizedQuery = (query || "").toLowerCase();
  const includeExternal = opts?.includeExternal !== false;

  // Query all providers in parallel
  const providerResults = await Promise.all(
    providers.map((p) =>
      p.resolve(normalizedQuery).catch(() => ({ success: false, museums: [] })),
    ),
  );

  for (const result of providerResults) {
    if (result.success) {
      results.push(...result.museums);
    }
  }

  // Search world museums database
  const worldMuseumResults = searchWorldMuseums(normalizedQuery);

  for (const museum of worldMuseumResults) {
    if (results.find((m) => m.id === museum.id)) continue;

    // L1 → L2 lookup for sync metadata
    const syncedData = await getSyncedMuseum(museum.id);
    results.push({
      ...museum,
      syncMeta: syncedData?.syncMeta,
    });
  }

  // ── EXTERNAL SEARCH: when WORLD_MUSEUMS has few/no results ──
  if (includeExternal && normalizedQuery.length >= 2 && results.length < 3) {
    try {
      const externalResults = await searchExternalMuseums(normalizedQuery, {
        userId: opts?.userId,
        maxResults: 10 - results.length,
      });

      const existingIds = new Set(results.map((r) => r.id));
      const existingNames = new Set(
        results.map((r) => r.name.toLowerCase().replace(/\s+/g, " ").trim()),
      );

      for (const ext of externalResults) {
        if (existingIds.has(ext.id)) continue;
        if (existingNames.has(ext.name.toLowerCase().replace(/\s+/g, " ").trim())) continue;
        results.push(ext);
      }

      if (externalResults.length > 0) {
        console.log(
          `[ProviderRegistry] External search found ${externalResults.length} ` +
            `additional museums for "${query}"`,
        );
      }
    } catch (err) {
      console.warn(
        `[ProviderRegistry] External museum search failed:`,
        err instanceof Error ? err.message : err,
      );
    }
  }

  // Sort: prioritize exact name matches, then city matches, then data availability
  results.sort((a, b) => {
    // Museums with local data first
    if (a.hasLocalData !== b.hasLocalData) return a.hasLocalData ? -1 : 1;

    const aNameMatch = a.name.toLowerCase().startsWith(normalizedQuery) ? 0 : 1;
    const bNameMatch = b.name.toLowerCase().startsWith(normalizedQuery) ? 0 : 1;
    if (aNameMatch !== bNameMatch) return aNameMatch - bNameMatch;

    const aCityMatch = a.city.toLowerCase().includes(normalizedQuery) ? 0 : 1;
    const bCityMatch = b.city.toLowerCase().includes(normalizedQuery) ? 0 : 1;
    return aCityMatch - bCityMatch;
  });

  return { success: true, museums: results };
}

/**
 * Sync museum data with freshness-aware resolution.
 *
 * Freshness tiers:
 *   - fresh (<24h): use directly (museum-verified)
 *   - recent (24h–7d): use with "last verified X days ago" label
 *   - stale (>7d): force re-sync before tour generation
 *   - re-sync fails: use cached data WITH explicit staleness warning
 *
 * After sync, extracts and registers artwork facts for the grounding pipeline.
 */
export async function syncMuseum(
  museumId: string,
  forceRefresh = false,
): Promise<SyncResult> {
  // ── Provider-based sync ──
  const provider = getProviderForMuseum(museumId);

  if (provider) {
    // Check freshness of existing data to decide whether to re-sync
    if (!forceRefresh) {
      const existing = museumCache.get(museumId) || await loadMuseumFromDb(museumId);
      if (existing) {
        const freshness = evaluateDataFreshness(existing.syncMeta.lastSyncedAt);

        if (freshness.tier === "fresh") {
          // Fresh data: use directly, register facts
          museumCache.set(museumId, existing);
          extractAndRegisterFacts(existing);
          return { success: true, museum: existing };
        }

        if (freshness.tier === "recent") {
          // Recent data: use but annotate with staleness label
          existing.syncMeta.isStale = false;
          (existing.syncMeta as MuseumData["syncMeta"] & { freshnessLabel?: string }).freshnessLabel = freshness.label;
          museumCache.set(museumId, existing);
          extractAndRegisterFacts(existing);
          console.log(`[ProviderRegistry] Using recent data for "${museumId}" (${freshness.label})`);
          return { success: true, museum: existing };
        }

        // Stale data: attempt re-sync, fall back to cached with warning
        console.log(`[ProviderRegistry] Data for "${museumId}" is stale (${freshness.label}), forcing re-sync...`);
      }
    }

    // Attempt provider sync
    const result = await provider.sync(museumId, true);
    if (result.success && result.museum) {
      // If provider returned data with sections, use it
      if (result.museum.sections.length > 0) {
        museumCache.set(museumId, result.museum);
        return result;
      }
      // Provider succeeded but returned no sections — fall through to static data
      console.warn(
        `[ProviderRegistry] Provider sync for "${museumId}" returned 0 sections, checking static data...`,
      );
    } else if (!result.success) {
      // Provider failed — fall through to caches / static data
      console.warn(
        `[ProviderRegistry] Provider sync failed for "${museumId}": ${result.error}`,
      );
    }
  }

  // ── No provider — check L1 cache ──
  if (!forceRefresh) {
    const cached = museumCache.get(museumId);
    if (cached && cached.sections.length > 0) return { success: true, museum: cached };
  }

  // ── Check L2 (Postgres) ──
  if (!forceRefresh) {
    const dbData = await loadMuseumFromDb(museumId);
    if (dbData && dbData.sections.length > 0) {
      museumCache.set(museumId, dbData);
      extractAndRegisterFacts(dbData);
      return { success: true, museum: dbData };
    }
  }

  // ── Static museum data fallback (museum-data.ts) ──
  // Check if we have curated static data with sections/highlights
  const staticMuseum = getMuseum(museumId);
  if (staticMuseum && staticMuseum.sections.length > 0) {
    const museumData: MuseumData = {
      id: staticMuseum.id,
      name: staticMuseum.name,
      city: staticMuseum.city,
      // Curated sections describe highlights rather than catalogued artworks;
      // expose each highlight as an artwork so provider consumers can read them.
      sections: staticMuseum.sections.map((section) => ({
        ...section,
        artworks: section.highlights.map((highlight, index) => ({
          id: `${section.id}-highlight-${index + 1}`,
          title: highlight.title,
          description: highlight.description,
          galleryTitle: section.name,
          galleryId: section.id,
          provenance: "curated-verified" as const,
        })),
        provenance: "curated-verified" as const,
      })),
      syncMeta: {
        lastSyncedAt: new Date().toISOString(),
        sources: [
          { type: "manual", name: "Curated static museum data" },
        ],
        artworkCount: staticMuseum.sections.reduce(
          (sum, s) => sum + (s.highlights?.length || 0), 0
        ),
        sectionCount: staticMuseum.sections.length,
        isStale: false,
      },
    };

    museumCache.set(museumId, museumData);
    persistMuseumToDb(museumData).catch(() => {});

    console.log(
      `[ProviderRegistry] Using curated static data for "${staticMuseum.name}" (${museumId}): ${staticMuseum.sections.length} sections`,
    );

    return { success: true, museum: museumData };
  }

  // ── World museums metadata-only fallback ──
  const worldMuseum = getMuseumById(museumId);
  if (worldMuseum) {
    const museumData: MuseumData = {
      id: worldMuseum.id,
      name: worldMuseum.name,
      city: worldMuseum.city,
      address: worldMuseum.address,
      sections: [], // EMPTY — no real exhibit data available
      syncMeta: {
        lastSyncedAt: new Date().toISOString(),
        sources: [
          { type: "manual", name: "World Museums Database (metadata only)" },
        ],
        artworkCount: 0,
        sectionCount: 0,
        isStale: true,
      },
    };

    museumCache.set(museumId, museumData);
    persistMuseumToDb(museumData).catch(() => {});

    console.warn(
      `[INSUFFICIENT_DATA] Museum "${worldMuseum.name}" (${museumId}) has no exhibit data. ` +
        `Tour generation will fail. Consider adding a data provider for this museum.`,
    );

    try {
      const discoveredData = await discoverMuseum(
        worldMuseum.id,
        worldMuseum.name,
        worldMuseum.city,
        worldMuseum.address,
        worldMuseum.website,
      );

      // Cache in L1 + persist to L2
      museumCache.set(museumId, discoveredData);
      persistMuseumToDb(discoveredData).catch(() => {});
      if (discoveredData.syncMeta.artworkCount > 0) {
        extractAndRegisterFacts(discoveredData);
      }

      if (discoveredData.syncMeta.artworkCount === 0) {
        console.warn(
          `[INSUFFICIENT_DATA] Universal provider found no artworks for "${worldMuseum.name}" (${museumId}). ` +
            `Tour generation may produce limited results.`,
        );
      }

      return { success: true, museum: discoveredData };
    } catch (err) {
      console.error(`[ProviderRegistry] Universal discovery failed for "${museumId}":`, err);

      // Fall back to metadata-only entry
      const fallbackData: MuseumData = {
        id: worldMuseum.id,
        name: worldMuseum.name,
        city: worldMuseum.city,
        address: worldMuseum.address,
        sections: [],
        syncMeta: {
          lastSyncedAt: new Date().toISOString(),
          sources: [{ type: "manual", name: "World Museums Database (metadata only)" }],
          artworkCount: 0,
          sectionCount: 0,
          isStale: true,
        },
      };
      museumCache.set(museumId, fallbackData);
      return { success: true, museum: fallbackData };
    }
  }

  return { success: false, error: `No provider found for museum: ${museumId}` };
}

/**
 * Get synced museum data.
 *
 * Lookup order: L1 (TTL cache) → L2 (Postgres) → undefined.
 */
export async function getSyncedMuseum(
  museumId: string,
): Promise<MuseumData | undefined> {
  // L1: hot cache
  const cached = museumCache.get(museumId);
  if (cached) return cached;

  // Providers with their own optimized loaders (gallery + object joins)
  if (museumId === "aic") {
    const aicData = await getAICSyncedData();
    if (aicData) {
      museumCache.set("aic", aicData);
      return aicData;
    }
    return undefined;
  }

  if (museumId === "met") {
    const metData = await getMetSyncedData();
    if (metData) {
      museumCache.set("met", metData);
      return metData;
    }
    return undefined;
  }

  if (museumId === "rijks") {
    const rijksData = await getRijksSyncedData();
    if (rijksData) {
      museumCache.set("rijks", rijksData);
      return rijksData;
    }
    return undefined;
  }

  // L2: generic Postgres loader
  const dbData = await loadMuseumFromDb(museumId);
  if (dbData) {
    museumCache.set(museumId, dbData);
    return dbData;
  }

  return undefined;
}

/**
 * Check if museum data is stale
 */
export async function isMuseumStale(museumId: string): Promise<boolean> {
  const data = await getSyncedMuseum(museumId);
  if (!data) return true;
  return isStale(data.syncMeta.lastSyncedAt);
}

/**
 * Get all available museums (returns top museums for browsing)
 */
export async function getAllMuseums(): Promise<MuseumSearchResult[]> {
  const results: MuseumSearchResult[] = [];

  // Museum IDs with dedicated provider accessors
  const providerAccessors: Record<string, () => Promise<MuseumData | undefined>> = {
    aic: getAICSyncedData,
    met: getMetSyncedData,
    rijks: getRijksSyncedData,
  };

  for (const museum of WORLD_MUSEUMS) {
    const accessor = providerAccessors[museum.id];
    if (accessor) {
      const providerData = await accessor();
      results.push({
        ...museum,
        provenance: providerData ? "museum-verified" : museum.provenance,
        syncMeta: providerData?.syncMeta,
      });
    } else {
      const syncedData = await getSyncedMuseum(museum.id);
      results.push({
        ...museum,
        syncMeta: syncedData?.syncMeta,
      });
    }
  }

  return results;
}

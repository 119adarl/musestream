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
import { TTLCache } from "./ttl-cache";
import { prisma } from "@/lib/db";
import { getMuseum } from "@/lib/museum-data";

// Re-export types
export * from "./types";
export { isStale };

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
 * Resolve museums from all providers + world museums database
 */
export async function resolveMuseums(query?: string): Promise<ResolveResult> {
  const results: MuseumSearchResult[] = [];
  const normalizedQuery = (query || "").toLowerCase();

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

  // Sort: prioritize exact name matches, then city matches
  results.sort((a, b) => {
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
 * Sync museum data.
 *
 * Attempts the registered provider first. If no provider exists, falls back
 * to a metadata-only record from the world museums database. Data is
 * persisted to Postgres and cached in L1.
 */
export async function syncMuseum(
  museumId: string,
  forceRefresh = false,
): Promise<SyncResult> {
  // ── Provider-based sync ──
  const provider = getProviderForMuseum(museumId);

  if (provider) {
    const result = await provider.sync(museumId, forceRefresh);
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
      sections: staticMuseum.sections,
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

    return { success: true, museum: museumData };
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

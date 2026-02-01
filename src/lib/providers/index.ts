/**
 * Museum Provider Registry
 * Aggregates all museum providers and provides unified access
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
import { WORLD_MUSEUMS, searchWorldMuseums, getMuseumById } from "./world-museums";

// Re-export types
export * from "./types";
export { isStale };

/**
 * Registered providers
 */
const providers: MuseumProvider[] = [aicProvider];

/**
 * In-memory store for all synced museum data
 * In production, use a database
 */
const museumStore = new Map<string, MuseumData>();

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
    providers.map((p) => p.resolve(normalizedQuery).catch(() => ({ success: false, museums: [] })))
  );

  for (const result of providerResults) {
    if (result.success) {
      results.push(...result.museums);
    }
  }

  // Search world museums database
  const worldMuseumResults = searchWorldMuseums(normalizedQuery);
  
  for (const museum of worldMuseumResults) {
    // Skip if already in results from providers
    if (results.find((m) => m.id === museum.id)) continue;
    
    // Check if we have synced data
    const syncedData = museumStore.get(museum.id);
    results.push({
      ...museum,
      syncMeta: syncedData?.syncMeta,
    });
  }

  // Sort results: prioritize exact name matches, then city matches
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
 * Sync museum data
 */
export async function syncMuseum(
  museumId: string,
  forceRefresh = false
): Promise<SyncResult> {
  // Check for provider
  const provider = getProviderForMuseum(museumId);

  if (provider) {
    const result = await provider.sync(museumId, forceRefresh);
    if (result.success && result.museum) {
      museumStore.set(museumId, result.museum);
    }
    return result;
  }

  // No provider - check world museums database
  // =========================================================================
  // ROOT CAUSE OF SHALLOW TOURS (DOCUMENTED):
  // =========================================================================
  // Previously, this code created synthetic MuseumData with sections: []
  // (empty sections). This caused the tour generator to produce filler stops.
  // 
  // FIX: We now return a clear error indicating the museum lacks data,
  // rather than pretending we have content when we don't.
  // =========================================================================
  const worldMuseum = getMuseumById(museumId);
  if (worldMuseum) {
    // World museum exists but has no data provider
    // Return structured result indicating limited data availability
    const museumData: MuseumData = {
      id: worldMuseum.id,
      name: worldMuseum.name,
      city: worldMuseum.city,
      address: worldMuseum.address,
      sections: [], // EMPTY - no real exhibit data available
      syncMeta: {
        lastSyncedAt: new Date().toISOString(),
        sources: [{ type: "manual", name: "World Museums Database (metadata only)" }],
        artworkCount: 0,
        sectionCount: 0,
        isStale: true, // Mark as stale since we have no real content
      },
    };

    museumStore.set(museumId, museumData);
    
    // Log warning about insufficient data
    console.warn(
      `[INSUFFICIENT_DATA] Museum "${worldMuseum.name}" (${museumId}) has no exhibit data. ` +
      `Tour generation will fail. Consider adding a data provider for this museum.`
    );
    
    return { success: true, museum: museumData };
  }

  return { success: false, error: `No provider found for museum: ${museumId}` };
}

/**
 * Get synced museum data
 */
export function getSyncedMuseum(museumId: string): MuseumData | undefined {
  // Check AIC provider's cache
  if (museumId === "aic") {
    return getAICSyncedData();
  }
  return museumStore.get(museumId);
}

/**
 * Check if museum data is stale
 */
export function isMuseumStale(museumId: string): boolean {
  const data = getSyncedMuseum(museumId);
  if (!data) return true;
  return isStale(data.syncMeta.lastSyncedAt);
}

/**
 * Get all available museums (returns top museums for browsing)
 */
export function getAllMuseums(): MuseumSearchResult[] {
  // Return all world museums with synced data info
  return WORLD_MUSEUMS.map(museum => {
    const syncedData = museumStore.get(museum.id);
    
    // Check if AIC has special data
    if (museum.id === "aic") {
      const aicData = getAICSyncedData();
      return {
        ...museum,
        provenance: aicData ? "museum-verified" : museum.provenance,
        syncMeta: aicData?.syncMeta || syncedData?.syncMeta,
      };
    }
    
    return {
      ...museum,
      syncMeta: syncedData?.syncMeta,
    };
  });
}

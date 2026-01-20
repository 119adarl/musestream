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
 * Static museum data for museums without API providers
 */
const STATIC_MUSEUMS: MuseumSearchResult[] = [
  {
    id: "met",
    name: "The Metropolitan Museum of Art",
    city: "New York",
    address: "1000 5th Ave, New York, NY 10028",
    provenance: "placeholder",
    hasLocalData: true, // Has static data
  },
  {
    id: "smithsonian",
    name: "Smithsonian American Art Museum",
    city: "Washington D.C.",
    address: "8th and G Streets NW, Washington, D.C. 20004",
    provenance: "placeholder",
    hasLocalData: true, // Has static data
  },
];

/**
 * Get provider for a museum
 */
export function getProviderForMuseum(museumId: string): MuseumProvider | undefined {
  return providers.find((p) => p.supportedMuseums.includes(museumId));
}

/**
 * Resolve museums from all providers + static data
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

  // Add static museums that match query
  for (const museum of STATIC_MUSEUMS) {
    // Skip if already in results from providers
    if (results.find((m) => m.id === museum.id)) continue;

    // Match against query
    if (
      !normalizedQuery ||
      museum.name.toLowerCase().includes(normalizedQuery) ||
      museum.city.toLowerCase().includes(normalizedQuery)
    ) {
      // Check if we have synced data
      const syncedData = museumStore.get(museum.id);
      results.push({
        ...museum,
        syncMeta: syncedData?.syncMeta,
      });
    }
  }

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

  // No provider - return static data if available
  const staticMuseum = STATIC_MUSEUMS.find((m) => m.id === museumId);
  if (staticMuseum) {
    // Create synthetic MuseumData from static info
    const museumData: MuseumData = {
      id: staticMuseum.id,
      name: staticMuseum.name,
      city: staticMuseum.city,
      address: staticMuseum.address,
      sections: [], // Will be populated from museum-data.ts
      syncMeta: {
        lastSyncedAt: new Date().toISOString(),
        sources: [{ type: "manual", name: "Static Data" }],
        artworkCount: 0,
        sectionCount: 0,
        isStale: false,
      },
    };

    museumStore.set(museumId, museumData);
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
 * Get all available museums
 */
export function getAllMuseums(): MuseumSearchResult[] {
  const results: MuseumSearchResult[] = [];

  // Add AIC
  const aicData = getAICSyncedData();
  results.push({
    id: "aic",
    name: "Art Institute of Chicago",
    city: "Chicago",
    address: "111 S Michigan Ave, Chicago, IL 60603",
    provenance: aicData ? "museum-verified" : "placeholder",
    hasLocalData: true,
    syncMeta: aicData?.syncMeta,
  });

  // Add static museums
  for (const museum of STATIC_MUSEUMS) {
    const syncedData = museumStore.get(museum.id);
    results.push({
      ...museum,
      syncMeta: syncedData?.syncMeta,
    });
  }

  return results;
}

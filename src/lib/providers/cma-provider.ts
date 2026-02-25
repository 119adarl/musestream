/**
 * =============================================================================
 * CLEVELAND MUSEUM OF ART PROVIDER
 * =============================================================================
 *
 * API: https://openaccess-api.clevelandart.org/api/artworks/
 * Free, fully open access. Rich metadata including dimensions, provenance,
 * citations, and high-quality image URLs.
 */

import type {
  MuseumProvider,
  MuseumData,
  MuseumSection,
  MuseumArtwork,
  ResolveResult,
  SyncResult,
  MuseumSearchResult,
} from "./types";

// =============================================================================
// API TYPES
// =============================================================================

interface CMASearchResponse {
  info: {
    total: number;
    parameters: Record<string, unknown>;
  };
  data: CMAArtwork[];
}

interface CMAArtwork {
  id: number;
  accession_number: string;
  title: string;
  creation_date: string;
  creation_date_earliest: number;
  creation_date_latest: number;
  creators: Array<{
    id: number;
    description: string;
    extent: string;
    qualifier: string;
    role: string;
    biography: string;
  }>;
  culture: string[];
  technique: string;
  type: string;
  department: string;
  collection: string;
  current_location: string;
  description: string;
  fun_fact: string;
  wall_description: string;
  tombstone: string;
  images?: {
    web?: { url: string; width: number; height: number };
    print?: { url: string; width: number; height: number };
    full?: { url: string; width: number; height: number };
  };
  url: string;
  is_highlight: boolean;
}

// =============================================================================
// MAPPING HELPERS
// =============================================================================

function cmaToArtwork(item: CMAArtwork): MuseumArtwork {
  const artist = item.creators?.[0]?.description;
  const description = item.wall_description || item.description || item.tombstone || undefined;
  const galleryName = item.current_location || item.department || "General Collection";

  return {
    id: String(item.id),
    title: item.title || "Untitled",
    artist,
    date: item.creation_date,
    medium: item.technique || item.type || undefined,
    description,
    imageUrl: item.images?.web?.url,
    sourceUrl: item.url,
    galleryTitle: galleryName,
    galleryId: galleryName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    provenance: "museum-verified",
  };
}

// =============================================================================
// PROVIDER IMPLEMENTATION
// =============================================================================

const CMA_API_BASE = "https://openaccess-api.clevelandart.org/api/artworks/";

export const cmaProvider: MuseumProvider = {
  id: "cma",
  name: "Cleveland Museum of Art",
  supportedMuseums: ["cleveland-museum"],

  async resolve(query: string): Promise<ResolveResult> {
    const q = query.toLowerCase();
    const matches: MuseumSearchResult[] = [];

    if (/cleveland.*art|cma\b|cleveland museum/i.test(q)) {
      matches.push({
        id: "cleveland-museum",
        name: "Cleveland Museum of Art",
        city: "Cleveland",
        country: "USA",
        address: "11150 East Blvd, Cleveland, OH 44106",
        provenance: "museum-verified",
        hasLocalData: true,
      });
    }

    return { success: true, museums: matches };
  },

  async sync(museumId: string, _forceRefresh = false): Promise<SyncResult> {
    if (museumId !== "cleveland-museum") {
      return { success: false, error: `Provider does not handle museum: ${museumId}` };
    }

    try {
      const data = await fetchCMAData();
      return { success: true, museum: data };
    } catch (err) {
      return {
        success: false,
        error: `CMA sync failed: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  },
};

/**
 * Fetch Cleveland Museum of Art data from the open access API.
 * Retrieves highlighted on-view objects with images.
 */
export async function fetchCMAData(): Promise<MuseumData> {
  const params = new URLSearchParams({
    has_image: "1",
    currently_on_view: "1",
    limit: "100",
    skip: "0",
  });

  const url = `${CMA_API_BASE}?${params.toString()}`;

  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000),
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`CMA API returned ${response.status}`);
  }

  const json = (await response.json()) as CMASearchResponse;
  const items = json.data || [];

  const sectionMap = new Map<string, MuseumArtwork[]>();

  for (const item of items) {
    const artwork = cmaToArtwork(item);
    const key = artwork.galleryTitle || "General Collection";
    const existing = sectionMap.get(key) || [];
    existing.push(artwork);
    sectionMap.set(key, existing);
  }

  const sections: MuseumSection[] = Array.from(sectionMap.entries()).map(
    ([name, artworks]) => ({
      id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      name,
      artworks,
      provenance: "museum-verified" as const,
    }),
  );

  return {
    id: "cleveland-museum",
    name: "Cleveland Museum of Art",
    city: "Cleveland",
    address: "11150 East Blvd, Cleveland, OH 44106",
    website: "https://www.clevelandart.org",
    sections,
    syncMeta: {
      lastSyncedAt: new Date().toISOString(),
      sources: [
        { type: "api", name: "CMA Open Access API", url: CMA_API_BASE },
      ],
      artworkCount: items.length,
      sectionCount: sections.length,
      isStale: false,
    },
  };
}

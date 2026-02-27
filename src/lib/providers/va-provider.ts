/**
 * =============================================================================
 * VICTORIA & ALBERT MUSEUM PROVIDER
 * =============================================================================
 *
 * API: https://api.vam.ac.uk/v2/objects
 * Free, no key required. Covers the V&A's collection of art, design, and
 * performance objects spanning 5,000 years.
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

interface VASearchResponse {
  info: {
    version: string;
    record_count: number;
    page_size: number;
    pages: number;
  };
  records: VARecord[];
}

interface VARecord {
  systemNumber: string;
  accessionNumber: string;
  objectType: string;
  _currentLocation?: {
    id: string;
    displayName: string;
    type: string;
    floor?: string;
    room?: string;
    case?: string;
    shelf?: string;
    box?: string;
  };
  _primaryTitle: string;
  _primaryDate: string;
  _primaryMaker?: {
    name: string;
    association: string;
  };
  _primaryPlace?: string;
  _primaryImageId?: string;
  _sampleMaterial?: string;
  _sampleTechnique?: string;
  _images_meta?: Array<{
    assetRef: string;
    quality: string;
  }>;
}

// =============================================================================
// MAPPING HELPERS
// =============================================================================

function buildImageUrl(record: VARecord): string | undefined {
  const imageId = record._primaryImageId;
  if (!imageId) return undefined;
  return `https://framemark.vam.ac.uk/collections/${imageId}/full/600,/0/default.jpg`;
}

function recordToArtwork(record: VARecord): MuseumArtwork {
  const galleryName = record._currentLocation?.displayName || "General Collection";
  const floor = record._currentLocation?.floor;

  return {
    id: record.systemNumber,
    title: record._primaryTitle || "Untitled",
    artist: record._primaryMaker?.name,
    date: record._primaryDate,
    medium: [record._sampleMaterial, record._sampleTechnique].filter(Boolean).join(", ") || undefined,
    imageUrl: buildImageUrl(record),
    sourceUrl: `https://collections.vam.ac.uk/item/${record.systemNumber}`,
    galleryTitle: galleryName,
    galleryId: record._currentLocation?.id || "general",
    provenance: "museum-verified",
  };
}

// =============================================================================
// PROVIDER IMPLEMENTATION
// =============================================================================

const VA_API_BASE = "https://api.vam.ac.uk/v2/objects/search";

export const vaProvider: MuseumProvider = {
  id: "va",
  name: "Victoria & Albert Museum",
  supportedMuseums: ["v-and-a"],

  async resolve(query: string): Promise<ResolveResult> {
    const q = query.toLowerCase();
    const matches: MuseumSearchResult[] = [];

    if (/victoria.*albert|v\s*&\s*a|v-and-a|vam\b/i.test(q)) {
      matches.push({
        id: "v-and-a",
        name: "Victoria and Albert Museum",
        city: "London",
        country: "UK",
        address: "Cromwell Rd, London SW7 2RL",
        provenance: "museum-verified",
        hasLocalData: true,
      });
    }

    return { success: true, museums: matches };
  },

  async sync(museumId: string, _forceRefresh = false): Promise<SyncResult> {
    if (museumId !== "v-and-a") {
      return { success: false, error: `Provider does not handle museum: ${museumId}` };
    }

    try {
      const data = await fetchVAData();
      return { success: true, museum: data };
    } catch (err) {
      return {
        success: false,
        error: `V&A sync failed: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  },
};

/**
 * Fetch V&A collection data from the public API.
 * Retrieves on-display objects with images.
 */
export async function fetchVAData(): Promise<MuseumData> {
  const params = new URLSearchParams({
    q: "*",
    images_exist: "1",
    on_display_at: "museum",
    page_size: "100",
    page: "1",
    order_by: "random",
  });

  const url = `${VA_API_BASE}?${params.toString()}`;

  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000),
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`V&A API returned ${response.status}`);
  }

  const json = (await response.json()) as VASearchResponse;
  const records = json.records || [];

  const sectionMap = new Map<string, MuseumArtwork[]>();

  for (const record of records) {
    const artwork = recordToArtwork(record);
    const existing = sectionMap.get(artwork.galleryTitle!) || [];
    existing.push(artwork);
    sectionMap.set(artwork.galleryTitle!, existing);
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
    id: "v-and-a",
    name: "Victoria and Albert Museum",
    city: "London",
    address: "Cromwell Rd, London SW7 2RL",
    website: "https://www.vam.ac.uk",
    sections,
    syncMeta: {
      lastSyncedAt: new Date().toISOString(),
      sources: [
        { type: "api", name: "V&A Collections API v2", url: VA_API_BASE },
      ],
      artworkCount: records.length,
      sectionCount: sections.length,
      isStale: false,
    },
  };
}

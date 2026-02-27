/**
 * =============================================================================
 * HARVARD ART MUSEUMS PROVIDER
 * =============================================================================
 *
 * API: https://api.harvardartmuseums.org/
 * Requires free API key (env: HARVARD_ART_API_KEY).
 * Covers the Fogg, Busch-Reisinger, and Arthur M. Sackler museums.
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

interface HarvardSearchResponse {
  info: {
    totalrecordsperquery: number;
    totalrecords: number;
    pages: number;
    page: number;
  };
  records: HarvardObject[];
}

interface HarvardObject {
  objectid: number;
  objectnumber: string;
  title: string;
  dated: string;
  datebegin: number;
  dateend: number;
  classification: string;
  medium: string;
  technique: string;
  period: string;
  culture: string;
  department: string;
  division: string;
  description: string;
  commentary: string;
  labeltext: string;
  primaryimageurl: string;
  url: string;
  gallery?: {
    galleryid: number;
    name: string;
    theme: string;
    floor: number;
  };
  people?: Array<{
    personid: number;
    name: string;
    role: string;
    displayname: string;
    displaydate: string;
    culture: string;
    birthplace: string;
  }>;
  images?: Array<{
    imageid: number;
    baseimageurl: string;
    width: number;
    height: number;
  }>;
}

// =============================================================================
// MAPPING HELPERS
// =============================================================================

function harvardToArtwork(item: HarvardObject): MuseumArtwork {
  const artist = item.people?.[0]?.displayname || item.people?.[0]?.name;
  const description = item.labeltext || item.description || item.commentary || undefined;
  const galleryName = item.gallery?.name || item.department || "General Collection";
  const imageUrl = item.primaryimageurl || item.images?.[0]?.baseimageurl;

  return {
    id: String(item.objectid),
    title: item.title || "Untitled",
    artist,
    date: item.dated,
    medium: item.medium || item.technique || undefined,
    description,
    imageUrl,
    sourceUrl: item.url,
    galleryTitle: galleryName,
    galleryId: item.gallery
      ? `gallery-${item.gallery.galleryid}`
      : galleryName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    provenance: "museum-verified",
  };
}

// =============================================================================
// PROVIDER IMPLEMENTATION
// =============================================================================

const HARVARD_API_BASE = "https://api.harvardartmuseums.org/object";

export const harvardProvider: MuseumProvider = {
  id: "harvard",
  name: "Harvard Art Museums",
  supportedMuseums: ["harvard-art"],

  async resolve(query: string): Promise<ResolveResult> {
    const q = query.toLowerCase();
    const matches: MuseumSearchResult[] = [];

    if (/harvard.*art|fogg|busch.*reisinger|sackler.*harvard/i.test(q)) {
      matches.push({
        id: "harvard-art",
        name: "Harvard Art Museums",
        city: "Cambridge",
        country: "USA",
        address: "32 Quincy St, Cambridge, MA 02138",
        provenance: "museum-verified",
        hasLocalData: true,
      });
    }

    return { success: true, museums: matches };
  },

  async sync(museumId: string, _forceRefresh = false): Promise<SyncResult> {
    if (museumId !== "harvard-art") {
      return { success: false, error: `Provider does not handle museum: ${museumId}` };
    }

    const apiKey = process.env.HARVARD_ART_API_KEY;
    if (!apiKey) {
      return {
        success: false,
        error: "HARVARD_ART_API_KEY not configured",
      };
    }

    try {
      const data = await fetchHarvardData(apiKey);
      return { success: true, museum: data };
    } catch (err) {
      return {
        success: false,
        error: `Harvard sync failed: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  },
};

/**
 * Fetch Harvard Art Museums data from the API.
 * Retrieves on-view objects with images.
 */
export async function fetchHarvardData(apiKey: string): Promise<MuseumData> {
  const params = new URLSearchParams({
    apikey: apiKey,
    hasimage: "1",
    gallery: "any",
    size: "100",
    page: "1",
    sort: "rank",
    sortorder: "desc",
    fields: "objectid,objectnumber,title,dated,classification,medium,technique,department,division,description,commentary,labeltext,primaryimageurl,url,gallery,people,images",
  });

  const url = `${HARVARD_API_BASE}?${params.toString()}`;

  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000),
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`Harvard API returned ${response.status}`);
  }

  const json = (await response.json()) as HarvardSearchResponse;
  const records = json.records || [];

  const sectionMap = new Map<string, MuseumArtwork[]>();

  for (const record of records) {
    const artwork = harvardToArtwork(record);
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
    id: "harvard-art",
    name: "Harvard Art Museums",
    city: "Cambridge",
    address: "32 Quincy St, Cambridge, MA 02138",
    website: "https://harvardartmuseums.org",
    sections,
    syncMeta: {
      lastSyncedAt: new Date().toISOString(),
      sources: [
        { type: "api", name: "Harvard Art Museums API", url: HARVARD_API_BASE },
      ],
      artworkCount: records.length,
      sectionCount: sections.length,
      isStale: false,
    },
  };
}

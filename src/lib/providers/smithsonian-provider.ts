/**
 * =============================================================================
 * SMITHSONIAN OPEN ACCESS PROVIDER
 * =============================================================================
 *
 * API: https://api.si.edu/openaccess/api/v1.0/search
 * Free, no key required. Covers 19 museums across the Smithsonian Institution:
 *   NASM, NMNH, SAAM, Hirshhorn, Cooper Hewitt, NMAAHC, Renwick, Freer|Sackler, etc.
 *
 * We search for on-view objects with images, grouped by unit_code (sub-museum).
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

interface SmithsonianSearchResponse {
  status: number;
  responseCode: number;
  response: {
    rowCount: number;
    rows: SmithsonianRow[];
  };
}

interface SmithsonianRow {
  id: string;
  title: string;
  unitCode: string;
  url: string;
  content: {
    descriptiveNonRepeating?: {
      title?: { content?: string };
      unit_code?: string;
      record_link?: string;
      online_media?: {
        media?: Array<{
          type: string;
          content: string;
          thumbnail?: string;
        }>;
      };
    };
    freetext?: {
      name?: Array<{ label: string; content: string }>;
      date?: Array<{ label: string; content: string }>;
      physicalDescription?: Array<{ label: string; content: string }>;
      notes?: Array<{ label: string; content: string }>;
      topic?: Array<{ label: string; content: string }>;
      setName?: Array<{ label: string; content: string }>;
      place?: Array<{ label: string; content: string }>;
    };
    indexedStructured?: {
      date?: string[];
      name?: string[];
      topic?: string[];
      place?: string[];
      object_type?: string[];
      geoLocation?: Array<{ L1?: { type: string; content: string } }>;
    };
  };
}

// =============================================================================
// SMITHSONIAN UNIT CODES → READABLE NAMES
// =============================================================================

const UNIT_NAMES: Record<string, string> = {
  SAAM: "Smithsonian American Art Museum",
  HMSG: "Hirshhorn Museum and Sculpture Garden",
  NASM: "National Air and Space Museum",
  NMNH: "National Museum of Natural History",
  NMAH: "National Museum of American History",
  NMAAHC: "National Museum of African American History and Culture",
  NPG: "National Portrait Gallery",
  FSG: "Freer Gallery of Art & Arthur M. Sackler Gallery",
  CHNDM: "Cooper Hewitt, Smithsonian Design Museum",
  ACM: "Anacostia Community Museum",
  AAA: "Archives of American Art",
  NZP: "Smithsonian National Zoo",
  NPM: "National Postal Museum",
  NMAI: "National Museum of the American Indian",
  SIA: "Smithsonian Institution Archives",
};

function unitCodeToName(code: string): string {
  return UNIT_NAMES[code] || `Smithsonian — ${code}`;
}

// =============================================================================
// MAPPING HELPERS
// =============================================================================

function extractFreetextField(
  freetext: SmithsonianRow["content"]["freetext"],
  key: keyof NonNullable<SmithsonianRow["content"]["freetext"]>,
): string | undefined {
  if (!freetext?.[key]?.length) return undefined;
  return freetext[key]![0].content;
}

function extractImageUrl(row: SmithsonianRow): string | undefined {
  const media = row.content.descriptiveNonRepeating?.online_media?.media;
  if (!media?.length) return undefined;

  const image = media.find((m) => m.type === "Images" || m.type?.startsWith("Image"));
  return image?.thumbnail || image?.content || media[0].thumbnail || media[0].content;
}

function rowToArtwork(row: SmithsonianRow, sectionName: string): MuseumArtwork {
  const freetext = row.content.freetext;
  const indexed = row.content.indexedStructured;

  const title = row.title || row.content.descriptiveNonRepeating?.title?.content || "Untitled";
  const artist = extractFreetextField(freetext, "name") || indexed?.name?.[0];
  const date = extractFreetextField(freetext, "date") || indexed?.date?.[0];
  const medium = extractFreetextField(freetext, "physicalDescription");
  const description = extractFreetextField(freetext, "notes");
  const imageUrl = extractImageUrl(row);

  return {
    id: row.id,
    title,
    artist,
    date,
    medium,
    description,
    imageUrl,
    sourceUrl: row.url || row.content.descriptiveNonRepeating?.record_link,
    galleryTitle: sectionName,
    galleryId: row.unitCode?.toLowerCase() || "general",
    provenance: "museum-verified",
  };
}

// =============================================================================
// PROVIDER IMPLEMENTATION
// =============================================================================

const SI_API_BASE = "https://api.si.edu/openaccess/api/v1.0/search";

const SMITHSONIAN_MUSEUM_IDS = [
  "smithsonian", "saam", "hirshhorn", "nasm", "nmnh", "nmah",
  "nmaahc", "npg", "freer-sackler", "cooperhewitt",
];

export const smithsonianProvider: MuseumProvider = {
  id: "smithsonian",
  name: "Smithsonian Open Access",
  supportedMuseums: SMITHSONIAN_MUSEUM_IDS,

  async resolve(query: string): Promise<ResolveResult> {
    const q = query.toLowerCase();
    const matches: MuseumSearchResult[] = [];

    if (/smithsonian|american art|hirshhorn|air.*space|natural history.*dc/i.test(q)) {
      matches.push({
        id: "smithsonian",
        name: "Smithsonian American Art Museum",
        city: "Washington D.C.",
        country: "USA",
        address: "8th and G Streets NW, Washington, D.C. 20004",
        provenance: "museum-verified",
        hasLocalData: true,
      });
    }

    return { success: true, museums: matches };
  },

  async sync(museumId: string, _forceRefresh = false): Promise<SyncResult> {
    if (!SMITHSONIAN_MUSEUM_IDS.includes(museumId)) {
      return { success: false, error: `Provider does not handle museum: ${museumId}` };
    }

    try {
      const data = await fetchSmithsonianData(museumId);
      return { success: true, museum: data };
    } catch (err) {
      return {
        success: false,
        error: `Smithsonian sync failed: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  },
};

/**
 * Fetch Smithsonian data for a given museum ID.
 * Uses the Open Access search endpoint.
 */
export async function fetchSmithsonianData(museumId: string): Promise<MuseumData> {
  const unitFilter = museumId === "smithsonian" ? "SAAM" : museumId.toUpperCase();

  const params = new URLSearchParams({
    q: `unit_code:${unitFilter} AND online_media_type:Images`,
    start: "0",
    rows: "100",
  });

  const url = `${SI_API_BASE}?${params.toString()}`;

  const response = await fetch(url, {
    signal: AbortSignal.timeout(15000),
    headers: { Accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`Smithsonian API returned ${response.status}`);
  }

  const json = (await response.json()) as SmithsonianSearchResponse;
  const rows = json.response?.rows || [];

  const sectionMap = new Map<string, MuseumArtwork[]>();

  for (const row of rows) {
    const unitCode = row.unitCode || row.content.descriptiveNonRepeating?.unit_code || "GENERAL";
    const sectionName = unitCodeToName(unitCode);
    const artwork = rowToArtwork(row, sectionName);

    const existing = sectionMap.get(sectionName) || [];
    existing.push(artwork);
    sectionMap.set(sectionName, existing);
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
    id: museumId,
    name: unitCodeToName(unitFilter),
    city: "Washington D.C.",
    address: "8th and G Streets NW, Washington, D.C. 20004",
    website: "https://americanart.si.edu",
    sections,
    syncMeta: {
      lastSyncedAt: new Date().toISOString(),
      sources: [
        { type: "api", name: "Smithsonian Open Access API", url: SI_API_BASE },
      ],
      artworkCount: rows.length,
      sectionCount: sections.length,
      isStale: false,
    },
  };
}

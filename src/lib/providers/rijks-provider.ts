/**
 * Rijksmuseum Museum Provider
 * Uses the Rijksmuseum API: https://www.rijksmuseum.nl/api/
 *
 * Requires RIJKS_API_KEY environment variable.
 *
 * Persistence strategy:
 *   L1: In-process TTL cache (10 min) — avoids DB round-trips for hot reads
 *   L2: Postgres via Prisma (Museum + Gallery + MuseumObject rows)
 *   L3: Rijksmuseum REST API — fetched on cold start or forced refresh
 *
 * The Rijksmuseum collection API returns artObjects grouped by type (painting,
 * drawing, print, etc.). We make a few type-scoped requests to build
 * MuseumSection[] with real data, then optionally fetch detail records for
 * richer descriptions.
 */

import { safeFetch } from "@/lib/safe-fetch";
import { prisma } from "@/lib/db";
import { env } from "@/lib/env";
import type {
  MuseumProvider,
  ResolveResult,
  SyncResult,
  MuseumData,
  MuseumSection,
  MuseumArtwork,
  MuseumSource,
} from "./types";
import { isStale } from "./types";
import { TTLCache } from "./ttl-cache";

const RIJKS_BASE_URL = "https://www.rijksmuseum.nl/api/en/collection";

// =============================================================================
// Rijksmuseum API response types
// =============================================================================

interface RijksWebImage {
  guid: string;
  offsetPercentageX: number;
  offsetPercentageY: number;
  width: number;
  height: number;
  url: string;
}

interface RijksArtObject {
  links: { self: string; web: string };
  id: string;
  objectNumber: string;
  title: string;
  hasImage: boolean;
  principalOrFirstMaker: string;
  longTitle: string;
  showImage: boolean;
  permitDownload: boolean;
  webImage: RijksWebImage | null;
  headerImage: RijksWebImage | null;
}

interface RijksCollectionResponse {
  elapsedMilliseconds: number;
  count: number;
  artObjects: RijksArtObject[];
}

/** Detail endpoint response — richer data per object */
interface RijksDetailDating {
  presentingDate: string;
  sortingDate: number;
  period: number;
  yearEarly: number;
  yearLate: number;
}

interface RijksDetailObject {
  id: string;
  objectNumber: string;
  title: string;
  description: string | null;
  objectTypes: string[];
  objectCollection: string[];
  principalMaker: string;
  principalMakers: Array<{
    name: string;
    placeOfBirth: string | null;
    dateOfBirth: string | null;
    dateOfDeath: string | null;
    nationality: string | null;
  }>;
  plaqueDescriptionEnglish: string | null;
  materials: string[];
  techniques: string[];
  dating: RijksDetailDating | null;
  dimensions: Array<{ unit: string; type: string; value: string }>;
  physicalMedium: string | null;
  location: string | null;
  webImage: RijksWebImage | null;
  hasImage: boolean;
  showImage: boolean;
}

interface RijksDetailResponse {
  artObject: RijksDetailObject;
}

/**
 * Collection types to fetch as sections.
 * Each becomes a MuseumSection.
 */
const COLLECTION_TYPES: Array<{ type: string; label: string; pageSize: number }> = [
  { type: "painting", label: "Paintings", pageSize: 20 },
  { type: "print", label: "Prints & Drawings", pageSize: 10 },
  { type: "photograph", label: "Photography", pageSize: 8 },
  { type: "furniture", label: "Furniture & Decorative Arts", pageSize: 8 },
  { type: "sculpture", label: "Sculpture", pageSize: 8 },
];

/** Max detail fetches (for richer descriptions) */
const MAX_DETAIL_FETCHES = 15;

// =============================================================================
// L1 hot cache (10-minute TTL, per-process)
// =============================================================================

const museumDataCache = new TTLCache<MuseumData>({ ttlMs: 10 * 60 * 1000 });

// =============================================================================
// HELPERS
// =============================================================================

function getApiKey(): string | undefined {
  return env.RIJKS_API_KEY;
}

/**
 * Extract a rough date from the Rijksmuseum longTitle.
 * longTitle typically looks like: "The Night Watch, Rembrandt van Rijn, 1642"
 */
function extractDateFromLongTitle(longTitle: string): string | undefined {
  // Match a 4-digit year or date range like "1642" or "c. 1655"
  const match = longTitle.match(/\b(c\.\s*)?\d{4}(\s*[-–]\s*(c\.\s*)?\d{4})?\b/);
  return match ? match[0] : undefined;
}

// =============================================================================
// PERSISTENCE: Read assembled MuseumData from Postgres
// =============================================================================

/**
 * Load the full MuseumData payload for the Rijksmuseum from Postgres.
 */
async function loadFromDatabase(): Promise<MuseumData | undefined> {
  try {
    const museum = await prisma.museum.findUnique({
      where: { externalId: "rijks" },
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

    const sections: MuseumSection[] = museum.galleries
      .filter((g) => g.objects.length > 0)
      .map((gallery) => ({
        id: gallery.galleryNumber ? `type_${gallery.galleryNumber}` : gallery.id,
        name: gallery.name,
        floor: gallery.floor ?? undefined,
        description: gallery.description ?? undefined,
        artworks: gallery.objects.map((obj): MuseumArtwork => ({
          id: obj.externalId ?? obj.id,
          title: obj.title,
          artist: obj.artist ?? undefined,
          date: obj.date ?? undefined,
          medium: obj.medium ?? undefined,
          description: obj.shortDescription ?? obj.description ?? undefined,
          imageUrl: obj.primaryImageUrl ?? undefined,
          galleryTitle: gallery.name,
          galleryId: gallery.galleryNumber ?? gallery.id,
          provenance: obj.dataSource === "museum-api" ? "museum-verified" : "general-context",
        })),
        provenance: "museum-verified",
      }));

    // Ensure entrance section exists
    if (!sections.find((s) => s.id === "entrance")) {
      sections.unshift({
        id: "entrance",
        name: "Main Entrance Hall",
        floor: "Ground Floor",
        description:
          "Welcome to the Rijksmuseum — the museum of the Netherlands, home to Rembrandt, Vermeer, and 800 years of Dutch art and history.",
        artworks: [],
        provenance: "museum-verified",
      });
    }

    const museumData: MuseumData = {
      id: "rijks",
      name: museum.name,
      city: museum.city,
      address: museum.address ?? undefined,
      description:
        "The Rijksmuseum is the museum of the Netherlands, dedicated to arts and history, housing masterpieces by Rembrandt, Vermeer, and more.",
      website: museum.officialWebsite ?? "https://www.rijksmuseum.nl",
      sections: sections.slice(0, 12),
      syncMeta: {
        lastSyncedAt: museum.lastSyncedAt.toISOString(),
        sources: [
          {
            type: "api",
            name: "Rijksmuseum Collection API",
            url: "https://www.rijksmuseum.nl/api",
            lastFetched: museum.lastSyncedAt.toISOString(),
          },
        ],
        artworkCount: museum.objectCount,
        sectionCount: sections.length,
        isStale: isStale(museum.lastSyncedAt.toISOString()),
      },
    };

    return museumData;
  } catch (err) {
    console.error("[Rijks Provider] Failed to load from database:", err);
    return undefined;
  }
}

// =============================================================================
// PERSISTENCE: Write fetched data to Postgres
// =============================================================================

/**
 * Upsert Museum, Gallery (by collection type), and MuseumObject rows.
 */
async function persistToDatabase(
  sectionEntries: Array<{
    type: string;
    label: string;
    artObjects: RijksArtObject[];
    details: Map<string, RijksDetailObject>;
  }>,
): Promise<void> {
  try {
    // 1. Upsert Museum row
    const totalObjects = sectionEntries.reduce((sum, s) => sum + s.artObjects.length, 0);

    const museum = await prisma.museum.upsert({
      where: { externalId: "rijks" },
      update: {
        name: "Rijksmuseum",
        city: "Amsterdam",
        country: "Netherlands",
        address: "Museumstraat 1, 1071 XX Amsterdam",
        officialWebsite: "https://www.rijksmuseum.nl",
        apiEndpoint: "https://www.rijksmuseum.nl/api",
        lastSyncedAt: new Date(),
        syncStatus: "synced",
        syncError: null,
        galleryCount: sectionEntries.length,
        objectCount: totalObjects,
      },
      create: {
        externalId: "rijks",
        name: "Rijksmuseum",
        city: "Amsterdam",
        country: "Netherlands",
        address: "Museumstraat 1, 1071 XX Amsterdam",
        officialWebsite: "https://www.rijksmuseum.nl",
        apiEndpoint: "https://www.rijksmuseum.nl/api",
        lastSyncedAt: new Date(),
        syncStatus: "synced",
        galleryCount: sectionEntries.length,
        objectCount: totalObjects,
      },
    });

    const museumId = museum.id;

    // 2. Upsert Gallery rows keyed by collection type
    const galleryIdMap = new Map<string, string>();

    for (const section of sectionEntries) {
      const galleryNumber = section.type;
      const upserted = await prisma.gallery.upsert({
        where: {
          museumId_galleryNumber: { museumId, galleryNumber },
        },
        update: {
          name: section.label,
        },
        create: {
          museumId,
          galleryNumber,
          name: section.label,
        },
      });
      galleryIdMap.set(section.type, upserted.id);
    }

    // 3. Upsert MuseumObject rows
    for (const section of sectionEntries) {
      const galleryDbId = galleryIdMap.get(section.type);

      for (const artObj of section.artObjects) {
        const externalId = `rijks_${artObj.objectNumber}`;
        const detail = section.details.get(artObj.objectNumber);
        const dateStr = detail?.dating?.presentingDate
          ?? extractDateFromLongTitle(artObj.longTitle);

        await prisma.museumObject.upsert({
          where: {
            museumId_externalId: { museumId, externalId },
          },
          update: {
            title: artObj.title,
            artist: artObj.principalOrFirstMaker || undefined,
            date: dateStr ?? undefined,
            medium: detail?.physicalMedium ?? undefined,
            description: detail?.description ?? undefined,
            shortDescription: detail?.plaqueDescriptionEnglish ?? undefined,
            primaryImageUrl: artObj.webImage?.url ?? undefined,
            galleryId: galleryDbId ?? undefined,
            galleryLocation: detail?.location ?? undefined,
            isOnView: true,
            objectType: section.type,
            dataSource: "museum-api",
            sourceUrl: artObj.links?.web ?? `https://www.rijksmuseum.nl/en/collection/${artObj.objectNumber}`,
            confidence: 0.95,
          },
          create: {
            museumId,
            externalId,
            title: artObj.title,
            artist: artObj.principalOrFirstMaker || undefined,
            date: dateStr ?? undefined,
            medium: detail?.physicalMedium ?? undefined,
            description: detail?.description ?? undefined,
            shortDescription: detail?.plaqueDescriptionEnglish ?? undefined,
            primaryImageUrl: artObj.webImage?.url ?? undefined,
            galleryId: galleryDbId ?? undefined,
            galleryLocation: detail?.location ?? undefined,
            isOnView: true,
            objectType: section.type,
            dataSource: "museum-api",
            sourceUrl: artObj.links?.web ?? `https://www.rijksmuseum.nl/en/collection/${artObj.objectNumber}`,
            confidence: 0.95,
          },
        });
      }
    }

    console.log(
      `[Rijks Provider] Persisted to Postgres: ${sectionEntries.length} sections, ${totalObjects} objects`,
    );
  } catch (err) {
    console.error("[Rijks Provider] Failed to persist to database:", err);
  }
}

// =============================================================================
// PROVIDER IMPLEMENTATION
// =============================================================================

export const rijksProvider: MuseumProvider = {
  id: "rijks",
  name: "Rijksmuseum",
  supportedMuseums: ["rijks"],

  async resolve(query: string): Promise<ResolveResult> {
    const q = query.toLowerCase();

    const matches =
      q.includes("rijks") ||
      q.includes("amsterdam") ||
      q.includes("rembrandt") ||
      q.includes("vermeer") ||
      q.includes("dutch masters");

    if (!matches) {
      return { success: true, museums: [] };
    }

    const existingData = await getRijksSyncedData();

    return {
      success: true,
      museums: [
        {
          id: "rijks",
          name: "Rijksmuseum",
          city: "Amsterdam",
          country: "Netherlands",
          address: "Museumstraat 1, 1071 XX Amsterdam",
          provenance: existingData ? "museum-verified" : "general-context",
          hasLocalData: !!existingData,
          syncMeta: existingData?.syncMeta,
        },
      ],
    };
  },

  async sync(museumId: string, forceRefresh = false): Promise<SyncResult> {
    if (museumId !== "rijks") {
      return { success: false, error: "This provider only supports the Rijksmuseum" };
    }

    const apiKey = getApiKey();
    if (!apiKey) {
      console.error("[Rijks Provider] RIJKS_API_KEY environment variable is not set.");
      return {
        success: false,
        error: "Rijksmuseum API key (RIJKS_API_KEY) is not configured.",
      };
    }

    // ── Check L1 cache first (fastest) ──
    if (!forceRefresh) {
      const cached = museumDataCache.get("rijks");
      if (cached && !isStale(cached.syncMeta.lastSyncedAt)) {
        console.log("[Rijks Provider] L1 cache hit (TTL).");
        return { success: true, museum: cached };
      }
    }

    // ── Check L2: Postgres ──
    if (!forceRefresh) {
      const dbData = await loadFromDatabase();
      if (dbData && !isStale(dbData.syncMeta.lastSyncedAt)) {
        console.log("[Rijks Provider] L2 Postgres hit (last synced:", dbData.syncMeta.lastSyncedAt, ").");
        museumDataCache.set("rijks", dbData);
        return { success: true, museum: dbData };
      }
    }

    // ── L3: Fetch from Rijksmuseum API ──
    console.log("[Rijks Provider] L3 API fetch (forceRefresh=", forceRefresh, ")...");

    try {
      // 1. Fetch artObjects by collection type (parallel requests)
      const sectionResults = await Promise.all(
        COLLECTION_TYPES.map(async ({ type, label, pageSize }) => {
          const url = `${RIJKS_BASE_URL}?key=${apiKey}&ps=${pageSize}&type=${type}&toppieces=True&imgonly=True&s=relevance`;
          const result = await safeFetch<RijksCollectionResponse>(url, { timeout: 15_000 });

          return {
            type,
            label,
            artObjects: result.success && result.data ? result.data.artObjects : [],
          };
        }),
      );

      // Filter out empty sections
      const populatedSections = sectionResults.filter((s) => s.artObjects.length > 0);

      if (populatedSections.length === 0) {
        console.warn("[Rijks Provider] No artworks returned, using fallback.");
        return createFallbackData();
      }

      // 2. Fetch details for top artworks (limited to MAX_DETAIL_FETCHES)
      const detailObjectNumbers: Array<{ objectNumber: string; sectionType: string }> = [];

      for (const section of populatedSections) {
        for (const artObj of section.artObjects.slice(0, 5)) {
          if (detailObjectNumbers.length < MAX_DETAIL_FETCHES) {
            detailObjectNumbers.push({
              objectNumber: artObj.objectNumber,
              sectionType: section.type,
            });
          }
        }
      }

      const detailMap = new Map<string, RijksDetailObject>();

      const detailPromises = detailObjectNumbers.map(async ({ objectNumber }) => {
        const url = `https://www.rijksmuseum.nl/api/en/collection/${objectNumber}?key=${apiKey}`;
        const result = await safeFetch<RijksDetailResponse>(url, { timeout: 15_000 });
        if (result.success && result.data?.artObject) {
          detailMap.set(objectNumber, result.data.artObject);
        }
      });

      await Promise.all(detailPromises);

      // ── Persist to Postgres (L2) in the background ──
      const persistEntries = populatedSections.map((s) => ({
        ...s,
        details: detailMap,
      }));
      persistToDatabase(persistEntries).catch(() => {});

      // ── Build the MuseumData payload for immediate return ──
      const sections: MuseumSection[] = [];

      // Add entrance section
      sections.push({
        id: "entrance",
        name: "Main Entrance Hall",
        floor: "Ground Floor",
        description:
          "Welcome to the Rijksmuseum — the museum of the Netherlands, home to Rembrandt, Vermeer, and 800 years of Dutch art and history.",
        artworks: [],
        provenance: "museum-verified",
      });

      // Add type-based sections with artworks
      let totalArtworks = 0;

      for (const section of populatedSections) {
        const artworks: MuseumArtwork[] = section.artObjects.map((artObj) => {
          const detail = detailMap.get(artObj.objectNumber);
          const dateStr = detail?.dating?.presentingDate
            ?? extractDateFromLongTitle(artObj.longTitle);

          return {
            id: `rijks_${artObj.objectNumber}`,
            title: artObj.title,
            artist: artObj.principalOrFirstMaker || undefined,
            date: dateStr ?? undefined,
            medium: detail?.physicalMedium ?? undefined,
            description: detail?.plaqueDescriptionEnglish ?? detail?.description ?? undefined,
            imageUrl: artObj.webImage?.url ?? undefined,
            webImageUrl: artObj.webImage?.url ?? undefined,
            isPublicDomain: artObj.permitDownload ?? undefined,
            sourceUrl: artObj.links?.web ?? undefined,
            galleryTitle: section.label,
            galleryId: section.type,
            provenance: "museum-verified" as const,
          };
        });

        totalArtworks += artworks.length;

        sections.push({
          id: `type_${section.type}`,
          name: section.label,
          artworks: artworks.slice(0, 8),
          provenance: "museum-verified",
        });
      }

      // Ensure we have at least 6 sections
      if (sections.length < 6) {
        const fallbackSections = getFallbackSections();
        for (const section of fallbackSections) {
          if (!sections.find((s) => s.name === section.name)) {
            sections.push(section);
            if (sections.length >= 8) break;
          }
        }
      }

      const sources: MuseumSource[] = [
        {
          type: "api",
          name: "Rijksmuseum Collection API",
          url: "https://www.rijksmuseum.nl/api",
          lastFetched: new Date().toISOString(),
        },
      ];

      const museumData: MuseumData = {
        id: "rijks",
        name: "Rijksmuseum",
        city: "Amsterdam",
        address: "Museumstraat 1, 1071 XX Amsterdam",
        description:
          "The Rijksmuseum is the museum of the Netherlands, dedicated to arts and history, housing masterpieces by Rembrandt, Vermeer, and more.",
        website: "https://www.rijksmuseum.nl",
        sections: sections.slice(0, 12),
        syncMeta: {
          lastSyncedAt: new Date().toISOString(),
          sources,
          artworkCount: totalArtworks,
          sectionCount: sections.length,
          isStale: false,
        },
      };

      // Warm L1 cache
      museumDataCache.set("rijks", museumData);

      console.log(
        `[Rijks Provider] Successfully synced: ${sections.length} sections, ${totalArtworks} artworks`,
      );

      return { success: true, museum: museumData };
    } catch (err) {
      console.error("[Rijks Provider] Sync error:", err);
      return createFallbackData();
    }
  },
};

// =============================================================================
// FALLBACK DATA (when API is unavailable)
// =============================================================================

function createFallbackData(): SyncResult {
  const fallbackSections = getFallbackSections();

  const museumData: MuseumData = {
    id: "rijks",
    name: "Rijksmuseum",
    city: "Amsterdam",
    address: "Museumstraat 1, 1071 XX Amsterdam",
    description:
      "The Rijksmuseum is the museum of the Netherlands, dedicated to arts and history, housing masterpieces by Rembrandt, Vermeer, and more.",
    website: "https://www.rijksmuseum.nl",
    sections: fallbackSections,
    syncMeta: {
      lastSyncedAt: new Date().toISOString(),
      sources: [
        {
          type: "manual",
          name: "Fallback Data",
          lastFetched: new Date().toISOString(),
        },
      ],
      artworkCount: 0,
      sectionCount: fallbackSections.length,
      isStale: false,
    },
  };

  museumDataCache.set("rijks", museumData);
  return { success: true, museum: museumData };
}

function getFallbackSections(): MuseumSection[] {
  return [
    {
      id: "entrance",
      name: "Main Entrance Hall",
      floor: "Ground Floor",
      description:
        "Welcome to the Rijksmuseum, the museum of the Netherlands, located at the heart of Amsterdam's Museum Quarter.",
      artworks: [],
      provenance: "general-context",
    },
    {
      id: "gallery_of_honour",
      name: "Gallery of Honour",
      floor: "2nd Floor",
      description:
        "The heart of the Rijksmuseum, featuring masterpieces of the Dutch Golden Age including Vermeer and Rembrandt.",
      artworks: [
        {
          id: "rijks_fallback_1",
          title: "The Night Watch",
          artist: "Rembrandt van Rijn",
          date: "1642",
          description:
            "Rembrandt's most famous painting — a monumental group portrait of a civic guard company, full of movement and drama.",
          provenance: "general-context",
        },
        {
          id: "rijks_fallback_2",
          title: "The Milkmaid",
          artist: "Johannes Vermeer",
          date: "c. 1660",
          description:
            "Vermeer's quietly iconic depiction of a domestic scene, celebrated for its luminous quality of light.",
          provenance: "general-context",
        },
      ],
      provenance: "general-context",
    },
    {
      id: "golden_age",
      name: "Dutch Golden Age",
      floor: "2nd Floor",
      description:
        "Paintings and objects from the Netherlands' 17th-century Golden Age of trade, science, and art.",
      artworks: [
        {
          id: "rijks_fallback_3",
          title: "The Merry Drinker",
          artist: "Frans Hals",
          date: "c. 1628–1630",
          description:
            "A vivid portrait capturing the spontaneous joy of a man raising his glass.",
          provenance: "general-context",
        },
      ],
      provenance: "general-context",
    },
    {
      id: "asian_pavilion",
      name: "Asian Pavilion",
      floor: "Ground Floor",
      description:
        "Art from Asian cultures spanning several thousand years.",
      artworks: [],
      provenance: "general-context",
    },
    {
      id: "special_collections",
      name: "Special Collections",
      floor: "1st Floor",
      description:
        "Delftware, ship models, doll's houses, and other remarkable objects from the Rijksmuseum's vast collection.",
      artworks: [],
      provenance: "general-context",
    },
    {
      id: "prints",
      name: "Prints & Drawings",
      floor: "1st Floor",
      description:
        "Works on paper from the collection of over 700,000 prints and drawings.",
      artworks: [],
      provenance: "general-context",
    },
  ];
}

// =============================================================================
// PUBLIC ACCESSOR
// =============================================================================

/**
 * Get synced Rijksmuseum data.
 *
 * Lookup order: L1 (TTL cache) → L2 (Postgres) → undefined.
 */
export async function getRijksSyncedData(): Promise<MuseumData | undefined> {
  // L1: hot cache
  const cached = museumDataCache.get("rijks");
  if (cached) return cached;

  // L2: Postgres
  const dbData = await loadFromDatabase();
  if (dbData) {
    museumDataCache.set("rijks", dbData);
    return dbData;
  }

  return undefined;
}

/**
 * Art Institute of Chicago (AIC) Museum Provider
 * Uses the AIC's public API: https://api.artic.edu/docs/
 *
 * Persistence strategy:
 *   L1: In-process TTL cache (10 min) — avoids DB round-trips for hot reads
 *   L2: Postgres via Prisma (Museum + Gallery + MuseumObject rows)
 *   L3: AIC REST API — fetched on cold start or forced refresh
 */

import { safeFetch } from "@/lib/safe-fetch";
import { prisma } from "@/lib/db";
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

const AIC_BASE_URL = "https://api.artic.edu/api/v1";

// =============================================================================
// AIC API response types
// =============================================================================

interface AICPagination {
  total: number;
  limit: number;
  offset: number;
  total_pages: number;
  current_page: number;
}

interface AICArtwork {
  id: number;
  title: string;
  artist_title: string | null;
  date_display: string | null;
  medium_display: string | null;
  description: string | null;
  short_description: string | null;
  image_id: string | null;
  gallery_title: string | null;
  gallery_id: number | null;
  is_on_view: boolean;
  is_public_domain?: boolean;
}

interface AICArtworksResponse {
  data: AICArtwork[];
  pagination: AICPagination;
  config: {
    iiif_url: string;
  };
}

interface AICGallery {
  id: number;
  title: string;
  floor: string | null;
}

interface AICGalleriesResponse {
  data: AICGallery[];
  pagination: AICPagination;
}

// =============================================================================
// L1 hot cache (10-minute TTL, per-process)
// =============================================================================

const museumDataCache = new TTLCache<MuseumData>({ ttlMs: 10 * 60 * 1000 });

// =============================================================================
// PERSISTENCE: Read assembled MuseumData from Postgres
// =============================================================================

/**
 * Load the full MuseumData payload for AIC from Postgres.
 * Returns undefined if no Museum row exists or if it has never been synced.
 */
async function loadFromDatabase(): Promise<MuseumData | undefined> {
  try {
    const museum = await prisma.museum.findUnique({
      where: { externalId: "aic" },
      include: {
        galleries: {
          include: {
            objects: {
              where: { isOnView: true },
              orderBy: { title: "asc" },
              take: 5, // mirror the per-section cap from the old code
            },
          },
          orderBy: { name: "asc" },
        },
      },
    });

    if (!museum || !museum.lastSyncedAt) return undefined;

    // Assemble MuseumSection[] from Gallery + MuseumObject rows
    const sections: MuseumSection[] = museum.galleries
      .filter((g) => g.objects.length > 0)
      .map((gallery) => ({
        id: gallery.galleryNumber ? `gallery_${gallery.galleryNumber}` : gallery.id,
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
        name: "Michigan Avenue Entrance",
        floor: "Main Level",
        description:
          "Welcome to the Art Institute of Chicago, home to a collection spanning 5,000 years of art.",
        artworks: [],
        provenance: "museum-verified",
      });
    }

    const museumData: MuseumData = {
      id: "aic",
      name: museum.name,
      city: museum.city,
      address: museum.address ?? undefined,
      description:
        "The Art Institute of Chicago is one of the oldest and largest art museums in the United States.",
      website: museum.officialWebsite ?? "https://www.artic.edu",
      sections: sections.slice(0, 10),
      syncMeta: {
        lastSyncedAt: museum.lastSyncedAt.toISOString(),
        sources: [
          {
            type: "api",
            name: "Art Institute of Chicago API",
            url: "https://api.artic.edu",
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
    console.error("[AIC Provider] Failed to load from database:", err);
    return undefined;
  }
}

// =============================================================================
// PERSISTENCE: Write fetched data to Postgres
// =============================================================================

/**
 * Upsert the Museum, Gallery, and MuseumObject rows from a fresh AIC API sync.
 */
async function persistToDatabase(
  galleries: AICGallery[],
  artworks: AICArtwork[],
  iiifUrl: string,
): Promise<void> {
  try {
    // 1. Upsert Museum row
    const museum = await prisma.museum.upsert({
      where: { externalId: "aic" },
      update: {
        name: "Art Institute of Chicago",
        city: "Chicago",
        country: "USA",
        address: "111 S Michigan Ave, Chicago, IL 60603",
        officialWebsite: "https://www.artic.edu",
        apiEndpoint: "https://api.artic.edu/api/v1",
        lastSyncedAt: new Date(),
        syncStatus: "synced",
        syncError: null,
        galleryCount: galleries.length,
        objectCount: artworks.length,
      },
      create: {
        externalId: "aic",
        name: "Art Institute of Chicago",
        city: "Chicago",
        country: "USA",
        address: "111 S Michigan Ave, Chicago, IL 60603",
        officialWebsite: "https://www.artic.edu",
        apiEndpoint: "https://api.artic.edu/api/v1",
        lastSyncedAt: new Date(),
        syncStatus: "synced",
        galleryCount: galleries.length,
        objectCount: artworks.length,
      },
    });

    const museumId = museum.id;

    // 2. Upsert Gallery rows — build a lookup map galleryNumber → Gallery.id
    const galleryIdMap = new Map<string, string>();

    for (const g of galleries) {
      const galleryNumber = String(g.id);
      const upserted = await prisma.gallery.upsert({
        where: {
          museumId_galleryNumber: { museumId, galleryNumber },
        },
        update: {
          name: g.title,
          floor: g.floor ?? undefined,
        },
        create: {
          museumId,
          galleryNumber,
          name: g.title,
          floor: g.floor ?? undefined,
        },
      });
      galleryIdMap.set(galleryNumber, upserted.id);
    }

    // 3. Upsert MuseumObject rows with proper provenance
    for (const artwork of artworks) {
      const externalId = `aic_${artwork.id}`;
      const galleryDbId = artwork.gallery_id
        ? galleryIdMap.get(String(artwork.gallery_id))
        : undefined;

      await prisma.museumObject.upsert({
        where: {
          museumId_externalId: { museumId, externalId },
        },
        update: {
          title: artwork.title,
          artist: artwork.artist_title ?? undefined,
          date: artwork.date_display ?? undefined,
          medium: artwork.medium_display ?? undefined,
          description: artwork.description ?? undefined,
          shortDescription: artwork.short_description ?? undefined,
          primaryImageUrl: artwork.image_id
            ? `${iiifUrl}/${artwork.image_id}/full/400,/0/default.jpg`
            : undefined,
          galleryId: galleryDbId ?? undefined,
          galleryLocation: artwork.gallery_title ?? undefined,
          isOnView: artwork.is_on_view,
          dataSource: "museum-api",
          sourceUrl: `https://api.artic.edu/api/v1/artworks/${artwork.id}`,
          confidence: 0.95,
        },
        create: {
          museumId,
          externalId,
          title: artwork.title,
          artist: artwork.artist_title ?? undefined,
          date: artwork.date_display ?? undefined,
          medium: artwork.medium_display ?? undefined,
          description: artwork.description ?? undefined,
          shortDescription: artwork.short_description ?? undefined,
          primaryImageUrl: artwork.image_id
            ? `${iiifUrl}/${artwork.image_id}/full/400,/0/default.jpg`
            : undefined,
          galleryId: galleryDbId ?? undefined,
          galleryLocation: artwork.gallery_title ?? undefined,
          isOnView: artwork.is_on_view,
          dataSource: "museum-api",
          sourceUrl: `https://api.artic.edu/api/v1/artworks/${artwork.id}`,
          confidence: 0.95,
        },
      });
    }

    console.log(
      `[AIC Provider] Persisted to Postgres: ${galleries.length} galleries, ${artworks.length} objects`,
    );
  } catch (err) {
    // Log but don't throw — the caller still has in-memory data
    console.error("[AIC Provider] Failed to persist to database:", err);
  }
}

// =============================================================================
// PROVIDER IMPLEMENTATION
// =============================================================================

export const aicProvider: MuseumProvider = {
  id: "aic",
  name: "Art Institute of Chicago",
  supportedMuseums: ["aic"],

  async resolve(query: string): Promise<ResolveResult> {
    const normalizedQuery = query.toLowerCase();

    const matches =
      normalizedQuery.includes("art institute") ||
      normalizedQuery.includes("chicago") ||
      normalizedQuery.includes("aic");

    if (!matches) {
      return { success: true, museums: [] };
    }

    // Check L1 cache, then L2 (Postgres)
    const existingData = await getAICSyncedData();

    return {
      success: true,
      museums: [
        {
          id: "aic",
          name: "Art Institute of Chicago",
          city: "Chicago",
          address: "111 S Michigan Ave, Chicago, IL 60603",
          provenance: existingData ? "museum-verified" : "general-context",
          hasLocalData: !!existingData,
          syncMeta: existingData?.syncMeta,
        },
      ],
    };
  },

  async sync(museumId: string, forceRefresh = false): Promise<SyncResult> {
    if (museumId !== "aic") {
      return { success: false, error: "This provider only supports AIC" };
    }

    // ── Check L1 cache first (fastest) ──
    if (!forceRefresh) {
      const cached = museumDataCache.get("aic");
      if (cached && !isStale(cached.syncMeta.lastSyncedAt)) {
        console.log("[AIC Provider] L1 cache hit (TTL).");
        return { success: true, museum: cached };
      }
    }

    // ── Check L2: Postgres ──
    if (!forceRefresh) {
      const dbData = await loadFromDatabase();
      if (dbData && !isStale(dbData.syncMeta.lastSyncedAt)) {
        console.log("[AIC Provider] L2 Postgres hit (last synced:", dbData.syncMeta.lastSyncedAt, ").");
        museumDataCache.set("aic", dbData); // warm L1
        return { success: true, museum: dbData };
      }
    }

    // ── L3: Fetch from AIC API ──
    console.log("[AIC Provider] L3 API fetch (forceRefresh=", forceRefresh, ")...");

    try {
      // Fetch galleries first
      const galleriesResult = await safeFetch<AICGalleriesResponse>(
        `${AIC_BASE_URL}/galleries?limit=50&fields=id,title,floor`,
      );

      if (!galleriesResult.success || !galleriesResult.data) {
        console.warn("[AIC Provider] Galleries API failed:", galleriesResult.error);
      }

      const galleries =
        galleriesResult.success && galleriesResult.data
          ? galleriesResult.data.data
          : [];

      // Fetch highlight artworks (on view, with images)
      const artworksResult = await safeFetch<AICArtworksResponse>(
        `${AIC_BASE_URL}/artworks?limit=100&fields=id,title,artist_title,date_display,medium_display,description,short_description,image_id,gallery_title,gallery_id,is_on_view&query[term][is_on_view]=true`,
      );

      if (!artworksResult.success || !artworksResult.data) {
        console.error("[AIC Provider] Artworks API failed:", artworksResult.error);
        return createFallbackData();
      }

      const artworks = artworksResult.data.data;
      const iiifUrl = artworksResult.data.config.iiif_url;

      // ── Persist to Postgres (L2) in the background ──
      // Fire-and-forget so the response isn't blocked by DB writes.
      // Errors are logged inside persistToDatabase.
      persistToDatabase(galleries, artworks, iiifUrl).catch(() => {});

      // ── Build the MuseumData payload for immediate return ──
      const galleryMap = new Map<string, MuseumArtwork[]>();

      for (const artwork of artworks) {
        const galleryName = artwork.gallery_title || "On Display";

        if (!galleryMap.has(galleryName)) {
          galleryMap.set(galleryName, []);
        }

        const artworkData: MuseumArtwork = {
          id: `aic_${artwork.id}`,
          title: artwork.title,
          artist: artwork.artist_title || undefined,
          date: artwork.date_display || undefined,
          medium: artwork.medium_display || undefined,
          description:
            artwork.short_description || artwork.description || undefined,
          imageUrl: artwork.image_id
            ? `${iiifUrl}/${artwork.image_id}/full/400,/0/default.jpg`
            : undefined,
          imageId: artwork.image_id || undefined,
          isPublicDomain: artwork.is_public_domain ?? undefined,
          galleryTitle: artwork.gallery_title || undefined,
          galleryId: artwork.gallery_id?.toString(),
          provenance: "museum-verified",
        };

        galleryMap.get(galleryName)!.push(artworkData);
      }

      // Build sections from galleries
      const sections: MuseumSection[] = [];

      // Add entrance section
      sections.push({
        id: "entrance",
        name: "Michigan Avenue Entrance",
        floor: "Main Level",
        description:
          "Welcome to the Art Institute of Chicago, home to a collection spanning 5,000 years of art.",
        artworks: [],
        provenance: "museum-verified",
      });

      // Add gallery sections with artworks
      for (const gallery of galleries) {
        const galleryArtworks = galleryMap.get(gallery.title) || [];

        if (galleryArtworks.length > 0) {
          sections.push({
            id: `gallery_${gallery.id}`,
            name: gallery.title,
            floor: gallery.floor || undefined,
            artworks: galleryArtworks.slice(0, 5),
            provenance: "museum-verified",
          });
        }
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
          name: "Art Institute of Chicago API",
          url: "https://api.artic.edu",
          lastFetched: new Date().toISOString(),
        },
      ];

      const museumData: MuseumData = {
        id: "aic",
        name: "Art Institute of Chicago",
        city: "Chicago",
        address: "111 S Michigan Ave, Chicago, IL 60603",
        description:
          "The Art Institute of Chicago is one of the oldest and largest art museums in the United States.",
        website: "https://www.artic.edu",
        sections: sections.slice(0, 10),
        syncMeta: {
          lastSyncedAt: new Date().toISOString(),
          sources,
          artworkCount: artworks.length,
          sectionCount: sections.length,
          isStale: false,
        },
      };

      // Warm L1 cache
      museumDataCache.set("aic", museumData);

      console.log(
        `[AIC Provider] Successfully synced: ${sections.length} sections, ${artworks.length} artworks`,
      );

      return { success: true, museum: museumData };
    } catch (err) {
      console.error("[AIC Provider] Sync error:", err);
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
    id: "aic",
    name: "Art Institute of Chicago",
    city: "Chicago",
    address: "111 S Michigan Ave, Chicago, IL 60603",
    description:
      "The Art Institute of Chicago is one of the oldest and largest art museums in the United States.",
    website: "https://www.artic.edu",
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

  museumDataCache.set("aic", museumData);

  return { success: true, museum: museumData };
}

function getFallbackSections(): MuseumSection[] {
  return [
    {
      id: "entrance",
      name: "Michigan Avenue Entrance",
      floor: "Main Level",
      description:
        "The iconic bronze lions guard the entrance to this world-renowned museum.",
      artworks: [],
      provenance: "general-context",
    },
    {
      id: "impressionism",
      name: "Impressionism Gallery",
      floor: "Level 2",
      description:
        "Home to masterpieces by Monet, Renoir, Seurat, and other Impressionist masters.",
      artworks: [
        {
          id: "aic_fallback_1",
          title: "A Sunday on La Grande Jatte",
          artist: "Georges Seurat",
          date: "1884-1886",
          description:
            "Seurat's masterpiece of Pointillism depicting Parisians enjoying a sunny afternoon.",
          provenance: "general-context",
        },
      ],
      provenance: "general-context",
    },
    {
      id: "american",
      name: "American Art",
      floor: "Level 2",
      description:
        "American painting and sculpture from the colonial era to the mid-20th century.",
      artworks: [
        {
          id: "aic_fallback_2",
          title: "American Gothic",
          artist: "Grant Wood",
          date: "1930",
          description: "One of the most recognized images in American art.",
          provenance: "general-context",
        },
        {
          id: "aic_fallback_3",
          title: "Nighthawks",
          artist: "Edward Hopper",
          date: "1942",
          description:
            "An atmospheric painting of a late-night diner, capturing urban isolation.",
          provenance: "general-context",
        },
      ],
      provenance: "general-context",
    },
    {
      id: "modern",
      name: "Modern Wing",
      floor: "Level 3",
      description:
        "Modern and contemporary art in Renzo Piano's stunning gallery spaces.",
      artworks: [
        {
          id: "aic_fallback_4",
          title: "The Old Guitarist",
          artist: "Pablo Picasso",
          date: "1903-1904",
          description:
            "A haunting Blue Period masterpiece depicting a blind musician.",
          provenance: "general-context",
        },
      ],
      provenance: "general-context",
    },
    {
      id: "asian",
      name: "Asian Art",
      floor: "Level 1",
      description:
        "Art from China, Japan, Korea, and South and Southeast Asia.",
      artworks: [],
      provenance: "general-context",
    },
    {
      id: "photography",
      name: "Photography",
      floor: "Level 2",
      description: "One of the finest photography collections in the world.",
      artworks: [],
      provenance: "general-context",
    },
  ];
}

// =============================================================================
// PUBLIC ACCESSOR
// =============================================================================

/**
 * Get synced AIC museum data.
 *
 * Lookup order: L1 (TTL cache) → L2 (Postgres) → undefined.
 * This is an async function now because L2 requires a DB query.
 */
export async function getAICSyncedData(): Promise<MuseumData | undefined> {
  // L1: hot cache
  const cached = museumDataCache.get("aic");
  if (cached) return cached;

  // L2: Postgres
  const dbData = await loadFromDatabase();
  if (dbData) {
    museumDataCache.set("aic", dbData); // warm L1 for next call
    return dbData;
  }

  return undefined;
}

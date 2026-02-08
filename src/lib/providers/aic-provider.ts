/**
 * Art Institute of Chicago (AIC) Museum Provider
 * Uses the AIC's public API: https://api.artic.edu/docs/
 */

import { safeFetch } from "@/lib/safe-fetch";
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

const AIC_BASE_URL = "https://api.artic.edu/api/v1";

/**
 * AIC API response types
 */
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

/**
 * In-memory store for synced museum data
 * In production, use a database
 */
const syncedData = new Map<string, MuseumData>();

/**
 * Art Institute of Chicago provider implementation
 */
export const aicProvider: MuseumProvider = {
  id: "aic",
  name: "Art Institute of Chicago",
  supportedMuseums: ["aic"],

  async resolve(query: string): Promise<ResolveResult> {
    const normalizedQuery = query.toLowerCase();

    // Check if query matches AIC
    const matches =
      normalizedQuery.includes("art institute") ||
      normalizedQuery.includes("chicago") ||
      normalizedQuery.includes("aic");

    if (!matches) {
      return { success: true, museums: [] };
    }

    const existingData = syncedData.get("aic");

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

    // Check cache unless force refresh
    const existing = syncedData.get("aic");
    if (existing && !forceRefresh && !isStale(existing.syncMeta.lastSyncedAt)) {
      console.log("[AIC Provider] Using cached data (last synced:", existing.syncMeta.lastSyncedAt, ")");
      // Still return cached, but log that fresh data would be better
      if (forceRefresh) {
        console.log("[AIC Provider] Force refresh requested, fetching fresh data...");
      } else {
        return { success: true, museum: existing };
      }
    }

    console.log("[AIC Provider] Syncing from API (forceRefresh=", forceRefresh, ")...");

    try {
      // Fetch galleries first
      const galleriesResult = await safeFetch<AICGalleriesResponse>(
        `${AIC_BASE_URL}/galleries?limit=50&fields=id,title,floor`
      );

      if (!galleriesResult.success || !galleriesResult.data) {
        // Use fallback data if API fails, but log the error
        console.warn("[AIC Provider] Galleries API failed:", galleriesResult.error);
        console.warn("[AIC Provider] Using fallback data. For best experience, ensure internet connection is available.");
        // Still try to continue with artworks even if galleries fail
      }

      const galleries = galleriesResult.success && galleriesResult.data 
        ? galleriesResult.data.data 
        : [];

      // Fetch highlight artworks (on view, with images)
      const artworksResult = await safeFetch<AICArtworksResponse>(
        `${AIC_BASE_URL}/artworks?limit=100&fields=id,title,artist_title,date_display,medium_display,description,short_description,image_id,gallery_title,gallery_id,is_on_view&query[term][is_on_view]=true`
      );

      if (!artworksResult.success || !artworksResult.data) {
        console.error("[AIC Provider] Artworks API failed:", artworksResult.error);
        console.warn("[AIC Provider] Unable to fetch live data. Using fallback data.");
        console.warn("[AIC Provider] For accurate, up-to-date tours, please ensure internet connection is available.");
        return createFallbackData();
      }

      const artworks = artworksResult.data.data;
      const iiifUrl = artworksResult.data.config.iiif_url;

      // Group artworks by gallery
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
          description: artwork.short_description || artwork.description || undefined,
          imageUrl: artwork.image_id
            ? `${iiifUrl}/${artwork.image_id}/full/400,/0/default.jpg`
            : undefined,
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
        description: "Welcome to the Art Institute of Chicago, home to a collection spanning 5,000 years of art.",
        artworks: [],
        provenance: "museum-verified",
      });

      // Add gallery sections with artworks
      for (const gallery of galleries) {
        const galleryArtworks = galleryMap.get(gallery.title) || [];
        
        // Only include galleries with artworks
        if (galleryArtworks.length > 0) {
          sections.push({
            id: `gallery_${gallery.id}`,
            name: gallery.title,
            floor: gallery.floor || undefined,
            artworks: galleryArtworks.slice(0, 5), // Limit to 5 artworks per section
            provenance: "museum-verified",
          });
        }
      }

      // Ensure we have at least 6 sections
      if (sections.length < 6) {
        // Add fallback sections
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
        description: "The Art Institute of Chicago is one of the oldest and largest art museums in the United States.",
        website: "https://www.artic.edu",
        sections: sections.slice(0, 10), // Limit to 10 sections
        syncMeta: {
          lastSyncedAt: new Date().toISOString(),
          sources,
          artworkCount: artworks.length,
          sectionCount: sections.length,
          isStale: false,
        },
      };

      // Store in cache
      syncedData.set("aic", museumData);

      console.log(`[AIC Provider] Successfully synced fresh data: ${sections.length} sections, ${artworks.length} artworks`);
      console.log(`[AIC Provider] Data source: ${sources[0].url}, fetched at: ${museumData.syncMeta.lastSyncedAt}`);

      return { success: true, museum: museumData };
    } catch (err) {
      console.error("[AIC Provider] Sync error:", err);
      return createFallbackData();
    }
  },
};

/**
 * Create fallback data when API is unavailable
 */
function createFallbackData(): SyncResult {
  const fallbackSections = getFallbackSections();

  const museumData: MuseumData = {
    id: "aic",
    name: "Art Institute of Chicago",
    city: "Chicago",
    address: "111 S Michigan Ave, Chicago, IL 60603",
    description: "The Art Institute of Chicago is one of the oldest and largest art museums in the United States.",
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

  syncedData.set("aic", museumData);

  return { success: true, museum: museumData };
}

/**
 * Fallback section data
 */
function getFallbackSections(): MuseumSection[] {
  return [
    {
      id: "entrance",
      name: "Michigan Avenue Entrance",
      floor: "Main Level",
      description: "The iconic bronze lions guard the entrance to this world-renowned museum.",
      artworks: [],
      provenance: "general-context",
    },
    {
      id: "impressionism",
      name: "Impressionism Gallery",
      floor: "Level 2",
      description: "Home to masterpieces by Monet, Renoir, Seurat, and other Impressionist masters.",
      artworks: [
        {
          id: "aic_fallback_1",
          title: "A Sunday on La Grande Jatte",
          artist: "Georges Seurat",
          date: "1884-1886",
          description: "Seurat's masterpiece of Pointillism depicting Parisians enjoying a sunny afternoon.",
          provenance: "general-context",
        },
      ],
      provenance: "general-context",
    },
    {
      id: "american",
      name: "American Art",
      floor: "Level 2",
      description: "American painting and sculpture from the colonial era to the mid-20th century.",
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
          description: "An atmospheric painting of a late-night diner, capturing urban isolation.",
          provenance: "general-context",
        },
      ],
      provenance: "general-context",
    },
    {
      id: "modern",
      name: "Modern Wing",
      floor: "Level 3",
      description: "Modern and contemporary art in Renzo Piano's stunning gallery spaces.",
      artworks: [
        {
          id: "aic_fallback_4",
          title: "The Old Guitarist",
          artist: "Pablo Picasso",
          date: "1903-1904",
          description: "A haunting Blue Period masterpiece depicting a blind musician.",
          provenance: "general-context",
        },
      ],
      provenance: "general-context",
    },
    {
      id: "asian",
      name: "Asian Art",
      floor: "Level 1",
      description: "Art from China, Japan, Korea, and South and Southeast Asia.",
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

/**
 * Get synced museum data (for other parts of the app)
 */
export function getAICSyncedData(): MuseumData | undefined {
  return syncedData.get("aic");
}

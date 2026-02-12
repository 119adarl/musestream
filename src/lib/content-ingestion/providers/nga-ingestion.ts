/**
 * =============================================================================
 * NATIONAL GALLERY OF ART (NGA) — CONTENT INGESTION PROVIDER
 * =============================================================================
 * Uses the NGA Open Data API: https://www.nga.gov/open-access-images.html
 *
 * No API key required — public open data endpoint.
 * Tier 1 provider (official museum data)
 */

import type {
  ContentIngestionProvider,
  IngestionResult,
  MuseumIngestionData,
  GalleryIngestionData,
  ObjectIngestionData,
} from "../types";

const NGA_API_BASE = "https://api.nga.gov/art/search";
const NGA_WEBSITE = "https://www.nga.gov";

// =============================================================================
// NGA API TYPES
// =============================================================================

interface NGASearchResponse {
  message?: string;
  total?: number;
  data?: NGAArtwork[];
}

interface NGAArtwork {
  id: number;
  accessionnumber: string;
  title: string;
  displaydate: string;
  medium: string;
  dimensions: string;
  classification: string;
  attribution: string;
  artistnames: string[];
  locationdescription?: string;
  departmentabbr?: string;
  isvirtual: boolean;
  images?: Array<{
    iiifurl?: string;
    width?: number;
    height?: number;
  }>;
  url?: string;
}

// =============================================================================
// PROVIDER
// =============================================================================

export const ngaIngestionProvider: ContentIngestionProvider = {
  id: "nga-ingestion",
  name: "National Gallery of Art Ingestion",
  supportedMuseums: ["nga"],

  canHandle(museumId: string): boolean {
    return museumId === "nga";
  },

  async ingest(_museumId: string, _forceRefresh = false): Promise<IngestionResult> {
    const startTime = Date.now();
    const warnings: string[] = [];

    console.log("[NGA] Starting content ingestion...");

    try {
      const objects: ObjectIngestionData[] = [];
      const galleryMap = new Map<string, GalleryIngestionData>();

      // NGA API uses POST requests with JSON body for search
      // Fetch highlighted/on-view works in batches
      const pagesToFetch = 5;
      const pageSize = 50;

      for (let page = 0; page < pagesToFetch; page++) {
        const searchBody = {
          filters: [
            { field: "classification", operator: "is", value: "painting" },
          ],
          options: {
            size: pageSize,
            from: page * pageSize,
          },
        };

        const res = await fetch(NGA_API_BASE, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": "MuseStream/1.0 (Museum Tour Guide)",
          },
          body: JSON.stringify(searchBody),
        });

        if (!res.ok) {
          // NGA API may not match this exact shape — adapt or use fallback
          warnings.push(`NGA page ${page}: HTTP ${res.status}`);
          break;
        }

        let data: NGASearchResponse;
        try {
          data = await res.json();
        } catch {
          warnings.push(`NGA page ${page}: Invalid JSON response`);
          break;
        }

        if (!data.data?.length) break;

        for (const artwork of data.data) {
          // Extract image URLs from IIIF
          let primaryImage: string | undefined;
          let thumbnailImage: string | undefined;
          if (artwork.images?.[0]?.iiifurl) {
            const iiifBase = artwork.images[0].iiifurl;
            primaryImage = `${iiifBase}/full/843,/0/default.jpg`;
            thumbnailImage = `${iiifBase}/full/200,/0/default.jpg`;
          }

          // Extract gallery
          const location = artwork.locationdescription;
          if (location && !galleryMap.has(location)) {
            galleryMap.set(location, {
              name: location,
              description: `NGA gallery: ${location}`,
            });
          }

          objects.push({
            externalId: `nga_${artwork.id}`,
            accessionNumber: artwork.accessionnumber || undefined,
            title: artwork.title,
            artist: artwork.artistnames?.join(", ") || artwork.attribution || undefined,
            date: artwork.displaydate || undefined,
            medium: artwork.medium || undefined,
            dimensions: artwork.dimensions || undefined,
            objectType: artwork.classification || undefined,
            department: artwork.departmentabbr || undefined,
            isOnView: !artwork.isvirtual,
            galleryName: location || undefined,
            primaryImageUrl: primaryImage,
            thumbnailUrl: thumbnailImage,
            dataSource: "museum-api",
            sourceUrl: artwork.url || `${NGA_WEBSITE}/collection/art-object-page.${artwork.id}.html`,
            confidence: 0.90,
          });
        }

        console.log(`[NGA] Page ${page + 1}: ${data.data.length} objects (total: ${objects.length})`);
        await new Promise((r) => setTimeout(r, 300));
      }

      // If the API didn't return results (endpoint may differ), fall back gracefully
      if (objects.length === 0) {
        warnings.push(
          "NGA API returned no results. The API endpoint may have changed. " +
          "Consider using IIIF or web scraper fallback."
        );
      }

      const galleries = Array.from(galleryMap.values());

      const museum: MuseumIngestionData = {
        externalId: "nga",
        name: "National Gallery of Art",
        city: "Washington D.C.",
        country: "USA",
        address: "6th & Constitution Avenue NW, Washington, DC 20565",
        officialWebsite: NGA_WEBSITE,
        apiEndpoint: NGA_API_BASE,
        openingHours: {
          monday: "10:00 AM - 5:00 PM",
          tuesday: "10:00 AM - 5:00 PM",
          wednesday: "10:00 AM - 5:00 PM",
          thursday: "10:00 AM - 5:00 PM",
          friday: "10:00 AM - 5:00 PM",
          saturday: "10:00 AM - 5:00 PM",
          sunday: "11:00 AM - 6:00 PM",
        },
        floorCount: 2,
        entranceInfo: "West Building on the National Mall. East Building connected via underground walkway.",
      };

      const syncDurationMs = Date.now() - startTime;
      console.log(`[NGA] Complete: ${galleries.length} galleries, ${objects.length} objects (${syncDurationMs}ms)`);

      return {
        success: true,
        museum,
        galleries,
        objects,
        stats: {
          galleriesFound: galleries.length,
          objectsFound: objects.length,
          objectsOnView: objects.filter((o) => o.isOnView !== false).length,
          syncDurationMs,
        },
        warnings,
      };
    } catch (err) {
      return {
        success: false,
        galleries: [],
        objects: [],
        stats: { galleriesFound: 0, objectsFound: 0, objectsOnView: 0, syncDurationMs: Date.now() - startTime },
        error: `NGA ingestion failed: ${err instanceof Error ? err.message : String(err)}`,
        warnings,
      };
    }
  },
};

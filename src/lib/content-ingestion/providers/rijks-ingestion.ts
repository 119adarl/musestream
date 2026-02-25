/**
 * =============================================================================
 * RIJKSMUSEUM — CONTENT INGESTION PROVIDER
 * =============================================================================
 * Uses the Rijksmuseum API: https://data.rijksmuseum.nl/object-metadata/api/
 *
 * Requires API key: RIJKS_API_KEY env var
 * Tier 1 provider (official museum API) — highest trust level
 */

import type {
  ContentIngestionProvider,
  IngestionResult,
  MuseumIngestionData,
  GalleryIngestionData,
  ObjectIngestionData,
} from "../types";
import { env } from "@/lib/env";

const RIJKS_BASE = "https://www.rijksmuseum.nl/api/en";
const RIJKS_WEBSITE = "https://www.rijksmuseum.nl";

// =============================================================================
// RIJKSMUSEUM API TYPES
// =============================================================================

interface RijksCollectionResponse {
  count: number;
  artObjects: RijksArtObject[];
}

interface RijksArtObject {
  objectNumber: string;
  title: string;
  principalOrFirstMaker: string;
  longTitle: string;
  hasImage: boolean;
  webImage: { url: string; width: number; height: number } | null;
  headerImage: { url: string; width: number; height: number } | null;
  productionPlaces: string[];
}

interface RijksDetailResponse {
  artObject: RijksArtObjectDetail;
}

interface RijksArtObjectDetail {
  objectNumber: string;
  title: string;
  titles: string[];
  description: string;
  objectTypes: string[];
  materials: string[];
  techniques: string[];
  dating: { presentingDate: string; sortingDate: number; period: number };
  dimensions: Array<{ unit: string; type: string; value: string }>;
  principalMakers: Array<{
    name: string;
    nationality: string;
    dateOfBirth: string;
    dateOfDeath: string;
    placeOfBirth: string;
  }>;
  plaqueDescriptionEnglish: string;
  label: { title: string; description: string; makerLine: string; date: string };
  location: string;
  webImage: { url: string } | null;
  hasImage: boolean;
  classification: { iconClassDescription: string[] };
  acquisition: { method: string; date: string };
}

// =============================================================================
// PROVIDER
// =============================================================================

export const rijksIngestionProvider: ContentIngestionProvider = {
  id: "rijks-ingestion",
  name: "Rijksmuseum Ingestion",
  supportedMuseums: ["rijks"],

  canHandle(museumId: string): boolean {
    return museumId === "rijks";
  },

  async ingest(_museumId: string, _forceRefresh = false): Promise<IngestionResult> {
    const startTime = Date.now();
    const warnings: string[] = [];
    const apiKey = env.RIJKS_API_KEY;

    if (!apiKey) {
      return {
        success: false,
        galleries: [],
        objects: [],
        stats: { galleriesFound: 0, objectsFound: 0, objectsOnView: 0, syncDurationMs: 0 },
        error: "RIJKS_API_KEY environment variable is required",
        warnings,
      };
    }

    console.log("[Rijks] Starting content ingestion...");

    try {
      const objects: ObjectIngestionData[] = [];
      const galleryMap = new Map<string, GalleryIngestionData>();
      const pagesToFetch = 5;
      const pageSize = 50;

      for (let page = 1; page <= pagesToFetch; page++) {
        const url =
          `${RIJKS_BASE}/collection?key=${apiKey}&ps=${pageSize}&p=${page}` +
          `&imgonly=true&toppieces=true&s=relevance`;

        const res = await fetch(url, {
          headers: { "User-Agent": "MuseStream/1.0" },
        });

        if (!res.ok) {
          warnings.push(`Page ${page}: HTTP ${res.status}`);
          break;
        }

        const data: RijksCollectionResponse = await res.json();
        if (!data.artObjects?.length) break;

        for (const art of data.artObjects) {
          objects.push({
            externalId: art.objectNumber,
            title: art.title,
            artist: art.principalOrFirstMaker || undefined,
            description: art.longTitle || undefined,
            isOnView: true,
            primaryImageUrl: art.webImage?.url || undefined,
            thumbnailUrl: art.headerImage?.url || undefined,
            culture: art.productionPlaces?.[0] || undefined,
            dataSource: "museum-api",
            sourceUrl: `${RIJKS_WEBSITE}/en/collection/${art.objectNumber}`,
            confidence: 0.92,
          });
        }

        console.log(`[Rijks] Page ${page}: ${data.artObjects.length} objects (total: ${objects.length})`);
        await new Promise((r) => setTimeout(r, 250)); // Respect rate limits
      }

      // Fetch details for first 30 objects to enrich galleries and metadata
      const enrichBatch = objects.slice(0, 30);
      for (let i = 0; i < enrichBatch.length; i += 5) {
        const batch = enrichBatch.slice(i, i + 5);
        const details = await Promise.all(
          batch.map(async (obj) => {
            try {
              const res = await fetch(
                `${RIJKS_BASE}/collection/${obj.externalId}?key=${apiKey}`,
                { headers: { "User-Agent": "MuseStream/1.0" } }
              );
              if (!res.ok) return null;
              const data: RijksDetailResponse = await res.json();
              return { obj, detail: data.artObject };
            } catch {
              return null;
            }
          })
        );

        for (const item of details) {
          if (!item) continue;
          const { obj, detail } = item;

          // Enrich the object
          obj.date = detail.dating?.presentingDate || obj.date;
          obj.medium = detail.materials?.join(", ") || undefined;
          obj.dimensions = detail.dimensions
            ?.map((d) => `${d.value} ${d.unit} (${d.type})`)
            .join("; ") || undefined;
          obj.description = detail.plaqueDescriptionEnglish || detail.description || obj.description;
          obj.objectType = detail.objectTypes?.[0] || undefined;

          // Extract gallery from location field
          const location = detail.location;
          if (location && !galleryMap.has(location)) {
            galleryMap.set(location, {
              name: location,
              description: `Rijksmuseum gallery: ${location}`,
            });
          }
          if (location) obj.galleryName = location;

          // Enrich artist bio
          const maker = detail.principalMakers?.[0];
          if (maker) {
            const parts: string[] = [];
            if (maker.nationality) parts.push(maker.nationality);
            if (maker.placeOfBirth) parts.push(`b. ${maker.placeOfBirth}`);
            if (maker.dateOfBirth) parts.push(maker.dateOfBirth);
            if (maker.dateOfDeath) parts.push(`d. ${maker.dateOfDeath}`);
            if (parts.length) obj.artistBio = parts.join(", ");
          }
        }

        await new Promise((r) => setTimeout(r, 300));
      }

      const galleries = Array.from(galleryMap.values());

      const museum: MuseumIngestionData = {
        externalId: "rijks",
        name: "Rijksmuseum",
        city: "Amsterdam",
        country: "Netherlands",
        address: "Museumstraat 1, 1071 XX Amsterdam",
        officialWebsite: RIJKS_WEBSITE,
        apiEndpoint: RIJKS_BASE,
        openingHours: {
          monday: "9:00 AM - 5:00 PM",
          tuesday: "9:00 AM - 5:00 PM",
          wednesday: "9:00 AM - 5:00 PM",
          thursday: "9:00 AM - 5:00 PM",
          friday: "9:00 AM - 5:00 PM",
          saturday: "9:00 AM - 5:00 PM",
          sunday: "9:00 AM - 5:00 PM",
        },
        floorCount: 4,
        entranceInfo: "Main entrance on Museumplein. Accessible entrance available.",
      };

      const syncDurationMs = Date.now() - startTime;
      console.log(`[Rijks] Complete: ${galleries.length} galleries, ${objects.length} objects (${syncDurationMs}ms)`);

      return {
        success: true,
        museum,
        galleries,
        objects,
        stats: {
          galleriesFound: galleries.length,
          objectsFound: objects.length,
          objectsOnView: objects.length,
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
        error: `Rijksmuseum ingestion failed: ${err instanceof Error ? err.message : String(err)}`,
        warnings,
      };
    }
  },
};

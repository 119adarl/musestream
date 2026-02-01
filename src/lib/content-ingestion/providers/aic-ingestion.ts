/**
 * =============================================================================
 * ART INSTITUTE OF CHICAGO - CONTENT INGESTION PROVIDER
 * =============================================================================
 * Uses the AIC public API: https://api.artic.edu/docs/
 * 
 * This is a Tier 1 provider (official museum API) - highest trust level
 */

import { safeFetch } from "@/lib/safe-fetch";
import type {
  ContentIngestionProvider,
  IngestionResult,
  MuseumIngestionData,
  GalleryIngestionData,
  ObjectIngestionData,
} from "../types";

const AIC_BASE_URL = "https://api.artic.edu/api/v1";
const AIC_WEBSITE = "https://www.artic.edu";

// =============================================================================
// AIC API TYPES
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
  artist_display: string | null;
  date_display: string | null;
  medium_display: string | null;
  dimensions: string | null;
  description: string | null;
  short_description: string | null;
  image_id: string | null;
  gallery_title: string | null;
  gallery_id: number | null;
  department_title: string | null;
  artwork_type_title: string | null;
  place_of_origin: string | null;
  is_on_view: boolean;
  main_reference_number: string | null; // Accession number
  api_link: string | null;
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
  number: string | null;
  floor: string | null;
}

interface AICGalleriesResponse {
  data: AICGallery[];
  pagination: AICPagination;
}

// =============================================================================
// AIC INGESTION PROVIDER
// =============================================================================

export const aicIngestionProvider: ContentIngestionProvider = {
  id: "aic-ingestion",
  name: "Art Institute of Chicago Ingestion",
  supportedMuseums: ["aic"],
  
  canHandle(museumId: string): boolean {
    return museumId === "aic";
  },
  
  async ingest(museumId: string, forceRefresh = false): Promise<IngestionResult> {
    const startTime = Date.now();
    const warnings: string[] = [];
    
    if (museumId !== "aic") {
      return {
        success: false,
        galleries: [],
        objects: [],
        stats: { galleriesFound: 0, objectsFound: 0, objectsOnView: 0, syncDurationMs: 0 },
        error: "This provider only handles AIC",
        warnings,
      };
    }
    
    console.log("[AIC Ingestion] Starting content ingestion...");
    
    try {
      // =======================================================================
      // STEP 1: FETCH GALLERIES
      // =======================================================================
      const galleries: GalleryIngestionData[] = [];
      
      const galleriesResult = await safeFetch<AICGalleriesResponse>(
        `${AIC_BASE_URL}/galleries?limit=100&fields=id,title,number,floor`
      );
      
      if (galleriesResult.success && galleriesResult.data) {
        for (const gallery of galleriesResult.data.data) {
          galleries.push({
            externalId: `aic_gallery_${gallery.id}`,
            name: gallery.title,
            galleryNumber: gallery.number || undefined,
            floor: gallery.floor || undefined,
          });
        }
        console.log(`[AIC Ingestion] Fetched ${galleries.length} galleries`);
      } else {
        warnings.push(`Failed to fetch galleries: ${galleriesResult.error || "Unknown error"}`);
      }
      
      // =======================================================================
      // STEP 2: FETCH ARTWORKS (multiple pages to get more objects)
      // =======================================================================
      const objects: ObjectIngestionData[] = [];
      let iiifUrl = "";
      
      // Fetch multiple pages to get more objects
      const pagesToFetch = 5; // 100 per page = up to 500 objects
      
      for (let page = 1; page <= pagesToFetch; page++) {
        const artworksResult = await safeFetch<AICArtworksResponse>(
          `${AIC_BASE_URL}/artworks?page=${page}&limit=100&fields=id,title,artist_title,artist_display,date_display,medium_display,dimensions,description,short_description,image_id,gallery_title,gallery_id,department_title,artwork_type_title,place_of_origin,is_on_view,main_reference_number,api_link&query[term][is_on_view]=true`
        );
        
        if (!artworksResult.success || !artworksResult.data) {
          warnings.push(`Failed to fetch artworks page ${page}: ${artworksResult.error || "Unknown error"}`);
          break;
        }
        
        if (page === 1) {
          iiifUrl = artworksResult.data.config.iiif_url;
        }
        
        const artworks = artworksResult.data.data;
        
        if (artworks.length === 0) {
          break; // No more results
        }
        
        for (const artwork of artworks) {
          objects.push({
            externalId: `aic_${artwork.id}`,
            accessionNumber: artwork.main_reference_number || undefined,
            title: artwork.title,
            artist: artwork.artist_title || undefined,
            artistBio: artwork.artist_display || undefined,
            date: artwork.date_display || undefined,
            medium: artwork.medium_display || undefined,
            dimensions: artwork.dimensions || undefined,
            description: artwork.description || undefined,
            shortDescription: artwork.short_description || undefined,
            department: artwork.department_title || undefined,
            culture: artwork.place_of_origin || undefined,
            objectType: artwork.artwork_type_title || undefined,
            isOnView: artwork.is_on_view,
            galleryName: artwork.gallery_title || undefined,
            primaryImageUrl: artwork.image_id
              ? `${iiifUrl}/${artwork.image_id}/full/843,/0/default.jpg`
              : undefined,
            thumbnailUrl: artwork.image_id
              ? `${iiifUrl}/${artwork.image_id}/full/200,/0/default.jpg`
              : undefined,
            dataSource: "museum-api",
            sourceUrl: artwork.api_link || `${AIC_BASE_URL}/artworks/${artwork.id}`,
            confidence: 0.95, // High confidence - official API
          });
        }
        
        console.log(`[AIC Ingestion] Fetched page ${page}: ${artworks.length} artworks (total: ${objects.length})`);
        
        // Check if we have enough
        if (objects.length >= 300) {
          break; // Enough objects
        }
      }
      
      // =======================================================================
      // STEP 3: BUILD MUSEUM METADATA
      // =======================================================================
      const museum: MuseumIngestionData = {
        externalId: "aic",
        name: "Art Institute of Chicago",
        city: "Chicago",
        country: "USA",
        address: "111 S Michigan Ave, Chicago, IL 60603",
        officialWebsite: AIC_WEBSITE,
        apiEndpoint: AIC_BASE_URL,
        openingHours: {
          monday: "Closed",
          tuesday: "Closed",
          wednesday: "11:00 AM - 5:00 PM",
          thursday: "11:00 AM - 8:00 PM",
          friday: "11:00 AM - 5:00 PM",
          saturday: "11:00 AM - 5:00 PM",
          sunday: "11:00 AM - 5:00 PM",
        },
        layoutNotes: "Main building on Michigan Avenue. Modern Wing connected via bridge. Enter through Michigan Avenue entrance or Modern Wing entrance.",
        floorCount: 4,
        entranceInfo: "Main entrance on Michigan Avenue between the two lion sculptures. Accessible entrance available.",
      };
      
      const syncDurationMs = Date.now() - startTime;
      const objectsOnView = objects.filter(o => o.isOnView !== false).length;
      
      console.log(`[AIC Ingestion] Complete: ${galleries.length} galleries, ${objects.length} objects (${objectsOnView} on view)`);
      console.log(`[AIC Ingestion] Sync duration: ${syncDurationMs}ms`);
      
      return {
        success: true,
        museum,
        galleries,
        objects,
        stats: {
          galleriesFound: galleries.length,
          objectsFound: objects.length,
          objectsOnView,
          syncDurationMs,
        },
        warnings,
      };
      
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      console.error("[AIC Ingestion] Error:", error);
      
      return {
        success: false,
        galleries: [],
        objects: [],
        stats: { galleriesFound: 0, objectsFound: 0, objectsOnView: 0, syncDurationMs: Date.now() - startTime },
        error: `Ingestion failed: ${error}`,
        warnings,
      };
    }
  },
};

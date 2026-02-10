/**
 * =============================================================================
 * METROPOLITAN MUSEUM OF ART - CONTENT INGESTION PROVIDER
 * =============================================================================
 * Uses the Met's public API: https://metmuseum.github.io/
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

const MET_BASE_URL = "https://collectionapi.metmuseum.org/public/collection/v1";
const MET_WEBSITE = "https://www.metmuseum.org";

// =============================================================================
// MET API TYPES
// =============================================================================

interface MetSearchResponse {
  total: number;
  objectIDs: number[] | null;
}

interface MetObject {
  objectID: number;
  isHighlight: boolean;
  accessionNumber: string;
  accessionYear: string;
  isPublicDomain: boolean;
  primaryImage: string;
  primaryImageSmall: string;
  additionalImages: string[];
  department: string;
  objectName: string;
  title: string;
  culture: string;
  period: string;
  dynasty: string;
  reign: string;
  artistDisplayName: string;
  artistDisplayBio: string;
  artistNationality: string;
  objectDate: string;
  objectBeginDate: number;
  objectEndDate: number;
  medium: string;
  dimensions: string;
  creditLine: string;
  geographyType: string;
  city: string;
  state: string;
  county: string;
  country: string;
  region: string;
  classification: string;
  GalleryNumber: string;
  objectURL: string;
}

// =============================================================================
// MET INGESTION PROVIDER
// =============================================================================

export const metIngestionProvider: ContentIngestionProvider = {
  id: "met-ingestion",
  name: "Metropolitan Museum of Art Ingestion",
  supportedMuseums: ["met"],
  
  canHandle(museumId: string): boolean {
    return museumId === "met";
  },
  
  async ingest(museumId: string, forceRefresh = false): Promise<IngestionResult> {
    const startTime = Date.now();
    const warnings: string[] = [];
    
    if (museumId !== "met") {
      return {
        success: false,
        galleries: [],
        objects: [],
        stats: { galleriesFound: 0, objectsFound: 0, objectsOnView: 0, syncDurationMs: 0 },
        error: "This provider only handles Met",
        warnings,
      };
    }
    
    console.log("[Met Ingestion] Starting content ingestion...");
    
    try {
      // =======================================================================
      // STEP 1: SEARCH FOR HIGHLIGHT OBJECTS
      // =======================================================================
      const searchResult = await safeFetch<MetSearchResponse>(
        `${MET_BASE_URL}/search?isHighlight=true&hasImages=true&isOnView=true&q=*`
      );
      
      if (!searchResult.success || !searchResult.data) {
        return {
          success: false,
          galleries: [],
          objects: [],
          stats: { galleriesFound: 0, objectsFound: 0, objectsOnView: 0, syncDurationMs: Date.now() - startTime },
          error: `Failed to search Met collection: ${searchResult.error || "Unknown error"}`,
          warnings,
        };
      }
      
      const objectIDs = searchResult.data.objectIDs || [];
      console.log(`[Met Ingestion] Found ${objectIDs.length} highlight objects`);
      
      // Limit to 100 objects to avoid rate limiting
      const objectsToFetch = objectIDs.slice(0, 100);
      
      // =======================================================================
      // STEP 2: FETCH OBJECT DETAILS
      // =======================================================================
      const objects: ObjectIngestionData[] = [];
      const galleryMap = new Map<string, GalleryIngestionData>();
      
      // Fetch objects in batches to avoid overwhelming the API
      const batchSize = 10;
      for (let i = 0; i < objectsToFetch.length; i += batchSize) {
        const batch = objectsToFetch.slice(i, i + batchSize);
        
        const batchResults = await Promise.all(
          batch.map(id => 
            safeFetch<MetObject>(`${MET_BASE_URL}/objects/${id}`)
              .catch(() => ({ success: false, data: null, error: "Fetch failed" }))
          )
        );
        
        for (const result of batchResults) {
          if (!result.success || !result.data) continue;
          
          const obj = result.data;
          
          // Extract gallery info
          if (obj.GalleryNumber && !galleryMap.has(obj.GalleryNumber)) {
            galleryMap.set(obj.GalleryNumber, {
              externalId: `met_gallery_${obj.GalleryNumber}`,
              name: `Gallery ${obj.GalleryNumber}`,
              galleryNumber: obj.GalleryNumber,
              theme: obj.department,
            });
          }
          
          objects.push({
            externalId: `met_${obj.objectID}`,
            accessionNumber: obj.accessionNumber,
            title: obj.title,
            artist: obj.artistDisplayName || undefined,
            artistBio: obj.artistDisplayBio || undefined,
            date: obj.objectDate || undefined,
            medium: obj.medium || undefined,
            dimensions: obj.dimensions || undefined,
            department: obj.department || undefined,
            culture: obj.culture || undefined,
            period: obj.period || undefined,
            objectType: obj.objectName || obj.classification || undefined,
            isOnView: true,
            galleryNumber: obj.GalleryNumber || undefined,
            primaryImageUrl: obj.primaryImage || undefined,
            thumbnailUrl: obj.primaryImageSmall || undefined,
            dataSource: "museum-api",
            sourceUrl: obj.objectURL || `${MET_BASE_URL}/objects/${obj.objectID}`,
            confidence: 0.95,
          });
        }
        
        console.log(`[Met Ingestion] Fetched ${Math.min(i + batchSize, objectsToFetch.length)}/${objectsToFetch.length} objects`);
        
        // Small delay to be respectful to the API
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      
      // =======================================================================
      // STEP 3: BUILD MUSEUM METADATA
      // =======================================================================
      const galleries = Array.from(galleryMap.values());
      
      const museum: MuseumIngestionData = {
        externalId: "met",
        name: "The Metropolitan Museum of Art",
        city: "New York",
        country: "USA",
        address: "1000 5th Ave, New York, NY 10028",
        officialWebsite: MET_WEBSITE,
        apiEndpoint: MET_BASE_URL,
        openingHours: {
          monday: "Closed",
          tuesday: "10:00 AM - 5:00 PM",
          wednesday: "10:00 AM - 5:00 PM",
          thursday: "10:00 AM - 5:00 PM",
          friday: "10:00 AM - 9:00 PM",
          saturday: "10:00 AM - 9:00 PM",
          sunday: "10:00 AM - 5:00 PM",
          // Last verified: 2026-02-09 — https://www.metmuseum.org/visit/plan-your-visit
        },
        layoutNotes: "Main building on 5th Avenue. Three floors of galleries. Egyptian Art on first floor, European Paintings on second floor.",
        floorCount: 3,
        entranceInfo: "Main entrance on 5th Avenue at 82nd Street. Accessible entrance available.",
      };
      
      const syncDurationMs = Date.now() - startTime;
      
      console.log(`[Met Ingestion] Complete: ${galleries.length} galleries, ${objects.length} objects`);
      console.log(`[Met Ingestion] Sync duration: ${syncDurationMs}ms`);
      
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
      const error = err instanceof Error ? err.message : String(err);
      console.error("[Met Ingestion] Error:", error);
      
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

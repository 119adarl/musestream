/**
 * =============================================================================
 * COOPER HEWITT, SMITHSONIAN DESIGN MUSEUM — CONTENT INGESTION PROVIDER
 * =============================================================================
 * Uses the Cooper Hewitt API: https://collection.cooperhewitt.org/api/
 *
 * Requires API key: COOPERHEWITT_API_KEY env var
 * Tier 1 provider (official Smithsonian API)
 */

import type {
  ContentIngestionProvider,
  IngestionResult,
  MuseumIngestionData,
  GalleryIngestionData,
  ObjectIngestionData,
} from "../types";
import { env } from "@/lib/env";

const CH_BASE = "https://api.collection.cooperhewitt.org/rest/";
const CH_WEBSITE = "https://www.cooperhewitt.org";

// =============================================================================
// COOPER HEWITT API TYPES
// =============================================================================

interface CHResponse {
  stat: string;
  objects?: CHObject[];
  total?: number;
  page?: number;
  pages?: number;
}

interface CHObject {
  id: string;
  accession_number: string;
  title: string;
  title_raw?: string;
  department_id: string;
  period_id: string;
  medium: string;
  date: string;
  description: string;
  dimensions: string;
  creditline: string;
  type: string;
  participants: Array<{
    person_name: string;
    person_id: string;
    role_name: string;
  }>;
  images?: Array<{
    b?: { url: string; width: number; height: number };
    n?: { url: string; width: number; height: number };
    sq?: { url: string };
  }>;
  url: string;
  is_on_view?: number;
}

interface CHDepartmentsResponse {
  stat: string;
  departments?: Array<{
    id: string;
    name: string;
    count: number;
  }>;
}

// =============================================================================
// PROVIDER
// =============================================================================

export const cooperHewittIngestionProvider: ContentIngestionProvider = {
  id: "cooperhewitt-ingestion",
  name: "Cooper Hewitt, Smithsonian Design Museum Ingestion",
  supportedMuseums: ["cooperhewitt"],

  canHandle(museumId: string): boolean {
    return museumId === "cooperhewitt";
  },

  async ingest(_museumId: string, _forceRefresh = false): Promise<IngestionResult> {
    const startTime = Date.now();
    const warnings: string[] = [];
    const apiKey = env.COOPERHEWITT_API_KEY;

    if (!apiKey) {
      return {
        success: false,
        galleries: [],
        objects: [],
        stats: { galleriesFound: 0, objectsFound: 0, objectsOnView: 0, syncDurationMs: 0 },
        error: "COOPERHEWITT_API_KEY environment variable is required",
        warnings,
      };
    }

    console.log("[CooperHewitt] Starting content ingestion...");

    try {
      // Step 1: Fetch departments as galleries
      const galleries: GalleryIngestionData[] = [];
      const deptUrl = `${CH_BASE}?method=cooperhewitt.departments.getList&access_token=${apiKey}`;

      const deptRes = await fetch(deptUrl, {
        headers: { "User-Agent": "MuseStream/1.0" },
      });

      if (deptRes.ok) {
        const deptData: CHDepartmentsResponse = await deptRes.json();
        if (deptData.departments) {
          for (const dept of deptData.departments) {
            galleries.push({
              externalId: `ch_dept_${dept.id}`,
              name: dept.name,
              description: `${dept.name} — ${dept.count} objects`,
            });
          }
        }
      } else {
        warnings.push("Failed to fetch departments");
      }

      // Step 2: Fetch objects (on view + has images)
      const objects: ObjectIngestionData[] = [];
      const pagesToFetch = 5;

      for (let page = 1; page <= pagesToFetch; page++) {
        const objUrl =
          `${CH_BASE}?method=cooperhewitt.search.objects` +
          `&access_token=${apiKey}` +
          `&has_images=1&on_view=1&page=${page}&per_page=50` +
          `&sort=relevance&sort_order=desc`;

        const objRes = await fetch(objUrl, {
          headers: { "User-Agent": "MuseStream/1.0" },
        });

        if (!objRes.ok) {
          warnings.push(`Page ${page}: HTTP ${objRes.status}`);
          break;
        }

        const objData: CHResponse = await objRes.json();
        if (objData.stat !== "ok" || !objData.objects?.length) break;

        for (const obj of objData.objects) {
          const artist = obj.participants?.find(
            (p) => p.role_name === "Artist" || p.role_name === "Designer" || p.role_name === "Maker"
          );

          const primaryImage = obj.images?.[0]?.b?.url || obj.images?.[0]?.n?.url;
          const thumbnailImage = obj.images?.[0]?.sq?.url || obj.images?.[0]?.n?.url;

          objects.push({
            externalId: `ch_${obj.id}`,
            accessionNumber: obj.accession_number || undefined,
            title: obj.title_raw || obj.title,
            artist: artist?.person_name || undefined,
            date: obj.date || undefined,
            medium: obj.medium || undefined,
            dimensions: obj.dimensions || undefined,
            description: obj.description || undefined,
            objectType: obj.type || undefined,
            isOnView: (obj.is_on_view ?? 0) > 0,
            primaryImageUrl: primaryImage,
            thumbnailUrl: thumbnailImage,
            dataSource: "museum-api",
            sourceUrl: obj.url || `${CH_WEBSITE}/collection/objects/${obj.id}`,
            confidence: 0.90,
          });
        }

        console.log(`[CooperHewitt] Page ${page}: ${objData.objects.length} objects (total: ${objects.length})`);
        await new Promise((r) => setTimeout(r, 300));
      }

      const museum: MuseumIngestionData = {
        externalId: "cooperhewitt",
        name: "Cooper Hewitt, Smithsonian Design Museum",
        city: "New York",
        country: "USA",
        address: "2 East 91st Street, New York, NY 10128",
        officialWebsite: CH_WEBSITE,
        apiEndpoint: CH_BASE,
        openingHours: {
          monday: "Closed",
          tuesday: "10:00 AM - 6:00 PM",
          wednesday: "10:00 AM - 6:00 PM",
          thursday: "10:00 AM - 6:00 PM",
          friday: "10:00 AM - 6:00 PM",
          saturday: "10:00 AM - 6:00 PM",
          sunday: "10:00 AM - 6:00 PM",
        },
        floorCount: 3,
        entranceInfo: "Main entrance on East 91st Street at Fifth Avenue.",
      };

      const syncDurationMs = Date.now() - startTime;
      console.log(`[CooperHewitt] Complete: ${galleries.length} galleries, ${objects.length} objects (${syncDurationMs}ms)`);

      return {
        success: true,
        museum,
        galleries,
        objects,
        stats: {
          galleriesFound: galleries.length,
          objectsFound: objects.length,
          objectsOnView: objects.filter((o) => o.isOnView).length,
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
        error: `Cooper Hewitt ingestion failed: ${err instanceof Error ? err.message : String(err)}`,
        warnings,
      };
    }
  },
};

/**
 * Metropolitan Museum of Art (Met) Museum Provider
 * Uses the Met's open-access API: https://collectionapi.metmuseum.org/public/collection/v1/
 *
 * Persistence strategy:
 *   L1: In-process TTL cache (10 min) — avoids DB round-trips for hot reads
 *   L2: Postgres via Prisma (Museum + Gallery + MuseumObject rows)
 *   L3: Met REST API — fetched on cold start or forced refresh
 *
 * The Met API is object-ID-based: /search returns only IDs, and each object
 * must be fetched individually. We fetch highlighted on-view works grouped
 * by department to build MuseumSection[] with real data.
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

const MET_BASE_URL = "https://collectionapi.metmuseum.org/public/collection/v1";

// =============================================================================
// Met API response types
// =============================================================================

interface MetDepartment {
  departmentId: number;
  displayName: string;
}

interface MetDepartmentsResponse {
  departments: MetDepartment[];
}

interface MetSearchResponse {
  total: number;
  objectIDs: number[] | null;
}

interface MetObject {
  objectID: number;
  isHighlight: boolean;
  primaryImage: string;
  primaryImageSmall: string;
  department: string;
  objectName: string;
  title: string;
  culture: string;
  period: string;
  artistDisplayName: string;
  artistDisplayBio: string;
  objectDate: string;
  medium: string;
  dimensions: string;
  GalleryNumber: string;
  isPublicDomain: boolean;
  objectURL: string;
  accessionNumber: string;
}

/**
 * Key departments at the Met that are most visitor-relevant.
 * We limit fetches to these to keep API calls reasonable.
 */
const KEY_DEPARTMENT_IDS = [
  11, // European Paintings
  21, // Modern and Contemporary Art
  13, // Greek and Roman Art
  6,  // Asian Art
  10, // Egyptian Art
  1,  // American Decorative Arts
  15, // The Robert Lehman Collection
  3,  // Ancient Near Eastern Art
];

/** Max objects to fetch per department */
const OBJECTS_PER_DEPARTMENT = 5;

/** Max concurrent object fetches */
const MAX_CONCURRENT_FETCHES = 10;

// =============================================================================
// L1 hot cache (10-minute TTL, per-process)
// =============================================================================

const museumDataCache = new TTLCache<MuseumData>({ ttlMs: 10 * 60 * 1000 });

// =============================================================================
// PERSISTENCE: Read assembled MuseumData from Postgres
// =============================================================================

/**
 * Load the full MuseumData payload for the Met from Postgres.
 * Returns undefined if no Museum row exists or if it has never been synced.
 */
async function loadFromDatabase(): Promise<MuseumData | undefined> {
  try {
    const museum = await prisma.museum.findUnique({
      where: { externalId: "met" },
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
        name: "Great Hall Entrance",
        floor: "1st Floor",
        description:
          "Welcome to The Metropolitan Museum of Art — one of the world's largest and finest art museums, with a collection spanning 5,000 years.",
        artworks: [],
        provenance: "museum-verified",
      });
    }

    const museumData: MuseumData = {
      id: "met",
      name: museum.name,
      city: museum.city,
      address: museum.address ?? undefined,
      description:
        "The Metropolitan Museum of Art presents over 5,000 years of art from around the world for everyone to experience and enjoy.",
      website: museum.officialWebsite ?? "https://www.metmuseum.org",
      sections: sections.slice(0, 12),
      syncMeta: {
        lastSyncedAt: museum.lastSyncedAt.toISOString(),
        sources: [
          {
            type: "api",
            name: "Metropolitan Museum of Art Collection API",
            url: MET_BASE_URL,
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
    console.error("[Met Provider] Failed to load from database:", err);
    return undefined;
  }
}

// =============================================================================
// PERSISTENCE: Write fetched data to Postgres
// =============================================================================

/**
 * Upsert the Museum, Gallery (by department), and MuseumObject rows from a
 * fresh Met API sync.
 */
async function persistToDatabase(
  departments: MetDepartment[],
  objects: MetObject[],
): Promise<void> {
  try {
    // 1. Upsert Museum row
    const museum = await prisma.museum.upsert({
      where: { externalId: "met" },
      update: {
        name: "The Metropolitan Museum of Art",
        city: "New York",
        country: "USA",
        address: "1000 5th Ave, New York, NY 10028",
        officialWebsite: "https://www.metmuseum.org",
        apiEndpoint: MET_BASE_URL,
        lastSyncedAt: new Date(),
        syncStatus: "synced",
        syncError: null,
        galleryCount: departments.length,
        objectCount: objects.length,
      },
      create: {
        externalId: "met",
        name: "The Metropolitan Museum of Art",
        city: "New York",
        country: "USA",
        address: "1000 5th Ave, New York, NY 10028",
        officialWebsite: "https://www.metmuseum.org",
        apiEndpoint: MET_BASE_URL,
        lastSyncedAt: new Date(),
        syncStatus: "synced",
        galleryCount: departments.length,
        objectCount: objects.length,
      },
    });

    const museumId = museum.id;

    // 2. Upsert Gallery rows keyed by department name
    //    We use the department displayName as the gallery name and
    //    the departmentId as the galleryNumber for unique constraint.
    const galleryIdMap = new Map<string, string>();

    for (const dept of departments) {
      const galleryNumber = String(dept.departmentId);
      const upserted = await prisma.gallery.upsert({
        where: {
          museumId_galleryNumber: { museumId, galleryNumber },
        },
        update: {
          name: dept.displayName,
        },
        create: {
          museumId,
          galleryNumber,
          name: dept.displayName,
        },
      });
      galleryIdMap.set(dept.displayName, upserted.id);
    }

    // 3. Upsert MuseumObject rows with proper provenance
    for (const obj of objects) {
      const externalId = `met_${obj.objectID}`;
      const galleryDbId = galleryIdMap.get(obj.department);

      await prisma.museumObject.upsert({
        where: {
          museumId_externalId: { museumId, externalId },
        },
        update: {
          title: obj.title,
          artist: obj.artistDisplayName || undefined,
          artistBio: obj.artistDisplayBio || undefined,
          date: obj.objectDate || undefined,
          medium: obj.medium || undefined,
          dimensions: obj.dimensions || undefined,
          primaryImageUrl: obj.primaryImageSmall || obj.primaryImage || undefined,
          galleryId: galleryDbId ?? undefined,
          galleryLocation: obj.GalleryNumber ? `Gallery ${obj.GalleryNumber}` : undefined,
          isOnView: !!obj.GalleryNumber,
          department: obj.department || undefined,
          culture: obj.culture || undefined,
          period: obj.period || undefined,
          objectType: obj.objectName || undefined,
          accessionNumber: obj.accessionNumber || undefined,
          dataSource: "museum-api",
          sourceUrl: obj.objectURL || `${MET_BASE_URL}/objects/${obj.objectID}`,
          confidence: 0.95,
        },
        create: {
          museumId,
          externalId,
          title: obj.title,
          artist: obj.artistDisplayName || undefined,
          artistBio: obj.artistDisplayBio || undefined,
          date: obj.objectDate || undefined,
          medium: obj.medium || undefined,
          dimensions: obj.dimensions || undefined,
          primaryImageUrl: obj.primaryImageSmall || obj.primaryImage || undefined,
          galleryId: galleryDbId ?? undefined,
          galleryLocation: obj.GalleryNumber ? `Gallery ${obj.GalleryNumber}` : undefined,
          isOnView: !!obj.GalleryNumber,
          department: obj.department || undefined,
          culture: obj.culture || undefined,
          period: obj.period || undefined,
          objectType: obj.objectName || undefined,
          accessionNumber: obj.accessionNumber || undefined,
          dataSource: "museum-api",
          sourceUrl: obj.objectURL || `${MET_BASE_URL}/objects/${obj.objectID}`,
          confidence: 0.95,
        },
      });
    }

    console.log(
      `[Met Provider] Persisted to Postgres: ${departments.length} departments, ${objects.length} objects`,
    );
  } catch (err) {
    console.error("[Met Provider] Failed to persist to database:", err);
  }
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Fetch individual Met objects in batches to respect rate limits.
 * The Met API limits to 80 req/s; we throttle to MAX_CONCURRENT_FETCHES at a
 * time with a small delay between batches.
 */
async function fetchObjectsBatch(objectIDs: number[]): Promise<MetObject[]> {
  const results: MetObject[] = [];

  for (let i = 0; i < objectIDs.length; i += MAX_CONCURRENT_FETCHES) {
    const batch = objectIDs.slice(i, i + MAX_CONCURRENT_FETCHES);

    const batchResults = await Promise.all(
      batch.map(async (id) => {
        const result = await safeFetch<MetObject>(
          `${MET_BASE_URL}/objects/${id}`,
          { timeout: 15_000 },
        );
        return result.success && result.data ? result.data : null;
      }),
    );

    for (const obj of batchResults) {
      if (obj) results.push(obj);
    }

    // Small delay between batches to stay well under rate limit
    if (i + MAX_CONCURRENT_FETCHES < objectIDs.length) {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }

  return results;
}

// =============================================================================
// PROVIDER IMPLEMENTATION
// =============================================================================

export const metProvider: MuseumProvider = {
  id: "met",
  name: "The Metropolitan Museum of Art",
  supportedMuseums: ["met"],

  async resolve(query: string): Promise<ResolveResult> {
    const q = query.toLowerCase();

    const matches =
      q.includes("metropolitan") ||
      q.includes("met museum") ||
      q.includes("the met") ||
      (q.includes("met") && q.includes("new york")) ||
      q === "met";

    if (!matches) {
      return { success: true, museums: [] };
    }

    const existingData = await getMetSyncedData();

    return {
      success: true,
      museums: [
        {
          id: "met",
          name: "The Metropolitan Museum of Art",
          city: "New York",
          country: "USA",
          address: "1000 5th Ave, New York, NY 10028",
          provenance: existingData ? "museum-verified" : "general-context",
          hasLocalData: !!existingData,
          syncMeta: existingData?.syncMeta,
        },
      ],
    };
  },

  async sync(museumId: string, forceRefresh = false): Promise<SyncResult> {
    if (museumId !== "met") {
      return { success: false, error: "This provider only supports the Met" };
    }

    // ── Check L1 cache first (fastest) ──
    if (!forceRefresh) {
      const cached = museumDataCache.get("met");
      if (cached && !isStale(cached.syncMeta.lastSyncedAt)) {
        console.log("[Met Provider] L1 cache hit (TTL).");
        return { success: true, museum: cached };
      }
    }

    // ── Check L2: Postgres ──
    if (!forceRefresh) {
      const dbData = await loadFromDatabase();
      if (dbData && !isStale(dbData.syncMeta.lastSyncedAt)) {
        console.log("[Met Provider] L2 Postgres hit (last synced:", dbData.syncMeta.lastSyncedAt, ").");
        museumDataCache.set("met", dbData); // warm L1
        return { success: true, museum: dbData };
      }
    }

    // ── L3: Fetch from Met API ──
    console.log("[Met Provider] L3 API fetch (forceRefresh=", forceRefresh, ")...");

    try {
      // 1. Fetch departments
      const deptResult = await safeFetch<MetDepartmentsResponse>(
        `${MET_BASE_URL}/departments`,
      );

      if (!deptResult.success || !deptResult.data) {
        console.warn("[Met Provider] Departments API failed:", deptResult.error);
        return createFallbackData();
      }

      const allDepartments = deptResult.data.departments;
      const keyDepartments = allDepartments.filter((d) =>
        KEY_DEPARTMENT_IDS.includes(d.departmentId),
      );

      // 2. For each key department, search on-view highlighted artworks
      const objectIDsByDept = new Map<string, number[]>();

      const searchPromises = keyDepartments.map(async (dept) => {
        const searchResult = await safeFetch<MetSearchResponse>(
          `${MET_BASE_URL}/search?isHighlight=true&hasImages=true&isOnView=true&departmentId=${dept.departmentId}&q=*`,
        );

        if (searchResult.success && searchResult.data?.objectIDs) {
          objectIDsByDept.set(
            dept.displayName,
            searchResult.data.objectIDs.slice(0, OBJECTS_PER_DEPARTMENT),
          );
        }
      });

      await Promise.all(searchPromises);

      // 3. Collect all objectIDs to fetch
      const allObjectIDs: number[] = [];
      for (const ids of objectIDsByDept.values()) {
        allObjectIDs.push(...ids);
      }

      if (allObjectIDs.length === 0) {
        console.warn("[Met Provider] No object IDs returned from search, using fallback.");
        return createFallbackData();
      }

      // 4. Fetch individual objects in batches
      const objects = await fetchObjectsBatch(allObjectIDs);

      if (objects.length === 0) {
        console.warn("[Met Provider] No objects fetched successfully, using fallback.");
        return createFallbackData();
      }

      // ── Persist to Postgres (L2) in the background ──
      persistToDatabase(keyDepartments, objects).catch(() => {});

      // ── Build the MuseumData payload for immediate return ──
      const departmentMap = new Map<string, MuseumArtwork[]>();

      for (const obj of objects) {
        const deptName = obj.department || "Other Works";

        if (!departmentMap.has(deptName)) {
          departmentMap.set(deptName, []);
        }

        const artworkData: MuseumArtwork = {
          id: `met_${obj.objectID}`,
          title: obj.title,
          artist: obj.artistDisplayName || undefined,
          date: obj.objectDate || undefined,
          medium: obj.medium || undefined,
          description: undefined,
          imageUrl: obj.primaryImageSmall || obj.primaryImage || undefined,
          primaryImage: obj.primaryImage || undefined,
          primaryImageSmall: obj.primaryImageSmall || undefined,
          isPublicDomain: obj.isPublicDomain,
          sourceUrl: obj.objectURL || undefined,
          galleryTitle: obj.department || undefined,
          galleryId: obj.GalleryNumber || undefined,
          provenance: "museum-verified",
        };

        departmentMap.get(deptName)!.push(artworkData);
      }

      // Build sections from departments
      const sections: MuseumSection[] = [];

      // Add entrance section
      sections.push({
        id: "entrance",
        name: "Great Hall Entrance",
        floor: "1st Floor",
        description:
          "Welcome to The Metropolitan Museum of Art — one of the world's largest and finest art museums, with a collection spanning 5,000 years.",
        artworks: [],
        provenance: "museum-verified",
      });

      // Add department sections with artworks
      for (const dept of keyDepartments) {
        const deptArtworks = departmentMap.get(dept.displayName) || [];

        if (deptArtworks.length > 0) {
          sections.push({
            id: `dept_${dept.departmentId}`,
            name: dept.displayName,
            artworks: deptArtworks.slice(0, 5),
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
          name: "Metropolitan Museum of Art Collection API",
          url: MET_BASE_URL,
          lastFetched: new Date().toISOString(),
        },
      ];

      const museumData: MuseumData = {
        id: "met",
        name: "The Metropolitan Museum of Art",
        city: "New York",
        address: "1000 5th Ave, New York, NY 10028",
        description:
          "The Metropolitan Museum of Art presents over 5,000 years of art from around the world for everyone to experience and enjoy.",
        website: "https://www.metmuseum.org",
        sections: sections.slice(0, 12),
        syncMeta: {
          lastSyncedAt: new Date().toISOString(),
          sources,
          artworkCount: objects.length,
          sectionCount: sections.length,
          isStale: false,
        },
      };

      // Warm L1 cache
      museumDataCache.set("met", museumData);

      console.log(
        `[Met Provider] Successfully synced: ${sections.length} sections, ${objects.length} artworks`,
      );

      return { success: true, museum: museumData };
    } catch (err) {
      console.error("[Met Provider] Sync error:", err);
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
    id: "met",
    name: "The Metropolitan Museum of Art",
    city: "New York",
    address: "1000 5th Ave, New York, NY 10028",
    description:
      "The Metropolitan Museum of Art presents over 5,000 years of art from around the world for everyone to experience and enjoy.",
    website: "https://www.metmuseum.org",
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

  museumDataCache.set("met", museumData);
  return { success: true, museum: museumData };
}

function getFallbackSections(): MuseumSection[] {
  return [
    {
      id: "entrance",
      name: "Great Hall Entrance",
      floor: "1st Floor",
      description:
        "The iconic Great Hall welcomes visitors to one of the world's largest and finest art museums.",
      artworks: [],
      provenance: "general-context",
    },
    {
      id: "european_paintings",
      name: "European Paintings",
      floor: "2nd Floor",
      description:
        "One of the world's most comprehensive collections of European paintings from the 13th through the early 20th century.",
      artworks: [
        {
          id: "met_fallback_1",
          title: "Washington Crossing the Delaware",
          artist: "Emanuel Leutze",
          date: "1851",
          description:
            "A monumental painting depicting George Washington's surprise crossing of the Delaware River.",
          provenance: "general-context",
        },
        {
          id: "met_fallback_2",
          title: "Self-Portrait with a Straw Hat",
          artist: "Vincent van Gogh",
          date: "1887",
          description:
            "A vibrant self-portrait from Van Gogh's Parisian period, showing his experimentation with Impressionism.",
          provenance: "general-context",
        },
      ],
      provenance: "general-context",
    },
    {
      id: "egyptian",
      name: "Egyptian Art",
      floor: "1st Floor",
      description:
        "Home to the Temple of Dendur and an extraordinary collection spanning 5,000 years of Egyptian history.",
      artworks: [
        {
          id: "met_fallback_3",
          title: "Temple of Dendur",
          artist: "Ancient Egyptian",
          date: "c. 15 B.C.",
          description:
            "A complete ancient Egyptian temple, reassembled in the Sackler Wing's soaring glass atrium.",
          provenance: "general-context",
        },
      ],
      provenance: "general-context",
    },
    {
      id: "greek_roman",
      name: "Greek and Roman Art",
      floor: "1st Floor",
      description:
        "A sweeping survey of Greek and Roman art from the Neolithic period through A.D. 312.",
      artworks: [],
      provenance: "general-context",
    },
    {
      id: "modern_contemporary",
      name: "Modern and Contemporary Art",
      floor: "Mezzanine & Lila Acheson Wallace Wing",
      description:
        "Works from the early 20th century to today, including masterpieces by Picasso, Pollock, and Warhol.",
      artworks: [
        {
          id: "met_fallback_4",
          title: "Autumn Rhythm (Number 30)",
          artist: "Jackson Pollock",
          date: "1950",
          description:
            "One of Pollock's monumental drip paintings that redefined modern art.",
          provenance: "general-context",
        },
      ],
      provenance: "general-context",
    },
    {
      id: "asian",
      name: "Asian Art",
      floor: "2nd Floor",
      description:
        "Art from East Asia, South Asia, and Southeast Asia, including the Astor Court Chinese scholar's garden.",
      artworks: [],
      provenance: "general-context",
    },
  ];
}

// =============================================================================
// PUBLIC ACCESSOR
// =============================================================================

/**
 * Get synced Met museum data.
 *
 * Lookup order: L1 (TTL cache) → L2 (Postgres) → undefined.
 * This is an async function because L2 requires a DB query.
 */
export async function getMetSyncedData(): Promise<MuseumData | undefined> {
  // L1: hot cache
  const cached = museumDataCache.get("met");
  if (cached) return cached;

  // L2: Postgres
  const dbData = await loadFromDatabase();
  if (dbData) {
    museumDataCache.set("met", dbData); // warm L1 for next call
    return dbData;
  }

  return undefined;
}

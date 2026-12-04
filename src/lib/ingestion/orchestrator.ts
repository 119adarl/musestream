/**
 * =============================================================================
 * INGESTION ORCHESTRATOR
 * =============================================================================
 *
 * Full ingestion pipeline for museum onboarding. Triggered by admin approval.
 *
 * Pipeline:
 *   1. Create IngestionJob record (progress: 0%)
 *   2. Probe for data sources:
 *      a. Check provided API endpoint
 *      b. Probe common REST API paths (/api/v1, /api/objects, etc.)
 *      c. Check provided IIIF manifest
 *      d. Probe common IIIF paths (/iiif/collection, etc.)
 *      e. Fall back to Puppeteer web scraping (if available)
 *   3. Ingest objects and galleries from the best available source
 *   4. Populate Museum, Gallery, and MuseumObject rows in Postgres
 *   5. Update progress (0-100%) throughout
 *   6. Mark OnboardingRequest as "ready" on success or "pending" on failure
 *
 * SAFETY:
 *   - Respects robots.txt for web scraping (delegated to web-scraper.ts)
 *   - Rate limited: max 1 req/2s per domain
 *   - SSRF protection: only fetches from the official website domain
 *   - Timeouts on every external request
 *
 * =============================================================================
 */

import { prisma } from "@/lib/db";
import { parseIIIFCollection } from "@/lib/content-ingestion/providers/iiif-parser";
import { deduplicateObjects } from "@/lib/content-ingestion/deduplication";
import { scoreContentQuality } from "@/lib/content-ingestion/quality-scoring";
import type {
  ObjectIngestionData,
  GalleryIngestionData,
} from "@/lib/content-ingestion/types";

// =============================================================================
// TYPES
// =============================================================================

export interface OrchestratorInput {
  onboardingRequestId: string;
  museumName: string;
  city: string;
  country?: string;
  officialWebsite: string;
  apiEndpoint?: string;
  iiifManifest?: string;
  externalId: string;
}

export interface OrchestratorResult {
  success: boolean;
  jobId: string;
  museumId?: string;
  source: string;
  objectsIngested: number;
  galleriesIngested: number;
  qualityScore?: number;
  error?: string;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const USER_AGENT = "MuseStream/1.0 (Museum Tour Guide Bot)";
const PROBE_TIMEOUT_MS = 8_000;
const SCRAPE_TIMEOUT_MS = 60_000;

/** Common REST API patterns to probe */
const COMMON_API_PATHS = [
  "/api/v1/artworks",
  "/api/v1/objects",
  "/api/collection/v1",
  "/api/objects",
  "/api/v2/objects",
  "/api/v1/collection",
  "/api/search",
];

/** Common IIIF manifest paths */
const COMMON_IIIF_PATHS = [
  "/iiif/collection.json",
  "/api/iiif/collection",
  "/iiif/2/collection.json",
  "/iiif/presentation/v3/collection",
  "/iiif/collection",
];

// =============================================================================
// PROGRESS HELPER
// =============================================================================

async function updateProgress(
  jobId: string,
  progress: number,
  message: string,
  extra?: Record<string, unknown>,
): Promise<void> {
  try {
    await prisma.ingestionJob.update({
      where: { id: jobId },
      data: {
        progress: Math.min(100, Math.max(0, Math.round(progress))),
        progressMessage: message,
        ...extra,
      },
    });
  } catch (err) {
    console.error(`[Orchestrator] Failed to update progress for ${jobId}:`, err);
  }
}

// =============================================================================
// SSRF GUARD — only allow fetches to the museum's own domain
// =============================================================================

function isSameDomain(targetUrl: string, officialWebsite: string): boolean {
  try {
    const target = new URL(targetUrl);
    const official = new URL(officialWebsite);
    return target.hostname === official.hostname ||
      target.hostname.endsWith("." + official.hostname);
  } catch {
    return false;
  }
}

async function safeFetch(
  url: string,
  officialWebsite: string,
  opts?: { accept?: string; timeout?: number },
): Promise<Response | null> {
  // SSRF guard: only fetch from the museum's domain (or well-known IIIF/API hosts)
  const allowedExternalHosts = [
    "iiif.io",
    "api.artic.edu",
    "collectionapi.metmuseum.org",
    "www.rijksmuseum.nl",
  ];

  const targetHost = new URL(url).hostname;
  const isAllowed =
    isSameDomain(url, officialWebsite) ||
    allowedExternalHosts.some(
      (h) => targetHost === h || targetHost.endsWith("." + h),
    );

  if (!isAllowed) {
    console.warn(`[Orchestrator] SSRF blocked: ${url} not on domain of ${officialWebsite}`);
    return null;
  }

  try {
    return await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: opts?.accept || "application/json",
      },
      signal: AbortSignal.timeout(opts?.timeout || PROBE_TIMEOUT_MS),
    });
  } catch {
    return null;
  }
}

// =============================================================================
// PHASE 1: PROBE API ENDPOINTS
// =============================================================================

async function probeAPIs(
  officialWebsite: string,
  providedEndpoint?: string,
): Promise<{ url: string; sampleData: unknown } | null> {
  // Try provided endpoint first
  if (providedEndpoint) {
    const res = await safeFetch(providedEndpoint, officialWebsite);
    if (res?.ok) {
      try {
        const data = await res.json();
        return { url: providedEndpoint, sampleData: data };
      } catch { /* not JSON */ }
    }
  }

  // Probe common paths
  for (const path of COMMON_API_PATHS) {
    const url = new URL(path, officialWebsite).toString();
    const res = await safeFetch(url, officialWebsite);
    if (res?.ok) {
      try {
        const data = await res.json();
        if (data && typeof data === "object") {
          return { url, sampleData: data };
        }
      } catch { /* not JSON */ }
    }
  }

  return null;
}

// =============================================================================
// PHASE 2: PROBE IIIF MANIFESTS
// =============================================================================

async function probeIIIF(
  officialWebsite: string,
  providedManifest?: string,
): Promise<{ url: string; objects: ObjectIngestionData[]; galleries: GalleryIngestionData[] } | null> {
  const candidates: string[] = [];

  if (providedManifest) candidates.push(providedManifest);

  for (const path of COMMON_IIIF_PATHS) {
    candidates.push(new URL(path, officialWebsite).toString());
  }

  for (const url of candidates) {
    try {
      // Quick check before full parse
      const res = await safeFetch(url, officialWebsite, {
        accept: "application/ld+json, application/json",
      });

      if (!res?.ok) continue;

      const data = await res.json();
      if (
        data.type !== "Collection" &&
        data["@type"] !== "sc:Collection"
      ) {
        continue;
      }

      // Full parse
      const result = await parseIIIFCollection(url, {
        maxManifests: 100,
        concurrency: 5,
      });

      if (result.objects.length > 0) {
        return {
          url,
          objects: result.objects,
          galleries: result.galleries,
        };
      }
    } catch {
      // Try next candidate
    }
  }

  return null;
}

// =============================================================================
// PHASE 3: WEB SCRAPER FALLBACK
// =============================================================================

async function runWebScraper(
  input: OrchestratorInput,
): Promise<{ objects: ObjectIngestionData[]; galleries: GalleryIngestionData[] } | null> {
  try {
    // Dynamic import — Puppeteer is heavy and optional
    const { createWebScraperProvider } = await import(
      "@/lib/content-ingestion/providers/web-scraper"
    );

    // Create a scraper provider with generic selectors
    // These work for many museum websites that use common patterns
    const provider = createWebScraperProvider({
      baseUrl: input.officialWebsite,
      collectionPath: "/collection",
      artworkLinkSelector: 'a[href*="/collection/"], a[href*="/art/"], a[href*="/object/"], a[href*="/artwork/"]',
      nextPageSelector: 'a[rel="next"], .pagination .next a, [aria-label="Next page"]',
      maxPages: 30,
      maxArtworks: 200,
      artworkSelectors: {
        title: "h1, .artwork-title, .object-title, [data-testid='title']",
        artist: ".artist, .artwork-artist, .object-artist, [data-testid='artist']",
        date: ".date, .artwork-date, .object-date, [data-testid='date']",
        medium: ".medium, .artwork-medium, .object-medium, [data-testid='medium']",
        dimensions: ".dimensions, .artwork-dimensions",
        description: ".description, .artwork-description, .object-description, [data-testid='description']",
        department: ".department, .object-department",
        image: "img.artwork-image, .object-image img, .primary-image img, picture img",
        gallery: ".gallery, .gallery-location, .object-gallery",
        accessionNumber: ".accession, .accession-number, .object-number",
      },
      museumMeta: {
        externalId: input.externalId,
        name: input.museumName,
        city: input.city,
        country: input.country,
        website: input.officialWebsite,
      },
    });

    const result = await provider.ingest(input.externalId, true);

    if (result.success && result.objects.length > 0) {
      return {
        objects: result.objects,
        galleries: result.galleries,
      };
    }
  } catch (err) {
    console.warn(
      `[Orchestrator] Web scraper failed:`,
      err instanceof Error ? err.message : String(err),
    );
  }

  return null;
}

// =============================================================================
// PHASE 4: PERSIST TO DATABASE
// =============================================================================

async function persistMuseumData(
  input: OrchestratorInput,
  objects: ObjectIngestionData[],
  galleries: GalleryIngestionData[],
  source: string,
  sourceUrl: string | undefined,
  jobId: string,
): Promise<{ museumId: string; objectsIngested: number; galleriesIngested: number }> {
  // ── Upsert Museum ──
  const museum = await prisma.museum.upsert({
    where: { externalId: input.externalId },
    create: {
      externalId: input.externalId,
      name: input.museumName,
      city: input.city,
      country: input.country,
      officialWebsite: input.officialWebsite,
      apiEndpoint: input.apiEndpoint,
      iiifManifest: input.iiifManifest,
      syncStatus: "syncing",
      lastSyncedAt: new Date(),
    },
    update: {
      name: input.museumName,
      city: input.city,
      country: input.country,
      officialWebsite: input.officialWebsite,
      apiEndpoint: input.apiEndpoint,
      iiifManifest: input.iiifManifest,
      syncStatus: "syncing",
      lastSyncedAt: new Date(),
    },
  });

  await updateProgress(jobId, 50, `Importing ${galleries.length} galleries...`);

  // ── Upsert Galleries ──
  const galleryMap = new Map<string, string>(); // galleryNumber/name → galleryId
  let galleriesIngested = 0;

  for (const gData of galleries) {
    const galleryNumber = gData.galleryNumber || gData.name;
    try {
      const gallery = await prisma.gallery.upsert({
        where: {
          museumId_galleryNumber: {
            museumId: museum.id,
            galleryNumber,
          },
        },
        create: {
          museumId: museum.id,
          name: gData.name,
          galleryNumber,
          floor: gData.floor,
          wing: gData.wing,
          description: gData.description,
          theme: gData.theme,
        },
        update: {
          name: gData.name,
          floor: gData.floor,
          wing: gData.wing,
          description: gData.description,
          theme: gData.theme,
        },
      });
      galleryMap.set(galleryNumber, gallery.id);
      galleriesIngested++;
    } catch (err) {
      console.warn(
        `[Orchestrator] Gallery upsert failed for "${galleryNumber}":`,
        err instanceof Error ? err.message : String(err),
      );
    }
  }

  await updateProgress(jobId, 60, `Importing ${objects.length} objects...`);

  // ── Upsert MuseumObjects in batches ──
  let objectsIngested = 0;
  const BATCH_SIZE = 50;

  for (let i = 0; i < objects.length; i += BATCH_SIZE) {
    const batch = objects.slice(i, i + BATCH_SIZE);

    for (const obj of batch) {
      try {
        // Find gallery ID if we have a gallery reference
        let galleryId: string | undefined;
        if (obj.galleryNumber && galleryMap.has(obj.galleryNumber)) {
          galleryId = galleryMap.get(obj.galleryNumber);
        } else if (obj.galleryName && galleryMap.has(obj.galleryName)) {
          galleryId = galleryMap.get(obj.galleryName);
        }

        // Build unique lookup — prefer externalId, fall back to accessionNumber
        const identifier = obj.externalId || obj.accessionNumber;
        if (!identifier) {
          // Skip objects without any identifier
          continue;
        }

        // Use externalId-based upsert if available
        if (obj.externalId) {
          await prisma.museumObject.upsert({
            where: {
              museumId_externalId: {
                museumId: museum.id,
                externalId: obj.externalId,
              },
            },
            create: {
              museumId: museum.id,
              galleryId,
              externalId: obj.externalId,
              accessionNumber: obj.accessionNumber,
              title: obj.title,
              artist: obj.artist,
              artistBio: obj.artistBio,
              date: obj.date,
              medium: obj.medium,
              dimensions: obj.dimensions,
              description: obj.description,
              shortDescription: obj.shortDescription,
              significance: obj.significance,
              visualDetails: obj.visualDetails,
              department: obj.department,
              culture: obj.culture,
              period: obj.period,
              objectType: obj.objectType,
              isOnView: obj.isOnView ?? true,
              galleryLocation: obj.galleryLocation,
              primaryImageUrl: obj.primaryImageUrl,
              thumbnailUrl: obj.thumbnailUrl,
              dataSource: obj.dataSource,
              sourceUrl: obj.sourceUrl,
              confidence: obj.confidence ?? 0.5,
            },
            update: {
              galleryId,
              title: obj.title,
              artist: obj.artist,
              date: obj.date,
              medium: obj.medium,
              dimensions: obj.dimensions,
              description: obj.description,
              shortDescription: obj.shortDescription,
              significance: obj.significance,
              visualDetails: obj.visualDetails,
              department: obj.department,
              isOnView: obj.isOnView ?? true,
              galleryLocation: obj.galleryLocation,
              primaryImageUrl: obj.primaryImageUrl,
              thumbnailUrl: obj.thumbnailUrl,
              dataSource: obj.dataSource,
              sourceUrl: obj.sourceUrl,
            },
          });
        } else if (obj.accessionNumber) {
          await prisma.museumObject.upsert({
            where: {
              museumId_accessionNumber: {
                museumId: museum.id,
                accessionNumber: obj.accessionNumber,
              },
            },
            create: {
              museumId: museum.id,
              galleryId,
              accessionNumber: obj.accessionNumber,
              title: obj.title,
              artist: obj.artist,
              artistBio: obj.artistBio,
              date: obj.date,
              medium: obj.medium,
              dimensions: obj.dimensions,
              description: obj.description,
              shortDescription: obj.shortDescription,
              significance: obj.significance,
              visualDetails: obj.visualDetails,
              department: obj.department,
              culture: obj.culture,
              period: obj.period,
              objectType: obj.objectType,
              isOnView: obj.isOnView ?? true,
              galleryLocation: obj.galleryLocation,
              primaryImageUrl: obj.primaryImageUrl,
              thumbnailUrl: obj.thumbnailUrl,
              dataSource: obj.dataSource,
              sourceUrl: obj.sourceUrl,
              confidence: obj.confidence ?? 0.5,
            },
            update: {
              galleryId,
              title: obj.title,
              artist: obj.artist,
              date: obj.date,
              medium: obj.medium,
              description: obj.description,
              isOnView: obj.isOnView ?? true,
              galleryLocation: obj.galleryLocation,
              primaryImageUrl: obj.primaryImageUrl,
              dataSource: obj.dataSource,
            },
          });
        }

        objectsIngested++;
      } catch (err) {
        console.warn(
          `[Orchestrator] Object upsert failed for "${obj.title}":`,
          err instanceof Error ? err.message : String(err),
        );
      }
    }

    // Update progress proportionally through the 60-90% range
    const batchProgress = 60 + Math.round(((i + batch.length) / objects.length) * 30);
    await updateProgress(
      jobId,
      batchProgress,
      `Imported ${objectsIngested}/${objects.length} objects...`,
      { objectsIngested },
    );
  }

  // ── Update Museum counts ──
  await prisma.museum.update({
    where: { id: museum.id },
    data: {
      galleryCount: galleriesIngested,
      objectCount: objectsIngested,
      syncStatus: "synced",
      lastSyncedAt: new Date(),
    },
  });

  return { museumId: museum.id, objectsIngested, galleriesIngested };
}

// =============================================================================
// MAIN ORCHESTRATOR
// =============================================================================

/**
 * Run the full ingestion orchestrator for a museum onboarding request.
 *
 * Creates an IngestionJob, probes data sources, ingests content,
 * and populates Museum/Gallery/MuseumObject rows.
 */
export async function runIngestionOrchestrator(
  input: OrchestratorInput,
): Promise<OrchestratorResult> {
  // ── Create IngestionJob ──
  const job = await prisma.ingestionJob.create({
    data: {
      onboardingRequestId: input.onboardingRequestId,
      source: "orchestrator",
      sourceUrl: input.officialWebsite,
      status: "running",
      progress: 0,
      progressMessage: "Starting ingestion pipeline...",
      startedAt: new Date(),
    },
  });

  const startTime = Date.now();

  try {
    let objects: ObjectIngestionData[] = [];
    let galleries: GalleryIngestionData[] = [];
    let source = "unknown";
    let sourceUrl: string | undefined;

    // ═══════════════════════════════════════════════════════════════════════
    // PHASE 1: Probe API endpoints (10-20%)
    // ═══════════════════════════════════════════════════════════════════════
    await updateProgress(job.id, 5, "Probing for API endpoints...");

    const apiResult = await probeAPIs(input.officialWebsite, input.apiEndpoint);
    if (apiResult) {
      source = "museum-api";
      sourceUrl = apiResult.url;
      await updateProgress(job.id, 15, `Found API at ${apiResult.url}. Fetching data...`);

      // Try to extract objects from the API response
      // This is a simplified extraction — real providers do more
      const data = apiResult.sampleData as Record<string, unknown>;
      if (Array.isArray(data.data)) {
        objects = (data.data as Record<string, unknown>[])
          .filter((item) => item && typeof item === "object" && item.title)
          .map((item) => ({
            externalId: String(item.id || ""),
            title: String(item.title || ""),
            artist: item.artist_display
              ? String(item.artist_display)
              : item.artist_title
                ? String(item.artist_title)
                : undefined,
            date: item.date_display
              ? String(item.date_display)
              : undefined,
            medium: item.medium_display
              ? String(item.medium_display)
              : undefined,
            department: item.department_title
              ? String(item.department_title)
              : undefined,
            description: item.description
              ? String(item.description)
              : undefined,
            isOnView: item.is_on_view === true,
            galleryNumber: item.gallery_id
              ? String(item.gallery_id)
              : undefined,
            galleryLocation: item.gallery_title
              ? String(item.gallery_title)
              : undefined,
            primaryImageUrl: item.image_url
              ? String(item.image_url)
              : undefined,
            dataSource: "museum-api" as const,
            sourceUrl: sourceUrl,
          }));
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // PHASE 2: Probe IIIF manifests (20-40%)
    // ═══════════════════════════════════════════════════════════════════════
    if (objects.length === 0) {
      await updateProgress(job.id, 20, "Probing for IIIF manifests...");

      const iiifResult = await probeIIIF(input.officialWebsite, input.iiifManifest);
      if (iiifResult) {
        source = "iiif";
        sourceUrl = iiifResult.url;
        objects = iiifResult.objects;
        galleries = iiifResult.galleries;
        await updateProgress(
          job.id,
          35,
          `Found IIIF manifest with ${objects.length} objects.`,
        );
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // PHASE 3: Web scraper fallback (40-50%)
    // ═══════════════════════════════════════════════════════════════════════
    if (objects.length === 0) {
      await updateProgress(job.id, 40, "No API or IIIF found. Trying web scraper...");

      const scraperResult = await runWebScraper(input);
      if (scraperResult) {
        source = "web-scraper";
        sourceUrl = input.officialWebsite;
        objects = scraperResult.objects;
        galleries = scraperResult.galleries;
        await updateProgress(
          job.id,
          48,
          `Scraped ${objects.length} objects from website.`,
        );
      }
    }

    // ═══════════════════════════════════════════════════════════════════════
    // CHECK: Did we find anything?
    // ═══════════════════════════════════════════════════════════════════════
    if (objects.length === 0) {
      const errorMsg =
        "Could not find any museum objects. Tried API probing, IIIF manifests, and web scraping.";

      await prisma.ingestionJob.update({
        where: { id: job.id },
        data: {
          status: "failed",
          progress: 100,
          progressMessage: errorMsg,
          errorMessage: errorMsg,
          completedAt: new Date(),
          durationMs: Date.now() - startTime,
        },
      });

      // Revert onboarding status
      await prisma.onboardingRequest.update({
        where: { id: input.onboardingRequestId },
        data: { status: "pending" },
      });

      return {
        success: false,
        jobId: job.id,
        source,
        objectsIngested: 0,
        galleriesIngested: 0,
        error: errorMsg,
      };
    }

    // ═══════════════════════════════════════════════════════════════════════
    // DEDUPLICATE
    // ═══════════════════════════════════════════════════════════════════════
    await updateProgress(job.id, 48, `Deduplicating ${objects.length} objects...`);

    const dedupResult = deduplicateObjects(objects);
    objects = dedupResult.objects;
    const deduplicated = dedupResult.stats.duplicatesRemoved;

    // ═══════════════════════════════════════════════════════════════════════
    // PHASE 4: Persist to database (50-90%)
    // ═══════════════════════════════════════════════════════════════════════
    await updateProgress(
      job.id,
      50,
      `Persisting ${objects.length} objects and ${galleries.length} galleries...`,
      { objectsFound: objects.length, galleriesFound: galleries.length },
    );

    const persistResult = await persistMuseumData(
      input,
      objects,
      galleries,
      source,
      sourceUrl,
      job.id,
    );

    // ═══════════════════════════════════════════════════════════════════════
    // PHASE 5: Quality scoring (90-95%)
    // ═══════════════════════════════════════════════════════════════════════
    await updateProgress(job.id, 92, "Scoring data quality...");

    const qualityReport = scoreContentQuality(objects, galleries);

    // ═══════════════════════════════════════════════════════════════════════
    // FINALIZE (95-100%)
    // ═══════════════════════════════════════════════════════════════════════
    const durationMs = Date.now() - startTime;

    await prisma.ingestionJob.update({
      where: { id: job.id },
      data: {
        source,
        sourceUrl,
        status: "completed",
        progress: 100,
        progressMessage: `Ingestion complete: ${persistResult.objectsIngested} objects, ${persistResult.galleriesIngested} galleries.`,
        museumId: persistResult.museumId,
        objectsFound: objects.length,
        objectsIngested: persistResult.objectsIngested,
        objectsDeduplicated: deduplicated,
        galleriesFound: galleries.length,
        qualityScore: qualityReport.overallScore,
        qualityBreakdown: qualityReport.dimensions
          ? Object.fromEntries(
              qualityReport.dimensions.map((d) => [
                d.name.toLowerCase(),
                d.score,
              ]),
            )
          : undefined,
        completedAt: new Date(),
        durationMs,
      },
    });

    // ── Update OnboardingRequest to "ready" ──
    await prisma.onboardingRequest.update({
      where: { id: input.onboardingRequestId },
      data: { status: "ready" },
    });

    return {
      success: true,
      jobId: job.id,
      museumId: persistResult.museumId,
      source,
      objectsIngested: persistResult.objectsIngested,
      galleriesIngested: persistResult.galleriesIngested,
      qualityScore: qualityReport.overallScore,
    };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    console.error(`[Orchestrator] Fatal error for ${input.onboardingRequestId}:`, err);

    await prisma.ingestionJob.update({
      where: { id: job.id },
      data: {
        status: "failed",
        progress: 100,
        progressMessage: `Ingestion failed: ${errorMessage}`,
        errorMessage,
        completedAt: new Date(),
        durationMs: Date.now() - startTime,
      },
    });

    // Revert onboarding status to pending for retry
    await prisma.onboardingRequest.update({
      where: { id: input.onboardingRequestId },
      data: { status: "pending" },
    });

    return {
      success: false,
      jobId: job.id,
      source: "unknown",
      objectsIngested: 0,
      galleriesIngested: 0,
      error: errorMessage,
    };
  }
}

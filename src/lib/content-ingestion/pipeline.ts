/**
 * =============================================================================
 * MUSEUM CONTENT INGESTION PIPELINE
 * =============================================================================
 * Main entry point for ingesting museum content from various sources
 * 
 * Pipeline:
 * 1. Select appropriate provider based on museum ID
 * 2. Ingest content (galleries, objects)
 * 3. Store in database with versioning
 * 4. Validate data sufficiency
 */

import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type {
  IngestionResult,
  DataSufficiencyResult,
  ContentIngestionProvider,
} from "./types";
import { 
  checkDataSufficiency, 
  checkDataSufficiencyInMemory,
  formatSufficiencyError,
} from "./sufficiency-check";
import { aicIngestionProvider } from "./providers/aic-ingestion";
import { metIngestionProvider } from "./providers/met-ingestion";
import { rijksIngestionProvider } from "./providers/rijks-ingestion";
import { cooperHewittIngestionProvider } from "./providers/cooperhewitt-ingestion";
import { ngaIngestionProvider } from "./providers/nga-ingestion";

// =============================================================================
// PROVIDER REGISTRY
// =============================================================================

const providers: ContentIngestionProvider[] = [
  aicIngestionProvider,
  metIngestionProvider,
  rijksIngestionProvider,
  cooperHewittIngestionProvider,
  ngaIngestionProvider,
];

/**
 * Get ingestion provider for a museum
 */
export function getIngestionProvider(museumId: string): ContentIngestionProvider | undefined {
  return providers.find(p => p.canHandle(museumId));
}

/**
 * Register a new provider at runtime (for IIIF and scraper providers
 * created dynamically during museum onboarding).
 */
export function registerProvider(provider: ContentIngestionProvider): void {
  // Avoid duplicates
  const existingIdx = providers.findIndex(p => p.id === provider.id);
  if (existingIdx >= 0) {
    providers[existingIdx] = provider;
  } else {
    providers.push(provider);
  }
  console.log(`[Pipeline] Registered provider: ${provider.id} (${provider.supportedMuseums.join(", ")})`);
}

/**
 * List all available providers
 */
export function listProviders(): Array<{ id: string; name: string; museums: string[] }> {
  return providers.map(p => ({
    id: p.id,
    name: p.name,
    museums: p.supportedMuseums,
  }));
}

// =============================================================================
// INGESTION PIPELINE
// =============================================================================

export interface PipelineResult {
  success: boolean;
  ingestion?: IngestionResult;
  sufficiency: DataSufficiencyResult;
  version?: number;
  error?: string;
}

/**
 * Run the full content ingestion pipeline for a museum
 * 
 * 1. Ingest from provider
 * 2. Store in database
 * 3. Create content version
 * 4. Check data sufficiency
 */
export async function runIngestionPipeline(
  museumId: string,
  options: {
    forceRefresh?: boolean;
    skipDatabase?: boolean;
  } = {}
): Promise<PipelineResult> {
  const { forceRefresh = false, skipDatabase = false } = options;
  
  console.log(`[Pipeline] Starting ingestion for museum: ${museumId}`);
  
  // Get provider
  const provider = getIngestionProvider(museumId);
  
  if (!provider) {
    return {
      success: false,
      sufficiency: {
        isSufficient: false,
        objectCount: 0,
        requiredMinimum: 30,
        galleryCount: 0,
        hasOfficialWebsite: false,
        hasApiOrIiif: false,
        reasons: [`No ingestion provider available for museum: ${museumId}`],
        suggestions: [
          "Check if the museum ID is correct",
          "This museum may need a custom ingestion provider",
        ],
      },
      error: `No ingestion provider for ${museumId}`,
    };
  }
  
  // Run ingestion
  const ingestionResult = await provider.ingest(museumId, forceRefresh);
  
  if (!ingestionResult.success) {
    return {
      success: false,
      ingestion: ingestionResult,
      sufficiency: checkDataSufficiencyInMemory(0, 0, false, false),
      error: ingestionResult.error,
    };
  }
  
  // Check sufficiency immediately (before database storage)
  const sufficiency = checkDataSufficiencyInMemory(
    ingestionResult.objects.length,
    ingestionResult.galleries.length,
    !!ingestionResult.museum?.officialWebsite,
    !!(ingestionResult.museum?.apiEndpoint || ingestionResult.museum?.iiifManifest)
  );
  
  // Store in database (if not skipped)
  let version: number | undefined;
  
  if (!skipDatabase && ingestionResult.museum) {
    try {
      version = await storeIngestionResult(museumId, ingestionResult);
      console.log(`[Pipeline] Stored version ${version} in database`);
    } catch (err) {
      console.error(`[Pipeline] Failed to store in database:`, err);
      // Continue anyway - ingestion was successful
    }
  }
  
  // Log sufficiency status
  if (!sufficiency.isSufficient) {
    console.warn(`[Pipeline] Data sufficiency check FAILED:`);
    console.warn(formatSufficiencyError(sufficiency));
  } else {
    console.log(`[Pipeline] Data sufficiency check PASSED: ${sufficiency.objectCount} objects`);
  }
  
  return {
    success: true,
    ingestion: ingestionResult,
    sufficiency,
    version,
  };
}

/**
 * Store ingestion result in database with versioning
 */
async function storeIngestionResult(
  museumId: string,
  result: IngestionResult
): Promise<number> {
  if (!result.museum) {
    throw new Error("No museum data to store");
  }
  
  const museum = result.museum;
  
  // Upsert museum
  const dbMuseum = await prisma.museum.upsert({
    where: { externalId: museumId },
    update: {
      name: museum.name,
      city: museum.city,
      country: museum.country,
      address: museum.address,
      officialWebsite: museum.officialWebsite,
      apiEndpoint: museum.apiEndpoint,
      iiifManifest: museum.iiifManifest,
      openingHours: museum.openingHours ?? Prisma.JsonNull,
      layoutNotes: museum.layoutNotes,
      floorCount: museum.floorCount,
      entranceInfo: museum.entranceInfo,
      galleryCount: result.galleries.length,
      objectCount: result.objects.length,
      lastSyncedAt: new Date(),
      syncStatus: "synced",
      syncError: null,
      ...(museum.layoutType ? { layoutType: museum.layoutType } : {}),
      ...(museum.galleryNames ? { galleryNames: museum.galleryNames } : {}),
      // layoutData is a serialised DetectedMuseumLayout (plain JSON), stored in a Json column.
      ...(museum.layoutData ? { layoutData: museum.layoutData as Prisma.InputJsonObject } : {}),
      ...(museum.layoutConfidence != null ? { layoutConfidence: museum.layoutConfidence } : {}),
    },
    create: {
      externalId: museumId,
      name: museum.name,
      city: museum.city,
      country: museum.country,
      address: museum.address,
      officialWebsite: museum.officialWebsite,
      apiEndpoint: museum.apiEndpoint,
      iiifManifest: museum.iiifManifest,
      openingHours: museum.openingHours ?? Prisma.JsonNull,
      layoutNotes: museum.layoutNotes,
      floorCount: museum.floorCount,
      entranceInfo: museum.entranceInfo,
      galleryCount: result.galleries.length,
      objectCount: result.objects.length,
      lastSyncedAt: new Date(),
      syncStatus: "synced",
      ...(museum.layoutType ? { layoutType: museum.layoutType } : {}),
      ...(museum.galleryNames ? { galleryNames: museum.galleryNames } : {}),
      // layoutData is a serialised DetectedMuseumLayout (plain JSON), stored in a Json column.
      ...(museum.layoutData ? { layoutData: museum.layoutData as Prisma.InputJsonObject } : {}),
      ...(museum.layoutConfidence != null ? { layoutConfidence: museum.layoutConfidence } : {}),
    },
  });
  
  // Get current version
  const lastVersion = await prisma.contentVersion.findFirst({
    where: { museumId: dbMuseum.id },
    orderBy: { version: "desc" },
  });
  
  const newVersion = (lastVersion?.version || 0) + 1;
  
  // Delete old galleries and objects (for clean sync)
  await prisma.gallery.deleteMany({ where: { museumId: dbMuseum.id } });
  await prisma.museumObject.deleteMany({ where: { museumId: dbMuseum.id } });
  
  // Create galleries
  const galleryMap = new Map<string, string>(); // name -> dbId
  
  for (const gallery of result.galleries) {
    const dbGallery = await prisma.gallery.create({
      data: {
        museumId: dbMuseum.id,
        name: gallery.name,
        galleryNumber: gallery.galleryNumber,
        floor: gallery.floor,
        wing: gallery.wing,
        description: gallery.description,
        theme: gallery.theme,
      },
    });
    
    if (gallery.name) {
      galleryMap.set(gallery.name, dbGallery.id);
    }
    if (gallery.galleryNumber) {
      galleryMap.set(gallery.galleryNumber, dbGallery.id);
    }
  }
  
  // Create objects in batches
  const batchSize = 50;
  for (let i = 0; i < result.objects.length; i += batchSize) {
    const batch = result.objects.slice(i, i + batchSize);
    
    await prisma.museumObject.createMany({
      data: batch.map(obj => ({
        museumId: dbMuseum.id,
        galleryId: obj.galleryName ? galleryMap.get(obj.galleryName) : 
                   obj.galleryNumber ? galleryMap.get(obj.galleryNumber) : undefined,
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
      })),
      skipDuplicates: true,
    });
  }
  
  // Create content version
  await prisma.contentVersion.create({
    data: {
      museumId: dbMuseum.id,
      version: newVersion,
      syncSource: result.objects[0]?.dataSource || "unknown",
      galleryCount: result.galleries.length,
      objectCount: result.objects.length,
      objectsAdded: result.objects.length, // For initial sync, all are new
      objectsUpdated: 0,
      objectsRemoved: 0,
      syncDurationMs: result.stats.syncDurationMs,
    },
  });
  
  return newVersion;
}

// =============================================================================
// QUERY HELPERS
// =============================================================================

/**
 * Get museum content from database
 */
export async function getMuseumContent(museumId: string) {
  const museum = await prisma.museum.findUnique({
    where: { externalId: museumId },
    include: {
      galleries: true,
      objects: {
        where: { isOnView: true },
        orderBy: { title: "asc" },
      },
      contentVersions: {
        orderBy: { version: "desc" },
        take: 1,
      },
    },
  });
  
  return museum;
}

/**
 * Check if museum needs sync (last sync > 24h ago)
 */
export async function needsSync(museumId: string): Promise<boolean> {
  const museum = await prisma.museum.findUnique({
    where: { externalId: museumId },
    select: { lastSyncedAt: true },
  });
  
  if (!museum || !museum.lastSyncedAt) {
    return true;
  }
  
  const hoursSinceSync = (Date.now() - museum.lastSyncedAt.getTime()) / (1000 * 60 * 60);
  return hoursSinceSync > 24;
}

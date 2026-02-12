/**
 * =============================================================================
 * IIIF PRESENTATION API 3.0 MANIFEST PARSER
 * =============================================================================
 *
 * Parses IIIF Presentation API 3.0 Collection and Manifest resources to
 * extract museum objects, galleries, and metadata for MuseStream ingestion.
 *
 * Supports:
 *   - Collection manifests (top-level museum collection)
 *   - Manifest resources (individual object/exhibit)
 *   - Multilingual label/summary extraction
 *   - Image service resolution (IIIF Image API 3.0)
 *   - Canvas-level metadata (dimensions, annotations)
 *
 * Reference: https://iiif.io/api/presentation/3.0/
 */

import type {
  ContentIngestionProvider,
  IngestionResult,
  GalleryIngestionData,
  ObjectIngestionData,
} from "../types";

// =============================================================================
// IIIF 3.0 TYPE DEFINITIONS
// =============================================================================

/** Internationalized string value — IIIF uses { lang: [values] } */
type IIIFLocalizedValue = Record<string, string[]>;

/** IIIF Resource with common properties */
interface IIIFResource {
  id: string;
  type: string;
  label?: IIIFLocalizedValue;
  summary?: IIIFLocalizedValue;
  metadata?: IIIFMetadataEntry[];
  thumbnail?: IIIFImageResource[];
  requiredStatement?: IIIFMetadataEntry;
  rights?: string;
  provider?: IIIFProvider[];
  homepage?: IIIFExternalResource[];
  seeAlso?: IIIFExternalResource[];
}

interface IIIFMetadataEntry {
  label: IIIFLocalizedValue;
  value: IIIFLocalizedValue;
}

interface IIIFProvider {
  id: string;
  type: "Agent";
  label: IIIFLocalizedValue;
  homepage?: IIIFExternalResource[];
  logo?: IIIFImageResource[];
}

interface IIIFExternalResource {
  id: string;
  type: string;
  label?: IIIFLocalizedValue;
  format?: string;
  profile?: string;
}

interface IIIFImageResource {
  id: string;
  type: "Image";
  format?: string;
  width?: number;
  height?: number;
  service?: IIIFImageService[];
}

interface IIIFImageService {
  id: string;
  type: string;
  profile: string;
}

/** IIIF 3.0 Collection */
interface IIIFCollection extends IIIFResource {
  type: "Collection";
  items: Array<IIIFCollectionItem | IIIFManifestRef>;
}

interface IIIFCollectionItem {
  id: string;
  type: "Collection" | "Manifest";
  label?: IIIFLocalizedValue;
  thumbnail?: IIIFImageResource[];
}

interface IIIFManifestRef {
  id: string;
  type: "Manifest";
  label?: IIIFLocalizedValue;
}

/** IIIF 3.0 Manifest */
interface IIIFManifest extends IIIFResource {
  type: "Manifest";
  items: IIIFCanvas[];
  structures?: IIIFRange[];
}

/** IIIF 3.0 Canvas */
interface IIIFCanvas extends IIIFResource {
  type: "Canvas";
  width?: number;
  height?: number;
  items?: IIIFAnnotationPage[];
}

interface IIIFAnnotationPage {
  id: string;
  type: "AnnotationPage";
  items?: IIIFAnnotation[];
}

interface IIIFAnnotation {
  id: string;
  type: "Annotation";
  motivation: string;
  body: IIIFAnnotationBody;
  target: string;
}

interface IIIFAnnotationBody {
  id: string;
  type: string;
  format?: string;
  width?: number;
  height?: number;
  service?: IIIFImageService[];
}

/** IIIF 3.0 Range (for structural navigation — galleries/sections) */
interface IIIFRange extends IIIFResource {
  type: "Range";
  items: Array<{ id: string; type: string }>;
}

// =============================================================================
// LOCALIZED VALUE HELPERS
// =============================================================================

/** Language preference order for extracting labels */
const LANG_PREFERENCE = ["en", "en-US", "en-GB", "none", "fr", "de", "es", "it"];

/**
 * Extract the best string from an IIIF localized value.
 * Tries preferred languages in order, falls back to first available.
 */
export function extractLabel(value?: IIIFLocalizedValue): string {
  if (!value) return "";

  for (const lang of LANG_PREFERENCE) {
    if (value[lang]?.length) {
      return value[lang][0];
    }
  }

  // Fall back to first available language
  const firstLang = Object.keys(value)[0];
  if (firstLang && value[firstLang]?.length) {
    return value[firstLang][0];
  }

  return "";
}

/**
 * Extract all strings from a localized value (joined)
 */
function extractFullText(value?: IIIFLocalizedValue): string {
  if (!value) return "";

  for (const lang of LANG_PREFERENCE) {
    if (value[lang]?.length) {
      return value[lang].join(" ");
    }
  }

  const firstLang = Object.keys(value)[0];
  if (firstLang && value[firstLang]?.length) {
    return value[firstLang].join(" ");
  }

  return "";
}

/**
 * Extract a specific metadata field by label (case-insensitive)
 */
function extractMetadataField(
  metadata: IIIFMetadataEntry[] | undefined,
  ...labels: string[]
): string | undefined {
  if (!metadata) return undefined;

  const normalizedLabels = labels.map((l) => l.toLowerCase());

  for (const entry of metadata) {
    const entryLabel = extractLabel(entry.label).toLowerCase();
    if (normalizedLabels.includes(entryLabel)) {
      return extractFullText(entry.value);
    }
  }

  return undefined;
}

// =============================================================================
// IMAGE EXTRACTION
// =============================================================================

/**
 * Extract the best image URL from a canvas or thumbnail.
 * Prefers IIIF Image Service for resizable images.
 */
function extractImageUrl(
  canvas?: IIIFCanvas,
  thumbnails?: IIIFImageResource[],
  size: "full" | "thumbnail" = "full"
): string | undefined {
  // Try canvas painting annotations first
  if (canvas?.items?.[0]?.items?.[0]) {
    const annotation = canvas.items[0].items[0];
    if (annotation.body?.service?.[0]) {
      const service = annotation.body.service[0];
      const dim = size === "thumbnail" ? "200," : "843,";
      return `${service.id}/full/${dim}/0/default.jpg`;
    }
    if (annotation.body?.id) {
      return annotation.body.id;
    }
  }

  // Fall back to thumbnail
  if (thumbnails?.[0]) {
    const thumb = thumbnails[0];
    if (thumb.service?.[0]) {
      const service = thumb.service[0];
      const dim = size === "thumbnail" ? "200," : "843,";
      return `${service.id}/full/${dim}/0/default.jpg`;
    }
    return thumb.id;
  }

  return undefined;
}

// =============================================================================
// MANIFEST PARSING
// =============================================================================

/**
 * Parse a single IIIF Manifest into a museum object.
 */
function parseManifestToObject(
  manifest: IIIFManifest,
  sourceUrl: string
): ObjectIngestionData {
  const title = extractLabel(manifest.label) || "Untitled";
  const description = extractFullText(manifest.summary);
  const metadata = manifest.metadata;

  const artist =
    extractMetadataField(metadata, "Artist", "Creator", "Author", "Maker") ||
    undefined;
  const date =
    extractMetadataField(metadata, "Date", "Date Created", "Creation Date") ||
    undefined;
  const medium =
    extractMetadataField(metadata, "Medium", "Materials", "Material") ||
    undefined;
  const dimensions =
    extractMetadataField(metadata, "Dimensions", "Size", "Physical Dimensions") ||
    undefined;
  const department =
    extractMetadataField(metadata, "Department", "Collection") ||
    undefined;
  const culture =
    extractMetadataField(metadata, "Culture", "Place", "Origin") ||
    undefined;
  const period =
    extractMetadataField(metadata, "Period", "Era", "Style") ||
    undefined;
  const objectType =
    extractMetadataField(metadata, "Type", "Object Type", "Classification", "Format") ||
    undefined;
  const accessionNumber =
    extractMetadataField(metadata, "Accession Number", "Reference Number", "Identifier") ||
    undefined;

  // Find the primary canvas for images
  const primaryCanvas = manifest.items?.[0];
  const primaryImage = extractImageUrl(primaryCanvas, manifest.thumbnail, "full");
  const thumbnailImage = extractImageUrl(primaryCanvas, manifest.thumbnail, "thumbnail");

  // Extract gallery hint from structures (ranges)
  let galleryName: string | undefined;
  if (manifest.structures?.length) {
    galleryName = extractLabel(manifest.structures[0].label) || undefined;
  }

  return {
    externalId: manifest.id,
    accessionNumber,
    title,
    artist,
    date,
    medium,
    dimensions,
    description: description || undefined,
    department,
    culture,
    period,
    objectType,
    isOnView: true,
    galleryName,
    primaryImageUrl: primaryImage,
    thumbnailUrl: thumbnailImage,
    dataSource: "iiif",
    sourceUrl,
    confidence: 0.85, // IIIF manifests are structured but not always complete
  };
}

// =============================================================================
// COLLECTION PARSING
// =============================================================================

interface ParseOptions {
  /** Maximum number of manifests to fetch from a collection (default: 200) */
  maxManifests?: number;
  /** Timeout per manifest fetch in ms (default: 8000) */
  manifestTimeoutMs?: number;
  /** Concurrent manifest fetches (default: 5) */
  concurrency?: number;
  /** Delay between batches in ms (default: 200) */
  batchDelayMs?: number;
}

/**
 * Fetch and validate a JSON resource as IIIF.
 */
async function fetchIIIF<T>(url: string, timeoutMs = 10000): Promise<T | null> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/ld+json;profile=\"http://iiif.io/api/presentation/3/context.json\", application/json",
        "User-Agent": "MuseStream/1.0 (IIIF Collection Parser)",
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      console.warn(`[IIIF] HTTP ${response.status} fetching ${url}`);
      return null;
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      console.warn(`[IIIF] Timeout fetching ${url}`);
    } else {
      console.warn(`[IIIF] Error fetching ${url}:`, err instanceof Error ? err.message : String(err));
    }
    return null;
  }
}

/**
 * Parse a full IIIF Collection, fetching referenced manifests.
 * Supports nested collections (one level deep).
 */
export async function parseIIIFCollection(
  collectionUrl: string,
  options: ParseOptions = {}
): Promise<{
  objects: ObjectIngestionData[];
  galleries: GalleryIngestionData[];
  warnings: string[];
}> {
  const {
    maxManifests = 200,
    manifestTimeoutMs = 8000,
    concurrency = 5,
    batchDelayMs = 200,
  } = options;

  const objects: ObjectIngestionData[] = [];
  const galleries: GalleryIngestionData[] = [];
  const warnings: string[] = [];

  console.log(`[IIIF] Fetching collection: ${collectionUrl}`);
  const collection = await fetchIIIF<IIIFCollection>(collectionUrl);

  if (!collection) {
    warnings.push("Failed to fetch IIIF collection manifest");
    return { objects, galleries, warnings };
  }

  if (collection.type !== "Collection") {
    // Might be a single manifest
    if (collection.type === "Manifest") {
      const obj = parseManifestToObject(collection as unknown as IIIFManifest, collectionUrl);
      objects.push(obj);
      return { objects, galleries, warnings };
    }
    warnings.push(`Unexpected IIIF type: ${collection.type} (expected Collection)`);
    return { objects, galleries, warnings };
  }

  // Collect all manifest URLs
  const manifestUrls: Array<{ url: string; galleryLabel?: string }> = [];

  for (const item of collection.items || []) {
    if (item.type === "Manifest") {
      manifestUrls.push({ url: item.id, galleryLabel: undefined });
    } else if (item.type === "Collection") {
      // Nested collection — treat as a gallery/section
      const subcollectionLabel = extractLabel(item.label) || "Unknown Section";

      if (!galleries.find((g) => g.name === subcollectionLabel)) {
        galleries.push({
          name: subcollectionLabel,
          description: `Section from IIIF collection`,
        });
      }

      // Fetch the sub-collection to get its manifests
      const subCollection = await fetchIIIF<IIIFCollection>(item.id);
      if (subCollection?.items) {
        for (const subItem of subCollection.items) {
          if (subItem.type === "Manifest") {
            manifestUrls.push({ url: subItem.id, galleryLabel: subcollectionLabel });
          }
        }
      } else {
        warnings.push(`Failed to fetch sub-collection: ${subcollectionLabel}`);
      }
    }
  }

  console.log(`[IIIF] Found ${manifestUrls.length} manifests to fetch (limit: ${maxManifests})`);

  // Limit manifests
  const toFetch = manifestUrls.slice(0, maxManifests);
  if (manifestUrls.length > maxManifests) {
    warnings.push(`Truncated to ${maxManifests} manifests (${manifestUrls.length} available)`);
  }

  // Fetch manifests in concurrent batches
  for (let i = 0; i < toFetch.length; i += concurrency) {
    const batch = toFetch.slice(i, i + concurrency);

    const results = await Promise.all(
      batch.map(async ({ url, galleryLabel }) => {
        const manifest = await fetchIIIF<IIIFManifest>(url, manifestTimeoutMs);
        if (!manifest || manifest.type !== "Manifest") {
          return null;
        }
        const obj = parseManifestToObject(manifest, url);
        if (galleryLabel) {
          obj.galleryName = galleryLabel;
        }
        return obj;
      })
    );

    for (const obj of results) {
      if (obj) objects.push(obj);
    }

    if (i + concurrency < toFetch.length) {
      await new Promise((resolve) => setTimeout(resolve, batchDelayMs));
    }

    if ((i + concurrency) % 50 === 0 || i + concurrency >= toFetch.length) {
      console.log(`[IIIF] Parsed ${Math.min(i + concurrency, toFetch.length)}/${toFetch.length} manifests`);
    }
  }

  return { objects, galleries, warnings };
}

// =============================================================================
// IIIF INGESTION PROVIDER
// =============================================================================

/**
 * Create an IIIF ingestion provider for a specific museum.
 *
 * @param museumId - The MuseStream museum ID
 * @param collectionUrl - The IIIF Collection manifest URL
 * @param museumMeta - Static museum metadata
 */
export function createIIIFProvider(
  museumId: string,
  collectionUrl: string,
  museumMeta: {
    name: string;
    city: string;
    country?: string;
    address?: string;
    website?: string;
  }
): ContentIngestionProvider {
  return {
    id: `iiif-${museumId}`,
    name: `IIIF Provider: ${museumMeta.name}`,
    supportedMuseums: [museumId],

    canHandle(id: string): boolean {
      return id === museumId;
    },

    async ingest(_museumId: string, _forceRefresh = false): Promise<IngestionResult> {
      const startTime = Date.now();

      console.log(`[IIIF:${museumId}] Starting ingestion from ${collectionUrl}`);

      const { objects, galleries, warnings } = await parseIIIFCollection(collectionUrl);

      const syncDurationMs = Date.now() - startTime;

      if (objects.length === 0) {
        return {
          success: false,
          galleries: [],
          objects: [],
          stats: { galleriesFound: 0, objectsFound: 0, objectsOnView: 0, syncDurationMs },
          error: "No objects parsed from IIIF collection",
          warnings,
        };
      }

      console.log(
        `[IIIF:${museumId}] Complete: ${galleries.length} galleries, ${objects.length} objects (${syncDurationMs}ms)`
      );

      return {
        success: true,
        museum: {
          externalId: museumId,
          name: museumMeta.name,
          city: museumMeta.city,
          country: museumMeta.country,
          officialWebsite: museumMeta.website,
          iiifManifest: collectionUrl,
        },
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
    },
  };
}

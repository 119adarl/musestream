/**
 * =============================================================================
 * IIIF MUSEUM PROVIDER — Tier 2 Data Source
 * =============================================================================
 *
 * Implements the MuseumProvider interface for museums that publish IIIF
 * Presentation API 3.0 manifests. This is the Tier 2 data source per
 * AGENTS.md — higher trust than web scraping, lower than official APIs.
 *
 * Capabilities:
 *   - Accepts a IIIF Collection manifest URL
 *   - Parses JSON-LD following IIIF Presentation API 3.0
 *   - Extracts canvases/items: title (label), artist/date/medium (metadata),
 *     thumbnail (thumbnail), description (summary), seeAlso links
 *   - Groups items by partOf collection or Department/Gallery metadata
 *   - Maps to MuseumSection[] and MuseumArtwork[] with provenance "web-sourced"
 *   - Registers as a provider for museums with iiifManifest URLs
 *
 * Supported museums: Any museum with a valid IIIF Collection manifest URL
 * set in the Museum model's iiifManifest field or in IIIF_MUSEUMS config.
 *
 * Reference: https://iiif.io/api/presentation/3.0/
 * =============================================================================
 */

import type {
  MuseumProvider,
  MuseumData,
  MuseumSection,
  MuseumArtwork,
  MuseumSearchResult,
  ResolveResult,
  SyncResult,
} from "./types";

// =============================================================================
// IIIF 3.0 TYPE DEFINITIONS (minimal — for parsing)
// =============================================================================

/** Internationalized string value — IIIF uses { lang: [values] } */
type IIIFLocalizedValue = Record<string, string[]>;

interface IIIFMetadataEntry {
  label: IIIFLocalizedValue;
  value: IIIFLocalizedValue;
}

interface IIIFImageResource {
  id: string;
  type: "Image";
  format?: string;
  width?: number;
  height?: number;
  service?: Array<{ id: string; type: string; profile: string }>;
}

interface IIIFExternalResource {
  id: string;
  type: string;
  label?: IIIFLocalizedValue;
  format?: string;
  profile?: string;
}

interface IIIFAnnotation {
  id: string;
  type: "Annotation";
  motivation: string;
  body: {
    id: string;
    type: string;
    format?: string;
    width?: number;
    height?: number;
    service?: Array<{ id: string; type: string; profile: string }>;
  };
  target: string;
}

interface IIIFAnnotationPage {
  id: string;
  type: "AnnotationPage";
  items?: IIIFAnnotation[];
}

interface IIIFCanvas {
  id: string;
  type: "Canvas";
  label?: IIIFLocalizedValue;
  summary?: IIIFLocalizedValue;
  metadata?: IIIFMetadataEntry[];
  thumbnail?: IIIFImageResource[];
  width?: number;
  height?: number;
  items?: IIIFAnnotationPage[];
  seeAlso?: IIIFExternalResource[];
}

interface IIIFManifest {
  id: string;
  type: "Manifest";
  label?: IIIFLocalizedValue;
  summary?: IIIFLocalizedValue;
  metadata?: IIIFMetadataEntry[];
  thumbnail?: IIIFImageResource[];
  items: IIIFCanvas[];
  structures?: Array<{
    id: string;
    type: "Range";
    label?: IIIFLocalizedValue;
    items: Array<{ id: string; type: string }>;
  }>;
  partOf?: Array<{ id: string; type: string; label?: IIIFLocalizedValue }>;
  seeAlso?: IIIFExternalResource[];
}

interface IIIFCollection {
  id: string;
  type: "Collection";
  label?: IIIFLocalizedValue;
  summary?: IIIFLocalizedValue;
  metadata?: IIIFMetadataEntry[];
  items: Array<{
    id: string;
    type: "Collection" | "Manifest";
    label?: IIIFLocalizedValue;
    thumbnail?: IIIFImageResource[];
    metadata?: IIIFMetadataEntry[];
  }>;
}

// =============================================================================
// IIIF MUSEUM CONFIG — museums with known IIIF manifest URLs
// =============================================================================

export interface IIIFMuseumConfig {
  id: string;
  name: string;
  city: string;
  country?: string;
  address?: string;
  website?: string;
  /** The IIIF Collection manifest URL */
  iiifCollectionUrl: string;
  /** Maximum manifests to fetch (default: 200) */
  maxManifests?: number;
}

/**
 * Known museums with IIIF manifests.
 * Additional museums can be registered dynamically via registerIIIFMuseum().
 */
export const IIIF_MUSEUMS: IIIFMuseumConfig[] = [
  {
    id: "nga",
    name: "National Gallery of Art",
    city: "Washington D.C.",
    country: "USA",
    address: "6th & Constitution Ave NW, Washington, DC 20565",
    website: "https://www.nga.gov",
    iiifCollectionUrl: "https://api.nga.gov/iiif/presentation/collection",
    maxManifests: 200,
  },
  {
    id: "yale-art-gallery",
    name: "Yale University Art Gallery",
    city: "New Haven",
    country: "USA",
    address: "1111 Chapel Street, New Haven, CT 06510",
    website: "https://artgallery.yale.edu",
    iiifCollectionUrl: "https://manifests.collections.yale.edu/yuag/collection/top",
    maxManifests: 200,
  },
  {
    id: "harvard-art",
    name: "Harvard Art Museums",
    city: "Cambridge",
    country: "USA",
    address: "32 Quincy St, Cambridge, MA 02138",
    website: "https://harvardartmuseums.org",
    iiifCollectionUrl: "https://iiif.harvardartmuseums.org/collections/top",
    maxManifests: 200,
  },
];

/**
 * Register a new IIIF museum at runtime.
 */
export function registerIIIFMuseum(config: IIIFMuseumConfig): void {
  const existing = IIIF_MUSEUMS.findIndex((m) => m.id === config.id);
  if (existing >= 0) {
    IIIF_MUSEUMS[existing] = config;
  } else {
    IIIF_MUSEUMS.push(config);
  }
}

// =============================================================================
// LOCALIZED VALUE HELPERS
// =============================================================================

const LANG_PREFERENCE = ["en", "en-US", "en-GB", "none", "fr", "de", "es", "it"];

/**
 * Extract the best string from an IIIF localized value.
 */
export function extractLocalizedLabel(value?: IIIFLocalizedValue): string {
  if (!value) return "";

  for (const lang of LANG_PREFERENCE) {
    if (value[lang]?.length) {
      return value[lang].join("; ");
    }
  }

  const firstLang = Object.keys(value)[0];
  if (firstLang && value[firstLang]?.length) {
    return value[firstLang].join("; ");
  }

  return "";
}

/**
 * Extract a specific metadata field by label (case-insensitive).
 */
export function extractMetadataField(
  metadata: IIIFMetadataEntry[] | undefined,
  ...labels: string[]
): string | undefined {
  if (!metadata) return undefined;

  const normalizedLabels = labels.map((l) => l.toLowerCase());

  for (const entry of metadata) {
    const entryLabel = extractLocalizedLabel(entry.label).toLowerCase();
    if (normalizedLabels.some((l) => entryLabel.includes(l))) {
      return extractLocalizedLabel(entry.value);
    }
  }

  return undefined;
}

// =============================================================================
// IMAGE EXTRACTION
// =============================================================================

/**
 * Extract image URL from a canvas or thumbnail array.
 */
export function extractImageUrl(
  canvas?: IIIFCanvas,
  thumbnails?: IIIFImageResource[],
  size: "full" | "thumbnail" = "full",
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
// IIIF → MUSEUM DATA MAPPING
// =============================================================================

/**
 * Parse a single IIIF Manifest into a MuseumArtwork.
 */
export function manifestToArtwork(
  manifest: IIIFManifest,
): MuseumArtwork {
  const title = extractLocalizedLabel(manifest.label) || "Untitled";
  const description = extractLocalizedLabel(manifest.summary);
  const md = manifest.metadata;

  const artist = extractMetadataField(md, "artist", "creator", "author", "maker");
  const date = extractMetadataField(md, "date", "date created", "creation date");
  const medium = extractMetadataField(md, "medium", "materials", "material");
  const department = extractMetadataField(md, "department", "collection", "gallery");

  // Image extraction
  const primaryCanvas = manifest.items?.[0];
  const imageUrl = extractImageUrl(primaryCanvas, manifest.thumbnail, "full");

  // Gallery hint from partOf or structures
  let galleryTitle: string | undefined;
  if (manifest.partOf?.length) {
    galleryTitle = extractLocalizedLabel(manifest.partOf[0].label) || undefined;
  }
  if (!galleryTitle && manifest.structures?.length) {
    galleryTitle = extractLocalizedLabel(manifest.structures[0].label) || undefined;
  }
  if (!galleryTitle && department) {
    galleryTitle = department;
  }

  return {
    id: manifest.id,
    title,
    artist,
    date,
    medium,
    description: description || undefined,
    imageUrl,
    galleryTitle,
    galleryId: galleryTitle
      ? galleryTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
      : undefined,
    provenance: "web-sourced",
  };
}

/**
 * Group artworks into sections by their gallery metadata.
 * Falls back to Department, partOf collection, or "General Collection".
 */
export function groupArtworksIntoSections(
  artworks: MuseumArtwork[],
): MuseumSection[] {
  const sectionMap = new Map<string, MuseumArtwork[]>();

  for (const artwork of artworks) {
    const key = artwork.galleryTitle || "General Collection";
    const list = sectionMap.get(key) || [];
    list.push(artwork);
    sectionMap.set(key, list);
  }

  return Array.from(sectionMap.entries()).map(([name, sectionArtworks]) => ({
    id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
    name,
    artworks: sectionArtworks,
    provenance: "web-sourced" as const,
  }));
}

// =============================================================================
// IIIF FETCHER (with timeout, User-Agent, rate limiting)
// =============================================================================

const USER_AGENT = "MuseStream/1.0 (IIIF Museum Provider)";

async function fetchIIIF<T>(url: string, timeoutMs = 10000): Promise<T | null> {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Accept: 'application/ld+json;profile="http://iiif.io/api/presentation/3/context.json", application/json',
        "User-Agent": USER_AGENT,
      },
    });

    if (!response.ok) {
      console.warn(`[IIIF Provider] HTTP ${response.status} fetching ${url}`);
      return null;
    }

    return (await response.json()) as T;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      console.warn(`[IIIF Provider] Timeout fetching ${url}`);
    } else {
      console.warn(
        `[IIIF Provider] Error fetching ${url}:`,
        err instanceof Error ? err.message : String(err),
      );
    }
    return null;
  }
}

// =============================================================================
// FULL COLLECTION PARSER → MuseumData
// =============================================================================

export interface IIIFParseOptions {
  maxManifests?: number;
  manifestTimeoutMs?: number;
  concurrency?: number;
  batchDelayMs?: number;
}

/**
 * Parse a IIIF Collection URL into full MuseumData.
 *
 * This is the core function: fetches the collection, resolves manifest refs,
 * extracts artwork metadata, groups into sections.
 */
export async function parseIIIFToMuseumData(
  config: IIIFMuseumConfig,
  options: IIIFParseOptions = {},
): Promise<{
  data: MuseumData;
  warnings: string[];
}> {
  const {
    maxManifests = config.maxManifests ?? 200,
    manifestTimeoutMs = 8000,
    concurrency = 5,
    batchDelayMs = 300,
  } = options;

  const warnings: string[] = [];
  const artworks: MuseumArtwork[] = [];

  console.log(`[IIIF Provider:${config.id}] Fetching collection: ${config.iiifCollectionUrl}`);

  const collection = await fetchIIIF<IIIFCollection>(config.iiifCollectionUrl);

  if (!collection) {
    warnings.push("Failed to fetch IIIF collection manifest");
    return {
      data: buildMuseumData(config, [], warnings),
      warnings,
    };
  }

  // ── Handle single manifest (not a collection) ──
  if ((collection as unknown as IIIFManifest).type === "Manifest") {
    const manifest = collection as unknown as IIIFManifest;
    artworks.push(manifestToArtwork(manifest));
    return {
      data: buildMuseumData(config, artworks, warnings),
      warnings,
    };
  }

  if (collection.type !== "Collection") {
    warnings.push(`Unexpected IIIF type: ${collection.type}`);
    return {
      data: buildMuseumData(config, artworks, warnings),
      warnings,
    };
  }

  // ── Collect all manifest URLs from the collection ──
  const manifestRefs: Array<{ url: string; sectionLabel?: string }> = [];

  for (const item of collection.items || []) {
    if (item.type === "Manifest") {
      // Inline manifest ref — extract section hint from item metadata
      const sectionLabel =
        extractMetadataField(item.metadata, "department", "collection", "gallery") ||
        extractLocalizedLabel(item.label);
      manifestRefs.push({ url: item.id, sectionLabel: undefined });
      // We don't use inline labels as sections — too many would create 1-artwork sections
      void sectionLabel;
    } else if (item.type === "Collection") {
      // Nested sub-collection = a museum section
      const sectionLabel = extractLocalizedLabel(item.label) || "Unknown Section";

      // Fetch the sub-collection
      const subCollection = await fetchIIIF<IIIFCollection>(item.id);
      if (subCollection?.items) {
        for (const subItem of subCollection.items) {
          if (subItem.type === "Manifest") {
            manifestRefs.push({ url: subItem.id, sectionLabel });
          }
        }
      } else {
        warnings.push(`Failed to fetch sub-collection: ${sectionLabel}`);
      }
    }
  }

  console.log(
    `[IIIF Provider:${config.id}] Found ${manifestRefs.length} manifests (limit: ${maxManifests})`,
  );

  // ── Limit and fetch manifests ──
  const toFetch = manifestRefs.slice(0, maxManifests);
  if (manifestRefs.length > maxManifests) {
    warnings.push(
      `Truncated to ${maxManifests} manifests (${manifestRefs.length} available)`,
    );
  }

  for (let i = 0; i < toFetch.length; i += concurrency) {
    const batch = toFetch.slice(i, i + concurrency);

    const results = await Promise.all(
      batch.map(async ({ url, sectionLabel }) => {
        const manifest = await fetchIIIF<IIIFManifest>(url, manifestTimeoutMs);
        if (!manifest || manifest.type !== "Manifest") return null;

        const artwork = manifestToArtwork(manifest);
        if (sectionLabel && !artwork.galleryTitle) {
          artwork.galleryTitle = sectionLabel;
          artwork.galleryId = sectionLabel
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");
        }
        return artwork;
      }),
    );

    for (const art of results) {
      if (art) artworks.push(art);
    }

    // Rate limiting delay between batches
    if (i + concurrency < toFetch.length) {
      await new Promise((r) => setTimeout(r, batchDelayMs));
    }

    // Progress logging
    if ((i + concurrency) % 50 === 0 || i + concurrency >= toFetch.length) {
      console.log(
        `[IIIF Provider:${config.id}] Parsed ${Math.min(i + concurrency, toFetch.length)}/${toFetch.length} manifests → ${artworks.length} artworks`,
      );
    }
  }

  return {
    data: buildMuseumData(config, artworks, warnings),
    warnings,
  };
}

/**
 * Build a MuseumData object from parsed artworks.
 */
function buildMuseumData(
  config: IIIFMuseumConfig,
  artworks: MuseumArtwork[],
  warnings: string[],
): MuseumData {
  const sections = groupArtworksIntoSections(artworks);

  return {
    id: config.id,
    name: config.name,
    city: config.city,
    address: config.address,
    website: config.website,
    sections,
    syncMeta: {
      lastSyncedAt: new Date().toISOString(),
      sources: [
        {
          type: "iiif",
          name: `IIIF Collection: ${config.name}`,
          url: config.iiifCollectionUrl,
          lastFetched: new Date().toISOString(),
        },
      ],
      artworkCount: artworks.length,
      sectionCount: sections.length,
      isStale: false,
    },
  };
}

// =============================================================================
// MUSEUM PROVIDER IMPLEMENTATION
// =============================================================================

/**
 * Create a MuseumProvider for a specific IIIF museum.
 */
export function createIIIFMuseumProvider(config: IIIFMuseumConfig): MuseumProvider {
  return {
    id: `iiif-${config.id}`,
    name: `IIIF Provider: ${config.name}`,
    supportedMuseums: [config.id],

    async resolve(query: string): Promise<ResolveResult> {
      const q = query.toLowerCase();
      if (
        config.name.toLowerCase().includes(q) ||
        config.city.toLowerCase().includes(q) ||
        config.id.toLowerCase().includes(q)
      ) {
        return {
          success: true,
          museums: [
            {
              id: config.id,
              name: config.name,
              city: config.city,
              country: config.country,
              address: config.address,
              provenance: "web-sourced",
              hasLocalData: true,
            },
          ],
        };
      }
      return { success: true, museums: [] };
    },

    async sync(museumId: string, _forceRefresh = false): Promise<SyncResult> {
      if (museumId !== config.id) {
        return { success: false, error: `Provider does not handle museum: ${museumId}` };
      }

      try {
        const { data, warnings } = await parseIIIFToMuseumData(config);

        if (data.sections.length === 0 && data.syncMeta.artworkCount === 0) {
          return {
            success: false,
            error: `No artworks found in IIIF collection for ${config.name}. ${warnings.join("; ")}`,
          };
        }

        return { success: true, museum: data };
      } catch (err) {
        return {
          success: false,
          error: `IIIF sync failed for ${config.name}: ${err instanceof Error ? err.message : String(err)}`,
        };
      }
    },
  };
}

// =============================================================================
// PRE-BUILT PROVIDERS (auto-registered)
// =============================================================================

/** Pre-built IIIF providers for known museums */
export const iiifProviders: MuseumProvider[] = IIIF_MUSEUMS.map(createIIIFMuseumProvider);

/**
 * Get the IIIF provider for a museum ID, or undefined.
 */
export function getIIIFProvider(museumId: string): MuseumProvider | undefined {
  return iiifProviders.find((p) => p.supportedMuseums.includes(museumId));
}

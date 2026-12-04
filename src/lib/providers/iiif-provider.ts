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
// IIIF TYPE DEFINITIONS (v2 + v3)
// =============================================================================

/** IIIF v3 uses { lang: [values] }, v2 uses plain strings or @value objects */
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
// IIIF v2 TYPE DEFINITIONS (for Presentation API 2.x)
// =============================================================================

interface IIIFv2Metadata {
  label: string | IIIFLocalizedValue;
  value: string | string[] | IIIFLocalizedValue;
}

interface IIIFv2Image {
  "@id": string;
  "@type"?: string;
  format?: string;
  width?: number;
  height?: number;
  service?: {
    "@context"?: string;
    "@id": string;
    profile?: string;
  };
}

interface IIIFv2Canvas {
  "@id": string;
  "@type": "sc:Canvas";
  label: string | IIIFLocalizedValue;
  description?: string | IIIFLocalizedValue;
  metadata?: IIIFv2Metadata[];
  width?: number;
  height?: number;
  thumbnail?: IIIFv2Image;
  images?: Array<{
    "@id": string;
    "@type": "oa:Annotation";
    motivation: string;
    resource: IIIFv2Image;
    on: string;
  }>;
}

interface IIIFv2Manifest {
  "@context"?: string;
  "@id": string;
  "@type": "sc:Manifest";
  label: string | IIIFLocalizedValue;
  description?: string | string[] | IIIFLocalizedValue;
  metadata?: IIIFv2Metadata[];
  thumbnail?: IIIFv2Image;
  sequences?: Array<{
    "@id": string;
    "@type": "sc:Sequence";
    canvases: IIIFv2Canvas[];
  }>;
}

interface IIIFv2Collection {
  "@context"?: string;
  "@id": string;
  "@type": "sc:Collection";
  label: string | IIIFLocalizedValue;
  description?: string | IIIFLocalizedValue;
  metadata?: IIIFv2Metadata[];
  manifests?: Array<{
    "@id": string;
    "@type": "sc:Manifest";
    label: string | IIIFLocalizedValue;
    metadata?: IIIFv2Metadata[];
    thumbnail?: IIIFv2Image;
  }>;
  collections?: Array<{
    "@id": string;
    "@type": "sc:Collection";
    label: string | IIIFLocalizedValue;
  }>;
  members?: Array<{
    "@id": string;
    "@type": string;
    label: string | IIIFLocalizedValue;
  }>;
}

// =============================================================================
// IIIF VERSION DETECTION
// =============================================================================

export type IIIFVersion = "v2" | "v3" | "unknown";

/**
 * Detect whether a parsed IIIF document is v2 or v3.
 */
export function detectIIIFVersion(doc: Record<string, unknown>): IIIFVersion {
  const context = doc["@context"];
  if (typeof context === "string") {
    if (context.includes("presentation/3")) return "v3";
    if (context.includes("presentation/2")) return "v2";
  }
  if (Array.isArray(context)) {
    for (const c of context) {
      if (typeof c === "string" && c.includes("presentation/3")) return "v3";
      if (typeof c === "string" && c.includes("presentation/2")) return "v2";
    }
  }

  if (doc.type === "Collection" || doc.type === "Manifest") return "v3";
  if (doc["@type"] === "sc:Collection" || doc["@type"] === "sc:Manifest") return "v2";

  return "unknown";
}

// =============================================================================
// IIIF v2 VALUE HELPERS
// =============================================================================

/**
 * Extract a string from a v2 label/value (can be plain string, @value object, or localized).
 */
export function extractV2Value(val: unknown): string {
  if (typeof val === "string") return val;
  if (Array.isArray(val)) {
    for (const item of val) {
      if (typeof item === "string") return item;
      if (item && typeof item === "object" && "@value" in item) return String(item["@value"]);
    }
    return val.map(String).join("; ");
  }
  if (val && typeof val === "object") {
    if ("@value" in val) return String((val as Record<string, unknown>)["@value"]);
    return extractLocalizedLabel(val as IIIFLocalizedValue);
  }
  return "";
}

/**
 * Extract a metadata field from v2 metadata array.
 */
export function extractV2MetadataField(
  metadata: IIIFv2Metadata[] | undefined,
  ...labels: string[]
): string | undefined {
  if (!metadata) return undefined;
  const normalizedLabels = labels.map((l) => l.toLowerCase());

  for (const entry of metadata) {
    const entryLabel = extractV2Value(entry.label).toLowerCase();
    if (normalizedLabels.some((l) => entryLabel.includes(l))) {
      return extractV2Value(entry.value);
    }
  }
  return undefined;
}

// =============================================================================
// IIIF v2 → MUSEUM DATA MAPPING
// =============================================================================

/**
 * Parse a IIIF v2 Manifest into a MuseumArtwork.
 */
export function v2ManifestToArtwork(manifest: IIIFv2Manifest): MuseumArtwork {
  const title = extractV2Value(manifest.label) || "Untitled";
  const description = manifest.description ? extractV2Value(manifest.description) : undefined;
  const md = manifest.metadata;

  const artist = extractV2MetadataField(md, "artist", "creator", "author", "maker");
  const date = extractV2MetadataField(md, "date", "date created", "creation date");
  const medium = extractV2MetadataField(md, "medium", "materials", "material");
  const department = extractV2MetadataField(md, "department", "collection", "gallery");

  let imageUrl: string | undefined;
  const firstCanvas = manifest.sequences?.[0]?.canvases?.[0];
  if (firstCanvas?.images?.[0]?.resource) {
    const resource = firstCanvas.images[0].resource;
    if (resource.service) {
      imageUrl = `${resource.service["@id"]}/full/843,/0/default.jpg`;
    } else {
      imageUrl = resource["@id"];
    }
  }
  if (!imageUrl && manifest.thumbnail) {
    if (manifest.thumbnail.service) {
      imageUrl = `${manifest.thumbnail.service["@id"]}/full/843,/0/default.jpg`;
    } else {
      imageUrl = manifest.thumbnail["@id"];
    }
  }

  return {
    id: manifest["@id"],
    title,
    artist,
    date,
    medium,
    description: description || undefined,
    imageUrl,
    galleryTitle: department || undefined,
    galleryId: department
      ? department.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
      : undefined,
    provenance: "web-sourced",
  };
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
  {
    id: "national-gallery",
    name: "National Gallery",
    city: "London",
    country: "UK",
    address: "Trafalgar Square, London WC2N 5DN",
    website: "https://www.nationalgallery.org.uk",
    iiifCollectionUrl: "https://www.nationalgallery.org.uk/api/iiif/collection",
    maxManifests: 200,
  },
  {
    id: "princeton-art",
    name: "Princeton University Art Museum",
    city: "Princeton",
    country: "USA",
    address: "Elm Drive, Princeton, NJ 08544",
    website: "https://artmuseum.princeton.edu",
    iiifCollectionUrl: "https://data.artmuseum.princeton.edu/iiif/collection/top",
    maxManifests: 200,
  },
  {
    id: "getty",
    name: "The Getty Center",
    city: "Los Angeles",
    country: "USA",
    address: "1200 Getty Center Dr, Los Angeles, CA 90049",
    website: "https://www.getty.edu",
    iiifCollectionUrl: "https://data.getty.edu/museum/api/iiif/collection",
    maxManifests: 200,
  },
  {
    id: "bodleian",
    name: "Bodleian Library",
    city: "Oxford",
    country: "UK",
    address: "Broad Street, Oxford OX1 3BG",
    website: "https://www.bodleian.ox.ac.uk",
    iiifCollectionUrl: "https://iiif.bodleian.ox.ac.uk/iiif/collection/top",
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
 * Handles both IIIF v2 and v3 manifests transparently.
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

  const rawDoc = await fetchIIIF<Record<string, unknown>>(config.iiifCollectionUrl);

  if (!rawDoc) {
    warnings.push("Failed to fetch IIIF collection manifest");
    return {
      data: buildMuseumData(config, [], warnings),
      warnings,
    };
  }

  const version = detectIIIFVersion(rawDoc);
  console.log(`[IIIF Provider:${config.id}] Detected version: ${version}`);

  // ── v2 path ──
  if (version === "v2") {
    return parseV2Collection(config, rawDoc as unknown as IIIFv2Collection | IIIFv2Manifest, { maxManifests, manifestTimeoutMs, concurrency, batchDelayMs });
  }

  // ── v3 path (existing) ──
  const collection = rawDoc as unknown as IIIFCollection;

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

  const manifestRefs: Array<{ url: string; sectionLabel?: string }> = [];

  for (const item of collection.items || []) {
    if (item.type === "Manifest") {
      const sectionLabel =
        extractMetadataField(item.metadata, "department", "collection", "gallery") ||
        extractLocalizedLabel(item.label);
      manifestRefs.push({ url: item.id, sectionLabel: undefined });
      void sectionLabel;
    } else if (item.type === "Collection") {
      const sectionLabel = extractLocalizedLabel(item.label) || "Unknown Section";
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
        const doc = await fetchIIIF<Record<string, unknown>>(url, manifestTimeoutMs);
        if (!doc) return null;
        return parseAnyManifest(doc, sectionLabel);
      }),
    );

    for (const art of results) {
      if (art) artworks.push(art);
    }

    if (i + concurrency < toFetch.length) {
      await new Promise((r) => setTimeout(r, batchDelayMs));
    }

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
 * Parse any manifest document (v2 or v3) into a MuseumArtwork.
 */
function parseAnyManifest(
  doc: Record<string, unknown>,
  sectionLabel?: string,
): MuseumArtwork | null {
  const version = detectIIIFVersion(doc);

  if (version === "v2") {
    const v2 = doc as unknown as IIIFv2Manifest;
    if (v2["@type"] !== "sc:Manifest") return null;
    const artwork = v2ManifestToArtwork(v2);
    if (sectionLabel && !artwork.galleryTitle) {
      artwork.galleryTitle = sectionLabel;
      artwork.galleryId = sectionLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    }
    return artwork;
  }

  const v3 = doc as unknown as IIIFManifest;
  if (v3.type !== "Manifest") return null;
  const artwork = manifestToArtwork(v3);
  if (sectionLabel && !artwork.galleryTitle) {
    artwork.galleryTitle = sectionLabel;
    artwork.galleryId = sectionLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }
  return artwork;
}

/**
 * Parse a IIIF v2 Collection into MuseumData.
 */
async function parseV2Collection(
  config: IIIFMuseumConfig,
  // The configured URL may point at a single manifest rather than a collection.
  collection: IIIFv2Collection | IIIFv2Manifest,
  opts: { maxManifests: number; manifestTimeoutMs: number; concurrency: number; batchDelayMs: number },
): Promise<{ data: MuseumData; warnings: string[] }> {
  const warnings: string[] = [];
  const artworks: MuseumArtwork[] = [];

  if (collection["@type"] === "sc:Manifest") {
    artworks.push(v2ManifestToArtwork(collection));
    return { data: buildMuseumData(config, artworks, warnings), warnings };
  }

  const manifestRefs: Array<{ url: string; sectionLabel?: string }> = [];

  for (const item of collection.manifests || []) {
    manifestRefs.push({ url: item["@id"], sectionLabel: undefined });
  }

  for (const item of collection.members || []) {
    if (item["@type"] === "sc:Manifest") {
      manifestRefs.push({ url: item["@id"], sectionLabel: undefined });
    }
  }

  for (const sub of collection.collections || []) {
    const sectionLabel = extractV2Value(sub.label) || "Unknown Section";
    const subCol = await fetchIIIF<IIIFv2Collection>(sub["@id"]);
    if (subCol?.manifests) {
      for (const m of subCol.manifests) {
        manifestRefs.push({ url: m["@id"], sectionLabel });
      }
    }
    if (subCol?.members) {
      for (const m of subCol.members) {
        if (m["@type"] === "sc:Manifest") {
          manifestRefs.push({ url: m["@id"], sectionLabel });
        }
      }
    }
  }

  const toFetch = manifestRefs.slice(0, opts.maxManifests);
  if (manifestRefs.length > opts.maxManifests) {
    warnings.push(`Truncated to ${opts.maxManifests} manifests (${manifestRefs.length} available)`);
  }

  for (let i = 0; i < toFetch.length; i += opts.concurrency) {
    const batch = toFetch.slice(i, i + opts.concurrency);
    const results = await Promise.all(
      batch.map(async ({ url, sectionLabel }) => {
        const doc = await fetchIIIF<Record<string, unknown>>(url, opts.manifestTimeoutMs);
        if (!doc) return null;
        return parseAnyManifest(doc, sectionLabel);
      }),
    );
    for (const art of results) {
      if (art) artworks.push(art);
    }
    if (i + opts.concurrency < toFetch.length) {
      await new Promise((r) => setTimeout(r, opts.batchDelayMs));
    }
  }

  return { data: buildMuseumData(config, artworks, warnings), warnings };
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

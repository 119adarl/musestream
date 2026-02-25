/**
 * Museum Provider Types
 * Defines the interface for museum data providers
 */

/**
 * Data provenance labels
 */
export type DataProvenance = "museum-verified" | "curated-verified" | "web-sourced" | "general-context";

/**
 * A museum data source record
 */
export interface MuseumSource {
  type: "api" | "iiif" | "web" | "manual";
  name: string;
  url?: string;
  lastFetched?: string;
}

/**
 * An artwork/exhibit in a museum
 */
export interface MuseumArtwork {
  id: string;
  title: string;
  artist?: string;
  date?: string;
  medium?: string;
  description?: string;
  imageUrl?: string;
  /** AIC IIIF image identifier (used to build size-specific URLs) */
  imageId?: string;
  /** Met full-resolution image URL */
  primaryImage?: string;
  /** Met small image URL */
  primaryImageSmall?: string;
  /** Rijks webImage URL */
  webImageUrl?: string;
  /** Whether the image is in the public domain (AIC, Met) */
  isPublicDomain?: boolean;
  /** URL to the artwork's page on the museum website */
  sourceUrl?: string;
  galleryTitle?: string;
  galleryId?: string;
  provenance: DataProvenance;
}

/**
 * A section/gallery in a museum
 */
export interface MuseumSection {
  id: string;
  name: string;
  floor?: string;
  description?: string;
  artworks: MuseumArtwork[];
  provenance: DataProvenance;
}

/**
 * Museum sync metadata
 */
export interface MuseumSyncMeta {
  lastSyncedAt: string;
  sources: MuseumSource[];
  artworkCount: number;
  sectionCount: number;
  isStale: boolean;
}

/**
 * Full museum data from a provider
 */
export interface MuseumData {
  id: string;
  name: string;
  city: string;
  address?: string;
  description?: string;
  website?: string;
  sections: MuseumSection[];
  syncMeta: MuseumSyncMeta;
  /** Auto-detected physical layout */
  layout?: {
    layoutType: "linear" | "hub-spoke" | "multi-floor" | "campus";
    floorCount: number;
    galleryNames: string[];
    /** Walking-optimized gallery order */
    walkingSequence: string[];
    confidence: number;
  };
}

/**
 * Data availability indicator for museum search results.
 *   "data-available" — Has provider data, ready for premium tour
 *   "quick-setup"    — Has web-scrapable data, short setup
 *   "general-tour"   — Template tour only (general knowledge)
 */
export type DataAvailability = "data-available" | "quick-setup" | "general-tour";

/**
 * Museum search result
 */
export interface MuseumSearchResult {
  id: string;
  name: string;
  city: string;
  country?: string;
  address?: string;
  /** Official museum website URL (used by the universal discovery provider) */
  website?: string;
  provenance: DataProvenance;
  hasLocalData: boolean;
  syncMeta?: MuseumSyncMeta;
  /** How much verified data is available for this museum */
  dataAvailability?: DataAvailability;
  /** Human-readable label for the data availability indicator */
  dataAvailabilityLabel?: string;
}

/**
 * Provider resolve result
 */
export interface ResolveResult {
  success: boolean;
  museums: MuseumSearchResult[];
  error?: string;
}

/**
 * Provider sync result
 */
export interface SyncResult {
  success: boolean;
  museum?: MuseumData;
  error?: string;
}

/**
 * Museum Provider interface
 * Each museum API/source implements this interface
 */
export interface MuseumProvider {
  /** Unique provider ID */
  id: string;

  /** Human-readable provider name */
  name: string;

  /** Museum IDs this provider handles */
  supportedMuseums: string[];

  /**
   * Resolve/search for museums
   * @param query - Search query (name or city)
   */
  resolve(query: string): Promise<ResolveResult>;

  /**
   * Sync museum data from the external source
   * @param museumId - Museum ID to sync
   * @param forceRefresh - Bypass cache and fetch fresh data
   */
  sync(museumId: string, forceRefresh?: boolean): Promise<SyncResult>;
}

/**
 * Check if museum data is stale (>24h old)
 */
export function isStale(lastSyncedAt: string | undefined): boolean {
  if (!lastSyncedAt) return true;

  const lastSync = new Date(lastSyncedAt).getTime();
  const now = Date.now();
  const staleThreshold = 24 * 60 * 60 * 1000; // 24 hours

  return now - lastSync > staleThreshold;
}

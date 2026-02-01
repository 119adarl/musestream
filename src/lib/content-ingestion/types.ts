/**
 * =============================================================================
 * CONTENT INGESTION TYPES
 * =============================================================================
 * Types for the museum content ingestion pipeline
 */

/**
 * Data source types for provenance tracking
 */
export type DataSourceType = 
  | "museum-api"    // Official museum API (highest trust)
  | "iiif"          // IIIF manifest
  | "web-scraped"   // Scraped from official museum website
  | "manual"        // Manually entered/curated
  | "placeholder";  // Placeholder data (lowest trust)

/**
 * Sync status for museum content
 */
export type SyncStatus = "pending" | "syncing" | "synced" | "failed";

/**
 * Museum metadata from ingestion
 */
export interface MuseumIngestionData {
  externalId: string;
  name: string;
  city: string;
  country?: string;
  address?: string;
  officialWebsite?: string;
  apiEndpoint?: string;
  iiifManifest?: string;
  openingHours?: Record<string, string>;
  layoutNotes?: string;
  floorCount?: number;
  entranceInfo?: string;
}

/**
 * Gallery data from ingestion
 */
export interface GalleryIngestionData {
  externalId?: string;
  name: string;
  galleryNumber?: string;
  floor?: string;
  wing?: string;
  description?: string;
  theme?: string;
}

/**
 * Object/exhibit data from ingestion
 */
export interface ObjectIngestionData {
  externalId?: string;
  accessionNumber?: string;
  title: string;
  artist?: string;
  artistBio?: string;
  date?: string;
  medium?: string;
  dimensions?: string;
  description?: string;
  shortDescription?: string;
  significance?: string;
  visualDetails?: string;
  department?: string;
  culture?: string;
  period?: string;
  objectType?: string;
  isOnView?: boolean;
  galleryLocation?: string;
  galleryName?: string;
  galleryNumber?: string;
  primaryImageUrl?: string;
  thumbnailUrl?: string;
  dataSource: DataSourceType;
  sourceUrl?: string;
  confidence?: number;
}

/**
 * Complete ingestion result
 */
export interface IngestionResult {
  success: boolean;
  museum?: MuseumIngestionData;
  galleries: GalleryIngestionData[];
  objects: ObjectIngestionData[];
  stats: {
    galleriesFound: number;
    objectsFound: number;
    objectsOnView: number;
    syncDurationMs: number;
  };
  error?: string;
  warnings: string[];
}

/**
 * Data sufficiency check result
 */
export interface DataSufficiencyResult {
  isSufficient: boolean;
  objectCount: number;
  requiredMinimum: number;
  galleryCount: number;
  hasOfficialWebsite: boolean;
  hasApiOrIiif: boolean;
  reasons: string[];
  suggestions: string[];
}

/**
 * Minimum required objects for tour generation
 */
export const MIN_OBJECTS_FOR_TOUR = 30;

/**
 * Provider interface for museum data ingestion
 */
export interface ContentIngestionProvider {
  /** Provider ID */
  id: string;
  
  /** Human-readable name */
  name: string;
  
  /** Museums this provider can handle */
  supportedMuseums: string[];
  
  /** Check if provider can handle a museum */
  canHandle(museumId: string): boolean;
  
  /** Ingest content from source */
  ingest(museumId: string, forceRefresh?: boolean): Promise<IngestionResult>;
}

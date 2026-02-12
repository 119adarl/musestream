/**
 * =============================================================================
 * ONBOARDING ACCELERATOR TYPES — Museum data ingestion & go-live automation
 * =============================================================================
 *
 * Target: < 45 minutes from data upload to "Go Live" for Explore tier.
 *
 * PIPELINE:
 *
 *   1. SOURCE DETECTION     Auto-detect data format (API / CSV / JSON / manual)
 *   2. DRY-RUN INGESTION    Parse, validate, normalize without persisting
 *   3. QUALITY REPORT       Completeness, accuracy readiness, tour-readiness
 *   4. FIELD SUGGESTIONS    Identify missing/weak fields, suggest improvements
 *   5. GO-LIVE CHECKLIST    All checks a museum admin needs before launching
 *
 * =============================================================================
 */

// =============================================================================
// SOURCE DETECTION
// =============================================================================

/** Supported input formats for museum data */
export type DataSourceFormat =
  | "museum_api"        // REST API (Met, AIC, V&A, Rijksmuseum, etc.)
  | "csv"               // Spreadsheet export
  | "json"              // Structured JSON (custom format)
  | "iiif_manifest"     // IIIF Collection/Manifest
  | "xml_oai"           // OAI-PMH XML feed
  | "manual_entry"      // Admin types in data manually
  | "unknown";

/** Known museum API providers we can auto-connect */
export type KnownAPIProvider =
  | "met_open_access"
  | "art_institute_chicago"
  | "rijksmuseum"
  | "victoria_albert"
  | "smithsonian"
  | "harvard_art"
  | "europeana"
  | "generic_rest"
  | "unknown";

/** Result of auto-detecting a data source */
export interface SourceDetectionResult {
  /** Detected format */
  format: DataSourceFormat;
  /** Detected API provider (if format is museum_api) */
  apiProvider: KnownAPIProvider;
  /** Confidence in the detection (0-100) */
  confidence: number;
  /** Human-readable description of what was detected */
  description: string;
  /** Detected encoding (for files) */
  encoding?: string;
  /** Detected delimiter (for CSV) */
  delimiter?: string;
  /** Number of records found (estimated) */
  estimatedRecordCount: number;
  /** Field names found in the data */
  detectedFields: string[];
  /** Potential issues with the source */
  warnings: string[];
  /** Whether we can auto-map fields */
  autoMappable: boolean;
}

// =============================================================================
// INGESTION SCHEMA
// =============================================================================

/** The normalized schema we ingest into (maps to MuseumSection + highlights) */
export interface NormalizedExhibit {
  /** Source record ID (from the museum's data) */
  sourceId: string;
  /** Artwork/exhibit title */
  title: string;
  /** Artist/creator */
  artist: string;
  /** Date/period */
  date: string;
  /** Medium/materials */
  medium?: string;
  /** Description */
  description: string;
  /** Gallery/section name */
  galleryName: string;
  /** Gallery/section ID (normalized) */
  galleryId: string;
  /** Floor */
  floor?: string;
  /** Image URL */
  imageUrl?: string;
  /** Whether this is a famous/highlight piece */
  isFamous: boolean;
  /** Dimensions */
  dimensions?: string;
  /** Classification/category */
  classification?: string;
  /** Culture/origin */
  culture?: string;
  /** Accession number */
  accessionNumber?: string;
  /** Credit line */
  creditLine?: string;
  /** On display? */
  isOnDisplay: boolean;
}

/** A normalized gallery */
export interface NormalizedGallery {
  id: string;
  name: string;
  floor: string;
  exhibitCount: number;
  hasHighlights: boolean;
}

/** Field mapping from source columns/keys to our schema */
export interface FieldMapping {
  /** Source field name → target field */
  sourceField: string;
  targetField: keyof NormalizedExhibit;
  /** Confidence in this mapping (0-100) */
  confidence: number;
  /** Whether the mapping was auto-detected or manual */
  autoDetected: boolean;
  /** Transform to apply (if any) */
  transform?: "none" | "trim" | "titlecase" | "date_parse" | "boolean_parse" | "url_validate";
}

// =============================================================================
// DRY-RUN RESULT
// =============================================================================

/** Result of a dry-run ingestion */
export interface DryRunResult {
  /** Whether the dry run succeeded */
  success: boolean;
  /** Source detection result */
  sourceDetection: SourceDetectionResult;
  /** Field mappings (auto-detected) */
  fieldMappings: FieldMapping[];
  /** Successfully parsed exhibits */
  exhibits: NormalizedExhibit[];
  /** Galleries extracted */
  galleries: NormalizedGallery[];
  /** Records that failed to parse */
  failedRecords: FailedRecord[];
  /** Overall parse success rate */
  parseSuccessRate: number;
  /** Field coverage — which fields have data across all exhibits */
  fieldCoverage: FieldCoverage;
  /** Time taken for the dry run (ms) */
  durationMs: number;
  /** Missing fields with suggestions */
  missingFieldSuggestions: MissingFieldSuggestion[];
  /** Duplicate detection */
  duplicates: DuplicateGroup[];
}

export interface FailedRecord {
  /** 0-indexed row/record number */
  recordIndex: number;
  /** Raw data that failed */
  rawData: Record<string, unknown>;
  /** What went wrong */
  error: string;
}

export interface FieldCoverage {
  /** Per-field coverage: field name → % of records that have this field */
  fields: Record<string, {
    coverage: number;  // 0-1
    nonEmptyCount: number;
    totalCount: number;
    sampleValues: string[];
  }>;
  /** Overall completeness score (0-100) */
  overallCompleteness: number;
  /** Fields that are completely missing */
  missingFields: string[];
  /** Fields that are partially filled (<50% coverage) */
  sparseFields: string[];
}

export interface MissingFieldSuggestion {
  field: keyof NormalizedExhibit;
  /** How important this field is for tour quality */
  importance: "critical" | "important" | "nice_to_have";
  /** Current coverage (0-1, 0 if completely missing) */
  currentCoverage: number;
  /** Why this field matters */
  reason: string;
  /** How to get this data */
  suggestion: string;
  /** Can we auto-infer this field? */
  autoInferable: boolean;
}

export interface DuplicateGroup {
  /** IDs of records that appear to be duplicates */
  recordIds: string[];
  /** The shared title that caused the match */
  matchedTitle: string;
  /** Similarity score */
  similarity: number;
}

// =============================================================================
// QUALITY REPORT
// =============================================================================

/** Overall quality grades */
export type QualityGrade = "A" | "B" | "C" | "D" | "F";

export interface QualityReport {
  /** Museum ID */
  museumId: string;
  /** When the report was generated */
  generatedAt: Date;

  /** Overall quality grade */
  overallGrade: QualityGrade;
  /** Overall quality score (0-100) */
  overallScore: number;

  /** Dimension scores */
  dimensions: {
    dataCompleteness: QualityDimension;
    tourReadiness: QualityDimension;
    contentRichness: QualityDimension;
    navigationReady: QualityDimension;
    imageAvailability: QualityDimension;
  };

  /** Stats summary */
  stats: {
    totalExhibits: number;
    exhibitsWithDescription: number;
    exhibitsWithImages: number;
    exhibitsWithArtist: number;
    exhibitsWithDate: number;
    totalGalleries: number;
    galleriesWithExhibits: number;
    famousExhibits: number;
    estimatedTourCount: number;
  };

  /** Actionable recommendations (prioritized) */
  recommendations: QualityRecommendation[];

  /** Whether this museum is ready to go live */
  goLiveReady: boolean;
  /** Blockers preventing go-live */
  goLiveBlockers: string[];

  /** Estimated time to fix issues (minutes) */
  estimatedFixTimeMin: number;
}

export interface QualityDimension {
  name: string;
  score: number;
  grade: QualityGrade;
  description: string;
  findings: string[];
}

export interface QualityRecommendation {
  priority: "critical" | "high" | "medium" | "low";
  category: string;
  title: string;
  description: string;
  effort: "automatic" | "5min" | "15min" | "30min" | "60min+";
  autoFixable: boolean;
}

// =============================================================================
// GO-LIVE CHECKLIST
// =============================================================================

export type CheckStatus = "passed" | "failed" | "warning" | "skipped" | "pending";

export interface GoLiveChecklist {
  museumId: string;
  generatedAt: Date;
  /** Whether all critical items pass */
  readyToLaunch: boolean;
  /** Total time to go live from current state (minutes) */
  estimatedMinutesToLive: number;
  /** Checklist items */
  items: ChecklistItem[];
  /** Summary counts */
  summary: {
    total: number;
    passed: number;
    failed: number;
    warnings: number;
    skipped: number;
    pending: number;
  };
}

export interface ChecklistItem {
  id: string;
  /** Category group */
  category: "data" | "content" | "quality" | "integration" | "review" | "legal";
  /** Human-readable title */
  title: string;
  /** Description */
  description: string;
  /** Current status */
  status: CheckStatus;
  /** Whether this check can be automated */
  automated: boolean;
  /** Whether this is a blocker for go-live */
  blocking: boolean;
  /** Status detail / error message */
  detail?: string;
  /** Action to resolve (if failed) */
  resolution?: string;
  /** Estimated time to resolve (minutes) */
  estimatedResolveMin?: number;
}

// =============================================================================
// ACCELERATOR SESSION
// =============================================================================

/** The full accelerator session — from upload to go-live */
export interface AcceleratorSession {
  /** Session ID */
  id: string;
  /** Museum ID */
  museumId: string;
  /** Museum name */
  museumName: string;
  /** Current stage */
  stage: AcceleratorStage;
  /** When the session started */
  startedAt: Date;
  /** Total elapsed time (ms) */
  elapsedMs: number;
  /** Source detection result */
  sourceDetection: SourceDetectionResult | null;
  /** Dry run result */
  dryRun: DryRunResult | null;
  /** Quality report */
  qualityReport: QualityReport | null;
  /** Go-live checklist */
  goLiveChecklist: GoLiveChecklist | null;
}

export type AcceleratorStage =
  | "source_detection"
  | "field_mapping"
  | "dry_run"
  | "quality_report"
  | "go_live_checklist"
  | "ready"
  | "live";

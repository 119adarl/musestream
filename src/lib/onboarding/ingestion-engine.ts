/**
 * =============================================================================
 * INGESTION ENGINE — Dry-run parse, validate, normalize, and analyze
 * =============================================================================
 *
 * Processes museum data WITHOUT persisting. Produces:
 *   - Normalized exhibits and galleries
 *   - Field coverage analysis
 *   - Missing field suggestions
 *   - Duplicate detection
 *   - Parse success rate
 *
 * =============================================================================
 */

import type {
  NormalizedExhibit,
  NormalizedGallery,
  DryRunResult,
  FailedRecord,
  FieldCoverage,
  MissingFieldSuggestion,
  DuplicateGroup,
  FieldMapping,
  SourceDetectionResult,
} from "./accelerator-types";

import {
  detectFromContent,
  autoMapFields,
  parseCSVLine,
} from "./source-detector";

// =============================================================================
// CRITICAL FIELD DEFINITIONS
// =============================================================================

const FIELD_IMPORTANCE: Record<keyof NormalizedExhibit, MissingFieldSuggestion["importance"]> = {
  sourceId: "critical",
  title: "critical",
  artist: "important",
  date: "important",
  medium: "nice_to_have",
  description: "critical",
  galleryName: "critical",
  galleryId: "nice_to_have",
  floor: "important",
  imageUrl: "important",
  isFamous: "nice_to_have",
  dimensions: "nice_to_have",
  classification: "nice_to_have",
  culture: "nice_to_have",
  accessionNumber: "nice_to_have",
  creditLine: "nice_to_have",
  isOnDisplay: "important",
};

const FIELD_REASONS: Record<keyof NormalizedExhibit, string> = {
  sourceId: "Unique ID prevents duplicates and enables data updates",
  title: "Visitors need to know what they're looking at",
  artist: "Artist name is essential for narrative context",
  date: "Date provides historical context for the narration",
  medium: "Medium helps describe the physical artwork to visitors",
  description: "Description is the core content for tour narration",
  galleryName: "Gallery location is required for wayfinding",
  galleryId: "Gallery ID enables automated floor plan mapping",
  floor: "Floor information helps visitors navigate between levels",
  imageUrl: "Images help visitors identify artworks during the tour",
  isFamous: "Highlights drive tour stop selection and narrative pacing",
  dimensions: "Dimensions add visual context but are not critical",
  classification: "Classification helps organize tours by theme",
  culture: "Culture/origin enriches historical context",
  accessionNumber: "Accession number links to museum records",
  creditLine: "Credit line provides attribution information",
  isOnDisplay: "Display status prevents directing visitors to missing works",
};

const FIELD_SUGGESTIONS: Record<keyof NormalizedExhibit, string> = {
  sourceId: "Add a unique ID column (accession number, database ID, or row number)",
  title: "Every record must have a title. Check for empty rows or header issues",
  artist: "Add 'Unknown' for works without attribution rather than leaving blank",
  date: "Use approximate dates like 'c. 1450' or '15th century' if exact date is unknown",
  medium: "Can be auto-inferred from classification if unavailable",
  description: "Even a one-sentence description dramatically improves tour quality",
  galleryName: "Gallery/room names are needed for wayfinding. Use floor + room number if no name exists",
  galleryId: "Can be auto-generated from gallery names",
  floor: "Add floor/level information for multi-story museums",
  imageUrl: "Link to museum website images or use IIIF endpoints",
  isFamous: "Mark 3-10 'must-see' works to anchor the tour narrative",
  dimensions: "Not required — can be fetched later from museum APIs",
  classification: "Can be auto-categorized from medium and description",
  culture: "Can often be inferred from artist nationality and date",
  accessionNumber: "Useful for cross-referencing but not required for tours",
  creditLine: "Optional — can be added from museum records later",
  isOnDisplay: "Critical for accuracy — mark items not currently on view",
};

const FIELD_INFERABLE: Record<keyof NormalizedExhibit, boolean> = {
  sourceId: true,  // Can auto-generate from row index
  title: false,
  artist: false,
  date: false,
  medium: true,    // Sometimes from classification
  description: false,
  galleryName: false,
  galleryId: true,  // From galleryName
  floor: false,
  imageUrl: false,
  isFamous: true,   // Can flag by name recognition
  dimensions: false,
  classification: true,
  culture: true,
  accessionNumber: false,
  creditLine: false,
  isOnDisplay: true,  // Default to true if no data
};

// =============================================================================
// DRY-RUN INGESTION
// =============================================================================

/** Run a dry-run ingestion on raw data */
export function runDryIngestion(
  content: string,
  filename?: string,
  customMappings?: FieldMapping[],
): DryRunResult {
  const startTime = Date.now();

  // 1. Detect source
  const sourceDetection = detectFromContent(content, filename);

  // 2. Parse records based on detected format
  let rawRecords: Record<string, unknown>[];
  try {
    rawRecords = parseRawRecords(content, sourceDetection);
  } catch (err) {
    return makeFailedResult(sourceDetection, String(err), Date.now() - startTime);
  }

  if (rawRecords.length === 0) {
    return makeFailedResult(sourceDetection, "No records found in the data", Date.now() - startTime);
  }

  // 3. Determine field mappings
  const fieldMappings = customMappings ??
    autoMapFields(Object.keys(rawRecords[0])).mappings;

  // 4. Normalize each record
  const exhibits: NormalizedExhibit[] = [];
  const failedRecords: FailedRecord[] = [];

  for (let i = 0; i < rawRecords.length; i++) {
    try {
      const exhibit = normalizeRecord(rawRecords[i], fieldMappings, i);
      if (exhibit.title && exhibit.title.trim().length > 0) {
        exhibits.push(exhibit);
      } else {
        failedRecords.push({
          recordIndex: i,
          rawData: rawRecords[i],
          error: "Title is empty or missing after normalization",
        });
      }
    } catch (err) {
      failedRecords.push({
        recordIndex: i,
        rawData: rawRecords[i],
        error: String(err),
      });
    }
  }

  // 5. Extract galleries
  const galleries = extractGalleries(exhibits);

  // 6. Compute field coverage
  const fieldCoverage = computeFieldCoverage(exhibits);

  // 7. Generate missing field suggestions
  const missingFieldSuggestions = generateMissingSuggestions(fieldCoverage);

  // 8. Detect duplicates
  const duplicates = detectDuplicates(exhibits);

  return {
    success: exhibits.length > 0,
    sourceDetection,
    fieldMappings,
    exhibits,
    galleries,
    failedRecords,
    parseSuccessRate: rawRecords.length > 0
      ? exhibits.length / rawRecords.length
      : 0,
    fieldCoverage,
    durationMs: Date.now() - startTime,
    missingFieldSuggestions,
    duplicates,
  };
}

// =============================================================================
// RECORD PARSING
// =============================================================================

function parseRawRecords(
  content: string,
  detection: SourceDetectionResult,
): Record<string, unknown>[] {
  if (detection.format === "csv") {
    return parseCSVRecords(content, detection.delimiter ?? ",");
  }
  if (detection.format === "json" || detection.format === "iiif_manifest") {
    return parseJSONRecords(content);
  }
  // For unknown formats, try JSON first, then CSV
  try {
    return parseJSONRecords(content);
  } catch {
    return parseCSVRecords(content, ",");
  }
}

function parseCSVRecords(content: string, delimiter: string): Record<string, unknown>[] {
  const lines = content.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const headers = parseCSVLine(lines[0], delimiter).map((h) => h.trim());
  const records: Record<string, unknown>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i], delimiter);
    const record: Record<string, unknown> = {};
    for (let j = 0; j < headers.length; j++) {
      record[headers[j]] = values[j]?.trim() ?? "";
    }
    records.push(record);
  }

  return records;
}

function parseJSONRecords(content: string): Record<string, unknown>[] {
  const parsed = JSON.parse(content);
  if (Array.isArray(parsed)) return parsed;
  // Try common wrapper keys
  for (const key of ["data", "records", "results", "artObjects", "items", "objects", "collection"]) {
    if (Array.isArray(parsed[key])) return parsed[key];
  }
  // Single object
  return [parsed];
}

// =============================================================================
// RECORD NORMALIZATION
// =============================================================================

function normalizeRecord(
  raw: Record<string, unknown>,
  mappings: FieldMapping[],
  index: number,
): NormalizedExhibit {
  const get = (field: keyof NormalizedExhibit): string => {
    const mapping = mappings.find((m) => m.targetField === field);
    if (!mapping) return "";
    const rawValue = raw[mapping.sourceField];
    if (rawValue === null || rawValue === undefined) return "";
    return String(rawValue).trim();
  };

  const galleryName = get("galleryName") || "Unknown Gallery";
  const galleryId = get("galleryId") || slugify(galleryName);

  return {
    sourceId: get("sourceId") || `auto-${index}`,
    title: get("title"),
    artist: get("artist") || "Unknown",
    date: get("date") || "Unknown date",
    medium: get("medium") || undefined,
    description: get("description") || "",
    galleryName,
    galleryId,
    floor: get("floor") || undefined,
    imageUrl: get("imageUrl") || undefined,
    isFamous: parseBool(get("isFamous")),
    dimensions: get("dimensions") || undefined,
    classification: get("classification") || undefined,
    culture: get("culture") || undefined,
    accessionNumber: get("accessionNumber") || undefined,
    creditLine: get("creditLine") || undefined,
    isOnDisplay: get("isOnDisplay") ? parseBool(get("isOnDisplay")) : true,
  };
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function parseBool(value: string): boolean {
  if (!value) return false;
  const lower = value.toLowerCase().trim();
  return lower === "true" || lower === "1" || lower === "yes" || lower === "y";
}

// =============================================================================
// GALLERY EXTRACTION
// =============================================================================

function extractGalleries(exhibits: NormalizedExhibit[]): NormalizedGallery[] {
  const galleryMap = new Map<string, { name: string; floor: string; count: number; hasHighlights: boolean }>();

  for (const exhibit of exhibits) {
    const existing = galleryMap.get(exhibit.galleryId);
    if (existing) {
      existing.count++;
      if (exhibit.isFamous) existing.hasHighlights = true;
    } else {
      galleryMap.set(exhibit.galleryId, {
        name: exhibit.galleryName,
        floor: exhibit.floor || "Unknown",
        count: 1,
        hasHighlights: exhibit.isFamous,
      });
    }
  }

  return Array.from(galleryMap.entries()).map(([id, data]) => ({
    id,
    name: data.name,
    floor: data.floor,
    exhibitCount: data.count,
    hasHighlights: data.hasHighlights,
  }));
}

// =============================================================================
// FIELD COVERAGE
// =============================================================================

function computeFieldCoverage(exhibits: NormalizedExhibit[]): FieldCoverage {
  const total = exhibits.length;
  if (total === 0) {
    return {
      fields: {},
      overallCompleteness: 0,
      missingFields: Object.keys(FIELD_IMPORTANCE),
      sparseFields: [],
    };
  }

  const fieldKeys = Object.keys(FIELD_IMPORTANCE) as (keyof NormalizedExhibit)[];
  const fields: FieldCoverage["fields"] = {};
  let totalCoverage = 0;

  for (const key of fieldKeys) {
    let nonEmpty = 0;
    const samples: string[] = [];

    for (const exhibit of exhibits) {
      const val = exhibit[key];
      if (val !== undefined && val !== null && val !== "" && val !== "Unknown" && val !== "Unknown date") {
        nonEmpty++;
        if (samples.length < 3) samples.push(String(val).slice(0, 80));
      }
    }

    const coverage = nonEmpty / total;
    fields[key] = { coverage, nonEmptyCount: nonEmpty, totalCount: total, sampleValues: samples };
    totalCoverage += coverage;
  }

  const overallCompleteness = Math.round((totalCoverage / fieldKeys.length) * 100);
  const missingFields = fieldKeys.filter((k) => fields[k].coverage === 0);
  const sparseFields = fieldKeys.filter((k) => fields[k].coverage > 0 && fields[k].coverage < 0.5);

  return { fields, overallCompleteness, missingFields, sparseFields };
}

// =============================================================================
// MISSING FIELD SUGGESTIONS
// =============================================================================

function generateMissingSuggestions(coverage: FieldCoverage): MissingFieldSuggestion[] {
  const suggestions: MissingFieldSuggestion[] = [];
  const allFields = Object.keys(FIELD_IMPORTANCE) as (keyof NormalizedExhibit)[];

  for (const field of allFields) {
    const cov = coverage.fields[field]?.coverage ?? 0;
    const importance = FIELD_IMPORTANCE[field];

    // Only suggest if below acceptable threshold for importance level
    const threshold = importance === "critical" ? 0.8 : importance === "important" ? 0.5 : 0.2;
    if (cov >= threshold) continue;

    suggestions.push({
      field,
      importance,
      currentCoverage: cov,
      reason: FIELD_REASONS[field],
      suggestion: FIELD_SUGGESTIONS[field],
      autoInferable: FIELD_INFERABLE[field],
    });
  }

  // Sort: critical first, then important, then nice_to_have
  const order = { critical: 0, important: 1, nice_to_have: 2 };
  suggestions.sort((a, b) => order[a.importance] - order[b.importance]);

  return suggestions;
}

// =============================================================================
// DUPLICATE DETECTION
// =============================================================================

function detectDuplicates(exhibits: NormalizedExhibit[]): DuplicateGroup[] {
  const titleMap = new Map<string, string[]>();

  for (const exhibit of exhibits) {
    const normalized = exhibit.title.toLowerCase().trim();
    if (normalized.length < 3) continue;

    const existing = titleMap.get(normalized);
    if (existing) {
      existing.push(exhibit.sourceId);
    } else {
      titleMap.set(normalized, [exhibit.sourceId]);
    }
  }

  const groups: DuplicateGroup[] = [];
  for (const [title, ids] of titleMap) {
    if (ids.length > 1) {
      groups.push({
        recordIds: ids,
        matchedTitle: title,
        similarity: 1.0, // Exact title match
      });
    }
  }

  return groups;
}

// =============================================================================
// HELPERS
// =============================================================================

function makeFailedResult(
  sourceDetection: SourceDetectionResult,
  error: string,
  durationMs: number,
): DryRunResult {
  return {
    success: false,
    sourceDetection,
    fieldMappings: [],
    exhibits: [],
    galleries: [],
    failedRecords: [{ recordIndex: -1, rawData: {}, error }],
    parseSuccessRate: 0,
    fieldCoverage: {
      fields: {},
      overallCompleteness: 0,
      missingFields: [],
      sparseFields: [],
    },
    durationMs,
    missingFieldSuggestions: [],
    duplicates: [],
  };
}

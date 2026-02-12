/**
 * =============================================================================
 * SOURCE DETECTOR — Auto-detect museum data source format
 * =============================================================================
 *
 * Sniffs the input data and determines:
 *   1. FORMAT       CSV, JSON, IIIF Manifest, XML/OAI-PMH, Museum API, manual
 *   2. PROVIDER     Met Open Access, AIC, Rijksmuseum, etc.
 *   3. FIELDS       What columns/keys are present
 *   4. MAPPABILITY  Whether fields can be auto-mapped to our schema
 *
 * DETECTION STRATEGY:
 *   - URL input      → probe for known API patterns
 *   - File input     → check extension, then sniff content
 *   - Raw text input → try JSON parse, then CSV parse, then XML parse
 *
 * =============================================================================
 */

import type {
  DataSourceFormat,
  KnownAPIProvider,
  SourceDetectionResult,
  FieldMapping,
  NormalizedExhibit,
} from "./accelerator-types";

// =============================================================================
// KNOWN API PATTERNS
// =============================================================================

interface APIPattern {
  provider: KnownAPIProvider;
  /** URL patterns to match */
  urlPatterns: RegExp[];
  /** Description */
  description: string;
  /** Known field names in the API response */
  knownFields: string[];
}

export const KNOWN_API_PATTERNS: APIPattern[] = [
  {
    provider: "met_open_access",
    urlPatterns: [/collectionapi\.metmuseum\.org/i, /metmuseum\.org.*api/i],
    description: "The Metropolitan Museum of Art Open Access API",
    knownFields: ["objectID", "title", "artistDisplayName", "objectDate", "medium", "department", "galleryNumber", "primaryImage", "isHighlight"],
  },
  {
    provider: "art_institute_chicago",
    urlPatterns: [/api\.artic\.edu/i, /artic\.edu.*api/i],
    description: "Art Institute of Chicago API",
    knownFields: ["id", "title", "artist_title", "date_display", "medium_display", "gallery_title", "gallery_id", "image_id", "is_boosted"],
  },
  {
    provider: "rijksmuseum",
    urlPatterns: [/rijksmuseum\.nl.*api/i, /data\.rijksmuseum/i],
    description: "Rijksmuseum API",
    knownFields: ["objectNumber", "title", "principalOrFirstMaker", "dating", "physicalMedium", "location", "webImage", "hasImage"],
  },
  {
    provider: "victoria_albert",
    urlPatterns: [/api\.vam\.ac\.uk/i, /vam\.ac\.uk.*api/i],
    description: "Victoria and Albert Museum API",
    knownFields: ["systemNumber", "objectType", "titles", "artistMakerPerson", "materialsAndTechniques", "galleryLocations", "images"],
  },
  {
    provider: "smithsonian",
    urlPatterns: [/api\.si\.edu/i, /smithsonian.*api/i],
    description: "Smithsonian Open Access API",
    knownFields: ["id", "title", "name", "date", "topic", "place", "online_media"],
  },
  {
    provider: "harvard_art",
    urlPatterns: [/api\.harvardartmuseums\.org/i],
    description: "Harvard Art Museums API",
    knownFields: ["objectid", "title", "people", "dated", "medium", "gallery", "primaryimageurl", "classification"],
  },
  {
    provider: "europeana",
    urlPatterns: [/api\.europeana\.eu/i],
    description: "Europeana API",
    knownFields: ["id", "title", "dcCreator", "year", "type", "edmPreview", "dataProvider"],
  },
];

// =============================================================================
// FIELD MAPPING RULES
// =============================================================================

/** Known column name variants that map to our normalized schema */
export const FIELD_NAME_VARIANTS: Record<keyof NormalizedExhibit, string[]> = {
  sourceId: ["id", "objectid", "objectID", "object_id", "systemNumber", "objectNumber", "accession_number", "accessionNumber", "record_id"],
  title: ["title", "object_title", "objectTitle", "name", "artwork_title", "displayTitle", "object_name"],
  artist: ["artist", "artistDisplayName", "artist_title", "principalOrFirstMaker", "creator", "maker", "artist_name", "artistName", "people"],
  date: ["date", "objectDate", "date_display", "dating", "dated", "year", "creation_date", "dateCreated", "period"],
  medium: ["medium", "medium_display", "physicalMedium", "materialsAndTechniques", "material", "technique", "classification"],
  description: ["description", "object_description", "label", "label_text", "summary", "abstract", "notes", "fun_fact", "creditLine"],
  galleryName: ["gallery", "galleryNumber", "gallery_title", "location", "department", "section", "room", "wing", "gallery_name"],
  galleryId: ["gallery_id", "galleryId", "gallery_number", "room_id", "section_id"],
  floor: ["floor", "level", "storey", "floorLevel"],
  imageUrl: ["image", "imageUrl", "image_url", "primaryImage", "primaryImageSmall", "thumbnail", "edmPreview", "webImage", "image_id"],
  isFamous: ["isHighlight", "is_highlight", "is_boosted", "featured", "isFamous", "masterpiece"],
  dimensions: ["dimensions", "dimension_display", "measurements", "size"],
  classification: ["classification", "object_type", "objectType", "type", "category", "medium_type"],
  culture: ["culture", "origin", "nationality", "place", "geography"],
  accessionNumber: ["accessionNumber", "accession_number", "objectNumber", "systemNumber", "inventory_number"],
  creditLine: ["creditLine", "credit_line", "credit", "acquisition"],
  isOnDisplay: ["isOnDisplay", "is_on_display", "on_display", "isPublicDomain", "gallery_number"],
};

// =============================================================================
// DETECTION FUNCTIONS
// =============================================================================

/** Detect data source format from a URL */
export function detectFromURL(url: string): SourceDetectionResult {
  // Check against known API patterns
  for (const pattern of KNOWN_API_PATTERNS) {
    for (const regex of pattern.urlPatterns) {
      if (regex.test(url)) {
        return {
          format: "museum_api",
          apiProvider: pattern.provider,
          confidence: 95,
          description: `Detected ${pattern.description}`,
          estimatedRecordCount: -1, // Unknown until we fetch
          detectedFields: pattern.knownFields,
          warnings: [],
          autoMappable: true,
        };
      }
    }
  }

  // Check for IIIF manifest
  if (/iiif|manifest\.json/i.test(url)) {
    return {
      format: "iiif_manifest",
      apiProvider: "unknown",
      confidence: 80,
      description: "Detected IIIF Manifest URL",
      estimatedRecordCount: -1,
      detectedFields: ["@id", "label", "metadata", "sequences", "canvases"],
      warnings: ["IIIF manifests may not contain all fields needed for tours"],
      autoMappable: false,
    };
  }

  // Check for OAI-PMH
  if (/oai|verb=ListRecords/i.test(url)) {
    return {
      format: "xml_oai",
      apiProvider: "unknown",
      confidence: 75,
      description: "Detected OAI-PMH endpoint",
      estimatedRecordCount: -1,
      detectedFields: ["identifier", "title", "creator", "date", "description", "subject"],
      warnings: ["OAI-PMH feeds may need field mapping configuration"],
      autoMappable: false,
    };
  }

  // Generic REST API
  if (/api|\.json$/i.test(url)) {
    return {
      format: "museum_api",
      apiProvider: "generic_rest",
      confidence: 50,
      description: "Detected possible REST API endpoint",
      estimatedRecordCount: -1,
      detectedFields: [],
      warnings: ["Unknown API format — field mapping will be required"],
      autoMappable: false,
    };
  }

  return {
    format: "unknown",
    apiProvider: "unknown",
    confidence: 10,
    description: "Could not determine source type from URL",
    estimatedRecordCount: 0,
    detectedFields: [],
    warnings: ["Unable to auto-detect format. Please specify the data type manually."],
    autoMappable: false,
  };
}

/** Detect data source format from raw content (file upload or paste) */
export function detectFromContent(
  content: string,
  filename?: string,
): SourceDetectionResult {
  const trimmed = content.trim();

  // Check file extension first
  if (filename) {
    const ext = filename.split(".").pop()?.toLowerCase();
    if (ext === "csv" || ext === "tsv") {
      return detectCSV(trimmed, ext === "tsv" ? "\t" : ",");
    }
    if (ext === "json") {
      return detectJSON(trimmed);
    }
    if (ext === "xml") {
      return detectXML(trimmed);
    }
  }

  // Sniff content
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return detectJSON(trimmed);
  }
  if (trimmed.startsWith("<?xml") || trimmed.startsWith("<")) {
    return detectXML(trimmed);
  }

  // Assume CSV
  return detectCSV(trimmed, detectDelimiter(trimmed));
}

function detectDelimiter(content: string): string {
  const firstLine = content.split("\n")[0] || "";
  const commaCount = (firstLine.match(/,/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const semiCount = (firstLine.match(/;/g) || []).length;
  const pipeCount = (firstLine.match(/\|/g) || []).length;

  const max = Math.max(commaCount, tabCount, semiCount, pipeCount);
  if (max === 0) return ",";
  if (max === tabCount) return "\t";
  if (max === semiCount) return ";";
  if (max === pipeCount) return "|";
  return ",";
}

function detectCSV(content: string, delimiter: string): SourceDetectionResult {
  const lines = content.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return makeUnknown("CSV file appears empty or has only a header row");
  }

  const headers = parseCSVLine(lines[0], delimiter).map((h) => h.trim());
  const recordCount = lines.length - 1; // Minus header

  const { mappings, coverage } = autoMapFields(headers);

  return {
    format: "csv",
    apiProvider: "unknown",
    confidence: headers.length > 3 ? 85 : 50,
    description: `CSV file with ${headers.length} columns and ~${recordCount} records`,
    encoding: "utf-8",
    delimiter,
    estimatedRecordCount: recordCount,
    detectedFields: headers,
    warnings: coverage < 0.3
      ? ["Less than 30% of expected fields detected — manual mapping may be needed"]
      : [],
    autoMappable: coverage >= 0.3,
  };
}

function detectJSON(content: string): SourceDetectionResult {
  try {
    const parsed = JSON.parse(content);
    const records = Array.isArray(parsed) ? parsed : parsed.data ?? parsed.records ?? parsed.results ?? parsed.artObjects ?? [parsed];
    const arr = Array.isArray(records) ? records : [records];

    if (arr.length === 0) {
      return makeUnknown("JSON file contains no records");
    }

    // Check for IIIF manifest
    const first = arr[0];
    if (first["@context"] && /iiif/i.test(String(first["@context"]))) {
      return {
        format: "iiif_manifest",
        apiProvider: "unknown",
        confidence: 90,
        description: "Detected IIIF Manifest/Collection",
        estimatedRecordCount: arr.length,
        detectedFields: Object.keys(first),
        warnings: [],
        autoMappable: false,
      };
    }

    const fields = Object.keys(first);
    const { coverage } = autoMapFields(fields);

    // Check for known API response shapes
    for (const pattern of KNOWN_API_PATTERNS) {
      const matchCount = pattern.knownFields.filter((kf) =>
        fields.some((f) => f.toLowerCase() === kf.toLowerCase()),
      ).length;
      if (matchCount >= 3) {
        return {
          format: "json",
          apiProvider: pattern.provider,
          confidence: 90,
          description: `JSON data matching ${pattern.description} schema (${arr.length} records)`,
          estimatedRecordCount: arr.length,
          detectedFields: fields,
          warnings: [],
          autoMappable: true,
        };
      }
    }

    return {
      format: "json",
      apiProvider: "unknown",
      confidence: 75,
      description: `JSON file with ${fields.length} fields and ${arr.length} records`,
      estimatedRecordCount: arr.length,
      detectedFields: fields,
      warnings: coverage < 0.3
        ? ["Less than 30% of expected fields detected — manual mapping may be needed"]
        : [],
      autoMappable: coverage >= 0.3,
    };
  } catch {
    return makeUnknown("Failed to parse as JSON");
  }
}

function detectXML(content: string): SourceDetectionResult {
  const isOAI = /OAI-PMH|ListRecords|GetRecord/i.test(content);

  if (isOAI) {
    return {
      format: "xml_oai",
      apiProvider: "unknown",
      confidence: 85,
      description: "Detected OAI-PMH XML response",
      estimatedRecordCount: (content.match(/<record>/gi) || []).length,
      detectedFields: ["identifier", "title", "creator", "date", "description", "subject"],
      warnings: [],
      autoMappable: false,
    };
  }

  return {
    format: "unknown",
    apiProvider: "unknown",
    confidence: 30,
    description: "XML file detected but format is not recognized",
    estimatedRecordCount: 0,
    detectedFields: [],
    warnings: ["XML format not automatically supported. Consider converting to CSV or JSON."],
    autoMappable: false,
  };
}

function makeUnknown(warning: string): SourceDetectionResult {
  return {
    format: "unknown",
    apiProvider: "unknown",
    confidence: 10,
    description: "Could not detect data format",
    estimatedRecordCount: 0,
    detectedFields: [],
    warnings: [warning],
    autoMappable: false,
  };
}

// =============================================================================
// AUTO-FIELD MAPPING
// =============================================================================

/** Auto-map source fields to our normalized schema */
export function autoMapFields(sourceFields: string[]): {
  mappings: FieldMapping[];
  coverage: number;
} {
  const mappings: FieldMapping[] = [];
  const targetFields = Object.keys(FIELD_NAME_VARIANTS) as (keyof NormalizedExhibit)[];
  let matched = 0;

  for (const targetField of targetFields) {
    const variants = FIELD_NAME_VARIANTS[targetField];
    const lowerSource = sourceFields.map((f) => f.toLowerCase().trim());

    let bestMatch: { sourceField: string; confidence: number } | null = null;

    for (const variant of variants) {
      const idx = lowerSource.indexOf(variant.toLowerCase());
      if (idx !== -1) {
        const conf = variant === sourceFields[idx] ? 100 : 90; // Exact match vs. case-insensitive
        if (!bestMatch || conf > bestMatch.confidence) {
          bestMatch = { sourceField: sourceFields[idx], confidence: conf };
        }
      }
    }

    if (bestMatch) {
      mappings.push({
        sourceField: bestMatch.sourceField,
        targetField,
        confidence: bestMatch.confidence,
        autoDetected: true,
        transform: inferTransform(targetField),
      });
      matched++;
    }
  }

  // Coverage = fraction of critical fields that got mapped
  const criticalFields: (keyof NormalizedExhibit)[] = [
    "title", "artist", "date", "description", "galleryName",
  ];
  const criticalMatched = criticalFields.filter((f) =>
    mappings.some((m) => m.targetField === f),
  ).length;
  const coverage = criticalMatched / criticalFields.length;

  return { mappings, coverage };
}

function inferTransform(field: keyof NormalizedExhibit): FieldMapping["transform"] {
  switch (field) {
    case "title":
    case "artist":
    case "galleryName":
      return "titlecase";
    case "date":
      return "date_parse";
    case "isFamous":
    case "isOnDisplay":
      return "boolean_parse";
    case "imageUrl":
      return "url_validate";
    default:
      return "trim";
  }
}

// =============================================================================
// CSV PARSING UTILITY
// =============================================================================

/** Simple CSV line parser (handles quoted fields) */
export function parseCSVLine(line: string, delimiter: string = ","): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      if (inQuotes && i + 1 < line.length && line[i + 1] === '"') {
        current += '"';
        i++; // Skip escaped quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

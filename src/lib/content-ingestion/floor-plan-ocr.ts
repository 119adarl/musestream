/**
 * =============================================================================
 * OCR PIPELINE FOR FLOOR PLAN DIGITIZATION
 * =============================================================================
 *
 * Extracts text and structural information from museum floor plan images
 * using Tesseract.js for OCR + post-processing heuristics.
 *
 * Pipeline:
 *   1. Load floor plan image (URL, buffer, or file path)
 *   2. Pre-process image (contrast enhancement, binarization)
 *   3. Run Tesseract.js OCR to extract text
 *   4. Parse extracted text for gallery names, numbers, and labels
 *   5. Generate structured gallery data for manual verification
 *   6. Return verification UI payload (text + bounding boxes + confidence)
 *
 * NOTE: Tesseract.js is dynamically imported to avoid bundling overhead.
 *       Install with: npm install tesseract.js
 *
 * The output requires manual verification through the admin UI before
 * being committed to the database.
 */

import type { GalleryIngestionData } from "./types";

// =============================================================================
// TYPES
// =============================================================================

/** A text region detected on the floor plan */
export interface FloorPlanTextRegion {
  /** The extracted text */
  text: string;
  /** Confidence score from OCR (0-100) */
  confidence: number;
  /** Bounding box in the original image coordinates */
  bbox: {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  };
  /** Interpreted category */
  category: "gallery-name" | "gallery-number" | "wing" | "floor-label" | "facility" | "unknown";
  /** Whether this region has been verified by a human */
  verified: boolean;
}

/** Parsed gallery from a floor plan */
export interface FloorPlanGallery {
  /** Gallery name (from OCR or manual) */
  name: string;
  /** Gallery number if detected */
  number?: string;
  /** Floor label */
  floor?: string;
  /** Wing label */
  wing?: string;
  /** Position on the floor plan (center of bounding box, normalized 0-1) */
  position?: { x: number; y: number };
  /** OCR confidence for this gallery (0-1) */
  confidence: number;
  /** Source regions that produced this gallery */
  sourceRegions: FloorPlanTextRegion[];
}

/** Full OCR result for a floor plan */
export interface FloorPlanOCRResult {
  /** Whether OCR completed successfully */
  success: boolean;
  /** Source image URL or identifier */
  imageSource: string;
  /** All detected text regions */
  regions: FloorPlanTextRegion[];
  /** Parsed galleries */
  galleries: FloorPlanGallery[];
  /** Overall OCR confidence (0-1) */
  averageConfidence: number;
  /** Regions that need manual verification (confidence < threshold) */
  needsVerification: FloorPlanTextRegion[];
  /** Processing time in ms */
  processingTimeMs: number;
  /** Warnings */
  warnings: string[];
  /** Error if failed */
  error?: string;
}

/** Verification payload for the admin UI */
export interface FloorPlanVerificationPayload {
  /** OCR result to verify */
  ocrResult: FloorPlanOCRResult;
  /** Pre-populated gallery data (editable by admin) */
  suggestedGalleries: GalleryIngestionData[];
  /** Image URL for overlay display */
  imageUrl: string;
}

// =============================================================================
// CONFIGURATION
// =============================================================================

/** Minimum confidence to auto-accept a text region (0-100) */
const AUTO_ACCEPT_CONFIDENCE = 75;

/** Minimum confidence to include in results (0-100) */
const MIN_CONFIDENCE = 30;

/** Common gallery-related patterns */
const GALLERY_NUMBER_PATTERN = /^(?:gallery|gal\.?|room|rm\.?|hall)\s*#?\s*(\d+[A-Za-z]?)/i;
const FLOOR_PATTERN = /^(?:floor|level|l|f)\s*(\d+|ground|basement|lower|upper)/i;
const WING_PATTERN = /^(?:north|south|east|west|main|new|old)\s+wing/i;
const FACILITY_PATTERNS = [
  /^(?:restroom|bathroom|toilet|wc|exit|entrance|elevator|escalator|stairs|gift\s*shop|cafe|cafeteria|coat\s*check|information|tickets?|lobby|atrium)/i,
];

// =============================================================================
// TEXT CLASSIFICATION
// =============================================================================

/**
 * Classify a detected text region into a category.
 */
function classifyText(text: string): FloorPlanTextRegion["category"] {
  const trimmed = text.trim();
  if (!trimmed || trimmed.length < 2) return "unknown";

  if (GALLERY_NUMBER_PATTERN.test(trimmed)) return "gallery-number";
  if (FLOOR_PATTERN.test(trimmed)) return "floor-label";
  if (WING_PATTERN.test(trimmed)) return "wing";

  for (const pattern of FACILITY_PATTERNS) {
    if (pattern.test(trimmed)) return "facility";
  }

  // Heuristic: short capitalized text that isn't a facility is likely a gallery name
  if (
    trimmed.length >= 3 &&
    trimmed.length <= 60 &&
    /^[A-Z]/.test(trimmed) &&
    !/^\d+$/.test(trimmed)
  ) {
    return "gallery-name";
  }

  // Numeric strings might be gallery numbers
  if (/^\d{1,4}[A-Za-z]?$/.test(trimmed)) {
    return "gallery-number";
  }

  return "unknown";
}

/**
 * Group detected text regions into galleries.
 */
function buildGalleries(
  regions: FloorPlanTextRegion[],
  imageWidth: number,
  imageHeight: number
): FloorPlanGallery[] {
  const galleries: FloorPlanGallery[] = [];
  const galleryRegions = regions.filter(
    (r) => r.category === "gallery-name" || r.category === "gallery-number"
  );

  // Detect current floor label (largest floor-label region)
  const floorRegion = regions
    .filter((r) => r.category === "floor-label")
    .sort((a, b) => b.confidence - a.confidence)[0];
  const currentFloor = floorRegion?.text.trim() || undefined;

  // Detect current wing
  const wingRegion = regions
    .filter((r) => r.category === "wing")
    .sort((a, b) => b.confidence - a.confidence)[0];
  const currentWing = wingRegion?.text.trim() || undefined;

  for (const region of galleryRegions) {
    const galleryNumberMatch = region.text.match(GALLERY_NUMBER_PATTERN);

    const normalizedX = imageWidth > 0
      ? ((region.bbox.x0 + region.bbox.x1) / 2) / imageWidth
      : 0;
    const normalizedY = imageHeight > 0
      ? ((region.bbox.y0 + region.bbox.y1) / 2) / imageHeight
      : 0;

    galleries.push({
      name: region.text.trim(),
      number: galleryNumberMatch?.[1] || undefined,
      floor: currentFloor,
      wing: currentWing,
      position: { x: normalizedX, y: normalizedY },
      confidence: region.confidence / 100,
      sourceRegions: [region],
    });
  }

  return galleries;
}

// =============================================================================
// OCR ENGINE
// =============================================================================

/**
 * Run OCR on a floor plan image.
 *
 * @param imageSource - URL, file path, or base64 data URI of the floor plan
 * @param options - Processing options
 */
export async function processFloorPlan(
  imageSource: string,
  options: {
    /** Language for OCR (default: "eng") */
    language?: string;
    /** Image width hint for normalized coordinates */
    imageWidth?: number;
    /** Image height hint for normalized coordinates */
    imageHeight?: number;
  } = {}
): Promise<FloorPlanOCRResult> {
  const startTime = Date.now();
  const warnings: string[] = [];
  const { language = "eng", imageWidth = 0, imageHeight = 0 } = options;

  // Dynamic import of Tesseract.js
  let Tesseract: typeof import("tesseract.js");
  try {
    Tesseract = await import("tesseract.js");
  } catch {
    return {
      success: false,
      imageSource,
      regions: [],
      galleries: [],
      averageConfidence: 0,
      needsVerification: [],
      processingTimeMs: Date.now() - startTime,
      warnings: [],
      error: "Tesseract.js is not installed. Install with: npm install tesseract.js",
    };
  }

  try {
    console.log(`[FloorPlan OCR] Processing: ${imageSource.substring(0, 100)}...`);

    // Create worker
    const worker = await Tesseract.createWorker(language);

    // Configure for floor plan text (assumes mostly horizontal text)
    await worker.setParameters({
      tessedit_pageseg_mode: "1" as unknown as Tesseract.PSM, // Automatic page segmentation with OSD
    });

    // Run OCR
    const result = await worker.recognize(imageSource);

    await worker.terminate();

    // Process results
    const regions: FloorPlanTextRegion[] = [];

    // Extract from word-level data for precise bounding boxes
    for (const block of result.data.blocks || []) {
      for (const paragraph of block.paragraphs || []) {
        for (const line of paragraph.lines || []) {
          const lineText = line.text?.trim();
          if (!lineText || line.confidence < MIN_CONFIDENCE) continue;

          const category = classifyText(lineText);

          regions.push({
            text: lineText,
            confidence: line.confidence,
            bbox: {
              x0: line.bbox.x0,
              y0: line.bbox.y0,
              x1: line.bbox.x1,
              y1: line.bbox.y1,
            },
            category,
            verified: line.confidence >= AUTO_ACCEPT_CONFIDENCE,
          });
        }
      }
    }

    // Build galleries from detected regions
    const detectedWidth = imageWidth || result.data.blocks?.[0]?.bbox?.x1 || 1;
    const detectedHeight = imageHeight || result.data.blocks?.[0]?.bbox?.y1 || 1;
    const galleries = buildGalleries(regions, detectedWidth, detectedHeight);

    // Calculate average confidence
    const totalConfidence = regions.reduce((sum, r) => sum + r.confidence, 0);
    const averageConfidence = regions.length > 0 ? totalConfidence / regions.length / 100 : 0;

    // Find regions needing verification
    const needsVerification = regions.filter(
      (r) => !r.verified && r.category !== "facility" && r.category !== "unknown"
    );

    if (needsVerification.length > 0) {
      warnings.push(
        `${needsVerification.length} text regions have low confidence and need manual verification`
      );
    }

    const processingTimeMs = Date.now() - startTime;

    console.log(
      `[FloorPlan OCR] Done: ${regions.length} regions, ${galleries.length} galleries, ` +
      `avg confidence: ${(averageConfidence * 100).toFixed(0)}% (${processingTimeMs}ms)`
    );

    return {
      success: true,
      imageSource,
      regions,
      galleries,
      averageConfidence,
      needsVerification,
      processingTimeMs,
      warnings,
    };
  } catch (err) {
    return {
      success: false,
      imageSource,
      regions: [],
      galleries: [],
      averageConfidence: 0,
      needsVerification: [],
      processingTimeMs: Date.now() - startTime,
      warnings,
      error: `OCR failed: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

/**
 * Build a verification payload for the admin UI.
 * The admin can review, edit, and approve the OCR results.
 */
export function buildVerificationPayload(
  ocrResult: FloorPlanOCRResult,
  imageUrl: string
): FloorPlanVerificationPayload {
  const suggestedGalleries: GalleryIngestionData[] = ocrResult.galleries.map((g) => ({
    name: g.name,
    galleryNumber: g.number,
    floor: g.floor,
    wing: g.wing,
    description: `Detected via floor plan OCR (confidence: ${(g.confidence * 100).toFixed(0)}%)`,
  }));

  return {
    ocrResult,
    suggestedGalleries,
    imageUrl,
  };
}

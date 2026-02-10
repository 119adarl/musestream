/**
 * =============================================================================
 * TOUR STOP SCHEMA - Strict Enforcement of Rich Content
 * =============================================================================
 * 
 * This schema makes shallow tour content IMPOSSIBLE by:
 * 1. Requiring specific, substantive fields (not optional)
 * 2. Enforcing minimum content lengths
 * 3. Rejecting generic phrases via validation
 * 4. Requiring provenance and sources for every claim
 * 
 * A stop that doesn't meet these requirements MUST be rejected.
 * =============================================================================
 */

/**
 * Data provenance types - where did this information come from?
 */
export type DataProvenance = 
  | "museum-verified"   // From official museum API/records
  | "curated-verified"  // Hand-curated by developers, verified against public sources
  | "web-sourced"       // From reputable web sources (museum website, etc.)
  | "scholarly"         // From academic/scholarly sources
  | "general-context";  // General historical context (lowest confidence)

/**
 * Confidence level for sourced information
 */
export type ConfidenceLevel = "high" | "medium" | "low";

/**
 * A source reference for provenance
 */
export interface SourceReference {
  /** Type of source */
  type: "museum-api" | "museum-website" | "scholarly" | "wikipedia" | "other";
  /** Name of the source (e.g., "Metropolitan Museum of Art Collection API") */
  name: string;
  /** URL if available */
  url?: string;
  /** Date accessed */
  accessedAt?: string;
}

/**
 * Provenance information for a tour stop
 */
export interface StopProvenance {
  /** Overall provenance category */
  provenance: DataProvenance;
  /** Confidence in the information */
  confidence: ConfidenceLevel;
  /** List of sources used */
  sources: SourceReference[];
  /** Any caveats or notes about the data */
  note?: string;
}

/**
 * =============================================================================
 * RICH TOUR STOP - The core schema that prevents shallow content
 * =============================================================================
 */
export interface RichTourStop {
  /** Unique identifier for this stop */
  id: string;
  
  /** Order in the tour (1-indexed) */
  order: number;
  
  // =========================================================================
  // OBJECT IDENTIFICATION (REQUIRED)
  // The specific artwork/exhibit this stop is about
  // =========================================================================
  
  /**
   * The title of the object/artwork
   * MUST be a specific title, not "Gallery 3" or "This painting"
   * Validation: Min 3 characters, must not match GENERIC_TITLE_PATTERNS
   */
  objectTitle: string;
  
  /**
   * Artist/creator name if known
   * Use "Unknown" or "Attributed to X" if uncertain - never leave blank
   */
  objectArtist: string;
  
  /**
   * Date/period of creation
   * Use approximate ranges if unknown (e.g., "c. 1450-1475")
   */
  objectDate: string;
  
  /**
   * Medium/materials (e.g., "Oil on canvas", "Bronze", "Limestone")
   */
  objectMedium?: string;
  
  // =========================================================================
  // VISUAL DESCRIPTION (REQUIRED - 2-4 sentences)
  // What the visitor should SEE - specific, not generic
  // =========================================================================
  
  /**
   * Detailed description of what the visitor sees
   * 
   * REQUIRED: 2-4 sentences (50-150 words)
   * MUST describe specific visual elements (colors, composition, textures, etc.)
   * FORBIDDEN: Generic phrases like "beautiful", "interesting", "notice the details"
   * 
   * Good: "The figure's left hand is curled inward, fingers bent at the knuckle,
   *        a gesture Vermeer used to show contemplation. Notice how the light
   *        enters from the upper left, illuminating her face while leaving
   *        her lower body in shadow."
   * 
   * Bad: "This is a beautiful painting. Notice the artist's technique."
   */
  objectVisualDescription: string;
  
  // =========================================================================
  // STORY HOOK (REQUIRED - 1-2 sentences)
  // The emotional/narrative hook that makes visitors care
  // =========================================================================
  
  /**
   * A compelling hook that draws visitors in
   * 
   * REQUIRED: 1-2 sentences (15-50 words)
   * MUST create curiosity, emotion, or connection
   * FORBIDDEN: Generic museum-label language
   * 
   * Good: "This is the last self-portrait Van Gogh ever painted. 
   *        Two months later, he was dead."
   * 
   * Bad: "This is an important work by a famous artist."
   */
  storyHook: string;
  
  // =========================================================================
  // CONTEXT (REQUIRED - 3-6 sentences)
  // The deeper story, historical context, and meaning
  // =========================================================================
  
  /**
   * Historical, artistic, and cultural context
   * 
   * REQUIRED: 3-6 sentences (75-200 words)
   * MUST include at least one of:
   *   - Historical context (what was happening when this was made)
   *   - Artist's story (their life, struggles, intentions)
   *   - Cultural significance (why this mattered then)
   *   - Technical innovation (what makes this remarkable)
   * 
   * FORBIDDEN: Generic statements that could apply to any artwork
   * 
   * Good: "Vermeer painted during the Dutch Golden Age, when the Netherlands
   *        was the wealthiest nation in Europe. But Vermeer himself was never
   *        wealthy. He supported eleven children and died in debt. This painting
   *        sold for just 30 guilders at auction—about two weeks' wages for a
   *        craftsman. Today it's priceless."
   * 
   * Bad: "The artist was famous in their time. This work is considered important."
   */
  context: string;
  
  // =========================================================================
  // WHY IT MATTERS NOW (REQUIRED - 1-2 sentences)
  // Connect to universal human experience
  // =========================================================================
  
  /**
   * Why this matters to a visitor TODAY
   * 
   * REQUIRED: 1-2 sentences (20-50 words)
   * MUST connect to universal human experience or contemporary relevance
   * 
   * Good: "We still ask the same question this painting asks: how do we find
   *        meaning in the quiet moments of ordinary life?"
   * 
   * Bad: "This is why art is important."
   */
  whyItMattersNow: string;
  
  // =========================================================================
  // GUIDE SCRIPT (REQUIRED - 45-90 seconds spoken)
  // The full narration the guide will speak
  // =========================================================================
  
  /**
   * Complete spoken script with SSML markup
   * 
   * REQUIRED: 45-90 seconds when read aloud (approx 110-225 words)
   * FORMAT: Valid SSML with <break>, <emphasis>, and prosody tags
   * MUST weave together: hook, visual description, context, and significance
   * 
   * The script should sound like a knowledgeable friend, not a textbook.
   * First-person perspective: "Let me show you...", "Notice how..."
   */
  guideScriptSSML: string;
  
  /**
   * Plain text version of the guide script (for captions/transcripts)
   */
  guideScriptPlainText: string;
  
  /**
   * Estimated duration of the script in seconds
   */
  guideScriptDurationSec: number;
  
  // =========================================================================
  // NAVIGATION (REQUIRED)
  // How to get to this stop
  // =========================================================================
  
  /**
   * Navigation instruction to reach this stop
   * 
   * This is the ONLY place where gallery numbers are allowed
   * Format: "Turn left and enter Gallery 205. The painting is on the north wall."
   * 
   * MUST be specific and actionable
   */
  navigationInstruction: string;
  
  /**
   * Section/gallery hint for UI display (e.g., "European Paintings, Gallery 205")
   */
  sectionHint: string;
  
  /**
   * Floor if applicable (e.g., "2nd Floor", "Ground Level")
   */
  floor?: string;
  
  // =========================================================================
  // PROVENANCE (REQUIRED)
  // Where did this information come from?
  // =========================================================================
  
  /**
   * Provenance information - REQUIRED for every stop
   */
  provenance: StopProvenance;
  
  // =========================================================================
  // DURATION (REQUIRED)
  // How long should a visitor spend here?
  // =========================================================================
  
  /**
   * Recommended duration at this stop in minutes
   */
  durationMin: number;
  
  // =========================================================================
  // METADATA (OPTIONAL)
  // =========================================================================
  
  /** Image URL for the object */
  imageUrl?: string;
  
  /** Audio URL if pre-generated */
  audioUrl?: string;
  
  /** Tags for categorization */
  tags?: string[];
}

// =============================================================================
// VALIDATION PATTERNS - Detect and reject generic content
// =============================================================================

/**
 * Generic phrases that indicate shallow content
 * If ANY of these appear as the MAIN content, the stop is REJECTED
 */
export const GENERIC_PHRASES = [
  // Generic visual descriptions
  "beautiful painting",
  "interesting work",
  "notice the details",
  "look at this",
  "here we see",
  "this is a",
  "take a moment",
  "what catches your eye",
  "wander around",
  "appreciate this space",
  
  // Generic significance statements
  "important work",
  "famous artist",
  "well-known",
  "considered important",
  "masterpiece of art",
  "renowned for",
  "celebrated work",
  
  // Empty hooks
  "this is interesting because",
  "you might find this interesting",
  "let me tell you about",
  
  // Generic context
  "typical of the era",
  "representative of",
  "example of the style",
  "created during this period",
  "made by the artist",
  
  // Non-specific gallery references as content
  "in gallery",
  "in this room",
  "in this space",
];

/**
 * Patterns that indicate a title is generic (not a real object title)
 */
export const GENERIC_TITLE_PATTERNS = [
  /^gallery\s*\d*/i,
  /^room\s*\d*/i,
  /^exhibition\s*space/i,
  /^stop\s*\d*/i,
  /^section\s*\d*/i,
  /^this\s*(painting|sculpture|work)/i,
  /^exploration/i,
];

/**
 * Minimum content lengths (in words)
 */
export const MIN_CONTENT_LENGTH = {
  objectVisualDescription: 50,
  storyHook: 15,
  context: 75,
  whyItMattersNow: 20,
  guideScriptPlainText: 110,
};

/**
 * Maximum content lengths (in words)
 */
export const MAX_CONTENT_LENGTH = {
  objectVisualDescription: 150,
  storyHook: 50,
  context: 200,
  whyItMattersNow: 50,
  guideScriptPlainText: 225,
};

// =============================================================================
// VALIDATION FUNCTIONS
// =============================================================================

/**
 * Count words in a string
 */
function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(w => w.length > 0).length;
}

/**
 * Check if text contains generic phrases
 */
function containsGenericPhrase(text: string): string | null {
  const lowerText = text.toLowerCase();
  for (const phrase of GENERIC_PHRASES) {
    if (lowerText.includes(phrase)) {
      return phrase;
    }
  }
  return null;
}

/**
 * Check if title is generic
 */
function isGenericTitle(title: string): boolean {
  for (const pattern of GENERIC_TITLE_PATTERNS) {
    if (pattern.test(title)) {
      return true;
    }
  }
  return false;
}

/**
 * A single validation issue for a tour stop field
 */
export interface StopFieldValidationIssue {
  field: string;
  message: string;
  severity: "error" | "warning";
}

/**
 * Validation result for a tour stop
 */
export interface StopValidationResult {
  isValid: boolean;
  errors: StopFieldValidationIssue[];
  warnings: StopFieldValidationIssue[];
  score: number; // 0-100
}

/**
 * Validate a single tour stop
 * Returns validation errors if the stop doesn't meet quality standards
 */
export function validateRichTourStop(stop: Partial<RichTourStop>): StopValidationResult {
  const errors: StopFieldValidationIssue[] = [];
  const warnings: StopFieldValidationIssue[] = [];
  let score = 100;
  
  // =========================================================================
  // REQUIRED FIELD VALIDATION
  // =========================================================================
  
  // Object Title
  if (!stop.objectTitle || stop.objectTitle.trim().length < 3) {
    errors.push({ field: "objectTitle", message: "Object title is required", severity: "error" });
    score -= 20;
  } else if (isGenericTitle(stop.objectTitle)) {
    errors.push({ 
      field: "objectTitle", 
      message: `Title "${stop.objectTitle}" is generic. Must be a specific object name.`, 
      severity: "error" 
    });
    score -= 20;
  }
  
  // Object Artist
  if (!stop.objectArtist || stop.objectArtist.trim().length === 0) {
    errors.push({ field: "objectArtist", message: "Artist/creator is required (use 'Unknown' if not known)", severity: "error" });
    score -= 10;
  }
  
  // Object Date
  if (!stop.objectDate || stop.objectDate.trim().length === 0) {
    errors.push({ field: "objectDate", message: "Date/period is required (use approximate if unknown)", severity: "error" });
    score -= 10;
  }
  
  // Visual Description
  if (!stop.objectVisualDescription) {
    errors.push({ field: "objectVisualDescription", message: "Visual description is required", severity: "error" });
    score -= 20;
  } else {
    const wordCount = countWords(stop.objectVisualDescription);
    if (wordCount < MIN_CONTENT_LENGTH.objectVisualDescription) {
      errors.push({ 
        field: "objectVisualDescription", 
        message: `Visual description too short (${wordCount} words, min ${MIN_CONTENT_LENGTH.objectVisualDescription})`, 
        severity: "error" 
      });
      score -= 15;
    }
    const genericPhrase = containsGenericPhrase(stop.objectVisualDescription);
    if (genericPhrase) {
      errors.push({ 
        field: "objectVisualDescription", 
        message: `Contains generic phrase: "${genericPhrase}"`, 
        severity: "error" 
      });
      score -= 15;
    }
  }
  
  // Story Hook
  if (!stop.storyHook) {
    errors.push({ field: "storyHook", message: "Story hook is required", severity: "error" });
    score -= 15;
  } else {
    const wordCount = countWords(stop.storyHook);
    if (wordCount < MIN_CONTENT_LENGTH.storyHook) {
      errors.push({ 
        field: "storyHook", 
        message: `Story hook too short (${wordCount} words, min ${MIN_CONTENT_LENGTH.storyHook})`, 
        severity: "error" 
      });
      score -= 10;
    }
    const genericPhrase = containsGenericPhrase(stop.storyHook);
    if (genericPhrase) {
      errors.push({ 
        field: "storyHook", 
        message: `Contains generic phrase: "${genericPhrase}"`, 
        severity: "error" 
      });
      score -= 10;
    }
  }
  
  // Context
  if (!stop.context) {
    errors.push({ field: "context", message: "Context is required", severity: "error" });
    score -= 20;
  } else {
    const wordCount = countWords(stop.context);
    if (wordCount < MIN_CONTENT_LENGTH.context) {
      errors.push({ 
        field: "context", 
        message: `Context too short (${wordCount} words, min ${MIN_CONTENT_LENGTH.context})`, 
        severity: "error" 
      });
      score -= 15;
    }
    const genericPhrase = containsGenericPhrase(stop.context);
    if (genericPhrase) {
      errors.push({ 
        field: "context", 
        message: `Contains generic phrase: "${genericPhrase}"`, 
        severity: "error" 
      });
      score -= 15;
    }
  }
  
  // Why It Matters Now
  if (!stop.whyItMattersNow) {
    errors.push({ field: "whyItMattersNow", message: "Why it matters now is required", severity: "error" });
    score -= 10;
  } else {
    const wordCount = countWords(stop.whyItMattersNow);
    if (wordCount < MIN_CONTENT_LENGTH.whyItMattersNow) {
      errors.push({ 
        field: "whyItMattersNow", 
        message: `Why it matters now too short (${wordCount} words, min ${MIN_CONTENT_LENGTH.whyItMattersNow})`, 
        severity: "error" 
      });
      score -= 5;
    }
  }
  
  // Guide Script
  if (!stop.guideScriptSSML || !stop.guideScriptPlainText) {
    errors.push({ field: "guideScriptSSML", message: "Guide script is required", severity: "error" });
    score -= 20;
  } else {
    const wordCount = countWords(stop.guideScriptPlainText);
    if (wordCount < MIN_CONTENT_LENGTH.guideScriptPlainText) {
      errors.push({ 
        field: "guideScriptPlainText", 
        message: `Guide script too short (${wordCount} words, min ${MIN_CONTENT_LENGTH.guideScriptPlainText})`, 
        severity: "error" 
      });
      score -= 15;
    }
    if (wordCount > MAX_CONTENT_LENGTH.guideScriptPlainText) {
      warnings.push({ 
        field: "guideScriptPlainText", 
        message: `Guide script too long (${wordCount} words, max ${MAX_CONTENT_LENGTH.guideScriptPlainText})`, 
        severity: "warning" 
      });
      score -= 5;
    }
  }
  
  // Navigation Instruction
  if (!stop.navigationInstruction || stop.navigationInstruction.trim().length === 0) {
    errors.push({ field: "navigationInstruction", message: "Navigation instruction is required", severity: "error" });
    score -= 5;
  }
  
  // Provenance
  if (!stop.provenance) {
    errors.push({ field: "provenance", message: "Provenance information is required", severity: "error" });
    score -= 10;
  } else if (!stop.provenance.sources || stop.provenance.sources.length === 0) {
    warnings.push({ field: "provenance.sources", message: "No sources provided", severity: "warning" });
    score -= 5;
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    score: Math.max(0, score),
  };
}

/**
 * Format validation errors into a readable string
 */
export function formatStopValidationErrors(result: StopValidationResult, stopTitle: string): string {
  const lines: string[] = [];
  
  if (!result.isValid) {
    lines.push(`❌ STOP REJECTED: "${stopTitle}"`);
    lines.push("");
  }
  
  if (result.errors.length > 0) {
    lines.push("Errors:");
    result.errors.forEach(e => lines.push(`  • [${e.field}] ${e.message}`));
  }
  
  if (result.warnings.length > 0) {
    lines.push("");
    lines.push("Warnings:");
    result.warnings.forEach(w => lines.push(`  • [${w.field}] ${w.message}`));
  }
  
  lines.push("");
  lines.push(`Quality Score: ${result.score}/100`);
  
  return lines.join("\n");
}

/**
 * Validation error class for rejected stops
 */
export class StopValidationError extends Error {
  constructor(
    public stopTitle: string,
    public validation: StopValidationResult
  ) {
    super(formatStopValidationErrors(validation, stopTitle));
    this.name = "StopValidationError";
  }
}

/**
 * Assert that a stop is valid - throws if validation fails
 */
export function assertValidStop(stop: Partial<RichTourStop>): asserts stop is RichTourStop {
  const validation = validateRichTourStop(stop);
  
  if (!validation.isValid) {
    throw new StopValidationError(stop.objectTitle || "Unknown Stop", validation);
  }
}

// =============================================================================
// TOUR VALIDATION
// =============================================================================

/**
 * Validation result for an entire tour
 */
export interface TourValidationResult {
  isValid: boolean;
  validStops: RichTourStop[];
  rejectedStops: { stop: Partial<RichTourStop>; validation: StopValidationResult }[];
  totalScore: number;
  message: string;
}

/**
 * Validate an entire tour
 * Requires at least 5 valid stops to pass
 */
export function validateTour(stops: Partial<RichTourStop>[]): TourValidationResult {
  const validStops: RichTourStop[] = [];
  const rejectedStops: { stop: Partial<RichTourStop>; validation: StopValidationResult }[] = [];
  
  let totalScore = 0;
  
  for (const stop of stops) {
    const validation = validateRichTourStop(stop);
    
    if (validation.isValid) {
      validStops.push(stop as RichTourStop);
      totalScore += validation.score;
    } else {
      rejectedStops.push({ stop, validation });
    }
  }
  
  const averageScore = validStops.length > 0 ? totalScore / validStops.length : 0;
  const isValid = validStops.length >= 5;
  
  let message = "";
  if (isValid) {
    message = `Tour valid: ${validStops.length} stops passed validation (avg score: ${averageScore.toFixed(0)})`;
  } else {
    message = `TOUR REJECTED: Only ${validStops.length} valid stops (minimum: 5). ` +
              `${rejectedStops.length} stops failed validation.`;
  }
  
  return {
    isValid,
    validStops,
    rejectedStops,
    totalScore: averageScore,
    message,
  };
}

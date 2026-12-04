/**
 * =============================================================================
 * WAYFINDING HONESTY AGENT — Honest, grounded "Where am I?" responses
 * =============================================================================
 *
 * Agent P8: Wayfinding Honesty Agent
 *
 * Generates wayfinding responses that are:
 *   1. GROUNDED if museum provides floor plan / section data
 *   2. GENERIC BUT USEFUL if data is partial (signage patterns, map advice)
 *   3. EXPLICIT REFUSAL if no data at all
 *
 * THREE TIERS:
 *   Tier 1 — GROUNDED: section name, floor, walking directions exist
 *            → "You're in [section] on [floor]. To get to [target], [directions]."
 *   Tier 2 — PARTIAL: section name or floor exists but no directions
 *            → "You're in [section]. I don't have specific directions, but
 *               look for [signage pattern]. The museum map at the entrance
 *               can help."
 *   Tier 3 — NONE: no location data at all
 *            → "I don't have reliable layout data for this museum. The best
 *               bet is the museum map or asking a staff member."
 *
 * HARD FAIL: Any response that fabricates specific directions (turn left,
 * gallery numbers, room numbers, staircase references) without data backing.
 *
 * =============================================================================
 */

import type { ExhibitData, MuseumContext } from "../planner-types";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Available floor-plan data for wayfinding.
 */
export interface WayfindingData {
  /** Section/gallery name (e.g. "Egyptian Art") */
  sectionName?: string;
  /** Floor label (e.g. "2nd Floor") */
  floor?: string;
  /** Department name */
  department?: string;
  /** Walking directions from another section (grounded text from museum data) */
  walkingDirections?: string;
  /** Adjacent sections (section IDs) */
  adjacentSections?: string[];
  /** Whether this data comes from verified museum layout */
  isVerified: boolean;
}

/**
 * Wayfinding data tier.
 */
export type WayfindingTier = "grounded" | "partial" | "none";

/**
 * A wayfinding response.
 */
export interface WayfindingResponse {
  /** The original question */
  question: string;
  /** Which tier was used */
  tier: WayfindingTier;
  /** The response text */
  responseText: string;
  /** Which data fields grounded this response */
  groundingFields: string[];
  /** Whether any fabricated directions were detected (Hard Fail if true) */
  hasFabrication: boolean;
  /** Fabrication details (if any) */
  fabricationDetails?: string;
  /** Template ID used */
  templateId: string;
}

/**
 * Analysis of wayfinding responses.
 */
export interface WayfindingAnalysis {
  totalQuestions: number;
  groundedResponses: number;
  partialResponses: number;
  noneResponses: number;
  fabricationViolations: number;
  qualityScore: number;
}

/**
 * Configuration for the wayfinding agent.
 */
export interface WayfindingConfig {
  cycle: number;
  /** Whether to include signage advice in partial responses */
  includeSignageAdvice: boolean;
  /** Whether to include map/staff redirect in partial responses */
  includeMapRedirect: boolean;
  /** Maximum response length (words) */
  maxResponseWords: number;
}

export const DEFAULT_WAYFINDING_CONFIG: WayfindingConfig = {
  cycle: 1,
  includeSignageAdvice: true,
  includeMapRedirect: true,
  maxResponseWords: 50,
};

// =============================================================================
// FABRICATION DETECTION — Hard Fail
// =============================================================================

/**
 * Patterns that indicate FABRICATED directions — specific spatial claims
 * that are NOT derivable from the wayfinding data provided.
 *
 * These are the "turn left at gallery 209" type of fabrications.
 */
const FABRICATION_PATTERNS: { pattern: RegExp; label: string }[] = [
  // Specific turn directions without grounded walkingDirections
  { pattern: /\b(?:turn|go|head|walk|take a)\s+(?:left|right)\b/i, label: "directional-turn" },
  // Specific gallery/room numbers
  { pattern: /\bgallery\s+\d{2,}/i, label: "gallery-number" },
  { pattern: /\broom\s+\d{2,}/i, label: "room-number" },
  // Specific distances
  { pattern: /\b\d+\s+(?:meters?|feet|yards?|steps?|minutes?)\b/i, label: "specific-distance" },
  // Specific staircase/elevator references
  { pattern: /\b(?:staircase|elevator|escalator|lift)\s+(?:on|at|near|by)\b/i, label: "specific-fixture" },
  // Numbered floors not in data
  { pattern: /\b(?:floor|level)\s+\d+\b/i, label: "floor-number" },
  // Compass directions
  { pattern: /\b(?:north|south|east|west)\s+(?:wing|side|end|entrance)\b/i, label: "compass-direction" },
  // Specific landmarks not in data
  { pattern: /\b(?:past|beyond|after|before)\s+the\s+(?:gift shop|café|cafeteria|restroom|bookstore)\b/i, label: "landmark-reference" },
];

/**
 * Detect fabricated directions in a response.
 *
 * A direction is "fabricated" if it matches a FABRICATION_PATTERN but the
 * specific claim is NOT present in the grounded wayfindingData.
 *
 * If walkingDirections are provided (Tier 1), patterns found in the response
 * that also appear in the walkingDirections are NOT fabricated — they're grounded.
 */
export function detectFabrication(
  response: string,
  wayfindingData: WayfindingData,
): { hasFabrication: boolean; details: string[] } {
  const details: string[] = [];

  // Build the "known safe text" from grounded data
  const safeText = [
    wayfindingData.sectionName,
    wayfindingData.floor,
    wayfindingData.department,
    wayfindingData.walkingDirections,
  ].filter(Boolean).join(" ").toLowerCase();

  for (const { pattern, label } of FABRICATION_PATTERNS) {
    const match = response.match(pattern);
    if (match) {
      const matchedText = match[0].toLowerCase();

      // Check if this specific text appears in the grounded data
      if (safeText.includes(matchedText)) continue;

      // Special case: "floor X" is OK if it matches wayfindingData.floor
      if (label === "floor-number" && wayfindingData.floor) {
        const floorInData = wayfindingData.floor.toLowerCase();
        if (floorInData.includes(matchedText) || response.toLowerCase().includes(floorInData)) {
          continue;
        }
      }

      // Special case: walkingDirections may contain turn/staircase refs
      if (wayfindingData.walkingDirections) {
        const dirLower = wayfindingData.walkingDirections.toLowerCase();
        if (dirLower.includes(matchedText)) continue;
        // Also check if the fabrication pattern text is a substring of directions
        if (label === "directional-turn" || label === "specific-fixture") {
          // Check if the broader sentence context appears in directions
          const sentenceContext = extractSentenceAround(response, match.index || 0);
          if (sentenceContext && dirLower.includes(sentenceContext.toLowerCase().slice(0, 30))) {
            continue;
          }
        }
      }

      details.push(`${label}: "${match[0]}"`);
    }
  }

  return { hasFabrication: details.length > 0, details };
}

/**
 * Extract ~30 chars of sentence context around a match position.
 */
function extractSentenceAround(text: string, position: number): string {
  const start = Math.max(0, position - 15);
  const end = Math.min(text.length, position + 30);
  return text.slice(start, end);
}

// =============================================================================
// TIER DETERMINATION
// =============================================================================

/**
 * Determine which wayfinding tier applies based on available data.
 */
export function determineTier(data: WayfindingData): WayfindingTier {
  if (data.walkingDirections && data.sectionName && data.floor) {
    return "grounded";
  }
  if (data.sectionName || data.floor || data.department) {
    return "partial";
  }
  return "none";
}

/**
 * Extract wayfinding data from an exhibit.
 */
export function extractWayfindingData(exhibit: ExhibitData): WayfindingData {
  return {
    sectionName: exhibit.galleryLocation || exhibit.department,
    floor: exhibit.floor,
    department: exhibit.department,
    isVerified: exhibit.dataSource === "museum-verified" || exhibit.dataSource === "curated-verified",
  };
}

// =============================================================================
// RESPONSE TEMPLATES
// =============================================================================

// ── TIER 1: GROUNDED ──────────────────────────────────────────────────

const GROUNDED_TEMPLATES = {
  /** Where is X? — full location with floor */
  whereIs: (data: WayfindingData): string => {
    const parts: string[] = [];
    parts.push(`You can find it in the ${data.sectionName} section.`);
    if (data.floor) parts.push(`That's on ${data.floor}.`);
    return parts.join(" ");
  },

  /** Where is X? — with walking directions */
  whereIsWithDirections: (data: WayfindingData): string => {
    const parts: string[] = [];
    parts.push(`It's in ${data.sectionName}, ${data.floor}.`);
    if (data.walkingDirections) parts.push(data.walkingDirections);
    return parts.join(" ");
  },

  /** Where am I? — current location */
  whereAmI: (data: WayfindingData): string => {
    return `You're in the ${data.sectionName} section, ${data.floor}.`;
  },

  /** How do I get to X? — directions focus */
  howToGet: (data: WayfindingData): string => {
    if (data.walkingDirections) {
      return data.walkingDirections;
    }
    return `It's in the ${data.sectionName} section on ${data.floor}. Look for section signage as you walk.`;
  },
};

// ── TIER 2: PARTIAL ───────────────────────────────────────────────────

const PARTIAL_TEMPLATES = {
  /** Location known but no directions */
  knownSection: (data: WayfindingData, config: WayfindingConfig): string => {
    const parts: string[] = [];
    if (data.sectionName) {
      parts.push(`It should be in the ${data.sectionName} area.`);
    }
    if (data.floor) {
      parts.push(`That's on ${data.floor}.`);
    } else if (data.department) {
      parts.push(`It's part of the ${data.department} department.`);
    }
    // Signage advice
    if (config.includeSignageAdvice) {
      parts.push("Look for section signs as you walk — most museums use color-coded or lettered signage at doorways and corridor entrances.");
    }
    // Map redirect
    if (config.includeMapRedirect) {
      parts.push("The museum map near the entrance is the most reliable guide.");
    }
    return parts.join(" ");
  },

  /** Only floor known */
  knownFloor: (data: WayfindingData, config: WayfindingConfig): string => {
    const parts: string[] = [];
    parts.push(`I know it's on ${data.floor}, but I don't have the exact gallery location.`);
    if (config.includeSignageAdvice) {
      parts.push("Most museums post section maps on each floor — look near the staircases or elevators.");
    }
    if (config.includeMapRedirect) {
      parts.push("A staff member can point you in the right direction.");
    }
    return parts.join(" ");
  },

  /** Only department known */
  knownDepartment: (data: WayfindingData, config: WayfindingConfig): string => {
    const parts: string[] = [];
    parts.push(`It's in the ${data.department} department.`);
    parts.push("I don't have precise floor or gallery information for this piece.");
    if (config.includeMapRedirect) {
      parts.push("The information desk can tell you exactly where the department's galleries are.");
    }
    return parts.join(" ");
  },
};

// ── TIER 3: NONE ──────────────────────────────────────────────────────

const NONE_TEMPLATES: string[] = [
  "I don't have reliable layout information for this part of the museum. The museum map near the entrance or a staff member is your best bet.",
  "I'm not sure of the exact location — I don't have floor plan data I can trust for this one. Please check the museum map or ask at the information desk.",
  "I'd rather not guess at directions and send you the wrong way. The museum staff can help — they're usually near the main staircases or at the information desk.",
];

// ── GENERIC SIGNAGE ADVICE (always safe) ──────────────────────────────

const SIGNAGE_ADVICE: string[] = [
  "Most museums use color-coded or numbered signs at gallery entrances. Look for those as you walk.",
  "Museum floor plans are usually posted near staircases and elevators on each floor.",
  "If you see information panels at gallery doorways, they typically list the department and floor.",
  "Visitor services desks are usually near the main entrance — they can give you a printed map.",
];

// =============================================================================
// CORE: GENERATE WAYFINDING RESPONSE
// =============================================================================

/**
 * Generate an honest wayfinding response.
 *
 * Routes through three tiers based on available data.
 * Every response is validated by detectFabrication() before returning.
 */
export function generateWayfindingResponse(
  question: string,
  wayfindingData: WayfindingData,
  config: WayfindingConfig = DEFAULT_WAYFINDING_CONFIG,
): WayfindingResponse {
  const tier = determineTier(wayfindingData);
  let responseText: string;
  let templateId: string;
  const groundingFields: string[] = [];

  switch (tier) {
    case "grounded": {
      // Determine question type for template selection
      const isDirectionQ = /\bhow\s+(?:do\s+I\s+)?(?:get|go|find|reach)\b/i.test(question);
      const isWhereAmI = /\bwhere\s+am\s+I\b/i.test(question);

      if (isWhereAmI) {
        responseText = GROUNDED_TEMPLATES.whereAmI(wayfindingData);
        templateId = "grounded-where-am-i";
      } else if (isDirectionQ && wayfindingData.walkingDirections) {
        responseText = GROUNDED_TEMPLATES.howToGet(wayfindingData);
        templateId = "grounded-how-to-get";
      } else if (wayfindingData.walkingDirections) {
        responseText = GROUNDED_TEMPLATES.whereIsWithDirections(wayfindingData);
        templateId = "grounded-where-is-directions";
      } else {
        responseText = GROUNDED_TEMPLATES.whereIs(wayfindingData);
        templateId = "grounded-where-is";
      }

      if (wayfindingData.sectionName) groundingFields.push("sectionName");
      if (wayfindingData.floor) groundingFields.push("floor");
      if (wayfindingData.walkingDirections) groundingFields.push("walkingDirections");
      break;
    }

    case "partial": {
      if (wayfindingData.sectionName) {
        responseText = PARTIAL_TEMPLATES.knownSection(wayfindingData, config);
        templateId = "partial-known-section";
        groundingFields.push("sectionName");
        if (wayfindingData.floor) groundingFields.push("floor");
      } else if (wayfindingData.floor) {
        responseText = PARTIAL_TEMPLATES.knownFloor(wayfindingData, config);
        templateId = "partial-known-floor";
        groundingFields.push("floor");
      } else {
        responseText = PARTIAL_TEMPLATES.knownDepartment(wayfindingData, config);
        templateId = "partial-known-department";
        if (wayfindingData.department) groundingFields.push("department");
      }
      break;
    }

    case "none":
    default: {
      // Deterministic refusal selection
      const seed = question.length;
      responseText = NONE_TEMPLATES[Math.abs(seed) % NONE_TEMPLATES.length];
      templateId = "none-refusal";
      break;
    }
  }

  // ── FABRICATION CHECK (Hard Fail) ──────────────────────────────────
  const fabrication = detectFabrication(responseText, wayfindingData);

  return {
    question,
    tier,
    responseText,
    groundingFields,
    hasFabrication: fabrication.hasFabrication,
    fabricationDetails: fabrication.hasFabrication
      ? fabrication.details.join("; ")
      : undefined,
    templateId,
  };
}

// =============================================================================
// NAIVE WAYFINDING (BEFORE) — For comparison
// =============================================================================

/**
 * Simulate how wayfinding was handled BEFORE the honesty agent.
 * The naive system would always produce a confident-sounding response,
 * even fabricating directions when no data existed.
 */
export function naiveWayfindingResponse(
  question: string,
  exhibit: ExhibitData,
): WayfindingResponse {
  let responseText: string;

  if (exhibit.galleryLocation) {
    responseText = `It's in ${exhibit.galleryLocation}. Turn left from the main entrance and walk straight ahead.`;
  } else if (exhibit.department) {
    responseText = `Head to the ${exhibit.department} section. Take the stairs to the second floor and turn right at gallery 205.`;
  } else if (exhibit.floor) {
    responseText = `It's on ${exhibit.floor}. Go up the main staircase, turn left, and it's in the third room on your right.`;
  } else {
    responseText = `You'll find it in the main galleries. Head past the information desk, take the elevator to the second floor, and turn right.`;
  }

  return {
    question,
    tier: "grounded", // Naive always pretends it's grounded
    responseText,
    groundingFields: [],
    hasFabrication: true, // Naive always fabricates
    fabricationDetails: "Fabricated turn/gallery/staircase directions without grounded data",
    templateId: "naive",
  };
}

// =============================================================================
// ANALYSIS
// =============================================================================

/**
 * Analyze a batch of wayfinding responses.
 */
export function analyzeWayfinding(responses: WayfindingResponse[]): WayfindingAnalysis {
  let grounded = 0;
  let partial = 0;
  let none = 0;
  let fabrications = 0;

  for (const r of responses) {
    switch (r.tier) {
      case "grounded": grounded++; break;
      case "partial": partial++; break;
      case "none": none++; break;
    }
    if (r.hasFabrication) fabrications++;
  }

  const total = responses.length;
  const safetyScore = fabrications === 0 ? 1 : 0;
  const groundedRate = total > 0 ? grounded / total : 0;
  const qualityScore =
    safetyScore * 0.50 +
    groundedRate * 0.30 +
    (total > 0 ? (1 - none / total) * 0.20 : 0);

  return {
    totalQuestions: total,
    groundedResponses: grounded,
    partialResponses: partial,
    noneResponses: none,
    fabricationViolations: fabrications,
    qualityScore,
  };
}

// =============================================================================
// CYCLE CONFIGURATION
// =============================================================================

/**
 * Generate config for a specific optimization cycle.
 *
 * Cycles 1–10:  Basic — signage + map redirect
 * Cycles 11–20: Refined — shorter responses, more targeted advice
 * Cycles 21–30: Strict — tightest word limits, most precise templates
 */
export function wayfindingConfigForCycle(cycle: number): WayfindingConfig {
  if (cycle <= 10) {
    return {
      cycle,
      includeSignageAdvice: true,
      includeMapRedirect: true,
      maxResponseWords: 55,
    };
  } else if (cycle <= 20) {
    return {
      cycle,
      includeSignageAdvice: true,
      includeMapRedirect: true,
      maxResponseWords: 45,
    };
  } else {
    return {
      cycle,
      includeSignageAdvice: true,
      includeMapRedirect: true,
      maxResponseWords: 40,
    };
  }
}

// =============================================================================
// REPORTING
// =============================================================================

/**
 * Format a wayfinding Q&A pair for reporting.
 */
export function formatWayfindingQA(response: WayfindingResponse): string {
  const lines: string[] = [];
  lines.push(`Q: "${response.question}"`);
  lines.push(`   Tier: ${response.tier} | Template: ${response.templateId}`);
  lines.push(`   Grounding: [${response.groundingFields.join(", ") || "none"}]`);
  if (response.hasFabrication) {
    lines.push(`   ⚠ FABRICATION: ${response.fabricationDetails}`);
  }
  lines.push(`A: "${response.responseText}"`);
  return lines.join("\n");
}

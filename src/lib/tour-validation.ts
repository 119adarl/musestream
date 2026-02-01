/**
 * Tour Validation System
 * STRICT enforcement of meaningful, narrative-driven tours
 * Rejects shallow, placeholder, or thematically empty content
 */

import type { Language } from "./i18n/languages";

/**
 * Required tour themes - every tour must have one
 */
export const REQUIRED_THEMES = [
  "power",           // Authority, empire, control, resistance
  "identity",        // Self, culture, belonging, otherness
  "innovation",      // Progress, technology, breaking rules
  "belief",          // Faith, spirituality, ritual, sacred
  "transformation",  // Change, metamorphosis, becoming
  "beauty",          // Aesthetics, sublime, pleasure
  "mortality",       // Death, legacy, time, memory
  "nature",          // Environment, animals, landscape
  "love",            // Desire, devotion, passion, loss
  "conflict",        // War, struggle, tension, resolution
  "freedom",         // Liberation, constraint, choice
  "truth",           // Reality, illusion, deception, knowledge
] as const;

export type TourTheme = typeof REQUIRED_THEMES[number];

/**
 * Narrative position within the tour arc
 */
export type NarrativePosition = 
  | "opening"       // Sets the stage, introduces theme
  | "rising"        // Builds tension, adds complexity
  | "turning"       // Major shift or revelation
  | "climax"        // Peak moment, most significant piece
  | "falling"       // Resolution begins, reflection
  | "closing";      // Conclusion, takeaway, synthesis

/**
 * Stop validation result
 */
export interface StopValidation {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  score: number; // 0-100
}

/**
 * Tour validation result
 */
export interface TourValidation {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  score: number; // 0-100
  theme: TourTheme | null;
  hasNarrativeArc: boolean;
  stopValidations: StopValidation[];
}

/**
 * Validated stop with required narrative properties
 */
export interface ValidatedStop {
  id: string;
  title: string;
  /** Why this stop matters to the theme */
  thematicPurpose: string;
  /** Position in narrative arc */
  narrativePosition: NarrativePosition;
  /** What came before (narrative connection) */
  connectionToPrevious?: string;
  /** What comes after (narrative connection) */
  connectionToNext?: string;
  /** The core insight or question this stop raises */
  coreInsight: string;
  /** Rich spoken content - must be substantial */
  spokenContent: {
    arrival: string;
    observation: string;
    context: string;
    reflection: string;
    transition?: string;
  };
  /** Minimum word count for spoken content */
  wordCount: number;
}

/**
 * Validated tour structure
 */
export interface ValidatedTour {
  theme: TourTheme;
  themeStatement: string;
  narrativeArc: {
    opening: string;
    tension: string;
    climax: string;
    resolution: string;
  };
  stops: ValidatedStop[];
  closingReflection: string;
}

/**
 * SHALLOW CONTENT PATTERNS - These MUST be rejected
 */
const SHALLOW_PATTERNS = [
  // Empty references
  /^look at this/i,
  /^look here/i,
  /^here we have/i,
  /^this is a?n? (painting|sculpture|artwork)/i,
  /^this piece shows/i,
  /^now we see/i,
  /^next up/i,
  /^moving on/i,
  
  // Gallery number without context
  /^in gallery \d+/i,
  /^room \d+ contains/i,
  /^this is located in/i,
  
  // Generic descriptions
  /created by the artist/i,
  /made during this period/i,
  /typical of the era/i,
  /representative of/i,
  /example of.*style/i,
  
  // Placeholder language
  /interesting (painting|work|piece)/i,
  /beautiful (example|work)/i,
  /famous for being/i,
  /well-known/i,
  /notable work/i,
];

/**
 * REQUIRED CONTENT PATTERNS - Tour must include these
 */
const REQUIRED_PATTERNS = {
  thematicConnection: [
    /because|since|therefore|thus|reveals|suggests|questions|challenges/i,
    /speaks to|connects to|reflects|embodies|represents|symbolizes/i,
    /tension between|contrast with|in response to|inspired by/i,
  ],
  emotionalResonance: [
    /feel|feeling|emotion|moved|struck|wonder|awe|unsettling/i,
    /powerful|haunting|tender|fierce|gentle|profound/i,
  ],
  specificDetail: [
    /notice|observe|see how|look at the way|pay attention to/i,
    /the (light|color|texture|gesture|expression|composition)/i,
  ],
  question: [
    /\?/,
    /what if|imagine|consider|think about|wonder/i,
  ],
};

/**
 * Minimum requirements
 */
const MINIMUM_REQUIREMENTS = {
  stopsCount: 5,
  wordsPerStop: 150,
  thematicStopsPercentage: 80, // 80% of stops must serve theme
  narrativePositionsCovered: 4, // Must cover at least 4 of 6 positions
};

/**
 * Check if content matches shallow patterns
 */
function containsShallowContent(text: string): string[] {
  const matches: string[] = [];
  
  for (const pattern of SHALLOW_PATTERNS) {
    if (pattern.test(text)) {
      matches.push(`Shallow pattern detected: "${text.match(pattern)?.[0]}"`);
    }
  }
  
  return matches;
}

/**
 * Check if content meets required patterns
 */
function checkRequiredPatterns(text: string): { met: string[]; missing: string[] } {
  const met: string[] = [];
  const missing: string[] = [];
  
  for (const [category, patterns] of Object.entries(REQUIRED_PATTERNS)) {
    const hasPattern = patterns.some(p => p.test(text));
    if (hasPattern) {
      met.push(category);
    } else {
      missing.push(category);
    }
  }
  
  return { met, missing };
}

/**
 * Count words in text
 */
function countWords(text: string): number {
  return text.split(/\s+/).filter(w => w.length > 0).length;
}

/**
 * Validate a single stop
 */
export function validateStop(stop: Partial<ValidatedStop>): StopValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  let score = 100;
  
  // Check required fields
  if (!stop.title) {
    errors.push("Missing stop title");
    score -= 20;
  }
  
  if (!stop.thematicPurpose) {
    errors.push("Missing thematic purpose - stop must serve the theme");
    score -= 25;
  }
  
  if (!stop.narrativePosition) {
    errors.push("Missing narrative position - stop must have arc position");
    score -= 15;
  }
  
  if (!stop.coreInsight) {
    errors.push("Missing core insight - what does this stop teach us?");
    score -= 20;
  }
  
  // Check spoken content
  if (!stop.spokenContent) {
    errors.push("Missing spoken content");
    score -= 30;
  } else {
    const allContent = [
      stop.spokenContent.arrival || "",
      stop.spokenContent.observation || "",
      stop.spokenContent.context || "",
      stop.spokenContent.reflection || "",
    ].join(" ");
    
    // Check for shallow content
    const shallowMatches = containsShallowContent(allContent);
    if (shallowMatches.length > 0) {
      errors.push(...shallowMatches.map(m => `REJECTED: ${m}`));
      score -= shallowMatches.length * 10;
    }
    
    // Check for required patterns
    const patterns = checkRequiredPatterns(allContent);
    if (patterns.missing.length > 0) {
      warnings.push(`Missing content elements: ${patterns.missing.join(", ")}`);
      score -= patterns.missing.length * 5;
    }
    
    // Check word count
    const wordCount = countWords(allContent);
    if (wordCount < MINIMUM_REQUIREMENTS.wordsPerStop) {
      errors.push(`Insufficient content: ${wordCount} words (minimum: ${MINIMUM_REQUIREMENTS.wordsPerStop})`);
      score -= 15;
    }
    
    // Check individual sections
    if (!stop.spokenContent.observation || countWords(stop.spokenContent.observation) < 20) {
      warnings.push("Observation section too brief");
      score -= 5;
    }
    
    if (!stop.spokenContent.context || countWords(stop.spokenContent.context) < 30) {
      warnings.push("Context section too brief");
      score -= 5;
    }
    
    if (!stop.spokenContent.reflection || countWords(stop.spokenContent.reflection) < 15) {
      warnings.push("Reflection section missing or too brief");
      score -= 5;
    }
  }
  
  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    score: Math.max(0, score),
  };
}

/**
 * Validate entire tour structure
 */
export function validateTour(tour: Partial<ValidatedTour>): TourValidation {
  const errors: string[] = [];
  const warnings: string[] = [];
  let score = 100;
  const stopValidations: StopValidation[] = [];
  
  // Check theme
  if (!tour.theme) {
    errors.push("REJECTED: Tour must have a theme");
    score -= 30;
  } else if (!REQUIRED_THEMES.includes(tour.theme)) {
    errors.push(`REJECTED: Invalid theme "${tour.theme}". Must be one of: ${REQUIRED_THEMES.join(", ")}`);
    score -= 30;
  }
  
  // Check theme statement
  if (!tour.themeStatement || countWords(tour.themeStatement) < 15) {
    errors.push("REJECTED: Tour must have a substantive theme statement (min 15 words)");
    score -= 15;
  }
  
  // Check narrative arc
  if (!tour.narrativeArc) {
    errors.push("REJECTED: Tour must have a narrative arc");
    score -= 25;
  } else {
    if (!tour.narrativeArc.opening) {
      errors.push("Missing narrative opening");
      score -= 5;
    }
    if (!tour.narrativeArc.tension) {
      errors.push("Missing narrative tension");
      score -= 5;
    }
    if (!tour.narrativeArc.climax) {
      errors.push("Missing narrative climax");
      score -= 10;
    }
    if (!tour.narrativeArc.resolution) {
      errors.push("Missing narrative resolution");
      score -= 5;
    }
  }
  
  // Check stops
  if (!tour.stops || tour.stops.length < MINIMUM_REQUIREMENTS.stopsCount) {
    errors.push(`REJECTED: Tour must have at least ${MINIMUM_REQUIREMENTS.stopsCount} stops`);
    score -= 20;
  } else {
    // Validate each stop
    for (const stop of tour.stops) {
      const stopValidation = validateStop(stop);
      stopValidations.push(stopValidation);
      
      if (!stopValidation.isValid) {
        score -= 5;
      }
    }
    
    // Check narrative positions coverage
    const positions = new Set(tour.stops.map(s => s.narrativePosition));
    if (positions.size < MINIMUM_REQUIREMENTS.narrativePositionsCovered) {
      errors.push(`REJECTED: Tour must cover at least ${MINIMUM_REQUIREMENTS.narrativePositionsCovered} narrative positions`);
      score -= 15;
    }
    
    // Check thematic coherence
    const thematicStops = tour.stops.filter(s => s.thematicPurpose && s.thematicPurpose.length > 10);
    const thematicPercentage = (thematicStops.length / tour.stops.length) * 100;
    if (thematicPercentage < MINIMUM_REQUIREMENTS.thematicStopsPercentage) {
      errors.push(`REJECTED: Only ${thematicPercentage.toFixed(0)}% of stops serve the theme (minimum: ${MINIMUM_REQUIREMENTS.thematicStopsPercentage}%)`);
      score -= 20;
    }
    
    // Check narrative connections
    const hasConnections = tour.stops.filter((s, i) => 
      i > 0 && s.connectionToPrevious && s.connectionToPrevious.length > 10
    );
    if (hasConnections.length < tour.stops.length * 0.5) {
      warnings.push("Less than 50% of stops have narrative connections to previous stops");
      score -= 10;
    }
  }
  
  // Check closing
  if (!tour.closingReflection || countWords(tour.closingReflection) < 30) {
    errors.push("Missing or insufficient closing reflection");
    score -= 10;
  }
  
  // Calculate overall validity
  const invalidStops = stopValidations.filter(v => !v.isValid);
  const hasNarrativeArc = tour.narrativeArc && 
    tour.narrativeArc.opening && 
    tour.narrativeArc.tension && 
    tour.narrativeArc.climax && 
    tour.narrativeArc.resolution;
  
  return {
    isValid: errors.filter(e => e.startsWith("REJECTED")).length === 0 && invalidStops.length === 0,
    errors,
    warnings,
    score: Math.max(0, score),
    theme: tour.theme || null,
    hasNarrativeArc: !!hasNarrativeArc,
    stopValidations,
  };
}

/**
 * Generate validation error message
 */
export function formatValidationErrors(validation: TourValidation): string {
  const lines: string[] = [];
  
  if (!validation.isValid) {
    lines.push("❌ TOUR GENERATION FAILED - Does not meet quality standards");
    lines.push("");
  }
  
  if (validation.errors.length > 0) {
    lines.push("Errors:");
    validation.errors.forEach(e => lines.push(`  • ${e}`));
  }
  
  if (validation.warnings.length > 0) {
    lines.push("");
    lines.push("Warnings:");
    validation.warnings.forEach(w => lines.push(`  • ${w}`));
  }
  
  lines.push("");
  lines.push(`Quality Score: ${validation.score}/100`);
  lines.push(`Theme: ${validation.theme || "MISSING"}`);
  lines.push(`Narrative Arc: ${validation.hasNarrativeArc ? "✓" : "✗"}`);
  
  return lines.join("\n");
}

/**
 * Create a tour validation error
 */
export class TourValidationError extends Error {
  constructor(
    public validation: TourValidation,
    message?: string
  ) {
    super(message || formatValidationErrors(validation));
    this.name = "TourValidationError";
  }
}

/**
 * Assert tour is valid - throws if not
 */
export function assertValidTour(tour: Partial<ValidatedTour>): asserts tour is ValidatedTour {
  const validation = validateTour(tour);
  
  if (!validation.isValid) {
    throw new TourValidationError(validation);
  }
}

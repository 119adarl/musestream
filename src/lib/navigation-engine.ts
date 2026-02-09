/**
 * =============================================================================
 * NAVIGATION ENGINE
 * =============================================================================
 *
 * Provides step-by-step spoken guidance between tour stops. Breaks a single
 * walkingDirection string into structured navigation steps with:
 *   - Turn-by-turn instructions
 *   - Floor change detection (stairs, elevators)
 *   - Landmark callouts
 *   - Estimated walking time
 *   - Abstract floor plan position data
 *
 * Design principles:
 *   - When museum has rich walking data → detailed step-by-step
 *   - When data is sparse → graceful text-only fallback
 *   - Never relies on a real map — works with abstract spatial models
 *   - Every direction is speakable
 * =============================================================================
 */

import type { Language } from "./i18n/languages";
import type { MuseumSection, MuseumInfo } from "./museum-data";

// =============================================================================
// TYPES
// =============================================================================

/**
 * A single navigation step (one micro-instruction within a transition).
 */
export interface NavigationStep {
  /** Step number (1-indexed) */
  order: number;
  /** The spoken instruction for this step */
  instruction: string;
  /** Type of step — affects icon and visual display */
  type: "start" | "walk" | "turn" | "stairs" | "elevator" | "landmark" | "arrive";
  /** Direction hint for arrow rendering */
  direction?: "left" | "right" | "straight" | "up" | "down" | "u-turn";
  /** Optional floor label (e.g. "2nd Floor") */
  floor?: string;
  /** Optional landmark name the visitor should look for */
  landmark?: string;
  /** Estimated seconds for this step */
  estimatedSeconds?: number;
}

/**
 * A complete navigation sequence between two stops.
 */
export interface NavigationSequence {
  /** Source stop title */
  fromTitle: string;
  /** Source section hint */
  fromSection: string;
  /** Destination stop title */
  toTitle: string;
  /** Destination section hint */
  toSection: string;
  /** Whether this transition crosses floors */
  crossesFloors: boolean;
  /** Source floor label */
  fromFloor: string;
  /** Destination floor label */
  toFloor: string;
  /** Ordered navigation steps */
  steps: NavigationStep[];
  /** Total estimated walking time in seconds */
  totalSeconds: number;
  /** The full spoken direction (all steps joined naturally) */
  spokenSummary: string;
  /** Pass-by narration to say while walking (if available) */
  passBy?: string;
}

/**
 * Abstract position on a floor plan.
 * Uses a normalized coordinate system (0-1) where (0,0) is top-left.
 * These are rough estimates for visual rendering — not GPS coordinates.
 */
export interface FloorPlanPosition {
  /** Section ID */
  sectionId: string;
  /** Section name */
  sectionName: string;
  /** Floor label */
  floor: string;
  /** Normalized X position (0=left, 1=right) */
  x: number;
  /** Normalized Y position (0=top, 1=bottom) */
  y: number;
  /** Whether this section is the current position */
  isCurrent: boolean;
  /** Whether this section is the destination */
  isDestination: boolean;
  /** Whether this section is part of the tour path */
  isOnPath: boolean;
}

/**
 * Floor plan data for a single floor.
 */
export interface FloorPlan {
  /** Floor label (e.g. "1st Floor") */
  floor: string;
  /** All section positions on this floor */
  positions: FloorPlanPosition[];
  /** Whether the current stop is on this floor */
  hasCurrentStop: boolean;
  /** Whether the destination is on this floor */
  hasDestination: boolean;
}

/**
 * Complete navigation context for the UI.
 */
export interface NavigationContext {
  /** The navigation sequence (step-by-step directions) */
  sequence: NavigationSequence;
  /** Floor plan data (one entry per floor involved) */
  floorPlans: FloorPlan[];
  /** Whether floor plan data is available */
  hasFloorPlan: boolean;
  /** Current step the visitor is on (updates as they progress) */
  currentStepIndex: number;
}

// =============================================================================
// DIRECTION PARSING
// =============================================================================

/** Keywords that indicate a left turn */
const LEFT_KEYWORDS = ["left", "izquierda", "שמאל", "gauche"];
/** Keywords that indicate a right turn */
const RIGHT_KEYWORDS = ["right", "derecha", "ימין", "droite"];
/** Keywords that indicate going straight */
const STRAIGHT_KEYWORDS = ["straight", "ahead", "continue", "recto", "adelante", "ישר", "קדימה", "tout droit"];
/** Keywords that indicate stairs/floor change */
const STAIRS_KEYWORDS = ["stair", "stairs", "staircase", "escalera", "מדרגות", "escalier", "floor", "level", "piso", "קומה", "étage"];
/** Keywords that indicate an elevator */
const ELEVATOR_KEYWORDS = ["elevator", "lift", "ascensor", "מעלית", "ascenseur"];
/** Keywords that indicate a landmark */
const LANDMARK_KEYWORDS = ["past", "through", "archway", "corridor", "gallery", "hall", "door", "entrance", "window", "courtyard", "room"];

/**
 * Parse a walking direction string into structured navigation steps.
 * Works with any language — keyword detection covers EN/ES/HE/FR.
 */
export function parseNavigationSteps(
  direction: string,
  fromFloor: string,
  toFloor: string,
  language: Language = "en",
): NavigationStep[] {
  if (!direction || !direction.trim()) return [];

  const steps: NavigationStep[] = [];
  const lower = direction.toLowerCase();

  // Split on natural sentence boundaries
  const sentences = direction
    .split(/[.!]/)
    .map(s => s.trim())
    .filter(s => s.length > 5);

  if (sentences.length === 0) {
    // Single instruction — can't break down further
    steps.push({
      order: 1,
      instruction: direction,
      type: "walk",
      direction: detectDirection(lower),
      estimatedSeconds: 20,
    });
    return steps;
  }

  let stepOrder = 1;

  // First sentence is always a "start" step
  steps.push({
    order: stepOrder++,
    instruction: sentences[0] + ".",
    type: "start",
    direction: detectDirection(sentences[0].toLowerCase()),
    floor: fromFloor,
    landmark: extractLandmark(sentences[0]),
    estimatedSeconds: 5,
  });

  // Process remaining sentences
  for (let i = 1; i < sentences.length; i++) {
    const sentence = sentences[i];
    const sentLower = sentence.toLowerCase();
    const step: NavigationStep = {
      order: stepOrder++,
      instruction: sentence + ".",
      type: "walk",
      estimatedSeconds: 15,
    };

    // Detect step type from keywords
    if (ELEVATOR_KEYWORDS.some(k => sentLower.includes(k))) {
      step.type = "elevator";
      step.direction = fromFloor !== toFloor ? "up" : undefined;
      step.floor = toFloor;
      step.estimatedSeconds = 30;
    } else if (STAIRS_KEYWORDS.some(k => sentLower.includes(k))) {
      step.type = "stairs";
      step.direction = detectVerticalDirection(fromFloor, toFloor);
      step.floor = toFloor;
      step.estimatedSeconds = 25;
    } else if (i === sentences.length - 1) {
      // Last sentence is arrival
      step.type = "arrive";
      step.floor = toFloor;
      step.estimatedSeconds = 5;
    } else {
      step.direction = detectDirection(sentLower);
      step.landmark = extractLandmark(sentence);
      if (step.landmark) step.type = "landmark";
      if (LEFT_KEYWORDS.some(k => sentLower.includes(k)) ||
          RIGHT_KEYWORDS.some(k => sentLower.includes(k))) {
        step.type = "turn";
      }
    }

    steps.push(step);
  }

  // If no arrival step was added, add one
  if (steps.length > 0 && steps[steps.length - 1].type !== "arrive") {
    steps[steps.length - 1].type = "arrive";
  }

  return steps;
}

/**
 * Detect direction from text.
 */
function detectDirection(text: string): NavigationStep["direction"] {
  if (LEFT_KEYWORDS.some(k => text.includes(k))) return "left";
  if (RIGHT_KEYWORDS.some(k => text.includes(k))) return "right";
  if (STRAIGHT_KEYWORDS.some(k => text.includes(k))) return "straight";
  return undefined;
}

/**
 * Detect vertical direction from floor labels.
 */
function detectVerticalDirection(from: string, to: string): "up" | "down" | undefined {
  const fromNum = extractFloorNumber(from);
  const toNum = extractFloorNumber(to);
  if (fromNum === null || toNum === null) return undefined;
  return toNum > fromNum ? "up" : toNum < fromNum ? "down" : undefined;
}

/**
 * Extract floor number from a floor label.
 */
function extractFloorNumber(floor: string): number | null {
  const match = floor.match(/(\d+)/);
  if (match) return parseInt(match[1], 10);
  if (/ground|lobby|entrada|כניסה|rez/i.test(floor)) return 0;
  if (/basement|sótano|מרתף|sous-sol/i.test(floor)) return -1;
  return null;
}

/**
 * Extract a landmark name from a sentence.
 */
function extractLandmark(sentence: string): string | undefined {
  // Look for "past the X", "through the X", "via the X" patterns
  const patterns = [
    /(?:past|through|via|into|toward|towards|near)\s+(?:the\s+)?(.{5,40}?)(?:\s*[,.\-—]|$)/i,
    /(?:pasando|por|hacia|cerca de)\s+(?:el|la|los|las)?\s*(.{5,40}?)(?:\s*[,.\-—]|$)/i,
    /(?:דרך|ליד|לעבר|מעבר ל)\s*(.{5,40}?)(?:\s*[,.\-—]|$)/i,
  ];
  for (const pattern of patterns) {
    const match = sentence.match(pattern);
    if (match) return match[1].trim();
  }
  return undefined;
}

// =============================================================================
// FLOOR PLAN LAYOUT
// =============================================================================

/**
 * Known section positions for museums with floor plan data.
 * Uses normalized coordinates (0-1).
 * These are abstract spatial positions for visualization — not real coordinates.
 */
const MUSEUM_LAYOUTS: Record<string, Record<string, { x: number; y: number }>> = {
  met: {
    "entrance":            { x: 0.5,  y: 0.9  },
    "egyptian":            { x: 0.2,  y: 0.7  },
    "american":            { x: 0.8,  y: 0.7  },
    "european-paintings":  { x: 0.3,  y: 0.4  },
    "impressionist":       { x: 0.7,  y: 0.4  },
    "modern":              { x: 0.5,  y: 0.2  },
    "medieval":            { x: 0.15, y: 0.3  },
    "asian":               { x: 0.85, y: 0.2  },
  },
  louvre: {
    "entrance":            { x: 0.5,  y: 0.9  },
    "sully-antiquities":   { x: 0.3,  y: 0.7  },
    "denon-italian":       { x: 0.7,  y: 0.6  },
    "denon-french-large":  { x: 0.7,  y: 0.4  },
    "sully-french":        { x: 0.3,  y: 0.4  },
    "richelieu-northern":  { x: 0.5,  y: 0.2  },
    "denon-sculpture":     { x: 0.8,  y: 0.8  },
  },
};

/**
 * Build floor plan data for a navigation transition.
 * Returns abstract positions for all sections on involved floors.
 * If no layout data exists, returns empty (UI falls back to text-only).
 */
export function buildFloorPlans(
  museum: MuseumInfo,
  currentSectionId: string,
  destSectionId: string,
  tourSectionIds: string[],
): FloorPlan[] {
  const layout = MUSEUM_LAYOUTS[museum.id];

  // Find the sections involved
  const currentSection = museum.sections.find(s => s.id === currentSectionId);
  const destSection = museum.sections.find(s => s.id === destSectionId);
  if (!currentSection || !destSection) return [];

  // Determine floors involved
  const floors = new Set<string>();
  floors.add(currentSection.floor);
  floors.add(destSection.floor);

  const floorPlans: FloorPlan[] = [];

  for (const floor of floors) {
    const sectionsOnFloor = museum.sections.filter(s => s.floor === floor);
    const positions: FloorPlanPosition[] = sectionsOnFloor.map(s => {
      // Use known layout positions or auto-generate from walking order
      const knownPos = layout?.[s.id];
      const pos = knownPos || autoPosition(s, sectionsOnFloor);

      return {
        sectionId: s.id,
        sectionName: s.name,
        floor: s.floor,
        x: pos.x,
        y: pos.y,
        isCurrent: s.id === currentSectionId,
        isDestination: s.id === destSectionId,
        isOnPath: tourSectionIds.includes(s.id),
      };
    });

    floorPlans.push({
      floor,
      positions,
      hasCurrentStop: currentSection.floor === floor,
      hasDestination: destSection.floor === floor,
    });
  }

  return floorPlans;
}

/**
 * Auto-generate a position for a section based on walking order.
 * Used when no explicit layout data exists.
 */
function autoPosition(
  section: MuseumSection,
  allOnFloor: MuseumSection[],
): { x: number; y: number } {
  const sorted = [...allOnFloor].sort((a, b) => a.walkingOrder - b.walkingOrder);
  const idx = sorted.findIndex(s => s.id === section.id);
  const count = sorted.length;

  if (count <= 1) return { x: 0.5, y: 0.5 };

  // Distribute in a zigzag pattern
  const row = Math.floor(idx / 3);
  const col = idx % 3;
  return {
    x: 0.15 + col * 0.35,
    y: 0.85 - row * 0.25,
  };
}

// =============================================================================
// NAVIGATION CONTEXT BUILDER
// =============================================================================

/**
 * Build a complete navigation context for the transition between two stops.
 * This is the main function the UI calls.
 *
 * @param museum - Museum data (or null if unavailable)
 * @param currentStop - The stop the visitor is leaving
 * @param nextStop - The stop the visitor is walking toward
 * @param walkingDirection - The raw walking direction text
 * @param passBy - Optional pass-by narration for this transition
 * @param tourSectionIds - All section IDs on the tour path (for mini-map highlighting)
 * @param language - Language for generated content
 */
export function buildNavigationContext(options: {
  museum: MuseumInfo | null;
  fromTitle: string;
  fromSection: string;
  fromSectionId?: string;
  toTitle: string;
  toSection: string;
  toSectionId?: string;
  walkingDirection: string;
  passBy?: string;
  tourSectionIds?: string[];
  language?: Language;
}): NavigationContext {
  const {
    museum,
    fromTitle,
    fromSection,
    fromSectionId,
    toTitle,
    toSection,
    toSectionId,
    walkingDirection,
    passBy,
    tourSectionIds = [],
    language = "en",
  } = options;

  // Determine floors
  const fromFloor = extractFloorFromHint(fromSection);
  const toFloor = extractFloorFromHint(toSection);
  const crossesFloors = fromFloor !== toFloor;

  // Parse steps
  const steps = parseNavigationSteps(walkingDirection, fromFloor, toFloor, language);

  // Calculate total time
  const totalSeconds = steps.reduce((sum, s) => sum + (s.estimatedSeconds || 10), 0);

  // Build spoken summary
  const spokenSummary = buildSpokenSummary(steps, crossesFloors, fromFloor, toFloor, toTitle, language);

  const sequence: NavigationSequence = {
    fromTitle,
    fromSection,
    toTitle,
    toSection,
    crossesFloors,
    fromFloor,
    toFloor,
    steps,
    totalSeconds,
    spokenSummary,
    passBy,
  };

  // Build floor plans (only if we have museum data and section IDs)
  let floorPlans: FloorPlan[] = [];
  let hasFloorPlan = false;
  if (museum && fromSectionId && toSectionId) {
    floorPlans = buildFloorPlans(museum, fromSectionId, toSectionId, tourSectionIds);
    hasFloorPlan = floorPlans.some(fp => fp.positions.length > 0);
  }

  return {
    sequence,
    floorPlans,
    hasFloorPlan,
    currentStepIndex: 0,
  };
}

/**
 * Extract floor label from a section hint string.
 * e.g. "Egyptian Art • 1st Floor" → "1st Floor"
 */
function extractFloorFromHint(hint: string): string {
  const parts = hint.split("•").map(s => s.trim());
  // The floor is usually the part with "Floor", "Level", "Piso", "קומה", "Étage"
  const floorPart = parts.find(p => /floor|level|piso|קומה|étage/i.test(p));
  return floorPart || parts[parts.length - 1] || "Ground Floor";
}

/**
 * Build a natural spoken summary from navigation steps.
 */
function buildSpokenSummary(
  steps: NavigationStep[],
  crossesFloors: boolean,
  fromFloor: string,
  toFloor: string,
  toTitle: string,
  language: Language,
): string {
  if (steps.length === 0) {
    const templates: Record<Language, string> = {
      en: `We're heading to ${toTitle} now.`,
      es: `Nos dirigimos a ${toTitle} ahora.`,
      he: `אנחנו נעים עכשיו לעבר ${toTitle}.`,
    };
    return templates[language];
  }

  const parts = steps.map(s => s.instruction);

  // Add floor change notification if crossing floors
  if (crossesFloors) {
    const floorChanges: Record<Language, string> = {
      en: `We're moving from ${fromFloor} to ${toFloor}.`,
      es: `Nos movemos del ${fromFloor} al ${toFloor}.`,
      he: `אנחנו עוברים מ${fromFloor} ל${toFloor}.`,
    };
    parts.unshift(floorChanges[language]);
  }

  return parts.join(" ");
}

// =============================================================================
// FALLBACK TEXT GUIDANCE
// =============================================================================

/**
 * Generate a simple text-only fallback when no walking direction data exists.
 * This ensures every transition has at least some guidance.
 */
export function generateFallbackGuidance(
  fromTitle: string,
  toTitle: string,
  toSection: string,
  language: Language = "en",
): string {
  const templates: Record<Language, string[]> = {
    en: [
      `We're heading to "${toTitle}" next, in ${toSection}. Follow the gallery numbers or ask any staff member for directions.`,
      `Our next stop is "${toTitle}" in ${toSection}. Look for directional signs — most museums label their galleries clearly.`,
      `Time to walk to "${toTitle}". It's in ${toSection}. If you're unsure, check the museum map near any elevator or staircase.`,
    ],
    es: [
      `Nos dirigimos a "${toTitle}", en ${toSection}. Sigue los números de las galerías o pregunta a cualquier miembro del personal.`,
      `Nuestra próxima parada es "${toTitle}" en ${toSection}. Busca las señales de dirección.`,
    ],
    he: [
      `אנחנו הולכים ל"${toTitle}", ב${toSection}. עקוב אחרי מספרי הגלריות או שאל איש צוות.`,
      `התחנה הבאה שלנו היא "${toTitle}" ב${toSection}. חפש שלטי הכוונה.`,
    ],
  };

  const options = templates[language];
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * =============================================================================
 * MOBILITY-AWARE ROUTING
 * =============================================================================
 *
 * Route planning for visitors with mobility impairments:
 *
 *   1. WHEELCHAIR MODE — Avoid stairs, use elevators, wider paths
 *   2. SEATED TOUR — Plan stops near seating, include rest pauses
 *   3. SINGLE-FLOOR — All stops on one floor when stairs are a barrier
 *   4. PACE ADAPTATION — Slower walking estimates, shorter tours
 *
 * Principles:
 *   - Never assume what someone can or can't do
 *   - Provide options, not restrictions
 *   - Include elevator/ramp directions as helpful info, not obstacles
 *   - Rest stops are part of the tour, not interruptions
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type MobilityMode = "standard" | "wheelchair" | "seated" | "limited";

export interface MobilitySettings {
  mode: MobilityMode;
  avoidStairs: boolean;
  preferElevators: boolean;
  singleFloorOnly: boolean;
  preferredFloor?: number;
  restStopInterval: number;
  walkingPaceMultiplier: number;
  maxTourDurationMin: number;
  maxStops: number;
}

export interface AccessibleRoute {
  stops: AccessibleStop[];
  totalEstimatedMin: number;
  floorsUsed: number[];
  elevatorTransitions: number;
  restStopCount: number;
  accessibilityNotes: string[];
}

export interface AccessibleStop {
  stopIndex: number;
  title: string;
  floor: number;
  /** Whether this stop is accessible by wheelchair */
  wheelchairAccessible: boolean;
  /** Whether there's seating nearby */
  nearbySeating: boolean;
  /** Walking time from previous stop */
  walkingTimeMin: number;
  /** Any transition notes (elevator, ramp, etc.) */
  transitionNote: string | null;
  /** Whether this is a rest stop */
  isRestStop: boolean;
  /** Rest stop message */
  restMessage: string | null;
}

export interface MuseumAccessibilityInfo {
  museumId: string;
  museumName: string;
  hasElevator: boolean;
  hasRamps: boolean;
  wheelchairAvailable: boolean;
  accessibleRestrooms: boolean;
  floors: FloorAccessibility[];
  elevatorLocations: string[];
  rampLocations: string[];
  seatingAreas: SeatingArea[];
  signLanguageTours?: string;
}

export interface FloorAccessibility {
  floor: number;
  name: string;
  accessibleByElevator: boolean;
  accessibleByRamp: boolean;
  stairsOnly: boolean;
  stopCount: number;
}

export interface SeatingArea {
  floor: number;
  location: string;
  nearStopIndices: number[];
}

// =============================================================================
// SETTINGS PER MODE
// =============================================================================

export function getSettingsForMode(mode: MobilityMode): MobilitySettings {
  switch (mode) {
    case "wheelchair":
      return {
        mode,
        avoidStairs: true,
        preferElevators: true,
        singleFloorOnly: false,
        restStopInterval: 5,
        walkingPaceMultiplier: 1.5,
        maxTourDurationMin: 60,
        maxStops: 8,
      };
    case "seated":
      return {
        mode,
        avoidStairs: true,
        preferElevators: true,
        singleFloorOnly: false,
        restStopInterval: 3,
        walkingPaceMultiplier: 1.3,
        maxTourDurationMin: 50,
        maxStops: 6,
      };
    case "limited":
      return {
        mode,
        avoidStairs: true,
        preferElevators: true,
        singleFloorOnly: true,
        restStopInterval: 4,
        walkingPaceMultiplier: 1.4,
        maxTourDurationMin: 40,
        maxStops: 6,
      };
    default:
      return {
        mode: "standard",
        avoidStairs: false,
        preferElevators: false,
        singleFloorOnly: false,
        restStopInterval: 0,
        walkingPaceMultiplier: 1.0,
        maxTourDurationMin: 90,
        maxStops: 12,
      };
  }
}

// =============================================================================
// ROUTE PLANNING
// =============================================================================

export interface StopCandidate {
  index: number;
  title: string;
  floor: number;
  wheelchairAccessible: boolean;
  nearbySeating: boolean;
  walkingTimeFromPrevMin: number;
}

/**
 * Plan an accessible route from a list of candidate stops.
 */
export function planAccessibleRoute(
  candidates: StopCandidate[],
  settings: MobilitySettings,
  accessibilityInfo: MuseumAccessibilityInfo,
  language: Language = "en",
): AccessibleRoute {
  const templates = ROUTE_TEMPLATES[language] || ROUTE_TEMPLATES.en;
  let filtered = [...candidates];

  if (settings.avoidStairs) {
    filtered = filtered.filter((s) => s.wheelchairAccessible);
  }

  if (settings.singleFloorOnly) {
    const floor = settings.preferredFloor ?? findBestFloor(filtered);
    filtered = filtered.filter((s) => s.floor === floor);
  }

  filtered = filtered.slice(0, settings.maxStops);

  const stops: AccessibleStop[] = [];
  const floorsUsed = new Set<number>();
  let elevatorTransitions = 0;
  let restStopCount = 0;
  const notes: string[] = [];
  let totalTime = 0;

  for (let i = 0; i < filtered.length; i++) {
    const candidate = filtered[i];
    const prevFloor = i > 0 ? filtered[i - 1].floor : candidate.floor;
    const adjustedWalkingTime = Math.round(candidate.walkingTimeFromPrevMin * settings.walkingPaceMultiplier * 10) / 10;

    let transitionNote: string | null = null;
    if (candidate.floor !== prevFloor) {
      if (settings.preferElevators && accessibilityInfo.hasElevator) {
        const elevatorLoc = accessibilityInfo.elevatorLocations[0] || "";
        transitionNote = templates.elevatorTransition
          .replace("{from}", String(prevFloor))
          .replace("{to}", String(candidate.floor))
          .replace("{location}", elevatorLoc);
        elevatorTransitions++;
      } else if (accessibilityInfo.hasRamps) {
        transitionNote = templates.rampTransition;
      }
    }

    let isRestStop = false;
    let restMessage: string | null = null;
    if (settings.restStopInterval > 0 && (i + 1) % settings.restStopInterval === 0 && i < filtered.length - 1) {
      isRestStop = true;
      const seating = accessibilityInfo.seatingAreas.find((s) => s.floor === candidate.floor);
      restMessage = seating
        ? templates.restWithSeating.replace("{location}", seating.location)
        : templates.restGeneric;
      restStopCount++;
    }

    floorsUsed.add(candidate.floor);
    totalTime += adjustedWalkingTime + 4;

    stops.push({
      stopIndex: candidate.index,
      title: candidate.title,
      floor: candidate.floor,
      wheelchairAccessible: candidate.wheelchairAccessible,
      nearbySeating: candidate.nearbySeating,
      walkingTimeMin: adjustedWalkingTime,
      transitionNote,
      isRestStop,
      restMessage,
    });
  }

  if (settings.maxTourDurationMin > 0 && totalTime > settings.maxTourDurationMin) {
    notes.push(templates.durationWarning.replace("{max}", String(settings.maxTourDurationMin)));
  }

  if (settings.avoidStairs) {
    notes.push(templates.stairsAvoided);
  }

  if (accessibilityInfo.accessibleRestrooms) {
    notes.push(templates.accessibleRestrooms);
  }

  return {
    stops,
    totalEstimatedMin: Math.round(totalTime),
    floorsUsed: [...floorsUsed].sort(),
    elevatorTransitions,
    restStopCount,
    accessibilityNotes: notes,
  };
}

function findBestFloor(stops: StopCandidate[]): number {
  const floorCounts = new Map<number, number>();
  for (const s of stops) {
    floorCounts.set(s.floor, (floorCounts.get(s.floor) || 0) + 1);
  }
  let bestFloor = 1;
  let bestCount = 0;
  for (const [floor, count] of floorCounts) {
    if (count > bestCount) {
      bestCount = count;
      bestFloor = floor;
    }
  }
  return bestFloor;
}

// =============================================================================
// SPOKEN ACCESSIBILITY NOTES
// =============================================================================

/**
 * Generate spoken mobility guidance for a stop transition.
 */
export function generateMobilityGuidance(
  stop: AccessibleStop,
  language: Language = "en",
): string {
  const templates = ROUTE_TEMPLATES[language] || ROUTE_TEMPLATES.en;
  const parts: string[] = [];

  if (stop.transitionNote) {
    parts.push(stop.transitionNote);
  }

  if (stop.isRestStop && stop.restMessage) {
    parts.push(stop.restMessage);
  }

  if (parts.length === 0) return "";
  return parts.join(" ");
}

// =============================================================================
// LOCALIZED TEMPLATES
// =============================================================================

const ROUTE_TEMPLATES: FullLanguageRecord<{
  elevatorTransition: string;
  rampTransition: string;
  restWithSeating: string;
  restGeneric: string;
  durationWarning: string;
  stairsAvoided: string;
  accessibleRestrooms: string;
}> = langRecord({
  en: {
    elevatorTransition: "This stop requires a brief elevator ride from floor {from} to floor {to}. The elevator is located {location}.",
    rampTransition: "There is a ramp available for this transition.",
    restWithSeating: "There is a bench ahead where you can sit and listen to the next part. It is located {location}.",
    restGeneric: "This is a good moment to rest. Take your time before the next stop.",
    durationWarning: "Note: This tour may exceed {max} minutes. You can end the tour at any time.",
    stairsAvoided: "This route avoids all stairs. Elevators and ramps are used for floor changes.",
    accessibleRestrooms: "Accessible restrooms are available in this museum.",
  },
  es: {
    elevatorTransition: "Esta parada requiere un breve viaje en ascensor del piso {from} al piso {to}. El ascensor está ubicado {location}.",
    rampTransition: "Hay una rampa disponible para esta transición.",
    restWithSeating: "Hay un banco adelante donde puedes sentarte y escuchar la siguiente parte. Está ubicado {location}.",
    restGeneric: "Este es un buen momento para descansar. Toma tu tiempo antes de la siguiente parada.",
    durationWarning: "Nota: Este tour puede exceder {max} minutos. Puedes terminar el tour en cualquier momento.",
    stairsAvoided: "Esta ruta evita todas las escaleras. Se usan ascensores y rampas.",
    accessibleRestrooms: "Hay baños accesibles disponibles en este museo.",
  },
  he: {
    elevatorTransition: "תחנה זו דורשת נסיעה קצרה במעלית מקומה {from} לקומה {to}. המעלית נמצאת {location}.",
    rampTransition: "יש רמפה זמינה למעבר הזה.",
    restWithSeating: "יש ספסל לפניכם שם אפשר לשבת ולהקשיב לחלק הבא. הוא נמצא {location}.",
    restGeneric: "זה רגע טוב לנוח. קחו את הזמן לפני התחנה הבאה.",
    durationWarning: "הערה: סיור זה עלול לעלות על {max} דקות. אפשר לסיים בכל רגע.",
    stairsAvoided: "מסלול זה נמנע מכל המדרגות. משתמשים במעליות ורמפות.",
    accessibleRestrooms: "שירותים נגישים זמינים במוזיאון זה.",
  },
});

/**
 * Walking Directions Generator
 * Creates natural, spoken walking directions for museum navigation
 */

import type { Language } from "../i18n/languages";
import type {
  NavigationRoute,
  NavigationInstruction,
  Waypoint,
  MapPoint,
  StopMapPosition,
} from "./types";

/**
 * Direction templates by language
 */
const DIRECTION_TEMPLATES: Record<Language, {
  start: string[];
  turnLeft: string[];
  turnRight: string[];
  goStraight: string[];
  stairs: { up: string[]; down: string[] };
  elevator: { up: string[]; down: string[] };
  landmark: string[];
  arrive: string[];
  distance: { short: string; medium: string; long: string };
}> = {
  en: {
    start: [
      "Let's head to our next stop.",
      "Alright, time to move on.",
      "Ready? Let's continue our tour.",
      "Follow me to the next exhibit.",
    ],
    turnLeft: [
      "Turn left here.",
      "Go left at this point.",
      "Take a left.",
      "Turn to your left.",
    ],
    turnRight: [
      "Turn right here.",
      "Go right at this point.",
      "Take a right.",
      "Turn to your right.",
    ],
    goStraight: [
      "Continue straight ahead.",
      "Keep going forward.",
      "Walk straight through.",
      "Head straight on.",
    ],
    stairs: {
      up: [
        "Take the stairs up to the next floor.",
        "Head up the staircase.",
        "Go up the stairs.",
      ],
      down: [
        "Take the stairs down.",
        "Head down the staircase.",
        "Go down the stairs.",
      ],
    },
    elevator: {
      up: [
        "Take the elevator up.",
        "Use the lift to go up.",
        "The elevator is just ahead - go up.",
      ],
      down: [
        "Take the elevator down.",
        "Use the lift to go down.",
        "The elevator will take us down.",
      ],
    },
    landmark: [
      "Look for {landmark} on your {side}.",
      "You'll pass {landmark} on the {side}.",
      "When you see {landmark}, you're on the right track.",
    ],
    arrive: [
      "And here we are!",
      "We've arrived at our next stop.",
      "This is it - our next piece.",
      "You've reached the destination.",
    ],
    distance: {
      short: "It's just a few steps away.",
      medium: "It's a short walk from here.",
      long: "We have a bit of walking ahead.",
    },
  },
  es: {
    start: [
      "Vamos a nuestra próxima parada.",
      "Bien, es hora de seguir adelante.",
      "¿Listos? Continuemos nuestro tour.",
      "Sígueme al próximo exhibit.",
    ],
    turnLeft: [
      "Gira a la izquierda aquí.",
      "Ve a la izquierda en este punto.",
      "Toma la izquierda.",
      "Gira hacia tu izquierda.",
    ],
    turnRight: [
      "Gira a la derecha aquí.",
      "Ve a la derecha en este punto.",
      "Toma la derecha.",
      "Gira hacia tu derecha.",
    ],
    goStraight: [
      "Continúa recto.",
      "Sigue adelante.",
      "Camina derecho.",
      "Sigue recto.",
    ],
    stairs: {
      up: [
        "Sube las escaleras al siguiente piso.",
        "Sube por la escalera.",
        "Ve arriba por las escaleras.",
      ],
      down: [
        "Baja las escaleras.",
        "Baja por la escalera.",
        "Ve abajo por las escaleras.",
      ],
    },
    elevator: {
      up: [
        "Toma el ascensor hacia arriba.",
        "Usa el elevador para subir.",
        "El ascensor está adelante - sube.",
      ],
      down: [
        "Toma el ascensor hacia abajo.",
        "Usa el elevador para bajar.",
        "El ascensor nos llevará abajo.",
      ],
    },
    landmark: [
      "Busca {landmark} a tu {side}.",
      "Pasarás {landmark} a la {side}.",
      "Cuando veas {landmark}, vas por buen camino.",
    ],
    arrive: [
      "¡Y aquí estamos!",
      "Hemos llegado a nuestra próxima parada.",
      "Esta es - nuestra próxima pieza.",
      "Has llegado al destino.",
    ],
    distance: {
      short: "Está a solo unos pasos.",
      medium: "Es una caminata corta desde aquí.",
      long: "Tenemos un poco de camino por delante.",
    },
  },
  he: {
    start: [
      "בואו נמשיך לתחנה הבאה שלנו.",
      "בסדר, הגיע הזמן להמשיך.",
      "מוכנים? בואו נמשיך בסיור.",
      "עקבו אחריי לתצוגה הבאה.",
    ],
    turnLeft: [
      "פנו שמאלה כאן.",
      "לכו שמאלה בנקודה הזו.",
      "קחו שמאלה.",
      "פנו לשמאל שלכם.",
    ],
    turnRight: [
      "פנו ימינה כאן.",
      "לכו ימינה בנקודה הזו.",
      "קחו ימינה.",
      "פנו לימין שלכם.",
    ],
    goStraight: [
      "המשיכו ישר קדימה.",
      "המשיכו קדימה.",
      "לכו ישר.",
      "המשיכו ישר.",
    ],
    stairs: {
      up: [
        "עלו במדרגות לקומה הבאה.",
        "עלו בגרם המדרגות.",
        "עלו למעלה במדרגות.",
      ],
      down: [
        "רדו במדרגות.",
        "רדו בגרם המדרגות.",
        "רדו למטה במדרגות.",
      ],
    },
    elevator: {
      up: [
        "קחו את המעלית למעלה.",
        "השתמשו במעלית לעלות.",
        "המעלית ממש קדימה - עלו.",
      ],
      down: [
        "קחו את המעלית למטה.",
        "השתמשו במעלית לרדת.",
        "המעלית תוריד אותנו.",
      ],
    },
    landmark: [
      "חפשו את {landmark} ב{side} שלכם.",
      "תעברו ליד {landmark} ב{side}.",
      "כשתראו את {landmark}, אתם בכיוון הנכון.",
    ],
    arrive: [
      "והנה הגענו!",
      "הגענו לתחנה הבאה שלנו.",
      "זה הוא - היצירה הבאה שלנו.",
      "הגעתם ליעד.",
    ],
    distance: {
      short: "זה רק כמה צעדים מכאן.",
      medium: "זו הליכה קצרה מכאן.",
      long: "יש לנו קצת הליכה קדימה.",
    },
  },
};

/**
 * Get a random template from an array
 */
function randomTemplate(templates: string[]): string {
  return templates[Math.floor(Math.random() * templates.length)];
}

/**
 * Calculate direction between two points
 */
export function calculateDirection(from: MapPoint, to: MapPoint): "left" | "right" | "straight" {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  
  // Calculate angle in degrees
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);
  
  // Determine direction based on angle
  if (angle > -45 && angle < 45) {
    return "straight"; // Moving right/forward
  } else if (angle >= 45 && angle < 135) {
    return "right"; // Moving down-right
  } else if (angle <= -45 && angle > -135) {
    return "left"; // Moving up-left
  }
  
  return "straight";
}

/**
 * Calculate distance between two points (in map units, roughly meters)
 */
export function calculateDistance(from: MapPoint, to: MapPoint): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // Assume map is roughly 100x100 = 100 meters
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Generate spoken walking directions from current position to a stop
 */
export function generateWalkingDirections(
  currentPosition: MapPoint,
  currentFloor: string,
  destination: StopMapPosition,
  waypoints: Waypoint[],
  language: Language = "en"
): string {
  const templates = DIRECTION_TEMPLATES[language];
  const parts: string[] = [];
  
  // Start
  parts.push(randomTemplate(templates.start));
  
  // Calculate total distance
  const totalDistance = calculateDistance(currentPosition, destination.position);
  
  // Add distance context
  if (totalDistance < 10) {
    parts.push(templates.distance.short);
  } else if (totalDistance < 30) {
    parts.push(templates.distance.medium);
  } else {
    parts.push(templates.distance.long);
  }
  
  // Process waypoints
  let lastPoint = currentPosition;
  let lastFloor = currentFloor;
  
  for (const waypoint of waypoints) {
    // Floor change?
    if (waypoint.floor !== lastFloor) {
      const goingUp = waypoint.floor > lastFloor;
      // Assume stairs for now (could be elevator based on accessibility settings)
      if (goingUp) {
        parts.push(randomTemplate(templates.stairs.up));
      } else {
        parts.push(randomTemplate(templates.stairs.down));
      }
      lastFloor = waypoint.floor;
    }
    
    // Direction change
    if (waypoint.direction) {
      switch (waypoint.direction) {
        case "left":
          parts.push(randomTemplate(templates.turnLeft));
          break;
        case "right":
          parts.push(randomTemplate(templates.turnRight));
          break;
        case "straight":
          parts.push(randomTemplate(templates.goStraight));
          break;
      }
    }
    
    lastPoint = waypoint.position;
  }
  
  // Final direction to destination
  if (waypoints.length === 0) {
    // Direct path - just go straight
    const direction = calculateDirection(currentPosition, destination.position);
    if (direction === "left") {
      parts.push(randomTemplate(templates.turnLeft));
    } else if (direction === "right") {
      parts.push(randomTemplate(templates.turnRight));
    } else {
      parts.push(randomTemplate(templates.goStraight));
    }
  }
  
  // Floor change to destination?
  if (destination.floor !== lastFloor) {
    const goingUp = destination.floor > lastFloor;
    if (goingUp) {
      parts.push(randomTemplate(templates.stairs.up));
    } else {
      parts.push(randomTemplate(templates.stairs.down));
    }
  }
  
  // Arrival
  parts.push(randomTemplate(templates.arrive));
  
  // Join with natural pauses
  return parts.join("... ");
}

/**
 * Generate simple contextual directions based on section hints
 */
export function generateContextualDirections(
  fromSection: string,
  toSection: string,
  fromFloor: string,
  toFloor: string,
  language: Language = "en"
): string {
  const templates = DIRECTION_TEMPLATES[language];
  const parts: string[] = [];
  
  parts.push(randomTemplate(templates.start));
  
  // Floor change
  if (fromFloor !== toFloor) {
    const fromLevel = parseInt(fromFloor.replace(/\D/g, "")) || 0;
    const toLevel = parseInt(toFloor.replace(/\D/g, "")) || 0;
    
    if (toLevel > fromLevel) {
      parts.push(randomTemplate(templates.stairs.up));
    } else {
      parts.push(randomTemplate(templates.stairs.down));
    }
  }
  
  // Section-based directions
  if (fromSection !== toSection) {
    // Generate direction based on section names
    const sectionLower = toSection.toLowerCase();
    
    if (sectionLower.includes("east") || sectionLower.includes("right")) {
      parts.push(randomTemplate(templates.turnRight));
    } else if (sectionLower.includes("west") || sectionLower.includes("left")) {
      parts.push(randomTemplate(templates.turnLeft));
    } else {
      parts.push(randomTemplate(templates.goStraight));
    }
  }
  
  parts.push(randomTemplate(templates.arrive));
  
  return parts.join("... ");
}

/**
 * Get direction label in the user's language
 */
export function getDirectionLabel(
  direction: "left" | "right" | "straight" | "up" | "down",
  language: Language = "en"
): string {
  const labels: Record<Language, Record<string, string>> = {
    en: { left: "left", right: "right", straight: "straight ahead", up: "upstairs", down: "downstairs" },
    es: { left: "izquierda", right: "derecha", straight: "recto", up: "arriba", down: "abajo" },
    he: { left: "שמאלה", right: "ימינה", straight: "ישר", up: "למעלה", down: "למטה" },
  };
  
  return labels[language]?.[direction] || direction;
}

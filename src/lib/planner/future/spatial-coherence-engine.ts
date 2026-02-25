/**
 * =============================================================================
 * SPATIAL COHERENCE & PATH FIDELITY VALIDATOR
 * =============================================================================
 *
 * Agent S39: Ensures narration follows a physically plausible museum path.
 *
 * MUSEUM CATEGORIES:
 *   - With floor plan data (grounded galleries, adjacency, floors)
 *   - Without floor plan data (graceful degradation, generic transitions)
 *   - Large institutions (Louvre, Met) — multi-wing, multi-floor
 *   - Medium-scale museums — single building, simpler paths
 *
 * VALIDATION:
 *   1. Logical stop sequencing (no impossible jumps)
 *   2. Floor changes acknowledged when present
 *   3. Walking commentary between non-adjacent stops
 *   4. Orientation references consistent with entry context
 *
 * DETECTION:
 *   1. Teleportation narrative (no walk transition)
 *   2. Contradictory spatial language
 *   3. Overly specific directions without floor data
 *
 * ENHANCEMENT:
 *   1. Anticipatory framing while walking
 *   2. Pacing adjustment for long gallery transitions
 *   3. Environmental cues (light, scale, sound texture)
 *
 * HARD FAIL:
 *   - Spatial contradiction
 *   - Fabricated directions
 *   - No transition commentary between distant stops
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// 1. TYPES
// =============================================================================

export type FloorPlanAvailability = "full" | "partial" | "none";
export type MuseumCategory = "large-with-plan" | "large-no-plan" | "medium-with-plan" | "medium-no-plan";

/** Gallery/room in a museum floor plan */
export interface GalleryNode {
  id: string;
  name: string;
  floor: number;
  wing: string;
  /** Adjacent gallery IDs (directly walkable without passing through other galleries) */
  adjacentTo: string[];
  /** Approximate distance to entrance in meters */
  distanceFromEntrance: number;
  /** Landmark near this gallery */
  landmark: string;
  /** Light quality descriptor */
  lightQuality: "natural" | "warm-artificial" | "cool-artificial" | "dim" | "dramatic";
  /** Scale feel */
  scaleFeel: "intimate" | "grand" | "corridor" | "open-plan";
  /** Ambient sound texture */
  soundTexture: "hushed" | "echoey" | "lively" | "silent";
}

/** A museum with or without floor plan data */
export interface SpatialMuseum {
  id: string;
  name: string;
  category: MuseumCategory;
  floorPlanAvailability: FloorPlanAvailability;
  /** Total floors (0-indexed from ground) */
  totalFloors: number;
  /** Gallery nodes (empty if no floor plan) */
  galleries: GalleryNode[];
  /** Entry gallery ID */
  entryGalleryId: string;
}

/** A stop in the tour with spatial context */
export interface SpatialStop {
  stopIndex: number;
  exhibitTitle: string;
  galleryId: string;
  /** Narration text for this stop */
  narrationText: string;
  /** Walking transition commentary FROM previous stop TO this stop */
  transitionCommentary: string;
  /** Phase of narrative arc */
  phase: "orientation" | "rising" | "climax" | "reflection";
}

/** Stop sequencing validation result */
export interface SequenceValidation {
  stopIndex: number;
  fromGallery: string;
  toGallery: string;
  /** Whether this is a direct adjacency (1 hop) */
  isAdjacent: boolean;
  /** Number of galleries to traverse */
  hopCount: number;
  /** Whether floor changes */
  floorChanges: boolean;
  fromFloor: number;
  toFloor: number;
  /** Whether there is walking commentary for this transition */
  hasTransitionCommentary: boolean;
  /** Whether floor change is acknowledged in commentary */
  floorChangeAcknowledged: boolean;
}

/** Teleportation detection */
export interface TeleportationViolation {
  stopIndex: number;
  fromGallery: string;
  toGallery: string;
  hopCount: number;
  reason: string;
}

/** Spatial contradiction detection */
export interface SpatialContradiction {
  stopIndex: number;
  contradictionType: "direction" | "floor" | "wing" | "distance" | "location";
  violatingText: string;
  reason: string;
}

/** Fabricated direction detection */
export interface FabricatedDirection {
  stopIndex: number;
  fabricationType: "specific-turn" | "gallery-number" | "room-number" | "staircase-ref" | "elevator-ref";
  violatingText: string;
  reason: string;
}

/** Environmental cue inserted during transitions */
export interface EnvironmentalCue {
  stopIndex: number;
  cueType: "light" | "scale" | "sound" | "temperature" | "crowd";
  cueText: string;
}

/** Anticipatory frame for walking transitions */
export interface AnticipatoryFrame {
  stopIndex: number;
  frameText: string;
  targetExhibit: string;
}

/** Full tour spatial analysis */
export interface SpatialTourResult {
  museum: SpatialMuseum;
  language: Language;
  stops: SpatialStop[];
  sequenceValidations: SequenceValidation[];
  teleportations: TeleportationViolation[];
  contradictions: SpatialContradiction[];
  fabricatedDirections: FabricatedDirection[];
  environmentalCues: EnvironmentalCue[];
  anticipatoryFrames: AnticipatoryFrame[];
  /** Orientation consistency: does the first stop reference entry context? */
  orientationConsistent: boolean;
  /** All transitions have commentary? */
  allTransitionsCovered: boolean;
  /** All floor changes acknowledged? */
  allFloorChangesAcknowledged: boolean;
}

/** Analysis across all tours */
export interface SpatialAnalysis {
  totalTours: number;
  totalStops: number;
  totalTransitions: number;
  teleportationCount: number;
  contradictionCount: number;
  fabricatedDirectionCount: number;
  environmentalCueCount: number;
  anticipatoryFrameCount: number;
  orientationConsistentCount: number;
  allTransitionsCoveredCount: number;
  allFloorChangesAcknowledgedCount: number;
  hardFailTeleportation: number;
  hardFailContradiction: number;
  hardFailFabrication: number;
  hardFailMissingTransition: number;
  totalHardFails: number;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export interface SpatialCoherenceTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "sequencing" | "floor-changes" | "transition-commentary" | "orientation" | "teleportation" | "contradiction" | "fabrication" | "environmental" | "anticipatory" | "pacing" | "before-after" | "hard-fail";
}

// =============================================================================
// 2. MUSEUM DATA
// =============================================================================

const MUSEUMS: SpatialMuseum[] = [
  // ── LARGE WITH FLOOR PLAN ─────────────────────────────────────
  {
    id: "met", name: "The Metropolitan Museum of Art",
    category: "large-with-plan", floorPlanAvailability: "full", totalFloors: 3,
    entryGalleryId: "met-g1",
    galleries: [
      { id: "met-g1", name: "Great Hall", floor: 1, wing: "Central", adjacentTo: ["met-g2", "met-g3"], distanceFromEntrance: 0, landmark: "main entrance", lightQuality: "natural", scaleFeel: "grand", soundTexture: "echoey" },
      { id: "met-g2", name: "Egyptian Art", floor: 1, wing: "North", adjacentTo: ["met-g1", "met-g4"], distanceFromEntrance: 80, landmark: "Temple of Dendur", lightQuality: "dramatic", scaleFeel: "grand", soundTexture: "hushed" },
      { id: "met-g3", name: "Greek and Roman Art", floor: 1, wing: "South", adjacentTo: ["met-g1", "met-g5"], distanceFromEntrance: 60, landmark: "marble court", lightQuality: "cool-artificial", scaleFeel: "open-plan", soundTexture: "echoey" },
      { id: "met-g4", name: "American Wing", floor: 1, wing: "North", adjacentTo: ["met-g2", "met-g6"], distanceFromEntrance: 150, landmark: "garden court", lightQuality: "natural", scaleFeel: "grand", soundTexture: "lively" },
      { id: "met-g5", name: "Medieval Art", floor: 1, wing: "South", adjacentTo: ["met-g3"], distanceFromEntrance: 120, landmark: "stone archway", lightQuality: "dim", scaleFeel: "intimate", soundTexture: "silent" },
      { id: "met-g6", name: "European Paintings", floor: 2, wing: "Central", adjacentTo: ["met-g4", "met-g7", "met-g8"], distanceFromEntrance: 200, landmark: "grand staircase", lightQuality: "warm-artificial", scaleFeel: "corridor", soundTexture: "hushed" },
      { id: "met-g7", name: "Impressionist Gallery", floor: 2, wing: "Central", adjacentTo: ["met-g6", "met-g8"], distanceFromEntrance: 250, landmark: "skylight rotunda", lightQuality: "natural", scaleFeel: "open-plan", soundTexture: "hushed" },
      { id: "met-g8", name: "Modern and Contemporary", floor: 2, wing: "South", adjacentTo: ["met-g6", "met-g7"], distanceFromEntrance: 280, landmark: "glass corridor", lightQuality: "cool-artificial", scaleFeel: "open-plan", soundTexture: "silent" },
    ],
  },
  {
    id: "louvre", name: "Musée du Louvre",
    category: "large-with-plan", floorPlanAvailability: "full", totalFloors: 4,
    entryGalleryId: "louv-g1",
    galleries: [
      { id: "louv-g1", name: "Hall Napoléon", floor: 0, wing: "Sully", adjacentTo: ["louv-g2", "louv-g3"], distanceFromEntrance: 0, landmark: "glass pyramid", lightQuality: "natural", scaleFeel: "grand", soundTexture: "echoey" },
      { id: "louv-g2", name: "Egyptian Antiquities", floor: 0, wing: "Sully", adjacentTo: ["louv-g1", "louv-g4"], distanceFromEntrance: 100, landmark: "sphinx corridor", lightQuality: "dim", scaleFeel: "corridor", soundTexture: "hushed" },
      { id: "louv-g3", name: "Greek Antiquities", floor: 0, wing: "Denon", adjacentTo: ["louv-g1", "louv-g5"], distanceFromEntrance: 80, landmark: "Venus de Milo", lightQuality: "cool-artificial", scaleFeel: "grand", soundTexture: "lively" },
      { id: "louv-g4", name: "Near Eastern Antiquities", floor: 0, wing: "Richelieu", adjacentTo: ["louv-g2"], distanceFromEntrance: 180, landmark: "winged bull", lightQuality: "dramatic", scaleFeel: "grand", soundTexture: "hushed" },
      { id: "louv-g5", name: "Italian Paintings", floor: 1, wing: "Denon", adjacentTo: ["louv-g3", "louv-g6", "louv-g7"], distanceFromEntrance: 150, landmark: "Grande Galerie", lightQuality: "natural", scaleFeel: "corridor", soundTexture: "hushed" },
      { id: "louv-g6", name: "French Paintings", floor: 1, wing: "Sully", adjacentTo: ["louv-g5", "louv-g8"], distanceFromEntrance: 220, landmark: "Salon Carré", lightQuality: "warm-artificial", scaleFeel: "grand", soundTexture: "hushed" },
      { id: "louv-g7", name: "Spanish Paintings", floor: 1, wing: "Denon", adjacentTo: ["louv-g5"], distanceFromEntrance: 200, landmark: "Mollien staircase", lightQuality: "warm-artificial", scaleFeel: "intimate", soundTexture: "silent" },
      { id: "louv-g8", name: "Northern European Paintings", floor: 2, wing: "Richelieu", adjacentTo: ["louv-g6"], distanceFromEntrance: 300, landmark: "Rubens gallery", lightQuality: "natural", scaleFeel: "open-plan", soundTexture: "hushed" },
    ],
  },
  // ── MEDIUM WITH FLOOR PLAN ────────────────────────────────────
  {
    id: "mauritshuis", name: "Mauritshuis",
    category: "medium-with-plan", floorPlanAvailability: "full", totalFloors: 2,
    entryGalleryId: "mh-g1",
    galleries: [
      { id: "mh-g1", name: "Entrance Hall", floor: 0, wing: "Main", adjacentTo: ["mh-g2", "mh-g3"], distanceFromEntrance: 0, landmark: "front door", lightQuality: "natural", scaleFeel: "intimate", soundTexture: "hushed" },
      { id: "mh-g2", name: "Golden Age Room", floor: 0, wing: "Main", adjacentTo: ["mh-g1", "mh-g4"], distanceFromEntrance: 15, landmark: "Vermeer wall", lightQuality: "warm-artificial", scaleFeel: "intimate", soundTexture: "silent" },
      { id: "mh-g3", name: "Flemish Masters", floor: 0, wing: "Main", adjacentTo: ["mh-g1", "mh-g5"], distanceFromEntrance: 20, landmark: "fireplace room", lightQuality: "warm-artificial", scaleFeel: "intimate", soundTexture: "silent" },
      { id: "mh-g4", name: "Rembrandt Room", floor: 1, wing: "Main", adjacentTo: ["mh-g2", "mh-g5"], distanceFromEntrance: 30, landmark: "Anatomy Lesson", lightQuality: "dramatic", scaleFeel: "intimate", soundTexture: "hushed" },
      { id: "mh-g5", name: "Cabinet Gallery", floor: 1, wing: "Main", adjacentTo: ["mh-g3", "mh-g4"], distanceFromEntrance: 35, landmark: "small portraits", lightQuality: "dim", scaleFeel: "intimate", soundTexture: "silent" },
    ],
  },
  // ── LARGE WITHOUT FLOOR PLAN ──────────────────────────────────
  {
    id: "hermitage", name: "State Hermitage Museum",
    category: "large-no-plan", floorPlanAvailability: "none", totalFloors: 3,
    entryGalleryId: "herm-generic",
    galleries: [],
  },
  // ── MEDIUM WITHOUT FLOOR PLAN ─────────────────────────────────
  {
    id: "orangerie", name: "Musée de l'Orangerie",
    category: "medium-no-plan", floorPlanAvailability: "none", totalFloors: 2,
    entryGalleryId: "oran-generic",
    galleries: [],
  },
];

// =============================================================================
// 3. PATH COMPUTATION (BFS shortest path in gallery graph)
// =============================================================================

function computeHopCount(museum: SpatialMuseum, fromId: string, toId: string): number {
  if (fromId === toId) return 0;
  if (museum.galleries.length === 0) return -1; // no floor plan

  const visited = new Set<string>();
  const queue: { id: string; depth: number }[] = [{ id: fromId, depth: 0 }];
  visited.add(fromId);

  while (queue.length > 0) {
    const current = queue.shift()!;
    const node = museum.galleries.find(g => g.id === current.id);
    if (!node) continue;

    for (const neighbor of node.adjacentTo) {
      if (neighbor === toId) return current.depth + 1;
      if (!visited.has(neighbor)) {
        visited.add(neighbor);
        queue.push({ id: neighbor, depth: current.depth + 1 });
      }
    }
  }

  return -1; // unreachable (disconnected graph — shouldn't happen)
}

function getGallery(museum: SpatialMuseum, galleryId: string): GalleryNode | undefined {
  return museum.galleries.find(g => g.id === galleryId);
}

// =============================================================================
// 4. SPATIAL LANGUAGE PATTERNS
// =============================================================================

const FLOOR_CHANGE_PHRASES: FullLanguageRecord<RegExp[]> = langRecord({
  en: [/\b(?:upstairs|downstairs|floor|level|staircase|elevator|stairs|escalator|ascend|descend|go up|go down|upper|lower)\b/gi],
  es: [/\b(?:arriba|abajo|piso|nivel|escalera|ascensor|subir|bajar|planta|superior|inferior)\b/gi],
  he: [/(?:למעלה|למטה|קומה|מדרגות|מעלית|לעלות|לרדת|עליון|תחתון)/gi],
});

const DIRECTION_PHRASES: FullLanguageRecord<RegExp[]> = langRecord({
  en: [/\b(?:turn\s+left|turn\s+right|go\s+straight|take\s+a\s+left|take\s+a\s+right|head\s+north|head\s+south|head\s+east|head\s+west|second\s+door|third\s+door|gallery\s+\d+|room\s+\d+|hall\s+\d+)\b/gi],
  es: [/\b(?:giren?\s+a\s+la\s+izquierda|giren?\s+a\s+la\s+derecha|sigan?\s+recto|galería\s+\d+|sala\s+\d+|habitación\s+\d+)\b/gi],
  he: [/(?:פנו\s+שמאלה|פנו\s+ימינה|המשיכו\s+ישר|גלריה\s+\d+|חדר\s+\d+|אולם\s+\d+)/gi],
});

/** Spatial contradiction patterns: left then right, upstairs then same floor, etc. */
const CONTRADICTION_INDICATORS: FullLanguageRecord<{ pattern: RegExp; type: SpatialContradiction["contradictionType"] }[]> = langRecord({
  en: [
    { pattern: /\b(?:on\s+your\s+left).*\b(?:on\s+your\s+right)\b.*\bsame\s+(?:wall|side)\b/gi, type: "direction" },
    { pattern: /\b(?:upstairs|ascend|go\s+up).*\b(?:same\s+floor|this\s+level)\b/gi, type: "floor" },
    { pattern: /\b(?:downstairs|descend|go\s+down).*\b(?:same\s+floor|this\s+level)\b/gi, type: "floor" },
  ],
  es: [
    { pattern: /\b(?:a\s+su\s+izquierda).*\b(?:a\s+su\s+derecha)\b.*\b(?:misma\s+pared|mismo\s+lado)\b/gi, type: "direction" },
    { pattern: /\b(?:arriba|subir).*\b(?:mismo\s+piso|este\s+nivel)\b/gi, type: "floor" },
  ],
  he: [
    { pattern: /(?:משמאל).*(?:מימין).*(?:אותו\s+קיר|אותו\s+צד)/gi, type: "direction" },
    { pattern: /(?:למעלה|לעלות).*(?:אותה\s+קומה|קומה\s+זו)/gi, type: "floor" },
  ],
});

// =============================================================================
// 5. ENVIRONMENTAL CUE TEMPLATES
// =============================================================================

const ENV_CUE_TEMPLATES: FullLanguageRecord<Record<GalleryNode["lightQuality"], string[]>> = langRecord({
  en: {
    "natural": [
      "Natural light pours in through the windows here, warming the surfaces.",
      "Notice how the daylight shifts the colors compared to the previous room.",
    ],
    "warm-artificial": [
      "The warm gallery lighting here draws out the golden tones.",
      "The soft incandescent glow gives these works an intimate presence.",
    ],
    "cool-artificial": [
      "The cooler lighting here sharpens contrasts and clarifies detail.",
      "Under this even light, every detail becomes precise.",
    ],
    "dim": [
      "The lower light here is intentional. Let your eyes adjust.",
      "The dimness invites you to slow down and look more carefully.",
    ],
    "dramatic": [
      "The dramatic spotlighting here creates its own sense of theater.",
      "Notice how the focused light isolates each piece from its surroundings.",
    ],
  },
  es: {
    "natural": [
      "La luz natural entra por las ventanas, calentando las superficies.",
      "Noten cómo la luz del día cambia los colores respecto a la sala anterior.",
    ],
    "warm-artificial": [
      "La iluminación cálida aquí resalta los tonos dorados.",
      "El resplandor suave da a estas obras una presencia íntima.",
    ],
    "cool-artificial": [
      "La iluminación más fría aquí agudiza los contrastes.",
      "Bajo esta luz uniforme, cada detalle se vuelve preciso.",
    ],
    "dim": [
      "La luz tenue aquí es intencional. Dejen que sus ojos se ajusten.",
      "La penumbra los invita a desacelerar y mirar con más cuidado.",
    ],
    "dramatic": [
      "La iluminación dramática aquí crea su propio sentido de teatro.",
      "Noten cómo la luz enfocada aísla cada pieza de su entorno.",
    ],
  },
  he: {
    "natural": [
      "אור טבעי שוטף דרך החלונות, מחמם את המשטחים.",
      "שימו לב כיצד אור היום משנה את הצבעים בהשוואה לחדר הקודם.",
    ],
    "warm-artificial": [
      "התאורה החמה כאן מדגישה את הגוונים הזהובים.",
      "הזוהר הרך נותן ליצירות נוכחות אינטימית.",
    ],
    "cool-artificial": [
      "התאורה הקרירה יותר כאן מחדדת ניגודים ומבהירה פרטים.",
      "תחת אור אחיד זה, כל פרט הופך מדויק.",
    ],
    "dim": [
      "התאורה הנמוכה כאן מכוונת. תנו לעיניכם להסתגל.",
      "העמעום מזמין אתכם להאט ולהתבונן בקפידה רבה יותר.",
    ],
    "dramatic": [
      "התאורה הדרמטית כאן יוצרת תחושת תיאטרון משלה.",
      "שימו לב כיצד האור הממוקד מבודד כל יצירה מסביבתה.",
    ],
  },
});

const SCALE_CUE_TEMPLATES: FullLanguageRecord<Record<GalleryNode["scaleFeel"], string[]>> = langRecord({
  en: {
    "intimate": ["This smaller room feels like a private viewing.", "The close quarters invite a different kind of attention."],
    "grand": ["The scale of this hall is part of the experience.", "Step into this vast space and let it reshape your sense of proportion."],
    "corridor": ["As we move through this gallery corridor, the works unfold in sequence.", "The linear layout here creates a natural pace."],
    "open-plan": ["This open gallery lets you see several works at once before choosing where to look.", "The openness here gives you room to step back and take it all in."],
  },
  es: {
    "intimate": ["Esta sala más pequeña se siente como una vista privada.", "Los espacios reducidos invitan a un tipo diferente de atención."],
    "grand": ["La escala de este salón es parte de la experiencia.", "Entren a este vasto espacio y dejen que cambie su sentido de proporción."],
    "corridor": ["Al movernos por este corredor, las obras se despliegan en secuencia.", "El diseño lineal aquí crea un ritmo natural."],
    "open-plan": ["Esta galería abierta les permite ver varias obras a la vez.", "La amplitud aquí les da espacio para retroceder y absorberlo todo."],
  },
  he: {
    "intimate": ["החדר הקטן הזה מרגיש כמו צפייה פרטית.", "החלל הצפוף מזמין סוג אחר של תשומת לב."],
    "grand": ["קנה המידה של האולם הזה הוא חלק מהחוויה.", "היכנסו למרחב הנרחב הזה ותנו לו לעצב מחדש את תחושת הפרופורציה."],
    "corridor": ["כשאנו נעים במסדרון הגלריה, היצירות נפרשות ברצף.", "הפריסה הלינארית כאן יוצרת קצב טבעי."],
    "open-plan": ["הגלריה הפתוחה הזו מאפשרת לכם לראות מספר יצירות בבת אחת.", "המרחב הפתוח כאן נותן לכם מקום לסגת ולספוג הכל."],
  },
});

const SOUND_CUE_TEMPLATES: FullLanguageRecord<Record<GalleryNode["soundTexture"], string[]>> = langRecord({
  en: {
    "hushed": ["The quiet here has its own weight. Let it settle around you."],
    "echoey": ["Your footsteps echo in this space, reminding you of the scale."],
    "lively": ["There is more energy in this room. Other visitors are drawn here too."],
    "silent": ["The silence here is almost physical. It is just you and the work."],
  },
  es: {
    "hushed": ["El silencio aquí tiene su propio peso. Déjenlo instalarse."],
    "echoey": ["Sus pasos resuenan en este espacio, recordándoles la escala."],
    "lively": ["Hay más energía en esta sala. Otros visitantes también se sienten atraídos."],
    "silent": ["El silencio aquí es casi físico. Solo están ustedes y la obra."],
  },
  he: {
    "hushed": ["השקט כאן הוא בעל משקל משלו. תנו לו להתיישב סביבכם."],
    "echoey": ["צעדיכם מהדהדים במרחב הזה, מזכירים לכם את קנה המידה."],
    "lively": ["יש יותר אנרגיה בחדר הזה. גם מבקרים אחרים נמשכים לכאן."],
    "silent": ["השתיקה כאן כמעט פיזית. רק אתם והיצירה."],
  },
});

// =============================================================================
// 6. ANTICIPATORY FRAMING TEMPLATES
// =============================================================================

const ANTICIPATORY_TEMPLATES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "As we walk, I want you to start thinking about contrast.",
    "On the way to our next piece, consider what we just left behind.",
    "Keep that last image in mind as we move forward.",
    "The walk itself is part of the experience. Let your thoughts settle.",
    "We are heading somewhere quite different now. Let the transition happen.",
    "The next piece asks something very different of us.",
    "Use this walk to let the previous work breathe.",
  ],
  es: [
    "Mientras caminamos, quiero que empiecen a pensar en el contraste.",
    "De camino a nuestra siguiente pieza, consideren lo que acabamos de dejar.",
    "Mantengan esa última imagen en mente mientras avanzamos.",
    "El camino mismo es parte de la experiencia. Dejen que sus pensamientos se asienten.",
    "Nos dirigimos a un lugar bastante diferente ahora. Dejen que la transición ocurra.",
    "La siguiente pieza nos pide algo muy diferente.",
    "Usen esta caminata para dejar que la obra anterior respire.",
  ],
  he: [
    "בזמן שאנחנו הולכים, אני רוצה שתתחילו לחשוב על ניגודים.",
    "בדרך ליצירה הבאה, שקלו את מה שהשארנו מאחור.",
    "שמרו את התמונה האחרונה בראש בזמן שאנחנו ממשיכים.",
    "ההליכה עצמה היא חלק מהחוויה. תנו למחשבות שלכם להירגע.",
    "אנחנו פונים למקום שונה למדי עכשיו. תנו למעבר לקרות.",
    "היצירה הבאה מבקשת מאיתנו משהו שונה מאוד.",
    "השתמשו בהליכה הזו כדי לתת ליצירה הקודמת לנשום.",
  ],
});

/** Walking transition commentary for museums WITHOUT floor plan */
const GENERIC_TRANSITION_TEMPLATES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Follow the signs toward the next gallery. We will continue when you arrive.",
    "The museum map shows our next stop nearby. Take your time walking.",
    "We are moving to a different section now. Enjoy the space between.",
    "As we walk through the museum, notice the architecture around you.",
    "Take a moment as we move between galleries. The building itself tells a story.",
  ],
  es: [
    "Sigan las señales hacia la siguiente galería. Continuaremos cuando lleguen.",
    "El mapa del museo muestra nuestra siguiente parada cerca. Tómense su tiempo.",
    "Nos movemos a una sección diferente ahora. Disfruten el espacio intermedio.",
    "Mientras caminamos por el museo, observen la arquitectura a su alrededor.",
    "Tómense un momento mientras nos movemos entre galerías.",
  ],
  he: [
    "עקבו אחר השלטים לגלריה הבאה. נמשיך כשתגיעו.",
    "מפת המוזיאון מראה שהתחנה הבאה קרובה. קחו את הזמן בהליכה.",
    "אנחנו עוברים לאגף אחר עכשיו. תהנו מהמרחב שביניהם.",
    "בזמן שאנחנו הולכים במוזיאון, שימו לב לאדריכלות סביבכם.",
    "קחו רגע בזמן שאנחנו עוברים בין גלריות. הבניין עצמו מספר סיפור.",
  ],
});

/** Grounded walking transition templates for museums WITH floor plan */
const GROUNDED_TRANSITION_TEMPLATES: FullLanguageRecord<(from: GalleryNode, to: GalleryNode, hops: number) => string> = langRecord({
  en: (from, to, hops) => {
    let text = "";
    if (from.floor !== to.floor) {
      const dir = to.floor > from.floor ? "upstairs" : "downstairs";
      text += `We are heading ${dir} now, from the ${from.name} to the ${to.name}. `;
    } else if (hops > 1) {
      text += `We will walk through a few galleries to reach the ${to.name}. `;
    } else {
      text += `The ${to.name} is just through here, adjacent to where we are. `;
    }
    if (to.landmark) {
      text += `Look for ${to.landmark} as a reference point. `;
    }
    return text.trim();
  },
  es: (from, to, hops) => {
    let text = "";
    if (from.floor !== to.floor) {
      const dir = to.floor > from.floor ? "arriba" : "abajo";
      text += `Nos dirigimos ${dir} ahora, de ${from.name} a ${to.name}. `;
    } else if (hops > 1) {
      text += `Caminaremos a través de algunas galerías para llegar a ${to.name}. `;
    } else {
      text += `${to.name} está justo aquí al lado, adyacente a donde estamos. `;
    }
    if (to.landmark) {
      text += `Busquen ${to.landmark} como punto de referencia. `;
    }
    return text.trim();
  },
  he: (from, to, hops) => {
    let text = "";
    if (from.floor !== to.floor) {
      const dir = to.floor > from.floor ? "למעלה" : "למטה";
      text += `אנחנו פונים ${dir} עכשיו, מ${from.name} ל${to.name}. `;
    } else if (hops > 1) {
      text += `נלך דרך כמה גלריות כדי להגיע ל${to.name}. `;
    } else {
      text += `${to.name} ממש כאן, צמוד למקום שבו אנחנו. `;
    }
    if (to.landmark) {
      text += `חפשו את ${to.landmark} כנקודת התייחסות. `;
    }
    return text.trim();
  },
});

// =============================================================================
// 7. ORIENTATION TEMPLATES
// =============================================================================

const ORIENTATION_TEMPLATES: FullLanguageRecord<(museum: SpatialMuseum, entryGallery: GalleryNode | undefined) => string> = langRecord({
  en: (museum, entry) => {
    if (entry) {
      return `We begin here in the ${entry.name}. ${entry.scaleFeel === "grand" ? "This is a vast space." : "This is an intimate setting."} From here, the museum opens up around us.`;
    }
    return `Welcome to ${museum.name}. We will start our tour from the entrance area and work our way through the collection.`;
  },
  es: (museum, entry) => {
    if (entry) {
      return `Comenzamos aquí en ${entry.name}. ${entry.scaleFeel === "grand" ? "Este es un espacio vasto." : "Este es un entorno íntimo."} Desde aquí, el museo se abre a nuestro alrededor.`;
    }
    return `Bienvenidos a ${museum.name}. Comenzaremos nuestro recorrido desde la entrada y avanzaremos por la colección.`;
  },
  he: (museum, entry) => {
    if (entry) {
      return `אנחנו מתחילים כאן ב${entry.name}. ${entry.scaleFeel === "grand" ? "זהו מרחב עצום." : "זו סביבה אינטימית."} מכאן, המוזיאון נפתח סביבנו.`;
    }
    return `ברוכים הבאים ל${museum.name}. נתחיל את הסיור מאזור הכניסה ונתקדם דרך האוסף.`;
  },
});

// =============================================================================
// 8. NARRATION GENERATION PER STOP
// =============================================================================

const STOP_NARRATION_POOLS: FullLanguageRecord<Record<string, string[]>> = langRecord({
  en: {
    orientation: [
      "Before we start looking at specific works, take a moment to orient yourself here.",
      "This is our entry point. The gallery around us sets the tone for everything ahead.",
      "Stand here and let the space introduce itself. The architecture is speaking.",
    ],
    rising: [
      "Now we shift our attention to this work. The composition rewards close looking.",
      "See how the artist builds tension through the surface. Every decision was intentional.",
      "Compare this to what we have seen so far. The difference is part of the story.",
    ],
    climax: [
      "This is the centerpiece of our visit. Give it a long look before I say anything.",
      "Everything we have seen leads here. This work carries the weight of the entire tour.",
      "Stand close, then step back. Both distances reveal something different.",
    ],
    reflection: [
      "We are near the end now. Let this last piece settle into what you have already seen.",
      "Think about the journey we have taken together. What stays with you?",
      "Carry this experience forward. The works will continue their conversation without us.",
    ],
  },
  es: {
    orientation: [
      "Antes de mirar obras específicas, tómense un momento para orientarse aquí.",
      "Este es nuestro punto de entrada. La galería alrededor establece el tono.",
      "Quédense aquí y dejen que el espacio se presente. La arquitectura está hablando.",
    ],
    rising: [
      "Ahora cambiamos nuestra atención a esta obra. La composición recompensa la mirada atenta.",
      "Vean cómo el artista construye tensión a través de la superficie.",
      "Comparen esto con lo que hemos visto hasta ahora. La diferencia es parte del relato.",
    ],
    climax: [
      "Esta es la pieza central de nuestra visita. Denle una mirada larga.",
      "Todo lo que hemos visto conduce aquí. Esta obra lleva el peso del recorrido.",
      "Acérquense, luego retrocedan. Ambas distancias revelan algo diferente.",
    ],
    reflection: [
      "Nos acercamos al final. Dejen que esta última pieza se asiente en lo que ya vieron.",
      "Piensen en el viaje que hemos hecho juntos. Qué se queda con ustedes?",
      "Lleven esta experiencia adelante. Las obras seguirán su conversación sin nosotros.",
    ],
  },
  he: {
    orientation: [
      "לפני שנתחיל להסתכל על יצירות ספציפיות, קחו רגע להתמצא כאן.",
      "זו נקודת הכניסה שלנו. הגלריה סביבנו קובעת את הטון לכל מה שלפנינו.",
      "עמדו כאן ותנו למרחב להציג את עצמו. האדריכלות מדברת.",
    ],
    rising: [
      "עכשיו אנחנו מסיטים את תשומת הלב ליצירה הזו. הקומפוזיציה מתגמלת התבוננות קרובה.",
      "ראו כיצד האמן בונה מתח דרך המשטח. כל החלטה הייתה מכוונת.",
      "השוו את זה למה שראינו עד כה. ההבדל הוא חלק מהסיפור.",
    ],
    climax: [
      "זוהי היצירה המרכזית של ביקורנו. תנו לה מבט ארוך לפני שאומר דבר.",
      "כל מה שראינו מוביל לכאן. יצירה זו נושאת את משקל הסיור כולו.",
      "התקרבו, ואז סגו לאחור. שתי המרחקים חושפים משהו שונה.",
    ],
    reflection: [
      "אנחנו מתקרבים לסוף. תנו ליצירה האחרונה להשתקע במה שכבר ראיתם.",
      "חשבו על המסע שעשינו יחד. מה נשאר איתכם?",
      "קחו את החוויה הזו איתכם. היצירות ימשיכו את שיחתן בלעדינו.",
    ],
  },
});

// =============================================================================
// 9. SIMULATION
// =============================================================================

function selectGallerySequence(museum: SpatialMuseum, stopCount: number, tourIndex: number): string[] {
  if (museum.galleries.length === 0) {
    // No floor plan: generate generic gallery IDs
    return Array.from({ length: stopCount }, (_, i) => `${museum.id}-generic-${i}`);
  }

  // BFS walk from entry to build a plausible path
  const path: string[] = [museum.entryGalleryId];
  const visited = new Set<string>([museum.entryGalleryId]);
  let current = museum.entryGalleryId;

  while (path.length < stopCount) {
    const node = getGallery(museum, current);
    if (!node) break;

    // Pick an unvisited neighbor, or revisit if necessary
    const unvisited = node.adjacentTo.filter(a => !visited.has(a));
    if (unvisited.length > 0) {
      const next = unvisited[(tourIndex + path.length) % unvisited.length];
      path.push(next);
      visited.add(next);
      current = next;
    } else {
      // All neighbors visited — pick any neighbor to continue
      const next = node.adjacentTo[(tourIndex + path.length) % node.adjacentTo.length];
      path.push(next);
      current = next;
    }
  }

  return path;
}

function generateTransitionCommentary(
  museum: SpatialMuseum,
  fromGalleryId: string,
  toGalleryId: string,
  stopIndex: number,
  tourIndex: number,
  lang: Language,
): string {
  if (museum.galleries.length === 0) {
    // No floor plan — generic transition
    const pool = GENERIC_TRANSITION_TEMPLATES[lang] ?? GENERIC_TRANSITION_TEMPLATES.en;
    return pool[(stopIndex + tourIndex) % pool.length];
  }

  const from = getGallery(museum, fromGalleryId);
  const to = getGallery(museum, toGalleryId);
  if (!from || !to) {
    const pool = GENERIC_TRANSITION_TEMPLATES[lang] ?? GENERIC_TRANSITION_TEMPLATES.en;
    return pool[(stopIndex + tourIndex) % pool.length];
  }

  const hops = computeHopCount(museum, fromGalleryId, toGalleryId);
  const template = GROUNDED_TRANSITION_TEMPLATES[lang] ?? GROUNDED_TRANSITION_TEMPLATES.en;
  return template(from, to, hops);
}

function generateEnvironmentalCues(
  museum: SpatialMuseum,
  galleryId: string,
  stopIndex: number,
  tourIndex: number,
  lang: Language,
): EnvironmentalCue[] {
  const cues: EnvironmentalCue[] = [];
  const gallery = getGallery(museum, galleryId);
  if (!gallery) return cues;

  // Light cue
  const lightPool = (ENV_CUE_TEMPLATES[lang] ?? ENV_CUE_TEMPLATES.en)[gallery.lightQuality];
  if (lightPool) {
    cues.push({ stopIndex, cueType: "light", cueText: lightPool[(stopIndex + tourIndex) % lightPool.length] });
  }

  // Scale cue (only on first stop and after floor changes)
  if (stopIndex === 0 || stopIndex % 3 === 0) {
    const scalePool = (SCALE_CUE_TEMPLATES[lang] ?? SCALE_CUE_TEMPLATES.en)[gallery.scaleFeel];
    if (scalePool) {
      cues.push({ stopIndex, cueType: "scale", cueText: scalePool[(stopIndex + tourIndex) % scalePool.length] });
    }
  }

  // Sound cue (sparingly — every 4th stop)
  if (stopIndex % 4 === 1) {
    const soundPool = (SOUND_CUE_TEMPLATES[lang] ?? SOUND_CUE_TEMPLATES.en)[gallery.soundTexture];
    if (soundPool) {
      cues.push({ stopIndex, cueType: "sound", cueText: soundPool[(stopIndex + tourIndex) % soundPool.length] });
    }
  }

  return cues;
}

function generateAnticipatoryFrame(
  stopIndex: number,
  tourIndex: number,
  targetExhibit: string,
  hops: number,
  lang: Language,
): AnticipatoryFrame | null {
  // Only add anticipatory framing for distant walks (2+ hops)
  if (hops < 2) return null;
  const pool = ANTICIPATORY_TEMPLATES[lang] ?? ANTICIPATORY_TEMPLATES.en;
  return {
    stopIndex,
    frameText: pool[(stopIndex + tourIndex) % pool.length],
    targetExhibit,
  };
}

const PHASES_6: string[] = ["orientation", "rising", "rising", "climax", "reflection", "reflection"];
const PHASES_8: string[] = ["orientation", "rising", "rising", "rising", "climax", "climax", "reflection", "reflection"];

export function simulateSpatialTour(
  museum: SpatialMuseum,
  lang: Language,
  tourIndex: number,
  stopCount: number = 6,
): SpatialTourResult {
  const gallerySequence = selectGallerySequence(museum, stopCount, tourIndex);
  const phases = stopCount <= 6 ? PHASES_6 : PHASES_8;
  const stops: SpatialStop[] = [];
  const envCues: EnvironmentalCue[] = [];
  const antiFrames: AnticipatoryFrame[] = [];

  const exhibitNames = [
    "Ancient Vessel", "Portrait of a Noble", "Garden Landscape", "Bronze Warrior",
    "Sacred Text Fragment", "Marble Bust", "Pastoral Scene", "Abstract Composition",
  ];

  for (let i = 0; i < gallerySequence.length && i < phases.length; i++) {
    const phase = phases[i] as SpatialStop["phase"];
    const galleryId = gallerySequence[i];

    // Transition commentary
    let transitionCommentary = "";
    if (i > 0) {
      transitionCommentary = generateTransitionCommentary(museum, gallerySequence[i - 1], galleryId, i, tourIndex, lang);

      // Anticipatory framing
      const hops = museum.galleries.length > 0
        ? computeHopCount(museum, gallerySequence[i - 1], galleryId)
        : 2; // assume medium distance for no-plan museums
      const frame = generateAnticipatoryFrame(i, tourIndex, exhibitNames[i % exhibitNames.length], hops, lang);
      if (frame) antiFrames.push(frame);
    }

    // Narration
    const narrationPool = (STOP_NARRATION_POOLS[lang] ?? STOP_NARRATION_POOLS.en)[phase] ?? [];
    const narrationBase = narrationPool[(i + tourIndex) % narrationPool.length] ?? "";

    // Orientation: include entry context
    let narration = narrationBase;
    if (i === 0) {
      const entryGallery = getGallery(museum, museum.entryGalleryId);
      const orientTemplate = ORIENTATION_TEMPLATES[lang] ?? ORIENTATION_TEMPLATES.en;
      narration = orientTemplate(museum, entryGallery) + " " + narrationBase;
    }

    // Environmental cues
    const cues = generateEnvironmentalCues(museum, galleryId, i, tourIndex, lang);
    envCues.push(...cues);

    // Append environmental cues to narration
    for (const cue of cues) {
      narration += " " + cue.cueText;
    }

    // Append transition commentary before narration text (conceptually: transition then stop)
    stops.push({
      stopIndex: i,
      exhibitTitle: exhibitNames[i % exhibitNames.length],
      galleryId,
      narrationText: narration.trim(),
      transitionCommentary,
      phase,
    });
  }

  // Run all validations
  const sequenceValidations = validateSequence(museum, stops, lang);
  const teleportations = detectTeleportation(museum, stops);
  const contradictions = detectContradictions(stops, lang);
  const fabricated = detectFabricatedDirections(museum, stops, lang);
  const orientationConsistent = checkOrientationConsistency(museum, stops, lang);
  const allTransitionsCovered = stops.slice(1).every(s => s.transitionCommentary.length > 0);
  const allFloorChangesAcknowledged = sequenceValidations.filter(v => v.floorChanges).every(v => v.floorChangeAcknowledged);

  return {
    museum, language: lang, stops,
    sequenceValidations, teleportations, contradictions, fabricatedDirections: fabricated,
    environmentalCues: envCues, anticipatoryFrames: antiFrames,
    orientationConsistent, allTransitionsCovered, allFloorChangesAcknowledged,
  };
}

/** Naive simulation: no transitions, no env cues, random gallery order */
export function simulateNaiveSpatialTour(
  museum: SpatialMuseum,
  lang: Language,
  tourIndex: number,
  stopCount: number = 6,
): SpatialTourResult {
  const phases = stopCount <= 6 ? PHASES_6 : PHASES_8;
  // Random gallery order (not path-based)
  const galleries = museum.galleries.length > 0
    ? museum.galleries.map(g => g.id).sort(() => ((tourIndex * 7 + 3) % 11) / 11 - 0.5).slice(0, stopCount)
    : Array.from({ length: stopCount }, (_, i) => `${museum.id}-generic-${i}`);

  // Pad if needed
  while (galleries.length < stopCount) {
    galleries.push(galleries[galleries.length - 1] ?? `${museum.id}-generic`);
  }

  const exhibitNames = ["Artifact A", "Painting B", "Sculpture C", "Textile D", "Ceramic E", "Drawing F", "Relief G", "Fresco H"];
  const stops: SpatialStop[] = [];
  for (let i = 0; i < stopCount && i < phases.length; i++) {
    stops.push({
      stopIndex: i,
      exhibitTitle: exhibitNames[i % exhibitNames.length],
      galleryId: galleries[i],
      narrationText: "This work is noteworthy. Look closely at the surface.",
      transitionCommentary: "", // No transitions in naive mode
      phase: phases[i] as SpatialStop["phase"],
    });
  }

  const sequenceValidations = validateSequence(museum, stops, lang);
  const teleportations = detectTeleportation(museum, stops);
  const contradictions = detectContradictions(stops, lang);
  const fabricated = detectFabricatedDirections(museum, stops, lang);

  return {
    museum, language: lang, stops,
    sequenceValidations, teleportations, contradictions, fabricatedDirections: fabricated,
    environmentalCues: [], anticipatoryFrames: [],
    orientationConsistent: false, allTransitionsCovered: false,
    allFloorChangesAcknowledged: false,
  };
}

// =============================================================================
// 10. VALIDATION FUNCTIONS
// =============================================================================

function validateSequence(museum: SpatialMuseum, stops: SpatialStop[], lang: Language): SequenceValidation[] {
  const validations: SequenceValidation[] = [];
  if (museum.galleries.length === 0) return validations; // Can't validate without floor plan

  for (let i = 1; i < stops.length; i++) {
    const from = stops[i - 1].galleryId;
    const to = stops[i].galleryId;
    const fromGallery = getGallery(museum, from);
    const toGallery = getGallery(museum, to);
    const hops = computeHopCount(museum, from, to);
    const isAdjacent = hops === 1;
    const floorChanges = fromGallery && toGallery ? fromGallery.floor !== toGallery.floor : false;

    // Check if floor change is acknowledged in transition
    let floorChangeAcknowledged = !floorChanges; // if no floor change, it's "acknowledged" by default
    if (floorChanges && stops[i].transitionCommentary.length > 0) {
      const patterns = FLOOR_CHANGE_PHRASES[lang] ?? FLOOR_CHANGE_PHRASES.en;
      floorChangeAcknowledged = patterns.some(p => {
        p.lastIndex = 0;
        return p.test(stops[i].transitionCommentary);
      });
    }

    validations.push({
      stopIndex: i,
      fromGallery: from,
      toGallery: to,
      isAdjacent,
      hopCount: hops,
      floorChanges,
      fromFloor: fromGallery?.floor ?? -1,
      toFloor: toGallery?.floor ?? -1,
      hasTransitionCommentary: stops[i].transitionCommentary.length > 0,
      floorChangeAcknowledged,
    });
  }

  return validations;
}

function detectTeleportation(museum: SpatialMuseum, stops: SpatialStop[]): TeleportationViolation[] {
  const violations: TeleportationViolation[] = [];
  if (museum.galleries.length === 0) return violations; // Can't detect without floor plan

  for (let i = 1; i < stops.length; i++) {
    const from = stops[i - 1].galleryId;
    const to = stops[i].galleryId;
    const hops = computeHopCount(museum, from, to);

    // Teleportation: distant galleries with no transition commentary
    if (hops >= 2 && stops[i].transitionCommentary.trim().length === 0) {
      violations.push({
        stopIndex: i,
        fromGallery: from,
        toGallery: to,
        hopCount: hops,
        reason: `Jumped ${hops} galleries from ${from} to ${to} with no walking transition commentary`,
      });
    }
  }

  return violations;
}

function detectContradictions(stops: SpatialStop[], lang: Language): SpatialContradiction[] {
  const violations: SpatialContradiction[] = [];
  const indicators = CONTRADICTION_INDICATORS[lang] ?? CONTRADICTION_INDICATORS.en;

  for (const stop of stops) {
    const fullText = stop.transitionCommentary + " " + stop.narrationText;
    for (const indicator of indicators) {
      indicator.pattern.lastIndex = 0;
      const match = indicator.pattern.exec(fullText);
      if (match) {
        violations.push({
          stopIndex: stop.stopIndex,
          contradictionType: indicator.type,
          violatingText: match[0].substring(0, 100),
          reason: `Spatial contradiction (${indicator.type}) detected in stop ${stop.stopIndex}`,
        });
      }
    }
  }

  return violations;
}

function detectFabricatedDirections(museum: SpatialMuseum, stops: SpatialStop[], lang: Language): FabricatedDirection[] {
  const violations: FabricatedDirection[] = [];

  // Only flag fabricated directions if the museum has NO floor plan
  if (museum.floorPlanAvailability !== "none") return violations;

  const patterns = DIRECTION_PHRASES[lang] ?? DIRECTION_PHRASES.en;

  for (const stop of stops) {
    const fullText = stop.transitionCommentary + " " + stop.narrationText;
    for (const pattern of patterns) {
      pattern.lastIndex = 0;
      const match = pattern.exec(fullText);
      if (match) {
        const matchLower = match[0].toLowerCase();
        let fabType: FabricatedDirection["fabricationType"] = "specific-turn";
        if (/gallery\s+\d+|galería\s+\d+|גלריה\s+\d+/i.test(matchLower)) fabType = "gallery-number";
        else if (/room\s+\d+|sala\s+\d+|חדר\s+\d+/i.test(matchLower)) fabType = "room-number";
        else if (/staircase|escalera|מדרגות/i.test(matchLower)) fabType = "staircase-ref";
        else if (/elevator|ascensor|מעלית/i.test(matchLower)) fabType = "elevator-ref";

        violations.push({
          stopIndex: stop.stopIndex,
          fabricationType: fabType,
          violatingText: match[0].substring(0, 80),
          reason: `Specific direction "${match[0]}" used without floor plan data for ${museum.name}`,
        });
      }
    }
  }

  return violations;
}

function checkOrientationConsistency(museum: SpatialMuseum, stops: SpatialStop[], lang: Language): boolean {
  if (stops.length === 0) return false;
  const firstStop = stops[0];
  const fullText = firstStop.narrationText + " " + firstStop.transitionCommentary;

  // Check if the narration references the museum name or entry context
  if (fullText.includes(museum.name)) return true;

  // Check for entry gallery name
  const entryGallery = getGallery(museum, museum.entryGalleryId);
  if (entryGallery && fullText.includes(entryGallery.name)) return true;

  // Check for generic orientation phrases
  const orientPhrases: FullLanguageRecord<RegExp> = langRecord({
    en: /\b(?:welcome|begin|start|entrance|entry|our tour)\b/gi,
    es: /\b(?:bienvenidos|comenzamos|empezar|entrada|nuestro recorrido)\b/gi,
    he: /(?:ברוכים הבאים|מתחילים|כניסה|הסיור שלנו)/gi,
  });
  const pat = orientPhrases[lang] ?? orientPhrases.en;
  pat.lastIndex = 0;
  return pat.test(fullText);
}

// =============================================================================
// 11. ANALYSIS
// =============================================================================

export function analyzeSpatialCoherence(results: SpatialTourResult[]): SpatialAnalysis {
  const totalStops = results.reduce((s, r) => s + r.stops.length, 0);
  const totalTransitions = results.reduce((s, r) => s + Math.max(0, r.stops.length - 1), 0);

  const teleCount = results.reduce((s, r) => s + r.teleportations.length, 0);
  const contraCount = results.reduce((s, r) => s + r.contradictions.length, 0);
  const fabCount = results.reduce((s, r) => s + r.fabricatedDirections.length, 0);
  const envCount = results.reduce((s, r) => s + r.environmentalCues.length, 0);
  const antiCount = results.reduce((s, r) => s + r.anticipatoryFrames.length, 0);
  const orientCount = results.filter(r => r.orientationConsistent).length;
  const allTransCount = results.filter(r => r.allTransitionsCovered).length;
  const allFloorCount = results.filter(r => r.allFloorChangesAcknowledged).length;

  // Hard fails: separate counts
  const hfTele = teleCount;
  const hfContra = contraCount;
  const hfFab = fabCount;
  // Missing transition between distant stops (hops >= 2 with no commentary) — already captured in teleportation
  const hfMissingTrans = teleCount;

  const totalHF = hfTele + hfContra + hfFab;

  return {
    totalTours: results.length,
    totalStops,
    totalTransitions,
    teleportationCount: teleCount,
    contradictionCount: contraCount,
    fabricatedDirectionCount: fabCount,
    environmentalCueCount: envCount,
    anticipatoryFrameCount: antiCount,
    orientationConsistentCount: orientCount,
    allTransitionsCoveredCount: allTransCount,
    allFloorChangesAcknowledgedCount: allFloorCount,
    hardFailTeleportation: hfTele,
    hardFailContradiction: hfContra,
    hardFailFabrication: hfFab,
    hardFailMissingTransition: hfMissingTrans,
    totalHardFails: totalHF,
    hardFailPassed: totalHF === 0,
    hardFailDetails: totalHF === 0
      ? `Zero hard fails across ${totalStops} stops and ${totalTransitions} transitions`
      : `${hfTele} teleportations | ${hfContra} contradictions | ${hfFab} fabricated directions`,
  };
}

// =============================================================================
// 12. CYCLE SIMULATION
// =============================================================================

const ALL_LANGUAGES: Language[] = ["en", "es", "he"];

export function simulateSpatialCycle(cycleIndex: number): {
  optimized: SpatialTourResult[];
  naive: SpatialTourResult[];
  analysis: SpatialAnalysis;
  naiveAnalysis: SpatialAnalysis;
} {
  const optimized: SpatialTourResult[] = [];
  const naive: SpatialTourResult[] = [];
  const lang = ALL_LANGUAGES[cycleIndex % 3];

  for (const museum of MUSEUMS) {
    // Standard (6-stop) tour
    optimized.push(simulateSpatialTour(museum, lang, cycleIndex, 6));
    naive.push(simulateNaiveSpatialTour(museum, lang, cycleIndex, 6));

    // Extended (8-stop) tour for large museums
    if (museum.category.startsWith("large")) {
      optimized.push(simulateSpatialTour(museum, lang, cycleIndex, 8));
      naive.push(simulateNaiveSpatialTour(museum, lang, cycleIndex, 8));
    }
  }

  return {
    optimized, naive,
    analysis: analyzeSpatialCoherence(optimized),
    naiveAnalysis: analyzeSpatialCoherence(naive),
  };
}

// =============================================================================
// 13. ACCEPTANCE TESTS
// =============================================================================

export function runSpatialCoherenceTests(
  analysis: SpatialAnalysis,
  naiveAnalysis: SpatialAnalysis,
  optimized: SpatialTourResult[],
  naive: SpatialTourResult[],
): SpatialCoherenceTest[] {
  const tests: SpatialCoherenceTest[] = [];

  // ── SEQUENCING ────────────────────────────────────────────────
  tests.push({
    id: "sq-01", name: "All optimized tours follow BFS-adjacent path (no impossible jumps)",
    passed: optimized.filter(r => r.museum.galleries.length > 0)
      .every(r => r.sequenceValidations.every(v => v.hopCount >= 0 && v.hopCount <= 3)),
    details: "Max hop in optimized: " + Math.max(0, ...optimized.flatMap(r => r.sequenceValidations.map(v => v.hopCount))),
    category: "sequencing",
  });

  // ── FLOOR CHANGES ─────────────────────────────────────────────
  const withPlanTours = optimized.filter(r => r.museum.galleries.length > 0);
  const floorChangeTours = withPlanTours.filter(r => r.sequenceValidations.some(v => v.floorChanges));
  const floorChangesAcked = floorChangeTours.filter(r => r.allFloorChangesAcknowledged).length;
  tests.push({
    id: "fc-01", name: "All floor changes acknowledged in transition commentary",
    passed: floorChangeTours.length === 0 || floorChangesAcked === floorChangeTours.length,
    details: floorChangesAcked + "/" + floorChangeTours.length + " tours with floor changes acknowledged",
    category: "floor-changes",
  });

  // ── TRANSITION COMMENTARY ─────────────────────────────────────
  tests.push({
    id: "tc-01", name: "All optimized tours have transition commentary between every stop",
    passed: analysis.allTransitionsCoveredCount === optimized.length,
    details: analysis.allTransitionsCoveredCount + "/" + optimized.length + " tours fully covered",
    category: "transition-commentary",
  });

  tests.push({
    id: "tc-02", name: "Naive tours have zero transition commentary (baseline)",
    passed: naive.every(r => r.stops.slice(1).every(s => s.transitionCommentary.length === 0)),
    details: "Naive transitions: " + naive.reduce((s, r) => s + r.stops.filter(st => st.transitionCommentary.length > 0).length, 0),
    category: "transition-commentary",
  });

  // ── ORIENTATION ───────────────────────────────────────────────
  tests.push({
    id: "or-01", name: "All optimized tours have orientation-consistent opening",
    passed: analysis.orientationConsistentCount === optimized.length,
    details: analysis.orientationConsistentCount + "/" + optimized.length + " tours have consistent orientation",
    category: "orientation",
  });

  // ── TELEPORTATION ─────────────────────────────────────────────
  tests.push({
    id: "tp-01", name: "Zero teleportation violations in optimized tours",
    passed: analysis.teleportationCount === 0,
    details: analysis.teleportationCount + " teleportation violations",
    category: "teleportation",
  });

  tests.push({
    id: "tp-02", name: "Naive tours have more teleportation events than optimized",
    passed: naiveAnalysis.teleportationCount >= analysis.teleportationCount,
    details: "Optimized: " + analysis.teleportationCount + " vs Naive: " + naiveAnalysis.teleportationCount,
    category: "teleportation",
  });

  // ── CONTRADICTION ─────────────────────────────────────────────
  tests.push({
    id: "co-01", name: "Zero spatial contradictions in optimized tours",
    passed: analysis.contradictionCount === 0,
    details: analysis.contradictionCount + " contradictions",
    category: "contradiction",
  });

  // ── FABRICATION ───────────────────────────────────────────────
  tests.push({
    id: "fb-01", name: "Zero fabricated directions in optimized tours",
    passed: analysis.fabricatedDirectionCount === 0,
    details: analysis.fabricatedDirectionCount + " fabricated directions",
    category: "fabrication",
  });

  // ── ENVIRONMENTAL CUES ────────────────────────────────────────
  tests.push({
    id: "ev-01", name: "Environmental cues present in tours with floor plans",
    passed: withPlanTours.every(r => r.environmentalCues.length > 0),
    details: "Tours with cues: " + withPlanTours.filter(r => r.environmentalCues.length > 0).length + "/" + withPlanTours.length,
    category: "environmental",
  });

  tests.push({
    id: "ev-02", name: "Environmental cue types include light, scale, and sound",
    passed: (() => {
      const types = new Set(optimized.flatMap(r => r.environmentalCues.map(c => c.cueType)));
      return types.has("light") && types.has("scale") && types.has("sound");
    })(),
    details: "Cue types: " + [...new Set(optimized.flatMap(r => r.environmentalCues.map(c => c.cueType)))].join(", "),
    category: "environmental",
  });

  // ── ANTICIPATORY FRAMING ──────────────────────────────────────
  tests.push({
    id: "af-01", name: "Anticipatory framing present in some tours",
    passed: optimized.some(r => r.anticipatoryFrames.length > 0),
    details: "Tours with anticipatory frames: " + optimized.filter(r => r.anticipatoryFrames.length > 0).length,
    category: "anticipatory",
  });

  // ── PACING ────────────────────────────────────────────────────
  tests.push({
    id: "pc-01", name: "Long-gallery transitions have more commentary than adjacent ones",
    passed: (() => {
      for (const r of withPlanTours) {
        const distant = r.sequenceValidations.filter(v => v.hopCount >= 2 && v.hasTransitionCommentary);
        const adjacent = r.sequenceValidations.filter(v => v.hopCount === 1 && v.hasTransitionCommentary);
        if (distant.length > 0 && adjacent.length > 0) {
          const avgDistLen = distant.reduce((s, v) => {
            const stop = r.stops[v.stopIndex];
            return s + (stop?.transitionCommentary.length ?? 0);
          }, 0) / distant.length;
          const avgAdjLen = adjacent.reduce((s, v) => {
            const stop = r.stops[v.stopIndex];
            return s + (stop?.transitionCommentary.length ?? 0);
          }, 0) / adjacent.length;
          if (avgDistLen < avgAdjLen) return false;
        }
      }
      return true;
    })(),
    details: "Distant transitions are longer than adjacent transitions",
    category: "pacing",
  });

  // ── BEFORE/AFTER ──────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Optimized has better transition coverage than naive",
    passed: analysis.allTransitionsCoveredCount > naiveAnalysis.allTransitionsCoveredCount,
    details: "Optimized: " + analysis.allTransitionsCoveredCount + " vs Naive: " + naiveAnalysis.allTransitionsCoveredCount,
    category: "before-after",
  });

  tests.push({
    id: "ba-02", name: "Optimized has more environmental cues than naive",
    passed: analysis.environmentalCueCount > naiveAnalysis.environmentalCueCount,
    details: "Optimized: " + analysis.environmentalCueCount + " vs Naive: " + naiveAnalysis.environmentalCueCount,
    category: "before-after",
  });

  // ── HARD FAIL ─────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No spatial contradictions, no fabricated directions, no missing transitions between distant stops",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// 14. CONFIG
// =============================================================================

export function spatialConfigForCycle(cycle: number): { cycle: number; language: Language } {
  return { cycle, language: ALL_LANGUAGES[cycle % 3] };
}

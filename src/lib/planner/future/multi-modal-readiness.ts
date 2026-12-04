/**
 * =============================================================================
 * MULTI-MODAL READINESS
 * =============================================================================
 *
 * Agent S29: Ensures the planner architecture is modality-agnostic.
 * Narration, interaction, and spatial content must flow through an
 * abstraction layer that can deliver to text, audio, AR overlay, or
 * visual recognition pipeline without rewriting the planner.
 *
 * THREE ADDITIONS:
 *
 *   1. INTERFACE ABSTRACTION LAYER — Every narration output goes through
 *      a `ModalityEnvelope` that separates content from delivery. The
 *      planner produces envelopes; renderers consume them.
 *
 *   2. VISUAL RECOGNITION EVENT SCHEMA — Structured placeholder for
 *      camera/CV events: exhibit detection, detail focus, gesture
 *      recognition. These feed INTO the planner as inputs.
 *
 *   3. AR-COMPATIBLE DIRECTIONAL DESCRIPTOR FRAMEWORK — Spatial
 *      directions as structured data (bearing, distance, elevation,
 *      landmark references) rather than prose. AR renderers can
 *      convert these to overlay arrows, text, or haptic cues.
 *
 * HARD FAIL:
 *   Hardcoding text-only assumptions into the planner — any narration
 *   output that lacks modality metadata, any spatial directive that
 *   is unstructured prose without AR-ready fields, any recognition
 *   event without schema compliance.
 *
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../../i18n/languages";

// =============================================================================
// 1. MODALITY TYPES
// =============================================================================

/** Supported output modalities */
export type OutputModality = "text" | "audio" | "ar-overlay" | "haptic" | "visual-highlight";

/** Supported input modalities */
export type InputModality = "text-query" | "voice-query" | "camera-scan" | "gesture" | "gaze-tracking" | "location-beacon";

/** Content type tags */
export type ContentType =
  | "narration"
  | "micro-prompt"
  | "recall-callback"
  | "predictive-question"
  | "spatial-directive"
  | "observation-invitation"
  | "transition"
  | "annotation";

// =============================================================================
// 2. INTERFACE ABSTRACTION LAYER — ModalityEnvelope
// =============================================================================

/**
 * The core abstraction: every piece of planner output is wrapped in
 * a ModalityEnvelope. This separates WHAT is said from HOW it's
 * delivered.
 */
export interface ModalityEnvelope {
  /** Unique envelope ID */
  id: string;
  /** Content type */
  contentType: ContentType;
  /** The content payload — modality-agnostic */
  payload: ContentPayload;
  /** Which modalities this content CAN be delivered through */
  supportedModalities: OutputModality[];
  /** Preferred/default modality */
  preferredModality: OutputModality;
  /** Language */
  language: Language;
  /** Stop index (if stop-specific) */
  stopIndex?: number;
  /** Timing hint (seconds into stop) */
  timingHint?: number;
  /** Duration hint (seconds) */
  durationHint?: number;
  /** Priority (0 = required, 1 = important, 2 = optional) */
  priority: 0 | 1 | 2;
  /** AR-specific data (if applicable) */
  arDirective?: ARDirectionalDescriptor;
  /** Visual recognition trigger (if applicable) */
  recognitionTrigger?: VisualRecognitionEvent;
}

/**
 * Content payload — the actual content, structured for multi-modal
 * delivery. Text is always present as the base; other fields are
 * modality-specific enrichments.
 */
export interface ContentPayload {
  /** Base text — always present (accessibility fallback) */
  text: string;
  /** SSML-annotated version for audio/TTS */
  ssml?: string;
  /** Short label for AR overlay (≤ 40 chars) */
  arLabel?: string;
  /** Icon identifier for AR overlay */
  arIcon?: string;
  /** Haptic pattern identifier */
  hapticPattern?: string;
  /** Visual highlight region (normalized coordinates) */
  highlightRegion?: BoundingBox;
}

/** Normalized bounding box (0-1 coordinates relative to image/viewport) */
export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  confidence: number;
}

// =============================================================================
// 3. VISUAL RECOGNITION EVENT SCHEMA
// =============================================================================

/** Types of visual recognition events */
export type RecognitionEventType =
  | "exhibit-detected"
  | "detail-focus"
  | "label-scanned"
  | "gesture-recognized"
  | "gaze-dwell"
  | "proximity-trigger";

/**
 * A visual recognition event — input FROM the device's camera/sensors
 * INTO the planner.
 */
export interface VisualRecognitionEvent {
  /** Event type */
  eventType: RecognitionEventType;
  /** ISO timestamp */
  timestamp: string;
  /** Confidence (0-1) */
  confidence: number;
  /** Matched exhibit ID (if applicable) */
  exhibitId?: string;
  /** Matched exhibit title (if applicable) */
  exhibitTitle?: string;
  /** Bounding box of detected region */
  boundingBox?: BoundingBox;
  /** Detail focus area name (e.g., "face", "signature", "brushwork") */
  detailFocus?: string;
  /** Extracted text (for label scans) */
  extractedText?: string;
  /** Gesture type (for gesture recognition) */
  gestureType?: string;
  /** Dwell time in seconds (for gaze tracking) */
  dwellTime?: number;
  /** Raw sensor data reference (not the data itself — just an ID) */
  sensorDataRef?: string;
  /** Input modality that produced this event */
  inputModality: InputModality;
}

/**
 * Schema validation for recognition events — ensures all events
 * conform to the schema before entering the planner pipeline.
 */
export interface RecognitionSchemaValidation {
  valid: boolean;
  violations: string[];
}

export function validateRecognitionEvent(event: VisualRecognitionEvent): RecognitionSchemaValidation {
  const violations: string[] = [];

  if (!event.eventType) violations.push("Missing eventType");
  if (!event.timestamp) violations.push("Missing timestamp");
  if (event.confidence < 0 || event.confidence > 1) violations.push(`Confidence ${event.confidence} out of range [0,1]`);
  if (!event.inputModality) violations.push("Missing inputModality");

  // Type-specific validations
  if (event.eventType === "exhibit-detected" && !event.exhibitId) {
    violations.push("exhibit-detected event requires exhibitId");
  }
  if (event.eventType === "label-scanned" && !event.extractedText) {
    violations.push("label-scanned event requires extractedText");
  }
  if (event.eventType === "detail-focus" && !event.detailFocus) {
    violations.push("detail-focus event requires detailFocus");
  }
  if (event.eventType === "gesture-recognized" && !event.gestureType) {
    violations.push("gesture-recognized event requires gestureType");
  }
  if (event.eventType === "gaze-dwell" && (event.dwellTime === undefined || event.dwellTime < 0)) {
    violations.push("gaze-dwell event requires non-negative dwellTime");
  }
  if (event.boundingBox) {
    const bb = event.boundingBox;
    if (bb.x < 0 || bb.x > 1 || bb.y < 0 || bb.y > 1) {
      violations.push("BoundingBox coordinates out of [0,1] range");
    }
    if (bb.width < 0 || bb.width > 1 || bb.height < 0 || bb.height > 1) {
      violations.push("BoundingBox dimensions out of [0,1] range");
    }
    if (bb.confidence < 0 || bb.confidence > 1) {
      violations.push("BoundingBox confidence out of [0,1] range");
    }
  }

  return { valid: violations.length === 0, violations };
}

// =============================================================================
// 4. AR-COMPATIBLE DIRECTIONAL DESCRIPTOR FRAMEWORK
// =============================================================================

/** Cardinal direction for orientation */
export type CardinalDirection = "N" | "NE" | "E" | "SE" | "S" | "SW" | "W" | "NW";

/** Relative direction from visitor's facing */
export type RelativeDirection = "ahead" | "slight-left" | "left" | "sharp-left" | "behind" | "sharp-right" | "right" | "slight-right" | "above" | "below";

/** Elevation change */
export type ElevationChange = "same-level" | "up-stairs" | "down-stairs" | "up-elevator" | "down-elevator" | "up-ramp" | "down-ramp";

/**
 * AR-compatible directional descriptor — structured spatial data
 * that can be rendered as AR arrows, text descriptions, or haptic
 * guidance.
 */
export interface ARDirectionalDescriptor {
  /** Relative direction from visitor's current facing */
  relativeDirection: RelativeDirection;
  /** Approximate distance in meters */
  distanceMeters: number;
  /** Compass bearing (0-360, 0 = North) */
  compassBearing?: number;
  /** Cardinal direction shorthand */
  cardinalDirection?: CardinalDirection;
  /** Elevation change */
  elevation: ElevationChange;
  /** Nearest landmark for human-readable reference */
  landmarkRef?: string;
  /** Floor number (if multi-floor) */
  floor?: number;
  /** Gallery/room identifier */
  galleryId?: string;
  /** Gallery name (human-readable) */
  galleryName?: string;
  /** Localized prose fallback (for text/audio modality) */
  proseFallback: FullLanguageRecord<string>;
}

// =============================================================================
// 5. TEXT-ONLY ASSUMPTION DETECTION (Hard Fail)
// =============================================================================

export interface TextOnlyViolation {
  envelopeId: string;
  contentType: ContentType;
  reason: string;
}

/**
 * Detect hardcoded text-only assumptions:
 *   - Missing supportedModalities or only ["text"]
 *   - Missing preferredModality
 *   - Spatial directives without arDirective
 *   - No arLabel on content that should be AR-renderable
 *   - Recognition events without schema compliance
 */
export function detectTextOnlyAssumptions(envelopes: ModalityEnvelope[]): TextOnlyViolation[] {
  const violations: TextOnlyViolation[] = [];

  for (const env of envelopes) {
    // Every envelope must list supported modalities
    if (!env.supportedModalities || env.supportedModalities.length === 0) {
      violations.push({
        envelopeId: env.id,
        contentType: env.contentType,
        reason: "No supported modalities — text-only assumption",
      });
    }

    // Envelopes must support at least 2 modalities (text + one other)
    if (env.supportedModalities && env.supportedModalities.length < 2) {
      violations.push({
        envelopeId: env.id,
        contentType: env.contentType,
        reason: `Only ${env.supportedModalities.join(",")} — must support ≥2 modalities`,
      });
    }

    // Spatial directives must have AR descriptor
    if (env.contentType === "spatial-directive" && !env.arDirective) {
      violations.push({
        envelopeId: env.id,
        contentType: env.contentType,
        reason: "Spatial directive without AR directional descriptor",
      });
    }

    // AR-overlay-capable content must have arLabel
    if (env.supportedModalities?.includes("ar-overlay") && !env.payload.arLabel) {
      violations.push({
        envelopeId: env.id,
        contentType: env.contentType,
        reason: "AR-overlay supported but no arLabel in payload",
      });
    }

    // Audio-capable content should have SSML
    if (env.supportedModalities?.includes("audio") && !env.payload.ssml) {
      violations.push({
        envelopeId: env.id,
        contentType: env.contentType,
        reason: "Audio supported but no SSML in payload",
      });
    }

    // Recognition triggers must validate
    if (env.recognitionTrigger) {
      const validation = validateRecognitionEvent(env.recognitionTrigger);
      if (!validation.valid) {
        violations.push({
          envelopeId: env.id,
          contentType: env.contentType,
          reason: `Recognition event schema violation: ${validation.violations.join("; ")}`,
        });
      }
    }
  }

  return violations;
}

// =============================================================================
// 6. ENVELOPE GENERATION — Multi-modal wrapper around planner outputs
// =============================================================================

interface StopData {
  index: number;
  title: string;
  phase: string;
  gallery?: string;
  floor?: number;
}

const GALLERY_DATA: Record<number, { gallery: string; floor: number; bearing: number; distance: number; landmark: string }> = {
  0: { gallery: "European Paintings", floor: 2, bearing: 0, distance: 0, landmark: "main entrance" },
  1: { gallery: "Ancient Near East", floor: 1, bearing: 45, distance: 30, landmark: "the stone lions" },
  2: { gallery: "Italian Renaissance", floor: 2, bearing: 90, distance: 25, landmark: "the marble archway" },
  3: { gallery: "Dutch Golden Age", floor: 2, bearing: 135, distance: 40, landmark: "the Vermeer room" },
  4: { gallery: "Romantic Landscapes", floor: 2, bearing: 180, distance: 35, landmark: "the panorama hall" },
  5: { gallery: "Impressionist Wing", floor: 3, bearing: 270, distance: 50, landmark: "the garden terrace" },
  6: { gallery: "Grand Gallery", floor: 2, bearing: 0, distance: 20, landmark: "the central rotunda" },
  7: { gallery: "Modern Wing", floor: 3, bearing: 315, distance: 45, landmark: "the glass bridge" },
  8: { gallery: "Intimate Chambers", floor: 2, bearing: 90, distance: 15, landmark: "the quiet alcove" },
  9: { gallery: "Contemporary Hall", floor: 1, bearing: 180, distance: 55, landmark: "the exit atrium" },
};

function bearingToCardinal(bearing: number): CardinalDirection {
  const dirs: CardinalDirection[] = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(bearing / 45) % 8];
}

function bearingToRelative(bearing: number, fromBearing: number): RelativeDirection {
  const diff = ((bearing - fromBearing) + 360) % 360;
  if (diff <= 22.5 || diff > 337.5) return "ahead";
  if (diff <= 67.5) return "slight-right";
  if (diff <= 112.5) return "right";
  if (diff <= 157.5) return "sharp-right";
  if (diff <= 202.5) return "behind";
  if (diff <= 247.5) return "sharp-left";
  if (diff <= 292.5) return "left";
  return "slight-left";
}

function toSSML(text: string): string {
  // Simplified SSML wrapping — add pauses at punctuation
  let ssml = `<speak>${text}</speak>`;
  ssml = ssml.replace(/\. /g, '. <break time="300ms"/> ');
  ssml = ssml.replace(/ — /g, ' <break time="200ms"/> ');
  ssml = ssml.replace(/\? /g, '? <break time="400ms"/> ');
  return ssml;
}

function toArLabel(text: string): string {
  // Truncate to 40 chars for AR overlay
  if (text.length <= 40) return text;
  return text.substring(0, 37) + "...";
}

export function generateModalityEnvelopes(
  stops: StopData[],
  language: Language = "en",
): ModalityEnvelope[] {
  const envelopes: ModalityEnvelope[] = [];
  let prevBearing = 0;

  for (const stop of stops) {
    const gd = GALLERY_DATA[stop.index] ?? { gallery: "Gallery", floor: 1, bearing: 0, distance: 10, landmark: "the corridor" };

    // ── Narration envelope ────────────────────────────────────────
    const narrationText = getNarrationText(stop, language);
    envelopes.push({
      id: `env-narr-${stop.index}`,
      contentType: "narration",
      payload: {
        text: narrationText,
        ssml: toSSML(narrationText),
        arLabel: toArLabel(stop.title),
        arIcon: "narration-bubble",
      },
      supportedModalities: ["text", "audio", "ar-overlay"],
      preferredModality: "audio",
      language,
      stopIndex: stop.index,
      timingHint: 0,
      durationHint: 30,
      priority: 0,
    });

    // ── Transition / spatial directive (not for first stop) ──────
    if (stop.index > 0) {
      const transText = getTransitionText(stop, gd, language);
      const elevation: ElevationChange = (() => {
        const prevFloor = (GALLERY_DATA[stop.index - 1] ?? { floor: 1 }).floor;
        if (gd.floor > prevFloor) return "up-stairs";
        if (gd.floor < prevFloor) return "down-stairs";
        return "same-level";
      })();

      envelopes.push({
        id: `env-trans-${stop.index}`,
        contentType: "spatial-directive",
        payload: {
          text: transText,
          ssml: toSSML(transText),
          arLabel: toArLabel(`→ ${gd.gallery}`),
          arIcon: "direction-arrow",
          hapticPattern: "gentle-pulse",
        },
        supportedModalities: ["text", "audio", "ar-overlay", "haptic"],
        preferredModality: "ar-overlay",
        language,
        stopIndex: stop.index,
        timingHint: -1,
        priority: 1,
        arDirective: {
          relativeDirection: bearingToRelative(gd.bearing, prevBearing),
          distanceMeters: gd.distance,
          compassBearing: gd.bearing,
          cardinalDirection: bearingToCardinal(gd.bearing),
          elevation,
          landmarkRef: gd.landmark,
          floor: gd.floor,
          galleryId: `gallery-${stop.index}`,
          galleryName: gd.gallery,
          proseFallback: langRecord({
            en: transText,
            es: getTransitionText(stop, gd, "es"),
            he: getTransitionText(stop, gd, "he"),
          }),
        },
      });
    }

    // ── Annotation envelope (exhibit detail) ─────────────────────
    const annotText = getAnnotationText(stop, language);
    envelopes.push({
      id: `env-annot-${stop.index}`,
      contentType: "annotation",
      payload: {
        text: annotText,
        ssml: toSSML(annotText),
        arLabel: toArLabel("Detail"),
        arIcon: "magnify",
        highlightRegion: { x: 0.3, y: 0.2, width: 0.4, height: 0.3, confidence: 0.85 },
      },
      supportedModalities: ["text", "audio", "ar-overlay", "visual-highlight"],
      preferredModality: "visual-highlight",
      language,
      stopIndex: stop.index,
      timingHint: 15,
      durationHint: 10,
      priority: 2,
      recognitionTrigger: {
        eventType: "detail-focus",
        timestamp: new Date().toISOString(),
        confidence: 0.85,
        exhibitId: `exhibit-${stop.index}`,
        exhibitTitle: stop.title,
        detailFocus: "primary-subject",
        inputModality: "camera-scan",
        boundingBox: { x: 0.3, y: 0.2, width: 0.4, height: 0.3, confidence: 0.85 },
      },
    });

    prevBearing = gd.bearing;
  }

  return envelopes;
}

// =============================================================================
// 7. NAIVE GENERATION — text-only assumptions
// =============================================================================

export function generateNaiveEnvelopes(
  stops: StopData[],
  language: Language = "en",
): ModalityEnvelope[] {
  const envelopes: ModalityEnvelope[] = [];

  for (const stop of stops) {
    // Text-only narration — no SSML, no AR label, only text modality
    envelopes.push({
      id: `naive-narr-${stop.index}`,
      contentType: "narration",
      payload: { text: `This is stop ${stop.index}: ${stop.title}.` },
      supportedModalities: ["text"],
      preferredModality: "text",
      language,
      stopIndex: stop.index,
      priority: 0,
    });

    // Text-only spatial — prose without AR directive
    if (stop.index > 0) {
      envelopes.push({
        id: `naive-trans-${stop.index}`,
        contentType: "spatial-directive",
        payload: { text: `Walk to the next gallery for ${stop.title}.` },
        supportedModalities: ["text"],
        preferredModality: "text",
        language,
        stopIndex: stop.index,
        priority: 1,
      });
    }

    // Text-only annotation — no visual highlight, no recognition
    envelopes.push({
      id: `naive-annot-${stop.index}`,
      contentType: "annotation",
      payload: { text: `Look at the details of ${stop.title}.` },
      supportedModalities: ["text"],
      preferredModality: "text",
      language,
      stopIndex: stop.index,
      priority: 2,
    });
  }

  return envelopes;
}

// =============================================================================
// 8. LOCALIZED TEXT HELPERS
// =============================================================================

function getNarrationText(stop: StopData, lang: Language): string {
  const texts: FullLanguageRecord<(s: StopData) => string> = langRecord({
    en: (s) => `Welcome to ${s.title}. This work invites close attention — notice how the composition guides your eye across the surface.`,
    es: (s) => `Bienvenidos a ${s.title}. Esta obra invita a una atención cercana — observa cómo la composición guía tu mirada a través de la superficie.`,
    he: (s) => `ברוכים הבאים ל${s.title}. יצירה זו מזמינה התבוננות מקרוב — שימו לב כיצד הקומפוזיציה מנחה את עיניכם על פני השטח.`,
  });
  return (texts[lang] ?? texts.en)(stop);
}

function getTransitionText(stop: StopData, gd: { gallery: string; distance: number; landmark: string }, lang: Language): string {
  const texts: FullLanguageRecord<string> = langRecord({
    en: `Head toward ${gd.landmark} — about ${gd.distance} meters — to reach the ${gd.gallery} for ${stop.title}.`,
    es: `Dirígete hacia ${gd.landmark} — unos ${gd.distance} metros — para llegar a ${gd.gallery} y ver ${stop.title}.`,
    he: `פנו לכיוון ${gd.landmark} — כ-${gd.distance} מטרים — כדי להגיע ל${gd.gallery} ולראות את ${stop.title}.`,
  });
  return texts[lang] ?? texts.en;
}

function getAnnotationText(stop: StopData, lang: Language): string {
  const texts: FullLanguageRecord<string> = langRecord({
    en: `Focus on the central detail of ${stop.title} — the technique here reveals the artist's intention.`,
    es: `Enfócate en el detalle central de ${stop.title} — la técnica aquí revela la intención del artista.`,
    he: `התמקדו בפרט המרכזי של ${stop.title} — הטכניקה כאן חושפת את כוונת האמן.`,
  });
  return texts[lang] ?? texts.en;
}

// =============================================================================
// 9. ANALYSIS
// =============================================================================

export interface MultiModalAnalysis {
  totalEnvelopes: number;
  byContentType: Record<ContentType, number>;
  byModality: Record<OutputModality, number>;
  avgModalitiesPerEnvelope: number;
  arDirectiveCount: number;
  recognitionEventCount: number;
  recognitionValidationErrors: number;
  textOnlyViolations: TextOnlyViolation[];
  naiveTextOnlyViolations: number;
  optimizedTextOnlyViolations: number;
  hardFailPassed: boolean;
  hardFailDetails: string;
}

export function analyzeMultiModal(
  envelopes: ModalityEnvelope[],
  naiveEnvelopes: ModalityEnvelope[],
): MultiModalAnalysis {
  const byContentType: Record<string, number> = {};
  const byModality: Record<string, number> = {};
  let totalModalities = 0;
  let arDirCount = 0;
  let recogCount = 0;
  let recogErrors = 0;

  for (const env of envelopes) {
    byContentType[env.contentType] = (byContentType[env.contentType] ?? 0) + 1;
    for (const mod of env.supportedModalities) {
      byModality[mod] = (byModality[mod] ?? 0) + 1;
    }
    totalModalities += env.supportedModalities.length;
    if (env.arDirective) arDirCount++;
    if (env.recognitionTrigger) {
      recogCount++;
      const v = validateRecognitionEvent(env.recognitionTrigger);
      if (!v.valid) recogErrors++;
    }
  }

  const optViolations = detectTextOnlyAssumptions(envelopes);
  const naiveViolations = detectTextOnlyAssumptions(naiveEnvelopes);

  const hardFailPassed = optViolations.length === 0;

  return {
    totalEnvelopes: envelopes.length,
    byContentType: byContentType as Record<ContentType, number>,
    byModality: byModality as Record<OutputModality, number>,
    avgModalitiesPerEnvelope: envelopes.length > 0 ? totalModalities / envelopes.length : 0,
    arDirectiveCount: arDirCount,
    recognitionEventCount: recogCount,
    recognitionValidationErrors: recogErrors,
    textOnlyViolations: optViolations,
    naiveTextOnlyViolations: naiveViolations.length,
    optimizedTextOnlyViolations: optViolations.length,
    hardFailPassed,
    hardFailDetails: hardFailPassed
      ? `Zero text-only assumptions across ${envelopes.length} envelopes`
      : `${optViolations.length} text-only violation(s): ${optViolations.map(v => v.reason).join("; ")}`,
  };
}

// =============================================================================
// 10. CYCLE SIMULATION
// =============================================================================

export function simulateMultiModalCycle(language: Language): {
  envelopes: ModalityEnvelope[];
  naiveEnvelopes: ModalityEnvelope[];
  analysis: MultiModalAnalysis;
} {
  const stops: StopData[] = [
    { index: 0, title: "Gallery Entrance Hall", phase: "orientation", gallery: "European Paintings", floor: 2 },
    { index: 1, title: "Ancient Stele Fragment", phase: "orientation", gallery: "Ancient Near East", floor: 1 },
    { index: 2, title: "Renaissance Madonna", phase: "rising", gallery: "Italian Renaissance", floor: 2 },
    { index: 3, title: "Baroque Still Life", phase: "rising", gallery: "Dutch Golden Age", floor: 2 },
    { index: 4, title: "Romantic Landscape", phase: "rising", gallery: "Romantic Landscapes", floor: 2 },
    { index: 5, title: "Impressionist Garden", phase: "rising", gallery: "Impressionist Wing", floor: 3 },
    { index: 6, title: "Masterwork: The Night Watch", phase: "climax", gallery: "Grand Gallery", floor: 2 },
    { index: 7, title: "Abstract Explosion", phase: "climax", gallery: "Modern Wing", floor: 3 },
    { index: 8, title: "Quiet Interior", phase: "reflection", gallery: "Intimate Chambers", floor: 2 },
    { index: 9, title: "Final Gallery: Contemporary Response", phase: "reflection", gallery: "Contemporary Hall", floor: 1 },
  ];

  const envelopes = generateModalityEnvelopes(stops, language);
  const naiveEnvelopes = generateNaiveEnvelopes(stops, language);
  const analysis = analyzeMultiModal(envelopes, naiveEnvelopes);

  return { envelopes, naiveEnvelopes, analysis };
}

// =============================================================================
// 11. ACCEPTANCE TESTS
// =============================================================================

export interface MultiModalTest {
  id: string;
  name: string;
  passed: boolean;
  details: string;
  category: "abstraction-layer" | "visual-recognition" | "ar-directional" | "modality-coverage" | "before-after" | "hard-fail";
}

export function runMultiModalTests(
  envelopes: ModalityEnvelope[],
  naiveEnvelopes: ModalityEnvelope[],
  analysis: MultiModalAnalysis,
): MultiModalTest[] {
  const tests: MultiModalTest[] = [];

  // ── ABSTRACTION LAYER ─────────────────────────────────────────────
  tests.push({
    id: "al-01", name: "All outputs wrapped in ModalityEnvelope",
    passed: envelopes.every(e => e.id && e.contentType && e.payload && e.supportedModalities),
    details: `${envelopes.length} envelopes with complete structure`,
    category: "abstraction-layer",
  });

  tests.push({
    id: "al-02", name: "Every envelope supports ≥2 modalities",
    passed: envelopes.every(e => e.supportedModalities.length >= 2),
    details: `Avg modalities: ${analysis.avgModalitiesPerEnvelope.toFixed(1)}`,
    category: "abstraction-layer",
  });

  tests.push({
    id: "al-03", name: "All envelopes have base text + at least one enrichment",
    passed: envelopes.every(e => e.payload.text && (e.payload.ssml || e.payload.arLabel || e.payload.hapticPattern || e.payload.highlightRegion)),
    details: "All payloads have text + enrichment",
    category: "abstraction-layer",
  });

  // ── VISUAL RECOGNITION ────────────────────────────────────────────
  tests.push({
    id: "vr-01", name: "Visual recognition events present",
    passed: analysis.recognitionEventCount > 0,
    details: `${analysis.recognitionEventCount} recognition events`,
    category: "visual-recognition",
  });

  tests.push({
    id: "vr-02", name: "All recognition events pass schema validation",
    passed: analysis.recognitionValidationErrors === 0,
    details: `${analysis.recognitionValidationErrors} validation errors`,
    category: "visual-recognition",
  });

  tests.push({
    id: "vr-03", name: "Recognition events have required type-specific fields",
    passed: envelopes
      .filter(e => e.recognitionTrigger)
      .every(e => validateRecognitionEvent(e.recognitionTrigger!).valid),
    details: "All recognition triggers schema-valid",
    category: "visual-recognition",
  });

  // ── AR DIRECTIONAL ────────────────────────────────────────────────
  tests.push({
    id: "ar-01", name: "Spatial directives have AR descriptors",
    passed: envelopes
      .filter(e => e.contentType === "spatial-directive")
      .every(e => e.arDirective !== undefined),
    details: `${analysis.arDirectiveCount} AR directives`,
    category: "ar-directional",
  });

  tests.push({
    id: "ar-02", name: "AR descriptors have structured fields (direction, distance, elevation)",
    passed: envelopes
      .filter(e => e.arDirective)
      .every(e => {
        const ad = e.arDirective!;
        return ad.relativeDirection && ad.distanceMeters > 0 && ad.elevation && ad.proseFallback;
      }),
    details: "All AR descriptors fully structured",
    category: "ar-directional",
  });

  tests.push({
    id: "ar-03", name: "AR descriptors include prose fallback in all languages",
    passed: envelopes
      .filter(e => e.arDirective)
      .every(e => {
        const pf = e.arDirective!.proseFallback;
        return pf.en && pf.es && pf.he;
      }),
    details: "All AR descriptors have EN/ES/HE prose fallbacks",
    category: "ar-directional",
  });

  // ── MODALITY COVERAGE ─────────────────────────────────────────────
  const allModalities = new Set(envelopes.flatMap(e => e.supportedModalities));
  tests.push({
    id: "mc-01", name: "At least 4 output modalities supported across tour",
    passed: allModalities.size >= 4,
    details: `Modalities: ${[...allModalities].join(", ")}`,
    category: "modality-coverage",
  });

  tests.push({
    id: "mc-02", name: "Audio modality has SSML for all narration envelopes",
    passed: envelopes
      .filter(e => e.contentType === "narration")
      .every(e => e.payload.ssml && e.payload.ssml.includes("<speak>")),
    details: "All narration envelopes have SSML",
    category: "modality-coverage",
  });

  // ── BEFORE/AFTER ──────────────────────────────────────────────────
  tests.push({
    id: "ba-01", name: "Optimized has fewer text-only violations than naive",
    passed: analysis.optimizedTextOnlyViolations < analysis.naiveTextOnlyViolations,
    details: `Optimized: ${analysis.optimizedTextOnlyViolations} / Naive: ${analysis.naiveTextOnlyViolations}`,
    category: "before-after",
  });

  // ── HARD FAIL ─────────────────────────────────────────────────────
  tests.push({
    id: "hf-01", name: "HARD FAIL: No text-only assumptions hardcoded into planner",
    passed: analysis.hardFailPassed,
    details: analysis.hardFailDetails,
    category: "hard-fail",
  });

  return tests;
}

// =============================================================================
// CONFIG
// =============================================================================

export function multiModalConfigForCycle(cycle: number): { cycle: number; language: Language } {
  const langs: Language[] = ["en", "es", "he"];
  return { cycle, language: langs[cycle % 3] };
}

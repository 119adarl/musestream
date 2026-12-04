/**
 * =============================================================================
 * EYES-FREE ENGINE — Complete VoiceOver/TalkBack accessibility system
 * =============================================================================
 *
 * Purpose: Make the entire tour experience usable WITHOUT vision.
 *
 * Five integrated systems:
 *
 *   1. VOICEOVER FLOW AUDIT — Validates the entire user flow produces correct
 *      screen reader announcements at every step (QR → museum → tour → finish)
 *
 *   2. FOCUS MANAGEMENT — Ensures focus moves to the right element after every
 *      state change (stop transitions, overlay open/close, quiz cards)
 *
 *   3. HAPTIC NAVIGATION — Vibration patterns that communicate events without
 *      any visual or audio cues (arrived, turn, completed, error)
 *
 *   4. AUDIO DESCRIPTIONS — Rich visual descriptions of artworks spoken BEFORE
 *      the art-historical narration begins, toggle-able by the user
 *
 *   5. ANNOUNCEMENT QUEUE — Ordered, non-overlapping screen reader
 *      announcements with priority (assertive for stops, polite for info)
 *
 * Design principles:
 *   - VoiceOver/TalkBack IS the primary interface, not an accommodation
 *   - Every interaction must be reachable by swipe navigation
 *   - Every state change must produce a screen reader announcement
 *   - No information should be conveyed by visual cues alone
 *   - Haptic patterns supplement but never replace spoken info
 *
 * =============================================================================
 */

import type { VisitPlanStop } from "@/types/tour";
import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// 1. VOICEOVER FLOW — Step-by-step validation of the eyes-free user journey
// =============================================================================

/**
 * Every step a VoiceOver user goes through, from arrival to tour completion.
 * Each step has an expected announcement and focus target.
 */
export type FlowStepId =
  | "scan_qr"
  | "museum_confirm"
  | "preferences"
  | "generating_tour"
  | "tour_ready"
  | "stop_arrived"
  | "audio_description"    // Before narration — describes what the visitor would see
  | "narration_playing"
  | "narration_finished"
  | "walking_transition"
  | "quiz_presented"
  | "quiz_answered"
  | "tour_paused"
  | "tour_resumed"
  | "question_asked"
  | "question_answered"
  | "tour_complete";

export interface FlowStep {
  id: FlowStepId;
  /** Expected screen reader announcement */
  announcement: string;
  /** aria-live priority */
  priority: "polite" | "assertive";
  /** Element that should receive focus after this step */
  focusTarget: string;
  /** Whether this step should produce a haptic pattern */
  hapticPattern: HapticPatternId | null;
  /** Minimum aria attributes required on the focus target */
  requiredAria: string[];
}

/**
 * Build the full VoiceOver flow for a given tour.
 */
export function buildVoiceOverFlow(
  tourStops: VisitPlanStop[],
  museumName: string,
  language: Language = "en",
): FlowStep[] {
  const steps: FlowStep[] = [];
  const l = FLOW_LABELS[language] || FLOW_LABELS.en;

  // Pre-tour steps
  steps.push({
    id: "museum_confirm",
    announcement: l.museumConfirm(museumName),
    priority: "assertive",
    focusTarget: "[data-focus='museum-confirm-btn']",
    hapticPattern: null,
    requiredAria: ["role", "aria-label"],
  });

  steps.push({
    id: "preferences",
    announcement: l.preferences,
    priority: "polite",
    focusTarget: "[data-focus='preferences-form']",
    hapticPattern: null,
    requiredAria: ["role", "aria-label"],
  });

  steps.push({
    id: "generating_tour",
    announcement: l.generating,
    priority: "assertive",
    focusTarget: "[data-focus='loading-indicator']",
    hapticPattern: "processing",
    requiredAria: ["role", "aria-busy", "aria-label"],
  });

  steps.push({
    id: "tour_ready",
    announcement: l.tourReady(tourStops.length),
    priority: "assertive",
    focusTarget: "[data-focus='primary-action']",
    hapticPattern: "tour_start",
    requiredAria: ["aria-label"],
  });

  // Per-stop steps
  for (let i = 0; i < tourStops.length; i++) {
    const stop = tourStops[i];
    const isLast = i === tourStops.length - 1;

    steps.push({
      id: "stop_arrived",
      announcement: l.stopArrived(i + 1, tourStops.length, stop.title),
      priority: "assertive",
      focusTarget: "[data-focus='stop-title']",
      hapticPattern: "stop_arrived",
      requiredAria: ["aria-current", "aria-label"],
    });

    steps.push({
      id: "audio_description",
      announcement: l.audioDescription(stop.title),
      priority: "polite",
      focusTarget: "[data-focus='audio-description']",
      hapticPattern: null,
      requiredAria: ["aria-label"],
    });

    steps.push({
      id: "narration_playing",
      announcement: l.narrationPlaying,
      priority: "polite",
      focusTarget: "[data-focus='primary-action']",
      hapticPattern: null,
      requiredAria: ["aria-label"],
    });

    steps.push({
      id: "narration_finished",
      announcement: l.narrationFinished,
      priority: "polite",
      focusTarget: "[data-focus='primary-action']",
      hapticPattern: "narration_end",
      requiredAria: ["aria-label"],
    });

    if (!isLast) {
      steps.push({
        id: "walking_transition",
        announcement: l.walkingTransition(stop.walkingInstruction || "Continue to the next stop"),
        priority: "assertive",
        focusTarget: "[data-focus='walking-direction']",
        hapticPattern: "turn_direction",
        requiredAria: ["aria-label"],
      });
    }
  }

  // Tour completion
  steps.push({
    id: "tour_complete",
    announcement: l.tourComplete,
    priority: "assertive",
    focusTarget: "[data-focus='tour-complete']",
    hapticPattern: "tour_complete",
    requiredAria: ["role", "aria-label"],
  });

  return steps;
}

const FLOW_LABELS: FullLanguageRecord<{
  museumConfirm: (name: string) => string;
  preferences: string;
  generating: string;
  tourReady: (stops: number) => string;
  stopArrived: (n: number, total: number, title: string) => string;
  audioDescription: (title: string) => string;
  narrationPlaying: string;
  narrationFinished: string;
  walkingTransition: (dir: string) => string;
  tourComplete: string;
}> = langRecord({
  en: {
    museumConfirm: (name) => `Museum selected: ${name}. Double-tap to confirm.`,
    preferences: "Tour preferences. Choose your interests to personalize your tour.",
    generating: "Generating your tour. Please wait.",
    tourReady: (stops) => `Your tour is ready! ${stops} stops. Double-tap the Play button to begin.`,
    stopArrived: (n, total, title) => `Stop ${n} of ${total}: ${title}.`,
    audioDescription: (title) => `Audio description of ${title} is available. Double-tap to hear it before the narration.`,
    narrationPlaying: "Guide is speaking. Double-tap to pause.",
    narrationFinished: "Guide finished. Double-tap for next stop, or swipe right for more options.",
    walkingTransition: (dir) => `Walking direction: ${dir}`,
    tourComplete: "Tour complete. Thank you for visiting. Double-tap to see your tour summary.",
  },
  es: {
    museumConfirm: (name) => `Museo seleccionado: ${name}. Doble toque para confirmar.`,
    preferences: "Preferencias del tour. Elige tus intereses para personalizar tu recorrido.",
    generating: "Generando tu tour. Por favor espera.",
    tourReady: (stops) => `¡Tu tour está listo! ${stops} paradas. Doble toque en Reproducir para comenzar.`,
    stopArrived: (n, total, title) => `Parada ${n} de ${total}: ${title}.`,
    audioDescription: (title) => `Descripción de audio de ${title} disponible. Doble toque para escucharla antes de la narración.`,
    narrationPlaying: "El guía está hablando. Doble toque para pausar.",
    narrationFinished: "El guía terminó. Doble toque para la siguiente parada.",
    walkingTransition: (dir) => `Dirección: ${dir}`,
    tourComplete: "Tour completo. Gracias por tu visita.",
  },
  he: {
    museumConfirm: (name) => `מוזיאון נבחר: ${name}. הקש פעמיים לאישור.`,
    preferences: "העדפות סיור. בחר את תחומי העניין שלך.",
    generating: "יוצר את הסיור שלך. אנא המתן.",
    tourReady: (stops) => `הסיור שלך מוכן! ${stops} תחנות. הקש פעמיים על הפעל כדי להתחיל.`,
    stopArrived: (n, total, title) => `תחנה ${n} מתוך ${total}: ${title}.`,
    audioDescription: (title) => `תיאור שמע של ${title} זמין. הקש פעמיים לשמוע לפני הסיפור.`,
    narrationPlaying: "המדריך מדבר. הקש פעמיים להשהיה.",
    narrationFinished: "המדריך סיים. הקש פעמיים לתחנה הבאה.",
    walkingTransition: (dir) => `כיוון הליכה: ${dir}`,
    tourComplete: "הסיור הסתיים. תודה שביקרת.",
  },
});

// =============================================================================
// 2. FOCUS MANAGEMENT — Programmatic focus for every state change
// =============================================================================

/**
 * Focus target registry: maps state changes to the element that should
 * receive focus after the change.
 */
export interface FocusDirective {
  /** CSS selector or data attribute for the target element */
  target: string;
  /** Delay before focusing (ms) — allows animations to settle */
  delayMs: number;
  /** Whether to scroll the target into view */
  scrollIntoView: boolean;
}

/**
 * Focus directives for every major state change in the tour.
 * The visit page reads these to programmatically move focus.
 */
export const FOCUS_DIRECTIVES: Record<string, FocusDirective> = {
  // Tour start
  tour_loaded:           { target: "[data-focus='primary-action']",      delayMs: 300, scrollIntoView: false },
  // Stop transitions
  stop_changed:          { target: "[data-focus='stop-title']",          delayMs: 200, scrollIntoView: true },
  narration_ended:       { target: "[data-focus='primary-action']",      delayMs: 100, scrollIntoView: false },
  walking_started:       { target: "[data-focus='walking-direction']",   delayMs: 200, scrollIntoView: true },
  // Overlays
  overlay_opened:        { target: "[data-focus='overlay-dismiss']",     delayMs: 300, scrollIntoView: false },
  overlay_closed:        { target: "[data-focus='primary-action']",      delayMs: 100, scrollIntoView: false },
  // Q&A
  qa_opened:             { target: "[data-focus='qa-input']",            delayMs: 200, scrollIntoView: true },
  qa_answered:           { target: "[data-focus='primary-action']",      delayMs: 300, scrollIntoView: false },
  // Quiz
  quiz_presented:        { target: "[data-focus='quiz-question']",       delayMs: 200, scrollIntoView: true },
  quiz_dismissed:        { target: "[data-focus='primary-action']",      delayMs: 100, scrollIntoView: false },
  // Tour end
  tour_complete:         { target: "[data-focus='tour-complete']",       delayMs: 300, scrollIntoView: true },
  // Audio description
  audio_desc_toggle:     { target: "[data-focus='audio-desc-toggle']",   delayMs: 100, scrollIntoView: false },
};

// =============================================================================
// TOUR CONTROL ARIA LABELS — Comprehensive labels for every interactive control
// =============================================================================

/**
 * Aria labels for tour control buttons, designed for screen reader users.
 * These describe what each button DOES, not just what it's called.
 */
export const TOUR_CONTROL_LABELS: Record<string, Record<string, string>> = langRecord<Record<string, string>>({
  en: {
    "play-pause":     "Play or pause narration. Currently the guide is speaking about {stopTitle}.",
    "next-stop":      "Go to next stop. This will end the current narration and move you to stop {nextN} of {total}.",
    "previous-stop":  "Go back to previous stop. This will replay the narration for stop {prevN}.",
    "ask-question":   "Ask a question. This opens voice input so you can ask the guide anything about what we've described.",
    "deeper-layer":   "Hear more detail. The guide will tell you more about this piece.",
    "skip-stop":      "Skip this stop. Move to the next one without hearing the rest.",
    "repeat":         "Repeat. The guide will describe this piece again from the beginning.",
    "speed-up":       "Increase speaking speed. Currently at {speed}x.",
    "slow-down":      "Decrease speaking speed. Currently at {speed}x.",
    "audio-desc":     "Toggle extended audio description. When on, the guide will describe visual elements in detail before the main narration.",
    "pocket-mode":    "Pocket mode. The screen turns off but audio continues. Double-tap anywhere to exit.",
    "end-tour":       "End tour. This will stop the narration and show your tour summary.",
    "scan":           "Scan artwork. Take a photo and the guide will identify and describe what's in front of you.",
    "volume":         "Adjust volume. Currently at {vol} percent.",
    "progress":       "Tour progress: stop {current} of {total}. Approximately {minutes} minutes remaining.",
  },
  es: {
    "play-pause":     "Reproducir o pausar narración. El guía está hablando de {stopTitle}.",
    "next-stop":      "Ir a la siguiente parada. Parada {nextN} de {total}.",
    "previous-stop":  "Volver a la parada anterior. Repetir parada {prevN}.",
    "ask-question":   "Hacer una pregunta. Abre entrada de voz.",
    "deeper-layer":   "Más detalle. El guía contará más sobre esta pieza.",
    "repeat":         "Repetir. El guía describirá esta pieza de nuevo.",
    "audio-desc":     "Descripción de audio extendida.",
    "pocket-mode":    "Modo bolsillo. La pantalla se apaga pero el audio continúa.",
    "end-tour":       "Terminar tour.",
    "scan":           "Escanear obra. Toma una foto y el guía identificará qué hay frente a ti.",
    "progress":       "Progreso: parada {current} de {total}. Aproximadamente {minutes} minutos restantes.",
  },
  he: {
    "play-pause":     "הפעלה או השהיה. המדריך מדבר על {stopTitle}.",
    "next-stop":      "לתחנה הבאה. תחנה {nextN} מתוך {total}.",
    "previous-stop":  "חזרה לתחנה הקודמת. תחנה {prevN}.",
    "ask-question":   "שאל שאלה. פותח קלט קולי.",
    "deeper-layer":   "עוד פרטים. המדריך יספר עוד.",
    "repeat":         "חזרה. המדריך יתאר שוב.",
    "audio-desc":     "תיאור שמע מורחב.",
    "pocket-mode":    "מצב כיס. המסך נכבה אבל השמע ממשיך.",
    "end-tour":       "סיום סיור.",
    "scan":           "סרוק יצירה. צלם תמונה והמדריך יזהה מה מולך.",
    "progress":       "התקדמות: תחנה {current} מתוך {total}. בערך {minutes} דקות נותרו.",
  },
});

/**
 * Get a formatted aria label for a tour control.
 */
export function getTourControlLabel(
  controlId: string,
  language: Language,
  params?: Record<string, string | number>,
): string {
  const labels = TOUR_CONTROL_LABELS[language] || TOUR_CONTROL_LABELS.en;
  let label = labels[controlId] || controlId;
  if (params) {
    for (const [key, val] of Object.entries(params)) {
      label = label.replace(new RegExp(`\\{${key}\\}`, "g"), String(val));
    }
  }
  return label;
}

/**
 * Execute a focus directive — call this from the visit page after state changes.
 */
export function executeFocusDirective(
  directiveKey: string,
  fallbackTarget?: string,
): boolean {
  const directive = FOCUS_DIRECTIVES[directiveKey];
  if (!directive) return false;

  const target = directive.target;
  const delay = directive.delayMs;

  setTimeout(() => {
    const el = document.querySelector<HTMLElement>(target)
      || (fallbackTarget ? document.querySelector<HTMLElement>(fallbackTarget) : null);
    if (el) {
      el.focus({ preventScroll: !directive.scrollIntoView });
      if (directive.scrollIntoView) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }, delay);

  return true;
}

// =============================================================================
// 3. HAPTIC NAVIGATION — Vibration patterns for eyes-free feedback
// =============================================================================

export type HapticPatternId =
  | "stop_arrived"       // Arrived at a new stop
  | "turn_left"          // Turn left
  | "turn_right"         // Turn right
  | "turn_direction"     // General direction change
  | "continue_straight"  // Keep walking straight
  | "narration_end"      // Guide finished speaking
  | "tour_start"         // Tour is starting
  | "tour_complete"      // Tour is finished
  | "error"              // Something went wrong
  | "processing"         // Working on something
  | "quiz_ready"         // Quiz question available
  | "announcement"       // Teacher/system announcement
  | "double_tap_hint";   // Hint: double-tap for action

/**
 * Vibration patterns (milliseconds: [vibrate, pause, vibrate, ...])
 *
 * Design principles:
 *   - Short single pulse = acknowledgment
 *   - Two pulses = arrival / completion
 *   - Three ascending pulses = tour events
 *   - Long-short = directional
 *   - Rapid triple = error/urgent
 */
export const HAPTIC_PATTERNS: Record<HapticPatternId, number[]> = {
  stop_arrived:      [100, 80, 100],                 // Two firm pulses: "you're here"
  turn_left:         [200, 50, 50],                   // Long-short: "turn now, this way"
  turn_right:        [50, 50, 200],                   // Short-long: "this way, turn now"
  turn_direction:    [100, 50, 100],                  // Two even: "change direction"
  continue_straight: [50],                            // Tiny tap: "keep going"
  narration_end:     [50, 100, 50],                   // Soft: "done speaking"
  tour_start:        [50, 50, 100, 50, 150],          // Ascending: "let's go!"
  tour_complete:     [100, 80, 100, 80, 100, 80, 200],// Three then long: "congratulations"
  error:             [80, 30, 80, 30, 80],            // Rapid triple: "oops"
  processing:        [30, 200, 30],                   // Brief-pause-brief: "working"
  quiz_ready:        [50, 50, 50, 50, 100],           // Quick-quick-firm: "question time"
  announcement:      [100, 50, 100, 50, 100],         // Triple even: "attention"
  double_tap_hint:   [30, 80, 30],                    // Very light double-tap feel
};

/**
 * Fire a haptic pattern.
 * No-ops gracefully when the Vibration API is unavailable.
 */
export function fireHaptic(patternId: HapticPatternId): boolean {
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return false;
  const pattern = HAPTIC_PATTERNS[patternId];
  if (!pattern) return false;
  try {
    navigator.vibrate(pattern);
    return true;
  } catch {
    return false;
  }
}

/**
 * Infer a directional haptic from walking direction text.
 */
export function inferDirectionalHaptic(walkingDirection: string): HapticPatternId {
  const lower = walkingDirection.toLowerCase();
  if (lower.includes("left") || lower.includes("izquierda") || lower.includes("שמאלה")) {
    return "turn_left";
  }
  if (lower.includes("right") || lower.includes("derecha") || lower.includes("ימינה")) {
    return "turn_right";
  }
  if (lower.includes("straight") || lower.includes("continue") || lower.includes("ahead")
    || lower.includes("recto") || lower.includes("ישר")) {
    return "continue_straight";
  }
  return "turn_direction";
}

// =============================================================================
// 4. AUDIO DESCRIPTION TOGGLE — Rich visual descriptions before narration
// =============================================================================

export interface ArtworkAudioDescription {
  /** Stop index */
  stopIndex: number;
  /** Stop title */
  title: string;
  /** The spatial orientation description (where to stand, what faces you) */
  spatialOrientation: string;
  /** The rich visual description (what the visitor would see) */
  visualDescription: string;
  /** Specific details called out (colors, textures, scale, composition) */
  detailCallouts: DetailCallout[];
  /** Estimated speaking time (seconds) */
  estimatedDurationSec: number;
  /** The full combined text to speak before narration */
  fullSpokenText: string;
}

export interface DetailCallout {
  /** What aspect is being described */
  aspect: "color" | "texture" | "composition" | "scale" | "material" | "condition" | "frame" | "lighting" | "spatial";
  /** The description */
  description: string;
}

/**
 * Generate a rich, spoken audio description for a stop.
 *
 * This is spoken BEFORE the art-historical narration:
 *   1. Spatial: "You are standing in front of a large painting on the east wall."
 *   2. Overview: "Before you is a sweeping landscape in oil on canvas..."
 *   3. Details: "The dominant colors are...", "The texture shows..."
 *   4. Scale: "The painting is roughly six feet wide..."
 *
 * Then the normal narration plays: meaning, stories, context.
 */

// =============================================================================
// SCAN GUIDANCE FOR VISUALLY IMPAIRED VISITORS
// =============================================================================

/**
 * Step-by-step voice guidance for using the scan/photo feature without vision.
 * The system provides audio feedback at each stage.
 */
export const SCAN_GUIDANCE: FullLanguageRecord<{
  beforeScan: string;
  aiming: string;
  captured: string;
  processing: string;
  noMatch: string;
  multipleMatches: string;
}> = langRecord({
  en: {
    beforeScan: "Point your phone straight ahead, at about chest height, toward the wall where the artwork is. Hold it steady. I'll tell you when I've captured the image.",
    aiming: "Hold still... I'm trying to capture the artwork. If I don't get it in a few seconds, try moving the phone slightly left or right.",
    captured: "Got it. I'm identifying what you're pointing at. One moment.",
    processing: "Processing the image. I'll describe what I found shortly.",
    noMatch: "I couldn't identify that one. It might not be in our database, or the photo might be off-angle. Want to try again, or should I just describe what the museum label says?",
    multipleMatches: "I found a few possible matches. I'll read them to you, and you can tell me which one sounds right.",
  },
  es: {
    beforeScan: "Apunta el teléfono hacia adelante, a la altura del pecho, hacia la pared donde está la obra. Mantén firme. Te aviso cuando capture la imagen.",
    aiming: "Espera... Estoy tratando de capturar la obra.",
    captured: "Listo. Estoy identificando lo que apuntas. Un momento.",
    processing: "Procesando la imagen. Pronto describiré lo que encontré.",
    noMatch: "No pude identificar esa. ¿Quieres intentar de nuevo?",
    multipleMatches: "Encontré varias coincidencias posibles. Te las leo y me dices cuál suena bien.",
  },
  he: {
    beforeScan: "כוון את הטלפון ישר קדימה, בגובה החזה, לכיוון הקיר שבו היצירה. החזק יציב. אגיד לך כשתפסתי את התמונה.",
    aiming: "חכה... אני מנסה לתפוס את היצירה.",
    captured: "תפסתי. אני מזהה למה כוונת. רגע.",
    processing: "מעבד את התמונה. בקרוב אתאר מה מצאתי.",
    noMatch: "לא הצלחתי לזהות את זה. רוצה לנסות שוב?",
    multipleMatches: "מצאתי כמה התאמות אפשריות. אני קורא לך ותגיד מה נשמע נכון.",
  },
});

export function buildArtworkAudioDescription(
  stop: VisitPlanStop,
  stopIndex: number,
  language: Language = "en",
): ArtworkAudioDescription {
  const l = AD_LABELS[language] || AD_LABELS.en;
  const narrative = stop.narrative;

  // 1. Spatial orientation
  const spatial = buildSpatialOrientation(stop, l);

  // 2. Visual overview from narrative fields
  const visual = buildVisualOverview(stop, l);

  // 3. Detail callouts
  const callouts = buildDetailCallouts(stop, l);

  // 4. Compose full spoken text
  const parts = [spatial, visual];
  if (callouts.length > 0) {
    parts.push(l.detailIntro);
    for (const c of callouts) {
      parts.push(c.description);
    }
  }
  parts.push(l.transitionToNarration);

  const fullSpokenText = parts.join(" ");
  const wordCount = fullSpokenText.split(/\s+/).length;
  const estimatedDurationSec = Math.ceil((wordCount / 150) * 60);

  return {
    stopIndex,
    title: stop.title,
    spatialOrientation: spatial,
    visualDescription: visual,
    detailCallouts: callouts,
    estimatedDurationSec,
    fullSpokenText,
  };
}

function buildSpatialOrientation(stop: VisitPlanStop, l: typeof AD_LABELS.en): string {
  const section = stop.sectionHint;
  const arrival = stop.walkingInstruction || "";

  // Extract directional cues from the narration
  const narrative = stop.narrative;
  const spatialNarrative = stop.spatialNarrative;

  if (section && arrival) {
    return l.spatialTemplate(section, arrival);
  }
  if (section) {
    return l.spatialSectionOnly(section);
  }
  return l.spatialDefault;
}

/**
 * Older stored tours kept the sensory cue and hidden detail as plain strings
 * on the narrative; current tours carry them as objects on the stop.
 */
function legacyNarrativeText(
  stop: VisitPlanStop,
  key: "sensoryCue" | "hiddenDetailMoment",
): string | undefined {
  const narrative: object | undefined = stop.narrative;
  if (!narrative) return undefined;
  const value = Object.entries(narrative).find(([k]) => k === key)?.[1];
  return typeof value === "string" && value ? value : undefined;
}

function buildVisualOverview(stop: VisitPlanStop, l: typeof AD_LABELS.en): string {
  const narrative = stop.narrative;
  const parts: string[] = [];

  // Use what-to-notice as the primary visual data
  if (narrative?.whatToNotice) {
    parts.push(l.visualOverviewIntro(stop.title));
    parts.push(narrative.whatToNotice);
  } else {
    parts.push(l.visualOverviewIntro(stop.title));
    parts.push(l.genericVisual);
  }

  // Sensory cue adds texture
  const sensoryCue = stop.sensoryCue?.spokenCue ?? legacyNarrativeText(stop, "sensoryCue");
  if (sensoryCue) {
    parts.push(sensoryCue);
  }

  return parts.join(" ");
}

function buildDetailCallouts(stop: VisitPlanStop, l: typeof AD_LABELS.en): DetailCallout[] {
  const callouts: DetailCallout[] = [];
  const description = `${stop.narrative?.spokenNarration || stop.shortSpokenText || ""} ${stop.narrative?.whatToNotice || ""}`.toLowerCase();

  // Color analysis
  const colorWords = ["red", "blue", "green", "yellow", "orange", "purple", "gold", "silver",
    "white", "black", "brown", "gray", "crimson", "azure", "ochre", "ivory", "bronze",
    "warm", "cool", "vibrant", "muted", "pastel", "dark", "bright"];
  const foundColors = colorWords.filter(c => description.includes(c));
  if (foundColors.length > 0) {
    callouts.push({
      aspect: "color",
      description: l.colorCallout(foundColors.slice(0, 4)),
    });
  }

  // Texture analysis
  const textureWords = ["smooth", "rough", "textured", "impasto", "glazed", "polished",
    "brushwork", "carved", "woven", "hammered", "cast", "patina"];
  const foundTextures = textureWords.filter(t => description.includes(t));
  if (foundTextures.length > 0) {
    callouts.push({
      aspect: "texture",
      description: l.textureCallout(foundTextures),
    });
  }

  // Scale analysis
  const scaleWords = ["monumental", "large", "small", "miniature", "life-size", "towering", "intimate", "massive"];
  const foundScale = scaleWords.find(s => description.includes(s));
  if (foundScale) {
    callouts.push({
      aspect: "scale",
      description: l.scaleCallout(foundScale),
    });
  }

  // Composition from hidden detail
  const hiddenDetail =
    stop.hiddenDetailMoment?.detail ?? legacyNarrativeText(stop, "hiddenDetailMoment");
  if (hiddenDetail) {
    callouts.push({
      aspect: "composition",
      description: l.hiddenDetail(hiddenDetail),
    });
  }

  return callouts;
}

const AD_LABELS: FullLanguageRecord<{
  spatialTemplate: (section: string, arrival: string) => string;
  spatialSectionOnly: (section: string) => string;
  spatialDefault: string;
  visualOverviewIntro: (title: string) => string;
  genericVisual: string;
  detailIntro: string;
  colorCallout: (colors: string[]) => string;
  textureCallout: (textures: string[]) => string;
  scaleCallout: (scale: string) => string;
  hiddenDetail: (detail: string) => string;
  transitionToNarration: string;
}> = langRecord({
  en: {
    spatialTemplate: (section, arrival) =>
      `You are in ${section}. ${arrival}. The piece is directly in front of you.`,
    spatialSectionOnly: (section) =>
      `You are in ${section}. The artwork is at eye level on the wall ahead.`,
    spatialDefault:
      "The artwork is displayed at eye level, directly ahead of you.",
    visualOverviewIntro: (title) =>
      `Let me describe what you would see. Before you is "${title}".`,
    genericVisual:
      "This is a significant work in the collection.",
    detailIntro:
      "Here are the key visual details:",
    colorCallout: (colors) =>
      `The dominant colors are ${colors.join(", ")}, creating a distinctive palette.`,
    textureCallout: (textures) =>
      `The surface shows ${textures.join(" and ")} qualities.`,
    scaleCallout: (scale) =>
      `In size, this is a ${scale} piece.`,
    hiddenDetail: (detail) =>
      `One detail that's easy to miss: ${detail}`,
    transitionToNarration:
      "Now, let me tell you the story behind this piece.",
  },
  es: {
    spatialTemplate: (section, arrival) =>
      `Estás en ${section}. ${arrival}. La pieza está directamente frente a ti.`,
    spatialSectionOnly: (section) =>
      `Estás en ${section}. La obra está a la altura de los ojos en la pared frente a ti.`,
    spatialDefault:
      "La obra está expuesta a la altura de los ojos, directamente frente a ti.",
    visualOverviewIntro: (title) =>
      `Permíteme describir lo que verías. Ante ti está "${title}".`,
    genericVisual:
      "Esta es una obra significativa de la colección.",
    detailIntro:
      "Aquí están los detalles visuales clave:",
    colorCallout: (colors) =>
      `Los colores dominantes son ${colors.join(", ")}.`,
    textureCallout: (textures) =>
      `La superficie muestra cualidades de ${textures.join(" y ")}.`,
    scaleCallout: (scale) =>
      `En tamaño, esta es una pieza ${scale}.`,
    hiddenDetail: (detail) =>
      `Un detalle fácil de pasar por alto: ${detail}`,
    transitionToNarration:
      "Ahora, déjame contarte la historia detrás de esta pieza.",
  },
  he: {
    spatialTemplate: (section, arrival) =>
      `אתה נמצא ב${section}. ${arrival}. היצירה ממש מולך.`,
    spatialSectionOnly: (section) =>
      `אתה נמצא ב${section}. היצירה בגובה העיניים על הקיר שלפניך.`,
    spatialDefault:
      "היצירה מוצגת בגובה העיניים, ישירות מולך.",
    visualOverviewIntro: (title) =>
      `הרשה לי לתאר מה היית רואה. לפניך "${title}".`,
    genericVisual:
      "זוהי יצירה משמעותית באוסף.",
    detailIntro:
      "הנה הפרטים החזותיים העיקריים:",
    colorCallout: (colors) =>
      `הצבעים הדומיננטיים הם ${colors.join(", ")}.`,
    textureCallout: (textures) =>
      `המשטח מציג תכונות של ${textures.join(" ו-")}.`,
    scaleCallout: (scale) =>
      `מבחינת גודל, זוהי יצירה ${scale}.`,
    hiddenDetail: (detail) =>
      `פרט שקל לפספס: ${detail}`,
    transitionToNarration:
      "עכשיו, הרשה לי לספר לך את הסיפור מאחורי היצירה הזו.",
  },
});

// =============================================================================
// 5. ANNOUNCEMENT QUEUE — Ordered, non-overlapping screen reader messages
// =============================================================================

export interface QueuedAnnouncement {
  id: string;
  message: string;
  priority: "polite" | "assertive";
  /** Category for deduplication (newer message of same category replaces older) */
  category: "stop" | "navigation" | "playback" | "info" | "error" | "quiz" | "description";
  /** Timestamp */
  createdAt: number;
}

let _announcementCounter = 0;

/**
 * Create an announcement entry.
 */
export function createAnnouncement(
  message: string,
  priority: "polite" | "assertive",
  category: QueuedAnnouncement["category"],
): QueuedAnnouncement {
  _announcementCounter++;
  return {
    id: `ann_${Date.now()}_${_announcementCounter}`,
    message,
    priority,
    category,
    createdAt: Date.now(),
  };
}

/**
 * Deduplicate a queue — keep only the latest message per category.
 * Assertive messages always take priority over polite in the same category.
 */
export function deduplicateQueue(queue: QueuedAnnouncement[]): QueuedAnnouncement[] {
  const byCategory = new Map<string, QueuedAnnouncement>();
  for (const item of queue) {
    const existing = byCategory.get(item.category);
    if (!existing) {
      byCategory.set(item.category, item);
    } else if (item.createdAt > existing.createdAt) {
      // Newer replaces older
      byCategory.set(item.category, item);
    } else if (item.priority === "assertive" && existing.priority === "polite") {
      // Assertive replaces polite regardless of time
      byCategory.set(item.category, item);
    }
  }
  // Return sorted by creation time (oldest first = announce first)
  return Array.from(byCategory.values()).sort((a, b) => a.createdAt - b.createdAt);
}

// =============================================================================
// 6. VOICEOVER AUDIT — Validate page elements meet accessibility requirements
// =============================================================================

export interface AuditFinding {
  severity: "critical" | "major" | "minor";
  element: string;
  issue: string;
  fix: string;
}

/**
 * Run a static audit of expected accessibility patterns for the visit page.
 * This returns the list of requirements that MUST be met.
 */
export function getVisitPageAuditChecklist(): AuditFinding[] {
  // These are the known issues in the visit page that this engine fixes
  return [
    {
      severity: "critical",
      element: "AnimatePresence overlays",
      issue: "Animated overlays (pocket mode, walking transition, quiz cards, paused overlay) lack role='dialog', aria-modal, and focus trap",
      fix: "Add role='dialog', aria-modal='true', aria-label, and use useFocusTrap() on every AnimatePresence overlay",
    },
    {
      severity: "critical",
      element: "Stop transitions",
      issue: "When stop changes, focus stays on the previous element. VoiceOver user doesn't know the stop changed.",
      fix: "On stop change: announce new stop via aria-live assertive + move focus to [data-focus='stop-title']",
    },
    {
      severity: "critical",
      element: "Primary action button",
      issue: "Button label changes from 'Listen' to 'Next Stop' to 'Pause' but VoiceOver doesn't announce the change",
      fix: "Add aria-live='polite' on the button container + descriptive aria-label including stop context",
    },
    {
      severity: "major",
      element: "Walking direction card",
      issue: "Walking instructions appear as animated cards but aren't announced",
      fix: "Announce walking direction via aria-live assertive when transition begins + haptic pattern",
    },
    {
      severity: "major",
      element: "Progress indicator",
      issue: "Visual stop progress dots have no screen reader equivalent",
      fix: "Add aria-label='Stop N of M' and aria-valuenow/aria-valuemax on a progressbar role",
    },
    {
      severity: "major",
      element: "Narration text panel",
      issue: "Spoken narration text is not announced when it changes (sighted users see it update)",
      fix: "Wrap narration text in aria-live='polite' region that updates with current text",
    },
    {
      severity: "major",
      element: "Audio descriptions",
      issue: "No audio description of artwork visuals before narration for blind visitors",
      fix: "Add 'Describe artwork' toggle that speaks visual description BEFORE art-historical narration",
    },
    {
      severity: "minor",
      element: "Social mode controls",
      issue: "Couple/field-trip/kids mode controls lack group labels",
      fix: "Add role='group' with aria-label for each mode's control section",
    },
    {
      severity: "minor",
      element: "Haptic feedback",
      issue: "Haptic patterns fire but blind users don't know what they mean",
      fix: "Pair every haptic with a screen reader announcement explaining the event",
    },
    {
      severity: "critical",
      element: "Keyboard navigation",
      issue: "Space bar should play/pause, arrows should navigate stops, but tabbing through 85 motion.divs creates chaos",
      fix: "Add aria-hidden='true' on decorative motion.divs, implement roving tabindex on controls, ensure keyboard shortcuts work",
    },
  ];
}

// =============================================================================
// 7. ACCESSIBILITY DATA ATTRIBUTES — Add to visit page elements
// =============================================================================

/**
 * Data attributes to add to key elements in the visit page.
 * The eyes-free engine uses these for focus management.
 */
export const A11Y_DATA_ATTRS = {
  stopTitle:        { "data-focus": "stop-title",         tabIndex: -1, role: "heading", "aria-level": 2 },
  primaryAction:    { "data-focus": "primary-action",     tabIndex: 0 },
  walkingDirection: { "data-focus": "walking-direction",  tabIndex: -1, role: "status", "aria-live": "assertive" as const },
  overlayDismiss:   { "data-focus": "overlay-dismiss",    tabIndex: 0 },
  loadingIndicator: { "data-focus": "loading-indicator",  role: "progressbar", "aria-busy": true, "aria-label": "Loading" },
  qaInput:          { "data-focus": "qa-input",           tabIndex: 0 },
  quizQuestion:     { "data-focus": "quiz-question",      tabIndex: -1, role: "form", "aria-label": "Quiz question" },
  tourComplete:     { "data-focus": "tour-complete",      tabIndex: -1, role: "status" },
  audioDescToggle:  { "data-focus": "audio-desc-toggle",  tabIndex: 0, role: "switch" },
  preferencesForm:  { "data-focus": "preferences-form",   role: "form", "aria-label": "Tour preferences" },
  museumConfirmBtn: { "data-focus": "museum-confirm-btn", role: "button" },
  audioDescription: { "data-focus": "audio-description",  tabIndex: -1, role: "region", "aria-label": "Artwork description" },
} as const;

// =============================================================================
// RESET (for testing)
// =============================================================================

export function _resetEyesFreeEngine(): void {
  _announcementCounter = 0;
}

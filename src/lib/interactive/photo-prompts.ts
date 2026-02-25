/**
 * Photo Moments — Guided Photography Pauses
 *
 * At visually striking stops, the guide offers a photography moment:
 *   1. Announces the opportunity (natural, not forced)
 *   2. Suggests the best angle/position
 *   3. Pauses for 8 seconds
 *   4. Resumes with narration that adds context to what they photographed
 *
 * Photo moments are stored in visit history for the post-tour summary.
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export interface PhotoMoment {
  id: string;
  /** Natural prompt inviting a photo */
  prompt: string;
  /** Photography tip (angle, position, lighting) */
  tip: string;
  /** Pause duration in seconds */
  pauseDurationSec: number;
  /** What the guide says after the pause */
  resumeScript: string;
  /** Whether this stop is particularly photogenic */
  isHighlight: boolean;
}

export interface PhotoMomentRecord {
  stopIndex: number;
  stopTitle: string;
  timestamp: number;
  photoTaken: boolean;
}

export interface PhotoMomentState {
  momentsOffered: number;
  maxMoments: number;
  records: PhotoMomentRecord[];
  momentStopIndices: number[];
}

// =============================================================================
// PHOTO PROMPTS — Natural, not forced
// =============================================================================

const PHOTO_PROMPTS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "This is one of the most photographed views in the museum. If you want a photo, I'll wait.",
    "If you want to capture this, now's a good time. No flash, though.",
    "This one photographs beautifully. Take a moment if you want.",
    "I know phones are coming out right about now. Go ahead — get the shot. I'll be here.",
    "Quick photo break if you want one. This angle right here is the money shot.",
  ],
  es: [
    "Esta es una de las vistas más fotografiadas del museo. Si quieren una foto, espero.",
    "Si quieren capturar esto, ahora es buen momento. Sin flash.",
    "Esta se fotografía hermosamente. Tómense un momento.",
    "Sé que los teléfonos están saliendo. Adelante — tomen la foto. Aquí espero.",
    "Pausa rápida para fotos si quieren. Este ángulo es el perfecto.",
  ],
  he: [
    "זו אחת הנקודות הכי מצולמות במוזיאון. אם רוצים תמונה, אני אחכה.",
    "אם רוצים לתפוס את זה, עכשיו זה זמן טוב. בלי פלאש.",
    "הזו יוצאת מצוין בתמונה. קחו רגע אם רוצים.",
    "אני יודע שהטלפונים יוצאים עכשיו. קדימה — צלמו. אני פה.",
    "הפסקת צילום מהירה אם רוצים. הזווית הזו היא הכסף.",
  ],
});

const PHOTO_TIPS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "The best angle is from slightly to the left.",
    "Step back a bit — you'll get more of the context.",
    "Get low. Seriously. The perspective from below changes everything.",
    "If you include the frame, it adds something. Trust me.",
    "Try to get the natural light hitting it from this side.",
    "Landscape mode. You'll thank me later.",
    "Stand right here. This is where the composition works best.",
  ],
  es: [
    "El mejor ángulo es desde un poco a la izquierda.",
    "Retrocedan un poco — capturarán más contexto.",
    "Agáchense. En serio. La perspectiva desde abajo cambia todo.",
    "Si incluyen el marco, agrega algo. Confíen.",
    "Intenten captar la luz natural desde este lado.",
    "Modo horizontal. Me lo agradecerán después.",
    "Párense justo aquí. Es donde la composición funciona mejor.",
  ],
  he: [
    "הזווית הכי טובה היא קצת משמאל.",
    "תתרחקו קצת — תתפסו יותר הקשר.",
    "תתכופפו. ברצינות. הפרספקטיבה מלמטה משנה הכל.",
    "אם תכללו את המסגרת, זה מוסיף. תסמכו עליי.",
    "נסו לתפוס את האור הטבעי מהצד הזה.",
    "מצב אופקי. תודו לי אחר כך.",
    "עמדו בדיוק פה. כאן הקומפוזיציה עובדת הכי טוב.",
  ],
});

const PHOTO_RESUMES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Got it? Great. Now let me tell you what you're actually looking at...",
    "Good. Now put the phone away and really look at it. Because here's the thing...",
    "Photo captured? Perfect. Now here's the story behind what you just photographed...",
    "Done? Wonderful. Now I'll tell you why that image is going to mean something to you later...",
    "Alright, phones down. Now the real experience begins...",
  ],
  es: [
    "¿Lo tienen? Genial. Ahora déjenme contarles qué están viendo en realidad...",
    "Bien. Ahora guarden el teléfono y miren de verdad. Porque el tema es...",
    "¿Foto capturada? Perfecto. Ahora la historia detrás de lo que fotografiaron...",
    "¿Listo? Maravilloso. Ahora les diré por qué esa imagen va a significar algo después...",
    "Bien, teléfonos abajo. Ahora empieza la experiencia real...",
  ],
  he: [
    "תפסתם? מעולה. עכשיו תנו לי לספר לכם על מה שבאמת מסתכלים עליו...",
    "טוב. עכשיו תכניסו את הטלפון ותסתכלו באמת. כי הנה העניין...",
    "צילמתם? מושלם. עכשיו הסיפור מאחורי מה שצילמתם...",
    "סיימתם? נפלא. עכשיו אספר לכם למה התמונה הזו תהיה משמעותית יותר מאוחר...",
    "אוקיי, טלפונים למטה. עכשיו החוויה האמיתית מתחילה...",
  ],
});

// =============================================================================
// STATE MANAGEMENT
// =============================================================================

export function createPhotoMomentState(maxMoments: number = 3): PhotoMomentState {
  return {
    momentsOffered: 0,
    maxMoments,
    records: [],
    momentStopIndices: [],
  };
}

// =============================================================================
// PHOTO MOMENT LOGIC
// =============================================================================

/**
 * Determine if a stop warrants a photo moment.
 * Based on visual richness, photogenic qualities, and spacing.
 */
export function shouldOfferPhoto(
  state: PhotoMomentState,
  stopIndex: number,
  totalStops: number,
  isVisuallyStriking: boolean,
): boolean {
  if (state.momentsOffered >= state.maxMoments) return false;
  if (stopIndex === 0) return false;
  if (!isVisuallyStriking) return false;

  if (state.momentStopIndices.length > 0) {
    const last = state.momentStopIndices[state.momentStopIndices.length - 1];
    if (stopIndex - last < 2) return false;
  }

  return true;
}

/**
 * Determine if a stop is visually striking enough for a photo moment.
 */
export function isVisuallyStriking(
  hasImageUrl: boolean,
  hasVisualDetails: boolean,
  significanceLength: number,
): boolean {
  return hasImageUrl || hasVisualDetails || significanceLength > 100;
}

/**
 * Generate a photo moment for a stop.
 */
export function generatePhotoMoment(
  stopIndex: number,
  language: Language,
  isHighlight: boolean = false,
): PhotoMoment {
  const prompts = PHOTO_PROMPTS[language] || PHOTO_PROMPTS.en;
  const tips = PHOTO_TIPS[language] || PHOTO_TIPS.en;
  const resumes = PHOTO_RESUMES[language] || PHOTO_RESUMES.en;

  return {
    id: `photo-${stopIndex}`,
    prompt: prompts[stopIndex % prompts.length],
    tip: tips[stopIndex % tips.length],
    pauseDurationSec: 8,
    resumeScript: resumes[stopIndex % resumes.length],
    isHighlight,
  };
}

/**
 * Record a photo moment in visit history.
 */
export function recordPhotoMoment(
  state: PhotoMomentState,
  stopIndex: number,
  stopTitle: string,
  photoTaken: boolean,
): PhotoMomentState {
  return {
    ...state,
    momentsOffered: state.momentsOffered + 1,
    momentStopIndices: [...state.momentStopIndices, stopIndex],
    records: [
      ...state.records,
      { stopIndex, stopTitle, timestamp: Date.now(), photoTaken },
    ],
  };
}

/**
 * Get photo moment records for the post-tour summary.
 */
export function getPhotoMomentsForSummary(
  state: PhotoMomentState,
): PhotoMomentRecord[] {
  return state.records.filter(r => r.photoTaken);
}

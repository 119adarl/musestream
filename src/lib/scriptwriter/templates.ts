/**
 * Scriptwriter Templates — Spatial phrases for embodied guiding.
 * Split from tour-scriptwriter.ts lines 1870-1977.
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

/**
 * Spatial language phrases for embodied guiding
 */
export const SPATIAL_PHRASES: FullLanguageRecord<{
  standWithMe: string[];
  noticeThis: string[];
  lookHere: string[];
  comeCloser: string[];
}> = langRecord({
  en: {
    standWithMe: [
      "Stand with me here.",
      "Come stand beside me.",
      "Let's pause here together.",
      "Join me right here.",
    ],
    noticeThis: [
      "Now look at the lower right corner —",
      "Follow the line from the center outward —",
      "Check the surface — lean in and see the texture —",
      "Look at where the light hits hardest —",
      "Find the darkest part of the composition —",
      "Look at the edges — where the image runs out —",
      "See where the brushwork gets rough —",
      "Notice how the eye is pulled to the center —",
    ],
    lookHere: [
      "Look at the gap between the figures.",
      "Right where the two colors meet.",
      "See where the brushwork changes?",
      "Focus on the hands.",
    ],
    comeCloser: [
      "Get close. See the individual strokes.",
      "Step in — the underpainting shows through.",
      "Lean in. There's a detail you'll miss from back there.",
      "Come closer. The scale shifts when you're right here.",
    ],
  },
  es: {
    standWithMe: [
      "Quédate aquí conmigo.",
      "Ven a mi lado.",
      "Hagamos una pausa aquí.",
      "Únete a mí aquí.",
    ],
    noticeThis: [
      "Nota esto.",
      "Mira este detalle.",
      "¿Ves esto?",
      "Observa esta parte.",
    ],
    lookHere: [
      "Mira aquí.",
      "Justo aquí.",
      "Enfócate en esto.",
      "Tus ojos aquí.",
    ],
    comeCloser: [
      "Acércate.",
      "Da un paso más.",
      "Inclínate.",
      "Acércate a esto.",
    ],
  },
  he: {
    standWithMe: [
      "עמוד איתי כאן.",
      "בוא לעמוד לידי.",
      "בואו נעצור כאן יחד.",
      "הצטרף אליי ממש כאן.",
    ],
    noticeThis: [
      "שים לב לזה.",
      "תסתכל על הפרט הזה.",
      "רואה את זה?",
      "תסתכל על החלק הזה.",
    ],
    lookHere: [
      "תסתכל כאן.",
      "ממש כאן.",
      "התמקד בזה.",
      "העיניים שלך כאן.",
    ],
    comeCloser: [
      "התקרב.",
      "צעד קדימה.",
      "התכופף.",
      "התקרב לזה.",
    ],
  },
});

/**
 * Get a random spatial phrase
 */
export function getSpatialPhrase(
  type: "standWithMe" | "noticeThis" | "lookHere" | "comeCloser",
  language: Language
): string {
  const phrases = SPATIAL_PHRASES[language]?.[type] || SPATIAL_PHRASES.en[type];
  return phrases[Math.floor(Math.random() * phrases.length)];
}

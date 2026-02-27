/**
 * Off-Route Detection and Re-orientation
 * Gently re-orients users when they go off-route
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";
import type { VisitPlanStop } from "@/types/tour";

export interface ReorientationMessage {
  message: string;
  suggestion: string;
  tone: "gentle" | "helpful";
}

/**
 * Detect if user might be off-route
 * This is a simplified version - in production, you'd use location services
 */
export function detectOffRoute(
  currentStop: VisitPlanStop | null,
  expectedSection: string,
  actualSection?: string
): boolean {
  if (!currentStop || !actualSection) return false;
  
  // Check if actual section matches expected
  const expectedLower = expectedSection.toLowerCase();
  const actualLower = actualSection.toLowerCase();
  
  // Allow some flexibility (e.g., "Gallery A" vs "Gallery A - Level 2")
  if (actualLower.includes(expectedLower) || expectedLower.includes(actualLower)) {
    return false; // On route
  }
  
  return true; // Might be off-route
}

/**
 * Generate gentle re-orientation message
 */
export function generateReorientationMessage(
  currentStop: VisitPlanStop,
  expectedSection: string,
  language: Language = "en"
): ReorientationMessage {
  const messages: FullLanguageRecord<ReorientationMessage[]> = langRecord({
    en: [
      {
        message: "It looks like we might be in a different area than expected.",
        suggestion: `We were heading to ${currentStop.sectionHint}. Would you like me to guide you there, or would you prefer to explore where you are now?`,
        tone: "gentle",
      },
      {
        message: "I notice we're not quite where I expected us to be.",
        suggestion: `The next stop is in ${currentStop.sectionHint}. I can help you find your way, or we can adjust the tour to where you are.`,
        tone: "helpful",
      },
      {
        message: "It seems we've taken a different path than planned.",
        suggestion: `No worries! We can continue from ${currentStop.sectionHint} when you're ready, or explore what's around you now.`,
        tone: "gentle",
      },
    ],
    es: [
      {
        message: "Parece que podríamos estar en un área diferente a la esperada.",
        suggestion: `Nos dirigíamos a ${currentStop.sectionHint}. ¿Te gustaría que te guíe allí, o prefieres explorar donde estás ahora?`,
        tone: "gentle",
      },
      {
        message: "Noto que no estamos exactamente donde esperaba que estuviéramos.",
        suggestion: `La próxima parada está en ${currentStop.sectionHint}. Puedo ayudarte a encontrar el camino, o podemos ajustar el recorrido a donde estás.`,
        tone: "helpful",
      },
      {
        message: "Parece que hemos tomado un camino diferente al planeado.",
        suggestion: `¡No te preocupes! Podemos continuar desde ${currentStop.sectionHint} cuando estés listo, o explorar lo que hay a tu alrededor ahora.`,
        tone: "gentle",
      },
    ],
    he: [
      {
        message: "נראה שאנחנו אולי באזור אחר מהצפוי.",
        suggestion: `התכוונו להגיע ל-${currentStop.sectionHint}. תרצה שאנחה אותך לשם, או שתעדיף לחקור את המקום שאתה בו עכשיו?`,
        tone: "gentle",
      },
      {
        message: "אני שם לב שאנחנו לא בדיוק במקום שציפיתי.",
        suggestion: `התחנה הבאה נמצאת ב-${currentStop.sectionHint}. אני יכול לעזור לך למצוא את הדרך, או שנתאים את הסיור למקום שאתה בו.`,
        tone: "helpful",
      },
      {
        message: "נראה שלקחנו נתיב שונה מהמתוכנן.",
        suggestion: `אל דאגה! נוכל להמשיך מ-${currentStop.sectionHint} כשתהיה מוכן, או לחקור מה שיש סביבך עכשיו.`,
        tone: "gentle",
      },
    ],
  });

  const options = messages[language];
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Format re-orientation message for speech
 */
export function formatReorientationMessage(
  reorientation: ReorientationMessage,
  language: Language = "en"
): string {
  return `${reorientation.message} ${reorientation.suggestion}`;
}

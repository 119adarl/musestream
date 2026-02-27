/**
 * =============================================================================
 * TOUR ENDING — DEPRECATED
 * =============================================================================
 *
 * @deprecated — The canonical closing system is src/lib/tour-closing-dispatcher.ts,
 * which unifies all four closing modules and adds runtime personalization.
 *
 * This module is NOT imported by any live code path. It is retained only for
 * backward compatibility. New code should use generateUnifiedClosing() from
 * tour-closing-dispatcher.ts instead.
 *
 * See ARCH-01 in reports/tour_qa_report.md for context.
 *
 * Original purpose: Creates a warm, human-like conclusion to the visit.
 * Reflects on what was seen, thanks personally, suggests next steps.
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";
import type { SocialMode } from "./social-context";
import type { NarrativeStructure } from "./narrative-arc";
import { generateNarrativeEnding } from "./narrative-arc";

export interface TourEndingData {
  museumName: string;
  stopsVisited: number;
  totalStops: number;
  topicsExplored: string[];
  questionsAsked: number;
  duration: number; // minutes
  language: Language;
  socialMode: SocialMode;
  /** Narrative structure for story-based ending */
  narrativeStructure?: NarrativeStructure;
}

export interface TourEnding {
  reflection: string;
  thanks: string;
  suggestions: string[];
  closing: string;
}

/**
 * Generate a warm, human-like tour ending
 */
export function generateTourEnding(data: TourEndingData): TourEnding {
  const { museumName, stopsVisited, topicsExplored, questionsAsked, duration, language, socialMode, narrativeStructure } = data;

  // If we have a narrative structure, use its resolution for a story-complete ending
  let reflection: string;
  if (narrativeStructure) {
    // Use the narrative ending for a satisfying story conclusion
    reflection = generateNarrativeEnding(narrativeStructure, stopsVisited, language);
  } else {
    // Fall back to standard reflection
    reflection = generateReflection(museumName, stopsVisited, topicsExplored, language, socialMode);
  }

  // Personal thanks
  const thanks = generateThanks(questionsAsked, duration, language, socialMode);

  // Suggestions for next steps
  const suggestions = generateSuggestions(museumName, topicsExplored, stopsVisited, language, socialMode);

  // Warm closing
  const closing = generateClosing(language, socialMode);

  return {
    reflection,
    thanks,
    suggestions,
    closing,
  };
}

/**
 * Generate reflection on the visit
 */
function generateReflection(
  museumName: string,
  stopsVisited: number,
  topicsExplored: string[],
  language: Language,
  socialMode: SocialMode
): string {
  const reflections: FullLanguageRecord<string[]> = langRecord({
    en: [
      `We've explored ${stopsVisited} incredible pieces together at ${museumName}.`,
      `What a journey we've had through ${museumName}—${stopsVisited} stops, each with its own story.`,
      `Together, we've discovered ${stopsVisited} remarkable works at ${museumName}.`,
      `We've walked through ${stopsVisited} different moments in history and art here at ${museumName}.`,
    ],
    es: [
      `Hemos explorado ${stopsVisited} piezas increíbles juntos en ${museumName}.`,
      `Qué viaje hemos tenido por ${museumName}—${stopsVisited} paradas, cada una con su propia historia.`,
      `Juntos, hemos descubierto ${stopsVisited} obras notables en ${museumName}.`,
      `Hemos caminado por ${stopsVisited} momentos diferentes en la historia y el arte aquí en ${museumName}.`,
    ],
    he: [
      `חקרנו יחד ${stopsVisited} יצירות מדהימות ב-${museumName}.`,
      `איזה מסע עברנו ב-${museumName}—${stopsVisited} תחנות, כל אחת עם הסיפור שלה.`,
      `יחד, גילינו ${stopsVisited} יצירות יוצאות דופן ב-${museumName}.`,
      `עברנו דרך ${stopsVisited} רגעים שונים בהיסטוריה ובאמנות כאן ב-${museumName}.`,
    ],
  });

  let base = reflections[language][Math.floor(Math.random() * reflections[language].length)];

  // Add topic-specific reflection
  if (topicsExplored.length > 0) {
    const topTopic = topicsExplored[0];
    const topicReflections: Record<string, FullLanguageRecord<string>> = langRecordMap({
      "ancient history": {
        en: " From ancient civilizations to modern interpretations, we've seen how art connects across millennia.",
        es: " Desde civilizaciones antiguas hasta interpretaciones modernas, hemos visto cómo el arte conecta a través de milenios.",
        he: " מציביליזציות עתיקות ועד פרשנויות מודרניות, ראינו איך האמנות מחברת לאורך אלפי שנים.",
      },
      "impressionism": {
        en: " We've witnessed how artists captured fleeting moments of light and life.",
        es: " Hemos presenciado cómo los artistas capturaron momentos fugaces de luz y vida.",
        he: " היינו עדים לאיך אמנים תפסו רגעים חולפים של אור וחיים.",
      },
      "modern art": {
        en: " We've explored how artists broke boundaries and redefined what art can be.",
        es: " Hemos explorado cómo los artistas rompieron límites y redefinieron lo que el arte puede ser.",
        he: " חקרנו איך אמנים שברו גבולות והגדירו מחדש מה יכולה להיות אמנות.",
      },
      "sculpture": {
        en: " We've seen how artists shaped space, form, and emotion in three dimensions.",
        es: " Hemos visto cómo los artistas dieron forma al espacio, la forma y la emoción en tres dimensiones.",
        he: " ראינו איך אמנים עיצבו מרחב, צורה ורגש בשלושה ממדים.",
      },
    });

    const topicReflection = topicReflections[topTopic.toLowerCase()];
    if (topicReflection) {
      base += topicReflection[language];
    }
  }

  // Adjust for social mode
  if (socialMode === "kids") {
    base = language === "es"
      ? base.replace(/Hemos/g, "Hemos").replace(/juntos/g, "juntos, ¿verdad?")
      : base.replace(/We've/g, "We've").replace(/together/g, "together, right?");
  }

  return base;
}

/**
 * Generate personal thanks
 */
function generateThanks(
  questionsAsked: number,
  duration: number,
  language: Language,
  socialMode: SocialMode
): string {
  const thanks: FullLanguageRecord<string[]> = langRecord({
    en: [
      "Thank you for sharing this experience with me.",
      "It's been a pleasure guiding you through this journey.",
      "Thank you for letting me be part of your visit today.",
      "I'm grateful we got to explore this together.",
    ],
    es: [
      "Gracias por compartir esta experiencia conmigo.",
      "Ha sido un placer guiarte en este viaje.",
      "Gracias por permitirme ser parte de tu visita hoy.",
      "Estoy agradecido de que hayamos podido explorar esto juntos.",
    ],
    he: [
      "תודה ששיתפת אותי בחוויה הזו.",
      "זה היה תענוג להדריך אותך במסע הזה.",
      "תודה שנתת לי להיות חלק מהביקור שלך היום.",
      "אני אסיר תודה שהצלחנו לחקור את זה יחד.",
    ],
  });

  let base = thanks[language][Math.floor(Math.random() * thanks[language].length)];

  // Add specific thanks based on engagement
  if (questionsAsked >= 3) {
    base += language === "es"
      ? " Tus preguntas hicieron que esta visita fuera especialmente rica."
      : " Your questions made this visit especially rich.";
  } else if (duration > 90) {
    base += language === "es"
      ? " Me encantó que te tomaras tu tiempo para realmente ver cada pieza."
      : " I loved that you took your time to really see each piece.";
  }

  // Adjust for social mode
  if (socialMode === "kids") {
    base += language === "es"
      ? " ¡Fue genial explorar contigo!"
      : " It was great exploring with you!";
  } else if (socialMode === "date") {
    base += language === "he"
      ? " מקווה שנהניתם לגלות את זה ביחד."
      : language === "es"
        ? " Espero que hayan disfrutado descubriendo esto juntos."
        : " I hope you both enjoyed discovering this together.";
  } else if (socialMode === "friends") {
    base += language === "es"
      ? " Fue divertido ver cómo discutían y compartían sus pensamientos."
      : " It was fun seeing how you all discussed and shared your thoughts.";
  }

  return base;
}

/**
 * Generate suggestions for next steps
 */
function generateSuggestions(
  museumName: string,
  topicsExplored: string[],
  stopsVisited: number,
  language: Language,
  socialMode: SocialMode
): string[] {
  const suggestions: string[] = [];

  // In-museum suggestions
  const inMuseumSuggestions: FullLanguageRecord<string[]> = langRecord({
    en: [
      `If you have time, the ${museumName} gift shop has beautiful reproductions of some pieces we saw.`,
      `The café here is lovely—perfect for reflecting on what we've explored.`,
      `There's a special exhibition on the second floor we didn't get to—worth checking out if you're curious.`,
      `The museum library is open to visitors and has fascinating books about the artists we discussed.`,
    ],
    es: [
      `Si tienes tiempo, la tienda de regalos de ${museumName} tiene hermosas reproducciones de algunas piezas que vimos.`,
      `El café aquí es encantador—perfecto para reflexionar sobre lo que hemos explorado.`,
      `Hay una exposición especial en el segundo piso a la que no llegamos—vale la pena verla si tienes curiosidad.`,
      `La biblioteca del museo está abierta a los visitantes y tiene libros fascinantes sobre los artistas que discutimos.`,
    ],
    he: [
      `אם יש לך זמן, לחנות המזכרות של ${museumName} יש שכפולים יפים של כמה מהיצירות שראינו.`,
      `בית הקפה כאן נהדר—מושלם להרהור על מה שחקרנו.`,
      `יש תערוכה מיוחדת בקומה השנייה שלא הספקנו לראות—שווה לבדוק אם אתה סקרן.`,
      `ספריית המוזיאון פתוחה למבקרים ויש בה ספרים מרתקים על האמנים שדיברנו עליהם.`,
    ],
  });

  // Add 1-2 in-museum suggestions
  const inMuseum = inMuseumSuggestions[language];
  const selectedInMuseum = inMuseum
    .sort(() => Math.random() - 0.5)
    .slice(0, Math.min(2, Math.floor(Math.random() * 2) + 1));
  suggestions.push(...selectedInMuseum);

  // Outside suggestions based on topics explored
  if (topicsExplored.includes("ancient history")) {
    suggestions.push(
      language === "es"
        ? "Si te gustó la historia antigua, el museo arqueológico de la ciudad tiene una colección increíble."
        : "If you enjoyed ancient history, the city's archaeological museum has an incredible collection."
    );
  } else if (topicsExplored.includes("impressionism")) {
    suggestions.push(
      language === "es"
        ? "Hay una galería de arte moderno cerca que tiene más obras impresionistas—podría ser tu próxima parada."
        : "There's a modern art gallery nearby with more Impressionist works—could be your next stop."
    );
  } else if (topicsExplored.includes("modern art")) {
    suggestions.push(
      language === "es"
        ? "El distrito de arte contemporáneo tiene varias galerías que ampliarían lo que vimos hoy."
        : "The contemporary art district has several galleries that would expand on what we saw today."
    );
  }

  // General outside suggestion
  if (suggestions.length < 3) {
    suggestions.push(
      language === "es"
        ? "El parque cerca del museo es hermoso para caminar y procesar todo lo que vimos."
        : "The park near the museum is beautiful for walking and processing everything we saw."
    );
  }

  // Adjust for social mode
  if (socialMode === "kids") {
    suggestions.push(
      language === "es"
        ? "¡No olviden visitar el área interactiva para niños antes de irse!"
        : "Don't forget to visit the interactive kids' area before you leave!"
    );
  } else if (socialMode === "date") {
    suggestions.push(
      language === "he"
        ? "אם יש לכם עוד זמן, חפשו את בית הקפה ליד הכניסה — מקום טוב להמשיך לדבר על מה שראיתם."
        : language === "es"
          ? "Si les queda tiempo, busquen la cafetería cerca de la entrada — buen lugar para hablar de lo que vieron."
          : "If you have a moment, there's a café near the entrance — a nice spot to talk about what you just saw."
    );
  }

  return suggestions.slice(0, 3); // Return max 3 suggestions
}

/**
 * Generate warm closing
 */
function generateClosing(language: Language, socialMode: SocialMode): string {
  const closings: FullLanguageRecord<string[]> = langRecord({
    en: [
      "Take care, and I hope to see you again soon.",
      "Until next time. Keep exploring.",
      "Safe travels, and keep that curiosity alive.",
      "Wishing you many more discoveries ahead.",
    ],
    es: [
      "Cuídate, y espero verte de nuevo pronto.",
      "Hasta la próxima. Sigue explorando.",
      "Buen viaje, y mantén viva esa curiosidad.",
      "Deseándote muchos más descubrimientos por delante.",
    ],
    he: [
      "שמור על עצמך, ואני מקווה לראות אותך שוב בקרוב.",
      "עד הפעם הבאה. המשך לחקור.",
      "נסיעה בטוחה, ותשמור על הסקרנות הזו.",
      "מאחל לך עוד הרבה גילויים בהמשך.",
    ],
  });

  let base = closings[language][Math.floor(Math.random() * closings[language].length)];

  // Adjust for social mode
  if (socialMode === "kids") {
    base = language === "es"
      ? "¡Fue genial explorar contigo! ¡Hasta la próxima!"
      : "It was great exploring with you! Until next time!";
  } else if (socialMode === "date") {
    base = language === "he"
      ? "תהנו משאר היום ביחד."
      : language === "es"
        ? "Que disfruten el resto del día juntos."
        : "Enjoy the rest of your day together.";
  } else if (socialMode === "friends") {
    base = language === "es"
      ? "Que sigan explorando juntos."
      : "Keep exploring together.";
  }

  return base;
}

/**
 * Format the complete ending as a single spoken script
 */
export function formatTourEnding(ending: TourEnding, language: Language): string {
  const parts: string[] = [];

  // Reflection
  parts.push(ending.reflection);

  // Thanks
  parts.push(ending.thanks);

  // Suggestions (with natural transitions)
  if (ending.suggestions.length > 0) {
    const suggestionIntro = language === "es"
      ? "Si quieres seguir explorando, aquí hay algunas ideas:"
      : "If you want to keep exploring, here are some ideas:";
    parts.push(suggestionIntro);

    ending.suggestions.forEach((suggestion, index) => {
      if (index === ending.suggestions.length - 1 && ending.suggestions.length > 1) {
        const finalPrefix = language === "es" ? "Y finalmente," : "And finally,";
        parts.push(`${finalPrefix} ${suggestion.toLowerCase()}`);
      } else {
        parts.push(suggestion);
      }
    });
  }

  // Closing
  parts.push(ending.closing);

  return parts.join(" ");
}

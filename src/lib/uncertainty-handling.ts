/**
 * Uncertainty Handling System
 * Gracefully handles situations where the guide doesn't know something with confidence
 * Never fabricates specifics, always offers reliable context and suggestions
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";
import type { DataProvenance } from "@/types/tour";

export interface UncertaintyResponse {
  acknowledgment: string;
  context: string;
  suggestion?: string;
}

/**
 * Determine if we should use uncertainty handling
 */
export function shouldUseUncertaintyHandling(
  confidence: number,
  provenance: DataProvenance,
  hasSpecificDetails: boolean
): boolean {
  // Use uncertainty handling if:
  // 1. Confidence is below threshold
  // 2. Provenance is general-context
  // 3. We're missing specific details (dates, names, etc.)
  
  const LOW_CONFIDENCE_THRESHOLD = 0.6;
  
  if (confidence < LOW_CONFIDENCE_THRESHOLD) return true;
  if (provenance === "general-context") return true;
  if (!hasSpecificDetails) return true;
  
  return false;
}

/**
 * Generate graceful uncertainty acknowledgment
 */
function generateAcknowledgment(language: Language = "en"): string {
  const acknowledgments: FullLanguageRecord<string[]> = langRecord({
    en: [
      "I don't have a definitive answer for that,",
      "I'm not certain about the specifics,",
      "I don't have complete information on that,",
      "That's something I'm not entirely sure about,",
      "I don't have verified details on that particular point,",
    ],
    es: [
      "No tengo una respuesta definitiva para eso,",
      "No estoy seguro de los detalles específicos,",
      "No tengo información completa sobre eso,",
      "Eso es algo de lo que no estoy completamente seguro,",
      "No tengo detalles verificados sobre ese punto particular,",
    ],
    he: [
      "אין לי תשובה מוחלטת לזה,",
      "אני לא בטוח בפרטים הספציפיים,",
      "אין לי מידע מלא על זה,",
      "זה משהו שאני לא לגמרי בטוח לגביו,",
      "אין לי פרטים מאומתים על הנקודה הספציפית הזו,",
    ],
  });

  const options = acknowledgments[language];
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Generate reliable context when uncertain
 */
function generateReliableContext(
  topic: string,
  provenance: DataProvenance,
  language: Language = "en"
): string {
  const contexts: FullLanguageRecord<Record<DataProvenance, string[]>> = langRecord({
    en: {
      "museum-verified": [
        "but here's what the museum's records indicate about similar pieces.",
        "but based on what we know about this period and style,",
        "but here's what historians generally agree on about this type of work.",
      ],
      "curated-verified": [
        "but based on published information about this collection,",
        "but here's what we've gathered from public records about this,",
        "but based on what's generally known about this type of work,",
      ],
      "web-sourced": [
        "but here's what art historians generally agree on about this period.",
        "but based on scholarly research about similar works,",
        "but here's the general consensus among experts.",
      ],
      "general-context": [
        "but here's what historians generally agree on about this period.",
        "but based on what we know about art from this era,",
        "but here's the general understanding of this type of work.",
      ],
    },
    es: {
      "museum-verified": [
        "pero esto es lo que indican los registros del museo sobre piezas similares.",
        "pero basado en lo que sabemos sobre este período y estilo,",
        "pero esto es en lo que los historiadores generalmente están de acuerdo sobre este tipo de obra.",
      ],
      "curated-verified": [
        "pero según la información publicada sobre esta colección,",
        "pero basado en lo que hemos recopilado de registros públicos,",
        "pero basado en lo que generalmente se sabe sobre este tipo de obra,",
      ],
      "web-sourced": [
        "pero esto es en lo que los historiadores del arte generalmente están de acuerdo sobre este período.",
        "pero basado en la investigación académica sobre obras similares,",
        "pero esta es la opinión general entre los expertos.",
      ],
      "general-context": [
        "pero esto es en lo que los historiadores generalmente están de acuerdo sobre este período.",
        "pero basado en lo que sabemos sobre el arte de esta época,",
        "pero esta es la comprensión general de este tipo de obra.",
      ],
    },
    he: {
      "museum-verified": [
        "אבל הנה מה שרשומות המוזיאון מציינות לגבי יצירות דומות.",
        "אבל על סמך מה שאנחנו יודעים על התקופה והסגנון הזה,",
        "אבל הנה מה שהיסטוריונים בדרך כלל מסכימים לגבי סוג זה של יצירה.",
      ],
      "curated-verified": [
        "אבל על סמך מידע שפורסם על אוסף זה,",
        "אבל על סמך מה שאספנו מרשומות ציבוריות,",
        "אבל על סמך מה שידוע באופן כללי על סוג זה של יצירה,",
      ],
      "web-sourced": [
        "אבל הנה מה שהיסטוריוני אמנות בדרך כלל מסכימים לגבי התקופה הזו.",
        "אבל על סמך מחקר אקדמי על יצירות דומות,",
        "אבל הנה הקונצנזוס הכללי בין המומחים.",
      ],
      "general-context": [
        "אבל הנה מה שהיסטוריונים בדרך כלל מסכימים לגבי התקופה הזו.",
        "אבל על סמך מה שאנחנו יודעים על אמנות מתקופה זו,",
        "אבל הנה ההבנה הכללית של סוג זה של יצירה.",
      ],
    },
  });

  // Fallback to general-context if provenance type isn't in our map
  // (e.g., "scholarly" provenance which isn't separately handled)
  const langContexts = contexts[language] || contexts.en;
  const options = langContexts[provenance] || langContexts["general-context"];
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Generate suggestions for learning more
 */
function generateSuggestion(
  museumName: string,
  hasRelatedObjects: boolean,
  language: Language = "en"
): string {
  const suggestions: FullLanguageRecord<string[]> = langRecord({
    en: [
      `You might find more specific information in ${museumName}'s collection database or by asking a museum docent.`,
      `The museum's curatorial team would have the most detailed information about this.`,
      `If you're interested in learning more, I'd suggest looking at other pieces from this same period—they often provide helpful context.`,
      `The museum library or archives might have more detailed records about this piece.`,
      `A museum curator or docent would be the best source for the specific details you're looking for.`,
    ],
    es: [
      `Podrías encontrar información más específica en la base de datos de la colección de ${museumName} o preguntando a un guía del museo.`,
      `El equipo curatorial del museo tendría la información más detallada sobre esto.`,
      `Si estás interesado en aprender más, sugeriría mirar otras piezas del mismo período—a menudo proporcionan contexto útil.`,
      `La biblioteca o archivos del museo podrían tener registros más detallados sobre esta pieza.`,
      `Un curador o guía del museo sería la mejor fuente para los detalles específicos que buscas.`,
    ],
    he: [
      `אולי תמצא מידע ספציפי יותר במאגר האוסף של ${museumName} או על ידי שאלת מדריך במוזיאון.`,
      `לצוות האוצרות של המוזיאון יהיה המידע המפורט ביותר על זה.`,
      `אם אתה מעוניין ללמוד עוד, אני מציע להסתכל על יצירות אחרות מאותה תקופה—הן לעתים קרובות מספקות הקשר מועיל.`,
      `לספריית המוזיאון או לארכיון יכולות להיות רשומות מפורטות יותר על היצירה הזו.`,
      `אוצר או מדריך במוזיאון יהיו המקור הטוב ביותר לפרטים הספציפיים שאתה מחפש.`,
    ],
  });

  if (hasRelatedObjects) {
    const relatedSuggestions: FullLanguageRecord<string[]> = langRecord({
      en: [
        `There are other pieces in this section that might provide more context. Would you like to explore those?`,
        `I can point you to similar works in the collection that have more detailed documentation.`,
        `Other works nearby from the same period might give you the context you're looking for.`,
      ],
      es: [
        `Hay otras piezas en esta sección que podrían proporcionar más contexto. ¿Te gustaría explorarlas?`,
        `Puedo señalarte obras similares en la colección que tienen documentación más detallada.`,
        `Otras obras cercanas del mismo período podrían darte el contexto que buscas.`,
      ],
      he: [
        `יש יצירות אחרות בחלק זה שעשויות לספק יותר הקשר. תרצה לחקור אותן?`,
        `אני יכול להפנות אותך ליצירות דומות באוסף שיש להן תיעוד מפורט יותר.`,
        `יצירות אחרות קרובות מאותה תקופה עשויות לתת לך את ההקשר שאתה מחפש.`,
      ],
    });
    return relatedSuggestions[language][Math.floor(Math.random() * relatedSuggestions[language].length)];
  }

  const options = suggestions[language];
  return options[Math.floor(Math.random() * options.length)];
}

/**
 * Generate a complete uncertainty response
 */
export function generateUncertaintyResponse(
  topic: string,
  confidence: number,
  provenance: DataProvenance,
  museumName: string,
  hasRelatedObjects: boolean = false,
  language: Language = "en"
): UncertaintyResponse {
  const acknowledgment = generateAcknowledgment(language);
  const context = generateReliableContext(topic, provenance, language);
  const suggestion = generateSuggestion(museumName, hasRelatedObjects, language);

  return {
    acknowledgment,
    context,
    suggestion,
  };
}

/**
 * Format uncertainty response as a complete answer
 */
export function formatUncertaintyResponse(
  response: UncertaintyResponse,
  generalContext?: string,
  language: Language = "en"
): string {
  const parts: string[] = [];

  // Acknowledgment
  parts.push(response.acknowledgment);

  // Add general context if available
  if (generalContext) {
    parts.push(response.context);
    parts.push(generalContext);
  } else {
    // Just the context phrase
    parts.push(response.context);
  }

  // Suggestion
  if (response.suggestion) {
    parts.push(response.suggestion);
  }

  return parts.join(" ");
}

/**
 * Check if a question asks for specific details that might not be available
 */
export function asksForSpecifics(question: string, language: Language = "en"): {
  asksForSpecifics: boolean;
  type: "date" | "name" | "meaning" | "technique" | "none";
} {
  const lowerQuestion = question.toLowerCase();
  
  // Date-related
  const datePatterns = language === "he"
    ? ["מתי", "שנה", "תאריך", "תקופה ספציפית"]
    : language === "es" 
      ? ["cuándo", "año", "fecha", "período específico"]
      : ["when", "year", "date", "specific period", "exact date"];
  
  // Name-related
  const namePatterns = language === "he"
    ? ["שם", "מי", "אמן ספציפי", "מחבר", "יוצר"]
    : language === "es"
      ? ["nombre", "quién", "artista específico", "autor"]
      : ["name", "who", "specific artist", "author", "creator"];
  
  // Meaning-related
  const meaningPatterns = language === "he"
    ? ["משמעות", "מה זה אומר", "מייצג", "סמל"]
    : language === "es"
      ? ["significado", "qué significa", "representa", "símbolo"]
      : ["meaning", "what does it mean", "represents", "symbol", "significance"];
  
  // Technique-related
  const techniquePatterns = language === "he"
    ? ["טכניקה", "איך נעשה", "שיטה", "תהליך"]
    : language === "es"
      ? ["técnica", "cómo se hizo", "método", "proceso"]
      : ["technique", "how was it made", "method", "process", "how did they"];

  if (datePatterns.some(pattern => lowerQuestion.includes(pattern))) {
    return { asksForSpecifics: true, type: "date" };
  }
  
  if (namePatterns.some(pattern => lowerQuestion.includes(pattern))) {
    return { asksForSpecifics: true, type: "name" };
  }
  
  if (meaningPatterns.some(pattern => lowerQuestion.includes(pattern))) {
    return { asksForSpecifics: true, type: "meaning" };
  }
  
  if (techniquePatterns.some(pattern => lowerQuestion.includes(pattern))) {
    return { asksForSpecifics: true, type: "technique" };
  }

  return { asksForSpecifics: false, type: "none" };
}

/**
 * Generate general context for a specific type of question
 */
export function generateGeneralContextForType(
  type: "date" | "name" | "meaning" | "technique" | "none",
  currentStopTitle: string,
  language: Language = "en"
): string {
  const contexts: FullLanguageRecord<Record<"date" | "name" | "meaning" | "technique", string[]>> = langRecord({
    en: {
      date: [
        "Works from this period typically date from the broader historical era, though exact dates often require archival research.",
        "Pieces like this are generally attributed to a specific century or artistic movement rather than exact years.",
        "Art historians usually place works of this style within a range of decades rather than pinpointing exact dates.",
      ],
      name: [
        "Many works from this period were created by artists whose names have been lost to history, or are attributed to workshops rather than individuals.",
        "Attribution in art history is often complex, with many pieces having uncertain or disputed authorship.",
        "The specific creator of many historical works remains unknown, though we can discuss the style and period.",
      ],
      meaning: [
        "The interpretation of art is often subjective, and different scholars have varying views on what works represent.",
        "Art historians debate the meanings of many pieces, with multiple valid interpretations possible.",
        "The symbolism and meaning in art can be complex, with layers of interpretation that evolve over time.",
      ],
      technique: [
        "The techniques used in creating art from this period followed established practices of the time, though specific methods varied by artist and workshop.",
        "Artists of this era typically used traditional methods passed down through generations, with variations based on regional practices.",
        "The creation process involved standard techniques of the period, though individual artists would have had their own approaches.",
      ],
    },
    es: {
      date: [
        "Las obras de este período típicamente datan de la era histórica más amplia, aunque las fechas exactas a menudo requieren investigación archivística.",
        "Piezas como esta generalmente se atribuyen a un siglo o movimiento artístico específico en lugar de años exactos.",
        "Los historiadores del arte generalmente ubican obras de este estilo dentro de un rango de décadas en lugar de precisar fechas exactas.",
      ],
      name: [
        "Muchas obras de este período fueron creadas por artistas cuyos nombres se han perdido en la historia, o se atribuyen a talleres en lugar de individuos.",
        "La atribución en la historia del arte a menudo es compleja, con muchas piezas teniendo autoría incierta o disputada.",
        "El creador específico de muchas obras históricas permanece desconocido, aunque podemos discutir el estilo y el período.",
      ],
      meaning: [
        "La interpretación del arte a menudo es subjetiva, y diferentes académicos tienen puntos de vista variados sobre lo que las obras representan.",
        "Los historiadores del arte debaten los significados de muchas piezas, con múltiples interpretaciones válidas posibles.",
        "El simbolismo y el significado en el arte pueden ser complejos, con capas de interpretación que evolucionan con el tiempo.",
      ],
      technique: [
        "Las técnicas utilizadas en la creación de arte de este período siguieron prácticas establecidas de la época, aunque los métodos específicos variaron según el artista y el taller.",
        "Los artistas de esta época típicamente usaron métodos tradicionales transmitidos a través de generaciones, con variaciones basadas en prácticas regionales.",
        "El proceso de creación involucró técnicas estándar del período, aunque los artistas individuales habrían tenido sus propios enfoques.",
      ],
    },
    he: {
      date: [
        "יצירות מתקופה זו בדרך כלל מתוארכות לתקופה ההיסטורית הרחבה יותר, אם כי תאריכים מדויקים דורשים לעתים קרובות מחקר ארכיוני.",
        "יצירות כאלה מיוחסות בדרך כלל למאה או לתנועה אמנותית ספציפית ולא לשנים מדויקות.",
        "היסטוריוני אמנות בדרך כלל ממקמים יצירות בסגנון זה בטווח של עשורים ולא קובעים תאריכים מדויקים.",
      ],
      name: [
        "יצירות רבות מתקופה זו נוצרו על ידי אמנים ששמותיהם אבדו בהיסטוריה, או מיוחסות לסדנאות ולא ליחידים.",
        "ייחוס בהיסטוריה של האמנות הוא לעתים קרובות מורכב, עם יצירות רבות שיש להן ייחוס לא ברור או שנוי במחלוקת.",
        "היוצר הספציפי של יצירות היסטוריות רבות נשאר לא ידוע, אם כי אנחנו יכולים לדון בסגנון ובתקופה.",
      ],
      meaning: [
        "הפרשנות של אמנות היא לעתים קרובות סובייקטיבית, וחוקרים שונים מחזיקים בדעות שונות על מה שיצירות מייצגות.",
        "היסטוריוני אמנות מתווכחים על המשמעויות של יצירות רבות, עם מספר פרשנויות תקפות אפשריות.",
        "הסמליות והמשמעות באמנות יכולות להיות מורכבות, עם שכבות של פרשנות שמתפתחות לאורך זמן.",
      ],
      technique: [
        "הטכניקות שהשתמשו בהן ביצירת אמנות מתקופה זו עקבו אחר הנהלים המקובלים של התקופה, אם כי שיטות ספציפיות השתנו לפי אמן וסדנה.",
        "אמנים מתקופה זו בדרך כלל השתמשו בשיטות מסורתיות שהועברו לאורך דורות, עם וריאציות על פי נהגים אזוריים.",
        "תהליך היצירה כלל טכניקות סטנדרטיות של התקופה, אם כי לאמנים בודדים היו גישות משלהם.",
      ],
    },
  });

  if (type === "none") {
    const noneResponses: FullLanguageRecord<string> = langRecord({
      en: "Here's some general information about this type of work.",
      es: "Aquí hay información general sobre este tipo de obra.",
      he: "הנה מידע כללי על סוג זה של יצירה.",
    });
    return noneResponses[language];
  }

  const options = contexts[language][type];
  return options[Math.floor(Math.random() * options.length)];
}

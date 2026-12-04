/**
 * Cultural Sensitivity System
 * Ensures the guide acknowledges cultural origins, power dynamics,
 * and multiple interpretations with thoughtful, respectful language
 */

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";

/**
 * Types of cultural context to acknowledge
 */
export type CulturalContextType =
  | "origin"            // Where this comes from
  | "acquisition"       // How it got here
  | "interpretation"    // Multiple meanings
  | "sacred"           // Religious/spiritual significance
  | "representation"    // Who is depicted and how
  | "colonial"          // Colonial history context
  | "repatriation"      // Ongoing debates about return
  | "living-culture"    // Still practiced today
  | "contested-name";   // The object's name itself is politically charged

/**
 * Sensitivity level for content
 */
export type SensitivityLevel = "standard" | "elevated" | "high";

/**
 * Cultural context information
 */
export interface CulturalContext {
  type: CulturalContextType;
  level: SensitivityLevel;
  acknowledgment: string;
  additionalContext?: string;
}

/**
 * Origin acknowledgment phrases
 */
const ORIGIN_ACKNOWLEDGMENTS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "This comes from {origin}, and carries the traditions of that culture.",
    "Created within {origin} traditions, this piece reflects a worldview that may differ from Western perspectives.",
    "This is from {origin}. The people who made this had their own deep reasons and meanings.",
    "Originally from {origin} — a culture with its own rich history and values.",
    "This belongs to the artistic tradition of {origin}.",
  ],
  es: [
    "Esto proviene de {origin} y lleva las tradiciones de esa cultura.",
    "Creado dentro de las tradiciones de {origin}, refleja una visión del mundo diferente.",
    "Esto es de {origin}. Las personas que lo crearon tenían sus propias razones profundas.",
    "Originalmente de {origin} — una cultura con su propia rica historia y valores.",
  ],
  he: [
    "זה מגיע מ{origin}, ונושא את המסורות של התרבות הזו.",
    "נוצר במסורות של {origin}, היצירה הזו משקפת השקפת עולם ייחודית.",
    "זה מ{origin}. האנשים שיצרו את זה היו להם סיבות ומשמעויות עמוקות משלהם.",
    "במקור מ{origin} — תרבות עם היסטוריה וערכים עשירים משלה.",
  ],
});

/**
 * Acquisition context phrases (how objects came to be in museums)
 */
const ACQUISITION_CONTEXT: FullLanguageRecord<Record<string, string[]>> = langRecord({
  en: {
    neutral: [
      "This came to the museum through {method}.",
      "The museum acquired this through {method}.",
    ],
    gift: [
      "This was donated to the museum.",
      "This came to the collection as a gift.",
    ],
    purchase: [
      "The museum purchased this from {source}.",
      "This was acquired through purchase.",
    ],
    colonial: [
      "This was taken during a period when many objects were removed from their places of origin. Its presence here is part of an ongoing conversation.",
      "This object left its homeland during colonial times. Museums today are reconsidering these histories.",
      "How this came to be here is complicated. It was acquired during a time of unequal power.",
    ],
    expedition: [
      "This was brought back from an expedition. Such collecting practices are viewed differently today.",
      "Acquired during an archaeological expedition — practices that are now more carefully regulated and ethically considered.",
    ],
    contested: [
      "The ownership of this object is debated. Some believe it should be returned to its place of origin.",
      "There are ongoing discussions about whether this belongs here or should be repatriated.",
    ],
  },
  es: {
    neutral: [
      "Esto llegó al museo a través de {method}.",
    ],
    gift: [
      "Esto fue donado al museo.",
    ],
    purchase: [
      "El museo compró esto de {source}.",
    ],
    colonial: [
      "Esto fue tomado durante un período en que muchos objetos fueron removidos de sus lugares de origen. Su presencia aquí es parte de una conversación continua.",
      "Este objeto dejó su tierra natal durante tiempos coloniales. Los museos hoy están reconsiderando estas historias.",
    ],
    expedition: [
      "Esto fue traído de una expedición. Tales prácticas de recolección se ven de manera diferente hoy.",
    ],
    contested: [
      "La propiedad de este objeto está en debate. Algunos creen que debería ser devuelto.",
    ],
  },
  he: {
    neutral: [
      "זה הגיע למוזיאון דרך {method}.",
    ],
    gift: [
      "זה נתרם למוזיאון.",
    ],
    purchase: [
      "המוזיאון רכש את זה מ{source}.",
    ],
    colonial: [
      "זה נלקח בתקופה שבה חפצים רבים הוסרו ממקומות המוצא שלהם. הנוכחות שלו כאן היא חלק משיחה מתמשכת.",
      "החפץ הזה עזב את ארץ מולדתו בתקופה הקולוניאלית. מוזיאונים היום שוקלים מחדש את ההיסטוריות הללו.",
    ],
    expedition: [
      "זה הובא בחזרה ממשלחת. פרקטיקות איסוף כאלה נתפסות אחרת היום.",
    ],
    contested: [
      "הבעלות על חפץ זה שנויה במחלוקת. יש הסוברים שצריך להחזיר אותו.",
    ],
  },
});

/**
 * Multiple interpretation phrases
 */
const INTERPRETATION_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "There are different ways to understand this.",
    "Scholars have debated what this means.",
    "The meaning here isn't settled — there are multiple views.",
    "Some see this as {interpretationA}. Others read it as {interpretationB}.",
    "What this represents depends on who you ask.",
    "The original meaning may have been different from how we see it today.",
    "This has been interpreted in various ways over time.",
    "We can't be certain what the artist intended.",
    "The people who made this might have seen it very differently.",
  ],
  es: [
    "Hay diferentes formas de entender esto.",
    "Los estudiosos han debatido lo que esto significa.",
    "El significado aquí no está resuelto — hay múltiples puntos de vista.",
    "Algunos ven esto como {interpretationA}. Otros lo leen como {interpretationB}.",
    "Lo que esto representa depende de a quién preguntes.",
    "El significado original puede haber sido diferente de cómo lo vemos hoy.",
  ],
  he: [
    "יש דרכים שונות להבין את זה.",
    "חוקרים התווכחו על המשמעות של זה.",
    "המשמעות כאן לא סגורה — יש מספר נקודות מבט.",
    "יש שרואים את זה כ{interpretationA}. אחרים קוראים את זה כ{interpretationB}.",
    "מה שזה מייצג תלוי במי שאתה שואל.",
    "המשמעות המקורית אולי הייתה שונה מאיך שאנחנו רואים את זה היום.",
  ],
});

/**
 * Sacred/spiritual context phrases
 */
const SACRED_CONTEXT: FullLanguageRecord<string[]> = langRecord({
  en: [
    "This is sacred to the {culture} people. Please approach it with respect.",
    "For the {culture} community, this has deep spiritual significance.",
    "This was created for religious purposes, not as 'art' in the Western sense.",
    "This object was never meant to be displayed in a museum — it was made for sacred use.",
    "Please be aware that this may be spiritually significant to living communities today.",
    "Some members of the {culture} community feel this should not be on public display.",
  ],
  es: [
    "Esto es sagrado para el pueblo {culture}. Por favor acércate con respeto.",
    "Para la comunidad {culture}, esto tiene un profundo significado espiritual.",
    "Esto fue creado con propósitos religiosos, no como 'arte' en el sentido occidental.",
    "Este objeto nunca fue destinado a ser exhibido en un museo — fue hecho para uso sagrado.",
  ],
  he: [
    "זה קדוש לעם ה{culture}. אנא התייחסו בכבוד.",
    "לקהילת ה{culture}, לזה יש משמעות רוחנית עמוקה.",
    "זה נוצר למטרות דתיות, לא כ'אמנות' במובן המערבי.",
    "החפץ הזה מעולם לא נועד להיות מוצג במוזיאון — הוא נוצר לשימוש קדוש.",
  ],
});

/**
 * Representation acknowledgment phrases
 */
const REPRESENTATION_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "This depicts people from {culture}. The way they're shown reflects the views of the artist's time.",
    "The portrayal here may not match how {culture} people see themselves.",
    "Keep in mind this was created by an outsider to the culture being depicted.",
    "This reflects how {culture} people were seen by others — not necessarily the full truth.",
    "Some find this representation problematic. It's worth considering why.",
    "The artist depicted what they saw, but their perspective was shaped by their own culture.",
  ],
  es: [
    "Esto representa a personas de {culture}. La forma en que se muestran refleja las opiniones de la época del artista.",
    "La representación aquí puede no coincidir con cómo las personas {culture} se ven a sí mismas.",
    "Ten en cuenta que esto fue creado por alguien ajeno a la cultura representada.",
  ],
  he: [
    "זה מתאר אנשים מ{culture}. הדרך שבה הם מוצגים משקפת את ההשקפות של תקופת האמן.",
    "הייצוג כאן אולי לא תואם לאיך שאנשי {culture} רואים את עצמם.",
    "זכרו שזה נוצר על ידי מישהו מחוץ לתרבות המתוארת.",
  ],
});

/**
 * Living culture acknowledgments
 */
const LIVING_CULTURE: FullLanguageRecord<string[]> = langRecord({
  en: [
    "The {culture} people are still here. This isn't just history — it's part of a living tradition.",
    "These traditions continue today among {culture} communities.",
    "This represents a culture that is very much alive, not something from the past.",
    "While this object is old, the culture it comes from continues to thrive.",
    "The descendants of the people who made this are still practicing these traditions.",
  ],
  es: [
    "El pueblo {culture} todavía está aquí. Esto no es solo historia — es parte de una tradición viva.",
    "Estas tradiciones continúan hoy entre las comunidades {culture}.",
    "Esto representa una cultura que está muy viva, no algo del pasado.",
  ],
  he: [
    "עם ה{culture} עדיין כאן. זה לא רק היסטוריה — זה חלק ממסורת חיה.",
    "המסורות האלה ממשיכות היום בקרב קהילות {culture}.",
    "זה מייצג תרבות שחיה מאוד, לא משהו מהעבר.",
  ],
});

/**
 * Hedging phrases for uncertain meanings
 */
const HEDGING_PHRASES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "It's thought that",
    "Many believe",
    "One interpretation is",
    "It may represent",
    "Scholars suggest",
    "It's possible that",
    "Some argue that",
    "The prevailing view is",
    "It has been described as",
    "According to one theory,",
  ],
  es: [
    "Se cree que",
    "Muchos creen",
    "Una interpretación es",
    "Puede representar",
    "Los estudiosos sugieren",
    "Es posible que",
    "Algunos argumentan que",
  ],
  he: [
    "חושבים ש",
    "רבים מאמינים",
    "פרשנות אחת היא",
    "זה עשוי לייצג",
    "חוקרים מציעים",
    "ייתכן ש",
    "יש הטוענים ש",
  ],
});

/**
 * Absolute statement softeners
 */
const SOFTENERS: Record<string, Record<string, string>> = langRecord<Record<string, string>>({
  en: {
    "means": "is often interpreted as",
    "represents": "has been understood to represent",
    "symbolizes": "is thought to symbolize",
    "is about": "appears to be about",
    "shows": "seems to show",
    "depicts": "is believed to depict",
    "was made for": "was likely made for",
    "was used for": "may have been used for",
    "tells the story of": "is thought to tell the story of",
    "celebrates": "appears to celebrate",
    "proves": "suggests",
    "demonstrates": "seems to demonstrate",
  },
  es: {
    "significa": "a menudo se interpreta como",
    "representa": "se ha entendido que representa",
    "simboliza": "se cree que simboliza",
    "muestra": "parece mostrar",
  },
  he: {
    "מסמל": "נחשב לסמל",
    "מייצג": "מובן כמייצג",
    "מראה": "נראה שמראה",
  },
});

/**
 * Get a random item from array
 */
function randomFrom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Generate an origin acknowledgment
 */
export function generateOriginAcknowledgment(
  origin: string,
  language: Language
): string {
  const template = randomFrom(ORIGIN_ACKNOWLEDGMENTS[language]);
  return template.replace("{origin}", origin);
}

/**
 * Generate acquisition context
 */
export function generateAcquisitionContext(
  acquisitionType: "neutral" | "gift" | "purchase" | "colonial" | "expedition" | "contested",
  language: Language,
  details?: { method?: string; source?: string }
): string {
  const phrases = ACQUISITION_CONTEXT[language][acquisitionType] || ACQUISITION_CONTEXT[language].neutral;
  let text = randomFrom(phrases);
  
  if (details?.method) {
    text = text.replace("{method}", details.method);
  }
  if (details?.source) {
    text = text.replace("{source}", details.source);
  }
  
  return text;
}

/**
 * Generate interpretation acknowledgment
 */
export function generateInterpretationAcknowledgment(
  language: Language,
  interpretationA?: string,
  interpretationB?: string
): string {
  let text = randomFrom(INTERPRETATION_PHRASES[language]);
  
  if (interpretationA) {
    text = text.replace("{interpretationA}", interpretationA);
  }
  if (interpretationB) {
    text = text.replace("{interpretationB}", interpretationB);
  }
  
  // Remove unfilled placeholders
  text = text.replace(/\{interpretation[AB]\}/g, "...");
  
  return text;
}

/**
 * Generate sacred context acknowledgment
 */
export function generateSacredContext(
  culture: string,
  language: Language
): string {
  const template = randomFrom(SACRED_CONTEXT[language]);
  return template.replace(/\{culture\}/g, culture);
}

/**
 * Generate representation acknowledgment
 */
export function generateRepresentationAcknowledgment(
  culture: string,
  language: Language
): string {
  const template = randomFrom(REPRESENTATION_PHRASES[language]);
  return template.replace(/\{culture\}/g, culture);
}

/**
 * Generate living culture acknowledgment
 */
export function generateLivingCultureAcknowledgment(
  culture: string,
  language: Language
): string {
  const template = randomFrom(LIVING_CULTURE[language]);
  return template.replace(/\{culture\}/g, culture);
}

/**
 * Get a hedging phrase
 */
export function getHedgingPhrase(language: Language): string {
  return randomFrom(HEDGING_PHRASES[language]);
}

/**
 * Soften absolute statements in text
 */
export function softenAbsoluteStatements(
  text: string,
  language: Language
): string {
  const softeners = SOFTENERS[language];
  let result = text;
  
  for (const [absolute, softened] of Object.entries(softeners)) {
    // Case-insensitive replacement, preserving case of first letter
    const regex = new RegExp(`\\b${absolute}\\b`, "gi");
    result = result.replace(regex, (match) => {
      // Preserve capitalization
      if (match[0] === match[0].toUpperCase()) {
        return softened.charAt(0).toUpperCase() + softened.slice(1);
      }
      return softened;
    });
  }
  
  return result;
}

/**
 * Detect if content needs cultural sensitivity
 */
export function detectSensitivityNeeds(
  title: string,
  description: string,
  origin?: string
): {
  needsOriginAcknowledgment: boolean;
  needsAcquisitionContext: boolean;
  needsInterpretationCaveat: boolean;
  needsSacredContext: boolean;
  needsRepresentationNote: boolean;
  needsLivingCultureNote: boolean;
  needsContestedNameNote: boolean;
  suggestedLevel: SensitivityLevel;
} {
  const combined = `${title} ${description} ${origin || ""}`.toLowerCase();
  
  // Indicators for different types of sensitivity
  const sacredKeywords = [
    "sacred", "ritual", "ceremonial", "religious", "spiritual", "funerary",
    "burial", "ancestor", "deity", "god", "goddess", "shrine", "temple",
    "mask", "power figure", "nkisi", "sacred figure",
    // NOTE: "totem", "fetish", and "idol" removed — these are colonial-era
    // terms that delegitimize non-European religious/material practices.
    // "fetish" (Portuguese feitiço) was applied to West African objects;
    // "idol" is Abrahamic-centric; "totem" is Anishinaabe-specific but
    // misapplied globally.
  ];
  
  const colonialIndicators = [
    "expedition", "collected", "brought from", "acquired from", "taken",
    "colonial", "empire", "conquest", "plunder",
  ];
  
  const indigenousCultures = [
    "indigenous", "aboriginal", "first nations",
    "maori", "māori", "inuit", "navajo", "hopi", "lakota", "cherokee", "haida",
    "kwakwaka'wakw", "yoruba", "igbo", "benin", "akan", "kongo", "bamana", "dogon",
    "aztec", "mexica", "maya", "inca", "quechua", "mapuche",
    "polynesian", "melanesian", "micronesian", "hawaiian", "samoan", "tongan",
    "ainu", "adivasi",
    // NOTE: "native" and "tribal" removed as detection terms — they are
    // colonial-era classifiers that should not be used to identify cultures.
    // Instead, we list specific cultural identifiers.
    // "african" and "oceanic" removed — too broad; use specific peoples.
  ];
  
  const interpretationIndicators = [
    "mystery", "unknown", "debated", "uncertain", "possibly", "perhaps",
    "might", "could be", "believed to", "thought to",
  ];
  
  // Contested names — objects whose very naming is politically charged
  const contestedNameIndicators = [
    "elgin", "parthenon marbles", "benin bronzes", "indian gallery",
    "primitive art",
    // NOTE: "oriental" and "tribal art" still detected here because in this
    // context we WANT to flag their appearance as contested/problematic naming
  ];
  
  const needsOriginAcknowledgment = indigenousCultures.some(k => combined.includes(k));
  const needsAcquisitionContext = colonialIndicators.some(k => combined.includes(k));
  const needsSacredContext = sacredKeywords.some(k => combined.includes(k));
  const needsInterpretationCaveat = interpretationIndicators.some(k => combined.includes(k));
  const needsRepresentationNote = needsOriginAcknowledgment && !needsSacredContext;
  const needsLivingCultureNote = indigenousCultures.some(k => combined.includes(k));
  const needsContestedNameNote = contestedNameIndicators.some(k => combined.includes(k));
  
  // Determine sensitivity level
  let suggestedLevel: SensitivityLevel = "standard";
  if (needsSacredContext) {
    suggestedLevel = "high";
  } else if (needsAcquisitionContext || needsOriginAcknowledgment || needsContestedNameNote) {
    suggestedLevel = "elevated";
  }
  
  return {
    needsOriginAcknowledgment,
    needsAcquisitionContext,
    needsInterpretationCaveat,
    needsSacredContext,
    needsRepresentationNote,
    needsLivingCultureNote,
    needsContestedNameNote,
    suggestedLevel,
  };
}

/**
 * Generate cultural context block for a piece
 */
export function generateCulturalContext(
  title: string,
  description: string,
  origin: string | undefined,
  language: Language
): {
  contextBlock: string;
  sensitivityLevel: SensitivityLevel;
} {
  const needs = detectSensitivityNeeds(title, description, origin);
  const blocks: string[] = [];
  
  // Origin acknowledgment
  if (needs.needsOriginAcknowledgment && origin) {
    blocks.push(generateOriginAcknowledgment(origin, language));
  }
  
  // Sacred context (highest priority)
  if (needs.needsSacredContext && origin) {
    blocks.push(generateSacredContext(origin, language));
  }
  
  // Living culture
  if (needs.needsLivingCultureNote && origin && !needs.needsSacredContext) {
    blocks.push(generateLivingCultureAcknowledgment(origin, language));
  }
  
  // Interpretation caveat
  if (needs.needsInterpretationCaveat) {
    blocks.push(generateInterpretationAcknowledgment(language));
  }
  
  return {
    contextBlock: blocks.join(" "),
    sensitivityLevel: needs.suggestedLevel,
  };
}

// =============================================================================
// CONTESTED OBJECTS POLICY (M5)
// =============================================================================

/**
 * Contested object policy: when and how to surface acquisition / repatriation
 * context based on the museum's configured sensitivity level.
 *
 * Rules:
 *   "standard":  Surface acquisition context only when explicitly colonial/contested.
 *                Use neutral, factual language. No editorial opinion.
 *   "elevated":  Surface context for all non-gift acquisitions. Include a sentence
 *                acknowledging ongoing debates. Still factual, not advocacy.
 *   "high":      Surface context for ALL objects, including gifts. Explicitly
 *                mention repatriation debates where relevant. Include community
 *                perspectives. Most transparent mode.
 *
 * CRITICAL: The guide MUST NOT take sides in repatriation debates.
 *   DO:   "There is an ongoing conversation about whether this belongs here."
 *   DON'T: "This should be returned" or "The museum rightfully owns this."
 */
export interface ContestedObjectPolicy {
  /** When to show acquisition context */
  surfaceLevel: SensitivityLevel;
  /** Whether to mention repatriation debates */
  mentionRepatriation: boolean;
  /** Whether to include community perspectives */
  includeCommunityVoice: boolean;
  /** Whether to note the object's contested name */
  noteContestedNames: boolean;
}

export function getContestedObjectPolicy(level: SensitivityLevel): ContestedObjectPolicy {
  switch (level) {
    case "high":
      return {
        surfaceLevel: "high",
        mentionRepatriation: true,
        includeCommunityVoice: true,
        noteContestedNames: true,
      };
    case "elevated":
      return {
        surfaceLevel: "elevated",
        mentionRepatriation: true,
        includeCommunityVoice: false,
        noteContestedNames: true,
      };
    default:
      return {
        surfaceLevel: "standard",
        mentionRepatriation: false,
        includeCommunityVoice: false,
        noteContestedNames: true,
      };
  }
}

/**
 * Generate contested-name context — when the object's name itself is debated
 */
const CONTESTED_NAME_CONTEXT: FullLanguageRecord<string[]> = langRecord({
  en: [
    "The name commonly used for this object is itself a subject of discussion. Some scholars and communities prefer alternative terminology.",
    "It\u2019s worth noting that the naming of this object reflects historical conventions that are being reconsidered.",
  ],
  es: [
    "El nombre com\u00fanmente usado para este objeto es en s\u00ed mismo un tema de discusi\u00f3n. Algunos estudiosos y comunidades prefieren terminolog\u00eda alternativa.",
    "Vale la pena se\u00f1alar que la denominaci\u00f3n de este objeto refleja convenciones hist\u00f3ricas que est\u00e1n siendo reconsideradas.",
  ],
  he: [
    "\u05d4\u05e9\u05dd \u05d4\u05de\u05e7\u05d5\u05d1\u05dc \u05dc\u05d7\u05e4\u05e5 \u05d6\u05d4 \u05d4\u05d5\u05d0 \u05e2\u05e6\u05de\u05d5 \u05e0\u05d5\u05e9\u05d0 \u05dc\u05d3\u05d9\u05d5\u05df. \u05d7\u05d5\u05e7\u05e8\u05d9\u05dd \u05d5\u05e7\u05d4\u05d9\u05dc\u05d5\u05ea \u05de\u05e1\u05d5\u05d9\u05de\u05d5\u05ea \u05de\u05e2\u05d3\u05d9\u05e4\u05d5\u05ea \u05de\u05d5\u05e0\u05d7\u05d9\u05dd \u05d7\u05dc\u05d5\u05e4\u05d9\u05d9\u05dd.",
    "\u05e9\u05d5\u05d5\u05d4 \u05dc\u05e6\u05d9\u05d9\u05df \u05e9\u05d4\u05e9\u05dd \u05e9\u05dc \u05d7\u05e4\u05e5 \u05d6\u05d4 \u05de\u05e9\u05e7\u05e3 \u05de\u05d5\u05e1\u05db\u05de\u05d5\u05ea \u05d4\u05d9\u05e1\u05d8\u05d5\u05e8\u05d9\u05d5\u05ea \u05e9\u05e0\u05d1\u05d7\u05e0\u05d5\u05ea \u05de\u05d7\u05d3\u05e9.",
  ],
});

export function generateContestedNameContext(language: Language): string {
  return randomFrom(CONTESTED_NAME_CONTEXT[language]);
}

/**
 * Apply cultural sensitivity to content
 */
export function applyCulturalSensitivity(
  content: string,
  title: string,
  description: string,
  origin: string | undefined,
  language: Language
): string {
  // First, soften any absolute statements
  let sensitiveContent = softenAbsoluteStatements(content, language);
  
  // Generate cultural context if needed
  const { contextBlock, sensitivityLevel } = generateCulturalContext(
    title,
    description,
    origin,
    language
  );
  
  // Add context block if we have one
  if (contextBlock) {
    // Insert after the first sentence or two
    const sentences = sensitiveContent.match(/[^.!?]+[.!?]+/g) || [sensitiveContent];
    if (sentences.length >= 2) {
      sensitiveContent = `${sentences[0]} ${sentences[1]} ${contextBlock} ${sentences.slice(2).join(" ")}`;
    } else {
      sensitiveContent = `${sensitiveContent} ${contextBlock}`;
    }
  }
  
  return sensitiveContent;
}

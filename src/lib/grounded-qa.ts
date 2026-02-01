/**
 * =============================================================================
 * GROUNDED Q&A SYSTEM
 * =============================================================================
 * 
 * Ensures all Q&A answers are grounded in actual museum/object data.
 * 
 * REQUIREMENTS:
 * - Questions MUST be answered using:
 *   1. Current stop object data (title, artist, date, medium, description)
 *   2. Museum record data (name, website, hours, layout)
 *   3. Stored source URLs for provenance
 * 
 * - If question goes BEYOND sources:
 *   1. Acknowledge uncertainty explicitly
 *   2. Offer to fetch more info or refer to museum staff
 *   3. NEVER fabricate facts
 */

import type { Language } from "./i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Grounded object context from database
 */
export interface GroundedObjectData {
  // Core identification
  id: string;
  title: string;
  
  // Artist info
  artist?: string;
  artistBio?: string;
  
  // Dating
  date?: string;
  period?: string;
  
  // Physical description
  medium?: string;
  dimensions?: string;
  
  // Content
  description?: string;
  shortDescription?: string;
  significance?: string;
  visualDetails?: string;
  
  // Classification
  department?: string;
  culture?: string;
  objectType?: string;
  
  // Location in museum
  galleryLocation?: string;
  galleryName?: string;
  galleryNumber?: string;
  
  // Media
  imageUrl?: string;
  
  // Provenance tracking
  dataSource: "museum-api" | "iiif" | "web-scraped" | "manual" | "placeholder";
  sourceUrl?: string;
  confidence: number;
}

/**
 * Grounded museum context from database
 */
export interface GroundedMuseumData {
  id: string;
  externalId: string;
  name: string;
  city: string;
  country?: string;
  address?: string;
  officialWebsite?: string;
  openingHours?: Record<string, string>;
  layoutNotes?: string;
  floorCount?: number;
  entranceInfo?: string;
}

/**
 * Source citation for answers
 */
export interface SourceCitation {
  type: "museum-api" | "iiif" | "web" | "general-knowledge";
  name: string;
  url?: string;
  confidence: "high" | "medium" | "low";
}

/**
 * Grounded Q&A input with all available context
 */
export interface GroundedQAInput {
  question: string;
  language: Language;
  
  // Grounded context from database
  object?: GroundedObjectData;
  museum?: GroundedMuseumData;
  
  // Previous Q&A in session
  previousQuestions?: string[];
  
  // What guide was saying before question
  narrativeContext?: string;
}

/**
 * Grounded Q&A response with sources
 */
export interface GroundedQAResponse {
  acknowledgment: string;
  answer: string;
  narrativeReconnection: string;
  fullResponse: string;
  
  // Grounding metadata
  isGrounded: boolean;
  groundedIn: ("object" | "museum" | "general-knowledge")[];
  sources: SourceCitation[];
  uncertaintyExpressed: boolean;
  beyondSources: boolean;
}

// =============================================================================
// GROUNDING ANALYSIS
// =============================================================================

/**
 * Question categories and what data they require
 */
export type GroundedQuestionType = 
  | "artist"        // Needs: object.artist, object.artistBio
  | "date"          // Needs: object.date, object.period
  | "medium"        // Needs: object.medium, object.dimensions
  | "meaning"       // Needs: object.description, object.significance
  | "visual"        // Needs: object.visualDetails
  | "location"      // Needs: object.galleryLocation, museum.layoutNotes
  | "museum-info"   // Needs: museum.* (hours, website, etc.)
  | "comparison"    // May need related objects
  | "deeper"        // Needs: rich object data
  | "practical"     // Needs: museum info
  | "beyond";       // Cannot be answered from sources

/**
 * Analyze what data is needed to ground an answer
 */
export function analyzeGroundingNeeds(question: string, language: Language): {
  type: GroundedQuestionType;
  requiredData: string[];
  canBeGrounded: boolean;
} {
  const lowerQ = question.toLowerCase();
  
  // Artist questions
  if (/who (made|created|painted|sculpted)|artist|by whom|quién (hizo|creó|pintó)|מי (יצר|צייר)/i.test(lowerQ)) {
    return {
      type: "artist",
      requiredData: ["object.artist", "object.artistBio"],
      canBeGrounded: true,
    };
  }
  
  // Date questions  
  if (/when|what year|what century|how old|cuándo|qué año|qué siglo|מתי|באיזו שנה/i.test(lowerQ)) {
    return {
      type: "date",
      requiredData: ["object.date", "object.period"],
      canBeGrounded: true,
    };
  }
  
  // Medium/material questions
  if (/what.*(made of|material)|medium|paint|canvas|marble|qué.*(hecho de|material)|medio|מה.*(עשוי|חומר)/i.test(lowerQ)) {
    return {
      type: "medium",
      requiredData: ["object.medium", "object.dimensions"],
      canBeGrounded: true,
    };
  }
  
  // Meaning/significance questions
  if (/what does.*mean|why.*important|significance|symbolize|qué significa|por qué.*importante|מה זה אומר|למה.*חשוב/i.test(lowerQ)) {
    return {
      type: "meaning",
      requiredData: ["object.description", "object.significance"],
      canBeGrounded: true,
    };
  }
  
  // Visual detail questions
  if (/look at|notice|see.*detail|what.*seeing|mira|nota|ver.*detalle|תראה|שים לב/i.test(lowerQ)) {
    return {
      type: "visual",
      requiredData: ["object.visualDetails", "object.description"],
      canBeGrounded: true,
    };
  }
  
  // Location questions
  if (/where.*find|which gallery|floor|location|dónde.*encontrar|qué galería|piso|איפה.*למצוא|באיזו גלריה/i.test(lowerQ)) {
    return {
      type: "location",
      requiredData: ["object.galleryLocation", "museum.layoutNotes"],
      canBeGrounded: true,
    };
  }
  
  // Museum info questions
  if (/open|close|hour|ticket|bathroom|cafe|exit|entrance|abre|cierra|hora|boleto|baño|café|salida|פתוח|סגור|שעות|כרטיס/i.test(lowerQ)) {
    return {
      type: "museum-info",
      requiredData: ["museum.openingHours", "museum.entranceInfo", "museum.address"],
      canBeGrounded: true,
    };
  }
  
  // Comparison questions (harder to ground)
  if (/compare|similar|different|other.*like|comparar|similar|diferente|otro.*como|להשוות|דומה|שונה/i.test(lowerQ)) {
    return {
      type: "comparison",
      requiredData: ["object.period", "object.culture", "object.objectType"],
      canBeGrounded: false, // Would need related objects
    };
  }
  
  // Deep dive requests
  if (/tell me more|go deeper|more about|cuéntame más|profundizar|ספר לי עוד|העמק/i.test(lowerQ)) {
    return {
      type: "deeper",
      requiredData: ["object.description", "object.significance", "object.artistBio"],
      canBeGrounded: true,
    };
  }
  
  // Default: may be beyond our sources
  return {
    type: "beyond",
    requiredData: [],
    canBeGrounded: false,
  };
}

/**
 * Check if we have the data needed to ground an answer
 */
export function canGroundAnswer(
  needs: ReturnType<typeof analyzeGroundingNeeds>,
  object?: GroundedObjectData,
  museum?: GroundedMuseumData
): { hasData: boolean; missingFields: string[]; availableFields: string[] } {
  const missing: string[] = [];
  const available: string[] = [];
  
  for (const required of needs.requiredData) {
    const [entity, field] = required.split(".");
    
    if (entity === "object" && object) {
      const value = object[field as keyof GroundedObjectData];
      if (value !== undefined && value !== null && value !== "") {
        available.push(required);
      } else {
        missing.push(required);
      }
    } else if (entity === "museum" && museum) {
      const value = museum[field as keyof GroundedMuseumData];
      if (value !== undefined && value !== null && value !== "") {
        available.push(required);
      } else {
        missing.push(required);
      }
    } else {
      missing.push(required);
    }
  }
  
  return {
    hasData: missing.length === 0 || available.length > 0,
    missingFields: missing,
    availableFields: available,
  };
}

// =============================================================================
// GROUNDED ANSWER GENERATION
// =============================================================================

/**
 * Generate a fully grounded answer using only available data
 */
export function generateGroundedAnswer(input: GroundedQAInput): GroundedQAResponse {
  const { question, language, object, museum, narrativeContext } = input;
  
  // Analyze what we need
  const needs = analyzeGroundingNeeds(question, language);
  const grounding = canGroundAnswer(needs, object, museum);
  
  // Build source citations
  const sources: SourceCitation[] = [];
  if (object?.sourceUrl) {
    sources.push({
      type: object.dataSource === "museum-api" ? "museum-api" : 
            object.dataSource === "iiif" ? "iiif" : "web",
      name: museum?.name || "Museum Collection",
      url: object.sourceUrl,
      confidence: object.confidence >= 0.8 ? "high" : object.confidence >= 0.5 ? "medium" : "low",
    });
  }
  if (museum?.officialWebsite) {
    sources.push({
      type: "web",
      name: `${museum.name} Official Website`,
      url: museum.officialWebsite,
      confidence: "high",
    });
  }
  
  // Select acknowledgment
  const acknowledgment = selectGroundedAcknowledgment(needs.type, language);
  
  // Generate grounded answer
  let answer: string;
  let isGrounded = true;
  let beyondSources = false;
  let uncertaintyExpressed = false;
  const groundedIn: ("object" | "museum" | "general-knowledge")[] = [];
  
  if (!grounding.hasData && !needs.canBeGrounded) {
    // Cannot answer - express uncertainty
    answer = generateBeyondSourcesResponse(question, museum, language);
    isGrounded = false;
    beyondSources = true;
    uncertaintyExpressed = true;
  } else if (grounding.missingFields.length > 0 && grounding.availableFields.length === 0) {
    // No data available - express uncertainty
    answer = generateMissingDataResponse(needs.type, object, museum, language);
    isGrounded = false;
    uncertaintyExpressed = true;
  } else {
    // We have data - generate grounded answer
    answer = generateAnswerFromData(needs.type, object, museum, grounding, language);
    
    // Track what we grounded in
    if (grounding.availableFields.some(f => f.startsWith("object."))) {
      groundedIn.push("object");
    }
    if (grounding.availableFields.some(f => f.startsWith("museum."))) {
      groundedIn.push("museum");
    }
    
    // Partial data - note uncertainty for missing parts
    if (grounding.missingFields.length > 0) {
      answer += generatePartialDataNote(grounding.missingFields, museum, language);
      uncertaintyExpressed = true;
    }
  }
  
  // Generate reconnection
  const narrativeReconnection = selectGroundedReconnection(language, beyondSources);
  
  // Combine into full response
  const fullResponse = combineGroundedResponse(acknowledgment, answer, narrativeReconnection, sources, language);
  
  return {
    acknowledgment,
    answer,
    narrativeReconnection,
    fullResponse,
    isGrounded,
    groundedIn,
    sources,
    uncertaintyExpressed,
    beyondSources,
  };
}

// =============================================================================
// ACKNOWLEDGMENTS
// =============================================================================

function selectGroundedAcknowledgment(type: GroundedQuestionType, language: Language): string {
  const acks: Record<Language, Record<string, string[]>> = {
    en: {
      artist: ["Good question about the artist.", "I'm glad you asked about who made this."],
      date: ["Let me tell you about when this was created.", "Good timing question."],
      medium: ["The materials here are interesting.", "Good eye for the technique."],
      meaning: ["That's the kind of question that gets at the heart of it.", "I love that you're asking about meaning."],
      visual: ["Let me point out what to notice.", "Good observation skills."],
      location: ["Happy to help you navigate.", "Let me help with directions."],
      "museum-info": ["Happy to help with museum info.", "Good practical question."],
      comparison: ["That's an interesting comparison to consider.", "Comparing pieces is a great way to learn."],
      deeper: ["You want to go deeper? I like that.", "Let's dig into this more."],
      beyond: ["That's a great question.", "I appreciate your curiosity."],
    },
    es: {
      artist: ["Buena pregunta sobre el artista.", "Me alegra que preguntes quién hizo esto."],
      date: ["Déjame contarte sobre cuándo se creó esto.", "Buena pregunta sobre la fecha."],
      medium: ["Los materiales aquí son interesantes.", "Buen ojo para la técnica."],
      meaning: ["Esa es el tipo de pregunta que llega al corazón.", "Me encanta que preguntes sobre el significado."],
      visual: ["Déjame señalar qué notar.", "Buenas habilidades de observación."],
      location: ["Encantado de ayudarte a navegar.", "Déjame ayudar con las direcciones."],
      "museum-info": ["Encantado de ayudar con información del museo.", "Buena pregunta práctica."],
      comparison: ["Esa es una comparación interesante.", "Comparar piezas es una gran manera de aprender."],
      deeper: ["¿Quieres profundizar? Me gusta eso.", "Vamos a explorar esto más."],
      beyond: ["Esa es una gran pregunta.", "Aprecio tu curiosidad."],
    },
    he: {
      artist: ["שאלה טובה על האמן.", "אני שמח שאתה שואל מי עשה את זה."],
      date: ["תן לי לספר לך על מתי זה נוצר.", "שאלה טובה על התאריך."],
      medium: ["החומרים כאן מעניינים.", "עין טובה לטכניקה."],
      meaning: ["זו סוג השאלה שמגיעה ללב העניין.", "אני אוהב שאתה שואל על המשמעות."],
      visual: ["תן לי להצביע על מה לשים לב.", "כישורי תצפית טובים."],
      location: ["שמח לעזור לך לנווט.", "תן לי לעזור עם ההוראות."],
      "museum-info": ["שמח לעזור עם מידע על המוזיאון.", "שאלה מעשית טובה."],
      comparison: ["זו השוואה מעניינת.", "להשוות יצירות זו דרך מצוינת ללמוד."],
      deeper: ["אתה רוצה להעמיק? אני אוהב את זה.", "בואו נחפור בזה יותר."],
      beyond: ["זו שאלה מצוינת.", "אני מעריך את הסקרנות שלך."],
    },
  };
  
  const pool = acks[language]?.[type] || acks.en[type] || acks.en.beyond;
  return pool[Math.floor(Math.random() * pool.length)];
}

// =============================================================================
// GROUNDED ANSWER GENERATORS
// =============================================================================

function generateAnswerFromData(
  type: GroundedQuestionType,
  object?: GroundedObjectData,
  museum?: GroundedMuseumData,
  grounding?: ReturnType<typeof canGroundAnswer>,
  language: Language = "en"
): string {
  if (!object && !museum) {
    return generateBeyondSourcesResponse("", museum, language);
  }
  
  switch (type) {
    case "artist":
      return generateArtistAnswer(object, language);
    case "date":
      return generateDateAnswer(object, language);
    case "medium":
      return generateMediumAnswer(object, language);
    case "meaning":
      return generateMeaningAnswer(object, language);
    case "visual":
      return generateVisualAnswer(object, language);
    case "location":
      return generateLocationAnswer(object, museum, language);
    case "museum-info":
      return generateMuseumInfoAnswer(museum, language);
    case "deeper":
      return generateDeeperGroundedAnswer(object, language);
    case "comparison":
      return generateComparisonAnswer(object, museum, language);
    default:
      return generateGeneralGroundedAnswer(object, museum, language);
  }
}

function generateArtistAnswer(object?: GroundedObjectData, language: Language = "en"): string {
  if (!object) return "";
  
  const { artist, artistBio, title } = object;
  
  if (artist) {
    const templates: Record<Language, string[]> = {
      en: [
        `This piece, "${title}", was created by ${artist}.${artistBio ? ` ${artistBio}` : ""}`,
        `${artist} is the artist behind "${title}".${artistBio ? ` ${artistBio}` : ""}`,
      ],
      es: [
        `Esta pieza, "${title}", fue creada por ${artist}.${artistBio ? ` ${artistBio}` : ""}`,
        `${artist} es el artista detrás de "${title}".${artistBio ? ` ${artistBio}` : ""}`,
      ],
      he: [
        `היצירה הזו, "${title}", נוצרה על ידי ${artist}.${artistBio ? ` ${artistBio}` : ""}`,
        `${artist} הוא האמן מאחורי "${title}".${artistBio ? ` ${artistBio}` : ""}`,
      ],
    };
    const pool = templates[language] || templates.en;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  
  // No artist info
  const unknownTemplates: Record<Language, string[]> = {
    en: [
      `The artist behind "${title}" isn't recorded in our database. This sometimes happens with historical pieces where attribution was lost over time.`,
    ],
    es: [
      `El artista detrás de "${title}" no está registrado en nuestra base de datos. Esto a veces sucede con piezas históricas.`,
    ],
    he: [
      `האמן מאחורי "${title}" לא רשום במאגר שלנו. זה קורה לפעמים עם יצירות היסטוריות.`,
    ],
  };
  const pool = unknownTemplates[language] || unknownTemplates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateDateAnswer(object?: GroundedObjectData, language: Language = "en"): string {
  if (!object) return "";
  
  const { date, period, title } = object;
  
  if (date) {
    const templates: Record<Language, string[]> = {
      en: [
        `"${title}" dates to ${date}.${period ? ` It's from the ${period} period.` : ""}`,
        `This piece was created ${date}.${period ? ` That puts it in the ${period}.` : ""}`,
      ],
      es: [
        `"${title}" data de ${date}.${period ? ` Es del período ${period}.` : ""}`,
        `Esta pieza fue creada en ${date}.${period ? ` Eso la sitúa en el ${period}.` : ""}`,
      ],
      he: [
        `"${title}" מתוארכת ל-${date}.${period ? ` היא מתקופת ${period}.` : ""}`,
        `היצירה הזו נוצרה ב-${date}.${period ? ` זה שם אותה ב-${period}.` : ""}`,
      ],
    };
    const pool = templates[language] || templates.en;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  
  if (period) {
    const templates: Record<Language, string[]> = {
      en: [`While we don't have an exact date, "${title}" is from the ${period} period.`],
      es: [`Aunque no tenemos una fecha exacta, "${title}" es del período ${period}.`],
      he: [`למרות שאין לנו תאריך מדויק, "${title}" היא מתקופת ${period}.`],
    };
    return templates[language]?.[0] || templates.en[0];
  }
  
  const unknownTemplates: Record<Language, string[]> = {
    en: [`The exact date of "${title}" isn't in our records. I'd recommend checking the museum's catalog for more details.`],
    es: [`La fecha exacta de "${title}" no está en nuestros registros. Recomiendo consultar el catálogo del museo.`],
    he: [`התאריך המדויק של "${title}" לא נמצא ברשומות שלנו. אני ממליץ לבדוק בקטלוג המוזיאון.`],
  };
  return unknownTemplates[language]?.[0] || unknownTemplates.en[0];
}

function generateMediumAnswer(object?: GroundedObjectData, language: Language = "en"): string {
  if (!object) return "";
  
  const { medium, dimensions, title } = object;
  
  if (medium) {
    const templates: Record<Language, string[]> = {
      en: [
        `"${title}" is ${medium}.${dimensions ? ` It measures ${dimensions}.` : ""}`,
        `This piece was made with ${medium}.${dimensions ? ` The dimensions are ${dimensions}.` : ""}`,
      ],
      es: [
        `"${title}" es ${medium}.${dimensions ? ` Mide ${dimensions}.` : ""}`,
        `Esta pieza fue hecha con ${medium}.${dimensions ? ` Las dimensiones son ${dimensions}.` : ""}`,
      ],
      he: [
        `"${title}" עשויה מ-${medium}.${dimensions ? ` המידות הן ${dimensions}.` : ""}`,
        `היצירה הזו נעשתה עם ${medium}.${dimensions ? ` הממדים הם ${dimensions}.` : ""}`,
      ],
    };
    const pool = templates[language] || templates.en;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  
  const unknownTemplates: Record<Language, string[]> = {
    en: [`The specific materials for "${title}" aren't detailed in our database. Looking at it, though, you can appreciate the craftsmanship.`],
    es: [`Los materiales específicos de "${title}" no están detallados en nuestra base de datos.`],
    he: [`החומרים הספציפיים של "${title}" לא מפורטים במאגר שלנו.`],
  };
  return unknownTemplates[language]?.[0] || unknownTemplates.en[0];
}

function generateMeaningAnswer(object?: GroundedObjectData, language: Language = "en"): string {
  if (!object) return "";
  
  const { description, significance, shortDescription, title } = object;
  const content = significance || description || shortDescription;
  
  if (content) {
    const templates: Record<Language, string[]> = {
      en: [
        `"${title}" is significant because ${content}`,
        `The meaning here is that ${content}`,
      ],
      es: [
        `"${title}" es significativo porque ${content}`,
        `El significado aquí es que ${content}`,
      ],
      he: [
        `"${title}" משמעותית כי ${content}`,
        `המשמעות כאן היא ש-${content}`,
      ],
    };
    const pool = templates[language] || templates.en;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  
  const unknownTemplates: Record<Language, string[]> = {
    en: [`Our records don't have detailed interpretation of "${title}". But every piece in this collection was chosen for a reason — its visual impact, historical importance, or artistic innovation.`],
    es: [`Nuestros registros no tienen una interpretación detallada de "${title}". Pero cada pieza en esta colección fue elegida por una razón.`],
    he: [`אין לנו פרשנות מפורטת של "${title}". אבל כל יצירה באוסף הזה נבחרה מסיבה.`],
  };
  return unknownTemplates[language]?.[0] || unknownTemplates.en[0];
}

function generateVisualAnswer(object?: GroundedObjectData, language: Language = "en"): string {
  if (!object) return "";
  
  const { visualDetails, description, medium, title } = object;
  const content = visualDetails || description;
  
  if (content) {
    const templates: Record<Language, string[]> = {
      en: [
        `Looking at "${title}", notice ${content}`,
        `What you're seeing here — ${content}`,
      ],
      es: [
        `Mirando "${title}", nota ${content}`,
        `Lo que estás viendo aquí — ${content}`,
      ],
      he: [
        `מסתכלים על "${title}", שימו לב ל-${content}`,
        `מה שאתם רואים כאן — ${content}`,
      ],
    };
    const pool = templates[language] || templates.en;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  
  if (medium) {
    return language === "es" 
      ? `Aunque no tengo detalles visuales específicos, puedo decir que está hecho con ${medium}, lo que afecta cómo la luz interactúa con la superficie.`
      : language === "he"
      ? `למרות שאין לי פרטים ויזואליים ספציפיים, אני יכול להגיד שזה עשוי מ-${medium}, מה שמשפיע על האופן שבו האור מקיים אינטראקציה עם פני השטח.`
      : `While I don't have specific visual details recorded, I can tell you it's made with ${medium}, which affects how light interacts with the surface.`;
  }
  
  return language === "es"
    ? `No tengo detalles visuales específicos registrados, pero te animo a tomar un momento para observar los detalles por ti mismo.`
    : language === "he"
    ? `אין לי פרטים ויזואליים ספציפיים רשומים, אבל אני ממליץ לקחת רגע להסתכל על הפרטים בעצמך.`
    : `I don't have specific visual details recorded, but I encourage you to take a moment to observe the details yourself.`;
}

function generateLocationAnswer(object?: GroundedObjectData, museum?: GroundedMuseumData, language: Language = "en"): string {
  const parts: string[] = [];
  
  if (object?.galleryLocation || object?.galleryName || object?.galleryNumber) {
    const location = object.galleryLocation || object.galleryName || `Gallery ${object.galleryNumber}`;
    parts.push(language === "es" 
      ? `"${object.title}" está ubicada en ${location}.`
      : language === "he"
      ? `"${object.title}" נמצאת ב-${location}.`
      : `"${object.title}" is located in ${location}.`);
  }
  
  if (museum?.layoutNotes) {
    parts.push(museum.layoutNotes);
  }
  
  if (parts.length === 0) {
    return language === "es"
      ? "No tengo información de ubicación específica. Pregunta a un miembro del personal del museo para orientarte."
      : language === "he"
      ? "אין לי מידע על המיקום הספציפי. שאל חבר צוות במוזיאון להתמצאות."
      : "I don't have specific location information. Ask a museum staff member for directions.";
  }
  
  return parts.join(" ");
}

function generateMuseumInfoAnswer(museum?: GroundedMuseumData, language: Language = "en"): string {
  if (!museum) {
    return language === "es"
      ? "No tengo información detallada del museo en este momento. Consulta el sitio web oficial."
      : language === "he"
      ? "אין לי מידע מפורט על המוזיאון כרגע. בדוק באתר הרשמי."
      : "I don't have detailed museum information right now. Check the official website.";
  }
  
  const parts: string[] = [];
  
  if (museum.openingHours) {
    const hours = Object.entries(museum.openingHours)
      .map(([day, time]) => `${day}: ${time}`)
      .join(", ");
    parts.push(language === "es"
      ? `Horarios: ${hours}.`
      : language === "he"
      ? `שעות פתיחה: ${hours}.`
      : `Hours: ${hours}.`);
  }
  
  if (museum.address) {
    parts.push(language === "es"
      ? `Dirección: ${museum.address}.`
      : language === "he"
      ? `כתובת: ${museum.address}.`
      : `Address: ${museum.address}.`);
  }
  
  if (museum.entranceInfo) {
    parts.push(museum.entranceInfo);
  }
  
  if (museum.officialWebsite) {
    parts.push(language === "es"
      ? `Para más información: ${museum.officialWebsite}`
      : language === "he"
      ? `למידע נוסף: ${museum.officialWebsite}`
      : `For more info: ${museum.officialWebsite}`);
  }
  
  return parts.length > 0 
    ? parts.join(" ") 
    : language === "es"
      ? "No tengo esos detalles específicos. Pregunta a un miembro del personal."
      : language === "he"
      ? "אין לי את הפרטים הספציפיים האלה. שאל חבר צוות."
      : "I don't have those specific details. Ask a staff member.";
}

function generateDeeperGroundedAnswer(object?: GroundedObjectData, language: Language = "en"): string {
  if (!object) return "";
  
  const parts: string[] = [];
  
  if (object.description) {
    parts.push(object.description);
  }
  
  if (object.significance) {
    parts.push(object.significance);
  }
  
  if (object.artistBio && !parts.some(p => p.includes(object.artistBio || ""))) {
    parts.push(object.artistBio);
  }
  
  if (parts.length === 0) {
    return language === "es"
      ? `No tengo información más profunda sobre "${object.title}" en nuestra base de datos. El sitio web del museo podría tener más detalles.`
      : language === "he"
      ? `אין לי מידע מעמיק יותר על "${object.title}" במאגר שלנו. אתר המוזיאון יכול להכיל פרטים נוספים.`
      : `I don't have deeper information about "${object.title}" in our database. The museum's website might have more details.`;
  }
  
  return parts.join(" ");
}

function generateComparisonAnswer(object?: GroundedObjectData, museum?: GroundedMuseumData, language: Language = "en"): string {
  if (!object) return "";
  
  const context = [object.period, object.culture, object.objectType, object.department].filter(Boolean);
  
  if (context.length > 0) {
    const contextStr = context.join(", ");
    return language === "es"
      ? `"${object.title}" es parte de ${contextStr}. Para comparaciones específicas con otras obras, necesitaría información sobre piezas relacionadas que no tengo disponible ahora mismo.`
      : language === "he"
      ? `"${object.title}" היא חלק מ-${contextStr}. להשוואות ספציפיות עם עבודות אחרות, הייתי צריך מידע על יצירות קשורות שאינו זמין לי כרגע.`
      : `"${object.title}" is part of ${contextStr}. For specific comparisons with other works, I'd need information about related pieces that I don't have readily available.`;
  }
  
  return language === "es"
    ? "Comparar obras requiere información detallada sobre múltiples piezas. Puedo hablar sobre esta pieza específicamente si te interesa."
    : language === "he"
    ? "להשוות עבודות דורש מידע מפורט על מספר יצירות. אני יכול לדבר על היצירה הזו ספציפית אם מעניין אותך."
    : "Comparing works requires detailed information about multiple pieces. I can speak to this specific piece if you're interested.";
}

function generateGeneralGroundedAnswer(object?: GroundedObjectData, museum?: GroundedMuseumData, language: Language = "en"): string {
  if (object) {
    const info = [object.description, object.shortDescription, object.significance].filter(Boolean).join(" ");
    if (info) {
      return language === "es"
        ? `Sobre "${object.title}": ${info}`
        : language === "he"
        ? `על "${object.title}": ${info}`
        : `About "${object.title}": ${info}`;
    }
  }
  
  return language === "es"
    ? "No tengo suficiente información específica para responder completamente a eso. ¿Hay algo más específico que pueda ayudar?"
    : language === "he"
    ? "אין לי מספיק מידע ספציפי כדי לענות על זה במלואו. יש משהו יותר ספציפי שאני יכול לעזור איתו?"
    : "I don't have enough specific information to fully answer that. Is there something more specific I can help with?";
}

// =============================================================================
// UNCERTAINTY RESPONSES
// =============================================================================

function generateBeyondSourcesResponse(question: string, museum?: GroundedMuseumData, language: Language = "en"): string {
  const museumName = museum?.name || "the museum";
  const website = museum?.officialWebsite;
  
  const templates: Record<Language, string[]> = {
    en: [
      `That's a great question, but it goes beyond what I have in my sources. ${website ? `You might find more at ${website}, or ` : ""}I'd suggest asking one of the museum curators or staff.`,
      `I appreciate your curiosity, but I don't have reliable information on that. Rather than guess, I'd point you to ${website || `${museumName}'s resources`} or the information desk.`,
      `Honestly, I'm not certain about that. My information comes from ${museumName}'s database, and that specific detail isn't there. The museum staff can definitely help with that.`,
    ],
    es: [
      `Esa es una gran pregunta, pero va más allá de lo que tengo en mis fuentes. ${website ? `Podrías encontrar más en ${website}, o ` : ""}sugeriría preguntar a los curadores o al personal del museo.`,
      `Aprecio tu curiosidad, pero no tengo información confiable sobre eso. En lugar de adivinar, te señalaría ${website || `los recursos de ${museumName}`}.`,
    ],
    he: [
      `זו שאלה מצוינת, אבל היא חורגת ממה שיש לי במקורות שלי. ${website ? `אולי תמצא עוד ב-${website}, או ` : ""}הייתי ממליץ לשאול את האוצרים או צוות המוזיאון.`,
      `אני מעריך את הסקרנות שלך, אבל אין לי מידע אמין על זה. במקום לנחש, הייתי מפנה אותך ל-${website || `המשאבים של ${museumName}`}.`,
    ],
  };
  
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generateMissingDataResponse(type: GroundedQuestionType, object?: GroundedObjectData, museum?: GroundedMuseumData, language: Language = "en"): string {
  const objTitle = object?.title || "this piece";
  const museumName = museum?.name || "the museum";
  const website = museum?.officialWebsite;
  
  const templates: Record<Language, string[]> = {
    en: [
      `Our database doesn't have that specific information about "${objTitle}". ${website ? `Try ${website} for more details, or ` : ""}ask at the information desk.`,
      `I wish I had that information, but it's not in my records for "${objTitle}". ${museumName}'s catalog or staff would be better sources.`,
    ],
    es: [
      `Nuestra base de datos no tiene esa información específica sobre "${objTitle}". ${website ? `Prueba ${website} para más detalles, o ` : ""}pregunta en el mostrador de información.`,
    ],
    he: [
      `למאגר שלנו אין את המידע הספציפי הזה על "${objTitle}". ${website ? `נסה ${website} לפרטים נוספים, או ` : ""}שאל בדלפק המידע.`,
    ],
  };
  
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function generatePartialDataNote(missingFields: string[], museum?: GroundedMuseumData, language: Language = "en"): string {
  const website = museum?.officialWebsite;
  
  const templates: Record<Language, string[]> = {
    en: [
      ` For more details, ${website ? `check ${website} or ` : ""}ask the museum staff.`,
      ` I may not have the complete picture — ${website ? `${website} ` : "the museum's catalog "}would have more.`,
    ],
    es: [
      ` Para más detalles, ${website ? `consulta ${website} o ` : ""}pregunta al personal del museo.`,
    ],
    he: [
      ` לפרטים נוספים, ${website ? `בדוק ב-${website} או ` : ""}שאל את צוות המוזיאון.`,
    ],
  };
  
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

// =============================================================================
// RESPONSE COMPOSITION
// =============================================================================

function selectGroundedReconnection(language: Language, beyondSources: boolean): string {
  if (beyondSources) {
    const templates: Record<Language, string[]> = {
      en: ["But let's get back to what we can see right here...", "Anyway, back to what's in front of us..."],
      es: ["Pero volvamos a lo que podemos ver aquí...", "En fin, volvamos a lo que está frente a nosotros..."],
      he: ["אבל בואו נחזור למה שאנחנו יכולים לראות כאן...", "בכל מקרה, חזרה למה שמולנו..."],
    };
    const pool = templates[language] || templates.en;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  
  const templates: Record<Language, string[]> = {
    en: [
      "And that brings us back to what we're looking at...",
      "So, continuing where we were...",
      "Which connects to what I was showing you...",
    ],
    es: [
      "Y eso nos trae de vuelta a lo que estamos viendo...",
      "Entonces, continuando donde estábamos...",
    ],
    he: [
      "וזה מחזיר אותנו למה שאנחנו מסתכלים עליו...",
      "אז, ממשיכים מאיפה שהיינו...",
    ],
  };
  const pool = templates[language] || templates.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

function combineGroundedResponse(
  acknowledgment: string,
  answer: string,
  reconnection: string,
  sources: SourceCitation[],
  language: Language
): string {
  let response = `${acknowledgment} ... ${answer} ... ${reconnection}`;
  
  // Add source attribution for high-confidence sources
  const highConfidenceSources = sources.filter(s => s.confidence === "high");
  if (highConfidenceSources.length > 0) {
    const sourceNote = language === "es"
      ? ` (Basado en información de ${highConfidenceSources.map(s => s.name).join(", ")})`
      : language === "he"
      ? ` (מבוסס על מידע מ-${highConfidenceSources.map(s => s.name).join(", ")})`
      : ` (Based on information from ${highConfidenceSources.map(s => s.name).join(", ")})`;
    response += sourceNote;
  }
  
  return response;
}

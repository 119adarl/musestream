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

import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "./i18n/languages";

// =============================================================================
// DETERMINISTIC SELECTION
// =============================================================================

/**
 * Deterministic selection from an array based on a seed string.
 * Uses a simple hash to produce consistent, reproducible results for the same
 * question + object combination, avoiding randomness in answers.
 */
function deterministicChoice<T>(arr: T[], seed: string): T {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash + seed.charCodeAt(i)) | 0;
  }
  return arr[Math.abs(hash) % arr.length];
}

/** Current seed for deterministic selection — set per question processing */
let _currentSeed = "";

function setAnswerSeed(question: string, objectTitle?: string): void {
  _currentSeed = `${question}|${objectTitle || ""}`;
}

function pickTemplate<T>(arr: T[]): T {
  if (arr.length === 1) return arr[0];
  return deterministicChoice(arr, _currentSeed);
}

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
  dataSource: "museum-api" | "iiif" | "web-scraped" | "manual";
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

  /** For TTS: acknowledgment + answer + reconnection, no source parenthetical. */
  fullResponse: string;

  /**
   * Compact source note suitable for UI display (transcript, share summary).
   * Example: "Source: The Metropolitan Museum of Art collection database"
   * Empty string when no high-confidence source is available.
   */
  sourceNote: string;

  /**
   * Combined spoken + source note for display contexts that show both.
   * Equals `fullResponse` when sourceNote is empty.
   */
  fullResponseWithSource: string;
  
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
  | "provenance"    // Needs: object.significance, object.description (provenance/authenticity)
  | "controversial" // Sensitive questions — answer from data or redirect carefully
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

  // ─── Controversial / sensitive questions (test FIRST to catch edge cases) ───
  // These need careful handling: answer from data if possible, redirect if not.
  if (/\b(stolen|looted|repatriat|return.*(?:country|origin)|cultural appropriation|coloni|imperial|should.*(?:be|go) back|ethical|controversy|controversial|overrated|propaganda)\b/i.test(lowerQ)) {
    return {
      type: "controversial",
      requiredData: ["object.description", "object.significance"],
      canBeGrounded: true, // We can ground in the object's documented history
    };
  }

  // ─── Provenance / authenticity questions ───
  if (/\b(original|authentic|real|copy|replica|reproduc|restored|restorat|conserv|damaged|repaired|condition|where.*found|how.*(?:get|end up|arrive|come to)|provenance|ownership|acquired|donated)\b/i.test(lowerQ)) {
    return {
      type: "provenance",
      requiredData: ["object.description", "object.significance"],
      canBeGrounded: true, // Partially groundable from significance/description
    };
  }

  // ─── Artist questions ───
  if (/who (made|created|painted|sculpted|designed|built)|who.*the (artist|maker|creator|sculptor|painter)|artist'?s?\b|by whom|quién (hizo|creó|pintó)|מי (יצר|צייר|עשה)/i.test(lowerQ)) {
    return {
      type: "artist",
      requiredData: ["object.artist", "object.artistBio"],
      canBeGrounded: true,
    };
  }

  // ─── Museum info questions — tested BEFORE date ───
  if (/\b(open|clos(?:e|ing)|hour|ticket|bathroom|cafe|exit|entrance|gift shop|coat check)\b|abre|cierra|hora|boleto|baño|café|salida|פתוח|סגור|סוגר|שעות|כרטיס/i.test(lowerQ)) {
    return {
      type: "museum-info",
      requiredData: ["museum.openingHours", "museum.entranceInfo", "museum.address"],
      canBeGrounded: true,
    };
  }

  // ─── Date questions ───
  if (/\b(when was|what year|what century|how old|what date|what era|what period)\b|cuándo|qué año|qué siglo|מתי|באיזו שנה/i.test(lowerQ)) {
    return {
      type: "date",
      requiredData: ["object.date", "object.period"],
      canBeGrounded: true,
    };
  }

  // ─── Medium / material / technique questions ───
  if (/\b(made of|material|medium|technique|method|process|how.*(?:made|creat|paint|built|carved|printed))\b|what kind of|what type of|how big|dimension|size|how tall|how large|qué.*(hecho de|material)|medio|מה.*(עשוי|חומר)/i.test(lowerQ)) {
    return {
      type: "medium",
      requiredData: ["object.medium", "object.dimensions"],
      canBeGrounded: true,
    };
  }

  // ─── Meaning / significance / "why" questions ───
  // Expanded to catch broad why-questions that can be answered from significance/description
  if (/\b(what does.*mean|why.*(?:important|famous|matter|significant|special|considered|smile|mysterious|stiff|decorative|standing|look like|wave|pose|moved|chosen))\b|significance|symbolize/i.test(lowerQ) ||
      /\bwhy\b.*\?/i.test(question) ||  // Any "why...?" question
      /por qué|qué significa|מה זה אומר|למה/i.test(lowerQ)) {
    return {
      type: "meaning",
      requiredData: ["object.description", "object.significance"],
      canBeGrounded: true,
    };
  }

  // ─── Visual detail questions ───
  if (/\b(look at|notice|see.*detail|what.*seeing|what.*look|spot|hidden)\b|mira|nota|ver.*detalle|תראה|שים לב/i.test(lowerQ)) {
    return {
      type: "visual",
      requiredData: ["object.visualDetails", "object.description"],
      canBeGrounded: true,
    };
  }

  // ─── Location questions ───
  if (/\b(where.*find|which gallery|what floor|location|where is)\b|dónde.*encontrar|qué galería|piso|איפה.*למצוא|באיזו גלריה/i.test(lowerQ)) {
    return {
      type: "location",
      requiredData: ["object.galleryLocation", "museum.layoutNotes"],
      canBeGrounded: true,
    };
  }

  // ─── Comparison questions (partially groundable) ───
  // Note: prefix patterns like "compar" must not have trailing \b (would reject "compare")
  if (/\bcompar|\bsimilar\b|\bdifferent|\bother.*like\b|\bversus\b|\bvs\.?\b|\bremind|\blooks? like\b|\brelated\b|\bconnection.*between\b|comparar|similar|diferente|otro.*como|להשוות|דומה|שונה/i.test(lowerQ)) {
    return {
      type: "comparison",
      requiredData: ["object.period", "object.culture", "object.objectType"],
      canBeGrounded: true, // Now partially groundable — can describe this piece's context
    };
  }

  // ─── Deep dive requests ───
  if (/\b(tell me more|go deeper|more about|elaborate|more detail|keep going)\b|cuéntame más|profundizar|ספר לי עוד|העמק/i.test(lowerQ)) {
    return {
      type: "deeper",
      requiredData: ["object.description", "object.significance", "object.artistBio"],
      canBeGrounded: true,
    };
  }

  // ─── Default: may be beyond our sources ───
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
  
  // Set deterministic seed for template selection
  setAnswerSeed(question, object?.title);
  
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
  
  if (!needs.canBeGrounded && needs.type === "beyond") {
    // Question is genuinely outside what our data can answer — even if we
    // have object/museum records, they won't help with "How many electrons
    // does hydrogen have?" etc.  Express uncertainty and redirect.
    answer = generateBeyondSourcesResponse(question, museum, language);
    isGrounded = false;
    beyondSources = true;
    uncertaintyExpressed = true;
  } else if (!grounding.hasData && !needs.canBeGrounded) {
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
  
  // Build spoken response (no source parenthetical — that's for UI only)
  const fullResponse = buildSpokenResponse(acknowledgment, answer, narrativeReconnection);

  // Build compact source note for UI display
  const sourceNote = buildSourceNote(sources, language);

  // Combined for display contexts that show both
  const fullResponseWithSource = sourceNote
    ? `${fullResponse}\n${sourceNote}`
    : fullResponse;
  
  return {
    acknowledgment,
    answer,
    narrativeReconnection,
    fullResponse,
    sourceNote,
    fullResponseWithSource,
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
  // Natural-sounding acknowledgments — each pool has 3-4 variants to prevent
  // repetition across a tour with many Q&A interactions.
  const acks: FullLanguageRecord<Record<string, string[]>> = langRecord({
    en: {
      artist: ["Ah, the artist.", "So, who made this\u2026", "Great \u2014 let me tell you about the maker."],
      date: ["The dating is actually pretty interesting.", "Timing \u2014 yes.", "Here\u2019s what we know about when this was made."],
      medium: ["Good eye.", "You noticed the material \u2014 that\u2019s worth talking about.", "The technique here is part of the story."],
      meaning: ["That\u2019s the question, isn\u2019t it.", "You\u2019re digging into the meaning \u2014 I like it.", "Okay, meaning. Here goes."],
      visual: ["Look closely.", "Let me show you what to watch for.", "There\u2019s more here than meets the eye."],
      location: ["Sure \u2014 let me orient you.", "Directions. Got it.", "Here\u2019s where you need to be."],
      "museum-info": ["Practical stuff \u2014 I\u2019ve got you.", "Let me check.", "Sure, here\u2019s what I know."],
      comparison: ["Interesting angle.", "Comparing pieces \u2014 that\u2019s how you learn a museum.", "Let me connect the dots."],
      deeper: ["You want to go deeper? Let\u2019s go.", "Okay \u2014 let\u2019s really look at this.", "More? Absolutely."],
      provenance: ["That's a question about its history.", "The story of how this got here matters.", "Good question — the journey of this piece is part of its story."],
      controversial: ["That's a fair question to ask.", "I appreciate you raising that.", "That's something worth thinking about."],
      beyond: ["Interesting question.", "Let me see what I can tell you.", "Hmm, let me think about that."],
    },
    es: {
      artist: ["El artista\u2026", "A ver, qui\u00e9n hizo esto.", "D\u00e9jame hablarte del creador."],
      date: ["La fecha es bastante interesante.", "Buena pregunta \u2014 sobre el cu\u00e1ndo.", "Esto es lo que sabemos de cu\u00e1ndo se hizo."],
      medium: ["Buen ojo.", "Notaste el material \u2014 vale la pena hablar de eso.", "La t\u00e9cnica aqu\u00ed es parte de la historia."],
      meaning: ["Esa es la pregunta, \u00bfno?", "Est\u00e1s llegando al fondo \u2014 me gusta.", "Significado. Ah\u00ed vamos."],
      visual: ["Mira bien.", "D\u00e9jame mostrarte qu\u00e9 buscar.", "Hay m\u00e1s aqu\u00ed de lo que parece."],
      location: ["Claro \u2014 te ubico.", "Indicaciones. Entendido.", "Aqu\u00ed es donde tienes que estar."],
      "museum-info": ["Informaci\u00f3n pr\u00e1ctica \u2014 aqu\u00ed la tengo.", "D\u00e9jame revisar.", "Claro, esto es lo que s\u00e9."],
      comparison: ["\u00c1ngulo interesante.", "Comparar piezas \u2014 as\u00ed se aprende un museo.", "D\u00e9jame conectar los puntos."],
      deeper: ["\u00bfQuieres profundizar? Vamos.", "Okay \u2014 miremos esto bien.", "\u00bfM\u00e1s? Por supuesto."],
      provenance: ["Una pregunta sobre su historia.", "El viaje de esta pieza importa.", "C\u00f3mo lleg\u00f3 aqu\u00ed es parte de la historia."],
      controversial: ["Es una pregunta justa.", "Aprecio que lo plantees.", "Es algo que vale la pena pensar."],
      beyond: ["Pregunta interesante.", "Veamos qu\u00e9 puedo decirte.", "Hmm, d\u00e9jame pensar."],
    },
    he: {
      artist: ["\u05d4\u05d0\u05de\u05df\u2026", "\u05d0\u05d6, \u05de\u05d9 \u05e2\u05e9\u05d4 \u05d0\u05ea \u05d6\u05d4.", "\u05ea\u05df \u05dc\u05d9 \u05dc\u05e1\u05e4\u05e8 \u05dc\u05da \u05e2\u05dc \u05d4\u05d9\u05d5\u05e6\u05e8."],
      date: ["\u05d4\u05ea\u05d9\u05d0\u05e8\u05d5\u05da \u05d3\u05d5\u05d5\u05e7\u05d0 \u05de\u05e2\u05e0\u05d9\u05d9\u05df.", "\u05e9\u05d0\u05dc\u05d4 \u05d8\u05d5\u05d1\u05d4 \u2014 \u05e2\u05dc \u05d4\u05de\u05ea\u05d9.", "\u05d4\u05e0\u05d4 \u05de\u05d4 \u05e9\u05d0\u05e0\u05d7\u05e0\u05d5 \u05d9\u05d5\u05d3\u05e2\u05d9\u05dd."],
      medium: ["\u05e2\u05d9\u05df \u05d8\u05d5\u05d1\u05d4.", "\u05e9\u05de\u05ea \u05dc\u05d1 \u05dc\u05d7\u05d5\u05de\u05e8 \u2014 \u05e9\u05d5\u05d5\u05d4 \u05dc\u05d3\u05d1\u05e8 \u05e2\u05dc \u05d6\u05d4.", "\u05d4\u05d8\u05db\u05e0\u05d9\u05e7\u05d4 \u05db\u05d0\u05df \u05d4\u05d9\u05d0 \u05d7\u05dc\u05e7 \u05de\u05d4\u05e1\u05d9\u05e4\u05d5\u05e8."],
      meaning: ["\u05d6\u05d5 \u05d4\u05e9\u05d0\u05dc\u05d4, \u05e0\u05db\u05d5\u05df?", "\u05d0\u05ea\u05d4 \u05d7\u05d5\u05e4\u05e8 \u05dc\u05de\u05e9\u05de\u05e2\u05d5\u05ea \u2014 \u05d0\u05d4\u05d1\u05ea\u05d9.", "\u05de\u05e9\u05de\u05e2\u05d5\u05ea. \u05d9\u05d0\u05dc\u05dc\u05d4."],
      visual: ["\u05ea\u05e1\u05ea\u05db\u05dc \u05de\u05e7\u05e8\u05d5\u05d1.", "\u05ea\u05df \u05dc\u05d9 \u05dc\u05d4\u05e8\u05d0\u05d5\u05ea \u05dc\u05da \u05e2\u05dc \u05de\u05d4 \u05dc\u05e9\u05d9\u05dd \u05dc\u05d1.", "\u05d9\u05e9 \u05db\u05d0\u05df \u05d9\u05d5\u05ea\u05e8 \u05de\u05de\u05d4 \u05e9\u05e0\u05e8\u05d0\u05d4."],
      location: ["\u05d1\u05d8\u05d7 \u2014 \u05ea\u05df \u05dc\u05d9 \u05dc\u05db\u05d5\u05d5\u05df \u05d0\u05d5\u05ea\u05da.", "\u05d4\u05d5\u05e8\u05d0\u05d5\u05ea. \u05d4\u05d1\u05e0\u05ea\u05d9.", "\u05d4\u05e0\u05d4 \u05d0\u05d9\u05e4\u05d4 \u05d0\u05ea\u05d4 \u05e6\u05e8\u05d9\u05da \u05dc\u05d4\u05d9\u05d5\u05ea."],
      "museum-info": ["\u05de\u05d9\u05d3\u05e2 \u05de\u05e2\u05e9\u05d9 \u2014 \u05d9\u05e9 \u05dc\u05d9.", "\u05ea\u05df \u05dc\u05d9 \u05dc\u05d1\u05d3\u05d5\u05e7.", "\u05d1\u05d8\u05d7, \u05d4\u05e0\u05d4 \u05de\u05d4 \u05e9\u05d0\u05e0\u05d9 \u05d9\u05d5\u05d3\u05e2."],
      comparison: ["\u05d6\u05d5\u05d5\u05d9\u05ea \u05de\u05e2\u05e0\u05d9\u05d9\u05e0\u05ea.", "\u05dc\u05d4\u05e9\u05d5\u05d5\u05ea \u05d9\u05e6\u05d9\u05e8\u05d5\u05ea \u2014 \u05d6\u05d5 \u05d4\u05d3\u05e8\u05da \u05dc\u05dc\u05de\u05d5\u05d3 \u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df.", "\u05ea\u05df \u05dc\u05d9 \u05dc\u05d7\u05d1\u05e8 \u05d0\u05ea \u05d4\u05e0\u05e7\u05d5\u05d3\u05d5\u05ea."],
      deeper: ["\u05e8\u05d5\u05e6\u05d4 \u05dc\u05d4\u05e2\u05de\u05d9\u05e7? \u05d9\u05d0\u05dc\u05dc\u05d4.", "\u05d0\u05d5\u05e7\u05d9\u05d9 \u2014 \u05d1\u05d5\u05d0\u05d5 \u05e0\u05e1\u05ea\u05db\u05dc \u05d1\u05d0\u05de\u05ea.", "\u05e2\u05d5\u05d3? \u05d1\u05d4\u05d7\u05dc\u05d8."],
      provenance: ["\u05e9\u05d0\u05dc\u05d4 \u05e2\u05dc \u05d4\u05d4\u05d9\u05e1\u05d8\u05d5\u05e8\u05d9\u05d4 \u05e9\u05dc\u05d4.", "\u05d4\u05de\u05e1\u05e2 \u05e9\u05dc \u05d4\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d7\u05e9\u05d5\u05d1.", "\u05d0\u05d9\u05da \u05d4\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d4\u05d6\u05d5 \u05d4\u05d2\u05d9\u05e2\u05d4 \u05dc\u05db\u05d0\u05df."],
      controversial: ["\u05d6\u05d5 \u05e9\u05d0\u05dc\u05d4 \u05d4\u05d5\u05d2\u05e0\u05ea.", "\u05de\u05e2\u05e8\u05d9\u05da \u05e9\u05d0\u05ea\u05d4 \u05de\u05e2\u05dc\u05d4 \u05d0\u05ea \u05d6\u05d4.", "\u05d6\u05d4 \u05de\u05e9\u05d4\u05d5 \u05e9\u05e9\u05d5\u05d5\u05d4 \u05dc\u05d7\u05e9\u05d5\u05d1 \u05e2\u05dc\u05d9\u05d5."],
      beyond: ["\u05e9\u05d0\u05dc\u05d4 \u05de\u05e2\u05e0\u05d9\u05d9\u05e0\u05ea.", "\u05ea\u05df \u05dc\u05d9 \u05dc\u05e8\u05d0\u05d5\u05ea \u05de\u05d4 \u05d0\u05e0\u05d9 \u05d9\u05db\u05d5\u05dc \u05dc\u05d4\u05d2\u05d9\u05d3.", "\u05d4\u05de\u05dd, \u05ea\u05df \u05dc\u05d9 \u05dc\u05d7\u05e9\u05d5\u05d1 \u05e2\u05dc \u05d6\u05d4."],
    },
  });
  
  const pool = acks[language]?.[type] || acks.en[type] || acks.en.beyond;
  return pickTemplate(pool);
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
    case "provenance":
      return generateProvenanceAnswer(object, museum, language);
    case "controversial":
      return generateControversialAnswer(object, museum, language);
    default:
      return generateGeneralGroundedAnswer(object, museum, language);
  }
}

function generateArtistAnswer(object?: GroundedObjectData, language: Language = "en"): string {
  if (!object) return "";
  
  const { artist, artistBio, title, date, culture } = object;
  
  if (artist) {
    // Build a richer answer by combining available fields
    const bioFragment = artistBio ? ` ${artistBio}` : "";
    const dateFragment = date ? (
      language === "es" ? `, creada en ${date}` :
      language === "he" ? `, שנוצרה ב-${date}` :
      `, created ${date}`
    ) : "";
    
    const templates: FullLanguageRecord<string[]> = langRecord({
      en: [
        `"${title}" is by ${artist}${dateFragment}.${bioFragment}`,
        `${artist} made this${dateFragment}.${bioFragment}`,
        `The maker here is ${artist}${dateFragment}.${bioFragment}`,
      ],
      es: [
        `"${title}" es de ${artist}${dateFragment}.${bioFragment}`,
        `${artist} hizo esta pieza${dateFragment}.${bioFragment}`,
        `El creador aquí es ${artist}${dateFragment}.${bioFragment}`,
      ],
      he: [
        `"${title}" נוצרה על ידי ${artist}${dateFragment}.${bioFragment}`,
        `${artist} יצר את זה${dateFragment}.${bioFragment}`,
        `היוצר כאן הוא ${artist}${dateFragment}.${bioFragment}`,
      ],
    });
    const pool = templates[language] || templates.en;
    return pickTemplate(pool);
  }
  
  // No artist info — offer next steps, not a dead end
  const cultureHint = culture ? (
    language === "es" ? ` Lo que sí sabemos es que proviene de la tradición ${culture}.` :
    language === "he" ? ` מה שכן ידוע הוא שזה מגיע ממסורת ${culture}.` :
    ` What we do know is it comes from the ${culture} tradition.`
  ) : "";

  const unknownTemplates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `The artist behind "${title}" isn't in our records.${cultureHint} The museum label next to it may have more — or try the museum's online catalog.`,
      `We don't have an artist name for "${title}".${cultureHint} That's not unusual for older works where attribution was lost over time.`,
    ],
    es: [
      `El artista detrás de "${title}" no está en nuestros registros.${cultureHint} La etiqueta del museo puede tener más información.`,
      `No tenemos el nombre del artista de "${title}".${cultureHint} No es inusual para obras antiguas.`,
    ],
    he: [
      `האמן מאחורי "${title}" לא נמצא ברשומות שלנו.${cultureHint} התווית במוזיאון עשויה לכלול פרטים נוספים.`,
      `אין לנו שם אמן ל-"${title}".${cultureHint} זה לא חריג ליצירות ישנות.`,
    ],
  });
  const pool = unknownTemplates[language] || unknownTemplates.en;
  return pickTemplate(pool);
}

function generateDateAnswer(object?: GroundedObjectData, language: Language = "en"): string {
  if (!object) return "";
  
  const { date, period, title } = object;
  
  if (date) {
    const templates: FullLanguageRecord<string[]> = langRecord({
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
    });
    const pool = templates[language] || templates.en;
    return pickTemplate(pool);
  }
  
  if (period) {
    const templates: FullLanguageRecord<string[]> = langRecord({
      en: [`While we don't have an exact date, "${title}" is from the ${period} period.`],
      es: [`Aunque no tenemos una fecha exacta, "${title}" es del período ${period}.`],
      he: [`למרות שאין לנו תאריך מדויק, "${title}" היא מתקופת ${period}.`],
    });
    return templates[language]?.[0] || templates.en[0];
  }
  
  const unknownTemplates: FullLanguageRecord<string[]> = langRecord({
    en: [`The exact date of "${title}" isn't in our records. I'd recommend checking the museum's catalog for more details.`],
    es: [`La fecha exacta de "${title}" no está en nuestros registros. Recomiendo consultar el catálogo del museo.`],
    he: [`התאריך המדויק של "${title}" לא נמצא ברשומות שלנו. אני ממליץ לבדוק בקטלוג המוזיאון.`],
  });
  return unknownTemplates[language]?.[0] || unknownTemplates.en[0];
}

/**
 * Extract technique-relevant context from description or visual details.
 * Pulls sentences that mention technique keywords.
 */
function extractTechniqueContext(description?: string, visualDetails?: string, medium?: string): string {
  const sources = [description, visualDetails].filter(Boolean).join(" ");
  if (!sources) return "";

  // Look for sentences that mention technique-related words
  const sentences = sources.split(/(?<=[.!?])\s+/);
  const techniqueKeywords = /technique|sfumato|chiaroscuro|impasto|glaze|carved|etched|brushwork|woodblock|composition|brushstroke|cross-hatch|underpainting|gilded|relief|inlaid|cast|forged|engraved|innovative|process|method/i;

  for (const sentence of sentences) {
    if (techniqueKeywords.test(sentence)) {
      return sentence.trim();
    }
  }

  // Fallback: if description mentions the medium's technique implicitly, use the first sentence
  if (medium) {
    const mediumLower = medium.toLowerCase();
    for (const sentence of sentences) {
      if (sentence.toLowerCase().includes(mediumLower.split(/[,;]/)[0]?.trim() || "")) {
        return sentence.trim();
      }
    }
  }

  return "";
}

function generateMediumAnswer(object?: GroundedObjectData, language: Language = "en"): string {
  if (!object) return "";
  
  const { medium, dimensions, title, description, visualDetails } = object;
  
  if (medium) {
    const dimNote = dimensions ? (
      language === "es" ? ` Mide ${dimensions}.` :
      language === "he" ? ` \u05d4\u05de\u05d9\u05d3\u05d5\u05ea \u05d4\u05df ${dimensions}.` :
      ` It measures ${dimensions}.`
    ) : (
      // No dimensions: note it so we don't silently skip a possible dimension question
      language === "es" ? ` No tengo las dimensiones exactas en mis registros.` :
      language === "he" ? ` \u05d0\u05d9\u05df \u05dc\u05d9 \u05d0\u05ea \u05d4\u05de\u05d9\u05d3\u05d5\u05ea \u05d4\u05de\u05d3\u05d5\u05d9\u05e7\u05d5\u05ea \u05d1\u05e8\u05e9\u05d5\u05de\u05d5\u05ea.` :
      ` I don't have exact dimensions in my records.`
    );

    // Pull technique-related context from description or visual details
    const techniqueContext = extractTechniqueContext(description, visualDetails, medium);
    const techNote = techniqueContext ? ` ${techniqueContext}` : "";
    
    const templates: FullLanguageRecord<string[]> = langRecord({
      en: [
        `"${title}" is made with ${medium}.${dimNote}${techNote}`,
        `This piece was created with ${medium}.${dimNote}${techNote}`,
        `The material here is ${medium}.${dimNote}${techNote}`,
      ],
      es: [
        `"${title}" es ${medium}.${dimNote}${techNote}`,
        `Esta pieza fue hecha con ${medium}.${dimNote}${techNote}`,
      ],
      he: [
        `"${title}" \u05e2\u05e9\u05d5\u05d9\u05d4 \u05de-${medium}.${dimNote}${techNote}`,
        `\u05d4\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d4\u05d6\u05d5 \u05e0\u05e2\u05e9\u05ea\u05d4 \u05e2\u05dd ${medium}.${dimNote}${techNote}`,
      ],
    });
    const pool = templates[language] || templates.en;
    return pickTemplate(pool);
  }
  
  const unknownTemplates: FullLanguageRecord<string[]> = langRecord({
    en: [`The specific materials for "${title}" aren't detailed in our database. Looking at it, though, you can appreciate the craftsmanship.`],
    es: [`Los materiales específicos de "${title}" no están detallados en nuestra base de datos.`],
    he: [`החומרים הספציפיים של "${title}" לא מפורטים במאגר שלנו.`],
  });
  return unknownTemplates[language]?.[0] || unknownTemplates.en[0];
}

function generateMeaningAnswer(object?: GroundedObjectData, language: Language = "en"): string {
  if (!object) return "";
  
  const { description, significance, shortDescription, title, culture, period, medium, visualDetails } = object;
  
  // Build a richer, more direct answer by combining significance + description
  // instead of using one OR the other
  const parts: string[] = [];
  if (significance) parts.push(significance);
  if (description && description !== significance) parts.push(description);
  const content = parts.join(" ") || shortDescription || "";
  
  // Add visual or material context when available for richer directness
  const enrichment: string[] = [];
  if (medium) enrichment.push(medium);
  if (visualDetails && !content.includes(visualDetails)) {
    // Pull first sentence of visual details to add specificity
    const firstVisual = visualDetails.split(/\.\s/)[0];
    if (firstVisual && firstVisual.length < 100) enrichment.push(firstVisual);
  }
  const enrichStr = enrichment.length > 0
    ? (language === "es" ? ` Esta pieza es ${enrichment[0]}.`
      : language === "he" ? ` \u05d4\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d4\u05d9\u05d0 ${enrichment[0]}.`
      : ` This piece is ${enrichment[0]}.`)
    : "";
  
  if (content) {
    const templates: FullLanguageRecord<string[]> = langRecord({
      en: [
        `Here's what matters about "${title}": ${content}${enrichStr}`,
        `The reason "${title}" is significant: ${content}${enrichStr}`,
        `"${title}" matters because: ${content}${enrichStr}`,
      ],
      es: [
        `Esto es lo que importa de "${title}": ${content}${enrichStr}`,
        `La raz\u00f3n por la que "${title}" es significativa: ${content}${enrichStr}`,
        `"${title}" importa porque: ${content}${enrichStr}`,
      ],
      he: [
        `\u05d4\u05e0\u05d4 \u05de\u05d4 \u05e9\u05d7\u05e9\u05d5\u05d1 \u05dc\u05d3\u05e2\u05ea \u05e2\u05dc "${title}": ${content}${enrichStr}`,
        `\u05d4\u05e1\u05d9\u05d1\u05d4 \u05e9"${title}" \u05de\u05e9\u05de\u05e2\u05d5\u05ea\u05d9\u05ea: ${content}${enrichStr}`,
        `"${title}" \u05d7\u05e9\u05d5\u05d1\u05d4 \u05db\u05d9: ${content}${enrichStr}`,
      ],
    });
    const pool = templates[language] || templates.en;
    return pickTemplate(pool);
  }
  
  // No interpretation data — offer what we can (culture/period) + next steps
  const contextBits: string[] = [];
  if (culture) contextBits.push(culture);
  if (period) contextBits.push(period);
  const contextHint = contextBits.length > 0
    ? (language === "es" ? ` Sabemos que es de ${contextBits.join(", ")}.`
       : language === "he" ? ` מה שידוע הוא שזה מ-${contextBits.join(", ")}.`
       : ` What we know is it's from ${contextBits.join(", ")}.`)
    : "";

  const unknownTemplates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `Our records don't have a detailed interpretation of "${title}".${contextHint} The label next to it, or a gallery attendant, could fill in the story.`,
      `I don't have the full story behind "${title}".${contextHint} For deeper context, the museum's catalog or website would be a good next step.`,
    ],
    es: [
      `Nuestros registros no tienen una interpretación detallada de "${title}".${contextHint} La etiqueta junto a la pieza podría completar la historia.`,
    ],
    he: [
      `אין לנו פרשנות מפורטת של "${title}".${contextHint} התווית ליד היצירה יכולה להשלים את הסיפור.`,
    ],
  });
  const pool = unknownTemplates[language] || unknownTemplates.en;
  return pickTemplate(pool);
}

function generateVisualAnswer(object?: GroundedObjectData, language: Language = "en"): string {
  if (!object) return "";
  
  const { visualDetails, description, medium, title, dimensions } = object;
  const content = visualDetails || description;
  
  if (content) {
    const templates: FullLanguageRecord<string[]> = langRecord({
      en: [
        `Looking at "${title}" — ${content}`,
        `Here's what to watch for: ${content}`,
        `"${title}". ${content}`,
      ],
      es: [
        `Mirando "${title}" — ${content}`,
        `Esto es lo que hay que observar: ${content}`,
        `"${title}". ${content}`,
      ],
      he: [
        `מסתכלים על "${title}" — ${content}`,
        `הנה מה לשים לב אליו: ${content}`,
        `"${title}". ${content}`,
      ],
    });
    const pool = templates[language] || templates.en;
    return pickTemplate(pool);
  }
  
  if (medium) {
    const dimNote = dimensions ? (
      language === "es" ? ` Mide ${dimensions}.` :
      language === "he" ? ` המידות הן ${dimensions}.` :
      ` It measures ${dimensions}.`
    ) : "";
    const templates: FullLanguageRecord<string[]> = langRecord({
      en: [
        `I don't have recorded visual details, but it's ${medium}${dimNote} Step closer and notice how the material catches the light.`,
        `This is ${medium}${dimNote} Look at the surface texture — that tells you something about how it was made.`,
      ],
      es: [
        `No tengo detalles visuales registrados, pero es ${medium}${dimNote} Acércate y nota cómo el material atrapa la luz.`,
      ],
      he: [
        `אין לי פרטים ויזואליים רשומים, אבל זה ${medium}${dimNote} התקרבו ושימו לב איך החומר תופס את האור.`,
      ],
    });
    const pool = templates[language] || templates.en;
    return pickTemplate(pool);
  }
  
  // Truly no data — don't fake it, redirect to looking
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `I don't have specific visual notes for "${title}". What catches your eye? Sometimes the most interesting detail is the one nobody points out.`,
    ],
    es: [
      `No tengo notas visuales específicas de "${title}". ¿Qué te llama la atención? A veces el detalle más interesante es el que nadie señala.`,
    ],
    he: [
      `אין לי הערות ויזואליות ספציפיות ל-"${title}". מה תופס את העין שלך? לפעמים הפרט המעניין ביותר הוא זה שאף אחד לא מצביע עליו.`,
    ],
  });
  const pool = templates[language] || templates.en;
  return pickTemplate(pool);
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
  
  // Build a structured deep-dive: Lead → Detail → Significance → Context
  const sections: string[] = [];
  
  // 1. Lead: description (what it is)
  if (object.description) {
    sections.push(object.description);
  }
  
  // 2. Detail: visual details or artist bio (what makes it special)
  if (object.visualDetails && !sections.some(s => s.includes(object.visualDetails || ""))) {
    sections.push(object.visualDetails);
  } else if (object.artistBio && !sections.some(s => s.includes(object.artistBio || ""))) {
    sections.push(object.artistBio);
  }
  
  // 3. Significance: why it matters
  if (object.significance && !sections.some(s => s.includes(object.significance || ""))) {
    sections.push(object.significance);
  }

  // 4. Context: period and culture framing
  const contextBits: string[] = [];
  if (object.period && !sections.some(s => s.includes(object.period || ""))) {
    contextBits.push(object.period);
  }
  if (object.culture && !sections.some(s => s.includes(object.culture || ""))) {
    contextBits.push(object.culture);
  }
  if (object.medium && !sections.some(s => s.includes(object.medium || ""))) {
    contextBits.push(object.medium);
  }
  if (contextBits.length > 0) {
    sections.push(language === "es" ? `Contexto: ${contextBits.join(", ")}.`
      : language === "he" ? `\u05d4\u05e7\u05e9\u05e8: ${contextBits.join(", ")}.`
      : `For context: ${contextBits.join(", ")}.`);
  }
  
  if (sections.length === 0) {
    const templates: FullLanguageRecord<string[]> = langRecord({
      en: [
        `I've shared what I have on "${object.title}". For more depth, the museum label or a gallery attendant can help.`,
        `That's the extent of what I know about "${object.title}". The museum's catalog might go deeper.`,
      ],
      es: [
        `He compartido lo que tengo sobre "${object.title}". Para m\u00e1s profundidad, la etiqueta o un asistente de galer\u00eda pueden ayudar.`,
      ],
      he: [
        `\u05e9\u05d9\u05ea\u05e4\u05ea\u05d9 \u05d0\u05ea \u05de\u05d4 \u05e9\u05d9\u05e9 \u05dc\u05d9 \u05e2\u05dc "${object.title}". \u05dc\u05e2\u05d5\u05de\u05e7 \u05e0\u05d5\u05e1\u05e3, \u05d4\u05ea\u05d5\u05d5\u05d9\u05ea \u05d1\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05d0\u05d5 \u05de\u05d3\u05e8\u05d9\u05da \u05d1\u05d2\u05dc\u05e8\u05d9\u05d4 \u05d9\u05db\u05d5\u05dc\u05d9\u05dd \u05dc\u05e2\u05d6\u05d5\u05e8.`,
      ],
    });
    const pool = templates[language] || templates.en;
    return pickTemplate(pool);
  }
  
  return sections.join(" ");
}

function generateComparisonAnswer(object?: GroundedObjectData, museum?: GroundedMuseumData, language: Language = "en"): string {
  if (!object) return "";
  
  const { title, period, culture, objectType, significance, description, medium, artist, date } = object;
  const museumName = museum?.name || "the museum";

  // Build a richer answer: describe THIS piece's distinctive qualities
  // that would be relevant for comparison, then note our limitations
  const contextBits: string[] = [];
  if (period) contextBits.push(period);
  if (culture) contextBits.push(culture);
  if (date) contextBits.push(date);
  const contextStr = contextBits.join(", ");

  const content = significance || description;
  
  if (content && contextStr) {
    const templates: FullLanguageRecord<string[]> = langRecord({
      en: [
        `I can tell you what makes "${title}" distinctive. It's ${contextStr}${medium ? `, made with ${medium}` : ""}${artist ? ` by ${artist}` : ""}. ${content} For direct comparisons with other works, I'd need their records too — but what I can say is what sets this one apart.`,
        `"${title}" (${contextStr}) stands out because: ${content}${medium ? ` The medium is ${medium}.` : ""} I don't have other works loaded to compare side by side, but a gallery attendant at ${museumName} could point out related pieces nearby.`,
      ],
      es: [
        `Puedo decirte qu\u00e9 hace distintiva a "${title}". Es ${contextStr}${medium ? `, hecha con ${medium}` : ""}. ${content} Para comparaciones directas con otras obras, necesitar\u00eda sus registros tambi\u00e9n.`,
      ],
      he: [
        `\u05d0\u05e0\u05d9 \u05d9\u05db\u05d5\u05dc \u05dc\u05e1\u05e4\u05e8 \u05dc\u05da \u05de\u05d4 \u05de\u05d9\u05d9\u05d7\u05d3 \u05d0\u05ea "${title}". \u05d6\u05d4 ${contextStr}${medium ? `, \u05e2\u05e9\u05d5\u05d9\u05d4 \u05de-${medium}` : ""}. ${content} \u05dc\u05d4\u05e9\u05d5\u05d5\u05d0\u05d5\u05ea \u05d9\u05e9\u05d9\u05e8\u05d5\u05ea \u05d4\u05d9\u05d9\u05ea\u05d9 \u05e6\u05e8\u05d9\u05da \u05d2\u05dd \u05d0\u05ea \u05d4\u05e8\u05e9\u05d5\u05de\u05d5\u05ea \u05e9\u05dc\u05d4\u05df.`,
      ],
    });
    const pool = templates[language] || templates.en;
    return pickTemplate(pool);
  }
  
  // Minimal context
  if (contextStr) {
    const templates: FullLanguageRecord<string[]> = langRecord({
      en: [
        `"${title}" is from ${contextStr}${medium ? `, made with ${medium}` : ""}. I can speak to what makes this piece notable, though I'd need records of other works for a direct comparison.`,
      ],
      es: [
        `"${title}" es de ${contextStr}${medium ? `, hecha con ${medium}` : ""}. Puedo hablar de lo que hace notable esta pieza.`,
      ],
      he: [
        `"${title}" \u05de-${contextStr}${medium ? `, \u05e2\u05e9\u05d5\u05d9\u05d4 \u05de-${medium}` : ""}. \u05d0\u05e0\u05d9 \u05d9\u05db\u05d5\u05dc \u05dc\u05d3\u05d1\u05e8 \u05e2\u05dc \u05de\u05d4 \u05e9\u05de\u05d9\u05d9\u05d7\u05d3 \u05d0\u05ea \u05d4\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d4\u05d6\u05d5.`,
      ],
    });
    return templates[language]?.[0] || templates.en[0];
  }

  return language === "es"
    ? "Puedo hablar sobre esta pieza espec\u00edficamente si te interesa."
    : language === "he"
    ? "\u05d0\u05e0\u05d9 \u05d9\u05db\u05d5\u05dc \u05dc\u05d3\u05d1\u05e8 \u05e2\u05dc \u05d4\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d4\u05d6\u05d5 \u05e1\u05e4\u05e6\u05d9\u05e4\u05d9\u05ea \u05d0\u05dd \u05de\u05e2\u05e0\u05d9\u05d9\u05df."
    : "I can speak to this specific piece if you're interested.";
}

function generateProvenanceAnswer(object?: GroundedObjectData, museum?: GroundedMuseumData, language: Language = "en"): string {
  if (!object) return "";

  const { title, significance, description, date, culture, period, medium } = object;
  const museumName = museum?.name || "the museum";

  // Build answer from available grounded data: significance often contains
  // provenance-relevant information (how it was found, acquired, saved).
  const content = significance || description;
  if (content) {
    const templates: FullLanguageRecord<string[]> = langRecord({
      en: [
        `Here's what the records say about "${title}": ${content}`,
        `What we know about the history of "${title}": ${content}`,
        `The documented story of this piece: ${content}`,
      ],
      es: [
        `Esto es lo que dicen los registros sobre "${title}": ${content}`,
        `Lo que sabemos sobre la historia de "${title}": ${content}`,
      ],
      he: [
        `\u05d4\u05e0\u05d4 \u05de\u05d4 \u05e9\u05d4\u05e8\u05e9\u05d5\u05de\u05d5\u05ea \u05d0\u05d5\u05de\u05e8\u05d5\u05ea \u05e2\u05dc "${title}": ${content}`,
        `\u05de\u05d4 \u05e9\u05d9\u05d3\u05d5\u05e2 \u05e2\u05dc \u05d4\u05d4\u05d9\u05e1\u05d8\u05d5\u05e8\u05d9\u05d4 \u05e9\u05dc "${title}": ${content}`,
      ],
    });
    const pool = templates[language] || templates.en;
    let answer = pickTemplate(pool);

    // Add context about dating/culture/medium to enrich provenance
    const extras: string[] = [];
    if (date) extras.push(language === "es" ? `Data de ${date}` : language === "he" ? `\u05de\u05ea\u05d5\u05d0\u05e8\u05db\u05ea \u05dc-${date}` : `It dates to ${date}`);
    if (culture && period) {
      extras.push(language === "es" ? `de tradici\u00f3n ${culture}, per\u00edodo ${period}`
        : language === "he" ? `\u05de\u05de\u05e1\u05d5\u05e8\u05ea ${culture}, \u05ea\u05e7\u05d5\u05e4\u05ea ${period}`
        : `from the ${culture} tradition, ${period} period`);
    }
    if (extras.length > 0) {
      answer += ` ${extras.join(". ")}.`;
    }

    return answer;
  }

  // No detailed content — surface what little we know and redirect
  const bits: string[] = [];
  if (date) bits.push(date);
  if (culture) bits.push(culture);
  if (period) bits.push(period);
  const context = bits.length > 0 ? bits.join(", ") : "";

  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `I don't have detailed provenance records for "${title}"${context ? ` — what I can tell you is it's ${context}` : ""}. For the full acquisition story, ${museumName}'s catalog or a gallery attendant would have more.`,
    ],
    es: [
      `No tengo registros detallados de procedencia para "${title}"${context ? ` — lo que s\u00ed puedo decirte es que es ${context}` : ""}. Para la historia completa, el cat\u00e1logo del museo tendr\u00eda m\u00e1s.`,
    ],
    he: [
      `\u05d0\u05d9\u05df \u05dc\u05d9 \u05e8\u05e9\u05d5\u05de\u05d5\u05ea \u05de\u05e4\u05d5\u05e8\u05d8\u05d5\u05ea \u05e2\u05dc \u05de\u05d5\u05e6\u05d0 "${title}"${context ? ` \u2014 \u05de\u05d4 \u05e9\u05db\u05df \u05d0\u05e4\u05e9\u05e8 \u05dc\u05d5\u05de\u05e8 \u05d6\u05d4 ${context}` : ""}. \u05dc\u05e1\u05d9\u05e4\u05d5\u05e8 \u05d4\u05de\u05dc\u05d0, \u05e7\u05d8\u05dc\u05d5\u05d2 \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05d9\u05db\u05d5\u05dc \u05dc\u05e2\u05d6\u05d5\u05e8.`,
    ],
  });
  const pool = templates[language] || templates.en;
  return pickTemplate(pool);
}

function generateControversialAnswer(object?: GroundedObjectData, museum?: GroundedMuseumData, language: Language = "en"): string {
  if (!object) return "";

  const { title, significance, description, culture, period, date } = object;
  const museumName = museum?.name || "the museum";

  // Controversial questions get a structured answer:
  // 1. Acknowledge the concern is valid
  // 2. Share what documented facts we have (anchor to THIS piece)
  // 3. Note the complexity without taking sides
  // 4. Direct to authoritative sources for the broader debate
  const content = significance || description;
  const contextBits: string[] = [];
  if (culture) contextBits.push(culture);
  if (period) contextBits.push(period);
  if (date) contextBits.push(date);
  const contextStr = contextBits.join(", ");

  if (content) {
    const templates: FullLanguageRecord<string[]> = langRecord({
      en: [
        `That's a question people genuinely debate, and it matters. What I can tell you about "${title}" specifically: ${content}${contextStr ? ` This piece is ${contextStr}.` : ""} The broader ethical and cultural questions you're raising are important and deserve more than a quick answer — ${museumName}'s website discusses how they approach acquisition and cultural heritage, and a gallery attendant could share the documented history of this particular piece.`,
        `You're raising something significant. Let me ground this in what we know about the piece in front of us: "${title}" — ${content}${contextStr ? ` (${contextStr}).` : "."} These are real questions that museums themselves are reckoning with. ${museumName} has published on their collection practices and provenance research — their website or a gallery attendant can point you to those discussions.`,
      ],
      es: [
        `Es una pregunta que la gente realmente debate, y es importante. Lo que puedo decirte sobre "${title}" espec\u00edficamente: ${content}${contextStr ? ` Esta pieza es ${contextStr}.` : ""} Las cuestiones \u00e9ticas y culturales m\u00e1s amplias que planteas son importantes — el sitio web del museo discute c\u00f3mo abordan la adquisici\u00f3n y el patrimonio cultural.`,
      ],
      he: [
        `\u05d6\u05d5 \u05e9\u05d0\u05dc\u05d4 \u05e9\u05d0\u05e0\u05e9\u05d9\u05dd \u05d1\u05d0\u05de\u05ea \u05de\u05ea\u05d3\u05d9\u05d9\u05e0\u05d9\u05dd \u05e2\u05dc\u05d9\u05d4, \u05d5\u05d4\u05d9\u05d0 \u05d7\u05e9\u05d5\u05d1\u05d4. \u05de\u05d4 \u05e9\u05d0\u05e0\u05d9 \u05d9\u05db\u05d5\u05dc \u05dc\u05e1\u05e4\u05e8 \u05e2\u05dc "${title}" \u05e1\u05e4\u05e6\u05d9\u05e4\u05d9\u05ea: ${content}${contextStr ? ` \u05d4\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d4\u05d9\u05d0 ${contextStr}.` : ""} \u05d4\u05e9\u05d0\u05dc\u05d5\u05ea \u05d4\u05e8\u05d7\u05d1\u05d5\u05ea \u05d9\u05d5\u05ea\u05e8 \u05e8\u05d0\u05d5\u05d9\u05d5\u05ea \u05dc\u05e9\u05d9\u05d7\u05d4 \u05de\u05e2\u05de\u05d9\u05e7\u05d4 \u05d9\u05d5\u05ea\u05e8 \u2014 \u05d0\u05ea\u05e8 \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05d3\u05df \u05d1\u05e0\u05d5\u05e9\u05d0\u05d9\u05dd \u05d0\u05dc\u05d4.`,
      ],
    });
    const pool = templates[language] || templates.en;
    return pickTemplate(pool);
  }

  // No content — acknowledge, note limits, redirect with available context
  const contextNote = contextStr
    ? (language === "es" ? ` Lo que s\u00ed sabemos: esta pieza es ${contextStr}.`
      : language === "he" ? ` \u05de\u05d4 \u05e9\u05db\u05df \u05d9\u05d3\u05d5\u05e2: \u05d4\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d4\u05d9\u05d0 ${contextStr}.`
      : ` What we do know: this piece is ${contextStr}.`)
    : "";

  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `That's a real question that deserves a real answer.${contextNote} I don't have enough documented information about "${title}" to address the specifics, but ${museumName} has published on their collection practices and provenance research — their website or a gallery attendant can share the documented history of this piece.`,
    ],
    es: [
      `Es una pregunta real que merece una respuesta real.${contextNote} No tengo suficiente informaci\u00f3n documentada sobre "${title}" para abordar los detalles. El sitio web del museo discute sus pr\u00e1cticas de colecci\u00f3n.`,
    ],
    he: [
      `\u05d6\u05d5 \u05e9\u05d0\u05dc\u05d4 \u05d0\u05de\u05d9\u05ea\u05d9\u05ea \u05e9\u05e8\u05d0\u05d5\u05d9\u05d4 \u05dc\u05ea\u05e9\u05d5\u05d1\u05d4 \u05d0\u05de\u05d9\u05ea\u05d9\u05ea.${contextNote} \u05d0\u05d9\u05df \u05dc\u05d9 \u05de\u05e1\u05e4\u05d9\u05e7 \u05de\u05d9\u05d3\u05e2 \u05de\u05ea\u05d5\u05e2\u05d3 \u05e2\u05dc "${title}" \u05db\u05d3\u05d9 \u05dc\u05e2\u05e9\u05d5\u05ea \u05dc\u05d6\u05d4 \u05e6\u05d3\u05e7. \u05d0\u05ea\u05e8 \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05d3\u05df \u05d1\u05e0\u05d5\u05e9\u05d0\u05d9\u05dd \u05d0\u05dc\u05d4.`,
    ],
  });
  const pool = templates[language] || templates.en;
  return pickTemplate(pool);
}

function generateGeneralGroundedAnswer(object?: GroundedObjectData, museum?: GroundedMuseumData, language: Language = "en"): string {
  if (object) {
    // Assemble whatever we have — prefer rich descriptions
    const info = [object.description, object.shortDescription, object.significance]
      .filter(Boolean)
      .join(" ")
      .trim();
    if (info) {
      const templates: FullLanguageRecord<string[]> = langRecord({
        en: [
          `Here's what I have on "${object.title}": ${info}`,
          `About "${object.title}" — ${info}`,
        ],
        es: [
          `Esto es lo que tengo sobre "${object.title}": ${info}`,
          `Sobre "${object.title}" — ${info}`,
        ],
        he: [
          `הנה מה שיש לי על "${object.title}": ${info}`,
          `על "${object.title}" — ${info}`,
        ],
      });
      const pool = templates[language] || templates.en;
      return pickTemplate(pool);
    }
    // Object exists but no text data — surface what we do have
    const bits: string[] = [];
    if (object.artist) bits.push(object.artist);
    if (object.date) bits.push(object.date);
    if (object.medium) bits.push(object.medium);
    if (bits.length > 0) {
      const factLine = bits.join(", ");
      return language === "es" ? `"${object.title}": ${factLine}.`
        : language === "he" ? `"${object.title}": ${factLine}.`
        : `"${object.title}": ${factLine}.`;
    }
  }

  const museumName = museum?.name || (language === "es" ? "el museo" : language === "he" ? "המוזיאון" : "the museum");
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `I don't have enough information to answer that fully. What specifically are you curious about? I might be able to help with details about the artist, the date, or the material.`,
      `That's outside what I know right now. Try narrowing the question — I might have the artist, date, or medium.`,
    ],
    es: [
      `No tengo suficiente información para responder eso completamente. ¿Sobre qué tienes curiosidad? Puedo ayudar con detalles del artista, fecha o material.`,
    ],
    he: [
      `אין לי מספיק מידע כדי לענות על זה במלואו. על מה ספציפית סקרן? אולי אוכל לעזור עם פרטים על האמן, התאריך או החומר.`,
    ],
  });
  const pool = templates[language] || templates.en;
  return pickTemplate(pool);
}

// =============================================================================
// UNCERTAINTY RESPONSES
// =============================================================================

function generateBeyondSourcesResponse(question: string, museum?: GroundedMuseumData, language: Language = "en"): string {
  const museumName = museum?.name || (language === "es" ? "el museo" : language === "he" ? "המוזיאון" : "the museum");
  const website = museum?.officialWebsite;
  const staffHint = website
    ? (language === "es" ? `Prueba ${website} o pregunta al personal.`
      : language === "he" ? `נסה ${website} או שאל את הצוות.`
      : `Try ${website} or ask staff.`)
    : (language === "es" ? `Pregunta al personal de ${museumName}.`
      : language === "he" ? `שאל את צוות ${museumName}.`
      : `Ask staff at ${museumName}.`);
  
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `That goes beyond what I have. Rather than guess, I'd say: ${staffHint}`,
      `I don't have reliable information on that. ${staffHint}`,
      `Honestly, that's outside what my sources cover. ${staffHint}`,
    ],
    es: [
      `Eso va más allá de lo que tengo. En lugar de adivinar: ${staffHint}`,
      `No tengo información confiable sobre eso. ${staffHint}`,
      `Sinceramente, eso está fuera de lo que cubren mis fuentes. ${staffHint}`,
    ],
    he: [
      `זה מעבר למה שיש לי. במקום לנחש: ${staffHint}`,
      `אין לי מידע אמין על זה. ${staffHint}`,
      `בכנות, זה מחוץ למה שהמקורות שלי מכסים. ${staffHint}`,
    ],
  });
  
  const pool = templates[language] || templates.en;
  return pickTemplate(pool);
}

function generateMissingDataResponse(type: GroundedQuestionType, object?: GroundedObjectData, museum?: GroundedMuseumData, language: Language = "en"): string {
  const objTitle = object?.title || (language === "es" ? "esta pieza" : language === "he" ? "\u05d4\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d4\u05d6\u05d5" : "this piece");
  const website = museum?.officialWebsite;

  // Surface whatever related data we DO have, so the answer isn't a dead end
  const availableBits: string[] = [];
  if (object) {
    if (type === "artist" && object.culture) availableBits.push(`from the ${object.culture} tradition`);
    if (type === "artist" && object.period) availableBits.push(`${object.period} period`);
    if (type === "artist" && object.date) availableBits.push(`created ${object.date}`);
    if (type === "date" && object.period) availableBits.push(`from the ${object.period} period`);
    if (type === "medium" && object.description) {
      const firstSentence = object.description.split(/[.!?]/)[0];
      if (firstSentence) availableBits.push(firstSentence.trim());
    }
    if (type === "meaning" && object.culture) availableBits.push(`${object.culture} origin`);
  }
  const availableNote = availableBits.length > 0
    ? (language === "es" ? ` Lo que s\u00ed puedo decirte: ${availableBits.join(", ")}.`
      : language === "he" ? ` \u05de\u05d4 \u05e9\u05db\u05df \u05d0\u05e4\u05e9\u05e8 \u05dc\u05d5\u05de\u05e8: ${availableBits.join(", ")}.`
      : ` What I can tell you: ${availableBits.join(", ")}.`)
    : "";

  // Type-specific helpful redirects
  const typeHints: Record<string, FullLanguageRecord<string>> = langRecordMap({
    artist: langRecord({
      en: `The label next to the piece usually lists the maker.`,
      es: `La etiqueta junto a la pieza suele indicar al creador.`,
      he: `\u05d4\u05ea\u05d5\u05d5\u05d9\u05ea \u05dc\u05d9\u05d3 \u05d4\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d1\u05d3\u05e8\u05da \u05db\u05dc\u05dc \u05de\u05e6\u05d9\u05d9\u05e0\u05ea \u05d0\u05ea \u05d4\u05d9\u05d5\u05e6\u05e8.`,
    }),
    date: langRecord({
      en: `The label or the museum catalog should have the date.`,
      es: `La etiqueta o el cat\u00e1logo del museo deber\u00eda tener la fecha.`,
      he: `\u05d4\u05ea\u05d5\u05d5\u05d9\u05ea \u05d0\u05d5 \u05e7\u05d8\u05dc\u05d5\u05d2 \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05d0\u05de\u05d5\u05e8\u05d9\u05dd \u05dc\u05db\u05dc\u05d5\u05dc \u05d0\u05ea \u05d4\u05ea\u05d0\u05e8\u05d9\u05da.`,
    }),
    medium: langRecord({
      en: `You can often tell the material by stepping closer and looking at the surface.`,
      es: `A menudo puedes distinguir el material acerc\u00e1ndote y mirando la superficie.`,
      he: `\u05dc\u05e2\u05ea\u05d9\u05dd \u05e7\u05e8\u05d5\u05d1\u05d5\u05ea \u05d0\u05e4\u05e9\u05e8 \u05dc\u05d6\u05d4\u05d5\u05ea \u05d0\u05ea \u05d4\u05d7\u05d5\u05de\u05e8 \u05de\u05e7\u05e8\u05d5\u05d1 \u05e2\u05dc \u05d9\u05d3\u05d9 \u05de\u05d1\u05d8 \u05e2\u05dc \u05e4\u05e0\u05d9 \u05d4\u05e9\u05d8\u05d7.`,
    }),
    meaning: langRecord({
      en: `A gallery attendant might share insights about the significance.`,
      es: `Un asistente de galer\u00eda podr\u00eda compartir ideas sobre la importancia.`,
      he: `\u05de\u05d3\u05e8\u05d9\u05da \u05d1\u05d2\u05dc\u05e8\u05d9\u05d4 \u05e2\u05e9\u05d5\u05d9 \u05dc\u05e9\u05ea\u05e3 \u05ea\u05d5\u05d1\u05e0\u05d5\u05ea \u05e2\u05dc \u05d4\u05de\u05e9\u05de\u05e2\u05d5\u05ea.`,
    }),
  });
  const hint = typeHints[type]?.[language] || typeHints[type]?.en || "";
  const websiteHint = website ? (
    language === "es" ? ` Tambi\u00e9n puedes probar ${website}.` :
    language === "he" ? ` \u05d0\u05e4\u05e9\u05e8 \u05d2\u05dd \u05dc\u05e0\u05e1\u05d5\u05ea ${website}.` :
    ` You can also try ${website}.`
  ) : "";

  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      `I don't have that specific detail for "${objTitle}".${availableNote} ${hint}${websiteHint}`,
      `That isn't in my records for "${objTitle}".${availableNote} ${hint}${websiteHint}`,
    ],
    es: [
      `No tengo ese detalle espec\u00edfico para "${objTitle}".${availableNote} ${hint}${websiteHint}`,
    ],
    he: [
      `\u05d0\u05d9\u05df \u05dc\u05d9 \u05d0\u05ea \u05d4\u05e4\u05e8\u05d8 \u05d4\u05e1\u05e4\u05e6\u05d9\u05e4\u05d9 \u05d4\u05d6\u05d4 \u05e2\u05d1\u05d5\u05e8 "${objTitle}".${availableNote} ${hint}${websiteHint}`,
    ],
  });

  const pool = templates[language] || templates.en;
  return pickTemplate(pool);
}

function generatePartialDataNote(missingFields: string[], museum?: GroundedMuseumData, language: Language = "en"): string {
  const website = museum?.officialWebsite;
  // Describe what's missing in human terms
  const fieldLabels: Record<string, FullLanguageRecord<string>> = langRecordMap({
    "object.artist": langRecord({ en: "the artist", es: "el artista", he: "האמן" }),
    "object.artistBio": langRecord({ en: "the artist's background", es: "el trasfondo del artista", he: "הרקע של האמן" }),
    "object.date": langRecord({ en: "exact dates", es: "fechas exactas", he: "תאריכים מדויקים" }),
    "object.period": langRecord({ en: "the period", es: "el período", he: "התקופה" }),
    "object.medium": langRecord({ en: "the materials", es: "los materiales", he: "החומרים" }),
    "object.description": langRecord({ en: "a full description", es: "una descripción completa", he: "תיאור מלא" }),
    "object.significance": langRecord({ en: "its significance", es: "su importancia", he: "חשיבותה" }),
    "object.visualDetails": langRecord({ en: "visual details", es: "detalles visuales", he: "פרטים ויזואליים" }),
  });

  const missingLabels = missingFields
    .map(f => fieldLabels[f]?.[language] || fieldLabels[f]?.en)
    .filter(Boolean)
    .slice(0, 2); // Keep it short

  const missingStr = missingLabels.length > 0
    ? (language === "es" ? ` No tengo ${missingLabels.join(" ni ")}.`
      : language === "he" ? ` חסר לי ${missingLabels.join(" ו-")}.`
      : ` I'm missing ${missingLabels.join(" and ")}.`)
    : "";

  const redirect = website
    ? (language === "es" ? ` ${website} puede tener más.`
      : language === "he" ? ` ב-${website} יכול להיות עוד.`
      : ` ${website} may have more.`)
    : (language === "es" ? ` La etiqueta o el personal del museo pueden complementar.`
      : language === "he" ? ` התווית או צוות המוזיאון יכולים להשלים.`
      : ` The label or museum staff can fill in the rest.`);

  return `${missingStr}${redirect}`;
}

// =============================================================================
// RESPONSE COMPOSITION
// =============================================================================

function selectGroundedReconnection(language: Language, beyondSources: boolean): string {
  if (beyondSources) {
    const templates: FullLanguageRecord<string[]> = langRecord({
      en: [
        "Now, back to what we can actually see here.",
        "Anyway \u2014 let\u2019s stay with what\u2019s in front of us.",
        "But that\u2019s a tangent. Here\u2019s what I can show you.",
      ],
      es: [
        "Pero bueno, volvamos a lo que tenemos aqu\u00ed.",
        "En fin \u2014 quedémonos con lo que está frente a nosotros.",
        "Eso es una tangente. Esto es lo que puedo mostrarte.",
      ],
      he: [
        "\u05d0\u05d1\u05dc \u05d1\u05d5\u05d0\u05d5 \u05e0\u05d7\u05d6\u05d5\u05e8 \u05dc\u05de\u05d4 \u05e9\u05d0\u05e0\u05d7\u05e0\u05d5 \u05d9\u05db\u05d5\u05dc\u05d9\u05dd \u05dc\u05e8\u05d0\u05d5\u05ea \u05db\u05d0\u05df.",
        "\u05d1\u05db\u05dc \u05de\u05e7\u05e8\u05d4 \u2014 \u05d1\u05d5\u05d0\u05d5 \u05e0\u05d9\u05e9\u05d0\u05e8 \u05e2\u05dd \u05de\u05d4 \u05e9\u05dc\u05e4\u05e0\u05d9\u05e0\u05d5.",
        "\u05d6\u05d5 \u05e1\u05d8\u05d9\u05d9\u05d4. \u05d4\u05e0\u05d4 \u05de\u05d4 \u05e9\u05d0\u05e0\u05d9 \u05d9\u05db\u05d5\u05dc \u05dc\u05d4\u05e8\u05d0\u05d5\u05ea \u05dc\u05da.",
      ],
    });
    const pool = templates[language] || templates.en;
    return pickTemplate(pool);
  }
  
  const templates: FullLanguageRecord<string[]> = langRecord({
    en: [
      "Which brings us right back here.",
      "And that connects to what we\u2019re looking at.",
      "So \u2014 where were we? Right here.",
      "Okay, back to the piece.",
    ],
    es: [
      "Y eso nos trae de vuelta aqu\u00ed.",
      "Lo cual conecta con lo que estamos viendo.",
      "Entonces \u2014 \u00bfd\u00f3nde est\u00e1bamos? Justo aqu\u00ed.",
      "Bueno, volvamos a la pieza.",
    ],
    he: [
      "\u05d5\u05d6\u05d4 \u05de\u05d7\u05d6\u05d9\u05e8 \u05d0\u05d5\u05ea\u05e0\u05d5 \u05dc\u05db\u05d0\u05df.",
      "\u05de\u05d4 \u05e9\u05de\u05ea\u05d7\u05d1\u05e8 \u05dc\u05de\u05d4 \u05e9\u05d0\u05e0\u05d7\u05e0\u05d5 \u05de\u05e1\u05ea\u05db\u05dc\u05d9\u05dd \u05e2\u05dc\u05d9\u05d5.",
      "\u05d0\u05d6 \u2014 \u05d0\u05d9\u05e4\u05d4 \u05d4\u05d9\u05d9\u05e0\u05d5? \u05d1\u05d3\u05d9\u05d5\u05e7 \u05db\u05d0\u05df.",
      "\u05d0\u05d5\u05e7\u05d9\u05d9, \u05d7\u05d6\u05e8\u05d4 \u05dc\u05d9\u05e6\u05d9\u05e8\u05d4.",
    ],
  });
  const pool = templates[language] || templates.en;
  return pickTemplate(pool);
}

/**
 * Build the spoken-only response (no source parenthetical — TTS shouldn't
 * read out "(Based on information from…)").
 */
function buildSpokenResponse(
  acknowledgment: string,
  answer: string,
  reconnection: string,
): string {
  return `${acknowledgment} ${answer} ${reconnection}`.replace(/\s{2,}/g, " ").trim();
}

/**
 * Build a compact source note for UI display (transcript, share summary).
 * Returns empty string when no usable source exists.
 *
 * Example outputs:
 *   "Source: The Metropolitan Museum of Art collection database"
 *   "Fuente: Base de datos del Museo Nacional del Prado"
 */
export function buildSourceNote(sources: SourceCitation[], language: Language): string {
  const highConfidence = sources.filter(s => s.confidence === "high");
  if (highConfidence.length === 0) return "";

  const names = highConfidence.map(s => s.name).join(", ");
  if (language === "es") return `Fuente: ${names}`;
  if (language === "he") return `מקור: ${names}`;
  return `Source: ${names}`;
}

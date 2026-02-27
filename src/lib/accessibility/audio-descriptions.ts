/**
 * =============================================================================
 * AUDIO DESCRIPTIONS GENERATOR (Enhanced)
 * =============================================================================
 *
 * Creates detailed, rich descriptions of visual elements for visitors
 * with visual impairments. Goes beyond simple naming to describe
 * spatial relationships, colors, textures, and artistic details.
 *
 * Key principles:
 *   - Start with the most important element
 *   - Move spatially: left→right, top→bottom, or center→edge
 *   - Include colors, textures, expressions
 *   - End with overall mood/feeling
 *   - Duration: 30-60 seconds per stop
 *
 * Playback modes:
 *   - narration_only: standard narration, no description
 *   - description_first: audio description then narration
 *   - interleaved: description and narration woven together
 *
 * Vision-LLM integration:
 *   - When high-res images available, generate via GPT-4V / Claude Vision
 *   - When no image, fall back to museum catalog description
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";
import type { VisitPlanStop } from "@/types/tour";

/**
 * Description detail levels
 */
export type DescriptionLevel = "brief" | "standard" | "detailed";

/**
 * How audio description integrates with narration
 */
export type DescriptionPlaybackMode =
  | "narration_only"     // No description, just narration
  | "description_first"  // Full description, then full narration
  | "interleaved";       // Description woven into narration

/**
 * Audio description for an artwork or exhibit
 */
export interface AudioDescription {
  /** Brief description (1-2 sentences) */
  brief: string;
  /** Standard description (3-4 sentences) */
  standard: string;
  /** Detailed description (full paragraph) */
  detailed: string;
  /** Spatial context (where it is in the room) */
  spatialContext: string;
  /** Visual elements breakdown */
  visualElements: {
    colors: string[];
    composition: string;
    textures: string;
    scale: string;
    lighting: string;
  };
}

/**
 * Generate audio description for a tour stop
 */
export function generateAudioDescription(
  stop: VisitPlanStop,
  level: DescriptionLevel = "standard",
  language: Language = "en"
): string {
  // Build comprehensive description
  const descriptions = buildDescriptions(stop, language);
  
  // Return appropriate level
  switch (level) {
    case "brief":
      return descriptions.brief;
    case "detailed":
      return descriptions.detailed;
    default:
      return descriptions.standard;
  }
}

/**
 * Build all description levels
 */
function buildDescriptions(stop: VisitPlanStop, language: Language): AudioDescription {
  const { title, sectionHint } = stop;
  
  // Extract info from spoken text (contextSpoken contains rich description)
  const description = stop.contextSpoken || stop.shortSpokenText || "";
  const arrivalInfo = stop.arrivalSpoken || "";
  
  // Extract visual elements from available data
  const visualElements = extractVisualElements(stop);
  
  // Build spatial context from section hint and arrival info
  const spatialContext = buildSpatialContext(sectionHint, arrivalInfo, language);
  
  // Generate descriptions using available stop data
  const brief = generateBriefDescription(title, null, null, language);
  const standard = generateStandardDescription(stop, visualElements, language);
  const detailed = generateDetailedDescription(stop, visualElements, spatialContext, language);
  
  return {
    brief,
    standard,
    detailed,
    spatialContext,
    visualElements,
  };
}

/**
 * Extract visual elements from stop data
 */
function extractVisualElements(stop: VisitPlanStop): AudioDescription["visualElements"] {
  const description = `${stop.contextSpoken || ""} ${stop.shortSpokenText || ""} ${stop.lookAtSpoken || ""}`.toLowerCase();
  
  // Analyze colors mentioned
  const colorKeywords = [
    "red", "blue", "green", "yellow", "orange", "purple", "pink", "brown",
    "black", "white", "gray", "grey", "gold", "silver", "bronze",
    "vibrant", "muted", "warm", "cool", "dark", "light", "bright", "pastel",
    "crimson", "azure", "emerald", "ochre", "sienna", "ultramarine"
  ];
  const colors = colorKeywords.filter(color => description.includes(color));
  
  // Infer composition style
  let composition = "balanced composition";
  if (description.includes("portrait")) composition = "portrait format, focused on a figure";
  else if (description.includes("landscape")) composition = "wide landscape format";
  else if (description.includes("abstract")) composition = "abstract arrangement of forms";
  else if (description.includes("symmetr")) composition = "symmetrical composition";
  else if (description.includes("diagonal")) composition = "dynamic diagonal composition";
  else if (description.includes("central")) composition = "centrally focused composition";
  
  // Infer textures
  let textures = "varied surface qualities";
  if (description.includes("smooth")) textures = "smooth, polished surfaces";
  else if (description.includes("rough") || description.includes("impasto")) textures = "textured, tactile surface with visible brushwork";
  else if (description.includes("marble")) textures = "cool, polished marble";
  else if (description.includes("bronze")) textures = "rich bronze with patina";
  else if (description.includes("canvas")) textures = "woven canvas texture";
  
  // Estimate scale
  let scale = "life-sized";
  if (description.includes("miniature") || description.includes("small")) scale = "intimate, small-scale work";
  else if (description.includes("monumental") || description.includes("large") || description.includes("massive")) scale = "monumental in scale";
  else if (description.includes("medium")) scale = "medium-sized work";
  
  // Infer lighting
  let lighting = "evenly lit";
  if (description.includes("chiaroscuro") || description.includes("dramatic light")) lighting = "dramatic contrast of light and shadow";
  else if (description.includes("soft light")) lighting = "soft, diffused lighting";
  else if (description.includes("spotlight")) lighting = "focused spotlight illumination";
  else if (description.includes("natural")) lighting = "natural, even lighting";
  
  return {
    colors: colors.length > 0 ? colors : ["natural tones"],
    composition,
    textures,
    scale,
    lighting,
  };
}

/**
 * Build spatial context description
 */
function buildSpatialContext(
  sectionHint?: string,
  locationHint?: string,
  language: Language = "en"
): string {
  const templates: FullLanguageRecord<(section?: string, location?: string) => string> = langRecord({
    en: (section, location) => {
      const parts: string[] = [];
      if (section) parts.push(`This piece is located in ${section}`);
      if (location) parts.push(location);
      return parts.length > 0 
        ? parts.join(". ") 
        : "This artwork is displayed at visitor eye level";
    },
    es: (section, location) => {
      const parts: string[] = [];
      if (section) parts.push(`Esta pieza se encuentra en ${section}`);
      if (location) parts.push(location);
      return parts.length > 0 
        ? parts.join(". ") 
        : "Esta obra está expuesta a la altura de los ojos del visitante";
    },
    he: (section, location) => {
      const parts: string[] = [];
      if (section) parts.push(`יצירה זו נמצאת ב${section}`);
      if (location) parts.push(location);
      return parts.length > 0 
        ? parts.join(". ") 
        : "יצירה זו מוצגת בגובה העיניים של המבקר";
    },
  });
  
  return templates[language](sectionHint, locationHint);
}

/**
 * Generate brief description
 */
function generateBriefDescription(
  title: string,
  artist: string | null,
  medium: string | null,
  language: Language
): string {
  const templates: FullLanguageRecord<(t: string, a: string | null, m: string | null) => string> = langRecord({
    en: (t, a, m) => {
      let desc = `"${t}"`;
      if (a) desc += ` by ${a}`;
      if (m) desc += `, ${m}`;
      return desc + ".";
    },
    es: (t, a, m) => {
      let desc = `"${t}"`;
      if (a) desc += ` de ${a}`;
      if (m) desc += `, ${m}`;
      return desc + ".";
    },
    he: (t, a, m) => {
      let desc = `"${t}"`;
      if (a) desc += ` מאת ${a}`;
      if (m) desc += `, ${m}`;
      return desc + ".";
    },
  });
  
  return templates[language](title, artist, medium);
}

/**
 * Generate standard description
 */
function generateStandardDescription(
  stop: VisitPlanStop,
  visualElements: AudioDescription["visualElements"],
  language: Language
): string {
  const { title, contextSpoken, shortSpokenText, lookAtSpoken } = stop;
  const mainDescription = contextSpoken || shortSpokenText || "";
  
  const templates: FullLanguageRecord<() => string> = langRecord({
    en: () => {
      let desc = `"${title}". `;
      
      desc += `The work features a ${visualElements.composition} with ${visualElements.colors.join(", ")} tones. `;
      desc += `It has ${visualElements.textures} and is ${visualElements.scale}. `;
      
      if (mainDescription) {
        desc += mainDescription;
      }
      
      if (lookAtSpoken) {
        desc += ` ${lookAtSpoken}`;
      }
      
      return desc;
    },
    es: () => {
      let desc = `"${title}". `;
      
      desc += `La obra presenta ${visualElements.composition} con tonos de ${visualElements.colors.join(", ")}. `;
      desc += `Tiene ${visualElements.textures} y es de ${visualElements.scale}. `;
      
      if (mainDescription) {
        desc += mainDescription;
      }
      
      return desc;
    },
    he: () => {
      let desc = `"${title}". `;
      
      desc += `היצירה מציגה ${visualElements.composition} עם גוונים של ${visualElements.colors.join(", ")}. `;
      desc += `יש לה ${visualElements.textures} והיא ${visualElements.scale}. `;
      
      if (mainDescription) {
        desc += mainDescription;
      }
      
      return desc;
    },
  });
  
  return templates[language]();
}

/**
 * Generate detailed description
 */
function generateDetailedDescription(
  stop: VisitPlanStop,
  visualElements: AudioDescription["visualElements"],
  spatialContext: string,
  language: Language
): string {
  const { title, contextSpoken, shortSpokenText, lookAtSpoken, arrivalSpoken } = stop;
  const mainDescription = contextSpoken || shortSpokenText || "";
  
  const templates: FullLanguageRecord<() => string> = langRecord({
    en: () => {
      let desc = spatialContext + ". ";
      
      desc += `Before you is "${title}". `;
      
      desc += `Let me describe what you would see: `;
      desc += `The composition is ${visualElements.composition}. `;
      desc += `The predominant colors are ${visualElements.colors.join(", ")}, creating a ${visualElements.colors.includes("warm") || visualElements.colors.includes("red") || visualElements.colors.includes("orange") ? "warm" : "balanced"} atmosphere. `;
      desc += `The surface shows ${visualElements.textures}. `;
      desc += `In terms of size, this is a ${visualElements.scale} piece. `;
      desc += `The lighting in this display is ${visualElements.lighting}. `;
      
      if (lookAtSpoken) {
        desc += lookAtSpoken + " ";
      }
      
      if (mainDescription) {
        desc += mainDescription + " ";
      }
      
      desc += `As you stand before this work, imagine reaching out to trace its forms with your eyes, following the artist's creative journey.`;
      
      return desc;
    },
    es: () => {
      let desc = spatialContext + ". ";
      
      desc += `Frente a ti está "${title}". `;
      
      desc += `Permíteme describir lo que verías: `;
      desc += `La composición es ${visualElements.composition}. `;
      desc += `Los colores predominantes son ${visualElements.colors.join(", ")}. `;
      desc += `La superficie muestra ${visualElements.textures}. `;
      desc += `En cuanto al tamaño, esta es una pieza de ${visualElements.scale}. `;
      
      if (mainDescription) {
        desc += mainDescription + " ";
      }
      
      return desc;
    },
    he: () => {
      let desc = spatialContext + ". ";
      
      desc += `לפניך "${title}". `;
      
      desc += `הרשו לי לתאר מה הייתם רואים: `;
      desc += `הקומפוזיציה היא ${visualElements.composition}. `;
      desc += `הצבעים הדומיננטיים הם ${visualElements.colors.join(", ")}. `;
      desc += `המשטח מציג ${visualElements.textures}. `;
      desc += `מבחינת גודל, זוהי יצירה ${visualElements.scale}. `;
      
      if (mainDescription) {
        desc += mainDescription + " ";
      }
      
      return desc;
    },
  });
  
  return templates[language]();
}

/**
 * Generate room/gallery description for spatial awareness
 */
export function generateGalleryDescription(
  sectionName: string,
  stopCount: number,
  language: Language = "en"
): string {
  const templates: FullLanguageRecord<(s: string, c: number) => string> = langRecord({
    en: (s, c) => 
      `You are now entering ${s}. This gallery contains ${c} featured works on your tour. ` +
      `Take a moment to orient yourself. The path continues ahead with artworks displayed along the walls.`,
    es: (s, c) => 
      `Ahora estás entrando en ${s}. Esta galería contiene ${c} obras destacadas en tu recorrido. ` +
      `Tómate un momento para orientarte. El camino continúa adelante con obras expuestas a lo largo de las paredes.`,
    he: (s, c) => 
      `אתה נכנס כעת ל${s}. גלריה זו מכילה ${c} יצירות מרכזיות בסיור שלך. ` +
      `קח רגע להתמצא. הדרך ממשיכה קדימה עם יצירות המוצגות לאורך הקירות.`,
  });
  
  return templates[language](sectionName, stopCount);
}

/**
 * Generate transition description between stops
 */
export function generateTransitionDescription(
  fromStop: VisitPlanStop,
  toStop: VisitPlanStop,
  walkingDirection: string,
  language: Language = "en"
): string {
  const templates: FullLanguageRecord<(dir: string, to: string) => string> = langRecord({
    en: (dir, to) => 
      `${dir}. As you walk, you'll be approaching "${to}". ` +
      `I'll describe it for you when we arrive.`,
    es: (dir, to) => 
      `${dir}. Mientras caminas, te acercarás a "${to}". ` +
      `Te lo describiré cuando lleguemos.`,
    he: (dir, to) => 
      `${dir}. בזמן שאתה הולך, תתקרב ל"${to}". ` +
      `אתאר אותה כשנגיע.`,
  });
  
  return templates[language](walkingDirection, toStop.title);
}

// =============================================================================
// PLAYBACK MODE — How description integrates with narration
// =============================================================================

export interface PlaybackSequence {
  mode: DescriptionPlaybackMode;
  segments: PlaybackSegment[];
  totalEstimatedSec: number;
}

export interface PlaybackSegment {
  type: "description" | "narration" | "transition";
  text: string;
  estimatedSec: number;
}

/**
 * Build a playback sequence combining description and narration.
 */
export function buildPlaybackSequence(
  description: string,
  narration: string,
  mode: DescriptionPlaybackMode,
  language: Language = "en",
): PlaybackSequence {
  const descWords = description.split(/\s+/).length;
  const narrWords = narration.split(/\s+/).length;
  const descSec = Math.ceil((descWords / 150) * 60);
  const narrSec = Math.ceil((narrWords / 150) * 60);

  const transitions = PLAYBACK_TRANSITIONS[language] || PLAYBACK_TRANSITIONS.en;

  if (mode === "narration_only") {
    return {
      mode,
      segments: [{ type: "narration", text: narration, estimatedSec: narrSec }],
      totalEstimatedSec: narrSec,
    };
  }

  if (mode === "description_first") {
    const transitionSeg: PlaybackSegment = {
      type: "transition",
      text: transitions.descToNarr,
      estimatedSec: 3,
    };
    return {
      mode,
      segments: [
        { type: "description", text: description, estimatedSec: descSec },
        transitionSeg,
        { type: "narration", text: narration, estimatedSec: narrSec },
      ],
      totalEstimatedSec: descSec + 3 + narrSec,
    };
  }

  // Interleaved: alternate description chunks with narration chunks
  const descSentences = splitSentences(description);
  const narrSentences = splitSentences(narration);
  const segments: PlaybackSegment[] = [];
  const maxLen = Math.max(descSentences.length, narrSentences.length);

  for (let i = 0; i < maxLen; i++) {
    if (i < descSentences.length) {
      const words = descSentences[i].split(/\s+/).length;
      segments.push({
        type: "description",
        text: descSentences[i],
        estimatedSec: Math.ceil((words / 150) * 60),
      });
    }
    if (i < narrSentences.length) {
      const words = narrSentences[i].split(/\s+/).length;
      segments.push({
        type: "narration",
        text: narrSentences[i],
        estimatedSec: Math.ceil((words / 150) * 60),
      });
    }
  }

  const totalSec = segments.reduce((s, seg) => s + seg.estimatedSec, 0);
  return { mode, segments, totalEstimatedSec: totalSec };
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+/)
    .filter((s) => s.trim().length > 0);
}

const PLAYBACK_TRANSITIONS: FullLanguageRecord<{ descToNarr: string }> = langRecord({
  en: { descToNarr: "Now, let me tell you the story behind this piece." },
  es: { descToNarr: "Ahora, déjame contarte la historia detrás de esta pieza." },
  he: { descToNarr: "עכשיו, הרשה לי לספר לך את הסיפור מאחורי היצירה." },
});

// =============================================================================
// VISION-LLM INTEGRATION — Generate descriptions from images
// =============================================================================

export interface VisionDescriptionRequest {
  imageUrl: string;
  artworkTitle: string;
  artist?: string;
  medium?: string;
  year?: string;
  museumCatalogDescription?: string;
}

export interface VisionDescriptionResult {
  source: "vision_llm" | "catalog" | "generated";
  physicalDescription: string;
  composition: string;
  keyElements: string[];
  condition: string;
  mood: string;
  fullDescription: string;
  estimatedDurationSec: number;
}

/**
 * Build a vision-LLM prompt for generating audio descriptions.
 * In production, this prompt is sent to GPT-4V or Claude Vision.
 */
export function buildVisionPrompt(req: VisionDescriptionRequest): string {
  const parts = [
    "You are an audio description specialist for visually impaired museum visitors.",
    "Generate a detailed audio description of this artwork image.",
    "",
    "Requirements:",
    "1. Start with the most important visual element",
    "2. Describe size, shape, colors, materials",
    "3. Describe composition: what's where (use spatial language: upper left, center, etc.)",
    "4. List key visual elements: figures, objects, landscape, text",
    "5. Note condition: visible details about age, restoration",
    "6. End with overall mood/feeling",
    "7. Duration when spoken: 30-60 seconds",
    "",
    `Artwork: "${req.artworkTitle}"`,
  ];

  if (req.artist) parts.push(`Artist: ${req.artist}`);
  if (req.medium) parts.push(`Medium: ${req.medium}`);
  if (req.year) parts.push(`Year: ${req.year}`);

  return parts.join("\n");
}

/**
 * Create a description from museum catalog data when no image is available.
 */
export function buildCatalogFallbackDescription(
  req: VisionDescriptionRequest,
  language: Language = "en",
): VisionDescriptionResult {
  const templates = CATALOG_TEMPLATES[language] || CATALOG_TEMPLATES.en;
  const catalog = req.museumCatalogDescription || "";

  const physicalDescription = req.medium
    ? templates.physical.replace("{title}", req.artworkTitle).replace("{medium}", req.medium)
    : templates.physicalNoMedium.replace("{title}", req.artworkTitle);

  const composition = catalog
    ? templates.catalogComposition.replace("{catalog}", catalog)
    : templates.genericComposition;

  const keyElements = catalog
    ? extractKeyElements(catalog)
    : ["primary subject", "background elements"];

  const mood = templates.genericMood;
  const condition = templates.genericCondition;

  const fullDescription = [physicalDescription, composition, mood].join(" ");
  const wordCount = fullDescription.split(/\s+/).length;
  const estimatedDurationSec = Math.ceil((wordCount / 150) * 60);

  return {
    source: catalog ? "catalog" : "generated",
    physicalDescription,
    composition,
    keyElements,
    condition,
    mood,
    fullDescription,
    estimatedDurationSec,
  };
}

function extractKeyElements(text: string): string[] {
  const elements: string[] = [];
  const patterns = [
    /portrait/i, /landscape/i, /figure/i, /woman/i, /man/i, /child/i,
    /animal/i, /flower/i, /tree/i, /building/i, /sky/i, /water/i,
    /abstract/i, /geometric/i, /scene/i, /still life/i,
  ];
  for (const p of patterns) {
    if (p.test(text)) {
      elements.push(p.source.replace(/\\/g, "").replace(/i$/, ""));
    }
  }
  return elements.length > 0 ? elements : ["primary subject"];
}

/**
 * Validate that a description covers all required elements.
 */
export function validateDescription(desc: VisionDescriptionResult): {
  valid: boolean;
  missing: string[];
  score: number;
} {
  const missing: string[] = [];
  let score = 0;
  const total = 5;

  if (desc.physicalDescription && desc.physicalDescription.length > 10) {
    score++;
  } else {
    missing.push("physical_description");
  }

  if (desc.composition && desc.composition.length > 10) {
    score++;
  } else {
    missing.push("composition");
  }

  if (desc.keyElements && desc.keyElements.length > 0) {
    score++;
  } else {
    missing.push("key_elements");
  }

  if (desc.mood && desc.mood.length > 5) {
    score++;
  } else {
    missing.push("mood");
  }

  if (desc.estimatedDurationSec >= 15 && desc.estimatedDurationSec <= 120) {
    score++;
  } else {
    missing.push("duration_range");
  }

  return { valid: missing.length === 0, missing, score: Math.round((score / total) * 100) };
}

const CATALOG_TEMPLATES: FullLanguageRecord<{
  physical: string;
  physicalNoMedium: string;
  catalogComposition: string;
  genericComposition: string;
  genericMood: string;
  genericCondition: string;
}> = langRecord({
  en: {
    physical: "Before you is \"{title}\", created in {medium}.",
    physicalNoMedium: "Before you is \"{title}\".",
    catalogComposition: "The museum describes this work as: {catalog}",
    genericComposition: "This is a significant work in the collection, displayed at eye level.",
    genericMood: "The overall feeling is one of artistic intention and craftsmanship.",
    genericCondition: "The work appears to be in good condition as displayed.",
  },
  es: {
    physical: "Ante ti está \"{title}\", creada en {medium}.",
    physicalNoMedium: "Ante ti está \"{title}\".",
    catalogComposition: "El museo describe esta obra como: {catalog}",
    genericComposition: "Esta es una obra significativa de la colección, expuesta a la altura de los ojos.",
    genericMood: "La sensación general es de intención artística y maestría.",
    genericCondition: "La obra parece estar en buen estado.",
  },
  he: {
    physical: "לפניך \"{title}\", שנוצרה ב{medium}.",
    physicalNoMedium: "לפניך \"{title}\".",
    catalogComposition: "המוזיאון מתאר יצירה זו כ: {catalog}",
    genericComposition: "זוהי יצירה משמעותית באוסף, מוצגת בגובה העיניים.",
    genericMood: "התחושה הכללית היא של כוונה אמנותית ומיומנות.",
    genericCondition: "היצירה נראית במצב טוב כפי שהיא מוצגת.",
  },
});

/**
 * Audio Descriptions Generator
 * 
 * Creates detailed, rich descriptions of visual elements for visitors
 * with visual impairments. Goes beyond simple naming to describe
 * spatial relationships, colors, textures, and artistic details.
 */

import type { Language } from "../i18n/languages";
import type { VisitPlanStop } from "@/types/tour";

/**
 * Description detail levels
 */
export type DescriptionLevel = "brief" | "standard" | "detailed";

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
  const templates: Record<Language, (section?: string, location?: string) => string> = {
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
  };
  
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
  const templates: Record<Language, (t: string, a: string | null, m: string | null) => string> = {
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
  };
  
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
  
  const templates: Record<Language, () => string> = {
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
  };
  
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
  
  const templates: Record<Language, () => string> = {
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
  };
  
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
  const templates: Record<Language, (s: string, c: number) => string> = {
    en: (s, c) => 
      `You are now entering ${s}. This gallery contains ${c} featured works on your tour. ` +
      `Take a moment to orient yourself. The path continues ahead with artworks displayed along the walls.`,
    es: (s, c) => 
      `Ahora estás entrando en ${s}. Esta galería contiene ${c} obras destacadas en tu recorrido. ` +
      `Tómate un momento para orientarte. El camino continúa adelante con obras expuestas a lo largo de las paredes.`,
    he: (s, c) => 
      `אתה נכנס כעת ל${s}. גלריה זו מכילה ${c} יצירות מרכזיות בסיור שלך. ` +
      `קח רגע להתמצא. הדרך ממשיכה קדימה עם יצירות המוצגות לאורך הקירות.`,
  };
  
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
  const templates: Record<Language, (dir: string, to: string) => string> = {
    en: (dir, to) => 
      `${dir}. As you walk, you'll be approaching "${to}". ` +
      `I'll describe it for you when we arrive.`,
    es: (dir, to) => 
      `${dir}. Mientras caminas, te acercarás a "${to}". ` +
      `Te lo describiré cuando lleguemos.`,
    he: (dir, to) => 
      `${dir}. בזמן שאתה הולך, תתקרב ל"${to}". ` +
      `אתאר אותה כשנגיע.`,
  };
  
  return templates[language](walkingDirection, toStop.title);
}

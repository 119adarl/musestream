/**
 * =============================================================================
 * TOUR SCRIPTWRITER (Stage 2 of 2)
 * =============================================================================
 * 
 * Writes guideScriptSSML for each stop in a planned tour.
 * 
 * THE SCRIPTWRITER MUST:
 * - Use SHORT SENTENCES (max 15 words per sentence)
 * - Include "Stand with me..." / "Notice this..." spatial language
 * - Include exactly 1 VIVID DETAIL per stop
 * - Include exactly 1 HUMAN CONNECTION per stop
 * - Sound like a real guide, not a textbook
 * 
 * INPUT: PlannedTour from the Planner
 * OUTPUT: Scripted stops with guideScriptSSML
 */

import type { Language } from "./i18n/languages";
import type { PlannedTour, PlannedStop } from "./tour-planner";

// =============================================================================
// TYPES
// =============================================================================

/**
 * A scripted stop with complete guide script
 */
export interface ScriptedStop extends PlannedStop {
  guideScriptSSML: string;
  guideScriptPlainText: string;
  guideScriptDurationSec: number;
}

/**
 * A complete scripted tour
 */
export interface ScriptedTour extends Omit<PlannedTour, "stops"> {
  stops: ScriptedStop[];
  openingScriptSSML: string;
  closingScriptSSML: string;
}

// =============================================================================
// SSML HELPERS
// =============================================================================

/**
 * Wrap text in SSML tags
 */
function wrapSSML(content: string): string {
  return `<speak>${content}</speak>`;
}

/**
 * Add a pause
 */
function pause(ms: number): string {
  return `<break time="${ms}ms"/>`;
}

/**
 * Add emphasis
 */
function emphasis(text: string, level: "strong" | "moderate" | "reduced" = "moderate"): string {
  return `<emphasis level="${level}">${text}</emphasis>`;
}

/**
 * Slow down speech
 */
function slow(text: string): string {
  return `<prosody rate="slow">${text}</prosody>`;
}

// =============================================================================
// SCRIPTWRITER TEMPLATES
// =============================================================================

/**
 * Spatial language phrases for embodied guiding
 */
const SPATIAL_PHRASES: Record<Language, {
  standWithMe: string[];
  noticeThis: string[];
  lookHere: string[];
  comeCloser: string[];
}> = {
  en: {
    standWithMe: [
      "Stand with me here.",
      "Come stand beside me.",
      "Let's pause here together.",
      "Join me right here.",
    ],
    noticeThis: [
      "Notice this.",
      "Look at this detail.",
      "See this?",
      "Watch this part.",
    ],
    lookHere: [
      "Look here.",
      "Right here.",
      "Focus on this.",
      "Your eyes here.",
    ],
    comeCloser: [
      "Come closer.",
      "Step in a bit.",
      "Lean in.",
      "Get close to this.",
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
};

/**
 * Get a random spatial phrase
 */
function getSpatialPhrase(
  type: "standWithMe" | "noticeThis" | "lookHere" | "comeCloser",
  language: Language
): string {
  const phrases = SPATIAL_PHRASES[language]?.[type] || SPATIAL_PHRASES.en[type];
  return phrases[Math.floor(Math.random() * phrases.length)];
}

// =============================================================================
// SCRIPT GENERATION
// =============================================================================

/**
 * Generate guide script for a single stop
 * 
 * RULES:
 * - Short sentences (max 15 words each)
 * - Include "Stand with me" or "Notice this"
 * - Exactly 1 vivid detail
 * - Exactly 1 human connection
 * - 45-90 seconds spoken (110-225 words)
 */
function generateStopScript(stop: PlannedStop, language: Language): {
  ssml: string;
  plainText: string;
  durationSec: number;
} {
  const exhibit = stop.exhibit;
  const title = exhibit.title;
  const artist = exhibit.artist;
  
  // Build script sections
  const sections: string[] = [];
  
  // 1. ARRIVAL (with spatial language)
  const standPhrase = getSpatialPhrase("standWithMe", language);
  const arrivalSentence = artist 
    ? `${standPhrase} This is "${title}" by ${artist}.`
    : `${standPhrase} This is "${title}."`;
  sections.push(arrivalSentence);
  
  // 2. VIVID DETAIL (with "notice this")
  const noticePhrase = getSpatialPhrase("noticeThis", language);
  // Keep the vivid detail short - max 15 words
  const vividDetailShort = shortenToMaxWords(stop.vividDetail, 15);
  sections.push(`${noticePhrase} ${vividDetailShort}.`);
  
  // 3. HUMAN CONNECTION
  // Keep short - max 20 words
  const humanConnectionShort = shortenToMaxWords(stop.humanConnection, 20);
  sections.push(humanConnectionShort + ".");
  
  // 4. CONTEXT (2-3 short sentences from description)
  if (exhibit.description || exhibit.shortDescription) {
    const contextSource = exhibit.shortDescription || exhibit.description || "";
    const contextSentences = contextSource
      .split(/[.!?]+/)
      .filter(s => s.trim().length > 10)
      .slice(0, 2)
      .map(s => shortenToMaxWords(s.trim(), 15));
    
    if (contextSentences.length > 0) {
      sections.push(...contextSentences.map(s => s + "."));
    }
  }
  
  // 5. PHASE-SPECIFIC CONTENT
  switch (stop.phase) {
    case "orientation":
      sections.push(language === "es" 
        ? "Empezamos bien."
        : language === "he"
        ? "התחלה טובה."
        : "We're off to a good start.");
      break;
    case "rising":
      sections.push(language === "es"
        ? "Se pone más interesante."
        : language === "he"
        ? "זה נהיה יותר מעניין."
        : "It gets more interesting.");
      break;
    case "climax":
      sections.push(language === "es"
        ? "Esta es una de las más importantes."
        : language === "he"
        ? "זו אחת החשובות."
        : "This is one of the important ones.");
      break;
    case "reflection":
      sections.push(language === "es"
        ? "Piensa en lo que significa para ti."
        : language === "he"
        ? "תחשוב מה זה אומר לך."
        : "Think about what it means to you.");
      break;
  }
  
  // 6. TRANSITION (if not last stop)
  if (stop.transitionToNext) {
    const transitionShort = shortenToMaxWords(stop.transitionToNext, 12);
    sections.push(transitionShort);
  }
  
  // Build plain text
  const plainText = sections.join(" ");
  
  // Build SSML
  const ssmlParts: string[] = [];
  
  // Add arrival with pause
  ssmlParts.push(sections[0]);
  ssmlParts.push(pause(500));
  
  // Add vivid detail with emphasis
  ssmlParts.push(emphasis(sections[1], "moderate"));
  ssmlParts.push(pause(300));
  
  // Add human connection (slower)
  ssmlParts.push(slow(sections[2]));
  ssmlParts.push(pause(400));
  
  // Add remaining sections with natural pauses
  for (let i = 3; i < sections.length; i++) {
    ssmlParts.push(sections[i]);
    if (i < sections.length - 1) {
      ssmlParts.push(pause(250));
    }
  }
  
  const ssml = wrapSSML(ssmlParts.join(" "));
  
  // Estimate duration (150 words per minute)
  const wordCount = plainText.split(/\s+/).length;
  const durationSec = Math.round((wordCount / 150) * 60);
  
  return {
    ssml,
    plainText,
    durationSec: Math.max(durationSec, 30), // Minimum 30 seconds
  };
}

/**
 * Shorten text to maximum number of words
 */
function shortenToMaxWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/);
  if (words.length <= maxWords) {
    return text.trim();
  }
  return words.slice(0, maxWords).join(" ");
}

/**
 * Generate opening script
 */
function generateOpeningScript(tour: PlannedTour): { ssml: string; plainText: string } {
  const { opening, museum, theme } = tour;
  
  const sections = [
    opening.hook,
    opening.themeIntro,
    opening.promise,
  ];
  
  const plainText = sections.join(" ");
  
  const ssmlParts = [
    emphasis(`Welcome to ${museum.name}.`, "strong"),
    pause(500),
    slow(opening.hook),
    pause(600),
    opening.themeIntro,
    pause(400),
    opening.promise,
  ];
  
  const ssml = wrapSSML(ssmlParts.join(" "));
  
  return { ssml, plainText };
}

/**
 * Generate closing script
 */
function generateClosingScript(tour: PlannedTour): { ssml: string; plainText: string } {
  const { closing } = tour;
  
  const sections = [
    closing.reflection,
    closing.presentDayConnection,
    closing.thankyou,
  ];
  
  const plainText = sections.join(" ");
  
  const ssmlParts = [
    slow(closing.reflection),
    pause(600),
    closing.presentDayConnection,
    pause(400),
    emphasis(closing.thankyou, "strong"),
  ];
  
  const ssml = wrapSSML(ssmlParts.join(" "));
  
  return { ssml, plainText };
}

// =============================================================================
// MAIN SCRIPTWRITER
// =============================================================================

/**
 * Write scripts for a planned tour
 * 
 * This is Stage 2 of tour generation:
 * - Takes a PlannedTour from the Planner
 * - Writes guideScriptSSML for each stop
 * - Follows the scriptwriter rules strictly
 */
export function writeScripts(plannedTour: PlannedTour): ScriptedTour {
  const language = plannedTour.language;
  
  console.log(`[TourScriptwriter] Writing scripts for ${plannedTour.stops.length} stops`);
  
  // Generate opening script
  const opening = generateOpeningScript(plannedTour);
  console.log(`[TourScriptwriter] Opening: ${opening.plainText.split(/\s+/).length} words`);
  
  // Generate stop scripts
  const scriptedStops: ScriptedStop[] = plannedTour.stops.map((stop, index) => {
    const script = generateStopScript(stop, language);
    
    console.log(`[TourScriptwriter] Stop ${index + 1} (${stop.exhibit.title}): ${script.durationSec}s`);
    
    return {
      ...stop,
      guideScriptSSML: script.ssml,
      guideScriptPlainText: script.plainText,
      guideScriptDurationSec: script.durationSec,
    };
  });
  
  // Generate closing script
  const closing = generateClosingScript(plannedTour);
  console.log(`[TourScriptwriter] Closing: ${closing.plainText.split(/\s+/).length} words`);
  
  // Calculate total duration
  const totalDurationSec = scriptedStops.reduce((sum, s) => sum + s.guideScriptDurationSec, 0);
  
  console.log(`[TourScriptwriter] Total script duration: ${Math.round(totalDurationSec / 60)} minutes`);
  
  return {
    ...plannedTour,
    stops: scriptedStops,
    openingScriptSSML: opening.ssml,
    closingScriptSSML: closing.ssml,
  };
}

// =============================================================================
// VALIDATION
// =============================================================================

/**
 * Validate that a script meets the requirements
 */
export interface ScriptValidation {
  isValid: boolean;
  hasSpatialLanguage: boolean;
  hasVividDetail: boolean;
  hasHumanConnection: boolean;
  shortSentences: boolean;
  issues: string[];
}

/**
 * Validate a single stop's script
 */
export function validateStopScript(script: string, language: Language): ScriptValidation {
  const issues: string[] = [];
  
  // Check for spatial language
  const spatialPatterns = language === "es"
    ? /quédate|ven|mira|nota|acércate|aquí/i
    : language === "he"
    ? /עמוד|בוא|תסתכל|שים לב|התקרב|כאן/i
    : /stand|come|look|notice|step|here/i;
  
  const hasSpatialLanguage = spatialPatterns.test(script);
  if (!hasSpatialLanguage) {
    issues.push("Missing spatial language (stand with me / notice this)");
  }
  
  // Check for vivid detail indicators
  const detailPatterns = /color|texture|hand|eye|face|light|shadow|detail|brush|surface/i;
  const hasVividDetail = detailPatterns.test(script);
  if (!hasVividDetail) {
    issues.push("Missing vivid detail");
  }
  
  // Check for human connection indicators
  const humanPatterns = /life|death|love|hope|struggle|family|person|human|someone|create|made|artist/i;
  const hasHumanConnection = humanPatterns.test(script);
  if (!hasHumanConnection) {
    issues.push("Missing human connection");
  }
  
  // Check sentence lengths
  const sentences = script.split(/[.!?]+/).filter(s => s.trim());
  const longSentences = sentences.filter(s => s.trim().split(/\s+/).length > 20);
  const shortSentences = longSentences.length === 0;
  if (!shortSentences) {
    issues.push(`${longSentences.length} sentence(s) exceed 20 words`);
  }
  
  return {
    isValid: issues.length === 0,
    hasSpatialLanguage,
    hasVividDetail,
    hasHumanConnection,
    shortSentences,
    issues,
  };
}

/**
 * Validate all scripts in a tour
 */
export function validateTourScripts(tour: ScriptedTour): {
  isValid: boolean;
  stopValidations: { stopTitle: string; validation: ScriptValidation }[];
  overallIssues: string[];
} {
  const stopValidations: { stopTitle: string; validation: ScriptValidation }[] = [];
  const overallIssues: string[] = [];
  
  for (const stop of tour.stops) {
    const validation = validateStopScript(stop.guideScriptPlainText, tour.language);
    stopValidations.push({
      stopTitle: stop.exhibit.title,
      validation,
    });
    
    if (!validation.isValid) {
      overallIssues.push(`Stop "${stop.exhibit.title}": ${validation.issues.join(", ")}`);
    }
  }
  
  const validStops = stopValidations.filter(v => v.validation.isValid).length;
  const isValid = validStops >= Math.ceil(tour.stops.length * 0.8); // 80% must pass
  
  if (!isValid) {
    overallIssues.unshift(`Only ${validStops}/${tour.stops.length} stops passed validation`);
  }
  
  return {
    isValid,
    stopValidations,
    overallIssues,
  };
}

/**
 * Script Validation — Ensures scripts meet quality requirements
 *
 * Validates:
 *   - Story-first narration (no object/gallery leads)
 *   - Natural tone (no textbook/academic patterns)
 *   - Spatial language presence
 *   - Vivid detail and human connection
 *   - Short sentences (max 15 words)
 *   - Orientation-first tour structure
 */

import type { Language } from "../i18n/languages";
import type { ScriptedTour } from "./types";
import { detectTextbookStyle, type TextbookDetection } from "./text-naturalization";

export { type TextbookDetection };

export interface ScriptValidation {
  isValid: boolean;
  isStoryFirst: boolean;
  hasSpatialLanguage: boolean;
  hasVividDetail: boolean;
  hasHumanConnection: boolean;
  shortSentences: boolean;
  /** True when no textbook/academic patterns are detected */
  isNatural: boolean;
  /** Textbook detection score (0-100, lower is better) */
  textbookScore: number;
  issues: string[];
}

/**
 * Validate story-first requirement for the first sentence.
 * Returns { isValid, reason }.
 */
export function validateStoryFirst(
  firstSentence: string,
  objectTitle: string,
  language: Language,
): { isValid: boolean; reason: string } {
  const trimmed = firstSentence.trim().toLowerCase();
  if (!trimmed) return { isValid: false, reason: "Empty script" };

  // Check if first sentence starts with or mentions the object title
  const titleLower = objectTitle.toLowerCase();
  if (titleLower.length > 3 && trimmed.startsWith(titleLower)) {
    return { isValid: false, reason: `Starts with object title "${objectTitle}"` };
  }

  // Check for gallery-number leads
  if (/^(welcome to |in )?gallery\s*\d/i.test(trimmed)) {
    return { isValid: false, reason: "Starts with gallery number" };
  }

  // Check for "This is a..." or "Before you is..." patterns
  const objectFirstPatterns = [
    /^this is (a |an |the )/i,
    /^before you (is|stands|sits)/i,
    /^here we (have|see)/i,
    /^you('re| are) (looking at|seeing)/i,
    /^what you('re| are) (looking at|seeing)/i,
  ];

  for (const pattern of objectFirstPatterns) {
    if (pattern.test(trimmed)) {
      return { isValid: false, reason: `Object-first opening: "${trimmed.slice(0, 50)}..."` };
    }
  }

  return { isValid: true, reason: "" };
}

/**
 * Validate a single stop's script
 */
export function validateStopScript(
  script: string,
  language: Language,
  objectTitle?: string
): ScriptValidation {
  const issues: string[] = [];

  // Get first sentence for story-first validation
  const sentences = script.split(/[.!?]+/).filter(s => s.trim());
  const firstSentence = sentences[0] || "";

  // CHECK: STORY-FIRST (Critical - must pass)
  const storyFirstCheck = validateStoryFirst(firstSentence, objectTitle || "", language);
  const isStoryFirst = storyFirstCheck.isValid;
  if (!isStoryFirst) {
    issues.push(`NOT STORY-FIRST: ${storyFirstCheck.reason}`);
  }

  // CHECK: NOT A TEXTBOOK (Critical — reject academic/definition style)
  const textbookCheck = detectTextbookStyle(script);
  const isNatural = !textbookCheck.isTextbook;
  if (!isNatural) {
    issues.push(
      `TEXTBOOK STYLE (score ${textbookCheck.score}): ` +
      `${textbookCheck.signals.slice(0, 3).join(", ")}` +
      (textbookCheck.signals.length > 3 ? ` (+${textbookCheck.signals.length - 3} more)` : ""),
    );
  }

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
  const humanPatterns = /life|death|love|hope|struggle|family|person|human|someone|create|made|artist|imagine|feel/i;
  const hasHumanConnection = humanPatterns.test(script);
  if (!hasHumanConnection) {
    issues.push("Missing human connection");
  }

  // CHECK: SHORT SENTENCES (max 15 words per sentence)
  const longSentences = sentences.filter(s => s.trim().split(/\s+/).length > 15);
  const shortSentences = longSentences.length === 0;
  if (!shortSentences) {
    issues.push(`${longSentences.length} sentence(s) exceed 15 words — must use short, punchy sentences`);
  }

  // Story-first AND natural tone are CRITICAL — if either fails, the script fails
  const isValid = isStoryFirst && isNatural && issues.length <= 1;

  return {
    isValid,
    isStoryFirst,
    hasSpatialLanguage,
    hasVividDetail,
    hasHumanConnection,
    shortSentences,
    isNatural,
    textbookScore: textbookCheck.score,
    issues,
  };
}

/**
 * Validate all scripts in a tour
 */
export function validateTourScripts(tour: ScriptedTour): {
  isValid: boolean;
  isStoryFirst: boolean;
  /** True when the tour has a proper orientation before the first object */
  isOrientationFirst: boolean;
  stopValidations: { stopTitle: string; validation: ScriptValidation }[];
  overallIssues: string[];
} {
  const stopValidations: { stopTitle: string; validation: ScriptValidation }[] = [];
  const overallIssues: string[] = [];
  let storyFirstCount = 0;

  // CHECK: ORIENTATION-FIRST
  let isOrientationFirst = true;

  const orientationWords = (tour.orientationPlainText || "").trim().split(/\s+/).length;
  if (!tour.orientationScriptSSML || orientationWords < 20) {
    isOrientationFirst = false;
    overallIssues.push(
      `ORIENTATION MISSING: Tour has no orientation step (${orientationWords} words found, minimum 20).  ` +
      `No tour may begin with object commentary.`,
    );
  }

  if (tour.stops.length > 0 && tour.orientationPlainText) {
    const firstTitle = tour.stops[0].exhibit.title.toLowerCase();
    const orientationLower = tour.orientationPlainText.toLowerCase();
    if (firstTitle.length > 3 && orientationLower.includes(firstTitle)) {
      isOrientationFirst = false;
      overallIssues.push(
        `ORIENTATION CONTAINS OBJECT: Orientation mentions "${tour.stops[0].exhibit.title}" — ` +
        `this is object commentary, not orientation.`,
      );
    }
  }

  for (const stop of tour.stops) {
    const validation = validateStopScript(
      stop.guideScriptPlainText,
      tour.language,
      stop.exhibit.title
    );
    stopValidations.push({
      stopTitle: stop.exhibit.title,
      validation,
    });

    if (validation.isStoryFirst) {
      storyFirstCount++;
    }

    if (!validation.isValid) {
      overallIssues.push(`Stop "${stop.exhibit.title}": ${validation.issues.join(", ")}`);
    }
  }

  const validStops = stopValidations.filter(v => v.validation.isValid).length;
  const isStoryFirst = storyFirstCount === tour.stops.length;

  if (!isStoryFirst) {
    const failedStops = stopValidations.filter(v => !v.validation.isStoryFirst);
    overallIssues.unshift(
      `STORY-FIRST VIOLATION: ${failedStops.length}/${tour.stops.length} stops start with object, not story`
    );
  }

  const isValid =
    validStops >= Math.ceil(tour.stops.length * 0.8) &&
    isStoryFirst &&
    isOrientationFirst;

  if (validStops < Math.ceil(tour.stops.length * 0.8)) {
    overallIssues.unshift(`Only ${validStops}/${tour.stops.length} stops passed validation`);
  }

  return {
    isValid,
    isStoryFirst,
    isOrientationFirst,
    stopValidations,
    overallIssues,
  };
}

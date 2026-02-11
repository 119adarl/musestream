/**
 * Content Quality — Tour quality checking, rejection, and regeneration logic.
 * Extracted from tour-content-generator.ts (ARCH-04).
 */

import type { GeneratedContent } from "./content-types";

// ============================================================================
// TOUR QUALITY CHECK
// ============================================================================
// Before delivering a tour, run TourQualityCheck to validate it meets standards.
// Rejected tours must be regenerated - do not deliver substandard tours.
// ============================================================================

/**
 * Reasons a tour can be rejected
 */
export type TourRejectionReason =
  | "too_few_stops"        // stops < 6
  | "too_many_stops"       // stops > 12
  | "narration_too_short"  // average narration < 30 seconds
  | "theme_missing"        // no unifying theme detected
  | "conflict_missing"     // no conflict in any stop
  | "human_story_missing"  // no human-centered story in any stop
  | "ending_missing"       // last stop doesn't have proper conclusion
  | "silence_missing";     // no intentional silence moment

/**
 * Result of a tour quality check
 */
export interface TourQualityResult {
  /** Whether the tour passes quality standards */
  passed: boolean;
  
  /** List of reasons the tour was rejected (empty if passed) */
  rejectionReasons: TourRejectionReason[];
  
  /** Human-readable messages explaining each rejection */
  rejectionMessages: string[];
  
  /** Quality metrics for the tour */
  metrics: {
    stopCount: number;
    averageNarrationSeconds: number;
    hasTheme: boolean;
    hasConflict: boolean;
    hasHumanStory: boolean;
    hasProperEnding: boolean;
    hasSilenceMoment: boolean;
  };
  
  /** Suggestions for improvement if rejected */
  suggestions: string[];
}

/**
 * Configuration for tour quality standards
 */
export const TOUR_QUALITY_STANDARDS = {
  minStops: 6,
  maxStops: 12,
  minAverageNarrationSeconds: 30,
  requireTheme: true,
  requireConflict: true,
  requireHumanStory: true,
  requireProperEnding: true,
  requireSilence: true,
} as const;

/**
 * Words per second for narration length estimation
 * Average speaking rate is ~2.5 words/second for clear delivery
 */
const WORDS_PER_SECOND = 2.5;

/**
 * Check if a tour's last stop has a proper ending.
 * A proper ending includes reflective language and closure.
 */
function hasProperEnding(lastStop: GeneratedContent): boolean {
  const fullScript = lastStop.fullScript.toLowerCase();
  
  // Check for reflective/concluding language
  const endingIndicators = [
    "journey", "together", "we've seen", "looking back", "reflects",
    "full circle", "connects", "brings us to", "concludes",
    "thank you", "hope you", "take with you", "remember",
    "final", "last", "end of", "to close", "as we finish",
  ];
  
  const hasReflectiveLanguage = endingIndicators.some(indicator => 
    fullScript.includes(indicator)
  );
  
  // Check that it's marked as last stop
  const isMarkedAsLast = lastStop.narrativeForeshadowing.toLowerCase().includes("conclud") ||
    lastStop.narrativeForeshadowing.toLowerCase().includes("final") ||
    lastStop.narrativeForeshadowing.toLowerCase().includes("journey") ||
    lastStop.narrativeForeshadowing.toLowerCase().includes("end");
  
  return hasReflectiveLanguage || isMarkedAsLast;
}

/**
 * Detect if a tour has a unifying theme.
 * A theme is a conceptual thread that connects multiple stops.
 */
function detectTourTheme(stops: GeneratedContent[]): { hasTheme: boolean; detectedTheme?: string } {
  if (stops.length < 3) {
    return { hasTheme: false };
  }
  
  // Look for recurring concepts across stops
  const allText = stops.map(s => 
    `${s.fullScript} ${s.transitionFromPrevious} ${s.narrativeForeshadowing}`
  ).join(" ").toLowerCase();
  
  // Theme indicators - recurring concepts that unify a tour
  const themePatterns: Array<{ pattern: RegExp; theme: string }> = [
    { pattern: /power|ruler|king|queen|emperor|throne|authority/g, theme: "Power and Authority" },
    { pattern: /faith|belief|sacred|religious|spiritual|divine/g, theme: "Faith and Spirituality" },
    { pattern: /death|mortality|tomb|memorial|afterlife|eternal/g, theme: "Mortality and Memory" },
    { pattern: /love|devotion|passion|romantic|marriage/g, theme: "Love and Devotion" },
    { pattern: /war|conflict|battle|soldier|victory|defeat/g, theme: "War and Conflict" },
    { pattern: /trade|commerce|wealth|merchant|exchange/g, theme: "Trade and Commerce" },
    { pattern: /identity|self|portrait|representation/g, theme: "Identity and Self" },
    { pattern: /nature|landscape|animal|plant|natural/g, theme: "Nature and Environment" },
    { pattern: /innovation|technology|invention|progress/g, theme: "Innovation and Progress" },
    { pattern: /rebellion|revolution|resist|protest|freedom/g, theme: "Rebellion and Freedom" },
    { pattern: /beauty|aesthetic|artistic|sublime|elegant/g, theme: "Beauty and Aesthetics" },
    { pattern: /everyday|daily|ordinary|domestic|common/g, theme: "Everyday Life" },
    { pattern: /transformation|change|evolution|became/g, theme: "Transformation" },
    { pattern: /connection|relationship|between|link|bridge/g, theme: "Connections" },
  ];
  
  // Count matches for each theme
  const themeCounts: Array<{ theme: string; count: number }> = themePatterns.map(({ pattern, theme }) => ({
    theme,
    count: (allText.match(pattern) || []).length,
  }));
  
  // Sort by count and check if top theme appears enough times
  themeCounts.sort((a, b) => b.count - a.count);
  
  const topTheme = themeCounts[0];
  const themeStrengthThreshold = Math.max(3, stops.length); // At least 3 mentions, or once per stop
  
  if (topTheme.count >= themeStrengthThreshold) {
    return { hasTheme: true, detectedTheme: topTheme.theme };
  }
  
  // Also check if narrative transitions explicitly mention themes
  const narrativeConnections = stops.map(s => s.transitionFromPrevious).join(" ").toLowerCase();
  const hasExplicitThemeLanguage = [
    "this theme", "common thread", "connects to", "building on",
    "continues the", "returns to", "same question", "another example of",
  ].some(phrase => narrativeConnections.includes(phrase));
  
  if (hasExplicitThemeLanguage) {
    return { hasTheme: true, detectedTheme: "Explicit narrative theme" };
  }
  
  return { hasTheme: false };
}

/**
 * Calculate average narration length in seconds.
 */
function calculateAverageNarrationSeconds(stops: GeneratedContent[]): number {
  if (stops.length === 0) return 0;
  
  const totalWords = stops.reduce((sum, stop) => {
    const words = stop.fullScript.split(/\s+/).filter(w => w.length > 0).length;
    return sum + words;
  }, 0);
  
  const averageWords = totalWords / stops.length;
  return averageWords / WORDS_PER_SECOND;
}

/**
 * Run a comprehensive quality check on a tour before delivery.
 * 
 * CRITICAL: Do not deliver tours that fail this check.
 * If a tour is rejected, it must be regenerated with improvements.
 * 
 * @param stops - Array of generated content for each stop
 * @param tourTitle - Optional tour title for context
 * @returns Quality check result with pass/fail and improvement suggestions
 */
export function runTourQualityCheck(
  stops: GeneratedContent[],
  tourTitle?: string
): TourQualityResult {
  const rejectionReasons: TourRejectionReason[] = [];
  const rejectionMessages: string[] = [];
  const suggestions: string[] = [];
  
  // ========== CHECK 1: Stop Count ==========
  const stopCount = stops.length;
  
  if (stopCount < TOUR_QUALITY_STANDARDS.minStops) {
    rejectionReasons.push("too_few_stops");
    rejectionMessages.push(
      `Tour has only ${stopCount} stops. Minimum required: ${TOUR_QUALITY_STANDARDS.minStops}.`
    );
    suggestions.push(
      `Add ${TOUR_QUALITY_STANDARDS.minStops - stopCount} more stops with strong objects and human stories.`
    );
  }
  
  if (stopCount > TOUR_QUALITY_STANDARDS.maxStops) {
    rejectionReasons.push("too_many_stops");
    rejectionMessages.push(
      `Tour has ${stopCount} stops. Maximum allowed: ${TOUR_QUALITY_STANDARDS.maxStops}.`
    );
    suggestions.push(
      `Remove ${stopCount - TOUR_QUALITY_STANDARDS.maxStops} weaker stops. Keep those with strongest human stories and conflicts.`
    );
  }
  
  // ========== CHECK 2: Narration Length ==========
  const averageNarrationSeconds = calculateAverageNarrationSeconds(stops);
  
  if (averageNarrationSeconds < TOUR_QUALITY_STANDARDS.minAverageNarrationSeconds) {
    rejectionReasons.push("narration_too_short");
    rejectionMessages.push(
      `Average narration is ${averageNarrationSeconds.toFixed(1)} seconds. ` +
      `Minimum required: ${TOUR_QUALITY_STANDARDS.minAverageNarrationSeconds} seconds.`
    );
    suggestions.push(
      "Expand narrations with more human stories, visual descriptions, and 'why it matters' content. " +
      "Each stop should have enough depth to create emotional connection."
    );
  }
  
  // ========== CHECK 3: Theme ==========
  const themeResult = stops.length > 0 ? detectTourTheme(stops) : { hasTheme: false };
  
  if (!themeResult.hasTheme && TOUR_QUALITY_STANDARDS.requireTheme) {
    rejectionReasons.push("theme_missing");
    rejectionMessages.push(
      "No unifying theme detected. Tours need a conceptual thread connecting stops."
    );
    suggestions.push(
      "Strengthen narrative transitions to connect stops thematically. " +
      "Consider: What question does this tour answer? What journey does the visitor take? " +
      "Add explicit 'this connects to...' language in transitions."
    );
  }
  
  // ========== CHECK 4: Conflict ==========
  const hasConflict = stops.some(stop => stop.hasConflict);
  
  if (!hasConflict && TOUR_QUALITY_STANDARDS.requireConflict) {
    rejectionReasons.push("conflict_missing");
    rejectionMessages.push(
      "No conflict found in any stop. Tours without tension are boring and fail to engage."
    );
    suggestions.push(
      "Add at least one conflict: cultural clash, moral dilemma, contested history, or unsolved mystery. " +
      "Present multiple perspectives. Acknowledge uncertainty. Make visitors think."
    );
  }
  
  // ========== CHECK 5: Human Story ==========
  const hasHumanStory = stops.some(stop => stop.hasHumanStory);
  
  if (!hasHumanStory && TOUR_QUALITY_STANDARDS.requireHumanStory) {
    rejectionReasons.push("human_story_missing");
    rejectionMessages.push(
      "No human-centered story found. Objects without people are not enough."
    );
    suggestions.push(
      "Add a human story: a maker, user, victim, believer, or rebel. " +
      "Name a specific person. Describe their experience. Make visitors feel something."
    );
  }
  
  // ========== CHECK 6: Proper Ending ==========
  const lastStop = stops.length > 0 ? stops[stops.length - 1] : null;
  const hasProperEndingResult = lastStop ? hasProperEnding(lastStop) : false;
  
  if (!hasProperEndingResult && TOUR_QUALITY_STANDARDS.requireProperEnding) {
    rejectionReasons.push("ending_missing");
    rejectionMessages.push(
      "Tour lacks a proper ending. The last stop doesn't provide closure or reflection."
    );
    suggestions.push(
      "Make the final stop reflective. Use language like 'as we finish our journey...' or " +
      "'what connects all we've seen is...'. Give visitors something to take with them."
    );
  }
  
  // ========== CHECK 7: Silence Moment ==========
  const hasSilenceMoment = stops.some(stop => stop.hasSilence);
  
  if (!hasSilenceMoment && TOUR_QUALITY_STANDARDS.requireSilence) {
    rejectionReasons.push("silence_missing");
    rejectionMessages.push(
      "No intentional silence moment found. Tours without silence feel rushed and impersonal."
    );
    suggestions.push(
      "Add at least one moment of silence: 'Let's stop talking and just look.' or " +
      "'I'm going to be quiet now. Just take it in.' Give visitors space to feel."
    );
  }
  
  // ========== BUILD RESULT ==========
  const passed = rejectionReasons.length === 0;
  
  return {
    passed,
    rejectionReasons,
    rejectionMessages,
    metrics: {
      stopCount,
      averageNarrationSeconds,
      hasTheme: themeResult.hasTheme,
      hasConflict,
      hasHumanStory,
      hasProperEnding: hasProperEndingResult,
      hasSilenceMoment,
    },
    suggestions,
  };
}

/**
 * Generate a quality report string for logging/debugging.
 */
export function formatQualityReport(result: TourQualityResult): string {
  const lines: string[] = [];
  
  lines.push("=".repeat(60));
  lines.push("TOUR QUALITY CHECK REPORT");
  lines.push("=".repeat(60));
  lines.push("");
  
  // Status
  lines.push(`STATUS: ${result.passed ? "✓ PASSED" : "✗ REJECTED"}`);
  lines.push("");
  
  // Metrics
  lines.push("METRICS:");
  lines.push(`  Stop count: ${result.metrics.stopCount} (required: 6-12)`);
  lines.push(`  Avg narration: ${result.metrics.averageNarrationSeconds.toFixed(1)}s (min: 30s)`);
  lines.push(`  Theme: ${result.metrics.hasTheme ? "✓ Present" : "✗ Missing"}`);
  lines.push(`  Conflict: ${result.metrics.hasConflict ? "✓ Present" : "✗ Missing"}`);
  lines.push(`  Human story: ${result.metrics.hasHumanStory ? "✓ Present" : "✗ Missing"}`);
  lines.push(`  Proper ending: ${result.metrics.hasProperEnding ? "✓ Present" : "✗ Missing"}`);
  lines.push(`  Silence moment: ${result.metrics.hasSilenceMoment ? "✓ Present" : "✗ Missing"}`);
  lines.push("");
  
  // Rejections
  if (result.rejectionReasons.length > 0) {
    lines.push("REJECTION REASONS:");
    result.rejectionMessages.forEach((msg, i) => {
      lines.push(`  ${i + 1}. ${msg}`);
    });
    lines.push("");
    
    lines.push("SUGGESTIONS FOR REGENERATION:");
    result.suggestions.forEach((suggestion, i) => {
      lines.push(`  ${i + 1}. ${suggestion}`);
    });
    lines.push("");
  }
  
  lines.push("=".repeat(60));
  
  return lines.join("\n");
}

/**
 * Validate and optionally regenerate a tour until it passes quality standards.
 * 
 * @param stops - Current tour stops
 * @param regenerateCallback - Function to regenerate the tour with suggestions
 * @param maxAttempts - Maximum regeneration attempts (default: 3)
 * @returns Final tour stops and quality result
 */
export async function validateAndRegenerateTour(
  stops: GeneratedContent[],
  regenerateCallback: (suggestions: string[]) => Promise<GeneratedContent[]>,
  maxAttempts: number = 3
): Promise<{ stops: GeneratedContent[]; qualityResult: TourQualityResult; attempts: number }> {
  let currentStops = stops;
  let attempts = 0;
  let qualityResult = runTourQualityCheck(currentStops);
  
  while (!qualityResult.passed && attempts < maxAttempts) {
    attempts++;
    console.warn(`Tour quality check failed (attempt ${attempts}/${maxAttempts}). Regenerating...`);
    console.warn(formatQualityReport(qualityResult));
    
    // Regenerate with suggestions
    currentStops = await regenerateCallback(qualityResult.suggestions);
    qualityResult = runTourQualityCheck(currentStops);
  }
  
  if (!qualityResult.passed) {
    console.error(`Tour failed quality check after ${maxAttempts} attempts. Delivering anyway.`);
    console.error(formatQualityReport(qualityResult));
  }
  
  return { stops: currentStops, qualityResult, attempts };
}

/**
 * Quick check if a tour would pass quality standards.
 * Use this for early validation before full generation.
 */
export function wouldTourPass(
  stopCount: number,
  hasTheme: boolean,
  hasConflict: boolean,
  hasHumanStory: boolean,
  hasProperEnding: boolean
): boolean {
  return (
    stopCount >= TOUR_QUALITY_STANDARDS.minStops &&
    stopCount <= TOUR_QUALITY_STANDARDS.maxStops &&
    hasTheme &&
    hasConflict &&
    hasHumanStory &&
    hasProperEnding
  );
}

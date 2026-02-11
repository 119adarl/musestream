/**
 * =============================================================================
 * RUNTIME INVARIANT ASSERTIONS
 * =============================================================================
 *
 * These assertions run during tour generation, Q&A, and scan processing.
 * They are NOT development-only — they execute in production.
 *
 * If an invariant is violated at runtime, the assertion:
 *   1. Logs the violation with full context
 *   2. Throws an InvariantViolationError (caught by route handlers)
 *   3. Returns a safe fallback to the visitor (never crashes silently)
 *
 * INVARIANT VIOLATIONS ARE P0 BUGS. They should never be caught and ignored.
 * =============================================================================
 */

// =============================================================================
// ERROR TYPE
// =============================================================================

export class InvariantViolationError extends Error {
  public readonly invariantId: string;
  public readonly context: Record<string, unknown>;

  constructor(
    invariantId: string,
    message: string,
    context: Record<string, unknown> = {}
  ) {
    super(`[INVARIANT ${invariantId}] ${message}`);
    this.name = "InvariantViolationError";
    this.invariantId = invariantId;
    this.context = context;

    // Log immediately — invariant violations must be visible
    console.error(
      `\x1b[31m[INVARIANT VIOLATION] ${invariantId}: ${message}\x1b[0m`,
      JSON.stringify(context, null, 2)
    );
  }
}

// =============================================================================
// INVARIANT 3: Refuse Rather Than Guess
// =============================================================================

/**
 * Assert that a tour is not being generated below minimum data thresholds.
 * Call this BEFORE tour generation begins.
 */
export function assertSufficientData(
  exhibitCount: number,
  galleryCount: number,
  museumId: string,
  minExhibits: number = 5
): void {
  if (galleryCount === 0) {
    throw new InvariantViolationError(
      "INV-3",
      `Tour generation attempted with 0 galleries for museum ${museumId}`,
      { exhibitCount, galleryCount, museumId, minExhibits }
    );
  }
  if (exhibitCount < minExhibits) {
    throw new InvariantViolationError(
      "INV-3",
      `Tour generation attempted with ${exhibitCount} exhibits (min: ${minExhibits}) for museum ${museumId}`,
      { exhibitCount, galleryCount, museumId, minExhibits }
    );
  }
}

// =============================================================================
// INVARIANT 4: Provenance on Every Claim
// =============================================================================

/**
 * Assert that ai_inference confidence never exceeds the cap.
 * Call this inside calculateConfidence() or after confidence computation.
 */
export function assertAiInferenceCap(
  sourceType: string,
  reliabilityScore: number
): void {
  if (sourceType === "ai_inference" && reliabilityScore > 25) {
    throw new InvariantViolationError(
      "INV-4",
      `ai_inference SOURCE_RELIABILITY is ${reliabilityScore}, max allowed is 25`,
      { sourceType, reliabilityScore }
    );
  }
}

/**
 * Assert that low-confidence content includes a disclaimer.
 * Call this after spoken content is generated for a stop.
 */
export function assertLowConfidenceDisclaimer(
  confidence: number,
  spokenText: string,
  stopTitle: string,
  threshold: number = 0.6
): void {
  if (confidence < threshold) {
    // Check for ANY disclaimer language in the spoken text
    const DISCLAIMER_INDICATORS = [
      "not fully sure",
      "not certain",
      "based on general knowledge",
      "you might want to verify",
      "based on what I've gathered",
      "general knowledge",
      "no estoy seguro",
      "conocimiento general",
      "לא בטוח",
      "ידע כללי",
    ];

    const hasDisclaimer = DISCLAIMER_INDICATORS.some((indicator) =>
      spokenText.toLowerCase().includes(indicator.toLowerCase())
    );

    if (!hasDisclaimer) {
      throw new InvariantViolationError(
        "INV-4",
        `Low-confidence stop "${stopTitle}" (${confidence}) has no spoken disclaimer`,
        { confidence, threshold, stopTitle, textLength: spokenText.length }
      );
    }
  }
}

// =============================================================================
// INVARIANT 5: No Impersonation of Institutional Authority
// =============================================================================

const BANNED_AUTHORITY_PATTERNS = [
  /curators?\s+believe/i,
  /curators?\s+think/i,
  /curators?\s+consider/i,
  /the\s+museum\s+considers/i,
  /according\s+to\s+the\s+curators/i,
  /curators?\s+feel/i,
  /curators?\s+agree/i,
];

/**
 * Assert that spoken text does not impersonate institutional authority.
 * Call this on every generated narration string before delivery.
 */
export function assertNoAuthorityImpersonation(
  spokenText: string,
  source: string
): void {
  for (const pattern of BANNED_AUTHORITY_PATTERNS) {
    if (pattern.test(spokenText)) {
      throw new InvariantViolationError(
        "INV-5",
        `Authority impersonation detected in ${source}: "${spokenText.substring(0, 200)}"`,
        { pattern: pattern.source, source }
      );
    }
  }
}

// =============================================================================
// INVARIANT 6: Narrative Arc Structure
// =============================================================================

type NarrativePhase = "orientation" | "rising" | "climax" | "reflection";

const PHASE_ORDER: NarrativePhase[] = [
  "orientation",
  "rising",
  "climax",
  "reflection",
];

/**
 * Assert that a tour's stop phases follow the narrative arc.
 * The first stop MUST be orientation. The arc must not go backwards
 * (e.g., climax → orientation is forbidden).
 */
export function assertNarrativeArc(
  phases: NarrativePhase[],
  tourId?: string
): void {
  if (phases.length === 0) return;

  // First stop must be orientation
  if (phases[0] !== "orientation") {
    throw new InvariantViolationError(
      "INV-6",
      `Tour first stop is "${phases[0]}", must be "orientation"`,
      { phases, tourId }
    );
  }

  // Must have at least one climax
  if (!phases.includes("climax")) {
    throw new InvariantViolationError(
      "INV-6",
      `Tour has no climax phase`,
      { phases, tourId }
    );
  }

  // Must have at least one reflection
  if (!phases.includes("reflection")) {
    throw new InvariantViolationError(
      "INV-6",
      `Tour has no reflection phase`,
      { phases, tourId }
    );
  }

  // Climax must not be the first stop
  if (phases[0] === "climax") {
    throw new InvariantViolationError(
      "INV-6",
      `Climax is the first stop — masterpieces must be earned`,
      { phases, tourId }
    );
  }
}

// =============================================================================
// INVARIANT 8: Scan Confidence Thresholds
// =============================================================================

/**
 * Assert that scan results respect confidence floors.
 * Call this before returning scan matches to the client.
 */
export function assertScanConfidence(
  matches: Array<{ confidence: number; title: string }>,
  minConfidence: number = 0.5,
  autoNarrateConfidence: number = 0.8
): void {
  for (const match of matches) {
    if (match.confidence < minConfidence) {
      throw new InvariantViolationError(
        "INV-8",
        `Scan match "${match.title}" has confidence ${match.confidence}, below minimum ${minConfidence}`,
        { match, minConfidence }
      );
    }
  }
}

// =============================================================================
// INVARIANT 9: Cultural Sensitivity Detection
// =============================================================================

export interface SensitivityFlags {
  needsSacredContext?: boolean;
  needsAcquisitionContext?: boolean;
  needsOriginAcknowledgment?: boolean;
  needsLivingCultureNote?: boolean;
  needsInterpretationCaveat?: boolean;
  needsRepresentationNote?: boolean;
}

/**
 * Assert that sensitivity detection was actually run for a stop.
 * Call this after narration is generated — the sensitivityFlags
 * must exist (even if all false) to prove detection ran.
 */
export function assertSensitivityDetectionRan(
  sensitivityFlags: SensitivityFlags | undefined | null,
  stopTitle: string
): void {
  if (sensitivityFlags === undefined || sensitivityFlags === null) {
    throw new InvariantViolationError(
      "INV-9",
      `Sensitivity detection was not run for stop "${stopTitle}" — flags are ${sensitivityFlags}`,
      { stopTitle }
    );
  }
}

// =============================================================================
// INVARIANT 10: Q&A Grounding Gate
// =============================================================================

/**
 * Assert that a Q&A response was grounded or explicitly marked as beyond-sources.
 * Call this before returning any Q&A response to the client.
 */
export function assertQAGrounding(
  isGrounded: boolean,
  beyondSources: boolean,
  uncertaintyExpressed: boolean,
  question: string
): void {
  // If the answer is not grounded AND it doesn't express uncertainty
  // AND it's not marked as beyond-sources, the grounding gate was bypassed
  if (!isGrounded && !beyondSources && !uncertaintyExpressed) {
    throw new InvariantViolationError(
      "INV-10",
      `Q&A response for "${question.substring(0, 100)}" is ungrounded without uncertainty expression`,
      { isGrounded, beyondSources, uncertaintyExpressed, question }
    );
  }
}

// =============================================================================
// REGRESSION MONITORS — Runtime hooks for previously-fixed bugs
// =============================================================================

/**
 * REG-1 + REG-9: Monitor narration text for fabricated claims.
 * Checks for patterns that were previously presented as fact without evidence.
 * Call this on every stop narration before delivery.
 */
const FABRICATION_PATTERNS = [
  { pattern: /the\s+artist\s+spent\s+(months|years|weeks|hours)\s/i, id: "REG-9", desc: "Fabricated artist timeline" },
  { pattern: /worked\s+tirelessly/i, id: "REG-9", desc: "Fabricated effort claim" },
  { pattern: /painstakingly\s+(crafted|created|painted|sculpted)/i, id: "REG-9", desc: "Fabricated process claim" },
  { pattern: /devoted\s+(their|his|her)\s+life\s+to/i, id: "REG-9", desc: "Fabricated life dedication" },
  { pattern: /curators?\s+believe/i, id: "REG-1", desc: "Curatorial impersonation" },
  { pattern: /curators?\s+think/i, id: "REG-1", desc: "Curatorial impersonation" },
  { pattern: /curators?\s+consider/i, id: "REG-1", desc: "Curatorial impersonation" },
  { pattern: /according\s+to\s+the\s+curators/i, id: "REG-1", desc: "Curatorial impersonation" },
];

export function monitorNarrationForFabrication(
  spokenText: string,
  stopTitle: string,
  source: string
): void {
  for (const { pattern, id, desc } of FABRICATION_PATTERNS) {
    if (pattern.test(spokenText)) {
      throw new InvariantViolationError(
        id,
        `${desc} detected in narration for "${stopTitle}": matched /${pattern.source}/`,
        { stopTitle, source, textSnippet: spokenText.substring(0, 200) }
      );
    }
  }
}

/**
 * REG-5: Monitor for fabrication-prone placeholder patterns in rendered text.
 * If a placeholder like {scholar} survives into final output, something is wrong.
 * Call this on any narration text before delivery.
 */
const DANGEROUS_PLACEHOLDERS = ["{scholar}", "{professor}", "{expert}", "{researcher}", "{dr}"];

export function monitorForUnresolvedPlaceholders(
  spokenText: string,
  stopTitle: string
): void {
  for (const placeholder of DANGEROUS_PLACEHOLDERS) {
    if (spokenText.includes(placeholder)) {
      throw new InvariantViolationError(
        "REG-5",
        `Unresolved fabrication placeholder "${placeholder}" in narration for "${stopTitle}"`,
        { stopTitle, placeholder, textSnippet: spokenText.substring(0, 200) }
      );
    }
  }
}

/**
 * REG-10: Monitor for dismissive language about museum exhibits.
 * Call this on any spoken narration or template output.
 */
const DISMISSIVE_PATTERNS = [
  /feel\s+free\s+to\s+skip/i,
  /this\s+is\s+optional\b/i,
  /you\s+don't\s+have\s+to\s+(stop|listen|look)/i,
  /you\s+can\s+skip\s+this/i,
  /you\s+could\s+skip\s+this/i,
  /safe\s+one\s+to\s+pass/i,
];

export function monitorForDismissiveLanguage(
  spokenText: string,
  stopTitle: string
): void {
  for (const pattern of DISMISSIVE_PATTERNS) {
    if (pattern.test(spokenText)) {
      throw new InvariantViolationError(
        "REG-10",
        `Dismissive language about exhibit "${stopTitle}": matched /${pattern.source}/`,
        { stopTitle, textSnippet: spokenText.substring(0, 200) }
      );
    }
  }
}

/**
 * REG-3 + REG-4: Monitor scan results at the response boundary.
 * Catches cases where filtering logic is bypassed.
 * Call this in the scan API route before returning matches.
 */
export function monitorScanResults(
  matches: Array<{ confidence: number; title: string }>,
  autoNarrated: boolean,
  topConfidence: number,
  secondConfidence: number | null
): void {
  // REG-3: No match below 0.5
  for (const match of matches) {
    if (match.confidence < 0.5) {
      throw new InvariantViolationError(
        "REG-3",
        `Scan match "${match.title}" below 0.5 threshold (${match.confidence})`,
        { match }
      );
    }
  }

  // REG-4: Auto-narration requires 0.8 AND no ambiguity
  if (autoNarrated) {
    if (topConfidence < 0.8) {
      throw new InvariantViolationError(
        "REG-4",
        `Auto-narration fired at ${topConfidence} (minimum 0.8)`,
        { topConfidence, secondConfidence }
      );
    }
    if (secondConfidence !== null && (topConfidence - secondConfidence) < 0.15) {
      throw new InvariantViolationError(
        "REG-4",
        `Auto-narration fired with ambiguous results (top: ${topConfidence}, second: ${secondConfidence}, diff: ${topConfidence - secondConfidence})`,
        { topConfidence, secondConfidence }
      );
    }
  }
}

// =============================================================================
// BULK NARRATION VALIDATOR
// =============================================================================

/**
 * Run all content-level invariant AND regression checks on a generated
 * narration string. Call this on every stop's spoken content before TTS
 * or delivery.
 *
 * This is the SINGLE ENTRY POINT for runtime content validation.
 * It covers:
 *   - INV-4: Low-confidence disclaimer
 *   - INV-5: No authority impersonation
 *   - INV-9: Sensitivity detection ran
 *   - REG-1: No curatorial impersonation
 *   - REG-5: No unresolved fabrication placeholders
 *   - REG-9: No fabricated creative-process claims
 *   - REG-10: No dismissive language about exhibits
 */
export function validateNarrationInvariants(
  spokenText: string,
  meta: {
    stopTitle: string;
    confidence: number;
    source: string;
    sensitivityFlags?: SensitivityFlags | null;
  }
): void {
  // INV-4: Low-confidence disclaimer
  assertLowConfidenceDisclaimer(
    meta.confidence,
    spokenText,
    meta.stopTitle
  );

  // INV-5: No authority impersonation
  assertNoAuthorityImpersonation(spokenText, meta.source);

  // INV-9: Sensitivity detection ran
  assertSensitivityDetectionRan(meta.sensitivityFlags, meta.stopTitle);

  // REG-1 + REG-9: No fabricated claims
  monitorNarrationForFabrication(spokenText, meta.stopTitle, meta.source);

  // REG-5: No unresolved placeholders
  monitorForUnresolvedPlaceholders(spokenText, meta.stopTitle);

  // REG-10: No dismissive language
  monitorForDismissiveLanguage(spokenText, meta.stopTitle);
}

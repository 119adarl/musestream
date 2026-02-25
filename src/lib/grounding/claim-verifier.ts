/**
 * =============================================================================
 * CLAIM EXTRACTION & VERIFICATION
 * =============================================================================
 *
 * After the scriptwriter generates a stop script, this module:
 *   1. Parses the script into individual claims (factual assertions)
 *   2. Cross-checks each claim against the artwork fact registry
 *   3. Tags each claim: VERIFIED / INFERRED / UNGROUNDED
 *   4. REJECTS any script with >2 UNGROUNDED factual claims
 *
 * Opinions, emotional language, and visual observations are exempt.
 */

import {
  lookupFactByTitle,
  verifyClaimAgainstFacts,
  type ArtworkFactSheet,
} from "./artwork-facts";

// =============================================================================
// TYPES
// =============================================================================

export type ClaimStatus = "verified" | "inferred" | "ungrounded";

export type ClaimCategory =
  | "factual"
  | "opinion"
  | "observation"
  | "emotional"
  | "provenance_claim"
  | "quote_claim"
  | "relationship_claim"
  | "exhibition_claim"
  | "interpretation_claim"
  | "narrative_claim";

export type ConfidenceLevel = "certain" | "likely" | "uncertain";

export interface ExtractedClaim {
  /** The claim text as found in the script */
  text: string;
  /** The category of the claim */
  category: ClaimCategory;
  /** Verification status */
  status: ClaimStatus;
  /** Which fact registry field matched (if any) */
  matchedField?: string;
  /** The registry value that matched (if any) */
  matchedValue?: string;
  /** Source of verification (e.g., "AIC Collection API, object #27992") */
  source?: string;
  /** Confidence level */
  confidence?: ConfidenceLevel;
  /** Suggested hedging language if uncertain */
  suggestedHedge?: string;
}

export interface VerificationResult {
  /** All extracted claims */
  claims: ExtractedClaim[];
  /** Count of claims by status */
  verified: number;
  inferred: number;
  ungrounded: number;
  /** Count of exempt claims (opinions/observations/emotional) */
  exempt: number;
  /** Overall fact confidence score (0-1) */
  factConfidence: number;
  /** List of sources used */
  factSources: string[];
  /** List of ungrounded claim texts */
  ungroundedClaims: string[];
  /** Whether the script passes the verification threshold */
  passes: boolean;
  /** Rejection reason if fails */
  rejectionReason?: string;
}

// =============================================================================
// CLAIM EXTRACTION
// =============================================================================

/**
 * Patterns that indicate a factual claim (dates, attributions, provenances).
 * These are the claims that MUST be verified.
 */
const FACTUAL_CLAIM_PATTERNS = [
  // Date claims: "in 1889", "painted in 1654", "created between 1884 and 1886"
  /\b(?:in|around|circa|c\.|from|between|painted|created|made|completed|begun|finished)\s+\d{3,4}/i,
  // Attribution: "by Rembrandt", "painted by", "created by", "the work of"
  /\b(?:by|painted by|created by|sculpted by|made by|the work of|attributed to)\s+[A-Z][a-zéèêëàâ]+/,
  // Birth/death: "born in", "died in", "lived from"
  /\b(?:born|died|lived|active)\s+(?:in|from|around|circa)\s+\d{3,4}/i,
  // Medium claims: "oil on canvas", "carved in marble", "bronze cast"
  /\b(?:oil on|painted in|carved in|cast in|sculpted in|made of|medium is|watercolor on)\b/i,
  // Dimension claims: "measures", "stands X feet", "X cm tall"
  /\b(?:measures|stands|is\s+\d+\s*(?:cm|feet|inches|meters)|dimensions)\b/i,
  // Location: "hangs in gallery", "displayed in", "housed in"
  /\b(?:hangs in|displayed in|housed in|located in|found in gallery)\b/i,
  // Provenance: "commissioned by", "donated by", "acquired in"
  /\b(?:commissioned by|donated by|acquired|purchased|bequeathed|gifted)\b/i,
  // Nationality/origin: "French painter", "Dutch master", "Italian sculptor"
  /\b(?:French|Dutch|Italian|Spanish|German|English|American|Japanese|Chinese)\s+(?:painter|artist|sculptor|master|craftsman)\b/,
];

/**
 * Patterns that indicate opinion or emotional language (EXEMPT from verification).
 */
const EXEMPT_PATTERNS = [
  // Hedged language (already safe)
  /\b(?:perhaps|maybe|some believe|scholars suggest|it's thought|one interpretation|possibly|arguably)\b/i,
  // Opinion markers
  /\b(?:I think|I believe|in my view|to me|what strikes me|what I love|my favorite)\b/i,
  // Emotional language
  /\b(?:beautiful|stunning|breathtaking|haunting|moving|powerful|extraordinary|remarkable|incredible)\b/i,
  // Observation prompts
  /\b(?:notice how|look at|see how|observe|can you see|look closely|step back)\b/i,
  // Rhetorical questions
  /\?\s*$/,
  // Guide voice cues
  /\b(?:let me|come with me|follow me|stand here|imagine|picture this)\b/i,
];

// =============================================================================
// EXPANDED CLAIM CATEGORY PATTERNS
// =============================================================================

const PROVENANCE_CLAIM_PATTERNS = [
  /\b(?:owned by|belonged to|in the collection of|acquired from|purchased from|came from|originated in)\b/i,
  /\b(?:donated by|bequeathed by|gifted by|transferred from|looted from)\b/i,
];

const QUOTE_CLAIM_PATTERNS = [
  /\b(?:the artist|he|she)\s+(?:once\s+)?(?:said|wrote|remarked|stated|declared|described|called)\b/i,
  /\b(?:in (?:his|her|their) (?:own )?words)\b/i,
  /[""\u201c\u201d][^""\u201c\u201d]{10,}[""\u201c\u201d]/,
  /\b(?:is said to have|reportedly said|famously said|once remarked)\b/i,
];

const RELATIONSHIP_CLAIM_PATTERNS = [
  /\b(?:influenced|inspired|studied under|was a student of|taught|mentored)\b/i,
  /\b(?:worked alongside|collaborated with|was a contemporary of)\b/i,
  /\b(?:this (?:work|piece) (?:influenced|inspired|led to))\b/i,
  /\b(?:can be seen in|echoes of|borrows from|pays homage)\b/i,
];

const EXHIBITION_CLAIM_PATTERNS = [
  /\b(?:first (?:shown|exhibited|displayed) at|debuted at|premiered at)\b/i,
  /\b(?:traveled to|toured|was exhibited at|on loan to)\b/i,
  /\b(?:shown at the .+\d{4})\b/i,
];

const INTERPRETATION_CLAIM_PATTERNS = [
  /\b(?:scholars believe|the consensus is|widely (?:interpreted|understood|regarded))\b/i,
  /\b(?:art historians (?:argue|suggest|note)|according to (?:scholars|experts))\b/i,
  /\b(?:is considered|is thought to|is seen as|is read as)\b/i,
];

const NARRATIVE_CLAIM_PATTERNS = [
  /\b(?:at (?:this|that) time in history|during (?:this|the) period)\b/i,
  /\b(?:the (?:culture|society|world) was|in .+ century (?:europe|america|asia))\b/i,
  /\b(?:the political climate|the social context|historically)\b/i,
];

/**
 * Hedging suggestions for each expanded category.
 */
const CATEGORY_HEDGES: Record<string, string> = {
  provenance_claim: "The museum's records indicate that",
  quote_claim: "The artist is said to have remarked",
  relationship_claim: "Some art historians see a connection between",
  exhibition_claim: "According to available records,",
  interpretation_claim: "One widely discussed interpretation suggests that",
  narrative_claim: "During this period, it's generally understood that",
};

/**
 * Extract individual claims from a script.
 * Splits by sentence and classifies each.
 */
export function extractClaims(scriptText: string): ExtractedClaim[] {
  const sentences = splitIntoSentences(scriptText);
  const claims: ExtractedClaim[] = [];

  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (trimmed.length < 10) continue;

    const category = classifySentence(trimmed);
    claims.push({
      text: trimmed,
      category,
      status: "ungrounded", // default; will be updated during verification
    });
  }

  return claims;
}

/**
 * Split text into sentences, handling abbreviations and SSML.
 */
function splitIntoSentences(text: string): string[] {
  // Strip SSML tags
  const clean = text.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

  // Split on sentence boundaries
  const raw = clean.split(/(?<=[.!?])\s+/);

  // Rejoin fragments that look like abbreviations
  const sentences: string[] = [];
  let buffer = "";

  for (const fragment of raw) {
    buffer += (buffer ? " " : "") + fragment;
    if (/[.!?]$/.test(fragment) && fragment.length > 5) {
      sentences.push(buffer);
      buffer = "";
    }
  }
  if (buffer.trim()) sentences.push(buffer.trim());

  return sentences;
}

/**
 * Classify a sentence into one of the expanded claim categories.
 */
function classifySentence(sentence: string): ClaimCategory {
  for (const pattern of EXEMPT_PATTERNS) {
    if (pattern.test(sentence)) {
      if (/\b(?:beautiful|stunning|breathtaking|haunting|moving|powerful)\b/i.test(sentence)) {
        return "emotional";
      }
      if (/\b(?:notice|look|observe|see how|step back)\b/i.test(sentence)) {
        return "observation";
      }
      return "opinion";
    }
  }

  for (const p of QUOTE_CLAIM_PATTERNS) if (p.test(sentence)) return "quote_claim";
  for (const p of RELATIONSHIP_CLAIM_PATTERNS) if (p.test(sentence)) return "relationship_claim";
  for (const p of PROVENANCE_CLAIM_PATTERNS) if (p.test(sentence)) return "provenance_claim";
  for (const p of EXHIBITION_CLAIM_PATTERNS) if (p.test(sentence)) return "exhibition_claim";
  for (const p of INTERPRETATION_CLAIM_PATTERNS) if (p.test(sentence)) return "interpretation_claim";
  for (const p of NARRATIVE_CLAIM_PATTERNS) if (p.test(sentence)) return "narrative_claim";
  for (const pattern of FACTUAL_CLAIM_PATTERNS) if (pattern.test(sentence)) return "factual";

  if (/\b\d{3,4}\b/.test(sentence)) return "factual";

  return "observation";
}

/**
 * Categories that require factual verification (not exempt).
 */
const VERIFIABLE_CATEGORIES: Set<ClaimCategory> = new Set([
  "factual",
  "provenance_claim",
  "quote_claim",
  "relationship_claim",
  "exhibition_claim",
  "interpretation_claim",
  "narrative_claim",
]);

// =============================================================================
// VERIFICATION
// =============================================================================

const MAX_UNGROUNDED_FACTUAL_CLAIMS = 2;

/**
 * Verify all claims in a script against the artwork fact registry.
 *
 * @param scriptText - The plain-text narration script
 * @param museumId - The museum ID for fact lookup
 * @param artworkTitle - The artwork title for fact lookup
 * @returns VerificationResult with claim-level detail and overall pass/fail
 */
export function verifyScript(
  scriptText: string,
  museumId: string,
  artworkTitle: string,
): VerificationResult {
  const claims = extractClaims(scriptText);
  const factSheet = lookupFactByTitle(museumId, artworkTitle);

  let verified = 0;
  let inferred = 0;
  let ungrounded = 0;
  let exempt = 0;
  const factSources: string[] = [];
  const ungroundedClaims: string[] = [];

  for (const claim of claims) {
    if (!VERIFIABLE_CATEGORIES.has(claim.category)) {
      exempt++;
      claim.status = "verified";
      claim.confidence = "certain";
      continue;
    }

    if (!factSheet) {
      claim.status = "ungrounded";
      claim.confidence = "uncertain";
      claim.suggestedHedge = CATEGORY_HEDGES[claim.category] ?? "Based on general knowledge,";
      ungrounded++;
      ungroundedClaims.push(claim.text);
      continue;
    }

    // Quote claims: MUST trace to curatorial description or be hedged
    if (claim.category === "quote_claim") {
      const hasQuoteInDescription = factSheet.curatorialDescription &&
        quoteAppearsInSource(claim.text, factSheet.curatorialDescription);
      if (hasQuoteInDescription) {
        claim.status = "verified";
        claim.matchedField = "curatorialDescription";
        claim.source = buildSourceLabel(factSheet);
        claim.confidence = "certain";
        verified++;
      } else {
        claim.status = "ungrounded";
        claim.confidence = "uncertain";
        claim.suggestedHedge = "The artist is said to have remarked";
        ungrounded++;
        ungroundedClaims.push(claim.text);
      }
      continue;
    }

    // Provenance claims: only from museum's provenance field
    if (claim.category === "provenance_claim") {
      const match = verifyClaimAgainstFacts(museumId, artworkTitle, claim.text);
      if (match) {
        claim.status = "verified";
        claim.matchedField = match.field;
        claim.matchedValue = match.registryValue;
        claim.source = buildSourceLabel(factSheet);
        claim.confidence = "certain";
        verified++;
      } else {
        claim.status = "inferred";
        claim.confidence = "uncertain";
        claim.suggestedHedge = "The museum's records indicate that";
        inferred++;
      }
      continue;
    }

    // Relationship claims: must be traceable; otherwise hedge
    if (claim.category === "relationship_claim") {
      const match = verifyClaimAgainstFacts(museumId, artworkTitle, claim.text);
      if (match) {
        claim.status = "verified";
        claim.matchedField = match.field;
        claim.matchedValue = match.registryValue;
        claim.source = buildSourceLabel(factSheet);
        claim.confidence = "likely";
        verified++;
      } else {
        claim.status = "inferred";
        claim.confidence = "uncertain";
        claim.suggestedHedge = "Some art historians see a connection between";
        inferred++;
      }
      continue;
    }

    // All other verifiable categories
    const match = verifyClaimAgainstFacts(museumId, artworkTitle, claim.text);

    if (match) {
      if (match.match === "exact") {
        claim.status = "verified";
        claim.matchedField = match.field;
        claim.matchedValue = match.registryValue;
        claim.source = buildSourceLabel(factSheet);
        claim.confidence = "certain";
        verified++;
        if (!factSources.includes(match.field)) {
          factSources.push(match.field);
        }
      } else {
        claim.status = "inferred";
        claim.matchedField = match.field;
        claim.matchedValue = match.registryValue;
        claim.source = buildSourceLabel(factSheet);
        claim.confidence = "likely";
        inferred++;
      }
    } else {
      claim.status = "ungrounded";
      claim.confidence = "uncertain";
      claim.suggestedHedge = CATEGORY_HEDGES[claim.category] ?? "Based on general knowledge,";
      ungrounded++;
      ungroundedClaims.push(claim.text);
    }
  }

  // Add fact sheet source info
  if (factSheet?.sourceUrl) {
    factSources.push(factSheet.sourceUrl);
  }
  if (factSheet?.provenance) {
    factSources.push(factSheet.provenance);
  }

  // Compute overall confidence
  const totalFactual = verified + inferred + ungrounded;
  const factConfidence = totalFactual > 0
    ? Math.round(((verified + inferred * 0.5) / totalFactual) * 100) / 100
    : factSheet ? 0.5 : 0;

  const passes = ungrounded <= MAX_UNGROUNDED_FACTUAL_CLAIMS;

  return {
    claims,
    verified,
    inferred,
    ungrounded,
    exempt,
    factConfidence,
    factSources,
    ungroundedClaims,
    passes,
    rejectionReason: passes
      ? undefined
      : `Script has ${ungrounded} ungrounded factual claims (max ${MAX_UNGROUNDED_FACTUAL_CLAIMS}). ` +
        `Ungrounded: ${ungroundedClaims.slice(0, 3).map((c) => `"${c.slice(0, 60)}..."`).join(", ")}`,
  };
}

// =============================================================================
// BATCH VERIFICATION
// =============================================================================

/**
 * Result of verifying an entire tour's scripts.
 */
export interface TourVerificationResult {
  /** Per-stop verification results */
  stopResults: Array<{
    stopIndex: number;
    artworkTitle: string;
    verification: VerificationResult;
  }>;
  /** Overall tour fact confidence (average across stops) */
  tourFactConfidence: number;
  /** Total ungrounded claims across the tour */
  totalUngrounded: number;
  /** Whether the tour passes overall (all stops pass) */
  passes: boolean;
  /** Stop indices that failed verification */
  failedStops: number[];
}

/**
 * Verify all stops in a tour.
 */
export function verifyTourScripts(
  stops: Array<{
    scriptText: string;
    artworkTitle: string;
  }>,
  museumId: string,
): TourVerificationResult {
  const stopResults: TourVerificationResult["stopResults"] = [];
  let totalConfidence = 0;
  let totalUngrounded = 0;
  const failedStops: number[] = [];

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const verification = verifyScript(
      stop.scriptText,
      museumId,
      stop.artworkTitle,
    );

    stopResults.push({
      stopIndex: i,
      artworkTitle: stop.artworkTitle,
      verification,
    });

    totalConfidence += verification.factConfidence;
    totalUngrounded += verification.ungrounded;

    if (!verification.passes) {
      failedStops.push(i);
    }
  }

  return {
    stopResults,
    tourFactConfidence: stops.length > 0
      ? Math.round((totalConfidence / stops.length) * 100) / 100
      : 0,
    totalUngrounded,
    passes: failedStops.length === 0,
    failedStops,
  };
}

// =============================================================================
// SPOKEN CAVEAT GENERATION
// =============================================================================

// =============================================================================
// HELPERS
// =============================================================================

function quoteAppearsInSource(claimText: string, description: string): boolean {
  const quoteMatch = claimText.match(/[""\u201c\u201d]([^""\u201c\u201d]{10,})[""\u201c\u201d]/);
  if (quoteMatch) {
    const quoteText = quoteMatch[1].replace(/[.,;!?]+$/, "").trim().toLowerCase();
    return description.toLowerCase().includes(quoteText);
  }
  const fragments = claimText
    .replace(/.*(?:said|wrote|remarked|stated|declared|described|called)\s*/i, "")
    .split(/[.,;!?]/)
    .filter((f) => f.trim().length > 10);
  return fragments.some((f) => description.toLowerCase().includes(f.trim().toLowerCase()));
}

function buildSourceLabel(factSheet: ArtworkFactSheet): string {
  const parts: string[] = [];
  if (factSheet.sourceUrl) parts.push(factSheet.sourceUrl);
  else parts.push(`${factSheet.museumId} collection record`);
  parts.push(`object: ${factSheet.artworkId}`);
  parts.push(`last verified: ${factSheet.lastVerifiedAt.split("T")[0]}`);
  return parts.join(", ");
}

/**
 * Generate a spoken caveat for a low-confidence stop.
 * This caveat is prepended to the narration when factConfidence < 0.5.
 */
export function generateLowConfidenceCaveat(
  factConfidence: number,
  language: string = "en",
): string | undefined {
  if (factConfidence >= 0.5) return undefined;

  const caveats: Record<string, string[]> = {
    en: [
      "I should mention — I'm less certain about some details here. The museum's own labels will have the most accurate information.",
      "A quick note — some of what I'll share here is based on general knowledge rather than the museum's own records. Check the label for the full story.",
      "Fair warning — my information on this piece isn't as solid as I'd like. The museum's placard will be your best source.",
    ],
    es: [
      "Debo mencionar que no estoy tan seguro de algunos detalles aquí. Las etiquetas del museo tendrán la información más precisa.",
    ],
    he: [
      "אני צריך להזכיר — אני פחות בטוח לגבי כמה פרטים כאן. השלטים של המוזיאון יהיו המקור הכי מדויק.",
    ],
  };

  const pool = caveats[language] || caveats.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

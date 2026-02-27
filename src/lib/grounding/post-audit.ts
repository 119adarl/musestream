/**
 * =============================================================================
 * POST-GENERATION AUDIT
 * =============================================================================
 *
 * After ALL stop scripts are generated, this module runs a full-tour audit:
 *   - Counts total claims by status (verified / inferred / ungrounded)
 *   - Flags QUOTE_CLAIMs not from the fact sheet
 *   - Flags specific dates not in the fact sheet
 *   - Flags gallery numbers that don't match the fact sheet
 *   - Calculates overall trust score (0-100)
 *
 * Decision thresholds:
 *   - Trust score < 80: regenerate the lowest-scoring stops
 *   - Trust score < 60: reject the entire tour and regenerate
 */

import {
  verifyScript,
  type VerificationResult,
  type ExtractedClaim,
  type ClaimCategory,
} from "./claim-verifier";
import { lookupFactByTitle, type ArtworkFactSheet } from "./artwork-facts";

// =============================================================================
// TYPES
// =============================================================================

export interface StopAuditResult {
  stopIndex: number;
  artworkTitle: string;
  verification: VerificationResult;
  /** Flagged issues specific to this stop */
  flags: AuditFlag[];
  /** Per-stop trust score (0-100) */
  stopTrustScore: number;
}

export interface AuditFlag {
  type: "ungrounded_quote" | "unverified_date" | "gallery_mismatch" | "ungrounded_claim" | "missing_ai_disclaimer";
  severity: "error" | "warning";
  detail: string;
  claimText?: string;
}

export interface TourAuditResult {
  /** Per-stop audit results */
  stops: StopAuditResult[];
  /** Overall trust score (0-100) */
  trustScore: number;
  /** Total claims by status */
  totalVerified: number;
  totalInferred: number;
  totalUngrounded: number;
  totalExempt: number;
  /** Total flags across all stops */
  totalFlags: number;
  /** All flags aggregated */
  allFlags: AuditFlag[];
  /** Decision: "pass" | "regenerate_stops" | "reject_tour" */
  decision: "pass" | "regenerate_stops" | "reject_tour";
  /** Stop indices that should be regenerated (if decision is regenerate_stops) */
  stopsToRegenerate: number[];
  /** Whether the AI disclaimer was found in the opening */
  hasAiDisclaimer: boolean;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const TRUST_SCORE_PASS = 80;
const TRUST_SCORE_REJECT = 60;

const AI_DISCLAIMER_PATTERNS = [
  /\bAI-assisted guide\b/i,
  /\bAI.assisted\b/i,
  /\bnot a museum employee\b/i,
  /\bartificial intelligence\b/i,
  /\btrust the labels\b/i,
  /\binteligencia artificial\b/i,
  /\bבינה מלאכותית\b/i,
];

// =============================================================================
// PUBLIC API
// =============================================================================

/**
 * Run a full post-generation audit on all tour stop scripts.
 */
export function auditTour(
  stops: Array<{ scriptText: string; artworkTitle: string }>,
  museumId: string,
  openingScript?: string,
): TourAuditResult {
  const stopResults: StopAuditResult[] = [];
  let totalVerified = 0;
  let totalInferred = 0;
  let totalUngrounded = 0;
  let totalExempt = 0;
  const allFlags: AuditFlag[] = [];

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const verification = verifyScript(stop.scriptText, museumId, stop.artworkTitle);
    const factSheet = lookupFactByTitle(museumId, stop.artworkTitle);
    const flags = auditStop(stop.scriptText, stop.artworkTitle, factSheet, verification);

    const stopTrustScore = computeStopTrustScore(verification, flags);

    stopResults.push({
      stopIndex: i,
      artworkTitle: stop.artworkTitle,
      verification,
      flags,
      stopTrustScore,
    });

    totalVerified += verification.verified;
    totalInferred += verification.inferred;
    totalUngrounded += verification.ungrounded;
    totalExempt += verification.exempt;
    allFlags.push(...flags);
  }

  const hasAiDisclaimer = checkAiDisclaimer(openingScript, stops);

  if (!hasAiDisclaimer) {
    allFlags.push({
      type: "missing_ai_disclaimer",
      severity: "warning",
      detail: "AI disclaimer not found in tour opening",
    });
  }

  const trustScore = computeTourTrustScore(stopResults, hasAiDisclaimer);

  const stopsToRegenerate = stopResults
    .filter((s) => s.stopTrustScore < TRUST_SCORE_PASS)
    .sort((a, b) => a.stopTrustScore - b.stopTrustScore)
    .map((s) => s.stopIndex);

  let decision: TourAuditResult["decision"];
  if (trustScore >= TRUST_SCORE_PASS) {
    decision = "pass";
  } else if (trustScore >= TRUST_SCORE_REJECT) {
    decision = "regenerate_stops";
  } else {
    decision = "reject_tour";
  }

  return {
    stops: stopResults,
    trustScore,
    totalVerified,
    totalInferred,
    totalUngrounded,
    totalExempt,
    totalFlags: allFlags.length,
    allFlags,
    decision,
    stopsToRegenerate,
    hasAiDisclaimer,
  };
}

/**
 * Compute a trust score (0-100) for a single stop.
 */
export function computeStopTrustScore(
  verification: VerificationResult,
  flags: AuditFlag[],
): number {
  let score = verification.factConfidence * 100;

  const errorFlags = flags.filter((f) => f.severity === "error").length;
  const warningFlags = flags.filter((f) => f.severity === "warning").length;

  score -= errorFlags * 15;
  score -= warningFlags * 5;

  return Math.max(0, Math.min(100, Math.round(score)));
}

/**
 * Compute the overall tour trust score.
 */
export function computeTourTrustScore(
  stops: StopAuditResult[],
  hasDisclaimer: boolean,
): number {
  if (stops.length === 0) return 0;

  const avgScore = stops.reduce((sum, s) => sum + s.stopTrustScore, 0) / stops.length;

  let bonus = 0;
  if (hasDisclaimer) bonus += 3;

  return Math.max(0, Math.min(100, Math.round(avgScore + bonus)));
}

// =============================================================================
// STOP-LEVEL AUDITING
// =============================================================================

function auditStop(
  scriptText: string,
  artworkTitle: string,
  factSheet: ArtworkFactSheet | undefined,
  verification: VerificationResult,
): AuditFlag[] {
  const flags: AuditFlag[] = [];

  flags.push(...flagUngroundedQuotes(verification.claims));
  flags.push(...flagUnverifiedDates(scriptText, factSheet));
  flags.push(...flagGalleryMismatches(scriptText, factSheet));

  return flags;
}

/**
 * Flag QUOTE_CLAIMs that aren't verified from the fact sheet.
 */
function flagUngroundedQuotes(claims: ExtractedClaim[]): AuditFlag[] {
  const flags: AuditFlag[] = [];
  for (const claim of claims) {
    if (claim.category === "quote_claim" && claim.status !== "verified") {
      flags.push({
        type: "ungrounded_quote",
        severity: "error",
        detail: `Quote claim not backed by fact sheet: "${claim.text.slice(0, 80)}..."`,
        claimText: claim.text,
      });
    }
  }
  return flags;
}

/**
 * Flag specific dates in the script that don't appear in the fact sheet.
 */
function flagUnverifiedDates(
  scriptText: string,
  factSheet: ArtworkFactSheet | undefined,
): AuditFlag[] {
  const flags: AuditFlag[] = [];
  const dateMatches = scriptText.match(/\b(1[0-9]{3}|20[0-2][0-9])\b/g);

  if (!dateMatches || !factSheet) return flags;

  const factSheetDates = extractDatesFromFactSheet(factSheet);

  for (const date of new Set(dateMatches)) {
    if (!factSheetDates.has(date)) {
      flags.push({
        type: "unverified_date",
        severity: "warning",
        detail: `Date ${date} appears in script but not in fact sheet for "${factSheet.title}"`,
      });
    }
  }

  return flags;
}

/**
 * Flag gallery numbers that don't match the fact sheet.
 */
function flagGalleryMismatches(
  scriptText: string,
  factSheet: ArtworkFactSheet | undefined,
): AuditFlag[] {
  const flags: AuditFlag[] = [];
  if (!factSheet?.galleryLocation) return flags;

  const galleryMentions = scriptText.match(/\b[Gg]allery\s+(\d+[A-Za-z]?)\b/g);
  if (!galleryMentions) return flags;

  const expectedGallery = factSheet.galleryLocation.toLowerCase();

  for (const mention of galleryMentions) {
    const normalized = mention.toLowerCase();
    if (!expectedGallery.includes(normalized.replace("gallery ", ""))) {
      flags.push({
        type: "gallery_mismatch",
        severity: "error",
        detail: `Script mentions "${mention}" but fact sheet says "${factSheet.galleryLocation}"`,
      });
    }
  }

  return flags;
}

// =============================================================================
// HELPERS
// =============================================================================

function extractDatesFromFactSheet(factSheet: ArtworkFactSheet): Set<string> {
  const dates = new Set<string>();
  const fieldsToCheck = [
    factSheet.date,
    factSheet.period,
    factSheet.curatorialDescription,
    factSheet.lastVerifiedAt,
  ];

  for (const field of fieldsToCheck) {
    if (!field) continue;
    const matches = field.match(/\b(1[0-9]{3}|20[0-2][0-9])\b/g);
    if (matches) matches.forEach((m) => dates.add(m));
  }

  return dates;
}

function checkAiDisclaimer(
  openingScript: string | undefined,
  stops: Array<{ scriptText: string }>,
): boolean {
  const textToCheck = openingScript ?? (stops.length > 0 ? stops[0].scriptText : "");
  return AI_DISCLAIMER_PATTERNS.some((p) => p.test(textToCheck));
}

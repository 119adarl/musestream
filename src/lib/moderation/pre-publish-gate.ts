/**
 * =============================================================================
 * CONTENT MODERATION — PRE-PUBLISH GATE
 * =============================================================================
 *
 * Integrates the moderation pipeline into the tour generation flow.
 * This is the final checkpoint before content reaches visitors.
 *
 * Integration points:
 * 1. Tour narration generation → moderateTourNarration()
 * 2. Q&A response generation  → moderateQAResponse()
 * 3. Content edits by curators → createNarrationVersion()
 *
 * Decisions:
 * - "approve"  → auto-publish, content goes live immediately
 * - "review"   → hold in queue, curator must approve
 * - "block"    → reject entirely, regenerate or escalate
 *
 * Async enrichment:
 * - Wikidata fact-checking runs in the background
 * - Results feed into the review queue for curator awareness
 *
 * =============================================================================
 */

import type { ModerationScanResult, AgeMode, MuseumContentPolicy, ModerationConfig } from "./types";
import { moderateTourNarration, moderateQAResponse, moderationDecision, formatModerationSummary } from "./engine";
import { factCheckNarration } from "./fact-checker";
import { createNarrationVersion } from "./versioning";
import type { SourceReference } from "@/types/tour-stop";

// =============================================================================
// PRE-PUBLISH: TOUR NARRATION
// =============================================================================

interface PrePublishNarrationInput {
  /** The generated narration text */
  narrationText: string;

  /** SSML version if available */
  narrationSSML?: string;

  /** Stop identifier */
  stopId: string;

  /** Museum identifier */
  museumId: string;

  /** Tour identifier */
  tourId?: string;

  /** Artwork title (for fact-checking context) */
  artworkTitle?: string;

  /** Source references for this narration */
  sources: SourceReference[];

  /** Language code */
  language?: string;

  /** Age mode for content filtering */
  ageMode?: AgeMode;

  /** Museum-specific content policy */
  museumPolicy?: MuseumContentPolicy;
}

interface PrePublishResult {
  /** Whether the content can be served to visitors */
  canPublish: boolean;

  /** The decision: approve, review, or block */
  decision: "approve" | "review" | "block";

  /** Full moderation scan result */
  moderation: ModerationScanResult;

  /** Version ID if version was created */
  versionId?: string;

  /** Version number */
  version?: number;

  /** Human-readable summary for logs */
  summary: string;

  /** Whether background fact-checking was kicked off */
  factCheckScheduled: boolean;
}

/**
 * Pre-publish gate for tour narration.
 *
 * Runs the full moderation pipeline, creates a narration version,
 * and determines whether to auto-publish, hold for review, or block.
 *
 * Usage:
 * ```ts
 * const result = await prePublishNarration({
 *   narrationText: generatedScript,
 *   stopId: stop.id,
 *   museumId: museum.id,
 *   sources: stop.provenance.sources,
 *   ageMode: audience === "family" ? "kids" : "adult",
 * });
 *
 * if (result.canPublish) {
 *   // Serve to visitor
 * } else if (result.decision === "review") {
 *   // Show placeholder while curator reviews
 * } else {
 *   // Trigger regeneration
 * }
 * ```
 */
export async function prePublishNarration(
  input: PrePublishNarrationInput,
): Promise<PrePublishResult> {
  // ── Run synchronous moderation ──────────────────────────
  const moderation = moderateTourNarration(
    input.narrationText,
    input.sources,
    input.ageMode,
    input.museumPolicy,
  );

  const decision = moderationDecision(moderation);
  const summary = formatModerationSummary(moderation);

  console.log(
    `[PrePublish] Stop ${input.stopId}: score=${moderation.safetyScore.toFixed(2)}, decision=${decision}, flags=${moderation.flags.length}`,
  );

  // ── Create versioned record ─────────────────────────────
  let versionId: string | undefined;
  let version: number | undefined;

  try {
    const versionResult = await createNarrationVersion({
      stopId: input.stopId,
      museumId: input.museumId,
      tourId: input.tourId,
      narrationText: input.narrationText,
      narrationSSML: input.narrationSSML,
      language: input.language,
      sources: input.sources,
      generatedBy: "ai",
    });
    versionId = versionResult.versionId;
    version = versionResult.version;
  } catch (error) {
    // Versioning failure should NOT block content delivery
    console.error("[PrePublish] Version creation failed:", error);
  }

  // ── Schedule async fact-checking (non-blocking) ─────────
  let factCheckScheduled = false;
  if (input.artworkTitle || input.narrationText.length > 100) {
    factCheckScheduled = true;
    // Fire-and-forget: don't await
    scheduleFactCheck(
      input.narrationText,
      input.artworkTitle,
      input.stopId,
      input.museumId,
    ).catch((err) =>
      console.error("[PrePublish] Background fact-check error:", err),
    );
  }

  return {
    canPublish: decision === "approve",
    decision,
    moderation,
    versionId,
    version,
    summary,
    factCheckScheduled,
  };
}

// =============================================================================
// PRE-PUBLISH: Q&A RESPONSE
// =============================================================================

interface PrePublishQAInput {
  /** The generated Q&A answer */
  answerText: string;

  /** Age mode */
  ageMode?: AgeMode;

  /** Museum content policy */
  museumPolicy?: MuseumContentPolicy;
}

interface PrePublishQAResult {
  canPublish: boolean;
  decision: "approve" | "review" | "block";
  moderation: ModerationScanResult;

  /** If blocked, a safe fallback message */
  fallbackMessage?: string;
}

/** Safe fallback for blocked Q&A responses */
const QA_FALLBACK =
  "I'm not able to answer that question right now. You might want to ask a museum staff member for more details.";

/**
 * Pre-publish gate for Q&A responses.
 * Optimized for speed (no attribution/fact-check in hot path).
 */
export function prePublishQA(input: PrePublishQAInput): PrePublishQAResult {
  const moderation = moderateQAResponse(
    input.answerText,
    input.ageMode,
    input.museumPolicy,
  );

  const decision = moderationDecision(moderation, {
    autoApproveThreshold: 0.7,
    autoBlockThreshold: 0.35,
  });

  return {
    canPublish: decision === "approve",
    decision,
    moderation,
    fallbackMessage: decision === "block" ? QA_FALLBACK : undefined,
  };
}

// =============================================================================
// BATCH MODERATION (for CSV import / bulk operations)
// =============================================================================

interface BatchModerationInput {
  items: Array<{
    id: string;
    text: string;
    sources?: SourceReference[];
  }>;
  museumId: string;
  ageMode?: AgeMode;
  museumPolicy?: MuseumContentPolicy;
}

interface BatchModerationResult {
  total: number;
  approved: number;
  review: number;
  blocked: number;
  results: Array<{
    id: string;
    decision: "approve" | "review" | "block";
    safetyScore: number;
    flagCount: number;
  }>;
}

/**
 * Run moderation on a batch of content items.
 * Used for CSV imports and bulk content operations.
 */
export function batchModerate(input: BatchModerationInput): BatchModerationResult {
  const results: BatchModerationResult["results"] = [];
  let approved = 0;
  let review = 0;
  let blocked = 0;

  for (const item of input.items) {
    const moderation = moderateTourNarration(
      item.text,
      item.sources || [],
      input.ageMode,
      input.museumPolicy,
    );
    const decision = moderationDecision(moderation);

    switch (decision) {
      case "approve": approved++; break;
      case "review": review++; break;
      case "block": blocked++; break;
    }

    results.push({
      id: item.id,
      decision,
      safetyScore: moderation.safetyScore,
      flagCount: moderation.flags.length,
    });
  }

  return {
    total: input.items.length,
    approved,
    review,
    blocked,
    results,
  };
}

// =============================================================================
// ASYNC FACT-CHECK SCHEDULER
// =============================================================================

/**
 * Schedule a background fact-check and persist results as moderation flags.
 * This runs after the content is already published (or held for review).
 */
async function scheduleFactCheck(
  text: string,
  artworkTitle: string | undefined,
  stopId: string,
  museumId: string,
): Promise<void> {
  const results = await factCheckNarration(text, artworkTitle, 2);

  // Only create flags for contradictions
  const contradictions = results.filter((r) => !r.verified && r.confidence >= 0.5);

  for (const contradiction of contradictions) {
    const { prisma: db } = await import("@/lib/db");
    await db.moderationFlag.create({
      data: {
        contentType: "narration",
        contentId: stopId,
        museumId,
        category: "misinformation",
        severity: contradiction.confidence >= 0.7 ? "review" : "warning",
        confidence: contradiction.confidence,
        reason: "fact_check_contradiction",
        detail: contradiction.correction
          ? `Fact-check: ${contradiction.claim} — ${contradiction.correction}`
          : `Unverified claim: ${contradiction.claim}`,
        flaggedSnippet: contradiction.claim.slice(0, 200),
        status: "open",
      },
    });
  }

  if (contradictions.length > 0) {
    console.warn(
      `[FactCheck] ${contradictions.length} contradictions found for stop ${stopId}`,
    );
  }
}

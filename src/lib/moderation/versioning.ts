/**
 * =============================================================================
 * CONTENT MODERATION — NARRATION VERSIONING
 * =============================================================================
 *
 * Tracks every version of narration content with full audit trail.
 * Supports:
 * - Version creation on generation or edit
 * - Rollback to previous approved version
 * - Version diff (what changed between versions)
 * - Active version management (only one active per stop)
 *
 * Each version stores:
 * - Full text + SSML
 * - Source references
 * - Moderation scan result
 * - Who generated/edited it
 * - Relationship to parent version
 *
 * =============================================================================
 */

import { prisma } from "@/lib/db";
import type { ModerationScanResult, ModerationFlag } from "./types";
import { moderateTourNarration, moderationDecision } from "./engine";
import type { SourceReference } from "@/types/tour-stop";

// =============================================================================
// CREATE VERSION
// =============================================================================

interface CreateVersionInput {
  stopId: string;
  museumId: string;
  tourId?: string;
  narrationText: string;
  narrationSSML?: string;
  language?: string;
  sources: SourceReference[];
  generatedBy?: "ai" | "human" | "hybrid";
  editedBy?: string;
}

/**
 * Create a new narration version and run moderation scan.
 * The version is NOT automatically activated — it must pass moderation
 * or be manually approved by a curator.
 */
export async function createNarrationVersion(
  input: CreateVersionInput,
): Promise<{
  versionId: string;
  version: number;
  moderationResult: ModerationScanResult;
  decision: "approve" | "review" | "block";
}> {
  // Get next version number
  const maxVersion = await prisma.narrationVersion.aggregate({
    where: { stopId: input.stopId },
    _max: { version: true },
  });
  const nextVersion = (maxVersion._max.version || 0) + 1;

  // Get parent version (current active)
  const parentVersion = await prisma.narrationVersion.findFirst({
    where: { stopId: input.stopId, isActive: true },
    select: { id: true },
  });

  // Run moderation scan
  const moderationResult = moderateTourNarration(
    input.narrationText,
    input.sources,
  );
  const decision = moderationDecision(moderationResult);

  // Serialize flags for storage
  const flagSummaries = moderationResult.flags.map((f) => ({
    category: f.category,
    severity: f.severity,
    confidence: f.confidence,
    reason: f.reason,
    detail: f.detail,
  }));

  // Determine moderation status
  const moderationStatus =
    decision === "approve"
      ? "approved"
      : decision === "block"
        ? "rejected"
        : "requires_review";

  // Auto-activate if approved and no existing active version
  const shouldAutoActivate = decision === "approve";

  // Create version in transaction
  const version = await prisma.$transaction(async (tx) => {
    // If auto-activating, deactivate current active
    if (shouldAutoActivate) {
      await tx.narrationVersion.updateMany({
        where: { stopId: input.stopId, isActive: true },
        data: { isActive: false },
      });
    }

    return tx.narrationVersion.create({
      data: {
        stopId: input.stopId,
        museumId: input.museumId,
        tourId: input.tourId || null,
        version: nextVersion,
        parentVersionId: parentVersion?.id || null,
        narrationText: input.narrationText,
        narrationSSML: input.narrationSSML || null,
        language: input.language || "en",
        sources: input.sources as unknown as object,
        provenanceScore: calculateProvenanceScore(input.sources),
        moderationStatus,
        moderationFlags: flagSummaries,
        moderationScore: moderationResult.safetyScore,
        isActive: shouldAutoActivate,
        generatedBy: input.generatedBy || "ai",
        editedBy: input.editedBy || null,
      },
    });
  });

  // If decision is "block", also create a moderation flag
  if (decision === "block") {
    for (const flag of moderationResult.blockingFlags) {
      await prisma.moderationFlag.create({
        data: {
          contentType: "narration",
          contentId: input.stopId,
          museumId: input.museumId,
          tourId: input.tourId || null,
          category: flag.category,
          severity: flag.severity,
          confidence: flag.confidence,
          reason: flag.reason,
          detail: flag.detail || null,
          flaggedSpanStart: flag.spanStart ?? null,
          flaggedSpanEnd: flag.spanEnd ?? null,
          flaggedSnippet: flag.snippet || null,
          status: "open",
        },
      });
    }
  }

  // If decision is "review", also persist flags for the review queue
  if (decision === "review") {
    for (const flag of moderationResult.reviewFlags) {
      await prisma.moderationFlag.create({
        data: {
          contentType: "narration",
          contentId: input.stopId,
          museumId: input.museumId,
          tourId: input.tourId || null,
          category: flag.category,
          severity: flag.severity,
          confidence: flag.confidence,
          reason: flag.reason,
          detail: flag.detail || null,
          flaggedSpanStart: flag.spanStart ?? null,
          flaggedSpanEnd: flag.spanEnd ?? null,
          flaggedSnippet: flag.snippet || null,
          status: "open",
        },
      });
    }
  }

  return {
    versionId: version.id,
    version: nextVersion,
    moderationResult,
    decision,
  };
}

// =============================================================================
// ROLLBACK
// =============================================================================

/**
 * Roll back to a previous approved version.
 * Marks the current active version as rolled-back.
 */
export async function rollbackToVersion(
  stopId: string,
  targetVersionId: string,
  rollbackBy: string,
): Promise<{ success: boolean; error?: string }> {
  const targetVersion = await prisma.narrationVersion.findUnique({
    where: { id: targetVersionId },
  });

  if (!targetVersion) {
    return { success: false, error: "Target version not found" };
  }

  if (targetVersion.stopId !== stopId) {
    return { success: false, error: "Version does not belong to this stop" };
  }

  if (targetVersion.moderationStatus !== "approved") {
    return {
      success: false,
      error: `Cannot rollback to a ${targetVersion.moderationStatus} version. Only approved versions are valid rollback targets.`,
    };
  }

  await prisma.$transaction(async (tx) => {
    // Mark current active as rolled-back
    await tx.narrationVersion.updateMany({
      where: { stopId, isActive: true },
      data: { isActive: false, isRolledBack: true },
    });

    // Re-activate target version
    await tx.narrationVersion.update({
      where: { id: targetVersionId },
      data: {
        isActive: true,
        isRolledBack: false,
      },
    });
  });

  return { success: true };
}

// =============================================================================
// VERSION HISTORY
// =============================================================================

/**
 * Get the full version history for a stop.
 */
export async function getVersionHistory(
  stopId: string,
): Promise<{
  versions: Array<{
    id: string;
    version: number;
    moderationStatus: string;
    moderationScore: number | null;
    isActive: boolean;
    isRolledBack: boolean;
    generatedBy: string;
    editedBy: string | null;
    createdAt: Date;
    flagCount: number;
  }>;
  activeVersion: number | null;
}> {
  const versions = await prisma.narrationVersion.findMany({
    where: { stopId },
    orderBy: { version: "desc" },
    select: {
      id: true,
      version: true,
      moderationStatus: true,
      moderationScore: true,
      isActive: true,
      isRolledBack: true,
      generatedBy: true,
      editedBy: true,
      createdAt: true,
      moderationFlags: true,
    },
  });

  return {
    versions: versions.map((v) => ({
      ...v,
      flagCount: Array.isArray(v.moderationFlags) ? v.moderationFlags.length : 0,
    })),
    activeVersion: versions.find((v) => v.isActive)?.version ?? null,
  };
}

/**
 * Get a specific version's full content.
 */
export async function getVersionContent(
  versionId: string,
): Promise<{
  narrationText: string;
  narrationSSML: string | null;
  sources: unknown;
  moderationFlags: unknown;
  moderationScore: number | null;
} | null> {
  return prisma.narrationVersion.findUnique({
    where: { id: versionId },
    select: {
      narrationText: true,
      narrationSSML: true,
      sources: true,
      moderationFlags: true,
      moderationScore: true,
    },
  });
}

/**
 * Compute a simple diff between two version texts.
 * Returns added and removed lines.
 */
export function diffVersions(
  oldText: string,
  newText: string,
): { added: string[]; removed: string[]; unchanged: number } {
  const oldLines = oldText.split("\n");
  const newLines = newText.split("\n");

  const oldSet = new Set(oldLines);
  const newSet = new Set(newLines);

  const added = newLines.filter((line) => !oldSet.has(line));
  const removed = oldLines.filter((line) => !newSet.has(line));
  const unchanged = oldLines.filter((line) => newSet.has(line)).length;

  return { added, removed, unchanged };
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Calculate a provenance score from source references.
 * Higher score = more trustworthy sources.
 */
function calculateProvenanceScore(sources: SourceReference[]): number {
  if (sources.length === 0) return 0.2;

  const weights: Record<string, number> = {
    "museum-api": 0.95,
    "museum-website": 0.85,
    scholarly: 0.8,
    wikipedia: 0.6,
    other: 0.4,
  };

  const scores = sources.map((s) => weights[s.type] || 0.4);
  const maxScore = Math.max(...scores);
  const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;

  // Weighted: 60% max source quality, 40% average
  return maxScore * 0.6 + avgScore * 0.4;
}

/**
 * =============================================================================
 * MODERATION REVIEW QUEUE API
 * =============================================================================
 *
 * GET  /api/moderation/review — List items in the review queue
 * POST /api/moderation/review — Take action on a flagged item
 *
 * Protected: requires "curator", "museum_admin", or "super_admin" role.
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

// =============================================================================
// ALLOWED ROLES
// =============================================================================

const REVIEW_ROLES = ["curator", "museum_admin", "super_admin"];

function hasReviewRole(session: { user?: { role?: string } } | null): boolean {
  return !!session?.user?.role && REVIEW_ROLES.includes(session.user.role);
}

// =============================================================================
// GET — List review queue items
// =============================================================================

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await auth();
  if (!hasReviewRole(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(req.url);
  const status = url.searchParams.get("status") || "open";
  const category = url.searchParams.get("category");
  const severity = url.searchParams.get("severity");
  const museumId = url.searchParams.get("museumId");
  const limit = Math.min(parseInt(url.searchParams.get("limit") || "50", 10), 100);
  const offset = parseInt(url.searchParams.get("offset") || "0", 10);

  // ── Moderation flags ──────────────────────────────────────
  const flagWhere: Record<string, unknown> = { status };
  if (category) flagWhere.category = category;
  if (severity) flagWhere.severity = severity;
  if (museumId) flagWhere.museumId = museumId;

  const [flags, flagCount] = await Promise.all([
    prisma.moderationFlag.findMany({
      where: flagWhere,
      orderBy: [
        { severity: "asc" }, // block first, then review, then warning
        { createdAt: "desc" },
      ],
      take: limit,
      skip: offset,
    }),
    prisma.moderationFlag.count({ where: flagWhere }),
  ]);

  // ── Content reports ───────────────────────────────────────
  const reportWhere: Record<string, unknown> = {};
  if (status === "open") {
    reportWhere.status = { in: ["new", "triaged", "investigating"] };
  } else {
    reportWhere.status = status;
  }
  if (museumId) reportWhere.museumId = museumId;

  const [reports, reportCount] = await Promise.all([
    prisma.contentReport.findMany({
      where: reportWhere,
      orderBy: [
        { severity: "asc" },
        { createdAt: "desc" },
      ],
      take: limit,
      skip: offset,
    }),
    prisma.contentReport.count({ where: reportWhere }),
  ]);

  // ── Aggregate report counts by content ────────────────────
  const reportsByContent = new Map<string, { count: number; reasons: string[] }>();
  for (const report of reports) {
    const key = `${report.contentType}:${report.contentId}`;
    const existing = reportsByContent.get(key) || { count: 0, reasons: [] };
    existing.count++;
    if (!existing.reasons.includes(report.reason)) {
      existing.reasons.push(report.reason);
    }
    reportsByContent.set(key, existing);
  }

  // ── Narration versions pending review ─────────────────────
  const pendingVersions = await prisma.narrationVersion.findMany({
    where: {
      moderationStatus: "requires_review",
      ...(museumId ? { museumId } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return NextResponse.json({
    flags: {
      items: flags,
      total: flagCount,
    },
    reports: {
      items: reports,
      total: reportCount,
      byContent: Object.fromEntries(reportsByContent),
    },
    pendingVersions: pendingVersions,
    summary: {
      totalFlags: flagCount,
      totalReports: reportCount,
      pendingNarrations: pendingVersions.length,
      criticalItems: flags.filter((f) => f.severity === "block").length +
                     reports.filter((r) => r.severity === "critical").length,
    },
  });
}

// =============================================================================
// POST — Take action on a review item
// =============================================================================

interface ReviewAction {
  /** Type of item being reviewed */
  itemType: "flag" | "report" | "narration_version";

  /** ID of the item */
  itemId: string;

  /** Action to take */
  action: "approve" | "reject" | "dismiss" | "confirm" | "escalate" | "fix";

  /** Reviewer notes */
  notes?: string;

  /** For narration_version: replacement text if fixing */
  fixedContent?: string;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await auth();
  if (!hasReviewRole(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json()) as ReviewAction;
  const reviewerId = session!.user!.id!;

  if (!body.itemType || !body.itemId || !body.action) {
    return NextResponse.json(
      { error: "Missing required fields: itemType, itemId, action" },
      { status: 400 },
    );
  }

  try {
    switch (body.itemType) {
      // ── Moderation flag ───────────────────────────────
      case "flag": {
        const statusMap: Record<string, string> = {
          confirm: "confirmed",
          dismiss: "dismissed",
          fix: "fixed",
        };
        const newStatus = statusMap[body.action];
        if (!newStatus) {
          return NextResponse.json(
            { error: `Invalid action for flag: ${body.action}. Use: confirm, dismiss, fix` },
            { status: 400 },
          );
        }

        await prisma.moderationFlag.update({
          where: { id: body.itemId },
          data: {
            status: newStatus,
            resolvedBy: reviewerId,
            resolvedAt: new Date(),
            resolutionNote: body.notes || null,
          },
        });
        break;
      }

      // ── Content report ────────────────────────────────
      case "report": {
        const reportStatusMap: Record<string, string> = {
          dismiss: "dismissed",
          approve: "resolved",
          escalate: "investigating",
        };
        const actionMap: Record<string, string> = {
          dismiss: "no_action",
          approve: "content_updated",
          escalate: "escalated",
          fix: "content_updated",
        };

        const newStatus = reportStatusMap[body.action] || "resolved";
        const actionTaken = actionMap[body.action] || "no_action";

        await prisma.contentReport.update({
          where: { id: body.itemId },
          data: {
            status: newStatus,
            resolvedBy: reviewerId,
            resolvedAt: new Date(),
            resolution: body.notes || null,
            actionTaken,
          },
        });
        break;
      }

      // ── Narration version ─────────────────────────────
      case "narration_version": {
        if (body.action === "approve") {
          // Approve this version and make it active
          await prisma.$transaction(async (tx) => {
            // Deactivate all other versions for this stop
            const version = await tx.narrationVersion.findUnique({
              where: { id: body.itemId },
            });
            if (!version) throw new Error("Narration version not found");

            await tx.narrationVersion.updateMany({
              where: { stopId: version.stopId, isActive: true },
              data: { isActive: false },
            });

            // Approve and activate
            await tx.narrationVersion.update({
              where: { id: body.itemId },
              data: {
                moderationStatus: "approved",
                reviewedBy: reviewerId,
                reviewedAt: new Date(),
                reviewNotes: body.notes || null,
                isActive: true,
              },
            });
          });
        } else if (body.action === "reject") {
          await prisma.narrationVersion.update({
            where: { id: body.itemId },
            data: {
              moderationStatus: "rejected",
              reviewedBy: reviewerId,
              reviewedAt: new Date(),
              reviewNotes: body.notes || null,
            },
          });
        } else if (body.action === "fix" && body.fixedContent) {
          // Create a new version with the fixed content
          const original = await prisma.narrationVersion.findUnique({
            where: { id: body.itemId },
          });
          if (!original) {
            return NextResponse.json({ error: "Version not found" }, { status: 404 });
          }

          // Get the next version number
          const maxVersion = await prisma.narrationVersion.aggregate({
            where: { stopId: original.stopId },
            _max: { version: true },
          });
          const nextVersion = (maxVersion._max.version || 0) + 1;

          // Reject original, create fixed version
          await prisma.$transaction(async (tx) => {
            await tx.narrationVersion.update({
              where: { id: body.itemId },
              data: {
                moderationStatus: "rejected",
                reviewedBy: reviewerId,
                reviewedAt: new Date(),
                reviewNotes: `Replaced by v${nextVersion}: ${body.notes || ""}`,
              },
            });

            // Deactivate current active
            await tx.narrationVersion.updateMany({
              where: { stopId: original.stopId, isActive: true },
              data: { isActive: false },
            });

            // Create fixed version
            await tx.narrationVersion.create({
              data: {
                stopId: original.stopId,
                museumId: original.museumId,
                tourId: original.tourId,
                version: nextVersion,
                parentVersionId: original.id,
                narrationText: body.fixedContent!,
                narrationSSML: null, // Will be re-generated
                language: original.language,
                sources: original.sources as object,
                provenanceScore: original.provenanceScore,
                moderationStatus: "approved",
                moderationFlags: [],
                moderationScore: 1.0,
                reviewedBy: reviewerId,
                reviewedAt: new Date(),
                reviewNotes: body.notes || "Curator-edited fix",
                isActive: true,
                generatedBy: "hybrid",
                editedBy: reviewerId,
              },
            });
          });
        }
        break;
      }

      default:
        return NextResponse.json(
          { error: `Unknown itemType: ${body.itemType}` },
          { status: 400 },
        );
    }

    return NextResponse.json({
      success: true,
      action: body.action,
      itemId: body.itemId,
    });
  } catch (error) {
    console.error("[ModerationReview] Error:", error);
    return NextResponse.json(
      { error: "Failed to process review action" },
      { status: 500 },
    );
  }
}

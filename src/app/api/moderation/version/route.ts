/**
 * =============================================================================
 * NARRATION VERSION API
 * =============================================================================
 *
 * GET  /api/moderation/version?stopId=X — Get version history
 * POST /api/moderation/version          — Rollback to a previous version
 *
 * Protected: requires "curator", "museum_admin", or "super_admin" role.
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  getVersionHistory,
  getVersionContent,
  rollbackToVersion,
  diffVersions,
} from "@/lib/moderation/versioning";

// =============================================================================
// AUTH
// =============================================================================

const REVIEW_ROLES = ["curator", "museum_admin", "super_admin"];

function hasReviewRole(session: { user?: { role?: string } } | null): boolean {
  return !!session?.user?.role && REVIEW_ROLES.includes(session.user.role);
}

// =============================================================================
// GET — Version history for a stop
// =============================================================================

export async function GET(req: NextRequest): Promise<NextResponse> {
  const session = await auth();
  if (!hasReviewRole(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(req.url);
  const stopId = url.searchParams.get("stopId");
  const versionId = url.searchParams.get("versionId");
  const diffFrom = url.searchParams.get("diffFrom");
  const diffTo = url.searchParams.get("diffTo");

  // ── Get specific version content ────────────────────────
  if (versionId) {
    const content = await getVersionContent(versionId);
    if (!content) {
      return NextResponse.json({ error: "Version not found" }, { status: 404 });
    }
    return NextResponse.json(content);
  }

  // ── Diff two versions ──────────────────────────────────
  if (diffFrom && diffTo) {
    const [fromContent, toContent] = await Promise.all([
      getVersionContent(diffFrom),
      getVersionContent(diffTo),
    ]);

    if (!fromContent || !toContent) {
      return NextResponse.json(
        { error: "One or both versions not found" },
        { status: 404 },
      );
    }

    const diff = diffVersions(fromContent.narrationText, toContent.narrationText);
    return NextResponse.json({
      from: { id: diffFrom, text: fromContent.narrationText },
      to: { id: diffTo, text: toContent.narrationText },
      diff,
    });
  }

  // ── Get version history for a stop ─────────────────────
  if (!stopId) {
    return NextResponse.json(
      { error: "Missing required parameter: stopId" },
      { status: 400 },
    );
  }

  const history = await getVersionHistory(stopId);
  return NextResponse.json(history);
}

// =============================================================================
// POST — Rollback to a previous version
// =============================================================================

interface RollbackBody {
  stopId: string;
  targetVersionId: string;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const session = await auth();
  if (!hasReviewRole(session)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json()) as RollbackBody;
  const userId = session!.user!.id!;

  if (!body.stopId || !body.targetVersionId) {
    return NextResponse.json(
      { error: "Missing required fields: stopId, targetVersionId" },
      { status: 400 },
    );
  }

  const result = await rollbackToVersion(
    body.stopId,
    body.targetVersionId,
    userId,
  );

  if (!result.success) {
    return NextResponse.json(
      { error: result.error },
      { status: 400 },
    );
  }

  return NextResponse.json({
    success: true,
    message: `Rolled back to version ${body.targetVersionId}`,
  });
}

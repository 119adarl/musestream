/**
 * =============================================================================
 * ADMIN INGESTION JOBS API
 * =============================================================================
 *
 * GET /api/admin/jobs — List ingestion jobs with filters
 *
 * Provides visibility into the background worker and onboarding pipeline.
 *
 * Auth: curator+ role (defense-in-depth — also enforced by middleware).
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleDbError } from "@/lib/db-errors";
import { requireCurator, isGuardError } from "@/lib/auth/route-guards";

export async function GET(request: NextRequest): Promise<NextResponse> {
  // ── Defense-in-depth: require curator+ regardless of middleware ──
  const guard = await requireCurator();
  if (isGuardError(guard)) return guard;

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const source = searchParams.get("source");
    const museumId = searchParams.get("museumId");
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = Math.min(parseInt(searchParams.get("limit") || "20", 10), 100);

    const where: Record<string, unknown> = {};
    if (status) where.status = status;
    if (source) where.source = source;
    if (museumId) where.museumId = museumId;

    const [jobs, total] = await Promise.all([
      prisma.ingestionJob.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.ingestionJob.count({ where }),
    ]);

    // Aggregate stats
    const stats = await prisma.ingestionJob.groupBy({
      by: ["status"],
      _count: true,
    });

    return NextResponse.json({
      success: true,
      jobs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      summary: Object.fromEntries(stats.map((s) => [s.status, s._count])),
    });
  } catch (error) {
    console.error("[Admin Jobs] GET error:", error);
    return handleDbError(error, "list ingestion jobs");
  }
}

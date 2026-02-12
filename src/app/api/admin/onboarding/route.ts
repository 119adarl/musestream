/**
 * =============================================================================
 * ADMIN ONBOARDING WORKFLOW API
 * =============================================================================
 *
 * Endpoints for managing museum onboarding requests (admin-only).
 *
 * GET  /api/admin/onboarding             — List all requests (with filters)
 * PUT  /api/admin/onboarding             — Update request status (approve/reject/publish)
 *
 * Workflow states:
 *   pending → reviewing → ingesting → ready → published
 *                       ↘ rejected
 *
 * Auth: curator+ role (defense-in-depth — also enforced by middleware).
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleDbError } from "@/lib/db-errors";
import { requireCurator, isGuardError } from "@/lib/auth/route-guards";

// =============================================================================
// GET — List onboarding requests
// =============================================================================

export async function GET(request: NextRequest): Promise<NextResponse> {
  // ── Defense-in-depth: require curator+ regardless of middleware ──
  const guard = await requireCurator();
  if (isGuardError(guard)) return guard;

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = Math.min(parseInt(searchParams.get("limit") || "20", 10), 100);

    const where = status ? { status } : {};

    const [requests, total] = await Promise.all([
      prisma.onboardingRequest.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          ingestionJobs: {
            orderBy: { createdAt: "desc" },
            take: 3,
          },
        },
      }),
      prisma.onboardingRequest.count({ where }),
    ]);

    return NextResponse.json({
      success: true,
      requests,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("[Admin Onboarding] GET error:", error);
    return handleDbError(error, "list onboarding requests");
  }
}

// =============================================================================
// PUT — Update request status (approve, reject, publish)
// =============================================================================

interface UpdateRequest {
  requestId: string;
  action: "review" | "approve" | "reject" | "publish";
  reviewedBy?: string;
  reviewNotes?: string;
  rejectionReason?: string;
  externalId?: string; // Museum slug for approved museums
}

export async function PUT(request: NextRequest): Promise<NextResponse> {
  // ── Defense-in-depth: require curator+ regardless of middleware ──
  const guard = await requireCurator();
  if (isGuardError(guard)) return guard;

  try {
    const body: UpdateRequest = await request.json();
    const { requestId, action, reviewedBy, reviewNotes, rejectionReason, externalId } = body;

    if (!requestId || !action) {
      return NextResponse.json(
        { success: false, error: "requestId and action are required" },
        { status: 400 }
      );
    }

    const existing = await prisma.onboardingRequest.findUnique({
      where: { id: requestId },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Onboarding request not found" },
        { status: 404 }
      );
    }

    // Validate state transitions
    const validTransitions: Record<string, Record<string, string>> = {
      pending:    { review: "reviewing" },
      reviewing:  { approve: "ingesting", reject: "rejected" },
      ingesting:  { approve: "ready" },
      ready:      { publish: "published" },
    };

    const newStatus = validTransitions[existing.status]?.[action];
    if (!newStatus) {
      return NextResponse.json(
        {
          success: false,
          error: `Invalid transition: "${existing.status}" → "${action}". ` +
            `Valid actions for "${existing.status}": ${Object.keys(validTransitions[existing.status] || {}).join(", ") || "none"}`,
        },
        { status: 400 }
      );
    }

    // Build update data
    const updateData: Record<string, unknown> = {
      status: newStatus,
      reviewedBy: reviewedBy || existing.reviewedBy,
      reviewNotes: reviewNotes || existing.reviewNotes,
    };

    if (action === "review" || action === "approve") {
      updateData.reviewedAt = new Date();
    }

    if (action === "reject") {
      updateData.rejectionReason = rejectionReason || "Not meeting quality standards";
      updateData.reviewedAt = new Date();
    }

    if (action === "publish") {
      updateData.publishedAt = new Date();
    }

    if (externalId) {
      updateData.externalId = externalId;
    }

    const updated = await prisma.onboardingRequest.update({
      where: { id: requestId },
      data: updateData,
      include: {
        ingestionJobs: {
          orderBy: { createdAt: "desc" },
          take: 3,
        },
      },
    });

    return NextResponse.json({
      success: true,
      request: updated,
      transition: { from: existing.status, to: newStatus, action },
    });
  } catch (error) {
    console.error("[Admin Onboarding] PUT error:", error);
    return handleDbError(error, "update onboarding request");
  }
}

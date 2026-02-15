/**
 * =============================================================================
 * ADMIN APPROVE ONBOARDING — POST /api/admin/onboard/[id]/approve
 * =============================================================================
 *
 * Approves a pending onboarding request and triggers the full ingestion
 * orchestrator. The orchestrator probes for APIs, IIIF, and falls back
 * to web scraping, then populates Museum, Gallery, and MuseumObject rows.
 *
 * Auth: curator+ role (defense-in-depth — also enforced by middleware).
 *
 * Request body:
 *   { reviewedBy?: string, reviewNotes?: string, externalId?: string }
 *
 * Response:
 *   { success, transition, jobId, request }
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { handleDbError } from "@/lib/db-errors";
import { requireCurator, isGuardError } from "@/lib/auth/route-guards";
import { runIngestionOrchestrator } from "@/lib/ingestion/orchestrator";

// =============================================================================
// VALIDATION
// =============================================================================

const ApproveSchema = z.object({
  reviewedBy: z.string().max(200).optional(),
  reviewNotes: z.string().max(2000).optional(),
  externalId: z
    .string()
    .regex(/^[a-z0-9_-]+$/, "externalId must be lowercase alphanumeric with hyphens/underscores")
    .max(60)
    .optional(),
});

// =============================================================================
// POST — Approve and trigger ingestion
// =============================================================================

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  // ── Defense-in-depth: require curator+ regardless of middleware ──
  const guard = await requireCurator();
  if (isGuardError(guard)) return guard;

  try {
    const { id } = await params;

    // ── Validate body ──
    const rawBody = await request.json().catch(() => ({}));
    const parseResult = ApproveSchema.safeParse(rawBody);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation failed",
          details: parseResult.error.issues.map((i) => ({
            field: i.path.join("."),
            message: i.message,
          })),
        },
        { status: 400 },
      );
    }

    const body = parseResult.data;

    // ── Fetch the onboarding request ──
    const existing = await prisma.onboardingRequest.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Onboarding request not found" },
        { status: 404 },
      );
    }

    // ── Validate state transition ──
    // Allow approve from "pending" or "reviewing"
    if (!["pending", "reviewing"].includes(existing.status)) {
      return NextResponse.json(
        {
          success: false,
          error: `Cannot approve request in "${existing.status}" state. Must be "pending" or "reviewing".`,
        },
        { status: 400 },
      );
    }

    // ── Generate externalId (slug) if not provided ──
    const externalId =
      body.externalId ||
      existing.externalId ||
      existing.museumName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 50);

    // ── Transition to "ingesting" ──
    const updated = await prisma.onboardingRequest.update({
      where: { id },
      data: {
        status: "ingesting",
        externalId,
        reviewedBy: body.reviewedBy || existing.reviewedBy,
        reviewNotes: body.reviewNotes || existing.reviewNotes,
        reviewedAt: new Date(),
      },
    });

    // ── Trigger the ingestion orchestrator (non-blocking) ──
    // We kick it off and return immediately. The orchestrator creates
    // its own IngestionJob and updates progress. The client can poll
    // GET /api/museum/onboard/[id] to track progress.
    const orchestratorPromise = runIngestionOrchestrator({
      onboardingRequestId: id,
      museumName: existing.museumName,
      city: existing.city,
      country: existing.country ?? undefined,
      officialWebsite: existing.officialWebsite,
      apiEndpoint: existing.apiEndpoint ?? undefined,
      iiifManifest: existing.iiifManifest ?? undefined,
      externalId,
    });

    // Don't await — let it run in the background
    orchestratorPromise.catch((err) => {
      console.error(
        `[Admin Approve] Orchestrator failed for ${id}:`,
        err instanceof Error ? err.message : String(err),
      );
    });

    return NextResponse.json({
      success: true,
      message: "Onboarding approved. Ingestion has started.",
      transition: { from: existing.status, to: "ingesting" },
      request: {
        id: updated.id,
        museumName: updated.museumName,
        externalId: updated.externalId,
        status: updated.status,
      },
    });
  } catch (error) {
    console.error("[Admin Approve] POST error:", error);
    return handleDbError(error, "approve onboarding request");
  }
}

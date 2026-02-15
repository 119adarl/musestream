/**
 * =============================================================================
 * MUSEUM ONBOARDING STATUS API — /api/museum/onboard/[id]
 * =============================================================================
 *
 * GET /api/museum/onboard/[id]  — Check onboarding request status by ID
 *
 * Returns the full request with its ingestion jobs, progress, and quality data.
 * This is the endpoint the "Request this museum" UI polls after submission.
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleDbError } from "@/lib/db-errors";

// =============================================================================
// GET — Check onboarding status by ID
// =============================================================================

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    const { id } = await params;

    if (!id || typeof id !== "string") {
      return NextResponse.json(
        { success: false, error: "Request ID is required" },
        { status: 400 },
      );
    }

    const onboardingRequest = await prisma.onboardingRequest.findUnique({
      where: { id },
      include: {
        ingestionJobs: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            source: true,
            status: true,
            progress: true,
            progressMessage: true,
            objectsFound: true,
            objectsIngested: true,
            galleriesFound: true,
            qualityScore: true,
            errorMessage: true,
            startedAt: true,
            completedAt: true,
            durationMs: true,
            createdAt: true,
          },
        },
      },
    });

    if (!onboardingRequest) {
      return NextResponse.json(
        { success: false, error: "Onboarding request not found" },
        { status: 404 },
      );
    }

    // Compute a human-readable status message
    const statusMessage = getStatusMessage(onboardingRequest.status);

    // Find the latest active ingestion job
    const activeJob = onboardingRequest.ingestionJobs.find(
      (j) => j.status === "running",
    );

    return NextResponse.json({
      success: true,
      request: {
        id: onboardingRequest.id,
        museumName: onboardingRequest.museumName,
        city: onboardingRequest.city,
        country: onboardingRequest.country,
        officialWebsite: onboardingRequest.officialWebsite,
        status: onboardingRequest.status,
        statusMessage,
        createdAt: onboardingRequest.createdAt,
        updatedAt: onboardingRequest.updatedAt,
        reviewedAt: onboardingRequest.reviewedAt,
        publishedAt: onboardingRequest.publishedAt,
      },
      jobs: onboardingRequest.ingestionJobs,
      activeJob: activeJob
        ? {
            id: activeJob.id,
            progress: activeJob.progress,
            progressMessage: activeJob.progressMessage,
            objectsFound: activeJob.objectsFound,
          }
        : null,
    });
  } catch (error) {
    console.error("[Onboard Status] GET error:", error);
    return handleDbError(error, "check onboarding status");
  }
}

// =============================================================================
// STATUS MESSAGE MAPPING
// =============================================================================

function getStatusMessage(status: string): string {
  switch (status) {
    case "pending":
      return "Your request has been received. Our team will review it shortly.";
    case "reviewing":
      return "An admin is reviewing your museum submission.";
    case "ingesting":
      return "We're importing museum data right now. This can take a few minutes.";
    case "ready":
      return "Museum data is ready! Awaiting final approval for publishing.";
    case "published":
      return "This museum is live! You can start a tour now.";
    case "rejected":
      return "This submission was not approved. See the notes for details.";
    default:
      return "Status unknown.";
  }
}

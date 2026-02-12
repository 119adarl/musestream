/**
 * =============================================================================
 * MUSEUM ONBOARDING PORTAL API
 * =============================================================================
 *
 * Self-service museum onboarding endpoint.
 * Allows submitting a new museum for ingestion and tracking its progress.
 *
 * POST /api/museum/onboard   — Submit a new museum for onboarding
 * GET  /api/museum/onboard   — Check onboarding status by ID or list recent
 *
 * Flow:
 * 1. User submits museum info (name, website, data source hints)
 * 2. System creates OnboardingRequest in "pending" state
 * 3. System auto-detects data sources (API, IIIF, scraper)
 * 4. Kicks off an IngestionJob if a source is found
 * 5. Quality scoring determines if admin review is needed
 * 6. Admin approves or requests changes
 * 7. Published to production
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { handleDbError } from "@/lib/db-errors";
import { scoreContentQuality, type QualityReport } from "@/lib/content-ingestion/quality-scoring";
import { deduplicateObjects } from "@/lib/content-ingestion/deduplication";
import { parseIIIFCollection } from "@/lib/content-ingestion/providers/iiif-parser";
import type { ObjectIngestionData, GalleryIngestionData, IngestionResult } from "@/lib/content-ingestion/types";

// =============================================================================
// POST — Submit a new museum for onboarding
// =============================================================================

interface OnboardRequest {
  museumName: string;
  city: string;
  country?: string;
  officialWebsite: string;
  apiEndpoint?: string;
  iiifManifest?: string;
  submittedBy?: string;
  notes?: string;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body: OnboardRequest = await request.json();

    // Validate required fields
    if (!body.museumName || !body.city || !body.officialWebsite) {
      return NextResponse.json(
        { success: false, error: "museumName, city, and officialWebsite are required" },
        { status: 400 }
      );
    }

    // Validate URL format
    try {
      new URL(body.officialWebsite);
    } catch {
      return NextResponse.json(
        { success: false, error: "officialWebsite must be a valid URL" },
        { status: 400 }
      );
    }

    // Check for duplicate submissions
    const existing = await prisma.onboardingRequest.findFirst({
      where: {
        officialWebsite: body.officialWebsite,
        status: { notIn: ["rejected"] },
      },
    });

    if (existing) {
      return NextResponse.json({
        success: true,
        message: "An onboarding request for this museum already exists",
        requestId: existing.id,
        status: existing.status,
        existingRequest: true,
      });
    }

    // Create onboarding request
    const onboardingRequest = await prisma.onboardingRequest.create({
      data: {
        museumName: body.museumName,
        city: body.city,
        country: body.country,
        officialWebsite: body.officialWebsite,
        apiEndpoint: body.apiEndpoint,
        iiifManifest: body.iiifManifest,
        hasPublicApi: !!body.apiEndpoint,
        submittedBy: body.submittedBy,
        notes: body.notes,
        status: "pending",
      },
    });

    // Auto-detect data sources and kick off probe job
    const probeResult = await probeDataSources(onboardingRequest.id, body);

    return NextResponse.json({
      success: true,
      message: "Museum submitted for onboarding",
      requestId: onboardingRequest.id,
      status: "pending",
      probe: probeResult,
    });
  } catch (error) {
    console.error("[Onboard] POST error:", error);
    return handleDbError(error, "submit onboarding request");
  }
}

// =============================================================================
// GET — Check onboarding status
// =============================================================================

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const requestId = searchParams.get("requestId");

    if (requestId) {
      const onboardingRequest = await prisma.onboardingRequest.findUnique({
        where: { id: requestId },
        include: {
          ingestionJobs: {
            orderBy: { createdAt: "desc" },
          },
        },
      });

      if (!onboardingRequest) {
        return NextResponse.json(
          { success: false, error: "Onboarding request not found" },
          { status: 404 }
        );
      }

      return NextResponse.json({
        success: true,
        request: onboardingRequest,
      });
    }

    // List recent requests
    const recentRequests = await prisma.onboardingRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        museumName: true,
        city: true,
        country: true,
        status: true,
        createdAt: true,
        _count: { select: { ingestionJobs: true } },
      },
    });

    return NextResponse.json({
      success: true,
      requests: recentRequests,
    });
  } catch (error) {
    console.error("[Onboard] GET error:", error);
    return handleDbError(error, "check onboarding status");
  }
}

// =============================================================================
// DATA SOURCE PROBING
// =============================================================================

interface ProbeResult {
  sourcesDetected: string[];
  iiifAvailable: boolean;
  apiAvailable: boolean;
  jobId?: string;
  estimatedObjects?: number;
  qualityReport?: QualityReport;
}

/**
 * Probe available data sources for a museum submission.
 * Creates an IngestionJob and attempts a lightweight ingestion.
 */
async function probeDataSources(
  requestId: string,
  body: OnboardRequest
): Promise<ProbeResult> {
  const sourcesDetected: string[] = [];
  let iiifAvailable = false;
  let apiAvailable = false;

  // Create a probe job
  const job = await prisma.ingestionJob.create({
    data: {
      onboardingRequestId: requestId,
      source: "probe",
      sourceUrl: body.officialWebsite,
      status: "running",
      startedAt: new Date(),
      progressMessage: "Probing data sources...",
    },
  });

  try {
    let objects: ObjectIngestionData[] = [];
    let galleries: GalleryIngestionData[] = [];

    // Probe 1: Check IIIF manifest
    if (body.iiifManifest) {
      try {
        const iiifResult = await parseIIIFCollection(body.iiifManifest, {
          maxManifests: 20,
          concurrency: 3,
        });

        if (iiifResult.objects.length > 0) {
          iiifAvailable = true;
          sourcesDetected.push("iiif");
          objects.push(...iiifResult.objects);
          galleries.push(...iiifResult.galleries);
        }
      } catch (err) {
        console.warn(`[Probe] IIIF probe failed:`, err instanceof Error ? err.message : String(err));
      }
    }

    // Probe 2: Check known API endpoint
    if (body.apiEndpoint) {
      try {
        const res = await fetch(body.apiEndpoint, {
          headers: { "User-Agent": "MuseStream/1.0 (Probe)" },
          signal: AbortSignal.timeout(5000),
        });

        if (res.ok) {
          apiAvailable = true;
          sourcesDetected.push("museum-api");
        }
      } catch {
        // API not reachable
      }
    }

    // Probe 3: Check for IIIF on the website (common patterns)
    if (!iiifAvailable && body.officialWebsite) {
      const commonIIIFPaths = [
        "/iiif/collection.json",
        "/api/iiif/collection",
        "/iiif/2/collection.json",
        "/iiif/presentation/v3/collection",
      ];

      for (const path of commonIIIFPaths) {
        try {
          const iiifUrl = new URL(path, body.officialWebsite).toString();
          const res = await fetch(iiifUrl, {
            headers: { Accept: "application/ld+json, application/json" },
            signal: AbortSignal.timeout(3000),
          });

          if (res.ok) {
            const data = await res.json();
            if (data.type === "Collection" || data["@type"] === "sc:Collection") {
              iiifAvailable = true;
              sourcesDetected.push("iiif-discovered");

              // Update the onboarding request with discovered IIIF URL
              await prisma.onboardingRequest.update({
                where: { id: requestId },
                data: { iiifManifest: iiifUrl },
              });
              break;
            }
          }
        } catch {
          // Path doesn't exist, try next
        }
      }
    }

    // If no API or IIIF, web scraper is the fallback
    if (sourcesDetected.length === 0) {
      sourcesDetected.push("web-scraper-fallback");
    }

    // Deduplicate if we have objects from multiple sources
    if (objects.length > 0) {
      const dedupResult = deduplicateObjects(objects);
      objects = dedupResult.objects;
    }

    // Score quality
    let qualityReport: QualityReport | undefined;
    if (objects.length > 0) {
      qualityReport = scoreContentQuality(objects, galleries);
    }

    // Update job
    await prisma.ingestionJob.update({
      where: { id: job.id },
      data: {
        status: "completed",
        completedAt: new Date(),
        objectsFound: objects.length,
        galleriesFound: galleries.length,
        qualityScore: qualityReport?.overallScore,
        qualityBreakdown: qualityReport?.dimensions
          ? Object.fromEntries(qualityReport.dimensions.map((d) => [d.name.toLowerCase(), d.score]))
          : undefined,
        progressMessage: `Probe complete: ${sourcesDetected.join(", ")}`,
        durationMs: Date.now() - (job.startedAt?.getTime() || Date.now()),
      },
    });

    return {
      sourcesDetected,
      iiifAvailable,
      apiAvailable,
      jobId: job.id,
      estimatedObjects: objects.length > 0 ? objects.length : undefined,
      qualityReport,
    };
  } catch (err) {
    await prisma.ingestionJob.update({
      where: { id: job.id },
      data: {
        status: "failed",
        completedAt: new Date(),
        errorMessage: err instanceof Error ? err.message : String(err),
      },
    });

    return {
      sourcesDetected,
      iiifAvailable,
      apiAvailable,
      jobId: job.id,
    };
  }
}

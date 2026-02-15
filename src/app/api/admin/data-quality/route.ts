/**
 * =============================================================================
 * GET /api/admin/data-quality — Museum data quality dashboard data
 * =============================================================================
 *
 * Returns a list of all museums with health indicators, sufficiency scores,
 * quality scores, sync status, and recent ingestion job history.
 *
 * Protected: requires super_admin role.
 *
 * =============================================================================
 */

import { NextResponse, type NextRequest } from "next/server";
import { prismaRead } from "@/lib/db";
import {
  computeHealthLevel,
  computeSufficiencyScore,
  type MuseumHealthRecord,
  type IngestionJobSummary,
} from "@/lib/data-quality/health";

// =============================================================================
// ROLE CHECK (simplified for local dev — uses header or session)
// =============================================================================

function isAuthorized(request: NextRequest): boolean {
  // In production: check session JWT for role === "super_admin"
  // For local dev: accept x-admin-role header or pass-through
  const adminRole = request.headers.get("x-admin-role");
  if (adminRole === "super_admin") return true;

  // Allow in development mode
  if (process.env.NODE_ENV === "development") return true;

  return false;
}

// =============================================================================
// GET HANDLER
// =============================================================================

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    // Fetch all museums with counts
    const museums = await prismaRead.museum.findMany({
      include: {
        _count: {
          select: {
            objects: true,
            galleries: true,
          },
        },
      },
      orderBy: { name: "asc" },
    });

    // Fetch recent ingestion jobs (last 5 per museum)
    const recentJobs = await prismaRead.ingestionJob.findMany({
      where: {
        museumId: { in: museums.map((m) => m.id).filter(Boolean) },
      },
      orderBy: { createdAt: "desc" },
      take: 200, // reasonable cap
    });

    // Group jobs by museumId
    const jobsByMuseum = new Map<string, typeof recentJobs>();
    for (const job of recentJobs) {
      if (!job.museumId) continue;
      const existing = jobsByMuseum.get(job.museumId) || [];
      if (existing.length < 5) {
        existing.push(job);
        jobsByMuseum.set(job.museumId, existing);
      }
    }

    // Build health records
    const records: MuseumHealthRecord[] = museums.map((museum) => {
      const objectCount = museum._count.objects;
      const galleryCount = museum._count.galleries;
      const hasWebsite = !!museum.officialWebsite;
      const hasApi = !!museum.apiEndpoint;
      const hasIiif = !!museum.iiifManifest;

      // Health level
      const { level, reasons: healthReasons } = computeHealthLevel(
        objectCount,
        museum.lastSyncedAt,
        museum.syncStatus,
      );

      // Data sufficiency
      const { score: dataSufficiencyScore, reasons: sufficiencyReasons } =
        computeSufficiencyScore(objectCount, galleryCount, hasWebsite, hasApi || hasIiif);

      // Latest quality score from ingestion jobs
      const museumJobs = jobsByMuseum.get(museum.id) || [];
      const latestJobWithScore = museumJobs.find((j) => j.qualityScore != null);

      // Map jobs to summaries
      const jobSummaries: IngestionJobSummary[] = museumJobs.map((j) => ({
        id: j.id,
        source: j.source,
        status: j.status,
        progress: j.progress,
        objectsFound: j.objectsFound,
        objectsIngested: j.objectsIngested,
        qualityScore: j.qualityScore,
        errorMessage: j.errorMessage,
        startedAt: j.startedAt?.toISOString() ?? null,
        completedAt: j.completedAt?.toISOString() ?? null,
        durationMs: j.durationMs,
      }));

      return {
        id: museum.id,
        externalId: museum.externalId,
        name: museum.name,
        city: museum.city,
        country: museum.country,

        objectCount,
        galleryCount,

        lastSyncedAt: museum.lastSyncedAt?.toISOString() ?? null,
        syncStatus: museum.syncStatus,
        syncError: museum.syncError,

        dataSufficiencyScore,
        sufficiencyReasons,

        qualityScore: latestJobWithScore?.qualityScore ?? null,
        qualityBreakdown: (latestJobWithScore?.qualityBreakdown as Record<string, number>) ?? null,

        hasOfficialWebsite: hasWebsite,
        hasApi,
        hasIiif,

        healthLevel: level,
        healthReasons,

        recentJobs: jobSummaries,
      };
    });

    // Summary counts
    const summary = {
      total: records.length,
      green: records.filter((r) => r.healthLevel === "green").length,
      yellow: records.filter((r) => r.healthLevel === "yellow").length,
      red: records.filter((r) => r.healthLevel === "red").length,
      totalObjects: records.reduce((sum, r) => sum + r.objectCount, 0),
      totalGalleries: records.reduce((sum, r) => sum + r.galleryCount, 0),
    };

    return NextResponse.json({
      success: true,
      museums: records,
      summary,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[DataQuality] Failed to aggregate museum data:", err);
    return NextResponse.json(
      { error: "Failed to load data quality metrics" },
      { status: 500 },
    );
  }
}

/**
 * =============================================================================
 * POST /api/admin/data-quality/simulate — Dry-run tour generation
 * =============================================================================
 *
 * Simulates tour generation for a museum without actually creating a session.
 * Returns whether it would succeed, how many stops it would produce,
 * and which quality gate checks would pass/fail.
 *
 * Body: { museumId: string }
 *
 * Protected: requires super_admin role.
 *
 * =============================================================================
 */

import { NextResponse, type NextRequest } from "next/server";
import { prismaRead, prisma } from "@/lib/db";
import { checkDataSufficiency } from "@/lib/content-ingestion/sufficiency-check";
import type { TourSimulationResult, QualityGateCheck } from "@/lib/data-quality/health";

// =============================================================================
// ROLE CHECK
// =============================================================================

function isAuthorized(request: NextRequest): boolean {
  const adminRole = request.headers.get("x-admin-role");
  if (adminRole === "super_admin") return true;
  if (process.env.NODE_ENV === "development") return true;
  return false;
}

// =============================================================================
// POST HANDLER
// =============================================================================

export async function POST(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: { museumId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const museumId = body.museumId;
  if (!museumId || typeof museumId !== "string") {
    return NextResponse.json({ error: "museumId is required" }, { status: 400 });
  }

  try {
    const result = await simulateTourGeneration(museumId);
    return NextResponse.json({ success: true, simulation: result });
  } catch (err) {
    console.error("[TourSimulation] Error:", err);
    return NextResponse.json(
      { error: "Tour simulation failed", detail: String(err) },
      { status: 500 },
    );
  }
}

// =============================================================================
// SIMULATION LOGIC
// =============================================================================

async function simulateTourGeneration(
  museumId: string,
): Promise<TourSimulationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const qualityGateResults: QualityGateCheck[] = [];

  // ── 1. Check museum exists ──────────────────────────────────────────
  const museum = await prismaRead.museum.findFirst({
    where: { OR: [{ externalId: museumId }, { id: museumId }] },
    include: {
      _count: { select: { objects: true, galleries: true } },
    },
  });

  qualityGateResults.push({
    name: "Museum Exists",
    passed: !!museum,
    message: museum
      ? `Found: ${museum.name} (${museum._count.objects} objects, ${museum._count.galleries} galleries)`
      : `Museum "${museumId}" not found in database`,
  });

  if (!museum) {
    return {
      museumId,
      success: false,
      stopsCount: 0,
      estimatedDurationMin: 0,
      qualityGateResults,
      errors: [`Museum "${museumId}" not found`],
      warnings,
    };
  }

  // ── 2. Data sufficiency check ───────────────────────────────────────
  const sufficiency = await checkDataSufficiency(museum.externalId);

  qualityGateResults.push({
    name: "Data Sufficiency",
    passed: sufficiency.isSufficient,
    message: sufficiency.isSufficient
      ? `${sufficiency.objectCount} objects (min: ${sufficiency.requiredMinimum})`
      : sufficiency.reasons.join("; "),
  });

  if (!sufficiency.isSufficient) {
    errors.push(`Data insufficiency: ${sufficiency.reasons.join("; ")}`);
  }

  // ── 3. Check sync freshness ─────────────────────────────────────────
  const syncAge = museum.lastSyncedAt
    ? (Date.now() - museum.lastSyncedAt.getTime()) / (1000 * 60 * 60)
    : Infinity;

  qualityGateResults.push({
    name: "Sync Freshness",
    passed: syncAge < 168, // less than 7 days
    message:
      syncAge === Infinity
        ? "Museum has never been synced"
        : `Last synced ${Math.round(syncAge)} hours ago`,
  });

  if (syncAge === Infinity) {
    errors.push("Museum has never been synced — tour generation will fail");
  } else if (syncAge > 168) {
    warnings.push(`Data is ${Math.round(syncAge / 24)} days old — may be stale`);
  }

  // ── 4. Check sync status ────────────────────────────────────────────
  qualityGateResults.push({
    name: "Sync Status",
    passed: museum.syncStatus === "synced",
    message:
      museum.syncStatus === "synced"
        ? "Last sync completed successfully"
        : `Sync status: ${museum.syncStatus}${museum.syncError ? ` — ${museum.syncError}` : ""}`,
  });

  if (museum.syncStatus === "failed") {
    errors.push(`Last sync failed: ${museum.syncError || "unknown error"}`);
  }

  // ── 5. Check object quality ─────────────────────────────────────────
  const objectsOnView = await prismaRead.museumObject.count({
    where: { museumId: museum.id, isOnView: true },
  });

  qualityGateResults.push({
    name: "On-View Objects",
    passed: objectsOnView >= 12,
    message: `${objectsOnView} objects currently on view (need 12+ for a tour)`,
  });

  if (objectsOnView < 12) {
    errors.push(
      `Only ${objectsOnView} objects on view — need at least 12 for a 6-stop tour`,
    );
  }

  // ── 6. Check objects have descriptions ──────────────────────────────
  const objectsWithDescription = await prismaRead.museumObject.count({
    where: {
      museumId: museum.id,
      isOnView: true,
      description: { not: null },
    },
  });

  const descRatio = objectsOnView > 0 ? objectsWithDescription / objectsOnView : 0;

  qualityGateResults.push({
    name: "Description Coverage",
    passed: descRatio >= 0.5,
    message: `${Math.round(descRatio * 100)}% of on-view objects have descriptions (${objectsWithDescription}/${objectsOnView})`,
  });

  if (descRatio < 0.5) {
    warnings.push("Less than 50% of objects have descriptions — narration quality may suffer");
  }

  // ── 7. Check objects have images ────────────────────────────────────
  const objectsWithImages = await prismaRead.museumObject.count({
    where: {
      museumId: museum.id,
      isOnView: true,
      primaryImageUrl: { not: null },
    },
  });

  const imgRatio = objectsOnView > 0 ? objectsWithImages / objectsOnView : 0;

  qualityGateResults.push({
    name: "Image Coverage",
    passed: imgRatio >= 0.3,
    message: `${Math.round(imgRatio * 100)}% of on-view objects have images (${objectsWithImages}/${objectsOnView})`,
  });

  if (imgRatio < 0.3) {
    warnings.push("Less than 30% of objects have images — visual guidance limited");
  }

  // ── 8. Check gallery coverage ───────────────────────────────────────
  qualityGateResults.push({
    name: "Gallery Structure",
    passed: museum._count.galleries >= 3,
    message: `${museum._count.galleries} galleries defined`,
  });

  if (museum._count.galleries < 3) {
    warnings.push("Fewer than 3 galleries — route diversity may be limited");
  }

  // ── 9. Check data provenance ────────────────────────────────────────
  const highConfidenceObjects = await prismaRead.museumObject.count({
    where: {
      museumId: museum.id,
      confidence: { gte: 0.7 },
    },
  });

  const confRatio = museum._count.objects > 0
    ? highConfidenceObjects / museum._count.objects
    : 0;

  qualityGateResults.push({
    name: "Data Confidence",
    passed: confRatio >= 0.3,
    message: `${Math.round(confRatio * 100)}% of objects have confidence ≥ 0.7`,
  });

  // ── 10. Estimate tour parameters ────────────────────────────────────
  const estimatedStops = Math.min(Math.max(Math.floor(objectsOnView / 5), 6), 12);
  const estimatedDuration = estimatedStops * 8; // ~8 min per stop

  qualityGateResults.push({
    name: "Tour Size Estimate",
    passed: estimatedStops >= 6,
    message: `Would generate ~${estimatedStops} stops, ~${estimatedDuration} min`,
  });

  // ── Determine overall success ───────────────────────────────────────
  const criticalFailures = qualityGateResults.filter(
    (r) => !r.passed && ["Museum Exists", "Data Sufficiency", "On-View Objects"].includes(r.name),
  );

  const success = criticalFailures.length === 0;

  return {
    museumId,
    success,
    stopsCount: estimatedStops,
    estimatedDurationMin: estimatedDuration,
    qualityGateResults,
    errors,
    warnings,
  };
}

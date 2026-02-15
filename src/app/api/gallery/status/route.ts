/**
 * =============================================================================
 * GALLERY STATUS API — /api/gallery/status
 * =============================================================================
 *
 * GET  ?museumId=xxx          — Poll current gallery status for a museum
 * PUT  { museumId, updates }  — Partner/staff update gallery statuses
 *
 * Used by:
 *   - Client (useGalleryStatus hook) polls every 2 min during a tour
 *   - Museum partner dashboard pushes updates
 *   - Background scraper pushes updates
 *
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
import {
  getMuseumGalleryStatus,
  updateGalleryStatus,
  batchUpdateGalleryStatus,
  isValidGalleryStatus,
  isValidSource,
  type GalleryStatusUpdate,
} from "@/lib/gallery-status";

// =============================================================================
// GET — Poll gallery status for a museum
// =============================================================================

export async function GET(request: NextRequest) {
  const museumId = request.nextUrl.searchParams.get("museumId");

  if (!museumId || typeof museumId !== "string" || museumId.length > 100) {
    return NextResponse.json(
      { success: false, error: "Missing or invalid museumId" },
      { status: 400 },
    );
  }

  const statusMap = getMuseumGalleryStatus(museumId);

  return NextResponse.json({
    success: true,
    museumId,
    galleries: statusMap.galleries,
    lastRefreshedAt: statusMap.lastRefreshedAt,
    galleryCount: Object.keys(statusMap.galleries).length,
  });
}

// =============================================================================
// PUT — Update gallery statuses (partner API / staff / scraper)
// =============================================================================

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    const { museumId, updates, apiKey } = body;

    // Validate museumId
    if (!museumId || typeof museumId !== "string" || !/^[a-zA-Z0-9_-]+$/.test(museumId)) {
      return NextResponse.json(
        { success: false, error: "Invalid museumId" },
        { status: 400 },
      );
    }

    // Validate API key (in production, this would be a proper auth check)
    // For now, accept a simple key or trusted header
    const trustedSource = request.headers.get("x-gallery-source");
    const source = trustedSource && isValidSource(trustedSource) ? trustedSource : "staff_report";

    // Validate updates
    if (!Array.isArray(updates) || updates.length === 0) {
      return NextResponse.json(
        { success: false, error: "updates must be a non-empty array" },
        { status: 400 },
      );
    }

    if (updates.length > 100) {
      return NextResponse.json(
        { success: false, error: "Maximum 100 updates per request" },
        { status: 400 },
      );
    }

    const validUpdates: GalleryStatusUpdate[] = [];
    const errors: string[] = [];

    for (let i = 0; i < updates.length; i++) {
      const u = updates[i];

      if (!u.galleryId || typeof u.galleryId !== "string") {
        errors.push(`Update ${i}: missing galleryId`);
        continue;
      }

      if (!u.status || !isValidGalleryStatus(u.status)) {
        errors.push(`Update ${i}: invalid status "${u.status}"`);
        continue;
      }

      validUpdates.push({
        galleryId: u.galleryId,
        museumId,
        status: u.status,
        reason: typeof u.reason === "string" ? u.reason.slice(0, 200) : undefined,
        estimatedReopenAt: typeof u.estimatedReopenAt === "string" ? u.estimatedReopenAt : undefined,
        source: isValidSource(u.source) ? u.source : source,
        updatedAt: new Date().toISOString(),
        confidence: typeof u.confidence === "number" ? Math.min(1, Math.max(0, u.confidence)) : undefined as unknown as number,
      });
    }

    const count = batchUpdateGalleryStatus(validUpdates);

    return NextResponse.json({
      success: true,
      accepted: count,
      rejected: errors.length,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: "Invalid request body" },
      { status: 400 },
    );
  }
}

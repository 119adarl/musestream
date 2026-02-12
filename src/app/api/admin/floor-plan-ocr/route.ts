/**
 * =============================================================================
 * FLOOR PLAN OCR API
 * =============================================================================
 *
 * POST /api/admin/floor-plan-ocr
 *   Process a floor plan image through the OCR pipeline.
 *   Returns detected text regions with bounding boxes for manual verification.
 *
 * PUT /api/admin/floor-plan-ocr
 *   Submit verified/edited OCR results to create gallery records.
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { processFloorPlan, buildVerificationPayload } from "@/lib/content-ingestion/floor-plan-ocr";
import { handleDbError } from "@/lib/db-errors";
import { requireAdmin, isGuardError } from "@/lib/auth/route-guards";

// =============================================================================
// POST — Process floor plan image
// =============================================================================

export async function POST(request: NextRequest): Promise<NextResponse> {
  // ── Defense-in-depth: require museum_admin+ regardless of middleware ──
  const guard = await requireAdmin();
  if (isGuardError(guard)) return guard;

  try {
    const body = await request.json();
    const { imageUrl, museumId, language, imageWidth, imageHeight } = body;

    if (!imageUrl) {
      return NextResponse.json(
        { success: false, error: "imageUrl is required" },
        { status: 400 }
      );
    }

    const ocrResult = await processFloorPlan(imageUrl, {
      language: language || "eng",
      imageWidth: imageWidth || 0,
      imageHeight: imageHeight || 0,
    });

    if (!ocrResult.success) {
      return NextResponse.json(
        { success: false, error: ocrResult.error, warnings: ocrResult.warnings },
        { status: 422 }
      );
    }

    const payload = buildVerificationPayload(ocrResult, imageUrl);

    return NextResponse.json({
      success: true,
      museumId: museumId || null,
      payload,
      stats: {
        totalRegions: ocrResult.regions.length,
        galleriesDetected: ocrResult.galleries.length,
        needsVerification: ocrResult.needsVerification.length,
        averageConfidence: ocrResult.averageConfidence,
        processingTimeMs: ocrResult.processingTimeMs,
      },
    });
  } catch (error) {
    console.error("[Floor Plan OCR] POST error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to process floor plan" },
      { status: 500 }
    );
  }
}

// =============================================================================
// PUT — Commit verified OCR results
// =============================================================================

interface VerifiedGallery {
  name: string;
  galleryNumber?: string;
  floor?: string;
  wing?: string;
  description?: string;
}

export async function PUT(request: NextRequest): Promise<NextResponse> {
  // ── Defense-in-depth: require museum_admin+ regardless of middleware ──
  const guard = await requireAdmin();
  if (isGuardError(guard)) return guard;

  try {
    const body = await request.json();
    const { museumId, galleries } = body as {
      museumId: string;
      galleries: VerifiedGallery[];
    };

    if (!museumId || !galleries?.length) {
      return NextResponse.json(
        { success: false, error: "museumId and galleries are required" },
        { status: 400 }
      );
    }

    // Verify museum exists
    const museum = await prisma.museum.findFirst({
      where: { OR: [{ id: museumId }, { externalId: museumId }] },
    });

    if (!museum) {
      return NextResponse.json(
        { success: false, error: "Museum not found" },
        { status: 404 }
      );
    }

    // Create gallery records
    const created = await Promise.all(
      galleries.map((g) =>
        prisma.gallery.create({
          data: {
            museumId: museum.id,
            name: g.name,
            galleryNumber: g.galleryNumber,
            floor: g.floor,
            wing: g.wing,
            description: g.description || `Added from floor plan OCR`,
          },
        })
      )
    );

    // Update museum gallery count
    const galleryCount = await prisma.gallery.count({
      where: { museumId: museum.id },
    });

    await prisma.museum.update({
      where: { id: museum.id },
      data: { galleryCount },
    });

    return NextResponse.json({
      success: true,
      galleriesCreated: created.length,
      totalGalleries: galleryCount,
    });
  } catch (error) {
    console.error("[Floor Plan OCR] PUT error:", error);
    return handleDbError(error, "commit floor plan OCR results");
  }
}

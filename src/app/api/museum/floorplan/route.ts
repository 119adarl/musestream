/**
 * =============================================================================
 * FLOORPLAN API
 * =============================================================================
 * 
 * Manage museum floorplan images and stop pin locations.
 * 
 * ENDPOINTS:
 * - GET:    Fetch floorplans for a museum
 * - POST:   Add/update a floorplan image
 * - PATCH:  Update stop pin locations
 * - DELETE: Remove a floorplan
 */

import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";
import { createClient } from "@libsql/client";

// Initialize Prisma with libSQL adapter
const libsql = createClient({
  url: process.env.TURSO_DATABASE_URL || "file:prisma/dev.db",
  authToken: process.env.TURSO_AUTH_TOKEN,
});
const adapter = new PrismaLibSQL(libsql);
const prisma = new PrismaClient({ adapter });

// =============================================================================
// TYPES
// =============================================================================

interface FloorplanInput {
  floor: string;
  floorLabel?: string;
  floorOrder?: number;
  imageUrl: string;
  imageWidth: number;
  imageHeight: number;
  wingName?: string;
  description?: string;
}

interface PinUpdateInput {
  objectId?: string;     // MuseumObject ID
  stopId?: string;       // VisitPlanStop ID
  pinFloor: string;
  pinX: number;          // 0-1 normalized
  pinY: number;          // 0-1 normalized
  verified?: boolean;
}

// =============================================================================
// GET - Fetch floorplans for a museum
// =============================================================================

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const museumId = searchParams.get("museumId");
    
    if (!museumId) {
      return NextResponse.json(
        { success: false, error: "museumId is required" },
        { status: 400 }
      );
    }
    
    // Fetch museum with floorplans
    const museum = await prisma.museum.findFirst({
      where: {
        OR: [
          { id: museumId },
          { externalId: museumId },
        ],
      },
      include: {
        floorplans: {
          orderBy: { floorOrder: "asc" },
        },
      },
    });
    
    if (!museum) {
      return NextResponse.json(
        { success: false, error: "Museum not found" },
        { status: 404 }
      );
    }
    
    // Optionally fetch objects with pins for this museum
    const includeObjects = searchParams.get("includeObjects") === "true";
    let objectsWithPins: Array<{
      id: string;
      title: string;
      pinFloor: string | null;
      pinX: number | null;
      pinY: number | null;
      pinVerified: boolean;
    }> = [];
    
    if (includeObjects) {
      objectsWithPins = await prisma.museumObject.findMany({
        where: {
          museumId: museum.id,
          pinFloor: { not: null },
        },
        select: {
          id: true,
          title: true,
          pinFloor: true,
          pinX: true,
          pinY: true,
          pinVerified: true,
        },
      });
    }
    
    return NextResponse.json({
      success: true,
      museum: {
        id: museum.id,
        externalId: museum.externalId,
        name: museum.name,
      },
      floorplans: museum.floorplans.map((fp) => ({
        id: fp.id,
        floor: fp.floor,
        floorLabel: fp.floorLabel,
        floorOrder: fp.floorOrder,
        imageUrl: fp.imageUrl,
        imageWidth: fp.imageWidth,
        imageHeight: fp.imageHeight,
        wingName: fp.wingName,
        description: fp.description,
      })),
      objectsWithPins: includeObjects ? objectsWithPins : undefined,
    });
    
  } catch (error) {
    console.error("[Floorplan API] GET error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch floorplans" },
      { status: 500 }
    );
  }
}

// =============================================================================
// POST - Add or update a floorplan
// =============================================================================

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const { museumId, floorplan } = body as {
      museumId: string;
      floorplan: FloorplanInput;
    };
    
    if (!museumId || !floorplan) {
      return NextResponse.json(
        { success: false, error: "museumId and floorplan are required" },
        { status: 400 }
      );
    }
    
    // Validate floorplan data
    if (!floorplan.floor || !floorplan.imageUrl || !floorplan.imageWidth || !floorplan.imageHeight) {
      return NextResponse.json(
        { success: false, error: "floor, imageUrl, imageWidth, imageHeight are required" },
        { status: 400 }
      );
    }
    
    // Find museum
    const museum = await prisma.museum.findFirst({
      where: {
        OR: [
          { id: museumId },
          { externalId: museumId },
        ],
      },
    });
    
    if (!museum) {
      return NextResponse.json(
        { success: false, error: "Museum not found" },
        { status: 404 }
      );
    }
    
    // Upsert floorplan
    const result = await prisma.floorplanImage.upsert({
      where: {
        museumId_floor: {
          museumId: museum.id,
          floor: floorplan.floor,
        },
      },
      create: {
        museumId: museum.id,
        floor: floorplan.floor,
        floorLabel: floorplan.floorLabel || `Floor ${floorplan.floor}`,
        floorOrder: floorplan.floorOrder || 0,
        imageUrl: floorplan.imageUrl,
        imageWidth: floorplan.imageWidth,
        imageHeight: floorplan.imageHeight,
        wingName: floorplan.wingName,
        description: floorplan.description,
      },
      update: {
        floorLabel: floorplan.floorLabel,
        floorOrder: floorplan.floorOrder,
        imageUrl: floorplan.imageUrl,
        imageWidth: floorplan.imageWidth,
        imageHeight: floorplan.imageHeight,
        wingName: floorplan.wingName,
        description: floorplan.description,
      },
    });
    
    return NextResponse.json({
      success: true,
      floorplan: {
        id: result.id,
        floor: result.floor,
        floorLabel: result.floorLabel,
        floorOrder: result.floorOrder,
        imageUrl: result.imageUrl,
        imageWidth: result.imageWidth,
        imageHeight: result.imageHeight,
      },
    });
    
  } catch (error) {
    console.error("[Floorplan API] POST error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to save floorplan" },
      { status: 500 }
    );
  }
}

// =============================================================================
// PATCH - Update pin locations
// =============================================================================

export async function PATCH(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const { pins } = body as { pins: PinUpdateInput[] };
    
    if (!pins || !Array.isArray(pins)) {
      return NextResponse.json(
        { success: false, error: "pins array is required" },
        { status: 400 }
      );
    }
    
    const results = {
      objectsUpdated: 0,
      stopsUpdated: 0,
      errors: [] as string[],
    };
    
    for (const pin of pins) {
      // Validate pin coordinates
      if (pin.pinX < 0 || pin.pinX > 1 || pin.pinY < 0 || pin.pinY > 1) {
        results.errors.push(`Invalid coordinates for pin: x=${pin.pinX}, y=${pin.pinY}`);
        continue;
      }
      
      try {
        if (pin.objectId) {
          // Update MuseumObject pin
          await prisma.museumObject.update({
            where: { id: pin.objectId },
            data: {
              pinFloor: pin.pinFloor,
              pinX: pin.pinX,
              pinY: pin.pinY,
              pinVerified: pin.verified ?? false,
            },
          });
          results.objectsUpdated++;
        }
        
        if (pin.stopId) {
          // Update VisitPlanStop pin
          await prisma.visitPlanStop.update({
            where: { id: pin.stopId },
            data: {
              pinFloor: pin.pinFloor,
              pinX: pin.pinX,
              pinY: pin.pinY,
            },
          });
          results.stopsUpdated++;
        }
      } catch (err) {
        console.error("[floorplan] pin update error:", err instanceof Error ? err.message : err);
        results.errors.push("Failed to update pin");
      }
    }
    
    return NextResponse.json({
      success: results.errors.length === 0,
      ...results,
    });
    
  } catch (error) {
    console.error("[Floorplan API] PATCH error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to update pins" },
      { status: 500 }
    );
  }
}

// =============================================================================
// DELETE - Remove a floorplan
// =============================================================================

export async function DELETE(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const floorplanId = searchParams.get("id");
    
    if (!floorplanId) {
      return NextResponse.json(
        { success: false, error: "id is required" },
        { status: 400 }
      );
    }
    
    await prisma.floorplanImage.delete({
      where: { id: floorplanId },
    });
    
    return NextResponse.json({
      success: true,
      message: "Floorplan deleted",
    });
    
  } catch (error) {
    console.error("[Floorplan API] DELETE error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete floorplan" },
      { status: 500 }
    );
  }
}

/**
 * =============================================================================
 * QR ANCHOR API
 * =============================================================================
 * 
 * Manage QR anchors for museum navigation.
 * QR codes placed at key junctions help visitors set their current location.
 * 
 * ENDPOINTS:
 * - GET:    Fetch QR anchors for a museum, or resolve a single code
 * - POST:   Create/update a QR anchor
 * - DELETE: Remove a QR anchor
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

export interface QrAnchorData {
  id: string;
  code: string;
  floor: string;
  locationName: string;
  locationHint?: string;
  pinX?: number;
  pinY?: number;
  nearbyGalleries?: string[];
  directions?: Record<string, string>;
  isActive: boolean;
}

interface QrAnchorInput {
  code: string;
  floor: string;
  locationName: string;
  locationHint?: string;
  pinX?: number;
  pinY?: number;
  nearbyGalleries?: string[];
  directions?: Record<string, string>;
  isActive?: boolean;
}

interface DirectionToStop {
  stopId: string;
  stopTitle: string;
  sectionHint: string;
  direction: string;
  estimatedMinutes: number;
}

// =============================================================================
// GET - Fetch QR anchors or resolve a code
// =============================================================================

export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const museumId = searchParams.get("museumId");
    const code = searchParams.get("code");
    const visitPlanId = searchParams.get("visitPlanId");
    
    // Resolve a specific QR code (validate: max 200 chars, alphanumeric + common URL chars)
    if (code && code.length <= 200 && /^[a-zA-Z0-9_\-.:/@]+$/.test(code)) {
      const anchor = await prisma.qrAnchor.findFirst({
        where: {
          code,
          isActive: true,
        },
        include: {
          museum: {
            select: {
              id: true,
              externalId: true,
              name: true,
            },
          },
        },
      });
      
      if (!anchor) {
        return NextResponse.json(
          { success: false, error: "QR code not recognized" },
          { status: 404 }
        );
      }
      
      // Parse JSON fields
      const nearbyGalleries = anchor.nearbyGalleries 
        ? JSON.parse(anchor.nearbyGalleries) 
        : [];
      const directions = anchor.directions 
        ? JSON.parse(anchor.directions) 
        : {};
      
      // If visitPlanId provided, calculate directions to upcoming stops
      let directionsToStops: DirectionToStop[] = [];
      if (visitPlanId) {
        directionsToStops = await calculateDirectionsToStops(
          anchor,
          visitPlanId,
          directions
        );
      }
      
      const anchorData: QrAnchorData = {
        id: anchor.id,
        code: anchor.code,
        floor: anchor.floor,
        locationName: anchor.locationName,
        locationHint: anchor.locationHint || undefined,
        pinX: anchor.pinX || undefined,
        pinY: anchor.pinY || undefined,
        nearbyGalleries,
        directions,
        isActive: anchor.isActive,
      };
      
      return NextResponse.json({
        success: true,
        anchor: anchorData,
        museum: anchor.museum,
        directionsToStops,
      });
    }
    
    // Fetch all anchors for a museum
    if (!museumId) {
      return NextResponse.json(
        { success: false, error: "museumId or code is required" },
        { status: 400 }
      );
    }
    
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
    
    const anchors = await prisma.qrAnchor.findMany({
      where: { museumId: museum.id },
      orderBy: [
        { floor: "asc" },
        { locationName: "asc" },
      ],
    });
    
    const anchorData: QrAnchorData[] = anchors.map((a) => ({
      id: a.id,
      code: a.code,
      floor: a.floor,
      locationName: a.locationName,
      locationHint: a.locationHint || undefined,
      pinX: a.pinX || undefined,
      pinY: a.pinY || undefined,
      nearbyGalleries: a.nearbyGalleries ? JSON.parse(a.nearbyGalleries) : [],
      directions: a.directions ? JSON.parse(a.directions) : {},
      isActive: a.isActive,
    }));
    
    return NextResponse.json({
      success: true,
      museum: {
        id: museum.id,
        externalId: museum.externalId,
        name: museum.name,
      },
      anchors: anchorData,
    });
    
  } catch (error) {
    console.error("[QR Anchor API] GET error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch QR anchors" },
      { status: 500 }
    );
  }
}

// =============================================================================
// POST - Create or update a QR anchor
// =============================================================================

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const { museumId, anchor } = body as {
      museumId: string;
      anchor: QrAnchorInput;
    };
    
    if (!museumId || !anchor) {
      return NextResponse.json(
        { success: false, error: "museumId and anchor are required" },
        { status: 400 }
      );
    }
    
    if (!anchor.code || !anchor.floor || !anchor.locationName) {
      return NextResponse.json(
        { success: false, error: "code, floor, and locationName are required" },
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
    
    // Upsert anchor
    const result = await prisma.qrAnchor.upsert({
      where: {
        museumId_code: {
          museumId: museum.id,
          code: anchor.code,
        },
      },
      create: {
        museumId: museum.id,
        code: anchor.code,
        floor: anchor.floor,
        locationName: anchor.locationName,
        locationHint: anchor.locationHint,
        pinX: anchor.pinX,
        pinY: anchor.pinY,
        nearbyGalleries: anchor.nearbyGalleries 
          ? JSON.stringify(anchor.nearbyGalleries) 
          : null,
        directions: anchor.directions 
          ? JSON.stringify(anchor.directions) 
          : null,
        isActive: anchor.isActive ?? true,
      },
      update: {
        floor: anchor.floor,
        locationName: anchor.locationName,
        locationHint: anchor.locationHint,
        pinX: anchor.pinX,
        pinY: anchor.pinY,
        nearbyGalleries: anchor.nearbyGalleries 
          ? JSON.stringify(anchor.nearbyGalleries) 
          : null,
        directions: anchor.directions 
          ? JSON.stringify(anchor.directions) 
          : null,
        isActive: anchor.isActive ?? true,
      },
    });
    
    return NextResponse.json({
      success: true,
      anchor: {
        id: result.id,
        code: result.code,
        floor: result.floor,
        locationName: result.locationName,
        locationHint: result.locationHint,
        isActive: result.isActive,
      },
    });
    
  } catch (error) {
    console.error("[QR Anchor API] POST error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to save QR anchor" },
      { status: 500 }
    );
  }
}

// =============================================================================
// DELETE - Remove a QR anchor
// =============================================================================

export async function DELETE(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = new URL(request.url);
    const anchorId = searchParams.get("id");
    
    if (!anchorId) {
      return NextResponse.json(
        { success: false, error: "id is required" },
        { status: 400 }
      );
    }
    
    await prisma.qrAnchor.delete({
      where: { id: anchorId },
    });
    
    return NextResponse.json({
      success: true,
      message: "QR anchor deleted",
    });
    
  } catch (error) {
    console.error("[QR Anchor API] DELETE error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to delete QR anchor" },
      { status: 500 }
    );
  }
}

// =============================================================================
// HELPERS
// =============================================================================

/**
 * Calculate directions from current anchor to upcoming stops in visit plan
 */
async function calculateDirectionsToStops(
  anchor: {
    id: string;
    floor: string;
    locationName: string;
    directions: string | null;
  },
  visitPlanId: string,
  storedDirections: Record<string, string>
): Promise<DirectionToStop[]> {
  try {
    // Get visit plan with stops
    const visitPlan = await prisma.visitPlan.findUnique({
      where: { id: visitPlanId },
      include: {
        stops: {
          orderBy: { order: "asc" },
        },
      },
    });
    
    if (!visitPlan) return [];
    
    // Get upcoming stops (not yet visited - for simplicity, return all)
    const directions: DirectionToStop[] = [];
    
    for (const stop of visitPlan.stops) {
      // Check if we have stored directions to this stop's section
      const sectionKey = stop.sectionHint.toLowerCase().replace(/\s+/g, "-");
      const galleryMatch = stop.sectionHint.match(/gallery\s*(\d+)/i);
      const galleryKey = galleryMatch ? `gallery-${galleryMatch[1]}` : null;
      
      let direction = "";
      let estimatedMinutes = 2; // Default estimate
      
      // Look for matching directions in stored data
      if (galleryKey && storedDirections[galleryKey]) {
        direction = storedDirections[galleryKey];
      } else if (storedDirections[sectionKey]) {
        direction = storedDirections[sectionKey];
      } else {
        // Generate a basic direction based on floor
        const stopFloor = stop.pinFloor || "1";
        if (stopFloor !== anchor.floor) {
          direction = `Head to floor ${stopFloor}, then look for ${stop.sectionHint}`;
          estimatedMinutes = 4;
        } else {
          direction = `Continue to ${stop.sectionHint}`;
        }
      }
      
      directions.push({
        stopId: stop.id,
        stopTitle: stop.title,
        sectionHint: stop.sectionHint,
        direction,
        estimatedMinutes,
      });
    }
    
    return directions;
    
  } catch (error) {
    console.error("[QR Anchor] Failed to calculate directions:", error);
    return [];
  }
}

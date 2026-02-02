import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

/**
 * Find nearest museum to given coordinates.
 * Used for quick-start auto-detection.
 */
export async function POST(req: NextRequest) {
  try {
    const { lat, lng } = await req.json();
    
    if (!lat || !lng) {
      return NextResponse.json({
        success: false,
        error: "Missing coordinates",
      }, { status: 400 });
    }

    // Get all museums with coordinates
    const museums = await prisma.museum.findMany({
      where: {
        latitude: { not: null },
        longitude: { not: null },
      },
      select: {
        id: true,
        name: true,
        city: true,
        country: true,
        latitude: true,
        longitude: true,
        _count: {
          select: { objects: true },
        },
      },
    });

    if (museums.length === 0) {
      return NextResponse.json({
        success: false,
        error: "No museums with coordinates found",
      });
    }

    // Calculate distance to each museum (Haversine formula)
    const museumsWithDistance = museums.map((museum) => {
      const distance = calculateDistance(
        lat,
        lng,
        museum.latitude!,
        museum.longitude!
      );
      return { ...museum, distance };
    });

    // Sort by distance
    museumsWithDistance.sort((a, b) => a.distance - b.distance);

    // Get nearest museum that has objects (data)
    const nearestWithData = museumsWithDistance.find(m => m._count.objects >= 10);
    const nearest = nearestWithData || museumsWithDistance[0];

    // Only return if within reasonable distance (100km)
    if (nearest.distance > 100) {
      return NextResponse.json({
        success: false,
        error: "No museums found nearby",
        nearest: {
          id: nearest.id,
          name: nearest.name,
          city: nearest.city,
          country: nearest.country,
          distance: nearest.distance,
        },
      });
    }

    return NextResponse.json({
      success: true,
      museum: {
        id: nearest.id,
        name: nearest.name,
        city: nearest.city,
        country: nearest.country,
      },
      distance: nearest.distance,
    });
  } catch (error) {
    console.error("Nearby museum error:", error);
    return NextResponse.json({
      success: false,
      error: "Failed to find nearby museums",
    }, { status: 500 });
  }
}

/**
 * Haversine formula to calculate distance between two points in km
 */
function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371; // Radius of Earth in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg: number): number {
  return deg * (Math.PI / 180);
}

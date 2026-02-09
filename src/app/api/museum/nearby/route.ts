import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

/**
 * Known museum coordinates (geolocation was removed from DB schema).
 * Used for nearest-museum matching when the visitor shares their location.
 */
const MUSEUM_COORDS: Record<string, { lat: number; lng: number }> = {
  aic:     { lat: 41.8796, lng: -87.6237 },  // Art Institute of Chicago
  met:     { lat: 40.7794, lng: -73.9632 },  // The Metropolitan Museum of Art
  moma:    { lat: 40.7614, lng: -73.9776 },  // Museum of Modern Art
  louvre:  { lat: 48.8606, lng: 2.3376 },     // Musée du Louvre
  british: { lat: 51.5194, lng: -0.1270 },   // British Museum
  uffizi:  { lat: 43.7677, lng: 11.2553 },   // Uffizi Gallery
  prado:   { lat: 40.4138, lng: -3.6921 },   // Museo del Prado
  rijks:   { lat: 52.3600, lng: 4.8852 },    // Rijksmuseum
};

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

    // Get all museums from DB
    const museums = await prisma.museum.findMany({
      select: {
        id: true,
        externalId: true,
        name: true,
        city: true,
        country: true,
        _count: {
          select: { objects: true },
        },
      },
    });

    if (museums.length === 0) {
      return NextResponse.json({
        success: false,
        error: "No museums found",
      });
    }

    // Calculate distance using known coordinates lookup
    const museumsWithDistance = museums
      .filter((m) => MUSEUM_COORDS[m.externalId])
      .map((museum) => {
        const coords = MUSEUM_COORDS[museum.externalId];
        const distance = calculateDistance(lat, lng, coords.lat, coords.lng);
        return { ...museum, distance };
      });

    if (museumsWithDistance.length === 0) {
      // No coordinate data — return first museum with data
      const fallback = museums.find((m) => m._count.objects >= 10) || museums[0];
      return NextResponse.json({
        success: true,
        museum: {
          id: fallback.externalId,
          name: fallback.name,
          city: fallback.city,
          country: fallback.country,
        },
      });
    }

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
          id: nearest.externalId,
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
        id: nearest.externalId,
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

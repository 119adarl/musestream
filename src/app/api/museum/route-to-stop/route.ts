/**
 * =============================================================================
 * ROUTE TO STOP API
 * =============================================================================
 * 
 * Calculate a route from the current anchor to a tour stop.
 * Only works when anchor graph data exists for the museum.
 * 
 * ENDPOINT:
 * GET /api/museum/route-to-stop?museumId=xxx&fromAnchorId=yyy&toSection=zzz
 */

import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";
import { createClient } from "@libsql/client";
import {
  buildAnchorGraph,
  hasRoutingData,
  findRouteToStop,
  routeToSpokenDirections,
  findShortestPath,
  type AnchorNode,
  type AnchorEdge,
  type RouteStep,
} from "@/lib/anchor-routing";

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

interface RouteResponse {
  success: boolean;
  hasRoutingData: boolean;
  route?: RouteStep[];
  spokenDirections?: string;
  totalTimeSeconds?: number;
  stepCount?: number;
  fromAnchor?: {
    id: string;
    code: string;
    locationName: string;
  };
  toAnchor?: {
    id: string;
    code: string;
    locationName: string;
  };
  error?: string;
  noRouteReason?: string;
}

// =============================================================================
// GET - Calculate route
// =============================================================================

export async function GET(request: NextRequest): Promise<NextResponse<RouteResponse>> {
  try {
    const { searchParams } = new URL(request.url);
    const museumId = searchParams.get("museumId");
    const fromAnchorId = searchParams.get("fromAnchorId");
    const fromAnchorCode = searchParams.get("fromAnchorCode");
    const toSection = searchParams.get("toSection");
    const toAnchorId = searchParams.get("toAnchorId");
    const language = (searchParams.get("language") as "en" | "es" | "he") || "en";
    
    // Validate required params
    if (!museumId) {
      return NextResponse.json({
        success: false,
        hasRoutingData: false,
        error: "museumId is required",
      }, { status: 400 });
    }
    
    if (!fromAnchorId && !fromAnchorCode) {
      return NextResponse.json({
        success: false,
        hasRoutingData: false,
        error: "fromAnchorId or fromAnchorCode is required",
      }, { status: 400 });
    }
    
    if (!toSection && !toAnchorId) {
      return NextResponse.json({
        success: false,
        hasRoutingData: false,
        error: "toSection or toAnchorId is required",
      }, { status: 400 });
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
      return NextResponse.json({
        success: false,
        hasRoutingData: false,
        error: "Museum not found",
      }, { status: 404 });
    }
    
    // Fetch anchors and edges
    const anchors = await prisma.qrAnchor.findMany({
      where: {
        museumId: museum.id,
        isActive: true,
      },
    });
    
    const edges = await prisma.anchorEdge.findMany({
      where: {
        fromAnchor: { museumId: museum.id },
      },
    });
    
    // Convert to graph types
    const anchorNodes: AnchorNode[] = anchors.map((a) => ({
      id: a.id,
      code: a.code,
      floor: a.floor,
      locationName: a.locationName,
      locationHint: a.locationHint || undefined,
      nearestStopSection: a.nearestStopSection || undefined,
      pinX: a.pinX || undefined,
      pinY: a.pinY || undefined,
    }));
    
    const anchorEdges: AnchorEdge[] = edges.map((e) => ({
      id: e.id,
      fromAnchorId: e.fromAnchorId,
      toAnchorId: e.toAnchorId,
      walkingTimeSeconds: e.walkingTimeSeconds,
      distance: e.distance || undefined,
      direction: e.direction,
      reverseDirection: e.reverseDirection || undefined,
      bidirectional: e.bidirectional,
      edgeType: e.edgeType as "normal" | "stairs" | "elevator" | "ramp",
    }));
    
    // Build graph
    const graph = buildAnchorGraph(anchorNodes, anchorEdges);
    
    // Check if routing data exists
    if (!hasRoutingData(graph)) {
      return NextResponse.json({
        success: false,
        hasRoutingData: false,
        error: "No routing data available for this museum",
        noRouteReason: "no_graph",
      });
    }
    
    // Resolve from anchor
    let resolvedFromAnchorId = fromAnchorId;
    if (!resolvedFromAnchorId && fromAnchorCode) {
      const fromAnchor = anchors.find((a) => a.code === fromAnchorCode);
      if (!fromAnchor) {
        return NextResponse.json({
          success: false,
          hasRoutingData: true,
          error: `Anchor not found: ${fromAnchorCode}`,
          noRouteReason: "anchor_not_found",
        });
      }
      resolvedFromAnchorId = fromAnchor.id;
    }
    
    // Calculate route
    let routeResult;
    if (toAnchorId) {
      // Direct anchor-to-anchor routing
      routeResult = findShortestPath(graph, resolvedFromAnchorId!, toAnchorId);
    } else {
      // Route to stop section
      routeResult = findRouteToStop(graph, resolvedFromAnchorId!, toSection!);
    }
    
    if (!routeResult.success) {
      return NextResponse.json({
        success: false,
        hasRoutingData: true,
        error: routeResult.error,
        noRouteReason: routeResult.noRouteReason,
      });
    }
    
    // Generate spoken directions
    const spokenDirections = routeToSpokenDirections(routeResult.route || [], language);
    
    // Get anchor info for response
    const fromAnchor = graph.nodes.get(resolvedFromAnchorId!);
    const toAnchor = routeResult.route && routeResult.route.length > 0
      ? graph.nodes.get(routeResult.route[routeResult.route.length - 1].anchorId)
      : undefined;
    
    return NextResponse.json({
      success: true,
      hasRoutingData: true,
      route: routeResult.route,
      spokenDirections,
      totalTimeSeconds: routeResult.totalTimeSeconds,
      stepCount: routeResult.stepCount,
      fromAnchor: fromAnchor ? {
        id: fromAnchor.id,
        code: fromAnchor.code,
        locationName: fromAnchor.locationName,
      } : undefined,
      toAnchor: toAnchor ? {
        id: toAnchor.id,
        code: toAnchor.code,
        locationName: toAnchor.locationName,
      } : undefined,
    });
    
  } catch (error) {
    console.error("[Route API] Error:", error);
    return NextResponse.json({
      success: false,
      hasRoutingData: false,
      error: "Failed to calculate route",
    }, { status: 500 });
  }
}

// =============================================================================
// POST - Create/update anchor edges (admin)
// =============================================================================

interface EdgeInput {
  fromAnchorCode: string;
  toAnchorCode: string;
  walkingTimeSeconds: number;
  distance?: number;
  direction: string;
  reverseDirection?: string;
  bidirectional?: boolean;
  edgeType?: "normal" | "stairs" | "elevator" | "ramp";
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.json();
    const { museumId, edges } = body as {
      museumId: string;
      edges: EdgeInput[];
    };
    
    if (!museumId || !edges || !Array.isArray(edges)) {
      return NextResponse.json({
        success: false,
        error: "museumId and edges array are required",
      }, { status: 400 });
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
      return NextResponse.json({
        success: false,
        error: "Museum not found",
      }, { status: 404 });
    }
    
    // Get all anchors for this museum
    const anchors = await prisma.qrAnchor.findMany({
      where: { museumId: museum.id },
    });
    
    const anchorByCode = new Map(anchors.map((a) => [a.code, a]));
    
    const results = {
      created: 0,
      updated: 0,
      errors: [] as string[],
    };
    
    for (const edge of edges) {
      const fromAnchor = anchorByCode.get(edge.fromAnchorCode);
      const toAnchor = anchorByCode.get(edge.toAnchorCode);
      
      if (!fromAnchor) {
        results.errors.push(`From anchor not found: ${edge.fromAnchorCode}`);
        continue;
      }
      
      if (!toAnchor) {
        results.errors.push(`To anchor not found: ${edge.toAnchorCode}`);
        continue;
      }
      
      try {
        await prisma.anchorEdge.upsert({
          where: {
            fromAnchorId_toAnchorId: {
              fromAnchorId: fromAnchor.id,
              toAnchorId: toAnchor.id,
            },
          },
          create: {
            fromAnchorId: fromAnchor.id,
            toAnchorId: toAnchor.id,
            walkingTimeSeconds: edge.walkingTimeSeconds,
            distance: edge.distance,
            direction: edge.direction,
            reverseDirection: edge.reverseDirection,
            bidirectional: edge.bidirectional ?? true,
            edgeType: edge.edgeType ?? "normal",
          },
          update: {
            walkingTimeSeconds: edge.walkingTimeSeconds,
            distance: edge.distance,
            direction: edge.direction,
            reverseDirection: edge.reverseDirection,
            bidirectional: edge.bidirectional ?? true,
            edgeType: edge.edgeType ?? "normal",
          },
        });
        results.created++;
      } catch (err) {
        console.error("[route-to-stop] edge creation error:", err instanceof Error ? err.message : err);
        results.errors.push(`Failed to create edge ${edge.fromAnchorCode} → ${edge.toAnchorCode}`);
      }
    }
    
    return NextResponse.json({
      success: results.errors.length === 0,
      ...results,
    });
    
  } catch (error) {
    console.error("[Route API] POST Error:", error);
    return NextResponse.json({
      success: false,
      error: "Failed to create edges",
    }, { status: 500 });
  }
}

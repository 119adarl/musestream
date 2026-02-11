/**
 * =============================================================================
 * MUSEUM CONTENT INGESTION API - /api/museum/ingest
 * =============================================================================
 * 
 * Triggers content ingestion for a museum from official sources
 * 
 * POST: Run ingestion pipeline
 * GET: Check ingestion status and data sufficiency
 */

import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, commitRateLimitTicket, isRateLimited, RATE_LIMIT_INGEST } from "@/lib/rate-limit";
import {
  runIngestionPipeline,
  getIngestionProvider,
  listProviders,
  checkDataSufficiency,
  MIN_OBJECTS_FOR_TOUR,
  type PipelineResult,
} from "@/lib/content-ingestion";

// =============================================================================
// POST: Run ingestion
// =============================================================================

interface IngestRequest {
  museumId: string;
  forceRefresh?: boolean;
}

interface IngestResponse {
  success: boolean;
  museumId: string;
  museumName?: string;
  stats?: {
    galleriesFound: number;
    objectsFound: number;
    objectsOnView: number;
    syncDurationMs: number;
  };
  version?: number;
  sufficiency: {
    isSufficient: boolean;
    objectCount: number;
    requiredMinimum: number;
    galleryCount: number;
    reasons: string[];
    suggestions: string[];
  };
  error?: string;
  warnings?: string[];
}

export async function POST(request: NextRequest): Promise<NextResponse<IngestResponse>> {
  // ── Rate limiting: ingest is very expensive ──
  const rlResult = checkRateLimit(request, RATE_LIMIT_INGEST);
  if (isRateLimited(rlResult)) return rlResult as NextResponse<IngestResponse>;
  const rateLimitTicket = rlResult;

  try {
    const body = await request.json() as IngestRequest;
    const { museumId, forceRefresh = false } = body;
    
    if (!museumId || typeof museumId !== "string" || museumId.length > 100
        || !/^[a-zA-Z0-9_-]+$/.test(museumId)) {
      return NextResponse.json(
        {
          success: false,
          museumId: "",
          sufficiency: {
            isSufficient: false,
            objectCount: 0,
            requiredMinimum: MIN_OBJECTS_FOR_TOUR,
            galleryCount: 0,
            reasons: ["museumId is required"],
            suggestions: [],
          },
          error: "museumId is required",
        },
        { status: 400 }
      );
    }
    
    // Check if provider exists
    const provider = getIngestionProvider(museumId);
    if (!provider) {
      return NextResponse.json(
        {
          success: false,
          museumId,
          sufficiency: {
            isSufficient: false,
            objectCount: 0,
            requiredMinimum: MIN_OBJECTS_FOR_TOUR,
            galleryCount: 0,
            reasons: [`No ingestion provider for museum: ${museumId}`],
            suggestions: [
              "Check if the museum ID is correct",
              "View available providers: GET /api/museum/ingest?action=providers",
            ],
          },
          error: `No ingestion provider available for museum: ${museumId}`,
        },
        { status: 404 }
      );
    }
    
    console.log(`[Ingest API] Starting ingestion for ${museumId} (forceRefresh=${forceRefresh})`);
    
    // Run pipeline
    const result = await runIngestionPipeline(museumId, { forceRefresh });
    
    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          museumId,
          sufficiency: result.sufficiency,
          error: result.error,
          warnings: result.ingestion?.warnings,
        },
        { status: 500 }
      );
    }
    
    commitRateLimitTicket(rateLimitTicket);
    return NextResponse.json({
      success: true,
      museumId,
      museumName: result.ingestion?.museum?.name,
      stats: result.ingestion?.stats,
      version: result.version,
      sufficiency: {
        isSufficient: result.sufficiency.isSufficient,
        objectCount: result.sufficiency.objectCount,
        requiredMinimum: result.sufficiency.requiredMinimum,
        galleryCount: result.sufficiency.galleryCount,
        reasons: result.sufficiency.reasons,
        suggestions: result.sufficiency.suggestions,
      },
      warnings: result.ingestion?.warnings,
    });
    
  } catch (err) {
    console.error("[Ingest API] Error:", err);
    return NextResponse.json(
      {
        success: false,
        museumId: "",
        sufficiency: {
          isSufficient: false,
          objectCount: 0,
          requiredMinimum: MIN_OBJECTS_FOR_TOUR,
          galleryCount: 0,
          reasons: ["Internal server error"],
          suggestions: [],
        },
        error: "Internal server error",
      },
      { status: 500 }
    );
  }
}

// =============================================================================
// GET: Check status or list providers
// =============================================================================

export async function GET(request: NextRequest): Promise<NextResponse> {
  const searchParams = request.nextUrl.searchParams;
  const action = searchParams.get("action");
  const museumId = searchParams.get("museumId");
  
  // List available providers
  if (action === "providers") {
    const providers = listProviders();
    return NextResponse.json({
      success: true,
      providers,
      supportedMuseums: providers.flatMap(p => p.museums),
    });
  }
  
  // Check data sufficiency for a museum
  if (action === "check" && museumId) {
    try {
      const sufficiency = await checkDataSufficiency(museumId);
      return NextResponse.json({
        success: true,
        museumId,
        sufficiency,
        canGenerateTour: sufficiency.isSufficient,
      });
    } catch (err) {
      return NextResponse.json(
        {
          success: false,
          error: "Failed to check data sufficiency",
        },
        { status: 500 }
      );
    }
  }
  
  // Default: show usage info
  return NextResponse.json({
    success: true,
    message: "Museum Content Ingestion API",
    usage: {
      "POST /api/museum/ingest": {
        description: "Run content ingestion for a museum",
        body: {
          museumId: "string (required)",
          forceRefresh: "boolean (optional, default: false)",
        },
      },
      "GET /api/museum/ingest?action=providers": {
        description: "List available ingestion providers",
      },
      "GET /api/museum/ingest?action=check&museumId=xxx": {
        description: "Check data sufficiency for a museum",
      },
    },
    requirements: {
      minObjectsForTour: MIN_OBJECTS_FOR_TOUR,
      officialWebsiteRequired: true,
    },
  });
}

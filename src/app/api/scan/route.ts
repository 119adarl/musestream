import { NextRequest, NextResponse } from "next/server";
import { createWorker } from "tesseract.js";
import { prisma } from "@/lib/db";
import { getSyncedMuseum } from "@/lib/providers";
import { checkRateLimit, RATE_LIMIT_SCAN } from "@/lib/rate-limit";

interface ScanMatch {
  /** Match type */
  type: "stop" | "exhibit" | "section";
  /** ID of the matched item */
  id: string;
  /** Title/name of the match */
  title: string;
  /** Description to speak */
  description: string;
  /** Confidence score (0.0 - 1.0) */
  confidence: number;
  /** Additional context */
  context?: string;
}

interface ScanResponse {
  success: boolean;
  /** Extracted OCR text */
  ocrText?: string;
  /** Top 3 matches */
  matches?: ScanMatch[];
  error?: string;
}

/**
 * Calculate text similarity using simple word overlap
 * Returns a score between 0 and 1
 */
function calculateSimilarity(text1: string, text2: string): number {
  const words1 = text1.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  const words2 = text2.toLowerCase().split(/\s+/).filter(w => w.length > 2);
  
  if (words1.length === 0 || words2.length === 0) return 0;
  
  const set1 = new Set(words1);
  const set2 = new Set(words2);
  
  const intersection = new Set([...set1].filter(x => set2.has(x)));
  const union = new Set([...set1, ...set2]);
  
  // Jaccard similarity
  return intersection.size / union.size;
}

/**
 * Match OCR text against VisitPlan stops
 */
function matchAgainstStops(
  ocrText: string,
  stops: Array<{ id: string; title: string; sectionHint: string; shortSpokenText: string }>
): ScanMatch[] {
  const matches: ScanMatch[] = [];
  
  for (const stop of stops) {
    // Check title match
    const titleScore = calculateSimilarity(ocrText, stop.title);
    // Check section hint match
    const sectionScore = calculateSimilarity(ocrText, stop.sectionHint);
    // Use the higher score
    const confidence = Math.max(titleScore, sectionScore * 0.8);
    
    if (confidence > 0.3) {
      matches.push({
        type: "stop",
        id: stop.id,
        title: stop.title,
        description: stop.shortSpokenText,
        confidence,
        context: stop.sectionHint,
      });
    }
  }
  
  return matches.sort((a, b) => b.confidence - a.confidence);
}

/**
 * Match OCR text against museum exhibits/sections
 */
function matchAgainstMuseum(
  ocrText: string,
  museumId: string
): ScanMatch[] {
  const matches: ScanMatch[] = [];
  const museum = getSyncedMuseum(museumId);
  
  if (!museum) return matches;
  
  // Match against sections
  for (const section of museum.sections) {
    const sectionScore = calculateSimilarity(ocrText, section.name);
    if (sectionScore > 0.3) {
      matches.push({
        type: "section",
        id: section.id,
        title: section.name,
        description: section.description || `This is the ${section.name} gallery.`,
        confidence: sectionScore,
        context: section.floor ? `Floor ${section.floor}` : undefined,
      });
    }
    
    // Match against artworks in section
    if (section.artworks) {
      for (const artwork of section.artworks) {
        const titleScore = calculateSimilarity(ocrText, artwork.title);
        const artistScore = artwork.artist ? calculateSimilarity(ocrText, artwork.artist) : 0;
        const confidence = Math.max(titleScore, artistScore * 0.7);
        
        if (confidence > 0.3) {
          matches.push({
            type: "exhibit",
            id: artwork.id,
            title: artwork.title,
            description: artwork.description || `This is ${artwork.title}${artwork.artist ? ` by ${artwork.artist}` : ""}.`,
            confidence,
            context: section.name,
          });
        }
      }
    }
  }
  
  return matches.sort((a, b) => b.confidence - a.confidence);
}

/**
 * POST /api/scan
 * Process an uploaded image with OCR and match against museum exhibits
 * 
 * Request:
 * - FormData with "image" file
 * - Query params: museumId, visitPlanId (optional)
 * 
 * Response:
 * - ocrText: Extracted text
 * - matches: Top 3 matches with confidence scores
 */
export async function POST(request: NextRequest): Promise<NextResponse<ScanResponse>> {
  // ── Rate limiting ──
  const rateLimited = checkRateLimit(request, RATE_LIMIT_SCAN);
  if (rateLimited) return rateLimited as NextResponse<ScanResponse>;

  try {
    const formData = await request.formData();
    const imageFile = formData.get("image") as File | null;
    
    if (!imageFile) {
      return NextResponse.json(
        { success: false, error: "No image provided" },
        { status: 400 }
      );
    }

    // ── SECURITY: File size limit (10MB) — prevent memory exhaustion ──
    const MAX_FILE_SIZE = 10 * 1024 * 1024;
    if (imageFile.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: "Image too large. Maximum 10MB." },
        { status: 400 }
      );
    }

    // ── SECURITY: Validate MIME type — only images ──
    const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!ALLOWED_TYPES.includes(imageFile.type)) {
      return NextResponse.json(
        { success: false, error: "Invalid file type. Accepted: JPEG, PNG, WebP, GIF." },
        { status: 400 }
      );
    }
    
    const museumId = request.nextUrl.searchParams.get("museumId");
    const visitPlanId = request.nextUrl.searchParams.get("visitPlanId");
    
    // ── SECURITY: Validate museumId format ──
    if (!museumId || !/^[a-zA-Z0-9_-]{1,100}$/.test(museumId)) {
      return NextResponse.json(
        { success: false, error: "Valid museumId is required" },
        { status: 400 }
      );
    }
    
    // Convert File to buffer
    const arrayBuffer = await imageFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    // Run OCR with tesseract.js
    // Note: For production, consider using a cloud OCR service for better performance
    const worker = await createWorker("eng", 1, {
      logger: (m) => {
        // Suppress verbose logging in production
        if (process.env.NODE_ENV === "development") {
          console.log("[OCR]", m);
        }
      },
    });
    
    const { data: { text } } = await worker.recognize(buffer);
    await worker.terminate();
    
    const ocrText = text.trim();
    
    if (!ocrText || ocrText.length < 3) {
      return NextResponse.json({
        success: true,
        ocrText: "",
        matches: [],
      });
    }
    
    // Collect matches from different sources
    const allMatches: ScanMatch[] = [];
    
    // Match against VisitPlan stops if visitPlanId provided
    if (visitPlanId) {
      const visitPlan = await prisma.visitPlan.findUnique({
        where: { id: visitPlanId },
        include: {
          stops: {
            orderBy: { order: "asc" },
          },
        },
      });
      
      if (visitPlan) {
        const stopMatches = matchAgainstStops(
          ocrText,
          visitPlan.stops.map(s => ({
            id: s.id,
            title: s.title,
            sectionHint: s.sectionHint,
            shortSpokenText: s.shortSpokenText,
          }))
        );
        allMatches.push(...stopMatches);
      }
    }
    
    // Match against museum exhibits/sections
    const museumMatches = matchAgainstMuseum(ocrText, museumId);
    allMatches.push(...museumMatches);
    
    // Deduplicate and sort by confidence
    const uniqueMatches = new Map<string, ScanMatch>();
    for (const match of allMatches) {
      const key = `${match.type}-${match.id}`;
      const existing = uniqueMatches.get(key);
      if (!existing || match.confidence > existing.confidence) {
        uniqueMatches.set(key, match);
      }
    }
    
    // Get top 3 matches
    const topMatches = Array.from(uniqueMatches.values())
      .sort((a, b) => b.confidence - a.confidence)
      .slice(0, 3);
    
    return NextResponse.json({
      success: true,
      ocrText,
      matches: topMatches,
    });
  } catch (error) {
    console.error("Scan error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Failed to process scan",
      },
      { status: 500 }
    );
  }
}

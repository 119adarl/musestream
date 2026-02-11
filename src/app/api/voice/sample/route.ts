import { NextRequest, NextResponse } from "next/server";
import { ttsService } from "@/lib/tts";
import type { Language } from "@/lib/i18n/languages";
import { checkRateLimit, commitRateLimitTicket, isRateLimited, RATE_LIMIT_TTS } from "@/lib/rate-limit";

/**
 * =============================================================================
 * VOICE SAMPLE PREVIEW API
 * =============================================================================
 * 
 * Generates a short voice sample for tour preview.
 * Optimized for quick loading (short text, cached if possible).
 * 
 * Used by the TourPreview component to let users hear the voice
 * before committing to the full tour.
 */

interface VoiceSampleRequest {
  text: string;
  stopId?: string;
  language?: Language;
}

interface VoiceSampleResponse {
  success: boolean;
  audioUrl?: string;
  audioBase64?: string;
  durationSec?: number;
  error?: string;
  /** Whether we used the premium TTS or fell back to browser */
  isPremium?: boolean;
}

/**
 * POST /api/voice/sample
 * Generate a voice sample for tour preview
 * 
 * Request:
 * - text: string (the text to speak - keep short for preview)
 * - stopId?: string (for potential caching)
 * - language?: "en" | "es" | "he"
 * 
 * Response:
 * - audioUrl or audioBase64: The audio to play
 * - durationSec: Estimated duration
 */
export async function POST(request: NextRequest): Promise<NextResponse<VoiceSampleResponse>> {
  // ── Rate limiting: sample generates TTS audio ──
  const rlResult = checkRateLimit(request, RATE_LIMIT_TTS);
  if (isRateLimited(rlResult)) return rlResult as NextResponse<VoiceSampleResponse>;
  const rateLimitTicket = rlResult;

  try {
    const body: VoiceSampleRequest = await request.json();
    const { text, stopId, language = "en" } = body;
    
    if (!text || text.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: "Text is required" },
        { status: 400 }
      );
    }
    
    // Limit text length for preview (max ~30 seconds of audio)
    const maxLength = 200;
    const previewText = text.length > maxLength 
      ? text.substring(0, maxLength) + "..."
      : text;
    
    console.log(`[VoiceSample] Generating preview for: "${previewText.substring(0, 50)}..."`);
    
    // Try to generate with TTS service
    try {
      const result = await ttsService.synthesize({
        text: previewText,
        language,
        personality: "warm",
        gender: "female",
        pacing: "calm",
      });
      
      if (result.audio) {
        // Calculate approximate duration (150 words per minute)
        const wordCount = previewText.split(/\s+/).length;
        const durationSec = Math.round((wordCount / 150) * 60);
        
        console.log(`[VoiceSample] Generated ${result.audioFormat} audio, ~${durationSec}s`);
        
        // Return as base64 or URL depending on what we got
        commitRateLimitTicket(rateLimitTicket);
        if (result.audio.startsWith("http")) {
          return NextResponse.json({
            success: true,
            audioUrl: result.audio,
            durationSec,
            isPremium: true,
          });
        } else {
          return NextResponse.json({
            success: true,
            audioBase64: result.audio,
            durationSec,
            isPremium: true,
          });
        }
      }
    } catch (ttsError) {
      console.warn("[VoiceSample] TTS service failed, falling back to browser", ttsError);
    }
    
    // Fallback: Return text for browser TTS
    // The client will use Web Speech API
    const wordCount = previewText.split(/\s+/).length;
    const durationSec = Math.round((wordCount / 150) * 60);
    
    commitRateLimitTicket(rateLimitTicket);
    return NextResponse.json({
      success: true,
      durationSec,
      isPremium: false,
      // No audio - client should use browser TTS
    });
    
  } catch (error) {
    console.error("[VoiceSample] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to generate voice sample",
      },
      { status: 500 }
    );
  }
}

/**
 * GET /api/voice/sample
 * Get a cached voice sample by stopId (if available)
 */
export async function GET(request: NextRequest): Promise<NextResponse<VoiceSampleResponse>> {
  const stopId = request.nextUrl.searchParams.get("stopId");
  
  if (!stopId) {
    return NextResponse.json(
      { success: false, error: "stopId is required" },
      { status: 400 }
    );
  }
  
  // TODO: Implement caching for voice samples
  // For now, return not found
  return NextResponse.json(
    { success: false, error: "No cached sample found" },
    { status: 404 }
  );
}

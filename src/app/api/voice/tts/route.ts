import { NextRequest, NextResponse } from "next/server";
import type { TTSResponse } from "@/types/tour";

/**
 * POST /api/voice/tts
 * Converts text to speech
 *
 * Request body:
 * - text: string (the text to synthesize)
 * - stopId?: string (for caching by stop)
 *
 * Response:
 * - audioData: null (signals to use browser's Web Speech API)
 * - durationSec: estimated duration
 * - cached: false
 *
 * Note: In production, this would call ElevenLabs or similar TTS service
 * and return base64 audio data. For the scaffold, we signal the client
 * to use the browser's built-in Web Speech API.
 */
export async function POST(request: NextRequest): Promise<NextResponse<TTSResponse>> {
  try {
    const body = await request.json();
    const { text } = body;

    if (!text) {
      return NextResponse.json(
        { success: false, durationSec: 0, cached: false, error: "text is required" },
        { status: 400 }
      );
    }

    // Estimate duration based on average speaking rate (~150 words per minute)
    const wordCount = text.split(/\s+/).length;
    const durationSec = Math.ceil((wordCount / 150) * 60);

    // Return null audioData to signal browser TTS fallback
    // In production, this would return base64 audio from ElevenLabs
    return NextResponse.json({
      success: true,
      audioData: null,
      durationSec,
      cached: false,
    });
  } catch {
    return NextResponse.json(
      { success: false, durationSec: 0, cached: false, error: "Failed to generate speech" },
      { status: 500 }
    );
  }
}

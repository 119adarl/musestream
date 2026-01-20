import { NextRequest, NextResponse } from "next/server";
import type { TTSRequest, TTSResponse, TTSChunk } from "@/types/tour";
import {
  VOICE_SYSTEM_PROMPT,
  chunkText,
  estimateDuration,
  type VoicePacing,
  type VoiceStyle,
} from "@/lib/voice-config";

/**
 * POST /api/voice/tts
 * Converts text to speech with human-like voice characteristics
 *
 * Request body:
 * - text: string (the text to synthesize)
 * - voiceStyle?: "calm" | "normal" | "expressive"
 * - pacing?: "calm" | "normal" | "fast"
 * - stopId?: string (for caching by stop)
 * - requestId?: string (for continuity across clips)
 *
 * Response:
 * - chunks: Array of text chunks with duration estimates
 * - totalDurationSec: Total estimated duration
 * - pacing: The pacing setting used
 * - voiceStyle: The voice style used
 *
 * The VOICE_SYSTEM_PROMPT conditions all output for warm, human-like speech.
 * In production, this would call ElevenLabs with the system prompt.
 * For scaffold mode, we return chunks for browser TTS with pacing config.
 */
export async function POST(request: NextRequest): Promise<NextResponse<TTSResponse>> {
  try {
    const body: TTSRequest = await request.json();
    const {
      text,
      voiceStyle = "normal",
      pacing = "normal",
    } = body;

    if (!text) {
      return NextResponse.json(
        {
          success: false,
          chunks: [],
          totalDurationSec: 0,
          cached: false,
          pacing: "normal",
          voiceStyle: "normal",
          error: "text is required",
        },
        { status: 400 }
      );
    }

    // Log the system prompt conditioning (in production, this would be sent to TTS provider)
    console.log("[TTS] Conditioning with VOICE_SYSTEM_PROMPT:", VOICE_SYSTEM_PROMPT.substring(0, 100) + "...");
    console.log("[TTS] Voice style:", voiceStyle, "| Pacing:", pacing);

    // Chunk the text for smooth playback (targeting 10-18 seconds per chunk)
    const textChunks = chunkText(text, pacing as VoicePacing);

    // Build response chunks with duration estimates
    const chunks: TTSChunk[] = textChunks.map((chunkText, index) => ({
      text: chunkText,
      durationSec: estimateDuration(chunkText, pacing as VoicePacing),
      index,
    }));
    
    console.log(`[TTS] Generated ${chunks.length} chunks, total ~${chunks.reduce((s, c) => s + c.durationSec, 0)}s`);

    const totalDurationSec = chunks.reduce((sum, c) => sum + c.durationSec, 0);

    return NextResponse.json({
      success: true,
      chunks,
      totalDurationSec,
      cached: false,
      pacing: pacing as VoicePacing,
      voiceStyle: voiceStyle as VoiceStyle,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        chunks: [],
        totalDurationSec: 0,
        cached: false,
        pacing: "normal",
        voiceStyle: "normal",
        error: "Failed to generate speech",
      },
      { status: 500 }
    );
  }
}

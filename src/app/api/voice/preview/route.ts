/**
 * Voice Preview API
 *
 * Generates a short audio sample for voice preview during onboarding.
 * Uses the persona-specific preview text from `getPreviewTextForCharacter`
 * so each character sounds distinctive in its preview.
 *
 * Provider priority:
 *   1. ElevenLabs (premium, requires API key)
 *   2. Edge TTS (free, neural quality, no API key needed)
 */

import { NextRequest, NextResponse } from "next/server";
import { ttsService } from "@/lib/tts";
import type { GuideCharacterType } from "@/lib/tts";
import type { Language } from "@/lib/i18n/languages";
import { getPreviewTextForCharacter } from "@/lib/tts/guide-characters";
import type { GuideCharacter } from "@/lib/tts/guide-characters";
import { synthesizeWithEdge } from "@/lib/tts/edge-provider";
import { checkRateLimit, commitRateLimitTicket, isRateLimited, RATE_LIMIT_TTS } from "@/lib/rate-limit";

interface PreviewRequest {
  character: GuideCharacterType;
  language?: Language;
  text?: string;
}

interface PreviewResponse {
  success: boolean;
  audio?: string;
  format?: string;
  durationSec?: number;
  character?: string;
  provider?: string;
  error?: string;
}

/**
 * Map guide characters to Edge TTS voice IDs for differentiation.
 * Each character gets a distinct voice so previews sound different.
 */
const EDGE_VOICE_MAP: Record<string, Record<string, string>> = {
  warm: {
    en: "en-US-AvaMultilingualNeural",
    es: "es-ES-ElviraNeural",
    he: "he-IL-HilaNeural",
  },
  professional: {
    en: "en-GB-SoniaNeural",
    es: "es-ES-AlvaroNeural",
    he: "he-IL-AvriNeural",
  },
  storyteller: {
    en: "en-US-AndrewMultilingualNeural",
    es: "es-MX-DaliaNeural",
    he: "he-IL-HilaNeural",
  },
  enthusiastic: {
    en: "en-US-AriaNeural",
    es: "es-ES-ElviraNeural",
    he: "he-IL-HilaNeural",
  },
};

const EDGE_PROSODY: Record<string, { rate: string; pitch: string }> = {
  warm: { rate: "-10%", pitch: "+0Hz" },
  professional: { rate: "-3%", pitch: "-1Hz" },
  storyteller: { rate: "-5%", pitch: "+3Hz" },
  enthusiastic: { rate: "+5%", pitch: "+4Hz" },
};

export async function POST(request: NextRequest): Promise<NextResponse<PreviewResponse>> {
  const rlResult = checkRateLimit(request, RATE_LIMIT_TTS);
  if (isRateLimited(rlResult)) return rlResult as NextResponse<PreviewResponse>;
  const rateLimitTicket = rlResult;

  try {
    const body: PreviewRequest = await request.json();
    const { character, language = "en", text } = body;

    const validCharacters: GuideCharacterType[] = ["professional", "storyteller", "warm", "enthusiastic"];
    if (!validCharacters.includes(character)) {
      return NextResponse.json({
        success: false,
        error: `Invalid character: ${character}`,
      }, { status: 400 });
    }

    const previewText = text || getPreviewTextForCharacter(character as GuideCharacter, language);

    // ── Try ElevenLabs first (premium quality) ──
    if (ttsService.isPremiumAvailable()) {
      const result = await ttsService.synthesize({
        text: previewText,
        language,
        guideCharacter: character,
        pacing: "normal",
      });

      if (result.success) {
        commitRateLimitTicket(rateLimitTicket);
        return NextResponse.json({
          success: true,
          audio: result.audio,
          format: result.format,
          durationSec: result.durationSec,
          character,
          provider: "elevenlabs",
        });
      }
    }

    // ── Fall back to Edge TTS (free, still neural quality) ──
    try {
      const voiceId = EDGE_VOICE_MAP[character]?.[language]
        || EDGE_VOICE_MAP[character]?.en
        || "en-US-AvaMultilingualNeural";
      const prosody = EDGE_PROSODY[character] || EDGE_PROSODY.warm;

      const edgeResult = await synthesizeWithEdge(previewText, language as Language, {
        voiceId,
        rate: prosody.rate,
        pitch: prosody.pitch,
      });

      const audioBase64 = edgeResult.audioBuffer.toString("base64");
      commitRateLimitTicket(rateLimitTicket);

      return NextResponse.json({
        success: true,
        audio: audioBase64,
        format: edgeResult.format,
        durationSec: edgeResult.durationSec,
        character,
        provider: "edge-tts",
      });
    } catch (edgeErr) {
      console.error("[VoicePreview] Edge TTS fallback failed:", edgeErr);
    }

    return NextResponse.json({
      success: false,
      error: "No TTS provider available",
    }, { status: 503 });

  } catch (error) {
    console.error("[VoicePreview] Error:", error);
    return NextResponse.json({
      success: false,
      error: "Voice preview failed",
    }, { status: 500 });
  }
}

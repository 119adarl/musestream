/**
 * Voice Preview API
 *
 * Generates a short audio sample for voice preview during onboarding.
 * Uses the persona-specific preview text from `getPreviewTextForCharacter`
 * so each character sounds distinctive in its preview.
 */

import { NextRequest, NextResponse } from "next/server";
import { ttsService } from "@/lib/tts";
import type { GuideCharacterType } from "@/lib/tts";
import type { Language } from "@/lib/i18n/languages";
import { getPreviewTextForCharacter } from "@/lib/tts/guide-characters";
import type { GuideCharacter } from "@/lib/tts/guide-characters";
import { checkRateLimit, commitRateLimitTicket, isRateLimited, RATE_LIMIT_TTS } from "@/lib/rate-limit";

interface PreviewRequest {
  character: GuideCharacterType;
  language?: Language;
  /** Optional custom text — falls back to persona-specific preview */
  text?: string;
}

interface PreviewResponse {
  success: boolean;
  audio?: string;
  format?: string;
  durationSec?: number;
  character?: string;
  error?: string;
}

export async function POST(request: NextRequest): Promise<NextResponse<PreviewResponse>> {
  // ── Rate limiting: preview generates TTS audio ──
  const rlResult = checkRateLimit(request, RATE_LIMIT_TTS);
  if (isRateLimited(rlResult)) return rlResult as NextResponse<PreviewResponse>;
  const rateLimitTicket = rlResult;

  try {
    const body: PreviewRequest = await request.json();
    const { character, language = "en", text } = body;

    // Validate character
    const validCharacters: GuideCharacterType[] = ["professional", "storyteller", "warm", "enthusiastic"];
    if (!validCharacters.includes(character)) {
      return NextResponse.json({
        success: false,
        error: `Invalid character: ${character}`,
      }, { status: 400 });
    }

    // Use persona-specific preview text (much more distinctive than a generic greeting)
    const previewText = text || getPreviewTextForCharacter(character as GuideCharacter, language);

    // Check if premium TTS is available
    if (!ttsService.isPremiumAvailable()) {
      return NextResponse.json({
        success: false,
        error: "Premium TTS not available. Voice preview requires ElevenLabs API key.",
      }, { status: 503 });
    }

    // Synthesize preview audio with the character's expressive voice settings
    const result = await ttsService.synthesize({
      text: previewText,
      language,
      guideCharacter: character,
      pacing: "normal",
    });

    if (!result.success) {
      return NextResponse.json({
        success: false,
        error: result.error || "TTS synthesis failed",
      }, { status: 500 });
    }

    commitRateLimitTicket(rateLimitTicket);
    return NextResponse.json({
      success: true,
      audio: result.audio,
      format: result.format,
      durationSec: result.durationSec,
      character,
    });

  } catch (error) {
    console.error("[VoicePreview] Error:", error);
    return NextResponse.json({
      success: false,
      error: "Voice preview failed",
    }, { status: 500 });
  }
}

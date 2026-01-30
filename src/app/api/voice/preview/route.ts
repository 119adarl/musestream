/**
 * Voice Preview API
 * 
 * Generates a short audio sample for voice preview in the onboarding flow.
 * Uses ElevenLabs guide character voices.
 */

import { NextRequest, NextResponse } from "next/server";
import { ttsService } from "@/lib/tts";
import type { GuideCharacterType } from "@/lib/tts";
import type { Language } from "@/lib/i18n/languages";

interface PreviewRequest {
  character: GuideCharacterType;
  language?: Language;
  text?: string;
}

interface PreviewResponse {
  success: boolean;
  audio?: string;
  format?: string;
  error?: string;
}

// Default preview texts for each language
const DEFAULT_PREVIEW_TEXTS: Record<Language, string> = {
  en: "Welcome to the museum. I'll be your guide today, and I'm excited to share these wonderful artworks with you.",
  es: "Bienvenidos al museo. Seré tu guía hoy, y estoy emocionado de compartir estas maravillosas obras de arte contigo.",
  he: "ברוכים הבאים למוזיאון. אני אהיה המדריך שלכם היום, ואני נרגש לחלוק איתכם את יצירות האמנות המופלאות האלה.",
};

export async function POST(request: NextRequest): Promise<NextResponse<PreviewResponse>> {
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

    // Get preview text
    const previewText = text || DEFAULT_PREVIEW_TEXTS[language] || DEFAULT_PREVIEW_TEXTS.en;

    // Check if premium TTS is available
    if (!ttsService.isPremiumAvailable()) {
      return NextResponse.json({
        success: false,
        error: "Premium TTS not available. Voice preview requires ElevenLabs API key.",
      }, { status: 503 });
    }

    // Synthesize preview audio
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

    return NextResponse.json({
      success: true,
      audio: result.audio,
      format: result.format,
    });

  } catch (error) {
    console.error("[VoicePreview] Error:", error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    }, { status: 500 });
  }
}

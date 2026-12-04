/**
 * =============================================================================
 * EDGE TTS RAW HTTP FALLBACK
 * =============================================================================
 *
 * When the `msedge-tts` npm module fails (import error, WebSocket issues),
 * this module provides a direct HTTP fallback to the Azure Cognitive Services
 * endpoint that Edge's Read Aloud feature uses internally.
 *
 * This is the LAST-RESORT audio provider. It should never be the first choice,
 * but it guarantees the user gets SOME neural audio instead of silent text-only.
 */

import type { Language } from "../i18n/languages";

// Languages without an entry fall back to the English voice.
const EDGE_VOICE_MAP: { en: string } & Partial<Record<Language, string>> = {
  en: "en-US-AriaNeural",
  es: "es-ES-ElviraNeural",
  he: "he-IL-HilaNeural",
};

const EDGE_TTS_ENDPOINT = "https://speech.platform.bing.com/consumer/speech/synthesize/readaloud";
const TRUSTED_CLIENT_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";

/**
 * Synthesize text via a raw HTTP POST to the Edge Read Aloud endpoint.
 * Returns a Buffer of MP3 audio data, or null on failure.
 */
export async function synthesizeEdgeRawHTTP(
  text: string,
  language: Language = "en",
): Promise<Buffer | null> {
  const voice = EDGE_VOICE_MAP[language] || EDGE_VOICE_MAP.en;

  const ssml = `
    <speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${language}">
      <voice name="${voice}">
        <prosody rate="-5%" pitch="+2Hz">
          ${escapeXml(text)}
        </prosody>
      </voice>
    </speak>
  `.trim();

  try {
    const response = await fetch(
      `${EDGE_TTS_ENDPOINT}?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}&ConnectionId=${generateConnectionId()}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/ssml+xml",
          "X-Microsoft-OutputFormat": "audio-24khz-96kbitrate-mono-mp3",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
        body: ssml,
        signal: AbortSignal.timeout(15_000),
      },
    );

    if (!response.ok) {
      console.warn(`[Edge Raw HTTP] Failed with status ${response.status}`);
      return null;
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength < 100) {
      console.warn("[Edge Raw HTTP] Response too small, likely empty");
      return null;
    }

    return Buffer.from(arrayBuffer);
  } catch (err) {
    console.warn(
      "[Edge Raw HTTP] Request failed:",
      err instanceof Error ? err.message : String(err),
    );
    return null;
  }
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function generateConnectionId(): string {
  const chars = "abcdef0123456789";
  let id = "";
  for (let i = 0; i < 32; i++) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

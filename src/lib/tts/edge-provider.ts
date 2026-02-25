/**
 * =============================================================================
 * EDGE TTS PROVIDER — Free Neural TTS (Azure-quality, no API key required)
 * =============================================================================
 *
 * Uses Microsoft Edge's Read Aloud API to provide high-quality neural voices
 * for free. These are the SAME voices as Azure Cognitive Services TTS —
 * genuine neural synthesis, not robotic browser default voices.
 *
 * This provider:
 *   - Requires NO API key
 *   - Runs server-side only (Node.js)
 *   - Returns real audio data (MP3)
 *   - Supports prosody (rate, pitch, volume)
 *   - Has dozens of natural-sounding voices per language
 *
 * Voice quality: Comparable to ElevenLabs standard tier. Not as expressive
 * as ElevenLabs Turbo v2, but dramatically better than browser speechSynthesis.
 *
 * NATURALNESS STRATEGY:
 *   1. Text is pre-processed to create proper sentence boundaries
 *   2. Long passages are split into natural breath-groups (paragraphs/sections)
 *   3. Each segment is synthesized separately with silence gaps between them
 *   4. This prevents the "continuous drone" and creates a human breathing rhythm
 *   5. Warm prosody: slightly slower rate + gentle pitch lift for guide warmth
 *
 * Used as the zero-config fallback when no ElevenLabs or HuggingFace key
 * is available. The guide SPEAKS rather than showing text-only mode.
 */

import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// VOICE SELECTION — warm, natural guide voices per language
// =============================================================================

interface EdgeVoiceConfig {
  id: string;
  name: string;
  description: string;
}

/**
 * Curated voices for each language — selected for warmth, clarity, and
 * the "knowledgeable companion" tone the guide needs.
 *
 * Priority: newest multilingual neural voices first (more expressive),
 * then regional neural voices as alternatives.
 */
const EDGE_VOICES: FullLanguageRecord<EdgeVoiceConfig[]> = langRecord({
  en: [
    { id: "en-US-AvaMultilingualNeural", name: "Ava", description: "Warm, expressive female — newest generation neural voice" },
    { id: "en-US-AndrewMultilingualNeural", name: "Andrew", description: "Warm, calm male — latest generation" },
    { id: "en-US-AriaNeural", name: "Aria", description: "Warm, conversational female — reliable guide voice" },
    { id: "en-GB-SoniaNeural", name: "Sonia", description: "British female — thoughtful, articulate" },
  ],
  es: [
    { id: "es-ES-ElviraNeural", name: "Elvira", description: "Clear Spanish female — warm and articulate" },
    { id: "es-MX-DaliaNeural", name: "Dalia", description: "Mexican Spanish female — friendly and natural" },
    { id: "es-ES-AlvaroNeural", name: "Alvaro", description: "Spanish male — measured and knowledgeable" },
  ],
  he: [
    { id: "he-IL-HilaNeural", name: "Hila", description: "Hebrew female — clear and warm" },
    { id: "he-IL-AvriNeural", name: "Avri", description: "Hebrew male — calm and authoritative" },
  ],
  fr: [
    { id: "fr-FR-DeniseNeural", name: "Denise", description: "French female — warm, cultured, excellent for museum narration" },
    { id: "fr-FR-HenriNeural", name: "Henri", description: "French male — calm, authoritative guide voice" },
    { id: "fr-FR-VivienneMultilingualNeural", name: "Vivienne", description: "Multilingual French female — expressive" },
  ],
  de: [
    { id: "de-DE-KatjaNeural", name: "Katja", description: "German female — clear, warm, and precise" },
    { id: "de-DE-ConradNeural", name: "Conrad", description: "German male — knowledgeable, measured guide" },
    { id: "de-DE-SeraphinaMultilingualNeural", name: "Seraphina", description: "Multilingual German female — expressive" },
  ],
  zh: [
    { id: "zh-CN-XiaoxiaoNeural", name: "Xiaoxiao", description: "Chinese female — warm, natural, most popular neural voice" },
    { id: "zh-CN-YunxiNeural", name: "Yunxi", description: "Chinese male — calm, storytelling voice" },
    { id: "zh-CN-XiaoyiNeural", name: "Xiaoyi", description: "Chinese female — gentle, knowledgeable guide" },
  ],
  ja: [
    { id: "ja-JP-NanamiNeural", name: "Nanami", description: "Japanese female — polite, warm, clear articulation" },
    { id: "ja-JP-KeitaNeural", name: "Keita", description: "Japanese male — calm, authoritative guide" },
    { id: "ja-JP-MayuNeural", name: "Mayu", description: "Japanese female — gentle, conversational" },
  ],
  ar: [
    { id: "ar-SA-ZariyahNeural", name: "Zariyah", description: "Arabic female — warm, clear, expressive" },
    { id: "ar-SA-HamedNeural", name: "Hamed", description: "Arabic male — authoritative, warm guide voice" },
    { id: "ar-EG-SalmaNeural", name: "Salma", description: "Egyptian Arabic female — friendly, natural" },
  ],
});

/**
 * Get the default (best) voice for a language.
 */
function getDefaultVoice(language: Language): EdgeVoiceConfig {
  const voices = EDGE_VOICES[language] || EDGE_VOICES.en;
  return voices[0];
}

// =============================================================================
// TEXT PRE-PROCESSING — make raw text TTS-friendly
// =============================================================================

/**
 * Pre-process text for natural-sounding TTS output.
 *
 * Problems this solves:
 *   - "..." in joined segments confuses TTS (reads as "dot dot dot")
 *   - Very long unbroken passages create a droning monotone
 *   - Lack of clear sentence boundaries removes natural pause cues
 *   - Dashes and special punctuation read unnaturally
 */
function preprocessForNaturalSpeech(text: string): string {
  let processed = text;

  // 1. Replace "..." pause markers (from segment joining) with proper pauses.
  //    A period followed by a space gives the TTS a clear sentence boundary
  //    to insert a natural pause. Double periods work even better.
  processed = processed.replace(/\s*\.{3,}\s*/g, ". ");

  // 2. Clean up multiple consecutive periods (from multiple "..." joins)
  processed = processed.replace(/\.{2,}/g, ".");

  // 3. Replace em-dashes with commas for more natural reading
  //    TTS engines handle commas as breath pauses better than dashes
  processed = processed.replace(/\s*[—–]\s*/g, ", ");

  // 4. Ensure proper spacing after sentence-ending punctuation
  processed = processed.replace(/([.!?])([A-Z])/g, "$1 $2");

  // 5. Remove excessive whitespace
  processed = processed.replace(/\s{3,}/g, " ");

  // 6. Trim
  processed = processed.trim();

  return processed;
}

/**
 * Split text into natural breath-group segments.
 *
 * Long passages synthesized as one block create a "continuous drone" effect
 * where the TTS voice never breathes. Splitting into segments of ~2-4
 * sentences and inserting silence gaps between them creates a rhythm that
 * sounds like a human guide pausing to think or let the listener absorb.
 *
 * Segment boundaries:
 *   - Paragraph breaks (double newline)
 *   - After every 2-3 sentences (sentence-ending punctuation)
 *   - At natural thematic shifts
 */
function splitIntoBreathGroups(text: string): string[] {
  // First split by explicit paragraph breaks
  const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0);

  const segments: string[] = [];

  for (const paragraph of paragraphs) {
    // Split paragraph into sentences
    const sentences = paragraph
      .split(/(?<=[.!?])\s+/)
      .filter(s => s.trim().length > 0);

    // Group sentences into breath-groups of 2-3 sentences
    // Aim for ~60-120 words per group (natural speaking chunk)
    let currentGroup: string[] = [];
    let currentWordCount = 0;

    for (const sentence of sentences) {
      const words = sentence.split(/\s+/).length;
      currentGroup.push(sentence);
      currentWordCount += words;

      // Create a new group when we reach a natural break point:
      // - After 2+ sentences AND 50+ words (substantial thought)
      // - After 120+ words regardless (avoid drone)
      if (
        (currentGroup.length >= 2 && currentWordCount >= 50) ||
        currentWordCount >= 120
      ) {
        segments.push(currentGroup.join(" "));
        currentGroup = [];
        currentWordCount = 0;
      }
    }

    // Don't forget the last group in the paragraph
    if (currentGroup.length > 0) {
      segments.push(currentGroup.join(" "));
    }
  }

  return segments.length > 0 ? segments : [text];
}

// =============================================================================
// SILENCE BUFFER — insert breathing gaps between segments
// =============================================================================

/**
 * Generate a short silent MP3 buffer to insert between speech segments.
 *
 * Instead of concatenating audio back-to-back (which sounds robotic),
 * we insert a ~600ms silence between segments. This mimics the natural
 * pause a human guide takes between thoughts.
 *
 * The silence must be a valid MPEG-2 Layer III frame that matches the
 * Edge TTS output format: 24 kHz, 96 kbps, mono.
 *
 * Frame geometry:
 *   FrameSize = 72 * bitrate / samplerate = 72 * 96000 / 24000 = 288 bytes
 *   FrameDuration = 576 samples / 24000 Hz = 24 ms per frame
 */
function generateSilenceBuffer(durationMs: number = 600): Buffer {
  const FRAME_SIZE = 288;       // bytes per MPEG-2 L3 frame at 96kbps / 24kHz
  const FRAME_DURATION_MS = 24; // 576 samples @ 24 kHz
  const framesNeeded = Math.ceil(durationMs / FRAME_DURATION_MS);

  const frames: Buffer[] = [];
  for (let i = 0; i < framesNeeded; i++) {
    const frame = Buffer.alloc(FRAME_SIZE, 0);
    // ── MP3 header (4 bytes) — must match Edge TTS output exactly ──
    // Byte 0: 0xFF         — sync (first 8 of 11 bits)
    // Byte 1: 0xF3         — sync(111) + MPEG-2(10) + Layer III(01) + no CRC(1)
    // Byte 2: 0xA4         — 96kbps(1010) + 24kHz(01) + no padding(0) + private(0)
    // Byte 3: 0xC0         — mono(11) + mode ext(00) + ©(0) + orig(0) + emphasis(00)
    frame[0] = 0xFF;
    frame[1] = 0xF3;
    frame[2] = 0xA4;
    frame[3] = 0xC0;
    // Remaining 284 bytes stay zeroed → side info + Huffman data decode to silence
    frames.push(frame);
  }
  return Buffer.concat(frames);
}

// =============================================================================
// SYNTHESIS
// =============================================================================

export interface EdgeSynthesisResult {
  audioBuffer: Buffer;
  format: "mp3";
  durationSec: number;
  voiceId: string;
  voiceName: string;
}

/**
 * Synthesize a single segment of text.
 */
async function synthesizeSegment(
  text: string,
  voiceId: string,
  rate: string,
  pitch: string,
  volume: string,
): Promise<Buffer> {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voiceId, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);

  const { audioStream } = tts.toStream(text, { rate, pitch, volume });

  const chunks: Buffer[] = [];

  return new Promise<Buffer>((resolve, reject) => {
    audioStream.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });

    audioStream.on("end", () => {
      resolve(Buffer.concat(chunks));
    });

    audioStream.on("error", (err: Error) => {
      reject(new Error(`Edge TTS segment synthesis failed: ${err.message}`));
    });
  });
}

/**
 * Synthesize text to speech using Edge TTS with natural breathing.
 *
 * Instead of sending one huge block of text (which sounds droning and flat),
 * this function:
 *   1. Pre-processes text for clean sentence boundaries
 *   2. Splits into breath-group segments
 *   3. Synthesizes each segment separately
 *   4. Inserts silence buffers between segments
 *   5. Returns the concatenated result
 *
 * The result sounds like a human guide who pauses to breathe and let
 * the listener absorb what was just said.
 */
export async function synthesizeWithEdge(
  text: string,
  language: Language = "en",
  options?: {
    /** Speaking rate: -50% to +50%, default -5% (slightly slow for guide) */
    rate?: string;
    /** Pitch adjustment: -50Hz to +50Hz, default +2Hz (slight warmth) */
    pitch?: string;
    /** Volume: -50% to +50%, default +0% */
    volume?: string;
    /** Override voice selection */
    voiceId?: string;
  }
): Promise<EdgeSynthesisResult> {
  const voice = options?.voiceId
    ? { id: options.voiceId, name: options.voiceId, description: "Custom voice" }
    : getDefaultVoice(language);

  // ── Prosody settings for warm, natural guide delivery ──
  // Slightly slower than default: gives the listener time to absorb
  // Gentle pitch lift: adds warmth without sounding unnatural
  const rate = options?.rate || "-5%";
  const pitch = options?.pitch || "+2Hz";
  const volume = options?.volume || "+0%";

  // ── Pre-process and segment the text ──
  const cleanedText = preprocessForNaturalSpeech(text);
  const segments = splitIntoBreathGroups(cleanedText);

  console.log(`[Edge TTS] Synthesizing ${segments.length} breath-groups for natural delivery`);

  // ── Synthesize each segment with silence gaps ──
  const audioBuffers: Buffer[] = [];
  const silenceGap = generateSilenceBuffer(650); // ~650ms breath pause

  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    if (!segment.trim()) continue;

    try {
      const segmentAudio = await synthesizeSegment(
        segment,
        voice.id,
        rate,
        pitch,
        volume,
      );
      audioBuffers.push(segmentAudio);

      // Add silence gap between segments (not after the last one)
      if (i < segments.length - 1) {
        audioBuffers.push(silenceGap);
      }
    } catch (err) {
      // If a single segment fails, skip it rather than failing the whole thing
      console.error(`[Edge TTS] Segment ${i + 1}/${segments.length} failed, skipping:`, err);
    }
  }

  if (audioBuffers.length === 0) {
    // All msedge-tts segments failed — try raw HTTP fallback
    console.warn("[Edge TTS] All segments failed via msedge-tts module, attempting raw HTTP fallback");
    try {
      const { synthesizeEdgeRawHTTP } = await import("./edge-raw-fallback");
      const rawBuffer = await synthesizeEdgeRawHTTP(cleanedText, language);
      if (rawBuffer && rawBuffer.length > 0) {
        console.log("[Edge TTS] Raw HTTP fallback succeeded");
        return {
          audioBuffer: rawBuffer,
          format: "mp3",
          durationSec: rawBuffer.length / 12000,
          voiceId: voice.id,
          voiceName: voice.name,
        };
      }
    } catch (rawErr) {
      console.warn("[Edge TTS] Raw HTTP fallback also failed:", rawErr instanceof Error ? rawErr.message : rawErr);
    }
    throw new Error("Edge TTS: all segments and raw HTTP fallback failed to synthesize");
  }

  const audioBuffer = Buffer.concat(audioBuffers);

  // Estimate duration: 96kbps = 12000 bytes/sec
  const durationSec = audioBuffer.length / 12000;

  return {
    audioBuffer,
    format: "mp3",
    durationSec,
    voiceId: voice.id,
    voiceName: voice.name,
  };
}

// =============================================================================
// PACING MAPS — translate guide pacing to Edge prosody rates
// =============================================================================

/**
 * Map the app's pacing system to Edge TTS rate strings.
 * Museum guide pacing: slightly slower than conversational for clarity.
 *
 * The base rate is already -5% (set in synthesizeWithEdge defaults),
 * so these adjustments are relative to conversational speed:
 *   - "slow" / "calm": -15% (contemplative museum pace)
 *   - "normal": -8% (natural guide, unhurried)
 *   - "fast": -2% (brisk but still clear in echoey galleries)
 */
export function getPacingRate(pacing: string): string {
  switch (pacing) {
    case "slow":
    case "calm":
      return "-15%";   // Unhurried, contemplative
    case "fast":
      return "-2%";    // Brisk but still clear
    case "normal":
    default:
      return "-8%";    // Natural guide pace — slightly slower than conversational
  }
}

/**
 * Get pitch adjustment for guide warmth.
 * Slight positive pitch adds warmth without sounding chipmunk-like.
 */
export function getPacingPitch(pacing: string): string {
  switch (pacing) {
    case "slow":
    case "calm":
      return "+1Hz";   // Slightly warmer for contemplative mode
    case "fast":
      return "+0Hz";   // Neutral for brisk delivery
    case "normal":
    default:
      return "+2Hz";   // Gentle warmth — the default guide tone
  }
}

// =============================================================================
// AVAILABILITY CHECK
// =============================================================================

/**
 * Edge TTS is always available — no API key needed.
 * Only requires Node.js (server-side).
 */
export function isEdgeTTSAvailable(): boolean {
  return typeof process !== "undefined" && typeof window === "undefined";
}

/**
 * Get available voices for a language.
 */
export function getEdgeVoices(language: Language): EdgeVoiceConfig[] {
  return EDGE_VOICES[language] || EDGE_VOICES.en;
}

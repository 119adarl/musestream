/**
 * =============================================================================
 * CLOSED CAPTIONS INFRASTRUCTURE (WCAG 2.2 SC 1.2.2, 1.2.4)
 * =============================================================================
 *
 * Complete WebVTT-based closed caption system supporting:
 * 1. Real-time narration captions (from TTS text)
 * 2. Pre-recorded video captions (for future video content)
 * 3. Audio description captions (visual descriptions as text)
 * 4. System event captions (join/leave notifications, errors)
 *
 * Features:
 * - WebVTT generation from narration text
 * - Caption styling (position, size, colors, background)
 * - Multi-language caption tracks
 * - Caption export (downloadable .vtt files)
 * - High-contrast caption mode (yellow on black per WCAG best practice)
 * - Caption timing synchronization with audio playback
 *
 * Compliance:
 * - SC 1.2.2: Captions (Prerecorded) — Level A
 * - SC 1.2.4: Captions (Live) — Level AA
 * - SC 1.2.6: Sign Language — Level AAA (hook for future integration)
 *
 * References:
 * - https://www.w3.org/TR/webvtt1/
 * - FCC caption quality standards
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/** Caption cue types */
export type CaptionCueType =
  | "narration"       // Tour guide narration
  | "audio_desc"      // Audio description of visual content
  | "sound_effect"    // Environmental/ambient sounds
  | "music"           // Background music
  | "speaker_id"      // Speaker identification
  | "system";         // System notifications

/** A single caption cue */
export interface CaptionCue {
  /** Unique cue ID */
  id: string;
  /** Start time (seconds) */
  startTime: number;
  /** End time (seconds) */
  endTime: number;
  /** Caption text */
  text: string;
  /** Cue type */
  type: CaptionCueType;
  /** Speaker name (if applicable) */
  speaker?: string;
  /** Position hint (top, bottom, middle) */
  position?: "top" | "bottom" | "middle";
  /** Alignment */
  align?: "start" | "center" | "end";
}

/** A caption track (collection of cues for a media item) */
export interface CaptionTrack {
  /** Track ID */
  id: string;
  /** Language */
  language: Language;
  /** Label (e.g., "English", "English (AD)") */
  label: string;
  /** Kind (per HTML5 <track> kind attribute) */
  kind: "captions" | "subtitles" | "descriptions";
  /** All cues in chronological order */
  cues: CaptionCue[];
  /** Total duration */
  durationSec: number;
}

/** Caption display preferences */
export interface CaptionPreferences {
  /** Show captions */
  enabled: boolean;
  /** Font size */
  fontSize: "small" | "medium" | "large" | "extra-large";
  /** Font family */
  fontFamily: "default" | "monospace" | "serif" | "sans-serif";
  /** Text color */
  textColor: string;
  /** Background color */
  backgroundColor: string;
  /** Background opacity (0-1) */
  backgroundOpacity: number;
  /** Position */
  position: "top" | "bottom";
  /** High contrast mode (yellow on black) */
  highContrast: boolean;
  /** Show speaker identification */
  showSpeaker: boolean;
  /** Show sound effects */
  showSoundEffects: boolean;
}

/** Default caption preferences */
export const DEFAULT_CAPTION_PREFS: CaptionPreferences = {
  enabled: false,
  fontSize: "medium",
  fontFamily: "default",
  textColor: "#FFFFFF",
  backgroundColor: "#000000",
  backgroundOpacity: 0.75,
  position: "bottom",
  highContrast: false,
  showSpeaker: true,
  showSoundEffects: true,
};

// =============================================================================
// WEBVTT GENERATION
// =============================================================================

/** Convert a caption track to WebVTT format */
export function trackToWebVTT(track: CaptionTrack): string {
  let vtt = `WEBVTT - ${track.label}\nKind: ${track.kind}\nLanguage: ${track.language}\n\n`;

  for (const cue of track.cues) {
    vtt += `${cue.id}\n`;
    vtt += `${formatVTTTimestamp(cue.startTime)} --> ${formatVTTTimestamp(cue.endTime)}`;

    // Add position/alignment settings
    if (cue.position === "top") {
      vtt += ` line:10%`;
    }
    if (cue.align) {
      vtt += ` align:${cue.align}`;
    }

    vtt += `\n`;

    // Format text based on type
    if (cue.type === "sound_effect") {
      vtt += `[${cue.text}]\n`;
    } else if (cue.type === "music") {
      vtt += `♪ ${cue.text} ♪\n`;
    } else if (cue.type === "audio_desc") {
      vtt += `[AD] ${cue.text}\n`;
    } else if (cue.speaker) {
      vtt += `<v ${cue.speaker}>${cue.text}\n`;
    } else {
      vtt += `${cue.text}\n`;
    }

    vtt += `\n`;
  }

  return vtt;
}

/** Format seconds to WebVTT timestamp (HH:MM:SS.mmm) */
function formatVTTTimestamp(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  return `${pad(h)}:${pad(m)}:${pad(s)}.${String(ms).padStart(3, "0")}`;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

// =============================================================================
// CAPTION TRACK BUILDERS
// =============================================================================

let cueSeq = 0;

/** Create a narration caption track from text chunks */
export function createNarrationTrack(params: {
  mediaId: string;
  chunks: Array<{ text: string; startSec: number; endSec: number }>;
  speaker?: string;
  language?: Language;
}): CaptionTrack {
  const { mediaId, chunks, speaker = "Guide", language = "en" } = params;

  const cues: CaptionCue[] = chunks.map((chunk) => ({
    id: `cue_${++cueSeq}`,
    startTime: chunk.startSec,
    endTime: chunk.endSec,
    text: chunk.text,
    type: "narration" as CaptionCueType,
    speaker,
    position: "bottom" as const,
    align: "center" as const,
  }));

  const langLabels: FullLanguageRecord<string> = langRecord({
    en: "English",
    es: "Español",
    he: "עברית",
  });

  return {
    id: `track_${mediaId}_${language}`,
    language,
    label: `${langLabels[language] || language} Captions`,
    kind: "captions",
    cues,
    durationSec: chunks.length > 0 ? chunks[chunks.length - 1].endSec : 0,
  };
}

/** Create a caption track from plain text (auto-segmented) */
export function createTrackFromText(params: {
  mediaId: string;
  text: string;
  totalDurationSec: number;
  language?: Language;
  speaker?: string;
}): CaptionTrack {
  const { mediaId, text, totalDurationSec, language = "en", speaker = "Guide" } = params;

  // Segment text into ~10-word chunks (standard caption line length)
  const words = text.split(/\s+/);
  const WORDS_PER_CUE = 10;
  const chunks: Array<{ text: string; startSec: number; endSec: number }> = [];

  const wordsPerSecond = words.length / totalDurationSec;

  for (let i = 0; i < words.length; i += WORDS_PER_CUE) {
    const chunkWords = words.slice(i, i + WORDS_PER_CUE);
    const startSec = i / wordsPerSecond;
    const endSec = Math.min((i + WORDS_PER_CUE) / wordsPerSecond, totalDurationSec);

    chunks.push({
      text: chunkWords.join(" "),
      startSec: Math.round(startSec * 100) / 100,
      endSec: Math.round(endSec * 100) / 100,
    });
  }

  return createNarrationTrack({ mediaId, chunks, speaker, language });
}

// =============================================================================
// CAPTION EXPORT
// =============================================================================

/** Export a caption track as a downloadable .vtt file */
export function exportCaptionFile(track: CaptionTrack): Blob {
  const vtt = trackToWebVTT(track);
  return new Blob([vtt], { type: "text/vtt;charset=utf-8" });
}

/** Export caption track as plain text (transcript) */
export function exportTranscript(track: CaptionTrack): string {
  let transcript = `Transcript — ${track.label}\n${"=".repeat(40)}\n\n`;

  for (const cue of track.cues) {
    const time = formatVTTTimestamp(cue.startTime).slice(0, 8);
    const prefix = cue.speaker ? `[${cue.speaker}] ` : "";
    const typePrefix =
      cue.type === "sound_effect" ? "[Sound] " :
      cue.type === "music" ? "[Music] " :
      cue.type === "audio_desc" ? "[Description] " :
      "";

    transcript += `${time}  ${typePrefix}${prefix}${cue.text}\n`;
  }

  return transcript;
}

/** Export as SRT format (for broader compatibility) */
export function exportAsSRT(track: CaptionTrack): string {
  let srt = "";

  track.cues.forEach((cue, index) => {
    srt += `${index + 1}\n`;
    srt += `${formatSRTTimestamp(cue.startTime)} --> ${formatSRTTimestamp(cue.endTime)}\n`;
    srt += `${cue.text}\n\n`;
  });

  return srt;
}

function formatSRTTimestamp(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  return `${pad(h)}:${pad(m)}:${pad(s)},${String(ms).padStart(3, "0")}`;
}

// =============================================================================
// CAPTION STYLE GENERATION
// =============================================================================

/** Generate inline CSS for caption display based on preferences */
export function captionStyles(prefs: CaptionPreferences): Record<string, string> {
  const fontSizeMap = {
    small: "0.875rem",
    medium: "1rem",
    large: "1.25rem",
    "extra-large": "1.5rem",
  };

  const fontFamilyMap = {
    default: "inherit",
    monospace: "'Courier New', Courier, monospace",
    serif: "Georgia, 'Times New Roman', serif",
    "sans-serif": "Arial, Helvetica, sans-serif",
  };

  const bgColor = prefs.highContrast ? "#000000" : prefs.backgroundColor;
  const textColor = prefs.highContrast ? "#FFFF00" : prefs.textColor;
  const bgOpacity = prefs.highContrast ? 1 : prefs.backgroundOpacity;

  return {
    fontSize: fontSizeMap[prefs.fontSize],
    fontFamily: fontFamilyMap[prefs.fontFamily],
    color: textColor,
    backgroundColor: hexToRgba(bgColor, bgOpacity),
    padding: "0.5em 0.75em",
    borderRadius: "4px",
    textAlign: "center",
    lineHeight: "1.5",
    maxWidth: "80%",
    margin: "0 auto",
    position: prefs.position === "top" ? "relative" : "relative",
  };
}

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// =============================================================================
// PERSISTENCE
// =============================================================================

const CAPTION_PREFS_KEY = "musestream-caption-preferences";

/** Save caption preferences */
export function saveCaptionPreferences(prefs: CaptionPreferences): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(CAPTION_PREFS_KEY, JSON.stringify(prefs));
}

/** Load caption preferences */
export function loadCaptionPreferences(): CaptionPreferences {
  if (typeof window === "undefined") return DEFAULT_CAPTION_PREFS;
  try {
    const stored = localStorage.getItem(CAPTION_PREFS_KEY);
    if (stored) return { ...DEFAULT_CAPTION_PREFS, ...JSON.parse(stored) };
  } catch { /* ignore */ }
  return DEFAULT_CAPTION_PREFS;
}

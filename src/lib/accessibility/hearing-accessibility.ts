/**
 * =============================================================================
 * HEARING ACCESSIBILITY
 * =============================================================================
 *
 * Enhancements for deaf/hard-of-hearing visitors:
 *
 *   1. VISUAL CUES — Flash/pulse for audio events, visual timer for
 *      silence moments, visual notification for transitions
 *
 *   2. TRANSCRIPT GENERATION — Clean downloadable text of entire tour
 *
 *   3. CAPTION CUSTOMIZATION — Font, size, spacing, contrast, position,
 *      sync adjustment, dual-language display
 *
 *   4. SIGN LANGUAGE INFO — Museum-specific ASL/BSL tour schedules
 *
 * Principles:
 *   - Every audio event has a visual equivalent
 *   - Captions are not an afterthought — they're a first-class experience
 *   - Haptic patterns always paired with visual cues
 * =============================================================================
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type VisualCueType =
  | "narration_start"
  | "narration_end"
  | "stop_transition"
  | "silence_moment"
  | "question_received"
  | "error"
  | "tour_complete";

export interface VisualCue {
  type: VisualCueType;
  animation: "pulse" | "flash" | "glow" | "slide";
  color: string;
  durationMs: number;
  ariaAnnouncement: string;
}

export type CaptionFontFamily = "sans-serif" | "serif" | "dyslexia";

export type CaptionPosition = "top" | "middle" | "bottom";

export type CaptionLineSpacing = "tight" | "normal" | "relaxed";

export interface CaptionCustomization {
  fontFamily: CaptionFontFamily;
  fontSizePx: number;
  lineSpacing: CaptionLineSpacing;
  backgroundOpacity: number;
  highContrast: boolean;
  position: CaptionPosition;
  syncOffsetMs: number;
  showSpeakerLabels: boolean;
  /** Dual-language mode: show tour language + native language */
  dualLanguage: boolean;
  nativeLanguage?: Language;
}

export interface SilenceVisualTimer {
  totalSec: number;
  elapsedSec: number;
  label: string;
  visualPercentage: number;
}

export interface TranscriptEntry {
  stopIndex: number;
  stopTitle: string;
  type: "narration" | "description" | "question" | "answer";
  text: string;
  timestamp: string;
}

export interface TourTranscript {
  museumName: string;
  tourDate: string;
  language: Language;
  entries: TranscriptEntry[];
  totalStops: number;
}

export interface SignLanguageInfo {
  available: boolean;
  languages: string[];
  schedule?: string;
  bookingUrl?: string;
  notes?: string;
}

// =============================================================================
// 1. VISUAL CUES
// =============================================================================

export function getVisualCue(
  type: VisualCueType,
  language: Language = "en",
): VisualCue {
  const labels = CUE_LABELS[language] || CUE_LABELS.en;
  const label = labels[type];

  const configs: Record<VisualCueType, Omit<VisualCue, "type" | "ariaAnnouncement">> = {
    narration_start:   { animation: "pulse", color: "#488B76", durationMs: 800 },
    narration_end:     { animation: "glow",  color: "#C17A4A", durationMs: 600 },
    stop_transition:   { animation: "slide", color: "#5B8DBE", durationMs: 1000 },
    silence_moment:    { animation: "glow",  color: "#9B6B9E", durationMs: 500 },
    question_received: { animation: "flash", color: "#D4A843", durationMs: 400 },
    error:             { animation: "flash", color: "#C46B6B", durationMs: 600 },
    tour_complete:     { animation: "glow",  color: "#488B76", durationMs: 1500 },
  };

  const config = configs[type];
  return { type, ariaAnnouncement: label, ...config };
}

/**
 * Get all visual cue types with their configurations.
 */
export function getAllVisualCues(language: Language = "en"): VisualCue[] {
  const types: VisualCueType[] = [
    "narration_start", "narration_end", "stop_transition",
    "silence_moment", "question_received", "error", "tour_complete",
  ];
  return types.map((t) => getVisualCue(t, language));
}

const CUE_LABELS: FullLanguageRecord<Record<VisualCueType, string>> = langRecord({
  en: {
    narration_start: "Guide is speaking",
    narration_end: "Guide has finished speaking",
    stop_transition: "Moving to the next stop",
    silence_moment: "Moment of silence — take time to observe",
    question_received: "Your question has been received",
    error: "Something went wrong",
    tour_complete: "Tour is complete",
  },
  es: {
    narration_start: "El guía está hablando",
    narration_end: "El guía terminó de hablar",
    stop_transition: "Moviendo a la siguiente parada",
    silence_moment: "Momento de silencio — toma tiempo para observar",
    question_received: "Tu pregunta fue recibida",
    error: "Algo salió mal",
    tour_complete: "El tour ha terminado",
  },
  he: {
    narration_start: "המדריך מדבר",
    narration_end: "המדריך סיים לדבר",
    stop_transition: "עוברים לתחנה הבאה",
    silence_moment: "רגע של שקט — קחו זמן להתבונן",
    question_received: "השאלה שלך התקבלה",
    error: "משהו השתבש",
    tour_complete: "הסיור הסתיים",
  },
});

// =============================================================================
// 2. SILENCE VISUAL TIMER
// =============================================================================

export function createSilenceTimer(
  totalSec: number,
  language: Language = "en",
): SilenceVisualTimer {
  const labels = SILENCE_LABELS[language] || SILENCE_LABELS.en;
  return {
    totalSec,
    elapsedSec: 0,
    label: labels.silenceActive.replace("{sec}", String(totalSec)),
    visualPercentage: 0,
  };
}

export function updateSilenceTimer(
  timer: SilenceVisualTimer,
  elapsedSec: number,
  language: Language = "en",
): SilenceVisualTimer {
  const labels = SILENCE_LABELS[language] || SILENCE_LABELS.en;
  const remaining = Math.max(0, timer.totalSec - elapsedSec);
  const percentage = Math.min(100, Math.round((elapsedSec / timer.totalSec) * 100));

  return {
    ...timer,
    elapsedSec,
    label: remaining > 0
      ? labels.silenceRemaining.replace("{sec}", String(remaining))
      : labels.silenceComplete,
    visualPercentage: percentage,
  };
}

const SILENCE_LABELS: FullLanguageRecord<{
  silenceActive: string;
  silenceRemaining: string;
  silenceComplete: string;
}> = langRecord({
  en: {
    silenceActive: "Silent observation: {sec} seconds",
    silenceRemaining: "{sec} seconds remaining",
    silenceComplete: "Silence moment complete",
  },
  es: {
    silenceActive: "Observación en silencio: {sec} segundos",
    silenceRemaining: "{sec} segundos restantes",
    silenceComplete: "Momento de silencio completado",
  },
  he: {
    silenceActive: "התבוננות בשקט: {sec} שניות",
    silenceRemaining: "{sec} שניות נותרו",
    silenceComplete: "רגע השקט הסתיים",
  },
});

// =============================================================================
// 3. CAPTION CUSTOMIZATION
// =============================================================================

export const DEFAULT_CAPTION_CUSTOMIZATION: CaptionCustomization = {
  fontFamily: "sans-serif",
  fontSizePx: 18,
  lineSpacing: "normal",
  backgroundOpacity: 0.8,
  highContrast: false,
  position: "bottom",
  syncOffsetMs: 0,
  showSpeakerLabels: true,
  dualLanguage: false,
};

export function getCaptionStyles(prefs: CaptionCustomization): Record<string, string> {
  const fontMap: Record<CaptionFontFamily, string> = {
    "sans-serif": "'Inter', 'Helvetica Neue', sans-serif",
    "serif": "'Georgia', 'Times New Roman', serif",
    "dyslexia": "'OpenDyslexic', 'Comic Sans MS', sans-serif",
  };

  const lineHeightMap: Record<CaptionLineSpacing, string> = {
    tight: "1.3",
    normal: "1.6",
    relaxed: "2.0",
  };

  const bgColor = prefs.highContrast ? "rgba(0,0,0,1)" : `rgba(0,0,0,${prefs.backgroundOpacity})`;
  const textColor = prefs.highContrast ? "#FFFF00" : "#FFFFFF";

  return {
    fontFamily: fontMap[prefs.fontFamily],
    fontSize: `${prefs.fontSizePx}px`,
    lineHeight: lineHeightMap[prefs.lineSpacing],
    backgroundColor: bgColor,
    color: textColor,
    padding: "8px 16px",
    borderRadius: "8px",
    maxWidth: "90vw",
    textAlign: "center",
  };
}

/**
 * Validate caption font size is within acceptable range.
 */
export function clampFontSize(size: number): number {
  return Math.max(14, Math.min(28, size));
}

/**
 * Validate sync offset is within acceptable range.
 */
export function clampSyncOffset(offsetMs: number): number {
  return Math.max(-2000, Math.min(2000, offsetMs));
}

// =============================================================================
// 4. TRANSCRIPT GENERATION
// =============================================================================

export function buildTourTranscript(
  museumName: string,
  entries: TranscriptEntry[],
  language: Language = "en",
): TourTranscript {
  return {
    museumName,
    tourDate: new Date().toISOString(),
    language,
    entries,
    totalStops: new Set(entries.map((e) => e.stopIndex)).size,
  };
}

export function transcriptToText(transcript: TourTranscript): string {
  const lines: string[] = [
    `Tour Transcript: ${transcript.museumName}`,
    `Date: ${new Date(transcript.tourDate).toLocaleDateString()}`,
    `Language: ${transcript.language}`,
    `Total Stops: ${transcript.totalStops}`,
    "",
    "---",
    "",
  ];

  let currentStop = -1;
  for (const entry of transcript.entries) {
    if (entry.stopIndex !== currentStop) {
      currentStop = entry.stopIndex;
      lines.push(`## Stop ${currentStop + 1}: ${entry.stopTitle}`);
      lines.push("");
    }

    const prefix = entry.type === "question" ? "Q: " : entry.type === "answer" ? "A: " : "";
    lines.push(`${prefix}${entry.text}`);
    lines.push("");
  }

  return lines.join("\n");
}

// =============================================================================
// 5. SIGN LANGUAGE INFO
// =============================================================================

export function getSignLanguageInfo(museumId: string): SignLanguageInfo {
  const known = KNOWN_SIGN_LANGUAGE_MUSEUMS[museumId];
  if (known) return known;

  return {
    available: false,
    languages: [],
  };
}

export function formatSignLanguageMessage(
  info: SignLanguageInfo,
  language: Language = "en",
): string | null {
  if (!info.available) return null;

  const templates = SIGN_TEMPLATES[language] || SIGN_TEMPLATES.en;
  let msg = templates.available.replace("{languages}", info.languages.join(", "));
  if (info.schedule) {
    msg += " " + templates.schedule.replace("{schedule}", info.schedule);
  }
  return msg;
}

const KNOWN_SIGN_LANGUAGE_MUSEUMS: Record<string, SignLanguageInfo> = {
  met: {
    available: true,
    languages: ["ASL"],
    schedule: "First and third Saturday of each month",
    bookingUrl: "https://www.metmuseum.org/events/programs/access",
    notes: "Free with admission",
  },
  moma: {
    available: true,
    languages: ["ASL"],
    schedule: "Every Wednesday at 2pm",
    bookingUrl: "https://www.moma.org/visit/accessibility",
  },
  aic: {
    available: true,
    languages: ["ASL"],
    schedule: "Monthly, check website for dates",
    bookingUrl: "https://www.artic.edu/visit/accessibility",
  },
};

const SIGN_TEMPLATES: FullLanguageRecord<{ available: string; schedule: string }> = langRecord({
  en: {
    available: "This museum offers {languages} sign language tours.",
    schedule: "Schedule: {schedule}.",
  },
  es: {
    available: "Este museo ofrece tours en lengua de señas: {languages}.",
    schedule: "Horario: {schedule}.",
  },
  he: {
    available: "מוזיאון זה מציע סיורים בשפת הסימנים: {languages}.",
    schedule: "לוח זמנים: {schedule}.",
  },
});

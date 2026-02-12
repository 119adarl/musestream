/**
 * =============================================================================
 * EXTENDED AUDIO DESCRIPTIONS (WCAG 2.2 SC 1.2.7 — Level AAA)
 * =============================================================================
 *
 * Goes beyond the existing audio-descriptions.ts to provide:
 * 1. Descriptions for ALL visual content, not just artwork narration:
 *    - UI elements and interactive controls
 *    - Map/wayfinding visuals
 *    - Floor plans and navigation overlays
 *    - Photo albums and shared images
 *    - Data visualizations (charts, graphs)
 *    - Decorative elements that provide context
 *
 * 2. Extended audio descriptions (SC 1.2.7):
 *    - Pauses narration to insert description of visual action
 *    - Provides time-synced descriptions for temporal media
 *    - Enables user to request "describe what I see" on demand
 *
 * 3. Multi-format output:
 *    - Spoken (via TTS)
 *    - Text (screen reader)
 *    - Braille-friendly (simplified structure)
 *
 * References:
 *   - https://www.w3.org/TR/WCAG22/#extended-audio-description-prerecorded
 *   - Audio Description Project (ACB) guidelines
 * =============================================================================
 */

import type { Language } from "../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/** Categories of visual content that need description */
export type VisualContentType =
  | "artwork"         // Paintings, sculptures, installations
  | "ui_control"      // Buttons, toggles, interactive elements
  | "map"             // Floor plans, wayfinding
  | "navigation"      // AR arrows, direction indicators
  | "photo"           // Shared photos, album images
  | "chart"           // Analytics, data visualizations
  | "icon"            // Informational icons
  | "decoration"      // Ambient/decorative visuals with contextual meaning
  | "environment"     // Room/gallery environment descriptions
  | "transition";     // Visual transitions between sections

/** An extended audio description entry */
export interface ExtendedDescription {
  /** Unique ID */
  id: string;
  /** Content type */
  type: VisualContentType;
  /** Short description (for tooltips, alt text) */
  short: string;
  /** Full description (for screen readers, spoken AD) */
  full: string;
  /** Extended description with pause point (for AD tracks) */
  extended: string;
  /** Whether this pauses the main narration when spoken */
  pausesNarration: boolean;
  /** Time offset if synced with audio (seconds) */
  timeOffsetSec?: number;
  /** Duration of the description when spoken (estimated seconds) */
  estimatedDurationSec: number;
  /** Language */
  language: Language;
}

/** An audio description track (list of timed descriptions) */
export interface AudioDescriptionTrack {
  /** Track ID (matches the media/narration it describes) */
  mediaId: string;
  /** Language */
  language: Language;
  /** Ordered descriptions with timing */
  entries: ExtendedDescription[];
  /** Total duration of all descriptions */
  totalDurationSec: number;
}

// =============================================================================
// DESCRIPTION GENERATORS
// =============================================================================

/** Estimate spoken duration (average 150 words per minute) */
function estimateDuration(text: string): number {
  const words = text.split(/\s+/).length;
  return Math.ceil((words / 150) * 60);
}

let descSeq = 0;

/** Generate a description for a UI control */
export function describeUIControl(params: {
  controlType: "button" | "toggle" | "slider" | "menu" | "dialog" | "tab";
  label: string;
  state?: string;
  context?: string;
  language?: Language;
}): ExtendedDescription {
  const { controlType, label, state, context, language = "en" } = params;
  const stateText = state ? `, currently ${state}` : "";
  const contextText = context ? `. ${context}` : "";

  const full = `${controlType}: ${label}${stateText}${contextText}`;
  const extended = `This is a ${controlType} labeled "${label}"${stateText}. ${context || `Activate to use this ${controlType}.`}`;

  return {
    id: `desc_ui_${++descSeq}`,
    type: "ui_control",
    short: label,
    full,
    extended,
    pausesNarration: false,
    estimatedDurationSec: estimateDuration(extended),
    language,
  };
}

/** Generate a description for a map or floor plan */
export function describeMap(params: {
  mapType: "floor_plan" | "wayfinding" | "ar_overlay" | "campus_map";
  currentLocation?: string;
  destination?: string;
  landmarks?: string[];
  language?: Language;
}): ExtendedDescription {
  const { mapType, currentLocation, destination, landmarks, language = "en" } = params;

  const locationText = currentLocation ? `You are currently at ${currentLocation}. ` : "";
  const destText = destination ? `Your next destination is ${destination}. ` : "";
  const landmarkText = landmarks?.length
    ? `Nearby landmarks include: ${landmarks.join(", ")}. `
    : "";

  const full = `${locationText}${destText}${landmarkText}`;
  const extended =
    `Map description: ${locationText}${destText}${landmarkText}` +
    `The map shows the layout of this section of the museum with your route highlighted.`;

  return {
    id: `desc_map_${++descSeq}`,
    type: "map",
    short: `Map: ${destination || "museum layout"}`,
    full,
    extended,
    pausesNarration: true,
    estimatedDurationSec: estimateDuration(extended),
    language,
  };
}

/** Generate a description for a photograph or image */
export function describePhoto(params: {
  subject: string;
  context?: string;
  photographer?: string;
  visualDetails?: string;
  language?: Language;
}): ExtendedDescription {
  const { subject, context, photographer, visualDetails, language = "en" } = params;

  const byText = photographer ? ` taken by ${photographer}` : "";
  const detailText = visualDetails ? ` ${visualDetails}` : "";
  const contextText = context ? ` ${context}` : "";

  const short = `Photo: ${subject}`;
  const full = `Photograph of ${subject}${byText}.${contextText}${detailText}`;
  const extended =
    `This photograph shows ${subject}${byText}. ` +
    `${contextText} ` +
    `${visualDetails || "The image captures a moment from your museum visit."}`;

  return {
    id: `desc_photo_${++descSeq}`,
    type: "photo",
    short,
    full,
    extended,
    pausesNarration: false,
    estimatedDurationSec: estimateDuration(extended),
    language,
  };
}

/** Generate a description for a data visualization */
export function describeChart(params: {
  chartType: "bar" | "line" | "pie" | "number" | "table";
  title: string;
  summary: string;
  keyDataPoints?: string[];
  language?: Language;
}): ExtendedDescription {
  const { chartType, title, summary, keyDataPoints, language = "en" } = params;

  const dataText = keyDataPoints?.length
    ? ` Key data points: ${keyDataPoints.join("; ")}.`
    : "";

  const short = `${chartType} chart: ${title}`;
  const full = `${title}. ${summary}${dataText}`;
  const extended =
    `This ${chartType} chart is titled "${title}". ${summary} ` +
    `${dataText} ` +
    `The full data is available in tabular format below the chart.`;

  return {
    id: `desc_chart_${++descSeq}`,
    type: "chart",
    short,
    full,
    extended,
    pausesNarration: false,
    estimatedDurationSec: estimateDuration(extended),
    language,
  };
}

/** Generate a gallery/environment description */
export function describeEnvironment(params: {
  roomName: string;
  atmosphere?: string;
  artworkCount?: number;
  layout?: string;
  language?: Language;
}): ExtendedDescription {
  const { roomName, atmosphere, artworkCount, layout, language = "en" } = params;

  const countText = artworkCount ? `It contains ${artworkCount} featured works. ` : "";
  const atmosphereText = atmosphere ? `The atmosphere is ${atmosphere}. ` : "";
  const layoutText = layout || "Artworks are displayed along the walls at visitor eye level.";

  const full = `Entering ${roomName}. ${countText}${atmosphereText}${layoutText}`;
  const extended =
    `You are now entering ${roomName}. Take a moment to orient yourself. ` +
    `${countText}${atmosphereText}${layoutText} ` +
    `I'll describe each artwork as we approach it.`;

  return {
    id: `desc_env_${++descSeq}`,
    type: "environment",
    short: `Gallery: ${roomName}`,
    full,
    extended,
    pausesNarration: true,
    estimatedDurationSec: estimateDuration(extended),
    language,
  };
}

/** Generate a transition description */
export function describeTransition(params: {
  from: string;
  to: string;
  direction?: string;
  distance?: string;
  language?: Language;
}): ExtendedDescription {
  const { from, to, direction, distance, language = "en" } = params;

  const dirText = direction ? `Head ${direction}` : "Continue forward";
  const distText = distance ? ` (approximately ${distance})` : "";

  const short = `Walking to ${to}`;
  const full = `${dirText}${distText}. You're leaving "${from}" and heading to "${to}".`;
  const extended =
    `We're now walking from "${from}" to "${to}". ${dirText}${distText}. ` +
    `I'll describe the next artwork when we arrive. ` +
    `If you need directions, say "Where am I?" at any time.`;

  return {
    id: `desc_trans_${++descSeq}`,
    type: "transition",
    short,
    full,
    extended,
    pausesNarration: true,
    estimatedDurationSec: estimateDuration(extended),
    language,
  };
}

// =============================================================================
// AUDIO DESCRIPTION TRACK BUILDER
// =============================================================================

/** Build an AD track from an array of descriptions */
export function buildADTrack(
  mediaId: string,
  entries: ExtendedDescription[],
  language: Language = "en"
): AudioDescriptionTrack {
  let cumulativeTime = 0;

  const timedEntries = entries.map((entry) => {
    const timed = { ...entry, timeOffsetSec: cumulativeTime };
    cumulativeTime += entry.estimatedDurationSec + 1; // 1s gap between descriptions
    return timed;
  });

  return {
    mediaId,
    language,
    entries: timedEntries,
    totalDurationSec: cumulativeTime,
  };
}

/** Convert AD track to WebVTT format (for caption fallback) */
export function adTrackToWebVTT(track: AudioDescriptionTrack): string {
  let vtt = "WEBVTT - Audio Descriptions\n\n";

  for (const entry of track.entries) {
    const start = formatVTTTime(entry.timeOffsetSec ?? 0);
    const end = formatVTTTime((entry.timeOffsetSec ?? 0) + entry.estimatedDurationSec);
    vtt += `${start} --> ${end}\n`;
    vtt += `[AD] ${entry.full}\n\n`;
  }

  return vtt;
}

function formatVTTTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  const ms = Math.round((seconds % 1) * 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(ms).padStart(3, "0")}`;
}

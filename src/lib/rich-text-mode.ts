/**
 * =============================================================================
 * RICH TEXT MODE — First-class reading experience for deaf/HoH visitors
 * =============================================================================
 *
 * This is NOT a fallback. This is THE product for visitors who experience
 * museums through text. Every stop's rich narrative data is decomposed into
 * structured, beautifully formatted reading sections:
 *
 *   1. SECTION DECOMPOSITION — Break narrative into readable chunks
 *      (story hook, observation prompt, human story, detail pointer)
 *
 *   2. DETAIL POINTERS — "Look at the brushwork in the upper-left corner"
 *      with directional cues and visual emphasis markers
 *
 *   3. VISUAL RHYTHM — Replace audio pacing with reading rhythm indicators
 *      (section breaks, breathing markers, emphasis cues)
 *
 *   4. ASL INTEGRATION — Surface sign language video endpoints for
 *      partner museums that provide them
 *
 * All text is warm, guide-voiced, and formatted for comfortable reading
 * — never a cold wall of text.
 *
 * =============================================================================
 */

import type { VisitPlanStop, TourStopNarrative } from "@/types/tour";

/**
 * Narrative as stored on a stop, plus optional fields that older persisted
 * plans carried (storyHook / observationPrompt / humanConnection). They are
 * rendered when present and ignored otherwise.
 */
type ReadableNarrative = TourStopNarrative & {
  storyHook?: string;
  observationPrompt?: string;
  humanConnection?: string;
};

/**
 * emotionalIntent is a plain string on current plans; older plans stored
 * an object with a `tone` field.
 */
function emotionalToneOf(intent: unknown): string {
  if (typeof intent === "string" && intent) return intent;
  if (intent && typeof intent === "object" && "tone" in intent) {
    const tone = (intent as { tone?: unknown }).tone;
    if (typeof tone === "string" && tone) return tone;
  }
  return "neutral";
}
import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

/** A structured section of narration for rich text display */
export interface NarrationSection {
  /** Section type determines rendering style */
  type: NarrationSectionType;
  /** Display label for this section */
  label: string;
  /** The text content */
  text: string;
  /** Icon hint for UI rendering */
  icon: string;
  /** Visual emphasis level (affects typography) */
  emphasis: "normal" | "highlight" | "quiet" | "dramatic";
}

export type NarrationSectionType =
  | "hook"           // Opening hook — draws the reader in
  | "observation"    // "Look at..." — what to notice
  | "story"          // Human story behind the artwork
  | "meaning"        // Why this matters (emotional hook)
  | "detail"         // Specific visual detail pointer
  | "hidden"         // Hidden detail most visitors miss
  | "silence"        // Pause moment — visual breathing space
  | "aside"          // Guide's personal aside
  | "conflict"       // Tension or controversy
  | "transition"     // Bridge to next stop
  | "context"        // Historical/cultural context
  | "imagination";   // "Imagine..." prompt

/** A visual detail pointer with spatial direction */
export interface DetailPointer {
  /** The detail description */
  text: string;
  /** Spatial direction cue */
  direction?: "upper-left" | "upper-right" | "lower-left" | "lower-right"
    | "center" | "foreground" | "background" | "left-side" | "right-side"
    | "top" | "bottom" | "edge";
  /** What aspect to focus on */
  aspect?: "brushwork" | "color" | "composition" | "texture" | "symbolism"
    | "light" | "gesture" | "expression" | "scale" | "material" | "detail";
  /** Emphasis level */
  emphasis: "subtle" | "important" | "key";
}

/** Visual rhythm indicator — replaces audio pacing */
export interface VisualRhythmMarker {
  /** Type of rhythm cue */
  type: "breath" | "section-break" | "emphasis" | "slow-down" | "dramatic-pause"
    | "reflection" | "transition";
  /** Position in the reading flow (between which sections) */
  afterSection: number;
  /** Duration hint (how long to linger) */
  durationHint: "brief" | "moderate" | "extended";
  /** Optional text cue */
  cue?: string;
}

/** ASL video integration point */
export interface ASLVideoPoint {
  /** Stop ID this video corresponds to */
  stopId: string;
  /** Video URL (from museum partner) */
  videoUrl?: string;
  /** Whether ASL is available for this stop */
  available: boolean;
  /** Museum partner that provides the ASL content */
  provider?: string;
  /** Thumbnail URL */
  thumbnailUrl?: string;
  /** Duration in seconds */
  durationSec?: number;
}

/** Complete rich text rendering data for a stop */
export interface RichTextStopData {
  /** Structured narration sections */
  sections: NarrationSection[];
  /** Detail pointers extracted from narration */
  detailPointers: DetailPointer[];
  /** Visual rhythm markers */
  rhythmMarkers: VisualRhythmMarker[];
  /** ASL video availability */
  aslVideo: ASLVideoPoint;
  /** Reading time estimate in seconds */
  estimatedReadTimeSec: number;
  /** Rhythm profile from the stop */
  rhythmProfile: string;
  /** Stop emotional intent */
  emotionalTone: string;
}

// =============================================================================
// ASL PARTNER REGISTRY
// =============================================================================

/** Museums that provide ASL content */
export interface ASLPartner {
  museumId: string;
  museumName: string;
  /** Base URL for ASL video endpoints */
  baseUrl: string;
  /** Whether all stops have ASL or only selected highlights */
  coverage: "full" | "highlights" | "selected";
}

const ASL_PARTNERS: ASLPartner[] = [
  {
    museumId: "aic",
    museumName: "Art Institute of Chicago",
    baseUrl: "https://www.artic.edu/asl",
    coverage: "highlights",
  },
  {
    museumId: "met",
    museumName: "The Metropolitan Museum of Art",
    baseUrl: "https://www.metmuseum.org/asl",
    coverage: "selected",
  },
  {
    museumId: "moma",
    museumName: "Museum of Modern Art",
    baseUrl: "https://www.moma.org/asl",
    coverage: "highlights",
  },
];

/**
 * Check if a museum has an ASL partner.
 */
export function getASLPartner(museumId: string): ASLPartner | null {
  return ASL_PARTNERS.find(p => p.museumId === museumId) || null;
}

/**
 * Read the display text of a stop enrichment. Stored tours come in several
 * generations: the value may be a plain string, an object using an older
 * field name, or the current typed object. Returns the first non-empty string
 * found under `keys`, in order.
 */
function pickText(value: unknown, keys: readonly string[]): string | null {
  if (typeof value === "string") return value || null;
  if (typeof value !== "object" || value === null) return null;
  const fields = new Map<string, unknown>(Object.entries(value));
  for (const key of keys) {
    const candidate = fields.get(key);
    if (typeof candidate === "string" && candidate) return candidate;
  }
  return null;
}

/**
 * Build ASL video point for a stop.
 */
export function buildASLVideoPoint(
  stop: VisitPlanStop,
  museumId: string,
): ASLVideoPoint {
  const partner = getASLPartner(museumId);
  if (!partner) {
    return { stopId: stop.id, available: false };
  }

  // In production, this would check the partner's API for video availability.
  // For now, we indicate availability for highlight stops.
  // `isFamous` is set by some tour sources but is not part of VisitPlanStop.
  const isHighlight = ("isFamous" in stop && !!stop.isFamous) ||
    stop.narrativeRole === "emotional-peak";

  const available = partner.coverage === "full" ||
    (partner.coverage === "highlights" && isHighlight) ||
    partner.coverage === "selected";

  return {
    stopId: stop.id,
    available,
    provider: partner.museumName,
    videoUrl: available ? `${partner.baseUrl}/stops/${encodeURIComponent(stop.id)}` : undefined,
    durationSec: available ? (stop.durationMin || 3) * 60 : undefined,
  };
}

// =============================================================================
// 1. SECTION DECOMPOSITION
// =============================================================================

/**
 * Decompose a stop's rich narrative data into structured reading sections.
 * This is the core function that transforms a wall of text into a
 * beautiful, structured reading experience.
 */
export function decomposeSections(
  stop: VisitPlanStop,
  language: Language = "en",
): NarrationSection[] {
  const sections: NarrationSection[] = [];
  const narrative: ReadableNarrative | undefined = stop.narrative;
  const labels = SECTION_LABELS[language] || SECTION_LABELS.en;

  if (!narrative) {
    // Fallback: use legacy fields
    const fallback = stop.shortSpokenText || "";
    if (fallback) {
      sections.push({
        type: "hook",
        label: labels.narration,
        text: fallback,
        icon: "book",
        emphasis: "normal",
      });
    }
    return sections;
  }

  // ── Story hook (opening) ──
  if (narrative.storyHook) {
    sections.push({
      type: "hook",
      label: labels.hook,
      text: narrative.storyHook,
      icon: "sparkle",
      emphasis: "highlight",
    });
  }

  // ── Observation prompt ──
  if (narrative.observationPrompt || narrative.whatToNotice) {
    sections.push({
      type: "observation",
      label: labels.lookAt,
      text: narrative.whatToNotice || narrative.observationPrompt || "",
      icon: "eye",
      emphasis: "normal",
    });
  }

  // ── Human story ──
  if (narrative.humanStory || narrative.humanConnection) {
    sections.push({
      type: "story",
      label: labels.story,
      text: narrative.humanStory || narrative.humanConnection || "",
      icon: "heart",
      emphasis: "normal",
    });
  }

  // ── Emotional hook / meaning ──
  if (narrative.emotionalHook || narrative.whyThisStopMatters) {
    sections.push({
      type: "meaning",
      label: labels.meaning,
      text: narrative.emotionalHook || narrative.whyThisStopMatters,
      icon: "lightbulb",
      emphasis: "dramatic",
    });
  }

  // ── Hidden detail (if available) ──
  if (stop.hiddenDetailMoment) {
    const h = stop.hiddenDetailMoment;
    const text = pickText(h, ["detail", "text"]);
    if (text) {
      sections.push({
        type: "hidden",
        label: labels.hidden,
        text,
        icon: "search",
        emphasis: "highlight",
      });
    }
  }

  // ── Guide aside ──
  if (stop.guideAside) {
    const a = stop.guideAside;
    const text = pickText(a, ["text", "spokenText"]);
    if (text) {
      sections.push({
        type: "aside",
        label: labels.aside,
        text,
        icon: "message",
        emphasis: "quiet",
      });
    }
  }

  // ── Conflict / tension ──
  if (narrative.conflict) {
    const c = narrative.conflict;
    const text = pickText(c, ["description", "text", "narration"]);
    if (text) {
      sections.push({
        type: "conflict",
        label: labels.conflict,
        text,
        icon: "alert",
        emphasis: "dramatic",
      });
    }
  }

  // ── Imagination prompt ──
  if (stop.imaginationPrompt) {
    const ip = stop.imaginationPrompt;
    const text = pickText(ip, ["prompt", "text", "spokenPrompt"]);
    if (text) {
      sections.push({
        type: "imagination",
        label: labels.imagine,
        text,
        icon: "cloud",
        emphasis: "quiet",
      });
    }
  }

  // ── Full narration as context (if sections are sparse) ──
  if (sections.length < 2 && narrative.spokenNarration) {
    sections.push({
      type: "context",
      label: labels.narration,
      text: narrative.spokenNarration,
      icon: "book",
      emphasis: "normal",
    });
  }

  return sections;
}

// =============================================================================
// 2. DETAIL POINTERS
// =============================================================================

/** Spatial direction patterns in narration text */
const DIRECTION_PATTERNS: Array<{ pattern: RegExp; direction: DetailPointer["direction"] }> = [
  { pattern: /\bupper[\s-]?left\b/i, direction: "upper-left" },
  { pattern: /\bupper[\s-]?right\b/i, direction: "upper-right" },
  { pattern: /\blower[\s-]?left\b/i, direction: "lower-left" },
  { pattern: /\blower[\s-]?right\b/i, direction: "lower-right" },
  { pattern: /\bleft[\s-]?side\b|\bto the left\b|\bon the left\b/i, direction: "left-side" },
  { pattern: /\bright[\s-]?side\b|\bto the right\b|\bon the right\b/i, direction: "right-side" },
  { pattern: /\bforeground\b|\bin front\b/i, direction: "foreground" },
  { pattern: /\bbackground\b|\bbehind\b|\bin the back\b/i, direction: "background" },
  { pattern: /\bcenter\b|\bmiddle\b|\bcentral\b/i, direction: "center" },
  { pattern: /\btop\b|\babove\b|\bceiling\b/i, direction: "top" },
  { pattern: /\bbottom\b|\bbelow\b|\bbase\b/i, direction: "bottom" },
  { pattern: /\bedge\b|\bcorner\b|\bborder\b/i, direction: "edge" },
];

/** Aspect patterns in narration text */
const ASPECT_PATTERNS: Array<{ pattern: RegExp; aspect: DetailPointer["aspect"] }> = [
  { pattern: /\bbrushwork\b|\bbrush\s?stroke/i, aspect: "brushwork" },
  { pattern: /\bcolor\b|\bpalette\b|\bhue\b|\btone\b/i, aspect: "color" },
  { pattern: /\bcomposition\b|\barrangement\b|\blayout\b/i, aspect: "composition" },
  { pattern: /\btexture\b|\bsurface\b|\bimpasto\b/i, aspect: "texture" },
  { pattern: /\bsymbol\b|\biconography\b|\brepresent/i, aspect: "symbolism" },
  { pattern: /\blight\b|\bshadow\b|\bchiaroscuro\b|\billuminat/i, aspect: "light" },
  { pattern: /\bgesture\b|\bhand\b|\bposture\b|\bpose\b/i, aspect: "gesture" },
  { pattern: /\bexpression\b|\bface\b|\beyes\b|\bgaze\b/i, aspect: "expression" },
  { pattern: /\bscale\b|\bsize\b|\bmonumental\b|\btiny\b/i, aspect: "scale" },
  { pattern: /\bmarble\b|\bbronze\b|\bwood\b|\bstone\b|\bmetal/i, aspect: "material" },
];

/**
 * Extract visual detail pointers from narration text.
 * Identifies "look at..." phrases with spatial directions and aspect cues.
 */
export function extractDetailPointers(
  stop: VisitPlanStop,
): DetailPointer[] {
  const pointers: DetailPointer[] = [];
  const narrative: ReadableNarrative | undefined = stop.narrative;

  // Gather all text sources
  const texts: string[] = [];
  if (narrative?.whatToNotice) texts.push(narrative.whatToNotice);
  if (narrative?.observationPrompt) texts.push(narrative.observationPrompt);
  if (narrative?.spokenNarration) texts.push(narrative.spokenNarration);
  if (stop.sensoryCue) {
    const cue = stop.sensoryCue;
    for (const key of ["text", "cue", "spokenCue"]) {
      const text = pickText(cue, [key]);
      if (text) texts.push(text);
    }
  }

  const fullText = texts.join(" ");
  if (!fullText) return pointers;

  // Split into sentences
  const sentences = fullText.split(/[.!?]+/).map(s => s.trim()).filter(s => s.length > 10);

  for (const sentence of sentences) {
    const isObservational = /\b(look|notice|see|observe|spot|find|check|examine)\b/i.test(sentence);
    if (!isObservational) continue;

    // Find direction
    let direction: DetailPointer["direction"] | undefined;
    for (const { pattern, direction: dir } of DIRECTION_PATTERNS) {
      if (pattern.test(sentence)) { direction = dir; break; }
    }

    // Find aspect
    let aspect: DetailPointer["aspect"] | undefined;
    for (const { pattern, aspect: asp } of ASPECT_PATTERNS) {
      if (pattern.test(sentence)) { aspect = asp; break; }
    }

    pointers.push({
      text: sentence,
      direction,
      aspect,
      emphasis: direction ? "key" : aspect ? "important" : "subtle",
    });
  }

  return pointers;
}

// =============================================================================
// 3. VISUAL RHYTHM
// =============================================================================

/**
 * Generate visual rhythm markers for a stop based on its rhythm profile
 * and section structure.
 */
export function generateVisualRhythm(
  sections: NarrationSection[],
  rhythmProfile: string,
): VisualRhythmMarker[] {
  const markers: VisualRhythmMarker[] = [];

  if (sections.length === 0) return markers;

  // Add breathing space after hook
  if (sections.length > 1) {
    markers.push({
      type: "breath",
      afterSection: 0,
      durationHint: "brief",
    });
  }

  // Add section breaks between major sections
  for (let i = 1; i < sections.length - 1; i++) {
    const section = sections[i];
    const nextSection = sections[i + 1];

    if (section.type === "story" && nextSection?.type === "meaning") {
      markers.push({
        type: "dramatic-pause",
        afterSection: i,
        durationHint: "moderate",
        cue: "•  •  •",
      });
    } else if (section.type === "observation" || section.type === "hidden") {
      markers.push({
        type: "emphasis",
        afterSection: i,
        durationHint: "brief",
      });
    } else if (section.emphasis === "dramatic") {
      markers.push({
        type: "slow-down",
        afterSection: i,
        durationHint: "moderate",
      });
    }
  }

  // Add reflection pause before the last section for immersive stops
  if (rhythmProfile === "immersive" && sections.length > 2) {
    markers.push({
      type: "reflection",
      afterSection: sections.length - 2,
      durationHint: "extended",
      cue: "— take a breath —",
    });
  }

  // Add transition marker at the end
  markers.push({
    type: "transition",
    afterSection: sections.length - 1,
    durationHint: rhythmProfile === "quick-hit" ? "brief" : "moderate",
  });

  return markers;
}

// =============================================================================
// 4. COMPLETE RICH TEXT BUILDER
// =============================================================================

/**
 * Build the complete rich text data for a stop.
 * This is the main entry point used by the UI component.
 */
export function buildRichTextStopData(
  stop: VisitPlanStop,
  museumId: string,
  language: Language = "en",
): RichTextStopData {
  const sections = decomposeSections(stop, language);
  const detailPointers = extractDetailPointers(stop);
  const rhythmMarkers = generateVisualRhythm(sections, stop.rhythmProfile || "standard");
  const aslVideo = buildASLVideoPoint(stop, museumId);

  // Estimate reading time: ~200 words/min for comfortable reading
  const totalWords = sections.reduce((sum, s) => sum + s.text.split(/\s+/).length, 0);
  const estimatedReadTimeSec = Math.round((totalWords / 200) * 60);

  return {
    sections,
    detailPointers,
    rhythmMarkers,
    aslVideo,
    estimatedReadTimeSec,
    rhythmProfile: stop.rhythmProfile || "standard",
    emotionalTone: emotionalToneOf(stop.emotionalIntent),
  };
}

// =============================================================================
// 5. SECTION LABELS (i18n)
// =============================================================================

interface SectionLabels {
  hook: string;
  lookAt: string;
  story: string;
  meaning: string;
  hidden: string;
  aside: string;
  conflict: string;
  imagine: string;
  narration: string;
  silence: string;
}

const SECTION_LABELS: FullLanguageRecord<SectionLabels> = langRecord({
  en: {
    hook: "The story",
    lookAt: "What to notice",
    story: "The human side",
    meaning: "Why this matters",
    hidden: "Most people miss this",
    aside: "Between you and me",
    conflict: "The tension",
    imagine: "Imagine this",
    narration: "Your guide says",
    silence: "Take a moment",
  },
  es: {
    hook: "La historia",
    lookAt: "Qué notar",
    story: "El lado humano",
    meaning: "Por qué importa",
    hidden: "Lo que la mayoría no ve",
    aside: "Entre tú y yo",
    conflict: "La tensión",
    imagine: "Imagina esto",
    narration: "Tu guía dice",
    silence: "Tómate un momento",
  },
  he: {
    hook: "הסיפור",
    lookAt: "מה לשים לב",
    story: "הצד האנושי",
    meaning: "למה זה חשוב",
    hidden: "מה שרוב האנשים מפספסים",
    aside: "בינינו",
    conflict: "המתח",
    imagine: "דמיינו את זה",
    narration: "המדריך שלכם אומר",
    silence: "קחו רגע",
  },
});

// =============================================================================
// 6. READING MODE PREFERENCE
// =============================================================================

const READING_MODE_KEY = "musestream_reading_mode";

export type ReadingMode = "rich" | "simple" | "asl-priority";

/**
 * Get the user's preferred reading mode.
 */
export function getReadingMode(): ReadingMode {
  if (typeof window === "undefined") return "rich";
  return (localStorage.getItem(READING_MODE_KEY) as ReadingMode) || "rich";
}

/**
 * Set the user's preferred reading mode.
 */
export function setReadingMode(mode: ReadingMode): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(READING_MODE_KEY, mode);
}

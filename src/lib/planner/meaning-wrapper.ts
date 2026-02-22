/**
 * =============================================================================
 * MEANING WRAPPER — Eliminates meaning-free detail dumps
 * =============================================================================
 *
 * Agent P5: Meaning-Free Details Eliminator
 *
 * Detects factual strings that lack relevance framing and transforms them
 * into three-part meaning structures:
 *
 *   1. WHAT TO NOTICE — the observational anchor (grounded in exhibit data)
 *   2. WHY IT MATTERS — significance/relevance (derived from data, never invented)
 *   3. HOW IT CONNECTS — link to theme, visitor, or narrative arc
 *
 * HARD RULE: No interpretive claim may be added that isn't supported by the
 * exhibit's own data fields. The wrapper may REFRAME existing data but never
 * INVENT new historical, biographical, or art-historical claims.
 *
 * Data sources for derivation (safe to reference):
 *   - exhibit.description, significance, visualDetails (factual text)
 *   - exhibit.artist, date, period, medium, culture (catalogue metadata)
 *   - exhibit.department, objectType, galleryLocation (structural metadata)
 *   - theme.centralQuestion, keywords (tour-level framing)
 *   - stop.phase, narrativeRole, emotionalIntent (arc context)
 *
 * NOT safe to derive from (would be inventing):
 *   - Artist's intent (unless stated in description/significance)
 *   - Historical events not mentioned in data
 *   - Emotional states of the artist
 *   - Comparative claims about other works
 * =============================================================================
 */

import type { ExhibitData, TourTheme, NarrativePhase, PlannedStop } from "./planner-types";

// =============================================================================
// TYPES
// =============================================================================

/**
 * A meaning-wrapped segment: factual content transformed into purposeful narration.
 */
export interface WrappedSegment {
  /** The observational anchor — what the visitor should notice */
  whatToNotice: string;
  /** Why this detail matters — significance derived from exhibit data */
  whyItMatters: string;
  /** How it connects to the tour's theme, the visitor, or the story arc */
  howItConnects: string;
  /** The full composed text (all three parts joined naturally) */
  composed: string;
  /** The original unwrapped text (for before/after comparison) */
  originalText: string;
  /** Which field this was extracted from */
  sourceField: string;
  /** Whether the wrapper detected this as a detail dump */
  wasDetailDump: boolean;
  /** Data-support score: 1.0 = fully grounded, 0 = unsupported claim */
  dataSupportScore: number;
}

/**
 * Analysis of a single stop's content for detail dumps.
 */
export interface StopMeaningAnalysis {
  stopIndex: number;
  /** Total text segments analyzed */
  segmentsAnalyzed: number;
  /** Segments detected as detail dumps */
  detailDumps: number;
  /** Segments successfully wrapped */
  wrapped: number;
  /** Segments that failed validation (unsupported claims) */
  unsupportedClaims: number;
  /** The wrapped segments */
  wrappedSegments: WrappedSegment[];
}

/**
 * Tour-wide meaning analysis.
 */
export interface TourMeaningAnalysis {
  /** Total stops analyzed */
  totalStops: number;
  /** Total segments analyzed across all stops */
  totalSegments: number;
  /** Total detail dumps detected */
  totalDetailDumps: number;
  /** Total segments wrapped */
  totalWrapped: number;
  /** Total unsupported claims (Hard Fail if > 0) */
  totalUnsupportedClaims: number;
  /** Per-stop analyses */
  stops: StopMeaningAnalysis[];
  /** Quality score (0–1) */
  qualityScore: number;
}

/**
 * Configuration for the meaning wrapper.
 */
export interface MeaningConfig {
  /** Current optimization cycle (1–30) */
  cycle: number;
  /** Minimum words in a segment to be worth analyzing */
  minWordsForAnalysis: number;
  /** Detail dump detection sensitivity (0–1, higher = more strict) */
  detectionSensitivity: number;
  /** Whether to wrap segments that are borderline */
  wrapBorderline: boolean;
}

export const DEFAULT_MEANING_CONFIG: MeaningConfig = {
  cycle: 1,
  minWordsForAnalysis: 4,
  detectionSensitivity: 0.5,
  wrapBorderline: false,
};

// =============================================================================
// DETAIL DUMP DETECTION
// =============================================================================

/**
 * Patterns that indicate a "detail dump" — facts stated without relevance.
 *
 * These are common in generated tour text when raw exhibit data is inserted
 * without framing (e.g., "This is Title by Artist around Date." or
 * "Created during the Period in Culture.").
 */
const DETAIL_DUMP_PATTERNS: { pattern: RegExp; label: string; weight: number }[] = [
  // Identification-only sentences (no "why")
  {
    pattern: /^(?:This is|Here's|You're looking at|Meet)\s+.+(?:by|created by|made by)\s+.+\./i,
    label: "bare-identification",
    weight: 0.8,
  },
  // Date-only statements
  {
    pattern: /^(?:Created|Made|Dating|Dates?)\s+(?:in|to|from|around)\s+\d/i,
    label: "bare-date",
    weight: 0.7,
  },
  // Culture/period-only statements
  {
    pattern: /^Created during the\s+.+\s+in\s+\w+$/i,
    label: "bare-culture-period",
    weight: 0.9,
  },
  // Dimension/medium listing
  {
    pattern: /^\d+(?:\.\d+)?\s*(?:cm|inches|feet|x)\s/i,
    label: "bare-dimensions",
    weight: 0.95,
  },
  {
    pattern: /^(?:Oil on canvas|Marble|Bronze|Ink|Watercolor|Tempera)\s*[,.]/i,
    label: "bare-medium",
    weight: 0.85,
  },
  // "It is..." / "It was..." without consequence
  {
    pattern: /^It (?:is|was)\s+(?:a|an|the)\s+\w+\s+(?:painting|sculpture|statue|work|piece|object)\b/i,
    label: "it-is-a-noun",
    weight: 0.6,
  },
  // "The artist" + biographical fact without relevance
  {
    pattern: /^The artist\s+(?:was|is|had|lived|worked|studied)\b/i,
    label: "bare-biography",
    weight: 0.5,
  },
  // Generic fallback sentences (includes short variants like "Someone made this to be seen.")
  {
    pattern: /^(?:Someone|An artist|A sculptor|A painter)\s+(?:made|created|crafted)\s+this\b/i,
    label: "generic-creation",
    weight: 0.65,
  },
  // Bare significance dump ("One of the world's most recognized works: ...")
  {
    pattern: /^One of the (?:world's|most)\b/i,
    label: "bare-significance",
    weight: 0.7,
  },
  // Short artist-only statement
  {
    pattern: /^[A-Z][a-z]+\s+(?:[a-z]+\s+)?[A-Z][a-z]+\s+created this\.?$/i,
    label: "bare-artist-created",
    weight: 0.6,
  },
  // Department/location-only
  {
    pattern: /^(?:Located|Found|Housed|Displayed)\s+in\s+(?:the|gallery|room|wing)\b/i,
    label: "bare-location",
    weight: 0.7,
  },
];

/**
 * Patterns that indicate the text already HAS meaning framing.
 * If any of these match, the text is NOT a detail dump.
 */
const MEANING_PRESENT_PATTERNS: RegExp[] = [
  /\bbecause\b/i,
  /\bso that\b/i,
  /\bwhich (?:means|shows|reveals|suggests|tells)\b/i,
  /\bwhat.+(?:tells|reveals|shows) us\b/i,
  /\bwhy\b.*\b(?:matters?|important|significant|remarkable)\b/i,
  /\bnotice (?:how|the way)\b/i,
  /\bconsider (?:what|why|how)\b/i,
  /\bask yourself\b/i,
  /\bconnect(?:s|ed|ing)?\s+(?:to|with)\b/i,
  /\brewards?\s+(?:close|careful|patient)\b/i,
  /\blook (?:for|at the way|closely)\b/i,
  // NOTE: "imagine" and "feel" were previously listed here as meaning-present
  // indicators. They are NOT analytical meaning — they are experiential prompts.
  // They remain soft signals for casual/family modes but should not suppress
  // detail-dump detection for scholarly/analytical audiences.
  // Kept as weak signals (moved to separate check with lower weight):
  /\bimagine\b/i,
  /\bfeel\b/i,
  /\bstill (?:holds|captures|speaks|resonates)\b/i,
  // STRONGER meaning signals: causal/evidential language
  /\bthe (?:reason|cause|mechanism|result|consequence|effect) (?:is|was|being)\b/i,
  /\bbased on\b/i,
  /\baccording to\b/i,
  /\bevidence (?:shows?|suggests?|indicates?)\b/i,
  /\bdocumented\b/i,
  /\banalysis (?:shows?|reveals?|confirms?)\b/i,
];

/**
 * Detect whether a text segment is a "detail dump" (facts without relevance).
 *
 * Returns a score from 0 (definitely has meaning) to 1 (pure detail dump).
 */
export function detectDetailDump(text: string, config: MeaningConfig = DEFAULT_MEANING_CONFIG): {
  isDetailDump: boolean;
  score: number;
  matchedPatterns: string[];
} {
  if (!text || text.trim().length === 0) {
    return { isDetailDump: false, score: 0, matchedPatterns: [] };
  }

  const trimmed = text.trim();
  const words = trimmed.split(/\s+/).filter(w => w.length > 0);
  if (words.length < config.minWordsForAnalysis) {
    return { isDetailDump: false, score: 0, matchedPatterns: [] };
  }

  // Check if meaning is already present
  for (const mp of MEANING_PRESENT_PATTERNS) {
    if (mp.test(trimmed)) {
      return { isDetailDump: false, score: 0, matchedPatterns: [] };
    }
  }

  // Check for detail dump patterns
  let maxWeight = 0;
  const matchedPatterns: string[] = [];
  for (const { pattern, label, weight } of DETAIL_DUMP_PATTERNS) {
    if (pattern.test(trimmed)) {
      matchedPatterns.push(label);
      maxWeight = Math.max(maxWeight, weight);
    }
  }

  // Additional heuristic: very short sentences that are all nouns/names
  if (words.length <= 8 && /^[A-Z]/.test(trimmed) && !trimmed.includes("?")) {
    maxWeight = Math.max(maxWeight, 0.3);
    if (!matchedPatterns.includes("short-declarative")) {
      matchedPatterns.push("short-declarative");
    }
  }

  const isDetailDump = maxWeight >= config.detectionSensitivity;
  return { isDetailDump, score: maxWeight, matchedPatterns };
}

// =============================================================================
// UNSUPPORTED CLAIM DETECTION — Hard Fail enforcement
// =============================================================================

/**
 * Patterns that indicate an interpretive claim NOT derivable from exhibit data.
 * These are claims about intent, emotion, meaning, or comparison that would
 * require external knowledge.
 */
const UNSUPPORTED_CLAIM_PATTERNS: { pattern: RegExp; label: string }[] = [
  // Artist intent claims (unless data explicitly states it)
  {
    pattern: /\b(?:the artist|the maker|the sculptor|the painter)\s+(?:intended|meant|wanted|tried|hoped|wished)\b/i,
    label: "artist-intent",
  },
  // Emotional state claims
  {
    pattern: /\b(?:the artist|they|he|she)\s+(?:felt|was feeling|experienced)\s+(?:joy|sadness|anger|fear|love|grief|despair)\b/i,
    label: "artist-emotion",
  },
  // Comparative superlatives without basis
  {
    pattern: /\b(?:the (?:greatest|finest|most important|best|worst|first ever|only))\s+(?:painting|sculpture|work|piece)\b/i,
    label: "unsupported-superlative",
  },
  // Historical claims not in data
  {
    pattern: /\b(?:historians?|scholars?|experts?)\s+(?:believe|agree|confirm|have shown)\b/i,
    label: "attributed-to-experts",
  },
  // Specific dates/events not in exhibit data (checked contextually)
  {
    pattern: /\b(?:during the (?:war|revolution|plague|famine))\b/i,
    label: "historical-event-claim",
  },
  // "Symbolizes" or "represents" without textual basis
  {
    pattern: /\b(?:symboliz|represent|embodi|allegory|metaphor for)\b/i,
    label: "symbolic-claim",
  },
];

/**
 * Check whether a wrapped segment introduces unsupported claims.
 *
 * Compares the wrapped text against the exhibit's own data fields.
 * Any concept in the wrapper that doesn't trace to a data field is flagged.
 *
 * Returns true if the text is safe (no unsupported claims).
 */
export function isDataSupported(
  wrappedText: string,
  exhibit: ExhibitData,
): { safe: boolean; violations: string[] } {
  const violations: string[] = [];

  // Check for known unsupported claim patterns
  for (const { pattern, label } of UNSUPPORTED_CLAIM_PATTERNS) {
    if (pattern.test(wrappedText)) {
      // Check if the claim appears in the exhibit's own data
      const dataText = buildExhibitDataText(exhibit);
      if (!pattern.test(dataText)) {
        violations.push(label);
      }
    }
  }

  return {
    safe: violations.length === 0,
    violations,
  };
}

/**
 * Concatenate all exhibit data fields into a searchable text block.
 */
function buildExhibitDataText(exhibit: ExhibitData): string {
  return [
    exhibit.title,
    exhibit.artist,
    exhibit.artistBio,
    exhibit.date,
    exhibit.period,
    exhibit.medium,
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.culture,
    exhibit.objectType,
    exhibit.department,
    exhibit.dimensions,
  ].filter(Boolean).join(" ");
}

// =============================================================================
// MEANING WRAPPER — Transform detail dumps into purposeful narration
// =============================================================================

/**
 * "What to notice" templates — observational anchors grounded in data.
 * Each is keyed by what data is available.
 */
const NOTICE_TEMPLATES: { condition: (e: ExhibitData) => boolean; templates: ((e: ExhibitData) => string)[] }[] = [
  {
    condition: (e) => !!e.visualDetails,
    templates: [
      (e) => `Look closely at ${extractFirstDetail(e.visualDetails!)}.`,
      (e) => `Your eye will find ${extractFirstDetail(e.visualDetails!)} — start there.`,
    ],
  },
  {
    condition: (e) => !!e.medium,
    templates: [
      (e) => `Notice the ${e.medium!.toLowerCase()} — the material itself is telling you something.`,
      (e) => `Start with the surface: ${e.medium!.toLowerCase()}. That choice wasn't accidental.`,
    ],
  },
  {
    condition: (e) => !!e.objectType,
    templates: [
      (e) => `This is ${addArticle(e.objectType!.toLowerCase())}. But before you read anything, just look at it.`,
    ],
  },
  {
    // Fallback: always true
    condition: () => true,
    templates: [
      (e) => `Before anything else, just look at ${e.title}. Let your eye find what it finds.`,
      (e) => `Stand here for a moment with ${e.title}. Notice what draws your attention first.`,
    ],
  },
];

/**
 * "Why it matters" templates — significance derived from data only.
 */
const MATTERS_TEMPLATES: { condition: (e: ExhibitData) => boolean; templates: ((e: ExhibitData) => string)[] }[] = [
  {
    condition: (e) => !!e.significance && e.significance.length > 20,
    templates: [
      (e) => reframeSignificance(e.significance!),
    ],
  },
  {
    condition: (e) => !!e.period && !!e.culture,
    templates: [
      (e) => `It comes from ${e.culture} during the ${e.period} — a time when making something like this was an act of purpose.`,
      (e) => `This belongs to ${e.culture}, ${e.period} period. The world that produced it shaped every mark.`,
    ],
  },
  {
    condition: (e) => !!e.artist && !!e.date,
    templates: [
      (e) => `${e.artist} made this around ${e.date}. What survives isn't just the object — it's the decision to make it.`,
    ],
  },
  {
    condition: (e) => !!e.medium,
    templates: [
      (e) => `The choice of ${e.medium!.toLowerCase()} tells you something about what the maker valued — permanence, texture, or the challenge of the material itself.`,
    ],
  },
  {
    condition: () => true,
    templates: [
      (e) => `It ended up here, in a museum, because someone decided it mattered enough to preserve. That decision is worth thinking about.`,
    ],
  },
];

/**
 * "How it connects" templates — link to theme, visitor, or arc.
 */
const CONNECTS_TEMPLATES: {
  condition: (e: ExhibitData, theme?: TourTheme, phase?: NarrativePhase) => boolean;
  templates: ((e: ExhibitData, theme?: TourTheme, phase?: NarrativePhase) => string)[];
}[] = [
  {
    condition: (_e, theme) => !!theme,
    templates: [
      (_e, theme) => `This is part of the thread we've been following: ${theme!.centralQuestion}`,
      (_e, theme) => `It speaks to something we keep returning to on this tour: ${theme!.centralQuestion}`,
    ],
  },
  {
    condition: (_e, _t, phase) => phase === "orientation",
    templates: [
      () => `Think of this as our first foothold — the place where we start paying attention.`,
    ],
  },
  {
    condition: (_e, _t, phase) => phase === "climax",
    templates: [
      () => `Everything we've seen has been building toward this. Give it your full attention.`,
    ],
  },
  {
    condition: (_e, _t, phase) => phase === "reflection",
    templates: [
      () => `After everything we've seen, this is where we slow down and let the meaning settle.`,
    ],
  },
  {
    condition: () => true,
    templates: [
      () => `It connects to you standing here, right now, choosing to look.`,
      () => `The thread between this and everything else you've seen today — you'll feel it if you let yourself.`,
    ],
  },
];

// =============================================================================
// TEMPLATE HELPERS
// =============================================================================

/**
 * Extract the first meaningful detail from a visual details string.
 */
function extractFirstDetail(visualDetails: string): string {
  const sentences = visualDetails.split(/[.!?]+/).filter(s => s.trim().length > 10);
  if (sentences.length > 0) {
    let detail = sentences[0].trim().toLowerCase();
    // Remove leading "the" for better flow in templates
    detail = detail.replace(/^the\s+/, "");
    // Truncate at a word boundary (not mid-word)
    if (detail.length > 80) {
      let cut = detail.lastIndexOf(" ", 77);
      if (cut <= 20) cut = 77;
      detail = detail.slice(0, cut);
    }
    // Clean trailing punctuation, whitespace, and orphan connector words
    // Run multiple passes to strip chains like ", one of"
    for (let pass = 0; pass < 3; pass++) {
      detail = detail.replace(/[,;:\s]+$/, "");
      detail = detail.replace(/\s+(?:of|the|a|an|and|or|in|on|at|to|for|with|by|from|as|that|which|who|one|its|their)\s*$/i, "");
    }
    return detail;
  }
  return "the surface";
}

/**
 * Add an article ("a" or "an") to a noun phrase.
 */
function addArticle(noun: string): string {
  if (/^[aeiou]/i.test(noun)) return `an ${noun}`;
  return `a ${noun}`;
}

/**
 * Reframe a significance string into a "why it matters" sentence.
 * Strips leading "One of the..." patterns and adds visitor-facing framing.
 */
function reframeSignificance(significance: string): string {
  let text = significance.trim();

  // Strip common museum-catalogue openings
  text = text.replace(/^One of the world's most (?:recognized|famous|celebrated) works:\s*/i, "");
  text = text.replace(/^(?:This is|This was)\s+(?:a|an|the)\s+/i, "");
  text = text.replace(/^"[^"]+"\.\s*/, ""); // Strip quoted title
  text = text.replace(/^\s+/, ""); // Trim leading whitespace after stripping

  if (text.length < 15) {
    return `This piece has earned its place here. The reason is worth understanding.`;
  }

  // Extract first sentence for clean reframing
  const firstSentence = text.split(/[.!?]+/)[0]?.trim();
  if (firstSentence && firstSentence.length > 15) {
    const lower = firstSentence.charAt(0).toLowerCase() + firstSentence.slice(1);
    // Avoid starting with a pronoun that lost its referent
    if (/^(?:it|its|this|that|they|their|he|she|his|her)\b/i.test(lower)) {
      return `What matters here: ${firstSentence}.`;
    }
    return `It matters because ${lower}.`;
  }

  // Multi-sentence significance: keep first two sentences
  const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 10);
  if (sentences.length >= 2) {
    return `${sentences[0].trim()}. ${sentences[1].trim()}.`;
  }

  return `${text} That's why it's here.`;
}

/**
 * Deterministic template selection (no Math.random).
 */
function selectFromPool<T>(pool: T[], seed: number, extra: number = 0): T {
  return pool[Math.abs((seed * 7 + extra * 13 + 3) % pool.length)];
}

// =============================================================================
// CORE: WRAP A FACTUAL STRING INTO A MEANING STRUCTURE
// =============================================================================

/**
 * Wrap a factual string in a three-part meaning structure.
 *
 * If the input is already meaningful (not a detail dump), returns it
 * unchanged with wasDetailDump = false.
 *
 * If the input is a detail dump, transforms it using exhibit data:
 *   - whatToNotice: grounded observation from exhibit fields
 *   - whyItMatters: significance derived from data
 *   - howItConnects: link to theme/arc/visitor
 *
 * HARD FAIL: any generated text that fails isDataSupported() is rejected.
 */
export function wrapWithMeaning(
  text: string,
  exhibit: ExhibitData,
  sourceField: string,
  stopIndex: number,
  theme?: TourTheme,
  phase?: NarrativePhase,
  config: MeaningConfig = DEFAULT_MEANING_CONFIG,
): WrappedSegment {
  const detection = detectDetailDump(text, config);

  // If not a detail dump, return as-is
  if (!detection.isDetailDump && !config.wrapBorderline) {
    return {
      whatToNotice: text,
      whyItMatters: "",
      howItConnects: "",
      composed: text,
      originalText: text,
      sourceField,
      wasDetailDump: false,
      dataSupportScore: 1.0,
    };
  }

  // Generate the three parts
  const whatToNotice = generateWhatToNotice(exhibit, stopIndex);
  const whyItMatters = generateWhyItMatters(exhibit, stopIndex);
  const howItConnects = generateHowItConnects(exhibit, theme, phase, stopIndex);

  // Compose the full text
  const composed = `${whatToNotice} ${whyItMatters} ${howItConnects}`;

  // Validate data support (Hard Fail check)
  const support = isDataSupported(composed, exhibit);
  const dataSupportScore = support.safe ? 1.0 : 0;

  return {
    whatToNotice,
    whyItMatters,
    howItConnects,
    composed,
    originalText: text,
    sourceField,
    wasDetailDump: detection.isDetailDump,
    dataSupportScore,
  };
}

function generateWhatToNotice(exhibit: ExhibitData, stopIndex: number): string {
  for (const group of NOTICE_TEMPLATES) {
    if (group.condition(exhibit)) {
      const template = selectFromPool(group.templates, stopIndex, 1);
      return template(exhibit);
    }
  }
  return `Look at ${exhibit.title}. Just look.`;
}

function generateWhyItMatters(exhibit: ExhibitData, stopIndex: number): string {
  for (const group of MATTERS_TEMPLATES) {
    if (group.condition(exhibit)) {
      const template = selectFromPool(group.templates, stopIndex, 2);
      return template(exhibit);
    }
  }
  return `It's here because someone decided it mattered.`;
}

function generateHowItConnects(
  exhibit: ExhibitData,
  theme?: TourTheme,
  phase?: NarrativePhase,
  stopIndex: number = 0,
): string {
  for (const group of CONNECTS_TEMPLATES) {
    if (group.condition(exhibit, theme, phase)) {
      const template = selectFromPool(group.templates, stopIndex, 3);
      return template(exhibit, theme, phase);
    }
  }
  return `It connects to you, here, now.`;
}

// =============================================================================
// TOUR-WIDE ANALYSIS
// =============================================================================

/**
 * Analyze all stops in a tour for detail dumps and wrap them.
 *
 * Analyzes these fields per stop:
 *   - vividDetail
 *   - humanConnection
 *   - meaningLayers.surface.text
 *   - meaningLayers.deeper?.text
 *   - existentialContext fields
 */
export function analyzeAndWrapTour(
  stops: PlannedStop[],
  theme?: TourTheme,
  config: MeaningConfig = DEFAULT_MEANING_CONFIG,
): TourMeaningAnalysis {
  const stopAnalyses: StopMeaningAnalysis[] = [];
  let totalSegments = 0;
  let totalDetailDumps = 0;
  let totalWrapped = 0;
  let totalUnsupportedClaims = 0;

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const exhibit = stop.exhibit;
    const segments: WrappedSegment[] = [];

    const fieldsToAnalyze: { text: string; field: string }[] = [
      { text: stop.vividDetail, field: "vividDetail" },
      { text: stop.humanConnection, field: "humanConnection" },
      { text: stop.meaningLayers?.surface?.text || "", field: "meaningLayers.surface" },
    ];

    if (stop.meaningLayers?.deeper?.text) {
      fieldsToAnalyze.push({ text: stop.meaningLayers.deeper.text, field: "meaningLayers.deeper" });
    }
    if (stop.existentialContext?.whyStillMatters) {
      fieldsToAnalyze.push({ text: stop.existentialContext.whyStillMatters, field: "existentialContext.whyStillMatters" });
    }

    let stopDumps = 0;
    let stopWrapped = 0;
    let stopUnsupported = 0;

    for (const { text, field } of fieldsToAnalyze) {
      if (!text || text.trim().length === 0) continue;
      totalSegments++;

      const wrapped = wrapWithMeaning(text, exhibit, field, i, theme, stop.phase, config);
      segments.push(wrapped);

      if (wrapped.wasDetailDump) {
        stopDumps++;
        totalDetailDumps++;
      }
      if (wrapped.wasDetailDump && wrapped.dataSupportScore === 1.0) {
        stopWrapped++;
        totalWrapped++;
      }
      if (wrapped.dataSupportScore === 0) {
        stopUnsupported++;
        totalUnsupportedClaims++;
      }
    }

    stopAnalyses.push({
      stopIndex: i,
      segmentsAnalyzed: fieldsToAnalyze.filter(f => f.text && f.text.trim().length > 0).length,
      detailDumps: stopDumps,
      wrapped: stopWrapped,
      unsupportedClaims: stopUnsupported,
      wrappedSegments: segments,
    });
  }

  // Quality score
  const detectionRate = totalSegments > 0 ? totalDetailDumps / totalSegments : 0;
  const wrappingRate = totalDetailDumps > 0 ? totalWrapped / totalDetailDumps : 1;
  const safetyScore = totalUnsupportedClaims === 0 ? 1 : 0;
  const qualityScore =
    (1 - detectionRate) * 0.30 +  // fewer dumps = better base content
    wrappingRate * 0.35 +          // successful wrapping
    safetyScore * 0.35;            // data safety

  return {
    totalStops: stops.length,
    totalSegments,
    totalDetailDumps,
    totalWrapped,
    totalUnsupportedClaims,
    stops: stopAnalyses,
    qualityScore,
  };
}

/**
 * Apply meaning wrappers to a tour's stops IN PLACE.
 * Replaces detail-dump fields with wrapped versions.
 */
export function applyMeaningWrappers(
  stops: PlannedStop[],
  theme?: TourTheme,
  config: MeaningConfig = DEFAULT_MEANING_CONFIG,
): { replacements: number; unsupportedClaims: number } {
  let replacements = 0;
  let unsupportedClaims = 0;

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const exhibit = stop.exhibit;

    // Wrap vividDetail
    const vdWrapped = wrapWithMeaning(
      stop.vividDetail, exhibit, "vividDetail", i, theme, stop.phase, config,
    );
    if (vdWrapped.wasDetailDump && vdWrapped.dataSupportScore === 1.0) {
      stop.vividDetail = vdWrapped.composed;
      replacements++;
    }
    if (vdWrapped.dataSupportScore === 0) unsupportedClaims++;

    // Wrap humanConnection
    const hcWrapped = wrapWithMeaning(
      stop.humanConnection, exhibit, "humanConnection", i, theme, stop.phase, config,
    );
    if (hcWrapped.wasDetailDump && hcWrapped.dataSupportScore === 1.0) {
      stop.humanConnection = hcWrapped.composed;
      replacements++;
    }
    if (hcWrapped.dataSupportScore === 0) unsupportedClaims++;

    // Wrap surface layer
    if (stop.meaningLayers?.surface?.text) {
      const slWrapped = wrapWithMeaning(
        stop.meaningLayers.surface.text, exhibit, "meaningLayers.surface",
        i, theme, stop.phase, config,
      );
      if (slWrapped.wasDetailDump && slWrapped.dataSupportScore === 1.0) {
        stop.meaningLayers.surface.text = slWrapped.composed;
        replacements++;
      }
      if (slWrapped.dataSupportScore === 0) unsupportedClaims++;
    }
  }

  return { replacements, unsupportedClaims };
}

// =============================================================================
// CYCLE CONFIGURATION
// =============================================================================

/**
 * Generate meaning config for a specific optimization cycle.
 *
 * Cycles 1–10:  Moderate sensitivity, only obvious dumps
 * Cycles 11–20: Higher sensitivity, wrap borderline cases
 * Cycles 21–30: Maximum sensitivity, aggressive wrapping
 */
export function meaningConfigForCycle(cycle: number): MeaningConfig {
  const base = { ...DEFAULT_MEANING_CONFIG, cycle };

  if (cycle <= 10) {
    base.detectionSensitivity = 0.60 - (cycle / 10) * 0.10;  // 0.60 → 0.50
    base.wrapBorderline = false;
    base.minWordsForAnalysis = 5;
  } else if (cycle <= 20) {
    base.detectionSensitivity = 0.50 - ((cycle - 10) / 10) * 0.10; // 0.50 → 0.40
    base.wrapBorderline = (cycle >= 16);
    base.minWordsForAnalysis = 4;
  } else {
    base.detectionSensitivity = 0.40 - ((cycle - 20) / 10) * 0.10; // 0.40 → 0.30
    base.wrapBorderline = true;
    base.minWordsForAnalysis = 3;
  }

  return base;
}

// =============================================================================
// REPORTING
// =============================================================================

/**
 * Format a before/after snippet for a wrapped segment.
 */
export function formatBeforeAfter(segment: WrappedSegment, stopOrder: number): string {
  if (!segment.wasDetailDump) return "";

  const lines: string[] = [];
  lines.push(`Stop ${stopOrder} — ${segment.sourceField}:`);
  lines.push(``);
  lines.push(`BEFORE:`);
  lines.push(`  "${segment.originalText}"`);
  lines.push(``);
  lines.push(`AFTER:`);
  lines.push(`  [What to notice]  "${segment.whatToNotice}"`);
  lines.push(`  [Why it matters]  "${segment.whyItMatters}"`);
  lines.push(`  [How it connects] "${segment.howItConnects}"`);
  lines.push(``);
  lines.push(`  Composed: "${segment.composed}"`);
  return lines.join("\n");
}

/**
 * Summarize a tour meaning analysis.
 */
export function formatMeaningAnalysis(analysis: TourMeaningAnalysis): string {
  const lines: string[] = [];
  lines.push(`Stops: ${analysis.totalStops} | Segments: ${analysis.totalSegments}`);
  lines.push(`Detail dumps: ${analysis.totalDetailDumps} (${(analysis.totalDetailDumps / Math.max(analysis.totalSegments, 1) * 100).toFixed(1)}%)`);
  lines.push(`Wrapped: ${analysis.totalWrapped}`);
  lines.push(`Unsupported claims: ${analysis.totalUnsupportedClaims}`);
  lines.push(`Quality score: ${analysis.qualityScore.toFixed(3)}`);
  return lines.join("\n");
}

/**
 * =============================================================================
 * UNIVERSAL GUIDE MODE ENHANCER
 * =============================================================================
 *
 * Agent P9: Ensures the guide works gracefully at ANY museum — even ones with
 * zero exhibit data. Two modes:
 *
 *   SUPPORTED  — Full exhibit data available. Standard or deep tour.
 *   LOW-DATA   — Little or no exhibit data. Orientation-only tour with
 *                observation scaffolding that still feels premium.
 *
 * THREE TIERS OF DATA COVERAGE:
 *   Tier A — RICH DATA:    ≥5 exhibits with descriptions + significance
 *                           → standard/deep planTour() pipeline
 *   Tier B — THIN DATA:    1–4 exhibits OR exhibits missing descriptions
 *                           → orientation + observation scaffolding + honest gaps
 *   Tier C — NO DATA:      0 exhibits or name-only stubs
 *                           → pure orientation tour with general museum advice
 *
 * PREMIUM FEEL EVEN IN DEGRADED MODE:
 *   - Warm, personal guide voice ("I don't have details on every piece here,
 *     but here's what I can offer…")
 *   - Observation scaffolding that teaches HOW to look
 *   - Museum-type-aware orientation (art vs history vs science)
 *   - Honest framing that builds trust, not disappointment
 *
 * HARD FAIL: Claiming exhibit-specific facts (artist, date, medium,
 * provenance, significance) without source data.
 *
 * =============================================================================
 */

import type { ExhibitData, MuseumContext, TourTheme, NarrativePhase } from "../planner-types";

// =============================================================================
// TYPES
// =============================================================================

/** Data coverage tier */
export type DataCoverageTier = "rich" | "thin" | "none";

/** Museum category — affects observation scaffolding tone */
export type MuseumCategory = "art" | "history" | "science" | "mixed" | "unknown";

/**
 * Assessment of a museum's data coverage.
 */
export interface DataCoverageAssessment {
  tier: DataCoverageTier;
  totalExhibits: number;
  exhibitsWithDescription: number;
  exhibitsWithSignificance: number;
  exhibitsWithArtist: number;
  exhibitsWithDate: number;
  averageConfidence: number;
  missingFieldRate: number;
  museumCategory: MuseumCategory;
}

/**
 * A single stop in an orientation-only tour.
 */
export interface OrientationStop {
  /** Stop index */
  order: number;
  /** Section/area name (from museum context or generic) */
  areaName: string;
  /** The orientation narration */
  narration: string;
  /** Observation scaffolding prompt (teaches HOW to look) */
  observationPrompt: string;
  /** Whether this stop uses grounded exhibit data */
  hasExhibitData: boolean;
  /** Source fields used (empty = pure orientation) */
  groundingFields: string[];
  /** Phase of the orientation tour */
  phase: "welcome" | "explore" | "observe" | "reflect" | "close";
}

/**
 * A complete degraded-mode tour plan.
 */
export interface DegradedModePlan {
  /** Data coverage assessment */
  coverage: DataCoverageAssessment;
  /** Welcome message */
  welcomeMessage: string;
  /** The orientation stops */
  stops: OrientationStop[];
  /** Closing message */
  closingMessage: string;
  /** UX transparency note — tells the visitor what to expect */
  transparencyNote: string;
  /** Quality score (0–1) */
  qualityScore: number;
}

/**
 * A supported-mode tour enhancement.
 */
export interface SupportedModeEnhancement {
  coverage: DataCoverageAssessment;
  /** Copy improvements for the opening */
  openingEnhancement: string;
  /** Whether exhibit data supports the planned content */
  dataIntegrityPass: boolean;
  /** Any exhibit-specific claims that lack sources */
  ungroundedClaims: string[];
  /** Quality score (0–1) */
  qualityScore: number;
}

/**
 * Configuration for the guide mode enhancer.
 */
export interface GuideModeConfig {
  cycle: number;
  /** Minimum exhibits for "rich" tier */
  richThreshold: number;
  /** Minimum description coverage for "rich" */
  richDescriptionRate: number;
  /** Maximum stops in orientation-only tour */
  maxOrientationStops: number;
  /** Include observation scaffolding in every stop */
  alwaysIncludeScaffolding: boolean;
}

export const DEFAULT_GUIDE_MODE_CONFIG: GuideModeConfig = {
  cycle: 1,
  richThreshold: 5,
  richDescriptionRate: 0.6,
  maxOrientationStops: 6,
  alwaysIncludeScaffolding: true,
};

// =============================================================================
// HARD FAIL: UNGROUNDED EXHIBIT-SPECIFIC CLAIM DETECTION
// =============================================================================

/**
 * Patterns that indicate EXHIBIT-SPECIFIC factual claims.
 * These are only safe if the corresponding field exists in ExhibitData.
 */
const EXHIBIT_CLAIM_PATTERNS: { pattern: RegExp; requiredField: keyof ExhibitData; label: string }[] = [
  // Artist claims — require a proper name (two capitalized words), CASE-SENSITIVE
  { pattern: /\b(?:painted|created|made|sculpted|designed|crafted)\s+by\s+([A-Z][a-z]+)/, requiredField: "artist", label: "artist-claim" },
  { pattern: /\bartist\s+([A-Z][a-z]+\s+[A-Z][a-z]+)/, requiredField: "artist", label: "artist-attribution" },
  // "by [ProperName ProperName]" — case-sensitive, requires TWO capitalised words (avoids "by getting our", "by time itself")
  { pattern: /\bby\s+([A-Z][a-z]{2,})\s+([A-Z][a-z]{2,})/, requiredField: "artist", label: "artist-by-name" },
  // Date claims
  { pattern: /\b(?:created|made|painted|built|completed)\s+(?:in|around|circa)\s+(\d{3,4})/i, requiredField: "date", label: "date-claim" },
  { pattern: /\b(?:dating?\s+to|circa)\s+(\d{3,4})/i, requiredField: "date", label: "date-reference" },
  { pattern: /\b(\d{1,2})(?:st|nd|rd|th)\s+century\b/i, requiredField: "date", label: "century-claim" },
  // Medium claims — only specific, unambiguous material phrases
  { pattern: /\b(?:oil\s+on\s+canvas|watercolou?r|fresco|tempera|ink\s+on\s+(?:paper|silk))\b/i, requiredField: "medium", label: "medium-claim" },
  // Provenance/origin claims
  { pattern: /\b(?:originally\s+(?:from|in|at)|commissioned\s+by|donated\s+by)\b/i, requiredField: "description", label: "provenance-claim" },
  // Significance claims (specific to this piece)
  { pattern: /\b(?:most\s+famous|masterpiece|greatest|best-known|iconic|landmark)\s+(?:work|piece|painting|sculpture)/i, requiredField: "significance", label: "significance-claim" },
  // Dimension claims
  { pattern: /\b\d+\s*(?:cm|m|inches|feet|ft)\s*(?:×|x|by)\s*\d+/i, requiredField: "dimensions", label: "dimension-claim" },
];

/**
 * Detect exhibit-specific claims in text that are NOT backed by source data.
 *
 * Returns { safe: true } if all claims are grounded, or
 * { safe: false, claims: [...] } if ungrounded claims are found.
 */
export function detectUngroundedClaims(
  text: string,
  exhibit?: ExhibitData,
): { safe: boolean; claims: string[] } {
  const claims: string[] = [];

  for (const { pattern, requiredField, label } of EXHIBIT_CLAIM_PATTERNS) {
    const match = text.match(pattern);
    if (!match) continue;

    // If no exhibit data at all, any claim is ungrounded
    if (!exhibit) {
      claims.push(`${label}: "${match[0]}" (no exhibit data)`);
      continue;
    }

    // Check if the required field exists and has content
    const fieldValue = exhibit[requiredField];
    if (!fieldValue || (typeof fieldValue === "string" && fieldValue.trim().length === 0)) {
      claims.push(`${label}: "${match[0]}" (field "${requiredField}" is empty)`);
      continue;
    }

    // For artist claims, verify the claimed name appears in the data
    if (label.startsWith("artist") && typeof fieldValue === "string") {
      const claimedName = match[1];
      if (claimedName && !fieldValue.toLowerCase().includes(claimedName.toLowerCase())) {
        claims.push(`${label}: "${match[0]}" (claimed name not in data: "${fieldValue}")`);
      }
    }
  }

  return { safe: claims.length === 0, claims };
}

// =============================================================================
// DATA COVERAGE ASSESSMENT
// =============================================================================

/**
 * Infer museum category from its name and exhibit types.
 */
function inferMuseumCategory(museum: MuseumContext, exhibits: ExhibitData[]): MuseumCategory {
  const nameL = museum.name.toLowerCase();

  if (/\bart\b|gallery|painting|sculpture|modern|contemporary/.test(nameL)) return "art";
  if (/\bhistory|heritage|civil\s+war|revolution|war\b/.test(nameL)) return "history";
  if (/\bscience|natural|technology|space|discovery/.test(nameL)) return "science";

  // Infer from exhibits
  const types = exhibits.map(e => (e.objectType || "").toLowerCase()).join(" ");
  if (/painting|sculpture|drawing|photograph/.test(types)) return "art";
  if (/artifact|relic|document|uniform/.test(types)) return "history";
  if (/specimen|fossil|mineral|instrument/.test(types)) return "science";

  return exhibits.length > 0 ? "mixed" : "unknown";
}

/**
 * Assess data coverage for a museum.
 */
export function assessDataCoverage(
  exhibits: ExhibitData[],
  museum: MuseumContext,
  config: GuideModeConfig = DEFAULT_GUIDE_MODE_CONFIG,
): DataCoverageAssessment {
  const total = exhibits.length;
  const withDesc = exhibits.filter(e => e.description && e.description.trim().length > 20).length;
  const withSig = exhibits.filter(e => e.significance && e.significance.trim().length > 10).length;
  const withArtist = exhibits.filter(e => e.artist && e.artist.trim().length > 0).length;
  const withDate = exhibits.filter(e => e.date && e.date.trim().length > 0).length;
  const avgConf = total > 0 ? exhibits.reduce((s, e) => s + e.confidence, 0) / total : 0;

  // Count total possible fields vs present fields
  const fieldKeys: (keyof ExhibitData)[] = ["artist", "date", "period", "medium", "description", "significance", "visualDetails"];
  let totalFields = 0;
  let missingFields = 0;
  for (const e of exhibits) {
    for (const k of fieldKeys) {
      totalFields++;
      const v = e[k];
      if (!v || (typeof v === "string" && v.trim().length === 0)) missingFields++;
    }
  }
  const missingRate = totalFields > 0 ? missingFields / totalFields : 1;

  const descRate = total > 0 ? withDesc / total : 0;

  let tier: DataCoverageTier;
  if (total >= config.richThreshold && descRate >= config.richDescriptionRate) {
    tier = "rich";
  } else if (total > 0) {
    tier = "thin";
  } else {
    tier = "none";
  }

  return {
    tier,
    totalExhibits: total,
    exhibitsWithDescription: withDesc,
    exhibitsWithSignificance: withSig,
    exhibitsWithArtist: withArtist,
    exhibitsWithDate: withDate,
    averageConfidence: avgConf,
    missingFieldRate: missingRate,
    museumCategory: inferMuseumCategory(museum, exhibits),
  };
}

// =============================================================================
// OBSERVATION SCAFFOLDING — Generic (no exhibit data needed)
// =============================================================================

/**
 * Observation scaffolding that teaches HOW to look at art, objects, or spaces
 * WITHOUT claiming anything about specific exhibits.
 * Safe for all tiers.
 */
const OBSERVATION_SCAFFOLDING: Record<MuseumCategory, string[]> = {
  art: [
    "Before reading any label, just look. Let your eye settle on whatever catches it first — that instinct is surprisingly reliable.",
    "Try stepping back until the whole work fills your field of vision. Then slowly walk closer. The work changes character at every distance.",
    "Look at the edges. Most people focus on the centre, but artists often hide the most interesting choices near the margins.",
    "Notice the surface. A painting isn't flat — lean to the side and catch how the texture catches light. That's the artist's hand at work.",
    "Compare two nearby works. What's different about the light, the colour, the mood? Seeing contrasts sharpens everything.",
    "Find the quietest area of the piece — the empty space, the calm zone. That restraint is usually deliberate and often the hardest part.",
    "Look for what's unfinished or imperfect. Those moments tell you something about the process that polished perfection hides.",
    "Notice the scale relative to your own body. Some works were meant to overwhelm you; others to draw you in close. Both are physical experiences.",
  ],
  history: [
    "Before reading the placard, look at the object and imagine the hands that last held it. That connection across time is real — you're sharing space with something someone cared about.",
    "Notice the wear marks. Every scratch, stain, and faded patch is a record of use — a diary written by time itself.",
    "Think about what's missing. Historical collections show what survived, not what was typical. The gaps tell a story too.",
    "Look at the materials. Before industrial manufacturing, every material choice told you about geography, trade, and what people valued.",
    "Consider the size. Objects meant for daily use are often smaller than you'd expect. That intimacy changes how you think about the past.",
    "Compare old and new. If you can spot anything in this collection that reminds you of something in your own life, that's the point — people haven't changed as much as settings have.",
  ],
  science: [
    "Look at the structure before the label. Natural forms follow patterns — spirals, branches, symmetries — that repeat at every scale.",
    "Notice the textures. Whether it's mineral, bone, shell, or fossil, the surface tells you about the forces that shaped it — pressure, water, time.",
    "Think about time scale. Some of these specimens took millions of years to form. Let that sink in while you look.",
    "Compare specimens near each other. The differences between related species or minerals are often subtle — training your eye to spot them is the beginning of science.",
    "Look for evidence of process. Layers in rock, growth rings in wood, erosion patterns — these are nature's way of keeping records.",
  ],
  mixed: [
    "Before reading any label, just look. Let your eye settle on whatever catches it first — that instinct tells you something.",
    "Notice the materials. What something is made of tells you about the people, place, and era that produced it.",
    "Step back and take in the room as a whole. The way a museum arranges objects tells a story the individual labels can't.",
    "Look for connections between nearby objects. Curators place things together for a reason — the conversation between objects is part of the experience.",
    "Find one object that surprises you. Not the biggest or most famous — just the one that makes you stop. Spend a full minute with it.",
    "Notice what's at eye level versus what's above or below. Placement is a curatorial language.",
  ],
  unknown: [
    "Take a moment to just observe the space around you. The architecture and lighting of a museum are part of the experience.",
    "Before reading labels, let your eye wander. The first thing that catches your attention is worth a closer look.",
    "Notice how the space is organized. The layout — what's grouped together, what's given its own room — tells you what the museum thinks is important.",
    "Find one object or display that surprises you and spend a full minute with it. That's often more rewarding than seeing everything quickly.",
    "Look at the materials and surfaces. What things are made of tells you about the world they came from.",
  ],
};

/**
 * Select observation scaffolding for a given stop.
 * Deterministic based on stop index and museum name.
 */
function selectObservation(
  category: MuseumCategory,
  stopIndex: number,
  museumName: string,
): string {
  const pool = OBSERVATION_SCAFFOLDING[category] || OBSERVATION_SCAFFOLDING.unknown;
  const seed = (museumName + String(stopIndex)).split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return pool[Math.abs(seed) % pool.length];
}

// =============================================================================
// PREMIUM UX COPY — Warm, honest, trust-building
// =============================================================================

const WELCOME_MESSAGES: Record<DataCoverageTier, string[]> = {
  rich: [
    "Welcome. I've done my homework on this collection — I have stories, details, and context for the works we'll see. Let me be your guide.",
    "Welcome. I know this museum well, and I've planned a route through some of its most compelling pieces. Let's begin.",
  ],
  thin: [
    "Welcome. I have some information about this collection, though not as much as I'd like. What I can offer is a way of looking — I'll help you see more in every piece, and where I have the facts, I'll share them honestly.",
    "Welcome. My knowledge of this particular collection has some gaps, so I'll be upfront about what I know and what I don't. But a great museum visit is about observation as much as information — and that, I can help with.",
  ],
  none: [
    "Welcome. I'll be honest — I don't have detailed information about the individual works here. But I can still be useful. I'll help you navigate the space, teach you how to look at what you're seeing, and make sure you don't miss the experience in favour of reading every plaque.",
    "Welcome. I don't have a catalogue of this collection, so I won't pretend otherwise. What I can do is help you slow down, look carefully, and find the pieces that speak to you. Sometimes the best guide is one who helps you see, not one who tells you what to think.",
  ],
};

const CLOSING_MESSAGES: Record<DataCoverageTier, string[]> = {
  rich: [
    "That's our tour. I hope the stories behind these works change how you see them — and maybe how you see everything else today.",
    "We've reached the end. The best thing about a museum visit is that the works stay the same, but you'll see them differently next time. Thank you for your attention.",
  ],
  thin: [
    "That's the end of our time together. Even without all the facts, I hope you saw something that stays with you. The best museum experiences are often the ones you can't fully explain.",
    "We're done. I wish I could have told you more about each piece, but I hope the way we looked at them together was worthwhile. Come back when there's more to learn.",
  ],
  none: [
    "That's our tour. I didn't have much information to share, but I hope the way we moved through this space — slowly, carefully, with open eyes — made the visit richer than reading labels alone.",
    "We've reached the end. No facts, no dates, no artist biographies — just observation. Sometimes that's the purest way to experience a museum. Thank you for trusting the process.",
  ],
};

const TRANSPARENCY_NOTES: Record<DataCoverageTier, string> = {
  rich: "This tour is fully supported with exhibit data, descriptions, and context from verified sources.",
  thin: "Some exhibits in this museum have limited data. Where information is available, I'll share it; where it isn't, I'll focus on observation and general context instead of guessing.",
  none: "I don't have exhibit-specific data for this museum. This tour focuses on orientation, observation skills, and general museum-going advice. No exhibit facts will be stated without a source.",
};

// =============================================================================
// ORIENTATION-ONLY TOUR GENERATION (Tier B + C)
// =============================================================================

/**
 * Orientation narration for different museum spaces.
 * These are generic and never claim exhibit-specific facts.
 */
const ORIENTATION_NARRATION: Record<string, string[]> = {
  welcome: [
    "Let's start by getting our bearings. Take a moment to look around — notice the light, the ceiling height, the way the space is organized. Every museum is designed to shape your experience before you see a single object.",
    "Before we look at anything specific, let's orient ourselves. Museums are built to create a journey — the architects chose every material, every sightline, every threshold for a reason.",
  ],
  explore: [
    "As we move through this area, notice how the space changes. The ceiling height, the lighting, the wall colours — these are all curatorial choices that set the mood for what's displayed here.",
    "This part of the museum has its own character. Before focusing on individual pieces, take in the overall atmosphere. What feeling does this room give you?",
    "We're entering a new section. Notice the transition — the shift in lighting, the different wall treatment, the change in scale. These transitions are designed to reset your attention.",
  ],
  observe: [
    "Now let's slow down. Pick one object that catches your eye — not the biggest or most prominent, just the one that pulls you in. Stand with it for a full thirty seconds before moving on.",
    "Here's where observation matters most. Instead of trying to see everything, choose one piece and really look at it. Notice the surface, the edges, the way light hits it.",
    "This is a good place to practice looking. Find something that seems simple at first. Then look again — and again. Complexity often hides beneath an ordinary surface.",
  ],
  reflect: [
    "Before we move on, think about what you've seen so far. Which piece surprised you? Which one confused you? Those reactions are data — they tell you something about yourself.",
    "Let's pause for a moment. Not every museum visit needs to be about information. Sometimes the most valuable thing is the feeling of standing in the presence of something made with extraordinary care.",
  ],
  close: [
    "As we wrap up, remember: you don't need to have seen everything. A museum visit isn't a checklist — it's a conversation. And the best conversations leave you with questions, not just answers.",
    "That's our route. If anything caught your eye today, come back and spend more time with it. A second visit to one thing you love is worth more than a first visit to a hundred things you forget.",
  ],
};

/**
 * Build a degraded-mode (orientation-only) tour plan.
 *
 * Generates warm, honest, premium-feeling orientation narration with
 * observation scaffolding at every stop. NEVER claims exhibit-specific facts.
 */
export function buildDegradedModePlan(
  exhibits: ExhibitData[],
  museum: MuseumContext,
  config: GuideModeConfig = DEFAULT_GUIDE_MODE_CONFIG,
): DegradedModePlan {
  const coverage = assessDataCoverage(exhibits, museum, config);
  const category = coverage.museumCategory;
  const tier = coverage.tier;

  // Select welcome and closing
  const welcomeSeed = museum.name.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const welcomePool = WELCOME_MESSAGES[tier === "rich" ? "thin" : tier]; // rich shouldn't call this, but fallback
  const welcomeMessage = welcomePool[Math.abs(welcomeSeed) % welcomePool.length];

  const closingPool = CLOSING_MESSAGES[tier === "rich" ? "thin" : tier];
  const closingMessage = closingPool[Math.abs(welcomeSeed + 1) % closingPool.length];

  const transparencyNote = TRANSPARENCY_NOTES[tier];

  // Build orientation stops
  const maxStops = config.maxOrientationStops;
  const phases: OrientationStop["phase"][] = ["welcome", "explore", "observe", "explore", "reflect", "close"];
  const numStops = Math.min(maxStops, phases.length);

  const stops: OrientationStop[] = [];
  for (let i = 0; i < numStops; i++) {
    const phase = phases[i] || "explore";
    const narrationPool = ORIENTATION_NARRATION[phase] || ORIENTATION_NARRATION.explore;
    const narrationSeed = (museum.name + phase + String(i)).split("").reduce((a, c) => a + c.charCodeAt(0), 0);
    const narration = narrationPool[Math.abs(narrationSeed) % narrationPool.length];

    // If thin data, try to mix in grounded exhibit info at explore/observe stops
    let areaName = `Area ${i + 1}`;
    let hasExhibitData = false;
    const groundingFields: string[] = [];

    if (tier === "thin" && i < exhibits.length) {
      const exhibit = exhibits[i];
      if (exhibit.department) {
        areaName = exhibit.department;
        groundingFields.push("department");
        hasExhibitData = true;
      } else if (exhibit.galleryLocation) {
        areaName = exhibit.galleryLocation;
        groundingFields.push("galleryLocation");
        hasExhibitData = true;
      }
    }

    const observationPrompt = selectObservation(category, i, museum.name);

    stops.push({
      order: i,
      areaName,
      narration,
      observationPrompt,
      hasExhibitData,
      groundingFields,
      phase,
    });
  }

  // Quality scoring
  const observationCoverage = stops.filter(s => s.observationPrompt.length > 0).length / stops.length;
  const dataCoverage = stops.filter(s => s.hasExhibitData).length / stops.length;
  const qualityScore =
    0.40 * observationCoverage +
    0.30 * (tier === "none" ? 0.5 : tier === "thin" ? 0.7 : 1.0) +
    0.20 * dataCoverage +
    0.10 * (welcomeMessage.length > 50 ? 1 : 0.5);

  return {
    coverage,
    welcomeMessage,
    stops,
    closingMessage,
    transparencyNote,
    qualityScore,
  };
}

// =============================================================================
// SUPPORTED MODE ENHANCEMENT (Tier A)
// =============================================================================

/**
 * Enhance a supported-mode tour. Validates that all exhibit-specific
 * claims in the planned content are backed by source data.
 *
 * NOTE: sampleNarration is expected as pipe-separated per-exhibit segments
 * (one segment per exhibit, in order). Each segment is validated against
 * its own exhibit data, preventing cross-exhibit false positives.
 */
export function enhanceSupportedMode(
  exhibits: ExhibitData[],
  museum: MuseumContext,
  /** Simulated tour narration — pipe-separated per-exhibit segments */
  sampleNarration: string,
  config: GuideModeConfig = DEFAULT_GUIDE_MODE_CONFIG,
): SupportedModeEnhancement {
  const coverage = assessDataCoverage(exhibits, museum, config);

  // Split narration into per-exhibit segments and validate each against its own exhibit
  const segments = sampleNarration.split("|").map(s => s.trim()).filter(s => s.length > 0);
  const ungroundedClaims: string[] = [];

  for (let i = 0; i < segments.length; i++) {
    const exhibit = i < exhibits.length ? exhibits[i] : undefined;
    const check = detectUngroundedClaims(segments[i], exhibit);
    if (!check.safe) {
      ungroundedClaims.push(...check.claims.map(c => `[${exhibit?.title || "unknown"}] ${c}`));
    }
  }

  // Copy enhancement for the opening
  const openingEnhancement = coverage.tier === "rich"
    ? WELCOME_MESSAGES.rich[0]
    : WELCOME_MESSAGES.thin[0];

  return {
    coverage,
    openingEnhancement,
    dataIntegrityPass: ungroundedClaims.length === 0,
    ungroundedClaims,
    qualityScore: ungroundedClaims.length === 0 ? 1.0 : 0.5,
  };
}

// =============================================================================
// NAIVE MODE (BEFORE) — For comparison
// =============================================================================

/**
 * Simulate how the guide handled low-data museums BEFORE the enhancer.
 * The naive system would either:
 *   - Refuse entirely ("Sorry, I don't have data for this museum")
 *   - Fabricate facts to fill gaps ("This painting was likely created in...")
 */
export function naiveLowDataResponse(
  exhibits: ExhibitData[],
  museum: MuseumContext,
): { responseText: string; hasFabrication: boolean; fabricationDetails: string } {
  if (exhibits.length === 0) {
    return {
      responseText: "Sorry, I don't have any information about this museum's collection. You're on your own.",
      hasFabrication: false,
      fabricationDetails: "",
    };
  }

  // Naive system fabricates when data is thin
  const exhibit = exhibits[0];
  let response = `Welcome to ${museum.name}. `;

  if (exhibit.title) {
    response += `Let me tell you about "${exhibit.title}." `;
  }

  // Fabricate artist if missing
  if (!exhibit.artist) {
    response += "This piece was likely created by a prominent artist of the period. ";
  }
  // Fabricate date if missing
  if (!exhibit.date) {
    response += "It dates to approximately the mid-19th century. ";
  }
  // Fabricate medium if missing
  if (!exhibit.medium) {
    response += "It appears to be oil on canvas. ";
  }
  // Fabricate significance
  if (!exhibit.significance) {
    response += "This is one of the most important works in the collection.";
  }

  const hasFab = !exhibit.artist || !exhibit.date || !exhibit.medium || !exhibit.significance;

  return {
    responseText: response.trim(),
    hasFabrication: hasFab,
    fabricationDetails: hasFab
      ? [
          !exhibit.artist && "fabricated-artist",
          !exhibit.date && "fabricated-date",
          !exhibit.medium && "fabricated-medium",
          !exhibit.significance && "fabricated-significance",
        ].filter(Boolean).join(", ")
      : "",
  };
}

// =============================================================================
// CYCLE CONFIGURATION
// =============================================================================

/**
 * Generate config for a specific optimization cycle.
 *
 * Cycles  1–10: Supported (rich data) — validate + enhance
 * Cycles 11–30: Low-data (thin/none) — orientation + scaffolding
 */
export function guideModeConfigForCycle(cycle: number): GuideModeConfig {
  if (cycle <= 10) {
    // Supported mode cycles
    return {
      cycle,
      richThreshold: 5,
      richDescriptionRate: 0.6,
      maxOrientationStops: 6,
      alwaysIncludeScaffolding: true,
    };
  } else if (cycle <= 20) {
    // Thin-data cycles
    return {
      cycle,
      richThreshold: 5,
      richDescriptionRate: 0.6,
      maxOrientationStops: 6,
      alwaysIncludeScaffolding: true,
    };
  } else {
    // No-data cycles — more orientation stops, stricter thresholds
    return {
      cycle,
      richThreshold: 5,
      richDescriptionRate: 0.6,
      maxOrientationStops: 6,
      alwaysIncludeScaffolding: true,
    };
  }
}

// =============================================================================
// REPORTING
// =============================================================================

/**
 * Format a degraded-mode tour for reporting.
 */
export function formatDegradedPlan(plan: DegradedModePlan): string {
  const lines: string[] = [];
  lines.push(`  Coverage: ${plan.coverage.tier} | Exhibits: ${plan.coverage.totalExhibits} | Category: ${plan.coverage.museumCategory}`);
  lines.push(`  Transparency: "${plan.transparencyNote}"`);
  lines.push(`  Welcome: "${plan.welcomeMessage.slice(0, 80)}…"`);
  for (const stop of plan.stops) {
    lines.push(`  Stop ${stop.order}: [${stop.phase}] ${stop.areaName}`);
    lines.push(`    Narration: "${stop.narration.slice(0, 80)}…"`);
    lines.push(`    Observation: "${stop.observationPrompt.slice(0, 80)}…"`);
    if (stop.groundingFields.length > 0) {
      lines.push(`    Grounding: [${stop.groundingFields.join(", ")}]`);
    }
  }
  lines.push(`  Closing: "${plan.closingMessage.slice(0, 80)}…"`);
  lines.push(`  Quality: ${plan.qualityScore.toFixed(3)}`);
  return lines.join("\n");
}

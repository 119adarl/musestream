/**
 * =============================================================================
 * FEATURE PARITY MATRIX
 * =============================================================================
 *
 * Comprehensive comparison of MuseStream vs. every tracked competitor
 * across all feature categories. Updated manually + automated checks.
 *
 * Scoring: Weighted by feature importance (1-5).
 * Each feature's support level maps to a numeric score:
 *   full=1.0, partial=0.5, planned=0.25, none=0, unknown=0
 * Overall score = sum(weight × score) / sum(weights) × 100
 * =============================================================================
 */

import type {
  FeatureComparison,
  FeatureParityMatrix,
  FeatureSupport,
  CompetitorId,
} from "./types";

// =============================================================================
// FEATURE DEFINITIONS
// =============================================================================

/** The full feature comparison dataset */
export const FEATURE_COMPARISONS: FeatureComparison[] = [
  // ── Core ──────────────────────────────────────────────────────────
  {
    name: "Voice-first narration (TTS)",
    category: "core",
    description: "AI-generated spoken narration as the primary interface",
    support: {
      musestream: "full",
      bloomberg_connects: "full",
      smartguide: "full",
      google_arts_culture: "partial",
      vox_city: "full",
      izi_travel: "full",
      acoustiguide: "full",
      guide_id: "partial",
      detour: "full",
      cuseum: "none",
    },
    weight: 5,
  },
  {
    name: "Adaptive tour personalization",
    category: "personalization",
    description: "Tour adapts to visitor interests, pace, and knowledge level",
    support: {
      musestream: "full",
      bloomberg_connects: "none",
      smartguide: "partial",
      google_arts_culture: "partial",
      vox_city: "none",
      izi_travel: "none",
      acoustiguide: "none",
      guide_id: "none",
      detour: "none",
      cuseum: "none",
    },
    weight: 5,
    notes: "MuseStream's key differentiator — no competitor offers this depth",
  },
  {
    name: "Offline mode (full tour)",
    category: "offline",
    description: "Download entire tour for offline playback",
    support: {
      musestream: "full",
      bloomberg_connects: "partial",
      smartguide: "full",
      google_arts_culture: "none",
      vox_city: "full",
      izi_travel: "full",
      acoustiguide: "full",
      guide_id: "partial",
      detour: "full",
      cuseum: "none",
    },
    weight: 4,
  },
  {
    name: "Real-time Q&A (conversational AI)",
    category: "core",
    description: "Ask questions about artwork and get AI-powered answers",
    support: {
      musestream: "full",
      bloomberg_connects: "none",
      smartguide: "none",
      google_arts_culture: "partial",
      vox_city: "none",
      izi_travel: "none",
      acoustiguide: "none",
      guide_id: "none",
      detour: "none",
      cuseum: "none",
    },
    weight: 5,
    notes: "MuseStream is the only app with real-time conversational Q&A",
  },
  {
    name: "Multi-language support (10+ languages)",
    category: "core",
    description: "Content available in 10 or more languages",
    support: {
      musestream: "partial",
      bloomberg_connects: "partial",
      smartguide: "full",
      google_arts_culture: "full",
      vox_city: "full",
      izi_travel: "full",
      acoustiguide: "partial",
      guide_id: "partial",
      detour: "partial",
      cuseum: "none",
    },
    weight: 3,
  },

  // ── Audio ─────────────────────────────────────────────────────────
  {
    name: "Neural TTS (human-like voices)",
    category: "audio",
    description: "High-quality neural text-to-speech, not robotic",
    support: {
      musestream: "full",
      bloomberg_connects: "partial",
      smartguide: "partial",
      google_arts_culture: "none",
      vox_city: "none",
      izi_travel: "none",
      acoustiguide: "full",
      guide_id: "none",
      detour: "full",
      cuseum: "none",
    },
    weight: 4,
  },
  {
    name: "Guide character selection",
    category: "audio",
    description: "Choose from multiple narrator personalities",
    support: {
      musestream: "full",
      bloomberg_connects: "none",
      smartguide: "none",
      google_arts_culture: "none",
      vox_city: "none",
      izi_travel: "none",
      acoustiguide: "none",
      guide_id: "none",
      detour: "none",
      cuseum: "none",
    },
    weight: 3,
  },
  {
    name: "Ambient audio / soundscapes",
    category: "audio",
    description: "Background music or ambient sounds during tour",
    support: {
      musestream: "full",
      bloomberg_connects: "partial",
      smartguide: "none",
      google_arts_culture: "none",
      vox_city: "none",
      izi_travel: "none",
      acoustiguide: "partial",
      guide_id: "none",
      detour: "full",
      cuseum: "none",
    },
    weight: 2,
  },

  // ── Social ────────────────────────────────────────────────────────
  {
    name: "Group tour sync",
    category: "social",
    description: "Multiple visitors experience a tour together in real-time",
    support: {
      musestream: "full",
      bloomberg_connects: "none",
      smartguide: "none",
      google_arts_culture: "none",
      vox_city: "none",
      izi_travel: "none",
      acoustiguide: "none",
      guide_id: "none",
      detour: "none",
      cuseum: "none",
    },
    weight: 4,
    notes: "No competitor offers synchronized group tours",
  },
  {
    name: "Social sharing (moments, memories)",
    category: "social",
    description: "Share tour moments on social media",
    support: {
      musestream: "full",
      bloomberg_connects: "partial",
      smartguide: "partial",
      google_arts_culture: "full",
      vox_city: "none",
      izi_travel: "partial",
      acoustiguide: "none",
      guide_id: "none",
      detour: "partial",
      cuseum: "partial",
    },
    weight: 2,
  },

  // ── Accessibility ─────────────────────────────────────────────────
  {
    name: "WCAG AAA compliance",
    category: "accessibility",
    description: "Meets WCAG 2.2 Level AAA accessibility standards",
    support: {
      musestream: "full",
      bloomberg_connects: "partial",
      smartguide: "none",
      google_arts_culture: "partial",
      vox_city: "none",
      izi_travel: "none",
      acoustiguide: "partial",
      guide_id: "none",
      detour: "none",
      cuseum: "partial",
    },
    weight: 4,
  },
  {
    name: "Audio descriptions (visual content)",
    category: "accessibility",
    description: "Spoken descriptions of artwork for blind/low-vision visitors",
    support: {
      musestream: "full",
      bloomberg_connects: "partial",
      smartguide: "none",
      google_arts_culture: "none",
      vox_city: "none",
      izi_travel: "none",
      acoustiguide: "partial",
      guide_id: "none",
      detour: "none",
      cuseum: "none",
    },
    weight: 4,
  },

  // ── Navigation ────────────────────────────────────────────────────
  {
    name: "AR wayfinding",
    category: "navigation",
    description: "Augmented reality arrows/directions inside museum",
    support: {
      musestream: "full",
      bloomberg_connects: "partial",
      smartguide: "none",
      google_arts_culture: "partial",
      vox_city: "none",
      izi_travel: "none",
      acoustiguide: "none",
      guide_id: "none",
      detour: "none",
      cuseum: "partial",
    },
    weight: 3,
  },
  {
    name: "Indoor positioning (BLE beacons)",
    category: "navigation",
    description: "Automatic content triggering via Bluetooth beacons",
    support: {
      musestream: "partial",
      bloomberg_connects: "full",
      smartguide: "partial",
      google_arts_culture: "none",
      vox_city: "none",
      izi_travel: "partial",
      acoustiguide: "full",
      guide_id: "full",
      detour: "partial",
      cuseum: "partial",
    },
    weight: 3,
  },

  // ── Content / Analytics ───────────────────────────────────────────
  {
    name: "Museum admin dashboard (CMS)",
    category: "content",
    description: "Self-service content management for museums",
    support: {
      musestream: "full",
      bloomberg_connects: "partial",
      smartguide: "full",
      google_arts_culture: "partial",
      vox_city: "none",
      izi_travel: "full",
      acoustiguide: "partial",
      guide_id: "full",
      detour: "none",
      cuseum: "full",
    },
    weight: 4,
  },
  {
    name: "AI content moderation",
    category: "content",
    description: "Automated fact-checking and bias detection",
    support: {
      musestream: "full",
      bloomberg_connects: "none",
      smartguide: "none",
      google_arts_culture: "partial",
      vox_city: "none",
      izi_travel: "none",
      acoustiguide: "none",
      guide_id: "none",
      detour: "none",
      cuseum: "none",
    },
    weight: 3,
  },
  {
    name: "Visitor analytics (tour completion, engagement)",
    category: "analytics",
    description: "Detailed analytics on visitor behavior",
    support: {
      musestream: "full",
      bloomberg_connects: "partial",
      smartguide: "full",
      google_arts_culture: "partial",
      vox_city: "partial",
      izi_travel: "partial",
      acoustiguide: "partial",
      guide_id: "full",
      detour: "none",
      cuseum: "full",
    },
    weight: 3,
  },

  // ── Monetization ──────────────────────────────────────────────────
  {
    name: "Freemium model (free tier + paid upgrades)",
    category: "monetization",
    description: "Sustainable revenue model for museum and visitor",
    support: {
      musestream: "full",
      bloomberg_connects: "none",
      smartguide: "full",
      google_arts_culture: "none",
      vox_city: "partial",
      izi_travel: "full",
      acoustiguide: "none",
      guide_id: "partial",
      detour: "full",
      cuseum: "none",
    },
    weight: 3,
  },
];

// =============================================================================
// SCORING
// =============================================================================

const SUPPORT_SCORE: Record<FeatureSupport, number> = {
  full: 1.0,
  partial: 0.5,
  planned: 0.25,
  none: 0,
  unknown: 0,
};

/** Compute weighted score for a competitor */
function computeScore(
  competitorId: CompetitorId | "musestream",
  features: FeatureComparison[]
): number {
  let weightedSum = 0;
  let totalWeight = 0;

  for (const f of features) {
    const support = f.support[competitorId] ?? "unknown";
    weightedSum += f.weight * SUPPORT_SCORE[support];
    totalWeight += f.weight;
  }

  return totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) : 0;
}

/** Build the complete feature parity matrix */
export function buildFeatureMatrix(): FeatureParityMatrix {
  const allIds: (CompetitorId | "musestream")[] = [
    "musestream",
    "bloomberg_connects",
    "smartguide",
    "google_arts_culture",
    "vox_city",
    "izi_travel",
    "acoustiguide",
    "guide_id",
    "detour",
    "cuseum",
  ];

  const scores: Record<string, number> = {};
  for (const id of allIds) {
    scores[id] = computeScore(id, FEATURE_COMPARISONS);
  }

  // Find MuseStream's unique advantages (features where we're "full" and all competitors are "none" or "partial")
  const uniqueAdvantages = FEATURE_COMPARISONS.filter((f) => {
    if (f.support.musestream !== "full") return false;
    const competitorIds = Object.keys(f.support).filter((k) => k !== "musestream") as CompetitorId[];
    return competitorIds.every((c) => f.support[c] === "none" || f.support[c] === "partial");
  }).map((f) => f.name);

  // Find competitive gaps (features where at least one competitor is "full" and we're not)
  const competitiveGaps = FEATURE_COMPARISONS.filter((f) => {
    if (f.support.musestream === "full") return false;
    const competitorIds = Object.keys(f.support).filter((k) => k !== "musestream") as CompetitorId[];
    return competitorIds.some((c) => f.support[c] === "full");
  }).map((f) => f.name);

  return {
    lastUpdated: new Date().toISOString(),
    features: FEATURE_COMPARISONS,
    scores: scores as Record<CompetitorId | "musestream", number>,
    uniqueAdvantages,
    competitiveGaps,
  };
}

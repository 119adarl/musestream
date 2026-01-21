/**
 * Provenance utilities for grounding and labeling exhibit facts
 * Implements anti-hallucination guardrails
 */

import type { DataProvenance, ProvenanceInfo, SourceReference } from "@/types/tour";

/**
 * Low confidence threshold - below this, the guide must acknowledge uncertainty
 */
export const LOW_CONFIDENCE_THRESHOLD = 0.6;

/**
 * Confidence levels for different provenance types
 */
export const PROVENANCE_CONFIDENCE: Record<DataProvenance, number> = {
  "museum-verified": 0.95,
  "web-sourced": 0.75,
  "general-context": 0.5,
  "placeholder": 0.3,
};

/**
 * Display labels for provenance types
 */
export const PROVENANCE_LABELS: Record<DataProvenance, string> = {
  "museum-verified": "Verified knowledge",
  "web-sourced": "Web Sourced",
  "general-context": "General Context",
  "placeholder": "Placeholder",
};

/**
 * Colors for provenance badges
 */
export const PROVENANCE_COLORS: Record<DataProvenance, { bg: string; text: string; border: string }> = {
  "museum-verified": {
    bg: "bg-emerald-500/10",
    text: "text-emerald-700 dark:text-emerald-400",
    border: "border-emerald-500/30",
  },
  "web-sourced": {
    bg: "bg-blue-500/10",
    text: "text-blue-700 dark:text-blue-400",
    border: "border-blue-500/30",
  },
  "general-context": {
    bg: "bg-amber-500/10",
    text: "text-amber-700 dark:text-amber-400",
    border: "border-amber-500/30",
  },
  "placeholder": {
    bg: "bg-gray-500/10",
    text: "text-gray-600 dark:text-gray-400",
    border: "border-gray-500/30",
  },
};

/**
 * Icons for provenance types (as emoji for simplicity)
 */
export const PROVENANCE_ICONS: Record<DataProvenance, string> = {
  "museum-verified": "✓",
  "web-sourced": "🌐",
  "general-context": "📚",
  "placeholder": "○",
};

/**
 * Create provenance info from a provenance type and optional sources
 */
export function createProvenanceInfo(
  provenance: DataProvenance,
  options: {
    sources?: SourceReference[];
    confidenceOverride?: number;
    note?: string;
  } = {}
): ProvenanceInfo {
  const { sources = [], confidenceOverride, note } = options;
  
  // Calculate confidence based on provenance type and source availability
  let confidence = confidenceOverride ?? PROVENANCE_CONFIDENCE[provenance];
  
  // Boost confidence slightly if we have sources
  if (sources.length > 0 && !confidenceOverride) {
    confidence = Math.min(confidence + 0.05 * sources.length, 0.98);
  }
  
  return {
    provenance,
    sources,
    confidence,
    note,
  };
}

/**
 * Create provenance info for museum-verified data
 */
export function createMuseumVerifiedProvenance(
  museumUrl?: string,
  additionalSources: SourceReference[] = []
): ProvenanceInfo {
  const sources: SourceReference[] = [];
  
  if (museumUrl) {
    sources.push({
      url: museumUrl,
      title: "Official Museum Website",
      accessedAt: new Date().toISOString(),
    });
  }
  
  sources.push(...additionalSources);
  
  return createProvenanceInfo("museum-verified", { sources });
}

/**
 * Create provenance info for web-sourced data
 */
export function createWebSourcedProvenance(
  sources: SourceReference[],
  note?: string
): ProvenanceInfo {
  return createProvenanceInfo("web-sourced", { sources, note });
}

/**
 * Create provenance info for general context (AI-generated from training)
 */
export function createGeneralContextProvenance(note?: string): ProvenanceInfo {
  return createProvenanceInfo("general-context", {
    sources: [],
    note: note || "Based on general knowledge about art and museums",
  });
}

/**
 * Create provenance info for placeholder content
 */
export function createPlaceholderProvenance(): ProvenanceInfo {
  return createProvenanceInfo("placeholder", {
    sources: [],
    note: "Placeholder content - actual data not yet available",
  });
}

/**
 * Check if confidence is below the low threshold
 */
export function isLowConfidence(provenanceInfo: ProvenanceInfo): boolean {
  return provenanceInfo.confidence < LOW_CONFIDENCE_THRESHOLD;
}

/**
 * Get the appropriate uncertainty disclaimer for low-confidence content
 */
export function getUncertaintyDisclaimer(provenanceInfo: ProvenanceInfo): string {
  if (!isLowConfidence(provenanceInfo)) {
    return "";
  }
  
  const disclaimers = [
    "I'm not fully sure about this—here's what public sources suggest.",
    "Based on general knowledge, though I'd recommend verifying with museum staff.",
    "This is what I've gathered, but you might want to check the museum's official information.",
    "I should mention this is based on general context, not verified museum data.",
  ];
  
  // Select based on confidence level
  if (provenanceInfo.confidence < 0.4) {
    return disclaimers[3]; // Most uncertain
  } else if (provenanceInfo.confidence < 0.5) {
    return disclaimers[2];
  } else {
    return disclaimers[0]; // Still uncertain but more confident
  }
}

/**
 * Format sources for display
 */
export function formatSourcesForDisplay(sources: SourceReference[]): string {
  if (sources.length === 0) {
    return "No sources available";
  }
  
  return sources
    .map((s) => s.title || new URL(s.url).hostname)
    .join(", ");
}

/**
 * Serialize provenance info to JSON string for database storage
 */
export function serializeSources(sources: SourceReference[]): string {
  return JSON.stringify(sources);
}

/**
 * Deserialize sources from JSON string
 */
export function deserializeSources(json: string): SourceReference[] {
  try {
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return [];
  } catch {
    return [];
  }
}

/**
 * Convert database fields to ProvenanceInfo
 */
export function dbToProvenanceInfo(
  provenance: string,
  sourcesJson: string,
  confidence: number,
  note?: string | null
): ProvenanceInfo {
  return {
    provenance: provenance as DataProvenance,
    sources: deserializeSources(sourcesJson),
    confidence,
    note: note || undefined,
  };
}

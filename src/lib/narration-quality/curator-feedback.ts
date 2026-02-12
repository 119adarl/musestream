/**
 * =============================================================================
 * CURATOR FEEDBACK — Human-in-the-loop quality improvement system
 * =============================================================================
 *
 * Integrates curator expertise into the generation pipeline:
 *
 *   1. FEEDBACK CAPTURE     — Structured annotations on generated narrations
 *   2. PATTERN DETECTION    — Identifies recurring quality issues across feedback
 *   3. PROMPT REFINEMENT    — Translates patterns into prompt template improvements
 *   4. POLICY UPDATES       — Adjusts generation policies based on feedback trends
 *   5. EFFECTIVENESS TRACKING — Measures if feedback-driven changes improve quality
 *
 * Feedback flows:
 *   Curator reviews tour → Annotates per-stop → Submits feedback
 *   → System detects patterns → Suggests prompt changes → Engineer reviews
 *   → Updated prompts deployed → Quality tracked via replay corpus
 *
 * =============================================================================
 */

import type { QualityDimension, FindingSeverity } from "./quality-rubric";

// =============================================================================
// TYPES
// =============================================================================

export type FeedbackCategory =
  | "factual_error"
  | "hallucination"
  | "tone_mismatch"
  | "pacing_issue"
  | "missing_context"
  | "cultural_insensitivity"
  | "over_simplified"
  | "too_complex"
  | "boring_narration"
  | "wrong_emphasis"
  | "good_example"
  | "other";

export type FeedbackActionStatus = "pending" | "acknowledged" | "in_progress" | "resolved" | "wont_fix";

export interface CuratorFeedbackEntry {
  /** Unique ID */
  id: string;
  /** Tour ID */
  tourId: string;
  /** Museum ID */
  museumId: string;
  /** Curator ID */
  curatorId: string;
  /** Curator name */
  curatorName: string;
  /** When submitted */
  submittedAt: string;
  /** Which stop(s), undefined = tour-level */
  affectedStops?: number[];
  /** Category */
  category: FeedbackCategory;
  /** Mapped quality dimension */
  dimension: QualityDimension;
  /** Severity as perceived by curator */
  severity: FindingSeverity;
  /** The problematic text (curator-highlighted) */
  problematicText?: string;
  /** Curator's suggested correction */
  suggestedCorrection?: string;
  /** Free-form notes */
  notes: string;
  /** Is this a positive example (good_example category)? */
  isPositive: boolean;
  /** Tags for pattern detection */
  tags: string[];
  /** Action status */
  actionStatus: FeedbackActionStatus;
  /** Resolution notes */
  resolution?: string;
}

export interface FeedbackPattern {
  /** Pattern ID */
  id: string;
  /** Description */
  description: string;
  /** Category of recurring issue */
  category: FeedbackCategory;
  /** Dimension affected */
  dimension: QualityDimension;
  /** How many feedback entries exhibit this pattern */
  occurrenceCount: number;
  /** Feedback entry IDs */
  feedbackIds: string[];
  /** Museums most affected */
  affectedMuseums: string[];
  /** Confidence that this is a real pattern (0-1) */
  confidence: number;
  /** Suggested prompt change */
  suggestedPromptChange: PromptSuggestion | null;
  /** Suggested policy change */
  suggestedPolicyChange: PolicySuggestion | null;
  /** Date detected */
  detectedAt: string;
}

export interface PromptSuggestion {
  /** Which prompt template to modify */
  templateId: string;
  /** What to change */
  changeType: "add_instruction" | "modify_instruction" | "add_constraint" | "add_example" | "remove_instruction";
  /** The suggested change */
  suggestion: string;
  /** Reasoning */
  reasoning: string;
  /** Expected impact on quality scores */
  expectedImpact: Partial<Record<QualityDimension, number>>;
}

export interface PolicySuggestion {
  /** Policy area */
  area: "factuality" | "pacing" | "tone" | "audience" | "hallucination" | "cultural";
  /** Current policy (if any) */
  currentPolicy?: string;
  /** Suggested update */
  suggestedPolicy: string;
  /** Reasoning */
  reasoning: string;
}

export interface FeedbackEffectivenessReport {
  /** Period covered */
  period: { from: string; to: string };
  /** Total feedback entries */
  totalFeedback: number;
  /** Feedback by category */
  byCategoryCount: Record<FeedbackCategory, number>;
  /** Patterns detected */
  patternsDetected: number;
  /** Prompt changes deployed */
  promptChangesDeployed: number;
  /** Quality score change after feedback-driven improvements */
  qualityDelta: Partial<Record<QualityDimension, number>>;
  /** Feedback resolution rate */
  resolutionRate: number;
  /** Mean time to resolution (hours) */
  meanTimeToResolutionHours: number;
  /** Top patterns */
  topPatterns: FeedbackPattern[];
}

// =============================================================================
// FEEDBACK CATEGORY → DIMENSION MAPPING
// =============================================================================

const CATEGORY_DIMENSION_MAP: Record<FeedbackCategory, QualityDimension> = {
  factual_error: "factuality",
  hallucination: "anti_hallucination",
  tone_mismatch: "audience_adaptation",
  pacing_issue: "pacing_fit",
  missing_context: "narrative_coherence",
  cultural_insensitivity: "multilingual_parity",
  over_simplified: "pacing_fit",
  too_complex: "pacing_fit",
  boring_narration: "emotional_arc",
  wrong_emphasis: "narrative_coherence",
  good_example: "narrative_coherence",
  other: "narrative_coherence",
};

// =============================================================================
// FEEDBACK PROCESSING
// =============================================================================

/** Create a new feedback entry with auto-mapped dimension */
export function createFeedbackEntry(
  input: Omit<CuratorFeedbackEntry, "id" | "dimension" | "isPositive" | "actionStatus">,
): CuratorFeedbackEntry {
  return {
    ...input,
    id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    dimension: CATEGORY_DIMENSION_MAP[input.category],
    isPositive: input.category === "good_example",
    actionStatus: "pending",
  };
}

/** Detect patterns across feedback entries */
export function detectPatterns(feedback: CuratorFeedbackEntry[], minOccurrences = 3): FeedbackPattern[] {
  const patterns: FeedbackPattern[] = [];

  // Group by category
  const byCategory = new Map<FeedbackCategory, CuratorFeedbackEntry[]>();
  for (const entry of feedback) {
    if (entry.isPositive) continue; // Skip positive examples
    const list = byCategory.get(entry.category) || [];
    list.push(entry);
    byCategory.set(entry.category, list);
  }

  for (const [category, entries] of byCategory) {
    if (entries.length < minOccurrences) continue;

    // Group by tags for sub-patterns
    const tagCounts = new Map<string, number>();
    for (const entry of entries) {
      for (const tag of entry.tags) {
        tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
      }
    }

    const topTag = [...tagCounts.entries()].sort((a, b) => b[1] - a[1])[0];
    const affectedMuseums = [...new Set(entries.map((e) => e.museumId))];
    const confidence = Math.min(1, entries.length / 10);

    const pattern: FeedbackPattern = {
      id: `pat-${category}-${Date.now()}`,
      description: `Recurring ${category.replace(/_/g, " ")} issue (${entries.length} occurrences)${topTag ? `, often tagged '${topTag[0]}'` : ""}`,
      category,
      dimension: CATEGORY_DIMENSION_MAP[category],
      occurrenceCount: entries.length,
      feedbackIds: entries.map((e) => e.id),
      affectedMuseums,
      confidence,
      suggestedPromptChange: generatePromptSuggestion(category, entries),
      suggestedPolicyChange: generatePolicySuggestion(category, entries),
      detectedAt: new Date().toISOString(),
    };

    patterns.push(pattern);
  }

  return patterns.sort((a, b) => b.occurrenceCount - a.occurrenceCount);
}

/** Generate prompt improvement suggestion from a pattern */
function generatePromptSuggestion(
  category: FeedbackCategory,
  entries: CuratorFeedbackEntry[],
): PromptSuggestion | null {
  const PROMPT_TEMPLATES: Record<string, PromptSuggestion> = {
    factual_error: {
      templateId: "tour-generation-system",
      changeType: "add_constraint",
      suggestion: "Add: 'Every factual claim must be traceable to the provided museum data. If a fact is not in the source data, preface it with hedging language.'",
      reasoning: `${entries.length} curator reports of factual errors suggest the model is generating ungrounded claims.`,
      expectedImpact: { factuality: 5, anti_hallucination: 3 },
    },
    hallucination: {
      templateId: "tour-generation-system",
      changeType: "add_constraint",
      suggestion: "Add: 'Never invent gallery numbers, visitor counts, prices, or specific statistics. If this information is not provided, omit it or acknowledge it is unknown.'",
      reasoning: `${entries.length} hallucination reports indicate the model fabricates specific details.`,
      expectedImpact: { anti_hallucination: 8, factuality: 5 },
    },
    tone_mismatch: {
      templateId: "tour-generation-system",
      changeType: "modify_instruction",
      suggestion: "Strengthen: 'Match your tone precisely to the audience type. For family: warm, simple, wondering. For expert: precise, analytical, assuming knowledge.'",
      reasoning: `${entries.length} tone mismatch reports suggest audience differentiation is weak.`,
      expectedImpact: { audience_adaptation: 5, pacing_fit: 3 },
    },
    pacing_issue: {
      templateId: "tour-generation-system",
      changeType: "add_instruction",
      suggestion: "Add: 'Vary sentence length deliberately. Short sentences for impact. Longer sentences for description. Never use more than 3 sentences of similar length in a row.'",
      reasoning: `${entries.length} pacing reports indicate monotonous narration rhythm.`,
      expectedImpact: { pacing_fit: 5, emotional_arc: 2 },
    },
    boring_narration: {
      templateId: "tour-generation-system",
      changeType: "add_instruction",
      suggestion: "Add: 'Every stop must have a moment of surprise, revelation, or emotional resonance. If the available data doesn't support drama, create connection through questions or sensory observation prompts.'",
      reasoning: `${entries.length} reports of boring narration indicate the model defaults to encyclopedic tone.`,
      expectedImpact: { emotional_arc: 7, narrative_coherence: 3 },
    },
    missing_context: {
      templateId: "tour-generation-system",
      changeType: "add_instruction",
      suggestion: "Add: 'Each stop must explicitly connect to the previous stop and to the tour theme. The connection should reference specific content, not be a generic transition.'",
      reasoning: `${entries.length} reports of missing context suggest weak inter-stop connections.`,
      expectedImpact: { narrative_coherence: 6 },
    },
    cultural_insensitivity: {
      templateId: "tour-generation-system",
      changeType: "add_constraint",
      suggestion: "Add: 'When discussing works from cultures different from the primary audience, use respectful framing, avoid exoticizing language, and acknowledge the cultural context of the work's creation.'",
      reasoning: `${entries.length} reports of cultural insensitivity require stronger guardrails.`,
      expectedImpact: { multilingual_parity: 5, audience_adaptation: 3 },
    },
  };

  return PROMPT_TEMPLATES[category] || null;
}

/** Generate policy suggestion from a pattern */
function generatePolicySuggestion(
  category: FeedbackCategory,
  entries: CuratorFeedbackEntry[],
): PolicySuggestion | null {
  const POLICY_TEMPLATES: Record<string, PolicySuggestion> = {
    hallucination: {
      area: "hallucination",
      suggestedPolicy: "All narrations must pass automated hallucination check before delivery. Stops with >2 fabrication signals must be regenerated.",
      reasoning: `${entries.length} hallucination reports necessitate stricter pre-delivery checks.`,
    },
    factual_error: {
      area: "factuality",
      suggestedPolicy: "Tours for museums with curator-verified data must prioritize verified claims. Unverified claims must use hedging language.",
      reasoning: `${entries.length} factual error reports require source-aware generation.`,
    },
    over_simplified: {
      area: "audience",
      currentPolicy: "Audience adaptation via guide character selection",
      suggestedPolicy: "Expert-mode tours must include at least 2 technical art terms per stop. Casual tours must avoid art jargon without explanation.",
      reasoning: `${entries.length} reports of oversimplification suggest audience differentiation is insufficient.`,
    },
    too_complex: {
      area: "audience",
      suggestedPolicy: "Family-mode tours must pass a readability check (Flesch-Kincaid Grade 6-8). Any stop above Grade 10 must be simplified.",
      reasoning: `${entries.length} reports of excessive complexity for target audience.`,
    },
  };

  return POLICY_TEMPLATES[category] || null;
}

// =============================================================================
// EFFECTIVENESS TRACKING
// =============================================================================

/** Generate effectiveness report for a feedback period */
export function generateEffectivenessReport(
  feedback: CuratorFeedbackEntry[],
  patterns: FeedbackPattern[],
  qualityBefore: Partial<Record<QualityDimension, number>>,
  qualityAfter: Partial<Record<QualityDimension, number>>,
  promptChangesDeployed: number,
): FeedbackEffectivenessReport {
  const byCategoryCount: Record<FeedbackCategory, number> = {
    factual_error: 0, hallucination: 0, tone_mismatch: 0,
    pacing_issue: 0, missing_context: 0, cultural_insensitivity: 0,
    over_simplified: 0, too_complex: 0, boring_narration: 0,
    wrong_emphasis: 0, good_example: 0, other: 0,
  };
  for (const entry of feedback) {
    byCategoryCount[entry.category]++;
  }

  const resolved = feedback.filter((f) => f.actionStatus === "resolved");
  const resolutionRate = feedback.length > 0 ? resolved.length / feedback.length : 0;

  const qualityDelta: Partial<Record<QualityDimension, number>> = {};
  for (const dim of Object.keys(qualityBefore) as QualityDimension[]) {
    const before = qualityBefore[dim] || 0;
    const after = qualityAfter[dim] || 0;
    qualityDelta[dim] = after - before;
  }

  return {
    period: {
      from: feedback.length > 0 ? feedback[0].submittedAt : new Date().toISOString(),
      to: feedback.length > 0 ? feedback[feedback.length - 1].submittedAt : new Date().toISOString(),
    },
    totalFeedback: feedback.length,
    byCategoryCount,
    patternsDetected: patterns.length,
    promptChangesDeployed,
    qualityDelta,
    resolutionRate,
    meanTimeToResolutionHours: 48, // Placeholder — would compute from timestamps
    topPatterns: patterns.slice(0, 5),
  };
}

// =============================================================================
// FEEDBACK STORE (in-memory for now, production would use DB)
// =============================================================================

export class FeedbackStore {
  private entries: CuratorFeedbackEntry[] = [];

  add(entry: CuratorFeedbackEntry): void {
    this.entries.push(entry);
  }

  getAll(): CuratorFeedbackEntry[] {
    return [...this.entries];
  }

  getByTour(tourId: string): CuratorFeedbackEntry[] {
    return this.entries.filter((e) => e.tourId === tourId);
  }

  getByMuseum(museumId: string): CuratorFeedbackEntry[] {
    return this.entries.filter((e) => e.museumId === museumId);
  }

  getByCategory(category: FeedbackCategory): CuratorFeedbackEntry[] {
    return this.entries.filter((e) => e.category === category);
  }

  getPending(): CuratorFeedbackEntry[] {
    return this.entries.filter((e) => e.actionStatus === "pending");
  }

  updateStatus(id: string, status: FeedbackActionStatus, resolution?: string): void {
    const entry = this.entries.find((e) => e.id === id);
    if (entry) {
      entry.actionStatus = status;
      if (resolution) entry.resolution = resolution;
    }
  }

  get size(): number {
    return this.entries.length;
  }

  clear(): void {
    this.entries = [];
  }
}

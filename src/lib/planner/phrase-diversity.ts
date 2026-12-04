/**
 * =============================================================================
 * PHRASE DIVERSITY ENGINE — N-gram analysis, blacklist, deterministic selection
 * =============================================================================
 *
 * Agent P3: Repetition & Phrase Diversity
 *
 * Eliminates repetitive hooks, phrases, and n-grams across tour text
 * through three mechanisms:
 *
 *   1. N-GRAM ANALYSIS   — compute bigram/trigram repetition rates
 *   2. PHRASE BLACKLIST   — per-session tracking with deterministic decay
 *   3. DIVERSITY SELECTOR — penalty-based template selection (no Math.random)
 *
 * HARD RULE: Every operation is deterministic. No Math.random() anywhere.
 * Given the same inputs, the same outputs are always produced.
 * =============================================================================
 */

import type { PlannedStop, TourTheme } from "./planner-types";

// =============================================================================
// TYPES
// =============================================================================

/**
 * N-gram repetition metrics for a body of text.
 */
export interface NgramMetrics {
  /** Total unique n-grams found */
  uniqueCount: number;
  /** Total n-gram occurrences */
  totalCount: number;
  /** Number of n-grams that appear more than once */
  repeatedCount: number;
  /** Repetition rate: repeatedCount / uniqueCount (0 = no repetition) */
  repetitionRate: number;
  /** The most repeated n-grams, sorted by frequency desc */
  topRepeated: { ngram: string; count: number }[];
}

/**
 * Hook repetition analysis.
 */
export interface HookAnalysis {
  /** Total hooks detected */
  totalHooks: number;
  /** Unique hooks */
  uniqueHooks: number;
  /** Hooks appearing more than once */
  repeatedHooks: { hook: string; count: number }[];
  /** Hook repetition rate */
  hookRepetitionRate: number;
}

/**
 * Exact text duplication analysis.
 */
export interface ExactDuplicationMetrics {
  /** Total text segments */
  totalSegments: number;
  /** Unique text segments */
  uniqueSegments: number;
  /** Excess copies: totalSegments - uniqueSegments */
  excessCopies: number;
  /** Duplication rate: excessCopies / totalSegments (0 = all unique, 1 = all copies) */
  duplicationRate: number;
  /** Close repeats: how many times the same text appears within 3 stops of a previous use */
  closeRepeats: number;
  /** The most-repeated exact segments */
  topDuplicates: { text: string; count: number }[];
}

/**
 * Complete diversity metrics for a tour.
 */
export interface DiversityMetrics {
  /** Bigram metrics */
  bigrams: NgramMetrics;
  /** Trigram metrics */
  trigrams: NgramMetrics;
  /** 4-gram metrics (captures meaningful phrases, not common words) */
  fourgrams: NgramMetrics;
  /** Exact text segment duplication */
  exactDuplication: ExactDuplicationMetrics;
  /** Hook repetition */
  hooks: HookAnalysis;
  /** Total spoken text length (chars) */
  totalChars: number;
  /** Total spoken text segments collected */
  segmentCount: number;
  /** Overall diversity score (0–1, higher = more diverse) */
  diversityScore: number;
}

/**
 * A blacklisted phrase entry with decay tracking.
 */
interface BlacklistEntry {
  /** The normalized phrase */
  phrase: string;
  /** How many times this phrase has been used in the current session */
  useCount: number;
  /** The stop index where this phrase was last used */
  lastUsedAtStop: number;
}

/**
 * Configuration for the diversity engine.
 */
export interface DiversityConfig {
  /** Current optimization cycle (1–30) */
  cycle: number;
  /** Blacklist decay: a phrase is un-blacklisted after this many stops */
  decayStops: number;
  /** Maximum times a phrase can appear before being blacklisted */
  maxRepeatCount: number;
  /** Weight of diversity penalty in composite selection (0–1) */
  diversityWeight: number;
  /** Minimum n-gram size for blacklist matching */
  blacklistNgramSize: number;
  /** Known hooks to always penalize */
  knownHooks: string[];
}

/**
 * Result from diversity-aware template selection.
 */
export interface SelectionResult {
  /** The selected template index */
  index: number;
  /** The diversity penalty applied (0 = no penalty, 1 = max penalty) */
  penalty: number;
  /** Whether the selection was shifted from the default pick */
  wasShifted: boolean;
}

// =============================================================================
// DEFAULT CONFIGURATION
// =============================================================================

/**
 * Known hooks that tend to repeat across tours.
 * These are penalized more heavily in diversity scoring.
 */
const KNOWN_HOOKS: string[] = [
  "can you feel it",
  "ask yourself",
  "let that sink in",
  "think about that",
  "imagine for a moment",
  "here's the thing",
  "here's what's interesting",
  "now here's where it gets interesting",
  "notice how",
  "look at this",
  "take a moment",
  "what if i told you",
  "believe it or not",
  "this is the moment",
  "everything has been building",
  "let me show you",
  "you're about to see",
  "wait until you see",
  "stay with me",
  "trust me on this",
  "you're going to like this",
  "the story continues",
  "and the story continues",
  "let's continue",
  "moving on",
  "now for something",
  "just look",
  "take a breath",
  "let it land",
  "hold that thought",
  "keep that in mind",
  "there's more to discover",
];

export const DEFAULT_DIVERSITY_CONFIG: DiversityConfig = {
  cycle: 1,
  decayStops: 4,
  maxRepeatCount: 1,
  diversityWeight: 0.30,
  blacklistNgramSize: 2,
  knownHooks: KNOWN_HOOKS,
};

// =============================================================================
// N-GRAM EXTRACTION
// =============================================================================

/**
 * Normalize text for n-gram analysis: lowercase, strip punctuation, collapse spaces.
 */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extract n-grams from a text string.
 * Deterministic: same input always produces the same output.
 */
export function extractNgrams(text: string, n: number): string[] {
  const normalized = normalizeText(text);
  const words = normalized.split(" ").filter(w => w.length > 0);
  if (words.length < n) return [];

  const ngrams: string[] = [];
  for (let i = 0; i <= words.length - n; i++) {
    ngrams.push(words.slice(i, i + n).join(" "));
  }
  return ngrams;
}

/**
 * Count n-gram frequencies from an array of texts.
 */
export function countNgrams(texts: string[], n: number): Map<string, number> {
  const counts = new Map<string, number>();
  for (const text of texts) {
    const ngrams = extractNgrams(text, n);
    for (const ng of ngrams) {
      counts.set(ng, (counts.get(ng) || 0) + 1);
    }
  }
  return counts;
}

/**
 * Compute n-gram repetition metrics for a collection of texts.
 */
export function computeNgramMetrics(texts: string[], n: number): NgramMetrics {
  const counts = countNgrams(texts, n);

  const uniqueCount = counts.size;
  let totalCount = 0;
  let repeatedCount = 0;
  const repeated: { ngram: string; count: number }[] = [];

  for (const [ngram, count] of counts) {
    totalCount += count;
    if (count > 1) {
      repeatedCount++;
      repeated.push({ ngram, count });
    }
  }

  // Sort by count descending, then alphabetically for determinism
  repeated.sort((a, b) => b.count - a.count || a.ngram.localeCompare(b.ngram));

  return {
    uniqueCount,
    totalCount,
    repeatedCount,
    repetitionRate: uniqueCount > 0 ? repeatedCount / uniqueCount : 0,
    topRepeated: repeated.slice(0, 20),
  };
}

// =============================================================================
// HOOK DETECTION
// =============================================================================

/**
 * Detect known hooks in an array of texts.
 * Returns counts of each hook found.
 */
export function detectHooks(
  texts: string[],
  hooks: string[] = KNOWN_HOOKS,
): HookAnalysis {
  const hookCounts = new Map<string, number>();
  const combined = texts.map(t => normalizeText(t)).join(" ");

  for (const hook of hooks) {
    const normalized = normalizeText(hook);
    // Count non-overlapping occurrences
    let count = 0;
    let pos = 0;
    while (true) {
      const idx = combined.indexOf(normalized, pos);
      if (idx === -1) break;
      count++;
      pos = idx + normalized.length;
    }
    if (count > 0) {
      hookCounts.set(hook, count);
    }
  }

  const totalHooks = Array.from(hookCounts.values()).reduce((s, c) => s + c, 0);
  const uniqueHooks = hookCounts.size;
  const repeated: { hook: string; count: number }[] = [];

  for (const [hook, count] of hookCounts) {
    if (count > 1) {
      repeated.push({ hook, count });
    }
  }
  repeated.sort((a, b) => b.count - a.count || a.hook.localeCompare(b.hook));

  return {
    totalHooks,
    uniqueHooks,
    repeatedHooks: repeated,
    hookRepetitionRate: uniqueHooks > 0
      ? repeated.length / uniqueHooks
      : 0,
  };
}

// =============================================================================
// TOUR TEXT COLLECTION
// =============================================================================

/**
 * Collect all spoken text segments from a planned tour's stops.
 * Deterministic: always collects the same fields in the same order.
 */
export function collectTourText(stops: PlannedStop[]): string[] {
  const texts: string[] = [];

  for (const stop of stops) {
    // Transition text
    if (stop.transitionFromPrevious) texts.push(stop.transitionFromPrevious);
    if (stop.transitionToNext) texts.push(stop.transitionToNext);

    // Narrative content
    if (stop.vividDetail) texts.push(stop.vividDetail);
    if (stop.humanConnection) texts.push(stop.humanConnection);

    // Meaning layers
    if (stop.meaningLayers) {
      if (stop.meaningLayers.surface?.text) texts.push(stop.meaningLayers.surface.text);
      if (stop.meaningLayers.deeper?.text) texts.push(stop.meaningLayers.deeper.text);
      if (stop.meaningLayers.deeper?.offerPhrase) texts.push(stop.meaningLayers.deeper.offerPhrase);
      if (stop.meaningLayers.human?.text) texts.push(stop.meaningLayers.human.text);
    }

    // Guide elements
    if (stop.guideAside?.spokenText) texts.push(stop.guideAside.spokenText);
    if (stop.guideThinking?.thinkingAloud?.phrase) texts.push(stop.guideThinking.thinkingAloud.phrase);
    if (stop.guideThinking?.backReference?.connectionReason) {
      texts.push(stop.guideThinking.backReference.connectionReason);
    }

    // Sensory / memory / existential
    if (stop.sensoryCue?.spokenCue) texts.push(stop.sensoryCue.spokenCue);
    if (stop.memoryAnchor?.anchor) texts.push(stop.memoryAnchor.anchor);
    if (stop.existentialContext?.whyMade) texts.push(stop.existentialContext.whyMade);
    if (stop.existentialContext?.whyHere) texts.push(stop.existentialContext.whyHere);
    if (stop.existentialContext?.whyThen) texts.push(stop.existentialContext.whyThen);
    if (stop.existentialContext?.whyStillMatters) texts.push(stop.existentialContext.whyStillMatters);

    // Temporal / spatial
    if (stop.temporalModulation?.spokenCue) texts.push(stop.temporalModulation.spokenCue);
    if (stop.spatialNarrative?.spokenIntegration) texts.push(stop.spatialNarrative.spokenIntegration);
    if (stop.spatialNarrative?.transitionFromPrevious) {
      texts.push(stop.spatialNarrative.transitionFromPrevious);
    }

    // Optional features
    if (stop.silenceMoment?.framingWhisper) texts.push(stop.silenceMoment.framingWhisper);
    if (stop.negativeGuidance?.spokenText) texts.push(stop.negativeGuidance.spokenText);
    if (stop.guideVulnerability?.spokenText) texts.push(stop.guideVulnerability.spokenText);
    if (stop.visitorMirroring?.spokenCue) texts.push(stop.visitorMirroring.spokenCue);
    if (stop.guideConfidence?.spokenHedge) texts.push(stop.guideConfidence.spokenHedge);
    if (stop.temporalImmediacy?.spokenFraming) texts.push(stop.temporalImmediacy.spokenFraming);
    if (stop.imaginationPrompt?.spokenPrompt) texts.push(stop.imaginationPrompt.spokenPrompt);
    if (stop.cognitiveLoadProfile?.metaphorSuggestion) {
      texts.push(stop.cognitiveLoadProfile.metaphorSuggestion);
    }
    if (stop.attentionReset?.simpleSpoken) texts.push(stop.attentionReset.simpleSpoken);
    if (stop.attentionReset?.visualPrompt) texts.push(stop.attentionReset.visualPrompt);

    // Walking commentary
    if (stop.walkingCommentary) {
      texts.push(stop.walkingCommentary.narrativeBridge);
      if (stop.walkingCommentary.previewNextIdea) texts.push(stop.walkingCommentary.previewNextIdea);
      if (stop.walkingCommentary.contextualComparison) {
        texts.push(stop.walkingCommentary.contextualComparison);
      }
      texts.push(stop.walkingCommentary.lookFor);
    }

    // Story thread callbacks
    for (const link of stop.storyThreadLinks || []) {
      if (link.callbackText) texts.push(link.callbackText);
      if (link.connectionNote) texts.push(link.connectionNote);
    }

    // Curiosity
    if (stop.curiositySetup?.hook) texts.push(stop.curiositySetup.hook);
    if (stop.curiositySetup?.payoffText) texts.push(stop.curiositySetup.payoffText);

    // Guide memory reference
    if (stop.guideMemoryReference?.spokenText) texts.push(stop.guideMemoryReference.spokenText);

    // Micro story
    if (stop.microStory) {
      const { beginning, tension, resolution } = stop.microStory;
      for (const part of [beginning, tension, resolution]) {
        if (part) texts.push(part);
      }
    }

    // Inflection moment
    if (stop.inflectionMoment?.beforeReveal) texts.push(stop.inflectionMoment.beforeReveal);
    if (stop.inflectionMoment?.afterReveal) texts.push(stop.inflectionMoment.afterReveal);

    // Agency moment
    if (stop.agencyMoment?.leadIn) texts.push(stop.agencyMoment.leadIn);

    // Engagement prompt
    if (stop.engagementPrompt?.promptText) texts.push(stop.engagementPrompt.promptText);

    // Closing loop
    if (stop.closingLoop?.emergingSummary) texts.push(stop.closingLoop.emergingSummary);
    if (stop.closingLoop?.themeReframe) texts.push(stop.closingLoop.themeReframe);
  }

  return texts.filter(t => t && t.trim().length > 0);
}

/**
 * Compute exact text segment duplication metrics.
 *
 * Also computes "close repeats": the number of times the same text
 * appears within a 3-segment window of a previous occurrence.
 * This measures the most audible kind of repetition — phrases that
 * sound identical appearing back-to-back or nearly so.
 */
export function computeExactDuplication(texts: string[]): ExactDuplicationMetrics {
  const counts = new Map<string, number>();
  const normalizedTexts = texts.map(t => t.trim().toLowerCase());

  for (const norm of normalizedTexts) {
    counts.set(norm, (counts.get(norm) || 0) + 1);
  }

  const excessCopies = texts.length - counts.size;
  const topDuplicates: { text: string; count: number }[] = [];

  for (const [text, count] of counts) {
    if (count > 1) {
      topDuplicates.push({ text, count });
    }
  }

  topDuplicates.sort((a, b) => b.count - a.count || a.text.localeCompare(b.text));

  // Close repeats: count how many segments have an identical predecessor within 3 positions
  let closeRepeats = 0;
  const CLOSE_WINDOW = 5;
  for (let i = 1; i < normalizedTexts.length; i++) {
    const lookback = Math.max(0, i - CLOSE_WINDOW);
    for (let j = lookback; j < i; j++) {
      if (normalizedTexts[i] === normalizedTexts[j]) {
        closeRepeats++;
        break; // count each position at most once
      }
    }
  }

  return {
    totalSegments: texts.length,
    uniqueSegments: counts.size,
    excessCopies,
    duplicationRate: texts.length > 0 ? excessCopies / texts.length : 0,
    closeRepeats,
    topDuplicates: topDuplicates.slice(0, 10),
  };
}

/**
 * Compute complete diversity metrics for a tour.
 */
export function computeDiversityMetrics(
  stops: PlannedStop[],
  config: DiversityConfig = DEFAULT_DIVERSITY_CONFIG,
): DiversityMetrics {
  const texts = collectTourText(stops);
  const bigrams = computeNgramMetrics(texts, 2);
  const trigrams = computeNgramMetrics(texts, 3);
  const fourgrams = computeNgramMetrics(texts, 4);
  const exactDuplication = computeExactDuplication(texts);
  const hooks = detectHooks(texts, config.knownHooks);

  const totalChars = texts.reduce((s, t) => s + t.length, 0);

  // Compute overall diversity score (0–1, higher = better)
  //
  // Primary factors:
  //   - Close repeats (same text within 5-segment window) — most audible problem
  //   - Hook repetition — known repetitive phrases
  // Secondary:
  //   - Exact duplication rate (excess copies / total)
  //   - 4-gram phrase repetition
  const closeRepeatRate = texts.length > 0
    ? Math.min(1, exactDuplication.closeRepeats / Math.max(texts.length * 0.2, 1))
    : 0;
  const closeDiversity = 1 - closeRepeatRate;
  const exactDiversity = 1 - Math.min(1, exactDuplication.duplicationRate);
  const fourgramDiversity = 1 - Math.min(1, fourgrams.repetitionRate);
  const hookDiversity = 1 - Math.min(1, hooks.hookRepetitionRate);

  const diversityScore =
    closeDiversity * 0.35 +
    hookDiversity * 0.30 +
    exactDiversity * 0.20 +
    fourgramDiversity * 0.15;

  return {
    bigrams,
    trigrams,
    fourgrams,
    exactDuplication,
    hooks,
    totalChars,
    segmentCount: texts.length,
    diversityScore,
  };
}

// =============================================================================
// PER-SESSION PHRASE BLACKLIST WITH DETERMINISTIC DECAY
// =============================================================================

/**
 * A session tracker for phrase diversity within a single tour planning run.
 *
 * FULLY DETERMINISTIC: no randomness. Decay is based on stop distance,
 * not time. Selection is based on hash functions, not Math.random().
 *
 * The session tracks TWO kinds of repetition:
 *   1. EXACT TEXT — the same full text used at a different stop (highest penalty)
 *   2. KNOWN HOOKS — recognized repetitive phrases embedded in text (moderate penalty)
 *
 * N-gram vocabulary overlap is deliberately NOT penalized, because templates
 * sharing common words (like "the", "this", "moment") is not perceptible
 * repetition to a listener. Only exact duplicates and known hooks matter.
 */
export class PhraseDiversitySession {
  /** Map from normalized full text → { useCount, lastUsedAtStop } */
  private exactTexts: Map<string, BlacklistEntry> = new Map();
  /** Map from hook phrase → { useCount, lastUsedAtStop } */
  private hookUsage: Map<string, BlacklistEntry> = new Map();
  private config: DiversityConfig;

  constructor(config: DiversityConfig = DEFAULT_DIVERSITY_CONFIG) {
    this.config = config;
  }

  /**
   * Record that a text was used at a specific stop.
   */
  recordUsage(text: string, stopIndex: number): void {
    // 1. Record exact text
    const normalized = normalizeText(text);
    const existing = this.exactTexts.get(normalized);
    if (existing) {
      existing.useCount++;
      existing.lastUsedAtStop = stopIndex;
    } else {
      this.exactTexts.set(normalized, {
        phrase: normalized,
        useCount: 1,
        lastUsedAtStop: stopIndex,
      });
    }

    // 2. Record any known hooks found in the text
    for (const hook of this.config.knownHooks) {
      const hookNorm = normalizeText(hook);
      if (normalized.includes(hookNorm)) {
        const hookEntry = this.hookUsage.get(hookNorm);
        if (hookEntry) {
          hookEntry.useCount++;
          hookEntry.lastUsedAtStop = stopIndex;
        } else {
          this.hookUsage.set(hookNorm, {
            phrase: hookNorm,
            useCount: 1,
            lastUsedAtStop: stopIndex,
          });
        }
      }
    }
  }

  /**
   * Compute penalty for a candidate text.
   *
   * Returns 0 (no penalty) to 1 (maximum penalty).
   *
   * Penalty sources:
   *   - Exact text match within decay window → 1.0 (full penalty)
   *   - Known hook match within decay window → scaled by distance and count
   */
  computePenalty(candidateText: string, currentStopIndex: number): number {
    const normalized = normalizeText(candidateText);
    let penalty = 0;

    // 1. Exact text penalty — the most important signal
    const exactEntry = this.exactTexts.get(normalized);
    if (exactEntry) {
      const distance = currentStopIndex - exactEntry.lastUsedAtStop;
      if (distance < this.config.decayStops) {
        // Strong penalty that decays with distance
        const decayFactor = 1 - (distance / this.config.decayStops);
        penalty = Math.max(penalty, 0.8 * decayFactor);
      }
    }

    // 2. Known hook penalty — moderate signal
    for (const hook of this.config.knownHooks) {
      const hookNorm = normalizeText(hook);
      if (!normalized.includes(hookNorm)) continue;

      const hookEntry = this.hookUsage.get(hookNorm);
      if (hookEntry) {
        const distance = currentStopIndex - hookEntry.lastUsedAtStop;
        if (distance < this.config.decayStops) {
          const decayFactor = 1 - (distance / this.config.decayStops);
          const countFactor = Math.min(hookEntry.useCount, 3);
          const hookPenalty = 0.3 * decayFactor * countFactor;
          penalty = Math.max(penalty, hookPenalty);
        }
      }
    }

    return Math.min(1, penalty);
  }

  /**
   * Get the current number of tracked texts (for diagnostics).
   */
  get size(): number {
    return this.exactTexts.size;
  }

  /**
   * Get all currently active (non-decayed) entries for a given stop.
   */
  getActiveEntries(currentStopIndex: number): BlacklistEntry[] {
    const active: BlacklistEntry[] = [];
    for (const entry of this.exactTexts.values()) {
      const distance = currentStopIndex - entry.lastUsedAtStop;
      if (distance < this.config.decayStops) {
        active.push(entry);
      }
    }
    return active;
  }

  /**
   * Reset the session (for a new tour).
   */
  reset(): void {
    this.exactTexts.clear();
    this.hookUsage.clear();
  }
}

// =============================================================================
// DETERMINISTIC TEMPLATE SELECTOR WITH DIVERSITY PENALTIES
// =============================================================================

/**
 * Deterministic hash function for seed-based selection.
 * FNV-1a inspired, always produces the same output for the same input.
 * Multiple rounds of mixing to ensure good distribution across small pool sizes.
 */
export function deterministicHash(seed: number, extra: number = 0): number {
  let h = 2166136261;
  // Mix in the seed byte-by-byte
  h ^= (seed & 0xff);
  h = Math.imul(h, 16777619);
  h ^= ((seed >>> 8) & 0xff);
  h = Math.imul(h, 16777619);
  h ^= ((seed >>> 16) & 0xff);
  h = Math.imul(h, 16777619);
  h ^= ((seed >>> 24) & 0xff);
  h = Math.imul(h, 16777619);
  // Mix in the extra seed
  h ^= (extra & 0xff);
  h = Math.imul(h, 16777619);
  h ^= ((extra >>> 8) & 0xff);
  h = Math.imul(h, 16777619);
  h ^= ((extra >>> 16) & 0xff);
  h = Math.imul(h, 16777619);
  // Final avalanche
  h ^= h >>> 13;
  h = Math.imul(h, 0x5bd1e995);
  h ^= h >>> 15;
  return Math.abs(h);
}

/**
 * Select a template from a pool using diversity penalties.
 *
 * FULLY DETERMINISTIC: uses seed-based hashing, not Math.random().
 *
 * Algorithm:
 *   1. Compute the default pick (hash-based, same as existing pattern).
 *   2. Score each candidate for diversity penalty.
 *   3. If the default pick has a high penalty, shift to the best alternative.
 *   4. Record the selection in the session.
 *
 * @param pool        Array of template strings (or objects with a key field)
 * @param stopIndex   Current stop index (for determinism and decay)
 * @param session     The per-session diversity tracker
 * @param seed        Additional seed for variety (e.g., cycle number, field type)
 * @param config      Diversity configuration
 * @returns           Selection result with index and penalty info
 */
/**
 * Select a template from a pool using diversity penalties.
 *
 * FULLY DETERMINISTIC: no Math.random() anywhere.
 *
 * Algorithm:
 *   1. Compute the default pick using a deterministic base index.
 *      The base index uses `(stopIndex * prime + seed) % pool.length`,
 *      which gives good distribution for sequential stop indices.
 *   2. Check the default pick's diversity penalty from the session.
 *   3. If penalty exceeds threshold, walk forward through the pool
 *      (wrapping) to find the candidate with the lowest penalty.
 *   4. The walk order is deterministic — same state always picks same result.
 *
 * @param pool        Array of template strings (or objects)
 * @param stopIndex   Current stop index (for determinism)
 * @param session     The per-session diversity tracker
 * @param seed        Additional seed for variety across template categories
 * @param config      Diversity configuration
 * @returns           Selection result with index and penalty info
 */
export function selectWithDiversity<T>(
  pool: readonly T[],
  stopIndex: number,
  session: PhraseDiversitySession,
  seed: number = 0,
  config: DiversityConfig = DEFAULT_DIVERSITY_CONFIG,
  textExtractor: (item: T) => string = (item) => String(item),
): SelectionResult {
  if (pool.length === 0) {
    return { index: 0, penalty: 0, wasShifted: false };
  }
  if (pool.length === 1) {
    return { index: 0, penalty: session.computePenalty(textExtractor(pool[0]), stopIndex), wasShifted: false };
  }

  // 1. Deterministic base index — uses multiplicative hash for good spread
  //    across both stop indices and different seed values (template categories).
  const defaultIndex = Math.abs((stopIndex * 7 + seed * 13 + 3) % pool.length);

  // 2. Check the default's diversity penalty
  const defaultText = textExtractor(pool[defaultIndex]);
  const defaultPenalty = session.computePenalty(defaultText, stopIndex);

  // 3. If the default has low or zero penalty, use it (fast path)
  const penaltyThreshold = 0.05 + config.diversityWeight * 0.3;
  if (defaultPenalty < penaltyThreshold) {
    return {
      index: defaultIndex,
      penalty: defaultPenalty,
      wasShifted: false,
    };
  }

  // 4. Default has meaningful penalty — find the best alternative.
  //    Walk through all candidates starting from default+1 (wrapping).
  //    This is deterministic: same blacklist state → same walk → same result.
  let bestIndex = defaultIndex;
  let bestPenalty = defaultPenalty;

  for (let offset = 1; offset < pool.length; offset++) {
    const candidateIndex = (defaultIndex + offset) % pool.length;
    const candidateText = textExtractor(pool[candidateIndex]);
    const candidatePenalty = session.computePenalty(candidateText, stopIndex);

    if (candidatePenalty < bestPenalty) {
      bestPenalty = candidatePenalty;
      bestIndex = candidateIndex;
      // Zero-penalty candidate found — stop immediately
      if (bestPenalty < 0.01) break;
    }
  }

  return {
    index: bestIndex,
    penalty: bestPenalty,
    wasShifted: bestIndex !== defaultIndex,
  };
}

/**
 * Convenience function: select a string template and record usage.
 * Returns the selected string.
 */
export function selectTemplate(
  pool: readonly string[],
  stopIndex: number,
  session: PhraseDiversitySession,
  seed: number = 0,
  config: DiversityConfig = DEFAULT_DIVERSITY_CONFIG,
): string {
  if (pool.length === 0) return "";

  const result = selectWithDiversity(pool, stopIndex, session, seed, config);
  const selected = pool[result.index];
  session.recordUsage(selected, stopIndex);
  return selected;
}

// =============================================================================
// CYCLE CONFIGURATION — Progressive improvement across 30 cycles
// =============================================================================

/**
 * Generate diversity config for a specific optimization cycle.
 *
 * Strategy:
 *   Cycles 1–10:  Short decay window, moderate diversity weight
 *   Cycles 11–20: Tighter decay, higher diversity weight, lower repeat threshold
 *   Cycles 21–30: Maximum diversity, aggressive blacklisting, wider decay window
 */
export function diversityConfigForCycle(
  cycle: number,
  prevDiversityScore?: number,
): DiversityConfig {
  const base = { ...DEFAULT_DIVERSITY_CONFIG, cycle };

  if (cycle <= 10) {
    base.decayStops = 3;
    base.maxRepeatCount = 2;
    base.diversityWeight = 0.20 + (cycle / 10) * 0.10;    // 0.20 → 0.30
    base.blacklistNgramSize = 2;
  } else if (cycle <= 20) {
    base.decayStops = 4;
    base.maxRepeatCount = 1;
    base.diversityWeight = 0.30 + ((cycle - 10) / 10) * 0.15; // 0.30 → 0.45
    base.blacklistNgramSize = 2;
  } else {
    base.decayStops = 5;
    base.maxRepeatCount = 1;
    base.diversityWeight = 0.45 + ((cycle - 20) / 10) * 0.15; // 0.45 → 0.60
    base.blacklistNgramSize = 2; // keep at 2 to avoid over-penalizing
  }

  // Adaptive: if previous diversity was already high, ease off
  if (prevDiversityScore && prevDiversityScore > 0.85) {
    base.diversityWeight = Math.min(base.diversityWeight, 0.35);
  }

  return base;
}

// =============================================================================
// REPORTING
// =============================================================================

/**
 * Format diversity metrics as a human-readable summary string.
 */
export function formatDiversityMetrics(metrics: DiversityMetrics): string {
  const lines: string[] = [];
  lines.push(`Segments: ${metrics.segmentCount} | Chars: ${metrics.totalChars}`);
  lines.push(`Exact duplication: ${metrics.exactDuplication.excessCopies} excess copies / ${metrics.exactDuplication.totalSegments} segments (${(metrics.exactDuplication.duplicationRate * 100).toFixed(1)}%)`);
  lines.push(`Close repeats:    ${metrics.exactDuplication.closeRepeats} (same text within 5-segment window)`);
  lines.push(`4-grams: ${metrics.fourgrams.uniqueCount} unique, ${metrics.fourgrams.repeatedCount} repeated (rate: ${(metrics.fourgrams.repetitionRate * 100).toFixed(1)}%)`);
  lines.push(`Hooks:   ${metrics.hooks.totalHooks} found, ${metrics.hooks.repeatedHooks.length} repeated (rate: ${(metrics.hooks.hookRepetitionRate * 100).toFixed(1)}%)`);
  lines.push(`Diversity score: ${metrics.diversityScore.toFixed(3)}`);

  if (metrics.exactDuplication.topDuplicates.length > 0) {
    lines.push(`Top duplicated segments:`);
    for (const d of metrics.exactDuplication.topDuplicates.slice(0, 3)) {
      lines.push(`  "${d.text.slice(0, 60)}${d.text.length > 60 ? "..." : ""}" × ${d.count}`);
    }
  }

  if (metrics.hooks.repeatedHooks.length > 0) {
    lines.push(`Top repeated hooks:`);
    for (const h of metrics.hooks.repeatedHooks.slice(0, 5)) {
      lines.push(`  "${h.hook}" × ${h.count}`);
    }
  }

  if (metrics.fourgrams.topRepeated.length > 0) {
    lines.push(`Top repeated 4-grams:`);
    for (const t of metrics.fourgrams.topRepeated.slice(0, 5)) {
      lines.push(`  "${t.ngram}" × ${t.count}`);
    }
  }

  return lines.join("\n");
}

/**
 * Compare two diversity metrics and return improvement/regression.
 */
export function compareDiversityMetrics(
  before: DiversityMetrics,
  after: DiversityMetrics,
): {
  exactDuplicationDelta: number;
  fourgramRepetitionDelta: number;
  hookRepetitionDelta: number;
  diversityScoreDelta: number;
  improved: boolean;
} {
  return {
    exactDuplicationDelta: after.exactDuplication.duplicationRate - before.exactDuplication.duplicationRate,
    fourgramRepetitionDelta: after.fourgrams.repetitionRate - before.fourgrams.repetitionRate,
    hookRepetitionDelta: after.hooks.hookRepetitionRate - before.hooks.hookRepetitionRate,
    diversityScoreDelta: after.diversityScore - before.diversityScore,
    improved: after.diversityScore > before.diversityScore,
  };
}

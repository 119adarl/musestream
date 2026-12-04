/**
 * =============================================================================
 * VARIATION ENGINE — Anti-Repetition & Lexical Diversity
 * =============================================================================
 *
 * Makes tour scripts feel human by enforcing variation across stops.
 * Tracks recently used scaffolds, n-grams, and phrase categories so the
 * scriptwriter never repeats the same pattern too many times in a row.
 *
 * DESIGN PRINCIPLES:
 *   - The engine is STATEFUL within a single tour. Create one tracker per
 *     tour generation. Do NOT reuse across tours.
 *   - It does NOT rewrite text. It SELECTS from a pool and REJECTS recently
 *     used options. The scriptwriter remains in control of content.
 *   - All thresholds are configurable but ship with sane defaults.
 *
 * WHAT IT TRACKS:
 *   1. Hook types (question, scene, tension, counter-intuitive, human-moment,
 *      timeTravel, sensory, stakes, twist)
 *   2. Opening scaffold patterns ("Imagine…", "What if…", "Close your eyes…")
 *   3. Spatial phrases ("Notice this", "Look here", "Stand with me")
 *   4. Transition phrases
 *   5. Reflection phrases
 *   6. Intuition phrases (linger, optional, hidden-gem, skippable)
 *   7. Colloquial openers ("Here's the thing", "Honestly?", "Get this")
 *   8. Back-reference phrase types (remember, earlier, contrast, continuation)
 *   9. Generic n-grams (2-grams, 3-grams) for free-text repetition detection
 *
 * REPETITION BUDGET:
 *   - Same hook TYPE: max 2× in a row, max ceil(totalStops/3) total
 *   - Same opening scaffold: max 1× in a row, max 2× per tour
 *   - Same spatial phrase: max 1× in a row, max ceil(totalStops/2) total
 *   - Same transition phrase: max 1× in a row, max 2× per tour
 *   - Same reflection phrase: max 1× per tour
 *   - Same intuition phrase: max 1× per tour
 *   - Same colloquial opener: max 1× per tour
 *   - Same back-reference type: max 2× in a row
 *   - N-gram (3+): flagged if appears > 2× across all stop scripts
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

/**
 * Category of tracked phrase
 */
export type PhraseCategory =
  | "hook-type"
  | "hook-scaffold"
  | "spatial"
  | "transition"
  | "reflection"
  | "intuition"
  | "colloquial-opener"
  | "back-reference-type"
  | "sentence-starter"
  | "art-technique"
  | "directive-phrase";

/**
 * A single usage record
 */
interface UsageRecord {
  /** What was used (phrase text or type label) */
  value: string;
  /** At which stop index */
  stopIndex: number;
}

/**
 * Repetition budget config
 */
export interface RepetitionBudget {
  /** Max consecutive uses of the same value in this category */
  maxConsecutive: number;
  /** Max total uses across the entire tour (0 = unlimited) */
  maxTotal: number;
}

/**
 * Result of a variation audit
 */
export interface VariationAuditResult {
  /** Overall diversity score 0–100 */
  score: number;
  /** Whether the tour passes minimum diversity bar */
  passes: boolean;
  /** Violations found */
  violations: VariationViolation[];
  /** Per-category diversity metrics */
  categoryScores: Record<PhraseCategory, number>;
  /** N-gram repetitions found (3-grams appearing > threshold) */
  ngramRepetitions: Array<{ ngram: string; count: number }>;
}

/**
 * A single repetition violation
 */
export interface VariationViolation {
  category: PhraseCategory;
  value: string;
  reason: string;
  stopIndices: number[];
}

// =============================================================================
// DEFAULT BUDGETS
// =============================================================================

const DEFAULT_BUDGETS: Record<PhraseCategory, RepetitionBudget> = {
  "hook-type":           { maxConsecutive: 1, maxTotal: 0 },  // never same hook type at consecutive stops
  "hook-scaffold":       { maxConsecutive: 1, maxTotal: 2 },
  "spatial":             { maxConsecutive: 1, maxTotal: 0 },  // maxTotal set dynamically
  "transition":          { maxConsecutive: 1, maxTotal: 2 },
  "reflection":          { maxConsecutive: 1, maxTotal: 1 },
  "intuition":           { maxConsecutive: 1, maxTotal: 1 },
  "colloquial-opener":   { maxConsecutive: 1, maxTotal: 1 },
  "back-reference-type": { maxConsecutive: 2, maxTotal: 0 },
  "sentence-starter":    { maxConsecutive: 1, maxTotal: 3 },
  "art-technique":       { maxConsecutive: 1, maxTotal: 0 },  // never same technique at consecutive stops
  "directive-phrase":    { maxConsecutive: 1, maxTotal: 3 },   // "Notice how..."/"Look at..." max 3x per tour
};

// =============================================================================
// SCAFFOLD PATTERN DETECTION
// =============================================================================

/**
 * Known opening scaffold patterns.
 * These are the first few words of common hook/opening structures.
 * When a hook starts with one of these, we track the scaffold separately
 * from the hook type to prevent "Imagine… Imagine… Imagine…" across stops.
 */
const SCAFFOLD_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /^imagine\b/i,                     label: "imagine" },
  { pattern: /^what if\b/i,                     label: "what-if" },
  { pattern: /^close your eyes/i,               label: "close-eyes" },
  { pattern: /^picture this/i,                  label: "picture-this" },
  { pattern: /^here'?s the thing/i,             label: "heres-the-thing" },
  { pattern: /^here'?s what/i,                  label: "heres-what" },
  { pattern: /^transport yourself/i,            label: "transport" },
  { pattern: /^for a moment/i,                  label: "for-a-moment" },
  { pattern: /^there'?s something/i,            label: "theres-something" },
  { pattern: /^what do you think/i,             label: "what-do-you-think" },
  { pattern: /^this was made/i,                 label: "this-was-made" },
  { pattern: /^a human being/i,                 label: "a-human-being" },
  { pattern: /^someone spent/i,                 label: "someone-spent" },
  { pattern: /^before this was/i,               label: "before-this-was" },
  { pattern: /^everything you assume/i,         label: "everything-you-assume" },
  { pattern: /^the label tells/i,               label: "the-label-tells" },
  { pattern: /^most people/i,                   label: "most-people" },
  { pattern: /^something was changing/i,        label: "something-was-changing" },
  { pattern: /^feel the weight/i,               label: "feel-the-weight" },
  { pattern: /^breathe\b/i,                     label: "breathe" },
  { pattern: /^stand still/i,                   label: "stand-still" },
  { pattern: /^let your eyes/i,                 label: "let-your-eyes" },
  // Spanish
  { pattern: /^imagina\b/i,                     label: "imagine" },
  { pattern: /^cierra los ojos/i,              label: "close-eyes" },
  { pattern: /^fíjate en esto/i,               label: "heres-the-thing" },
  { pattern: /^transpórtate/i,                 label: "transport" },
  // Hebrew
  { pattern: /^דמיין/i,                         label: "imagine" },
  { pattern: /^עצום עיניים/i,                   label: "close-eyes" },
  { pattern: /^תארו לעצמכם/i,                   label: "picture-this" },
];

/**
 * Detect the scaffold pattern in a text, if any.
 */
export function detectScaffold(text: string): string | null {
  for (const { pattern, label } of SCAFFOLD_PATTERNS) {
    if (pattern.test(text.trim())) return label;
  }
  return null;
}

// =============================================================================
// N-GRAM EXTRACTION
// =============================================================================

/**
 * Extract n-grams from text.
 * Returns an array of lowercase n-gram strings.
 */
export function extractNgrams(text: string, n: number): string[] {
  const words = text.toLowerCase().replace(/[^a-z\u0590-\u05ff\u00c0-\u024f\s]/g, "").split(/\s+/).filter(Boolean);
  if (words.length < n) return [];
  const ngrams: string[] = [];
  for (let i = 0; i <= words.length - n; i++) {
    ngrams.push(words.slice(i, i + n).join(" "));
  }
  return ngrams;
}

// =============================================================================
// VARIATION TRACKER
// =============================================================================

/**
 * Stateful tracker for a single tour's variation.
 * Create one per tour generation. Thread it through the scriptwriter.
 */
export class VariationTracker {
  private totalStops: number;
  private history: Record<PhraseCategory, UsageRecord[]>;
  private budgets: Record<PhraseCategory, RepetitionBudget>;
  private allScriptTexts: string[] = [];

  constructor(totalStops: number, budgetOverrides?: Partial<Record<PhraseCategory, Partial<RepetitionBudget>>>) {
    this.totalStops = totalStops;

    // Start with defaults
    this.budgets = { ...DEFAULT_BUDGETS };

    this.budgets["hook-type"] = {
      maxConsecutive: 1,
      maxTotal: Math.ceil(totalStops / 3) + 1,
    };
    this.budgets["spatial"] = {
      maxConsecutive: 1,
      maxTotal: Math.ceil(totalStops / 2),
    };
    this.budgets["art-technique"] = {
      maxConsecutive: 1,
      maxTotal: Math.ceil(totalStops / 2),
    };

    // Apply overrides
    if (budgetOverrides) {
      for (const [cat, overrides] of Object.entries(budgetOverrides)) {
        if (overrides) {
          this.budgets[cat as PhraseCategory] = {
            ...this.budgets[cat as PhraseCategory],
            ...overrides,
          };
        }
      }
    }

    this.history = {
      "hook-type": [],
      "hook-scaffold": [],
      "spatial": [],
      "transition": [],
      "reflection": [],
      "intuition": [],
      "colloquial-opener": [],
      "back-reference-type": [],
      "sentence-starter": [],
      "art-technique": [],
      "directive-phrase": [],
    };
  }

  // ─── RECORDING ───────────────────────────────────────────────────────

  /**
   * Record that a value was used at a stop.
   */
  record(category: PhraseCategory, value: string, stopIndex: number): void {
    this.history[category].push({ value, stopIndex });
  }

  /**
   * Record a hook: both its type and scaffold pattern (if detected).
   */
  recordHook(hookType: string, hookText: string, stopIndex: number): void {
    this.record("hook-type", hookType, stopIndex);
    const scaffold = detectScaffold(hookText);
    if (scaffold) {
      this.record("hook-scaffold", scaffold, stopIndex);
    }
  }

  /**
   * Record the full script text for a stop (for n-gram analysis).
   */
  recordScript(plainText: string): void {
    this.allScriptTexts.push(plainText);
  }

  // ─── QUERYING ────────────────────────────────────────────────────────

  /**
   * Check if a value is available (not over budget) for the current stop.
   */
  isAvailable(category: PhraseCategory, value: string, currentStopIndex: number): boolean {
    const records = this.history[category];
    const budget = this.budgets[category];

    // Check consecutive limit
    const recent = records.filter(r => r.stopIndex >= currentStopIndex - budget.maxConsecutive);
    const consecutiveCount = recent.filter(r => r.value === value).length;
    if (consecutiveCount >= budget.maxConsecutive) return false;

    // Check total limit (0 = unlimited)
    if (budget.maxTotal > 0) {
      const totalCount = records.filter(r => r.value === value).length;
      if (totalCount >= budget.maxTotal) return false;
    }

    return true;
  }

  /**
   * Check if a hook scaffold is available.
   */
  isScaffoldAvailable(text: string, currentStopIndex: number): boolean {
    const scaffold = detectScaffold(text);
    if (!scaffold) return true; // No scaffold detected = always OK
    return this.isAvailable("hook-scaffold", scaffold, currentStopIndex);
  }

  /**
   * Pick the best option from a pool, avoiding recently used values.
   * Falls back to the least-recently-used option if all are over budget.
   */
  pickFromPool(
    category: PhraseCategory,
    pool: string[],
    currentStopIndex: number,
  ): string {
    if (pool.length === 0) return "";
    if (pool.length === 1) return pool[0];

    // Filter to available options
    const available = pool.filter(v => this.isAvailable(category, v, currentStopIndex));
    if (available.length > 0) {
      return available[Math.floor(Math.random() * available.length)];
    }

    // Fallback: pick least recently used
    const records = this.history[category];
    let bestCandidate = pool[0];
    let bestLastUsed = Infinity;
    for (const candidate of pool) {
      const lastUsed = records
        .filter(r => r.value === candidate)
        .reduce((max, r) => Math.max(max, r.stopIndex), -1);
      if (lastUsed < bestLastUsed) {
        bestLastUsed = lastUsed;
        bestCandidate = candidate;
      }
    }
    return bestCandidate;
  }

  /**
   * Pick a hook type from a pool, enforcing both type and scaffold diversity.
   * Returns the chosen hook type.
   */
  pickHookType(
    availableTypes: string[],
    currentStopIndex: number,
  ): string {
    if (availableTypes.length === 0) return "question";

    // Filter types that are within budget
    const available = availableTypes.filter(t =>
      this.isAvailable("hook-type", t, currentStopIndex)
    );
    if (available.length > 0) {
      return available[Math.floor(Math.random() * available.length)];
    }

    // Fallback: least recently used type
    return this.pickFromPool("hook-type", availableTypes, currentStopIndex);
  }

  /**
   * Record sentence starters from a script to prevent repetitive openings.
   * Extracts the first 3 words of each paragraph/sentence in the text.
   */
  recordSentenceStarters(plainText: string, stopIndex: number): void {
    const sentences = plainText.split(/[.!?]\s+/).filter(s => s.trim().length > 10);
    for (const sentence of sentences) {
      const words = sentence.trim().split(/\s+/).slice(0, 3).join(" ").toLowerCase();
      if (words) {
        this.record("sentence-starter", words, stopIndex);
      }
    }
  }

  /**
   * Record an art technique mention to prevent consecutive references.
   */
  recordTechnique(technique: string, stopIndex: number): void {
    this.record("art-technique", technique.toLowerCase(), stopIndex);
  }

  /**
   * Record directive phrases like "Notice how..." or "Look at..."
   * so they don't exceed the per-tour budget.
   */
  recordDirectivePhrase(phrase: string, stopIndex: number): void {
    this.record("directive-phrase", phrase.toLowerCase(), stopIndex);
  }

  /**
   * Scan a script for directive phrases and record them.
   * Returns the count of directives found.
   */
  scanAndRecordDirectives(plainText: string, stopIndex: number): number {
    const DIRECTIVE_PATTERNS = [
      /\bnotice how\b/gi,
      /\blook at\b/gi,
      /\blook here\b/gi,
      /\bobserve\b/gi,
      /\bsee how\b/gi,
    ];
    let count = 0;
    for (const pattern of DIRECTIVE_PATTERNS) {
      const matches = plainText.match(pattern);
      if (matches) {
        for (const m of matches) {
          this.recordDirectivePhrase(m, stopIndex);
          count++;
        }
      }
    }
    return count;
  }

  /**
   * Check if a directive phrase like "Notice how..." is still within budget.
   */
  isDirectiveAllowed(phrase: string, stopIndex: number): boolean {
    return this.isAvailable("directive-phrase", phrase.toLowerCase(), stopIndex);
  }

  /**
   * Get the total count of a specific directive phrase across the tour.
   */
  getDirectiveCount(phrase: string): number {
    return this.history["directive-phrase"]
      .filter(r => r.value === phrase.toLowerCase())
      .length;
  }

  /**
   * Validate a complete script against all anti-repetition rules.
   * Returns violations that should trigger regeneration.
   */
  validateScript(plainText: string, stopIndex: number): string[] {
    const violations: string[] = [];

    // Check sentence starters against previous stops
    const sentences = plainText.split(/[.!?]\s+/).filter(s => s.trim().length > 10);
    for (const sentence of sentences) {
      const starter = sentence.trim().split(/\s+/).slice(0, 3).join(" ").toLowerCase();
      if (starter && !this.isAvailable("sentence-starter", starter, stopIndex)) {
        violations.push(`Sentence starter "${starter}" was used at an adjacent stop`);
      }
    }

    // Check directive phrase budget
    const directiveMatches = plainText.match(/\b(notice how|look at)\b/gi) || [];
    for (const d of directiveMatches) {
      const total = this.getDirectiveCount(d.toLowerCase());
      if (total >= 3) {
        violations.push(`"${d}" used ${total}× already (max 3 per tour)`);
      }
    }

    return violations;
  }

  /**
   * Get the last recorded value in a category, if any.
   */
  getLastUsed(category: PhraseCategory): string | undefined {
    const records = this.history[category];
    return records.length > 0 ? records[records.length - 1].value : undefined;
  }

  /**
   * Get all values used in a category.
   */
  getAllUsed(category: PhraseCategory): string[] {
    return this.history[category].map(r => r.value);
  }

  // ─── AUDITING ────────────────────────────────────────────────────────

  /**
   * Run a full variation audit after all stops have been scripted.
   * Returns a score and list of violations.
   */
  audit(): VariationAuditResult {
    const violations: VariationViolation[] = [];
    const categoryScores: Record<PhraseCategory, number> = {} as Record<PhraseCategory, number>;

    for (const cat of Object.keys(this.history) as PhraseCategory[]) {
      const records = this.history[cat];
      const budget = this.budgets[cat];
      let catScore = 100;

      // Check consecutive violations
      for (let i = 1; i < records.length; i++) {
        let consecutiveRun = 1;
        const runStart = i;
        while (i < records.length && records[i].value === records[i - 1].value) {
          consecutiveRun++;
          i++;
        }
        if (consecutiveRun > budget.maxConsecutive) {
          const stopIndices = records.slice(runStart - 1, runStart - 1 + consecutiveRun).map(r => r.stopIndex);
          violations.push({
            category: cat,
            value: records[runStart - 1].value,
            reason: `Used ${consecutiveRun}× consecutively (max ${budget.maxConsecutive})`,
            stopIndices,
          });
          catScore -= 15 * (consecutiveRun - budget.maxConsecutive);
        }
      }

      // Check total violations
      if (budget.maxTotal > 0) {
        const counts = new Map<string, number[]>();
        for (const r of records) {
          const existing = counts.get(r.value) || [];
          existing.push(r.stopIndex);
          counts.set(r.value, existing);
        }
        for (const [value, stops] of counts) {
          if (stops.length > budget.maxTotal) {
            violations.push({
              category: cat,
              value,
              reason: `Used ${stops.length}× total (max ${budget.maxTotal})`,
              stopIndices: stops,
            });
            catScore -= 10 * (stops.length - budget.maxTotal);
          }
        }
      }

      // Diversity: unique values / total uses
      if (records.length > 0) {
        const uniqueValues = new Set(records.map(r => r.value)).size;
        const diversityRatio = uniqueValues / records.length;
        catScore = Math.round(catScore * Math.max(0.5, diversityRatio));
      }

      categoryScores[cat] = Math.max(0, Math.min(100, catScore));
    }

    // N-gram analysis across all scripts
    const ngramCounts = new Map<string, number>();
    for (const text of this.allScriptTexts) {
      const trigrams = extractNgrams(text, 3);
      for (const ng of trigrams) {
        ngramCounts.set(ng, (ngramCounts.get(ng) || 0) + 1);
      }
    }

    const NGRAM_THRESHOLD = 3;
    const ngramRepetitions: Array<{ ngram: string; count: number }> = [];
    for (const [ngram, count] of ngramCounts) {
      if (count >= NGRAM_THRESHOLD) {
        ngramRepetitions.push({ ngram, count });
      }
    }
    // Sort by count descending
    ngramRepetitions.sort((a, b) => b.count - a.count);

    // Overall score
    const catScoreValues = Object.values(categoryScores);
    const avgCatScore = catScoreValues.length > 0
      ? catScoreValues.reduce((a, b) => a + b, 0) / catScoreValues.length
      : 100;
    // Penalise for n-gram repetitions
    const ngramPenalty = Math.min(30, ngramRepetitions.length * 5);
    const score = Math.max(0, Math.round(avgCatScore - ngramPenalty));

    return {
      score,
      passes: score >= 60,
      violations,
      categoryScores,
      ngramRepetitions,
    };
  }

  // ─── UTILITY ─────────────────────────────────────────────────────────

  /**
   * Get a summary string for logging.
   */
  summary(): string {
    const parts: string[] = [];
    for (const cat of Object.keys(this.history) as PhraseCategory[]) {
      const records = this.history[cat];
      if (records.length === 0) continue;
      const unique = new Set(records.map(r => r.value)).size;
      parts.push(`${cat}: ${unique}/${records.length} unique`);
    }
    return parts.join(" | ");
  }
}

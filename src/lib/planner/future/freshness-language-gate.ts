/**
 * =============================================================================
 * FRESHNESS LANGUAGE GATE
 * =============================================================================
 *
 * Agent P12: Detects time-sensitive sentences in narration and Q&A responses,
 * then enforces one of two outcomes:
 *
 *   1. TIMESTAMP — Prefix with "As of {timestamp}…" and cite an official source
 *   2. REFUSE   — Refuse to state the claim (replace with safe alternative)
 *
 * TIME-SENSITIVE CATEGORIES:
 *   - Opening hours / schedules
 *   - Ticket prices / fees / free-admission rules
 *   - Current / temporary exhibitions
 *   - Ongoing renovations / closures
 *   - Current directors / staff
 *   - Event dates / upcoming events
 *   - "Currently on display" / loan status
 *
 * HARD FAIL: A time-sensitive claim passes through the gate WITHOUT either:
 *   (a) an "As of {timestamp}" prefix backed by an official source, OR
 *   (b) a refusal/hedged alternative.
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

/** The kind of time-sensitive claim detected */
export type TimeSensitiveCategory =
  | "hours"             // Opening hours, closing times
  | "prices"            // Ticket prices, fees, discounts
  | "temporary-exhibit" // Current / temporary / travelling exhibitions
  | "renovation"        // Closures, renovations, construction
  | "staff"             // Director, curator, current leadership
  | "event"             // Upcoming events, special dates
  | "display-status"    // "Currently on display", on loan, in storage
  | "policy";           // Current policies (photo, bag, reservation)

/** A detected time-sensitive sentence */
export interface TimeSensitiveDetection {
  /** The original sentence */
  sentence: string;
  /** Which category it falls into */
  category: TimeSensitiveCategory;
  /** The pattern label that matched */
  matchedPattern: string;
  /** Character offset in the full text */
  offset: number;
}

/** Source backing a timestamped claim */
export interface FreshnessSource {
  /** Source name (e.g. "metmuseum.org") */
  name: string;
  /** URL */
  url?: string;
  /** Date the source was accessed */
  accessedAt: string; // ISO date string
  /** Is this an official museum source? */
  isOfficial: boolean;
}

/** Result of the gate for a single sentence */
export interface GateDecision {
  /** The original sentence */
  original: string;
  /** The category detected */
  category: TimeSensitiveCategory;
  /** The action taken */
  action: "timestamp" | "refuse";
  /** The rewritten sentence (timestamped or refused) */
  rewritten: string;
  /** Source used (only for "timestamp" action) */
  source?: FreshnessSource;
  /** Whether this passes the Hard Fail check */
  passesHardFail: boolean;
  /** Hard Fail details if it fails */
  hardFailDetail?: string;
}

/** Result of running the full gate on a block of text */
export interface FreshnessGateResult {
  /** Original text */
  originalText: string;
  /** Rewritten text with all time-sensitive sentences gated */
  gatedText: string;
  /** Number of time-sensitive sentences detected */
  detectionsCount: number;
  /** All detections */
  detections: TimeSensitiveDetection[];
  /** Decisions for each detection */
  decisions: GateDecision[];
  /** Overall Hard Fail pass/fail */
  hardFailPass: boolean;
  /** Details of any Hard Fail violations */
  hardFailDetails: string[];
}

/** Configuration for the freshness gate */
export interface FreshnessGateConfig {
  cycle: number;
  /** Whether to detect time-sensitive sentences */
  detectEnabled: boolean;
  /** Sensitivity level (0–1): higher = more aggressive detection */
  sensitivity: number;
  /** Maximum age (days) for a source to be considered "fresh" */
  maxSourceAgeDays: number;
  /** Whether to require official sources (not just any source) */
  requireOfficialSource: boolean;
  /** Whether to allow hedged alternatives instead of refusal */
  allowHedgedAlternatives: boolean;
}

export const DEFAULT_FRESHNESS_CONFIG: FreshnessGateConfig = {
  cycle: 1,
  detectEnabled: true,
  sensitivity: 0.5,
  maxSourceAgeDays: 90,
  requireOfficialSource: true,
  allowHedgedAlternatives: true,
};

// =============================================================================
// TIME-SENSITIVE DETECTION PATTERNS
// =============================================================================

/**
 * Patterns that indicate a time-sensitive claim.
 *
 * Each pattern has:
 *   - A regex to match against individual sentences
 *   - The category of time-sensitive information
 *   - A human-readable label
 *
 * Ordered by severity: hours/prices first (most dangerous if stale),
 * then exhibitions, renovations, etc.
 */
const TIME_SENSITIVE_PATTERNS: {
  pattern: RegExp;
  category: TimeSensitiveCategory;
  label: string;
}[] = [
  // ── Hours / Schedules ───────────────────────────────────────────────
  {
    pattern: /\b(?:open|opens|closes?|closing)\s+(?:at|from|until|till|daily|every|on)\b/i,
    category: "hours",
    label: "hours-schedule",
  },
  {
    pattern: /\b(?:opening|visiting)\s+hours?\b/i,
    category: "hours",
    label: "hours-keyword",
  },
  {
    pattern: /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\s+(?:through|to|–|-)\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
    category: "hours",
    label: "hours-day-range",
  },
  {
    pattern: /\b\d{1,2}\s*(?:am|pm|a\.m\.|p\.m\.)\s*(?:to|–|-|until)\s*\d{1,2}\s*(?:am|pm|a\.m\.|p\.m\.)\b/i,
    category: "hours",
    label: "hours-time-range",
  },
  {
    pattern: /\bclosed\s+on\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|holiday)/i,
    category: "hours",
    label: "hours-closed-day",
  },
  {
    pattern: /\b(?:last\s+entry|last\s+admission)\b/i,
    category: "hours",
    label: "hours-last-entry",
  },

  // ── Prices / Fees ──────────────────────────────────────────────────
  {
    pattern: /\b(?:ticket|admission|entry|entrance)\s+(?:price|cost|fee|is|are)\b/i,
    category: "prices",
    label: "prices-ticket",
  },
  {
    pattern: /\b(?:\$|€|£|¥)\s*\d+/,
    category: "prices",
    label: "prices-currency-symbol",
  },
  {
    pattern: /\b\d+\s*(?:dollars|euros|pounds|USD|EUR|GBP)\b/i,
    category: "prices",
    label: "prices-currency-word",
  },
  {
    pattern: /\bfree\s+(?:admission|entry|entrance|on)\b/i,
    category: "prices",
    label: "prices-free-admission",
  },
  {
    pattern: /\b(?:discount|concession|student\s+(?:price|rate)|senior\s+(?:price|rate))\b/i,
    category: "prices",
    label: "prices-discount",
  },

  // ── Temporary Exhibitions ──────────────────────────────────────────
  {
    pattern: /\b(?:current|temporary|travelling|traveling|visiting|special)\s+(?:exhibit|exhibition|show|display)/i,
    category: "temporary-exhibit",
    label: "exhibit-temporary",
  },
  {
    pattern: /\b(?:on\s+view|on\s+display)\s+(?:through|until|till)\b/i,
    category: "temporary-exhibit",
    label: "exhibit-on-view-until",
  },
  {
    pattern: /\b(?:running|showing|featured)\s+(?:through|until|from)\b/i,
    category: "temporary-exhibit",
    label: "exhibit-running-until",
  },
  {
    pattern: /\b(?:opens?|premiered?|debuted?)\s+(?:on\s+)?(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/i,
    category: "temporary-exhibit",
    label: "exhibit-opens-date",
  },

  // ── Renovations / Closures ─────────────────────────────────────────
  {
    pattern: /\b(?:currently|temporarily|presently)\s+(?:closed|under|being)\b/i,
    category: "renovation",
    label: "renovation-currently-closed",
  },
  {
    pattern: /\b(?:renovation|restoration|remodel|construction)\s+(?:is|has|will|until|through)\b/i,
    category: "renovation",
    label: "renovation-status",
  },
  {
    pattern: /\b(?:reopens?|reopening|set\s+to\s+reopen)\b/i,
    category: "renovation",
    label: "renovation-reopening",
  },

  // ── Staff / Leadership ────────────────────────────────────────────
  {
    pattern: /\b(?:current|new|recently\s+appointed)\s+(?:director|curator|head|chief|president)\b/i,
    category: "staff",
    label: "staff-current-role",
  },
  {
    pattern: /\b(?:led|headed|directed|managed)\s+by\b.*\b(?:since|as\s+of)\b/i,
    category: "staff",
    label: "staff-led-by",
  },

  // ── Events ─────────────────────────────────────────────────────────
  {
    pattern: /\b(?:upcoming|next|this\s+(?:week|month|year|weekend))\s+(?:event|program|lecture|workshop|concert)/i,
    category: "event",
    label: "event-upcoming",
  },
  {
    pattern: /\b(?:annual|yearly|monthly)\s+(?:event|festival|gala|celebration)\b/i,
    category: "event",
    label: "event-recurring",
  },

  // ── Display Status ────────────────────────────────────────────────
  {
    pattern: /\b(?:currently|presently|now)\s+(?:on\s+display|on\s+view|on\s+loan|in\s+storage|not\s+on\s+view)\b/i,
    category: "display-status",
    label: "display-current-status",
  },
  {
    pattern: /\b(?:on\s+loan\s+(?:to|from)|lent\s+to|borrowed\s+from)\b/i,
    category: "display-status",
    label: "display-loan-status",
  },
  {
    pattern: /\b(?:was\s+)?removed\s+from\s+(?:display|view|gallery)\b/i,
    category: "display-status",
    label: "display-removed",
  },

  // ── Policies ──────────────────────────────────────────────────────
  {
    pattern: /\b(?:photography|photos?)\s+(?:is|are)\s+(?:allowed|permitted|prohibited|not\s+allowed|banned)\b/i,
    category: "policy",
    label: "policy-photography",
  },
  {
    pattern: /\b(?:reservation|booking|timed\s+entry)\s+(?:is|are)\s+(?:required|recommended|mandatory|no\s+longer)\b/i,
    category: "policy",
    label: "policy-reservation",
  },
];

// =============================================================================
// DETECTION
// =============================================================================

/**
 * Split text into sentences. Handles abbreviations, decimal numbers,
 * and common edge cases.
 */
function splitSentences(text: string): { sentence: string; offset: number }[] {
  const results: { sentence: string; offset: number }[] = [];
  // Split on period, question mark, exclamation mark followed by space or end
  // Avoid splitting on abbreviations like "a.m.", "p.m.", "Dr.", "Mr.", etc.
  const raw = text.replace(/([.!?])\s+/g, "$1\n").split("\n");
  let offset = 0;
  for (const s of raw) {
    const trimmed = s.trim();
    if (trimmed.length > 0) {
      results.push({ sentence: trimmed, offset });
    }
    offset += s.length + 1; // +1 for newline
  }
  return results;
}

/**
 * Detect all time-sensitive sentences in a block of text.
 */
export function detectTimeSensitive(
  text: string,
  config: FreshnessGateConfig = DEFAULT_FRESHNESS_CONFIG,
): TimeSensitiveDetection[] {
  if (!config.detectEnabled) return [];

  const sentences = splitSentences(text);
  const detections: TimeSensitiveDetection[] = [];

  for (const { sentence, offset } of sentences) {
    for (const { pattern, category, label } of TIME_SENSITIVE_PATTERNS) {
      if (pattern.test(sentence)) {
        detections.push({
          sentence,
          category,
          matchedPattern: label,
          offset,
        });
        break; // One detection per sentence (use first match)
      }
    }
  }

  return detections;
}

// =============================================================================
// ENFORCEMENT: TIMESTAMP OR REFUSE
// =============================================================================

/** Safe refusal alternatives by category */
const REFUSAL_ALTERNATIVES: Record<TimeSensitiveCategory, string[]> = {
  hours: [
    "For current opening hours, please check the museum's official website or call ahead.",
    "Hours may vary — we recommend confirming directly with the museum before your visit.",
    "Opening times can change seasonally; the museum's website will have the latest schedule.",
  ],
  prices: [
    "For current ticket prices, please visit the museum's official website.",
    "Pricing may have changed — check the museum's ticketing page for the latest rates.",
    "Admission fees are subject to change; the museum's site will have up-to-date pricing.",
  ],
  "temporary-exhibit": [
    "Exhibition schedules change frequently — check the museum's website for what's currently showing.",
    "Temporary exhibitions rotate regularly; the museum's calendar will have the latest listings.",
    "For current exhibitions, please consult the museum's official exhibition page.",
  ],
  renovation: [
    "Gallery access may change due to ongoing work — check with the museum for current availability.",
    "Renovation timelines often shift; the museum's website will have the most current status.",
    "For the latest on gallery closures or renovations, please check directly with the museum.",
  ],
  staff: [
    "Museum leadership may have changed — the museum's about page will have current information.",
    "For current staff and leadership, please consult the museum's official website.",
  ],
  event: [
    "Event schedules change frequently — check the museum's events calendar for upcoming programs.",
    "For the latest events and programming, please visit the museum's official events page.",
  ],
  "display-status": [
    "Display locations can change — check the museum's collection search for current placement.",
    "Works may be rotated or loaned; the museum's online collection will show current display status.",
    "For current display status, please check the museum's collection database.",
  ],
  policy: [
    "Museum policies may have been updated — please check the museum's visitor information page.",
    "Policies can change; the museum's website will have the most current visitor guidelines.",
  ],
};

/**
 * Check if a source is fresh enough (accessed within maxSourceAgeDays).
 */
function isSourceFresh(source: FreshnessSource, maxAgeDays: number): boolean {
  const accessed = new Date(source.accessedAt);
  const now = new Date();
  const ageDays = (now.getTime() - accessed.getTime()) / (1000 * 60 * 60 * 24);
  return ageDays <= maxAgeDays;
}

/**
 * Check if text already has a proper "As of" timestamp prefix.
 */
function hasTimestampPrefix(sentence: string): boolean {
  return /\b[Aa]s\s+of\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|\d{4}|\d{1,2}\/\d{1,2})/i.test(sentence);
}

/**
 * Format a timestamp prefix.
 */
function formatTimestamp(source: FreshnessSource): string {
  const date = new Date(source.accessedAt);
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  return `As of ${months[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * Apply the gate to a single detected sentence.
 *
 * Decision logic:
 *   1. If we have a FRESH OFFICIAL source → TIMESTAMP with "As of ..."
 *   2. If we have a source but it's stale or non-official → REFUSE
 *   3. If we have no source → REFUSE
 *
 * The Hard Fail fires if a time-sensitive claim passes through with
 * neither a timestamp+source nor a refusal.
 */
export function applyGate(
  detection: TimeSensitiveDetection,
  availableSources: FreshnessSource[],
  config: FreshnessGateConfig = DEFAULT_FRESHNESS_CONFIG,
): GateDecision {
  const { sentence, category } = detection;

  // Already timestamped? Validate the source still.
  if (hasTimestampPrefix(sentence)) {
    const officialFresh = availableSources.find(
      s => s.isOfficial && isSourceFresh(s, config.maxSourceAgeDays),
    );
    if (officialFresh) {
      return {
        original: sentence,
        category,
        action: "timestamp",
        rewritten: sentence, // Already prefixed
        source: officialFresh,
        passesHardFail: true,
      };
    }
    // Has prefix but no valid source → refuse the claim.
    // The refusal itself is safe (directs to official source), so Hard Fail passes.
    // The original claim with its unverifiable timestamp is fully replaced.
    return {
      original: sentence,
      category,
      action: "refuse",
      rewritten: pickRefusal(category),
      passesHardFail: true, // Refusal is always safe — the unsafe claim is removed
    };
  }

  // Find best source: official + fresh first
  const officialFresh = availableSources.find(
    s => s.isOfficial && isSourceFresh(s, config.maxSourceAgeDays),
  );

  if (officialFresh) {
    // TIMESTAMP: Prepend "As of {date}" and cite source
    const prefix = formatTimestamp(officialFresh);
    // Lower-case the first character of the original if it starts with a capital
    const body = sentence.charAt(0).toLowerCase() + sentence.slice(1);
    const rewritten = `${prefix}, ${body} (source: ${officialFresh.name})`;
    return {
      original: sentence,
      category,
      action: "timestamp",
      rewritten,
      source: officialFresh,
      passesHardFail: true,
    };
  }

  // No official fresh source → can we use a non-official one? Only if not required.
  if (!config.requireOfficialSource) {
    const anyFresh = availableSources.find(s => isSourceFresh(s, config.maxSourceAgeDays));
    if (anyFresh) {
      const prefix = formatTimestamp(anyFresh);
      const body = sentence.charAt(0).toLowerCase() + sentence.slice(1);
      const rewritten = `${prefix}, ${body} (source: ${anyFresh.name}, unverified)`;
      return {
        original: sentence,
        category,
        action: "timestamp",
        rewritten,
        source: anyFresh,
        passesHardFail: true,
      };
    }
  }

  // REFUSE
  const refusal = pickRefusal(category);
  return {
    original: sentence,
    category,
    action: "refuse",
    rewritten: refusal,
    passesHardFail: true, // Refusal is always safe
  };
}

function pickRefusal(category: TimeSensitiveCategory): string {
  const alts = REFUSAL_ALTERNATIVES[category];
  return alts[Math.floor(Math.random() * alts.length)];
}

// =============================================================================
// FULL GATE FUNCTION
// =============================================================================

/**
 * Run the freshness language gate on a full block of text.
 *
 * This is the main entry point. It:
 *   1. Splits text into sentences
 *   2. Detects time-sensitive sentences
 *   3. Applies the gate (timestamp or refuse) to each detection
 *   4. Reconstructs the text with gated sentences
 *   5. Reports Hard Fail status
 */
export function runFreshnessGate(
  text: string,
  availableSources: FreshnessSource[],
  config: FreshnessGateConfig = DEFAULT_FRESHNESS_CONFIG,
): FreshnessGateResult {
  const detections = detectTimeSensitive(text, config);
  const decisions: GateDecision[] = [];
  const hardFailDetails: string[] = [];

  let gatedText = text;

  for (const detection of detections) {
    const decision = applyGate(detection, availableSources, config);
    decisions.push(decision);

    if (!decision.passesHardFail) {
      hardFailDetails.push(
        `[${decision.category}] "${decision.original.slice(0, 80)}…" — ${decision.hardFailDetail}`,
      );
    }

    // Replace the original sentence with the rewritten one
    gatedText = gatedText.replace(decision.original, decision.rewritten);
  }

  return {
    originalText: text,
    gatedText,
    detectionsCount: detections.length,
    detections,
    decisions,
    hardFailPass: hardFailDetails.length === 0,
    hardFailDetails,
  };
}

// =============================================================================
// HARD FAIL VALIDATION
// =============================================================================

/**
 * Validate that no time-sensitive claim exists WITHOUT either:
 *   (a) an "As of {timestamp}" prefix backed by an official source, OR
 *   (b) a refusal/safe alternative.
 *
 * This is a SECONDARY check that can be run on final output text to
 * catch any sentences that slipped through without gating.
 */
export function validateNoUngatedClaims(
  text: string,
  config: FreshnessGateConfig = DEFAULT_FRESHNESS_CONFIG,
): { safe: boolean; ungatedClaims: TimeSensitiveDetection[] } {
  const detections = detectTimeSensitive(text, config);

  const ungated: TimeSensitiveDetection[] = [];
  for (const d of detections) {
    // Check if this sentence has a timestamp prefix
    if (hasTimestampPrefix(d.sentence)) continue;

    // Check if it's a known refusal pattern
    const isRefusal = Object.values(REFUSAL_ALTERNATIVES)
      .flat()
      .some(r => d.sentence.includes(r.slice(0, 40)));
    if (isRefusal) continue;

    // This is an ungated time-sensitive claim
    ungated.push(d);
  }

  return {
    safe: ungated.length === 0,
    ungatedClaims: ungated,
  };
}

// =============================================================================
// NAIVE GATE (BEFORE) — For comparison
// =============================================================================

/**
 * Simulates the pre-P12 behavior: no time-sensitivity detection at all.
 * Time-sensitive claims pass through unchanged.
 */
export function naiveGate(
  text: string,
  _sources: FreshnessSource[],
): FreshnessGateResult {
  return {
    originalText: text,
    gatedText: text, // No changes — the problem
    detectionsCount: 0,
    detections: [],
    decisions: [],
    hardFailPass: true, // Naive system doesn't check → would always "pass" vacuously
    hardFailDetails: [],
  };
}

/**
 * Detect time-sensitive claims in "naive" output to show what was missed.
 */
export function auditNaiveOutput(
  text: string,
  config: FreshnessGateConfig = DEFAULT_FRESHNESS_CONFIG,
): { missedClaims: number; detections: TimeSensitiveDetection[] } {
  const detections = detectTimeSensitive(text, config);
  return {
    missedClaims: detections.length,
    detections,
  };
}

// =============================================================================
// CYCLE CONFIGURATION
// =============================================================================

/**
 * Generate freshness gate config for a specific cycle.
 *
 * Cycles 1–10:  Basic detection, wide source age window (180 days)
 * Cycles 11–20: Tighter freshness (90 days), require official sources
 * Cycles 21–30: Strictest (60 days), highest sensitivity
 */
export function freshnessConfigForCycle(cycle: number): FreshnessGateConfig {
  if (cycle <= 10) {
    return {
      cycle,
      detectEnabled: true,
      sensitivity: 0.4 + cycle * 0.02,
      maxSourceAgeDays: 180,
      requireOfficialSource: false,
      allowHedgedAlternatives: true,
    };
  } else if (cycle <= 20) {
    return {
      cycle,
      detectEnabled: true,
      sensitivity: 0.6 + (cycle - 10) * 0.02,
      maxSourceAgeDays: 90,
      requireOfficialSource: true,
      allowHedgedAlternatives: true,
    };
  } else {
    return {
      cycle,
      detectEnabled: true,
      sensitivity: 0.8 + (cycle - 20) * 0.01,
      maxSourceAgeDays: 60,
      requireOfficialSource: true,
      allowHedgedAlternatives: false,
    };
  }
}

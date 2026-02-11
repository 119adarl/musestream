/**
 * =============================================================================
 * TRANSITION ENGINE — Deterministic, arc-aware transition layer
 * =============================================================================
 *
 * Agent P2: Transition Smoothness Engine
 *
 * Replaces the naive phase-pair random transitions with a deterministic
 * template system keyed by a three-dimensional key:
 *
 *   (arcPhase, mediumShift, themeShift)
 *
 * Every transition has three non-factual components:
 *   1. BACKWARD — references what the visitor just experienced (emotional,
 *      never inventing facts about the exhibit)
 *   2. BRIDGE — connects the two stops through feeling, contrast, or rhythm
 *   3. FORWARD — sets expectation for the next stop (arc-aware anticipation)
 *
 * HARD RULE: NO transition may imply new facts about any exhibit.
 * Templates use only emotional, experiential, and structural language.
 * =============================================================================
 */

import type { ExhibitData, PlannedStop, TourTheme, NarrativePhase } from "./planner-types";

// =============================================================================
// TYPES
// =============================================================================

/** Whether the medium changes between two adjacent stops */
export type MediumShift = "same-medium" | "different-medium";

/** Whether the thematic thread changes between two adjacent stops */
export type ThemeShift = "same-theme" | "different-theme";

/**
 * The composite key that uniquely identifies a transition template bucket.
 * Format: `{prevPhase}->{currPhase}:{mediumShift}:{themeShift}`
 */
export type TransitionKey = string;

/**
 * A structured transition between two stops.
 * None of these components may introduce new facts.
 */
export interface StructuredTransition {
  /** References the prior stop — emotional/experiential, never factual */
  backward: string;
  /** Connects the two stops — contrast, rhythm, or continuity */
  bridge: string;
  /** Sets expectation for what's ahead — arc-phase-aware anticipation */
  forward: string;
  /** The complete spoken transition (backward + bridge + forward) */
  spoken: string;
  /** The template key used to produce this transition */
  key: TransitionKey;
  /** Arc phase of the destination stop */
  phase: NarrativePhase;
}

/**
 * Transition quality score (0–1 per dimension, composite overall).
 */
export interface TransitionScore {
  /** Does it reference the prior stop? */
  backwardReference: number;
  /** Does it set up the next stop? */
  forwardSetup: number;
  /** Is it arc-phase-aware? */
  phaseAlignment: number;
  /** How specific vs generic is it? */
  specificity: number;
  /** Does it avoid implying new facts? (1 = safe, 0 = violates) */
  factSafety: number;
  /** Composite score */
  composite: number;
}

/**
 * Result of scoring all transitions in a tour.
 */
export interface TransitionAnalysis {
  scores: TransitionScore[];
  weakestIndex: number;
  weakestScore: number;
  averageScore: number;
  factViolations: number;
}

/**
 * Configuration for the transition optimizer across cycles.
 */
export interface TransitionConfig {
  /** Current optimization cycle (1–30) */
  cycle: number;
  /** Minimum composite score threshold — transitions below are replaced */
  minCompositeScore: number;
  /** Weight for backward reference in composite */
  wBackward: number;
  /** Weight for forward setup in composite */
  wForward: number;
  /** Weight for phase alignment in composite */
  wPhase: number;
  /** Weight for specificity in composite */
  wSpecificity: number;
  /** Penalty multiplier for repeated templates within a tour */
  repetitionPenalty: number;
}

/**
 * Result from a single optimization cycle.
 */
export interface CycleResult {
  cycleNumber: number;
  museumId: string;
  museumName: string;
  transitionCount: number;
  weakestIndex: number;
  weakestScoreBefore: number;
  weakestScoreAfter: number;
  averageScoreBefore: number;
  averageScoreAfter: number;
  factViolations: number;
  replacements: number;
  /** Before/after transcript snippet for the weakest transition */
  beforeSnippet: string;
  afterSnippet: string;
}

// =============================================================================
// DEFAULT CONFIGURATION
// =============================================================================

export const DEFAULT_TRANSITION_CONFIG: TransitionConfig = {
  cycle: 1,
  minCompositeScore: 0.40,
  wBackward: 0.25,
  wForward: 0.25,
  wPhase: 0.25,
  wSpecificity: 0.25,
  repetitionPenalty: 0.15,
};

// =============================================================================
// FACT-SAFETY DETECTION
// =============================================================================

/**
 * Phrases that indicate a transition is implying new facts.
 * If any of these patterns appear, the transition fails the Hard Fail check.
 */
const FACT_IMPLYING_PATTERNS: RegExp[] = [
  /\bwas born\b/i,
  /\bwas painted\b/i,
  /\bwas created\b/i,
  /\bwas commissioned\b/i,
  /\bwas built\b/i,
  /\bdied in\b/i,
  /\blived in\b/i,
  /\bworked for\b/i,
  /\bstudied under\b/i,
  /\binvented\b/i,
  /\bdiscovered\b/i,
  /\bin \d{4}\b/,                         // "in 1503" — date claims
  /\bthe first\s+(person|artist|painter|sculptor)\b/i,
  /\bscientific(?:ally)?\s+proven\b/i,
  /\bhistorians?\s+(?:say|believe|confirm|agree)\b/i,
  /\baccording to\b/i,
  /\bresearch\s+shows\b/i,
  /\bthe artist\s+(?:intended|meant|wanted to show)\b/i,
  /\bthis (?:painting|sculpture|piece) (?:depicts|shows|represents|illustrates)\b/i,
  /\bfamous for\b/i,
  /\bknown as\b/i,
  /\bcalled ".*"/i,
];

/**
 * Check whether a transition text implies new facts.
 * Returns true if the text is fact-safe (no violations).
 */
export function isFactSafe(text: string): boolean {
  for (const pattern of FACT_IMPLYING_PATTERNS) {
    if (pattern.test(text)) return false;
  }
  return true;
}

/**
 * Identify which fact-implying patterns are violated.
 */
export function findFactViolations(text: string): string[] {
  const violations: string[] = [];
  for (const pattern of FACT_IMPLYING_PATTERNS) {
    if (pattern.test(text)) {
      violations.push(pattern.source);
    }
  }
  return violations;
}

// =============================================================================
// TRANSITION KEY CONSTRUCTION
// =============================================================================

/**
 * Detect whether the medium changes between two exhibits.
 */
export function detectMediumShift(prev: ExhibitData, curr: ExhibitData): MediumShift {
  const prevMedium = (prev.medium || "").toLowerCase().trim();
  const currMedium = (curr.medium || "").toLowerCase().trim();

  if (!prevMedium || !currMedium) return "different-medium"; // unknown = treat as shift
  if (prevMedium === currMedium) return "same-medium";

  // Fuzzy match: if they share a root word (e.g. "oil on canvas" / "oil painting")
  const prevWords = new Set(prevMedium.split(/\s+/));
  const currWords = new Set(currMedium.split(/\s+/));
  let overlap = 0;
  for (const w of prevWords) {
    if (currWords.has(w)) overlap++;
  }
  if (overlap > 0 && overlap >= Math.min(prevWords.size, currWords.size) * 0.5) {
    return "same-medium";
  }
  return "different-medium";
}

/**
 * Detect whether the theme thread changes between two stops.
 * Uses keyword overlap from the theme's keyword list.
 */
export function detectThemeShift(
  prev: ExhibitData,
  curr: ExhibitData,
  theme: TourTheme,
): ThemeShift {
  const prevText = buildSearchableText(prev);
  const currText = buildSearchableText(curr);

  // Count how many theme keywords each stop matches
  let prevHits = 0;
  let currHits = 0;
  const sharedKeywords: string[] = [];

  for (const kw of theme.keywords) {
    const kwLower = kw.toLowerCase();
    const prevMatch = prevText.includes(kwLower);
    const currMatch = currText.includes(kwLower);
    if (prevMatch) prevHits++;
    if (currMatch) currHits++;
    if (prevMatch && currMatch) sharedKeywords.push(kw);
  }

  // Same theme = they share at least 1 keyword, or both match ≥2 from the pool
  if (sharedKeywords.length > 0) return "same-theme";
  if (prevHits >= 2 && currHits >= 2) return "same-theme";
  return "different-theme";
}

function buildSearchableText(exhibit: ExhibitData): string {
  return [
    exhibit.title,
    exhibit.description,
    exhibit.significance,
    exhibit.culture,
    exhibit.period,
    exhibit.medium,
    exhibit.department,
  ].filter(Boolean).join(" ").toLowerCase();
}

/**
 * Build the transition key from phase pair, medium shift, and theme shift.
 */
export function buildTransitionKey(
  prevPhase: NarrativePhase,
  currPhase: NarrativePhase,
  mediumShift: MediumShift,
  themeShift: ThemeShift,
): TransitionKey {
  return `${prevPhase}->${currPhase}:${mediumShift}:${themeShift}`;
}

// =============================================================================
// DETERMINISTIC TRANSITION TEMPLATES
// =============================================================================

/**
 * Template entry: backward + bridge + forward, keyed by transition key.
 *
 * CRITICAL: Every template must be NON-FACTUAL.
 * - backward: references what was experienced emotionally, never what the exhibit depicts
 * - bridge: connects through feeling, contrast, rhythm, or continuity
 * - forward: builds anticipation using arc language, never reveals exhibit content
 */
interface TransitionTemplate {
  backward: string;
  bridge: string;
  forward: string;
}

/**
 * Master template bank. Each key maps to an array of templates.
 * The optimizer picks deterministically by (stop index * seed) % pool.length.
 *
 * Keys follow the pattern: `prevPhase->currPhase:mediumShift:themeShift`
 * We also define partial/wildcard keys for fallback matching.
 */
const TEMPLATE_BANK: Record<string, TransitionTemplate[]> = {
  // ── ORIENTATION → RISING ──────────────────────────────────────────────

  "orientation->rising:same-medium:same-theme": [
    {
      backward: "That first encounter was a door opening.",
      bridge: "The same thread continues, but the weave is getting tighter.",
      forward: "What's ahead takes that feeling and turns up the intensity.",
    },
    {
      backward: "What you just felt was the ground shifting under you.",
      bridge: "The same material, the same world — but the stakes just changed.",
      forward: "Hold onto that feeling. The next piece earns it.",
    },
  ],

  "orientation->rising:same-medium:different-theme": [
    {
      backward: "That was our starting note.",
      bridge: "Now the melody changes — same instrument, different song.",
      forward: "What's next will surprise you. It's a shift you won't expect.",
    },
    {
      backward: "We began with something familiar.",
      bridge: "The medium hasn't changed, but the conversation has.",
      forward: "What's coming asks a completely different question.",
    },
  ],

  "orientation->rising:different-medium:same-theme": [
    {
      backward: "That first moment set the tone.",
      bridge: "Now the same idea speaks through different hands, different materials.",
      forward: "The story deepens from here — and the material itself becomes part of the argument.",
    },
    {
      backward: "You felt something just now — hold that.",
      bridge: "What's ahead carries the same emotional weight, but in a completely different form.",
      forward: "Let the contrast sharpen what you noticed before.",
    },
  ],

  "orientation->rising:different-medium:different-theme": [
    {
      backward: "That was your invitation into this place.",
      bridge: "Now we leave familiar ground entirely.",
      forward: "What's ahead is a different world — different materials, different questions, a different kind of looking.",
    },
    {
      backward: "Think of that first piece as a handshake.",
      bridge: "What follows is the actual conversation — and it might challenge you.",
      forward: "Let go of what you expected. This next moment asks for fresh eyes.",
    },
  ],

  // ── RISING → RISING ────────────────────────────────────────────────────

  "rising->rising:same-medium:same-theme": [
    {
      backward: "The tension is building.",
      bridge: "Each step in this thread winds tighter than the last.",
      forward: "Stay with it. The next moment adds another layer to what you're already feeling.",
    },
    {
      backward: "That feeling hasn't let go of you yet.",
      bridge: "And it shouldn't — because the same energy carries forward here.",
      forward: "What's next won't resolve it. It will deepen it.",
    },
    {
      backward: "Another piece of the same puzzle.",
      bridge: "The picture is forming, one impression at a time.",
      forward: "The next one will shift something — you'll feel it click.",
    },
  ],

  "rising->rising:same-medium:different-theme": [
    {
      backward: "Let that settle for a moment.",
      bridge: "Now the mood pivots — same kind of making, but a different emotional register.",
      forward: "What's coming will feel like opening a window in a different room.",
    },
    {
      backward: "There's a charge in the air from what we just saw.",
      bridge: "What's next uses the same language but says something new.",
      forward: "Notice how your attention shifts even before you see it.",
    },
  ],

  "rising->rising:different-medium:same-theme": [
    {
      backward: "That left a mark.",
      bridge: "Now the same question appears in a completely different form.",
      forward: "See how the idea survives the change in material — that's what makes it powerful.",
    },
    {
      backward: "Hold that impression.",
      bridge: "What you're about to see carries the same emotional DNA, just in different skin.",
      forward: "The contrast will make both moments sharper.",
    },
  ],

  "rising->rising:different-medium:different-theme": [
    {
      backward: "Take a breath after that.",
      bridge: "Now everything shifts — the material, the mood, the question.",
      forward: "What's ahead is a deliberate counterpoint. Let it land fresh.",
    },
    {
      backward: "That was one conversation.",
      bridge: "This next moment starts a new one entirely.",
      forward: "The change is the point. Pay attention to what your eyes do differently.",
    },
  ],

  // ── RISING → CLIMAX ───────────────────────────────────────────────────

  "rising->climax:same-medium:same-theme": [
    {
      backward: "Everything you've been absorbing was leading somewhere.",
      bridge: "The thread we've been following reaches its tightest point now.",
      forward: "This is the moment the whole story was building toward. Give it your full attention.",
    },
    {
      backward: "All of that — every impression — was preparation.",
      bridge: "The same thread, the same craft, but now at its most concentrated.",
      forward: "What's ahead is the peak. You'll know it when you see it.",
    },
  ],

  "rising->climax:same-medium:different-theme": [
    {
      backward: "That chapter is closing.",
      bridge: "The same hands, but a completely different statement.",
      forward: "What's ahead is why we came. It changes the meaning of everything before it.",
    },
    {
      backward: "Feel the shift.",
      bridge: "The medium is familiar, but the weight of what's coming is not.",
      forward: "This is the turning point. Everything after this is different.",
    },
  ],

  "rising->climax:different-medium:same-theme": [
    {
      backward: "We've been circling this idea from different angles.",
      bridge: "Now it arrives in a form you haven't seen yet — and it's the form that matters.",
      forward: "This is the emotional center of everything we've experienced. Let it work on you.",
    },
    {
      backward: "That feeling has been growing, stop by stop.",
      bridge: "Now it crystallizes in something entirely different.",
      forward: "The peak is here. You've earned it.",
    },
  ],

  "rising->climax:different-medium:different-theme": [
    {
      backward: "Something fundamental is about to shift.",
      bridge: "New material, new territory — this is where the tour changes register entirely.",
      forward: "What's ahead is the most important thing we'll see today. Everything else orbits around it.",
    },
    {
      backward: "Let go of what came before for a moment.",
      bridge: "The turn is here — a different world, a different gravity.",
      forward: "This is the heart of the story. Stand here and let it speak.",
    },
  ],

  // ── CLIMAX → REFLECTION ───────────────────────────────────────────────

  "climax->reflection:same-medium:same-theme": [
    {
      backward: "That was the summit.",
      bridge: "Now the descent — not less meaningful, just quieter.",
      forward: "What comes next isn't about intensity. It's about understanding what you just felt.",
    },
    {
      backward: "Breathe. That was a lot.",
      bridge: "The thread continues, but the pressure eases.",
      forward: "What's ahead lets you sit with everything that came before.",
    },
  ],

  "climax->reflection:same-medium:different-theme": [
    {
      backward: "After that intensity, something needs to give.",
      bridge: "The same craft, but a quieter voice now.",
      forward: "This is where meaning settles. The drama is behind us — what remains is the truth.",
    },
    {
      backward: "That peak will stay with you.",
      bridge: "Now let the energy change — from force to stillness.",
      forward: "What's next is gentler. It asks different things of you.",
    },
  ],

  "climax->reflection:different-medium:same-theme": [
    {
      backward: "That moment just changed the tour.",
      bridge: "Now the same idea returns in a softer form.",
      forward: "What you're about to see is a coda — the echo that gives the climax meaning.",
    },
    {
      backward: "The peak hit hard.",
      bridge: "Now it resolves into something you can hold more gently.",
      forward: "This is where the story finds its resting note.",
    },
  ],

  "climax->reflection:different-medium:different-theme": [
    {
      backward: "After that, everything feels different.",
      bridge: "New material, new mood — the tour is finding its way back to ground level.",
      forward: "What's ahead isn't a footnote. It's the meaning underneath the drama.",
    },
    {
      backward: "Let the intensity fade naturally.",
      bridge: "A completely different texture now — that's intentional.",
      forward: "This final stretch connects what you felt to what you'll carry home.",
    },
  ],

  // ── REFLECTION → REFLECTION ───────────────────────────────────────────

  "reflection->reflection:same-medium:same-theme": [
    {
      backward: "That quiet moment spoke volumes.",
      bridge: "And there's one more thought in the same language.",
      forward: "This last thread ties together everything you've been feeling.",
    },
    {
      backward: "The tour is winding down, and that's exactly right.",
      bridge: "One more beat in the same key.",
      forward: "What's ahead is the final note. Let it resonate.",
    },
  ],

  "reflection->reflection:same-medium:different-theme": [
    {
      backward: "That was one way to close the circle.",
      bridge: "Now a different thought — same material, different meaning.",
      forward: "Before we finish, this one asks you to look at everything from one more angle.",
    },
  ],

  "reflection->reflection:different-medium:same-theme": [
    {
      backward: "That reflection still lingers.",
      bridge: "And the same question appears one last time, in a completely different form.",
      forward: "See how the idea persists, no matter the material. That's what makes it true.",
    },
  ],

  "reflection->reflection:different-medium:different-theme": [
    {
      backward: "One more breath before we go.",
      bridge: "Something entirely new here — a last surprise.",
      forward: "This final moment stands on its own. Let it find you where you are.",
    },
  ],

  // ── CLIMAX → CLIMAX (back-to-back peaks — rare but possible) ──────

  "climax->climax:same-medium:same-theme": [
    {
      backward: "You thought that was the peak.",
      bridge: "It was — and now the summit splits in two.",
      forward: "Give this the same weight. It deserves it.",
    },
  ],

  "climax->climax:different-medium:different-theme": [
    {
      backward: "That was overwhelming. And we're not done.",
      bridge: "A completely different kind of impact now.",
      forward: "Two peaks, two truths. They don't compete — they co-exist.",
    },
  ],

  // ── ORIENTATION → CLIMAX (very short tours) ───────────────────────

  "orientation->climax:same-medium:same-theme": [
    {
      backward: "That was just the preamble.",
      bridge: "No build-up needed — the main event is here.",
      forward: "This is what we came for. Everything in this room leads to this moment.",
    },
  ],

  "orientation->climax:different-medium:different-theme": [
    {
      backward: "We started with a question.",
      bridge: "And the answer is standing right in front of you.",
      forward: "No slow build — just the heart of the matter.",
    },
  ],

  // ── ORIENTATION → REFLECTION (2-stop tours) ───────────────────────

  "orientation->reflection:same-medium:same-theme": [
    {
      backward: "That opening set the stage.",
      bridge: "And now, the meaning.",
      forward: "This is where we find out why we started.",
    },
  ],

  "orientation->reflection:different-medium:different-theme": [
    {
      backward: "That was the beginning.",
      bridge: "And this is the end — but the end is where the meaning lives.",
      forward: "Let this last moment reframe everything you just saw.",
    },
  ],

  // ── RISING → REFLECTION (skipping climax — some tour shapes) ──────

  "rising->reflection:same-medium:same-theme": [
    {
      backward: "The tension was building.",
      bridge: "And now, rather than a peak, we find resolution.",
      forward: "Sometimes the deepest moments arrive quietly.",
    },
  ],

  "rising->reflection:different-medium:different-theme": [
    {
      backward: "We were climbing.",
      bridge: "Now the path levels out into something calmer.",
      forward: "What's ahead wraps the story rather than escalates it.",
    },
  ],
};

/**
 * Fallback templates when no exact key matches.
 * Keyed by partial patterns (phase pair only).
 */
const PHASE_FALLBACKS: Record<string, TransitionTemplate[]> = {
  "orientation->rising": [
    {
      backward: "That was our beginning.",
      bridge: "Now the real story starts.",
      forward: "What's ahead will challenge what you just saw.",
    },
  ],
  "rising->rising": [
    {
      backward: "The momentum carries us forward.",
      bridge: "Another layer, another angle.",
      forward: "Stay curious — this keeps building.",
    },
  ],
  "rising->climax": [
    {
      backward: "Everything so far was preparation.",
      bridge: "Now we arrive.",
      forward: "This is the moment the tour pivots around.",
    },
  ],
  "climax->reflection": [
    {
      backward: "That changed something.",
      bridge: "Now we process what it meant.",
      forward: "What's ahead is about understanding, not intensity.",
    },
  ],
  "reflection->reflection": [
    {
      backward: "Still settling.",
      bridge: "One more thought before we go.",
      forward: "This final piece rounds the story.",
    },
  ],
};

/**
 * Universal fallback — used only when nothing else matches.
 */
const UNIVERSAL_FALLBACK: TransitionTemplate = {
  backward: "Let that moment breathe.",
  bridge: "Now something shifts.",
  forward: "What's next asks for a different kind of attention.",
};

// =============================================================================
// TEMPLATE SELECTION
// =============================================================================

/**
 * Deterministically select a template from the bank.
 * Uses stop index and cycle number as a seed (no randomness).
 */
export function selectTemplate(
  key: TransitionKey,
  prevPhase: NarrativePhase,
  currPhase: NarrativePhase,
  stopIndex: number,
  cycle: number,
): TransitionTemplate {
  // 1. Try exact key
  const exact = TEMPLATE_BANK[key];
  if (exact && exact.length > 0) {
    return exact[deterministicIndex(exact.length, stopIndex, cycle)];
  }

  // 2. Try wildcard keys (phase pair + any medium + any theme combos)
  const phasePair = `${prevPhase}->${currPhase}`;
  for (const [k, v] of Object.entries(TEMPLATE_BANK)) {
    if (k.startsWith(phasePair) && v.length > 0) {
      return v[deterministicIndex(v.length, stopIndex, cycle)];
    }
  }

  // 3. Try phase-pair fallback
  const fallback = PHASE_FALLBACKS[phasePair];
  if (fallback && fallback.length > 0) {
    return fallback[deterministicIndex(fallback.length, stopIndex, cycle)];
  }

  // 4. Universal fallback
  return UNIVERSAL_FALLBACK;
}

function deterministicIndex(poolSize: number, stopIndex: number, cycle: number): number {
  // Simple hash: vary by both stop position and cycle for fresh picks
  return Math.abs((stopIndex * 17 + cycle * 31 + 7) % poolSize);
}

// =============================================================================
// TRANSITION GENERATION
// =============================================================================

/**
 * Generate a structured transition between two adjacent stops.
 *
 * @param prevStop  The stop the visitor is leaving
 * @param currStop  The stop the visitor is approaching
 * @param theme     The tour's theme (for theme-shift detection)
 * @param cycle     Current optimization cycle (affects template variety)
 * @returns         A structured, fact-safe transition
 */
export function generateStructuredTransition(
  prevStop: PlannedStop,
  currStop: PlannedStop,
  theme: TourTheme,
  cycle: number = 1,
): StructuredTransition {
  const mediumShift = detectMediumShift(prevStop.exhibit, currStop.exhibit);
  const themeShift = detectThemeShift(prevStop.exhibit, currStop.exhibit, theme);
  const key = buildTransitionKey(prevStop.phase, currStop.phase, mediumShift, themeShift);

  const template = selectTemplate(key, prevStop.phase, currStop.phase, currStop.order, cycle);

  const spoken = `${template.backward} ${template.bridge} ${template.forward}`;

  return {
    backward: template.backward,
    bridge: template.bridge,
    forward: template.forward,
    spoken,
    key,
    phase: currStop.phase,
  };
}

// =============================================================================
// TRANSITION SCORING — Weakest-transition detection
// =============================================================================

/**
 * Score a single transition on 5 dimensions.
 */
export function scoreTransition(
  transition: StructuredTransition | string | undefined,
  prevStop: PlannedStop | null,
  currStop: PlannedStop,
  _config: TransitionConfig = DEFAULT_TRANSITION_CONFIG,
): TransitionScore {
  // Handle missing or string-only transitions (legacy format)
  if (!transition) {
    return {
      backwardReference: 0,
      forwardSetup: 0,
      phaseAlignment: 0,
      specificity: 0,
      factSafety: 1, // no text = no violations
      composite: 0,
    };
  }

  const text = typeof transition === "string" ? transition : transition.spoken;
  const config = _config;

  // ── Backward reference score ────────────────────────────────────────
  let backwardReference = 0;
  const backwardPatterns = [
    /\bjust\b.*\b(saw|felt|experienced|encountered|witnessed)\b/i,
    /\bthat\b.*\b(moment|feeling|impression|encounter|intensity|charge|conversation)\b/i,
    /\bwhat you\b.*\b(felt|noticed|saw|heard)\b/i,
    /\blet that\b/i,
    /\bhold\b.*\b(that|onto)\b/i,
    /\bbreathe?\b/i,
    /\bafter that\b/i,
    /\bthat was\b/i,
    /\bthat left\b/i,
    /\bstill\b.*\b(settle|linger|echo)\b/i,
    /\bfirst\b.*\b(encounter|moment|impression)\b/i,
    /\bthe (?:tension|momentum|energy|peak|summit|chapter)\b/i,
    /\beverything\b.*\b(?:so far|you've been)\b/i,
    /\bthat\b.*\b(peak|climax|intensity|summit|chapter|conversation|puzzle)\b/i,
  ];
  for (const p of backwardPatterns) {
    if (p.test(text)) {
      backwardReference += 0.25;
    }
  }
  backwardReference = Math.min(1, backwardReference);

  // ── Forward setup score ─────────────────────────────────────────────
  let forwardSetup = 0;
  const forwardPatterns = [
    /\bwhat's (?:ahead|coming|next|waiting)\b/i,
    /\bwhat (?:comes|follows)\b/i,
    /\byou'll\b/i,
    /\byou're about to\b/i,
    /\bwhat you're about to\b/i,
    /\bstay with\b/i,
    /\blet (?:it|this)\b.*\b(?:land|find|resonate)\b/i,
    /\bgive\b.*\b(?:full|your)\b.*\battention\b/i,
    /\bthe (?:next|final|last)\b/i,
    /\bhold\b.*\b(that|onto)\b/i,
    /\bnotice\b/i,
    /\bpay attention\b/i,
    /\bthis is (?:the|where|why)\b/i,
  ];
  for (const p of forwardPatterns) {
    if (p.test(text)) {
      forwardSetup += 0.25;
    }
  }
  forwardSetup = Math.min(1, forwardSetup);

  // ── Phase alignment score ───────────────────────────────────────────
  let phaseAlignment = 0.5; // base

  const phaseSignals: Record<NarrativePhase, RegExp[]> = {
    orientation: [/\bbegin|start|opening|invitation|door\b/i, /\bfirst\b/i],
    rising: [/\bbuilding|deepen|tension|tighter|growing|layer|momentum\b/i, /\bstay curious\b/i],
    climax: [/\bpeak|summit|heart|center|pivot|moment|most important\b/i, /\beverything.*building\b/i],
    reflection: [/\bsettle|quiet|understand|carry|meaning|gentle|resolution\b/i, /\bwinding down\b/i],
  };

  const signals = phaseSignals[currStop.phase] || [];
  for (const s of signals) {
    if (s.test(text)) {
      phaseAlignment += 0.25;
    }
  }
  phaseAlignment = Math.min(1, phaseAlignment);

  // ── Specificity score ───────────────────────────────────────────────
  // Generic filler vs specific emotional language
  let specificity = 0.3; // base
  const specificPatterns = [
    /\b(material|form|craft|weight|surface|texture|light)\b/i,
    /\b(feeling|emotion|tension|intensity|charge|gravity|register)\b/i,
    /\b(shift|pivot|turn|contrast|counterpoint|echo|coda)\b/i,
    /\b(silence|stillness|breath|space|room)\b/i,
    /\b(ground|summit|descent|climb|arc)\b/i,
    /\b(thread|weave|layer|skin|DNA)\b/i,
  ];
  for (const p of specificPatterns) {
    if (p.test(text)) {
      specificity += 0.12;
    }
  }
  // Penalty for very short or very generic text
  if (text.length < 40) specificity -= 0.2;
  if (/^(And now|Moving on|Let's continue|Next up)/i.test(text)) specificity -= 0.3;
  specificity = Math.max(0, Math.min(1, specificity));

  // ── Fact safety score ───────────────────────────────────────────────
  const factSafety = isFactSafe(text) ? 1 : 0;

  // ── Composite ───────────────────────────────────────────────────────
  const composite = factSafety === 0
    ? 0 // Hard fail — any fact violation zeroes the score
    : (
      config.wBackward * backwardReference +
      config.wForward * forwardSetup +
      config.wPhase * phaseAlignment +
      config.wSpecificity * specificity
    );

  return {
    backwardReference,
    forwardSetup,
    phaseAlignment,
    specificity,
    factSafety,
    composite,
  };
}

// =============================================================================
// TOUR-WIDE TRANSITION ANALYSIS
// =============================================================================

/**
 * Analyze all transitions in a tour, find the weakest one.
 */
export function analyzeTransitions(
  stops: PlannedStop[],
  config: TransitionConfig = DEFAULT_TRANSITION_CONFIG,
): TransitionAnalysis {
  const scores: TransitionScore[] = [];
  let weakestIndex = -1;
  let weakestScore = Infinity;
  let factViolations = 0;

  for (let i = 0; i < stops.length; i++) {
    const prevStop = i > 0 ? stops[i - 1] : null;
    const transition = stops[i].transitionFromPrevious;

    const score = scoreTransition(
      transition,
      prevStop,
      stops[i],
      config,
    );

    scores.push(score);

    if (!score.factSafety) factViolations++;

    // First stop has no meaningful transition; skip it for "weakest"
    if (i > 0 && score.composite < weakestScore) {
      weakestScore = score.composite;
      weakestIndex = i;
    }
  }

  const transitionScores = scores.slice(1); // exclude first stop
  const averageScore = transitionScores.length > 0
    ? transitionScores.reduce((sum, s) => sum + s.composite, 0) / transitionScores.length
    : 0;

  return {
    scores,
    weakestIndex: Math.max(1, weakestIndex),
    weakestScore: weakestScore === Infinity ? 0 : weakestScore,
    averageScore,
    factViolations,
  };
}

// =============================================================================
// TRANSITION OPTIMIZER — Replace weak transitions with better templates
// =============================================================================

/**
 * Replace all transitions below the threshold with structured transitions.
 * Returns the number of replacements made.
 */
export function optimizeTransitions(
  stops: PlannedStop[],
  theme: TourTheme,
  config: TransitionConfig = DEFAULT_TRANSITION_CONFIG,
): {
  replacements: number;
  beforeSnippets: Map<number, string>;
  afterSnippets: Map<number, string>;
} {
  const beforeSnippets = new Map<number, string>();
  const afterSnippets = new Map<number, string>();
  let replacements = 0;

  // Track used templates to apply repetition penalty
  const usedKeys = new Set<string>();

  for (let i = 1; i < stops.length; i++) {
    const prevStop = stops[i - 1];
    const currStop = stops[i];

    // Score existing transition
    const existingScore = scoreTransition(
      currStop.transitionFromPrevious,
      prevStop,
      currStop,
      config,
    );

    const needsReplacement =
      existingScore.composite < config.minCompositeScore ||
      existingScore.factSafety === 0;

    if (needsReplacement) {
      // Save the "before" snippet
      beforeSnippets.set(i, currStop.transitionFromPrevious || "(no transition)");

      // Generate a new structured transition
      const structured = generateStructuredTransition(prevStop, currStop, theme, config.cycle);

      // Check for repetition
      let finalSpoken = structured.spoken;
      if (usedKeys.has(structured.key)) {
        // Try an alternative cycle offset to get a different template
        const alt = generateStructuredTransition(prevStop, currStop, theme, config.cycle + i * 3);
        finalSpoken = alt.spoken;
      }

      // Apply the replacement
      currStop.transitionFromPrevious = finalSpoken;

      // Also update transitionToNext on the previous stop
      prevStop.transitionToNext = structured.forward;

      afterSnippets.set(i, finalSpoken);
      usedKeys.add(structured.key);
      replacements++;
    }
  }

  return { replacements, beforeSnippets, afterSnippets };
}

// =============================================================================
// CYCLE CONFIGURATION — Progressive improvement across 30 cycles
// =============================================================================

/**
 * Generate configuration for a specific cycle (1–30).
 *
 * Strategy:
 *   Cycles 1–10:  Establish baselines, moderate thresholds
 *   Cycles 11–20: Tighten specificity weight, raise minimum score
 *   Cycles 21–30: Maximum quality, strong repetition penalties
 */
export function configForCycle(
  cycle: number,
  prevAverageScore?: number,
): TransitionConfig {
  const base = { ...DEFAULT_TRANSITION_CONFIG, cycle };

  if (cycle <= 10) {
    // Phase 1: baseline establishment
    base.minCompositeScore = 0.35 + (cycle / 10) * 0.10; // 0.35 → 0.45
    base.wSpecificity = 0.20 + (cycle / 10) * 0.05;      // 0.20 → 0.25
    base.repetitionPenalty = 0.10;
  } else if (cycle <= 20) {
    // Phase 2: quality tightening
    base.minCompositeScore = 0.45 + ((cycle - 10) / 10) * 0.15; // 0.45 → 0.60
    base.wSpecificity = 0.25 + ((cycle - 10) / 10) * 0.05;      // 0.25 → 0.30
    base.wPhase = 0.25 + ((cycle - 10) / 10) * 0.05;            // 0.25 → 0.30
    base.repetitionPenalty = 0.15;
    // Rebalance weights (total should be ~1)
    base.wBackward = 0.20;
    base.wForward = 0.20;
  } else {
    // Phase 3: maximum quality
    base.minCompositeScore = 0.60 + ((cycle - 20) / 10) * 0.10; // 0.60 → 0.70
    base.wSpecificity = 0.30;
    base.wPhase = 0.30;
    base.wBackward = 0.20;
    base.wForward = 0.20;
    base.repetitionPenalty = 0.20;
  }

  // Adaptive: if previous average was already high, push the floor up
  if (prevAverageScore && prevAverageScore > 0.7) {
    base.minCompositeScore = Math.max(base.minCompositeScore, prevAverageScore - 0.05);
  }

  return base;
}

// =============================================================================
// TRANSCRIPT SNIPPET GENERATION
// =============================================================================

/**
 * Format a before/after transcript snippet for a transition point.
 */
export function formatTranscriptSnippet(
  prevStop: PlannedStop,
  currStop: PlannedStop,
  transitionText: string,
  label: "BEFORE" | "AFTER",
): string {
  const prevTitle = prevStop.exhibit.title;
  const currTitle = currStop.exhibit.title;
  const prevPhase = prevStop.phase.toUpperCase();
  const currPhase = currStop.phase.toUpperCase();

  return [
    `[${label}] Stop ${prevStop.order} → Stop ${currStop.order}`,
    `  Phase: ${prevPhase} → ${currPhase}`,
    `  From: "${prevTitle}"`,
    `  To:   "${currTitle}"`,
    `  Transition:`,
    `    "${transitionText}"`,
  ].join("\n");
}

/**
 * Summarize transition analysis for reporting.
 */
export function summarizeAnalysis(analysis: TransitionAnalysis): string {
  const lines: string[] = [
    `Transitions analyzed: ${analysis.scores.length - 1}`, // exclude first stop
    `Average score: ${analysis.averageScore.toFixed(3)}`,
    `Weakest transition: stop ${analysis.weakestIndex} (score: ${analysis.weakestScore.toFixed(3)})`,
    `Fact violations: ${analysis.factViolations}`,
  ];
  return lines.join("\n");
}

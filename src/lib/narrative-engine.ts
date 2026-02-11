/**
 * =============================================================================
 * NARRATIVE ENGINE — Structures tours as stories, not fact lists
 * =============================================================================
 *
 * Every tour is driven by a CENTRAL NARRATIVE QUESTION that the stops
 * collectively explore.  Each stop must contain four explicit NARRATIVE BEATS:
 *
 *   1. HOOK       — a compelling question, tension, or scene-setter
 *   2. CONFLICT   — a twist, contradiction, or surprise that deepens inquiry
 *   3. CONNECTION — how this stop advances the central narrative question
 *   4. REFLECTION — a closing thought that lands the meaning before moving on
 *
 * The engine scores NARRATIVE CONTINUITY across all stops.  Tours that merely
 * list facts without weaving a coherent story are REJECTED.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * DESIGN RULE:  The narrative question is NOT answered at any single stop.
 * Instead, each stop reveals one facet.  The answer only emerges across the
 * full arc — orientation → rising → climax → reflection.
 * ─────────────────────────────────────────────────────────────────────────────
 */

// =============================================================================
// TYPES
// =============================================================================

/**
 * The emotional arc structure for the tour — introduced in the opening.
 */
export interface EmotionalArc {
  /** Where the visitor starts emotionally (e.g. "curious but uncertain") */
  startingPoint: string;
  /** The emotional build-up (e.g. "growing wonder as patterns emerge") */
  trajectory: string;
  /** The peak moment (e.g. "a revelation that reframes everything") */
  peak: string;
  /** Where the visitor lands (e.g. "a quiet sense of connection") */
  resolution: string;
}

/**
 * A central narrative question that drives the entire tour.
 *
 * The question must be:
 *   - Open-ended (no yes/no)
 *   - Relevant to the exhibits available
 *   - Emotionally resonant (not purely academic)
 *   - Answerable through multiple lenses (each stop is one lens)
 */
export interface NarrativeQuestion {
  /** The central question itself */
  question: string;
  /** A shorter form for mid-tour callbacks (≤ 10 words) */
  shortForm: string;
  /** Why this question matters to a modern visitor */
  relevance: string;
  /** How each stop provides a partial answer (indexed by stop order, 1-based) */
  stopThreads: StopThread[];
}

/**
 * How one stop connects to the central narrative question.
 */
export interface StopThread {
  /** Stop order (1-based) */
  stopOrder: number;
  /** The facet of the question this stop explores */
  facet: string;
  /** A single-sentence answer fragment this stop contributes */
  partialAnswer: string;
  /** How this builds on the previous stop's thread (null for first stop) */
  buildsOn: string | null;
}

/**
 * The four required narrative beats for every stop.
 *
 * If any beat is missing, the stop is considered a "fact dump" and the tour
 * risks rejection by the continuity validator.
 */
export interface NarrativeBeats {
  /**
   * HOOK — the opening sentence(s) that create curiosity or tension.
   * Must NOT name the object or gallery.  Must pose a question, set a
   * scene, or introduce a conflict.
   */
  hook: {
    text: string;
    /** What kind of hook this is */
    type: "question" | "scene" | "tension" | "counter-intuitive" | "human-moment";
  };

  /**
   * CONFLICT — a twist, contradiction, debate, or surprising fact that
   * deepens the stop beyond surface information.
   */
  conflict: {
    text: string;
    /** What kind of conflict this is */
    type: "contradiction" | "debate" | "surprise" | "irony" | "unresolved-mystery" | "personal-cost";
  };

  /**
   * CONNECTION — explicit link to the central narrative question.
   * This sentence should reference the question (directly or implicitly)
   * and show how this stop provides a new perspective on it.
   */
  connection: {
    text: string;
    /** Which facet of the question this addresses */
    facet: string;
  };

  /**
   * REFLECTION — a closing thought before moving on.
   * Invites the visitor to sit with the meaning, not just absorb facts.
   */
  reflection: {
    text: string;
    /** Whether this reflection bridges to the next stop */
    bridgesToNext: boolean;
  };
}

// =============================================================================
// NARRATIVE CONTINUITY SCORING
// =============================================================================

/**
 * Result of scoring a tour's narrative continuity.
 */
export interface NarrativeContinuityScore {
  /** Overall score 0–100 */
  score: number;
  /** Whether the tour passes the minimum bar (≥ 60) */
  passes: boolean;
  /** Whether the tour is considered excellent (≥ 85) */
  excellent: boolean;

  // Sub-scores (each 0–100)
  /** Does every stop have all 4 beats? */
  beatCompleteness: number;
  /** Do stop threads form a coherent progression? */
  threadProgression: number;
  /** Does the arc (orientation → reflection) feel earned? */
  arcCoherence: number;
  /** Is the narrative question meaningfully explored? */
  questionDepth: number;
  /** Are the hooks varied (not repetitive)? */
  hookVariety: number;
  /** Does the last third build to a proper climax? */
  climaxStrength: number;

  /** Human-readable issues */
  issues: string[];
  /** Suggestions for improvement */
  suggestions: string[];
}

// =============================================================================
// GENERATION HELPERS
// =============================================================================

import type { ExhibitData, TourTheme, NarrativePhase } from "./tour-planner";

/**
 * Generate an emotional arc from a theme.
 */
export function generateEmotionalArc(theme: TourTheme): EmotionalArc {
  // Emotional arcs should sound like a guide briefing — warm and direct,
  // not like a novel. Never tell the visitor what they'll feel.
  const ARCS: Record<string, EmotionalArc> = {
    "human-condition": {
      startingPoint: "We'll start with something unfamiliar. Give it a minute.",
      trajectory: "As we go, you might start recognizing something in these faces.",
      peak: "There's one piece here that tends to stop people. We'll see if it stops you.",
      resolution: "By the end, you'll have a sense of how much hasn't changed in a few thousand years.",
    },
    "power-and-resistance": {
      startingPoint: "We're starting with power — who had it, who displayed it.",
      trajectory: "But keep an eye on the edges. The interesting stuff is in the cracks.",
      peak: "There's a turning point in this tour. You'll feel the shift.",
      resolution: "We end with a question about where power actually sits. No easy answers.",
    },
    "beauty-and-truth": {
      startingPoint: "We start with something beautiful. Simple as that.",
      trajectory: "But beauty gets complicated here. Not everything pretty is honest.",
      peak: "There's one piece that puts beauty and truth in direct conflict.",
      resolution: "By the end, you might look at beautiful things a little differently.",
    },
    "innovation-and-tradition": {
      startingPoint: "Everything here started by following a rule.",
      trajectory: "Watch what happens when someone decides to break one.",
      peak: "There's a piece here that changed the rules for everyone who came after.",
      resolution: "We end with a question about which rules are worth keeping.",
    },
  };

  return ARCS[theme.id] ?? {
    startingPoint: "We start with curiosity. That's enough.",
    trajectory: "Each piece adds something. See if you notice the thread.",
    peak: "There's a moment in this tour that tends to land. We'll get there.",
    resolution: "By the end, you might have a question you didn't come in with.",
  };
}

/**
 * Generate a narrative question from a theme + available exhibits.
 */
export function generateNarrativeQuestion(
  theme: TourTheme,
  exhibits: ExhibitData[],
  totalStops: number,
): NarrativeQuestion {
  // The theme already has a centralQuestion — enhance it with
  // exhibit-specific context to make it concrete, not generic.
  const hasPortraits = exhibits.some(e =>
    /portrait|face|figure|person/i.test(`${e.title} ${e.objectType} ${e.description}`),
  );
  const hasLandscapes = exhibits.some(e =>
    /landscape|nature|garden|sky/i.test(`${e.title} ${e.objectType} ${e.description}`),
  );
  const periods = [...new Set(exhibits.map(e => e.period).filter(Boolean))];
  const multiPeriod = periods.length >= 2;

  // Build a more concrete version of the theme's question
  let question = theme.centralQuestion;
  let shortForm = theme.centralQuestion.length <= 60
    ? theme.centralQuestion
    : theme.centralQuestion.split(/[,—]/)[0].trim() + "?";

  // Contextualise if we have diverse exhibits
  let relevance = `This question is alive in every room of ${exhibits[0]?.galleryLocation || "this museum"}.`;
  if (multiPeriod && hasPortraits) {
    relevance = `Across ${periods.length} different eras and countless faces, this question echoes.`;
  } else if (multiPeriod) {
    relevance = `From ${periods[0]} to ${periods[periods.length - 1]}, artists kept circling back to this question.`;
  } else if (hasPortraits && hasLandscapes) {
    relevance = "Both in the faces and the landscapes here, this question hides in plain sight.";
  }

  // Generate initial stop threads (will be refined during planning)
  const stopThreads: StopThread[] = [];
  for (let i = 0; i < totalStops; i++) {
    stopThreads.push({
      stopOrder: i + 1,
      facet: "",      // filled in during planning
      partialAnswer: "", // filled in during planning
      buildsOn: null,   // filled in during planning
    });
  }

  return { question, shortForm, relevance, stopThreads };
}

/**
 * Generate narrative beats for a single stop.
 */
export function generateNarrativeBeats(
  exhibit: ExhibitData,
  phase: NarrativePhase,
  narrativeQuestion: NarrativeQuestion,
  stopIndex: number,
  totalStops: number,
  previousBeats: NarrativeBeats | null,
  /** All previously generated beats (for stronger anti-repetition) */
  allPreviousBeats?: NarrativeBeats[],
): NarrativeBeats {
  // ── HOOK ───────────────────────────────────────────────────────────────
  const hookType = pickHookType(phase, stopIndex, previousBeats, allPreviousBeats);
  const hook = generateHook(hookType, exhibit, phase);

  // ── CONFLICT ───────────────────────────────────────────────────────────
  // Conflict is optional — only generated when the exhibit naturally
  // suggests one, or at climax stops. No forced drama.
  const conflictType = pickConflictType(exhibit, phase);
  const conflict = conflictType
    ? generateConflict(conflictType, exhibit, phase)
    : { text: "", type: "surprise" as ConflictType };

  // ── CONNECTION ─────────────────────────────────────────────────────────
  const facet = deriveFacet(exhibit, phase, narrativeQuestion);
  const connection = generateConnection(facet, narrativeQuestion, exhibit, stopIndex);

  // ── REFLECTION ─────────────────────────────────────────────────────────
  const isLastStop = stopIndex === totalStops - 1;
  const reflection = generateReflection(exhibit, phase, isLastStop);

  return { hook, conflict, connection, reflection };
}

// =============================================================================
// INTERNAL: Hook generation
// =============================================================================

type HookType = NarrativeBeats["hook"]["type"];

function pickHookType(
  phase: NarrativePhase,
  stopIndex: number,
  prev: NarrativeBeats | null,
  allPreviousBeats?: NarrativeBeats[],
): HookType {
  const types: HookType[] = ["question", "scene", "tension", "counter-intuitive", "human-moment"];

  // ── Anti-repetition: avoid recently used hook types ──────────────────
  // Look at ALL previous hooks (not just the immediately previous one)
  // to prevent patterns like A-B-A-B or over-use of any single type.
  const recentTypes: HookType[] = [];
  if (allPreviousBeats && allPreviousBeats.length > 0) {
    // Consider the last 3 hooks for variety enforcement
    const lookback = allPreviousBeats.slice(-3);
    for (const b of lookback) {
      recentTypes.push(b.hook.type);
    }
  } else if (prev) {
    recentTypes.push(prev.hook.type);
  }

  // Count how many times each type was used recently
  const recentCounts = new Map<HookType, number>();
  for (const t of recentTypes) {
    recentCounts.set(t, (recentCounts.get(t) || 0) + 1);
  }

  // Filter out types that were used in the last 2 consecutive stops
  // or used 2+ times in the last 3 stops
  const filtered = types.filter(t => {
    // Never repeat the immediately previous hook type
    if (recentTypes.length > 0 && recentTypes[recentTypes.length - 1] === t) return false;
    // Don't use a type that appeared 2+ times in recent 3 stops
    if ((recentCounts.get(t) || 0) >= 2) return false;
    return true;
  });

  const pool = filtered.length > 0 ? filtered : types;

  // Bias by phase (prefer certain types but pick from the available pool)
  if (phase === "orientation") return pool.includes("scene") ? "scene" : pool[0];
  if (phase === "climax") return pool.includes("tension") ? "tension" : pool[0];
  if (phase === "reflection") return pool.includes("human-moment") ? "human-moment" : pool[0];
  return pool[stopIndex % pool.length];
}

function generateHook(
  type: HookType,
  exhibit: ExhibitData,
  phase: NarrativePhase,
): NarrativeBeats["hook"] {
  const artist = exhibit.artist || "someone whose name we've lost";
  const date = exhibit.date;
  const period = exhibit.period || "";
  const desc = exhibit.description || exhibit.shortDescription || "";

  const templates: Record<HookType, () => string> = {
    question: () => {
      if (desc.includes("death") || desc.includes("battle")) return "What does it cost to stand your ground?";
      if (desc.includes("love") || desc.includes("beauty")) return "What would you risk for something beautiful?";
      if (date) return `What was the world like when this was made in ${date}?`;
      return "Why is this one still here?";
    },
    scene: () => {
      if (date) return `Picture this: it's ${date}. The world is changing faster than anyone can understand. And ${artist} picks up a tool and begins.`;
      return `Close your eyes for a second. Imagine the room where this was created. The silence. The doubt. The first mark.`;
    },
    tension: () => {
      if (exhibit.significance) return `This piece almost didn't survive. ${exhibit.significance.split(".")[0]}.`;
      return `There's something unsettling about this one. You might not see it at first. But once you do, you can't un-see it.`;
    },
    "counter-intuitive": () => {
      if (period) return `Most ${period} art you've seen looks nothing like this.`;
      return `This one's not what it seems. Give it a second.`;
    },
    "human-moment": () => {
      return `Before this was famous, before it was in a museum — it was just ${artist}, alone, trying to say something that words couldn't.`;
    },
  };

  return { text: templates[type](), type };
}

// =============================================================================
// INTERNAL: Conflict generation
// =============================================================================

type ConflictType = NarrativeBeats["conflict"]["type"];

function pickConflictType(exhibit: ExhibitData, phase: NarrativePhase): ConflictType | null {
  const desc = (exhibit.description || "") + " " + (exhibit.significance || "");
  if (/debate|controversy|argued/i.test(desc)) return "debate";
  if (/irony|ironic|paradox/i.test(desc)) return "irony";
  if (/mystery|unknown|lost/i.test(desc)) return "unresolved-mystery";
  if (/sacrifice|cost|price|struggle/i.test(desc)) return "personal-cost";
  if (/surprise|unexpected|discover/i.test(desc)) return "surprise";
  // Only climax stops get a forced conflict — all other stops return null
  // if there's no natural conflict in the description. Not every piece
  // has a twist, and forcing one is dishonest.
  if (phase === "climax") return "contradiction";
  return null;
}

function generateConflict(
  type: ConflictType,
  exhibit: ExhibitData,
  phase: NarrativePhase,
): NarrativeBeats["conflict"] {
  const artist = exhibit.artist || "the artist";
  const desc = exhibit.description || exhibit.shortDescription || "";

  const templates: Record<ConflictType, () => string> = {
    contradiction: () =>
      `What you're looking at didn't come easy. ${artist} was going through something real when they made this.`,
    debate: () =>
      `Scholars still argue about what this really means. Some say it's a celebration. Others see a warning. The truth might be both.`,
    surprise: () =>
      `What most people miss is this: look closer. There's a detail here that changes everything about how you read this piece.`,
    irony: () =>
      `The irony is sharp. ${artist} created this for one purpose — and history turned it into something completely different.`,
    "unresolved-mystery": () =>
      `No one knows for certain why this was made. That mystery is part of its power.`,
    "personal-cost": () =>
      `What it cost ${artist} to make this is the part no one talks about. The sacrifice was real.`,
  };

  return { text: templates[type](), type };
}

// =============================================================================
// INTERNAL: Connection generation
// =============================================================================

function deriveFacet(
  exhibit: ExhibitData,
  phase: NarrativePhase,
  question: NarrativeQuestion,
): string {
  const desc = (exhibit.description || "") + " " + (exhibit.significance || "");
  // Try to extract a thematic facet from the exhibit
  if (/power|authority|control/i.test(desc)) return "the nature of power";
  if (/beauty|ideal|form/i.test(desc)) return "the pursuit of beauty";
  if (/identity|self|portrait/i.test(desc)) return "the search for identity";
  if (/death|mortality|loss/i.test(desc)) return "facing mortality";
  if (/love|desire|passion/i.test(desc)) return "the force of desire";
  if (/change|revolution|break/i.test(desc)) return "the courage to change";
  if (/nature|landscape|earth/i.test(desc)) return "our relationship with nature";
  if (/faith|god|spirit/i.test(desc)) return "the need for meaning";
  // Fallback: derive from phase
  if (phase === "orientation") return "a first glimpse of the question";
  if (phase === "rising") return "a deepening complexity";
  if (phase === "climax") return "the heart of the matter";
  return "a final perspective";
}

function generateConnection(
  facet: string,
  question: NarrativeQuestion,
  exhibit: ExhibitData,
  stopIndex: number,
): NarrativeBeats["connection"] {
  const qShort = question.shortForm;
  // Only quote the central question explicitly on the first and last references.
  // For middle stops, allude to "our thread" or "the question" without repeating
  // the exact wording — the visitor remembers it, and over-quoting is patronizing.
  const explicitTemplates = [
    `You can see it here too — ${facet}.`,
    `This is about ${facet}. You'll see why in a second.`,
    `Here's how this speaks to ${facet}.`,
    `This is where ${facet} becomes real.`,
  ];
  const implicitTemplates = [
    `Here it comes down to ${facet}.`,
    `Different piece, but look — ${facet} again.`,
    `This one's about ${facet}. Quietly, but it's there.`,
    `See how this is also about ${facet}?`,
    `There it is again — ${facet}.`,
    `The thread continues: ${facet}.`,
  ];
  // Stops 0 and last: explicit. Middle stops: implicit.
  const isExplicit = stopIndex === 0 || stopIndex >= 4;
  const pool = isExplicit ? explicitTemplates : implicitTemplates;
  // Use random selection instead of deterministic index to avoid same template
  // at the same position across different tours
  return {
    text: pool[Math.floor(Math.random() * pool.length)],
    facet,
  };
}

// =============================================================================
// INTERNAL: Reflection generation
// =============================================================================

function generateReflection(
  exhibit: ExhibitData,
  phase: NarrativePhase,
  isLast: boolean,
): NarrativeBeats["reflection"] {
  if (isLast) {
    return {
      text: "That's the last one. Take a moment if you want.",
      bridgesToNext: false,
    };
  }

  const PHASE_REFLECTIONS: Record<NarrativePhase, string[]> = {
    orientation: [
      "Hold that thought.",
      "That's just the start.",
    ],
    rising: [
      "It gets more interesting from here.",
      "There's more to this. Come on.",
    ],
    climax: [
      "Take a moment with that one.",
      "This is the one I wanted to show you.",
    ],
    reflection: [
      "One last look before we go.",
      "No rush here.",
    ],
  };

  const options = PHASE_REFLECTIONS[phase];
  return {
    text: options[Math.floor(Math.random() * options.length)],
    bridgesToNext: phase !== "reflection",
  };
}

// =============================================================================
// CONTINUITY SCORING
// =============================================================================

/**
 * Score the narrative continuity of a planned tour.
 *
 * This validator runs AFTER planning and BEFORE scriptwriting.
 * A tour that fails (score < 60) should be replanned or rejected.
 */
export function scoreNarrativeContinuity(
  beats: NarrativeBeats[],
  question: NarrativeQuestion,
  emotionalArc: EmotionalArc,
  phases: NarrativePhase[],
): NarrativeContinuityScore {
  const issues: string[] = [];
  const suggestions: string[] = [];
  const n = beats.length;

  if (n === 0) {
    return {
      score: 0, passes: false, excellent: false,
      beatCompleteness: 0, threadProgression: 0,
      arcCoherence: 0, questionDepth: 0, hookVariety: 0,
      climaxStrength: 0,
      issues: ["No stops planned"], suggestions: ["Add at least 3 stops"],
    };
  }

  // ── 1. Beat completeness (25%) ──────────────────────────────────────
  // Conflict is now OPTIONAL (empty = no forced drama), so only penalize
  // missing hooks, connections, and reflections. Conflicts are scored
  // separately as a bonus when present.
  let missingBeats = 0;
  for (let i = 0; i < n; i++) {
    const b = beats[i];
    if (!b.hook.text.trim()) { missingBeats++; issues.push(`Stop ${i + 1}: missing hook`); }
    // Conflicts are intentionally optional — not counted as missing
    if (!b.connection.text.trim()) { missingBeats++; issues.push(`Stop ${i + 1}: missing narrative connection`); }
    if (!b.reflection.text.trim()) { missingBeats++; issues.push(`Stop ${i + 1}: missing reflection`); }
  }
  const totalBeats = n * 3; // hook + connection + reflection (conflict is bonus)
  const beatCompleteness = Math.round(((totalBeats - missingBeats) / totalBeats) * 100);

  // ── 2. Thread progression (20%) ─────────────────────────────────────
  // Check that stop threads form a logical build
  let threadScore = 100;
  const facets = beats.map(b => b.connection.facet);
  const uniqueFacets = new Set(facets);
  if (uniqueFacets.size < Math.min(n, 3)) {
    threadScore -= 30;
    issues.push("Too few unique facets — stops explore the same angle repeatedly");
    suggestions.push("Diversify which facet of the question each stop addresses");
  }
  // Check that threads reference previous material (after stop 1)
  const threads = question.stopThreads;
  for (let i = 1; i < threads.length && i < n; i++) {
    if (!threads[i].buildsOn) {
      threadScore -= 10;
    }
  }
  const threadProgression = Math.max(0, threadScore);

  // ── 3. Arc coherence (20%) ──────────────────────────────────────────
  // Phases should follow orientation → rising → climax → reflection
  let arcScore = 100;
  const expectedOrder: NarrativePhase[] = ["orientation", "rising", "climax", "reflection"];
  let lastPhaseIdx = -1;
  for (const phase of phases) {
    const idx = expectedOrder.indexOf(phase);
    if (idx < lastPhaseIdx) {
      arcScore -= 15;
      issues.push(`Phase regression: "${phase}" appears after a later phase`);
    }
    lastPhaseIdx = Math.max(lastPhaseIdx, idx);
  }
  // Must have at least orientation and one other phase
  const uniquePhases = new Set(phases);
  if (!uniquePhases.has("orientation")) {
    arcScore -= 25;
    issues.push("Missing orientation phase — tour doesn't ease the visitor in");
  }
  if (uniquePhases.size < 2) {
    arcScore -= 25;
    issues.push("Only one narrative phase — tour feels flat");
    suggestions.push("Ensure the tour progresses through at least orientation + rising");
  }
  const arcCoherence = Math.max(0, arcScore);

  // ── 4. Question depth (20%) ─────────────────────────────────────────
  // Does the narrative question get meaningfully explored?
  let qScore = 100;
  if (!question.question.trim()) {
    qScore = 0;
    issues.push("No central narrative question defined");
  }
  const connectionTexts = beats.map(b => b.connection.text);
  const mentionsQuestion = connectionTexts.filter(t =>
    t.toLowerCase().includes(question.shortForm.toLowerCase().slice(0, 20)),
  ).length;
  if (mentionsQuestion < Math.ceil(n * 0.4)) {
    qScore -= 20;
    suggestions.push("More stops should explicitly reference the central question");
  }
  const questionDepth = Math.max(0, qScore);

  // ── 5. Hook variety (10%) ───────────────────────────────────────────
  const hookTypes = beats.map(b => b.hook.type);
  const uniqueHooks = new Set(hookTypes);
  const hookVariety = Math.min(100, Math.round((uniqueHooks.size / Math.min(n, 5)) * 100));
  if (uniqueHooks.size <= 1 && n > 2) {
    issues.push("All hooks are the same type — tour openings feel repetitive");
    suggestions.push("Mix question hooks with scene-setting and tension hooks");
  }

  // ── 6. Climax strength (15%) ───────────────────────────────────────
  // Does the last third build to a proper climax?
  let climaxScore = 100;
  const hasClimaxPhase = phases.includes("climax");

  if (!hasClimaxPhase) {
    climaxScore = 0;
    issues.push("NO CLIMAX PHASE: tour has no emotional peak — stops feel like random highlights");
    suggestions.push("Place the most dramatic pieces in the 60–85% range of the tour");
  } else {
    // Check that climax is in the last ~40% of stops
    const firstClimaxIdx = phases.indexOf("climax");
    const climaxPosition = firstClimaxIdx / n;
    if (climaxPosition < 0.50) {
      climaxScore -= 25;
      issues.push("Climax arrives too early — the last third has no peak");
      suggestions.push("Move the most powerful pieces later in the tour");
    }

    // Check that there's at least one rising stop before the climax
    const hasRisingBeforeClimax = phases.slice(0, firstClimaxIdx).includes("rising");
    if (!hasRisingBeforeClimax) {
      climaxScore -= 20;
      issues.push("No rising tension before climax — peak feels unearned");
    }

    // Check that climax stops use "tension" or "counter-intuitive" hooks
    // (not gentle hooks that undermine the peak)
    const climaxIndices = phases
      .map((p, i) => (p === "climax" ? i : -1))
      .filter(i => i >= 0);
    const climaxHookTypes = climaxIndices
      .filter(i => i < beats.length)
      .map(i => beats[i].hook.type);
    const hasDramaticClimaxHook = climaxHookTypes.some(
      t => t === "tension" || t === "counter-intuitive" || t === "question",
    );
    if (!hasDramaticClimaxHook && climaxHookTypes.length > 0) {
      climaxScore -= 15;
      suggestions.push("Use tension or counter-intuitive hooks at the climax for more impact");
    }

    // Check that climax conflicts are substantial
    const climaxConflicts = climaxIndices
      .filter(i => i < beats.length)
      .map(i => beats[i].conflict.type);
    const hasStrongConflict = climaxConflicts.some(
      t => t === "contradiction" || t === "personal-cost" || t === "debate",
    );
    if (!hasStrongConflict && climaxConflicts.length > 0) {
      climaxScore -= 10;
      suggestions.push("Climax stops should have strong conflicts (contradiction, debate, personal cost)");
    }
  }
  const climaxStrength = Math.max(0, climaxScore);

  // ── Overall ─────────────────────────────────────────────────────────
  // Weights: beats 20%, threads 15%, arc 15%, question 20%, hooks 10%, climax 20%
  const score = Math.round(
    beatCompleteness * 0.20 +
    threadProgression * 0.15 +
    arcCoherence * 0.15 +
    questionDepth * 0.20 +
    hookVariety * 0.10 +
    climaxStrength * 0.20,
  );

  return {
    score,
    passes: score >= 60,
    excellent: score >= 85,
    beatCompleteness,
    threadProgression,
    arcCoherence,
    questionDepth,
    hookVariety,
    climaxStrength,
    issues,
    suggestions,
  };
}

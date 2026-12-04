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
  //
  // Each theme has multiple arc variants to prevent repetition across tours.
  // The variant is chosen using a hash of the theme ID + current timestamp
  // modulo the pool size, ensuring variety across runs.
  const ARCS: Record<string, EmotionalArc[]> = {
    "human-condition": [
      {
        startingPoint: "We'll start with something unfamiliar. Give it a minute.",
        trajectory: "As we go, you might start recognizing something in these faces.",
        peak: "There's one piece here that tends to stop people. We'll see if it stops you.",
        resolution: "By the end, you'll have a sense of how much hasn't changed in a few thousand years.",
      },
      {
        startingPoint: "We begin with a question: what do humans make when they're afraid of being forgotten?",
        trajectory: "Each stop adds a different answer. See which one resonates.",
        peak: "There's a moment coming where the distance between then and now collapses completely.",
        resolution: "We end where we started — with a human need that hasn't changed since the first cave painting.",
      },
      {
        startingPoint: "First things first: these aren't objects. They're messages from people who couldn't talk to you any other way.",
        trajectory: "As we move through, the messages get more personal. More urgent.",
        peak: "One of these messages was meant for exactly this moment. You'll know it when you find it.",
        resolution: "When we're done, you'll carry a piece of someone else's life with you. That's the deal.",
      },
    ],
    "power-and-resistance": [
      {
        startingPoint: "We're starting with power — who had it, who displayed it.",
        trajectory: "But keep an eye on the edges. The interesting stuff is in the cracks.",
        peak: "There's a turning point in this tour. You'll feel the shift.",
        resolution: "We end with a question about where power actually sits. No easy answers.",
      },
      {
        startingPoint: "Every empire builds monuments. We're about to walk through what they built — and ask why.",
        trajectory: "Notice who's missing. The absences tell you as much as the presence.",
        peak: "There's a piece here that talks back to power. It's the most dangerous thing in the room.",
        resolution: "Power fades. But the resistance? It echoes. You'll hear it in the silence after we're done.",
      },
    ],
    "beauty-and-truth": [
      {
        startingPoint: "We start with something beautiful. Simple as that.",
        trajectory: "But beauty gets complicated here. Not everything pretty is honest.",
        peak: "There's one piece that puts beauty and truth in direct conflict.",
        resolution: "By the end, you might look at beautiful things a little differently.",
      },
      {
        startingPoint: "Here's the thing about beauty: everyone agrees it matters, and nobody agrees on what it is.",
        trajectory: "Each room redefines it. See if your definition shifts along the way.",
        peak: "There's a moment where beauty and discomfort sit side by side. That's the peak.",
        resolution: "We end not with an answer, but with sharper eyes. That's the real takeaway.",
      },
    ],
    "innovation-and-tradition": [
      {
        startingPoint: "Everything here started by following a rule.",
        trajectory: "Watch what happens when someone decides to break one.",
        peak: "There's a piece here that changed the rules for everyone who came after.",
        resolution: "We end with a question about which rules are worth keeping.",
      },
      {
        startingPoint: "We start with the old guard. The masters. The rule-followers.",
        trajectory: "Then comes the restlessness. You'll see the cracks forming stop by stop.",
        peak: "One piece in here is the earthquake. Everything after it had to be rebuilt.",
        resolution: "We end by asking: now that the rules are broken, what do we build on?",
      },
    ],
  };

  const pool = ARCS[theme.id];
  if (pool && pool.length > 0) {
    // Use a simple hash for deterministic-per-run variety
    const seed = Date.now() % pool.length;
    return pool[seed];
  }

  // Fallback pool for unknown themes
  const fallbacks: EmotionalArc[] = [
    {
      startingPoint: "We start with curiosity. That's enough.",
      trajectory: "Each piece adds something. See if you notice the thread.",
      peak: "There's a moment in this tour that tends to land. We'll get there.",
      resolution: "By the end, you might have a question you didn't come in with.",
    },
    {
      startingPoint: "No agenda. Just a starting point and a willingness to look.",
      trajectory: "The pattern will emerge on its own. Trust the sequence.",
      peak: "There's one stop that ties everything together. It's not the most famous — it's the most honest.",
      resolution: "We end with more questions than answers. That means it worked.",
    },
  ];
  return fallbacks[Date.now() % fallbacks.length];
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
  const question = theme.centralQuestion;
  const shortForm = theme.centralQuestion.length <= 60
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
  const prevTexts = new Set<string>();
  if (allPreviousBeats) {
    for (const b of allPreviousBeats) {
      prevTexts.add(b.hook.text);
      prevTexts.add(b.reflection.text);
      prevTexts.add(b.connection.text);
    }
  }

  // ── HOOK ───────────────────────────────────────────────────────────────
  const hookType = pickHookType(phase, stopIndex, previousBeats, allPreviousBeats);
  let hook = generateHook(hookType, exhibit, phase);
  if (prevTexts.has(hook.text)) {
    const alt = generateHook(hookType, exhibit, phase, 1);
    if (!prevTexts.has(alt.text)) hook = alt;
  }

  // ── CONFLICT ───────────────────────────────────────────────────────────
  const conflictType = pickConflictType(exhibit, phase);
  const conflict = conflictType
    ? generateConflict(conflictType, exhibit, phase)
    : { text: "", type: "surprise" as ConflictType };

  // ── CONNECTION ─────────────────────────────────────────────────────────
  const facet = deriveFacet(exhibit, phase, narrativeQuestion);
  const connection = generateConnection(facet, narrativeQuestion, exhibit, stopIndex);

  // ── REFLECTION ─────────────────────────────────────────────────────────
  const isLastStop = stopIndex === totalStops - 1;
  let reflection = generateReflection(exhibit, phase, isLastStop, stopIndex);
  if (prevTexts.has(reflection.text)) {
    const alt = generateReflection(exhibit, phase, isLastStop, stopIndex + 7);
    if (!prevTexts.has(alt.text)) reflection = alt;
  }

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
  if (phase === "climax") {
    // Climax needs dramatic hooks — tension first, then counter-intuitive
    if (pool.includes("tension")) return "tension";
    if (pool.includes("counter-intuitive")) return "counter-intuitive";
    if (pool.includes("question")) return "question";
    return pool[0];
  }
  if (phase === "reflection") return pool.includes("human-moment") ? "human-moment" : pool[0];
  // Rising phase: alternate between question (plants foreshadowing) and other types
  // to ensure at least some rising hooks raise questions the climax can answer
  if (phase === "rising") {
    // Every other rising stop should be a question hook (foreshadowing)
    if (stopIndex % 2 === 1 && pool.includes("question")) return "question";
    // Otherwise pick from remaining pool for variety
    const nonQuestion = pool.filter(t => t !== "question");
    return nonQuestion.length > 0
      ? nonQuestion[stopIndex % nonQuestion.length]
      : pool[stopIndex % pool.length];
  }
  return pool[stopIndex % pool.length];
}

function generateHook(
  type: HookType,
  exhibit: ExhibitData,
  phase: NarrativePhase,
  seedOffset: number = 0,
): NarrativeBeats["hook"] {
  const artist = exhibit.artist || "someone whose name we've lost";
  const date = exhibit.date;
  const period = exhibit.period || "";
  const desc = exhibit.description || exhibit.shortDescription || "";

  // ── Pool index: variety using exhibit + stop data + generation salt ───
  // STRUCTURAL ENTROPY FIX (R4): Old seed was purely title-based, so the
  // SAME exhibit always produced the SAME hook across tours. Adding a
  // generation salt (minutes since epoch, bucketed to 10-min windows)
  // rotates the selection for repeat visitors while keeping picks stable
  // within a single tour generation.
  const _generationSalt = Math.floor(Date.now() / 600_000); // changes every 10 min
  const poolSeed = (exhibit.title || "").split("").reduce(
    (acc, ch, i) => acc + ch.charCodeAt(0) * (i + 1), 0,
  ) + _generationSalt + seedOffset;
  const pick = (arr: string[]) => arr[Math.abs(poolSeed) % arr.length];

  const templates: Record<HookType, () => string> = {
    question: () => {
      const pool: string[] = [];
      if (desc.includes("death") || desc.includes("battle") || desc.includes("war")) {
        pool.push("What does it cost to stand your ground?");
        pool.push("When everything is on the line, what do you protect?");
        pool.push("How do you make something beautiful out of violence?");
      }
      if (desc.includes("love") || desc.includes("beauty") || desc.includes("desire")) {
        pool.push("What would you risk for something beautiful?");
        pool.push("Is there a difference between wanting something and loving it?");
        pool.push("When does beauty become dangerous?");
      }
      if (desc.includes("power") || desc.includes("authority") || desc.includes("empire")) {
        pool.push("Who decided this face deserved to last forever?");
        pool.push("What does power look like when nobody's watching?");
        pool.push("If this room could talk, whose story would it tell first?");
      }
      if (desc.includes("identity") || desc.includes("portrait") || desc.includes("self")) {
        pool.push("How do you show someone who you really are — in a single image?");
        pool.push("What if this face is lying? What if the truth is in what's left out?");
      }
      if (desc.includes("nature") || desc.includes("landscape")) {
        pool.push("What were they really seeing when they painted this sky?");
        pool.push("Can you own a landscape by painting it?");
      }
      // Date-aware but richer
      if (date && pool.length === 0) {
        pool.push(`In ${date}, what was worth making? And what does that tell us about right now?`);
        pool.push(`Something happened in ${date} that made ${artist} need to create this. What was it?`);
      }
      // Universal fallbacks
      if (pool.length === 0) {
        pool.push("Why is this one still here — when so much else was lost?");
        pool.push("What was the question this piece was trying to answer?");
        pool.push("If you could ask ${artist} one thing about this, what would it be?".replace("${artist}", artist));
      }
      return pick(pool);
    },
    scene: () => {
      const pool: string[] = [];
      if (date && artist !== "someone whose name we've lost") {
        pool.push(`It's ${date}. ${artist} is standing in a room, alone, staring at a surface that isn't anything yet. The first mark changes everything. Imagine what that felt like — the risk of beginning.`);
        pool.push(`Picture ${date}. The world outside is loud. But in ${artist}'s workspace, there's only silence and this. A person struggling to make something that would still matter centuries later.`);
        pool.push(`Imagine the moment: ${date}. ${artist} steps back, looks at what they've made, and decides — this is it. This is the one. That courage — to commit — is real.`);
      }
      if (exhibit.galleryLocation) {
        pool.push(`You're standing in ${exhibit.galleryLocation}. A hundred years of footsteps have worn this floor. And every one of those people paused right about here — felt what you're about to feel. Look.`);
      }
      if (desc.includes("monumental") || desc.includes("enormous") || desc.includes("massive") || desc.includes("large")) {
        pool.push(`Stand back for a second. Let the size of this hit you before the details do. Someone made this — a human being — with their hands.`);
        pool.push(`The scale is the first thing that gets you. Before your brain makes sense of it, your body already knows: this is big in every way. Notice how you feel standing in front of it.`);
      }
      // Fallbacks — EXPANDED (R6): Was 3 fallbacks, all starting with
      // "Close your eyes" / "Before the crowds" / "Imagine the dust".
      // Repeat visitors heard these every tour. Now 7 with varied openings.
      if (pool.length === 0) {
        pool.push(`Close your eyes for a second. Imagine the room where this was created. The silence. The doubt. The first mark.`);
        pool.push(`Before the crowds and the label — there was just a person and a surface. Someone struggling with something real.`);
        pool.push(`Imagine the dust. The light through a window. Someone working in silence. That's the real story here.`);
        pool.push(`A room. A surface. A hand that hesitated before making the first mark. That hesitation — you can still see it.`);
        pool.push(`This started as nothing. Blank. Empty. Everything you're about to see came from a decision to begin. That's braver than it sounds.`);
        pool.push(`Forget the museum for a second. This object was once brand new. Unfinished. Surrounded by failed attempts. That context matters.`);
        pool.push(`The lighting here is different from the light it was made in. Keep that in mind — the artist never saw it like this.`);
      }
      return pick(pool);
    },
    tension: () => {
      const pool: string[] = [];
      if (exhibit.significance) {
        const firstSentence = exhibit.significance.split(".")[0];
        pool.push(`This piece almost didn't survive. ${firstSentence}. Take a moment with that — everything we're about to see could have been lost.`);
        pool.push(`What you're looking at almost never made it here. Against all odds — ${firstSentence.toLowerCase()}. Ask yourself why it endured.`);
        pool.push(`Stop for a second. ${firstSentence}. But the real question is: what made someone risk everything to keep this alive?`);
      }
      if (desc.includes("scandal") || desc.includes("controversy") || desc.includes("debate")) {
        pool.push(`This one started a fight. And honestly? The fight isn't over. Look at it and see which side you're on.`);
        pool.push(`When people first saw this, some of them walked out of the room. See if you can figure out why — and whether you'd have stayed.`);
      }
      if (desc.includes("mystery") || desc.includes("unknown") || desc.includes("uncertain")) {
        pool.push(`Nobody knows the full story here. That gap — that mystery — is part of what makes it magnetic. Sit with the not-knowing.`);
        pool.push(`There's a question embedded in this piece that no one has answered in centuries. You'll feel it. That unease? That's the question working.`);
      }
      // Fallbacks with stronger emotional stakes
      if (pool.length === 0) {
        pool.push(`There's something unsettling about this one. You might not see it at first. But once you do, you can't un-see it. That's what real tension feels like in art.`);
        pool.push(`Look carefully. There's a detail here that changes the whole meaning — and most people walk right past it. Don't be most people.`);
        pool.push(`This isn't what it appears to be. Give it a moment. Let the real story surface — it's worth the wait.`);
      }
      return pick(pool);
    },
    "counter-intuitive": () => {
      const pool: string[] = [];
      if (period) {
        pool.push(`Most ${period} art you've seen looks nothing like this. That's the point.`);
        pool.push(`You'd expect ${period} work to be predictable by now. This one breaks the pattern.`);
      }
      if (desc.includes("small") || desc.includes("tiny") || desc.includes("miniature")) {
        pool.push(`It's one of the smallest things in this museum. It might be one of the most powerful.`);
        pool.push(`Don't let the size fool you. This tiny object punches way above its weight.`);
      }
      if (desc.includes("abstract") || desc.includes("modern") || desc.includes("drip")) {
        pool.push(`Your first instinct might be to say "I could do that." Sit with it for thirty seconds and see if you still think so.`);
        pool.push(`This looks simple. The skill it took to make it look simple? That's the part you can't see.`);
      }
      // Fallbacks
      if (pool.length === 0) {
        pool.push(`This one's not what it seems. Give it a second.`);
        pool.push(`Everything you think you know about this? Set it aside. Start fresh.`);
        pool.push(`The obvious reading is wrong. The interesting one takes a minute to find.`);
      }
      return pick(pool);
    },
    "human-moment": () => {
      const pool: string[] = [];
      if (artist !== "someone whose name we've lost") {
        pool.push(`Before this was famous, before it was in a museum — it was just ${artist}, alone, trying to say something that words couldn't. That struggle still lives in the surface.`);
        pool.push(`${artist} didn't make this for us. They made it because they had to. The audience came later. But the honesty — that was always there.`);
        pool.push(`Imagine ${artist} putting this down and walking away. Not knowing if anyone would ever see it. That moment of letting go — that vulnerability — is still in here.`);
      }
      if (desc.includes("portrait") || desc.includes("face") || desc.includes("person")) {
        pool.push(`This person sat for hours while someone studied every line in their face. That's an act of trust most of us never experience. Can you feel it?`);
        pool.push(`The person in this frame had a life that continued after the sitting ended. We only get this one frozen moment. But what a moment to carry forward.`);
      }
      // Fallbacks — EXPANDED (R7): Was 2-3, repeat visitors heard these
      // on every tour. Now 7 with distinct rhetorical shapes.
      if (pool.length === 0) {
        pool.push(`Someone made this with their hands. Slowly. Every mark was a choice. That courage endures.`);
        pool.push(`Behind the glass, there's a person who needed this to exist. That need is still in the work.`);
        pool.push(`This was someone's obsession. Their late nights. Their doubt. All of it echoes here.`);
        pool.push(`The person who made this didn't know you'd see it. They made it anyway. For reasons that felt urgent at the time.`);
        pool.push(`Think about the last thing you made with your hands. Now multiply that effort by years. That's the scale of commitment here.`);
        pool.push(`Somewhere in this object is a fingerprint. Not literally — but the trace of a hand that shaped every decision you're looking at.`);
        pool.push(`Nobody makes something this carefully without caring deeply. That care is invisible — but it's the first thing you feel.`);
      }
      return pick(pool);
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

  // Deterministic pick using exhibit data
  const conflictSeed = (exhibit.title || "").split("").reduce(
    (acc, ch, i) => acc + ch.charCodeAt(0) * (i + 1), 0,
  );
  const conflictPick = (arr: string[]) => arr[Math.abs(conflictSeed) % arr.length];

  const templates: Record<ConflictType, () => string> = {
    contradiction: () => conflictPick([
      `What you're looking at didn't come easy. ${artist} was going through something real when they made this. The beauty you see is a struggle made visible.`,
      `Here's the contradiction: ${artist} made something that looks serene — but the story behind it is anything but. That tension between surface and truth? That's where the meaning lives.`,
      `The surface says one thing. The history says another. Both are true, and holding both at once — that's what looking at art really demands.`,
      `This was meant to reassure. Instead, it raises more questions than it answers. And maybe that's the most honest thing it could do.`,
    ]),
    debate: () => conflictPick([
      `Scholars still argue about what this really means. Some say it's a celebration. Others see a warning. The truth might be both.`,
      `There's a debate about this piece that's been going for decades. Both sides have a point. Neither has won.`,
      `The meaning of this hasn't settled. Every generation reads it differently — and each reading reveals something about the reader.`,
      `Art historians can't agree on this. That's a sign it's doing something right.`,
    ]),
    surprise: () => conflictPick([
      `What most people miss is this: look closer. There's a detail here that changes everything about how you read this piece.`,
      `There's a surprise buried in this work. Most visitors walk by without seeing it. You won't.`,
      `The surface reading is fine. But there's a layer underneath that rewrites the whole story.`,
      `Look at what's not in the centre. The real message is hiding at the edges.`,
    ]),
    irony: () => conflictPick([
      `The irony is sharp. ${artist} created this for one purpose — and history turned it into something completely different.`,
      `What's ironic is that this was never meant to be admired. It was meant to be used. Now it sits behind glass.`,
      `${artist} would be surprised by what we see in this. The meaning has flipped entirely.`,
    ]),
    "unresolved-mystery": () => conflictPick([
      `No one knows for certain why this was made. That mystery is part of its power.`,
      `We've studied this for centuries and still can't agree on the basics. Who made it? Why? The silence is the story.`,
      `There's a gap in the record here. We don't know the answer, and that not-knowing makes the piece resonate differently.`,
    ]),
    "personal-cost": () => conflictPick([
      `What it cost ${artist} to make this is the part no one talks about. The sacrifice was real.`,
      `${artist} paid a price for this. Not just time — but reputation, health, relationships. You can feel it in the work.`,
      `Behind the beauty is a story of struggle. ${artist} didn't make this from comfort. They made it from necessity.`,
    ]),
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
  const title = exhibit.title || "";
  const seed = title.split("").reduce((a, c, i) => a + c.charCodeAt(0) * (i + 1), 0);

  // Extended facet library: each theme maps to multiple phrasings
  // to prevent the same facet string across multiple stops.
  const facetPools: [RegExp, string[]][] = [
    [/power|authority|control|ruler|emperor|king|queen|crown|empire/i, [
      "the nature of power",
      "who gets to decide what lasts",
      "the cost of authority",
      "what power demands of those who wield it",
    ]],
    [/beauty|ideal|form|elegance|grace|harmony/i, [
      "the pursuit of beauty",
      "what beauty costs",
      "the tension between beauty and honesty",
      "whether perfection is possible — or desirable",
    ]],
    [/identity|self|portrait|face|person|figure/i, [
      "the search for identity",
      "how we choose to be remembered",
      "the gap between who we are and how we're seen",
      "the performance of selfhood",
    ]],
    [/death|mortality|loss|fallen|grief|mourning/i, [
      "facing mortality",
      "what we do in the shadow of death",
      "the human need to outlast the body",
      "how loss shapes what we make",
    ]],
    [/love|desire|passion|intimacy|embrace/i, [
      "the force of desire",
      "what we risk for connection",
      "the intersection of love and vulnerability",
    ]],
    [/change|revolution|break|radical|avant|modern|abstract|drip|experiment/i, [
      "the courage to change",
      "what happens when the rules no longer hold",
      "the price of breaking convention",
      "the moment tradition splits open",
    ]],
    [/nature|landscape|earth|sky|sea|garden|tree/i, [
      "our relationship with nature",
      "what we see when we look at the land",
      "nature as mirror and as other",
    ]],
    [/faith|god|spirit|sacred|prayer|divine|temple|church/i, [
      "the need for meaning",
      "building toward the unknowable",
      "faith made visible",
    ]],
    [/war|battle|conflict|soldier|sword|struggle/i, [
      "the human cost of conflict",
      "what we fight for — and what it costs",
      "violence and the art that survives it",
    ]],
    [/commission|patron|propaganda|display|monumental/i, [
      "art as a tool of persuasion",
      "the deal between money and meaning",
      "who pays for beauty — and what they expect in return",
    ]],
    [/technique|innovation|skill|mastery|virtuos|brushstroke/i, [
      "the relentless pursuit of craft",
      "what mastery actually looks like up close",
      "the tension between skill and expression",
    ]],
    [/mystery|enigma|unknown|uncertain|unresolved/i, [
      "the power of what we don't know",
      "uncertainty as a creative force",
      "the questions that refuse to close",
    ]],
  ];

  for (const [pattern, pool] of facetPools) {
    if (pattern.test(desc)) {
      return pool[Math.abs(seed) % pool.length];
    }
  }

  // Fallback: derive from phase (expanded)
  const phaseFallbacks: Record<NarrativePhase, string[]> = {
    orientation: [
      "a first glimpse of the question",
      "the opening frame of the story",
      "where the inquiry begins",
    ],
    rising: [
      "a deepening complexity",
      "a new dimension of the question",
      "the thread as it tightens",
    ],
    climax: [
      "the heart of the matter",
      "where the question becomes undeniable",
      "the fullest expression of the theme",
    ],
    reflection: [
      "a final perspective",
      "the view from the other side",
      "what remains when the drama settles",
    ],
  };
  const pool = phaseFallbacks[phase];
  return pool[Math.abs(seed) % pool.length];
}

function generateConnection(
  facet: string,
  question: NarrativeQuestion,
  exhibit: ExhibitData,
  stopIndex: number,
): NarrativeBeats["connection"] {
  const qShort = question.shortForm;
  const artist = exhibit.artist || "the artist";
  const period = exhibit.period || "";

  // STRUCTURAL ENTROPY FIX (R4): Add generation salt for cross-tour variety
  const _connSalt = Math.floor(Date.now() / 600_000);
  const seed = (exhibit.title || "").split("").reduce(
    (acc, ch, i) => acc + ch.charCodeAt(0) * (i + 1), 0,
  ) + stopIndex * 17 + _connSalt;
  const pick = (arr: string[]) => arr[Math.abs(seed) % arr.length];

  // Only quote the central question explicitly on the first and last references.
  // For middle stops, allude to "our thread" or "the question" without repeating
  // the exact wording — the visitor remembers it, and over-quoting is patronizing.
  const explicitTemplates = [
    `You can see it here too — ${facet}. ${artist} was working through the same question, whether they knew it or not.`,
    `This is about ${facet}. And once you see it, the whole piece changes.`,
    `Here's how this speaks to ${facet}. It's not subtle — but it's honest.`,
    `This is where ${facet} becomes real. Not abstract, not theory — right here in the material.`,
    `Our question — ${qShort} — shows up here as ${facet}. Look for it in the details.`,
    `${facet}. That's the thread. And ${artist} pulled it tighter than anyone else in this room.`,
    `Everything about this piece points to ${facet}. The composition, the scale, the choice of moment.`,
  ];
  const implicitTemplates = [
    `Here it comes down to ${facet}. Same thread, different voice. Notice how the meaning deepens each time.`,
    `Different piece, different century — but look: ${facet} again. It doesn't let go. Ask yourself why it echoes.`,
    `This one's about ${facet}. Quietly, but it's there if you know where to look. And now you do.`,
    `See how this is also about ${facet}? The question keeps finding new shapes — and each one reveals something.`,
    `There it is again — ${facet}. Running underneath everything like a bass note. Feel it building.`,
    `The thread continues: ${facet}. But here it carries a different weight. Heavier. More honest.`,
    `Same question, different answer: ${facet} shows up here, but ${artist} reads it differently. Who's closer to the truth?`,
    `You might not expect ${facet} in something like this. But that's what makes the connection real — and surprising.`,
    `Here the story of ${facet} gets complicated. That's where it gets interesting — when the easy answers break down.`,
    `${facet} — but not the version you saw two stops ago. This one talks back. And it has a point.`,
  ];

  // STRUCTURAL ENTROPY FIX (R11): Was always explicit at stops 0, 4+,
  // implicit at 1-3. This created a predictable rhythm pattern. Now the
  // switchover varies: stops 0 and last are always explicit (anchors),
  // but the middle boundary shifts so the repeating visitor doesn't
  // hear the same explicit/implicit handoff every time.
  const switchStop = 3 + Math.floor(Math.random() * 2); // 3 or 4
  const isExplicit = stopIndex === 0 || stopIndex >= switchStop;
  const pool = isExplicit ? explicitTemplates : implicitTemplates;

  return {
    text: pick(pool),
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
  stopIndex: number = 0,
): NarrativeBeats["reflection"] {
  if (isLast) {
    // EXPANDED: Was 4, guaranteed repeat by tour 5. Now 8.
    const lastPool = [
      "That's the last one. Take a moment if you want. Let the meaning settle.",
      "We end here. No rush. Carry what resonates. Leave what doesn't.",
      "That's where we leave it. One last look — then carry it with you.",
      "This is where the tour ends, but the meaning doesn't have to. Carry it with you.",
      "The last piece. Take a moment. Not because the museum runs out — because this is the right place to pause.",
      "We could keep going, but everything led here. This is where the story wants to stop. Let it settle.",
      "There's no grand finale. Just this — quiet, real, and full of meaning. Let that resonate.",
      "One more breath. Look at it once more. Take a moment. What you carry from here is yours.",
    ];
    const seed = (exhibit.title || "").length;
    return {
      text: lastPool[seed % lastPool.length],
      bridgesToNext: false,
    };
  }

  // STRUCTURAL ENTROPY FIX (R5): Same generation salt as hook selection
  // so reflections rotate across tours for the same exhibit.
  const _reflectionSalt = Math.floor(Date.now() / 600_000);
  const seed = (exhibit.title || "").split("").reduce(
    (acc, ch, i) => acc + ch.charCodeAt(0) * (i + 1), 0,
  ) + stopIndex * 31 + _reflectionSalt;

  const PHASE_REFLECTIONS: Record<NarrativePhase, string[]> = {
    orientation: [
      "Hold that thought — it'll come back around. Imagine where this thread leads.",
      "That's just the opening. The thread starts here. Feel it? Something's building.",
      "Remember this one. You'll see why in a few minutes. Notice how it lingers.",
      "Let that settle. We're building toward something real and honest.",
      "Keep that image in mind. It's going to matter later — can you feel it?",
      "First piece of the puzzle. Look closely. The picture gets clearer from here.",
    ],
    rising: [
      "It gets more interesting from here. Something's building — can you feel it? Look closer.",
      "There's more to this thread. We're getting closer to the heart of it. Notice the pattern.",
      "See how that connects? It deepens from here. Keep that question in mind — the mystery builds.",
      "We're getting somewhere real. The next one pushes further into the mystery. Imagine what's coming.",
      "That one opened a door. Let's walk through it — what's waiting is worth it. Feel the tension.",
      "Notice the pattern forming? It keeps going. And it leads somewhere real and honest.",
      "Something's building — you'll feel it at the next stop. Trust the thread. It connects.",
      "Hold onto that tension. It's going somewhere — and the answer is close. Can you feel it?",
    ],
    climax: [
      "Take a moment with that one. This is the peak — everything we saw before was building toward this. Feel it.",
      "This is the one I wanted to show you. The heart of it. The reason we took the journey to get here.",
      "Stay here a second. Let it land. This is the heart of what we came to see. Notice every detail.",
      "That's the heart of it. Everything led here. Feel the weight of that. Let the meaning settle.",
      "No rush. Take a moment. This one deserves the pause. Let the meaning settle before we move on.",
      "Everything we saw before was setting up this moment. Notice how it all connects now. Feel that?",
      "Breathe. Take a moment. That was the peak. We come down from here — but you'll carry this with you.",
    ],
    reflection: [
      "One last look before we go. Notice how you feel now compared to when we started.",
      "No rush here. This is the unwinding. Let the meaning settle — take a moment.",
      "We're easing out. Let the meaning settle. What will you carry with you?",
      "Almost done. But there's one more thought — one last connection to make.",
      "The pieces are all in place now. See how they fit? That's the real revelation.",
      "We've come a long way. This is where it starts to make sense. Feel the full circle.",
    ],
  };

  const options = PHASE_REFLECTIONS[phase];
  return {
    text: options[Math.abs(seed) % options.length],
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
  let hookVariety = Math.min(100, Math.round((uniqueHooks.size / Math.min(n, 5)) * 100));
  if (uniqueHooks.size <= 1 && n > 2) {
    issues.push("All hooks are the same type — tour openings feel repetitive");
    suggestions.push("Mix question hooks with scene-setting and tension hooks");
  }
  // Penalize identical hook *text* (not just type)
  const hookTexts = beats.map(b => b.hook.text);
  const uniqueHookTexts = new Set(hookTexts);
  if (uniqueHookTexts.size < n) {
    const repeats = n - uniqueHookTexts.size;
    hookVariety = Math.max(0, hookVariety - repeats * 10);
    issues.push(`${repeats} duplicate hook text(s) — same words repeated at different stops`);
    suggestions.push("Expand hook template pools to prevent textual repetition");
  }
  // Penalize identical reflection text
  const reflTexts = beats.map(b => b.reflection.text);
  const uniqueReflTexts = new Set(reflTexts);
  if (uniqueReflTexts.size < n) {
    const repeats = n - uniqueReflTexts.size;
    hookVariety = Math.max(0, hookVariety - repeats * 8);
    issues.push(`${repeats} duplicate reflection text(s) — reflections feel copy-pasted`);
    suggestions.push("Expand reflection template pools per phase");
  }
  // Penalize identical connection text
  const connTexts = beats.map(b => b.connection.text);
  const uniqueConnTexts = new Set(connTexts);
  if (uniqueConnTexts.size < n) {
    const repeats = n - uniqueConnTexts.size;
    hookVariety = Math.max(0, hookVariety - repeats * 8);
    issues.push(`${repeats} duplicate connection text(s)`);
    suggestions.push("Use exhibit-specific seeds for connection template selection");
  }

  // ── 5b. Foreshadow-payoff check (bonus within hook variety) ────────
  // Rising-phase hooks should plant questions (foreshadowing) that the
  // climax phase addresses. Check that at least one rising hook is a
  // "question" type — if so, bonus; if not, mild penalty.
  const risingIndices = phases
    .map((p, i) => (p === "rising" ? i : -1))
    .filter(i => i >= 0);
  const risingQuestionHooks = risingIndices.filter(
    i => i < beats.length && beats[i].hook.type === "question",
  );
  if (risingIndices.length > 0 && risingQuestionHooks.length === 0) {
    hookVariety = Math.max(0, hookVariety - 10);
    suggestions.push("Place at least one question hook in the rising phase for foreshadowing");
  } else if (risingQuestionHooks.length >= 2) {
    hookVariety = Math.min(100, hookVariety + 5); // bonus for strong foreshadowing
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

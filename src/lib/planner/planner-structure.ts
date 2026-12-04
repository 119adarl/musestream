/**
 * Planner Structure — Post-visit continuity, three-act structure, guide memory
 * references, inflection moments, cognitive load, imagination prompts,
 * temporal immediacy, guide confidence, and attention resets.
 * Extracted from tour-planner.ts (ARCH-05).
 */

import type { Language } from "../i18n/languages";
import type {
  PostVisitContinuity, PostVisitActionKind,
  TourActNumber, TourAct, TourActStructure,
  GuideMemoryReference, GuideMemoryTrigger,
  InflectionMoment, InflectionDomain,
  CognitiveLoadProfile, CognitiveAdjustment,
  ImaginationPrompt, ImaginationKind,
  TemporalImmediacy, ImmediacyAnchor,
  GuideConfidence, ConfidenceLevel as TourConfidenceLevel,
  AttentionReset,
  SpatialCueKind, SpatialNarrative,
  NarrativeRole, EmotionalTone, EmotionalIntent, RhythmProfile,
} from "@/types/tour";
import {
  POST_VISIT_ACTION_KINDS, TOUR_ACT_LABELS,
  ACT_ALLOWED_ROLES, validateTourActs,
  CONFIDENCE_LEVELS, IMMEDIACY_ANCHORS,
  IMAGINATION_KINDS, COGNITIVE_ADJUSTMENTS,
} from "@/types/tour";
import type { ExhibitData, PlannedStop, TourTheme, NarrativePhase } from "./planner-types";

// =============================================================================
// POST-VISIT CONTINUITY — One small action after leaving
// =============================================================================

/**
 * Theme-aware post-visit action templates.
 * Each entry has a theme pattern and pools for each action kind.
 */
const POST_VISIT_TEMPLATES: {
  themePattern: RegExp;
  actions: { kind: PostVisitActionKind; subject: string; spokenText: string; narrativeConnection: string }[];
}[] = [
  {
    themePattern: /human.condition|portrait|identity|self/i,
    actions: [
      {
        kind: "observation",
        subject: "noticing faces on the way home",
        spokenText: "On your way home, look at the first three faces you pass. Really look — the way the artists in there did. You'll see something you normally miss.",
        narrativeConnection: "Carries the tour's attention to human expression into the real world.",
      },
      {
        kind: "conversation-starter",
        subject: "asking someone what they'd paint",
        spokenText: "Ask someone tonight: if you could have your portrait painted, what would you want it to say about you? The answers are always surprising.",
        narrativeConnection: "Extends the tour's exploration of identity into personal conversation.",
      },
    ],
  },
  {
    themePattern: /power|empire|politics|authority|ruler/i,
    actions: [
      {
        kind: "thought",
        subject: "who builds monuments today",
        spokenText: "Here's something to sit with: everything we saw in there was made to impress. On the walk home, ask yourself — what are we building today that's meant to do the same thing?",
        narrativeConnection: "Connects historical power displays to contemporary equivalents.",
      },
      {
        kind: "observation",
        subject: "spotting power symbols in the city",
        spokenText: "Before you get home, look up at one building and ask: who paid for that, and what did they want you to feel? Same question the artists were answering.",
        narrativeConnection: "Transfers the tour's lens on power into urban observation.",
      },
    ],
  },
  {
    themePattern: /innovat|technique|craft|making|material/i,
    actions: [
      {
        kind: "observation",
        subject: "noticing craft in everyday objects",
        spokenText: "Next time you pick up something well-made — a cup, a chair, a jacket — turn it over and look at how it's joined. Someone made a decision there, just like the artists did.",
        narrativeConnection: "Extends the tour's appreciation of craft into daily life.",
      },
      {
        kind: "thought",
        subject: "what skill means without machines",
        spokenText: "Think about this: almost everything we saw was made by hand, with no undo button. What does that change about how you see it?",
        narrativeConnection: "Deepens the tour's theme of human making beyond the gallery.",
      },
    ],
  },
  {
    themePattern: /sacred|faith|spirit|ritual|belief/i,
    actions: [
      {
        kind: "thought",
        subject: "what you'd build for something you believe in",
        spokenText: "Here's a question to carry home: if you believed in something enough to build for it, what would you make? Not a church — something personal.",
        narrativeConnection: "Personalizes the tour's exploration of faith and devotion.",
      },
    ],
  },
  {
    themePattern: /nature|landscape|environment|garden/i,
    actions: [
      {
        kind: "observation",
        subject: "pausing outside to really see the sky",
        spokenText: "Step outside and look up — just for ten seconds. The sky right now is doing something no painter could capture. That's the point.",
        narrativeConnection: "Bridges the tour's landscape theme to the visitor's immediate environment.",
      },
    ],
  },
];

/**
 * Generic fallback templates.
 */
const POST_VISIT_FALLBACK: { kind: PostVisitActionKind; subject: string; spokenText: string; narrativeConnection: string }[] = [
  {
    kind: "thought",
    subject: "what stayed with you most",
    spokenText: "Tonight, before you sleep, ask yourself: which piece is still in your head? Don't think about why — just notice which one stuck.",
    narrativeConnection: "Invites the visitor to let the tour's narrative settle naturally.",
  },
  {
    kind: "conversation-starter",
    subject: "sharing one thing you noticed",
    spokenText: "Tell someone about one thing you saw today — not the famous one, the one that surprised you. Their reaction will tell you something about both of you.",
    narrativeConnection: "Turns the tour's discoveries into social connection.",
  },
  {
    kind: "observation",
    subject: "seeing art in something ordinary",
    spokenText: "On the way home, find one ordinary thing that reminds you of something in the museum. A colour, a shape, a mood. That's the tour working.",
    narrativeConnection: "Extends the tour's visual attention into everyday perception.",
  },
];

/**
 * Generate the post-visit continuity action for a tour.
 */
export function generatePostVisitContinuity(
  theme: TourTheme,
): PostVisitContinuity {
  const themeText = [theme.id, theme.name, theme.centralQuestion, ...theme.keywords].join(" ");

  let pool = POST_VISIT_FALLBACK;
  for (const entry of POST_VISIT_TEMPLATES) {
    if (entry.themePattern.test(themeText)) {
      pool = entry.actions;
      break;
    }
  }

  // Pick based on theme id hash for determinism
  const hash = theme.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const action = pool[hash % pool.length];

  return {
    kind: action.kind,
    spokenText: action.spokenText,
    subject: action.subject,
    narrativeConnection: action.narrativeConnection,
  };
}

// =============================================================================
// THREE-ACT STRUCTURE — Assign every stop to an act and build act boundaries
// =============================================================================

/**
 * Determine the ideal act-boundary split for a list of stops.
 *
 * Strategy:
 *   - Act I  gets ~20-25% of stops (minimum 1): orientation + first seeds.
 *   - Act II gets ~45-55% of stops (minimum 1): the dramatic core.
 *   - Act III gets the remainder (minimum 1): meaning, climax, cooldown.
 *
 * We also consult narrative roles to nudge boundaries:
 *   - orientation/foreshadowing prefer Act I.
 *   - contrast/deep-dive prefer Act II.
 *   - emotional-peak/synthesis/cooldown prefer Act III.
 *
 * Returns [endOfActI, endOfActII] where the indices are the last stop
 * index (0-based, inclusive) of each act.  Act III runs from endOfActII+1
 * to the last stop.
 */
export function computeActBoundaries(
  roles: NarrativeRole[],
  totalStops: number,
): [number, number] {
  if (totalStops <= 2) {
    // Degenerate: 1 stop per act is impossible.  Best effort.
    if (totalStops === 1) return [0, 0]; // all in act 1 (validation will flag)
    return [0, 0]; // act I = stop 0, act II = nothing useful, act III = stop 1
  }
  if (totalStops === 3) return [0, 1, 2] as unknown as [number, number]; // 1 each

  // Rough proportional split
  const rawAct1End = Math.max(0, Math.round(totalStops * 0.22) - 1);
  const rawAct2End = Math.max(rawAct1End + 1, Math.round(totalStops * 0.7) - 1);

  // Nudge act 1 boundary: extend if the next stop is still foreshadowing
  let act1End = rawAct1End;
  while (
    act1End + 1 < totalStops - 2 &&
    (roles[act1End + 1] === "foreshadowing" || roles[act1End + 1] === "orientation")
  ) {
    act1End++;
  }

  // Nudge act 2 boundary: pull back if the next stop is emotional-peak/synthesis/cooldown
  let act2End = Math.max(act1End + 1, rawAct2End);
  while (
    act2End > act1End + 1 &&
    (roles[act2End] === "emotional-peak" || roles[act2End] === "synthesis" || roles[act2End] === "cooldown")
  ) {
    act2End--;
  }

  // Ensure Act III has at least 1 stop
  if (act2End >= totalStops - 1) {
    act2End = totalStops - 2;
  }
  // Ensure Act II has at least 1 stop
  if (act1End >= act2End) {
    act1End = Math.max(0, act2End - 1);
  }

  return [act1End, act2End];
}

/**
 * Spoken transitions between acts.
 * These are delivered when crossing from one act to the next.
 */
const ACT_TRANSITION_TEMPLATES: Record<string, string[]> = {
  "1→2": [
    "Now that you know where we are — and why — let's go deeper.",
    "You have the map. Now let's explore the territory.",
    "That was our invitation. What follows is the real story.",
    "Good — you're oriented. Now the tour begins in earnest.",
  ],
  "2→3": [
    "We've seen the contrasts and the tensions. Now it's time to ask what it all means.",
    "The pieces are on the table. Let's see what picture they form.",
    "We've challenged assumptions. Now let's find meaning.",
    "That was the tension. What comes next is the release.",
  ],
};

/**
 * Build the complete three-act structure for a list of stops.
 * Assigns tourAct to each stop and returns the TourActStructure.
 */
export function buildActStructure(
  stops: PlannedStop[],
): TourActStructure {
  const roles = stops.map(s => s.narrativeRole);
  const totalStops = stops.length;

  const [act1End, act2End] = computeActBoundaries(roles, totalStops);

  // Assign tourAct to each stop
  for (let i = 0; i < totalStops; i++) {
    if (i <= act1End) {
      stops[i].tourAct = 1;
    } else if (i <= act2End) {
      stops[i].tourAct = 2;
    } else {
      stops[i].tourAct = 3;
    }
  }

  // Pick spoken transitions (deterministic via stop count hash)
  const hashSeed = totalStops * 7 + roles.length;
  const trans12 = ACT_TRANSITION_TEMPLATES["1→2"];
  const trans23 = ACT_TRANSITION_TEMPLATES["2→3"];

  const acts: [TourAct, TourAct, TourAct] = [
    {
      act: 1,
      label: TOUR_ACT_LABELS[1].label,
      description: TOUR_ACT_LABELS[1].description,
      startStopIndex: 0,
      endStopIndex: act1End,
      stopCount: act1End + 1,
      spokenTransition: undefined, // Act I has no preceding transition
    },
    {
      act: 2,
      label: TOUR_ACT_LABELS[2].label,
      description: TOUR_ACT_LABELS[2].description,
      startStopIndex: act1End + 1,
      endStopIndex: act2End,
      stopCount: act2End - act1End,
      spokenTransition: trans12[hashSeed % trans12.length],
    },
    {
      act: 3,
      label: TOUR_ACT_LABELS[3].label,
      description: TOUR_ACT_LABELS[3].description,
      startStopIndex: act2End + 1,
      endStopIndex: totalStops - 1,
      stopCount: totalStops - act2End - 1,
      spokenTransition: trans23[(hashSeed + 3) % trans23.length],
    },
  ];

  return { acts, totalStops };
}

/**
 * After act assignment, repair any narrative-role / act misalignment.
 * Strategy: if a stop's role isn't allowed in its act, swap it with
 * the most suitable allowed role that preserves meaning.
 */
export function repairActRoleAlignment(stops: PlannedStop[]): void {
  for (const stop of stops) {
    const allowed = ACT_ALLOWED_ROLES[stop.tourAct];
    if (!allowed.includes(stop.narrativeRole)) {
      // Pick the best replacement from allowed roles
      const preferred: Record<NarrativeRole, NarrativeRole[]> = {
        "orientation": ["orientation", "foreshadowing", "deep-dive"],
        "foreshadowing": ["foreshadowing", "deep-dive", "contrast"],
        "deep-dive": ["deep-dive", "contrast", "foreshadowing"],
        "contrast": ["contrast", "deep-dive", "foreshadowing"],
        "emotional-peak": ["emotional-peak", "synthesis", "deep-dive"],
        "synthesis": ["synthesis", "emotional-peak", "deep-dive"],
        "cooldown": ["cooldown", "synthesis", "deep-dive"],
      };
      const candidates = preferred[stop.narrativeRole] || [];
      const replacement = candidates.find(r => allowed.includes(r)) || allowed[0];
      stop.narrativeRoleExplanation =
        `[Repaired: "${stop.narrativeRole}" → "${replacement}" for Act ${stop.tourAct} alignment] ` +
        stop.narrativeRoleExplanation;
      stop.narrativeRole = replacement;
    }
  }
}

// =============================================================================
// INTRA-TOUR GUIDE MEMORY — Subtle callbacks to earlier moments
// =============================================================================

/**
 * Spoken templates for each trigger type.
 * Placeholders:
 *   {exhibit}  — title of the earlier exhibit
 *   {detail}   — a vivid detail from the earlier stop
 *
 * All templates are written in shared-experience language, never surveillance.
 */
const MEMORY_REACTION_TEMPLATES: string[] = [
  "You lingered back there — and this connects to why.",
  "Remember how the room felt at \"{exhibit}\"? Hold that feeling here.",
  "That pause you took earlier? This is the answer to it.",
  "Something shifted back at \"{exhibit}.\" Let's follow that thread.",
  "Earlier, the air changed. This is where that change leads.",
];

const MEMORY_QUESTION_TEMPLATES: string[] = [
  "That question from earlier? This is where it starts to make sense.",
  "We circled something back at \"{exhibit}.\" Now we're landing on it.",
  "Remember wondering about that? Stand here — the answer is in front of you.",
  "The question we left open is answered by what you're seeing now.",
  "Earlier, something didn't quite resolve. This is its resolution.",
];

const MEMORY_CHOICE_TEMPLATES: string[] = [
  "The path you chose earlier brought us here — and it matters.",
  "Because of what you picked back there, this lands differently.",
  "Your earlier choice shaped what we're about to see together.",
  "That decision echoes here. You'll see why in a moment.",
  "The thread from your choice weaves right into this moment.",
];

const MEMORY_TEMPLATES: Record<GuideMemoryTrigger, string[]> = {
  reaction: MEMORY_REACTION_TEMPLATES,
  question: MEMORY_QUESTION_TEMPLATES,
  choice: MEMORY_CHOICE_TEMPLATES,
};

/**
 * Narrative reasons per trigger type (internal, not shown to visitor).
 */
const MEMORY_NARRATIVE_REASONS: Record<GuideMemoryTrigger, string[]> = {
  reaction: [
    "Connects an earlier emotional moment to a new revelation, deepening the arc.",
    "Uses the visitor's body-language memory to make the current stop personal.",
    "Bridges two emotionally similar stops, reinforcing the tour's thematic spine.",
  ],
  question: [
    "Resolves earlier curiosity, rewarding the visitor's engagement.",
    "Creates a satisfying callback loop that makes the tour feel intentional.",
    "Demonstrates that the guide was listening and the tour adapts.",
  ],
  choice: [
    "Validates the visitor's agency by showing consequences of their decision.",
    "Makes the tour feel bespoke — the path they chose has narrative weight.",
    "Reinforces that choices within the tour shape the experience.",
  ],
};

/**
 * Select which stops get a guide-memory reference (max 3).
 *
 * Strategy:
 *   - Never on the first 2 stops (nothing to reference yet).
 *   - Prefer stops in Act II and Act III (the payoff acts).
 *   - Prefer stops whose narrativeRole is deep-dive, synthesis, or emotional-peak.
 *   - No two consecutive memory stops.
 *   - Rotate through trigger types for variety.
 */
export function selectGuideMemorySlots(
  stops: PlannedStop[],
): Map<number, { trigger: GuideMemoryTrigger; refIndex: number }> {
  const slots = new Map<number, { trigger: GuideMemoryTrigger; refIndex: number }>();
  if (stops.length < 4) return slots; // Not enough stops for meaningful memory

  // Score each candidate stop (index ≥ 2)
  const PREFERRED_ROLES: NarrativeRole[] = ["deep-dive", "synthesis", "emotional-peak", "contrast"];
  const candidates: { index: number; score: number }[] = [];
  for (let i = 2; i < stops.length; i++) {
    let score = 0;
    if (PREFERRED_ROLES.includes(stops[i].narrativeRole)) score += 3;
    if (stops[i].tourAct >= 2) score += 2; // Act II or III
    if (stops[i].emotionalIntent === "reflection" || stops[i].emotionalIntent === "intimacy") score += 2;
    // Prefer mid-to-late tour
    score += Math.floor((i / stops.length) * 3);
    candidates.push({ index: i, score });
  }

  // Sort by score desc, pick up to 3 with no-consecutive constraint
  candidates.sort((a, b) => b.score - a.score);

  const triggers: GuideMemoryTrigger[] = ["reaction", "question", "choice"];
  let triggerIdx = 0;
  let lastSlotIdx = -3; // sentinel

  for (const cand of candidates) {
    if (slots.size >= 3) break;
    if (cand.index - lastSlotIdx < 2) continue; // no consecutive

    // Pick a reference stop — prefer a stop with high emotional intensity
    // from the first half of stops before this one
    const eligibleRefs = stops
      .slice(0, cand.index)
      .map((s, ri) => ({
        ri,
        score:
          (PREFERRED_ROLES.includes(s.narrativeRole) ? 2 : 0) +
          (s.emotionalIntent === "awe" || s.emotionalIntent === "tension" ? 2 : 1),
      }))
      .sort((a, b) => b.score - a.score);
    const refIndex = eligibleRefs.length > 0 ? eligibleRefs[0].ri : 0;

    const trigger = triggers[triggerIdx % triggers.length];
    slots.set(cand.index, { trigger, refIndex });
    triggerIdx++;
    lastSlotIdx = cand.index;
  }

  return slots;
}

/**
 * Generate a GuideMemoryReference for a stop.
 */
export function generateGuideMemoryReference(
  trigger: GuideMemoryTrigger,
  refIndex: number,
  currentIndex: number,
  refStop: PlannedStop,
): GuideMemoryReference {
  const templates = MEMORY_TEMPLATES[trigger];
  const reasons = MEMORY_NARRATIVE_REASONS[trigger];

  // Pick template based on position hash for determinism
  const hash = (currentIndex * 7 + refIndex * 13) % templates.length;
  let spokenText = templates[hash];

  // Fill placeholders if present
  spokenText = spokenText.replace("{exhibit}", refStop.exhibit.title);
  if (refStop.vividDetail) {
    spokenText = spokenText.replace("{detail}", refStop.vividDetail);
  }

  const reasonIdx = (currentIndex + refIndex) % reasons.length;

  return {
    trigger,
    referenceStopIndex: refIndex,
    spokenText,
    narrativeReason: reasons[reasonIdx],
  };
}

// =============================================================================
// INFLECTION MOMENTS — Stops that mark a turning point
// =============================================================================

/**
 * Content-aware inflection detectors.
 * Each entry maps a regex on exhibit text to a domain and template.
 *
 * Templates use backward-looking afterReveal language per the rules.
 */
const INFLECTION_TEMPLATES: {
  pattern: RegExp;
  domain: InflectionDomain;
  beforeReveal: string;
  afterReveal: string;
  whyItMattered: string;
}[] = [
  // Art domain — stylistic / conceptual breaks
  {
    pattern: /\b(impressionist|impressionism|post-impressionist|cubis[mt]|abstract|expressionist|fauvism|futuris[mt]|dada|surrealis[mt]|minimalis[mt]|pop art|avant[- ]garde|modern(?:ist|ism))\b/i,
    domain: "art",
    beforeReveal: "Take your time with this. Notice how it feels different from what came before.",
    afterReveal: "What you just saw broke every rule that existed when it was made. This wasn't evolution — it was rupture.",
    whyItMattered: "Everything that came after had to define itself in relation to this moment. The old rules were gone, and nobody could pretend otherwise.",
  },
  {
    pattern: /\b(first|earliest|pioneer|broke with|revolutioni[sz]e|radical departure|unprecedented|nothing like it)\b/i,
    domain: "art",
    beforeReveal: "Look at this for a moment before I say anything. Just look.",
    afterReveal: "Now that you've seen it — this was the first time anyone did this. What feels normal to us was once unthinkable.",
    whyItMattered: "This single work opened a door that an entire generation of artists walked through. Without it, the next century of art looks completely different.",
  },
  // History domain — political / social pivots
  {
    pattern: /\b(revolution|uprising|independence|emancipation|liberation|reform|abolition|suffrage|constitution|treaty|armistice|declaration)\b/i,
    domain: "history",
    beforeReveal: "Stand with this piece for a moment. It was made at a time when the world was about to change.",
    afterReveal: "What you just saw was made on one side of a line that history drew right through this moment. The world before and after were not the same place.",
    whyItMattered: "The political order that followed was built on the ashes of what came before. This object is a witness to that hinge.",
  },
  {
    pattern: /\b(war|battle|siege|conflict|conquest|invasion|occupation|resistance|exile|refugee)\b/i,
    domain: "history",
    beforeReveal: "This was made during a time of conflict. Let it settle before I explain.",
    afterReveal: "Now you know what this looked like in the middle of it — before anyone knew how it would end. That uncertainty is what you just felt.",
    whyItMattered: "The outcome reshaped borders, languages, and identities. This object survived the very forces that were trying to destroy what it represented.",
  },
  // Culture domain — shifts in values, consciousness
  {
    pattern: /\b(sacred|secular|enlightenment|reformation|renaissance|counter[- ]reformation|colonial|post[- ]colonial|globaliz|identity|gender|race|class|democratiz)\b/i,
    domain: "culture",
    beforeReveal: "This piece carries more weight than it looks. Sit with it for a second.",
    afterReveal: "What you just experienced was made at the exact moment a culture decided to believe something different about itself. That shift is in every detail.",
    whyItMattered: "A whole society's understanding of the world pivoted here. The values we take for granted now were radical when this was made.",
  },
  {
    pattern: /\b(taboo|censored|banned|controversial|scandal|shock|provocat|transgress|forbidden|outrage)\b/i,
    domain: "culture",
    beforeReveal: "This caused an uproar when it was first shown. See if you can tell why.",
    afterReveal: "Now that you've seen it — this was the work that forced people to confront something they'd been avoiding. The controversy wasn't about art. It was about identity.",
    whyItMattered: "The conversation this started never really ended. It's still shaping how we think about what art is allowed to do.",
  },
];

/**
 * Fallback inflection templates when no pattern matches.
 */
const INFLECTION_FALLBACKS: {
  domain: InflectionDomain;
  beforeReveal: string;
  afterReveal: string;
  whyItMattered: string;
}[] = [
  {
    domain: "art",
    beforeReveal: "There's something about this piece that's easy to miss. Don't rush — let it work.",
    afterReveal: "What you just saw was a turning point, even if it didn't announce itself. After this, the conversation changed.",
    whyItMattered: "Artists who came after couldn't unsee what this piece had shown. It redefined what was possible.",
  },
  {
    domain: "history",
    beforeReveal: "This was created at a moment when nothing was certain. That tension is in the work.",
    afterReveal: "Now that you've seen it — this object sat at the centre of a historical pivot. The world it was made for was already disappearing.",
    whyItMattered: "What replaced it was built partly in response to what you're looking at. History is full of these quiet hinges.",
  },
  {
    domain: "culture",
    beforeReveal: "This piece reflects a set of beliefs that were about to change forever.",
    afterReveal: "Having seen it — you now understand the last moment before that change. The old world is right there in front of you.",
    whyItMattered: "The cultural shift that followed reshaped how people saw themselves and each other. This object is the before photo.",
  },
];

/**
 * Select which stops get an inflection moment (1–2).
 *
 * Strategy:
 *   - Score each stop by exhibit content matching inflection patterns.
 *   - Prefer deep-dive, contrast, or emotional-peak roles.
 *   - Prefer Act II or early Act III.
 *   - When selecting 2, ensure different domains.
 *   - Never the first or last stop.
 */
export function selectInflectionSlots(
  stops: PlannedStop[],
): Map<number, InflectionDomain> {
  const slots = new Map<number, InflectionDomain>();
  if (stops.length < 4) return slots;

  const PREFERRED_ROLES: NarrativeRole[] = ["deep-dive", "contrast", "emotional-peak"];
  const candidates: { index: number; score: number; domain: InflectionDomain }[] = [];

  for (let i = 1; i < stops.length - 1; i++) { // skip first and last
    const s = stops[i];
    const text = [s.exhibit.title, s.exhibit.description, s.exhibit.significance, s.exhibit.artist]
      .filter(Boolean).join(" ");

    // Check each template for a match
    let bestScore = 0;
    let bestDomain: InflectionDomain = "art";

    for (const tmpl of INFLECTION_TEMPLATES) {
      if (tmpl.pattern.test(text)) {
        let score = 5; // base for pattern match
        if (PREFERRED_ROLES.includes(s.narrativeRole)) score += 3;
        if (s.tourAct === 2) score += 2;
        if (s.tourAct === 3 && s.narrativeRole !== "cooldown") score += 1;
        if (s.emotionalIntent === "awe" || s.emotionalIntent === "tension") score += 1;
        // Rich description helps
        if ((s.exhibit.description || "").length > 150) score += 1;

        if (score > bestScore) {
          bestScore = score;
          bestDomain = tmpl.domain;
        }
      }
    }

    // Even without a pattern match, high-scoring stops can get a fallback
    if (bestScore === 0) {
      let score = 0;
      if (PREFERRED_ROLES.includes(s.narrativeRole)) score += 3;
      if (s.tourAct === 2) score += 2;
      if (s.emotionalIntent === "awe" || s.emotionalIntent === "tension") score += 2;
      if ((s.exhibit.significance || "").length > 50) score += 1;
      bestScore = score;
      // Pick fallback domain based on exhibit content heuristics
      const lowerText = text.toLowerCase();
      if (/\b(style|technique|movement|composition|palette)\b/.test(lowerText)) {
        bestDomain = "art";
      } else if (/\b(society|belief|value|identity|tradition)\b/.test(lowerText)) {
        bestDomain = "culture";
      } else {
        bestDomain = "history";
      }
    }

    if (bestScore > 0) {
      candidates.push({ index: i, score: bestScore, domain: bestDomain });
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  // Pick 1–2 with different domains when possible
  for (const cand of candidates) {
    if (slots.size >= 2) break;
    // If we already have one, try for a different domain
    if (slots.size === 1) {
      const existingDomain = [...slots.values()][0];
      if (cand.domain === existingDomain) {
        // Try to find a different-domain candidate
        const alt = candidates.find(
          c => c.index !== cand.index && c.domain !== existingDomain && !slots.has(c.index),
        );
        if (alt) {
          slots.set(alt.index, alt.domain);
          break;
        }
      }
    }
    slots.set(cand.index, cand.domain);
  }

  return slots;
}

/**
 * Generate an InflectionMoment for a stop.
 */
export function generateInflectionMoment(
  exhibit: ExhibitData,
  domain: InflectionDomain,
): InflectionMoment {
  const text = [exhibit.title, exhibit.description, exhibit.significance, exhibit.artist]
    .filter(Boolean).join(" ");

  // Try content-aware template
  const match = INFLECTION_TEMPLATES.find(
    t => t.domain === domain && t.pattern.test(text),
  );

  if (match) {
    return {
      domain: match.domain,
      beforeReveal: match.beforeReveal,
      afterReveal: match.afterReveal,
      whyItMattered: match.whyItMattered,
    };
  }

  // Fallback for this domain
  const fb = INFLECTION_FALLBACKS.find(f => f.domain === domain)
    || INFLECTION_FALLBACKS[0];

  return {
    domain: fb.domain,
    beforeReveal: fb.beforeReveal,
    afterReveal: fb.afterReveal,
    whyItMattered: fb.whyItMattered,
  };
}

// =============================================================================
// COGNITIVE LOAD PROFILE — Concept density regulation
// =============================================================================

/**
 * Jargon / concept-heavy indicator words.  More matches = higher density.
 */
const CONCEPT_HEAVY_TERMS =
  /\b(iconograph|allegory|dialectic|paradigm|juxtapos|chiaroscuro|sfumato|tenebrism|provenance|attribution|impasto|contrapposto|vanitas|memento mori|trompe l'oeil|pentiment|sinopia|grisaille|sotto in su|quadratura|symbolism|eschatolog|hermeneutic|semiot|ontolog|epistemolog|phenomenolog|post-?structur|deconstructi|liminal|hegemony|subaltern|discourse|commodity|reification|gestalt|praxis)\b/gi;

/**
 * Metaphor templates keyed by rough exhibit content.
 * Each metaphor grounds abstract content in concrete experience.
 */
const METAPHOR_TEMPLATES: { pattern: RegExp; metaphors: string[] }[] = [
  {
    pattern: /technique|method|process|composition|palette/i,
    metaphors: [
      "Think of this technique like a conversation where both people talk at the same time — layered, not sequential.",
      "Imagine building a house, but starting with the roof. That's what this artist did with colour.",
      "It's like cooking without a recipe — every decision is a response to what just happened.",
    ],
  },
  {
    pattern: /power|authority|politic|empire|state/i,
    metaphors: [
      "Picture a chess game where the board keeps changing shape — that's the power dynamic here.",
      "It's like a family argument that's been going on for centuries, with each generation adding a new grievance.",
      "Think of this as a stage set — everything is arranged to make one person look inevitable.",
    ],
  },
  {
    pattern: /symbol|allegory|meaning|represent|signif/i,
    metaphors: [
      "Every detail here is a word in a language most of us have forgotten — but the grammar still works on us.",
      "Think of this like a map where the landmarks are emotions, not places.",
      "It's like reading a text message from someone who lived five centuries ago — the shorthand is different, but the feelings are the same.",
    ],
  },
  {
    pattern: /perspective|space|depth|dimension|vanishing/i,
    metaphors: [
      "Imagine looking through a window that bends light — that's what this painter did with your eyes.",
      "It's like a magic trick: the flat surface disappears and your brain insists there's a room behind the paint.",
      "Think of it as a stage set where the walls aren't real, but your sense of distance is.",
    ],
  },
  {
    pattern: /light|colour|color|shadow|tone|luminous/i,
    metaphors: [
      "The light here works like a spotlight in a theatre — it tells you where to look and how to feel.",
      "Think of the colours as music: some are loud, some are quiet, and the painting is the whole song.",
      "It's like adjusting the brightness on a screen — small changes shift everything.",
    ],
  },
];

const METAPHOR_FALLBACKS: string[] = [
  "Think of this the way you'd think of a song you can't get out of your head — it works on you before you understand why.",
  "It's like a handshake across centuries — you don't need to speak the same language to feel the grip.",
  "Imagine being in a conversation where you understand the tone perfectly, even though you only catch half the words.",
  "Think of this as a letter that was never meant to be read by you — but it speaks to you anyway.",
];

/**
 * Density reason templates by level.
 */
const DENSITY_REASONS: Record<number, string[]> = {
  1: [
    "Primarily visual content; minimal conceptual scaffolding needed.",
    "This stop is experiential — the object speaks through presence, not explanation.",
  ],
  2: [
    "Light contextual framing; one or two concepts but nothing stacked.",
    "Moderate factual content with straightforward vocabulary.",
  ],
  3: [
    "Several interlocking ideas require careful framing to avoid overload.",
    "Historical context plus interpretive layer — needs a grounding metaphor.",
  ],
  4: [
    "Dense interpretive content with specialised vocabulary — must simplify.",
    "Multiple abstract concepts stacked; terminology reduction is essential.",
  ],
  5: [
    "Extremely concept-heavy — overlapping scholarly debates and technical terms.",
    "Maximum cognitive load; every adjustment must be applied to keep the visitor engaged.",
  ],
};

/**
 * Compute concept density (1–5) for a stop.
 *
 * Factors:
 *   - Number of jargon/concept-heavy terms in exhibit text
 *   - Narrative role (deep-dive = +1, orientation = –1)
 *   - Rhythm profile (immersive = +1, quick-hit = –1)
 *   - Emotional intent (reflection/tension = +1, humor = –1)
 *   - Presence of micro story / inflection moment (each +0.5)
 */
export function computeConceptDensity(stop: PlannedStop): number {
  const text = [
    stop.exhibit.description || "",
    stop.exhibit.significance || "",
    stop.exhibit.visualDetails || "",
    stop.exhibit.period || "",
  ].join(" ");

  // Count jargon matches
  const matches = text.match(CONCEPT_HEAVY_TERMS);
  const jargonCount = matches ? matches.length : 0;

  let density = 1; // base

  // Jargon contribution
  if (jargonCount >= 5) density += 2;
  else if (jargonCount >= 3) density += 1.5;
  else if (jargonCount >= 1) density += 0.5;

  // Narrative role
  if (stop.narrativeRole === "deep-dive") density += 1;
  if (stop.narrativeRole === "contrast") density += 0.5;
  if (stop.narrativeRole === "orientation") density -= 0.5;
  if (stop.narrativeRole === "cooldown") density -= 0.5;

  // Rhythm profile
  if (stop.rhythmProfile === "immersive") density += 0.5;
  if (stop.rhythmProfile === "quick-hit") density -= 0.5;

  // Emotional intent
  if (stop.emotionalIntent === "reflection" || stop.emotionalIntent === "tension") density += 0.5;
  if (stop.emotionalIntent === "humor") density -= 0.5;

  // Optional features adding complexity
  if (stop.microStory) density += 0.5;
  if (stop.inflectionMoment) density += 0.5;

  return Math.max(1, Math.min(5, Math.round(density)));
}

/**
 * Generate a CognitiveLoadProfile for a stop.
 */
export function generateCognitiveLoadProfile(
  stop: PlannedStop,
  stopIndex: number,
): CognitiveLoadProfile {
  const density = computeConceptDensity(stop);

  // Determine adjustments
  const adjustments: CognitiveAdjustment[] = [];
  if (density >= 4) {
    adjustments.push("reduce-terminology", "increase-metaphor");
  }
  if (density >= 3) {
    adjustments.push("shorten-sentences");
  }
  if (density >= 4) {
    adjustments.push("slow-pacing");
  }
  if (density >= 3 && !adjustments.includes("increase-metaphor")) {
    adjustments.push("increase-metaphor");
  }
  if (density >= 2 && stop.rhythmProfile === "immersive") {
    if (!adjustments.includes("add-visual-anchor")) adjustments.push("add-visual-anchor");
  }

  // Metaphor suggestion (required for density ≥ 3)
  let metaphorSuggestion: string | undefined;
  if (density >= 3) {
    const text = [
      stop.exhibit.description || "",
      stop.exhibit.significance || "",
      stop.exhibit.title || "",
    ].join(" ");
    const match = METAPHOR_TEMPLATES.find(t => t.pattern.test(text));
    if (match) {
      metaphorSuggestion = match.metaphors[stopIndex % match.metaphors.length];
    } else {
      metaphorSuggestion = METAPHOR_FALLBACKS[stopIndex % METAPHOR_FALLBACKS.length];
    }
  }

  // Density reason
  const reasonPool = DENSITY_REASONS[density] || DENSITY_REASONS[3];
  const densityReason = reasonPool[stopIndex % reasonPool.length];

  return {
    conceptDensity: density,
    adjustments,
    metaphorSuggestion,
    densityReason,
  };
}

// =============================================================================
// IMAGINATION PROMPTS — Brief invitations to imagine
// =============================================================================

/**
 * Content-aware prompt templates keyed by exhibit content.
 * Each entry carries a kind and prompt options.
 */
const IMAGINATION_TEMPLATES: { pattern: RegExp; kind: ImaginationKind; prompts: string[] }[] = [
  // Sound prompts
  {
    pattern: /battle|war|soldier|sword|cannon|siege/i,
    kind: "sound",
    prompts: [
      "Imagine the sound that filled this scene — steel, shouting, the ground shaking.",
      "For a moment, hear the noise this painting silences.",
      "Listen — imagine what this silence replaced.",
    ],
  },
  {
    pattern: /music|instrument|concert|violin|piano|organ|choir|sing/i,
    kind: "sound",
    prompts: [
      "Imagine the music that filled the room this captures.",
      "For a moment, hear what this painting is trying to play.",
      "Listen — the sound this image makes is still here if you let it.",
    ],
  },
  {
    pattern: /market|crowd|street|festival|feast|celebration/i,
    kind: "sound",
    prompts: [
      "Imagine the noise — voices, laughter, bargaining, life.",
      "For a moment, hear the crowd this scene holds still.",
      "Picture the sound: dozens of conversations layered on top of each other.",
    ],
  },
  {
    pattern: /landscape|sea|ocean|river|storm|rain|wind|forest|garden/i,
    kind: "sound",
    prompts: [
      "Imagine the sound of this place — water, wind, birdsong, silence.",
      "For a moment, hear what the painter heard standing here.",
      "Listen — imagine the wind moving through this scene.",
    ],
  },
  // Past-scene prompts
  {
    pattern: /portrait|face|person|figure|man|woman|child|family/i,
    kind: "past-scene",
    prompts: [
      "Picture the moment just before this — someone arranging their collar, taking a breath.",
      "Imagine walking into the room where this person sat. What does it smell like?",
      "For a moment, picture the life that continued after the sitting ended.",
    ],
  },
  {
    pattern: /ruin|ancient|temple|tomb|archaeological|fragment/i,
    kind: "past-scene",
    prompts: [
      "Picture this when it was whole — painted, crowded, alive.",
      "Imagine the last person who saw this intact. What were they thinking?",
      "For a moment, see the building this fragment belonged to — complete, sunlit, used.",
    ],
  },
  {
    pattern: /studio|artist|workshop|palette|easel|sketch/i,
    kind: "past-scene",
    prompts: [
      "Picture the studio — the mess, the light, the smell of turpentine.",
      "Imagine the artist stepping back from this, squinting, deciding it was done.",
      "For a moment, see the hand that made this, pausing mid-stroke.",
    ],
  },
  // Human-moment prompts
  {
    pattern: /sacred|prayer|church|altar|devotion|faith|worship/i,
    kind: "human-moment",
    prompts: [
      "Feel what it was like to kneel before this — not as art, but as faith.",
      "Imagine the moment someone looked at this and believed it could save them.",
      "For a moment, feel the weight of prayer this object carried.",
    ],
  },
  {
    pattern: /death|mourning|grief|loss|farewell|memorial/i,
    kind: "human-moment",
    prompts: [
      "Feel what it was like to stand here in grief, looking for comfort in beauty.",
      "Imagine the person who commissioned this — what loss drove them here.",
      "For a moment, feel the silence that surrounded this when it mattered most.",
    ],
  },
  {
    pattern: /love|marriage|wedding|couple|embrace|kiss/i,
    kind: "human-moment",
    prompts: [
      "Feel the tenderness this captures — real people, a real moment.",
      "Imagine the warmth between these two. It existed once, exactly like this.",
      "For a moment, feel what it was like to be held the way this painting holds its subjects.",
    ],
  },
];

const IMAGINATION_FALLBACKS: { kind: ImaginationKind; prompts: string[] }[] = [
  {
    kind: "sound",
    prompts: [
      "Imagine the sound this room held when this was first displayed.",
      "For a moment, hear the silence between the artist's brushstrokes.",
      "Listen — picture the quiet footsteps of someone seeing this for the first time.",
    ],
  },
  {
    kind: "past-scene",
    prompts: [
      "Picture the moment this left the artist's hands for the last time.",
      "Imagine the room this was made for — the light, the walls, the audience.",
      "For a moment, see the journey this object took to end up here, in front of you.",
    ],
  },
  {
    kind: "human-moment",
    prompts: [
      "Feel what it was like to make something this beautiful with only your hands.",
      "Imagine the pride — or doubt — the maker felt standing where you're standing now.",
      "For a moment, feel the human intention behind every choice in this object.",
    ],
  },
];

/**
 * Select which stops should receive an imagination prompt.
 *
 * Strategy:
 *   - Score each stop by content-match richness, narrative role
 *     (deep-dive, contrast, emotional-peak preferred), emotional
 *     intent (awe, intimacy, reflection preferred), and act position.
 *   - Pick 2–3 stops, ensuring no consecutive.
 *   - Rotate kinds so the tour uses at least 2 distinct kinds.
 *   - Avoid stops already carrying attention resets (don't overload
 *     breathing-room stops).
 */
export function selectImaginationSlots(
  stops: PlannedStop[],
): { idx: number; kind: ImaginationKind }[] {
  if (stops.length < 3) return [];

  const candidates: { idx: number; score: number; matchedKind: ImaginationKind | null }[] = [];

  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    const text = [
      s.exhibit.title || "",
      s.exhibit.description || "",
      s.exhibit.significance || "",
      s.exhibit.medium || "",
      s.exhibit.objectType || "",
      s.exhibit.culture || "",
    ].join(" ");

    let score = 0;
    let matchedKind: ImaginationKind | null = null;

    // Template match
    const match = IMAGINATION_TEMPLATES.find(t => t.pattern.test(text));
    if (match) {
      score += 3;
      matchedKind = match.kind;
    }

    // Role bonus
    if (s.narrativeRole === "deep-dive" || s.narrativeRole === "emotional-peak") score += 2;
    if (s.narrativeRole === "contrast") score += 1;

    // Emotional intent bonus
    if (s.emotionalIntent === "awe" || s.emotionalIntent === "intimacy") score += 2;
    if (s.emotionalIntent === "reflection") score += 1;

    // Penalty: attention reset stops shouldn't also prompt imagination
    if (s.attentionReset) score -= 3;

    // Penalty: first and last stops (orientation/cooldown)
    if (i === 0 || i === stops.length - 1) score -= 2;

    candidates.push({ idx: i, score, matchedKind });
  }

  candidates.sort((a, b) => b.score - a.score);

  // Pick 2–3, no consecutive, rotate kinds
  const selected: { idx: number; kind: ImaginationKind }[] = [];
  const usedIndices = new Set<number>();
  const kindsUsed = new Set<ImaginationKind>();
  const targetCount = stops.length >= 6 ? 3 : 2;

  for (const c of candidates) {
    if (selected.length >= targetCount) break;
    if (usedIndices.has(c.idx - 1) || usedIndices.has(c.idx + 1)) continue;

    // Determine kind — prefer matched, else rotate to unused kind
    let kind = c.matchedKind;
    if (!kind || kindsUsed.size < 2) {
      // Try to diversify
      const unused = IMAGINATION_KINDS.filter(k => !kindsUsed.has(k));
      if (unused.length > 0 && (kindsUsed.has(kind!) || !kind)) {
        kind = unused[c.idx % unused.length];
      }
    }
    if (!kind) kind = IMAGINATION_KINDS[c.idx % IMAGINATION_KINDS.length];

    selected.push({ idx: c.idx, kind });
    usedIndices.add(c.idx);
    kindsUsed.add(kind);
  }

  return selected;
}

/**
 * Generate an ImaginationPrompt for a stop.
 */
export function generateImaginationPrompt(
  exhibit: ExhibitData,
  stopIndex: number,
  kind: ImaginationKind,
): ImaginationPrompt {
  const text = [
    exhibit.title || "",
    exhibit.description || "",
    exhibit.significance || "",
    exhibit.medium || "",
    exhibit.objectType || "",
  ].join(" ");

  // Try content-aware template for the given kind
  const match = IMAGINATION_TEMPLATES.find(t => t.pattern.test(text) && t.kind === kind);
  let spokenPrompt: string;

  if (match) {
    spokenPrompt = match.prompts[stopIndex % match.prompts.length];
  } else {
    const fb = IMAGINATION_FALLBACKS.find(f => f.kind === kind)!;
    spokenPrompt = fb.prompts[stopIndex % fb.prompts.length];
  }

  // Narrative connection
  const CONNECTION_TEMPLATES: Record<ImaginationKind, string[]> = {
    sound: [
      "Sound completes the scene the eye alone cannot — it adds dimension to a flat image.",
      "Imagining sound activates a different part of attention, deepening the visitor's engagement.",
      "The absent sound is part of the story this object tells — inviting it back makes the narrative whole.",
    ],
    "past-scene": [
      "Picturing the original context transforms the object from artefact to lived experience.",
      "The past scene gives the visitor ownership of the narrative — they build the world around the object.",
      "Imagining the scene before or after this moment extends the story beyond the frame.",
    ],
    "human-moment": [
      "Feeling the human moment behind the object creates empathy that facts alone cannot.",
      "The human moment collapses the distance between then and now — the visitor becomes a witness.",
      "Imagining the maker or subject as a person, not a name, makes the art personal.",
    ],
  };

  const narrativeConnection = CONNECTION_TEMPLATES[kind][stopIndex % CONNECTION_TEMPLATES[kind].length];

  return { kind, spokenPrompt, narrativeConnection };
}

// =============================================================================
// TEMPORAL IMMEDIACY — Present-moment framing
// =============================================================================

/**
 * Content-aware spoken framings.
 * Each entry has a pattern that matches exhibit text and a set of
 * spoken lines that connect exhibit + now + visitor.
 */
const IMMEDIACY_SPOKEN_TEMPLATES: { pattern: RegExp; anchor: ImmediacyAnchor; lines: string[] }[] = [
  {
    pattern: /power|authority|ruler|king|queen|empire|political|govern/i,
    anchor: "cultural-moment",
    lines: [
      "You're seeing this at a moment when the question of who holds power is being asked all over again.",
      "Right now, as you stand here, this painting's argument about authority is happening in real time, on every screen you own.",
      "Today, this image of power reads differently than it did a decade ago — and you're standing in front of it at exactly the right moment to feel that shift.",
    ],
  },
  {
    pattern: /identity|self|portrait|face|human|individual/i,
    anchor: "personal-now",
    lines: [
      "You're seeing this face at a moment when the question of identity has never been more complicated — or more personal.",
      "Standing here today, there's an odd overlap between your sense of self and theirs. Notice what that feels like.",
      "Right now, in this room, you and this portrait are having a conversation about what it means to be seen.",
    ],
  },
  {
    // NOTE: Do NOT assume the current season matches the painting's season.
    // A winter visitor seeing a summer landscape would find "the light outside
    // is doing something similar" to be false.  Keep the framing season-neutral.
    pattern: /nature|landscape|garden|tree|water|sky|season/i,
    anchor: "seasonal",
    lines: [
      "You're seeing this landscape in a controlled gallery — but its power comes from the fact that the world outside still looks like this somewhere, right now.",
      "Standing here, think about the last time you noticed light like this in real life. That connection between your experience and the artist's eye — that's the whole point.",
      "This artist froze a moment of nature. But nature keeps going. Whatever's happening outside right now is its own version of this painting.",
    ],
  },
  {
    pattern: /war|conflict|peace|soldier|battle|revolution/i,
    anchor: "contemporary-echo",
    lines: [
      "You're seeing this at a moment when the same argument is still being fought — just on different ground.",
      "Today this isn't history. As you stand here, the echoes of this conflict are alive in the morning news.",
      "Right now, this image of struggle is not a relic. The arguments it depicts are still active. You're standing in front of evidence.",
    ],
  },
  {
    pattern: /innovation|science|machine|technology|progress|invent/i,
    anchor: "contemporary-echo",
    lines: [
      "You're seeing this at a moment when the pace of invention makes this object feel both ancient and prophetic.",
      "Today, standing here, you're watching an old argument about progress play out in a world that moves faster than this artist could have imagined.",
      "Right now, the tension between human craft and machine precision that this object embodies is the defining question of your generation.",
    ],
  },
  {
    pattern: /sacred|religious|spiritual|faith|ritual|prayer|church|temple/i,
    anchor: "personal-now",
    lines: [
      "You're standing here at a moment when questions of faith are as unsettled as they were when this was made.",
      "Right now, in this secular space, this sacred object asks you the same question it asked its original audience: what do you believe?",
      "Today, your presence in front of this is its own kind of pilgrimage — whether you intended it or not.",
    ],
  },
  {
    pattern: /woman|gender|feminine|masculine|body|nude/i,
    anchor: "cultural-moment",
    lines: [
      "You're seeing this at a moment when how we look at bodies — and who gets to look — is being rewritten.",
      "Today, standing here, the gaze this painting assumes has become the very thing we're questioning. That makes your presence political.",
      "Right now, this image means something different than it did even five years ago. You're seeing it at a turning point.",
    ],
  },
];

const IMMEDIACY_FALLBACK_LINES: { anchor: ImmediacyAnchor; lines: string[] }[] = [
  {
    anchor: "personal-now",
    lines: [
      "You're seeing this at a moment that will never repeat — this exact light, this exact crowd, this exact version of you.",
      "Right now, your presence changes this room. The object doesn't know you're here, but the experience is entirely yours.",
      "Today, in this moment, you and this object are sharing the same space for what might be the only time.",
    ],
  },
  {
    anchor: "contemporary-echo",
    lines: [
      "You're seeing this at a moment when its questions feel more urgent than they have in decades.",
      "Right now, what this object says about the human condition is not abstract — it's your daily life.",
      "Today, standing here, the distance between then and now collapses. This isn't history. It's a conversation.",
    ],
  },
];

/**
 * Select which stops should receive a temporal immediacy moment.
 *
 * Strategy:
 *   - Score each stop by content richness (how well it matches templates),
 *     narrative role (synthesis, deep-dive, emotional-peak preferred),
 *     and act position (Act 2 or 3 preferred).
 *   - Select 1–2 stops, ensuring at least 1.
 *   - Prefer stops that aren't already carrying heavy optional features
 *     (micro story, inflection moment) to avoid overloading.
 */
export function selectTemporalImmediacySlots(stops: PlannedStop[]): number[] {
  if (stops.length < 2) return stops.length === 1 ? [0] : [];

  const candidates: { idx: number; score: number }[] = [];

  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    const text = [
      s.exhibit.title || "",
      s.exhibit.description || "",
      s.exhibit.significance || "",
      s.exhibit.period || "",
      s.exhibit.culture || "",
    ].join(" ");

    let score = 0;

    // Template match bonus
    if (IMMEDIACY_SPOKEN_TEMPLATES.some(t => t.pattern.test(text))) score += 3;

    // Role preference
    if (s.narrativeRole === "synthesis" || s.narrativeRole === "deep-dive") score += 2;
    if (s.narrativeRole === "emotional-peak") score += 1;

    // Act preference (later acts feel more earned)
    if (s.tourAct === 3) score += 2;
    if (s.tourAct === 2) score += 1;

    // Emotional intent bonus (reflection, awe pair well with immediacy)
    if (s.emotionalIntent === "reflection" || s.emotionalIntent === "awe") score += 1;

    // Penalty if already carrying micro story or inflection moment
    if (s.microStory) score -= 1;
    if (s.inflectionMoment) score -= 1;

    candidates.push({ idx: i, score });
  }

  candidates.sort((a, b) => b.score - a.score);

  // Pick 1–2 best, non-consecutive
  const selected: number[] = [];
  for (const c of candidates) {
    if (selected.some(s => Math.abs(s - c.idx) <= 1)) continue;
    selected.push(c.idx);
    if (selected.length >= 2) break;
  }

  // Ensure at least 1
  if (selected.length === 0 && stops.length > 0) {
    // Last resort: middle stop
    selected.push(Math.floor(stops.length / 2));
  }

  return selected;
}

/**
 * Generate a TemporalImmediacy for a stop.
 */
export function generateTemporalImmediacy(
  exhibit: ExhibitData,
  stopIndex: number,
): TemporalImmediacy {
  const text = [
    exhibit.title || "",
    exhibit.description || "",
    exhibit.significance || "",
    exhibit.period || "",
    exhibit.culture || "",
    exhibit.objectType || "",
  ].join(" ");

  // Try content-aware template
  const match = IMMEDIACY_SPOKEN_TEMPLATES.find(t => t.pattern.test(text));
  let anchor: ImmediacyAnchor;
  let spokenFraming: string;

  if (match) {
    anchor = match.anchor;
    spokenFraming = match.lines[stopIndex % match.lines.length];
  } else {
    const fb = IMMEDIACY_FALLBACK_LINES[stopIndex % IMMEDIACY_FALLBACK_LINES.length];
    anchor = fb.anchor;
    spokenFraming = fb.lines[stopIndex % fb.lines.length];
  }

  // exhibitToNowConnection — explain the bridge
  const exhibitToNowConnection =
    match
      ? `The exhibit's theme (${match.pattern.source.split("|").slice(0, 2).join("/")}) resonates with ongoing cultural conversations, creating a natural bridge to the present.`
      : `The exhibit's subject matter carries forward into the visitor's lived experience, creating temporal resonance even without explicit current-event alignment.`;

  // visitorPresenceReason — why being HERE NOW matters
  const PRESENCE_REASONS: string[] = [
    "The visitor's physical presence completes the circuit — the object was made to be seen, and this moment is the latest instance of that intention.",
    "Standing in front of this work at this particular point in time gives the visitor a unique interpretive lens no previous audience had.",
    "The visitor brings their own context — their news cycle, their worries, their generation — and that context changes what the object means.",
    "Being here now means the visitor isn't reading about this work; they're experiencing it in real space and time, which is irreducible.",
  ];

  return {
    anchor,
    spokenFraming,
    exhibitToNowConnection,
    visitorPresenceReason: PRESENCE_REASONS[stopIndex % PRESENCE_REASONS.length],
  };
}

// =============================================================================
// GUIDE CONFIDENCE — Calibrated certainty per stop
// =============================================================================

/**
 * Tone markers for SSML / prosody, keyed by confidence level.
 */
const CONFIDENCE_TONE_MARKERS: Record<TourConfidenceLevel, string[]> = {
  definitive: [
    "steady, authoritative, clear diction",
    "firm pace, grounded delivery, no hesitation",
    "even cadence, matter-of-fact warmth",
  ],
  confident: [
    "warm authority, measured pace",
    "assured but conversational, slight smile in voice",
    "knowledgeable and relaxed, clear enunciation",
  ],
  measured: [
    "thoughtful pacing, slight pauses for emphasis",
    "considered, as if weighing words carefully",
    "reflective delivery, balancing assertion with openness",
  ],
  speculative: [
    "slower, softer, invitational tone",
    "exploratory cadence, gentle uncertainty",
    "lighter touch, as if thinking aloud",
  ],
  open: [
    "quiet, almost confiding, leaving space for silence",
    "soft and wondering, deliberately unresolved",
    "unhurried, open-ended phrasing, trailing off gently",
  ],
};

/**
 * Hedging phrases for low-confidence stops (speculative / open).
 */
const SPOKEN_HEDGE_TEMPLATES: Record<"speculative" | "open", string[]> = {
  speculative: [
    "One reading of this suggests…",
    "It's hard to say for certain, but…",
    "Scholars have debated this, and one possibility is…",
    "The evidence is thin here, but what's compelling is…",
    "We can't be sure, but there's a persuasive case that…",
    "This is interpretation, not fact — but it's worth considering…",
  ],
  open: [
    "I don't think there's one answer here.",
    "What you see might be different from what I see — and that's the point.",
    "The honest answer is: nobody knows for sure.",
    "This is one of those moments where the question matters more than the answer.",
    "I'll give you my reading, but yours is equally valid.",
    "The meaning here is genuinely open — that's not a cop-out, it's the truth.",
  ],
};

/**
 * Calibration reason templates.
 */
const CALIBRATION_REASON_TEMPLATES: Record<TourConfidenceLevel, string[]> = {
  definitive: [
    "Museum-verified provenance and established scholarly consensus support full authority.",
    "Well-documented attribution and dating; the guide can state facts with certainty.",
    "Primary-source data from museum records — no hedging needed.",
  ],
  confident: [
    "Strong sourcing with minor gaps; the guide is authoritative but leaves room for nuance.",
    "Well-sourced content, though some interpretive elements warrant a slightly softer tone.",
    "Reliable provenance supports confident delivery with occasional qualification.",
  ],
  measured: [
    "Mix of fact and interpretation; the guide balances assertion with thoughtfulness.",
    "Emotional intent calls for reflective delivery that tempers academic certainty.",
    "Content is partly interpretive — measured tone respects the visitor's intelligence.",
  ],
  speculative: [
    "Limited provenance or contested scholarship — the guide should signal uncertainty honestly.",
    "Emotional intent (intimacy/reflection) plus thin sourcing warrant a speculative register.",
    "The interpretive layer here is strong; facts are sparse. Hedging is appropriate.",
  ],
  open: [
    "Deliberately ambiguous content — the guide invites the visitor to form their own reading.",
    "Emotional intent and narrative role call for open-ended exploration, not assertion.",
    "This stop is about the question, not the answer. Open confidence is the right register.",
  ],
};

/**
 * Determine the appropriate confidence level for a stop.
 *
 * Two axes:
 *   1. Scholarship certainty: derived from data provenance + exhibit confidence score.
 *   2. Emotional softness: derived from emotional intent.
 *
 * The final level is the LOWER of the two axes — e.g., a museum-verified
 * fact with an "intimacy" intent becomes "measured" (softer for emotion),
 * not "definitive".
 */
export function determineConfidenceLevel(
  provenanceType: string,
  exhibitConfidence: number,
  emotionalIntent: EmotionalIntent,
  narrativeRole: NarrativeRole,
): TourConfidenceLevel {
  // Axis 1: Scholarship certainty
  let scholarshipLevel: TourConfidenceLevel;
  if (provenanceType === "museum-verified" && exhibitConfidence >= 0.8) {
    scholarshipLevel = "definitive";
  } else if (provenanceType === "museum-verified" || exhibitConfidence >= 0.7) {
    scholarshipLevel = "confident";
  } else if (provenanceType === "web-sourced" && exhibitConfidence >= 0.5) {
    scholarshipLevel = "measured";
  } else if (exhibitConfidence >= 0.3) {
    scholarshipLevel = "speculative";
  } else {
    scholarshipLevel = "open";
  }

  // Axis 2: Emotional softness
  let emotionalLevel: TourConfidenceLevel;
  switch (emotionalIntent) {
    case "awe":
    case "tension":
      emotionalLevel = "confident"; // strong emotions still need authority
      break;
    case "curiosity":
    case "humor":
      emotionalLevel = "confident"; // playful but grounded
      break;
    case "discomfort":
      emotionalLevel = "measured"; // sensitive topics need care
      break;
    case "intimacy":
      emotionalLevel = "measured"; // personal moments need softness
      break;
    case "reflection":
      emotionalLevel = "speculative"; // invitational, open-ended
      break;
    default:
      emotionalLevel = "measured";
  }

  // Narrative role adjustments
  if (narrativeRole === "orientation" || narrativeRole === "synthesis") {
    // These roles need grounding — nudge up if emotional axis pulled too low
    if (emotionalLevel === "speculative") {
      emotionalLevel = "measured";
    }
  }

  // Take the lower of the two axes
  const LEVEL_ORDER: TourConfidenceLevel[] = ["definitive", "confident", "measured", "speculative", "open"];
  const scholarshipIdx = LEVEL_ORDER.indexOf(scholarshipLevel);
  const emotionalIdx = LEVEL_ORDER.indexOf(emotionalLevel);
  return LEVEL_ORDER[Math.max(scholarshipIdx, emotionalIdx)]; // higher index = lower confidence
}

/**
 * Generate a GuideConfidence for a stop.
 */
export function generateGuideConfidence(
  exhibit: ExhibitData,
  emotionalIntent: EmotionalIntent,
  narrativeRole: NarrativeRole,
  stopIndex: number,
): GuideConfidence {
  const provenanceType = exhibit.dataSource === "museum-api" ? "museum-verified"
    : exhibit.dataSource === "iiif" ? "web-sourced"
    : "general-context";

  const confidenceLevel = determineConfidenceLevel(
    provenanceType, exhibit.confidence, emotionalIntent, narrativeRole,
  );

  // Tone marker
  const tonePool = CONFIDENCE_TONE_MARKERS[confidenceLevel];
  const toneMarker = tonePool[stopIndex % tonePool.length];

  // Spoken hedge (only for speculative / open)
  let spokenHedge: string | undefined;
  if (confidenceLevel === "speculative" || confidenceLevel === "open") {
    const hedgePool = SPOKEN_HEDGE_TEMPLATES[confidenceLevel];
    spokenHedge = hedgePool[stopIndex % hedgePool.length];
  }

  // Calibration reason
  const reasonPool = CALIBRATION_REASON_TEMPLATES[confidenceLevel];
  const calibrationReason = reasonPool[stopIndex % reasonPool.length];

  return {
    confidenceLevel,
    toneMarker,
    spokenHedge,
    calibrationReason,
  };
}

// =============================================================================
// ATTENTION RESET — Cognitive breathing room after dense stops
// =============================================================================

/**
 * Visual-only prompt templates — pure looking invitations, no analysis.
 * Keyed loosely by exhibit content.
 */
const VISUAL_PROMPT_TEMPLATES: { pattern: RegExp; prompts: string[] }[] = [
  {
    pattern: /paint|canvas|oil|watercolor|fresco/i,
    prompts: [
      "Just look at the surface for a moment. See the texture.",
      "Let your eyes rest on the colour. Nothing else matters right now.",
      "Follow one brushstroke from edge to edge. That's all.",
      "Look at the lightest part of the painting. Stay there a second.",
      "Find the thickest bit of paint. That's where the artist slowed down or changed their mind.",
      "Look at the edges — where one colour meets another. That boundary is where technique lives.",
    ],
  },
  {
    pattern: /sculpt|marble|bronze|stone|carv/i,
    prompts: [
      "Look at the shadow this form casts. Just the shadow.",
      "Follow the curve with your eyes. Don't think — just trace.",
      "Notice where the light hits first. Stay with that.",
      "Look at the surface from this angle. See how it catches light.",
      "Walk around it if you can. The form changes from every angle — that's the point.",
      "Find the smoothest part, then find the roughest. That contrast tells you about the sculptor's decisions.",
    ],
  },
  {
    pattern: /photograph|photo|print|lithograph|woodblock|ink and colo/i,
    prompts: [
      "Look at the edges of the frame. What's almost out of view?",
      "Focus on the darkest area. Let your eyes adjust.",
      "Notice the grain. That's the texture of the moment.",
      "Just sit with the image. No reading, no labels. Just looking.",
      "Trace the sharpest line you can find. Follow where it leads your eye.",
      "Look at the negative space — what's empty. That emptiness is as designed as what's filled.",
    ],
  },
  {
    pattern: /textile|tapestry|fabric|weav/i,
    prompts: [
      "Look at the threads up close. Each one was a decision.",
      "Let your eyes follow the pattern without trying to decode it.",
      "Notice the colour changes in the weave. Just notice.",
      "Step close enough to see the individual threads. That's all.",
      "Look at where the pattern repeats. Then look for where it breaks. That break is intentional.",
      "See the density of the weave? Each inch represents hours of careful work.",
    ],
  },
  {
    pattern: /steel|iron|metal|armor|armour|gold|silver/i,
    prompts: [
      "Look at the reflections on the metal surface. They shift as you move.",
      "Find the most detailed etching. Stay with it. Someone spent hours on just that small area.",
      "Notice the joints — where one piece meets another. That's engineering as much as art.",
      "See the gold against the steel? That contrast was designed to catch exactly this kind of light.",
    ],
  },
  {
    pattern: /ceramic|pottery|clay|terracotta|porcelain/i,
    prompts: [
      "Look at the glaze. See how it catches light differently in different spots? That's the kiln's signature.",
      "Notice the shape. Someone turned this on a wheel or shaped it by hand. Look for the trace of that process.",
      "Look at the thickness of the walls. Thinner means more skill — and more risk in the firing.",
      "Find the lip or the rim. That's often where the maker's hand is most visible.",
    ],
  },
  {
    pattern: /sandstone|limestone|temple/i,
    prompts: [
      "Look at the grain of the stone. You're seeing compressed time — millions of years of sediment.",
      "Notice where the edges have softened. Time has been at work here, and what you see now is a collaboration between the carver and the centuries.",
      "Find the deepest carved line. That's where the tool pressed hardest — and where the maker's intention is most clear.",
      "Look at the colour of the stone. It's not uniform — each block has its own character.",
    ],
  },
];

const VISUAL_PROMPT_FALLBACK: string[] = [
  "Just look for a moment. No thinking — just seeing.",
  "Let your eyes rest on whatever catches them first.",
  "Take a breath and just observe. The details will come to you.",
  "Look at this the way a child would — with no agenda.",
  "Find one colour or shape that draws you. Stay with it.",
];

/**
 * Simple spoken templates — short sentences, everyday words, no jargon.
 */
const SIMPLE_SPOKEN_TEMPLATES: string[] = [
  "This one is quieter. Let it be quiet.",
  "Sometimes the simplest things say the most. This is one of those.",
  "Not every stop needs a lecture. This one just needs your eyes.",
  "Take a breath here. This room is gentler.",
  "This piece is straightforward. It doesn't need explaining — it needs seeing.",
  "After all that, here's something that speaks for itself.",
  "Let this one wash over you. It's not complicated. It's just honest.",
  "No history lesson here. Just a beautiful thing, simply made.",
  "This is the part where we slow down. Short sentences. Easy ideas.",
  "Your brain did a lot back there. Let this stop be easy.",
];

/**
 * Reset reason templates.
 */
const RESET_REASON_TEMPLATES: string[] = [
  "The previous stop was cognitively demanding — visitor needs lighter processing here.",
  "After an immersive deep-dive, the visitor's attention needs a visual palate cleanser.",
  "The preceding emotional peak required full engagement — this stop gives the brain rest.",
  "Dense content at the previous stop calls for simpler framing here.",
  "Heavy contextual load at the prior stop — reset with visual simplicity.",
];

/**
 * Determine which stops are "cognitively dense" — candidates for triggering
 * an attention reset at the FOLLOWING stop.
 *
 * A stop is dense if it has ANY of:
 *   - immersive rhythm profile
 *   - deep-dive or emotional-peak narrative role
 *   - high-intensity emotional intent (awe, tension, discomfort)
 *   - a micro story (adds narrative complexity)
 *   - an inflection moment (adds historical weight)
 */
export function isDenseStop(stop: PlannedStop): boolean {
  if (stop.rhythmProfile === "immersive") return true;
  if (stop.narrativeRole === "deep-dive" || stop.narrativeRole === "emotional-peak") return true;
  if (stop.emotionalIntent === "awe" || stop.emotionalIntent === "tension" || stop.emotionalIntent === "discomfort") return true;
  if (stop.microStory) return true;
  if (stop.inflectionMoment) return true;
  return false;
}

/**
 * Select stops that should receive an attention reset.
 *
 * Strategy:
 *   - Walk through stops; when the PREVIOUS stop is dense, mark
 *     the current stop as a reset candidate.
 *   - Skip the first stop (nothing precedes it) and the last stop
 *     (cooldown handles its own energy).
 *   - Ensure ≥ 2 resets for tours ≥ 5 stops.
 *   - No consecutive resets.
 *   - Never place a reset on a stop that is itself an emotional-peak
 *     (would undercut the climax).
 */
export function selectAttentionResetSlots(
  stops: PlannedStop[],
): { resetIndex: number; denseIndex: number }[] {
  if (stops.length < 4) return [];

  const candidates: { resetIndex: number; denseIndex: number; score: number }[] = [];

  for (let i = 1; i < stops.length - 1; i++) {
    const prev = stops[i - 1];
    const curr = stops[i];

    // Skip if current stop is itself an emotional-peak
    if (curr.narrativeRole === "emotional-peak") continue;

    if (isDenseStop(prev)) {
      // Score: how dense was the previous stop? (more triggers = higher need)
      let score = 0;
      if (prev.rhythmProfile === "immersive") score += 3;
      if (prev.narrativeRole === "deep-dive") score += 2;
      if (prev.narrativeRole === "emotional-peak") score += 3;
      if (prev.emotionalIntent === "awe" || prev.emotionalIntent === "tension") score += 2;
      if (prev.emotionalIntent === "discomfort") score += 2;
      if (prev.microStory) score += 1;
      if (prev.inflectionMoment) score += 1;
      candidates.push({ resetIndex: i, denseIndex: i - 1, score });
    }
  }

  // Sort by density score (highest need first)
  candidates.sort((a, b) => b.score - a.score);

  // Pick slots ensuring no consecutive resets
  const selected: { resetIndex: number; denseIndex: number }[] = [];
  const usedIndices = new Set<number>();

  for (const c of candidates) {
    // Check no adjacent reset already selected
    if (usedIndices.has(c.resetIndex - 1) || usedIndices.has(c.resetIndex + 1)) continue;
    selected.push({ resetIndex: c.resetIndex, denseIndex: c.denseIndex });
    usedIndices.add(c.resetIndex);
  }

  // If we have < 2 resets for a tour ≥ 5 stops, try to add more from
  // any non-dense-but-after-standard stops (lighter resets)
  if (stops.length >= 5 && selected.length < 2) {
    for (let i = 1; i < stops.length - 1; i++) {
      if (usedIndices.has(i)) continue;
      if (usedIndices.has(i - 1) || usedIndices.has(i + 1)) continue;
      if (stops[i].narrativeRole === "emotional-peak") continue;
      // Accept any stop whose predecessor is at least "standard" rhythm
      if (stops[i - 1].rhythmProfile !== "quick-hit") {
        selected.push({ resetIndex: i, denseIndex: i - 1 });
        usedIndices.add(i);
        if (selected.length >= 2) break;
      }
    }
  }

  return selected;
}

/**
 * Generate an AttentionReset for a stop.
 */
export function generateAttentionReset(
  exhibit: ExhibitData,
  resetIndex: number,
  denseIndex: number,
): AttentionReset {
  const text = [
    exhibit.title || "",
    exhibit.medium || "",
    exhibit.description || "",
    exhibit.objectType || "",
  ].join(" ");

  // Visual prompt: content-aware, then fallback
  const matchedTemplate = VISUAL_PROMPT_TEMPLATES.find(t => t.pattern.test(text));
  const promptPool = matchedTemplate ? matchedTemplate.prompts : VISUAL_PROMPT_FALLBACK;
  const visualPrompt = promptPool[resetIndex % promptPool.length];

  // Simple spoken
  const simpleSpoken = SIMPLE_SPOKEN_TEMPLATES[resetIndex % SIMPLE_SPOKEN_TEMPLATES.length];

  // Reset reason
  const resetReason = RESET_REASON_TEMPLATES[denseIndex % RESET_REASON_TEMPLATES.length];

  return {
    visualPrompt,
    simpleSpoken,
    resetReason,
    precedingDenseStopIndex: denseIndex,
  };
}

// =============================================================================
// SPATIAL NARRATIVE — Space as a storytelling element
// =============================================================================

/**
 * Content-aware spoken integration templates.
 * Each entry pairs a spatial cue kind with spoken lines that weave
 * the spatial quality into narrative, not wayfinding.
 */
const SPATIAL_SPOKEN_TEMPLATES: Record<SpatialCueKind, string[]> = {
  "room-transition": [
    "We've crossed a threshold — and the mood shifts with it.",
    "Feel how the room changes. The story changes with it.",
    "Every doorway in a museum is a sentence break. This one is a new paragraph.",
    "We've just stepped into a different conversation.",
  ],
  "scale-shift": [
    "Notice the scale here — everything is suddenly larger, and so is the ambition.",
    "The size shifts. What was intimate is now monumental.",
    "We've gone from whisper-scale to something that demands you step back.",
    "This room opens up — and so does the idea.",
  ],
  "ceiling-height": [
    "Look up. The ceiling is telling you something — this space was built for weight.",
    "The ceiling drops here. The artist wanted you close, almost conspiratorial.",
    "There's a reason the vaults are this high. You're supposed to feel small.",
    "Low ceilings change the relationship. Suddenly it's just you and the work.",
  ],
  "openness": [
    "This gallery stretches wide. Let your eyes wander — that's the point.",
    "There's breathing room here. The curators wanted you to have distance.",
    "The openness is part of the experience. Space is the frame around everything.",
    "Wide rooms let big ideas sit without crowding each other.",
  ],
  "light-quality": [
    "Notice the light. It's doing half the storytelling.",
    "The light shifts here — warmer, more intimate. That's intentional.",
    "This dim corner isn't an accident. It asks you to lean in.",
    "Natural light floods this room. Everything looks alive, which is the point.",
  ],
  "enclosure": [
    "This small room holds you close. That's not claustrophobia — it's intimacy.",
    "The walls tighten around us. The work demands your full attention.",
    "Feel how enclosed this is. The curator is controlling your gaze.",
    "Tight spaces force concentration. Everything unnecessary falls away.",
  ],
  "threshold": [
    "Pause at this doorway. What's on the other side is a different world.",
    "This archway is a dividing line — between eras, between ideas.",
    "Stand at the threshold for a moment. Transitions deserve attention.",
    "Every passage between galleries is a chance to reset your eyes.",
  ],
  "proximity": [
    "Step closer. This was made to be seen from inches away.",
    "Stand back for a moment. Distance changes what this painting says.",
    "You're close enough to see the brushstrokes — and that changes everything.",
    "The distance between you and this object is part of the story.",
  ],
};

/**
 * Narrative purpose templates keyed by spatial cue kind.
 */
const SPATIAL_PURPOSE_TEMPLATES: Record<SpatialCueKind, string[]> = {
  "room-transition": [
    "The room change physically enacts the narrative shift — the visitor feels the pivot, not just hears it.",
    "Crossing into a new room resets attention and signals a new chapter in the story.",
    "The transition between rooms mirrors the transition between ideas in the narrative.",
  ],
  "scale-shift": [
    "The scale change amplifies the emotional register — what was personal becomes public.",
    "The shift in physical scale mirrors the shift in conceptual ambition at this stop.",
    "Scale becomes a metaphor for the artwork's aspirations.",
  ],
  "ceiling-height": [
    "Ceiling height controls the visitor's sense of self — tall ceilings diminish, low ceilings focus.",
    "The vertical space shapes whether the visitor feels awe or intimacy.",
    "The ceiling participates in the emotional texture of this stop.",
  ],
  "openness": [
    "The open gallery lets the eye roam, mirroring the exploratory quality of this part of the tour.",
    "Spaciousness gives the visitor room to process before the next idea arrives.",
    "The openness of the room acts as a visual palate cleanser between dense stops.",
  ],
  "light-quality": [
    "Light quality shapes mood before the guide speaks a word — it primes the emotional register.",
    "The lighting here does narrative work: it reveals or conceals depending on the story's needs.",
    "Natural vs. artificial light changes how the visitor reads the work — and the guide leverages that.",
  ],
  "enclosure": [
    "The enclosed space forces focus, eliminating peripheral distractions so the story can land.",
    "Physical tightness mirrors the emotional intensity of this stop's content.",
    "Enclosure creates a sense of being let in on a secret — a private viewing.",
  ],
  "threshold": [
    "Pausing at the threshold gives the visitor a moment of anticipation before the reveal.",
    "The physical passage becomes a narrative device — marking the turn between acts or themes.",
    "Thresholds are natural story beats; the guide uses this one to signal what's ahead.",
  ],
  "proximity": [
    "How close the visitor stands changes what they see — detail vs. composition, craft vs. meaning.",
    "The guide choreographs distance to control which layer of the work the visitor reads first.",
    "Proximity turns the visitor from observer into participant.",
  ],
};

/**
 * Transition-from-previous templates for when a spatial change
 * happens between stops.
 */
const SPATIAL_TRANSITION_TEMPLATES: string[] = [
  "We've moved from a large, open gallery into something more contained.",
  "The space tightens as we walk deeper. That's by design.",
  "Notice the shift — the ceiling is higher, the room brighter.",
  "We've left the intimate alcove and entered a space built for spectacle.",
  "The corridor narrows before opening up. The museum is pacing your experience.",
  "We're on a different floor now, and the whole atmosphere has changed.",
  "The lighting shifts as we move — warmer here, more personal.",
  "From grand hall to quiet corner. The story contracts.",
];

/**
 * Determine the best spatial cues for a stop based on context.
 *
 * Uses exhibit data (gallery, floor, dimensions), position in tour,
 * narrative role, and emotional intent to pick 1–2 relevant cues.
 */
export function selectSpatialCues(
  exhibit: ExhibitData,
  stopIndex: number,
  totalStops: number,
  narrativeRole: NarrativeRole,
  emotionalIntent: EmotionalIntent,
  prevExhibit: ExhibitData | null,
): SpatialCueKind[] {
  const cues: SpatialCueKind[] = [];
  const text = [
    exhibit.galleryLocation || "",
    exhibit.description || "",
    exhibit.significance || "",
    exhibit.dimensions || "",
    exhibit.department || "",
  ].join(" ").toLowerCase();

  // Room transition: if gallery changed from previous stop
  if (prevExhibit && exhibit.galleryLocation !== prevExhibit.galleryLocation) {
    cues.push("room-transition");
  }
  // Or if we're at a threshold stop (first stop, orientation)
  if (stopIndex === 0 || narrativeRole === "orientation") {
    cues.push("threshold");
  }

  // Scale shift: large dimensions, monumental works, sculpture
  if (/monumental|large|huge|massive|colossal|grand|mural|tapestry/i.test(text) ||
      (exhibit.dimensions && parseLargestDimension(exhibit.dimensions) > 200)) {
    cues.push("scale-shift");
  }
  // Small intimate works
  if (/miniature|small|tiny|intimate|cabinet|jewel/i.test(text) ||
      (exhibit.dimensions && parseLargestDimension(exhibit.dimensions) < 30 && parseLargestDimension(exhibit.dimensions) > 0)) {
    cues.push("proximity");
  }

  // Ceiling / openness based on gallery hints
  if (/hall|atrium|vault|dome|grand|rotunda|nave/i.test(text)) {
    cues.push("ceiling-height");
  }
  if (/alcove|chamber|cabinet|corridor|niche/i.test(text)) {
    cues.push("enclosure");
  }

  // Light quality for emotional moments
  if (emotionalIntent === "awe" || emotionalIntent === "intimacy" || emotionalIntent === "reflection") {
    cues.push("light-quality");
  }

  // Openness for synthesis / cooldown
  if (narrativeRole === "synthesis" || narrativeRole === "cooldown") {
    cues.push("openness");
  }

  // Ensure at least one cue
  if (cues.length === 0) {
    // Default based on position in tour
    if (stopIndex < totalStops / 3) {
      cues.push("threshold");
    } else if (stopIndex < (2 * totalStops) / 3) {
      cues.push("scale-shift");
    } else {
      cues.push("openness");
    }
  }

  // Deduplicate and limit to 2
  return [...new Set(cues)].slice(0, 2);
}

/** Parse the largest dimension in cm from a dimension string like "200 x 150 cm" */
export function parseLargestDimension(dimStr: string): number {
  const nums = dimStr.match(/[\d.]+/g);
  if (!nums) return 0;
  return Math.max(...nums.map(Number));
}

/**
 * Generate a SpatialNarrative for a stop.
 */
export function generateSpatialNarrative(
  exhibit: ExhibitData,
  stopIndex: number,
  totalStops: number,
  narrativeRole: NarrativeRole,
  emotionalIntent: EmotionalIntent,
  prevExhibit: ExhibitData | null,
): SpatialNarrative {
  const cues = selectSpatialCues(exhibit, stopIndex, totalStops, narrativeRole, emotionalIntent, prevExhibit);
  const primaryCue = cues[0];

  // Pick spoken integration from template pool for the primary cue
  const spokenPool = SPATIAL_SPOKEN_TEMPLATES[primaryCue];
  const spokenIntegration = spokenPool[stopIndex % spokenPool.length];

  // Pick narrative purpose
  const purposePool = SPATIAL_PURPOSE_TEMPLATES[primaryCue];
  const narrativePurpose = purposePool[stopIndex % purposePool.length];

  // Transition from previous (only if gallery changed)
  let transitionFromPrevious: string | undefined;
  if (prevExhibit && exhibit.galleryLocation !== prevExhibit.galleryLocation) {
    transitionFromPrevious = SPATIAL_TRANSITION_TEMPLATES[
      stopIndex % SPATIAL_TRANSITION_TEMPLATES.length
    ];
  }

  return {
    cues,
    spokenIntegration,
    narrativePurpose,
    transitionFromPrevious,
  };
}


/**
 * Planner Narrative — Story threads, guide asides, rhythm profiles, memory
 * anchors, intentional silence, existential context, temporal modulation,
 * implicit personalization, negative guidance, guide vulnerability, and
 * visitor identity mirroring.
 * Extracted from tour-planner.ts (ARCH-05).
 */

import type { Language } from "../i18n/languages";
import type {
  StoryThread, StopThreadLink, SilenceMoment, SilencePlacement,
  ExistentialContext, ExistentialQuestion, TemporalModulation, TemporalScale,
  StopPersonalization, AdaptationDirective, AdaptationAction,
  NegativeGuidance, GuideVulnerability, VulnerabilityKind,
  VisitorMirroring, VisitorContext, MemoryAnchor,
  EmotionalIntent, GuideAside, AsideType,
  AgencyMoment, AgencyChoice, AgencyChoiceKind,
  RhythmProfile, GuidePresenceMoment, PresenceTrigger,
  NarrativeRole, EmotionalTone,
} from "@/types/tour";
import {
  validateStoryThreads, SILENCE_PLACEMENTS,
  EXISTENTIAL_QUESTIONS, TEMPORAL_SCALES,
  VULNERABILITY_KINDS, VISITOR_CONTEXTS,
  ASIDE_TYPES, AGENCY_CHOICE_KINDS,
  RHYTHM_PROFILES, PRESENCE_TRIGGERS,
  NARRATIVE_ROLE_LABELS,
} from "@/types/tour";
import type { ExhibitData, PlannedStop, TourTheme, NarrativePhase } from "./planner-types";

// =============================================================================
// STORY THREAD SYSTEM — Recurring thematic threads woven through the tour
// =============================================================================

/**
 * Library of available story threads.
 * 2–4 are selected per tour based on theme + exhibit content overlap.
 */
const STORY_THREAD_LIBRARY: Record<string, Omit<StoryThread, "id"> & { id: string }> = {
  "power-and-authority": {
    id: "power-and-authority",
    label: "Power & Authority",
    description: "How rulers, institutions, and systems assert and maintain control.",
    keywords: ["king", "queen", "empire", "throne", "crown", "authority", "rule", "power", "government", "war", "conquest", "dynasty", "pharaoh", "emperor"],
  },
  "innovation-and-craft": {
    id: "innovation-and-craft",
    label: "Innovation & Craft",
    description: "Breakthroughs in technique, material, and artistic method.",
    keywords: ["technique", "innovation", "invention", "experiment", "material", "method", "craft", "new", "breakthrough", "pioneer", "revolutionary", "perspective", "light"],
  },
  "symbolism-and-meaning": {
    id: "symbolism-and-meaning",
    label: "Symbolism & Meaning",
    description: "Hidden meanings, allegory, and the language of symbols in art.",
    keywords: ["symbol", "allegory", "meaning", "represent", "metaphor", "hidden", "signify", "motif", "iconography", "emblem", "sacred", "ritual"],
  },
  "identity-and-self": {
    id: "identity-and-self",
    label: "Identity & Self",
    description: "How individuals and groups express who they are.",
    keywords: ["identity", "portrait", "self", "face", "personal", "individual", "gender", "race", "culture", "belonging", "outsider", "community"],
  },
  "beauty-and-form": {
    id: "beauty-and-form",
    label: "Beauty & Form",
    description: "The pursuit of aesthetic perfection and its evolving standards.",
    keywords: ["beauty", "form", "proportion", "harmony", "elegance", "aesthetic", "ideal", "body", "composition", "balance", "graceful"],
  },
  "conflict-and-struggle": {
    id: "conflict-and-struggle",
    label: "Conflict & Struggle",
    description: "Tension, resistance, and the human experience of adversity.",
    keywords: ["conflict", "struggle", "battle", "war", "tension", "resist", "fight", "oppression", "suffering", "hardship", "revolution", "protest"],
  },
  "nature-and-environment": {
    id: "nature-and-environment",
    label: "Nature & Environment",
    description: "The relationship between humans and the natural world.",
    keywords: ["nature", "landscape", "garden", "animal", "flower", "tree", "water", "sky", "earth", "season", "weather", "environment", "organic"],
  },
  "time-and-memory": {
    id: "time-and-memory",
    label: "Time & Memory",
    description: "How humans reckon with impermanence, legacy, and the passage of time.",
    keywords: ["time", "memory", "legacy", "death", "immortal", "ancient", "ruin", "decay", "preservation", "history", "ancestor", "eternal", "ephemeral"],
  },
  "sacred-and-spiritual": {
    id: "sacred-and-spiritual",
    label: "Sacred & Spiritual",
    description: "Faith, devotion, ritual, and humanity's quest for transcendence.",
    keywords: ["sacred", "spiritual", "religious", "faith", "prayer", "temple", "church", "god", "divine", "ritual", "worship", "devotion", "soul"],
  },
  "everyday-life": {
    id: "everyday-life",
    label: "Everyday Life",
    description: "Ordinary moments, domestic scenes, and daily human existence.",
    keywords: ["daily", "domestic", "home", "food", "family", "market", "street", "child", "work", "simple", "ordinary", "genre", "everyday"],
  },
};

/**
 * Score how well an exhibit matches a story thread.
 * Returns 0–1.
 */
export function scoreThreadFit(exhibit: ExhibitData, thread: StoryThread): number {
  const searchable = [
    exhibit.title,
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.department,
    exhibit.culture,
    exhibit.period,
    exhibit.medium,
    exhibit.objectType,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  if (!searchable) return 0;

  let hits = 0;
  for (const kw of thread.keywords) {
    if (searchable.includes(kw.toLowerCase())) hits++;
  }

  return Math.min(hits / Math.max(thread.keywords.length * 0.25, 1), 1);
}

/**
 * Select 2–4 story threads that best fit the tour's exhibits and theme.
 */
export function selectStoryThreads(
  exhibits: ExhibitData[],
  theme: TourTheme,
): StoryThread[] {
  const allThreads = Object.values(STORY_THREAD_LIBRARY);

  // Score each thread by total fit across all exhibits
  const scored = allThreads.map(thread => {
    // Bonus for overlap with theme keywords
    const themeOverlap = thread.keywords.filter(kw =>
      theme.keywords.some(tk => tk.toLowerCase().includes(kw) || kw.includes(tk.toLowerCase())),
    ).length;

    const exhibitScore = exhibits.reduce(
      (sum, ex) => sum + scoreThreadFit(ex, thread),
      0,
    );

    return {
      thread,
      score: exhibitScore + themeOverlap * 0.5,
      exhibitCoverage: exhibits.filter(ex => scoreThreadFit(ex, thread) > 0).length,
    };
  });

  // Sort by score descending, then by coverage
  scored.sort((a, b) => {
    if (Math.abs(a.score - b.score) < 0.5) return b.exhibitCoverage - a.exhibitCoverage;
    return b.score - a.score;
  });

  // Take 2–4, requiring at least 3 exhibits of coverage each
  const selected: StoryThread[] = [];
  for (const { thread, exhibitCoverage } of scored) {
    if (selected.length >= 4) break;
    // Allow threads that cover ≥ 3 exhibits (or relax for the first 2)
    if (exhibitCoverage >= 3 || (selected.length < 2 && exhibitCoverage >= 2)) {
      selected.push(thread);
    }
  }

  // Ensure at least 2 threads (take top 2 regardless of coverage)
  if (selected.length < 2) {
    for (const { thread } of scored) {
      if (!selected.find(s => s.id === thread.id)) {
        selected.push(thread);
        if (selected.length >= 2) break;
      }
    }
  }

  return selected;
}

/**
 * Callback phrase templates — used to generate the spoken reference to an earlier stop.
 */
const CALLBACK_PHRASES = [
  `Remember when we stood in front of "{title}" in {gallery}? That same thread of {threadLabel} reappears here, but transformed.`,
  `As we saw earlier with "{title}", {threadLabel} runs through this collection — and here it takes a new shape.`,
  `Think back to "{title}" for a moment. The {threadLabel} we noticed there? It deepens here.`,
  `There's a connection to what we saw at "{title}". The {threadLabel} that began there continues.`,
  `Earlier, at "{title}", we encountered {threadLabel}. Now the story advances.`,
  `You might recall "{title}" — the {threadLabel} we explored there echoes in what you're seeing now.`,
];

/**
 * Generate a callback phrase for a thread reference.
 */
export function generateCallbackPhrase(
  thread: StoryThread,
  earlierStop: PlannedStop,
): string {
  const template = CALLBACK_PHRASES[
    Math.floor(Math.random() * CALLBACK_PHRASES.length)
  ];
  return template
    .replace("{title}", earlierStop.exhibit.title)
    .replace("{gallery}", earlierStop.exhibit.galleryLocation || earlierStop.exhibit.department || "that gallery")
    .replace(/{threadLabel}/g, thread.label.toLowerCase());
}

/**
 * Assign story thread links to all stops.
 * Each thread gets introduced at its first appearance, then callbacks at later stops.
 */
export function assignStoryThreadLinks(
  stops: PlannedStop[],
  threads: StoryThread[],
): void {
  // For each thread, find the stops where it resonates
  const threadStopScores: Map<string, { stopIndex: number; score: number }[]> = new Map();

  for (const thread of threads) {
    const scores: { stopIndex: number; score: number }[] = [];
    for (let i = 0; i < stops.length; i++) {
      const score = scoreThreadFit(stops[i].exhibit, thread);
      if (score > 0) {
        scores.push({ stopIndex: i, score });
      }
    }
    // Sort by score descending
    scores.sort((a, b) => b.score - a.score);
    threadStopScores.set(thread.id, scores);
  }

  // Initialize all stops with empty thread links
  for (const stop of stops) {
    if (!stop.storyThreadLinks) {
      stop.storyThreadLinks = [];
    }
  }

  // Assign threads to stops, ensuring each thread appears in ≥ 3 stops
  for (const thread of threads) {
    const scores = threadStopScores.get(thread.id) || [];

    // Pick at least 3 stops (more if they fit well)
    const selectedIndices: number[] = [];
    for (const { stopIndex } of scores) {
      selectedIndices.push(stopIndex);
      if (selectedIndices.length >= Math.max(3, Math.min(stops.length - 1, 5))) break;
    }

    // If we don't have 3, spread across evenly
    if (selectedIndices.length < 3) {
      const step = Math.floor(stops.length / 3);
      for (let i = 0; i < stops.length && selectedIndices.length < 3; i += step) {
        if (!selectedIndices.includes(i)) {
          selectedIndices.push(i);
        }
      }
    }

    // Sort by stop order (for intro → callback sequencing)
    selectedIndices.sort((a, b) => a - b);

    // First occurrence = introduction, rest = callbacks
    let introStopIndex: number | undefined;

    for (const idx of selectedIndices) {
      if (introStopIndex == null) {
        // Introduction
        introStopIndex = idx;
        stops[idx].storyThreadLinks.push({
          threadId: thread.id,
          type: "introduction",
          connectionNote: `Introduces the "${thread.label}" thread: ${thread.description}`,
        });
      } else {
        // Callback — must reference the intro or most recent callback stop
        const refStop = stops[introStopIndex];
        stops[idx].storyThreadLinks.push({
          threadId: thread.id,
          type: "callback",
          callbackText: generateCallbackPhrase(thread, refStop),
          callbackToStopOrder: introStopIndex + 1, // 1-indexed
          connectionNote: `Callback to "${thread.label}" first seen at stop ${introStopIndex + 1} ("${refStop.exhibit.title}").`,
        });
      }
    }
  }
}

// =============================================================================
// GUIDE ASIDES — Controlled human interjections at 20–30% of stops
// =============================================================================

/**
 * Templates keyed by AsideType.  Each list contains short, ≤ 2-sentence
 * asides that feel natural when spoken aloud.  Placeholders:
 *   {title}       — exhibit title
 *   {artist}      — artist / creator name
 *   {medium}      — medium or material
 *   {year}        — year or period
 *   {section}     — gallery / section name
 */
const ASIDE_TEMPLATES: Record<AsideType, string[]> = {
  "surprising-fact": [
    "Most visitors walk right past this — which is a shame.",
    "This is actually one of the most reproduced images in the world, yet almost nobody recognises the original.",
    "Funny thing — {artist} made this in under a week. It took the museum three years to acquire it.",
    "The frame alone is worth a small fortune. But nobody ever talks about the frame.",
    "This spent decades in a basement before anyone realised what it was.",
    "Believe it or not, {artist} almost destroyed this piece before anyone saw it.",
    "There are only three of these in the world. We're standing in front of one.",
    "When this was first shown, critics called it a scandal. Now it's on postcards.",
    "The {medium} here is surprisingly fragile — it takes a team of conservators just to keep the colour from fading.",
  ],
  "reflective-comment": [
    "I always pause a little longer here. There's something about it that holds you.",
    "Every time I come back to this, I notice something I missed before.",
    "I think this is one of those works that changes depending on the day you see it.",
    "Whenever I bring someone here for the first time, this is the one they remember.",
    "If you stood here long enough, you'd start to see things the artist probably didn't intend.",
    "There's a quietness to this piece that the rest of the gallery doesn't have.",
    "I sometimes wonder what {artist} would think if they could see the crowds today.",
  ],
  "rhetorical-question": [
    "Have you ever wondered why we frame some things and throw others away?",
    "What do you think {artist} was actually trying to say here?",
    "Is this beautiful, or is it just old? Sometimes I'm not sure there's a difference.",
    "Would this be in a museum if the artist weren't famous? It's worth thinking about.",
    "What would happen if we hung this in a living room instead of a gallery?",
    "Do we admire this because we understand it — or because we feel like we should?",
    "If this were made today, would anyone notice?",
  ],
};

/**
 * Pick an aside type that fits the emotional intent of the stop.
 */
const INTENT_ASIDE_AFFINITY: Record<EmotionalIntent, AsideType[]> = {
  awe:         ["surprising-fact", "reflective-comment"],
  curiosity:   ["rhetorical-question", "surprising-fact"],
  discomfort:  ["rhetorical-question", "reflective-comment"],
  intimacy:    ["reflective-comment", "surprising-fact"],
  humor:       ["surprising-fact", "rhetorical-question"],
  reflection:  ["reflective-comment", "rhetorical-question"],
  tension:     ["rhetorical-question", "surprising-fact"],
};

/**
 * Placement affinity per aside type — where the aside feels most natural.
 */
const TYPE_PLACEMENT: Record<AsideType, GuideAside["placement"]> = {
  "surprising-fact":      "after-hook",
  "reflective-comment":   "before-close",
  "rhetorical-question":  "before-main",
};

/**
 * Fill template placeholders with exhibit data.
 */
export function fillAsideTemplate(template: string, exhibit: ExhibitData): string {
  return template
    .replace(/\{title\}/g, exhibit.title || "this piece")
    .replace(/\{artist\}/g, exhibit.artist || exhibit.creator || "the artist")
    .replace(/\{medium\}/g, exhibit.medium || "material")
    .replace(/\{year\}/g, exhibit.year?.toString() || exhibit.period || "its time")
    .replace(/\{section\}/g, exhibit.galleryName || exhibit.section || "this gallery");
}

/**
 * A simple seeded-ish shuffle — deterministic enough for reproducibility
 * within a single planning run but varied across runs.
 */
export function pickRandom<T>(arr: readonly T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

/**
 * Determine which stops get an aside (targeting 20–30% of total).
 * Returns an array of booleans aligned with stop indices.
 */
export function selectAsideSlots(stopCount: number): boolean[] {
  const targetRate = 0.25; // Aim for 25% — comfortably inside 20–30%
  const targetCount = Math.max(1, Math.round(stopCount * targetRate));

  // Spread asides evenly with jitter
  const slots = new Array<boolean>(stopCount).fill(false);
  if (stopCount <= 2) {
    // Very short tour: give one aside to stop 1
    if (stopCount >= 1) slots[Math.min(1, stopCount - 1)] = true;
    return slots;
  }

  const spacing = stopCount / targetCount;
  for (let k = 0; k < targetCount; k++) {
    // Offset by 1 to avoid always picking the first stop
    const idx = Math.min(Math.round(spacing * k + spacing * 0.5), stopCount - 1);
    slots[idx] = true;
  }

  return slots;
}

/**
 * Generate a GuideAside for a specific stop, or undefined if the stop
 * isn't in an aside slot.
 */
export function generateGuideAside(
  exhibit: ExhibitData,
  emotionalIntent: EmotionalIntent,
  stopIndex: number,
  shouldHaveAside: boolean,
): GuideAside | undefined {
  if (!shouldHaveAside) return undefined;

  // Pick aside type based on emotional intent affinity
  const preferredTypes = INTENT_ASIDE_AFFINITY[emotionalIntent] || ASIDE_TYPES;
  const asideType = pickRandom(preferredTypes, stopIndex * 7 + 3);

  // Pick a template
  const templates = ASIDE_TEMPLATES[asideType];
  const template = pickRandom(templates, stopIndex * 13 + 5);

  return {
    type: asideType,
    spokenText: fillAsideTemplate(template, exhibit),
    placement: TYPE_PLACEMENT[asideType],
  };
}

// =============================================================================
// RHYTHM PROFILE ASSIGNMENT — Pacing shape per stop
// =============================================================================

/**
 * Role → preferred rhythm mapping.
 * Immersive is only allowed on emotional-peak and deep-dive.
 */
const ROLE_RHYTHM_AFFINITY: Record<NarrativeRole, RhythmProfile[]> = {
  "orientation":    ["standard", "quick-hit"],
  "foreshadowing":  ["quick-hit", "standard"],
  "deep-dive":      ["immersive", "standard"],
  "contrast":       ["quick-hit", "standard"],
  "emotional-peak": ["immersive", "standard"],
  "synthesis":      ["standard", "quick-hit"],
  "cooldown":       ["standard", "quick-hit"],
};

/** Roles that are allowed to be immersive. */
const IMMERSIVE_ELIGIBLE_ROLES: Set<NarrativeRole> = new Set(["emotional-peak", "deep-dive"]);

/**
 * Assign a rhythm profile to a stop.
 * - Uses role affinity as the primary signal
 * - Prevents >2 consecutive identical rhythms
 * - Caps immersive stops at 2 total
 */
export function assignRhythmProfile(
  narrativeRole: NarrativeRole,
  previousRhythms: RhythmProfile[],
  immersiveCount: number,
): RhythmProfile {
  const candidates = ROLE_RHYTHM_AFFINITY[narrativeRole] || ["standard"];

  // Check what the last two rhythms were (for the no-triple-repeat rule)
  const last1 = previousRhythms.length >= 1 ? previousRhythms[previousRhythms.length - 1] : null;
  const last2 = previousRhythms.length >= 2 ? previousRhythms[previousRhythms.length - 2] : null;
  const wouldTriple = (r: RhythmProfile) => r === last1 && r === last2;

  for (const c of candidates) {
    // Enforce immersive cap
    if (c === "immersive" && (immersiveCount >= 2 || !IMMERSIVE_ELIGIBLE_ROLES.has(narrativeRole))) {
      continue;
    }
    // Enforce no-triple-repeat
    if (wouldTriple(c)) continue;

    return c;
  }

  // Fallback: pick the first rhythm that doesn't triple
  for (const r of RHYTHM_PROFILES) {
    if (r === "immersive" && (immersiveCount >= 2 || !IMMERSIVE_ELIGIBLE_ROLES.has(narrativeRole))) continue;
    if (!wouldTriple(r)) return r;
  }

  return "standard";
}

/**
 * Repair rhythm profiles in-place to fix any remaining violations
 * (e.g. after stop reordering by constraint enforcement).
 */
export function repairRhythmProfiles(stops: PlannedStop[]): void {
  let immersiveCount = 0;

  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];

    // Rule 1: immersive only on eligible roles
    if (s.rhythmProfile === "immersive" && !IMMERSIVE_ELIGIBLE_ROLES.has(s.narrativeRole)) {
      s.rhythmProfile = "standard";
    }

    // Rule 2: cap immersive at 2
    if (s.rhythmProfile === "immersive") {
      immersiveCount++;
      if (immersiveCount > 2) {
        s.rhythmProfile = "standard";
        immersiveCount--; // undo increment
      }
    }

    // Rule 3: no triple repeat
    if (i >= 2 &&
        s.rhythmProfile === stops[i - 1].rhythmProfile &&
        s.rhythmProfile === stops[i - 2].rhythmProfile) {
      // Pick a different rhythm
      const alt = RHYTHM_PROFILES.find(r => {
        if (r === s.rhythmProfile) return false;
        if (r === "immersive" && (!IMMERSIVE_ELIGIBLE_ROLES.has(s.narrativeRole) || immersiveCount >= 2)) return false;
        return true;
      });
      if (alt) s.rhythmProfile = alt;
    }
  }
}

// =============================================================================
// MEMORY ANCHORS — Vivid metaphors visitors recall days later
// =============================================================================

/**
 * Content-driven anchor templates.  Each entry has a detector regex
 * and a pool of vivid, single-sentence metaphors using {title} and
 * {artist} placeholders.
 */
const MEMORY_ANCHOR_TEMPLATES: { detector: RegExp; anchors: string[] }[] = [
  {
    detector: /\b(portrait|face|gaze|eyes|self-portrait)\b/i,
    anchors: [
      "Think of this face as a voicemail from someone who died centuries ago — still waiting to be heard.",
      "This portrait is a mirror that only reflects one person, frozen in the moment they wanted to be remembered.",
      "Imagine this as the last photo someone ever took — except it took six months to make.",
    ],
  },
  {
    detector: /\b(landscape|sky|horizon|field|mountain|sea|river)\b/i,
    anchors: [
      "This isn't a landscape — it's a window someone built because the real one wasn't beautiful enough.",
      "Think of this scene as a breath the artist held and never let go.",
      "Imagine this as the view from a house that no longer exists.",
    ],
  },
  {
    detector: /\b(battle|war|soldier|sword|armour|shield|conflict)\b/i,
    anchors: [
      "This isn't a painting of a battle — it's the sound of metal on metal, frozen in oil.",
      "Think of this room as the moment right before the shouting starts.",
      "Imagine holding this scene in your hand like a grenade with the pin still in.",
    ],
  },
  {
    detector: /\b(sacred|religious|prayer|altar|madonna|christ|saint|angel)\b/i,
    anchors: [
      "This piece is a prayer someone made with their hands instead of their voice.",
      "Think of this as a letter to God that was never meant to be read by anyone else.",
      "Imagine this room as a whisper that's been echoing for five hundred years.",
    ],
  },
  {
    detector: /\b(abstract|modern|geometric|colour|shape|form|composition)\b/i,
    anchors: [
      "Think of this as a sentence in a language you almost understand.",
      "This is what music would look like if you could pin it to a wall.",
      "Imagine this as the inside of a feeling that doesn't have a name yet.",
    ],
  },
  {
    detector: /\b(sculpture|marble|bronze|stone|carved|figure|statue)\b/i,
    anchors: [
      "This figure is a shout that someone trapped inside a block of stone.",
      "Think of this as a person holding their breath for three hundred years.",
      "Imagine the marble remembers being a mountain — and this shape is what it became instead.",
    ],
  },
  {
    detector: /\b(textile|tapestry|weav|fabric|silk|thread|loom)\b/i,
    anchors: [
      "Think of this as a novel written in thread instead of ink.",
      "Every knot here is a decision someone made with their fingers — thousands of tiny choices.",
      "Imagine unravelling this and finding a whole life tangled inside.",
    ],
  },
  {
    detector: /\b(ceramic|pottery|vessel|vase|bowl|clay|porcelain)\b/i,
    anchors: [
      "This vessel held something once — and the shape still remembers what.",
      "Think of this as a container for silence.",
      "Imagine the hands that made this — they knew the clay better than their own face.",
    ],
  },
];

/**
 * Generic fallback anchors when no content detector matches.
 */
const MEMORY_ANCHOR_FALLBACK: string[] = [
  "Think of this room as a conversation frozen mid-sentence.",
  "Imagine carrying this piece in your pocket — what would it weigh?",
  "This is the kind of thing you'll remember at 2 AM for no reason.",
  "Think of this as a question the artist asked and never answered.",
  "Imagine showing this to someone you love. What would you say about it?",
  "This piece is a door left slightly open — you decide whether to walk through.",
];

/**
 * Generate a memory anchor for an exhibit.
 */
export function generateMemoryAnchor(
  exhibit: ExhibitData,
  stopIndex: number,
): MemoryAnchor {
  const text = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.title,
    exhibit.medium,
    exhibit.objectType,
  ].filter(Boolean).join(" ");

  // Find matching template pool
  let pool: string[] = MEMORY_ANCHOR_FALLBACK;
  for (const tpl of MEMORY_ANCHOR_TEMPLATES) {
    if (tpl.detector.test(text)) {
      pool = tpl.anchors;
      break;
    }
  }

  const anchor = pool[(stopIndex * 11 + 7) % pool.length]
    .replace(/\{title\}/g, exhibit.title || "this piece")
    .replace(/\{artist\}/g, exhibit.artist || "the artist");

  return { anchor };
}

// =============================================================================
// INTENTIONAL SILENCE — Purposeful pauses before emotional peaks
// =============================================================================

/**
 * Narrative roles and emotional intents that benefit most from a preceding
 * or succeeding silence moment.
 */
const SILENCE_AFFINITY_ROLES: Set<string> = new Set([
  "emotional-peak",
  "deep-dive",
  "contrast",
  "synthesis",
]);

const SILENCE_AFFINITY_INTENTS: Set<string> = new Set([
  "awe",
  "discomfort",
  "reflection",
  "tension",
  "intimacy",
]);

/**
 * Short framing whispers (≤ 5 words) that can optionally accompany
 * the silence.  Grouped by emotional intent.
 */
const FRAMING_WHISPERS: Record<string, string[]> = {
  awe:         ["Just look.", "Stay here a moment.", "Let it land."],
  discomfort:  ["Sit with that.", "Don't look away.", "Feel that."],
  reflection:  ["Think about that.", "Let it settle.", "Take a breath."],
  tension:     ["Wait for it.", "Hold that thought.", "Not yet."],
  intimacy:    ["Just you and this.", "Come closer.", "Listen."],
  _default:    ["Take a moment.", "Breathe.", "Just look."],
};

/**
 * Pick the best placement for the silence based on the stop's narrative role.
 */
export function pickSilencePlacement(
  narrativeRole: NarrativeRole | undefined,
  emotionalIntent: EmotionalIntent | undefined,
): SilencePlacement {
  // Before a reveal for emotional peaks and tension
  if (
    narrativeRole === "emotional-peak" ||
    emotionalIntent === "tension" ||
    emotionalIntent === "awe"
  ) {
    return "before-reveal";
  }
  // After narration for reflective / synthesis moments
  if (
    narrativeRole === "synthesis" ||
    emotionalIntent === "reflection" ||
    emotionalIntent === "discomfort"
  ) {
    return "after-narration";
  }
  // Before narration as default — a centering breath
  return "before-narration";
}

/**
 * Select which stop indices should receive a silence moment.
 *
 * Strategy:
 *   1. Score every stop by narrative role + emotional intent affinity.
 *   2. Sort by score descending.
 *   3. Greedily pick stops, skipping any that would be back-to-back.
 *   4. Keep at least 3 (or as many as possible without back-to-back).
 */
export function selectSilenceSlots(
  stops: { narrativeRole?: NarrativeRole; emotionalIntent?: EmotionalIntent }[],
  minCount: number = 3,
): Set<number> {
  const scored: { idx: number; score: number }[] = stops.map((s, idx) => {
    let score = 0;
    if (s.narrativeRole && SILENCE_AFFINITY_ROLES.has(s.narrativeRole)) score += 3;
    if (s.emotionalIntent && SILENCE_AFFINITY_INTENTS.has(s.emotionalIntent)) score += 2;
    // Slight preference for second half of tour (where peaks usually live)
    if (idx >= stops.length / 2) score += 1;
    return { idx, score };
  });

  // Sort descending by score, break ties by index (earlier first)
  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);

  const selected = new Set<number>();
  for (const { idx } of scored) {
    if (selected.has(idx - 1) || selected.has(idx + 1)) continue; // no back-to-back
    selected.add(idx);
    if (selected.size >= Math.max(minCount, 3)) break;
  }

  // If we still don't have enough, do a second pass with lower bar
  if (selected.size < minCount) {
    for (const { idx } of scored) {
      if (selected.has(idx)) continue;
      if (selected.has(idx - 1) || selected.has(idx + 1)) continue;
      selected.add(idx);
      if (selected.size >= minCount) break;
    }
  }

  return selected;
}

/**
 * Generate a silence moment for a stop.
 */
export function generateSilenceMoment(
  narrativeRole: NarrativeRole | undefined,
  emotionalIntent: EmotionalIntent | undefined,
  stopIndex: number,
): SilenceMoment {
  const placement = pickSilencePlacement(narrativeRole, emotionalIntent);

  // Duration: 1.5s for before-reveal / after-narration, 1s for before-narration
  const durationSec = placement === "before-narration" ? 1 : 1.5;

  // Pick a framing whisper ~50% of the time
  const useWhisper = (stopIndex * 13 + 5) % 2 === 0;
  let framingWhisper: string | undefined;
  if (useWhisper) {
    const intentKey = emotionalIntent && FRAMING_WHISPERS[emotionalIntent]
      ? emotionalIntent
      : "_default";
    const pool = FRAMING_WHISPERS[intentKey];
    framingWhisper = pool[(stopIndex * 7 + 3) % pool.length];
  }

  return { durationSec, placement, framingWhisper };
}

// =============================================================================
// EXISTENTIAL CONTEXT — Why this exists, why here, why then, why it matters
// =============================================================================

/**
 * Content detectors that map exhibit text to specific existential questions.
 * Each detector has a regex and a pool of template strings with {title},
 * {artist}, {period}, {medium} placeholders.
 */
const WHY_MADE_DETECTORS: { detector: RegExp; templates: string[] }[] = [
  {
    detector: /\b(commission|patron|order|request|court)\b/i,
    templates: [
      "This wasn't made on a whim — someone powerful asked for it, and the reason tells you everything about what mattered then.",
      "Behind {title} is a commission, a deal between money and talent that shaped what you see on this wall.",
    ],
  },
  {
    detector: /\b(protest|revolution|resist|dissent|freedom|oppression)\b/i,
    templates: [
      "{artist} made this because staying silent wasn't an option. This is art as a raised fist.",
      "This exists because someone needed to say what couldn't be spoken aloud.",
    ],
  },
  {
    detector: /\b(devot|faith|sacred|worship|prayer|ritual)\b/i,
    templates: [
      "This was made to bring people closer to something they couldn't see — faith made physical.",
      "Before this was art, it was a prayer. {artist} built it as a bridge to the divine.",
    ],
  },
  {
    detector: /\b(experiment|innovat|technique|breakthrough|discover)\b/i,
    templates: [
      "{artist} made this to prove something was possible — it's an experiment that happened to become a masterpiece.",
      "This exists because {artist} wanted to break the rules of {medium} and see what happened.",
    ],
  },
];

const WHY_HERE_DETECTORS: { detector: RegExp; templates: string[] }[] = [
  {
    detector: /\b(donat|gift|bequest|collection|acquir)\b/i,
    templates: [
      "It's here because someone believed this object deserved a permanent audience — and they gave it one.",
      "This piece travelled from private hands to public walls. The journey here is its own story.",
    ],
  },
  {
    detector: /\b(loot|seiz|stolen|restitut|repatriat|colonial)\b/i,
    templates: [
      "Why it's here is complicated — and that complication is part of what makes looking at it uncomfortable.",
      "The path this took to reach this room is tangled with power, conquest, and questions we're still arguing about.",
    ],
  },
];

const WHY_THEN_DETECTORS: { detector: RegExp; templates: string[] }[] = [
  {
    detector: /\b(war|plague|famine|crisis|collaps|upheaval)\b/i,
    templates: [
      "This was made during a crisis — and you can feel the urgency if you look closely.",
      "The world around {artist} was falling apart. This is what they chose to make in the middle of it.",
    ],
  },
  {
    detector: /\b(renaissance|enlightenment|golden age|boom|flourish)\b/i,
    templates: [
      "This came from a moment when everything seemed possible — you can see the confidence in every detail.",
      "The {period} wasn't just a label — it was a mood. This object carries that mood.",
    ],
  },
  {
    detector: /\b(industrial|modern|machine|urban|factory)\b/i,
    templates: [
      "Machines were changing everything when this was made — and {artist} was watching.",
      "This belongs to a moment when the old world was disappearing and nobody knew what came next.",
    ],
  },
];

const WHY_STILL_MATTERS_TEMPLATES: string[] = [
  "We keep coming back to this because the question it asks hasn't been answered yet.",
  "Strip away the date and the frame — what you're looking at is still happening, right now, somewhere.",
  "This matters today because the feeling it captures didn't end when {artist} put down the brush.",
  "Centuries later, people still stop in front of this. That pause — that's the proof it still matters.",
  "What makes this relevant isn't the technique. It's the fact that it still makes you feel something you can't quite name.",
];

/**
 * Fallbacks when no content detector matches a specific question.
 */
const WHY_MADE_FALLBACK: string[] = [
  "Someone decided this needed to exist — that decision alone is worth thinking about.",
  "This was made because {artist} had something to say that words alone couldn't carry.",
];

const WHY_HERE_FALLBACK: string[] = [
  "It ended up in this room through a chain of choices — collectors, curators, accidents of history.",
  "Why this room, this wall, this light? Because someone decided you should see it exactly like this.",
];

const WHY_THEN_FALLBACK: string[] = [
  "The moment this was made shaped everything about it — the materials, the mood, the meaning.",
  "You can't separate this from its time. The {period} is baked into every surface.",
];

/**
 * Determine which existential questions are most relevant for an exhibit
 * and generate answers.
 *
 * Strategy:
 *   1. Build a text corpus from exhibit fields.
 *   2. Run detectors for each question; pick best-match template.
 *   3. Every stop gets at least one answer.
 *   4. To guarantee tour-wide coverage of all 4 questions, the caller
 *      does a post-loop repair pass.
 */
export function generateExistentialContext(
  exhibit: ExhibitData,
  stopIndex: number,
  totalStops: number,
): ExistentialContext {
  const corpus = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.artistBio,
    exhibit.culture,
    exhibit.period,
    exhibit.medium,
  ].filter(Boolean).join(" ");

  const fill = (tpl: string) =>
    tpl
      .replace(/\{title\}/g, exhibit.title || "this piece")
      .replace(/\{artist\}/g, exhibit.artist || "the artist")
      .replace(/\{period\}/g, exhibit.period || exhibit.date || "its era")
      .replace(/\{medium\}/g, exhibit.medium || "this medium");

  const pick = (pool: string[], idx: number) =>
    pool[(idx * 13 + 7) % pool.length];

  // Try each question
  let whyMade: string | undefined;
  for (const d of WHY_MADE_DETECTORS) {
    if (d.detector.test(corpus)) {
      whyMade = fill(pick(d.templates, stopIndex));
      break;
    }
  }

  let whyHere: string | undefined;
  for (const d of WHY_HERE_DETECTORS) {
    if (d.detector.test(corpus)) {
      whyHere = fill(pick(d.templates, stopIndex));
      break;
    }
  }

  let whyThen: string | undefined;
  for (const d of WHY_THEN_DETECTORS) {
    if (d.detector.test(corpus)) {
      whyThen = fill(pick(d.templates, stopIndex));
      break;
    }
  }

  // why-still-matters always has a viable answer
  const whyStillMatters = fill(pick(WHY_STILL_MATTERS_TEMPLATES, stopIndex));

  // Guarantee at least one answer per stop
  const hasAny = [whyMade, whyHere, whyThen, whyStillMatters].some(
    v => v && v.trim().length >= 20,
  );

  if (!hasAny) {
    // Force whyStillMatters (always meaningful)
    return { whyStillMatters };
  }

  return {
    ...(whyMade ? { whyMade } : {}),
    ...(whyHere ? { whyHere } : {}),
    ...(whyThen ? { whyThen } : {}),
    ...(whyStillMatters ? { whyStillMatters } : {}),
  };
}

/**
 * Post-loop repair: ensure all four existential questions are covered
 * across the tour.  If a question is missing, inject a fallback answer
 * into the most suitable stop.
 */
export function repairExistentialCoverage(
  stops: { existentialContext: ExistentialContext; exhibit: ExhibitData }[],
): void {
  const coverage = new Set<ExistentialQuestion>();
  for (const s of stops) {
    const ctx = s.existentialContext;
    if (ctx.whyMade && ctx.whyMade.length >= 20) coverage.add("why-made");
    if (ctx.whyHere && ctx.whyHere.length >= 20) coverage.add("why-here");
    if (ctx.whyThen && ctx.whyThen.length >= 20) coverage.add("why-then");
    if (ctx.whyStillMatters && ctx.whyStillMatters.length >= 20) coverage.add("why-still-matters");
  }

  const fill = (tpl: string, exhibit: ExhibitData) =>
    tpl
      .replace(/\{title\}/g, exhibit.title || "this piece")
      .replace(/\{artist\}/g, exhibit.artist || "the artist")
      .replace(/\{period\}/g, exhibit.period || exhibit.date || "its era")
      .replace(/\{medium\}/g, exhibit.medium || "this medium");

  const missing: { q: ExistentialQuestion; field: keyof ExistentialContext; fallback: string[] }[] = [
    { q: "why-made", field: "whyMade", fallback: WHY_MADE_FALLBACK },
    { q: "why-here", field: "whyHere", fallback: WHY_HERE_FALLBACK },
    { q: "why-then", field: "whyThen", fallback: WHY_THEN_FALLBACK },
    { q: "why-still-matters", field: "whyStillMatters", fallback: WHY_STILL_MATTERS_TEMPLATES },
  ];

  for (const { q, field, fallback } of missing) {
    if (coverage.has(q)) continue;

    // Assign to the stop with the fewest existing answers (spread coverage)
    let bestIdx = 0;
    let bestCount = Infinity;
    for (let i = 0; i < stops.length; i++) {
      const ctx = stops[i].existentialContext;
      const count = [ctx.whyMade, ctx.whyHere, ctx.whyThen, ctx.whyStillMatters]
        .filter(v => v && v.length >= 20).length;
      if (count < bestCount) {
        bestCount = count;
        bestIdx = i;
      }
    }

    const tpl = fallback[bestIdx % fallback.length];
    (stops[bestIdx].existentialContext as any)[field] = fill(tpl, stops[bestIdx].exhibit);
  }
}

// =============================================================================
// TEMPORAL MODULATION — Compressing centuries or stretching a single second
// =============================================================================

/**
 * Content signals that suggest a "compress" lens — vast spans collapsed
 * into a single moment.
 */
const COMPRESS_DETECTORS: RegExp[] = [
  /\b(centur|millennium|dynasty|era|epoch|generation|ancient|medieval|civiliz)\b/i,
  /\b(tradition|lineage|heritage|legacy|endur|surviv|persist)\b/i,
  /\b(\d{3,4})\s*[-–]\s*(\d{3,4})/,  // date ranges spanning centuries
];

/**
 * Content signals that suggest a "stretch" lens — a single gesture or
 * second magnified into a full story.
 */
const STRETCH_DETECTORS: RegExp[] = [
  /\b(gesture|brushstroke|glance|touch|fold|crack|drip|stitch|chisel)\b/i,
  /\b(moment|instant|second|breath|pause|frozen|still|capture)\b/i,
  /\b(detail|close-up|miniature|tiny|subtle|barely|almost)\b/i,
];

/**
 * Spoken cue templates per scale, with {title}, {artist}, {period},
 * {timeSpan} placeholders.
 */
const TEMPORAL_CUE_TEMPLATES: Record<TemporalScale, string[]> = {
  compress: [
    "Five hundred years collapse into this one look.",
    "Everything that happened between {timeSpan} — all of it funnels into what you're seeing right now.",
    "Centuries of {period} thinking, compressed into a single surface.",
    "Imagine folding {timeSpan} into an envelope small enough to hold in your hand — that's this.",
    "Whole dynasties rose and fell while this idea took shape. And here it is, in one room.",
    "This carries the weight of {timeSpan}. You're looking at compressed time.",
  ],
  stretch: [
    "Slow down here. This one brushstroke — just this one — took a decision that changed everything.",
    "Forget the whole painting for a moment. Just look at the hand. That gesture is a story by itself.",
    "There's a single second frozen here — and it has more to say than some entire galleries.",
    "This detail is so small most people never see it. But once you do, you can't unsee it.",
    "The artist paused right here. You can feel the hesitation. That pause is the whole point.",
    "One breath. That's all this captures — but it's the most honest breath in the room.",
  ],
  juxtapose: [
    "Stand here and you're in two centuries at once. The {period} made this, but right now it's talking to you.",
    "This was made in a world that looks nothing like ours — and yet the feeling hasn't moved an inch.",
    "Then and now, side by side. The gap is smaller than you'd think.",
    "Put {timeSpan} next to today — the difference isn't as big as the label makes it sound.",
    "The artist couldn't have imagined you standing here. And yet they made this for exactly this moment.",
    "Two timelines collide in front of this piece. Neither one wins.",
  ],
};

/**
 * Time-span descriptions derived from exhibit dates/periods.
 */
export function deriveTimeSpan(exhibit: ExhibitData): string {
  if (exhibit.date) {
    // Try to detect a range like "1503-1519"
    const rangeMatch = exhibit.date.match(/(\d{3,4})\s*[-–]\s*(\d{3,4})/);
    if (rangeMatch) return `${rangeMatch[1]}–${rangeMatch[2]}`;
    // Single date — span to present
    const yearMatch = exhibit.date.match(/(\d{3,4})/);
    if (yearMatch) {
      const year = parseInt(yearMatch[1], 10);
      if (year < 1900) return `${year} to today`;
    }
    return exhibit.date;
  }
  if (exhibit.period) return `the ${exhibit.period}`;
  return "centuries";
}

/**
 * Choose the best temporal scale for an exhibit.
 */
export function chooseTemporalScale(
  exhibit: ExhibitData,
  stopIndex: number,
  totalStops: number,
  prevScale: TemporalScale | undefined,
  consecutiveCount: number,
): TemporalScale {
  const corpus = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.artistBio,
    exhibit.period,
    exhibit.date,
    exhibit.medium,
  ].filter(Boolean).join(" ");

  // Score each scale by content affinity
  const scores: Record<TemporalScale, number> = { compress: 0, stretch: 0, juxtapose: 0 };

  for (const re of COMPRESS_DETECTORS) {
    if (re.test(corpus)) scores.compress += 2;
  }
  for (const re of STRETCH_DETECTORS) {
    if (re.test(corpus)) scores.stretch += 2;
  }

  // Juxtapose works well for the second half of tours and when dates exist
  if (exhibit.date && stopIndex >= totalStops / 2) scores.juxtapose += 2;
  if (exhibit.period) scores.juxtapose += 1;

  // Break ties with variety: avoid more than 3 consecutive same scale
  if (prevScale && consecutiveCount >= 2) {
    scores[prevScale] -= 3; // strongly discourage a 4th repeat
  }
  // Mild variety bonus
  if (prevScale) {
    for (const s of TEMPORAL_SCALES) {
      if (s !== prevScale) scores[s] += 1;
    }
  }

  // Pick highest scoring
  let best: TemporalScale = "compress";
  let bestScore = -Infinity;
  for (const s of TEMPORAL_SCALES) {
    if (scores[s] > bestScore) {
      bestScore = scores[s];
      best = s;
    }
  }

  return best;
}

/**
 * Generate a temporal modulation for a stop.
 */
export function generateTemporalModulation(
  exhibit: ExhibitData,
  stopIndex: number,
  totalStops: number,
  prevScale: TemporalScale | undefined,
  consecutiveCount: number,
): TemporalModulation {
  const scale = chooseTemporalScale(exhibit, stopIndex, totalStops, prevScale, consecutiveCount);
  const timeSpan = deriveTimeSpan(exhibit);

  const pool = TEMPORAL_CUE_TEMPLATES[scale];
  const raw = pool[(stopIndex * 11 + 3) % pool.length];
  const spokenCue = raw
    .replace(/\{title\}/g, exhibit.title || "this piece")
    .replace(/\{artist\}/g, exhibit.artist || "the artist")
    .replace(/\{period\}/g, exhibit.period || "its era")
    .replace(/\{timeSpan\}/g, timeSpan);

  return { scale, spokenCue, timeSpan };
}

// =============================================================================
// IMPLICIT PERSONALIZATION — Silent preference inference from visitor behavior
// =============================================================================

/**
 * Narrative roles where explicit preference questions are permitted.
 */
const EXPLICIT_QUESTION_ROLES: Set<NarrativeRole> = new Set([
  "synthesis",
  "cooldown",
  "contrast",
]);

/**
 * Reflection questions — short, conversational prompts used only when
 * confidence in the visitor profile is low and the stop role allows it.
 */
const REFLECTION_QUESTIONS: string[] = [
  "Want more of that, or shall we keep moving?",
  "Too much detail, or just right?",
  "Should I go deeper here, or save time for later?",
  "Shall I slow down, or are you ready to move on?",
  "More context, or more objects?",
];

/**
 * Build adaptation directives for a stop based on its narrative role,
 * rhythm profile, and emotional intent.
 */
export function buildAdaptationDirectives(
  narrativeRole: NarrativeRole | undefined,
  rhythmProfile: RhythmProfile | undefined,
  emotionalIntent: EmotionalIntent | undefined,
): AdaptationDirective[] {
  const directives: AdaptationDirective[] = [];

  // ── Depth appetite adaptations ──────────────────────────────────────
  // Low depth → abbreviate, quicken pace
  directives.push({
    dimension: "depthAppetite",
    trigger: "low",
    action: {
      durationFactor: 0.65,
      narrationVariant: "abbreviated",
      ssmlRate: "+12%",
      description: "Visitor prefers brevity — shorten narration, quicken pace.",
    },
  });

  // High depth → extend, slow down (but only on suitable stops)
  if (
    narrativeRole === "deep-dive" ||
    narrativeRole === "emotional-peak" ||
    rhythmProfile === "immersive"
  ) {
    directives.push({
      dimension: "depthAppetite",
      trigger: "high",
      action: {
        durationFactor: 1.35,
        narrationVariant: "extended",
        ssmlRate: "-8%",
        description: "Visitor is engaged deeply — extend narration, slow pace.",
      },
    });
  }

  // ── Pacing preference adaptations ───────────────────────────────────
  // Slow pacer → longer pauses, gentler SSML rate
  directives.push({
    dimension: "pacingPreference",
    trigger: "high",
    action: {
      ssmlRate: "-15%",
      durationFactor: 1.2,
      description: "Visitor is lingering — slow delivery, let moments breathe.",
    },
  });

  // Fast pacer → crisper delivery
  directives.push({
    dimension: "pacingPreference",
    trigger: "low",
    action: {
      ssmlRate: "+10%",
      durationFactor: 0.8,
      description: "Visitor moves quickly — energetic, concise delivery.",
    },
  });

  // ── Tone gravity adaptations ────────────────────────────────────────
  // Light tone seeker at a serious stop → inject warmth
  if (
    emotionalIntent === "discomfort" ||
    emotionalIntent === "tension" ||
    emotionalIntent === "awe"
  ) {
    directives.push({
      dimension: "toneGravity",
      trigger: "low",
      action: {
        toneShift: "lighter",
        description: "Visitor prefers lighter tone — soften intensity, add warmth.",
      },
    });
  }

  // Scholarly seeker at a light stop → add depth
  if (
    emotionalIntent === "humor" ||
    emotionalIntent === "curiosity"
  ) {
    directives.push({
      dimension: "toneGravity",
      trigger: "high",
      action: {
        toneShift: "deeper",
        description: "Visitor prefers depth — add scholarly nuance.",
      },
    });
  }

  return directives;
}

/**
 * Generate stop personalization for a single stop.
 */
export function generateStopPersonalization(
  narrativeRole: NarrativeRole | undefined,
  rhythmProfile: RhythmProfile | undefined,
  emotionalIntent: EmotionalIntent | undefined,
  stopIndex: number,
  totalStops: number,
): StopPersonalization {
  const adaptations = buildAdaptationDirectives(
    narrativeRole,
    rhythmProfile,
    emotionalIntent,
  );

  // Explicit questions only at reflection-appropriate roles
  const allowExplicitQuestion =
    !!narrativeRole && EXPLICIT_QUESTION_ROLES.has(narrativeRole);

  let reflectionQuestion: string | undefined;
  if (allowExplicitQuestion) {
    reflectionQuestion = REFLECTION_QUESTIONS[
      (stopIndex * 7 + 3) % REFLECTION_QUESTIONS.length
    ];
  }

  return { adaptations, allowExplicitQuestion, reflectionQuestion };
}

// =============================================================================
// NEGATIVE GUIDANCE — Counterintuitive viewing directions
// =============================================================================

/**
 * Content-aware negative guidance templates.
 * Each entry has a detector regex and a pool of { avoidFocus, redirectTo,
 * reason, spokenTemplate } objects.  spokenTemplate uses {avoid} and
 * {redirect} placeholders.
 */
interface NegativeGuidanceTemplate {
  avoidFocus: string;
  redirectTo: string;
  reason: string;
  spokenTemplate: string;
}

const NEGATIVE_GUIDANCE_TEMPLATES: {
  detector: RegExp;
  templates: NegativeGuidanceTemplate[];
}[] = [
  {
    detector: /\b(portrait|face|gaze|eyes|self-portrait)\b/i,
    templates: [
      {
        avoidFocus: "the face and expression",
        redirectTo: "the hands and what they're holding",
        reason: "Hands reveal status, trade, and personality — things the face was trained to hide.",
        spokenTemplate: "Don't worry about the face yet — look at the hands first. They tell you what the smile won't.",
      },
      {
        avoidFocus: "the subject's eyes",
        redirectTo: "the background behind the figure",
        reason: "The background is the artist's commentary — it shows the world the subject wanted you to see.",
        spokenTemplate: "Skip the eyes for a moment. Look at what's behind them — that background is the real message.",
      },
    ],
  },
  {
    detector: /\b(landscape|sky|horizon|field|mountain|river|sea)\b/i,
    templates: [
      {
        avoidFocus: "the dramatic sky or horizon",
        redirectTo: "the foreground details at the bottom edge",
        reason: "The foreground is where the artist hid their opinion about the world — tiny figures, broken fences, abandoned tools.",
        spokenTemplate: "Ignore the sky for now — everyone looks up. Look down instead, at the very bottom edge. That's where the story hides.",
      },
      {
        avoidFocus: "the central subject of the landscape",
        redirectTo: "what's happening at the edges",
        reason: "Edges are where painters put the things they didn't want censored or questioned.",
        spokenTemplate: "Don't look at the centre — look at the margins. The edges of this painting are where the artist was most honest.",
      },
    ],
  },
  {
    detector: /\b(battle|war|soldier|sword|armour|conflict)\b/i,
    templates: [
      {
        avoidFocus: "the heroes and main figures",
        redirectTo: "the fallen, wounded, or fleeing in the margins",
        reason: "The margins show the cost the commissioner didn't want you to dwell on.",
        spokenTemplate: "Don't look at the heroes — look at the ones on the ground. That's the part nobody was paying to see.",
      },
    ],
  },
  {
    detector: /\b(sacred|religious|madonna|christ|saint|altar)\b/i,
    templates: [
      {
        avoidFocus: "the holy figures at the centre",
        redirectTo: "the ordinary people at the edges or below",
        reason: "The real humanity is in the crowd — the artist painted belief through the faces of real neighbours.",
        spokenTemplate: "Skip the saints for a second — look at the ordinary faces around them. Those are the artist's neighbours. That's where real belief lives.",
      },
    ],
  },
  {
    detector: /\b(abstract|modern|colour|shape|form|composition)\b/i,
    templates: [
      {
        avoidFocus: "the bold colours or dominant shapes",
        redirectTo: "the texture and surface marks",
        reason: "The texture shows the artist's body — speed, pressure, hesitation. The colour is just the costume.",
        spokenTemplate: "Don't get caught by the colour — step closer and look at the surface. Every scrape and drag mark is a decision the artist made with their body.",
      },
    ],
  },
  {
    detector: /\b(sculpture|marble|bronze|stone|carved|statue)\b/i,
    templates: [
      {
        avoidFocus: "the face or front of the sculpture",
        redirectTo: "the back or base — the parts not meant for display",
        reason: "Unfinished or hidden surfaces reveal the maker's process and priorities.",
        spokenTemplate: "Don't stand where everyone else stands — walk around and look at the back. The parts nobody was supposed to see tell you more than the front ever will.",
      },
    ],
  },
  {
    detector: /\b(textile|tapestry|weav|fabric|silk)\b/i,
    templates: [
      {
        avoidFocus: "the grand scene or figures woven in",
        redirectTo: "the borders and repeating patterns at the edges",
        reason: "Borders encode symbols, status markers, and messages separate from the main image.",
        spokenTemplate: "Forget the big picture for a second — look at the border. Those patterns aren't decoration. They're a code that tells you who this was made for.",
      },
    ],
  },
];

/**
 * Generic fallback templates for when no content detector matches.
 */
const NEGATIVE_GUIDANCE_FALLBACK: NegativeGuidanceTemplate[] = [
  {
    avoidFocus: "the most obvious focal point",
    redirectTo: "the smallest detail in the corner",
    reason: "The least noticed element often carries the artist's most personal statement.",
    spokenTemplate: "Don't look at what grabs you first — find the smallest thing in the corner. That's usually where the real story is hiding.",
  },
  {
    avoidFocus: "the label and title card",
    redirectTo: "the object itself, without reading first",
    reason: "Labels front-load interpretation — looking first lets you form your own impression.",
    spokenTemplate: "Don't read the label yet. Look first. Let the thing speak before the museum tells you what to think.",
  },
  {
    avoidFocus: "the most famous element everyone photographs",
    redirectTo: "what's directly next to it that nobody stops for",
    reason: "Proximity in a gallery is never accidental — the neighbour was chosen to create a conversation.",
    spokenTemplate: "Ignore the piece everyone's photographing. Look at what's right next to it — the curator put it there for a reason, and almost nobody notices.",
  },
];

/**
 * Select which stop indices should receive negative guidance.
 * Target: 20–40% of stops, evenly spread, never back-to-back.
 */
export function selectNegativeGuidanceSlots(stopCount: number): Set<number> {
  const target = Math.max(
    Math.round(stopCount * 0.25),
    Math.min(2, stopCount),
  );
  const capped = Math.min(target, Math.floor(stopCount * 0.4));

  const selected = new Set<number>();
  if (stopCount <= 2) {
    selected.add(0);
    return selected;
  }

  // Spread evenly
  const step = stopCount / capped;
  for (let j = 0; j < capped; j++) {
    const idx = Math.min(Math.round(j * step + step * 0.4), stopCount - 1);
    // Never back-to-back
    if (selected.has(idx - 1) || selected.has(idx + 1)) continue;
    selected.add(idx);
  }

  return selected;
}

/**
 * Generate negative guidance for an exhibit.
 */
export function generateNegativeGuidance(
  exhibit: ExhibitData,
  stopIndex: number,
): NegativeGuidance {
  const corpus = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.title,
    exhibit.medium,
    exhibit.objectType,
  ].filter(Boolean).join(" ");

  // Find matching template pool
  let pool: NegativeGuidanceTemplate[] = NEGATIVE_GUIDANCE_FALLBACK;
  for (const entry of NEGATIVE_GUIDANCE_TEMPLATES) {
    if (entry.detector.test(corpus)) {
      pool = entry.templates;
      break;
    }
  }

  const tpl = pool[(stopIndex * 11 + 5) % pool.length];

  return {
    avoidFocus: tpl.avoidFocus,
    redirectTo: tpl.redirectTo,
    reason: tpl.reason,
    spokenText: tpl.spokenTemplate
      .replace(/\{avoid\}/g, tpl.avoidFocus)
      .replace(/\{redirect\}/g, tpl.redirectTo),
  };
}

// =============================================================================
// GUIDE VULNERABILITY — Admitting uncertainty or debate (once per tour)
// =============================================================================

/**
 * Content-aware vulnerability templates.  Each has a detector regex
 * and a pool of { kind, subject, spokenText } objects.
 */
interface VulnerabilityTemplate {
  kind: VulnerabilityKind;
  subject: string;
  spokenText: string;
}

const VULNERABILITY_TEMPLATES: {
  detector: RegExp;
  templates: VulnerabilityTemplate[];
}[] = [
  {
    detector: /\b(attribu|workshop|circle of|school of|follower|manner of|after)\b/i,
    templates: [
      {
        kind: "scholarly-debate",
        subject: "disputed attribution of the work",
        spokenText: "There's genuine scholarly disagreement about who made this. Different art historians have proposed different attributions — and the current evidence hasn't settled the question definitively.",
      },
      {
        kind: "personal-uncertainty",
        subject: "whether the credited artist truly painted it",
        spokenText: "The label credits one name, but published scholarship has proposed at least two other attributions. It's a question that remains open among specialists.",
      },
    ],
  },
  {
    detector: /\b(dat(e|ing)|undated|circa|approximate|uncertain.*period)\b/i,
    templates: [
      {
        kind: "scholarly-debate",
        subject: "the uncertain dating of this piece",
        spokenText: "We say it's from around this period, but the truth is we're guessing within a century. That uncertainty is part of the story.",
      },
    ],
  },
  {
    detector: /\b(symbol|meaning|interpret|allegory|iconograph)\b/i,
    templates: [
      {
        kind: "scholarly-debate",
        subject: "what the symbolism actually means",
        spokenText: "Historians still argue about what this means — and honestly, I'm not sure either. Maybe the artist wanted it that way.",
      },
      {
        kind: "open-question",
        subject: "whether the symbolism was intentional",
        spokenText: "Was this symbolism deliberate, or are we reading things in? That's a question nobody has settled, and I find that more interesting than any answer.",
      },
    ],
  },
  {
    detector: /\b(purpose|function|use|ritual|ceremon)\b/i,
    templates: [
      {
        kind: "open-question",
        subject: "the original purpose of the object",
        spokenText: "We think we know what this was for — but honestly, we're projecting our logic onto people who thought very differently. The real answer might surprise us.",
      },
    ],
  },
  {
    detector: /\b(restor|conserv|repair|clean|overpainting|retouched)\b/i,
    templates: [
      {
        kind: "personal-uncertainty",
        subject: "how much of the original survives restoration",
        spokenText: "This has been restored more than once. How much of what you see is the original artist's hand, and how much is a later conservator's? I genuinely don't know.",
      },
    ],
  },
  {
    detector: /\b(provenance|origin|looted|stolen|acquired|colonial)\b/i,
    templates: [
      {
        kind: "scholarly-debate",
        subject: "the ethics of how this arrived here",
        spokenText: "There's an uncomfortable question behind this piece — should it even be here? Smart people disagree, and I don't think there's a clean answer.",
      },
    ],
  },
];

/**
 * Generic fallback templates.
 */
const VULNERABILITY_FALLBACK: VulnerabilityTemplate[] = [
  {
    kind: "personal-uncertainty",
    subject: "the artist's true intention",
    spokenText: "I've looked at this many times, and I still change my mind about what it means. I think that's the point — it's meant to stay open.",
  },
  {
    kind: "scholarly-debate",
    subject: "an ongoing academic disagreement",
    spokenText: "Experts have argued about this for decades and still haven't agreed. I find that reassuring — it means the question is worth asking.",
  },
  {
    kind: "open-question",
    subject: "a question the work leaves unanswered",
    spokenText: "There's something unresolved here that nobody — not the curator, not the scholar, not me — can fully explain. And maybe that's what makes it unforgettable.",
  },
];

/**
 * Pick the best stop for the single vulnerability moment.
 *
 * Strategy: prefer stops with narrative roles that suit introspection
 * (deep-dive, contrast, synthesis) and emotional intents that pair
 * well with honesty (reflection, discomfort, curiosity).
 * Place it in the middle third to avoid weakening the opening or climax.
 */
export function selectVulnerabilityStop(
  stops: { narrativeRole?: NarrativeRole; emotionalIntent?: EmotionalIntent; exhibit: ExhibitData }[],
): number {
  const middleStart = Math.floor(stops.length / 3);
  const middleEnd = Math.ceil((stops.length * 2) / 3);

  const ROLE_SCORES: Partial<Record<NarrativeRole, number>> = {
    "deep-dive": 3,
    "contrast": 3,
    "synthesis": 2,
    "foreshadowing": 1,
  };
  const INTENT_SCORES: Partial<Record<EmotionalIntent, number>> = {
    reflection: 3,
    discomfort: 2,
    curiosity: 2,
    intimacy: 1,
  };

  let bestIdx = middleStart;
  let bestScore = -Infinity;

  for (let i = middleStart; i < middleEnd && i < stops.length; i++) {
    const s = stops[i];
    let score = 0;
    if (s.narrativeRole) score += ROLE_SCORES[s.narrativeRole] ?? 0;
    if (s.emotionalIntent) score += INTENT_SCORES[s.emotionalIntent] ?? 0;

    // Bonus if exhibit content matches a vulnerability detector
    const corpus = [
      s.exhibit.description, s.exhibit.significance, s.exhibit.visualDetails,
    ].filter(Boolean).join(" ");
    for (const entry of VULNERABILITY_TEMPLATES) {
      if (entry.detector.test(corpus)) { score += 4; break; }
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return bestIdx;
}

/**
 * Generate the guide vulnerability moment for a stop.
 */
export function generateGuideVulnerability(
  exhibit: ExhibitData,
  stopIndex: number,
): GuideVulnerability {
  const corpus = [
    exhibit.description, exhibit.significance, exhibit.visualDetails,
    exhibit.artistBio, exhibit.culture, exhibit.period,
  ].filter(Boolean).join(" ");

  let pool: VulnerabilityTemplate[] = VULNERABILITY_FALLBACK;
  for (const entry of VULNERABILITY_TEMPLATES) {
    if (entry.detector.test(corpus)) {
      pool = entry.templates;
      break;
    }
  }

  const tpl = pool[(stopIndex * 7 + 3) % pool.length];
  return {
    kind: tpl.kind,
    subject: tpl.subject,
    spokenText: tpl.spokenText,
  };
}

// =============================================================================
// VISITOR IDENTITY MIRRORING — Subtly reflect the visitor's situation
// =============================================================================

/**
 * Framing style per visitor context — how pronouns, pacing language,
 * and spatial references shift.
 */
const FRAMING_STYLES: Record<VisitorContext, string> = {
  solo:   "quiet second-person, introspective invitation",
  group:  "inclusive plural, shared discovery language",
  rushed: "direct, present-tense, no-filler momentum",
};

/**
 * Spoken cue pools per visitor context, keyed by emotional intent for
 * tighter fit.  Each cue subtly mirrors the visitor's situation without
 * naming it.  {title} and {artist} placeholders are filled at runtime.
 */
const MIRRORING_CUES: Record<VisitorContext, Record<string, string[]>> = {
  solo: {
    awe:        [
      "It's just you and this piece right now — let that register.",
      "No one is watching you look. Take the time this deserves.",
    ],
    curiosity:  [
      "Follow your own eye here — where does it land first?",
      "There's nobody to agree with. Your reading is the only one that matters right now.",
    ],
    discomfort: [
      "Sit with this feeling for a moment — it's yours alone to sort through.",
      "You don't have to explain your reaction to anyone. Just notice it.",
    ],
    intimacy:   [
      "This is a private conversation between you and {artist}.",
      "Imagine the artist made this knowing only one person would be standing here.",
    ],
    humor:      [
      "Smile if you want to — nobody's checking.",
      "This is the kind of thing you'll laugh about later, on the walk home.",
    ],
    reflection: [
      "Take a breath. This room has nowhere to be either.",
      "There's no one waiting for your verdict. Just let it settle.",
    ],
    tension:    [
      "Feel that tightness? That's just you and the work, in disagreement.",
      "Hold the discomfort. You don't owe anyone a resolved opinion.",
    ],
    _default:   [
      "This moment is entirely yours — no one else sees it the same way.",
      "Let your attention wander. There's no wrong way to look when it's just you.",
    ],
  },
  group: {
    awe:        [
      "Look at each other for a second — you're all seeing this for the first time together.",
      "There's something about standing in front of this with other people that changes it.",
    ],
    curiosity:  [
      "See if someone next to you noticed something different — they probably did.",
      "Point something out to each other. Two pairs of eyes always find more.",
    ],
    discomfort: [
      "Glance at the people around you — you're all feeling something right now.",
      "There's comfort in knowing you're not the only one unsettled by this.",
    ],
    intimacy:   [
      "This is the kind of thing you'll talk about over dinner tonight.",
      "Lean in together — {artist} made this for exactly this kind of closeness.",
    ],
    humor:      [
      "You can laugh — that's half the point of seeing this together.",
      "Catch someone's eye. If they're smiling too, you've found your person.",
    ],
    reflection: [
      "Take a quiet moment together. Not everything needs words right away.",
      "Stand here a little longer — this is the kind of stop you'll remember as a group.",
    ],
    tension:    [
      "You might disagree about this — and that's exactly what makes it worth seeing together.",
      "Notice how different people react differently. That gap is the conversation.",
    ],
    _default:   [
      "This is better together — each of you is bringing something to it.",
      "Share a look. Sometimes the best part of a museum is who you're with.",
    ],
  },
  rushed: {
    awe:        [
      "Ten seconds is enough — this one hits fast.",
      "You don't need long. One good look and this stays with you.",
    ],
    curiosity:  [
      "Quick scan — what's the first thing that doesn't make sense? That's the interesting part.",
      "Trust your first impression here. It's usually right when you're moving fast.",
    ],
    discomfort: [
      "This one lands quick. Don't overthink it — just let it register.",
      "You felt that? Good. Keep moving, but carry it with you.",
    ],
    intimacy:   [
      "A glance is enough. Some things don't need time to connect.",
      "Even at this pace, this one reaches you. Notice that.",
    ],
    humor:      [
      "Quick win — this one's fun. Take it and go.",
      "Fastest smile in the gallery. You're welcome.",
    ],
    reflection: [
      "One deep breath, one look. That's all this needs.",
      "Even in a rush, some things make you pause. This is one.",
    ],
    tension:    [
      "This is uncomfortable and you're moving fast. Perfect — it sticks better that way.",
      "No time to resolve this. Carry the question with you.",
    ],
    _default:   [
      "You're moving fast, and that's fine — this piece meets you at your speed.",
      "Quick doesn't mean shallow. You're seeing exactly what you need to see.",
    ],
  },
};

/**
 * Generate visitor mirroring for a stop.
 *
 * The visitor context is determined once per tour (passed in).
 * Each stop gets a spoken cue matched to its emotional intent.
 */
export function generateVisitorMirroring(
  visitorContext: VisitorContext,
  emotionalIntent: EmotionalIntent | undefined,
  stopIndex: number,
): VisitorMirroring {
  const intentKey = emotionalIntent && MIRRORING_CUES[visitorContext][emotionalIntent]
    ? emotionalIntent
    : "_default";
  const pool = MIRRORING_CUES[visitorContext][intentKey];
  const spokenCue = pool[(stopIndex * 11 + 5) % pool.length];

  return {
    context: visitorContext,
    spokenCue,
    framingStyle: FRAMING_STYLES[visitorContext],
  };
}

/**
 * Infer the visitor context from tour mode configuration.
 *
 * This is a heuristic — the real signal comes from the client at
 * tour start time.  The planner uses mode duration as a proxy:
 *   - Quick mode (≤ 30 min) → rushed
 *   - Standard / deep mode  → solo (default, most common)
 *
 * The client can override this via the tour request payload.
 */
export function inferVisitorContext(
  tourDurationMin: number,
  explicitContext?: VisitorContext,
): VisitorContext {
  if (explicitContext) return explicitContext;
  if (tourDurationMin <= 30) return "rushed";
  return "solo";  // conservative default
}


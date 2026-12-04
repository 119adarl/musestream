/**
 * Planner Enrichment — Unresolved threads, micro stories, contrast stops,
 * hidden detail moments, guide presence moments, agency moments,
 * emotional intent assignment, sensory cue generation, curiosity setup,
 * and vivid detail extraction.
 * Extracted from tour-planner.ts (ARCH-05).
 */

import type { Language } from "../i18n/languages";
import type {
  UnresolvedThread, MicroStory, MicroStorySubject,
  ContrastStop, HiddenDetailMoment,
  GuidePresenceMoment, PresenceTrigger,
  AgencyMoment, AgencyChoice, AgencyChoiceKind,
  EmotionalIntent, SensoryCue, SensoryChannel,
  CuriositySetup, CuriosityResolution,
  NarrativeRole, EmotionalTone,
  StoryThread, PostVisitContinuity, TourActNumber,
} from "@/types/tour";
import {
  SPATIAL_CUE_KINDS, SENSORY_CHANNELS,
  EMOTIONAL_INTENTS, IMAGINATION_KINDS,
  AGENCY_CHOICE_KINDS, PRESENCE_TRIGGERS,
} from "@/types/tour";
import type { ExhibitData, PlannedStop, TourTheme, NarrativePhase } from "./planner-types";

// =============================================================================
// UNRESOLVED THREAD — Productive ambiguity that extends beyond the tour
// =============================================================================

/**
 * Setup spoken lines — planted early, hinting the thread won't resolve.
 * Keyed by a rough thread-keyword category; fallback array at end.
 */
const UNRESOLVED_SETUP_TEMPLATES: { pattern: RegExp; lines: string[] }[] = [
  {
    pattern: /power|authority|ruler|empire|resistance/i,
    lines: [
      "We'll keep circling this question of power — but I'm warning you, it doesn't land neatly.",
      "There's a thread here about who holds power. It'll keep coming up. Don't expect a tidy answer.",
      "Pay attention to how power shifts as we walk. By the end, you'll see why the question stays open.",
    ],
  },
  {
    pattern: /identity|self|individual|human|portrait/i,
    lines: [
      "There's a question about identity running through everything we'll see. It doesn't resolve — and that's the point.",
      "We'll keep asking who these people were. But the truth is, we only ever get fragments.",
      "Hold onto this question of identity. It'll change shape as we go, but it won't disappear.",
    ],
  },
  {
    pattern: /beauty|truth|ideal|form|harmony/i,
    lines: [
      "We'll keep coming back to what beauty means here. I'll be honest — I still don't have one answer.",
      "There's a thread about beauty that's going to weave through today. It won't tie off cleanly.",
      "Notice how different each definition of beauty is. By the end, you'll see why the question outlasts every answer.",
    ],
  },
  {
    pattern: /innovation|tradition|break|revolution|change/i,
    lines: [
      "We're going to follow a thread about breaking rules. Spoiler: nobody agrees on where to draw the line.",
      "This tension between old and new will keep surfacing. Don't try to resolve it — just watch it evolve.",
      "The argument between tradition and innovation is alive in this room. It's still going, centuries later.",
    ],
  },
];

const UNRESOLVED_SETUP_FALLBACK: string[] = [
  "There's a thread running through what we'll see today. I want to be honest — it doesn't resolve.",
  "One question will keep surfacing. By the end, I won't have an answer. But you'll understand why.",
  "I'm going to plant a question early. Let it sit. We'll come back to it — but we won't solve it.",
];

/**
 * Ambiguity acknowledgment templates — delivered late in the tour.
 */
const AMBIGUITY_ACK_TEMPLATES: { pattern: RegExp; lines: string[] }[] = [
  {
    pattern: /power|authority/i,
    lines: [
      "We've been following this thread about power. The question of who deserves it is still open — and it's hard to find a better exploration of that than what these walls show.",
      "I said this wouldn't tie up neatly. The question of power remains unanswered — not because we failed, but because the question is bigger than any tour.",
    ],
  },
  {
    pattern: /identity|self|human/i,
    lines: [
      "We've been circling identity all tour. The honest answer is: we still don't know who these people fully were. And perhaps that's the point — identity is always unfinished.",
      "The question about identity we raised earlier remains open. No one knows for certain, and that openness is part of what makes it worth carrying with you.",
    ],
  },
  {
    pattern: /beauty|truth/i,
    lines: [
      "We've followed beauty through every room. There's no single definition that captures it. Every era rewrites the answer, and ours is no different.",
      "The thread about beauty remains unresolved. Perhaps it's meant to be. The question itself may be more valuable than any definitive answer.",
    ],
  },
  {
    pattern: /innovation|tradition/i,
    lines: [
      "That tension between old and new we've been tracking is still alive. The line between tradition and innovation has never been settled — and that openness is part of what keeps art evolving.",
      "As anticipated, this thread doesn't resolve neatly. The argument between tradition and innovation remains open — and productive. That's not a failure. That's how culture works.",
    ],
  },
];

const AMBIGUITY_ACK_FALLBACK: string[] = [
  "The thread we raised early on remains open. It may not have a final answer — and that openness is what makes it worth thinking about after you leave.",
  "We followed this question all tour. It can't be resolved in a single visit. No one can resolve it definitively. But now you know why it matters — and that's more valuable than a neat answer.",
  "Here's what we can say: this question is still open. It's bigger than this museum, bigger than any single visit. But now it's yours to carry.",
];

/**
 * Post-visit connection templates — explains how the unresolved thread
 * ties to the post-visit continuity.
 */
const POST_VISIT_CONNECTION_TEMPLATES: string[] = [
  "The unresolved thread becomes the visitor's personal question to sit with — the post-visit action gives it a concrete shape outside the museum.",
  "By leaving this thread open, the tour creates intellectual momentum that the post-visit action channels into reflection.",
  "The ambiguity isn't a gap — it's a bridge. The post-visit continuity picks up where the guide deliberately stopped.",
  "The unresolved question is what makes the post-visit action feel necessary rather than optional.",
];

/**
 * Select which story thread to leave unresolved and where to plant/acknowledge.
 *
 * Strategy:
 *   - Pick the thread that appears in the most stops (most woven in).
 *   - Setup stop = first stop where the thread is introduced (must be first half).
 *   - Acknowledge stop = last stop where the thread appears (must be second half).
 *   - If no thread spans both halves, pick the most frequent and use the
 *     closest valid indices.
 */
export function selectUnresolvedThread(
  storyThreads: StoryThread[],
  stops: PlannedStop[],
  postVisitContinuity: PostVisitContinuity,
): UnresolvedThread | null {
  if (storyThreads.length === 0 || stops.length < 4) return null;

  const midpoint = Math.floor(stops.length / 2);

  // Count appearances per thread and track first/last stop indices
  const threadStats = new Map<string, { count: number; firstIdx: number; lastIdx: number; label: string }>();
  for (const t of storyThreads) {
    threadStats.set(t.id, { count: 0, firstIdx: stops.length, lastIdx: -1, label: t.label });
  }
  for (let i = 0; i < stops.length; i++) {
    for (const link of stops[i].storyThreadLinks) {
      const stat = threadStats.get(link.threadId);
      if (stat) {
        stat.count++;
        if (i < stat.firstIdx) stat.firstIdx = i;
        if (i > stat.lastIdx) stat.lastIdx = i;
      }
    }
  }

  // Rank threads by count (most woven in = best candidate for ambiguity)
  const ranked = [...threadStats.entries()]
    .filter(([, s]) => s.count >= 2)
    .sort((a, b) => b[1].count - a[1].count);

  if (ranked.length === 0) return null;

  // Pick the best thread that spans both halves
  let chosen = ranked.find(([, s]) => s.firstIdx <= midpoint && s.lastIdx >= midpoint);
  if (!chosen) chosen = ranked[0]; // fallback to most frequent

  const [threadId, stat] = chosen;
  const thread = storyThreads.find(t => t.id === threadId)!;
  const threadText = [thread.label, thread.description, ...thread.keywords].join(" ");

  // Setup stop: first occurrence, clamped to first half
  const setupStopIndex = Math.min(stat.firstIdx, midpoint);

  // Acknowledge stop: last occurrence, clamped to second half
  const acknowledgeStopIndex = Math.max(stat.lastIdx, midpoint);

  // Pick setup spoken
  const setupMatch = UNRESOLVED_SETUP_TEMPLATES.find(t => t.pattern.test(threadText));
  const setupPool = setupMatch ? setupMatch.lines : UNRESOLVED_SETUP_FALLBACK;
  const setupSpoken = setupPool[setupStopIndex % setupPool.length];

  // Pick acknowledgment spoken
  const ackMatch = AMBIGUITY_ACK_TEMPLATES.find(t => t.pattern.test(threadText));
  const ackPool = ackMatch ? ackMatch.lines : AMBIGUITY_ACK_FALLBACK;
  const ambiguityAcknowledgment = ackPool[acknowledgeStopIndex % ackPool.length];

  // Post-visit connection
  const postVisitConnection = POST_VISIT_CONNECTION_TEMPLATES[
    (threadId.length + stops.length) % POST_VISIT_CONNECTION_TEMPLATES.length
  ];

  return {
    threadId,
    threadLabel: stat.label,
    setupStopIndex,
    setupSpoken,
    acknowledgeStopIndex,
    ambiguityAcknowledgment,
    postVisitConnection,
  };
}

// =============================================================================
// MICRO STORIES — Short object-centered narratives with arc structure
// =============================================================================

/**
 * Content-aware micro-story templates.
 * Each entry matches exhibit text and produces a three-beat narrative.
 * Placeholders:
 *   {title}  — the exhibit title
 *   {artist} — the artist name (or "its creator")
 */
const MICRO_STORY_TEMPLATES: {
  pattern: RegExp;
  subject: MicroStorySubject;
  beginning: string;
  tension: string;
  resolution: string;
  objectConnection: string;
}[] = [
  // Portrait / person-focused
  // NOTE: These are GENERAL reflections about portrait-making, NOT claims about
  // the specific artwork. They must use language like "imagine", "often", "sometimes"
  // to avoid presenting fabricated drama as historical fact about THIS painting.
  {
    pattern: /\b(portrait|self-portrait|likeness|sitter|face|gaze)\b/i,
    subject: "person",
    beginning: "Imagine sitting for a portrait — holding still for hours, barely breathing.",
    tension: "Portrait sittings were often fraught. Subjects sometimes hated what the artist revealed about them.",
    resolution: "But the portraits that survived are the honest ones. And now it's looking at you.",
    objectConnection: "There's a silent negotiation between subject and artist in \"{title}\" — see if you can feel it.",
  },
  {
    pattern: /\b(commission|patron|court|king|queen|noble|duke|prince)\b/i,
    subject: "decision",
    beginning: "Commissioning art was a gamble — patrons chose artists the way we choose investments.",
    tension: "Sometimes the choice was controversial. Sometimes the artist delivered something the patron never expected.",
    resolution: "The commissions that survived are the ones where the gamble paid off.",
    objectConnection: "Think about the decision behind \"{title}\" — someone chose to make this happen.",
  },
  // Craft / technique
  // NOTE: "picked up the tool and hesitated" fabricates a specific moment.
  // Use reflective language about the general nature of irreversible craft decisions.
  {
    pattern: /\b(technique|brushstroke|chisel|carved|sculpted|cast|moulded|painted|pigment|colour|color|canvas)\b/i,
    subject: "moment",
    beginning: "Every mark in a work like this was irreversible — especially before modern materials.",
    tension: "One wrong stroke, one slip of the chisel, and months of work could be lost. There was no undo.",
    resolution: "What you see survived that process. Every visible mark was a commitment.",
    objectConnection: "Look closely at \"{title}\" — the confidence of those marks tells you something about the artist's skill.",
  },
  // War / conflict
  // NOTE: This template MUST NOT claim specific survival narratives for the artwork.
  // Many artworks did survive wars, but the specific story (burned building, market stall)
  // is FABRICATED unless verified. Use general reflection instead.
  {
    pattern: /\b(war|battle|soldier|conflict|siege|revolution|uprising|resistance)\b/i,
    subject: "moment",
    beginning: "Art made during conflict carries something extra — urgency, defiance, grief.",
    tension: "Many works from turbulent periods were lost, scattered, or hidden. Survival was never guaranteed.",
    resolution: "The ones that made it to museum walls did so through a chain of unlikely decisions.",
    objectConnection: "\"{title}\" exists in part because someone, at some point, decided it was worth saving.",
  },
  // Sacred / religious
  // NOTE: Do NOT fabricate specific apprentice/clergy conflict stories.
  // These are general reflections about the tension between religious commission and artistic vision.
  {
    pattern: /\b(sacred|divine|prayer|altar|chapel|saint|madonna|christ|temple|worship|reliquary)\b/i,
    subject: "person",
    beginning: "Sacred art was rarely free expression — it was made under rules, for a purpose.",
    tension: "But artists often pushed boundaries. The tension between what was asked for and what was created is part of what makes religious art alive.",
    resolution: "What you see is usually a negotiation — between faith and vision, tradition and individuality.",
    objectConnection: "Look at \"{title}\" and ask: where does the commission end and the artist begin?",
  },
  // Still life / everyday objects
  // NOTE: "Critics laughed" is a generalization. Some still life painters were highly respected.
  // Keep this as a reflective observation, not a specific historical claim.
  {
    pattern: /\b(still life|fruit|flower|table|domestic|everyday|kitchen|vase|bowl)\b/i,
    subject: "decision",
    beginning: "Painting ordinary things was itself a bold choice — a statement that everyday life deserved attention.",
    tension: "Still life was often dismissed as a lesser genre. Why paint fruit when you could paint gods?",
    resolution: "And yet — the fruit is gone, the table is dust, but the painting endures.",
    objectConnection: "\"{title}\" is proof that attention, not subject matter, creates lasting meaning.",
  },
  // Landscape / nature
  // NOTE: "went to this exact place" is fabricated for unknown artworks.
  // Use language that reflects the general practice of plein-air painting without
  // claiming specific actions about THIS artist and THIS painting.
  {
    pattern: /\b(landscape|mountain|river|sea|forest|sky|horizon|field|garden|nature)\b/i,
    subject: "moment",
    beginning: "Landscape painters often worked against the clock — natural light doesn't wait.",
    tension: "The moment they were trying to capture was always slipping away. The sky changed, the shadows moved.",
    resolution: "What you see is the artist's attempt to hold a fleeting instant still.",
    objectConnection: "\"{title}\" captures something that no longer exists — a specific quality of light, frozen in time.",
  },
];

/**
 * Fallback micro-story templates for exhibits that don't match any pattern.
 *
 * GROUNDING RULE: These fallbacks fire for ANY artwork, so they MUST NOT
 * assert specific biographical or historical facts.  They should invite
 * reflection and observation, not fabricate drama.
 */
const MICRO_STORY_FALLBACKS: {
  subject: MicroStorySubject;
  beginning: string;
  tension: string;
  resolution: string;
  objectConnection: string;
}[] = [
  {
    subject: "person",
    beginning: "Someone made this — a real person, with a life beyond this object.",
    tension: "We don't always know their full story. But we know they chose to make something that would outlast them.",
    resolution: "And here it is, still speaking — long after everything else about that life has faded.",
    objectConnection: "The hand behind \"{title}\" left something permanent. That's worth a moment of your attention.",
  },
  {
    subject: "decision",
    beginning: "Every work of art is the result of thousands of small decisions — and a few big ones.",
    tension: "At some point, a choice was made that could have gone differently.",
    resolution: "The version you're seeing is the one that survived. Other possibilities disappeared the moment the work was finished.",
    objectConnection: "\"{title}\" is one outcome among many that could have existed. This is the one we got.",
  },
  {
    subject: "moment",
    beginning: "There's usually a detail people miss — something small that changes how you see the whole work.",
    tension: "It's not always obvious. Sometimes you have to look past the main subject.",
    resolution: "When you find it, the piece shifts. It's like hearing a song you know and suddenly catching a lyric you missed.",
    objectConnection: "Spend an extra moment with \"{title}\" — see if something catches your eye that you didn't notice at first.",
  },
];

/**
 * Select which stops get a micro story (2–3).
 *
 * Strategy:
 *   - Prefer stops with rich exhibit data (long descriptions, artist info).
 *   - Prefer deep-dive, emotional-peak, or contrast roles.
 *   - Spread across acts (no two in the same act when possible).
 *   - Rotate subject types.
 *   - No two consecutive stops.
 */
export function selectMicroStorySlots(
  stops: PlannedStop[],
): Set<number> {
  if (stops.length < 4) return new Set(); // too short

  // Score each stop
  const candidates: { index: number; score: number }[] = [];
  const PREFERRED_ROLES: NarrativeRole[] = ["deep-dive", "emotional-peak", "contrast"];

  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    let score = 0;

    // Rich exhibit data
    const descLen = (s.exhibit.description || "").length;
    if (descLen > 200) score += 3;
    else if (descLen > 100) score += 1;

    // Artist info
    if (s.exhibit.artist && s.exhibit.artist.length > 3) score += 2;

    // Preferred roles
    if (PREFERRED_ROLES.includes(s.narrativeRole)) score += 3;

    // Prefer Act II (dramatic core)
    if (s.tourAct === 2) score += 2;
    else if (s.tourAct === 3) score += 1;

    // Emotional intensity helps
    if (s.emotionalIntent === "awe" || s.emotionalIntent === "tension" || s.emotionalIntent === "intimacy") score += 1;

    candidates.push({ index: i, score });
  }

  candidates.sort((a, b) => b.score - a.score);

  const slots = new Set<number>();
  const target = Math.min(3, Math.max(2, Math.floor(stops.length * 0.35)));
  const actsUsed = new Set<TourActNumber>();
  let lastIdx = -3;

  for (const cand of candidates) {
    if (slots.size >= target) break;
    if (cand.index - lastIdx < 2) continue; // no consecutive

    // Prefer spreading across acts
    const act = stops[cand.index].tourAct;
    if (actsUsed.has(act) && slots.size < target - 1) {
      // Skip if this act already has one and we're not at the last slot
      const remaining = candidates.filter(
        c => !slots.has(c.index) && c.index - lastIdx >= 2 && !actsUsed.has(stops[c.index].tourAct),
      );
      if (remaining.length > 0) continue;
    }

    slots.add(cand.index);
    actsUsed.add(act);
    lastIdx = cand.index;
  }

  return slots;
}

/**
 * Generate a MicroStory for a given stop.
 */
export function generateMicroStory(
  exhibit: ExhibitData,
  stopIndex: number,
  subjectsUsed: Set<MicroStorySubject>,
): MicroStory {
  const text = [exhibit.title, exhibit.description, exhibit.significance, exhibit.artist]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  // Try content-aware templates first
  let match = MICRO_STORY_TEMPLATES.find(t => t.pattern.test(text));

  // If the matched subject was already used and we have alternatives, try another
  if (match && subjectsUsed.has(match.subject) && subjectsUsed.size < 3) {
    const alt = MICRO_STORY_TEMPLATES.find(
      t => t.pattern.test(text) && !subjectsUsed.has(t.subject),
    );
    if (alt) match = alt;
  }

  let template: {
    subject: MicroStorySubject;
    beginning: string;
    tension: string;
    resolution: string;
    objectConnection: string;
  };

  if (match) {
    template = match;
  } else {
    // Fallback — pick one with an unused subject if possible
    const unused = MICRO_STORY_FALLBACKS.find(f => !subjectsUsed.has(f.subject));
    template = unused || MICRO_STORY_FALLBACKS[stopIndex % MICRO_STORY_FALLBACKS.length];
  }

  const artist = exhibit.artist || "its creator";
  const fill = (s: string) =>
    s.replace(/\{title\}/g, exhibit.title).replace(/\{artist\}/g, artist);

  subjectsUsed.add(template.subject);

  return {
    subject: template.subject,
    beginning: fill(template.beginning),
    tension: fill(template.tension),
    resolution: fill(template.resolution),
    objectConnection: fill(template.objectConnection),
  };
}

// =============================================================================
// CONTRAST STOPS — Less-famous works paired with famous counterparts
// =============================================================================

/**
 * Heuristic "fame score" for an exhibit.
 * Higher = more likely to be famous.  Uses multiple signals.
 */
export function estimateFameScore(exhibit: ExhibitData): number {
  let score = 0;
  const text = [exhibit.description, exhibit.significance, exhibit.title]
    .filter(Boolean).join(" ").toLowerCase();

  // Well-known artist names (incomplete but practical)
  const FAMOUS_ARTISTS = /\b(rembrandt|vermeer|van gogh|monet|picasso|da vinci|michelangelo|raphael|caravaggio|renoir|cézanne|matisse|warhol|dalí|degas|rodin|turner|goya|velázquez|botticelli|titian|rubens|klimt|hokusai|dürer)\b/i;
  if (FAMOUS_ARTISTS.test(exhibit.artist || "")) score += 40;

  // Significance language that signals fame
  if (/\b(masterpiece|iconic|renowned|celebrated|landmark|famous|world-famous|best.known)\b/i.test(text)) score += 30;
  if (/\b(highlight|must.see|centerpiece|jewel|treasure)\b/i.test(text)) score += 20;

  // High confidence from museum API usually means well-documented = well-known
  if (exhibit.confidence >= 0.9) score += 10;

  return score;
}

/**
 * Why-famous templates (why the counterpart gets all the attention).
 */
const WHY_FAMOUS_TEMPLATES: string[] = [
  "Everyone flocks to \"{famous}\" — and for good reason. It's breathtaking.",
  "\"{famous}\" is the piece on every postcard, every guide book, every selfie.",
  "You've probably seen \"{famous}\" a hundred times before you walked in today.",
  "\"{famous}\" is the star of this gallery. It earns every bit of attention it gets.",
];

/**
 * What-fame-hides templates (what the famous piece's fame obscures).
 */
const WHAT_FAME_HIDES_TEMPLATES: string[] = [
  "But fame creates a blind spot. When everyone looks at \"{famous}\", nobody looks at what's beside it.",
  "The problem with celebrity is it swallows everything nearby. \"{famous}\" is so bright that the things around it go dark.",
  "Here's what fame hides: the conversation this piece is having with \"{famous}\" — a conversation most visitors never hear.",
  "When a piece becomes iconic, it stops being part of a story. It becomes the whole story. And that's what \"{famous}\" does — it erases context.",
];

/**
 * Why-this-matters templates (why the less-famous piece deserves attention).
 */
const WHY_THIS_MATTERS_TEMPLATES: string[] = [
  "This piece, right here, answers a question that \"{famous}\" only asks. Stand with it for a moment.",
  "What you're looking at was made in direct response to \"{famous}\". It's the reply nobody remembers.",
  "This is the piece the artist's students studied. Not \"{famous}\" — this one. Because this is where the technique lives.",
  "Without this work, \"{famous}\" wouldn't exist. It laid the groundwork that made the masterpiece possible.",
  "This piece does something \"{famous}\" can't: it's honest. No patron to impress, no reputation to maintain.",
];

/**
 * Identify which stops should be contrast stops (≥ 1 per tour).
 * Strategy: find the least-famous exhibit that has a famous neighbour
 * in the same tour.
 */
export function identifyContrastStops(
  exhibits: ExhibitData[],
): { contrastIndex: number; famousIndex: number }[] {
  if (exhibits.length < 2) return [];

  // Score all exhibits
  const scores = exhibits.map(e => estimateFameScore(e));
  const maxScore = Math.max(...scores);
  const minScore = Math.min(...scores);

  // If all exhibits have similar fame, pick a sensible pair anyway
  if (maxScore - minScore < 10) {
    // Just pair the first and second
    return [{ contrastIndex: 1, famousIndex: 0 }];
  }

  // Find the most-famous exhibit
  const famousIndex = scores.indexOf(maxScore);

  // Find the least-famous that isn't the famous one
  let contrastIndex = -1;
  let lowestScore = Infinity;
  for (let i = 0; i < scores.length; i++) {
    if (i === famousIndex) continue;
    if (scores[i] < lowestScore) {
      lowestScore = scores[i];
      contrastIndex = i;
    }
  }

  if (contrastIndex === -1) return [];

  return [{ contrastIndex, famousIndex }];
}

/**
 * Generate a ContrastStop for a given exhibit, contrasted with a famous one.
 */
export function generateContrastStop(
  lessFamousExhibit: ExhibitData,
  famousExhibit: ExhibitData,
  stopIndex: number,
): ContrastStop {
  const famous = famousExhibit.title || "the masterpiece nearby";
  const pick = (arr: string[]) => arr[(stopIndex * 7 + 5) % arr.length];

  const whyFamousGetsAttention = pick(WHY_FAMOUS_TEMPLATES).replace(/\{famous\}/g, famous);
  const whatFameHides = pick(WHAT_FAME_HIDES_TEMPLATES).replace(/\{famous\}/g, famous);
  const whyThisMatters = pick(WHY_THIS_MATTERS_TEMPLATES).replace(/\{famous\}/g, famous);

  const spokenText = `${whyFamousGetsAttention} ${whatFameHides} ${whyThisMatters}`;

  return {
    famousCounterpart: famous,
    whyFamousGetsAttention,
    whatFameHides,
    whyThisMatters,
    spokenText,
  };
}

// =============================================================================
// HIDDEN DETAIL MOMENTS — Things most visitors miss
// =============================================================================

/**
 * Detail categories with templates.
 * Placeholders: {title}, {artist}, {medium}, {detail}
 */
interface HiddenDetailTemplate {
  /** Regex to detect when this category applies (tested against exhibit text). */
  detector: RegExp;
  /** The hidden detail text. */
  details: string[];
  /** Why most people miss it. */
  overlooked: string[];
  /** Why it changes the meaning. */
  matters: string[];
}

const HIDDEN_DETAIL_TEMPLATES: HiddenDetailTemplate[] = [
  {
    detector: /\b(hand|finger|gesture|pointing|clasp|grip|fist|palm)\b/i,
    details: [
      "Look at the hand position — it's not accidental.",
      "Most people never notice the fingers here. One hand is open, the other clenched.",
      "There's a subtle gesture in the hands that changes the whole story.",
    ],
    overlooked: [
      "Your eye goes to the face first, so the hands disappear.",
      "It's positioned below your natural line of sight.",
      "The composition draws you to the centre, not the edges where the hands are.",
    ],
    matters: [
      "In this period, hand position was a coded language. This one signals power — or surrender.",
      "That gesture was the artist's signature way of saying something the patron didn't want spoken aloud.",
      "It connects this piece to a tradition most viewers don't know exists.",
    ],
  },
  {
    detector: /\b(eye|gaze|look|stare|glance|pupil)\b/i,
    details: [
      "Notice where the eyes are looking. Not at you — past you.",
      "The gaze here is deliberately off-centre. That's a choice.",
      "One eye is slightly different from the other. It's intentional.",
    ],
    overlooked: [
      "We're conditioned to meet the subject's eyes, not follow them.",
      "The scale makes it hard to read the direction of the gaze from where most people stand.",
      "Labels don't mention it, so nobody looks.",
    ],
    matters: [
      "The direction of the gaze tells you who has power in the scene.",
      "That subtle asymmetry was the artist's way of showing inner conflict.",
      "It changes whether you read the figure as confident or fearful.",
    ],
  },
  {
    detector: /\b(background|behind|distance|horizon|sky|landscape|window)\b/i,
    details: [
      "Forget the foreground for a moment. Look at what's happening in the background.",
      "There's an entire scene hidden in the distance that almost nobody notices.",
      "The background tells a different story from the foreground — and that's the point.",
    ],
    overlooked: [
      "The main subject dominates, so the background becomes wallpaper.",
      "It's painted in softer focus, which your brain reads as 'unimportant.'",
      "Museum lighting emphasises the centre, not the periphery.",
    ],
    matters: [
      "The background reveals what the artist really thought about the subject.",
      "It's a commentary hidden in plain sight — a subversive message the patron never caught.",
      "Without the background, you read this as a portrait. With it, it's a warning.",
    ],
  },
  {
    detector: /\b(colour|color|hue|pigment|paint|brushstroke|texture|surface)\b/i,
    details: [
      "Look at the colour near the edge. It's completely different from the centre.",
      "There's a brushstroke here that breaks the pattern. It's not a mistake.",
      "The surface texture changes in one section. Run your eye across it slowly.",
    ],
    overlooked: [
      "We look at colour globally, not locally. The edges disappear.",
      "Reproductions flatten the texture, so people never know to look for it in person.",
      "It's only visible from this angle. Stand two feet to the right and it vanishes.",
    ],
    matters: [
      "That shift in colour was the artist changing their mind mid-work. The hesitation is the story.",
      "It reveals a different hand — an apprentice, or a later restorer. The piece has layers of authorship.",
      "It's the moment the technique broke new ground. Art history pivots on details like this.",
    ],
  },
  {
    detector: /\b(inscription|text|letter|sign|symbol|mark|signature|stamp|seal)\b/i,
    details: [
      "There's an inscription most people never see. Look at the lower edge.",
      "Hidden in the composition is a symbol that changes everything.",
      "The signature isn't where you'd expect. It's embedded in the scene itself.",
    ],
    overlooked: [
      "It's tiny, and the label doesn't mention it.",
      "You'd need to crouch down to see it — and who does that in a museum?",
      "It blends into the composition so well it reads as decoration.",
    ],
    matters: [
      "It tells you who this was really made for — and it wasn't the public.",
      "That symbol was a message to a specific audience. You're now part of that audience.",
      "The hidden signature dates this piece decades earlier than anyone thought.",
    ],
  },
];

/**
 * Fallback templates when no specific detector matches.
 */
const HIDDEN_DETAIL_FALLBACK: HiddenDetailTemplate = {
  detector: /./,
  details: [
    "Most people never notice the small detail at the edge — but it changes everything.",
    "There's something here that almost every visitor walks past.",
    "Look closer at the bottom section. There's a detail hiding in plain sight.",
  ],
  overlooked: [
    "The main subject is so striking that peripheral details vanish.",
    "Museum fatigue means most people look for about 8 seconds. This detail takes 20.",
    "It's positioned just below comfortable eye height.",
  ],
  matters: [
    "It reveals the artist's true intention — one that contradicts the obvious reading.",
    "Without it, this is a beautiful object. With it, it's a conversation.",
    "It connects this piece to a completely different work in another gallery.",
  ],
};

/**
 * Select which stops get hidden detail moments (≥ 2 per tour).
 * Targets about 30% of stops, minimum 2.
 */
export function selectHiddenDetailSlots(stopCount: number): boolean[] {
  const slots = new Array<boolean>(stopCount).fill(false);
  if (stopCount < 2) {
    // Still give the minimum
    for (let i = 0; i < stopCount; i++) slots[i] = true;
    return slots;
  }

  const targetCount = Math.max(2, Math.round(stopCount * 0.3));
  const spacing = stopCount / targetCount;
  for (let k = 0; k < targetCount; k++) {
    const idx = Math.min(Math.round(spacing * k + spacing * 0.3), stopCount - 1);
    slots[idx] = true;
  }
  return slots;
}

/**
 * Generate a HiddenDetailMoment for a stop.
 */
export function generateHiddenDetail(
  exhibit: ExhibitData,
  stopIndex: number,
  shouldHave: boolean,
): HiddenDetailMoment | undefined {
  if (!shouldHave) return undefined;

  const text = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.title,
    exhibit.medium,
  ].filter(Boolean).join(" ");

  // Find matching template
  let tpl = HIDDEN_DETAIL_FALLBACK;
  for (const t of HIDDEN_DETAIL_TEMPLATES) {
    if (t.detector.test(text)) {
      tpl = t;
      break;
    }
  }

  const pick = (arr: string[]) => arr[(stopIndex * 7 + 3) % arr.length];

  const detail = pick(tpl.details);
  const whyOverlooked = pick(tpl.overlooked);
  const whyItMatters = pick(tpl.matters);

  // Compose the spoken text as a natural guide monologue
  const spokenText = `${detail} ${whyOverlooked} But here's why it matters: ${whyItMatters}`;

  return { detail, whyOverlooked, whyItMatters, spokenText };
}

// =============================================================================
// GUIDE PRESENCE MOMENTS — Embodied awareness of shared space
// =============================================================================

/**
 * Subtle spoken lines per trigger.  Each must be ≤ 1 sentence.
 */
const PRESENCE_LINES: Record<PresenceTrigger, string[]> = {
  footsteps: [
    "Let's pause here a second — this room changes when you stop moving.",
    "Listen to our footsteps. Even the floor was designed with this in mind.",
    "Hear that echo? These halls were designed for exactly this sound.",
    "Slow your steps for a moment. Let the space catch up.",
  ],
  silence: [
    "Notice how quiet it just got. Some rooms earn their silence.",
    "This hush isn't accidental — the curators planned it.",
    "Stay with this quiet for a beat. Not every stop needs words.",
    "There's a stillness here that most visitors rush past.",
  ],
  "crowd-noise": [
    "Ignore the noise for a second and just look.",
    "Funny — all these people, and the painting still feels like it's speaking only to you.",
    "The crowd belongs here. This work was always meant for a room full of people.",
  ],
  "light-change": [
    "See how the light falls here? That's not accidental.",
    "The colours shift depending on where you stand. Try moving a step to the left.",
    "This lighting is designed to make you feel something before you even read the label.",
    "Watch the shadows. The artist used the same trick centuries ago.",
  ],
};

/**
 * Map environmental cues from exhibit data to likely triggers.
 */
const TRIGGER_DETECTORS: { pattern: RegExp; trigger: PresenceTrigger }[] = [
  { pattern: /\b(marble|stone|mosaic|tile|floor|hall|corridor|footstep)\b/i, trigger: "footsteps" },
  { pattern: /\b(chapel|tomb|meditat|prayer|sacred|altar|crypt)\b/i, trigger: "silence" },
  { pattern: /\b(stained.?glass|window|skylight|candle|torch|glow|shadow|sunlight|spotlight)\b/i, trigger: "light-change" },
  { pattern: /\b(crowd|gathering|market|festival|public|square|performance)\b/i, trigger: "crowd-noise" },
];

/**
 * Placement affinity per trigger.
 */
const TRIGGER_PLACEMENT: Record<PresenceTrigger, GuidePresenceMoment["placement"]> = {
  footsteps:      "on-arrival",
  silence:        "mid-pause",
  "crowd-noise":  "on-arrival",
  "light-change": "mid-pause",
};

/**
 * Select which stops get presence moments (targeting ~25%, max 40%).
 * Spread them evenly, avoiding clustering.
 */
export function selectPresenceSlots(stopCount: number): boolean[] {
  const slots = new Array<boolean>(stopCount).fill(false);
  if (stopCount < 3) return slots;

  const targetCount = Math.max(2, Math.round(stopCount * 0.25));
  const capped = Math.min(targetCount, Math.floor(stopCount * 0.4));
  const spacing = stopCount / capped;

  for (let k = 0; k < capped; k++) {
    const idx = Math.min(Math.round(spacing * k + spacing * 0.4), stopCount - 1);
    slots[idx] = true;
  }
  return slots;
}

/**
 * Detect the best trigger for a stop based on exhibit content.
 */
export function detectPresenceTrigger(
  exhibit: ExhibitData,
  usedTriggers: Map<PresenceTrigger, number>,
): PresenceTrigger {
  const text = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.title,
    exhibit.galleryLocation,
    exhibit.medium,
  ].filter(Boolean).join(" ");

  // Content-based detection
  for (const { pattern, trigger } of TRIGGER_DETECTORS) {
    if (pattern.test(text)) {
      return trigger;
    }
  }

  // Fallback: pick the least-used trigger for variety
  let leastUsed: PresenceTrigger = "silence";
  let leastCount = Infinity;
  for (const t of PRESENCE_TRIGGERS) {
    const count = usedTriggers.get(t) || 0;
    if (count < leastCount) {
      leastCount = count;
      leastUsed = t;
    }
  }
  return leastUsed;
}

/**
 * Generate a presence moment for a stop, or undefined if the stop
 * isn't in a presence slot.
 */
export function generatePresenceMoment(
  exhibit: ExhibitData,
  stopIndex: number,
  shouldHavePresence: boolean,
  usedTriggers: Map<PresenceTrigger, number>,
): GuidePresenceMoment | undefined {
  if (!shouldHavePresence) return undefined;

  const trigger = detectPresenceTrigger(exhibit, usedTriggers);
  usedTriggers.set(trigger, (usedTriggers.get(trigger) || 0) + 1);

  const lines = PRESENCE_LINES[trigger];
  const spokenText = lines[(stopIndex * 11 + 3) % lines.length];

  return {
    trigger,
    spokenText,
    placement: TRIGGER_PLACEMENT[trigger],
  };
}

// =============================================================================
// AGENCY MOMENTS — Visitor choice points (≥ 2 per tour)
// =============================================================================

/**
 * Conversational lead-in templates, keyed by the narrative phase.
 * These set up the choice without sounding like a menu.
 */
const AGENCY_LEAD_INS: Record<NarrativePhase, string[]> = {
  orientation: [
    "Before we move on — this is your tour. Would you like to…",
    "We could go a few directions from here. What feels right?",
  ],
  rising: [
    "There's more to this story, if you're interested. Or we can keep moving.",
    "I could tell you something most people never hear about this piece. Up to you.",
    "We're at a fork. Do you want to stay with this thread, or shift gears?",
  ],
  climax: [
    "This is the heart of the tour. Take your time — what would you like?",
    "We could spend a while here. There's a lot to unpack, or we can let it settle.",
  ],
  reflection: [
    "We're winding down. One last choice — would you rather…",
    "Before we close, I want to give you the option.",
  ],
};

/**
 * Conversational prompts for each choice kind, varied per emotional intent.
 */
const AGENCY_PROMPTS: Record<AgencyChoiceKind, string[]> = {
  "go-deeper": [
    "Shall we go deeper into this?",
    "Want to hear the full story behind this one?",
    "I could tell you something surprising about this — interested?",
    "There's a hidden layer here. Want to see it?",
    "Shall I slow down and dig into the details?",
  ],
  "move-on": [
    "Or we can keep the momentum and head to the next stop.",
    "We could also move on — there's something wonderful waiting.",
    "If you're ready, let's keep walking. The next one's worth it.",
    "No pressure — we can always come back to this.",
  ],
  "shift-theme": [
    "Actually, there's a completely different angle we could explore.",
    "If you're in the mood for something different, I have an idea.",
    "We could pivot here — there's a thread I've been saving.",
    "Want to change direction? I know a detour you'd enjoy.",
  ],
};

/**
 * Select which stops get agency moments.
 * Targets 2–3 moments, evenly spaced but avoiding the very first and last stop.
 */
export function selectAgencySlots(stopCount: number): boolean[] {
  const slots = new Array<boolean>(stopCount).fill(false);
  if (stopCount < 3) return slots; // Too few stops for meaningful choice

  const momentCount = stopCount <= 5 ? 2 : 3;
  // Usable range: stop index 1 through stopCount-2 (avoid first/last)
  const usableStart = 1;
  const usableEnd = stopCount - 2;
  const usableRange = usableEnd - usableStart + 1;

  if (usableRange <= 0) return slots;

  const spacing = usableRange / momentCount;
  for (let k = 0; k < momentCount; k++) {
    const idx = usableStart + Math.min(Math.round(spacing * k + spacing * 0.5), usableRange - 1);
    slots[idx] = true;
  }

  return slots;
}

/**
 * Which choice kinds to offer at a given stop, based on narrative role.
 * Returns [kind1, kind2] or [kind1, kind2, kind3].
 */
export function pickAgencyKinds(
  narrativeRole: NarrativeRole,
  _phase: NarrativePhase,
  stopIndex: number,
  usedKinds: Set<AgencyChoiceKind>,
): AgencyChoiceKind[] {
  // Ensure all three kinds appear across the tour
  const missing = AGENCY_CHOICE_KINDS.filter(k => !usedKinds.has(k));

  // Role-based affinity for the primary kind
  const roleAffinity: Record<NarrativeRole, AgencyChoiceKind> = {
    "orientation":    "move-on",
    "foreshadowing":  "go-deeper",
    "deep-dive":      "go-deeper",
    "contrast":       "shift-theme",
    "emotional-peak": "go-deeper",
    "synthesis":      "shift-theme",
    "cooldown":       "move-on",
  };

  const primary = roleAffinity[narrativeRole] || "go-deeper";
  const others = AGENCY_CHOICE_KINDS.filter(k => k !== primary);

  // Always include a missing kind if any, plus the primary
  const kinds: AgencyChoiceKind[] = [];
  if (missing.length > 0 && !missing.includes(primary)) {
    kinds.push(primary, missing[0]);
    if (stopIndex % 2 === 0 && others.length > 1) {
      // Sometimes offer 3 choices
      const third = others.find(k => k !== missing[0]);
      if (third) kinds.push(third);
    }
  } else {
    kinds.push(primary, ...others.slice(0, 1));
    if (stopIndex % 2 === 0) kinds.push(others[1] || others[0]);
  }

  // Deduplicate
  return [...new Set(kinds)];
}

/**
 * Generate an AgencyMoment for a stop, or undefined if the stop isn't a choice point.
 */
export function generateAgencyMoment(
  exhibit: ExhibitData,
  narrativeRole: NarrativeRole,
  phase: NarrativePhase,
  stopIndex: number,
  shouldHaveAgency: boolean,
  usedKinds: Set<AgencyChoiceKind>,
): AgencyMoment | undefined {
  if (!shouldHaveAgency) return undefined;

  // Lead-in
  const leadInPool = AGENCY_LEAD_INS[phase] || AGENCY_LEAD_INS.rising;
  const leadIn = leadInPool[stopIndex % leadInPool.length];

  // Pick kinds
  const kinds = pickAgencyKinds(narrativeRole, phase, stopIndex, usedKinds);

  // Build choices; the first kind is the default path
  const choices: AgencyChoice[] = kinds.map((kind, idx) => {
    const promptPool = AGENCY_PROMPTS[kind];
    const prompt = promptPool[(stopIndex * 7 + idx * 3) % promptPool.length];
    return {
      kind,
      prompt,
      isDefault: idx === 0, // First choice = default
    };
  });

  // Track which kinds we've used
  for (const c of choices) usedKinds.add(c.kind);

  return { leadIn, choices };
}

// =============================================================================
// EMOTIONAL INTENT ASSIGNMENT — Deliberate emotional modulation per stop
// =============================================================================

/**
 * Map narrative role + content signals → preferred EmotionalIntent.
 * The assignment ensures no two consecutive stops share the same intent.
 */
const ROLE_INTENT_AFFINITY: Record<NarrativeRole, EmotionalIntent[]> = {
  "orientation":    ["curiosity", "awe", "intimacy"],
  "foreshadowing":  ["tension", "curiosity", "humor"],
  "deep-dive":      ["awe", "reflection", "intimacy"],
  "contrast":       ["discomfort", "tension", "humor"],
  "emotional-peak": ["awe", "discomfort", "tension"],
  "synthesis":      ["reflection", "intimacy", "curiosity"],
  "cooldown":       ["reflection", "intimacy", "humor"],
};

/**
 * Content-based signals that can override the role-based affinity.
 */
const CONTENT_INTENT_SIGNALS: { pattern: RegExp; intent: EmotionalIntent }[] = [
  { pattern: /\b(scandal|controversy|stolen|looted|colonialism|oppression|slavery|death)\b/i, intent: "discomfort" },
  { pattern: /\b(tiny|miniature|letter|diary|personal|private|secret)\b/i, intent: "intimacy" },
  { pattern: /\b(monumental|colossal|cathedral|palace|vast|panoram)\b/i, intent: "awe" },
  { pattern: /\b(funny|absurd|ironic|satire|caricature|prank|wit)\b/i, intent: "humor" },
  { pattern: /\b(unknown|mystery|puzzle|cipher|lost|vanish|disappear)\b/i, intent: "curiosity" },
  { pattern: /\b(war|battle|siege|conquer|revolution|uprising|resist)\b/i, intent: "tension" },
  { pattern: /\b(prayer|meditation|silence|eternal|memory|legacy|farewell)\b/i, intent: "reflection" },
];

/**
 * Pick an EmotionalIntent for a stop, ensuring it differs from the previous stop's.
 */
export function assignEmotionalIntent(
  exhibit: ExhibitData,
  narrativeRole: NarrativeRole,
  previousIntent: EmotionalIntent | null,
): EmotionalIntent {
  const searchable = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
    exhibit.title,
  ].filter(Boolean).join(" ");

  // 1. Check content signals first
  let contentMatch: EmotionalIntent | null = null;
  for (const { pattern, intent } of CONTENT_INTENT_SIGNALS) {
    if (pattern.test(searchable)) {
      contentMatch = intent;
      break;
    }
  }

  // 2. Build a candidate list: content match first, then role affinity
  const roleAffinity = ROLE_INTENT_AFFINITY[narrativeRole] || ["curiosity", "awe", "reflection"];
  const candidates: EmotionalIntent[] = [];

  if (contentMatch) candidates.push(contentMatch);
  for (const r of roleAffinity) {
    if (!candidates.includes(r)) candidates.push(r);
  }
  // Fill remaining intents as fallback
  for (const intent of EMOTIONAL_INTENTS) {
    if (!candidates.includes(intent)) candidates.push(intent);
  }

  // 3. Pick the first candidate that differs from the previous stop
  for (const c of candidates) {
    if (c !== previousIntent) return c;
  }

  // Absolute fallback (should never happen with 7 intents)
  return candidates[0];
}

/**
 * Repair consecutive-duplicate emotional intents in-place.
 * If two adjacent stops share the same intent, swap the second to
 * the best alternative from the role affinity list.
 */
export function repairConsecutiveIntents(stops: PlannedStop[]): void {
  for (let i = 1; i < stops.length; i++) {
    if (stops[i].emotionalIntent === stops[i - 1].emotionalIntent) {
      const prev = stops[i - 1].emotionalIntent;
      const roleAffinity = ROLE_INTENT_AFFINITY[stops[i].narrativeRole] || [];
      const next = i < stops.length - 1 ? stops[i + 1]?.emotionalIntent : null;

      for (const candidate of [...roleAffinity, ...EMOTIONAL_INTENTS]) {
        if (candidate !== prev && candidate !== next) {
          stops[i].emotionalIntent = candidate;
          break;
        }
      }
    }
  }
}

// =============================================================================
// SENSORY CUE GENERATION — Grounding narration in physical experience
// =============================================================================

/**
 * Keyword patterns mapped to sensory channels.
 * Used to detect which channel an exhibit naturally supports.
 */
const SENSORY_DETECTORS: { channel: SensoryChannel; patterns: RegExp }[] = [
  { channel: "light",    patterns: /\b(light|shadow|glow|illuminat|shimmer|reflect|gleam|lumin|sunlit|candle|golden|radiant|dark|bright)\b/i },
  { channel: "texture",  patterns: /\b(texture|rough|smooth|grain|polish|carv|chisel|etch|engrav|woven|fabric|silk|velvet|surface|patina|crackle)\b/i },
  { channel: "scale",    patterns: /\b(monumental|tiny|massive|miniature|towering|vast|intimate|enormous|grand|small|delicate|colossal|life-size|oversized)\b/i },
  { channel: "movement", patterns: /\b(movement|motion|gesture|flow|danc|sway|twist|turn|reach|lean|stride|run|fall|frozen|still|dynamic|energy)\b/i },
  { channel: "sound",    patterns: /\b(silent|quiet|loud|music|sound|echo|whisper|roar|bell|drum|sing|chant|acoustic|hush|noise)\b/i },
  { channel: "space",    patterns: /\b(space|room|gallery|ceiling|corridor|arch|dome|window|open|enclosed|narrow|wide|intimate|expansive|threshold)\b/i },
  { channel: "sight",    patterns: /\b(colour|color|hue|red|blue|green|gold|silver|palette|vivid|muted|contrast|pattern|stripe|dot|line|shape|form)\b/i },
];

/**
 * Spoken cue templates per sensory channel.
 * Each template has a `{detail}` placeholder filled by exhibit data.
 */
const SENSORY_TEMPLATES: Record<SensoryChannel, string[]> = {
  sight: [
    "Notice the {detail} — let your eye follow it across the surface.",
    "Look at how the {detail} draws your attention before anything else.",
    "The {detail} here is deliberate. The artist wanted your eye to land there first.",
    "Start with the {detail}. See how it organizes everything else around it? That's the visual structure at work.",
    "Find the {detail} and then look away. When you look back, your eye goes right to it — that's by design.",
    "Observe the {detail} closely. What you're seeing is a choice — the artist could have done this differently, and the work would feel completely different.",
    "The {detail} is where the work reveals its logic. Every other element is arranged in relation to this.",
  ],
  sound: [
    "If you pause for a moment, listen to the space around you. {detail}.",
    "Imagine the sounds that once surrounded this — {detail}.",
    "Stand still and feel the quiet here. {detail}.",
    "Close your eyes for a second and then open them. The silence of a museum changes how you see — {detail}.",
    "Think about the contrast between the gallery's quiet and the world this object came from. {detail}.",
    "In its original context, this would have had a soundtrack. Imagine it: {detail}.",
  ],
  scale: [
    "Step back and take in the sheer {detail} of this piece.",
    "Notice how {detail} it feels compared to what we just saw.",
    "The {detail} carries a message — it's meant to make you feel something.",
    "Consider the scale. Something this {detail} demands a specific physical relationship — try stepping closer, then further away, and notice what changes.",
    "The {detail} of this work is information. It tells you about ambition, resources, and intended audience.",
    "Stand at the distance where this fills your whole field of vision. That feeling of {detail} was designed into the experience by the maker.",
  ],
  texture: [
    "Look closely at the surface — you can almost feel the {detail}.",
    "Imagine running your fingers across this. The {detail} tells its own story.",
    "The {detail} gives this piece a physical presence that a photograph can't capture.",
    "Lean in and look at the {detail}. This is something you can only see in person — no reproduction captures surface quality.",
    "Notice the {detail} of the surface. The material remembers the process — every tool mark, every decision is recorded here.",
    "The {detail} is evidence. It tells you about the maker's hand, the tools available, and the time invested.",
    "See the {detail}? That's the difference between seeing art on a screen and standing in front of it.",
  ],
  light: [
    "Watch how the {detail} plays across the surface right now.",
    "The way the {detail} falls here changes how you read the whole piece.",
    "Stand where you are and notice the {detail}. It's doing half the work.",
    "Move slightly to your left or right and watch the {detail} shift. The surface responds to your position.",
    "Notice the {detail}. The gallery's lighting is curated — what you see right now is a collaboration between the artwork and the space.",
    "See how the {detail} creates depth? Light is a sculptor's and a painter's most important tool — it shapes how you perceive form.",
  ],
  movement: [
    "There's a sense of {detail} here — your eye wants to follow it.",
    "Even though this is still, there's {detail} built into the composition.",
    "Look at the {detail}. The artist captured a split second of motion.",
    "Follow the {detail} with your gaze — notice how your eye moves in a particular direction. That movement is composed, not accidental.",
    "The {detail} creates a kind of visual rhythm. Your eye traces a path the artist designed — observe where it leads.",
    "See the {detail}? The challenge of representing movement in a still medium is one of the oldest problems in art. This is one answer.",
  ],
  space: [
    "Feel the {detail} of this gallery for a moment before we look closer.",
    "The {detail} of this room contributes to the experience — it was designed that way.",
    "Step to the side and notice how the {detail} changes what you see.",
    "Before we look at the object, consider the {detail} around it. Museums use space as a frame — what you see is shaped by what surrounds it.",
    "The {detail} here affects how you approach this work. You arrive in a particular mood because of how the space receives you.",
    "Notice the {detail}. The relationship between an artwork and its surrounding space is never neutral — it's always telling you something about how to look.",
  ],
};

/**
 * Fallback detail words when no content-specific detail is extracted.
 */
const SENSORY_FALLBACK_DETAILS: Record<SensoryChannel, string[]> = {
  sight:    ["interplay of colour", "visual rhythm", "bold contrast"],
  sound:    ["The silence here is intentional", "This was made to be experienced in quiet", "Imagine a crowd once gathered here"],
  scale:    ["intimate", "monumental", "surprisingly small"],
  texture:  ["rough grain of the stone", "smooth polish", "visible brushstrokes"],
  light:    ["overhead light", "soft gallery glow", "natural light from the windows"],
  movement: ["implied motion", "frozen energy", "dynamic tension"],
  space:    ["openness", "intimacy of this corner", "height of the ceiling above you"],
};

/**
 * Detect the best sensory channel for an exhibit based on its content.
 */
export function detectSensoryChannel(exhibit: ExhibitData): SensoryChannel {
  const searchable = [
    exhibit.visualDetails,
    exhibit.description,
    exhibit.significance,
    exhibit.medium,
  ].filter(Boolean).join(" ");

  // Score each channel by number of keyword hits
  let best: SensoryChannel = "sight";
  let bestScore = 0;

  for (const { channel, patterns } of SENSORY_DETECTORS) {
    const matches = (searchable.match(patterns) || []).length;
    if (matches > bestScore) {
      bestScore = matches;
      best = channel;
    }
  }

  return best;
}

/**
 * Extract a specific detail word/phrase for the detected channel.
 */
export function extractSensoryDetail(exhibit: ExhibitData, channel: SensoryChannel): string {
  const searchable = [
    exhibit.visualDetails,
    exhibit.description,
    exhibit.significance,
  ].filter(Boolean).join(". ");

  const detector = SENSORY_DETECTORS.find(d => d.channel === channel);
  if (detector) {
    const match = searchable.match(detector.patterns);
    if (match) {
      // Extract the sentence containing the match for context
      const sentences = searchable.split(/[.!?]+/).filter(s => s.trim());
      for (const s of sentences) {
        if (detector.patterns.test(s)) {
          // Pull a short phrase around the match
          const trimmed = s.trim();
          if (trimmed.length <= 60) return trimmed.toLowerCase();
          // Truncate to a reasonable phrase
          return trimmed.slice(0, 55).trim().toLowerCase() + "…";
        }
      }
    }
  }

  // Fallback — deterministic selection based on exhibit title
  const fallbacks = SENSORY_FALLBACK_DETAILS[channel];
  const titleSeed = (exhibit.title || "").split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return fallbacks[Math.abs(titleSeed) % fallbacks.length];
}

/**
 * Detect whether an exhibit's description is purely abstract/factual
 * (no sensory language at all).
 */
export function isAbstractOnly(exhibit: ExhibitData): boolean {
  const text = [
    exhibit.visualDetails,
    exhibit.description,
    exhibit.significance,
  ].filter(Boolean).join(" ");

  if (!text || text.length < 20) return true;

  // Check if ANY sensory detector fires
  for (const { patterns } of SENSORY_DETECTORS) {
    if (patterns.test(text)) return false;
  }
  return true;
}

/**
 * Generate a SensoryCue for a stop.
 */
export function generateSensoryCue(exhibit: ExhibitData): SensoryCue {
  const wasAbstract = isAbstractOnly(exhibit);
  const channel = wasAbstract ? "space" : detectSensoryChannel(exhibit);
  const detail = extractSensoryDetail(exhibit, channel);

  const templates = SENSORY_TEMPLATES[channel];
  // Deterministic selection based on exhibit title + channel
  const cueSeed = (exhibit.title + channel).split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  const template = templates[Math.abs(cueSeed) % templates.length];
  const spokenCue = template.replace("{detail}", detail);

  return {
    channel,
    spokenCue,
    wasAbstractRescue: wasAbstract || undefined,
  };
}

// =============================================================================
// CURIOSITY SETUP — Mystery / question / tension planted at stops
// =============================================================================

/**
 * Templates for generating curiosity hooks.
 *
 * Each template targets a different trigger: visual anomaly, historical
 * question, technique mystery, hidden detail, or artist intent.
 * The guide deliberately withholds the explanation.
 */
const CURIOSITY_TEMPLATES: {
  trigger: string;
  templates: string[];
  resolution: CuriosityResolution;
}[] = [
  {
    trigger: "visual-anomaly",
    templates: [
      `There's something strange about this {element} — see if you can spot it before I say more.`,
      `Look closely at the {element}. Something's off. We'll get to why in a moment.`,
      `Most people walk past this without noticing, but there's a hidden detail in the {element} that changes everything.`,
    ],
    resolution: "same-stop",
  },
  {
    trigger: "historical-question",
    templates: [
      `Why would {agent} commission something like this? The answer is more surprising than you'd think.`,
      `This was considered scandalous when it was first shown. Can you guess why?`,
      `When this was created, it was meant to deliver a message — but not the one you'd expect.`,
    ],
    resolution: "same-stop",
  },
  {
    trigger: "deferred-mystery",
    templates: [
      `There's something about this figure — but we'll come back to that at our next stop.`,
      `Keep this image in your mind. In a few minutes, you'll see why it matters.`,
      `Remember this detail. It connects to something we'll encounter soon.`,
      `I want you to notice the {element} here. Don't forget it — it reappears later in a way that might surprise you.`,
    ],
    resolution: "future-stop",
  },
  {
    trigger: "technique-mystery",
    templates: [
      `How do you get {material} to look like that? The technique behind this is a story in itself.`,
      `This looks simple, but the process of making it was anything but. Let me explain — slowly.`,
      `The surface is deceiving. What you see took a method that most artists wouldn't attempt.`,
    ],
    resolution: "same-stop",
  },
  {
    trigger: "open-question",
    templates: [
      `Scholars still argue about what this represents. I'll share the leading theory — but I'm not sure I agree.`,
      `We don't actually know who made this. That mystery is part of its power.`,
      `There's a debate about whether this was made as art or as something practical. What do you think?`,
    ],
    resolution: "open",
  },
  {
    trigger: "artist-intent",
    templates: [
      `The artist left a clue here that wasn't discovered until decades later.`,
      `There's a hidden self-portrait somewhere in this scene — see if you can find it.`,
      `This was the last piece the artist ever made. The reason why might surprise you.`,
    ],
    resolution: "same-stop",
  },
];

/**
 * Detect element keywords from exhibit data for template substitution.
 */
export function detectCuriosityElement(exhibit: ExhibitData): string {
  const searchable = [
    exhibit.visualDetails,
    exhibit.description,
    exhibit.significance,
  ].filter(Boolean).join(" ").toLowerCase();

  const elements = [
    { pattern: /\b(hand|finger|gesture)\b/, word: "hands" },
    { pattern: /\b(eye|gaze|stare|look)\b/, word: "gaze" },
    { pattern: /\b(face|expression|smile)\b/, word: "expression" },
    { pattern: /\b(color|colour|hue|palette)\b/, word: "colour palette" },
    { pattern: /\b(background|horizon|sky|landscape)\b/, word: "background" },
    { pattern: /\b(shadow|light|illumin|glow)\b/, word: "play of light" },
    { pattern: /\b(symbol|motif|pattern|emblem)\b/, word: "symbols" },
    { pattern: /\b(frame|border|edge)\b/, word: "frame" },
    { pattern: /\b(texture|surface|brush|stroke)\b/, word: "texture" },
    { pattern: /\b(figure|body|form|pose)\b/, word: "figure" },
  ];

  for (const { pattern, word } of elements) {
    if (pattern.test(searchable)) return word;
  }
  return "composition";
}

/**
 * Detect material/medium keywords for template substitution.
 */
export function detectCuriosityMaterial(exhibit: ExhibitData): string {
  const medium = (exhibit.medium || "").toLowerCase();
  if (medium.includes("oil")) return "oil paint";
  if (medium.includes("marble")) return "marble";
  if (medium.includes("bronze")) return "bronze";
  if (medium.includes("ceramic") || medium.includes("pottery")) return "clay";
  if (medium.includes("wood")) return "wood";
  if (medium.includes("gold") || medium.includes("silver")) return "metal";
  if (medium.includes("watercolor")) return "watercolour";
  if (medium.includes("fresco")) return "wet plaster";
  if (medium.includes("stone")) return "stone";
  return "this material";
}

/**
 * Detect the agent (patron, artist, culture) for template substitution.
 */
export function detectCuriosityAgent(exhibit: ExhibitData): string {
  if (exhibit.artist) return exhibit.artist;
  if (exhibit.culture) return `the ${exhibit.culture}`;
  return "someone";
}

/**
 * Decide whether a stop should get a curiosity setup.
 *
 * We target ≥ 40% of stops.  To distribute naturally:
 *   - Orientation/cooldown stops rarely get curiosity setups
 *   - Foreshadowing and contrast stops are natural fits
 *   - Otherwise distribute probabilistically
 */
export function shouldHaveCuriosity(
  stopIndex: number,
  totalStops: number,
  phase: NarrativePhase,
  narrativeRole: NarrativeRole,
  currentCount: number,
): boolean {
  const minRequired = Math.ceil(totalStops * 0.4);
  const remaining = totalStops - stopIndex;
  const stillNeeded = minRequired - currentCount;

  // Force if we're running out of stops to meet the 40% threshold
  if (stillNeeded >= remaining) return true;

  // Strong candidates
  if (narrativeRole === "foreshadowing") return true;
  if (narrativeRole === "contrast") return true;

  // Orientation and cooldown are less natural for curiosity setups
  if (narrativeRole === "orientation" || narrativeRole === "cooldown") return false;

  // Probabilistic for others — rising and climax phases are good fits
  if (phase === "rising") return stopIndex % 2 === 0;
  if (phase === "climax") return stopIndex % 2 === 1;

  // Fallback: every other stop
  return stopIndex % 2 === 0;
}

/**
 * Pick a curiosity template group based on exhibit content.
 */
export function pickCuriosityTrigger(
  exhibit: ExhibitData,
  stopIndex: number,
  totalStops: number,
): typeof CURIOSITY_TEMPLATES[number] {
  const searchable = [
    exhibit.description,
    exhibit.significance,
    exhibit.visualDetails,
  ].filter(Boolean).join(" ").toLowerCase();

  // Prefer deferred-mystery for early stops (payoff comes later)
  if (stopIndex < totalStops * 0.4) {
    const deferred = CURIOSITY_TEMPLATES.find(t => t.trigger === "deferred-mystery");
    if (deferred) return deferred;
  }

  // Content-based matching
  if (/\b(scandal|controversy|radical|forbidden|shock)\b/.test(searchable)) {
    return CURIOSITY_TEMPLATES.find(t => t.trigger === "historical-question")!;
  }
  if (/\b(technique|method|process|craft|skill)\b/.test(searchable)) {
    return CURIOSITY_TEMPLATES.find(t => t.trigger === "technique-mystery")!;
  }
  if (/\b(debate|unknown|mystery|disputed|anonymous)\b/.test(searchable)) {
    return CURIOSITY_TEMPLATES.find(t => t.trigger === "open-question")!;
  }
  if (/\b(hidden|secret|clue|discover|reveal)\b/.test(searchable)) {
    return CURIOSITY_TEMPLATES.find(t => t.trigger === "artist-intent")!;
  }
  if (/\b(hand|eye|face|shadow|light|figure|strange|odd|unusual)\b/.test(searchable)) {
    return CURIOSITY_TEMPLATES.find(t => t.trigger === "visual-anomaly")!;
  }

  // Default: rotate through triggers
  return CURIOSITY_TEMPLATES[stopIndex % CURIOSITY_TEMPLATES.length];
}

/**
 * Generate a CuriositySetup for a stop.
 */
export function generateCuriositySetup(
  exhibit: ExhibitData,
  stopIndex: number,
  totalStops: number,
): CuriositySetup {
  const group = pickCuriosityTrigger(exhibit, stopIndex, totalStops);
  const template = group.templates[Math.floor(Math.random() * group.templates.length)];

  const element = detectCuriosityElement(exhibit);
  const material = detectCuriosityMaterial(exhibit);
  const agent = detectCuriosityAgent(exhibit);

  const hook = template
    .replace(/{element}/g, element)
    .replace(/{material}/g, material)
    .replace(/{agent}/g, agent);

  const setup: CuriositySetup = {
    hook,
    resolution: group.resolution,
  };

  // For future-stop resolutions, we'll assign payoffAtStopOrder in a second pass
  // once all stops are planned (see assignCuriosityPayoffs).
  return setup;
}

/**
 * Second pass: wire up deferred curiosity payoffs.
 * For each stop with resolution === "future-stop", assign a target stop
 * and generate the payoff callback text.
 */
export function assignCuriosityPayoffs(stops: PlannedStop[]): void {
  for (let i = 0; i < stops.length; i++) {
    const cs = stops[i].curiositySetup;
    if (!cs || cs.resolution !== "future-stop") continue;

    // Pick a future stop (2-3 stops ahead, or the last available)
    const targetIdx = Math.min(i + 2 + Math.floor(Math.random() * 2), stops.length - 1);
    if (targetIdx <= i) continue; // safety

    cs.payoffAtStopOrder = targetIdx + 1; // 1-indexed

    // Generate payoff callback text
    const sourceTitle = stops[i].exhibit.title;
    const sourceGallery = stops[i].exhibit.galleryLocation || stops[i].exhibit.department || "earlier";

    const payoffTemplates = [
      `Remember what I pointed out at "${sourceTitle}" in ${sourceGallery}? Here's the payoff.`,
      `Earlier, at "${sourceTitle}", I asked you to keep something in mind. Now you can see why.`,
      `That mystery from "${sourceTitle}"? This is where it connects.`,
      `I told you we'd come back to "${sourceTitle}". Look at this — the thread continues.`,
    ];
    cs.payoffText = payoffTemplates[Math.floor(Math.random() * payoffTemplates.length)];
  }
}

// =============================================================================
// VIVID DETAIL EXTRACTION
// =============================================================================

/**
 * Extract ONE vivid visual detail from exhibit data
 * This is what the scriptwriter will highlight
 */
export function extractVividDetail(exhibit: ExhibitData): string {
  // Priority:
  //   1. Visual details with material/technique language (highest educational value)
  //   2. Visual details with compositional language
  //   3. Any visual details sentence
  //   4. Description with observational language
  //   5. Medium-based observation
  //   6. Fallback

  const allSources = [exhibit.visualDetails, exhibit.description]
    .filter(Boolean)
    .join(". ");
  const sentences = allSources.split(/[.!?]+/).filter(s => s.trim().length > 10);

  // Tier 1: Material/technique details (highest educational value)
  const materialPatterns = [
    /brushstroke|pigment|glaze|patina|chisel|carved|impasto|sfumato|gilded|etched/i,
    /marble|bronze|sandstone|oil paint|ink|woodblock|canvas|panel|ceramic|porcelain/i,
    /technique|surface|texture|grain|polish|rough|smooth|translucen/i,
  ];
  for (const sentence of sentences) {
    for (const pattern of materialPatterns) {
      if (pattern.test(sentence)) {
        return sentence.trim();
      }
    }
  }

  // Tier 2: Compositional/formal language
  const compositionPatterns = [
    /composit|balance|symmetr|asymmetr|proportion|arrangement|perspective|foreshorten/i,
    /contrast|juxtapos|tension|harmony|rhythm|repetition|pattern/i,
    /focal point|foreground|background|horizon|vanishing point/i,
  ];
  for (const sentence of sentences) {
    for (const pattern of compositionPatterns) {
      if (pattern.test(sentence)) {
        return sentence.trim();
      }
    }
  }

  // Tier 3: Visual/observational language
  const visualPatterns = [
    /look at|notice|see|observe|appears|visible/i,
    /colo[u]?r|light|shadow|glow|dark|bright|luminous|pale/i,
    /hand|eye|face|gaze|gesture|expression|figure|drap/i,
    /scale|monumental|tiny|enormous|towering|intimate/i,
  ];
  for (const sentence of sentences) {
    for (const pattern of visualPatterns) {
      if (pattern.test(sentence)) {
        return sentence.trim();
      }
    }
  }

  // Tier 4: First sentence of visual details
  if (exhibit.visualDetails) {
    const vdSentences = exhibit.visualDetails.split(/[.!?]+/).filter(s => s.trim().length > 10);
    if (vdSentences.length > 0) {
      return vdSentences[0].trim();
    }
  }

  // Tier 5: Medium-based observation (not just "Made with X")
  if (exhibit.medium) {
    const med = exhibit.medium.toLowerCase();
    if (/oil/.test(med)) return "The oil paint builds up in visible layers on the canvas surface";
    if (/marble/.test(med)) return "The marble surface shifts between smooth and rough where the chisel marks remain";
    if (/bronze/.test(med)) return "The bronze surface carries a patina that has developed over centuries";
    if (/sandstone/.test(med)) return "The sandstone surface shows the grain of the stone and the marks of the carving tools";
    if (/wood/.test(med)) return "The wood surface has aged in ways that add to the character of the piece";
    if (/print|ink/.test(med)) return "The printed lines show the precision of the carving tool that created the original block";
    if (/steel|iron/.test(med)) return "The metal surface shows the marks of hammering and finishing by hand";
    return `Look at the material — ${exhibit.medium.toLowerCase()} — and consider what it tells you about how this was made`;
  }

  return `The craftsmanship of ${exhibit.title} rewards close attention — look for details that surprise you`;
}

/**
 * Extract ONE human connection from exhibit data
 * This is the emotional/human story element
 */
export function extractHumanConnection(exhibit: ExhibitData): string {
  // Priority: significance > artistBio > cultural context
  
  if (exhibit.significance) {
    return exhibit.significance;
  }
  
  if (exhibit.artistBio) {
    // Look for human elements
    const humanPatterns = [
      /life|death|struggle|love|fear|hope|dream/i,
      /family|child|mother|father/i,
      /poor|wealthy|exile|home/i,
    ];
    
    const sentences = exhibit.artistBio.split(/[.!?]+/).filter(s => s.trim());
    for (const sentence of sentences) {
      for (const pattern of humanPatterns) {
        if (pattern.test(sentence)) {
          return sentence.trim();
        }
      }
    }
    
    // Fallback: first sentence of bio
    if (sentences.length > 0) {
      return sentences[0].trim();
    }
  }
  
  // Cultural/period connection
  if (exhibit.culture && exhibit.period) {
    return `Created during the ${exhibit.period} in ${exhibit.culture}`;
  }
  
  if (exhibit.artist) {
    return `${exhibit.artist} created this with intention and care`;
  }
  
  return `Someone made this to be seen, to be remembered`;
}

// =============================================================================
// TRANSITION GENERATION
// =============================================================================

/**
 * Generate transition from previous stop
 */
export function generateTransitionFrom(
  currentPhase: NarrativePhase,
  previousStop: PlannedStop | null,
  currentExhibit: ExhibitData
): string | undefined {
  if (!previousStop) return undefined;
  
  const previousTitle = previousStop.exhibit.title;
  const currentTitle = currentExhibit.title;
  
  const transitions: Record<string, string[]> = {
    "orientation->rising": [
      `Now that we've started to see the theme in "${previousTitle}", let me show you where it gets deeper...`,
      `Building on what we saw, this next piece takes us further...`,
    ],
    "rising->rising": [
      `And the story continues...`,
      `This connects to what we just saw...`,
    ],
    "rising->climax": [
      `Everything we've seen so far has been leading to this...`,
      `Now I want to show you the heart of what we've been exploring...`,
    ],
    "climax->reflection": [
      `After that intensity, let's take a breath...`,
      `Now, as we near the end, let's connect this back...`,
    ],
    "reflection->reflection": [
      `And one more thread to tie together...`,
      `Before we go, there's something else...`,
    ],
  };
  
  const key = `${previousStop.phase}->${currentPhase}`;
  const pool = transitions[key] || [`Moving from "${previousTitle}" to something new...`];
  
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Generate transition to next stop
 */
export function generateTransitionTo(
  currentPhase: NarrativePhase,
  nextPhase: NarrativePhase | null
): string | undefined {
  if (!nextPhase) return undefined;
  
  const hints: Record<string, string[]> = {
    "orientation": [
      "There's more to discover...",
      "Let me show you what comes next...",
    ],
    "rising": [
      "And it only gets more interesting from here...",
      "Wait until you see what's next...",
    ],
    "climax": [
      "What I'm about to show you is something special...",
      "The best is just ahead...",
    ],
    "reflection": [
      "As we wrap up, I want you to see one more thing...",
      "Before we finish, there's something important...",
    ],
  };
  
  const pool = hints[nextPhase] || ["Let's continue..."];
  return pool[Math.floor(Math.random() * pool.length)];
}

// =============================================================================
// SPATIAL TRANSITION — grounded "where to walk next" for first-timers
// =============================================================================

/**
 * SPATIAL_DIRECTION_TEMPLATES — what a first-timer needs to hear when
 * transitioning between stops.
 *
 * DESIGN: A first-timer standing in front of a painting has NO idea where
 * to go next. The transition must say: (1) which direction to move,
 * (2) a landmark to look for, (3) roughly how far.
 *
 * These templates are filled with data from the WalkingCommentary.passingBy
 * field when available. When no spatial data exists, the template
 * falls back to "Follow me — I'll guide you there."
 */
const SPATIAL_TEMPLATES_EN = [
  "When you're ready, we're heading {direction}. {landmark} {distance}",
  "Follow me — we're going {direction}. {landmark}",
  "Let's walk {direction} now. {landmark} {distance}",
  "We're moving {direction}. {landmark}",
];

/**
 * Generate a first-timer-friendly spatial transition using walking commentary
 * data from the next stop.
 *
 * @param passingBy The WalkingCommentary.passingBy text from the next stop.
 *   This typically says "through the Impressionist gallery" or similar.
 * @returns A spoken sentence like "We're heading into the next room.
 *   Look for the large doorway on your left."
 */
export function generateSpatialTransition(passingBy?: string): string {
  if (!passingBy || passingBy.trim().length === 0) {
    // No spatial data — honest fallback
    return "Follow me — I'll let you know when we get there.";
  }

  // Use the passingBy text as the core directional info
  const clean = passingBy.replace(/\.$/, "").trim();
  return `Follow me — we're going ${clean}. I'll tell you when we've arrived.`;
}

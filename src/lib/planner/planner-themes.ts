/**
 * Planner Themes — Theme library, closing generators, takeaway templates,
 * phase determination, and narrative role assignment.
 * Extracted from tour-planner.ts (ARCH-05).
 */

import type { Language } from "../i18n/languages";
import type { EmotionalTone, NarrativeRole } from "@/types/tour";
import { NARRATIVE_ROLE_LABELS } from "@/types/tour";
import type { TourTheme, ExhibitData, NarrativePhase, PlannedStop } from "./planner-types";

/**
 * Module-level generation counter for phase jitter (R1 fix).
 * Incremented on every call to determinePhase() so successive tours
 * get different arc shapes even with the same stop count.
 */
let _phaseGenCounter = 0;

// =============================================================================
// THEME LIBRARY
// =============================================================================

export const TOUR_THEMES: Record<string, TourTheme> = {
  "human-condition": {
    id: "human-condition",
    name: "What It Means to Be Human",
    centralQuestion: "What connects us across centuries and cultures?",
    openingHook: "Every piece here was made by human hands, for human eyes. Today, we're not just looking at art — we're meeting people who lived, loved, and struggled, just like us.",
    closingReflection: "What we've seen is a mirror. Different eras, different styles, but the same human heart. These stories are part of you now.",
    keywords: ["human", "life", "death", "love", "struggle", "hope", "fear", "joy", "family", "portrait"],
  },
  "power-and-resistance": {
    id: "power-and-resistance",
    name: "Power and Resistance",
    centralQuestion: "Who holds power, and who challenges it?",
    openingHook: "Every image is a power move. Who gets to be immortalized? Who tells the story? Today, we're reading between the brushstrokes.",
    closingReflection: "Power is never permanent. Empires rise, voices rebel, and art captures it all. The question isn't just historical — it's ours too.",
    keywords: ["king", "queen", "ruler", "empire", "revolution", "protest", "authority", "freedom", "crown"],
  },
  "beauty-and-truth": {
    id: "beauty-and-truth",
    name: "Beauty and Truth",
    centralQuestion: "What is beautiful, and can it show us truth?",
    openingHook: "In a world of filters and illusions, we still hunger for authenticity. Art has always asked: what is beautiful, and is it honest?",
    closingReflection: "Beauty isn't just decoration — it's a way of seeing. Maybe the truth isn't somewhere else. Maybe it's right here, in how we choose to look.",
    keywords: ["beauty", "truth", "ideal", "nature", "light", "form", "harmony", "color"],
  },
  "innovation-and-tradition": {
    id: "innovation-and-tradition",
    name: "Breaking the Rules",
    centralQuestion: "When should we follow tradition, and when should we break it?",
    openingHook: "Every masterpiece was once a rule-breaker. Today, we're looking at the moments where artists said 'enough' and changed everything.",
    closingReflection: "The rules were made by someone. And someone had to break them for the next era to begin. What rules are you ready to question?",
    keywords: ["modern", "traditional", "revolution", "experiment", "avant-garde", "classical", "change"],
  },
};

// =============================================================================
// REFLECTIVE CLOSING GENERATORS — No exhibit summaries, only meaning
// =============================================================================

/**
 * Generate the narrativeReturn: revisit the central question.
 * This explicitly echoes the opening question and reframes it after the journey.
 */
export function generateNarrativeReturn(theme: TourTheme): string {
  const TEMPLATES: Record<string, string[]> = {
    "human-condition": [
      `We started with a question: ${theme.centralQuestion} After everything we've seen, I don't think the answer has changed — but the question is deeper now.`,
      `Remember what I asked at the beginning? "${theme.centralQuestion}" I hope you feel it differently now. Not more certain — more curious.`,
    ],
    "power-and-resistance": [
      `We began by asking: ${theme.centralQuestion} The art didn't answer it — it made it more urgent.`,
      `That question we started with — "${theme.centralQuestion}" — it's not one that gets resolved. But now you've seen it from a dozen angles.`,
    ],
    "beauty-and-truth": [
      `At the start I asked: ${theme.centralQuestion} I still don't know the answer. But I think the asking itself is the point.`,
      `"${theme.centralQuestion}" — that's where we began. And honestly, after this tour, the question feels bigger, not smaller.`,
    ],
    "tradition-vs-innovation": [
      `We opened with: ${theme.centralQuestion} Every piece we saw gave a different answer. Which one felt most true to you?`,
      `Remember the question? "${theme.centralQuestion}" I think the artists would say: both. Always both.`,
    ],
  };
  const pool = TEMPLATES[theme.id] || [
    `We started this tour with a question: ${theme.centralQuestion} I hope the answer is messier now — in the best way.`,
    `"${theme.centralQuestion}" — that's what brought us here. The art didn't settle the question. It deepened it.`,
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Generate the modernConnection: link the museum themes to today.
 */
export function generateModernConnection(theme: TourTheme): string {
  const TEMPLATES: Record<string, string[]> = {
    "human-condition": [
      "The people in these galleries faced the same loneliness, the same hope, the same fear of being forgotten that we do. The centuries between us are thinner than you think.",
      "Next time you scroll past a stranger's photo online, remember: the impulse to be seen, to matter, to leave a mark — that's exactly what you just walked through.",
    ],
    "power-and-resistance": [
      "The power dynamics we saw here aren't relics. They're in your news feed, in your workplace, in whose voices get amplified and whose get silenced.",
      "Every protest song, every viral image, every act of defiance today — they're all descendants of what these artists started. The resistance never stopped.",
    ],
    "beauty-and-truth": [
      "We curate our lives just like these galleries. What we show the world, what we hide — the question of beauty and truth isn't historical. It's in your pocket right now.",
      "In a world of filters and algorithms, asking 'what is real?' isn't philosophical — it's survival. These artists were asking it centuries before us.",
    ],
    "tradition-vs-innovation": [
      "Every industry, every relationship, every generation faces the same choice these artists did: honour what came before, or tear it up and start fresh.",
      "The tension between old and new isn't just in art. It's in how you live your life — what you keep, what you let go, and why.",
    ],
  };
  const pool = TEMPLATES[theme.id] || [
    "What we saw today isn't locked behind these walls. These themes are alive — in your conversations, your choices, your city. The museum just made them visible.",
    "The gap between 'then' and 'now' is an illusion. The same human questions echo across every century. You just spent an hour proving it.",
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Generate the lingeringThought: one sentence that stays with them.
 */
export function generateLingeringThought(theme: TourTheme): string {
  const TEMPLATES: Record<string, string[]> = {
    "human-condition": [
      "The oldest piece we saw today was made by someone who wanted to be remembered — just like you do.",
      "Every brushstroke was a heartbeat.",
    ],
    "power-and-resistance": [
      "The powerful always commission art. The brave always disrupt it.",
      "Silence is also a choice — and these artists refused it.",
    ],
    "beauty-and-truth": [
      "Maybe beauty isn't something you find. Maybe it's something you decide to see.",
      "The most honest thing in this museum might be the one that makes you uncomfortable.",
    ],
    "tradition-vs-innovation": [
      "Every tradition started as someone's reckless experiment.",
      "The artists who followed the rules are forgotten. The ones who broke them — you just met them.",
    ],
  };
  const pool = TEMPLATES[theme.id] || [
    "These objects survived wars, floods, and forgetting — because someone believed they mattered. The question is: what will you make that survives?",
    "You've been looking at the past for an hour. But the past has been looking back at you the whole time.",
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * Generate the afterYouLeave: a soft, private, almost whispered final thought.
 */
export function generateAfterYouLeave(theme: TourTheme): string {
  // These must work regardless of whether the visitor was deeply moved
  // or simply mildly interested. Never presume emotional impact —
  // that's the visitor's to decide.
  const TEMPLATES: Record<string, string[]> = {
    "human-condition": [
      "When you step outside, see if the city looks any different. Sometimes it does.",
      "Carry one thing from today. Not a fact — just a feeling, if you have one.",
    ],
    "power-and-resistance": [
      "On your way out, notice who gets a portrait on the wall. It's worth thinking about.",
      "Keep an eye out. The same patterns are everywhere, once you start looking.",
    ],
    "beauty-and-truth": [
      "Tomorrow, find one thing worth looking at slowly. That's a good start.",
      "The light outside is worth a look too.",
    ],
    "tradition-vs-innovation": [
      "Whatever you make next — a meal, a choice — you get to decide which rules matter.",
      "There's no wrong way to leave a museum. Just take your time.",
    ],
  };
  const pool = TEMPLATES[theme.id] || [
    "Take something with you. Not a souvenir — a question, if one came up.",
    "The museum ends here. Whatever you carry out is yours.",
  ];
  return pool[Math.floor(Math.random() * pool.length)];
}

// =============================================================================
// PERSONAL TAKEAWAY TEMPLATES
// =============================================================================

/**
 * Personal takeaway templates organized by theme.
 * 
 * Each template focuses on:
 * - Universal human themes (not facts)
 * - Meaning over information
 * - Invitation to feel, not to answer
 * 
 * These are spoken SLOWLY at the end of the tour.
 */
interface PersonalTakeaway {
  universalTheme: string;
  momentOfReflection: string;
  lastingImpression: string;
}

const PERSONAL_TAKEAWAYS: Record<string, PersonalTakeaway[]> = {
  "human-condition": [
    {
      universalTheme: "People thousands of years ago wrestled with the same fears we do. The same longing. The same hope that someone, someday, would understand.",
      momentOfReflection: "Take a breath. Feel how ancient that feeling is. It didn't start with you.",
      lastingImpression: "You're part of a very long story. And it's still being written.",
    },
    {
      universalTheme: "Every face we've seen today was once alive. They laughed. They cried. They woke up in the middle of the night wondering if they mattered.",
      momentOfReflection: "Right now, someone centuries from now might wonder the same about you.",
      lastingImpression: "We're all just passing through. But we leave traces. That's what this place is.",
    },
    {
      universalTheme: "Art survives because humans need to be remembered. That need hasn't changed in ten thousand years.",
      momentOfReflection: "Think about what you'd want to leave behind. Not things. Feelings.",
      lastingImpression: "Maybe that's why we make things. To say: I was here. I felt this.",
    },
  ],
  "power-and-resistance": [
    {
      universalTheme: "Every empire thought it would last forever. Every rebel thought they were alone. Both were wrong.",
      momentOfReflection: "Feel the weight of that. Power fades. Courage echoes.",
      lastingImpression: "The question isn't who holds power. It's what you do with yours.",
    },
    {
      universalTheme: "The powerful always write history. But art? Art remembers everyone. Even the ones who were supposed to be forgotten.",
      momentOfReflection: "Think about whose stories you carry. Whose voices you amplify.",
      lastingImpression: "You're not just a witness. You're part of the resistance too.",
    },
  ],
  "beauty-and-truth": [
    {
      universalTheme: "We've spent centuries trying to capture beauty. Not because it's useful. Because we can't help it.",
      momentOfReflection: "Let that sink in. The need for beauty is as old as hunger.",
      lastingImpression: "Maybe beauty isn't optional. Maybe it's how we survive.",
    },
    {
      universalTheme: "Everything we saw today was someone's attempt to freeze a moment. To make it last. To say: this mattered.",
      momentOfReflection: "What would you freeze if you could?",
      lastingImpression: "The world is full of moments like that. Most people don't notice. Now you do.",
    },
  ],
  "innovation-and-tradition": [
    {
      universalTheme: "Every tradition was once someone's bold experiment. Every rebellion will someday be the old guard.",
      momentOfReflection: "Feel how strange that is. Progress isn't a line. It's a spiral.",
      lastingImpression: "The past isn't behind you. It's under your feet. And you're adding to it.",
    },
    {
      universalTheme: "The artists we saw today didn't ask permission. They trusted their vision. Some were wrong. Some changed everything.",
      momentOfReflection: "What would you make if you weren't afraid to fail?",
      lastingImpression: "Maybe the world is waiting for exactly that.",
    },
  ],
};

/**
 * Universal takeaways that work for any theme
 */
const UNIVERSAL_TAKEAWAYS: PersonalTakeaway[] = [
  {
    universalTheme: "Everything here was made by someone who wanted to be understood. Across time. Across language. Across everything.",
    momentOfReflection: "Right now, that connection is happening. You're understanding them.",
    lastingImpression: "That's what museums really are. Not buildings. Conversations.",
  },
  {
    universalTheme: "Thousands of years of human creativity. All of it saying the same thing: I exist. I feel. This matters.",
    momentOfReflection: "Feel how big that is. And how small. And how both are true.",
    lastingImpression: "You're part of that now. These stories live in you.",
  },
  {
    universalTheme: "We've walked through centuries today. But time doesn't move the way we think. The past is still here. In these walls. In us.",
    momentOfReflection: "Take a moment. Let the weight of it settle.",
    lastingImpression: "When you leave, you're not leaving this behind. You're carrying it with you.",
  },
];

/**
 * Get a personal takeaway for a theme
 */
export function getPersonalTakeaway(themeId: string): PersonalTakeaway {
  const themeSpecific = PERSONAL_TAKEAWAYS[themeId];
  
  if (themeSpecific && themeSpecific.length > 0) {
    // 70% chance of theme-specific, 30% chance of universal
    if (Math.random() < 0.7) {
      return themeSpecific[Math.floor(Math.random() * themeSpecific.length)];
    }
  }
  
  // Fall back to universal
  return UNIVERSAL_TAKEAWAYS[Math.floor(Math.random() * UNIVERSAL_TAKEAWAYS.length)];
}

// =============================================================================
// PHASE DETERMINATION
// =============================================================================

/**
 * Determine the narrative phase for each stop based on position.
 *
 * THE LAST THIRD MUST BUILD TENSION:
 *   - Orientation: first ~15% of stops  (grounding)
 *   - Rising:      15–60%               (building complexity)
 *   - Climax:      60–85%               (peak tension — masterpieces in context)
 *   - Reflection:  85–100%              (landing the meaning)
 *
 * This ensures the climax zone is substantial and never just one stop.
 * For a 7-stop tour: 1 orientation, 3 rising, 2 climax, 1 reflection.
 */
export function determinePhase(stopIndex: number, totalStops: number): NarrativePhase {
  if (totalStops <= 1) return "climax";
  const position = stopIndex / (totalStops - 1);

  // ── STRUCTURAL ENTROPY FIX (R1) ────────────────────────────────────────
  // The old formula produced IDENTICAL phase sequences for every tour of
  // the same length: O R R R R C C R (for 8 stops). A repeat visitor
  // recognises this shape within 2-3 tours.
  //
  // New approach: keep the same *zones* but jitter the boundaries ±10%
  // using a seed derived from totalStops + a module-level generation
  // counter so each tour gets a slightly different arc shape.
  //
  // The orientation ALWAYS stays at stop 0. The reflection ALWAYS stays
  // at the last stop. What shifts is the rising→climax boundary, which
  // creates variety in where the peak lands (stop 4 vs 5 vs 6 in an
  // 8-stop tour).
  // ────────────────────────────────────────────────────────────────────────
  _phaseGenCounter++;
  const jitter = (Math.sin(_phaseGenCounter * 2654435761) + 1) / 2; // 0-1 pseudo-random
  const risingEnd = 0.50 + jitter * 0.20;   // 0.50–0.70 (was fixed 0.60)
  const climaxEnd = risingEnd + 0.15 + jitter * 0.10; // +0.15–0.25 above risingEnd

  if (position <= 0.15) return "orientation";
  if (position <= risingEnd) return "rising";
  if (position <= Math.min(climaxEnd, 0.92)) return "climax";
  return "reflection";
}

/**
 * Get emotional tone for a phase
 * Maps narrative phases to appropriate EmotionalTone values
 */
/**
 * STRUCTURAL ENTROPY FIX (R2): The old mapping was 1:1 — each phase
 * always returned the same tone, making emotional arcs identical across
 * tours. Now each phase has a PRIMARY tone (most frequent) and 1-2
 * ALTERNATES that are randomly selected ~30% of the time.
 *
 * This means a repeat visitor hears different emotional coloring even
 * when the phase structure happens to be similar.
 */
const PHASE_TONE_POOL: Record<NarrativePhase, { primary: EmotionalTone; alternates: EmotionalTone[] }> = {
  orientation: { primary: "curiosity",  alternates: ["playfulness", "wonder"] },
  rising:      { primary: "wonder",     alternates: ["curiosity", "admiration"] },
  climax:      { primary: "reverence",  alternates: ["melancholy", "discomfort"] },
  reflection:  { primary: "admiration", alternates: ["melancholy", "critique"] },
};

export function getPhaseEmotionalTone(phase: NarrativePhase): EmotionalTone {
  const { primary, alternates } = PHASE_TONE_POOL[phase];
  // ~30% chance of alternate tone
  if (alternates.length > 0 && Math.random() < 0.30) {
    return alternates[Math.floor(Math.random() * alternates.length)];
  }
  return primary;
}

/**
 * Assign a typed NarrativeRole and a human-readable explanation.
 *
 * The mapping from NarrativePhase → NarrativeRole is NOT 1-to-1.
 * Multiple rising-phase stops may receive different roles (foreshadowing,
 * deep-dive, contrast) depending on their content and position.
 */
export function assignNarrativeRole(
  phase: NarrativePhase,
  exhibit: ExhibitData,
  _themeId: string,
  stopIndex: number,
  totalStops: number,
): { role: NarrativeRole; explanation: string } {
  const title = exhibit.title;
  const isLast = stopIndex === totalStops - 1;
  const isFirst = stopIndex === 0;
  const inFinalThird = stopIndex >= Math.floor(totalStops * (2 / 3));

  // ── FIRST STOP: always orientation ──
  if (isFirst) {
    return {
      role: "orientation",
      explanation:
        `Opens the tour by grounding visitors with "${title}". ` +
        `Sets the stage, introduces the theme, and establishes expectations.`,
    };
  }

  // ── LAST STOP: always cooldown ──
  if (isLast) {
    return {
      role: "cooldown",
      explanation:
        `"${title}" provides a reflective close, helping visitors carry ` +
        `meaning out of the museum.`,
    };
  }

  // ── CLIMAX PHASE in final third: emotional-peak ──
  if (phase === "climax" && inFinalThird) {
    return {
      role: "emotional-peak",
      explanation:
        `"${title}" is the emotional peak — the most powerful expression of the theme, ` +
        `placed in the final third where tension is highest.`,
    };
  }

  // ── RISING PHASE: distribute among foreshadowing, deep-dive, contrast ──
  if (phase === "rising" || phase === "orientation") {
    // Second stop after orientation → foreshadowing
    if (stopIndex === 1) {
      return {
        role: "foreshadowing",
        explanation:
          `"${title}" plants a seed early in the tour — hinting at the ` +
          `central question the arc will explore.`,
      };
    }

    // If the exhibit's period/culture differs markedly from the previous stop
    // we'd assign contrast, but without previous-stop data here we use
    // positional heuristics: every third rising stop is a contrast.
    if (stopIndex % 3 === 0) {
      return {
        role: "contrast",
        explanation:
          `"${title}" shifts the perspective — showing a different angle, era, ` +
          `or style that challenges what came before.`,
      };
    }

    // Default rising → deep-dive
    return {
      role: "deep-dive",
      explanation:
        `"${title}" invites the visitor to slow down and unpack detail, ` +
        `technique, and meaning.`,
    };
  }

  // ── REFLECTION PHASE (but not last — last is cooldown) ──
  if (phase === "reflection") {
    return {
      role: "synthesis",
      explanation:
        `"${title}" ties earlier threads together, connecting what the visitor ` +
        `has seen into a coherent understanding.`,
    };
  }

  // ── CLIMAX PHASE outside final third (rare for shorter tours) ──
  // Use synthesis to bridge into the peak
  return {
    role: "synthesis",
    explanation:
      `"${title}" connects the narrative threads before the tour reaches its peak.`,
  };
}

/**
 * @deprecated Use assignNarrativeRole instead.
 * Kept for backwards compatibility with test fixtures.
 */
export function generateNarrativeRole(phase: NarrativePhase, exhibit: ExhibitData, themeId: string): string {
  const { explanation } = assignNarrativeRole(phase, exhibit, themeId, 1, 7);
  return explanation;
}

/**
 * Repair narrative roles in-place when the initial assignment violates rules.
 *
 * Strategy:
 *   1. Force first stop → orientation
 *   2. Force last stop → cooldown
 *   3. Place emotional-peak in the final third (pick the climax-phase stop
 *      closest to the 3/4 mark)
 *   4. Distribute remaining roles to ensure ≥ 4 distinct values
 */
export function repairNarrativeRoles(stops: PlannedStop[]): void {
  if (stops.length < 2) return;
  const n = stops.length;

  // Rule 1 & 2: first = orientation, last = cooldown
  stops[0].narrativeRole = "orientation";
  stops[0].narrativeRoleExplanation =
    `[Repaired] Opens the tour — grounding with "${stops[0].exhibit.title}".`;

  stops[n - 1].narrativeRole = "cooldown";
  stops[n - 1].narrativeRoleExplanation =
    `[Repaired] Reflective close — "${stops[n - 1].exhibit.title}" carries meaning outward.`;

  // Rule 3: emotional-peak in final third
  const finalThirdStart = Math.floor(n * (2 / 3));
  const hasPeakInFinalThird = stops.some(
    (s, i) => s.narrativeRole === "emotional-peak" && i >= finalThirdStart && i < n - 1,
  );

  if (!hasPeakInFinalThird) {
    // Pick the best candidate in the final third (prefer climax-phase stops)
    let bestIdx = -1;
    for (let i = finalThirdStart; i < n - 1; i++) {
      if (stops[i].phase === "climax") {
        bestIdx = i;
        break;
      }
    }
    if (bestIdx < 0) bestIdx = Math.max(finalThirdStart, n - 2);
    stops[bestIdx].narrativeRole = "emotional-peak";
    stops[bestIdx].narrativeRoleExplanation =
      `[Repaired] Emotional peak — "${stops[bestIdx].exhibit.title}" is the most powerful moment.`;
  }

  // Rule 4: ensure ≥ 4 distinct roles
  const existing = new Set(stops.map(s => s.narrativeRole));
  const needed: NarrativeRole[] = (
    ["foreshadowing", "deep-dive", "contrast", "synthesis"] as NarrativeRole[]
  ).filter(r => !existing.has(r));

  // Assign missing roles to middle stops (skip first and last)
  let nextNeeded = 0;
  for (let i = 1; i < n - 1 && nextNeeded < needed.length; i++) {
    // Don't overwrite emotional-peak
    if (stops[i].narrativeRole === "emotional-peak") continue;
    if (existing.size >= 4 && nextNeeded >= needed.length) break;

    // Only replace if this stop's role is already represented elsewhere
    const thisRole = stops[i].narrativeRole;
    const othersWithSameRole = stops.filter(
      (s, j) => j !== i && s.narrativeRole === thisRole,
    ).length;
    if (othersWithSameRole > 0) {
      const newRole = needed[nextNeeded++];
      stops[i].narrativeRole = newRole;
      stops[i].narrativeRoleExplanation =
        `[Repaired] ${NARRATIVE_ROLE_LABELS[newRole]} — "${stops[i].exhibit.title}".`;
      existing.add(newRole);
    }
  }
}


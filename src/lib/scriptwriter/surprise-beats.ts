/**
 * =============================================================================
 * SURPRISE BEATS — Pattern-Breaking Moments
 * =============================================================================
 *
 * Every tour must have 2-3 "surprise" moments that break the expected pattern.
 * These are placed AFTER information-dense sequences to provide relief,
 * authenticity, and emotional resonance.
 *
 * Surprise types:
 *   - Honest admission ("I don't know why this is here")
 *   - Counter-intuitive take ("Most guides tell you to look at the face")
 *   - Personal vulnerability ("This one gets me every time")
 *   - Playful break ("Confession — this is my favorite")
 *   - Direct challenge ("I think this artwork is overrated")
 *
 * =============================================================================
 */

// =============================================================================
// TYPES
// =============================================================================

export type SurpriseType =
  | "honest_admission"
  | "counter_intuitive"
  | "personal_vulnerability"
  | "playful_break"
  | "direct_challenge";

export interface SurpriseBeat {
  type: SurpriseType;
  text: string;
  /** Brief description of the beat's emotional intent */
  intent: string;
}

// =============================================================================
// SURPRISE TEMPLATES
// =============================================================================

const SURPRISE_TEMPLATES: Record<SurpriseType, SurpriseBeat[]> = {
  honest_admission: [
    {
      type: "honest_admission",
      text: "Honestly? I don't know why this is here. It doesn't fit with anything around it. And I think that's the point.",
      intent: "Breaks authority; invites visitor to form their own reading",
    },
    {
      type: "honest_admission",
      text: "I've read everything written about this piece and I still don't fully get it. Some art resists understanding. Maybe that's what makes it worth standing in front of.",
      intent: "Models intellectual humility",
    },
    {
      type: "honest_admission",
      text: "No one agrees on what this means. I've asked four different curators and got four different answers. So here's what I think — and you can tell me I'm wrong.",
      intent: "Democratizes interpretation",
    },
    {
      type: "honest_admission",
      text: "There's a detail here that I should probably know the answer to, and I don't. But here's what I notice every time I look at it...",
      intent: "Shifts from knowledge to observation",
    },
  ],
  counter_intuitive: [
    {
      type: "counter_intuitive",
      text: "Most guides will tell you to look at the face. I think the hands tell a bigger story. Look at the tension in the fingers.",
      intent: "Redirects attention to overlooked detail",
    },
    {
      type: "counter_intuitive",
      text: "Everyone focuses on the center of this composition. But the real story? It's happening at the edges. The part you almost didn't see.",
      intent: "Challenges default viewing behavior",
    },
    {
      type: "counter_intuitive",
      text: "The most important thing about this piece isn't what's in it — it's what's missing. What the artist chose to leave out.",
      intent: "Inverts expectations about art analysis",
    },
    {
      type: "counter_intuitive",
      text: "Here's something counterintuitive: the roughest, most unfinished-looking part of this is the part that took the longest. Perfection was easy. This controlled imperfection? That's mastery.",
      intent: "Redefines quality beyond polish",
    },
  ],
  personal_vulnerability: [
    {
      type: "personal_vulnerability",
      text: "This one gets me every time. I can't explain why. Something about the light, or the stillness — I don't have words for it. And maybe I shouldn't try.",
      intent: "Models genuine emotional response to art",
    },
    {
      type: "personal_vulnerability",
      text: "I'm going to tell you something I don't usually share. The first time I saw this piece, I had to leave the room. Not because it was sad. Because it was too true.",
      intent: "Creates space for visitor's own emotional response",
    },
    {
      type: "personal_vulnerability",
      text: "There are pieces I explain and pieces that explain me. This is one of the second kind. I'll do my best, but some of what I say will be more about me than about the art.",
      intent: "Acknowledges subjectivity of guide role",
    },
    {
      type: "personal_vulnerability",
      text: "I've stood here on bad days and good days and it looks different every time. Art doesn't change, but you do. And sometimes the gap between who you were and who you are right now — that's what you see in the piece.",
      intent: "Universal vulnerability through personal admission",
    },
  ],
  playful_break: [
    {
      type: "playful_break",
      text: "Okay, confession — I've been wanting to show you this one since we started. This is my favorite. I know I'm supposed to be neutral, but... no.",
      intent: "Breaks fourth wall; builds rapport through honest enthusiasm",
    },
    {
      type: "playful_break",
      text: "Right, forget everything I've been telling you about historical context and technique. I want to show you something purely because it's fun. Ready?",
      intent: "Releases accumulated intellectual pressure",
    },
    {
      type: "playful_break",
      text: "I'm not supposed to have favorites. But I do. And this is one of them. I can't promise objectivity here, so I'm not going to pretend.",
      intent: "Humanizes guide through playful honesty",
    },
    {
      type: "playful_break",
      text: "Let's take a break from being serious for a second. This piece has a story that — honestly — is just funny. Not profound. Just funny. And that's enough sometimes.",
      intent: "Validates non-serious art engagement",
    },
  ],
  direct_challenge: [
    {
      type: "direct_challenge",
      text: "I think this artwork is overrated. There, I said it. But here's why people disagree with me, and why they might be right...",
      intent: "Provokes critical thinking through provocative stance",
    },
    {
      type: "direct_challenge",
      text: "This is the most famous piece in this room and I think it's not the best one. The best one is over there, and almost nobody stops for it. Fight me.",
      intent: "Challenges conventional museum hierarchies",
    },
    {
      type: "direct_challenge",
      text: "I want to be honest with you. If this piece weren't by a famous name, would it be in this room? I don't think so. But the name changes how we look. And that's worth thinking about.",
      intent: "Questions art-world authority structures",
    },
    {
      type: "direct_challenge",
      text: "Here's a question most art lovers won't ask out loud: is this actually good, or is it just old? Age isn't quality. Let's look at it with fresh eyes and decide for ourselves.",
      intent: "Challenges uncritical reverence",
    },
  ],
};

// =============================================================================
// PUBLIC API
// =============================================================================

const ALL_SURPRISE_TYPES: SurpriseType[] = [
  "honest_admission",
  "counter_intuitive",
  "personal_vulnerability",
  "playful_break",
  "direct_challenge",
];

/**
 * Select surprise beats for a tour, ensuring type variety.
 * Returns 2-3 beats depending on tour length, each of a different type.
 */
export function selectSurpriseBeats(
  tourStopCount: number,
  seed: number = 0,
): SurpriseBeat[] {
  const beatCount = tourStopCount >= 9 ? 3 : tourStopCount >= 4 ? 2 : 1;
  const beats: SurpriseBeat[] = [];
  const usedTypes = new Set<SurpriseType>();

  for (let i = 0; i < beatCount; i++) {
    const available = ALL_SURPRISE_TYPES.filter((t) => !usedTypes.has(t));
    const hash = Math.abs(((seed + i * 31) * 2654435761) >>> 0) % available.length;
    const type = available[hash];
    usedTypes.add(type);

    const templates = SURPRISE_TEMPLATES[type];
    const templateIdx = Math.abs(((seed + i * 17) * 2654435761) >>> 0) % templates.length;
    beats.push(templates[templateIdx]);
  }

  return beats;
}

/**
 * Get a specific surprise beat by type and template index.
 */
export function getSurpriseBeat(
  type: SurpriseType,
  templateIndex: number = 0,
): SurpriseBeat {
  const templates = SURPRISE_TEMPLATES[type];
  return templates[templateIndex % templates.length];
}

/**
 * All available surprise types.
 */
export function getAllSurpriseTypes(): SurpriseType[] {
  return [...ALL_SURPRISE_TYPES];
}

/**
 * Validate that a set of surprise beats has sufficient variety.
 */
export function validateSurpriseBeats(beats: SurpriseBeat[]): {
  valid: boolean;
  issues: string[];
} {
  const issues: string[] = [];

  if (beats.length < 1) {
    issues.push("Tour has no surprise beats — needs at least 1");
  }

  const types = new Set(beats.map((b) => b.type));
  if (types.size < beats.length) {
    issues.push("Duplicate surprise types detected — each beat should be unique");
  }

  return { valid: issues.length === 0, issues };
}

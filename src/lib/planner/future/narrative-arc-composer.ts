/**
 * =============================================================================
 * AGENT D24: NARRATIVE ARC COMPOSER
 * =============================================================================
 *
 * Transforms a sequence of exhibit stops into a unified narrative journey.
 *
 * Four subsystems:
 *   1. ARC STRUCTURE ENGINE    — 5 arc templates, template selection, stop role assignment
 *   2. THEMATIC THREAD GEN     — Shared themes, bridges, tension curve
 *   3. EMOTIONAL JOURNEY PLAN  — Emotional register targets, valleys, closing resolution
 *   4. CONTINUITY TRACKER      — Callbacks, seed/payoff, journey summary
 *
 * HARD FAIL conditions:
 *   - Consecutive stops with no thematic or emotional connection
 *   - Climax positioned at stop 1 or last stop without buildup
 *
 * Designed to integrate with the existing TourEngine/Planner pipeline.
 * =============================================================================
 */

import type { ExhibitData, PlannedStop, TourTheme, NarrativePhase } from "../planner-types";

// =============================================================================
// TYPES
// =============================================================================

/**
 * The 5 arc templates available for tour composition.
 */
export type ArcTemplateName =
  | "classic"       // Rising action → climax → resolution
  | "discovery"     // Mystery → revelation
  | "chronological" // Time-travel through eras
  | "thematic"      // Concept weaving (parallel threads)
  | "personal";     // Visitor-mirrored growth

/**
 * Narrative role assigned to each stop within the arc.
 */
export type StopNarrativeRole =
  | "hook"        // First impression — grab attention, create curiosity
  | "buildup"     // Rising action — deepen understanding, add layers
  | "pivot"       // Turning point — shift perspective, challenge assumption
  | "climax"      // Peak — most impactful, emotionally resonant moment
  | "denouement"  // Wind down — reflect, connect, process
  | "coda";       // Final thought — tie themes, send off

/**
 * Phase distribution spec for an arc template.
 * Maps what % of stops should be each role.
 */
export interface ArcPhaseSpec {
  /** Role name */
  role: StopNarrativeRole;
  /** Minimum fraction of stops for this role (0-1) */
  minFraction: number;
  /** Maximum fraction of stops (0-1) */
  maxFraction: number;
  /** Position constraint */
  positionConstraint: "first" | "early" | "middle" | "late" | "last" | "any";
}

/**
 * Full arc template definition.
 */
export interface ArcTemplate {
  /** Template identifier */
  name: ArcTemplateName;
  /** Human-readable label */
  label: string;
  /** When to use this template */
  description: string;
  /** Phase distribution */
  phases: ArcPhaseSpec[];
  /** Keywords in exhibit data that favor this template */
  affinityKeywords: string[];
  /** Visitor profile traits that favor this template */
  visitorAffinities: {
    audienceTypes: string[];
    vibes: string[];
    interests: string[];
  };
  /** Tension curve shape: values 0-10 for each quartile of the tour */
  tensionCurve: [number, number, number, number];
}

/**
 * Emotional register for a stop (granular beyond tone).
 */
export interface EmotionalRegister {
  /** Primary emotion */
  primary: EmotionalTarget;
  /** Intensity 1-10 */
  intensity: number;
  /** Whether this is a "valley" (cognitive rest) */
  isValley: boolean;
  /** Whether this is a peak moment */
  isPeak: boolean;
}

export type EmotionalTarget =
  | "wonder"
  | "curiosity"
  | "tension"
  | "intimacy"
  | "awe"
  | "discomfort"
  | "humor"
  | "melancholy"
  | "empowerment"
  | "peace"
  | "revelation"
  | "gratitude";

/**
 * A thematic bridge connecting two consecutive stops.
 */
export interface ThematicBridge {
  /** The theme that bridges these stops */
  theme: string;
  /** Transition phrase from stop A to stop B */
  bridgePhrase: string;
  /** Strength of connection 0-1 */
  connectionStrength: number;
  /** What kind of connection */
  connectionType: "continuation" | "contrast" | "evolution" | "callback" | "question";
}

/**
 * A seed planted in an early stop for later payoff.
 */
export interface NarrativeSeed {
  /** ID for tracking */
  id: string;
  /** Stop where the seed is planted */
  plantedAtStop: number;
  /** Stop where the seed pays off */
  paysOffAtStop: number;
  /** The seed phrase planted in narration */
  seedPhrase: string;
  /** The payoff phrase */
  payoffPhrase: string;
  /** What this seed is about */
  theme: string;
}

/**
 * A callback reference to an earlier stop.
 */
export interface NarrativeCallback {
  /** Which stop references back */
  fromStop: number;
  /** Which earlier stop is being referenced */
  toStop: number;
  /** The callback phrase */
  phrase: string;
  /** How natural this feels (0-1) */
  naturalness: number;
}

/**
 * Tension point on the narrative tension curve.
 */
export interface TensionPoint {
  /** Stop index (0-based) */
  stopIndex: number;
  /** Tension level 0-10 */
  level: number;
  /** What creates the tension */
  source: string;
  /** Direction of tension change from previous */
  direction: "rising" | "falling" | "plateau" | "spike" | "dip";
}

/**
 * The complete narrative arc composition for a tour.
 */
export interface NarrativeArcComposition {
  /** Which arc template was selected */
  arcTemplate: ArcTemplateName;
  /** Why this template was chosen */
  templateRationale: string;
  /** Narrative role assigned to each stop */
  stopRoles: StopRoleAssignment[];
  /** Thematic threads extracted */
  thematicThreads: string[];
  /** Bridges between consecutive stops */
  bridges: ThematicBridge[];
  /** Emotional journey plan per stop */
  emotionalJourney: EmotionalRegister[];
  /** Tension curve across the tour */
  tensionCurve: TensionPoint[];
  /** Seeds planted for later payoff */
  seeds: NarrativeSeed[];
  /** Callbacks to earlier stops */
  callbacks: NarrativeCallback[];
  /** Journey summary that ties the full tour */
  journeySummary: string;
  /** Validation result */
  validation: ArcValidationResult;
}

/**
 * Role assignment for a single stop.
 */
export interface StopRoleAssignment {
  /** Stop index (0-based) */
  stopIndex: number;
  /** Exhibit title */
  exhibitTitle: string;
  /** Assigned narrative role */
  role: StopNarrativeRole;
  /** Why this role was assigned */
  rationale: string;
  /** Emotional register for this stop */
  emotionalRegister: EmotionalRegister;
  /** Thematic connection to next stop (null for last) */
  bridgeToNext: ThematicBridge | null;
}

/**
 * Validation result for the arc composition.
 */
export interface ArcValidationResult {
  /** Overall pass/fail */
  valid: boolean;
  /** Hard-fail errors */
  errors: ArcError[];
  /** Advisory warnings */
  warnings: ArcWarning[];
  /** Quality score 0-100 */
  score: number;
}

export interface ArcError {
  code: string;
  message: string;
  stopIndex?: number;
}

export interface ArcWarning {
  code: string;
  message: string;
  stopIndex?: number;
  suggestion?: string;
}

// =============================================================================
// 1. ARC STRUCTURE ENGINE — Templates + Selection + Role Assignment
// =============================================================================

/**
 * The 5 arc templates.
 *
 * Classic:        hook → buildup → buildup → climax → denouement → coda
 * Discovery:      hook(mystery) → buildup(clues) → pivot(revelation) → climax → coda
 * Chronological:  hook(earliest) → buildup(era progression) → climax(peak era) → coda
 * Thematic:       hook → buildup(thread A) → pivot(thread B) → climax(convergence) → coda
 * Personal:       hook(mirror) → buildup(challenge) → pivot(growth) → climax(insight) → coda
 */
export const ARC_TEMPLATES: Record<ArcTemplateName, ArcTemplate> = {
  classic: {
    name: "classic",
    label: "Classic Narrative Arc",
    description: "Traditional rising action → climax → resolution. Works for most tours.",
    phases: [
      { role: "hook", minFraction: 0.08, maxFraction: 0.15, positionConstraint: "first" },
      { role: "buildup", minFraction: 0.25, maxFraction: 0.45, positionConstraint: "early" },
      { role: "pivot", minFraction: 0.08, maxFraction: 0.15, positionConstraint: "middle" },
      { role: "climax", minFraction: 0.08, maxFraction: 0.15, positionConstraint: "middle" },
      { role: "denouement", minFraction: 0.15, maxFraction: 0.30, positionConstraint: "late" },
      { role: "coda", minFraction: 0.08, maxFraction: 0.15, positionConstraint: "last" },
    ],
    affinityKeywords: ["masterpiece", "famous", "highlight", "essential", "must-see"],
    visitorAffinities: {
      audienceTypes: ["casual", "family", "student"],
      vibes: ["highlights", "chill"],
      interests: [],
    },
    tensionCurve: [3, 6, 9, 5],
  },

  discovery: {
    name: "discovery",
    label: "Discovery Arc",
    description: "Mystery → clues → revelation. Best when exhibits hold surprising connections.",
    phases: [
      { role: "hook", minFraction: 0.08, maxFraction: 0.15, positionConstraint: "first" },
      { role: "buildup", minFraction: 0.30, maxFraction: 0.50, positionConstraint: "early" },
      { role: "pivot", minFraction: 0.10, maxFraction: 0.20, positionConstraint: "middle" },
      { role: "climax", minFraction: 0.10, maxFraction: 0.15, positionConstraint: "middle" },
      { role: "denouement", minFraction: 0.10, maxFraction: 0.20, positionConstraint: "late" },
      { role: "coda", minFraction: 0.08, maxFraction: 0.12, positionConstraint: "last" },
    ],
    affinityKeywords: ["mystery", "hidden", "secret", "unknown", "debate", "question", "puzzle", "lost", "discovered"],
    visitorAffinities: {
      audienceTypes: ["enthusiast", "expert"],
      vibes: ["deep"],
      interests: ["mystery", "symbolism", "controversy"],
    },
    tensionCurve: [5, 7, 10, 4],
  },

  chronological: {
    name: "chronological",
    label: "Time-Travel Arc",
    description: "Journey through eras. Best for museums with wide historical range.",
    phases: [
      { role: "hook", minFraction: 0.08, maxFraction: 0.15, positionConstraint: "first" },
      { role: "buildup", minFraction: 0.35, maxFraction: 0.55, positionConstraint: "early" },
      { role: "pivot", minFraction: 0.08, maxFraction: 0.15, positionConstraint: "middle" },
      { role: "climax", minFraction: 0.08, maxFraction: 0.15, positionConstraint: "middle" },
      { role: "denouement", minFraction: 0.10, maxFraction: 0.20, positionConstraint: "late" },
      { role: "coda", minFraction: 0.08, maxFraction: 0.12, positionConstraint: "last" },
    ],
    affinityKeywords: ["ancient", "medieval", "renaissance", "modern", "contemporary", "century", "era", "period", "dynasty"],
    visitorAffinities: {
      audienceTypes: ["student", "enthusiast"],
      vibes: ["highlights", "deep"],
      interests: ["historical_context"],
    },
    tensionCurve: [2, 5, 8, 6],
  },

  thematic: {
    name: "thematic",
    label: "Thematic Weaving Arc",
    description: "Multiple concept threads converge. Best when exhibits share deep thematic links.",
    phases: [
      { role: "hook", minFraction: 0.08, maxFraction: 0.15, positionConstraint: "first" },
      { role: "buildup", minFraction: 0.25, maxFraction: 0.40, positionConstraint: "early" },
      { role: "pivot", minFraction: 0.15, maxFraction: 0.25, positionConstraint: "middle" },
      { role: "climax", minFraction: 0.08, maxFraction: 0.15, positionConstraint: "middle" },
      { role: "denouement", minFraction: 0.10, maxFraction: 0.20, positionConstraint: "late" },
      { role: "coda", minFraction: 0.08, maxFraction: 0.15, positionConstraint: "last" },
    ],
    affinityKeywords: ["symbol", "metaphor", "meaning", "philosophy", "concept", "theme", "parallel", "connection"],
    visitorAffinities: {
      audienceTypes: ["enthusiast", "expert"],
      vibes: ["deep"],
      interests: ["symbolism", "philosophical", "comparison"],
    },
    tensionCurve: [4, 7, 8, 6],
  },

  personal: {
    name: "personal",
    label: "Personal Growth Arc",
    description: "Visitor-mirrored journey of challenge → growth → insight. Deeply engaging.",
    phases: [
      { role: "hook", minFraction: 0.08, maxFraction: 0.15, positionConstraint: "first" },
      { role: "buildup", minFraction: 0.20, maxFraction: 0.35, positionConstraint: "early" },
      { role: "pivot", minFraction: 0.15, maxFraction: 0.25, positionConstraint: "middle" },
      { role: "climax", minFraction: 0.10, maxFraction: 0.20, positionConstraint: "middle" },
      { role: "denouement", minFraction: 0.10, maxFraction: 0.20, positionConstraint: "late" },
      { role: "coda", minFraction: 0.08, maxFraction: 0.15, positionConstraint: "last" },
    ],
    affinityKeywords: ["identity", "self", "journey", "growth", "transformation", "personal", "emotion", "human", "life"],
    visitorAffinities: {
      audienceTypes: ["casual", "family"],
      vibes: ["chill"],
      interests: ["personal_stories", "biography", "contemporary_relevance"],
    },
    tensionCurve: [3, 5, 8, 7],
  },
};

/**
 * Minimal exhibit data needed for arc composition.
 */
export interface ExhibitStub {
  id: string;
  title: string;
  artist?: string;
  date?: string;
  period?: string;
  description?: string;
  department?: string;
  culture?: string;
  keywords?: string[];
  significance?: string;
}

/**
 * Visitor profile subset needed for arc selection.
 */
export interface VisitorProfile {
  audienceType: string;
  vibe: string;
  interests: string[];
  isFirstVisit: boolean;
  socialMode?: string;
}

/**
 * Score each arc template against the exhibits + visitor profile.
 * Returns sorted list (highest score first).
 */
export function scoreArcTemplates(
  exhibits: ExhibitStub[],
  visitor: VisitorProfile,
  theme: { id: string; keywords?: string[] },
): { template: ArcTemplateName; score: number; rationale: string }[] {
  const allText = exhibits
    .map(e => [e.title, e.description, e.significance, e.period, e.culture, ...(e.keywords || [])].filter(Boolean).join(" "))
    .join(" ")
    .toLowerCase();

  const results: { template: ArcTemplateName; score: number; rationale: string }[] = [];

  for (const [name, tpl] of Object.entries(ARC_TEMPLATES)) {
    let score = 0;
    const reasons: string[] = [];

    // 1. Keyword affinity (0-40 points)
    let keywordHits = 0;
    for (const kw of tpl.affinityKeywords) {
      const regex = new RegExp(`\\b${escapeRegex(kw)}\\b`, "gi");
      const matches = allText.match(regex);
      if (matches) keywordHits += matches.length;
    }
    const keywordScore = Math.min(40, keywordHits * 3);
    score += keywordScore;
    if (keywordHits > 0) reasons.push(`${keywordHits} keyword matches (+${keywordScore})`);

    // 2. Visitor affinity (0-30 points)
    let visitorScore = 0;
    if (tpl.visitorAffinities.audienceTypes.includes(visitor.audienceType)) {
      visitorScore += 15;
      reasons.push(`Audience "${visitor.audienceType}" matches (+15)`);
    }
    if (tpl.visitorAffinities.vibes.includes(visitor.vibe)) {
      visitorScore += 10;
      reasons.push(`Vibe "${visitor.vibe}" matches (+10)`);
    }
    const interestOverlap = visitor.interests.filter(i =>
      tpl.visitorAffinities.interests.includes(i)
    ).length;
    if (interestOverlap > 0) {
      const pts = Math.min(5, interestOverlap * 2);
      visitorScore += pts;
      reasons.push(`${interestOverlap} interest overlaps (+${pts})`);
    }
    score += visitorScore;

    // 3. Chronological bonus — if exhibits span > 300 years, boost chronological
    if (name === "chronological") {
      const years = exhibits
        .map(e => extractYear(e.date || e.period || ""))
        .filter(y => y !== null) as number[];
      if (years.length >= 3) {
        const span = Math.max(...years) - Math.min(...years);
        if (span > 300) {
          const bonus = Math.min(20, Math.floor(span / 50));
          score += bonus;
          reasons.push(`${span}-year span bonus (+${bonus})`);
        }
      }
    }

    // 4. Discovery bonus — if many exhibits have "unknown" or "mystery" keywords
    if (name === "discovery") {
      const mysteryCount = exhibits.filter(e =>
        /unknown|mystery|disputed|debated|lost|secret/i.test(
          [e.description, e.significance].filter(Boolean).join(" ")
        )
      ).length;
      if (mysteryCount >= 2) {
        const bonus = Math.min(15, mysteryCount * 5);
        score += bonus;
        reasons.push(`${mysteryCount} mysterious exhibits (+${bonus})`);
      }
    }

    // 5. First-visit bonus for classic/personal (simpler arcs)
    if (visitor.isFirstVisit && (name === "classic" || name === "personal")) {
      score += 10;
      reasons.push("First-visit affinity (+10)");
    }

    results.push({
      template: name as ArcTemplateName,
      score,
      rationale: reasons.join("; ") || "Default score",
    });
  }

  return results.sort((a, b) => b.score - a.score);
}

/**
 * Select the best arc template.
 */
export function selectArcTemplate(
  exhibits: ExhibitStub[],
  visitor: VisitorProfile,
  theme: { id: string; keywords?: string[] },
): { template: ArcTemplate; rationale: string } {
  const scores = scoreArcTemplates(exhibits, visitor, theme);
  const best = scores[0];
  const template = ARC_TEMPLATES[best.template];
  return {
    template,
    rationale: `Selected "${template.label}" (score: ${best.score}). ${best.rationale}`,
  };
}

/**
 * Assign narrative roles to stops based on the selected arc template.
 */
export function assignStopRoles(
  exhibits: ExhibitStub[],
  template: ArcTemplate,
): { role: StopNarrativeRole; rationale: string }[] {
  const total = exhibits.length;
  if (total < 3) {
    // Minimum viable arc
    return exhibits.map((_, i) => {
      if (i === 0) return { role: "hook" as StopNarrativeRole, rationale: "First stop = hook" };
      if (i === total - 1) return { role: "coda" as StopNarrativeRole, rationale: "Last stop = coda" };
      return { role: "climax" as StopNarrativeRole, rationale: "Single middle stop = climax" };
    });
  }

  // Special case for 3-4 stops: simple fixed structure
  if (total <= 4) {
    return exhibits.map((_, i) => {
      if (i === 0) return { role: "hook" as StopNarrativeRole, rationale: "First stop = hook (small tour)" };
      if (i === total - 1) return { role: "coda" as StopNarrativeRole, rationale: "Last stop = coda (small tour)" };
      // For 3 stops: middle = climax; For 4 stops: index 1 = buildup, index 2 = climax
      if (total === 3) return { role: "climax" as StopNarrativeRole, rationale: "Middle stop in 3-stop tour = climax" };
      if (i === 1) return { role: "buildup" as StopNarrativeRole, rationale: "Position 2 in 4-stop tour = buildup" };
      return { role: "climax" as StopNarrativeRole, rationale: "Position 3 in 4-stop tour = climax" };
    });
  }

  const assignments: { role: StopNarrativeRole; rationale: string }[] = new Array(total);

  // Fixed positions: first = hook, last = coda
  assignments[0] = { role: "hook", rationale: "Position 1 is always the hook (arc entry point)" };
  assignments[total - 1] = { role: "coda", rationale: "Final position is always the coda (arc resolution)" };

  // Determine climax position — should be in the 55-75% range (never first, never last)
  const climaxIdeal = Math.floor(total * 0.65);
  const climaxIndex = Math.max(2, Math.min(total - 2, climaxIdeal));
  assignments[climaxIndex] = {
    role: "climax",
    rationale: `Position ${climaxIndex + 1}/${total} (${Math.round((climaxIndex / total) * 100)}%) = climax zone`,
  };

  // Pivot — just before climax (the perspective shift)
  const pivotIndex = Math.max(1, climaxIndex - 1);
  if (!assignments[pivotIndex]) {
    assignments[pivotIndex] = {
      role: "pivot",
      rationale: `Position ${pivotIndex + 1} precedes climax — perspective shift`,
    };
  }

  // Denouement — just after climax
  const denouementStart = climaxIndex + 1;
  for (let i = denouementStart; i < total - 1; i++) {
    if (!assignments[i]) {
      assignments[i] = {
        role: "denouement",
        rationale: `Position ${i + 1} follows climax — winding down, connecting themes`,
      };
    }
  }

  // Fill remaining early positions as buildup
  for (let i = 1; i < total; i++) {
    if (!assignments[i]) {
      assignments[i] = {
        role: "buildup",
        rationale: `Position ${i + 1} in rising action — deepening engagement`,
      };
    }
  }

  return assignments;
}

// =============================================================================
// 2. THEMATIC THREAD GENERATOR
// =============================================================================

/**
 * Shared theme keywords for thread extraction.
 */
const THEME_KEYWORD_CLUSTERS: Record<string, string[]> = {
  "power": ["king", "queen", "emperor", "ruler", "authority", "throne", "crown", "empire", "conquest", "dynasty", "power", "reign"],
  "mortality": ["death", "decay", "mortal", "afterlife", "tomb", "funeral", "skull", "vanitas", "memento", "grave", "ephemeral"],
  "faith": ["sacred", "divine", "prayer", "temple", "church", "god", "spiritual", "devotion", "ritual", "worship", "holy"],
  "identity": ["self", "portrait", "identity", "face", "mask", "persona", "individual", "gender", "race", "body"],
  "nature": ["landscape", "garden", "flower", "animal", "tree", "water", "sky", "mountain", "season", "natural"],
  "love": ["love", "romance", "passion", "desire", "embrace", "couple", "marriage", "heart", "intimate"],
  "conflict": ["war", "battle", "conflict", "struggle", "revolution", "protest", "resistance", "fight", "opposition"],
  "beauty": ["beauty", "ideal", "perfection", "harmony", "elegance", "form", "proportion", "aesthetic", "grace"],
  "innovation": ["technique", "experiment", "breakthrough", "pioneer", "modern", "radical", "avant-garde", "revolutionary"],
  "everyday": ["domestic", "daily", "home", "family", "food", "market", "street", "ordinary", "genre", "work"],
  "time": ["ancient", "medieval", "century", "historical", "era", "period", "age", "modern", "contemporary", "eternal"],
  "mystery": ["unknown", "lost", "secret", "hidden", "puzzle", "enigma", "mystery", "undeciphered", "disputed"],
};

/**
 * Extract shared themes across a set of exhibits.
 * Returns themes sorted by coverage (most exhibits → fewest).
 */
export function extractSharedThemes(
  exhibits: ExhibitStub[],
): { theme: string; exhibitIndices: number[]; strength: number }[] {
  const results: { theme: string; exhibitIndices: number[]; strength: number }[] = [];

  for (const [theme, keywords] of Object.entries(THEME_KEYWORD_CLUSTERS)) {
    const matching: number[] = [];
    let totalHits = 0;

    exhibits.forEach((exhibit, index) => {
      const text = [
        exhibit.title, exhibit.description, exhibit.significance,
        exhibit.culture, exhibit.department, ...(exhibit.keywords || []),
      ].filter(Boolean).join(" ").toLowerCase();

      let hits = 0;
      for (const kw of keywords) {
        if (text.includes(kw)) hits++;
      }
      if (hits > 0) {
        matching.push(index);
        totalHits += hits;
      }
    });

    if (matching.length >= 2) {
      // Strength = coverage × density
      const coverage = matching.length / exhibits.length;
      const density = totalHits / (keywords.length * exhibits.length);
      results.push({
        theme,
        exhibitIndices: matching,
        strength: coverage * 0.7 + density * 0.3,
      });
    }
  }

  return results.sort((a, b) => b.strength - a.strength);
}

/**
 * Generate a thematic bridge phrase between two consecutive stops.
 */
export function generateThematicBridge(
  fromExhibit: ExhibitStub,
  toExhibit: ExhibitStub,
  sharedThemes: string[],
  connectionType: ThematicBridge["connectionType"],
): ThematicBridge {
  const BRIDGE_TEMPLATES: Record<ThematicBridge["connectionType"], string[]> = {
    continuation: [
      `That same thread of {theme} continues here, but from a different angle...`,
      `Staying with this idea of {theme}, look at how {toTitle} takes it further...`,
      `We're not done with {theme} yet. {toTitle} has something to add...`,
    ],
    contrast: [
      `Now here's where it gets interesting. If {fromTitle} said one thing about {theme}, {toTitle} says the opposite...`,
      `Let's flip the script. Where {fromTitle} embraced {theme}, what you're about to see challenges it entirely...`,
      `Same theme — {theme} — but a completely different take. Come with me...`,
    ],
    evolution: [
      `Watch how {theme} evolves. From what we just saw to this... something has shifted...`,
      `Time moved forward, and so did how artists thought about {theme}. This is the proof...`,
      `{fromTitle} planted the seed. {toTitle} is what grew from it...`,
    ],
    callback: [
      `Remember what I said about {theme} back at {fromTitle}? Here's where it pays off...`,
      `This is the moment I've been waiting to show you. That thread of {theme} from earlier? It leads here...`,
      `Come back to that thought we had at {fromTitle}. {toTitle} answers the question we didn't know we were asking...`,
    ],
    question: [
      `{fromTitle} raised a question about {theme}. Let's see if {toTitle} has any answers...`,
      `I left something hanging back there. {theme} — we're not done exploring it...`,
      `Before we answer the question from {fromTitle}, take a look at this...`,
    ],
  };

  const theme = sharedThemes[0] || "this idea";
  const templates = BRIDGE_TEMPLATES[connectionType];
  const template = templates[Math.floor(Math.random() * templates.length)];

  const phrase = template
    .replace(/\{theme\}/g, theme)
    .replace(/\{fromTitle\}/g, fromExhibit.title)
    .replace(/\{toTitle\}/g, toExhibit.title);

  return {
    theme,
    bridgePhrase: phrase,
    connectionStrength: sharedThemes.length > 0 ? Math.min(1, sharedThemes.length * 0.3) : 0.1,
    connectionType,
  };
}

/**
 * Build the narrative tension curve for the tour.
 * The curve must rise and fall deliberately — never flat for > 2 consecutive stops.
 */
export function buildTensionCurve(
  stopCount: number,
  template: ArcTemplate,
  roles: StopNarrativeRole[],
): TensionPoint[] {
  const [q1, q2, q3, q4] = template.tensionCurve;
  const points: TensionPoint[] = [];

  for (let i = 0; i < stopCount; i++) {
    const progress = i / (stopCount - 1);
    const role = roles[i];

    // Base tension from curve interpolation
    let baseTension: number;
    if (progress < 0.25) {
      baseTension = q1 + (q2 - q1) * (progress / 0.25);
    } else if (progress < 0.5) {
      baseTension = q2 + (q3 - q2) * ((progress - 0.25) / 0.25);
    } else if (progress < 0.75) {
      baseTension = q3 + (q4 - q3) * ((progress - 0.5) / 0.25);
    } else {
      baseTension = q4 + (q4 * 0.3 - q4) * ((progress - 0.75) / 0.25);
    }

    // Role-based adjustments
    const roleAdjustments: Record<StopNarrativeRole, number> = {
      hook: -1,
      buildup: 0,
      pivot: 2,
      climax: 3,
      denouement: -2,
      coda: -3,
    };
    baseTension += roleAdjustments[role] || 0;

    // Clamp
    const level = Math.max(1, Math.min(10, Math.round(baseTension)));

    // Direction
    let direction: TensionPoint["direction"];
    if (i === 0) {
      direction = "rising";
    } else {
      const prev = points[i - 1].level;
      if (level > prev + 1) direction = "spike";
      else if (level > prev) direction = "rising";
      else if (level < prev - 1) direction = "dip";
      else if (level < prev) direction = "falling";
      else direction = "plateau";
    }

    // Break plateaus longer than 2 stops
    if (i >= 2 && direction === "plateau" && points[i - 1].direction === "plateau") {
      // Force a small dip or rise
      const adjusted = level + (Math.random() > 0.5 ? 1 : -1);
      points.push({
        stopIndex: i,
        level: Math.max(1, Math.min(10, adjusted)),
        source: `${role} (anti-plateau adjustment)`,
        direction: adjusted > level ? "rising" : "falling",
      });
      continue;
    }

    points.push({
      stopIndex: i,
      level,
      source: role,
      direction,
    });
  }

  return points;
}

// =============================================================================
// 3. EMOTIONAL JOURNEY PLANNER
// =============================================================================

/**
 * Emotion-to-intensity mapping.
 */
const EMOTION_INTENSITY: Record<EmotionalTarget, number> = {
  peace: 2,
  humor: 3,
  curiosity: 4,
  gratitude: 4,
  intimacy: 5,
  wonder: 6,
  melancholy: 6,
  empowerment: 7,
  tension: 7,
  discomfort: 7,
  awe: 8,
  revelation: 9,
};

/**
 * Role → recommended primary emotions.
 */
const ROLE_EMOTIONS: Record<StopNarrativeRole, EmotionalTarget[]> = {
  hook: ["curiosity", "wonder", "humor"],
  buildup: ["curiosity", "tension", "intimacy", "wonder"],
  pivot: ["tension", "discomfort", "revelation"],
  climax: ["awe", "revelation", "empowerment"],
  denouement: ["melancholy", "gratitude", "peace", "intimacy"],
  coda: ["gratitude", "peace", "wonder"],
};

/**
 * Plan the emotional journey across all stops.
 *
 * Rules:
 * - No two consecutive stops should share the same primary emotion
 * - At least one "valley" (low intensity) must precede the climax
 * - The closing stop must resolve (not peak)
 * - Intensity must NOT be monotonically increasing or decreasing
 */
export function planEmotionalJourney(
  roles: StopNarrativeRole[],
  tensionCurve: TensionPoint[],
): EmotionalRegister[] {
  const journey: EmotionalRegister[] = [];
  const total = roles.length;

  // Find climax index
  const climaxIndex = roles.indexOf("climax");

  for (let i = 0; i < total; i++) {
    const role = roles[i];
    const tension = tensionCurve[i]?.level ?? 5;
    const candidates = ROLE_EMOTIONS[role] || ["curiosity"];

    // Avoid repeating previous emotion
    const prevEmotion = i > 0 ? journey[i - 1].primary : null;
    const filtered = candidates.filter(c => c !== prevEmotion);
    const pool = filtered.length > 0 ? filtered : candidates;

    // Select emotion closest to tension level
    let bestEmotion = pool[0];
    let bestDelta = Infinity;
    for (const emotion of pool) {
      const delta = Math.abs(EMOTION_INTENSITY[emotion] - tension);
      if (delta < bestDelta) {
        bestDelta = delta;
        bestEmotion = emotion;
      }
    }

    const intensity = EMOTION_INTENSITY[bestEmotion];

    // Valley detection: any stop with intensity ≤ 4 before climax
    const isValley = intensity <= 4 && i < climaxIndex;

    // Peak detection
    const isPeak = role === "climax" || intensity >= 8;

    journey.push({
      primary: bestEmotion,
      intensity,
      isValley,
      isPeak,
    });
  }

  // Enforce: at least one valley before climax
  if (climaxIndex > 1) {
    const hasValley = journey.slice(0, climaxIndex).some(j => j.isValley);
    if (!hasValley) {
      // Force a valley 2 stops before climax
      const valleyIdx = Math.max(1, climaxIndex - 2);
      journey[valleyIdx] = {
        primary: "peace",
        intensity: 2,
        isValley: true,
        isPeak: false,
      };
    }
  }

  // Enforce: closing must not be a peak
  const lastIdx = total - 1;
  if (journey[lastIdx].isPeak) {
    journey[lastIdx] = {
      primary: "gratitude",
      intensity: 4,
      isValley: false,
      isPeak: false,
    };
  }

  return journey;
}

// =============================================================================
// 4. CONTINUITY TRACKER — Callbacks, Seeds, Journey Summary
// =============================================================================

/**
 * Plant narrative seeds in early stops that pay off later.
 */
export function plantNarrativeSeeds(
  exhibits: ExhibitStub[],
  roles: StopNarrativeRole[],
  sharedThemes: { theme: string; exhibitIndices: number[] }[],
): NarrativeSeed[] {
  const seeds: NarrativeSeed[] = [];
  let seedId = 0;

  for (const themeGroup of sharedThemes.slice(0, 3)) {
    const indices = themeGroup.exhibitIndices.sort((a, b) => a - b);
    if (indices.length < 2) continue;

    const plantIndex = indices[0];
    // Payoff at the last occurrence of this theme
    const payoffIndex = indices[indices.length - 1];

    // Only plant if there's meaningful distance
    if (payoffIndex - plantIndex < 2) continue;

    const SEED_TEMPLATES = [
      {
        seed: `Keep this in mind — the idea of {theme} is going to come back in a way you won't expect.`,
        payoff: `Remember when I mentioned {theme} at {plantTitle}? This is what I was building to...`,
      },
      {
        seed: `There's something about {theme} here that connects to something else we'll see later. Hold that thought.`,
        payoff: `Here's the payoff. That thread of {theme} from {plantTitle}? It leads right here.`,
      },
      {
        seed: `I'm planting a seed here about {theme}. It'll make sense in a few stops.`,
        payoff: `And there it is. The {theme} seed from {plantTitle} just bloomed.`,
      },
    ];

    const tpl = SEED_TEMPLATES[seedId % SEED_TEMPLATES.length];
    seeds.push({
      id: `seed-${seedId++}`,
      plantedAtStop: plantIndex,
      paysOffAtStop: payoffIndex,
      seedPhrase: tpl.seed
        .replace(/\{theme\}/g, themeGroup.theme)
        .replace(/\{plantTitle\}/g, exhibits[plantIndex].title),
      payoffPhrase: tpl.payoff
        .replace(/\{theme\}/g, themeGroup.theme)
        .replace(/\{plantTitle\}/g, exhibits[plantIndex].title),
      theme: themeGroup.theme,
    });
  }

  return seeds;
}

/**
 * Generate callback references from later stops to earlier ones.
 */
export function generateCallbacks(
  exhibits: ExhibitStub[],
  roles: StopNarrativeRole[],
  bridges: ThematicBridge[],
): NarrativeCallback[] {
  const callbacks: NarrativeCallback[] = [];

  const CALLBACK_TEMPLATES = [
    `Remember what we saw at {earlierTitle}? There's a direct line from there to here.`,
    `Think back to {earlierTitle}. The same question is being asked here, centuries later.`,
    `We've come full circle from {earlierTitle}. Same human impulse, different expression.`,
    `This is the answer to what {earlierTitle} was asking.`,
    `Stand here and think about {earlierTitle}. Something shifted between then and now.`,
  ];

  // Generate callbacks for denouement/coda stops
  for (let i = 0; i < exhibits.length; i++) {
    const role = roles[i];
    if (role !== "denouement" && role !== "coda" && role !== "climax") continue;

    // Find the best earlier stop to reference
    const bestEarlier = findBestCallbackTarget(i, exhibits, bridges);
    if (bestEarlier === null) continue;

    const template = CALLBACK_TEMPLATES[callbacks.length % CALLBACK_TEMPLATES.length];
    callbacks.push({
      fromStop: i,
      toStop: bestEarlier,
      phrase: template.replace(/\{earlierTitle\}/g, exhibits[bestEarlier].title),
      naturalness: 0.7 + Math.random() * 0.3,
    });
  }

  return callbacks;
}

/**
 * Find the best earlier stop to callback to.
 */
function findBestCallbackTarget(
  currentIndex: number,
  exhibits: ExhibitStub[],
  bridges: ThematicBridge[],
): number | null {
  if (currentIndex < 2) return null;

  // Prefer stops with strong bridge connections
  let bestIndex = -1;
  let bestScore = 0;

  for (let j = 0; j < currentIndex - 1; j++) {
    let score = 0;

    // Check if there's a thematic bridge connection
    if (bridges[j] && bridges[j].connectionStrength > 0.3) {
      score += bridges[j].connectionStrength * 5;
    }

    // Prefer earlier stops (more dramatic callback)
    score += (currentIndex - j) * 0.5;

    // Prefer hook/buildup stops (more memorable)
    if (j === 0) score += 2;

    if (score > bestScore) {
      bestScore = score;
      bestIndex = j;
    }
  }

  return bestIndex >= 0 ? bestIndex : null;
}

/**
 * Generate a narrative journey summary that ties the full tour together.
 */
export function generateJourneySummary(
  exhibits: ExhibitStub[],
  roles: StopNarrativeRole[],
  thematicThreads: string[],
  arcTemplate: ArcTemplateName,
): string {
  const firstTitle = exhibits[0]?.title || "the beginning";
  const climaxIndex = roles.indexOf("climax");
  const climaxTitle = climaxIndex >= 0 ? exhibits[climaxIndex]?.title || "the peak" : "the peak";
  const lastTitle = exhibits[exhibits.length - 1]?.title || "the end";
  const primaryThread = thematicThreads[0] || "human expression";

  const SUMMARY_TEMPLATES: Record<ArcTemplateName, string[]> = {
    classic: [
      `We started at ${firstTitle}, where ${primaryThread} first caught our eye. Step by step, the story deepened — until ${climaxTitle} stopped us in our tracks. And by the time we reached ${lastTitle}, we weren't just looking at art anymore. We were seeing ourselves.`,
      `From the quiet curiosity of ${firstTitle} to the crescendo at ${climaxTitle}, this tour traced a single thread: ${primaryThread}. ${lastTitle} didn't end the conversation — it opened it wider.`,
    ],
    discovery: [
      `There was a mystery hiding in plain sight. ${firstTitle} gave us the first clue. ${climaxTitle} blew it open. And ${lastTitle}? That's where we realized the question was bigger than any answer.`,
      `What we uncovered today started as a hunch at ${firstTitle}. The trail led through surprising places, and ${climaxTitle} was the revelation. But the real discovery? It was about ${primaryThread} all along.`,
    ],
    chronological: [
      `We traveled through time today. From the ancient world of ${firstTitle} to the urgency of ${lastTitle}, one thing remained constant: ${primaryThread}. The centuries changed everything — and nothing.`,
      `Centuries separated ${firstTitle} from ${lastTitle}, but ${primaryThread} bridged them all. ${climaxTitle} was the turning point — the moment when everything we'd seen before suddenly made sense.`,
    ],
    thematic: [
      `We wove together threads of ${primaryThread} today. ${firstTitle} introduced the first strand. ${climaxTitle} pulled them all tight. And ${lastTitle} showed us the tapestry we'd been making all along.`,
      `This wasn't a chronological journey — it was a conversation. ${firstTitle} started it, ${climaxTitle} deepened it, and ${lastTitle} invited you to keep talking. The theme of ${primaryThread} runs through all of it.`,
    ],
    personal: [
      `This tour was a mirror. ${firstTitle} showed us where we start. ${climaxTitle} challenged who we think we are. And ${lastTitle} — that's where we chose what to carry forward. ${primaryThread} was our guide.`,
      `The journey from ${firstTitle} to ${lastTitle} wasn't just through galleries — it was inward. ${primaryThread} asked us to look closer, and ${climaxTitle} was the moment we finally did.`,
    ],
  };

  const pool = SUMMARY_TEMPLATES[arcTemplate] || SUMMARY_TEMPLATES.classic;
  return pool[Math.floor(Math.random() * pool.length)];
}

// =============================================================================
// 5. HARD-FAIL VALIDATORS
// =============================================================================

/**
 * Validate the full arc composition against hard-fail conditions.
 */
export function validateArcComposition(
  composition: NarrativeArcComposition,
): ArcValidationResult {
  const errors: ArcError[] = [];
  const warnings: ArcWarning[] = [];
  let score = 100;

  const roles = composition.stopRoles.map(s => s.role);
  const total = roles.length;

  // ── HARD FAIL: Climax at position 1 ──
  if (roles[0] === "climax") {
    errors.push({
      code: "CLIMAX_AT_START",
      message: "Climax cannot be the first stop — no buildup precedes it.",
      stopIndex: 0,
    });
    score -= 40;
  }

  // ── HARD FAIL: Climax at last position without buildup ──
  if (roles[total - 1] === "climax") {
    const hasBuildup = roles.slice(0, total - 1).some(r => r === "buildup" || r === "pivot");
    if (!hasBuildup) {
      errors.push({
        code: "CLIMAX_AT_END_NO_BUILDUP",
        message: "Climax at last stop with no buildup — no resolution follows.",
        stopIndex: total - 1,
      });
      score -= 40;
    }
  }

  // ── HARD FAIL: Consecutive stops with no connection ──
  for (let i = 0; i < composition.bridges.length; i++) {
    const bridge = composition.bridges[i];
    if (bridge.connectionStrength < 0.05) {
      errors.push({
        code: "DISCONNECTED_STOPS",
        message: `Stops ${i + 1} and ${i + 2} have no thematic or emotional connection (strength: ${bridge.connectionStrength.toFixed(2)}).`,
        stopIndex: i,
      });
      score -= 25;
    }
  }

  // Also check emotional connection for consecutive stops
  for (let i = 0; i < composition.emotionalJourney.length - 1; i++) {
    const current = composition.emotionalJourney[i];
    const next = composition.emotionalJourney[i + 1];
    const bridge = composition.bridges[i];

    const emotionallyDisconnected = Math.abs(current.intensity - next.intensity) > 6;
    const thematicallyDisconnected = bridge && bridge.connectionStrength < 0.1;

    if (emotionallyDisconnected && thematicallyDisconnected) {
      errors.push({
        code: "CONSECUTIVE_NO_CONNECTION",
        message: `Stops ${i + 1} → ${i + 2}: emotional jump of ${Math.abs(current.intensity - next.intensity)} AND weak theme bridge. Hard fail.`,
        stopIndex: i,
      });
      score -= 30;
    }
  }

  // ── WARNING: No climax ──
  if (!roles.includes("climax")) {
    warnings.push({
      code: "NO_CLIMAX",
      message: "Tour has no climax stop. Narrative arc will feel flat.",
      suggestion: "Assign the most impactful exhibit as climax in the 55-75% range.",
    });
    score -= 15;
  }

  // ── WARNING: No pivot ──
  if (!roles.includes("pivot")) {
    warnings.push({
      code: "NO_PIVOT",
      message: "Tour has no pivot/turning point.",
      suggestion: "Add a perspective-shifting moment before the climax.",
    });
    score -= 10;
  }

  // ── WARNING: No valleys before peaks ──
  const hasValleyBeforePeak = composition.emotionalJourney.some((j, i) =>
    j.isValley && composition.emotionalJourney.slice(i + 1).some(k => k.isPeak)
  );
  if (!hasValleyBeforePeak) {
    warnings.push({
      code: "NO_VALLEY_BEFORE_PEAK",
      message: "No emotional valley precedes a peak. Tour may feel relentlessly intense.",
      suggestion: "Insert a moment of peace or humor before the emotional climax.",
    });
    score -= 10;
  }

  // ── WARNING: Tension flat for > 2 consecutive stops ──
  for (let i = 0; i < composition.tensionCurve.length - 2; i++) {
    const a = composition.tensionCurve[i].level;
    const b = composition.tensionCurve[i + 1].level;
    const c = composition.tensionCurve[i + 2].level;
    if (a === b && b === c) {
      warnings.push({
        code: "FLAT_TENSION",
        message: `Tension is flat (${a}) at stops ${i + 1}–${i + 3}.`,
        stopIndex: i,
        suggestion: "Vary tension to maintain engagement.",
      });
      score -= 5;
    }
  }

  // ── WARNING: No seeds planted ──
  if (composition.seeds.length === 0) {
    warnings.push({
      code: "NO_SEEDS",
      message: "No narrative seeds planted. Tour may feel like disconnected stops.",
      suggestion: "Plant at least one seed in early stops that pays off later.",
    });
    score -= 5;
  }

  // ── WARNING: No callbacks ──
  if (composition.callbacks.length === 0) {
    warnings.push({
      code: "NO_CALLBACKS",
      message: "No callbacks to earlier stops. Tour feels one-directional.",
      suggestion: "Reference earlier stops in later narration for narrative cohesion.",
    });
    score -= 5;
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    score: Math.max(0, score),
  };
}

// =============================================================================
// 6. MAIN COMPOSE FUNCTION — Orchestrates all subsystems
// =============================================================================

/**
 * Compose a complete narrative arc for a set of exhibits.
 *
 * This is the main entry point for Agent D24.
 */
export function composeNarrativeArc(
  exhibits: ExhibitStub[],
  visitor: VisitorProfile,
  theme: { id: string; keywords?: string[]; name?: string },
): NarrativeArcComposition {
  if (exhibits.length < 3) {
    throw new Error(`Cannot compose arc with fewer than 3 exhibits (got ${exhibits.length})`);
  }

  // ── Step 1: Select arc template ──
  const { template, rationale } = selectArcTemplate(exhibits, visitor, theme);

  // ── Step 2: Assign narrative roles ──
  const roleAssignments = assignStopRoles(exhibits, template);
  const roles = roleAssignments.map(r => r.role);

  // ── Step 3: Extract shared themes ──
  const sharedThemes = extractSharedThemes(exhibits);
  const thematicThreads = sharedThemes.map(t => t.theme);

  // ── Step 4: Build tension curve ──
  const tensionCurve = buildTensionCurve(exhibits.length, template, roles);

  // ── Step 5: Plan emotional journey ──
  const emotionalJourney = planEmotionalJourney(roles, tensionCurve);

  // ── Step 6: Generate thematic bridges ──
  const bridges: ThematicBridge[] = [];
  for (let i = 0; i < exhibits.length - 1; i++) {
    const shared = sharedThemes.filter(t =>
      t.exhibitIndices.includes(i) && t.exhibitIndices.includes(i + 1)
    ).map(t => t.theme);

    // Determine connection type based on roles and themes
    const connectionType = determineConnectionType(
      roles[i], roles[i + 1], shared.length > 0,
      emotionalJourney[i], emotionalJourney[i + 1],
    );

    bridges.push(generateThematicBridge(exhibits[i], exhibits[i + 1], shared, connectionType));
  }

  // ── Step 7: Plant seeds ──
  const seeds = plantNarrativeSeeds(exhibits, roles, sharedThemes);

  // ── Step 8: Generate callbacks ──
  const callbacks = generateCallbacks(exhibits, roles, bridges);

  // ── Step 9: Generate journey summary ──
  const journeySummary = generateJourneySummary(exhibits, roles, thematicThreads, template.name);

  // ── Step 10: Build stop role assignments with full context ──
  const stopRoles: StopRoleAssignment[] = exhibits.map((exhibit, i) => ({
    stopIndex: i,
    exhibitTitle: exhibit.title,
    role: roles[i],
    rationale: roleAssignments[i].rationale,
    emotionalRegister: emotionalJourney[i],
    bridgeToNext: i < bridges.length ? bridges[i] : null,
  }));

  // ── Step 11: Validate ──
  const composition: NarrativeArcComposition = {
    arcTemplate: template.name,
    templateRationale: rationale,
    stopRoles,
    thematicThreads,
    bridges,
    emotionalJourney,
    tensionCurve,
    seeds,
    callbacks,
    journeySummary,
    validation: { valid: true, errors: [], warnings: [], score: 100 },
  };

  composition.validation = validateArcComposition(composition);

  return composition;
}

// =============================================================================
// HELPERS
// =============================================================================

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractYear(dateStr: string): number | null {
  // Try to extract a 4-digit year
  const match = dateStr.match(/(\d{4})/);
  if (match) return parseInt(match[1], 10);

  // Try "c. 100 BCE" style
  const bceMatch = dateStr.match(/(\d+)\s*(?:BCE|BC)/i);
  if (bceMatch) return -parseInt(bceMatch[1], 10);

  // Try "c. 100 CE" style
  const ceMatch = dateStr.match(/(\d+)\s*(?:CE|AD)/i);
  if (ceMatch) return parseInt(ceMatch[1], 10);

  return null;
}

function determineConnectionType(
  currentRole: StopNarrativeRole,
  nextRole: StopNarrativeRole,
  hasSharedTheme: boolean,
  currentEmotion: EmotionalRegister,
  nextEmotion: EmotionalRegister,
): ThematicBridge["connectionType"] {
  // Denouement/coda looking back → callback
  if ((currentRole === "denouement" || currentRole === "coda") && hasSharedTheme) {
    return "callback";
  }

  // Pivot → usually contrast
  if (nextRole === "pivot") return "contrast";

  // Big emotional jump → question
  if (Math.abs(currentEmotion.intensity - nextEmotion.intensity) > 4) {
    return "question";
  }

  // Same theme → continuation or evolution
  if (hasSharedTheme) {
    return currentRole === "buildup" ? "continuation" : "evolution";
  }

  // Default to question (creates forward momentum)
  return "question";
}

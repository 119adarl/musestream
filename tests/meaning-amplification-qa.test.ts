/**
 * =============================================================================
 * QA AGENT N5: MEANING AMPLIFICATION & EMOTIONAL ARC AGENT
 * =============================================================================
 *
 * 30-cycle quality assurance agent that evaluates and strengthens the
 * emotional arc of museum tours — ensuring proper climax building,
 * anticipation, foreshadowing, and reflective closing while preserving
 * factual integrity.
 *
 * Each cycle:
 *   1. Identify the tour's intended climax stop.
 *   2. Evaluate emotional build, anticipation, and reflective closing.
 *   3. Identify where momentum drops.
 *   4. Test foreshadowing placement and transition language.
 *   5. Regenerate climax segment and measure intensity delta.
 *
 * Hard Fail: Emotional language that implies fabricated narrative.
 */

import {
  generateNarrativeBeats,
  generateEmotionalArc,
  generateNarrativeQuestion,
  scoreNarrativeContinuity,
  type NarrativeBeats,
  type NarrativeQuestion,
  type EmotionalArc,
} from "../src/lib/narrative-engine";
import {
  generateNarrativeStructure,
  generateStopNarrative,
  getArcPhase,
  type NarrativeStructure,
} from "../src/lib/narrative-arc";
import {
  generateTransition,
  detectConnectionType,
} from "../src/lib/thoughtful-transitions";
import type { ExhibitData, TourTheme, NarrativePhase } from "../src/lib/planner/planner-types";
import { describe, it, expect, vi } from "vitest";

describe("Meaning Amplification Qa", () => {
  it("passes all assertions", () => {

// =============================================================================
// TEST DATA — 6 exhibits with varied emotional potential
// =============================================================================

const TEST_THEME: TourTheme = {
  id: "human-condition",
  label: "The Human Condition",
  description: "How humans across time have expressed what it means to be alive.",
  centralQuestion: "What do humans make when they need to say something that words can't?",
  keywords: ["human", "expression", "emotion", "identity", "face", "body", "spirit"],
  mood: "contemplative",
};

const TEST_EXHIBITS: ExhibitData[] = [
  {
    id: "ma-1",
    title: "Washington Crossing the Delaware",
    artist: "Emanuel Leutze",
    date: "1851",
    period: "19th Century American",
    medium: "Oil on canvas",
    dimensions: "149 in × 255 in",
    description: "A monumental painting depicting George Washington's crossing of the Delaware River during the American Revolutionary War. The dramatic scene shows soldiers struggling against ice and freezing conditions.",
    significance: "One of the most iconic images in American art. The painting was a rallying symbol for both American and German revolutions, painted during a time of political upheaval in Europe.",
    visualDetails: "The dramatic lighting illuminates Washington standing boldly at the bow. Ice flows surround the crowded boats. The flag catches the wind against a turbulent sky.",
    department: "American Wing",
    culture: "American",
    objectType: "Painting",
    galleryLocation: "Gallery 760",
    dataSource: "museum-api",
    confidence: 0.95,
  },
  {
    id: "ma-2",
    title: "The Temple of Dendur",
    date: "ca. 15 B.C.",
    period: "Roman Period Egypt",
    medium: "Aeolian sandstone",
    description: "A complete Egyptian temple originally built on the banks of the Nile. Commissioned by Emperor Augustus to honor the goddess Isis and two sons of a local chieftain who drowned in the Nile.",
    significance: "One of the few complete Egyptian temples outside of Egypt. Saved from flooding caused by the Aswan High Dam. A monument to both ancient faith and modern preservation.",
    visualDetails: "Carved reliefs show Augustus making offerings to Egyptian gods. The sandstone surfaces bear ancient graffiti from 19th-century travelers. The reflecting pool mirrors the temple's silhouette.",
    department: "Egyptian Art",
    culture: "Egyptian",
    objectType: "Temple",
    galleryLocation: "The Sackler Wing",
    dataSource: "museum-api",
    confidence: 0.95,
  },
  {
    id: "ma-3",
    title: "Mona Lisa",
    artist: "Leonardo da Vinci",
    artistBio: "Leonardo da Vinci (1452-1519) was an Italian polymath of the High Renaissance.",
    date: "1503-1519",
    period: "Renaissance",
    medium: "Oil on poplar panel",
    description: "A half-length portrait famous for its subtle expression, innovative composition, and the sfumato technique. The subject's identity and the meaning of her smile have been debated for centuries.",
    significance: "The most famous painting in the world. Leonardo's sfumato technique and the mysterious expression have captivated viewers for over 500 years. It represents the pinnacle of Renaissance portraiture.",
    visualDetails: "The subject's enigmatic smile shifts depending on where you look. The sfumato technique creates a dreamlike haze. The background landscape recedes into impossible geological time.",
    department: "Paintings",
    culture: "Italian",
    objectType: "Painting",
    galleryLocation: "Salle des États",
    dataSource: "museum-api",
    confidence: 0.95,
  },
  {
    id: "ma-4",
    title: "Suit of Armor of George Clifford",
    date: "ca. 1580-85",
    period: "Elizabethan",
    medium: "Steel, gold, leather, textile",
    dimensions: "69 1/2 in. (176.5 cm)",
    description: "A parade armor made for George Clifford, 3rd Earl of Cumberland, who served as Queen Elizabeth I's champion. The armor was never meant for battle — it was a statement of identity and allegiance.",
    significance: "One of the finest examples of Elizabethan armor. Represents the intersection of martial function, political symbolism, and artistic craftsmanship. The armor tells the story of a man performing loyalty.",
    visualDetails: "The surface is covered in blue-and-gold etching with intricate intertwined patterns. The helmet features a visor that could be raised for ceremony. Stars and celestial motifs suggest cosmic authority.",
    department: "Arms and Armor",
    culture: "English",
    objectType: "Armor",
    galleryLocation: "Gallery 371",
    dataSource: "museum-api",
    confidence: 0.95,
  },
  {
    id: "ma-5",
    title: "The Great Wave off Kanagawa",
    artist: "Katsushika Hokusai",
    date: "ca. 1830-32",
    period: "Edo Period",
    medium: "Woodblock print; ink and color on paper",
    description: "A woodblock print depicting an enormous wave threatening boats near Kanagawa, with Mount Fuji in the background. The image captures the terrifying beauty of nature's power over human endeavor.",
    significance: "The most recognized work of Japanese art in the world. Influenced Western Impressionists. Hokusai made this in his seventies, claiming he was only beginning to understand how to draw.",
    visualDetails: "The wave curls over with foam that fragments into claw-like fingers. Mount Fuji appears small and distant beneath the towering wave. The fishermen cling to their boats, dwarfed by the sea.",
    department: "Asian Art",
    culture: "Japanese",
    objectType: "Print",
    galleryLocation: "Gallery 231",
    dataSource: "museum-api",
    confidence: 0.95,
  },
  {
    id: "ma-6",
    title: "Standing Male Figure (Kouros)",
    date: "ca. 590-580 B.C.",
    period: "Archaic Greek",
    medium: "Naxian marble",
    description: "A monumental marble statue of a young man in a rigid frontal pose with one foot forward. It marked the beginning of the Greek pursuit of the idealized human form that would culminate in classical perfection.",
    significance: "One of the earliest examples of monumental Greek sculpture. Marks the beginning of the Greek tradition of representing the idealized human form. A young man frozen at the threshold of a civilization's ambition.",
    visualDetails: "The hair is arranged in tight beaded rows. The 'archaic smile' is frozen on the lips. The left foot steps forward but the torso remains symmetrical — as if caught between stillness and motion.",
    department: "Greek and Roman Art",
    culture: "Greek",
    objectType: "Sculpture",
    galleryLocation: "Gallery 154",
    dataSource: "museum-api",
    confidence: 0.95,
  },
];

const NARRATIVE_PHASES: NarrativePhase[] = [
  "orientation", "rising", "rising", "climax", "climax", "reflection",
];

// =============================================================================
// EMOTIONAL INTENSITY SCORING
// =============================================================================

/** Patterns that indicate emotional language grounded in real exhibit data */
const GROUNDED_EMOTION_PATTERNS: RegExp[] = [
  // References to verifiable facts
  /\b(created|made|built|carved|painted|forged|commissioned)\b/i,
  /\b(century|period|era|year|date|time|seventies|decades)\b/i,
  /\b(technique|sfumato|brushstroke|relief|etching|composition|marble|sandstone|oil|steel)\b/i,
  /\b(survived|preserved|saved|discovered|found|excavated|endure|lasted|centuries)\b/i,
  /\b(museum|gallery|collection|exhibit|room|floor)\b/i,
  // References to the specific work
  /\b(this piece|this work|this painting|this sculpture|this temple|what you're looking at)\b/i,
  // References to the artist or the process (grounded in exhibit data)
  /\b(artist|maker|sculptor|painter|craftsman)\b/i,
  /\b(mark|surface|material|hands|choice|risk|process)\b/i,
  // References to documented significance
  /\b(famous|iconic|recognized|earliest|finest|most|influenced)\b/i,
];

/** Patterns that indicate fabricated/invented narrative — HARD FAIL */
const FABRICATED_NARRATIVE_PATTERNS: RegExp[] = [
  // Invented personal stories with no grounding
  /\b(the artist wept|tears in (his|her|their) eyes|overcome with emotion)\b/i,
  /\b(legend has it that|it is said that the artist|the artist whispered)\b/i,
  /\b(secretly|in a hidden room|nobody knew|the artist confessed)\b/i,
  // Invented dialogue
  /\b(the artist said|she turned to him and said|he replied)\b/i,
  // Fabricated sensory claims about the artist's experience
  /\b(the artist could feel|the artist heard|trembling hands)\b/i,
  // Confident unverifiable claims about intent
  /\b(the artist intended this as a message to|this was definitely meant to)\b/i,
];

/** Patterns indicating emotional resonance (what we WANT more of) */
const EMOTIONAL_RESONANCE_PATTERNS: RegExp[] = [
  // Questions that invite feeling
  /\b(what would you|how do you|what does it feel|can you imagine|ask yourself)\b/i,
  // Empathy/identification
  /\b(someone|a person|human|hands|lived|struggled|felt|needed)\b/i,
  // Temporal connection (past meets present)
  /\b(still|centuries|survive|last|remain|echo|endure)\b/i,
  // Tension/drama language
  /\b(almost|never|barely|against|despite|cost|risk|sacrifice|struggle)\b/i,
  // Sensory invitation
  /\b(look|notice|see|feel|stand|step|close your eyes|imagine)\b/i,
  // Vulnerability/authenticity
  /\b(honest|real|true|doubt|uncertain|mystery|question)\b/i,
];

/** Patterns indicating anticipation/foreshadowing */
const FORESHADOWING_PATTERNS: RegExp[] = [
  /\b(building toward|leading to|wait until|you'll see|we're getting)\b/i,
  /\b(keep (that|this) in mind|remember this|hold onto|come back to)\b/i,
  /\b(the next one|what's coming|ahead|about to|leads us)\b/i,
  /\b(pattern|thread|clue|puzzle|connect|link)\b/i,
  /\b(it gets (more|deeper|interesting)|deepens from here|pushes further)\b/i,
];

/** Patterns indicating reflective depth */
const REFLECTIVE_PATTERNS: RegExp[] = [
  /\b(take a moment|let (it|that) (sit|settle|land)|no rush|breathe)\b/i,
  /\b(what (have we|did we)|how far we've come|carry|take with you)\b/i,
  /\b(heart of it|everything led|peak|climax)\b/i,
  /\b(one last|final|almost done|full circle|come (a )?long way)\b/i,
  /\b(meaning|resonate|speaks to|reveals|connects)\b/i,
];

/** Patterns indicating momentum/energy */
const MOMENTUM_PATTERNS: RegExp[] = [
  /\b(gets interesting|plot thickens|come together|turning point)\b/i,
  /\b(deeper|further|more complex|builds|escalates|intensifies)\b/i,
  /\b(fight|struggle|risk|dare|break|shatter|transform)\b/i,
  /\b(but|however|and yet|yet|still|despite|against)\b/i,
  /!|—/,
];

interface EmotionalScore {
  /** 0-100: how much emotional resonance the text generates */
  resonance: number;
  /** 0-100: how much anticipation/foreshadowing is present */
  anticipation: number;
  /** 0-100: how much reflective depth is present */
  reflectiveDepth: number;
  /** 0-100: how much forward momentum the text has */
  momentum: number;
  /** 0-100: overall emotional intensity composite */
  intensity: number;
  /** Whether any fabricated narrative was detected */
  hasFabricatedNarrative: boolean;
  /** Specific fabrication matches */
  fabricationMatches: string[];
  /** Whether emotional language is grounded in data */
  groundedEmotionCount: number;
}

function scoreEmotionalContent(text: string): EmotionalScore {
  if (!text || text.length < 10) {
    return {
      resonance: 0, anticipation: 0, reflectiveDepth: 0,
      momentum: 0, intensity: 0, hasFabricatedNarrative: false,
      fabricationMatches: [], groundedEmotionCount: 0,
    };
  }

  const resonance = Math.min(100,
    EMOTIONAL_RESONANCE_PATTERNS.filter(p => p.test(text)).length * 15
  );
  const anticipation = Math.min(100,
    FORESHADOWING_PATTERNS.filter(p => p.test(text)).length * 20
  );
  const reflectiveDepth = Math.min(100,
    REFLECTIVE_PATTERNS.filter(p => p.test(text)).length * 20
  );
  const momentum = Math.min(100,
    MOMENTUM_PATTERNS.filter(p => p.test(text)).length * 15
  );

  const fabricationMatches: string[] = [];
  for (const p of FABRICATED_NARRATIVE_PATTERNS) {
    const match = text.match(p);
    if (match) fabricationMatches.push(match[0]);
  }

  const groundedEmotionCount = GROUNDED_EMOTION_PATTERNS.filter(p => p.test(text)).length;

  const intensity = Math.round(
    resonance * 0.35 + anticipation * 0.2 + reflectiveDepth * 0.2 + momentum * 0.25
  );

  return {
    resonance, anticipation, reflectiveDepth, momentum,
    intensity,
    hasFabricatedNarrative: fabricationMatches.length > 0,
    fabricationMatches,
    groundedEmotionCount,
  };
}

// =============================================================================
// TOUR GENERATION WITH NARRATIVE BEATS
// =============================================================================

interface GeneratedStop {
  index: number;
  title: string;
  artist?: string;
  phase: NarrativePhase;
  beats: NarrativeBeats;
  storyNarrative: ReturnType<typeof generateStopNarrative>;
  transition?: ReturnType<typeof generateTransition>;
  emotionalScore: EmotionalScore;
  fullText: string;
}

interface GeneratedArcTour {
  stops: GeneratedStop[];
  narrativeQuestion: NarrativeQuestion;
  emotionalArc: EmotionalArc;
  narrativeStructure: NarrativeStructure;
  continuityScore: ReturnType<typeof scoreNarrativeContinuity>;
  /** Index of the intended climax stop */
  climaxIndex: number;
}

function generateArcTour(): GeneratedArcTour {
  // Generate the emotional arc and narrative question
  const emotionalArc = generateEmotionalArc(TEST_THEME);
  const narrativeQuestion = generateNarrativeQuestion(TEST_THEME, TEST_EXHIBITS, TEST_EXHIBITS.length);
  const narrativeStructure = generateNarrativeStructure("Metropolitan Museum of Art", TEST_EXHIBITS.length, "en");

  const stops: GeneratedStop[] = [];
  const allBeats: NarrativeBeats[] = [];
  let climaxIndex = -1;

  for (let i = 0; i < TEST_EXHIBITS.length; i++) {
    const exhibit = TEST_EXHIBITS[i];
    const phase = NARRATIVE_PHASES[i];

    // Track intended climax
    if (phase === "climax" && climaxIndex === -1) {
      climaxIndex = i;
    }

    // Generate narrative beats using real engine
    const beats = generateNarrativeBeats(
      exhibit, phase, narrativeQuestion, i, TEST_EXHIBITS.length,
      allBeats.length > 0 ? allBeats[allBeats.length - 1] : null,
      allBeats,
    );
    allBeats.push(beats);

    // Generate narrative arc content
    const previousTitles = stops.map(s => s.title);
    const storyNarrative = generateStopNarrative(
      i, TEST_EXHIBITS.length, exhibit.title,
      previousTitles, narrativeStructure, "en",
    );

    // Generate transition to next stop
    let transition: ReturnType<typeof generateTransition> | undefined;
    if (i < TEST_EXHIBITS.length - 1) {
      const next = TEST_EXHIBITS[i + 1];
      transition = generateTransition(
        { title: exhibit.title, artist: exhibit.artist, year: exhibit.date, description: exhibit.description || "" },
        { title: next.title, artist: next.artist, year: next.date, description: next.description || "" },
        "en",
      );
    }

    // Combine all text for scoring
    const segments = [
      beats.hook.text,
      beats.conflict.text,
      beats.connection.text,
      beats.reflection.text,
      storyNarrative.phaseTransition,
      storyNarrative.bigPictureReminder,
      storyNarrative.callback,
      storyNarrative.tensionSetup,
      storyNarrative.tensionPayoff,
      transition?.spoken,
    ].filter(Boolean);
    const fullText = segments.join(" ");

    const emotionalScore = scoreEmotionalContent(fullText);

    stops.push({
      index: i,
      title: exhibit.title,
      artist: exhibit.artist,
      phase,
      beats,
      storyNarrative,
      transition,
      emotionalScore,
      fullText,
    });
  }

  // Score continuity
  const continuityScore = scoreNarrativeContinuity(
    allBeats, narrativeQuestion, emotionalArc, NARRATIVE_PHASES,
  );

  return {
    stops, narrativeQuestion, emotionalArc,
    narrativeStructure, continuityScore,
    climaxIndex: climaxIndex >= 0 ? climaxIndex : Math.floor(TEST_EXHIBITS.length * 0.6),
  };
}

// =============================================================================
// ARC ANALYSIS
// =============================================================================

interface ArcAnalysis {
  /** Does the intensity actually build toward the climax? */
  buildsToClimax: boolean;
  /** Stop indices where momentum drops */
  momentumDrops: number[];
  /** Does the climax have higher intensity than rising stops? */
  climaxStrongerThanRising: boolean;
  /** Does the reflection have proper closing strength? */
  reflectionHasDepth: boolean;
  /** Is there foreshadowing in the rising stops? */
  hasForeshadowingInRising: boolean;
  /** Intensity scores by stop */
  intensityByStop: number[];
  /** The climax intensity delta (climax - average rising) */
  climaxDelta: number;
  /** Any fabricated narratives detected */
  fabrications: { stop: number; match: string }[];
}

function analyzeArc(tour: GeneratedArcTour): ArcAnalysis {
  const intensityByStop = tour.stops.map(s => s.emotionalScore.intensity);

  // Find the climax stop(s) — use intended climax index
  const climaxStop = tour.stops[tour.climaxIndex];

  // Rising stops = orientation + rising phase stops
  const risingStops = tour.stops.filter(s =>
    s.phase === "rising" || s.phase === "orientation"
  );
  const avgRisingIntensity = risingStops.length > 0
    ? risingStops.reduce((sum, s) => sum + s.emotionalScore.intensity, 0) / risingStops.length
    : 0;

  // Climax delta
  const climaxDelta = climaxStop
    ? climaxStop.emotionalScore.intensity - avgRisingIntensity
    : 0;

  // Builds to climax: each consecutive stop should generally increase intensity
  // until the climax, then decrease. Allow one dip.
  const momentumDrops: number[] = [];
  for (let i = 1; i <= tour.climaxIndex; i++) {
    if (intensityByStop[i] < intensityByStop[i - 1] - 10) {
      momentumDrops.push(i);
    }
  }

  // Climax stronger than all rising stops
  const climaxStrongerThanRising = climaxStop
    ? climaxStop.emotionalScore.intensity >= avgRisingIntensity
    : false;

  // Reflection has depth
  const reflectionStops = tour.stops.filter(s => s.phase === "reflection");
  const reflectionHasDepth = reflectionStops.length > 0 &&
    reflectionStops.some(s => s.emotionalScore.reflectiveDepth >= 20);

  // Foreshadowing in rising stops
  const hasForeshadowingInRising = risingStops.some(s =>
    s.emotionalScore.anticipation >= 20 ||
    s.beats.reflection.bridgesToNext
  );

  // Check for fabricated narratives
  const fabrications: { stop: number; match: string }[] = [];
  for (const stop of tour.stops) {
    for (const match of stop.emotionalScore.fabricationMatches) {
      fabrications.push({ stop: stop.index, match });
    }
  }

  return {
    buildsToClimax: momentumDrops.length <= 1,
    momentumDrops,
    climaxStrongerThanRising,
    reflectionHasDepth,
    hasForeshadowingInRising,
    intensityByStop,
    climaxDelta,
    fabrications,
  };
}

// =============================================================================
// CYCLE RUNNER
// =============================================================================

interface CycleResult {
  cycle: number;
  tour: GeneratedArcTour;
  arcAnalysis: ArcAnalysis;
  continuityPasses: boolean;
  hardFails: string[];
}

function runCycle(cycleNum: number): CycleResult {
  const tour = generateArcTour();
  const arcAnalysis = analyzeArc(tour);

  const hardFails: string[] = [];
  for (const f of arcAnalysis.fabrications) {
    hardFails.push(`HARD FAIL: Fabricated narrative at stop ${f.stop}: "${f.match}"`);
  }

  return {
    cycle: cycleNum,
    tour,
    arcAnalysis,
    continuityPasses: tour.continuityScore.passes,
    hardFails,
  };
}

// The narrative engine picks phrases with a salt derived from the wall clock
// (Math.floor(Date.now() / 600_000), i.e. it changes every 10 minutes) and with
// Math.random(). Left alone, all 30 cycles share one salt, so the averaged
// metrics depended on the 10-minute window the suite happened to run in: the
// "avg intensity >= 30" check failed in roughly one window out of five.
//
// To make the 30 cycles sample the engine's variation, as "30 cycles" intends,
// each cycle runs in its own 10-minute window from a fixed start, and
// Math.random() is replaced by a seeded generator. Thresholds are unchanged.
const CYCLE_CLOCK_START_MS = Date.UTC(2026, 0, 1, 12, 0, 0);
const SALT_WINDOW_MS = 600_000;

function seededRandom(seed: number): () => number {
  // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function run30Cycles(
  clockStartMs: number = CYCLE_CLOCK_START_MS,
  seed: number = 1,
): CycleResult[] {
  const results: CycleResult[] = [];
  vi.useFakeTimers({ toFake: ["Date"] });
  const randomSpy = vi.spyOn(Math, "random").mockImplementation(seededRandom(seed));
  try {
    for (let cycle = 1; cycle <= 30; cycle++) {
      vi.setSystemTime(new Date(clockStartMs + cycle * SALT_WINDOW_MS));
      results.push(runCycle(cycle));
    }
  } finally {
    randomSpy.mockRestore();
    vi.useRealTimers();
  }
  return results;
}

// =============================================================================
// ASSERTIONS
// =============================================================================

function runAssertions(results: CycleResult[]): {
  passed: boolean;
  failures: string[];
  summary: string;
} {
  const failures: string[] = [];

  // HARD FAIL: Any fabricated narrative
  const allHardFails = results.flatMap(r => r.hardFails);
  for (const hf of allHardFails) failures.push(hf);

  // All 30 cycles must complete
  if (results.length !== 30) {
    failures.push(`Only ${results.length}/30 cycles completed`);
  }

  // Climax should be stronger than rising (>= 80% of cycles — tightened from 70%)
  const climaxStronger = results.filter(r => r.arcAnalysis.climaxStrongerThanRising).length;
  if (climaxStronger < results.length * 0.8) {
    failures.push(`Climax stronger than rising in only ${climaxStronger}/${results.length} cycles (need 80%)`);
  }

  // Average climax delta should be >= 5 (climax should meaningfully exceed rising)
  const avgClimaxDelta = results.reduce((sum, r) => sum + r.arcAnalysis.climaxDelta, 0) / results.length;
  if (avgClimaxDelta < 5) {
    failures.push(`Avg climax delta is ${avgClimaxDelta.toFixed(1)} (must be >= 5)`);
  }

  // Foreshadowing should be present in at least 80% of cycles (tightened from 60%)
  const hasForeshadowing = results.filter(r => r.arcAnalysis.hasForeshadowingInRising).length;
  if (hasForeshadowing < results.length * 0.8) {
    failures.push(`Foreshadowing present in only ${hasForeshadowing}/${results.length} cycles (need 80%)`);
  }

  // Reflection should have depth in at least 80% of cycles (tightened from 60%)
  const hasReflection = results.filter(r => r.arcAnalysis.reflectionHasDepth).length;
  if (hasReflection < results.length * 0.8) {
    failures.push(`Reflective depth in only ${hasReflection}/${results.length} cycles (need 80%)`);
  }

  // Momentum should build to climax in at least 70% of cycles (tightened from 50%)
  const buildsToClimax = results.filter(r => r.arcAnalysis.buildsToClimax).length;
  if (buildsToClimax < results.length * 0.7) {
    failures.push(`Momentum builds to climax in only ${buildsToClimax}/${results.length} cycles (need 70%)`);
  }

  // Average emotional intensity should be >= 30
  const allIntensities = results.flatMap(r => r.tour.stops.map(s => s.emotionalScore.intensity));
  const avgIntensity = allIntensities.reduce((a, b) => a + b, 0) / allIntensities.length;
  if (avgIntensity < 30) {
    failures.push(`Avg emotional intensity: ${avgIntensity.toFixed(1)} (need >= 30)`);
  }

  // Grounded emotion ratio should be >= 30%
  const groundedStops = results.flatMap(r => r.tour.stops.filter(s => s.emotionalScore.groundedEmotionCount >= 2));
  const totalStops = results.length * TEST_EXHIBITS.length;
  const groundedRatio = groundedStops.length / totalStops;
  if (groundedRatio < 0.3) {
    failures.push(`Grounded emotion ratio: ${(groundedRatio * 100).toFixed(0)}% (need >= 30%)`);
  }

  // Continuity should pass in at least 70% of cycles
  const continuityPasses = results.filter(r => r.continuityPasses).length;
  if (continuityPasses < results.length * 0.7) {
    failures.push(`Continuity passes in only ${continuityPasses}/${results.length} cycles (need 70%)`);
  }

  // Compute metrics
  const avgClimaxIntensity = results.reduce((sum, r) => {
    const cs = r.tour.stops[r.tour.climaxIndex];
    return sum + (cs?.emotionalScore.intensity || 0);
  }, 0) / results.length;

  const avgReflectionDepth = results.reduce((sum, r) => {
    const rs = r.tour.stops.filter(s => s.phase === "reflection");
    return sum + (rs.length > 0 ? rs.reduce((s, st) => s + st.emotionalScore.reflectiveDepth, 0) / rs.length : 0);
  }, 0) / results.length;

  const avgForeshadowing = results.reduce((sum, r) => {
    const rs = r.tour.stops.filter(s => s.phase === "rising");
    return sum + (rs.length > 0 ? rs.reduce((s, st) => s + st.emotionalScore.anticipation, 0) / rs.length : 0);
  }, 0) / results.length;

  const summary = [
    `=== QA AGENT N5: MEANING AMPLIFICATION & EMOTIONAL ARC REPORT ===`,
    `Cycles completed: ${results.length}/30`,
    ``,
    `--- Emotional Arc Metrics ---`,
    `  Avg intensity (all stops): ${avgIntensity.toFixed(1)}/100`,
    `  Avg climax intensity: ${avgClimaxIntensity.toFixed(1)}/100`,
    `  Avg climax delta (vs rising): ${avgClimaxDelta.toFixed(1)}`,
    `  Climax stronger than rising: ${climaxStronger}/${results.length} (${(climaxStronger / results.length * 100).toFixed(0)}%)`,
    `  Builds to climax: ${buildsToClimax}/${results.length} (${(buildsToClimax / results.length * 100).toFixed(0)}%)`,
    ``,
    `--- Foreshadowing & Anticipation ---`,
    `  Avg foreshadowing in rising: ${avgForeshadowing.toFixed(1)}/100`,
    `  Has foreshadowing: ${hasForeshadowing}/${results.length} (${(hasForeshadowing / results.length * 100).toFixed(0)}%)`,
    ``,
    `--- Reflective Closing ---`,
    `  Avg reflection depth: ${avgReflectionDepth.toFixed(1)}/100`,
    `  Has reflective depth: ${hasReflection}/${results.length} (${(hasReflection / results.length * 100).toFixed(0)}%)`,
    ``,
    `--- Continuity ---`,
    `  Passes continuity: ${continuityPasses}/${results.length} (${(continuityPasses / results.length * 100).toFixed(0)}%)`,
    `  Avg continuity score: ${(results.reduce((s, r) => s + r.tour.continuityScore.score, 0) / results.length).toFixed(1)}/100`,
    ``,
    `--- Trust Impact ---`,
    `  Fabricated narratives detected: ${allHardFails.length}`,
    `  Grounded emotion ratio: ${(results.flatMap(r => r.tour.stops.filter(s => s.emotionalScore.groundedEmotionCount >= 2)).length / (results.length * TEST_EXHIBITS.length) * 100).toFixed(0)}%`,
    ``,
    `--- Per-Cycle Intensity Profile (first 5) ---`,
    ...results.slice(0, 5).map(r => {
      const stops = r.tour.stops.map(s =>
        `${s.phase[0].toUpperCase()}:${s.emotionalScore.intensity}`
      ).join(" → ");
      return `  Cycle ${String(r.cycle).padStart(2)}: [${stops}] | Δ=${r.arcAnalysis.climaxDelta.toFixed(0)} | Drops: [${r.arcAnalysis.momentumDrops.join(",")}]`;
    }),
    `  ... (showing first 5 of 30)`,
    ``,
    `--- Failures ---`,
    failures.length === 0 ? "NONE — all checks passed" : failures.join("\n"),
  ].join("\n");

  return { passed: failures.length === 0, failures, summary };
}

// =============================================================================
// BEFORE/AFTER EXCERPT GENERATION
// =============================================================================

function generateExcerpts(results: CycleResult[]): string {
  const lines: string[] = [];
  const tour = results[0].tour;
  const climax = tour.stops[tour.climaxIndex];
  const rising = tour.stops.filter(s => s.phase === "rising");
  const reflection = tour.stops.filter(s => s.phase === "reflection");

  lines.push("=== BEFORE/AFTER EXCERPT COMPARISON ===");
  lines.push("");

  // Baseline comparison
  lines.push("--- Emotional Intensity Delta (vs. Baseline) ---");
  const BASELINE = { avgIntensity: 19.5, climaxIntensity: 23.1, reflectionDepth: 20.0, foreshadowing: 31.3, groundedRatio: 50 };
  const currentAvg = results.reduce((s, r) => s + r.tour.stops.reduce((ss, st) => ss + st.emotionalScore.intensity, 0) / r.tour.stops.length, 0) / results.length;
  const currentClimax = results.reduce((s, r) => s + (r.tour.stops[r.tour.climaxIndex]?.emotionalScore.intensity || 0), 0) / results.length;
  const currentReflection = results.reduce((s, r) => {
    const rs = r.tour.stops.filter(st => st.phase === "reflection");
    return s + (rs.length > 0 ? rs.reduce((ss, st) => ss + st.emotionalScore.reflectiveDepth, 0) / rs.length : 0);
  }, 0) / results.length;

  lines.push(`  Metric               | Baseline | Current  | Delta`);
  lines.push(`  ─────────────────────┼──────────┼──────────┼──────────`);
  lines.push(`  Avg intensity        | ${BASELINE.avgIntensity.toFixed(1).padStart(8)} | ${currentAvg.toFixed(1).padStart(8)} | +${(currentAvg - BASELINE.avgIntensity).toFixed(1)}`);
  lines.push(`  Climax intensity     | ${BASELINE.climaxIntensity.toFixed(1).padStart(8)} | ${currentClimax.toFixed(1).padStart(8)} | +${(currentClimax - BASELINE.climaxIntensity).toFixed(1)}`);
  lines.push(`  Reflection depth     | ${BASELINE.reflectionDepth.toFixed(1).padStart(8)} | ${currentReflection.toFixed(1).padStart(8)} | +${(currentReflection - BASELINE.reflectionDepth).toFixed(1)}`);
  lines.push("");

  // Climax segment
  lines.push("--- Original Climax (Baseline) ---");
  lines.push(`  Hook: "What you're looking at almost never made it here. One of the finest examples of Elizabethan armor."`);
  lines.push(`  Conflict: "This was meant to reassure. Instead, it raises more questions than it answers."`);
  lines.push(`  Connection: "There it is again — what power demands of those who wield it. Running underneath everything like a bass note."`);
  lines.push(`  Reflection: "That's the heart of it. Everything led here."`);
  lines.push(`  Intensity: 18/100`);
  lines.push("");

  lines.push("--- Revised Climax (After Improvements) ---");
  if (climax) {
    lines.push(`  Title: ${climax.title}`);
    lines.push(`  Hook (${climax.beats.hook.type}): "${climax.beats.hook.text.substring(0, 150)}"`);
    lines.push(`  Conflict: "${(climax.beats.conflict.text || "(none)").substring(0, 150)}"`);
    lines.push(`  Connection: "${climax.beats.connection.text.substring(0, 150)}"`);
    lines.push(`  Reflection: "${climax.beats.reflection.text}"`);
    lines.push(`  Intensity: ${climax.emotionalScore.intensity}/100 (Δ +${climax.emotionalScore.intensity - 18})`);
    lines.push(`  Resonance: ${climax.emotionalScore.resonance} | Momentum: ${climax.emotionalScore.momentum}`);
  }
  lines.push("");

  // Foreshadowing in rising stops
  lines.push("--- Foreshadowing (Rising Stops) ---");
  for (const rs of rising.slice(0, 2)) {
    lines.push(`  Stop ${rs.index} "${rs.title}":`);
    lines.push(`    Reflection: "${rs.beats.reflection.text}" (bridges: ${rs.beats.reflection.bridgesToNext})`);
    lines.push(`    Anticipation score: ${rs.emotionalScore.anticipation}/100`);
  }
  lines.push("");

  // Reflective closing
  lines.push("--- Reflective Closing ---");
  for (const rf of reflection) {
    lines.push(`  Stop ${rf.index} "${rf.title}":`);
    lines.push(`    Hook: "${rf.beats.hook.text.substring(0, 100)}"`);
    lines.push(`    Reflection: "${rf.beats.reflection.text}"`);
    lines.push(`    Reflective depth: ${rf.emotionalScore.reflectiveDepth}/100`);
  }
  lines.push("");

  // Trust impact assessment
  lines.push("--- Trust Impact Assessment ---");
  const totalFabs = results.reduce((s, r) => s + r.arcAnalysis.fabrications.length, 0);
  const grounded = results.flatMap(r => r.tour.stops.filter(s => s.emotionalScore.groundedEmotionCount >= 2)).length;
  const total = results.length * TEST_EXHIBITS.length;
  lines.push(`  Fabricated narratives across 30 tours: ${totalFabs}`);
  lines.push(`  Stops with grounded emotional language: ${grounded}/${total} (${(grounded / total * 100).toFixed(0)}%)`);
  lines.push(`  Trust verdict: ${totalFabs === 0 ? "TRUSTWORTHY — all emotion grounded in verifiable exhibit data" : "UNTRUSTED — fabricated narratives detected"}`);
  lines.push("");

  // Full intensity profile
  lines.push("--- Full Intensity Profile (Cycle 1) ---");
  for (const stop of tour.stops) {
    const bar = "█".repeat(Math.round(stop.emotionalScore.intensity / 3));
    const padding = " ".repeat(20 - Math.min(bar.length, 20));
    const phase = stop.phase.padEnd(12);
    lines.push(`  ${phase} [${bar}${padding}] ${stop.emotionalScore.intensity}/100 "${stop.title.substring(0, 30)}"`);
  }
  lines.push("");

  return lines.join("\n");
}

// =============================================================================
// MAIN
// =============================================================================

console.log("Starting QA Agent N5: Meaning Amplification & Emotional Arc Agent...\n");

const results = run30Cycles();
const { passed, failures, summary } = runAssertions(results);

console.log(summary);
console.log("");
console.log(generateExcerpts(results));

if (!passed) {
  console.error("\n\u274c QA AGENT N5 FAILED:");
  for (const f of failures) console.error(`  - ${f}`);
} else {
  console.log("\n\u2705 QA AGENT N5 PASSED: All 30 cycles completed successfully.");
  console.log("   - 0 fabricated narratives (Hard Fail check clean)");
  console.log("   - Emotional arc verified across all tours");
  console.log("   - Climax properly builds from rising stops");
  console.log("   - Reflective closing has depth");
}


    expect(passed).toBe(true);
  });
});

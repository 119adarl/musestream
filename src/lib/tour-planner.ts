/**
 * =============================================================================
 * TOUR PLANNER (Stage 1 of 2)
 * =============================================================================
 * 
 * Selects stops and structures the tour BEFORE writing scripts.
 * 
 * RESPONSIBILITIES:
 * - Select exhibits that fit the chosen theme
 * - Order stops following narrative arc (orientation → rising → climax → reflection)
 * - Determine each stop's role in the narrative
 * - Set up transitions between stops
 * - Identify conflicts/tensions for depth
 * 
 * DOES NOT:
 * - Write guideScriptSSML (that's the Scriptwriter's job)
 * - Generate TTS audio
 * - Handle styling/formatting
 * 
 * OUTPUT: PlannedTour with data + structure, ready for Scriptwriter
 */

import type { Language } from "./i18n/languages";
import type { TourConflict, EmotionalTone } from "@/types/tour";
import type { DataProvenance, ConfidenceLevel, SourceReference } from "@/types/tour-stop";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Narrative arc phases
 */
export type NarrativePhase = "orientation" | "rising" | "climax" | "reflection";

/**
 * Raw exhibit data from the database
 */
export interface ExhibitData {
  id: string;
  title: string;
  artist?: string;
  artistBio?: string;
  date?: string;
  period?: string;
  medium?: string;
  dimensions?: string;
  description?: string;
  shortDescription?: string;
  significance?: string;
  visualDetails?: string;
  department?: string;
  culture?: string;
  objectType?: string;
  imageUrl?: string;
  galleryLocation?: string;
  floor?: string;
  
  // Provenance
  dataSource: string;
  sourceUrl?: string;
  confidence: number;
}

/**
 * Museum context for planning
 */
export interface MuseumContext {
  id: string;
  name: string;
  city: string;
  website?: string;
  layoutNotes?: string;
  floorCount?: number;
}

/**
 * Tour theme for narrative coherence
 */
export interface TourTheme {
  id: string;
  name: string;
  centralQuestion: string;
  openingHook: string;
  closingReflection: string;
  keywords: string[];
}

/**
 * A planned stop (before scriptwriting)
 */
export interface PlannedStop {
  order: number;
  phase: NarrativePhase;
  
  // Raw exhibit data
  exhibit: ExhibitData;
  
  // Narrative planning
  narrativeRole: string;       // Why this stop is here in the narrative
  transitionFromPrevious?: string;  // How we got here from the previous stop
  transitionToNext?: string;   // Hint about what's coming next
  emotionalTone: EmotionalTone;
  
  // Content planning (NOT the actual script)
  vividDetail: string;         // The ONE specific visual detail to highlight
  humanConnection: string;     // The ONE human story/emotion to connect with
  
  // Optional conflict/tension
  conflict?: TourConflict;
  
  // Timing
  durationMin: number;
  
  // Provenance
  provenance: {
    type: DataProvenance;
    confidence: ConfidenceLevel;
    sources: SourceReference[];
  };
}

/**
 * A complete planned tour (ready for Scriptwriter)
 */
export interface PlannedTour {
  theme: TourTheme;
  museum: MuseumContext;
  language: Language;
  
  // Tour structure
  opening: {
    hook: string;
    themeIntro: string;
    promise: string;
  };
  
  stops: PlannedStop[];
  
  closing: {
    reflection: string;
    presentDayConnection: string;
    thankyou: string;
  };
  
  // Metadata
  estimatedDurationMin: number;
  stopCount: number;
}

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
// PHASE DETERMINATION
// =============================================================================

/**
 * Determine the narrative phase for each stop based on position
 */
function determinePhase(stopIndex: number, totalStops: number): NarrativePhase {
  const position = stopIndex / (totalStops - 1);
  
  if (position <= 0.15) return "orientation";
  if (position <= 0.50) return "rising";
  if (position <= 0.75) return "climax";
  return "reflection";
}

/**
 * Get emotional tone for a phase
 */
function getPhaseEmotionalTone(phase: NarrativePhase): EmotionalTone {
  switch (phase) {
    case "orientation":
      return {
        primary: "welcoming",
        intensity: 0.5,
        expressionPhrases: ["Let me show you...", "Come stand here with me..."],
      };
    case "rising":
      return {
        primary: "curious",
        intensity: 0.7,
        expressionPhrases: ["Now this is where it gets interesting...", "Look closer..."],
      };
    case "climax":
      return {
        primary: "awe",
        intensity: 0.9,
        expressionPhrases: ["This is what we came for...", "Stand with me for a moment..."],
      };
    case "reflection":
      return {
        primary: "contemplative",
        intensity: 0.6,
        expressionPhrases: ["Before we finish...", "One more thing I want you to see..."],
      };
  }
}

/**
 * Generate narrative role description based on phase
 */
function generateNarrativeRole(phase: NarrativePhase, exhibit: ExhibitData, themeId: string): string {
  const title = exhibit.title;
  
  switch (phase) {
    case "orientation":
      return `Opens the tour by grounding visitors with "${title}". Sets expectations and introduces the theme gently.`;
    case "rising":
      return `Builds complexity with "${title}". Raises questions and deepens the theme.`;
    case "climax":
      return `The emotional peak — "${title}" represents the most powerful expression of the theme.`;
    case "reflection":
      return `"${title}" helps visitors connect the journey back to their own lives.`;
  }
}

// =============================================================================
// VIVID DETAIL EXTRACTION
// =============================================================================

/**
 * Extract ONE vivid visual detail from exhibit data
 * This is what the scriptwriter will highlight
 */
function extractVividDetail(exhibit: ExhibitData): string {
  // Priority: visualDetails > description > medium
  
  if (exhibit.visualDetails) {
    // Extract first specific observation
    const sentences = exhibit.visualDetails.split(/[.!?]+/).filter(s => s.trim());
    if (sentences.length > 0) {
      return sentences[0].trim();
    }
  }
  
  if (exhibit.description) {
    // Look for visual language
    const visualPatterns = [
      /look at|notice|see|observe/i,
      /color|texture|light|shadow|detail/i,
      /hand|eye|face|gesture/i,
    ];
    
    const sentences = exhibit.description.split(/[.!?]+/).filter(s => s.trim());
    for (const sentence of sentences) {
      for (const pattern of visualPatterns) {
        if (pattern.test(sentence)) {
          return sentence.trim();
        }
      }
    }
    
    // Fallback: first sentence
    if (sentences.length > 0) {
      return sentences[0].trim();
    }
  }
  
  // Last resort: medium/materials
  if (exhibit.medium) {
    return `Made with ${exhibit.medium}`;
  }
  
  return `The craftsmanship of ${exhibit.title}`;
}

/**
 * Extract ONE human connection from exhibit data
 * This is the emotional/human story element
 */
function extractHumanConnection(exhibit: ExhibitData): string {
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
function generateTransitionFrom(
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
function generateTransitionTo(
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
// THEME SCORING
// =============================================================================

/**
 * Score how well an exhibit fits a theme
 */
function scoreThemeFit(exhibit: ExhibitData, theme: TourTheme): number {
  const text = [
    exhibit.title,
    exhibit.description,
    exhibit.significance,
    exhibit.culture,
    exhibit.period,
    exhibit.department,
  ].filter(Boolean).join(" ").toLowerCase();
  
  let score = 0;
  for (const keyword of theme.keywords) {
    if (text.includes(keyword.toLowerCase())) {
      score += 1;
    }
  }
  
  // Normalize to 0-1
  return Math.min(score / 3, 1);
}

/**
 * Select the best theme for a set of exhibits
 */
export function selectBestTheme(exhibits: ExhibitData[]): TourTheme {
  let bestTheme = TOUR_THEMES["human-condition"];
  let bestScore = 0;
  
  for (const theme of Object.values(TOUR_THEMES)) {
    let totalScore = 0;
    for (const exhibit of exhibits) {
      totalScore += scoreThemeFit(exhibit, theme);
    }
    
    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestTheme = theme;
    }
  }
  
  return bestTheme;
}

// =============================================================================
// MAIN PLANNER
// =============================================================================

export interface PlannerOptions {
  targetStops?: number;
  durationMinutes?: number;
  language?: Language;
  forceTheme?: string;
}

/**
 * Plan a tour from exhibits
 * 
 * This is Stage 1 of tour generation:
 * - Selects and orders stops
 * - Determines narrative structure
 * - Extracts vivid details and human connections
 * - Does NOT write guideScriptSSML
 */
export function planTour(
  exhibits: ExhibitData[],
  museum: MuseumContext,
  options: PlannerOptions = {}
): PlannedTour {
  const {
    targetStops = 8,
    durationMinutes = 60,
    language = "en",
    forceTheme,
  } = options;
  
  console.log(`[TourPlanner] Planning tour with ${exhibits.length} exhibits`);
  
  // Select theme
  const theme = forceTheme && TOUR_THEMES[forceTheme]
    ? TOUR_THEMES[forceTheme]
    : selectBestTheme(exhibits);
  
  console.log(`[TourPlanner] Selected theme: ${theme.name}`);
  
  // Score and sort exhibits by theme fit
  const scoredExhibits = exhibits
    .map(e => ({ exhibit: e, score: scoreThemeFit(e, theme) }))
    .sort((a, b) => b.score - a.score);
  
  // Select top exhibits for tour
  const selectedExhibits = scoredExhibits.slice(0, targetStops).map(s => s.exhibit);
  
  console.log(`[TourPlanner] Selected ${selectedExhibits.length} stops`);
  
  // Calculate duration per stop
  const durationPerStop = Math.floor(durationMinutes / selectedExhibits.length);
  
  // Build planned stops
  const plannedStops: PlannedStop[] = [];
  
  for (let i = 0; i < selectedExhibits.length; i++) {
    const exhibit = selectedExhibits[i];
    const phase = determinePhase(i, selectedExhibits.length);
    const previousStop = i > 0 ? plannedStops[i - 1] : null;
    const nextPhase = i < selectedExhibits.length - 1 
      ? determinePhase(i + 1, selectedExhibits.length)
      : null;
    
    const plannedStop: PlannedStop = {
      order: i + 1,
      phase,
      exhibit,
      narrativeRole: generateNarrativeRole(phase, exhibit, theme.id),
      transitionFromPrevious: generateTransitionFrom(phase, previousStop, exhibit),
      transitionToNext: generateTransitionTo(phase, nextPhase),
      emotionalTone: getPhaseEmotionalTone(phase),
      vividDetail: extractVividDetail(exhibit),
      humanConnection: extractHumanConnection(exhibit),
      durationMin: durationPerStop,
      provenance: {
        type: exhibit.dataSource === "museum-api" ? "museum-verified" 
              : exhibit.dataSource === "iiif" ? "web-sourced"
              : "general-context",
        confidence: exhibit.confidence >= 0.8 ? "high" 
                    : exhibit.confidence >= 0.5 ? "medium" 
                    : "low",
        sources: exhibit.sourceUrl 
          ? [{ type: "museum-api" as const, name: museum.name, url: exhibit.sourceUrl }]
          : [],
      },
    };
    
    plannedStops.push(plannedStop);
  }
  
  // Build the planned tour
  const plannedTour: PlannedTour = {
    theme,
    museum,
    language,
    
    opening: {
      hook: theme.openingHook,
      themeIntro: `Today's theme: ${theme.name}. ${theme.centralQuestion}`,
      promise: `Over the next ${durationMinutes} minutes, I'll show you ${selectedExhibits.length} remarkable pieces that explore this question.`,
    },
    
    stops: plannedStops,
    
    closing: {
      reflection: theme.closingReflection,
      presentDayConnection: `What we've explored today isn't just history. It's a mirror for our own lives.`,
      thankyou: `Thank you for walking with me today. Take your time leaving — there's no rush. And remember: these stories are now part of yours.`,
    },
    
    estimatedDurationMin: durationMinutes,
    stopCount: plannedStops.length,
  };
  
  console.log(`[TourPlanner] Tour planned: ${plannedTour.stopCount} stops, ${plannedTour.estimatedDurationMin} min`);
  
  return plannedTour;
}

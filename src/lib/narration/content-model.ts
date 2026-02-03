/**
 * =============================================================================
 * CONTENT MODEL - Language-agnostic narration structure
 * =============================================================================
 * 
 * This model separates WHAT we want to say from HOW we say it.
 * Content is stored as "intents" that get adapted to each language.
 */

import type {
  NarrationScript,
  NarrationBeat,
  BeatType,
  EmotionMarker,
  PacingMarker,
  PersonalityTrait,
  PreservedDetail,
  AdaptationHint,
} from "./types";
import { v4 as uuidv4 } from "uuid";

// =============================================================================
// CONTENT BUILDER - Fluent API for building narration
// =============================================================================

export class NarrationBuilder {
  private stopId: string;
  private beats: NarrationBeat[] = [];
  private personalityTraits: PersonalityTrait[] = [];
  private targetDurationSeconds: number = 45;
  
  constructor(stopId: string) {
    this.stopId = stopId;
  }
  
  /**
   * Set the guide's personality for this narration
   */
  personality(...traits: PersonalityTrait[]): this {
    this.personalityTraits = traits;
    return this;
  }
  
  /**
   * Set target duration
   */
  duration(seconds: number): this {
    this.targetDurationSeconds = seconds;
    return this;
  }
  
  /**
   * Add a hook - the opening that captures attention
   */
  hook(intent: string, options?: BeatOptions): this {
    return this.addBeat("hook", intent, {
      emotion: "curiosity",
      pacing: "normal",
      ...options,
    });
  }
  
  /**
   * Add an observation - what to look at
   */
  observe(intent: string, options?: BeatOptions): this {
    return this.addBeat("observation", intent, {
      emotion: "curiosity",
      pacing: "measured",
      ...options,
    });
  }
  
  /**
   * Add context - historical/cultural background
   */
  context(intent: string, options?: BeatOptions): this {
    return this.addBeat("context", intent, {
      emotion: "contemplation",
      pacing: "normal",
      ...options,
    });
  }
  
  /**
   * Add an insight - deeper meaning
   */
  insight(intent: string, options?: BeatOptions): this {
    return this.addBeat("insight", intent, {
      emotion: "wonder",
      pacing: "measured",
      ...options,
    });
  }
  
  /**
   * Add a connection to theme or previous stop
   */
  connect(intent: string, options?: BeatOptions): this {
    return this.addBeat("connection", intent, {
      emotion: "warmth",
      pacing: "normal",
      ...options,
    });
  }
  
  /**
   * Add a revelation - the "aha" moment
   */
  reveal(intent: string, options?: BeatOptions): this {
    return this.addBeat("revelation", intent, {
      emotion: "excitement",
      pacing: "pause_before",
      ...options,
    });
  }
  
  /**
   * Add a reflection - contemplative pause
   */
  reflect(intent: string, options?: BeatOptions): this {
    return this.addBeat("reflection", intent, {
      emotion: "peace",
      pacing: "slow",
      ...options,
    });
  }
  
  /**
   * Add an invitation - invite closer look
   */
  invite(intent: string, options?: BeatOptions): this {
    return this.addBeat("invitation", intent, {
      emotion: "warmth",
      pacing: "measured",
      ...options,
    });
  }
  
  /**
   * Add a transition to next topic
   */
  transition(intent: string, options?: BeatOptions): this {
    return this.addBeat("transition", intent, {
      emotion: "warmth",
      pacing: "normal",
      ...options,
    });
  }
  
  /**
   * Add a closing
   */
  close(intent: string, options?: BeatOptions): this {
    return this.addBeat("closing", intent, {
      emotion: "peace",
      pacing: "slow",
      ...options,
    });
  }
  
  /**
   * Add a dramatic pause
   */
  pause(): this {
    return this.addBeat("reflection", "", {
      emotion: "contemplation",
      pacing: "dramatic_pause",
    });
  }
  
  private addBeat(type: BeatType, intent: string, options: BeatOptions): this {
    this.beats.push({
      id: uuidv4(),
      type,
      intent,
      emotion: options.emotion || "warmth",
      pacing: options.pacing || "normal",
      preservedDetails: options.preservedDetails,
      adaptationHints: options.adaptationHints,
    });
    return this;
  }
  
  /**
   * Build the final narration script
   */
  build(): NarrationScript {
    const emotionalArc = this.beats.map(b => b.emotion);
    
    return {
      stopId: this.stopId,
      version: uuidv4(),
      beats: this.beats,
      emotionalArc,
      personalityTraits: this.personalityTraits.length > 0 
        ? this.personalityTraits 
        : ["knowledgeable", "warm"],
      targetDurationSeconds: this.targetDurationSeconds,
    };
  }
}

interface BeatOptions {
  emotion?: EmotionMarker;
  pacing?: PacingMarker;
  preservedDetails?: PreservedDetail[];
  adaptationHints?: AdaptationHint[];
}

// =============================================================================
// FACTORY FUNCTIONS
// =============================================================================

/**
 * Start building a narration for a stop
 */
export function narration(stopId: string): NarrationBuilder {
  return new NarrationBuilder(stopId);
}

/**
 * Create a preserved detail (e.g., a name that must be kept)
 */
export function preserve(
  value: string,
  type: PreservedDetail["type"],
  pronunciations?: Partial<Record<string, string>>
): PreservedDetail {
  return { value, type, pronunciations };
}

/**
 * Create an adaptation hint for cultural differences
 */
export function adapt(
  concept: string,
  adaptations: Partial<Record<string, string>>
): AdaptationHint {
  return { concept, adaptations };
}

// =============================================================================
// EXAMPLE USAGE
// =============================================================================

/**
 * Example of how to build a narration:
 * 
 * const script = narration("stop-123")
 *   .personality("storyteller", "warm")
 *   .duration(60)
 *   .hook("a moment from 600 years ago when this mask was worn for the first time")
 *   .observe("the way light catches the gold leaf", {
 *     emotion: "wonder"
 *   })
 *   .context("this was created during a time of great political upheaval", {
 *     preservedDetails: [
 *       preserve("1421", "date"),
 *       preserve("Florence", "place", { he: "פירנצה" })
 *     ]
 *   })
 *   .insight("the artist was hiding a secret in plain sight")
 *   .reveal("that small figure in the corner is a self-portrait")
 *   .pause()
 *   .reflect("art is how we whisper across centuries")
 *   .build();
 */

// =============================================================================
// TOUR NARRATION MODEL
// =============================================================================

export interface TourNarration {
  tourId: string;
  themeName: string;
  themeQuestion: string;
  /** Language-agnostic opening narration */
  opening: NarrationScript;
  /** Per-stop narrations */
  stops: Map<string, NarrationScript>;
  /** Language-agnostic closing reflection */
  closing: NarrationScript;
  /** Mid-tour check-ins (for closing loops) */
  checkIns: Array<{
    afterStopIndex: number;
    narration: NarrationScript;
  }>;
  /** Transitions between stops */
  transitions: Map<string, NarrationScript>; // key: "stopA->stopB"
}

/**
 * Build a complete tour narration
 */
export class TourNarrationBuilder {
  private tourId: string;
  private themeName: string = "";
  private themeQuestion: string = "";
  private opening: NarrationScript | null = null;
  private stops: Map<string, NarrationScript> = new Map();
  private closing: NarrationScript | null = null;
  private checkIns: Array<{ afterStopIndex: number; narration: NarrationScript }> = [];
  private transitions: Map<string, NarrationScript> = new Map();
  
  constructor(tourId: string) {
    this.tourId = tourId;
  }
  
  theme(name: string, question: string): this {
    this.themeName = name;
    this.themeQuestion = question;
    return this;
  }
  
  openWith(script: NarrationScript): this {
    this.opening = script;
    return this;
  }
  
  addStop(stopId: string, script: NarrationScript): this {
    this.stops.set(stopId, script);
    return this;
  }
  
  addTransition(fromStopId: string, toStopId: string, script: NarrationScript): this {
    this.transitions.set(`${fromStopId}->${toStopId}`, script);
    return this;
  }
  
  addCheckIn(afterStopIndex: number, script: NarrationScript): this {
    this.checkIns.push({ afterStopIndex, narration: script });
    return this;
  }
  
  closeWith(script: NarrationScript): this {
    this.closing = script;
    return this;
  }
  
  build(): TourNarration {
    if (!this.opening || !this.closing) {
      throw new Error("Tour must have opening and closing narrations");
    }
    
    return {
      tourId: this.tourId,
      themeName: this.themeName,
      themeQuestion: this.themeQuestion,
      opening: this.opening,
      stops: this.stops,
      closing: this.closing,
      checkIns: this.checkIns,
      transitions: this.transitions,
    };
  }
}

export function tourNarration(tourId: string): TourNarrationBuilder {
  return new TourNarrationBuilder(tourId);
}

/**
 * A single stop in a museum tour
 */
export interface VisitPlanStop {
  /** Unique identifier for this stop */
  id: string;
  /** Order in the tour (1-indexed) */
  order: number;
  /** Display title for this stop */
  title: string;
  /** Museum section/gallery hint (e.g., "Wing A - Level 2") */
  sectionHint: string;
  /** Estimated duration at this stop in minutes */
  durationMin: number;
  /** Short spoken text for TTS (1-3 sentences, auto-played) */
  shortSpokenText: string;
  /** Walking instruction to reach this stop */
  walkingInstruction: string;
  /** Data provenance label */
  dataProvenance: "museum-verified" | "web-sourced" | "general-context" | "placeholder";
}

/**
 * A complete visit plan (tour) for a museum
 */
export interface VisitPlan {
  /** Unique identifier for this visit plan */
  id: string;
  /** Museum identifier */
  museumId: string;
  /** Museum display name */
  museumName: string;
  /** ISO timestamp when this plan was created */
  createdAt: string;
  /** Total estimated duration in minutes */
  estimatedDurationMin: number;
  /** Ordered list of stops (6-10 items) */
  stops: VisitPlanStop[];
}

/**
 * API response for tour generation
 */
export interface GenerateTourResponse {
  success: boolean;
  visitPlan?: VisitPlan;
  error?: string;
}

/**
 * API response for TTS
 */
export interface TTSResponse {
  success: boolean;
  /** Base64 encoded audio data, or null for browser TTS fallback */
  audioData?: string | null;
  /** Audio duration in seconds */
  durationSec: number;
  /** Whether this was served from cache */
  cached: boolean;
  error?: string;
}

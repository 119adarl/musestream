import type { VoiceStyle, VoicePacing } from "@/lib/voice-config";

/**
 * Data provenance types for grounding exhibit facts
 */
export type DataProvenance = "museum-verified" | "web-sourced" | "general-context" | "placeholder";

/**
 * Source reference for provenance tracking
 */
export interface SourceReference {
  /** URL of the source */
  url: string;
  /** Display title of the source */
  title?: string;
  /** When the source was accessed */
  accessedAt?: string;
}

/**
 * Provenance metadata for grounded facts
 */
export interface ProvenanceInfo {
  /** Data provenance classification */
  provenance: DataProvenance;
  /** Source URLs for verification */
  sources: SourceReference[];
  /** Confidence score (0.0 - 1.0) */
  confidence: number;
  /** Optional note about the data quality */
  note?: string;
}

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
  /** Short spoken text for TTS (legacy, use embodied fields) */
  shortSpokenText: string;
  /** Walking instruction to reach this stop (legacy, use transitionSpoken) */
  walkingInstruction: string;
  /** Embodied arrival - spatial positioning when arriving at stop */
  arrivalSpoken?: string;
  /** Embodied look-at - directing attention spatially */
  lookAtSpoken?: string;
  /** Context about what they're seeing */
  contextSpoken?: string;
  /** Transition to next stop - spatial movement */
  transitionSpoken?: string;
  /** Data provenance label (legacy, use provenanceInfo) */
  dataProvenance: DataProvenance;
  /** Full provenance metadata with sources and confidence */
  provenanceInfo: ProvenanceInfo;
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
  sessionId?: string;
  error?: string;
}

/**
 * A visit session representing an active or completed tour
 */
export interface VisitSession {
  /** Unique session identifier */
  id: string;
  /** Anonymous visitor ID */
  visitorId: string;
  /** Associated visit plan ID */
  visitPlanId: string;
  /** Current stop index (0-based) */
  currentStopIndex: number;
  /** Session status */
  status: "active" | "paused" | "completed" | "abandoned";
  /** ISO timestamp when session started */
  startedAt: string;
  /** ISO timestamp of last activity */
  lastActiveAt: string;
  /** ISO timestamp when completed (null if not completed) */
  completedAt: string | null;
  /** The associated visit plan */
  visitPlan: VisitPlan;
}

/**
 * TTS request body
 */
export interface TTSRequest {
  /** The text to synthesize */
  text: string;
  /** Voice style for emotional tone */
  voiceStyle?: VoiceStyle;
  /** Pacing control */
  pacing?: VoicePacing;
  /** Stop ID for caching */
  stopId?: string;
  /** Request ID for continuity across clips */
  requestId?: string;
}

/**
 * A single audio chunk in the response
 */
export interface TTSChunk {
  /** The text content of this chunk */
  text: string;
  /** Estimated duration in seconds */
  durationSec: number;
  /** Chunk index (0-based) */
  index: number;
}

/**
 * API response for TTS
 */
export interface TTSResponse {
  success: boolean;
  /** Audio chunks for sequential playback */
  chunks: TTSChunk[];
  /** Total estimated duration in seconds */
  totalDurationSec: number;
  /** Whether this was served from cache */
  cached: boolean;
  /** The pacing setting used */
  pacing: VoicePacing;
  /** The voice style used */
  voiceStyle: VoiceStyle;
  /** Error message if failed */
  error?: string;
}

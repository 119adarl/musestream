/**
 * =============================================================================
 * USER LEARNING PROFILE - Types
 * =============================================================================
 * 
 * Learns user preferences over time to personalize future tours.
 * 
 * Tracks:
 * - Topics that resonate
 * - Depth tolerance
 * - Preferred tone
 * - Natural pace
 */

// =============================================================================
// TOPIC INTERESTS
// =============================================================================

export type TopicCategory =
  | "technique"          // How art is made
  | "biography"          // Artist life stories
  | "historical_context" // Period, politics, society
  | "symbolism"          // Hidden meanings
  | "provenance"         // Ownership history
  | "restoration"        // Conservation stories
  | "materials"          // Physical composition
  | "comparison"         // Cross-references
  | "contemporary_relevance" // Connection to today
  | "personal_stories"   // Human drama
  | "process"            // Creative process
  | "controversy"        // Debates and disputes
  | "mystery"            // Unsolved questions
  | "cultural_impact"    // Influence on society
  | "aesthetic"          // Beauty, form, color
  | "philosophical";     // Deeper meaning of art

export interface TopicInterest {
  topic: TopicCategory;
  /** Engagement score (0-100) */
  score: number;
  /** Number of times user engaged with this topic */
  engagementCount: number;
  /** Average time spent on this topic (seconds) */
  avgTimeSpent: number;
  /** Questions asked about this topic */
  questionsAsked: number;
  /** Last engagement timestamp */
  lastEngagedAt: Date;
}

// =============================================================================
// DEPTH TOLERANCE
// =============================================================================

export type DepthLevel = 
  | "surface"   // Quick facts, essential info
  | "moderate"  // Standard museum tour depth
  | "deep"      // Academic, detailed
  | "scholar";  // Expert-level detail

export interface DepthProfile {
  /** Preferred starting depth */
  preferredDepth: DepthLevel;
  /** Maximum depth before user disengages */
  maxTolerance: DepthLevel;
  /** Whether user asks for more depth */
  asksForMore: boolean;
  /** Whether user skips detailed sections */
  skipsDetails: boolean;
  /** Confidence in this assessment (0-100) */
  confidence: number;
}

// =============================================================================
// TONE PREFERENCES
// =============================================================================

export type ToneStyle =
  | "warm"        // Friendly, personal
  | "professional" // Formal, docent-like
  | "playful"     // Light, humorous
  | "poetic"      // Lyrical, evocative
  | "direct"      // Efficient, factual
  | "storytelling" // Narrative-focused
  | "contemplative"; // Slow, reflective

export interface TonePreference {
  style: ToneStyle;
  /** Affinity score (0-100) */
  score: number;
  /** Based on N interactions */
  sampleSize: number;
}

// =============================================================================
// PACE PROFILE
// =============================================================================

export interface PaceProfile {
  /** Average seconds spent per stop */
  avgSecondsPerStop: number;
  /** Average walking speed factor (1.0 = normal) */
  walkingSpeedFactor: number;
  /** Prefers shorter or longer narrations */
  narrationLengthPreference: "shorter" | "normal" | "longer";
  /** Tends to linger or move quickly */
  explorationStyle: "quick" | "moderate" | "lingering";
  /** Time of day patterns (some people rush in afternoon) */
  timeOfDayPatterns: TimeOfDayPattern[];
}

export interface TimeOfDayPattern {
  hourRange: { start: number; end: number };
  paceModifier: number; // 0.8 = 20% slower, 1.2 = 20% faster
  sampleSize: number;
}

// =============================================================================
// ENGAGEMENT SIGNALS
// =============================================================================

export type EngagementSignal =
  | "listened_fully"      // Didn't skip audio
  | "skipped_early"       // Skipped before 50%
  | "asked_question"      // Engaged with Q&A
  | "requested_more"      // Asked for deeper info
  | "replayed"            // Replayed narration
  | "lingered"            // Stayed longer than expected
  | "rushed"              // Moved on quickly
  | "took_photo"          // Captured the artwork
  | "paused_narration"    // Stopped to look/think
  | "came_back"           // Returned to this stop
  | "shared";             // Shared something

export interface EngagementEvent {
  signal: EngagementSignal;
  stopId: string;
  topics: TopicCategory[];
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

// =============================================================================
// FULL USER PROFILE
// =============================================================================

export interface UserLearningProfile {
  /** User ID */
  userId: string;
  /** Profile version */
  version: number;
  /** Created timestamp */
  createdAt: Date;
  /** Last updated */
  updatedAt: Date;
  
  // Core preferences
  topicInterests: TopicInterest[];
  depthProfile: DepthProfile;
  tonePreferences: TonePreference[];
  paceProfile: PaceProfile;
  
  // Learning data
  engagementHistory: EngagementEvent[];
  totalTours: number;
  totalStopsVisited: number;
  totalTimeSpentMinutes: number;
  
  // Museum-specific preferences
  museumPreferences: MuseumPreference[];
  
  // Derived recommendations
  recommendedGuidePersonality: string;
  recommendedStartingDepth: DepthLevel;
  recommendedPaceMultiplier: number;
  
  // Privacy
  learningEnabled: boolean;
  dataRetentionDays: number;
}

export interface MuseumPreference {
  museumId: string;
  visitCount: number;
  favoriteGalleries: string[];
  avgVisitDurationMin: number;
  lastVisitAt: Date;
}

// =============================================================================
// PROFILE ADAPTATION
// =============================================================================

export interface ProfileAdaptation {
  /** Suggested guide personality */
  guidePersonality: string;
  /** Suggested voice/speaking rate */
  speakingRateMultiplier: number;
  /** Suggested depth level */
  depthLevel: DepthLevel;
  /** Topics to emphasize */
  emphasizeTopics: TopicCategory[];
  /** Topics to de-emphasize */
  deEmphasizeTopics: TopicCategory[];
  /** Suggested narration length modifier */
  narrationLengthModifier: number;
  /** Suggested tone */
  toneStyle: ToneStyle;
  /** Personalized hooks based on interests */
  personalizedHooks: string[];
}

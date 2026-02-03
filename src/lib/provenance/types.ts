/**
 * =============================================================================
 * CONTENT PROVENANCE & FRESHNESS TRACKING - Types
 * =============================================================================
 * 
 * Every piece of information must be traceable.
 * The guide adapts its language based on confidence.
 */

// =============================================================================
// SOURCE TYPES
// =============================================================================

export type SourceType =
  | "museum_official"      // Museum website, API, or verified docs
  | "museum_label"         // Object label/placard text
  | "curator_interview"    // Direct from museum staff
  | "academic_publication" // Peer-reviewed journal, book
  | "exhibition_catalog"   // Published catalog
  | "artist_statement"     // From the artist themselves
  | "reputable_media"      // NYT, Guardian, major art publications
  | "encyclopedia"         // Wikipedia, Britannica (with citation)
  | "public_api"           // Met API, AIC API, etc.
  | "general_knowledge"    // Common art history facts
  | "ai_inference"         // Generated/inferred by AI
  | "user_contributed"     // Community submissions
  | "unknown";             // Source not recorded

export interface ContentSource {
  type: SourceType;
  /** Specific source name (e.g., "Metropolitan Museum Collection API") */
  name: string;
  /** URL if available */
  url?: string;
  /** Date this source was accessed/verified */
  accessedAt: Date;
  /** Author/curator name if known */
  author?: string;
  /** Publication date if known */
  publishedAt?: Date;
}

// =============================================================================
// CONFIDENCE LEVELS
// =============================================================================

export type ConfidenceLevel =
  | "verified"    // Multiple authoritative sources agree
  | "high"        // Single authoritative source
  | "medium"      // Reputable but unverified
  | "low"         // Limited sources or dated info
  | "speculative" // AI inference or interpretation
  | "uncertain";  // Conflicting sources

export interface ConfidenceMetrics {
  level: ConfidenceLevel;
  /** 0-100 score for more granular sorting */
  score: number;
  /** Why this confidence level */
  reasoning: string;
  /** Factors that affect confidence */
  factors: ConfidenceFactor[];
}

export interface ConfidenceFactor {
  factor: string;
  impact: "positive" | "negative" | "neutral";
  weight: number;
}

// =============================================================================
// PROVENANCE
// =============================================================================

export interface ContentProvenance {
  /** Unique ID for this piece of content */
  contentId: string;
  /** What type of content this is */
  contentType: ContentType;
  /** The actual content/claim */
  content: string;
  /** Primary source */
  primarySource: ContentSource;
  /** Supporting sources */
  supportingSources: ContentSource[];
  /** Confidence assessment */
  confidence: ConfidenceMetrics;
  /** Freshness info */
  freshness: FreshnessInfo;
  /** When this record was created */
  createdAt: Date;
  /** When this record was last updated */
  updatedAt: Date;
  /** Has this been manually verified by a human? */
  humanVerified: boolean;
  /** Verification notes */
  verificationNotes?: string;
}

export type ContentType =
  | "object_title"
  | "object_date"
  | "object_artist"
  | "object_medium"
  | "object_dimensions"
  | "object_location"
  | "object_description"
  | "historical_fact"
  | "artist_biography"
  | "artistic_technique"
  | "cultural_context"
  | "interpretation"
  | "anecdote"
  | "museum_info"
  | "navigation_info";

// =============================================================================
// FRESHNESS
// =============================================================================

export interface FreshnessInfo {
  /** When was this last verified as current */
  lastVerifiedAt: Date;
  /** How often should this be re-verified */
  verificationIntervalDays: number;
  /** Is this content time-sensitive? */
  timeSensitive: boolean;
  /** Has this likely changed since last verification? */
  staleRisk: StaleRisk;
  /** Next verification due date */
  nextVerificationDue: Date;
}

export type StaleRisk = "low" | "medium" | "high";

// =============================================================================
// LANGUAGE ADAPTATION
// =============================================================================

export interface LanguageAdaptation {
  /** Confidence-based hedging phrases */
  hedging: HedgingConfig;
  /** How to cite sources in speech */
  citation: CitationConfig;
  /** Phrases for uncertainty */
  uncertaintyPhrases: Record<ConfidenceLevel, string[]>;
}

export interface HedgingConfig {
  /** When to add hedging language */
  thresholdScore: number;
  /** Hedging intensity by level */
  intensity: Record<ConfidenceLevel, "none" | "light" | "moderate" | "heavy">;
}

export interface CitationConfig {
  /** When to mention source */
  mentionSourceBelow: ConfidenceLevel;
  /** How to phrase source mentions */
  phrasings: string[];
}

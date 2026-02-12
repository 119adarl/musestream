/**
 * =============================================================================
 * CONTENT MODERATION — TYPE DEFINITIONS
 * =============================================================================
 *
 * Types for the AI-powered content moderation system.
 * Covers bias detection, profanity filtering, age-appropriateness,
 * fact-checking, source attribution, and human review workflows.
 *
 * Compliance: Trust & Safety best practices (Meta/Google playbooks).
 * =============================================================================
 */

// =============================================================================
// FLAG CATEGORIES
// =============================================================================

/** Moderation flag categories */
export type ModerationCategory =
  | "bias"                  // Political bias, religious stereotypes, cultural insensitivity
  | "sensitivity"           // Sensitive topics (war, death, colonialism, slavery)
  | "profanity"             // Slurs, hate speech, explicit language
  | "misinformation"        // Factually incorrect claims
  | "ungrounded"            // Claims not backed by any source
  | "age_inappropriate"     // Graphic violence, nudity, disturbing themes
  | "missing_attribution"   // Claims without source links
  | "stereotyping"          // Racial, gender, cultural stereotyping
  | "impersonation";        // AI claiming to be museum staff / authority

/** Severity of a moderation flag */
export type ModerationSeverity =
  | "block"    // Content MUST NOT be published (hate speech, slurs, dangerous misinformation)
  | "review"   // Content requires human review before publish
  | "warning"  // Auto-publishable but flagged for curator awareness
  | "info";    // Informational — no action required

/** Status of a moderation flag */
export type FlagStatus = "open" | "confirmed" | "dismissed" | "fixed";

// =============================================================================
// CONTENT REPORT (USER-SUBMITTED)
// =============================================================================

/** Reasons a visitor can report content */
export type ReportReason =
  | "inaccurate"
  | "offensive"
  | "biased"
  | "outdated"
  | "inappropriate"
  | "other";

/** Status of a content report */
export type ReportStatus =
  | "new"
  | "triaged"
  | "investigating"
  | "resolved"
  | "dismissed";

/** Action taken on a report */
export type ReportAction =
  | "content_updated"
  | "content_removed"
  | "no_action"
  | "escalated";

// =============================================================================
// MODERATION SCAN RESULT
// =============================================================================

/** A single moderation flag raised by the scanner */
export interface ModerationFlag {
  category: ModerationCategory;
  severity: ModerationSeverity;
  confidence: number;       // 0–1
  reason: string;           // Machine-readable reason code
  detail: string;           // Human-readable explanation
  spanStart?: number;       // Character offset in source text
  spanEnd?: number;         // Character offset in source text
  snippet?: string;         // The problematic text span (max 200 chars)
  suggestedFix?: string;    // Suggested replacement text
}

/** Result of a full moderation scan on a piece of content */
export interface ModerationScanResult {
  /** Did the content pass all moderation checks? */
  passed: boolean;

  /** Overall safety score 0–1 (1 = completely clean) */
  safetyScore: number;

  /** All flags raised */
  flags: ModerationFlag[];

  /** Blocking flags (content must not publish) */
  blockingFlags: ModerationFlag[];

  /** Review-required flags (needs human curator) */
  reviewFlags: ModerationFlag[];

  /** Warnings (can publish but curator should know) */
  warnings: ModerationFlag[];

  /** Timing */
  scanDurationMs: number;

  /** Which scanners ran */
  scannersRun: string[];
}

// =============================================================================
// AGE FILTER
// =============================================================================

/** Age mode for content filtering */
export type AgeMode = "kids" | "teen" | "adult" | "unrestricted";

/** Topics that are filtered in kids/teen modes */
export interface AgeFilterResult {
  ageMode: AgeMode;
  isAppropriate: boolean;
  flaggedTopics: string[];
  detail?: string;
}

// =============================================================================
// FACT-CHECK
// =============================================================================

/** Result of a fact-check against external sources */
export interface FactCheckResult {
  /** The claim that was checked */
  claim: string;

  /** Was the claim verified? */
  verified: boolean;

  /** Confidence 0–1 */
  confidence: number;

  /** Sources that corroborate or contradict */
  sources: FactCheckSource[];

  /** If contradicted, what the sources say instead */
  correction?: string;
}

/** A source used for fact-checking */
export interface FactCheckSource {
  name: string;
  url?: string;
  type: "wikidata" | "museum_api" | "wikipedia" | "scholarly" | "other";
  agrees: boolean;
  excerpt?: string;
}

// =============================================================================
// SOURCE ATTRIBUTION
// =============================================================================

/** Result of source attribution check */
export interface AttributionCheckResult {
  /** Total claims found in the text */
  totalClaims: number;

  /** Claims with valid source attribution */
  attributedClaims: number;

  /** Claims missing attribution */
  unattributedClaims: ClaimWithoutAttribution[];

  /** Ratio of attributed claims (0–1) */
  attributionRatio: number;

  /** Does it pass the minimum threshold? */
  passed: boolean;
}

/** A claim that lacks source attribution */
export interface ClaimWithoutAttribution {
  claim: string;
  spanStart: number;
  spanEnd: number;
  suggestedSource?: string;  // If we can guess a source
}

// =============================================================================
// CONTENT VERSION
// =============================================================================

/** Moderation status for a narration version */
export type NarrationModerationStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "requires_review";

/** A narration version record */
export interface NarrationVersionRecord {
  id: string;
  stopId: string;
  museumId: string;
  tourId?: string;
  version: number;
  parentVersionId?: string;
  narrationText: string;
  narrationSSML?: string;
  language: string;
  sources: Array<{ type: string; name: string; url?: string }>;
  provenanceScore: number;
  moderationStatus: NarrationModerationStatus;
  moderationFlags: ModerationFlag[];
  moderationScore?: number;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNotes?: string;
  isActive: boolean;
  isRolledBack: boolean;
  generatedBy: "ai" | "human" | "hybrid";
  editedBy?: string;
  createdAt: string;
}

// =============================================================================
// REVIEW QUEUE
// =============================================================================

/** An item in the curator review queue */
export interface ReviewQueueItem {
  id: string;
  contentType: string;
  contentId: string;
  museumId?: string;
  tourId?: string;

  /** The content text being reviewed */
  contentText: string;

  /** All moderation flags */
  flags: ModerationFlag[];

  /** User reports if any */
  reports: ContentReportSummary[];

  /** Fact-check results if available */
  factChecks?: FactCheckResult[];

  /** Current version info */
  version?: number;

  /** Priority (higher = more urgent) */
  priority: number;

  /** Status */
  status: "pending_review" | "in_review" | "approved" | "rejected" | "escalated";

  /** Timestamps */
  createdAt: string;
  assignedTo?: string;
}

/** Summary of a content report for the review queue */
export interface ContentReportSummary {
  reason: ReportReason;
  count: number;
  description?: string;
}

// =============================================================================
// MODERATION CONFIG
// =============================================================================

/** Configuration for the moderation pipeline */
export interface ModerationConfig {
  /** Enable/disable specific scanners */
  enableBiasCheck: boolean;
  enableProfanityFilter: boolean;
  enableAgeFilter: boolean;
  enableFactCheck: boolean;
  enableAttributionCheck: boolean;
  enableSensitivityCheck: boolean;

  /** Age mode for this request */
  ageMode: AgeMode;

  /** Minimum safety score to auto-approve (0–1) */
  autoApproveThreshold: number;

  /** Whether to auto-block content below this score */
  autoBlockThreshold: number;

  /** Museum-specific overrides (e.g., war museum allows war content) */
  museumContentPolicy?: MuseumContentPolicy;
}

/** Museum-specific content policy overrides */
export interface MuseumContentPolicy {
  /** Topics the museum explicitly allows (war museum allows "war_violence") */
  allowedTopics?: string[];

  /** Additional banned terms specific to this museum */
  additionalBannedTerms?: string[];

  /** Whether this museum requires stricter moderation */
  strictMode?: boolean;

  /** Custom profanity word list overrides */
  customProfanityList?: string[];
}

/** Default moderation configuration */
export const DEFAULT_MODERATION_CONFIG: ModerationConfig = {
  enableBiasCheck: true,
  enableProfanityFilter: true,
  enableAgeFilter: true,
  enableFactCheck: true,
  enableAttributionCheck: true,
  enableSensitivityCheck: true,
  ageMode: "adult",
  autoApproveThreshold: 0.85,
  autoBlockThreshold: 0.3,
};

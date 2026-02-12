/**
 * =============================================================================
 * COMPETITIVE INTELLIGENCE — TYPE DEFINITIONS
 * =============================================================================
 *
 * Data structures for tracking rival museum apps, market sizing,
 * sentiment analysis, and feature parity scoring.
 *
 * Data sources:
 *   - AppFollow API (App Store / Google Play metrics)
 *   - Web scraping (competitor websites, changelogs, blog posts)
 *   - UNWTO tourism data, Statista market reports
 *   - Museum directories (ArtsMIA, AAM, ICOM databases)
 *
 * Privacy / legal:
 *   - Only public data is collected (published reviews, public pages)
 *   - No personal data of competitor employees or users
 *   - Web scraping respects robots.txt
 *   - Reviews are aggregated, not individually stored
 * =============================================================================
 */

// =============================================================================
// COMPETITORS
// =============================================================================

/** Known competitor platforms */
export type CompetitorId =
  | "bloomberg_connects"
  | "smartguide"
  | "google_arts_culture"
  | "vox_city"
  | "izi_travel"
  | "acoustiguide"
  | "guide_id"
  | "detour"
  | "cuseum";

/** A competitor profile */
export interface CompetitorProfile {
  id: CompetitorId;
  name: string;
  website: string;
  /** App Store bundle ID */
  iosAppId?: string;
  /** Google Play package name */
  androidPackage?: string;
  /** Brief description */
  description: string;
  /** Parent company */
  parentCompany?: string;
  /** Founding year */
  foundedYear: number;
  /** Estimated headcount (range) */
  headcountRange?: string;
  /** Funding info */
  totalFunding?: string;
  /** Primary market (museums, cities, attractions) */
  primaryMarket: string;
  /** Revenue model */
  revenueModel: "freemium" | "b2b_saas" | "free" | "paid" | "enterprise";
  /** Last updated */
  lastUpdated: string;
}

// =============================================================================
// APP STORE METRICS
// =============================================================================

/** App store platform */
export type AppStorePlatform = "ios" | "android";

/** App store rating snapshot */
export interface AppStoreSnapshot {
  competitorId: CompetitorId;
  platform: AppStorePlatform;
  /** Date of snapshot */
  date: string;
  /** Average rating (1-5) */
  rating: number;
  /** Total number of ratings */
  ratingCount: number;
  /** Current version */
  currentVersion: string;
  /** Last update date */
  lastUpdateDate: string;
  /** App size in MB */
  sizeMb?: number;
  /** Rating distribution [1-star, 2-star, 3-star, 4-star, 5-star] */
  ratingDistribution: [number, number, number, number, number];
  /** Download estimate (from AppFollow/Sensor Tower) */
  estimatedDownloads?: string;
}

/** A single app review */
export interface AppReview {
  id: string;
  competitorId: CompetitorId;
  platform: AppStorePlatform;
  /** Reviewer display name (anonymized) */
  author: string;
  /** Star rating (1-5) */
  rating: number;
  /** Review title */
  title: string;
  /** Review body */
  body: string;
  /** Review date */
  date: string;
  /** App version at time of review */
  appVersion?: string;
  /** Detected language */
  language: string;
  /** NLP-extracted sentiment */
  sentiment?: ReviewSentiment;
}

// =============================================================================
// SENTIMENT ANALYSIS
// =============================================================================

/** Sentiment classification */
export type SentimentLabel = "positive" | "negative" | "neutral" | "mixed";

/** Extracted sentiment from a review */
export interface ReviewSentiment {
  /** Overall sentiment */
  label: SentimentLabel;
  /** Confidence score (0-1) */
  confidence: number;
  /** Detected topics/themes */
  topics: SentimentTopic[];
  /** Key phrases (complaints or praises) */
  keyPhrases: string[];
}

/** A recurring theme found in reviews */
export interface SentimentTopic {
  /** Topic name (normalized) */
  topic: string;
  /** Sentiment for this specific topic */
  sentiment: SentimentLabel;
  /** How many reviews mention this topic */
  mentionCount: number;
  /** Representative quotes */
  quotes: string[];
}

/** Aggregated sentiment for a competitor */
export interface SentimentSummary {
  competitorId: CompetitorId;
  period: string;
  totalReviews: number;
  sentimentBreakdown: Record<SentimentLabel, number>;
  /** Top pain points (negative topics sorted by frequency) */
  painPoints: SentimentTopic[];
  /** Top praises (positive topics sorted by frequency) */
  praises: SentimentTopic[];
  /** Net Promoter Score estimate (-100 to 100) */
  estimatedNPS: number;
  /** Overall trend vs previous period */
  trend: "improving" | "declining" | "stable";
}

// =============================================================================
// FEATURE PARITY
// =============================================================================

/** Feature categories */
export type FeatureCategory =
  | "core"           // Basic tour functionality
  | "audio"          // TTS, voice, audio quality
  | "personalization"// Adaptive tours, preferences
  | "offline"        // Offline capability
  | "social"         // Sharing, group tours
  | "accessibility"  // A11y features
  | "navigation"     // Wayfinding, AR, maps
  | "content"        // CMS, moderation
  | "analytics"      // Museum-side analytics
  | "monetization";  // Pricing, billing

/** Support level for a feature */
export type FeatureSupport =
  | "full"           // Fully implemented
  | "partial"        // Partially implemented
  | "planned"        // On roadmap
  | "none"           // Not available
  | "unknown";       // Cannot determine

/** A single feature comparison entry */
export interface FeatureComparison {
  /** Feature name */
  name: string;
  /** Feature category */
  category: FeatureCategory;
  /** Brief description */
  description: string;
  /** Support level per competitor (including MuseStream) */
  support: Record<CompetitorId | "musestream", FeatureSupport>;
  /** Weight (1-5) — how important this feature is */
  weight: number;
  /** Notes */
  notes?: string;
}

/** Complete feature parity matrix */
export interface FeatureParityMatrix {
  /** Last updated */
  lastUpdated: string;
  /** All features compared */
  features: FeatureComparison[];
  /** Overall scores per competitor (weighted) */
  scores: Record<CompetitorId | "musestream", number>;
  /** MuseStream's unique advantages */
  uniqueAdvantages: string[];
  /** Gaps where competitors lead */
  competitiveGaps: string[];
}

// =============================================================================
// PRICING
// =============================================================================

/** A competitor's pricing tier */
export interface PricingTier {
  name: string;
  priceMonthly?: number;
  priceAnnual?: number;
  currency: string;
  features: string[];
  limits?: Record<string, string | number>;
}

/** A competitor's pricing snapshot */
export interface PricingSnapshot {
  competitorId: CompetitorId;
  date: string;
  model: "free" | "freemium" | "paid" | "b2b_quote" | "per_museum";
  tiers: PricingTier[];
  /** For B2B: estimated per-museum cost */
  estimatedPerMuseumCost?: string;
  /** Source URL */
  sourceUrl?: string;
  /** Change from previous snapshot */
  changeFromPrevious?: string;
}

// =============================================================================
// MUSEUM PARTNERSHIPS
// =============================================================================

/** A museum's relationship with a competitor */
export interface MuseumPartnership {
  /** Museum name */
  museumName: string;
  /** City */
  city: string;
  /** Country */
  country: string;
  /** Annual visitors (estimated) */
  annualVisitors?: number;
  /** Which competitor platform(s) they use */
  platforms: CompetitorId[];
  /** Whether exclusive to one platform */
  exclusive: boolean;
  /** Whether MuseStream is present */
  museStreamPresent: boolean;
  /** Opportunity score (0-100) — higher = more attractive target */
  opportunityScore: number;
}

// =============================================================================
// MARKET SIZING
// =============================================================================

/** Market size data */
export interface MarketData {
  /** Year */
  year: number;
  /** Total Addressable Market (global museum tourism digital spend) */
  tam: MarketSize;
  /** Serviceable Addressable Market (museums that could use audio tours) */
  sam: MarketSize;
  /** Serviceable Obtainable Market (realistic capture in 3 years) */
  som: MarketSize;
  /** Key assumptions */
  assumptions: string[];
  /** Data sources */
  sources: string[];
}

export interface MarketSize {
  /** Revenue in USD */
  revenueUsd: number;
  /** Number of institutions */
  institutionCount: number;
  /** Number of end-users */
  userCount: number;
  /** YoY growth rate */
  growthRate: number;
}

// =============================================================================
// WHITE SPACE
// =============================================================================

/** An underserved museum (no digital tour yet) */
export interface WhiteSpaceOpportunity {
  /** Museum name */
  museumName: string;
  /** City */
  city: string;
  /** Country */
  country: string;
  /** Annual visitors */
  annualVisitors: number;
  /** Museum type (art, history, science, etc.) */
  museumType: string;
  /** Digital presence score (0-100) — lower = less digital */
  digitalPresenceScore: number;
  /** Known competitors present? */
  competitorsPresent: CompetitorId[];
  /** Opportunity priority */
  priority: "high" | "medium" | "low";
  /** Notes */
  notes?: string;
}

// =============================================================================
// COMPETITIVE REPORT
// =============================================================================

/** Monthly competitive intelligence report */
export interface CompetitiveReport {
  /** Report ID */
  id: string;
  /** Report period (e.g., "2026-02") */
  period: string;
  /** Generation date */
  generatedAt: string;
  /** Executive summary (3-5 sentences) */
  executiveSummary: string;
  /** Key findings (bullet points) */
  keyFindings: string[];
  /** App store metrics for all competitors */
  appStoreMetrics: AppStoreSnapshot[];
  /** Sentiment summaries */
  sentimentAnalysis: SentimentSummary[];
  /** Feature parity matrix */
  featureMatrix: FeatureParityMatrix;
  /** Pricing snapshots */
  pricing: PricingSnapshot[];
  /** Partnership changes */
  partnershipChanges: Array<{
    type: "gained" | "lost" | "new_competitor";
    museumName: string;
    competitorId: CompetitorId;
    date: string;
  }>;
  /** Market data */
  marketData: MarketData;
  /** White space opportunities (top 10) */
  whiteSpaceOpportunities: WhiteSpaceOpportunity[];
  /** Actionable recommendations for product roadmap */
  recommendations: Array<{
    priority: "critical" | "high" | "medium" | "low";
    title: string;
    rationale: string;
    effort: "small" | "medium" | "large";
    impact: "low" | "medium" | "high";
  }>;
}

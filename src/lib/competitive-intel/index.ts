/**
 * =============================================================================
 * COMPETITIVE INTELLIGENCE — PUBLIC API
 * =============================================================================
 */

// Types
export type {
  CompetitorId,
  CompetitorProfile,
  AppStorePlatform,
  AppStoreSnapshot,
  AppReview,
  ReviewSentiment,
  SentimentLabel,
  SentimentTopic,
  SentimentSummary,
  FeatureCategory,
  FeatureSupport,
  FeatureComparison,
  FeatureParityMatrix,
  PricingTier,
  PricingSnapshot,
  MuseumPartnership,
  MarketData,
  MarketSize,
  WhiteSpaceOpportunity,
  CompetitiveReport,
} from "./types";

// Competitor registry
export {
  COMPETITORS,
  getCompetitor,
  getAllCompetitors,
  getCompetitorsWithApps,
} from "./competitors";

// Data collectors
export {
  fetchAppStoreSnapshot,
  fetchAppReviews,
  collectAllAppStoreData,
  scrapeCompetitorChangelog,
  scrapePricingPage,
  getKnownPartnerships,
} from "./scrapers";
export type { WebChange } from "./scrapers";

// Sentiment analysis
export {
  analyzeReviewSentiment,
  aggregateSentiment,
} from "./sentiment";

// Feature parity matrix
export {
  FEATURE_COMPARISONS,
  buildFeatureMatrix,
} from "./feature-matrix";

// Market sizing & white space
export {
  estimateMarketSize,
  identifyWhiteSpace,
  rankOpportunities,
} from "./market-sizing";

// Report generator
export { generateMonthlyReport } from "./report-generator";

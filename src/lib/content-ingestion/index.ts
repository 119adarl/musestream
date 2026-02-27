/**
 * =============================================================================
 * CONTENT INGESTION MODULE
 * =============================================================================
 * Museum content ingestion pipeline with data sufficiency rules,
 * deduplication, quality scoring, and multi-source provider support.
 *
 * RULE: Tour generation MUST REFUSE if object count < 30
 */

// Types
export * from "./types";

// Sufficiency check
export {
  checkDataSufficiency,
  checkDataSufficiencyInMemory,
  formatSufficiencyError,
  checkUnifiedSufficiency,
  type UnifiedSufficiencyInput,
  type UnifiedSufficiencyResult,
  type ObjectCountSource,
} from "./sufficiency-check";

// Pipeline
export {
  runIngestionPipeline,
  getIngestionProvider,
  registerProvider,
  listProviders,
  getMuseumContent,
  needsSync,
  type PipelineResult,
} from "./pipeline";

// Deduplication
export {
  deduplicateObjects,
  bigramSimilarity,
  type DeduplicationResult,
  type DeduplicationMatch,
} from "./deduplication";

// Quality Scoring
export {
  scoreContentQuality,
  scoreIngestionResult,
  type QualityReport,
  type QualityDimension,
} from "./quality-scoring";

// Refresh Worker
export {
  runRefreshBatch,
  findStaleMuseums,
  type RefreshResult,
  type RefreshBatchResult,
} from "./refresh-worker";

// =============================================================================
// Providers
// =============================================================================

// API Providers (Tier 1 — highest trust)
export { aicIngestionProvider } from "./providers/aic-ingestion";
export { metIngestionProvider } from "./providers/met-ingestion";
export { rijksIngestionProvider } from "./providers/rijks-ingestion";
export { cooperHewittIngestionProvider } from "./providers/cooperhewitt-ingestion";
export { ngaIngestionProvider } from "./providers/nga-ingestion";

// IIIF Provider (Tier 2)
export {
  parseIIIFCollection,
  createIIIFProvider,
  extractLabel,
} from "./providers/iiif-parser";

// Web Scraper Fallback (Tier 3 — lowest trust, needs review)
export {
  createWebScraperProvider,
  fetchRobotsTxt,
  isPathAllowed,
  type ScraperConfig,
} from "./providers/web-scraper";

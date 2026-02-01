/**
 * =============================================================================
 * CONTENT INGESTION MODULE
 * =============================================================================
 * Museum content ingestion pipeline with data sufficiency rules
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
} from "./sufficiency-check";

// Pipeline
export {
  runIngestionPipeline,
  getIngestionProvider,
  listProviders,
  getMuseumContent,
  needsSync,
  type PipelineResult,
} from "./pipeline";

// Providers
export { aicIngestionProvider } from "./providers/aic-ingestion";
export { metIngestionProvider } from "./providers/met-ingestion";

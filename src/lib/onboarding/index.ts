/**
 * =============================================================================
 * ONBOARDING ACCELERATOR MODULE — Public API
 * =============================================================================
 *
 * Enterprise-grade museum onboarding automation.
 * Target: < 45 minutes from data upload to go-live.
 *
 * Pipeline:
 *   1. Source Detection    → Auto-detect data format & provider
 *   2. Field Mapping       → Auto-map source fields to our schema
 *   3. Dry-Run Ingestion   → Parse, validate, normalize without persisting
 *   4. Quality Report      → Score data across 5 quality dimensions
 *   5. Go-Live Checklist   → One-click readiness check for museum admins
 *
 * =============================================================================
 */

// Types
export type {
  DataSourceFormat,
  KnownAPIProvider,
  SourceDetectionResult,
  NormalizedExhibit,
  NormalizedGallery,
  FieldMapping,
  DryRunResult,
  FailedRecord,
  FieldCoverage,
  MissingFieldSuggestion,
  DuplicateGroup,
  QualityGrade,
  QualityReport,
  QualityDimension,
  QualityRecommendation,
  GoLiveChecklist,
  ChecklistItem,
  CheckStatus,
  AcceleratorSession,
  AcceleratorStage,
} from "./accelerator-types";

// Source Detection
export {
  detectFromURL,
  detectFromContent,
  autoMapFields,
  parseCSVLine,
  KNOWN_API_PATTERNS,
  FIELD_NAME_VARIANTS,
} from "./source-detector";

// Ingestion Engine
export { runDryIngestion } from "./ingestion-engine";

// Quality Report
export { generateQualityReport } from "./quality-report";

// Go-Live Checklist
export {
  generateGoLiveChecklist,
  getChecklistByCategory,
  getBlockingFailures,
  computeReadinessPercent,
  isWithinTimeTarget,
} from "./go-live-checklist";

/**
 * =============================================================================
 * B2B OPERATING SYSTEM — Museum partnership management
 * =============================================================================
 *
 * Modules:
 *   partner-lifecycle     Lead → pilot → onboarded → active → expansion
 *   admin-workflows       Content ingestion, approvals, publishing, roles
 *   partner-dashboard     KPIs, success metrics, health scoring, reporting
 *   contract-feature-flags Brand controls, data ownership, export, security
 *   qbr-reports           Automated quarterly business reviews
 *
 * =============================================================================
 */

// Partner lifecycle pipeline
export {
  type LifecycleStage,
  type TransitionTrigger,
  type StageDefinition,
  type AutomationTrigger,
  type PartnerRecord,
  type StageTransition,
  type PartnerContact,
  type DealValue,
  LIFECYCLE_STAGES,
  VALID_TRANSITIONS,
  isValidTransition,
  transitionPartner,
  getStage,
  daysInCurrentStage,
  isSLABreached,
  getPipelineSummary,
  createPartnerRecord,
} from "./partner-lifecycle";

// Admin workflows
export {
  type MuseumRole,
  type Permission,
  type IngestionStatus,
  type ContentType,
  type IngestionBatch,
  type ValidationResult,
  type ValidationError,
  type ProcessingResult,
  type ApprovalDecision,
  type ApprovalStep,
  type AuditEntry,
  type PublishingWindow,
  ROLE_PERMISSIONS,
  DEFAULT_APPROVAL_CHAINS,
  hasPermission,
  createIngestionBatch,
  submitBatch,
  recordProcessingResults,
  processApproval,
  scheduleForPublishing,
  publishBatch,
  getPendingApprovals,
} from "./admin-workflows";

// Partner dashboard
export {
  type KPICategory,
  type KPIAggregation,
  type KPITrend,
  type KPIDefinition,
  type KPIValue,
  type DashboardSnapshot,
  type TourPerformance,
  type DashboardInsight,
  type ReportCadence,
  type ReportConfig,
  type ReportRecipient,
  KPI_CATALOG,
  evaluateKPI,
  computeTrend,
  computeHealthScore,
  generateInsights,
  generateRecommendations,
  getAvailableKPIs,
  createDefaultReportConfig,
} from "./partner-dashboard";

// Contract feature flags & security
export {
  type FeatureFlagCategory,
  type ContractFeatureFlag,
  type TenantSecurityPolicy,
  type TenantIsolation,
  type DataResidencyConfig,
  type EncryptionConfig,
  type AccessControlConfig,
  type AuditConfig,
  type RetentionPolicy,
  type ExportManifest,
  type ExportDataset,
  CONTRACT_FEATURES,
  TIER_SECURITY_POLICIES,
  isFeatureEnabled,
  getEnabledFeatures,
  getLegalReviewRequired,
  createSecurityPolicy,
  validateDataAccess,
  checkDataResidency,
  generateExportManifest,
} from "./contract-feature-flags";

// QBR reports
export {
  type Quarter,
  type QBRReport,
  type QBRSections,
  type ExecutiveSummary,
  type EngagementReview,
  type SatisfactionReview,
  type RevenueReview,
  type ContentReview,
  type SLAComplianceReview,
  type BenchmarkReview,
  type ActionItem,
  type ExpansionOpportunity,
  type MetricWithTrend,
  generateQBR,
  advanceQBR,
  getQBRSchedule,
} from "./qbr-reports";

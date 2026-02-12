/**
 * =============================================================================
 * MUSEUM LAUNCH SPRINT — Public API
 * =============================================================================
 *
 * 14-day zero-to-launch sprint playbook for new museum integrations.
 *
 * Modules:
 *   sprint-plan       — Day-by-day sprint plan with owners and done criteria
 *   launch-checklist  — Done criteria checklist, QA scripts, device matrix
 *   launch-report     — 72h launch report template, v2 improvement plan
 *   reusable-playbook — Templatized playbook for scaling to 20+ museums
 *
 * =============================================================================
 */

// Sprint Plan
export {
  type SprintRole,
  type TaskStatus,
  type TaskPriority,
  type SprintPhase,
  type SprintTask,
  type SprintDay,
  type SprintConfig,
  generateSprintPlan,
  getTasksForDay,
  getTasksForPhase,
  getTasksForOwner,
  getBlockerTasks,
  getRoleWorkload,
  getGates,
  getSprintProgress,
} from "./sprint-plan";

// Launch Checklist
export {
  type CheckStatus,
  type CheckCategory,
  type LaunchCheckItem,
  type QAScript,
  type QAStep,
  type DeviceTestResult,
  type DeviceTest,
  LAUNCH_CHECKLIST,
  QA_SCRIPTS,
  DEVICE_MATRIX,
  DEVICE_TESTS,
  getBlockers,
  getChecksByCategory,
  isLaunchReady,
  getLaunchReadiness,
  getQAScript,
  getOnsiteScripts,
  totalOnsiteQAMinutes,
} from "./launch-checklist";

// Launch Report
export {
  type MetricTrend,
  type V2Priority,
  type FeedbackSource,
  type LaunchReport,
  type ExecutiveSummary,
  type VisitorMetrics,
  type QualityMetrics,
  type TechnicalMetrics,
  type ConversionMetrics,
  type PartnerMetrics,
  type FeedbackItem,
  type PostLaunchIssue,
  type V2Improvement,
  type LessonLearned,
  createLaunchReportTemplate,
  COMMON_V2_IMPROVEMENTS,
  COMMON_LESSONS,
  calculateLaunchHealth,
  getVerdict,
  feedbackSentimentBreakdown,
  getActionableFeedback,
  getOpenIssues,
  getV2ByPriority,
  totalV2Effort,
} from "./launch-report";

// Reusable Playbook
export {
  type MuseumArchetype,
  type DataReadiness,
  type SprintVariant,
  type IntakeQuestion,
  type SprintVariantConfig,
  type AutomationTarget,
  type ScalingMetric,
  type RiskLibraryEntry,
  type StaffingModel,
  INTAKE_QUESTIONS,
  SPRINT_VARIANTS,
  AUTOMATION_TARGETS,
  SCALING_METRICS,
  RISK_LIBRARY,
  STAFFING_MODELS,
  selectSprintVariant,
  getBlockingIntakeQuestions,
  getAutomationTargetsForLaunch,
  estimateTimeSaved,
  getRisksForArchetype,
  getStaffingModel,
  totalAutomationInvestmentDays,
  getScalingTarget,
} from "./reusable-playbook";

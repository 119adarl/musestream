/**
 * =============================================================================
 * i18n FRAMEWORK — Global expansion with language quality and cultural correctness
 * =============================================================================
 *
 * Seven modules:
 *   1. Locale Pipeline — Separate UI and content localization pipelines
 *   2. Narrative Policies — Locale-aware tone, formality, cultural sensitivity
 *   3. BiDi & Typography — RTL/LTR robustness, font fallback quality
 *   4. Translation QA — Automated checks + human review workflow
 *   5. Market Content — Market-specific onboarding and help
 *   6. Locale Quality Parity — Quality tracking by locale
 *   7. Launch Playbooks — Rollout plans for top 5 new locales
 *
 * =============================================================================
 */

// ── Locale Pipeline ──────────────────────────────────────────
export {
  type LocaleTier,
  type LocaleDefinition,
  type PipelineStatus,
  type UIPipelineStage,
  type ContentPipelineStage,
  LOCALE_REGISTRY,
  UI_PIPELINE_STAGES,
  CONTENT_PIPELINE_STAGES,
  getLocalesByTier,
  getRTLLocales,
  getTTSLocales,
  isLocaleSupported,
  getLocale,
  resolveLocale,
  getUIPipelineForTier,
  getContentPipelineForTier,
  estimateLocalizationEffort,
} from "./locale-pipeline";

// ── Narrative Policies ───────────────────────────────────────
export {
  type FormalityLevel,
  type ToneStyle,
  type HumorPolicy,
  type PacingStyle,
  type NarrativePolicy,
  type CulturalPolicy,
  type LinguisticRule,
  NARRATIVE_POLICIES,
  getNarrativePolicy,
  getCulturalPolicies,
  getLinguisticRules,
  getToneForAudience,
  estimateLocalizedLength,
  getLocalesWithSensitivity,
  usesRhetoricalQuestions,
} from "./narrative-policies";

// ── BiDi & Typography ────────────────────────────────────────
export {
  type ScriptType,
  type TextDirection,
  type BiDiRule,
  type FontFallbackChain,
  type TextExpansionRule,
  type RTLMirrorRule,
  type BiDiTestCase,
  BIDI_RULES,
  RTL_MIRROR_RULES,
  FONT_FALLBACK_CHAINS,
  TEXT_EXPANSION_RULES,
  BIDI_TEST_CASES,
  getFontChain,
  getExpansionRule,
  estimateExpandedLength,
  isRTL,
  getLogicalProperty,
  getPreloadFonts,
  generateFontCSS,
  validateBiDiMarkers,
} from "./bidi-typography";

// ── Translation QA ───────────────────────────────────────────
export {
  type QACheckSeverity,
  type QACheckCategory,
  type AutomatedQACheck,
  type QACheckResult,
  type GlossaryTerm,
  type ReviewWorkflowStage,
  type ReviewTicket,
  type ReviewComment,
  AUTOMATED_QA_CHECKS,
  GLOSSARY,
  REVIEW_WORKFLOW,
  runCheck,
  extractPlaceholders,
  runAllChecks,
  getChecksBySeverity,
  getAutoFixableChecks,
  getGlossaryTranslation,
  getReviewStages,
  estimateReviewTime,
} from "./translation-qa";

// ── Market Content ───────────────────────────────────────────
export {
  type MarketProfile,
  type OnboardingFlow,
  type OnboardingScreen,
  type HelpArticle,
  MARKET_PROFILES,
  ONBOARDING_FLOWS,
  HELP_ARTICLES,
  getMarketProfile,
  getOnboardingFlow,
  getHelpArticles,
  getHelpByCategory,
  hasLocalizedOnboarding,
  getMarketLocales,
} from "./market-content";

// ── Locale Quality Parity ────────────────────────────────────
export {
  type ParityStatus,
  type LocaleQualityMetric,
  type LocaleScorecard,
  type LocaleMetricScore,
  type QualityDashboardConfig,
  type DashboardAlert,
  type QualityIssue,
  QUALITY_METRICS,
  QUALITY_DASHBOARDS,
  computeParityStatus,
  computeMetricScore,
  buildLocaleScorecard,
  getMetric,
  getMetricsByFrequency,
  getDashboard,
} from "./locale-quality-parity";

// ── Launch Playbooks ────────────────────────────────────────
export {
  type LaunchPhase,
  type LocalePlaybook,
  type PlaybookPhase,
  type PlaybookRisk,
  LAUNCH_PLAYBOOKS,
  getPlaybook,
  getPlaybooksByPriority,
  getCurrentPhase,
  getHighRisks,
  getTotalExpansionEffort,
  checkPhaseReadiness,
} from "./launch-playbooks";

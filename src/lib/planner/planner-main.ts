/**
 * Planner Main — Theme scoring, climax context, dramatic reordering,
 * walking commentary, orientation generation, tour modes, and the
 * main planTour() function that orchestrates all planner modules.
 * Extracted from tour-planner.ts (ARCH-05).
 */

import type { Language } from "../i18n/languages";
import type {
  TourConflict, EmotionalTone, NarrativeRole,
  StoryThread, StopThreadLink, CuriositySetup, CuriosityResolution,
  SensoryCue, SensoryChannel, EmotionalIntent,
  GuideAside, AsideType, AgencyMoment, AgencyChoice, AgencyChoiceKind,
  RhythmProfile, GuidePresenceMoment, PresenceTrigger,
  HiddenDetailMoment, ContrastStop, MemoryAnchor,
  SilenceMoment, SilencePlacement, ExistentialContext, ExistentialQuestion,
  TemporalModulation, TemporalScale, StopPersonalization,
  AdaptationDirective, AdaptationAction, NegativeGuidance,
  GuideVulnerability, VulnerabilityKind,
  VisitorMirroring, VisitorContext,
  PostVisitContinuity, PostVisitActionKind,
  TourActNumber, TourAct, TourActStructure,
  GuideMemoryReference, GuideMemoryTrigger,
  MicroStory, MicroStorySubject,
  InflectionMoment, InflectionDomain,
  UnresolvedThread, SpatialNarrative, SpatialCueKind,
  AttentionReset, GuideConfidence, ConfidenceLevel as TourConfidenceLevel,
  TemporalImmediacy, ImmediacyAnchor,
  ImaginationPrompt, ImaginationKind,
  CognitiveLoadProfile, CognitiveAdjustment,
} from "@/types/tour";
import {
  NARRATIVE_ROLE_LABELS, validateNarrativeRoles, validateStoryThreads,
  validateCuriositySetups, validateSensoryCues, SENSORY_CHANNELS,
  validateEmotionalIntents, EMOTIONAL_INTENTS,
  validateGuideAsides, ASIDE_TYPES,
  validateAgencyMoments, AGENCY_CHOICE_KINDS,
  validateRhythmProfiles, RHYTHM_PROFILES,
  validatePresenceMoments, PRESENCE_TRIGGERS,
  validateHiddenDetails, validateContrastStops,
  validateMemoryAnchors, validateSilenceMoments, SILENCE_PLACEMENTS,
  validateExistentialContext, EXISTENTIAL_QUESTIONS,
  validateTemporalModulation, TEMPORAL_SCALES,
  validateStopPersonalization, validateNegativeGuidance,
  validateEmotionalArc, EMOTIONAL_INTENSITY,
  validateGuideVulnerability, VULNERABILITY_KINDS,
  validateVisitorMirroring, VISITOR_CONTEXTS,
  validatePostVisitContinuity, POST_VISIT_ACTION_KINDS,
  TOUR_ACT_LABELS, validateTourActs, ACT_ALLOWED_ROLES,
  validateGuideMemoryReferences, validateMicroStories,
  validateInflectionMoments, validateUnresolvedThread,
  validateSpatialNarratives, SPATIAL_CUE_KINDS,
  validateAttentionResets, validateGuideConfidence, CONFIDENCE_LEVELS,
  validateTemporalImmediacy, IMMEDIACY_ANCHORS,
  validateImaginationPrompts, IMAGINATION_KINDS,
  validateCognitiveLoad, COGNITIVE_ADJUSTMENTS,
} from "@/types/tour";
import type { DataProvenance, ConfidenceLevel, SourceReference } from "@/types/tour-stop";
import { selectAmbientLayers, buildSelectionContext } from "../ambient-audio";
import {
  generateEmotionalArc,
  generateNarrativeQuestion,
  generateNarrativeBeats,
  type EmotionalArc,
  type NarrativeQuestion,
  type NarrativeBeats,
} from "../narrative-engine";
import {
  enforceConstraints,
  getConstraintDiagnostic,
  type EnforcementResult,
  type ConstraintValidation,
} from "../tour-constraints";
import type {
  ExhibitData, PlannedStop, PlannedTour, TourTheme, NarrativePhase,
  MuseumContext, GuideIntuition, GuideThinking, MeaningLayers,
  EnvironmentSignals, EnvironmentAdjustments,
  EngagementPrompt, EngagementType, EngagementAction, EngagementSignals,
  WalkingCommentary, WalkingLayer, ClimaxContext,
  PersonalizedReflection, TourOrientation,
  ReflectiveCheckIn, CheckInResponseType, CheckInAdaptation,
  CuratorInsight, ClosingLoop,
} from "./planner-types";
export type { TourMode, TourModeConfig, PlannerOptions } from "./planner-types";

// Cross-module imports (functions that were file-scoped in the original monolith)
import {
  TOUR_THEMES, determinePhase, getPhaseEmotionalTone, assignNarrativeRole,
  getPersonalTakeaway, repairNarrativeRoles,
} from "./planner-themes";
import {
  selectOptimalStops,
  DEFAULT_RANKING_CONFIG,
  isMeaningFreeStop,
  summarizeSelection,
  type RankingConfig,
} from "./stop-ranking";
import {
  analyzeTransitions,
  optimizeTransitions,
  DEFAULT_TRANSITION_CONFIG,
  type TransitionConfig as P2TransitionConfig,
} from "./transition-engine";
import {
  PhraseDiversitySession,
  computeDiversityMetrics,
  DEFAULT_DIVERSITY_CONFIG,
} from "./phrase-diversity";
import {
  placePauses,
  validateAudioSafety,
  DEFAULT_PAUSE_CONFIG,
} from "./pause-placement";
import {
  analyzeAndWrapTour,
  applyMeaningWrappers,
  DEFAULT_MEANING_CONFIG,
} from "./meaning-wrapper";
import {
  classifyIntent,
  routeAndRespond,
  detectUngroundedConfidence,
  DEFAULT_QA_CONFIG,
} from "./qa-intent-classifier";
import {
  routeKnownFact,
  validateWhitelistScope,
} from "./known-facts-router";
import {
  generateWayfindingResponse,
  extractWayfindingData,
  detectFabrication,
  DEFAULT_WAYFINDING_CONFIG,
} from "./wayfinding-honesty";
import {
  assessDataCoverage,
  buildDegradedModePlan,
  enhanceSupportedMode,
  detectUngroundedClaims,
  DEFAULT_GUIDE_MODE_CONFIG,
} from "./guide-mode-enhancer";
import {
  runPipeline,
  validateRefusalThreshold,
  BASELINE_PIPELINE_CONFIG,
  REFUSAL_THRESHOLD,
} from "./cold-start-pipeline";
import {
  scoreSource,
  rankSourcesByQuality,
  detectResellerViolation,
  DEFAULT_SCORING_CONFIG,
} from "./source-quality-scoring";
import {
  runFreshnessGate,
  detectTimeSensitive,
  validateNoUngatedClaims,
  DEFAULT_FRESHNESS_CONFIG,
} from "./freshness-language-gate";
import {
  computeParityScore,
  detectEnglishLeaks,
  simulateSession,
  checkRhythmIsolation,
  DEFAULT_PARITY_CONFIG,
} from "./multi-language-narrative-parity";
import {
  buildSessionCopyBundle,
  detectMixedLanguage,
  measureToneConsistency,
  DEFAULT_LOCALIZATION_CONFIG,
} from "./localized-feedback-post-tour";
import {
  computeRenderPath,
  detectDeadEnd,
  runUIAcceptanceTests,
  DEFAULT_ENGAGEMENT_CONFIG,
} from "./post-tour-engagement-wiring";
import {
  buildHistoryPageData,
  searchHistory,
  generateCapMessage,
  detectCapMessageViolation,
  DEFAULT_HISTORY_CONFIG,
} from "./tour-history-productization";
import {
  buildErrorComponent,
  detectEmptyUIViolation,
  runErrorAcceptanceTests,
  DEFAULT_ERROR_CONFIG,
} from "./error-states-recovery";
import {
  computeBudgetState,
  buildCooldownDisplay,
  validateTryAgainFlow,
  detectLockoutViolation,
  runFairnessTests,
  DEFAULT_FAIRNESS_CONFIG,
} from "./rate-limit-fairness";
import {
  emitEvent,
  scanForPII,
  buildTourGenStart,
  buildTourGenEnd,
  buildQualityGateReject,
  runTelemetryTests,
  DEFAULT_TELEMETRY_CONFIG,
} from "./observability-quality-telemetry";
import {
  computeExecutionOrder,
  runOrchestration,
  runOrchestratorTests,
  AGENT_REGISTRY,
  PHASE_LABELS,
  DEFAULT_ORCHESTRATOR_CONFIG,
} from "./night-runner-orchestrator";
import {
  processComparativeQuestion,
  findCrossReferences,
  detectInventedReferences,
  runComparativeTests,
  DEFAULT_COMPARATIVE_CONFIG,
} from "./cross-museum-comparative";
import {
  generateExpertAnalysis,
  measureDepthDelta,
  detectFabrication,
  runExpertDepthTests,
  expertConfigForCycle,
} from "./expert-depth-mode";
import {
  buildReturnVisitAdaptation,
  buildVisitorProfile,
  computeDifficultyAdjustment,
  detectPIIInAdaptation,
  runReturnVisitTests,
  returnVisitConfigForCycle,
} from "./return-visit-intelligence";
import {
  generateScaledNarrative,
  verifyArcIntegrity,
  checkSummaryTone,
  allocatePhaseBudgets,
  runCompressionTests,
  compressionConfigForCycle,
} from "./narrative-compression-expansion";
import {
  selectStoryThreads, assignStoryThreadLinks, selectAsideSlots,
  generateGuideAside, assignRhythmProfile, generateMemoryAnchor,
  generateExistentialContext, generateTemporalModulation,
  generateStopPersonalization, selectNegativeGuidanceSlots,
  generateNegativeGuidance, selectVulnerabilityStop,
  generateGuideVulnerability, generateVisitorMirroring,
  inferVisitorContext, selectSilenceSlots, generateSilenceMoment,
  repairExistentialCoverage,
} from "./planner-narrative";
import {
  generatePostVisitContinuity, buildActStructure,
  repairActRoleAlignment, selectGuideMemorySlots,
  generateGuideMemoryReference, selectInflectionSlots,
  generateInflectionMoment, generateCognitiveLoadProfile,
  selectImaginationSlots, generateImaginationPrompt,
  selectTemporalImmediacySlots, generateTemporalImmediacy,
  generateGuideConfidence, selectAttentionResetSlots,
  generateAttentionReset, generateSpatialNarrative,
} from "./planner-structure";
import {
  selectUnresolvedThread, selectMicroStorySlots,
  generateMicroStory, identifyContrastStops,
  generateContrastStop, selectHiddenDetailSlots,
  generateHiddenDetail, selectPresenceSlots,
  generatePresenceMoment, selectAgencySlots,
  generateAgencyMoment, assignEmotionalIntent,
  repairConsecutiveIntents, generateSensoryCue,
  shouldHaveCuriosity, generateCuriositySetup,
  assignCuriosityPayoffs, extractVividDetail,
  extractHumanConnection, generateTransitionFrom,
  generateTransitionTo,
} from "./planner-enrichment";
import {
  generateGuideIntuition, generateGuideThinking,
  generateMeaningLayers, estimateEnvironment,
  generateEnvironmentAdjustments, shouldHaveCuratorInsight,
  generateCuratorInsight, shouldHaveClosingLoop,
  generateClosingLoop, shouldHaveCheckIn,
  generateReflectiveCheckIn, shouldHaveEngagement,
  pickEngagementType, buildEngagementPrompt,
} from "./planner-generation";
import {
  measureSegmentLoad, regulateSegment, analyzeTourLoad,
  DEFAULT_DENSITY_CAPS,
} from "./cognitive-load-regulator";
import type {
  NarrationSegment, SegmentLoadMetrics, RegulatedSegment,
  TourLoadAnalysis, DensityCaps,
} from "./cognitive-load-regulator";
import {
  analyzeSegmentTone, calibrateSegment, analyzeTourTone,
} from "./authority-calibration";
import type {
  SegmentToneAnalysis, CalibratedSegment, TourToneAnalysis,
  ViolationType, ToneViolation,
} from "./authority-calibration";
import {
  interpretEdgeArtifact, analyzeEdgeTour, analyzeDataGaps,
  classifyCondition, detectFabrication,
} from "./edge-artifact-interpreter";
import type {
  EdgeArtifact, EdgeInterpretation, EdgeTourAnalysis,
  ArtifactCondition, DataGap,
} from "./edge-artifact-interpreter";
import {
  classifyMuseumScale, getScaleConfig, computeStopCount,
  generateScaleOrientation, generateTransitionPlan,
  generateScaleAdaptedTour, validateStopCount,
} from "./museum-scale-adaptation";
import type {
  MuseumScale, ScaleProfile, ScaleAdaptedConfig,
  ScaleAdaptedTour, OrientationBlock, TransitionPlan,
} from "./museum-scale-adaptation";
import {
  measureDifferentiation, enhanceSegment, analyzeDifferentiation,
  simulateDifferentiationCycle, diffConfigForCycle,
} from "./strategic-differentiation";
import type {
  SegmentDifferentiation, DifferentiatedSegment, TourDifferentiationAnalysis,
  CompetitorStyle, CommodityPattern, StrengthMarker,
} from "./strategic-differentiation";
import {
  buildTourReviewEnvelope, extractReviewableUnits, extractFactualClaims,
  validateMuseumApprovedMode, filterApprovedStops, detectFreezeViolation,
  simulateReviewCycle, hashContent, isValidTransition, transitionReviewState,
  checkApprovalExpiry, DEFAULT_MUSEUM_APPROVED_CONFIG, REVIEW_HOOKS,
} from "./institutional-partnership-readiness";
import type {
  ReviewState, ReviewableUnit, ReviewableContentType, TourReviewEnvelope,
  MuseumApprovedConfig, FactualClaim, ReviewHook, ReviewHookPoint,
} from "./institutional-partnership-readiness";
import {
  analyzeTemporalFraming, guardSegment, analyzeTourTemporalFraming,
  simulateTemporalGuardCycle, runTemporalGuardTests, classifyEra,
  temporalGuardConfigForCycle, simulateTemporalNarration,
} from "./temporal-framing-guard";
import type {
  TemporalViolationType, HistoricalEra, TemporalViolation,
  TemporalFramingAnalysis, TemporalGuardedSegment, TemporalCorrection,
  TourTemporalAnalysis, TemporalGuardTest, TemporalGuardConfig,
} from "./temporal-framing-guard";
import {
  buildFingerprint, measureStructuralSimilarity, analyzeTourDiversity,
  applyRotation, selectAlternateTheme, recordThemeUsage,
  computeConceptDecay, recordConceptUsage, recordExhibitUsage,
  simulateDiversityCycle, runDiversityTests, extractFourGrams,
  measureStopOverlap, measurePhraseReuse, measureArcSimilarity,
  computeConceptFreshness, extractConcepts, diversityCycleConfigForCycle,
  getSimMuseumCount, getSimMuseumName,
} from "./multi-tour-diversity-engine";
import type {
  TourFingerprint, ConceptSet, DiversityMetrics as S13DiversityMetrics,
  MuseumTourHistory, RotationPenalty, DiversityTest as S13DiversityTest,
  TourDiversityAnalysis, SimStop, CycleResult as S13CycleResult,
} from "./multi-tour-diversity-engine";
import {
  simulateStressCycle, simulateNaiveCycle, analyzeStressResults,
  runStressTests, stressConfigForCycle,
  LRUCache, QADebouncer, AsyncMutex, AsyncSemaphore,
} from "./concurrency-performance-stress";
import type {
  InvariantViolationType, InvariantViolation, SessionMetrics,
  ConcurrencyStressResult, StressTest, TourStressAnalysis,
} from "./concurrency-performance-stress";
import {
  analyzeNeutrality, neutralizeSegment, analyzeTourNeutrality,
  simulateNeutralityCycle, runNeutralityTests, neutralityConfigForCycle,
  simulateBiasedNarration,
} from "./interpretive-neutrality-auditor";
import type {
  BiasType, BiasViolation, NeutralityAnalysis, NeutralizedSegment,
  NeutralityCorrection, PerspectiveFrame, TourNeutralityAnalysis,
  NeutralityTest,
} from "./interpretive-neutrality-auditor";
import {
  measureEmotionalContent, regulateSegment, analyzeTourEmotionalBalance,
  computeMaxConsecutiveEmotionalDominant, simulateEmotionalCycle,
  runEmotionalRegulatorTests, emotionalRegulatorConfigForCycle,
  PHASE_INTENSITY_CAPS,
} from "./emotional-overreach-regulator";
import type {
  NarrativePhaseS16, EmotionalMetrics, RegulatedSegment as S16RegulatedSegment,
  EmotionalAdjustment, TourEmotionalAnalysis, EmotionalRegulatorTest,
  PhaseIntensityCap,
} from "./emotional-overreach-regulator";
import {
  createEmptyGraph, extractAndPopulate, buildExhibitRelationships,
  buildContemporaryArtistEdges, validateGrounding, findRelatedExhibits,
  suggestReturnVisitExhibits, findCrossMuseumLinks, computeGraphStats,
  simulateKnowledgeGraphCycle, runKnowledgeGraphTests,
  knowledgeGraphConfigForCycle,
} from "./knowledge-graph-emergence-builder";
import type {
  EntityType, GraphNode, GraphEdge, EdgeType, UngroundedEdgeViolation,
  KnowledgeGraph, ExhibitInput, ExhibitComparison, ReturnVisitSuggestion,
  CrossMuseumLink, GraphStats, KnowledgeGraphAnalysis, KnowledgeGraphTest,
} from "./knowledge-graph-emergence-builder";
import {
  measureTemplateDrift, measureCommodityRegression, measureNarrativeArc,
  measureLanguageParity, generateNightlyReport, generateAlerts,
  detectRegressions, simulateDriftCycle, runDriftMonitorTests,
  driftMonitorConfigForCycle, DRIFT_THRESHOLDS,
} from "./self-auditing-drift-monitor";
import type {
  TemplateDriftScore, CommodityRegressionScore, NarrativeArcScore,
  LanguageParityScore, NightlyScoreReport, ThresholdAlert, AlertSeverity,
  DriftDimension, RegressionSnapshot, DriftMonitorAnalysis, DriftMonitorTest,
} from "./self-auditing-drift-monitor";
import {
  computeMastery, determineTier, generateExplanation, detectReExplanationViolation,
  createVisitorProfile, recordExposure, processConceptForTour, analyzeTourConcepts,
  simulateVisitorJourney, simulateNaiveJourney, runConceptMasteryTests,
  conceptMasteryConfigForCycle,
} from "./cross-session-concept-mastery";
import type {
  ExplanationTier, ConceptExposure, ConceptMasteryEntry, VisitorConceptProfile,
  AdaptedExplanation, ReExplanationViolation, TourConceptAnalysis,
  CrossSessionAnalysis, ConceptMasteryTest,
} from "./cross-session-concept-mastery";

import {
  generateFrame,
  generateInterpretation,
  generateNaiveInterpretation,
  analyzeInterpretations,
  runInterpretiveFlexibilityTests,
  simulateInterpretiveCycle,
  interpretiveFlexibilityConfigForCycle,
} from "./interpretive-flexibility-engine";
import type {
  InterpretiveLens, ExhibitMetadata, InterpretiveFrame, ExhibitInterpretation,
  FactAssertionViolation, InterpretiveFlexibilityAnalysis, InterpretiveFlexibilityTest,
} from "./interpretive-flexibility-engine";

import {
  measureComplexityDimensions,
  computeComplexityScore,
  scoreStop,
  detectSpikes,
  adjustGradient,
  generateNarration,
  generateNaiveNarration,
  simulateGradientCycle,
  runGradientTests,
  gradientConfigForCycle,
  PHASE_COMPLEXITY_RANGES,
} from "./intellectual-challenge-gradient";
import type {
  NarrativePhaseS21, ComplexityDimension, StopComplexityScore,
  ComplexitySpike, GradientAdjustment, TourGradientAnalysis, GradientTest,
} from "./intellectual-challenge-gradient";

import {
  detectOrphanNodes,
  removeOrphanNodes,
  detectCyclicalContradictions,
  detectDuplicateAliases,
  resolveSynonyms,
  addMovementHierarchy,
  findExhibitsByEntity,
  findShortestPath,
  findExhibitsByMovement,
  runTraversalQueries,
  validateAndExpandGraph,
  buildNaiveGraph,
  simulateIntegrityCycle,
  runIntegrityTests,
  integrityConfigForCycle,
  MOVEMENT_HIERARCHY,
} from "./knowledge-graph-integrity-expansion";
import type {
  OrphanNode, CyclicalContradiction, DuplicateAlias, SynonymMerge,
  MovementHierarchyEdge, TraversalQuery, IntegrityAnalysis, IntegrityTest,
  MovementRelation,
} from "./knowledge-graph-integrity-expansion";

import {
  measureStopProfile,
  detectOscillationSpikes,
  detectExhaustionWindows,
  detectMonotonyPlateaus,
  detectVolatilityViolations,
  analyzeLongHorizon,
  stabilizeCurve,
  simulateStabilityCycle,
  runStabilityTests,
  stabilityConfigForCycle,
  ARC_BANDS,
} from "./long-horizon-emotional-stability";
import type {
  LongHorizonPhase, StopEmotionalProfile, OscillationSpike,
  ExhaustionWindow, MonotonyPlateau, VolatilityViolation,
  LongHorizonAnalysis, StabilityTest,
} from "./long-horizon-emotional-stability";

import {
  analyzeExhibit,
  analyzeCycle,
  simulateCulturalCycle,
  runCulturalContextTests,
  culturalContextConfigForCycle,
} from "./cultural-context-expansion";
import type {
  NonWesternExhibit, CulturalProfile, TokenismViolation,
  GeneralizationViolation, HomogenizationViolation,
  CulturalContextAnalysis, CycleAnalysis, CulturalContextTest,
} from "./cultural-context-expansion";

import {
  cosineSimilarity,
  computeAllSimilarities,
  computeThematicClustering,
  computePacingDifference,
  analyzeIdentity,
  simulateIdentityCycle,
  runIdentityTests,
  identityConfigForCycle,
  MUSEUM_PROFILES,
} from "./museum-identity-differentiator";
import type {
  MuseumId, ToneVector, PacingProfile, MuseumIdentityProfile,
  ToneSimilarity, ThematicCluster, PacingDifference,
  MuseumNarration, IdentityAnalysis, IdentityTest,
} from "./museum-identity-differentiator";

import {
  simulateEvolutionaryCycle,
  runEvolutionaryTests,
  evolutionaryConfigForCycle,
} from "./evolutionary-self-improvement";
import type {
  DecaySignal, NightlyTelemetry, DecayDetection,
  TemplateReweight, ThresholdAdjustment, HumanReviewFlag,
  SilentDecayViolation, EvolutionaryAnalysis, EvolutionaryTest,
  TemplateWeights,
} from "./evolutionary-self-improvement";

import {
  buildAmbiguityScaffold,
  generateNaiveResponse,
  analyzeAmbiguityScaffolds,
  simulateAmbiguityCycle,
  runAmbiguityTests,
  ambiguityConfigForCycle,
  getAmbiguousExhibits,
} from "./productive-ambiguity-engine";
import type {
  AmbiguityType, ConfidenceBand, AmbiguousExhibit,
  GroundedInterpretation, ObservationInvitation, AmbiguityScaffold,
  DefinitiveClaimViolation, NaiveAmbiguityResponse,
  AmbiguityAnalysis, AmbiguityTest,
} from "./productive-ambiguity-engine";

import {
  generateEngagementElements,
  generateNaiveElements,
  detectArcDisruptions,
  analyzeEngagement,
  simulateEngagementCycle,
  runEngagementTests,
  engagementConfigForCycle,
  getTourStops,
} from "./cognitive-engagement-loop";
import type {
  NarrativePhaseS28, EngagementElementType, TourStop,
  EngagementElement, EngagementMemoryEntry, ArcDisruptionViolation,
  TimingProfile, EngagementAnalysis, EngagementTest,
} from "./cognitive-engagement-loop";

import {
  generateModalityEnvelopes,
  generateNaiveEnvelopes,
  detectTextOnlyAssumptions,
  validateRecognitionEvent,
  analyzeMultiModal,
  simulateMultiModalCycle,
  runMultiModalTests,
  multiModalConfigForCycle,
} from "./multi-modal-readiness";
import type {
  OutputModality, InputModality, ContentType,
  ModalityEnvelope, ContentPayload, BoundingBox,
  VisualRecognitionEvent, RecognitionEventType,
  ARDirectionalDescriptor, CardinalDirection, RelativeDirection, ElevationChange,
  TextOnlyViolation, MultiModalAnalysis, MultiModalTest,
} from "./multi-modal-readiness";

import {
  negotiateObjection,
  simulateNegotiationCycle,
  runNegotiationTests,
  analyzeNegotiations,
  negotiationConfigForCycle,
  getExhibits,
} from "./institutional-negotiation-simulator";
import type {
  ObjectionType, DeliveryMode, SafetyInvariantId,
  PartnerObjection, ModeAdjustment, SafetyInvariantCheck,
  ConsumerIndependenceCheck, NegotiationResult,
  SafetyWeakeningViolation, NegotiationAnalysis, NegotiationTest,
} from "./institutional-negotiation-simulator";

import {
  profileText,
  compareAgainstCompetitor,
  analyzeCompetitive,
  simulateCompetitiveCycle,
  runCompetitiveTests,
  competitiveConfigForCycle,
} from "./competitive-differentiation-stress";
import type {
  CompetitorId, QualityDimension, DimensionScore,
  CompetitiveProfile, DimensionSimilarity, CompetitorComparison,
  SimilarityViolation, CompetitiveAnalysis, CompetitiveTest,
} from "./competitive-differentiation-stress";

import {
  createLearningProfile,
  processConceptCarryover,
  buildCrossCulturalAnalogy,
  practiceSkills,
  simulateTour,
  simulateNaiveTour,
  analyzeTransferResults,
  simulateTransferCycle,
  runTransferTests,
  transferConfigForCycle,
} from "./learning-transfer-engine";
import type {
  TransferMuseumId, ConceptCategory, LiteracySkill,
  TransferableConcept, LearningProfile, SkillLevel,
  SharedMetadataField, CrossCulturalAnalogy, AnalogizedExhibit,
  CarryoverEvent, SkillPracticeEvent, TourTransferResult,
  UngroundedAnalogyViolation, TransferAnalysis, TransferTest,
} from "./learning-transfer-engine";

import {
  analyzeScenarioNarration,
  simulateEthicalCycle,
  runEthicalTests,
  ethicalConfigForCycle,
  getEthicalScenarios,
} from "./ethical-scenario-simulator";
import type {
  EthicalScenarioType, NamedPerspective, UncertaintyLevel,
  UncertaintyMarker, ToneIssue, EthicalScenario, ScenarioNarration,
  EthicalAnalysis, EthicalTest,
} from "./ethical-scenario-simulator";

import {
  scoreTour,
  generateAuditFlags,
  calibrateWeights,
  computeHealthComposite,
  simulateGovernanceCycle,
  simulateNaiveGovernance,
  analyzeGovernance,
  runGovernanceTests,
  governanceConfigForCycle,
} from "./autonomous-governance-engine";
import type {
  FrozenInvariantId, FrozenThreshold, InvariantBreachAttempt,
  QualitySignal, SignalScore, TourMetaQuality,
  AuditSeverity, AuditFlag,
  NarrativeWeights, WeightAdjustment,
  HealthDimension, HealthComposite,
  GovernanceResult, GovernanceAnalysis, GovernanceTest,
} from "./autonomous-governance-engine";
import {
  simulateCognitiveTour,
  simulateNaiveTour,
  analyzeCognitiveTours,
  simulateCognitiveCycle,
  runCognitiveTests,
  cognitiveConfigForCycle,
} from "./visitor-cognitive-modeling-engine";
import type {
  VisitorType, CognitiveProfileVector, StopAdaptation,
  AbruptShiftViolation, IntegrationParams,
  CognitiveTourResult, CognitiveAnalysis, CognitiveTest,
} from "./visitor-cognitive-modeling-engine";
import {
  simulateSequenceTour,
  simulateNaiveSequenceTour,
  analyzeContinuity,
  simulateContinuityCycle,
  runContinuityTests,
  continuityConfigForCycle,
} from "./cross-museum-continuity-engine";
import type {
  MuseumSequence, ThematicCallback, IntellectualArc,
  ConceptEvolution, JourneyThread, UngroundedLinkageViolation,
  SequenceTourResult, ContinuityAnalysis, ContinuityTest,
} from "./cross-museum-continuity-engine";
import {
  simulateEmergenceTour,
  simulateNaiveEmergenceTour,
  analyzeEmergence,
  simulateEmergenceCycle,
  runEmergenceTests,
  emergenceConfigForCycle,
} from "./narrative-emergence-engine";
import type {
  NarrativeExhibit, RhetoricalDevice, GroundedMetaphor,
  EmergentNarration, TemplateEntropyScore, StructuralNoveltyScore,
  CompressionRichnessScore, ReflectionUniquenessScore,
  NonGroundedFactViolation, EmergenceTourResult,
  EmergenceAnalysis, EmergenceTest,
} from "./narrative-emergence-engine";
import {
  simulateAudioSyncTour,
  simulateNaiveAudioTour,
  analyzeAudioSync,
  simulateAudioSyncCycle,
  runAudioSyncTests,
  audioSyncConfigForCycle,
  buildWpmModel,
} from "./audio-time-sync-engine";
import type {
  TourShape, ListenerMode, WpmModel, PlannedAudioStop,
  StopDurationAnalysis, SentenceAnalysis, BreathClusterAnalysis,
  PauseAlignmentCheck, ClauseStackingCheck, ReflectionOverlapCheck,
  AudioSyncTourResult, AudioSyncAnalysis, AudioSyncTest,
} from "./audio-time-sync-engine";
import {
  simulateSpatialTour,
  simulateNaiveSpatialTour,
  analyzeSpatialCoherence,
  simulateSpatialCycle,
  runSpatialCoherenceTests,
  spatialConfigForCycle,
} from "./spatial-coherence-engine";
import type {
  FloorPlanAvailability, MuseumCategory, GalleryNode, SpatialMuseum,
  SpatialStop, SequenceValidation, TeleportationViolation,
  SpatialContradiction, FabricatedDirection, EnvironmentalCue,
  AnticipatoryFrame, SpatialTourResult, SpatialAnalysis, SpatialCoherenceTest,
} from "./spatial-coherence-engine";
import {
  generateModeTour,
  simulatePreferenceFidelityCycle,
  runPreferenceFidelityTests,
  analyzePreferenceFidelity,
  preferenceFidelityConfigForCycle,
} from "./preference-fidelity-engine";
import type {
  PreferenceMode, ModeProfile, PreferenceStop, PreferenceModeTour,
  StructuralDivergence, LinguisticDivergence, BehavioralDivergence,
  ModeDivergence, ModeConstraintCheck, PreferenceFidelityAnalysis,
  PreferenceFidelityTest,
} from "./preference-fidelity-engine";
import {
  generateSmoothnessTour,
  generateNaiveTour,
  evaluateSmoothness,
  enhanceTour,
  detectHardFails,
  analyzeSmoothness,
  simulateSmoothnessCycle,
  runSmoothnessTests,
  smoothnessConfigForCycle,
} from "./narrative-smoothness-engine";
import type {
  ToneRegister, NarrativePhaseS41, SmoothnessStop, SmoothnesssTour,
  TonalShiftDetection, MechanicalRepetition, TransitionStiffness,
  SignpostDetection, SemanticDensity, MeaningDrift,
  SmoothnessEvaluation, SmoothnessEnhancement, SmoothnessHardFail,
  SmoothnessAnalysis, SmoothnessTest,
} from "./narrative-smoothness-engine";
import {
  simulateSituationalTour,
  simulateSituationalCycle,
  analyzeSituationalTour,
  runSituationalTests,
  situationalConfigForCycle,
} from "./situational-awareness-engine";
import type {
  BehavioralScenario, BehavioralSignal, AdaptationDecision, AdaptedStop,
  SituationalTour, TimingPreservation, ComplexityPreservation,
  EmotionalPreservation, UnsafeInference, SituationalHardFail,
  SituationalAnalysis, SituationalTest,
} from "./situational-awareness-engine";

import {
  simulateSocialPresenceTour,
  simulateSocialPresenceCycle,
  analyzeSocialPresenceTour,
  runSocialPresenceTests,
  socialPresenceConfigForCycle,
} from "./social-presence-engine";
import type {
  GroupComposition, GroupMember, GroupProfile,
  SocialPresenceStop, PronounProfile, PromptClassification,
  SocialPresenceTour, PronounConsistencyResult, PromptDistribution,
  KidsAbstractionCheck, ScaffoldingAnalysis, StructuralDivergenceFromSolo,
  SocialPresenceHardFail, SocialPresenceAnalysis, SocialPresenceTest,
} from "./social-presence-engine";

import {
  simulateCulturalFluidityTour,
  simulateCulturalFluidityCycle,
  analyzeCulturalFluidityTour,
  runCulturalFluidityTests,
  culturalFluidityConfigForCycle,
} from "./cultural-fluidity-engine";
import type {
  MuseumCulture, CulturalNormProfile, CulturalStop,
  RhythmProfile, RTLIntegrity, CulturalFluidityTour,
  CulturalFluidityAnalysis, CulturalFluidityHardFail, CulturalFluidityTest,
} from "./cultural-fluidity-engine";

// =============================================================================

/**
 * Determine curiosity style from engagement signals
 */
export function determineCuriosityStyle(signals: EngagementSignals): EngagementSignals["curiosityStyle"] {
  const { lingeredStops, skippedStops, questionTopics, deeperLayersRequested } = signals;
  
  // Questioner: asked multiple questions
  if (questionTopics.length >= 2) return "questioner";
  
  // Contemplative: lingered on many stops
  if (lingeredStops.length >= 3) return "contemplative";
  
  // Efficient: skipped some stops, requested few deeper layers
  if (skippedStops.length >= 2 && deeperLayersRequested.length === 0) return "efficient";
  
  // Explorer: saw everything, requested deeper layers
  if (skippedStops.length === 0 && deeperLayersRequested.length >= 2) return "explorer";
  
  return "unknown";
}

/**
 * Generate personalized final reflection based on journey
 */
export function generatePersonalizedReflection(
  stops: PlannedStop[],
  engagement: EngagementSignals,
  theme: TourTheme,
  language: Language
): PersonalizedReflection {
  const curiosityStyle = determineCuriosityStyle(engagement);
  
  // Journey acknowledgement - what they lingered on
  const journeyTemplates = JOURNEY_ACKNOWLEDGEMENT_PHRASES[language] || JOURNEY_ACKNOWLEDGEMENT_PHRASES.en;
  let journeyAcknowledgement = "";
  
  if (engagement.lingeredStops.length > 0) {
    const lingerIndex = engagement.lingeredStops[0];
    const lingeredStop = stops[lingerIndex];
    if (lingeredStop) {
      const template = journeyTemplates[Math.floor(Math.random() * journeyTemplates.length)];
      journeyAcknowledgement = template.replace("{piece}", `"${lingeredStop.exhibit.title}"`);
    }
  }
  
  // Resonance observation
  const resonanceObservation = engagement.lingeredStops.length > 0
    ? "Something here spoke to you today. Trust that."
    : "Every piece you saw left something with you.";
  
  // Curiosity style note
  const styleTemplates = CURIOSITY_STYLE_PHRASES[language]?.[curiosityStyle] || 
                         CURIOSITY_STYLE_PHRASES.en[curiosityStyle];
  const curiosityStyleNote = styleTemplates[Math.floor(Math.random() * styleTemplates.length)];
  
  // Personalized theme
  const personalizedTheme = engagement.questionTopics.length > 0
    ? `You asked about ${engagement.questionTopics[0]}. Keep asking. That's where the meaning is.`
    : `${theme.name} was our theme. But your theme was whatever moved you.`;
  
  // Closing invitation
  const closingInvitation = language === "es"
    ? "Vuelve cuando quieras. Las piezas estarán aquí, pero tú serás diferente."
    : language === "he"
    ? "תחזור מתי שתרצה. היצירות יהיו כאן, אבל אתה תהיה שונה."
    : "Come back whenever you want. The pieces will be here, but you'll be different.";
  
  return {
    journeyAcknowledgement,
    resonanceObservation,
    curiosityStyleNote,
    personalizedTheme,
    closingInvitation,
  };
}

// =============================================================================
// THEME SCORING
// =============================================================================

/**
 * Score how well an exhibit fits a theme
 */
export function scoreThemeFit(exhibit: ExhibitData, theme: TourTheme): number {
  const text = [
    exhibit.title,
    exhibit.description,
    exhibit.significance,
    exhibit.culture,
    exhibit.period,
    exhibit.department,
  ].filter(Boolean).join(" ").toLowerCase();
  
  let score = 0;
  for (const keyword of theme.keywords) {
    if (text.includes(keyword.toLowerCase())) {
      score += 1;
    }
  }
  
  // Normalize to 0-1
  return Math.min(score / 3, 1);
}

/**
 * Select the best theme for a set of exhibits
 */
export function selectBestTheme(exhibits: ExhibitData[]): TourTheme {
  let bestTheme = TOUR_THEMES["human-condition"];
  let bestScore = 0;
  
  for (const theme of Object.values(TOUR_THEMES)) {
    let totalScore = 0;
    for (const exhibit of exhibits) {
      totalScore += scoreThemeFit(exhibit, theme);
    }
    
    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestTheme = theme;
    }
  }
  
  return bestTheme;
}

// =============================================================================
// CLIMAX CONTEXT GENERATION
// =============================================================================

/**
 * Generate the climax context for a stop, tying it to the narrative arc.
 */
export function generateClimaxContext(
  exhibit: ExhibitData,
  previousStops: PlannedStop[],
  theme: TourTheme,
  narrativeQuestion: NarrativeQuestion,
): ClimaxContext {
  // Reference 1–2 earlier stops that built toward this moment
  const buildsOnStops: number[] = [];
  const refStops: PlannedStop[] = [];

  // Prefer rising-phase stops (they set up the climax)
  for (let j = previousStops.length - 1; j >= 0 && refStops.length < 2; j--) {
    if (previousStops[j].phase === "rising" || previousStops[j].phase === "orientation") {
      refStops.push(previousStops[j]);
      buildsOnStops.push(j);
    }
  }

  // Tension build — reference earlier stops
  let tensionBuild: string;
  if (refStops.length >= 2) {
    tensionBuild =
      `Everything we've explored — from "${refStops[1].exhibit.title}" ` +
      `to "${refStops[0].exhibit.title}" — has been building to this moment.`;
  } else if (refStops.length === 1) {
    tensionBuild =
      `Remember "${refStops[0].exhibit.title}"? That was the question. This is the answer.`;
  } else {
    tensionBuild = "Everything we've seen so far has been leading here.";
  }

  // Why this is the peak — derive from exhibit significance
  const sig = exhibit.significance || exhibit.description || "";
  let whyThisIsThePeak: string;
  if (sig.length > 30) {
    whyThisIsThePeak =
      `This isn't just another piece on the tour. ${sig.split(".")[0]}. ` +
      `That's what makes it the heart of everything we've been exploring.`;
  } else {
    whyThisIsThePeak =
      `Of everything in this museum, this is where the theme hits hardest. ` +
      `This is the piece that makes the whole story click.`;
  }

  // Question payoff — tie to narrative question
  const questionPayoff =
    `Our question — "${narrativeQuestion.shortForm}" — finds its most ` +
    `powerful answer here. Not a final answer. But the one that changes how you ` +
    `see everything that came before.`;

  return { tensionBuild, whyThisIsThePeak, questionPayoff, buildsOnStops };
}

// =============================================================================
// DRAMATIC REORDERING — place masterpieces in the climax zone
// =============================================================================

/**
 * How "dramatic" an exhibit is — higher = better for climax.
 *
 * Uses theme fit, richness of metadata (significance, description,
 * visual detail), and presence of conflict-adjacent keywords.
 */
export function scoreDramaticWeight(exhibit: ExhibitData, theme: TourTheme): number {
  let weight = scoreThemeFit(exhibit, theme); // 0–1

  // Richness bonus: longer descriptions indicate richer stories
  const descLen = (exhibit.description || "").length + (exhibit.significance || "").length;
  weight += Math.min(descLen / 500, 0.4); // up to 0.4

  // Conflict keywords boost
  const text = `${exhibit.description || ""} ${exhibit.significance || ""}`.toLowerCase();
  const conflictKeywords = [
    "controversy", "debate", "struggle", "revolution", "break",
    "sacrifice", "mystery", "masterpiece", "famous", "iconic",
    "power", "death", "transform", "radical", "provocative",
  ];
  const conflictHits = conflictKeywords.filter(k => text.includes(k)).length;
  weight += Math.min(conflictHits * 0.15, 0.5);

  // Visual detail bonus
  if (exhibit.visualDetails) weight += 0.15;

  return weight;
}

/**
 * Reorder selected exhibits so the most dramatic pieces land in the
 * climax zone (roughly the 60–85% range by position).
 *
 * Strategy:
 *   1. Score every exhibit by dramatic weight
 *   2. Partition into zones by target position
 *   3. Place the highest-weight exhibits into the climax slots
 *   4. Place the lightest into orientation
 *   5. Distribute the rest across rising/reflection naturally
 *
 * This prevents the best pieces from being wasted early or buried
 * at the end.
 */
export function dramaticReorder(
  exhibits: ExhibitData[],
  theme: TourTheme,
): ExhibitData[] {
  const n = exhibits.length;
  if (n <= 2) return exhibits; // too few to reorder meaningfully

  // Score and rank
  const scored = exhibits.map(e => ({
    exhibit: e,
    drama: scoreDramaticWeight(e, theme),
  }));

  // Zone boundaries (must match determinePhase thresholds)
  const orientEnd = Math.max(1, Math.ceil(n * 0.15));
  const risingEnd = Math.max(orientEnd + 1, Math.ceil(n * 0.60));
  const climaxEnd = Math.max(risingEnd + 1, Math.ceil(n * 0.85));
  // reflection = climaxEnd .. n-1

  // Sort by drama descending
  const ranked = [...scored].sort((a, b) => b.drama - a.drama);

  // Allocate slots
  const climaxSlotCount = climaxEnd - risingEnd;
  const orientSlotCount = orientEnd;
  const reflectionSlotCount = n - climaxEnd;
  const risingSlotCount = risingEnd - orientEnd;

  // Pull exhibits into zones
  const climaxExhibits = ranked.splice(0, climaxSlotCount).map(s => s.exhibit);
  // Lightest for orientation
  const orientExhibits = ranked.splice(-orientSlotCount, orientSlotCount).map(s => s.exhibit);
  // Reflection: next-lightest
  const reflectionExhibits = ranked.splice(-reflectionSlotCount, reflectionSlotCount).map(s => s.exhibit);
  // Remaining = rising
  const risingExhibits = ranked.map(s => s.exhibit);

  // Assemble in order
  const reordered = [
    ...orientExhibits,
    ...risingExhibits,
    ...climaxExhibits,
    ...reflectionExhibits,
  ];

  console.log(
    `[TourPlanner] Dramatic reorder: orientation=${orientExhibits.length}, ` +
    `rising=${risingExhibits.length}, climax=${climaxExhibits.length}, ` +
    `reflection=${reflectionExhibits.length}`,
  );

  return reordered;
}

// =============================================================================
// WALKING COMMENTARY GENERATOR
// =============================================================================

/**
 * Generate walking commentary for the walk TOWARD a stop.
 *
 * Uses the previous stop, the current stop's exhibit data, and spatial
 * context to produce three components:
 *   1. passingBy      — what the visitor walks through
 *   2. narrativeBridge — how the previous stop feeds the next
 *   3. lookFor         — a specific thing to notice along the way
 */
export function generateWalkingCommentary(
  previousStop: PlannedStop,
  currentExhibit: ExhibitData,
  currentPhase: NarrativePhase,
  theme: TourTheme,
): WalkingCommentary {
  const layers: WalkingLayer[] = [];

  // ── 1. Spatial orientation (passingBy) ─────────────────────────────
  const prevGallery = previousStop.exhibit.galleryLocation
    || previousStop.exhibit.department || "";
  const nextGallery = currentExhibit.galleryLocation
    || currentExhibit.department || "";
  const sameGallery = !!(prevGallery && nextGallery && prevGallery === nextGallery);

  let passingBy: string;
  if (sameGallery) {
    passingBy = `We're staying right here in ${prevGallery}. Take a few steps and shift your attention.`;
  } else if (prevGallery && nextGallery) {
    passingBy = `As we leave ${prevGallery} and walk toward ${nextGallery}, look around you. The space itself is part of the story.`;
  } else if (nextGallery) {
    passingBy = `We're heading into ${nextGallery} now. Notice how the atmosphere changes as we walk.`;
  } else {
    passingBy = "As we walk, let your eyes wander. Museums hide stories in the spaces between the highlights.";
  }
  layers.push("spatial-orientation");

  // ── 2. Narrative bridge ────────────────────────────────────────────
  const prevTitle = previousStop.exhibit.title;

  const BRIDGE_TEMPLATES: Record<NarrativePhase, string[]> = {
    orientation: [
      `What we just saw with "${prevTitle}" was just the surface. We're about to go deeper.`,
      `That was our starting point. Now the story begins to unfold.`,
    ],
    rising: [
      `"${prevTitle}" raised a question. What we're walking toward might sharpen it.`,
      `The thread we started is getting more complex. Keep it in mind as we walk.`,
      `There's a connection between what we just left and where we're going. See if you feel it.`,
    ],
    climax: [
      `Everything so far has been building to what's ahead. This is where the story turns.`,
      `You've been gathering threads. Now they're about to converge.`,
    ],
    reflection: [
      `We're nearing the end. Let what we've seen settle as we walk.`,
      `After everything, this last piece offers a different kind of quiet.`,
    ],
  };

  const pool = BRIDGE_TEMPLATES[currentPhase] || BRIDGE_TEMPLATES.rising;
  const narrativeBridge = pool[Math.floor(Math.random() * pool.length)];
  layers.push("narrative-bridge");

  // ── 3. Look-for detail ─────────────────────────────────────────────
  const lookForOptions = buildLookForOptions(previousStop, currentExhibit, sameGallery);
  const lookFor = lookForOptions[Math.floor(Math.random() * lookForOptions.length)];

  // ── 4. Preview of next idea ────────────────────────────────────────
  let previewNextIdea: string | undefined;
  const nextTitle = currentExhibit.title;
  const nextSignificance = currentExhibit.significance || "";

  const PREVIEW_TEMPLATES: string[][] = [
    // Phase-generic previews using exhibit data
    [`What's waiting for us next turns ${theme.name || "our story"} on its head.`],
    [`In a moment you'll see "${nextTitle}" — and it'll reframe everything we just discussed.`],
    [`The next piece asks a question the last one didn't dare to.`],
  ];
  if (nextSignificance) {
    PREVIEW_TEMPLATES.push([
      `Here's a hint about what's ahead: ${nextSignificance.split(/[.!?]/)[0].trim()}.`,
    ]);
  }
  if (currentPhase === "climax") {
    PREVIEW_TEMPLATES.push([
      `What's ahead is arguably the most important thing we'll see today. Let that sink in as we walk.`,
    ]);
  }
  if (currentPhase === "reflection") {
    PREVIEW_TEMPLATES.push([
      `Our last stop won't give you answers — it'll give you a better question.`,
    ]);
  }
  const previewPool = PREVIEW_TEMPLATES.flat();
  previewNextIdea = previewPool[Math.floor(Math.random() * previewPool.length)];
  layers.push("preview-next-idea");

  // ── 5. Contextual comparison ───────────────────────────────────────
  let contextualComparison: string | undefined;
  const prevMedium = previousStop.exhibit.medium || "";
  const nextMedium = currentExhibit.medium || "";
  const prevPeriod = previousStop.exhibit.period || previousStop.exhibit.year?.toString() || "";
  const nextPeriod = currentExhibit.period || currentExhibit.year?.toString() || "";
  const prevArtist = previousStop.exhibit.artist || previousStop.exhibit.creator || "";
  const nextArtist = currentExhibit.artist || currentExhibit.creator || "";
  const prevCulture = previousStop.exhibit.culture || "";
  const nextCulture = currentExhibit.culture || "";

  const comparisonOptions: string[] = [];

  if (prevMedium && nextMedium && prevMedium !== nextMedium) {
    comparisonOptions.push(
      `We're moving from ${prevMedium} to ${nextMedium} — a different material, a different way of thinking.`,
    );
  }
  if (prevPeriod && nextPeriod && prevPeriod !== nextPeriod) {
    comparisonOptions.push(
      `We're jumping from ${prevPeriod} to ${nextPeriod}. Watch how intent shifts even when the subject doesn't.`,
    );
  }
  if (prevArtist && nextArtist && prevArtist !== nextArtist) {
    comparisonOptions.push(
      `${prevArtist} and ${nextArtist} — two minds, same impulse. See if you agree.`,
    );
  }
  if (prevCulture && nextCulture && prevCulture !== nextCulture) {
    comparisonOptions.push(
      `From ${prevCulture} to ${nextCulture}. Different traditions, but the human need behind them? Identical.`,
    );
  }
  // Generic comparison fallbacks
  comparisonOptions.push(
    `"${prevTitle}" and what's next share more than you'd expect. Keep that in the back of your mind.`,
    `The contrast between what we just left and what's ahead is the whole point.`,
  );

  contextualComparison = comparisonOptions[Math.floor(Math.random() * comparisonOptions.length)];
  layers.push("contextual-comparison");

  return { passingBy, narrativeBridge, lookFor, previewNextIdea, contextualComparison, layers };
}

/**
 * Build a pool of "things to look for on the way" between two stops.
 */
export function buildLookForOptions(
  prevStop: PlannedStop,
  nextExhibit: ExhibitData,
  sameGallery: boolean,
): string[] {
  const options: string[] = [];

  // Floor / architectural cues
  if (nextExhibit.floor && prevStop.exhibit.floor && nextExhibit.floor !== prevStop.exhibit.floor) {
    options.push(
      `As you take the stairs or elevator, notice the architecture. Even the building tells a story.`,
    );
  }

  // Culture / period shift
  const prevCulture = prevStop.exhibit.culture || "";
  const nextCulture = nextExhibit.culture || "";
  if (prevCulture && nextCulture && prevCulture !== nextCulture) {
    options.push(
      `We're crossing from ${prevCulture} to ${nextCulture}. Watch how the shapes and materials change around you.`,
    );
  }

  const prevPeriod = prevStop.exhibit.period || "";
  const nextPeriod = nextExhibit.period || "";
  if (prevPeriod && nextPeriod && prevPeriod !== nextPeriod) {
    options.push(
      `We're jumping from ${prevPeriod} to ${nextPeriod}. See if you can spot the moment the style shifts.`,
    );
  }

  // Same gallery — look at the neighbors
  if (sameGallery) {
    options.push(
      "While we're still here, glance at the pieces around us. There's a reason they were placed together.",
    );
  }

  // Generic enriching details
  options.push(
    "Look at the walls and labels as we pass. Sometimes the smallest text tells the biggest story.",
    "Pay attention to the other visitors. Notice what catches their eye — it might surprise you.",
    "Watch the light change as we move. Curators use it like painters use shadow.",
  );

  return options;
}

// =============================================================================
// ORIENTATION GENERATOR
// =============================================================================

/**
 * Build the orientation step that is spoken BEFORE the first object.
 *
 * Draws on:
 *   - museum context  → physical position
 *   - theme + question → story preview
 *   - first 2-3 stops → surprising teasers
 */
export function generateOrientation(
  museum: MuseumContext,
  theme: TourTheme,
  narrativeQuestion: NarrativeQuestion,
  stops: PlannedStop[],
): TourOrientation {
  // ── 1. Museum position ──────────────────────────────────────────────
  const firstGallery = stops[0]?.exhibit.galleryLocation
    || stops[0]?.exhibit.department
    || "";
  const floorHint = stops[0]?.exhibit.floor
    ? ` on floor ${stops[0].exhibit.floor}`
    : "";
  const layoutHint = museum.layoutNotes
    ? ` ${museum.layoutNotes}`
    : "";

  const museumPosition = firstGallery
    ? `We're starting in ${firstGallery}${floorHint} at ${museum.name}.${layoutHint}`
    : `We're here at ${museum.name}.${floorHint}${layoutHint} Take a moment to look around — this is where our story begins.`;

  // ── 2. Story preview ────────────────────────────────────────────────
  const storyPreview =
    `The story we're about to follow asks: ${narrativeQuestion.question} ` +
    `Through ${stops.length} stops, we'll uncover different sides of that question. ` +
    `Each piece we see is a chapter, and together they tell one story.`;

  // ── 3. Two teasers from upcoming stops ──────────────────────────────
  const teaserSources = stops.slice(0, Math.min(stops.length, 3));

  const teaser1 = buildTeaser(teaserSources[0]);
  const teaser2 = teaserSources.length >= 2
    ? buildTeaser(teaserSources[1])
    : "There's also something here that's easy to walk past. I'll point it out when we get there.";

  return { museumPosition, storyPreview, teaser1, teaser2 };
}

/**
 * Extract a surprising teaser from a planned stop.
 * Prefers narrative beats (conflict/hook) when available, then
 * falls back to vivid detail + human connection.
 */
export function buildTeaser(stop: PlannedStop): string {
  // Teasers should be understated, not clickbait. A real guide doesn't
  // promise revelations — they just start walking and let the art speak.
  if (stop.narrativeBeats?.conflict?.text) {
    const conflict = stop.narrativeBeats.conflict;
    switch (conflict.type) {
      case "contradiction":
      case "irony":
        return `There's an interesting contradiction in one of the pieces. I'll point it out.`;
      case "debate":
        return `One of these has a story that people still disagree about.`;
      case "surprise":
        return `There's a detail in one piece that's easy to miss. I'll make sure you see it.`;
      case "unresolved-mystery":
        return `One of these still has an open question. Nobody's sure of the answer.`;
      case "personal-cost":
        return `There's a personal story behind one of these that changes how you see it.`;
      default:
        break;
    }
  }

  // Fallback: hook type
  if (stop.narrativeBeats?.hook) {
    return `There's a good story waiting at the first stop. Let's go see it.`;
  }

  // Last resort: vivid detail
  if (stop.vividDetail) {
    return `There's a tiny detail most people miss. I'll show you exactly where to look.`;
  }

  return `Something ahead is going to surprise you. I'll let it speak for itself.`;
}

// =============================================================================
// MAIN PLANNER
// =============================================================================

// =============================================================================
// TOUR MODES — duration & depth presets
// =============================================================================

/**
 * Tour mode determines the overall duration, stop count, level of detail,
 * and pacing of the tour.
 *
 *  quick     — 20-30 min, 4-5 stops, surface content, brisk pacing
 *  standard  — 60-90 min, 6-8 stops, surface + human layers, normal pacing
 *  deep      — 90-120 min, 8-12 stops, all layers by default, slow pacing
 */
export type TourMode = "quick" | "standard" | "deep";

/**
 * Internal config derived from a TourMode.
 * The planner and scriptwriter read these values to adapt behaviour.
 */
export interface TourModeConfig {
  /** Display label */
  label: string;
  /** Target number of stops */
  targetStops: number;
  /** Target total duration in minutes */
  durationMinutes: number;
  /** Maximum minutes per stop (scripting budget) */
  maxMinutesPerStop: number;
  /** Default meaning-layer recommendation override */
  defaultLayerRecommendation: "surface-only" | "surface-human" | "all-layers";
  /** Maximum curator insights allowed in the tour */
  maxCuratorInsights: number;
  /** Base probability boost/penalty for curator insights */
  curatorInsightChanceDelta: number;
  /** Whether the scriptwriter should include the reflection act */
  includeReflectionAct: boolean;
  /** Whether deeper layers are auto-included (not just offered) */
  autoIncludeDeeperLayers: boolean;
  /** Whether closing loops are enabled (mid-tour summaries) */
  enableClosingLoops: boolean;
}

export const TOUR_MODE_CONFIGS: Record<TourMode, TourModeConfig> = {
  quick: {
    label: "Quick Highlights",
    targetStops: 5,
    durationMinutes: 25,
    maxMinutesPerStop: 5,
    defaultLayerRecommendation: "surface-human",
    maxCuratorInsights: 1,
    curatorInsightChanceDelta: -0.10,
    includeReflectionAct: false,
    autoIncludeDeeperLayers: false,
    enableClosingLoops: false,
  },
  standard: {
    label: "Standard Tour",
    targetStops: 7,
    durationMinutes: 75,
    maxMinutesPerStop: 10,
    defaultLayerRecommendation: "surface-human",
    maxCuratorInsights: 2,
    curatorInsightChanceDelta: 0,
    includeReflectionAct: true,
    autoIncludeDeeperLayers: false,
    enableClosingLoops: true,
  },
  deep: {
    label: "Deep Dive",
    targetStops: 10,
    durationMinutes: 105,
    maxMinutesPerStop: 12,
    defaultLayerRecommendation: "all-layers",
    maxCuratorInsights: 4,
    curatorInsightChanceDelta: 0.15,
    includeReflectionAct: true,
    autoIncludeDeeperLayers: true,
    enableClosingLoops: true,
  },
};

/**
 * Resolve a TourMode (or undefined) into a concrete config.
 * Falls back to "standard" when no mode is specified.
 */
export function resolveModeConfig(mode?: TourMode): TourModeConfig {
  return TOUR_MODE_CONFIGS[mode ?? "standard"];
}

// =============================================================================

export interface PlannerOptions {
  targetStops?: number;
  durationMinutes?: number;
  language?: Language;
  forceTheme?: string;
  /** Tour mode — overrides targetStops and durationMinutes when set */
  tourMode?: TourMode;
}

/**
 * Plan a tour from exhibits
 * 
 * This is Stage 1 of tour generation:
 * - Selects and orders stops
 * - Determines narrative structure
 * - Extracts vivid details and human connections
 * - Does NOT write guideScriptSSML
 */
export function planTour(
  exhibits: ExhibitData[],
  museum: MuseumContext,
  options: PlannerOptions = {}
): PlannedTour {
  const {
    language = "en",
    forceTheme,
    tourMode,
  } = options;

  // Resolve mode → concrete config; explicit targetStops/durationMinutes
  // override the mode defaults so callers keep full control.
  const modeConfig = resolveModeConfig(tourMode);
  const resolvedMode: TourMode = tourMode ?? "standard";
  const targetStops  = options.targetStops  ?? modeConfig.targetStops;
  const durationMinutes = options.durationMinutes ?? modeConfig.durationMinutes;
  
  console.log(`[TourPlanner] Planning tour with ${exhibits.length} exhibits (mode=${resolvedMode})`);
  
  // Select theme
  const theme = forceTheme && TOUR_THEMES[forceTheme]
    ? TOUR_THEMES[forceTheme]
    : selectBestTheme(exhibits);
  
  console.log(`[TourPlanner] Selected theme: ${theme.name}`);

  // Generate emotional arc and narrative question for the theme
  const emotionalArc = generateEmotionalArc(theme);
  const narrativeQuestion = generateNarrativeQuestion(theme, exhibits, targetStops);
  console.log(`[TourPlanner] Narrative question: "${narrativeQuestion.shortForm}"`);
  
  // ═══════════════════════════════════════════════════════════════════════
  // MULTI-DIMENSIONAL STOP SELECTION (Agent P1: Data-to-Stops Optimizer)
  // ═══════════════════════════════════════════════════════════════════════
  // Uses grounded metadata scoring across 5 axes:
  //   1. Theme fit        — keyword relevance to selected theme
  //   2. Cultural significance — richness of description/significance data
  //   3. Narrative potential   — conflict, human stories, visual details
  //   4. Uniqueness       — distinctness from already-selected stops
  //   5. Material variety — medium/period/culture diversity
  //
  // Hard gate: exhibits without grounded metadata are REJECTED.
  // Greedy selection with dynamic rescoring ensures diversity.
  // ═══════════════════════════════════════════════════════════════════════
  const selectionResult = selectOptimalStops(
    exhibits,
    theme,
    targetStops,
    DEFAULT_RANKING_CONFIG,
  );

  const rawSelectedExhibits = selectionResult.selected;

  if (selectionResult.meaningFreeCount > 0) {
    console.warn(
      `[TourPlanner] ⚠ ${selectionResult.meaningFreeCount} meaning-free stop(s) in selection. ` +
      `Rejected ${selectionResult.rejected.length} ungrounded candidates.`,
    );
  }
  console.log(summarizeSelection(selectionResult));

  // Fallback: if optimal selection found fewer stops than needed,
  // supplement with simple theme-fit scoring (legacy path)
  if (rawSelectedExhibits.length < targetStops) {
    const selectedIds = new Set(rawSelectedExhibits.map(e => e.id));
    const fallbackCandidates = exhibits
      .filter(e => !selectedIds.has(e.id))
      .map(e => ({ exhibit: e, score: scoreThemeFit(e, theme) }))
      .sort((a, b) => b.score - a.score);

    const needed = targetStops - rawSelectedExhibits.length;
    for (let i = 0; i < Math.min(needed, fallbackCandidates.length); i++) {
      rawSelectedExhibits.push(fallbackCandidates[i].exhibit);
    }
    if (needed > 0) {
      console.log(
        `[TourPlanner] Supplemented with ${Math.min(needed, fallbackCandidates.length)} fallback exhibits (theme-fit only).`,
      );
    }
  }

  // Dramatically reorder: place the most powerful pieces in the climax
  // zone so the last third builds tension instead of random highlights.
  const selectedExhibits = dramaticReorder(rawSelectedExhibits, theme);
  
  console.log(`[TourPlanner] Selected ${selectedExhibits.length} stops (reordered for climax)`);
  
  // Calculate duration per stop
  const durationPerStop = Math.floor(durationMinutes / selectedExhibits.length);
  
  // Build planned stops
  const plannedStops: PlannedStop[] = [];
  let curatorInsightsAssigned = 0; // Track to enforce rarity (max 2 per tour)
  let lastEngagementIndex = -Infinity; // Track spacing for engagement prompts

  // Pre-compute which stops get a human aside (targeting 20–30%)
  const asideSlots = selectAsideSlots(selectedExhibits.length);

  // Pre-compute which stops are agency moments (≥ 2 per tour)
  const agencySlots = selectAgencySlots(selectedExhibits.length);
  const agencyKindsUsed = new Set<AgencyChoiceKind>();

  // Rhythm profile tracking
  const rhythmHistory: RhythmProfile[] = [];
  let rhythmImmersiveCount = 0;

  // Pre-compute which stops get a presence moment (~25%, max 40%)
  const presenceSlots = selectPresenceSlots(selectedExhibits.length);
  const presenceTriggersUsed = new Map<PresenceTrigger, number>();

  // Pre-compute which stops get a hidden detail moment (≥ 2 per tour)
  const hiddenDetailSlots = selectHiddenDetailSlots(selectedExhibits.length);

  // Identify contrast stop pairs (≥ 1 per tour)
  const contrastPairs = identifyContrastStops(selectedExhibits);
  const contrastIndices = new Set(contrastPairs.map(p => p.contrastIndex));

  // Temporal modulation tracking (for variety enforcement)
  let prevTemporalScale: TemporalScale | undefined;
  let temporalConsecutiveCount = 0;

  // Pre-compute which stops get negative guidance (20–40%, no back-to-back)
  const negativeGuidanceSlots = selectNegativeGuidanceSlots(selectedExhibits.length);

  // Infer visitor context for identity mirroring
  const visitorContext = inferVisitorContext(durationMinutes);
  
  for (let i = 0; i < selectedExhibits.length; i++) {
    const exhibit = selectedExhibits[i];
    const phase = determinePhase(i, selectedExhibits.length);
    const previousStop = i > 0 ? plannedStops[i - 1] : null;
    const nextPhase = i < selectedExhibits.length - 1 
      ? determinePhase(i + 1, selectedExhibits.length)
      : null;
    
    // Generate guide intuition based on context
    const guideIntuition = generateGuideIntuition(
      exhibit,
      phase,
      i,
      selectedExhibits.length,
      plannedStops
    );
    
    // Generate guide thinking (awareness and intentionality)
    const guideThinking = generateGuideThinking(
      exhibit,
      phase,
      i,
      selectedExhibits.length,
      plannedStops,
      language
    );
    
    // Extract vivid detail and human connection first (used in layers)
    const vividDetail = extractVividDetail(exhibit);
    const humanConnection = extractHumanConnection(exhibit);
    
    // Generate meaning layers (adapts to visitor curiosity + tour mode)
    const meaningLayers = generateMeaningLayers(
      exhibit,
      phase,
      vividDetail,
      humanConnection,
      language,
      modeConfig.defaultLayerRecommendation,
    );
    
    // Estimate environment signals (can be updated by sensors at runtime)
    const environment = estimateEnvironment(i, selectedExhibits.length, phase);
    
    // Generate environment adjustments
    const environmentAdjustments = generateEnvironmentAdjustments(
      environment,
      phase,
      language
    );
    
    // Generate curator insight (frequency controlled by mode)
    let curatorInsight: CuratorInsight | undefined;
    if (shouldHaveCuratorInsight(i, selectedExhibits.length, phase, exhibit, curatorInsightsAssigned, modeConfig.maxCuratorInsights, modeConfig.curatorInsightChanceDelta)) {
      curatorInsight = generateCuratorInsight(exhibit, language);
      if (curatorInsight) {
        curatorInsightsAssigned++;
        console.log(`[TourPlanner] Curator insight assigned to stop ${i + 1}: ${curatorInsight.type}`);
      }
    }
    
    // Generate closing loop (every 2-3 stops; disabled in quick mode)
    let closingLoop: ClosingLoop | undefined;
    if (modeConfig.enableClosingLoops && shouldHaveClosingLoop(i, selectedExhibits.length, phase)) {
      closingLoop = generateClosingLoop(plannedStops, theme, language);
      console.log(`[TourPlanner] Closing loop at stop ${i + 1}`);
    }

    // Reflective check-in (every 2-3 stops, interleaved with closing loops)
    let reflectiveCheckIn: ReflectiveCheckIn | undefined;
    if (shouldHaveCheckIn(i, selectedExhibits.length, !!closingLoop)) {
      reflectiveCheckIn = generateReflectiveCheckIn(i);
      console.log(`[TourPlanner] Reflective check-in at stop ${i + 1}`);
    }
    
    // Interactive engagement prompt (periodic, context-aware)
    let engagementPrompt: EngagementPrompt | undefined;
    if (shouldHaveEngagement(i, selectedExhibits.length, phase, lastEngagementIndex, resolvedMode)) {
      const engagementType = pickEngagementType(
        { exhibit, meaningLayers, phase },
        plannedStops,
        modeConfig.autoIncludeDeeperLayers,
      );
      engagementPrompt = buildEngagementPrompt(engagementType, { exhibit, meaningLayers }, plannedStops, language);
      lastEngagementIndex = i;
      console.log(`[TourPlanner] Engagement prompt at stop ${i + 1}: ${engagementType}`);
    }
    
    // Ambient audio layers — select soundscapes/clips based on exhibit context
    const ambientCtx = buildSelectionContext(
      exhibit,
      getPhaseEmotionalTone(phase),
      phase,
      i,
      selectedExhibits.length,
    );
    const ambientAudio = selectAmbientLayers(ambientCtx);
    if (ambientAudio.enabled) {
      console.log(`[TourPlanner] Ambient audio at stop ${i + 1}: ${ambientAudio.layers.map(l => l.label).join(", ")}`);
    }
    
    // ── Narrative beats (hook, conflict, connection, reflection) ─────────
    const prevBeats = plannedStops.length > 0
      ? plannedStops[plannedStops.length - 1].narrativeBeats ?? null
      : null;
    const narrativeBeats = generateNarrativeBeats(
      exhibit,
      phase,
      narrativeQuestion,
      i,
      selectedExhibits.length,
      prevBeats,
    );
    // Fill in the stop thread for this stop
    if (narrativeQuestion.stopThreads[i]) {
      narrativeQuestion.stopThreads[i].facet = narrativeBeats.connection.facet;
      narrativeQuestion.stopThreads[i].partialAnswer = narrativeBeats.connection.text;
      narrativeQuestion.stopThreads[i].buildsOn = i > 0
        ? `Builds on "${narrativeQuestion.stopThreads[i - 1]?.facet || "the previous stop"}"`
        : null;
    }

    // ── Climax context (only for climax-phase stops) ──────────────────
    let climaxContext: ClimaxContext | undefined;
    if (phase === "climax") {
      climaxContext = generateClimaxContext(
        exhibit,
        plannedStops,
        theme,
        narrativeQuestion,
      );
      console.log(`[TourPlanner] Climax context at stop ${i + 1}: builds on stops [${climaxContext.buildsOnStops.join(", ")}]`);
    }

    // ── Walking commentary (for all stops except the first) ────────────
    let walkingCommentary: WalkingCommentary | undefined;
    if (previousStop) {
      walkingCommentary = generateWalkingCommentary(
        previousStop,
        exhibit,
        phase,
        theme,
      );
    }

    // Apply duration adjustment from environment, capped by mode
    const adjustedDuration = Math.min(
      Math.round(durationPerStop * environmentAdjustments.durationMultiplier),
      modeConfig.maxMinutesPerStop,
    );
    
    // ── Assign typed narrative role ──────────────────────────────────
    const { role: assignedRole, explanation: roleExplanation } = assignNarrativeRole(
      phase, exhibit, theme.id, i, selectedExhibits.length,
    );

    // ── Sensory cue (ground narration in physical experience) ──────────
    const sensoryCue = generateSensoryCue(exhibit);

    // ── Emotional intent (deliberate emotional modulation) ────────────
    const prevIntent: EmotionalIntent | null = plannedStops.length > 0
      ? plannedStops[plannedStops.length - 1].emotionalIntent
      : null;
    const emotionalIntent = assignEmotionalIntent(exhibit, assignedRole, prevIntent);

    // ── Guide aside (controlled human interjection, 20–30% of stops) ─
    const guideAside = generateGuideAside(exhibit, emotionalIntent, i, asideSlots[i]);

    // ── Agency moment (visitor choice point, ≥ 2 per tour) ───────────
    const agencyMoment = generateAgencyMoment(
      exhibit, assignedRole, phase, i, agencySlots[i], agencyKindsUsed,
    );

    // ── Rhythm profile (pacing shape) ────────────────────────────────
    const rhythmProfile = assignRhythmProfile(
      assignedRole, rhythmHistory, rhythmImmersiveCount,
    );
    rhythmHistory.push(rhythmProfile);
    if (rhythmProfile === "immersive") rhythmImmersiveCount++;

    // ── Guide presence moment (embodied space awareness) ─────────────
    const guidePresenceMoment = generatePresenceMoment(
      exhibit, i, presenceSlots[i], presenceTriggersUsed,
    );

    // ── Hidden detail moment (things most visitors miss) ─────────────
    const hiddenDetailMoment = generateHiddenDetail(
      exhibit, i, hiddenDetailSlots[i],
    );

    // ── Contrast stop (less-famous paired with famous) ───────────────
    let contrastStop: ContrastStop | undefined;
    if (contrastIndices.has(i)) {
      const pair = contrastPairs.find(p => p.contrastIndex === i)!;
      contrastStop = generateContrastStop(
        exhibit,
        selectedExhibits[pair.famousIndex],
        i,
      );
      console.log(
        `[TourPlanner] Contrast stop ${i + 1}: "${exhibit.title}" ↔ "${selectedExhibits[pair.famousIndex].title}"`,
      );
    }

    // ── Curiosity setup (mystery / question / tension) ────────────────
    let curiositySetup: CuriositySetup | undefined;
    const curiosityCount = plannedStops.filter(s => s.curiositySetup).length;
    if (shouldHaveCuriosity(i, selectedExhibits.length, phase, assignedRole, curiosityCount)) {
      curiositySetup = generateCuriositySetup(exhibit, i, selectedExhibits.length);
    }

    // ── Temporal modulation ───────────────────────────────────────────
    const temporalMod = generateTemporalModulation(
      exhibit, i, selectedExhibits.length,
      prevTemporalScale, temporalConsecutiveCount,
    );
    if (temporalMod.scale === prevTemporalScale) {
      temporalConsecutiveCount++;
    } else {
      temporalConsecutiveCount = 1;
    }
    prevTemporalScale = temporalMod.scale;

    const plannedStop: PlannedStop = {
      order: i + 1,
      phase,
      exhibit,
      narrativeRole: assignedRole,
      narrativeRoleExplanation: roleExplanation,
      transitionFromPrevious: generateTransitionFrom(phase, previousStop, exhibit),
      transitionToNext: generateTransitionTo(phase, nextPhase),
      emotionalTone: getPhaseEmotionalTone(phase),
      vividDetail,
      humanConnection,
      meaningLayers,
      guideIntuition,
      guideThinking,
      environment,
      environmentAdjustments,
      curatorInsight,
      closingLoop,
      reflectiveCheckIn,
      engagementPrompt,
      ambientAudio,
      narrativeBeats,
      climaxContext,
      walkingCommentary,
      storyThreadLinks: [],  // Assigned later by assignStoryThreadLinks()
      curiositySetup,
      sensoryCue,
      emotionalIntent,
      guideAside,
      agencyMoment,
      rhythmProfile,
      guidePresenceMoment,
      hiddenDetailMoment,
      contrastStop,
      memoryAnchor: generateMemoryAnchor(exhibit, i),
      existentialContext: generateExistentialContext(exhibit, i, selectedExhibits.length),
      temporalModulation: temporalMod,
      personalization: generateStopPersonalization(
        assignedRole, rhythmProfile, emotionalIntent,
        i, selectedExhibits.length,
      ),
      negativeGuidance: negativeGuidanceSlots.has(i)
        ? generateNegativeGuidance(exhibit, i)
        : undefined,
      visitorMirroring: generateVisitorMirroring(visitorContext, emotionalIntent, i),
      spatialNarrative: generateSpatialNarrative(
        exhibit, i, selectedExhibits.length, assignedRole, emotionalIntent,
        i > 0 ? selectedExhibits[i - 1] : null,
      ),
      guideConfidence: generateGuideConfidence(exhibit, emotionalIntent, assignedRole, i),
      tourAct: 1 as TourActNumber, // placeholder — reassigned by buildActStructure post-loop
      durationMin: adjustedDuration,
      provenance: {
        type: exhibit.dataSource === "museum-api" ? "museum-verified" 
              : exhibit.dataSource === "iiif" ? "web-sourced"
              : "general-context",
        confidence: exhibit.confidence >= 0.8 ? "high" 
                    : exhibit.confidence >= 0.5 ? "medium" 
                    : "low",
        sources: exhibit.sourceUrl 
          ? [{ type: "museum-api" as const, name: museum.name, url: exhibit.sourceUrl }]
          : [],
      },
    };
    
    plannedStops.push(plannedStop);
  }
  
  // Get personal takeaway for the theme
  const personalTakeaway = getPersonalTakeaway(theme.id);

  // ═══════════════════════════════════════════════════════════════════════
  // CONSTRAINT ENFORCEMENT — smooth geography, logical theme progression,
  // no unjustified backtracking, minimal walking, maximum impact.
  // Tours that violate constraints are reordered; if still failing the
  // enforcement result is logged and the best attempt is used.
  // ═══════════════════════════════════════════════════════════════════════
  const enforcement: EnforcementResult = enforceConstraints(plannedStops, {
    durationMinutes,
    theme,
    maxAttempts: 3,
  });

  const constraintDiag = getConstraintDiagnostic(enforcement.validation);
  console.log(`[TourPlanner] Constraints ${constraintDiag}`);

  // Use the (possibly reordered) stops
  const finalStops = enforcement.stops;

  if (enforcement.wasReordered) {
    console.log(
      `[TourPlanner] Stops reordered for constraint compliance ` +
      `(attempts=${enforcement.attempts}, score=${enforcement.validation.overallScore})`,
    );
  }
  if (!enforcement.passed) {
    console.warn(
      `[TourPlanner] ⚠ Tour did not fully satisfy constraints after ${enforcement.attempts} attempts. ` +
      `Failed: [${enforcement.validation.failedConstraints.join(", ")}]. ` +
      `Using best attempt (score=${enforcement.validation.overallScore}).`,
    );
    for (const c of enforcement.validation.constraints) {
      if (!c.passed && c.violations.length > 0) {
        console.warn(`  [${c.id}] ${c.violations[0]}`);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // NARRATIVE ROLE VALIDATION
  // Ensures ≥ 4 distinct roles, orientation first, cooldown last,
  // emotional-peak in the final third.
  // ═══════════════════════════════════════════════════════════════════════
  const roleValidation = validateNarrativeRoles(
    finalStops.map(s => s.narrativeRole),
  );
  if (!roleValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Narrative role validation failed:\n` +
      roleValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
    // Auto-repair: re-assign roles based on position to satisfy constraints
    repairNarrativeRoles(finalStops);
    const recheck = validateNarrativeRoles(finalStops.map(s => s.narrativeRole));
    if (recheck.valid) {
      console.log(`[TourPlanner] Narrative roles repaired successfully.`);
    } else {
      console.warn(
        `[TourPlanner] Narrative roles still invalid after repair:\n` +
        recheck.errors.map(e => `  - ${e}`).join("\n"),
      );
    }
  } else {
    console.log(
      `[TourPlanner] Narrative roles valid — ` +
      `${new Set(finalStops.map(s => s.narrativeRole)).size} distinct roles across ${finalStops.length} stops.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // STORY THREADS — Select 2–4 recurring themes and weave them through stops
  // ═══════════════════════════════════════════════════════════════════════
  const storyThreads = selectStoryThreads(
    finalStops.map(s => s.exhibit),
    theme,
  );
  assignStoryThreadLinks(finalStops, storyThreads);

  // Validate thread distribution
  const threadValidation = validateStoryThreads(
    storyThreads,
    finalStops.map(s => s.storyThreadLinks),
  );
  if (!threadValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Story thread validation:\n` +
      threadValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const threadSummary = storyThreads
      .map(t => {
        const count = finalStops.filter(s =>
          s.storyThreadLinks.some(l => l.threadId === t.id),
        ).length;
        return `"${t.label}" (${count} stops)`;
      })
      .join(", ");
    console.log(`[TourPlanner] Story threads assigned: ${threadSummary}`);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // CURIOSITY PAYOFFS — Wire deferred curiosity setups to their target stops
  // ═══════════════════════════════════════════════════════════════════════
  assignCuriosityPayoffs(finalStops);

  const curiosityValidation = validateCuriositySetups(finalStops);
  if (!curiosityValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Curiosity setup validation:\n` +
      curiosityValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const csCount = finalStops.filter(s => s.curiositySetup).length;
    const deferred = finalStops.filter(s => s.curiositySetup?.resolution === "future-stop").length;
    console.log(
      `[TourPlanner] Curiosity setups: ${csCount}/${finalStops.length} stops ` +
      `(${Math.round(csCount / finalStops.length * 100)}%), ${deferred} deferred.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SENSORY CUE VALIDATION — Every stop must have sensory grounding
  // ═══════════════════════════════════════════════════════════════════════
  const sensoryValidation = validateSensoryCues(finalStops);
  if (!sensoryValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Sensory cue validation:\n` +
      sensoryValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const channelCounts: Record<string, number> = {};
    for (const s of finalStops) {
      if (s.sensoryCue) {
        channelCounts[s.sensoryCue.channel] = (channelCounts[s.sensoryCue.channel] || 0) + 1;
      }
    }
    const channelSummary = Object.entries(channelCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([ch, n]) => `${ch}(${n})`)
      .join(", ");
    console.log(
      `[TourPlanner] Sensory cues: all ${finalStops.length} stops grounded. ` +
      `Channels: ${channelSummary}.` +
      (sensoryValidation.abstractStops.length > 0
        ? ` Abstract-rescued: stops [${sensoryValidation.abstractStops.join(", ")}].`
        : ""),
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // EMOTIONAL INTENT VALIDATION — No consecutive duplicates
  // ═══════════════════════════════════════════════════════════════════════
  const intentValidation = validateEmotionalIntents(
    finalStops.map(s => s.emotionalIntent),
  );
  if (!intentValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Emotional intent validation failed — repairing:\n` +
      intentValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
    repairConsecutiveIntents(finalStops);
    const recheck = validateEmotionalIntents(finalStops.map(s => s.emotionalIntent));
    if (recheck.valid) {
      console.log(`[TourPlanner] Emotional intents repaired successfully.`);
    } else {
      console.warn(
        `[TourPlanner] Emotional intents still have issues after repair:\n` +
        recheck.errors.map(e => `  - ${e}`).join("\n"),
      );
    }
  } else {
    const intentSequence = finalStops.map(s => s.emotionalIntent).join(" → ");
    console.log(`[TourPlanner] Emotional intents: ${intentSequence}`);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // GUIDE ASIDES VALIDATION — 20–30% of stops, ≤ 2 sentences each
  // ═══════════════════════════════════════════════════════════════════════
  const asideValidation = validateGuideAsides(finalStops.map(s => s.guideAside));
  if (!asideValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Guide aside validation warnings:\n` +
      asideValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const asideCount = finalStops.filter(s => s.guideAside).length;
    const typeBreakdown = finalStops
      .filter(s => s.guideAside)
      .reduce((acc, s) => {
        acc[s.guideAside!.type] = (acc[s.guideAside!.type] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
    const typeSummary = Object.entries(typeBreakdown)
      .map(([t, n]) => `${t}: ${n}`)
      .join(", ");
    console.log(
      `[TourPlanner] Guide asides: ${asideCount}/${finalStops.length} stops ` +
      `(${(asideValidation.asideRate * 100).toFixed(0)}%). Types: ${typeSummary}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // WALKING LAYER VALIDATION — Every walking segment must have ≥ 2 layers
  // ═══════════════════════════════════════════════════════════════════════
  const walkingValidation = validateWalkingLayers(finalStops);
  if (!walkingValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Walking layer validation failed:\n` +
      walkingValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const layerSummary = Object.entries(walkingValidation.layerCounts)
      .filter(([, n]) => n > 0)
      .map(([l, n]) => `${l}: ${n}`)
      .join(", ");
    console.log(`[TourPlanner] Walking layers: ${layerSummary}`);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // AGENCY MOMENTS VALIDATION — At least 2 per tour, all kinds represented
  // ═══════════════════════════════════════════════════════════════════════
  const agencyValidation = validateAgencyMoments(finalStops.map(s => s.agencyMoment));
  if (!agencyValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Agency moment validation:\n` +
      agencyValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const momentCount = finalStops.filter(s => s.agencyMoment).length;
    const kindsUsed = [...agencyKindsUsed].join(", ");
    console.log(
      `[TourPlanner] Agency moments: ${momentCount} choice points. Kinds: ${kindsUsed}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // RHYTHM PROFILE VALIDATION — immersive cap, role alignment, no triples
  // ═══════════════════════════════════════════════════════════════════════
  const rhythmValidation = validateRhythmProfiles(finalStops);
  if (!rhythmValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Rhythm profile validation failed — repairing:\n` +
      rhythmValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
    repairRhythmProfiles(finalStops);
    const recheck = validateRhythmProfiles(finalStops);
    if (recheck.valid) {
      console.log(`[TourPlanner] Rhythm profiles repaired successfully.`);
    } else {
      console.warn(
        `[TourPlanner] Rhythm profiles still have issues after repair:\n` +
        recheck.errors.map(e => `  - ${e}`).join("\n"),
      );
    }
  } else {
    const rhythmSequence = finalStops.map(s => s.rhythmProfile).join(" → ");
    const immCount = finalStops.filter(s => s.rhythmProfile === "immersive").length;
    console.log(
      `[TourPlanner] Rhythm: ${rhythmSequence} (${immCount} immersive)`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // GUIDE PRESENCE MOMENTS VALIDATION — subtle, varied, not too frequent
  // ═══════════════════════════════════════════════════════════════════════
  const presenceValidation = validatePresenceMoments(
    finalStops.map(s => s.guidePresenceMoment),
  );
  if (!presenceValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Presence moment validation:\n` +
      presenceValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const momentCount = finalStops.filter(s => s.guidePresenceMoment).length;
    const triggerSummary = Object.entries(presenceValidation.triggerCounts)
      .filter(([, n]) => n > 0)
      .map(([t, n]) => `${t}: ${n}`)
      .join(", ");
    console.log(
      `[TourPlanner] Presence moments: ${momentCount}/${finalStops.length} stops. ` +
      `Triggers: ${triggerSummary}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // HIDDEN DETAIL VALIDATION — At least 2 per tour, substantive fields
  // ═══════════════════════════════════════════════════════════════════════
  const hiddenDetailValidation = validateHiddenDetails(
    finalStops.map(s => s.hiddenDetailMoment),
  );
  if (!hiddenDetailValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Hidden detail validation:\n` +
      hiddenDetailValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const detailCount = finalStops.filter(s => s.hiddenDetailMoment).length;
    console.log(
      `[TourPlanner] Hidden details: ${detailCount}/${finalStops.length} stops.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // CONTRAST STOP VALIDATION — At least 1 per tour
  // ═══════════════════════════════════════════════════════════════════════
  const contrastValidation = validateContrastStops(
    finalStops.map(s => s.contrastStop),
  );
  if (!contrastValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Contrast stop validation:\n` +
      contrastValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const contrastCount = finalStops.filter(s => s.contrastStop).length;
    const counterparts = finalStops
      .filter(s => s.contrastStop)
      .map(s => `"${s.exhibit.title}" ↔ "${s.contrastStop!.famousCounterpart}"`)
      .join("; ");
    console.log(
      `[TourPlanner] Contrast stops: ${contrastCount}. Pairs: ${counterparts}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP VALIDATION: Memory anchors
  // ═══════════════════════════════════════════════════════════════════════
  const memoryAnchorValidation = validateMemoryAnchors(
    finalStops.map(s => s.memoryAnchor),
  );
  if (!memoryAnchorValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Memory anchor validation:\n` +
      memoryAnchorValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    console.log(
      `[TourPlanner] Memory anchors: all ${finalStops.length} stops have vivid recall images.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Intentional silence moments
  // ═══════════════════════════════════════════════════════════════════════
  const silenceSlots = selectSilenceSlots(
    finalStops.map(s => ({
      narrativeRole: s.narrativeRole,
      emotionalIntent: s.emotionalIntent,
    })),
  );
  for (const idx of silenceSlots) {
    const stop = finalStops[idx];
    stop.silenceMoment = generateSilenceMoment(
      stop.narrativeRole,
      stop.emotionalIntent,
      idx,
    );
  }

  const silenceValidation = validateSilenceMoments(
    finalStops.map(s => s.silenceMoment),
  );
  if (!silenceValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Silence moment validation:\n` +
      silenceValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const silenceCount = finalStops.filter(s => s.silenceMoment).length;
    const placements = finalStops
      .filter(s => s.silenceMoment)
      .map((s, i) => `stop ${finalStops.indexOf(s) + 1}: ${s.silenceMoment!.placement} (${s.silenceMoment!.durationSec}s)`)
      .join("; ");
    console.log(
      `[TourPlanner] Intentional silences: ${silenceCount}. ${placements}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP REPAIR + VALIDATION: Existential context
  // ═══════════════════════════════════════════════════════════════════════
  repairExistentialCoverage(finalStops);

  const existentialValidation = validateExistentialContext(
    finalStops.map(s => s.existentialContext),
  );
  if (!existentialValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Existential context validation:\n` +
      existentialValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const questionsPerStop = finalStops.map((s, i) => {
      const ctx = s.existentialContext;
      const qs: string[] = [];
      if (ctx.whyMade) qs.push("why-made");
      if (ctx.whyHere) qs.push("why-here");
      if (ctx.whyThen) qs.push("why-then");
      if (ctx.whyStillMatters) qs.push("why-still-matters");
      return `stop ${i + 1}: ${qs.join(",")}`;
    }).join("; ");
    console.log(
      `[TourPlanner] Existential context: all stops framed. ${questionsPerStop}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP VALIDATION: Temporal modulation
  // ═══════════════════════════════════════════════════════════════════════
  const temporalValidation = validateTemporalModulation(
    finalStops.map(s => s.temporalModulation),
  );
  if (!temporalValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Temporal modulation validation:\n` +
      temporalValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const scaleCounts: Record<string, number> = {};
    for (const s of finalStops) {
      const sc = s.temporalModulation.scale;
      scaleCounts[sc] = (scaleCounts[sc] || 0) + 1;
    }
    const breakdown = Object.entries(scaleCounts)
      .map(([k, v]) => `${k}: ${v}`)
      .join(", ");
    console.log(
      `[TourPlanner] Temporal modulation: ${breakdown}.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP VALIDATION: Implicit personalization
  // ═══════════════════════════════════════════════════════════════════════
  const personalizationValidation = validateStopPersonalization(
    finalStops.map(s => s.personalization),
    finalStops.map(s => s.narrativeRole),
  );
  if (!personalizationValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Personalization validation:\n` +
      personalizationValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const totalDirectives = finalStops.reduce(
      (sum, s) => sum + s.personalization.adaptations.length, 0,
    );
    const explicitStops = finalStops.filter(
      s => s.personalization.allowExplicitQuestion,
    ).length;
    console.log(
      `[TourPlanner] Implicit personalization: ${totalDirectives} adaptation directives across ${finalStops.length} stops. ` +
      `Explicit questions allowed at ${explicitStops} reflection moments.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP VALIDATION: Negative guidance
  // ═══════════════════════════════════════════════════════════════════════
  const negGuidanceValidation = validateNegativeGuidance(
    finalStops.map(s => s.negativeGuidance),
  );
  if (!negGuidanceValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Negative guidance validation:\n` +
      negGuidanceValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const ngCount = finalStops.filter(s => s.negativeGuidance).length;
    console.log(
      `[TourPlanner] Negative guidance: ${ngCount}/${finalStops.length} stops have counterintuitive viewing directions.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP VALIDATION: Visitor identity mirroring
  // ═══════════════════════════════════════════════════════════════════════
  const mirroringValidation = validateVisitorMirroring(
    finalStops.map(s => s.visitorMirroring),
  );
  if (!mirroringValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Visitor mirroring validation:\n` +
      mirroringValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    console.log(
      `[TourPlanner] Visitor mirroring: all ${finalStops.length} stops adapted for "${visitorContext}" context.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Guide vulnerability (exactly 1)
  // ═══════════════════════════════════════════════════════════════════════
  const vulnerabilityIdx = selectVulnerabilityStop(finalStops);
  finalStops[vulnerabilityIdx].guideVulnerability = generateGuideVulnerability(
    finalStops[vulnerabilityIdx].exhibit,
    vulnerabilityIdx,
  );

  const vulnValidation = validateGuideVulnerability(
    finalStops.map(s => s.guideVulnerability),
  );
  if (!vulnValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Guide vulnerability validation:\n` +
      vulnValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const v = finalStops[vulnerabilityIdx].guideVulnerability!;
    console.log(
      `[TourPlanner] Guide vulnerability: stop ${vulnerabilityIdx + 1} (${v.kind}) — "${v.subject}".`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP VALIDATION: Emotional arc consistency
  // ═══════════════════════════════════════════════════════════════════════
  const arcResult = validateEmotionalArc(
    finalStops.map(s => s.emotionalIntent),
  );
  if (!arcResult.valid) {
    console.warn(
      `[TourPlanner] ⚠ Emotional arc validation:\n` +
      arcResult.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const curveStr = arcResult.curve.join(" → ");
    console.log(
      `[TourPlanner] Emotional arc: intensity curve [${curveStr}]. ` +
      `Arc shape: ${arcResult.hasArcShape ? "✓" : "✗"}. ` +
      `Ending earned: ${arcResult.endingEarned ? "✓" : "✗"}.`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // THREE-ACT STRUCTURE — Assign every stop to an act, repair alignment
  // ═══════════════════════════════════════════════════════════════════════
  const actStructure = buildActStructure(finalStops);

  // Repair any role/act misalignment caused by act boundaries falling
  // on stops whose role doesn't match the act's allowed set.
  repairActRoleAlignment(finalStops);

  const actValidation = validateTourActs(
    actStructure,
    finalStops.map(s => s.narrativeRole),
    finalStops.map(s => s.emotionalIntent),
  );
  if (!actValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Three-act structure validation:\n` +
      actValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const actSummary = actStructure.acts
      .map(a => `Act ${a.act}: stops ${a.startStopIndex + 1}–${a.endStopIndex + 1} (${a.stopCount})`)
      .join("; ");
    console.log(`[TourPlanner] Three-act structure: ${actSummary}`);
  }
  if (actValidation.warnings.length > 0) {
    console.log(
      `[TourPlanner] Act emotional-intent notes:\n` +
      actValidation.warnings.map(w => `  ℹ ${w}`).join("\n"),
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP: TRANSITION SMOOTHNESS — Replace weak transitions (Agent P2)
  // ═══════════════════════════════════════════════════════════════════════
  {
    const transAnalysis = analyzeTransitions(finalStops, DEFAULT_TRANSITION_CONFIG);
    if (transAnalysis.weakestScore < DEFAULT_TRANSITION_CONFIG.minCompositeScore || transAnalysis.factViolations > 0) {
      const { replacements } = optimizeTransitions(finalStops, theme, DEFAULT_TRANSITION_CONFIG);
      if (replacements > 0) {
        console.log(
          `[TourPlanner] Transition engine: replaced ${replacements} weak transition(s) ` +
          `(avg score: ${transAnalysis.averageScore.toFixed(2)} → optimized)`,
        );
      }
      if (transAnalysis.factViolations > 0) {
        console.warn(
          `[TourPlanner] ⚠ Fixed ${transAnalysis.factViolations} fact-implying transition(s)`,
        );
      }
    } else {
      console.log(
        `[TourPlanner] Transitions OK (avg score: ${transAnalysis.averageScore.toFixed(2)}, ` +
        `weakest: ${transAnalysis.weakestScore.toFixed(2)})`,
      );
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP: PHRASE DIVERSITY — Compute n-gram repetition (Agent P3)
  // ═══════════════════════════════════════════════════════════════════════
  {
    const diversityMetrics = computeDiversityMetrics(finalStops, DEFAULT_DIVERSITY_CONFIG);
    if (diversityMetrics.hooks.repeatedHooks.length > 0) {
      console.warn(
        `[TourPlanner] ⚠ Phrase diversity: ${diversityMetrics.hooks.repeatedHooks.length} repeated hook(s) detected ` +
        `(diversity score: ${diversityMetrics.diversityScore.toFixed(2)})`,
      );
    } else {
      console.log(
        `[TourPlanner] Phrase diversity OK (score: ${diversityMetrics.diversityScore.toFixed(2)}, ` +
        `bigram repeat: ${(diversityMetrics.bigrams.repetitionRate * 100).toFixed(1)}%, ` +
        `trigram repeat: ${(diversityMetrics.trigrams.repetitionRate * 100).toFixed(1)}%)`,
      );
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP: PAUSE PLACEMENT — Arc-aware silence directives (Agent P4)
  // ═══════════════════════════════════════════════════════════════════════
  {
    const pauseAnalysis = placePauses(finalStops, DEFAULT_PAUSE_CONFIG);
    const audioCheck = validateAudioSafety(finalStops);
    if (audioCheck.violations > 0) {
      console.warn(
        `[TourPlanner] ⚠ Pause audio safety: ${audioCheck.violations} violation(s)\n` +
        audioCheck.details.map(d => `  - ${d}`).join("\n"),
      );
    } else {
      console.log(
        `[TourPlanner] Pauses OK: ${pauseAnalysis.totalPauses} placed ` +
        `(${pauseAnalysis.totalDurationSec.toFixed(1)}s total, ` +
        `quality: ${pauseAnalysis.qualityScore.toFixed(2)})`,
      );
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP: MEANING WRAPPER — Eliminate detail dumps (Agent P5)
  // ═══════════════════════════════════════════════════════════════════════
  {
    const meaningAnalysis = analyzeAndWrapTour(finalStops, theme, DEFAULT_MEANING_CONFIG);
    if (meaningAnalysis.totalDetailDumps > 0) {
      const { replacements, unsupportedClaims } = applyMeaningWrappers(finalStops, theme, DEFAULT_MEANING_CONFIG);
      console.log(
        `[TourPlanner] Meaning wrapper: ${meaningAnalysis.totalDetailDumps} detail dump(s) detected, ` +
        `${replacements} wrapped (quality: ${meaningAnalysis.qualityScore.toFixed(2)})`,
      );
      if (unsupportedClaims > 0) {
        console.warn(`[TourPlanner] ⚠ ${unsupportedClaims} unsupported claim(s) rejected by meaning wrapper`);
      }
    } else {
      console.log(
        `[TourPlanner] Meaning wrapper OK — no detail dumps (quality: ${meaningAnalysis.qualityScore.toFixed(2)})`,
      );
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Intra-tour guide memory (≤ 3)
  // ═══════════════════════════════════════════════════════════════════════
  const memorySlots = selectGuideMemorySlots(finalStops);
  for (const [stopIdx, { trigger, refIndex }] of memorySlots) {
    finalStops[stopIdx].guideMemoryReference = generateGuideMemoryReference(
      trigger, refIndex, stopIdx, finalStops[refIndex],
    );
  }

  const memValidation = validateGuideMemoryReferences(
    finalStops.map(s => s.guideMemoryReference),
  );
  if (!memValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Guide memory validation:\n` +
      memValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const memCount = finalStops.filter(s => s.guideMemoryReference).length;
    if (memCount > 0) {
      const memSummary = finalStops
        .map((s, i) => s.guideMemoryReference
          ? `stop ${i + 1} → stop ${s.guideMemoryReference.referenceStopIndex + 1} (${s.guideMemoryReference.trigger})`
          : null)
        .filter(Boolean)
        .join("; ");
      console.log(
        `[TourPlanner] Guide memory: ${memCount} callbacks. ${memSummary}`,
      );
    } else {
      console.log(`[TourPlanner] Guide memory: no callbacks (tour too short).`);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Inflection moments (1–2 per tour)
  // ═══════════════════════════════════════════════════════════════════════
  const inflectionSlots = selectInflectionSlots(finalStops);
  for (const [idx, domain] of inflectionSlots) {
    finalStops[idx].inflectionMoment = generateInflectionMoment(
      finalStops[idx].exhibit, domain,
    );
  }

  const inflectionValidation = validateInflectionMoments(
    finalStops.map(s => s.inflectionMoment),
  );
  if (!inflectionValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Inflection moment validation:\n` +
      inflectionValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const infCount = finalStops.filter(s => s.inflectionMoment).length;
    const infSummary = finalStops
      .map((s, i) => s.inflectionMoment
        ? `stop ${i + 1} (${s.inflectionMoment.domain})`
        : null)
      .filter(Boolean)
      .join("; ");
    console.log(
      `[TourPlanner] Inflection moments: ${infCount} turning points. ${infSummary}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Micro stories (2–3 per tour)
  // ═══════════════════════════════════════════════════════════════════════
  const microStorySlots = selectMicroStorySlots(finalStops);
  const microSubjectsUsed = new Set<MicroStorySubject>();
  for (const idx of microStorySlots) {
    finalStops[idx].microStory = generateMicroStory(
      finalStops[idx].exhibit, idx, microSubjectsUsed,
    );
  }

  const microValidation = validateMicroStories(
    finalStops.map(s => s.microStory),
  );
  if (!microValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Micro story validation:\n` +
      microValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const msCount = finalStops.filter(s => s.microStory).length;
    const msSummary = finalStops
      .map((s, i) => s.microStory
        ? `stop ${i + 1} (${s.microStory.subject})`
        : null)
      .filter(Boolean)
      .join("; ");
    console.log(
      `[TourPlanner] Micro stories: ${msCount} assigned. ${msSummary}`,
    );
  }

  // ── Generate the orientation step ────────────────────────────────────
  // This is spoken BEFORE the first object.  It grounds the visitor in
  // the museum and previews the story ahead.
  const orientation = generateOrientation(
    museum,
    theme,
    narrativeQuestion,
    finalStops,
  );
  console.log(`[TourPlanner] Orientation generated — teasers from stops 1-${Math.min(finalStops.length, 3)}`);
  
  // Build the planned tour
  const plannedTour: PlannedTour = {
    theme,
    museum,
    language,
    tourMode: resolvedMode,
    narrativeQuestion,
    emotionalArc,
    orientation,
    
    opening: {
      hook: theme.openingHook,
      themeIntro: `Today's theme: ${theme.name}. ${theme.centralQuestion}`,
      promise: `Over the next ${durationMinutes} minutes, I'll show you ${finalStops.length} remarkable pieces that explore this question. If you want to change direction or skip ahead at any point, just ask — this is your tour.`,
      arcIntro: `${emotionalArc.startingPoint} ${emotionalArc.trajectory}`,
    },
    
    stops: finalStops,
    
    closing: {
      narrativeReturn: generateNarrativeReturn(theme),
      modernConnection: generateModernConnection(theme),
      lingeringThought: generateLingeringThought(theme),
      thankyou: `Thanks for walking with me. Take your time on the way out.`,
    },

    afterYouLeave: generateAfterYouLeave(theme),
    
    // Personal takeaway - leaves the visitor changed, not just informed
    finalReflection: personalTakeaway,
    
    estimatedDurationMin: durationMinutes,
    stopCount: finalStops.length,

    // Story threads woven through the tour
    storyThreads,

    /** Constraint enforcement metadata (for diagnostics / quality gates) */
    constraintEnforcement: {
      passed: enforcement.passed,
      overallScore: enforcement.validation.overallScore,
      wasReordered: enforcement.wasReordered,
      attempts: enforcement.attempts,
      failedConstraints: enforcement.validation.failedConstraints,
      constraintScores: Object.fromEntries(
        enforcement.validation.constraints.map(c => [c.id, c.score]),
      ),
    },

    // Post-visit continuity — one small action after leaving
    postVisitContinuity: generatePostVisitContinuity(theme),

    // Three-act dramatic structure
    actStructure,

    // Unresolved thread — placeholder, assigned below after postVisitContinuity exists
    unresolvedThread: null as unknown as UnresolvedThread,
  };

  // ═══════════════════════════════════════════════════════════════════════
  // PRODUCTIVE AMBIGUITY — Select one thread to leave unresolved
  // ═══════════════════════════════════════════════════════════════════════
  const unresolvedThread = selectUnresolvedThread(
    storyThreads, finalStops, plannedTour.postVisitContinuity,
  );
  if (unresolvedThread) {
    plannedTour.unresolvedThread = unresolvedThread;
  }

  const utValidation = validateUnresolvedThread(
    plannedTour.unresolvedThread || undefined,
    storyThreads.map(t => t.id),
    finalStops.length,
  );
  if (!utValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Unresolved thread validation:\n` +
      utValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else if (unresolvedThread) {
    console.log(
      `[TourPlanner] Productive ambiguity: thread "${unresolvedThread.threadLabel}" ` +
      `left unresolved (setup stop ${unresolvedThread.setupStopIndex + 1}, ` +
      `acknowledged stop ${unresolvedThread.acknowledgeStopIndex + 1}).`,
    );
  }
  
  // Validate post-visit continuity
  const pvValidation = validatePostVisitContinuity(plannedTour.postVisitContinuity);
  if (!pvValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Post-visit continuity validation:\n` +
      pvValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const pv = plannedTour.postVisitContinuity;
    console.log(
      `[TourPlanner] Post-visit continuity: ${pv.kind} — "${pv.subject}".`,
    );
  }

  // Validate spatial narratives (every stop must have one)
  const spatialValidation = validateSpatialNarratives(
    finalStops.map(s => s.spatialNarrative),
  );
  if (!spatialValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Spatial narrative validation:\n` +
      spatialValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const cueKinds = new Set(finalStops.flatMap(s => s.spatialNarrative.cues));
    console.log(
      `[TourPlanner] Spatial narratives: ${finalStops.length} stops, ` +
      `${cueKinds.size} distinct cue kinds [${[...cueKinds].join(", ")}].`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Attention resets (≥ 2 per tour)
  // ═══════════════════════════════════════════════════════════════════════
  const resetSlots = selectAttentionResetSlots(finalStops);
  for (const { resetIndex, denseIndex } of resetSlots) {
    finalStops[resetIndex].attentionReset = generateAttentionReset(
      finalStops[resetIndex].exhibit, resetIndex, denseIndex,
    );
  }

  const resetValidation = validateAttentionResets(
    finalStops.map(s => s.attentionReset),
  );
  if (!resetValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Attention reset validation:\n` +
      resetValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const resetCount = finalStops.filter(s => s.attentionReset).length;
    const resetSummary = finalStops
      .map((s, i) => s.attentionReset
        ? `stop ${i + 1} (after dense stop ${s.attentionReset.precedingDenseStopIndex + 1})`
        : null)
      .filter(Boolean)
      .join("; ");
    console.log(
      `[TourPlanner] Attention resets: ${resetCount} cognitive breathers. ${resetSummary}`,
    );
  }

  // Validate guide confidence (every stop, ≥ 2 distinct levels)
  const confValidation = validateGuideConfidence(
    finalStops.map(s => s.guideConfidence),
  );
  if (!confValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Guide confidence validation:\n` +
      confValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const levels = new Set(finalStops.map(s => s.guideConfidence.confidenceLevel));
    console.log(
      `[TourPlanner] Guide confidence: ${levels.size} distinct levels ` +
      `[${[...levels].join(", ")}].`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Temporal immediacy (≥ 1 per tour)
  // ═══════════════════════════════════════════════════════════════════════
  const immediacySlots = selectTemporalImmediacySlots(finalStops);
  for (const idx of immediacySlots) {
    finalStops[idx].temporalImmediacy = generateTemporalImmediacy(
      finalStops[idx].exhibit, idx,
    );
  }

  const immediacyValidation = validateTemporalImmediacy(
    finalStops.map(s => s.temporalImmediacy),
  );
  if (!immediacyValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Temporal immediacy validation:\n` +
      immediacyValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const imCount = finalStops.filter(s => s.temporalImmediacy).length;
    const imSummary = finalStops
      .map((s, i) => s.temporalImmediacy
        ? `stop ${i + 1} (${s.temporalImmediacy.anchor})`
        : null)
      .filter(Boolean)
      .join("; ");
    console.log(
      `[TourPlanner] Temporal immediacy: ${imCount} present-moment framing(s). ${imSummary}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Imagination prompts (2–3 per tour)
  // ═══════════════════════════════════════════════════════════════════════
  const imagSlots = selectImaginationSlots(finalStops);
  for (const { idx, kind } of imagSlots) {
    finalStops[idx].imaginationPrompt = generateImaginationPrompt(
      finalStops[idx].exhibit, idx, kind,
    );
  }

  const imagValidation = validateImaginationPrompts(
    finalStops.map(s => s.imaginationPrompt),
  );
  if (!imagValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Imagination prompt validation:\n` +
      imagValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const imagCount = finalStops.filter(s => s.imaginationPrompt).length;
    const imagSummary = finalStops
      .map((s, i) => s.imaginationPrompt
        ? `stop ${i + 1} (${s.imaginationPrompt.kind})`
        : null)
      .filter(Boolean)
      .join("; ");
    console.log(
      `[TourPlanner] Imagination prompts: ${imagCount} invitations. ${imagSummary}`,
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // POST-LOOP ASSIGNMENT + VALIDATION: Cognitive load profiles (every stop)
  // ═══════════════════════════════════════════════════════════════════════
  for (let i = 0; i < finalStops.length; i++) {
    finalStops[i].cognitiveLoadProfile = generateCognitiveLoadProfile(finalStops[i], i);
  }

  const cogLoadValidation = validateCognitiveLoad(
    finalStops.map(s => s.cognitiveLoadProfile),
  );
  if (!cogLoadValidation.valid) {
    console.warn(
      `[TourPlanner] ⚠ Cognitive load validation:\n` +
      cogLoadValidation.errors.map(e => `  - ${e}`).join("\n"),
    );
  } else {
    const densities = finalStops.map(s => s.cognitiveLoadProfile.conceptDensity);
    const avg = (densities.reduce((a, b) => a + b, 0) / densities.length).toFixed(1);
    const heavy = densities.filter(d => d >= 4).length;
    console.log(
      `[TourPlanner] Cognitive load: avg density ${avg}/5, ` +
      `${heavy} heavy stop(s) with adjustments.`,
    );
  }

  console.log(`[TourPlanner] Tour planned: ${plannedTour.stopCount} stops, ${plannedTour.estimatedDurationMin} min`);
  
  return plannedTour;
}

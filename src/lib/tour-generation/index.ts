/**
 * Tour Generation Module
 *
 * Contains helpers and types extracted from the tour generation API route.
 * The route handler (route.ts) imports these to stay focused on orchestration.
 */

export { type TourVibe, type TourPreferences } from "./types";
export {
  getTargetStops,
  convertToExhibitCandidates,
  getEmotionalToneForPhase,
  getEmotionalExpression,
  getStopDuration,
  getWalkingInstructions,
  generateEmbodiedContent,
  generateSpokenText,
  generateWalkingText,
} from "./helpers";
export {
  generateTemplateTour,
  detectMuseumType,
  shouldUseTemplateTour,
  TEMPLATE_TOUR_BANNER,
  TEMPLATE_TOUR_QUALITY_GATE_MIN_SCORE,
  type MuseumType,
  type TemplateTourOptions,
} from "./template-tour";
export {
  attemptRecovery,
  resolveTourQuality,
  RecoveryLogger,
  recoverMuseumNotCovered,
  recoverMuseumDataUnavailable,
  recoverDataInsufficient,
  recoverQualityGateSoft,
  recoverQualityGateHard,
  getTierLabel,
  getTierDescription,
  RESILIENCE_MIN_OBJECTS,
  type TourQualityTier,
  type TourQualityInfo,
  type RecoveryLogEntry,
  type MuseumStub,
  type ResilienceResult,
  type QualityGateRecoveryContext,
  type QualityRecoveryResult,
  type DataRecoveryContext,
  type StaleCacheProbe,
} from "./resilience";

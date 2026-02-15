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

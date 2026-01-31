/**
 * Recommendations Module
 * 
 * Exports for personalized exhibit recommendations
 */

export {
  classifyExhibit,
  CATEGORY_LABELS,
  PERIOD_LABELS,
  MOVEMENT_LABELS,
  type ExhibitCategory,
  type HistoricalPeriod,
  type CulturalOrigin,
  type ArtMovement,
  type ThematicContent,
  type ExhibitClassification,
} from "./categories";

export {
  createEmptyProfile,
  updateProfile,
  getTopInterests,
  calculateMatchScore,
  generateRecommendations,
  generateMiniTour,
  generateRecommendationMessage,
  type InterestProfile,
  type Recommendation,
  type MiniTour,
} from "./engine";

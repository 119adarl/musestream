/**
 * Visit page sub-components
 *
 * Extracted from the monolithic src/app/visit/page.tsx to improve
 * maintainability, testability, and code review ergonomics.
 */

export { PocketModeOverlay, type PocketModeProps } from "./pocket-mode";
export { ExpressModeManager, type ExpressModeManagerProps } from "./express-mode-manager";
export { AudioController, type AudioControllerProps } from "./audio-controller";
export { StopNavigator, type StopNavigatorProps, type PrimaryAction } from "./stop-navigator";
export { useQAPanel, type QAPanelConfig } from "./qa-panel";
export { SilenceMomentOverlay, type SilenceMomentOverlayProps } from "./silence-moment-overlay";
export { ExhibitionCountdownBadge, type ExhibitionCountdownBadgeProps } from "./exhibition-countdown-badge";
export { FamilyKidsControls } from "./family-kids-controls";
export { FieldTripControls } from "./field-trip-controls";
export { CoupleControls } from "./couple-controls";
export { PostTourSummaryOverlay } from "./post-tour-summary-overlay";
export { LocationPrompt } from "./location-prompt";
export { checkArrivalProximity } from "./arrival-toast";
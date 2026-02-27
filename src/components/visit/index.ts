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
export { ReorientationSheet, type ReorientationSheetProps } from "./reorientation-sheet";
export { PostTourFeedback } from "./post-tour-feedback";
export { StopImageGallery, type GalleryItem } from "./stop-image-gallery";
export { StopTransition } from "./stop-transition";
export { TourImageMosaic, type MosaicStop } from "./tour-image-mosaic";
export { LiveReactions, generateGroupReactionSummary, type LiveReactionsProps } from "./live-reactions";
export { AutoplayRecoveryCTA, type AutoplayRecoveryProps } from "./autoplay-recovery-cta";
export { TextOnlyStatusBanner, type TextOnlyStatusBannerProps, type TextOnlyReason } from "./text-only-status-banner";
export {
  ScanHistoryStrip,
  getScanHistory,
  addToScanHistory,
  clearScanHistory,
  type ScanHistoryItem,
} from "./scan-history-strip";
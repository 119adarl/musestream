/**
 * Accessibility Module Exports
 * 
 * Centralized accessibility features including:
 * - Context and settings management
 * - Audio descriptions for visual content
 * - Screen reader utilities
 */

// Context and Provider
export {
  AccessibilityProvider,
  useAccessibility,
  type AccessibilitySettings,
} from "./context";

// Audio descriptions
export {
  generateAudioDescription,
  generateGalleryDescription,
  generateTransitionDescription,
  type AudioDescription,
  type DescriptionLevel,
} from "./audio-descriptions";

// Screen reader utilities
export {
  ScreenReaderOnly,
  Announcer,
  skipLinkTarget,
  useAnnounce,
} from "./screen-reader-utils";

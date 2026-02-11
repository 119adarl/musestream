/**
 * =============================================================================
 * SOFT SOCIAL SHARING - Types
 * =============================================================================
 * 
 * Design principles:
 * - No forced sharing
 * - Save first, share later (after the visit)
 * - Organic, not pushy
 * - Personal, not promotional
 */

// =============================================================================
// SAVED MOMENTS
// =============================================================================

export type MomentType =
  | "artwork"      // A specific piece that moved them
  | "quote"        // Something the guide said
  | "reflection"   // Personal thought or realization
  | "discovery"    // Something unexpected they learned
  | "connection"   // A link they made between pieces
  | "question"     // A question that stayed with them
  | "feeling";     // An emotion or atmosphere

export interface SavedMoment {
  id: string;
  type: MomentType;
  /** When this was saved */
  savedAt: Date;
  /** Stop where this happened */
  stopId: string;
  stopTitle: string;
  /** Museum context */
  museumId: string;
  museumName: string;
  /** The content */
  content: MomentContent;
  /** Optional personal note */
  personalNote?: string;
  /** Has been shared */
  shared: boolean;
  /** Share timestamp */
  sharedAt?: Date;
}

export interface MomentContent {
  /** Primary text (quote, thought, etc.) */
  text: string;
  /** Optional artwork image URL */
  imageUrl?: string;
  /** Artwork title if relevant */
  artworkTitle?: string;
  /** Artist name if relevant */
  artistName?: string;
  /** Attribution for quotes */
  attribution?: string;
}

// =============================================================================
// VISIT JOURNAL
// =============================================================================

export interface VisitJournal {
  id: string;
  userId: string;
  /** Visit date */
  visitDate: Date;
  /** Museum info */
  museumId: string;
  museumName: string;
  /** Tour theme */
  tourTheme: string;
  /** All saved moments */
  moments: SavedMoment[];
  /** Auto-generated summary */
  summary?: JournalSummary;
  /** User's overall reflection */
  personalReflection?: string;
  /** Has been shared */
  shared: boolean;
}

export interface JournalSummary {
  /** Time spent */
  durationMinutes: number;
  /** Stops visited */
  stopsVisited: number;
  /** Favorite moment (most engaged) */
  favoriteMoment?: SavedMoment;
  /** Theme of what they saved */
  emergentTheme?: string;
}

// =============================================================================
// SHARE FORMATS
// =============================================================================

export type ShareFormat =
  | "card"          // Beautiful visual card
  | "text"          // Plain text
  | "story"         // Vertical story format
  | "journal"       // Full journal page
  | "quote_card";   // Quote with attribution

export interface ShareableContent {
  /** Unique share ID */
  shareId: string;
  /** What's being shared */
  type: "moment" | "reflection" | "journal";
  /** Source moment or journal */
  sourceId: string;
  /** Generated content */
  format: ShareFormat;
  /** The shareable content */
  content: {
    text: string;
    imageUrl?: string;
    previewImageUrl?: string;
  };
  /** Where it can be shared */
  platforms: SharePlatform[];
  /** Created timestamp */
  createdAt: Date;
  /** Expiration (for privacy) */
  expiresAt: Date;
}

export type SharePlatform =
  | "copy"          // Copy to clipboard
  | "native"        // Native share sheet
  | "instagram"     // Instagram stories
  | "twitter"       // Twitter/X
  | "whatsapp"      // WhatsApp
  | "email"         // Email
  | "save_image";   // Save as image

// =============================================================================
// SHARE TRIGGERS
// =============================================================================

export interface SharePrompt {
  /** When to show this prompt */
  trigger: ShareTrigger;
  /** The message */
  message: string;
  /** CTA text */
  ctaText: string;
  /** Is dismissible */
  dismissible: boolean;
  /** Don't show again after dismissal */
  respectDismissal: boolean;
}

export type ShareTrigger =
  | "tour_end"           // After completing tour
  | "next_day"           // Day after visit
  | "reflection_saved"   // After saving a reflection
  | "journal_view"       // When viewing past journals
  | "anniversary";       // One year since visit

// =============================================================================
// QUOTE TEMPLATES
// =============================================================================

export interface QuoteTemplate {
  /** Template ID */
  id: string;
  /** Visual style */
  style: "minimal" | "elegant" | "bold" | "artistic";
  /** Background type */
  background: "solid" | "gradient" | "image" | "blur";
  /** Font style */
  fontFamily: string;
  /** Colors */
  colors: {
    background: string;
    text: string;
    accent: string;
  };
}

// =============================================================================
// PRIVACY
// =============================================================================

export interface SharingPrivacy {
  /** User has enabled sharing features */
  sharingEnabled: boolean;
  /** Include museum name in shares */
  includeMuseumName: boolean;
  /** Include visit date */
  includeDate: boolean;
  /** Include personal notes */
  includePersonalNotes: boolean;
  /** Default share expiration days */
  shareExpirationDays: number;
}

export const DEFAULT_PRIVACY: SharingPrivacy = {
  sharingEnabled: true,
  includeMuseumName: true,
  includeDate: true,
  includePersonalNotes: false, // Private by default
  shareExpirationDays: 30,
};

// =============================================================================
// SHARE ETHICS (Museum-controlled)
// =============================================================================
// Museums can configure these to control sharing behavior.
// Defaults are privacy-first and respectful of museum spaces.

export interface ShareEthicsPolicy {
  /** Zones where sharing prompts are suppressed (e.g., memorial halls) */
  suppressedZones: string[];
  /** Never include GPS/location data in shares */
  stripLocationData: boolean;
  /** Require explicit opt-in before first share */
  requireOptIn: boolean;
  /** Strip EXIF metadata from shared images */
  stripImageMetadata: boolean;
  /** Museum has disabled all sharing features */
  sharingDisabledByMuseum: boolean;
  /** Custom share CTA text (museum-branded) */
  customShareCTA?: string;
}

export const DEFAULT_SHARE_ETHICS: ShareEthicsPolicy = {
  suppressedZones: [],
  stripLocationData: true,     // Privacy-first default
  requireOptIn: false,
  stripImageMetadata: true,    // No EXIF leaks
  sharingDisabledByMuseum: false,
};

/**
 * Check if sharing should be suppressed at the current stop.
 * Used before showing any share prompt / CTA.
 */
export function shouldSuppressSharing(
  stopSection: string | undefined,
  policy: ShareEthicsPolicy
): boolean {
  if (policy.sharingDisabledByMuseum) return true;
  if (!stopSection || policy.suppressedZones.length === 0) return false;
  const normalized = stopSection.toLowerCase();
  return policy.suppressedZones.some(zone => normalized.includes(zone.toLowerCase()));
}

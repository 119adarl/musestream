/**
 * =============================================================================
 * EXPLICIT ERROR HANDLING - Types
 * =============================================================================
 * 
 * Rules:
 * - No silent failures
 * - No fake tours
 * - Clear logging
 * - Honest fallbacks
 */

// =============================================================================
// ERROR CODES
// =============================================================================

export type ErrorCode =
  // Tour generation
  | "TOUR_INSUFFICIENT_DATA"
  | "TOUR_GENERATION_FAILED"
  | "TOUR_VALIDATION_FAILED"
  | "TOUR_THEME_UNAVAILABLE"
  | "TOUR_STOPS_BELOW_MINIMUM"
  
  // Content
  | "CONTENT_NOT_FOUND"
  | "CONTENT_STALE"
  | "CONTENT_INVALID"
  | "CONTENT_FETCH_FAILED"
  
  // TTS
  | "TTS_PROVIDER_UNAVAILABLE"
  | "TTS_SYNTHESIS_FAILED"
  | "TTS_VOICE_NOT_FOUND"
  | "TTS_QUOTA_EXCEEDED"
  
  // Museum data
  | "MUSEUM_NOT_FOUND"
  | "MUSEUM_DATA_INCOMPLETE"
  | "MUSEUM_SYNC_FAILED"
  | "MUSEUM_OBJECTS_INSUFFICIENT"
  
  // Navigation
  | "NAVIGATION_NO_ANCHORS"
  | "NAVIGATION_PATH_NOT_FOUND"
  | "NAVIGATION_DATA_MISSING"
  
  // Network
  | "NETWORK_OFFLINE"
  | "NETWORK_TIMEOUT"
  | "NETWORK_API_ERROR"
  
  // Rate limiting
  | "RATE_LIMIT_TOUR"
  | "RATE_LIMIT_TTS"
  | "RATE_LIMIT_QA"
  | "RATE_LIMIT_SCAN"
  | "RATE_LIMIT_GENERAL"
  
  // General
  | "UNKNOWN_ERROR"
  | "VALIDATION_ERROR"
  | "PERMISSION_DENIED";

// =============================================================================
// ERROR SEVERITY
// =============================================================================

export type ErrorSeverity =
  | "critical"   // App cannot continue (show error screen)
  | "blocking"   // Feature cannot work (show fallback)
  | "degraded"   // Feature works partially (show warning)
  | "info";      // Logged but not shown

// =============================================================================
// APP ERROR
// =============================================================================

export interface AppError {
  /** Error code for programmatic handling */
  code: ErrorCode;
  /** Human-readable message */
  message: string;
  /** Severity level */
  severity: ErrorSeverity;
  /** Technical details (for logging) */
  details?: Record<string, unknown>;
  /** User-facing explanation */
  userMessage: string;
  /** Suggested action for user */
  suggestedAction?: string;
  /** Can we recover automatically? */
  recoverable: boolean;
  /** Recovery action if available */
  recoveryAction?: () => Promise<void>;
  /** Timestamp */
  timestamp: Date;
  /** Stack trace (dev only) */
  stack?: string;
}

// =============================================================================
// FALLBACK CONTENT
// =============================================================================

export interface FallbackContent {
  /** Type of fallback */
  type: FallbackType;
  /** What to show the user */
  content: string;
  /** Why we're showing a fallback */
  reason: string;
  /** What features are limited */
  limitedFeatures: string[];
  /** When normal service might resume */
  estimatedResolution?: string;
}

export type FallbackType =
  | "explanation"     // Explain what went wrong
  | "cached"          // Use cached data
  | "simplified"      // Simplified version
  | "manual"          // Manual guidance
  | "retry";          // Offer to retry

// =============================================================================
// ERROR CONTEXT
// =============================================================================

export interface ErrorContext {
  /** Where the error occurred */
  location: string;
  /** What operation was attempted */
  operation: string;
  /** Relevant IDs */
  ids?: {
    tourId?: string;
    stopId?: string;
    museumId?: string;
    userId?: string;
  };
  /** Request info */
  request?: {
    endpoint?: string;
    method?: string;
    statusCode?: number;
  };
}

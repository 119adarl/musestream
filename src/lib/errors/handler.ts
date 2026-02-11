/**
 * =============================================================================
 * ERROR HANDLER - Create, log, and handle errors explicitly
 * =============================================================================
 * 
 * No silent failures. No fake success.
 */

import type { 
  AppError, 
  ErrorCode, 
  ErrorSeverity, 
  ErrorContext,
  FallbackContent,
  FallbackType,
} from "./types";
import { getErrorMessage } from "./messages";
import type { SupportedLanguage } from "../narration/types";

// =============================================================================
// ERROR FACTORY
// =============================================================================

export function createError(
  code: ErrorCode,
  context?: ErrorContext,
  options?: {
    severity?: ErrorSeverity;
    recoverable?: boolean;
    language?: SupportedLanguage;
    details?: Record<string, unknown>;
  }
): AppError {
  const language = options?.language || "en";
  const message = getErrorMessage(code, language);
  
  const error: AppError = {
    code,
    message: message.userMessage,
    severity: options?.severity || getSeverityForCode(code),
    details: {
      ...options?.details,
      context,
    },
    userMessage: message.userMessage,
    suggestedAction: message.suggestedAction,
    recoverable: options?.recoverable ?? isRecoverable(code),
    timestamp: new Date(),
  };
  
  // Capture stack in development
  if (process.env.NODE_ENV === "development") {
    error.stack = new Error().stack;
  }
  
  return error;
}

// =============================================================================
// SEVERITY MAPPING
// =============================================================================

function getSeverityForCode(code: ErrorCode): ErrorSeverity {
  const severityMap: Record<ErrorCode, ErrorSeverity> = {
    // Critical - cannot continue
    TOUR_GENERATION_FAILED: "critical",
    MUSEUM_NOT_FOUND: "critical",
    CONTENT_NOT_FOUND: "critical",
    
    // Blocking - feature won't work
    TOUR_INSUFFICIENT_DATA: "blocking",
    TOUR_VALIDATION_FAILED: "blocking",
    TOUR_THEME_UNAVAILABLE: "blocking",
    TOUR_STOPS_BELOW_MINIMUM: "blocking",
    TTS_PROVIDER_UNAVAILABLE: "blocking",
    TTS_SYNTHESIS_FAILED: "blocking",
    MUSEUM_OBJECTS_INSUFFICIENT: "blocking",
    NAVIGATION_NO_ANCHORS: "blocking",
    NAVIGATION_PATH_NOT_FOUND: "blocking",
    PERMISSION_DENIED: "blocking",
    
    // Degraded - partial functionality
    TTS_VOICE_NOT_FOUND: "degraded",
    TTS_QUOTA_EXCEEDED: "degraded",
    MUSEUM_DATA_INCOMPLETE: "degraded",
    MUSEUM_SYNC_FAILED: "degraded",
    NAVIGATION_DATA_MISSING: "degraded",
    NETWORK_OFFLINE: "degraded",
    NETWORK_TIMEOUT: "degraded",
    CONTENT_STALE: "degraded",
    CONTENT_INVALID: "degraded",
    CONTENT_FETCH_FAILED: "degraded",
    
    // Rate limiting - degraded, user can still use text content
    RATE_LIMIT_TOUR: "degraded",
    RATE_LIMIT_TTS: "degraded",
    RATE_LIMIT_QA: "degraded",
    RATE_LIMIT_SCAN: "degraded",
    RATE_LIMIT_GENERAL: "degraded",
    
    // Info - logged but minimal user impact
    NETWORK_API_ERROR: "degraded",
    UNKNOWN_ERROR: "degraded",
    VALIDATION_ERROR: "info",
  };
  
  return severityMap[code] || "degraded";
}

function isRecoverable(code: ErrorCode): boolean {
  const nonRecoverable: ErrorCode[] = [
    "MUSEUM_NOT_FOUND",
    "TOUR_INSUFFICIENT_DATA",
    "MUSEUM_OBJECTS_INSUFFICIENT",
    "PERMISSION_DENIED",
  ];
  
  return !nonRecoverable.includes(code);
}

// =============================================================================
// ERROR LOGGER
// =============================================================================

interface LogEntry {
  timestamp: Date;
  error: AppError;
  context?: ErrorContext;
}

const errorLog: LogEntry[] = [];
const MAX_LOG_SIZE = 100;

export function logError(error: AppError, context?: ErrorContext): void {
  const entry: LogEntry = {
    timestamp: new Date(),
    error,
    context,
  };
  
  // Add to in-memory log
  errorLog.push(entry);
  if (errorLog.length > MAX_LOG_SIZE) {
    errorLog.shift();
  }
  
  // Console logging (structured)
  const logLevel = error.severity === "critical" ? "error" 
    : error.severity === "blocking" ? "warn" 
    : "info";
  
  const logMessage = {
    level: logLevel,
    code: error.code,
    message: error.message,
    severity: error.severity,
    recoverable: error.recoverable,
    timestamp: error.timestamp.toISOString(),
    context,
    details: error.details,
  };
  
  console[logLevel]("[AppError]", JSON.stringify(logMessage, null, 2));
  
  // Stack trace for critical errors
  if (error.severity === "critical" && error.stack) {
    console.error("[Stack]", error.stack);
  }
  
  // TODO: Send to external logging service in production
  // sendToLoggingService(entry);
}

export function getRecentErrors(count: number = 10): LogEntry[] {
  return errorLog.slice(-count);
}

export function clearErrorLog(): void {
  errorLog.length = 0;
}

// =============================================================================
// FALLBACK GENERATOR
// =============================================================================

export function generateFallback(
  error: AppError,
  language: SupportedLanguage = "en"
): FallbackContent {
  const message = getErrorMessage(error.code, language);
  
  const fallbackType = getFallbackType(error);
  const limitedFeatures = getLimitedFeatures(error);
  
  return {
    type: fallbackType,
    content: message.fallbackContent,
    reason: message.userMessage,
    limitedFeatures,
    estimatedResolution: getEstimatedResolution(error),
  };
}

function getFallbackType(error: AppError): FallbackType {
  switch (error.code) {
    case "NETWORK_OFFLINE":
    case "MUSEUM_SYNC_FAILED":
      return "cached";
    
    case "TTS_PROVIDER_UNAVAILABLE":
    case "TTS_SYNTHESIS_FAILED":
      return "simplified"; // Text instead of audio
    
    case "NETWORK_TIMEOUT":
    case "NETWORK_API_ERROR":
    case "CONTENT_FETCH_FAILED":
      return "retry";
    
    default:
      return "explanation";
  }
}

function getLimitedFeatures(error: AppError): string[] {
  const features: string[] = [];
  
  switch (error.code) {
    case "TTS_PROVIDER_UNAVAILABLE":
    case "TTS_SYNTHESIS_FAILED":
      features.push("Audio narration");
      break;
    
    case "NETWORK_OFFLINE":
      features.push("New tour generation");
      features.push("Q&A beyond cached content");
      break;
    
    case "NAVIGATION_NO_ANCHORS":
    case "NAVIGATION_PATH_NOT_FOUND":
      features.push("Turn-by-turn directions");
      break;
    
    case "MUSEUM_DATA_INCOMPLETE":
      features.push("Full tour experience");
      features.push("Some artwork details");
      break;
  }
  
  return features;
}

function getEstimatedResolution(error: AppError): string | undefined {
  switch (error.code) {
    case "TTS_QUOTA_EXCEEDED":
      return "Usually resolves within a few minutes";
    
    case "NETWORK_TIMEOUT":
      return "Retrying automatically";
    
    case "NETWORK_OFFLINE":
      return "When connection is restored";
    
    default:
      return undefined;
  }
}

// =============================================================================
// ERROR BOUNDARY HELPERS
// =============================================================================

export function isBlockingError(error: AppError): boolean {
  return error.severity === "critical" || error.severity === "blocking";
}

export function shouldShowFallback(error: AppError): boolean {
  return error.severity !== "info" && error.severity !== "critical";
}

export function shouldRetry(error: AppError): boolean {
  const retryableCodes: ErrorCode[] = [
    "NETWORK_TIMEOUT",
    "NETWORK_API_ERROR",
    "TTS_SYNTHESIS_FAILED",
    "CONTENT_FETCH_FAILED",
    "TOUR_VALIDATION_FAILED",
  ];
  
  return error.recoverable && retryableCodes.includes(error.code);
}

// =============================================================================
// ASSERTION HELPERS
// =============================================================================

export function assertTourGenerated(
  tour: unknown,
  museumId: string
): asserts tour is NonNullable<typeof tour> {
  if (!tour) {
    const error = createError("TOUR_GENERATION_FAILED", {
      location: "tour-generation",
      operation: "generate-tour",
      ids: { museumId },
    });
    logError(error);
    throw error;
  }
}

export function assertMinimumStops(
  stopCount: number,
  minimum: number,
  tourId: string
): void {
  if (stopCount < minimum) {
    const error = createError("TOUR_STOPS_BELOW_MINIMUM", {
      location: "tour-validation",
      operation: "validate-stop-count",
      ids: { tourId },
    }, {
      details: { stopCount, minimum },
    });
    logError(error);
    throw error;
  }
}

export function assertDataSufficiency(
  objectCount: number,
  minimum: number,
  museumId: string
): void {
  if (objectCount < minimum) {
    const error = createError("MUSEUM_OBJECTS_INSUFFICIENT", {
      location: "data-sufficiency-check",
      operation: "check-object-count",
      ids: { museumId },
    }, {
      details: { objectCount, minimum },
    });
    logError(error);
    throw error;
  }
}

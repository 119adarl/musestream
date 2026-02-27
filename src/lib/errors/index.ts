/**
 * =============================================================================
 * EXPLICIT ERROR HANDLING
 * =============================================================================
 * 
 * Rules:
 * - No silent failures
 * - No fake tours
 * - Clear logging
 * - Honest fallbacks
 * 
 * Usage:
 * 
 *   import { 
 *     createError, 
 *     logError, 
 *     generateFallback,
 *     assertDataSufficiency
 *   } from '@/lib/errors';
 *   
 *   // Create and log an error
 *   const error = createError("TOUR_INSUFFICIENT_DATA", {
 *     location: "tour-generator",
 *     operation: "generate-tour",
 *     ids: { museumId: "met" }
 *   });
 *   logError(error);
 *   
 *   // Generate fallback content
 *   const fallback = generateFallback(error, "en");
 *   // {
 *   //   type: "explanation",
 *   //   content: "We need at least 30 verified artworks...",
 *   //   reason: "This museum doesn't have enough verified artwork data...",
 *   //   limitedFeatures: []
 *   // }
 *   
 *   // Assertions that throw on failure
 *   assertDataSufficiency(objectCount, 30, museumId);
 */

// Types
export type {
  ErrorCode,
  ErrorSeverity,
  AppError,
  FallbackContent,
  FallbackType,
  ErrorContext,
} from "./types";

// Messages
export { getErrorMessage } from "./messages";

// Handler
export {
  createError,
  logError,
  getRecentErrors,
  clearErrorLog,
  generateFallback,
  isBlockingError,
  shouldShowFallback,
  shouldRetry,
  assertTourGenerated,
  assertMinimumStops,
  assertDataSufficiency,
} from "./handler";

// Error Contract — single source of truth for user-facing errors
export {
  ERROR_CODES,
  ERROR_CONTRACT,
  resolveFailure,
  resolveError,
  isKnownFailure,
  getCodesByCategory,
  getCodesBySeverity,
} from "./error-contract";
export type {
  ErrorContractCode,
  ErrorContractEntry,
  ContractSeverity,
  ErrorCategory,
  UIAction,
  ContractLanguage,
  ResolvedError,
} from "./error-contract";

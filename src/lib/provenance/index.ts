/**
 * =============================================================================
 * CONTENT PROVENANCE & FRESHNESS TRACKING
 * =============================================================================
 * 
 * Every piece of information must be traceable.
 * The guide adapts its language based on confidence.
 * 
 * Components:
 * 
 * 1. TYPES
 *    - SourceType: museum_official, academic_publication, ai_inference...
 *    - ConfidenceLevel: verified, high, medium, low, speculative, uncertain
 *    - ContentProvenance: Full tracking record
 * 
 * 2. CONFIDENCE CALCULATION
 *    - Source reliability weights
 *    - Freshness impact
 *    - Conflict detection
 *    - Aggregate confidence
 * 
 * 3. LANGUAGE ADAPTATION
 *    - Hedging phrases per confidence level
 *    - Source mentions
 *    - Uncertainty disclosures
 * 
 * Usage:
 * 
 *   import { 
 *     calculateConfidence,
 *     getProvenanceLanguageAdapter 
 *   } from '@/lib/provenance';
 *   
 *   // Calculate confidence
 *   const confidence = calculateConfidence(
 *     primarySource,
 *     supportingSources,
 *     freshness
 *   );
 *   
 *   // Adapt language
 *   const adapter = getProvenanceLanguageAdapter();
 *   adapter.setLanguage('es');
 *   
 *   const adaptedContent = adapter.wrapWithConfidence(
 *     "This painting was created in 1889",
 *     provenance
 *   );
 *   
 *   // Result for low confidence:
 *   // "It's thought that this painting was created in 1889"
 */

// Types
export type {
  SourceType,
  ContentSource,
  ConfidenceLevel,
  ConfidenceMetrics,
  ConfidenceFactor,
  ContentProvenance,
  ContentType,
  FreshnessInfo,
  StaleRisk,
  LanguageAdaptation,
  HedgingConfig,
  CitationConfig,
} from "./types";

// Confidence Calculation
export {
  calculateConfidence,
  calculateFreshness,
  aggregateConfidence,
} from "./confidence";

// Language Adaptation
export {
  ProvenanceLanguageAdapter,
  getProvenanceLanguageAdapter,
} from "./language-adaptation";

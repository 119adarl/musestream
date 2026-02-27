/**
 * TTS Module Exports
 * High-quality text-to-speech with:
 * - Natural Hebrew support
 * - Expressive English guide character voices
 * - Pronunciation enhancement for museum terms
 * - Neural TTS Only policy (browser TTS forbidden)
 * - Audio caching per (textHash, voiceId)
 */

// Main service
export { ttsService } from "./tts-service";

// =============================================================================
// NEW NEURAL TTS PROVIDERS (Recommended)
// =============================================================================
export { elevenLabsNeural, ElevenLabsNeuralProvider } from "./elevenlabs-neural";

// Hugging Face open-source TTS (multi-model with failover)
export {
  huggingFaceProvider,
  HuggingFaceNeuralProvider,
  HF_TTS_MODELS,
  HF_VOICE_PERSONALITIES,
  getHFQualityMetrics,
  ssmlToNaturalText,
} from "./huggingface-provider";
export type { HFModelConfig, HFVoicePersonalityConfig } from "./huggingface-provider";

// Audio cache
export { audioCache, generateCacheKey } from "./audio-cache";
export type { CachedAudio, CacheStats } from "./audio-cache";

// =============================================================================
// SSML & PRONUNCIATION
// =============================================================================

// SSML builder for natural speech
export {
  wrapInSSML,
  buildStopNarrationSSML,
  buildQAAnswerSSML,
  buildNavigationSSML,
  buildIntroOutroSSML,
  validateSSML,
  ssmlToPlainText,
  PAUSE,
  EMPHASIS,
} from "./ssml-builder";
export type { SSMLOptions, SSMLSegment } from "./ssml-builder";

// Pronunciation dictionary
export {
  pronunciationDictionary,
  lookupPronunciation,
  getEntriesByCategory,
  getEntriesByLanguage,
  applyPronunciationRules,
  applyPronunciationRulesPlain,
  addPronunciation,
  getDictionaryStats,
} from "./pronunciation-dictionary";
export type { PronunciationEntry } from "./pronunciation-dictionary";

// =============================================================================
// LEGACY PROVIDERS (for backwards compatibility)
// =============================================================================
export { elevenlabsProvider, HEBREW_VOICE_PRESETS } from "./elevenlabs-provider";

// Edge TTS — free neural voices (Azure-quality, no API key required)
export {
  synthesizeWithEdge,
  isEdgeTTSAvailable,
  getEdgeVoices,
  getPacingRate,
  getPacingPitch,
} from "./edge-provider";

// Hebrew phonetics for pronunciation enhancement
export {
  prepareHebrewForTTS,
  preprocessHebrewText,
  isHebrewText,
  getHebrewOrdinal,
  addHebrewPauses,
  convertNumbersToHebrewWords,
} from "./hebrew-phonetics";

// English pronunciation enhancement
export {
  enhancePronunciation,
  prepareTextForTTS,
  optimizePacing,
  TTS_TEST_SENTENCES,
  getTestSentences,
} from "./pronunciation";

// Guide character system for expressive voices
export {
  GUIDE_CHARACTERS,
  ENGLISH_GUIDE_VOICES,
  getGuideCharacter,
  getAllGuideCharacters,
  getVoiceIdForCharacter,
  getVoiceSettingsForCharacter,
  getSSMLStyleForCharacter,
  getRecommendedCharacter,
  createVoiceProfileForCharacter,
  getPreviewTextForCharacter,
} from "./guide-characters";
export type { GuideCharacter, GuideCharacterInfo, SSMLStyleConfig } from "./guide-characters";

// Types
export type {
  TTSProvider,
  TTSProviderType,
  TTSSynthesisRequest,
  TTSSynthesisResponse,
  VoiceProfile,
  VoiceGender,
  VoicePersonality,
  TTSPacing,
  TTSCacheEntry,
  GuideCharacterType,
  // New Neural TTS types
  NeuralTTSProvider,
  NeuralVoiceInfo,
  SynthesisResult,
  ApprovedTTSProviderType,
} from "./types";

export {
  TTS_PACING_RATES,
  DEFAULT_VOICE_PREFERENCES,
  // Neural TTS Only policy enforcement
  APPROVED_TTS_PROVIDERS,
  FORBIDDEN_TTS_PROVIDERS,
  isApprovedTTSProvider,
  isForbiddenTTSProvider,
} from "./types";

// Humanity Check - validate audio sounds human before playing
export {
  performHumanityCheck,
  validateBeforePlay,
  quickHumanityCheck,
  enhanceForHumanity,
  PAUSE_MARKERS,
  NATURAL_MARKERS,
  CHECK_WEIGHTS,
  DEFAULT_MIN_SCORE,
  getMarkersForLanguage,
} from "./humanity-check";

// Multi-language voice mapping — centralized voice selection for all providers
export {
  getVoiceForLanguage,
  getElevenLabsModelForLanguage,
  validateAllLanguageVoices,
  getLocaleForLanguage,
  ELEVENLABS_LANGUAGE_CONFIG,
  EDGE_LANGUAGE_CONFIG,
} from "./voice-mapping";

export type {
  VoiceMapping,
  ProviderLanguageConfig,
} from "./voice-mapping";

export type {
  HumanityCheckResult,
  HumanityCheckOptions,
  CheckDetail,
} from "./humanity-check";

// =============================================================================
// LONGFORM NARRATION (45-90 second chunks)
// =============================================================================
// 
// IMPORTANT: Use longform chunking for all narration content.
// Short sentence-by-sentence chunking causes robotic cadence.
// 
// Longform chunks allow the TTS engine to:
// - Develop natural prosody across sentences
// - Maintain emotional consistency
// - Create smooth transitions between ideas
// 
// Short chunks (10-18s) are ONLY for:
// - Walking directions (need interruptibility)
// - Real-time Q&A responses

export {
  chunkForLongform,
  getPlaybackTiming,
  estimateChunkCount,
  migrateToLongform,
  getChunksToPreload,
  LONGFORM_CHUNK_CONFIG,
  DEFAULT_STREAMING_CONFIG,
} from "./longform-chunking";

export type {
  LongformChunk,
  LongformChunkedNarration,
  StreamingConfig,
} from "./longform-chunking";

// =============================================================================
// TTS QUALITY GATE
// =============================================================================
// 
// Blocks production build if TTS quality standards are not met.
// Run with: npm run tts:quality-gate

export {
  runTTSQualityGate,
  isTTSProductionReady,
  getTTSQualitySummary,
} from "./quality-gate";

export type {
  QualityGateResult,
  QualityCheck,
} from "./quality-gate";

// Audio quality gate — perceptual variation & human-likeness analysis
export {
  analyzeSSMLQuality,
  runAudioQualityGate,
} from "./audio-quality-gate";

export type {
  AudioQualityCheck,
  AudioQualityResult,
  AudioQualityGateResult,
  RemediationAction,
} from "./audio-quality-gate";

// =============================================================================
// COST OPTIMIZATION SYSTEM
// =============================================================================
//
// Reduces ElevenLabs TTS costs from $1.50/tour to <$0.10/tour:
//
//   1. Redis cache (30-day TTL) — eliminates repeat synthesis
//   2. Audio CDN (R2/S3 + CloudFront) — sub-50ms edge delivery
//   3. Batch synthesizer — reduces per-call overhead
//   4. Tier router — premium=ElevenLabs, free=Edge TTS ($0)
//   5. Usage tracker — cost analytics and popular stop identification
//   6. Pre-generator — weekly warm-up of top 100 tours
//
// Target: 85% cost reduction at 10K tours/day scale.

// Redis TTS Cache
export {
  redisTTSCache,
  generateRedisCacheKey,
} from "./redis-cache";

export type {
  RedisCachedAudio,
  RedisCacheStats,
} from "./redis-cache";

// Audio CDN (Cloudflare R2 / AWS S3)
export {
  audioCDN,
  generateObjectKey,
  hashTextForCDN,
} from "./audio-cdn";

export type {
  CDNUploadResult,
  CDNConfig,
  CDNStats,
} from "./audio-cdn";

// Batch TTS Synthesizer
export {
  synthesizeBatch,
  estimateBatchCost,
} from "./batch-synthesizer";

export type {
  BatchRequest,
  BatchResult,
  BatchStopResult,
  BatchProgress,
  BatchStop,
} from "./batch-synthesizer";

// Tier Router
export {
  synthesizeWithTier,
  detectUserTier,
  getRoutingDecision,
  getTierCostProfile,
} from "./tier-router";

export type {
  UserTier,
  RoutingDecision,
  TierSynthesisRequest,
  TierSynthesisResult,
} from "./tier-router";

// Provider Health — circuit breaker, timeout budgets, failover tracing
export {
  isHealthy as isProviderHealthy,
  getSkipReason,
  getTimeoutBudget,
  recordSuccess as recordProviderSuccess,
  recordFailure as recordProviderFailure,
  getHealthSnapshot,
  getAllHealthSnapshots,
  buildDegradedReason,
} from "./provider-health";

export type {
  ProviderName,
  CircuitState,
  ProviderHealthSnapshot,
  FailoverStep,
  FailoverTrace,
} from "./provider-health";

// Usage Tracker
export {
  trackTTSUsage,
  hashTextForTracking,
  getAnalyticsDashboard,
  getTopStopsForPreGeneration,
  startUsageTracking,
  stopUsageTracking,
  resetUsageCounters,
} from "./usage-tracker";

export type {
  TTSUsageEvent,
  CostBreakdown,
  PopularStop,
  DailyMetrics,
  AnalyticsDashboard,
} from "./usage-tracker";

// Pre-Generator
export {
  runPreGeneration,
  preGenerateTour,
} from "./pre-generator";

export type {
  PreGenResult,
  PreGenProgress,
  PreGenTour,
} from "./pre-generator";

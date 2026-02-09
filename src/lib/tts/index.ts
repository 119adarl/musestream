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
export { browserProvider, getBestBrowserVoice } from "./browser-provider";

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
} from "./humanity-check";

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
// - Browser TTS fallback (technical limits)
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

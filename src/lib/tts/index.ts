/**
 * TTS Module Exports
 * High-quality text-to-speech with:
 * - Natural Hebrew support
 * - Expressive English guide character voices
 * - Pronunciation enhancement for museum terms
 */

// Main service
export { ttsService } from "./tts-service";

// Providers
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
  createVoiceProfileForCharacter,
} from "./guide-characters";
export type { GuideCharacter, GuideCharacterInfo } from "./guide-characters";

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
} from "./types";

export {
  TTS_PACING_RATES,
  DEFAULT_VOICE_PREFERENCES,
} from "./types";

/**
 * TTS Client-Safe Exports
 * 
 * These exports are safe to use in client components (browser).
 * They do NOT include any Node.js-specific modules (fs, path, etc.)
 */

// Guide character system (client-safe)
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
  getPhaseVoiceModulation,
  applyPhaseModulation,
  getExpressiveSettings,
} from "./guide-characters";

export type { 
  GuideCharacter, 
  GuideCharacterInfo, 
  SSMLStyleConfig,
  NarrativePhase as VoiceNarrativePhase,
  PhaseVoiceDelta,
} from "./guide-characters";

// Types (client-safe)
export type {
  TTSProviderType,
  VoiceProfile,
  VoiceGender,
  VoicePersonality,
  TTSPacing,
  GuideCharacterType,
  ApprovedTTSProviderType,
} from "./types";

export {
  TTS_PACING_RATES,
  DEFAULT_VOICE_PREFERENCES,
  APPROVED_TTS_PROVIDERS,
  FORBIDDEN_TTS_PROVIDERS,
  isApprovedTTSProvider,
  isForbiddenTTSProvider,
} from "./types";

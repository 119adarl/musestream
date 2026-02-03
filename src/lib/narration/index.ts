/**
 * =============================================================================
 * MULTILINGUAL NARRATION SYSTEM
 * =============================================================================
 * 
 * Architecture:
 * 
 * 1. CONTENT MODEL (content-model.ts)
 *    - Language-agnostic "intents"
 *    - NarrationBuilder fluent API
 *    - Separates WHAT to say from HOW
 * 
 * 2. ADAPTER (adapter.ts)
 *    - Cultural adaptation per language
 *    - NOT literal translation
 *    - Preserves personality and emotion
 * 
 * 3. PRONUNCIATION (pronunciation.ts)
 *    - Per-language pronunciation rules
 *    - Artist names, museums, art terms
 *    - SSML phoneme generation
 * 
 * 4. RENDERER (renderer.ts)
 *    - Combines all layers
 *    - Produces final SSML
 *    - Pacing and emotion prosody
 * 
 * Usage:
 * 
 *   import { narration, getNarrationRenderer } from '@/lib/narration';
 *   
 *   // 1. Build language-agnostic content
 *   const script = narration("stop-123")
 *     .personality("storyteller", "warm")
 *     .hook("imagine being here 600 years ago")
 *     .observe("the way light catches the gold leaf")
 *     .insight("the artist hid a secret")
 *     .reveal("that figure is a self-portrait")
 *     .build();
 *   
 *   // 2. Render to specific language
 *   const renderer = getNarrationRenderer();
 *   const spanish = await renderer.render(script, "es");
 *   
 *   console.log(spanish.ssml); // Full SSML for TTS
 *   console.log(spanish.plainText); // Display text
 */

// Types
export type {
  SupportedLanguage,
  LanguageConfig,
  NarrationBeat,
  NarrationScript,
  RenderedNarration,
  INarrationRenderer,
  RenderOptions,
  ValidationResult,
  PronunciationRule,
  BeatType,
  EmotionMarker,
  PacingMarker,
  PersonalityTrait,
  PreservedDetail,
  AdaptationHint,
  AdaptationStrategy,
} from "./types";

// Constants
export { LANGUAGE_CONFIGS } from "./types";

// Content Model
export {
  NarrationBuilder,
  narration,
  preserve,
  adapt,
  TourNarrationBuilder,
  tourNarration,
} from "./content-model";
export type { TourNarration } from "./content-model";

// Pronunciation
export {
  PronunciationManager,
  getPronunciationManager,
} from "./pronunciation";

// Adapter
export {
  getAdapter,
  adaptContent,
  PERSONALITY_EXPRESSIONS,
} from "./adapter";
export type { CulturalAdapter, AdaptationRequest, AdaptedContent } from "./adapter";

// Renderer
export {
  NarrationRenderer,
  getNarrationRenderer,
} from "./renderer";

// Coexistence
export {
  CoexistenceEngine,
  getCoexistenceEngine,
  getRuleReminders,
} from "./coexistence";
export type {
  CoexistenceSignal,
  CoexistenceContext,
  CoexistenceResponse,
  BehaviorModification,
  CulturalAdapter,
  MuseumRules,
} from "./coexistence";

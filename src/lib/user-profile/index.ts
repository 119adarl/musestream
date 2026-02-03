/**
 * =============================================================================
 * USER LEARNING PROFILE
 * =============================================================================
 * 
 * Learns user preferences over time to personalize future tours.
 * 
 * TRACKS:
 * 
 * 1. TOPIC INTERESTS
 *    - technique, biography, symbolism, mystery...
 *    - Score based on engagement (questions, time spent)
 * 
 * 2. DEPTH TOLERANCE
 *    - surface → moderate → deep → scholar
 *    - Learns from "tell me more" vs skipping
 * 
 * 3. PREFERRED TONE
 *    - warm, professional, playful, poetic, direct...
 *    - Matched to guide personality
 * 
 * 4. NATURAL PACE
 *    - Average time per stop
 *    - Narration length preference
 *    - Time-of-day patterns
 * 
 * Usage:
 * 
 *   import { 
 *     EngagementTracker, 
 *     ProfileAdapter,
 *     getProfileStorage 
 *   } from '@/lib/user-profile';
 *   
 *   // Load or create profile
 *   const storage = getProfileStorage();
 *   const profile = storage.load(userId);
 *   
 *   // Track engagement
 *   const tracker = new EngagementTracker(profile);
 *   tracker.startStop(stopId);
 *   tracker.recordQuestion(stopId, ['symbolism', 'mystery']);
 *   tracker.endStop(stopId, ['symbolism']);
 *   
 *   // Adapt for next tour
 *   const adapter = new ProfileAdapter(profile);
 *   const adaptations = adapter.generateAdaptations();
 *   
 *   // Result:
 *   // {
 *   //   guidePersonality: 'storyteller',
 *   //   speakingRateMultiplier: 0.95,
 *   //   depthLevel: 'moderate',
 *   //   emphasizeTopics: ['symbolism', 'mystery'],
 *   //   toneStyle: 'storytelling',
 *   //   personalizedHooks: ['You like finding hidden meanings—look for symbols here.']
 *   // }
 *   
 *   // Save profile
 *   storage.save(profile);
 */

// Types
export type {
  TopicCategory,
  TopicInterest,
  DepthLevel,
  DepthProfile,
  ToneStyle,
  TonePreference,
  PaceProfile,
  TimeOfDayPattern,
  EngagementSignal,
  EngagementEvent,
  UserLearningProfile,
  MuseumPreference,
  ProfileAdaptation,
} from "./types";

// Tracker
export {
  EngagementTracker,
  createDefaultProfile,
} from "./tracker";

// Adapter
export {
  ProfileAdapter,
  describeAdaptations,
} from "./adapter";

// Storage
export {
  ProfileStorage,
  getProfileStorage,
} from "./storage";

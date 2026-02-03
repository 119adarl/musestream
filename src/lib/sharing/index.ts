/**
 * =============================================================================
 * SOFT SOCIAL SHARING
 * =============================================================================
 * 
 * Design principles:
 * - No forced sharing
 * - Save first, share later
 * - Organic, not pushy
 * - Personal, not promotional
 * 
 * Components:
 * 
 * 1. MOMENT MANAGER
 *    - Save moments during the visit
 *    - Quotes, reflections, discoveries
 *    - Visit journal with summary
 * 
 * 2. SHARE GENERATOR
 *    - Beautiful quote cards
 *    - Multiple templates
 *    - Privacy controls
 * 
 * 3. SHARE PROMPTS
 *    - Gentle, after-visit prompts
 *    - Anniversary reminders
 *    - Always dismissible
 * 
 * Usage:
 * 
 *   import { 
 *     getMomentManager, 
 *     getShareGenerator,
 *     getSharePromptManager 
 *   } from '@/lib/sharing';
 *   
 *   // During visit: Save moments
 *   const moments = getMomentManager();
 *   moments.startVisit(userId, museumId, museumName, tourTheme);
 *   moments.saveQuote(stopId, stopTitle, "Art survives because we need to be remembered.");
 *   moments.saveReflection(stopId, stopTitle, "I've never seen blue like this before.");
 *   
 *   // End of visit
 *   const journal = moments.endVisit("Today changed how I see things.");
 *   
 *   // After visit: Generate shareable content
 *   const share = getShareGenerator();
 *   const content = await share.generateMomentShare(journal.moments[0], "quote_card");
 *   await share.share(content, "native");
 *   
 *   // Prompts
 *   const prompts = getSharePromptManager();
 *   const tourEndPrompt = prompts.getPrompt("tour_end");
 */

// Types
export type {
  MomentType,
  SavedMoment,
  MomentContent,
  VisitJournal,
  JournalSummary,
  ShareFormat,
  SharePlatform,
  ShareableContent,
  ShareTrigger,
  SharePrompt,
  QuoteTemplate,
  SharingPrivacy,
} from "./types";

export { DEFAULT_PRIVACY } from "./types";

// Moment Manager
export {
  MomentManager,
  getMomentManager,
} from "./moments";

// Share Generator
export {
  ShareGenerator,
  getShareGenerator,
} from "./share";

// Prompts
export {
  SharePromptManager,
  getSharePromptManager,
} from "./prompts";

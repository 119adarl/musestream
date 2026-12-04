/**
 * Guide Thinking Section — metacognitive narration moments.
 * Split from tour-scriptwriter.ts lines 2599-2643.
 */

import type { Language } from "../i18n/languages";
import type { PlannedStop } from "../tour-planner";
import { BACK_REFERENCE_PHRASES } from "../tour-memory";
import { getRandomFromArray } from "./story-hooks";

export function generateThinkingSection(stop: PlannedStop, language: Language): string | undefined {
  const thinking = stop.guideThinking;
  if (!thinking) return undefined;
  
  const parts: string[] = [];
  
  // Add back-reference if present
  if (thinking.backReference) {
    const { type, pastStopTitle, connectionReason } = thinking.backReference;
    const phrases = BACK_REFERENCE_PHRASES[language]?.[type] || BACK_REFERENCE_PHRASES.en[type];
    let phrase = getRandomFromArray(phrases);
    phrase = phrase.replace("{title}", `"${pastStopTitle}"`);
    
    // Add the connection reason sometimes
    if (connectionReason && Math.random() > 0.5) {
      phrase += ` ${connectionReason}.`;
    }
    
    parts.push(phrase);
  }
  
  // "Thinking aloud" (e.g. "I brought you here because...") is the guide
  // admiring their own tour design. A real guide doesn't explain why they
  // chose a stop — the stop should justify itself. Keep back-references
  // (they build continuity) but skip meta-commentary about the guide's
  // own decision-making.
  // if (thinking.thinkingAloud) { ... } — intentionally skipped
  
  if (parts.length === 0) return undefined;
  
  return parts.join(" ");
}


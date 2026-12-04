/**
 * Engagement Prompt SSML Generation
 * Split from tour-scriptwriter.ts lines 3099-3158.
 */

import type { EngagementPrompt } from "../tour-planner";
import { wrapSSML, enrichSSML, measured, lively, pause, soft, breathPause } from "./ssml";

export function generateEngagementPromptSSML(prompt: EngagementPrompt): { ssml: string; plainText: string } {
  const ssmlParts = [
    // Pause before prompt — let the main script breathe
    pause(800),

    // Prompt itself — soft, warm, inviting, with internal breaks and emphasis
    soft(enrichSSML(prompt.promptText)),

    // Pause after — give space to decide
    pause(1200),
  ];

  return {
    ssml: wrapSSML(ssmlParts.join(" ")),
    plainText: prompt.promptText,
  };
}

/**
 * Generate SSML for a related-story action.
 * This is only played when the visitor accepts a "related-story" prompt.
 */
export function generateRelatedStorySSML(content: string): { ssml: string; plainText: string } {
  const ssmlParts = [
    pause(400),
    lively(enrichSSML(content)),
    breathPause(),
  ];

  return {
    ssml: wrapSSML(ssmlParts.join(" ")),
    plainText: content,
  };
}

/**
 * Generate SSML for the decline response.
 */
export function generateDeclineSSML(declineText: string): { ssml: string; plainText: string } {
  const ssmlParts = [
    soft(enrichSSML(declineText)),
    breathPause(),
  ];
  return {
    ssml: wrapSSML(ssmlParts.join(" ")),
    plainText: declineText,
  };
}


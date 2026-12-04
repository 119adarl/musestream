/**
 * Variation-Aware Phrase Selectors
 * Wraps phrase selection with the VariationTracker to prevent repetition.
 * Split from tour-scriptwriter.ts lines 2443-2598.
 */

import type { Language } from "../i18n/languages";
import type { PlannedStop } from "../tour-planner";
import type { NarrativePhase } from "../narrative-first-builder";
import { VariationTracker } from "../variation-engine";
import { chooseHookType, getStoryHook, generateIntuitionPhrase, STORY_HOOK_TEMPLATES, INTUITION_PHRASES } from "./story-hooks";
import { getSpatialPhrase, SPATIAL_PHRASES } from "./templates";
import { pickStopReflection, STOP_REFLECTIONS } from "./reflections";

export function chooseHookTypeWithTracker(
  stop: PlannedStop,
  tracker: VariationTracker,
  stopIndex: number,
): keyof typeof STORY_HOOK_TEMPLATES.en {
  const allTypes: (keyof typeof STORY_HOOK_TEMPLATES.en)[] = [
    "timeTravel", "question", "tension", "sensory",
    "humanMoment", "stakes", "twist",
    "personalRevelation", "visitorConspiracy", "physicalPrompt",
  ];
  const phase = stop.phase;

  let candidates: (keyof typeof STORY_HOOK_TEMPLATES.en)[];
  switch (phase) {
    case "orientation":
      candidates = ["sensory", "question", "stakes", "humanMoment", "physicalPrompt", "personalRevelation"];
      break;
    case "rising":
      candidates = ["tension", "timeTravel", "twist", "question", "visitorConspiracy", "physicalPrompt"];
      break;
    case "climax":
      candidates = ["stakes", "humanMoment", "tension", "twist", "personalRevelation", "visitorConspiracy"];
      break;
    case "reflection":
      candidates = ["question", "sensory", "twist", "humanMoment", "personalRevelation", "physicalPrompt"];
      break;
    default:
      candidates = allTypes;
  }

  // Use the tracker to pick a type that respects the budget
  const chosen = tracker.pickHookType(candidates, stopIndex);
  return (chosen as keyof typeof STORY_HOOK_TEMPLATES.en) || candidates[0];
}

/**
 * Get a story hook using the variation tracker to avoid repeating
 * the same scaffold pattern (e.g. "Imagine…", "Close your eyes…").
 */
export function getStoryHookWithTracker(
  type: keyof typeof STORY_HOOK_TEMPLATES.en,
  language: Language,
  tracker: VariationTracker,
  stopIndex: number,
  variables?: { year?: string; artist?: string; emotion?: string },
): string {
  const templates = STORY_HOOK_TEMPLATES[language]?.[type] || STORY_HOOK_TEMPLATES.en[type];

  // Pick from pool, avoiding recently used scaffolds
  const chosen = tracker.pickFromPool("hook-scaffold", templates, stopIndex);
  let hook = chosen || templates[Math.floor(Math.random() * templates.length)];

  // Replace variables
  if (variables?.year)    hook = hook.replace("{year}", variables.year);
  if (variables?.artist)  hook = hook.replace("{artist}", variables.artist);
  if (variables?.emotion) hook = hook.replace("{emotion}", variables.emotion);

  return hook;
}

/**
 * Get a spatial phrase using the variation tracker.
 */
export function getSpatialPhraseWithTracker(
  type: "standWithMe" | "noticeThis" | "lookHere" | "comeCloser",
  language: Language,
  tracker: VariationTracker,
  stopIndex: number,
): string {
  const phrases = SPATIAL_PHRASES[language]?.[type] || SPATIAL_PHRASES.en[type];
  const chosen = tracker.pickFromPool("spatial", phrases, stopIndex);
  tracker.record("spatial", chosen, stopIndex);
  return chosen;
}

/**
 * Pick a stop reflection using the variation tracker.
 */
export function pickStopReflectionWithTracker(
  phase: import("../tour-planner").NarrativePhase,
  language: Language,
  tracker: VariationTracker,
  stopIndex: number,
): string {
  const pool = STOP_REFLECTIONS[language]?.[phase] || STOP_REFLECTIONS.en[phase];
  const chosen = tracker.pickFromPool("reflection", pool, stopIndex);
  tracker.record("reflection", chosen, stopIndex);
  return chosen;
}

/**
 * Generate an intuition phrase using the variation tracker.
 */
export function generateIntuitionPhraseWithTracker(
  stop: PlannedStop,
  language: Language,
  tracker: VariationTracker,
  stopIndex: number,
): string | undefined {
  const intuition = stop.guideIntuition;
  if (!intuition) return undefined;

  const phrases = INTUITION_PHRASES[language] || INTUITION_PHRASES.en;

  switch (intuition.intuitionType) {
    case "linger": {
      if (intuition.lingerSuggestion) {
        tracker.record("intuition", intuition.lingerSuggestion, stopIndex);
        return intuition.lingerSuggestion;
      }
      const chosen = tracker.pickFromPool("intuition", phrases.linger, stopIndex);
      tracker.record("intuition", chosen, stopIndex);
      return chosen;
    }
    case "optional": {
      if (intuition.optionalDepth) {
        tracker.record("intuition", intuition.optionalDepth, stopIndex);
        return intuition.optionalDepth;
      }
      const chosen = tracker.pickFromPool("intuition", phrases.optional, stopIndex);
      tracker.record("intuition", chosen, stopIndex);
      return chosen;
    }
    case "skippable": {
      if (Math.random() > 0.6) {
        const chosen = tracker.pickFromPool("intuition", phrases.skippable, stopIndex);
        tracker.record("intuition", chosen, stopIndex);
        return chosen;
      }
      return undefined;
    }
    case "hidden-gem": {
      const chosen = tracker.pickFromPool("intuition", phrases.hiddenGem, stopIndex);
      tracker.record("intuition", chosen, stopIndex);
      return chosen;
    }
    case "essential":
      return undefined;
    default:
      return undefined;
  }
}


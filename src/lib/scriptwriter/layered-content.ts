/**
 * Layered Content Generation — surface, deeper, and human story layers.
 * Split from tour-scriptwriter.ts lines 3012-3098.
 */

import type { Language } from "../i18n/languages";
import type { PlannedStop, TourModeConfig, MeaningLayers } from "../tour-planner";

export function generateLayeredContent(
  stop: PlannedStop,
  language: Language
): {
  mainScript: string;
  deeperScript?: string;
  spokenLayers: SpokenLayers;
} {
  const { meaningLayers, environmentAdjustments } = stop;
  const mainParts: string[] = [];
  
  // Layer 1: Surface (always included)
  let surfaceText = meaningLayers.surface.text;
  
  // Shorten surface if environment suggests it
  if (environmentAdjustments?.shortenNarration) {
    // Take first sentence only
    const firstSentence = surfaceText.split(/[.!?]/)[0];
    if (firstSentence && firstSentence.length > 20) {
      surfaceText = firstSentence + ".";
    }
  }
  
  mainParts.push(surfaceText);
  
  // Layer 3: Human (always included for default)
  // Note: We put human layer last for emotional impact
  let humanText = meaningLayers.human.text;
  
  // Shorten human layer if environment suggests it
  if (environmentAdjustments?.shortenNarration) {
    const firstSentence = humanText.split(/[.!?]/)[0];
    if (firstSentence && firstSentence.length > 20) {
      humanText = firstSentence + ".";
    }
  }
  
  // Build spoken layers tracking
  const spokenLayers: SpokenLayers = {
    surface: true,
    deeper: false,
    human: true,
    deeperOffered: !!meaningLayers.deeper && !environmentAdjustments?.skipDeeperLayer,
  };
  
  // If recommendation is all-layers AND environment doesn't say to skip, include deeper
  const shouldIncludeDeeper = meaningLayers.recommendation === "all-layers" 
    && meaningLayers.deeper 
    && !environmentAdjustments?.skipDeeperLayer;
    
  if (shouldIncludeDeeper) {
    mainParts.push(meaningLayers.deeper!.text);
    spokenLayers.deeper = true;
    spokenLayers.deeperOffered = false;
  }
  
  // Add human layer at the end
  mainParts.push(humanText);
  
  // Generate separate deeper script for optional inclusion (unless environment says skip)
  let deeperScript: string | undefined;
  if (meaningLayers.deeper && !spokenLayers.deeper && !environmentAdjustments?.skipDeeperLayer) {
    deeperScript = `${meaningLayers.deeper.offerPhrase} ${meaningLayers.deeper.text}`;
  }
  
  return {
    mainScript: mainParts.join(" "),
    deeperScript,
    spokenLayers,
  };
}


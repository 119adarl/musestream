/**
 * Layered Content Generation — surface, deeper, human, maker's perspective, and modern parallel layers.
 * Split from tour-scriptwriter.ts lines 3012-3098.
 */

import type { Language } from "../i18n/languages";
import type { PlannedStop, TourModeConfig, MeaningLayers } from "../tour-planner";
import type { SpokenLayers } from "./types";

export interface LayeredContentResult {
  mainScript: string;
  deeperScript?: string;
  makersScript?: string;
  modernParallelScript?: string;
  spokenLayers: SpokenLayers;
}

export function generateLayeredContent(
  stop: PlannedStop,
  language: Language,
): LayeredContentResult {
  const { meaningLayers, environmentAdjustments } = stop;
  const mainParts: string[] = [];
  
  let surfaceText = meaningLayers.surface.text;
  
  if (environmentAdjustments?.shortenNarration) {
    const firstSentence = surfaceText.split(/[.!?]/)[0];
    if (firstSentence && firstSentence.length > 20) {
      surfaceText = firstSentence + ".";
    }
  }
  
  mainParts.push(surfaceText);
  
  let humanText = meaningLayers.human.text;
  
  if (environmentAdjustments?.shortenNarration) {
    const firstSentence = humanText.split(/[.!?]/)[0];
    if (firstSentence && firstSentence.length > 20) {
      humanText = firstSentence + ".";
    }
  }
  
  const spokenLayers: SpokenLayers = {
    surface: true,
    deeper: false,
    human: true,
    deeperOffered: !!meaningLayers.deeper && !environmentAdjustments?.skipDeeperLayer,
    makersPerspective: false,
    makersPerspectiveOffered: !!meaningLayers.makersPerspective,
    modernParallel: false,
    modernParallelOffered: !!meaningLayers.modernParallel,
  };
  
  const shouldIncludeDeeper = meaningLayers.recommendation === "all-layers" 
    && meaningLayers.deeper 
    && !environmentAdjustments?.skipDeeperLayer;
    
  if (shouldIncludeDeeper) {
    mainParts.push(meaningLayers.deeper!.text);
    spokenLayers.deeper = true;
    spokenLayers.deeperOffered = false;
  }
  
  mainParts.push(humanText);
  
  let deeperScript: string | undefined;
  if (meaningLayers.deeper && !spokenLayers.deeper && !environmentAdjustments?.skipDeeperLayer) {
    deeperScript = `${meaningLayers.deeper.offerPhrase} ${meaningLayers.deeper.text}`;
  }

  let makersScript: string | undefined;
  if (meaningLayers.makersPerspective) {
    makersScript = `${meaningLayers.makersPerspective.offerPhrase} ${meaningLayers.makersPerspective.text}`;
  }

  let modernParallelScript: string | undefined;
  if (meaningLayers.modernParallel) {
    modernParallelScript = `${meaningLayers.modernParallel.offerPhrase} ${meaningLayers.modernParallel.text}`;
  }
  
  return {
    mainScript: mainParts.join(" "),
    deeperScript,
    makersScript,
    modernParallelScript,
    spokenLayers,
  };
}


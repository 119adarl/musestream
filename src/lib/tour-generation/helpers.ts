/**
 * Tour Generation Helpers — utility functions for tour building.
 * Extracted from route.ts lines 2141-2516.
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "../i18n/languages";
import type { NarrativePhase } from "../narrative-first-builder";
import type { ExhibitCandidate } from "../narrative-first-builder";
import type { ProvenanceInfo } from "@/types/tour";
import type { NarrativeStructure } from "../narrative-arc";
import type { SocialMode } from "../social-context";
import type { AudienceType } from "../audience/types";
import { isFamousArtwork, type MuseumInfo } from "../museum-data";
import { generateSpokenContent, type SpokenStopContent } from "../spoken-script";

export type TourVibe = "highlights" | "deep" | "chill";

interface MuseumSectionData {
  name: string;
  description?: string;
  floor?: string;
  artworks?: Array<{
    id?: string;
    title: string;
    artist?: string;
    description?: string;
    provenance?: unknown;
  }>;
  highlights?: Array<{
    title: string;
    description: string;
  }>;
}

export function getTargetStops(duration: number, vibe: TourVibe): number {
  const baseStops = Math.floor(duration / 10); // ~10 min per stop base
  
  switch (vibe) {
    case "highlights":
      return Math.min(baseStops, 8); // Fewer stops, best pieces
    case "deep":
      return Math.min(baseStops - 1, 6); // Even fewer, more time each
    case "chill":
      return Math.min(baseStops + 2, 12); // More stops, leisurely
    default:
      return Math.min(baseStops, 8);
  }
}

/**
 * =============================================================================
 * NARRATIVE-FIRST TOUR BUILDING
 * =============================================================================
 * Converts museum data to exhibits and builds a story-driven tour
 * with ONE theme and explicit transitions following:
 * orientation → rising interest → climax → reflection
 */

interface MuseumSectionData {
  name: string;
  description?: string;
  floor?: string;
  artworks?: Array<{
    id?: string;
    title: string;
    artist?: string;
    description?: string;
    provenance?: unknown;
  }>;
  highlights?: Array<{
    title: string;
    description: string;
  }>;
}

/**
 * Convert museum data to exhibit candidates for narrative tour building.
 * Preserves isEntrance/isFamous flags from static data, and uses the global
 * famous-artwork detector for synced/DB data.
 */
export function convertToExhibitCandidates(
  syncedMuseum: { sections: MuseumSectionData[] } | null,
  staticMuseum: MuseumInfo | undefined | null,
  museumId?: string
): ExhibitCandidate[] {
  const candidates: ExhibitCandidate[] = [];
  
  // Build a walkingOrder lookup from static museum data (if available)
  const walkingOrderMap = new Map<string, number>();
  if (staticMuseum) {
    for (const sec of staticMuseum.sections) {
      walkingOrderMap.set(sec.id, sec.walkingOrder);
      walkingOrderMap.set(sec.name, sec.walkingOrder);
    }
  }

  // Process synced museum data (priority)
  if (syncedMuseum) {
    for (const section of syncedMuseum.sections) {
      // Try to map synced section to static walkingOrder by name
      const wo = walkingOrderMap.get(section.name);

      if (section.artworks && section.artworks.length > 0) {
        for (const artwork of section.artworks) {
          candidates.push({
            id: artwork.id || `artwork_${candidates.length + 1}`,
            title: artwork.title,
            artist: artwork.artist,
            description: artwork.description || `A remarkable piece by ${artwork.artist || "an unknown artist"}.`,
            location: section.name,
            floor: section.floor,
            section: section.name,
            isFamous: isFamousArtwork(artwork.title, museumId),
            walkingOrder: wo,
          });
        }
      } else if (section.description) {
        candidates.push({
          id: `section_${candidates.length + 1}`,
          title: section.name,
          description: section.description,
          location: section.name,
          floor: section.floor,
          section: section.name,
          walkingOrder: wo,
        });
      }
    }
  }
  
  // ALWAYS merge static museum highlights — they include curated entrance, famous works, and rich descriptions
  if (staticMuseum) {
    for (const section of staticMuseum.sections) {
      for (const highlight of section.highlights) {
        // Skip duplicates
        if (candidates.some(c => c.title === highlight.title)) continue;
        
        candidates.push({
          id: `static_${candidates.length + 1}`,
          title: highlight.title,
          description: highlight.description,
          location: section.name,
          floor: section.floor,
          section: section.name,
          sectionId: section.id,
          isEntrance: section.isEntrance,
          isFamous: highlight.isFamous || isFamousArtwork(highlight.title, museumId),
          walkingOrder: section.walkingOrder,
        });
      }
    }
  }
  
  return candidates;
}

/**
 * Get emotional tone label for spoken content adaptation
 */
export function getEmotionalToneForPhase(phase: NarrativePhase): "wonder" | "curiosity" | "admiration" | "reverence" {
  switch (phase) {
    case "orientation": return "curiosity";
    case "rising": return "wonder";
    case "climax": return "admiration";
    case "reflection": return "reverence";
  }
}

/**
 * Get emotional expression phrase for a given tone
 */
export function getEmotionalExpression(
  tone: "wonder" | "curiosity" | "admiration" | "reverence", 
  language: Language
): string {
  const expressions: Record<typeof tone, FullLanguageRecord<string>> = langRecordMap({
    wonder: langRecord({
      en: "There's something remarkable here...",
      es: "Hay algo extraordinario aquí...",
      he: "יש כאן משהו מדהים...",
    }),
    curiosity: langRecord({
      en: "I find this fascinating...",
      es: "Esto me parece fascinante...",
      he: "אני מוצא את זה מרתק...",
    }),
    admiration: langRecord({
      en: "This is truly remarkable...",
      es: "Esto es verdaderamente extraordinario...",
      he: "זה באמת יוצא דופן...",
    }),
    reverence: langRecord({
      en: "Stand with me here for a moment...",
      es: "Quédate conmigo aquí un momento...",
      he: "עמוד איתי כאן לרגע...",
    }),
  });
  
  return (expressions[tone]?.[language] ?? expressions[tone]?.["en"]) || "";
}

/**
 * Get duration for a stop based on order and vibe
 */
export function getStopDuration(order: number, vibe: TourVibe, totalDuration: number): number {
  // First stop is always shorter (intro)
  if (order === 1) return 3;
  
  switch (vibe) {
    case "highlights":
      return Math.floor(totalDuration / 8); // Even distribution
    case "deep":
      return Math.floor(totalDuration / 5); // Longer at each stop
    case "chill":
      return Math.floor(totalDuration / 12); // Quick stops
    default:
      return 6;
  }
}

/**
 * Get walking instructions based on vibe
 */
export function getWalkingInstructions(vibe: TourVibe): string[] {
  const base = [
    "Enter through the main doors and pause in the center of the space.",
    "Turn left and follow the main corridor to the next gallery.",
    "Continue straight ahead through the archway.",
    "Follow the signs to your left.",
    "Walk through the connecting gallery ahead.",
    "Continue along the perimeter to the adjacent gallery.",
    "Follow the natural flow of the space to the next room.",
    "Head toward the large windows and enter the gallery on your right.",
  ];
  
  if (vibe === "chill") {
    return base.map(i => i.replace(".", ". Take your time."));
  }
  
  return base;
}

/**
 * Generate embodied spoken content using the spoken script generator
 */
export async function generateEmbodiedContent(
  title: string,
  description: string,
  isFirst: boolean,
  vibe: TourVibe,
  sectionName: string = "Gallery",
  artist?: string,
  language: Language = "en",
  provenanceInfo?: ProvenanceInfo,
  floor?: string,
  socialMode: SocialMode = "solo",
  museumName?: string,
  durationMin: number = 3,
  stopIndex: number = 0,
  totalStops: number = 1,
  isLast: boolean = false,
  audienceType: AudienceType = "casual",
  isFirstTimer: boolean = false,
  avoidJargon: boolean = false,
  narrativeStructure?: NarrativeStructure,
  previousStopTitles: string[] = [],
  entranceContext?: {
    isEntranceStop: boolean;
    entranceName: string;
    entranceDescription: string;
    museumCharacter: string;
    tourStoryPreview: string;
    totalStops: number;
    estimatedMinutes: number;
  },
  warmUpInfo?: {
    isWarmUp: boolean;
    toneGuidance?: string;
  },
  backRefInfo?: {
    backReference?: string;
    backReferenceType?: "builds_on" | "contrasts_with" | "deepens" | "shifts";
  },
  briefStopInfo?: {
    isBriefStop: boolean;
    profileScore?: number;
  },
  masterpieceInfo?: {
    isMasterpieceClimax: boolean;
    climaxArrival?: string;
    climaxPause?: string;
    resonance?: string;
  },
  journeyClosingText?: string,
): Promise<SpokenStopContent> {
  // Use the new spoken content generator for embodied, spatial guide
  return await generateSpokenContent({
    title,
    artist,
    description,
    sectionName,
    floor,
    isFirstStop: isFirst,
    isLastStop: isLast,
    stopIndex,
    totalStops,
    durationMin,
    tourVibe: vibe,
    language,
    provenanceInfo,
    includeBehindScenes: true,
    socialMode,
    museumName,
    audienceType,
    isFirstTimer,
    avoidJargon,
    narrativeStructure,
    previousStopTitles,
    // Entrance orientation context
    isEntranceStop: entranceContext?.isEntranceStop,
    entranceContext: entranceContext ? {
      entranceName: entranceContext.entranceName,
      entranceDescription: entranceContext.entranceDescription,
      museumCharacter: entranceContext.museumCharacter,
      tourStoryPreview: entranceContext.tourStoryPreview,
      totalStops: entranceContext.totalStops,
      estimatedMinutes: entranceContext.estimatedMinutes,
    } : undefined,
    // Warm-up stop guidance
    isWarmUp: warmUpInfo?.isWarmUp,
    warmUpToneGuidance: warmUpInfo?.toneGuidance,
    // Back-reference to previous stop (continuous conversation)
    backReference: backRefInfo?.backReference,
    backReferenceType: backRefInfo?.backReferenceType,
    // Brief stop: keep narration short (1-2 sentences), visitor is moving through
    isBriefStop: briefStopInfo?.isBriefStop,
    // Masterpiece climax: slow down, create a moment, present-day resonance
    isMasterpieceClimax: masterpieceInfo?.isMasterpieceClimax,
    masterpieceClimaxArrival: masterpieceInfo?.climaxArrival,
    masterpieceClimaxPause: masterpieceInfo?.climaxPause,
    masterpieceResonance: masterpieceInfo?.resonance,
    // Journey closing: full closing narration for the last stop
    journeyClosingText,
  });
}

/**
 * Generate spoken text based on vibe (legacy function for backward compatibility)
 */
export async function generateSpokenText(
  title: string,
  description: string,
  isFirst: boolean,
  vibe: TourVibe,
  sectionName: string = "Gallery",
  artist?: string,
  language: Language = "en"
): Promise<string> {
  const spokenContent = await generateEmbodiedContent(
    title,
    description,
    isFirst,
    vibe,
    sectionName,
    artist,
    language
  );
  
  return spokenContent.shortSpoken;
}

/**
 * Generate walking instruction using the spoken script generator
 */
export function generateWalkingText(
  sectionName: string,
  floor?: string
): string {
  const spokenContent = generateSpokenContent({
    title: "",
    description: "",
    sectionName,
    floor,
  });
  
  return spokenContent.walkingSpoken;
}

/**
 * Generate exploration text for filler stops
 */
// =========================================================================
// REMOVED: generateExplorationText()
// =========================================================================
// This function generated shallow "wander around" content for filler stops.
// It has been removed as part of the fix to prevent hollow tour generation.
// 
// Old content examples (DO NOT REINTRODUCE):
//   - "Take a moment to appreciate this space. What catches your eye?"
//   - "Pause here and let the artwork speak to you."
//   - "Just wander around here—no rush."
//
// These phrases provide ZERO value to visitors and violate the core mission
// of MuseStream: to provide knowledgeable, engaging, human-like guidance.
// =========================================================================

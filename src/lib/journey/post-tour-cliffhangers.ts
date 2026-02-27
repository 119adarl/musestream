/**
 * =============================================================================
 * POST-TOUR CLIFFHANGERS — Compelling Hooks for the Next Visit
 * =============================================================================
 *
 * At tour end, generate 2-3 personalized hooks that give the visitor genuine
 * reasons to return. These are saved to the journey profile and referenced
 * at the START of the next tour.
 *
 * Hook types:
 *   1. "The Artwork You Almost Saw"  — tantalize with what's nearby
 *   2. "The Story That Continues"    — unfinished narrative threads
 *   3. "The Exhibition You Should See"— timely, relevant exhibitions
 *   4. "The Hidden Gem"              — secret treasures to discover
 *
 * =============================================================================
 */

import type { VisitSummaryData, SummarizedStop } from "../visit-summary";
import type { ArtJourneyProfile, SavedCliffhanger } from "./art-journey";

// =============================================================================
// TYPES
// =============================================================================

export type CliffhangerType = "almost_saw" | "story_continues" | "exhibition" | "hidden_gem";

export interface Cliffhanger {
  type: CliffhangerType;
  hook: string;
  artworkTitle?: string;
  /** Spoken by the guide at tour end */
  spokenScript: string;
}

export interface CliffhangerContext {
  /** The visit that just ended */
  visit: VisitSummaryData;
  /** Artworks in the museum NOT seen on this tour */
  unseenArtworks?: UnseenArtwork[];
  /** Current/upcoming exhibitions */
  exhibitions?: ExhibitionInfo[];
  /** Visitor's top interests from this tour */
  topInterests?: string[];
}

export interface UnseenArtwork {
  title: string;
  artist?: string;
  section: string;
  /** Why it's noteworthy */
  superlative?: string;
  /** Thematic connection to a visited stop */
  connectionToVisited?: string;
}

export interface ExhibitionInfo {
  name: string;
  openDate?: string;
  closeDate?: string;
  topic: string;
}

// =============================================================================
// TEMPLATES
// =============================================================================

const ALMOST_SAW_TEMPLATES = [
  `We walked right past {section} today. Next time, I have to show you "{artwork}" — it's one of the most {superlative} pieces in the collection, and it directly connects to "{favoriteStop}" that you loved today.`,
  `There's a {superlative} piece called "{artwork}" just around the corner from where we were today. It tells the other half of a story we only started. Next time, that's our first stop.`,
  `I almost took you to see "{artwork}" today, but we ran out of time. It's {superlative}, and it would have changed how you see "{favoriteStop}." Promise me we'll start there next time.`,
];

const STORY_CONTINUES_TEMPLATES = [
  `Remember the question we explored today — {narrative}? There are {count} more artworks in this museum that give completely different answers. Next time, let's find them.`,
  `Today we scratched the surface of {narrative}. But there's a whole gallery here that takes that idea and turns it upside down. That's where we start next time.`,
  `The thread we followed today — {narrative} — doesn't end here. I know exactly where to take you to see the next chapter.`,
];

const EXHIBITION_TEMPLATES = [
  `There's "{exhibition}" opening soon that connects perfectly to what we discussed today. It would deepen everything you experienced around "{favoriteStop}." Want me to remind you?`,
  `"{exhibition}" is coming up, and based on what you loved today, it's practically designed for you. I'll make sure we don't miss it.`,
];

const HIDDEN_GEM_TEMPLATES = [
  `Most people never find "{artwork}", tucked away in {section}. It's related to what you loved today, but it tells the opposite story. That's our first stop next time.`,
  `There's a piece called "{artwork}" that most visitors walk right past. It's hidden in {section}, and honestly, it might be the most {superlative} thing in this building. Next time, I'm taking you straight there.`,
  `I have a secret to share next time — "{artwork}" in {section}. Almost nobody stops for it, but after what you responded to today, I think it'll be your new favorite.`,
];

// =============================================================================
// WELCOME-BACK REFERENCES
// =============================================================================

const WELCOME_BACK_REFERENCES = [
  `Last time, I promised to show you "{artwork}." Let's make good on that promise.`,
  `Remember when I told you about "{artwork}"? We're heading straight there today.`,
  `I've been looking forward to showing you "{artwork}" since our last visit. Let's go.`,
  `We have unfinished business — "{artwork}" is waiting for us.`,
];

// =============================================================================
// CLIFFHANGER GENERATION
// =============================================================================

export function generateCliffhangers(ctx: CliffhangerContext): Cliffhanger[] {
  const results: Cliffhanger[] = [];
  const favoriteStop = findFavoriteStop(ctx.visit);

  if (ctx.unseenArtworks && ctx.unseenArtworks.length > 0) {
    const artwork = pickBestUnseen(ctx.unseenArtworks, favoriteStop);
    if (artwork) {
      results.push(buildAlmostSaw(artwork, favoriteStop, ctx.visit));
    }
  }

  if (ctx.topInterests && ctx.topInterests.length > 0) {
    results.push(buildStoryContinues(ctx.topInterests, favoriteStop));
  }

  if (ctx.exhibitions && ctx.exhibitions.length > 0) {
    const relevant = ctx.exhibitions[0];
    results.push(buildExhibition(relevant, favoriteStop));
  }

  if (ctx.unseenArtworks && ctx.unseenArtworks.length > 1) {
    const gems = ctx.unseenArtworks.filter(
      (a) => a.superlative && (!results[0] || a.title !== results[0].artworkTitle),
    );
    if (gems.length > 0) {
      results.push(buildHiddenGem(gems[0], favoriteStop));
    }
  }

  if (results.length === 0) {
    results.push(buildGenericStoryContinues(ctx.visit));
  }

  return results.slice(0, 3);
}

// =============================================================================
// WELCOME BACK
// =============================================================================

export function generateWelcomeBackFromCliffhangers(
  cliffhangers: SavedCliffhanger[],
): string | null {
  const unreferenced = cliffhangers.filter((c) => !c.referenced && c.artworkTitle);
  if (unreferenced.length === 0) return null;

  const first = unreferenced[0];
  const template =
    WELCOME_BACK_REFERENCES[
      Math.abs(first.id.length) % WELCOME_BACK_REFERENCES.length
    ];
  return template.replace("{artwork}", first.artworkTitle || "that piece");
}

// =============================================================================
// INTERNAL HELPERS
// =============================================================================

function findFavoriteStop(visit: VisitSummaryData): SummarizedStop | undefined {
  return (
    visit.highlights.find((s) => s.isFavorite) ||
    visit.highlights[0] ||
    visit.allStops[0]
  );
}

function pickBestUnseen(
  unseen: UnseenArtwork[],
  favoriteStop?: SummarizedStop,
): UnseenArtwork | undefined {
  if (!favoriteStop) return unseen[0];
  const connected = unseen.find((a) => a.connectionToVisited);
  return connected || unseen[0];
}

function fillTemplate(template: string, vars: Record<string, string>): string {
  let result = template;
  for (const [key, value] of Object.entries(vars)) {
    result = result.replace(new RegExp(`\\{${key}\\}`, "g"), value);
  }
  return result;
}

function buildAlmostSaw(
  artwork: UnseenArtwork,
  favoriteStop: SummarizedStop | undefined,
  visit: VisitSummaryData,
): Cliffhanger {
  const idx = (artwork.title.length + visit.stopsVisited) % ALMOST_SAW_TEMPLATES.length;
  const template = ALMOST_SAW_TEMPLATES[idx];
  const hook = fillTemplate(template, {
    section: artwork.section,
    artwork: artwork.title,
    superlative: artwork.superlative || "remarkable",
    favoriteStop: favoriteStop?.title || "what you saw today",
  });
  return {
    type: "almost_saw",
    hook,
    artworkTitle: artwork.title,
    spokenScript: hook,
  };
}

function buildStoryContinues(
  interests: string[],
  favoriteStop: SummarizedStop | undefined,
): Cliffhanger {
  const narrative = interests[0] || "the stories we explored";
  const idx = narrative.length % STORY_CONTINUES_TEMPLATES.length;
  const template = STORY_CONTINUES_TEMPLATES[idx];
  const hook = fillTemplate(template, {
    narrative,
    count: String(Math.max(2, Math.min(interests.length + 1, 5))),
    favoriteStop: favoriteStop?.title || "what you loved",
  });
  return {
    type: "story_continues",
    hook,
    spokenScript: hook,
  };
}

function buildGenericStoryContinues(visit: VisitSummaryData): Cliffhanger {
  const narrative = `the art of ${visit.museum.name}`;
  const hook = `Today we saw ${visit.stopsVisited} incredible pieces, but this museum has so much more. I already know what I want to show you next time.`;
  return {
    type: "story_continues",
    hook,
    spokenScript: hook,
  };
}

function buildExhibition(
  exhibition: ExhibitionInfo,
  favoriteStop: SummarizedStop | undefined,
): Cliffhanger {
  const idx = exhibition.name.length % EXHIBITION_TEMPLATES.length;
  const template = EXHIBITION_TEMPLATES[idx];
  const hook = fillTemplate(template, {
    exhibition: exhibition.name,
    favoriteStop: favoriteStop?.title || "what you loved today",
  });
  return {
    type: "exhibition",
    hook,
    spokenScript: hook,
  };
}

function buildHiddenGem(
  artwork: UnseenArtwork,
  favoriteStop: SummarizedStop | undefined,
): Cliffhanger {
  const idx = artwork.title.length % HIDDEN_GEM_TEMPLATES.length;
  const template = HIDDEN_GEM_TEMPLATES[idx];
  const hook = fillTemplate(template, {
    artwork: artwork.title,
    section: artwork.section,
    superlative: artwork.superlative || "extraordinary",
    favoriteStop: favoriteStop?.title || "what moved you",
  });
  return {
    type: "hidden_gem",
    hook,
    artworkTitle: artwork.title,
    spokenScript: hook,
  };
}

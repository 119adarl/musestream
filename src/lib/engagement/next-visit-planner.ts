/**
 * =============================================================================
 * NEXT VISIT PLANNER — Data Layer
 * =============================================================================
 *
 * After a tour, offers to plan the next visit using:
 *   - Artworks from cliffhangers
 *   - Exhibitions ending soon
 *   - Galleries not yet explored
 *   - Estimated time needed
 *
 * The plan is saved to the journey profile and referenced on next app open.
 * =============================================================================
 */

import type {
  ArtJourneyProfile,
  PlannedVisit,
  SavedCliffhanger,
} from "../journey/art-journey";
import type { VisitSummaryData } from "../visit-summary";
import type { ExhibitionInfo, UnseenArtwork } from "../journey/post-tour-cliffhangers";

// =============================================================================
// TYPES
// =============================================================================

export interface NextVisitPlan {
  museumId: string;
  museumName: string;
  /** Artworks pulled from saved cliffhangers */
  cliffhangerArtworks: PlannedArtwork[];
  /** Exhibitions ending within 30 days */
  urgentExhibitions: ExhibitionInfo[];
  /** Galleries the visitor hasn't explored */
  unexploredGalleries: string[];
  /** Total estimated time in minutes */
  estimatedMinutes: number;
  /** Human-readable reason for the plan */
  planSummary: string;
  /** Welcome message for when they return */
  welcomeBack: string;
}

export interface PlannedArtwork {
  title: string;
  section: string;
  reason: string;
}

export interface PlannerContext {
  profile: ArtJourneyProfile;
  lastVisit: VisitSummaryData;
  /** All galleries/sections in the museum */
  allSections?: string[];
  /** Unseen artworks (from museum data) */
  unseenArtworks?: UnseenArtwork[];
  /** Current/upcoming exhibitions */
  exhibitions?: ExhibitionInfo[];
}

// =============================================================================
// PLAN GENERATION
// =============================================================================

export function generateNextVisitPlan(ctx: PlannerContext): NextVisitPlan {
  const { profile, lastVisit } = ctx;
  const museumId = lastVisit.museum.id;
  const museumName = lastVisit.museum.name;

  const cliffhangerArtworks = extractCliffhangerArtworks(profile, museumId);
  const urgentExhibitions = filterUrgentExhibitions(ctx.exhibitions);
  const unexploredGalleries = findUnexploredGalleries(
    ctx.allSections || [],
    lastVisit,
    profile,
  );

  const artworkCount =
    cliffhangerArtworks.length +
    unexploredGalleries.length * 2 +
    (urgentExhibitions.length > 0 ? 3 : 0);
  const estimatedMinutes = Math.max(30, Math.min(artworkCount * 8, 120));

  const planSummary = buildPlanSummary(
    cliffhangerArtworks,
    urgentExhibitions,
    unexploredGalleries,
    museumName,
  );

  const welcomeBack = buildWelcomeBack(
    cliffhangerArtworks,
    urgentExhibitions,
    museumName,
  );

  return {
    museumId,
    museumName,
    cliffhangerArtworks,
    urgentExhibitions,
    unexploredGalleries,
    estimatedMinutes,
    planSummary,
    welcomeBack,
  };
}

// =============================================================================
// WELCOME BACK ON RETURN
// =============================================================================

export function getWelcomeBackMessage(
  profile: ArtJourneyProfile,
  museumId: string,
): string | null {
  const plan = profile.plannedVisits.find((p) => p.museumId === museumId);
  if (!plan) return null;

  if (plan.plannedArtworks.length > 0) {
    return `Welcome back! Ready for the tour we planned? I've got "${plan.plannedArtworks[0]}" lined up first.`;
  }

  return `Welcome back to ${plan.museumName}! I have a plan ready for today.`;
}

export function hasPendingPlan(
  profile: ArtJourneyProfile,
  museumId: string,
): boolean {
  return profile.plannedVisits.some((p) => p.museumId === museumId);
}

// =============================================================================
// CONVERSION TO STORED PLAN
// =============================================================================

export function planToStoredVisit(plan: NextVisitPlan): Omit<PlannedVisit, "id" | "createdAt"> {
  return {
    museumId: plan.museumId,
    museumName: plan.museumName,
    plannedArtworks: plan.cliffhangerArtworks.map((a) => a.title),
    estimatedMinutes: plan.estimatedMinutes,
    reason: plan.planSummary,
  };
}

// =============================================================================
// INTERNAL HELPERS
// =============================================================================

function extractCliffhangerArtworks(
  profile: ArtJourneyProfile,
  museumId: string,
): PlannedArtwork[] {
  const relevant = profile.savedCliffhangers.filter(
    (c) => c.museumId === museumId && !c.referenced && c.artworkTitle,
  );

  return relevant.map((c) => ({
    title: c.artworkTitle!,
    section: "",
    reason: reasonFromCliffhangerType(c.type),
  }));
}

function reasonFromCliffhangerType(type: SavedCliffhanger["type"]): string {
  switch (type) {
    case "almost_saw":
      return "You almost saw this last time";
    case "story_continues":
      return "Continues a story from your last visit";
    case "exhibition":
      return "Part of a relevant exhibition";
    case "hidden_gem":
      return "A hidden gem waiting for you";
    default:
      return "Recommended for your next visit";
  }
}

function filterUrgentExhibitions(
  exhibitions?: ExhibitionInfo[],
  now: Date = new Date(),
): ExhibitionInfo[] {
  if (!exhibitions) return [];
  return exhibitions.filter((ex) => {
    if (!ex.closeDate) return false;
    const close = new Date(ex.closeDate);
    const daysUntilClose =
      (close.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    return daysUntilClose > 0 && daysUntilClose <= 30;
  });
}

function findUnexploredGalleries(
  allSections: string[],
  lastVisit: VisitSummaryData,
  profile: ArtJourneyProfile,
): string[] {
  const visitedSections = new Set<string>();
  for (const stop of lastVisit.allStops) {
    visitedSections.add(stop.section);
  }
  for (const visit of profile.museumsVisited) {
    /* We only know section names from visit summary data, which is stored separately.
       For now, use what we have from the last visit. */
  }

  return allSections.filter((s) => !visitedSections.has(s));
}

function buildPlanSummary(
  artworks: PlannedArtwork[],
  exhibitions: ExhibitionInfo[],
  unexplored: string[],
  museumName: string,
): string {
  const parts: string[] = [];

  if (artworks.length > 0) {
    parts.push(
      `${artworks.length} artwork${artworks.length > 1 ? "s" : ""} from your saved list`,
    );
  }
  if (exhibitions.length > 0) {
    parts.push(
      `${exhibitions.length} exhibition${exhibitions.length > 1 ? "s" : ""} ending soon`,
    );
  }
  if (unexplored.length > 0) {
    parts.push(
      `${unexplored.length} gallery${unexplored.length > 1 ? "ies" : ""} you haven't explored`,
    );
  }

  if (parts.length === 0) {
    return `A fresh tour of ${museumName} awaits — I'll find something new for you.`;
  }

  return `Your next visit to ${museumName}: ${parts.join(", ")}.`;
}

function buildWelcomeBack(
  artworks: PlannedArtwork[],
  exhibitions: ExhibitionInfo[],
  museumName: string,
): string {
  if (artworks.length > 0) {
    return `Welcome back! Ready for the tour we planned? "${artworks[0].title}" is first on our list.`;
  }
  if (exhibitions.length > 0) {
    return `Welcome back! "${exhibitions[0].name}" is still showing — let's make sure you see it today.`;
  }
  return `Welcome back to ${museumName}! I have new things to show you.`;
}

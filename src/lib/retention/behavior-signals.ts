/**
 * =============================================================================
 * BEHAVIOR SIGNALS — Extract user profile from tour event history
 * =============================================================================
 *
 * Transforms raw tour events into a rich behavioral profile:
 *
 *   PERSONA DETECTION   casual / explorer / scholar / family / social / repeat / lapsed
 *   ENGAGEMENT SCORING  low / medium / high / exceptional per tour + aggregate
 *   CHURN RISK          low / medium / high based on recency & engagement decay
 *   PREFERENCES         Preferred categories, languages, museum affinity
 *
 * =============================================================================
 */

import type {
  TourEvent,
  UserBehaviorProfile,
  VisitorPersona,
  EngagementLevel,
} from "./retention-types";
import type { PlanId } from "../billing/plans";

// =============================================================================
// ENGAGEMENT SCORING
// =============================================================================

/** Score a single tour for engagement (0-100) */
export function scoreTourEngagement(tour: TourEvent): number {
  let score = 0;

  // Completion rate (max 30 pts)
  const completionRate = tour.totalStops > 0
    ? tour.stopsVisited / tour.totalStops
    : 0;
  score += Math.round(completionRate * 30);

  // Listening time relative to stops (max 20 pts)
  // ~90 sec per stop is good engagement
  const expectedListeningSec = tour.stopsVisited * 90;
  if (expectedListeningSec > 0) {
    const listenRatio = Math.min(1.5, tour.listeningTimeSec / expectedListeningSec);
    score += Math.round(listenRatio * 13.3); // Normalize to 20 pts
  }

  // Q&A engagement (max 15 pts)
  score += Math.min(15, tour.questionsAsked * 5);

  // Bookmarks (max 10 pts)
  score += Math.min(10, tour.bookmarksCreated * 3);

  // Sharing (5 pts)
  if (tour.shared) score += 5;

  // Rating (max 10 pts)
  if (tour.rating !== null) {
    score += Math.round((tour.rating / 5) * 10);
  }

  // NPS bonus (max 10 pts)
  if (tour.npsScore !== null && tour.npsScore >= 9) {
    score += 10;
  } else if (tour.npsScore !== null && tour.npsScore >= 7) {
    score += 5;
  }

  return Math.min(100, score);
}

/** Classify engagement level from score */
export function classifyEngagement(score: number): EngagementLevel {
  if (score >= 80) return "exceptional";
  if (score >= 55) return "high";
  if (score >= 30) return "medium";
  return "low";
}

// =============================================================================
// PERSONA DETECTION
// =============================================================================

/** Derive visitor persona from tour history */
export function detectPersona(tours: TourEvent[], daysSinceLastTour: number): VisitorPersona {
  if (tours.length === 0) return "casual";

  // Lapsed: no tour in 60+ days and had at least 2 tours
  if (daysSinceLastTour > 60 && tours.length >= 2) return "lapsed";

  // Repeat: 5+ tours across 3+ museums
  const uniqueMuseums = new Set(tours.map((t) => t.museumId)).size;
  if (tours.length >= 5 && uniqueMuseums >= 3) return "repeat";

  // Family: majority of tours in family mode
  const familyTours = tours.filter((t) => t.familyMode).length;
  if (familyTours / tours.length > 0.5) return "family";

  // Scholar: high Q&A + bookmarks
  const avgQuestions = tours.reduce((s, t) => s + t.questionsAsked, 0) / tours.length;
  const avgBookmarks = tours.reduce((s, t) => s + t.bookmarksCreated, 0) / tours.length;
  if (avgQuestions >= 3 || avgBookmarks >= 2) return "scholar";

  // Social: shares frequently
  const shareRate = tours.filter((t) => t.shared).length / tours.length;
  if (shareRate > 0.4) return "social";

  // Explorer: high completion + many stops
  const avgCompletion = tours.reduce(
    (s, t) => s + (t.totalStops > 0 ? t.stopsVisited / t.totalStops : 0),
    0,
  ) / tours.length;
  if (avgCompletion > 0.75 && tours.length >= 2) return "explorer";

  return "casual";
}

// =============================================================================
// CHURN RISK
// =============================================================================

/** Assess churn risk based on behavioral signals */
export function assessChurnRisk(
  daysSinceLastTour: number,
  totalTours: number,
  recentEngagementScore: number,
  daysSinceSignup: number,
): UserBehaviorProfile["churnRisk"] {
  // New users (< 7 days) with no tour = medium risk
  if (daysSinceSignup < 7 && totalTours === 0) return "medium";

  // Active recent user = low risk
  if (daysSinceLastTour < 14 && recentEngagementScore >= 40) return "low";

  // Fading engagement
  if (daysSinceLastTour > 30 || (totalTours >= 2 && recentEngagementScore < 25)) return "high";
  if (daysSinceLastTour > 14 || recentEngagementScore < 35) return "medium";

  return "low";
}

// =============================================================================
// PROFILE BUILDER
// =============================================================================

/** Build a complete user behavior profile from raw events */
export function buildUserProfile(
  userId: string,
  plan: PlanId,
  signedUpAt: string,
  tours: TourEvent[],
  now: Date = new Date(),
  deliveredActionIds: string[] = [],
  lastActionDeliveredAt: string | null = null,
): UserBehaviorProfile {
  const signupDate = new Date(signedUpAt);
  const daysSinceSignup = Math.floor((now.getTime() - signupDate.getTime()) / 86400000);

  // Sort tours by date descending
  const sorted = [...tours].sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
  );

  const completedTours = sorted.filter((t) => t.completedAt !== null);
  const abandonedTours = sorted.filter((t) => t.completedAt === null);

  // Days since last tour
  const lastTourDate = sorted.length > 0 ? new Date(sorted[0].startedAt) : signupDate;
  const daysSinceLastTour = Math.floor((now.getTime() - lastTourDate.getTime()) / 86400000);

  // Recent engagement
  const recentTour = sorted[0];
  const recentEngagementScore = recentTour ? scoreTourEngagement(recentTour) : 0;
  const recentEngagement = classifyEngagement(recentEngagementScore);

  // Unique museums
  const uniqueMuseumsVisited = [...new Set(sorted.map((t) => t.museumId))];

  // Preferred categories
  const categoryCounts = new Map<string, number>();
  for (const tour of sorted) {
    if (tour.museumCategory) {
      categoryCounts.set(tour.museumCategory, (categoryCounts.get(tour.museumCategory) ?? 0) + 1);
    }
  }
  const preferredCategories = [...categoryCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([cat]) => cat);

  // Preferred language
  const langCounts = new Map<string, number>();
  for (const tour of sorted) {
    langCounts.set(tour.language, (langCounts.get(tour.language) ?? 0) + 1);
  }
  const preferredLanguage = [...langCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([lang]) => lang)[0] ?? "en";

  // Averages
  const avgCompletionRate = completedTours.length > 0
    ? completedTours.reduce(
        (s, t) => s + (t.totalStops > 0 ? t.stopsVisited / t.totalStops : 0),
        0,
      ) / completedTours.length
    : 0;
  const avgStopsPerTour = sorted.length > 0
    ? sorted.reduce((s, t) => s + t.stopsVisited, 0) / sorted.length
    : 0;
  const avgQuestionsPerTour = sorted.length > 0
    ? sorted.reduce((s, t) => s + t.questionsAsked, 0) / sorted.length
    : 0;

  return {
    userId,
    plan,
    signedUpAt,
    persona: detectPersona(sorted, daysSinceLastTour),
    recentEngagement,
    totalToursCompleted: completedTours.length,
    totalToursAbandoned: abandonedTours.length,
    uniqueMuseumsVisited,
    preferredCategories,
    preferredLanguage,
    avgCompletionRate,
    avgStopsPerTour,
    avgQuestionsPerTour,
    hasShared: sorted.some((t) => t.shared),
    usesFamilyMode: sorted.some((t) => t.familyMode),
    daysSinceLastTour,
    daysSinceSignup,
    churnRisk: assessChurnRisk(daysSinceLastTour, sorted.length, recentEngagementScore, daysSinceSignup),
    recentTours: sorted.slice(0, 10),
    lastActionDeliveredAt,
    deliveredActionIds,
  };
}

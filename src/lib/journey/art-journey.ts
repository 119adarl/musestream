/**
 * =============================================================================
 * ART JOURNEY — Persistent Visitor Profile & Art Personality System
 * =============================================================================
 *
 * Tracks a visitor's cumulative museum journey across all visits:
 * - Museums visited, artworks seen, tours completed
 * - Art personality derived from behavior (not self-reported)
 * - Journey milestones that celebrate growth, not gamification
 * - Influences future tour generation with "more of what they love"
 *
 * Storage: localStorage with optional account sync shape.
 * =============================================================================
 */

import type { VisitSummaryData, SummarizedStop } from "../visit-summary";
import type { EarnedAchievement } from "../subtle-achievements";

// =============================================================================
// ART PERSONALITY
// =============================================================================

export type ArtPersonalityType =
  | "The Curator"
  | "The Storyteller"
  | "The Explorer"
  | "The Contemplator"
  | "The Scholar";

export interface ArtPersonalityProfile {
  type: ArtPersonalityType;
  /** 0-1 score for each trait axis */
  scores: {
    detail: number;
    narrative: number;
    variety: number;
    contemplation: number;
    depth: number;
  };
  description: string;
  icon: string;
  /** How many data points contributed (more = more stable) */
  confidence: number;
}

const PERSONALITY_DESCRIPTIONS: Record<ArtPersonalityType, string> = {
  "The Curator":
    "You have an eye for craft. You linger on technique, notice brushstrokes others miss, and appreciate the 'how' as much as the 'why.'",
  "The Storyteller":
    "You're drawn to the stories behind the art. Who made it, what they were feeling, and why it still matters centuries later.",
  "The Explorer":
    "You want to see everything. Variety excites you — different styles, periods, and cultures all feed your insatiable curiosity.",
  "The Contemplator":
    "You take your time. You stand in front of a single painting longer than most people spend in a gallery. Depth over breadth.",
  "The Scholar":
    "You ask the hard questions. Historical context, artistic movements, and critical analysis are your natural habitat.",
};

const PERSONALITY_ICONS: Record<ArtPersonalityType, string> = {
  "The Curator": "🔍",
  "The Storyteller": "📖",
  "The Explorer": "🧭",
  "The Contemplator": "🌿",
  "The Scholar": "🎓",
};

// =============================================================================
// JOURNEY MILESTONES
// =============================================================================

export interface JourneyMilestone {
  id: string;
  name: string;
  description: string;
  icon: string;
  check: (profile: ArtJourneyProfile) => boolean;
}

export interface EarnedMilestone {
  milestoneId: string;
  earnedAt: string;
}

export const JOURNEY_MILESTONES: JourneyMilestone[] = [
  {
    id: "first-museum",
    name: "First Museum",
    description: "Completed your first tour",
    icon: "🏛️",
    check: (p) => p.toursCompleted >= 1,
  },
  {
    id: "art-collector",
    name: "Art Collector",
    description: "Seen 50 artworks across all visits",
    icon: "🖼️",
    check: (p) => p.totalArtworksSeen >= 50,
  },
  {
    id: "world-traveler",
    name: "World Traveler",
    description: "Visited 3 different museums",
    icon: "🌍",
    check: (p) => p.museumsVisited.length >= 3,
  },
  {
    id: "deep-diver",
    name: "Deep Diver",
    description: "Completed a tour with a contemplative or deep vibe",
    icon: "🌊",
    check: (p) =>
      p.tourVibes.some((v) => v === "deep" || v === "contemplative" || v === "scholarly"),
  },
  {
    id: "speed-runner",
    name: "Speed Runner",
    description: "Completed an express tour",
    icon: "⚡",
    check: (p) => p.tourVibes.includes("express"),
  },
  {
    id: "curious-mind",
    name: "Curious Mind",
    description: "Asked 10+ questions across all tours",
    icon: "💡",
    check: (p) => p.totalQuestionsAsked >= 10,
  },
  {
    id: "return-visitor",
    name: "Return Visitor",
    description: "Visited the same museum twice",
    icon: "🔄",
    check: (p) => {
      const counts = new Map<string, number>();
      for (const m of p.museumsVisited) {
        counts.set(m.museumId, (counts.get(m.museumId) || 0) + 1);
      }
      return [...counts.values()].some((c) => c >= 2);
    },
  },
];

// =============================================================================
// JOURNEY PROFILE (the persistent object)
// =============================================================================

export interface MuseumVisitRecord {
  museumId: string;
  museumName: string;
  visitDate: string;
  tourId: string;
}

export interface FavoriteArtwork {
  stopId: string;
  title: string;
  artist?: string;
  museumId: string;
  museumName: string;
  section: string;
  savedAt: string;
}

export interface ArtJourneyProfile {
  /** All museum visits in chronological order */
  museumsVisited: MuseumVisitRecord[];
  /** Deduplicated artwork titles seen */
  artworksSeen: string[];
  /** Count for quick access */
  totalArtworksSeen: number;
  /** Tours completed */
  toursCompleted: number;
  /** Total minutes across all visits */
  totalMinutesInMuseums: number;
  /** Concepts mastered (IDs from education system) */
  conceptsMastered: string[];
  /** Vocabulary acquired (terms from vocabulary system) */
  vocabularyAcquired: string[];
  /** Favorite artworks (from stop feedback) */
  favoriteArtworks: FavoriteArtwork[];
  /** Achievement IDs earned */
  achievementsEarned: string[];
  /** All earned milestones */
  milestonesEarned: EarnedMilestone[];
  /** Tour vibes used (for milestone checks) */
  tourVibes: string[];
  /** Total questions asked */
  totalQuestionsAsked: number;

  /** Behavior signals for personality derivation */
  behaviorSignals: {
    /** Stops where visitor lingered (>2x expected) */
    totalLingers: number;
    /** Total "loved" ratings */
    totalLoved: number;
    /** Total deep-dive requests */
    totalDeepDives: number;
    /** Total stops visited */
    totalStopsVisited: number;
    /** Total stops skipped */
    totalStopsSkipped: number;
    /** Topics asked about */
    questionTopics: string[];
    /** Sections/categories the visitor gravitates toward */
    preferredCategories: string[];
  };

  /** Computed art personality */
  personality: ArtPersonalityProfile;

  /** Saved cliffhangers from post-tour hooks */
  savedCliffhangers: SavedCliffhanger[];

  /** Planned next visits */
  plannedVisits: PlannedVisit[];

  /** Profile version for migrations */
  version: number;
}

export interface SavedCliffhanger {
  id: string;
  museumId: string;
  museumName: string;
  type: "almost_saw" | "story_continues" | "exhibition" | "hidden_gem";
  hook: string;
  artworkTitle?: string;
  savedAt: string;
  /** Whether the guide has referenced this at the start of a follow-up tour */
  referenced: boolean;
}

export interface PlannedVisit {
  id: string;
  museumId: string;
  museumName: string;
  plannedArtworks: string[];
  estimatedMinutes: number;
  reason: string;
  createdAt: string;
}

// =============================================================================
// STORAGE
// =============================================================================

const JOURNEY_STORAGE_KEY = "musestream-art-journey";

function isServer(): boolean {
  return typeof window === "undefined";
}

export function loadJourneyProfile(): ArtJourneyProfile {
  if (isServer()) return createEmptyProfile();
  try {
    const raw = localStorage.getItem(JOURNEY_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as ArtJourneyProfile;
  } catch {
    /* corrupted storage */
  }
  return createEmptyProfile();
}

export function saveJourneyProfile(profile: ArtJourneyProfile): void {
  if (isServer()) return;
  try {
    localStorage.setItem(JOURNEY_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    /* quota exceeded */
  }
}

export function createEmptyProfile(): ArtJourneyProfile {
  return {
    museumsVisited: [],
    artworksSeen: [],
    totalArtworksSeen: 0,
    toursCompleted: 0,
    totalMinutesInMuseums: 0,
    conceptsMastered: [],
    vocabularyAcquired: [],
    favoriteArtworks: [],
    achievementsEarned: [],
    milestonesEarned: [],
    tourVibes: [],
    totalQuestionsAsked: 0,
    behaviorSignals: {
      totalLingers: 0,
      totalLoved: 0,
      totalDeepDives: 0,
      totalStopsVisited: 0,
      totalStopsSkipped: 0,
      questionTopics: [],
      preferredCategories: [],
    },
    personality: computePersonality({
      totalLingers: 0,
      totalLoved: 0,
      totalDeepDives: 0,
      totalStopsVisited: 0,
      totalStopsSkipped: 0,
      questionTopics: [],
      preferredCategories: [],
    }, 0),
    savedCliffhangers: [],
    plannedVisits: [],
    version: 1,
  };
}

// =============================================================================
// PERSONALITY COMPUTATION
// =============================================================================

export function computePersonality(
  signals: ArtJourneyProfile["behaviorSignals"],
  questionsAsked: number,
): ArtPersonalityProfile {
  const total = Math.max(signals.totalStopsVisited, 1);

  const lingerRatio = signals.totalLingers / total;
  const deepDiveRatio = signals.totalDeepDives / total;
  const skipRatio = signals.totalStopsSkipped / total;

  // Curator: detail-oriented — driven by deep dives + moderate lingering
  const detail = Math.min(
    deepDiveRatio * 1.2 +
      lingerRatio * 0.6,
    1,
  );

  const narrative =
    questionsAsked > 0
      ? Math.min(
          (signals.questionTopics.filter(
            (t) => t === "history" || t === "story" || t === "meaning" || t === "artist",
          ).length /
            Math.max(signals.questionTopics.length, 1)) *
            0.7 +
            (signals.totalLoved / total) * 0.5,
          1,
        )
      : signals.totalLoved / Math.max(total, 1) * 0.5;

  const variety = Math.min(
    skipRatio * 0.3 + (signals.preferredCategories.length > 3 ? 0.5 : 0.2) + 0.1,
    1,
  );

  // Contemplator: lingering WITHOUT deep dives — pure presence
  const contemplation = Math.min(
    lingerRatio * 1.4 -
      deepDiveRatio * 0.3 -
      skipRatio * 0.5 +
      0.1,
    1,
  );

  // Scholar: deep dives + questions
  const depth = Math.min(
    deepDiveRatio * 1.5 +
      (questionsAsked / Math.max(total, 1)) * 0.5,
    1,
  );

  const scores = {
    detail: Math.max(0, detail),
    narrative: Math.max(0, narrative),
    variety: Math.max(0, variety),
    contemplation: Math.max(0, contemplation),
    depth: Math.max(0, depth),
  };

  const ranked: [ArtPersonalityType, number][] = [
    ["The Curator", scores.detail],
    ["The Storyteller", scores.narrative],
    ["The Explorer", scores.variety],
    ["The Contemplator", scores.contemplation],
    ["The Scholar", scores.depth],
  ];
  ranked.sort((a, b) => b[1] - a[1]);
  const type = ranked[0][0];

  const confidence = signals.totalStopsVisited === 0 ? 0 : Math.min(total / 20, 1);

  return {
    type,
    scores,
    description: PERSONALITY_DESCRIPTIONS[type],
    icon: PERSONALITY_ICONS[type],
    confidence,
  };
}

// =============================================================================
// PROFILE UPDATES
// =============================================================================

export function recordTourCompletion(
  profile: ArtJourneyProfile,
  visit: VisitSummaryData,
  opts?: {
    achievements?: EarnedAchievement[];
    lingerCount?: number;
    deepDiveCount?: number;
    skippedCount?: number;
    lovedCount?: number;
    questionTopics?: string[];
  },
): ArtJourneyProfile {
  const updated = { ...profile };

  updated.museumsVisited = [
    ...profile.museumsVisited,
    {
      museumId: visit.museum.id,
      museumName: visit.museum.name,
      visitDate: new Date(visit.date).toISOString(),
      tourId: visit.visitId,
    },
  ];

  const newTitles = visit.allStops.map((s) => s.title);
  const seen = new Set([...profile.artworksSeen, ...newTitles]);
  updated.artworksSeen = [...seen];
  updated.totalArtworksSeen = seen.size;

  updated.toursCompleted = profile.toursCompleted + 1;
  updated.totalMinutesInMuseums = profile.totalMinutesInMuseums + visit.totalDurationMin;
  updated.totalQuestionsAsked = profile.totalQuestionsAsked + visit.questionsAsked;

  if (visit.tourVibe && !profile.tourVibes.includes(visit.tourVibe)) {
    updated.tourVibes = [...profile.tourVibes, visit.tourVibe];
  }

  const favorites = visit.allStops
    .filter((s) => s.isFavorite)
    .map(
      (s): FavoriteArtwork => ({
        stopId: s.id,
        title: s.title,
        artist: s.artist,
        museumId: visit.museum.id,
        museumName: visit.museum.name,
        section: s.section,
        savedAt: new Date().toISOString(),
      }),
    );
  const existingFavIds = new Set(profile.favoriteArtworks.map((f) => f.stopId));
  updated.favoriteArtworks = [
    ...profile.favoriteArtworks,
    ...favorites.filter((f) => !existingFavIds.has(f.stopId)),
  ];

  if (opts?.achievements) {
    const ids = opts.achievements.map((a) => a.achievement.id);
    updated.achievementsEarned = [
      ...new Set([...profile.achievementsEarned, ...ids]),
    ];
  }

  const signals = { ...profile.behaviorSignals };
  signals.totalStopsVisited += visit.stopsVisited;
  signals.totalLingers += opts?.lingerCount ?? 0;
  signals.totalDeepDives += opts?.deepDiveCount ?? 0;
  signals.totalStopsSkipped += opts?.skippedCount ?? 0;
  signals.totalLoved += opts?.lovedCount ?? favorites.length;
  if (opts?.questionTopics) {
    signals.questionTopics = [...signals.questionTopics, ...opts.questionTopics];
  }
  const sections = visit.allStops.map((s) => s.section);
  signals.preferredCategories = [
    ...new Set([...signals.preferredCategories, ...sections]),
  ];
  updated.behaviorSignals = signals;

  updated.personality = computePersonality(signals, updated.totalQuestionsAsked);

  updated.milestonesEarned = checkMilestones(updated);

  return updated;
}

// =============================================================================
// MILESTONES
// =============================================================================

export function checkMilestones(profile: ArtJourneyProfile): EarnedMilestone[] {
  const alreadyEarned = new Set(profile.milestonesEarned.map((m) => m.milestoneId));
  const result = [...profile.milestonesEarned];

  for (const milestone of JOURNEY_MILESTONES) {
    if (alreadyEarned.has(milestone.id)) continue;
    if (milestone.check(profile)) {
      result.push({
        milestoneId: milestone.id,
        earnedAt: new Date().toISOString(),
      });
    }
  }

  return result;
}

export function getNewMilestones(
  before: EarnedMilestone[],
  after: EarnedMilestone[],
): JourneyMilestone[] {
  const beforeIds = new Set(before.map((m) => m.milestoneId));
  const newIds = after.filter((m) => !beforeIds.has(m.milestoneId)).map((m) => m.milestoneId);
  return JOURNEY_MILESTONES.filter((m) => newIds.includes(m.id));
}

// =============================================================================
// CLIFFHANGER PERSISTENCE
// =============================================================================

export function saveCliffhanger(
  profile: ArtJourneyProfile,
  cliffhanger: Omit<SavedCliffhanger, "id" | "savedAt" | "referenced">,
): ArtJourneyProfile {
  const entry: SavedCliffhanger = {
    ...cliffhanger,
    id: `cliff-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    savedAt: new Date().toISOString(),
    referenced: false,
  };
  return {
    ...profile,
    savedCliffhangers: [...profile.savedCliffhangers, entry],
  };
}

export function getUnreferencedCliffhangers(
  profile: ArtJourneyProfile,
  museumId: string,
): SavedCliffhanger[] {
  return profile.savedCliffhangers.filter(
    (c) => c.museumId === museumId && !c.referenced,
  );
}

export function markCliffhangerReferenced(
  profile: ArtJourneyProfile,
  cliffhangerId: string,
): ArtJourneyProfile {
  return {
    ...profile,
    savedCliffhangers: profile.savedCliffhangers.map((c) =>
      c.id === cliffhangerId ? { ...c, referenced: true } : c,
    ),
  };
}

// =============================================================================
// PLANNED VISITS
// =============================================================================

export function savePlannedVisit(
  profile: ArtJourneyProfile,
  plan: Omit<PlannedVisit, "id" | "createdAt">,
): ArtJourneyProfile {
  const entry: PlannedVisit = {
    ...plan,
    id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  return {
    ...profile,
    plannedVisits: [...profile.plannedVisits, entry],
  };
}

export function getPlannedVisit(
  profile: ArtJourneyProfile,
  museumId: string,
): PlannedVisit | undefined {
  return profile.plannedVisits.find((p) => p.museumId === museumId);
}

// =============================================================================
// JOURNEY STATS (for display)
// =============================================================================

export interface JourneyStats {
  museumsCount: number;
  artworksCount: number;
  toursCount: number;
  totalHours: number;
  personality: ArtPersonalityProfile;
  milestonesEarned: number;
  milestonesTotal: number;
  favoriteMuseum: string | null;
}

export function getJourneyStats(profile: ArtJourneyProfile): JourneyStats {
  const museumCounts = new Map<string, number>();
  for (const v of profile.museumsVisited) {
    museumCounts.set(v.museumName, (museumCounts.get(v.museumName) || 0) + 1);
  }
  let favoriteMuseum: string | null = null;
  let maxCount = 0;
  for (const [name, count] of museumCounts) {
    if (count > maxCount) {
      maxCount = count;
      favoriteMuseum = name;
    }
  }

  const uniqueMuseums = new Set(profile.museumsVisited.map((m) => m.museumId));

  return {
    museumsCount: uniqueMuseums.size,
    artworksCount: profile.totalArtworksSeen,
    toursCount: profile.toursCompleted,
    totalHours: Math.round((profile.totalMinutesInMuseums / 60) * 10) / 10,
    personality: profile.personality,
    milestonesEarned: profile.milestonesEarned.length,
    milestonesTotal: JOURNEY_MILESTONES.length,
    favoriteMuseum,
  };
}

/**
 * =============================================================================
 * POST-TOUR ENGAGEMENT SYSTEM — Tests
 * =============================================================================
 *
 * Covers:
 *   1. Art Journey profile — persistence, personality, milestones
 *   2. Post-tour cliffhangers — relevance, non-generic hooks
 *   3. Push notifications — eligibility, content warmth
 *   4. Shareable cards — required elements
 *   5. Weekly digest — active vs dormant, personalization
 *   6. Next-visit planner — references unvisited content
 */

import { describe, it, expect, beforeEach, vi } from "vitest";

// --- Journey ---
import {
  createEmptyProfile,
  computePersonality,
  recordTourCompletion,
  checkMilestones,
  getNewMilestones,
  saveCliffhanger,
  getUnreferencedCliffhangers,
  markCliffhangerReferenced,
  savePlannedVisit,
  getPlannedVisit,
  getJourneyStats,
  JOURNEY_MILESTONES,
  type ArtJourneyProfile,
  type ArtPersonalityProfile,
} from "@/lib/journey/art-journey";

// --- Cliffhangers ---
import {
  generateCliffhangers,
  generateWelcomeBackFromCliffhangers,
  type CliffhangerContext,
  type UnseenArtwork,
} from "@/lib/journey/post-tour-cliffhangers";

// --- Notifications ---
import {
  createDefaultPreferences,
  updateTypePreference,
  disableAllNotifications,
  generateExhibitionEndingNotification,
  generateInactivityNudge,
  generateWeekendSuggestion,
  shouldRequestPermission,
  shouldSendInactivityNudge,
  shouldSendWeekendSuggestion,
  NOTIFICATION_TYPE_LABELS,
} from "@/lib/notifications/push-manager";

// --- Shareable cards ---
import {
  generateVisitCard,
  generateArtworkCard,
  generateSharedPageData,
  buildShareContent,
  getAvailableShareTargets,
} from "@/lib/engagement/shareable-cards";

// --- Weekly digest ---
import {
  generateWeeklyDigest,
  classifyUser,
  getArtHistoryFact,
  shouldSendDigest,
} from "@/lib/engagement/weekly-digest";

// --- Next-visit planner ---
import {
  generateNextVisitPlan,
  getWelcomeBackMessage,
  hasPendingPlan,
  planToStoredVisit,
} from "@/lib/engagement/next-visit-planner";

import type { VisitSummaryData, SummarizedStop } from "@/lib/visit-summary";

// =============================================================================
// TEST FIXTURES
// =============================================================================

function makeStop(overrides: Partial<SummarizedStop> = {}): SummarizedStop {
  return {
    id: overrides.id ?? "stop-1",
    title: overrides.title ?? "Water Lilies",
    artist: overrides.artist ?? "Claude Monet",
    section: overrides.section ?? "Impressionism",
    timeSpent: overrides.timeSpent ?? 120,
    hadQuestions: overrides.hadQuestions ?? false,
    isFavorite: overrides.isFavorite ?? false,
    funFact: overrides.funFact ?? "Monet painted 250 water lily paintings.",
    interestScore: overrides.interestScore ?? 0.7,
  };
}

function makeVisit(overrides: Partial<VisitSummaryData> = {}): VisitSummaryData {
  const stops = overrides.allStops ?? [
    makeStop({ id: "s1", title: "Water Lilies", section: "Impressionism", isFavorite: true }),
    makeStop({ id: "s2", title: "Starry Night", artist: "Van Gogh", section: "Post-Impressionism" }),
    makeStop({ id: "s3", title: "The Thinker", artist: "Rodin", section: "Sculpture" }),
    makeStop({ id: "s4", title: "Guernica", artist: "Picasso", section: "Modern Art" }),
    makeStop({ id: "s5", title: "Girl with a Pearl Earring", artist: "Vermeer", section: "Dutch Masters" }),
    makeStop({ id: "s6", title: "The Persistence of Memory", artist: "Dalí", section: "Surrealism" }),
  ];

  return {
    visitId: overrides.visitId ?? "visit-001",
    museum: overrides.museum ?? { id: "met", name: "The Metropolitan Museum of Art" },
    date: overrides.date ?? new Date("2026-02-15"),
    totalDurationMin: overrides.totalDurationMin ?? 75,
    stopsVisited: overrides.stopsVisited ?? stops.length,
    totalStops: overrides.totalStops ?? stops.length,
    highlights: overrides.highlights ?? stops.slice(0, 3),
    allStops: stops,
    funFacts: overrides.funFacts ?? ["Fun fact 1"],
    topInterests: overrides.topInterests ?? ["impressionism", "sculpture"],
    questionsAsked: overrides.questionsAsked ?? 4,
    tourVibe: overrides.tourVibe ?? "highlights",
    completionPercent: overrides.completionPercent ?? 100,
    shareableQuote: overrides.shareableQuote ?? "An amazing visit!",
  };
}

function makeProfileWithVisits(visitCount: number): ArtJourneyProfile {
  let profile = createEmptyProfile();
  for (let i = 0; i < visitCount; i++) {
    const visit = makeVisit({
      visitId: `visit-${i}`,
      date: new Date(2026, 0, 15 + i),
    });
    profile = recordTourCompletion(profile, visit, {
      lingerCount: 2,
      deepDiveCount: 1,
      lovedCount: 1,
      questionTopics: ["history", "technique"],
    });
  }
  return profile;
}

// =============================================================================
// 1. ART JOURNEY PROFILE
// =============================================================================

describe("Art Journey Profile", () => {
  let profile: ArtJourneyProfile;

  beforeEach(() => {
    profile = createEmptyProfile();
  });

  it("creates an empty profile with zero stats", () => {
    expect(profile.toursCompleted).toBe(0);
    expect(profile.totalArtworksSeen).toBe(0);
    expect(profile.museumsVisited).toHaveLength(0);
    expect(profile.personality.confidence).toBe(0);
  });

  it("records tour completion and updates all stats", () => {
    const visit = makeVisit();
    const updated = recordTourCompletion(profile, visit, {
      lingerCount: 3,
      deepDiveCount: 2,
      lovedCount: 2,
      questionTopics: ["history", "technique"],
    });

    expect(updated.toursCompleted).toBe(1);
    expect(updated.totalArtworksSeen).toBe(6);
    expect(updated.totalMinutesInMuseums).toBe(75);
    expect(updated.totalQuestionsAsked).toBe(4);
    expect(updated.museumsVisited).toHaveLength(1);
    expect(updated.museumsVisited[0].museumName).toBe("The Metropolitan Museum of Art");
  });

  it("deduplicates artworks across multiple visits", () => {
    const visit1 = makeVisit({ visitId: "v1" });
    const visit2 = makeVisit({
      visitId: "v2",
      allStops: [
        makeStop({ id: "s1", title: "Water Lilies" }),
        makeStop({ id: "s7", title: "The Birth of Venus", section: "Renaissance" }),
      ],
      stopsVisited: 2,
      totalStops: 2,
    });

    let updated = recordTourCompletion(profile, visit1);
    updated = recordTourCompletion(updated, visit2);

    expect(updated.totalArtworksSeen).toBe(7);
    expect(updated.toursCompleted).toBe(2);
  });

  it("accumulates favorite artworks from visits", () => {
    const visit = makeVisit({
      allStops: [
        makeStop({ id: "f1", title: "Favorite 1", isFavorite: true }),
        makeStop({ id: "f2", title: "Favorite 2", isFavorite: true }),
        makeStop({ id: "n1", title: "Normal", isFavorite: false }),
      ],
      stopsVisited: 3,
      totalStops: 3,
    });
    const updated = recordTourCompletion(profile, visit);
    expect(updated.favoriteArtworks).toHaveLength(2);
    expect(updated.favoriteArtworks.map((f) => f.title)).toContain("Favorite 1");
  });

  it("stores tour vibes (no duplicates)", () => {
    const v1 = makeVisit({ visitId: "v1", tourVibe: "highlights" });
    const v2 = makeVisit({ visitId: "v2", tourVibe: "deep" });
    const v3 = makeVisit({ visitId: "v3", tourVibe: "highlights" });

    let p = recordTourCompletion(profile, v1);
    p = recordTourCompletion(p, v2);
    p = recordTourCompletion(p, v3);

    expect(p.tourVibes).toContain("highlights");
    expect(p.tourVibes).toContain("deep");
    expect(p.tourVibes.filter((v) => v === "highlights")).toHaveLength(1);
  });
});

// =============================================================================
// 2. ART PERSONALITY
// =============================================================================

describe("Art Personality", () => {
  it("defaults to a personality type even with no data", () => {
    const profile = createEmptyProfile();
    expect(profile.personality.type).toBeTruthy();
    expect(profile.personality.confidence).toBe(0);
  });

  it("assigns The Contemplator for heavy lingerers", () => {
    const signals = {
      totalLingers: 15,
      totalLoved: 2,
      totalDeepDives: 0,
      totalStopsVisited: 20,
      totalStopsSkipped: 0,
      questionTopics: [],
      preferredCategories: ["painting"],
    };
    const personality = computePersonality(signals, 0);
    expect(personality.type).toBe("The Contemplator");
  });

  it("assigns The Scholar for deep divers with many questions", () => {
    const signals = {
      totalLingers: 3,
      totalLoved: 2,
      totalDeepDives: 12,
      totalStopsVisited: 30,
      totalStopsSkipped: 0,
      questionTopics: ["history", "technique", "provenance", "meaning"],
      preferredCategories: ["painting"],
    };
    const personality = computePersonality(signals, 15);
    expect(personality.type).toBe("The Scholar");
  });

  it("assigns The Explorer for visitors with wide category variety", () => {
    const signals = {
      totalLingers: 2,
      totalLoved: 1,
      totalDeepDives: 0,
      totalStopsVisited: 20,
      totalStopsSkipped: 5,
      questionTopics: [],
      preferredCategories: ["painting", "sculpture", "modern", "ancient", "photography"],
    };
    const personality = computePersonality(signals, 0);
    expect(personality.type).toBe("The Explorer");
  });

  it("personality is stable — doesn't change wildly with small increments", () => {
    let profile = createEmptyProfile();
    const visit1 = makeVisit({ visitId: "v1" });
    profile = recordTourCompletion(profile, visit1, {
      lingerCount: 4, deepDiveCount: 1, lovedCount: 2, questionTopics: ["history"],
    });
    const type1 = profile.personality.type;

    const visit2 = makeVisit({
      visitId: "v2",
      allStops: [makeStop({ id: "x1", title: "X" })],
      stopsVisited: 1,
      totalStops: 1,
    });
    profile = recordTourCompletion(profile, visit2, {
      lingerCount: 1, deepDiveCount: 0, lovedCount: 0, questionTopics: [],
    });
    const type2 = profile.personality.type;

    expect(type2).toBe(type1);
  });

  it("confidence increases with more data", () => {
    const low = computePersonality(
      { totalLingers: 0, totalLoved: 0, totalDeepDives: 0, totalStopsVisited: 2, totalStopsSkipped: 0, questionTopics: [], preferredCategories: [] },
      0,
    );
    const high = computePersonality(
      { totalLingers: 5, totalLoved: 3, totalDeepDives: 4, totalStopsVisited: 25, totalStopsSkipped: 2, questionTopics: ["history"], preferredCategories: ["painting"] },
      10,
    );
    expect(high.confidence).toBeGreaterThan(low.confidence);
  });
});

// =============================================================================
// 3. JOURNEY MILESTONES
// =============================================================================

describe("Journey Milestones", () => {
  it("triggers 'First Museum' after one tour", () => {
    const profile = makeProfileWithVisits(1);
    const milestones = profile.milestonesEarned;
    expect(milestones.some((m) => m.milestoneId === "first-museum")).toBe(true);
  });

  it("triggers 'Return Visitor' after 2 visits to the same museum", () => {
    const profile = makeProfileWithVisits(2);
    expect(profile.milestonesEarned.some((m) => m.milestoneId === "return-visitor")).toBe(true);
  });

  it("triggers 'Curious Mind' after 10+ questions", () => {
    let profile = createEmptyProfile();
    for (let i = 0; i < 3; i++) {
      const visit = makeVisit({ visitId: `v${i}`, questionsAsked: 4 });
      profile = recordTourCompletion(profile, visit);
    }
    expect(profile.totalQuestionsAsked).toBeGreaterThanOrEqual(10);
    expect(profile.milestonesEarned.some((m) => m.milestoneId === "curious-mind")).toBe(true);
  });

  it("triggers 'World Traveler' after 3 different museums", () => {
    let profile = createEmptyProfile();
    const museums = [
      { id: "met", name: "The Met" },
      { id: "aic", name: "Art Institute of Chicago" },
      { id: "moma", name: "MoMA" },
    ];
    for (let i = 0; i < 3; i++) {
      const visit = makeVisit({ visitId: `v${i}`, museum: museums[i] });
      profile = recordTourCompletion(profile, visit);
    }
    expect(profile.milestonesEarned.some((m) => m.milestoneId === "world-traveler")).toBe(true);
  });

  it("triggers 'Deep Diver' when tour vibe is deep", () => {
    let profile = createEmptyProfile();
    const visit = makeVisit({ tourVibe: "deep" });
    profile = recordTourCompletion(profile, visit);
    expect(profile.milestonesEarned.some((m) => m.milestoneId === "deep-diver")).toBe(true);
  });

  it("getNewMilestones reports only newly earned milestones", () => {
    const before = [{ milestoneId: "first-museum", earnedAt: "2026-01-01" }];
    const after = [
      { milestoneId: "first-museum", earnedAt: "2026-01-01" },
      { milestoneId: "return-visitor", earnedAt: "2026-02-01" },
    ];
    const newOnes = getNewMilestones(before, after);
    expect(newOnes).toHaveLength(1);
    expect(newOnes[0].id).toBe("return-visitor");
  });

  it("does not duplicate milestones on re-check", () => {
    const profile = makeProfileWithVisits(1);
    const count1 = profile.milestonesEarned.length;
    profile.milestonesEarned = checkMilestones(profile);
    expect(profile.milestonesEarned.length).toBe(count1);
  });
});

// =============================================================================
// 4. POST-TOUR CLIFFHANGERS
// =============================================================================

describe("Post-Tour Cliffhangers", () => {
  const visit = makeVisit();

  const unseenArtworks: UnseenArtwork[] = [
    {
      title: "The Night Watch",
      artist: "Rembrandt",
      section: "Dutch Masters",
      superlative: "dramatic",
      connectionToVisited: "Girl with a Pearl Earring",
    },
    {
      title: "Les Demoiselles d'Avignon",
      artist: "Picasso",
      section: "Modern Art",
      superlative: "revolutionary",
    },
  ];

  it("generates 1-3 cliffhangers", () => {
    const ctx: CliffhangerContext = {
      visit,
      unseenArtworks,
      topInterests: ["impressionism", "sculpture"],
    };
    const cliffs = generateCliffhangers(ctx);
    expect(cliffs.length).toBeGreaterThanOrEqual(1);
    expect(cliffs.length).toBeLessThanOrEqual(3);
  });

  it("generates non-generic hooks (references real artwork names)", () => {
    const ctx: CliffhangerContext = {
      visit,
      unseenArtworks,
      topInterests: ["impressionism"],
    };
    const cliffs = generateCliffhangers(ctx);

    const hasSpecificRef = cliffs.some(
      (c) =>
        c.hook.includes("Night Watch") ||
        c.hook.includes("Demoiselles") ||
        c.hook.includes("impressionism") ||
        c.hook.includes("Water Lilies"),
    );
    expect(hasSpecificRef).toBe(true);
  });

  it("includes 'almost_saw' type when unseen artworks exist", () => {
    const ctx: CliffhangerContext = {
      visit,
      unseenArtworks,
      topInterests: ["impressionism"],
    };
    const cliffs = generateCliffhangers(ctx);
    expect(cliffs.some((c) => c.type === "almost_saw")).toBe(true);
  });

  it("includes 'story_continues' type when interests exist", () => {
    const ctx: CliffhangerContext = {
      visit,
      topInterests: ["Renaissance art", "chiaroscuro"],
    };
    const cliffs = generateCliffhangers(ctx);
    expect(cliffs.some((c) => c.type === "story_continues")).toBe(true);
  });

  it("includes 'exhibition' type when exhibitions are provided", () => {
    const ctx: CliffhangerContext = {
      visit,
      exhibitions: [{ name: "Monet's Garden", topic: "impressionism" }],
      topInterests: ["impressionism"],
    };
    const cliffs = generateCliffhangers(ctx);
    expect(cliffs.some((c) => c.type === "exhibition")).toBe(true);
  });

  it("generates a generic fallback when no context is available", () => {
    const ctx: CliffhangerContext = { visit };
    const cliffs = generateCliffhangers(ctx);
    expect(cliffs.length).toBeGreaterThanOrEqual(1);
    expect(cliffs[0].hook.length).toBeGreaterThan(20);
  });

  it("each cliffhanger has a spokenScript", () => {
    const ctx: CliffhangerContext = {
      visit,
      unseenArtworks,
      topInterests: ["impressionism"],
    };
    const cliffs = generateCliffhangers(ctx);
    for (const c of cliffs) {
      expect(c.spokenScript).toBeTruthy();
      expect(c.spokenScript.length).toBeGreaterThan(10);
    }
  });

  it("cliffhangers are saved to journey profile and retrieved", () => {
    let profile = createEmptyProfile();
    profile = saveCliffhanger(profile, {
      museumId: "met",
      museumName: "The Met",
      type: "almost_saw",
      hook: "Next time, see The Night Watch",
      artworkTitle: "The Night Watch",
    });

    const unreferenced = getUnreferencedCliffhangers(profile, "met");
    expect(unreferenced).toHaveLength(1);
    expect(unreferenced[0].artworkTitle).toBe("The Night Watch");
    expect(unreferenced[0].referenced).toBe(false);
  });

  it("marking a cliffhanger referenced removes it from unreferenced list", () => {
    let profile = createEmptyProfile();
    profile = saveCliffhanger(profile, {
      museumId: "met",
      museumName: "The Met",
      type: "hidden_gem",
      hook: "Secret gem awaits",
      artworkTitle: "Hidden Piece",
    });

    const id = profile.savedCliffhangers[0].id;
    profile = markCliffhangerReferenced(profile, id);

    expect(getUnreferencedCliffhangers(profile, "met")).toHaveLength(0);
  });

  it("welcome-back references saved artwork title", () => {
    let profile = createEmptyProfile();
    profile = saveCliffhanger(profile, {
      museumId: "met",
      museumName: "The Met",
      type: "almost_saw",
      hook: "See The Night Watch next time",
      artworkTitle: "The Night Watch",
    });

    const msg = generateWelcomeBackFromCliffhangers(profile.savedCliffhangers);
    expect(msg).toBeTruthy();
    expect(msg).toContain("The Night Watch");
  });
});

// =============================================================================
// 5. PUSH NOTIFICATIONS
// =============================================================================

describe("Push Notification Manager", () => {
  it("creates default preferences with all types enabled", () => {
    const prefs = createDefaultPreferences();
    expect(prefs.enabled).toBe(false);
    expect(prefs.types.exhibition_ending).toBe(true);
    expect(prefs.types.new_exhibition).toBe(true);
    expect(prefs.types.inactivity_nudge).toBe(true);
    expect(prefs.types.weekend_suggestion).toBe(true);
  });

  it("allows toggling individual notification types", () => {
    let prefs = createDefaultPreferences();
    prefs = updateTypePreference(prefs, "inactivity_nudge", false);
    expect(prefs.types.inactivity_nudge).toBe(false);
    expect(prefs.types.exhibition_ending).toBe(true);
  });

  it("disableAllNotifications sets master switch to false", () => {
    let prefs = createDefaultPreferences();
    prefs.enabled = true;
    prefs = disableAllNotifications(prefs);
    expect(prefs.enabled).toBe(false);
  });

  it("shouldRequestPermission only after first completed tour", () => {
    const empty = createEmptyProfile();
    expect(shouldRequestPermission(empty)).toBe(false);

    const withTour = makeProfileWithVisits(1);
    expect(shouldRequestPermission(withTour)).toBe(true);
  });

  it("shouldSendInactivityNudge triggers after 30 days", () => {
    const profile = makeProfileWithVisits(1);
    const lastVisitDate = new Date(profile.museumsVisited[0].visitDate);
    const thirtyOneDaysLater = new Date(lastVisitDate.getTime() + 31 * 24 * 60 * 60 * 1000);
    expect(shouldSendInactivityNudge(profile, thirtyOneDaysLater)).toBe(true);

    const fiveDaysLater = new Date(lastVisitDate.getTime() + 5 * 24 * 60 * 60 * 1000);
    expect(shouldSendInactivityNudge(profile, fiveDaysLater)).toBe(false);
  });

  it("shouldSendWeekendSuggestion only on Saturday", () => {
    const saturday = new Date(2026, 1, 21); // Saturday (local)
    const monday = new Date(2026, 1, 23); // Monday (local)
    expect(shouldSendWeekendSuggestion(saturday)).toBe(true);
    expect(shouldSendWeekendSuggestion(monday)).toBe(false);
  });

  it("exhibition ending notification is warm and specific", () => {
    const profile = makeProfileWithVisits(1);
    profile.favoriteArtworks = [
      { stopId: "s1", title: "Water Lilies", museumId: "met", museumName: "The Met", section: "Impressionism", savedAt: "2026-01-01" },
    ];
    const notification = generateExhibitionEndingNotification(
      { name: "Impressionist Dreams", topic: "impressionism" },
      profile,
    );
    expect(notification.body).toContain("Water Lilies");
    expect(notification.body).toContain("Impressionist Dreams");
    expect(notification.type).toBe("exhibition_ending");
  });

  it("inactivity nudge references last museum", () => {
    const profile = makeProfileWithVisits(1);
    const notification = generateInactivityNudge(profile);
    expect(notification.body).toContain("Metropolitan");
    expect(notification.type).toBe("inactivity_nudge");
  });

  it("weekend suggestion references personality for The Contemplator", () => {
    const profile = makeProfileWithVisits(1);
    profile.personality = computePersonality(
      { totalLingers: 15, totalLoved: 2, totalDeepDives: 0, totalStopsVisited: 20, totalStopsSkipped: 0, questionTopics: [], preferredCategories: ["painting"] },
      0,
    );
    expect(profile.personality.type).toBe("The Contemplator");
    const notification = generateWeekendSuggestion(profile);
    expect(notification.body).toContain("quiet");
    expect(notification.type).toBe("weekend_suggestion");
  });

  it("all notification types have labels", () => {
    const types: string[] = ["exhibition_ending", "new_exhibition", "inactivity_nudge", "weekend_suggestion"];
    for (const t of types) {
      const label = NOTIFICATION_TYPE_LABELS[t as keyof typeof NOTIFICATION_TYPE_LABELS];
      expect(label.label).toBeTruthy();
      expect(label.description).toBeTruthy();
    }
  });
});

// =============================================================================
// 6. SHAREABLE CARDS
// =============================================================================

describe("Shareable Cards", () => {
  const visit = makeVisit();
  const profile = makeProfileWithVisits(1);

  it("visit card includes museum name and date", () => {
    const card = generateVisitCard(visit, profile);
    expect(card.museumName).toBe("The Metropolitan Museum of Art");
    expect(card.visitDate).toContain("2026");
  });

  it("visit card includes 3-4 artwork highlights", () => {
    const card = generateVisitCard(visit, profile);
    expect(card.artworkHighlights.length).toBeGreaterThanOrEqual(3);
    expect(card.artworkHighlights.length).toBeLessThanOrEqual(4);
  });

  it("visit card includes tagline with artwork count", () => {
    const card = generateVisitCard(visit, profile);
    expect(card.tagline).toContain("6");
    expect(card.tagline).toContain("Metropolitan");
    expect(card.tagline).toContain("MuseStream");
  });

  it("visit card includes personality badge", () => {
    const card = generateVisitCard(visit, profile);
    expect(card.personalityBadge.type).toBeTruthy();
    expect(card.personalityBadge.icon).toBeTruthy();
  });

  it("visit card includes deep link URL", () => {
    const card = generateVisitCard(visit, profile);
    expect(card.deepLinkUrl).toContain("/shared/");
  });

  it("artwork card includes title, artist, museum, watermark", () => {
    const stop = makeStop({ title: "The Starry Night", artist: "Van Gogh" });
    const card = generateArtworkCard(stop, "MoMA", new Date("2026-02-15"), "A night sky that changed art forever");
    expect(card.title).toBe("The Starry Night");
    expect(card.artist).toBe("Van Gogh");
    expect(card.museumName).toBe("MoMA");
    expect(card.watermark).toContain("MuseStream");
    expect(card.narrationQuote).toBe("A night sky that changed art forever");
  });

  it("shared page data includes CTA", () => {
    const page = generateSharedPageData(visit, profile);
    expect(page.ctaText).toContain("art journey");
    expect(page.ctaUrl).toContain("/start");
  });

  it("share content builds correct Twitter URL", () => {
    const card = generateVisitCard(visit, profile);
    const content = buildShareContent(card, "twitter");
    expect(content.shareUrl).toContain("twitter.com/intent/tweet");
    expect(content.shareUrl).toContain(encodeURIComponent(card.tagline));
  });

  it("share content builds correct WhatsApp URL", () => {
    const card = generateVisitCard(visit, profile);
    const content = buildShareContent(card, "whatsapp");
    expect(content.shareUrl).toContain("wa.me");
  });

  it("available share targets always includes copy_link", () => {
    const targets = getAvailableShareTargets();
    expect(targets).toContain("copy_link");
  });
});

// =============================================================================
// 7. WEEKLY DIGEST
// =============================================================================

describe("Weekly Digest", () => {
  it("classifies user with recent visit as active", () => {
    const profile = makeProfileWithVisits(1);
    const now = new Date(profile.museumsVisited[0].visitDate);
    now.setDate(now.getDate() + 5);
    expect(classifyUser(profile, now)).toBe("active");
  });

  it("classifies user with 30+ day gap as dormant", () => {
    const profile = makeProfileWithVisits(1);
    const now = new Date(profile.museumsVisited[0].visitDate);
    now.setDate(now.getDate() + 35);
    expect(classifyUser(profile, now)).toBe("dormant");
  });

  it("classifies user with no visits as dormant", () => {
    const profile = createEmptyProfile();
    expect(classifyUser(profile)).toBe("dormant");
  });

  it("active digest includes relevant sections", () => {
    const profile = makeProfileWithVisits(2);
    profile.favoriteArtworks = [
      { stopId: "s1", title: "Water Lilies", museumId: "met", museumName: "The Met", section: "Impressionism", savedAt: "2026-01-01" },
    ];
    const now = new Date(profile.museumsVisited[1].visitDate);
    now.setDate(now.getDate() + 3);

    const digest = generateWeeklyDigest(profile, {
      currentDate: now,
      exhibitions: [{ name: "Monet's Garden", topic: "impressionism" }],
    });

    expect(digest.type).toBe("active");
    expect(digest.subject).toBe("This week in art");
    expect(digest.sections.length).toBeGreaterThan(0);
    expect(digest.unsubscribeUrl).toContain("unsubscribe");
  });

  it("dormant digest is personalized to personality", () => {
    const profile = makeProfileWithVisits(1);
    profile.personality = computePersonality(
      { totalLingers: 15, totalLoved: 2, totalDeepDives: 0, totalStopsVisited: 20, totalStopsSkipped: 0, questionTopics: [], preferredCategories: ["painting"] },
      0,
    );
    const now = new Date(profile.museumsVisited[0].visitDate);
    now.setDate(now.getDate() + 45);

    const digest = generateWeeklyDigest(profile, { currentDate: now });
    expect(digest.type).toBe("dormant");
    expect(digest.subject).toBe("We found something for you");
    expect(digest.sections.some((s) => s.id === "personal-hook")).toBe(true);
  });

  it("dormant digest references favorite artwork", () => {
    const profile = makeProfileWithVisits(1);
    profile.favoriteArtworks = [
      { stopId: "s1", title: "Water Lilies", museumId: "met", museumName: "The Met", section: "Impressionism", savedAt: "2026-01-01" },
    ];
    const now = new Date(profile.museumsVisited[0].visitDate);
    now.setDate(now.getDate() + 40);

    const digest = generateWeeklyDigest(profile, { currentDate: now });
    const favSection = digest.sections.find((s) => s.id === "favorite-callback");
    expect(favSection).toBeTruthy();
    expect(favSection!.content).toContain("Water Lilies");
  });

  it("digest always has an unsubscribe URL", () => {
    const profile = makeProfileWithVisits(1);
    const digest = generateWeeklyDigest(profile);
    expect(digest.unsubscribeUrl).toBeTruthy();
    expect(digest.unsubscribeUrl).toContain("unsubscribe");
  });

  it("shouldSendDigest only after first tour", () => {
    expect(shouldSendDigest(createEmptyProfile())).toBe(false);
    expect(shouldSendDigest(makeProfileWithVisits(1))).toBe(true);
  });

  it("getArtHistoryFact returns fact for known dates", () => {
    const marchFact = getArtHistoryFact(new Date(2026, 2, 6));
    expect(marchFact).toBeTruthy();
    expect(marchFact!.fact).toContain("Michelangelo");
  });

  it("getArtHistoryFact returns undefined for dates without facts", () => {
    const noFact = getArtHistoryFact(new Date(2026, 8, 9));
    expect(noFact).toBeUndefined();
  });
});

// =============================================================================
// 8. NEXT-VISIT PLANNER
// =============================================================================

describe("Next-Visit Planner", () => {
  it("generates a plan from cliffhanger artworks", () => {
    let profile = createEmptyProfile();
    profile = saveCliffhanger(profile, {
      museumId: "met",
      museumName: "The Met",
      type: "almost_saw",
      hook: "See The Night Watch",
      artworkTitle: "The Night Watch",
    });
    profile = saveCliffhanger(profile, {
      museumId: "met",
      museumName: "The Met",
      type: "hidden_gem",
      hook: "Find the secret room",
      artworkTitle: "Secret Painting",
    });

    const visit = makeVisit();
    const plan = generateNextVisitPlan({ profile, lastVisit: visit });

    expect(plan.cliffhangerArtworks).toHaveLength(2);
    expect(plan.cliffhangerArtworks[0].title).toBe("The Night Watch");
    expect(plan.estimatedMinutes).toBeGreaterThan(0);
  });

  it("includes unexplored galleries when sections are provided", () => {
    const profile = createEmptyProfile();
    const visit = makeVisit();
    const allSections = ["Impressionism", "Post-Impressionism", "Sculpture", "Modern Art", "Dutch Masters", "Surrealism", "Asian Art", "Egyptian Wing"];

    const plan = generateNextVisitPlan({
      profile,
      lastVisit: visit,
      allSections,
    });

    expect(plan.unexploredGalleries).toContain("Asian Art");
    expect(plan.unexploredGalleries).toContain("Egyptian Wing");
    expect(plan.unexploredGalleries).not.toContain("Impressionism");
  });

  it("filters urgent exhibitions (closing within 30 days)", () => {
    // The fixture dates are absolute, so pin "now" to the period they were
    // written for; otherwise the test depends on the day it is run.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-02-15T12:00:00Z"));
    try {
      const profile = createEmptyProfile();
      const visit = makeVisit();
      const plan = generateNextVisitPlan({
        profile,
        lastVisit: visit,
        exhibitions: [
          { name: "Ending Soon", topic: "art", closeDate: "2026-03-01" },
          { name: "Months Away", topic: "art", closeDate: "2027-01-01" },
        ],
      });

      expect(plan.urgentExhibitions).toHaveLength(1);
      expect(plan.urgentExhibitions[0].name).toBe("Ending Soon");
    } finally {
      vi.useRealTimers();
    }
  });

  it("plan summary references content categories", () => {
    let profile = createEmptyProfile();
    profile = saveCliffhanger(profile, {
      museumId: "met",
      museumName: "The Met",
      type: "almost_saw",
      hook: "See it",
      artworkTitle: "Artwork X",
    });

    const visit = makeVisit();
    const plan = generateNextVisitPlan({
      profile,
      lastVisit: visit,
      allSections: ["Impressionism", "Asian Art"],
    });

    expect(plan.planSummary).toContain("Metropolitan");
  });

  it("welcomeBack message references first planned artwork", () => {
    let profile = createEmptyProfile();
    profile = saveCliffhanger(profile, {
      museumId: "met",
      museumName: "The Met",
      type: "almost_saw",
      hook: "See it",
      artworkTitle: "The Night Watch",
    });

    const visit = makeVisit();
    const plan = generateNextVisitPlan({ profile, lastVisit: visit });
    expect(plan.welcomeBack).toContain("The Night Watch");
  });

  it("planToStoredVisit converts plan to storable format", () => {
    let profile = createEmptyProfile();
    profile = saveCliffhanger(profile, {
      museumId: "met",
      museumName: "The Met",
      type: "almost_saw",
      hook: "See it",
      artworkTitle: "Artwork X",
    });

    const visit = makeVisit();
    const plan = generateNextVisitPlan({ profile, lastVisit: visit });
    const stored = planToStoredVisit(plan);

    expect(stored.museumId).toBe("met");
    expect(stored.plannedArtworks).toContain("Artwork X");
    expect(stored.estimatedMinutes).toBeGreaterThan(0);
  });

  it("saved plan is retrievable from journey profile", () => {
    let profile = createEmptyProfile();
    profile = savePlannedVisit(profile, {
      museumId: "met",
      museumName: "The Met",
      plannedArtworks: ["The Night Watch"],
      estimatedMinutes: 60,
      reason: "Cliffhanger from last visit",
    });

    const plan = getPlannedVisit(profile, "met");
    expect(plan).toBeTruthy();
    expect(plan!.plannedArtworks).toContain("The Night Watch");
  });

  it("hasPendingPlan returns true when a plan exists", () => {
    let profile = createEmptyProfile();
    expect(hasPendingPlan(profile, "met")).toBe(false);

    profile = savePlannedVisit(profile, {
      museumId: "met",
      museumName: "The Met",
      plannedArtworks: [],
      estimatedMinutes: 30,
      reason: "Exploring",
    });
    expect(hasPendingPlan(profile, "met")).toBe(true);
  });

  it("getWelcomeBackMessage returns null when no plan exists", () => {
    const profile = createEmptyProfile();
    expect(getWelcomeBackMessage(profile, "met")).toBeNull();
  });

  it("getWelcomeBackMessage references planned artwork", () => {
    let profile = createEmptyProfile();
    profile = savePlannedVisit(profile, {
      museumId: "met",
      museumName: "The Met",
      plannedArtworks: ["The Night Watch"],
      estimatedMinutes: 60,
      reason: "test",
    });

    const msg = getWelcomeBackMessage(profile, "met");
    expect(msg).toContain("The Night Watch");
  });
});

// =============================================================================
// 9. JOURNEY STATS
// =============================================================================

describe("Journey Stats", () => {
  it("returns correct aggregate stats", () => {
    const profile = makeProfileWithVisits(3);
    const stats = getJourneyStats(profile);

    expect(stats.museumsCount).toBe(1);
    expect(stats.toursCount).toBe(3);
    expect(stats.artworksCount).toBe(6);
    expect(stats.totalHours).toBeGreaterThan(0);
    expect(stats.personality.type).toBeTruthy();
    expect(stats.milestonesTotal).toBe(JOURNEY_MILESTONES.length);
    expect(stats.favoriteMuseum).toBe("The Metropolitan Museum of Art");
  });

  it("reports correct museum count with multiple museums", () => {
    let profile = createEmptyProfile();
    const museums = [
      { id: "met", name: "The Met" },
      { id: "aic", name: "Art Institute of Chicago" },
    ];
    for (const m of museums) {
      profile = recordTourCompletion(profile, makeVisit({ museum: m }));
    }
    const stats = getJourneyStats(profile);
    expect(stats.museumsCount).toBe(2);
  });
});

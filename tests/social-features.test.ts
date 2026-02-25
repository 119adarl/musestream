/**
 * =============================================================================
 * SOCIAL FEATURES TEST SUITE
 * =============================================================================
 *
 * Tests for:
 *   1. Shared Tour Rooms (voting, reactions, quizzes, photos, pause, stats)
 *   2. Couple Date Mode (conversation starters, memory card, narration)
 *   3. Family Scavenger Hunt (generation, difficulty, progress, badges)
 *   4. Friend Recommendations (share messages, deep links, comparison)
 *   5. Live Reactions (summary generation)
 *   6. Social Proof (aggregation)
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ── Group Shared Interactions ──
import {
  createSharedInteractionState,
  addLiveReaction,
  getReactionsForStop,
  getReactionSummary,
  createGroupVote,
  castVote,
  closeVote,
  tallyVote,
  createQuizChallenge,
  recordQuizFind,
  getQuizWinner,
  sharePhoto,
  requestPause,
  clearPauseRequests,
  hasPendingPauseRequest,
  recordQuestion,
  computeGroupTourStats,
  generateStatsSummaryScript,
  type SharedInteractionState,
  type EmojiReaction,
} from "@/lib/group/shared-interactions";

// ── Couple Experience ──
import {
  generateConversationStarters,
  buildSharedWall,
  createSharedFavorite,
  buildOurEveningSouvenir,
  generateCoupleSyncId,
  createCoupleSyncSession,
  getCoupleNarrationAdjustment,
  generateSharedMemoryCard,
  type SharedFavorite,
} from "@/lib/couple-experience";

// ── Scavenger Hunt ──
import {
  generateScavengerHunt,
  markClueFound,
  getProgress,
  getNextUnfoundClue,
  determineBadge,
  generateCertificate,
  getBadgeLabel,
  detectAgeGroup,
  type StopData,
} from "@/lib/interactive/scavenger-hunt";

// ── Friend Recommendations ──
import {
  generateShareMessage,
  buildDeepLink,
  createTourPlan,
  generatePlanShareMessage,
  addCompletion,
  createCompletion,
  compareTours,
  addDiscussionComment,
  createComment,
  aggregateSocialProof,
} from "@/lib/social/friend-recommendations";

// ── Live Reactions Component Helper ──
import {
  generateGroupReactionSummary,
} from "@/components/visit/live-reactions";

// ── Group Room Manager ──
import {
  generateJoinCode,
  generateRoomId,
  generateParticipantId,
} from "@/lib/group/room-manager";

// =============================================================================
// HELPERS
// =============================================================================

function makeStop(index: number, title: string, extras: Partial<StopData> = {}): StopData {
  return { index, title, ...extras };
}

function makePlanStop(
  title: string,
  emotionalHook?: string,
  hiddenDetail?: string,
): any {
  return {
    title,
    narrative: emotionalHook ? { emotionalHook } : undefined,
    hiddenDetailMoment: hiddenDetail ? { detail: hiddenDetail } : undefined,
  };
}

const PARTICIPANTS = [
  { id: "p1", displayName: "Alice", avatarColor: "#488B76" },
  { id: "p2", displayName: "Bob", avatarColor: "#C17A4A" },
  { id: "p3", displayName: "Charlie", avatarColor: "#5B8DBE" },
  { id: "p4", displayName: "Diana", avatarColor: "#9B6B9E" },
];

// =============================================================================
// 1. SHARED TOUR ROOMS
// =============================================================================

describe("Shared Tour Rooms", () => {
  let state: SharedInteractionState;

  beforeEach(() => {
    state = createSharedInteractionState();
  });

  describe("Room creation and joining", () => {
    it("generates 4-character join codes", () => {
      const code = generateJoinCode();
      expect(code).toHaveLength(4);
      expect(code).toMatch(/^[A-Z0-9]+$/);
    });

    it("generates room IDs with museum prefix", () => {
      const id = generateRoomId("Metropolitan Museum");
      expect(id).toMatch(/^MET-[A-Z0-9]+$/);
    });

    it("generates unique participant IDs", () => {
      const ids = new Set(Array.from({ length: 100 }, () => generateParticipantId()));
      expect(ids.size).toBe(100);
    });

    it("handles museum names with special characters", () => {
      const id = generateRoomId("Musée d'Orsay");
      expect(id).toMatch(/^MUS-[A-Z0-9]+$/);
    });
  });

  describe("Live reactions", () => {
    it("adds reactions from multiple participants", () => {
      state = addLiveReaction(state, "p1", "Alice", "#488B76", "❤️", 0);
      state = addLiveReaction(state, "p2", "Bob", "#C17A4A", "🤔", 0);
      state = addLiveReaction(state, "p3", "Charlie", "#5B8DBE", "❤️", 0);

      expect(state.reactions).toHaveLength(3);
    });

    it("filters reactions by stop index", () => {
      state = addLiveReaction(state, "p1", "Alice", "#488B76", "❤️", 0);
      state = addLiveReaction(state, "p2", "Bob", "#C17A4A", "🤔", 1);
      state = addLiveReaction(state, "p3", "Charlie", "#5B8DBE", "😮", 0);

      const stop0 = getReactionsForStop(state, 0);
      expect(stop0).toHaveLength(2);

      const stop1 = getReactionsForStop(state, 1);
      expect(stop1).toHaveLength(1);
    });

    it("summarizes reactions per stop", () => {
      state = addLiveReaction(state, "p1", "Alice", "#488B76", "❤️", 0);
      state = addLiveReaction(state, "p2", "Bob", "#C17A4A", "❤️", 0);
      state = addLiveReaction(state, "p3", "Charlie", "#5B8DBE", "🤔", 0);

      const summary = getReactionSummary(state, 0);
      expect(summary["❤️"]).toBe(2);
      expect(summary["🤔"]).toBe(1);
      expect(summary["😮"]).toBe(0);
    });

    it("shows reactions on all group members' screens", () => {
      state = addLiveReaction(state, "p1", "Alice", "#488B76", "❤️", 0);
      state = addLiveReaction(state, "p2", "Bob", "#C17A4A", "😮", 0);

      const allReactions = getReactionsForStop(state, 0);
      expect(allReactions).toHaveLength(2);
      expect(allReactions[0].participantName).toBe("Alice");
      expect(allReactions[1].participantName).toBe("Bob");
      expect(allReactions[0].emoji).toBe("❤️");
      expect(allReactions[1].emoji).toBe("😮");
    });
  });

  describe("Group voting", () => {
    it("creates a vote with options", () => {
      state = createGroupVote(state, "Which painting next?", ["Monet", "Renoir", "Degas"], 3);

      expect(state.votes).toHaveLength(1);
      expect(state.votes[0].options).toHaveLength(3);
      expect(state.votes[0].open).toBe(true);
    });

    it("allows participants to cast votes", () => {
      state = createGroupVote(state, "Which painting next?", ["Monet", "Renoir"], 3);
      const voteId = state.votes[0].id;

      state = castVote(state, voteId, "p1", "opt_0");
      state = castVote(state, voteId, "p2", "opt_1");
      state = castVote(state, voteId, "p3", "opt_0");

      expect(Object.keys(state.votes[0].votes)).toHaveLength(3);
    });

    it("tallies results correctly", () => {
      state = createGroupVote(state, "Which painting next?", ["Monet", "Renoir"], 3);
      const voteId = state.votes[0].id;

      state = castVote(state, voteId, "p1", "opt_0");
      state = castVote(state, voteId, "p2", "opt_0");
      state = castVote(state, voteId, "p3", "opt_1");

      const result = tallyVote(state.votes[0], { p1: "Alice", p2: "Bob", p3: "Charlie" });
      expect(result.totalVotes).toBe(3);
      expect(result.winningOptionId).toBe("opt_0");
      expect(result.results[0].percentage).toBe(67);
      expect(result.results[0].voterNames).toContain("Alice");
    });

    it("closes voting and prevents new votes", () => {
      state = createGroupVote(state, "Which painting next?", ["Monet", "Renoir"], 3);
      const voteId = state.votes[0].id;
      state = castVote(state, voteId, "p1", "opt_0");
      state = closeVote(state, voteId);

      expect(state.votes[0].open).toBe(false);

      state = castVote(state, voteId, "p2", "opt_1");
      expect(Object.keys(state.votes[0].votes)).toHaveLength(1);
    });

    it("results are shown to all participants", () => {
      state = createGroupVote(state, "Best artwork?", ["A", "B", "C"], 2);
      const voteId = state.votes[0].id;
      state = castVote(state, voteId, "p1", "opt_0");
      state = castVote(state, voteId, "p2", "opt_2");
      state = castVote(state, voteId, "p3", "opt_0");
      state = castVote(state, voteId, "p4", "opt_1");

      const result = tallyVote(state.votes[0], {
        p1: "Alice", p2: "Bob", p3: "Charlie", p4: "Diana",
      });

      expect(result.totalVotes).toBe(4);
      expect(result.results).toHaveLength(3);
      expect(result.winningOptionId).toBe("opt_0");
    });
  });

  describe("Group quiz challenge", () => {
    it("creates a quiz challenge", () => {
      state = createQuizChallenge(state, "Who can spot the hidden dog first?", "small dog in corner", 2);

      expect(state.quizzes).toHaveLength(1);
      expect(state.quizzes[0].active).toBe(true);
    });

    it("records who found the detail first", () => {
      state = createQuizChallenge(state, "Find the hidden symbol", "skull in bottom right", 2);
      const quizId = state.quizzes[0].id;

      state = recordQuizFind(state, quizId, "p2");
      state = recordQuizFind(state, quizId, "p1");

      const winner = getQuizWinner(state.quizzes[0], { p1: "Alice", p2: "Bob" });
      expect(winner).not.toBeNull();
      expect(winner!.winnerName).toBe("Bob");
    });

    it("prevents duplicate finds by same participant", () => {
      state = createQuizChallenge(state, "Find the bird", "bird on branch", 1);
      const quizId = state.quizzes[0].id;

      state = recordQuizFind(state, quizId, "p1");
      state = recordQuizFind(state, quizId, "p1");

      expect(Object.keys(state.quizzes[0].foundBy)).toHaveLength(1);
    });

    it("returns null winner if nobody found it", () => {
      state = createQuizChallenge(state, "Find the invisible", "nothing", 0);
      const winner = getQuizWinner(state.quizzes[0], {});
      expect(winner).toBeNull();
    });
  });

  describe("Photo sharing", () => {
    it("shares photos that appear for all group members", () => {
      state = sharePhoto(state, "p1", "Alice", 3, "Water Lilies");
      state = sharePhoto(state, "p2", "Bob", 3, "Water Lilies");

      expect(state.photos).toHaveLength(2);
      expect(state.photos[0].participantName).toBe("Alice");
      expect(state.photos[1].participantName).toBe("Bob");
      expect(state.photos[0].hasPhoto).toBe(true);
    });
  });

  describe("Pause requests", () => {
    it("guests can request pause from host", () => {
      state = requestPause(state, "p2", "Bob", "Need a break");

      expect(hasPendingPauseRequest(state)).toBe(true);
      expect(state.pauseRequests[0].reason).toBe("Need a break");
    });

    it("deduplicates pause requests from the same person", () => {
      state = requestPause(state, "p2", "Bob");
      state = requestPause(state, "p2", "Bob");

      expect(state.pauseRequests).toHaveLength(1);
    });

    it("clears all pause requests when host resumes", () => {
      state = requestPause(state, "p2", "Bob");
      state = requestPause(state, "p3", "Charlie");
      state = clearPauseRequests(state);

      expect(hasPendingPauseRequest(state)).toBe(false);
    });
  });

  describe("Group tour stats", () => {
    it("computes comprehensive group statistics", () => {
      state = addLiveReaction(state, "p1", "Alice", "#488B76", "❤️", 0);
      state = addLiveReaction(state, "p1", "Alice", "#488B76", "😮", 1);
      state = addLiveReaction(state, "p2", "Bob", "#C17A4A", "❤️", 0);
      state = addLiveReaction(state, "p2", "Bob", "#C17A4A", "❤️", 1);
      state = addLiveReaction(state, "p2", "Bob", "#C17A4A", "🤔", 2);
      state = sharePhoto(state, "p1", "Alice", 0, "Starry Night");
      state = sharePhoto(state, "p1", "Alice", 1, "Water Lilies");
      state = createQuizChallenge(state, "Find the dog", "hidden dog", 0);
      state = recordQuizFind(state, state.quizzes[0].id, "p1");
      state = recordQuestion(state, "p1");
      state = recordQuestion(state, "p2");
      state = recordQuestion(state, "p2");

      const stats = computeGroupTourStats(state, PARTICIPANTS.slice(0, 2), "Met", 8, 45);

      expect(stats.participantCount).toBe(2);
      expect(stats.artworksExplored).toBe(8);
      expect(stats.totalQuestionsAsked).toBe(3);
      expect(stats.totalReactions).toBe(5);
      expect(stats.detailChampion).not.toBeNull();
      expect(stats.detailChampion!.name).toBe("Alice");
      expect(stats.mostExpressive!.name).toBe("Bob");
      expect(stats.photosShared).toBe(2);
      expect(stats.participantStats).toHaveLength(2);
    });

    it("generates spoken stats summary", () => {
      state = addLiveReaction(state, "p1", "Alice", "#488B76", "❤️", 0);
      state = recordQuestion(state, "p1");

      const stats = computeGroupTourStats(state, PARTICIPANTS.slice(0, 2), "The Met", 6, 30);
      const script = generateStatsSummaryScript(stats, "en");

      expect(script).toContain("The Met");
      expect(script).toContain("6 artworks");
      expect(script).toContain("1 questions");
    });

    it("generates stats in Spanish", () => {
      state = addLiveReaction(state, "p1", "Alice", "#488B76", "❤️", 0);
      const stats = computeGroupTourStats(state, PARTICIPANTS.slice(0, 2), "Museo del Prado", 10, 60);
      const script = generateStatsSummaryScript(stats, "es");

      expect(script).toContain("Museo del Prado");
      expect(script).toContain("10 obras");
    });
  });
});

// =============================================================================
// 2. COUPLE DATE MODE
// =============================================================================

describe("Couple Date Mode", () => {
  describe("Conversation starters", () => {
    it("generates artwork-specific starters when narrative has emotional hook", () => {
      const stop = makePlanStop("Water Lilies", "Monet painted this going blind");
      const starters = generateConversationStarters(stop, 1, 8, "en");

      expect(starters.length).toBeGreaterThanOrEqual(1);
      expect(starters[0].prompt).toContain("Water Lilies");
    });

    it("generates observation starters when hidden detail exists", () => {
      const stop = makePlanStop("The Night Watch", undefined, "hidden self-portrait");
      const starters = generateConversationStarters(stop, 1, 8, "en");

      expect(starters.length).toBeGreaterThanOrEqual(1);
    });

    it("generates generic starters when no artwork-specific data", () => {
      const stop = makePlanStop("Untitled Sculpture");
      const starters = generateConversationStarters(stop, 1, 8, "en");

      expect(starters.length).toBeGreaterThanOrEqual(1);
      expect(starters[0].category).toBe("personal");
    });

    it("skips first and last stops", () => {
      const stop = makePlanStop("First Stop");
      expect(generateConversationStarters(stop, 0, 8, "en")).toHaveLength(0);

      const lastStop = makePlanStop("Last Stop");
      expect(generateConversationStarters(lastStop, 7, 8, "en")).toHaveLength(0);
    });

    it("generates starters in Spanish", () => {
      const stop = makePlanStop("Las Meninas", "Velázquez painted himself");
      const starters = generateConversationStarters(stop, 1, 8, "es");

      expect(starters.length).toBeGreaterThanOrEqual(1);
      expect(starters[0].prompt).toContain("Las Meninas");
    });

    it("caps at 1 starter per stop to not overwhelm", () => {
      const stop = makePlanStop("Rich Stop", "emotional hook", "hidden detail");
      const starters = generateConversationStarters(stop, 1, 8, "en");

      expect(starters.length).toBeLessThanOrEqual(1);
    });
  });

  describe("Shared memory card", () => {
    it("generates a beautiful shared memory card", () => {
      const card = generateSharedMemoryCard(
        "Alice",
        "Bob",
        "The Met",
        new Date("2026-02-14"),
        "Starry Night",
        "Water Lilies",
        "en",
      );

      expect(card.title).toContain("The Met");
      expect(card.partner1Line).toContain("Alice");
      expect(card.partner1Line).toContain("Starry Night");
      expect(card.partner2Line).toContain("Bob");
      expect(card.partner2Line).toContain("Water Lilies");
      expect(card.shareText).toContain("Alice");
      expect(card.shareText).toContain("Bob");
    });

    it("generates memory card in Hebrew", () => {
      const card = generateSharedMemoryCard(
        "אליס",
        "בוב",
        "מוזיאון ישראל",
        new Date("2026-02-14"),
        "כוכב הלילה",
        "שושני מים",
        "he",
      );

      expect(card.title).toContain("מוזיאון ישראל");
    });
  });

  describe("Couple-specific narration adjustments", () => {
    it("uses shared viewing style for early stops", () => {
      const adj = getCoupleNarrationAdjustment(0, 10, "en");
      expect(adj.style).toBe("shared_viewing");
      expect(adj.prefix).toContain("Stand together");
    });

    it("uses split or emotional for middle stops", () => {
      const adj = getCoupleNarrationAdjustment(3, 10, "en");
      expect(["split_viewing", "emotional"]).toContain(adj.style);
    });

    it("uses relational for later stops", () => {
      const adj = getCoupleNarrationAdjustment(6, 10, "en");
      expect(adj.style).toBe("relational");
      expect(adj.prefix).toContain("connection");
    });

    it("uses emotional for final stops", () => {
      const adj = getCoupleNarrationAdjustment(8, 10, "en");
      expect(adj.style).toBe("emotional");
    });

    it("provides narration in Spanish", () => {
      const adj = getCoupleNarrationAdjustment(0, 10, "es");
      expect(adj.prefix).toContain("juntos");
    });
  });

  describe("Shared favorites wall", () => {
    it("builds wall from both partners' saves", () => {
      const favorites: SharedFavorite[] = [
        createSharedFavorite("partner1", "Alice", makePlanStop("Starry Night"), 0),
        createSharedFavorite("partner2", "Bob", makePlanStop("Water Lilies"), 1),
        createSharedFavorite("partner2", "Bob", makePlanStop("Starry Night"), 0),
      ];

      const wall = buildSharedWall(favorites);
      expect(wall.partner1Count).toBe(1);
      expect(wall.partner2Count).toBe(2);
      expect(wall.mutualFavorites.length).toBeGreaterThan(0);
    });

    it("detects mutual favorites (same stop by both)", () => {
      const favorites: SharedFavorite[] = [
        createSharedFavorite("partner1", "Alice", makePlanStop("Mona Lisa"), 3),
        createSharedFavorite("partner2", "Bob", makePlanStop("Mona Lisa"), 3),
      ];

      const wall = buildSharedWall(favorites);
      expect(wall.mutualFavorites).toHaveLength(2);
      expect(wall.mutualFavorites.every((f) => f.lovedByBoth)).toBe(true);
    });
  });

  describe("Our evening souvenir", () => {
    it("builds a complete souvenir card", () => {
      const favorites: SharedFavorite[] = [
        createSharedFavorite("partner1", "Alice", makePlanStop("Starry Night"), 0, "Beautiful"),
      ];

      const starters = [
        {
          id: "conv_1_generic",
          prompt: "Which piece would you take home?",
          category: "personal" as const,
          afterStopIndex: 1,
          artworkSpecific: false,
          tone: "playful" as const,
        },
      ];

      const souvenir = buildOurEveningSouvenir({
        museumName: "The Met",
        city: "New York",
        partner1Name: "Alice",
        partner2Name: "Bob",
        visitDate: new Date("2026-02-14"),
        durationMin: 45,
        stopsVisited: 8,
        favorites,
        conversationStarters: starters,
        language: "en",
      });

      expect(souvenir.museumName).toBe("The Met");
      expect(souvenir.partner1Name).toBe("Alice");
      expect(souvenir.partner2Name).toBe("Bob");
      expect(souvenir.highlights).toHaveLength(1);
      expect(souvenir.favoriteConversation).not.toBeUndefined();
      expect(souvenir.closingLine).toBeTruthy();
    });
  });

  describe("Couple sync", () => {
    it("generates 4-char sync IDs", () => {
      const id = generateCoupleSyncId();
      expect(id).toHaveLength(4);
    });

    it("creates sync session in waiting state", () => {
      const session = createCoupleSyncSession("device_1");
      expect(session.syncState).toBe("waiting");
      expect(session.hostDeviceId).toBe("device_1");
    });
  });
});

// =============================================================================
// 3. FAMILY SCAVENGER HUNT
// =============================================================================

describe("Family Scavenger Hunt", () => {
  const stops: StopData[] = [
    makeStop(0, "Starry Night", { artist: "Van Gogh", hasHiddenDetail: true, hiddenDetail: "a hidden cypress" }),
    makeStop(1, "Water Lilies", { artist: "Monet" }),
    makeStop(2, "The Thinker", { medium: "bronze", hasHiddenDetail: true, hiddenDetail: "fingerprints in clay" }),
    makeStop(3, "Mona Lisa", { artist: "Da Vinci", hasHiddenDetail: true, hiddenDetail: "the missing eyebrows" }),
    makeStop(4, "Girl with Pearl Earring", { artist: "Vermeer" }),
    makeStop(5, "The Scream", { artist: "Munch", hasHiddenDetail: true, hiddenDetail: "tiny boats in background" }),
    makeStop(6, "Guernica", { artist: "Picasso" }),
    makeStop(7, "The Kiss", { artist: "Klimt", hasHiddenDetail: true, hiddenDetail: "gold leaf patterns" }),
    makeStop(8, "American Gothic", { artist: "Wood" }),
    makeStop(9, "Birth of Venus", { artist: "Botticelli" }),
  ];

  describe("Age group detection", () => {
    it("detects young children (4-7)", () => {
      expect(detectAgeGroup(5)).toBe("young");
      expect(detectAgeGroup(7)).toBe("young");
    });

    it("detects middle children (8-12)", () => {
      expect(detectAgeGroup(8)).toBe("middle");
      expect(detectAgeGroup(12)).toBe("middle");
    });

    it("detects teens (13+)", () => {
      expect(detectAgeGroup(13)).toBe("teen");
      expect(detectAgeGroup(16)).toBe("teen");
    });
  });

  describe("Scavenger hunt generation", () => {
    it("generates 8-12 clues from stops", () => {
      const hunt = generateScavengerHunt(stops, "middle", "The Met");

      expect(hunt.clues.length).toBeGreaterThanOrEqual(8);
      expect(hunt.clues.length).toBeLessThanOrEqual(12);
      expect(hunt.totalClues).toBe(hunt.clues.length);
    });

    it("generates easy clues for young children", () => {
      const hunt = generateScavengerHunt(stops, "young", "The Met");

      for (const clue of hunt.clues) {
        expect(clue.difficulty).toBe("easy");
        expect(clue.category).toBe("visual_match");
      }
    });

    it("generates harder clues for teens", () => {
      const hunt = generateScavengerHunt(stops, "teen", "The Met");

      const hardClues = hunt.clues.filter((c) => c.difficulty === "hard");
      expect(hardClues.length).toBeGreaterThan(0);
    });

    it("difficulty scales with age group", () => {
      const youngHunt = generateScavengerHunt(stops, "young", "The Met");
      const teenHunt = generateScavengerHunt(stops, "teen", "The Met");

      const youngAvgPoints = youngHunt.totalPoints / youngHunt.totalClues;
      const teenAvgPoints = teenHunt.totalPoints / teenHunt.totalClues;

      expect(teenAvgPoints).toBeGreaterThan(youngAvgPoints);
    });

    it("includes kid-friendly descriptions for young children", () => {
      const hunt = generateScavengerHunt(stops, "young", "The Met");

      for (const clue of hunt.clues) {
        expect(clue.clueText).toContain("Can you find");
        expect(clue.hint).toContain("grown-up");
      }
    });

    it("generates clues in Spanish", () => {
      const hunt = generateScavengerHunt(stops, "young", "El Prado", "es");

      for (const clue of hunt.clues) {
        expect(clue.clueText).toContain("Puedes encontrar");
      }
    });
  });

  describe("Progress tracking", () => {
    it("tracks found clues and earned points", () => {
      let hunt = generateScavengerHunt(stops, "middle", "The Met");
      const firstClue = hunt.clues[0];

      hunt = markClueFound(hunt, firstClue.id);

      const progress = getProgress(hunt);
      expect(progress.found).toBe(1);
      expect(progress.pointsEarned).toBe(firstClue.points);
      expect(progress.percentage).toBeGreaterThan(0);
    });

    it("marks hunt as completed when all clues found", () => {
      let hunt = generateScavengerHunt(stops.slice(0, 3), "young", "The Met");

      for (const clue of hunt.clues) {
        hunt = markClueFound(hunt, clue.id);
      }

      expect(hunt.completed).toBe(true);
      expect(hunt.completedAt).toBeDefined();
    });

    it("returns next unfound clue", () => {
      let hunt = generateScavengerHunt(stops.slice(0, 3), "young", "The Met");
      hunt = markClueFound(hunt, hunt.clues[0].id);

      const next = getNextUnfoundClue(hunt);
      expect(next).not.toBeNull();
      expect(next!.id).toBe(hunt.clues[1].id);
    });

    it("supports photo verification", () => {
      let hunt = generateScavengerHunt(stops, "middle", "The Met");
      hunt = markClueFound(hunt, hunt.clues[0].id, true);

      expect(hunt.clues[0].photoVerified).toBe(true);
    });
  });

  describe("Badges and certificates", () => {
    it("awards museum_explorer for finding all clues", () => {
      let hunt = generateScavengerHunt(stops.slice(0, 3), "young", "The Met");
      for (const clue of hunt.clues) {
        hunt = markClueFound(hunt, clue.id);
      }

      expect(determineBadge(hunt)).toBe("museum_explorer");
    });

    it("awards sharp_eye for 75%+", () => {
      let hunt = generateScavengerHunt(stops.slice(0, 4), "young", "The Met");
      hunt = markClueFound(hunt, hunt.clues[0].id);
      hunt = markClueFound(hunt, hunt.clues[1].id);
      hunt = markClueFound(hunt, hunt.clues[2].id);

      expect(determineBadge(hunt)).toBe("sharp_eye");
    });

    it("awards first_timer for <50%", () => {
      const hunt = generateScavengerHunt(stops, "young", "The Met");
      expect(determineBadge(hunt)).toBe("first_timer");
    });

    it("generates certificate with fun fact", () => {
      let hunt = generateScavengerHunt(stops.slice(0, 3), "young", "The Met", "en", ["Emma", "Liam"]);
      for (const clue of hunt.clues) {
        hunt = markClueFound(hunt, clue.id);
      }

      const cert = generateCertificate(hunt);
      expect(cert.badge).toBe("museum_explorer");
      expect(cert.playerNames).toContain("Emma");
      expect(cert.funFact).toBeTruthy();
      expect(cert.museumName).toBe("The Met");
    });

    it("provides localized badge labels", () => {
      expect(getBadgeLabel("museum_explorer", "en")).toBe("Museum Explorer");
      expect(getBadgeLabel("museum_explorer", "es")).toBe("Explorador del Museo");
      expect(getBadgeLabel("museum_explorer", "he")).toBe("חוקר מוזיאון");
    });
  });
});

// =============================================================================
// 4. FRIEND RECOMMENDATIONS
// =============================================================================

describe("Friend Recommendations", () => {
  describe("Share messages", () => {
    it("generates personalized share message with highlight", () => {
      const msg = generateShareMessage(
        "The Met",
        "New York",
        "Starry Night's hidden details",
        "met-001",
        { interests: ["impressionism"], duration: "medium", depth: "moderate", language: "en" },
        "https://musestream.app",
        "en",
      );

      expect(msg.text).toContain("The Met");
      expect(msg.text).toContain("Starry Night");
      expect(msg.url).toContain("museum=met-001");
      expect(msg.url).toContain("ref=friend");
    });

    it("generates share message in Spanish", () => {
      const msg = generateShareMessage(
        "Museo del Prado",
        "Madrid",
        "Las Meninas",
        "prado-001",
        { interests: ["baroque"], duration: "long", depth: "deep", language: "es" },
        "https://musestream.app",
        "es",
      );

      expect(msg.text).toContain("increíble");
      expect(msg.text).toContain("Museo del Prado");
    });
  });

  describe("Deep links", () => {
    it("builds deep link with preferences pre-selected", () => {
      const url = buildDeepLink(
        "https://musestream.app",
        "met-001",
        { interests: ["modern", "sculpture"], duration: "short", depth: "casual", language: "en" },
      );

      expect(url).toContain("museum=met-001");
      expect(url).toContain("interests=modern%2Csculpture");
      expect(url).toContain("duration=short");
      expect(url).toContain("depth=casual");
      expect(url).toContain("ref=friend");
    });

    it("deep link pre-selects the same museum and similar preferences", () => {
      const prefs = { interests: ["impressionism"], duration: "medium" as const, depth: "moderate" as const, language: "en" as const };
      const url = buildDeepLink("https://musestream.app", "aic-001", prefs);

      expect(url).toContain("museum=aic-001");
      expect(url).toContain("interests=impressionism");
      expect(url).toContain("duration=medium");
    });
  });

  describe("Tour plans", () => {
    it("creates and shares tour plans", () => {
      const plan = createTourPlan({
        museumId: "met-001",
        museumName: "The Met",
        city: "New York",
        preferences: { interests: ["modern"], duration: "medium", depth: "moderate", language: "en" },
        stopTitles: ["Starry Night", "Water Lilies", "The Thinker"],
        estimatedDurationMin: 45,
        creatorName: "Alice",
      });

      expect(plan.stopTitles).toHaveLength(3);
      expect(plan.creatorName).toBe("Alice");

      const shareMsg = generatePlanShareMessage(plan);
      expect(shareMsg).toContain("Alice");
      expect(shareMsg).toContain("The Met");
      expect(shareMsg).toContain("3 stops");
    });
  });

  describe("Tour comparison", () => {
    it("compares two people's tours and finds shared favorites", () => {
      const plan = createTourPlan({
        museumId: "met-001",
        museumName: "The Met",
        city: "New York",
        preferences: { interests: ["modern"], duration: "medium", depth: "moderate", language: "en" },
        stopTitles: ["A", "B", "C", "D", "E"],
        estimatedDurationMin: 45,
        creatorName: "Alice",
      });

      const compA = createCompletion({
        personName: "Alice",
        favoriteStop: "A",
        rating: 5,
        likedStops: ["A", "B", "C"],
      });

      const compB = createCompletion({
        personName: "Bob",
        favoriteStop: "B",
        rating: 4,
        likedStops: ["B", "C", "D"],
      });

      const result = compareTours(plan, compA, compB);

      expect(result.sharedFavorites).toContain("B");
      expect(result.sharedFavorites).toContain("C");
      expect(result.uniqueToA.stops).toContain("A");
      expect(result.uniqueToB.stops).toContain("D");
      expect(result.similarityScore).toBeGreaterThan(0);
      expect(result.comparisonScript).toBeTruthy();
    });

    it("handles zero overlap correctly", () => {
      const plan = createTourPlan({
        museumId: "met-001",
        museumName: "The Met",
        city: "New York",
        preferences: { interests: [], duration: "short", depth: "casual", language: "en" },
        stopTitles: ["A", "B", "C"],
        estimatedDurationMin: 20,
        creatorName: "Alice",
      });

      const compA = createCompletion({ personName: "Alice", favoriteStop: "A", rating: 5, likedStops: ["A"] });
      const compB = createCompletion({ personName: "Bob", favoriteStop: "C", rating: 4, likedStops: ["C"] });

      const result = compareTours(plan, compA, compB);
      expect(result.similarityScore).toBe(0);
      expect(result.sharedFavorites).toHaveLength(0);
      expect(result.comparisonScript).toContain("different");
    });
  });

  describe("Artwork discussions", () => {
    it("adds discussion comments on shared artworks", () => {
      let plan = createTourPlan({
        museumId: "met-001",
        museumName: "The Met",
        city: "New York",
        preferences: { interests: [], duration: "medium", depth: "moderate", language: "en" },
        stopTitles: ["Starry Night"],
        estimatedDurationMin: 30,
        creatorName: "Alice",
      });

      const comment = createComment("Alice", "The swirls are mesmerizing", "comp_1");
      plan = addDiscussionComment(plan, "Starry Night", 0, comment);

      expect(plan.discussions).toHaveLength(1);
      expect(plan.discussions[0].comments).toHaveLength(1);
      expect(plan.discussions[0].comments[0].text).toContain("swirls");

      const comment2 = createComment("Bob", "I love the village below", "comp_2");
      plan = addDiscussionComment(plan, "Starry Night", 0, comment2);

      expect(plan.discussions).toHaveLength(1);
      expect(plan.discussions[0].comments).toHaveLength(2);
    });
  });
});

// =============================================================================
// 5. LIVE REACTIONS
// =============================================================================

describe("Live Reactions", () => {
  it("generates group summary when enough reactions", () => {
    const reactions = [
      { id: "r1", participantId: "p1", participantName: "Alice", avatarColor: "#488B76", emoji: "❤️" as EmojiReaction, stopIndex: 0, timestamp: Date.now() },
      { id: "r2", participantId: "p2", participantName: "Bob", avatarColor: "#C17A4A", emoji: "❤️" as EmojiReaction, stopIndex: 0, timestamp: Date.now() },
      { id: "r3", participantId: "p3", participantName: "Charlie", avatarColor: "#5B8DBE", emoji: "🤔" as EmojiReaction, stopIndex: 0, timestamp: Date.now() },
    ];

    const summary = generateGroupReactionSummary(reactions, 0, 4, "en");

    expect(summary).toBeDefined();
    expect(summary).toContain("2 of 4");
    expect(summary).toContain("loved");
  });

  it("returns undefined with too few reactions", () => {
    const reactions = [
      { id: "r1", participantId: "p1", participantName: "Alice", avatarColor: "#488B76", emoji: "❤️" as EmojiReaction, stopIndex: 0, timestamp: Date.now() },
    ];

    const summary = generateGroupReactionSummary(reactions, 0, 4);
    expect(summary).toBeUndefined();
  });

  it("shows reacted count when not enough love reactions", () => {
    const reactions = [
      { id: "r1", participantId: "p1", participantName: "Alice", avatarColor: "#488B76", emoji: "🤔" as EmojiReaction, stopIndex: 0, timestamp: Date.now() },
      { id: "r2", participantId: "p2", participantName: "Bob", avatarColor: "#C17A4A", emoji: "😮" as EmojiReaction, stopIndex: 0, timestamp: Date.now() },
      { id: "r3", participantId: "p3", participantName: "Charlie", avatarColor: "#5B8DBE", emoji: "😢" as EmojiReaction, stopIndex: 0, timestamp: Date.now() },
    ];

    const summary = generateGroupReactionSummary(reactions, 0, 4, "en");
    expect(summary).toContain("3 of 4");
    expect(summary).toContain("reacted");
  });

  it("generates summary in Hebrew", () => {
    const reactions = [
      { id: "r1", participantId: "p1", participantName: "Alice", avatarColor: "#488B76", emoji: "❤️" as EmojiReaction, stopIndex: 0, timestamp: Date.now() },
      { id: "r2", participantId: "p2", participantName: "Bob", avatarColor: "#C17A4A", emoji: "❤️" as EmojiReaction, stopIndex: 0, timestamp: Date.now() },
    ];

    const summary = generateGroupReactionSummary(reactions, 0, 3, "he");
    expect(summary).toContain("אהבו");
  });
});

// =============================================================================
// 6. SOCIAL PROOF
// =============================================================================

describe("Social Proof", () => {
  it("aggregates museum social proof from completions", () => {
    const completions = [
      { completedAt: "2026-02-14T14:00:00Z", durationMin: 45, favoriteStop: "Starry Night", rating: 5 },
      { completedAt: "2026-02-14T15:00:00Z", durationMin: 55, favoriteStop: "Water Lilies", rating: 4 },
      { completedAt: "2026-02-15T10:00:00Z", durationMin: 40, favoriteStop: "Starry Night", rating: 5 },
      { completedAt: "2026-02-15T14:00:00Z", durationMin: 50, favoriteStop: "Starry Night", rating: 4 },
      { completedAt: "2026-02-16T15:00:00Z", durationMin: 35, favoriteStop: "The Thinker", rating: 3 },
    ];

    const proof = aggregateSocialProof("met-001", "The Met", completions);

    expect(proof.totalToursCompleted).toBe(5);
    expect(proof.averageDurationMin).toBe(45);
    expect(proof.visitorFavorites[0]).toBe("Starry Night");
    expect(proof.visitorFavorites.length).toBeLessThanOrEqual(3);
    expect(proof.averageRating).toBeGreaterThanOrEqual(3);
    expect(proof.averageRating).toBeLessThanOrEqual(5);
  });

  it("handles empty completions gracefully", () => {
    const proof = aggregateSocialProof("met-001", "The Met", []);

    expect(proof.totalToursCompleted).toBe(0);
    expect(proof.averageDurationMin).toBe(0);
    expect(proof.visitorFavorites).toHaveLength(0);
  });

  it("finds most popular time from completion timestamps", () => {
    const completions = [
      { completedAt: "2026-02-14T14:00:00Z", durationMin: 45, favoriteStop: "A", rating: 5 },
      { completedAt: "2026-02-14T15:00:00Z", durationMin: 45, favoriteStop: "A", rating: 5 },
      { completedAt: "2026-02-14T16:00:00Z", durationMin: 45, favoriteStop: "A", rating: 5 },
    ];

    const proof = aggregateSocialProof("met-001", "The Met", completions);
    expect(proof.mostPopularTime).toBeTruthy();
  });
});

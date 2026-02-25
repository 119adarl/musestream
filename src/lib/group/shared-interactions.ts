/**
 * =============================================================================
 * GROUP SHARED INTERACTIONS
 * =============================================================================
 *
 * Real-time group interactions layered on top of the room system:
 *   1. VOTING on choice moments (results shown to all)
 *   2. GROUP QUIZ ("Who can spot [detail] first?")
 *   3. SHARED REACTIONS (emoji bubbles visible to all)
 *   4. PHOTO SYNC (when one person photos, shared with group)
 *   5. PAUSE REQUESTS (guests can request host pause)
 *   6. GROUP STATS at tour end
 */

import type { Language, FullLanguageRecord } from "../i18n/languages";
import { langRecord, getLocalizedTemplate } from "../i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type EmojiReaction = "❤️" | "🤔" | "😮" | "😢" | "😡";

export interface LiveReaction {
  id: string;
  participantId: string;
  participantName: string;
  avatarColor: string;
  emoji: EmojiReaction;
  stopIndex: number;
  timestamp: number;
}

export interface VoteOption {
  id: string;
  label: string;
}

export interface GroupVote {
  id: string;
  question: string;
  options: VoteOption[];
  stopIndex: number;
  createdAt: number;
  /** Map of participantId → optionId */
  votes: Record<string, string>;
  /** Whether voting is still open */
  open: boolean;
}

export interface GroupVoteResult {
  voteId: string;
  question: string;
  results: Array<{
    option: VoteOption;
    count: number;
    voterNames: string[];
    percentage: number;
  }>;
  totalVotes: number;
  winningOptionId: string;
}

export interface GroupPhotoShare {
  id: string;
  participantId: string;
  participantName: string;
  stopIndex: number;
  stopTitle: string;
  timestamp: number;
  /** In production this would be a URL; for testing we just track existence */
  hasPhoto: boolean;
}

export interface PauseRequest {
  participantId: string;
  participantName: string;
  reason?: string;
  timestamp: number;
}

export interface GroupQuizChallenge {
  id: string;
  challenge: string;
  detail: string;
  stopIndex: number;
  startedAt: number;
  /** Map of participantId → timestamp of finding */
  foundBy: Record<string, number>;
  /** Whether the challenge is still active */
  active: boolean;
}

export interface GroupTourStats {
  /** Museum name */
  museumName: string;
  /** How many participants */
  participantCount: number;
  /** Artworks explored */
  artworksExplored: number;
  /** Total questions asked across all participants */
  totalQuestionsAsked: number;
  /** Total reactions */
  totalReactions: number;
  /** Participant who found the most hidden details */
  detailChampion: { name: string; count: number } | null;
  /** Participant who reacted the most */
  mostExpressive: { name: string; count: number } | null;
  /** Most loved stop (by reaction count) */
  mostLovedStop: { title: string; reactionCount: number } | null;
  /** Total photos shared */
  photosShared: number;
  /** Tour duration in minutes */
  durationMinutes: number;
  /** Per-participant stats */
  participantStats: ParticipantStat[];
}

export interface ParticipantStat {
  participantId: string;
  displayName: string;
  avatarColor: string;
  reactionsGiven: number;
  photosShared: number;
  detailsFound: number;
  favoriteStopTitle: string | null;
}

// =============================================================================
// STATE CONTAINER
// =============================================================================

export interface SharedInteractionState {
  reactions: LiveReaction[];
  votes: GroupVote[];
  photos: GroupPhotoShare[];
  pauseRequests: PauseRequest[];
  quizzes: GroupQuizChallenge[];
  questionsAskedByParticipant: Record<string, number>;
}

export function createSharedInteractionState(): SharedInteractionState {
  return {
    reactions: [],
    votes: [],
    photos: [],
    pauseRequests: [],
    quizzes: [],
    questionsAskedByParticipant: {},
  };
}

// =============================================================================
// 1. LIVE REACTIONS
// =============================================================================

export function addLiveReaction(
  state: SharedInteractionState,
  participantId: string,
  participantName: string,
  avatarColor: string,
  emoji: EmojiReaction,
  stopIndex: number,
): SharedInteractionState {
  const reaction: LiveReaction = {
    id: `react_${Date.now()}_${participantId}`,
    participantId,
    participantName,
    avatarColor,
    emoji,
    stopIndex,
    timestamp: Date.now(),
  };

  return {
    ...state,
    reactions: [...state.reactions, reaction],
  };
}

export function getReactionsForStop(
  state: SharedInteractionState,
  stopIndex: number,
): LiveReaction[] {
  return state.reactions.filter((r) => r.stopIndex === stopIndex);
}

export function getReactionSummary(
  state: SharedInteractionState,
  stopIndex: number,
): Record<EmojiReaction, number> {
  const counts: Record<EmojiReaction, number> = { "❤️": 0, "🤔": 0, "😮": 0, "😢": 0, "😡": 0 };
  for (const r of state.reactions) {
    if (r.stopIndex === stopIndex) {
      counts[r.emoji]++;
    }
  }
  return counts;
}

// =============================================================================
// 2. GROUP VOTING
// =============================================================================

export function createGroupVote(
  state: SharedInteractionState,
  question: string,
  options: string[],
  stopIndex: number,
): SharedInteractionState {
  const vote: GroupVote = {
    id: `vote_${Date.now()}`,
    question,
    options: options.map((label, i) => ({ id: `opt_${i}`, label })),
    stopIndex,
    createdAt: Date.now(),
    votes: {},
    open: true,
  };

  return { ...state, votes: [...state.votes, vote] };
}

export function castVote(
  state: SharedInteractionState,
  voteId: string,
  participantId: string,
  optionId: string,
): SharedInteractionState {
  const votes = state.votes.map((v) => {
    if (v.id !== voteId || !v.open) return v;
    return {
      ...v,
      votes: { ...v.votes, [participantId]: optionId },
    };
  });

  return { ...state, votes };
}

export function closeVote(
  state: SharedInteractionState,
  voteId: string,
): SharedInteractionState {
  const votes = state.votes.map((v) =>
    v.id === voteId ? { ...v, open: false } : v,
  );
  return { ...state, votes };
}

export function tallyVote(
  vote: GroupVote,
  participantNames: Record<string, string>,
): GroupVoteResult {
  const optionCounts = new Map<string, { count: number; voters: string[] }>();

  for (const opt of vote.options) {
    optionCounts.set(opt.id, { count: 0, voters: [] });
  }

  for (const [pid, optId] of Object.entries(vote.votes)) {
    const entry = optionCounts.get(optId);
    if (entry) {
      entry.count++;
      entry.voters.push(participantNames[pid] || pid);
    }
  }

  const totalVotes = Object.keys(vote.votes).length;
  let winningId = vote.options[0]?.id || "";
  let maxCount = 0;

  const results = vote.options.map((opt) => {
    const entry = optionCounts.get(opt.id) || { count: 0, voters: [] };
    if (entry.count > maxCount) {
      maxCount = entry.count;
      winningId = opt.id;
    }
    return {
      option: opt,
      count: entry.count,
      voterNames: entry.voters,
      percentage: totalVotes > 0 ? Math.round((entry.count / totalVotes) * 100) : 0,
    };
  });

  return {
    voteId: vote.id,
    question: vote.question,
    results,
    totalVotes,
    winningOptionId: winningId,
  };
}

// =============================================================================
// 3. GROUP QUIZ CHALLENGE
// =============================================================================

export function createQuizChallenge(
  state: SharedInteractionState,
  challenge: string,
  detail: string,
  stopIndex: number,
): SharedInteractionState {
  const quiz: GroupQuizChallenge = {
    id: `quiz_${Date.now()}`,
    challenge,
    detail,
    stopIndex,
    startedAt: Date.now(),
    foundBy: {},
    active: true,
  };

  return { ...state, quizzes: [...state.quizzes, quiz] };
}

export function recordQuizFind(
  state: SharedInteractionState,
  quizId: string,
  participantId: string,
): SharedInteractionState {
  const quizzes = state.quizzes.map((q) => {
    if (q.id !== quizId || !q.active) return q;
    if (q.foundBy[participantId]) return q;
    return {
      ...q,
      foundBy: { ...q.foundBy, [participantId]: Date.now() },
    };
  });

  return { ...state, quizzes };
}

export function getQuizWinner(
  quiz: GroupQuizChallenge,
  participantNames: Record<string, string>,
): { winnerId: string; winnerName: string; timeMs: number } | null {
  const entries = Object.entries(quiz.foundBy);
  if (entries.length === 0) return null;

  entries.sort((a, b) => a[1] - b[1]);
  const [winnerId, winnerTime] = entries[0];

  return {
    winnerId,
    winnerName: participantNames[winnerId] || winnerId,
    timeMs: winnerTime - quiz.startedAt,
  };
}

// =============================================================================
// 4. PHOTO SHARING
// =============================================================================

export function sharePhoto(
  state: SharedInteractionState,
  participantId: string,
  participantName: string,
  stopIndex: number,
  stopTitle: string,
): SharedInteractionState {
  const photo: GroupPhotoShare = {
    id: `photo_${Date.now()}_${participantId}`,
    participantId,
    participantName,
    stopIndex,
    stopTitle,
    timestamp: Date.now(),
    hasPhoto: true,
  };

  return { ...state, photos: [...state.photos, photo] };
}

// =============================================================================
// 5. PAUSE REQUESTS
// =============================================================================

export function requestPause(
  state: SharedInteractionState,
  participantId: string,
  participantName: string,
  reason?: string,
): SharedInteractionState {
  const existing = state.pauseRequests.find((r) => r.participantId === participantId);
  if (existing) return state;

  const request: PauseRequest = {
    participantId,
    participantName,
    reason,
    timestamp: Date.now(),
  };

  return { ...state, pauseRequests: [...state.pauseRequests, request] };
}

export function clearPauseRequests(
  state: SharedInteractionState,
): SharedInteractionState {
  return { ...state, pauseRequests: [] };
}

export function hasPendingPauseRequest(state: SharedInteractionState): boolean {
  return state.pauseRequests.length > 0;
}

// =============================================================================
// 6. QUESTION TRACKING
// =============================================================================

export function recordQuestion(
  state: SharedInteractionState,
  participantId: string,
): SharedInteractionState {
  const current = state.questionsAskedByParticipant[participantId] || 0;
  return {
    ...state,
    questionsAskedByParticipant: {
      ...state.questionsAskedByParticipant,
      [participantId]: current + 1,
    },
  };
}

// =============================================================================
// 7. GROUP TOUR STATS
// =============================================================================

export function computeGroupTourStats(
  state: SharedInteractionState,
  participants: Array<{ id: string; displayName: string; avatarColor: string }>,
  museumName: string,
  artworksExplored: number,
  durationMinutes: number,
): GroupTourStats {
  const reactionsPerParticipant = new Map<string, number>();
  const photosPerParticipant = new Map<string, number>();
  const detailsPerParticipant = new Map<string, number>();
  const reactionsPerStop = new Map<number, { title: string; count: number }>();

  for (const r of state.reactions) {
    reactionsPerParticipant.set(r.participantId, (reactionsPerParticipant.get(r.participantId) || 0) + 1);
    const stopEntry = reactionsPerStop.get(r.stopIndex) || { title: `Stop ${r.stopIndex + 1}`, count: 0 };
    stopEntry.count++;
    reactionsPerStop.set(r.stopIndex, stopEntry);
  }

  for (const p of state.photos) {
    photosPerParticipant.set(p.participantId, (photosPerParticipant.get(p.participantId) || 0) + 1);
  }

  for (const q of state.quizzes) {
    for (const pid of Object.keys(q.foundBy)) {
      detailsPerParticipant.set(pid, (detailsPerParticipant.get(pid) || 0) + 1);
    }
  }

  const totalQuestions = Object.values(state.questionsAskedByParticipant).reduce((a, b) => a + b, 0);

  let detailChampion: GroupTourStats["detailChampion"] = null;
  let maxDetails = 0;
  for (const [pid, count] of detailsPerParticipant) {
    if (count > maxDetails) {
      maxDetails = count;
      const p = participants.find((x) => x.id === pid);
      detailChampion = { name: p?.displayName || pid, count };
    }
  }

  let mostExpressive: GroupTourStats["mostExpressive"] = null;
  let maxReactions = 0;
  for (const [pid, count] of reactionsPerParticipant) {
    if (count > maxReactions) {
      maxReactions = count;
      const p = participants.find((x) => x.id === pid);
      mostExpressive = { name: p?.displayName || pid, count };
    }
  }

  let mostLovedStop: GroupTourStats["mostLovedStop"] = null;
  let maxStopReactions = 0;
  for (const [, entry] of reactionsPerStop) {
    if (entry.count > maxStopReactions) {
      maxStopReactions = entry.count;
      mostLovedStop = { title: entry.title, reactionCount: entry.count };
    }
  }

  const participantStats: ParticipantStat[] = participants.map((p) => {
    const pReactions = state.reactions.filter((r) => r.participantId === p.id);
    const favoriteStopIdx = getMostReactedStop(pReactions);

    return {
      participantId: p.id,
      displayName: p.displayName,
      avatarColor: p.avatarColor,
      reactionsGiven: reactionsPerParticipant.get(p.id) || 0,
      photosShared: photosPerParticipant.get(p.id) || 0,
      detailsFound: detailsPerParticipant.get(p.id) || 0,
      favoriteStopTitle: favoriteStopIdx !== null ? `Stop ${favoriteStopIdx + 1}` : null,
    };
  });

  return {
    museumName,
    participantCount: participants.length,
    artworksExplored,
    totalQuestionsAsked: totalQuestions,
    totalReactions: state.reactions.length,
    detailChampion,
    mostExpressive,
    mostLovedStop,
    photosShared: state.photos.length,
    durationMinutes,
    participantStats,
  };
}

function getMostReactedStop(reactions: LiveReaction[]): number | null {
  if (reactions.length === 0) return null;
  const counts = new Map<number, number>();
  for (const r of reactions) {
    counts.set(r.stopIndex, (counts.get(r.stopIndex) || 0) + 1);
  }
  let maxStop = reactions[0].stopIndex;
  let maxCount = 0;
  for (const [stop, count] of counts) {
    if (count > maxCount) {
      maxCount = count;
      maxStop = stop;
    }
  }
  return maxStop;
}

// =============================================================================
// 8. SPOKEN STAT SUMMARY GENERATOR
// =============================================================================

export function generateStatsSummaryScript(
  stats: GroupTourStats,
  language: Language,
): string {
  const templates = STATS_TEMPLATES[language] || STATS_TEMPLATES.en;

  const lines: string[] = [
    templates.intro
      .replace("{count}", String(stats.participantCount))
      .replace("{artworks}", String(stats.artworksExplored))
      .replace("{museum}", stats.museumName),
  ];

  if (stats.totalQuestionsAsked > 0) {
    lines.push(
      templates.questions.replace("{count}", String(stats.totalQuestionsAsked)),
    );
  }

  if (stats.detailChampion) {
    lines.push(
      templates.detailChampion
        .replace("{name}", stats.detailChampion.name)
        .replace("{count}", String(stats.detailChampion.count)),
    );
  }

  if (stats.mostLovedStop) {
    lines.push(
      templates.mostLoved.replace("{stop}", stats.mostLovedStop.title),
    );
  }

  lines.push(templates.closing);

  return lines.join(" ");
}

const STATS_TEMPLATES: FullLanguageRecord<{
  intro: string;
  questions: string;
  detailChampion: string;
  mostLoved: string;
  closing: string;
}> = langRecord({
  en: {
    intro: "Your group of {count} explored {artworks} artworks together at {museum}.",
    questions: "You collectively asked {count} questions — curiosity is a group sport.",
    detailChampion: "{name} found the most hidden details with {count} discoveries.",
    mostLoved: "The group's favorite stop was {stop} — it got the most reactions.",
    closing: "Not bad for a day at the museum. Come back — there's always more to find.",
  },
  es: {
    intro: "Su grupo de {count} exploró {artworks} obras juntos en {museum}.",
    questions: "Colectivamente hicieron {count} preguntas — la curiosidad es un deporte grupal.",
    detailChampion: "{name} encontró la mayoría de detalles ocultos con {count} descubrimientos.",
    mostLoved: "La parada favorita del grupo fue {stop} — recibió más reacciones.",
    closing: "No está mal para un día en el museo. Vuelvan — siempre hay más por descubrir.",
  },
  he: {
    intro: "הקבוצה שלכם בת {count} חקרה {artworks} יצירות יחד ב{museum}.",
    questions: "יחד שאלתם {count} שאלות — סקרנות היא ספורט קבוצתי.",
    detailChampion: "{name} מצא/ה הכי הרבה פרטים נסתרים עם {count} תגליות.",
    mostLoved: "התחנה האהובה על הקבוצה הייתה {stop} — היא קיבלה הכי הרבה תגובות.",
    closing: "לא רע ליום במוזיאון. תחזרו — תמיד יש עוד מה לגלות.",
  },
});

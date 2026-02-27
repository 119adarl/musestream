/**
 * =============================================================================
 * OFFLINE QUESTION QUEUE
 * =============================================================================
 *
 * When a visitor asks a question while offline, we:
 *   1. Store it in Dexie (IndexedDB)
 *   2. Show a calm message: "Your question will be answered when connection returns"
 *   3. When connectivity returns, replay queued questions via the Q&A API
 *   4. Notify the user of each answer
 *
 * Design principle: Never lose a visitor's question. Never show an error.
 */

import { getTourDb } from "./tour-db";
import type { QueuedAnalyticsEvent } from "./tour-db";
import Dexie, { type Table } from "dexie";

// =============================================================================
// TYPES
// =============================================================================

export interface QueuedQuestion {
  id?: number; // Auto-increment
  tourId: string;
  stopId: string;
  stopTitle: string;
  question: string;
  /** ISO timestamp */
  askedAt: string;
  /** Whether the answer has been delivered */
  answered: boolean;
  /** The answer text (filled when replayed) */
  answer: string | null;
  /** When the answer was received */
  answeredAt: string | null;
}

// =============================================================================
// DATABASE (extends the main TourDatabase if needed, or uses a standalone)
// =============================================================================

class QuestionQueueDb extends Dexie {
  questions!: Table<QueuedQuestion, number>;

  constructor() {
    super("musestream-question-queue");

    this.version(1).stores({
      questions: "++id, tourId, stopId, askedAt, answered",
    });
  }
}

let db: QuestionQueueDb | null = null;

function getQueueDb(): QuestionQueueDb {
  if (!db) {
    db = new QuestionQueueDb();
  }
  return db;
}

// =============================================================================
// QUEUE A QUESTION
// =============================================================================

/**
 * Queue a question for later answering.
 * Returns the queued question record.
 */
export async function queueOfflineQuestion(
  tourId: string,
  stopId: string,
  stopTitle: string,
  question: string
): Promise<QueuedQuestion> {
  const qDb = getQueueDb();

  const entry: QueuedQuestion = {
    tourId,
    stopId,
    stopTitle,
    question,
    askedAt: new Date().toISOString(),
    answered: false,
    answer: null,
    answeredAt: null,
  };

  const id = await qDb.questions.add(entry);
  console.log(`[OfflineQ] Queued question #${id}: "${question.slice(0, 50)}..."`);

  return { ...entry, id: id as number };
}

// =============================================================================
// GET PENDING QUESTIONS
// =============================================================================

/**
 * Get all unanswered questions, optionally filtered by tour.
 */
export async function getPendingQuestions(tourId?: string): Promise<QueuedQuestion[]> {
  const qDb = getQueueDb();

  if (tourId) {
    return qDb.questions
      .where("tourId")
      .equals(tourId)
      .filter((q) => !q.answered)
      .sortBy("askedAt");
  }

  return qDb.questions
    .filter((q) => !q.answered)
    .sortBy("askedAt");
}

/**
 * Get the count of pending questions.
 */
export async function getPendingQuestionCount(tourId?: string): Promise<number> {
  const questions = await getPendingQuestions(tourId);
  return questions.length;
}

// =============================================================================
// REPLAY QUEUED QUESTIONS
// =============================================================================

/**
 * Replay all pending questions through the Q&A API.
 * Called when connectivity returns.
 *
 * @param answerFn - Function that sends a question to the Q&A API and returns the answer
 * @returns Number of questions successfully answered
 */
export async function replayQueuedQuestions(
  answerFn: (question: string, tourId: string, stopId: string) => Promise<string>
): Promise<number> {
  const qDb = getQueueDb();
  const pending = await getPendingQuestions();

  let answered = 0;

  for (const q of pending) {
    try {
      const answer = await answerFn(q.question, q.tourId, q.stopId);

      await qDb.questions.update(q.id!, {
        answered: true,
        answer,
        answeredAt: new Date().toISOString(),
      });

      answered++;
      console.log(`[OfflineQ] Answered question #${q.id}: "${q.question.slice(0, 40)}..."`);
    } catch (err) {
      console.warn(`[OfflineQ] Failed to answer question #${q.id}:`, err);
      // Leave in queue for next retry
    }
  }

  return answered;
}

// =============================================================================
// MARK ANSWERED
// =============================================================================

export async function markQuestionAnswered(
  questionId: number,
  answer: string
): Promise<void> {
  const qDb = getQueueDb();
  await qDb.questions.update(questionId, {
    answered: true,
    answer,
    answeredAt: new Date().toISOString(),
  });
}

// =============================================================================
// RECENTLY ANSWERED (for notification)
// =============================================================================

/**
 * Get questions that were answered in the last N minutes.
 * Used to show "Your earlier question has been answered" notifications.
 */
export async function getRecentlyAnswered(
  withinMinutes: number = 5
): Promise<QueuedQuestion[]> {
  const qDb = getQueueDb();
  const cutoff = new Date(Date.now() - withinMinutes * 60 * 1000).toISOString();

  return qDb.questions
    .filter((q) => q.answered && q.answeredAt != null && q.answeredAt > cutoff)
    .toArray();
}

// =============================================================================
// CLEANUP
// =============================================================================

/**
 * Clear all answered questions older than N days.
 */
export async function pruneAnsweredQuestions(days: number = 7): Promise<number> {
  const qDb = getQueueDb();
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

  const old = await qDb.questions
    .where("askedAt")
    .below(cutoff)
    .filter((q) => !!q.answered)
    .toArray();

  const ids = old.map((q) => q.id!).filter(Boolean);
  await qDb.questions.bulkDelete(ids);

  return ids.length;
}

// =============================================================================
// STRUCTURAL Q&A — Offline answers from cached fact sheets
// =============================================================================

export type StructuralQuestionType = "artist" | "date" | "medium" | "dimensions" | "department" | "title";

/**
 * Fact sheet for a stop, used to answer structural questions offline.
 */
export interface StopFactSheet {
  stopId: string;
  title: string;
  artist: string | null;
  date: string | null;
  medium: string | null;
  dimensions: string | null;
  department: string | null;
  description: string;
}

const STRUCTURAL_PATTERNS: Array<{
  type: StructuralQuestionType;
  patterns: RegExp[];
}> = [
  {
    type: "artist",
    patterns: [
      /who (?:made|created|painted|sculpted|designed|built)\b/i,
      /(?:who(?:'s| is| was) the|by which) artist/i,
      /artist\??$/i,
      /who is (?:the artist|this by)/i,
    ],
  },
  {
    type: "date",
    patterns: [
      /when was (?:this|it) (?:made|created|painted|built)/i,
      /what year/i,
      /how old is/i,
      /what (?:date|period|era|century)/i,
    ],
  },
  {
    type: "medium",
    patterns: [
      /what (?:is it|was it) made (?:of|from|with)/i,
      /what (?:material|medium)/i,
      /what kind of paint/i,
    ],
  },
  {
    type: "dimensions",
    patterns: [
      /how (?:big|large|tall|wide|small)/i,
      /what (?:size|dimensions)/i,
    ],
  },
  {
    type: "department",
    patterns: [
      /what (?:department|gallery|section|wing)/i,
      /where (?:in the museum|is it located)/i,
    ],
  },
  {
    type: "title",
    patterns: [
      /what(?:'s| is) (?:this|it) called/i,
      /what(?:'s| is) the (?:name|title)/i,
    ],
  },
];

/**
 * Classify a question as structural (answerable from fact sheets) or interpretive.
 */
export function classifyQuestion(
  question: string,
): { isStructural: boolean; type: StructuralQuestionType | null } {
  for (const { type, patterns } of STRUCTURAL_PATTERNS) {
    for (const pattern of patterns) {
      if (pattern.test(question)) {
        return { isStructural: true, type };
      }
    }
  }
  return { isStructural: false, type: null };
}

/**
 * Answer a structural question from a cached fact sheet.
 * Returns the answer text, or null if the fact sheet doesn't have the data.
 */
export function answerFromFactSheet(
  type: StructuralQuestionType,
  factSheet: StopFactSheet,
): string | null {
  switch (type) {
    case "artist":
      return factSheet.artist
        ? `This is by ${factSheet.artist}.`
        : null;
    case "date":
      return factSheet.date
        ? `This was created ${factSheet.date}.`
        : null;
    case "medium":
      return factSheet.medium
        ? `This is made with ${factSheet.medium}.`
        : null;
    case "dimensions":
      return factSheet.dimensions
        ? `The dimensions are ${factSheet.dimensions}.`
        : null;
    case "department":
      return factSheet.department
        ? `This is in the ${factSheet.department} department.`
        : null;
    case "title":
      return `This is called "${factSheet.title}".`;
    default:
      return null;
  }
}

/**
 * Try to answer a question offline using cached fact sheet data.
 * Returns the answer if possible, or null to queue for later.
 */
export function tryOfflineAnswer(
  question: string,
  factSheet: StopFactSheet | null,
): { answered: boolean; answer: string | null; queued: boolean } {
  if (!factSheet) {
    return { answered: false, answer: null, queued: true };
  }

  const { isStructural, type } = classifyQuestion(question);
  if (!isStructural || !type) {
    return { answered: false, answer: null, queued: true };
  }

  const answer = answerFromFactSheet(type, factSheet);
  if (answer) {
    return { answered: true, answer, queued: false };
  }

  return { answered: false, answer: null, queued: true };
}

/**
 * Group pending questions by stop for efficient replay.
 */
export async function groupPendingQuestionsByStop(
  tourId: string,
): Promise<Map<string, QueuedQuestion[]>> {
  const pending = await getPendingQuestions(tourId);
  const grouped = new Map<string, QueuedQuestion[]>();

  for (const q of pending) {
    const existing = grouped.get(q.stopId) || [];
    existing.push(q);
    grouped.set(q.stopId, existing);
  }

  return grouped;
}

/**
 * Format a "welcome back" answer context for a question answered on reconnect.
 */
export function formatDelayedAnswer(question: QueuedQuestion, answer: string): string {
  return `Earlier you asked about "${question.stopTitle}": "${question.question}"\n\n${answer}`;
}

// =============================================================================
// LOCALIZED MESSAGES
// =============================================================================

const QUEUE_MESSAGES: Record<string, { queued: string; answered: string }> = {
  en: {
    queued: "Your question will be answered when connection returns.",
    answered: "Your earlier question has been answered!",
  },
  es: {
    queued: "Tu pregunta será respondida cuando vuelva la conexión.",
    answered: "¡Tu pregunta anterior ha sido respondida!",
  },
  he: {
    queued: "השאלה שלך תיענה כשהחיבור יחזור.",
    answered: "השאלה הקודמת שלך נענתה!",
  },
  fr: {
    queued: "Votre question recevra une réponse dès le retour de la connexion.",
    answered: "Votre question précédente a reçu une réponse !",
  },
  de: {
    queued: "Ihre Frage wird beantwortet, sobald die Verbindung zurückkehrt.",
    answered: "Ihre frühere Frage wurde beantwortet!",
  },
  zh: {
    queued: "您的问题将在连接恢复后得到解答。",
    answered: "您之前的问题已得到解答！",
  },
  ja: {
    queued: "接続が戻り次第、質問に回答します。",
    answered: "以前の質問に回答がありました！",
  },
  ar: {
    queued: "سيتم الإجابة على سؤالك عند عودة الاتصال.",
    answered: "تم الإجابة على سؤالك السابق!",
  },
};

export function getQueueMessage(
  type: "queued" | "answered",
  language: string = "en"
): string {
  const msgs = QUEUE_MESSAGES[language] || QUEUE_MESSAGES.en;
  return msgs[type];
}

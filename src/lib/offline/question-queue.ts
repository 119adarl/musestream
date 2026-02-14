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

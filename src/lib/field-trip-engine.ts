import type { Language, FullLanguageRecord } from "./i18n/languages";
import { langRecord, getLocalizedTemplate } from "./i18n/languages";
/**
 * =============================================================================
 * FIELD TRIP ENGINE — Classroom mode for school groups
 * =============================================================================
 *
 * Dedicated field trip system for teachers with 20-30 students:
 *
 *   1. TEACHER DASHBOARD — Live view of every student's tour progress
 *   2. CURRICULUM QUIZZES — Questions aligned to Common Core / state standards
 *   3. GROUP CONTROLS     — Pause all students, push announcements
 *   4. REPORT CARDS       — Per-student engagement + quiz answers post-visit
 *   5. CURRICULUM LINKS   — Connect artworks to classroom topics
 *
 * Builds on the existing GroupRoom / WebSocket infrastructure but adds:
 *   - "teacher" role (elevated host with educational controls)
 *   - Per-student engagement tracking
 *   - Quiz delivery and answer collection
 *   - Post-visit report generation
 *
 * =============================================================================
 */

import type { VisitPlanStop } from "@/types/tour";

// =============================================================================
// TYPES — FIELD TRIP SESSION
// =============================================================================

/** A field trip session managed by a teacher */
export interface FieldTripSession {
  /** Unique session ID */
  id: string;
  /** Teacher's participant ID */
  teacherId: string;
  /** Teacher display name */
  teacherName: string;
  /** Museum ID */
  museumId: string;
  /** Museum name */
  museumName: string;
  /** School name */
  schoolName: string;
  /** Grade level */
  grade: GradeLevel;
  /** Subject focus (for curriculum alignment) */
  subject: SubjectArea;
  /** Curriculum topic (e.g., "Civil War", "Renaissance Art") */
  curriculumTopic?: string;
  /** Group room ID (links to existing group infra) */
  roomId: string;
  /** Join code for students */
  joinCode: string;
  /** Session status */
  status: "setup" | "active" | "paused" | "completed";
  /** All enrolled students */
  students: StudentRecord[];
  /** All quiz questions deployed */
  quizzes: QuizQuestion[];
  /** Teacher announcements sent */
  announcements: TeacherAnnouncement[];
  /** Session start time */
  startedAt: string;
  /** Session end time */
  endedAt?: string;
  /** Max students allowed */
  maxStudents: number;
}

export type GradeLevel = "K-2" | "3-5" | "6-8" | "9-12";
export type SubjectArea =
  | "history"
  | "art"
  | "science"
  | "language_arts"
  | "social_studies"
  | "math"
  | "general";

// =============================================================================
// TYPES — STUDENT TRACKING
// =============================================================================

/** A student's record in the field trip */
export interface StudentRecord {
  /** Student's participant ID */
  studentId: string;
  /** Display name */
  displayName: string;
  /** Avatar color */
  avatarColor: string;
  /** Current stop index */
  currentStopIndex: number;
  /** Stops completed */
  stopsCompleted: number[];
  /** Time spent per stop (seconds) */
  timePerStop: Map<number, number> | Record<number, number>;
  /** Quiz answers */
  quizAnswers: QuizAnswer[];
  /** Engagement score (0-100) */
  engagementScore: number;
  /** Whether currently connected */
  connected: boolean;
  /** Last heartbeat */
  lastHeartbeat: string;
  /** Total time on tour (seconds) */
  totalTimeSec: number;
  /** Number of questions asked via Q&A */
  questionsAsked: number;
  /** Stops where student lingered (>2x average dwell) */
  favoriteStops: number[];
}

/** Engagement factors and weights */
export interface EngagementFactors {
  stopsCompletedRatio: number;    // % of stops visited
  quizParticipationRatio: number; // % of quizzes answered
  quizAccuracyRatio: number;      // % of correct answers
  avgDwellTimeSec: number;        // Average time per stop
  questionsAsked: number;         // Q&A participation
}

// =============================================================================
// TYPES — QUIZ SYSTEM
// =============================================================================

/** A curriculum-aligned quiz question */
export interface QuizQuestion {
  /** Unique question ID */
  id: string;
  /** Related stop index */
  stopIndex: number;
  /** Related stop title */
  stopTitle: string;
  /** The question text */
  question: string;
  /** Answer type */
  type: "multiple_choice" | "open_ended" | "true_false";
  /** Options (for multiple choice) */
  options?: string[];
  /** Correct answer index (for MC) or text (for open) */
  correctAnswer?: number | string | boolean;
  /** Curriculum standard alignment */
  standard?: CurriculumStandard;
  /** Difficulty level */
  difficulty: "easy" | "medium" | "hard";
  /** Connection to classroom topic */
  curriculumConnection?: string;
  /** When this question was pushed to students */
  deployedAt?: string;
}

/** Curriculum standard reference */
export interface CurriculumStandard {
  /** Standard framework (e.g., "CCSS", "NGSS", "C3") */
  framework: "CCSS" | "NGSS" | "C3" | "NCAS" | "state";
  /** Standard code (e.g., "CCSS.ELA-LITERACY.RH.6-8.7") */
  code: string;
  /** Human-readable description */
  description: string;
}

/** A student's answer to a quiz question */
export interface QuizAnswer {
  /** Question ID */
  questionId: string;
  /** Student ID */
  studentId: string;
  /** The answer */
  answer: number | string | boolean;
  /** Whether correct (null for open-ended) */
  correct: boolean | null;
  /** Timestamp */
  answeredAt: string;
}

// =============================================================================
// TYPES — TEACHER CONTROLS
// =============================================================================

/** An announcement from the teacher to all students */
export interface TeacherAnnouncement {
  id: string;
  /** Announcement text */
  message: string;
  /** Type */
  type: "info" | "instruction" | "pause" | "resume" | "gather";
  /** Timestamp */
  sentAt: string;
}

/** Teacher's real-time view of a single student */
export interface StudentDashboardView {
  studentId: string;
  displayName: string;
  avatarColor: string;
  currentStopIndex: number;
  currentStopTitle: string;
  connected: boolean;
  engagementScore: number;
  quizzesAnswered: number;
  quizzesCorrect: number;
  totalQuizzes: number;
  /** Status label */
  statusLabel: "on_track" | "ahead" | "behind" | "disconnected" | "idle";
}

/** Complete teacher dashboard snapshot */
export interface TeacherDashboardSnapshot {
  sessionId: string;
  status: FieldTripSession["status"];
  museumName: string;
  schoolName: string;
  grade: GradeLevel;
  subject: SubjectArea;
  curriculumTopic?: string;
  /** All students' current state */
  students: StudentDashboardView[];
  /** Summary stats */
  stats: {
    totalStudents: number;
    connectedStudents: number;
    avgEngagement: number;
    avgQuizScore: number;
    mostPopularStop: { index: number; title: string; count: number } | null;
    furthestStudent: { name: string; stopIndex: number } | null;
    slowestStudent: { name: string; stopIndex: number } | null;
  };
  /** Active alerts */
  alerts: FieldTripAlert[];
  /** Elapsed time in minutes */
  elapsedMin: number;
}

export interface FieldTripAlert {
  id: string;
  severity: "info" | "warning";
  message: string;
  studentId?: string;
  createdAt: string;
}

// =============================================================================
// TYPES — POST-VISIT REPORT
// =============================================================================

/** Per-student report card */
export interface StudentReportCard {
  studentId: string;
  displayName: string;
  schoolName: string;
  museumName: string;
  visitDate: string;
  grade: GradeLevel;
  subject: SubjectArea;
  /** Engagement summary */
  engagement: {
    score: number;
    stopsVisited: number;
    totalStops: number;
    totalTimeMin: number;
    questionsAsked: number;
    favoriteStops: string[];
  };
  /** Quiz performance */
  quizPerformance: {
    totalQuestions: number;
    answered: number;
    correct: number;
    accuracy: number;
    byStandard: Array<{
      standard: CurriculumStandard;
      questions: number;
      correct: number;
    }>;
  };
  /** Curriculum connections encountered */
  curriculumConnections: string[];
  /** Teacher notes (optional, added post-visit) */
  teacherNotes?: string;
}

// =============================================================================
// IN-MEMORY STORE
// =============================================================================

const sessionStore = new Map<string, FieldTripSession>();

// =============================================================================
// 1. SESSION MANAGEMENT
// =============================================================================

let _sessionCounter = 0;

/**
 * Create a new field trip session.
 */
export function createFieldTripSession(params: {
  teacherId: string;
  teacherName: string;
  museumId: string;
  museumName: string;
  schoolName: string;
  grade: GradeLevel;
  subject: SubjectArea;
  curriculumTopic?: string;
  maxStudents?: number;
}): FieldTripSession {
  _sessionCounter++;
  const joinCode = generateFieldTripCode();
  const session: FieldTripSession = {
    id: `ft_${Date.now()}_${_sessionCounter}`,
    teacherId: params.teacherId,
    teacherName: params.teacherName,
    museumId: params.museumId,
    museumName: params.museumName,
    schoolName: params.schoolName,
    grade: params.grade,
    subject: params.subject,
    curriculumTopic: params.curriculumTopic,
    roomId: `FT-${joinCode}`,
    joinCode,
    status: "setup",
    students: [],
    quizzes: [],
    announcements: [],
    startedAt: new Date().toISOString(),
    maxStudents: params.maxStudents || 35,
  };

  sessionStore.set(session.id, session);
  return session;
}

function generateFieldTripCode(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

/**
 * Get a session by ID.
 */
export function getFieldTripSession(sessionId: string): FieldTripSession | null {
  return sessionStore.get(sessionId) || null;
}

/**
 * Find a session by join code.
 */
export function findSessionByJoinCode(joinCode: string): FieldTripSession | null {
  const upper = joinCode.toUpperCase();
  for (const session of sessionStore.values()) {
    if (session.joinCode === upper && session.status !== "completed") return session;
  }
  return null;
}

/**
 * Start the field trip (move from setup to active).
 */
export function startFieldTrip(sessionId: string): boolean {
  const session = sessionStore.get(sessionId);
  if (!session || session.status !== "setup") return false;
  session.status = "active";
  return true;
}

/**
 * Pause all students' tours.
 */
export function pauseAllStudents(sessionId: string, message?: string): boolean {
  const session = sessionStore.get(sessionId);
  if (!session || session.status !== "active") return false;
  session.status = "paused";
  if (message) {
    session.announcements.push({
      id: `ann_${Date.now()}`,
      message,
      type: "pause",
      sentAt: new Date().toISOString(),
    });
  }
  return true;
}

/**
 * Resume all students' tours.
 */
export function resumeAllStudents(sessionId: string): boolean {
  const session = sessionStore.get(sessionId);
  if (!session || session.status !== "paused") return false;
  session.status = "active";
  session.announcements.push({
    id: `ann_${Date.now()}`,
    message: "Tour resumed",
    type: "resume",
    sentAt: new Date().toISOString(),
  });
  return true;
}

/**
 * End the field trip.
 */
export function endFieldTrip(sessionId: string): boolean {
  const session = sessionStore.get(sessionId);
  if (!session) return false;
  session.status = "completed";
  session.endedAt = new Date().toISOString();
  return true;
}

/**
 * Send an announcement to all students.
 */
export function sendAnnouncement(
  sessionId: string,
  message: string,
  type: TeacherAnnouncement["type"] = "info",
): TeacherAnnouncement | null {
  const session = sessionStore.get(sessionId);
  if (!session) return null;
  const ann: TeacherAnnouncement = {
    id: `ann_${Date.now()}_${session.announcements.length}`,
    message,
    type,
    sentAt: new Date().toISOString(),
  };
  session.announcements.push(ann);
  return ann;
}

// =============================================================================
// 2. STUDENT MANAGEMENT
// =============================================================================

/**
 * Enroll a student in the field trip.
 */
export function enrollStudent(
  sessionId: string,
  studentId: string,
  displayName: string,
): boolean {
  const session = sessionStore.get(sessionId);
  if (!session) return false;
  if (session.students.length >= session.maxStudents) return false;
  if (session.students.some(s => s.studentId === studentId)) return false;

  const colors = ["#488B76", "#C17A4A", "#5B8DBE", "#9B6B9E", "#D4A843", "#6B9E8A", "#C46B6B", "#7B8E6B"];
  session.students.push({
    studentId,
    displayName,
    avatarColor: colors[session.students.length % colors.length],
    currentStopIndex: 0,
    stopsCompleted: [],
    timePerStop: {},
    quizAnswers: [],
    engagementScore: 0,
    connected: true,
    lastHeartbeat: new Date().toISOString(),
    totalTimeSec: 0,
    questionsAsked: 0,
    favoriteStops: [],
  });

  return true;
}

/**
 * Update student progress.
 */
export function updateStudentProgress(
  sessionId: string,
  studentId: string,
  update: {
    currentStopIndex?: number;
    stopCompleted?: number;
    dwellTimeSec?: number;
    questionAsked?: boolean;
  },
): boolean {
  const session = sessionStore.get(sessionId);
  if (!session) return false;
  const student = session.students.find(s => s.studentId === studentId);
  if (!student) return false;

  if (update.currentStopIndex !== undefined) {
    student.currentStopIndex = update.currentStopIndex;
  }
  if (update.stopCompleted !== undefined && !student.stopsCompleted.includes(update.stopCompleted)) {
    student.stopsCompleted.push(update.stopCompleted);
  }
  if (update.dwellTimeSec !== undefined && update.currentStopIndex !== undefined) {
    const tps = student.timePerStop as Record<number, number>;
    tps[update.currentStopIndex] = (tps[update.currentStopIndex] || 0) + update.dwellTimeSec;
  }
  if (update.questionAsked) {
    student.questionsAsked++;
  }
  student.lastHeartbeat = new Date().toISOString();

  // Recalculate engagement
  student.engagementScore = calculateEngagement(student, session);

  return true;
}

/**
 * Mark student as disconnected.
 */
export function markStudentDisconnected(sessionId: string, studentId: string): boolean {
  const session = sessionStore.get(sessionId);
  if (!session) return false;
  const student = session.students.find(s => s.studentId === studentId);
  if (!student) return false;
  student.connected = false;
  return true;
}

// =============================================================================
// 3. QUIZ SYSTEM
// =============================================================================

/**
 * Generate curriculum-aligned quiz questions for a stop.
 */
export function generateQuizForStop(
  stop: VisitPlanStop,
  stopIndex: number,
  grade: GradeLevel,
  subject: SubjectArea,
  curriculumTopic?: string,
): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  const narrative = stop.narrative;

  // Base question from the stop's content
  if (narrative?.whyThisStopMatters) {
    questions.push({
      id: `quiz_${stopIndex}_significance`,
      stopIndex,
      stopTitle: stop.title,
      question: buildSignificanceQuestion(stop.title, narrative.whyThisStopMatters, grade),
      type: "multiple_choice",
      options: buildSignificanceOptions(narrative.whyThisStopMatters, grade),
      correctAnswer: 0, // First option is always correct
      standard: inferStandard(subject, grade, "analysis"),
      difficulty: grade === "K-2" || grade === "3-5" ? "easy" : "medium",
      curriculumConnection: curriculumTopic
        ? buildCurriculumConnection(stop.title, curriculumTopic, subject)
        : undefined,
    });
  }

  // Observation question
  if (narrative?.whatToNotice) {
    questions.push({
      id: `quiz_${stopIndex}_observation`,
      stopIndex,
      stopTitle: stop.title,
      question: buildObservationQuestion(stop.title, narrative.whatToNotice, grade),
      type: "open_ended",
      standard: inferStandard(subject, grade, "observation"),
      difficulty: "easy",
    });
  }

  // Critical thinking question for older grades
  if ((grade === "6-8" || grade === "9-12") && narrative?.humanStory) {
    questions.push({
      id: `quiz_${stopIndex}_critical`,
      stopIndex,
      stopTitle: stop.title,
      question: buildCriticalQuestion(stop.title, narrative.humanStory, grade),
      type: "open_ended",
      standard: inferStandard(subject, grade, "critical_thinking"),
      difficulty: "hard",
      curriculumConnection: curriculumTopic
        ? buildCurriculumConnection(stop.title, curriculumTopic, subject)
        : undefined,
    });
  }

  return questions;
}

function buildSignificanceQuestion(title: string, significance: string, grade: GradeLevel): string {
  if (grade === "K-2" || grade === "3-5") {
    return `Why is "${title}" an important piece in this museum?`;
  }
  return `Based on what you've learned, what makes "${title}" historically significant?`;
}

function buildSignificanceOptions(significance: string, grade: GradeLevel): string[] {
  // First option is always the correct paraphrase
  const correct = significance.length > 100 ? significance.slice(0, 97) + "..." : significance;
  const distractors = [
    "It is the largest piece in the museum",
    "It was donated by a famous celebrity",
    "It is the most expensive artwork ever sold",
  ];
  return [correct, ...distractors.slice(0, 3)];
}

function buildObservationQuestion(title: string, whatToNotice: string, grade: GradeLevel): string {
  if (grade === "K-2") {
    return `Look carefully at "${title}". What is one thing you notice that surprises you?`;
  }
  return `Examine "${title}" closely. Describe one specific visual detail and explain why it might be important.`;
}

function buildCriticalQuestion(title: string, humanStory: string, grade: GradeLevel): string {
  return `Consider the human story behind "${title}": ${humanStory.slice(0, 120)}... How does understanding this context change the way you see the artwork?`;
}

function buildCurriculumConnection(title: string, topic: string, subject: SubjectArea): string {
  return `You're studying ${topic} in ${subject === "social_studies" ? "Social Studies" : subject === "language_arts" ? "Language Arts" : subject}. "${title}" connects to this topic because it shows how art reflects the events and ideas of its time.`;
}

function inferStandard(
  subject: SubjectArea,
  grade: GradeLevel,
  skill: "analysis" | "observation" | "critical_thinking",
): CurriculumStandard {
  const gradeRange = grade === "K-2" ? "K-2" : grade === "3-5" ? "3-5" : grade === "6-8" ? "6-8" : "9-12";

  const standards: Record<string, CurriculumStandard> = {
    "history_analysis": {
      framework: "C3",
      code: `D2.His.${gradeRange === "6-8" ? "3" : "1"}.${gradeRange}`,
      description: "Generate questions about individuals and groups who have shaped significant historical changes",
    },
    "history_observation": {
      framework: "C3",
      code: `D2.His.${gradeRange === "6-8" ? "12" : "10"}.${gradeRange}`,
      description: "Use evidence from multiple sources to develop claims about the past",
    },
    "history_critical_thinking": {
      framework: "C3",
      code: `D2.His.14.${gradeRange}`,
      description: "Explain multiple causes and effects of events and developments",
    },
    "art_analysis": {
      framework: "NCAS",
      code: `VA:Re.7.1.${gradeRange}`,
      description: "Perceive and analyze artistic work",
    },
    "art_observation": {
      framework: "NCAS",
      code: `VA:Re.7.2.${gradeRange}`,
      description: "Analyze how art conveys meaning through visual elements",
    },
    "art_critical_thinking": {
      framework: "NCAS",
      code: `VA:Re.9.1.${gradeRange}`,
      description: "Apply criteria to evaluate artwork considering context and purpose",
    },
    "language_arts_analysis": {
      framework: "CCSS",
      code: `CCSS.ELA-LITERACY.RH.${gradeRange}.7`,
      description: "Integrate visual information with other information in print and digital texts",
    },
    "language_arts_observation": {
      framework: "CCSS",
      code: `CCSS.ELA-LITERACY.RH.${gradeRange}.1`,
      description: "Cite specific textual and visual evidence to support analysis",
    },
    "language_arts_critical_thinking": {
      framework: "CCSS",
      code: `CCSS.ELA-LITERACY.RH.${gradeRange}.9`,
      description: "Compare and contrast treatments of the same topic in several sources",
    },
    "default_analysis": {
      framework: "CCSS",
      code: `CCSS.ELA-LITERACY.RI.${gradeRange}.7`,
      description: "Integrate information from visual and textual sources",
    },
    "default_observation": {
      framework: "CCSS",
      code: `CCSS.ELA-LITERACY.RI.${gradeRange}.1`,
      description: "Cite evidence to support analysis of what the text/image says",
    },
    "default_critical_thinking": {
      framework: "CCSS",
      code: `CCSS.ELA-LITERACY.RI.${gradeRange}.8`,
      description: "Delineate and evaluate the argument and specific claims in a text/artwork",
    },
  };

  const key = `${subject === "social_studies" ? "history" : subject === "science" || subject === "math" || subject === "general" ? "default" : subject}_${skill}`;
  return standards[key] || standards[`default_${skill}`];
}

/**
 * Deploy a quiz to all students.
 */
export function deployQuiz(sessionId: string, quiz: QuizQuestion): boolean {
  const session = sessionStore.get(sessionId);
  if (!session) return false;
  quiz.deployedAt = new Date().toISOString();
  session.quizzes.push(quiz);
  return true;
}

/**
 * Submit a student's quiz answer.
 */
export function submitQuizAnswer(
  sessionId: string,
  studentId: string,
  questionId: string,
  answer: number | string | boolean,
): QuizAnswer | null {
  const session = sessionStore.get(sessionId);
  if (!session) return null;
  const student = session.students.find(s => s.studentId === studentId);
  if (!student) return null;
  const question = session.quizzes.find(q => q.id === questionId);
  if (!question) return null;

  // Determine correctness
  let correct: boolean | null = null;
  if (question.type === "multiple_choice" && question.correctAnswer !== undefined) {
    correct = answer === question.correctAnswer;
  } else if (question.type === "true_false" && question.correctAnswer !== undefined) {
    correct = answer === question.correctAnswer;
  }
  // open_ended = null (teacher reviews)

  const qa: QuizAnswer = {
    questionId,
    studentId,
    answer,
    correct,
    answeredAt: new Date().toISOString(),
  };

  student.quizAnswers.push(qa);
  student.engagementScore = calculateEngagement(student, session);

  return qa;
}

// =============================================================================
// 4. ENGAGEMENT CALCULATION
// =============================================================================

/**
 * Calculate a student's engagement score (0-100).
 */
export function calculateEngagement(
  student: StudentRecord,
  session: FieldTripSession,
): number {
  const totalStops = 10; // approximate
  const totalQuizzes = session.quizzes.length;

  // Factor 1: Stops completed (0-30 points)
  const stopsRatio = Math.min(1, student.stopsCompleted.length / Math.max(totalStops, 1));
  const stopsPoints = stopsRatio * 30;

  // Factor 2: Quiz participation (0-30 points)
  const quizParticipation = totalQuizzes > 0
    ? student.quizAnswers.length / totalQuizzes
    : 0;
  const quizParticipationPoints = quizParticipation * 15;

  // Factor 3: Quiz accuracy (0-15 points)
  const gradedAnswers = student.quizAnswers.filter(a => a.correct !== null);
  const correctAnswers = gradedAnswers.filter(a => a.correct === true).length;
  const accuracy = gradedAnswers.length > 0 ? correctAnswers / gradedAnswers.length : 0;
  const accuracyPoints = accuracy * 15;

  // Factor 4: Dwell time (0-20 points) — not too short, not too long
  const tps = student.timePerStop as Record<number, number>;
  const dwellValues = Object.values(tps);
  const avgDwell = dwellValues.length > 0
    ? dwellValues.reduce((s, v) => s + v, 0) / dwellValues.length
    : 0;
  // Ideal dwell: 30-120 seconds. Score drops outside this range.
  const dwellPoints = avgDwell >= 30 && avgDwell <= 120
    ? 20
    : avgDwell > 0
      ? Math.max(0, 20 - Math.abs(avgDwell - 75) / 5)
      : 0;

  // Factor 5: Q&A participation (0-20 points)
  const qaPoints = Math.min(20, student.questionsAsked * 10);

  return Math.round(Math.min(100,
    stopsPoints + quizParticipationPoints + accuracyPoints + dwellPoints + qaPoints,
  ));
}

// =============================================================================
// 5. TEACHER DASHBOARD SNAPSHOT
// =============================================================================

/**
 * Build the teacher's real-time dashboard view.
 */
export function buildTeacherDashboard(
  sessionId: string,
  stopTitles: string[],
): TeacherDashboardSnapshot | null {
  const session = sessionStore.get(sessionId);
  if (!session) return null;

  const students: StudentDashboardView[] = session.students.map(s => {
    const totalQuizzes = session.quizzes.length;
    const answered = s.quizAnswers.length;
    const correct = s.quizAnswers.filter(a => a.correct === true).length;

    // Determine status
    const avgStop = session.students.length > 0
      ? session.students.reduce((sum, st) => sum + st.currentStopIndex, 0) / session.students.length
      : 0;
    let statusLabel: StudentDashboardView["statusLabel"] = "on_track";
    if (!s.connected) statusLabel = "disconnected";
    else if (s.currentStopIndex > avgStop + 1.5) statusLabel = "ahead";
    else if (s.currentStopIndex < avgStop - 1.5) statusLabel = "behind";
    else if (Date.now() - new Date(s.lastHeartbeat).getTime() > 120000) statusLabel = "idle";

    return {
      studentId: s.studentId,
      displayName: s.displayName,
      avatarColor: s.avatarColor,
      currentStopIndex: s.currentStopIndex,
      currentStopTitle: stopTitles[s.currentStopIndex] || `Stop ${s.currentStopIndex + 1}`,
      connected: s.connected,
      engagementScore: s.engagementScore,
      quizzesAnswered: answered,
      quizzesCorrect: correct,
      totalQuizzes,
      statusLabel,
    };
  });

  // Stats
  const connected = students.filter(s => s.connected).length;
  const avgEngagement = students.length > 0
    ? Math.round(students.reduce((sum, s) => sum + s.engagementScore, 0) / students.length)
    : 0;
  const totalQ = session.quizzes.length;
  const avgQuizScore = totalQ > 0 && students.length > 0
    ? Math.round(
        (students.reduce((sum, s) => sum + (s.totalQuizzes > 0 ? s.quizzesCorrect / s.totalQuizzes : 0), 0)
          / students.length) * 100
      )
    : 0;

  // Most popular stop
  const stopCounts = new Map<number, number>();
  for (const s of session.students) {
    for (const idx of s.stopsCompleted) {
      stopCounts.set(idx, (stopCounts.get(idx) || 0) + 1);
    }
  }
  let mostPopularStop: TeacherDashboardSnapshot["stats"]["mostPopularStop"] = null;
  let maxCount = 0;
  for (const [idx, count] of stopCounts) {
    if (count > maxCount) {
      maxCount = count;
      mostPopularStop = { index: idx, title: stopTitles[idx] || `Stop ${idx + 1}`, count };
    }
  }

  // Furthest and slowest
  const sortedByProgress = [...students].sort((a, b) => b.currentStopIndex - a.currentStopIndex);
  const furthest = sortedByProgress.length > 0
    ? { name: sortedByProgress[0].displayName, stopIndex: sortedByProgress[0].currentStopIndex }
    : null;
  const slowest = sortedByProgress.length > 0
    ? { name: sortedByProgress[sortedByProgress.length - 1].displayName, stopIndex: sortedByProgress[sortedByProgress.length - 1].currentStopIndex }
    : null;

  // Alerts
  const alerts: FieldTripAlert[] = [];
  for (const s of students) {
    if (s.statusLabel === "disconnected") {
      alerts.push({
        id: `alert_disc_${s.studentId}`,
        severity: "warning",
        message: `${s.displayName} is disconnected`,
        studentId: s.studentId,
        createdAt: new Date().toISOString(),
      });
    }
    if (s.statusLabel === "behind") {
      alerts.push({
        id: `alert_behind_${s.studentId}`,
        severity: "info",
        message: `${s.displayName} is falling behind (stop ${s.currentStopIndex + 1})`,
        studentId: s.studentId,
        createdAt: new Date().toISOString(),
      });
    }
  }

  const elapsedMin = Math.round((Date.now() - new Date(session.startedAt).getTime()) / 60000);

  return {
    sessionId: session.id,
    status: session.status,
    museumName: session.museumName,
    schoolName: session.schoolName,
    grade: session.grade,
    subject: session.subject,
    curriculumTopic: session.curriculumTopic,
    students,
    stats: {
      totalStudents: students.length,
      connectedStudents: connected,
      avgEngagement,
      avgQuizScore,
      mostPopularStop,
      furthestStudent: furthest,
      slowestStudent: slowest,
    },
    alerts,
    elapsedMin,
  };
}

// =============================================================================
// 6. POST-VISIT REPORT CARD
// =============================================================================

/**
 * Generate a post-visit report card for a student.
 */
export function generateStudentReportCard(
  sessionId: string,
  studentId: string,
  stopTitles: string[],
): StudentReportCard | null {
  const session = sessionStore.get(sessionId);
  if (!session) return null;
  const student = session.students.find(s => s.studentId === studentId);
  if (!student) return null;

  // Quiz performance by standard
  const byStandard = new Map<string, { standard: CurriculumStandard; questions: number; correct: number }>();
  for (const answer of student.quizAnswers) {
    const question = session.quizzes.find(q => q.id === answer.questionId);
    if (!question?.standard) continue;
    const key = question.standard.code;
    const entry = byStandard.get(key) || { standard: question.standard, questions: 0, correct: 0 };
    entry.questions++;
    if (answer.correct === true) entry.correct++;
    byStandard.set(key, entry);
  }

  const gradedAnswers = student.quizAnswers.filter(a => a.correct !== null);
  const correctCount = gradedAnswers.filter(a => a.correct === true).length;

  // Curriculum connections
  const connections = session.quizzes
    .filter(q => q.curriculumConnection && student.stopsCompleted.includes(q.stopIndex))
    .map(q => q.curriculumConnection!)
    .filter((v, i, a) => a.indexOf(v) === i); // dedupe

  // Favorite stops (visited + high dwell)
  const tps = student.timePerStop as Record<number, number>;
  const dwellValues = Object.values(tps);
  const avgDwell = dwellValues.length > 0
    ? dwellValues.reduce((s, v) => s + v, 0) / dwellValues.length
    : 30;
  const favoriteStopNames = student.stopsCompleted
    .filter(idx => (tps[idx] || 0) > avgDwell * 1.5)
    .map(idx => stopTitles[idx] || `Stop ${idx + 1}`);

  return {
    studentId,
    displayName: student.displayName,
    schoolName: session.schoolName,
    museumName: session.museumName,
    visitDate: session.startedAt,
    grade: session.grade,
    subject: session.subject,
    engagement: {
      score: student.engagementScore,
      stopsVisited: student.stopsCompleted.length,
      totalStops: stopTitles.length,
      totalTimeMin: Math.round(student.totalTimeSec / 60),
      questionsAsked: student.questionsAsked,
      favoriteStops: favoriteStopNames,
    },
    quizPerformance: {
      totalQuestions: session.quizzes.length,
      answered: student.quizAnswers.length,
      correct: correctCount,
      accuracy: gradedAnswers.length > 0 ? Math.round((correctCount / gradedAnswers.length) * 100) : 0,
      byStandard: Array.from(byStandard.values()),
    },
    curriculumConnections: connections,
  };
}

// =============================================================================
// 7. NARRATION LAYER — Field-trip-specific narration helpers
// =============================================================================
// These functions are consumed by the tour-scriptwriter when
// socialMode === "field_trip". They transform standard narration into
// classroom-appropriate content with learning objectives, recaps,
// attention signals, engagement hooks, and teacher-facing metadata.
// =============================================================================


// ── ATTENTION SIGNALS ────────────────────────────────────────────────────────
// The "3-2-1 eyes on me" equivalent — spoken before each stop to cut through
// 25-student chaos. Short, firm but not authoritarian, age-appropriate.

export const ATTENTION_SIGNALS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Alright everyone — eyes up here. This one's good.",
    "Okay, phones down for a second. Trust me on this one.",
    "Hey — three seconds. Give me your eyes. Ready?",
    "Gather in. I need everyone close for this.",
    "Quick — before I start. Is everyone here? Good.",
    "Ears open. This is the one your teacher will ask about later.",
    "Pause your conversations. Thirty seconds. That's all I need.",
    "Eyes on this. Not on your phone. Not on your friend. This.",
  ],
  es: [
    "Atención todos — miren aquí arriba. Esta es buena.",
    "Bien, celulares abajo un segundo. Confíen en mí.",
    "Tres segundos. Denme su atención. ¿Listos?",
    "Acérquense. Necesito que todos estén cerca para esta.",
    "Rápido — antes de empezar. ¿Están todos? Bien.",
    "Oídos abiertos. Esta es la que su profesor va a preguntar después.",
    "Pausa en las conversaciones. Treinta segundos. Es todo lo que necesito.",
    "Ojos aquí. No en el teléfono. No en su amigo. Aquí.",
  ],
  he: [
    "רגע כולם — עיניים למעלה. הזו שווה.",
    "אוקיי, טלפונים למטה לשנייה. תסמכו עליי.",
    "שלוש שניות. תנו לי את תשומת הלב שלכם. מוכנים?",
    "התכנסו. אני צריך שכולם יהיו קרובים לזו.",
    "מהר — לפני שאני מתחיל. כולם פה? טוב.",
    "אוזניים פתוחות. על הזו המורה שלכם ישאל אחר כך.",
    "הפסקה בשיחות. שלושים שניות. זה כל מה שאני צריך.",
    "עיניים על זה. לא על הטלפון. לא על החבר. על זה.",
  ],
});

export function selectAttentionSignal(language: Language, stopIndex: number): string {
  const pool = ATTENTION_SIGNALS[language] || ATTENTION_SIGNALS.en;
  return pool[stopIndex % pool.length];
}

// ── LEARNING OBJECTIVE GENERATION ────────────────────────────────────────────
// For each stop, generates a single clear learning objective that a teacher
// can understand and a student can recall. Format: "By the end of this stop,
// students should be able to [verb] [object]."

export interface StopLearningObjective {
  /** The objective text (plain language) */
  objective: string;
  /** Bloom's taxonomy level */
  bloomLevel: "remember" | "understand" | "apply" | "analyze";
  /** One-sentence spoken version for the guide */
  spokenIntro: string;
  /** The "one thing to remember" — single takeaway sentence */
  oneThingToRemember: string;
}

export function generateLearningObjective(
  stopTitle: string,
  significance: string | undefined,
  humanStory: string | undefined,
  grade: GradeLevel,
  subject: SubjectArea,
  language: Language,
): StopLearningObjective {
  const isYoung = grade === "K-2" || grade === "3-5";
  const bloom: StopLearningObjective["bloomLevel"] = isYoung ? "remember" : "understand";

  // Build the one-thing-to-remember from significance or human story
  const source = significance || humanStory || `This piece tells a story about the time it was made.`;
  const sentences = source.split(/[.!?]\s+/).filter(s => s.trim().length > 5);
  const coreSentence = sentences.length > 0 ? sentences[0].replace(/[.!?]$/, "").trim() : source.slice(0, 80);

  // Spoken intro: why this stop matters, in one sentence
  const spokenIntros: FullLanguageRecord<string[]> = langRecord({
    en: [
      `Here's what I want you to take away from this one:`,
      `If you remember one thing from this stop, make it this:`,
      `The key idea here:`,
      `Here's why this matters:`,
      `Pay attention to this part — it's the important bit:`,
    ],
    es: [
      `Esto es lo que quiero que se lleven de esta parada:`,
      `Si recuerdan una cosa de aquí, que sea esto:`,
      `La idea clave aquí:`,
    ],
    he: [
      `הנה מה שאני רוצה שתיקחו מהתחנה הזו:`,
      `אם אתם זוכרים דבר אחד מכאן, שזה יהיה:`,
      `הרעיון המרכזי כאן:`,
    ],
  });
  const pool = spokenIntros[language] || spokenIntros.en;

  return {
    objective: `Students can ${bloom === "remember" ? "describe" : "explain"} why "${stopTitle}" is significant: ${coreSentence}.`,
    bloomLevel: bloom,
    spokenIntro: pool[Math.floor(Math.random() * pool.length)],
    oneThingToRemember: coreSentence.length > 100
      ? coreSentence.slice(0, 97) + "..."
      : coreSentence + ".",
  };
}

// ── STOP RECAP (STUDENT-TUNED) ──────────────────────────────────────────────
// After each stop's narration, a short "so what we just learned" recap.
// Shorter and punchier than the relaxed-mode recap.

export const STUDENT_RECAP_BRIDGES: FullLanguageRecord<string[]> = langRecord({
  en: [
    "So — the key thing here:",
    "Quick summary:",
    "The one thing to remember:",
    "If your teacher asks — here's the answer:",
    "Bottom line:",
    "What you just learned:",
    "To sum that up in one sentence:",
  ],
  es: [
    "Entonces — lo clave aquí:",
    "Resumen rápido:",
    "Lo que hay que recordar:",
    "Si su profesor pregunta — aquí está la respuesta:",
    "En resumen:",
  ],
  he: [
    "אז — הדבר המרכזי כאן:",
    "סיכום מהיר:",
    "הדבר האחד לזכור:",
    "אם המורה שואל — הנה התשובה:",
    "בשורה התחתונה:",
  ],
});

export function generateStudentRecap(
  oneThingToRemember: string,
  language: Language,
  stopIndex: number,
): string {
  const bridges = STUDENT_RECAP_BRIDGES[language] || STUDENT_RECAP_BRIDGES.en;
  const bridge = bridges[stopIndex % bridges.length];
  return `${bridge} ${oneThingToRemember}`;
}

// ── RUNNING LEARNING SUMMARY ────────────────────────────────────────────────
// Every 3 stops, remind students what they've learned so far.

export function generateLearningSummary(
  previousTakeaways: string[],
  language: Language,
): string {
  if (previousTakeaways.length === 0) return "";

  const intros: FullLanguageRecord<string[]> = langRecord({
    en: [
      "Quick check — here's what we've covered so far:",
      "Let me see if you've been paying attention. So far we learned:",
      "Before we move on — here's our scoreboard of ideas so far:",
    ],
    es: [
      "Revisión rápida — esto es lo que hemos cubierto:",
      "Veamos si han prestado atención. Hasta ahora aprendimos:",
    ],
    he: [
      "בדיקה מהירה — הנה מה שכיסינו עד עכשיו:",
      "בואו נראה אם שמתם לב. עד עכשיו למדנו:",
    ],
  });
  const pool = intros[language] || intros.en;
  const intro = pool[previousTakeaways.length % pool.length];

  const items = previousTakeaways
    .map((t, i) => `${i + 1}. ${t}`)
    .join(" ");

  return `${intro} ${items}`;
}

// ── ENGAGEMENT HOOKS (STUDENT-TUNED) ────────────────────────────────────────
// Interactive prompts designed for 8th graders, not adults.
// Fast, competitive, low-barrier.

export const STUDENT_ENGAGEMENT_HOOKS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Raise your hand if you can spot what's wrong with this picture. Seriously — there's something off.",
    "Quick game — first person to find a hidden detail gets bragging rights.",
    "I bet no one in this group can guess what this is made of. Go ahead. Shout it out.",
    "Here's a challenge: describe this to someone who can't see it. In five words or less. Go.",
    "Pop quiz — but a fun one. What do you think this thing cost when it was made? Anyone?",
    "Who thinks they could make this? Be honest. Raise your hand. Now let me tell you why you probably can't.",
    "One of you is going to remember this stop more than any other. I can already tell who. Keep listening.",
    "This one's divisive. Half of you will think it's cool. Half will think it's weird. Both are right.",
    "Thirty-second challenge. Find the oldest-looking thing in your line of sight. Now find the newest. Compare.",
    "Question for the group: if this could talk, what would it say? First answer wins.",
  ],
  es: [
    "Levanten la mano si pueden ver qué tiene de raro esta imagen. En serio — hay algo.",
    "Juego rápido — primero en encontrar un detalle oculto gana.",
    "Apuesto que nadie adivina de qué está hecho esto. Griten sus respuestas.",
    "Desafío: describan esto en cinco palabras o menos. Ya.",
    "Cuestionario pop — pero divertido. ¿Cuánto creen que costó esto cuando se hizo?",
    "¿Quién cree que podría hacer esto? Levanten la mano. Ahora les digo por qué probablemente no.",
  ],
  he: [
    "מי יכול לזהות מה לא בסדר בתמונה הזו? ברצינות — יש משהו.",
    "משחק מהיר — ראשון שמוצא פרט נסתר מנצח.",
    "בטוח שאף אחד לא מנחש ממה זה עשוי. קדימה. תצעקו.",
    "אתגר: תתארו את זה למישהו שלא רואה. בחמש מילים או פחות. יאללה.",
    "חידון פתע — אבל כיפי. כמה לדעתכם זה עלה כשזה נוצר?",
    "מי חושב שהוא יכול לעשות את זה? תהיו כנים. עכשיו אני אגיד לכם למה כנראה שלא.",
  ],
});

export function selectStudentEngagementHook(language: Language, stopIndex: number): string {
  const pool = STUDENT_ENGAGEMENT_HOOKS[language] || STUDENT_ENGAGEMENT_HOOKS.en;
  return pool[stopIndex % pool.length];
}

// ── WANDERER RECOVERY ────────────────────────────────────────────────────────
// Classroom-appropriate regrouping — firmer than adult group regroup cues.

export const WANDERER_RECOVERY: FullLanguageRecord<string[]> = langRecord({
  en: [
    "If you wandered off — come back. We need everyone for this one.",
    "I see some explorers. Good instinct. But come back — this is the good part.",
    "The ones in the back — you're missing it. Come closer.",
    "Quick regroup. I need all of you within earshot.",
    "If you're in the gift shop already — too early. Come back.",
  ],
  es: [
    "Si se fueron a explorar — regresen. Los necesitamos para esta.",
    "Veo algunos exploradores. Buen instinto. Pero vuelvan — esta es la parte buena.",
    "Los de atrás — se lo están perdiendo. Acérquense.",
  ],
  he: [
    "אם שוטטתם — תחזרו. צריכים את כולם לזו.",
    "אני רואה כמה חוקרים. אינסטינקט טוב. אבל תחזרו — זה החלק הטוב.",
    "אלה מאחור — אתם מפספסים. תתקרבו.",
  ],
});

export function selectWandererRecovery(language: Language, stopIndex: number): string {
  const pool = WANDERER_RECOVERY[language] || WANDERER_RECOVERY.en;
  return pool[stopIndex % pool.length];
}

// ── PRACTICAL QUESTION DEFLECTORS ────────────────────────────────────────────
// Quick, warm deflections for "When's lunch?" / "Where's the bathroom?" type
// questions that don't need full Q&A processing.

export const PRACTICAL_DEFLECTORS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Good question — but ask your teacher about that one. I'm here for the art.",
    "That's a logistics question. Your teacher's got you. Back to the good stuff —",
    "Fair question. Teacher's department. Now, look at this —",
  ],
  es: [
    "Buena pregunta — pero pregunten a su profesor. Yo estoy para el arte.",
    "Eso es logística. Su profesor los ayuda. Volvamos a lo bueno —",
  ],
  he: [
    "שאלה טובה — אבל תשאלו את המורה. אני כאן בשביל האמנות.",
    "זו שאלה לוגיסטית. המורה יעזור. חזרה לדברים הטובים —",
  ],
});

// ── FIELD TRIP OPENING ──────────────────────────────────────────────────────

export function buildFieldTripWelcome(
  museumName: string,
  totalStops: number,
  durationMinutes: number,
  studentCount: number,
  grade: GradeLevel,
  language: Language,
): { spokenText: string } {
  const isYoung = grade === "K-2" || grade === "3-5";

  const templates: FullLanguageRecord<string> = langRecord({
    en: isYoung
      ? `Hey everyone! Welcome to ${museumName}. I'm your guide today, and I've picked ${totalStops} really cool things to show you. It'll take about ${durationMinutes} minutes. Here are the rules: when I'm talking, I need everyone listening. When I stop, you can ask questions. If you see something cool, point — don't shout. And the most important rule: have fun. Let's go!`
      : `Alright — ${studentCount} of you, one of me, and about ${durationMinutes} minutes in ${museumName}. Here's the deal. I've picked ${totalStops} stops. Some are famous, some are weird, some are going to surprise you. I'll keep each one short — but I need you to actually listen. When I finish talking, you can ask anything. No dumb questions. Seriously. One rule: phones down when I'm talking. Deal? Good. Let's move.`,
    es: `Bien — ${studentCount} de ustedes, uno de mí, y unos ${durationMinutes} minutos en ${museumName}. Elegí ${totalStops} paradas. Algunas famosas, otras raras, otras que los van a sorprender. Las mantendré cortas — pero necesito que escuchen. Cuando termine, pregunten lo que quieran. Una regla: celulares abajo cuando hablo. ¿Trato? Vamos.`,
    he: `אוקיי — ${studentCount} מכם, אחד שלי, ובערך ${durationMinutes} דקות ב${museumName}. הנה העסקה. בחרתי ${totalStops} תחנות. חלקן מפורסמות, חלקן מוזרות, חלקן הולכות להפתיע אתכם. אני אשמור על כל אחת קצרה — אבל אני צריך שתקשיבו. כשאני מסיים, תשאלו מה שרוצים. כלל אחד: טלפונים למטה כשאני מדבר. עסקה? יאללה.`,
  });

  return { spokenText: templates[language] || templates.en };
}

// ── FIELD TRIP CLOSING ──────────────────────────────────────────────────────

export function buildFieldTripClosing(
  stopTitles: string[],
  takeaways: string[],
  museumName: string,
  grade: GradeLevel,
  language: Language,
): { spokenText: string } {
  const isYoung = grade === "K-2" || grade === "3-5";
  const mentioned = stopTitles.slice(0, 3);
  const topTakeaways = takeaways.slice(0, 3);

  const templates: FullLanguageRecord<string> = langRecord({
    en: isYoung
      ? `That's the last one! We saw ${stopTitles.length} things today — from ${mentioned[0] || "our first stop"}${mentioned[1] ? ` to ${mentioned[1]}` : ""}${mentioned[2] ? ` and ${mentioned[2]}` : ""}. ${topTakeaways.length > 0 ? `Remember: ${topTakeaways[0]}` : ""} If anyone asks what you did today, tell them you went on a museum adventure. Thank you for being awesome listeners. Now go tell your teacher your favorite part.`
      : `That was ${stopTitles.length} stops. Quick recap of what you actually learned: ${topTakeaways.map((t, i) => `${i + 1}. ${t}`).join(" ")} If your teacher asks you about this trip — you've got answers. ${museumName} has a lot more if you ever come back on your own. Thanks for giving me your attention. That's harder than it sounds with ${stopTitles.length} stops and ${mentioned.length > 0 ? `pieces like ${mentioned[0]}` : "all this art"}. Well done.`,
    es: `Fueron ${stopTitles.length} paradas. Resumen rápido: ${topTakeaways.map((t, i) => `${i + 1}. ${t}`).join(" ")} Si su profesor pregunta — tienen respuestas. ${museumName} tiene mucho más si vuelven. Gracias por su atención. Bien hecho.`,
    he: `אלה היו ${stopTitles.length} תחנות. סיכום מהיר של מה שלמדתם: ${topTakeaways.map((t, i) => `${i + 1}. ${t}`).join(" ")} אם המורה שואל — יש לכם תשובות. ל${museumName} יש הרבה יותר אם תחזרו. תודה על תשומת הלב. כל הכבוד.`,
  });

  return { spokenText: templates[language] || templates.en };
}

// ── FIELD TRIP TRANSITIONS ──────────────────────────────────────────────────
// Firmer than adult group transitions. Include headcount / regroup.

export const FIELD_TRIP_TRANSITIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "Moving on. Everyone with me? Count off if you have to. Let's go.",
    "Next stop. Stay together. We've got about a two-minute walk.",
    "Follow me. And if you're still staring at the last one — good. But keep walking.",
    "This way. I need everyone together before I start the next one.",
    "Quick walk. Use this time to talk about what you just saw. Or don't. Your call.",
    "Next room. If you need water or a bathroom, now's the time. Otherwise, stay with the group.",
    "Almost there. The next one's different from everything we've seen. Keep an open mind.",
  ],
  es: [
    "Seguimos. ¿Todos conmigo? Vamos.",
    "Próxima parada. Quédense juntos. Son dos minutos de caminata.",
    "Síganme. Si todavía miran la anterior — bien. Pero sigan caminando.",
    "Por aquí. Necesito a todos juntos antes de empezar la próxima.",
  ],
  he: [
    "ממשיכים. כולם איתי? יאללה.",
    "תחנה הבאה. תישארו ביחד. יש לנו בערך שתי דקות הליכה.",
    "לכו אחריי. ואם אתם עדיין בוהים בקודמת — טוב. אבל תמשיכו ללכת.",
    "לכאן. אני צריך את כולם ביחד לפני שאני מתחיל את הבאה.",
  ],
});

export function selectFieldTripTransition(language: Language, stopIndex: number): string {
  const pool = FIELD_TRIP_TRANSITIONS[language] || FIELD_TRIP_TRANSITIONS.en;
  return pool[stopIndex % pool.length];
}

// ── VOLUME / CLARITY SSML HELPERS ───────────────────────────────────────────
// In a noisy classroom environment, narration needs to be clearer and louder.

export const FIELD_TRIP_SSML_RATE = "96%";
export const FIELD_TRIP_SSML_VOLUME = "+3dB";

// =============================================================================
// RESET (for testing)
// =============================================================================

export function _resetFieldTripStore(): void {
  sessionStore.clear();
  _sessionCounter = 0;
}

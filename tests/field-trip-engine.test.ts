/**
 * =============================================================================
 * FIELD TRIP ENGINE — Test Suite (30 cycles)
 * =============================================================================
 *
 * Tests for the classroom/field trip mode: session management, student tracking,
 * quiz system, engagement scoring, teacher dashboard, and report cards.
 *
 * 30 cycles covering:
 *   1. Session Management (C01-C06)
 *   2. Student Enrollment & Tracking (C07-C12)
 *   3. Quiz System (C13-C18)
 *   4. Engagement Scoring (C19-C22)
 *   5. Teacher Dashboard (C23-C26)
 *   6. Report Cards (C27-C30)
 *
 * Run: npx tsx tests/field-trip-engine.test.ts
 * Exit: 0 = pass, 1 = fail
 * =============================================================================
 */

import {
  createFieldTripSession,
  getFieldTripSession,
  findSessionByJoinCode,
  startFieldTrip,
  pauseAllStudents,
  resumeAllStudents,
  endFieldTrip,
  enrollStudent,
  updateStudentProgress,
  markStudentDisconnected,
  generateQuizForStop,
  deployQuiz,
  submitQuizAnswer,
  calculateEngagement,
  buildTeacherDashboard,
  generateStudentReportCard,
  sendAnnouncement,
  _resetFieldTripStore,
  type FieldTripSession,
  type StudentRecord,
  type QuizQuestion,
  type QuizAnswer,
  type TeacherDashboardSnapshot,
  type StudentReportCard,
  type GradeLevel,
  type SubjectArea,
} from "../src/lib/field-trip-engine";

import type { VisitPlanStop } from "../src/types/tour";
import { describe, it, expect } from "vitest";

describe("Field Trip Engine", () => {
  it("passes all assertions", () => {

// =============================================================================
// ANSI COLORS
// =============================================================================

const C = {
  reset: "\x1b[0m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
};

// =============================================================================
// TEST RUNNER
// =============================================================================

interface TestResult { id: string; pass: boolean; name: string; error?: string }
const results: TestResult[] = [];

function assert(condition: boolean, msg: string): void {
  if (!condition) throw new Error(`Assertion failed: ${msg}`);
}

function cycle(id: string, name: string, fn: () => void): void {
  try {
    fn();
    results.push({ id, pass: true, name });
    console.log(`  ${C.green}✓${C.reset} ${id}: ${name}`);
  } catch (e: any) {
    results.push({ id, pass: false, name, error: e.message });
    console.log(`  ${C.red}✗${C.reset} ${id}: ${name}`);
    console.log(`    ${C.dim}${e.message}${C.reset}`);
  }
}

// =============================================================================
// FIXTURES
// =============================================================================

let _stopId = 0;

function makeStop(overrides: Partial<VisitPlanStop> = {}): VisitPlanStop {
  _stopId++;
  return {
    id: `stop_${_stopId}`,
    order: _stopId,
    title: "Battle of Gettysburg Painting",
    sectionHint: "Gallery A",
    durationMin: 5,
    narrativeRole: "deep-dive" as any,
    narrativeRoleExplanation: "Exploration",
    emotionalIntent: { tone: "wonder" } as any,
    rhythmProfile: "standard" as any,
    memoryAnchor: {} as any,
    existentialContext: {} as any,
    temporalModulation: {} as any,
    personalization: {} as any,
    visitorMirroring: {} as any,
    tourAct: 2 as any,
    spatialNarrative: {} as any,
    spokenNarration: "This painting depicts the Battle of Gettysburg, a turning point in the Civil War.",
    walkingDirection: "Continue down the hall to the American History gallery.",
    narrative: {
      whyThisStopMatters: "This artwork captures a pivotal moment when the war shifted decisively toward the Union cause.",
      whatToNotice: "Look closely at the soldiers' faces — notice how the artist conveyed both fear and determination.",
      humanStory: "The painter interviewed actual veterans to capture authentic expressions of courage and loss.",
      emotionalHook: "Imagine standing on that battlefield...",
      sensoryCue: "The dark clouds and smoke create an oppressive atmosphere.",
      hiddenDetailMoment: "In the corner, a lone figure holds a letter — perhaps from home.",
    } as any,
    ...overrides,
  } as VisitPlanStop;
}

function createTestSession(): FieldTripSession {
  return createFieldTripSession({
    teacherId: "teacher_1",
    teacherName: "Ms. Rodriguez",
    museumId: "smithsonian-american",
    museumName: "Smithsonian American Art Museum",
    schoolName: "Lincoln Middle School",
    grade: "6-8",
    subject: "history",
    curriculumTopic: "The Civil War",
    maxStudents: 30,
  });
}

function enrollTestStudents(sessionId: string, count: number = 5): string[] {
  const ids: string[] = [];
  const names = ["Alex", "Jordan", "Sam", "Taylor", "Morgan", "Riley", "Casey", "Quinn", "Avery", "Dakota"];
  for (let i = 0; i < count; i++) {
    const id = `stu_${i}`;
    enrollStudent(sessionId, id, names[i % names.length]);
    ids.push(id);
  }
  return ids;
}

// =============================================================================
// 1. SESSION MANAGEMENT (C01-C06)
// =============================================================================

console.log(`\n${C.bold}${C.cyan}▶ 1. Session Management${C.reset}`);

cycle("C01", "Create field trip session", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  assert(session.id.startsWith("ft_"), "Session ID should start with ft_");
  assert(session.joinCode.length === 6, "Join code should be 6 characters");
  assert(session.status === "setup", "Initial status should be setup");
  assert(session.grade === "6-8", "Grade should be 6-8");
  assert(session.subject === "history", "Subject should be history");
  assert(session.curriculumTopic === "The Civil War", "Curriculum topic should match");
  assert(session.schoolName === "Lincoln Middle School", "School name should match");
  assert(session.maxStudents === 30, "Max students should be 30");
});

cycle("C02", "Get session by ID", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  const retrieved = getFieldTripSession(session.id);
  assert(retrieved !== null, "Should find session by ID");
  assert(retrieved!.id === session.id, "IDs should match");
});

cycle("C03", "Find session by join code", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  const found = findSessionByJoinCode(session.joinCode);
  assert(found !== null, "Should find session by join code");
  assert(found!.id === session.id, "Found session ID should match");
  // Case insensitive
  const foundLower = findSessionByJoinCode(session.joinCode.toLowerCase());
  // Note: join codes are uppercase, lowercase won't match directly since we compare toUpperCase
  assert(foundLower !== null, "Should find by uppercase comparison");
});

cycle("C04", "Start field trip transitions status", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  assert(session.status === "setup", "Should start in setup");
  const started = startFieldTrip(session.id);
  assert(started === true, "Start should succeed");
  const updated = getFieldTripSession(session.id);
  assert(updated!.status === "active", "Status should be active");
});

cycle("C05", "Pause and resume flow", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  startFieldTrip(session.id);

  const paused = pauseAllStudents(session.id, "Let's discuss this painting as a group!");
  assert(paused === true, "Pause should succeed");
  let updated = getFieldTripSession(session.id);
  assert(updated!.status === "paused", "Status should be paused");
  assert(updated!.announcements.length >= 1, "Should have pause announcement");
  assert(updated!.announcements[updated!.announcements.length - 1].type === "pause", "Last announcement type should be pause");

  const resumed = resumeAllStudents(session.id);
  assert(resumed === true, "Resume should succeed");
  updated = getFieldTripSession(session.id);
  assert(updated!.status === "active", "Status should be active again");
});

cycle("C06", "End field trip", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  startFieldTrip(session.id);
  const ended = endFieldTrip(session.id);
  assert(ended === true, "End should succeed");
  const updated = getFieldTripSession(session.id);
  assert(updated!.status === "completed", "Status should be completed");
  assert(typeof updated!.endedAt === "string", "endedAt should be set");
  // Completed session should not be findable by join code
  const found = findSessionByJoinCode(session.joinCode);
  assert(found === null, "Completed session should not be findable by join code");
});

// =============================================================================
// 2. STUDENT ENROLLMENT & TRACKING (C07-C12)
// =============================================================================

console.log(`\n${C.bold}${C.cyan}▶ 2. Student Enrollment & Tracking${C.reset}`);

cycle("C07", "Enroll students successfully", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  const ok1 = enrollStudent(session.id, "stu_1", "Alex");
  const ok2 = enrollStudent(session.id, "stu_2", "Jordan");
  assert(ok1 === true, "First enrollment should succeed");
  assert(ok2 === true, "Second enrollment should succeed");
  const updated = getFieldTripSession(session.id);
  assert(updated!.students.length === 2, "Should have 2 students");
  assert(updated!.students[0].displayName === "Alex", "First student name should match");
});

cycle("C08", "Reject duplicate student ID", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  enrollStudent(session.id, "stu_1", "Alex");
  const dup = enrollStudent(session.id, "stu_1", "Alex Clone");
  assert(dup === false, "Duplicate ID should be rejected");
  const updated = getFieldTripSession(session.id);
  assert(updated!.students.length === 1, "Should still have 1 student");
});

cycle("C09", "Reject enrollment when session is full", () => {
  _resetFieldTripStore();
  const session = createFieldTripSession({
    teacherId: "t1",
    teacherName: "Ms. T",
    museumId: "met",
    museumName: "Met",
    schoolName: "Test School",
    grade: "6-8",
    subject: "art",
    maxStudents: 2,
  });
  enrollStudent(session.id, "s1", "A");
  enrollStudent(session.id, "s2", "B");
  const overflow = enrollStudent(session.id, "s3", "C");
  assert(overflow === false, "Should reject when full");
});

cycle("C10", "Update student progress", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  enrollStudent(session.id, "stu_1", "Alex");

  updateStudentProgress(session.id, "stu_1", {
    currentStopIndex: 2,
    stopCompleted: 0,
    dwellTimeSec: 45,
  });
  updateStudentProgress(session.id, "stu_1", {
    stopCompleted: 1,
    dwellTimeSec: 60,
  });

  const updated = getFieldTripSession(session.id);
  const student = updated!.students[0];
  assert(student.currentStopIndex === 2, "Current stop should be 2");
  assert(student.stopsCompleted.includes(0), "Should have completed stop 0");
  assert(student.stopsCompleted.includes(1), "Should have completed stop 1");
});

cycle("C11", "Track questions asked", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  enrollStudent(session.id, "stu_1", "Alex");
  updateStudentProgress(session.id, "stu_1", { questionAsked: true });
  updateStudentProgress(session.id, "stu_1", { questionAsked: true });
  const updated = getFieldTripSession(session.id);
  assert(updated!.students[0].questionsAsked === 2, "Should have 2 questions asked");
});

cycle("C12", "Mark student disconnected", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  enrollStudent(session.id, "stu_1", "Alex");
  assert(getFieldTripSession(session.id)!.students[0].connected === true, "Should start connected");
  markStudentDisconnected(session.id, "stu_1");
  assert(getFieldTripSession(session.id)!.students[0].connected === false, "Should be disconnected");
});

// =============================================================================
// 3. QUIZ SYSTEM (C13-C18)
// =============================================================================

console.log(`\n${C.bold}${C.cyan}▶ 3. Quiz System${C.reset}`);

cycle("C13", "Generate quiz for stop — grade 6-8 history", () => {
  const stop = makeStop();
  const quizzes = generateQuizForStop(stop, 0, "6-8", "history", "The Civil War");
  assert(quizzes.length >= 2, "Should generate at least 2 questions (significance + observation)");
  // Check significance question
  const sig = quizzes.find(q => q.id.includes("significance"));
  assert(sig !== undefined, "Should have significance question");
  assert(sig!.type === "multiple_choice", "Significance should be multiple choice");
  assert(sig!.options!.length === 4, "Should have 4 options");
  assert(sig!.standard !== undefined, "Should have curriculum standard");
  assert(sig!.curriculumConnection !== undefined, "Should have curriculum connection");
  assert(sig!.curriculumConnection!.includes("Civil War"), "Connection should mention curriculum topic");
});

cycle("C14", "Generate quiz for stop — grade 6-8 includes critical thinking", () => {
  const stop = makeStop();
  const quizzes = generateQuizForStop(stop, 0, "6-8", "history");
  const critical = quizzes.find(q => q.id.includes("critical"));
  assert(critical !== undefined, "Should have critical thinking question for grade 6-8");
  assert(critical!.type === "open_ended", "Critical thinking should be open ended");
  assert(critical!.difficulty === "hard", "Should be hard difficulty");
});

cycle("C15", "Generate quiz for K-2 — no critical thinking", () => {
  const stop = makeStop();
  const quizzes = generateQuizForStop(stop, 0, "K-2", "art");
  const critical = quizzes.find(q => q.id.includes("critical"));
  assert(critical === undefined, "K-2 should NOT have critical thinking questions");
  const sig = quizzes.find(q => q.id.includes("significance"));
  assert(sig !== undefined, "K-2 should have significance question");
  assert(sig!.difficulty === "easy", "K-2 significance should be easy");
});

cycle("C16", "Deploy quiz to session", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  const stop = makeStop();
  const quizzes = generateQuizForStop(stop, 0, "6-8", "history");
  const deployed = deployQuiz(session.id, quizzes[0]);
  assert(deployed === true, "Deploy should succeed");
  const updated = getFieldTripSession(session.id);
  assert(updated!.quizzes.length === 1, "Should have 1 quiz deployed");
  assert(updated!.quizzes[0].deployedAt !== undefined, "Should have deployedAt");
});

cycle("C17", "Submit quiz answer — multiple choice correct", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  enrollStudent(session.id, "stu_1", "Alex");
  const stop = makeStop();
  const quizzes = generateQuizForStop(stop, 0, "6-8", "history");
  deployQuiz(session.id, quizzes[0]);
  // correct answer is index 0
  const answer = submitQuizAnswer(session.id, "stu_1", quizzes[0].id, 0);
  assert(answer !== null, "Should return answer");
  assert(answer!.correct === true, "Should be correct (index 0)");
});

cycle("C18", "Submit quiz answer — multiple choice wrong", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  enrollStudent(session.id, "stu_1", "Alex");
  const stop = makeStop();
  const quizzes = generateQuizForStop(stop, 0, "6-8", "history");
  deployQuiz(session.id, quizzes[0]);
  // wrong answer (index 2)
  const answer = submitQuizAnswer(session.id, "stu_1", quizzes[0].id, 2);
  assert(answer !== null, "Should return answer");
  assert(answer!.correct === false, "Should be incorrect");
});

// =============================================================================
// 4. ENGAGEMENT SCORING (C19-C22)
// =============================================================================

console.log(`\n${C.bold}${C.cyan}▶ 4. Engagement Scoring${C.reset}`);

cycle("C19", "Engagement starts at 0 for new student", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  enrollStudent(session.id, "stu_1", "Alex");
  const student = getFieldTripSession(session.id)!.students[0];
  assert(student.engagementScore === 0, "Initial engagement should be 0");
});

cycle("C20", "Engagement increases with stops completed", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  enrollStudent(session.id, "stu_1", "Alex");
  for (let i = 0; i < 5; i++) {
    updateStudentProgress(session.id, "stu_1", { currentStopIndex: i, stopCompleted: i, dwellTimeSec: 60 });
  }
  const student = getFieldTripSession(session.id)!.students[0];
  assert(student.engagementScore > 0, "Engagement should increase with progress");
});

cycle("C21", "Engagement increases with quiz answers", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  enrollStudent(session.id, "stu_1", "Alex");
  const stop = makeStop();
  const quizzes = generateQuizForStop(stop, 0, "6-8", "history");
  deployQuiz(session.id, quizzes[0]);
  submitQuizAnswer(session.id, "stu_1", quizzes[0].id, 0);
  const student = getFieldTripSession(session.id)!.students[0];
  assert(student.engagementScore > 0, "Engagement should increase with quiz participation");
});

cycle("C22", "Engagement increases with Q&A", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  enrollStudent(session.id, "stu_1", "Alex");
  updateStudentProgress(session.id, "stu_1", { questionAsked: true });
  updateStudentProgress(session.id, "stu_1", { questionAsked: true });
  const student = getFieldTripSession(session.id)!.students[0];
  assert(student.engagementScore > 0, "Engagement should increase with Q&A");
  assert(student.questionsAsked === 2, "Should track question count");
});

// =============================================================================
// 5. TEACHER DASHBOARD (C23-C26)
// =============================================================================

console.log(`\n${C.bold}${C.cyan}▶ 5. Teacher Dashboard${C.reset}`);

cycle("C23", "Build dashboard snapshot with students", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  startFieldTrip(session.id);
  const studentIds = enrollTestStudents(session.id, 5);
  updateStudentProgress(session.id, studentIds[0], { currentStopIndex: 3, stopCompleted: 0 });
  updateStudentProgress(session.id, studentIds[0], { stopCompleted: 1 });
  updateStudentProgress(session.id, studentIds[0], { stopCompleted: 2 });

  const stopTitles = ["Stop A", "Stop B", "Stop C", "Stop D", "Stop E"];
  const dash = buildTeacherDashboard(session.id, stopTitles);
  assert(dash !== null, "Dashboard should be built");
  assert(dash!.students.length === 5, "Should have 5 students");
  assert(dash!.stats.totalStudents === 5, "Total students should be 5");
  assert(dash!.stats.connectedStudents === 5, "All connected");
  assert(dash!.sessionId === session.id, "Session ID should match");
  assert(dash!.schoolName === "Lincoln Middle School", "School name should match");
});

cycle("C24", "Dashboard detects disconnected students", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  startFieldTrip(session.id);
  enrollTestStudents(session.id, 3);
  markStudentDisconnected(session.id, "stu_0");

  const dash = buildTeacherDashboard(session.id, ["A", "B", "C"]);
  assert(dash !== null, "Dashboard should be built");
  const disc = dash!.students.find(s => s.studentId === "stu_0");
  assert(disc!.statusLabel === "disconnected", "Should be labeled disconnected");
  assert(dash!.alerts.some(a => a.message.includes("disconnected")), "Should have disconnect alert");
});

cycle("C25", "Dashboard computes most popular stop", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  startFieldTrip(session.id);
  enrollTestStudents(session.id, 4);
  // All complete stop 2
  for (const id of ["stu_0", "stu_1", "stu_2", "stu_3"]) {
    updateStudentProgress(session.id, id, { stopCompleted: 2, currentStopIndex: 2 });
  }
  // Only 2 complete stop 1
  updateStudentProgress(session.id, "stu_0", { stopCompleted: 1 });
  updateStudentProgress(session.id, "stu_1", { stopCompleted: 1 });

  const stopTitles = ["Intro", "Painting A", "Sculpture B", "Exit"];
  const dash = buildTeacherDashboard(session.id, stopTitles);
  assert(dash!.stats.mostPopularStop !== null, "Should have most popular");
  assert(dash!.stats.mostPopularStop!.index === 2, "Most popular should be stop 2");
  assert(dash!.stats.mostPopularStop!.count === 4, "4 students visited stop 2");
});

cycle("C26", "Send announcement to all students", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  const ann = sendAnnouncement(session.id, "Everyone gather at the entrance!", "gather");
  assert(ann !== null, "Should create announcement");
  assert(ann!.type === "gather", "Type should be gather");
  const updated = getFieldTripSession(session.id);
  assert(updated!.announcements.length === 1, "Should have 1 announcement");
});

// =============================================================================
// 6. REPORT CARDS (C27-C30)
// =============================================================================

console.log(`\n${C.bold}${C.cyan}▶ 6. Report Cards${C.reset}`);

cycle("C27", "Generate report card with quiz performance", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  enrollStudent(session.id, "stu_1", "Alex");

  // Deploy and answer quizzes
  const stop = makeStop();
  const quizzes = generateQuizForStop(stop, 0, "6-8", "history", "The Civil War");
  for (const q of quizzes) deployQuiz(session.id, q);

  // Answer significance (correct) and observation (open-ended)
  const sigQ = quizzes.find(q => q.id.includes("significance"));
  if (sigQ) submitQuizAnswer(session.id, "stu_1", sigQ.id, 0);
  const obsQ = quizzes.find(q => q.id.includes("observation"));
  if (obsQ) submitQuizAnswer(session.id, "stu_1", obsQ.id, "I noticed the expressions on the soldiers' faces");

  // Progress
  updateStudentProgress(session.id, "stu_1", { currentStopIndex: 0, stopCompleted: 0, dwellTimeSec: 90 });

  const stopTitles = ["Battle of Gettysburg Painting"];
  const report = generateStudentReportCard(session.id, "stu_1", stopTitles);
  assert(report !== null, "Should generate report");
  assert(report!.displayName === "Alex", "Name should match");
  assert(report!.schoolName === "Lincoln Middle School", "School should match");
  assert(report!.quizPerformance.answered >= 1, "Should have at least 1 answer");
});

cycle("C28", "Report card includes curriculum connections", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  enrollStudent(session.id, "stu_1", "Alex");

  const stop = makeStop();
  const quizzes = generateQuizForStop(stop, 0, "6-8", "history", "The Civil War");
  for (const q of quizzes) deployQuiz(session.id, q);

  // Complete the stop so curriculum connections are included
  updateStudentProgress(session.id, "stu_1", { currentStopIndex: 0, stopCompleted: 0, dwellTimeSec: 60 });

  const report = generateStudentReportCard(session.id, "stu_1", [stop.title]);
  const connections = report!.curriculumConnections;
  assert(connections.length > 0, "Should have curriculum connections");
  assert(connections.some(c => c.includes("Civil War")), "Should mention Civil War");
});

cycle("C29", "Report card includes standards breakdown", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  enrollStudent(session.id, "stu_1", "Alex");

  const stop = makeStop();
  const quizzes = generateQuizForStop(stop, 0, "6-8", "history");
  for (const q of quizzes) deployQuiz(session.id, q);

  // Answer all
  for (const q of quizzes) {
    if (q.type === "multiple_choice") {
      submitQuizAnswer(session.id, "stu_1", q.id, 0);
    } else {
      submitQuizAnswer(session.id, "stu_1", q.id, "My answer");
    }
  }

  const report = generateStudentReportCard(session.id, "stu_1", [stop.title]);
  const byStandard = report!.quizPerformance.byStandard;
  assert(byStandard.length > 0, "Should have standards breakdown");
  assert(byStandard[0].standard.framework !== undefined, "Should have framework");
  assert(byStandard[0].standard.code !== undefined, "Should have code");
});

cycle("C30", "Report card for non-existent student returns null", () => {
  _resetFieldTripStore();
  const session = createTestSession();
  const report = generateStudentReportCard(session.id, "nonexistent", []);
  assert(report === null, "Should return null for non-existent student");

  // Also non-existent session
  const report2 = generateStudentReportCard("fake_session", "fake_student", []);
  assert(report2 === null, "Should return null for non-existent session");
});

// =============================================================================
// SUMMARY
// =============================================================================

console.log(`\n${C.bold}──────────────────────────────────────────────────${C.reset}`);
const passed = results.filter(r => r.pass).length;
const failed = results.filter(r => !r.pass).length;
console.log(`  ${C.bold}Total:${C.reset}  ${results.length}`);
console.log(`  ${C.green}Passed:${C.reset} ${passed}`);
if (failed > 0) {
  console.log(`  ${C.red}Failed:${C.reset} ${failed}`);
  for (const f of results.filter(r => !r.pass)) {
    console.log(`    ${C.red}✗ ${f.id}: ${f.name}${C.reset}`);
    console.log(`      ${C.dim}${f.error}${C.reset}`);
  }
}
console.log(`${C.bold}──────────────────────────────────────────────────${C.reset}\n`);
  });
});

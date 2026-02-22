/**
 * =============================================================================
 * /api/fieldtrip — Field trip / classroom mode API
 * =============================================================================
 *
 * GET  /api/fieldtrip?sessionId=xxx                  → Teacher dashboard snapshot
 * GET  /api/fieldtrip?sessionId=xxx&report=studentId  → Student report card
 * POST /api/fieldtrip                                 → Actions (see below)
 *
 * POST actions:
 *   - "create"       → Create field trip session
 *   - "start"        → Start the field trip
 *   - "pause"        → Pause all students
 *   - "resume"       → Resume all students
 *   - "end"          → End the field trip
 *   - "enroll"       → Add student to session
 *   - "progress"     → Update student progress
 *   - "deploy_quiz"  → Push quiz question to students
 *   - "answer_quiz"  → Student answers quiz question
 *   - "announce"     → Teacher sends announcement
 *   - "generate_quiz"→ Generate quiz for a stop
 * =============================================================================
 */

import { NextRequest, NextResponse } from "next/server";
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
  buildTeacherDashboard,
  generateStudentReportCard,
  sendAnnouncement,
} from "@/lib/field-trip-engine";

// =============================================================================
// GET — Teacher dashboard or student report
// =============================================================================

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("sessionId");
  const joinCode = searchParams.get("joinCode");
  const reportStudentId = searchParams.get("report");

  // Find by join code
  if (joinCode) {
    const session = findSessionByJoinCode(joinCode);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }
    return NextResponse.json({
      sessionId: session.id,
      museumName: session.museumName,
      schoolName: session.schoolName,
      teacherName: session.teacherName,
      status: session.status,
      studentCount: session.students.length,
    });
  }

  if (!sessionId) {
    return NextResponse.json({ error: "sessionId or joinCode is required" }, { status: 400 });
  }

  // Validate format
  if (sessionId.length > 100 || /[<>"']/.test(sessionId)) {
    return NextResponse.json({ error: "Invalid sessionId format" }, { status: 400 });
  }

  // Student report card
  if (reportStudentId) {
    const session = getFieldTripSession(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }
    // Derive stop titles from quizzes
    const stopTitles = session.quizzes.map(q => q.stopTitle);
    const report = generateStudentReportCard(sessionId, reportStudentId, stopTitles);
    if (!report) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }
    return NextResponse.json(report);
  }

  // Teacher dashboard
  const session = getFieldTripSession(sessionId);
  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const stopTitles = session.quizzes.map(q => q.stopTitle);
  const dashboard = buildTeacherDashboard(sessionId, stopTitles);
  if (!dashboard) {
    return NextResponse.json({ error: "Failed to build dashboard" }, { status: 500 });
  }

  return NextResponse.json(dashboard, {
    headers: {
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "X-Poll-Interval-Ms": "5000",
    },
  });
}

// =============================================================================
// POST — All actions
// =============================================================================

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const action = body.action as string;
  if (!action) {
    return NextResponse.json({ error: "action is required" }, { status: 400 });
  }

  switch (action) {
    case "create": {
      const { teacherId, teacherName, museumId, museumName, schoolName, grade, subject, curriculumTopic, maxStudents } = body as Record<string, string>;
      if (!teacherId || !teacherName || !museumId || !museumName || !schoolName || !grade || !subject) {
        return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
      }
      const session = createFieldTripSession({
        teacherId,
        teacherName,
        museumId,
        museumName,
        schoolName,
        grade: grade as "K-2" | "3-5" | "6-8" | "9-12",
        subject: subject as "history" | "art" | "science" | "language_arts" | "social_studies" | "math" | "general",
        curriculumTopic,
        maxStudents: maxStudents ? Number(maxStudents) : undefined,
      });
      return NextResponse.json(session, { status: 201 });
    }

    case "start": {
      const { sessionId } = body as { sessionId: string };
      if (!sessionId) return NextResponse.json({ error: "sessionId required" }, { status: 400 });
      const ok = startFieldTrip(sessionId);
      if (!ok) return NextResponse.json({ error: "Cannot start session" }, { status: 400 });
      return NextResponse.json({ success: true });
    }

    case "pause": {
      const { sessionId, message } = body as { sessionId: string; message?: string };
      if (!sessionId) return NextResponse.json({ error: "sessionId required" }, { status: 400 });
      const ok = pauseAllStudents(sessionId, message);
      if (!ok) return NextResponse.json({ error: "Cannot pause session" }, { status: 400 });
      return NextResponse.json({ success: true, message: message || "Tour paused" });
    }

    case "resume": {
      const { sessionId } = body as { sessionId: string };
      if (!sessionId) return NextResponse.json({ error: "sessionId required" }, { status: 400 });
      const ok = resumeAllStudents(sessionId);
      if (!ok) return NextResponse.json({ error: "Cannot resume session" }, { status: 400 });
      return NextResponse.json({ success: true });
    }

    case "end": {
      const { sessionId } = body as { sessionId: string };
      if (!sessionId) return NextResponse.json({ error: "sessionId required" }, { status: 400 });
      const ok = endFieldTrip(sessionId);
      if (!ok) return NextResponse.json({ error: "Cannot end session" }, { status: 400 });
      return NextResponse.json({ success: true });
    }

    case "enroll": {
      const { sessionId, studentId, displayName } = body as { sessionId: string; studentId: string; displayName: string };
      if (!sessionId || !studentId || !displayName) {
        return NextResponse.json({ error: "sessionId, studentId, displayName required" }, { status: 400 });
      }
      const ok = enrollStudent(sessionId, studentId, displayName);
      if (!ok) return NextResponse.json({ error: "Cannot enroll student (session full or ID duplicate)" }, { status: 400 });
      return NextResponse.json({ success: true });
    }

    case "progress": {
      const { sessionId, studentId, currentStopIndex, stopCompleted, dwellTimeSec, questionAsked } = body as {
        sessionId: string;
        studentId: string;
        currentStopIndex?: number;
        stopCompleted?: number;
        dwellTimeSec?: number;
        questionAsked?: boolean;
      };
      if (!sessionId || !studentId) {
        return NextResponse.json({ error: "sessionId and studentId required" }, { status: 400 });
      }
      const ok = updateStudentProgress(sessionId, studentId, {
        currentStopIndex,
        stopCompleted,
        dwellTimeSec,
        questionAsked,
      });
      if (!ok) return NextResponse.json({ error: "Cannot update progress" }, { status: 400 });
      return NextResponse.json({ success: true });
    }

    case "deploy_quiz": {
      const { sessionId, quiz } = body as { sessionId: string; quiz: unknown };
      if (!sessionId || !quiz) {
        return NextResponse.json({ error: "sessionId and quiz required" }, { status: 400 });
      }
      const ok = deployQuiz(sessionId, quiz as Parameters<typeof deployQuiz>[1]);
      if (!ok) return NextResponse.json({ error: "Cannot deploy quiz" }, { status: 400 });
      return NextResponse.json({ success: true });
    }

    case "answer_quiz": {
      const { sessionId, studentId, questionId, answer } = body as {
        sessionId: string;
        studentId: string;
        questionId: string;
        answer: number | string | boolean;
      };
      if (!sessionId || !studentId || !questionId || answer === undefined) {
        return NextResponse.json({ error: "sessionId, studentId, questionId, answer required" }, { status: 400 });
      }
      const qa = submitQuizAnswer(sessionId, studentId, questionId, answer);
      if (!qa) return NextResponse.json({ error: "Cannot submit answer" }, { status: 400 });
      return NextResponse.json(qa);
    }

    case "announce": {
      const { sessionId, message, type } = body as { sessionId: string; message: string; type?: string };
      if (!sessionId || !message) {
        return NextResponse.json({ error: "sessionId and message required" }, { status: 400 });
      }
      const ann = sendAnnouncement(sessionId, message, type as "info" | "instruction" | "pause" | "resume" | "gather" | undefined);
      if (!ann) return NextResponse.json({ error: "Cannot send announcement" }, { status: 400 });
      return NextResponse.json(ann);
    }

    default:
      return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  }
}

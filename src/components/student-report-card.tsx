"use client";

/**
 * =============================================================================
 * STUDENT REPORT CARD — Post-visit per-student report for teachers
 * =============================================================================
 *
 * Sections:
 *   1. VISIT SUMMARY    — Museum, date, time, engagement score
 *   2. TOUR PROGRESS    — Stops visited, favorite stops, walking path
 *   3. QUIZ PERFORMANCE — By question, by standard, accuracy breakdown
 *   4. CURRICULUM LINKS — Connections to classroom topics
 *   5. ENGAGEMENT SCORE — Breakdown of how the score was calculated
 *
 * Printable layout (teachers can print or export as PDF).
 * =============================================================================
 */

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Award,
  BookOpen,
  CheckCircle,
  XCircle,
  MinusCircle,
  Clock,
  MessageSquare,
  Star,
  TrendingUp,
  FileText,
  Printer,
  Heart,
  Layers,
} from "lucide-react";
import type { StudentReportCard as ReportCardType } from "@/lib/field-trip-engine";

// =============================================================================
// PROPS
// =============================================================================

export interface StudentReportCardProps {
  /** Session ID to fetch report from */
  sessionId: string;
  /** Student ID */
  studentId: string;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function StudentReportCardView({ sessionId, studentId }: StudentReportCardProps) {
  const [report, setReport] = useState<ReportCardType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchReport() {
      try {
        const res = await fetch(`/api/fieldtrip?sessionId=${sessionId}&report=${studentId}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setReport(data);
      } catch {
        setError("Failed to load student report");
      } finally {
        setLoading(false);
      }
    }
    fetchReport();
  }, [sessionId, studentId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-sage-600 border-t-transparent" />
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="p-6 bg-red-50 rounded-xl border border-red-200 text-red-800">
        {error || "Report not found"}
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 print:space-y-4">
      {/* Print button */}
      <div className="flex justify-end print:hidden">
        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 px-4 py-2 text-sm bg-stone-100 text-stone-700 rounded-lg hover:bg-stone-200 transition-colors"
        >
          <Printer className="w-4 h-4" /> Print Report
        </button>
      </div>

      {/* Header Card */}
      <ReportHeader report={report} />

      {/* Engagement Score */}
      <EngagementSection report={report} />

      {/* Tour Progress */}
      <ProgressSection report={report} />

      {/* Quiz Performance */}
      <QuizSection report={report} />

      {/* Curriculum Connections */}
      {report.curriculumConnections.length > 0 && (
        <CurriculumSection connections={report.curriculumConnections} />
      )}

      {/* Standards Breakdown */}
      {report.quizPerformance.byStandard.length > 0 && (
        <StandardsSection standards={report.quizPerformance.byStandard} />
      )}
    </div>
  );
}

// =============================================================================
// REPORT HEADER
// =============================================================================

function ReportHeader({ report }: { report: ReportCardType }) {
  const visitDate = new Date(report.visitDate).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="bg-white rounded-xl border border-stone-200 p-6 print:border-0 print:shadow-none">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-stone-400 font-medium tracking-wider uppercase mb-1">
            Field Trip Report Card
          </p>
          <h1 className="text-2xl font-bold text-stone-900">{report.displayName}</h1>
          <p className="text-sm text-stone-500 mt-1">
            {report.schoolName} &middot; Grade {report.grade} &middot; {report.subject}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm font-medium text-stone-700">{report.museumName}</p>
          <p className="text-xs text-stone-400">{visitDate}</p>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// ENGAGEMENT SCORE
// =============================================================================

function EngagementSection({ report }: { report: ReportCardType }) {
  const score = report.engagement.score;
  const level = score >= 80 ? "Excellent" : score >= 60 ? "Good" : score >= 40 ? "Fair" : "Needs improvement";
  const color = score >= 80 ? "text-green-600" : score >= 60 ? "text-sage-600" : score >= 40 ? "text-amber-600" : "text-red-600";
  const bgColor = score >= 80 ? "bg-green-500" : score >= 60 ? "bg-sage-500" : score >= 40 ? "bg-amber-500" : "bg-red-500";

  return (
    <div className="bg-white rounded-xl border border-stone-200 p-6 print:border-0">
      <h2 className="text-base font-semibold text-stone-900 flex items-center gap-2 mb-4">
        <TrendingUp className="w-5 h-5 text-sage-600" />
        Engagement Score
      </h2>

      <div className="flex items-center gap-6">
        {/* Score circle */}
        <div className="relative w-24 h-24 flex-shrink-0">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="42" fill="none" stroke="#e7e5e4" strokeWidth="8" />
            <circle
              cx="50" cy="50" r="42"
              fill="none"
              stroke={score >= 80 ? "#22c55e" : score >= 60 ? "#488B76" : score >= 40 ? "#eab308" : "#ef4444"}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={`${(score / 100) * 264} 264`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-2xl font-bold ${color}`}>{score}</span>
            <span className="text-[10px] text-stone-400">/ 100</span>
          </div>
        </div>

        <div className="flex-1">
          <p className={`text-lg font-semibold ${color}`}>{level}</p>
          <div className="mt-2 grid grid-cols-2 gap-2 text-sm">
            <div className="flex items-center gap-1.5 text-stone-600">
              <Layers className="w-3.5 h-3.5" />
              {report.engagement.stopsVisited}/{report.engagement.totalStops} stops
            </div>
            <div className="flex items-center gap-1.5 text-stone-600">
              <Clock className="w-3.5 h-3.5" />
              {report.engagement.totalTimeMin} min total
            </div>
            <div className="flex items-center gap-1.5 text-stone-600">
              <MessageSquare className="w-3.5 h-3.5" />
              {report.engagement.questionsAsked} questions asked
            </div>
            <div className="flex items-center gap-1.5 text-stone-600">
              <Heart className="w-3.5 h-3.5" />
              {report.engagement.favoriteStops.length} favorite stops
            </div>
          </div>
        </div>
      </div>

      {/* Favorite stops */}
      {report.engagement.favoriteStops.length > 0 && (
        <div className="mt-4 pt-3 border-t border-stone-100">
          <p className="text-xs text-stone-500 mb-1.5">Favorite stops (longest dwell time)</p>
          <div className="flex flex-wrap gap-2">
            {report.engagement.favoriteStops.map((stop, i) => (
              <span key={i} className="text-xs px-2.5 py-1 bg-sage-50 text-sage-700 rounded-full">
                <Star className="w-3 h-3 inline mr-1" />{stop}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// =============================================================================
// PROGRESS SECTION
// =============================================================================

function ProgressSection({ report }: { report: ReportCardType }) {
  const completion = report.engagement.totalStops > 0
    ? Math.round((report.engagement.stopsVisited / report.engagement.totalStops) * 100)
    : 0;

  return (
    <div className="bg-white rounded-xl border border-stone-200 p-6 print:border-0">
      <h2 className="text-base font-semibold text-stone-900 flex items-center gap-2 mb-4">
        <Layers className="w-5 h-5 text-blue-600" />
        Tour Progress
      </h2>

      <div className="mb-3">
        <div className="flex items-center justify-between text-sm mb-1">
          <span className="text-stone-500">Tour completion</span>
          <span className="font-medium text-stone-700">{completion}%</span>
        </div>
        <div className="h-3 bg-stone-100 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${completion}%` }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="h-full rounded-full bg-blue-500"
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 text-center text-sm">
        <div>
          <p className="text-2xl font-bold text-stone-900">{report.engagement.stopsVisited}</p>
          <p className="text-xs text-stone-500">Stops visited</p>
        </div>
        <div>
          <p className="text-2xl font-bold text-stone-900">{report.engagement.totalStops}</p>
          <p className="text-xs text-stone-500">Total stops</p>
        </div>
        <div>
          <p className="text-2xl font-bold text-stone-900">{report.engagement.totalTimeMin}</p>
          <p className="text-xs text-stone-500">Minutes</p>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// QUIZ SECTION
// =============================================================================

function QuizSection({ report }: { report: ReportCardType }) {
  const { quizPerformance: qp } = report;

  return (
    <div className="bg-white rounded-xl border border-stone-200 p-6 print:border-0">
      <h2 className="text-base font-semibold text-stone-900 flex items-center gap-2 mb-4">
        <Award className="w-5 h-5 text-amber-600" />
        Quiz Performance
      </h2>

      <div className="grid grid-cols-4 gap-4 text-center mb-4">
        <div>
          <p className="text-2xl font-bold text-stone-900">{qp.totalQuestions}</p>
          <p className="text-xs text-stone-500">Questions</p>
        </div>
        <div>
          <p className="text-2xl font-bold text-stone-900">{qp.answered}</p>
          <p className="text-xs text-stone-500">Answered</p>
        </div>
        <div>
          <p className="text-2xl font-bold text-green-600">{qp.correct}</p>
          <p className="text-xs text-stone-500">Correct</p>
        </div>
        <div>
          <p className={`text-2xl font-bold ${qp.accuracy >= 70 ? "text-green-600" : qp.accuracy >= 40 ? "text-amber-600" : "text-red-600"}`}>
            {qp.accuracy}%
          </p>
          <p className="text-xs text-stone-500">Accuracy</p>
        </div>
      </div>

      {/* Accuracy bar */}
      <div className="h-2 bg-stone-100 rounded-full overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${qp.accuracy}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className={`h-full rounded-full ${qp.accuracy >= 70 ? "bg-green-500" : qp.accuracy >= 40 ? "bg-amber-500" : "bg-red-500"}`}
        />
      </div>

      {qp.totalQuestions === 0 && (
        <p className="text-sm text-stone-400 text-center mt-3">No quizzes were deployed during this trip.</p>
      )}
    </div>
  );
}

// =============================================================================
// CURRICULUM CONNECTIONS
// =============================================================================

function CurriculumSection({ connections }: { connections: string[] }) {
  return (
    <div className="bg-white rounded-xl border border-stone-200 p-6 print:border-0">
      <h2 className="text-base font-semibold text-stone-900 flex items-center gap-2 mb-4">
        <BookOpen className="w-5 h-5 text-sage-600" />
        Curriculum Connections
      </h2>
      <div className="space-y-2">
        {connections.map((connection, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.1 }}
            className="flex items-start gap-3 p-3 bg-sage-50 rounded-lg text-sm text-sage-800"
          >
            <CheckCircle className="w-4 h-4 mt-0.5 text-sage-600 flex-shrink-0" />
            <span>{connection}</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

// =============================================================================
// STANDARDS BREAKDOWN
// =============================================================================

function StandardsSection({ standards }: { standards: ReportCardType["quizPerformance"]["byStandard"] }) {
  return (
    <div className="bg-white rounded-xl border border-stone-200 p-6 print:border-0">
      <h2 className="text-base font-semibold text-stone-900 flex items-center gap-2 mb-4">
        <FileText className="w-5 h-5 text-blue-600" />
        Standards Alignment
      </h2>
      <div className="space-y-3">
        {standards.map((entry, i) => {
          const pct = entry.questions > 0 ? Math.round((entry.correct / entry.questions) * 100) : 0;
          return (
            <div key={i} className="border border-stone-100 rounded-lg p-3">
              <div className="flex items-center justify-between mb-1">
                <div>
                  <span className="text-xs font-mono text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">
                    {entry.standard.code}
                  </span>
                  <span className="text-xs text-stone-400 ml-2">{entry.standard.framework}</span>
                </div>
                <span className={`text-sm font-semibold ${pct >= 70 ? "text-green-600" : pct >= 40 ? "text-amber-600" : "text-red-600"}`}>
                  {entry.correct}/{entry.questions}
                </span>
              </div>
              <p className="text-xs text-stone-500 mt-1">{entry.standard.description}</p>
              <div className="h-1.5 bg-stone-100 rounded-full overflow-hidden mt-2">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${pct >= 70 ? "bg-green-500" : pct >= 40 ? "bg-amber-500" : "bg-red-500"}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

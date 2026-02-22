"use client";

/**
 * =============================================================================
 * TEACHER DASHBOARD — Real-time field trip management for classroom tours
 * =============================================================================
 *
 * Five panels:
 *   1. CLASS OVERVIEW  — Summary stats, elapsed time, session controls
 *   2. STUDENT GRID    — Live view of every student's progress & status
 *   3. QUIZ PANEL      — Deploy quizzes, view answer stats
 *   4. ANNOUNCEMENTS   — Push messages to all students
 *   5. ALERTS          — Students disconnected, falling behind, etc.
 *
 * Auto-polls /api/fieldtrip every 5 seconds.
 * =============================================================================
 */

import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users,
  Wifi,
  WifiOff,
  AlertTriangle,
  Info,
  CheckCircle,
  Pause,
  Play,
  Square,
  Send,
  BookOpen,
  Award,
  Clock,
  TrendingUp,
  ChevronDown,
  ChevronUp,
  RadioTower,
  UserCheck,
  UserX,
  Megaphone,
  FileText,
} from "lucide-react";
import type {
  TeacherDashboardSnapshot,
  StudentDashboardView,
  FieldTripAlert,
} from "@/lib/field-trip-engine";

// =============================================================================
// PROPS
// =============================================================================

export interface TeacherDashboardProps {
  sessionId: string;
  museumName?: string;
  pollIntervalMs?: number;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function TeacherDashboard({
  sessionId,
  museumName,
  pollIntervalMs = 5000,
}: TeacherDashboardProps) {
  const [snapshot, setSnapshot] = useState<TeacherDashboardSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await fetch(`/api/fieldtrip?sessionId=${sessionId}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setSnapshot(data);
      setError(null);
      setLastRefresh(new Date());
    } catch (err) {
      setError("Failed to fetch dashboard data");
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    fetchDashboard();
    if (pollIntervalMs > 0) {
      const interval = setInterval(fetchDashboard, pollIntervalMs);
      return () => clearInterval(interval);
    }
  }, [fetchDashboard, pollIntervalMs]);

  if (loading && !snapshot) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-sage-600 border-t-transparent" />
        <span className="ml-3 text-stone-600">Loading teacher dashboard...</span>
      </div>
    );
  }

  if (error && !snapshot) {
    return (
      <div className="p-6 bg-red-50 rounded-xl border border-red-200 text-red-800">
        {error}
      </div>
    );
  }

  if (!snapshot) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <DashboardHeader
        snapshot={snapshot}
        museumName={museumName || snapshot.museumName}
        lastRefresh={lastRefresh}
        sessionId={sessionId}
      />

      {/* Stats Row */}
      <StatsRow snapshot={snapshot} />

      {/* Controls Row */}
      <ControlsRow
        sessionId={sessionId}
        status={snapshot.status}
        onRefresh={fetchDashboard}
      />

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Student Grid (takes 2 cols) */}
        <div className="lg:col-span-2">
          <StudentGrid
            students={snapshot.students}
            sessionId={sessionId}
          />
        </div>

        {/* Right sidebar */}
        <div className="space-y-6">
          <QuizPanel
            sessionId={sessionId}
            students={snapshot.students}
          />
          <AlertsPanel alerts={snapshot.alerts} />
          <AnnouncementPanel sessionId={sessionId} />
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// HEADER
// =============================================================================

function DashboardHeader({
  snapshot,
  museumName,
  lastRefresh,
  sessionId,
}: {
  snapshot: TeacherDashboardSnapshot;
  museumName: string;
  lastRefresh: Date | null;
  sessionId: string;
}) {
  const statusColors: Record<string, string> = {
    setup: "bg-amber-100 text-amber-800",
    active: "bg-green-100 text-green-800",
    paused: "bg-yellow-100 text-yellow-800",
    completed: "bg-stone-100 text-stone-800",
  };

  return (
    <div className="bg-white rounded-xl border border-stone-200 p-5">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-3">
            <BookOpen className="w-6 h-6 text-sage-600" />
            <h1 className="text-xl font-semibold text-stone-900">Field Trip Dashboard</h1>
            <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[snapshot.status]}`}>
              {snapshot.status.toUpperCase()}
            </span>
          </div>
          <p className="mt-1 text-sm text-stone-500">
            {snapshot.schoolName} &middot; Grade {snapshot.grade} &middot; {snapshot.subject}
            {snapshot.curriculumTopic ? ` — ${snapshot.curriculumTopic}` : ""}
          </p>
          <p className="text-sm text-stone-400">{museumName}</p>
        </div>
        <div className="text-right text-sm text-stone-500">
          <div className="flex items-center gap-1.5">
            <Clock className="w-4 h-4" />
            {snapshot.elapsedMin} min elapsed
          </div>
          {lastRefresh && (
            <p className="text-xs text-stone-400 mt-1">
              Updated {lastRefresh.toLocaleTimeString()}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// STATS ROW
// =============================================================================

function StatsRow({ snapshot }: { snapshot: TeacherDashboardSnapshot }) {
  const { stats } = snapshot;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
      <StatCard
        label="Students"
        value={`${stats.connectedStudents}/${stats.totalStudents}`}
        icon={<Users className="w-5 h-5" />}
        color="sage"
        subtitle={stats.connectedStudents < stats.totalStudents ? `${stats.totalStudents - stats.connectedStudents} offline` : "All connected"}
      />
      <StatCard
        label="Avg Engagement"
        value={`${stats.avgEngagement}%`}
        icon={<TrendingUp className="w-5 h-5" />}
        color="blue"
        subtitle={stats.avgEngagement >= 70 ? "Great!" : stats.avgEngagement >= 40 ? "Moderate" : "Low"}
      />
      <StatCard
        label="Quiz Score"
        value={`${stats.avgQuizScore}%`}
        icon={<Award className="w-5 h-5" />}
        color="amber"
        subtitle="Class average"
      />
      <StatCard
        label="Most Popular"
        value={stats.mostPopularStop?.title?.slice(0, 20) || "—"}
        icon={<CheckCircle className="w-5 h-5" />}
        color="terracotta"
        subtitle={stats.mostPopularStop ? `${stats.mostPopularStop.count} students` : "No data yet"}
      />
    </div>
  );
}

function StatCard({
  label,
  value,
  icon,
  color,
  subtitle,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  color: string;
  subtitle: string;
}) {
  const colorMap: Record<string, string> = {
    sage: "bg-sage-50 text-sage-700 border-sage-200",
    blue: "bg-blue-50 text-blue-700 border-blue-200",
    amber: "bg-amber-50 text-amber-700 border-amber-200",
    terracotta: "bg-orange-50 text-orange-700 border-orange-200",
  };

  return (
    <div className={`rounded-xl border p-4 ${colorMap[color] || colorMap.sage}`}>
      <div className="flex items-center gap-2 mb-1">
        {icon}
        <span className="text-xs font-medium opacity-70">{label}</span>
      </div>
      <p className="text-lg font-bold">{value}</p>
      <p className="text-xs opacity-60 mt-0.5">{subtitle}</p>
    </div>
  );
}

// =============================================================================
// CONTROLS ROW
// =============================================================================

function ControlsRow({
  sessionId,
  status,
  onRefresh,
}: {
  sessionId: string;
  status: string;
  onRefresh: () => void;
}) {
  const doAction = async (action: string, extra?: Record<string, unknown>) => {
    try {
      await fetch("/api/fieldtrip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, sessionId, ...extra }),
      });
      onRefresh();
    } catch {
      // silent
    }
  };

  return (
    <div className="flex flex-wrap gap-3">
      {status === "setup" && (
        <button
          onClick={() => doAction("start")}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
        >
          <Play className="w-4 h-4" /> Start Tour
        </button>
      )}
      {status === "active" && (
        <button
          onClick={() => doAction("pause", { message: "Let's gather together for a group discussion!" })}
          className="flex items-center gap-2 px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors text-sm font-medium"
        >
          <Pause className="w-4 h-4" /> Pause All
        </button>
      )}
      {status === "paused" && (
        <button
          onClick={() => doAction("resume")}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
        >
          <Play className="w-4 h-4" /> Resume All
        </button>
      )}
      {(status === "active" || status === "paused") && (
        <button
          onClick={() => doAction("end")}
          className="flex items-center gap-2 px-4 py-2 bg-stone-600 text-white rounded-lg hover:bg-stone-700 transition-colors text-sm font-medium"
        >
          <Square className="w-4 h-4" /> End Field Trip
        </button>
      )}
    </div>
  );
}

// =============================================================================
// STUDENT GRID
// =============================================================================

function StudentGrid({
  students,
  sessionId,
}: {
  students: StudentDashboardView[];
  sessionId: string;
}) {
  const [sortBy, setSortBy] = useState<"name" | "progress" | "engagement">("name");
  const [expandedStudent, setExpandedStudent] = useState<string | null>(null);

  const sorted = [...students].sort((a, b) => {
    if (sortBy === "progress") return b.currentStopIndex - a.currentStopIndex;
    if (sortBy === "engagement") return b.engagementScore - a.engagementScore;
    return a.displayName.localeCompare(b.displayName);
  });

  const statusStyle: Record<string, { bg: string; text: string; icon: React.ReactNode }> = {
    on_track: { bg: "bg-green-100", text: "text-green-700", icon: <UserCheck className="w-3.5 h-3.5" /> },
    ahead: { bg: "bg-blue-100", text: "text-blue-700", icon: <TrendingUp className="w-3.5 h-3.5" /> },
    behind: { bg: "bg-amber-100", text: "text-amber-700", icon: <Clock className="w-3.5 h-3.5" /> },
    disconnected: { bg: "bg-red-100", text: "text-red-700", icon: <WifiOff className="w-3.5 h-3.5" /> },
    idle: { bg: "bg-stone-100", text: "text-stone-600", icon: <Pause className="w-3.5 h-3.5" /> },
  };

  return (
    <div className="bg-white rounded-xl border border-stone-200 p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-semibold text-stone-900 flex items-center gap-2">
          <Users className="w-5 h-5 text-sage-600" />
          Students ({students.length})
        </h2>
        <div className="flex gap-2">
          {(["name", "progress", "engagement"] as const).map(key => (
            <button
              key={key}
              onClick={() => setSortBy(key)}
              className={`text-xs px-2 py-1 rounded-md transition-colors ${
                sortBy === key
                  ? "bg-sage-100 text-sage-800 font-medium"
                  : "text-stone-500 hover:bg-stone-100"
              }`}
            >
              {key === "name" ? "A→Z" : key === "progress" ? "Progress" : "Engagement"}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <AnimatePresence>
          {sorted.map((student) => {
            const st = statusStyle[student.statusLabel] || statusStyle.on_track;
            const isExpanded = expandedStudent === student.studentId;

            return (
              <motion.div
                key={student.studentId}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="border border-stone-100 rounded-lg p-3 hover:border-stone-200 transition-colors cursor-pointer"
                onClick={() => setExpandedStudent(isExpanded ? null : student.studentId)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold"
                      style={{ backgroundColor: student.avatarColor }}
                    >
                      {student.displayName.slice(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-stone-900">{student.displayName}</p>
                      <p className="text-xs text-stone-500">{student.currentStopTitle}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Engagement bar */}
                    <div className="w-20 hidden sm:block">
                      <div className="flex items-center justify-between text-xs mb-0.5">
                        <span className="text-stone-500">Eng</span>
                        <span className="font-medium text-stone-700">{student.engagementScore}%</span>
                      </div>
                      <div className="h-1.5 bg-stone-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${student.engagementScore}%`,
                            backgroundColor: student.engagementScore >= 70 ? "#488B76" : student.engagementScore >= 40 ? "#D4A843" : "#C46B6B",
                          }}
                        />
                      </div>
                    </div>

                    {/* Quiz score */}
                    <div className="text-center w-12 hidden sm:block">
                      <p className="text-xs text-stone-500">Quiz</p>
                      <p className="text-sm font-medium text-stone-700">
                        {student.quizzesCorrect}/{student.totalQuizzes}
                      </p>
                    </div>

                    {/* Status badge */}
                    <span className={`flex items-center gap-1 text-xs px-2 py-0.5 rounded-full ${st.bg} ${st.text}`}>
                      {st.icon}
                      <span className="hidden sm:inline">
                        {student.statusLabel.replace("_", " ")}
                      </span>
                    </span>

                    {isExpanded ? <ChevronUp className="w-4 h-4 text-stone-400" /> : <ChevronDown className="w-4 h-4 text-stone-400" />}
                  </div>
                </div>

                {/* Expanded details */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="mt-3 pt-3 border-t border-stone-100 grid grid-cols-2 sm:grid-cols-4 gap-3"
                    >
                      <div>
                        <p className="text-xs text-stone-500">Current Stop</p>
                        <p className="text-sm font-medium">#{student.currentStopIndex + 1}</p>
                      </div>
                      <div>
                        <p className="text-xs text-stone-500">Quizzes Answered</p>
                        <p className="text-sm font-medium">{student.quizzesAnswered}/{student.totalQuizzes}</p>
                      </div>
                      <div>
                        <p className="text-xs text-stone-500">Accuracy</p>
                        <p className="text-sm font-medium">
                          {student.quizzesAnswered > 0
                            ? Math.round((student.quizzesCorrect / student.quizzesAnswered) * 100)
                            : 0}%
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-stone-500">Connection</p>
                        <p className="text-sm font-medium flex items-center gap-1">
                          {student.connected
                            ? <><Wifi className="w-3 h-3 text-green-600" /> Online</>
                            : <><WifiOff className="w-3 h-3 text-red-600" /> Offline</>
                          }
                        </p>
                      </div>
                      <div className="col-span-2 sm:col-span-4 mt-1">
                        <a
                          href={`/teacher/report?sessionId=${sessionId}&studentId=${student.studentId}`}
                          className="text-xs text-sage-600 hover:text-sage-800 hover:underline flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <FileText className="w-3 h-3" /> View full report card
                        </a>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}

// =============================================================================
// QUIZ PANEL
// =============================================================================

function QuizPanel({
  sessionId,
  students,
}: {
  sessionId: string;
  students: StudentDashboardView[];
}) {
  const totalQuizzes = students.length > 0 ? students[0].totalQuizzes : 0;
  const avgAnswered = students.length > 0
    ? Math.round(students.reduce((s, st) => s + st.quizzesAnswered, 0) / students.length)
    : 0;
  const avgCorrect = students.length > 0
    ? Math.round(students.reduce((s, st) => s + st.quizzesCorrect, 0) / students.length)
    : 0;

  return (
    <div className="bg-white rounded-xl border border-stone-200 p-5">
      <h3 className="text-base font-semibold text-stone-900 flex items-center gap-2 mb-3">
        <Award className="w-5 h-5 text-amber-600" />
        Quiz Overview
      </h3>
      <div className="space-y-3">
        <div className="flex justify-between text-sm">
          <span className="text-stone-500">Questions deployed</span>
          <span className="font-medium text-stone-900">{totalQuizzes}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-stone-500">Avg answered</span>
          <span className="font-medium text-stone-900">{avgAnswered}/{totalQuizzes}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-stone-500">Avg correct</span>
          <span className="font-medium text-stone-900">
            {avgCorrect}/{totalQuizzes}
            {totalQuizzes > 0 && (
              <span className="text-xs text-stone-400 ml-1">
                ({Math.round((avgCorrect / totalQuizzes) * 100)}%)
              </span>
            )}
          </span>
        </div>
        {totalQuizzes === 0 && (
          <p className="text-xs text-stone-400 text-center py-2">
            No quizzes deployed yet. Quizzes will appear as students reach each stop.
          </p>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// ALERTS PANEL
// =============================================================================

function AlertsPanel({ alerts }: { alerts: FieldTripAlert[] }) {
  if (alerts.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-stone-200 p-5">
        <h3 className="text-base font-semibold text-stone-900 flex items-center gap-2 mb-3">
          <AlertTriangle className="w-5 h-5 text-stone-400" />
          Alerts
        </h3>
        <p className="text-sm text-stone-400 text-center py-2">
          <CheckCircle className="w-4 h-4 inline mr-1 text-green-500" />
          All students on track
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-stone-200 p-5">
      <h3 className="text-base font-semibold text-stone-900 flex items-center gap-2 mb-3">
        <AlertTriangle className="w-5 h-5 text-amber-500" />
        Alerts ({alerts.length})
      </h3>
      <div className="space-y-2 max-h-48 overflow-y-auto">
        {alerts.map(alert => (
          <div
            key={alert.id}
            className={`flex items-start gap-2 p-2 rounded-lg text-sm ${
              alert.severity === "warning" ? "bg-amber-50 text-amber-800" : "bg-blue-50 text-blue-800"
            }`}
          >
            {alert.severity === "warning"
              ? <AlertTriangle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              : <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
            }
            <span>{alert.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// =============================================================================
// ANNOUNCEMENT PANEL
// =============================================================================

function AnnouncementPanel({ sessionId }: { sessionId: string }) {
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const quickMessages = [
    { label: "Gather together", text: "Everyone, please come together for a group discussion!", type: "gather" },
    { label: "Look at this!", text: "Take a close look at the piece in front of you. What stands out?", type: "instruction" },
    { label: "5 min left", text: "We have 5 minutes left. Start wrapping up!", type: "info" },
  ];

  const sendMessage = async (text: string, type: string = "info") => {
    setSending(true);
    try {
      await fetch("/api/fieldtrip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "announce", sessionId, message: text, type }),
      });
      setMessage("");
      setSent(true);
      setTimeout(() => setSent(false), 2000);
    } catch {
      // silent
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-stone-200 p-5">
      <h3 className="text-base font-semibold text-stone-900 flex items-center gap-2 mb-3">
        <Megaphone className="w-5 h-5 text-sage-600" />
        Announce to Class
      </h3>

      {/* Quick messages */}
      <div className="flex flex-wrap gap-2 mb-3">
        {quickMessages.map((qm) => (
          <button
            key={qm.label}
            onClick={() => sendMessage(qm.text, qm.type)}
            disabled={sending}
            className="text-xs px-2.5 py-1 bg-stone-100 text-stone-700 rounded-full hover:bg-stone-200 transition-colors disabled:opacity-50"
          >
            {qm.label}
          </button>
        ))}
      </div>

      {/* Custom message */}
      <div className="flex gap-2">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Type a message to all students..."
          className="flex-1 text-sm px-3 py-2 border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sage-300"
          onKeyDown={(e) => { if (e.key === "Enter" && message.trim()) sendMessage(message); }}
        />
        <button
          onClick={() => sendMessage(message)}
          disabled={sending || !message.trim()}
          className="flex items-center gap-1.5 px-3 py-2 bg-sage-600 text-white rounded-lg hover:bg-sage-700 transition-colors text-sm disabled:opacity-50"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>

      <AnimatePresence>
        {sent && (
          <motion.p
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="text-xs text-green-600 mt-2 flex items-center gap-1"
          >
            <CheckCircle className="w-3 h-3" /> Sent to all students
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

"use client";

/**
 * =============================================================================
 * /teacher/report — Student report card view
 * =============================================================================
 *
 * URL: /teacher/report?sessionId=ft_xxx&studentId=stu_xxx
 *
 * Displays a detailed post-visit report card for a single student.
 * Linked from the teacher dashboard's student grid.
 * Printable layout for teacher records.
 * =============================================================================
 */

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { StudentReportCardView } from "@/components/student-report-card";
import { FileText } from "lucide-react";

function ReportContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("sessionId") || "";
  const studentId = searchParams.get("studentId") || "";

  if (!sessionId || !studentId) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="text-center p-8 bg-white rounded-xl border border-stone-200 max-w-md">
          <FileText className="w-12 h-12 text-sage-600 mx-auto mb-4" />
          <h1 className="text-xl font-semibold text-stone-900 mb-2">Student Report Card</h1>
          <p className="text-sm text-stone-500 mb-4">
            Missing session or student ID. Please access this page from the teacher dashboard.
          </p>
          <code className="text-xs text-stone-400 bg-stone-50 px-3 py-1.5 rounded-lg block">
            /teacher/report?sessionId=ft_xxx&studentId=stu_xxx
          </code>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 p-4 sm:p-6 lg:p-8">
      <StudentReportCardView sessionId={sessionId} studentId={studentId} />
    </div>
  );
}

export default function TeacherReportPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-screen text-stone-500">
        <div className="animate-spin rounded-full h-6 w-6 border-2 border-sage-600 border-t-transparent mr-3" />
        Loading report card...
      </div>
    }>
      <ReportContent />
    </Suspense>
  );
}

"use client";

/**
 * =============================================================================
 * /teacher/dashboard — Field trip management dashboard for teachers
 * =============================================================================
 *
 * URL: /teacher/dashboard?session=ft_xxx
 *
 * Renders the real-time teacher dashboard for managing a classroom field trip.
 * Shows all student progress, quiz stats, and provides teacher controls.
 *
 * In production, this page would be behind teacher authentication.
 * =============================================================================
 */

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { TeacherDashboard } from "@/components/teacher-dashboard";
import { BookOpen } from "lucide-react";

function DashboardContent() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session") || "";
  const museumName = searchParams.get("museum") || undefined;

  if (!sessionId) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="text-center p-8 bg-white rounded-xl border border-stone-200 max-w-md">
          <BookOpen className="w-12 h-12 text-sage-600 mx-auto mb-4" />
          <h1 className="text-xl font-semibold text-stone-900 mb-2">Field Trip Dashboard</h1>
          <p className="text-sm text-stone-500 mb-4">
            No session ID provided. Please use the link from your field trip setup.
          </p>
          <code className="text-xs text-stone-400 bg-stone-50 px-3 py-1.5 rounded-lg block">
            /teacher/dashboard?session=ft_xxx
          </code>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 p-4 sm:p-6 lg:p-8">
      <TeacherDashboard
        sessionId={sessionId}
        museumName={museumName}
      />
    </div>
  );
}

export default function TeacherDashboardPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-screen text-stone-500">
        <div className="animate-spin rounded-full h-6 w-6 border-2 border-sage-600 border-t-transparent mr-3" />
        Loading teacher dashboard...
      </div>
    }>
      <DashboardContent />
    </Suspense>
  );
}

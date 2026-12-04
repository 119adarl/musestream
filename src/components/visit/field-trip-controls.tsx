"use client";

/**
 * Field Trip Student Controls — extracted from visit/page.tsx (L2810-2984).
 * Contains:
 *   - Teacher announcement banner
 *   - Active quiz question (multiple choice / open-ended / true-false)
 *   - Field trip info bar
 *   - "Paused by teacher" overlay
 */

import type { Language } from "@/lib/i18n/languages";
import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, BookOpen, Megaphone, Award, Pause } from "lucide-react";

export interface QuizQuestion {
  id: string;
  question: string;
  type: string;
  options?: string[];
  stopTitle: string;
  curriculumConnection?: string;
}

interface FieldTripControlsProps {
  language: string;
  fieldTripAnnouncement: string | null;
  setFieldTripAnnouncement: (v: string | null) => void;
  activeQuiz: QuizQuestion | null;
  setActiveQuiz: (v: QuizQuestion | null) => void;
  fieldTripSessionId: string | null;
  fieldTripPaused: boolean;
}

export function FieldTripControls({
  language,
  fieldTripAnnouncement,
  setFieldTripAnnouncement,
  activeQuiz,
  setActiveQuiz,
  fieldTripSessionId,
  fieldTripPaused,
}: FieldTripControlsProps) {
  const studentId = typeof window !== "undefined"
    ? sessionStorage.getItem("fieldTripStudentId") || "anonymous"
    : "anonymous";

  const submitAnswer = async (questionId: string, answer: unknown) => {
    if (fieldTripSessionId) {
      await fetch("/api/fieldtrip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "answer_quiz",
          sessionId: fieldTripSessionId,
          studentId,
          questionId,
          answer,
        }),
      });
    }
    setActiveQuiz(null);
  };

  return (
    <>
      {/* Teacher announcement banner */}
      <AnimatePresence>
        {fieldTripAnnouncement && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="w-full p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl"
          >
            <div className="flex items-start gap-2">
              <Megaphone className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="flex-1">
                <p className="text-xs font-medium text-blue-800 dark:text-blue-200 mb-0.5">
                  {language === "es" ? "De tu maestro" : language === "he" ? "\u05de\u05d4\u05de\u05d5\u05e8\u05d4" : "From your teacher"}
                </p>
                <p className="text-sm text-blue-700 dark:text-blue-300">{fieldTripAnnouncement}</p>
              </div>
              <button onClick={() => setFieldTripAnnouncement(null)} className="text-blue-400 hover:text-blue-600">
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active quiz question */}
      <AnimatePresence>
        {activeQuiz && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="w-full p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl space-y-3"
          >
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-600" />
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">
                {language === "es" ? "Pregunta" : language === "he" ? "\u05e9\u05d0\u05dc\u05d4" : "Quiz Question"}
              </p>
            </div>
            <p className="text-sm text-amber-900 dark:text-amber-100 font-medium">{activeQuiz.question}</p>
            {activeQuiz.curriculumConnection && (
              <p className="text-xs text-amber-600/80 italic">{activeQuiz.curriculumConnection}</p>
            )}

            {/* Multiple choice */}
            {activeQuiz.type === "multiple_choice" && activeQuiz.options && (
              <div className="space-y-2">
                {activeQuiz.options.map((opt, idx) => (
                  <button
                    key={idx}
                    onClick={() => submitAnswer(activeQuiz.id, idx)}
                    className="w-full text-left text-sm p-2.5 rounded-lg border border-amber-200 hover:border-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-colors"
                  >
                    <span className="font-mono text-xs text-amber-600 mr-2">{String.fromCharCode(65 + idx)}.</span>
                    {opt.length > 80 ? opt.slice(0, 77) + "..." : opt}
                  </button>
                ))}
              </div>
            )}

            {/* Open ended */}
            {activeQuiz.type === "open_ended" && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const input = (e.target as HTMLFormElement).elements.namedItem("answer") as HTMLInputElement;
                  if (input.value.trim()) await submitAnswer(activeQuiz.id, input.value.trim());
                }}
                className="flex gap-2"
              >
                <input
                  name="answer"
                  type="text"
                  placeholder={language === "es" ? "Escribe tu respuesta..." : language === "he" ? "\u05db\u05ea\u05d1 \u05ea\u05e9\u05d5\u05d1\u05d4..." : "Type your answer..."}
                  className="flex-1 text-sm px-3 py-2 border border-amber-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 bg-white dark:bg-amber-950/20"
                />
                <button type="submit" className="px-3 py-2 bg-amber-600 text-white rounded-lg text-sm hover:bg-amber-700 transition-colors">
                  {language === "es" ? "Enviar" : language === "he" ? "\u05e9\u05dc\u05d7" : "Submit"}
                </button>
              </form>
            )}

            {/* True/false */}
            {activeQuiz.type === "true_false" && (
              <div className="flex gap-3">
                {[
                  language === "es" ? "Verdadero" : language === "he" ? "\u05e0\u05db\u05d5\u05df" : "True",
                  language === "es" ? "Falso" : language === "he" ? "\u05dc\u05d0 \u05e0\u05db\u05d5\u05df" : "False",
                ].map((label, idx) => (
                  <button
                    key={label}
                    onClick={() => submitAnswer(activeQuiz.id, idx === 0)}
                    className="flex-1 text-sm py-2.5 rounded-lg border border-amber-200 hover:border-amber-400 hover:bg-amber-100 font-medium transition-colors"
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Field trip info bar */}
      <div className="w-full flex items-center justify-center gap-2 py-1 text-xs text-sage-600">
        <BookOpen className="w-3.5 h-3.5" />
        <span>{language === "es" ? "Excursi\u00f3n escolar" : language === "he" ? "\u05e1\u05d9\u05d5\u05e8 \u05dc\u05d9\u05de\u05d5\u05d3\u05d9" : "Field trip mode"}</span>
        {fieldTripSessionId && <span className="text-stone-400">&middot; {language === "es" ? "Sesi\u00f3n activa" : language === "he" ? "\u05e1\u05e9\u05df \u05e4\u05e2\u05d9\u05dc" : "Session active"}</span>}
      </div>

      {/* Field trip — paused by teacher overlay */}
      <AnimatePresence>
        {fieldTripPaused && (
          <motion.div
            key="field-trip-paused"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] bg-black/60 flex flex-col items-center justify-center"
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              className="bg-white dark:bg-stone-900 rounded-2xl p-8 max-w-sm mx-4 text-center space-y-4"
            >
              <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto">
                <Pause className="w-8 h-8 text-blue-600" />
              </div>
              <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
                {language === "es" ? "Tour pausado" : language === "he" ? "\u05d4\u05e1\u05d9\u05d5\u05e8 \u05d4\u05d5\u05e9\u05d4\u05d4" : "Tour Paused"}
              </h2>
              <p className="text-sm text-stone-500 dark:text-stone-400">
                {language === "es"
                  ? "Tu maestro ha pausado el tour para una discusi\u00f3n grupal. Por favor, mira hacia arriba y \u00fanete a la conversaci\u00f3n."
                  : language === "he"
                    ? "\u05d4\u05de\u05d5\u05e8\u05d4 \u05d4\u05e9\u05d4\u05d4 \u05d0\u05ea \u05d4\u05e1\u05d9\u05d5\u05e8 \u05dc\u05d3\u05d9\u05d5\u05df \u05e7\u05d1\u05d5\u05e6\u05ea\u05d9. \u05d1\u05d1\u05e7\u05e9\u05d4 \u05d4\u05e8\u05d9\u05de\u05d5 \u05de\u05d1\u05d8 \u05d5\u05d4\u05e6\u05d8\u05e8\u05e4\u05d5 \u05dc\u05e9\u05d9\u05d7\u05d4."
                    : "Your teacher has paused the tour for a group discussion. Please look up and join the conversation!"}
              </p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

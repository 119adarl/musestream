"use client";

/**
 * Tour Closing Component
 * A meaningful, reflective ending experience
 * Connects the visit to broader human themes
 *
 * ARCH-01: Dispatcher-only. All closing logic lives in tour-closing-dispatcher.ts.
 * The TourJourney type is re-declared locally to remove the meaningful-closing dep.
 */

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, ArrowRight, Share2, RotateCcw } from "lucide-react";
import type { Language, FullLanguageRecord } from "@/lib/i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "@/lib/i18n/languages";
import {
  generateUnifiedClosing,
  type ClosingContext,
  type UnifiedClosing,
} from "@/lib/tour-closing-dispatcher";

// ═══════════════════════════════════════════════════════════════════════════════
// LOCAL TYPES (previously imported from meaningful-closing — now self-contained)
// ═══════════════════════════════════════════════════════════════════════════════

/** Tour journey data for personalized closing */
export interface TourJourney {
  museumName: string;
  stopsVisited: string[];
  lingeredStops: string[];
  favorites: string[];
  questionTopics: string[];
  themesEncountered: string[];
  totalMinutes: number;
  narrativeCompleted: boolean;
  narrativeTheme?: string;
  isFirstVisit: boolean;
  userName?: string;
}

// ═══════════════════════════════════════════════════════════════════════════════
// INLINE CLOSING HELPERS (migrated from meaningful-closing — small, self-contained)
// ═══════════════════════════════════════════════════════════════════════════════

const CLOSING_QUESTIONS: FullLanguageRecord<string[]> = langRecord({
  en: [
    "What will you remember from today?",
    "Which piece surprised you the most?",
    "Did anything change how you see things?",
    "What would you want to see again?",
    "Was there a moment that stood out?",
  ],
  es: [
    "\u00bfQu\u00e9 recordar\u00e1s de hoy?",
    "\u00bfQu\u00e9 pieza te sorprendi\u00f3 m\u00e1s?",
    "\u00bfAlgo cambi\u00f3 c\u00f3mo ves las cosas?",
  ],
  he: [
    "\u05de\u05d4 \u05ea\u05d6\u05db\u05d5\u05e8 \u05de\u05d4\u05d9\u05d5\u05dd?",
    "\u05d0\u05d9\u05d6\u05d4 \u05d9\u05e6\u05d9\u05e8\u05d4 \u05d4\u05e4\u05ea\u05d9\u05e2\u05d4 \u05d0\u05d5\u05ea\u05da \u05d4\u05db\u05d9 \u05d4\u05e8\u05d1\u05d4?",
    "\u05d4\u05d0\u05dd \u05de\u05e9\u05d4\u05d5 \u05e9\u05d9\u05e0\u05d4 \u05d0\u05ea \u05d4\u05d3\u05e8\u05da \u05e9\u05d1\u05d4 \u05d0\u05ea\u05d4 \u05e8\u05d5\u05d0\u05d4 \u05d3\u05d1\u05e8\u05d9\u05dd?",
  ],
});

function generateClosingQuestion(language: Language): string {
  const pool = CLOSING_QUESTIONS[language] ?? CLOSING_QUESTIONS.en;
  return pool[Math.floor(Math.random() * pool.length)];
}

const RETURN_INVITATIONS: FullLanguageRecord<((museum: string) => string)[]> = langRecord({
  en: [
    (m) => `Come back to ${m}. You\u2019ll see it differently.`,
    () => `Next time, try a different route. The museum reveals itself slowly.`,
    () => `There\u2019s always more to discover here. I\u2019ll be here when you return.`,
  ],
  es: [
    (m) => `Vuelve a ${m}. Lo ver\u00e1s diferente.`,
    () => `La pr\u00f3xima vez, prueba una ruta diferente. El museo se revela lentamente.`,
  ],
  he: [
    (m) => `\u05ea\u05d7\u05d6\u05d5\u05e8 \u05dc${m}. \u05ea\u05e8\u05d0\u05d4 \u05d0\u05ea \u05d6\u05d4 \u05d0\u05d7\u05e8\u05ea.`,
    () => `\u05d1\u05e4\u05e2\u05dd \u05d4\u05d1\u05d0\u05d4, \u05e0\u05e1\u05d4 \u05de\u05e1\u05dc\u05d5\u05dc \u05d0\u05d7\u05e8. \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05e0\u05d7\u05e9\u05e3 \u05dc\u05d0\u05d8.`,
  ],
});

function generateReturnInvitation(museumName: string, language: Language): string {
  const pool = RETURN_INVITATIONS[language] ?? RETURN_INVITATIONS.en;
  return pool[Math.floor(Math.random() * pool.length)](museumName);
}

/** The sections displayed by the closing UI */
interface ClosingSection {
  content: string;
  label: string;
}

/** Convert a TourJourney (legacy shape) into a ClosingContext for the dispatcher */
function journeyToClosingContext(journey: TourJourney, language: Language): ClosingContext {
  const stops = journey.stopsVisited;
  return {
    themeName: journey.narrativeTheme ?? journey.themesEncountered[0] ?? "",
    themeId: journey.narrativeTheme ?? "",
    firstStopTitle: stops[0] ?? "",
    climaxStopTitle: stops[Math.floor(stops.length * 0.7)] ?? stops[0] ?? "",
    lastStopTitle: stops[stops.length - 1] ?? "",
    totalStops: stops.length,
    museumName: journey.museumName,
    language,
    personalization: {
      lingeredStops: journey.lingeredStops,
      lovedStops: journey.favorites,
      questionsAsked: journey.questionTopics.length,
      durationMinutes: journey.totalMinutes,
      isFirstVisit: journey.isFirstVisit,
    },
  };
}

/** Convert a UnifiedClosing to the section array the UI needs */
function closingToSections(closing: UnifiedClosing): ClosingSection[] {
  const sections: ClosingSection[] = [];
  sections.push({ content: closing.reflectiveConclusion, label: "reflection" });
  if (closing.humanConnection) {
    sections.push({ content: closing.humanConnection, label: "connection" });
  } else if (closing.personalizedMoment) {
    sections.push({ content: closing.personalizedMoment, label: "connection" });
  }
  sections.push({ content: closing.afterYouLeave, label: "thanks" });
  sections.push({
    content: closing.guideSignature ?? closing.afterYouLeave,
    label: "takeaway",
  });
  return sections;
}

interface TourClosingProps {
  journey: TourJourney;
  language: Language;
  onComplete?: () => void;
  onShare?: () => void;
  onRestart?: () => void;
  speakText?: (text: string) => void;
}

/**
 * Localized text
 */
const TEXT: Record<string, FullLanguageRecord<string>> = langRecordMap({
  share: langRecord({
    en: "Share this visit",
    es: "Compartir esta visita",
    he: "שתף את הביקור",
  }),
  done: langRecord({
    en: "Done",
    es: "Listo",
    he: "סיום",
  }),
  newTour: langRecord({
    en: "Start a new tour",
    es: "Iniciar nuevo tour",
    he: "התחל סיור חדש",
  }),
});

export function TourClosing({
  journey,
  language,
  onComplete,
  onShare,
  onRestart,
  speakText,
}: TourClosingProps) {
  const [unifiedClosing, setUnifiedClosing] = useState<UnifiedClosing | null>(null);
  const [currentSection, setCurrentSection] = useState(0);
  const [hasSpoken, setHasSpoken] = useState(false);

  // Generate unified closing on mount (ARCH-01: single source of truth)
  useEffect(() => {
    const ctx = journeyToClosingContext(journey, language);
    const content = generateUnifiedClosing(ctx);
    setUnifiedClosing(content);
  }, [journey, language]);

  // Speak the closing when ready
  useEffect(() => {
    if (unifiedClosing && speakText && !hasSpoken) {
      speakText(unifiedClosing.fullClosingText);
      setHasSpoken(true);
    }
  }, [unifiedClosing, speakText, hasSpoken]);

  // Progress through sections with timing
  const sections = unifiedClosing ? closingToSections(unifiedClosing) : [];
  const maxSection = Math.max(0, sections.length - 1);

  useEffect(() => {
    if (!unifiedClosing) return;

    const timings = [4000, 4000, 3000, 4000];

    if (currentSection < maxSection) {
      const timer = setTimeout(() => {
        setCurrentSection((s) => s + 1);
      }, timings[currentSection] ?? 3000);

      return () => clearTimeout(timer);
    }
  }, [currentSection, unifiedClosing, maxSection]);

  if (!unifiedClosing || sections.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-stone-950 via-stone-900 to-stone-950"
    >
      {/* Ambient background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-amber-500/5 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 left-1/3 w-[400px] h-[400px] bg-rose-500/5 rounded-full blur-3xl" />
      </div>
      
      {/* Content */}
      <div className="relative flex-1 flex flex-col items-center justify-center p-6 sm:p-12 max-w-2xl mx-auto">
        {/* Progress dots */}
        <div className="absolute top-8 left-1/2 -translate-x-1/2 flex gap-2">
          {sections.map((_, i) => (
            <div
              key={i}
              className={`
                w-2 h-2 rounded-full transition-colors duration-500
                ${i <= currentSection ? "bg-white/60" : "bg-white/20"}
              `}
            />
          ))}
        </div>
        
        {/* Main text */}
        <div className="flex-1 flex flex-col items-center justify-center">
          <AnimatePresence mode="wait">
            {sections.map((section, i) => (
              i === currentSection && (
                <motion.div
                  key={section.label}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                  className="text-center"
                >
                  {/* Icon for each section */}
                  <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.2, type: "spring" }}
                    className="mb-6"
                  >
                    {section.label === "reflection" && (
                      <div className="w-16 h-16 mx-auto rounded-full bg-amber-500/10 flex items-center justify-center">
                        <span className="text-3xl">🎨</span>
                      </div>
                    )}
                    {section.label === "connection" && (
                      <div className="w-16 h-16 mx-auto rounded-full bg-violet-500/10 flex items-center justify-center">
                        <span className="text-3xl">🌍</span>
                      </div>
                    )}
                    {section.label === "thanks" && (
                      <div className="w-16 h-16 mx-auto rounded-full bg-rose-500/10 flex items-center justify-center">
                        <Heart className="w-8 h-8 text-rose-400" />
                      </div>
                    )}
                    {section.label === "takeaway" && (
                      <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/10 flex items-center justify-center">
                        <span className="text-3xl">✨</span>
                      </div>
                    )}
                  </motion.div>
                  
                  {/* Text */}
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.3 }}
                    className="text-xl sm:text-2xl text-stone-100 font-light leading-relaxed"
                  >
                    {section.content}
                  </motion.p>
                </motion.div>
              )
            ))}
          </AnimatePresence>
        </div>
        
        {/* Tap to continue */}
        {currentSection < maxSection && (
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            onClick={() => setCurrentSection((s) => Math.min(s + 1, maxSection))}
            className="absolute bottom-32 text-stone-500 text-sm flex items-center gap-2 hover:text-stone-300 transition-colors"
          >
            <span>{language === "es" ? "Toca para continuar" : language === "he" ? "לחץ להמשיך" : "Tap to continue"}</span>
            <ArrowRight className="w-4 h-4" />
          </motion.button>
        )}
        
        {/* Actions (show on last section) */}
        <AnimatePresence>
          {currentSection >= maxSection && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="absolute bottom-8 left-0 right-0 px-6 space-y-3"
            >
              {/* Primary action */}
              <button
                onClick={onComplete}
                className="
                  w-full py-4 rounded-2xl
                  bg-white text-stone-900 font-medium
                  hover:bg-stone-100 transition-colors
                "
              >
                {TEXT.done[language]}
              </button>
              
              {/* Secondary actions */}
              <div className="flex gap-3">
                {onShare && (
                  <button
                    onClick={onShare}
                    className="
                      flex-1 py-3 rounded-xl
                      bg-white/10 text-white
                      flex items-center justify-center gap-2
                      hover:bg-white/15 transition-colors
                    "
                  >
                    <Share2 className="w-4 h-4" />
                    <span>{TEXT.share[language]}</span>
                  </button>
                )}
                
                {onRestart && (
                  <button
                    onClick={onRestart}
                    className="
                      flex-1 py-3 rounded-xl
                      bg-white/10 text-white
                      flex items-center justify-center gap-2
                      hover:bg-white/15 transition-colors
                    "
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{TEXT.newTour[language]}</span>
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

/**
 * Compact closing card (for embedding in summary)
 * ARCH-01: Uses the unified closing dispatcher.
 */
export function ClosingCard({
  journey,
  language,
}: {
  journey: TourJourney;
  language: Language;
}) {
  const ctx = journeyToClosingContext(journey, language);
  const closing = generateUnifiedClosing(ctx);
  const question = generateClosingQuestion(language);
  const invitation = generateReturnInvitation(journey.museumName, language);
  
  return (
    <div className="bg-gradient-to-br from-stone-900 to-stone-950 rounded-2xl p-6 border border-white/10">
      {/* Reflection */}
      <p className="text-stone-300 leading-relaxed mb-4">
        {closing.reflectiveConclusion}
      </p>
      
      {/* Human connection */}
      <p className="text-white font-medium mb-4">
        {closing.humanConnection || closing.personalizedMoment || ""}
      </p>
      
      {/* Question for reflection */}
      <div className="bg-white/5 rounded-xl p-4 mb-4">
        <p className="text-stone-400 text-sm mb-1">
          {language === "es" ? "Una pregunta para llevar contigo:" : language === "he" ? ":שאלה לקחת איתך" : "A question to carry with you:"}
        </p>
        <p className="text-white italic">{question}</p>
      </div>
      
      {/* After you leave */}
      <p className="text-stone-300 text-sm mb-4">
        {closing.afterYouLeave}
      </p>
      
      {/* Return invitation */}
      <p className="text-amber-400/80 text-sm">
        {invitation}
      </p>
    </div>
  );
}

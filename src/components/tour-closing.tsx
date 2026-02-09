"use client";

/**
 * Tour Closing Component
 * A meaningful, reflective ending experience
 * Connects the visit to broader human themes
 */

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, ArrowRight, Share2, RotateCcw } from "lucide-react";
import type { Language } from "@/lib/i18n/languages";
import type { ClosingContent, TourJourney } from "@/lib/meaningful-closing";
import {
  generateMeaningfulClosing,
  generateClosingQuestion,
  generateReturnInvitation,
} from "@/lib/meaningful-closing";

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
const TEXT: Record<string, Record<Language, string>> = {
  share: {
    en: "Share this visit",
    es: "Compartir esta visita",
    he: "שתף את הביקור",
  },
  done: {
    en: "Done",
    es: "Listo",
    he: "סיום",
  },
  newTour: {
    en: "Start a new tour",
    es: "Iniciar nuevo tour",
    he: "התחל סיור חדש",
  },
};

export function TourClosing({
  journey,
  language,
  onComplete,
  onShare,
  onRestart,
  speakText,
}: TourClosingProps) {
  const [closing, setClosing] = useState<ClosingContent | null>(null);
  const [currentSection, setCurrentSection] = useState(0);
  const [hasSpoken, setHasSpoken] = useState(false);
  
  // Generate closing on mount
  useEffect(() => {
    const content = generateMeaningfulClosing(journey, language);
    setClosing(content);
  }, [journey, language]);
  
  // Speak the closing when ready
  useEffect(() => {
    if (closing && speakText && !hasSpoken) {
      speakText(closing.spoken);
      setHasSpoken(true);
    }
  }, [closing, speakText, hasSpoken]);
  
  // Progress through sections with timing
  useEffect(() => {
    if (!closing) return;
    
    const timings = [4000, 4000, 3000, 4000]; // Time for each section
    
    if (currentSection < 3) {
      const timer = setTimeout(() => {
        setCurrentSection((s) => s + 1);
      }, timings[currentSection]);
      
      return () => clearTimeout(timer);
    }
  }, [currentSection, closing]);
  
  if (!closing) return null;
  
  const sections = [
    { content: closing.reflection, label: "reflection" },
    { content: closing.humanConnection, label: "connection" },
    { content: closing.thanks, label: "thanks" },
    { content: closing.takeaway, label: "takeaway" },
  ];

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
        {currentSection < 3 && (
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            onClick={() => setCurrentSection((s) => Math.min(s + 1, 3))}
            className="absolute bottom-32 text-stone-500 text-sm flex items-center gap-2 hover:text-stone-300 transition-colors"
          >
            <span>Tap to continue</span>
            <ArrowRight className="w-4 h-4" />
          </motion.button>
        )}
        
        {/* Actions (show on last section) */}
        <AnimatePresence>
          {currentSection >= 3 && (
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
 */
export function ClosingCard({
  journey,
  language,
}: {
  journey: TourJourney;
  language: Language;
}) {
  const closing = generateMeaningfulClosing(journey, language);
  const question = generateClosingQuestion(language);
  const invitation = generateReturnInvitation(journey.museumName, language);
  
  return (
    <div className="bg-gradient-to-br from-stone-900 to-stone-950 rounded-2xl p-6 border border-white/10">
      {/* Reflection */}
      <p className="text-stone-300 leading-relaxed mb-4">
        {closing.reflection}
      </p>
      
      {/* Human connection */}
      <p className="text-white font-medium mb-4">
        {closing.humanConnection}
      </p>
      
      {/* Question for reflection */}
      <div className="bg-white/5 rounded-xl p-4 mb-4">
        <p className="text-stone-400 text-sm mb-1">A question to carry with you:</p>
        <p className="text-white italic">{question}</p>
      </div>
      
      {/* Thanks */}
      <p className="text-stone-300 text-sm mb-4">
        {closing.thanks}
      </p>
      
      {/* Return invitation */}
      <p className="text-amber-400/80 text-sm">
        {invitation}
      </p>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import type { MuseumInspiration } from "@/lib/inspiration-mode";
import type { Language } from "@/lib/i18n/languages";
import { langRecord } from "@/lib/i18n/languages";

interface InspirationCardProps {
  inspiration: MuseumInspiration;
  language: Language;
  onStartTour?: () => void;
  onLearnMore?: () => void;
  className?: string;
}

/**
 * Beautiful "Why Go?" inspiration card
 */
export function InspirationCard({
  inspiration,
  language,
  onStartTour,
  onLearnMore,
  className,
}: InspirationCardProps) {
  const [expanded, setExpanded] = useState(false);
  
  const t = langRecord({
    en: {
      whyPeopleLove: "Why people love it",
      mustSee: "One incredible thing",
      afterYourVisit: "After your visit",
      startTour: "Start your tour",
      learnMore: "Tell me more",
      vibes: "The vibe",
    },
    es: {
      whyPeopleLove: "Por qué la gente lo ama",
      mustSee: "Una cosa increíble",
      afterYourVisit: "Después de tu visita",
      startTour: "Comenzar tour",
      learnMore: "Cuéntame más",
      vibes: "El ambiente",
    },
    he: {
      whyPeopleLove: "למה אנשים אוהבים את זה",
      mustSee: "דבר אחד מדהים",
      afterYourVisit: "אחרי הביקור שלך",
      startTour: "התחל סיור",
      learnMore: "ספר לי עוד",
      vibes: "האווירה",
    },
  })[language];
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className={cn(
        "relative overflow-hidden rounded-3xl bg-gradient-to-br from-stone-900 via-stone-800 to-stone-900",
        "text-white shadow-2xl",
        className
      )}
    >
      {/* Hero Section */}
      <div className="relative p-6 pb-4">
        {/* Vibes as floating badges */}
        <div className="flex flex-wrap gap-2 mb-4">
          {inspiration.vibes.map((vibe, i) => (
            <motion.span
              key={vibe}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.1 * i }}
              className="px-3 py-1 text-xs font-medium rounded-full bg-white/10 text-white/80"
            >
              {vibe}
            </motion.span>
          ))}
        </div>
        
        {/* Main Headline */}
        <motion.h2
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-2xl md:text-3xl font-serif font-bold mb-3 leading-tight"
        >
          {inspiration.headline}
        </motion.h2>
        
        {/* Tagline */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="text-base text-white/70 leading-relaxed"
        >
          {inspiration.tagline}
        </motion.p>
      </div>
      
      {/* Must See Highlight */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.4 }}
        className="mx-4 p-4 rounded-2xl bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/30"
      >
        <div className="flex items-start gap-3">
          <span className="text-2xl">✨</span>
          <div>
            <h3 className="font-semibold text-amber-200 mb-1">
              {t.mustSee}
            </h3>
            <p className="font-medium text-white">
              {inspiration.mustSee.title}
            </p>
            <p className="text-sm text-white/70 mt-1">
              {inspiration.mustSee.teaser}
            </p>
          </div>
        </div>
      </motion.div>
      
      {/* Expandable "Why People Love It" Section */}
      <div className="p-4">
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full flex items-center justify-between p-3 rounded-xl bg-white/5 hover:bg-white/10 transition-colors"
        >
          <span className="text-sm font-medium text-white/80">
            {t.whyPeopleLove}
          </span>
          <motion.span
            animate={{ rotate: expanded ? 180 : 0 }}
            className="text-white/60"
          >
            ↓
          </motion.span>
        </button>
        
        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="overflow-hidden"
            >
              <ul className="mt-3 space-y-2">
                {inspiration.whyPeopleLove.map((reason, i) => (
                  <motion.li
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.05 * i }}
                    className="flex items-start gap-2 text-sm text-white/70"
                  >
                    <span className="text-amber-400 mt-0.5">•</span>
                    {reason}
                  </motion.li>
                ))}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      
      {/* Afterglow Preview */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="px-6 pb-4"
      >
        <p className="text-xs uppercase tracking-wider text-white/40 mb-1">
          {t.afterYourVisit}
        </p>
        <p className="text-sm italic text-white/60">
          &quot;{inspiration.afterglow}&quot;
        </p>
      </motion.div>
      
      {/* Action Buttons */}
      <div className="p-4 pt-0 flex gap-3">
        {onLearnMore && (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onLearnMore}
            className="flex-1 py-3 px-4 rounded-xl bg-white/10 text-white font-medium hover:bg-white/20 transition-colors"
          >
            {t.learnMore}
          </motion.button>
        )}
        {onStartTour && (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onStartTour}
            className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white font-semibold shadow-lg hover:shadow-xl transition-all"
          >
            {t.startTour}
          </motion.button>
        )}
      </div>
    </motion.div>
  );
}

/**
 * Compact inspiration preview for museum selection
 */
export function InspirationPreview({
  inspiration,
  language,
  onClick,
}: {
  inspiration: MuseumInspiration;
  language: Language;
  onClick?: () => void;
}) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className="w-full text-left p-4 rounded-2xl bg-gradient-to-br from-stone-800 to-stone-900 border border-stone-700 hover:border-amber-500/50 transition-all"
    >
      <div className="flex items-start gap-3">
        <span className="text-2xl">💫</span>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-white truncate">
            {inspiration.headline}
          </p>
          <p className="text-sm text-stone-400 mt-1 line-clamp-2">
            {inspiration.mustSee.teaser}
          </p>
          <div className="flex gap-1 mt-2">
            {inspiration.vibes.slice(0, 3).map((vibe) => (
              <span
                key={vibe}
                className="px-2 py-0.5 text-xs rounded-full bg-stone-700 text-stone-300"
              >
                {vibe}
              </span>
            ))}
          </div>
        </div>
      </div>
    </motion.button>
  );
}

/**
 * Full-screen inspiration modal
 */
export function InspirationModal({
  inspiration,
  language,
  isOpen,
  onClose,
  onStartTour,
}: {
  inspiration: MuseumInspiration;
  language: Language;
  isOpen: boolean;
  onClose: () => void;
  onStartTour?: () => void;
}) {
  const t = langRecord({
    en: { close: "Maybe later", go: "Let's go!" },
    es: { close: "Quizás después", go: "¡Vamos!" },
    he: { close: "אולי אחר כך", go: "בוא נלך!" },
  })[language];
  
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ type: "spring", damping: 25 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[85vh] overflow-y-auto"
          >
            <InspirationCard
              inspiration={inspiration}
              language={language}
              onStartTour={() => {
                onClose();
                onStartTour?.();
              }}
            />
            
            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={onClose}
              className="w-full mt-3 py-3 text-center text-white/50 hover:text-white/70 transition-colors"
            >
              {t.close}
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

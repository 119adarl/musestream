"use client";

/**
 * =============================================================================
 * STOP FEEDBACK - Post-stop "Loved it / Meh / Skip" rating strip
 * =============================================================================
 *
 * Design constraints (audio-first, phone-in-pocket):
 *   - Minimal footprint: a single row of 3 large-tap-target buttons
 *   - Appears with a soft slide-up after the guide finishes a stop
 *   - Disappears on selection, dismiss, or when the visitor moves on
 *   - Each button is icon + short label for clarity
 *   - Haptic-feel colour flash on selection before fading out
 */

import type { Language } from "@/lib/i18n/languages";
import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, Minus, SkipForward, Users } from "lucide-react";
import type { FeedbackRating } from "@/lib/pacing-engine";
import { useI18n } from "@/lib/i18n/context";
import type { UILanguage, FullLanguageRecord } from "@/lib/i18n/languages";
import { langRecord, getLocalizedTemplate } from "@/lib/i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export interface StopFeedbackProps {
  /** Whether the feedback strip should be visible */
  visible: boolean;
  /** Called when the visitor taps a rating */
  onRate: (rating: FeedbackRating) => void;
  /** Called when the visitor dismisses without rating */
  onDismiss: () => void;
  /** When true, shows couple-specific feedback with split/disagreement option */
  isCoupleMode?: boolean;
  /** When true, shows kid-friendly emoji reactions instead of text */
  isKidsMode?: boolean;
  /** When true, shows friends-specific feedback (group consensus) */
  isFriendsMode?: boolean;
  /** When true, shows scholarly-specific feedback (depth/quality) */
  isScholarlyMode?: boolean;
}

// =============================================================================
// LOCALISED COPY
// =============================================================================

interface FeedbackCopy {
  heading: string;
  loved: string;
  meh: string;
  tooLong: string;
  notNow: string;
  /** Couple-specific */
  coupleHeading: string;
  bothLoved: string;
  splitOpinion: string;
  bothMoveOn: string;
  /** Kids-specific */
  kidsHeading: string;
  kidsLoved: string;
  kidsMeh: string;
  kidsBored: string;
  /** Friends-specific */
  friendsHeading: string;
  friendsLoved: string;
  friendsMeh: string;
  friendsMoveOn: string;
  /** Scholarly-specific */
  scholarlyHeading: string;
  scholarlyLoved: string;
  scholarlyMeh: string;
  scholarlyMoveOn: string;
}

// Microcopy notes:
// - "Meh" is English slang — use universally understood sentiment instead.
// - "Too long" → "Move on" (less judgmental, still tells the system to shorten).
// - Spanish tú form. Hebrew present-tense natural phrasing.
const FEEDBACK_COPY: FullLanguageRecord<FeedbackCopy> = langRecord({
  en: {
    heading: "How was that?", loved: "Great", meh: "It was okay", tooLong: "Move on", notNow: "not now",
    coupleHeading: "How was that for both of you?", bothLoved: "We both loved it", splitOpinion: "We disagreed", bothMoveOn: "Let\u2019s move on",
    kidsHeading: "What did you think?", kidsLoved: "SO COOL!", kidsMeh: "It\u2019s okay", kidsBored: "Next one!",
    friendsHeading: "Group verdict?", friendsLoved: "We all dug it", friendsMeh: "Mixed feelings", friendsMoveOn: "Move on",
    scholarlyHeading: "Depth check", scholarlyLoved: "Insightful", scholarlyMeh: "Surface-level", scholarlyMoveOn: "Next work",
  },
  es: {
    heading: "\u00bfQu\u00e9 te pareci\u00f3?", loved: "Me encant\u00f3", meh: "Estuvo bien", tooLong: "Siguiente", notNow: "ahora no",
    coupleHeading: "\u00bfQu\u00e9 les pareci\u00f3?", bothLoved: "Nos encant\u00f3", splitOpinion: "No coincidimos", bothMoveOn: "Sigamos",
    kidsHeading: "\u00bfQu\u00e9 les pareci\u00f3?", kidsLoved: "\u00a1GENIAL!", kidsMeh: "Est\u00e1 bien", kidsBored: "\u00a1Siguiente!",
    friendsHeading: "\u00bfVeredicto del grupo?", friendsLoved: "Nos gust\u00f3 a todos", friendsMeh: "Opiniones mixtas", friendsMoveOn: "Sigamos",
    scholarlyHeading: "Control de profundidad", scholarlyLoved: "Revelador", scholarlyMeh: "Superficial", scholarlyMoveOn: "Siguiente obra",
  },
  he: {
    heading: "\u05de\u05d4 \u05d0\u05de\u05e8\u05ea?", loved: "\u05de\u05e2\u05d5\u05dc\u05d4", meh: "\u05d1\u05e1\u05d3\u05e8", tooLong: "\u05e0\u05de\u05e9\u05d9\u05da", notNow: "\u05dc\u05d0 \u05e2\u05db\u05e9\u05d9\u05d5",
    coupleHeading: "\u05de\u05d4 \u05d0\u05de\u05e8\u05ea\u05dd?", bothLoved: "\u05e9\u05e0\u05d9\u05e0\u05d5 \u05d0\u05d4\u05d1\u05e0\u05d5", splitOpinion: "\u05d7\u05d9\u05dc\u05e7\u05e0\u05d5 \u05d3\u05e2\u05d5\u05ea", bothMoveOn: "\u05e0\u05de\u05e9\u05d9\u05da",
    kidsHeading: "\u05de\u05d4 \u05d7\u05e9\u05d1\u05ea\u05dd?", kidsLoved: "!\u05d0\u05d7\u05dc\u05d4", kidsMeh: "\u05d1\u05e1\u05d3\u05e8", kidsBored: "!\u05d4\u05d1\u05d0",
    friendsHeading: "\u05d4\u05db\u05e8\u05e2\u05ea \u05d4\u05e7\u05d1\u05d5\u05e6\u05d4?", friendsLoved: "\u05db\u05d5\u05dc\u05e0\u05d5 \u05d0\u05d4\u05d1\u05e0\u05d5", friendsMeh: "\u05d3\u05e2\u05d5\u05ea \u05de\u05e2\u05d5\u05e8\u05d1\u05d5\u05ea", friendsMoveOn: "\u05e0\u05de\u05e9\u05d9\u05da",
    scholarlyHeading: "\u05d1\u05d3\u05d9\u05e7\u05ea \u05e2\u05d5\u05de\u05e7", scholarlyLoved: "\u05de\u05d0\u05dc\u05e3", scholarlyMeh: "\u05e9\u05d8\u05d7\u05d9", scholarlyMoveOn: "\u05d9\u05e6\u05d9\u05e8\u05d4 \u05d4\u05d1\u05d0\u05d4",
  },
  fr: {
    heading: "Qu\u2019en pensez-vous ?", loved: "Super", meh: "Pas mal", tooLong: "Suivant", notNow: "pas maintenant",
    coupleHeading: "Qu\u2019en pensez-vous tous les deux ?", bothLoved: "On a ador\u00e9", splitOpinion: "On n\u2019est pas d\u2019accord", bothMoveOn: "On continue",
    kidsHeading: "Alors, c\u2019\u00e9tait comment ?", kidsLoved: "TROP BIEN !", kidsMeh: "\u00c7a va", kidsBored: "Au suivant !",
    friendsHeading: "Verdict du groupe ?", friendsLoved: "On a tous aim\u00e9", friendsMeh: "Avis mitig\u00e9s", friendsMoveOn: "On continue",
    scholarlyHeading: "Profondeur ?", scholarlyLoved: "\u00c9clairant", scholarlyMeh: "Superficiel", scholarlyMoveOn: "\u0152uvre suivante",
  },
});

// =============================================================================
// RATING BUTTON CONFIGS
// =============================================================================

interface RatingOption {
  rating: FeedbackRating;
  labelKey: "loved" | "meh" | "tooLong";
  Icon: React.FC<{ className?: string }>;
  /** Colours: idle / flash */
  idle: string;
  flash: string;
}

const OPTIONS: RatingOption[] = [
  {
    rating: "loved",
    labelKey: "loved",
    Icon: Heart,
    idle: "text-rose-400 hover:text-rose-500 hover:bg-rose-500/10",
    flash: "bg-rose-500 text-white scale-110",
  },
  {
    rating: "meh",
    labelKey: "meh",
    Icon: Minus,
    idle: "text-muted-foreground hover:text-foreground hover:bg-muted/60",
    flash: "bg-muted text-foreground scale-110",
  },
  {
    rating: "skip",
    labelKey: "tooLong",
    Icon: SkipForward,
    idle: "text-muted-foreground hover:text-foreground hover:bg-muted/60",
    flash: "bg-slate-500 text-white scale-110",
  },
];

// =============================================================================
// COMPONENT
// =============================================================================

// Kids-mode options — big emoji reactions, no text labels needed
const KIDS_OPTIONS: RatingOption[] = [
  {
    rating: "loved",
    labelKey: "loved",
    Icon: Heart, // Will be overridden with emoji in render
    idle: "text-rose-400 hover:text-rose-500 hover:bg-rose-500/10",
    flash: "bg-rose-500 text-white scale-125",
  },
  {
    rating: "meh",
    labelKey: "meh",
    Icon: Minus,
    idle: "text-amber-400 hover:text-amber-500 hover:bg-amber-500/10",
    flash: "bg-amber-500 text-white scale-125",
  },
  {
    rating: "skip",
    labelKey: "tooLong",
    Icon: SkipForward,
    idle: "text-blue-400 hover:text-blue-500 hover:bg-blue-500/10",
    flash: "bg-blue-500 text-white scale-125",
  },
];

// Couple-mode rating options — captures agreement and disagreement
const COUPLE_OPTIONS: RatingOption[] = [
  {
    rating: "loved",
    labelKey: "loved",
    Icon: Heart,
    idle: "text-rose-400 hover:text-rose-500 hover:bg-rose-500/10",
    flash: "bg-rose-500 text-white scale-110",
  },
  {
    rating: "meh", // "split opinion" maps to meh internally
    labelKey: "meh",
    Icon: Users,
    idle: "text-amber-500 hover:text-amber-600 hover:bg-amber-500/10",
    flash: "bg-amber-500 text-white scale-110",
  },
  {
    rating: "skip",
    labelKey: "tooLong",
    Icon: SkipForward,
    idle: "text-muted-foreground hover:text-foreground hover:bg-muted/60",
    flash: "bg-slate-500 text-white scale-110",
  },
];

export function StopFeedback({ visible, onRate, onDismiss, isCoupleMode = false, isKidsMode = false, isFriendsMode = false, isScholarlyMode = false }: StopFeedbackProps) {
  const [selected, setSelected] = useState<FeedbackRating | null>(null);
  const { language } = useI18n();
  const copy = FEEDBACK_COPY[language as UILanguage] ?? FEEDBACK_COPY.en!;

  const handleRate = (rating: FeedbackRating) => {
    setSelected(rating);
    // Brief flash, then notify parent (which will hide us)
    setTimeout(() => {
      onRate(rating);
      // Reset for next appearance
      setSelected(null);
    }, 350);
  };

  const options = isKidsMode ? KIDS_OPTIONS : isCoupleMode ? COUPLE_OPTIONS : OPTIONS;

  // Mode-specific label remapping
  const getLabel = (labelKey: "loved" | "meh" | "tooLong"): string => {
    if (isKidsMode) {
      if (labelKey === "loved") return copy.kidsLoved;
      if (labelKey === "meh") return copy.kidsMeh;
      return copy.kidsBored;
    }
    if (isFriendsMode) {
      if (labelKey === "loved") return copy.friendsLoved;
      if (labelKey === "meh") return copy.friendsMeh;
      return copy.friendsMoveOn;
    }
    if (isScholarlyMode) {
      if (labelKey === "loved") return copy.scholarlyLoved;
      if (labelKey === "meh") return copy.scholarlyMeh;
      return copy.scholarlyMoveOn;
    }
    if (isCoupleMode) {
      if (labelKey === "loved") return copy.bothLoved;
      if (labelKey === "meh") return copy.splitOpinion;
      return copy.bothMoveOn;
    }
    return copy[labelKey];
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="stop-feedback"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ type: "spring", damping: 22, stiffness: 300 }}
          className="w-full max-w-sm mx-auto"
          dir={language === "he" ? "rtl" : "ltr"}
        >
          {/* Subtle label */}
          <p className={`text-muted-foreground text-center mb-2 tracking-wide uppercase ${isKidsMode ? "text-sm font-bold" : "text-xs"}`}>
            {isKidsMode ? copy.kidsHeading
              : isFriendsMode ? copy.friendsHeading
              : isScholarlyMode ? copy.scholarlyHeading
              : isCoupleMode ? copy.coupleHeading
              : copy.heading}
          </p>

          {/* Rating buttons */}
          <div className="flex items-center justify-center gap-3">
            {options.map(({ rating, labelKey, Icon, idle, flash }) => {
              const isSelected = selected === rating;
              const label = getLabel(labelKey);
              const kidsEmoji = rating === "loved" ? "😍" : rating === "meh" ? "😐" : "😴";
              return (
                <button
                  key={rating}
                  onClick={() => handleRate(rating)}
                  disabled={selected !== null}
                  aria-label={label}
                  className={`
                    flex flex-col items-center justify-center
                    ${isKidsMode ? "min-w-[88px] min-h-[72px] px-4 py-3" : "min-w-[72px] min-h-[56px] px-4 py-2"}
                    rounded-xl transition-all duration-200
                    ${isSelected ? flash : idle}
                    disabled:pointer-events-none
                  `}
                >
                  {isKidsMode ? (
                    <span className="text-3xl mb-1">{kidsEmoji}</span>
                  ) : (
                    <Icon className="w-5 h-5 mb-0.5" />
                  )}
                  <span className={`font-medium ${isKidsMode ? "text-sm" : "text-xs"}`}>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Dismiss tap zone */}
          <button
            onClick={onDismiss}
            className="block mx-auto mt-2 text-[11px] text-muted-foreground/50 hover:text-muted-foreground transition-colors"
          >
            {copy.notNow}
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default StopFeedback;

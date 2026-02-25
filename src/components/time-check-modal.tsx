"use client";

/**
 * Time Check Modal
 * Gentle prompt for adjusting remaining tour time
 * Appears at natural pauses, not intrusive
 */

import { motion, AnimatePresence } from "framer-motion";
import { Clock, Play, FastForward, MoreHorizontal } from "lucide-react";
import type { Language, FullLanguageRecord } from "@/lib/i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "@/lib/i18n/languages";
import type { TimeAdjustmentType } from "@/lib/time-adjustment";

interface TimeCheckModalProps {
  isVisible: boolean;
  language: Language;
  prompt: string;
  stopsRemaining: number;
  estimatedMinutes: number;
  onChoice: (choice: TimeAdjustmentType) => void;
  onDismiss: () => void;
}

/**
 * Localized text
 */
const TEXT: Record<string, FullLanguageRecord<string>> = langRecordMap({
  wrapUp: langRecord({
    en: "Wrap it up",
    es: "Terminemos",
    he: "בואו נסיים",
  }),
  wrapUpSub: langRecord({
    en: "~10 more minutes",
    es: "~10 minutos más",
    he: "~10 דקות נוספות",
  }),
  keepGoing: langRecord({
    en: "Keep going",
    es: "Seguir",
    he: "להמשיך",
  }),
  keepGoingSub: langRecord({
    en: "See everything",
    es: "Ver todo",
    he: "לראות הכל",
  }),
  moreTime: langRecord({
    en: "I have more time",
    es: "Tengo más tiempo",
    he: "יש לי יותר זמן",
  }),
  moreTimeSub: langRecord({
    en: "Add extra stops",
    es: "Agregar paradas",
    he: "להוסיף תחנות",
  }),
  stopsLeft: langRecord({
    en: "stops left",
    es: "paradas restantes",
    he: "תחנות נותרו",
  }),
  minutesLeft: langRecord({
    en: "min remaining",
    es: "min restantes",
    he: "דקות נותרו",
  }),
});

export function TimeCheckModal({
  isVisible,
  language,
  prompt,
  stopsRemaining,
  estimatedMinutes,
  onChoice,
  onDismiss,
}: TimeCheckModalProps) {
  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/30 backdrop-blur-sm p-4"
          onClick={onDismiss}
        >
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            onClick={(e) => e.stopPropagation()}
            className="
              w-full max-w-md
              bg-gradient-to-b from-stone-900 to-stone-950
              rounded-t-3xl sm:rounded-3xl
              border border-white/10
              shadow-2xl
              overflow-hidden
            "
          >
            {/* Header */}
            <div className="p-6 pb-4 text-center">
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 mb-4">
                <Clock className="w-4 h-4 text-stone-400" />
                <span className="text-stone-300 text-sm">
                  {stopsRemaining} {TEXT.stopsLeft[language]} · ~{estimatedMinutes} {TEXT.minutesLeft[language]}
                </span>
              </div>
              
              <h2 className="text-xl text-white font-medium">
                {prompt}
              </h2>
            </div>

            {/* Options */}
            <div className="px-4 pb-6 space-y-3">
              {/* Wrap Up */}
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onChoice("wrap-up")}
                className="
                  w-full flex items-center gap-4 p-4 rounded-2xl
                  bg-amber-500/10 border border-amber-500/20
                  hover:bg-amber-500/20 transition-colors
                  text-left
                "
              >
                <div className="w-12 h-12 rounded-xl bg-amber-500/20 flex items-center justify-center">
                  <FastForward className="w-6 h-6 text-amber-400" />
                </div>
                <div className="flex-1">
                  <div className="text-white font-medium">{TEXT.wrapUp[language]}</div>
                  <div className="text-stone-400 text-sm">{TEXT.wrapUpSub[language]}</div>
                </div>
              </motion.button>

              {/* Keep Going */}
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onChoice("keep-going")}
                className="
                  w-full flex items-center gap-4 p-4 rounded-2xl
                  bg-blue-500/10 border border-blue-500/20
                  hover:bg-blue-500/20 transition-colors
                  text-left
                "
              >
                <div className="w-12 h-12 rounded-xl bg-blue-500/20 flex items-center justify-center">
                  <Play className="w-6 h-6 text-blue-400" />
                </div>
                <div className="flex-1">
                  <div className="text-white font-medium">{TEXT.keepGoing[language]}</div>
                  <div className="text-stone-400 text-sm">{TEXT.keepGoingSub[language]}</div>
                </div>
              </motion.button>

              {/* More Time */}
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onChoice("extend")}
                className="
                  w-full flex items-center gap-4 p-4 rounded-2xl
                  bg-emerald-500/10 border border-emerald-500/20
                  hover:bg-emerald-500/20 transition-colors
                  text-left
                "
              >
                <div className="w-12 h-12 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                  <MoreHorizontal className="w-6 h-6 text-emerald-400" />
                </div>
                <div className="flex-1">
                  <div className="text-white font-medium">{TEXT.moreTime[language]}</div>
                  <div className="text-stone-400 text-sm">{TEXT.moreTimeSub[language]}</div>
                </div>
              </motion.button>
            </div>

            {/* Safe area padding for mobile */}
            <div className="h-safe-bottom" />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Compact time indicator for action bar
 */
export function TimeIndicator({
  stopsRemaining,
  estimatedMinutes,
  language,
  onClick,
}: {
  stopsRemaining: number;
  estimatedMinutes: number;
  language: Language;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="
        flex items-center gap-2 px-3 py-1.5 rounded-full
        bg-white/5 hover:bg-white/10
        text-stone-300 text-sm
        transition-colors
      "
    >
      <Clock className="w-3.5 h-3.5" />
      <span>{stopsRemaining} • ~{estimatedMinutes}m</span>
    </button>
  );
}

/**
 * Adjustment confirmation toast
 */
export function AdjustmentConfirmation({
  message,
  onDismiss,
  autoDismissMs = 4000,
}: {
  message: string;
  onDismiss: () => void;
  autoDismissMs?: number;
}) {
  // Auto-dismiss after delay
  if (autoDismissMs > 0) {
    setTimeout(onDismiss, autoDismissMs);
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className="
        fixed bottom-24 left-1/2 -translate-x-1/2 z-50
        max-w-sm w-full mx-4
        bg-stone-900/95 backdrop-blur-sm
        border border-white/10 rounded-2xl
        p-4 shadow-lg
      "
      onClick={onDismiss}
    >
      <p className="text-white text-center">{message}</p>
    </motion.div>
  );
}

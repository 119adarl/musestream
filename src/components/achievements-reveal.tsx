"use client";

/**
 * Achievements Reveal Component
 * Subtly reveals earned achievements at natural pauses
 * Never interrupts - appears gently and can be dismissed
 */

import { motion, AnimatePresence } from "framer-motion";
import type { Language, FullLanguageRecord } from "@/lib/i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "@/lib/i18n/languages";
import type { EarnedAchievement } from "@/lib/subtle-achievements";

interface AchievementsRevealProps {
  achievements: EarnedAchievement[];
  language: Language;
  onDismiss?: () => void;
  isVisible: boolean;
  /** Compact mode for in-tour subtle reveals */
  compact?: boolean;
}

/**
 * Localized text
 */
const TEXT: Record<string, FullLanguageRecord<string>> = langRecordMap({
  header: langRecord({
    en: "A few things stood out today",
    es: "Algunas cosas destacaron hoy",
    he: "כמה דברים בלטו היום",
  }),
  headerCompact: langRecord({
    en: "Nice one",
    es: "Bien hecho",
    he: "יפה",
  }),
  dismiss: langRecord({
    en: "Continue",
    es: "Continuar",
    he: "המשך",
  }),
  footer: langRecord({
    en: "These aren't trophies. Just quiet acknowledgments.",
    es: "No son trofeos. Solo reconocimientos silenciosos.",
    he: "אלה לא גביעים. רק הכרות שקטות.",
  }),
});

export function AchievementsReveal({
  achievements,
  language,
  onDismiss,
  isVisible,
  compact = false,
}: AchievementsRevealProps) {
  if (achievements.length === 0) return null;

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, y: compact ? -20 : 0 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: compact ? -20 : 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className={`
            ${compact 
              ? "fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-sm" 
              : "fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
            }
          `}
          onClick={compact ? onDismiss : undefined}
        >
          <motion.div
            initial={{ scale: compact ? 0.95 : 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: compact ? 0.95 : 0.9, opacity: 0 }}
            transition={{ delay: 0.1, duration: 0.4 }}
            className={`
              bg-gradient-to-br from-stone-900 to-stone-950
              rounded-2xl shadow-2xl border border-white/10
              ${compact ? "p-4" : "p-6 sm:p-8 max-w-md w-full"}
            `}
          >
            {/* Header */}
            <div className={`text-center ${compact ? "mb-3" : "mb-6"}`}>
              <h2 className={`
                text-stone-100 font-light
                ${compact ? "text-base" : "text-xl sm:text-2xl"}
              `}>
                {compact ? TEXT.headerCompact[language] : TEXT.header[language]}
              </h2>
            </div>

            {/* Achievements List */}
            <div className={`space-y-${compact ? "2" : "4"}`}>
              {achievements.map((earned, index) => (
                <motion.div
                  key={earned.achievement.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2 + index * 0.15, duration: 0.4 }}
                  className={`
                    flex items-start gap-3 p-3 rounded-xl
                    bg-white/5 border border-white/5
                    ${compact ? "py-2" : "py-3"}
                  `}
                >
                  {/* Icon */}
                  <span className={`${compact ? "text-xl" : "text-2xl"} flex-shrink-0`}>
                    {earned.achievement.icon}
                  </span>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <h3 className={`
                      font-medium text-white
                      ${compact ? "text-sm" : "text-base"}
                    `}>
                      {earned.achievement.title[language]}
                    </h3>
                    {!compact && (
                      <p className="text-sm text-stone-400 mt-0.5 leading-relaxed">
                        {earned.achievement.description[language]}
                      </p>
                    )}
                  </div>

                  {/* Rarity indicator (subtle) */}
                  {!compact && earned.achievement.rarity !== "common" && (
                    <div className="flex-shrink-0">
                      <RarityBadge rarity={earned.achievement.rarity} />
                    </div>
                  )}
                </motion.div>
              ))}
            </div>

            {/* Footer */}
            {!compact && (
              <>
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.5 + achievements.length * 0.15 }}
                  className="text-center text-stone-500 text-xs mt-6 italic"
                >
                  {TEXT.footer[language]}
                </motion.p>

                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.6 + achievements.length * 0.15 }}
                  onClick={onDismiss}
                  className="
                    w-full mt-6 py-3 px-6 rounded-xl
                    bg-white/10 hover:bg-white/15
                    text-white font-medium
                    transition-colors duration-200
                    focus:outline-none focus:ring-2 focus:ring-white/20
                  "
                >
                  {TEXT.dismiss[language]}
                </motion.button>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Subtle rarity badge
 */
function RarityBadge({ rarity }: { rarity: string }) {
  const colors: Record<string, string> = {
    special: "bg-amber-500/20 text-amber-300",
    rare: "bg-violet-500/20 text-violet-300",
    notable: "bg-blue-500/20 text-blue-300",
    common: "bg-stone-500/20 text-stone-400",
  };

  const labels: Record<string, string> = {
    special: "✦",
    rare: "◆",
    notable: "○",
    common: "",
  };

  if (!labels[rarity]) return null;

  return (
    <span className={`
      inline-flex items-center justify-center
      w-5 h-5 rounded-full text-xs
      ${colors[rarity] || colors.common}
    `}>
      {labels[rarity]}
    </span>
  );
}

/**
 * Inline achievement notification for subtle mid-tour reveals
 */
export function AchievementToast({
  achievement,
  language,
  onDismiss,
}: {
  achievement: EarnedAchievement;
  language: Language;
  onDismiss?: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.95 }}
      transition={{ duration: 0.3 }}
      onClick={onDismiss}
      className="
        fixed top-4 left-1/2 -translate-x-1/2 z-50
        bg-stone-900/95 backdrop-blur-sm
        border border-white/10 rounded-full
        px-4 py-2 shadow-lg
        cursor-pointer hover:bg-stone-800/95
        transition-colors duration-200
      "
    >
      <div className="flex items-center gap-2">
        <span className="text-lg">{achievement.achievement.icon}</span>
        <span className="text-white text-sm font-medium">
          {achievement.achievement.title[language]}
        </span>
      </div>
    </motion.div>
  );
}

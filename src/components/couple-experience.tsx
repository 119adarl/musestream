"use client";

/**
 * =============================================================================
 * COUPLE EXPERIENCE UI — Three components for a romantic museum evening
 * =============================================================================
 *
 *   1. ConversationStarterCard — Appears between stops with a prompt
 *   2. SharedFavoritesPanel    — Side-by-side wall of both partners' saves
 *   3. OurEveningCard          — Beautiful end-of-visit shareable souvenir
 *
 * =============================================================================
 */

import type { Language } from "@/lib/i18n/languages";
import { langRecord } from "@/lib/i18n/languages";
import React, { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Heart,
  MessageCircle,
  Bookmark,
  Share2,
  X,
  Sparkles,
  Clock,
  MapPin,
  ChevronDown,
  ChevronUp,
  Star,
} from "lucide-react";
import type {
  ConversationStarter,
  SharedFavorite,
  SharedFavoritesWall,
  OurEveningSouvenir,
} from "@/lib/couple-experience";

// =============================================================================
// 1. CONVERSATION STARTER CARD
// =============================================================================

export interface ConversationStarterCardProps {
  /** The conversation starter to display */
  starter: ConversationStarter;
  /** Dismiss handler */
  onDismiss: () => void;
  /** "We talked about it" handler */
  onEngaged?: () => void;
  /** Language */
  language?: string;
}

const CONV_LABELS = {
  en: { talkAboutIt: "We talked about it", skip: "Maybe later", between: "Between stops" },
  es: { talkAboutIt: "Hablamos de eso", skip: "Quizás después", between: "Entre paradas" },
  he: { talkAboutIt: "דיברנו על זה", skip: "אולי אח״כ", between: "בין תחנות" },
} as const;

export function ConversationStarterCard({
  starter,
  onDismiss,
  onEngaged,
  language = "en",
}: ConversationStarterCardProps) {
  const t = CONV_LABELS[(language in CONV_LABELS ? language : "en") as keyof typeof CONV_LABELS];
  const [showFollowUp, setShowFollowUp] = useState(false);

  const toneColor = {
    playful: "from-pink-500/10 to-rose-500/5 border-pink-500/20",
    reflective: "from-purple-500/10 to-indigo-500/5 border-purple-500/20",
    curious: "from-amber-500/10 to-orange-500/5 border-amber-500/20",
    intimate: "from-rose-500/10 to-red-500/5 border-rose-500/20",
    debate: "from-blue-500/10 to-cyan-500/5 border-blue-500/20",
  }[starter.tone] || "from-pink-500/10 to-rose-500/5 border-pink-500/20";

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.95 }}
      transition={{ type: "spring", damping: 25, stiffness: 200 }}
      className={`w-full max-w-sm mx-auto rounded-2xl border bg-gradient-to-br ${toneColor} p-5 shadow-lg`}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-4 h-4 text-rose-500" />
          <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
            {t.between}
          </span>
        </div>
        <button
          onClick={onDismiss}
          className="p-1 rounded-full hover:bg-muted/50 transition-colors"
          aria-label="Dismiss"
        >
          <X className="w-3.5 h-3.5 text-muted-foreground" />
        </button>
      </div>

      {/* Prompt */}
      <p className="text-base text-foreground leading-relaxed font-medium mb-4">
        {starter.prompt}
      </p>

      {/* Follow-up */}
      <AnimatePresence>
        {showFollowUp && starter.followUp && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="text-sm text-muted-foreground italic mb-3"
          >
            {starter.followUp}
          </motion.p>
        )}
      </AnimatePresence>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => {
            if (starter.followUp && !showFollowUp) {
              setShowFollowUp(true);
            }
            onEngaged?.();
          }}
          className="flex-1 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-sm font-medium transition-colors flex items-center justify-center gap-1.5"
        >
          <Heart className="w-3.5 h-3.5" />
          {t.talkAboutIt}
        </button>
        <button
          onClick={onDismiss}
          className="py-2.5 px-4 rounded-xl text-muted-foreground hover:text-foreground text-sm transition-colors"
        >
          {t.skip}
        </button>
      </div>
    </motion.div>
  );
}

// =============================================================================
// 2. SHARED FAVORITES PANEL
// =============================================================================

export interface SharedFavoritesPanelProps {
  /** The shared wall data */
  wall: SharedFavoritesWall;
  /** Partner 1 display name */
  partner1Name: string;
  /** Partner 2 display name */
  partner2Name: string;
  /** Language */
  language?: string;
  /** Whether panel is expanded */
  expanded?: boolean;
  /** Toggle expand */
  onToggle?: () => void;
}

const WALL_LABELS = {
  en: {
    title: "Our Wall",
    empty: "Save moments together — tap the heart at any stop",
    bothLoved: "You both loved this",
    count: "{n} saved",
  },
  es: {
    title: "Nuestro Muro",
    empty: "Guarden momentos juntos — toca el corazón en cualquier parada",
    bothLoved: "Ambos amaron esto",
    count: "{n} guardados",
  },
  he: {
    title: "הקיר שלנו",
    empty: "שמרו רגעות ביחד — לחצו על הלב בכל תחנה",
    bothLoved: "שניכם אהבתם את זה",
    count: "{n} נשמרו",
  },
} as const;

export function SharedFavoritesPanel({
  wall,
  partner1Name,
  partner2Name,
  language = "en",
  expanded = false,
  onToggle,
}: SharedFavoritesPanelProps) {
  const t = WALL_LABELS[(language in WALL_LABELS ? language : "en") as keyof typeof WALL_LABELS];

  return (
    <div className="w-full max-w-sm mx-auto">
      {/* Toggle header */}
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between py-2 px-1 text-left"
      >
        <div className="flex items-center gap-2">
          <Bookmark className="w-4 h-4 text-rose-500" />
          <span className="text-sm font-medium text-foreground">{t.title}</span>
          <span className="text-xs text-muted-foreground">
            {t.count.replace("{n}", String(wall.favorites.length))}
          </span>
        </div>
        {expanded
          ? <ChevronUp className="w-4 h-4 text-muted-foreground" />
          : <ChevronDown className="w-4 h-4 text-muted-foreground" />
        }
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            {wall.favorites.length === 0 ? (
              <p className="text-xs text-muted-foreground italic text-center py-4">
                {t.empty}
              </p>
            ) : (
              <div className="space-y-2 pt-2 pb-3 max-h-64 overflow-y-auto">
                {wall.favorites.map((fav) => (
                  <FavoriteItem
                    key={fav.id}
                    favorite={fav}
                    bothLovedLabel={t.bothLoved}
                  />
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function FavoriteItem({ favorite, bothLovedLabel }: { favorite: SharedFavorite; bothLovedLabel: string }) {
  const REACTION_EMOJI: Record<string, string> = {
    heart: "❤️",
    wow: "✨",
    think: "🤔",
    laugh: "😄",
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: favorite.savedBy === "partner1" ? -8 : 8 }}
      animate={{ opacity: 1, x: 0 }}
      className={`p-3 rounded-xl border ${
        favorite.lovedByBoth
          ? "bg-rose-500/5 border-rose-500/20"
          : favorite.savedBy === "partner1"
            ? "bg-muted/20 border-border ml-0 mr-8"
            : "bg-muted/20 border-border ml-8 mr-0"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground truncate">{favorite.stopTitle}</p>
          <p className="text-[11px] text-muted-foreground">
            {favorite.savedByName}
            {favorite.reaction && ` ${REACTION_EMOJI[favorite.reaction] || ""}`}
          </p>
          {favorite.note && (
            <p className="text-xs text-foreground/80 mt-1 italic">&ldquo;{favorite.note}&rdquo;</p>
          )}
        </div>
        {favorite.lovedByBoth && (
          <span className="shrink-0 text-[9px] px-1.5 py-0.5 rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-400 font-medium">
            {bothLovedLabel}
          </span>
        )}
      </div>
    </motion.div>
  );
}

// =============================================================================
// 3. OUR EVENING CARD (Shareable Souvenir)
// =============================================================================

export interface OurEveningCardProps {
  /** Souvenir data */
  souvenir: OurEveningSouvenir;
  /** Share handler */
  onShare?: () => void;
  /** Close handler */
  onClose?: () => void;
}

export function OurEveningCard({ souvenir, onShare, onClose }: OurEveningCardProps) {
  const labels = langRecord({
    en: { highlights: "Our highlights", together: "We both loved", share: "Share this evening", conversation: "A moment between us" },
    es: { highlights: "Nuestros momentos", together: "Ambos amamos", share: "Compartir esta noche", conversation: "Un momento entre nosotros" },
    he: { highlights: "הרגעים שלנו", together: "שניכם אהבתם", share: "שתפו את הערב", conversation: "רגע בינינו" },
  })[(souvenir.language in { en: 1, es: 1, he: 1 } ? souvenir.language : "en") as Language];

  const isRTL = souvenir.language === "he";

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 20 }}
        animate={{ y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-gradient-to-br from-rose-50 via-white to-amber-50 dark:from-rose-950/80 dark:via-background dark:to-amber-950/40 rounded-3xl shadow-2xl overflow-hidden"
        dir={isRTL ? "rtl" : "ltr"}
      >
        {/* Header */}
        <div className="relative p-6 pb-4 text-center">
          {onClose && (
            <button
              onClick={onClose}
              className="absolute top-4 right-4 p-1 rounded-full hover:bg-muted/50 transition-colors"
            >
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          )}

          <Sparkles className="w-6 h-6 text-rose-500 mx-auto mb-2" />

          <h2 className="text-xl font-bold text-foreground">
            {souvenir.language === "es"
              ? `Nuestra noche en ${souvenir.museumName}`
              : souvenir.language === "he"
                ? `הערב שלנו ב${souvenir.museumName}`
                : `Our Evening at ${souvenir.museumName}`}
          </h2>

          <p className="text-sm text-muted-foreground mt-1">
            {souvenir.visitDateFormatted}
          </p>

          <div className="flex items-center justify-center gap-3 mt-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Heart className="w-3 h-3 text-rose-500" />
              {souvenir.partner1Name} & {souvenir.partner2Name}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {souvenir.durationMin} min
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {souvenir.stopsVisited} stops
            </span>
          </div>
        </div>

        {/* Highlights */}
        {souvenir.highlights.length > 0 && (
          <div className="px-6 pb-3">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-2">
              {labels.highlights}
            </p>
            <div className="space-y-1.5">
              {souvenir.highlights.map((h, i) => (
                <div key={i} className="flex items-center gap-2 text-sm">
                  <Star className="w-3 h-3 text-amber-500 shrink-0" />
                  <span className="text-foreground truncate">{h.title}</span>
                  <span className="text-[10px] text-muted-foreground shrink-0">— {h.savedBy}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Mutual favorites */}
        {souvenir.mutualFavorites.length > 0 && (
          <div className="px-6 pb-3">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-2">
              {labels.together}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {souvenir.mutualFavorites.map((title, i) => (
                <span key={i} className="px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-medium">
                  ❤️ {title}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Conversation moment */}
        {souvenir.favoriteConversation && (
          <div className="px-6 pb-3">
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-2">
              {labels.conversation}
            </p>
            <p className="text-sm text-foreground/80 italic">
              &ldquo;{souvenir.favoriteConversation.prompt}&rdquo;
            </p>
          </div>
        )}

        {/* Closing line */}
        <div className="px-6 pt-2 pb-4">
          <div className="h-px bg-gradient-to-r from-transparent via-rose-500/20 to-transparent mb-4" />
          <p className="text-center text-sm text-foreground/70 italic leading-relaxed">
            {souvenir.closingLine}
          </p>
        </div>

        {/* Share button */}
        {onShare && (
          <div className="px-6 pb-6">
            <button
              onClick={onShare}
              className="w-full py-3 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-medium text-sm transition-colors flex items-center justify-center gap-2"
            >
              <Share2 className="w-4 h-4" />
              {labels.share}
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

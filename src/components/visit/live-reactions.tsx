"use client";

/**
 * =============================================================================
 * LIVE REACTIONS COMPONENT
 * =============================================================================
 *
 * Solo mode: Record emotional reactions at each stop via emoji taps.
 * Group mode: Show floating emoji bubbles from all group members.
 *
 * Reactions: ❤️ 🤔 😮 😢 😡
 * These are FEELINGS, not ratings — they feed into post-tour summaries
 * and future tour calibration.
 */

import React, { useState, useCallback, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type {
  EmojiReaction,
  LiveReaction,
} from "@/lib/group/shared-interactions";

// =============================================================================
// TYPES
// =============================================================================

export interface LiveReactionsProps {
  /** Current stop index */
  stopIndex: number;
  /** Whether in group mode */
  isGroupMode: boolean;
  /** Group reactions from other members (group mode) */
  groupReactions?: LiveReaction[];
  /** Called when user taps an emoji */
  onReact: (emoji: EmojiReaction) => void;
  /** Summary text (e.g. "3 of 4 people loved this stop") */
  groupSummary?: string;
  /** Language for labels */
  language?: string;
}

/** Deterministic value in [0, 1) derived from an id (stable across renders). */
function stableUnitValue(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return (hash % 1000) / 1000;
}

export interface FloatingBubble {
  id: string;
  emoji: EmojiReaction;
  name: string;
  color: string;
  x: number;
  delay: number;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const EMOJI_OPTIONS: EmojiReaction[] = ["❤️", "🤔", "😮", "😢", "😡"];

const REACTION_LABELS: Record<string, Record<EmojiReaction, string>> = {
  en: { "❤️": "Love", "🤔": "Thinking", "😮": "Wow", "😢": "Moved", "😡": "Intense" },
  es: { "❤️": "Amor", "🤔": "Pensando", "😮": "Wow", "😢": "Emoción", "😡": "Intenso" },
  he: { "❤️": "אהבה", "🤔": "חושב", "😮": "וואו", "😢": "מרגש", "😡": "עוצמתי" },
};

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function LiveReactions({
  stopIndex,
  isGroupMode,
  groupReactions = [],
  onReact,
  groupSummary,
  language = "en",
}: LiveReactionsProps) {
  const [selectedEmoji, setSelectedEmoji] = useState<EmojiReaction | null>(null);
  // Number of group reactions whose bubble has already floated away.
  const [expiredCount, setExpiredCount] = useState(0);
  const labels = REACTION_LABELS[language] || REACTION_LABELS.en;

  // Reset on stop change
  const [prevStopIndex, setPrevStopIndex] = useState(stopIndex);
  if (prevStopIndex !== stopIndex) {
    setPrevStopIndex(stopIndex);
    setSelectedEmoji(null);
  }

  // Floating bubbles: one per group reaction that has not expired yet
  const bubbles = useMemo<FloatingBubble[]>(() => {
    if (!isGroupMode) return [];
    return groupReactions.slice(expiredCount).map((r, i) => ({
      id: r.id,
      emoji: r.emoji,
      name: r.participantName,
      color: r.avatarColor,
      x: 20 + stableUnitValue(r.id) * 60,
      delay: i * 0.15,
    }));
  }, [groupReactions, isGroupMode, expiredCount]);

  // Bubbles float for 3 s after the latest reaction arrives
  const reactionCount = groupReactions.length;
  useEffect(() => {
    if (!isGroupMode || reactionCount <= expiredCount) return;
    const timer = setTimeout(() => {
      setExpiredCount((c) => Math.max(c, reactionCount));
    }, 3000);
    return () => clearTimeout(timer);
  }, [reactionCount, isGroupMode, expiredCount]);

  const handleReact = useCallback(
    (emoji: EmojiReaction) => {
      setSelectedEmoji(emoji);
      onReact(emoji);
    },
    [onReact],
  );

  return (
    <div className="relative" data-testid="live-reactions">
      {/* Floating bubbles (group mode) */}
      {isGroupMode && (
        <div className="fixed inset-0 pointer-events-none z-40 overflow-hidden">
          <AnimatePresence>
            {bubbles.map((bubble) => (
              <motion.div
                key={bubble.id}
                initial={{ opacity: 0, y: 100, x: `${bubble.x}%`, scale: 0.5 }}
                animate={{ opacity: 1, y: -50, scale: 1 }}
                exit={{ opacity: 0, y: -150, scale: 0.3 }}
                transition={{
                  duration: 2.5,
                  delay: bubble.delay,
                  ease: "easeOut",
                }}
                className="absolute bottom-0"
                style={{ left: `${bubble.x}%` }}
              >
                <div className="flex flex-col items-center gap-0.5">
                  <span className="text-2xl">{bubble.emoji}</span>
                  <span
                    className="text-[9px] font-medium px-1.5 py-0.5 rounded-full text-white"
                    style={{ backgroundColor: bubble.color }}
                  >
                    {bubble.name}
                  </span>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Group summary */}
      {isGroupMode && groupSummary && (
        <motion.div
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center text-xs text-muted-foreground mb-2"
        >
          {groupSummary}
        </motion.div>
      )}

      {/* Emoji bar */}
      <div className="flex items-center justify-center gap-1.5">
        {EMOJI_OPTIONS.map((emoji) => {
          const isSelected = selectedEmoji === emoji;

          return (
            <motion.button
              key={emoji}
              whileTap={{ scale: 0.85 }}
              animate={isSelected ? { scale: 1.2 } : { scale: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 15 }}
              onClick={() => handleReact(emoji)}
              className={`
                relative flex flex-col items-center gap-0.5 p-2 rounded-xl transition-colors
                ${isSelected
                  ? "bg-foreground/10 ring-2 ring-foreground/20"
                  : "hover:bg-muted/50 active:bg-muted"
                }
              `}
              aria-label={labels[emoji]}
            >
              <span className="text-xl leading-none">{emoji}</span>
              <span className="text-[9px] text-muted-foreground leading-none">
                {labels[emoji]}
              </span>

              {isSelected && (
                <motion.div
                  layoutId="reaction-indicator"
                  className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-rose-500"
                  initial={false}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                />
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

// =============================================================================
// HELPER: Generate group summary text
// =============================================================================

export function generateGroupReactionSummary(
  reactions: LiveReaction[],
  stopIndex: number,
  totalParticipants: number,
  language: string = "en",
): string | undefined {
  const stopReactions = reactions.filter((r) => r.stopIndex === stopIndex);
  if (stopReactions.length < 2) return undefined;

  const loveCount = stopReactions.filter((r) => r.emoji === "❤️").length;
  const templates: Record<string, { loved: string; reacted: string }> = {
    en: {
      loved: `${loveCount} of ${totalParticipants} people loved this stop`,
      reacted: `${stopReactions.length} of ${totalParticipants} people reacted to this stop`,
    },
    es: {
      loved: `${loveCount} de ${totalParticipants} personas amaron esta parada`,
      reacted: `${stopReactions.length} de ${totalParticipants} personas reaccionaron`,
    },
    he: {
      loved: `${loveCount} מתוך ${totalParticipants} אהבו את התחנה הזו`,
      reacted: `${stopReactions.length} מתוך ${totalParticipants} הגיבו לתחנה`,
    },
  };

  const t = templates[language] || templates.en;
  return loveCount >= 2 ? t.loved : t.reacted;
}

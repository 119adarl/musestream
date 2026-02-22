"use client";

/**
 * =============================================================================
 * AFTER-DARK UI — Evening atmosphere, event overlays, social pulse
 * =============================================================================
 *
 * Five components:
 *   1. AFTER DARK BANNER    — Event detection banner on start/visit pages
 *   2. EVENT CARD           — Full event detail card with schedule + theme
 *   3. THEMED TOUR OVERLAY  — Curated themed stop list with narrative thread
 *   4. SOCIAL PULSE PANEL   — Live reactions, trending stops, attendee quotes
 *   5. ATMOSPHERE INDICATOR — Subtle time-of-day / mood indicator
 *
 * Design: Dark, warm, intimate. Gold/amber accents on deep charcoal.
 * Animations are slow and subtle — matching the evening pace.
 * =============================================================================
 */

import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Moon,
  Star,
  Music,
  Wine,
  Heart,
  Sparkles,
  Clock,
  MapPin,
  Users,
  MessageCircle,
  ChevronDown,
  ChevronUp,
  X,
  Zap,
} from "lucide-react";
import type {
  MuseumEvent,
  AfterDarkSession,
  ThemedOverlay,
  ThemedStop,
  SocialPulseEntry,
  AtmosphereLevel,
} from "@/lib/after-dark-engine";

// =============================================================================
// 1. AFTER DARK BANNER — Event detection notice
// =============================================================================

export interface AfterDarkBannerProps {
  session: AfterDarkSession;
  onExploreTour: () => void;
  onDismiss: () => void;
}

export function AfterDarkBanner({
  session,
  onExploreTour,
  onDismiss,
}: AfterDarkBannerProps) {
  if (!session.active) return null;

  const event = session.event;
  const hasTheme = event?.theme != null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
      className="w-full px-4 py-3 bg-gradient-to-r from-stone-900 via-stone-800 to-stone-900 border-b border-amber-900/30"
    >
      <div className="flex items-start gap-3">
        {/* Moon icon with glow */}
        <div className="relative flex-shrink-0 mt-0.5">
          <Moon className="w-5 h-5 text-amber-400" />
          <div className="absolute inset-0 w-5 h-5 bg-amber-400/20 rounded-full blur-sm" />
        </div>

        <div className="flex-1 min-w-0">
          {event ? (
            <>
              <p className="text-sm font-medium text-amber-100">
                {event.title}
              </p>
              <p className="text-xs text-stone-400 mt-0.5">
                {event.subtitle}
              </p>
              {hasTheme && (
                <p className="text-[11px] text-amber-500/80 mt-1 italic">
                  Tonight&apos;s theme: &ldquo;{event.theme!.title}&rdquo;
                </p>
              )}
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-amber-100">
                After Dark Mode
              </p>
              <p className="text-xs text-stone-400 mt-0.5">
                The galleries are quieter now. A different experience awaits.
              </p>
            </>
          )}

          {/* Tags */}
          <div className="flex items-center gap-2 mt-2">
            {event?.hasLiveMusic && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-900/40 text-amber-300 text-[10px]">
                <Music className="w-2.5 h-2.5" /> Live music
              </span>
            )}
            {event?.hasBar && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-900/40 text-amber-300 text-[10px]">
                <Wine className="w-2.5 h-2.5" /> Bar
              </span>
            )}
            {session.hoursRemaining > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-stone-700/60 text-stone-300 text-[10px]">
                <Clock className="w-2.5 h-2.5" /> {session.hoursRemaining}h left
              </span>
            )}
          </div>
        </div>

        {/* CTA + dismiss */}
        <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
          <button
            onClick={onDismiss}
            className="p-1 text-stone-500 hover:text-stone-300 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
          {hasTheme && (
            <button
              onClick={onExploreTour}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-medium rounded-full transition-colors"
            >
              Explore theme
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

// =============================================================================
// 2. EVENT CARD — Full event detail
// =============================================================================

export interface EventCardProps {
  event: MuseumEvent;
  onStartThemedTour?: () => void;
}

export function EventCard({ event, onStartThemedTour }: EventCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      className="w-full rounded-2xl bg-gradient-to-b from-stone-900 to-stone-950 border border-amber-900/20 overflow-hidden"
    >
      {/* Header with gradient */}
      <div className="px-5 pt-5 pb-4 bg-gradient-to-r from-amber-950/40 via-transparent to-amber-950/40">
        <div className="flex items-center gap-2 mb-2">
          <Moon className="w-4 h-4 text-amber-400" />
          <span className="text-[10px] uppercase tracking-wider text-amber-500 font-medium">
            {event.type.replace("_", " ")}
          </span>
        </div>
        <h3 className="text-lg font-semibold text-amber-50">
          {event.title}
        </h3>
        <p className="text-sm text-stone-400 mt-1">
          {event.subtitle}
        </p>
      </div>

      {/* Schedule */}
      <div className="px-5 py-3 border-t border-stone-800/60">
        <div className="grid grid-cols-3 gap-3">
          <div>
            <p className="text-[10px] text-stone-500 uppercase">Doors</p>
            <p className="text-sm text-stone-200 font-medium">{event.schedule.doorsOpen}</p>
          </div>
          <div>
            <p className="text-[10px] text-stone-500 uppercase">Starts</p>
            <p className="text-sm text-stone-200 font-medium">{event.schedule.eventStart}</p>
          </div>
          <div>
            <p className="text-[10px] text-stone-500 uppercase">Ends</p>
            <p className="text-sm text-stone-200 font-medium">{event.schedule.eventEnd}</p>
          </div>
        </div>
      </div>

      {/* Theme */}
      {event.theme && (
        <div className="px-5 py-3 border-t border-stone-800/60">
          <p className="text-xs text-amber-400 font-medium mb-1">
            Tonight&apos;s theme: &ldquo;{event.theme.title}&rdquo;
          </p>
          <p className="text-xs text-stone-400 leading-relaxed">
            {event.theme.description}
          </p>
        </div>
      )}

      {/* Features */}
      <div className="px-5 py-3 border-t border-stone-800/60 flex items-center gap-3 flex-wrap">
        {event.hasLiveMusic && (
          <span className="inline-flex items-center gap-1.5 text-xs text-stone-300">
            <Music className="w-3.5 h-3.5 text-amber-500" /> Live music
          </span>
        )}
        {event.hasBar && (
          <span className="inline-flex items-center gap-1.5 text-xs text-stone-300">
            <Wine className="w-3.5 h-3.5 text-amber-500" /> Cocktails
          </span>
        )}
        {event.price && (
          <span className="inline-flex items-center gap-1.5 text-xs text-stone-300">
            <Star className="w-3.5 h-3.5 text-amber-500" /> {event.price}
          </span>
        )}
      </div>

      {/* CTA */}
      {event.theme && onStartThemedTour && (
        <div className="px-5 py-4 border-t border-stone-800/60">
          <button
            onClick={onStartThemedTour}
            className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            Start &ldquo;{event.theme.title}&rdquo; tour
          </button>
        </div>
      )}
    </motion.div>
  );
}

// =============================================================================
// 3. THEMED TOUR OVERLAY — Curated stop list
// =============================================================================

export interface ThemedTourOverlayProps {
  overlay: ThemedOverlay;
  currentStopIndex: number;
  onSelectStop: (index: number) => void;
  onClose: () => void;
}

export function ThemedTourOverlay({
  overlay,
  currentStopIndex,
  onSelectStop,
  onClose,
}: ThemedTourOverlayProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 40 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="fixed inset-x-0 bottom-0 z-50 max-h-[70vh] bg-gradient-to-b from-stone-900 to-stone-950 rounded-t-3xl border-t border-amber-900/30 overflow-hidden flex flex-col"
    >
      {/* Handle */}
      <div className="flex justify-center pt-2 pb-1">
        <div className="w-10 h-1 rounded-full bg-stone-700" />
      </div>

      {/* Header */}
      <div className="px-5 pt-2 pb-3 flex items-center justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-amber-500 font-medium">
            Tonight&apos;s curated tour
          </p>
          <h3 className="text-base font-semibold text-amber-50 mt-0.5">
            &ldquo;{overlay.theme.title}&rdquo;
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-stone-500">
            ~{overlay.estimatedMinutes} min
          </span>
          <button
            onClick={onClose}
            className="p-1.5 text-stone-400 hover:text-stone-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Narrative thread */}
      <div className="px-5 py-2">
        <p className="text-xs text-stone-400 leading-relaxed italic">
          {overlay.theme.narrativeThread}
        </p>
      </div>

      {/* Stop list */}
      <div className="flex-1 overflow-y-auto px-5 py-2 space-y-2">
        {overlay.stops.map((stop, idx) => (
          <button
            key={stop.artworkId}
            onClick={() => onSelectStop(idx)}
            className={`w-full flex items-center gap-3 p-3 rounded-xl text-left transition-all ${
              idx === currentStopIndex
                ? "bg-amber-900/30 border border-amber-700/40"
                : idx < currentStopIndex
                  ? "bg-stone-800/30 border border-stone-800/30 opacity-60"
                  : "bg-stone-800/20 border border-stone-800/20 hover:bg-stone-800/40"
            }`}
          >
            {/* Order number */}
            <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold ${
              idx === currentStopIndex
                ? "bg-amber-600 text-white"
                : idx < currentStopIndex
                  ? "bg-stone-700 text-stone-400"
                  : "bg-stone-800 text-stone-400"
            }`}>
              {stop.order}
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-sm text-stone-200 truncate">
                {stop.artworkId}
              </p>
              <p className="text-[10px] text-amber-500/70 mt-0.5 truncate">
                {stop.themeConnection}
              </p>
            </div>

            {idx === currentStopIndex && (
              <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse flex-shrink-0" />
            )}
          </button>
        ))}
      </div>
    </motion.div>
  );
}

// =============================================================================
// 4. SOCIAL PULSE PANEL — Live event reactions
// =============================================================================

export interface SocialPulsePanelProps {
  eventId: string;
  currentStopId: string;
  stopEntry: SocialPulseEntry | null;
  activeAttendees: number;
  trending: string[];
  onReact: (type: "love" | "moved" | "surprised" | "inspired") => void;
  onSubmitQuote: (quote: string) => void;
}

const REACTION_EMOJIS: Record<string, { emoji: string; label: string }> = {
  love: { emoji: "\u2764\uFE0F", label: "Love" },
  moved: { emoji: "\u{1F979}", label: "Moved" },
  surprised: { emoji: "\u{1F62E}", label: "Wow" },
  inspired: { emoji: "\u2728", label: "Inspired" },
};

export function SocialPulsePanel({
  eventId,
  currentStopId,
  stopEntry,
  activeAttendees,
  trending,
  onReact,
  onSubmitQuote,
}: SocialPulsePanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [quoteText, setQuoteText] = useState("");
  const [justReacted, setJustReacted] = useState<string | null>(null);

  const handleReact = (type: "love" | "moved" | "surprised" | "inspired") => {
    onReact(type);
    setJustReacted(type);
    setTimeout(() => setJustReacted(null), 1500);
  };

  const handleSubmitQuote = () => {
    if (!quoteText.trim()) return;
    onSubmitQuote(quoteText.trim());
    setQuoteText("");
  };

  return (
    <div className="w-full rounded-xl bg-stone-900/80 border border-stone-800/50 overflow-hidden">
      {/* Compact header */}
      <button
        onClick={() => setExpanded(prev => !prev)}
        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-stone-800/40 transition-colors"
      >
        <Users className="w-3.5 h-3.5 text-amber-500" />
        <span className="text-xs text-stone-300 flex-1 text-left">
          {activeAttendees} people at this event
        </span>
        {stopEntry && stopEntry.loveCount > 0 && (
          <span className="text-xs text-amber-400">
            {stopEntry.loveCount} {"\u2764\uFE0F"}
          </span>
        )}
        {expanded ? (
          <ChevronUp className="w-3 h-3 text-stone-500" />
        ) : (
          <ChevronDown className="w-3 h-3 text-stone-500" />
        )}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            {/* Reaction buttons */}
            <div className="px-4 py-3 border-t border-stone-800/40">
              <p className="text-[10px] text-stone-500 uppercase tracking-wide mb-2">
                How does this make you feel?
              </p>
              <div className="flex items-center gap-2">
                {Object.entries(REACTION_EMOJIS).map(([type, { emoji, label }]) => {
                  const count = stopEntry?.reactions.find(r => r.type === type)?.count || 0;
                  return (
                    <button
                      key={type}
                      onClick={() => handleReact(type as "love" | "moved" | "surprised" | "inspired")}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-full border transition-all text-xs ${
                        justReacted === type
                          ? "bg-amber-600/20 border-amber-600/40 scale-110"
                          : "bg-stone-800/40 border-stone-700/40 hover:border-amber-700/40"
                      }`}
                    >
                      <span>{emoji}</span>
                      {count > 0 && (
                        <span className="text-stone-400">{count}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Trending */}
            {trending.length > 0 && (
              <div className="px-4 py-2 border-t border-stone-800/40">
                <p className="text-[10px] text-stone-500 uppercase tracking-wide mb-1.5">
                  Trending tonight
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {trending.slice(0, 3).map((id, idx) => (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-900/30 text-amber-300 text-[10px]"
                    >
                      <Zap className="w-2.5 h-2.5" />
                      #{idx + 1} {id}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Quick quote */}
            <div className="px-4 py-3 border-t border-stone-800/40">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={quoteText}
                  onChange={(e) => setQuoteText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSubmitQuote()}
                  placeholder="Share a thought..."
                  maxLength={200}
                  className="flex-1 text-xs bg-stone-800/60 border border-stone-700/40 rounded-lg px-3 py-2 text-stone-200 placeholder-stone-500 focus:outline-none focus:border-amber-700/40"
                />
                <button
                  onClick={handleSubmitQuote}
                  disabled={!quoteText.trim()}
                  className="p-2 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:bg-stone-700 disabled:text-stone-500 text-white transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// =============================================================================
// 5. ATMOSPHERE INDICATOR — Subtle time-of-day / mood
// =============================================================================

export interface AtmosphereIndicatorProps {
  level: AtmosphereLevel;
  timeOfDay: string;
  eventTitle?: string;
}

export function AtmosphereIndicator({
  level,
  timeOfDay,
  eventTitle,
}: AtmosphereIndicatorProps) {
  if (level === "daytime") return null;

  const styles: Record<string, { icon: React.ReactNode; bg: string; text: string; label: string }> = {
    twilight: {
      icon: <Moon className="w-3 h-3" />,
      bg: "bg-indigo-950/30",
      text: "text-indigo-300",
      label: "Golden hour",
    },
    after_dark: {
      icon: <Moon className="w-3 h-3" />,
      bg: "bg-stone-900/60",
      text: "text-amber-300",
      label: "After dark",
    },
    late_night: {
      icon: <Star className="w-3 h-3" />,
      bg: "bg-stone-950/80",
      text: "text-amber-200",
      label: "Late night",
    },
  };

  const style = styles[level] || styles.after_dark;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full ${style.bg} ${style.text} text-[10px] font-medium`}
    >
      {style.icon}
      <span>{eventTitle || style.label}</span>
    </motion.div>
  );
}

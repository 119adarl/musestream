"use client";

/**
 * Couple / Date Mode Controls — extracted from visit/page.tsx (L2505-2653).
 * Contains:
 *   - Conversation starter card between stops
 *   - Save moment / Speaker toggle row
 *   - Shared favorites wall
 *   - Speaker etiquette warning
 *   - Mid-tour adjust (Shorten / Deepen)
 *   - "Join my tour" link
 *   - "Our Evening" souvenir button
 */

import type { Language } from "@/lib/i18n/languages";
import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Heart, Headphones, Volume1, Timer, Layers, Sparkles } from "lucide-react";
import {
  ConversationStarterCard,
  SharedFavoritesPanel,
} from "@/components/couple-experience";
import type { ConversationStarter, SharedFavorite } from "@/lib/couple-experience";

function haptic(pattern: number | number[] = 30) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
}

interface SharedWall {
  partner1Picks: SharedFavorite[];
  partner2Picks: SharedFavorite[];
  commonPicks: SharedFavorite[];
  timeline: SharedFavorite[];
}

interface CoupleControlsProps {
  language: string;
  vl: Record<string, string>;
  isPlaying: boolean;
  currentStop: { id: string; title: string } | null;
  currentStopIndex: number;
  visitPlan: { id: string; stops: unknown[]; museumName: string; museumId: string } | null;
  hasNextStop: boolean;
  // Conversation starters
  activeConvStarter: ConversationStarter | null;
  setActiveConvStarter: (v: ConversationStarter | null) => void;
  engagedConversations: ConversationStarter[];
  setEngagedConversations: React.Dispatch<React.SetStateAction<ConversationStarter[]>>;
  // Save moment
  saveMoment: (reaction?: string) => void;
  justSaved: boolean;
  // Audio mode
  audioMode: "headphones" | "speaker";
  setAudioMode: (v: "headphones" | "speaker") => void;
  showSpeakerWarning: boolean;
  setShowSpeakerWarning: (v: boolean) => void;
  // Shared wall
  sharedWall: SharedWall;
  showSharedWall: boolean;
  setShowSharedWall: React.Dispatch<React.SetStateAction<boolean>>;
  couplePartnerName: string;
  // Favorites
  sharedFavorites: SharedFavorite[];
  // Navigation
  jumpToStop: (idx: number) => void;
  speakCurrentStop: () => void;
  // Tour sharing
  copyJoinUrl: (params: {
    museumId: string;
    visitPlanId: string;
    stopIndex: number;
    language: string;
    guideCharacter: string;
  }) => void;
  joinLinkCopied: boolean;
  museumId: string;
  // Our Evening
  showOurEvening: boolean;
  setShowOurEvening: (v: boolean) => void;
}

export function CoupleControls({
  language,
  vl,
  isPlaying,
  currentStop,
  currentStopIndex,
  visitPlan,
  hasNextStop,
  activeConvStarter,
  setActiveConvStarter,
  engagedConversations,
  setEngagedConversations,
  saveMoment,
  justSaved,
  audioMode,
  setAudioMode,
  showSpeakerWarning,
  setShowSpeakerWarning,
  sharedWall,
  showSharedWall,
  setShowSharedWall,
  couplePartnerName,
  sharedFavorites,
  jumpToStop,
  speakCurrentStop,
  copyJoinUrl,
  joinLinkCopied,
  museumId,
  showOurEvening,
  setShowOurEvening,
}: CoupleControlsProps) {
  return (
    <>
      {/* ── Couple experience: conversation starter between stops ──── */}
      <AnimatePresence>
        {activeConvStarter && !isPlaying && (
          <ConversationStarterCard
            starter={activeConvStarter}
            language={language}
            onDismiss={() => setActiveConvStarter(null)}
            onEngaged={() => {
              setEngagedConversations(prev => [...prev, activeConvStarter]);
              setActiveConvStarter(null);
            }}
          />
        )}
      </AnimatePresence>

      {/* ── Couple / shared controls row ──────────────────────────── */}
      <div className="flex items-center gap-2 pt-1">
        {/* Save this moment — with heart reaction for couple mode */}
        <button
          onClick={() => saveMoment("heart")}
          disabled={!currentStop}
          className={`flex-1 py-2 min-h-[44px] text-sm transition-colors flex items-center justify-center gap-1.5 rounded-xl disabled:opacity-30 disabled:pointer-events-none ${
            justSaved
              ? "text-rose-500 bg-rose-500/10"
              : "text-muted-foreground hover:text-foreground"
          }`}
          aria-label={vl.saveMoment}
        >
          <Heart className={`w-4 h-4 ${justSaved ? "fill-rose-500" : ""}`} />
          {justSaved ? vl.momentSaved : vl.saveMoment}
        </button>

        {/* Speaker / Headphones toggle */}
        <button
          onClick={() => {
            if (audioMode === "headphones") {
              setAudioMode("speaker");
              setShowSpeakerWarning(true);
              setTimeout(() => setShowSpeakerWarning(false), 4000);
            } else {
              setAudioMode("headphones");
              setShowSpeakerWarning(false);
            }
            haptic();
          }}
          className="flex-1 py-2 min-h-[44px] text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5 rounded-xl"
          aria-label={audioMode === "headphones" ? vl.headphonesMode : vl.speakerMode}
        >
          {audioMode === "headphones" ? (
            <><Headphones className="w-4 h-4" />{vl.headphonesMode}</>
          ) : (
            <><Volume1 className="w-4 h-4" />{vl.speakerMode}</>
          )}
        </button>
      </div>

      {/* Shared favorites wall (couple mode) */}
      <SharedFavoritesPanel
        wall={sharedWall as any}
        partner1Name={typeof window !== "undefined" ? sessionStorage.getItem("visitorName") || "You" : "You"}
        partner2Name={couplePartnerName || (language === "es" ? "Pareja" : language === "he" ? "\u05d1\u05df/\u05d1\u05ea \u05d4\u05d6\u05d5\u05d2" : "Partner")}
        language={language}
        expanded={showSharedWall}
        onToggle={() => setShowSharedWall(prev => !prev)}
      />

      {/* Speaker etiquette warning — auto-dismiss */}
      <AnimatePresence>
        {showSpeakerWarning && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="text-xs text-amber-600 dark:text-amber-400 text-center px-4"
          >
            {vl.speakerWarning}
          </motion.p>
        )}
      </AnimatePresence>

      {/* Mid-tour adjust — Shorten / Deepen (couple or anyone) */}
      {visitPlan && currentStopIndex < (visitPlan.stops.length - 2) && (
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              // Shorten: skip to last 2 stops
              const remaining = visitPlan.stops.length - currentStopIndex;
              if (remaining > 3) {
                const target = visitPlan.stops.length - 2;
                jumpToStop(target);
                haptic();
              }
            }}
            className="flex-1 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1 rounded-lg"
          >
            <Timer className="w-3.5 h-3.5" />
            {vl.shortenTour}
          </button>
          <button
            onClick={() => {
              // Deepen: replay current stop with longer narration
              speakCurrentStop();
              haptic();
            }}
            className="flex-1 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1 rounded-lg"
          >
            <Layers className="w-3.5 h-3.5" />
            {vl.deepenTour}
          </button>
        </div>
      )}

      {/* Join my tour — copy a link for the second device */}
      {visitPlan && (
        <button
          onClick={() => {
            const character = typeof window !== "undefined"
              ? sessionStorage.getItem("guideCharacter") || "warm"
              : "warm";
            copyJoinUrl({
              museumId,
              visitPlanId: visitPlan.id,
              stopIndex: currentStopIndex,
              language,
              guideCharacter: character,
            });
            haptic();
          }}
          className="w-full py-1.5 text-xs text-muted-foreground/60 hover:text-muted-foreground transition-colors text-center flex items-center justify-center gap-1"
        >
          <Heart className="w-3 h-3" />
          {joinLinkCopied ? (language === "es" ? "Enlace copiado" : language === "he" ? "\u05d4\u05e7\u05d9\u05e9\u05d5\u05e8 \u05d4\u05d5\u05e2\u05ea\u05e7" : "Link copied!") : vl.joinTour}
        </button>
      )}

      {/* "Our Evening" souvenir — show at end of tour */}
      {visitPlan && !hasNextStop && sharedFavorites.length > 0 && (
        <button
          onClick={() => setShowOurEvening(true)}
          className="w-full py-3 mt-1 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 text-white font-medium text-sm transition-all hover:from-rose-600 hover:to-pink-600 flex items-center justify-center gap-2 shadow-lg shadow-rose-500/20"
        >
          <Sparkles className="w-4 h-4" />
          {language === "es" ? "Nuestra noche" : language === "he" ? "\u05d4\u05e2\u05e8\u05d1 \u05e9\u05dc\u05e0\u05d5" : "Our Evening"}
        </button>
      )}
    </>
  );
}

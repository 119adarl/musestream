"use client";

/**
 * Post-Tour Summary Overlay — extracted from visit/page.tsx (L2044-2186).
 * Full-screen overlay shown after the celebration, containing:
 *   - Visit summary card
 *   - Post-tour feedback
 *   - Personalized recommendations
 *   - Session export + bibliography (scholarly mode)
 *   - Share / Copy recap / Navigation buttons
 */

import React from "react";
import { motion } from "framer-motion";
import { Share2 } from "lucide-react";
import { VisitSummaryCard } from "@/components/visit-summary-card";
import { PostTourRecommendations } from "@/components/post-tour-recommendations";
import { SessionExportButton } from "@/components/session-export";
import { BibliographyExport } from "@/components/scholarly-tools";
import { ShareableCard } from "@/components/shareable-card";
import { TourImageMosaic } from "@/components/visit/tour-image-mosaic";
import { getExportPrivacyNotice } from "@/lib/institutional-config";
import type { Language } from "@/lib/i18n/languages";
import type { VisitSummaryData } from "@/lib/visit-summary";

interface MiniTour {
  title: string;
  stops: Array<{ title: string; reason: string }>;
}

interface InterestProfile {
  topInterests: string[];
  [key: string]: unknown;
}

interface VisitSummary {
  museumName: string;
  duration: number;
  stopsVisited: number;
  totalStops: number;
  averageStopTime: number;
  questionsAsked: number;
  topicsExplored: string[];
  personality: { title: string; emoji: string; description: string };
  memorableFacts: string[];
  language: Language;
}

interface PostTourSummaryOverlayProps {
  postTourSummary: VisitSummaryData;
  language: string;
  isScholarlyMode: boolean;
  socialMode: string;
  visitPlan: {
    id: string;
    museumId: string;
    museumName: string;
    stops: Array<{ id: string; title: string; sectionHint?: string }>;
    estimatedDurationMin: number;
  };
  tourStartedAt: number;
  recommendations: Array<{ title: string; reason: string; score: number }>;
  recommendedMiniTour: MiniTour | null;
  interestProfile: InterestProfile | null;
  recTopInterests: string[];
  shareVisitSummary: VisitSummary | null;
  showShareCard: boolean;
  setShowShareCard: (v: boolean) => void;
  generateShareTextFromSummary: (summary: VisitSummary) => string;
  announce: (msg: string, priority?: "polite" | "assertive") => void;
  onBack: () => void;
  onStartNewTour: () => void;
  onViewHistory: () => void;
  onViewFavorites: () => void;
  onExploreMore: () => void;
  // PostTourFeedback rendered as children to avoid circular deps
  feedbackElement: React.ReactNode;
}

export function PostTourSummaryOverlay({
  postTourSummary,
  language,
  isScholarlyMode,
  socialMode,
  visitPlan,
  tourStartedAt,
  recommendations,
  recommendedMiniTour,
  interestProfile,
  recTopInterests,
  shareVisitSummary,
  showShareCard,
  setShowShareCard,
  generateShareTextFromSummary,
  announce,
  onBack,
  onStartNewTour,
  onViewHistory,
  onViewFavorites,
  onExploreMore,
  feedbackElement,
}: PostTourSummaryOverlayProps) {
  const museumId = visitPlan.museumId;

  return (
    <>
      <motion.div
        key="post-tour-summary"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-background overflow-y-auto"
      >
        <div className="min-h-dvh flex flex-col items-center px-4 py-8 safe-area-top safe-area-bottom">
          <VisitSummaryCard
            summary={postTourSummary}
            language={language as Language}
            onClose={onBack}
            onViewFavorites={() => {
              announce(
                language === "es" ? "Mostrando favoritos"
                  : language === "he" ? "\u05de\u05e6\u05d9\u05d2 \u05de\u05d5\u05e2\u05d3\u05e4\u05d9\u05dd"
                  : "Showing favorites",
              );
            }}
          />

          {/* ── Artwork image mosaic ──────────────────────── */}
          {visitPlan.stops.length > 0 && (
            <div className="w-full max-w-md mt-6">
              <h3 className="text-sm font-medium text-muted-foreground mb-2 px-4">
                {language === "es" ? "Tu recorrido visual" : language === "he" ? "הסיור החזותי שלך" : "Your visual journey"}
              </h3>
              <TourImageMosaic
                stops={visitPlan.stops.map((s, i) => ({
                  id: s.id,
                  title: s.title,
                  imageUrl: (s as Record<string, unknown>).imageUrl as string | undefined,
                  imageUrlSmall: (s as Record<string, unknown>).imageUrlSmall as string | undefined,
                  blurHash: (s as Record<string, unknown>).blurHash as string | undefined,
                  isFavorite: postTourSummary.allStops?.[i]?.isFavorite,
                  order: i + 1,
                }))}
                mode="grid"
              />
            </div>
          )}

          {/* ── Post-tour feedback (quick, optional) ──────────── */}
          {feedbackElement}

          {/* ── Personalized recommendations (what to explore next) ── */}
          {(recommendations.length > 0 || recommendedMiniTour) && (
            <div className="w-full max-w-md mt-6">
              <PostTourRecommendations
                recommendations={recommendations as any}
                miniTour={recommendedMiniTour as any}
                profile={interestProfile as any}
                topInterests={recTopInterests as any}
                museumName={visitPlan.museumName}
                onExploreMore={onExploreMore}
              />
            </div>
          )}

          {/* ── Session export + bibliography (scholarly mode) ────── */}
          {isScholarlyMode && (
            <div className="w-full max-w-md mt-4 space-y-2">
              <div className="flex justify-center">
                <SessionExportButton
                  sessionData={{
                    version: "1.0",
                    exportedAt: new Date(),
                    museum: { id: visitPlan.museumId, name: visitPlan.museumName },
                    tour: {
                      language: language as Language,
                      duration: postTourSummary.totalDurationMin,
                      vibe: postTourSummary.tourVibe || "highlights",
                      socialMode: socialMode,
                      generatedAt: new Date(tourStartedAt),
                    },
                    stops: (postTourSummary.allStops || []).map((s) => ({
                      title: s.title,
                      section: s.section,
                      confidenceScore: s.interestScore,
                      sourceTier: "general" as const,
                      culturalContextShown: false,
                      timeSpent: s.timeSpent,
                      questions: [],
                      rating: s.isFavorite ? "loved" as const : undefined,
                    })),
                    privacyNotice: getExportPrivacyNotice(language as Language),
                  }}
                />
              </div>
              <div className="flex justify-center">
                <BibliographyExport
                  stops={visitPlan.stops as any}
                  museumName={visitPlan.museumName || museumId}
                  museumId={museumId}
                  museumCity=""
                  language={language}
                />
              </div>
            </div>
          )}

          {/* Bottom actions */}
          <div className="w-full max-w-md mt-6 space-y-3">
            {shareVisitSummary && (
              <div className="flex gap-2">
                {/* Copy a short recap to clipboard */}
                <button
                  onClick={async () => {
                    const text = generateShareTextFromSummary(shareVisitSummary);
                    try {
                      await navigator.clipboard.writeText(text);
                      announce(language === "es" ? "Copiado" : language === "he" ? "\u05d4\u05d5\u05e2\u05ea\u05e7" : "Copied!");
                    } catch { /* clipboard not available */ }
                  }}
                  className="flex-1 py-4 rounded-2xl bg-muted text-foreground font-medium hover:bg-muted/80 transition-colors flex items-center justify-center gap-2 min-h-[44px]"
                >
                  {language === "es" ? "Copiar resumen" : language === "he" ? "\u05d4\u05e2\u05ea\u05e7 \u05e1\u05d9\u05db\u05d5\u05dd" : "Copy recap"}
                </button>
                {/* Full shareable card */}
                <button
                  onClick={() => setShowShareCard(true)}
                  className="flex-1 py-4 rounded-2xl bg-[var(--sage)] text-white font-medium hover:bg-[var(--sage)]/90 transition-colors flex items-center justify-center gap-2 min-h-[44px]"
                >
                  <Share2 className="w-5 h-5" />
                  {language === "es" ? "Crear tarjeta" : language === "he" ? "\u05e6\u05d5\u05e8 \u05db\u05e8\u05d8\u05d9\u05e1" : "Share card"}
                </button>
              </div>
            )}
            <button
              onClick={onStartNewTour}
              className="w-full py-4 rounded-2xl bg-[var(--terracotta)] text-white font-medium hover:bg-[var(--terracotta)]/90 transition-colors flex items-center justify-center gap-2 min-h-[44px]"
            >
              {language === "es"
                ? "Iniciar otro recorrido"
                : language === "he"
                  ? "\u05d4\u05ea\u05d7\u05dc \u05e1\u05d9\u05d5\u05e8 \u05e0\u05d5\u05e1\u05e3"
                  : "Start another tour"}
            </button>
            {/* View tour history */}
            <button
              onClick={onViewHistory}
              className="w-full py-3.5 rounded-xl bg-muted/50 text-muted-foreground hover:bg-muted transition-colors flex items-center justify-center gap-2 min-h-[44px]"
            >
              {language === "es"
                ? "Ver mis recorridos"
                : language === "he"
                  ? "\u05d4\u05e1\u05d9\u05d5\u05e8\u05d9\u05dd \u05e9\u05dc\u05d9"
                  : "My tour history"}
            </button>
            <button
              onClick={onBack}
              className="w-full py-3 rounded-xl text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-2 min-h-[44px] text-sm"
            >
              {language === "es"
                ? "Volver al inicio"
                : language === "he"
                  ? "\u05d7\u05d6\u05e8\u05d4 \u05dc\u05d3\u05e3 \u05d4\u05d1\u05d9\u05ea"
                  : "Back to start"}
            </button>
          </div>
        </div>
      </motion.div>

      {/* ShareableCard overlay */}
      {showShareCard && shareVisitSummary && (
        <motion.div
          key="share-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] bg-background overflow-y-auto"
        >
          <div className="min-h-dvh flex flex-col items-center px-4 py-8 safe-area-top safe-area-bottom">
            <ShareableCard
              summary={shareVisitSummary as any}
              onClose={() => setShowShareCard(false)}
            />
          </div>
        </motion.div>
      )}
    </>
  );
}

"use client";

/**
 * Post-Tour Recommendations
 * 
 * Displays personalized recommendations after the tour is complete,
 * showing what to explore next based on interests developed during the visit.
 */

import React from "react";
import { motion } from "framer-motion";
import {
  Sparkles,
  ArrowRight,
  Clock,
  MapPin,
  Star,
  Compass,
  Route,
  BarChart3,
  Heart,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import type { Recommendation, MiniTour, InterestProfile } from "@/lib/recommendations";
import { CATEGORY_LABELS, PERIOD_LABELS, MOVEMENT_LABELS } from "@/lib/recommendations";
import type { Language } from "@/lib/i18n/languages";
import { getLocalizedTemplate } from "@/lib/i18n/languages";

interface PostTourRecommendationsProps {
  recommendations: Recommendation[];
  miniTour: MiniTour | null;
  profile: InterestProfile;
  topInterests: { type: string; key: string; score: number }[];
  museumName: string;
  onExploreRecommendation?: (rec: Recommendation) => void;
  onStartMiniTour?: (tour: MiniTour) => void;
  onExploreMore?: () => void;
  className?: string;
}

export function PostTourRecommendations({
  recommendations,
  miniTour,
  profile,
  topInterests,
  museumName,
  onExploreRecommendation,
  onStartMiniTour,
  onExploreMore,
  className,
}: PostTourRecommendationsProps) {
  const { language } = useI18n();

  const getCategoryLabel = (key: string): string => {
    const catLabel = CATEGORY_LABELS[key as keyof typeof CATEGORY_LABELS];
    if (catLabel) return getLocalizedTemplate(catLabel as Record<string, string>, language);
    
    const periodLabel = PERIOD_LABELS[key as keyof typeof PERIOD_LABELS];
    if (periodLabel) return getLocalizedTemplate(periodLabel as Record<string, string>, language);
    
    const movementLabel = MOVEMENT_LABELS[key as keyof typeof MOVEMENT_LABELS];
    if (movementLabel) return getLocalizedTemplate(movementLabel as Record<string, string>, language);
    
    return key.replace(/-/g, " ").replace(/\b\w/g, l => l.toUpperCase());
  };

  const getInterestIcon = (type: string) => {
    switch (type) {
      case "category":
        return <Star className="w-3 h-3" />;
      case "period":
        return <Clock className="w-3 h-3" />;
      case "movement":
        return <Compass className="w-3 h-3" />;
      default:
        return <Heart className="w-3 h-3" />;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn("space-y-6", className)}
    >
      {/* Header */}
      <div className="text-center">
        <motion.div
          initial={{ scale: 0.8 }}
          animate={{ scale: 1 }}
          className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[var(--terracotta)] to-[var(--terracotta)]/70 mb-4"
        >
          <Sparkles className="w-8 h-8 text-white" />
        </motion.div>
        <h2 className="text-2xl font-bold mb-2">
          {language === "he" 
            ? "ההמלצות שלך"
            : language === "es"
            ? "Tus Recomendaciones"
            : "Your Recommendations"}
        </h2>
        <p className="text-muted-foreground">
          {language === "he"
            ? `בהתבסס על מה שחקרת ב${museumName}`
            : language === "es"
            ? `Basado en lo que exploraste en ${museumName}`
            : `Based on what you explored at ${museumName}`}
        </p>
      </div>

      {/* Interest Profile Summary */}
      {topInterests.length > 0 && (
        <Card className="bg-gradient-to-br from-muted/50 to-muted/30">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <BarChart3 className="w-5 h-5 text-[var(--sage)]" />
              <h3 className="font-semibold">
                {language === "he" 
                  ? "פרופיל העניין שלך"
                  : language === "es"
                  ? "Tu Perfil de Intereses"
                  : "Your Interest Profile"}
              </h3>
            </div>
            <div className="space-y-2">
              {topInterests.slice(0, 4).map((interest, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 min-w-[100px]">
                    {getInterestIcon(interest.type)}
                    <span className="text-sm font-medium">{getCategoryLabel(interest.key)}</span>
                  </div>
                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.round(interest.score * 100)}%` }}
                      transition={{ delay: idx * 0.1 }}
                      className="h-full bg-gradient-to-r from-[var(--terracotta)] to-[var(--sage)]"
                    />
                  </div>
                  <span className="text-xs text-muted-foreground w-10 text-right">
                    {Math.round(interest.score * 100)}%
                  </span>
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-3">
              {language === "he"
                ? `מבוסס על ${profile.stopsVisited} תחנות שביקרת`
                : language === "es"
                ? `Basado en ${profile.stopsVisited} paradas que visitaste`
                : `Based on ${profile.stopsVisited} stops you visited`}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Mini-Tour Suggestion */}
      {miniTour && (
        <Card className="border-2 border-[var(--terracotta)]/30 bg-gradient-to-br from-[var(--terracotta)]/5 to-transparent overflow-hidden">
          <CardContent className="p-0">
            <div className="p-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-xl bg-[var(--terracotta)] flex items-center justify-center flex-shrink-0">
                  <Route className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="px-2 py-0.5 bg-[var(--terracotta)]/20 rounded-full text-xs font-medium text-[var(--terracotta)]">
                      {language === "he" ? "מומלץ" : language === "es" ? "Recomendado" : "Recommended"}
                    </span>
                  </div>
                  <h3 className="font-bold text-lg mb-1">{miniTour.title}</h3>
                  <p className="text-sm text-muted-foreground mb-3">{miniTour.description}</p>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-4 h-4" />
                      {miniTour.stops.length} {language === "he" ? "יצירות" : "works"}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-4 h-4" />
                      ~{miniTour.estimatedDuration} {language === "he" ? "דקות" : "min"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
            <div className="px-4 pb-4">
              <Button
                onClick={() => onStartMiniTour?.(miniTour)}
                className="w-full bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
              >
                {language === "he" ? "התחל סיור נוסף" : language === "es" ? "Comenzar otro tour" : "Start This Tour"}
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Individual Recommendations */}
      {recommendations.length > 0 && (
        <div>
          <h3 className="font-semibold mb-3 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[var(--sage)]" />
            {language === "he" 
              ? "עוד יצירות שיכולות לעניין אותך"
              : language === "es"
              ? "Más obras que podrían interesarte"
              : "More Works You Might Like"}
          </h3>
          <div className="grid gap-3">
            {recommendations.slice(0, 4).map((rec, idx) => (
              <motion.button
                key={rec.stop.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.05 }}
                onClick={() => onExploreRecommendation?.(rec)}
                className="w-full text-left p-4 rounded-xl border hover:border-[var(--sage)]/50 hover:bg-muted/50 transition-all group"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center flex-shrink-0 group-hover:bg-[var(--sage)]/10 transition-colors">
                    <span className="text-lg font-semibold text-muted-foreground group-hover:text-[var(--sage)]">
                      {idx + 1}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium mb-0.5 group-hover:text-[var(--terracotta)] transition-colors">
                      {rec.stop.title}
                    </h4>
                    <p className="text-sm text-muted-foreground line-clamp-1">{rec.reason}</p>
                    <div className="flex items-center gap-2 mt-2">
                      {rec.matchedCategories.slice(0, 2).map((cat, i) => (
                        <span key={i} className="px-2 py-0.5 bg-muted rounded-full text-xs">
                          {getCategoryLabel(cat)}
                        </span>
                      ))}
                      <span className="text-xs text-[var(--sage)] ml-auto flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {language === "he" ? "צפה" : language === "es" ? "Ver" : "View"}
                        <ExternalLink className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      )}

      {/* Explore More CTA */}
      <div className="text-center pt-4">
        <Button
          variant="outline"
          onClick={onExploreMore}
          className="px-8"
        >
          <Compass className="w-4 h-4 mr-2" />
          {language === "he"
            ? "חקור עוד במוזיאון"
            : language === "es"
            ? "Explorar más en el museo"
            : "Explore More at the Museum"}
        </Button>
      </div>
    </motion.div>
  );
}

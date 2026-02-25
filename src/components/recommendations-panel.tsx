"use client";

/**
 * Recommendations Panel
 * 
 * Displays personalized exhibit recommendations during and after the tour.
 * Shows both individual recommendations and curated mini-tours.
 */

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  ChevronRight,
  Heart,
  Clock,
  MapPin,
  X,
  Play,
  Compass,
  Star,
  TrendingUp,
  Eye,
  Route,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";
import type { Recommendation, MiniTour, InterestProfile } from "@/lib/recommendations";
import { CATEGORY_LABELS, PERIOD_LABELS, MOVEMENT_LABELS } from "@/lib/recommendations";
import type { Language, FullLanguageRecord } from "@/lib/i18n/languages";
import { langRecord, getLocalizedTemplate, langRecordMap } from "@/lib/i18n/languages";

interface RecommendationsPanelProps {
  recommendations: Recommendation[];
  miniTour: MiniTour | null;
  profile: InterestProfile;
  topInterests: { type: string; key: string; score: number }[];
  onSelectRecommendation?: (recommendation: Recommendation) => void;
  onStartMiniTour?: (miniTour: MiniTour) => void;
  onClose?: () => void;
  variant?: "inline" | "modal" | "floating";
  className?: string;
}

export function RecommendationsPanel({
  recommendations,
  miniTour,
  profile,
  topInterests,
  onSelectRecommendation,
  onStartMiniTour,
  onClose,
  variant = "inline",
  className,
}: RecommendationsPanelProps) {
  const { t, language } = useI18n();
  const [showAllRecs, setShowAllRecs] = useState(false);

  const displayedRecs = showAllRecs ? recommendations : recommendations.slice(0, 3);

  const getTypeIcon = (type: Recommendation["type"]) => {
    switch (type) {
      case "similar":
        return <Heart className="w-4 h-4" />;
      case "explore":
        return <Compass className="w-4 h-4" />;
      case "nearby":
        return <MapPin className="w-4 h-4" />;
      case "curated":
        return <Star className="w-4 h-4" />;
      default:
        return <Sparkles className="w-4 h-4" />;
    }
  };

  const getTypeLabel = (type: Recommendation["type"]): string => {
    const labels: Record<Recommendation["type"], FullLanguageRecord<string>> = langRecordMap({
      similar: langRecord({ en: "Similar to your taste", es: "Similar a tu gusto", he: "דומה לטעם שלך" }),
      explore: langRecord({ en: "Explore something new", es: "Explora algo nuevo", he: "חקור משהו חדש" }),
      nearby: langRecord({ en: "Nearby", es: "Cerca", he: "בקרבת מקום" }),
      curated: langRecord({ en: "Specially curated", es: "Especialmente seleccionado", he: "נבחר במיוחד" }),
      popular: langRecord({ en: "Popular choice", es: "Opción popular", he: "בחירה פופולרית" }),
    });
    return labels[type][language];
  };

  const getCategoryLabel = (key: string): string => {
    const catLabel = CATEGORY_LABELS[key as keyof typeof CATEGORY_LABELS];
    if (catLabel) return getLocalizedTemplate(catLabel as Record<string, string>, language);
    
    const periodLabel = PERIOD_LABELS[key as keyof typeof PERIOD_LABELS];
    if (periodLabel) return getLocalizedTemplate(periodLabel as Record<string, string>, language);
    
    const movementLabel = MOVEMENT_LABELS[key as keyof typeof MOVEMENT_LABELS];
    if (movementLabel) return getLocalizedTemplate(movementLabel as Record<string, string>, language);
    
    return key.replace(/-/g, " ").replace(/\b\w/g, l => l.toUpperCase());
  };

  if (recommendations.length === 0 && !miniTour) {
    return null;
  }

  const containerClasses = cn(
    "bg-card rounded-2xl shadow-lg",
    variant === "floating" && "fixed bottom-28 left-4 right-4 z-30",
    variant === "modal" && "fixed inset-4 z-50 flex flex-col max-h-[80vh] overflow-hidden",
    className
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 20 }}
      className={containerClasses}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-[var(--terracotta)]/10 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-[var(--terracotta)]" />
          </div>
          <div>
            <h3 className="font-semibold text-sm">
              {language === "he" ? "מומלץ לך" : language === "es" ? "Recomendado para ti" : "Recommended for You"}
            </h3>
            <p className="text-xs text-muted-foreground">
              {language === "he" 
                ? "בהתבסס על תחומי העניין שלך"
                : language === "es"
                ? "Basado en tus intereses"
                : "Based on your interests"}
            </p>
          </div>
        </div>
        {onClose && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 w-8 p-0"
            aria-label="Close recommendations"
          >
            <X className="w-4 h-4" />
          </Button>
        )}
      </div>

      <div className={cn(
        "p-4 space-y-4",
        variant === "modal" && "flex-1 overflow-y-auto"
      )}>
        {/* Your Interests Summary */}
        {topInterests.length > 0 && (
          <div className="bg-muted/50 rounded-xl p-3">
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="w-4 h-4 text-[var(--sage)]" />
              <span className="text-xs font-medium">
                {language === "he" ? "התחומים שלך" : language === "es" ? "Tus intereses" : "Your Interests"}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {topInterests.slice(0, 4).map((interest, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 bg-background rounded-full text-xs font-medium"
                >
                  {getCategoryLabel(interest.key)}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Mini-Tour Card */}
        {miniTour && (
          <Card className="border-2 border-[var(--terracotta)]/30 bg-[var(--terracotta)]/5">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--terracotta)] flex items-center justify-center flex-shrink-0">
                  <Route className="w-5 h-5 text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-semibold text-sm mb-1">{miniTour.title}</h4>
                  <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                    {miniTour.description}
                  </p>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
                    <span className="flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      {miniTour.stops.length} {language === "he" ? "תחנות" : language === "es" ? "paradas" : "stops"}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {miniTour.estimatedDuration} {language === "he" ? "דקות" : "min"}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => onStartMiniTour?.(miniTour)}
                    className="w-full bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
                  >
                    <Play className="w-4 h-4 mr-2" />
                    {language === "he" ? "התחל סיור" : language === "es" ? "Iniciar recorrido" : "Start Tour"}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Individual Recommendations */}
        <div className="space-y-2">
          <h4 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            {language === "he" ? "הצעות נוספות" : language === "es" ? "Más sugerencias" : "More Suggestions"}
          </h4>
          
          <AnimatePresence mode="popLayout">
            {displayedRecs.map((rec, idx) => (
              <motion.div
                key={rec.stop.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ delay: idx * 0.05 }}
              >
                <button
                  onClick={() => onSelectRecommendation?.(rec)}
                  className="w-full text-left p-3 rounded-xl border hover:border-[var(--terracotta)]/50 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className={cn(
                      "w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0",
                      rec.type === "similar" && "bg-pink-100 text-pink-600 dark:bg-pink-900/30 dark:text-pink-400",
                      rec.type === "explore" && "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400",
                      rec.type === "nearby" && "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400",
                      rec.type === "curated" && "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400",
                    )}>
                      {getTypeIcon(rec.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h5 className="font-medium text-sm truncate">{rec.stop.title}</h5>
                        <ChevronRight className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {rec.reason}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className={cn(
                          "px-1.5 py-0.5 rounded text-[10px] font-medium",
                          rec.type === "similar" && "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400",
                          rec.type === "explore" && "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
                          rec.type === "nearby" && "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
                          rec.type === "curated" && "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
                        )}>
                          {getTypeLabel(rec.type)}
                        </span>
                        {rec.matchedCategories.slice(0, 2).map((cat, i) => (
                          <span key={i} className="px-1.5 py-0.5 bg-muted rounded text-[10px]">
                            {getCategoryLabel(cat)}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </button>
              </motion.div>
            ))}
          </AnimatePresence>

          {recommendations.length > 3 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowAllRecs(!showAllRecs)}
              className="w-full text-muted-foreground"
            >
              {showAllRecs
                ? (language === "he" ? "הצג פחות" : language === "es" ? "Mostrar menos" : "Show Less")
                : (language === "he" ? `הצג עוד ${recommendations.length - 3}` : language === "es" ? `Mostrar ${recommendations.length - 3} más` : `Show ${recommendations.length - 3} More`)
              }
            </Button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

/**
 * Compact inline recommendation hint
 */
interface RecommendationHintProps {
  recommendation: Recommendation;
  onSelect?: () => void;
  onDismiss?: () => void;
  className?: string;
}

export function RecommendationHint({
  recommendation,
  onSelect,
  onDismiss,
  className,
}: RecommendationHintProps) {
  const { language } = useI18n();

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={cn(
        "flex items-center gap-3 p-3 bg-[var(--sage)]/10 rounded-xl border border-[var(--sage)]/20",
        className
      )}
    >
      <div className="w-8 h-8 rounded-full bg-[var(--sage)]/20 flex items-center justify-center flex-shrink-0">
        <Sparkles className="w-4 h-4 text-[var(--sage)]" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm">
          <span className="text-muted-foreground">
            {language === "he" ? "מומלץ: " : language === "es" ? "Sugerencia: " : "Suggested: "}
          </span>
          <span className="font-medium">{recommendation.stop.title}</span>
        </p>
        <p className="text-xs text-muted-foreground truncate">{recommendation.reason}</p>
      </div>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          onClick={onSelect}
          className="h-8 px-3 text-[var(--sage)]"
        >
          {language === "he" ? "צפה" : language === "es" ? "Ver" : "View"}
        </Button>
        {onDismiss && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onDismiss}
            className="h-8 w-8 p-0"
          >
            <X className="w-4 h-4" />
          </Button>
        )}
      </div>
    </motion.div>
  );
}

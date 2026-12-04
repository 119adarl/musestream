"use client";

import React, { useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Share2,
  Download,
  Heart,
  Clock,
  MapPin,
  Sparkles,
  MessageCircle,
  ChevronRight,
  Star,
  Copy,
  Check,
  X,
  Twitter,
  Facebook,
  Link2,
  Camera,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { Language } from "@/lib/i18n/languages";
import { langRecord } from "@/lib/i18n/languages";
import type { VisitSummaryData, SummarizedStop, FavoriteStop } from "@/lib/visit-summary";

interface VisitSummaryCardProps {
  summary: VisitSummaryData;
  language?: Language;
  onClose?: () => void;
  onViewFavorites?: () => void;
  onRevisitStop?: (stopId: string) => void;
}

/**
 * Beautiful personalized summary card for post-visit engagement
 */
export function VisitSummaryCard({
  summary,
  language = "en",
  onClose,
  onViewFavorites,
  onRevisitStop,
}: VisitSummaryCardProps) {
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  
  // Labels
  const t = langRecord({
    en: {
      yourVisit: "Your Visit",
      at: "at",
      stopsExplored: "stops explored",
      questionsAsked: "questions asked",
      minutes: "minutes",
      highlights: "Your Highlights",
      funFacts: "Did You Know?",
      interests: "You showed interest in",
      share: "Share",
      saveMemory: "Save Memory",
      viewFavorites: "View Favorites",
      revisit: "Revisit",
      copiedLink: "Link copied!",
      shareOn: "Share on",
      copyLink: "Copy link",
      downloadCard: "Download card",
      complete: "complete",
    },
    es: {
      yourVisit: "Tu Visita",
      at: "en",
      stopsExplored: "paradas exploradas",
      questionsAsked: "preguntas hechas",
      minutes: "minutos",
      highlights: "Tus Destacados",
      funFacts: "¿Sabías Que?",
      interests: "Mostraste interés en",
      share: "Compartir",
      saveMemory: "Guardar Recuerdo",
      viewFavorites: "Ver Favoritos",
      revisit: "Revisitar",
      copiedLink: "¡Enlace copiado!",
      shareOn: "Compartir en",
      copyLink: "Copiar enlace",
      downloadCard: "Descargar tarjeta",
      complete: "completo",
    },
    he: {
      yourVisit: "הביקור שלך",
      at: "ב",
      stopsExplored: "תחנות נחקרו",
      questionsAsked: "שאלות נשאלו",
      minutes: "דקות",
      highlights: "הנקודות הבולטות שלך",
      funFacts: "הידעת?",
      interests: "הראית עניין ב",
      share: "שתף",
      saveMemory: "שמור זיכרון",
      viewFavorites: "צפה במועדפים",
      revisit: "בקר שוב",
      copiedLink: "הקישור הועתק!",
      shareOn: "שתף ב",
      copyLink: "העתק קישור",
      downloadCard: "הורד כרטיס",
      complete: "הושלם",
    },
  })[language];
  
  // Format date
  const formattedDate = new Intl.DateTimeFormat(
    language === "he" ? "he-IL" : language === "es" ? "es-ES" : "en-US",
    { weekday: "long", month: "long", day: "numeric", year: "numeric" }
  ).format(summary.date);
  
  // Handle copy link
  const handleCopyLink = useCallback(async () => {
    const shareUrl = `${window.location.origin}/visit-recap/${summary.visitId}`;
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [summary.visitId]);
  
  // Handle social share
  const handleShare = useCallback((platform: "twitter" | "facebook") => {
    const text = summary.shareableQuote;
    const url = `${window.location.origin}/visit-recap/${summary.visitId}`;
    
    const shareUrls = {
      twitter: `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}&quote=${encodeURIComponent(text)}`,
    };
    
    window.open(shareUrls[platform], "_blank", "width=600,height=400");
    setShowShareMenu(false);
  }, [summary]);
  
  // Handle native share
  const handleNativeShare = useCallback(async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${t.yourVisit} ${t.at} ${summary.museum.name}`,
          text: summary.shareableQuote,
          url: `${window.location.origin}/visit-recap/${summary.visitId}`,
        });
      } catch {
        // User cancelled or error
      }
    } else {
      setShowShareMenu(true);
    }
  }, [summary, t]);
  
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
    >
      <motion.div
        ref={cardRef}
        initial={{ y: 20 }}
        animate={{ y: 0 }}
        className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-gradient-to-br from-stone-50 to-amber-50 rounded-3xl shadow-2xl"
      >
        {/* Header with gradient */}
        <div className="relative p-6 pb-4 bg-gradient-to-br from-[var(--terracotta)] to-[#D96248] text-white rounded-t-3xl">
          {/* Close button */}
          {onClose && (
            <button
              onClick={onClose}
              className="absolute top-4 right-4 p-2 rounded-full bg-white/20 hover:bg-white/30 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          )}
          
          {/* Museum badge */}
          <div className="flex items-center gap-2 mb-3">
            <MapPin className="w-4 h-4 opacity-80" />
            <span className="text-sm font-medium opacity-90">{summary.museum.name}</span>
          </div>
          
          {/* Title */}
          <h2 className="font-serif text-2xl font-medium mb-1">{t.yourVisit}</h2>
          <p className="text-white/80 text-sm">{formattedDate}</p>
          
          {/* Stats row */}
          <div className="flex items-center gap-6 mt-4 pt-4 border-t border-white/20">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 opacity-70" />
              <span className="text-sm">
                <strong>{summary.totalDurationMin}</strong> {t.minutes}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 opacity-70" />
              <span className="text-sm">
                <strong>{summary.stopsVisited}</strong>/{summary.totalStops} {t.stopsExplored}
              </span>
            </div>
            {summary.questionsAsked > 0 && (
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 opacity-70" />
                <span className="text-sm">
                  <strong>{summary.questionsAsked}</strong>
                </span>
              </div>
            )}
          </div>
          
          {/* Completion badge */}
          <div className="absolute -bottom-4 right-6 px-4 py-1.5 bg-[var(--sage)] text-white rounded-full text-sm font-bold shadow-lg">
            {summary.completionPercent}% {t.complete}
          </div>
        </div>
        
        {/* Content */}
        <div className="p-6 pt-8 space-y-6">
          {/* Shareable quote */}
          <div className="p-4 bg-white rounded-xl shadow-sm border border-amber-100">
            <p className="text-center text-lg font-medium text-stone-700 italic">
              &quot;{summary.shareableQuote}&quot;
            </p>
          </div>
          
          {/* Highlights */}
          {summary.highlights.length > 0 && (
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-stone-600 uppercase tracking-wide mb-3">
                <Star className="w-4 h-4 text-amber-500" />
                {t.highlights}
              </h3>
              <div className="space-y-2">
                {summary.highlights.slice(0, 3).map((stop, idx) => (
                  <motion.div
                    key={stop.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className="flex items-center justify-between p-3 bg-white rounded-xl shadow-sm"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-amber-100 flex items-center justify-center text-amber-700 font-bold text-sm">
                        {idx + 1}
                      </div>
                      <div>
                        <p className="font-medium text-stone-800 text-sm">{stop.title}</p>
                        <p className="text-xs text-stone-500">{stop.section}</p>
                      </div>
                    </div>
                    {stop.isFavorite && (
                      <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
                    )}
                  </motion.div>
                ))}
              </div>
            </div>
          )}
          
          {/* Fun facts */}
          {summary.funFacts.length > 0 && (
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-stone-600 uppercase tracking-wide mb-3">
                <Sparkles className="w-4 h-4 text-purple-500" />
                {t.funFacts}
              </h3>
              <div className="space-y-2">
                {summary.funFacts.map((fact, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl text-sm text-stone-700"
                  >
                    {fact}
                  </div>
                ))}
              </div>
            </div>
          )}
          
          {/* Top interests */}
          {summary.topInterests.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-stone-600 uppercase tracking-wide mb-3">
                {t.interests}
              </h3>
              <div className="flex flex-wrap gap-2">
                {summary.topInterests.map((interest, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1 bg-[var(--sage)]/10 text-[var(--sage)] rounded-full text-sm font-medium"
                  >
                    {interest}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
        
        {/* Actions */}
        <div className="p-6 pt-0 space-y-3">
          {/* Share button */}
          <Button
            onClick={handleNativeShare}
            className="w-full h-12 bg-gradient-to-r from-[var(--terracotta)] to-[#D96248] hover:opacity-90 text-white font-bold rounded-xl"
          >
            <Share2 className="w-5 h-5 mr-2" />
            {t.share}
          </Button>
          
          {/* Secondary actions */}
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={onViewFavorites}
              className="flex-1 h-10 rounded-xl"
            >
              <Heart className="w-4 h-4 mr-2 text-rose-500" />
              {t.viewFavorites}
            </Button>
            <Button
              variant="outline"
              onClick={handleCopyLink}
              className="h-10 px-4 rounded-xl"
            >
              {copied ? (
                <Check className="w-4 h-4 text-green-500" />
              ) : (
                <Link2 className="w-4 h-4" />
              )}
            </Button>
          </div>
        </div>
        
        {/* Share menu overlay */}
        <AnimatePresence>
          {showShareMenu && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="absolute bottom-0 left-0 right-0 p-6 bg-white rounded-t-3xl shadow-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-medium">{t.shareOn}</h3>
                <button onClick={() => setShowShareMenu(false)}>
                  <X className="w-5 h-5 text-stone-400" />
                </button>
              </div>
              
              <div className="grid grid-cols-3 gap-4">
                <button
                  onClick={() => handleShare("twitter")}
                  className="flex flex-col items-center gap-2 p-4 rounded-xl hover:bg-stone-50"
                >
                  <div className="w-12 h-12 rounded-full bg-[#1DA1F2] flex items-center justify-center">
                    <Twitter className="w-6 h-6 text-white" />
                  </div>
                  <span className="text-xs">Twitter</span>
                </button>
                
                <button
                  onClick={() => handleShare("facebook")}
                  className="flex flex-col items-center gap-2 p-4 rounded-xl hover:bg-stone-50"
                >
                  <div className="w-12 h-12 rounded-full bg-[#1877F2] flex items-center justify-center">
                    <Facebook className="w-6 h-6 text-white" />
                  </div>
                  <span className="text-xs">Facebook</span>
                </button>
                
                <button
                  onClick={handleCopyLink}
                  className="flex flex-col items-center gap-2 p-4 rounded-xl hover:bg-stone-50"
                >
                  <div className="w-12 h-12 rounded-full bg-stone-200 flex items-center justify-center">
                    {copied ? (
                      <Check className="w-6 h-6 text-green-500" />
                    ) : (
                      <Copy className="w-6 h-6 text-stone-600" />
                    )}
                  </div>
                  <span className="text-xs">{copied ? t.copiedLink : t.copyLink}</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

/**
 * Compact summary card for sharing/embedding
 */
export function CompactSummaryCard({
  summary,
  language = "en",
}: {
  summary: VisitSummaryData;
  language?: Language;
}) {
  const t = langRecord({
    en: { visited: "Visited", pieces: "pieces", on: "on" },
    es: { visited: "Visitó", pieces: "piezas", on: "el" },
    he: { visited: "ביקר ב", pieces: "יצירות", on: "ב" },
  })[language];
  
  return (
    <div className="w-80 p-4 bg-gradient-to-br from-stone-50 to-amber-50 rounded-2xl shadow-lg">
      <div className="flex items-start justify-between mb-3">
        <div>
          <p className="text-xs text-stone-500">{t.visited}</p>
          <h3 className="font-serif font-medium text-stone-800">{summary.museum.name}</h3>
        </div>
        <div className="p-2 rounded-full bg-[var(--terracotta)]/10">
          <MapPin className="w-4 h-4 text-[var(--terracotta)]" />
        </div>
      </div>
      
      <div className="flex items-center gap-4 text-sm text-stone-600 mb-3">
        <span>
          <strong>{summary.stopsVisited}</strong> {t.pieces}
        </span>
        <span>
          <strong>{summary.totalDurationMin}</strong> min
        </span>
      </div>
      
      <p className="text-sm text-stone-700 italic">&quot;{summary.shareableQuote}&quot;</p>
    </div>
  );
}

/**
 * Favorites list component
 */
export function FavoritesList({
  favorites,
  language = "en",
  onRemove,
  onRevisit,
}: {
  favorites: FavoriteStop[];
  language?: Language;
  onRemove?: (stopId: string, museumId: string) => void;
  onRevisit?: (favorite: FavoriteStop) => void;
}) {
  const t = langRecord({
    en: {
      noFavorites: "No favorites yet",
      addHint: "Tap the heart icon during your tour to save favorites",
      savedAt: "Saved",
      remove: "Remove",
      revisit: "Revisit",
    },
    es: {
      noFavorites: "Sin favoritos aún",
      addHint: "Toca el ícono de corazón durante tu tour para guardar favoritos",
      savedAt: "Guardado",
      remove: "Eliminar",
      revisit: "Revisitar",
    },
    he: {
      noFavorites: "אין מועדפים עדיין",
      addHint: "הקש על אייקון הלב במהלך הסיור שלך כדי לשמור מועדפים",
      savedAt: "נשמר",
      remove: "הסר",
      revisit: "בקר שוב",
    },
  })[language];
  
  if (favorites.length === 0) {
    return (
      <div className="text-center p-8">
        <Heart className="w-12 h-12 mx-auto mb-4 text-rose-200" />
        <p className="font-medium text-stone-600 mb-2">{t.noFavorites}</p>
        <p className="text-sm text-stone-400">{t.addHint}</p>
      </div>
    );
  }
  
  return (
    <div className="space-y-3">
      {favorites.map((fav) => (
        <motion.div
          key={`${fav.museumId}-${fav.stopId}`}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex items-center gap-4 p-4 bg-white rounded-xl shadow-sm"
        >
          <div className="flex-shrink-0 w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center">
            <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
          </div>
          
          <div className="flex-1 min-w-0">
            <p className="font-medium text-stone-800 truncate">{fav.title}</p>
            <p className="text-xs text-stone-500">{fav.museumName} • {fav.section}</p>
            {fav.funFact && (
              <p className="text-xs text-stone-400 mt-1 line-clamp-1">{fav.funFact}</p>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            {onRevisit && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onRevisit(fav)}
                className="text-xs"
              >
                {t.revisit}
                <ChevronRight className="w-3 h-3 ml-1" />
              </Button>
            )}
            {onRemove && (
              <Button
                size="icon"
                variant="ghost"
                onClick={() => onRemove(fav.stopId, fav.museumId)}
                className="text-stone-400 hover:text-rose-500"
              >
                <X className="w-4 h-4" />
              </Button>
            )}
          </div>
        </motion.div>
      ))}
    </div>
  );
}

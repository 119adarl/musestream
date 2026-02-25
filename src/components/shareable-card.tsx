"use client";

import type { Language } from "@/lib/i18n/languages";
import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Share2,
  Download,
  Copy,
  Check,
  X,
  Sparkles,
  Loader2,
} from "lucide-react";
import type { VisitSummary } from "@/lib/museum-personality";
import { generateShareText } from "@/lib/museum-personality";
import { useI18n } from "@/lib/i18n/context";

interface ShareableCardProps {
  summary: VisitSummary;
  onClose?: () => void;
}

/**
 * Beautiful shareable card component
 * Generates an image that can be shared on social media
 */
export function ShareableCard({ summary, onClose }: ShareableCardProps) {
  const { t, language } = useI18n();
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  const shareText = generateShareText(summary);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const handleDownload = async () => {
    if (!cardRef.current) return;

    setDownloading(true);
    try {
      // Dynamically import html2canvas to avoid SSR issues
      const html2canvas = (await import("html2canvas")).default;
      
      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: "#ffffff",
        scale: 2,
        logging: false,
      });

      const link = document.createElement("a");
      link.download = `museum-visit-${Date.now()}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch (err) {
      console.error("Failed to generate image:", err);
      // Fallback: copy text instead
      handleCopy();
    } finally {
      setDownloading(false);
    }
  };

  const isCouple = summary.socialMode === "date";

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        const title = isCouple
          ? language === "he" ? `גילינו ביחד את ${summary.museumName}` : language === "es" ? `Exploramos juntos ${summary.museumName}` : `We explored ${summary.museumName}`
          : language === "he" ? `אישיות המוזיאון שלי: ${summary.personality.type}` : language === "es" ? `Mi personalidad de museo: ${summary.personality.type}` : `My Museum Personality: ${summary.personality.type}`;
        await navigator.share({ title, text: shareText });
      } catch (err) {
        console.log("Share cancelled or failed:", err);
      }
    } else {
      handleCopy();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        className="bg-background rounded-2xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto"
      >
        {/* Header */}
        <div className="p-6 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[var(--terracotta)]" />
            <h2 className="font-serif text-xl text-foreground">
              {isCouple
                ? language === "he" ? "סיכום הביקור שלנו" : language === "es" ? "Nuestro Resumen de Visita" : "Our Visit Summary"
                : language === "he" ? "סיכום הביקור שלך" : language === "es" ? "Tu Resumen de Visita" : "Your Visit Summary"}
            </h2>
          </div>
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose}>
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>

        {/* Shareable Card Content */}
        <div className="p-6">
          <div
            ref={cardRef}
            className="bg-gradient-to-br from-[var(--sage)]/10 via-background to-[var(--terracotta)]/10 rounded-xl p-8 border-2 border-[var(--sage)]/20"
          >
            {/* Museum Name */}
            <div className="text-center mb-6">
              <h3 className="font-serif text-2xl text-foreground mb-2">
                {summary.museumName}
              </h3>
              <p className="text-sm text-muted-foreground">
                {isCouple
                  ? language === "he" ? "סיימנו ביחד" : language === "es" ? "Visita completada juntos" : "Explored together"
                  : language === "he" ? "ביקור הושלם" : language === "es" ? "Visita completada" : "Visit completed"}
              </p>
            </div>

            {/* Personality */}
            <div className="text-center mb-8">
              <div className="text-6xl mb-3">{summary.personality.emoji}</div>
              <h4 className="font-serif text-3xl text-foreground mb-2">
                {summary.personality.type}
              </h4>
              <p className="text-muted-foreground text-sm max-w-xs mx-auto">
                {summary.personality.description}
              </p>
            </div>

            {/* Memorable Facts */}
            <div className="space-y-3 mb-6">
              <h5 className="font-semibold text-foreground text-sm mb-3">
                {isCouple
                  ? language === "he" ? "✨ 3 דברים שגילינו:" : language === "es" ? "✨ 3 cosas que descubrimos:" : "✨ 3 things we discovered:"
                  : language === "he" ? "✨ 3 דברים שלמדתי:" : language === "es" ? "✨ 3 cosas que aprendí:" : "✨ 3 things I learned:"}
              </h5>
              {summary.memorableFacts.map((fact, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span className="text-[var(--terracotta)] font-bold text-sm mt-0.5">
                    {i + 1}.
                  </span>
                  <p className="text-sm text-foreground flex-1">{fact}</p>
                </div>
              ))}
            </div>

            {/* Couple's favorite stop */}
            {isCouple && summary.favoriteStopTitle && (
              <div className="mb-4 px-3 py-2 bg-[var(--terracotta)]/5 rounded-lg text-center">
                <p className="text-xs text-muted-foreground mb-0.5">
                  {language === "he" ? "❤️ התחנה האהובה עלינו" : language === "es" ? "❤️ Nuestra parada favorita" : "❤️ Our favorite stop"}
                </p>
                <p className="text-sm font-medium text-foreground">{summary.favoriteStopTitle}</p>
              </div>
            )}

            {/* Visit Stats */}
            <div className="pt-4 border-t border-border/50 flex justify-center gap-6 text-xs text-muted-foreground">
              <span>
                {summary.duration} {language === "es" ? "min" : "min"}
              </span>
              <span>
                {summary.stopsVisited} {language === "es" ? "paradas" : "stops"}
              </span>
              {summary.questionsAsked > 0 && (
                <span>
                  {summary.questionsAsked} {language === "es" ? "preguntas" : "questions"}
                </span>
              )}
            </div>
          </div>

          {/* Share Actions */}
          <div className="mt-6 space-y-2">
            {"share" in navigator && (
              <Button
                onClick={handleNativeShare}
                className="w-full h-12 bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
              >
                <Share2 className="w-4 h-4 mr-2" />
                {language === "es" ? "Compartir" : "Share"}
              </Button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={handleDownload}
                disabled={downloading}
                className="h-12"
              >
                {downloading ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : (
                  <Download className="w-4 h-4 mr-2" />
                )}
                {language === "es" ? "Descargar" : "Download"}
              </Button>
              <Button
                variant="outline"
                onClick={handleCopy}
                className="h-12"
              >
                {copied ? (
                  <Check className="w-4 h-4 mr-2 text-[var(--sage)]" />
                ) : (
                  <Copy className="w-4 h-4 mr-2" />
                )}
                {copied
                  ? language === "es"
                    ? "¡Copiado!"
                    : "Copied!"
                  : language === "es"
                  ? "Copiar"
                  : "Copy"}
              </Button>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

"use client";

/**
 * =============================================================================
 * GUIDED TOUR SCREEN — Audio-first OR Rich Reading Mode
 * =============================================================================
 *
 * TWO FIRST-CLASS MODES:
 *
 * AUDIO MODE (phone-in-pocket):
 *   1. Giant guide avatar — tells you state at a glance
 *   2. One word: "Speaking" or "Paused"
 *   3. One action: Pause / Resume / Next Stop
 *   Text is secondary. Audio is primary.
 *
 * READING GUIDE MODE (deaf/HoH visitors):
 *   1. Rich narration card — structured sections, not a wall of text
 *   2. Detail pointers — "Look at the brushwork in the upper-left corner"
 *   3. Visual rhythm — breathing markers replace audio pacing
 *   4. ASL video integration — sign language for partner museums
 *   Text IS the product. Not a degraded fallback.
 */

import React, { Suspense, useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  ChevronRight,
  ChevronLeft,
  Pause,
  Play,
  Volume2,
  Loader2,
  X,
  HelpCircle,
  Check,
  Footprints,
  MapPin,
  Compass,
  BookOpen,
  Share2,
  RotateCcw,
  ChevronDown as ChevronDownIcon,
  Bookmark,
  Headphones,
  Volume1,
  Timer,
  Layers,
  Heart,
  Coffee,
  Lock,
  Unlock,
  Sparkles,
  MessageCircleQuestion,
  Hand,
  Scan,
  Megaphone,
  Award,
  Eye,
} from "lucide-react";
import { useTour } from "@/hooks/use-tour";
import { useSession } from "@/hooks/use-session";
import { useVisitorMemory } from "@/hooks/use-visitor-memory";
import { usePacing } from "@/hooks/use-pacing";
import {
  generateUnifiedClosing,
  buildClosingContextFromPlan,
  type ClosingPersonalization,
} from "@/lib/tour-closing-dispatcher";
import { QAButton } from "@/components/qa-button";
import { ScanSheet } from "@/components/scan-sheet";
import { SerendipitySheet } from "@/components/serendipity-sheet";
import { applyTourInsertion } from "@/lib/serendipity-engine";
import type { SerendipityNarration } from "@/lib/serendipity-engine";
import { ContextualTipBanner } from "@/components/contextual-tip-banner";
import { VocabularyTooltipText } from "@/components/vocabulary-tooltip";
import {
  isFirstTimeVisitor,
  buildContextualTips,
  selectContextualTip,
  type ContextualTip,
} from "@/lib/first-timer-experience";
import { FirstTimerWelcome } from "@/components/first-timer-welcome";
import { StopSourcesView } from "@/components/stop-sources-view";
import { StopIssueReport } from "@/components/stop-issue-report";
import { RichNarrationCard } from "@/components/rich-narration-card";
import {
  generateConversationStarters,
  buildSharedWall,
  createSharedFavorite,
  buildOurEveningSouvenir,
  type ConversationStarter,
  type SharedFavorite,
  type OurEveningSouvenir,
} from "@/lib/couple-experience";
import {
  ConversationStarterCard,
  SharedFavoritesPanel,
  OurEveningCard,
} from "@/components/couple-experience";
import { SessionExportButton } from "@/components/session-export";
import { RateLimitBanner, type RateLimitContext } from "@/components/rate-limit-banner";
import { usePocketMode } from "@/hooks/use-pocket-mode";
import { useTourSharing } from "@/hooks/use-tour-sharing";
import { useI18n } from "@/lib/i18n/context";
import type { VisitPlan } from "@/types/tour";
import { useGalleryStatus } from "@/hooks/use-gallery-status";
import { AlertTriangle, RefreshCw, Zap, Clock } from "lucide-react";
import { ScholarlyToolbar, BibliographyExport } from "@/components/scholarly-tools";
import {
  ClosingBanner,
  ExpressOffer,
  ExpressModeOverlay,
  ExpressShortlist,
  ExpressRouteCard,
} from "@/components/express-mode";
import {
  getClosingTimeInfo,
  createExpressModeSession,
  convertToExpressStops,
  type ClosingTimeInfo,
  type ExpressModeSession,
} from "@/lib/express-mode-engine";
import { useKeyboardNavigation } from "@/hooks/use-keyboard-navigation";
import { LiveCaptions } from "@/components/live-captions";
import { useAccessibility } from "@/lib/accessibility/context";
import { generateAudioDescription, type DescriptionLevel } from "@/lib/accessibility/audio-descriptions";
import {
  executeFocusDirective,
  fireHaptic,
  inferDirectionalHaptic,
  buildArtworkAudioDescription,
  createAnnouncement,
  deduplicateQueue,
  A11Y_DATA_ATTRS,
  type QueuedAnnouncement,
  type ArtworkAudioDescription,
} from "@/lib/accessibility/eyes-free-engine";
import { toContentLanguage } from "@/lib/i18n/languages";
import { MidTourSettingsPanel } from "@/components/mid-tour-settings";
import { NavigationCard } from "@/components/navigation-card";
import {
  buildNavigationContext,
  generateFallbackGuidance,
  type NavigationContext as NavContextType,
} from "@/lib/navigation-engine";
import { MUSEUMS, findSectionForHighlight } from "@/lib/museum-data";
import { SpeakingAvatar } from "@/components/speaking-avatar";
import { TourPreview } from "@/components/tour-preview";
import { FriendlyError } from "@/components/friendly-error";
import { TourSuccessCelebration } from "@/components/tour-success-celebration";
import { recordTourSuccess } from "@/lib/first-tour-success";
// useFeedback is now part of the unified usePacing hook (ARCH-02)
import { StopFeedback } from "@/components/stop-feedback";
import { OfflineBanner } from "@/components/offline-banner";
import { VisitSummaryCard } from "@/components/visit-summary-card";
import { generateVisitSummary, saveVisitToHistory, type VisitSummaryData } from "@/lib/visit-summary";
import { ShareableCard } from "@/components/shareable-card";
import { determineMuseumPersonality, extractMemorableFacts, generateShareText as generateShareTextFromSummary, type VisitSummary } from "@/lib/museum-personality";
import { PostTourRecommendations } from "@/components/post-tour-recommendations";
import { useRecommendations } from "@/hooks/use-recommendations";
import { getExportPrivacyNotice } from "@/lib/institutional-config";
import type { Language } from "@/lib/i18n/languages";
import { LanguagePicker, QualityBadge, BasicModeBanner } from "@/components/multilingual-picker";
import { getContentStrategy, BASIC_MODE_DISCLAIMERS, LANGUAGE_READINESS, type ExpandedLanguage } from "@/lib/multilingual-engine";
import { AfterDarkBanner, AtmosphereIndicator, SocialPulsePanel, ThemedTourOverlay } from "@/components/after-dark-ui";
import {
  createAfterDarkSession,
  getSocialPulse,
  recordReaction,
  submitAttendeeQuote,
  joinEvent,
  type AfterDarkSession,
  type SocialPulseEntry,
} from "@/lib/after-dark-engine";
import { CreatorToolbar } from "@/components/creator-tools";

// ── Error state (delegates to FriendlyError) ────────────────────────────────

function ErrorState({
  onRetry,
  onBack,
}: {
  message: string; // kept for API compat, but not displayed raw
  onRetry: () => void;
  onBack: () => void;
}) {
  return (
    <FriendlyError
      flavor="tour"
      onRetry={onRetry}
      onGoHome={onBack}
    />
  );
}

// Browser TTS is FORBIDDEN — all voice output uses the neural TTS pipeline
// (speakText from useTour → /api/voice/tts → ElevenLabs).
// The speakBrowserTTS stub has been removed; all call-sites now use speakText.

// ── Reorientation sheet ("I'm lost") ─────────────────────────────────────────

function ReorientationSheet({
  sectionHint,
  walkingInstruction,
  stopTitle,
  nextSectionHint,
  nextWalkingInstruction,
  language,
  onClose,
  onSpeak,
}: {
  sectionHint?: string;
  walkingInstruction?: string;
  stopTitle?: string;
  nextSectionHint?: string;
  nextWalkingInstruction?: string;
  language: string;
  onClose: () => void;
  onSpeak?: (text: string) => void;
}) {
  const r = RL[language] ?? RL.en;

  const handleSpeak = () => {
    const text = language === "he"
      ? `אתה צריך להיות ליד ${sectionHint || "הגלריה הנוכחית"}. ${walkingInstruction || ""} קח את הזמן שלך — אני מחכה.`
      : language === "es"
      ? `Deberías estar cerca de ${sectionHint || "la galería actual"}. ${walkingInstruction || ""} Tómate tu tiempo — te espero.`
      : `You should be near ${sectionHint || "the current gallery"}. ${walkingInstruction || ""} Take your time — I'll wait.`;
    if (onSpeak) {
      onSpeak(text);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        className="bg-background rounded-t-2xl rounded-b-xl p-6 w-full max-w-sm shadow-xl"
        onClick={(e) => e.stopPropagation()}
        dir={language === "he" ? "rtl" : "ltr"}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-[var(--terracotta)]" />
            <h3 className="font-serif text-xl text-foreground">
              {r.title}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-muted"
            aria-label={r.close}
          >
            <X className="w-5 h-5 text-muted-foreground" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Where you should be */}
          <div className="bg-[var(--terracotta)]/5 border border-[var(--terracotta)]/15 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[var(--terracotta)] shrink-0 mt-0.5" />
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">
                  {r.near}
                </p>
                <p className="text-lg font-medium text-foreground leading-tight">
                  {sectionHint || r.defaultGallery}
                </p>
                {stopTitle && (
                  <p className="text-sm text-muted-foreground mt-1">
                    {r.lookingFor} {stopTitle}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Walking direction */}
          {walkingInstruction && (
            <div className="flex items-start gap-3 p-4 bg-muted/40 rounded-xl">
              <Footprints className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
              <p className="text-base text-foreground leading-relaxed">
                {walkingInstruction}
              </p>
            </div>
          )}

          {/* Speak directions */}
          <Button
            onClick={handleSpeak}
            className="w-full h-14 text-base rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
          >
            <Volume2 className="w-5 h-5 mr-2" />
            {r.speakDirections}
          </Button>

          {/* Fallback advice */}
          <div className="flex items-start gap-3 pt-2">
            <HelpCircle className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
            <p className="text-sm text-muted-foreground leading-relaxed">
              {r.fallback}
            </p>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// POST-TOUR FEEDBACK — quick 2-tap categories + optional open text
// ═══════════════════════════════════════════════════════════════════════════════

const FEEDBACK_CATEGORIES: Record<string, { positive: string[]; negative: string[] }> = {
  en: {
    positive: ["Learned something new", "Great narration", "Loved the route", "Will come back"],
    negative: ["Audio issues", "Directions were confusing", "Too long / too short", "Didn\u2019t match interests"],
  },
  es: {
    positive: ["Aprendí algo nuevo", "Gran narración", "Me gustó la ruta", "Volveré"],
    negative: ["Problemas de audio", "Las indicaciones confundían", "Muy largo / muy corto", "No coincidió con mis intereses"],
  },
  he: {
    positive: ["\u05dc\u05de\u05d3\u05ea\u05d9 \u05de\u05e9\u05d4\u05d5 \u05d7\u05d3\u05e9", "\u05d4\u05e7\u05e8\u05d9\u05d9\u05e0\u05d5\u05ea \u05de\u05e2\u05d5\u05dc\u05d4", "\u05d0\u05d4\u05d1\u05ea\u05d9 \u05d0\u05ea \u05d4\u05de\u05e1\u05dc\u05d5\u05dc", "\u05d0\u05d7\u05d6\u05d5\u05e8"],
    negative: ["\u05d1\u05e2\u05d9\u05d5\u05ea \u05d0\u05d5\u05d3\u05d9\u05d5", "\u05d4\u05db\u05d9\u05d5\u05d5\u05e0\u05d9\u05dd \u05d1\u05dc\u05d1\u05dc\u05d5", "\u05d0\u05e8\u05d5\u05da/\u05e7\u05e6\u05e8 \u05de\u05d3\u05d9", "\u05dc\u05d0 \u05d4\u05ea\u05d0\u05d9\u05dd \u05dc\u05ea\u05d7\u05d5\u05de\u05d9 \u05d4\u05e2\u05e0\u05d9\u05d9\u05df"],
  },
};

const PTF_LABELS: Record<string, { heading: string; thanks: string; whatWorked: string; whatDidnt: string; placeholder: string; send: string }> = {
  en: { heading: "Quick feedback?", thanks: "Thanks \u2014 this helps us improve.", whatWorked: "What worked", whatDidnt: "What didn\u2019t", placeholder: "Anything else? (optional)", send: "Send feedback" },
  es: { heading: "\u00bfComentarios rápidos?", thanks: "Gracias \u2014 esto nos ayuda a mejorar.", whatWorked: "Qué funcionó", whatDidnt: "Qué no funcionó", placeholder: "\u00bfAlgo más? (opcional)", send: "Enviar" },
  he: { heading: "\u05de\u05e9\u05d5\u05d1 \u05de\u05d4\u05d9\u05e8?", thanks: "\u05ea\u05d5\u05d3\u05d4 \u2014 \u05d6\u05d4 \u05e2\u05d5\u05d6\u05e8 \u05dc\u05e0\u05d5 \u05dc\u05d4\u05e9\u05ea\u05e4\u05e8.", whatWorked: "\u05de\u05d4 \u05e2\u05d1\u05d3", whatDidnt: "\u05de\u05d4 \u05dc\u05d0", placeholder: "\u05de\u05e9\u05d4\u05d5 \u05e0\u05d5\u05e1\u05e3? (\u05d0\u05d5\u05e4\u05e6\u05d9\u05d5\u05e0\u05dc\u05d9)", send: "\u05e9\u05dc\u05d7 \u05de\u05e9\u05d5\u05d1" },
};

function PostTourFeedback({ language }: { language: string }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [openText, setOpenText] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const cats = FEEDBACK_CATEGORIES[language] ?? FEEDBACK_CATEGORIES.en;
  const lb = PTF_LABELS[language] ?? PTF_LABELS.en;

  const toggle = (tag: string) => {
    setSelected((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    );
  };

  const handleSubmit = () => {
    // In a production app, this would POST to an analytics endpoint
    console.log("[PostTourFeedback]", { selected, openText });
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-center text-sm text-muted-foreground py-4"
      >
        {lb.thanks}
      </motion.p>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-md mt-4 space-y-3"
      dir={language === "he" ? "rtl" : "ltr"}
    >
      <p className="text-sm font-medium text-muted-foreground text-center">{lb.heading}</p>

      {/* Positive tags */}
      <div>
        <p className="text-xs text-muted-foreground/70 mb-1">{lb.whatWorked}</p>
        <div className="flex flex-wrap gap-2">
          {cats.positive.map((tag) => (
            <button
              key={tag}
              onClick={() => toggle(tag)}
              className={`px-3 py-1.5 rounded-full text-xs transition-all border ${
                selected.includes(tag)
                  ? "border-[var(--sage)] bg-[var(--sage)]/10 text-[var(--sage)] font-medium"
                  : "border-border text-muted-foreground hover:border-muted-foreground"
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* Negative tags */}
      <div>
        <p className="text-xs text-muted-foreground/70 mb-1">{lb.whatDidnt}</p>
        <div className="flex flex-wrap gap-2">
          {cats.negative.map((tag) => (
            <button
              key={tag}
              onClick={() => toggle(tag)}
              className={`px-3 py-1.5 rounded-full text-xs transition-all border ${
                selected.includes(tag)
                  ? "border-[var(--terracotta)] bg-[var(--terracotta)]/10 text-[var(--terracotta)] font-medium"
                  : "border-border text-muted-foreground hover:border-muted-foreground"
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* Optional open text */}
      <input
        type="text"
        value={openText}
        onChange={(e) => setOpenText(e.target.value)}
        placeholder={lb.placeholder}
        className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-[var(--terracotta)]/30"
      />

      {/* Submit */}
      {selected.length > 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          <Button
            onClick={handleSubmit}
            className="w-full h-10 rounded-xl bg-muted text-foreground hover:bg-muted/80"
          >
            {lb.send}
          </Button>
        </motion.div>
      )}
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// VISIT CONTENT
// ═══════════════════════════════════════════════════════════════════════════════

// ── Visit page localised UI strings ──────────────────────────────────────────
// ── Visit labels ──────────────────────────────────────────────────────────────
// Microcopy style rules:
//   - "I'm there" → "I've arrived" (clearer first-time affordance)
//   - "Next Stop" → "Move on" (implies walking; shorter)
//   - "I'm lost" → "Where am I?" (less alarming, question = softer)
//   - "Meh" → culturally neutral in es/he (see stop-feedback)
//   - Avoid slang that doesn't translate ("awesome", "cool")
// ─────────────────────────────────────────────────────────────────────────────
const VL: Record<string, {
  loading: string; imThere: string; pause: string; resume: string;
  nextStop: string; reading: string; finishTour: string;
  stLoading: string; stWalking: string; stListening: string;
  stSpeaking: string; stPaused: string; stRead: string;
  stReady: string; stComplete: string;
  hideTranscript: string; showTranscript: string; guideNarration: string;
  imLost: string; restoring: string; preparing: string; repeatThat: string; pocketMode: string; exitPocket: string;
  saveMoment: string; momentSaved: string; speakerMode: string; headphonesMode: string;
  speakerWarning: string; shortenTour: string; deepenTour: string; joinTour: string;
  tellMeMore: string; kidQuestion: string; snackBreak: string; wereTired: string;
  nearbyRestrooms: string; nearbyCafe: string; resumeTour: string;
  parentLock: string; unlockHint: string;
  insideVoices: string; dontTouch: string; stayClose: string;
  exportSession: string; viewSources: string; reportIssue: string;
  scan: string;
}> = {
  en: {
    loading: "Loading\u2026", imThere: "I\u2019ve arrived", pause: "Pause",
    resume: "Resume", nextStop: "Move on", reading: "Reading\u2026",
    finishTour: "Finish Tour", stLoading: "Loading", stWalking: "Walking",
    stListening: "Listening", stSpeaking: "Speaking", stPaused: "Paused",
    stRead: "Read", stReady: "Ready", stComplete: "Complete",
    hideTranscript: "Hide transcript", showTranscript: "Show transcript",
    guideNarration: "Guide narration", imLost: "Where am I?",
    restoring: "Restoring your tour\u2026", preparing: "Preparing your tour\u2026",
    repeatThat: "Repeat that",
    pocketMode: "Pocket mode", exitPocket: "Tap to exit",
    saveMoment: "Save this moment", momentSaved: "Saved",
    speakerMode: "Speaker", headphonesMode: "Headphones",
    speakerWarning: "Keep the volume low \u2014 others are enjoying the gallery too.",
    shortenTour: "Shorten tour", deepenTour: "Go deeper",
    joinTour: "Join my tour",
    tellMeMore: "Tell me more!", kidQuestion: "Question for the family",
    snackBreak: "Snack break", wereTired: "We\u2019re tired",
    nearbyRestrooms: "Restrooms nearby", nearbyCafe: "Caf\u00e9 / snacks nearby",
    resumeTour: "Ready to continue",
    parentLock: "Parent lock", unlockHint: "Hold 2 seconds to unlock",
    insideVoices: "Remember \u2014 inside voices in the gallery!",
    dontTouch: "Look with your eyes, not your hands!",
    stayClose: "Stay close to each other \u2014 the museum is big!",
    exportSession: "Export session", viewSources: "Sources", reportIssue: "Report issue",
    scan: "Scan",
  },
  es: {
    loading: "Cargando\u2026", imThere: "Ya estoy aqu\u00ed", pause: "Pausa",
    resume: "Continuar", nextStop: "Siguiente parada", reading: "Leyendo\u2026",
    finishTour: "Terminar recorrido", stLoading: "Cargando",
    stWalking: "Caminando", stListening: "Escuchando", stSpeaking: "Hablando",
    stPaused: "En pausa", stRead: "Leer", stReady: "Listo",
    stComplete: "Completo", hideTranscript: "Ocultar texto",
    showTranscript: "Ver texto", guideNarration: "Narraci\u00f3n del gu\u00eda",
    imLost: "\u00bfD\u00f3nde estoy?",
    restoring: "Restaurando tu recorrido\u2026",
    preparing: "Preparando tu recorrido\u2026",
    repeatThat: "Repetir",
    pocketMode: "Modo bolsillo", exitPocket: "Toca para salir",
    saveMoment: "Guardar momento", momentSaved: "Guardado",
    speakerMode: "Altavoz", headphonesMode: "Auriculares",
    speakerWarning: "Baja el volumen \u2014 otros visitantes tambi\u00e9n disfrutan la sala.",
    shortenTour: "Acortar tour", deepenTour: "M\u00e1s profundidad",
    joinTour: "Unirse a mi tour",
    tellMeMore: "\u00a1Cu\u00e9ntame m\u00e1s!", kidQuestion: "Pregunta para la familia",
    snackBreak: "Hora de snack", wereTired: "Estamos cansados",
    nearbyRestrooms: "Ba\u00f1os cerca", nearbyCafe: "Caf\u00e9 / snacks cerca",
    resumeTour: "Listos para seguir",
    parentLock: "Bloqueo parental", unlockHint: "Mantener 2 segundos para desbloquear",
    insideVoices: "\u00a1Recuerden \u2014 voz baja en la galer\u00eda!",
    dontTouch: "\u00a1Miramos con los ojos, no con las manos!",
    stayClose: "\u00a1Qu\u00e9dense juntos \u2014 el museo es grande!",
    exportSession: "Exportar sesi\u00f3n", viewSources: "Fuentes", reportIssue: "Reportar problema",
    scan: "Escanear",
  },
  he: {
    loading: "\u2026\u05d8\u05d5\u05e2\u05df", imThere: "\u05d4\u05d2\u05e2\u05ea\u05d9", pause: "\u05d4\u05e9\u05d4\u05d4",
    resume: "\u05d4\u05de\u05e9\u05da", nextStop: "\u05ea\u05d7\u05e0\u05d4 \u05d4\u05d1\u05d0\u05d4", reading: "\u2026\u05e7\u05d5\u05e8\u05d0",
    finishTour: "\u05e1\u05d9\u05d5\u05dd \u05d4\u05e1\u05d9\u05d5\u05e8", stLoading: "\u05d8\u05d5\u05e2\u05df",
    stWalking: "\u05d1\u05d3\u05e8\u05da", stListening: "\u05de\u05e7\u05e9\u05d9\u05d1",
    stSpeaking: "\u05de\u05d3\u05d1\u05e8", stPaused: "\u05de\u05d5\u05e9\u05d4\u05d4",
    stRead: "\u05e7\u05e8\u05d0", stReady: "\u05de\u05d5\u05db\u05df", stComplete: "\u05d4\u05d5\u05e9\u05dc\u05dd",
    hideTranscript: "\u05d4\u05e1\u05ea\u05e8 \u05ea\u05de\u05dc\u05d9\u05dc",
    showTranscript: "\u05d4\u05e6\u05d2 \u05ea\u05de\u05dc\u05d9\u05dc",
    guideNarration: "\u05d4\u05e7\u05e8\u05d0\u05ea \u05d4\u05de\u05d3\u05e8\u05d9\u05da",
    imLost: "\u05d0\u05d9\u05e4\u05d4 \u05d0\u05e0\u05d9?",
    restoring: "...\u05de\u05e9\u05d7\u05d6\u05e8 \u05d0\u05ea \u05d4\u05e1\u05d9\u05d5\u05e8 \u05e9\u05dc\u05da",
    preparing: "...\u05de\u05db\u05d9\u05df \u05d0\u05ea \u05d4\u05e1\u05d9\u05d5\u05e8 \u05e9\u05dc\u05da",
    repeatThat: "\u05ea\u05d2\u05d9\u05d3 \u05e9\u05d5\u05d1",
    pocketMode: "\u05de\u05e6\u05d1 \u05db\u05d9\u05e1", exitPocket: "\u05dc\u05d7\u05e5 \u05dc\u05d9\u05e6\u05d9\u05d0\u05d4",
    saveMoment: "\u05e9\u05de\u05d5\u05e8 \u05e8\u05d2\u05e2", momentSaved: "\u05e0\u05e9\u05de\u05e8",
    speakerMode: "\u05e8\u05de\u05e7\u05d5\u05dc", headphonesMode: "\u05d0\u05d5\u05d6\u05e0\u05d9\u05d5\u05ea",
    speakerWarning: "\u05d4\u05e0\u05de\u05d9\u05db\u05d5 \u05d0\u05ea \u05d4\u05e9\u05de\u05e2 \u2014 \u05d9\u05e9 \u05de\u05d1\u05e7\u05e8\u05d9\u05dd \u05e0\u05d5\u05e1\u05e4\u05d9\u05dd \u05d1\u05d2\u05dc\u05e8\u05d9\u05d4.",
    shortenTour: "\u05e7\u05e6\u05e8 \u05d0\u05ea \u05d4\u05e1\u05d9\u05d5\u05e8", deepenTour: "\u05d9\u05d5\u05ea\u05e8 \u05dc\u05e2\u05d5\u05de\u05e7",
    joinTour: "\u05d4\u05e6\u05d8\u05e8\u05e4 \u05dc\u05e1\u05d9\u05d5\u05e8 \u05e9\u05dc\u05d9",
    tellMeMore: "\u05e1\u05e4\u05e8\u05d5 \u05dc\u05d9 \u05e2\u05d5\u05d3!", kidQuestion: "\u05e9\u05d0\u05dc\u05d4 \u05dc\u05de\u05e9\u05e4\u05d7\u05d4",
    snackBreak: "\u05d4\u05e4\u05e1\u05e7\u05d4 \u05dc\u05d7\u05d8\u05d9\u05e3", wereTired: "\u05e2\u05d9\u05d9\u05e4\u05e0\u05d5",
    nearbyRestrooms: "\u05e9\u05d9\u05e8\u05d5\u05ea\u05d9\u05dd \u05d1\u05e7\u05e8\u05d1\u05ea", nearbyCafe: "\u05e7\u05e4\u05d4 / \u05d7\u05d8\u05d9\u05e4\u05d9\u05dd \u05d1\u05e7\u05e8\u05d1\u05ea",
    resumeTour: "\u05de\u05d5\u05db\u05e0\u05d9\u05dd \u05dc\u05d4\u05de\u05e9\u05d9\u05da",
    parentLock: "\u05e0\u05e2\u05d9\u05dc\u05ea \u05d4\u05d5\u05e8\u05d9\u05dd", unlockHint: "\u05d4\u05d7\u05d6\u05e7 2 \u05e9\u05e0\u05d9\u05d5\u05ea \u05dc\u05e4\u05ea\u05d9\u05d7\u05d4",
    insideVoices: "\u05d6\u05db\u05e8\u05d5 \u2014 \u05d1\u05e7\u05d5\u05dc \u05e9\u05e7\u05d8 \u05d1\u05d2\u05dc\u05e8\u05d9\u05d4!",
    dontTouch: "\u05de\u05e1\u05ea\u05db\u05dc\u05d9\u05dd \u05e8\u05e7 \u05d1\u05e2\u05d9\u05e0\u05d9\u05d9\u05dd!",
    stayClose: "\u05d4\u05d9\u05e9\u05d0\u05e8\u05d5 \u05e7\u05e8\u05d5\u05d1 \u2014 \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05d2\u05d3\u05d5\u05dc!",
    exportSession: "\u05d9\u05d9\u05e6\u05d5\u05d0 \u05e1\u05e9\u05df", viewSources: "\u05de\u05e7\u05d5\u05e8\u05d5\u05ea", reportIssue: "\u05d3\u05d5\u05d5\u05d7 \u05e2\u05dc \u05d1\u05e2\u05d9\u05d4",
    scan: "\u05e1\u05e8\u05d9\u05e7\u05d4",
  },
};

// ── Reorientation sheet localised strings ─────────────────────────────────────
const RL: Record<string, {
  title: string; near: string; lookingFor: string;
  speakDirections: string; fallback: string; close: string;
  defaultGallery: string;
}> = {
  en: { title: "Let\u2019s get you back on track", near: "You should be near", lookingFor: "Looking for:", speakDirections: "Speak directions aloud", fallback: "Can\u2019t find it? Ask any museum staff member \u2014 they can point you the right way. Look for gallery numbers above doorways.", close: "Close", defaultGallery: "The current gallery" },
  es: { title: "Te ayudamos a volver al camino", near: "Deberías estar cerca de", lookingFor: "Buscando:", speakDirections: "Escuchar indicaciones", fallback: "¿No lo encuentras? Pregunta a cualquier empleado del museo \u2014 te indicarán el camino. Busca los números de sala sobre las puertas.", close: "Cerrar", defaultGallery: "La galería actual" },
  he: { title: "בוא נחזיר אותך למסלול", near: "אתה צריך להיות ליד", lookingFor: ":מחפש", speakDirections: "השמע הוראות בקול", fallback: "לא מוצא? שאל כל עובד מוזיאון \u2014 הם ישמחו לעזור. חפש מספרי גלריה מעל הדלתות.", close: "סגור", defaultGallery: "הגלריה הנוכחית" },
};

/** Tiny haptic feedback helper — no-ops when Vibration API unavailable */
function haptic(pattern: number | number[] = 30) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(pattern);
  }
}

function VisitContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t, language } = useI18n();
  const vl = VL[language] ?? VL.en;
  const rl = RL[language] ?? RL.en;
  const museumId = searchParams.get("museum") || "";
  const autoplay = searchParams.get("autoplay") === "true";

  // ── Social mode (couple / solo / friends / kids / field_trip) ─────────────
  const [socialMode, setSocialMode] = useState<string>("solo");
  useEffect(() => {
    const stored = typeof window !== "undefined" ? sessionStorage.getItem("socialMode") : null;
    if (stored) setSocialMode(stored);
  }, []);
  const isCoupleMode = socialMode === "date";
  const isKidsMode = socialMode === "kids";
  const isScholarlyMode = socialMode === "scholarly";
  const isFieldTripMode = socialMode === "field_trip";
  const isCreatorMode = socialMode === "creator";

  // ── Field trip session (student view: announcements, quiz, pause) ────────
  const [fieldTripSessionId, setFieldTripSessionId] = useState<string | null>(null);
  const [fieldTripPaused, setFieldTripPaused] = useState(false);
  const [fieldTripAnnouncement, setFieldTripAnnouncement] = useState<string | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<{
    id: string; question: string; type: string;
    options?: string[]; stopTitle: string; curriculumConnection?: string;
  } | null>(null);
  useEffect(() => {
    if (!isFieldTripMode) return;
    const storedSession = typeof window !== "undefined" ? sessionStorage.getItem("fieldTripSessionId") : null;
    if (storedSession) setFieldTripSessionId(storedSession);
  }, [isFieldTripMode]);

  // ── Family options (age range, routing) ──────────────────────────────────
  const [kidsAgeRange, setKidsAgeRange] = useState<string>("7-10");
  useEffect(() => {
    if (!isKidsMode) return;
    try {
      const stored = typeof window !== "undefined" ? sessionStorage.getItem("familyOptions") : null;
      if (stored) {
        const opts = JSON.parse(stored);
        if (opts.ageRange) setKidsAgeRange(opts.ageRange);
      }
    } catch { /* ignore */ }
  }, [isKidsMode]);

  // ── "Tell me more" expansion for kids stops ──────────────────────────────
  const [showTellMeMore, setShowTellMeMore] = useState(false);

  // ── Kid question visible after stop ──────────────────────────────────────
  const [kidQuestion, setKidQuestion] = useState<string | null>(null);

  // ── Snack/tired break flow ───────────────────────────────────────────────
  const [showBreakMenu, setShowBreakMenu] = useState(false);

  // ── Parent lock (prevents accidental taps) ───────────────────────────────
  const [parentLockActive, setParentLockActive] = useState(false);
  const parentLockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Solo minimal controls — hide secondary buttons behind disclosure ────
  const isSoloMode = !isCoupleMode && !isKidsMode && socialMode !== "friends" && !isScholarlyMode && !isFieldTripMode;
  const [showSecondaryControls, setShowSecondaryControls] = useState(!isSoloMode);

  // ── Audio mode (speaker vs headphones) ───────────────────────────────────
  const [audioMode, setAudioMode] = useState<"headphones" | "speaker">("headphones");
  const [showSpeakerWarning, setShowSpeakerWarning] = useState(false);

  // ── Tour sharing (couple "join my tour") ─────────────────────────────────
  const { copyJoinUrl, justCopied: joinLinkCopied } = useTourSharing();

  // ── Saved moments (couple "save this moment") ────────────────────────────
  const [savedMoments, setSavedMoments] = useState<Array<{ stopId: string; stopTitle: string; savedAt: Date }>>([]);
  const [justSaved, setJustSaved] = useState(false);

  // ── Couple experience (elevated date mode) ────────────────────────────────
  const [sharedFavorites, setSharedFavorites] = useState<SharedFavorite[]>([]);
  const [activeConvStarter, setActiveConvStarter] = useState<ConversationStarter | null>(null);
  const [engagedConversations, setEngagedConversations] = useState<ConversationStarter[]>([]);
  const [showSharedWall, setShowSharedWall] = useState(false);
  const [showOurEvening, setShowOurEvening] = useState(false);
  const [couplePartnerName, setCouplePartnerName] = useState(() => {
    if (typeof window === "undefined") return "";
    return sessionStorage.getItem("couplePartnerName") || "";
  });
  const sharedWall = React.useMemo(() => buildSharedWall(sharedFavorites), [sharedFavorites]);

  // ── Session + plan loading ────────────────────────────────────────────────
  const { session, loading: sessionLoading, updateStopIndex } = useSession();

  const [initialPlan, setInitialPlan] = useState<VisitPlan | null>(null);
  const [initialStopIndex, setInitialStopIndex] = useState(0);
  const [initialSessionId, setInitialSessionId] = useState<string | null>(null);
  const [planLoaded, setPlanLoaded] = useState(false);

  const handleStopIndexChange = useCallback(
    (index: number) => updateStopIndex(index),
    [updateStopIndex],
  );

  const { trackBehavior } = useVisitorMemory();

  // ── Depth hint ref: bridges unified pacing → tour hook for adaptive narration ──
  // A traditional audio guide plays the same track for everyone.
  // This ref lets the tour hook read the pacing engine's depth signal
  // so it can append deeper layers for curious visitors or keep it light
  // for those who are rushing.
  const depthHintRef = useRef<"surface" | "normal" | "deep">("normal");
  const getDepthHint = useCallback(() => depthHintRef.current, []);

  useEffect(() => {
    if (sessionLoading) return;
    if (session && session.visitPlan.museumId === museumId) {
      setInitialPlan(session.visitPlan);
      setInitialStopIndex(session.currentStopIndex);
      setInitialSessionId(session.id);
      setPlanLoaded(true);
      return;
    }
    if (typeof window !== "undefined") {
      const storedPlan = sessionStorage.getItem("visitPlan");
      const storedSessionId = sessionStorage.getItem("sessionId");
      if (storedPlan) {
        try {
          const plan = JSON.parse(storedPlan) as VisitPlan;
          if (plan.museumId === museumId) {
            setInitialPlan(plan);
            setInitialSessionId(storedSessionId);
            sessionStorage.removeItem("visitPlan");
            sessionStorage.removeItem("sessionId");
          }
        } catch {
          /* invalid JSON */
        }
      }
      setPlanLoaded(true);
    }
  }, [museumId, session, sessionLoading]);

  // ── Tour hook ─────────────────────────────────────────────────────────────
  const {
    visitPlan,
    currentStop,
    currentStopIndex,
    state,
    error,
    nextStop,
    previousStop,
    speakCurrentStop,
    speakText,
    togglePlayPause,
    generateTour,
    interruptForQuestion,
    resumeAfterQuestion,
    isInterrupted,
    currentChunkIndex,
    totalChunks,
    ttsProviderInfo,
    conversationHistory,
    jumpToStop,
    stopSpeaking,
    rateLimitInfo,
    setPacing: setTourPacing,
  } = useTour({
    initialPlan,
    initialStopIndex,
    sessionId: initialSessionId,
    onStopIndexChange: handleStopIndexChange,
    getDepthHint,
  } as Parameters<typeof useTour>[0]);

  // ── Recommendations engine (runs during tour, surfaced post-tour) ───────
  const {
    recommendations,
    miniTour: recommendedMiniTour,
    profile: interestProfile,
    topInterests: recTopInterests,
    trackStopView: recTrackStopView,
    trackQuestion: recTrackQuestion,
    trackFavorite: recTrackFavorite,
    generatePersonalMiniTour,
  } = useRecommendations(visitPlan, currentStopIndex, language as Language);

  // ── Gallery status + mid-tour reroute engine ───────────────────────────
  // Polls /api/gallery/status every 2 min. When a gallery becomes
  // inaccessible or crowded, generates a reroute plan and voice notification.
  const {
    hasReroute,
    reroutePlan: galleryReroutePlan,
    applyReroute: applyGalleryReroute,
    dismissReroute: dismissGalleryReroute,
    voiceNotification: rerouteVoiceNotification,
    isPolling: isGalleryPolling,
  } = useGalleryStatus(visitPlan, currentStopIndex, language as "en" | "es" | "he");

  // ── Reroute handler: accept reroute, update plan, speak notification ──
  const [rerouteApplied, setRerouteApplied] = useState(false);
  const handleAcceptReroute = useCallback(() => {
    const updatedPlan = applyGalleryReroute();
    if (updatedPlan && rerouteVoiceNotification) {
      // Speak the reroute notification in the guide's voice
      speakText(rerouteVoiceNotification);
      setRerouteApplied(true);
      // Clear the flash after 5 seconds
      setTimeout(() => setRerouteApplied(false), 5000);
    }
  }, [applyGalleryReroute, rerouteVoiceNotification, speakText]);

  // ── Computed values (derived from tour state) ─────────────────────────────
  const isPlaying = state === "speaking";
  const isLoading = state === "generating" || (state === "idle" && !planLoaded);
  const hasNextStop = visitPlan
    ? currentStopIndex < visitPlan.stops.length - 1
    : false;
  const hasPreviousStop = currentStopIndex > 0;

  // ── UI state ──────────────────────────────────────────────────────────────
  const [hasUserStarted, setHasUserStarted] = useState(autoplay);
  const [showHelp, setShowHelp] = useState(false);
  const [walkingTransition, setWalkingTransition] = useState<string | null>(null);
  const [navContext, setNavContext] = useState<NavContextType | null>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [showPostTourSummary, setShowPostTourSummary] = useState(false);
  const [postTourSummary, setPostTourSummary] = useState<VisitSummaryData | null>(null);
  const [showShareCard, setShowShareCard] = useState(false);
  const [shareVisitSummary, setShareVisitSummary] = useState<VisitSummary | null>(null);
  const [isFirstEverTour, setIsFirstEverTour] = useState(false);

  // ── First-timer contextual tips ──────────────────────────────────────────
  const [isFirstTimerMode, setIsFirstTimerMode] = useState(false);
  const [contextualTips] = useState<ContextualTip[]>(() => buildContextualTips((language as "en" | "es" | "he") || "en"));
  const [shownTipIds, setShownTipIds] = useState<Set<string>>(new Set());
  const [activeTip, setActiveTip] = useState<ContextualTip | null>(null);

  const [showFirstTimerWelcome, setShowFirstTimerWelcome] = useState(false);

  // Detect first-timer on mount
  useEffect(() => {
    const isFirst = isFirstTimeVisitor();
    setIsFirstTimerMode(isFirst);
    if (isFirst) setShowFirstTimerWelcome(true);
  }, []);

  // Select contextual tip when stop changes
  useEffect(() => {
    if (!isFirstTimerMode || !currentStop || !visitPlan) return;
    const tip = selectContextualTip(
      contextualTips,
      currentStop,
      currentStopIndex,
      visitPlan.stops.length,
      shownTipIds,
    );
    if (tip) {
      // Small delay so it doesn't compete with narration start
      const timer = setTimeout(() => setActiveTip(tip), 3000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [isFirstTimerMode, currentStop?.id, currentStopIndex]);

  const handleDismissTip = useCallback((tipId: string) => {
    setShownTipIds(prev => new Set(prev).add(tipId));
    setActiveTip(null);
  }, []);

  const hasAutoStarted = useRef(false);
  const walkingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [walkingProgress, setWalkingProgress] = useState(0);
  const walkingProgressRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const tourStartedAtRef = useRef<number>(Date.now());
  const [scanOpen, setScanOpen] = useState(false);

  // ── Reading Guide mode detection ────────────────────────────────────────
  // Activates when:
  //   1. No premium TTS available (auto-detect), OR
  //   2. User explicitly enables "Reading Guide" in accessibility settings
  // This is NOT a fallback — for deaf/HoH visitors, this IS the product.
  // Rich structured narration with sections, detail pointers, rhythm markers,
  // ASL video integration, and visual rhythm indicators.
  const isTextOnlyMode = a11ySettings.readingGuide ||
    ttsProviderInfo?.provider === "browser" || 
    (ttsProviderInfo !== null && !ttsProviderInfo.isPremium);

  // ── Last QA answer (for text-only display) ──────────────────────────────
  const lastQAAnswer = conversationHistory
    ?.filter(m => m.role === "assistant")
    .at(-1)?.content;
  // ── Save this moment (couple + solo) ─────────────────────────────────────
  const saveMoment = useCallback((reaction?: SharedFavorite["reaction"]) => {
    if (!currentStop) return;
    const m = { stopId: currentStop.id, stopTitle: currentStop.title, savedAt: new Date() };
    setSavedMoments((prev) => {
      if (prev.some((p) => p.stopId === m.stopId)) return prev;
      return [...prev, m];
    });

    // In couple mode, also add to shared favorites wall
    if (isCoupleMode) {
      const myName = typeof window !== "undefined" ? sessionStorage.getItem("visitorName") || "You" : "You";
      const fav = createSharedFavorite("partner1", myName, currentStop, currentStopIndex, undefined, reaction);
      setSharedFavorites(prev => {
        if (prev.some(f => f.savedBy === "partner1" && f.stopIndex === currentStopIndex)) return prev;
        return [...prev, fav];
      });
    }

    setJustSaved(true);
    haptic([15, 50, 15]);
    setTimeout(() => setJustSaved(false), 1500);
  }, [currentStop, currentStopIndex, isCoupleMode]);

  // ── Couple: generate conversation starters between stops ────────────────
  useEffect(() => {
    if (!isCoupleMode || !visitPlan || !currentStop) return;
    // Only show when a stop has just finished playing (transition moment)
    if (state !== "ready" || isPlaying) return;
    // Don't re-show if already dismissed for this stop
    if (activeConvStarter?.afterStopIndex === currentStopIndex) return;

    const starters = generateConversationStarters(
      currentStop,
      currentStopIndex,
      visitPlan.stops.length,
      (language as "en" | "es" | "he") || "en",
    );
    if (starters.length > 0) {
      setActiveConvStarter(starters[0]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStopIndex, isCoupleMode, state]);

  // Transcript is always visible — the guide speaks AND shows the text.
  // Smart transcript visibility:
  //  - Auto-show in text-only mode (audio can't play).
  //  - Auto-show after audio failure (fallback).
  //  - Auto-hide during successful audio playback (less clutter).
  //  - Visitor can always toggle manually; manual choice is sticky.
  const [showNarrationText, setShowNarrationText] = useState(true);
  const userToggledTranscript = useRef(false);

  // Auto-hide narration panel once audio is playing successfully
  // (but respect the visitor's manual toggle).
  useEffect(() => {
    if (userToggledTranscript.current) return; // user chose — don't override
    if (isTextOnlyMode) {
      setShowNarrationText(true);
    } else if (isPlaying) {
      // Audio is working — collapse transcript to reduce noise
      setShowNarrationText(false);
    } else if (state === "ready" || state === "paused") {
      // Audio stopped — show text so visitor can read
      setShowNarrationText(true);
    }
  }, [isPlaying, isTextOnlyMode, state]);

  const toggleNarrationText = useCallback((show: boolean) => {
    userToggledTranscript.current = true;
    setShowNarrationText(show);
  }, []);

  // Pocket mode — keeps screen awake during audio
  const { isPocketMode, togglePocketMode } = usePocketMode(isPlaying);

  // ── Unified pacing engine (ARCH-02: single source of truth) ──────────
  // Replaces the former useHeartbeat + useFeedback duo.
  // All engagement signals (heartbeat, feedback, pauses, skips, etc.)
  // flow through a single PacingAdaptationEngine.
  const pacing = usePacing({
    totalStops: visitPlan?.stops.length ?? 0,
    expectedStopDurationMin: 5,
    language,
    onGuidePhrase: (phrase) => setTimeout(() => speakText(phrase), 500),
    onProfileChange: (profile) => {
      console.log("[Pacing] Profile changed to:", profile);
    },
    enabled: hasUserStarted && !!visitPlan,
  });

  // Sync pacing depth into the depth hint ref used by useTour
  useEffect(() => {
    depthHintRef.current = pacing.depthLevel;
  }, [pacing.depthLevel]);

  // ── ARCH-02: Bridge voicePacing from pacing engine → TTS pipeline ──
  // The PacingAdaptationEngine outputs voicePacing ("calm" | "normal" | "fast")
  // based on the visitor's engagement profile. This effect syncs that output
  // into useTour's pacing state, which flows into the /api/voice/tts request.
  // Without this bridge, the engine adapts but TTS stays at the default rate.
  useEffect(() => {
    const enginePacing = pacing.pacingState.voicePacing;
    if (enginePacing) {
      setTourPacing(enginePacing);
    }
  }, [pacing.pacingState.voicePacing, setTourPacing]);

  // Accessibility
  const { settings: a11ySettings, announce } = useAccessibility();

  // ── Eyes-free mode state (VoiceOver/TalkBack) ──────────────────────────
  const isEyesFreeMode = a11ySettings.screenReaderOptimized;
  const [audioDescEnabled, setAudioDescEnabled] = useState(a11ySettings.audioDescriptions);
  const [currentAudioDesc, setCurrentAudioDesc] = useState<ArtworkAudioDescription | null>(null);
  const [eyesFreeAnnouncementQueue, setEyesFreeAnnouncementQueue] = useState<QueuedAnnouncement[]>([]);

  // Queue an announcement with deduplication
  const queueAnnouncement = useCallback((message: string, priority: "polite" | "assertive", category: QueuedAnnouncement["category"]) => {
    const ann = createAnnouncement(message, priority, category);
    setEyesFreeAnnouncementQueue(prev => deduplicateQueue([...prev, ann]));
    announce(message, priority);
  }, [announce]);

  // ── Express mode state (time-limited tours) ──────────────────────────────
  const [expressSession, setExpressSession] = useState<ExpressModeSession | null>(null);
  const [closingInfo, setClosingInfo] = useState<ClosingTimeInfo | null>(null);
  const [showExpressOffer, setShowExpressOffer] = useState(false);
  const [showExpressOverlay, setShowExpressOverlay] = useState(false);
  const [expressStopIndex, setExpressStopIndex] = useState(0);
  const [isExpressMode, setIsExpressMode] = useState(false);

  // ── Multilingual state ─────────────────────────────────────────────────────
  const [tourLanguage, setTourLanguage] = useState<ExpandedLanguage>(() => {
    if (typeof window !== "undefined") {
      return (sessionStorage.getItem("tour_language") as ExpandedLanguage) || (language as ExpandedLanguage) || "en";
    }
    return (language as ExpandedLanguage) || "en";
  });
  const [showBasicBanner, setShowBasicBanner] = useState(true);
  const contentStrategy = useMemo(
    () => getContentStrategy(tourLanguage, museumId),
    [tourLanguage, museumId],
  );

  // ── After-dark / special event state ────────────────────────────────────────
  const [afterDarkSession, setAfterDarkSession] = useState<AfterDarkSession | null>(null);
  const [showAfterDarkBanner, setShowAfterDarkBanner] = useState(true);
  const [showThemedOverlay, setShowThemedOverlay] = useState(false);
  const [themedStopIndex, setThemedStopIndex] = useState(0);

  useEffect(() => {
    if (!museumId) return;
    const session = createAfterDarkSession(museumId);
    setAfterDarkSession(session);
    // Join event's social pulse if active
    if (session.socialPulseEventId) {
      joinEvent(session.socialPulseEventId);
    }
    return () => {
      // Leave event on cleanup
      if (session.socialPulseEventId) {
        // leaveEvent handled on unmount
      }
    };
  }, [museumId]);

  // Check closing time periodically
  useEffect(() => {
    if (!museumId || !hasUserStarted) return;
    const check = () => {
      const info = getClosingTimeInfo(museumId);
      setClosingInfo(info);
      // Auto-suggest express mode when time is limited
      if (info.suggestExpressMode && !isExpressMode && !showExpressOffer && !expressSession) {
        setShowExpressOffer(true);
      }
    };
    check();
    const interval = setInterval(check, 60_000); // re-check every minute
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [museumId, hasUserStarted, isExpressMode]);

  const activateExpressMode = useCallback(() => {
    setShowExpressOffer(false);
    const staticMuseum = MUSEUMS[museumId];
    if (!staticMuseum) return;

    // Find current section from current stop
    const currentSectionId = currentStop?.sectionHint
      ? (staticMuseum.sections.find(s =>
          s.name === currentStop.sectionHint || s.highlights.some(h => h.title === currentStop.title)
        )?.id || staticMuseum.sections[0]?.id || "entrance")
      : (staticMuseum.sections[0]?.id || "entrance");

    const visitedIds = visitPlan?.stops
      .slice(0, currentStopIndex + 1)
      .map(s => {
        const sec = staticMuseum.sections.find(sec =>
          sec.name === s.sectionHint || sec.highlights.some(h => h.title === s.title)
        );
        return sec?.id;
      })
      .filter(Boolean) as string[] || [];

    const session = createExpressModeSession({
      museum: staticMuseum,
      museumId,
      currentSectionId,
      visitedSectionIds: visitedIds,
      timeAvailableMin: closingInfo?.minutesUntilClose ?? 20,
      maxStops: 3,
      language: (language as "en" | "es" | "he") || "en",
    });

    setExpressSession(session);
    setShowExpressOverlay(true);
  }, [museumId, currentStop, currentStopIndex, visitPlan, closingInfo, language]);

  const startExpressTour = useCallback(() => {
    setShowExpressOverlay(false);
    setIsExpressMode(true);
    setExpressStopIndex(0);
  }, []);

  // Process eyes-free focus after stop changes
  useEffect(() => {
    if (!currentStop) return;
    // Focus management: move focus to the stop title
    executeFocusDirective("stop_changed");
    // Haptic: arrived at stop
    fireHaptic("stop_arrived");
    // Queue stop announcement
    queueAnnouncement(
      `${language === "es" ? "Parada" : language === "he" ? "תחנה" : "Stop"} ${currentStopIndex + 1}${visitPlan ? ` ${language === "es" ? "de" : language === "he" ? "מתוך" : "of"} ${visitPlan.stops.length}` : ""}: ${currentStop.title}`,
      "assertive",
      "stop",
    );
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStop?.id]);

  // ── Track current spoken text for captions + transcript ─────────────
  // Derives the current spoken text from the stop's content segments.
  // Updates whenever the current stop or playing state changes.
  const [currentSpokenText, setCurrentSpokenText] = useState<string>("");
  const [transcriptEntries, setTranscriptEntries] = useState<
    { id: string; text: string; timestamp: number; isCurrent: boolean; type: "narration" | "description" | "qa" | "system" }[]
  >([]);

  // When current stop changes, build the text that would be spoken.
  // Mirrors the priority logic in speakCurrentStop (use-tour.ts):
  //   1. Full composed narration from scriptwriter (narrative.spokenNarration / shortSpokenText)
  //   2. Individual fields (arrival + lookAt + context) when richer
  //   3. Fallback
  useEffect(() => {
    if (!currentStop) return;

    const fullNarration = (currentStop as any).narrative?.spokenNarration
      || currentStop.shortSpokenText
      || "";
    const individualFields = [
      currentStop.arrivalSpoken,
      currentStop.lookAtSpoken,
      currentStop.contextSpoken,
    ].filter(Boolean);
    const individualText = individualFields.join(" ");

    const fullWords = fullNarration.split(/\s+/).length;
    const individualWords = individualText.split(/\s+/).length;

    let fullText: string;
    if (fullNarration.trim() && fullWords > individualWords * 1.5) {
      fullText = fullNarration;
    } else if (individualFields.length > 0) {
      fullText = individualText;
    } else if (fullNarration.trim()) {
      fullText = fullNarration;
    } else {
      fullText = "";
    }
    setCurrentSpokenText(fullText);

    // Add to transcript
    if (fullText.trim()) {
      setTranscriptEntries(prev => {
        const updated = prev.map(e => ({ ...e, isCurrent: false }));
        return [...updated, {
          id: `stop-${currentStop.id}-${Date.now()}`,
          text: fullText,
          timestamp: Date.now(),
          isCurrent: true,
          type: "narration" as const,
        }].slice(-100); // Keep last 100 entries
      });
    }

    // Audio description for visually impaired users
    // Uses the rich eyes-free engine when audioDescEnabled, else falls back to basic
    if (audioDescEnabled || a11ySettings.audioDescriptions) {
      const richAD = buildArtworkAudioDescription(
        currentStop,
        currentStopIndex,
        toContentLanguage(language),
      );
      setCurrentAudioDesc(richAD);
      // Add to transcript
      setTranscriptEntries(prev => [...prev, {
        id: `desc-${currentStop.id}-${Date.now()}`,
        text: richAD.fullSpokenText,
        timestamp: Date.now(),
        isCurrent: false,
        type: "description" as const,
      }]);
      // Speak the audio description BEFORE narration via neural TTS
      setTimeout(() => {
        speakText(richAD.fullSpokenText);
      }, 500);
    } else {
      setCurrentAudioDesc(null);
    }

    // Announce stop change to screen readers (via accessibility context)
    announce(`${t.visit.stop} ${currentStop.order}: ${currentStop.title}`, "assertive");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStop?.id, audioDescEnabled, a11ySettings.audioDescriptions]);

  // ── Text-only reading progress ──────────────────────────────────────────
  // In text-only mode, track how long the narration text has been visible
  // so we can show a subtle reading progress and not immediately push
  // the visitor to the next stop.
  const [textReadProgress, setTextReadProgress] = useState(0);
  const textReadTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  
  useEffect(() => {
    if (textReadTimerRef.current) {
      clearInterval(textReadTimerRef.current);
      textReadTimerRef.current = null;
    }
    
    if (isTextOnlyMode && currentSpokenText && !isPlaying) {
      setTextReadProgress(0);
      const wordCount = currentSpokenText.split(/\s+/).length;
      const readTimeMs = Math.max(5000, wordCount * 200); // ~200ms per word, min 5s
      const intervalMs = 100;
      const steps = readTimeMs / intervalMs;
      let step = 0;
      
      textReadTimerRef.current = setInterval(() => {
        step++;
        setTextReadProgress(Math.min(1, step / steps));
        if (step >= steps) {
          if (textReadTimerRef.current) clearInterval(textReadTimerRef.current);
        }
      }, intervalMs);
    }
    
    return () => {
      if (textReadTimerRef.current) clearInterval(textReadTimerRef.current);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStop?.id, isTextOnlyMode]);

  // Auto-start when autoplay=true (ref prevents re-firing)
  // If first-timer welcome is showing, wait until it's dismissed.
  useEffect(() => {
    if (
      autoplay &&
      !hasAutoStarted.current &&
      visitPlan &&
      state === "ready" &&
      !isLoading &&
      !showFirstTimerWelcome
    ) {
      hasAutoStarted.current = true;
      setHasUserStarted(true);
      tourStartedAtRef.current = Date.now();
      // Brief settling pause — let the visitor orient to the screen
      // before the guide begins. Mirrors a real guide making eye contact.
      setTimeout(() => speakCurrentStop(), 1200);
    }
  }, [autoplay, visitPlan, state, isLoading, speakCurrentStop, showFirstTimerWelcome]);

  // Track stop views + dismiss feedback on stop change
  // NOTE: We destructure the stable callbacks to avoid depending on the
  // entire `pacing` object (which changes on every state update and would
  // cause an infinite re-render loop).
  const { onStopChange: pacingOnStopChange, onStopChanged: pacingOnStopChanged } = pacing;
  useEffect(() => {
    if (currentStop && hasUserStarted) {
      trackBehavior({
        type: "stop_view",
        stopId: currentStop.id,
        timestamp: Date.now(),
      });
      pacingOnStopChange(currentStopIndex);
      pacingOnStopChanged(currentStopIndex);
    }
  }, [currentStop?.id, currentStopIndex, hasUserStarted, trackBehavior, pacingOnStopChange, pacingOnStopChanged]);

  // Detect when guide finishes speaking a stop → show feedback prompt
  const prevStateRef = useRef(state);
  useEffect(() => {
    const wasSpeaking = prevStateRef.current === "speaking";
    prevStateRef.current = state;

    if (wasSpeaking && state === "ready" && currentStop && hasUserStarted) {
      // Track this stop view in the recommendations engine
      // Approximate time: ~30s per stop if we don't have exact timings
      recTrackStopView(currentStop, 30);

      // In text-only mode, give the reader time to actually read before
      // asking for feedback. Estimate ~200ms per word, minimum 8 seconds.
      const delayMs = isTextOnlyMode
        ? Math.max(8000, (currentSpokenText?.split(/\s+/).length ?? 40) * 200)
        : 800;
      const timer = setTimeout(() => {
        pacing.onStopFinished(
          currentStopIndex,
          currentStop.id,
          currentStop.title,
          // Pass content tags for preference tracking
          [
            currentStop.sectionHint,
            // Add any other tag-like fields from the stop
          ].filter((t): t is string => !!t),
        );
      }, delayMs);
      return () => clearTimeout(timer);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, currentStop?.id, currentStopIndex, hasUserStarted]);

  const handleBack = () => router.push("/");

  // ── Finish tour — speak unified closing + record success + show celebration ──
  // ARCH-01: Uses the unified tour-closing-dispatcher for all closings.
  // Personalizes based on what the visitor actually did (lingered, loved, asked).
  const handleFinishTour = useCallback(async () => {
    if (!visitPlan) {
      handleBack();
      return;
    }

    // ── Build runtime personalization from pacing engine state ──
    // This data was unavailable when the tour was generated — it's the
    // visitor's actual behavior during the live session.
    const personalization: ClosingPersonalization = {
      engagementProfile: pacing.profile,
      feedbackMomentum: pacing.pacingState.feedbackMomentum,
      questionsAsked: pacing.pacingState._debug.signalCount, // approximation
      lovedTags: pacing.pacingState.lovedTags,
      durationMinutes: Math.round((Date.now() - tourStartedAtRef.current) / 60_000),
    };

    // Map loved/lingered tags back to stop titles when possible
    const lovedStopTitles = pacing.feedbackHistory
      .filter(f => f.rating === "loved")
      .map(f => visitPlan.stops[f.stopIndex]?.title)
      .filter((t): t is string => !!t);
    if (lovedStopTitles.length > 0) {
      personalization.lovedStops = lovedStopTitles;
    }

    // ── Generate the unified closing ──
    const closingCtx = buildClosingContextFromPlan(
      visitPlan as Parameters<typeof buildClosingContextFromPlan>[0],
      language as Language,
      personalization,
    );
    const closing = generateUnifiedClosing(closingCtx);

    // Update narration text for text-only mode
    setCurrentSpokenText(closing.plainText);

    // Speak the closing
    await speakText(closing.fullClosingText);

    // Brief pause before celebration
    await new Promise(resolve => setTimeout(resolve, 1500));

    const durationMin = Math.round((Date.now() - tourStartedAtRef.current) / 60_000);
    const wasFirst = recordTourSuccess({
      museumId: visitPlan.museumId,
      museumName: visitPlan.museumName,
      stopsVisited: currentStopIndex + 1,
      totalStops: visitPlan.stops.length,
      durationMin: durationMin || visitPlan.estimatedDurationMin,
      completedAt: new Date().toISOString(),
      language,
    });

    setIsFirstEverTour(wasFirst);
    setShowCelebration(true);

    // Eyes-free: tour complete haptic + announcement
    fireHaptic("tour_complete");
    queueAnnouncement(
      language === "es" ? "¡Tour completo! Gracias por tu visita." : language === "he" ? "הסיור הסתיים! תודה שביקרת." : "Tour complete! Thank you for visiting with MuseStream.",
      "assertive",
      "stop",
    );
    executeFocusDirective("tour_complete");
  }, [visitPlan, currentStopIndex, handleBack, speakText, language, pacing, queueAnnouncement]);

  // ── Post-tour summary — activated when user taps "Done" on celebration ──
  const handleCelebrationDone = useCallback(() => {
    if (!visitPlan) {
      handleBack();
      return;
    }
    const durationMin =
      Math.round((Date.now() - tourStartedAtRef.current) / 60_000) ||
      visitPlan.estimatedDurationMin;

    // Build lightweight per-stop data from feedback
    const timeSpentPerStop: Record<string, number> = {};
    const questionsPerStop: Record<string, number> = {};
    const favorites = new Set<string>();

    // Build a lookup of feedback ratings by stop index
    const ratingByIndex = new Map(
      pacing.feedbackHistory.map((f) => [f.stopIndex, f.rating]),
    );

    // Collect favorites from feedback ratings
    visitPlan.stops.forEach((stop, idx) => {
      // Approximate time per stop (evenly distributed)
      timeSpentPerStop[stop.id] = Math.round((durationMin * 60) / (currentStopIndex + 1));
      questionsPerStop[stop.id] = 0;
      if (ratingByIndex.get(idx) === "loved") {
        favorites.add(stop.id);
      }
    });

    const summary = generateVisitSummary(
      visitPlan,
      currentStopIndex + 1,
      timeSpentPerStop,
      questionsPerStop,
      favorites,
      [],
      durationMin,
      language as Language,
    );

    setPostTourSummary(summary);

    // Build personality-based summary for ShareableCard
    const avgStopTime = Math.round((durationMin * 60) / Math.max(currentStopIndex + 1, 1));
    const topicsExplored = visitPlan.stops
      .slice(0, currentStopIndex + 1)
      .map((s) => s.sectionHint)
      .filter((x): x is string => !!x);
    const personality = determineMuseumPersonality(
      durationMin,
      currentStopIndex + 1,
      avgStopTime,
      0, // questions asked — approximate
      topicsExplored,
      language as "en" | "es" | "he",
    );
    const memorableFacts = extractMemorableFacts(
      topicsExplored,
      0,
      visitPlan.museumName,
      language as "en" | "es" | "he",
    );
    setShareVisitSummary({
      museumName: visitPlan.museumName,
      duration: durationMin,
      stopsVisited: currentStopIndex + 1,
      totalStops: visitPlan.stops.length,
      averageStopTime: avgStopTime,
      questionsAsked: 0,
      topicsExplored,
      personality,
      memorableFacts,
      language: language as "en" | "es" | "he",
    });

    // ── Persist visit to history (surfaces in /history page) ──
    saveVisitToHistory(summary);

    // ── Generate personalized mini-tour for recommendations ──
    generatePersonalMiniTour();

    setShowCelebration(false);
    setShowPostTourSummary(true);
  }, [visitPlan, currentStopIndex, handleBack, pacing, language, generatePersonalMiniTour]);

  // ── Next stop data (for walking directions) ─────────────────────────────
  const nextStopData = visitPlan?.stops[currentStopIndex + 1] ?? null;

  // ── handleNextStop — build navigation context, speak directions, advance ──
  // ── Scan sheet open/close ──────────────────────────────────────────────
  const [wasSpeakingOnScanOpen, setWasSpeakingOnScanOpen] = useState(false);

  const openScan = useCallback(() => {
    // Remember if guide was speaking so the scan sheet can show "Audio paused"
    setWasSpeakingOnScanOpen(isPlaying);
    // Pause any playing audio before opening the scanner
    if (isPlaying) stopSpeaking();
    setScanOpen(true);
  }, [isPlaying, stopSpeaking]);

  const closeScan = useCallback(() => {
    setScanOpen(false);
    setWasSpeakingOnScanOpen(false);
    // Don't auto-resume — user taps Play when ready
  }, []);

  // ── Serendipity "Scan Anything" sheet ──────────────────────────────────
  const [serendipityOpen, setSerendipityOpen] = useState(false);
  const [wasSpeakingOnSerendipity, setWasSpeakingOnSerendipity] = useState(false);

  const openSerendipity = useCallback(() => {
    setWasSpeakingOnSerendipity(isPlaying);
    if (isPlaying) stopSpeaking();
    setSerendipityOpen(true);
  }, [isPlaying, stopSpeaking]);

  const closeSerendipity = useCallback(() => {
    setSerendipityOpen(false);
    setWasSpeakingOnSerendipity(false);
  }, []);

  const handleSerendipityInsert = useCallback((insertAfterIndex: number, narration: SerendipityNarration) => {
    if (!visitPlan) return;
    const updated = applyTourInsertion(visitPlan, insertAfterIndex, narration.artwork as any);
    // The tour hook manages visitPlan internally — we need to update it.
    // For now, speak the narration immediately as confirmation.
    speakText(narration.spokenText);
    if (process.env.NODE_ENV === "development") {
      console.log("[Serendipity] Inserted stop after index", insertAfterIndex, "→", narration.title);
    }
  }, [visitPlan, speakText]);

  const handleNextStop = useCallback(() => {
    if (!hasNextStop || !nextStopData || !currentStop) return;

    // Detect if this is a skip (user advancing before narration finished)
    if (isPlaying || (isTextOnlyMode && textReadProgress < 0.8)) {
      pacing.onSkip();
    }

    // Get the raw walking direction
    const direction = nextStopData.walkingInstruction;

    // Resolve museum data for floor plan
    const museum = museumId ? MUSEUMS[museumId] || null : null;

    // Find section IDs for current + next stops
    const fromSectionId = museum
      ? findSectionForHighlight(museumId, currentStop.title)?.id
      : undefined;
    const toSectionId = museum
      ? findSectionForHighlight(museumId, nextStopData.title)?.id
      : undefined;

    // Collect all section IDs on the tour path for mini-map highlighting
    const tourSectionIds = (visitPlan?.stops || [])
      .map(s => museum ? findSectionForHighlight(museumId, s.title)?.id : undefined)
      .filter((id): id is string => !!id);

    // Build the spoken direction (use existing data or generate fallback)
    const spokenDirection = direction
      || generateFallbackGuidance(
           currentStop.title,
           nextStopData.title,
           nextStopData.sectionHint,
           toContentLanguage(language),
         );

    // Build full navigation context (step-by-step + floor plan)
    const nav = buildNavigationContext({
      museum,
      fromTitle: currentStop.title,
      fromSection: currentStop.sectionHint,
      fromSectionId,
      toTitle: nextStopData.title,
      toSection: nextStopData.sectionHint,
      toSectionId,
      walkingDirection: spokenDirection,
      passBy: nextStopData.transitionSpoken
        ? undefined // pass-by already baked into transitionSpoken
        : undefined,
      tourSectionIds,
      language: toContentLanguage(language),
    });

    // Set navigation state
    setNavContext(nav);
    setWalkingTransition(spokenDirection);

    // Eyes-free: haptic direction hint + screen reader announcement
    if (spokenDirection) {
      const dirHaptic = inferDirectionalHaptic(spokenDirection);
      fireHaptic(dirHaptic);
      queueAnnouncement(
        `${language === "es" ? "Dirección" : language === "he" ? "כיוון" : "Walking direction"}: ${spokenDirection}`,
        "assertive",
        "navigation",
      );
      executeFocusDirective("walking_started");
    }

    // Speak: navigation → transition tease → walking commentary.
    // Human guides fill walks with anticipation ("You're going to love
    // what's next"). Audio guides: silence. We do both.
    const transitionTease = currentStop.transitionSpoken || "";
    const walkingCommentary = (nextStopData as any)?.walkingCommentaryPlainText
      || (nextStopData as any)?.narrative?.walkingCommentaryPlainText
      || "";
    const walkParts = [
      nav.sequence.spokenSummary,
      transitionTease,
      walkingCommentary,
    ].filter(Boolean);
    speakText(walkParts.join("  ...  "));

    // Clear any previous timer
    if (walkingTimerRef.current) clearTimeout(walkingTimerRef.current);
    if (walkingProgressRef.current) clearInterval(walkingProgressRef.current);

    // Haptic feedback on transition start (subtle pulse)
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(80);
    }

    // Auto-advance after walking time (minimum 5s, use estimated time + buffer).
    // Use jumpToStop instead of nextStop to avoid re-speaking the transition —
    // walking directions have already been spoken above.
    const nextIdx = currentStopIndex + 1;
    const autoAdvanceMs = Math.max(5000, nav.sequence.totalSeconds * 1000 + 2000);

    // Walking progress indicator (updates every 200ms for smooth animation)
    setWalkingProgress(0);
    const progressStep = 200 / autoAdvanceMs;
    walkingProgressRef.current = setInterval(() => {
      setWalkingProgress((prev) => Math.min(1, prev + progressStep));
    }, 200);

    walkingTimerRef.current = setTimeout(() => {
      if (walkingProgressRef.current) clearInterval(walkingProgressRef.current);
      setWalkingProgress(0);
      setWalkingTransition(null);
      setNavContext(null);
      // Haptic feedback on arrival
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate([50, 100, 50]);
      }
      jumpToStop(nextIdx);
    }, autoAdvanceMs);
  }, [hasNextStop, nextStopData, currentStop, museumId, visitPlan, language, jumpToStop, currentStopIndex, speakText, isPlaying, isTextOnlyMode, textReadProgress, pacing]);

  // Allow user to skip walking transition early ("I'm there")
  const skipWalkingTransition = useCallback(() => {
    if (walkingTimerRef.current) clearTimeout(walkingTimerRef.current);
    if (walkingProgressRef.current) clearInterval(walkingProgressRef.current);
    setWalkingProgress(0);
    setWalkingTransition(null);
    setNavContext(null);
    // Haptic tap to confirm "arrived"
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(50);
    }
    // Jump directly — walking directions were already spoken
    jumpToStop(currentStopIndex + 1);
  }, [jumpToStop, currentStopIndex]);

  // Keyboard nav (must be after handleNextStop is defined)
  useKeyboardNavigation({
    onNext: hasNextStop ? handleNextStop : undefined,
    onPrevious: hasPreviousStop ? previousStop : undefined,
    onPlayPause: togglePlayPause,
    onEscape: () => router.push("/"),
    enabled: hasUserStarted && !showHelp,
  });

  // ── Primary action (context-sensitive) ────────────────────────────────────
  const primaryAction = (() => {
    if (isLoading || !visitPlan)
      return {
        label: vl.loading,
        Icon: Loader2,
        action: () => {},
        color: "bg-muted text-muted-foreground cursor-wait",
      };
    if (walkingTransition)
      return {
        label: vl.imThere,
        Icon: Check,
        action: skipWalkingTransition,
        color: "bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white",
      };
    if (isPlaying)
      return {
        label: vl.pause,
        Icon: Pause,
        action: togglePlayPause,
        color: "bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white",
      };
    if (state === "paused")
      return {
        label: vl.resume,
        Icon: Play,
        action: togglePlayPause,
        color:
          "bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white",
      };
    if (hasNextStop) {
      if (isTextOnlyMode && textReadProgress < 1) {
        return {
          label: vl.reading,
          Icon: BookOpen,
          action: handleNextStop,
          color: "bg-muted text-muted-foreground hover:bg-[var(--sage)] hover:text-white",
        };
      }
      return {
        label: vl.nextStop,
        Icon: ChevronRight,
        action: handleNextStop,
        color:
          "bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white",
      };
    }
    return {
      label: vl.finishTour,
      Icon: Check,
      action: handleFinishTour,
      color: "bg-muted text-foreground hover:bg-muted/80",
    };
  })();

  // ── Guide state label ─────────────────────────────────────────────────────
  const guideStateLabel = isLoading
    ? vl.stLoading
    : walkingTransition
      ? vl.stWalking
      : isInterrupted
        ? vl.stListening
        : isPlaying && !isTextOnlyMode
          ? vl.stSpeaking
          : state === "paused"
            ? vl.stPaused
            : !visitPlan
              ? vl.stLoading
              : isTextOnlyMode && currentSpokenText
                ? vl.stRead
                : hasNextStop
                  ? vl.stReady
                  : vl.stComplete;

  // ── Error state ───────────────────────────────────────────────────────────
  if (state === "error") {
    return (
      <ErrorState
        message={error || "Tour generation did not produce a valid result."}
        onRetry={() => generateTour(museumId)}
        onBack={handleBack}
      />
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <main
      className="min-h-dvh bg-background flex flex-col"
      id="main-content"
      aria-label={language === "es" ? "Pantalla de tour guiado" : language === "he" ? "מסך סיור מודרך" : "Guided tour screen"}
    >
      {/* ── Overlays ── */}

      {/* Tour Preview (non-autoplay only) */}
      <AnimatePresence>
        {!isLoading && visitPlan && !hasUserStarted && state === "ready" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background z-50"
            role="dialog"
            aria-modal="true"
            aria-label={language === "es" ? "Vista previa del tour" : language === "he" ? "תצוגה מקדימה של הסיור" : "Tour preview — review your stops before starting"}
          >
            <TourPreview
              visitPlan={visitPlan}
              onStartTour={() => {
                setHasUserStarted(true);
                tourStartedAtRef.current = Date.now();
                setTimeout(() => speakCurrentStop(), 300);
              }}
              onRegenerate={async () => {
                if (museumId) {
                  setHasUserStarted(false);
                  await generateTour(museumId, {
                    duration: visitPlan.estimatedDurationMin,
                    vibe: "highlights",
                    language: language as "en" | "es",
                  });
                }
              }}
              language={language as "en" | "es" | "he"}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading */}
      <AnimatePresence>
        {isLoading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background z-50 flex flex-col items-center justify-center p-8"
          >
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
              className="mb-6"
            >
              <Loader2 className="w-10 h-10 text-[var(--terracotta)]" />
            </motion.div>
            <p className="text-muted-foreground">
              {sessionLoading
                ? vl.restoring
                : vl.preparing}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* First-Timer Welcome — gates tour auto-start for museum newcomers */}
      <AnimatePresence>
        {showFirstTimerWelcome && visitPlan && !isLoading && (
          <FirstTimerWelcome
            museumName={visitPlan.museumName}
            estimatedMinutes={visitPlan.estimatedDurationMin || 45}
            stopCount={visitPlan.stops.length}
            onSpeak={(text) => speakText(text)}
            onComplete={() => setShowFirstTimerWelcome(false)}
            language={language}
          />
        )}
      </AnimatePresence>

      {/* Tour Success Celebration */}
      <AnimatePresence>
        {showCelebration && visitPlan && (
          <TourSuccessCelebration
            isFirstEver={isFirstEverTour}
            museumName={visitPlan.museumName}
            stopsVisited={currentStopIndex + 1}
            totalStops={visitPlan.stops.length}
            durationMin={
              Math.round((Date.now() - tourStartedAtRef.current) / 60_000) ||
              visitPlan.estimatedDurationMin
            }
            language={language as "en" | "es" | "he"}
            onDone={handleCelebrationDone}
            onNewTour={() => router.push("/")}
            speakText={(text) => speakText(text)}
          />
        )}
      </AnimatePresence>

      {/* Post-Tour Summary — shown after celebration */}
      <AnimatePresence>
        {showPostTourSummary && postTourSummary && (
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
                onClose={handleBack}
                onViewFavorites={() => {
                  // Scroll to highlights section (already part of summary card)
                  announce(language === "es" ? "Mostrando favoritos" : language === "he" ? "\u05de\u05e6\u05d9\u05d2 \u05de\u05d5\u05e2\u05d3\u05e4\u05d9\u05dd" : "Showing favorites");
                }}
              />

              {/* ── Post-tour feedback (quick, optional) ──────────── */}
              <PostTourFeedback language={language} />

              {/* ── Personalized recommendations (what to explore next) ── */}
              {(recommendations.length > 0 || recommendedMiniTour) && visitPlan && (
                <div className="w-full max-w-md mt-6">
                  <PostTourRecommendations
                    recommendations={recommendations}
                    miniTour={recommendedMiniTour}
                    profile={interestProfile}
                    topInterests={recTopInterests}
                    museumName={visitPlan.museumName}
                    onExploreMore={() => router.push("/")}
                  />
                </div>
              )}

              {/* ── Session export + bibliography (scholarly mode) ────── */}
              {isScholarlyMode && visitPlan && (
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
                          generatedAt: new Date(tourStartedAtRef.current),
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
                      stops={visitPlan.stops}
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
                  onClick={() => router.push("/")}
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
                  onClick={() => router.push("/history")}
                  className="w-full py-3.5 rounded-xl bg-muted/50 text-muted-foreground hover:bg-muted transition-colors flex items-center justify-center gap-2 min-h-[44px]"
                >
                  {language === "es"
                    ? "Ver mis recorridos"
                    : language === "he"
                      ? "\u05d4\u05e1\u05d9\u05d5\u05e8\u05d9\u05dd \u05e9\u05dc\u05d9"
                      : "My tour history"}
                </button>
                <button
                  onClick={handleBack}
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
        )}
      </AnimatePresence>

      {/* ShareableCard overlay */}
      <AnimatePresence>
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
                summary={shareVisitSummary}
                onClose={() => setShowShareCard(false)}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Reorientation ("I'm lost") */}
      <AnimatePresence>
        {showHelp && currentStop && (
          <ReorientationSheet
            sectionHint={currentStop.sectionHint}
            walkingInstruction={currentStop.walkingInstruction}
            stopTitle={currentStop.title}
            nextSectionHint={nextStopData?.sectionHint}
            nextWalkingInstruction={nextStopData?.walkingInstruction}
            language={language}
            onClose={() => setShowHelp(false)}
            onSpeak={(text) => speakText(text)}
          />
        )}
      </AnimatePresence>

      {/* ── Reading Guide mode banner ── */}
      {/* NOT a degraded fallback — this is the full experience for text readers. */}
      {isTextOnlyMode && hasUserStarted && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="px-4 py-2 bg-[var(--sage)]/8 dark:bg-[var(--sage)]/10 border-b border-[var(--sage)]/15 dark:border-[var(--sage)]/20"
        >
          <div className="flex items-center justify-center gap-2">
            <BookOpen className="w-3.5 h-3.5 text-[var(--sage)]" />
            <p className="text-xs text-[var(--sage)] dark:text-[var(--sage)] font-medium">
              {language === "es" ? "Guía de lectura activa" : language === "he" ? "מדריך קריאה פעיל" : "Reading guide active"}
            </p>
          </div>
        </motion.div>
      )}

      {/* ── Offline / degraded connectivity banner (tour-specific pill) ── */}
      {hasUserStarted && (
        <OfflineBanner
          language={language as "en" | "es" | "he"}
          tourId={visitPlan?.id}
          currentStopIndex={currentStopIndex}
          minimal
        />
      )}

      {/* ── Rate-limit banner with live countdown + no-blame copy ── */}
      <RateLimitBanner
        active={rateLimitInfo.isRateLimited}
        context={(rateLimitInfo.context || "general") as RateLimitContext}
        retryAfterSec={rateLimitInfo.retryAfterSec}
        serverMessage={rateLimitInfo.message}
      />

      {/* ── Museum closing banner (express mode trigger) ── */}
      {closingInfo && hasUserStarted && !isExpressMode && (
        <ClosingBanner
          closingInfo={closingInfo}
          onActivateExpress={activateExpressMode}
          language={(language as "en" | "es" | "he") || "en"}
        />
      )}

      {/* ── Basic mode translation disclaimer banner ── */}
      {hasUserStarted && showBasicBanner && contentStrategy.showDisclaimer && (
        <BasicModeBanner
          language={tourLanguage}
          disclaimer={BASIC_MODE_DISCLAIMERS[tourLanguage]}
          onSwitchToEnglish={() => { setTourLanguage("en"); setShowBasicBanner(false); }}
          onDismiss={() => setShowBasicBanner(false)}
        />
      )}

      {/* ── After-dark banner (event detection) ── */}
      {afterDarkSession && afterDarkSession.active && showAfterDarkBanner && hasUserStarted && (
        <AfterDarkBanner
          session={afterDarkSession}
          onExploreTour={() => { setShowThemedOverlay(true); setShowAfterDarkBanner(false); }}
          onDismiss={() => setShowAfterDarkBanner(false)}
        />
      )}

      {/* ── After-dark themed tour overlay ── */}
      <AnimatePresence>
        {showThemedOverlay && afterDarkSession?.themedOverlay && (
          <ThemedTourOverlay
            overlay={afterDarkSession.themedOverlay}
            currentStopIndex={themedStopIndex}
            onSelectStop={(idx) => setThemedStopIndex(idx)}
            onClose={() => setShowThemedOverlay(false)}
          />
        )}
      </AnimatePresence>

      {/* ── Express mode offer overlay ── */}
      <AnimatePresence>
        {showExpressOffer && !isExpressMode && (
          <motion.div
            key="express-offer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[55] bg-black/30 flex items-center justify-center px-4"
          >
            <ExpressOffer
              minutesLeft={closingInfo?.minutesUntilClose ?? 20}
              onAccept={activateExpressMode}
              onDismiss={() => setShowExpressOffer(false)}
              language={(language as "en" | "es" | "he") || "en"}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Express mode session overlay ── */}
      <AnimatePresence>
        {showExpressOverlay && expressSession && (
          <ExpressModeOverlay
            session={expressSession}
            onStart={startExpressTour}
            onDismiss={() => {
              setShowExpressOverlay(false);
              setExpressSession(null);
            }}
            language={(language as "en" | "es" | "he") || "en"}
          />
        )}
      </AnimatePresence>

      {/* ── Express mode active shortlist (replaces normal stop view) ── */}
      {isExpressMode && expressSession && hasUserStarted && (
        <div className="px-4 py-3 bg-orange-50/50 dark:bg-orange-950/10 border-b border-orange-100 dark:border-orange-900">
          <div className="flex items-center gap-2 mb-2">
            <Zap className="w-4 h-4 text-orange-500" />
            <span className="text-xs font-semibold text-orange-600">
              {language === "es" ? "Modo Express" : language === "he" ? "מצב מהיר" : "Express Mode"}
            </span>
            <span className="text-xs text-orange-400 ml-auto">
              {expressStopIndex + 1}/{expressSession.shortlist.length}
            </span>
          </div>
          <ExpressShortlist
            session={expressSession}
            currentStopIndex={expressStopIndex}
            onStartStop={(idx) => setExpressStopIndex(idx)}
            language={(language as "en" | "es" | "he") || "en"}
          />
        </div>
      )}

      {/* ── Minimal header with accessibility controls ── */}
      <header className="px-6 pt-10 safe-area-top flex items-center justify-between">
        <button
          onClick={handleBack}
          className="p-3 -ml-3 min-w-[44px] min-h-[44px] flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
          aria-label={t.visit.exit}
        >
          <X className="w-6 h-6" />
        </button>
        <div className="flex items-center gap-2" role="navigation" aria-label={language === "es" ? "Progreso del tour" : language === "he" ? "התקדמות הסיור" : "Tour progress"}>
          {visitPlan && (
            <span
              className="text-base text-muted-foreground tabular-nums"
              role="progressbar"
              aria-valuenow={currentStopIndex + 1}
              aria-valuemin={1}
              aria-valuemax={visitPlan.stops.length}
              aria-label={`Stop ${currentStopIndex + 1} of ${visitPlan.stops.length}`}
            >
              {currentStop?.order ?? 1} {t.visit.of} {visitPlan.stops.length}
            </span>
          )}
          {/* After-dark atmosphere indicator */}
          {afterDarkSession && afterDarkSession.active && (
            <AtmosphereIndicator
              level={afterDarkSession.atmosphere.level}
              timeOfDay={afterDarkSession.atmosphere.timeOfDay}
              eventTitle={afterDarkSession.event?.theme?.title}
            />
          )}
          {/* Compact language picker for mid-tour switching */}
          <LanguagePicker
            museumId={museumId}
            currentLanguage={tourLanguage}
            onSelectLanguage={(lang: ExpandedLanguage) => {
              setTourLanguage(lang);
              if (typeof window !== "undefined") {
                sessionStorage.setItem("tour_language", lang);
                sessionStorage.setItem("tour_language_mode", LANGUAGE_READINESS[lang]?.level || "basic");
              }
              if (lang === "en" || lang === "es" || lang === "he" || lang === "fr") {
                // These languages have UI translations
              }
            }}
            compact
          />
          {/* Quality badge for non-certified languages */}
          {contentStrategy.showQualityBadge && (
            <QualityBadge
              tier="good"
              mode={contentStrategy.mode}
              showDetails
            />
          )}
          {/* Mid-tour settings (language + accessibility) */}
          <MidTourSettingsPanel
            onLanguageChange={(newLang) => {
              announce(
                t.accessibility.languageChanged.replace("{language}", newLang),
                "assertive",
              );
            }}
          />
        </div>
      </header>

      {/* ══════════════════════════════════════════════════════════════════════
           GUIDE CENTER — audio mode: avatar + state; reading mode: rich text
         ══════════════════════════════════════════════════════════════════════ */}
      <div className={`flex-1 flex flex-col items-center px-6 overflow-y-auto ${
        isTextOnlyMode ? "justify-start pt-6" : "justify-center -mt-8"
      }`}>
        {/* Giant guide avatar */}
        <SpeakingAvatar
          isSpeaking={isPlaying}
          isListening={isInterrupted}
          size="xl"
          progress={currentChunkIndex / Math.max(totalChunks, 1)}
          tourProgress={
            visitPlan ? currentStopIndex / visitPlan.stops.length : 0
          }
        />

        {/* State label — one word */}
        <AnimatePresence mode="wait">
          <motion.p
            key={guideStateLabel}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            aria-live="polite"
            aria-atomic="true"
            role="status"
            className="mt-6 text-sm font-medium uppercase tracking-widest text-muted-foreground"
          >
            {guideStateLabel}
          </motion.p>

          {/* Screen reader tour progress — focusable heading for VoiceOver */}
          <span
            className="sr-only"
            aria-live="assertive"
            aria-atomic="true"
            data-focus="stop-title"
            tabIndex={-1}
            role="heading"
            aria-level={2}
          >
            {currentStop ? `Stop ${currentStopIndex + 1} of ${visitPlan?.stops.length ?? 0}: ${currentStop.title}` : ""}
          </span>
        </AnimatePresence>

        {/* ── Gallery reroute notification banner ── */}
        <AnimatePresence>
          {hasReroute && galleryReroutePlan && (
            <motion.div
              key="gallery-reroute"
              initial={{ opacity: 0, y: -16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.98 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="mt-4 w-full max-w-xs"
            >
              <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 rounded-2xl p-4 shadow-sm">
                <div className="flex items-start gap-3 mb-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-amber-900 dark:text-amber-100">
                      {galleryReroutePlan.actions[0]?.type === "swap"
                        ? (language === "es" ? "Cambio de ruta" : language === "he" ? "שינוי מסלול" : "Route Change")
                        : galleryReroutePlan.actions[0]?.type === "defer"
                          ? (language === "es" ? "Parada pospuesta" : language === "he" ? "תחנה נדחתה" : "Stop Deferred")
                          : (language === "es" ? "Parada omitida" : language === "he" ? "תחנה הושמטה" : "Stop Skipped")}
                    </p>
                    <p className="text-xs text-amber-700 dark:text-amber-300 mt-1 leading-relaxed">
                      {galleryReroutePlan.actions[0]?.reason}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="default"
                    className="flex-1 bg-amber-600 hover:bg-amber-700 text-white text-xs h-8"
                    onClick={handleAcceptReroute}
                  >
                    <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
                    {language === "es" ? "Aceptar" : language === "he" ? "אשר" : "Accept"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 text-xs h-8"
                    onClick={dismissGalleryReroute}
                  >
                    {language === "es" ? "Continuar así" : language === "he" ? "המשך כרגיל" : "Keep route"}
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── Reroute applied flash ── */}
        <AnimatePresence>
          {rerouteApplied && (
            <motion.div
              key="reroute-applied"
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              className="mt-3 flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400"
            >
              <Check className="w-4 h-4" />
              <span>{language === "es" ? "Ruta actualizada" : language === "he" ? "המסלול עודכן" : "Route updated"}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── First-timer contextual tip ── */}
        <ContextualTipBanner
          tip={activeTip}
          onDismiss={handleDismissTip}
          enabled={isFirstTimerMode}
        />

        {/* ── Walking direction card (shown between stops) ── */}
        <AnimatePresence mode="wait">
          {walkingTransition && navContext ? (
            <NavigationCard
              key="walking-nav"
              nav={navContext}
              passBy={nextStopData?.transitionSpoken ? undefined : undefined}
              onArrive={skipWalkingTransition}
              isSpeaking={isPlaying}
              compact={false}
              walkingProgress={walkingProgress}
              className="mt-5"
            />
          ) : walkingTransition ? (
            /* Fallback: simple text card when navContext isn't built */
            <motion.div
              key="walking-simple"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="mt-5 w-full max-w-xs"
              role="status"
              aria-live="assertive"
              data-focus="walking-direction"
              tabIndex={-1}
            >
              <div className="bg-[var(--sage)]/10 border border-[var(--sage)]/20 rounded-2xl p-5">
                <div className="flex items-start gap-3">
                  <Footprints className="w-6 h-6 text-[var(--sage)] shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-base text-foreground leading-relaxed">
                    {walkingTransition}
                  </p>
                </div>
                {/* Walking progress bar */}
                <div className="mt-3 h-1 rounded-full bg-[var(--sage)]/10 overflow-hidden">
                  <div
                    className="h-full bg-[var(--sage)]/60 rounded-full transition-all duration-200"
                    style={{ width: `${walkingProgress * 100}%` }}
                  />
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="current"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="mt-5 text-center"
            >
              {/* Stop counter — subtle progress hint */}
              {visitPlan && (
                <p className="text-[11px] uppercase tracking-widest text-muted-foreground/60 mb-2">
                  {currentStopIndex + 1} / {visitPlan.stops.length}
                </p>
              )}

              {/* Stop title — secondary, calm */}
              <h1 className="font-serif text-2xl text-foreground leading-tight max-w-xs">
                {currentStop?.title ?? "Loading\u2026"}
              </h1>
              {currentStop?.sectionHint && (
                <p className="mt-1 text-sm text-muted-foreground">
                  {currentStop.sectionHint}
                </p>
              )}

              {/* ── Narration panel ─────────────────────────────── */}
              {/* In text-only (reading guide) mode: rich structured card. */}
              {/* In audio mode with transcript shown: simple text. */}
              {isTextOnlyMode && currentStop ? (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-4 w-full max-w-md mx-auto text-left overflow-y-auto scroll-smooth max-h-[65vh]"
                >
                  <RichNarrationCard
                    stop={currentStop}
                    museumId={museumId}
                    language={language}
                    isFirstTimer={isFirstTimerMode}
                    stopIndex={currentStopIndex}
                    totalStops={visitPlan?.stops.length}
                  />

                  {/* ── Sources + Issue Report ── */}
                  {(currentStop as any).provenance && (
                    <div className="mt-3 flex items-center gap-3">
                      <StopSourcesView
                        provenance={(currentStop as any).provenance}
                        scholarlyMode={isScholarlyMode}
                      />
                      <StopIssueReport
                        stopId={currentStop.id}
                        stopTitle={currentStop.title}
                        museumId={museumId}
                      />
                    </div>
                  )}

                  {/* ── Scholarly research tools (citations, cross-refs, notes) ── */}
                  {isScholarlyMode && currentStop && (
                    <ScholarlyToolbar
                      stop={currentStop}
                      museumName={visitPlan?.museumName || museumId}
                      museumCity=""
                      museumId={museumId}
                      language={language}
                    />
                  )}

                  {/* ── Creator tools (photo guide, captions, audio clips, export) ── */}
                  {isCreatorMode && currentStop && (
                    <CreatorToolbar
                      stop={currentStop}
                      museumId={museumId}
                      museumName={visitPlan?.museumName || museumId}
                    />
                  )}
                </motion.div>
              ) : currentSpokenText && showNarrationText && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="mt-4 w-full max-w-sm mx-auto text-left"
                >
                  <div className="bg-muted/30 rounded-xl p-4 overflow-y-auto scroll-smooth max-h-[35vh]">
                    {isFirstTimerMode ? (
                      <VocabularyTooltipText
                        text={currentSpokenText}
                        language={(language as "en" | "es" | "he") || "en"}
                        enabled={isFirstTimerMode}
                        className="leading-relaxed text-sm text-muted-foreground"
                      />
                    ) : (
                      <p className="leading-relaxed text-sm text-muted-foreground">
                        {currentSpokenText}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => toggleNarrationText(false)}
                    className="mt-1 text-xs text-muted-foreground hover:text-foreground transition-colors mx-auto block"
                  >
                    {vl.hideTranscript}
                  </button>

                  {/* ── Sources + Issue Report (scholarly + institutional) ── */}
                  {currentStop && (currentStop as any).provenance && (
                    <div className="mt-2 flex items-center gap-3">
                      <StopSourcesView
                        provenance={(currentStop as any).provenance}
                        scholarlyMode={isScholarlyMode}
                      />
                      <StopIssueReport
                        stopId={currentStop.id}
                        stopTitle={currentStop.title}
                        museumId={museumId}
                      />
                    </div>
                  )}

                  {/* ── Scholarly research tools (citations, cross-refs, notes) ── */}
                  {isScholarlyMode && currentStop && (
                    <ScholarlyToolbar
                      stop={currentStop}
                      museumName={visitPlan?.museumName || museumId}
                      museumCity=""
                      museumId={museumId}
                      language={language}
                    />
                  )}

                  {/* ── Creator tools (photo guide, captions, audio clips, export) ── */}
                  {isCreatorMode && currentStop && (
                    <CreatorToolbar
                      stop={currentStop}
                      museumId={museumId}
                      museumName={visitPlan?.museumName || museumId}
                    />
                  )}
                </motion.div>
              )}

              {/* Toggle to show transcript (when hidden and audio is playing) */}
              {currentSpokenText && !showNarrationText && !isTextOnlyMode && isPlaying && (
                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 1 }}
                  onClick={() => toggleNarrationText(true)}
                  className="mt-3 text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 mx-auto"
                >
                  <BookOpen className="w-3 h-3" />
                  {vl.showTranscript}
                </motion.button>
              )}

              {/* Subtle next-direction hint when guide is ready */}
              {guideStateLabel === vl.stReady &&
                hasNextStop &&
                nextStopData?.walkingInstruction && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.5 }}
                    className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground"
                  >
                    <Footprints className="w-4 h-4 shrink-0" />
                    <span className="line-clamp-1">
                      {nextStopData.walkingInstruction}
                    </span>
                  </motion.div>
                )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
           BOTTOM CONTROLS — one primary action, two secondary
         ══════════════════════════════════════════════════════════════════════ */}
      <div className="px-6 pb-8 safe-area-bottom space-y-3">
        {/* Post-stop feedback strip (appears when guide finishes a stop) */}
        <StopFeedback
          visible={
            !!pacing.pendingFeedback &&
            !isPlaying &&
            !walkingTransition &&
            !isInterrupted
          }
          onRate={(rating) => pacing.submitRating(rating)}
          onDismiss={() => pacing.dismissFeedback()}
          isCoupleMode={isCoupleMode}
          isKidsMode={isKidsMode}
          isFriendsMode={socialMode === "friends"}
          isScholarlyMode={isScholarlyMode}
        />

        {/* After-dark social pulse (event attendee reactions) */}
        {afterDarkSession?.socialPulseEventId && currentStop && hasUserStarted && (
          <SocialPulsePanel
            eventId={afterDarkSession.socialPulseEventId}
            currentStopId={currentStop.id}
            stopEntry={
              getSocialPulse(afterDarkSession.socialPulseEventId).stops.get(currentStop.id) || null
            }
            activeAttendees={
              getSocialPulse(afterDarkSession.socialPulseEventId).activeAttendees
            }
            trending={
              getSocialPulse(afterDarkSession.socialPulseEventId).trending
            }
            onReact={(type) => {
              if (afterDarkSession.socialPulseEventId && currentStop) {
                recordReaction(afterDarkSession.socialPulseEventId, currentStop.id, type);
              }
            }}
            onSubmitQuote={(quote) => {
              if (afterDarkSession.socialPulseEventId && currentStop) {
                submitAttendeeQuote(afterDarkSession.socialPulseEventId, currentStop.id, quote);
              }
            }}
          />
        )}

        {/* Action row — gated by parent lock in kids mode */}
        <div className={`flex items-center gap-3 ${parentLockActive ? "opacity-40 pointer-events-none" : ""}`}>
          {/* Previous (small) */}
          <button
            onClick={previousStop}
            disabled={!hasPreviousStop || parentLockActive}
            className="min-w-[52px] min-h-[52px] rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors disabled:opacity-30 disabled:pointer-events-none"
            aria-label="Previous stop"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>

          {/* PRIMARY ACTION — the one thing on screen */}
          <Button
            onClick={() => { haptic(); primaryAction.action(); }}
            disabled={!currentStop || parentLockActive}
            aria-label={primaryAction.label}
            data-focus="primary-action"
            className={`flex-1 h-16 text-lg font-bold rounded-2xl shadow-lg transition-all ${primaryAction.color}`}
          >
            <primaryAction.Icon className="w-6 h-6 mr-2" />
            {primaryAction.label}
          </Button>

          {/* Ask question (small) */}
          <QAButton
            onQuestion={async (question) => {
              pacing.onQuestion();
              await interruptForQuestion(question);
            }}
            isActive={isInterrupted}
            isSpeaking={isPlaying}
            variant="minimal"
            className="min-w-[52px] min-h-[52px] rounded-xl"
            lastAnswer={isTextOnlyMode ? lastQAAnswer : undefined}
            isKidsMode={isKidsMode}
          />
        </div>

        {/* Solo minimal mode: disclosure toggle for secondary controls */}
        {isSoloMode && !showSecondaryControls && (
          <button
            onClick={() => setShowSecondaryControls(true)}
            className="w-full py-1.5 text-xs text-muted-foreground/50 hover:text-muted-foreground transition-colors flex items-center justify-center gap-1"
          >
            <ChevronDownIcon className="w-3.5 h-3.5" />
            {language === "es" ? "Más opciones" : language === "he" ? "אפשרויות נוספות" : "More options"}
          </button>
        )}

        {/* Secondary row — Repeat | Scan | Describe | Where am I? */}
        {/* In solo mode: hidden until user taps "More options" */}
        {(showSecondaryControls || !isSoloMode) && (
          <div className="flex items-center gap-2">
            {/* Repeat last narration (esp. useful in noisy galleries) */}
            <button
              onClick={() => speakCurrentStop()}
              disabled={isPlaying || !currentStop}
              className="flex-1 py-2 min-h-[44px] text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5 rounded-xl disabled:opacity-30 disabled:pointer-events-none"
              aria-label={vl.repeatThat}
            >
              <RotateCcw className="w-4 h-4" />
              {vl.repeatThat}
            </button>

            {/* Audio Description toggle — describes artwork visuals before narration */}
            <button
              onClick={() => {
                setAudioDescEnabled(prev => !prev);
                haptic();
                const newState = !audioDescEnabled;
                queueAnnouncement(
                  newState
                    ? (language === "es" ? "Descripciones de audio activadas" : language === "he" ? "תיאורי שמע מופעלים" : "Audio descriptions on. Artwork visuals will be described before each narration.")
                    : (language === "es" ? "Descripciones de audio desactivadas" : language === "he" ? "תיאורי שמע כבויים" : "Audio descriptions off."),
                  "assertive",
                  "description",
                );
              }}
              data-focus="audio-desc-toggle"
              role="switch"
              aria-checked={audioDescEnabled}
              aria-label={language === "es" ? "Describir obras de arte" : language === "he" ? "תאר יצירות" : "Describe artwork"}
              className={`flex-1 py-2 min-h-[44px] text-sm transition-colors flex items-center justify-center gap-1.5 rounded-xl ${
                audioDescEnabled
                  ? "text-blue-600 bg-blue-50 dark:bg-blue-950/20 font-medium"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Eye className="w-4 h-4" />
              {language === "es" ? "Describir" : language === "he" ? "תאר" : "Describe"}
            </button>

            {/* Scan label or QR — opens unified scan sheet */}
            {visitPlan && (
              <button
                onClick={openScan}
                disabled={!currentStop}
                className="flex-1 py-2 min-h-[44px] text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5 rounded-xl disabled:opacity-30 disabled:pointer-events-none"
                aria-label={vl.scan}
              >
                <Scan className="w-4 h-4" />
                {vl.scan}
              </button>
            )}

            {/* Scan Anything — serendipity discovery mode */}
            {visitPlan && (
              <button
                onClick={openSerendipity}
                disabled={!currentStop}
                className="flex-1 py-2 min-h-[44px] text-sm text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 transition-colors flex items-center justify-center gap-1.5 rounded-xl disabled:opacity-30 disabled:pointer-events-none"
                aria-label={language === "es" ? "Explorar" : language === "he" ? "חקור" : "Explore"}
              >
                <Sparkles className="w-4 h-4" />
                {language === "es" ? "Explorar" : language === "he" ? "חקור" : "Explore"}
              </button>
            )}

            {/* Help */}
            <button
              onClick={() => setShowHelp(true)}
              className="flex-1 py-2 min-h-[44px] text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5 rounded-xl"
            >
              <HelpCircle className="w-4 h-4" />
              {vl.imLost}
            </button>
          </div>
        )}

        {/* ── Couple experience: conversation starter between stops ──── */}
        <AnimatePresence>
          {isCoupleMode && activeConvStarter && !isPlaying && (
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
        {isCoupleMode && (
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
        )}

        {/* Shared favorites wall (couple mode) */}
        {isCoupleMode && (
          <SharedFavoritesPanel
            wall={sharedWall}
            partner1Name={typeof window !== "undefined" ? sessionStorage.getItem("visitorName") || "You" : "You"}
            partner2Name={couplePartnerName || (language === "es" ? "Pareja" : language === "he" ? "בן/בת הזוג" : "Partner")}
            language={language}
            expanded={showSharedWall}
            onToggle={() => setShowSharedWall(prev => !prev)}
          />
        )}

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
        {isCoupleMode && visitPlan && currentStopIndex < (visitPlan.stops.length - 2) && (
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
        {isCoupleMode && visitPlan && (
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
            {joinLinkCopied ? (language === "es" ? "Enlace copiado" : language === "he" ? "הקישור הועתק" : "Link copied!") : vl.joinTour}
          </button>
        )}

        {/* "Our Evening" souvenir — show at end of tour */}
        {isCoupleMode && visitPlan && !hasNextStop && sharedFavorites.length > 0 && (
          <button
            onClick={() => setShowOurEvening(true)}
            className="w-full py-3 mt-1 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 text-white font-medium text-sm transition-all hover:from-rose-600 hover:to-pink-600 flex items-center justify-center gap-2 shadow-lg shadow-rose-500/20"
          >
            <Sparkles className="w-4 h-4" />
            {language === "es" ? "Nuestra noche" : language === "he" ? "הערב שלנו" : "Our Evening"}
          </button>
        )}

        {/* ── Family / kids controls row ──────────────────────────── */}
        {isKidsMode && (
          <>
            {/* "Tell me more" button — expands narration for curious kids */}
            <button
              onClick={() => {
                setShowTellMeMore(true);
                speakCurrentStop();
                haptic();
              }}
              disabled={isPlaying || !currentStop}
              className="w-full py-2.5 text-sm font-medium text-amber-600 hover:text-amber-700 bg-amber-50 dark:bg-amber-950/20 hover:bg-amber-100 dark:hover:bg-amber-950/30 transition-colors rounded-xl flex items-center justify-center gap-2 disabled:opacity-30 disabled:pointer-events-none"
            >
              <Sparkles className="w-4 h-4" />
              {vl.tellMeMore}
            </button>

            {/* Snack break / we're tired — gated by parent lock */}
            {!parentLockActive && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setShowBreakMenu(true);
                    if (isPlaying) togglePlayPause();
                    haptic();
                  }}
                  className="flex-1 py-2 min-h-[44px] text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5 rounded-xl"
                >
                  <Coffee className="w-4 h-4" />
                  {vl.snackBreak}
                </button>
                <button
                  onClick={() => {
                    setShowBreakMenu(true);
                    if (isPlaying) togglePlayPause();
                    haptic();
                  }}
                  className="flex-1 py-2 min-h-[44px] text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5 rounded-xl"
                >
                  {vl.wereTired}
                </button>
              </div>
            )}

            {/* Parent lock toggle — long-press (2 s) required to unlock */}
            <button
              onPointerDown={() => {
                if (parentLockActive) {
                  // Start long-press timer to unlock
                  parentLockTimerRef.current = setTimeout(() => {
                    setParentLockActive(false);
                    haptic([50, 100, 50]);
                    parentLockTimerRef.current = null;
                  }, 2000);
                } else {
                  // Instant lock
                  setParentLockActive(true);
                  haptic();
                }
              }}
              onPointerUp={() => {
                // Cancel long-press if released early
                if (parentLockTimerRef.current) {
                  clearTimeout(parentLockTimerRef.current);
                  parentLockTimerRef.current = null;
                }
              }}
              onPointerLeave={() => {
                if (parentLockTimerRef.current) {
                  clearTimeout(parentLockTimerRef.current);
                  parentLockTimerRef.current = null;
                }
              }}
              className="w-full py-1.5 text-[11px] text-muted-foreground/50 hover:text-muted-foreground transition-colors text-center flex items-center justify-center gap-1 select-none"
            >
              {parentLockActive ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              {parentLockActive ? vl.unlockHint : vl.parentLock}
            </button>
          </>
        )}

        {/* Break menu overlay — real rerouting actions for restroom/cafe */}
        <AnimatePresence>
          {showBreakMenu && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200/30 dark:border-amber-800/20 space-y-3"
            >
              <p className="text-sm font-medium text-foreground text-center">
                {language === "he" ? "בסדר, נחכה. קחו את הזמן." : language === "es" ? "Tómense su tiempo. Los esperamos." : "Take your time. We\u2019ll be here."}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    // Speak restroom directions based on current stop
                    const restroomDir = language === "es"
                      ? "Busca las señales de baños. Suelen estar cerca de las escaleras o la entrada principal."
                      : language === "he"
                        ? "חפשו שלטים לשירותים. הם בדרך כלל ליד המדרגות או הכניסה הראשית."
                        : "Look for restroom signs. They\u2019re usually near the staircases or main entrance.";
                    speakText(restroomDir);
                    setShowBreakMenu(false);
                  }}
                  className="flex-1 py-2 text-xs text-muted-foreground hover:text-foreground bg-background rounded-lg border border-border flex items-center justify-center gap-1"
                >
                  {vl.nearbyRestrooms}
                </button>
                <button
                  onClick={() => {
                    // Speak cafe directions
                    const cafeDir = language === "es"
                      ? "El café suele estar en la planta baja o cerca de la tienda del museo. Pregunta a cualquier empleado."
                      : language === "he"
                        ? "בית הקפה בדרך כלל בקומת הקרקע או ליד חנות המוזיאון. שאלו כל עובד."
                        : "The caf\u00e9 is usually on the ground floor or near the museum shop. Ask any staff member.";
                    speakText(cafeDir);
                    setShowBreakMenu(false);
                  }}
                  className="flex-1 py-2 text-xs text-muted-foreground hover:text-foreground bg-background rounded-lg border border-border flex items-center justify-center gap-1"
                >
                  <Coffee className="w-3 h-3" />
                  {vl.nearbyCafe}
                </button>
              </div>
              <button
                onClick={() => {
                  setShowBreakMenu(false);
                  haptic();
                }}
                className="w-full py-2.5 text-sm font-medium text-amber-700 bg-amber-100 dark:bg-amber-900/30 hover:bg-amber-200 dark:hover:bg-amber-900/50 rounded-xl transition-colors"
              >
                {vl.resumeTour}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Museum etiquette coaching — gentle, periodic reminders for families */}
        {isKidsMode && currentStopIndex > 0 && currentStopIndex % 4 === 0 && !walkingTransition && !isPlaying && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-[11px] text-amber-600/70 text-center px-4 flex items-center justify-center gap-1"
          >
            <Hand className="w-3 h-3" />
            {currentStopIndex % 8 === 0
              ? vl.insideVoices
              : currentStopIndex % 8 === 4
                ? vl.dontTouch
                : vl.stayClose}
          </motion.p>
        )}

        {/* ── Field trip student controls ────────────────────────── */}
        {isFieldTripMode && (
          <>
            {/* Teacher announcement banner */}
            <AnimatePresence>
              {fieldTripAnnouncement && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="w-full p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl"
                >
                  <div className="flex items-start gap-2">
                    <Megaphone className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-xs font-medium text-blue-800 dark:text-blue-200 mb-0.5">From your teacher</p>
                      <p className="text-sm text-blue-700 dark:text-blue-300">{fieldTripAnnouncement}</p>
                    </div>
                    <button
                      onClick={() => setFieldTripAnnouncement(null)}
                      className="text-blue-400 hover:text-blue-600"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Active quiz question */}
            <AnimatePresence>
              {activeQuiz && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className="w-full p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-amber-600" />
                    <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">Quiz Question</p>
                  </div>
                  <p className="text-sm text-amber-900 dark:text-amber-100 font-medium">{activeQuiz.question}</p>
                  {activeQuiz.curriculumConnection && (
                    <p className="text-xs text-amber-600/80 italic">{activeQuiz.curriculumConnection}</p>
                  )}
                  {activeQuiz.type === "multiple_choice" && activeQuiz.options && (
                    <div className="space-y-2">
                      {activeQuiz.options.map((opt, idx) => (
                        <button
                          key={idx}
                          onClick={async () => {
                            if (fieldTripSessionId) {
                              await fetch("/api/fieldtrip", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "answer_quiz",
                                  sessionId: fieldTripSessionId,
                                  studentId: searchParams.get("studentId") || "student",
                                  questionId: activeQuiz.id,
                                  answer: idx,
                                }),
                              });
                            }
                            setActiveQuiz(null);
                          }}
                          className="w-full text-left text-sm p-2.5 rounded-lg border border-amber-200 hover:border-amber-400 hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-colors"
                        >
                          <span className="font-mono text-xs text-amber-600 mr-2">{String.fromCharCode(65 + idx)}.</span>
                          {opt.length > 80 ? opt.slice(0, 77) + "..." : opt}
                        </button>
                      ))}
                    </div>
                  )}
                  {activeQuiz.type === "open_ended" && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const input = (e.target as HTMLFormElement).elements.namedItem("answer") as HTMLInputElement;
                        if (fieldTripSessionId && input.value.trim()) {
                          await fetch("/api/fieldtrip", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              action: "answer_quiz",
                              sessionId: fieldTripSessionId,
                              studentId: searchParams.get("studentId") || "student",
                              questionId: activeQuiz.id,
                              answer: input.value.trim(),
                            }),
                          });
                        }
                        setActiveQuiz(null);
                      }}
                      className="flex gap-2"
                    >
                      <input
                        name="answer"
                        type="text"
                        placeholder="Type your answer..."
                        className="flex-1 text-sm px-3 py-2 border border-amber-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-300 bg-white dark:bg-amber-950/20"
                      />
                      <button type="submit" className="px-3 py-2 bg-amber-600 text-white rounded-lg text-sm hover:bg-amber-700 transition-colors">
                        Submit
                      </button>
                    </form>
                  )}
                  {activeQuiz.type === "true_false" && (
                    <div className="flex gap-3">
                      {["True", "False"].map((label, idx) => (
                        <button
                          key={label}
                          onClick={async () => {
                            if (fieldTripSessionId) {
                              await fetch("/api/fieldtrip", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "answer_quiz",
                                  sessionId: fieldTripSessionId,
                                  studentId: searchParams.get("studentId") || "student",
                                  questionId: activeQuiz.id,
                                  answer: idx === 0,
                                }),
                              });
                            }
                            setActiveQuiz(null);
                          }}
                          className="flex-1 text-sm py-2.5 rounded-lg border border-amber-200 hover:border-amber-400 hover:bg-amber-100 font-medium transition-colors"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Field trip info bar */}
            <div className="w-full flex items-center justify-center gap-2 py-1 text-xs text-sage-600">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Field trip mode</span>
              {fieldTripSessionId && <span className="text-stone-400">&middot; Session active</span>}
            </div>
          </>
        )}

        {/* Field trip — paused by teacher overlay */}
        <AnimatePresence>
          {isFieldTripMode && fieldTripPaused && (
            <motion.div
              key="field-trip-paused"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[80] bg-black/60 flex flex-col items-center justify-center"
            >
              <motion.div
                initial={{ scale: 0.9 }}
                animate={{ scale: 1 }}
                className="bg-white dark:bg-stone-900 rounded-2xl p-8 max-w-sm mx-4 text-center space-y-4"
              >
                <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto">
                  <Pause className="w-8 h-8 text-blue-600" />
                </div>
                <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">Tour Paused</h2>
                <p className="text-sm text-stone-500 dark:text-stone-400">
                  Your teacher has paused the tour for a group discussion. Please look up and join the conversation!
                </p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Pocket mode toggle — discreet, bottom-most */}
        <button
          onClick={togglePocketMode}
          className="w-full py-1.5 text-[11px] text-muted-foreground/50 hover:text-muted-foreground transition-colors text-center"
        >
          {vl.pocketMode}
        </button>

        {/* Data freshness timestamp — subtle, informational */}
        {visitPlan?.dataFreshness?.label && (
          <p className="text-[10px] text-muted-foreground/50 text-center leading-tight mt-1">
            {visitPlan.dataFreshness.label}
          </p>
        )}
      </div>

      {/* Pocket mode overlay — fullscreen, minimal, huge tap targets */}
      <AnimatePresence>
        {isPocketMode && hasUserStarted && (
          <motion.div
            key="pocket-mode"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[70] bg-black flex flex-col items-center justify-center"
            onClick={togglePocketMode}
            role="dialog"
            aria-modal="true"
            aria-label={language === "es" ? "Modo bolsillo" : language === "he" ? "מצב כיס" : "Pocket mode — simplified controls"}
          >
            <div className="text-center space-y-8" onClick={(e) => e.stopPropagation()}>
              {/* Giant play/pause */}
              <button
                onClick={togglePlayPause}
                className="w-32 h-32 rounded-full bg-white/10 flex items-center justify-center active:bg-white/20 transition-colors"
                aria-label={isPlaying ? vl.pause : vl.resume}
              >
                {isPlaying
                  ? <Pause className="w-16 h-16 text-white" />
                  : <Play className="w-16 h-16 text-white ml-2" />}
              </button>

              {/* Stop title */}
              <p className="text-white/60 text-lg max-w-[280px] line-clamp-2">
                {currentStop?.title || ""}
              </p>

              {/* Giant next */}
              <button
                onClick={hasNextStop ? handleNextStop : undefined}
                disabled={!hasNextStop}
                className="w-full max-w-[280px] h-16 rounded-2xl bg-white/10 text-white text-lg font-medium flex items-center justify-center gap-2 active:bg-white/20 transition-colors disabled:opacity-30"
              >
                <ChevronRight className="w-6 h-6" />
                {vl.nextStop}
              </button>

              {/* Exit hint */}
              <p className="text-white/30 text-sm mt-8">
                {vl.exitPocket}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Captions — show if explicitly enabled in a11y settings.
          In text-only mode, the narration panel already displays the text,
          so captions only add value for transcript history. */}
      {(a11ySettings.showCaptions) && (
        <LiveCaptions
          currentText={currentSpokenText}
          isPlaying={isPlaying || (isTextOnlyMode && !!currentSpokenText)}
          history={transcriptEntries}
          defaultVisible={true}
          showTranscriptToggle={a11ySettings.showTranscript || isTextOnlyMode}
          fontSize={isTextOnlyMode ? "large" : a11ySettings.captionFontSize}
          highContrast={a11ySettings.highContrast}
          position="bottom"
          compact={true}
        />
      )}

      {/* ── Scan sheet (label OCR + QR anchor) ────────────────────────────── */}
      <ScanSheet
        open={scanOpen}
        onClose={closeScan}
        museumId={museumId}
        visitPlanId={visitPlan?.id}
        currentStopIndex={currentStopIndex}
        stops={visitPlan?.stops.map((s) => ({ id: s.id, title: s.title })) ?? []}
        onSpeak={speakText}
        onJumpToStop={jumpToStop}
        onTrackBehavior={(evt) => {
          if (process.env.NODE_ENV === "development") {
            console.log("[Scan analytics]", evt);
          }
        }}
        language={language}
        isKidsMode={isKidsMode}
        wasSpeaking={wasSpeakingOnScanOpen}
      />

      {/* ── Serendipity sheet ("Scan Anything" mode) ──────────────────────── */}
      <SerendipitySheet
        open={serendipityOpen}
        onClose={closeSerendipity}
        museumId={museumId}
        onSpeak={speakText}
        onJumpToStop={jumpToStop}
        onInsertStop={handleSerendipityInsert}
        onTrackBehavior={(evt) => {
          if (process.env.NODE_ENV === "development") {
            console.log("[Serendipity analytics]", evt);
          }
        }}
        tourStops={visitPlan?.stops.map((s) => ({ id: s.id, title: s.title, sectionHint: s.sectionHint })) ?? []}
        visitPlanJson={visitPlan ? JSON.stringify(visitPlan) : undefined}
        currentStopIndex={currentStopIndex}
        language={language}
        wasSpeaking={wasSpeakingOnSerendipity}
      />

      {/* ── Our Evening souvenir card (couple mode end-of-tour) ───────────── */}
      <AnimatePresence>
        {showOurEvening && isCoupleMode && visitPlan && (
          <OurEveningCard
            souvenir={buildOurEveningSouvenir({
              museumName: visitPlan.museumName || museumId,
              partner1Name: typeof window !== "undefined" ? sessionStorage.getItem("visitorName") || "You" : "You",
              partner2Name: couplePartnerName || (language === "es" ? "Pareja" : language === "he" ? "בן/בת הזוג" : "Partner"),
              visitDate: new Date(),
              durationMin: Math.round((Date.now() - tourStartedAtRef.current) / 60000),
              stopsVisited: currentStopIndex + 1,
              favorites: sharedFavorites,
              conversationStarters: engagedConversations,
              language: (language as "en" | "es" | "he") || "en",
            })}
            onClose={() => setShowOurEvening(false)}
            onShare={() => {
              // Share via Web Share API if available
              if (navigator.share) {
                navigator.share({
                  title: `Our Evening at ${visitPlan.museumName || museumId}`,
                  text: `We visited ${currentStopIndex + 1} stops and saved ${sharedFavorites.length} moments together.`,
                  url: window.location.href,
                }).catch(() => {});
              }
            }}
          />
        )}
      </AnimatePresence>
    </main>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════

export default function VisitPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-dvh bg-background flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-[var(--terracotta)] animate-spin" />
        </div>
      }
    >
      <VisitContent />
    </Suspense>
  );
}

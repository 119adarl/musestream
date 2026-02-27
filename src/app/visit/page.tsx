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
import { usePocketMode, firePocketHaptic, type PocketGestureCallbacks } from "@/hooks/use-pocket-mode";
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
import { useOfflineTour } from "@/hooks/use-offline-tour";
import { TourMapSheet } from "@/components/tour-map-sheet";
import { MiniMap } from "@/components/visit/mini-map";
import { useLocationTracking } from "@/hooks/use-location-tracking";
import { LocationPrompt } from "@/components/visit/location-prompt";
import { checkArrivalProximity } from "@/components/visit/arrival-toast";
import type { FloorCalibration } from "@/lib/map/geo-transform";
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
import {
  PocketModeOverlay,
  ExpressModeManager,
  AudioController,
  StopNavigator,
  SilenceMomentOverlay,
  useQAPanel,
  FamilyKidsControls,
  FieldTripControls,
  CoupleControls,
  PostTourSummaryOverlay,
  type PrimaryAction,
} from "@/components/visit";
import { AutoplayRecoveryOverlay } from "@/components/visit/autoplay-recovery-overlay";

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
    autoplayBlocked,
    retryAutoplay,
  } = useTour({
    initialPlan,
    initialStopIndex,
    sessionId: initialSessionId,
    onStopIndexChange: handleStopIndexChange,
    getDepthHint,
  } as Parameters<typeof useTour>[0]);

  // ── Offline tour support (Dexie cache + question queue) ──────────────────
  const {
    effectivePlan: offlineEffectivePlan,
    isUsingCache: isUsingOfflineCache,
    isOffline: isDeviceOffline,
    offlineBannerMode,
    cachedAudioAhead,
    getCachedAudio,
    cacheCurrentTour,
    queueQuestion: queueOfflineQ,
    pendingQuestionCount,
  } = useOfflineTour({
    tourId: visitPlan?.id,
    livePlan: visitPlan,
    currentStopIndex,
    language,
  });

  // Cache the plan as soon as it's available (background, idempotent)
  useEffect(() => {
    if (visitPlan && !isDeviceOffline) {
      cacheCurrentTour(visitPlan);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visitPlan?.id]);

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
  const [showMap, setShowMap] = useState(false);
  const [showMiniMap, setShowMiniMap] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("musestream_hide_minimap") !== "true";
    }
    return true;
  });
  // ── Location tracking (opt-in) ─────────────────────────────────────────
  const [locationCalibrations] = useState<FloorCalibration[]>([]);
  const currentFloor = visitPlan?.stops?.[currentStopIndex]?.pinFloor ?? "1";
  const locationTracking = useLocationTracking(locationCalibrations, currentFloor);
  const [locationDismissed, setLocationDismissed] = useState(false);
  const [arrivalToast, setArrivalToast] = useState<{ stopName: string; stopIndex: number } | null>(null);
  const arrivalDismissedRef = useRef<Set<number>>(new Set());

  // Check arrival proximity when position updates
  useEffect(() => {
    if (!locationTracking.floorplanPosition || !visitPlan) return;
    const arrival = checkArrivalProximity(
      locationTracking.floorplanPosition,
      visitPlan.stops,
      currentStopIndex,
    );
    if (arrival && !arrivalDismissedRef.current.has(arrival.stopIndex)) {
      setArrivalToast(arrival);
    }
  }, [locationTracking.floorplanPosition, visitPlan, currentStopIndex]);

  const [silenceMomentActive, setSilenceMomentActive] = useState(false);
  const [walkingTransition, setWalkingTransition] = useState<string | null>(null);
  const [navContext, setNavContext] = useState<NavContextType | null>(null);
  const [walkingFromIdx, setWalkingFromIdx] = useState<number | undefined>(undefined);
  const [walkingToIdx, setWalkingToIdx] = useState<number | undefined>(undefined);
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

  // ── Autoplay recovery: forced reading mode after repeated failures ──────
  const [forcedReadingMode, setForcedReadingMode] = useState(false);
  const handleReadingModeFallback = useCallback(() => {
    setForcedReadingMode(true);
  }, []);

  // ── Reading Guide / text-only mode detection ────────────────────────────
  // Declared as let, assigned after a11ySettings is initialized below.
  let isTextOnlyMode = false;

  // Non-premium neural providers still produce audio, but at lower quality.
  // Show a subtle badge instead of hiding audio controls entirely.
  const isReducedQualityAudio =
    ttsProviderInfo !== null &&
    ttsProviderInfo.provider !== "none" &&
    ttsProviderInfo.isNeural &&
    !ttsProviderInfo.isPremium;

  // ── Last QA answer (for text-only display) ──────────────────────────────
  const lastQAAnswer = conversationHistory
    ?.filter(m => m.role === "assistant")
    .at(-1)?.content;

  // ── Unified pacing engine (ARCH-02: single source of truth) ──────────
  // Replaces the former useHeartbeat + useFeedback duo.
  // All engagement signals (heartbeat, feedback, pauses, skips, etc.)
  // flow through a single PacingAdaptationEngine.
  const pacing = usePacing({
    totalStops: visitPlan?.stops.length ?? 0,
    expectedStopDurationMin: 5,
    language: language as Language,
    onGuidePhrase: (phrase) => setTimeout(() => speakText(phrase), 500),
    onProfileChange: (profile) => {
      console.log("[Pacing] Profile changed to:", profile);
    },
    enabled: hasUserStarted && !!visitPlan,
  });

  // ── Q&A panel hook (composes pacing + interrupt callbacks) ─────────────
  const qa = useQAPanel({
    onPacingQuestion: pacing.onQuestion,
    interruptForQuestion,
    trackRecommendationQuestion: (question: string) => {
      if (currentStop) recTrackQuestion(currentStop);
    },
    isTextOnlyMode,
    lastQAAnswer,
  });

  // ── Offline-aware Q&A: queue questions when offline ───────────────────
  const [offlineQueuedMsg, setOfflineQueuedMsg] = useState<string | null>(null);
  const offlineAwareQuestion = useCallback(async (question: string) => {
    if (isDeviceOffline) {
      const stopId = currentStop?.id ?? "";
      const stopTitle = currentStop?.title ?? "";
      const msg = await queueOfflineQ(stopId, stopTitle, question);
      setOfflineQueuedMsg(msg);
      // Auto-clear after 5 seconds
      setTimeout(() => setOfflineQueuedMsg(null), 5000);
      return;
    }
    // Online: normal flow
    return qa.handleQuestion(question);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDeviceOffline, currentStop?.id, currentStop?.title, queueOfflineQ, qa.handleQuestion]);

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

  // Pocket mode — keeps screen awake during audio + gesture navigation + haptics
  const [lastPocketGesture, setLastPocketGesture] = useState<string | null>(null);
  const [isListeningForQuestion, setIsListeningForQuestion] = useState(false);
  const lastPocketGestureTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Use refs so gesture callbacks always see latest values without
  // needing to be recreated (handleNextStop is defined further down).
  const pocketActionsRef = useRef({
    togglePlayPause,
    speakCurrentStop,
    interruptForQuestion,
    handleNextStop: (() => {}) as () => void,
    hasNextStop,
  });
  // Updated on every render to stay current:
  pocketActionsRef.current.togglePlayPause = togglePlayPause;
  pocketActionsRef.current.speakCurrentStop = speakCurrentStop;
  pocketActionsRef.current.interruptForQuestion = interruptForQuestion;
  pocketActionsRef.current.hasNextStop = hasNextStop;

  const pocketGestureCallbacks = useMemo<PocketGestureCallbacks>(() => ({
    onSingleTap: () => {
      setLastPocketGesture("single_tap");
      pocketActionsRef.current.togglePlayPause();
    },
    onDoubleTap: () => {
      setLastPocketGesture("double_tap");
      if (pocketActionsRef.current.hasNextStop) {
        pocketActionsRef.current.handleNextStop();
      }
    },
    onTripleTap: () => {
      setLastPocketGesture("triple_tap");
      pocketActionsRef.current.speakCurrentStop();
    },
    onLongPress: () => {
      setLastPocketGesture("long_press");
      setIsListeningForQuestion(true);
      pocketActionsRef.current.interruptForQuestion("");
    },
  }), []);

  const {
    isPocketMode,
    togglePocketMode,
    setPocketMode,
    gestureAreaRef: pocketGestureAreaRef,
  } = usePocketMode(isPlaying, pocketGestureCallbacks);

  // Clear gesture feedback badge after a delay
  useEffect(() => {
    if (!lastPocketGesture) return;
    lastPocketGestureTimer.current = setTimeout(() => {
      setLastPocketGesture(null);
    }, 1200);
    return () => {
      if (lastPocketGestureTimer.current) clearTimeout(lastPocketGestureTimer.current);
    };
  }, [lastPocketGesture]);

  // Clear listening state when question flow resumes
  useEffect(() => {
    if (!isInterrupted) {
      setIsListeningForQuestion(false);
    }
  }, [isInterrupted]);

  // ── Pocket mode haptic events ─────────────────────────────────────────
  // Short buzz when audio starts
  const prevIsPlayingRef = useRef(isPlaying);
  useEffect(() => {
    if (isPlaying && !prevIsPlayingRef.current && isPocketMode) {
      firePocketHaptic("audio_start");
    }
    prevIsPlayingRef.current = isPlaying;
  }, [isPlaying, isPocketMode]);

  // Double buzz on stop transition
  const prevStopIndexRef = useRef(currentStopIndex);
  useEffect(() => {
    if (currentStopIndex !== prevStopIndexRef.current && isPocketMode) {
      firePocketHaptic("stop_transition");
    }
    prevStopIndexRef.current = currentStopIndex;
  }, [currentStopIndex, isPocketMode]);

  // Long buzz on tour complete
  useEffect(() => {
    if (showCelebration && isPocketMode) {
      firePocketHaptic("tour_complete");
    }
  }, [showCelebration, isPocketMode]);

  // ── Silence moment detection (AGENTS.md rule #9) ──────────────────────
  // When the current stop has hasFullSilence and is playing, estimate when
  // the silence portion begins (based on total script duration minus silence
  // duration) and activate the overlay.
  useEffect(() => {
    if (!isPlaying || !currentStop) return;
    const stopData = currentStop as typeof currentStop & {
      hasFullSilence?: boolean;
      fullSilenceDurationSec?: number;
    };
    if (!stopData.hasFullSilence) return;

    // Estimate when the silence starts: total duration - silence duration
    const totalDurationSec = (currentStop as any).guideScriptDurationSec || 60;
    const silenceSec = stopData.fullSilenceDurationSec || 8;
    const delayMs = Math.max(0, (totalDurationSec - silenceSec - 2) * 1000);

    const timer = setTimeout(() => {
      setSilenceMomentActive(true);
    }, delayMs);

    return () => clearTimeout(timer);
  }, [isPlaying, currentStop, currentStopIndex]);

  // Auto-dismiss silence when audio finishes or stop changes
  useEffect(() => {
    if (!isPlaying && silenceMomentActive) {
      // Give a small delay for the overlay to feel intentional
      const t = setTimeout(() => setSilenceMomentActive(false), 500);
      return () => clearTimeout(t);
    }
  }, [isPlaying, silenceMomentActive]);

  const handleSilenceComplete = useCallback(() => {
    setSilenceMomentActive(false);
  }, []);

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

  // ── Reading Guide / text-only mode detection (reassignment) ─────────────
  isTextOnlyMode = a11ySettings.readingGuide ||
    ttsProviderInfo?.provider === "none" ||
    forcedReadingMode;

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
        type: "linger",
        stopId: currentStop.id,
        metadata: { trigger: "stop_view" },
      }, initialSessionId ?? visitPlan?.id ?? "");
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

  const handleToggleMiniMap = useCallback((show: boolean) => {
    setShowMiniMap(show);
    try { localStorage.setItem("musestream_hide_minimap", show ? "false" : "true"); } catch {}
  }, []);

  const [walkingCommentaryEnabled, setWalkingCommentaryEnabled] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("musestream_walking_commentary") !== "false";
    }
    return true;
  });
  const handleToggleWalkingCommentary = useCallback((enabled: boolean) => {
    setWalkingCommentaryEnabled(enabled);
    try { localStorage.setItem("musestream_walking_commentary", enabled ? "true" : "false"); } catch {}
  }, []);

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
    setWalkingFromIdx(currentStopIndex);
    setWalkingToIdx(currentStopIndex + 1);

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
    const walkingCommentary = walkingCommentaryEnabled
      ? (nextStopData?.walkingCommentaryText || "")
      : "";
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
      setWalkingFromIdx(undefined);
      setWalkingToIdx(undefined);
      // Haptic feedback on arrival
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate([50, 100, 50]);
      }
      jumpToStop(nextIdx);
    }, autoAdvanceMs);
  }, [hasNextStop, nextStopData, currentStop, museumId, visitPlan, language, jumpToStop, currentStopIndex, speakText, isPlaying, isTextOnlyMode, textReadProgress, pacing]);

  // Keep pocket mode ref in sync with handleNextStop
  pocketActionsRef.current.handleNextStop = handleNextStop;

  // Allow user to skip walking transition early ("I'm there")
  const skipWalkingTransition = useCallback(() => {
    if (walkingTimerRef.current) clearTimeout(walkingTimerRef.current);
    if (walkingProgressRef.current) clearInterval(walkingProgressRef.current);
    setWalkingProgress(0);
    setWalkingTransition(null);
    setNavContext(null);
    setWalkingFromIdx(undefined);
    setWalkingToIdx(undefined);
    // Haptic tap to confirm "arrived"
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(50);
    }
    // Jump directly — walking directions were already spoken
    jumpToStop(currentStopIndex + 1);
  }, [jumpToStop, currentStopIndex]);

  // Keyboard nav (must be after handleNextStop is defined)
  useKeyboardNavigation({
    ...(hasUserStarted && !showHelp ? {
      arrowright: hasNextStop ? handleNextStop : () => {},
      arrowleft: hasPreviousStop ? previousStop : () => {},
      " ": togglePlayPause,
      escape: () => router.push("/"),
    } : {}),
  });

  // ── Primary action (context-sensitive) ────────────────────────────────────
  const primaryAction: PrimaryAction = (() => {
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
        {showPostTourSummary && postTourSummary && visitPlan && (
          <PostTourSummaryOverlay
            postTourSummary={postTourSummary}
            language={language}
            isScholarlyMode={isScholarlyMode}
            socialMode={socialMode}
            visitPlan={visitPlan}
            tourStartedAt={tourStartedAtRef.current}
            recommendations={recommendations.map(r => ({ title: r.stop.title, reason: r.reason, score: r.score }))}
            recommendedMiniTour={recommendedMiniTour ? { title: recommendedMiniTour.title, stops: recommendedMiniTour.stops.map(s => ({ title: s.title, reason: recommendedMiniTour.reason })) } : null}
            interestProfile={interestProfile ? { topInterests: recTopInterests.map(i => typeof i === "string" ? i : i.key) } : null}
            recTopInterests={recTopInterests.map(i => typeof i === "string" ? i : i.key)}
            shareVisitSummary={shareVisitSummary as any}
            showShareCard={showShareCard}
            setShowShareCard={setShowShareCard}
            generateShareTextFromSummary={generateShareTextFromSummary as any}
            announce={announce}
            onBack={handleBack}
            onStartNewTour={() => router.push("/")}
            onViewHistory={() => router.push("/history")}
            onViewFavorites={() => {
              announce(language === "es" ? "Mostrando favoritos" : language === "he" ? "\u05de\u05e6\u05d9\u05d2 \u05de\u05d5\u05e2\u05d3\u05e4\u05d9\u05dd" : "Showing favorites");
            }}
            onExploreMore={() => router.push("/")}
            feedbackElement={<PostTourFeedback language={language} />}
          />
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

      {/* ── Offline / degraded connectivity banner (tour-specific) ── */}
      {/* When offline with cached data: subtle "Offline — using cached data" */}
      {/* When offline with no cache: full warning banner */}
      {hasUserStarted && (
        <OfflineBanner
          language={language as "en" | "es" | "he"}
          tourId={visitPlan?.id}
          currentStopIndex={currentStopIndex}
          minimal={offlineBannerMode !== "cached"}
          mode={offlineBannerMode === "cached" ? "cached" : offlineBannerMode === "no-cache" ? "no-cache" : "auto"}
          pendingQuestions={pendingQuestionCount}
        />
      )}

      {/* ── Stale data warning banner ── */}
      {hasUserStarted && (visitPlan as any)?.freshness?.staleness && (visitPlan as any).freshness.staleness !== "fresh" && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`px-4 py-2 border-b ${
            (visitPlan as any).freshness.staleness === "stale"
              ? "bg-yellow-50/80 dark:bg-yellow-900/10 border-yellow-200/40 dark:border-yellow-700/30"
              : "bg-amber-50/50 dark:bg-amber-900/5 border-amber-200/30 dark:border-amber-700/20"
          }`}
        >
          <div className="flex items-center justify-center gap-2">
            <AlertTriangle className={`w-3.5 h-3.5 ${
              (visitPlan as any).freshness.staleness === "stale" ? "text-yellow-600" : "text-amber-500"
            }`} />
            <p className={`text-xs font-medium ${
              (visitPlan as any).freshness.staleness === "stale" ? "text-yellow-700 dark:text-yellow-400" : "text-amber-600 dark:text-amber-400"
            }`}>
              {(visitPlan as any).freshness.staleDataWarning ||
                (language === "es" ? "Los datos pueden no reflejar el diseño actual" :
                 language === "he" ? "הנתונים עשויים שלא לשקף את הפריסה של היום" :
                 "Data may not reflect today's layout")}
            </p>
          </div>
        </motion.div>
      )}

      {/* ── Rate-limit banner with live countdown + no-blame copy ── */}
      <RateLimitBanner
        active={rateLimitInfo.isRateLimited}
        context={(rateLimitInfo.context || "general") as RateLimitContext}
        retryAfterSec={rateLimitInfo.retryAfterSec}
        serverMessage={rateLimitInfo.message}
      />

      {/* ── Express mode (closing banner + offer + overlay + shortlist) ── */}
      <ExpressModeManager
        hasUserStarted={hasUserStarted}
        language={(language as "en" | "es" | "he") || "en"}
        closingInfo={closingInfo}
        isExpressMode={isExpressMode}
        expressSession={expressSession}
        showExpressOffer={showExpressOffer}
        showExpressOverlay={showExpressOverlay}
        expressStopIndex={expressStopIndex}
        onActivateExpress={activateExpressMode}
        onDismissOffer={() => setShowExpressOffer(false)}
        onStartExpressTour={startExpressTour}
        onDismissOverlay={() => {
          setShowExpressOverlay(false);
          setExpressSession(null);
        }}
        onSelectExpressStop={(idx) => setExpressStopIndex(idx)}
      />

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
            showMiniMap={showMiniMap}
            onToggleMiniMap={handleToggleMiniMap}
            walkingCommentary={walkingCommentaryEnabled}
            onToggleWalkingCommentary={handleToggleWalkingCommentary}
          />
        </div>
      </header>

      {/* ══════════════════════════════════════════════════════════════════════
           GUIDE CENTER — audio mode: avatar + state; reading mode: rich text
         ══════════════════════════════════════════════════════════════════════ */}
      <AudioController
        visitPlan={visitPlan}
        currentStop={currentStop}
        currentStopIndex={currentStopIndex}
        isPlaying={isPlaying}
        isInterrupted={isInterrupted}
        isTextOnlyMode={isTextOnlyMode}
        isReducedQualityAudio={isReducedQualityAudio}
        dataStaleness={(visitPlan as any)?.freshness?.staleness}
        isFirstTimerMode={isFirstTimerMode}
        isScholarlyMode={isScholarlyMode}
        isCreatorMode={isCreatorMode}
        museumId={museumId}
        language={language}
        guideStateLabel={guideStateLabel}
        currentChunkIndex={currentChunkIndex}
        totalChunks={totalChunks}
        currentSpokenText={currentSpokenText}
        showNarrationText={showNarrationText}
        onToggleNarrationText={toggleNarrationText}
        walkingTransition={walkingTransition}
        navContext={navContext}
        walkingProgress={walkingProgress}
        onSkipWalking={skipWalkingTransition}
        onShowOnMap={() => setShowMap(true)}
        nextStopData={nextStopData}
        hasReroute={hasReroute}
        galleryReroutePlan={galleryReroutePlan as any}
        rerouteApplied={rerouteApplied}
        onAcceptReroute={handleAcceptReroute}
        onDismissReroute={dismissGalleryReroute}
        activeTip={activeTip}
        onDismissTip={handleDismissTip}
        labels={{
          hideTranscript: vl.hideTranscript,
          showTranscript: vl.showTranscript,
          stReady: vl.stReady,
        }}
        t={t}
      />

      {/* ══════════════════════════════════════════════════════════════════════
           BOTTOM CONTROLS — one primary action, two secondary
         ══════════════════════════════════════════════════════════════════════ */}
      <div className="px-6 pb-8 safe-area-bottom space-y-3">
        {/* ── Core navigation controls (prev / primary action / QA + secondary row) ── */}
        <StopNavigator
          visitPlan={visitPlan}
          currentStop={currentStop}
          currentStopIndex={currentStopIndex}
          isPlaying={isPlaying}
          isInterrupted={isInterrupted}
          isTextOnlyMode={isTextOnlyMode}
          walkingTransition={walkingTransition}
          hasPreviousStop={hasPreviousStop}
          parentLockActive={parentLockActive}
          language={language}
          primaryAction={primaryAction}
          onPreviousStop={previousStop}
          onSpeakCurrentStop={() => speakCurrentStop()}
          onOpenScan={openScan}
          onOpenSerendipity={openSerendipity}
          onShowHelp={() => setShowHelp(true)}
          onOpenMap={() => setShowMap(true)}
          onTogglePocketMode={togglePocketMode}
          onHaptic={haptic}
          audioDescEnabled={audioDescEnabled}
          onToggleAudioDesc={() => {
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
          onQuestion={offlineAwareQuestion}
          lastQAAnswer={offlineQueuedMsg || qa.displayAnswer}
          isKidsMode={isKidsMode}
          pendingFeedback={!!pacing.pendingFeedback}
          onRate={(rating) => pacing.submitRating(rating as any)}
          onDismissFeedback={() => pacing.dismissFeedback()}
          isCoupleMode={isCoupleMode}
          isFriendsMode={socialMode === "friends"}
          isScholarlyMode={isScholarlyMode}
          isSoloMode={isSoloMode}
          showSecondaryControls={showSecondaryControls}
          onShowSecondaryControls={() => setShowSecondaryControls(true)}
          labels={{
            repeatThat: vl.repeatThat,
            scan: vl.scan,
            imLost: vl.imLost,
          }}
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

        {/* ── Couple experience controls ──────────────────────────── */}
        {isCoupleMode && (
          <CoupleControls
            language={language}
            vl={vl}
            isPlaying={isPlaying}
            currentStop={currentStop}
            currentStopIndex={currentStopIndex}
            visitPlan={visitPlan}
            hasNextStop={hasNextStop}
            activeConvStarter={activeConvStarter}
            setActiveConvStarter={setActiveConvStarter}
            engagedConversations={engagedConversations}
            setEngagedConversations={setEngagedConversations}
            saveMoment={saveMoment as any}
            justSaved={justSaved}
            audioMode={audioMode}
            setAudioMode={setAudioMode}
            showSpeakerWarning={showSpeakerWarning}
            setShowSpeakerWarning={setShowSpeakerWarning}
            sharedWall={sharedWall as any}
            showSharedWall={showSharedWall}
            setShowSharedWall={setShowSharedWall}
            couplePartnerName={couplePartnerName}
            sharedFavorites={sharedFavorites}
            jumpToStop={jumpToStop}
            speakCurrentStop={speakCurrentStop}
            copyJoinUrl={copyJoinUrl}
            joinLinkCopied={joinLinkCopied}
            museumId={museumId}
            showOurEvening={showOurEvening}
            setShowOurEvening={setShowOurEvening}
          />
        )}

        {/* ── Family / kids controls ──────────────────────────── */}
        {isKidsMode && (
          <FamilyKidsControls
            language={language}
            vl={vl}
            isPlaying={isPlaying}
            walkingTransition={walkingTransition}
            currentStop={currentStop}
            currentStopIndex={currentStopIndex}
            speakCurrentStop={speakCurrentStop}
            togglePlayPause={togglePlayPause}
            speakText={speakText}
            parentLockActive={parentLockActive}
            setParentLockActive={setParentLockActive}
            parentLockTimerRef={parentLockTimerRef}
            showBreakMenu={showBreakMenu}
            setShowBreakMenu={setShowBreakMenu}
            showTellMeMore={showTellMeMore}
            setShowTellMeMore={setShowTellMeMore}
          />
        )}

        {/* ── Field trip student controls ────────────────────────── */}
        {isFieldTripMode && (
          <FieldTripControls
            language={language}
            fieldTripAnnouncement={fieldTripAnnouncement}
            setFieldTripAnnouncement={setFieldTripAnnouncement}
            activeQuiz={activeQuiz}
            setActiveQuiz={setActiveQuiz}
            fieldTripSessionId={fieldTripSessionId}
            fieldTripPaused={fieldTripPaused}
          />
        )}

        {/* Data freshness timestamp — subtle, informational */}
        {visitPlan?.dataFreshness?.label && (
          <p className="text-[10px] text-muted-foreground/50 text-center leading-tight mt-1">
            {visitPlan.dataFreshness.label}
          </p>
        )}
      </div>

      {/* Silence moment overlay (AGENTS.md rule #9) — dimmed screen, artwork, soft pulse */}
      <SilenceMomentOverlay
        isActive={silenceMomentActive && !isPocketMode}
        durationSec={
          (currentStop as any)?.fullSilenceDurationSec || 8
        }
        promptText={(currentStop as any)?.fullSilencePrompt}
        artworkImageUrl={(currentStop as any)?.narrative?.imageUrl || (currentStop as any)?.imageUrl}
        artworkTitle={currentStop?.title}
        onSilenceComplete={handleSilenceComplete}
      />

      {/* Pocket mode overlay — fullscreen gesture-driven black screen */}
      <PocketModeOverlay
        active={isPocketMode && hasUserStarted}
        isPlaying={isPlaying}
        currentStopTitle={currentStop?.title || ""}
        currentStopIndex={currentStopIndex}
        totalStops={visitPlan?.stops.length ?? 0}
        hasNextStop={hasNextStop}
        isTourComplete={showCelebration}
        isListeningForQuestion={isListeningForQuestion}
        language={language}
        gestureAreaRef={pocketGestureAreaRef}
        lastGesture={lastPocketGesture}
        onExitPocketMode={() => setPocketMode(false)}
      />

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

      {/* ── Floating mini-map (hidden in pocket mode) ──────────────────── */}
      {visitPlan && !isPocketMode && (
        <MiniMap
          stops={visitPlan.stops}
          currentStopIndex={currentStopIndex}
          museumId={museumId}
          onTap={() => setShowMap(true)}
          hidden={!showMiniMap}
          userPosition={locationTracking.floorplanPosition}
        />
      )}

      {/* ── Tour map sheet ────────────────────────────────────────────────── */}
      <TourMapSheet
        isOpen={showMap}
        onClose={() => setShowMap(false)}
        museumId={museumId}
        stops={visitPlan?.stops ?? []}
        currentStopIndex={currentStopIndex}
        onStopTap={(idx) => {
          jumpToStop(idx);
          setShowMap(false);
        }}
        language={language}
        walkingFromIndex={walkingFromIdx}
        walkingToIndex={walkingToIdx}
        walkingProgress={walkingProgress}
        userPosition={locationTracking.floorplanPosition}
        breadcrumbs={locationTracking.breadcrumbs}
        isDeadReckoning={locationTracking.isDeadReckoning}
      />

      {/* ── Location tracking opt-in + arrival toast ──────────────────────── */}
      {hasUserStarted && !locationDismissed && (
        <LocationPrompt
          permissionState={locationTracking.permissionState}
          isTracking={locationTracking.isTracking}
          denialMessageShown={locationTracking.denialMessageShown}
          onEnable={() => locationTracking.requestTracking()}
          onDismiss={() => setLocationDismissed(true)}
          language={language}
        />
      )}

      {/* ── Arrival proximity toast ────────────────────────────────────────── */}
      {arrivalToast && (
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 30 }}
          className="fixed bottom-36 left-4 right-4 z-40 max-w-md mx-auto"
        >
          <div className="bg-card/95 backdrop-blur-sm border border-border rounded-2xl shadow-xl p-4">
            <p className="text-sm font-medium text-foreground">
              {language === "es"
                ? `Parece que llegaste a "${arrivalToast.stopName}". ¿Listo para continuar?`
                : language === "he"
                  ? `נראה שהגעת ל"${arrivalToast.stopName}". מוכן להמשיך?`
                  : `Looks like you've arrived at "${arrivalToast.stopName}". Ready to continue?`}
            </p>
            <div className="flex items-center gap-2 mt-3">
              <Button
                size="sm"
                className="bg-[var(--terracotta)] hover:bg-[var(--terracotta-dark)] text-white text-xs"
                onClick={() => {
                  jumpToStop(arrivalToast.stopIndex);
                  arrivalDismissedRef.current.add(arrivalToast.stopIndex);
                  setArrivalToast(null);
                }}
              >
                {language === "es" ? "Continuar" : language === "he" ? "המשך" : "Continue"}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="text-xs text-muted-foreground"
                onClick={() => {
                  arrivalDismissedRef.current.add(arrivalToast.stopIndex);
                  setArrivalToast(null);
                }}
              >
                {language === "es" ? "Ahora no" : language === "he" ? "לא עכשיו" : "Not yet"}
              </Button>
            </div>
          </div>
        </motion.div>
      )}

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

      {/* ── Autoplay recovery overlay ── */}
      <AutoplayRecoveryOverlay
        visible={autoplayBlocked && hasUserStarted && !forcedReadingMode}
        onRetry={retryAutoplay}
        onReadingMode={handleReadingModeFallback}
        language={language}
      />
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

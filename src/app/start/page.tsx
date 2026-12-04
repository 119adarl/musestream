"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import {
  MapPin,
  Navigation,
  Clock,
  Sparkles,
  Loader2,
  Check,
  ChevronLeft,
  ChevronRight,
  Play,
  X,
  Settings,
  AlertCircle,
  Mic2,
  History,
  Compass,
  WifiOff,
  Plus,
  Search,
  Volume2,
  Square,
} from "lucide-react";
import { useSession } from "@/hooks/use-session";
import { useVisitorMemory } from "@/hooks/use-visitor-memory";
import { getVisitorId } from "@/lib/visitor";
import { useI18n } from "@/lib/i18n/context";
import { LanguageSelector } from "@/components/language-selector";
import { PreferencesDialog } from "@/components/preferences-dialog";
import { MuseumProfileCard } from "@/components/museum-profile-card";
import { PreVisitPlanner } from "@/components/pre-visit-planner";
import type { GuideCharacter } from "@/lib/tts/client";
import { getAllGuideCharacters, GUIDE_CHARACTERS } from "@/lib/tts/client";
import { VoicePreview } from "@/components/voice-preview";
import { DEFAULT_FIRST_TIMER_CONFIG } from "@/lib/first-timer";
import type { SocialMode } from "@/lib/social-context";
import { SocialModeSelector } from "@/components/social-mode-selector";
import { ContentPreferencesPanel } from "@/components/content-preferences-panel";
import { DEFAULT_CONTENT_PREFERENCES, saveContentPreferences, type ContentPreferences } from "@/lib/content-preferences";
import { FamilyOptionsPanel } from "@/components/family-options-panel";
import { DEFAULT_FAMILY_OPTIONS, saveFamilyOptions, type FamilyOptions } from "@/lib/social-context";
import { AccessibilityPanel, saveAccessibilityProfile, loadAccessibilityProfile } from "@/components/accessibility-panel";
import { DEFAULT_ACCESSIBILITY, type AccessibilityProfile } from "@/lib/institutional-config";
import type { Language } from "@/lib/i18n/languages";
import { langRecord, LANGUAGE_NAMES } from "@/lib/i18n/languages";
import type { UILanguage } from "@/lib/i18n/languages";
import type { VisitPlan } from "@/types/tour";
import { extractPipelineFailure, type PipelineFailure } from "@/lib/tour-pipeline";
import { buildClientFailure, extractFailureEvent, FAILURE_CODES, type FailureEvent } from "@/lib/pipeline-telemetry";
import { resolveFailure, type ResolvedError } from "@/lib/errors/error-contract";
import { OnboardingDisclosure, useOnboardingGate } from "@/components/onboarding-disclosure";
import { isFirstTimeVisitor } from "@/lib/first-timer-experience";
import { ExhibitionBanner } from "@/components/exhibition-banner";
import type { ExhibitionTourMode } from "@/lib/exhibition-engine";
import { getClosingTimeInfo, type ClosingTimeInfo } from "@/lib/express-mode-engine";
import { safeFetchJSON, type SafeFetchError } from "@/lib/client-fetch";
import { useResilientFetch } from "@/hooks/use-resilient-fetch";
import { ReconnectingIndicator } from "@/components/reconnecting-indicator";
import { RateLimitBanner } from "@/components/rate-limit-banner";
import { useOffline } from "@/hooks/use-offline";
import { useReturnVisitor } from "@/hooks/use-return-visitor";
import type { ReturnVisitMode } from "@/lib/return-visit-digest";
import { LanguagePicker } from "@/components/multilingual-picker";
import { getContentStrategy, LANGUAGE_READINESS, BASIC_MODE_DISCLAIMERS, type ExpandedLanguage } from "@/lib/multilingual-engine";
import { AfterDarkBanner, EventCard } from "@/components/after-dark-ui";
import { createAfterDarkSession, type AfterDarkSession } from "@/lib/after-dark-engine";
import { MuseumRequestForm } from "@/components/museum-request-form";

// ── Fetch timeout (generous — museum WiFi is slow) ───────────────────────────
const FETCH_TIMEOUT_MS = 15_000;

// ── Localised network error copy ─────────────────────────────────────────────
// These appear inline on the start page when a fetch fails.
// Tone: clear, not alarming, always recoverable.
const NET_ERR = {
  en: {
    museumList:     "Couldn\u2019t load the museum list right now. This usually means the connection dropped for a moment.",
    museumSearch:   "Search isn\u2019t responding. You can pick a museum from the list above.",
    preflight:      "We couldn\u2019t verify the museum data. This is usually temporary.",
    retry:          "Try again",
    offlineHint:    "Museum WiFi can be spotty \u2014 try moving closer to a lobby or window.",
    serverHint:     "Our servers may be catching their breath. Give it a moment and retry.",
  },
  es: {
    museumList:     "No se pudo cargar la lista de museos. Probablemente la conexi\u00f3n se interrumpi\u00f3 un momento.",
    museumSearch:   "La b\u00fasqueda no responde. Puedes elegir un museo de la lista arriba.",
    preflight:      "No pudimos verificar los datos del museo. Suele ser temporal.",
    retry:          "Intentar de nuevo",
    offlineHint:    "El WiFi del museo puede ser inestable \u2014 ac\u00e9rcate al vest\u00edbulo o a una ventana.",
    serverHint:     "Nuestros servidores pueden estar descansando. Espera un momento y reintenta.",
  },
  he: {
    museumList:     "\u05dc\u05d0 \u05e0\u05d9\u05ea\u05df \u05dc\u05d8\u05e2\u05d5\u05df \u05d0\u05ea \u05e8\u05e9\u05d9\u05de\u05ea \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05e0\u05d9\u05dd. \u05db\u05e0\u05e8\u05d0\u05d4 \u05d4\u05d7\u05d9\u05d1\u05d5\u05e8 \u05e0\u05e7\u05d8\u05e2 \u05dc\u05e8\u05d2\u05e2.",
    museumSearch:   "\u05d4\u05d7\u05d9\u05e4\u05d5\u05e9 \u05dc\u05d0 \u05de\u05d2\u05d9\u05d1. \u05d0\u05e4\u05e9\u05e8 \u05dc\u05d1\u05d7\u05d5\u05e8 \u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df \u05de\u05d4\u05e8\u05e9\u05d9\u05de\u05d4 \u05dc\u05de\u05e2\u05dc\u05d4.",
    preflight:      "\u05dc\u05d0 \u05d4\u05e6\u05dc\u05d7\u05e0\u05d5 \u05dc\u05d0\u05de\u05ea \u05d0\u05ea \u05e0\u05ea\u05d5\u05e0\u05d9 \u05d4\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df. \u05d6\u05d4 \u05d1\u05d3\u05e8\u05da \u05db\u05dc\u05dc \u05d6\u05de\u05e0\u05d9.",
    retry:          "\u05e0\u05e1\u05d4 \u05e9\u05d5\u05d1",
    offlineHint:    "WiFi \u05d1\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05e0\u05d9\u05dd \u05d9\u05db\u05d5\u05dc \u05dc\u05d4\u05d9\u05d5\u05ea \u05dc\u05d0 \u05d9\u05e6\u05d9\u05d1 \u2014 \u05e0\u05e1\u05d4 \u05dc\u05d4\u05ea\u05e7\u05e8\u05d1 \u05dc\u05dc\u05d5\u05d1\u05d9 \u05d0\u05d5 \u05dc\u05d7\u05dc\u05d5\u05df.",
    serverHint:     "\u05d4\u05e9\u05e8\u05ea\u05d9\u05dd \u05e9\u05dc\u05e0\u05d5 \u05d0\u05d5\u05dc\u05d9 \u05dc\u05d5\u05e7\u05d7\u05d9\u05dd \u05e8\u05d2\u05e2. \u05d7\u05db\u05d4 \u05de\u05e2\u05d8 \u05d5\u05e0\u05e1\u05d4 \u05e9\u05d5\u05d1.",
  },
} as const;
type NetErrLang = keyof typeof NET_ERR;

// ── Supported museums (shown upfront on landing) ─────────────────────────────
const SUPPORTED_MUSEUMS: Museum[] = [
  // === USA ===
  { id: "met", name: "The Metropolitan Museum of Art", city: "New York", country: "USA" },
  { id: "aic", name: "Art Institute of Chicago", city: "Chicago", country: "USA" },
  { id: "smithsonian", name: "Smithsonian American Art Museum", city: "Washington D.C.", country: "USA" },
  { id: "moma", name: "Museum of Modern Art (MoMA)", city: "New York", country: "USA" },
  { id: "guggenheim-nyc", name: "Solomon R. Guggenheim Museum", city: "New York", country: "USA" },
  { id: "nga", name: "National Gallery of Art", city: "Washington D.C.", country: "USA" },
  { id: "lacma", name: "Los Angeles County Museum of Art (LACMA)", city: "Los Angeles", country: "USA" },
  { id: "getty", name: "The Getty Center", city: "Los Angeles", country: "USA" },
  { id: "mfa-boston", name: "Museum of Fine Arts, Boston", city: "Boston", country: "USA" },
  { id: "sfmoma", name: "San Francisco Museum of Modern Art", city: "San Francisco", country: "USA" },
  { id: "pma", name: "Philadelphia Museum of Art", city: "Philadelphia", country: "USA" },
  { id: "whitney", name: "Whitney Museum of American Art", city: "New York", country: "USA" },
  { id: "amnh", name: "American Museum of Natural History", city: "New York", country: "USA" },
  { id: "broad", name: "The Broad", city: "Los Angeles", country: "USA" },
  { id: "cleveland-museum", name: "Cleveland Museum of Art", city: "Cleveland", country: "USA" },
  { id: "dia", name: "Detroit Institute of Arts", city: "Detroit", country: "USA" },
  { id: "mfah", name: "Museum of Fine Arts, Houston", city: "Houston", country: "USA" },
  // === FRANCE ===
  { id: "louvre", name: "Musée du Louvre", city: "Paris", country: "France" },
  { id: "orsay", name: "Musée d'Orsay", city: "Paris", country: "France" },
  { id: "pompidou", name: "Centre Pompidou", city: "Paris", country: "France" },
  { id: "orangerie", name: "Musée de l'Orangerie", city: "Paris", country: "France" },
  { id: "rodin", name: "Musée Rodin", city: "Paris", country: "France" },
  // === UK ===
  { id: "british-museum", name: "British Museum", city: "London", country: "UK" },
  { id: "national-gallery", name: "National Gallery", city: "London", country: "UK" },
  { id: "tate-modern", name: "Tate Modern", city: "London", country: "UK" },
  { id: "v-and-a", name: "Victoria and Albert Museum", city: "London", country: "UK" },
  { id: "natural-history-london", name: "Natural History Museum", city: "London", country: "UK" },
  // === NETHERLANDS ===
  { id: "rijks", name: "Rijksmuseum", city: "Amsterdam", country: "Netherlands" },
  { id: "van-gogh", name: "Van Gogh Museum", city: "Amsterdam", country: "Netherlands" },
  { id: "mauritshuis", name: "Mauritshuis", city: "The Hague", country: "Netherlands" },
  // === ITALY ===
  { id: "uffizi", name: "Galleria degli Uffizi", city: "Florence", country: "Italy" },
  { id: "vatican-museums", name: "Vatican Museums", city: "Vatican City", country: "Italy" },
  { id: "borghese", name: "Galleria Borghese", city: "Rome", country: "Italy" },
  { id: "accademia-florence", name: "Galleria dell'Accademia", city: "Florence", country: "Italy" },
  // === SPAIN ===
  { id: "prado", name: "Museo del Prado", city: "Madrid", country: "Spain" },
  { id: "reina-sofia", name: "Museo Reina Sofía", city: "Madrid", country: "Spain" },
  { id: "guggenheim-bilbao", name: "Guggenheim Museum Bilbao", city: "Bilbao", country: "Spain" },
  { id: "picasso-barcelona", name: "Museu Picasso", city: "Barcelona", country: "Spain" },
  // === GERMANY ===
  { id: "pergamon", name: "Pergamon Museum", city: "Berlin", country: "Germany" },
  { id: "neues-museum", name: "Neues Museum", city: "Berlin", country: "Germany" },
  { id: "alte-pinakothek", name: "Alte Pinakothek", city: "Munich", country: "Germany" },
  // === AUSTRIA ===
  { id: "kunsthistorisches", name: "Kunsthistorisches Museum", city: "Vienna", country: "Austria" },
  { id: "belvedere", name: "Belvedere Museum", city: "Vienna", country: "Austria" },
  // === RUSSIA ===
  { id: "hermitage", name: "State Hermitage Museum", city: "Saint Petersburg", country: "Russia" },
  { id: "tretyakov", name: "Tretyakov Gallery", city: "Moscow", country: "Russia" },
  // === ASIA ===
  { id: "national-museum-tokyo", name: "Tokyo National Museum", city: "Tokyo", country: "Japan" },
  { id: "national-palace-taipei", name: "National Palace Museum", city: "Taipei", country: "Taiwan" },
  { id: "forbidden-city", name: "Palace Museum (Forbidden City)", city: "Beijing", country: "China" },
  // === MIDDLE EAST ===
  { id: "louvre-abu-dhabi", name: "Louvre Abu Dhabi", city: "Abu Dhabi", country: "UAE" },
  { id: "israel-museum", name: "Israel Museum", city: "Jerusalem", country: "Israel" },
  { id: "museum-islamic-art", name: "Museum of Islamic Art", city: "Doha", country: "Qatar" },
  // === SCANDINAVIA ===
  { id: "munch", name: "Munch Museum", city: "Oslo", country: "Norway" },
  { id: "louisiana", name: "Louisiana Museum of Modern Art", city: "Humlebæk", country: "Denmark" },
  // === MEXICO ===
  { id: "museo-nacional-antropologia", name: "Museo Nacional de Antropología", city: "Mexico City", country: "Mexico" },
  { id: "museo-frida-kahlo", name: "Museo Frida Kahlo (Casa Azul)", city: "Mexico City", country: "Mexico" },
  // === AUSTRALIA ===
  { id: "ngv", name: "National Gallery of Victoria", city: "Melbourne", country: "Australia" },
  { id: "mona", name: "Museum of Old and New Art (MONA)", city: "Hobart", country: "Australia" },
  // === SOUTH AMERICA ===
  { id: "masp", name: "Museu de Arte de São Paulo (MASP)", city: "São Paulo", country: "Brazil" },
  // === CANADA ===
  { id: "ago", name: "Art Gallery of Ontario", city: "Toronto", country: "Canada" },
  { id: "rom", name: "Royal Ontario Museum", city: "Toronto", country: "Canada" },
  // === BELGIUM ===
  { id: "magritte", name: "Magritte Museum", city: "Brussels", country: "Belgium" },
  // === SWITZERLAND ===
  { id: "kunsthaus-zurich", name: "Kunsthaus Zürich", city: "Zurich", country: "Switzerland" },
  { id: "fondation-beyeler", name: "Fondation Beyeler", city: "Basel", country: "Switzerland" },
  // === AFRICA ===
  { id: "zeitz-mocaa", name: "Zeitz Museum of Contemporary Art Africa", city: "Cape Town", country: "South Africa" },
  { id: "grand-egyptian-museum", name: "Grand Egyptian Museum", city: "Giza", country: "Egypt" },
];

// ── Types ────────────────────────────────────────────────────────────────────
type Step = 1 | 2 | 3;
type TourDuration = 30 | 60 | 120;
type TourVibe = "highlights" | "deep" | "chill";
type TourFocus = "people" | "techniques" | "stories" | "none";

interface Museum {
  id: string;
  name: string;
  city: string;
  country?: string;
  hasLocalData?: boolean;
  dataAvailability?: "data-available" | "quick-setup" | "general-tour";
  dataAvailabilityLabel?: string;
}

interface BuildState {
  step: "idle" | "resolving" | "generating" | "done" | "error";
  message: string;
  visitPlan?: VisitPlan;
  sessionId?: string;
  failedStep?: string;
  failedReason?: string;
  /** Set when a 429 rate limit caused the error — enables countdown banner */
  rateLimitRetryAfterSec?: number;
  /** Structured telemetry for every pipeline failure */
  failureEvent?: FailureEvent;
  /** Resolved error contract entry — drives user-facing copy + actions */
  resolvedError?: ResolvedError;
  /** Quality tier of the generated tour */
  tourQuality?: { tier: string; label: string; description: string };
}

// ── Preflight types ──────────────────────────────────────────────────────────
/**
 * Preflight status machine:
 *   idle     → No museum selected
 *   checking → Verification in progress
 *   ready    → Server confirmed museum data is available
 *   blocked  → Server explicitly rejected (missing data, etc.) — NOT recoverable by retry
 *   unknown  → Network/server error prevented verification — blocks start, allows "force try"
 */
type PreflightStatus = "idle" | "checking" | "ready" | "blocked" | "unknown";
interface PreflightIssue { code: string; message: string }
interface PreflightState {
  status: PreflightStatus;
  issues: PreflightIssue[];
  museumName?: string;
  /** When status is "unknown", explains why verification couldn't complete */
  unknownReason?: string;
  /** User chose "force try anyway" — overrides unknown to allow start */
  forceTry?: boolean;
}

// ── Step indicator ───────────────────────────────────────────────────────────
function StepIndicator({ currentStep, onStepTap }: { currentStep: Step; onStepTap?: (step: Step) => void }) {
  const steps = [
    { num: 1 as Step, label: "Museum" },
    { num: 2 as Step, label: "Style" },
    { num: 3 as Step, label: "Go" },
  ];
  return (
    <div className="flex items-center justify-center gap-1 mb-8 px-2">
      {steps.map((step, idx) => {
        const isCompleted = currentStep > step.num;
        const canTap = isCompleted && onStepTap;
        return (
          <div key={step.num} className="flex items-center shrink-0">
            <button
              type="button"
              disabled={!canTap}
              onClick={() => canTap && onStepTap(step.num)}
              className={`flex items-center justify-center w-8 h-8 rounded-full text-xs font-semibold transition-colors ${
                currentStep >= step.num
                  ? "bg-[var(--terracotta)] text-white"
                  : "bg-muted text-muted-foreground"
              } ${canTap ? "cursor-pointer hover:ring-2 hover:ring-[var(--terracotta)]/40 active:scale-95" : ""}`}
              aria-label={isCompleted ? `Go back to ${step.label}` : undefined}
            >
              {isCompleted ? <Check className="w-4 h-4" /> : step.num}
            </button>
            <span
              className={`ml-1.5 text-xs ${
                currentStep >= step.num
                  ? "text-foreground font-medium"
                  : "text-muted-foreground"
              } ${canTap ? "cursor-pointer" : ""}`}
              onClick={() => canTap && onStepTap(step.num)}
            >
              {step.label}
            </span>
            {idx < steps.length - 1 && (
              <div
                className={`w-6 h-0.5 mx-2 transition-colors ${
                  currentStep > step.num ? "bg-[var(--terracotta)]" : "bg-muted"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Guide voice helpers ──────────────────────────────────────────────────────

/**
 * BROWSER TTS IS FORBIDDEN.
 *
 * Browser TTS is FORBIDDEN — all voice output uses the neural TTS pipeline.
 * The start page uses visual-only feedback during tour building; neural TTS
 * kicks in once the visitor arrives at /visit.
 */

// ── Docent-style voice copy ──────────────────────────────────────────────────
// Style rules:
//   - Write as a museum professional, not an app.  No "let me put something
//     together" — a docent says "I know just where to start."
//   - Vary sentence length. Mix short punchy lines with longer warm ones.
//   - Never repeat a structural pattern across personas (no "X, let me Y").
//   - Spanish: Use tú (informal) for warm/storyteller/enthusiastic, usted for
//     professional.  Hebrew: present-tense, direct, warm.
// ─────────────────────────────────────────────────────────────────────────────

const LAUNCH_GREETINGS: Record<string, Record<string, string>> = {
  warm: langRecord({
    en: "I know just where to start. Give me a moment.",
    es: "Sé justo por dónde empezar. Dame un momento.",
    he: "אני יודע בדיוק מאיפה להתחיל. רגע אחד.",
  }),
  professional: langRecord({
    en: "I\u2019m putting together a route based on what\u2019s on view today.",
    es: "Estoy preparando una ruta según lo que está en exhibición hoy.",
    he: "אני מרכיב מסלול לפי מה שמוצג היום.",
  }),
  storyteller: langRecord({
    en: "There\u2019s a story here I\u2019ve been wanting to tell. One moment.",
    es: "Hay una historia aquí que quiero contarte. Un momento.",
    he: "יש כאן סיפור שחיכיתי לספר. רגע אחד.",
  }),
  enthusiastic: langRecord({
    en: "Oh, you picked a good day. Hang on — this is going to be fun.",
    es: "Elegiste un buen día. Espera — esto va a ser divertido.",
    he: "בחרת יום טוב. חכה — זה הולך להיות כיף.",
  }),
};

type LaunchConfirmation = (title: string) => string;

const LAUNCH_CONFIRMATIONS: Record<string, Record<string, LaunchConfirmation>> = {
  warm: langRecord<LaunchConfirmation>({
    en: (t) => `We\u2019re all set. First stop: ${t}.`,
    es: (t) => `Todo listo. Primera parada: ${t}.`,
    he: (t) => `מוכנים. תחנה ראשונה: ${t}.`,
  }),
  professional: langRecord<LaunchConfirmation>({
    en: (t) => `Your route is ready. We begin at ${t}.`,
    es: (t) => `Su ruta está lista. Comenzamos en ${t}.`,
    he: (t) => `המסלול מוכן. מתחילים ב${t}.`,
  }),
  storyteller: langRecord<LaunchConfirmation>({
    en: (t) => `The story starts at ${t}. Follow me.`,
    es: (t) => `La historia comienza en ${t}. Sígueme.`,
    he: (t) => `הסיפור מתחיל ב${t}. בוא אחריי.`,
  }),
  enthusiastic: langRecord<LaunchConfirmation>({
    en: (t) => `Ready! First up — ${t}. Let\u2019s go.`,
    es: (t) => `\u00a1Listo! Primero — ${t}. \u00a1Vamos!`,
    he: (t) => `מוכן! ראשון — ${t}. יאללה.`,
  }),
};

const THINKING_PHRASES: Record<string, string[]> = {
  warm: [
    "Checking what\u2019s open right now…",
    "Picking a route that flows well…",
    "Almost there…",
    "Just narrowing it down for you…",
  ],
  professional: [
    "Cross-referencing the galleries…",
    "Selecting the strongest pieces for you…",
    "Confirming availability…",
    "Finalizing your route…",
  ],
  storyteller: [
    "Looking for the thread that ties it together…",
    "Found a few gems — just choosing the order…",
    "Deciding where the story peaks…",
    "Almost got it…",
  ],
  enthusiastic: [
    "There\u2019s so much good stuff here…",
    "Okay, I think I\u2019ve got the perfect route…",
    "Just a few more seconds…",
    "You\u2019re going to love this…",
  ],
};

// ── Tour launch overlay ──────────────────────────────────────────────────────

interface TourLaunchOverlayProps {
  buildState: BuildState;
  guideCharacter: GuideCharacter;
  language: string;
  museumName: string;
  onNavigate: () => void;
  onDismissError: () => void;
  /** Called when the user cancels the tour build */
  onCancel?: () => void;
  /** Clear the rate-limit countdown — must be called from the parent where setBuildState is in scope */
  onRateLimitExpired: () => void;
}

function TourLaunchOverlay({
  buildState,
  guideCharacter,
  language,
  museumName,
  onNavigate,
  onDismissError,
  onCancel: _onCancel,
  onRateLimitExpired,
}: TourLaunchOverlayProps) {
  type Phase = "greeting" | "building" | "reveal" | "error";
  const [phase, setPhase] = useState<Phase>("greeting");
  const [thinkingIdx, setThinkingIdx] = useState(0);
  const hasSpokenGreeting = useRef(false);
  const hasSpokenConfirmation = useRef(false);
  const onNavigateRef = useRef(onNavigate);
  onNavigateRef.current = onNavigate;

  // Offline detection — for calming WiFi error copy in the overlay
  const { isOffline, isDegraded } = useOffline();

  const charInfo = GUIDE_CHARACTERS[guideCharacter];
  const greetingText =
    LAUNCH_GREETINGS[guideCharacter]?.[language] || LAUNCH_GREETINGS.warm.en;
  const thinkingPhrases =
    THINKING_PHRASES[guideCharacter] || THINKING_PHRASES.warm;

  // Browser TTS cleanup removed — FORBIDDEN.
  // Neural audio cleanup happens via the TTS pipeline.
  useEffect(() => {
    return () => {
      // no-op: browser speechSynthesis never started
    };
  }, []);

  // Phase 1 — show greeting visually (browser TTS is forbidden; neural TTS
  // isn't available on the start page since the tour isn't active yet)
  useEffect(() => {
    hasSpokenGreeting.current = true;
    const timer = setTimeout(() => {
      setPhase((p) => (p === "greeting" ? "building" : p));
    }, 1400);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cycle thinking phrases during "building" phase
  useEffect(() => {
    if (phase !== "building") return;
    const interval = setInterval(() => {
      setThinkingIdx((i) => (i + 1) % thinkingPhrases.length);
    }, 2500);
    return () => clearInterval(interval);
  }, [phase, thinkingPhrases.length]);

  // Transition to "reveal" when visitPlan arrives
  useEffect(() => {
    if (
      buildState.visitPlan &&
      phase !== "reveal" &&
      phase !== "error"
    ) {
      setPhase("reveal");

      if (!hasSpokenConfirmation.current) {
        hasSpokenConfirmation.current = true;
        // Confirmation is visual-only on the start page. The neural TTS
        // pipeline kicks in once the visitor arrives at /visit with autoplay.
      }
    }
  }, [buildState.visitPlan, phase, guideCharacter, language]);

  // Auto-navigate 3 s after reveal
  useEffect(() => {
    if (phase !== "reveal") return;
    const timer = setTimeout(() => onNavigateRef.current(), 3000);
    return () => clearTimeout(timer);
  }, [phase]);

  // Error
  useEffect(() => {
    if (buildState.step === "error" && phase !== "error") {
      setPhase("error");
      // Browser speechSynthesis cancel removed — FORBIDDEN (never started).
    }
  }, [buildState.step, phase]);

  // Localized overlay error copy
  const OVERLAY_ERR = {
    en: {
      offlineTitle: "You\u2019re offline right now",
      slowTitle: "Connection is a bit slow",
      offlineBody: "Museum WiFi can be spotty \u2014 this is completely normal. Building a tour needs a connection, but your spot is saved.",
      offlineRecovery: "When you reconnect, just tap \u201cTry again\u201d and we\u2019ll pick up right where you left off.",
      genericTitle: "Tour could not be created",
      failedAt: "Failed at:",
      retry: "Try again",
      notYourFault: "This isn\u2019t anything you did wrong \u2014 it\u2019s a temporary issue on our side.",
    },
    es: {
      offlineTitle: "Est\u00e1s sin conexi\u00f3n",
      slowTitle: "La conexi\u00f3n es lenta",
      offlineBody: "El WiFi del museo puede ser inestable \u2014 es completamente normal. Para crear el tour necesitamos conexi\u00f3n, pero tu lugar est\u00e1 guardado.",
      offlineRecovery: "Cuando te reconectes, toca \u201cIntentar de nuevo\u201d y seguimos desde donde quedamos.",
      genericTitle: "No se pudo crear el tour",
      failedAt: "Fall\u00f3 en:",
      retry: "Intentar de nuevo",
      notYourFault: "Esto no es culpa tuya \u2014 es un problema temporal de nuestro lado.",
    },
    he: {
      offlineTitle: "\u05d0\u05ea\u05d4 \u05dc\u05d0 \u05de\u05d7\u05d5\u05d1\u05e8 \u05db\u05e8\u05d2\u05e2",
      slowTitle: "\u05d4\u05d7\u05d9\u05d1\u05d5\u05e8 \u05e7\u05e6\u05ea \u05d0\u05d9\u05d8\u05d9",
      offlineBody: "WiFi \u05d1\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05e0\u05d9\u05dd \u05d9\u05db\u05d5\u05dc \u05dc\u05d4\u05d9\u05d5\u05ea \u05dc\u05d0 \u05d9\u05e6\u05d9\u05d1 \u2014 \u05d6\u05d4 \u05dc\u05d2\u05de\u05e8\u05d9 \u05e0\u05d5\u05e8\u05de\u05dc\u05d9. \u05d9\u05e6\u05d9\u05e8\u05ea \u05de\u05e1\u05dc\u05d5\u05dc \u05d3\u05d5\u05e8\u05e9\u05ea \u05d7\u05d9\u05d1\u05d5\u05e8, \u05d0\u05d1\u05dc \u05d4\u05de\u05e7\u05d5\u05dd \u05e9\u05dc\u05da \u05e9\u05de\u05d5\u05e8.",
      offlineRecovery: "\u05db\u05e9\u05d4\u05d7\u05d9\u05d1\u05d5\u05e8 \u05d9\u05d7\u05d6\u05d5\u05e8, \u05dc\u05d7\u05e5 \u05e2\u05dc \u201c\u05e0\u05e1\u05d4 \u05e9\u05d5\u05d1\u201d \u05d5\u05e0\u05de\u05e9\u05d9\u05da \u05de\u05d0\u05d9\u05e4\u05d4 \u05e9\u05d4\u05e4\u05e1\u05e7\u05e0\u05d5.",
      genericTitle: "\u05dc\u05d0 \u05e0\u05d9\u05ea\u05df \u05dc\u05d9\u05e6\u05d5\u05e8 \u05d0\u05ea \u05d4\u05e1\u05d9\u05d5\u05e8",
      failedAt: ":\u05e0\u05db\u05e9\u05dc \u05d1",
      retry: "\u05e0\u05e1\u05d4 \u05e9\u05d5\u05d1",
      notYourFault: "\u05d6\u05d4 \u05dc\u05d0 \u05de\u05e9\u05d4\u05d5 \u05e9\u05e2\u05e9\u05d9\u05ea \u2014 \u05d6\u05d5 \u05ea\u05e7\u05dc\u05d4 \u05d6\u05de\u05e0\u05d9\u05ea \u05d0\u05e6\u05dc\u05e0\u05d5.",
    },
  } as const;
  const oErr = OVERLAY_ERR[(language in OVERLAY_ERR ? language : "en") as keyof typeof OVERLAY_ERR];

  const firstStop = buildState.visitPlan?.stops[0];
  const totalStops = buildState.visitPlan?.stops.length || 0;
  const totalMin = buildState.visitPlan?.estimatedDurationMin || 0;

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-background z-50 flex flex-col items-center justify-center p-6 overflow-hidden"
    >
      {phase === "error" ? (
        /* ── Error state ───────────────────────────────────────────── */
        buildState.rateLimitRetryAfterSec ? (
          /* ── Rate-limited: countdown banner + no-blame copy ────── */
          <div className="flex flex-col items-center justify-center px-6 max-w-md w-full">
            <RateLimitBanner
              active={true}
              context="tour-gen"
              retryAfterSec={buildState.rateLimitRetryAfterSec}
              serverMessage={buildState.message}
              onExpired={onRateLimitExpired}
            />
            <div className="mt-6">
              <Button
                variant="outline"
                onClick={onDismissError}
                className="min-h-[48px] px-8 text-base rounded-xl"
              >
                {oErr.retry}
              </Button>
            </div>
          </div>
        ) : (isOffline || isDegraded) ? (
          /* ── Offline / poor-WiFi error — calming, museum-aware ── */
          <>
            <div className="w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center mb-6">
              <WifiOff className="w-8 h-8 text-amber-600 dark:text-amber-400" />
            </div>
            <h2 className="font-serif text-2xl text-foreground mb-2 text-center">
              {isOffline ? oErr.offlineTitle : oErr.slowTitle}
            </h2>
            <p className="text-muted-foreground text-center max-w-xs leading-relaxed mb-2">
              {oErr.offlineBody}
            </p>
            <p className="text-xs text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-4 py-2 rounded-lg mb-6 text-center">
              {oErr.offlineRecovery}
            </p>
            <Button
              variant="outline"
              onClick={onDismissError}
              className="min-h-[48px] px-8 text-base rounded-xl"
            >
              {oErr.retry}
            </Button>
          </>
        ) : (
          /* ── Generic error — uses error contract for copy ──────── */
          <>
            <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mb-6">
              <AlertCircle className="w-7 h-7 text-destructive" />
            </div>
            {buildState.failedStep && (
              <p className="text-sm font-medium text-destructive mb-2 px-3 py-1 bg-destructive/10 rounded-full">
                {oErr.failedAt} {buildState.failedStep}
              </p>
            )}
            <h2 className="font-serif text-2xl text-foreground mb-2 text-center">
              {buildState.resolvedError?.userMessage || oErr.genericTitle}
            </h2>
            <p className="text-muted-foreground text-center max-w-xs leading-relaxed mb-2">
              {buildState.resolvedError?.nextAction || buildState.failedReason || buildState.message}
            </p>
            <p className="text-xs text-muted-foreground/80 text-center max-w-xs mb-6">
              {oErr.notYourFault}
            </p>
            <Button
              variant="outline"
              onClick={onDismissError}
              className="min-h-[48px] px-8 text-base rounded-xl"
            >
              {oErr.retry}
            </Button>
          </>
        )
      ) : phase === "reveal" ? (
        /* ── Reveal — first stop preview ───────────────────────────── */
        <>
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="text-center mb-8"
          >
            <span className="text-4xl mb-3 block">{charInfo.emoji}</span>
            <p className="font-serif text-xl text-foreground">
              {language === "es" ? "Tengo un tour para ti." : language === "he" ? "יש לי סיור בשבילך." : "I\u2019ve got a tour for you."}
            </p>
          </motion.div>

          {firstStop && (
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, type: "spring", damping: 20 }}
              className="w-full max-w-sm"
            >
              <div className="bg-card border border-border rounded-2xl p-5 shadow-lg">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-[var(--terracotta)] text-white flex items-center justify-center text-sm font-bold shrink-0">
                    1
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-lg text-foreground leading-tight">
                      {firstStop.title}
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {firstStop.sectionHint}
                    </p>
                    {firstStop.narrative?.emotionalHook && (
                      <p className="text-sm text-foreground/80 mt-2 italic line-clamp-2">
                        &ldquo;{firstStop.narrative.emotionalHook}&rdquo;
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-sm text-muted-foreground">
                  <span>{totalStops} stops · {totalMin} min</span>
                  <span className="truncate ml-2">{museumName}</span>
                </div>
              </div>
            </motion.div>
          )}

          {buildState.tourQuality && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
              className="mt-4 w-full max-w-sm"
            >
              <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${
                buildState.tourQuality.tier === "premium"
                  ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300"
                  : buildState.tourQuality.tier === "standard"
                  ? "bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300"
                  : buildState.tourQuality.tier === "basic"
                  ? "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300"
                  : "bg-orange-50 dark:bg-orange-950/30 text-orange-700 dark:text-orange-300"
              }`}>
                <span className="font-medium">{buildState.tourQuality.label}</span>
                <span className="text-xs opacity-75 ml-auto">
                  {buildState.tourQuality.tier === "premium" ? "Verified data" :
                   buildState.tourQuality.tier === "standard" ? "Mixed sources" :
                   buildState.tourQuality.tier === "basic" ? "General knowledge" :
                   "Quality labels applied"}
                </span>
              </div>
            </motion.div>
          )}

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            className="mt-6 flex items-center gap-2 text-sm text-muted-foreground"
          >
            <Loader2 className="w-4 h-4 animate-spin" />
            {language === "es" ? "Iniciando tu tour\u2026" : language === "he" ? "\u2026\u05de\u05ea\u05d7\u05d9\u05dc\u05d9\u05dd \u05d0\u05ea \u05d4\u05e1\u05d9\u05d5\u05e8" : "Starting your tour\u2026"}
          </motion.div>
        </>
      ) : (
        /* ── Greeting + Building phases ────────────────────────────── */
        <>
          <motion.div
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", damping: 15, stiffness: 200 }}
            className="mb-6"
          >
            <div className="w-24 h-24 rounded-full bg-[var(--terracotta)]/10 flex items-center justify-center">
              <span className="text-5xl">{charInfo.emoji}</span>
            </div>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3"
          >
            {charInfo.name[language as Language] || charInfo.name.en}
          </motion.p>

          <AnimatePresence mode="wait">
            {phase === "greeting" ? (
              <motion.p
                key="greeting"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="font-serif text-xl text-foreground text-center max-w-xs leading-relaxed"
              >
                {greetingText}
              </motion.p>
            ) : (
              <motion.p
                key={`thinking-${thinkingIdx}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="text-base text-muted-foreground text-center"
              >
                {thinkingPhrases[thinkingIdx]}
              </motion.p>
            )}
          </AnimatePresence>

          {/* Voice equalizer — the guide is "alive", not a dead spinner */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            className="mt-8 flex items-end gap-1"
          >
            {[0, 1, 2, 3, 4].map((i) => (
              <motion.div
                key={i}
                animate={{ height: [8, 20, 8] }}
                transition={{
                  duration: 0.8,
                  repeat: Infinity,
                  delay: i * 0.15,
                  ease: "easeInOut",
                }}
                className="w-1.5 bg-[var(--terracotta)]/60 rounded-full"
                style={{ height: 8 }}
              />
            ))}
          </motion.div>
        </>
      )}
    </motion.div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// LANGUAGE VOICE PREVIEW — 3-second sample when user selects a language
// ═══════════════════════════════════════════════════════════════════════════════

function LanguageVoicePreview({ language }: { language: Language }) {
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cacheRef = useRef<Map<string, string>>(new Map());

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setState("idle");
  }, []);

  useEffect(() => () => stop(), [stop]);

  const play = useCallback(async () => {
    if (state === "playing") { stop(); return; }

    const cached = cacheRef.current.get(language);
    if (cached) {
      const audio = new Audio(cached);
      audioRef.current = audio;
      audio.onended = () => setState("idle");
      audio.onerror = () => setState("idle");
      setState("playing");
      await audio.play().catch(() => setState("idle"));
      return;
    }

    setState("loading");
    try {
      const res = await fetch("/api/voice/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ character: "warm", language }),
      });
      const data = await res.json();
      if (!data.success || !data.audio) { setState("idle"); return; }

      const blob = new Blob(
        [Uint8Array.from(atob(data.audio), c => c.charCodeAt(0))],
        { type: `audio/${data.format || "mp3"}` },
      );
      const url = URL.createObjectURL(blob);
      cacheRef.current.set(language, url);

      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onended = () => setState("idle");
      audio.onerror = () => setState("idle");
      setState("playing");
      await audio.play().catch(() => setState("idle"));
    } catch {
      setState("idle");
    }
  }, [language, state, stop]);

  return (
    <motion.button
      type="button"
      onClick={play}
      className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium
                 bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300
                 hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors"
      whileTap={{ scale: 0.95 }}
    >
      {state === "loading" ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
      ) : state === "playing" ? (
        <Square className="w-3.5 h-3.5 fill-current" />
      ) : (
        <Volume2 className="w-3.5 h-3.5" />
      )}
      {state === "playing"
        ? `Playing ${LANGUAGE_NAMES[language]}...`
        : `Preview ${LANGUAGE_NAMES[language]} voice`}
    </motion.button>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ═══════════════════════════════════════════════════════════════════════════════

export default function StartPage() {
  const router = useRouter();
  const { t, language, setLanguage } = useI18n();

  // Onboarding gate — shown once, before anything else
  const { needsOnboarding, completeOnboarding, loading: onboardingLoading } = useOnboardingGate();

  // First-timer detection — used to signal tour preferences
  const [isFirstTimerVisitor] = useState(() =>
    typeof window !== "undefined" ? isFirstTimeVisitor() : false
  );

  // Session
  const { session: activeSession, hasActiveSession, loading: sessionLoading, abandonSession } = useSession();

  // Step state
  const [currentStep, setCurrentStep] = useState<Step>(1);

  // Warmup sync — fire-and-forget when a museum is selected.
  // /api/tour/generate is the single authority for freshness; this just
  // pre-populates the cache so generation is faster.
  const warmupFiredRef = useRef<string | null>(null);
  const fireWarmupSync = useCallback((museumId: string) => {
    if (warmupFiredRef.current === museumId) return;
    warmupFiredRef.current = museumId;
    fetch("/api/museum/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ museumId, warmup: true }),
    }).catch(() => {
      // Warmup failure is intentionally swallowed — generation handles its own refresh
    });
  }, []);

  // Step 1: Museum
  const [museumInput, setMuseumInput] = useState("");
  const [selectedMuseum, setSelectedMuseum] = useState<Museum | null>(null);
  const [museumSuggestions, setMuseumSuggestions] = useState<Museum[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [museumListError, setMuseumListError] = useState<string | null>(null);
  const [showMuseumRequest, setShowMuseumRequest] = useState(false);

  // Step 2: Preferences
  const [duration, setDuration] = useState<TourDuration>(60);
  const [vibe, setVibe] = useState<TourVibe>("highlights");
  const [focus, setFocus] = useState<TourFocus>("none");
  const [guideCharacter, setGuideCharacter] = useState<GuideCharacter>("warm");
  const [socialMode, setSocialMode] = useState<SocialMode>("solo");
  const [contentPrefs, setContentPrefs] = useState<ContentPreferences>(DEFAULT_CONTENT_PREFERENCES);
  const [familyOptions, setFamilyOptions] = useState<FamilyOptions>(DEFAULT_FAMILY_OPTIONS);
  const [accessibilityProfile, setAccessibilityProfile] = useState<AccessibilityProfile>(DEFAULT_ACCESSIBILITY);

  // Derive audienceType from socialMode so the content generator
  // adapts narration structure, references, and tone.
  //   solo    → casual    (default conversational)
  //   date    → casual    (light tone via socialMode adjustments)
  //   kids    → family    (shorter, playful, interactive)
  //   friends → casual    (debate prompts via socialMode adjustments)
  //   scholarly → expert  (citations, provenance, careful language)
  const SOCIAL_TO_AUDIENCE: Partial<Record<SocialMode, "casual" | "family" | "expert" | "group" | "student">> = {
    solo: "casual",
    date: "casual",
    kids: "family",
    friends: "casual",
    scholarly: "expert",
    field_trip: "student",
  };
  const audienceConfig = { type: SOCIAL_TO_AUDIENCE[socialMode] || "casual" };
  const firstTimerConfig = DEFAULT_FIRST_TIMER_CONFIG;

  // Step 3: Building + launch
  const [buildState, setBuildState] = useState<BuildState>({ step: "idle", message: "" });
  const sessionIdRef = useRef<string | null>(null);
  const buildAbortRef = useRef<AbortController | null>(null);

  // Resilient fetch — exponential backoff, circuit breaker, dedup, adaptive timeout
  const {
    fetchJSON: resilientFetch,
    isRetrying,
    retryAttempt,
    maxRetries: retryMaxRetries,
    circuitOpen,
  } = useResilientFetch(3);

  // Banner / dialog
  const [sessionBannerDismissed, setSessionBannerDismissed] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);

  // Visitor memory (used by PreferencesDialog through context)
  useVisitorMemory();

  // Return-visitor intelligence — detects returning visitors and offers modes
  const {
    isReturning,
    welcome: returnWelcome,
    selectedMode: returnMode,
    setSelectedMode: setReturnMode,
    digest: returnDigest,
    visitCount: returnVisitCount,
  } = useReturnVisitor(selectedMuseum?.id || null, language as Language);

  const [returnBannerDismissed, setReturnBannerDismissed] = useState(false);

  // Exhibition mode — for temporary/special exhibition tours
  const [selectedExhibitionId, setSelectedExhibitionId] = useState<string | undefined>();
  const [exhibitionMode, setExhibitionMode] = useState<ExhibitionTourMode | undefined>();

  // Closing time awareness
  const [closingTimeInfo, setClosingTimeInfo] = useState<ClosingTimeInfo | null>(null);
  useEffect(() => {
    if (!selectedMuseum?.id) { setClosingTimeInfo(null); return; }
    const info = getClosingTimeInfo(selectedMuseum.id);
    setClosingTimeInfo(info);
    // Auto-adjust duration when time is very limited
    if (info.suggestExpressMode && info.minutesUntilClose <= 30 && duration > 30) {
      setDuration(30 as TourDuration);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMuseum?.id]);

  // After-dark / special event detection
  const [afterDarkSession, setAfterDarkSession] = useState<AfterDarkSession | null>(null);
  const [showAfterDarkBanner, setShowAfterDarkBanner] = useState(true);
  const [showEventCard, setShowEventCard] = useState(false);
  useEffect(() => {
    if (!selectedMuseum?.id) { setAfterDarkSession(null); return; }
    const session = createAfterDarkSession(selectedMuseum.id);
    setAfterDarkSession(session);
    if (session.active) setShowAfterDarkBanner(true);
  }, [selectedMuseum?.id]);

  const handleSelectExhibition = useCallback((exhId: string, mode: ExhibitionTourMode) => {
    setSelectedExhibitionId(exhId);
    setExhibitionMode(mode);
  }, []);

  // Reset exhibition selection when museum changes
  useEffect(() => {
    setSelectedExhibitionId(undefined);
    setExhibitionMode(undefined);
  }, [selectedMuseum?.id]);

  // ── Preflight validation ────────────────────────────────────────────────
  const [preflight, setPreflight] = useState<PreflightState>({ status: "idle", issues: [] });

  const clientIssues: PreflightIssue[] = [];
  if (!selectedMuseum) {
    clientIssues.push({ code: "MISSING_MUSEUM", message: "Select a museum to continue." });
  }

  const runPreflight = useCallback(async (museum: Museum, dur: TourDuration, v: TourVibe) => {
    setPreflight({ status: "checking", issues: [] });
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
      const res = await fetch("/api/tour/preflight", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ museumId: museum.id, preferences: { duration: dur, vibe: v } }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        const statusText = `HTTP ${res.status}`;
        if (res.status >= 400 && res.status < 500) {
          const body = await res.json().catch(() => ({})) as { issues?: PreflightIssue[] };
          setPreflight({
            status: "blocked",
            issues: body.issues || [{ code: "SERVER_REJECTED", message: statusText }],
            museumName: museum.name,
          });
        } else {
          setPreflight({
            status: "unknown",
            issues: [],
            museumName: museum.name,
            unknownReason: `Server returned ${statusText}. This is usually temporary.`,
          });
        }
        return;
      }

      const data = await res.json() as { ready: boolean; issues?: PreflightIssue[]; museumName?: string };
      setPreflight({
        status: data.ready ? "ready" : "blocked",
        issues: data.issues || [],
        museumName: data.museumName,
      });
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === "AbortError";
      const isOffline = typeof navigator !== "undefined" && !navigator.onLine;
      const reason = isTimeout
        ? "Verification timed out. Museum WiFi may be slow."
        : isOffline
        ? "You appear to be offline. Verification needs a connection."
        : "Could not reach the server to verify museum data.";

      setPreflight({
        status: "unknown",
        issues: [],
        museumName: museum.name,
        unknownReason: reason,
      });
    }
  }, []);

  useEffect(() => {
    if (!selectedMuseum) {
      setPreflight({ status: "idle", issues: [] });
      return;
    }
    let cancelled = false;
    (async () => {
      await runPreflight(selectedMuseum, duration, vibe);
      if (cancelled) setPreflight({ status: "idle", issues: [] });
    })();
    return () => { cancelled = true; };
  }, [selectedMuseum?.id, duration, vibe, runPreflight]);

  const allIssues = [...clientIssues, ...(preflight.status === "blocked" ? preflight.issues : [])];
  const preflightReady = (preflight.status === "ready" || preflight.forceTry === true) && clientIssues.length === 0;

  const handleForceTry = useCallback(() => {
    setPreflight((prev) => ({ ...prev, forceTry: true }));
  }, []);

  // ── Museum search ───────────────────────────────────────────────────────
  const [museumSearchError, setMuseumSearchError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchSuggestions() {
      if (museumInput.length < 2) { setMuseumSuggestions([]); setShowSuggestions(false); setMuseumSearchError(null); return; }
      const errCopy = NET_ERR[(language in NET_ERR ? language : "en") as NetErrLang];
      try {
        const { data } = await resilientFetch<{ success: boolean; museums?: Museum[] }>(
          "/api/museum/resolve",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ query: museumInput }),
            circuitKey: "musestream:resolve",
          },
        );
        if (data.success && data.museums) {
          setMuseumSuggestions(data.museums);
          setShowSuggestions(true);
          setMuseumSearchError(null);
        } else {
          setMuseumSuggestions([]);
          setShowSuggestions(false);
        }
      } catch {
        setMuseumSuggestions([]);
        setShowSuggestions(false);
        setMuseumSearchError(errCopy.museumSearch);
      }
    }
    const debounce = setTimeout(fetchSuggestions, 300);
    return () => clearTimeout(debounce);
  }, [museumInput, language]);

  const fetchMuseumList = useCallback(async () => {
    const errCopy = NET_ERR[(language in NET_ERR ? language : "en") as NetErrLang];
    try {
      const { data } = await resilientFetch<{ success: boolean; museums?: Museum[] }>(
        "/api/museum/resolve",
        { method: "GET", circuitKey: "musestream:resolve" },
      );
      if (data.success && data.museums) {
        setMuseumSuggestions(data.museums);
        setMuseumListError(null);
      } else {
        setMuseumListError(errCopy.museumList);
      }
    } catch {
      const isOff = typeof navigator !== "undefined" && !navigator.onLine;
      setMuseumListError(
        `${errCopy.museumList} ${isOff ? errCopy.offlineHint : errCopy.serverHint}`,
      );
    }
  }, [language]);

  useEffect(() => {
    fetchMuseumList();
  }, [fetchMuseumList]);

  // ── Handlers ────────────────────────────────────────────────────────────
  const selectMuseum = (museum: Museum) => {
    setSelectedMuseum(museum);
    setMuseumInput(`${museum.name}, ${museum.city}`);
    setShowSuggestions(false);
    setCurrentStep(2);
    // Fire optional warmup — never blocks generation
    fireWarmupSync(museum.id);
  };

  // ── Museum coordinates for geolocation matching ──────────────────────────
  const MUSEUM_COORDS: { id: string; name: string; city: string; lat: number; lng: number }[] = [
    // USA
    { id: "met",              name: "The Metropolitan Museum of Art",       city: "New York",        lat: 40.7794,  lng: -73.9632 },
    { id: "aic",              name: "Art Institute of Chicago",             city: "Chicago",         lat: 41.8796,  lng: -87.6237 },
    { id: "smithsonian",      name: "Smithsonian American Art Museum",      city: "Washington D.C.", lat: 38.8983,  lng: -77.0228 },
    { id: "moma",             name: "Museum of Modern Art (MoMA)",          city: "New York",        lat: 40.7614,  lng: -73.9776 },
    { id: "guggenheim-nyc",   name: "Solomon R. Guggenheim Museum",         city: "New York",        lat: 40.7830,  lng: -73.9590 },
    { id: "nga",              name: "National Gallery of Art",              city: "Washington D.C.", lat: 38.8913,  lng: -77.0200 },
    { id: "lacma",            name: "LACMA",                                city: "Los Angeles",     lat: 34.0639,  lng: -118.3592 },
    { id: "getty",            name: "The Getty Center",                     city: "Los Angeles",     lat: 34.0780,  lng: -118.4741 },
    { id: "mfa-boston",       name: "Museum of Fine Arts, Boston",          city: "Boston",          lat: 42.3394,  lng: -71.0940 },
    { id: "sfmoma",           name: "SFMOMA",                               city: "San Francisco",   lat: 37.7857,  lng: -122.4011 },
    { id: "pma",              name: "Philadelphia Museum of Art",           city: "Philadelphia",    lat: 39.9656,  lng: -75.1810 },
    { id: "whitney",          name: "Whitney Museum of American Art",       city: "New York",        lat: 40.7396,  lng: -74.0089 },
    { id: "amnh",             name: "American Museum of Natural History",   city: "New York",        lat: 40.7813,  lng: -73.9740 },
    { id: "broad",            name: "The Broad",                            city: "Los Angeles",     lat: 34.0545,  lng: -118.2508 },
    { id: "cleveland-museum", name: "Cleveland Museum of Art",              city: "Cleveland",       lat: 41.5090,  lng: -81.6120 },
    { id: "dia",              name: "Detroit Institute of Arts",            city: "Detroit",         lat: 42.3594,  lng: -83.0645 },
    { id: "mfah",             name: "Museum of Fine Arts, Houston",         city: "Houston",         lat: 29.7256,  lng: -95.3906 },
    // France
    { id: "louvre",           name: "Musée du Louvre",                      city: "Paris",           lat: 48.8606,  lng:   2.3376 },
    { id: "orsay",            name: "Musée d'Orsay",                       city: "Paris",           lat: 48.8600,  lng:   2.3266 },
    { id: "pompidou",         name: "Centre Pompidou",                     city: "Paris",           lat: 48.8607,  lng:   2.3524 },
    { id: "orangerie",        name: "Musée de l'Orangerie",                city: "Paris",           lat: 48.8638,  lng:   2.3225 },
    { id: "rodin",            name: "Musée Rodin",                         city: "Paris",           lat: 48.8553,  lng:   2.3160 },
    // UK
    { id: "british-museum",       name: "British Museum",                  city: "London",          lat: 51.5194,  lng:  -0.1270 },
    { id: "national-gallery",     name: "National Gallery",                city: "London",          lat: 51.5089,  lng:  -0.1283 },
    { id: "tate-modern",          name: "Tate Modern",                     city: "London",          lat: 51.5076,  lng:  -0.0994 },
    { id: "v-and-a",              name: "Victoria and Albert Museum",       city: "London",          lat: 51.4966,  lng:  -0.1722 },
    { id: "natural-history-london", name: "Natural History Museum",         city: "London",          lat: 51.4967,  lng:  -0.1764 },
    // Netherlands
    { id: "rijks",            name: "Rijksmuseum",                         city: "Amsterdam",       lat: 52.3600,  lng:   4.8852 },
    { id: "van-gogh",         name: "Van Gogh Museum",                     city: "Amsterdam",       lat: 52.3584,  lng:   4.8811 },
    { id: "mauritshuis",      name: "Mauritshuis",                         city: "The Hague",       lat: 52.0804,  lng:   4.3142 },
    // Italy
    { id: "uffizi",           name: "Galleria degli Uffizi",               city: "Florence",        lat: 43.7687,  lng:  11.2558 },
    { id: "vatican-museums",  name: "Vatican Museums",                     city: "Vatican City",    lat: 41.9065,  lng:  12.4536 },
    { id: "borghese",         name: "Galleria Borghese",                   city: "Rome",            lat: 41.9142,  lng:  12.4922 },
    { id: "accademia-florence", name: "Galleria dell'Accademia",           city: "Florence",        lat: 43.7769,  lng:  11.2588 },
    // Spain
    { id: "prado",            name: "Museo del Prado",                    city: "Madrid",          lat: 40.4138,  lng:  -3.6921 },
    { id: "reina-sofia",      name: "Museo Reina Sofía",                  city: "Madrid",          lat: 40.4084,  lng:  -3.6943 },
    { id: "guggenheim-bilbao", name: "Guggenheim Museum Bilbao",          city: "Bilbao",          lat: 43.2687,  lng:  -2.9340 },
    { id: "picasso-barcelona", name: "Museu Picasso",                     city: "Barcelona",       lat: 41.3852,  lng:   2.1808 },
    // Germany
    { id: "pergamon",         name: "Pergamon Museum",                    city: "Berlin",          lat: 52.5213,  lng:  13.3969 },
    { id: "neues-museum",     name: "Neues Museum",                       city: "Berlin",          lat: 52.5209,  lng:  13.3981 },
    { id: "alte-pinakothek",  name: "Alte Pinakothek",                    city: "Munich",          lat: 48.1483,  lng:  11.5700 },
    // Austria
    { id: "kunsthistorisches", name: "Kunsthistorisches Museum",          city: "Vienna",          lat: 48.2039,  lng:  16.3616 },
    { id: "belvedere",        name: "Belvedere Museum",                   city: "Vienna",          lat: 48.1915,  lng:  16.3808 },
    // Russia
    { id: "hermitage",        name: "State Hermitage Museum",             city: "Saint Petersburg", lat: 59.9398, lng:  30.3146 },
    { id: "tretyakov",        name: "Tretyakov Gallery",                  city: "Moscow",          lat: 55.7415,  lng:  37.6208 },
    // Asia
    { id: "national-museum-tokyo", name: "Tokyo National Museum",         city: "Tokyo",           lat: 35.7189,  lng: 139.7766 },
    { id: "national-palace-taipei", name: "National Palace Museum",       city: "Taipei",          lat: 25.1024,  lng: 121.5485 },
    { id: "forbidden-city",   name: "Palace Museum (Forbidden City)",     city: "Beijing",         lat: 39.9163,  lng: 116.3972 },
    // Middle East
    { id: "louvre-abu-dhabi",  name: "Louvre Abu Dhabi",                   city: "Abu Dhabi",       lat: 24.5338,  lng:  54.3983 },
    { id: "israel-museum",    name: "Israel Museum",                      city: "Jerusalem",       lat: 31.7741,  lng:  35.2041 },
    { id: "museum-islamic-art", name: "Museum of Islamic Art",            city: "Doha",            lat: 25.2959,  lng:  51.5394 },
    // Scandinavia
    { id: "munch",            name: "Munch Museum",                       city: "Oslo",            lat: 59.9065,  lng:  10.7541 },
    { id: "louisiana",        name: "Louisiana Museum of Modern Art",     city: "Humlebæk",        lat: 55.9714,  lng:  12.5420 },
    // Mexico
    { id: "museo-nacional-antropologia", name: "Museo Nacional de Antropología", city: "Mexico City", lat: 19.4260, lng: -99.1861 },
    { id: "museo-frida-kahlo", name: "Museo Frida Kahlo (Casa Azul)",    city: "Mexico City",     lat: 19.3554,  lng: -99.1626 },
    // Australia
    { id: "ngv",              name: "National Gallery of Victoria",       city: "Melbourne",       lat: -37.8226, lng: 144.9689 },
    { id: "mona",             name: "Museum of Old and New Art (MONA)",   city: "Hobart",          lat: -42.8490, lng: 147.2890 },
    // South America
    { id: "masp",             name: "MASP",                               city: "São Paulo",       lat: -23.5614, lng: -46.6559 },
    // Canada
    { id: "ago",              name: "Art Gallery of Ontario",             city: "Toronto",         lat: 43.6536,  lng: -79.3925 },
    { id: "rom",              name: "Royal Ontario Museum",               city: "Toronto",         lat: 43.6677,  lng: -79.3948 },
    // Belgium
    { id: "magritte",         name: "Magritte Museum",                    city: "Brussels",        lat: 50.8424,  lng:   4.3597 },
    // Switzerland
    { id: "kunsthaus-zurich",  name: "Kunsthaus Zürich",                  city: "Zurich",          lat: 47.3702,  lng:   8.5487 },
    { id: "fondation-beyeler", name: "Fondation Beyeler",                 city: "Basel",           lat: 47.5908,  lng:   7.6561 },
    // Africa
    { id: "zeitz-mocaa",       name: "Zeitz MOCAA",                       city: "Cape Town",       lat: -33.9084, lng:  18.4178 },
    { id: "grand-egyptian-museum", name: "Grand Egyptian Museum",         city: "Giza",            lat: 29.9948,  lng:  31.1166 },
  ];

  /** Haversine distance in km between two lat/lng points */
  function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371; // Earth radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  const [locationMessage, setLocationMessage] = useState<string | null>(null);

  const handleUseLocation = useCallback(async () => {
    setLoadingLocation(true);
    setLocationMessage(null);

    if (!("geolocation" in navigator)) {
      setLocationMessage("Location access is not available in this browser. You can select a museum manually.");
      setLoadingLocation(false);
      return;
    }

    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          timeout: 8000,
          enableHighAccuracy: false,
        });
      });

      const { latitude, longitude } = position.coords;

      // Find nearest museum within 5 km
      let nearest: (typeof MUSEUM_COORDS)[0] | null = null;
      let nearestDist = Infinity;

      for (const m of MUSEUM_COORDS) {
        const dist = haversineKm(latitude, longitude, m.lat, m.lng);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearest = m;
        }
      }

      if (nearest && nearestDist <= 5) {
        selectMuseum({ id: nearest.id, name: nearest.name, city: nearest.city });
      } else {
        setLocationMessage("No supported museum nearby. Pick one from the list above.");
      }
    } catch (err) {
      const geoError = err as GeolocationPositionError;
      if (geoError?.code === 1) {
        // PERMISSION_DENIED
        setLocationMessage("Location access was denied. You can select a museum manually.");
      } else {
        setLocationMessage("Could not determine your location. You can select a museum manually.");
      }
    } finally {
      setLoadingLocation(false);
    }
  }, []);

  const handleResumeTour = useCallback(() => {
    if (!activeSession) return;
    sessionStorage.setItem("visitPlan", JSON.stringify(activeSession.visitPlan));
    sessionStorage.setItem("sessionId", activeSession.id);
    router.push(`/visit?museum=${activeSession.visitPlan.museumId}`);
  }, [activeSession, router]);

  const handleStartNewTour = useCallback(async () => {
    if (activeSession) await abandonSession();
    setSessionBannerDismissed(true);
  }, [activeSession, abandonSession]);

  const failBuild = (failure: PipelineFailure | null, fallbackMessage: string, fe?: FailureEvent | null) => {
    const resolved = fe
      ? resolveFailure(fe.failureCode, language as Language)
      : undefined;
    setBuildState({
      step: "error", message: fallbackMessage,
      failedStep: failure?.stepLabel,
      failedReason: resolved?.userMessage || failure?.reason || fallbackMessage,
      failureEvent: fe || undefined,
      resolvedError: resolved,
    });
  };

  /** Called by the TourLaunchOverlay after the reveal animation finishes. */
  const handleLaunchNavigate = useCallback(() => {
    if (!selectedMuseum || !buildState.visitPlan) return;
    sessionStorage.setItem("visitPlan", JSON.stringify(buildState.visitPlan));
    if (sessionIdRef.current) sessionStorage.setItem("sessionId", sessionIdRef.current);
    sessionStorage.setItem("guideCharacter", guideCharacter);
    sessionStorage.setItem("socialMode", socialMode);
    sessionStorage.setItem("audienceType", audienceConfig.type);
    saveContentPreferences(contentPrefs);
    if (socialMode === "kids") saveFamilyOptions(familyOptions);
    saveAccessibilityProfile(accessibilityProfile);
    sessionStorage.setItem("scholarlyMode", socialMode === "scholarly" ? "true" : "false");
    router.push(`/visit?museum=${selectedMuseum.id}&autoplay=true`);
  }, [selectedMuseum, buildState.visitPlan, guideCharacter, socialMode, audienceConfig.type, contentPrefs, familyOptions, accessibilityProfile, router]);

  const handleCancelBuild = useCallback(() => {
    buildAbortRef.current?.abort();
    buildAbortRef.current = null;
    setBuildState({ step: "idle", message: "" });
  }, []);

  const handleStartTour = async () => {
    if (!selectedMuseum || !preflightReady) return;

    // Create an AbortController so the user can cancel
    const ac = new AbortController();
    buildAbortRef.current = ac;

    try {
      // ONE SYNC SOURCE OF TRUTH: /api/tour/generate is the single authority
      // for freshness checks. The sync warmup already fired when the museum
      // was selected — we skip straight to generation.
      setBuildState({ step: "generating", message: "" });
      console.log("[Pipeline →] Generating tour (single authority)", { museum: selectedMuseum.id, duration, vibe, language });
      await new Promise((r) => setTimeout(r, 200)); // let overlay render
      if (ac.signal.aborted) return;

      const visitorId = getVisitorId();
      const generateRes = await fetch("/api/tour/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-visitor-id": visitorId, "x-language": language },
        signal: ac.signal,
        body: JSON.stringify({
          museumId: selectedMuseum.id,
          preferences: {
            duration, vibe, focus, language, socialMode, guideCharacter,
            audienceType: audienceConfig.type,
            isFirstTimer: isFirstTimerVisitor || firstTimerConfig.isFirstTime,
            avoidJargon: firstTimerConfig.avoidJargon || (socialMode === "kids" && familyOptions.ageRange === "4-6"),
            extraReassurance: firstTimerConfig.extraReassurance,
            kidsAgeRange: socialMode === "kids" ? familyOptions.ageRange : undefined,
            accessibleRouting: socialMode === "kids" ? familyOptions.accessibleRouting : undefined,
            avoidGraphicContent: socialMode === "kids" ? familyOptions.avoidGraphicContent : undefined,
            scholarlyMode: socialMode === "scholarly",
            accessibilityProfile: Object.values(accessibilityProfile).some(Boolean) ? accessibilityProfile : undefined,
          },
          ...(returnDigest ? { visitHistory: returnDigest, returnMode } : {}),
          ...(selectedExhibitionId && exhibitionMode ? { exhibitionId: selectedExhibitionId, exhibitionMode } : {}),
        }),
      });
      const generateData = await generateRes.json() as {
        success: boolean;
        visitPlan?: VisitPlan;
        sessionId?: string;
        error?: string;
        tourQuality?: { tier: string; label: string; description: string };
      };
      if (ac.signal.aborted) return;
      if (!generateData.success || !generateData.visitPlan) {
        const serverFe = extractFailureEvent(generateData as Record<string, unknown>);
        const clientFe = serverFe || buildClientFailure(FAILURE_CODES.CLIENT_GENERATE_FAILED, "tour_generate", generateData.error || "Tour generation did not produce a valid plan.");
        failBuild(extractPipelineFailure(generateData), generateData.error || "Tour generation did not produce a valid plan.", clientFe);
        return;
      }

      // Hand the plan to the overlay — it shows the first-stop reveal,
      // speaks confirmation, then calls handleLaunchNavigate.
      sessionIdRef.current = generateData.sessionId || null;
      setBuildState({
        step: "done",
        message: "",
        visitPlan: generateData.visitPlan,
        tourQuality: generateData.tourQuality,
      });
    } catch (err) {
      if (ac.signal.aborted) return; // User cancelled — don't show error
      const sfErr = err as SafeFetchError;
      if (sfErr.status === 429) {
        const fe = buildClientFailure(FAILURE_CODES.CLIENT_RATE_LIMITED, "tour_generate", sfErr.message, { retryAfterSec: sfErr.retryAfterSec });
        const resolved = resolveFailure(fe.failureCode, language as Language);
        setBuildState({
          step: "error",
          message: sfErr.message,
          failedReason: resolved.userMessage,
          rateLimitRetryAfterSec: sfErr.retryAfterSec || 30,
          failureEvent: fe,
          resolvedError: resolved,
        });
      } else {
        const isOff = typeof navigator !== "undefined" && !navigator.onLine;
        const code = isOff ? FAILURE_CODES.CLIENT_NETWORK_OFFLINE : FAILURE_CODES.CLIENT_GENERATE_FAILED;
        const fe = buildClientFailure(code, "tour_generate", err instanceof Error ? err.message : "");
        failBuild(null, err instanceof Error ? err.message : "", fe);
      }
    }
  };

  // ── Navigation gates ────────────────────────────────────────────────────
  const canProceedStep1 = !!selectedMuseum;
  const canProceedStep2 = preflightReady;

  // Guide character data for Q3
  const guideCharacters = getAllGuideCharacters();

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <main className={`min-h-dvh bg-background flex flex-col ${buildState.step !== "idle" ? "h-dvh overflow-hidden" : ""}`}>
      {/* ── Onboarding AI disclosure — shown once, gates everything ── */}
      <AnimatePresence>
        {!onboardingLoading && needsOnboarding && (
          <OnboardingDisclosure
            language={language as UILanguage}
            onComplete={completeOnboarding}
          />
        )}
      </AnimatePresence>

      {/* Tour launch overlay — voice-first, no dead spinners */}
      <AnimatePresence>
        {buildState.step !== "idle" && (
          <TourLaunchOverlay
            buildState={buildState}
            guideCharacter={guideCharacter}
            language={language}
            museumName={selectedMuseum?.name || ""}
            onNavigate={handleLaunchNavigate}
            onCancel={handleCancelBuild}
            onDismissError={() => setBuildState({ step: "idle", message: "" })}
            onRateLimitExpired={() => setBuildState((prev) => ({ ...prev, rateLimitRetryAfterSec: 0 }))}
          />
        )}
      </AnimatePresence>

      {/* ── Reconnecting indicator — shown during resilient fetch retries ── */}
      <div className="px-5 pt-1">
        <ReconnectingIndicator
          isVisible={isRetrying}
          attempt={retryAttempt}
          maxRetries={retryMaxRetries}
          circuitOpen={circuitOpen}
          language={language}
          position="inline"
        />
      </div>

      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="px-5 pt-10 pb-2 safe-area-top"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {currentStep > 1 && (
              <button
                type="button"
                onClick={() => setCurrentStep((currentStep - 1) as Step)}
                className="p-2 -ml-2 mr-1 min-w-[44px] min-h-[44px] flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors rounded-xl hover:bg-muted/60 active:scale-95"
                aria-label="Go back"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}
            <Sparkles className="w-5 h-5 text-[var(--terracotta)]" />
            <span className="text-sm font-medium text-muted-foreground tracking-wide uppercase">
              MuseStream
            </span>
            <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-[var(--terracotta)]/10 text-[var(--terracotta)] border border-[var(--terracotta)]/20">
              {t.start.betaBadge}
            </span>
          </div>
          <div className="flex items-center gap-0.5">
            <Button
              variant="ghost"
              onClick={() => router.push("/history")}
              className="min-h-[44px] min-w-[44px] p-2"
              aria-label="Tour history"
            >
              <History className="w-5 h-5" />
            </Button>
            <Button
              variant="ghost"
              onClick={() => setPreferencesOpen(true)}
              className="min-h-[44px] min-w-[44px] p-2"
              aria-label="Settings"
            >
              <Settings className="w-5 h-5" />
            </Button>
            <LanguageSelector size="sm" variant="dropdown" compact />
          </div>
        </div>
      </motion.header>

      {/* Resume tour banner */}
      <AnimatePresence>
        {hasActiveSession && !sessionBannerDismissed && !sessionLoading && activeSession && (
          <motion.div
            initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }} className="px-6 mb-4"
          >
            <Card className="bg-[var(--sage)]/10 border-[var(--sage)]/30">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 flex-1">
                    <div className="p-2 rounded-full bg-[var(--sage)]/20 shrink-0 mt-0.5">
                      <Play className="w-4 h-4 text-[var(--sage)]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-foreground text-sm">{t.start.resumeTour}</p>
                      <p className="text-xs text-muted-foreground truncate">{activeSession.visitPlan.museumName}</p>
                      <p className="text-xs text-muted-foreground">
                        {t.visit.stop} {activeSession.currentStopIndex + 1} {t.visit.of} {activeSession.visitPlan.stops.length}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setSessionBannerDismissed(true)}
                    className="text-muted-foreground hover:text-foreground p-2 min-w-[44px] min-h-[44px] flex items-center justify-center"
                    aria-label="Dismiss"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex gap-2 mt-3">
                  <Button onClick={handleResumeTour} className="flex-1 h-12 bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white text-base">
                    <Play className="w-5 h-5 mr-1" />{t.start.resumeTour}
                  </Button>
                  <Button onClick={handleStartNewTour} variant="outline" className="flex-1 h-12 text-base">
                    {t.start.startTour}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Step indicator */}
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.1 }} className="px-6">
        <StepIndicator currentStep={currentStep} onStepTap={(s) => setCurrentStep(s)} />
      </motion.div>

      {/* ═══ Step content ═══ */}
      <div className="flex-1 px-6 pb-52">
        <AnimatePresence mode="wait">
          {/* ──────────────── STEP 1: Select Museum ──────────────── */}
          {currentStep === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }} className="space-y-6"
            >
              <div className="text-center mb-4">
                <h2 className="font-serif text-2xl font-normal text-foreground mb-1">{t.start.title}</h2>
                <p className="text-sm text-muted-foreground">{t.start.subtitle}</p>
              </div>

              {/* ── Museum list fetch error — with retry ────────── */}
              {museumListError && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="px-4 py-3 bg-orange-50 dark:bg-orange-950/40 border border-orange-200/50 dark:border-orange-800/30 rounded-xl"
                >
                  <div className="flex flex-col items-center gap-2">
                    <p className="text-xs text-orange-700 dark:text-orange-400 text-center leading-relaxed flex items-center justify-center gap-2">
                      <WifiOff className="w-3.5 h-3.5 shrink-0" />
                      {museumListError}
                    </p>
                    <button
                      onClick={() => { setMuseumListError(null); fetchMuseumList(); }}
                      className="text-xs font-medium text-orange-700 dark:text-orange-300 underline underline-offset-2 hover:text-orange-900 dark:hover:text-orange-200 transition-colors min-h-[36px] px-3"
                    >
                      {NET_ERR[(language in NET_ERR ? language : "en") as NetErrLang].retry}
                    </button>
                  </div>
                </motion.div>
              )}

              {/* ── Supported museums — shown upfront ─────────────── */}
              {!selectedMuseum && (
                <div className="space-y-3">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    {t.start.availableMuseums}
                  </p>
                  <div className="space-y-2">
                    {SUPPORTED_MUSEUMS.map((museum) => (
                      <button
                        key={museum.id}
                        onClick={() => selectMuseum(museum)}
                        className="w-full flex items-center gap-3 p-3 rounded-xl border border-border bg-card hover:border-[var(--terracotta)]/40 hover:bg-[var(--terracotta)]/5 transition-all text-left group"
                      >
                        <div className="w-9 h-9 rounded-full bg-[var(--terracotta)]/10 flex items-center justify-center shrink-0 group-hover:bg-[var(--terracotta)]/20 transition-colors">
                          <MapPin className="w-4 h-4 text-[var(--terracotta)]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground leading-tight truncate">
                            {museum.name}
                          </p>
                          <p className="text-xs text-muted-foreground">{museum.city}</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0 group-hover:text-[var(--terracotta)] transition-colors" />
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground/60 text-center pt-1">
                    {t.start.moreMuseumsSoon}
                  </p>
                </div>
              )}

              {/* ── Divider + search ──────────────────────────────── */}
              {!selectedMuseum && (
                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-border" />
                  <span className="text-xs text-muted-foreground">{t.start.orSearchBelow}</span>
                  <div className="flex-1 h-px bg-border" />
                </div>
              )}

              {/* Museum input */}
              <div className="relative">
                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground z-10" />
                <Input
                  type="text"
                  placeholder={t.start.searchPlaceholder}
                  value={museumInput}
                  onChange={(e) => { setMuseumInput(e.target.value); setSelectedMuseum(null); }}
                  onFocus={() => { if (museumSuggestions.length > 0) setShowSuggestions(true); }}
                  className="pl-12 h-14 text-base rounded-xl border-border bg-card"
                />
                <AnimatePresence>
                  {showSuggestions && museumSuggestions.length > 0 && !selectedMuseum && (
                    <>
                      <div className="fixed inset-0 z-40" onClick={() => setShowSuggestions(false)} />
                      <motion.div
                        initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-xl shadow-lg overflow-hidden z-50 max-h-96 overflow-y-auto"
                      >
                        <div className="p-2 space-y-1">
                          {museumSuggestions.slice(0, 10).map((museum) => (
                            <button
                              key={museum.id}
                              onClick={() => selectMuseum(museum)}
                              className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-muted/60 transition-colors flex items-center gap-3"
                            >
                              <div className="flex-1 min-w-0">
                                <div className="font-medium text-sm text-foreground truncate">{museum.name}</div>
                                <div className="text-xs text-muted-foreground truncate">{museum.city}{museum.country ? `, ${museum.country}` : ""}</div>
                              </div>
                              {museum.dataAvailability && (
                                <span className={`shrink-0 text-[10px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap ${
                                  museum.dataAvailability === "data-available"
                                    ? "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300"
                                    : museum.dataAvailability === "quick-setup"
                                    ? "bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300"
                                    : "bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-300"
                                }`}>
                                  {museum.dataAvailabilityLabel || museum.dataAvailability.replace("-", " ")}
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                        {museumSuggestions.length > 10 && (
                          <div className="px-4 py-2 text-xs text-muted-foreground text-center border-t border-border bg-muted/30">
                            +{museumSuggestions.length - 10} {language === "es" ? "museos más\u2026" : language === "he" ? "\u2026\u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05e0\u05d9\u05dd \u05e0\u05d5\u05e1\u05e4\u05d9\u05dd" : "more museums\u2026"}
                          </div>
                        )}

                        {/* ── "Can't find your museum?" — integrated into search results ── */}
                        <div className="px-3 py-2.5 border-t border-border bg-muted/20">
                          <button
                            onClick={() => { setShowSuggestions(false); setShowMuseumRequest(true); }}
                            className="w-full text-left text-xs text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            {language === "es" ? "¿No encuentras tu museo? Solicítalo" : language === "he" ? "לא מוצא? בקש מוזיאון" : "Can\u2019t find your museum? Request it"}
                          </button>
                        </div>
                      </motion.div>
                    </>
                  )}
                </AnimatePresence>
              </div>

              {/* ── Search error (appears below input) ──────────── */}
              {museumSearchError && (
                <motion.p
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-xs text-orange-700 dark:text-orange-400 text-center px-2 flex items-center justify-center gap-1.5"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {museumSearchError}
                </motion.p>
              )}

              {/* ── "Request this museum" — shown when search has no results OR user clicked request ── */}
              <AnimatePresence>
                {museumInput.length >= 2 && museumSuggestions.length === 0 && !selectedMuseum && !showMuseumRequest && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    className="text-center space-y-2"
                  >
                    <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground mb-1">
                      <Search className="w-4 h-4" />
                      {language === "es" ? "Buscando en todo el mundo\u2026" : language === "he" ? "\u2026\u05de\u05d7\u05e4\u05e9\u05d9\u05dd \u05d1\u05db\u05dc \u05d4\u05e2\u05d5\u05dc\u05dd" : "Searching worldwide\u2026"}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {language === "es" ? "¿No encuentras tu museo?" : language === "he" ? "לא מוצא את המוזיאון שלך?" : "Can\u2019t find your museum?"}
                    </p>
                    <Button
                      variant="outline"
                      onClick={() => setShowMuseumRequest(true)}
                      className="w-full h-12 rounded-xl text-sm border-dashed border-2 hover:border-primary/50 hover:bg-primary/5"
                    >
                      <Plus className="w-4 h-4 mr-2" />
                      {language === "es" ? "Solicitar este museo" : language === "he" ? "בקש מוזיאון זה" : "Request this museum"}
                    </Button>
                  </motion.div>
                )}

                {showMuseumRequest && (
                  <MuseumRequestForm
                    initialMuseumName={museumInput}
                    onClose={() => setShowMuseumRequest(false)}
                    language={language}
                  />
                )}
              </AnimatePresence>

              <Button variant="outline" onClick={handleUseLocation} disabled={loadingLocation} className="w-full h-14 rounded-xl text-base">
                {loadingLocation ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Navigation className="w-5 h-5 mr-2" />}
                {t.start.nearMe}
              </Button>

              {locationMessage && !selectedMuseum && (
                <motion.p
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="text-sm text-muted-foreground text-center px-2"
                >
                  {locationMessage}
                </motion.p>
              )}

              {selectedMuseum && (
                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
                  <MuseumProfileCard
                    museumId={selectedMuseum.id} fallbackName={selectedMuseum.name}
                    fallbackCity={selectedMuseum.city} expanded isSelected
                  />
                </motion.div>
              )}

              {/* ── Exhibition Banner — "Currently showing" ────────── */}
              {selectedMuseum && (
                <ExhibitionBanner
                  museumId={selectedMuseum.id}
                  language={language}
                  onSelectExhibition={handleSelectExhibition}
                  selectedExhibitionId={selectedExhibitionId}
                  selectedMode={exhibitionMode}
                />
              )}

              {/* ── Closing Time Banner ── */}
              {selectedMuseum && closingTimeInfo && closingTimeInfo.suggestExpressMode && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-3 p-3 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800"
                >
                  <div className="w-8 h-8 bg-orange-100 dark:bg-orange-900/40 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-sm">⏰</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-orange-800 dark:text-orange-200">
                      {closingTimeInfo.message}
                    </p>
                    <p className="text-xs text-orange-600 dark:text-orange-400">
                      {language === "es"
                        ? "Se ha seleccionado automáticamente un tour de 30 minutos."
                        : language === "he"
                          ? "נבחר אוטומטית סיור של 30 דקות."
                          : "Auto-selected 30-minute express tour for you."}
                    </p>
                  </div>
                </motion.div>
              )}

              {/* ── After Dark / Special Event Banner ────────────── */}
              {selectedMuseum && afterDarkSession && afterDarkSession.active && showAfterDarkBanner && (
                <AfterDarkBanner
                  session={afterDarkSession}
                  onExploreTour={() => { setShowEventCard(true); setShowAfterDarkBanner(false); }}
                  onDismiss={() => setShowAfterDarkBanner(false)}
                />
              )}
              <AnimatePresence>
                {showEventCard && afterDarkSession?.event && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="w-full"
                  >
                    <EventCard
                      event={afterDarkSession.event}
                      onStartThemedTour={() => {
                        // Store event context for tour generation
                        if (typeof window !== "undefined" && afterDarkSession.event) {
                          sessionStorage.setItem("after_dark_event_id", afterDarkSession.event.id);
                          sessionStorage.setItem("after_dark_theme", afterDarkSession.event.theme?.title || "");
                        }
                        setShowEventCard(false);
                      }}
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ── Return Visitor Welcome Banner ────────────────── */}
              {selectedMuseum && isReturning && returnWelcome && !returnBannerDismissed && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2, duration: 0.4 }}
                  className="relative"
                >
                  <Card className="bg-[var(--sage)]/8 border-[var(--sage)]/25 overflow-hidden">
                    <CardContent className="p-4">
                      {/* Dismiss button */}
                      <button
                        onClick={() => setReturnBannerDismissed(true)}
                        className="absolute top-3 right-3 text-muted-foreground hover:text-foreground p-1 rounded-full"
                        aria-label="Dismiss"
                      >
                        <X className="w-4 h-4" />
                      </button>

                      {/* Welcome message */}
                      <div className="flex items-start gap-3 mb-3 pr-6">
                        <div className="w-9 h-9 rounded-full bg-[var(--sage)]/20 flex items-center justify-center shrink-0 mt-0.5">
                          <History className="w-4 h-4 text-[var(--sage)]" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-foreground leading-snug">
                            {returnWelcome.welcomeMessage}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {language === "es"
                              ? `Has visitado ${returnWelcome.visitCount} ${returnWelcome.visitCount === 1 ? "vez" : "veces"}`
                              : language === "he"
                                ? `ביקרת ${returnWelcome.visitCount} פעמים`
                                : `You've visited ${returnWelcome.visitCount} ${returnWelcome.visitCount === 1 ? "time" : "times"}`}
                          </p>
                        </div>
                      </div>

                      {/* Mode selection */}
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                          {language === "es" ? "¿Cómo quieres explorar hoy?" : language === "he" ? "איך תרצה לחקור היום?" : "How would you like to explore today?"}
                        </p>
                        {returnWelcome.modeOptions.map((opt) => (
                          <button
                            key={opt.mode}
                            onClick={() => setReturnMode(opt.mode)}
                            className={`w-full p-3 rounded-xl border-2 transition-all text-left ${
                              returnMode === opt.mode
                                ? "border-[var(--sage)] bg-[var(--sage)]/10"
                                : "border-border hover:border-[var(--sage)]/40"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex-1 min-w-0">
                                <p className={`text-sm font-medium ${returnMode === opt.mode ? "text-[var(--sage)]" : "text-foreground"}`}>
                                  {opt.label}
                                </p>
                                <p className="text-xs text-muted-foreground mt-0.5">{opt.description}</p>
                              </div>
                              {returnMode === opt.mode && (
                                <Check className="w-4 h-4 text-[var(--sage)] shrink-0 ml-2" />
                              )}
                            </div>
                          </button>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              )}
            </motion.div>
          )}

          {/* ──────────────── STEP 2: Preferences ──────────────────── */}
          {currentStep === 2 && (() => {
            const s2: Record<string, {
              heading: string; sub: string;
              q1: string; d30: string; d30d: string; d60: string; d60d: string; d120: string; d120d: string;
              q2: string; vH: string; vHd: string; vD: string; vDd: string; vC: string; vCd: string;
              qFocus: string; fPeople: string; fPeopled: string; fTech: string; fTechd: string; fStories: string; fStoriesd: string; fNone: string; fNoned: string;
              q3: string; verifying: string; ready: string; checking: string; cantStart: string; preparing: string;
            }> = {
              en: {
                heading: "A few quick questions", sub: "Everything else adjusts as you go.",
                q1: "How much time do you have?", d30: "30 min", d30d: "Quick visit", d60: "1 hour", d60d: "Standard", d120: "2 hours", d120d: "Deep dive",
                q2: "What are you most curious about?", vH: "The must-see pieces", vHd: "Greatest hits", vD: "Going deep on a few", vDd: "Fewer stops, richer stories", vC: "Just wandering", vCd: "Relaxed, no pressure",
                qFocus: "What draws you most?", fPeople: "The people", fPeopled: "Artists, patrons, drama", fTech: "Techniques", fTechd: "How it was made", fStories: "The stories", fStoriesd: "Myth, history, scandal", fNone: "Surprise me", fNoned: "I\u2019ll trust the guide",
                q3: "Choose your guide voice", verifying: "Verifying museum data\u2026", ready: "Ready to go.", checking: "Checking\u2026", cantStart: "Can\u2019t start yet", preparing: "Preparing\u2026",
              },
              es: {
                heading: "Unas preguntas rápidas", sub: "Todo lo demás se ajusta sobre la marcha.",
                q1: "\u00bfCuánto tiempo tienes?", d30: "30 min", d30d: "Visita rápida", d60: "1 hora", d60d: "Estándar", d120: "2 horas", d120d: "En profundidad",
                q2: "\u00bfQué te interesa más?", vH: "Las obras imprescindibles", vHd: "Lo mejor", vD: "Profundizar en pocas obras", vDd: "Menos paradas, más historias", vC: "Solo pasear", vCd: "Sin prisa",
                qFocus: "\u00bfQué te atrae más?", fPeople: "Las personas", fPeopled: "Artistas, mecenas, drama", fTech: "Técnicas", fTechd: "Cómo se hizo", fStories: "Las historias", fStoriesd: "Mitos, historia, escándalos", fNone: "Sorpréndeme", fNoned: "Confío en el guía",
                q3: "Elige la voz de tu guía", verifying: "Verificando datos del museo\u2026", ready: "Listo para empezar.", checking: "Comprobando\u2026", cantStart: "Aún no se puede iniciar", preparing: "Preparando\u2026",
              },
              he: {
                heading: "\u05db\u05de\u05d4 \u05e9\u05d0\u05dc\u05d5\u05ea \u05e7\u05e6\u05e8\u05d5\u05ea", sub: "\u05db\u05dc \u05d4\u05e9\u05d0\u05e8 \u05de\u05ea\u05db\u05d5\u05d5\u05e0\u05df \u05ea\u05d5\u05da \u05db\u05d3\u05d9.",
                q1: "\u05db\u05de\u05d4 \u05d6\u05de\u05df \u05d9\u05e9 \u05dc\u05da?", d30: "30 \u05d3\u05e7\u05f3", d30d: "\u05d1\u05d9\u05e7\u05d5\u05e8 \u05de\u05d4\u05d9\u05e8", d60: "\u05e9\u05e2\u05d4", d60d: "\u05e1\u05d8\u05e0\u05d3\u05e8\u05d8\u05d9", d120: "\u05e9\u05e2\u05ea\u05d9\u05d9\u05dd", d120d: "\u05e6\u05dc\u05d9\u05dc\u05d4 \u05e2\u05de\u05d5\u05e7\u05d4",
                q2: "\u05de\u05d4 \u05d4\u05db\u05d9 \u05de\u05e1\u05e7\u05e8\u05df \u05d0\u05d5\u05ea\u05da?", vH: "\u05d4\u05d9\u05e6\u05d9\u05e8\u05d5\u05ea \u05e9\u05d7\u05d5\u05d1\u05d4 \u05dc\u05e8\u05d0\u05d5\u05ea", vHd: "\u05d4\u05d3\u05d1\u05e8\u05d9\u05dd \u05d4\u05d2\u05d3\u05d5\u05dc\u05d9\u05dd", vD: "\u05dc\u05d4\u05e2\u05de\u05d9\u05e7 \u05d1\u05db\u05de\u05d4 \u05d9\u05e6\u05d9\u05e8\u05d5\u05ea", vDd: "\u05e4\u05d7\u05d5\u05ea \u05ea\u05d7\u05e0\u05d5\u05ea, \u05d9\u05d5\u05ea\u05e8 \u05e1\u05d9\u05e4\u05d5\u05e8\u05d9\u05dd", vC: "\u05e1\u05ea\u05dd \u05dc\u05d8\u05d9\u05d9\u05dc", vCd: "\u05d1\u05dc\u05d9 \u05dc\u05d7\u05e5",
                qFocus: "\u05de\u05d4 \u05d4\u05db\u05d9 \u05de\u05d5\u05e9\u05da \u05d0\u05d5\u05ea\u05da?", fPeople: "\u05d4\u05d0\u05e0\u05e9\u05d9\u05dd", fPeopled: "\u05d0\u05de\u05e0\u05d9\u05dd, \u05e4\u05d8\u05e8\u05d5\u05e0\u05d9\u05dd, \u05d3\u05e8\u05de\u05d4", fTech: "\u05d8\u05db\u05e0\u05d9\u05e7\u05d5\u05ea", fTechd: "\u05d0\u05d9\u05da \u05d6\u05d4 \u05e0\u05e2\u05e9\u05d4", fStories: "\u05d4\u05e1\u05d9\u05e4\u05d5\u05e8\u05d9\u05dd", fStoriesd: "\u05de\u05d9\u05ea\u05d5\u05e1, \u05d4\u05d9\u05e1\u05d8\u05d5\u05e8\u05d9\u05d4, \u05e9\u05e2\u05e8\u05d5\u05e8\u05d9\u05d5\u05ea", fNone: "\u05ea\u05e4\u05ea\u05d9\u05e2 \u05d0\u05d5\u05ea\u05d9", fNoned: "\u05d0\u05e0\u05d9 \u05e1\u05d5\u05de\u05da \u05e2\u05dc \u05d4\u05de\u05d3\u05e8\u05d9\u05da",
                q3: "\u05d1\u05d7\u05e8 \u05d0\u05ea \u05e7\u05d5\u05dc \u05d4\u05de\u05d3\u05e8\u05d9\u05da", verifying: "\u2026\u05de\u05d0\u05de\u05ea \u05e0\u05ea\u05d5\u05e0\u05d9 \u05de\u05d5\u05d6\u05d9\u05d0\u05d5\u05df", ready: ".\u05de\u05d5\u05db\u05df \u05dc\u05e6\u05d0\u05ea \u05dc\u05d3\u05e8\u05da", checking: "\u2026\u05d1\u05d5\u05d3\u05e7", cantStart: "\u05e2\u05d3\u05d9\u05d9\u05df \u05dc\u05d0 \u05e0\u05d9\u05ea\u05df \u05dc\u05d4\u05ea\u05d7\u05d9\u05dc", preparing: "\u2026\u05de\u05db\u05d9\u05df",
              },
            };
            const s = s2[language] ?? s2.en;
            return (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }} className="space-y-8"
              dir={language === "he" ? "rtl" : "ltr"}
            >
              <div className="text-center">
                <h2 className="text-xl font-medium text-foreground mb-1">
                  {s.heading}
                </h2>
                <p className="text-sm text-muted-foreground">
                  {s.sub}
                </p>
              </div>

              {/* ── Pre-visit planning panel ──────────────────────── */}
              {selectedMuseum && (
                <PreVisitPlanner
                  museumId={selectedMuseum.id}
                  selectedDuration={duration}
                  onTimeSelect={(m) => setDuration(m as TourDuration)}
                  compact
                />
              )}

              {/* ── Expanded language picker (museum-aware) ─────────── */}
              {selectedMuseum && (
                <>
                  <LanguagePicker
                    museumId={selectedMuseum.id}
                    currentLanguage={language}
                    onSelectLanguage={(lang: ExpandedLanguage) => {
                      const readiness = LANGUAGE_READINESS[lang];
                      if (readiness && typeof window !== "undefined") {
                        sessionStorage.setItem("tour_language", lang);
                        sessionStorage.setItem("tour_language_mode", readiness.level);
                      }
                      setLanguage(lang as UILanguage);
                    }}
                  />
                  <LanguageVoicePreview language={language as Language} />
                </>
              )}

              {/* ── Who are you with? ─────────────────────────────── */}
              <SocialModeSelector
                currentMode={socialMode}
                onModeChange={setSocialMode}
              />

              {/* ── Content sensitivity (shown for couple mode) ────────── */}
              {socialMode === "date" && (
                <ContentPreferencesPanel
                  preferences={contentPrefs}
                  onChange={(prefs) => {
                    setContentPrefs(prefs);
                    saveContentPreferences(prefs);
                  }}
                  showRomanticToggle={true}
                />
              )}

              {/* ── Family options (shown for kids mode) ─────────────── */}
              {socialMode === "kids" && (
                <FamilyOptionsPanel
                  options={familyOptions}
                  onChange={(opts) => {
                    setFamilyOptions(opts);
                    saveFamilyOptions(opts);
                  }}
                />
              )}

              {/* ── Accessibility options (always available) ──────────── */}
              <AccessibilityPanel
                profile={accessibilityProfile}
                onChange={(p) => {
                  setAccessibilityProfile(p);
                  saveAccessibilityProfile(p);
                }}
              />

              {/* ── Q1: How much time? ─────────────────────────────── */}
              <div className="space-y-3">
                <label className="text-base font-medium text-foreground flex items-center gap-2">
                  <Clock className="w-5 h-5 text-[var(--sage)]" />
                  {s.q1}
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {([
                    { value: 30 as TourDuration, label: s.d30, desc: s.d30d },
                    { value: 60 as TourDuration, label: s.d60, desc: s.d60d },
                    { value: 120 as TourDuration, label: s.d120, desc: s.d120d },
                  ]).map((d) => (
                    <button
                      key={d.value}
                      onClick={() => setDuration(d.value)}
                      className={`p-4 rounded-xl border-2 transition-all text-center ${
                        duration === d.value
                          ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5"
                          : "border-border hover:border-muted-foreground"
                      }`}
                    >
                      <p className={`text-lg font-semibold ${
                        duration === d.value ? "text-[var(--terracotta)]" : "text-foreground"
                      }`}>{d.label}</p>
                      <p className="text-xs text-muted-foreground mt-1">{d.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* ── Q2: What are you most curious about? ──────────── */}
              <div className="space-y-3">
                <label className="text-base font-medium text-foreground flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[var(--sage)]" />
                  {s.q2}
                </label>
                <div className="space-y-2">
                  {([
                    { value: "highlights" as TourVibe, label: s.vH, desc: s.vHd },
                    { value: "deep" as TourVibe, label: s.vD, desc: s.vDd },
                    { value: "chill" as TourVibe, label: s.vC, desc: s.vCd },
                  ]).map((v) => (
                    <button
                      key={v.value}
                      onClick={() => setVibe(v.value)}
                      className={`w-full p-4 rounded-xl border-2 transition-all text-left flex items-center justify-between ${
                        vibe === v.value
                          ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5"
                          : "border-border hover:border-muted-foreground"
                      }`}
                    >
                      <div>
                        <p className={`font-medium ${vibe === v.value ? "text-[var(--terracotta)]" : "text-foreground"}`}>
                          {v.label}
                        </p>
                        <p className="text-sm text-muted-foreground">{v.desc}</p>
                      </div>
                      {vibe === v.value && <Check className="w-5 h-5 text-[var(--terracotta)]" />}
                    </button>
                  ))}
                </div>
              </div>

              {/* ── Q-Focus: What draws you most? (optional, quick) ──── */}
              <div className="space-y-3">
                <label className="text-base font-medium text-foreground flex items-center gap-2">
                  <Compass className="w-5 h-5 text-[var(--sage)]" />
                  {s.qFocus}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    { value: "people" as TourFocus, label: s.fPeople, desc: s.fPeopled },
                    { value: "techniques" as TourFocus, label: s.fTech, desc: s.fTechd },
                    { value: "stories" as TourFocus, label: s.fStories, desc: s.fStoriesd },
                    { value: "none" as TourFocus, label: s.fNone, desc: s.fNoned },
                  ]).map((f) => (
                    <button
                      key={f.value}
                      onClick={() => setFocus(f.value)}
                      className={`p-3 rounded-xl border-2 transition-all text-left ${
                        focus === f.value
                          ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5"
                          : "border-border hover:border-muted-foreground"
                      }`}
                    >
                      <p className={`text-sm font-medium ${focus === f.value ? "text-[var(--terracotta)]" : "text-foreground"}`}>
                        {f.label}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5">{f.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* ── Q3: Choose your guide voice ────────────────── */}
              <div className="space-y-3">
                <label className="text-base font-medium text-foreground flex items-center gap-2">
                  <Mic2 className="w-5 h-5 text-[var(--sage)]" />
                  {s.q3}
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {guideCharacters.map((char) => {
                    const isSelected = guideCharacter === char.id;
                    return (
                      <button
                        key={char.id}
                        onClick={() => setGuideCharacter(char.id)}
                        className={`p-4 rounded-xl border-2 transition-all text-left relative ${
                          isSelected
                            ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5"
                            : "border-border hover:border-muted-foreground"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-2xl">{char.emoji}</span>
                          {/* Voice preview — plays a short audio sample */}
                          <VoicePreview
                            character={char.id}
                            language={language as Language}
                          />
                        </div>
                        <p className={`text-sm font-medium mt-2 ${
                          isSelected ? "text-[var(--terracotta)]" : "text-foreground"
                        }`}>
                          {char.name[language as Language] ?? char.name.en}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {char.tagline[language as Language] ?? char.tagline.en}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Preflight status */}
              {preflight.status === "checking" && (
                <div className="flex items-center justify-center gap-2 py-2">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">{s.verifying}</p>
                </div>
              )}
              {preflightReady && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="flex items-center justify-center gap-2 py-2 text-[var(--sage)]"
                >
                  <Check className="w-4 h-4" />
                  <p className="text-sm">
                    {preflight.forceTry
                      ? (language === "es" ? "Comenzando sin verificación completa." : language === "he" ? "מתחיל ללא אימות מלא." : "Starting without full verification.")
                      : s.ready}
                  </p>
                </motion.div>
              )}
              {preflight.status === "unknown" && !preflight.forceTry && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col items-center gap-2 p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200/50 dark:border-amber-800/30 rounded-xl"
                >
                  <div className="flex items-center gap-2">
                    <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <p className="text-sm text-amber-700 dark:text-amber-300">
                      {preflight.unknownReason || (language === "es" ? "No se pudo verificar." : language === "he" ? "לא ניתן לאמת." : "Verification incomplete.")}
                    </p>
                  </div>
                  <p className="text-xs text-amber-600/80 dark:text-amber-400/80 text-center leading-relaxed">
                    {language === "es"
                      ? "No pudimos confirmar que los datos del museo estén disponibles. Puedes reintentar o comenzar de todos modos."
                      : language === "he"
                      ? "לא הצלחנו לאשר שנתוני המוזיאון זמינים. אפשר לנסות שוב או להתחיל בכל זאת."
                      : "We couldn\u2019t confirm museum data is available. You can retry or start anyway."}
                  </p>
                  <div className="flex items-center gap-3 mt-1">
                    {selectedMuseum && (
                      <button
                        onClick={() => runPreflight(selectedMuseum, duration, vibe)}
                        className="text-xs font-medium text-amber-700 dark:text-amber-300 underline underline-offset-2 hover:text-amber-900 dark:hover:text-amber-200 transition-colors min-h-[36px] px-3"
                      >
                        {NET_ERR[(language in NET_ERR ? language : "en") as NetErrLang].retry}
                      </button>
                    )}
                    <button
                      onClick={handleForceTry}
                      className="text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/40 px-4 py-2 rounded-lg hover:bg-amber-200 dark:hover:bg-amber-900/60 transition-colors min-h-[36px]"
                    >
                      {language === "es" ? "Comenzar de todos modos" : language === "he" ? "התחל בכל זאת" : "Force try anyway"}
                    </button>
                  </div>
                </motion.div>
              )}
              {preflight.status === "blocked" && allIssues.length > 0 && (
                <div className="flex flex-col items-center gap-2 p-3 bg-destructive/10 rounded-xl">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-destructive shrink-0" />
                    <p className="text-sm text-destructive">{allIssues[0].message}</p>
                  </div>
                </div>
              )}
            </motion.div>
            );
          })()}
        </AnimatePresence>
      </div>

      {/* ═══ Fixed bottom CTA ═══ */}
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="fixed bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-background via-background to-transparent safe-area-bottom"
      >
        {currentStep === 1 ? (
          <Button
            onClick={() => setCurrentStep(2)}
            disabled={!canProceedStep1}
            className={`w-full h-16 text-lg font-bold rounded-2xl touch-target transition-all shadow-lg ${
              canProceedStep1
                ? "bg-gradient-to-r from-[#E07A5F] via-[#D96248] to-[#C94C32] hover:from-[#D96248] hover:to-[#B84028] text-white shadow-[var(--terracotta)]/30"
                : "bg-muted text-muted-foreground"
            }`}
          >
            <span className="flex items-center gap-2">
              {canProceedStep1 && <Sparkles className="w-5 h-5" />}
              {t.common.next}
              <ChevronRight className="w-6 h-6" />
            </span>
          </Button>
        ) : (
          <div className="space-y-3">
            <Button
              onClick={handleStartTour}
              disabled={!canProceedStep2}
              className={`w-full h-16 text-lg font-bold rounded-2xl touch-target transition-all group ${
                canProceedStep2
                  ? "bg-gradient-to-r from-[#81B29A] via-[#6A9C86] to-[#5A8A75] hover:from-[#6A9C86] hover:to-[#4A7865] text-white shadow-lg shadow-[var(--sage)]/30"
                  : "bg-muted text-muted-foreground cursor-not-allowed"
              }`}
            >
              <span className="flex items-center gap-2">
                {canProceedStep2 ? (
                  <Play className="w-5 h-5 group-hover:scale-110 transition-transform" />
                ) : preflight.status === "checking" ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : preflight.status === "unknown" ? (
                  <WifiOff className="w-5 h-5" />
                ) : allIssues.length > 0 ? (
                  <AlertCircle className="w-5 h-5" />
                ) : (
                  <Loader2 className="w-5 h-5 animate-spin" />
                )}
                {canProceedStep2
                  ? t.start.startTour
                  : preflight.status === "checking"
                    ? (language === "es" ? "Comprobando…" : language === "he" ? "…בודק" : "Checking…")
                    : preflight.status === "unknown" && !preflight.forceTry
                      ? (language === "es" ? "Verificación pendiente" : language === "he" ? "ממתין לאימות" : "Verification pending")
                    : allIssues.length > 0
                      ? (language === "es" ? "Aún no se puede iniciar" : language === "he" ? "עדיין לא ניתן להתחיל" : "Can\u2019t start yet")
                      : (language === "es" ? "Preparando…" : language === "he" ? "…מכין" : "Preparing…")}
                {canProceedStep2 && (
                  <ChevronRight className="w-6 h-6 group-hover:translate-x-1 transition-transform" />
                )}
              </span>
            </Button>
            <button
              onClick={() => setCurrentStep(1)}
              className="w-full py-3 min-h-[48px] text-base text-muted-foreground hover:text-foreground transition-colors flex items-center justify-center gap-1.5 rounded-xl hover:bg-muted/50 active:scale-[0.98]"
            >
              <ChevronLeft className="w-5 h-5" />
              {t.common.back}
            </button>
          </div>
        )}
      </motion.div>

      {/* Preferences dialog (for power users) */}
      <PreferencesDialog open={preferencesOpen} onOpenChange={setPreferencesOpen} />
    </main>
  );
}

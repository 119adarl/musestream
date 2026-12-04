"use client";

/**
 * =============================================================================
 * SCAN SHEET — Unified label scan + QR anchor scan overlay
 * =============================================================================
 *
 * A single bottom-sheet overlay that surfaces both:
 *   1. Label Scan (OCR) — photo of a museum label → match → speak / jump
 *   2. QR Anchor Scan — scan a QR code → "You are near ..." → directions
 *
 * UX rules:
 *   - When opened, the parent pauses any playing audio (no crosstalk).
 *   - High-confidence unambiguous matches auto-narrate after a brief
 *     visual confirmation (1.2s delay; user can cancel).
 *   - Low-confidence matches (< 0.5) show a warning — never auto-narrate.
 *   - Ambiguous results (top-2 gap < 0.15) require manual selection.
 *   - Closing returns control to the user; they tap Play to resume.
 *   - Works offline: shows a clear message, never crashes.
 *   - No browser speechSynthesis anywhere.
 */

import type { Language } from "@/lib/i18n/languages";
import React, { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Camera,
  QrCode,
  X,
  Loader2,
  CheckCircle2,
  MapPin,
  Navigation,
  Volume2,
  ArrowRight,
  AlertCircle,
  Scan,
  CornerDownRight,
  HelpCircle,
  Pause,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useOffline } from "@/hooks/use-offline";
import { addToScanHistory, type ScanHistoryItem } from "@/components/visit/scan-history-strip";

// ═══════════════════════════════════════════════════════════════════════════════
// CONFIDENCE THRESHOLDS
// ═══════════════════════════════════════════════════════════════════════════════

/** Below this, show "low confidence" warning + never auto-narrate */
const LOW_CONFIDENCE_THRESHOLD = 0.5;

/** Above this AND unambiguous → auto-narrate after brief visual confirmation */
const AUTO_NARRATE_CONFIDENCE = 0.8;

/** Minimum gap between top-2 matches to consider unambiguous */
const AMBIGUITY_GAP = 0.15;

/** Delay before auto-narrate fires (ms) — gives user time to cancel */
const AUTO_NARRATE_DELAY_MS = 1200;

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export interface ScanMatch {
  type: "stop" | "exhibit" | "section";
  id: string;
  title: string;
  description: string;
  confidence: number;
  context?: string;
  /** How the match was recognised (set by /api/scan) */
  recognitionSource?: "ocr" | "vision" | "combined" | "wikipedia" | "image";
  /** Wikipedia URL (for wikipedia matches) */
  sourceUrl?: string;
}

interface ScanResult {
  ocrText: string;
  matches: ScanMatch[];
}

interface AnchorLocation {
  id: string;
  code: string;
  floor: string;
  locationName: string;
  locationHint?: string;
  nearbyGalleries?: string[];
}

interface DirectionToStop {
  stopId: string;
  stopTitle: string;
  sectionHint: string;
  direction: string;
  estimatedMinutes: number;
}

type ScanMode = "label" | "qr";
type ScanPhase =
  | "pick"        // choosing mode
  | "capturing"   // camera active / file picker
  | "processing"  // waiting for API
  | "confirm-ocr" // showing OCR text for user confirmation before matching
  | "results"     // showing matches
  | "qr-scanning" // QR live camera
  | "qr-success"  // QR resolved
  | "error";

// ═══════════════════════════════════════════════════════════════════════════════
// LOCALIZED COPY
// ═══════════════════════════════════════════════════════════════════════════════

const T = {
  en: {
    title: "Scan",
    labelTab: "Label",
    qrTab: "QR Code",
    takePhoto: "Take a photo of the label",
    photoTip: "Get close to the title line. Avoid glare.",
    scanning: "Reading the label",
    noMatch: "No match found",
    noMatchTip: "Try scanning just the title on the label, closer and straighter.",
    tipGlare: "Avoid glare — angle the phone slightly.",
    tipClose: "Get closer so the title fills the frame.",
    tipAsk: "Or just ask your guide: \u201CWhat am I looking at?\u201D",
    ambiguous: "Which one do you see?",
    ambiguousTip: "The top matches are very close. Please pick the right one.",
    lowConfidence: "Not quite sure about this",
    lowConfidenceTip: "The match isn't strong. Check the label and tap only if it looks right.",
    hearAbout: "Hear about this",
    jumpToStop: "Jump to this stop",
    matchFound: "I think this is it.",
    autoNarrating: "Speaking in a moment\u2026",
    cancelAutoNarrate: "Cancel",
    audioPaused: "Audio paused",
    youAreNear: "You are near",
    hearDirections: "Hear directions",
    jumpNearest: "Jump to nearest stop",
    gotIt: "Got it",
    qrInstructions: "Point your camera at a museum QR code",
    qrNotRecognized: "QR code not recognized",
    qrTryAgain: "Try scanning another code",
    qrNotSupported: "QR scanning isn't supported in this browser. Type the code instead.",
    cameraError: "Camera access is needed for QR scanning",
    offline: "You're offline right now",
    offlineTip: "Scanning needs a connection to identify labels. Try again when you're back online.",
    close: "Close",
    retry: "Try again",
    typeCode: "Type the code instead",
    floor: "Floor",
    ocrConfirmTitle: "Is this the right text?",
    ocrConfirmYes: "Yes, find matches",
    ocrConfirmNo: "No, try again",
    ocrConfirmEdit: "Edit text",
    noMatchArtwork: "Try scanning the artwork itself (not the label)",
    noMatchTitle: "Try scanning the title more closely",
    noMatchType: "Or type the artwork title below",
    manualEntry: "Type artwork title",
    manualEntryPlaceholder: "e.g. Water Lilies",
    manualSearch: "Search",
    nonLatinTip: "",
    confidenceHigh: "Strong match",
    confidenceMedium: "Possible match",
    confidenceLow: "Weak match — verify carefully",
    dirYouAreNear: (loc: string) => `You are near ${loc}.`,
    dirWithNext: (loc: string, dir: string, hint: string) => `You are near ${loc}. ${dir}. Look for ${hint}.`,
  },
  es: {
    title: "Escanear",
    labelTab: "Etiqueta",
    qrTab: "Código QR",
    takePhoto: "Toma una foto de la etiqueta",
    photoTip: "Acércate a la línea del título. Evita reflejos.",
    scanning: "Leyendo la etiqueta",
    noMatch: "No se encontró coincidencia",
    noMatchTip: "Intenta escanear solo el título de la etiqueta, más cerca y más recto.",
    tipGlare: "Evita reflejos — inclina el teléfono un poco.",
    tipClose: "Acércate para que el título llene el cuadro.",
    tipAsk: "O pregúntale a tu guía: \u201C\u00BFQu\u00E9 estoy viendo?\u201D",
    ambiguous: "¿Cuál ves?",
    ambiguousTip: "Las coincidencias son muy parecidas. Elige la correcta.",
    lowConfidence: "No estoy muy seguro",
    lowConfidenceTip: "La coincidencia no es fuerte. Revisa la etiqueta y toca solo si parece correcta.",
    hearAbout: "Escuchar sobre esto",
    jumpToStop: "Ir a esta parada",
    matchFound: "Creo que es esto.",
    autoNarrating: "Hablando en un momento\u2026",
    cancelAutoNarrate: "Cancelar",
    audioPaused: "Audio en pausa",
    youAreNear: "Estás cerca de",
    hearDirections: "Escuchar direcciones",
    jumpNearest: "Ir a la parada más cercana",
    gotIt: "Entendido",
    qrInstructions: "Apunta tu cámara al código QR del museo",
    qrNotRecognized: "Código QR no reconocido",
    qrTryAgain: "Intenta escanear otro código",
    qrNotSupported: "Este navegador no soporta escaneo QR. Escribe el código.",
    cameraError: "Se necesita acceso a la cámara para escanear QR",
    offline: "Estás sin conexión",
    offlineTip: "El escaneo necesita conexión para identificar etiquetas. Inténtalo cuando vuelvas a estar en línea.",
    close: "Cerrar",
    retry: "Intentar de nuevo",
    typeCode: "Escribe el código",
    floor: "Piso",
    ocrConfirmTitle: "¿Es el texto correcto?",
    ocrConfirmYes: "Sí, buscar coincidencias",
    ocrConfirmNo: "No, intentar de nuevo",
    ocrConfirmEdit: "Editar texto",
    noMatchArtwork: "Intenta escanear la obra misma (no la etiqueta)",
    noMatchTitle: "Intenta escanear el título más de cerca",
    noMatchType: "O escribe el título de la obra abajo",
    manualEntry: "Escribe el título de la obra",
    manualEntryPlaceholder: "ej. Las Meninas",
    manualSearch: "Buscar",
    nonLatinTip: "",
    confidenceHigh: "Coincidencia fuerte",
    confidenceMedium: "Posible coincidencia",
    confidenceLow: "Coincidencia débil — verifica con cuidado",
    dirYouAreNear: (loc: string) => `Estás cerca de ${loc}.`,
    dirWithNext: (loc: string, dir: string, hint: string) => `Estás cerca de ${loc}. ${dir}. Busca ${hint}.`,
  },
  he: {
    title: "סריקה",
    labelTab: "תווית",
    qrTab: "קוד QR",
    takePhoto: "צלם את התווית",
    photoTip: "התקרב לשורת הכותרת. הימנע מהשתקפויות.",
    scanning: "קורא את התווית",
    noMatch: "לא נמצאה התאמה",
    noMatchTip: "נסה לסרוק רק את הכותרת על התווית, מקרוב וישר.",
    tipGlare: "הימנע מהשתקפויות — הטה את הטלפון קצת.",
    tipClose: "התקרב כך שהכותרת ממלאת את המסגרת.",
    tipAsk: "או פשוט שאל את המדריך: ״מה אני רואה?״",
    ambiguous: "איזה מהם אתה רואה?",
    ambiguousTip: "ההתאמות מאוד דומות. בחר את הנכונה.",
    lowConfidence: "לא בטוח לגבי זה",
    lowConfidenceTip: "ההתאמה לא חזקה. בדוק את התווית ולחץ רק אם זה נראה נכון.",
    hearAbout: "שמע על זה",
    jumpToStop: "קפוץ לתחנה הזו",
    matchFound: "אני חושב שזה זה.",
    autoNarrating: "מדבר עוד רגע\u2026",
    cancelAutoNarrate: "ביטול",
    audioPaused: "השמע מושהה",
    youAreNear: "אתה ליד",
    hearDirections: "שמע הוראות",
    jumpNearest: "קפוץ לתחנה הקרובה",
    gotIt: "הבנתי",
    qrInstructions: "כוון את המצלמה לקוד QR של המוזיאון",
    qrNotRecognized: "קוד QR לא מזוהה",
    qrTryAgain: "נסה לסרוק קוד אחר",
    qrNotSupported: "דפדפן זה לא תומך בסריקת QR. הקלד את הקוד.",
    cameraError: "נדרשת גישה למצלמה לסריקת QR",
    offline: "אתה לא מחובר כרגע",
    offlineTip: "סריקה דורשת חיבור לזיהוי תוויות. נסה שוב כשתחזור לרשת.",
    close: "סגור",
    retry: "נסה שוב",
    typeCode: "הקלד את הקוד",
    floor: "קומה",
    ocrConfirmTitle: "זה הטקסט הנכון?",
    ocrConfirmYes: "כן, חפש התאמות",
    ocrConfirmNo: "לא, נסה שוב",
    ocrConfirmEdit: "ערוך טקסט",
    noMatchArtwork: "נסה לסרוק את היצירה עצמה (לא את התווית)",
    noMatchTitle: "נסה לסרוק את הכותרת מקרוב יותר",
    noMatchType: "או הקלד את שם היצירה למטה",
    manualEntry: "הקלד שם יצירה",
    manualEntryPlaceholder: "לדוגמה: שקיעה",
    manualSearch: "חיפוש",
    nonLatinTip: "לתוצאות טובות, החזק את הטלפון מקביל לתווית.",
    confidenceHigh: "התאמה חזקה",
    confidenceMedium: "התאמה אפשרית",
    confidenceLow: "התאמה חלשה — בדוק בזהירות",
    dirYouAreNear: (loc: string) => `אתה ליד ${loc}.`,
    dirWithNext: (loc: string, dir: string, hint: string) => `אתה ליד ${loc}. ${dir}. חפש את ${hint}.`,
  },
} as const;
type Lang = keyof typeof T;

// ═══════════════════════════════════════════════════════════════════════════════
// PROPS
// ═══════════════════════════════════════════════════════════════════════════════

export interface ScanSheetProps {
  open: boolean;
  onClose: () => void;
  /** Museum ID for API calls */
  museumId: string;
  /** Visit plan ID for stop matching */
  visitPlanId?: string;
  /** Current stop index for QR direction calculation */
  currentStopIndex?: number;
  /** All stop IDs/titles for "jump to stop" detection */
  stops?: Array<{ id: string; title: string }>;
  /** Speak text via neural TTS (the only allowed voice channel) */
  onSpeak: (text: string) => void;
  /** Jump to a specific stop index */
  onJumpToStop: (index: number) => void;
  /** Track a behavior event for analytics */
  onTrackBehavior?: (event: { type: string; [key: string]: unknown }) => void;
  /** UI language */
  language?: string;
  /** Tour content language (may differ from UI language for OCR) */
  tourLanguage?: string;
  /** Kids mode */
  isKidsMode?: boolean;
  /** Whether the guide was speaking when scan was opened (shows "paused" banner) */
  wasSpeaking?: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPONENT
// ═══════════════════════════════════════════════════════════════════════════════

export function ScanSheet({
  open,
  onClose,
  museumId,
  visitPlanId,
  currentStopIndex,
  stops = [],
  onSpeak,
  onJumpToStop,
  onTrackBehavior,
  language = "en",
  tourLanguage: tourLangProp,
  isKidsMode = false,
  wasSpeaking = false,
}: ScanSheetProps) {
  const t = T[(language in T ? language : "en") as Lang];
  const { isOffline } = useOffline();
  const effectiveTourLang = tourLangProp || language;

  // ── OCR language mapping ─────────────────────────────────────────────────
  const OCR_LANG_MAP: Record<string, string> = {
    en: "eng", es: "spa", fr: "fra", de: "deu", he: "heb",
    zh: "chi_sim", "zh-TW": "chi_tra", ja: "jpn", ko: "kor", ar: "ara",
    it: "ita", pt: "por", ru: "rus", nl: "nld",
  };
  const NON_LATIN_LANGS = new Set(["he", "ar", "zh", "zh-TW", "ja", "ko", "ru"]);
  const isNonLatin = NON_LATIN_LANGS.has(effectiveTourLang);

  const nonLatinInstructions: Record<string, string> = {
    he: "לתוצאות טובות, החזק את הטלפון מקביל לתווית.",
    ar: "للحصول على أفضل النتائج، أمسك هاتفك موازيًا للملصق.",
    zh: "为获得最佳效果，请将手机与标签保持平行。",
    "zh-TW": "為獲得最佳效果，請將手機與標籤保持平行。",
    ja: "最良の結果を得るには、電話をラベルと平行に持ってください。",
    ko: "최상의 결과를 위해 휴대폰을 라벨과 평행하게 잡으세요.",
    ru: "Для лучших результатов держите телефон параллельно этикетке.",
  };

  // ── State ──────────────────────────────────────────────────────────────────
  const [mode, setMode] = useState<ScanMode>("label");
  const [phase, setPhase] = useState<ScanPhase>("pick");
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [pendingOcrText, setPendingOcrText] = useState("");
  const [editingOcrText, setEditingOcrText] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [showManualEntry, setShowManualEntry] = useState(false);

  // Auto-narrate countdown state
  const [autoNarrateMatch, setAutoNarrateMatch] = useState<ScanMatch | null>(null);
  const autoNarrateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // QR state
  const [qrAnchor, setQrAnchor] = useState<AnchorLocation | null>(null);
  const [qrDirections, setQrDirections] = useState<DirectionToStop[]>([]);
  const [hasBarcodeDetector, setHasBarcodeDetector] = useState<boolean | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Check BarcodeDetector availability once on mount
  useEffect(() => {
    setHasBarcodeDetector(typeof window !== "undefined" && "BarcodeDetector" in window);
  }, []);

  // Reset when sheet opens/closes
  useEffect(() => {
    if (open) {
      setPhase("pick");
      setScanResult(null);
      setErrorMsg("");
      setPendingOcrText("");
      setEditingOcrText(false);
      setManualTitle("");
      setShowManualEntry(false);
      setQrAnchor(null);
      setQrDirections([]);
      setAutoNarrateMatch(null);
      if (autoNarrateTimerRef.current) {
        clearTimeout(autoNarrateTimerRef.current);
        autoNarrateTimerRef.current = null;
      }
      onTrackBehavior?.({ type: "scan_opened" });
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cleanup auto-narrate timer on unmount
  useEffect(() => {
    return () => {
      if (autoNarrateTimerRef.current) clearTimeout(autoNarrateTimerRef.current);
    };
  }, []);

  // ── Label scan ─────────────────────────────────────────────────────────────

  const triggerLabelCapture = useCallback(() => {
    if (isOffline) {
      setErrorMsg(t.offline);
      setPhase("error");
      return;
    }
    fileInputRef.current?.click();
  }, [isOffline, t.offline]);

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhase("processing");
    setScanResult(null);
    setErrorMsg("");

    try {
      const formData = new FormData();
      formData.append("image", file);

      const params = new URLSearchParams({ museumId });
      if (visitPlanId) params.append("visitPlanId", visitPlanId);
      const ocrLang = OCR_LANG_MAP[effectiveTourLang] || effectiveTourLang;
      params.append("ocrLang", ocrLang);

      const res = await fetch(`/api/scan?${params}`, {
        method: "POST",
        body: formData,
        signal: AbortSignal.timeout(20_000),
      });

      if (res.status === 429) {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(data.error || "Too many scans. Please wait a moment.");
        setPhase("error");
        onTrackBehavior?.({ type: "scan_rate_limited" });
        return;
      }

      const data = await res.json();
      if (!data.success) throw new Error(data.error || "Scan failed");

      const ocrText = data.ocrText || "";
      const matches: ScanMatch[] = data.matches || [];

      onTrackBehavior?.({
        type: "scan_label_result",
        matchCount: matches.length,
        topConfidence: matches[0]?.confidence ?? 0,
        ocrLength: ocrText.length,
        ocrLang,
      });

      // If OCR found text, show confirmation before proceeding to matches
      if (ocrText.length > 0) {
        setPendingOcrText(ocrText);
        setScanResult({ ocrText, matches });
        setPhase("confirm-ocr");
      } else {
        setScanResult({ ocrText, matches });
        setPhase("results");
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Scan failed");
      setPhase("error");
      onTrackBehavior?.({ type: "scan_label_error", error: String(err) });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, [museumId, visitPlanId, onTrackBehavior, effectiveTourLang]); // eslint-disable-line react-hooks/exhaustive-deps

  const confirmOcrAndShowResults = useCallback(() => {
    if (!scanResult) return;
    setPhase("results");
    onTrackBehavior?.({ type: "scan_ocr_confirmed" });

    // Record to scan history
    if (scanResult.matches.length > 0) {
      const top = scanResult.matches[0];
      const source: ScanHistoryItem["source"] =
        top.type === "stop" ? "tour" :
        top.recognitionSource === "wikipedia" ? "wikipedia" :
        top.recognitionSource === "vision" || top.recognitionSource === "image" ? "vision" :
        top.type === "exhibit" || top.type === "section" ? "museum" :
        "database";
      addToScanHistory({
        id: `scan-${Date.now()}`,
        title: top.title,
        source,
        confidence: top.confidence,
        scannedAt: new Date().toISOString(),
        sourceUrl: top.sourceUrl,
        description: top.description?.slice(0, 200),
      });
    }

    // Auto-narrate if high-confidence + unambiguous
    if (scanResult.matches.length > 0) {
      const top = scanResult.matches[0];
      const second = scanResult.matches[1];
      const gap = second ? top.confidence - second.confidence : 1;
      if (top.confidence >= AUTO_NARRATE_CONFIDENCE && gap >= AMBIGUITY_GAP) {
        setAutoNarrateMatch(top);
        autoNarrateTimerRef.current = setTimeout(() => {
          onTrackBehavior?.({ type: "scan_auto_narrate", matchId: top.id, confidence: top.confidence });
          onSpeak(top.description || top.title);
          onClose();
        }, AUTO_NARRATE_DELAY_MS);
      }
    }
  }, [scanResult, onTrackBehavior, onSpeak, onClose]);

  const handleManualSearch = useCallback(async (searchText: string) => {
    if (!searchText.trim()) return;
    setPhase("processing");
    try {
      const params = new URLSearchParams({ museumId, manualText: searchText.trim() });
      if (visitPlanId) params.append("visitPlanId", visitPlanId);
      const ocrLang = OCR_LANG_MAP[effectiveTourLang] || effectiveTourLang;
      params.append("ocrLang", ocrLang);

      const res = await fetch(`/api/scan?${params}`, {
        method: "POST",
        body: new FormData(),
        signal: AbortSignal.timeout(15_000),
      });
      const data = await res.json();
      const result: ScanResult = {
        ocrText: searchText.trim(),
        matches: data.matches || [],
      };
      setScanResult(result);
      setPhase("results");
      onTrackBehavior?.({ type: "scan_manual_search", text: searchText.trim(), matchCount: result.matches.length });
    } catch {
      setErrorMsg("Search failed. Please try again.");
      setPhase("error");
    }
  }, [museumId, visitPlanId, effectiveTourLang, onTrackBehavior]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── QR scan ────────────────────────────────────────────────────────────────

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [manualCode, setManualCode] = useState("");
  const [showManual, setShowManual] = useState(false);

  const stopCamera = useCallback(() => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
  }, []);

  const startQrScan = useCallback(async () => {
    if (isOffline) {
      setErrorMsg(t.offline);
      setPhase("error");
      return;
    }
    // If BarcodeDetector is not available, go straight to manual code entry
    if (!hasBarcodeDetector) {
      setPhase("qr-scanning");
      setShowManual(true);
      return;
    }
    setPhase("qr-scanning");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 640 }, height: { ideal: 480 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      // Scan every 250ms
      scanIntervalRef.current = setInterval(scanQrFrame, 250);
    } catch {
      setErrorMsg(t.cameraError);
      setPhase("error");
    }
  }, [isOffline, t.offline, t.cameraError, hasBarcodeDetector]); // eslint-disable-line react-hooks/exhaustive-deps

  const resolveQrCode = useCallback(async (code: string) => {
    stopCamera();
    setPhase("processing");
    try {
      const params = new URLSearchParams({ code, museumId });
      if (visitPlanId) params.append("visitPlanId", visitPlanId);
      if (currentStopIndex !== undefined) params.append("currentStopIndex", String(currentStopIndex));

      const res = await fetch(`/api/museum/qr-anchor?${params}`, {
        signal: AbortSignal.timeout(10_000),
      });
      const data = await res.json();

      if (data.success && data.anchor) {
        setQrAnchor(data.anchor);
        setQrDirections(data.directionsToStops || []);
        setPhase("qr-success");
        onTrackBehavior?.({ type: "scan_qr_success", anchor: data.anchor.locationName });
      } else {
        setErrorMsg(t.qrNotRecognized);
        setPhase("error");
        onTrackBehavior?.({ type: "scan_qr_no_match", code });
      }
    } catch {
      setErrorMsg(t.qrNotRecognized);
      setPhase("error");
      onTrackBehavior?.({ type: "scan_qr_error", code });
    }
  }, [stopCamera, museumId, visitPlanId, currentStopIndex, t.qrNotRecognized, onTrackBehavior]);

  const scanQrFrame = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx || video.readyState !== video.HAVE_ENOUGH_DATA) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    if ("BarcodeDetector" in window) {
      try {
        // @ts-expect-error BarcodeDetector not yet in TS lib
        const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
        const barcodes = await detector.detect(imageData);
        if (barcodes.length > 0 && barcodes[0].rawValue) {
          await resolveQrCode(barcodes[0].rawValue);
        }
      } catch {
        // continue scanning
      }
    }
  }, [resolveQrCode]);

  // Cleanup camera on unmount or close
  useEffect(() => {
    if (!open) stopCamera();
    return () => stopCamera();
  }, [open, stopCamera]);

  // ── Match helpers ──────────────────────────────────────────────────────────

  const isAmbiguous = (result: ScanResult): boolean => {
    if (result.matches.length < 2) return false;
    const [a, b] = result.matches;
    return (a.confidence - b.confidence) < AMBIGUITY_GAP;
  };

  const isLowConfidence = (result: ScanResult): boolean => {
    if (result.matches.length === 0) return false;
    return result.matches[0].confidence < LOW_CONFIDENCE_THRESHOLD;
  };

  const findStopIndex = (match: ScanMatch): number => {
    return stops.findIndex((s) => s.id === match.id || s.title === match.title);
  };

  const cancelAutoNarrate = useCallback(() => {
    if (autoNarrateTimerRef.current) {
      clearTimeout(autoNarrateTimerRef.current);
      autoNarrateTimerRef.current = null;
    }
    setAutoNarrateMatch(null);
    onTrackBehavior?.({ type: "scan_auto_narrate_cancelled" });
  }, [onTrackBehavior]);

  const handleSelectMatch = (match: ScanMatch) => {
    cancelAutoNarrate(); // cancel any pending auto-narrate
    onTrackBehavior?.({ type: "scan_match_selected", matchId: match.id, matchType: match.type, confidence: match.confidence });
    onSpeak(match.description || match.title);
    onClose();
  };

  const handleJumpToStop = (match: ScanMatch) => {
    cancelAutoNarrate();
    const idx = findStopIndex(match);
    if (idx >= 0) {
      onTrackBehavior?.({ type: "scan_jump_to_stop", stopIndex: idx });
      onJumpToStop(idx);
      onClose();
    }
  };

  const handleSpeakDirections = () => {
    if (!qrAnchor) return;
    const nextDir = qrDirections.find((_, i) =>
      currentStopIndex === undefined ? i === 0 : i >= currentStopIndex,
    );
    const text = nextDir
      ? t.dirWithNext(qrAnchor.locationName, nextDir.direction, nextDir.sectionHint)
      : t.dirYouAreNear(qrAnchor.locationName);
    onSpeak(text);
    onTrackBehavior?.({ type: "scan_qr_speak_directions" });
  };

  const handleJumpNearestStop = () => {
    cancelAutoNarrate();
    const nextDir = qrDirections.find((_, i) =>
      currentStopIndex === undefined ? i === 0 : i >= currentStopIndex,
    );
    if (nextDir) {
      const idx = stops.findIndex((s) => s.id === nextDir.stopId || s.title === nextDir.stopTitle);
      if (idx >= 0) {
        onTrackBehavior?.({ type: "scan_qr_jump_stop", stopIndex: idx });
        onJumpToStop(idx);
        onClose();
      }
    }
  };

  // ── Confidence helpers ──────────────────────────────────────────────────────

  const confidenceColor = (c: number): string =>
    c >= 0.7 ? "text-emerald-600 dark:text-emerald-400" :
    c >= LOW_CONFIDENCE_THRESHOLD ? "text-amber-600 dark:text-amber-400" :
    "text-red-500 dark:text-red-400";

  const confidenceBg = (c: number): string =>
    c >= 0.7 ? "bg-emerald-500" :
    c >= LOW_CONFIDENCE_THRESHOLD ? "bg-amber-500" :
    "bg-red-500";

  const confidenceLabel = (c: number): string =>
    c >= 0.7 ? t.confidenceHigh :
    c >= LOW_CONFIDENCE_THRESHOLD ? t.confidenceMedium :
    t.confidenceLow;

  // ── Render ─────────────────────────────────────────────────────────────────

  if (!open) return null;

  const nextDir = qrDirections.find((_, i) =>
    currentStopIndex === undefined ? i === 0 : i >= currentStopIndex,
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 200, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 200, opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="bg-card rounded-t-2xl sm:rounded-2xl w-full max-w-md shadow-xl overflow-hidden max-h-[85vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* ── Header ─────────────────────────────────────────────── */}
            <div className="p-4 border-b border-border">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-serif text-lg text-foreground flex items-center gap-2">
                  <Scan className="w-5 h-5 text-[var(--terracotta)]" />
                  {t.title}
                </h3>
                <button
                  onClick={() => { cancelAutoNarrate(); onClose(); }}
                  className="p-2 -mr-2 rounded-full hover:bg-muted transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
                >
                  <X className="w-5 h-5 text-muted-foreground" />
                </button>
              </div>

              {/* Audio paused notice */}
              {wasSpeaking && phase === "pick" && (
                <div className="flex items-center gap-2 px-3 py-2 mb-3 rounded-lg bg-muted/60 text-xs text-muted-foreground">
                  <Pause className="w-3.5 h-3.5 shrink-0" />
                  {t.audioPaused}
                </div>
              )}

              {/* Mode tabs */}
              {(phase === "pick" || phase === "error") && (
                <div className="flex rounded-lg bg-muted p-1 gap-1">
                  <button
                    onClick={() => setMode("label")}
                    className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 ${
                      mode === "label"
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Camera className="w-4 h-4" />
                    {t.labelTab}
                  </button>
                  <button
                    onClick={() => setMode("qr")}
                    className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors flex items-center justify-center gap-1.5 ${
                      mode === "qr"
                        ? "bg-background text-foreground shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <QrCode className="w-4 h-4" />
                    {t.qrTab}
                  </button>
                </div>
              )}
            </div>

            {/* ── Content ────────────────────────────────────────────── */}
            <div className="flex-1 overflow-y-auto p-4">
              <AnimatePresence mode="wait">
                {/* ── PICK: Initial prompt ──────────────────────────── */}
                {phase === "pick" && mode === "label" && (
                  <motion.div
                    key="label-pick"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="flex flex-col items-center text-center py-6 gap-4"
                  >
                    <div className="w-20 h-20 rounded-full bg-[var(--terracotta)]/10 flex items-center justify-center">
                      <Camera className="w-10 h-10 text-[var(--terracotta)]" />
                    </div>
                    <div>
                      <p className="font-medium text-foreground mb-1">{t.takePhoto}</p>
                      <p className="text-sm text-muted-foreground">{t.photoTip}</p>
                    </div>

                    {/* Non-Latin script instructions */}
                    {isNonLatin && nonLatinInstructions[effectiveTourLang] && (
                      <div className="w-full p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40">
                        <p className="text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          {nonLatinInstructions[effectiveTourLang]}
                        </p>
                      </div>
                    )}

                    <Button
                      onClick={triggerLabelCapture}
                      className="w-full h-14 text-base rounded-xl bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
                    >
                      <Camera className="w-5 h-5 mr-2" />
                      {t.takePhoto}
                    </Button>

                    {/* Manual text entry toggle */}
                    <button
                      onClick={() => setShowManualEntry(true)}
                      className="text-xs text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2"
                    >
                      {t.manualEntry}
                    </button>

                    {showManualEntry && (
                      <div className="w-full flex gap-2">
                        <input
                          type="text"
                          value={manualTitle}
                          onChange={(e) => setManualTitle(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter" && manualTitle.trim()) handleManualSearch(manualTitle); }}
                          placeholder={t.manualEntryPlaceholder}
                          className="flex-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm"
                          dir={isNonLatin && effectiveTourLang === "he" ? "rtl" : "ltr"}
                          autoFocus
                        />
                        <Button
                          onClick={() => handleManualSearch(manualTitle)}
                          disabled={!manualTitle.trim()}
                          className="bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
                        >
                          {t.manualSearch}
                        </Button>
                      </div>
                    )}

                    <div className="text-xs text-muted-foreground/60 space-y-1">
                      <p>{t.tipClose}</p>
                      <p>{t.tipGlare}</p>
                    </div>
                  </motion.div>
                )}

                {phase === "pick" && mode === "qr" && (
                  <motion.div
                    key="qr-pick"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="flex flex-col items-center text-center py-6 gap-4"
                  >
                    <div className="w-20 h-20 rounded-full bg-[var(--sage)]/10 flex items-center justify-center">
                      <QrCode className="w-10 h-10 text-[var(--sage)]" />
                    </div>
                    <div>
                      <p className="font-medium text-foreground mb-1">{t.qrInstructions}</p>
                    </div>
                    <Button
                      onClick={startQrScan}
                      className="w-full h-14 text-base rounded-xl bg-[var(--sage)] hover:bg-[var(--sage)]/90 text-white"
                    >
                      <QrCode className="w-5 h-5 mr-2" />
                      {t.qrTab}
                    </Button>
                  </motion.div>
                )}

                {/* ── PROCESSING ────────────────────────────────────── */}
                {phase === "processing" && (
                  <motion.div
                    key="processing"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="flex flex-col items-center text-center py-12"
                  >
                    <Loader2 className="w-10 h-10 text-[var(--terracotta)] animate-spin mb-4" />
                    <p className="text-muted-foreground">{t.scanning}</p>
                  </motion.div>
                )}

                {/* ── OCR CONFIRMATION ──────────────────────────────── */}
                {phase === "confirm-ocr" && pendingOcrText && (
                  <motion.div
                    key="confirm-ocr"
                    initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    className="space-y-4"
                  >
                    <div className="text-center">
                      <p className="text-sm font-medium text-foreground mb-1">{t.ocrConfirmTitle}</p>
                    </div>

                    <div className="p-4 bg-muted/50 rounded-xl border border-border">
                      {editingOcrText ? (
                        <textarea
                          value={pendingOcrText}
                          onChange={(e) => setPendingOcrText(e.target.value)}
                          className="w-full bg-background rounded-lg border border-border p-3 text-sm text-foreground resize-none"
                          rows={3}
                          dir={isNonLatin && effectiveTourLang === "he" ? "rtl" : "ltr"}
                          autoFocus
                        />
                      ) : (
                        <p
                          className="text-sm text-foreground leading-relaxed"
                          dir={isNonLatin && effectiveTourLang === "he" ? "rtl" : "ltr"}
                        >
                          {pendingOcrText.substring(0, 300)}
                          {pendingOcrText.length > 300 && "…"}
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <Button
                        onClick={() => {
                          if (editingOcrText) {
                            setEditingOcrText(false);
                            handleManualSearch(pendingOcrText);
                          } else {
                            confirmOcrAndShowResults();
                          }
                        }}
                        className="w-full h-12 bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white rounded-xl"
                      >
                        <CheckCircle2 className="w-5 h-5 mr-2" />
                        {t.ocrConfirmYes}
                      </Button>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          onClick={() => setEditingOcrText(!editingOcrText)}
                          className="flex-1 h-10"
                        >
                          {t.ocrConfirmEdit}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => { setPhase("pick"); setScanResult(null); setPendingOcrText(""); setEditingOcrText(false); }}
                          className="flex-1 h-10"
                        >
                          {t.ocrConfirmNo}
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* ── LABEL RESULTS ─────────────────────────────────── */}
                {phase === "results" && scanResult && (
                  <motion.div
                    key="results"
                    initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                  >
                    {/* OCR preview (if text was found) */}
                    {scanResult.ocrText && (
                      <div className="mb-4 p-3 bg-muted/50 rounded-lg">
                        <p className="text-xs font-medium text-muted-foreground mb-1">
                          {language === "es" ? "Texto detectado" : language === "he" ? "טקסט שזוהה" : "Detected text"}
                        </p>
                        <p className="text-sm text-foreground line-clamp-2">{scanResult.ocrText.substring(0, 200)}</p>
                      </div>
                    )}

                    {scanResult.matches.length > 0 ? (
                      <>
                        {/* Header — contextual based on confidence/ambiguity */}
                        <div className="mb-3">
                          {isAmbiguous(scanResult) ? (
                            <>
                              <p className="text-sm font-medium text-foreground mb-1">{t.ambiguous}</p>
                              <p className="text-xs text-muted-foreground">{t.ambiguousTip}</p>
                            </>
                          ) : isLowConfidence(scanResult) ? (
                            <>
                              <div className="flex items-center gap-2 mb-1">
                                <HelpCircle className="w-4 h-4 text-orange-500 shrink-0" />
                                <p className="text-sm font-medium text-foreground">{t.lowConfidence}</p>
                              </div>
                              <p className="text-xs text-muted-foreground">{t.lowConfidenceTip}</p>
                            </>
                          ) : autoNarrateMatch ? (
                            <div className="flex items-center justify-between">
                              <p className="text-sm font-medium text-foreground">
                                {isKidsMode
                                  ? (language === "es" ? "🎯 \u00a1Creo que lo encontré!" : language === "he" ? "🎯 !אני חושב שמצאתי" : "🎯 I think I found it!")
                                  : t.matchFound}
                              </p>
                              <button
                                onClick={cancelAutoNarrate}
                                className="text-xs text-muted-foreground hover:text-foreground transition-colors underline underline-offset-2"
                              >
                                {t.cancelAutoNarrate}
                              </button>
                            </div>
                          ) : (
                            <p className="text-sm font-medium text-foreground">
                              {isKidsMode
                                ? (language === "es" ? "🎯 \u00a1Creo que lo encontré!" : language === "he" ? "🎯 !אני חושב שמצאתי" : "🎯 I think I found it!")
                                : t.matchFound}
                            </p>
                          )}
                        </div>

                        {/* Auto-narrate countdown banner */}
                        {autoNarrateMatch && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            className="mb-3 p-3 rounded-lg bg-[var(--terracotta)]/10 border border-[var(--terracotta)]/20 flex items-center gap-3"
                          >
                            <Loader2 className="w-4 h-4 text-[var(--terracotta)] animate-spin shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-foreground truncate">{autoNarrateMatch.title}</p>
                              <p className="text-xs text-muted-foreground">{t.autoNarrating}</p>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={cancelAutoNarrate}
                              className="shrink-0 h-8 text-xs"
                            >
                              <X className="w-3.5 h-3.5 mr-1" />
                              {t.cancelAutoNarrate}
                            </Button>
                          </motion.div>
                        )}

                        {/* Match cards */}
                        <div className="space-y-2">
                          {scanResult.matches.map((match, i) => {
                            const stopIdx = findStopIndex(match);
                            const isLow = match.confidence < LOW_CONFIDENCE_THRESHOLD;
                            const pct = Math.round(match.confidence * 100);
                            return (
                              <motion.div
                                key={`${match.type}-${match.id}`}
                                initial={{ opacity: 0, y: 8 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.08 }}
                                className={`rounded-xl border overflow-hidden ${
                                  isLow
                                    ? "border-orange-200 dark:border-orange-800/40 bg-orange-50/30 dark:bg-orange-900/10"
                                    : "border-border"
                                }`}
                              >
                                <div className="p-4">
                                  <div className="flex items-start justify-between mb-1">
                                    <h4 className="font-medium text-foreground">{match.title}</h4>
                                    {match.confidence >= 0.7 ? (
                                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5 ml-2" />
                                    ) : isLow ? (
                                      <HelpCircle className="w-4 h-4 text-orange-400 shrink-0 mt-0.5 ml-2" />
                                    ) : null}
                                  </div>

                                  {/* Confidence bar */}
                                  <div className="flex items-center gap-2 mb-2">
                                    <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                                      <div
                                        className={`h-full rounded-full transition-all ${confidenceBg(match.confidence)}`}
                                        style={{ width: `${pct}%` }}
                                      />
                                    </div>
                                    <span className={`text-[10px] font-medium tabular-nums ${confidenceColor(match.confidence)}`}>
                                      {pct}%
                                    </span>
                                  </div>
                                  <p className={`text-[10px] mb-2 ${confidenceColor(match.confidence)}`}>
                                    {confidenceLabel(match.confidence)}
                                  </p>

                                  {match.context && (
                                    <p className="text-xs text-muted-foreground mb-2">{match.context}</p>
                                  )}
                                  <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
                                    {match.description}
                                  </p>
                                  <div className="flex gap-2">
                                    <Button
                                      size="sm"
                                      onClick={() => handleSelectMatch(match)}
                                      className={`flex-1 h-10 text-sm ${
                                        isLow
                                          ? "bg-muted text-foreground hover:bg-muted/80"
                                          : "bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
                                      }`}
                                    >
                                      <Volume2 className="w-4 h-4 mr-1.5" />
                                      {t.hearAbout}
                                    </Button>
                                    {stopIdx >= 0 && (
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => handleJumpToStop(match)}
                                        className="h-10 text-sm"
                                      >
                                        <CornerDownRight className="w-4 h-4 mr-1.5" />
                                        {t.jumpToStop}
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              </motion.div>
                            );
                          })}
                        </div>

                        {/* Retry button */}
                        <button
                          onClick={() => { cancelAutoNarrate(); setPhase("pick"); setScanResult(null); }}
                          className="w-full mt-3 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                        >
                          {t.retry}
                        </button>
                      </>
                    ) : (
                      /* ── No matches ─────────────────────────── */
                      <div className="py-6 space-y-4">
                        <div className="text-center">
                          <p className="text-sm font-medium text-foreground mb-2">
                            {isKidsMode
                              ? (language === "es" ? "🤷 \u00a1No pude descubrirlo!" : language === "he" ? "🤷 !לא הצלחתי להבין" : "🤷 I couldn\u2019t figure this one out!")
                              : t.noMatch}
                          </p>
                        </div>

                        {/* Helpful suggestions */}
                        <div className="space-y-2 max-w-xs mx-auto">
                          <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/50">
                            <Camera className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                            <p className="text-xs text-muted-foreground">{t.noMatchArtwork}</p>
                          </div>
                          <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/50">
                            <Scan className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                            <p className="text-xs text-muted-foreground">{t.noMatchTitle}</p>
                          </div>
                          <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/50">
                            <HelpCircle className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                            <p className="text-xs text-muted-foreground">{t.tipAsk}</p>
                          </div>
                        </div>

                        {/* Manual title entry fallback */}
                        <div className="pt-2 space-y-2">
                          <p className="text-xs text-muted-foreground text-center">{t.noMatchType}</p>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={manualTitle}
                              onChange={(e) => setManualTitle(e.target.value)}
                              onKeyDown={(e) => { if (e.key === "Enter" && manualTitle.trim()) handleManualSearch(manualTitle); }}
                              placeholder={t.manualEntryPlaceholder}
                              className="flex-1 px-3 py-2.5 rounded-lg border border-border bg-background text-sm"
                              dir={isNonLatin && effectiveTourLang === "he" ? "rtl" : "ltr"}
                            />
                            <Button
                              onClick={() => handleManualSearch(manualTitle)}
                              disabled={!manualTitle.trim()}
                              className="bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
                            >
                              {t.manualSearch}
                            </Button>
                          </div>
                        </div>

                        <Button
                          onClick={() => { setPhase("pick"); setScanResult(null); setManualTitle(""); }}
                          variant="outline"
                          className="w-full"
                        >
                          {t.retry}
                        </Button>
                      </div>
                    )}
                  </motion.div>
                )}

                {/* ── QR SCANNING (live camera) ────────────────────── */}
                {phase === "qr-scanning" && (
                  <motion.div
                    key="qr-scanning"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="flex flex-col"
                  >
                    {/* Camera viewport — only when BarcodeDetector is available */}
                    {hasBarcodeDetector && (
                      <div className="relative bg-black rounded-xl overflow-hidden aspect-[4/3] mb-4">
                        <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
                        <canvas ref={canvasRef} className="hidden" />
                        {/* Scanning frame overlay */}
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="w-48 h-48 border-2 border-white/40 rounded-lg relative">
                            <div className="absolute top-0 left-0 w-6 h-6 border-t-3 border-l-3 border-[var(--sage)] rounded-tl-md" />
                            <div className="absolute top-0 right-0 w-6 h-6 border-t-3 border-r-3 border-[var(--sage)] rounded-tr-md" />
                            <div className="absolute bottom-0 left-0 w-6 h-6 border-b-3 border-l-3 border-[var(--sage)] rounded-bl-md" />
                            <div className="absolute bottom-0 right-0 w-6 h-6 border-b-3 border-r-3 border-[var(--sage)] rounded-br-md" />
                            <motion.div
                              animate={{ y: [0, 176, 0] }}
                              transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                              className="absolute left-1 right-1 h-0.5 bg-[var(--sage)]/60"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* BarcodeDetector not supported notice */}
                    {!hasBarcodeDetector && (
                      <div className="mb-4 p-4 bg-muted/50 rounded-lg text-center">
                        <AlertCircle className="w-6 h-6 text-muted-foreground mx-auto mb-2" />
                        <p className="text-sm text-muted-foreground">{t.qrNotSupported}</p>
                      </div>
                    )}

                    {/* Manual code entry — always available, auto-shown when no BarcodeDetector */}
                    {showManual || !hasBarcodeDetector ? (
                      <div className="flex gap-2 mb-2">
                        <input
                          type="text"
                          value={manualCode}
                          onChange={(e) => setManualCode(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter" && manualCode.trim()) resolveQrCode(manualCode.trim()); }}
                          placeholder="e.g. QR-001"
                          className="flex-1 px-3 py-2 rounded-lg border border-border bg-background text-sm"
                          autoFocus={!hasBarcodeDetector}
                        />
                        <Button onClick={() => { if (manualCode.trim()) resolveQrCode(manualCode.trim()); }} disabled={!manualCode.trim()}>
                          {language === "es" ? "Ir" : language === "he" ? "עבור" : "Go"}
                        </Button>
                      </div>
                    ) : (
                      <Button variant="outline" onClick={() => setShowManual(true)} className="mb-2 text-sm">
                        <QrCode className="w-4 h-4 mr-2" />
                        {t.typeCode}
                      </Button>
                    )}
                  </motion.div>
                )}

                {/* ── QR SUCCESS ────────────────────────────────────── */}
                {phase === "qr-success" && qrAnchor && (
                  <motion.div
                    key="qr-success"
                    initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    className="space-y-4"
                  >
                    {/* Location card */}
                    <Card className="bg-[var(--sage)]/5 border-[var(--sage)]/20">
                      <CardContent className="p-4">
                        <div className="flex items-start gap-3">
                          <MapPin className="w-5 h-5 text-[var(--sage)] shrink-0 mt-0.5" />
                          <div>
                            <p className="text-xs text-muted-foreground">{t.youAreNear}</p>
                            <p className="text-lg font-medium text-foreground">{qrAnchor.locationName}</p>
                            {qrAnchor.locationHint && (
                              <p className="text-sm text-muted-foreground mt-0.5">{qrAnchor.locationHint}</p>
                            )}
                            <p className="text-xs text-muted-foreground mt-1">{t.floor} {qrAnchor.floor}</p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Direction to next stop */}
                    {nextDir && (
                      <Card>
                        <CardContent className="p-4">
                          <div className="flex items-start gap-3">
                            <Navigation className="w-5 h-5 text-[var(--terracotta)] shrink-0 mt-0.5" />
                            <div className="flex-1">
                              <p className="text-foreground">{nextDir.direction}</p>
                              <div className="flex items-center gap-2 mt-2">
                                <ArrowRight className="w-4 h-4 text-muted-foreground" />
                                <span className="text-sm font-medium text-foreground">{nextDir.stopTitle}</span>
                                <span className="text-xs text-muted-foreground">~{nextDir.estimatedMinutes} min</span>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    )}

                    {/* Actions */}
                    <div className="space-y-2 pt-2">
                      <Button
                        onClick={handleSpeakDirections}
                        className="w-full h-12 bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
                      >
                        <Volume2 className="w-5 h-5 mr-2" />
                        {t.hearDirections}
                      </Button>
                      {nextDir && (
                        <Button
                          variant="outline"
                          onClick={handleJumpNearestStop}
                          className="w-full h-12"
                        >
                          <CornerDownRight className="w-5 h-5 mr-2" />
                          {t.jumpNearest}
                        </Button>
                      )}
                      <Button variant="ghost" onClick={onClose} className="w-full h-10 text-muted-foreground">
                        {t.gotIt}
                      </Button>
                    </div>
                  </motion.div>
                )}

                {/* ── ERROR ─────────────────────────────────────────── */}
                {phase === "error" && (
                  <motion.div
                    key="error"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="flex flex-col items-center text-center py-8"
                  >
                    <div className="w-14 h-14 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center mb-4">
                      <AlertCircle className="w-7 h-7 text-orange-600 dark:text-orange-400" />
                    </div>
                    <p className="text-sm font-medium text-foreground mb-1">{errorMsg}</p>
                    {isOffline && <p className="text-xs text-muted-foreground mb-4">{t.offlineTip}</p>}
                    <Button
                      variant="outline"
                      onClick={() => setPhase("pick")}
                      className="mt-2"
                    >
                      {t.retry}
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Hidden file input for label capture */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileChange}
              className="hidden"
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

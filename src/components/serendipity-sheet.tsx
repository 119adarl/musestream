"use client";

/**
 * =============================================================================
 * SERENDIPITY SHEET — "Scan Anything" Discovery UI
 * =============================================================================
 *
 * A bottom-sheet overlay that surfaces when a visitor scans an artwork NOT on
 * their tour. Replaces the standard ScanSheet results when the serendipity
 * engine finds a match.
 *
 * UX flow:
 *   1. Visitor scans artwork with camera
 *   2. If the artwork is NOT on the tour → SerendipitySheet opens
 *   3. Shows: "Great find!" header + artwork info + narration
 *   4. Auto-speaks the 30-second narration via neural TTS
 *   5. Offers: "Add to your tour?" with smart insertion
 *   6. Shows provenance badge + source citation
 *
 * Voice rules: NO browser TTS. All audio through onSpeak → neural pipeline.
 *
 * =============================================================================
 */

import type { Language } from "@/lib/i18n/languages";
import React, { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Volume2,
  Plus,
  X,
  MapPin,
  Star,
  CheckCircle2,
  Loader2,
  ExternalLink,
  Pause,
  Camera,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { RecognizedArtwork, SerendipityNarration, TourInsertionOffer } from "@/lib/serendipity-engine";

// =============================================================================
// LOCALIZED COPY
// =============================================================================

const T = {
  en: {
    greatFind: "Great find!",
    onYourTour: "This is on your tour",
    jumpToStop: "Jump to this stop",
    hearNarration: "Hear the story",
    addToTour: "Add to your tour",
    addedToTour: "Added to your tour!",
    insertReason: (reason: string) => reason,
    extraMinutes: (min: number) => `+${min} min to your tour`,
    notRecognized: "I couldn't identify this one",
    notRecognizedTip: "Try getting closer to the label, or ask me directly.",
    tryAgain: "Scan again",
    close: "Close",
    confidence: {
      high: "Strong match",
      medium: "Likely match",
      low: "Best guess",
    },
    provenance: {
      "museum-verified": "Museum verified",
      "curated-verified": "Curated & verified",
      "web-sourced": "Web sourced",
      "general-context": "General context",
    },
    scanAnything: "Scan any artwork",
    scanTip: "Point your camera at any artwork — even one not on your tour.",
    speaking: "Speaking...",
    cancel: "Cancel",
    audioPaused: "Audio paused while scanning",
  },
  es: {
    greatFind: "¡Gran hallazgo!",
    onYourTour: "Esto está en tu tour",
    jumpToStop: "Ir a esta parada",
    hearNarration: "Escucha la historia",
    addToTour: "Añadir a tu tour",
    addedToTour: "¡Añadido a tu tour!",
    insertReason: (reason: string) => reason,
    extraMinutes: (min: number) => `+${min} min a tu tour`,
    notRecognized: "No pude identificar esto",
    notRecognizedTip: "Intenta acercarte más a la etiqueta, o pregúntame directamente.",
    tryAgain: "Escanear de nuevo",
    close: "Cerrar",
    confidence: {
      high: "Coincidencia fuerte",
      medium: "Coincidencia probable",
      low: "Mejor suposición",
    },
    provenance: {
      "museum-verified": "Verificado por museo",
      "curated-verified": "Curado y verificado",
      "web-sourced": "Fuente web",
      "general-context": "Contexto general",
    },
    scanAnything: "Escanea cualquier obra",
    scanTip: "Apunta tu cámara a cualquier obra — incluso las que no están en tu tour.",
    speaking: "Hablando...",
    cancel: "Cancelar",
    audioPaused: "Audio en pausa durante el escaneo",
  },
  he: {
    greatFind: "!מציאה מעולה",
    onYourTour: "זה בסיור שלך",
    jumpToStop: "קפוץ לתחנה הזו",
    hearNarration: "שמע את הסיפור",
    addToTour: "הוסף לסיור שלך",
    addedToTour: "!נוסף לסיור שלך",
    insertReason: (reason: string) => reason,
    extraMinutes: (min: number) => `+${min} דק' לסיור`,
    notRecognized: "לא הצלחתי לזהות את זה",
    notRecognizedTip: "נסה להתקרב לתווית, או פשוט שאל אותי.",
    tryAgain: "סרוק שוב",
    close: "סגור",
    confidence: {
      high: "התאמה חזקה",
      medium: "התאמה סבירה",
      low: "ניחוש מושכל",
    },
    provenance: {
      "museum-verified": "מאומת ע\"י המוזיאון",
      "curated-verified": "אוצר ומאומת",
      "web-sourced": "מקור אינטרנטי",
      "general-context": "הקשר כללי",
    },
    scanAnything: "סרוק כל יצירה",
    scanTip: "כוון את המצלמה לכל יצירה — גם כאלה שלא בסיור שלך.",
    speaking: "...מדבר",
    cancel: "ביטול",
    audioPaused: "השמע מושהה בזמן הסריקה",
  },
} as const;
type Lang = keyof typeof T;

// =============================================================================
// PROPS
// =============================================================================

export interface SerendipitySheetProps {
  open: boolean;
  onClose: () => void;
  /** Museum ID */
  museumId: string;
  /** Neural TTS speak function */
  onSpeak: (text: string) => void;
  /** Jump to a specific stop */
  onJumpToStop: (index: number) => void;
  /** Apply tour insertion — called when user accepts "Add to tour" */
  onInsertStop: (insertAfterIndex: number, narration: SerendipityNarration) => void;
  /** Track analytics */
  onTrackBehavior?: (event: { type: string; [key: string]: unknown }) => void;
  /** Tour stop titles/IDs for detecting "already on tour" */
  tourStops?: Array<{ id: string; title: string; sectionHint: string }>;
  /** Current visit plan (for insertion calculation) */
  visitPlanJson?: string;
  /** Current stop index */
  currentStopIndex?: number;
  /** UI language */
  language?: string;
  /** Was guide speaking when scan opened? */
  wasSpeaking?: boolean;
}

// =============================================================================
// COMPONENT
// =============================================================================

type Phase = "capture" | "processing" | "found" | "not-found" | "added" | "error";

export function SerendipitySheet({
  open,
  onClose,
  museumId,
  onSpeak,
  onJumpToStop,
  onInsertStop,
  onTrackBehavior,
  tourStops = [],
  visitPlanJson,
  currentStopIndex = 0,
  language = "en",
  wasSpeaking = false,
}: SerendipitySheetProps) {
  const t = T[(language in T ? language : "en") as Lang];

  const [phase, setPhase] = useState<Phase>("capture");
  const [artwork, setArtwork] = useState<RecognizedArtwork | null>(null);
  const [narration, setNarration] = useState<SerendipityNarration | null>(null);
  const [insertionOffer, setInsertionOffer] = useState<TourInsertionOffer | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reset on open
  useEffect(() => {
    if (open) {
      setPhase("capture");
      setArtwork(null);
      setNarration(null);
      setInsertionOffer(null);
      setIsSpeaking(false);
      setErrorMsg("");
      onTrackBehavior?.({ type: "serendipity_opened" });
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Capture ──
  const triggerCapture = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  // ── Handle image file ──
  const handleFile = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhase("processing");
    setErrorMsg("");

    try {
      const formData = new FormData();
      formData.append("image", file);
      formData.append("museumId", museumId);
      formData.append("language", language);
      formData.append("currentStopIndex", String(currentStopIndex));

      if (tourStops.length > 0) {
        formData.append("tourStops", JSON.stringify(tourStops));
      }
      if (visitPlanJson) {
        formData.append("visitPlan", visitPlanJson);
      }

      const res = await fetch("/api/scan/recognize", {
        method: "POST",
        body: formData,
        signal: AbortSignal.timeout(25_000),
      });

      if (res.status === 429) {
        setErrorMsg("Too many scans. Please wait a moment.");
        setPhase("error");
        return;
      }

      const data = await res.json();

      if (!data.success) {
        setErrorMsg(data.error || "Recognition failed");
        setPhase("error");
        return;
      }

      if (data.artwork) {
        setArtwork(data.artwork);
        setNarration(data.narration);
        setInsertionOffer(data.insertionOffer);
        setPhase("found");

        onTrackBehavior?.({
          type: "serendipity_found",
          artworkId: data.artwork.id,
          title: data.artwork.title,
          confidence: data.artwork.confidence,
          isOnTour: data.artwork.isOnTour,
          source: data.artwork.recognitionSource,
        });
      } else {
        setPhase("not-found");
        onTrackBehavior?.({ type: "serendipity_not_found", ocrText: data.ocrText });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Scan failed");
      setPhase("error");
      onTrackBehavior?.({ type: "serendipity_error", error: String(err) });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }, [museumId, language, currentStopIndex, tourStops, visitPlanJson, onTrackBehavior]);

  // ── Speak narration ──
  const handleSpeak = useCallback(() => {
    if (!narration) return;
    setIsSpeaking(true);
    onSpeak(narration.spokenText);
    onTrackBehavior?.({ type: "serendipity_speak", artworkId: artwork?.id });
    // Reset speaking state after estimated duration
    setTimeout(() => setIsSpeaking(false), 35_000);
  }, [narration, artwork, onSpeak, onTrackBehavior]);

  // ── Add to tour ──
  const handleAddToTour = useCallback(() => {
    if (!insertionOffer || !narration) return;
    onInsertStop(insertionOffer.insertAfterIndex, narration);
    setPhase("added");
    onTrackBehavior?.({
      type: "serendipity_added_to_tour",
      artworkId: artwork?.id,
      insertAfterIndex: insertionOffer.insertAfterIndex,
    });
  }, [insertionOffer, narration, artwork, onInsertStop, onTrackBehavior]);

  // ── Jump to stop (if already on tour) ──
  const handleJumpToStop = useCallback(() => {
    if (artwork?.tourStopIndex !== undefined) {
      onJumpToStop(artwork.tourStopIndex);
      onClose();
    }
  }, [artwork, onJumpToStop, onClose]);

  // ── Confidence badge color ──
  const confidenceColor = (c: number) =>
    c >= 0.7 ? "text-emerald-600 dark:text-emerald-400" :
    c >= 0.4 ? "text-amber-600 dark:text-amber-400" :
    "text-orange-500 dark:text-orange-400";

  const confidenceLabel = (c: number) =>
    c >= 0.7 ? t.confidence.high :
    c >= 0.4 ? t.confidence.medium :
    t.confidence.low;

  if (!open) return null;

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
            className="bg-card rounded-t-2xl sm:rounded-2xl w-full max-w-md shadow-xl overflow-hidden max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* ── Header ── */}
            <div className="p-4 border-b border-border">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-lg text-foreground flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" />
                  {t.scanAnything}
                </h3>
                <button
                  onClick={onClose}
                  className="p-2 -mr-2 rounded-full hover:bg-muted transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
                >
                  <X className="w-5 h-5 text-muted-foreground" />
                </button>
              </div>
              {wasSpeaking && phase === "capture" && (
                <div className="flex items-center gap-2 px-3 py-2 mt-2 rounded-lg bg-muted/60 text-xs text-muted-foreground">
                  <Pause className="w-3.5 h-3.5 shrink-0" />
                  {t.audioPaused}
                </div>
              )}
            </div>

            {/* ── Content ── */}
            <div className="flex-1 overflow-y-auto p-4">
              <AnimatePresence mode="wait">
                {/* ── CAPTURE: Initial prompt ── */}
                {phase === "capture" && (
                  <motion.div
                    key="capture"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="flex flex-col items-center text-center py-6 gap-4"
                  >
                    <div className="w-20 h-20 rounded-full bg-amber-500/10 flex items-center justify-center">
                      <Camera className="w-10 h-10 text-amber-500" />
                    </div>
                    <div>
                      <p className="font-medium text-foreground mb-1">{t.scanAnything}</p>
                      <p className="text-sm text-muted-foreground">{t.scanTip}</p>
                    </div>
                    <Button
                      onClick={triggerCapture}
                      className="w-full h-14 text-base rounded-xl bg-amber-500 hover:bg-amber-600 text-white"
                    >
                      <Camera className="w-5 h-5 mr-2" />
                      {t.scanAnything}
                    </Button>
                  </motion.div>
                )}

                {/* ── PROCESSING ── */}
                {phase === "processing" && (
                  <motion.div
                    key="processing"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="flex flex-col items-center text-center py-12"
                  >
                    <Loader2 className="w-10 h-10 text-amber-500 animate-spin mb-4" />
                    <p className="text-muted-foreground">
                      {language === "es" ? "Identificando la obra..." : language === "he" ? "...מזהה את היצירה" : "Identifying the artwork..."}
                    </p>
                  </motion.div>
                )}

                {/* ── FOUND: Artwork recognized ── */}
                {phase === "found" && artwork && narration && (
                  <motion.div
                    key="found"
                    initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    className="space-y-4"
                  >
                    {/* Discovery header */}
                    <div className="text-center">
                      <motion.div
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: "spring", damping: 15 }}
                        className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 rounded-full px-4 py-2 mb-3"
                      >
                        <Sparkles className="w-4 h-4 text-amber-500" />
                        <span className="text-sm font-medium text-amber-700 dark:text-amber-300">
                          {t.greatFind}
                        </span>
                      </motion.div>
                    </div>

                    {/* Artwork card */}
                    <Card className="overflow-hidden">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex-1 min-w-0">
                            <h4 className="font-serif text-lg font-medium text-foreground leading-snug">
                              {artwork.title}
                            </h4>
                            {artwork.artist && (
                              <p className="text-sm text-muted-foreground mt-0.5">
                                {artwork.artist}{artwork.date ? `, ${artwork.date}` : ""}
                              </p>
                            )}
                          </div>
                          <div className={`flex items-center gap-1 shrink-0 ml-3 ${confidenceColor(artwork.confidence)}`}>
                            <Star className="w-3.5 h-3.5" />
                            <span className="text-xs font-medium">{confidenceLabel(artwork.confidence)}</span>
                          </div>
                        </div>

                        {/* Location */}
                        {artwork.gallery && (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span>{artwork.gallery}{artwork.floor ? ` • ${artwork.floor}` : ""}</span>
                          </div>
                        )}

                        {/* Medium */}
                        {artwork.medium && (
                          <p className="text-xs text-muted-foreground/70 mt-1 italic">{artwork.medium}</p>
                        )}

                        {/* Provenance badge */}
                        <div className="mt-3 flex items-center gap-2">
                          <span className="text-[10px] uppercase tracking-wide text-muted-foreground/60 bg-muted/60 px-2 py-0.5 rounded-full">
                            {t.provenance[artwork.provenance as keyof typeof t.provenance] || artwork.provenance}
                          </span>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Narration text */}
                    <div className="bg-muted/30 rounded-xl p-4">
                      <p className="text-sm text-foreground leading-relaxed">
                        {narration.spokenText}
                      </p>
                      <p className="text-[10px] text-muted-foreground/50 mt-2">
                        {narration.sourceCitation}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="space-y-2 pt-1">
                      {/* Already on tour → Jump */}
                      {artwork.isOnTour && artwork.tourStopIndex !== undefined ? (
                        <>
                          <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400 mb-2">
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{t.onYourTour}</span>
                          </div>
                          <Button
                            onClick={handleJumpToStop}
                            className="w-full h-12 bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
                          >
                            {t.jumpToStop}
                          </Button>
                        </>
                      ) : (
                        <>
                          {/* Hear narration */}
                          <Button
                            onClick={handleSpeak}
                            disabled={isSpeaking}
                            className="w-full h-12 bg-[var(--terracotta)] hover:bg-[var(--terracotta)]/90 text-white"
                          >
                            {isSpeaking ? (
                              <>
                                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                                {t.speaking}
                              </>
                            ) : (
                              <>
                                <Volume2 className="w-5 h-5 mr-2" />
                                {t.hearNarration}
                              </>
                            )}
                          </Button>

                          {/* Add to tour */}
                          {insertionOffer?.canInsert && (
                            <Button
                              onClick={handleAddToTour}
                              variant="outline"
                              className="w-full h-12 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30"
                            >
                              <Plus className="w-5 h-5 mr-2" />
                              {t.addToTour}
                              <span className="ml-auto text-xs text-muted-foreground">
                                {t.extraMinutes(insertionOffer.newStop.durationMin || 3)}
                              </span>
                            </Button>
                          )}
                        </>
                      )}

                      {/* Scan again */}
                      <button
                        onClick={() => setPhase("capture")}
                        className="w-full py-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {t.tryAgain}
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* ── ADDED: Tour insertion confirmed ── */}
                {phase === "added" && (
                  <motion.div
                    key="added"
                    initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
                    className="flex flex-col items-center text-center py-8 gap-4"
                  >
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: "spring", damping: 10, delay: 0.1 }}
                      className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center"
                    >
                      <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
                    </motion.div>
                    <div>
                      <p className="font-medium text-foreground text-lg">{t.addedToTour}</p>
                      {insertionOffer && (
                        <p className="text-sm text-muted-foreground mt-1">
                          {t.insertReason(insertionOffer.reason)}
                        </p>
                      )}
                    </div>
                    <Button onClick={onClose} variant="outline" className="mt-2">
                      {t.close}
                    </Button>
                  </motion.div>
                )}

                {/* ── NOT FOUND ── */}
                {phase === "not-found" && (
                  <motion.div
                    key="not-found"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="flex flex-col items-center text-center py-8 gap-3"
                  >
                    <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center">
                      <Camera className="w-7 h-7 text-muted-foreground" />
                    </div>
                    <p className="font-medium text-foreground">{t.notRecognized}</p>
                    <p className="text-sm text-muted-foreground max-w-xs">{t.notRecognizedTip}</p>
                    <Button
                      onClick={() => setPhase("capture")}
                      variant="outline"
                      className="mt-2"
                    >
                      {t.tryAgain}
                    </Button>
                  </motion.div>
                )}

                {/* ── ERROR ── */}
                {phase === "error" && (
                  <motion.div
                    key="error"
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                    className="flex flex-col items-center text-center py-8 gap-3"
                  >
                    <p className="text-sm font-medium text-foreground">{errorMsg}</p>
                    <Button
                      onClick={() => setPhase("capture")}
                      variant="outline"
                      className="mt-2"
                    >
                      {t.tryAgain}
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Hidden file input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFile}
              className="hidden"
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic,
  MicOff,
  Loader2,
  Send,
  Keyboard,
  Play,
  MessageCircle,
  X,
  HelpCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useVoiceInput } from "@/hooks/use-voice-input";

interface QAOverlayProps {
  visible: boolean;
  isProcessing: boolean;
  lastAnswer: string | null;
  currentStopTitle: string;
  language: string;
  onSubmitQuestion: (question: string) => Promise<void>;
  onResume: () => void;
  onClose: () => void;
}

const T = {
  en: {
    title: "Ask your guide",
    placeholder: "Type your question...",
    voiceHint: "Tap to speak",
    typeHint: "or type your question",
    listening: "Listening...",
    thinking: "Your guide is thinking...",
    answerLabel: "Your guide says",
    resume: "Continue the tour",
    askMore: "Ask another question",
    close: "Close",
  },
  es: {
    title: "Pregunta a tu guía",
    placeholder: "Escribe tu pregunta...",
    voiceHint: "Toca para hablar",
    typeHint: "o escribe tu pregunta",
    listening: "Escuchando...",
    thinking: "Tu guía está pensando...",
    answerLabel: "Tu guía dice",
    resume: "Continuar el tour",
    askMore: "Hacer otra pregunta",
    close: "Cerrar",
  },
  he: {
    title: "שאל את המדריך",
    placeholder: "...כתוב את השאלה שלך",
    voiceHint: "לחץ כדי לדבר",
    typeHint: "או כתוב את השאלה שלך",
    listening: "...מקשיב",
    thinking: "...המדריך שלך חושב",
    answerLabel: "המדריך שלך אומר",
    resume: "המשך בסיור",
    askMore: "שאל שאלה נוספת",
    close: "סגור",
  },
} as const;
type Lang = keyof typeof T;

export function QAOverlay({
  visible,
  isProcessing,
  lastAnswer,
  currentStopTitle,
  language,
  onSubmitQuestion,
  onResume,
  onClose,
}: QAOverlayProps) {
  const t = T[(language in T ? language : "en") as Lang];
  const isRTL = language === "he";

  const {
    state: voiceState,
    isAvailable: voiceAvailable,
    transcript,
    startListening,
    stopListening,
  } = useVoiceInput();

  const [mode, setMode] = useState<"input" | "answered">("input");
  const [textQuestion, setTextQuestion] = useState("");
  // Whether the current voice capture was started from this overlay.
  const isListeningRef = useRef(false);
  const textInputRef = useRef<HTMLInputElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);

  const submitQuestion = async (text: string) => {
    if (!text.trim() || isProcessing) return;
    await onSubmitQuestion(text);
  };

  const handleSubmit = async (text: string) => {
    if (!text.trim() || isProcessing) return;
    setTextQuestion("");
    await submitQuestion(text);
  };

  // Reset state when the overlay opens, and switch to "answered" when an
  // answer arrives. Both are adjusted during render from the previous props.
  const [prevVisible, setPrevVisible] = useState<boolean | null>(null);
  const [prevAnswer, setPrevAnswer] = useState<string | null | undefined>(undefined);
  const [prevProcessing, setPrevProcessing] = useState<boolean | null>(null);
  if (prevVisible !== visible || prevAnswer !== lastAnswer || prevProcessing !== isProcessing) {
    const visibilityChanged = prevVisible !== visible;
    const answerChanged = prevAnswer !== lastAnswer || prevProcessing !== isProcessing;
    setPrevVisible(visible);
    setPrevAnswer(lastAnswer);
    setPrevProcessing(isProcessing);
    if (visibilityChanged && visible) {
      setMode("input");
      setTextQuestion("");
    }
    if (answerChanged && lastAnswer && isProcessing === false) {
      setMode("answered");
    }
  }

  // Stop any in-flight voice capture when the overlay opens or closes
  useEffect(() => {
    if (visible) {
      isListeningRef.current = false;
    } else if (voiceState === "listening") {
      stopListening();
    }
  }, [visible]);

  // Auto-scroll to answer
  useEffect(() => {
    if (mode === "answered" && answerRef.current) {
      answerRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [mode]);

  // Auto-submit voice transcript
  useEffect(() => {
    if (transcript && voiceState === "idle" && transcript.trim().length > 1 && isListeningRef.current) {
      isListeningRef.current = false;
      // Voice path: the text field is not in use, so nothing to clear.
      void submitQuestion(transcript.trim());
    }
  }, [transcript, voiceState]);

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (textQuestion.trim()) handleSubmit(textQuestion.trim());
  };

  const handleVoiceTap = async () => {
    if (voiceState === "listening") {
      stopListening();
      if (transcript.trim()) {
        isListeningRef.current = false;
        handleSubmit(transcript.trim());
      }
    } else {
      isListeningRef.current = true;
      await startListening();
    }
  };

  const handleAskMore = useCallback(() => {
    setMode("input");
    setTextQuestion("");
    setTimeout(() => textInputRef.current?.focus(), 200);
  }, []);

  if (!visible) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[85] bg-background flex flex-col"
      dir={isRTL ? "rtl" : "ltr"}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-12 pb-4 safe-area-top">
        <div className="flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-[var(--sage)]" />
          <h2 className="font-serif text-xl text-foreground">{t.title}</h2>
        </div>
        <button
          onClick={onClose}
          className="p-2 rounded-full hover:bg-muted transition-colors"
          aria-label={t.close}
        >
          <X className="w-5 h-5 text-muted-foreground" />
        </button>
      </div>

      {/* Stop context */}
      {currentStopTitle && (
        <p className="px-5 text-xs text-muted-foreground mb-4">
          {language === "es" ? "Sobre" : language === "he" ? "לגבי" : "About"}{" "}
          <span className="font-medium text-foreground">{currentStopTitle}</span>
        </p>
      )}

      {/* Main content */}
      <div className="flex-1 overflow-y-auto px-5 pb-4">
        <AnimatePresence mode="wait">
          {/* ── INPUT MODE ── */}
          {mode === "input" && !isProcessing && (
            <motion.div
              key="input"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="space-y-6"
            >
              {/* Voice button */}
              {voiceAvailable && (
                <button
                  onClick={handleVoiceTap}
                  className={`w-full flex flex-col items-center gap-3 py-8 rounded-2xl border-2 border-dashed transition-all ${
                    voiceState === "listening"
                      ? "border-[var(--terracotta)] bg-[var(--terracotta)]/5"
                      : "border-border hover:border-[var(--sage)] hover:bg-muted/30"
                  }`}
                >
                  {voiceState === "listening" ? (
                    <>
                      <motion.div
                        animate={{ scale: [1, 1.3, 1] }}
                        transition={{ duration: 1, repeat: Infinity }}
                        className="w-16 h-16 rounded-full bg-[var(--terracotta)]/10 flex items-center justify-center"
                      >
                        <Mic className="w-8 h-8 text-[var(--terracotta)]" />
                      </motion.div>
                      <span className="text-sm font-medium text-[var(--terracotta)]">
                        {t.listening}
                      </span>
                      {transcript && (
                        <p className="text-sm text-foreground/70 px-4 text-center italic">
                          &ldquo;{transcript}&rdquo;
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="w-16 h-16 rounded-full bg-[var(--sage)]/10 flex items-center justify-center">
                        <Mic className="w-8 h-8 text-[var(--sage)]" />
                      </div>
                      <span className="text-sm font-medium text-muted-foreground">
                        {t.voiceHint}
                      </span>
                    </>
                  )}
                </button>
              )}

              {/* Divider */}
              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-border" />
                <span className="text-xs text-muted-foreground">
                  {voiceAvailable ? t.typeHint : t.placeholder}
                </span>
                <div className="flex-1 h-px bg-border" />
              </div>

              {/* Text input */}
              <form onSubmit={handleTextSubmit} className="flex items-center gap-2">
                <div className="flex-1 flex items-center gap-2 bg-muted/40 border border-border rounded-xl px-4 py-3">
                  <Keyboard className="w-4 h-4 text-muted-foreground shrink-0" />
                  <input
                    ref={textInputRef}
                    type="text"
                    value={textQuestion}
                    onChange={(e) => setTextQuestion(e.target.value)}
                    placeholder={t.placeholder}
                    className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none min-w-0"
                  />
                </div>
                <button
                  type="submit"
                  disabled={!textQuestion.trim()}
                  className="p-3 rounded-xl bg-[var(--sage)] text-white hover:bg-[var(--sage)]/90 transition-colors disabled:opacity-30 shrink-0"
                >
                  <Send className="w-5 h-5" />
                </button>
              </form>
            </motion.div>
          )}

          {/* ── PROCESSING ── */}
          {isProcessing && (
            <motion.div
              key="processing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center py-16 gap-4"
            >
              <Loader2 className="w-10 h-10 text-[var(--terracotta)] animate-spin" />
              <p className="text-sm text-muted-foreground">{t.thinking}</p>
            </motion.div>
          )}

          {/* ── ANSWERED ── */}
          {mode === "answered" && !isProcessing && lastAnswer && (
            <motion.div
              key="answered"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="space-y-6"
            >
              <div ref={answerRef}>
                <p className="text-[11px] uppercase tracking-wider text-[var(--sage)] font-semibold mb-2">
                  {t.answerLabel}
                </p>
                <div className="bg-[var(--sage)]/5 border border-[var(--sage)]/20 rounded-2xl p-5">
                  <p className="text-sm text-foreground leading-relaxed whitespace-pre-line">
                    {lastAnswer}
                  </p>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom actions */}
      {mode === "answered" && !isProcessing && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="px-5 pb-6 space-y-3 safe-area-bottom"
        >
          <Button
            onClick={onResume}
            className="w-full h-14 text-base font-bold rounded-2xl bg-gradient-to-r from-[#E07A5F] via-[#D96248] to-[#C94C32] hover:from-[#D96248] hover:to-[#B84028] text-white shadow-lg shadow-[var(--terracotta)]/20"
          >
            <Play className="w-5 h-5 mr-2" />
            {t.resume}
          </Button>
          <button
            onClick={handleAskMore}
            className="w-full py-3 text-sm font-medium text-[var(--sage)] hover:text-[var(--sage)]/80 transition-colors flex items-center justify-center gap-2"
          >
            <MessageCircle className="w-4 h-4" />
            {t.askMore}
          </button>
        </motion.div>
      )}

      {/* Cancel during input */}
      {mode === "input" && !isProcessing && (
        <div className="px-5 pb-6 safe-area-bottom">
          <button
            onClick={onClose}
            className="w-full py-3 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            {t.close}
          </button>
        </div>
      )}
    </motion.div>
  );
}

"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, Loader2, X, MessageCircle, Send, Keyboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useVoiceInput } from "@/hooks/use-voice-input";
import { useI18n } from "@/lib/i18n/context";

interface QAButtonProps {
  /** Callback when a question is detected */
  onQuestion: (question: string) => Promise<void>;
  /** Whether Q&A is currently active */
  isActive?: boolean;
  /** Whether the tour is currently speaking */
  isSpeaking?: boolean;
  /** Display variant */
  variant?: "default" | "minimal";
  /** Custom class name */
  className?: string;
  /** Last QA answer text — displayed in text-only mode */
  lastAnswer?: string;
  /** Kids mode — bigger input, preset quick questions, tolerant voice */
  isKidsMode?: boolean;
}

// Quick-fire preset questions for kids — big tappable buttons
const KID_PRESETS: Record<string, Array<{ emoji: string; q: string }>> = {
  en: [
    { emoji: "🎨", q: "Who made this?" },
    { emoji: "⏳", q: "How old is it?" },
    { emoji: "🤔", q: "Why is it here?" },
    { emoji: "✨", q: "What\u2019s the coolest thing about this?" },
  ],
  es: [
    { emoji: "🎨", q: "\u00bfQui\u00e9n hizo esto?" },
    { emoji: "⏳", q: "\u00bfQu\u00e9 tan viejo es?" },
    { emoji: "🤔", q: "\u00bfPor qu\u00e9 est\u00e1 aqu\u00ed?" },
    { emoji: "✨", q: "\u00bfQu\u00e9 es lo m\u00e1s genial?" },
  ],
  he: [
    { emoji: "🎨", q: "\u05de\u05d9 \u05e2\u05e9\u05d4 \u05d0\u05ea \u05d6\u05d4?" },
    { emoji: "⏳", q: "\u05db\u05de\u05d4 \u05d6\u05d4 \u05d9\u05e9\u05df?" },
    { emoji: "🤔", q: "\u05dc\u05de\u05d4 \u05d6\u05d4 \u05e4\u05d4?" },
    { emoji: "✨", q: "\u05de\u05d4 \u05d4\u05d3\u05d1\u05e8 \u05d4\u05db\u05d9 \u05de\u05d2\u05e0\u05d9\u05d1?" },
  ],
};

/**
 * Q&A button with voice AND text input for interrupting the guide.
 * Falls back to text-only input when voice is unavailable (quiet galleries,
 * browser restrictions, etc.)
 */
export function QAButton({
  onQuestion,
  isActive = false,
  isSpeaking = false,
  variant = "default",
  className = "",
  lastAnswer,
  isKidsMode = false,
}: QAButtonProps) {
  const { t, language } = useI18n();
  const {
    state: voiceState,
    isAvailable: voiceAvailable,
    transcript,
    error,
    startListening,
    stopListening,
  } = useVoiceInput();

  const [isProcessing, setIsProcessing] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [showTextInput, setShowTextInput] = useState(false);
  const [textQuestion, setTextQuestion] = useState("");
  const [showAnswer, setShowAnswer] = useState(false);
  const textInputRef = useRef<HTMLInputElement>(null);

  // Auto-submit when we get a final voice transcript.
  // Detects questions in EN / ES / HE including short ones ("Artist?").
  useEffect(() => {
    if (transcript && voiceState === "idle" && transcript.trim().length > 1) {
      const trimmed = transcript.trim();
      const lower = trimmed.toLowerCase();

      // Universal: ends with "?" (covers all languages)
      const endsWithQ = trimmed.endsWith("?") || trimmed.endsWith("\u061f"); // Arabic ? too

      // EN interrogative markers
      const enQuestion = /\b(what|who|when|where|why|how|which|is it|tell me|explain|can you|could you)\b/i.test(lower);

      // ES interrogative markers (¿…? or keyword)
      const esQuestion = trimmed.startsWith("\u00bf") ||
        /\b(qué|quién|cuándo|dónde|por qué|cómo|cuál|dime|explica|es esto)\b/i.test(lower);

      // HE interrogative markers (מה, מי, מתי, איפה, למה, איך, האם)
      const heQuestion = /\b(מה|מי|מתי|איפה|למה|איך|האם|ספר לי|תסביר)\b/.test(trimmed);

      // Short utterance (≤ 4 words) — if it ends with "?" treat as question
      const wordCount = trimmed.split(/\s+/).length;
      const shortUtterance = wordCount <= 4 && endsWithQ;

      // Long utterances (> 8 words) — probably always a question / request
      const longUtterance = wordCount > 8;

      if (endsWithQ || enQuestion || esQuestion || heQuestion || shortUtterance || longUtterance) {
        handleSubmit(trimmed);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript, voiceState]);

  // Show answer when it arrives
  useEffect(() => {
    if (lastAnswer) {
      setShowAnswer(true);
    }
  }, [lastAnswer]);

  // Focus text input when opened
  useEffect(() => {
    if (showTextInput && textInputRef.current) {
      textInputRef.current.focus();
    }
  }, [showTextInput]);

  const handleSubmit = async (questionText: string) => {
    if (isProcessing || !questionText.trim()) return;

    setIsProcessing(true);
    setShowTranscript(false);
    setShowTextInput(false);
    setTextQuestion("");
    stopListening();

    try {
      await onQuestion(questionText);
    } catch (err) {
      console.error("Question submission error:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (textQuestion.trim()) {
      handleSubmit(textQuestion.trim());
    }
  };

  const handleVoiceToggle = async () => {
    if (voiceState === "listening") {
      stopListening();
      if (transcript.trim()) {
        await handleSubmit(transcript);
      }
    } else {
      setShowTranscript(true);
      setShowTextInput(false);
      await startListening();
    }
  };

  const handleTextToggle = () => {
    setShowTextInput(!showTextInput);
    setShowTranscript(false);
    if (voiceState === "listening") {
      stopListening();
    }
  };

  const isMinimal = variant === "minimal";

  return (
    <div className={`relative ${className}`}>
      {/* Main button area */}
      <div className="flex items-center gap-1">
        {/* Voice button (if available) */}
        {voiceAvailable ? (
          <Button
            variant="outline"
            onClick={handleVoiceToggle}
            disabled={isProcessing}
            className={`${isMinimal ? "w-full h-full" : "h-16 flex-col gap-1"} rounded-xl border-border hover:bg-accent/50 touch-target transition-all ${
              voiceState === "listening"
                ? "bg-[var(--terracotta)]/10 border-[var(--terracotta)]/30"
                : ""
            } ${isProcessing ? "opacity-50" : ""}`}
          >
            {isProcessing ? (
              <Loader2 className="w-6 h-6 text-[var(--terracotta)] animate-spin" />
            ) : voiceState === "listening" ? (
              <motion.div
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 1, repeat: Infinity }}
              >
                <Mic className="w-6 h-6 text-[var(--terracotta)]" />
              </motion.div>
            ) : (
              <MessageCircle className="w-6 h-6 text-[var(--sage)]" />
            )}
            {!isMinimal && (
              <span className="text-xs font-medium">
                {voiceState === "listening" ? "Listening..." : "Ask"}
              </span>
            )}
          </Button>
        ) : (
          /* Text-only button (voice not available) */
          <Button
            variant="outline"
            onClick={handleTextToggle}
            disabled={isProcessing}
            className={`${isMinimal ? "w-full h-full" : "h-16 flex-col gap-1"} rounded-xl border-border hover:bg-accent/50 touch-target transition-all ${
              showTextInput ? "bg-[var(--sage)]/10 border-[var(--sage)]/30" : ""
            } ${isProcessing ? "opacity-50" : ""}`}
          >
            {isProcessing ? (
              <Loader2 className="w-6 h-6 text-[var(--terracotta)] animate-spin" />
            ) : (
              <Keyboard className="w-6 h-6 text-[var(--sage)]" />
            )}
            {!isMinimal && (
              <span className="text-xs font-medium">
                {showTextInput ? "Close" : "Ask"}
              </span>
            )}
          </Button>
        )}
      </div>

      {/* Voice transcript overlay */}
      <AnimatePresence>
        {showTranscript && transcript && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute bottom-full left-0 right-0 mb-2 p-3 bg-card border border-border rounded-lg shadow-lg z-50 min-w-[200px]"
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm text-foreground flex-1">{transcript}</p>
              <button
                onClick={() => setShowTranscript(false)}
                className="p-1 rounded-full hover:bg-muted"
              >
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
            {error && (
              <p className="text-xs text-destructive mt-2">{error}</p>
            )}
            {/* Type instead link */}
            <button
              onClick={handleTextToggle}
              className="mt-2 text-xs text-muted-foreground hover:text-foreground underline"
            >
              Type instead
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Text input overlay */}
      <AnimatePresence>
        {showTextInput && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute bottom-full right-0 mb-2 bg-card border border-border rounded-xl shadow-lg z-50"
            style={{ width: isKidsMode ? "min(340px, calc(100vw - 2rem))" : "min(280px, calc(100vw - 3rem))" }}
          >
            <form onSubmit={handleTextSubmit} className="flex items-center gap-2 p-2">
              <input
                ref={textInputRef}
                type="text"
                value={textQuestion}
                onChange={(e) => setTextQuestion(e.target.value)}
                placeholder="Ask a question..."
                className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none px-2 py-2 min-w-0"
                disabled={isProcessing}
              />
              <button
                type="submit"
                disabled={!textQuestion.trim() || isProcessing}
                className="p-2 rounded-lg bg-[var(--sage)] text-white hover:bg-[var(--sage)]/90 transition-colors disabled:opacity-30 shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
            {/* Kids preset quick questions */}
            {isKidsMode && (
              <div className="px-2 pb-2 grid grid-cols-2 gap-1.5">
                {(KID_PRESETS[language] ?? KID_PRESETS.en).map((preset, i) => (
                  <button
                    key={i}
                    onClick={() => handleSubmit(preset.q)}
                    disabled={isProcessing}
                    className="py-2.5 px-2 text-xs font-medium rounded-lg bg-amber-50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/30 transition-colors flex items-center gap-1.5 disabled:opacity-30"
                  >
                    <span className="text-base">{preset.emoji}</span>
                    {preset.q}
                  </button>
                ))}
              </div>
            )}
            {voiceAvailable && (
              <div className="px-3 pb-2">
                <button
                  onClick={handleVoiceToggle}
                  className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                >
                  <Mic className="w-3 h-3" />
                  Use voice instead
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* QA Answer display (text-only mode) */}
      <AnimatePresence>
        {showAnswer && lastAnswer && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute bottom-full right-0 mb-2 bg-card border border-[var(--sage)]/30 rounded-xl shadow-lg z-50 p-4"
            style={{ width: "min(320px, calc(100vw - 3rem))" }}
          >
            <div className="flex items-start justify-between gap-2 mb-2">
              <span className="text-[11px] uppercase tracking-wider text-[var(--sage)] font-medium">
                Guide answer
              </span>
              <button
                onClick={() => setShowAnswer(false)}
                className="p-1 rounded-full hover:bg-muted shrink-0"
              >
                <X className="w-3 h-3 text-muted-foreground" />
              </button>
            </div>
            <p className="text-sm text-foreground leading-relaxed max-h-[30vh] overflow-y-auto">
              {lastAnswer}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Listening indicator when speaking */}
      {isSpeaking && voiceState === "listening" && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="absolute -top-2 -right-2 w-6 h-6 bg-[var(--terracotta)] rounded-full flex items-center justify-center"
        >
          <motion.div
            animate={{ scale: [1, 1.3, 1] }}
            transition={{ duration: 0.8, repeat: Infinity }}
            className="w-3 h-3 bg-white rounded-full"
          />
        </motion.div>
      )}
    </div>
  );
}

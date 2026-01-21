"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, Loader2, X } from "lucide-react";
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
  /** Custom class name */
  className?: string;
}

/**
 * Q&A button with voice input for interrupting the guide
 */
export function QAButton({
  onQuestion,
  isActive = false,
  isSpeaking = false,
  className = "",
}: QAButtonProps) {
  const { t } = useI18n();
  const {
    state,
    isAvailable,
    transcript,
    error,
    startListening,
    stopListening,
  } = useVoiceInput();

  const [isProcessing, setIsProcessing] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);

  // Auto-submit when we get a final transcript
  useEffect(() => {
    if (transcript && state === "idle" && transcript.trim().length > 3) {
      const trimmed = transcript.trim();
      // Check if it looks like a question
      if (trimmed.endsWith("?") || 
          trimmed.toLowerCase().includes("what") ||
          trimmed.toLowerCase().includes("who") ||
          trimmed.toLowerCase().includes("when") ||
          trimmed.toLowerCase().includes("why") ||
          trimmed.toLowerCase().includes("how") ||
          trimmed.toLowerCase().includes("tell me") ||
          trimmed.toLowerCase().includes("explain")) {
        handleSubmit(trimmed);
      } else if (trimmed.length > 10) {
        // If it's substantial text, treat it as a question
        handleSubmit(trimmed);
      }
    }
  }, [transcript, state]);

  const handleSubmit = async (questionText: string) => {
    if (isProcessing || !questionText.trim()) return;

    setIsProcessing(true);
    setShowTranscript(false);
    stopListening();

    try {
      await onQuestion(questionText);
    } catch (err) {
      console.error("Question submission error:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleToggle = async () => {
    if (state === "listening") {
      stopListening();
      if (transcript.trim()) {
        await handleSubmit(transcript);
      }
    } else {
      setShowTranscript(true);
      await startListening();
    }
  };

  if (!isAvailable) {
    return (
      <Button
        variant="outline"
        className={`h-16 flex-col gap-1 rounded-xl border-border hover:bg-accent/50 touch-target ${className}`}
        disabled
        title="Voice input not available in this browser"
      >
        <MicOff className="w-6 h-6 text-muted-foreground" />
        <span className="text-xs font-medium text-muted-foreground">Ask</span>
      </Button>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <Button
        variant="outline"
        onClick={handleToggle}
        disabled={isProcessing}
        className={`h-16 flex-col gap-1 rounded-xl border-border hover:bg-accent/50 touch-target transition-all ${
          state === "listening"
            ? "bg-[var(--terracotta)]/10 border-[var(--terracotta)]/30"
            : ""
        } ${isProcessing ? "opacity-50" : ""}`}
      >
        {isProcessing ? (
          <Loader2 className="w-6 h-6 text-[var(--terracotta)] animate-spin" />
        ) : state === "listening" ? (
          <motion.div
            animate={{ scale: [1, 1.2, 1] }}
            transition={{ duration: 1, repeat: Infinity }}
          >
            <Mic className="w-6 h-6 text-[var(--terracotta)]" />
          </motion.div>
        ) : (
          <Mic className="w-6 h-6 text-[var(--sage)]" />
        )}
        <span className="text-xs font-medium">
          {state === "listening" ? "Listening..." : "Ask"}
        </span>
      </Button>

      {/* Transcript overlay */}
      <AnimatePresence>
        {showTranscript && transcript && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute bottom-full left-0 right-0 mb-2 p-3 bg-card border border-border rounded-lg shadow-lg z-50"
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
          </motion.div>
        )}
      </AnimatePresence>

      {/* Listening indicator when speaking */}
      {isSpeaking && state === "listening" && (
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

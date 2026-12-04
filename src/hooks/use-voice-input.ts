"use client";

import { useState, useCallback, useRef, useEffect } from "react";

export type VoiceInputState = "idle" | "listening" | "processing" | "error";

interface UseVoiceInputReturn {
  /** Current state of voice input */
  state: VoiceInputState;
  /** Whether microphone is available */
  isAvailable: boolean;
  /** Last recognized text */
  transcript: string;
  /** Error message if any */
  error: string | null;
  /** Start listening for voice input */
  startListening: () => Promise<void>;
  /** Stop listening */
  stopListening: () => void;
  /** Check if speech recognition is available */
  checkAvailability: () => boolean;
}

/**
 * Hook for voice input using Web Speech API
 * Provides speech-to-text functionality for Q&A
 */
export function useVoiceInput(): UseVoiceInputReturn {
  const [state, setState] = useState<VoiceInputState>("idle");
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isAvailable, setIsAvailable] = useState(false);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const finalTranscriptRef = useRef("");

  // Check availability on mount
  useEffect(() => {
    const checkAvailability = () => {
      if (typeof window === "undefined") return false;

      const SpeechRecognition = getSpeechRecognitionConstructor();

      if (!SpeechRecognition) {
        setIsAvailable(false);
        return false;
      }

      setIsAvailable(true);
      return true;
    };

    checkAvailability();
  }, []);

  /**
   * Initialize speech recognition
   */
  const initRecognition = useCallback((): SpeechRecognition | null => {
    if (typeof window === "undefined") return null;

    const SpeechRecognition = getSpeechRecognitionConstructor();

    if (!SpeechRecognition) {
      setError("Speech recognition not supported in this browser");
      return null;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US"; // Can be made configurable based on user language

    recognition.onstart = () => {
      setState("listening");
      setError(null);
      finalTranscriptRef.current = "";
    };

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      let interimTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscriptRef.current += transcript + " ";
        } else {
          interimTranscript += transcript;
        }
      }

      setTranscript(finalTranscriptRef.current + interimTranscript);
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      console.error("Speech recognition error:", event.error);
      
      if (event.error === "no-speech") {
        setError("No speech detected. Please try again.");
      } else if (event.error === "audio-capture") {
        setError("Microphone not found. Please check your microphone permissions.");
      } else if (event.error === "not-allowed") {
        setError("Microphone permission denied. Please enable microphone access.");
      } else {
        setError(`Recognition error: ${event.error}`);
      }
      
      setState("error");
    };

    recognition.onend = () => {
      if (state === "listening") {
        // If we have a final transcript, we're done
        if (finalTranscriptRef.current.trim()) {
          setState("idle");
        } else {
          // No speech detected, return to idle
          setState("idle");
          setTranscript("");
        }
      }
    };

    return recognition;
  }, [state]);

  /**
   * Start listening for voice input
   */
  const startListening = useCallback(async () => {
    if (!isAvailable) {
      setError("Speech recognition not available");
      return;
    }

    try {
      // Request microphone permission
      await navigator.mediaDevices.getUserMedia({ audio: true });

      const recognition = initRecognition();
      if (!recognition) return;

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.error("Microphone access error:", err);
      setError("Could not access microphone. Please check permissions.");
      setState("error");
    }
  }, [isAvailable, initRecognition]);

  /**
   * Stop listening
   */
  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setState("idle");
  }, []);

  /**
   * Check if speech recognition is available
   */
  const checkAvailability = useCallback(() => {
    if (typeof window === "undefined") return false;

    const SpeechRecognition = getSpeechRecognitionConstructor();

    return !!SpeechRecognition;
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  return {
    state,
    isAvailable,
    transcript,
    error,
    startListening,
    stopListening,
    checkAvailability,
  };
}

// TypeScript declarations for Web Speech API
interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  abort(): void;
  onstart: ((this: SpeechRecognition, ev: Event) => void) | null;
  onresult: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => void) | null;
  onerror: ((this: SpeechRecognition, ev: SpeechRecognitionErrorEvent) => void) | null;
  onend: ((this: SpeechRecognition, ev: Event) => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognition;

/** The Web Speech API constructor, standard or WebKit-prefixed, if present. */
function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  // Not in every lib.dom version, so read the globals as unknown and narrow.
  const candidates: unknown[] = [
    Reflect.get(window, "SpeechRecognition"),
    Reflect.get(window, "webkitSpeechRecognition"),
  ];
  return candidates.find(isSpeechRecognitionConstructor) ?? null;
}

function isSpeechRecognitionConstructor(value: unknown): value is SpeechRecognitionConstructor {
  return typeof value === "function";
}

interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionResultList {
  length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
  isFinal: boolean;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

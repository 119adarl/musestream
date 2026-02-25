"use client";

/**
 * =============================================================================
 * useVoiceQA Hook — Interruptible voice Q&A during tour narration
 * =============================================================================
 *
 * Manages the full lifecycle:
 *
 *   IDLE → LISTENING → PROCESSING → ANSWERING → BRIDGING → RESUMED
 *
 * 1. Visitor taps the mic (or voice-activated)
 * 2. Current narration PAUSES instantly
 * 3. Speech-to-text captures the question
 * 4. VoiceQAEngine classifies + shapes the response
 * 5. Guide speaks: acknowledgment → answer → (optional deeper offer)
 * 6. Guide speaks: narrative reconnection phrase
 * 7. Narration RESUMES from where it left off
 *
 * Integrates with:
 *   - usePacingAdaptation (emits "question-asked" / "deeper-requested")
 *   - useHeartbeat (records question events)
 *   - Audio playback (pause/resume via callbacks)
 */

import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import {
  VoiceQAEngine,
  createVoiceQAEngine,
  type InterruptionContext,
  type QAResponse,
  type QATurn,
  type QuestionCategory,
} from "@/lib/voice-qa-engine";
import type { Language, FullLanguageRecord } from "@/lib/i18n/languages";
import { langRecord, getLocalizedTemplate } from "@/lib/i18n/languages";

// =============================================================================
// TYPES
// =============================================================================

export type QAPhase =
  | "idle"        // No Q&A in progress
  | "listening"   // Mic is on, capturing speech
  | "processing"  // Question captured, building response
  | "answering"   // Guide is speaking the answer
  | "bridging"    // Guide is speaking the narrative reconnection
  | "resumed";    // Narration has resumed (briefly visible, then → idle)

export interface UseVoiceQAOptions {
  language: Language;
  /** Called to pause current narration audio */
  onPauseNarration: () => void;
  /** Called to resume narration from interrupted point */
  onResumeNarration: () => void;
  /** Called to speak text (acknowledgment, answer, bridge) */
  onSpeak: (text: string) => Promise<void>;
  /** Called to fetch an answer from the API */
  onFetchAnswer: (question: string, promptContext: string) => Promise<string>;
  /** Called to report pacing signals */
  onPacingSignal?: (signal: "question-asked" | "deeper-requested") => void;
  /** Called when the Q&A phase changes */
  onPhaseChange?: (phase: QAPhase) => void;
  /** Whether Q&A is enabled */
  enabled?: boolean;
}

export interface UseVoiceQAReturn {
  /** Current Q&A phase */
  phase: QAPhase;
  /** Start listening for a question (triggers narration pause) */
  startQuestion: () => void;
  /** Submit a question directly (e.g. from typed input) */
  submitQuestion: (question: string, context: InterruptionContext) => Promise<void>;
  /** Cancel an in-progress Q&A and resume narration */
  cancel: () => void;
  /** The last QA response (for UI display) */
  lastResponse: QAResponse | null;
  /** All Q&A turns this session */
  turns: readonly QATurn[];
  /** Questions asked at the current stop */
  questionsAtStop: number;
  /** Reset for a new tour */
  reset: () => void;
}

// =============================================================================
// HOOK
// =============================================================================

export function useVoiceQA({
  language,
  onPauseNarration,
  onResumeNarration,
  onSpeak,
  onFetchAnswer,
  onPacingSignal,
  onPhaseChange,
  enabled = true,
}: UseVoiceQAOptions): UseVoiceQAReturn {
  // Engine ref
  const engineRef = useRef<VoiceQAEngine | null>(null);

  // Store callbacks in refs to avoid dependency churn
  const onPauseRef = useRef(onPauseNarration);
  onPauseRef.current = onPauseNarration;
  const onResumeRef = useRef(onResumeNarration);
  onResumeRef.current = onResumeNarration;
  const onSpeakRef = useRef(onSpeak);
  onSpeakRef.current = onSpeak;
  const onFetchAnswerRef = useRef(onFetchAnswer);
  onFetchAnswerRef.current = onFetchAnswer;
  const onPacingSignalRef = useRef(onPacingSignal);
  onPacingSignalRef.current = onPacingSignal;
  const onPhaseChangeRef = useRef(onPhaseChange);
  onPhaseChangeRef.current = onPhaseChange;

  const [phase, setPhaseRaw] = useState<QAPhase>("idle");
  const [lastResponse, setLastResponse] = useState<QAResponse | null>(null);
  const [questionsAtStop, setQuestionsAtStop] = useState(0);

  // Phase setter that also fires the callback
  const setPhase = useCallback((p: QAPhase) => {
    setPhaseRaw(p);
    onPhaseChangeRef.current?.(p);
  }, []);

  // Initialize engine
  useEffect(() => {
    if (!enabled) {
      engineRef.current = null;
      return;
    }
    engineRef.current = createVoiceQAEngine({ language });
  }, [enabled, language]);

  // Update language on engine if it changes
  useEffect(() => {
    engineRef.current?.setLanguage(language);
  }, [language]);

  // ─── Start listening ─────────────────────────────────────────────────

  const startQuestion = useCallback(() => {
    if (!enabled || !engineRef.current) return;

    // Immediately pause narration
    onPauseRef.current();
    setPhase("listening");
  }, [enabled, setPhase]);

  // ─── Submit a question (core flow) ───────────────────────────────────

  const submitQuestion = useCallback(async (
    question: string,
    context: InterruptionContext,
  ) => {
    if (!engineRef.current) return;

    setPhase("processing");

    try {
      // 1. Process through the engine
      const response = engineRef.current.processQuestion(question, context);
      setLastResponse(response);

      // 2. Emit pacing signals
      for (const signal of response.pacingSignals) {
        onPacingSignalRef.current?.(signal);
      }

      // 3. Handle "repeat" specially — just replay the last text
      if (response.category === "repeat") {
        setPhase("answering");
        const repeatText = engineRef.current.handleRepeat(context);
        const fullRepeat = response.acknowledgment
          ? `${response.acknowledgment} ${repeatText}`
          : repeatText;
        await onSpeakRef.current(fullRepeat);

        // Record and bridge back
        engineRef.current.recordTurn(question, repeatText, "repeat");
        setPhase("bridging");
        if (response.narrativeReconnection) {
          await onSpeakRef.current(response.narrativeReconnection);
        }

        // Resume narration
        onResumeRef.current();
        setPhase("resumed");
        setTimeout(() => setPhase("idle"), 1000);
        return;
      }

      // 4. Speak acknowledgment + context bridge
      setPhase("answering");
      const preamble = [response.acknowledgment, response.contextBridge]
        .filter(Boolean)
        .join(" ");

      if (preamble) {
        await onSpeakRef.current(preamble);
      }

      // 5. Fetch and speak the answer
      const answer = await onFetchAnswerRef.current(
        question,
        response.answerPromptContext,
      );
      await onSpeakRef.current(answer);

      // 6. Optionally offer to go deeper
      if (response.offerDeeper && response.deeperOffer) {
        await onSpeakRef.current(response.deeperOffer);
      }

      // 7. Record the turn
      engineRef.current.recordTurn(question, answer, response.category);
      setQuestionsAtStop(engineRef.current.getQuestionsAtCurrentStop());

      // 8. Bridge back to the narrative
      setPhase("bridging");
      if (response.narrativeReconnection) {
        // Small pause before reconnection
        await new Promise((r) => setTimeout(r, 400));
        await onSpeakRef.current(response.narrativeReconnection);
      }

      // 9. Resume narration
      await new Promise((r) => setTimeout(r, 300));
      onResumeRef.current();
      setPhase("resumed");
      setTimeout(() => setPhase("idle"), 1000);

    } catch (err) {
      console.error("[VoiceQA] Error processing question:", err);

      // Speak a fallback error message
      const errorMsgs: FullLanguageRecord<string> = langRecord({
        en: "Sorry, I didn't catch that. Let me get back to the tour.",
        es: "Lo siento, no entendí bien. Volvamos al recorrido.",
        he: "סליחה, לא הבנתי. בואו נחזור לסיור.",
      });
      try {
        await onSpeakRef.current(errorMsgs[language] || errorMsgs.en);
      } catch {
        // Swallow — don't let a TTS error prevent resume
      }

      onResumeRef.current();
      setPhase("idle");
    }
  }, [language, setPhase]);

  // ─── Cancel ──────────────────────────────────────────────────────────

  const cancel = useCallback(() => {
    onResumeRef.current();
    setPhase("idle");
  }, [setPhase]);

  // ─── Reset ───────────────────────────────────────────────────────────

  const reset = useCallback(() => {
    engineRef.current?.reset();
    setPhase("idle");
    setLastResponse(null);
    setQuestionsAtStop(0);
  }, [setPhase]);

  // ─── Stable return ───────────────────────────────────────────────────

  const turns = engineRef.current?.getTurns() ?? [];

  return useMemo(() => ({
    phase,
    startQuestion,
    submitQuestion,
    cancel,
    lastResponse,
    turns,
    questionsAtStop,
    reset,
  }), [phase, startQuestion, submitQuestion, cancel, lastResponse, turns, questionsAtStop, reset]);
}

export default useVoiceQA;

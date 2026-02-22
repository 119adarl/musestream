"use client";

/**
 * QA Panel
 * Wraps the Q&A interaction flow: question entry, tour interruption,
 * conversation history tracking, and last-answer display for text-only mode.
 *
 * This component provides the Q&A callback that pauses the tour, sends
 * the question, and resumes after the answer. It is consumed by StopNavigator
 * which renders the actual QAButton.
 */

import { useCallback } from "react";

export interface QAPanelConfig {
  /** Pacing engine's question tracker */
  onPacingQuestion: () => void;
  /** Tour hook's interrupt-for-question */
  interruptForQuestion: (question: string) => Promise<void>;
  /** Recommendation engine's question tracker */
  trackRecommendationQuestion?: (question: string) => void;
  /** Whether text-only mode is on */
  isTextOnlyMode: boolean;
  /** Last assistant answer from conversation history */
  lastQAAnswer: string | undefined;
}

/**
 * Hook that composes the Q&A interaction callback and derived state.
 *
 * Usage:
 * ```ts
 * const qa = useQAPanel({
 *   onPacingQuestion: pacing.onQuestion,
 *   interruptForQuestion,
 *   trackRecommendationQuestion: recTrackQuestion,
 *   isTextOnlyMode,
 *   lastQAAnswer,
 * });
 * // Pass qa.handleQuestion to StopNavigator's onQuestion prop
 * // Pass qa.displayAnswer for text-only mode answer display
 * ```
 */
export function useQAPanel(config: QAPanelConfig) {
  const {
    onPacingQuestion,
    interruptForQuestion,
    trackRecommendationQuestion,
    isTextOnlyMode,
    lastQAAnswer,
  } = config;

  const handleQuestion = useCallback(
    async (question: string) => {
      onPacingQuestion();
      trackRecommendationQuestion?.(question);
      await interruptForQuestion(question);
    },
    [onPacingQuestion, interruptForQuestion, trackRecommendationQuestion],
  );

  return {
    /** Callback to pass to QAButton / StopNavigator onQuestion prop */
    handleQuestion,
    /** The answer to display in text-only mode (undefined in audio mode) */
    displayAnswer: isTextOnlyMode ? lastQAAnswer : undefined,
  };
}

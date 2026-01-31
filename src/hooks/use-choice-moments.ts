/**
 * useChoiceMoments Hook
 * Manages occasional choice moments in the tour
 */

import { useState, useCallback, useMemo } from "react";
import type { Language } from "@/lib/i18n/languages";
import {
  createInitialChoiceState,
  getAvailableChoices,
  shouldOfferChoice,
  recordChoice,
  getChoiceAcknowledgment,
  generateChoicePrompt,
  getChoiceEffects,
  type ChoiceState,
  type ChoiceMoment,
  type ChoiceOption,
} from "@/lib/choice-moments";

export interface UseChoiceMomentsOptions {
  language: Language;
  tourVibe: "highlights" | "deep" | "chill";
  totalStops: number;
  maxChoices?: number;
  onChoiceMade?: (choice: ChoiceMoment, option: ChoiceOption, acknowledgment: string) => void;
}

export interface UseChoiceMomentsReturn {
  /** Current choice state */
  state: ChoiceState;
  /** Current pending choice (if any) */
  pendingChoice: ChoiceMoment | null;
  /** Check if we should show a choice at this stop */
  checkForChoice: (stopIndex: number) => ChoiceMoment | null;
  /** Handle user selecting an option */
  selectOption: (option: ChoiceOption) => void;
  /** Get spoken prompt for current choice */
  getSpokenPrompt: () => string | null;
  /** Dismiss the choice without selecting */
  dismissChoice: () => void;
  /** Get the effects of choices on tour */
  getEffects: () => ReturnType<typeof getChoiceEffects>;
  /** Number of choices made */
  choicesMade: number;
  /** Whether choices are exhausted */
  choicesExhausted: boolean;
  /** Reset for new tour */
  reset: () => void;
}

export function useChoiceMoments({
  language,
  tourVibe,
  totalStops,
  maxChoices = 2,
  onChoiceMade,
}: UseChoiceMomentsOptions): UseChoiceMomentsReturn {
  const [state, setState] = useState<ChoiceState>(() => 
    createInitialChoiceState(maxChoices)
  );
  const [pendingChoice, setPendingChoice] = useState<ChoiceMoment | null>(null);
  const [currentStopIndex, setCurrentStopIndex] = useState<number>(0);
  
  // Get available choices for this tour
  const availableChoices = useMemo(() => 
    getAvailableChoices(language, totalStops, tourVibe),
    [language, totalStops, tourVibe]
  );
  
  // Check if we should offer a choice at this stop
  const checkForChoice = useCallback((stopIndex: number): ChoiceMoment | null => {
    setCurrentStopIndex(stopIndex);
    
    const choice = shouldOfferChoice(state, stopIndex, totalStops, availableChoices);
    
    if (choice) {
      setPendingChoice(choice);
    }
    
    return choice;
  }, [state, totalStops, availableChoices]);
  
  // Handle option selection
  const selectOption = useCallback((option: ChoiceOption) => {
    if (!pendingChoice) return;
    
    const acknowledgment = getChoiceAcknowledgment(option.id, language);
    
    setState((prev) => recordChoice(prev, pendingChoice, option.id, currentStopIndex));
    setPendingChoice(null);
    
    if (onChoiceMade) {
      onChoiceMade(pendingChoice, option, acknowledgment);
    }
  }, [pendingChoice, currentStopIndex, language, onChoiceMade]);
  
  // Get spoken prompt
  const getSpokenPrompt = useCallback((): string | null => {
    if (!pendingChoice) return null;
    return generateChoicePrompt(pendingChoice, language);
  }, [pendingChoice, language]);
  
  // Dismiss choice
  const dismissChoice = useCallback(() => {
    // Record as dismissed (use first option as default if dismissed)
    if (pendingChoice) {
      setState((prev) => recordChoice(prev, pendingChoice, pendingChoice.options[0].id, currentStopIndex));
    }
    setPendingChoice(null);
  }, [pendingChoice, currentStopIndex]);
  
  // Get effects
  const getEffects = useCallback(() => {
    return getChoiceEffects(state);
  }, [state]);
  
  // Reset
  const reset = useCallback(() => {
    setState(createInitialChoiceState(maxChoices));
    setPendingChoice(null);
    setCurrentStopIndex(0);
  }, [maxChoices]);
  
  return {
    state,
    pendingChoice,
    checkForChoice,
    selectOption,
    getSpokenPrompt,
    dismissChoice,
    getEffects,
    choicesMade: state.choicesOffered,
    choicesExhausted: state.choicesOffered >= state.maxChoices,
    reset,
  };
}

"use client";

/**
 * Keyboard Navigation Hook
 * Provides keyboard shortcuts and navigation improvements
 */

import { useEffect, useCallback } from "react";

export interface KeyboardShortcuts {
  [key: string]: () => void;
}

/**
 * Hook for keyboard navigation
 */
export function useKeyboardNavigation(shortcuts: KeyboardShortcuts) {
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      // Don't trigger if user is typing in an input
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        (event.target instanceof HTMLElement && event.target.isContentEditable)
      ) {
        return;
      }

      // Check for modifier keys
      const isModifierPressed = event.ctrlKey || event.metaKey || event.altKey;
      const key = isModifierPressed 
        ? `${event.ctrlKey || event.metaKey ? "ctrl" : ""}${event.altKey ? "+alt" : ""}+${event.key.toLowerCase()}`
        : event.key.toLowerCase();

      // Check for exact match first
      if (shortcuts[key]) {
        event.preventDefault();
        shortcuts[key]();
        return;
      }

      // Check for modifier combinations
      if (isModifierPressed) {
        const combo = `${event.ctrlKey || event.metaKey ? "ctrl" : ""}${event.altKey ? "+alt" : ""}+${event.key.toLowerCase()}`;
        if (shortcuts[combo]) {
          event.preventDefault();
          shortcuts[combo]();
        }
      }
    },
    [shortcuts]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [handleKeyDown]);
}

/**
 * Common keyboard shortcuts for the tour
 */
export const TOUR_KEYBOARD_SHORTCUTS = {
  space: "Play/Pause",
  arrowright: "Next stop",
  arrowleft: "Previous stop",
  escape: "Exit tour",
  "?": "Show help",
} as const;

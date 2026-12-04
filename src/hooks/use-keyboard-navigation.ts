"use client";

/**
 * Keyboard Navigation Hook
 * Provides keyboard shortcuts and navigation improvements for accessibility.
 * Supports screen readers and switch control devices.
 */

import { useEffect, useCallback, useRef } from "react";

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
  "c": "Toggle captions",
  "a": "Toggle audio descriptions",
  "h": "Open accessibility settings",
} as const;

/**
 * Hook for focus management - ensures focus is properly managed
 * for screen readers and keyboard users
 */
export function useFocusManagement() {
  const focusableRef = useRef<HTMLElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  
  const saveFocus = useCallback(() => {
    previousFocusRef.current = document.activeElement as HTMLElement;
  }, []);
  
  const restoreFocus = useCallback(() => {
    if (previousFocusRef.current) {
      previousFocusRef.current.focus();
    }
  }, []);
  
  const focusFirst = useCallback((container: HTMLElement) => {
    const focusable = container.querySelector<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    focusable?.focus();
  }, []);
  
  const moveFocus = useCallback((direction: "next" | "previous") => {
    const focusableElements = Array.from(
      document.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter(el => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });
    
    const currentIndex = focusableElements.findIndex(
      el => el === document.activeElement
    );
    
    if (currentIndex === -1) return;
    
    const nextIndex = direction === "next"
      ? (currentIndex + 1) % focusableElements.length
      : (currentIndex - 1 + focusableElements.length) % focusableElements.length;
    
    focusableElements[nextIndex]?.focus();
  }, []);
  
  return {
    focusableRef,
    saveFocus,
    restoreFocus,
    focusFirst,
    moveFocus,
  };
}

/**
 * Announce queued polite messages one at a time, a second apart.
 * Re-schedules itself until the queue is empty.
 */
function drainAnnouncementQueue(
  queueRef: { current: string[] },
  isProcessingRef: { current: boolean },
): void {
  if (isProcessingRef.current || queueRef.current.length === 0) return;

  isProcessingRef.current = true;
  const message = queueRef.current.shift()!;

  const region = document.getElementById("sr-live-region");
  if (region) {
    region.textContent = "";
    setTimeout(() => {
      region.textContent = message;

      // Wait before processing next message
      setTimeout(() => {
        isProcessingRef.current = false;
        drainAnnouncementQueue(queueRef, isProcessingRef);
      }, 1000);
    }, 50);
  } else {
    isProcessingRef.current = false;
  }
}

/**
 * Hook for announcement queue - manages screen reader announcements
 * to avoid interruptions
 */
export function useAnnouncementQueue() {
  const queueRef = useRef<string[]>([]);
  const isProcessingRef = useRef(false);
  
  const announce = useCallback((message: string, priority: "polite" | "assertive" = "polite") => {
    // For assertive, announce immediately
    if (priority === "assertive") {
      const region = document.getElementById("sr-assertive-region");
      if (region) {
        region.textContent = "";
        setTimeout(() => {
          region.textContent = message;
        }, 50);
      }
      return;
    }
    
    // For polite, queue the message
    queueRef.current.push(message);
    drainAnnouncementQueue(queueRef, isProcessingRef);
  }, []);
  
  return announce;
}

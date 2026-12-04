"use client";

/**
 * Accessibility Context
 * 
 * Centralized accessibility settings management for the entire app.
 * Supports visual, auditory, and cognitive accessibility needs.
 */

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useSyncExternalStore,
  ReactNode,
} from "react";

/**
 * Accessibility settings interface
 */
export interface AccessibilitySettings {
  // Visual accessibility
  fontSize: "normal" | "large" | "extra-large";
  highContrast: boolean;
  reducedMotion: boolean;
  colorBlindMode: "none" | "protanopia" | "deuteranopia" | "tritanopia";
  
  // Auditory accessibility
  showCaptions: boolean;
  showTranscript: boolean;
  captionFontSize: "normal" | "large" | "extra-large";
  audioDescriptions: boolean;
  
  // Cognitive accessibility
  simplifiedLanguage: boolean;
  readingGuide: boolean;
  focusHighlight: boolean;
  
  // Motor/input accessibility
  largerTapTargets: boolean;
  extendedTimeouts: boolean;
  stickyKeys: boolean;
  
  // Screen reader
  screenReaderOptimized: boolean;
  announcePageChanges: boolean;
}

/**
 * Default accessibility settings
 */
const DEFAULT_SETTINGS: AccessibilitySettings = {
  fontSize: "normal",
  highContrast: false,
  reducedMotion: false,
  colorBlindMode: "none",
  showCaptions: false,
  showTranscript: false,
  captionFontSize: "normal",
  audioDescriptions: false,
  simplifiedLanguage: false,
  readingGuide: false,
  focusHighlight: false,
  largerTapTargets: false,
  extendedTimeouts: false,
  stickyKeys: false,
  screenReaderOptimized: false,
  announcePageChanges: true,
};

/**
 * Storage key for persisting settings
 */
const STORAGE_KEY = "musestream-accessibility-settings";
const SIMPLIFIED_KEY = "musestream-simplified-mode";

/**
 * Context type
 */
interface AccessibilityContextType {
  settings: AccessibilitySettings;
  updateSettings: (updates: Partial<AccessibilitySettings>) => void;
  resetSettings: () => void;
  announce: (message: string, priority?: "polite" | "assertive") => void;
  isScreenReaderActive: boolean;
  /** Simplified mode: one toggle for AAA contrast + large text + reduced motion */
  simplifiedMode: boolean;
  setSimplifiedMode: (enabled: boolean) => void;
}

const AccessibilityContext = createContext<AccessibilityContextType | null>(null);

/**
 * Custom hook to access accessibility settings
 */
export function useAccessibility(): AccessibilityContextType {
  const context = useContext(AccessibilityContext);
  if (!context) {
    throw new Error("useAccessibility must be used within AccessibilityProvider");
  }
  return context;
}

/**
 * Accessibility Provider Component
 */
interface AccessibilityProviderProps {
  children: ReactNode;
}

/** State that can only be known in the browser (storage + system preferences). */
interface ClientInitialState {
  settings: AccessibilitySettings;
  isScreenReaderActive: boolean;
  simplifiedMode: boolean;
}

const SERVER_INITIAL_STATE: ClientInitialState = {
  settings: DEFAULT_SETTINGS,
  isScreenReaderActive: false,
  simplifiedMode: false,
};

/** Read persisted settings and system preferences. Browser only. */
function readClientInitialState(): ClientInitialState {
  let settings = DEFAULT_SETTINGS;
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    try {
      const parsed: Partial<AccessibilitySettings> = JSON.parse(saved);
      settings = { ...DEFAULT_SETTINGS, ...parsed };
    } catch (e) {
      console.error("Failed to parse accessibility settings:", e);
    }
  } else {
    // Apply system preferences only if no saved settings
    settings = {
      ...DEFAULT_SETTINGS,
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      highContrast: window.matchMedia("(prefers-contrast: more)").matches,
    };
  }

  // Detect if screen reader might be active
  // Note: There's no reliable way to detect this, but we can make educated guesses
  const isScreenReaderActive =
    document.querySelector("[aria-live]") !== null ||
    navigator.userAgent.includes("NVDA") ||
    navigator.userAgent.includes("VoiceOver") ||
    navigator.userAgent.includes("TalkBack");

  return {
    settings,
    isScreenReaderActive,
    simplifiedMode: localStorage.getItem(SIMPLIFIED_KEY) === "true",
  };
}

const subscribeNoop = () => () => {};
const getHydratedClient = () => true;
const getHydratedServer = () => false;

export function AccessibilityProvider({ children }: AccessibilityProviderProps) {
  // false on the server and during hydration, true afterwards. Storage is only
  // read once hydrated, so the server and first client render always agree.
  const hydrated = useSyncExternalStore(subscribeNoop, getHydratedClient, getHydratedServer);
  const initial = useMemo(
    () => (hydrated ? readClientInitialState() : SERVER_INITIAL_STATE),
    [hydrated],
  );

  // null until the user changes something; until then the stored values apply.
  const [settingsOverride, setSettingsOverride] = useState<AccessibilitySettings | null>(null);
  const [simplifiedOverride, setSimplifiedOverride] = useState<boolean | null>(null);

  const initialSettings = initial.settings;
  const settings = settingsOverride ?? initialSettings;
  const simplifiedMode = simplifiedOverride ?? initial.simplifiedMode;
  const isScreenReaderActive = initial.isScreenReaderActive;

  const setSettings = useCallback(
    (update: (prev: AccessibilitySettings) => AccessibilitySettings) => {
      setSettingsOverride(prev => update(prev ?? initialSettings));
    },
    [initialSettings],
  );
  
  // Live region ref for screen reader announcements
  const liveRegionRef = React.useRef<HTMLDivElement>(null);
  const assertiveRegionRef = React.useRef<HTMLDivElement>(null);

  // Reflect simplified mode on the document
  useEffect(() => {
    if (!hydrated) return;
    const html = document.documentElement;
    html.classList.toggle("simplified-mode", simplifiedMode);
    html.classList.toggle("wcag-aaa-focus", simplifiedMode);
  }, [hydrated, simplifiedMode]);

  // Apply settings to document
  useEffect(() => {
    // Not before hydration: the pre-hydration defaults must not overwrite
    // what is in storage.
    if (!hydrated) return;

    const html = document.documentElement;
    
    // Font size
    html.classList.remove("font-normal", "font-large", "font-extra-large");
    html.classList.add(`font-${settings.fontSize.replace("-", "")}`);
    
    // High contrast
    html.classList.toggle("high-contrast", settings.highContrast);
    
    // Reduced motion
    html.classList.toggle("reduce-motion", settings.reducedMotion);
    
    // Color blind modes
    html.classList.remove("cb-protanopia", "cb-deuteranopia", "cb-tritanopia");
    if (settings.colorBlindMode !== "none") {
      html.classList.add(`cb-${settings.colorBlindMode}`);
    }
    
    // Larger tap targets
    html.classList.toggle("larger-targets", settings.largerTapTargets);
    
    // Focus highlight
    html.classList.toggle("focus-highlight", settings.focusHighlight);
    
    // Reading guide
    html.classList.toggle("reading-guide", settings.readingGuide);
    
    // Screen reader optimized
    html.classList.toggle("sr-optimized", settings.screenReaderOptimized);
    
    // Caption font size
    html.style.setProperty("--caption-font-size", 
      settings.captionFontSize === "normal" ? "1rem" :
      settings.captionFontSize === "large" ? "1.25rem" : "1.5rem"
    );
    
    // Save to storage
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  }, [hydrated, settings]);

  // Simplified mode toggle (one switch for AAA compliance)
  const setSimplifiedMode = useCallback((enabled: boolean) => {
    setSimplifiedOverride(enabled);

    if (enabled) {
      localStorage.setItem(SIMPLIFIED_KEY, "true");
      // Also enable key settings for screen reader users
      setSettings(prev => ({
        ...prev,
        highContrast: true,
        reducedMotion: true,
        focusHighlight: true,
        fontSize: "large",
        largerTapTargets: true,
      }));
    } else {
      localStorage.setItem(SIMPLIFIED_KEY, "false");
    }
  }, [setSettings]);

  // Update settings
  const updateSettings = useCallback((updates: Partial<AccessibilitySettings>) => {
    setSettings(prev => ({ ...prev, ...updates }));
  }, [setSettings]);

  // Reset to defaults
  const resetSettings = useCallback(() => {
    setSettingsOverride(DEFAULT_SETTINGS);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  // Screen reader announcement function
  const announce = useCallback((message: string, priority: "polite" | "assertive" = "polite") => {
    const region = priority === "assertive" 
      ? assertiveRegionRef.current 
      : liveRegionRef.current;
    
    if (region) {
      // Clear first to ensure announcement is made
      region.textContent = "";
      // Use setTimeout to ensure the DOM update triggers announcement
      setTimeout(() => {
        region.textContent = message;
      }, 50);
    }
  }, []);

  return (
    <AccessibilityContext.Provider
      value={{
        settings,
        updateSettings,
        resetSettings,
        announce,
        isScreenReaderActive,
        simplifiedMode,
        setSimplifiedMode,
      }}
    >
      {children}
      
      {/* Screen reader live regions */}
      <div
        ref={liveRegionRef}
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      />
      <div
        ref={assertiveRegionRef}
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        className="sr-only"
      />
    </AccessibilityContext.Provider>
  );
}

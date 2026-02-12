/**
 * =============================================================================
 * ACCESSIBILITY PREFERENCES EXPORT / IMPORT
 * =============================================================================
 *
 * Enables visitors to save their accessibility preferences as a portable
 * JSON file and import them on any device or browser. This ensures users
 * with specific accessibility needs never have to re-configure settings.
 *
 * Features:
 * - Export all accessibility settings as .json
 * - Import settings from .json file
 * - QR code payload for quick device-to-device sync
 * - URL parameter support (?a11y=base64...) for shareable links
 * - Versioned schema for forward/backward compatibility
 *
 * Privacy:
 * - No server-side storage — purely client-side
 * - Export file contains only settings, no personal data
 * - No analytics or tracking of accessibility preferences
 *
 * WCAG compliance:
 * - Supports SC 3.2.6 (Consistent Help) by persisting user preferences
 * - Supports SC 2.2.6 (Timeouts) by restoring timeout preferences
 * =============================================================================
 */

import type { AccessibilitySettings } from "./context";
import type { CaptionPreferences } from "./closed-captions";
import { DEFAULT_CAPTION_PREFS } from "./closed-captions";

// =============================================================================
// TYPES
// =============================================================================

/** Schema version for forward compatibility */
const SCHEMA_VERSION = 1;

/** Exported preferences bundle */
export interface AccessibilityPreferencesBundle {
  /** Schema version */
  version: number;
  /** Export timestamp */
  exportedAt: string;
  /** App identifier */
  app: "musestream";
  /** Core accessibility settings */
  settings: AccessibilitySettings;
  /** Caption preferences */
  captionPreferences: CaptionPreferences;
  /** Simplified mode enabled */
  simplifiedMode: boolean;
  /** Institution-level accessibility profile */
  accessibilityProfile?: {
    neurodiversityFriendly: boolean;
    hearingImpairment: boolean;
    languageLearner: boolean;
    lowVision: boolean;
    motorImpairment: boolean;
  };
}

// =============================================================================
// EXPORT
// =============================================================================

/** Export all accessibility preferences as a JSON bundle */
export function exportPreferences(
  settings: AccessibilitySettings,
  captionPrefs?: CaptionPreferences,
  simplifiedMode?: boolean,
  accessibilityProfile?: AccessibilityPreferencesBundle["accessibilityProfile"]
): AccessibilityPreferencesBundle {
  return {
    version: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    app: "musestream",
    settings,
    captionPreferences: captionPrefs || DEFAULT_CAPTION_PREFS,
    simplifiedMode: simplifiedMode ?? false,
    accessibilityProfile,
  };
}

/** Export preferences as a downloadable JSON file */
export function downloadPreferencesFile(bundle: AccessibilityPreferencesBundle): void {
  const json = JSON.stringify(bundle, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = `musestream-accessibility-settings-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();

  URL.revokeObjectURL(url);
}

/** Export preferences as a compact URL parameter */
export function preferencesToUrlParam(bundle: AccessibilityPreferencesBundle): string {
  try {
    const json = JSON.stringify(bundle);
    const base64 = btoa(encodeURIComponent(json));
    return base64;
  } catch {
    return "";
  }
}

/** Generate a shareable URL with embedded preferences */
export function getShareableUrl(
  bundle: AccessibilityPreferencesBundle,
  baseUrl?: string
): string {
  const base = baseUrl || (typeof window !== "undefined" ? window.location.origin : "");
  const param = preferencesToUrlParam(bundle);
  return `${base}?a11y=${param}`;
}

// =============================================================================
// IMPORT
// =============================================================================

/** Parse and validate an imported preferences file */
export function parsePreferencesFile(
  fileContent: string
): { bundle: AccessibilityPreferencesBundle; valid: true } | { error: string; valid: false } {
  try {
    const parsed = JSON.parse(fileContent);

    // Validate schema
    if (!parsed.version || !parsed.app || !parsed.settings) {
      return { error: "Invalid preferences file format.", valid: false };
    }

    if (parsed.app !== "musestream") {
      return { error: "This file is not a MuseStream preferences file.", valid: false };
    }

    // Handle version differences
    if (parsed.version > SCHEMA_VERSION) {
      // Future version — try to use what we understand
      console.warn(`Preferences file is version ${parsed.version}, we support ${SCHEMA_VERSION}. Some settings may be ignored.`);
    }

    return { bundle: parsed as AccessibilityPreferencesBundle, valid: true };
  } catch {
    return { error: "Could not parse preferences file. Ensure it's valid JSON.", valid: false };
  }
}

/** Parse preferences from URL parameter */
export function parsePreferencesFromUrl(urlParam: string): AccessibilityPreferencesBundle | null {
  try {
    const json = decodeURIComponent(atob(urlParam));
    const parsed = JSON.parse(json);

    if (parsed.app !== "musestream" || !parsed.settings) {
      return null;
    }

    return parsed as AccessibilityPreferencesBundle;
  } catch {
    return null;
  }
}

/** Check URL for accessibility preferences on page load */
export function checkUrlForPreferences(): AccessibilityPreferencesBundle | null {
  if (typeof window === "undefined") return null;

  const params = new URLSearchParams(window.location.search);
  const a11y = params.get("a11y");

  if (a11y) {
    return parsePreferencesFromUrl(a11y);
  }

  return null;
}

// =============================================================================
// FILE INPUT HELPER
// =============================================================================

/**
 * Prompt user to select a .json file and return its contents.
 * Returns a promise that resolves with the file content.
 */
export function promptFileImport(): Promise<string> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";

    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        reject(new Error("No file selected."));
        return;
      }

      try {
        const text = await file.text();
        resolve(text);
      } catch {
        reject(new Error("Could not read file."));
      }
    };

    input.click();
  });
}

// =============================================================================
// MERGE LOGIC
// =============================================================================

/**
 * Merge imported settings with current settings.
 * Imported settings override current ones.
 */
export function mergePreferences(
  current: AccessibilitySettings,
  imported: Partial<AccessibilitySettings>
): AccessibilitySettings {
  return { ...current, ...imported };
}

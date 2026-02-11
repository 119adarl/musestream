/**
 * =============================================================================
 * CONTENT PREFERENCES — Privacy & Comfort Settings
 * =============================================================================
 *
 * Allows visitors to control sensitive content in narration:
 *   - Romantic language: off by default in date mode (museum-owner-safe)
 *   - Trauma/violence: gentle opt-in before heavy content
 *   - Contested acquisitions: handle with transparent, opt-in disclosure
 *
 * Design principles:
 *   - Defaults are respectful and safe for all audiences
 *   - Settings persist per session (sessionStorage)
 *   - Never surprises the visitor with content they opted out of
 *   - Labels are neutral ("content sensitivity") not clinical ("trigger warnings")
 */

export interface ContentPreferences {
  /** Avoid romantic language in couple mode (default: true = no romantic language) */
  avoidRomanticLanguage: boolean;
  /** Warn before trauma/violence content — default: true */
  warnBeforeTrauma: boolean;
  /** How to handle contested provenance (colonial / looted art) */
  contestedAcquisitions: "mention" | "skip" | "deep-dive";
}

export const DEFAULT_CONTENT_PREFERENCES: ContentPreferences = {
  avoidRomanticLanguage: true,
  warnBeforeTrauma: true,
  contestedAcquisitions: "mention",
};

/** Persist preferences in session storage */
export function saveContentPreferences(prefs: ContentPreferences): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem("contentPreferences", JSON.stringify(prefs));
}

/** Load preferences from session storage */
export function loadContentPreferences(): ContentPreferences {
  if (typeof window === "undefined") return DEFAULT_CONTENT_PREFERENCES;
  try {
    const stored = sessionStorage.getItem("contentPreferences");
    if (stored) return { ...DEFAULT_CONTENT_PREFERENCES, ...JSON.parse(stored) };
  } catch { /* ignore */ }
  return DEFAULT_CONTENT_PREFERENCES;
}

// =============================================================================
// LOCALISED LABELS
// =============================================================================

export interface ContentPrefsLabels {
  sectionTitle: string;
  sectionDesc: string;
  romanticLabel: string;
  romanticDesc: string;
  traumaLabel: string;
  traumaDesc: string;
  contestedLabel: string;
  contestedDesc: string;
  contestedMention: string;
  contestedSkip: string;
  contestedDeep: string;
}

export const CONTENT_PREFS_LABELS: Record<string, ContentPrefsLabels> = {
  en: {
    sectionTitle: "Content sensitivity",
    sectionDesc: "Choose what feels comfortable for your visit.",
    romanticLabel: "Keep language neutral",
    romanticDesc: "No romantic references — the guide stays gallery-appropriate.",
    traumaLabel: "Heads up before heavy content",
    traumaDesc: "A brief warning before works involving violence, trauma, or difficult history.",
    contestedLabel: "Contested provenance",
    contestedDesc: "Some works have complex ownership histories.",
    contestedMention: "Mention briefly",
    contestedSkip: "Skip it",
    contestedDeep: "Tell me more",
  },
  es: {
    sectionTitle: "Sensibilidad del contenido",
    sectionDesc: "Elige lo que te resulte c\u00f3modo para tu visita.",
    romanticLabel: "Lenguaje neutro",
    romanticDesc: "Sin referencias rom\u00e1nticas \u2014 el gu\u00eda se mantiene apropiado.",
    traumaLabel: "Aviso antes de contenido fuerte",
    traumaDesc: "Una advertencia breve antes de obras con violencia, trauma o historia dif\u00edcil.",
    contestedLabel: "Procedencia disputada",
    contestedDesc: "Algunas obras tienen historias de propiedad complejas.",
    contestedMention: "Mencionar brevemente",
    contestedSkip: "Omitir",
    contestedDeep: "Cu\u00e9ntame m\u00e1s",
  },
  he: {
    sectionTitle: "\u05e8\u05d2\u05d9\u05e9\u05d5\u05ea \u05ea\u05d5\u05db\u05df",
    sectionDesc: "\u05d1\u05d7\u05e8\u05d5 \u05de\u05d4 \u05de\u05e8\u05d2\u05d9\u05e9 \u05dc\u05db\u05dd \u05e0\u05d5\u05d7 \u05d1\u05d1\u05d9\u05e7\u05d5\u05e8.",
    romanticLabel: "\u05e9\u05e4\u05d4 \u05e0\u05d9\u05d8\u05e8\u05dc\u05d9\u05ea",
    romanticDesc: "\u05d1\u05dc\u05d9 \u05d4\u05ea\u05d9\u05d9\u05d7\u05e1\u05d5\u05d9\u05d5\u05ea \u05e8\u05d5\u05de\u05e0\u05d8\u05d9\u05d5\u05ea \u2014 \u05d4\u05de\u05d3\u05e8\u05d9\u05da \u05e0\u05e9\u05d0\u05e8 \u05de\u05ea\u05d0\u05d9\u05dd \u05dc\u05d2\u05dc\u05e8\u05d9\u05d4.",
    traumaLabel: "\u05d4\u05ea\u05e8\u05d0\u05d4 \u05dc\u05e4\u05e0\u05d9 \u05ea\u05d5\u05db\u05df \u05db\u05d1\u05d3",
    traumaDesc: "\u05d0\u05d6\u05d4\u05e8\u05d4 \u05e7\u05e6\u05e8\u05d4 \u05dc\u05e4\u05e0\u05d9 \u05d9\u05e6\u05d9\u05e8\u05d5\u05ea \u05e2\u05dd \u05d0\u05dc\u05d9\u05de\u05d5\u05ea, \u05d8\u05e8\u05d0\u05d5\u05de\u05d4 \u05d0\u05d5 \u05d4\u05d9\u05e1\u05d8\u05d5\u05e8\u05d9\u05d4 \u05e7\u05e9\u05d4.",
    contestedLabel: "\u05de\u05e7\u05d5\u05e8 \u05e9\u05e0\u05d5\u05d9 \u05d1\u05de\u05d7\u05dc\u05d5\u05e7\u05ea",
    contestedDesc: "\u05dc\u05d7\u05dc\u05e7 \u05de\u05d4\u05d9\u05e6\u05d9\u05e8\u05d5\u05ea \u05d9\u05e9 \u05d4\u05d9\u05e1\u05d8\u05d5\u05e8\u05d9\u05d4 \u05de\u05d5\u05e8\u05db\u05d1\u05ea \u05e9\u05dc \u05d1\u05e2\u05dc\u05d5\u05ea.",
    contestedMention: "\u05d4\u05d6\u05db\u05e8 \u05d1\u05e7\u05e6\u05e8\u05d4",
    contestedSkip: "\u05d3\u05dc\u05d2",
    contestedDeep: "\u05e1\u05e4\u05e8 \u05dc\u05d9 \u05e2\u05d5\u05d3",
  },
};
